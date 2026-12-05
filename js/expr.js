/* Plotweave Studio — tiny safe expression language for conditions and actions */
(function () {
  'use strict';

  function tokenize(source) {
    const src = String(source == null ? '' : source);
    const tokens = [];
    let i = 0;

    function isDigit(ch) { return ch >= '0' && ch <= '9'; }
    function isIdentStart(ch) { return /[A-Za-zА-Яа-яЁё_]/.test(ch); }
    function isIdentPart(ch) { return /[A-Za-zА-Яа-яЁё0-9_]/.test(ch); }

    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) { i += 1; continue; }

      if (isDigit(ch) || (ch === '.' && isDigit(src[i + 1]))) {
        let start = i;
        while (i < src.length && (isDigit(src[i]) || src[i] === '.')) i += 1;
        const raw = src.slice(start, i);
        if ((raw.match(/\./g) || []).length > 1) throw new Error('Некорректное число «' + raw + '»');
        tokens.push({ type: 'number', value: Number(raw), pos: start });
        continue;
      }

      if (ch === '"' || ch === "'") {
        const quote = ch;
        let start = i;
        let value = '';
        i += 1;
        let closed = false;
        while (i < src.length) {
          const c = src[i];
          if (c === '\\') {
            const next = src[i + 1];
            value += next === 'n' ? '\n' : next === 't' ? '\t' : next == null ? '' : next;
            i += 2;
            continue;
          }
          if (c === quote) { closed = true; i += 1; break; }
          value += c;
          i += 1;
        }
        if (!closed) throw new Error('Незакрытая строка');
        tokens.push({ type: 'string', value: value, pos: start });
        continue;
      }

      if (isIdentStart(ch)) {
        let start = i;
        while (i < src.length && isIdentPart(src[i])) i += 1;
        tokens.push({ type: 'ident', value: src.slice(start, i), pos: start });
        continue;
      }

      const two = src.slice(i, i + 2);
      if (['&&', '||', '==', '!=', '<=', '>='].indexOf(two) !== -1) {
        tokens.push({ type: 'op', value: two, pos: i });
        i += 2;
        continue;
      }
      if ('+-*/!<>()'.indexOf(ch) !== -1) {
        tokens.push({ type: 'op', value: ch, pos: i });
        i += 1;
        continue;
      }
      throw new Error('Неизвестный символ «' + ch + '»');
    }
    return tokens;
  }

  function interpret(source, vars) {
    const tokens = tokenize(source);
    let index = 0;
    const env = vars || {};

    function peek() { return tokens[index]; }

    function expectOp(op) {
      const token = peek();
      if (!token || token.type !== 'op' || token.value !== op) {
        throw new Error('Ожидается «' + op + '»');
      }
      index += 1;
    }

    function parseOr() {
      let left = parseAnd();
      while (peek() && peek().type === 'op' && peek().value === '||') {
        index += 1;
        const right = parseAnd();
        left = Boolean(left) || Boolean(right);
      }
      return left;
    }

    function parseAnd() {
      let left = parseEquality();
      while (peek() && peek().type === 'op' && peek().value === '&&') {
        index += 1;
        const right = parseEquality();
        left = Boolean(left) && Boolean(right);
      }
      return left;
    }

    function parseEquality() {
      let left = parseComparison();
      while (peek() && peek().type === 'op' && (peek().value === '==' || peek().value === '!=')) {
        const op = peek().value;
        index += 1;
        const right = parseComparison();
        left = op === '==' ? left === right : left !== right;
      }
      return left;
    }

    function parseComparison() {
      let left = parseAdditive();
      while (peek() && peek().type === 'op' && ['<', '>', '<=', '>='].indexOf(peek().value) !== -1) {
        const op = peek().value;
        index += 1;
        const right = parseAdditive();
        if (op === '<') left = left < right;
        else if (op === '>') left = left > right;
        else if (op === '<=') left = left <= right;
        else left = left >= right;
      }
      return left;
    }

    function parseAdditive() {
      let left = parseMultiplicative();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = peek().value;
        index += 1;
        const right = parseMultiplicative();
        if (op === '+') left = (typeof left === 'string' || typeof right === 'string') ? String(left) + String(right) : left + right;
        else left = left - right;
      }
      return left;
    }

    function parseMultiplicative() {
      let left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = peek().value;
        index += 1;
        const right = parseUnary();
        if (op === '*') left = left * right;
        else {
          if (right === 0) throw new Error('Деление на ноль');
          left = left / right;
        }
      }
      return left;
    }

    function parseUnary() {
      const token = peek();
      if (token && token.type === 'op' && token.value === '!') {
        index += 1;
        return !parseUnary();
      }
      if (token && token.type === 'op' && token.value === '-') {
        index += 1;
        return -parseUnary();
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const token = peek();
      if (!token) throw new Error('Неожиданный конец выражения');
      if (token.type === 'number' || token.type === 'string') {
        index += 1;
        return token.value;
      }
      if (token.type === 'ident') {
        index += 1;
        if (token.value === 'true') return true;
        if (token.value === 'false') return false;
        if (token.value === 'null') return null;
        if (!Object.prototype.hasOwnProperty.call(env, token.value)) {
          throw new Error('Неизвестная переменная «' + token.value + '»');
        }
        return env[token.value];
      }
      if (token.type === 'op' && token.value === '(') {
        index += 1;
        const value = parseOr();
        expectOp(')');
        return value;
      }
      throw new Error('Неожиданный токен «' + token.value + '»');
    }

    if (!tokens.length) return true;
    const result = parseOr();
    if (index < tokens.length) {
      throw new Error('Лишний токен «' + tokens[index].value + '»');
    }
    return result;
  }

  function evaluate(source, vars) {
    const text = String(source == null ? '' : source).trim();
    if (!text) return { ok: true, value: true };
    try {
      return { ok: true, value: interpret(text, vars) };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  function identifiers(source) {
    const found = [];
    try {
      const tokens = tokenize(source);
      tokens.forEach(function (token) {
        if (token.type === 'ident' && ['true', 'false', 'null'].indexOf(token.value) === -1) {
          if (found.indexOf(token.value) === -1) found.push(token.value);
        }
      });
    } catch (error) { /* invalid expression — reported separately */ }
    return found;
  }

  function isTruthy(value) {
    if (typeof value === 'string') return value.length > 0 && value !== 'false';
    return Boolean(value);
  }

  function coerceDefault(type, value) {
    if (type === 'number') {
      const number = Number(value);
      return Number.isFinite(number) ? number : 0;
    }
    if (type === 'boolean') {
      return value === true || value === 'true' || value === 1 || value === '1';
    }
    return value == null ? '' : String(value);
  }

  function formatValue(value) {
    if (value === true) return 'true';
    if (value === false) return 'false';
    if (value === null || value === undefined) return '—';
    return String(value);
  }

  window.Expr = {
    evaluate: evaluate,
    identifiers: identifiers,
    isTruthy: isTruthy,
    coerceDefault: coerceDefault,
    formatValue: formatValue,
    tokenize: tokenize
  };
})();
