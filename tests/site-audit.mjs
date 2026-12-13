import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE_URL = process.env.MADINA_TEST_URL || 'https://madrassah-al-madina.github.io/madrassah-al-madina/';
const report = {
  site: BASE_URL,
  startedAt: new Date().toISOString(),
  mode: process.env.MADINA_TEST_IDENTIFIER && process.env.MADINA_TEST_PASSWORD ? 'authenticated' : 'public',
  summary: { passed: 0, failed: 0, skipped: 0 },
  navigation: [],
  buttons: [],
  consoleErrors: [],
  pageErrors: [],
  notes: []
};

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

page.on('console', message => {
  if (message.type() === 'error') report.consoleErrors.push(message.text());
});
page.on('pageerror', error => report.pageErrors.push(error.stack || error.message));
page.on('requestfailed', request => report.notes.push('Requête échouée : ' + request.url() + ' — ' + (request.failure()?.errorText || 'inconnue')));

try {
  const response = await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
  if (!response || !response.ok()) throw new Error('Le site ne répond pas correctement : HTTP ' + (response?.status() ?? 'inconnu'));

  await page.waitForTimeout(2500);

  const identifier = process.env.MADINA_TEST_IDENTIFIER;
  const password = process.env.MADINA_TEST_PASSWORD;
  if (identifier && password) {
    await page.locator('#madina-identifier').fill(identifier);
    await page.locator('#madina-password').fill(password);
    await page.locator('#madina-submit').click();
    try {
      await page.locator('.app-shell:not([hidden])').waitFor({ state: 'visible', timeout: 25000 });
      report.notes.push('Connexion de test réussie. Aucun mot de passe n’est écrit dans le rapport.');
    } catch {
      const message = await page.locator('#madina-error').textContent().catch(() => '');
      throw new Error('Connexion de test impossible. ' + (message || 'Vérifie les identifiants de test dans les secrets GitHub.'));
    }
  } else {
    report.notes.push('Mode public : les espaces nécessitant une connexion ne sont pas testés. Configure MADINA_TEST_IDENTIFIER et MADINA_TEST_PASSWORD dans les secrets GitHub pour les tester.');
  }

  const seenButtons = new Set();
  async function inventoryCurrentPageButtons() {
    const currentButtons = await page.locator('button:visible, [role="button"]:visible').evaluateAll(elements => elements.map(el => ({
      label: (el.innerText || el.getAttribute('aria-label') || el.title || 'Bouton sans texte').replace(/\s+/g, ' ').trim(),
      id: el.id || '',
      type: el.getAttribute('type') || 'button',
      disabled: el.disabled,
      page: document.querySelector('#page-title')?.textContent?.trim() || document.querySelector('.auth-card h1')?.textContent?.trim() || 'Page publique'
    })));
    for (const item of currentButtons) {
      const key = [item.page, item.id, item.label].join('|');
      if (seenButtons.has(key)) continue;
      seenButtons.add(key);
      const risky = item.type === 'submit' || /supprimer|effacer|retirer|ajouter|créer|creer|enregistrer|sauvegarder|publier|envoyer|valider|confirmer|déconnexion|logout|payer|inscrire|affecter/.test(item.label.toLowerCase());
      report.buttons.push({
        ...item,
        status: risky ? 'NOT_AUTO_CLICKED' : 'INVENTORIED',
        reason: risky ? 'Action potentiellement modificatrice : non cliquée automatiquement pour protéger les données.' : 'Bouton repéré ; son action métier doit être vérifiée avec un scénario de test dédié.'
      });
      if (risky) report.summary.skipped++;
    }
  }

  await inventoryCurrentPageButtons();

  if (report.mode === 'public') {
    const loginButton = page.locator('#madina-submit');
    const forgotButton = page.locator('#madina-forgot');
    if (await loginButton.isVisible().catch(() => false) && await loginButton.isEnabled().catch(() => false)) {
      report.navigation.push({ label: 'Connexion', selector: '#madina-submit', status: 'PASS', pageTitle: 'Connexion' });
      report.summary.passed++;
    } else {
      report.navigation.push({ label: 'Connexion', selector: '#madina-submit', status: 'FAIL', reason: 'Le bouton de connexion est absent, masqué ou désactivé.' });
      report.summary.failed++;
    }
    if (await forgotButton.isVisible().catch(() => false) && await forgotButton.isEnabled().catch(() => false)) {
      let recoveryPromptSeen = false;
      page.once('dialog', async dialog => { recoveryPromptSeen = true; await dialog.dismiss(); });
      await forgotButton.click();
      await page.waitForTimeout(300);
      if (!recoveryPromptSeen) throw new Error('Le bouton n’a pas ouvert la demande d’adresse e-mail.');
      report.navigation.push({ label: 'Mot de passe oublié', selector: '#madina-forgot', status: 'PASS', pageTitle: 'Récupération du compte' });
      report.summary.passed++;
    } else {
      report.navigation.push({ label: 'Mot de passe oublié', selector: '#madina-forgot', status: 'FAIL', reason: 'Le bouton de récupération est absent, masqué ou désactivé.' });
      report.summary.failed++;
    }
    report.notes.push('Mode public : les espaces après connexion ne sont pas testés ici. Le test navigateur avec session Supabase simulée couvre les fonctions internes ; ajoute des identifiants de test dans les secrets GitHub pour un test réel des rôles et des données.');
  }

  const navButtons = page.locator('#navigation button[data-page], #navigation button[data-school-page]');
  const navCount = report.mode === 'authenticated' ? await navButtons.count() : 0;
  if (report.mode !== 'authenticated') report.notes.push('Navigation privée ignorée dans ce rapport public : aucun faux résultat de clic n’est comptabilisé.');

  for (let i = 0; i < navCount; i++) {
    const button = navButtons.nth(i);
    const visible = await button.isVisible().catch(() => false);
    const enabled = await button.isEnabled().catch(() => false);
    const label = (await button.innerText().catch(() => '')).replace(/\s+/g, ' ').trim() || 'Bouton sans texte';
    const selector = await button.getAttribute('data-page') || await button.getAttribute('data-school-page') || '';
    if (!visible || !enabled) {
      report.navigation.push({ label, selector, status: 'SKIP', reason: 'Bouton masqué ou désactivé selon le rôle.' });
      report.summary.skipped++;
      continue;
    }

    try {
      await button.click({ timeout: 7000 });
      await page.waitForTimeout(900);
      const title = (await page.locator('#page-title').textContent().catch(() => '')).trim();
      const content = await page.locator('#page-content').innerText().catch(() => '');
      if (!title || !content.trim()) throw new Error('La page ne s’affiche pas ou reste vide.');
      report.navigation.push({ label, selector, status: 'PASS', pageTitle: title });
      report.summary.passed++;
      await inventoryCurrentPageButtons();
    } catch (error) {
      report.navigation.push({ label, selector, status: 'FAIL', reason: error.message });
      report.summary.failed++;
    }
  }



  await inventoryCurrentPageButtons();

  if (report.consoleErrors.length || report.pageErrors.length) {
    report.summary.failed += report.consoleErrors.length + report.pageErrors.length;
  }
} catch (error) {
  report.fatalError = error.message;
  report.summary.failed++;
} finally {
  report.finishedAt = new Date().toISOString();
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync('test-results/madina-audit.json', JSON.stringify(report, null, 2));
  const lines = [
    '# Rapport de test — Madrassah Al Madina',
    '',
    '- Site : ' + report.site,
    '- Mode : ' + report.mode,
    '- Réussis : ' + report.summary.passed,
    '- Échecs : ' + report.summary.failed,
    '- Non testés / ignorés : ' + report.summary.skipped,
    '',
    '## Navigation'
  ];
  for (const item of report.navigation) lines.push('- **' + item.status + '** — ' + item.label + (item.pageTitle ? ' → ' + item.pageTitle : '') + (item.reason ? ' — ' + item.reason : ''));
  lines.push('', '## Boutons repérés');
  for (const item of report.buttons) lines.push('- **' + item.status + '** — ' + item.label + (item.page ? ' (' + item.page + ')' : '') + ' — ' + item.reason);
  lines.push('', '## Erreurs JavaScript');
  for (const error of report.consoleErrors) lines.push('- Console : ' + error);
  for (const error of report.pageErrors) lines.push('- Page : ' + error);
  if (report.fatalError) lines.push('', '## Erreur bloquante', report.fatalError);
  lines.push('', '## Remarques', ...report.notes.map(note => '- ' + note));
  fs.writeFileSync('test-results/madina-audit.md', lines.join('\n'));
  await browser.close();
  console.log(lines.join('\n'));
  if (report.summary.failed > 0) process.exitCode = 1;
}
