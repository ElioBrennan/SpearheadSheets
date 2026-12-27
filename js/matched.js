/* Interfaz del juego equilibrado. Las reglas están en js/roster.js y la maquetación en js/matched-sheet.js. */
(() => {
  const D = SH_MATCHED, R = SHRoster, S = SHSheet, $ = id => document.getElementById(id), KEY = 'sh-matched';
  const UI = {
    es: { app: 'Hojas de ejército para Spearhead', mApp: 'Juego equilibrado', tab: 'Juego equilibrado', faction: 'Facción', limit: 'Límite de puntos', name: 'Nombre de tu ejército', options: 'Opciones del ejército', enh: 'Mejoras', none: 'Ninguna',
      picks: { formation: 'Formación de batalla', spell: 'Saber de hechizos', prayer: 'Saber de plegarias', manifestation: 'Saber de manifestaciones', terrain: 'Terreno de facción' },
      content: 'Contenido del PDF', cards: 'Reglas y fichas de unidad', noCards: 'Las fichas de esta facción aún no están disponibles: el PDF lleva solo la lista.', colors: 'Colores', palette: ['Principal', 'Acento', 'Papel', 'Texto'], reset: 'Colores de la facción', clear: 'Vaciar lista', sure: '¿Quitar todas las unidades y opciones de este ejército?',
      home: 'Mis ejércitos', create: 'Crear ejército', newArmy: 'Nuevo ejército', open: 'Abrir', del: 'Eliminar', sureDel: n => `¿Eliminar «${n}»? No se puede deshacer.`, noArmies: 'Aún no tienes ningún ejército. Crea el primero.',
      summary: (r, n) => `${r === 1 ? '1 regimiento' : `${r} regimientos`} · ${n === 1 ? '1 unidad' : `${n} unidades`}`, errors: n => (n === 1 ? '1 aviso' : `${n} avisos`), owned: 'Solo unidades de mi inventario', have: n => `tienes ${n}`, noOwned: 'Nada de tu inventario encaja aquí',
      regiment: 'Regimiento', general: 'General', makeGeneral: 'Es el general', addReg: 'Añadir regimiento', chooseHero: 'Elige un héroe…', addUnit: 'Añadir unidad…', full: 'Regimiento completo', noUnits: 'No quedan unidades que pueda llevar', heroes: 'Héroes', units: 'Unidades', aux: 'Unidades auxiliares', auxHelp: 'Unidades fuera de regimientos. A partir de la segunda, recargo de +20, +40, +60…',
      addAux: 'Añadir auxiliar…', surcharge: 'recargo', reinforce: 'Reforzar', remove: 'Quitar', models: n => (n === 1 ? '1 miniatura' : `${n} miniaturas`), pts: 'pts', can: 'Puede llevar: ', download: 'Descargar PDF', src: d => `Puntos: Perfiles de batalla, ${d}. Fichas: powered by Wahapedia.`,
      issue: { over: o => `Te pasas por ${o.n} puntos.`, noRegiment: () => 'Necesitas al menos un regimiento.', regiments: o => `Tienes ${o.n} regimientos y el máximo es 5.`, warmaster: o => `${o.name} es Señor de la guerra: tu general debe ser una unidad con esa clave.`,
        tooMany: o => `Regimiento ${o.reg + 1}: lleva ${o.n} unidades y el máximo es ${o.cap}.`, options: o => `Regimiento ${o.reg + 1}: ${o.name} no puede llevar esa combinación de unidades.`, required: o => `Regimiento ${o.reg + 1}: ${o.name} debe llevar ${o.needName}.`,
        clash: o => `Regimiento ${o.reg + 1}: ${o.name} no puede estar en este regimiento.`, half: o => `${o.name} cuesta más de la mitad de los puntos.`, reinforce: o => `${o.name} no se puede reforzar.`, auxiliary: o => `${o.name} no puede ser auxiliar.`, unique: o => `${o.name} es única y está repetida.`,
        per: o => `${o.name}: solo 1 por cada ${o.needName}.`, together: o => `${o.name} y ${o.needName} no pueden ir en el mismo ejército.`, enhTarget: o => `${o.name} no puede llevar ${o.xName}.`, enhTable: o => `Solo puedes elegir una mejora de tipo ${o.xType}.`,
        formation: () => 'Falta elegir la formación de batalla.', aux: () => 'Si tu oponente lleva menos auxiliares, recibirá 1 punto de mando extra en cada ronda.', under: o => `Te sobran ${o.n} puntos: recibes 1 punto de mando extra en la primera ronda.` } },
    en: { app: 'Spearhead army sheets', mApp: 'Matched play', tab: 'Matched play', faction: 'Faction', limit: 'Points limit', name: 'Your army’s name', options: 'Army options', enh: 'Enhancements', none: 'None',
      picks: { formation: 'Battle formation', spell: 'Spell lore', prayer: 'Prayer lore', manifestation: 'Manifestation lore', terrain: 'Faction terrain' },
      content: 'PDF content', cards: 'Rules and warscrolls', noCards: 'Warscrolls for this faction are not available yet: the PDF has the roster only.', colors: 'Colours', palette: ['Main', 'Accent', 'Paper', 'Text'], reset: 'Faction colours', clear: 'Clear list', sure: 'Remove all units and options from this army?',
      home: 'My armies', create: 'Create army', newArmy: 'New army', open: 'Open', del: 'Delete', sureDel: n => `Delete “${n}”? This cannot be undone.`, noArmies: 'You have no armies yet. Create the first one.',
      summary: (r, n) => `${r === 1 ? '1 regiment' : `${r} regiments`} · ${n === 1 ? '1 unit' : `${n} units`}`, errors: n => (n === 1 ? '1 issue' : `${n} issues`), owned: 'Only units in my inventory', have: n => `you own ${n}`, noOwned: 'Nothing in your inventory fits here',
      regiment: 'Regiment', general: 'General', makeGeneral: 'Is the general', addReg: 'Add regiment', chooseHero: 'Pick a hero…', addUnit: 'Add unit…', full: 'Regiment full', noUnits: 'No more units it can take', heroes: 'Heroes', units: 'Units', aux: 'Auxiliary units', auxHelp: 'Units outside regiments. From the second one on, a surcharge of +20, +40, +60…',
      addAux: 'Add auxiliary…', surcharge: 'surcharge', reinforce: 'Reinforce', remove: 'Remove', models: n => (n === 1 ? '1 model' : `${n} models`), pts: 'pts', can: 'Can take: ', download: 'Download PDF', src: d => `Points: Battle Profiles, ${d}. Warscrolls: powered by Wahapedia.`,
      issue: { over: o => `You are ${o.n} points over.`, noRegiment: () => 'You need at least one regiment.', regiments: o => `You have ${o.n} regiments and the maximum is 5.`, warmaster: o => `${o.name} is a Warmaster: your general must be a unit with that keyword.`,
        tooMany: o => `Regiment ${o.reg + 1}: it has ${o.n} units and the maximum is ${o.cap}.`, options: o => `Regiment ${o.reg + 1}: ${o.name} cannot take that combination of units.`, required: o => `Regiment ${o.reg + 1}: ${o.name} must take ${o.needName}.`,
        clash: o => `Regiment ${o.reg + 1}: ${o.name} cannot be in this regiment.`, half: o => `${o.name} costs more than half of the points.`, reinforce: o => `${o.name} cannot be reinforced.`, auxiliary: o => `${o.name} cannot be an auxiliary unit.`, unique: o => `${o.name} is Unique and is repeated.`,
        per: o => `${o.name}: only 1 for each ${o.needName}.`, together: o => `${o.name} and ${o.needName} cannot be in the same army.`, enhTarget: o => `${o.name} cannot take ${o.xName}.`, enhTable: o => `You can only pick one enhancement of type ${o.xType}.`,
        formation: () => 'You have not picked a battle formation.', aux: () => 'If your opponent has fewer auxiliary units, they get 1 extra command point each round.', under: o => `You have ${o.n} points left: you gain 1 extra command point in the first round.` } },
  };
  const byId = Object.fromEntries(D.factions.map(f => [f.id, f]));
  const palette = f => [...(Object.entries(SH_PALETTES).find(([k]) => k.toLowerCase() === f.n[0].toLowerCase()) || [0, SH_PALETTES['Orruk Warclans']])[1]];
  let st = { mode: 'spearhead', faction: 'stormcast-eternals', cards: true, owned: false, next: 1, armies: [] };
  let open = null, quiet = false;  // id del ejército abierto (null: listado) y pintar sin guardar
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && byId[s.faction]) st = { ...st, ...s }; } catch { /* sin almacenamiento */ }
    // Antes había una sola lista por facción: las que tienen algo pasan a ser ejércitos.
    for (const [id, l] of Object.entries(st.lists || {})) if (l.name || l.regs.length || l.aux.length || R.PICKS.some(k => l[k])) st.armies.push({ ...l, id: `a${st.next++}`, faction: id });
    delete st.lists;
  }
  load();
  const save = () => { if (quiet) return; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* sin almacenamiento */ } };
  const armies = () => st.armies.filter(l => byId[l.faction]);
  const army = () => armies().find(l => l.id === open);
  const faction = () => byId[army().faction];
  const EMPTY = () => ({ general: 0, regs: [], aux: [], enh: {}, ...Object.fromEntries(R.PICKS.map(k => [k, ''])) });
  /** Los índices de unidad cambian al actualizar los datos: se guarda también su id y aquí se recuperan. */
  function list(l = army()) {
    const f = byId[l.faction];
    if (l.v !== D.date) {
      const find = id => f.units.findIndex(u => u.id === id);
      l.regs = l.regs.map(r => ({ ...r, hero: find(r.id), units: r.units.map(e => ({ ...e, u: find(e.id) })).filter(e => e.u >= 0) })).filter(r => r.hero >= 0);
      l.aux = l.aux.map(e => ({ ...e, u: find(e.id) })).filter(e => e.u >= 0);
      l.general = Math.min(l.general, Math.max(0, l.regs.length - 1)); l.v = D.date;
    }
    return l;
  }
  const entry = u => ({ k: `u${st.next++}`, u, id: faction().units[u].id });
  const lang = () => SHApp.lang(), ui = () => UI[lang()], li = () => (lang() === 'es' ? 1 : 0);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };
  const option = (value, textContent) => el('option', { value, textContent });
  const on = (e, type, fn) => { e.addEventListener(type, fn); return e; };
  const field = (label, input) => el('label', { className: 'field' }, el('span', { textContent: label }), input);
  const select = (options, value, fn) => { const s = el('select', {}, ...options); s.value = value; return on(s, 'change', () => fn(s.value)); };
  const byName = is => is.sort((a, b) => faction().units[a].n[li()].localeCompare(faction().units[b].n[li()], lang()));
  const change = fn => (...a) => { fn(...a); render(); };
  const priced = (n, p) => `${n}${p ? ` (${p} ${ui().pts})` : ''}`;
  let pages = [], cardsLoading = {};

  /** Desplegable para añadir unidades, con los puntos de cada una. */
  function adder(label, ids, fn) {
    const f = faction(), u = ui(), opt = i => option(i, `${f.units[i].n[li()]} · ${f.units[i].p}${st.owned ? ` · ${u.have(SHInventory.owned(f.units[i].id))}` : ''}`), hs = byName(ids.filter(i => f.units[i].h)), us = byName(ids.filter(i => !f.units[i].h));
    const s = select([option('', label), ...(hs.length && us.length ? [el('optgroup', { label: u.units }, ...us.map(opt)), el('optgroup', { label: u.heroes }, ...hs.map(opt))] : [...us, ...hs].map(opt))], '', change(v => v !== '' && fn(+v)));
    s.setAttribute('aria-label', label); s.disabled = !ids.length;
    return s;
  }
  /** Con el filtro puesto, solo lo que hay en el inventario (la wishlist no cuenta). */
  const mine = ids => (st.owned ? ids.filter(i => SHInventory.owned(faction().units[i].id)) : ids);
  const label = (text, all, ids) => (all.length && !ids.length ? ui().noOwned : text);
  const forget = k => { const e = list().enh; for (const id in e) { e[id] = e[id].filter(x => x !== k); if (!e[id].length) delete e[id]; } };

  function unitRow(e, remove, extra = 0) {
    const f = faction(), u = f.units[e.u], t = ui(), x2 = on(el('input', { type: 'checkbox', checked: !!e.x2 }), 'change', change(() => { e.x2 = !e.x2; }));
    const del = on(el('button', { type: 'button', textContent: '×', title: t.remove }), 'click', change(remove));
    del.setAttribute('aria-label', `${t.remove}: ${u.n[li()]}`);
    const info = [t.models(u.s * (e.x2 ? 2 : 1)), extra && `${t.surcharge} +${extra}`, u.t && u.t[li()]].filter(Boolean).join(' · ');
    return el('div', { className: 'unit' }, el('span', { textContent: u.n[li()] }), el('span', { className: 'pts', textContent: R.cost(f, e) + extra }), del, el('small', { textContent: info }), u.r && el('label', { className: 'check' }, x2, t.reinforce));
  }
  function regCard(r, i) {
    const f = faction(), l = list(), t = ui(), hero = f.units[r.hero], fit = f.units.map((_, j) => j).filter(j => R.canJoin(f, l, i, j)), ids = mine(fit);
    const full = R.counted(f, r) >= R.capacity(l, i), keys = [r.k, ...r.units.map(e => e.k)];
    const sum = hero.p + r.units.reduce((n, e) => n + R.cost(f, e), 0) + R.enhancements(f, l).filter(o => keys.includes(o.entry.key)).reduce((n, o) => n + o.x.p, 0);
    const gen = on(el('input', { type: 'radio', name: 'general', checked: i === l.general }), 'change', change(() => { l.general = i; }));
    const drop = () => { keys.forEach(forget); l.regs.splice(i, 1); if (l.general > i || l.general >= l.regs.length) l.general = Math.max(0, l.general - 1); };
    return el('section', { className: 'reg' }, el('h2', {}, el('span', { textContent: `${t.regiment} ${i + 1}` }), el('span', { textContent: `${sum} ${t.pts}` })),
      unitRow({ u: r.hero }, drop), el('label', { className: 'check' }, gen, t.makeGeneral), hero.o[li()] && el('p', { textContent: t.can + hero.o[li()] }),
      ...r.units.map((e, j) => unitRow(e, () => { forget(e.k); r.units.splice(j, 1); })),
      adder(ids.length ? `${t.addUnit} (${R.counted(f, r)}/${R.capacity(l, i)})` : full ? t.full : label(t.noUnits, fit, ids), ids, v => r.units.push(entry(v))));
  }
  function renderRegs() {
    const f = faction(), l = list(), t = ui(), all = f.units.map((_, i) => i);
    const cards = l.regs.map(regCard), lead = all.filter(i => R.canLead(f, l, i)), aux = all.filter(i => R.canAux(f, l, i)), myLead = mine(lead), myAux = mine(aux);
    if (l.regs.length < R.MAX_REGS) cards.push(el('section', { className: 'reg' }, el('h2', { textContent: t.addReg }), adder(label(t.chooseHero, lead, myLead), myLead, v => { const e = entry(v); l.regs.push({ k: e.k, id: e.id, hero: v, units: [] }); })));
    cards.push(el('section', { className: 'reg' }, el('h2', { textContent: t.aux }), el('p', { textContent: t.auxHelp }), ...l.aux.map((e, i) => unitRow(e, () => { forget(e.k); l.aux.splice(i, 1); }, R.surcharge(i))), adder(label(t.addAux, aux, myAux), myAux, v => l.aux.push(entry(v)))));
    $('mRegs').replaceChildren(...cards);
  }
  function renderSetup() {
    const f = faction(), l = list(), t = ui(), n = li(), es = R.entries(l);
    const name = on(el('input', { type: 'text', maxLength: 60, value: l.name, placeholder: f.n[n] }), 'input', () => { l.name = name.value; renderOutput(); });
    const limit = on(el('input', { type: 'number', min: 100, step: 50, value: l.limit }), 'change', change(() => { l.limit = Math.max(100, +limit.value || 2000); }));
    limit.setAttribute('list', 'mLimits');
    const picks = R.PICKS.map(k => [k, [...f.extras.filter(x => x.k === k), ...(k === 'manifestation' ? D.lores : [])]]).filter(p => p[1].length)
      .map(([k, xs]) => field(t.picks[k], select([option('', t.none), ...xs.map(x => option(x.id, priced(x.n[n], x.p)))], l[k] || '', change(v => { l[k] = v; }))));
    const tables = {};
    for (const x of f.extras) if (x.k === 'enh') (tables[x.t[0]] ||= []).push(x);
    const enh = Object.values(tables).flatMap(xs => {
      const targets = x => es.filter(e => x.e.includes(e.u)), label = xs[0].t[n];
      const who = (x, k, fn) => select([option('', '—'), ...targets(x).map(e => option(e.key, f.units[e.u].n[n] + (es.filter(o => o.u === e.u).length > 1 ? ` (${e.reg === undefined ? t.aux : `${t.regiment} ${e.reg + 1}`})` : '')))], k, change(fn));
      if (xs[0].many) return xs.map(x => field(`${label}: ${priced(x.n[n], x.p)}`, who(x, (l.enh[x.id] || [''])[0], v => { if (v) l.enh[x.id] = [v]; else delete l.enh[x.id]; })));
      const cur = xs.find(x => l.enh[x.id]), ok = xs.filter(x => targets(x).length);
      const pick = select([option('', t.none), ...xs.map(x => Object.assign(option(x.id, priced(x.n[n], x.p)), { disabled: !targets(x).length }))], cur ? cur.id : '', change(v => { const k = cur && l.enh[cur.id][0]; xs.forEach(x => delete l.enh[x.id]); if (v) { const x = xs.find(y => y.id === v), ts = targets(x); l.enh[v] = [(ts.find(e => e.key === k) || ts[0]).key]; } }));
      pick.disabled = !ok.length;
      const w = cur && who(cur, l.enh[cur.id][0], v => { if (v) l.enh[cur.id] = [v]; else delete l.enh[cur.id]; });
      if (w) w.setAttribute('aria-label', label);
      return [el('div', { className: 'field' }, field(label, pick), w)];
    });
    const cards = on(el('input', { type: 'checkbox', checked: st.cards && !!f.cards, disabled: !f.cards }), 'change', change(() => { st.cards = cards.checked; }));
    const reset = on(el('button', { type: 'button', textContent: t.reset }), 'click', change(() => { l.colors = palette(f); }));
    const clear = on(el('button', { type: 'button', textContent: t.clear }), 'click', () => { if (confirm(t.sure)) { Object.assign(l, EMPTY()); render(); } });
    const back = on(el('button', { type: 'button', textContent: `← ${t.home}` }), 'click', goHome);
    const colors = el('div', { id: 'mColors', className: 'row' }, ...l.colors.map((c, i) => { const inp = on(el('input', { type: 'color', value: c }), 'input', () => { l.colors[i] = inp.value; renderOutput(); }); return el('label', {}, t.palette[i], ' ', inp); }));
    const set = (legend, ...kids) => el('fieldset', {}, el('legend', { textContent: legend }), ...kids);
    $('mSetup').replaceChildren(back, el('div', { className: 'field' }, el('span', { textContent: t.faction }), f.n[n]), field(t.name, name), field(t.limit, limit),
      set(t.options, ...picks), set(t.enh, ...enh), set(t.content, el('label', { className: 'check' }, cards, t.cards), !f.cards && el('small', { textContent: t.noCards })),
      set(t.colors, colors, el('div', { className: 'row' }, reset, clear)), el('small', { textContent: t.src(D.date) }));
  }
  function issues() {
    const f = faction(), t = ui(), n = li();
    return R.check(f, D.lores, list()).map(o => ({ level: o.level, text: t.issue[o.code]({ ...o, name: o.u !== undefined && f.units[o.u].n[n], needName: o.need !== undefined && f.units[o.need].n[n], xName: o.x && o.x.n[n], xType: o.x && o.x.t[n] }) }));
  }
  function loadCards(f) {
    if (!f.cards || (window.SH_CARDS && SH_CARDS[f.id]) || cardsLoading[f.id]) return;
    cardsLoading[f.id] = true;
    document.head.append(on(el('script', { src: `data/cards/${f.id}.js` }), 'load', renderOutput));
  }
  function renderOutput() {
    if ($('matched').hidden) return;  // las fichas pueden llegar después de salir del ejército
    const f = faction(), l = list(), t = ui(), pts = R.total(f, D.lores, l), is = issues(), title = l.name.trim() || f.n[li()];
    loadCards(f); SHApp.theme(l.colors[0]);
    const cards = st.cards && f.cards && window.SH_CARDS && SH_CARDS[f.id];
    pages = SHMatchedSheet.build({ faction: f, lores: D.lores, list: l, cards, lang: lang(), colors: l.colors, name: l.name.trim(), date: D.date, issues: is.filter(i => i.level === 'error').map(i => i.text) });
    const btn = on(el('button', { type: 'button', textContent: t.download }), 'click', () => S.toPDF(pages, title).save(title.replace(/[\\/:*?"<>|]+/g, '').trim() + '.pdf'));
    const owned = on(el('input', { type: 'checkbox', checked: st.owned }), 'change', change(() => { st.owned = owned.checked; }));
    $('mBar').replaceChildren(el('strong', { className: pts > l.limit ? 'over' : '', textContent: `${pts} / ${l.limit} ${t.pts}` }), el('label', { className: 'check' }, owned, t.owned), btn);
    btn.disabled = !l.regs.length && !l.aux.length;
    $('mIssues').replaceChildren(el('ul', {}, ...is.map(i => el('li', { className: i.level, textContent: i.text }))));
    $('mPages').replaceChildren(...(btn.disabled ? [] : pages.map((p, i) => el('div', { innerHTML: S.toSVG(p, `${title} ${i + 1}`) }))));
    save();
  }
  function render() { renderSetup(); renderRegs(); renderOutput(); }
  const goHome = () => { open = null; show(); scrollTo(0, 0); };
  const enter = id => { open = id; show(); scrollTo(0, 0); };
  /** Portada: los ejércitos guardados y el formulario para crear otro. */
  function renderHome() {
    const t = ui(), n = li(), facs = [...D.factions].sort((a, b) => a.n[n].localeCompare(b.n[n], lang()));
    const name = el('input', { type: 'text', maxLength: 60 }), limit = el('input', { type: 'number', min: 100, step: 50, value: 2000 });
    limit.setAttribute('list', 'mLimits');
    const fac = select(facs.map(x => option(x.id, x.n[n])), st.faction, v => { st.faction = v; save(); });
    $('mNew').onsubmit = e => {
      e.preventDefault();
      const l = { id: `a${st.next++}`, faction: fac.value, name: name.value.trim(), limit: Math.max(100, +limit.value || 2000), ...EMPTY(), colors: palette(byId[fac.value]), v: D.date };
      st.armies.unshift(l); enter(l.id);
    };
    $('mNew').replaceChildren(el('fieldset', {}, el('legend', { textContent: t.newArmy }), field(t.faction, fac), field(t.name, name), field(t.limit, limit), el('button', { type: 'submit', className: 'primary', textContent: t.create })));
    const cards = armies().map(a => {
      const l = list(a), f = byId[l.faction], title = l.name.trim() || f.n[n], pts = R.total(f, D.lores, l), bad = R.check(f, D.lores, l).filter(o => o.level === 'error').length;
      const go = on(el('button', { type: 'button', className: 'primary', textContent: t.open }), 'click', () => enter(l.id));
      const del = on(el('button', { type: 'button', textContent: t.del }), 'click', () => { if (confirm(t.sureDel(title))) { st.armies = st.armies.filter(x => x.id !== l.id); save(); renderHome(); } });
      go.setAttribute('aria-label', `${t.open}: ${title}`); del.setAttribute('aria-label', `${t.del}: ${title}`);
      const card = el('section', { className: 'reg army' }, el('h2', {}, el('span', { textContent: title }), el('span', { textContent: `${pts} / ${l.limit} ${t.pts}` })),
        el('p', { textContent: f.n[n] }), el('p', { textContent: [t.summary(l.regs.length, R.entries(l).length), bad && t.errors(bad)].filter(Boolean).join(' · ') }), el('div', { className: 'row' }, go, del));
      card.style.borderLeftColor = l.colors[0];
      return card;
    });
    $('mArmies').replaceChildren(...(cards.length ? cards : [el('section', { className: 'reg' }, el('p', { textContent: t.noArmies }))]));
  }
  function show() {
    if (open && !army()) open = null;
    const m = st.mode === 'matched', inv = st.mode === 'inventory', col = st.mode === 'spearheads';
    $('spearhead').hidden = m || inv || col; $('matched').hidden = !m || !open; $('mHome').hidden = !m || !!open; $('inventory').hidden = !inv; $('collection').hidden = !col;
    document.querySelectorAll('[data-mode]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.mode === st.mode); if (b.dataset.mode === 'matched') b.textContent = ui().tab; if (b.dataset.mode === 'inventory') b.textContent = SHInventory.tab(); if (b.dataset.mode === 'spearheads') b.textContent = SHSpearheads.tab(); });
    if (inv) SHInventory.show();
    if (col) SHSpearheads.show();
    if (m) { document.querySelector('h1').textContent = document.title = ui().mApp; if (open) render(); else { SHApp.theme('#1b3f6b'); renderHome(); save(); } }
  }
  $('mSetup').addEventListener('submit', e => e.preventDefault());
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { st.mode = b.dataset.mode; open = null; save(); if (st.mode === 'spearhead') { show(); SHApp.redraw(); } else show(); }));
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', show));
  // Otra pestaña ha cambiado los ejércitos: se recargan para no pisarlos. Sin guardar, para que no se respondan entre ellas.
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    const { mode } = st;
    load(); st.mode = mode;
    if (mode === 'matched') { quiet = true; try { show(); } finally { quiet = false; } }
  });
  SHApp.ready.then(show);
})();
