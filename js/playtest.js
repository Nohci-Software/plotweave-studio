/* Plotweave Studio — interactive playtest */
(function () {
  'use strict';

  let initialized = false;
  let els = {};
  let session = null;

  function typeLabel(type) {
    return I18n.t('node.' + (type === 'end' ? 'end' : type));
  }

  function findNode(id) {
    return Store.current().graph.nodes.find(function (node) { return node.id === id; }) || null;
  }

  function findStart() {
    const nodes = Store.current().graph.nodes;
    return nodes.find(function (node) { return node.type === 'start'; }) || nodes.find(function (node) { return node.type !== 'note'; }) || null;
  }

  function outgoing(nodeId, port) {
    return Store.current().graph.edges.find(function (edge) {
      return edge.from === nodeId && edge.fromPort === port;
    }) || null;
  }

  function follow(nodeId, port) {
    const edge = outgoing(nodeId, port);
    return edge ? edge.to : null;
  }

  function log(text, kind) {
    if (!session) return;
    session.log.push({ text: text, kind: kind || 'info' });
    if (session.log.length > 300) session.log.shift();
  }

  function start(fromId) {
    const project = Store.current();
    const vars = {};
    project.variables.forEach(function (variable) {
      vars[variable.name] = Expr.coerceDefault(variable.type, variable.default);
    });
    const fallback = findStart();
    const target = fromId && findNode(fromId) ? fromId : (fallback ? fallback.id : null);

    session = {
      vars: vars,
      log: [],
      current: null,
      startFrom: target,
      ended: false,
      deadEnd: false,
      error: null,
      visited: 0,
      steps: 0
    };

    if (!target) {
      session.error = I18n.t('play.emptyGraph');
      log(I18n.t('play.emptyStart'), 'error');
      render();
      return;
    }

    log(I18n.t('play.sessionStarted'), 'system');
    enter(target);
  }

  function enter(nodeId) {
    if (!session) return;
    session.ended = false;
    session.deadEnd = false;
    session.error = null;
    let guard = 0;

    while (true) {
      guard += 1;
      if (guard > 500) {
        session.error = I18n.t('play.loop');
        session.ended = true;
        log(session.error, 'error');
        break;
      }
      const node = findNode(nodeId);
      if (!node) {
        session.error = I18n.t('play.nodeMissing');
        session.ended = true;
        log(session.error, 'error');
        break;
      }

      session.current = node.id;
      session.visited += 1;

      if (node.type === 'condition') {
        const result = Expr.evaluate(node.data.expression, session.vars);
        if (!result.ok) {
          session.error = I18n.t('play.condError', { name: node.title, message: result.error });
          session.ended = true;
          log(session.error, 'error');
          break;
        }
        const truthy = Expr.isTruthy(result.value);
        const port = truthy ? 'true' : 'false';
        const branch = truthy ? I18n.t('common.yes') : I18n.t('common.no');
        log(I18n.t('validate.condition', { name: node.title }) + ' → ' + branch, 'logic');
        const next = follow(node.id, port);
        if (!next) {
          session.deadEnd = true;
          session.ended = true;
          log(I18n.t('play.branchNoEdge', { label: branch }), 'error');
          break;
        }
        nodeId = next;
        continue;
      }

      if (node.type === 'action') {
        let failed = false;
        (node.data.assignments || []).forEach(function (assignment) {
          if (failed) return;
          if (!assignment.variable) {
            session.error = I18n.t('play.actionNoVar', { name: node.title });
            failed = true;
            return;
          }
          if (!Object.prototype.hasOwnProperty.call(session.vars, assignment.variable)) {
            session.error = I18n.t('play.varUndeclared', { name: assignment.variable });
            failed = true;
            return;
          }
          const result = Expr.evaluate(assignment.value, session.vars);
          if (!result.ok) {
            session.error = I18n.t('play.actionError', { name: node.title, message: result.error });
            failed = true;
            return;
          }
          const variable = Store.current().variables.find(function (item) { return item.name === assignment.variable; });
          const before = session.vars[assignment.variable];
          let nextValue = result.value;
          if (assignment.op === '+=') {
            nextValue = typeof before === 'string' || typeof result.value === 'string'
              ? String(before) + String(result.value)
              : Number(before) + Number(result.value);
          } else if (assignment.op === '-=') {
            nextValue = Number(before) - Number(result.value);
          }
          if (variable) nextValue = Expr.coerceDefault(variable.type, nextValue);
          session.vars[assignment.variable] = nextValue;
          log(I18n.t('play.actionLog', { name: assignment.variable, before: Expr.formatValue(before), after: Expr.formatValue(nextValue) }), 'action');
        });
        if (failed) {
          session.ended = true;
          log(session.error, 'error');
          break;
        }
        const next = follow(node.id, 'next');
        if (!next) {
          session.deadEnd = true;
          session.ended = true;
          log(I18n.t('play.actionNoTarget', { name: node.title }), 'error');
          break;
        }
        nodeId = next;
        continue;
      }

      if (node.type === 'note') {
        session.error = I18n.t('play.noteError', { name: node.title });
        session.ended = true;
        log(session.error, 'error');
        break;
      }

      if (node.type === 'end') {
        session.ended = true;
        log(I18n.t('play.endLog', { name: node.title }), 'end');
        break;
      }

      log(I18n.t('play.nodeType', { type: typeLabel(node.type), name: node.title }), node.type === 'choice' ? 'choice' : 'scene');
      break;
    }

    render();
  }

  function optionState(node, option) {
    const condition = String(option.condition || '').trim();
    let available = true;
    let error = '';
    if (condition) {
      const result = Expr.evaluate(condition, session.vars);
      if (!result.ok) {
        available = false;
        error = result.error;
      } else {
        available = Expr.isTruthy(result.value);
      }
    }
    const edge = outgoing(node.id, option.id);
    return {
      available: available,
      error: error,
      condition: condition,
      hasEdge: Boolean(edge),
      next: edge ? edge.to : null
    };
  }

  function choose(optionId) {
    if (!session || !session.current) return;
    const node = findNode(session.current);
    if (!node || node.type !== 'choice') return;
    const option = (node.data.options || []).find(function (item) { return item.id === optionId; });
    if (!option) return;
    const state = optionState(node, option);
    if (!state.available || !state.hasEdge) return;
    session.log.push({ text: I18n.t('play.choiceLog', { label: option.label }), kind: 'choice' });
    enter(state.next);
  }

  function continueStory() {
    if (!session || !session.current) return;
    const node = findNode(session.current);
    if (!node) return;
    const port = node.type === 'start' ? 'start' : 'next';
    const next = follow(node.id, port);
    if (!next) {
      session.deadEnd = true;
      session.ended = true;
      log(I18n.t('play.noEdgeFrom', { name: node.title }), 'error');
      render();
      return;
    }
    enter(next);
  }

  /* ============================ rendering ============================ */

  function render() {
    if (!initialized) return;
    renderSidebar();
    renderMain();
  }

  function renderSidebar() {
    const restart = document.getElementById('btn-play-restart');
    if (!session) {
      els.sessionTitle.textContent = I18n.t('play.notStarted');
      els.vars.innerHTML = '<div class="side-empty">' + U.esc(I18n.t('play.noVars')) + '</div>';
      els.log.innerHTML = '';
      if (restart) restart.disabled = true;
      return;
    }
    if (restart) restart.disabled = false;
    const node = session.current ? findNode(session.current) : null;
    els.sessionTitle.textContent = node ? node.title : (session.error ? I18n.t('play.error') : I18n.t('play.done'));

    const variables = Store.current().variables;
    if (!variables.length) {
      els.vars.innerHTML = '<div class="side-empty">' + U.esc(I18n.t('play.noProjectVars')) + '</div>';
    } else {
      els.vars.innerHTML = variables.map(function (variable) {
        const value = Object.prototype.hasOwnProperty.call(session.vars, variable.name)
          ? session.vars[variable.name]
          : Expr.coerceDefault(variable.type, variable.default);
        const initial = Expr.coerceDefault(variable.type, variable.default);
        const changed = value !== initial;
        return '<div class="play-var' + (changed ? ' changed' : '') + '">' +
          '<span class="play-var-name">' + U.esc(variable.name) + '</span>' +
          '<span class="play-var-value' + (variable.type === 'boolean' ? ' bool' : '') + '">' + U.esc(Expr.formatValue(value)) + '</span>' +
          '</div>';
      }).join('');
    }

    const recent = session.log.slice(-40);
    els.log.innerHTML = recent.map(function (entry) {
      return '<div class="log-line log-' + (entry.kind || 'info') + '">' + U.esc(entry.text) + '</div>';
    }).join('');
    els.log.scrollTop = els.log.scrollHeight;
  }

  function errorMain(message) {
    return '<div class="play-stage"><div class="play-card error-card">' +
      '<div class="play-eyebrow">' + U.esc(I18n.t('play.title')) + '</div><h2>' + U.esc(I18n.t('play.continueErrorTitle')) + '</h2>' +
      '<p class="play-text">' + U.esc(message) + '</p>' +
      '<div class="play-actions"><button class="btn primary" data-restart="1">' + U.esc(I18n.t('play.startOver')) + '</button>' +
      '<button class="btn ghost" data-show-node="1">' + U.esc(I18n.t('play.showGraph')) + '</button></div></div></div>';
  }

  function renderMain() {
    if (!session) {
      els.main.innerHTML = '<div class="play-stage"><div class="play-intro">' +
        '<div class="play-intro-icon">▶</div>' +
        '<h2>' + U.esc(I18n.t('play.introTitle')) + '</h2>' +
        '<p>' + U.esc(I18n.t('play.introText')) + '</p>' +
        '<button class="btn primary large" data-start="1">' + U.esc(I18n.t('play.start')) + '</button>' +
        '<div class="play-intro-hint">' + U.esc(I18n.t('play.introHint')) + '</div>' +
        '</div></div>';
      return;
    }

    if (session.error && !session.current) {
      els.main.innerHTML = errorMain(session.error);
      return;
    }

    const node = session.current ? findNode(session.current) : null;
    if (!node) {
      els.main.innerHTML = errorMain(session.error || I18n.t('play.nodeMissing'));
      return;
    }

    if (node.type === 'end') {
      els.main.innerHTML = renderEnd(node);
      return;
    }

    if (node.type === 'choice') {
      els.main.innerHTML = renderChoice(node);
      return;
    }

    if (node.type === 'scene' || node.type === 'event' || node.type === 'start') {
      els.main.innerHTML = renderScene(node);
      return;
    }

    els.main.innerHTML = errorMain(session.error || I18n.t('error.unknown'));
  }

  function playCardHead(node) {
    return '<div class="play-eyebrow"><span class="play-type">' + U.esc(typeLabel(node.type)) + '</span>' +
      '<span class="play-progress">' + U.esc(I18n.t('play.step', { n: session.visited })) + '</span></div>' +
      '<h2>' + U.esc(node.title) + '</h2>';
  }

  function currentText(node) {
    return node.type === 'end' ? node.data.outcome : node.data.text;
  }

  function renderScene(node) {
    const text = String(currentText(node) || '').trim();
    const port = node.type === 'start' ? 'start' : 'next';
    const hasNext = Boolean(outgoing(node.id, port));
    let html = '<div class="play-stage"><div class="play-card">' + playCardHead(node);
    if (text) {
      html += '<div class="play-text">' + U.esc(text) + '</div>';
    } else {
      html += '<div class="play-text muted">' + U.esc(I18n.t('play.noText')) + '</div>';
    }
    html += '<div class="play-actions">';
    if (hasNext) {
      html += '<button class="btn primary large" data-continue="1">' + U.esc(I18n.t('play.continue')) + ' <span class="arrow">→</span></button>';
    } else {
      html += '<div class="play-warning">' + U.esc(I18n.t('play.noOutgoing')) + '</div>' +
        '<button class="btn ghost" data-restart="1">' + U.esc(I18n.t('play.startOver')) + '</button>';
    }
    html += '<button class="btn ghost small" data-show-node="1">' + U.esc(I18n.t('play.showGraph')) + '</button>';
    html += '</div></div></div>';
    return html;
  }

  function renderChoice(node) {
    const options = node.data.options || [];
    const states = options.map(function (option) { return { option: option, state: optionState(node, option) }; });
    const available = states.filter(function (item) { return item.state.available && item.state.hasEdge; });

    let html = '<div class="play-stage"><div class="play-card">' + playCardHead(node);
    if (node.data.prompt) html += '<p class="play-prompt">' + U.esc(node.data.prompt) + '</p>';

    if (!options.length) {
      html += '<div class="play-warning">' + U.esc(I18n.t('play.noOptions')) + '</div>';
    } else {
      html += '<div class="choice-list">';
      states.forEach(function (item, index) {
        const option = item.option;
        const state = item.state;
        const disabled = !state.available || !state.hasEdge;
        let hint = '';
        if (state.error) hint = I18n.t('play.conditionError', { message: state.error });
        else if (!state.available) hint = I18n.t('play.conditionFailed', { condition: state.condition ? ': ' + state.condition : '' });
        else if (!state.hasEdge) hint = I18n.t('play.noEdge');
        else if (state.condition) hint = I18n.t('play.conditionMet', { condition: state.condition });
        html += '<button class="play-choice' + (disabled ? ' disabled' : '') + '" data-choice="' + U.esc(option.id) + '"' + (disabled ? ' disabled' : '') + '>' +
          '<span class="choice-num">' + (index + 1) + '</span>' +
          '<span class="choice-content"><span class="choice-label">' + U.esc(option.label || I18n.t('graph.untitledOption')) + '</span>' +
          (hint ? '<span class="choice-hint">' + U.esc(hint) + '</span>' : '') +
          '</span><span class="choice-arrow">→</span></button>';
      });
      html += '</div>';
    }

    if (!available.length) {
      html += '<div class="play-warning">' + U.esc(I18n.t('play.noAvailable')) + '</div>' +
        '<div class="play-actions"><button class="btn ghost" data-restart="1">' + U.esc(I18n.t('play.startOver')) + '</button></div>';
    }
    html += '<div class="play-actions secondary"><button class="btn ghost small" data-show-node="1">' + U.esc(I18n.t('play.showGraph')) + '</button></div>';
    html += '</div></div>';
    return html;
  }

  function renderEnd(node) {
    const text = String(node.data.outcome || '').trim();
    let html = '<div class="play-stage"><div class="play-card end-card">' +
      '<div class="play-eyebrow"><span class="play-type end">' + U.esc(I18n.t('play.ending')) + '</span><span class="play-progress">' + U.esc(I18n.plural(session.visited, 'node')) + '</span></div>' +
      '<h2>' + U.esc(node.title) + '</h2>' +
      (text ? '<div class="play-text">' + U.esc(text) + '</div>' : '<div class="play-text muted">' + U.esc(I18n.t('play.noEnding')) + '</div>') +
      '<div class="end-rule"></div>' +
      '<div class="end-stats">' +
      '<div><strong>' + session.visited + '</strong><span>' + U.esc(I18n.t('play.nodesPassed')) + '</span></div>' +
      '<div><strong>' + session.log.filter(function (entry) { return entry.kind === 'choice'; }).length + '</strong><span>' + U.esc(I18n.t('play.choicesMade')) + '</span></div>' +
      '</div>' +
      '<div class="play-actions"><button class="btn primary large" data-restart="1">' + U.esc(I18n.t('play.again')) + '</button>' +
      '<button class="btn ghost" data-show-node="1">' + U.esc(I18n.t('play.showGraph')) + '</button></div>' +
      '</div></div>';
    return html;
  }

  function enterTab() {
    if (!session) start(null);
    else render();
  }

  function reset() {
    session = null;
    if (initialized) render();
  }

  function init() {
    if (initialized) return;
    els = {
      main: document.getElementById('playtest-main'),
      vars: document.getElementById('play-vars'),
      log: document.getElementById('play-log'),
      sessionTitle: document.getElementById('play-session-title'),
      restart: document.getElementById('btn-play-restart')
    };

    els.restart.addEventListener('click', function () {
      if (!session) return;
      start(session.startFrom);
    });

    els.main.addEventListener('click', function (e) {
      if (e.target.closest('[data-start]')) {
        start(null);
        return;
      }
      if (e.target.closest('[data-restart]')) {
        if (session) start(session.startFrom);
        return;
      }
      if (e.target.closest('[data-show-node]')) {
        if (session && session.current && window.GraphView) GraphView.reveal(session.current);
        return;
      }
      if (e.target.closest('[data-continue]')) {
        continueStory();
        return;
      }
      const choice = e.target.closest('[data-choice]');
      if (choice && !choice.disabled) {
        choose(choice.dataset.choice);
      }
    });

    initialized = true;
    render();
  }

  window.PlaytestView = {
    init: init,
    render: render,
    start: start,
    enterTab: enterTab,
    reset: reset,
    session: function () { return session; }
  };
})();