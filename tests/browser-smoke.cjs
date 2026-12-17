const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const root = path.resolve(__dirname, '..');
const serviceWorkerSource = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
const htmlSource = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!serviceWorkerSource.includes("event.data.type === 'SKIP_WAITING'")) throw new Error('Service worker cannot activate a waiting update');
if (!htmlSource.includes('registration.update()') || !htmlSource.includes("registration.addEventListener('updatefound'")) throw new Error('Automatic update checks are not wired on page return');
if (!serviceWorkerSource.includes("fetch(request).then(async response =>")) throw new Error('Service worker must save refreshed app files before returning them');
const authSource = fs.readFileSync(path.join(root, 'auth.js'), 'utf8');
const manifestSource = fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8');
const appSource = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const permissionPrompt = htmlSource.slice(htmlSource.indexOf("const KEY='madina-permissions-prompt-dismissed-v2'"), htmlSource.indexOf('</script>', htmlSource.indexOf("const KEY='madina-permissions-prompt-dismissed-v2'")));
if (!permissionPrompt.includes("localStorage.getItem(KEY)") || !permissionPrompt.includes("localStorage.setItem(KEY,'1')")) throw new Error('Permission prompt dismissal must persist across visits');
if (permissionPrompt.includes("navigator.geolocation.getCurrentPosition")) throw new Error('Location permission must only be requested by a feature that needs it');
if (!permissionPrompt.includes("Notification.requestPermission()")) throw new Error('Notification permission request is missing');


if (!fs.existsSync(path.join(root, 'madina-logo.svg'))) throw new Error('Official Madrassah logo asset is missing');
if (!authSource.includes('madina-logo.webp?v=20261213-uploaded-logo-v2') || !authSource.includes('class="auth-logo"')) throw new Error('Login screen must load the uploaded WebP logo directly');
if (!authSource.includes('madina-logo.webp?v=20261213-uploaded-logo-v2') || authSource.includes('20261205-logo-v1')) throw new Error('Login and maintenance screens still reference the legacy logo cache');
if (!appSource.includes('madina-logo.svg?v=20261213-uploaded-logo-v2') || !appSource.includes('installation-guide.svg?v=20261213-guide-logo-v1')) throw new Error('Install page does not use the uploaded logo and current guide');
if (!appSource.includes("icon:'./icon.svg?v=20261213-uploaded-logo-v2'")) throw new Error('Test notification does not use the uploaded logo');
if (!serviceWorkerSource.includes("'./madina-logo.webp'")) throw new Error('Uploaded logo image is not pre-cached for offline use');
if (!serviceWorkerSource.includes('madina-logo.svg?v=20261213-uploaded-logo-v2')) throw new Error('Current login logo is missing from the PWA shell cache');
const currentLogoSource = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8');
const loginLogoSource = fs.readFileSync(path.join(root, 'madina-logo.svg'), 'utf8');
if (currentLogoSource !== loginLogoSource) throw new Error('Login logo artwork differs from the current app icon');
if (!serviceWorkerSource.includes("icon: './icon.svg?v=20261213-uploaded-logo-v2'") || !serviceWorkerSource.includes("badge: './icon.svg?v=20261213-uploaded-logo-v2'")) throw new Error('Push notification icon paths do not point to the current uploaded logo');
if (serviceWorkerSource.includes("./icons/icon-192.png")) throw new Error('Push notification still references a missing icons/ directory');
if (!manifestSource.includes('android-icon-square.svg?v=20261213-uploaded-logo-v2')) throw new Error('Updated Android install icon is missing from the web manifest');
if (!authSource.includes('Date.now() + REMEMBER_DURATION_MS')) throw new Error('Remember-me expiry should roll forward when Supabase refreshes the stored session');
const kalimaBlock = appSource.slice(appSource.indexOf('Les six Kalimas'), appSource.indexOf('data-dua-panel="asma"'));
if ((kalimaBlock.match(/Prononciation en français/g) || []).length !== 6) throw new Error('Each of the six Kalimas must have French-friendly pronunciation');
if ((kalimaBlock.match(/Traduction en français/g) || []).length !== 6) throw new Error('Each of the six Kalimas must have a French translation');
if (!authSource.includes('function tryOfflineBoot()') || !authSource.includes('if (tryOfflineBoot()) return;')) throw new Error('Offline startup must restore a cached signed-in profile before waiting for Supabase getSession');
if (!authSource.includes("storage.getItem(AUTH_STORAGE_KEY)") || !authSource.includes("restoreOfflineProfile(user)")) throw new Error('Offline startup does not validate and restore the locally cached account profile');
if (!authSource.includes("addEventListener('online', () => window.location.reload()")) throw new Error('Offline session must recover automatically after the device reconnects');
const swRegistrationUrls = [...htmlSource.matchAll(/service-worker\.js\?v=([^'"]+)/g), ...appSource.matchAll(/service-worker\.js\?v=([^'"]+)/g)].map(match => match[1]);
if (new Set(swRegistrationUrls).size !== 1 || swRegistrationUrls[0] !== '20261217-quran-offline-fonts-v1') throw new Error('App and page must register the exact same service worker version URL');
if (!htmlSource.includes('fonts.googleapis.com/css2') || !serviceWorkerSource.includes('fonts.gstatic.com') || !serviceWorkerSource.includes('fonts.googleapis.com')) throw new Error('Arabic and Latin fonts must be loaded and cached for offline use');
if (!serviceWorkerSource.includes('await cache.put(request, response.clone())')) throw new Error('Quran API responses must be fully cached before they are returned');
if (!appSource.includes('attempt<3') || !appSource.includes('Réessayer')) throw new Error('Quran reader must retry temporary API failures');
if (!appSource.includes('data-dua-select') || !appSource.includes('ta sélection')) throw new Error('Doua audio selection must work with touch-friendly checkboxes');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, pathname === '/' ? 'index.html' : '.' + pathname);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    if (path.basename(file) === 'index.html') {
      data = Buffer.from(data.toString('utf8'));
    }
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  });
});

(async () => {
  await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({ headless: true });
  // Simulate an already-installed PWA whose old service worker has a waiting update.
  // This verifies the actual update dialog and the SKIP_WAITING handshake in a browser.
  const updateContext = await browser.newContext();
  const updatePage = await updateContext.newPage();
  await updatePage.addInitScript(() => {
    const posted = [];
    const registration = {
      waiting: { postMessage: message => posted.push(message) },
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
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker });
    window.__postedServiceWorkerMessages = posted;
  });
  await updatePage.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  await updatePage.locator('#madina-update-overlay').waitFor({ state: 'attached', timeout: 8000 });
  const updateDialog = await updatePage.locator('#madina-update-overlay').evaluate(el => ({
    title: el.querySelector('h2')?.textContent,
    logo: el.querySelector('.madina-update-logo img')?.getAttribute('src'),
    buttons: [...el.querySelectorAll('.madina-update-actions button')].map(button => button.textContent.trim())
  }));
  if (updateDialog.title !== 'Mise à jour disponible !') throw new Error('Update dialog title is incorrect: ' + JSON.stringify(updateDialog));
  if (!updateDialog.logo?.includes('icon.svg?v=20261213-uploaded-logo-v2')) throw new Error('Update dialog still points to a cached/old logo: ' + JSON.stringify(updateDialog));
  if (!updateDialog.buttons.includes('Mettre à jour maintenant') || !updateDialog.buttons.includes('Plus tard')) throw new Error('Update dialog actions are missing: ' + JSON.stringify(updateDialog));
  await updatePage.locator('.madina-update-now').click();
  await updatePage.waitForFunction(() => window.__postedServiceWorkerMessages?.some(message => message.type === 'SKIP_WAITING'));
  console.log('PASS: simulated installed PWA detects a waiting update, displays the uploaded logo and sends SKIP_WAITING.');
  await updateContext.close();
  mainContext = await browser.newContext({ serviceWorkers: 'block' });
  const page = await mainContext.newPage();
  const errors = [];
  page.on('pageerror', error => { errors.push(error.stack || error.message); page.evaluate(message => { window.__smokeErrors = [...(window.__smokeErrors || []), message]; }, error.message).catch(() => {}); });
  page.on('console', message => { if (message.type() === 'error') errors.push('CONSOLE: ' + message.text()); });
  page.on('requestfailed', request => errors.push('REQUEST FAILED: ' + request.url() + ' — ' + (request.failure()?.errorText || 'unknown')));
  await page.route('**/supabase-js*', route => route.fulfill({
    status: 200, contentType: 'text/javascript',
    body: `window.supabase = { createClient: () => {
      const profile = { id:'test-user', username:'test-prof', full_name:'Test Professeur', role:'enseignant' };
      return {
        auth: {
          getSession: async () => ({ data:{ session:{ user:{ id:'test-user' } } }, error:null }),
          onAuthStateChange: () => ({ data:{ subscription:{ unsubscribe(){} } } }),
          signOut: async () => ({ error:null })
        },
        channel: () => ({ on(){ return this; }, subscribe(){ return this; } }), removeChannel: async () => {},
        functions: { invoke: async (name) => name==='admin-invite-user' ? ({ data:{message:'Compte créé et activé directement pour prof@test.fr.'}, error:null }) : name==='islamic-assistant' ? ({ data:{ output:'Les ablutions comprennent des étapes précises. Pour le détail, consulte les sources ci-dessous.', sources:[{title:'Coran',url:'https://quran.com/'}] }, error:null }) : ({ data:{ output:'Titre : Le Tajwid\\nObjectif : lire correctement.\\nActivité : écouter et répéter.' }, error:null }) },
        from: (table) => {
          const filters = {};
          const query = {
            select(){ return query; }, eq(key,value){ filters[key]=value; return query; }, neq(key,value){ filters['neq_'+key]=value; return query; }, order(){ return query; },
            limit(){ return query; }, in(){ return query; }, update(){ return query; },
            insert(values){ filters._insert=values; return query; }, upsert(){ return query; },
            single: async () => ({ data:table==='conversations'?{id:'conversation-test'}:profile, error:null }),
            maybeSingle: async () => ({ data:table==='site_settings'?{maintenance_enabled:false,maintenance_message:'Maintenance test',maintenance_allowed_roles:['super_admin']}:null, error:null }),
            then(resolve, reject){
              let data=[];
              if(table==='class_memberships' && filters.membership_role==='teacher') data=[{class_id:'class-1',classes:{id:'class-1',name:'Classe 1',sort_order:1}}];
              if(table==='class_memberships' && filters.membership_role==='student') data=[{profile_id:'student-1',profiles:{id:'student-1',full_name:'Élève test'}}];
              if(table==='classes') data=[{id:'class-1',name:'Classe 1',sort_order:1}];
              if(table==='profiles') data=[{id:'test-user',full_name:'Test Professeur',username:'test-prof',role:'super_admin',contact_email:'admin@test.fr'},{id:'teacher-2',full_name:'Professeur test',username:'prof-test',role:'enseignant',contact_email:'prof@test.fr',is_tester:true}].filter(p=>p.id!==filters.neq_id);
              if(table==='class_memberships' && !filters.membership_role) data=[{id:'m1',class_id:'class-1',membership_role:'student',profiles:{full_name:'Élève test'}},{id:'m2',class_id:'class-1',membership_role:'teacher',profiles:{full_name:'Professeur test'}}];
              return Promise.resolve({ data, error:null }).then(resolve, reject);
            }
          };
          return query;
        }
      };
    } };`
  }));
  await page.route('https://api.aladhan.com/**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ code: 200, data: { timings: { Fajr:'04:30', Dhuhr:'12:00', Asr:'15:15', Maghrib:'18:20', Isha:'19:30', Sunrise:'05:45', SolarNoon:'12:00', Sunset:'18:20' } } })
  }));
  const enrollmentSource = fs.readFileSync(path.join(root, 'inscription.html'), 'utf8');
if (!enrollmentSource.includes('id="enrollment-form"') || !enrollmentSource.includes('Enregistrer le dossier') || !enrollmentSource.includes('Imprimer / Enregistrer en PDF')) throw new Error('Public enrollment page is missing its form, save or print action');
if (!authSource.includes('./inscription.html')) throw new Error('Login screen must link to the public enrollment page');
if (!serviceWorkerSource.includes("'./inscription.html'")) throw new Error('Public enrollment page must be included in the offline app shell');
const requestedAudioAyahs = [];
  await page.route('https://api.alquran.cloud/**', route => {
    const url = new URL(route.request().url());
    const parts = url.pathname.split('/').filter(Boolean);
    let data;
    if (parts[1] === 'ayah') {
      requestedAudioAyahs.push(Number(parts[2]));
      data = { number:Number(parts[2]), audio:'https://audio.test/ayah.mp3' };
    } else if (url.pathname.endsWith('/surah')) {
      data = Array.from({length:114}, (_,i)=>({number:i+1,englishName:'Surah '+(i+1),name:'سورة',numberOfAyahs:7,revelationType:'Meccan'}));
    } else if (url.pathname.includes('/page/')) {
      const edition = parts.at(-1);
      data = { number:Number(parts[2]), ayahs:[{
        number:1, numberInSurah:1, text:edition==='quran-uthmani'?'بِسْمِ اللَّهِ':'Au nom d’Allah',
        surah:{number:1,englishName:'Surah 1'}
      }]};
    } else {
      const edition = parts[4] || parts[3];
      data = [{
        edition:{identifier:'quran-uthmani'},ayahs:[{number:1,numberInSurah:1,text:'بِسْمِ اللَّهِ',surah:{number:1}}]
      },{
        edition:{identifier:'fr.hamidullah'},ayahs:[{number:1,numberInSurah:1,text:'Au nom d’Allah',surah:{number:1}}]
      }];
    }
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:200,data})});
  });

  await page.route('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js', route => route.fulfill({
    status:200,contentType:'text/javascript',body:"window.QRCode=function(el){el.dataset.qr='ready'};window.QRCode.CorrectLevel={M:0};"
  }));

  try {
    await page.goto('http://127.0.0.1:4173/inscription.html', { waitUntil: 'load' });
    await page.locator('#enrollment-form').waitFor();
    await page.locator('#children input[name="child_name"]').waitFor({ state: 'visible', timeout: 10000 }).catch(async error => {
      const state = await page.locator('#children').evaluate(el => ({ html: el.innerHTML, scriptErrors: window.__smokeErrors || [] }));
      throw new Error('First child form did not render: ' + JSON.stringify(state) + ' — ' + error.message);
    });
    await page.locator('#parent-name').fill('Famille Test');
    await page.locator('#parent-relation').selectOption({label:'Parent'});
    await page.locator('#parent-phone').fill('0692000000');
    await page.locator('#parent-address').fill('Saint-Denis, La Réunion');
    await page.locator('[name="child_name"]').fill('Enfant Test');
    await page.locator('[name="child_birth"]').fill('2017-05-12');
    await page.locator('[name="child_class"]').selectOption({label:'Classe 1'});
    await page.locator('#accuracy').check();
    await page.locator('#qr-download').waitFor({state:'visible'});
    if (await page.locator('#qrcode').getAttribute('data-qr') !== 'ready') throw new Error('Public QR code was not rendered');
    const enrollmentDownload = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#save').click()
    ]);
    if (enrollmentDownload[0].suggestedFilename() !== 'dossier-inscription-madrassah-al-madina.html') throw new Error('Enrollment dossier download has an unexpected filename');
    if (!(await page.locator('#status').textContent()).includes('Dossier enregistré')) throw new Error('Enrollment dossier save confirmation is missing');
    console.log('PASS: public enrollment page opens without login, renders the shared QR, validates the form and downloads a completed dossier.');

    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      window.lastClass1Utterance = null;
      window.class1SpeechLog = [];
      window.class1ActiveSpeech = 0;
      window.class1SpeechVersion = 0;
      window.class1MaxConcurrentSpeech = 0;
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable:true, value:class { constructor(text){ this.text=text; window.lastClass1Utterance=text; } } });
      Object.defineProperty(window, 'speechSynthesis', { configurable:true, value:{ speak(utterance){ window.class1SpeechLog.push(utterance.text); const version=window.class1SpeechVersion; window.class1ActiveSpeech++; window.class1MaxConcurrentSpeech=Math.max(window.class1MaxConcurrentSpeech,window.class1ActiveSpeech); setTimeout(() => { if(version!==window.class1SpeechVersion)return; window.class1ActiveSpeech=Math.max(0,window.class1ActiveSpeech-1); utterance.onend && utterance.onend(); }, 0); }, cancel(){window.class1SpeechVersion++;window.class1ActiveSpeech=0;}, get speaking(){return false;} } });
    });
    
    await page.locator('.app-shell').waitFor({ state: 'visible', timeout: 10000 });
    if (await page.locator('html').getAttribute('data-auth') !== 'app') throw new Error('Authentication mock did not open the app shell; auth=' + await page.locator('html').getAttribute('data-auth') + '; errors=' + errors.join(' | '));
    await page.getByText('Bienvenue à la Madrassah').waitFor();
    // Dismiss the intentional first-login permissions prompt so it cannot cover navigation controls during this unrelated smoke test.
    await page.waitForTimeout(1100);
    await page.locator('#madina-permission-overlay').evaluate(overlay => overlay.remove()).catch(() => {});
    await page.evaluate(() => {
      const input=document.createElement('input');input.type='text';input.id='direction-auto-test';document.body.appendChild(input);
      const area=document.createElement('textarea');area.id='direction-auto-textarea-test';document.body.appendChild(area);
    });
    await page.waitForFunction(() => document.getElementById('direction-auto-test')?.getAttribute('dir')==='auto' && document.getElementById('direction-auto-textarea-test')?.getAttribute('dir')==='auto');
    const directionCheck=await page.evaluate(() => {
      const input=document.getElementById('direction-auto-test'),area=document.getElementById('direction-auto-textarea-test');
      input.value='مرحبا';area.value='Bonjour';
      return {arabic:getComputedStyle(input).direction,french:getComputedStyle(area).direction};
    });
    if(directionCheck.arabic!=='rtl'||directionCheck.french!=='ltr')throw new Error('Automatic RTL/LTR direction failed: '+JSON.stringify(directionCheck));
    await page.locator('#direction-auto-test,#direction-auto-textarea-test').evaluateAll(nodes=>nodes.forEach(node=>node.remove()));
    await page.locator('button[data-page="class1"]').click();
    await page.locator('#class1-lesson').waitFor();
    const classPages=page.locator('#class1-page-tabs button');
    if(await classPages.count()!==8)throw new Error('Class 1 should contain eight learning pages');
    for(let pageIndex=0;pageIndex<8;pageIndex++){
      await classPages.nth(pageIndex).click();
      const pronunciation=page.locator('#class1-lesson .class1-french-pronunciation');
      await pronunciation.first().waitFor();
      const phonetics=await pronunciation.allTextContents();
      if(!phonetics.length||phonetics.some(value=>value.replace(/Prononciation en français/i,'').trim().length===0))throw new Error('Missing French pronunciation on Class 1 page '+(pageIndex+1));
    }
    console.log('PASS: Arabic/French fields automatically switch RTL/LTR and all eight Class 1 pages show French pronunciation.');
    const expected = {
      dashboard:'Tableau de bord', class1:'Classe 1 · Apprendre l’arabe', quran:'Coran virtuel', duas:'Douas & Kalimas', islamicAssistant:'Assistant islamique IA',
      courses:'Cours & devoirs', timetable:'Emploi du temps', attendance:'Présences & retards',
      messages:'Messagerie', documents:'Documents', enrollment:'Inscriptions',
      mosques:'Mosquées de La Réunion', qibla:'Direction de la Qibla', install:"Installer l'application", settings:'Paramètres'
    };
    for (const [key, title] of Object.entries(expected)) {
      await page.locator('button[data-page="' + key + '"]').click();
      await page.waitForFunction(expectedTitle => document.getElementById('page-title')?.textContent === expectedTitle, title);
    }

    // Test the school-specific navigation before unrelated content tests can stop the run.
    await page.locator('[data-school-page="teacher"]').click();
    await page.locator('#teacher-grade-form').waitFor();
    console.log('PASS: Espace enseignant opens and displays the grade form.');
    if (!(await page.locator('#madina-global-arabic .madina-arabic-toggle').isVisible())) throw new Error('Global Arabic keyboard button is missing');
    await page.locator('#madina-global-arabic .madina-arabic-toggle').click();
    const arabicSubject = page.locator('#teacher-grade-form input[name="subject"]');
    await arabicSubject.focus();
    await page.locator('#madina-global-arabic [data-key="ض"]').click();
    if (await arabicSubject.inputValue() !== 'ض') throw new Error('Global Arabic keyboard did not insert Arabic text in the teacher form');
    console.log('PASS: Global Arabic keyboard is available and inserts text in teacher forms.');
    // Close the floating keyboard before navigating: its panel can cover the
    // teacher tabs, so the next click must target the actual navigation button.
    await page.keyboard.press('Escape');
    await page.locator('#madina-global-arabic .madina-arabic-panel').waitFor({ state: 'hidden' });
    const lessonsTab = page.locator('[data-teacher-tab="lessons"]');
    await lessonsTab.scrollIntoViewIfNeeded();
    // Trigger the real button click handler without pointer-coordinate ambiguity
    // from the fixed keyboard toggle at the edge of the viewport.
    await lessonsTab.evaluate(button => button.click());
    try {
      await page.locator('#teacher-lesson-form').waitFor({ state: 'attached', timeout: 3000 });
    } catch {
      const debug = await page.evaluate(() => ({
        tab: document.querySelector('[data-teacher-tab="lessons"]')?.outerHTML,
        navigator: typeof window.madinaTeacherTab,
        tabDebug: window.__teacherTabDebug,
        content: document.getElementById('page-content')?.innerText?.slice(0, 1200)
      }));
      throw new Error('Lesson tab click did not open its form: ' + JSON.stringify(debug));
    }
    await page.locator('#teacher-lesson-form input[name="subject"]').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('[data-teacher-tab="grades"]').click();
    await page.locator('.teacher-grade-entry-table').waitFor();
    if (!(await page.locator('.teacher-grade-entry-table thead').textContent()).includes('Moyenne générale')) throw new Error('Whole-class grade table header is missing');
    console.log('PASS: Teacher lessons tab opens and whole-class grade table is rendered.');
    await page.locator('[data-school-page="quizzes"]').click();
    await page.waitForFunction(() => document.getElementById('page-title')?.textContent === 'Quiz & apprentissage');
    console.log('PASS: Quiz & apprentissage navigation opens.');

    // Ramadan: verify the daily challenge, Quran pages, juz progress and quiz shortcut.
    await page.locator('button[data-page="ramadan"]').click();
    await page.locator('#ramadan-daily-challenge').waitFor();
    await page.locator('#ramadan-quran-pages').fill('20');
    await page.locator('#ramadan-quran-pages').dispatchEvent('change');
    if (!(await page.locator('#ramadan-quran-progress').textContent()).includes('100 %')) throw new Error('Ramadan Quran daily progress did not reach 100% at 20 pages');
    await page.locator('#ramadan-juz-grid input[data-juz="1"]').check();
    if (!(await page.locator('#ramadan-juz-count').textContent()).includes('1 / 30')) throw new Error('Ramadan juz progress did not update after checking juz 1');
    await page.locator('#ramadan-daily-challenge').check();
    if (!(await page.locator('#ramadan-streak').textContent()).includes('1 jour')) throw new Error('Ramadan daily challenge did not record a one-day streak');
    if (!(await page.locator('#ramadan-badges').textContent()).includes('3 jours')) throw new Error('Ramadan streak badges are missing');
    console.log('PASS: Ramadan daily challenge, Quran progress, juz tracking and badges respond.');
    await page.locator('[data-open-quiz-ramadan]').click();
    await page.waitForFunction(() => document.getElementById('page-title')?.textContent === 'Quiz & apprentissage');
    console.log('PASS: Ramadan quiz shortcut opens the quiz area.');

    // Tasbih: increment, undo, target selection and persisted state.
    await page.locator('button[data-page="tasbih"]').click();
    await page.locator('#tasbih-increment').waitFor();
    await page.locator('#tasbih-increment').click();
    await page.locator('#tasbih-increment').click();
    if ((await page.locator('#tasbih-count').textContent()).trim() !== '2') throw new Error('Tasbih counter did not increment twice');
    await page.locator('#tasbih-undo').click();
    if ((await page.locator('#tasbih-count').textContent()).trim() !== '1') throw new Error('Tasbih undo did not restore the previous count');
    await page.locator('[data-tasbih-target="99"]').click();
    if (!(await page.locator('#tasbih-target-label').textContent()).includes('99')) throw new Error('Tasbih target 99 button did not update the target');
    const tasbihSaved = await page.evaluate(() => JSON.parse(localStorage.getItem('madinaTasbih') || '{}'));
    if (tasbihSaved.count !== 1 || tasbihSaved.target !== 99) throw new Error('Tasbih state was not saved to local storage');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#tasbih-reset').click();
    if ((await page.locator('#tasbih-count').textContent()).trim() !== '0') throw new Error('Tasbih reset did not clear the counter');
    console.log('PASS: Tasbih increment, undo, target, save and reset work.');

    // Stories: open a short story, answer the optional quiz and verify a download.
    await page.locator('button[data-page="stories"]').click();
    await page.locator('#short-stories-list [data-short-story]').first().waitFor();
    const shortStoryCount = await page.locator('#short-stories-list [data-short-story]').count();
    if (shortStoryCount !== 15) throw new Error('Expected 15 short prophet stories, found ' + shortStoryCount);
    await page.evaluate(() => {
      window.__storyAudioCalls = [];
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable:true, value:class { constructor(text) { this.text = text; window.lastClass1Utterance = text; } } });
      Object.defineProperty(window, 'speechSynthesis', { configurable:true, value:{
        speak(utterance) {
          window.__storyAudioCalls.push(utterance);
          window.class1SpeechLog.push(utterance.text);
          const version=window.class1SpeechVersion;
          window.class1ActiveSpeech++;
          window.class1MaxConcurrentSpeech=Math.max(window.class1MaxConcurrentSpeech,window.class1ActiveSpeech);
          setTimeout(() => {
            if(version!==window.class1SpeechVersion)return;
            utterance.onend && utterance.onend();
            window.class1ActiveSpeech=Math.max(0,window.class1ActiveSpeech-1);
          },0);
        },
        cancel() { window.class1SpeechVersion++; window.class1ActiveSpeech=0; },
        pause() {}, resume() {}, getVoices() { return [{voiceURI:'fr-voice-a',name:'Voix française A',lang:'fr-FR'},{voiceURI:'fr-voice-b',name:'Voix française B',lang:'fr-FR'}]; },
        get speaking() { return false; }
      } });
    });
    await page.locator('#short-stories-list [data-short-story="0"]').click();
    await page.locator('#story-reader-modal:not([hidden])').waitFor();
    await page.locator('#story-audio-voice').selectOption('fr-voice-b');
    if (await page.evaluate(() => localStorage.getItem('madina-story-voice-uri')) !== 'fr-voice-b') throw new Error('Selected story voice was not saved');
    await page.locator('#story-audio-voice').selectOption('fr-voice-a');
    if (await page.evaluate(() => localStorage.getItem('madina-story-voice-uri')) !== 'fr-voice-a') throw new Error('Changing the story voice did not save the new voice');
    await page.locator('[data-story-audio-play]').click();
    if (!(await page.locator('#story-audio-status').textContent()).includes('Lecture en cours')) throw new Error('Story audio did not start');
    if (await page.evaluate(() => window.__storyAudioCalls.length) !== 1) throw new Error('Story audio did not speak the selected passage');
    await page.locator('[data-story-audio-pause]').click();
    if (!(await page.locator('#story-audio-status').textContent()).includes('pause')) throw new Error('Story audio pause did not work');
    await page.locator('[data-story-audio-resume]').click();
    if (!(await page.locator('#story-audio-status').textContent()).includes('reprise')) throw new Error('Story audio resume did not work');
    await page.locator('[data-story-audio-stop]').click();
    if (!(await page.locator('#story-audio-status').textContent()).includes('arrêtée')) throw new Error('Story audio stop did not work');
    await page.locator('[data-story-mini-quiz]').click();
    await page.locator('[data-story-mini-answer="0"]').click();
    if (!(await page.locator('#story-mini-feedback').textContent()).includes('Bonne réponse')) throw new Error('Optional story quiz did not accept the correct lesson');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#story-download').click();
    const storyDownload = await downloadPromise;
    if (!storyDownload.suggestedFilename().endsWith('.txt')) throw new Error('Story download did not produce a text file');
    await page.locator('#story-reader-close').click();
    await page.locator('[data-story-filter="long"]').click();
    if (await page.locator('#long-stories-list').isHidden() || !(await page.locator('#short-stories-list').isHidden())) throw new Error('Long story filter must show only the long collection');
    if (await page.locator('[data-story-filter="long"]').getAttribute('aria-pressed') !== 'true') throw new Error('Long story filter active state was not updated');
    await page.locator('[data-story-filter="short"]').click();
    if (await page.locator('#short-stories-list').isHidden() || !(await page.locator('#long-stories-list').isHidden())) throw new Error('Short story filter must show only the short collection');
    await page.locator('[data-story-filter="long"]').click();
    if (await page.locator('#long-stories-list').isHidden() || !(await page.locator('#short-stories-list').isHidden())) throw new Error('Long story collection filter did not open exclusively');
    const longStoryCount = await page.locator('#long-stories-list [data-long-story]').count();
    if (longStoryCount !== 25) throw new Error('Expected 25 prophet long stories, found ' + longStoryCount);
    const expandedWordCounts = await page.evaluate(() => (window.madinaLongStoryTexts || []).map(story => (story.body || '').trim().split(/\s+/).filter(Boolean).length));
    if (expandedWordCounts.length !== 25) throw new Error('Expected 25 complete long-story texts, found ' + expandedWordCounts.length);
    if (expandedWordCounts.some(count => count < 200)) throw new Error('Every long story must contain at least 200 words: ' + expandedWordCounts.join(', '));
    if (expandedWordCounts.some(count => count < 200)) throw new Error('Every prophet story must contain at least 200 words: ' + expandedWordCounts.join(', '));
    await page.locator('#long-stories-list [data-long-story="0"]').click();
    await page.locator('#story-reader-modal:not([hidden])').waitFor();
    if (!(await page.locator('#story-reader-title').textContent()).includes('Adam')) throw new Error('Long story reader did not open the selected story');
    if ((await page.locator('.story-reader-text').textContent()).trim().split(/\s+/).length < 70) throw new Error('Long story body appears empty or truncated');
    await page.locator('[data-story-mini-quiz]').click();
    await page.locator('[data-story-mini-answer="0"]').click();
    if (!(await page.locator('#story-mini-feedback').textContent()).includes('Bonne réponse')) throw new Error('Long story quiz did not accept its lesson');
    await page.locator('#story-reader-close').click();
    console.log('PASS: 15 short stories and 25 prophet stories open; reader and mini-quiz work.');
    await page.evaluate(() => {
      window.madinaProfile.role='super_admin';
      const account=document.querySelector('[data-school-page="account"]');
      const admin=document.querySelector('[data-school-page="admin"]');
      if(account)account.hidden=false;
      if(admin)admin.hidden=false;
    });
    await page.locator('[data-school-page="account"]').click();
    await page.locator('#account-class-roster').waitFor();
    console.log('PASS: Mon compte navigation opens.');
    await page.locator('[data-school-page="admin"]').click();
    await page.locator('.admin-title-row').waitFor();
    console.log('PASS: Super administrateur navigation opens.');
    await page.locator('[data-school-page="spaces"]').click();
    await page.locator('.admin-title-row').waitFor();
    console.log('PASS: Espaces navigation responds for Super administrateur.');
    await page.locator('button[data-page="class1"]').click();
    await page.locator('#class1-lesson').waitFor();
    if (!(await page.locator('.class1-letter-card').count()) || !(await page.locator('.class1-arabic').first().textContent()).includes('ا')) throw new Error('Class 1 Arabic alphabet page did not render');
    await page.locator('#class1-page-tabs button').nth(1).click();
    if (!(await page.locator('#class1-lesson').textContent()).includes('zabar')) throw new Error('Class 1 fatha/zabar lesson missing');
    await page.locator('[data-class1-speak="0"]').click();
    await page.locator('#class1-next').click();
    if (!(await page.locator('#class1-lesson').textContent()).includes('zer')) throw new Error('Class 1 kasra/zer lesson missing');
    await page.locator('#class1-page-tabs button').nth(4).click();
    const tanwinText = await page.locator('#class1-lesson').textContent();
    if (!tanwinText.includes('Bin') || !tanwinText.includes('Tin') || !tanwinText.includes('Min')) throw new Error('Class 1 bin/tin/min pronunciation lesson missing');
    if (!(await page.locator('#class1-lesson').textContent()).includes('بٍ')) throw new Error('Class 1 kasratan spelling for bin missing');
    if (!(await page.locator('#class1-play-all').isVisible()) || !(await page.locator('#class1-speed').isVisible()) || !(await page.locator('#class1-loop').isVisible())) throw new Error('Class 1 audio controls are not visible');
    if (!(await page.locator('label').filter({hasText:'Volume (son plus fort ou moins fort)'}).locator('#class1-volume').count())) throw new Error('Class 1 volume slider meaning is missing');
    if (!(await page.locator('#class1-loop').isVisible()) || !(await page.locator('#class1-loop').evaluate(el => el.closest('label')?.textContent.includes('Lecture en boucle')))) throw new Error('Class 1 loop mode label is missing');
    await page.locator('#class1-speed').selectOption('0.5');
    await page.locator('#class1-repeat').selectOption('3');
    await page.locator('[data-class1-speak="1"]').click();
    await page.waitForFunction(() => window.lastClass1Utterance === 'bine');
    if (await page.locator('#class1-speed').inputValue() !== '0.5' || await page.locator('#class1-repeat').inputValue() !== '3') throw new Error('Class 1 audio speed/repeat controls failed');
    await page.locator('#class1-stop').click();
    // Restore the deterministic speech mock after the Prophet-stories audio tests,
    // which install their own speech shim and can leave the Class 1 test harness stale.
    await page.evaluate(() => {
      window.class1SpeechLog = [];
      window.class1ActiveSpeech = 0;
      window.class1MaxConcurrentSpeech = 0;
      window.class1SpeechVersion = 0;
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable:true, value:class { constructor(text){ this.text=text; window.lastClass1Utterance=text; } } });
      Object.defineProperty(window, 'speechSynthesis', { configurable:true, value:{
        speak(utterance) {
          window.class1SpeechLog.push(utterance.text);
          const version=window.class1SpeechVersion;
          window.class1ActiveSpeech++;
          window.class1MaxConcurrentSpeech=Math.max(window.class1MaxConcurrentSpeech,window.class1ActiveSpeech);
          setTimeout(() => {
            if(version!==window.class1SpeechVersion)return;
            window.class1ActiveSpeech=Math.max(0,window.class1ActiveSpeech-1);
            utterance.onend && utterance.onend();
          }, 0);
        },
        cancel(){window.class1SpeechVersion++;window.class1ActiveSpeech=0;},
        get speaking(){return window.class1ActiveSpeech>0;}
      }});
    });
    await page.locator('#class1-test-three').click();
    await page.waitForFunction(() => window.class1SpeechLog.length >= 3, { timeout: 12000 });
    const pronunciation = await page.evaluate(() => window.class1SpeechLog.slice(-3));
    if (pronunciation.join('|') !== 'bine|mine|tine') throw new Error('Bin/Min/Tin audio sequence is mixed or incorrect: ' + pronunciation.join('|'));
    const maxConcurrentSpeech = await page.evaluate(() => window.class1MaxConcurrentSpeech);
    if (maxConcurrentSpeech > 1) throw new Error('Class 1 audio overlapped multiple syllables instead of playing sequentially (max concurrent: ' + maxConcurrentSpeech + '; sequence: ' + pronunciation.join('|') + ')');
    await page.locator('#class1-stop').click();
    await page.locator('button[data-page="islamicAssistant"]').click();
    await page.locator('#islamic-chat-form').waitFor();
    await page.locator('#islamic-chat-input').fill('les cinq piliers de islam');
    await page.locator('#islamic-chat-form button[type="submit"]').click();
    await page.waitForFunction(() => document.querySelectorAll('.islamic-chat-message.assistant p').length >= 2);
    const islamicAnswer = await page.locator('.islamic-chat-message.assistant p').last().textContent();
    if (!islamicAnswer.includes('SHAHADA')) throw new Error('Free Islamic assistant did not return the five-pillar lesson: ' + islamicAnswer.slice(0,240));
    await page.locator('button[data-page="dashboard"]').click();
    await page.locator('[data-open-quran]').click();
    await page.getByText('Le Coran virtuel').waitFor();
    await page.locator('.quran-mushaf-page').waitFor({timeout:5000});
    if (!(await page.locator('#quran-page-number').inputValue()).includes('1')) throw new Error('Quran reader did not start on page 1');
    await page.locator('#quran-page-number').fill('604');
    await page.locator('#quran-page-open').click();
    await page.waitForFunction(() => document.getElementById('quran-surah-title')?.textContent.includes('604'));
    if (await page.locator('#quran-page-next').isEnabled()) throw new Error('Quran page 604 should disable next-page navigation');
    if (!(await page.locator('#quran-page-prev').isEnabled())) throw new Error('Quran page 604 should allow previous-page navigation');
    await page.locator('#quran-page-prev').click();
    await page.waitForFunction(() => document.getElementById('quran-surah-title')?.textContent.includes('603'));
    await page.locator('#quran-page-number').fill('0');
    await page.locator('#quran-page-open').click();
    if (!(await page.locator('#quran-reader-status').textContent()).includes('1 et 604')) throw new Error('Quran page bounds validation did not show an error');
    await page.locator('#quran-page-number').fill('1');
    await page.locator('#quran-page-open').click();
    await page.waitForFunction(() => {
      const text = document.querySelector('.quran-mushaf-arabic')?.textContent || '';
      const status = document.getElementById('quran-reader-status');
      return text.includes('بِسْمِ اللَّهِ') && status?.hidden;
    }, { timeout: 15000 });

    if (!(await page.locator('.quran-mushaf-arabic').textContent()).includes('بِسْمِ اللَّهِ')) {
      throw new Error('Quran page did not render the Arabic verse');
    }
    const sizeSlider = page.locator('#quran-font-size');
    await sizeSlider.evaluate(el => { el.value='48'; el.dispatchEvent(new Event('input',{bubbles:true})); });
    let mushafSize = await page.locator('.quran-mushaf-arabic').evaluate(el => getComputedStyle(el).fontSize);
    if (mushafSize !== '48px') throw new Error('Arabic font size slider did not resize the full Mushaf text: ' + mushafSize);
    await page.locator('[data-quran-mode="surah"]').click();
    await page.waitForFunction(() => {
      const el=document.querySelector('.quran-mushaf-arabic');
      return !!el && getComputedStyle(el).fontSize === '48px';
    }, { timeout:5000 });
    mushafSize = await page.locator('.quran-mushaf-arabic').evaluate(el => getComputedStyle(el).fontSize);
    if (mushafSize !== '48px') throw new Error('Arabic font size slider did not resize Surah mode: ' + mushafSize);
    const surahSelect = page.locator('#quran-surah-select');
    await surahSelect.selectOption('114');
    await page.locator('#quran-surah-open').click();
    await page.waitForFunction(() => document.getElementById('quran-surah-title')?.textContent.includes('Surah 114'));
    if (await page.locator('#quran-next').isEnabled()) throw new Error('Surah 114 should disable next-surah navigation');
    if (!(await page.locator('#quran-prev').isEnabled())) throw new Error('Surah 114 should allow previous-surah navigation');
    await page.locator('#quran-show-translation').uncheck();
    if (!(await page.locator('.quran-reader-page').evaluate(el => el.classList.contains('translation-hidden')))) throw new Error('Quran translation toggle did not hide the French translation');
    await page.locator('#quran-show-translation').check();
    if (await page.locator('.quran-reader-page').evaluate(el => el.classList.contains('translation-hidden'))) throw new Error('Quran translation toggle did not restore the French translation');
    const quranDownloadPromise = page.waitForEvent('download');
    await page.locator('#quran-download-text').click();
    const quranDownload = await quranDownloadPromise;
    if (!quranDownload.suggestedFilename().endsWith('.txt')) throw new Error('Quran passage download did not create a text file');
    if (await page.locator('#quran-repeat-count').count() !== 1 || await page.locator('#quran-audio-speed').count() !== 1 || await page.locator('#quran-loop-audio').count() !== 1) throw new Error('Quran audio repeat, speed or loop controls are missing');
    await page.locator('#quran-repeat-count').selectOption('2');
    await page.locator('#quran-audio-speed').selectOption('0.5');
    await page.locator('#quran-audio').evaluate(audio => {
      window.__quranAudioSpeeds = [];
      audio.play = function(){ window.__quranAudioSpeeds.push(this.playbackRate); setTimeout(() => this.dispatchEvent(new Event('ended')), 5); return Promise.resolve(); };
    });
    const audioRequestStart = requestedAudioAyahs.length;
    await page.locator('#quran-play-audio').click();
    await page.waitForFunction(() => document.getElementById('quran-play-audio')?.disabled === false, null, {timeout:5000});
    if (requestedAudioAyahs.length-audioRequestStart !== 2) throw new Error('Quran repeat count did not replay the ayah twice');
    if (await page.evaluate(() => window.__quranAudioSpeeds.length!==2 || window.__quranAudioSpeeds.some(x=>x!==0.5))) throw new Error('Quran playback speed 0.5x was not applied to each replay');
    await page.locator('#quran-loop-audio').check();
    await page.locator('#quran-audio').evaluate(audio => { audio.play = function(){ setTimeout(() => this.dispatchEvent(new Event('ended')), 20); return Promise.resolve(); }; });
    await page.locator('#quran-play-audio').click();
    await page.waitForTimeout(50);
    await page.locator('#quran-stop-audio').click();
    await page.waitForFunction(() => document.getElementById('quran-play-audio')?.disabled === false, null, {timeout:3000});
    await page.locator('#quran-loop-audio').uncheck();
    console.log('PASS: Quran 604-page navigation, surah 114 boundary, French translation toggle, text download, audio repeat, 0.5x speed and stop/loop controls.');

    const modes = await page.locator('[data-quran-mode]').evaluateAll(nodes => nodes.map(node => node.dataset.quranMode));
    if (modes.join(',') !== 'all,surah') throw new Error('Quran reader should only offer all Quran and Surah modes: ' + modes.join(','));
    await page.evaluate(() => {
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable:true, value:class { constructor(text){ this.text=text; } } });
      Object.defineProperty(window, 'speechSynthesis', { configurable:true, value:{ speak(utterance){ window.__spokenDuas=window.__spokenDuas||[];window.__spokenDuas.push(utterance.text);setTimeout(() => utterance.onend && utterance.onend(), 0); }, cancel(){} } });
    });
    await page.locator('button[data-page="duas"]').click();
    await page.locator('[data-dua-play-all]').waitFor();
    const duaPlayButtons = await page.locator('.dua-item-play').count();
    if (duaPlayButtons !== 12) throw new Error('Expected audio controls on all 12 duas and Kalimas, got ' + duaPlayButtons);
    const duaSelectionBoxes=page.locator('[data-dua-select]');
    if(await duaSelectionBoxes.count()!==12) throw new Error('Expected touch-friendly selection checkboxes for all 12 duas and Kalimas');
    await duaSelectionBoxes.nth(0).check();await duaSelectionBoxes.nth(1).check();
    await page.locator('[data-dua-play-selection]').click();
    await page.waitForFunction(() => (window.__spokenDuas||[]).length>=2);
    if(await page.evaluate(()=>window.__spokenDuas.length)!==2) throw new Error('Selected dua audio did not play exactly the two checked invocations');
    await page.locator('[data-dua-play-all]').click();
    await page.waitForFunction(() => document.querySelector('[data-dua-status]')?.textContent.includes('Lecture :'));
    await page.locator('button[data-page="install"]').click();
    await page.getByText('Sur iPhone / iPad').waitFor();
    await page.locator('[data-school-page="teacher"]').click();
    await page.locator('#teacher-grade-form').waitFor();
    if (await page.locator('#teacher-grade-form .teacher-grade-entry-table thead th').allTextContents().then(x=>x.join('|')) !== 'Élève|Note|Moyenne générale') throw new Error('Gradebook table columns are incorrect');
    if (await page.locator('#teacher-grade-form .teacher-grade-entry-table tbody tr').count() !== 0) throw new Error('Gradebook table should remain empty until student rows are configured');
    if (await page.locator('#teacher-grade-form input[name^="grade_"]').count() !== 0) throw new Error('No student grade inputs should be shown before the roster is populated');
    if (!(await page.locator('#teacher-grade-form [name="graded_on"]').count())) throw new Error('Grade date field is missing');
    if (!(await page.locator('#teacher-grade-form #teacher-grade-scale').count())) throw new Error('Grade scale selector missing');
    await page.locator('#teacher-grade-form #teacher-grade-scale').selectOption('18');
    if (await page.locator('#teacher-grade-form #teacher-grade-scale').inputValue() !== '18') throw new Error('Grade scale selector did not retain the selected denominator');
    await page.locator('#teacher-coefficient-toggle').click();
    if (!(await page.locator('#teacher-coefficient-wrap').isVisible())) throw new Error('Coefficient control did not open');
    console.log('PASS: Gradebook shows only the requested column headings with empty rows; scale and coefficient controls respond.');
    await page.locator('[data-teacher-tab="sanctions"]').click();
    await page.locator('#teacher-sanction-form').waitFor();
    await page.locator('[data-teacher-tab="attendance"]').click();
    await page.locator('#teacher-attendance-form').waitFor();
    await page.locator('[data-teacher-tab="lessons"]').click();
    await page.locator('#teacher-lesson-form').waitFor();
    await page.locator('[data-teacher-tab="assistant"]').click();
    await page.locator('#teacher-ai-form').waitFor();
    await page.locator('#teacher-ai-form [name="subject"]').fill('Tajwid');
    await page.locator('#teacher-ai-form [name="topic"]').fill('Les règles du madd');
    await page.locator('#teacher-ai-form button[type="submit"]').click();
    await page.waitForFunction(() => document.getElementById('teacher-ai-output')?.value.includes('Objectif'));
    await page.locator('#teacher-ai-use').click();
    await page.locator('#teacher-lesson-form').waitFor();
    if ((await page.locator('#teacher-lesson-form [name="content"]').inputValue()).length < 20) throw new Error('AI draft was not transferred to the lesson form');
    await page.evaluate(() => { window.madinaProfile.role='super_admin'; const nav=document.querySelector('[data-school-page="admin"]'); nav.hidden=false; nav.click(); });
    await page.locator('[data-admin-go="maintenance"]').click();
    await page.locator('#maintenance-admin-form').waitFor();
    if (!(await page.locator('#maintenance-enabled').count())) throw new Error('Super-admin maintenance control missing');
    await page.locator('#maintenance-enabled').check();
    await page.locator('input[data-maintenance-role][value="enseignant"]').check();
    await page.locator('#maintenance-admin-form button[type="submit"]').click();
    await page.getByText(/Accès autorisé/).waitFor();
    await page.locator('[data-admin-go="security"]').click();
    await page.locator('#security-scan-button').waitFor();
    await page.locator('#security-scan-button').click();
    await page.getByText(/fichier\(s\) inspecté\(s\)/).waitFor();
    if (!(await page.locator('#security-scan-results').textContent()).includes('fichier')) throw new Error('Security scan did not report inspected files');
    await page.getByRole('button', { name: '＋ Créer un compte' }).click();
    await page.locator('#admin-invite-form').waitFor();
    await page.locator('#admin-invite-form [name="role"]').selectOption('eleve');
    if (!(await page.locator('#admin-account-password-wrap').isVisible())) throw new Error('Student account password field should be visible');
    if (await page.locator('#admin-account-email-wrap').isVisible()) throw new Error('Student account email field should be hidden');
    if (!(await page.locator('#admin-invite-form [name="password"]').evaluate(el => el.required))) throw new Error('Student password should be required');
    await page.locator('#admin-invite-form [name="role"]').selectOption('parent');
    if (!(await page.locator('#admin-account-password-wrap').isVisible())) throw new Error('Parent account password field should be visible');
    await page.locator('#admin-invite-form [name="role"]').selectOption('enseignant');
    if (!(await page.locator('#admin-account-email-wrap').isVisible())) throw new Error('Teacher email field should be visible');
    if (!(await page.locator('#admin-account-password-wrap').isVisible())) throw new Error('Teacher password field should remain visible for direct account creation');
    if (!(await page.locator('#admin-invite-form [name="password"]').evaluate(el => el.required))) throw new Error('Teacher password should be required for direct account creation');
    await page.locator('#admin-invite-form [name="full_name"]').fill('Professeur Test');
    await page.locator('#admin-invite-form [name="email"]').fill('prof@test.fr');
    await page.locator('#admin-invite-form [name="username"]').fill('prof.test');
    await page.locator('#admin-invite-form [name="password"]').fill('TestPass123!');
    await page.locator('#admin-invite-form [name="role"]').selectOption('enseignant');
    const accountFormState = await page.locator('#admin-invite-form').evaluate(form => ({
      valid: form.checkValidity(),
      invalid: [...form.elements].filter(el => !el.checkValidity()).map(el => ({name:el.name,value:el.value,required:el.required,type:el.type,validationMessage:el.validationMessage}))
    }));
    if (!accountFormState.valid) throw new Error('Admin account test form is invalid: ' + JSON.stringify(accountFormState));
    await page.locator('#admin-invite-form').evaluate(form => form.addEventListener('submit', () => { window.__adminSubmitEventSeen = true; }, true));
    await page.locator('#admin-invite-form').evaluate(form => form.requestSubmit());
    try { await page.getByText('Compte créé et activé directement').waitFor({timeout:8000}); }
    catch (error) {
      const diagnostic = await page.evaluate(() => ({
        status: document.querySelector('#admin-invite-status')?.textContent || 'status absent',
        submitEventSeen: !!window.__adminSubmitEventSeen,
        accountClickSeen: !!window.__madinaAdminCreateSubmitSeen,
        documentSubmitSeen: !!window.__madinaAdminSubmitSeen,
        documentSubmitTarget: window.__madinaAdminSubmitTargetId || null,
        delegatedHandlerBound: !!window.madinaAdminInviteSubmitBound,
        formHandlerBound: document.querySelector('#admin-invite-form')?.dataset.submitHandlerBound || null,
        buttonDisabled: document.querySelector('#admin-invite-form button[type="submit"]')?.disabled,
        pageTitle: document.querySelector('#page-title')?.textContent,
        auth: document.documentElement.dataset.auth
      }));
      throw new Error('Admin account creation did not finish. Diagnostic: ' + JSON.stringify(diagnostic) + '. Form: ' + JSON.stringify(accountFormState) + '. Browser errors: ' + errors.join(' | '));
    }
    await page.locator('#admin-accounts-search').waitFor();
    const singleRole = page.locator('#admin-account-role');
    if (!(await singleRole.locator('option[value="testeur"]').count())) throw new Error('Tester role is missing from single account creation');
    await page.locator('[data-account-mode="bulk"]').click();
    await page.locator('#admin-bulk-rows').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('#admin-bulk-rows tr').length === 5, { timeout: 5000 });
    if (await page.locator('#admin-bulk-rows tr').count() !== 5) throw new Error('Bulk account table should start with five editable rows');
    const bulkRole = page.locator('#admin-bulk-rows tr').first().locator('[data-bulk-role]');
    if (!(await bulkRole.locator('option[value="testeur"]').count())) throw new Error('Tester role is missing from bulk account table');
    await bulkRole.selectOption('testeur');
    if (!(await page.locator('#admin-bulk-rows tr').first().locator('[data-bulk-email]').evaluate(el => el.required))) throw new Error('Tester role must require an email');
    await page.locator('#admin-bulk-add-row').click();
    if (await page.locator('#admin-bulk-rows tr').count() !== 6) throw new Error('Add row button did not append a bulk account row');
    await page.locator('[data-account-mode="single"]').click();

    if (!(await page.locator('#admin-accounts-list .admin-tester-badge').filter({hasText:'TESTEUR'}).isVisible())) throw new Error('Teacher tester badge is missing in accounts vault');
    const testerRow = page.locator('#admin-accounts-list [data-account-search-row]').filter({ has: page.locator('.admin-tester-badge') });
    const testerRoleSelect = testerRow.locator('[data-account-role]');
    if (!(await testerRoleSelect.locator('option[value="testeur"]').count())) throw new Error('Tester role is missing from the tester account role dropdown');
    if (await testerRoleSelect.inputValue() !== 'testeur') throw new Error('Existing tester account is not selected as Testeur in the role dropdown');
    await page.locator('#admin-accounts-search').fill('prof-test');
    if (await page.locator('#admin-accounts-list [data-account-search-row]:visible').count() !== 1) throw new Error('Accounts vault search did not filter by username');
    await page.locator('#admin-accounts-search').fill('aucun-resultat');
    if (await page.locator('#admin-accounts-list [data-account-search-row]:visible').count() !== 0) throw new Error('Accounts vault search did not hide non-matching accounts');
    await page.locator('#admin-accounts-search').fill('');
    if (await page.locator('#admin-accounts-list [data-account-search-row]:visible').count() !== 2) throw new Error('Clearing accounts vault search did not restore all account rows');
    await page.locator('[data-admin-go="teachers"]').click();
    await page.locator('#admin-teacher-assignments').waitFor();
    await page.locator('#admin-assignment-form').waitFor();
    await page.locator('[data-admin-go="students"]').click();
    await page.locator('#admin-student-assignments').waitFor();
    await page.locator('#admin-parent-link-form').waitFor();
    await page.locator('[data-page="messages"]').click();
    await page.locator('#madina-messaging').waitFor();
    await page.locator('#message-recipient').waitFor();
    if (!(await page.locator('#message-recipient option').count())) throw new Error('Messaging contacts were not loaded');
    await page.locator('#message-recipient').selectOption('teacher-2');
    await page.locator('#message-new-form button[type="submit"]').click();
    await page.locator('#message-send-form').waitFor();
    await page.locator('#message-body').fill('Bonjour, test de messagerie.');
    await page.locator('#message-send-form button[type="submit"]').click();
    await page.getByText('Message envoyé.').waitFor();
    await page.locator('[data-page="documents"]').click();
    await page.locator('#madina-documents-root').waitFor();
    await page.locator('#school-resources-list').waitFor();
    await page.locator('#school-resource-form').waitFor();
    await page.locator('#family-documents-list').waitFor();
    await page.locator('[data-page="enrollment"]').click();
    await page.locator('#madina-enrollment-root').waitFor();
    await page.locator('#enrollment-settings-form').waitFor();
    if (!(await page.locator('#madina-enrollment-root').textContent()).includes('La première inscription se fait directement à la madrassah')) throw new Error('Enrollment page must keep first registration on site');
    console.log('PASS: Private messaging, document library, family document area and enrollment settings open.');
    await page.evaluate(() => { const nav=document.querySelector('[data-school-page="account"]'); nav.hidden=false; nav.click(); });
    await page.locator('#account-class-roster').waitFor();
    if (!(await page.locator('#account-class-roster').textContent()).includes('Professeur test') || !(await page.locator('#account-class-roster').textContent()).includes('Élève test')) throw new Error('Account class roster does not show students and teachers');
    if (errors.length) throw new Error('Browser JavaScript errors:\n' + errors.join('\n---\n'));
    console.log('PASS: mocked Supabase session authenticates; dashboard visible; all 12 menu destinations open; dashboard Quran shortcut works; no uncaught browser errors.');
  } finally {
    await mainContext.close().catch(() => {});
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
