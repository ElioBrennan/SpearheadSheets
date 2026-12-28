/* Mis Spearheads: qué cajas tienes y qué parte de sus unidades está pintada. Se guarda solo en este navegador, aparte del inventario de unidades.
   Entrada: { id, u: { nombre inglés de la ficha: [por montar, por pintar, pintadas] } }. Una caja repetida son dos entradas. */
window.SHSpearheads = (() => {
  const { el, on, option, field, select, button, backupSet, say, bar } = SHInventory.kit, $ = id => document.getElementById(id), KEY = 'sh-spearheads';
  const UI = {
    es: { title: 'Mis Spearheads', add: 'Añadir un Spearhead', army: 'Ejército', choose: 'Elegir…', addAs: 'Sus unidades están', addBtn: 'Añadir', pdf: 'Exportar sus hojas a PDF…', states: ['Por montar', 'Por pintar', 'Pintadas'], added: n => `Añadido: ${n}.`,
      total: n => (n === 1 ? '1 Spearhead' : `${n} Spearheads`), progress: (d, n) => `${d} de ${n} unidades pintadas · ${Math.floor(d * 100 / n)} %`, models: (s, one) => `${s} ${one ? 'miniatura' : 'miniaturas'}`,
      move: (a, b) => `Pasar una de «${a}» a «${b}»`, remove: 'Quitar', sureRemove: n => `¿Quitar ${n} de tus Spearheads? Se pierde su progreso de pintura.`, empty: 'Aún no has añadido ningún Spearhead. Elige uno de la lista.' },
    en: { title: 'My Spearheads', add: 'Add a Spearhead', army: 'Army', choose: 'Choose…', addAs: 'Its units are', addBtn: 'Add', pdf: 'Export their sheets to PDF…', states: ['To build', 'To paint', 'Painted'], added: n => `Added: ${n}.`,
      total: n => (n === 1 ? '1 Spearhead' : `${n} Spearheads`), progress: (d, n) => `${d} of ${n} units painted · ${Math.floor(d * 100 / n)}%`, models: (s, one) => `${s} ${one ? 'model' : 'models'}`,
      move: (a, b) => `Move one from “${a}” to “${b}”`, remove: 'Remove', sureRemove: n => `Remove ${n} from your Spearheads? Its painting progress will be lost.`, empty: 'You have not added any Spearhead yet. Pick one from the list.' },
  };
  const byId = Object.fromEntries(SH_DATA.map(a => [a.id, a]));
  const ui = () => UI[SHApp.lang()], army = e => byId[e.id][SHApp.lang()], byText = (a, b) => a.localeCompare(b, SHApp.lang());

  /** Reparto entre estados que suma justo `total`, aunque los datos del ejército hayan cambiado. */
  function fit(v, total) {
    const c = [0, 1, 2].map(i => Math.min(total, Math.max(0, Math.floor(+v?.[i]) || 0)));
    let extra = c[0] + c[1] + c[2] - total;
    if (extra < 0) c[0] -= extra;
    for (let i = 0; i < 3 && extra > 0; i++) { const cut = Math.min(extra, c[i]); c[i] -= cut; extra -= cut; }
    return c;
  }
  const entry = (id, values) => ({ id, u: Object.fromEntries(byId[id].en.sheets.map(s => [s.name, fit(values(s), s.qty.length)])) });
  /** Entradas válidas de unos datos guardados o importados; null si no hay. */
  const clean = data => (Array.isArray(data) ? data.filter(e => e && Object.hasOwn(byId, e.id)).map(e => entry(e.id, s => e.u?.[s.name])) : null);
  const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))) || []; } catch { return []; } };
  let items = load();
  const add = { id: '', state: 0 };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(items)); return true; } catch { SHInventory.kit.saveError(); return false; } }

  const sum = es => es.flatMap(e => Object.values(e.u)).reduce((a, c) => a.map((n, i) => n + c[i]), [0, 0, 0]);
  const progress = q => ui().progress(q[2], q[0] + q[1] + q[2]);
  /** Barra del inventario, sin el tramo de la wishlist. */
  const paintBar = q => bar([0, ...q]);

  function renderSetup() {
    const t = ui(), lang = SHApp.lang(), groups = {};
    for (const a of SH_DATA) (groups[a[lang].faction] ||= []).push(a);
    const have = id => items.filter(e => e.id === id).length;
    const armies = select([option('', t.choose), ...Object.keys(groups).sort(byText).map(f => el('optgroup', { label: f }, ...groups[f].sort((a, b) => byText(a[lang].name, b[lang].name)).map(a => option(a.id, a[lang].name + (have(a.id) ? ` (×${have(a.id)})` : '')))))], add.id, v => { add.id = v; btn.disabled = !v; });
    const btn = button('add', t.addBtn, t.addBtn, () => {
      const { id, state } = add;
      items.push(entry(id, s => [0, 1, 2].map(i => (i === state ? s.qty.length : 0))));
      add.id = '';
      if (save()) say(t.added(byId[id][lang].name));
      renderSetup(); renderList(); $('cSetup').querySelector('select').focus();
    }, { disabled: !add.id, className: 'primary' });
    $('cSetup').replaceChildren(
      el('fieldset', {}, el('legend', { textContent: t.add }), field(t.army, armies), field(t.addAs, select(t.states.map((s, i) => option(i, s)), add.state, v => { add.state = +v; })), btn),
      button('pdf', t.pdf, t.pdf, () => SHExport.open(items.map(e => e.id)), { disabled: !items.length }),
      backupSet());
  }

  function row(e, k, i) {
    const t = ui(), sheet = army(e).sheets[i], key = byId[e.id].en.sheets[i].name, c = e.u[key], q = sheet.qty;
    const size = q.length > 1 && q.every(n => n === q[0]) ? `${q.length} × ${q[0]}` : q.join(' + ');
    const cells = t.states.map((s, from) => {
      const step = to => button(`${k}-${i}-${from}-${to}`, to > from ? '→' : '←', `${t.move(s, t.states[to])}: ${sheet.name}`, () => {
        c[from]--; c[to]++; save(); renderList();
        // Si la casilla se ha vaciado, su botón ya no está: el foco pasa a la de destino.
        ($('cList').querySelector(`[data-key="${k}-${i}-${from}-${to}"]`) || $('cList').querySelector(`[data-key^="${k}-${i}-${to}-"]`))?.focus();
      });
      return el('div', { className: `iCell ${c[from] ? ['build', 'paint', 'done'][from] : 'zero'}` }, el('small', { textContent: s }), el('b', { textContent: c[from] }),
        c[from] > 0 && el('span', { className: 'iStep' }, from > 0 && step(from - 1), from < 2 && step(from + 1)));
    });
    return el('div', { className: 'iRow cRow' }, el('div', { className: 'iName' }, el('span', { textContent: sheet.name }), el('small', { textContent: t.models(size, q.length === 1 && q[0] === 1) })), ...cells);
  }
  function renderList() {
    const t = ui(), total = sum(items);
    $('cBar').replaceChildren(el('strong', { textContent: t.total(items.length) + (items.length ? ` · ${progress(total)}` : '') }),
      el('div', { className: 'iTotals' }, ...t.states.map((s, i) => el('span', {}, el('i', { className: ['build', 'paint', 'done'][i] }), `${s}: `, el('b', { textContent: total[i] })))), paintBar(total));
    const sorted = items.map((e, k) => [e, k]).sort(([a], [b]) => byText(army(a).faction, army(b).faction) || byText(army(a).name, army(b).name));
    $('cList').replaceChildren(...(items.length ? sorted.map(([e, k]) => {
      const a = army(e), q = sum([e]);
      const remove = button(`remove-${k}`, t.remove, `${t.remove}: ${a.name}`, () => { if (!confirm(t.sureRemove(a.name))) return; items = items.filter(x => x !== e); say(''); save(); renderSetup(); renderList(); });
      return el('section', { className: 'reg' }, el('h2', {}, el('span', { textContent: a.name }), remove), el('p', { textContent: `${a.faction} · ${progress(q)}` }), paintBar(q), ...a.sheets.map((_, i) => row(e, k, i)));
    }) : [el('section', { className: 'reg' }, el('p', { textContent: t.empty }))]));
  }
  const refresh = () => { if (!$('collection').hidden) { renderSetup(); renderList(); } };
  $('cSetup').addEventListener('submit', e => e.preventDefault());
  // Otra pestaña ha cambiado los datos: se recargan para no pisarlos.
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { items = load(); refresh(); } });
  return {
    tab: () => ui().title,
    /** Para la copia de seguridad, que es común con el inventario. */
    data: () => items, clean,
    replace(data) { items = data; const ok = save(); refresh(); return ok; },
    show() { document.querySelector('h1').textContent = document.title = ui().title; SHApp.theme('#1b3f6b'); say(''); renderSetup(); renderList(); },
  };
})();
