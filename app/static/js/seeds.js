'use strict';
/*
 * The Seed Bank page: lists of lines, seed lots and plants, and a page for
 * each, with what can be done to it (sow, harvest, cross, test, photograph).
 * Addresses: #lines, #lots, #plants, #growing, #line=L-0001, #lot=S-0001, #plant=P-0001,
 * #tree=lot:S-0001 (a record's family tree), #tree=plasmid:<id> (a plasmid's).
 */

const SB = window.SB;
const url = (path) => `${SB.base}${path}`;
/** One of Trellis Tools' small icons (static/trellis/glyphs/), in place of an emoji. */
const glyph = (name) => el('img', { class: 'tt-glyph', src: url(`/static/trellis/glyphs/${name}.svg`), alt: '' });

/* --- helpers ------------------------------------------------------------------ */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'style') node.setAttribute('style', value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function put(node, ...children) {
  node.replaceChildren(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false)
    .map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  return node;
}

async function api(method, path, body, form) {
  const res = await fetch(url(`/api${path}`), {
    method, credentials: 'same-origin',
    headers: form || body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: form || (body === undefined ? undefined : JSON.stringify(body)),
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* not JSON */ }
  if (!res.ok) {
    const err = new Error(data.error || (res.status === 413 ? 'Too large to send at once' : `${res.status} ${res.statusText}`));
    err.status = res.status;
    throw err;
  }
  return data;
}

function toast(message, kind = 'info', ms = 3500) {
  const box = el('div', { class: `toast toast-${kind}` }, message);
  document.getElementById('toasts').append(box);
  setTimeout(() => box.remove(), ms);
}

function modal({ title, build, buttons = [{ label: 'Close', kind: 'secondary' }], wide = false, onClose }) {
  const body = el('div', { class: 'modal-body' });
  const backdrop = el('div', { class: 'modal-backdrop' });
  let closed = false;
  const close = () => { if (closed) return; closed = true; backdrop.remove(); onClose?.(); };
  const foot = el('div', { class: 'modal-foot' }, buttons.map((b) => el('button', {
    class: `btn ${b.kind === 'secondary' ? 'btn-secondary' : b.kind === 'danger' ? 'btn-danger' : 'btn-primary'}`,
    type: 'button',
    onclick: async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      try {
        const keep = await b.onClick?.({ close, body });
        if (keep !== false) close();
      } catch (err) {
        toast(err.message, 'error', 6000);
      } finally {
        btn.disabled = false;
      }
    },
  }, b.label)));
  backdrop.append(el('div', { class: `modal ${wide ? 'modal-wide' : ''}`, role: 'dialog' },
    el('div', { class: 'modal-head' }, el('span', { class: 'modal-title', text: title }),
      el('button', { class: 'icon-btn', title: 'Close', onclick: close }, glyph('close'))),
    body, foot));
  backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) close(); });
  document.body.append(backdrop);
  build?.(body, close);
  return { close, body };
}

/**
 * A dialog with a form. fields: [{name, label, type, value, options, placeholder, hint}].
 * submit(values) runs on the main button; returning false keeps the dialog open.
 */
function formModal({ title, intro, fields, submit, label = 'Save', wide = false }) {
  const inputs = {};
  modal({
    title, wide,
    build: (body) => {
      if (intro) body.append(el('p', { class: 'hint' }, intro));
      for (const f of fields) {
        let input;
        if (f.type === 'select') {
          input = el('select', {}, f.options.map((o) => {
            const [value, text] = Array.isArray(o) ? o : [o, o || '—'];
            return el('option', { value, selected: String(f.value ?? '') === String(value) }, text);
          }));
        } else if (f.type === 'textarea') {
          input = el('textarea', { rows: 3, placeholder: f.placeholder || '' });
          input.value = f.value ?? '';
        } else if (f.type === 'checkbox') {
          input = el('input', { type: 'checkbox', checked: !!f.value });
        } else {
          input = el('input', { type: f.type || 'text', placeholder: f.placeholder || '', list: f.list || null });
          input.value = f.value ?? '';
          if (f.min !== undefined) input.min = f.min;
          if (f.max !== undefined) input.max = f.max;
          if (f.step !== undefined) input.step = f.step;
        }
        inputs[f.name] = input;
        body.append(el('label', { class: `field ${f.type === 'checkbox' ? 'field-check' : ''}` },
          el('span', { class: 'field-label' }, f.label), input, f.hint ? el('span', { class: 'hint' }, f.hint) : null));
      }
      setTimeout(() => body.querySelector('input, select, textarea')?.focus(), 0);
    },
    buttons: [{ label: 'Cancel', kind: 'secondary' }, {
      label,
      onClick: async () => {
        const values = {};
        for (const [k, input] of Object.entries(inputs)) values[k] = input.type === 'checkbox' ? input.checked : input.value.trim();
        return submit(values);
      },
    }],
  });
}

/** Search-as-you-type list in a dialog; resolves with the item chosen, or null. */
function picker({ title, placeholder, search, describe }) {
  return new Promise((resolve) => {
    let chosen = null;
    modal({
      title,
      onClose: () => resolve(chosen),
      build: (body, close) => {
        const input = el('input', { type: 'search', class: 'picker-input', placeholder });
        const list = el('ul', { class: 'picker-list' });
        let ticket = 0;
        const run = async () => {
          const mine = ++ticket;
          let items = [];
          try { items = await search(input.value.trim()); } catch (err) { toast(err.message, 'error'); }
          if (mine !== ticket) return;
          put(list, items.length ? items.map((item) => el('li', {
            class: 'picker-item', tabindex: '0',
            onclick: () => { chosen = item; close(); },
            onkeydown: (e) => { if (e.key === 'Enter') { chosen = item; close(); } },
          }, describe(item))) : el('li', { class: 'hint' }, 'Nothing found'));
        };
        input.addEventListener('input', run);
        body.append(input, list);
        setTimeout(() => input.focus(), 0);
        run();
      },
      buttons: [{ label: 'Cancel', kind: 'secondary' }],
    });
  });
}

function localTime(stamp) {
  if (!stamp) return '';
  const d = new Date(String(stamp).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(stamp) ? '' : 'Z'));
  if (Number.isNaN(d.getTime())) return String(stamp).slice(0, 16);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A stored date (2026-10-30) as the lab writes it: 30-10-2026. Anything else as it is. */
const euDate = (iso) => (/^\d{4}-\d\d-\d\d$/.test(String(iso || '')) ? String(iso).split('-').reverse().join('-') : (iso || ''));


const today = () => new Date().toISOString().slice(0, 10);
const ICON = { line: 'line', lot: 'seedlot', plant: 'plant' };     // glyphs
const KIND_NAME = { line: 'line', lot: 'seed lot', plant: 'plant' };
const FILE_ICONS = { pdf: 'pdf', word: 'doc', powerpoint: 'slides', excel: 'sheet', archive: 'archive', sequence: 'line', text: 'text', '3d': 'cube', image: 'image', file: 'attach' };
const fileUrl = (id, download = false) => url(`/api/attachments/${encodeURIComponent(id)}${download ? '?download' : ''}`);
// Office and text files open in the browser (an office file as a PDF); the original still downloads.
const viewUrl = (id) => url(`/api/attachments/${encodeURIComponent(id)}?view`);
// For the PDF mark-up editor (markup.js, as in the lab notebook).
const attachmentUrl = fileUrl;
const newId = () => Math.random().toString(16).slice(2, 14);
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`sb:${key}`)) ?? fallback; } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem(`sb:${key}`, JSON.stringify(value)); } catch (e) { /* private window */ } },
};
const sizeLabel = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);
const link = (item) => (item ? el('a', { href: `#${item.kind}=${item.code}`, class: `rec-link rec-${item.kind}` },
  glyph(ICON[item.kind]), ` ${item.code}`, item.kind === 'line' ? ` ${item.name}` : item.kind === 'plant' ? ` #${item.number}` : '') : '—');
const TRAITS = ['germination', 'rosette size', 'leaf colour', 'leaf shape', 'flowering time', 'height', 'branching',
  'seed set', 'fluorescence (GFP)', 'resistance (Basta)', 'resistance (kanamycin)', 'genotype (PCR)', 'phenotype', 'note'];
const UNITS = ['cm', 'mm', 'days', 'leaves', 'g', 'mg', 'siliques', 'seeds', '%', 'score (0–5)'];
const TREATMENTS = ['control', 'mock', 'drought', 'salt', 'heat', 'cold', 'high light', 'low light'];
/** Whole days from a date (YYYY-MM-DD) to today, or null. */
const daysSince = (date) => {
  if (!date) return null;
  const then = new Date(`${date}T00:00:00`);
  return Number.isNaN(then.getTime()) ? null : Math.floor((Date.now() - then.getTime()) / 86400000);
};
/** A measurement as people write it: at most three significant decimals. */
const fmt = (n) => (n === null || n === undefined ? '' : String(Math.round(n * 1000) / 1000));

/* --- the app ----------------------------------------------------------------- */

const App = {
  meta: null,
  selected: new Set(),

  /** Whether this person changes a record of this lab: their own lab's (an administrator too: no other). */
  ownLab(lab) {
    return this.meta.labs.some((l) => l.toLowerCase() === String(lab || '').toLowerCase());
  },

  /** A chair group's lab, beside a record of it in a list. */
  labTag(lab) {
    return this.ownLab(lab) ? null : el('span', { class: 'lab-tag', title: `${lab}'s, seen through your chair group: only ${lab} changes it` }, lab);
  },

  async init() {
    try {
      this.meta = await api('GET', '/me');
      this.labPicker(this.meta.labs);
      await this.loadLab();
    } catch (err) {
      put(document.getElementById('main'), el('p', { class: 'empty' }, err.message));
      return;
    }
    document.body.append(el('datalist', { id: 'traits' }, TRAITS.map((t) => el('option', { value: t }))),
      el('datalist', { id: 'units' }, UNITS.map((t) => el('option', { value: t }))),
      el('datalist', { id: 'treatments' }, TREATMENTS.map((t) => el('option', { value: t }))));
    const lo = this.meta.line_options;
    for (const [id, list] of [['permits', lo.permits], ['collections', lo.collections]]) {
      document.body.append(el('datalist', { id }, list.map((v) => el('option', { value: v }))));
    }
    window.addEventListener('hashchange', () => this.route());
    this.route();
  },

  route() {
    document.getElementById('main').classList.remove('readonly');
    // The page with no section asked for opens the one this tab was last in (plants, say), not lines every
    // time. sessionStorage is the tab's own, kept while the suite's other pages are visited.
    const known = (s) => ['lines', 'lots', 'plants', 'growing'].includes(s);
    let hash = location.hash.slice(1);
    if (!hash) {
      let kept = null;
      try { kept = sessionStorage.getItem('seeds.section'); } catch (e) { /* private window */ }
      if (known(kept)) { history.replaceState(history.state, '', `#${kept}`); hash = kept; }
    }
    hash = hash || 'lines';
    const record = hash.match(/^(line|lot|plant)=(.+)$/);
    const tree = hash.match(/^tree=(line|lot|plant|plasmid):(.+)$/);
    const section = record ? `${record[1]}s` : hash;
    if (known(section)) { try { sessionStorage.setItem('seeds.section', section); } catch (e) { /* not kept */ } }
    for (const tab of document.querySelectorAll('.view-tab')) {
      tab.classList.toggle('active', tab.dataset.view === (record ? `${record[1]}s` : tree ? '' : hash));
    }
    if (tree) this.showTree(tree[1], decodeURIComponent(tree[2]));
    else if (record) this.showRecord(record[1], decodeURIComponent(record[2]));
    else if (hash === 'growing') this.showGrowing();
    else this.showList(['lines', 'lots', 'plants'].includes(hash) ? hash : 'lines');
  },

  /* lists ------------------------------------------------------------------------ */

  async showList(view) {
    const main = document.getElementById('main');
    const query = el('input', { type: 'search', class: 'list-search', value: this[`q_${view}`] || '',
      placeholder: { lines: 'Search lines by code, name, species, background or plasmid',
        lots: 'Search seed lots by code, line, generation, location or source',
        plants: 'Search plants by code, line, lot, place, position, treatment or status' }[view] });
    const table = el('div', { class: 'list' });
    const labelBtn = el('button', { class: 'btn btn-secondary', onclick: () => this.openLabels([...this.selected]) }, glyph('label'), ' Labels for selected');
    // The plants ticked here, of this lab: another lab's are shown but not changed.
    let shown = [];
    const chosenPlants = () => shown.filter((p) => this.selected.has(p.code) && p.mine !== false);
    const markBtn = view === 'plants'
      ? el('button', { class: 'btn btn-secondary', title: 'Mark the plants ticked as dead, discarded or harvested',
        onclick: () => {
          const plants = chosenPlants();
          if (!plants.length) { toast('Tick the plants to mark', 'error'); return; }
          this.markPlants(plants, () => { this.selected.clear(); draw(); });
        } }, 'Mark as…')
      : null;
    const draw = async () => {
      this[`q_${view}`] = query.value;
      const data = await api('GET', `/${view}?q=${encodeURIComponent(query.value)}`);
      shown = data[view];
      put(table, this.listTable(view, data[view], query.value.trim(),
        () => { query.value = ''; draw(); query.focus(); }));
      this.onSelection();
    };
    let timer;
    query.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
    this.onSelection = () => {
      labelBtn.disabled = !this.selected.size;
      // Disabled with nothing to say why, it read as broken rather than as waiting for a choice.
      labelBtn.title = this.selected.size
        ? `Print labels for the ${this.selected.size} chosen`
        : 'Tick rows in the first column to print labels for them';
      labelBtn.replaceChildren(glyph('label'), ` Labels for selected${this.selected.size ? ` (${this.selected.size})` : ''}`);
      if (markBtn) {
        const n = chosenPlants().length;
        markBtn.disabled = !n;
        markBtn.textContent = `Mark as…${n ? ` (${n})` : ''}`;
      }
    };
    put(main,
      el('div', { class: 'page-head' },
        el('h1', {}, glyph({ lines: 'line', lots: 'seedlot', plants: 'plant' }[view]), ' ', { lines: 'Lines', lots: 'Seed lots', plants: 'Plants' }[view]),
        el('span', { class: 'actions' },
          view === 'lines' ? el('button', { class: 'btn btn-primary', onclick: () => this.editLine() }, glyph('add'), ' New line') : null,
          view === 'lots' ? el('button', { class: 'btn btn-primary', onclick: () => this.newLot() }, glyph('add'), ' Seed lot') : null,
          markBtn, labelBtn)),
      this.labCodeLine(),
      this.elabLine(),
      el('p', { class: 'hint' }, {
        lines: 'Wild types, mutants, transgenic events and crosses, with the plasmids they carry. Open one for its seed lots and pedigree.',
        lots: 'Seeds as they are kept. Sow plants from a lot; plants are harvested into the next generation.',
        plants: 'Each plant sown, numbered within its lot. Record phenotypes with photos; harvest, cross, or found a line.',
      }[view], ' ', el('a', { href: url('/help') }, 'How to enter things so they can be traced →')),
      query, table);
    await draw();
    this.onSelection();
    query.focus();
  },

  /** Which code this lab's records start with, and a way to choose it before the first one. */
  /**
   * Someone in several labs chooses which one new records go to (their first,
   * until they choose; remembered on this computer). They see all their labs' records.
   */
  chosenLab: null,
  labPicker(labs) {
    if (!labs || labs.length < 2) return;
    let kept = null;
    try { kept = localStorage.getItem('labChoice'); } catch (e) { /* private window */ }
    this.chosenLab = labs.includes(kept) ? kept : labs[0];
    const picker = el('select', { class: 'lab-picker', title: 'New records go to this lab; you see the records of all your labs',
      'aria-label': 'Lab for new records', onchange: async (e) => {
        this.chosenLab = e.target.value;
        try { localStorage.setItem('labChoice', this.chosenLab); } catch (e) { /* private window */ }
        await this.loadLab();
        this.route();
      } }, labs.map((l) => el('option', { value: l, selected: l === this.chosenLab }, l)));
    document.querySelector('.topbar-user')?.before(el('label', { class: 'lab-pick' }, 'New in ', picker));
  },

  /** The chosen lab's code, for the line above the lists. */
  async loadLab() {
    this.lab = await api('GET', this.chosenLab ? `/lab?lab=${encodeURIComponent(this.chosenLab)}` : '/lab');
  },

  labCodeLine() {
    const lab = this.lab;
    if (!lab) return null;
    return el('p', { class: 'lab-code-line' },
      'Codes in ', el('b', {}, lab.lab.startsWith('user:') ? 'your own stocks' : lab.lab), ' start with ',
      el('span', { class: 'code-badge' }, `${lab.code}-`), ` (${lab.code}-L lines, ${lab.code}-S seed lots, ${lab.code}-P plants)`,
      lab.can_change ? el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.6rem', onclick: () => formModal({
        title: 'Choose the lab code',
        intro: 'Every code your lab makes starts with it, so no two labs\' codes are ever the same. It can be chosen until the lab\'s first record; after that it is fixed, as codes on labels never change.',
        fields: [{ name: 'code', label: 'Lab code', value: lab.code, placeholder: 'e.g. GL, GARD', hint: '1 to 6 letters and digits, starting with a letter.' }],
        submit: async (v) => { this.lab = await api('PUT', '/lab', { ...v, lab: lab.lab }); this.route(); },
      }) }, 'Change…') : null);
  },

  /**
   * How far the lab's seed lots are copied to eLabJournal (Lab Stocks copies them there), and sending
   * them now. Empty when the lab does not copy its seed lots, or Lab Stocks is away.
   */
  elabLine() {
    const line = el('p', { class: 'lab-code-line elab-line' });
    const lab = this.lab?.lab;
    if (!lab) return null;
    const stocks = async (method, path, body) => {
      const res = await fetch(`${SB.stocks}/api/elab/seed-lots${path}`, { method, credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Lab Stocks: ${res.status}`);
      return data;
    };
    const draw = async () => {
      let s;
      try { s = await stocks('GET', `?lab=${encodeURIComponent(lab)}`); } catch (err) { return; }
      if (!s.copies) { put(line); return; }
      const failed = s.failed.length;
      put(line,
        'Seed lots copied to ', el('a', { href: s.url, target: '_blank', rel: 'noopener' }, 'eLabJournal'), ': ',
        `${s.synced} sent`, s.waiting ? `, ${s.waiting} waiting` : '',
        s.held ? el('span', { title: 'Archived in eLab (by someone there): no longer sent, and not made again' }, `, ${s.held} archived in eLab`) : '',
        failed ? el('a', { href: '#', class: 'elab-failed', onclick: (e) => {
          e.preventDefault();
          modal({ title: 'Not copied to eLabJournal', build: (body, close) => body.append(el('ul', { onclick: (ev) => { if (ev.target.closest('a')) close(); } },
            ...s.failed.map((f) => el('li', {}, link({ kind: 'lot', code: f.code }), ` ${f.error}`)))) });
        } }, `, ${failed} failed`) : '',
        s.last_error ? el('span', { class: 'elab-failed' }, ` — ${s.last_error}`) : '',
        el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.6rem',
          title: 'Send what changed to eLab now, not at the next round (every few minutes)', onclick: async (ev) => {
            ev.target.disabled = true;
            try { await stocks('POST', '/sync', { lab }); } catch (err) { toast(err.message, 'error', 6000); ev.target.disabled = false; return; }
            toast('Sending to eLabJournal', 'success');
            setTimeout(draw, 8000);
          } }, glyph('refresh'), ' Send now'),
        el('a', { href: SB.stocks, class: 'hint', style: 'margin-left:.6rem', title: 'eLab settings and bringing over from eLab are in Lab Stocks' }, 'eLab settings in Lab Stocks →'));
    };
    draw();
    return line;
  },

  pick(code) {
    return el('input', { type: 'checkbox', checked: this.selected.has(code), title: 'Choose for labels',
      'aria-label': `Choose ${code} for labels`,
      onclick: (e) => e.stopPropagation(),
      onchange: (e) => { if (e.target.checked) this.selected.add(code); else this.selected.delete(code); this.onSelection?.(); } });
  },

  /**
   * The header tick of a table's "Choose for labels" boxes: chooses every row the table shows (what
   * a search has left), or none; ticked when all are chosen, half-ticked when some are. It follows
   * the rows' own boxes as they change.
   */
  pickAll(codes) {
    const box = el('input', { type: 'checkbox', title: 'Choose every row shown for labels', 'aria-label': 'Choose every row shown for labels' });
    box.sync = () => {
      const chosen = codes.filter((c) => this.selected.has(c)).length;
      box.checked = chosen > 0 && chosen === codes.length;
      box.indeterminate = chosen > 0 && chosen < codes.length;
    };
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('change', () => {
      for (const c of codes) { if (box.checked) this.selected.add(c); else this.selected.delete(c); }
      for (const row of box.closest('table').querySelectorAll('tbody td.pick input')) row.checked = box.checked;
      this.onSelection?.();
    });
    box.sync();
    return box;
  },

  /** A table whose first column chooses rows for labels, with the select-all tick in that column's header. */
  pickTable(head, codes, body) {
    const all = this.pickAll(codes);
    const table = el('table', { class: 'data' },
      el('thead', {}, el('tr', {}, head.map((h, i) => (i === 0 ? el('th', { class: 'pick' }, all) : el('th', {}, h))))),
      body);
    table.addEventListener('change', (e) => { if (e.target !== all && e.target.closest('td.pick')) all.sync(); });
    return makeSortable(table);
  },

  listTable(view, rows, q = '', clearSearch = null) {
    if (!rows.length && q) {
      // A search that matched nothing used to say "Nothing here yet. New to the seed bank?", as though
      // the bank were empty, and pointed at the guide for getting started.
      const noun = { lines: 'lines', lots: 'seed lots', plants: 'plants' }[view];
      return el('div', { class: 'empty' }, el('p', {}, `No ${noun} match “${q}”.`),
        clearSearch ? el('p', {}, el('button', { class: 'btn btn-secondary', onclick: clearSearch }, 'Clear the search')) : null);
    }
    if (!rows.length) {
      return el('div', { class: 'empty' }, el('p', {}, 'Nothing here yet.'),
        el('p', {}, 'New to the seed bank? ', el('a', { href: url('/help') }, 'Read how to enter seeds, plants and lines'),
          ' first: it takes five minutes, and it is what makes the lineage work.'));
    }
    // 'Added by' last, on every listing: with the headers sortable, one click
    // on it groups a person's own records together, which is the quickest way
    // to find your own among a shared lab's.
    const head = {
      lines: ['', 'Code', 'Name', 'Kind', 'Species', 'Plasmids', 'Seed lots', 'Plants', 'Added by'],
      lots: ['', 'Code', 'Line', 'Gen.', 'From', 'Location', 'Amount', 'Zygosity', 'Germ.', 'Sown', 'Added by'],
      plants: ['', 'Code', 'Line', 'Lot', '#', 'Status', 'Zygosity', 'Where', 'Treatment', 'Sown', 'Added by'],
    }[view];
    const kind = view.slice(0, -1);
    const cells = {
      lines: (r) => [r.name, r.line_kind, el('i', {}, r.species), r.plasmids, r.lots, r.plants],
      lots: (r) => [`${r.line}`, r.generation, r.from_plant || r.source || '—', r.location, r.amount,
        r.zygosity,
        r.did_not_germinate ? el('span', { class: 'no-germ', title: 'Sown, and nothing came up' }, 'none')
          : r.germination !== null && r.germination !== undefined ? `${r.germination}%` : '',
        r.sown || ''],
      plants: (r) => [r.line, r.lot, [`#${r.number}`, r.selected ? [' ', glyph('star-filled')] : null], r.status, r.zygosity,
        [r.place, r.location].filter(Boolean).join(' · '), r.treatment, euDate(r.sown_on)],
    }[view];
    const addedBy = (r) => this.whoAdded(r);
    return this.pickTable(head, rows.map((r) => r.code),
      el('tbody', {}, rows.map((r) => el('tr', {
        class: `${r.used_up ? 'faded' : ''} clickable`, onclick: () => { location.hash = `${kind}=${r.code}`; },
      }, el('td', { class: 'pick' }, this.pick(r.code)), el('td', { class: 'code' }, r.code, this.labTag(r.lab)),
      cells(r).map((c) => el('td', {}, c)), el('td', {}, addedBy(r))))));
  },

  /**
   * Who entered the record. Their own name is marked, because the question
   * this column answers is nearly always "which of these are mine".
   */
  whoAdded(r) {
    const who = r.created_by || '';
    if (!who) return el('span', { class: 'hint', title: 'Not recorded' }, '—');
    if (who === SB.person.username) return el('span', { class: 'by-me', title: 'You added this' }, who);
    return who;
  },

  openLabels(codes) {
    if (!codes.length) { toast('Tick the records to print labels for', 'error'); return; }
    window.open(url(`/labels?codes=${encodeURIComponent(codes.join(','))}`), '_blank', 'noopener');
  },

  /* one record -------------------------------------------------------------------- */

  async showRecord(kind, code) {
    const main = document.getElementById('main');
    let rec;
    try {
      rec = (await api('GET', `/${kind}/${encodeURIComponent(code)}`)).record;
    } catch (err) {
      put(main, el('p', { class: 'empty' }, err.message), el('a', { href: `#${kind}s` }, `All ${KIND_NAME[kind]}s`));
      return;
    }
    this.rec = rec;
    // Another lab's (seen through a chair group): only what looks at it, nothing that changes it.
    main.classList.toggle('readonly', rec.mine === false);
    const view = { line: () => this.lineView(rec), lot: () => this.lotView(rec), plant: () => this.plantView(rec) }[kind]();
    const genome = el('div');
    put(main, view, this.observations(rec), this.files(rec.kind, rec.code, rec.attachments, 'Photos, 3D scans and files'),
      this.mentions(rec), genome, this.history(rec));
    this.genomeTags(rec, genome);
  },

  reload() { this.showRecord(this.rec.kind, this.rec.code); },

  head(rec, title, subtitle, actions) {
    return el('div', { class: 'record-head' },
      el('div', {}, el('div', { class: 'crumbs' }, el('a', { href: `#${rec.kind}s` }, glyph(ICON[rec.kind]), ` All ${KIND_NAME[rec.kind]}s`)),
        el('h1', {}, el('span', { class: 'code-badge' }, rec.code), ' ', title),
        subtitle ? el('div', { class: 'hint' }, subtitle) : null,
        rec.mine === false ? el('p', { class: 'not-mine' }, `${rec.lab}'s${rec.chair_group ? `, in your chair group ${rec.chair_group}` : ''}: `,
          `you see it, only ${rec.lab} changes it.`) : null),
      el('span', { class: 'actions' }, actions,
        el('a', { class: 'btn btn-secondary', href: `#tree=${rec.kind}:${rec.code}`,
          title: 'Where it came from, from the plasmid on, and all that came of it, with the notebook pages about each' },
        glyph('link'), ' Family tree'),
        el('button', { class: 'btn btn-secondary', title: 'A label with a QR code that opens this page', 'data-keep': '',
          onclick: () => this.openLabels([rec.code]) }, glyph('label'), ' Label'),
        el('button', { class: 'btn btn-secondary', title: `Delete this ${KIND_NAME[rec.kind]}`, onclick: () => modal({
          title: `Delete ${rec.code}?`,
          build: (b) => b.append(el('p', {}, 'It is removed from the lists. Records that came from it keep it as their parent, ',
            'so a line, lot or plant that others descend from cannot be deleted.')),
          buttons: [{ label: 'Cancel', kind: 'secondary' }, { label: 'Delete', kind: 'danger', onClick: async () => {
            await api('DELETE', `/${rec.kind}/${rec.code}`);
            toast(`Deleted ${rec.code}`, 'success');
            location.hash = `${rec.kind}s`;
          } }],
        }) }, glyph('trash'))));
  },

  facts(pairs) {
    return el('dl', { class: 'facts' }, pairs.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false)
      .map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
  },

  section(title, ...content) {
    return el('section', { class: 'section' }, el('h2', {}, title), content);
  },

  /* lines */

  lineView(rec) {
    const tree = (node, role) => el('li', {}, role ? el('span', { class: 'role' }, role) : null, link(node),
      node.species ? el('span', { class: 'hint' }, ` ${node.line_kind || ''}`) : null,
      node.parents?.length ? el('ul', {}, node.parents.map((p) => tree(p, p.role))) : null);
    return el('div', {},
      this.head(rec, rec.name, [rec.line_kind, rec.species, rec.background && `background ${rec.background}`].filter(Boolean).join(' · '), [
        el('button', { class: 'btn btn-secondary', onclick: () => this.editLine(rec) }, glyph('pencil'), ' Edit'),
        el('button', { class: 'btn btn-primary', onclick: () => this.newLot(rec) }, glyph('add'), ' Seed lot')]),
      this.facts([['Kind', rec.line_kind], ['Species', rec.species && el('i', {}, rec.species)], ['Background', rec.background],
        ['Made by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`]]),
      rec.description ? el('p', { class: 'description' }, rec.description) : null,
      this.section('Biosafety and stock center', this.facts([
        ['Permit', rec.permit || el('span', { class: 'hint' }, 'the lab\'s')],
        ['Biosafety level', rec.biosafety || el('span', { class: 'hint' }, 'the lab\'s')],
        ['GMO type', rec.gmo_type], ['Gene expression', rec.gene_expression], ['Selection marker', rec.selection_marker],
        ['Mutation information', rec.mutation_info], ['Construction method', rec.construction],
        ['Stock center', [rec.collection, rec.stock_center_number].filter(Boolean).join(' ')],
        ['Accession', rec.accession],
        ['Stock center link', rec.stock_center_url ? el('a', { href: rec.stock_center_url, target: '_blank', rel: 'noopener' }, rec.stock_center_url) : null]])),
      this.section('Plasmids',
        rec.plasmids.length ? el('div', { class: 'chips' }, rec.plasmids.map((p) => el('a', {
          class: 'chip chip-plasmid', href: `${SB.editor}/editor?open=${encodeURIComponent(p.id)}`, target: '_blank', rel: 'noopener',
          title: 'Open in the Sequence Editor' }, glyph('plasmid'), ` ${p.name}`))) : el('p', { class: 'hint' }, 'No plasmid recorded.'),
        el('button', { class: 'btn btn-secondary btn-sm', onclick: () => this.editPlasmids(rec) }, 'Change plasmids…')),
      this.section('Pedigree',
        rec.pedigree?.parents?.length ? el('ul', { class: 'tree' }, tree(rec.pedigree)) : el('p', { class: 'hint' }, 'No parent lines recorded.'),
        rec.children.length ? el('p', {}, el('b', {}, 'Lines from it: '), rec.children.map((c, i) => [i ? ', ' : '', link(c), el('span', { class: 'hint' }, ` (${c.role})`)])) : null,
        el('button', { class: 'btn btn-secondary btn-sm', onclick: () => this.editParents(rec) }, 'Change parents…')),
      this.section(`Seed lots (${rec.lots.length})`,
        rec.lots.length ? el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Code', 'Generation', 'Location'].map((h) => el('th', {}, h)))),
          el('tbody', {}, rec.lots.map((l) => el('tr', { class: 'clickable', onclick: () => { location.hash = `lot=${l.code}`; } },
            el('td', { class: 'code' }, l.code), el('td', {}, l.generation), el('td', {}, l.location)))))
          : el('p', { class: 'hint' }, 'No seed lots yet: add one, or harvest plants of this line.')),
      this.phenotypeSummary(rec));
  },

  editLine(rec) {
    const m = this.meta;
    formModal({
      title: rec ? `Edit ${rec.code}` : 'New line',
      intro: rec ? null : 'A genetic identity: a wild type or ecotype, a mutant, a transgenic event or population, a cross. Seed lots and plants belong to a line.',
      fields: [
        { name: 'name', label: 'Name', value: rec?.name, placeholder: 'e.g. Col-0, myb21-1, 35S:GFP-4' },
        { name: 'kind', label: 'Kind', type: 'select', options: m.kinds, value: rec?.line_kind || 'wild type' },
        { name: 'species', label: 'Species', value: rec?.species ?? 'Arabidopsis thaliana', list: null },
        { name: 'background', label: 'Background', value: rec?.background, placeholder: 'e.g. Col-0' },
        { name: 'description', label: 'Description', type: 'textarea', value: rec?.description },
        // Biosafety, stock center and genetics: for the GMO register (and eLab's Plant Seed).
        { name: 'permit', label: 'Permit', value: rec?.permit, list: 'permits', placeholder: 'empty: the lab\'s' },
        { name: 'biosafety', label: 'Biosafety level', type: 'select', value: rec?.biosafety,
          options: m.line_options.biosafety.map((v) => [v, v || '— the lab\'s —']) },
        { name: 'gmo_type', label: 'GMO type', type: 'select', value: rec?.gmo_type, options: m.line_options.gmo_types },
        { name: 'gene_expression', label: 'Gene expression', type: 'select', value: rec?.gene_expression,
          options: m.line_options.gene_expression },
        { name: 'selection_marker', label: 'Selection marker', value: rec?.selection_marker, placeholder: 'e.g. BASTA, Kanamycin' },
        { name: 'mutation_info', label: 'Mutation information', type: 'textarea', value: rec?.mutation_info },
        { name: 'construction', label: 'Construction method', type: 'textarea', value: rec?.construction },
        { name: 'collection', label: 'Stock center collection', value: rec?.collection, list: 'collections', placeholder: 'e.g. SALK, GABI' },
        { name: 'stock_center_number', label: 'Stock center number', value: rec?.stock_center_number, placeholder: 'e.g. SALK_012345C' },
        { name: 'accession', label: 'Accession', value: rec?.accession, placeholder: 'e.g. N12345, CGN13357' },
        { name: 'stock_center_url', label: 'Stock center link', value: rec?.stock_center_url, placeholder: 'https://…' },
      ],
      wide: true,
      submit: async (v) => {
        const res = rec ? await api('PUT', `/lines/${rec.code}`, v) : await api('POST', '/lines', { ...v, lab: this.chosenLab });
        if (rec) this.reload(); else location.hash = `line=${res.record.code}`;
        toast(rec ? 'Saved' : `Made ${res.record.code}`, 'success');
      },
    });
  },

  async editPlasmids(rec) {
    let chosen = rec.plasmids.map((p) => ({ ...p }));
    modal({
      title: `Plasmids in ${rec.code} ${rec.name}`, wide: true,
      build: (body) => {
        const list = el('div', { class: 'chips' });
        const draw = () => put(list, chosen.length ? chosen.map((p, i) => el('span', { class: 'chip chip-plasmid' }, glyph('plasmid'), ` ${p.name} `,
          el('button', { class: 'chip-x', title: 'Remove', onclick: () => { chosen.splice(i, 1); draw(); } }, glyph('close'))))
          : el('span', { class: 'hint' }, 'None'));
        draw();
        body.append(el('p', { class: 'hint' }, 'From the Sequence Editor\'s library. Crosses and lines founded from a plant take their parents\' plasmids.'),
          list, el('button', { class: 'btn btn-secondary btn-sm', onclick: async () => {
            const p = await picker({ title: 'Add a plasmid', placeholder: 'Search the plasmid library',
              search: async (q) => (await api('GET', `/plasmids?q=${encodeURIComponent(q)}`)).plasmids,
              describe: (x) => [el('b', { text: x.name }), el('span', { class: 'hint' }, ` · ${x.length.toLocaleString()} bp${x.owner ? ` · ${x.owner}` : ''}`, x.confirmed ? [' · ', glyph('check'), ' sequenced'] : null)] });
            if (p && !chosen.some((c) => c.id === p.id)) { chosen.push({ id: p.id, name: p.name }); draw(); }
          } }, glyph('add'), ' Add a plasmid'));
      },
      buttons: [{ label: 'Cancel', kind: 'secondary' }, { label: 'Save', onClick: async () => {
        await api('PUT', `/lines/${rec.code}`, { plasmids: chosen });
        this.reload();
      } }],
    });
  },

  async editParents(rec) {
    const chosen = rec.parents.map((p) => ({ id: p.id, code: p.code, name: p.name, role: p.role }));
    modal({
      title: `Parents of ${rec.code} ${rec.name}`, wide: true,
      build: (body) => {
        const list = el('div');
        const draw = () => put(list, chosen.length ? chosen.map((p, i) => el('div', { class: 'parent-row' },
          el('select', { onchange: (e) => { p.role = e.target.value; } }, this.meta.parent_roles.map((r) => el('option', { value: r, selected: r === p.role }, r))),
          el('span', {}, glyph('plasmid'), ` ${p.code} ${p.name}`),
          el('button', { class: 'icon-btn', title: 'Remove', onclick: () => { chosen.splice(i, 1); draw(); } }, glyph('close'))))
          : el('p', { class: 'hint' }, 'None'));
        draw();
        body.append(el('p', { class: 'hint' }, 'The lines this one came from: a cross\'s mother and father, a transgenic line\'s background.'),
          list, el('button', { class: 'btn btn-secondary btn-sm', onclick: async () => {
            const l = await picker({ title: 'Add a parent line', placeholder: 'Search lines',
              search: async (q) => (await api('GET', `/lines?q=${encodeURIComponent(q)}`)).lines.filter((x) => x.id !== rec.id),
              describe: (x) => [el('b', {}, `${x.code} ${x.name}`), el('span', { class: 'hint' }, ` · ${x.line_kind} · ${x.species}`)] });
            if (l && !chosen.some((c) => c.id === l.id)) { chosen.push({ id: l.id, code: l.code, name: l.name, role: 'parent' }); draw(); }
          } }, glyph('add'), ' Add a parent'));
      },
      buttons: [{ label: 'Cancel', kind: 'secondary' }, { label: 'Save', onClick: async () => {
        await api('PUT', `/lines/${rec.code}`, { parents: chosen.map((p) => ({ id: p.id, role: p.role })) });
        this.reload();
      } }],
    });
  },

  /* seed lots */

  lotFields(lot) {
    return [
      { name: 'generation', label: 'Generation', value: lot?.generation, placeholder: 'e.g. T2, F3, M3; empty for wild-type stocks' },
      { name: 'source', label: 'Source', value: lot?.source, placeholder: 'e.g. NASC N1092, from a colleague' },
      { name: 'harvested_on', label: 'Harvested on', type: 'date', value: lot?.harvested_on },
      { name: 'amount', label: 'Amount', value: lot?.amount, placeholder: 'e.g. 300 mg, ~2000 seeds' },
      { name: 'location', label: 'Kept in', value: lot?.location, placeholder: 'e.g. Freezer 2 / box 4 / A1' },
      { name: 'germination', label: 'Germination (%)', type: 'number', min: 0, max: 100, step: 'any', value: lot?.germination ?? '' },
      { name: 'zygosity', label: 'Zygosity', type: 'select', options: this.meta.zygosity, value: lot?.zygosity || '' },
      { name: 'notes', label: 'Notes', type: 'textarea', value: lot?.notes },
    ];
  },

  async newLot(line) {
    if (!line) {
      line = await picker({ title: 'A seed lot of which line?', placeholder: 'Search lines',
        search: async (q) => (await api('GET', `/lines?q=${encodeURIComponent(q)}`)).lines,
        describe: (x) => [el('b', {}, `${x.code} ${x.name}`), el('span', { class: 'hint' }, ` · ${x.line_kind} · ${x.species}`)] });
      if (!line) return;
    }
    formModal({
      title: `New seed lot of ${line.code} ${line.name}`,
      intro: 'Seeds from outside (a stock centre, a colleague) or found in a drawer. Seeds harvested from a plant here are added from that plant: Harvest.',
      fields: this.lotFields(null),
      submit: async (v) => {
        const { record } = await api('POST', '/lots', { ...v, line: line.code });
        location.hash = `lot=${record.code}`;
        toast(`Made ${record.code}`, 'success');
      },
    });
  },

  ancestry(rec) {
    const chain = [...(rec.ancestry || [])].reverse();
    if (!chain.length) return null;
    return el('div', { class: 'ancestry' }, el('span', { class: 'hint' }, 'From: '),
      chain.map((n, i) => [i ? el('span', { class: 'arrow' }, '→') : null, n.role && n.role !== 'parent' ? el('span', { class: 'role' }, n.role) : null, link(n)]),
      el('span', { class: 'arrow' }, '→'), el('b', {}, rec.code));
  },

  descendants(nodes) {
    if (!nodes?.length) return null;
    const item = (n) => el('li', {}, link(n), n.kind === 'lot' ? el('span', { class: 'hint' }, ` ${n.generation || ''}`) :
      el('span', { class: 'hint' }, ` ${n.status || ''}`), n.children?.length ? el('ul', {}, n.children.map(item)) : null);
    return el('ul', { class: 'tree' }, nodes.map(item));
  },

  lotView(rec) {
    return el('div', {},
      this.head(rec, `${rec.line?.name || ''} ${rec.generation || ''}`,
        [rec.did_not_germinate ? 'did not germinate' : null, rec.used_up ? 'used up' : null,
          rec.location && `kept in ${rec.location}`, rec.amount].filter(Boolean).join(' · '), [
          el('button', { class: 'btn btn-primary', onclick: () => this.sow(rec) }, glyph('plant'), ' Sow…'),
          el('button', { class: 'btn btn-secondary', onclick: () => this.segTest(rec) }, glyph('ratio'), ' Segregation test…'),
          el('button', { class: 'btn btn-secondary', onclick: () => formModal({
            title: `Edit ${rec.code}`,
            fields: [...(rec.plants.length ? [] : [{ name: 'line', label: 'Line (code)', value: rec.line?.code,
              hint: 'Correct it if the seeds were put in the wrong line. Possible until plants are sown from this lot.' }]),
            ...this.lotFields(rec), { name: 'used_up', label: 'Used up', type: 'checkbox', value: rec.used_up },
              { name: 'did_not_germinate', label: 'Did not germinate', type: 'checkbox', value: rec.did_not_germinate,
                hint: 'Sown, and nothing came up.' }],
            submit: async (v) => { await api('PUT', `/lots/${rec.code}`, v); this.reload(); },
          }) }, glyph('pencil'), ' Edit')]),
      this.ancestry(rec),
      this.facts([['Line', link(rec.line)], ['Generation', rec.generation], ['Harvested from', rec.from_plant ? link(rec.from_plant) : null],
        ['Father', rec.father_plant ? link(rec.father_plant) : null], ['Source', rec.source], ['Harvested on', euDate(rec.harvested_on)],
        ['Amount', rec.amount], ['Kept in', rec.location], ['Germination', rec.germination !== null ? `${rec.germination}%` : null],
        ['Zygosity', rec.zygosity], ['Made by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`]]),
      this.elabFact(rec),
      rec.notes ? el('p', { class: 'description' }, rec.notes) : null,
      this.section(`Segregation tests (${rec.seg_tests.length})`,
        rec.seg_tests.length ? el('table', { class: 'data' },
          el('thead', {}, el('tr', {}, ['Date', 'Selection', 'Resistant', 'Sensitive', '% R', 'Expected', 'χ²', 'p', 'Result', ''].map((h) => el('th', {}, h)))),
          el('tbody', {}, rec.seg_tests.map((t) => el('tr', { class: t.fits[t.expected].fits ? 'fit' : 'misfit' },
            el('td', {}, euDate(t.tested_on) || localTime(t.created_at).slice(0, 10)), el('td', {}, t.selection), el('td', {}, t.resistant),
            el('td', {}, t.sensitive), el('td', {}, t.share.split(' ')[0]), el('td', {}, t.expected),
            el('td', {}, t.fits[t.expected].chi2 ?? '—'), el('td', {}, t.fits[t.expected].p_text ?? '—'), el('td', { class: 'verdict' }, t.verdict),
            el('td', {}, el('button', { class: 'icon-btn', title: 'Remove this test', onclick: async () => {
              await api('DELETE', `/seg-tests/${t.id}`); this.reload();
            } }, glyph('trash')))))))
          : el('p', { class: 'hint' }, 'Count resistant and sensitive seedlings on a selection plate to see whether a T2 lot carries one insertion (3:1) or a T3 lot is homozygous.')),
      this.section(`Plants sown (${rec.plants.length})`,
        rec.plants.length ? el('div', { class: 'section-actions' },
          el('button', { class: 'btn btn-secondary btn-sm', title: 'One trait on many plants at once: the ticked ones, or all still growing',
            onclick: () => {
              const ticked = rec.plants.filter((p) => this.selected.has(p.code));
              const plants = ticked.length ? ticked : rec.plants.filter((p) => p.status === 'growing');
              this.scoreSheet(plants.length ? plants : rec.plants, rec.code);
            } }, glyph('ruler'), ' Score plants…')) : null,
        rec.plants.length ? this.pickTable(['', 'Code', '#', 'Status', 'Zygosity', 'Sown', 'Where', 'Treatment', 'Harvested into'], rec.plants.map((p) => p.code),
          el('tbody', {}, rec.plants.map((p) => el('tr', { class: 'clickable', onclick: () => { location.hash = `plant=${p.code}`; } },
            el('td', { class: 'pick' }, this.pick(p.code)), el('td', { class: 'code' }, p.code), el('td', {}, `#${p.number}`, p.selected ? [' ', glyph('star-filled')] : null),
            el('td', {}, p.status), el('td', {}, p.zygosity), el('td', {}, euDate(p.sown_on)),
            el('td', {}, [p.place, p.location].filter(Boolean).join(' · ')), el('td', {}, p.treatment),
            el('td', {}, p.harvested.map((h, i) => [i ? ', ' : '', link(h)])))))) : el('p', { class: 'hint' }, 'None sown yet.')),
      this.phenotypeSummary(rec),
      rec.descendants?.length ? this.section('Descendants', this.descendants(rec.descendants)) : null);
  },

  /**
   * Where the lot is in eLabJournal (Lab Stocks copies the lab's seed lots there): a link to its sample,
   * how it stands, and sending it now. Empty when the lab does not copy its seed lots, or Lab Stocks is away.
   */
  elabFact(rec) {
    const line = el('p', { class: 'elab-fact' });
    const stocks = async (method, path) => {
      const res = await fetch(`${SB.stocks}/api/elab/seed-lots/${encodeURIComponent(rec.code)}${path}`, { method, credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Lab Stocks: ${res.status}`);
      return data;
    };
    const draw = async () => {
      let e;
      try { e = (await stocks('GET', '')).elab; } catch (err) { return; }
      if (!e) { put(line); return; }
      const said = {
        sent: [[glyph('check'), ' sent'], ''], waiting: ['waiting to be sent', ''], 'not sent': ['not in eLab yet', ''],
        failed: ['not sent', ` (${e.error || 'eLab refused it'})`], archived: ['archived there', ' (used up or deleted here)'],
        'archived in eLab': ['archived in eLab', ' (by someone there): no longer sent. Restore it there (open it, then Restore), or send it again'],
      }[e.state] || [e.state, ''];
      const again = e.state === 'archived in eLab';
      const send = e.state === 'archived' ? null : el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.5rem',
        title: again ? 'If it was restored in eLab, it goes on following changes here; if not, a new sample is made'
          : 'Send it to eLab now, not at the next round (every few minutes)',
        onclick: async (ev) => {
          ev.target.disabled = true;
          let res;
          try { res = await stocks('POST', '/send'); } catch (err) { toast(err.message, 'error', 6000); ev.target.disabled = false; return; }
          toast(again ? (res.restored ? 'Restored in eLab: changes go to it again' : 'A new sample is being made in eLab')
            : 'Sending to eLabJournal', 'success', 5000);
          setTimeout(draw, 8000);
        } }, again ? 'Send to eLab again' : [glyph('refresh'), ' Send to eLab now']);
      const link = e.url ? el('a', { href: e.url, target: '_blank', rel: 'noopener', title: 'Open its sample in eLab' }, `sample ${e.sample_id} `, glyph('external')) : null;
      line.classList.toggle('elab-failed', e.state === 'failed');
      put(line, glyph('link'), ' In eLabJournal: ', link, link ? ' · ' : '', el('b', {}, said[0]), said[1], send);
    };
    draw();
    return line;
  },

  async sow(rec) {
    const places = await this.loadPlaces();
    formModal({
      title: `Sow from ${rec.code}`,
      intro: 'Plants are numbered on from any sown before, and each gets a code for its label.',
      fields: [{ name: 'count', label: 'How many plants', type: 'number', min: 1, max: 500, value: 12 },
        { name: 'sown_on', label: 'Sown on', type: 'date', value: today() },
        this.placeField(places, rec.lab, ''),
        { name: 'location', label: 'Position', placeholder: 'e.g. shelf 2, tray B' },
        { name: 'treatment', label: 'Treatment', list: 'treatments', placeholder: 'e.g. control, drought, 10 µM ABA',
          hint: 'Plants under one treatment are compared with those under another in the phenotype summary.' }],
      label: 'Sow',
      submit: async (v) => {
        const res = await api('POST', `/lots/${rec.code}/sow`, v);
        toast(`Sowed ${res.plants} plant${res.plants > 1 ? 's' : ''}`, 'success');
        this.reload();
      },
    });
  },

  segTest(rec) {
    let result;
    modal({
      title: `Segregation test on ${rec.code}`,
      build: (body) => {
        const f = {
          tested_on: el('input', { type: 'date', value: today() }),
          selection: el('input', { type: 'text', placeholder: 'e.g. Basta, kanamycin, hygromycin, GFP' }),
          resistant: el('input', { type: 'number', min: 0, placeholder: '0' }),
          sensitive: el('input', { type: 'number', min: 0, placeholder: '0' }),
          expected: el('select', {}, [['3:1', '3:1 — one insertion (T2)'], ['15:1', '15:1 — two unlinked insertions'], ['1:0', 'All resistant — homozygous (T3)']]
            .map(([v, t]) => el('option', { value: v, selected: v === (rec.generation === 'T3' ? '1:0' : '3:1') }, t))),
          notes: el('textarea', { rows: 2 }),
        };
        result = el('div', { class: 'seg-result' });
        let ticket = 0;
        const calc = async () => {
          const mine = ++ticket;
          const r = +f.resistant.value || 0; const s = +f.sensitive.value || 0;
          if (!r && !s) { put(result, el('span', { class: 'hint' }, 'Enter the counts to see the test.')); return; }
          const a = await api('GET', `/segregation?resistant=${r}&sensitive=${s}&expected=${f.expected.value}`);
          if (mine !== ticket) return;
          put(result, el('div', { class: a.fits[f.expected.value].fits ? 'fit' : 'misfit' }, a.verdict),
            el('div', { class: 'hint' }, `${a.n} seedlings, ${a.share}. `,
              Object.values(a.fits).filter((x) => x.p !== null).map((x) => `${x.ratio}: p ${x.p_text.startsWith('<') ? '' : '= '}${x.p_text}`).join(' · ')));
        };
        for (const key of ['resistant', 'sensitive', 'expected']) f[key].addEventListener('input', calc);
        body.append(el('p', { class: 'hint' }, 'Seedlings on the selection plate. The χ² test (1 degree of freedom) says whether the counts fit the ratio expected; p below 0.05 means they do not.'),
          ...[['Tested on', 'tested_on'], ['Selection', 'selection'], ['Resistant', 'resistant'], ['Sensitive', 'sensitive'], ['Expected', 'expected'], ['Notes', 'notes']]
            .map(([label, key]) => el('label', { class: 'field' }, el('span', { class: 'field-label' }, label), f[key])), result);
        this._seg = f;
        calc();
        setTimeout(() => f.resistant.focus(), 0);
      },
      buttons: [{ label: 'Cancel', kind: 'secondary' }, { label: 'Save', onClick: async () => {
        const f = this._seg;
        await api('POST', `/lots/${rec.code}/seg-tests`, Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.value])));
        this.reload();
      } }],
    });
  },

  /* plants */

  plantView(rec) {
    return el('div', {},
      this.head(rec, `${rec.line?.name || ''} #${rec.number}`,
        [[rec.lot?.generation, rec.status, rec.zygosity, rec.place?.name && `in ${rec.place.name}`, rec.location && `at ${rec.location}`,
          rec.treatment].filter(Boolean).join(' · '), rec.selected ? [' · ', glyph('star-filled'), ' selected'] : null], [
          el('button', { class: 'btn btn-primary', onclick: () => this.harvest(rec) }, glyph('seedlot'), ' Harvest…'),
          el('button', { class: 'btn btn-secondary', onclick: () => this.cross(rec) }, '✕ Cross with…'),
          el('button', { class: 'btn btn-secondary', title: 'Make this plant the founder of a line of its own, e.g. an independent T1 transformant',
            onclick: () => this.foundLine(rec) }, glyph('line'), ' Found a line…'),
          rec.mine ? el('button', { class: 'btn btn-secondary', title: 'It died, or was thrown away: it leaves the Growing page',
            onclick: () => this.markPlants([rec], () => this.reload()) }, 'Mark as…') : null,
          el('button', { class: 'btn btn-secondary', onclick: async () => formModal({
            title: `Edit ${rec.code}`,
            fields: [{ name: 'status', label: 'Status', type: 'select', options: this.meta.plant_status, value: rec.status },
              { name: 'zygosity', label: 'Zygosity', type: 'select', options: this.meta.zygosity, value: rec.zygosity },
              { name: 'selected', label: 'Selected (★, a keeper)', type: 'checkbox', value: rec.selected },
              { name: 'sown_on', label: 'Sown on', type: 'date', value: rec.sown_on },
              this.placeField(await this.loadPlaces(), rec.lab, rec.place?.id || ''),
              { name: 'location', label: 'Position', value: rec.location },
              { name: 'treatment', label: 'Treatment', list: 'treatments', value: rec.treatment },
              { name: 'notes', label: 'Notes', type: 'textarea', value: rec.notes }],
            submit: async (v) => { await api('PUT', `/plants/${rec.code}`, v); this.reload(); },
          }) }, glyph('pencil'), ' Edit')]),
      this.ancestry(rec),
      this.facts([['Line', link(rec.line)], ['Sown from', link(rec.lot)], ['Number', `#${rec.number}`], ['Sown on', euDate(rec.sown_on)],
        ['Age', daysSince(rec.sown_on) !== null && rec.status === 'growing' ? `day ${daysSince(rec.sown_on)}` : null],
        ['Grows in', rec.place ? [rec.place.name, el('span', { class: 'hint' }, ` ${rec.place.kind}${rec.place.conditions ? `, ${rec.place.conditions}` : ''}`)] : null],
        ['Position', rec.location], ['Treatment', rec.treatment], ['Status', rec.status], ['Zygosity', rec.zygosity], ['Selected', rec.selected ? [glyph('star-filled'), ' a keeper'] : null],
        ['Made by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`]]),
      rec.notes ? el('p', { class: 'description' }, rec.notes) : null,
      rec.harvested.length ? this.section('Seeds from this plant', el('p', {}, rec.harvested.map((h, i) => [i ? ', ' : '', link(h), el('span', { class: 'hint' }, ` ${h.generation} `)]))) : null,
      rec.siblings.length ? this.section(`Others sown from ${rec.lot.code}`, el('div', { class: 'chips' }, rec.siblings.map((s) => el('a', {
        class: `chip ${s.status === 'harvested' ? 'chip-done' : ''}`, href: `#plant=${s.code}` }, `#${s.number} ${s.status}`)))) : null);
  },

  harvest(rec) {
    formModal({
      title: `Harvest ${rec.code} (${rec.line?.name} #${rec.number})`,
      intro: 'A new seed lot from this one plant. The plant is marked harvested. See Help for transformations and bulk harvests.',
      fields: [{ name: 'into', label: 'Seeds belong to', type: 'select', value: '', options: [
        ['', `${rec.line?.code} ${rec.line?.name}: this plant's own line`],
        ['other', 'Another line: this plant was transformed (dipped), its seeds are T1 of a transgenic line…']] },
        { name: 'generation', label: 'Generation', value: rec.next_generation, placeholder: 'e.g. T3', hint: 'Suggested: one on from the lot it was sown from. T1 for seeds of a dipped plant.' },
        { name: 'harvested_on', label: 'Harvested on', type: 'date', value: today() },
        { name: 'amount', label: 'Amount', placeholder: 'e.g. 200 mg' },
        { name: 'location', label: 'Kept in', placeholder: 'e.g. Freezer 2 / box 5 / C3' },
        { name: 'notes', label: 'Notes', type: 'textarea' }],
      label: 'Harvest',
      submit: async (v) => {
        const { into, ...data } = v;
        if (into === 'other') {
          const line = await picker({ title: 'Which transgenic line are these seeds?', placeholder: 'Search lines, e.g. 35S:GFP',
            search: async (q) => (await api('GET', `/lines?q=${encodeURIComponent(q)}`)).lines.filter((x) => x.code !== rec.line?.code),
            describe: (x) => [el('b', {}, `${x.code} ${x.name}`), el('span', { class: 'hint' }, ` · ${x.line_kind}${x.plasmids ? ` · ${x.plasmids}` : ''}`)] });
          if (!line) return false;
          data.line = line.code;
          // The generation suggested was this plant's own; a dipped plant's seeds are T1.
          if (data.generation === rec.next_generation) data.generation = 'T1';
        }
        const { record } = await api('POST', `/plants/${rec.code}/harvest`, data);
        toast(`Harvested into ${record.code}`, 'success');
        location.hash = `lot=${record.code}`;
      },
    });
  },

  async cross(rec) {
    const father = await picker({ title: `Cross ${rec.code} (mother) with…`, placeholder: 'Search plants for the father (pollen donor)',
      search: async (q) => (await api('GET', `/plants?q=${encodeURIComponent(q)}`)).plants.filter((p) => p.code !== rec.code && p.status === 'growing'),
      describe: (p) => [el('b', {}, `${p.code} ${p.line} #${p.number}`), el('span', { class: 'hint' }, ` · ${p.lot} ${p.generation} · ${p.location || ''}`)] });
    if (!father) return;
    formModal({
      title: `${rec.line?.name} #${rec.number} ♀ × ${father.line} #${father.number} ♂`,
      intro: 'A new line (a cross of the two lines, carrying both lines\' plasmids) and its F1 seed lot, from the mother.',
      fields: [{ name: 'name', label: 'Name of the cross', value: `${rec.line?.name} × ${father.line}` },
        { name: 'harvested_on', label: 'Harvested on', type: 'date', value: today() },
        { name: 'amount', label: 'Amount', placeholder: 'e.g. 1 silique, 30 seeds' },
        { name: 'location', label: 'Kept in' }],
      label: 'Cross',
      submit: async (v) => {
        const { record } = await api('POST', `/plants/${rec.code}/cross`, { ...v, father: father.code });
        toast(`Made ${record.line.code} and its F1 lot ${record.code}`, 'success', 5000);
        location.hash = `lot=${record.code}`;
      },
    });
  },

  foundLine(rec) {
    formModal({
      title: `Found a line from ${rec.code}`,
      intro: 'Each T1 transformant is an independent insertion: it becomes a line of its own, with the plasmids of the line it came from. Seeds harvested from this plant afterwards belong to the new line.',
      fields: [{ name: 'name', label: 'Name', value: `${rec.line?.name}-${rec.number}` },
        { name: 'kind', label: 'Kind', type: 'select', options: this.meta.kinds, value: 'transgenic' }],
      label: 'Found the line',
      submit: async (v) => {
        const { record } = await api('POST', `/plants/${rec.code}/found-line`, v);
        toast(`Made line ${record.code} ${record.name}`, 'success');
        this.reload();
      },
    });
  },

  /* growing: places, the Growing page, moving and marking many plants -------------- */

  async loadPlaces() {
    this.places = (await api('GET', '/places')).places;
    return this.places;
  },

  /** A choice of this lab's places (and none), for sowing or moving plants. */
  placeField(places, lab, value) {
    const own = places.filter((p) => !lab || p.lab.toLowerCase() === String(lab).toLowerCase());
    return { name: 'place', label: 'Grows in', type: 'select', value,
      options: [['', own.length ? '— no place —' : '— no places yet —'], ...own.map((p) => [p.id, `${p.name} (${p.kind})`])],
      hint: own.length ? null : 'Add your growth chambers and greenhouses on the Growing page (Places…).' };
  },

  async showGrowing() {
    const main = document.getElementById('main');
    let data;
    try { data = await api('GET', '/growing'); } catch (err) { put(main, el('p', { class: 'empty' }, err.message)); return; }
    this.places = data.places;
    const placeOf = Object.fromEntries(data.places.map((p) => [p.id, p]));
    // Plants sown together (one lot, one day, one treatment, one position) are one row.
    const batches = new Map();
    for (const p of data.plants) {
      const key = [p.place || '', p.lot, p.sown_on || '', p.treatment, p.location].join('|');
      if (!batches.has(key)) batches.set(key, { ...p, key, place: p.place || '', plants: [] });
      batches.get(key).plants.push(p);
    }
    // What is chosen is plants, by code: a whole sowing is every plant of its row, and a row can be
    // opened to pick plants within it one by one.
    const chosen = this.growChosen || (this.growChosen = new Set());
    const query = el('input', { type: 'search', class: 'list-search', value: this.q_growing || '',
      placeholder: 'Filter by line, seed lot, treatment or position' });
    const body = el('div', {});
    const count = el('span', { class: 'hint' });
    const plantsChosen = () => [...batches.values()].flatMap((b) => b.plants).filter((p) => chosen.has(p.code));
    const pickable = (b) => (b.mine ? b.plants : []);
    const setPicked = (plants, on) => { for (const p of plants) { if (on) chosen.add(p.code); else chosen.delete(p.code); } };
    const countPicked = (plants) => plants.filter((p) => chosen.has(p.code)).length;
    const act = (label, title, handler, primary = false) => el('button', { class: `btn ${primary ? 'btn-primary' : 'btn-secondary'} needs-choice`,
      title, onclick: () => { const plants = plantsChosen(); if (plants.length) handler(plants); } }, label);
    const actions = el('div', { class: 'grow-actions' },
      act([glyph('ruler'), ' Score…'], 'Record one trait on every plant chosen', (plants) => this.scoreSheet(plants, `${plants.length} plants`, () => this.showGrowing()), true),
      act('Move…', 'Move the plants chosen to another place or position', (plants) => this.movePlants(plants)),
      act('Treatment…', 'Set the treatment of the plants chosen', (plants) => formModal({
        title: `Treatment of ${plants.length} plant${plants.length > 1 ? 's' : ''}`,
        fields: [{ name: 'treatment', label: 'Treatment', list: 'treatments', value: plants[0].treatment }],
        submit: async (v) => { await api('POST', '/plants/change', { plants: plants.map((p) => p.code), ...v }); this.showGrowing(); },
      })),
      act('Mark as…', 'Discarded, dead, or harvested', (plants) => this.markPlants(plants, () => this.showGrowing())),
      act([glyph('label'), ' Labels'], 'Labels for the plants chosen', (plants) => this.openLabels(plants.map((p) => p.code))),
      count);
    const sync = () => {
      const n = plantsChosen().length;
      count.textContent = n ? `${n} plant${n > 1 ? 's' : ''} chosen` : 'Tick a row for its plants, or open it to pick them one by one';
      for (const b of actions.querySelectorAll('.needs-choice')) b.disabled = !n;
    };
    const draw = () => {
      this.q_growing = query.value;
      const q = query.value.trim().toLowerCase();
      const shown = [...batches.values()].filter((b) => !q || [b.line, b.line_code, b.lot, b.generation, b.treatment, b.location]
        .some((v) => String(v || '').toLowerCase().includes(q)));
      const groups = new Map([...data.places.filter((p) => p.growing).map((p) => [p.id, []]), ['', []]]);
      for (const b of shown) (groups.get(b.place) || groups.get('')).push(b);
      const sections = [...groups.entries()].filter(([, list]) => list.length).map(([id, list]) => {
        const place = placeOf[id];
        const here = list.flatMap(pickable);
        const all = el('input', { type: 'checkbox', title: 'Choose every plant here', 'aria-label': 'Choose every plant here',
          onchange: (e) => { setPicked(here, e.target.checked); draw(); } });
        const n = countPicked(here);
        all.checked = n > 0 && n === here.length; all.indeterminate = n > 0 && n < here.length;
        all.disabled = !here.length;
        return el('section', { class: 'place-card' },
          el('div', { class: 'place-head' }, el('h2', {}, place ? place.name : 'No place recorded'),
            place ? el('span', { class: 'chip' }, place.kind) : null, place ? this.labTag(place.lab) : null,
            place?.conditions ? el('span', { class: 'hint' }, place.conditions) : null,
            el('span', { class: 'hint place-count' }, `${list.reduce((s, b) => s + b.plants.length, 0)} plants`)),
          el('table', { class: 'data' },
            el('thead', {}, el('tr', {}, el('th', { class: 'pick' }, all), ['Line', 'Seed lot', 'Plants', 'Sown', 'Age', 'Treatment', 'Position'].map((h) => el('th', {}, h)))),
            el('tbody', {}, list.map((b) => {
              const open = this.growOpen?.has(b.key);
              const nums = b.plants.map((p) => p.number);
              const mine = pickable(b);
              const picked = countPicked(mine);
              const box = el('input', { type: 'checkbox', title: 'Choose every plant of this sowing',
                checked: picked > 0 && picked === mine.length, onclick: (e) => e.stopPropagation(),
                onchange: (e) => { setPicked(mine, e.target.checked); draw(); } });
              box.indeterminate = picked > 0 && picked < mine.length;
              return [el('tr', { class: `clickable ${picked ? 'chosen' : ''}`, title: 'Show its plants',
                onclick: () => { this.growOpen = this.growOpen || new Set(); if (open) this.growOpen.delete(b.key); else this.growOpen.add(b.key); draw(); } },
              el('td', { class: 'pick' }, b.mine ? box : null),
              el('td', {}, el('a', { href: `#line=${b.line_code}`, onclick: (e) => e.stopPropagation() }, b.line), this.labTag(b.lab)),
              el('td', {}, el('a', { href: `#lot=${b.lot}`, onclick: (e) => e.stopPropagation() }, b.lot), el('span', { class: 'hint' }, ` ${b.generation || ''}`)),
              el('td', {}, `${b.plants.length} (#${Math.min(...nums)}${nums.length > 1 ? `–#${Math.max(...nums)}` : ''})`,
                picked && picked < mine.length ? el('span', { class: 'hint' }, ` · ${picked} chosen`) : null),
              el('td', {}, euDate(b.sown_on) || '—'),
              el('td', {}, daysSince(b.sown_on) !== null ? `day ${daysSince(b.sown_on)}` : '—'),
              el('td', {}, b.treatment || el('span', { class: 'hint' }, '—')),
              el('td', {}, b.location)),
              // Opened: every plant of the sowing, each one choosable on its own, so a single dead
              // seedling can be marked without its neighbours.
              open ? el('tr', { class: 'batch-plants' }, el('td', {}), el('td', { colspan: 7 }, el('div', { class: 'chips' },
                b.plants.map((p) => (b.mine
                  ? el('label', { class: `chip chip-pick ${chosen.has(p.code) ? 'chosen' : ''}`, title: `Choose plant #${p.number}` },
                    el('input', { type: 'checkbox', checked: chosen.has(p.code),
                      onchange: (e) => { setPicked([p], e.target.checked); draw(); } }),
                    el('a', { href: `#plant=${p.code}`, onclick: (e) => e.stopPropagation() }, `#${p.number}`, p.selected ? [' ', glyph('star-filled')] : null))
                  : el('a', { class: 'chip', href: `#plant=${p.code}` }, `#${p.number}`, p.selected ? [' ', glyph('star-filled')] : null)))))) : null];
            }))));
      });
      put(body, sections.length ? sections : el('div', { class: 'empty' },
        el('p', {}, data.plants.length ? 'Nothing matches.' : 'Nothing is growing.'),
        el('p', {}, 'Sow plants from a seed lot (Sow…) and choose where they grow; they are listed here until harvested, discarded or dead.')));
      sync();
    };
    let timer;
    query.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 150); });
    put(main,
      el('div', { class: 'page-head' }, el('h1', {}, glyph('plant'), ' Growing'),
        el('span', { class: 'actions' }, el('button', { class: 'btn btn-secondary', onclick: () => this.managePlaces() }, glyph('lab'), ' Places…'))),
      el('p', { class: 'hint' }, 'Every plant still growing, by where it grows; plants sown together are one row (open it for its plants). ',
        'Tick a row to act on all its plants, or open it and tick just the ones you mean.'),
      actions, query, body);
    draw();
  },

  /** A plant, or several, marked dead, discarded or harvested: they leave the Growing page. */
  markPlants(plants, done) {
    const one = plants.length === 1;
    formModal({
      title: one ? `Mark ${plants[0].code}` : `Mark ${plants.length} plants`,
      intro: `${one ? 'It leaves' : 'They leave'} the Growing page. To keep a plant's seeds as a seed lot, `
        + 'use Harvest on the plant itself instead.',
      fields: [{ name: 'status', label: 'Now', type: 'select',
        options: this.meta.plant_status.filter((s) => s !== 'growing'), value: 'discarded' }],
      submit: async (v) => { await api('POST', '/plants/change', { plants: plants.map((p) => p.code), ...v }); done(); },
    });
  },

  movePlants(plants) {
    const labs = [...new Set(plants.map((p) => p.lab.toLowerCase()))];
    formModal({
      title: `Move ${plants.length} plant${plants.length > 1 ? 's' : ''}`,
      intro: labs.length > 1 ? 'These plants belong to different labs: a place of one lab cannot hold another\'s.' : null,
      fields: [this.placeField(this.places || [], plants[0].lab, plants[0].place || ''),
        { name: 'location', label: 'Position', placeholder: 'leave empty to keep each plant\'s', value: '' }],
      label: 'Move',
      submit: async (v) => {
        const body = { plants: plants.map((p) => p.code), place: v.place };
        if (v.location) body.location = v.location;
        await api('POST', '/plants/change', body);
        toast(`Moved ${plants.length} plant${plants.length > 1 ? 's' : ''}`, 'success');
        this.showGrowing();
      },
    });
  },

  async managePlaces() {
    await this.loadPlaces();
    modal({
      title: 'Places',
      wide: true,
      onClose: () => { if (location.hash === '#growing') this.showGrowing(); },
      build: (body) => {
        const list = el('div', {});
        const draw = () => put(list, this.places.length ? el('table', { class: 'data' },
          el('thead', {}, el('tr', {}, ['Name', 'Kind', 'Conditions', 'Growing', ''].map((h) => el('th', {}, h)))),
          el('tbody', {}, this.places.map((p) => el('tr', {},
            el('td', {}, el('b', {}, p.name), this.meta.labs.length > 1 && this.ownLab(p.lab) ? el('span', { class: 'hint' }, ` ${p.lab}`) : null),
            el('td', {}, p.kind), el('td', {}, p.conditions), el('td', {}, p.growing),
            el('td', { class: 'row-actions' }, p.mine === false ? this.labTag(p.lab) : [
              el('button', { class: 'icon-btn', title: 'Change', onclick: () => edit(p) }, glyph('pencil')),
              el('button', { class: 'icon-btn', title: p.growing ? 'Plants grow here: move them first' : 'Take off the list', disabled: !!p.growing,
                onclick: async () => { this.places = (await api('DELETE', `/places/${p.id}`)).places; draw(); } }, glyph('trash'))])))))
          : el('p', { class: 'hint' }, 'No places yet. Add your growth chambers, greenhouses and rooms, with their conditions.'));
        const f = { name: el('input', { placeholder: 'e.g. Chamber 3, Greenhouse B' }),
          kind: el('select', {}, this.meta.place_kinds.map((k) => el('option', { value: k }, k))),
          conditions: el('input', { placeholder: 'e.g. 16 h light, 22 °C, 60% humidity' }) };
        let editing = null;
        const save = el('button', { class: 'btn btn-primary', onclick: async () => {
          const v = { name: f.name.value.trim(), kind: f.kind.value, conditions: f.conditions.value.trim() };
          try {
            this.places = (editing ? await api('PUT', `/places/${editing.id}`, v)
              : await api('POST', '/places', { ...v, lab: this.chosenLab })).places;
          } catch (err) { toast(err.message, 'error'); return; }
          editing = null; f.name.value = ''; f.conditions.value = ''; save.replaceChildren(glyph('add'), ' Add'); draw();
        } }, glyph('add'), ' Add');
        const edit = (p) => { editing = p; f.name.value = p.name; f.kind.value = p.kind; f.conditions.value = p.conditions; save.textContent = 'Save'; f.name.focus(); };
        draw();
        body.append(list, el('div', { class: 'place-form' },
          el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Name'), f.name),
          el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Kind'), f.kind),
          el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Conditions'), f.conditions), save));
      },
      buttons: [{ label: 'Done', kind: 'secondary' }],
    });
  },

  /* scoring and phenotype summaries --------------------------------------------------- */

  /** One trait on many plants: a row each, Enter moves down. */
  scoreSheet(plants, what, after) {
    const head = { trait: el('input', { list: 'traits', placeholder: 'e.g. height, flowering time' }),
      unit: el('input', { list: 'units', placeholder: 'cm, days… (for numbers)' }),
      observed_on: el('input', { type: 'date', value: today() }) };
    const rows = plants.map((p) => ({ p, value: el('input', { class: 'score-value' }), notes: el('input', { class: 'score-notes' }) }));
    rows.forEach((row, i) => row.value.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); (rows[i + 1]?.value || head.trait).focus(); }
    }));
    modal({
      title: `Score ${what}`,
      wide: true,
      build: (body) => {
        body.append(el('div', { class: 'score-head' },
          el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Trait'), head.trait),
          el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Unit'), head.unit),
          el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Date'), head.observed_on)),
        el('p', { class: 'hint' }, 'A value per plant (Enter goes to the next); plants left empty are skipped.'),
        el('div', { class: 'score-table' }, el('table', { class: 'data' },
          el('thead', {}, el('tr', {}, ['Plant', 'Line', 'Treatment', 'Value', 'Notes'].map((h) => el('th', {}, h)))),
          el('tbody', {}, rows.map(({ p, value, notes }) => el('tr', {},
            el('td', { class: 'code' }, `${p.code} `, el('span', { class: 'hint' }, `#${p.number}`)),
            el('td', {}, p.line || ''), el('td', {}, p.treatment || ''), el('td', {}, value), el('td', {}, notes)))))));
        setTimeout(() => head.trait.focus(), 0);
      },
      buttons: [{ label: 'Cancel', kind: 'secondary' }, { label: 'Save', onClick: async () => {
        const res = await api('POST', '/score', { trait: head.trait.value.trim(), unit: head.unit.value.trim(), observed_on: head.observed_on.value,
          values: rows.map(({ p, value, notes }) => ({ plant: p.code, value: value.value.trim(), notes: notes.value.trim() })) });
        toast(`Recorded ${res.recorded} observation${res.recorded > 1 ? 's' : ''}`, 'success');
        if (after) after(); else this.reload();
      } }],
    });
  },

  /** What was seen on a lot's or line's plants, by trait and treatment; loaded after the page. */
  phenotypeSummary(rec) {
    const box = el('div', {}, el('p', { class: 'hint' }, 'Loading…'));
    const section = this.section('Phenotype summary', box);
    api('GET', `/${rec.kind}/${encodeURIComponent(rec.code)}/phenotypes`).then((data) => {
      if (!data.count) {
        put(box, el('p', { class: 'hint' }, `Nothing recorded on its plants yet. Score them (Score plants… on a seed lot, or on the Growing page) to compare treatments here.`));
        return;
      }
      const rows = [];
      for (const t of data.summary) {
        t.groups.forEach((g, i) => rows.push(el('tr', {},
          el('td', {}, i ? '' : el('b', {}, t.trait), i || !t.unit ? '' : el('span', { class: 'hint' }, ` (${t.unit})`)),
          el('td', {}, g.treatment || el('span', { class: 'hint' }, 'none recorded')),
          el('td', { class: 'num' }, g.n),
          el('td', {}, g.mean !== undefined
            ? [el('b', {}, fmt(g.mean)), g.sd !== null ? ` ± ${fmt(g.sd)}` : '', el('span', { class: 'hint' },
              ` ${t.unit}${g.measured > 1 ? ` · ${fmt(g.min)}–${fmt(g.max)}` : ''}${g.measured < g.n ? ` · ${g.n - g.measured} not numbers` : ''}`)]
            : g.counts.map(([v, n], j) => [j ? ' · ' : '', v, el('span', { class: 'hint' }, ` ×${n}`)])))));
      }
      put(box, el('table', { class: 'data summary' },
        el('thead', {}, el('tr', {}, ['Trait', 'Treatment', 'n', 'Mean ± SD (range), or values seen'].map((h) => el('th', {}, h)))),
        el('tbody', {}, rows)),
      el('p', { class: 'hint' }, `${data.count} observation${data.count > 1 ? 's' : ''}${rec.kind === 'line' ? ' on plants of all its seed lots' : ' on its plants'}. `,
        el('a', { href: url(`/api/${rec.kind}/${encodeURIComponent(rec.code)}/phenotypes.csv`) }, 'Download all as CSV'),
        ' (one row per observation, for R or Excel).'));
    }).catch((err) => put(box, el('p', { class: 'hint' }, err.message)));
    return section;
  },

  /* a family tree, across the suite --------------------------------------------------- */

  async showTree(kind, ident) {
    const main = document.getElementById('main');
    let t;
    try { t = await api('GET', `/tree/${kind}/${encodeURIComponent(ident)}`); } catch (err) {
      put(main, el('p', { class: 'empty' }, err.message)); return;
    }
    const pages = (list) => (list?.length ? el('span', { class: 'pages' }, glyph('notebook'),
      list.slice(0, 3).map((m, i) => [i ? ', ' : ' ', el('a', { href: `${SB.notebook}/#note=${m.id}`, target: '_blank', rel: 'noopener' }, m.title)]),
      list.length > 3 ? el('span', { class: 'hint' }, ` and ${list.length - 3} more`) : null) : null);
    const node = (n) => {
      if (n.hidden) return el('li', {}, el('span', { class: 'hint' }, `${n.code} (another lab's)`));
      const about = n.kind === 'line' ? [n.line_kind, n.role && `(${n.role})`]
        : n.kind === 'lot' ? [n.generation, n.did_not_germinate ? 'did not germinate' : n.used_up && 'used up']
        : [n.status, n.selected && glyph('star-filled'), n.treatment];
      const kids = [...(n.lots || []), ...(n.plants || []), ...(n.lines || [])];
      const others = Object.entries(n.others || {});
      return el('li', { class: n.focus ? 'tree-focus' : '' }, link(n), el('span', { class: 'hint' }, about.filter(Boolean).map((a) => [' ', a])),
        n.ref ? el('span', { class: 'hint' }, ' (shown above)') : null, pages(n.mentions),
        kids.length || others.length ? el('ul', {}, kids.map(node), others.length ? el('li', { class: 'hint' },
          `+ ${others.reduce((s, [, c]) => s + c, 0)} more plants: ${others.map(([st, c]) => `${c} ${st}`).join(', ')}`) : null) : null);
    };
    const pedigree = (n) => el('li', { class: n.code === t.focus.code ? 'tree-focus' : '' }, n.role ? el('span', { class: 'role' }, n.role) : null, link(n),
      el('span', { class: 'hint' }, ` ${n.line_kind || ''}`), pages(n.mentions),
      n.parents?.length ? el('ul', {}, n.parents.map(pedigree)) : null);
    const construct = (c) => el('div', { class: 'construct' },
      el('div', { class: 'construct-head' }, glyph('plasmid'), ' ',
        c.opens ? el('a', { href: `${SB.editor}/editor?open=${encodeURIComponent(c.id)}`, target: '_blank', rel: 'noopener' }, el('b', {}, c.name), ' ', glyph('external'))
          : el('b', {}, c.name),
        el('span', { class: 'hint' }, c.length ? ` ${c.length.toLocaleString()} bp` : '', c.confirmed ? [' · ', glyph('check'), ' sequence confirmed'] : '',
          c.missing ? ' · no longer in the Sequence Editor' : ''),
        t.focus.kind !== 'plasmid' ? el('a', { class: 'btn btn-secondary btn-sm', href: `#tree=plasmid:${c.id}`, title: 'Every line made with this plasmid' }, 'Its whole tree') : null),
      pages(c.mentions) ? el('div', {}, pages(c.mentions)) : null,
      c.carried_by.length && t.focus.kind !== 'plasmid' ? el('div', { class: 'hint' }, 'Carried by ',
        c.carried_by.map((l, i) => [i ? ', ' : '', el('a', { href: `#line=${l.code}` }, `${l.code} ${l.name}`)])) : null,
      el('div', { class: 'stocks' }, el('span', { class: 'hint' }, 'Glycerol stocks: '),
        c.stocks.length ? c.stocks.map((s) => el('span', { class: 'stock' },
          el('a', { href: `${SB.stocks}/#glycerol=${encodeURIComponent(s.code)}`, target: '_blank', rel: 'noopener' }, glyph('stocks'), ` ${s.code}`),
          el('span', { class: 'hint' }, ` ${[s.clone && `clone ${s.clone}`, s.host, s.location, s.status].filter(Boolean).join(' · ')}`), pages(s.mentions)))
          : el('span', { class: 'hint' }, 'none in Lab Stocks')));
    const title = t.focus.kind === 'plasmid' ? t.focus.name : t.focus.code;
    const back = t.focus.kind === 'plasmid' ? null : el('a', { href: `#${t.focus.kind}=${t.focus.code}` }, glyph(ICON[t.focus.kind]), ` Back to ${t.focus.code}`);
    put(main,
      el('div', { class: 'record-head' }, el('div', {}, el('div', { class: 'crumbs' }, back),
        el('h1', {}, glyph('link'), ' Family tree of ', title),
        el('div', { class: 'hint' }, 'Where it came from and what came of it, across the Sequence Editor, Lab Stocks and the seed bank, ',
          'with the notebook pages about each step you can open.'))),
      t.constructs.length ? this.section(t.focus.kind === 'plasmid' ? 'The plasmid' : 'Constructs', t.constructs.map(construct))
        : t.focus.kind !== 'plasmid' ? this.section('Constructs', el('p', { class: 'hint' }, 'No plasmid recorded on this line or the lines it came from.')) : null,
      t.pedigree?.parents?.length || t.chain.length ? this.section('Came from',
        t.pedigree?.parents?.length ? el('ul', { class: 'tree' }, pedigree(t.pedigree)) : null,
        t.chain.length ? el('div', { class: 'ancestry' }, el('span', { class: 'hint' }, 'Seeds: '),
          t.chain.map((n, i) => [i ? el('span', { class: 'arrow' }, '→') : null, n.role && n.role !== 'parent' ? el('span', { class: 'role' }, n.role) : null, link(n), pages(n.mentions)]),
          el('span', { class: 'arrow' }, '→'), el('b', {}, t.focus.code)) : null) : null,
      this.section(t.focus.kind === 'plasmid' ? 'Lines made with it' : 'Led to',
        t.descendants.length ? el('ul', { class: 'tree family' }, t.descendants.map(node))
          : el('p', { class: 'hint' }, t.focus.kind === 'plasmid' ? 'No line in the seed bank carries it yet (a line\'s Change plasmids… records it).' : 'Nothing yet.'),
        t.truncated ? el('p', { class: 'hint' }, 'A large tree: only its first few hundred steps are shown. Open a record further down for the rest.') : null));
  },

  /* phenotypes, files, mentions, history ------------------------------------------ */

  observations(rec) {
    const add = () => {
      let files = [];
      formModal({
        title: `Observation on ${rec.code}`,
        fields: [{ name: 'observed_on', label: 'Date', type: 'date', value: today() },
          { name: 'trait', label: 'Trait', list: 'traits', placeholder: 'e.g. flowering time, leaf colour, GFP' },
          { name: 'value', label: 'Value', placeholder: 'e.g. 24, pale, strong' },
          { name: 'unit', label: 'Unit', list: 'units', placeholder: 'for a measurement: cm, days, leaves…',
            hint: 'A number with a unit is summed up (mean, spread) with others of the same trait.' },
          { name: 'notes', label: 'Notes', type: 'textarea' }],
        submit: async (v) => {
          const { id } = await api('POST', `/${rec.kind}/${rec.code}/observations`, v);
          files = [...(document.getElementById('obsFiles')?.files || [])];
          if (files.length) await this.upload('observation', id, files);
          this.reload();
        },
      });
      // Photos with it, sent once it is saved.
      setTimeout(() => document.querySelector('.modal-body')?.append(el('label', { class: 'field' },
        el('span', { class: 'field-label' }, 'Photos or files'), el('input', { type: 'file', id: 'obsFiles', multiple: true }))), 0);
    };
    return this.section(`Observations (${rec.observations.length})`,
      el('button', { class: 'btn btn-secondary btn-sm', onclick: add }, glyph('add'), ' Observation'),
      rec.observations.length ? el('div', { class: 'observations' }, rec.observations.map((o) => el('div', { class: 'observation' },
        el('div', { class: 'obs-head' }, el('b', {}, o.trait), o.value ? `: ${o.value}` : '',
          o.unit && o.number !== null && !String(o.value).endsWith(o.unit) ? ` ${o.unit}` : '',
          el('span', { class: 'hint' }, ` · ${euDate(o.observed_on) || localTime(o.created_at).slice(0, 10)} · ${o.created_by || ''}`),
          el('button', { class: 'icon-btn', title: 'Remove', onclick: async () => { await api('DELETE', `/observations/${o.id}`); this.reload(); } }, glyph('trash'))),
        o.notes ? el('div', {}, o.notes) : null,
        this.files('observation', o.id, o.attachments, null)))) : el('p', { class: 'hint' }, 'Nothing recorded yet.'));
  },

  async upload(kind, ident, files) {
    const form = new FormData();
    for (const f of files) form.append('file', f, f.name || 'photo.png');
    try {
      return (await api('POST', `/${kind}/${encodeURIComponent(ident)}/attachments`, undefined, form)).attachments;
    } catch (err) {
      toast(`Not attached: ${err.message}`, 'error', 7000);
      return [];
    }
  },

  files(kind, ident, list, title) {
    const photos = list.filter((a) => a.image);
    const models = list.filter((a) => a.model);
    const others = list.filter((a) => !a.image && !a.model);
    const input = el('input', { type: 'file', multiple: true, hidden: true, onchange: async (e) => {
      const files = [...e.target.files];
      if (files.length && (await this.upload(kind, ident, files)).length) this.reload();
    } });
    const remove = (a) => modal({
      title: `Remove ${a.filename}?`, build: (b) => b.append(el('p', {}, 'It leaves this record\'s files (and is kept in the database).')),
      buttons: [{ label: 'Cancel', kind: 'secondary' }, { label: 'Remove', kind: 'danger', onClick: async () => { await api('DELETE', `/attachments/${a.id}`); this.reload(); } }],
    });
    const zone = el('div', { class: `files ${title ? '' : 'files-inline'}` },
      photos.length ? el('div', { class: 'gallery' }, photos.map((a) => el('figure', {},
        el('img', { src: fileUrl(a.id), loading: 'lazy', alt: a.filename, onclick: () => window.open(fileUrl(a.id), '_blank', 'noopener') }),
        el('figcaption', {}, a.caption || a.filename, el('button', { class: 'icon-btn', title: 'Remove', onclick: () => remove(a) }, glyph('trash')))))) : null,
      [...models, ...others].length ? el('ul', { class: 'file-list' }, [...models, ...others].map((a) => el('li', {},
        el('span', { class: 'file-icon' }, glyph(FILE_ICONS[a.kind] || 'attach')),
        el('a', { href: a.view ? viewUrl(a.id) : fileUrl(a.id), target: '_blank', rel: 'noopener',
          title: a.view || a.preview ? 'Open it in a new tab' : 'Download, to open in its program' }, a.filename),
        el('span', { class: 'hint' }, ` ${sizeLabel(a.size)} · ${a.created_by || ''} · ${localTime(a.created_at)}`),
        a.model ? el('button', { class: 'btn btn-secondary btn-sm', 'data-keep': '', onclick: () => this.view3d(a) }, glyph('cube'), ' View in 3D') : null,
        a.mime === 'application/pdf' ? el('button', { class: 'btn btn-secondary btn-sm', title: 'Mark up: draw and write on it (the PDF is kept as it is)', onclick: () => this.markUp(a) }, glyph('pencil'), ' Mark up') : null,
        el('a', { class: 'btn btn-secondary btn-sm', href: fileUrl(a.id, true), title: 'Download' }, glyph('save')),
        el('button', { class: 'icon-btn', title: 'Remove', onclick: () => remove(a) }, glyph('trash'))))) : null,
      el('label', { class: 'btn btn-secondary btn-sm', title: 'Photos, 3D scans (STL, PLY, OBJ, glTF) and any other file. You can also drop files here.' },
        glyph('attach'), title ? ' Add photos or files…' : ' Add', input));
    zone.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); zone.classList.add('drop'); } });
    zone.addEventListener('dragleave', () => zone.classList.remove('drop'));
    zone.addEventListener('drop', async (e) => {
      e.preventDefault();
      zone.classList.remove('drop');
      if ((await this.upload(kind, ident, [...e.dataTransfer.files])).length) this.reload();
    });
    return title ? this.section(`${title} (${list.length})`, zone) : zone;
  },

  /** Mark up a PDF: draw and write on it; the marked-up copy is a new file beside it. */
  markUp(a) {
    Markup.open({
      attachmentId: a.id,
      onSaved: (att) => {
        if (!att) return;
        toast('Marked up. The original PDF is kept, beside the marked-up copy.', 'success', 5000);
        this.reload();
      },
    });
  },

  async view3d(a) {
    const holder = el('div', { class: 'viewer3d' }, el('p', { class: 'hint' }, 'Loading…'));
    modal({ title: a.filename, wide: true, build: (b) => b.append(holder,
      el('p', { class: 'hint' }, 'Drag to turn, scroll to zoom, right-drag to move.')) });
    try {
      const viewer = await import(url('/static/js/viewer3d.js'));
      await viewer.show(holder, fileUrl(a.id, true), a.filename);
    } catch (err) {
      put(holder, el('p', { class: 'empty' }, `This model could not be shown: ${err.message}`));
    }
  },

  mentions(rec) {
    if (!rec.mentions?.length) return null;
    return this.section('In the lab notebook', el('ul', { class: 'plain' }, rec.mentions.map((m) => el('li', {},
      el('a', { href: `${SB.notebook}/#note=${m.id}`, target: '_blank', rel: 'noopener' }, glyph('notebook'), ` ${m.title}`),
      el('span', { class: 'hint' }, m.owner ? ` · ${m.owner}` : ' · protocol library')))));
  },

  /**
   * The genomes and tracks tagged with this record in the Genome Browser, as far as this person may open
   * them there: the Genome Browser answers, by its own sharing rules. Nothing shows when none are, or
   * when the Genome Browser is not part of the suite.
   */
  async genomeTags(rec, holder) {
    if (!SB.genome) return;
    let found;
    try {
      const res = await fetch(`${SB.genome}/api/seed-stocks/${encodeURIComponent(rec.code)}/tagged`, { credentials: 'same-origin' });
      if (!res.ok) return;
      found = await res.json();
    } catch (err) { return; }
    if (!holder.isConnected || this.rec !== rec) return;      // another record opened meanwhile
    const tracks = found.tracks || [];
    const genomes = found.genomes || [];
    if (!tracks.length && !genomes.length) return;
    const open = (query) => `${SB.genome}/?${query}`;
    put(holder, this.section('In the Genome Browser', el('ul', { class: 'plain' },
      genomes.map((g) => el('li', {},
        el('a', { href: open(`genome=${encodeURIComponent(g.id)}`), target: '_blank', rel: 'noopener' }, glyph('line'), ` ${g.name}`),
        el('span', { class: 'hint' }, ` · genome${g.assembly_id ? `, ${g.assembly_id}` : ''}`))),
      tracks.map((t) => el('li', {},
        el('a', { href: open(`track=${encodeURIComponent(t.id)}`), target: '_blank', rel: 'noopener' }, glyph('trace'), ` ${t.name}`),
        el('span', { class: 'hint' }, ` · on ${t.genome}${t.experiment ? ` · ${t.experiment}` : ''}`))))));
  },

  history(rec) {
    return el('details', { class: 'history' }, el('summary', {}, `History (${rec.changes.length})`),
      el('ul', { class: 'plain' }, rec.changes.map((c) => el('li', {}, el('span', { class: 'hint' }, `${localTime(c.changed_at)} · ${c.changed_by || '—'}: `), c.what))));
  },
};

/*
 * A click in a row's tick column ticks the box there, instead of doing what clicking the row does.
 * Only the 13px box used to tick: anywhere else in its cell opened the record -- or, on Growing,
 * unfolded the row -- so a near miss while choosing rows for labels took you out of the list.
 * Caught on the way down, so the row's own click never sees it; a click on the box itself, and a
 * tick cell with no box in it (another lab's plants), are left to behave as before.
 */
document.addEventListener('click', (e) => {
  const cell = e.target.closest?.('td.pick');
  if (!cell || e.target.matches('input')) return;
  const box = cell.querySelector('input[type=checkbox]:not(:disabled)');
  if (!box) return;
  e.stopPropagation();
  e.preventDefault();
  box.click();
}, true);

document.addEventListener('DOMContentLoaded', () => App.init());
