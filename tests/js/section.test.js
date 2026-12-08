/* The page opens on the section this tab was last in: route() from seeds.js, run against a stand-in tab. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'static', 'js', 'seeds.js'), 'utf8').split('\r\n').join('\n');
const route = src.match(/\n {2}route\(\) \{\n[\s\S]*?\n {2}\},\n/)[0].trim().replace(/,$/, '');

function tab(hash, stored = {}) {
  const store = { ...stored };
  const env = {
    location: { hash: hash ? `#${hash}` : '' },
    sessionStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    history: { state: null, replaceState(state, title, url) { env.location.hash = url; } },
    document: { querySelectorAll: () => [], getElementById: () => ({ classList: { remove() {} } }) },
  };
  const page = new Function('location', 'sessionStorage', 'history', 'document',
    `return { ${route},
      showTree(kind, code) { this.shown.push('tree ' + kind + ' ' + code); },
      showRecord(kind, code) { this.shown.push('record ' + kind + ' ' + code); },
      showGrowing() { this.shown.push('growing'); },
      showList(view) { this.shown.push('list ' + view); }, shown: [] };`)(
    env.location, env.sessionStorage, env.history, env.document);
  page.route();
  return { shown: page.shown, store, hash: env.location.hash };
}

assert.deepStrictEqual(tab('').shown, ['list lines']);

const plants = tab('plants');
assert.strictEqual(plants.store['seeds.section'], 'plants');
const back = tab('', plants.store);
assert.deepStrictEqual(back.shown, ['list plants']);
assert.strictEqual(back.hash, '#plants');

assert.strictEqual(tab('lot=XX-S0004').store['seeds.section'], 'lots');
assert.deepStrictEqual(tab('', tab('growing').store).shown, ['growing']);
assert.strictEqual(tab('tree=line:XX-L1').store['seeds.section'], undefined, 'a family tree is not a section');
assert.deepStrictEqual(tab('lots', { 'seeds.section': 'plants' }).shown, ['list lots']);
assert.deepStrictEqual(tab('', { 'seeds.section': 'nonsense' }).shown, ['list lines']);

console.log('section.test.js: ok');
