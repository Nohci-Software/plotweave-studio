/* Plotweave Studio — GitHub account and Gist sync */
(function () {
  'use strict';

  const ACCOUNT_KEY = 'plotweave.account.v1';
  const SESSION_TOKEN_KEY = 'plotweave.github.token';
  const API = 'https://api.github.com';
  const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=Plotweave%20Studio';

  let account = loadAccount();
  let syncing = false;
  let autoTimer = null;
  let suppressAutoUntil = 0;
  let autoSaveRegistered = false;

  function loadAccount() {
    try {
      const raw = localStorage.getItem(ACCOUNT_KEY);
      const meta = raw ? JSON.parse(raw) : {};
      if (!meta || typeof meta !== 'object') return {};
      if (!meta.token) {
        try {
          const session = sessionStorage.getItem(SESSION_TOKEN_KEY);
          if (session) meta.token = session;
        } catch (error) { /* ignore */ }
      }
      return meta;
    } catch (error) {
      return {};
    }
  }

  function persist() {
    const copy = Object.assign({}, account);
    if (!copy.remember) delete copy.token;
    try {
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify(copy));
    } catch (error) { /* ignore */ }
    try {
      if (account.token && !account.remember) sessionStorage.setItem(SESSION_TOKEN_KEY, account.token);
      else sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch (error) { /* ignore */ }
    window.dispatchEvent(new CustomEvent('plotweave:account'));
  }

  function token() { return account.token || ''; }

  function isConnected() { return Boolean(account.token && account.login); }

  function state() {
    return {
      login: account.login || '',
      name: account.name || '',
      avatar: account.avatar || '',
      id: account.id || '',
      autoSync: Boolean(account.autoSync),
      remember: account.remember !== false,
      lastSyncAt: account.lastSyncAt || '',
      gistUrl: account.gistUrl || ''
    };
  }

  async function request(path, options) {
    const opts = options || {};
    const headers = Object.assign({
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    }, opts.headers || {});
    if (account.token) headers.Authorization = 'Bearer ' + account.token;
    let response;
    try {
      response = await fetch(API + path, Object.assign({}, opts, { headers: headers }));
    } catch (error) {
      throw new Error(I18n.t('settings.networkError'));
    }
    let data = null;
    try { data = await response.json(); } catch (error) { data = null; }
    if (!response.ok) {
      if (response.status === 401) throw new Error(I18n.t('settings.invalidToken'));
      if (response.status === 403) {
        const message = data && data.message ? String(data.message) : '';
        if (/rate limit/i.test(message)) throw new Error(I18n.t('sync.rateLimit'));
        throw new Error(message || I18n.t('sync.error', { message: response.status }));
      }
      const message = data && data.message ? String(data.message) : 'HTTP ' + response.status;
      throw new Error(message);
    }
    return data;
  }

  async function connect(pat, remember) {
    const value = String(pat || '').trim();
    if (!value) throw new Error(I18n.t('settings.tokenRequired'));
    account = {
      token: value,
      remember: remember !== false,
      autoSync: account.autoSync || false
    };
    const user = await request('/user');
    account.login = user.login;
    account.name = user.name || '';
    account.avatar = user.avatar_url || '';
    account.id = user.id;
    if (!account.remember) {
      try { sessionStorage.setItem(SESSION_TOKEN_KEY, value); } catch (error) { /* ignore */ }
    }
    persist();
    return state();
  }

  function disconnect() {
    account = {};
    try { localStorage.removeItem(ACCOUNT_KEY); } catch (error) { /* ignore */ }
    try { sessionStorage.removeItem(SESSION_TOKEN_KEY); } catch (error) { /* ignore */ }
    clearTimeout(autoTimer);
    autoTimer = null;
    syncing = false;
    window.dispatchEvent(new CustomEvent('plotweave:account'));
  }

  function setAutoSync(value) {
    account.autoSync = Boolean(value);
    persist();
    return account.autoSync;
  }

  function projectFileName(project) {
    return (U.slugify(project.meta.name) || 'project') + '.plotweave.json';
  }

  async function saveProject(project, options) {
    const target = project || Store.current();
    if (!target) throw new Error(I18n.t('toast.noProject'));
    if (!isConnected()) throw new Error(I18n.t('settings.gistNeedConnection'));
    if (syncing) return null;
    syncing = true;
    const opts = options || {};
    try {
      const filename = projectFileName(target);
      const content = JSON.stringify(target, null, 2);
      const description = 'Plotweave Studio · ' + target.meta.name;
      const existing = target.meta.github && target.meta.github.gistId;
      let data;
      if (existing) {
        data = await request('/gists/' + existing, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: description,
            files: { [filename]: { content: content } }
          })
        });
      } else {
        data = await request('/gists', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: description,
            public: false,
            files: { [filename]: { content: content } }
          })
        });
      }
      const now = new Date().toISOString();
      account.lastSyncAt = now;
      account.gistUrl = data.html_url || account.gistUrl;
      persist();
      suppressAutoUntil = Date.now() + 2500;
      Store.updateGithub({
        gistId: data.id || existing,
        url: data.html_url || '',
        updatedAt: now
      });
      if (!opts.silent) U.toast(I18n.t('settings.gistSaved'));
      return data;
    } catch (error) {
      if (!opts.silent) U.toast(I18n.t('settings.gistError', { message: error.message }), 'error');
      throw error;
    } finally {
      syncing = false;
    }
  }

  function scheduleAutoSync(project) {
    if (!isConnected() || !account.autoSync) return;
    if (!project || !project.meta.github || !project.meta.github.gistId) return;
    if (Date.now() < suppressAutoUntil) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      if (!isConnected() || !account.autoSync) return;
      saveProject(Store.current(), { silent: true }).catch(function () { /* toast already shown? silent */ });
    }, 5000);
  }

  function init() {
    if (autoSaveRegistered) return;
    autoSaveRegistered = true;
    Store.setSavedHandler(function (project) {
      scheduleAutoSync(project);
    });
    window.addEventListener('storage', function (event) {
      if (event.key === ACCOUNT_KEY) {
        account = loadAccount();
        window.dispatchEvent(new CustomEvent('plotweave:account'));
      }
    });
  }

  window.Account = {
    init: init,
    state: state,
    isConnected: isConnected,
    token: token,
    connect: connect,
    disconnect: disconnect,
    setAutoSync: setAutoSync,
    saveProject: saveProject,
    tokenUrl: TOKEN_URL
  };
})();
