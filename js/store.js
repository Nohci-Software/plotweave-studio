/* Plotweave Studio — project library, state, autosave and undo */
(function () {
  'use strict';

  const APP_VERSION = '2.0.0';
  const LIBRARY_KEY = 'plotweave.library.v1';
  const PROJECT_PREFIX = 'plotweave.project.';
  const CURRENT_KEY = 'plotweave.current.v1';
  const LEGACY_KEY = 'ludica.project.v1';
  const LEGACY_MARKER = 'plotweave.legacy-migrated.v1';
  const HISTORY_LIMIT = 80;
  const NODE_TYPES = ['start', 'scene', 'choice', 'condition', 'action', 'event', 'end', 'note'];
  const ENTRY_TYPES = ['Персонаж', 'Предмет', 'Локация', 'Квест', 'Фракция', 'Сюжет', 'Другое'];

  let project = null;
  let currentId = null;
  let library = [];
  let history = [];
  let future = [];
  let listeners = [];
  let libraryListeners = [];
  let savedHandlers = [];
  let saveTimer = null;
  let onSaveState = null;
  let onHistoryChange = null;

  const persistSoon = U.debounce(function () { save(); }, 450);

  /* ============================ normalization ============================ */

  function normalizeData(node) {
    const data = node.data && typeof node.data === 'object' ? node.data : {};
    switch (node.type) {
      case 'choice':
        data.prompt = String(data.prompt || '');
        data.options = Array.isArray(data.options) ? data.options : [];
        data.options = data.options.map(function (option, index) {
          return {
            id: String(option && option.id || U.uid('opt')),
            label: String(option && option.label || I18n.t('node.option', { n: index + 1 })),
            condition: String(option && option.condition || '')
          };
        });
        break;
      case 'condition':
        data.expression = String(data.expression || '');
        data.trueLabel = String(data.trueLabel || I18n.t('common.yes'));
        data.falseLabel = String(data.falseLabel || I18n.t('common.no'));
        break;
      case 'action':
        data.note = String(data.note || '');
        data.assignments = Array.isArray(data.assignments) ? data.assignments : [];
        data.assignments = data.assignments.map(function (assignment) {
          return {
            variable: String(assignment && assignment.variable || ''),
            op: ['=', '+=', '-='].indexOf(assignment && assignment.op) !== -1 ? assignment.op : '=',
            value: String(assignment && assignment.value != null ? assignment.value : '')
          };
        });
        break;
      case 'start':
      case 'scene':
      case 'event':
        data.text = String(data.text || '');
        break;
      case 'end':
        data.outcome = String(data.outcome || '');
        break;
      case 'note':
        data.text = String(data.text || '');
        break;
      default:
        break;
    }
    node.data = data;
    return node;
  }

  function normalizeProject(raw) {
    if (!raw || typeof raw !== 'object' || !raw.graph || !Array.isArray(raw.graph.nodes)) {
      throw new Error(I18n.t('error.notProject'));
    }
    const p = raw;
    p.meta = p.meta && typeof p.meta === 'object' ? p.meta : {};
    p.meta.id = String(p.meta.id || U.uid('project'));
    p.meta.name = String(p.meta.name || I18n.t('common.untitled'));
    p.meta.author = String(p.meta.author || '');
    p.meta.description = String(p.meta.description || '');
    p.meta.createdAt = p.meta.createdAt || new Date().toISOString();
    p.meta.updatedAt = p.meta.updatedAt || p.meta.createdAt;
    p.meta.format = 'plotweave-project';
    p.meta.version = 2;
    if (p.meta.github && typeof p.meta.github === 'object') {
      p.meta.github = {
        gistId: String(p.meta.github.gistId || ''),
        url: String(p.meta.github.url || ''),
        updatedAt: String(p.meta.github.updatedAt || '')
      };
    } else {
      p.meta.github = { gistId: '', url: '', updatedAt: '' };
    }

    p.graph = p.graph && typeof p.graph === 'object' ? p.graph : { nodes: [], edges: [] };
    if (!Array.isArray(p.graph.edges)) p.graph.edges = [];
    const viewport = p.graph.viewport && typeof p.graph.viewport === 'object' ? p.graph.viewport : {};
    p.graph.viewport = {
      x: Number.isFinite(viewport.x) ? viewport.x : 60,
      y: Number.isFinite(viewport.y) ? viewport.y : 60,
      zoom: Number.isFinite(viewport.zoom) ? U.clamp(viewport.zoom, 0.2, 2.5) : 1
    };

    const seenNodeIds = {};
    p.graph.nodes = p.graph.nodes.filter(function (node) {
      return node && typeof node === 'object' && NODE_TYPES.indexOf(node.type) !== -1;
    }).map(function (node) {
      let id = String(node.id || U.uid('node'));
      while (seenNodeIds[id]) id = U.uid('node');
      seenNodeIds[id] = true;
      return normalizeData({
        id: id,
        type: node.type,
        title: String(node.title || I18n.t('common.untitled')),
        x: Number.isFinite(Number(node.x)) ? Number(node.x) : 0,
        y: Number.isFinite(Number(node.y)) ? Number(node.y) : 0,
        data: node.data
      });
    });

    const nodeIds = {};
    p.graph.nodes.forEach(function (node) { nodeIds[node.id] = true; });
    const seenEdgeIds = {};
    p.graph.edges = p.graph.edges.filter(function (edge) {
      if (!edge || !nodeIds[edge.from] || !nodeIds[edge.to] || edge.from === edge.to) return false;
      let id = String(edge.id || U.uid('edge'));
      while (seenEdgeIds[id]) id = U.uid('edge');
      seenEdgeIds[id] = true;
      edge.id = id;
      edge.from = String(edge.from);
      edge.to = String(edge.to);
      edge.fromPort = String(edge.fromPort || 'next');
      edge.toPort = 'in';
      return true;
    });

    p.variables = Array.isArray(p.variables) ? p.variables : [];
    p.variables = p.variables.filter(function (variable) {
      return variable && typeof variable === 'object';
    }).map(function (variable) {
      const type = ['number', 'string', 'boolean'].indexOf(variable.type) !== -1 ? variable.type : 'number';
      return {
        id: String(variable.id || U.uid('var')),
        name: String(variable.name || 'variable'),
        type: type,
        default: Expr.coerceDefault(type, variable.default),
        description: String(variable.description || '')
      };
    });

    p.entries = Array.isArray(p.entries) ? p.entries : [];
    p.entries = p.entries.filter(function (entry) {
      return entry && typeof entry === 'object';
    }).map(function (entry) {
      return {
        id: String(entry.id || U.uid('entry')),
        type: ENTRY_TYPES.indexOf(entry.type) !== -1 ? entry.type : 'Другое',
        name: String(entry.name || I18n.t('common.untitled')),
        tags: String(entry.tags || ''),
        description: String(entry.description || '')
      };
    });

    p.docs = Array.isArray(p.docs) ? p.docs : [];
    p.docs = p.docs.filter(function (doc) {
      return doc && typeof doc === 'object';
    }).map(function (doc) {
      return {
        id: String(doc.id || U.uid('doc')),
        title: String(doc.title || I18n.t('common.untitled')),
        body: String(doc.body || ''),
        updatedAt: doc.updatedAt || new Date().toISOString()
      };
    });

    return p;
  }

  /* ============================ library storage ============================ */

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function projectKey(id) { return PROJECT_PREFIX + id; }

  function entryFromProject(p, existing) {
    const now = p.meta.updatedAt || new Date().toISOString();
    return {
      id: p.meta.id,
      name: p.meta.name,
      description: p.meta.description || '',
      createdAt: p.meta.createdAt || now,
      updatedAt: now,
      nodes: p.graph ? p.graph.nodes.length : 0,
      edges: p.graph ? p.graph.edges.length : 0,
      variables: p.variables ? p.variables.length : 0,
      entries: p.entries ? p.entries.length : 0,
      docs: p.docs ? p.docs.length : 0,
      demo: Boolean(existing && existing.demo) || Boolean(p.meta.demo),
      gistUrl: p.meta.github ? p.meta.github.url : ''
    };
  }

  function loadLibrary() {
    const raw = readJSON(LIBRARY_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (item) {
      return item && typeof item === 'object' && item.id;
    }).map(function (item) {
      return {
        id: String(item.id),
        name: String(item.name || I18n.t('common.untitled')),
        description: String(item.description || ''),
        createdAt: String(item.createdAt || new Date().toISOString()),
        updatedAt: String(item.updatedAt || item.createdAt || new Date().toISOString()),
        nodes: Number(item.nodes) || 0,
        edges: Number(item.edges) || 0,
        variables: Number(item.variables) || 0,
        entries: Number(item.entries) || 0,
        docs: Number(item.docs) || 0,
        demo: Boolean(item.demo),
        gistUrl: String(item.gistUrl || '')
      };
    });
  }

  function writeLibrary() {
    try {
      writeJSON(LIBRARY_KEY, library);
      localStorage.setItem(CURRENT_KEY, currentId || '');
    } catch (error) {
      if (onSaveState) onSaveState('error', null);
    }
  }

  function upsertLibraryEntry(p, existing) {
    const entry = entryFromProject(p, existing);
    const index = library.findIndex(function (item) { return item.id === entry.id; });
    if (index === -1) library.push(entry);
    else library[index] = Object.assign({}, library[index], entry);
    library.sort(function (a, b) {
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    return entry;
  }

  function removeLibraryEntry(id) {
    library = library.filter(function (item) { return item.id !== id; });
    try { localStorage.removeItem(projectKey(id)); } catch (error) { /* ignore */ }
    if (currentId === id) currentId = library.length ? library[0].id : null;
    writeLibrary();
  }

  function legacyProject() {
    try {
      if (localStorage.getItem(LEGACY_MARKER)) return null;
      const raw = localStorage.getItem(LEGACY_KEY);
      if (!raw) return null;
      localStorage.setItem(LEGACY_MARKER, new Date().toISOString());
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function createDemo(language) {
    const raw = Sample.demo(language || I18n.language());
    raw.meta.name = I18n.language() === 'ru' ? 'Тени над Вересковьем' : 'Shadows over Heathermoor';
    raw.meta.demo = true;
    return raw;
  }

  function seedLibrary() {
    const demo = normalizeProject(createDemo(I18n.language()));
    demo.meta.id = U.uid('project');
    project = demo;
    currentId = demo.meta.id;
    history = [];
    future = [];
    save();
  }

  function init() {
    library = loadLibrary();

    if (!library.length) {
      const legacy = legacyProject();
      if (legacy) {
        try {
          const migrated = normalizeProject(legacy);
          migrated.meta.name = migrated.meta.name || I18n.t('common.untitled');
          project = migrated;
          currentId = migrated.meta.id;
          save();
        } catch (error) {
          project = null;
        }
      }
    }

    if (!project) {
      let storedCurrent = '';
      try { storedCurrent = localStorage.getItem(CURRENT_KEY) || ''; } catch (error) { /* ignore */ }
      const target = library.find(function (item) { return item.id === storedCurrent; }) || library[0];
      if (target) {
        const raw = readJSON(projectKey(target.id), null);
        if (raw) {
          try {
            project = normalizeProject(raw);
            project.meta.id = target.id;
            currentId = target.id;
          } catch (error) {
            project = null;
          }
        }
      }
    }

    if (!project) {
      seedLibrary();
    } else {
      history = [];
      future = [];
      save();
    }
  }

  /* ============================ project lifecycle ============================ */

  function current() { return project; }
  function currentProjectId() { return currentId; }

  function save() {
    if (!project) return;
    project.meta.id = project.meta.id || currentId || U.uid('project');
    currentId = project.meta.id;
    project.meta.updatedAt = new Date().toISOString();
    try {
      writeJSON(projectKey(project.meta.id), project);
      const existing = library.find(function (item) { return item.id === project.meta.id; });
      upsertLibraryEntry(project, existing);
      writeLibrary();
      if (onSaveState) onSaveState('saved', U.nowTime());
      savedHandlers.forEach(function (fn) {
        try { fn(project); } catch (error) { console.error(error); }
      });
    } catch (error) {
      if (onSaveState) onSaveState('error', null);
    }
  }

  function saveSoon() {
    if (onSaveState) onSaveState('saving', null);
    persistSoon();
  }

  function pushHistory() {
    if (!project) return;
    const snapshot = JSON.stringify(project);
    if (history.length && history[history.length - 1] === snapshot) {
      future = [];
      return;
    }
    history.push(snapshot);
    if (history.length > HISTORY_LIMIT) history.shift();
    future = [];
    if (onHistoryChange) onHistoryChange();
  }

  function undo() {
    if (!history.length) return false;
    future.push(JSON.stringify(project));
    project = normalizeProject(JSON.parse(history.pop()));
    save();
    emit();
    if (onHistoryChange) onHistoryChange();
    return true;
  }

  function redo() {
    if (!future.length) return false;
    history.push(JSON.stringify(project));
    project = normalizeProject(JSON.parse(future.pop()));
    save();
    emit();
    if (onHistoryChange) onHistoryChange();
    return true;
  }

  function canUndo() { return history.length > 0; }
  function canRedo() { return future.length > 0; }

  function emit() {
    listeners.forEach(function (fn) {
      try { fn(project); } catch (error) { console.error(error); }
    });
    libraryListeners.forEach(function (fn) {
      try { fn(list()); } catch (error) { console.error(error); }
    });
  }

  function subscribe(fn) { listeners.push(fn); }
  function subscribeLibrary(fn) { libraryListeners.push(fn); }

  function adopt(raw, id, options) {
    project = normalizeProject(U.deepClone(raw));
    project.meta.id = id || project.meta.id || U.uid('project');
    currentId = project.meta.id;
    if (options && options.createdAt) project.meta.createdAt = options.createdAt;
    if (options && options.demo) project.meta.demo = true;
    history = [];
    future = [];
    save();
    emit();
    return project;
  }

  function load(raw, options) {
    const normalized = normalizeProject(U.deepClone(raw));
    let id = (options && options.id) || normalized.meta.id;
    const existing = library.find(function (item) { return item.id === id; });
    if (!existing && !(options && options.reuseId)) id = U.uid('project');
    return adopt(normalized, id, options);
  }

  function openProject(id) {
    if (!id) return null;
    if (id === currentId && project) {
      emit();
      return project;
    }
    const raw = readJSON(projectKey(id), null);
    if (!raw) {
      U.toast(I18n.t('toast.noProject'), 'error');
      return null;
    }
    try {
      const normalized = normalizeProject(raw);
      normalized.meta.id = id;
      return adopt(normalized, id);
    } catch (error) {
      U.toast(error.message, 'error');
      return null;
    }
  }

  function createProject(options) {
    const opts = options || {};
    const language = opts.language || I18n.language();
    const raw = opts.template === 'demo' ? Sample.demo(language) : Sample.blank(language);
    raw.meta.name = String(opts.name || I18n.t('create.defaultName'));
    raw.meta.createdAt = new Date().toISOString();
    raw.meta.demo = opts.template === 'demo';
    raw.meta.id = U.uid('project');
    return load(raw, { id: raw.meta.id, reuseId: true, demo: raw.meta.demo });
  }

  function importProject(raw, name) {
    const normalized = normalizeProject(U.deepClone(raw));
    if (name) normalized.meta.name = name;
    normalized.meta.id = U.uid('project');
    normalized.meta.demo = false;
    normalized.meta.createdAt = normalized.meta.createdAt || new Date().toISOString();
    normalized.meta.github = { gistId: '', url: '', updatedAt: '' };
    return load(normalized, { id: normalized.meta.id, reuseId: true });
  }

  function duplicateProject(id) {
    const source = id === currentId && project ? project : readJSON(projectKey(id), null);
    if (!source) return null;
    const copy = normalizeProject(U.deepClone(source));
    copy.meta.id = U.uid('project');
    copy.meta.name = source.meta.name + ' ' + I18n.t('graph.copySuffix');
    copy.meta.createdAt = new Date().toISOString();
    copy.meta.updatedAt = copy.meta.createdAt;
    copy.meta.demo = false;
    copy.meta.github = { gistId: '', url: '', updatedAt: '' };
    try {
      writeJSON(projectKey(copy.meta.id), copy);
      library.push(entryFromProject(copy));
      library.sort(function (a, b) {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
      writeLibrary();
      emitLibrary();
      return copy.meta.id;
    } catch (error) {
      return null;
    }
  }

  function deleteProject(id) {
    const target = library.find(function (item) { return item.id === id; });
    if (!target) return false;
    const wasCurrent = currentId === id;
    removeLibraryEntry(id);
    if (!library.length) {
      seedLibrary();
      emit();
      return true;
    }
    if (wasCurrent) {
      const next = library[0];
      const raw = readJSON(projectKey(next.id), null);
      if (raw) {
        try {
          adopt(raw, next.id);
        } catch (error) {
          project = null;
          emitLibrary();
        }
      }
    } else {
      emitLibrary();
    }
    return true;
  }

  function list() {
    return library.map(function (item) { return Object.assign({}, item); });
  }

  function getProjectData(id) {
    if (id === currentId && project) return U.deepClone(project);
    const raw = readJSON(projectKey(id), null);
    return raw ? U.deepClone(raw) : null;
  }

  function exportAll() {
    const projects = library.map(function (item) {
      const data = readJSON(projectKey(item.id), null);
      return data ? { id: item.id, name: item.name, project: data } : null;
    }).filter(Boolean);
    return {
      app: 'plotweave-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      projects: projects
    };
  }

  function importAll(backup) {
    if (!backup || !Array.isArray(backup.projects)) throw new Error(I18n.t('error.notProject'));
    let count = 0;
    backup.projects.forEach(function (item) {
      if (!item || !item.project) return;
      try {
        const normalized = normalizeProject(item.project);
        normalized.meta.id = U.uid('project');
        normalized.meta.demo = false;
        normalized.meta.github = { gistId: '', url: '', updatedAt: '' };
        writeJSON(projectKey(normalized.meta.id), normalized);
        library.push(entryFromProject(normalized));
        count += 1;
      } catch (error) { /* skip invalid */ }
    });
    library.sort(function (a, b) {
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    writeLibrary();
    emitLibrary();
    return count;
  }

  function updateGithub(github) {
    if (!project) return;
    project.meta.github = {
      gistId: String(github && github.gistId || ''),
      url: String(github && github.url || ''),
      updatedAt: String(github && github.updatedAt || new Date().toISOString())
    };
    saveSoon();
  }

  function resetLocal() {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && (key.indexOf('plotweave.') === 0 || key === LEGACY_KEY || key.indexOf('ludica.') === 0)) keys.push(key);
      }
      keys.forEach(function (key) { localStorage.removeItem(key); });
    } catch (error) { /* ignore */ }
    library = [];
    project = null;
    currentId = null;
    history = [];
    future = [];
    seedLibrary();
    emit();
  }

  function emitLibrary() {
    libraryListeners.forEach(function (fn) {
      try { fn(list()); } catch (error) { console.error(error); }
    });
  }

  window.Store = {
    init: init,
    current: current,
    currentId: currentProjectId,
    save: save,
    saveSoon: saveSoon,
    flush: function () { persistSoon.flush(); save(); },
    pushHistory: pushHistory,
    undo: undo,
    redo: redo,
    canUndo: canUndo,
    canRedo: canRedo,
    subscribe: subscribe,
    subscribeLibrary: subscribeLibrary,
    replace: function (raw, options) { return adopt(raw, (options && options.id) || (project && project.meta.id), options); },
    load: load,
    openProject: openProject,
    createProject: createProject,
    importProject: importProject,
    duplicateProject: duplicateProject,
    deleteProject: deleteProject,
    getProjectData: getProjectData,
    list: list,
    exportAll: exportAll,
    importAll: importAll,
    updateGithub: updateGithub,
    resetLocal: resetLocal,
    normalizeProject: normalizeProject,
    entryTypes: ENTRY_TYPES,
    nodeTypes: NODE_TYPES,
    version: APP_VERSION,
    setSaveHandler: function (fn) { onSaveState = fn; },
    setHistoryHandler: function (fn) { onHistoryChange = fn; },
    setSavedHandler: function (fn) { savedHandlers.push(fn); }
  };
})();
