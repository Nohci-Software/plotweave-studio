/* Plotweave Studio — variables and world database */
(function () {
  'use strict';

  let initialized = false;
  let els = {};
  let dbTab = 'vars';
  let varsQuery = '';
  let entriesQuery = '';
  let entryTypeFilter = 'all';

  const SVG = {
    plus: '<svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg>',
    trash: '<svg viewBox="0 0 20 20"><path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6M8.5 9v5M11.5 9v5"/></svg>',
    search: '<svg viewBox="0 0 20 20"><circle cx="9" cy="9" r="5.5"/><path d="m13.5 13.5 3.5 3.5"/></svg>'
  };

  const TYPE_ICONS = { number: '#', string: 'Aa', boolean: '◐' };

  function typeLabel(type) {
    return I18n.varType(type);
  }

  function notifyCounts() {
    if (window.App && App.updateCounts) App.updateCounts();
  }

  function typeIcon(type) {
    return '<span class="type-icon type-' + type + '">' + TYPE_ICONS[type] + '</span>';
  }

  function defaultEditor(variable) {
    if (variable.type === 'boolean') {
      return '<select class="cell-input" data-var-field="default">' +
        '<option value="true"' + (variable.default === true ? ' selected' : '') + '>true</option>' +
        '<option value="false"' + (variable.default !== true ? ' selected' : '') + '>false</option>' +
        '</select>';
    }
    if (variable.type === 'number') {
      return '<input class="cell-input mono" type="text" inputmode="decimal" data-var-field="default" value="' + U.esc(variable.default) + '" placeholder="0">';
    }
    return '<input class="cell-input mono" type="text" data-var-field="default" value="' + U.esc(variable.default) + '" placeholder="' + U.esc(I18n.t('db.defaultPlaceholder')) + '">';
  }

  function varsHtml() {
    const variables = Store.current().variables;
    let html = '<div class="db-toolbar">' +
      '<label class="search-box">' + SVG.search + '<input type="text" data-db-search="vars" value="' + U.esc(varsQuery) + '" placeholder="' + U.esc(I18n.t('db.searchVar')) + '" aria-label="' + U.esc(I18n.t('db.searchVar')) + '"></label>' +
      '<div class="toolbar-spacer"></div>' +
      '<button class="btn primary" data-add-var="1">' + SVG.plus + ' ' + U.esc(I18n.t('db.addVar')) + '</button>' +
      '</div>';

    html += '<div class="table-card">';
    if (!variables.length) {
      html += '<div class="empty-state"><div class="empty-icon">#</div><h3>' + U.esc(I18n.t('db.noVars')) + '</h3>' +
        '<p>' + U.esc(I18n.t('db.noVarsText')) + '</p>' +
        '<button class="btn primary" data-add-var="1">' + SVG.plus + ' ' + U.esc(I18n.t('db.createVar')) + '</button></div>';
    } else {
      html += '<div class="table-scroll"><table class="data-table var-table"><thead><tr>' +
        '<th style="width:24%">' + U.esc(I18n.t('db.name')) + '</th><th style="width:15%">' + U.esc(I18n.t('db.type')) + '</th><th style="width:20%">' + U.esc(I18n.t('db.default')) + '</th><th>' + U.esc(I18n.t('db.description')) + '</th><th class="th-actions"></th>' +
        '</tr></thead><tbody>';
      variables.forEach(function (variable) {
        html += '<tr data-row-kind="var" data-var-id="' + U.esc(variable.id) + '" data-search="' + U.esc((variable.name + ' ' + variable.description).toLowerCase()) + '">' +
          '<td><div class="var-name-cell">' + typeIcon(variable.type) + '<input class="cell-input mono" type="text" data-var-field="name" value="' + U.esc(variable.name) + '" spellcheck="false"></div></td>' +
          '<td><select class="cell-input" data-var-field="type">' +
          ['number', 'string', 'boolean'].map(function (type) {
            return U.option(type, typeLabel(type), variable.type === type);
          }).join('') + '</select></td>' +
          '<td class="default-cell">' + defaultEditor(variable) + '</td>' +
          '<td><input class="cell-input" type="text" data-var-field="description" value="' + U.esc(variable.description) + '" placeholder="' + U.esc(I18n.t('db.varDescription')) + '"></td>' +
          '<td class="td-actions"><button class="icon-btn tiny danger" data-delete-var="' + U.esc(variable.id) + '" title="' + U.esc(I18n.t('db.deleteVar')) + '">' + SVG.trash + '</button></td>' +
          '</tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '<div class="filter-empty hidden" data-filter-empty>' + U.esc(I18n.t('db.noResults')) + '</div>';
    html += '</div>';
    html += '<div class="db-note"><strong>' + U.esc(I18n.t('db.varTip').split('.')[0]) + '.</strong> ' + U.esc(I18n.t('db.varTip').replace(/^[^.]*\.\s*/, '')) + '</div>';
    return html;
  }

  function entriesHtml() {
    const entries = Store.current().entries;
    let html = '<div class="db-toolbar">' +
      '<label class="search-box">' + SVG.search + '<input type="text" data-db-search="entries" value="' + U.esc(entriesQuery) + '" placeholder="' + U.esc(I18n.t('db.searchEntry')) + '" aria-label="' + U.esc(I18n.t('db.searchEntry')) + '"></label>' +
      '<select class="input filter-select" data-entry-type-filter>' +
      U.option('all', I18n.t('db.allTypes'), entryTypeFilter === 'all') +
      Store.entryTypes.map(function (type) { return U.option(type, I18n.entryType(type), entryTypeFilter === type); }).join('') +
      '</select>' +
      '<div class="toolbar-spacer"></div>' +
      '<button class="btn primary" data-add-entry="1">' + SVG.plus + ' ' + U.esc(I18n.t('db.addEntry')) + '</button>' +
      '</div>';

    html += '<div class="table-card">';
    if (!entries.length) {
      html += '<div class="empty-state"><div class="empty-icon">▤</div><h3>' + U.esc(I18n.t('db.noEntries')) + '</h3>' +
        '<p>' + U.esc(I18n.t('db.noEntriesText')) + '</p>' +
        '<button class="btn primary" data-add-entry="1">' + SVG.plus + ' ' + U.esc(I18n.t('db.createEntry')) + '</button></div>';
    } else {
      html += '<div class="table-scroll"><table class="data-table entry-table"><thead><tr>' +
        '<th style="width:150px">' + U.esc(I18n.t('db.type')) + '</th><th style="width:20%">' + U.esc(I18n.t('db.entryName')) + '</th><th style="width:22%">' + U.esc(I18n.t('db.entryTags')) + '</th><th>' + U.esc(I18n.t('db.description')) + '</th><th class="th-actions"></th>' +
        '</tr></thead><tbody>';
      entries.forEach(function (entry) {
        const search = [entry.name, entry.tags, entry.description, I18n.entryType(entry.type)].join(' ').toLowerCase();
        html += '<tr data-row-kind="entry" data-entry-id="' + U.esc(entry.id) + '" data-entry-type="' + U.esc(entry.type) + '" data-search="' + U.esc(search) + '">' +
          '<td class="entry-type-cell"><select class="cell-input" data-entry-field="type">' +
          Store.entryTypes.map(function (type) { return U.option(type, I18n.entryType(type), entry.type === type); }).join('') +
          '</select></td>' +
          '<td><input class="cell-input entry-name" type="text" data-entry-field="name" value="' + U.esc(entry.name) + '"></td>' +
          '<td><input class="cell-input tags-input" type="text" data-entry-field="tags" value="' + U.esc(entry.tags) + '" placeholder="' + U.esc(I18n.t('db.tagsPlaceholder')) + '"></td>' +
          '<td><textarea class="cell-input cell-textarea" rows="2" data-entry-field="description" placeholder="' + U.esc(I18n.t('db.entryDescription')) + '">' + U.esc(entry.description) + '</textarea></td>' +
          '<td class="td-actions"><button class="icon-btn tiny danger" data-delete-entry="' + U.esc(entry.id) + '" title="' + U.esc(I18n.t('db.deleteEntry')) + '">' + SVG.trash + '</button></td>' +
          '</tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '<div class="filter-empty hidden" data-filter-empty>' + U.esc(I18n.t('db.noResultsFilter')) + '</div>';
    html += '</div>';
    html += '<div class="db-note"><strong>' + U.esc(I18n.t('db.entryTip').split('.')[0]) + '.</strong> ' + U.esc(I18n.t('db.entryTip').replace(/^[^.]*\.\s*/, '')) + '</div>';
    return html;
  }

  function render() {
    if (!initialized) return;
    const project = Store.current();
    els.varCount.textContent = project.variables.length;
    els.entryCount.textContent = project.entries.length;
    els.tabs.querySelectorAll('[data-db]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.db === dbTab);
    });
    els.body.innerHTML = dbTab === 'vars' ? varsHtml() : entriesHtml();
    applyFilters();
  }

  function applyFilters() {
    if (!els.body) return;
    const rows = els.body.querySelectorAll('[data-row-kind]');
    let visible = 0;
    rows.forEach(function (row) {
      let matches = row.dataset.search.indexOf(dbTab === 'vars' ? varsQuery : entriesQuery) !== -1;
      if (dbTab === 'entries' && entryTypeFilter !== 'all' && row.dataset.entryType !== entryTypeFilter) matches = false;
      row.classList.toggle('hidden', !matches);
      if (matches) visible += 1;
    });
    const empty = els.body.querySelector('[data-filter-empty]');
    if (empty) empty.classList.toggle('hidden', visible !== 0 || !rows.length);
  }

  function findVariable(id) {
    return Store.current().variables.find(function (variable) { return variable.id === id; }) || null;
  }

  function findEntry(id) {
    return Store.current().entries.find(function (entry) { return entry.id === id; }) || null;
  }

  function refreshGraph() {
    if (window.GraphView) GraphView.render();
  }

  function replaceIdentifiers(text, oldName, newName) {
    const source = String(text || '');
    let result = '';
    let index = 0;
    let quote = null;
    const isStart = function (ch) { return /[A-Za-zА-Яа-яЁё_]/.test(ch); };
    const isPart = function (ch) { return /[A-Za-zА-Яа-яЁё0-9_]/.test(ch); };

    while (index < source.length) {
      const ch = source[index];
      if (quote) {
        result += ch;
        if (ch === '\\' && index + 1 < source.length) {
          result += source[index + 1];
          index += 2;
          continue;
        }
        if (ch === quote) quote = null;
        index += 1;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        result += ch;
        index += 1;
        continue;
      }
      if (isStart(ch)) {
        let end = index + 1;
        while (end < source.length && isPart(source[end])) end += 1;
        const word = source.slice(index, end);
        result += word === oldName ? newName : word;
        index = end;
        continue;
      }
      result += ch;
      index += 1;
    }
    return result;
  }

  function renameVariable(oldName, newName) {
    const graph = Store.current().graph;
    graph.nodes.forEach(function (node) {
      if (node.type === 'condition') {
        node.data.expression = replaceIdentifiers(node.data.expression, oldName, newName);
      }
      if (node.type === 'choice') {
        (node.data.options || []).forEach(function (option) {
          option.condition = replaceIdentifiers(option.condition, oldName, newName);
        });
      }
      if (node.type === 'action') {
        (node.data.assignments || []).forEach(function (assignment) {
          if (assignment.variable === oldName) assignment.variable = newName;
          assignment.value = replaceIdentifiers(assignment.value, oldName, newName);
        });
      }
    });
    Store.saveSoon();
    refreshGraph();
  }

  function variableUsage(name) {
    let count = 0;
    Store.current().graph.nodes.forEach(function (node) {
      if (node.type === 'condition') {
        if (Expr.identifiers(node.data.expression).indexOf(name) !== -1) count += 1;
      }
      if (node.type === 'choice') {
        (node.data.options || []).forEach(function (option) {
          if (Expr.identifiers(option.condition).indexOf(name) !== -1) count += 1;
        });
      }
      if (node.type === 'action') {
        (node.data.assignments || []).forEach(function (assignment) {
          if (assignment.variable === name) count += 1;
          if (Expr.identifiers(assignment.value).indexOf(name) !== -1) count += 1;
        });
      }
    });
    return count;
  }

  function addVariable() {
    Store.pushHistory();
    const variables = Store.current().variables;
    let index = variables.length + 1;
    let name = 'variable' + index;
    while (variables.some(function (variable) { return variable.name === name; })) {
      index += 1;
      name = 'variable' + index;
    }
    const variable = { id: U.uid('var'), name: name, type: 'number', default: 0, description: '' };
    variables.push(variable);
    varsQuery = '';
    Store.saveSoon();
    render();
    notifyCounts();
    refreshGraph();
    const input = els.body.querySelector('[data-var-id="' + variable.id + '"] [data-var-field="name"]');
    if (input) { input.focus(); input.select(); }
    U.toast(I18n.t('db.varCreated'));
  }

  function deleteVariable(id) {
    const variable = findVariable(id);
    if (!variable) return;
    const used = variableUsage(variable.name);
    if (used > 0) {
      const ok = window.confirm(I18n.t('db.varInUse', { name: variable.name, count: used, places: I18n.unit(used, 'db.place') }));
      if (!ok) return;
    }
    Store.pushHistory();
    Store.current().variables = Store.current().variables.filter(function (item) { return item.id !== id; });
    Store.saveSoon();
    render();
    notifyCounts();
    refreshGraph();
    U.toast(I18n.t('db.varDeleted'));
  }

  function addEntry() {
    Store.pushHistory();
    const entry = {
      id: U.uid('entry'),
      type: 'Персонаж',
      name: I18n.t('db.newEntry'),
      tags: '',
      description: ''
    };
    Store.current().entries.unshift(entry);
    entriesQuery = '';
    entryTypeFilter = 'all';
    Store.saveSoon();
    render();
    notifyCounts();
    const input = els.body.querySelector('[data-entry-id="' + entry.id + '"] [data-entry-field="name"]');
    if (input) { input.focus(); input.select(); }
    U.toast(I18n.t('db.entryCreated'));
  }

  function deleteEntry(id) {
    const entry = findEntry(id);
    if (!entry) return;
    Store.pushHistory();
    Store.current().entries = Store.current().entries.filter(function (item) { return item.id !== id; });
    Store.saveSoon();
    render();
    notifyCounts();
    U.toast(I18n.t('db.entryDeleted', { name: U.truncate(entry.name, 32) }));
  }

  function updateEntrySearch(row) {
    const name = row.querySelector('[data-entry-field="name"]');
    const tags = row.querySelector('[data-entry-field="tags"]');
    const description = row.querySelector('[data-entry-field="description"]');
    const type = row.dataset.entryType || '';
    row.dataset.search = [name && name.value, tags && tags.value, description && description.value, type].join(' ').toLowerCase();
  }

  function updateVarSearch(row) {
    const name = row.querySelector('[data-var-field="name"]');
    const description = row.querySelector('[data-var-field="description"]');
    row.dataset.search = [name && name.value, description && description.value].join(' ').toLowerCase();
  }

  function onFocusIn(e) {
    const target = e.target;
    const field = target.closest('[data-var-field], [data-entry-field]');
    if (!field) return;
    Store.pushHistory();
    if (target.dataset.varField === 'name') {
      const row = target.closest('[data-var-id]');
      const variable = row ? findVariable(row.dataset.varId) : null;
      if (variable) target.dataset.oldName = variable.name;
    }
  }

  function onBlur(e) {
    const target = e.target;
    if (target.dataset && target.dataset.varField === 'name') {
      const row = target.closest('[data-var-id]');
      const variable = row ? findVariable(row.dataset.varId) : null;
      if (!variable) return;
      const oldName = target.dataset.oldName || variable.name;
      const newName = String(target.value || '').trim();
      if (!newName) {
        target.value = oldName;
        variable.name = oldName;
        Store.saveSoon();
        U.toast(I18n.t('db.varNameEmpty'), 'error');
        return;
      }
      if (!/^[A-Za-zА-Яа-яЁё_][A-Za-zА-Яа-яЁё0-9_]*$/.test(newName)) {
        target.value = oldName;
        variable.name = oldName;
        Store.saveSoon();
        U.toast(I18n.t('db.varNameInvalid'), 'error');
        return;
      }
      const duplicate = Store.current().variables.some(function (item) {
        return item.id !== variable.id && item.name === newName;
      });
      if (duplicate) {
        target.value = oldName;
        variable.name = oldName;
        Store.saveSoon();
        U.toast(I18n.t('db.varExists', { name: newName }), 'error');
        return;
      }
      if (newName !== oldName) {
        variable.name = newName;
        renameVariable(oldName, newName);
        target.dataset.oldName = newName;
        Store.saveSoon();
        U.toast(I18n.t('db.renamed', { from: oldName, to: newName }));
      }
    }
  }

  function onInput(e) {
    const target = e.target;

    if (target.matches('[data-db-search]')) {
      if (target.dataset.dbSearch === 'vars') varsQuery = target.value.toLowerCase().trim();
      else entriesQuery = target.value.toLowerCase().trim();
      applyFilters();
      return;
    }

    const varField = target.closest('[data-var-field]');
    if (varField) {
      const row = varField.closest('[data-var-id]');
      const variable = row ? findVariable(row.dataset.varId) : null;
      if (!variable) return;
      const field = varField.dataset.varField;
      if (field === 'name') variable.name = varField.value;
      else if (field === 'description') variable.description = varField.value;
      else if (field === 'type') {
        variable.type = varField.value;
        variable.default = Expr.coerceDefault(variable.type, variable.default);
        const cell = row.querySelector('.default-cell');
        if (cell) cell.innerHTML = defaultEditor(variable);
        const icon = row.querySelector('.var-name-cell .type-icon');
        if (icon) {
          icon.className = 'type-icon type-' + variable.type;
          icon.textContent = TYPE_ICONS[variable.type];
        }
      } else if (field === 'default') {
        variable.default = varField.value;
      }
      updateVarSearch(row);
      Store.saveSoon();
      return;
    }

    const entryField = target.closest('[data-entry-field]');
    if (entryField) {
      const row = entryField.closest('[data-entry-id]');
      const entry = row ? findEntry(row.dataset.entryId) : null;
      if (!entry) return;
      const field = entryField.dataset.entryField;
      entry[field] = entryField.value;
      if (field === 'type') {
        row.dataset.entryType = entryField.value;
        applyFilters();
      }
      updateEntrySearch(row);
      Store.saveSoon();
    }
  }

  function onChange(e) {
    const target = e.target;
    if (target.matches('[data-entry-type-filter]')) {
      entryTypeFilter = target.value;
      applyFilters();
      return;
    }
    if (target.matches('[data-var-field="default"]') || target.matches('[data-var-field="type"]')) {
      const row = target.closest('[data-var-id]');
      const variable = row ? findVariable(row.dataset.varId) : null;
      if (!variable) return;
      if (target.dataset.varField === 'type') {
        variable.type = target.value;
        variable.default = Expr.coerceDefault(variable.type, variable.default);
        const cell = row.querySelector('.default-cell');
        if (cell) cell.innerHTML = defaultEditor(variable);
        const icon = row.querySelector('.var-name-cell .type-icon');
        if (icon) {
          icon.className = 'type-icon type-' + variable.type;
          icon.textContent = TYPE_ICONS[variable.type];
        }
      } else {
        variable.default = Expr.coerceDefault(variable.type, target.value);
      }
      Store.saveSoon();
      refreshGraph();
    }
  }

  function onClick(e) {
    if (e.target.closest('[data-add-var]')) {
      addVariable();
      return;
    }
    if (e.target.closest('[data-add-entry]')) {
      addEntry();
      return;
    }
    const deleteVar = e.target.closest('[data-delete-var]');
    if (deleteVar) {
      deleteVariable(deleteVar.dataset.deleteVar);
      return;
    }
    const entryButton = e.target.closest('[data-delete-entry]');
    if (entryButton) {
      deleteEntry(entryButton.dataset.deleteEntry);
    }
  }

  function init() {
    if (initialized) return;
    els = {
      body: document.getElementById('db-body'),
      tabs: document.getElementById('db-tabs'),
      varCount: document.getElementById('db-var-count'),
      entryCount: document.getElementById('db-entry-count')
    };
    els.tabs.addEventListener('click', function (e) {
      const button = e.target.closest('[data-db]');
      if (!button) return;
      dbTab = button.dataset.db;
      render();
    });
    els.body.addEventListener('focusin', onFocusIn);
    els.body.addEventListener('focusout', onBlur);
    els.body.addEventListener('input', onInput);
    els.body.addEventListener('change', onChange);
    els.body.addEventListener('click', onClick);
    initialized = true;
    render();
  }

  window.DatabaseView = {
    init: init,
    render: render,
    refresh: function () { render(); }
  };
})();