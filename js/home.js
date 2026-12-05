/* Plotweave Studio — main menu, project hub, settings and account UI */
(function () {
  'use strict';

  let initialized = false;
  let query = '';
  let settingsTab = 'general';

  const icons = {
    github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .7A11.3 11.3 0 0 0 .7 12a11.3 11.3 0 0 0 7.7 10.7c.6.1.8-.2.8-.5v-2c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.3-1.6-1.3-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.2 1.1-3-.1-.3-.5-1.4.1-3 0 0 1-.3 3.1 1.2a10.7 10.7 0 0 1 5.7 0c2.2-1.5 3.1-1.2 3.1-1.2.6 1.6.2 2.7.1 3 .7.8 1.1 1.8 1.1 3 0 4.3-2.6 5.2-5.1 5.5.4.3.8 1 .8 2v3c0 .3.2.6.8.5A11.3 11.3 0 0 0 23.3 12 11.3 11.3 0 0 0 12 .7Z"/></svg>',
    plus: '<svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg>',
    play: '<svg viewBox="0 0 20 20"><path d="M6.5 4.5 15 10l-8.5 5.5z"/></svg>',
    settings: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="2.6"/><path d="M16.2 12.3a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 1.7-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2h-2.4v-.2a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.7-1.7.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3.4v-2.4h.2a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.7-1.7.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5v-.2h2.4v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.7 1.7-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.2v2.4h-.2a1.7 1.7 0 0 0-1.5 1.1Z"/></svg>',
    download: '<svg viewBox="0 0 20 20"><path d="M10 3v9m0 0 4-4m-4 4L6 8M3.5 15.5h13"/></svg>',
    upload: '<svg viewBox="0 0 20 20"><path d="M10 14V5m0 0 4 4m-4-4L6 9M3.5 15.5h13"/></svg>',
    trash: '<svg viewBox="0 0 20 20"><path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6M8.5 9v5M11.5 9v5"/></svg>',
    copy: '<svg viewBox="0 0 20 20"><rect x="7" y="7" width="9" height="9" rx="2"/><path d="M13 4H5a1 1 0 0 0-1 1v8"/></svg>',
    arrow: '<svg viewBox="0 0 20 20"><path d="M4 10h11M11 5l5 5-5 5"/></svg>',
    check: '<svg viewBox="0 0 20 20"><path d="m4 10.5 4 4L16 6"/></svg>',
    globe: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.5 2.2 3.8 4.6 3.8 7S12.5 14.8 10 17c-2.5-2.2-3.8-4.6-3.8-7S7.5 5.2 10 3Z"/></svg>'
  };

  function el(id) { return document.getElementById(id); }

  function openProject(id) {
    if (!Store.openProject(id)) return;
    hide();
    if (window.App) {
      App.refreshAll();
      App.switchTab('graph');
    }
  }

  function confirmAction(message) {
    return window.confirm(message);
  }

  function refreshAccount() {
    const button = el('home-account');
    if (!button) return;
    const state = Account.state();
    if (Account.isConnected()) {
      button.classList.add('connected');
      button.innerHTML =
        (state.avatar
          ? '<img class="home-avatar" src="' + U.esc(state.avatar) + '" alt="' + U.esc(I18n.t('account.avatarAlt')) + '">'
          : '<span class="home-avatar fallback">' + U.esc((state.login || 'G').slice(0, 1).toUpperCase()) + '</span>') +
        '<span class="home-account-text"><strong>@' + U.esc(state.login) + '</strong><small>' + U.esc(I18n.t('common.connected')) + '</small></span>';
      button.title = I18n.t('settings.connectedAs', { login: state.login });
    } else {
      button.classList.remove('connected');
      button.innerHTML = icons.github + '<span>' + U.esc(I18n.t('home.connect')) + '</span>';
      button.title = I18n.t('home.githubHint');
    }
  }

  function refreshInstallButton() {
    const button = el('home-install');
    if (!button) return;
    const canInstall = Boolean(window.PWA && PWA.state().canInstall);
    button.classList.toggle('hidden', !canInstall);
  }

  function projectCard(project) {
    const initial = (project.name || '?').trim().slice(0, 1).toUpperCase();
    const gist = project.gistUrl ? '<span class="project-sync" title="' + U.esc(I18n.t('home.synced')) + '">' + icons.github + '</span>' : '';
    const demo = project.demo ? '<span class="project-badge">' + U.esc(I18n.t('home.demoBadge')) + '</span>' : '';
    const description = project.description
      ? U.truncate(project.description, 120)
      : I18n.t('home.projectsSub');
    return '<article class="project-card" data-project-id="' + U.esc(project.id) + '">' +
      '<button class="project-open" data-open-project="' + U.esc(project.id) + '">' +
      '<div class="project-cover">' +
      '<span class="project-initial">' + U.esc(initial) + '</span>' +
      demo +
      '<span class="project-cover-line"></span>' +
      '</div>' +
      '<div class="project-body">' +
      '<div class="project-heading"><h3>' + U.esc(project.name) + '</h3>' + gist + '</div>' +
      '<p class="project-desc">' + U.esc(description) + '</p>' +
      '<div class="project-stats">' +
      '<span>' + U.esc(I18n.plural(project.nodes, 'node')) + '</span>' +
      '<span>' + U.esc(I18n.plural(project.edges, 'edge')) + '</span>' +
      '</div>' +
      '<div class="project-foot">' +
      '<span>' + U.esc(I18n.t('home.statUpdated')) + ' ' + U.esc(U.timeAgo(project.updatedAt)) + '</span>' +
      '<span class="project-open-label">' + U.esc(I18n.t('home.open')) + ' ' + icons.arrow + '</span>' +
      '</div>' +
      '</div></button>' +
      '<div class="project-actions">' +
      '<button class="icon-btn tiny" data-project-action="duplicate" data-project-id="' + U.esc(project.id) + '" title="' + U.esc(I18n.t('common.duplicate')) + '" aria-label="' + U.esc(I18n.t('common.duplicate')) + '">' + icons.copy + '</button>' +
      '<button class="icon-btn tiny danger" data-project-action="delete" data-project-id="' + U.esc(project.id) + '" title="' + U.esc(I18n.t('common.delete')) + '" aria-label="' + U.esc(I18n.t('common.delete')) + '">' + icons.trash + '</button>' +
      '</div>' +
      '</article>';
  }

  function refreshLanguageButtons() {
    document.querySelectorAll('[data-home-lang]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.homeLang === I18n.language());
    });
  }

  function render() {
    if (!initialized) return;
    refreshLanguageButtons();
    const projects = Store.list().filter(function (project) {
      if (!query) return true;
      return (project.name + ' ' + project.description).toLowerCase().indexOf(query) !== -1;
    });
    const grid = el('home-projects');
    const count = el('home-project-count');
    if (count) count.textContent = I18n.plural(Store.list().length, 'project');
    if (!grid) return;
    if (!projects.length) {
      grid.innerHTML = '<div class="home-empty">' +
        '<div class="home-empty-icon">◇</div>' +
        '<h3>' + U.esc(query ? I18n.t('common.nothingFound') : I18n.t('home.empty')) + '</h3>' +
        '<p>' + U.esc(query ? I18n.t('common.changeQuery') : I18n.t('home.emptyText')) + '</p>' +
        (query ? '' : '<button class="btn primary" data-home-action="new">' + icons.plus + ' ' + U.esc(I18n.t('home.emptyCta')) + '</button>') +
        '</div>';
    } else {
      grid.innerHTML = projects.map(projectCard).join('');
    }
    refreshAccount();
  }

  function show() {
    const screen = el('home-screen');
    if (!screen) return;
    screen.classList.remove('hidden');
    screen.setAttribute('aria-hidden', 'false');
    document.body.classList.add('home-open');
    render();
    refreshAccount();
    refreshInstallButton();
    const search = el('home-search');
    if (search) search.value = query;
  }

  function hide() {
    const screen = el('home-screen');
    if (!screen) return;
    screen.classList.add('hidden');
    screen.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('home-open');
  }

  function isVisible() {
    const screen = el('home-screen');
    return Boolean(screen && !screen.classList.contains('hidden'));
  }

  function openCreate() {
    const body = '<div class="create-modal">' +
      '<p class="modal-lead">' + U.esc(I18n.t('create.subtitle')) + '</p>' +
      '<label class="field"><span class="field-label">' + U.esc(I18n.t('create.name')) + '</span>' +
      '<input class="input" id="create-name" type="text" maxlength="80" value="' + U.esc(I18n.t('create.defaultName')) + '" placeholder="' + U.esc(I18n.t('create.namePlaceholder')) + '"></label>' +
      '<div class="field"><span class="field-label">' + U.esc(I18n.t('create.template')) + '</span>' +
      '<div class="template-grid">' +
      '<label class="template-card selected"><input type="radio" name="create-template" value="blank" checked>' +
      '<span class="template-icon">◇</span><span class="template-text"><strong>' + U.esc(I18n.t('create.templateBlank')) + '</strong><small>' + U.esc(I18n.t('create.templateBlankHint')) + '</small></span></label>' +
      '<label class="template-card"><input type="radio" name="create-template" value="demo">' +
      '<span class="template-icon">✦</span><span class="template-text"><strong>' + U.esc(I18n.t('create.templateDemo')) + '</strong><small>' + U.esc(I18n.t('create.templateDemoHint')) + '</small></span></label>' +
      '</div></div>' +
      '<div class="modal-actions"><button class="btn ghost" data-close="1">' + U.esc(I18n.t('common.cancel')) + '</button>' +
      '<button class="btn primary" id="create-submit">' + icons.plus + ' ' + U.esc(I18n.t('create.submit')) + '</button></div>' +
      '</div>';
    App.openModal(I18n.t('create.title'), body);
    const nameInput = el('create-name');
    if (nameInput) { nameInput.focus(); nameInput.select(); }
    document.querySelectorAll('input[name="create-template"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        document.querySelectorAll('.template-card').forEach(function (card) {
          card.classList.toggle('selected', card.querySelector('input').checked);
        });
      });
    });
    const submit = el('create-submit');
    submit.addEventListener('click', function () {
      const name = (nameInput && nameInput.value || '').trim();
      if (!name) {
        U.toast(I18n.t('create.required'), 'error');
        if (nameInput) nameInput.focus();
        return;
      }
      const template = document.querySelector('input[name="create-template"]:checked');
      const project = Store.createProject({ name: name, template: template ? template.value : 'blank' });
      App.closeModal();
      hide();
      App.refreshAll();
      App.switchTab('graph');
      if (template && template.value === 'blank') {
        setTimeout(function () { if (window.GraphView) GraphView.fitView(); }, 60);
      }
      U.toast(I18n.t('create.created', { name: project.meta.name }));
    });
    if (nameInput) {
      nameInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') submit.click();
      });
    }
  }

  function openSettings(tab) {
    settingsTab = tab || settingsTab || 'general';
    const state = Account.state();
    const project = Store.current();
    const gist = project && project.meta.github ? project.meta.github : { url: '', gistId: '' };
    const startHome = I18n.settings().showHomeOnStart !== false;
    const pwa = window.PWA ? PWA.state() : { secure: false, supported: false, standalone: false, canInstall: false, ios: false };
    let pwaBody = '';
    if (pwa.standalone) {
      pwaBody = '<div class="pwa-status">' + icons.check + '<strong>' + U.esc(I18n.t('pwa.installed')) + '</strong></div>' +
        '<p class="settings-hint">' + U.esc(I18n.t('pwa.installedHint')) + '</p>';
    } else if (pwa.canInstall) {
      pwaBody = '<button class="btn primary pwa-install" id="pwa-install">' + icons.download + ' ' + U.esc(I18n.t('pwa.install')) + '</button>' +
        '<p class="settings-hint">' + U.esc(I18n.t('pwa.ready')) + '</p>';
    } else if (pwa.ios) {
      pwaBody = '<p class="settings-hint">' + U.esc(I18n.t('pwa.ios')) + '</p>';
    } else if (!pwa.supported) {
      pwaBody = '<p class="settings-hint">' + U.esc(I18n.t('pwa.unavailable')) + '</p>';
    } else {
      pwaBody = '<p class="settings-hint">' + U.esc(I18n.t('pwa.waiting')) + '</p>';
    }

    let body = '<div class="settings-shell">' +
      '<div class="settings-nav">' +
      '<button data-settings-tab="general" class="' + (settingsTab === 'general' ? 'active' : '') + '">' + icons.settings + ' ' + U.esc(I18n.t('settings.general')) + '</button>' +
      '<button data-settings-tab="github" class="' + (settingsTab === 'github' ? 'active' : '') + '">' + icons.github + ' ' + U.esc(I18n.t('settings.github')) + '</button>' +
      '<button data-settings-tab="data" class="' + (settingsTab === 'data' ? 'active' : '') + '">' + icons.download + ' ' + U.esc(I18n.t('settings.data')) + '</button>' +
      '</div><div class="settings-panel">';

    if (settingsTab === 'general') {
      body += '<section class="settings-section">' +
        '<h3>' + U.esc(I18n.t('settings.language')) + '</h3>' +
        '<p class="settings-hint">' + U.esc(I18n.t('settings.languageHint')) + '</p>' +
        '<div class="language-cards">' +
        '<button class="language-card ' + (I18n.language() === 'ru' ? 'active' : '') + '" data-set-lang="ru"><span class="language-flag">RU</span><span><strong>Русский</strong><small>Russian</small></span></button>' +
        '<button class="language-card ' + (I18n.language() === 'en' ? 'active' : '') + '" data-set-lang="en"><span class="language-flag">EN</span><span><strong>English</strong><small>English</small></span></button>' +
        '</div></section>' +
        '<section class="settings-section">' +
        '<label class="toggle-row"><span><strong>' + U.esc(I18n.t('settings.startHome')) + '</strong><small>' + U.esc(I18n.t('settings.startHomeHint')) + '</small></span>' +
        '<input type="checkbox" id="setting-start-home" ' + (startHome ? 'checked' : '') + '></label>' +
        '<div class="settings-note">' + U.esc(I18n.t('settings.autosave')) + ' — ' + U.esc(I18n.t('settings.autosaveHint')) + '</div>' +
        '</section>' +
        '<section class="settings-section pwa-section">' +
        '<h3>' + U.esc(I18n.t('pwa.title')) + '</h3>' +
        '<p class="settings-hint">' + U.esc(I18n.t('pwa.text')) + '</p>' +
        pwaBody +
        '</section>' +
        '<section class="settings-section about-block">' +
        '<div class="about-mark">NS</div><div><strong>' + U.esc(I18n.t('app.vendor')) + '</strong>' +
        '<p>' + U.esc(I18n.t('app.description')) + '</p>' +
        '<small>' + U.esc(I18n.t('settings.version', { version: Store.version })) + ' · ' +
        '<a class="about-link" href="' + U.esc(U.repoUrl) + '" target="_blank" rel="noopener noreferrer" data-repo-link>' + U.esc(I18n.t('settings.sourceCode')) + '</a> · ' +
        U.esc(I18n.t('settings.license')) + '</small></div>' +
        '</section>';
    }

    if (settingsTab === 'github') {
      body += '<section class="settings-section">' +
        '<h3>' + U.esc(I18n.t('settings.githubTitle')) + '</h3>' +
        '<p class="settings-hint">' + U.esc(I18n.t('settings.githubText')) + '</p>';
      if (Account.isConnected()) {
        body += '<div class="account-card">' +
          (state.avatar ? '<img class="account-avatar" src="' + U.esc(state.avatar) + '" alt="' + U.esc(I18n.t('account.avatarAlt')) + '">' : '<span class="account-avatar fallback">' + U.esc((state.login || 'G').slice(0, 1).toUpperCase()) + '</span>') +
          '<div class="account-info"><strong>@' + U.esc(state.login) + '</strong><span>' + U.esc(I18n.t('common.connected')) + '</span></div>' +
          '<button class="btn small ghost danger-text" id="disconnect-github">' + U.esc(I18n.t('settings.disconnect')) + '</button>' +
          '</div>' +
          '<label class="toggle-row"><span><strong>' + U.esc(I18n.t('settings.autoSync')) + '</strong><small>' + U.esc(I18n.t('settings.autoSyncHint')) + '</small></span>' +
          '<input type="checkbox" id="setting-auto-sync" ' + (state.autoSync ? 'checked' : '') + '></label>' +
          '<div class="gist-row">' +
          '<div><strong>' + U.esc(project ? project.meta.name : '') + '</strong><small>' +
          U.esc(gist.updatedAt ? I18n.t('settings.lastSync', { date: U.formatDateTime(gist.updatedAt) }) : I18n.t('settings.neverSynced')) +
          '</small></div>' +
          '<div class="gist-actions">' +
          '<button class="btn primary small" id="save-gist">' + icons.github + ' ' + U.esc(I18n.t('settings.saveToGist')) + '</button>' +
          (gist.url ? '<button class="btn small ghost" id="open-gist">' + U.esc(I18n.t('settings.openGist')) + '</button>' : '') +
          '</div></div>' +
          '<p class="settings-note">' + U.esc(I18n.t('settings.privateGist')) + '</p>';
      } else {
        body += '<form class="token-form" id="github-token-form">' +
          '<label class="field"><span class="field-label">' + U.esc(I18n.t('settings.token')) + '</span>' +
          '<input class="input mono" id="github-token" type="password" autocomplete="off" placeholder="' + U.esc(I18n.t('settings.tokenPlaceholder')) + '"></label>' +
          '<p class="settings-hint">' + U.esc(I18n.t('settings.tokenHint')) + '</p>' +
          '<label class="check-row"><input type="checkbox" id="github-remember" checked> ' + U.esc(I18n.t('settings.remember')) + '</label>' +
          '<div class="modal-actions left">' +
          '<button class="btn primary" type="submit" id="github-connect">' + icons.github + ' ' + U.esc(I18n.t('settings.connect')) + '</button>' +
          '<a class="btn ghost" href="' + Account.tokenUrl + '" target="_blank" rel="noopener noreferrer">' + U.esc(I18n.t('settings.createToken')) + '</a>' +
          '</div></form>';
      }
      body += '</section>';
    }

    if (settingsTab === 'data') {
      body += '<section class="settings-section">' +
        '<h3>' + U.esc(I18n.t('settings.dataTitle')) + '</h3>' +
        '<p class="settings-hint">' + U.esc(I18n.t('settings.dataText')) + '</p>' +
        '<div class="data-actions">' +
        '<button class="btn ghost" id="export-all">' + icons.download + ' ' + U.esc(I18n.t('settings.exportAll')) + '</button>' +
        '<button class="btn ghost" id="import-project-settings">' + icons.upload + ' ' + U.esc(I18n.t('settings.importProject')) + '</button>' +
        '<button class="btn ghost danger-text" id="clear-local-data">' + icons.trash + ' ' + U.esc(I18n.t('settings.clear')) + '</button>' +
        '</div>' +
        '<input type="file" id="settings-import-file" accept=".json,application/json" hidden>' +
        '<div class="storage-stats">' +
        '<div><strong>' + Store.list().length + '</strong><span>' + U.esc(I18n.t('home.projects')) + '</span></div>' +
        '<div><strong>' + Store.list().reduce(function (sum, item) { return sum + item.nodes; }, 0) + '</strong><span>' + U.esc(I18n.t('graph.statsNodes')) + '</span></div>' +
        '<div><strong>' + Store.list().reduce(function (sum, item) { return sum + item.entries; }, 0) + '</strong><span>' + U.esc(I18n.t('db.entries')) + '</span></div>' +
        '</div>' +
        '</section>';
    }

    body += '</div></div>';
    App.openModal(I18n.t('settings.title'), body, { wide: true });

    document.querySelectorAll('[data-settings-tab]').forEach(function (button) {
      button.addEventListener('click', function () { openSettings(button.dataset.settingsTab); });
    });

    document.querySelectorAll('[data-set-lang]').forEach(function (button) {
      button.addEventListener('click', function () {
        I18n.setLanguage(button.dataset.setLang);
        U.toast(I18n.t('language.switched'));
        openSettings(settingsTab);
      });
    });

    const startHomeToggle = el('setting-start-home');
    if (startHomeToggle) {
      startHomeToggle.addEventListener('change', function () {
        I18n.saveSettings({ showHomeOnStart: startHomeToggle.checked });
        U.toast(I18n.t('settings.saved'));
      });
    }

    const pwaInstall = el('pwa-install');
    if (pwaInstall && window.PWA) {
      pwaInstall.addEventListener('click', function () {
        pwaInstall.disabled = true;
        PWA.promptInstall().then(function (choice) {
          if (choice && choice.outcome === 'accepted') U.toast(I18n.t('pwa.installedToast'));
          openSettings('general');
        }).catch(function () {
          openSettings('general');
        });
      });
    }

    const autoSync = el('setting-auto-sync');
    if (autoSync) {
      autoSync.addEventListener('change', function () {
        Account.setAutoSync(autoSync.checked);
        U.toast(I18n.t(autoSync.checked ? 'settings.autoSyncOn' : 'settings.autoSyncOff'));
      });
    }

    const tokenForm = el('github-token-form');
    if (tokenForm) {
      tokenForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        const tokenInput = el('github-token');
        const remember = el('github-remember');
        const connectButton = el('github-connect');
        const value = tokenInput ? tokenInput.value : '';
        if (!value.trim()) {
          U.toast(I18n.t('settings.tokenRequired'), 'error');
          return;
        }
        connectButton.disabled = true;
        connectButton.textContent = I18n.t('settings.connecting');
        try {
          await Account.connect(value, remember ? remember.checked : true);
          U.toast(I18n.t('settings.githubConnected'));
          refreshAccount();
          openSettings('github');
        } catch (error) {
          U.toast(error.message, 'error');
          connectButton.disabled = false;
          connectButton.innerHTML = icons.github + ' ' + U.esc(I18n.t('settings.connect'));
        }
      });
    }

    const disconnect = el('disconnect-github');
    if (disconnect) {
      disconnect.addEventListener('click', function () {
        if (!confirmAction(I18n.t('settings.disconnectConfirm'))) return;
        Account.disconnect();
        refreshAccount();
        U.toast(I18n.t('settings.githubDisconnected'));
        openSettings('github');
      });
    }

    const syncButton = el('save-gist');
    if (syncButton) {
      syncButton.addEventListener('click', async function () {
        syncButton.disabled = true;
        try {
          await Account.saveProject(Store.current());
          refreshAccount();
          openSettings('github');
        } catch (error) {
          syncButton.disabled = false;
        }
      });
    }

    const openGist = el('open-gist');
    if (openGist) {
      openGist.addEventListener('click', function () {
        if (gist.url) window.open(gist.url, '_blank', 'noopener');
      });
    }

    const exportAll = el('export-all');
    if (exportAll) {
      exportAll.addEventListener('click', function () {
        const backup = Store.exportAll();
        U.download('plotweave-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(backup, null, 2), 'application/json');
        U.toast(I18n.t('settings.allExported'));
      });
    }

    const importButton = el('import-project-settings');
    const importFile = el('settings-import-file');
    if (importButton && importFile) {
      importButton.addEventListener('click', function () { importFile.click(); });
      importFile.addEventListener('change', function () {
        const file = importFile.files && importFile.files[0];
        importFile.value = '';
        if (file) importFromFile(file, { closeSettings: true });
      });
    }

    const clear = el('clear-local-data');
    if (clear) {
      clear.addEventListener('click', function () {
        if (!confirmAction(I18n.t('settings.clearConfirm'))) return;
        Store.resetLocal();
        I18n.saveSettings({ language: I18n.language() });
        Account.disconnect();
        App.closeModal();
        U.toast(I18n.t('settings.cleared'));
        show();
      });
    }
  }

  function openSample() {
    const existing = Store.list().find(function (project) { return project.demo; });
    if (existing) {
      openProject(existing.id);
      return existing.id;
    }
    const project = Store.createProject({
      name: I18n.language() === 'ru' ? 'Тени над Вересковьем' : 'Shadows over Heathermoor',
      template: 'demo'
    });
    hide();
    App.refreshAll();
    App.switchTab('graph');
    U.toast(I18n.t('toast.sampleLoaded'));
    if (project) render();
    return project.meta.id;
  }

  function importFromFile(file, options) {
    const opts = options || {};
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const raw = JSON.parse(String(reader.result));
        if (raw && raw.app === 'plotweave-backup' && Array.isArray(raw.projects)) {
          const count = Store.importAll(raw);
          render();
          if (opts.closeSettings) openSettings(settingsTab);
          U.toast(I18n.t('settings.importedAll', { count: count }));
          return;
        }
        const project = Store.importProject(raw);
        if (opts.closeSettings) App.closeModal();
        hide();
        App.refreshAll();
        App.switchTab('graph');
        setTimeout(function () { if (window.GraphView) GraphView.fitView(); }, 60);
        U.toast(I18n.t('toast.imported', { name: project.meta.name }));
      } catch (error) {
        U.toast(I18n.t('toast.importError', { message: error.message }), 'error');
      }
    };
    reader.onerror = function () { U.toast(I18n.t('toast.readError'), 'error'); };
    reader.readAsText(file);
  }

  function bind() {
    document.querySelectorAll('[data-home-lang]').forEach(function (button) {
      button.addEventListener('click', function () {
        I18n.setLanguage(button.dataset.homeLang);
        U.toast(I18n.t('language.switched'));
      });
    });
    const newButton = el('home-new');
    if (newButton) newButton.addEventListener('click', openCreate);
    const sampleButton = el('home-sample');
    if (sampleButton) sampleButton.addEventListener('click', openSample);
    const importButton = el('home-import');
    const importFile = el('home-import-file');
    if (importButton && importFile) {
      importButton.addEventListener('click', function () { importFile.click(); });
      importFile.addEventListener('change', function () {
        const file = importFile.files && importFile.files[0];
        importFile.value = '';
        if (file) importFromFile(file);
      });
    }
    const installButton = el('home-install');
    if (installButton && window.PWA) {
      installButton.addEventListener('click', function () {
        installButton.disabled = true;
        PWA.promptInstall().then(function (choice) {
          if (choice && choice.outcome === 'accepted') U.toast(I18n.t('pwa.installedToast'));
          installButton.disabled = false;
          refreshInstallButton();
        }).catch(function () {
          installButton.disabled = false;
          refreshInstallButton();
        });
      });
    }
    const account = el('home-account');
    if (account) account.addEventListener('click', function () { openSettings('github'); });
    const settings = el('home-settings');
    if (settings) settings.addEventListener('click', function () { openSettings('general'); });
    const search = el('home-search');
    if (search) {
      search.addEventListener('input', function () {
        query = search.value.toLowerCase().trim();
        render();
      });
    }
    const grid = el('home-projects');
    if (grid) {
      grid.addEventListener('click', function (event) {
        const action = event.target.closest('[data-project-action]');
        if (action) {
          event.preventDefault();
          event.stopPropagation();
          const id = action.dataset.projectId;
          if (action.dataset.projectAction === 'duplicate') {
            const copyId = Store.duplicateProject(id);
            if (copyId) {
              render();
              U.toast(I18n.t('home.duplicated'));
            }
          } else if (action.dataset.projectAction === 'delete') {
            const project = Store.list().find(function (item) { return item.id === id; });
            if (!project) return;
            if (!confirmAction(I18n.t('home.deleteText', { name: project.name }))) return;
            const wasCurrent = Store.currentId() === id;
            Store.deleteProject(id);
            render();
            U.toast(I18n.t('home.deleted', { name: project.name }));
            if (wasCurrent && window.App) App.refreshAll();
          }
          return;
        }
        const open = event.target.closest('[data-open-project]');
        if (open) openProject(open.dataset.openProject);
        const emptyNew = event.target.closest('[data-home-action="new"]');
        if (emptyNew) openCreate();
      });
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    bind();
    window.addEventListener('plotweave:account', function () {
      refreshAccount();
      if (document.getElementById('settings-shell') || document.querySelector('.settings-shell')) {
        // Keep an open settings panel in sync with account changes.
        if (document.querySelector('[data-settings-tab]')) openSettings('github');
      }
    });
    if (window.PWA) {
      PWA.onChange(function () {
        refreshInstallButton();
        if (document.querySelector('.settings-shell') && settingsTab === 'general') openSettings('general');
      });
    }
    I18n.onLanguageChange(function () {
      render();
      if (document.querySelector('.settings-shell')) openSettings(settingsTab);
    });
    Store.subscribeLibrary(function () { render(); });
    render();
  }

  window.Home = {
    init: init,
    render: render,
    show: show,
    hide: hide,
    isVisible: isVisible,
    openCreate: openCreate,
    openSettings: openSettings,
    openSample: openSample,
    refreshAccount: refreshAccount,
    openProject: openProject,
    importFromFile: importFromFile
  };
})();
