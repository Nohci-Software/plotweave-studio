/* Plotweave Studio — node graph editor */
(function () {
  'use strict';

  const TYPE_META = {
    start: { label: 'node.start', icon: '◆', color: '#34d399', group: 'node.group.service', hint: 'node.start.hint' },
    scene: { label: 'node.scene', icon: '▤', color: '#8b5cf6', group: 'node.group.narrative', hint: 'node.scene.hint' },
    choice: { label: 'node.choice', icon: '⑂', color: '#f59e0b', group: 'node.group.narrative', hint: 'node.choice.hint' },
    event: { label: 'node.event', icon: '✦', color: '#22d3ee', group: 'node.group.narrative', hint: 'node.event.hint' },
    condition: { label: 'node.condition', icon: '?', color: '#38bdf8', group: 'node.group.logic', hint: 'node.condition.hint' },
    action: { label: 'node.action', icon: '⚙', color: '#fb7185', group: 'node.group.logic', hint: 'node.action.hint' },
    end: { label: 'node.end', icon: '■', color: '#94a3b8', group: 'node.group.service', hint: 'node.end.hint' },
    note: { label: 'node.note', icon: '✎', color: '#eab308', group: 'node.group.service', hint: 'node.note.hint' }
  };

  const TYPES = {};
  Object.keys(TYPE_META).forEach(function (type) {
    Object.defineProperty(TYPES, type, {
      enumerable: true,
      get: function () {
        const meta = TYPE_META[type];
        return {
          label: I18n.t(meta.label),
          icon: meta.icon,
          color: meta.color,
          group: I18n.t(meta.group),
          hint: I18n.t(meta.hint)
        };
      }
    });
  });

  function groupOrder() {
    return ['node.group.narrative', 'node.group.logic', 'node.group.service'].map(function (key) {
      return I18n.t(key);
    });
  }

  const SVG = {
    trash: '<svg viewBox="0 0 20 20"><path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6M8.5 9v5M11.5 9v5"/></svg>',
    duplicate: '<svg viewBox="0 0 20 20"><rect x="7" y="7" width="9" height="9" rx="2"/><path d="M13 4H5a1 1 0 0 0-1 1v8"/></svg>',
    play: '<svg viewBox="0 0 20 20"><path d="M6.5 4.5 15 10l-8.5 5.5z"/></svg>',
    plus: '<svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg>',
    close: '<svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15"/></svg>',
    arrow: '<svg viewBox="0 0 20 20"><path d="M4 10h11M11 5l5 5-5 5"/></svg>'
  };

  let initialized = false;
  let els = {};
  let selection = null;
  let viewport = { x: 60, y: 60, zoom: 1 };
  let geo = {};
  let nodeEls = {};
  let drag = null;
  let pan = null;
  let connecting = null;
  let contextMenuOpen = false;

  const saveViewportSoon = U.debounce(function () { Store.saveSoon(); }, 350);

  /* ============================ helpers ============================ */

  function currentGraph() { return Store.current().graph; }

  function findNode(id) {
    return currentGraph().nodes.find(function (node) { return node.id === id; }) || null;
  }

  function findEdge(id) {
    return currentGraph().edges.find(function (edge) { return edge.id === id; }) || null;
  }

  function portsFor(node) {
    switch (node.type) {
      case 'start':
        return { inputs: [], outputs: [{ id: 'start', label: I18n.t('node.start') }] };
      case 'scene':
      case 'event':
      case 'action':
        return { inputs: ['in'], outputs: [{ id: 'next', label: I18n.t('graph.next') }] };
      case 'condition':
        return {
          inputs: ['in'],
          outputs: [
            { id: 'true', label: node.data.trueLabel || I18n.t('common.yes') },
            { id: 'false', label: node.data.falseLabel || I18n.t('common.no') }
          ]
        };
      case 'choice':
        return {
          inputs: ['in'],
          outputs: (node.data.options || []).map(function (option) {
            return { id: option.id, label: option.label || I18n.t('graph.untitledOption') };
          })
        };
      case 'end':
        return { inputs: ['in'], outputs: [] };
      case 'note':
        return { inputs: [], outputs: [] };
      default:
        return { inputs: [], outputs: [] };
    }
  }

  function isSelected(kind, id) {
    return Boolean(selection && selection.kind === kind && selection.id === id);
  }

  function setStatus(message) {
    if (window.App && App.setStatus) App.setStatus(message);
  }

  function notifyCounts() {
    if (window.App && App.updateCounts) App.updateCounts();
  }

  function wordCount(text) {
    const value = String(text || '').trim();
    if (!value) return 0;
    return value.split(/\s+/).length;
  }

  function plural(count, one, few, many) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  }

  function defaultData(type) {
    switch (type) {
      case 'choice':
        return {
          prompt: I18n.t('node.defaultPrompt'),
          options: [{ id: U.uid('opt'), label: I18n.t('node.option', { n: 1 }), condition: '' }]
        };
      case 'condition':
        return { expression: '', trueLabel: I18n.t('common.yes'), falseLabel: I18n.t('common.no') };
      case 'action':
        return { note: '', assignments: [] };
      case 'end':
        return { outcome: '' };
      case 'note':
        return { text: '' };
      default:
        return { text: '' };
    }
  }

  function defaultTitle(type) {
    const titles = {
      start: 'node.start.title',
      scene: 'node.scene.title',
      choice: 'node.choice.title',
      event: 'node.event.title',
      condition: 'node.condition.title',
      action: 'node.action.title',
      end: 'node.end.title',
      note: 'node.note.title'
    };
    return I18n.t(titles[type] || 'node.untitled');
  }

  /* ============================ rendering ============================ */

  function nodeBody(node) {
    const data = node.data || {};
    switch (node.type) {
      case 'scene':
      case 'event':
      case 'start':
        if (!String(data.text || '').trim()) {
          return '<span class="node-muted">' + U.esc(node.type === 'start' ? I18n.t('node.emptyStart') : I18n.t('node.emptyText')) + '</span>';
        }
        return U.esc(U.truncate(data.text, 160));
      case 'choice': {
        const options = data.options || [];
        let html = '';
        if (data.prompt) html += '<div class="node-prompt">' + U.esc(U.truncate(data.prompt, 110)) + '</div>';
        html += '<div class="node-muted">' + U.esc(I18n.plural(options.length, 'option')) + '</div>';
        return html;
      }
      case 'condition':
        return data.expression
          ? '<code class="node-expr">' + U.esc(U.truncate(data.expression, 90)) + '</code>'
          : '<span class="node-muted">' + U.esc(I18n.t('node.noCondition')) + '</span>';
      case 'action': {
        const assignments = data.assignments || [];
        if (!assignments.length) return '<span class="node-muted">' + U.esc(I18n.t('node.noChanges')) + '</span>';
        return assignments.slice(0, 3).map(function (assignment) {
          return '<div class="node-assign"><code>' + U.esc(assignment.variable || '?') + ' ' + U.esc(assignment.op) + ' ' + U.esc(assignment.value) + '</code></div>';
        }).join('') + (assignments.length > 3 ? '<div class="node-muted">+' + (assignments.length - 3) + '</div>' : '');
      }
      case 'end':
        return data.outcome
          ? U.esc(U.truncate(data.outcome, 140))
          : '<span class="node-muted">' + U.esc(I18n.t('node.describeEnd')) + '</span>';
      case 'note':
        return '<div class="node-note-text">' + (data.text ? U.esc(data.text) : '<span class="node-muted">' + U.esc(I18n.t('node.notePlaceholder')) + '</span>') + '</div>';
      default:
        return '';
    }
  }

  function nodeMarkup(node) {
    const type = TYPES[node.type] || TYPES.scene;
    const ports = portsFor(node);
    const classes = ['node', 'node-' + node.type];
    if (isSelected('node', node.id)) classes.push('selected');

    let html = '<div class="' + classes.join(' ') + '" data-id="' + U.esc(node.id) + '" style="left:' + node.x + 'px;top:' + node.y + 'px;--node-color:' + type.color + '">';
    html += '<div class="node-head">';
    html += '<span class="node-icon">' + type.icon + '</span>';
    html += '<span class="node-title">' + U.esc(node.title || type.label) + '</span>';
    html += '<span class="node-type">' + type.label + '</span>';
    html += '</div>';
    html += '<div class="node-body">' + nodeBody(node) + '</div>';
    if (ports.inputs.length) {
      html += '<span class="port in" data-node="' + U.esc(node.id) + '" data-port="in" title="' + U.esc(I18n.t('graph.input')) + '"></span>';
    }
    if (ports.outputs.length) {
      html += '<div class="node-outs">';
      ports.outputs.forEach(function (port) {
        html += '<div class="out-row">';
        html += '<span class="out-label">' + U.esc(port.label) + '</span>';
        html += '<span class="port out" data-node="' + U.esc(node.id) + '" data-port="' + U.esc(port.id) + '" title="' + U.esc(I18n.t('graph.howToText')) + '"></span>';
        html += '</div>';
      });
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function measureNode(node) {
    const el = nodeEls[node.id];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const zoom = viewport.zoom || 1;
    if (!rect.width || !rect.height) {
      geo[node.id] = { w: 252, h: 120, ports: { in: { x: 0, y: 22 }, out: {} } };
      return;
    }
    const ports = { in: null, out: {} };
    el.querySelectorAll('.port').forEach(function (port) {
      const portRect = port.getBoundingClientRect();
      const position = {
        x: (portRect.left + portRect.width / 2 - rect.left) / zoom,
        y: (portRect.top + portRect.height / 2 - rect.top) / zoom
      };
      if (port.classList.contains('in')) ports.in = position;
      else ports.out[port.dataset.port] = position;
    });
    geo[node.id] = { w: rect.width / zoom, h: rect.height / zoom, ports: ports };
  }

  function measureAll() {
    geo = {};
    nodeEls = {};
    const layer = els.nodeLayer;
    currentGraph().nodes.forEach(function (node) {
      nodeEls[node.id] = layer.querySelector('.node[data-id="' + cssEscape(node.id) + '"]');
    });
    currentGraph().nodes.forEach(measureNode);
  }

  function cssEscape(value) {
    if (window.CSS && CSS.escape) return CSS.escape(value);
    return String(value).replace(/["\\]/g, '\\$&');
  }

  function render() {
    if (!initialized) return;
    const graph = currentGraph();
    viewport = graph.viewport;
    viewport.zoom = U.clamp(viewport.zoom || 1, 0.2, 2.5);

    if (selection && selection.kind === 'node' && !findNode(selection.id)) selection = null;
    if (selection && selection.kind === 'edge' && !findEdge(selection.id)) selection = null;

    els.nodeLayer.innerHTML = graph.nodes.map(nodeMarkup).join('');
    measureAll();
    applyViewport(false);
    updateStats();
    renderInspector();
    updateEmptyState();
    els.stage.classList.toggle('has-selection', Boolean(selection));
  }

  function updateEmptyState() {
    const isEmpty = currentGraph().nodes.length === 0;
    els.empty.classList.toggle('hidden', !isEmpty);
    els.nodeLayer.classList.toggle('hidden', isEmpty);
  }

  function updateStats() {
    const graph = currentGraph();
    const nodes = graph.nodes.length;
    const edges = graph.edges.length;
    const summary = I18n.plural(nodes, 'node') + ' · ' + I18n.plural(edges, 'edge');
    els.graphStats.innerHTML = '<div class="stat-line"><strong>' + nodes + '</strong> ' + U.esc(I18n.unit(nodes, 'unit.node')) + '</div>' +
      '<div class="stat-line"><strong>' + edges + '</strong> ' + U.esc(I18n.unit(edges, 'unit.edge')) + '</div>' +
      '<div class="stat-hint">' + U.esc(I18n.t('graph.autosave')) + '</div>';
    els.graphCount.textContent = summary;
  }

  function applyViewport(persist) {
    const zoom = viewport.zoom;
    els.world.style.transform = 'translate(' + viewport.x + 'px,' + viewport.y + 'px) scale(' + zoom + ')';
    els.stage.style.backgroundSize = (24 * zoom) + 'px ' + (24 * zoom) + 'px';
    els.stage.style.backgroundPosition = viewport.x + 'px ' + viewport.y + 'px';
    els.zoomLabel.textContent = Math.round(zoom * 100) + '%';
    drawEdges();
    if (persist) saveViewportSoon();
  }

  function portPosition(nodeId, portId, direction) {
    const node = findNode(nodeId);
    const geometry = geo[nodeId];
    if (!node || !geometry) return null;
    if (direction === 'in') {
      const input = geometry.ports.in;
      if (!input) return null;
      return { x: viewport.x + (node.x + input.x) * viewport.zoom, y: viewport.y + (node.y + input.y) * viewport.zoom };
    }
    const output = geometry.ports.out[portId];
    if (!output) return null;
    return { x: viewport.x + (node.x + output.x) * viewport.zoom, y: viewport.y + (node.y + output.y) * viewport.zoom };
  }

  function bezier(a, b) {
    const dx = Math.max(46, Math.abs(b.x - a.x) * 0.42);
    return 'M ' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) +
      ' C ' + (a.x + dx).toFixed(1) + ' ' + a.y.toFixed(1) + ', ' +
      (b.x - dx).toFixed(1) + ' ' + b.y.toFixed(1) + ', ' +
      b.x.toFixed(1) + ' ' + b.y.toFixed(1);
  }

  function drawEdges() {
    if (!els.edgeLayer) return;
    const graph = currentGraph();
    const lines = [];
    const hits = [];

    graph.edges.forEach(function (edge) {
      const from = portPosition(edge.from, edge.fromPort, 'out');
      const to = portPosition(edge.to, 'in', 'in');
      if (!from || !to) return;
      const d = bezier(from, to);
      const selected = isSelected('edge', edge.id);
      lines.push('<path class="edge' + (selected ? ' selected' : '') + '" data-edge="' + U.esc(edge.id) + '" d="' + d + '"></path>');
      hits.push('<path class="edge-hit" data-edge="' + U.esc(edge.id) + '" d="' + d + '"></path>');
    });

    let html = lines.join('') + hits.join('');
    if (connecting && connecting.last) {
      html += '<path class="edge-temp" d="' + bezier(connecting.start, connecting.last) + '"></path>';
    }
    els.edgeLayer.innerHTML = html;
  }

  /* ============================ inspector ============================ */

  function renderInspector() {
    if (!selection) {
      els.inspector.innerHTML = emptyInspector();
      bindInspectorFields();
      return;
    }
    if (selection.kind === 'edge') {
      const edge = findEdge(selection.id);
      if (!edge) {
        selection = null;
        els.inspector.innerHTML = emptyInspector();
        bindInspectorFields();
        return;
      }
      els.inspector.innerHTML = edgeInspector(edge);
      bindInspectorFields();
      return;
    }
    const node = findNode(selection.id);
    if (!node) {
      selection = null;
      els.inspector.innerHTML = emptyInspector();
      bindInspectorFields();
      return;
    }
    els.inspector.innerHTML = nodeInspector(node);
    bindInspectorFields();
  }

  function emptyInspector() {
    const project = Store.current();
    return '<div class="inspector-empty">' +
      '<div class="inspector-empty-icon">◇</div>' +
      '<h3>' + U.esc(I18n.t('graph.inspector')) + '</h3>' +
      '<p>' + U.esc(I18n.t('graph.inspectorHint')) + '</p>' +
      '<div class="mini-stats">' +
      '<div><strong>' + project.graph.nodes.length + '</strong><span>' + U.esc(I18n.unit(project.graph.nodes.length, 'unit.node')) + '</span></div>' +
      '<div><strong>' + project.graph.edges.length + '</strong><span>' + U.esc(I18n.unit(project.graph.edges.length, 'unit.edge')) + '</span></div>' +
      '<div><strong>' + project.variables.length + '</strong><span>' + U.esc(I18n.unit(project.variables.length, 'unit.var')) + '</span></div>' +
      '</div>' +
      '<div class="shortcut-card">' +
      '<div class="shortcut-row"><span>' + U.esc(I18n.t('graph.pan')) + '</span><kbd>drag</kbd></div>' +
      '<div class="shortcut-row"><span>' + U.esc(I18n.t('graph.zoom')) + '</span><kbd>wheel</kbd></div>' +
      '<div class="shortcut-row"><span>' + U.esc(I18n.t('graph.fitShort')) + '</span><kbd>F</kbd></div>' +
      '<div class="shortcut-row"><span>' + U.esc(I18n.t('graph.deleteShort')) + '</span><kbd>Del</kbd></div>' +
      '<div class="shortcut-row"><span>' + U.esc(I18n.t('graph.undoShort')) + '</span><kbd>Ctrl Z</kbd></div>' +
      '</div>' +
      '</div>';
  }

  function iconButton(action, title, icon, extraClass) {
    return '<button class="icon-btn tiny ' + (extraClass || '') + '" data-action="' + action + '" title="' + U.esc(title) + '" aria-label="' + U.esc(title) + '">' + icon + '</button>';
  }

  function fieldHtml(label, control, hint) {
    return '<label class="field"><span class="field-label">' + label + '</span>' + control +
      (hint ? '<span class="field-hint">' + hint + '</span>' : '') + '</label>';
  }

  function textarea(field, value, placeholder, rows, extraClass) {
    return '<textarea class="input ' + (extraClass || '') + '" rows="' + (rows || 4) + '" data-field="' + field + '" placeholder="' + U.esc(placeholder || '') + '">' + U.esc(value || '') + '</textarea>';
  }

  function variableOptions(selectedName) {
    const variables = Store.current().variables;
    if (!variables.length) return '<option value="">' + U.esc(I18n.t('graph.noVariables')) + '</option>';
    return variables.map(function (variable) {
      return U.option(variable.name, variable.name + ' · ' + I18n.varType(variable.type), variable.name === selectedName);
    }).join('');
  }

  function nodeInspector(node) {
    const type = TYPES[node.type];
    const ports = portsFor(node);
    const options = node.data.options || [];
    const assignments = node.data.assignments || [];
    const edgesOut = currentGraph().edges.filter(function (edge) { return edge.from === node.id; });

    let html = '<div class="inspector-head">' +
      '<div class="inspector-type"><span class="type-chip" style="--c:' + type.color + '">' + type.icon + '</span><span>' + U.esc(type.label) + '</span></div>' +
      '<div class="inspector-head-actions">' +
      iconButton('duplicate-node', I18n.t('graph.duplicateNode'), SVG.duplicate) +
      iconButton('delete-node', I18n.t('graph.deleteNode'), SVG.trash, 'danger') +
      '</div></div>';

    html += fieldHtml(U.esc(I18n.t('graph.nodeTitle')), '<input class="input" type="text" data-field="title" value="' + U.esc(node.title) + '">');

    if (node.type === 'scene' || node.type === 'event' || node.type === 'start') {
      const labels = {
        scene: ['graph.text', 'graph.textHint'],
        event: ['graph.eventLabel', 'graph.eventHint'],
        start: ['graph.startLabel', 'graph.startHint']
      };
      const info = labels[node.type];
      html += fieldHtml(U.esc(I18n.t(info[0])), textarea('text', node.data.text, I18n.t(info[1]), 7), U.esc(I18n.t('graph.paragraphsHint')));
    }

    if (node.type === 'choice') {
      html += fieldHtml(U.esc(I18n.t('graph.question')), textarea('prompt', node.data.prompt, I18n.t('graph.questionPlaceholder'), 3));
      html += '<div class="section"><div class="section-title">' + U.esc(I18n.t('graph.options')) + ' <span class="pill">' + options.length + '</span></div>';
      if (!options.length) {
        html += '<div class="empty-line">' + U.esc(I18n.t('graph.noOptions')) + '</div>';
      }
      options.forEach(function (option, index) {
        const edge = edgesOut.find(function (item) { return item.fromPort === option.id; });
        const target = edge ? findNode(edge.to) : null;
        html += '<div class="option-edit" data-opt="' + U.esc(option.id) + '">' +
          '<div class="option-edit-top">' +
          '<span class="option-index">' + (index + 1) + '</span>' +
          '<input class="input compact" type="text" data-opt-field="label" value="' + U.esc(option.label) + '" placeholder="' + U.esc(I18n.t('graph.optionText')) + '">' +
          '<button class="icon-btn tiny danger" data-remove-option="' + U.esc(option.id) + '" title="' + U.esc(I18n.t('graph.removeOption')) + '">' + SVG.close + '</button>' +
          '</div>' +
          '<input class="input compact mono" type="text" data-opt-field="condition" value="' + U.esc(option.condition) + '" placeholder="' + U.esc(I18n.t('graph.optionCondition')) + '">' +
          '<div class="option-conn">' + (target ? '<span class="conn-arrow">→</span> ' + U.esc(target.title) : '<span class="muted">' + U.esc(I18n.t('graph.noLink')) + '</span>') + '</div>' +
          '</div>';
      });
      html += '<button class="btn small ghost add-btn" data-add-option="1">' + SVG.plus + ' ' + U.esc(I18n.t('graph.addOption')) + '</button>';
      html += '</div>';
      html += '<div class="field-hint variables-hint">' + U.esc(I18n.t('graph.availableVars')) + ' ' + (Store.current().variables.length
        ? Store.current().variables.map(function (variable) { return '<code>' + U.esc(variable.name) + '</code>'; }).join(' ')
        : '<span class="muted">' + U.esc(I18n.t('graph.addVarsDb')) + '</span>') + '</div>';
    }

    if (node.type === 'condition') {
      html += fieldHtml(U.esc(I18n.t('graph.condition')), textarea('expression', node.data.expression, 'gold >= 5 && !hasAmulet', 2, 'mono'), U.esc(I18n.t('graph.conditionHint')));
      html += '<div class="expr-feedback" data-expr-feedback></div>';
      html += '<div class="field-grid">' +
        fieldHtml(U.esc(I18n.t('graph.trueLabel')), '<input class="input" type="text" data-field="trueLabel" value="' + U.esc(node.data.trueLabel) + '">') +
        fieldHtml(U.esc(I18n.t('graph.falseLabel')), '<input class="input" type="text" data-field="falseLabel" value="' + U.esc(node.data.falseLabel) + '">') +
        '</div>';
      html += '<div class="field-hint variables-hint">' + U.esc(I18n.t('graph.variables')) + ' ' + (Store.current().variables.length
        ? Store.current().variables.map(function (variable) { return '<code>' + U.esc(variable.name) + '</code>'; }).join(' ')
        : '<span class="muted">' + U.esc(I18n.t('graph.noVars')) + '</span>') + '</div>';
    }

    if (node.type === 'action') {
      html += fieldHtml(U.esc(I18n.t('graph.comment')), textarea('note', node.data.note, I18n.t('graph.commentPlaceholder'), 2));
      html += '<div class="section"><div class="section-title">' + U.esc(I18n.t('graph.changes')) + ' <span class="pill">' + assignments.length + '</span></div>';
      if (!assignments.length) {
        html += '<div class="empty-line">' + U.esc(I18n.t('graph.noChanges')) + '</div>';
      }
      assignments.forEach(function (assignment, index) {
        html += '<div class="assign-row">' +
          '<select class="input compact" data-assign-field="variable" data-index="' + index + '">' + variableOptions(assignment.variable) + '</select>' +
          '<select class="input compact op-select" data-assign-field="op" data-index="' + index + '">' +
          U.option('=', '=') + U.option('+=', '+=') + U.option('-=', '-=') +
          '</select>' +
          '<input class="input compact mono" type="text" data-assign-field="value" data-index="' + index + '" value="' + U.esc(assignment.value) + '" placeholder="0">' +
          '<button class="icon-btn tiny danger" data-remove-assign="' + index + '" title="' + U.esc(I18n.t('common.delete')) + '">' + SVG.close + '</button>' +
          '</div>';
      });
      html += '<button class="btn small ghost add-btn" data-add-assign="1">' + SVG.plus + ' ' + U.esc(I18n.t('graph.addChange')) + '</button>';
      html += '</div>';
      if (Store.current().variables.length) {
        html += '<datalist id="variable-list">' + Store.current().variables.map(function (variable) {
          return '<option value="' + U.esc(variable.name) + '">' + U.esc(I18n.varType(variable.type)) + '</option>';
        }).join('') + '</datalist>';
      }
    }

    if (node.type === 'end') {
      html += fieldHtml(U.esc(I18n.t('graph.endText')), textarea('outcome', node.data.outcome, I18n.t('node.endQuestion'), 7), U.esc(I18n.t('graph.endHint')));
    }

    if (node.type === 'note') {
      html += fieldHtml(U.esc(I18n.t('graph.noteText')), textarea('text', node.data.text, I18n.t('node.notePlaceholder'), 7), U.esc(I18n.t('graph.noteHint')));
    }

    html += connectionsHtml(node, ports);

    if (node.type !== 'note') {
      html += '<div class="inspector-foot"><button class="btn primary wide" data-action="play-node">' + SVG.play + ' ' + U.esc(I18n.t('graph.playFrom')) + '</button></div>';
    }
    html += '<div class="node-id">ID: ' + U.esc(node.id) + '</div>';

    return html;
  }

  function connectionsHtml(node, ports) {
    const graph = currentGraph();
    const outs = graph.edges.filter(function (edge) { return edge.from === node.id; });
    const ins = graph.edges.filter(function (edge) { return edge.to === node.id; });
    let html = '<div class="section connections"><div class="section-title">' + U.esc(I18n.t('graph.connections')) + '</div>';

    html += '<div class="conn-label">' + U.esc(I18n.t('graph.outgoing')) + '</div>';
    if (!outs.length) {
      html += '<div class="empty-line">' + U.esc(node.type === 'note' ? I18n.t('graph.noteNoLinks') : I18n.t('graph.noOutgoing')) + '</div>';
    }
    outs.forEach(function (edge) {
      const port = ports.outputs.find(function (item) { return item.id === edge.fromPort; });
      const target = findNode(edge.to);
      html += '<button class="conn-row" data-goto="' + U.esc(edge.to) + '">' +
        '<span class="conn-port">' + U.esc(port ? port.label : edge.fromPort) + '</span>' +
        '<span class="conn-arrow">→</span>' +
        '<span class="conn-target">' + U.esc(target ? target.title : I18n.t('graph.deletedNode')) + '</span>' +
        '</button>';
    });

    html += '<div class="conn-label">' + U.esc(I18n.t('graph.incoming')) + '</div>';
    if (!ins.length) {
      html += '<div class="empty-line">' + U.esc(node.type === 'start' ? I18n.t('graph.startNoIncoming') : I18n.t('graph.noIncoming')) + '</div>';
    }
    ins.forEach(function (edge) {
      const source = findNode(edge.from);
      html += '<button class="conn-row" data-goto="' + U.esc(edge.from) + '">' +
        '<span class="conn-target">' + U.esc(source ? source.title : I18n.t('graph.deletedNode')) + '</span>' +
        '<span class="conn-arrow">→</span>' +
        '<span class="conn-port">' + U.esc(I18n.t('graph.input')) + '</span>' +
        '</button>';
    });

    html += '</div>';
    return html;
  }

  function edgeInspector(edge) {
    const source = findNode(edge.from);
    const target = findNode(edge.to);
    const sourceType = source ? TYPES[source.type] : TYPES.scene;
    const ports = source ? portsFor(source) : { outputs: [] };
    const port = ports.outputs.find(function (item) { return item.id === edge.fromPort; });
    return '<div class="inspector-head">' +
      '<div class="inspector-type"><span class="type-chip" style="--c:#8b5cf6">↳</span><span>' + U.esc(I18n.t('graph.link')) + '</span></div>' +
      '<div class="inspector-head-actions">' + iconButton('delete-edge', I18n.t('graph.deleteEdge'), SVG.trash, 'danger') + '</div>' +
      '</div>' +
      '<div class="edge-card">' +
      '<button class="edge-node" data-goto="' + U.esc(edge.from) + '"><span class="type-chip" style="--c:' + sourceType.color + '">' + sourceType.icon + '</span><span>' + U.esc(source ? source.title : '?') + '</span></button>' +
      '<div class="edge-link"><span class="conn-port">' + U.esc(port ? port.label : edge.fromPort) + '</span><span class="conn-arrow">→</span></div>' +
      '<button class="edge-node" data-goto="' + U.esc(edge.to) + '"><span class="type-chip" style="--c:#22d3ee">▣</span><span>' + U.esc(target ? target.title : '?') + '</span></button>' +
      '</div>' +
      '<div class="field-hint">' + U.esc(I18n.t('graph.linkHint')) + '</div>' +
      '<div class="node-id">ID: ' + U.esc(edge.id) + '</div>';
  }

  function bindInspectorFields() {
    const node = selection && selection.kind === 'node' ? findNode(selection.id) : null;

    els.inspector.querySelectorAll('[data-field]').forEach(function (input) {
      input.addEventListener('focus', function () { Store.pushHistory(); });
      input.addEventListener('input', function () {
        if (!node) return;
        if (input.dataset.field === 'title') node.title = input.value;
        else node.data[input.dataset.field] = input.value;
        Store.saveSoon();
        syncNodeVisual(node.id);
        if (input.dataset.field === 'expression') updateExprFeedback();
        if (input.dataset.field === 'trueLabel' || input.dataset.field === 'falseLabel') {
          syncNodeVisual(node.id);
        }
      });
    });

    els.inspector.querySelectorAll('[data-opt-field]').forEach(function (input) {
      input.addEventListener('focus', function () { Store.pushHistory(); });
      input.addEventListener('input', function () {
        if (!node) return;
        const optionEl = input.closest('[data-opt]');
        if (!optionEl) return;
        const option = node.data.options.find(function (item) { return item.id === optionEl.dataset.opt; });
        if (!option) return;
        option[input.dataset.optField] = input.value;
        Store.saveSoon();
        syncNodeVisual(node.id);
      });
    });

    els.inspector.querySelectorAll('[data-assign-field]').forEach(function (input) {
      input.addEventListener('focus', function () { Store.pushHistory(); });
      const handler = function () {
        if (!node) return;
        const index = Number(input.dataset.index);
        const assignment = node.data.assignments[index];
        if (!assignment) return;
        assignment[input.dataset.assignField] = input.value;
        Store.saveSoon();
        syncNodeVisual(node.id);
      };
      input.addEventListener('input', handler);
      input.addEventListener('change', handler);
    });

    updateExprFeedback();
  }

  function updateExprFeedback() {
    const feedback = els.inspector.querySelector('[data-expr-feedback]');
    if (!feedback) return;
    const node = selection && selection.kind === 'node' ? findNode(selection.id) : null;
    if (!node) return;
    const source = String(node.data.expression || '').trim();
    if (!source) {
      feedback.className = 'expr-feedback';
      feedback.textContent = I18n.t('graph.exprEmpty');
      return;
    }
    try {
      Expr.tokenize(source);
    } catch (error) {
      feedback.className = 'expr-feedback error';
      feedback.textContent = I18n.t('graph.exprSyntax', { message: error.message });
      return;
    }
    const known = Store.current().variables.map(function (variable) { return variable.name; });
    const unknown = Expr.identifiers(source).filter(function (name) { return known.indexOf(name) === -1; });
    if (unknown.length) {
      feedback.className = 'expr-feedback warn';
      feedback.textContent = I18n.t('graph.exprUnknown', { names: unknown.join(', ') });
      return;
    }
    const vars = {};
    Store.current().variables.forEach(function (variable) {
      vars[variable.name] = Expr.coerceDefault(variable.type, variable.default);
    });
    const result = Expr.evaluate(source, vars);
    if (!result.ok) {
      feedback.className = 'expr-feedback error';
      feedback.textContent = result.error;
      return;
    }
    feedback.className = 'expr-feedback ok';
    feedback.textContent = I18n.t('graph.exprOk');
  }

  function syncNodeVisual(id) {
    const node = findNode(id);
    const oldEl = nodeEls[id];
    if (!node || !oldEl) return;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = nodeMarkup(node);
    const newEl = wrapper.firstElementChild;
    oldEl.replaceWith(newEl);
    nodeEls[id] = newEl;
    measureNode(node);
    drawEdges();
    applySelectionClasses();
    updateStats();
  }

  function applySelectionClasses() {
    Object.keys(nodeEls).forEach(function (id) {
      if (nodeEls[id]) nodeEls[id].classList.toggle('selected', isSelected('node', id));
    });
    els.edgeLayer.querySelectorAll('.edge').forEach(function (path) {
      path.classList.toggle('selected', isSelected('edge', path.dataset.edge));
    });
  }

  /* ============================ selection & actions ============================ */

  function select(next) {
    selection = next;
    applySelectionClasses();
    renderInspector();
    els.stage.classList.toggle('has-selection', Boolean(selection));
  }

  function selectNode(id) {
    if (!findNode(id)) return;
    select({ kind: 'node', id: id });
  }

  function deleteNode(id) {
    const node = findNode(id);
    if (!node) return;
    Store.pushHistory();
    const graph = currentGraph();
    graph.nodes = graph.nodes.filter(function (item) { return item.id !== id; });
    graph.edges = graph.edges.filter(function (edge) { return edge.from !== id && edge.to !== id; });
    if (isSelected('node', id)) selection = null;
    Store.saveSoon();
    render();
    notifyCounts();
    U.toast(I18n.t('graph.deletedNodeToast', { name: U.truncate(node.title, 32) }));
  }

  function deleteEdge(id) {
    if (!findEdge(id)) return;
    Store.pushHistory();
    const graph = currentGraph();
    graph.edges = graph.edges.filter(function (edge) { return edge.id !== id; });
    if (isSelected('edge', id)) selection = null;
    Store.saveSoon();
    render();
    notifyCounts();
  }

  function duplicateNode(id) {
    const node = findNode(id);
    if (!node) return;
    Store.pushHistory();
    const copy = U.deepClone(node);
    copy.id = U.uid('node');
    copy.title = node.title + ' ' + I18n.t('graph.copySuffix');
    copy.x = node.x + 44;
    copy.y = node.y + 44;
    if (copy.data.options) {
      copy.data.options.forEach(function (option) { option.id = U.uid('opt'); });
    }
    currentGraph().nodes.push(copy);
    Store.saveSoon();
    render();
    selectNode(copy.id);
    notifyCounts();
  }

  function deleteSelection() {
    if (!selection) return;
    if (selection.kind === 'node') deleteNode(selection.id);
    else deleteEdge(selection.id);
  }

  function createNode(type, x, y) {
    Store.pushHistory();
    const node = {
      id: U.uid('node'),
      type: type,
      title: defaultTitle(type),
      x: Math.round(x),
      y: Math.round(y),
      data: defaultData(type)
    };
    currentGraph().nodes.push(node);
    Store.saveSoon();
    render();
    selectNode(node.id);
    notifyCounts();
    const titleInput = els.inspector.querySelector('[data-field="title"]');
    if (titleInput) {
      titleInput.focus();
      titleInput.select();
    }
    return node;
  }

  function connect(fromId, fromPort, toId) {
    if (fromId === toId) return;
    const source = findNode(fromId);
    const target = findNode(toId);
    if (!source || !target || target.type === 'start' || target.type === 'note' || target.type === 'end') {
      if (target && target.type === 'start') U.toast(I18n.t('graph.startNoInput'));
      return;
    }
    const validPort = portsFor(source).outputs.some(function (port) { return port.id === fromPort; });
    if (!validPort) return;
    Store.pushHistory();
    const graph = currentGraph();
    graph.edges = graph.edges.filter(function (edge) { return !(edge.from === fromId && edge.fromPort === fromPort); });
    graph.edges.push({ id: U.uid('edge'), from: fromId, fromPort: fromPort, to: toId, toPort: 'in' });
    Store.saveSoon();
    drawEdges();
    updateStats();
    notifyCounts();
    renderInspector();
  }

  /* ============================ canvas interactions ============================ */

  function screenToWorld(clientX, clientY) {
    const rect = els.stage.getBoundingClientRect();
    return {
      x: (clientX - rect.left - viewport.x) / viewport.zoom,
      y: (clientY - rect.top - viewport.y) / viewport.zoom
    };
  }

  function onStagePointerDown(e) {
    if (e.button !== 0 && e.button !== 1) return;
    if (!e.target.closest) return;

    const edgeHit = e.target.closest('.edge-hit');
    if (edgeHit) {
      e.preventDefault();
      select({ kind: 'edge', id: edgeHit.dataset.edge });
      return;
    }

    const outPort = e.target.closest('.port.out');
    if (outPort) {
      e.preventDefault();
      e.stopPropagation();
      beginConnect(outPort);
      return;
    }

    if (e.target.closest('.port.in')) {
      e.stopPropagation();
      return;
    }

    const nodeEl = e.target.closest('.node');
    if (nodeEl) {
      e.stopPropagation();
      const node = findNode(nodeEl.dataset.id);
      if (!node) return;
      selectNode(node.id);
      beginNodeDrag(e, node, nodeEl);
      return;
    }

    if (e.target.closest('.stage-legend') || e.target.closest('.stage-empty')) return;
    beginPan(e);
  }

  function beginNodeDrag(e, node, el) {
    if (e.button !== 0) return;
    drag = {
      id: node.id,
      startX: node.x,
      startY: node.y,
      pointerX: e.clientX,
      pointerY: e.clientY,
      moved: false,
      pushed: false,
      el: el
    };
    el.classList.add('dragging');
    document.addEventListener('pointermove', onNodeDragMove);
    document.addEventListener('pointerup', onNodeDragUp);
    e.preventDefault();
  }

  function onNodeDragMove(e) {
    if (!drag) return;
    const node = findNode(drag.id);
    if (!node) return;
    const dx = (e.clientX - drag.pointerX) / viewport.zoom;
    const dy = (e.clientY - drag.pointerY) / viewport.zoom;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 2) {
      drag.moved = true;
      Store.pushHistory();
      drag.pushed = true;
    }
    if (!drag.moved) return;
    node.x = Math.round(drag.startX + dx);
    node.y = Math.round(drag.startY + dy);
    drag.el.style.left = node.x + 'px';
    drag.el.style.top = node.y + 'px';
    drawEdges();
  }

  function onNodeDragUp() {
    if (!drag) return;
    drag.el.classList.remove('dragging');
    if (drag.moved && drag.pushed) Store.saveSoon();
    drag = null;
    document.removeEventListener('pointermove', onNodeDragMove);
    document.removeEventListener('pointerup', onNodeDragUp);
  }

  function beginPan(e) {
    pan = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: viewport.x,
      startY: viewport.y,
      moved: false
    };
    els.stage.classList.add('panning');
    document.addEventListener('pointermove', onPanMove);
    document.addEventListener('pointerup', onPanUp);
    e.preventDefault();
  }

  function onPanMove(e) {
    if (!pan) return;
    const dx = e.clientX - pan.pointerX;
    const dy = e.clientY - pan.pointerY;
    if (!pan.moved && Math.abs(dx) + Math.abs(dy) > 3) pan.moved = true;
    if (!pan.moved) return;
    viewport.x = pan.startX + dx;
    viewport.y = pan.startY + dy;
    applyViewport(false);
  }

  function onPanUp() {
    els.stage.classList.remove('panning');
    if (pan && pan.moved) {
      Store.saveSoon();
    } else if (pan) {
      select(null);
    }
    pan = null;
    document.removeEventListener('pointermove', onPanMove);
    document.removeEventListener('pointerup', onPanUp);
  }

  function beginConnect(portEl) {
    const fromId = portEl.dataset.node;
    const fromPort = portEl.dataset.port;
    const startGeo = portPosition(fromId, fromPort, 'out');
    if (!startGeo) return;
    connecting = {
      fromId: fromId,
      fromPort: fromPort,
      start: startGeo,
      last: startGeo
    };
    document.addEventListener('pointermove', onConnectMove);
    document.addEventListener('pointerup', onConnectUp);
    drawEdges();
  }

  function onConnectMove(e) {
    if (!connecting) return;
    const rect = els.stage.getBoundingClientRect();
    connecting.last = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    drawEdges();
  }

  function onConnectUp(e) {
    if (!connecting) return;
    const targetEl = document.elementFromPoint(e.clientX, e.clientY);
    const nodeEl = targetEl && targetEl.closest ? targetEl.closest('.node') : null;
    if (nodeEl) {
      connect(connecting.fromId, connecting.fromPort, nodeEl.dataset.id);
    }
    connecting = null;
    drawEdges();
    document.removeEventListener('pointermove', onConnectMove);
    document.removeEventListener('pointerup', onConnectUp);
  }

  function zoomAt(factor, clientX, clientY) {
    const rect = els.stage.getBoundingClientRect();
    const anchorX = clientX == null ? rect.width / 2 : clientX - rect.left;
    const anchorY = clientY == null ? rect.height / 2 : clientY - rect.top;
    const oldZoom = viewport.zoom;
    const nextZoom = U.clamp(oldZoom * factor, 0.2, 2.5);
    if (nextZoom === oldZoom) return;
    viewport.x = anchorX - (anchorX - viewport.x) * (nextZoom / oldZoom);
    viewport.y = anchorY - (anchorY - viewport.y) * (nextZoom / oldZoom);
    viewport.zoom = nextZoom;
    applyViewport(true);
  }

  function fitView() {
    const nodes = currentGraph().nodes;
    if (!nodes.length) {
      viewport.x = 80;
      viewport.y = 60;
      viewport.zoom = 1;
      applyViewport(true);
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodes.forEach(function (node) {
      const size = geo[node.id] || { w: 252, h: 120 };
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + size.w);
      maxY = Math.max(maxY, node.y + size.h);
    });
    const rect = els.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const padding = 70;
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);
    const zoom = U.clamp(Math.min((rect.width - padding * 2) / width, (rect.height - padding * 2) / height), 0.2, 1.15);
    viewport.zoom = zoom;
    viewport.x = (rect.width - width * zoom) / 2 - minX * zoom;
    viewport.y = (rect.height - height * zoom) / 2 - minY * zoom;
    applyViewport(true);
  }

  function layoutGraph() {
    const graph = currentGraph();
    if (!graph.nodes.length) return;
    Store.pushHistory();

    const starts = graph.nodes.filter(function (node) { return node.type === 'start'; });
    const queue = starts.length ? starts.slice() : graph.nodes.slice(0, 1);
    const levels = {};
    queue.forEach(function (node) { levels[node.id] = 0; });
    let guard = 0;
    while (queue.length && guard < 2000) {
      guard += 1;
      const node = queue.shift();
      graph.edges.filter(function (edge) { return edge.from === node.id; }).forEach(function (edge) {
        const next = findNode(edge.to);
        if (!next || next.type === 'note') return;
        if (levels[next.id] == null) {
          levels[next.id] = (levels[node.id] || 0) + 1;
          queue.push(next);
        }
      });
    }

    const maxLevel = Object.keys(levels).reduce(function (max, id) { return Math.max(max, levels[id]); }, 0);
    const columns = {};
    graph.nodes.forEach(function (node) {
      let level = levels[node.id];
      if (level == null) level = maxLevel + 1;
      if (!columns[level]) columns[level] = [];
      columns[level].push(node);
    });

    Object.keys(columns).map(Number).sort(function (a, b) { return a - b; }).forEach(function (level) {
      const column = columns[level];
      column.sort(function (a, b) {
        if (a.y !== b.y) return a.y - b.y;
        return a.x - b.x;
      });
      let y = 80;
      column.forEach(function (node) {
        const size = geo[node.id] || { w: 252, h: 120 };
        node.x = 80 + level * 340;
        node.y = y;
        y += size.h + 42;
      });
    });

    Store.saveSoon();
    render();
    fitView();
    setStatus(I18n.t('graph.layoutDone'));
  }

  function updateViewportZoomLabel() {
    els.zoomLabel.textContent = Math.round(viewport.zoom * 100) + '%';
  }

  /* ============================ context menu ============================ */

  function closeContextMenu() {
    if (!contextMenuOpen) return;
    contextMenuOpen = false;
    document.getElementById('context-root').innerHTML = '';
    document.removeEventListener('pointerdown', onDocPointerDownClose, true);
    document.removeEventListener('keydown', onMenuKeyDown);
  }

  function onDocPointerDownClose(e) {
    const menu = document.querySelector('.context-menu');
    if (menu && !menu.contains(e.target)) closeContextMenu();
  }

  function onMenuKeyDown(e) {
    if (e.key === 'Escape') closeContextMenu();
  }

  function showContextMenu(x, y, items) {
    closeContextMenu();
    const root = document.getElementById('context-root');
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    items.forEach(function (item) {
      if (item.separator) {
        const sep = document.createElement('div');
        sep.className = 'menu-sep';
        menu.appendChild(sep);
        return;
      }
      const button = document.createElement('button');
      button.className = 'menu-item' + (item.danger ? ' danger' : '');
      button.innerHTML = (item.icon ? '<span class="menu-icon">' + item.icon + '</span>' : '<span class="menu-icon"></span>') +
        '<span>' + U.esc(item.label) + '</span>';
      button.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        event.stopPropagation();
        closeContextMenu();
        item.action();
      });
      menu.appendChild(button);
    });
    root.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    menu.style.left = Math.min(x, window.innerWidth - rect.width - 12) + 'px';
    menu.style.top = Math.min(y, window.innerHeight - rect.height - 12) + 'px';
    contextMenuOpen = true;
    document.addEventListener('pointerdown', onDocPointerDownClose, true);
    document.addEventListener('keydown', onMenuKeyDown);
  }

  function onContextMenu(e) {
    e.preventDefault();
    const edgeHit = e.target.closest('.edge-hit');
    if (edgeHit) {
      select({ kind: 'edge', id: edgeHit.dataset.edge });
      showContextMenu(e.clientX, e.clientY, [
        { label: I18n.t('graph.deleteEdge'), icon: SVG.trash, danger: true, action: function () { deleteEdge(edgeHit.dataset.edge); } }
      ]);
      return;
    }
    const nodeEl = e.target.closest('.node');
    if (nodeEl) {
      const node = findNode(nodeEl.dataset.id);
      if (!node) return;
      selectNode(node.id);
      const items = [];
      if (node.type !== 'note') {
        items.push({ label: I18n.t('graph.playFrom'), icon: SVG.play, action: function () { if (window.App) App.playFrom(node.id); } });
      }
      items.push({ label: I18n.t('common.duplicate'), icon: SVG.duplicate, action: function () { duplicateNode(node.id); } });
      items.push({ label: I18n.t('graph.deleteNode'), icon: SVG.trash, danger: true, action: function () { deleteNode(node.id); } });
      showContextMenu(e.clientX, e.clientY, items);
      return;
    }
    const world = screenToWorld(e.clientX, e.clientY);
    const items = Store.nodeTypes.filter(function (type) { return type !== 'note'; }).map(function (type) {
      const info = TYPES[type];
      return {
        label: info.label,
        icon: '<span style="color:' + info.color + '">' + info.icon + '</span>',
        action: function () { createNode(type, world.x - 126, world.y - 30); }
      };
    });
    items.push({ separator: true });
    items.push({
      label: I18n.t('node.note'),
      icon: '<span style="color:' + TYPES.note.color + '">' + TYPES.note.icon + '</span>',
      action: function () { createNode('note', world.x - 126, world.y - 30); }
    });
    showContextMenu(e.clientX, e.clientY, items);
  }

  /* ============================ validation ============================ */

  function validate() {
    const project = Store.current();
    const graph = project.graph;
    const issues = [];
    const starts = graph.nodes.filter(function (node) { return node.type === 'start'; });
    const variables = project.variables.map(function (variable) { return variable.name; });
    const variableMap = {};
    project.variables.forEach(function (variable) { variableMap[variable.name] = true; });

    project.variables.forEach(function (variable, index) {
      if (!/^[A-Za-zА-Яа-яЁё_][A-Za-zА-Яа-яЁё0-9_]*$/.test(variable.name)) {
        issues.push({ level: 'error', title: I18n.t('validate.issueBadVarName'), detail: I18n.t('validate.varBadNameDetail', { name: variable.name }) });
      }
      const duplicate = project.variables.findIndex(function (other) { return other.name === variable.name; });
      if (duplicate !== index) {
        issues.push({ level: 'error', title: I18n.t('validate.issueDupVar'), detail: I18n.t('validate.varDupDetail', { name: variable.name }) });
      }
    });

    if (!starts.length) {
      issues.push({ level: 'error', title: I18n.t('validate.issueNoStart'), detail: I18n.t('validate.noStartDetail') });
    } else if (starts.length > 1) {
      issues.push({ level: 'warn', title: I18n.t('validate.issueManyStarts'), detail: I18n.t('validate.manyStartsDetail') });
    }

    const reachable = {};
    const queue = starts.slice();
    queue.forEach(function (node) { reachable[node.id] = true; });
    let guard = 0;
    while (queue.length && guard < 5000) {
      guard += 1;
      const node = queue.shift();
      graph.edges.filter(function (edge) { return edge.from === node.id; }).forEach(function (edge) {
        if (!reachable[edge.to]) {
          reachable[edge.to] = true;
          const next = findNode(edge.to);
          if (next) queue.push(next);
        }
      });
    }

    function checkExpression(source, node, label) {
      const text = String(source || '').trim();
      if (!text) return;
      try {
        Expr.tokenize(text);
      } catch (error) {
        issues.push({ level: 'error', nodeId: node.id, title: I18n.t('validate.issueError'), detail: I18n.t('validate.exprDetail', { label: label, message: error.message }) });
        return;
      }
      const unknown = Expr.identifiers(text).filter(function (name) { return !variableMap[name]; });
      if (unknown.length) {
        issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueUnknownVars'), detail: I18n.t('validate.unknownVarsDetail', { label: label, names: unknown.join(', ') }) });
      }
      const dummy = {};
      variables.forEach(function (name) { dummy[name] = 0; });
      const result = Expr.evaluate(text, dummy);
      if (!result.ok) {
        issues.push({ level: 'error', nodeId: node.id, title: I18n.t('validate.issueError'), detail: I18n.t('validate.exprDetail', { label: label, message: result.error }) });
      }
    }

    graph.nodes.forEach(function (node) {
      if (node.type === 'note') return;

      if (starts.length && !reachable[node.id]) {
        issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueUnreachable'), detail: I18n.t('validate.unreachableDetail', { name: node.title }) });
      }

      const outputs = portsFor(node).outputs;
      outputs.forEach(function (port) {
        const hasEdge = graph.edges.some(function (edge) { return edge.from === node.id && edge.fromPort === port.id; });
        if (!hasEdge) {
          issues.push({
            level: 'warn',
            nodeId: node.id,
            title: I18n.t('validate.issueIncomplete'),
            detail: I18n.t('validate.incompleteDetail', { name: node.title, port: port.label })
          });
        }
      });

      if (node.type === 'choice') {
        if (!(node.data.options || []).length) {
          issues.push({ level: 'error', nodeId: node.id, title: I18n.t('validate.issueChoiceEmpty'), detail: I18n.t('validate.choiceEmptyDetail') });
        }
        (node.data.options || []).forEach(function (option) {
          if (!String(option.label || '').trim()) {
            issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueOptionEmpty'), detail: I18n.t('validate.optionEmptyDetail', { name: node.title }) });
          }
          checkExpression(option.condition, node, I18n.t('validate.optionCondition', { name: option.label || I18n.t('validate.unnamed') }));
        });
      }

      if (node.type === 'condition') {
        if (!String(node.data.expression || '').trim()) {
          issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueCondEmpty'), detail: I18n.t('validate.condEmptyDetail', { name: node.title }) });
        } else {
          checkExpression(node.data.expression, node, I18n.t('validate.condition', { name: node.title }));
        }
      }

      if (node.type === 'action') {
        if (!(node.data.assignments || []).length) {
          issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueActionEmpty'), detail: I18n.t('validate.actionEmptyDetail', { name: node.title }) });
        }
        (node.data.assignments || []).forEach(function (assignment) {
          if (!assignment.variable) {
            issues.push({ level: 'error', nodeId: node.id, title: I18n.t('validate.issueNoVar'), detail: I18n.t('validate.noVarDetail', { name: node.title }) });
          } else if (!variableMap[assignment.variable]) {
            issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueUnknownVar'), detail: I18n.t('validate.unknownVarDetail', { var: assignment.variable, name: node.title }) });
          }
          checkExpression(assignment.value, node, I18n.t('validate.valueFor', { name: assignment.variable || '?' }));
        });
      }

      if ((node.type === 'scene' || node.type === 'event' || node.type === 'start') && !String(node.data.text || '').trim()) {
        issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueTextEmpty'), detail: I18n.t('validate.textEmptyDetail', { name: node.title }) });
      }
      if (node.type === 'end' && !String(node.data.outcome || '').trim()) {
        issues.push({ level: 'warn', nodeId: node.id, title: I18n.t('validate.issueEndEmpty'), detail: I18n.t('validate.endEmptyDetail', { name: node.title }) });
      }
    });

    graph.edges.forEach(function (edge) {
      const source = findNode(edge.from);
      if (!source) return;
      const valid = portsFor(source).outputs.some(function (port) { return port.id === edge.fromPort; });
      if (!valid) {
        issues.push({ level: 'error', nodeId: source.id, title: I18n.t('validate.issueBadPort'), detail: I18n.t('validate.badPortDetail', { name: source.title, port: edge.fromPort }) });
      }
    });

    return issues.sort(function (a, b) {
      if (a.level !== b.level) return a.level === 'error' ? -1 : 1;
      return 0;
    });
  }

  /* ============================ init ============================ */

  function bindPalette() {
    const order = groupOrder();
    const grouped = {};
    order.forEach(function (group) { grouped[group] = []; });
    Object.keys(TYPES).forEach(function (type) {
      const group = TYPES[type].group;
      if (!grouped[group]) grouped[group] = [];
      grouped[group].push(type);
    });
    let html = '';
    order.forEach(function (group) {
      html += '<div class="palette-group"><div class="palette-group-label">' + U.esc(group) + '</div>';
      (grouped[group] || []).forEach(function (type) {
        const info = TYPES[type];
        html += '<button class="palette-item" data-add-type="' + type + '" style="--node-color:' + info.color + '">' +
          '<span class="palette-icon">' + info.icon + '</span>' +
          '<span class="palette-text"><strong>' + U.esc(info.label) + '</strong><small>' + U.esc(info.hint) + '</small></span>' +
          '</button>';
      });
      html += '</div>';
    });
    els.palette.innerHTML = html;
  }

  function bindEvents() {
    els.palette.addEventListener('click', function (e) {
      const item = e.target.closest('[data-add-type]');
      if (!item) return;
      const rect = els.stage.getBoundingClientRect();
      const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const offset = (currentGraph().nodes.length % 5) * 18;
      createNode(item.dataset.addType, center.x - 126 + offset, center.y - 40 + offset);
    });

    els.stage.addEventListener('pointerdown', onStagePointerDown);
    els.stage.addEventListener('contextmenu', onContextMenu);

    els.stage.addEventListener('dblclick', function (e) {
      if (e.target.closest('.node') || e.target.closest('.edge-hit') || e.target.closest('.stage-empty')) return;
      const world = screenToWorld(e.clientX, e.clientY);
      createNode('scene', world.x - 126, world.y - 40);
    });

    els.stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0014);
      zoomAt(U.clamp(factor, 0.6, 1.6), e.clientX, e.clientY);
    }, { passive: false });

    els.zoomIn.addEventListener('click', function () { zoomAt(1.2); });
    els.zoomOut.addEventListener('click', function () { zoomAt(1 / 1.2); });
    els.zoomLabel.addEventListener('click', function () {
      const factor = 1 / viewport.zoom;
      zoomAt(factor);
    });
    els.fit.addEventListener('click', fitView);
    els.layout.addEventListener('click', layoutGraph);

    els.emptyAdd.addEventListener('click', function () {
      Store.pushHistory();
      const graph = currentGraph();
      const rect = els.stage.getBoundingClientRect();
      const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const start = { id: U.uid('node'), type: 'start', title: I18n.t('node.start.title'), x: Math.round(center.x - 500), y: Math.round(center.y - 120), data: { text: I18n.t('node.startText') } };
      const scene = { id: U.uid('node'), type: 'scene', title: I18n.t('node.firstScene'), x: Math.round(center.x - 160), y: Math.round(center.y - 120), data: { text: I18n.t('node.firstSceneText') } };
      const end = { id: U.uid('node'), type: 'end', title: I18n.t('node.end.title'), x: Math.round(center.x + 180), y: Math.round(center.y - 120), data: { outcome: I18n.t('node.endQuestion') } };
      graph.nodes.push(start, scene, end);
      graph.edges.push(
        { id: U.uid('edge'), from: start.id, fromPort: 'start', to: scene.id, toPort: 'in' },
        { id: U.uid('edge'), from: scene.id, fromPort: 'next', to: end.id, toPort: 'in' }
      );
      Store.saveSoon();
      render();
      selectNode(scene.id);
      fitView();
      notifyCounts();
    });

    els.inspector.addEventListener('click', function (e) {
      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        const action = actionBtn.dataset.action;
        if (action === 'delete-node' && selection) deleteNode(selection.id);
        else if (action === 'delete-edge' && selection) deleteEdge(selection.id);
        else if (action === 'duplicate-node' && selection) duplicateNode(selection.id);
        else if (action === 'play-node' && selection) {
          if (window.App) App.playFrom(selection.id);
        }
        return;
      }
      const addOption = e.target.closest('[data-add-option]');
      if (addOption && selection) {
        const node = findNode(selection.id);
        if (!node) return;
        Store.pushHistory();
        node.data.options.push({ id: U.uid('opt'), label: I18n.t('node.option', { n: node.data.options.length + 1 }), condition: '' });
        Store.saveSoon();
        render();
        return;
      }
      const removeOption = e.target.closest('[data-remove-option]');
      if (removeOption && selection) {
        const node = findNode(selection.id);
        if (!node) return;
        Store.pushHistory();
        const optId = removeOption.dataset.removeOption;
        node.data.options = node.data.options.filter(function (option) { return option.id !== optId; });
        currentGraph().edges = currentGraph().edges.filter(function (edge) {
          return !(edge.from === node.id && edge.fromPort === optId);
        });
        Store.saveSoon();
        render();
        notifyCounts();
        return;
      }
      const addAssign = e.target.closest('[data-add-assign]');
      if (addAssign && selection) {
        const node = findNode(selection.id);
        if (!node) return;
        Store.pushHistory();
        const variables = Store.current().variables;
        node.data.assignments.push({ variable: variables[0] ? variables[0].name : '', op: '=', value: '0' });
        Store.saveSoon();
        render();
        return;
      }
      const removeAssign = e.target.closest('[data-remove-assign]');
      if (removeAssign && selection) {
        const node = findNode(selection.id);
        if (!node) return;
        Store.pushHistory();
        node.data.assignments.splice(Number(removeAssign.dataset.removeAssign), 1);
        Store.saveSoon();
        render();
        return;
      }
      const goto = e.target.closest('[data-goto]');
      if (goto) {
        reveal(goto.dataset.goto);
      }
    });
  }

  function init() {
    if (initialized) return;
    els = {
      stage: document.getElementById('graph-stage'),
      world: document.getElementById('graph-world'),
      nodeLayer: document.getElementById('node-layer'),
      edgeLayer: document.getElementById('edge-layer'),
      inspector: document.getElementById('inspector'),
      palette: document.getElementById('palette-list'),
      graphStats: document.getElementById('graph-stats'),
      graphCount: document.getElementById('graph-count'),
      empty: document.getElementById('stage-empty'),
      emptyAdd: document.getElementById('btn-empty-add'),
      zoomIn: document.getElementById('btn-zoom-in'),
      zoomOut: document.getElementById('btn-zoom-out'),
      zoomLabel: document.getElementById('zoom-label'),
      fit: document.getElementById('btn-fit'),
      layout: document.getElementById('btn-layout')
    };
    bindPalette();
    bindEvents();
    initialized = true;
    render();
  }

  function refreshLanguage() {
    if (!initialized) return;
    bindPalette();
    render();
  }

  function reveal(id) {
    const node = findNode(id);
    if (!node) return;
    if (window.App && App.switchTab) App.switchTab('graph');
    const size = geo[id] || { w: 252, h: 120 };
    const rect = els.stage.getBoundingClientRect();
    viewport.x = rect.width / 2 - (node.x + size.w / 2) * viewport.zoom;
    viewport.y = rect.height / 2 - (node.y + size.h / 2) * viewport.zoom;
    applyViewport(true);
    selectNode(id);
    els.stage.classList.add('pulse');
    setTimeout(function () { els.stage.classList.remove('pulse'); }, 500);
  }

  window.GraphView = {
    init: init,
    render: render,
    refreshLanguage: refreshLanguage,
    fitView: fitView,
    layout: layoutGraph,
    selectNode: selectNode,
    reveal: reveal,
    deleteSelection: deleteSelection,
    deleteNode: deleteNode,
    deleteEdge: deleteEdge,
    createNode: createNode,
    portsFor: portsFor,
    validate: validate,
    zoomAt: zoomAt,
    types: TYPES,
    selected: function () { return selection; },
    clearSelection: function () { select(null); }
  };
})();
