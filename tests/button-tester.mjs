import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE_URL = process.env.MADINA_TEST_URL || 'https://madrassah-al-madina.github.io/madrassah-al-madina/';
const report = {
  site: BASE_URL,
  startedAt: new Date().toISOString(),
  accountsTested: [],
  summary: { passed: 0, failed: 0, skipped: 0 },
  navigation: [],
  buttons: [],
  errors: [],
  notes: []
};

function add(status, collection, item) {
  report[collection].push({ status, ...item });
  report.summary[status === 'PASS' ? 'passed' : status === 'FAIL' ? 'failed' : 'skipped']++;
}

function readAccounts() {
  const raw = process.env.MADINA_TEST_ACCOUNTS_JSON;
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('MADINA_TEST_ACCOUNTS_JSON doit être un tableau JSON.');
  return parsed.filter(account => account && account.role && account.identifier && account.password);
}

const browser = await chromium.launch({ headless: true });
try {
  const accounts = readAccounts();
  const targets = accounts.length ? accounts : [{ role: 'public', public: true }];
  for (const account of targets) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    const prefix = String(account.role || 'public');
    page.on('pageerror', error => report.errors.push({ role: prefix, type: 'pageerror', message: error.message }));
    page.on('console', message => {
      if (message.type() === 'error') report.errors.push({ role: prefix, type: 'console', message: message.text() });
    });
    try {
      const response = await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
      if (!response || !response.ok()) throw new Error('Site inaccessible : HTTP ' + (response?.status() ?? 'inconnu'));
      await page.waitForTimeout(1800);

      if (!account.public) {
        await page.locator('#madina-identifier').fill(account.identifier);
        await page.locator('#madina-password').fill(account.password);
        await page.locator('#madina-submit').click();
        await page.locator('.app-shell:not([hidden])').waitFor({ state: 'visible', timeout: 25000 });
        report.accountsTested.push(prefix);
        add('PASS', 'navigation', { role: prefix, label: 'Connexion', selector: '#madina-submit' });
      } else {
        const login = page.locator('#madina-submit');
        if (await login.isVisible() && await login.isEnabled()) {
          add('PASS', 'navigation', { role: prefix, label: 'Bouton de connexion visible et activé', selector: '#madina-submit' });
        } else {
          add('FAIL', 'navigation', { role: prefix, label: 'Bouton de connexion', reason: 'Absent, masqué ou désactivé.' });
        }
        const forgot = page.locator('#madina-forgot');
        if (await forgot.isVisible().catch(() => false) && await forgot.isEnabled().catch(() => false)) {
          let dialogSeen = false;
          page.once('dialog', async dialog => { dialogSeen = true; await dialog.dismiss(); });
          await forgot.click();
          await page.waitForTimeout(250);
          if (dialogSeen) add('PASS', 'navigation', { role: prefix, label: 'Mot de passe oublié' });
          else add('SKIP', 'navigation', { role: prefix, label: 'Mot de passe oublié', reason: 'Aucune boîte de dialogue détectée ; vérification manuelle nécessaire.' });
        }
      }

      const navItems = await page.locator('#navigation button[data-page], #navigation button[data-school-page]').evaluateAll(elements => elements.map(el => ({
        kind: el.hasAttribute('data-page') ? 'page' : 'school',
        key: el.getAttribute('data-page') || el.getAttribute('data-school-page'),
        label: (el.innerText || el.getAttribute('aria-label') || el.title || 'Sans titre').replace(/\\s+/g, ' ').trim(),
        visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
        disabled: !!el.disabled
      })));
      if (!account.public && !navItems.length) {
        add('FAIL', 'navigation', { role: prefix, label: 'Navigation principale', reason: 'Aucun bouton de navigation trouvé après connexion.' });
      }

      const seenButtons = new Set();
      async function inventoryButtonsForCurrentPage() {
        const currentTitle = (await page.locator('#page-title').textContent().catch(() => '')).trim() || 'Page publique';
        const found = await page.locator('button:visible, [role="button"]:visible').evaluateAll(elements => elements.map(el => ({
          label: (el.innerText || el.getAttribute('aria-label') || el.title || 'Bouton sans texte').replace(/\\s+/g, ' ').trim(),
          id: el.id || '',
          disabled: !!el.disabled,
          type: el.getAttribute('type') || 'button'
        })));
        for (const button of found) {
          const key = [currentTitle, button.id, button.label].join('|');
          if (seenButtons.has(key)) continue;
          seenButtons.add(key);
          const risky = button.type === 'submit' || /supprimer|effacer|retirer|ajouter|créer|creer|enregistrer|sauvegarder|publier|envoyer|valider|confirmer|déconnexion|logout|payer|inscrire|affecter/i.test(button.label);
          add('SKIP', 'buttons', {
            role: prefix, ...button, page: currentTitle,
            reason: button.disabled ? 'Bouton désactivé.' :
              risky ? 'Inventorié sans clic : action susceptible de modifier des données.' :
              'Bouton repéré et activé ; son action doit être testée dans un scénario dédié sans risque.'
          });
        }
      }
      await inventoryButtonsForCurrentPage();

      for (const item of navItems) {
        const selector = item.kind === 'page' ? '[data-page="' + item.key + '"]' : '[data-school-page="' + item.key + '"]';
        if (!item.visible || item.disabled) {
          add('SKIP', 'navigation', { role: prefix, label: item.label, selector, reason: 'Bouton masqué ou désactivé pour ce rôle.' });
          continue;
        }
        try {
          await page.locator(selector).first().click({ timeout: 7000 });
          await page.waitForTimeout(650);
          const state = await page.evaluate(() => ({
            title: document.querySelector('#page-title')?.textContent?.trim() || '',
            content: document.querySelector('#page-content')?.innerText?.trim() || ''
          }));
          if (!state.title || !state.content) throw new Error('La page est vide après le clic.');
          add('PASS', 'navigation', { role: prefix, label: item.label, selector, pageTitle: state.title });
          await inventoryButtonsForCurrentPage();
        } catch (error) {
          add('FAIL', 'navigation', { role: prefix, label: item.label, selector, reason: error.message });
        }
      }

      report.notes.push(prefix + ' : les boutons de navigation ont été cliqués ; les boutons qui peuvent créer, envoyer, supprimer ou modifier des données sont uniquement inventoriés.');
    } catch (error) {
      add('FAIL', 'navigation', { role: prefix, label: 'Parcours de test', reason: error.message });
    } finally {
      await context.close();
    }
  }

  if (!accounts.length) {
    report.notes.push('Aucun compte de rôle fourni : seul l’espace public a été contrôlé. Pour tester les espaces Élève, Parent, Prof, Directeur, Super Admin et Testeur, ajouter des comptes de test dédiés dans le secret GitHub MADINA_TEST_ACCOUNTS_JSON.');
  }
  for (const error of report.errors) {
    add('FAIL', 'navigation', { role: error.role, label: 'Erreur ' + error.type, reason: error.message });
  }
} finally {
  report.finishedAt = new Date().toISOString();
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync('test-results/button-tester.json', JSON.stringify(report, null, 2));
  const lines = [
    '# Bot testeur — Madrassah Al Madina', '',
    '- Site : ' + report.site,
    '- Comptes/rôles connectés : ' + (report.accountsTested.join(', ') || 'aucun'),
    '- Réussis : ' + report.summary.passed,
    '- Échecs : ' + report.summary.failed,
    '- Ignorés : ' + report.summary.skipped, '',
    '## Navigation'
  ];
  for (const item of report.navigation) lines.push('- **' + item.status + '** — ' + item.role + ' — ' + item.label + (item.pageTitle ? ' → ' + item.pageTitle : '') + (item.reason ? ' — ' + item.reason : ''));
  lines.push('', '## Boutons inventoriés');
  for (const item of report.buttons) lines.push('- **' + item.status + '** — ' + item.role + ' — ' + item.label + ' (' + item.page + ') — ' + item.reason);
  lines.push('', '## Remarques', ...report.notes.map(note => '- ' + note));
  fs.writeFileSync('test-results/button-tester.md', lines.join('\\n'));
  console.log(lines.join('\\n'));
  await browser.close();
  if (report.summary.failed > 0) process.exitCode = 1;
}
