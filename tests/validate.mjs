#!/usr/bin/env node
/*
 * Plotweave Studio — static validation.
 *
 * Runs without dependencies and without a browser:
 *   1. every js/*.js file must parse;
 *   2. RU and EN dictionaries must declare the same keys;
 *   3. every data-i18n key used in index.html must exist;
 *   4. all local files referenced by index.html must exist;
 *   5. index.html must not contain duplicate ids.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const problems = [];

function fail(message) {
  problems.push(message);
}

/* 1. JavaScript syntax -------------------------------------------------- */

const jsDir = join(root, 'js');
for (const file of readdirSync(jsDir).filter((name) => name.endsWith('.js')).sort()) {
  const source = readFileSync(join(jsDir, file), 'utf8');
  try {
    new vm.Script(source, { filename: 'js/' + file });
  } catch (error) {
    fail(`js/${file}: ${error.message}`);
  }
}

/* 2. RU / EN key parity ------------------------------------------------- */

const i18n = read('js/i18n.js');
const ruStart = i18n.indexOf('\n    ru: {');
const enStart = i18n.indexOf('\n    en: {');
const enEnd = i18n.indexOf('\n  };', enStart);

if (ruStart < 0 || enStart < 0 || enEnd < 0) {
  fail('js/i18n.js: cannot locate the ru/en dictionaries');
} else {
  const collect = (block) => {
    const keys = [];
    const seen = new Map();
    const re = /^\s*"([^"]+)"\s*:/gm;
    let match;
    while ((match = re.exec(block))) {
      keys.push(match[1]);
      seen.set(match[1], (seen.get(match[1]) || 0) + 1);
    }
    seen.forEach((count, key) => {
      if (count > 1) fail(`js/i18n.js: duplicate key "${key}"`);
    });
    return keys;
  };

  const ruKeys = collect(i18n.slice(ruStart, enStart));
  const enKeys = collect(i18n.slice(enStart, enEnd));
  const ruSet = new Set(ruKeys);
  const enSet = new Set(enKeys);

  for (const key of ruKeys) {
    if (!enSet.has(key)) fail(`js/i18n.js: "${key}" exists in ru but not en`);
  }
  for (const key of enKeys) {
    if (!ruSet.has(key)) fail(`js/i18n.js: "${key}" exists in en but not ru`);
  }

  /* 3. data-i18n attributes in index.html ------------------------------ */

  const html = read('index.html');
  const attrRe = /data-i18n(?:-title|-placeholder|-aria|-html)?="([^"]+)"/g;
  let match;
  while ((match = attrRe.exec(html))) {
    if (!ruSet.has(match[1])) fail(`index.html: missing i18n key "${match[1]}"`);
  }

  /* 4. local assets referenced by index.html --------------------------- */

  const refRe = /(?:href|src)="([^"]+)"/g;
  while ((match = refRe.exec(html))) {
    const ref = match[1].split('#')[0].split('?')[0];
    if (!ref || /^(?:[a-z]+:|\/\/)/i.test(ref)) continue;
    if (!existsSync(join(root, ref))) fail(`index.html: missing file "${ref}"`);
  }

  /* 5. duplicate ids ---------------------------------------------------- */

  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((item) => item[1]);
  const duplicate = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  duplicate.forEach((id) => fail(`index.html: duplicate id "${id}"`));

  /* 6. PWA manifest and service worker --------------------------------- */

  try {
    const manifest = JSON.parse(read('manifest.webmanifest'));
    ['name', 'short_name', 'start_url', 'scope', 'display', 'icons'].forEach((field) => {
      if (!manifest[field]) fail(`manifest.webmanifest: missing "${field}"`);
    });
    if (manifest.display !== 'standalone') {
      fail(`manifest.webmanifest: display should be "standalone"`);
    }
    const sizes = new Set((manifest.icons || []).map((icon) => icon.sizes));
    if (!sizes.has('192x192') || !sizes.has('512x512')) {
      fail('manifest.webmanifest: 192x192 and 512x512 icons are required');
    }
    if (!(manifest.icons || []).some((icon) => String(icon.purpose || '').split(/\s+/).includes('maskable'))) {
      fail('manifest.webmanifest: a maskable icon is required');
    }
    (manifest.icons || []).forEach((icon) => {
      if (!existsSync(join(root, icon.src))) fail(`manifest.webmanifest: missing icon "${icon.src}"`);
    });
    if (!/rel="manifest"/.test(html)) fail('index.html: manifest link is missing');
  } catch (error) {
    fail(`manifest.webmanifest: ${error.message}`);
  }

  try {
    const sw = read('sw.js');
    new vm.Script(sw, { filename: 'sw.js' });
    const required = ['index.html', 'css/styles.css', 'manifest.webmanifest'];
    required.forEach((file) => {
      if (!sw.includes(`'./${file}'`)) fail(`sw.js: "${file}" is not precached`);
    });
    readdirSync(jsDir).filter((name) => name.endsWith('.js')).forEach((name) => {
      if (!sw.includes(`'./js/${name}'`)) fail(`sw.js: "js/${name}" is not precached`);
    });
  } catch (error) {
    fail(`sw.js: ${error.message}`);
  }

  /* 7. README local links and images ------------------------------------ */

  const readme = read('README.md');
  [...readme.matchAll(/\]\(([^)]+)\)/g)].forEach((match) => {
    const target = match[1].split('#')[0];
    if (!target || /^(?:[a-z]+:|\/\/|#)/i.test(target)) return;
    if (!existsSync(join(root, target))) fail(`README.md: missing file "${target}"`);
  });
}

/* Report ---------------------------------------------------------------- */

if (problems.length) {
  console.error(`Validation failed: ${problems.length} problem(s)`);
  problems.forEach((problem) => console.error('  - ' + problem));
  process.exit(1);
}

console.log('Validation passed: JavaScript, dictionaries, assets and ids are consistent.');
