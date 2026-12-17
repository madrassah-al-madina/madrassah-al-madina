(() => {
  const SUPABASE_URL = 'https://iyrofoduznxebjvweebr.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_FySVZO2CYXh6CTvfbTzzSQ_7SEP7pnS';

  const shell = document.querySelector('.app-shell');
  if (!shell) return;
  document.documentElement.dataset.auth = 'loading';
  document.body.classList.remove('authenticated');
  shell.hidden = true;

  const REMEMBER_DURATION_MS = 60 * 24 * 60 * 60 * 1000;
  const REMEMBER_UNTIL_KEY = 'madinaRememberUntil';
  const AUTH_STORAGE_KEY = 'sb-iyrofoduznxebjvweebr-auth-token';
  let rememberDevice = localStorage.getItem('madinaRememberDevice') !== 'false';

  // Les anciennes sessions mémorisées (avant la limite de 2 mois) reçoivent
  // une première échéance de 60 jours au lieu d'être supprimées au déploiement.
  if (rememberDevice && localStorage.getItem(AUTH_STORAGE_KEY)) {
    let rememberUntil = Number(localStorage.getItem(REMEMBER_UNTIL_KEY) || 0);
    if (!rememberUntil) {
      rememberUntil = Date.now() + REMEMBER_DURATION_MS;
      localStorage.setItem(REMEMBER_UNTIL_KEY, String(rememberUntil));
    }
    if (Date.now() >= rememberUntil) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(REMEMBER_UNTIL_KEY);
    }
  }

  const storage = {
    getItem: key => {
      if (!rememberDevice) return sessionStorage.getItem(key);
      const rememberUntil = Number(localStorage.getItem(REMEMBER_UNTIL_KEY) || 0);
      if (rememberUntil && Date.now() >= rememberUntil) {
        localStorage.removeItem(key);
        localStorage.removeItem(REMEMBER_UNTIL_KEY);
        return null;
      }
      return localStorage.getItem(key);
    },
    setItem: (key, value) => {
      const target = rememberDevice ? localStorage : sessionStorage;
      target.setItem(key, value);
      // Prolonge la période de souvenir de 60 jours à chaque renouvellement
      // effectif du jeton, au lieu de laisser expirer une session utilisée.
      if (rememberDevice && key === AUTH_STORAGE_KEY) {
        localStorage.setItem(REMEMBER_UNTIL_KEY, String(Date.now() + REMEMBER_DURATION_MS));
      }
    },
    removeItem: key => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
      if (key === AUTH_STORAGE_KEY) localStorage.removeItem(REMEMBER_UNTIL_KEY);
    }
  };

  const style = document.createElement('style');
  style.textContent = `
    html:not([data-auth="app"]) .app-shell{display:none!important}
    html:not([data-auth="login"]) .auth-screen{display:none!important}
    .auth-screen{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 20% 10%,#1b5948 0,#0b211c 42%,#071410 100%);font-family:inherit;color:#f7f5ed}
    .auth-card{width:min(100%,440px);padding:34px;background:#102b23;border:1px solid rgba(210,178,92,.35);border-radius:22px;box-shadow:0 24px 80px #0008}
    .auth-brand{display:flex;align-items:center;gap:14px;margin-bottom:26px}
    .auth-logo{width:76px;height:76px;object-fit:contain;flex:0 0 76px;border-radius:18px;background:#052f27}.maintenance-logo{display:block;width:88px;height:88px;object-fit:contain;margin:0 auto 18px;border-radius:20px;background:#052f27}
    .auth-brand b{display:block;font-size:19px}.auth-brand small{color:#d3b56c;letter-spacing:2px}
    .auth-card h1{font-size:25px;margin:0 0 8px}.auth-muted{color:#bdc9c1;margin:0 0 24px}
    .auth-card label{display:block;margin:15px 0 7px;color:#e9e4d7;font-size:14px}
    .auth-card input[type=email],.auth-card input[type=password],.auth-card input[type=text],.auth-card input[type=tel]{box-sizing:border-box;width:100%;padding:13px 14px;border:1px solid #49675b;border-radius:10px;background:#091b16;color:white;font:inherit;outline:none}
    .auth-card input:focus{border-color:#d3b56c}
    .onboard-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}.onboard-grid label{margin-top:12px}.onboard-grid input,.onboard-grid select{box-sizing:border-box;width:100%;padding:12px;border:1px solid #49675b;border-radius:10px;background:#091b16;color:white;font:inherit}.onboard-full{grid-column:1/-1}.onboard-note{color:#bdc9c1;font-size:13px;line-height:1.5;margin:8px 0 16px}.onboard-section{color:#d3b56c;font-size:13px;font-weight:700;letter-spacing:.5px;margin-top:18px}.auth-remember{display:flex!important;align-items:center;gap:9px;margin:16px 0!important;color:#cbd5ce!important}
    .auth-remember input{accent-color:#d3b56c}
    .auth-actions{display:flex;gap:10px;align-items:center;justify-content:space-between;margin-top:18px}
    .auth-submit{width:100%;padding:13px;border:0;border-radius:10px;background:#d3b56c;color:#102b23;font-weight:700;font-size:15px;cursor:pointer}
    .auth-link{border:0;background:none;color:#e4ca85;text-decoration:underline;cursor:pointer;font:inherit;padding:8px 0}
    .auth-error{min-height:20px;margin-top:14px;color:#ffb4a9;font-size:14px}
    .auth-user{color:#d3b56c;font-size:13px;margin-top:14px}
    .auth-secondary{width:100%;margin-top:10px;padding:12px;border:1px solid #49675b;border-radius:10px;background:transparent;color:#f7f5ed;font:inherit;cursor:pointer}
  `;
  document.head.appendChild(style);

  const screen = document.createElement('main');
  screen.className = 'auth-screen';
  screen.innerHTML = `
    <section class="auth-card" aria-label="Connexion Madrassah Al Madina">
      <div class="auth-brand"><img class="auth-logo" src="./madina-logo.webp?v=20261213-uploaded-logo-v2" alt="Logo Madrassah Al Madina"><span><b>Madrassah</b><small>AL MADINA</small></span></div>
      <p style="font-size:24px;margin:0 0 4px">السلام عليكم</p>
      <h1>Connexion</h1>
      <p class="auth-muted">Accède à ton espace sécurisé.</p>
      <form id="madina-login">
        <label for="madina-identifier">Identifiant</label>
        <input id="madina-identifier" type="text" autocomplete="username" required placeholder="Identifiant" value="">
        <label for="madina-password">Mot de passe</label>
        <input id="madina-password" type="password" autocomplete="current-password" required>
        <label class="auth-remember"><input id="madina-remember" type="checkbox"> Se souvenir de moi pendant 2 mois sur cet appareil</label>
        <button class="auth-submit" id="madina-submit" type="submit">Se connecter</button>
      </form>
      <div class="auth-actions"><button class="auth-link" id="madina-forgot" type="button">Mot de passe oublié ?</button></div><p style="margin:18px 0 0;text-align:center;font-size:13px;color:#bdc9c1">Première inscription ? <a href="./inscription.html" style="color:#e4ca85;text-decoration:underline">Remplir le dossier d’inscription</a></p>
      <p class="auth-error" id="madina-error" role="status"></p>
      <p class="auth-user">Espace réservé aux membres autorisés de la madrassah.</p>
    </section>`;
  document.body.prepend(screen);
  const maintenanceScreen = document.createElement('main');
  maintenanceScreen.id = 'madina-maintenance-screen';
  maintenanceScreen.hidden = true;
  maintenanceScreen.style.cssText = 'min-height:100vh;display:none;place-items:center;padding:24px;box-sizing:border-box;background:radial-gradient(circle at 20% 10%,#1b5948 0,#0b211c 42%,#071410 100%);color:#f7f5ed;text-align:center;font-family:inherit';
  maintenanceScreen.innerHTML = '<section style="width:min(100%,560px);padding:36px 28px;border:1px solid rgba(210,178,92,.35);border-radius:22px;background:#102b23;box-shadow:0 24px 80px #0008"><img class="maintenance-logo" src="./madina-logo.webp?v=20261213-uploaded-logo-v2" alt="Logo Madrassah Al Madina"><p style="color:#d3b56c;letter-spacing:2px;font-size:11px;font-weight:700">MADRASSAH AL MADINA</p><h1 style="font-size:28px;margin:12px 0">Site en travaux</h1><p id="madina-maintenance-message" style="color:#bdc9c1;line-height:1.7">Notre site est temporairement en maintenance. Nous revenons très bientôt.</p><p style="color:#9aafa3;font-size:12px;margin-top:24px">Merci pour ta patience.</p></section>';
  document.body.appendChild(maintenanceScreen);

  // Source unique de vérité : loading | login | app
  function setAuthState(state) {
    document.documentElement.dataset.auth = state;
    document.body.classList.toggle('authenticated', state === 'app');
    shell.hidden = state !== 'app';
    screen.hidden = state !== 'login';
    maintenanceScreen.hidden = state !== 'maintenance';
    maintenanceScreen.style.display = state === 'maintenance' ? 'grid' : 'none';
    if (state === 'app') window.scrollTo(0, 0);
  }
  const form = screen.querySelector('#madina-login');
  const card = screen.querySelector('.auth-card');
  const recoveryForm = document.createElement('form');
  recoveryForm.id = 'madina-recovery';
  recoveryForm.hidden = true;
  recoveryForm.innerHTML = `
    <h1>Choisir un nouveau mot de passe</h1>
    <p class="auth-muted">Crée un mot de passe sécurisé pour ton compte.</p>
    <label for="madina-new-password">Nouveau mot de passe</label>
    <input id="madina-new-password" type="password" autocomplete="new-password" minlength="8" required>
    <label for="madina-confirm-password">Confirmer le mot de passe</label>
    <input id="madina-confirm-password" type="password" autocomplete="new-password" minlength="8" required>
    <button class="auth-submit" id="madina-recovery-submit" type="submit">Enregistrer le nouveau mot de passe</button>
    <button class="auth-secondary" id="madina-recovery-cancel" type="button">Retour à la connexion</button>
  `;
  card.appendChild(recoveryForm);
  const loginExtras = [form, screen.querySelector('.auth-actions'), screen.querySelector('.auth-user')];
  let recoveryMode = /type=recovery/.test(window.location.hash) || /type=recovery/.test(window.location.search);
  function showRecovery() {
    recoveryMode = true;
    setAuthState('login');
    loginExtras.forEach(element => { if (element) element.hidden = true; });
    recoveryForm.hidden = false;
    screen.querySelector('h1').hidden = true;
    screen.querySelector('.auth-muted').hidden = true;
    showError('');
  }
  function hideRecovery() {
    recoveryForm.hidden = true;
    loginExtras.forEach(element => { if (element) element.hidden = false; });
    screen.querySelector('h1').hidden = false;
    screen.querySelector('.auth-muted').hidden = false;
    showError('');
  }
  const identifier = screen.querySelector('#madina-identifier');
  const password = screen.querySelector('#madina-password');
  const remember = screen.querySelector('#madina-remember');
  const submit = screen.querySelector('#madina-submit');
  const errorBox = screen.querySelector('#madina-error');
  remember.checked = rememberDevice;

  function showError(message) { errorBox.textContent = message || ''; }

  let client;
  try {
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('Supabase library unavailable');
    }
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage }
    });
  } catch (error) {
    console.error('[Madrassah] Supabase initialization failed:', error);
    showLogin("Le service de connexion ne se charge pas. Vérifie ta connexion Internet puis actualise la page.");
    return;
  }
  window.madinaSupabase = client;

  // Démarrage hors ligne : ne pas attendre getSession(), qui peut rester bloqué
  // si Android n'a aucun réseau. On restaure uniquement le profil déjà mis en
  // cache après une connexion réussie ; les écritures restent désactivées hors ligne.
  function tryOfflineBoot() {
    if (navigator.onLine) return false;
    try {
      const rawSession = storage.getItem(AUTH_STORAGE_KEY);
      if (!rawSession) return false;
      const savedSession = JSON.parse(rawSession);
      const user = savedSession && savedSession.user;
      if (!user || !user.id || !savedSession.access_token) return false;
      if (!restoreOfflineProfile(user)) return false;
      window.addEventListener('online', () => window.location.reload(), { once: true });
      return true;
    } catch (error) {
      console.warn('[Madrassah] Démarrage hors ligne impossible :', error);
      return false;
    }
  }
  if (tryOfflineBoot()) return;
  function showLogin(message) {
    setAuthState('login');
    showError(message);
  }
  async function getMaintenanceSettings() {
    try {
      const { data, error } = await client.from('site_settings').select('maintenance_enabled,maintenance_message,maintenance_allowed_roles').eq('id', true).maybeSingle();
      if (error) { console.warn('[Madrassah] Maintenance status unavailable:', error.message); return null; }
      return data || null;
    } catch (error) { console.warn('[Madrassah] Maintenance check failed:', error); return null; }
  }
  function showMaintenance(message) {
    const text = maintenanceScreen.querySelector('#madina-maintenance-message');
    if (text) text.textContent = message || 'Notre site est temporairement en maintenance. Nous revenons très bientôt.';
    setAuthState('maintenance');
  }
  function restoreOfflineProfile(user) {
    try {
      const raw = storage.getItem('madina-offline-profile:' + user.id);
      if (!raw) return false;
      const profile = JSON.parse(raw);
      if (!profile || !profile.role) return false;
      window.madinaProfile = profile;
      window.madinaUserId = user.id;
      window.madinaSupabase = client;
      setAuthState('app');
      const role = String(profile.role || '').toLowerCase();
      const adminNav = document.querySelector('[data-school-page="admin"]');
      if (adminNav) {
        adminNav.hidden = !['super_admin', 'directeur'].includes(role);
        const label = adminNav.querySelector('span');
        if (label) label.textContent = role === 'directeur' ? 'Espace directeur' : 'Super administrateur';
      }
      const teacherNav = document.querySelector('[data-school-page="teacher"]');
      if (teacherNav) teacherNav.hidden = !['enseignant','teacher','professeur','administration','directeur','super_admin'].includes(role);
      const parentNav = document.querySelector('[data-school-page="parent"]');
      if (parentNav) parentNav.hidden = role !== 'parent';
      const contactsNav = document.getElementById('parent-contacts-nav');
      if (contactsNav) contactsNav.hidden = !['teacher','enseignant','professeur','directeur'].includes(role);
      const spacesNav = document.querySelector('[data-school-page="spaces"]');
      if (spacesNav) spacesNav.hidden = false;
      const accountNav = document.querySelector('[data-school-page="account"]');
      if (accountNav) accountNav.hidden = false;
      const chip = document.querySelector('.user-chip b');
      if (chip) chip.textContent = (profile.full_name || profile.username || 'A').charAt(0).toUpperCase();
      const welcome = document.querySelector('.welcome .muted');
      if (welcome) welcome.textContent = 'Mode hors connexion — ' + (profile.full_name || profile.username || 'membre') + '.';
      if (typeof window.madinaShowPage === 'function') window.madinaShowPage('dashboard');
      const pageContent = document.getElementById('page-content');
      if (pageContent && !document.getElementById('madina-offline-banner')) {
        const banner = document.createElement('div');
        banner.id = 'madina-offline-banner';
        banner.setAttribute('role','status');
        banner.style.cssText = 'margin:0 0 18px;padding:13px 16px;border:1px solid #d3b56c;border-radius:12px;background:#fff7df;color:#624b12;font-weight:600';
        banner.textContent = 'Mode hors connexion : tu peux consulter les pages déjà chargées sur cet appareil. Les notes, présences, messages et autres modifications ne seront pas enregistrés sans réseau.';
        pageContent.prepend(banner);
      }
      return true;
    } catch (error) {
      console.warn('[Madrassah] Profil hors connexion indisponible :', error);
      return false;
    }
  }

  async function showAuthenticated(user) {
    if (recoveryMode) return;
    const profileTimeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('profile_timeout')), 20000)
    );
    try {
      const profileRequest = client.from('profiles')
        .select('username, full_name, role, first_name, last_name, pronoun, phone, contact_email, emergency_contact_name, emergency_contact_phone, emergency_contact_relation')
        .eq('id', user.id)
        .single();
      const { data: profile, error } = await Promise.race([profileRequest, profileTimeout]);

      if (recoveryMode) return;
      if (error || !profile) {
        if (restoreOfflineProfile(user)) return;
        showLogin("Impossible de vérifier ton profil. Vérifie ta connexion ou contacte l'administration.");
        return;
      }
      try { storage.setItem('madina-offline-profile:' + user.id, JSON.stringify(profile)); } catch (_) {}
      window.madinaProfile = profile;
      window.madinaUserId = user.id;
      window.madinaSupabase = client;
      const maintenance = await getMaintenanceSettings();
      const role = String(profile.role || '').toLowerCase();
      const allowedRoles = Array.isArray(maintenance?.maintenance_allowed_roles) ? maintenance.maintenance_allowed_roles : ['super_admin'];
      const roleAliases = { enseignant:['enseignant','teacher','professeur'], teacher:['enseignant','teacher','professeur'], professeur:['enseignant','teacher','professeur'], eleve:['eleve','student'], student:['eleve','student'], parent:['parent'], administration:['administration'], directeur:['directeur'] };
      const canEnterDuringMaintenance = role === 'super_admin' || allowedRoles.includes(role) || (roleAliases[role] || []).some(alias => allowedRoles.includes(alias));
      if (maintenance?.maintenance_enabled && !canEnterDuringMaintenance) {
        showMaintenance(maintenance.maintenance_message);
        return;
      }
      setAuthState('app');
      const accountNav = document.querySelector('[data-school-page="account"]');
      if (accountNav) accountNav.hidden = false;
      const adminNav = document.querySelector('[data-school-page="admin"]');
      if (adminNav) {
        const role = String(profile.role || '').toLowerCase();
        adminNav.hidden = !['super_admin', 'directeur'].includes(role);
        const label = adminNav.querySelector('span');
        if (label) label.textContent = role === 'directeur' ? 'Espace directeur' : 'Super administrateur';
      }
      const teacherNav = document.querySelector('[data-school-page="teacher"]');
      if (teacherNav) teacherNav.hidden = !['enseignant','teacher','professeur','administration','directeur','super_admin'].includes(String(profile.role || '').toLowerCase());
      const parentNav = document.querySelector('[data-school-page="parent"]');
      if (parentNav) parentNav.hidden = role !== 'parent';
      const parentContactsNav = document.getElementById('parent-contacts-nav');
      if (parentContactsNav) parentContactsNav.hidden = !['teacher','enseignant','professeur','directeur'].includes((profile.role||'').toLowerCase());
      const spacesNav = document.querySelector('[data-school-page="spaces"]');
      if (spacesNav) spacesNav.hidden = false;
      const chip = document.querySelector('.user-chip');
      if(typeof window.madinaShowPage==='function')window.madinaShowPage('dashboard');else document.querySelector('[data-page="dashboard"]')?.click();
      if (chip) { const initial = chip.querySelector('b'); if (initial) initial.textContent = (profile.full_name || 'A').charAt(0).toUpperCase(); }
      const title = document.querySelector('.welcome .muted');
      if (title) title.textContent = 'Bienvenue, ' + (profile.full_name || profile.username || 'membre') + ' — ' + (profile.role || 'membre').replaceAll('_',' ') + '.';
    } catch (error) {
      console.error('[Madrassah] Profile loading failed:', error);
      if (!recoveryMode && restoreOfflineProfile(user)) return;
      if (!recoveryMode) showLogin(
        error?.message === 'profile_timeout'
          ? "Le profil met trop de temps à charger. Vérifie ta connexion puis réessaie."
          : "Impossible de charger ton profil. Vérifie ta connexion puis réessaie."
      );
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    rememberDevice = remember.checked;
    localStorage.setItem('madinaRememberDevice', String(rememberDevice));
    if (rememberDevice) {
      // Durée fixe de 60 jours à partir de cette connexion.
      localStorage.setItem(REMEMBER_UNTIL_KEY, String(Date.now() + REMEMBER_DURATION_MS));
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(REMEMBER_UNTIL_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    }
    showError('');
    submit.disabled = true;
    submit.textContent = 'Connexion…';
    const { data, error } = await client.functions.invoke('login-with-identifier', {
      body: { identifier: identifier.value.trim(), password: password.value }
    });
    submit.disabled = false;
    submit.textContent = 'Se connecter';
    if (data?.email_approval_required) {
      password.value = '';
      showError("Connexion depuis un pays hors de France détectée. Un lien sécurisé vient d'être envoyé à " + (data.email_hint || "l'adresse e-mail du compte") + ". Ouvre ce lien pour autoriser la connexion. Aucun accès n'est accordé avant cette validation.");
      return;
    }
    if (error || !data?.access_token || !data?.refresh_token) {
      showError(data?.error || "Identifiant ou mot de passe incorrect.");
      return;
    }
    const { data: sessionData, error: sessionError } = await client.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token
    });
    if (sessionError || !sessionData?.user) {
      showError("Connexion impossible. Réessaie dans un instant.");
      return;
    }
    password.value = '';
    await showAuthenticated(sessionData.user);
  });

  recoveryForm.addEventListener('submit', async event => {
    event.preventDefault();
    const nextPassword = recoveryForm.querySelector('#madina-new-password').value;
    const confirmation = recoveryForm.querySelector('#madina-confirm-password').value;
    const recoverySubmit = recoveryForm.querySelector('#madina-recovery-submit');
    if (nextPassword.length < 8) {
      showError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (nextPassword !== confirmation) {
      showError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    recoverySubmit.disabled = true;
    recoverySubmit.textContent = 'Enregistrement…';
    const { data, error } = await client.auth.updateUser({ password: nextPassword });
    recoverySubmit.disabled = false;
    recoverySubmit.textContent = 'Enregistrer le nouveau mot de passe';
    if (error) {
      showError("Impossible de modifier le mot de passe. Le lien a peut-être expiré : demande-en un nouveau.");
      return;
    }
    recoveryForm.reset();
    await showAuthenticated(data.user);
  });
  recoveryForm.querySelector('#madina-recovery-cancel').addEventListener('click', async () => {
    await client.auth.signOut();
    hideRecovery();
    showLogin('Tu peux maintenant te connecter.');
  });

  document.addEventListener('submit', async event => {
    if (event.target?.id !== 'madina-menu-recovery') return;
    event.preventDefault();
    const address = event.target.querySelector('#madina-menu-recovery-email').value.trim();
    const status = event.target.querySelector('#madina-menu-recovery-status');
    const button = event.target.querySelector('button[type="submit"]');
    if (!address) return;
    button.disabled = true;
    button.textContent = 'Envoi…';
    status.textContent = '';
    try {
      const { error } = await client.auth.resetPasswordForEmail(address, {
        redirectTo: 'https://madrassah-al-madina.github.io/madrassah-al-madina/'
      });
      status.textContent = error
        ? "Impossible d'envoyer le lien. Vérifie la configuration e-mail Supabase."
        : "Si cette adresse possède un compte, un e-mail de réinitialisation va être envoyé.";
    } catch (error) {
      console.error('[Madrassah] Password reset request failed:', error);
      status.textContent = "Le service ne répond pas. Réessaie dans un instant.";
    } finally {
      button.disabled = false;
      button.textContent = 'Recevoir le lien de réinitialisation';
    }
  });

  screen.querySelector('#madina-forgot').addEventListener('click', async () => {
    const address = window.prompt("Adresse e-mail de ton compte Super Admin :", "rojoaadil@gmail.com");
    if (!address || !address.trim()) return;
    showError("Envoi du lien de réinitialisation…");
    try {
      const redirectTo = 'https://madrassah-al-madina.github.io/madrassah-al-madina/';
      const { error } = await client.auth.resetPasswordForEmail(address.trim(), { redirectTo });
      if (error) {
        console.error('[Madrassah] Password reset request failed:', error);
        showError("Impossible d'envoyer le lien. Vérifie la configuration e-mail Supabase ou réessaie plus tard.");
      } else {
        showError("Demande envoyée. Vérifie la boîte de réception et les courriers indésirables de " + address.trim() + ".");
      }
    } catch (error) {
      console.error('[Madrassah] Password reset request failed:', error);
      showError("Le service de récupération ne répond pas. Réessaie dans un instant.");
    }
  });

  const logout = document.getElementById('logout');
  if (logout) {
    const replacement = logout.cloneNode(true);
    logout.replaceWith(replacement);
    replacement.addEventListener('click', async () => {
      await client.auth.signOut();
      showLogin("Tu es déconnecté.");
    });
  }

  let sessionCheckFinished = false;
  const sessionCheckTimeout = setTimeout(() => {
    if (!sessionCheckFinished && !recoveryMode) {
      console.warn('[Madrassah] Supabase session check timed out.');
      showLogin("La vérification de la session prend trop de temps. Tu peux réessayer de te connecter.");
    }
  }, 20000);

  client.auth.getSession().then(({ data, error }) => {
    sessionCheckFinished = true;
    clearTimeout(sessionCheckTimeout);
    if (recoveryMode) {
      showRecovery();
      return;
    }
    if (error || !data.session) {
      getMaintenanceSettings().then(maintenance => {
        if (maintenance?.maintenance_enabled) showMaintenance(maintenance.maintenance_message);
        else showLogin('');
      });
    } else showAuthenticated(data.session.user);
  }).catch(error => {
    sessionCheckFinished = true;
    clearTimeout(sessionCheckTimeout);
    console.error('[Madrassah] Session check failed:', error);
    if (!recoveryMode) showLogin("Impossible de vérifier la session. Vérifie ta connexion puis réessaie.");
  });
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session) {
      showRecovery();
      return;
    }
    if (event === 'SIGNED_OUT') {
      recoveryMode = false;
      hideRecovery();
      getMaintenanceSettings().then(maintenance => {
        if (maintenance?.maintenance_enabled) showMaintenance(maintenance.maintenance_message);
        else showLogin('');
      });
    }
  });
})();