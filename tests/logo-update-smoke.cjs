const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
const icon = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8');
const loginLogo = fs.readFileSync(path.join(root, 'madina-logo.svg'), 'utf8');
const auth = fs.readFileSync(path.join(root, 'auth.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
const guide = fs.readFileSync(path.join(root, 'installation-guide.svg'), 'utf8');
assert(fs.statSync(path.join(root, 'madina-logo.webp')).size > 1000, 'Uploaded logo asset is missing or incomplete');
assert(guide.includes('madina-logo.webp'), 'Installation guide does not use the uploaded logo');

function assert(condition, message) { if (!condition) throw new Error(message); }
assert(icon === loginLogo, 'Login logo and app icon artwork are not identical');
assert(icon.includes('madina-logo.webp'), 'Exact uploaded logo is not referenced by app icon');
assert(auth.includes('madina-logo.webp?v=20261213-uploaded-logo-v2'), 'Login/maintenance screen is not loading the uploaded WebP logo directly');
assert(!auth.includes('20261205-logo-v1'), 'Legacy logo cache URL remains in auth.js');
assert(manifest.icons.every(item => item.src === 'android-icon-square.svg?v=20261213-uploaded-logo-v2'), 'Android manifest icons are not on the current logo version');
assert(html.includes('icon.svg?v=20261213-uploaded-logo-v2'), 'Browser tab/app icon is not cache-busted to the current logo');
assert(html.includes('rel="apple-touch-icon"') && html.includes('madina-logo.webp?v=20261213-uploaded-logo-v2'), 'iPhone home-screen icon does not use the uploaded logo');
assert(html.includes('madina-update-overlay'), 'Update dialog markup is missing');
assert(html.includes('service-worker.js?v=20261217-quran-offline-fonts-v1'), 'Page service worker URL is not refreshed');
assert(sw.includes('madina-shell-v64-quran-offline-fonts-v1') && sw.includes('madina-logo.svg?v=20261213-uploaded-logo-v2') && sw.includes('madina-logo.webp?v=20261213-uploaded-logo-v2'), 'PWA cache does not include the current login logo');

const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json', '.png':'image/png', '.webp':'image/webp' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, pathname === '/' ? 'index.html' : '.' + pathname);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control':'no-store' });
    res.end(data);
  });
});

(async () => {
  await new Promise(resolve => server.listen(4174, '127.0.0.1', resolve));
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({ headless:true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.addInitScript(() => {
      const messages = [];
      const registration = {
        waiting: { postMessage: message => messages.push(message) },
        installing: null,
        addEventListener() {},
        update: async () => {}
      };
      const serviceWorker = {
        controller: {},
        register: async () => registration,
        getRegistration: async () => registration,
        addEventListener() {},
        ready: Promise.resolve(registration)
      };
      Object.defineProperty(navigator, 'serviceWorker', { configurable:true, value:serviceWorker });
      window.__pwaMessages = messages;
    });
    await page.goto('http://127.0.0.1:4174/', { waitUntil:'domcontentloaded' });
    await page.locator('#madina-update-overlay').waitFor({ state:'attached', timeout:8000 });
    const details = await page.locator('#madina-update-overlay').evaluate(el => ({
      title:el.querySelector('h2')?.textContent?.trim(),
      logo:el.querySelector('.madina-update-logo img')?.getAttribute('src'),
      actions:[...el.querySelectorAll('.madina-update-actions button')].map(button=>button.textContent.trim())
    }));
    assert(details.title === 'Mise à jour disponible !', 'Wrong update dialog title: '+JSON.stringify(details));
    assert(details.logo === './icon.svg?v=20261213-uploaded-logo-v2', 'Dialog is showing a stale logo URL: '+JSON.stringify(details));
    assert(details.actions.includes('Mettre à jour maintenant') && details.actions.includes('Plus tard'), 'Update dialog buttons are incomplete: '+JSON.stringify(details));
    await page.locator('.madina-update-now').click();
    await page.waitForFunction(() => window.__pwaMessages.some(message => message.type === 'SKIP_WAITING'));
    const messages = await page.evaluate(() => window.__pwaMessages);
    assert(messages.length === 1 && messages[0].type === 'SKIP_WAITING', 'Update button did not send exactly one activation message');
    console.log('PASS '+(process.env.BROWSER_ENGINE || 'chromium')+': current logo assets, legacy cache replacement, update popup and activation button.');
    await context.close();
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
