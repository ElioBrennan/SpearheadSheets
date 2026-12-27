/* Inventario personal: qué unidades tienes y en qué estado. Se guarda solo en este navegador.
   Entrada: { id, f, n: [inglés, español], q: [wishlist, por montar, por pintar, pintada], note }. `f` es '' en las entradas propias sin facción. */
window.SHInventory = (() => {
  const D = SH_MATCHED, $ = id => document.getElementById(id), KEY = 'sh-inventory', STATES = ['wish', 'build', 'paint', 'done'], MAX_HITS = 12;
  const UI = {
    es: { title: 'Inventario', add: 'Añadir unidades', search: 'Buscar unidad', faction: 'Facción', all: 'Todas', others: 'Otros', addAs: 'Añadir como', custom: s => `Añadir «${s}» como entrada propia`, noHits: 'Ninguna unidad coincide.', more: n => `Hay ${n} más: escribe algo más del nombre.`,
      states: ['Wishlist', 'Por montar', 'Por pintar', 'Pintada'], filter: 'Filtrar el inventario', state: 'Estado', anyState: 'Todos', text: 'Nombre o nota', backup: 'Copia de seguridad', backupHelp: 'El inventario y tus Spearheads se guardan solo en este navegador. Exporta una copia de ambos para no perderlos o para llevarlos a otro dispositivo.',
      export: 'Exportar', import: 'Importar', sureImport: (a, b, c, d) => `La copia sustituirá a lo que tienes ahora.\n\nUnidades del inventario: ${a} en la copia, ${b} ahora.\n${c === null ? 'Spearheads: la copia no los incluye y no cambian.' : `Spearheads: ${c} en la copia, ${d} ahora.`}\n\n¿Continuar?`, badFile: 'El archivo no es una copia válida del inventario.', imported: 'Copia importada.', saveError: 'El navegador no ha podido guardar los cambios. Exporta una copia antes de cerrar.',
      added: (n, s, q) => `${n}: ${q} en «${s}».`, owned: n => (n === 1 ? '1 unidad en propiedad' : `${n} unidades en propiedad`), pct: p => `${p} % pintado`, pts: n => `${n} pts`, ptsDone: (n, d) => `${n} pts (${d} pintados)`, unit: 'Unidad', edit: 'Editar', close: 'Cerrar', note: 'Nota', remove: 'Quitar del inventario', sureRemove: n => `¿Quitar ${n} del inventario?`,
      less: 'Restar una', plus: 'Sumar una', move: (a, b) => `Pasar una de «${a}» a «${b}»`, empty: 'Aún no hay nada en el inventario. Busca una unidad para añadirla.', noMatch: 'Nada coincide con los filtros.', clear: 'Quitar filtros' },
    en: { title: 'Inventory', add: 'Add units', search: 'Search unit', faction: 'Faction', all: 'All', others: 'Other', addAs: 'Add as', custom: s => `Add “${s}” as a custom entry`, noHits: 'No unit matches.', more: n => `${n} more: type more of the name.`,
      states: ['Wishlist', 'To build', 'To paint', 'Painted'], filter: 'Filter the inventory', state: 'State', anyState: 'All', text: 'Name or note', backup: 'Backup', backupHelp: 'The inventory and your Spearheads are stored only in this browser. Export a copy of both to keep them safe or move them to another device.',
      export: 'Export', import: 'Import', sureImport: (a, b, c, d) => `The copy will replace what you have now.\n\nInventory units: ${a} in the copy, ${b} now.\n${c === null ? 'Spearheads: not in the copy, so they stay the same.' : `Spearheads: ${c} in the copy, ${d} now.`}\n\nContinue?`, badFile: 'The file is not a valid inventory copy.', imported: 'Copy imported.', saveError: 'The browser could not save the changes. Export a copy before closing.',
      added: (n, s, q) => `${n}: ${q} in “${s}”.`, owned: n => (n === 1 ? '1 unit owned' : `${n} units owned`), pct: p => `${p}% painted`, pts: n => `${n} pts`, ptsDone: (n, d) => `${n} pts (${d} painted)`, unit: 'Unit', edit: 'Edit', close: 'Close', note: 'Note', remove: 'Remove from inventory', sureRemove: n => `Remove ${n} from the inventory?`,
      less: 'Subtract one', plus: 'Add one', move: (a, b) => `Move one from “${a}” to “${b}”`, empty: 'The inventory is empty. Search for a unit to add it.', noMatch: 'Nothing matches the filters.', clear: 'Clear filters' },
  };
  const facs = Object.fromEntries(D.factions.map(f => [f.id, f]));
  // Una misma unidad puede estar en varias facciones, pero en el inventario solo cuenta una vez.
  const catalog = new Map();
  for (const f of D.factions) for (const u of f.units) { if (!catalog.has(u.id)) catalog.set(u.id, { id: u.id, n: u.n, f: [], p: {} }); const c = catalog.get(u.id); c.f.push(f.id); c.p[f.id] = u.p; }

  /** Entradas válidas de unos datos guardados o importados; null si no son un inventario. */
  function clean(data) {
    if (!data || !Array.isArray(data.items)) return null;
    const seen = new Set(), items = [];
    for (const e of data.items) {
      if (!e || typeof e.id !== 'string' || seen.has(e.id) || !Array.isArray(e.q)) continue;
      const known = catalog.get(e.id), n = known ? known.n : Array.isArray(e.n) && e.n.length === 2 && e.n.every(x => typeof x === 'string' && x) ? e.n : null;
      if (!n) continue;
      seen.add(e.id);
      items.push({ id: e.id, f: known ? (known.f.includes(e.f) ? e.f : known.f[0]) : Object.hasOwn(facs, e.f) ? e.f : '', n, q: STATES.map((_, i) => Math.min(999, Math.max(0, Math.floor(+e.q[i]) || 0))), note: typeof e.note === 'string' ? e.note : '' });
    }
    return items;
  }
  const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))) || []; } catch { return []; } };
  let items = load(), open = null;
  const add = { text: '', faction: '', state: 1 }, filter = { text: '', faction: '', state: '' };
  const ui = () => UI[SHApp.lang()], li = () => (SHApp.lang() === 'es' ? 1 : 0);
  /** Mensaje de estado, en esta página y en la de Spearheads. */
  const say = text => { for (const id of ['iStatus', 'cStatus']) $(id).textContent = text; };
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ items })); return true; } catch { say(ui().saveError); return false; } }

  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };
  const on = (e, type, fn) => { e.addEventListener(type, fn); return e; };
  const option = (value, textContent) => el('option', { value, textContent });
  const field = (label, input) => el('label', { className: 'field' }, el('span', { textContent: label }), input);
  const select = (options, value, fn) => { const s = el('select', {}, ...options); s.value = value; return on(s, 'change', () => fn(s.value)); };
  /** Botón con clave, para devolverle el foco al repintar. */
  const button = (key, text, label, fn, props = {}) => { const b = on(el('button', { type: 'button', textContent: text, title: label === text ? '' : label, ...props }), 'click', fn); b.dataset.key = key; b.setAttribute('aria-label', label); return b; };
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const matches = (hay, needle) => plain(needle).split(/\s+/).every(w => plain(hay).includes(w));
  const sum = es => STATES.map((_, i) => es.reduce((n, e) => n + e.q[i], 0));
  const facName = id => (id ? facs[id].n[li()] : ui().others);
  const byName = (a, b) => a.localeCompare(b, SHApp.lang());
  const belongs = (e, f) => (catalog.get(e.id)?.f || [e.f]).includes(f);

  function put(id, f, n) {
    let e = items.find(x => x.id === id);
    if (!e) items.push(e = { id, f, n, q: [0, 0, 0, 0], note: '' });
    e.q[add.state] = Math.min(999, e.q[add.state] + 1);
    if (save()) say(ui().added(e.n[li()], ui().states[add.state], e.q[add.state]));
    renderFilters(); renderHits(); renderList();
  }
  function renderHits() {
    const t = ui(), n = li(), text = add.text.trim();
    if (!text && !add.faction) return $('iHits').replaceChildren();
    const hits = [...catalog.values()].filter(u => (!add.faction || u.f.includes(add.faction)) && matches(u.n.join(' '), text)).sort((a, b) => byName(a.n[n], b.n[n]));
    // Con una facción elegida se ve entera; si no, solo los primeros resultados.
    const shown = add.faction ? hits : hits.slice(0, MAX_HITS);
    const row = u => {
      const have = items.find(e => e.id === u.id), total = have && have.q.reduce((a, b) => a + b);
      const b = button(`hit-${u.id}`, '', `${t.add}: ${u.n[n]}`, () => put(u.id, add.faction || u.f[0], u.n));
      b.append(el('span', { textContent: u.n[n] }), total ? el('b', { textContent: `×${total}` }) : '', el('small', { textContent: u.f.map(facName).join(', ') }));
      b.removeAttribute('aria-label'); b.title = '';
      return b;
    };
    const focus = document.activeElement?.dataset?.key;
    $('iHits').replaceChildren(...shown.map(row), ...(hits.length ? [] : [el('small', { textContent: t.noHits })]), ...(hits.length > shown.length ? [el('small', { textContent: t.more(hits.length - shown.length) })] : []),
      ...(text ? [button('custom', t.custom(text), t.custom(text), () => {
        const same = items.find(e => !catalog.has(e.id) && e.f === add.faction && plain(e.n[0]) === plain(text));
        put(same ? same.id : `custom-${Date.now()}`, add.faction, [text, text]);
      })] : []));
    refocus($('iHits'), focus);
  }
  const refocus = (root, key) => { if (key) [...root.querySelectorAll('[data-key]')].find(b => b.dataset.key === key)?.focus(); };

  function renderFilters() {
    const t = ui(), used = Object.keys(facs).filter(f => items.some(e => belongs(e, f))).sort((a, b) => byName(facName(a), facName(b)));
    if (filter.faction && !used.includes(filter.faction)) filter.faction = '';
    $('iFilters').replaceChildren(
      field(t.faction, select([option('', t.all), ...used.map(f => option(f, facName(f)))], filter.faction, v => { filter.faction = v; renderList(); })),
      field(t.state, select([option('', t.anyState), ...t.states.map((s, i) => option(i, s))], filter.state, v => { filter.state = v; renderList(); })),
      (() => { const i = el('input', { type: 'text', value: filter.text }); return field(t.text, on(i, 'input', () => { filter.text = i.value; renderList(); })); })());
  }
  const set = (legend, ...kids) => el('fieldset', {}, el('legend', { textContent: legend }), ...kids);
  /** Copia de seguridad común del inventario y los Spearheads. */
  function backupSet() {
    const t = ui(), file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    on(file, 'change', () => { if (file.files[0]) restore(file.files[0]); file.value = ''; });
    return set(t.backup, el('small', { textContent: t.backupHelp }), el('div', { className: 'row' }, button('export', t.export, t.export, backup), button('import', t.import, t.import, () => file.click()), file));
  }
  function renderSetup() {
    const t = ui();
    const search = el('input', { type: 'text', value: add.text, maxLength: 80 });
    on(search, 'input', () => { add.text = search.value; renderHits(); });
    const facsSorted = Object.keys(facs).sort((a, b) => byName(facName(a), facName(b)));
    $('iSetup').replaceChildren(
      set(t.add, field(t.search, search), field(t.faction, select([option('', t.all), ...facsSorted.map(f => option(f, facName(f)))], add.faction, v => { add.faction = v; renderHits(); })),
        field(t.addAs, select(t.states.map((s, i) => option(i, s)), add.state, v => { add.state = +v; })), el('div', { id: 'iHits' })),
      set(t.filter, el('div', { id: 'iFilters' })),
      backupSet());
    renderFilters(); renderHits();
  }
  function backup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ items, spearheads: SHSpearheads.data() }, null, 1)], { type: 'application/json' })), now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(x => String(x).padStart(2, '0')).join('-');
    el('a', { href: url, download: `inventario-${date}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function restore(file) {
    let data = null, heads = null;
    // Las copias antiguas no llevan Spearheads: entonces se dejan como están.
    try { const json = JSON.parse(await file.text()); data = clean(json); heads = data && SHSpearheads.clean(json.spearheads); } catch { /* no es JSON */ }
    if (!data) return say(ui().badFile);
    const now = SHSpearheads.data().length;
    if ((items.length || now) && !confirm(ui().sureImport(data.length, items.length, heads && heads.length, now))) return;
    items = data; open = null;
    const ok = save(), okHeads = !heads || SHSpearheads.replace(heads);
    if (ok && okHeads) say(ui().imported);
    refresh();
  }

  const bar = q => el('div', { className: 'iBar', ariaHidden: 'true' }, ...q.map((n, i) => { const s = el('span', { className: STATES[i] }); s.style.flexGrow = n; return n ? s : null; }));
  const owned = q => q[1] + q[2] + q[3];
  /** Puntos de una unidad: pueden cambiar según la facción. Las entradas propias no tienen. */
  const cost = (e, f) => catalog.get(e.id)?.p[f || e.f] || 0;
  /** Resumen de unas entradas; los puntos solo salen dentro de una facción. */
  function progress(es, f) {
    const t = ui(), q = sum(es), n = owned(q), pts = es.reduce((a, e) => a + owned(e.q) * cost(e, f), 0), done = es.reduce((a, e) => a + e.q[3] * cost(e, f), 0);
    return [t.owned(n), f && pts && t.ptsDone(pts, done), n && t.pct(Math.floor(q[3] * 100 / n))].filter(Boolean).join(' · ');
  }

  function row(e, f) {
    const t = ui(), name = e.n[li()], isOpen = open === e.id, p = cost(e, f), n = owned(e.q);
    const act = fn => () => { fn(); save(); renderList(); renderHits(); };
    const cells = STATES.map((s, i) => {
      const cell = el('div', { className: `iCell ${e.q[i] ? s : 'zero'}` }, el('small', { textContent: t.states[i] }), el('b', { textContent: e.q[i] }));
      if (isOpen) cell.append(el('span', { className: 'iStep' }, button(`less-${i}-${e.id}`, '−', `${t.less}: ${name}, ${t.states[i]}`, act(() => { e.q[i]--; }), { disabled: !e.q[i] }), button(`plus-${i}-${e.id}`, '+', `${t.plus}: ${name}, ${t.states[i]}`, act(() => { e.q[i]++; }), { disabled: e.q[i] >= 999 })));
      else if (i < 3 && e.q[i]) cell.append(button(`move-${i}-${e.id}`, '→', `${t.move(t.states[i], t.states[i + 1])}: ${name}`, act(() => { e.q[i]--; e.q[i + 1] = Math.min(999, e.q[i + 1] + 1); })));
      return cell;
    });
    const edit = button(`edit-${e.id}`, isOpen ? t.close : t.edit, `${isOpen ? t.close : t.edit}: ${name}`, () => { open = isOpen ? null : e.id; renderList(); });
    edit.setAttribute('aria-expanded', isOpen);
    const kids = [el('div', { className: 'iName' }, el('span', { textContent: name }), p > 0 && el('small', { textContent: n > 1 ? `${n} × ${p} = ${t.pts(n * p)}` : t.pts(p) }), e.note && !isOpen && el('small', { textContent: e.note })), ...cells, edit];
    if (isOpen) {
      const note = el('input', { type: 'text', value: e.note, maxLength: 200 });
      on(note, 'input', () => { e.note = note.value; save(); });
      kids.push(el('div', { className: 'iEdit' }, field(t.note, note), button(`remove-${e.id}`, t.remove, `${t.remove}: ${name}`, () => { if (!confirm(t.sureRemove(name))) return; items = items.filter(x => x !== e); open = null; save(); renderFilters(); renderList(); renderHits(); })));
    }
    return el('div', { className: 'iRow' }, ...kids);
  }
  function renderList() {
    const t = ui(), focus = document.activeElement?.dataset?.key, total = sum(items);
    $('iBar').replaceChildren(el('strong', { textContent: progress(items) }), el('div', { className: 'iTotals' }, ...STATES.map((s, i) => el('span', {}, el('i', { className: s }), `${t.states[i]}: `, el('b', { textContent: total[i] })))), bar(total));
    const shown = items.filter(e => (!filter.faction || belongs(e, filter.faction)) && (filter.state === '' || e.q[filter.state]) && matches(`${e.n.join(' ')} ${e.note}`, filter.text.trim()));
    const groups = {};
    for (const e of shown) (groups[filter.faction || e.f] ||= []).push(e);
    const ids = Object.keys(groups).sort((a, b) => !a - !b || byName(facName(a), facName(b)));
    const none = el('section', { className: 'reg' }, el('p', { textContent: items.length ? t.noMatch : t.empty }));
    if (items.length) none.append(button('clear', t.clear, t.clear, () => { Object.assign(filter, { text: '', faction: '', state: '' }); renderFilters(); renderList(); }));
    $('iList').replaceChildren(...(ids.length ? ids.map(id => {
      const q = sum(groups[id]);
      return el('section', { className: 'reg' }, el('h2', { textContent: facName(id) }), el('p', { textContent: progress(groups[id], id) }), bar(q), ...groups[id].sort((a, b) => byName(a.n[li()], b.n[li()])).map(e => row(e, id)));
    }) : [none]));
    refocus($('iList'), focus);
  }
  const refresh = () => { if (!$('inventory').hidden) { renderFilters(); renderHits(); renderList(); } };
  $('iSetup').addEventListener('submit', e => e.preventDefault());
  // Otra pestaña ha cambiado el inventario: se recarga para no pisarlo.
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { items = load(); refresh(); } });
  return {
    tab: () => ui().title,
    /** Piezas de interfaz que comparte js/spearheads.js. */
    kit: { el, on, option, field, select, button, bar, backupSet, say, saveError: () => say(ui().saveError) },
    /** Cuántas hay en propiedad de una unidad, sin contar la wishlist. */
    owned: id => { const e = items.find(x => x.id === id); return e ? owned(e.q) : 0; },
    show() { document.querySelector('h1').textContent = document.title = ui().title; SHApp.theme('#1b3f6b'); say(''); renderSetup(); renderList(); },
  };
})();
