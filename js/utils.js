/* Plotweave Studio — shared utilities */
(function () {
  'use strict';

  const REPO_URL = 'https://github.com/Nohci-Software/plotweave-studio';

  let counter = 0;

  function uid(prefix) {
    counter += 1;
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + counter.toString(36);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function debounce(fn, ms) {
    let timer = null;
    const wrapped = function () {
      const args = arguments;
      const ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(ctx, args);
      }, ms);
    };
    wrapped.flush = function () {
      if (timer) {
        clearTimeout(timer);
        timer = null;
        fn();
      }
    };
    return wrapped;
  }

  function slugify(text) {
    const map = {
      а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i',
      й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
      у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '',
      э: 'e', ю: 'yu', я: 'ya'
    };
    return String(text || 'project')
      .toLowerCase()
      .split('')
      .map(function (ch) { return map[ch] !== undefined ? map[ch] : ch; })
      .join('')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'project';
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function truncate(text, length) {
    const value = String(text || '').replace(/\s+/g, ' ').trim();
    if (value.length <= length) return value;
    return value.slice(0, Math.max(0, length - 1)).trimEnd() + '…';
  }

  function formatDate(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(window.I18n ? I18n.locale() : 'en-US', { day: '2-digit', month: 'short' });
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(window.I18n ? I18n.locale() : 'en-US', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  }

  function nowTime() {
    return new Date().toLocaleTimeString(window.I18n ? I18n.locale() : 'en-US', { hour: '2-digit', minute: '2-digit' });
  }

  function timeAgo(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const diff = Date.now() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return I18n.t('common.justNow');
    if (minutes < 60) return I18n.t('common.minutesAgo', { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return I18n.t('common.hoursAgo', { count: hours });
    const days = Math.floor(hours / 24);
    if (days < 30) return I18n.t('common.daysAgo', { count: days });
    return formatDate(iso);
  }

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  /* ---------- Minimal, safe Markdown renderer ---------- */

  function stripUnsafeUrl(url) {
    const clean = String(url || '').trim();
    if (/^(https?:|mailto:|#|\/)/i.test(clean)) return clean;
    return '#';
  }

  function inlineMd(raw) {
    let text = esc(raw);
    const codes = [];
    text = text.replace(/`([^`]+)`/g, function (_, code) {
      codes.push('<code>' + code + '</code>');
      return '\u0000CODE' + (codes.length - 1) + '\u0000';
    });
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    text = text.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, label, url) {
      return '<a href="' + stripUnsafeUrl(url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    });
    text = text.replace(/\u0000CODE(\d+)\u0000/g, function (_, index) {
      return codes[Number(index)] || '';
    });
    return text;
  }

  function markdownToHtml(markdown) {
    const lines = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let paragraph = [];
    let listType = null;
    let listItems = [];
    let codeLines = null;
    let quoteLines = [];

    function flushParagraph() {
      if (!paragraph.length) return;
      out.push('<p>' + inlineMd(paragraph.join(' ')) + '</p>');
      paragraph = [];
    }
    function flushList() {
      if (!listType) return;
      out.push('<' + listType + '>' + listItems.map(function (item) {
        return '<li>' + inlineMd(item) + '</li>';
      }).join('') + '</' + listType + '>');
      listType = null;
      listItems = [];
    }
    function flushQuote() {
      if (!quoteLines.length) return;
      out.push('<blockquote>' + quoteLines.map(function (line) {
        return '<p>' + inlineMd(line) + '</p>';
      }).join('') + '</blockquote>');
      quoteLines = [];
    }
    function flushAll() {
      flushParagraph();
      flushList();
      flushQuote();
    }

    function splitRow(line) {
      let text = String(line).trim();
      if (text.startsWith('|')) text = text.slice(1);
      if (text.endsWith('|')) text = text.slice(0, -1);
      return text.split(/(?<!\\)\|/).map(function (cell) {
        return cell.replace(/\\\|/g, '|').trim();
      });
    }

    function isDivider(line) {
      if (!line || line.indexOf('|') === -1) return false;
      const cells = splitRow(line);
      return cells.length > 0 && cells.every(function (cell) {
        return /^:?-{3,}:?$/.test(cell);
      });
    }

    function alignFor(cell) {
      const left = cell.startsWith(':');
      const right = cell.endsWith(':');
      if (left && right) return 'center';
      if (right) return 'right';
      if (left) return 'left';
      return '';
    }

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex];

      if (codeLines) {
        if (/^\s*```/.test(line)) {
          out.push('<pre><code>' + esc(codeLines.join('\n')) + '</code></pre>');
          codeLines = null;
        } else {
          codeLines.push(line);
        }
        continue;
      }
      if (/^\s*```/.test(line)) {
        flushAll();
        codeLines = [];
        continue;
      }

      if (line.indexOf('|') !== -1 && lines[lineIndex + 1] && isDivider(lines[lineIndex + 1])) {
        flushAll();
        const headers = splitRow(line);
        const aligns = splitRow(lines[lineIndex + 1]).map(alignFor);
        lineIndex += 2;
        const rows = [];
        while (lineIndex < lines.length && lines[lineIndex].trim() && lines[lineIndex].indexOf('|') !== -1) {
          rows.push(splitRow(lines[lineIndex]));
          lineIndex += 1;
        }
        lineIndex -= 1;
        let table = '<table><thead><tr>';
        headers.forEach(function (header, cellIndex) {
          table += '<th' + (aligns[cellIndex] ? ' style="text-align:' + aligns[cellIndex] + '"' : '') + '>' + inlineMd(header) + '</th>';
        });
        table += '</tr></thead><tbody>';
        rows.forEach(function (row) {
          table += '<tr>';
          headers.forEach(function (_, cellIndex) {
            table += '<td' + (aligns[cellIndex] ? ' style="text-align:' + aligns[cellIndex] + '"' : '') + '>' + inlineMd(row[cellIndex] || '') + '</td>';
          });
          table += '</tr>';
        });
        table += '</tbody></table>';
        out.push(table);
        continue;
      }

      if (/^\s*$/.test(line)) {
        flushAll();
        continue;
      }

      const heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        flushAll();
        const level = heading[1].length;
        out.push('<h' + level + '>' + inlineMd(heading[2]) + '</h' + level + '>');
        continue;
      }

      if (/^\s*(---|\*\*\*|___)\s*$/.test(line)) {
        flushAll();
        out.push('<hr>');
        continue;
      }

      const quote = line.match(/^\s*>\s?(.*)$/);
      if (quote) {
        flushParagraph();
        flushList();
        quoteLines.push(quote[1]);
        continue;
      }

      const unordered = line.match(/^\s*[-*+]\s+(.*)$/);
      const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (unordered || ordered) {
        flushParagraph();
        flushQuote();
        const type = unordered ? 'ul' : 'ol';
        if (listType && listType !== type) flushList();
        listType = type;
        listItems.push((unordered || ordered)[1]);
        continue;
      }

      flushList();
      flushQuote();
      paragraph.push(line.trim());
    }

    if (codeLines) out.push('<pre><code>' + esc(codeLines.join('\n')) + '</code></pre>');
    flushAll();
    return out.join('\n');
  }

  /* ---------- Toasts ---------- */

  function toast(message, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast-' + type : '');
    el.textContent = message;
    root.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.remove(); }, 250);
    }, 2800);
  }

  /* ---------- Small DOM helper ---------- */

  function option(value, label, selected) {
    return '<option value="' + esc(value) + '"' + (selected ? ' selected' : '') + '>' + esc(label) + '</option>';
  }

  window.U = {
    uid: uid,
    esc: esc,
    clamp: clamp,
    debounce: debounce,
    slugify: slugify,
    download: download,
    truncate: truncate,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    timeAgo: timeAgo,
    nowTime: nowTime,
    deepClone: deepClone,
    markdownToHtml: markdownToHtml,
    toast: toast,
    option: option,
    repoUrl: REPO_URL
  };
})();
