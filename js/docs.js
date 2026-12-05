/* Plotweave Studio — design documentation */
(function () {
  'use strict';

  let initialized = false;
  let els = {};
  let activeDocId = null;
  let mode = 'edit';

  const SVG = {
    plus: '<svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg>',
    trash: '<svg viewBox="0 0 20 20"><path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6M8.5 9v5M11.5 9v5"/></svg>',
    file: '<svg viewBox="0 0 20 20"><path d="M5 2.5h7l4 4v11H5z"/><path d="M12 2.5v4h4"/></svg>'
  };

  function words(text) {
    const value = String(text || '').trim();
    return value ? value.split(/\s+/).length : 0;
  }

  function wordLabel(count) {
    return I18n.unit(count, 'docs.word');
  }

  function docs() { return Store.current().docs; }

  function activeDoc() {
    return docs().find(function (doc) { return doc.id === activeDocId; }) || null;
  }

  function ensureActive() {
    if (!docs().length) { activeDocId = null; return; }
    if (!activeDoc()) activeDocId = docs()[0].id;
  }

  function notifyCounts() {
    if (window.App && App.updateCounts) App.updateCounts();
  }

  function snippet(body) {
    return U.truncate(String(body || '')
      .replace(/^#{1,4}\s+/gm, '')
      .replace(/[*_`>#-]/g, '')
      .replace(/\s+/g, ' '), 74);
  }

  function docListHtml() {
    ensureActive();
    if (!docs().length) {
      return '<div class="docs-list-empty"><p>' + U.esc(I18n.t('docs.noPages')) + '</p><button class="btn small" data-new-doc="1">' + U.esc(I18n.t('docs.createFirst')) + '</button></div>';
    }
    return docs().map(function (doc) {
      return '<button class="doc-item' + (doc.id === activeDocId ? ' active' : '') + '" data-doc-id="' + U.esc(doc.id) + '">' +
        '<span class="doc-item-icon">' + SVG.file + '</span>' +
        '<span class="doc-item-text"><span class="doc-item-title">' + U.esc(doc.title || I18n.t('docs.noTitle')) + '</span>' +
        '<span class="doc-item-meta">' + (doc.updatedAt ? U.formatDate(doc.updatedAt) : '') + ' · ' + words(doc.body) + ' ' + U.esc(wordLabel(words(doc.body))) + '</span></span>' +
        '</button>';
    }).join('');
  }

  function editorHtml() {
    const doc = activeDoc();
    if (!doc) {
      return '<div class="docs-editor-empty"><div class="empty-icon">✎</div><h3>' + U.esc(I18n.t('docs.startTitle')) + '</h3>' +
        '<p>' + U.esc(I18n.t('docs.startText')) + '</p>' +
        '<button class="btn primary" data-new-doc="1">' + SVG.plus + ' ' + U.esc(I18n.t('docs.new')) + '</button></div>';
    }
    return '<div class="doc-editor-head">' +
      '<input class="doc-title-input" type="text" data-doc-title value="' + U.esc(doc.title) + '" placeholder="' + U.esc(I18n.t('docs.pageTitle')) + '">' +
      '<div class="doc-editor-actions">' +
      '<div class="segmented small">' +
      '<button data-doc-mode="edit" class="' + (mode === 'edit' ? 'active' : '') + '">' + U.esc(I18n.t('docs.text')) + '</button>' +
      '<button data-doc-mode="preview" class="' + (mode === 'preview' ? 'active' : '') + '">' + U.esc(I18n.t('docs.preview')) + '</button>' +
      '</div>' +
      '<button class="icon-btn" data-delete-doc="1" title="' + U.esc(I18n.t('docs.delete')) + '">' + SVG.trash + '</button>' +
      '</div></div>' +
      '<div class="doc-editor-meta" data-doc-meta>' + U.esc(doc.updatedAt ? I18n.t('docs.updated', { date: U.formatDate(doc.updatedAt), count: words(doc.body), words: wordLabel(words(doc.body)) }) : I18n.t('docs.updatedNow', { count: words(doc.body), words: wordLabel(words(doc.body)) })) + '</div>' +
      '<div class="doc-editor-body">' +
      (mode === 'edit'
        ? '<textarea class="doc-textarea" data-doc-body spellcheck="false" placeholder="' + U.esc(I18n.t('docs.bodyPlaceholder')) + '">' + U.esc(doc.body) + '</textarea>'
        : '<div class="md-preview">' + (doc.body.trim() ? U.markdownToHtml(doc.body) : '<p class="muted">' + U.esc(I18n.t('docs.emptyPreview')) + '</p>') + '</div>') +
      '</div>' +
      '<div class="doc-editor-foot"><span>Markdown</span><span>' + U.esc(I18n.t('docs.autosave')) + '</span></div>';
  }

  function render() {
    if (!initialized) return;
    ensureActive();
    els.list.innerHTML = docListHtml();
    els.editor.innerHTML = editorHtml();
  }

  function addDoc() {
    Store.pushHistory();
    const doc = {
      id: U.uid('doc'),
      title: I18n.t('docs.newPage'),
      body: I18n.t('docs.newPageBody'),
      updatedAt: new Date().toISOString()
    };
    docs().unshift(doc);
    activeDocId = doc.id;
    mode = 'edit';
    Store.saveSoon();
    render();
    notifyCounts();
    const title = els.editor.querySelector('[data-doc-title]');
    if (title) { title.focus(); title.select(); }
    U.toast(I18n.t('docs.created'));
  }

  function deleteDoc() {
    const doc = activeDoc();
    if (!doc) return;
    if (!window.confirm(I18n.t('docs.deleteConfirm', { name: doc.title }))) return;
    Store.pushHistory();
    const index = docs().findIndex(function (item) { return item.id === doc.id; });
    Store.current().docs = docs().filter(function (item) { return item.id !== doc.id; });
    const remaining = docs();
    activeDocId = remaining.length ? remaining[Math.min(index, remaining.length - 1)].id : null;
    Store.saveSoon();
    render();
    notifyCounts();
    U.toast(I18n.t('docs.deleted'));
  }

  function updateMeta(doc) {
    const meta = els.editor.querySelector('[data-doc-meta]');
    if (meta) {
      const count = words(doc.body);
      meta.textContent = I18n.t('docs.updatedNow', { count: count, words: wordLabel(count) });
    }
    const item = els.list.querySelector('[data-doc-id="' + doc.id + '"]');
    if (item) {
      const metaEl = item.querySelector('.doc-item-meta');
      if (metaEl) {
        const count = words(doc.body);
        metaEl.textContent = I18n.t('common.justNow') + ' · ' + count + ' ' + wordLabel(count);
      }
      const titleEl = item.querySelector('.doc-item-title');
      if (titleEl) titleEl.textContent = doc.title || I18n.t('docs.noTitle');
    }
  }

  function init() {
    if (initialized) return;
    els = {
      list: document.getElementById('docs-list'),
      editor: document.getElementById('docs-editor'),
      add: document.getElementById('btn-add-doc')
    };

    els.add.addEventListener('click', addDoc);

    els.list.addEventListener('click', function (e) {
      if (e.target.closest('[data-new-doc]')) {
        addDoc();
        return;
      }
      const item = e.target.closest('[data-doc-id]');
      if (!item) return;
      activeDocId = item.dataset.docId;
      render();
    });

    els.list.addEventListener('pointerdown', function (e) {
      if (e.target.closest('[data-new-doc]')) e.preventDefault();
    });

    els.editor.addEventListener('click', function (e) {
      if (e.target.closest('[data-new-doc]')) {
        addDoc();
        return;
      }
      if (e.target.closest('[data-delete-doc]')) {
        deleteDoc();
        return;
      }
      const modeButton = e.target.closest('[data-doc-mode]');
      if (modeButton) {
        mode = modeButton.dataset.docMode;
        render();
      }
    });

    els.editor.addEventListener('focusin', function (e) {
      if (e.target.matches('[data-doc-title], [data-doc-body]')) Store.pushHistory();
    });

    els.editor.addEventListener('input', function (e) {
      const doc = activeDoc();
      if (!doc) return;
      if (e.target.matches('[data-doc-title]')) {
        doc.title = e.target.value || I18n.t('docs.noTitle');
        doc.updatedAt = new Date().toISOString();
        Store.saveSoon();
        updateMeta(doc);
      } else if (e.target.matches('[data-doc-body]')) {
        doc.body = e.target.value;
        doc.updatedAt = new Date().toISOString();
        Store.saveSoon();
        updateMeta(doc);
      }
    });

    initialized = true;
    render();
  }

  window.DocsView = {
    init: init,
    render: render
  };
})();