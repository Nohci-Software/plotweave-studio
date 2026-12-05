/* Plotweave Studio — application shell */
(function () {
  'use strict';

  let activeTab = 'graph';
  let modalOpen = false;
  let fileMenuOpen = false;
  let initialized = false;
  let saveState = 'saved';
  let saveTime = '';

  const SVG = {
    close: '<svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg>',
    check: '<svg viewBox="0 0 20 20"><path d="m4 10.5 4 4L16 6"/></svg>',
    alert: '<svg viewBox="0 0 20 20"><path d="M10 2.5 18 17H2L10 2.5Z"/><path d="M10 7.5v4M10 14.2v.3"/></svg>'
  };

  function currentProject() { return Store.current(); }

  function setSaveState(state, time) {
    saveState = state || 'saved';
    if (time !== undefined) saveTime = time || '';
    const el = document.getElementById('save-state');
    if (!el) return;
    const label = el.querySelector('span');
    el.classList.remove('saving', 'error');
    if (saveState === 'saving') {
      el.classList.add('saving');
      label.textContent = I18n.t('top.saving');
    } else if (saveState === 'error') {
      el.classList.add('error');
      label.textContent = I18n.t('top.saveError');
    } else {
      label.textContent = I18n.t('top.saved') + (saveTime ? ' · ' + saveTime : '');
    }
  }

  function updateUndoButtons() {
    const undo = document.getElementById('btn-undo');
    const redo = document.getElementById('btn-redo');
    if (undo) undo.disabled = !Store.canUndo();
    if (redo) redo.disabled = !Store.canRedo();
  }

  function updateCounts() {
    const project = currentProject();
    if (!project) return;
    const graphCount = document.getElementById('count-graph');
    const dbCount = document.getElementById('count-database');
    const docsCount = document.getElementById('count-docs');
    if (graphCount) graphCount.textContent = project.graph.nodes.length;
    if (dbCount) dbCount.textContent = project.variables.length + project.entries.length;
    if (docsCount) docsCount.textContent = project.docs.length;
    updateUndoButtons();
  }

  function updateAccountButton() {
    const button = document.getElementById('btn-github');
    if (!button || !window.Account) return;
    const state = Account.state();
    const label = button.querySelector('span');
    button.classList.toggle('connected', Account.isConnected());
    if (Account.isConnected()) {
      button.title = I18n.t('settings.connectedAs', { login: state.login });
      if (label) label.textContent = '@' + state.login;
    } else {
      button.title = I18n.t('home.connect');
      if (label) label.textContent = I18n.t('top.github');
    }
  }

  function refreshAll() {
    const project = currentProject();
    if (!project) return;
    const nameInput = document.getElementById('project-name');
    if (nameInput && nameInput.value !== project.meta.name) nameInput.value = project.meta.name;
    document.title = project.meta.name + ' — ' + I18n.t('app.title');
    GraphView.render();
    DatabaseView.render();
    DocsView.render();
    PlaytestView.render();
    updateCounts();
    updateAccountButton();
  }

  function switchTab(tab) {
    if (!tab) return;
    activeTab = tab;
    document.querySelectorAll('.tab[data-tab]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.tab === tab);
    });
    document.querySelectorAll('.panel').forEach(function (panel) {
      panel.classList.toggle('active', panel.id === 'panel-' + tab);
    });
    if (tab === 'graph') GraphView.render();
    else if (tab === 'database') DatabaseView.render();
    else if (tab === 'docs') DocsView.render();
    else if (tab === 'playtest') PlaytestView.enterTab();
  }

  function playFrom(nodeId) {
    switchTab('playtest');
    PlaytestView.start(nodeId);
  }

  function openHome() {
    Store.flush();
    if (window.Home) Home.show();
  }

  /* ============================ modals ============================ */

  function openModal(title, bodyHtml, options) {
    const opts = options || {};
    const root = document.getElementById('modal-root');
    root.innerHTML = '<div class="modal-backdrop" data-backdrop="1">' +
      '<div class="modal' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><h2>' + U.esc(title) + '</h2>' +
      '<button class="icon-btn modal-close" data-close="1" aria-label="' + U.esc(I18n.t('common.close')) + '">' + SVG.close + '</button></div>' +
      '<div class="modal-body">' + bodyHtml + '</div></div></div>';
    root.classList.add('open');
    modalOpen = true;
    document.body.classList.add('modal-open');
  }

  function closeModal() {
    if (!modalOpen) return;
    const root = document.getElementById('modal-root');
    root.classList.remove('open');
    root.innerHTML = '';
    modalOpen = false;
    document.body.classList.remove('modal-open');
  }

  function openHelp() {
    const body = '<div class="help-intro">' + U.esc(I18n.t('help.intro')) + '</div>' +
      '<h3>' + U.esc(I18n.t('help.quick')) + '</h3>' +
      '<ol class="help-list">' +
      '<li>' + U.esc(I18n.t('help.step1')) + '</li>' +
      '<li>' + U.esc(I18n.t('help.step2')) + '</li>' +
      '<li>' + U.esc(I18n.t('help.step3')) + '</li>' +
      '<li>' + U.esc(I18n.t('help.step4')) + '</li>' +
      '<li>' + U.esc(I18n.t('help.step5')) + '</li>' +
      '</ol>' +
      '<h3>' + U.esc(I18n.t('help.hotkeys')) + '</h3>' +
      '<table class="shortcut-table"><tbody>' +
      '<tr><td>' + U.esc(I18n.t('help.pan')) + '</td><td><kbd>' + U.esc(I18n.t('help.panKey')) + '</kbd></td></tr>' +
      '<tr><td>' + U.esc(I18n.t('help.zoom')) + '</td><td><kbd>' + U.esc(I18n.t('help.zoomKey')) + '</kbd></td></tr>' +
      '<tr><td>' + U.esc(I18n.t('help.fit')) + '</td><td><kbd>F</kbd></td></tr>' +
      '<tr><td>' + U.esc(I18n.t('help.delete')) + '</td><td><kbd>Delete</kbd></td></tr>' +
      '<tr><td>' + U.esc(I18n.t('help.undo')) + '</td><td><kbd>Ctrl Z</kbd> / <kbd>Ctrl Y</kbd></td></tr>' +
      '<tr><td>' + U.esc(I18n.t('help.save')) + '</td><td><kbd>Ctrl S</kbd></td></tr>' +
      '<tr><td>' + U.esc(I18n.t('help.quickScene')) + '</td><td><kbd>' + U.esc(I18n.t('help.quickKey')) + '</kbd></td></tr>' +
      '</tbody></table>' +
      '<h3>' + U.esc(I18n.t('help.expressions')) + '</h3>' +
      '<p>' + U.esc(I18n.t('help.exprText')) + '</p>' +
      '<pre><code>gold &gt;= 5 &amp;&amp; !hasAmulet\nreputation += 1\nroute == "north"</code></pre>' +
      '<h3>' + U.esc(I18n.t('help.data')) + '</h3>' +
      '<p>' + U.esc(I18n.t('help.dataText')) + '</p>' +
      '<p class="muted">' + U.esc(I18n.t('help.offline')) + '</p>';
    openModal(I18n.t('help.title'), body, { wide: true });
  }

  function openValidation() {
    const issues = GraphView.validate();
    const errors = issues.filter(function (issue) { return issue.level === 'error'; }).length;
    const warnings = issues.length - errors;
    let body = '';

    if (!issues.length) {
      body += '<div class="validate-success"><div class="validate-icon">' + SVG.check + '</div>' +
        '<h3>' + U.esc(I18n.t('validate.successTitle')) + '</h3><p>' + U.esc(I18n.t('validate.successText')) + '</p></div>';
    } else {
      body += '<div class="validate-summary">' +
        (errors ? '<span class="badge-error">' + errors + ' ' + U.esc(I18n.unit(errors, 'validate.error')) + '</span>' : '') +
        (warnings ? '<span class="badge-warn">' + warnings + ' ' + U.esc(I18n.unit(warnings, 'validate.warn')) + '</span>' : '') +
        '<span class="muted">' + U.esc(I18n.t('validate.notBlocking')) + '</span></div>';
      body += '<div class="issue-list">';
      issues.forEach(function (issue) {
        body += '<div class="issue issue-' + issue.level + '"' + (issue.nodeId ? ' data-issue-node="' + U.esc(issue.nodeId) + '"' : '') + '>' +
          '<span class="issue-dot"></span>' +
          '<div class="issue-body"><strong>' + U.esc(issue.title) + '</strong><p>' + U.esc(issue.detail) + '</p></div>' +
          (issue.nodeId ? '<span class="issue-go">' + U.esc(I18n.t('validate.show')) + '</span>' : '') +
          '</div>';
      });
      body += '</div>';
    }

    openModal(I18n.t('validate.title'), body, { wide: true });
  }

  /* ============================ export ============================ */

  function exportJson() {
    const content = JSON.stringify(currentProject(), null, 2);
    U.download(U.slugify(currentProject().meta.name) + '.json', content, 'application/json');
    U.toast(I18n.t('toast.jsonExported'));
  }

  function mdCell(value) {
    return String(value == null ? '' : value)
      .replace(/\|/g, '\\|')
      .replace(/\r?\n/g, '<br>')
      .trim();
  }

  function markdownExport() {
    const project = currentProject();
    const graph = project.graph;
    const lines = [];
    const nodeLabel = function (id) {
      const node = graph.nodes.find(function (item) { return item.id === id; });
      return node ? node.title : '?';
    };
    const portLabel = function (node, portId) {
      if (!node) return portId;
      const port = GraphView.portsFor(node).outputs.find(function (item) { return item.id === portId; });
      return port ? port.label : portId;
    };
    const date = new Date().toLocaleString(I18n.locale());

    lines.push(I18n.t('export.mdTitle', { name: project.meta.name }));
    lines.push('');
    if (project.meta.description) {
      lines.push(project.meta.description);
      lines.push('');
    }
    lines.push(I18n.t('export.note', { date: date }));
    lines.push('');
    lines.push(I18n.t('export.overview'));
    lines.push('');
    lines.push(I18n.t('export.metric'));
    lines.push('| --- | --- |');
    lines.push(I18n.t('export.metricRow', { label: I18n.t('export.nodes'), value: graph.nodes.length }));
    lines.push(I18n.t('export.metricRow', { label: I18n.t('export.edges'), value: graph.edges.length }));
    lines.push(I18n.t('export.metricRow', { label: I18n.t('export.vars'), value: project.variables.length }));
    lines.push(I18n.t('export.metricRow', { label: I18n.t('export.entries'), value: project.entries.length }));
    lines.push(I18n.t('export.metricRow', { label: I18n.t('export.docs'), value: project.docs.length }));
    lines.push('');

    if (project.variables.length) {
      lines.push(I18n.t('export.variables'));
      lines.push('');
      lines.push(I18n.t('export.varTable'));
      lines.push('| --- | --- | --- | --- |');
      project.variables.forEach(function (variable) {
        lines.push('| `' + mdCell(variable.name) + '` | ' + I18n.varType(variable.type) + ' | `' + mdCell(variable.default) + '` | ' + mdCell(variable.description) + ' |');
      });
      lines.push('');
    }

    if (project.entries.length) {
      lines.push(I18n.t('export.world'));
      lines.push('');
      const groups = {};
      project.entries.forEach(function (entry) {
        if (!groups[entry.type]) groups[entry.type] = [];
        groups[entry.type].push(entry);
      });
      Object.keys(groups).forEach(function (type) {
        lines.push('### ' + I18n.entryType(type));
        lines.push('');
        groups[type].forEach(function (entry) {
          lines.push('**' + entry.name + '**' + (entry.tags ? ' · *' + entry.tags + '*' : ''));
          if (entry.description) lines.push('');
          if (entry.description) lines.push(entry.description);
          lines.push('');
        });
      });
    }

    lines.push(I18n.t('export.graph'));
    lines.push('');
    graph.nodes.forEach(function (node) {
      const typeInfo = GraphView.types[node.type];
      lines.push('### ' + (typeInfo ? typeInfo.label : node.type) + ': ' + node.title);
      lines.push('');
      if (node.type === 'scene' || node.type === 'event' || node.type === 'start') {
        if (node.data.text) lines.push(node.data.text);
      } else if (node.type === 'choice') {
        if (node.data.prompt) lines.push('*' + node.data.prompt + '*');
        (node.data.options || []).forEach(function (option, index) {
          const edge = graph.edges.find(function (item) { return item.from === node.id && item.fromPort === option.id; });
          lines.push((index + 1) + '. **' + (option.label || I18n.t('graph.untitledOption')) + '**' +
            (option.condition ? ' — ' + I18n.t('export.condition', { condition: option.condition }) : '') +
            (edge ? ' → ' + nodeLabel(edge.to) : ' → *' + I18n.t('export.noLink') + '*'));
        });
      } else if (node.type === 'condition') {
        lines.push(I18n.t('export.conditionLine', { condition: node.data.expression || I18n.t('export.empty') }));
        lines.push('');
        lines.push('- ' + I18n.t('common.yes') + ' → ' + (function () {
          const edge = graph.edges.find(function (item) { return item.from === node.id && item.fromPort === 'true'; });
          return edge ? nodeLabel(edge.to) : '*' + I18n.t('export.noLink') + '*';
        })());
        lines.push('- ' + I18n.t('common.no') + ' → ' + (function () {
          const edge = graph.edges.find(function (item) { return item.from === node.id && item.fromPort === 'false'; });
          return edge ? nodeLabel(edge.to) : '*' + I18n.t('export.noLink') + '*';
        })());
      } else if (node.type === 'action') {
        if (node.data.note) lines.push(node.data.note);
        (node.data.assignments || []).forEach(function (assignment) {
          lines.push('- `' + (assignment.variable || '?') + ' ' + assignment.op + ' ' + assignment.value + '`');
        });
      } else if (node.type === 'end') {
        if (node.data.outcome) lines.push(node.data.outcome);
      } else if (node.type === 'note') {
        if (node.data.text) lines.push('> ' + String(node.data.text).replace(/\n/g, '\n> '));
      }

      const outgoing = graph.edges.filter(function (edge) { return edge.from === node.id; });
      if (outgoing.length && node.type !== 'choice' && node.type !== 'condition') {
        lines.push('');
        outgoing.forEach(function (edge) {
          lines.push(I18n.t('export.transition', { port: portLabel(node, edge.fromPort), target: nodeLabel(edge.to) }));
        });
      }
      lines.push('');
    });

    if (project.docs.length) {
      lines.push(I18n.t('export.docsSection'));
      lines.push('');
      project.docs.forEach(function (doc) {
        lines.push('---');
        lines.push('');
        lines.push('### ' + doc.title);
        lines.push('');
        lines.push(doc.body);
        lines.push('');
      });
    }

    U.download(U.slugify(project.meta.name) + '-design.md', lines.join('\n'), 'text/markdown');
    U.toast(I18n.t('toast.mdExported'));
  }

  /* ============================ file / project ============================ */

  function newProject() {
    if (window.Home) Home.openCreate();
  }

  function loadSample() {
    if (window.Home && Home.openSample) {
      Home.openSample();
      return;
    }
    const project = Store.createProject({
      name: I18n.language() === 'ru' ? 'Тени над Вересковьем' : 'Shadows over Heathermoor',
      template: 'demo'
    });
    if (!project) return;
    PlaytestView.reset();
    refreshAll();
    switchTab('graph');
    U.toast(I18n.t('toast.sampleLoaded'));
  }

  function clearLocal() {
    if (!window.confirm(I18n.t('settings.clearConfirm'))) return;
    Store.resetLocal();
    I18n.saveSettings({ language: I18n.language() });
    if (window.Account) Account.disconnect();
    PlaytestView.reset();
    refreshAll();
    U.toast(I18n.t('settings.cleared'));
    openHome();
  }

  function importFile(file) {
    if (!file) return;
    if (window.Home) {
      Home.importFromFile(file, { closeSettings: false });
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const raw = JSON.parse(String(reader.result));
        const project = Store.importProject(raw);
        PlaytestView.reset();
        refreshAll();
        switchTab('graph');
        setTimeout(function () { if (window.GraphView) GraphView.fitView(); }, 60);
        U.toast(I18n.t('toast.imported', { name: project.meta.name }));
      } catch (error) {
        U.toast(I18n.t('toast.importError', { message: error.message }), 'error');
      }
    };
    reader.onerror = function () { U.toast(I18n.t('toast.readError'), 'error'); };
    reader.readAsText(file);
  }

  /* ============================ menus ============================ */

  function closeFileMenu() {
    const menu = document.getElementById('file-menu');
    if (!menu) return;
    menu.classList.add('hidden');
    fileMenuOpen = false;
  }

  function toggleFileMenu() {
    const menu = document.getElementById('file-menu');
    if (!menu) return;
    fileMenuOpen = !fileMenuOpen;
    menu.classList.toggle('hidden', !fileMenuOpen);
  }

  function onFileAction(action) {
    closeFileMenu();
    if (action === 'home') openHome();
    else if (action === 'new') newProject();
    else if (action === 'sample') loadSample();
    else if (action === 'import') document.getElementById('import-file').click();
    else if (action === 'export-json') exportJson();
    else if (action === 'export-md') markdownExport();
    else if (action === 'clear-local') clearLocal();
  }

  /* ============================ init ============================ */

  function bindEvents() {
    const projectName = document.getElementById('project-name');
    projectName.addEventListener('input', function () {
      currentProject().meta.name = projectName.value || I18n.t('common.untitled');
      document.title = currentProject().meta.name + ' — ' + I18n.t('app.title');
      Store.saveSoon();
    });

    document.querySelectorAll('.tab[data-tab]').forEach(function (button) {
      button.addEventListener('click', function () { switchTab(button.dataset.tab); });
    });

    document.getElementById('btn-home').addEventListener('click', openHome);
    document.getElementById('btn-undo').addEventListener('click', function () {
      if (Store.undo()) U.toast(I18n.t('toast.undo'));
    });
    document.getElementById('btn-redo').addEventListener('click', function () {
      if (Store.redo()) U.toast(I18n.t('toast.redo'));
    });
    document.getElementById('btn-validate').addEventListener('click', openValidation);
    document.getElementById('btn-help').addEventListener('click', openHelp);
    document.getElementById('btn-github').addEventListener('click', function () {
      if (window.Home) Home.openSettings('github');
    });

    document.getElementById('btn-file').addEventListener('click', function (e) {
      e.stopPropagation();
      toggleFileMenu();
    });
    document.getElementById('file-menu').addEventListener('click', function (e) {
      const button = e.target.closest('[data-action]');
      if (button) onFileAction(button.dataset.action);
    });
    document.getElementById('import-file').addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      importFile(file);
      e.target.value = '';
    });

    document.addEventListener('pointerdown', function (e) {
      if (fileMenuOpen && !e.target.closest('.menu-wrap')) closeFileMenu();
    });

    document.getElementById('modal-root').addEventListener('click', function (e) {
      if (e.target.closest('[data-close]') || e.target.classList.contains('modal-backdrop')) {
        closeModal();
        return;
      }
      const issue = e.target.closest('[data-issue-node]');
      if (issue) {
        closeModal();
        GraphView.reveal(issue.dataset.issueNode);
      }
    });

    document.addEventListener('keydown', function (e) {
      const tag = e.target.tagName;
      const editing = /INPUT|TEXTAREA|SELECT/.test(tag) || e.target.isContentEditable;

      if (e.key === 'Escape') {
        if (modalOpen) { closeModal(); return; }
        if (fileMenuOpen) { closeFileMenu(); return; }
        if (!editing && !(window.Home && Home.isVisible())) GraphView.clearSelection();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        Store.flush();
        U.toast(I18n.t('toast.saved'));
        return;
      }

      if (editing || modalOpen || (window.Home && Home.isVisible())) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          if (Store.redo()) U.toast(I18n.t('toast.redo'));
        } else if (Store.undo()) {
          U.toast(I18n.t('toast.undo'));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (Store.redo()) U.toast(I18n.t('toast.redo'));
        return;
      }

      if (activeTab === 'graph') {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          GraphView.deleteSelection();
        } else if (e.key === 'f' || e.key === 'F') {
          GraphView.fitView();
        } else if (e.key === '+' || e.key === '=') {
          GraphView.zoomAt(1.2);
        } else if (e.key === '-' || e.key === '_') {
          GraphView.zoomAt(1 / 1.2);
        }
      }
      if (e.key === '?') openHelp();
    });

    window.addEventListener('beforeunload', function () { Store.flush(); });
  }

  function applyStartupScreen() {
    const settings = I18n.settings();
    if (settings.showHomeOnStart === false) {
      if (window.Home) Home.hide();
    } else if (window.Home) {
      Home.show();
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;

    Store.setSaveHandler(setSaveState);
    Store.setHistoryHandler(updateUndoButtons);
    Store.init();
    if (window.Account) Account.init();
    if (window.PWA) PWA.init();

    Store.subscribe(function () {
      PlaytestView.reset();
      refreshAll();
    });

    GraphView.init();
    DatabaseView.init();
    DocsView.init();
    PlaytestView.init();
    if (window.Home) Home.init();

    bindEvents();

    const projectName = document.getElementById('project-name');
    projectName.value = currentProject().meta.name;
    document.title = currentProject().meta.name + ' — ' + I18n.t('app.title');

    I18n.apply(document);
    document.querySelectorAll('[data-repo-link]').forEach(function (link) {
      link.href = U.repoUrl;
    });
    updateCounts();
    updateUndoButtons();
    updateAccountButton();

    window.addEventListener('plotweave:account', updateAccountButton);
    I18n.onLanguageChange(function () {
      I18n.apply(document);
      setSaveState(saveState, saveTime);
      if (window.GraphView) GraphView.refreshLanguage();
      if (currentProject()) refreshAll();
      updateAccountButton();
    });

    applyStartupScreen();

    window.addEventListener('resize', U.debounce(function () {
      if (activeTab === 'graph') GraphView.render();
    }, 180));
  }

  window.App = {
    init: init,
    switchTab: switchTab,
    playFrom: playFrom,
    refreshAll: refreshAll,
    updateCounts: updateCounts,
    updateUndoButtons: updateUndoButtons,
    openHome: openHome,
    setStatus: function (message) { if (message) U.toast(message); },
    openValidation: openValidation,
    openHelp: openHelp,
    openModal: openModal,
    closeModal: closeModal,
    markdownExport: markdownExport,
    exportJson: exportJson
  };

  document.addEventListener('DOMContentLoaded', init);
})();
