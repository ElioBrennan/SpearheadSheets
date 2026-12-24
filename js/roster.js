/* Reglas de composición de ejército 2026-27 para el juego equilibrado. Sin interfaz: recibe la facción
   (data/matched.js) y la lista, y devuelve opciones, puntos y avisos.
   Lista: { limit, general, regs: [{ k, hero, units: [{ k, u, x2 }] }], aux: [{ k, u, x2 }], formation, spell, prayer,
   manifestation, terrain, enh: { idMejora: [k] } }. `u` y `hero` son índices de faction.units; `k` identifica cada unidad. */
window.SHRoster = (() => {
  const MAX_REGS = 5, SURCHARGE = 20, UNDERSPEND = 50;
  const PICKS = ['formation', 'spell', 'prayer', 'manifestation', 'terrain'];

  /** ¿Caben estas unidades en las opciones del héroe? Las opciones «0-1» se reparten sin repetir plaza. */
  function fits(slots, members) {
    const owner = slots.map(() => []);
    const place = (m, seen) => slots.some(([max, , who], s) => {
      if (seen.has(s) || !who.includes(members[m])) return false;
      seen.add(s);
      if (!max || owner[s].length < max) { owner[s].push(m); return true; }
      return owner[s].some((other, i) => { if (!place(other, seen)) return false; owner[s][i] = m; return true; });
    });
    // Primero las que tienen una opción sin límite: así no ocupan plazas de las demás.
    return members.every((_, m) => place(m, new Set()));
  }
  const capacity = (list, r) => (r === list.general ? 4 : 3);
  const counted = (f, reg) => reg.units.filter(e => !f.units[e.u].free).length;
  const isIn = (list, i) => list.regs.some(r => r.hero === i || r.units.some(e => e.u === i)) || list.aux.some(e => e.u === i);
  const inArmy = (list, i) => list.regs.reduce((n, r) => n + (r.hero === i) + r.units.filter(e => e.u === i).length, 0) + list.aux.filter(e => e.u === i).length;
  const uniqueTaken = (f, list, i) => f.units[i].u && f.units.some((x, j) => x.u === f.units[i].u && isIn(list, j));

  /** Motivos que impiden tener la unidad `i` en el regimiento `reg`, aparte de las opciones del héroe. */
  function regimentClash(f, reg, i, members) {
    const u = f.units[i];
    if (u.only && !u.only.includes(reg.hero)) return true;
    if (u.needs && (!members.some(m => u.needs.includes(m)) || members.filter(m => m === i).length > 1)) return true;
    return !!u.lim && !f.units[reg.hero].skryre && members.filter(m => f.units[m].lim === u.lim).length > 1;
  }
  function canJoin(f, list, r, i) {
    const reg = list.regs[r], u = f.units[i], members = [...reg.units.map(e => e.u), i];
    if (!u.free && counted(f, reg) >= capacity(list, r)) return false;
    return !uniqueTaken(f, list, i) && (!u.per || inArmy(list, i) < u.per.reduce((n, h) => n + inArmy(list, h), 0))
      && !(u.not && u.not.some(j => isIn(list, j))) && !regimentClash(f, reg, i, members) && fits(f.units[reg.hero].slots, members);
  }
  const canLead = (f, list, i) => !!f.units[i].h && !f.units[i].only && !uniqueTaken(f, list, i) && !(f.units[i].not && f.units[i].not.some(j => isIn(list, j)));
  const required = u => !!u.slots && u.slots.some(s => s[1]);
  const canAux = (f, list, i) => {
    const u = f.units[i];
    return !u.only && !u.needs && !required(u) && !uniqueTaken(f, list, i) && !(u.not && u.not.some(j => isIn(list, j)))
      && (!u.per || inArmy(list, i) < u.per.reduce((n, h) => n + inArmy(list, h), 0));
  };
  const cost = (f, e) => f.units[e.u].p * (e.x2 ? 2 : 1);
  const surcharge = n => SURCHARGE * n;  // n = posición entre los auxiliares, desde 0

  /** Todas las unidades de la lista, en orden. */
  function entries(list) {
    const out = [];
    list.regs.forEach((r, i) => { out.push({ key: r.k, u: r.hero, reg: i, hero: true }); r.units.forEach(e => out.push({ key: e.k, u: e.u, x2: e.x2, reg: i })); });
    list.aux.forEach((e, i) => out.push({ key: e.k, u: e.u, x2: e.x2, aux: i }));
    return out;
  }
  const extra = (f, lores, id) => f.extras.find(x => x.id === id) || lores.find(x => x.id === id);
  /** Mejoras asignadas: [{ x, entry }]. */
  function enhancements(f, list) {
    const es = entries(list);
    return f.extras.filter(x => x.k === 'enh').flatMap(x => (list.enh[x.id] || []).map(k => ({ x, entry: es.find(e => e.key === k) })).filter(o => o.entry));
  }
  function total(f, lores, list) {
    const units = entries(list).reduce((n, e) => n + cost(f, e) + (e.aux ? surcharge(e.aux) : 0), 0);
    const picks = PICKS.reduce((n, k) => n + (extra(f, lores, list[k])?.p || 0), 0);
    return units + picks + enhancements(f, list).reduce((n, o) => n + o.x.p, 0);
  }

  /** Avisos: [{ level: 'error' | 'info', code, ...datos }]. No bloquean nada. */
  function check(f, lores, list) {
    const out = [], add = (level, code, data = {}) => out.push({ level, code, ...data }), es = entries(list), pts = total(f, lores, list);
    if (pts > list.limit) add('error', 'over', { n: pts - list.limit });
    if (!list.regs.length) add('error', 'noRegiment');
    if (list.regs.length > MAX_REGS) add('error', 'regiments', { n: list.regs.length });
    const masters = es.filter(e => f.units[e.u].w);
    if (list.regs.length) {
      if (masters.length && !masters.some(e => e.hero && e.reg === list.general)) add('error', 'warmaster', { u: masters[0].u });
    }
    list.regs.forEach((r, i) => {
      const hero = f.units[r.hero], members = r.units.map(e => e.u), n = counted(f, r), cap = capacity(list, i);
      if (n > cap) add('error', 'tooMany', { reg: i, n, cap });
      if (!fits(hero.slots, members)) add('error', 'options', { reg: i, u: r.hero });
      for (const s of hero.slots) if (s[1] && !members.some(m => s[2].includes(m))) add('error', 'required', { reg: i, u: r.hero, need: s[2][0] });
      for (const m of new Set(members)) if (regimentClash(f, r, m, members)) add('error', 'clash', { reg: i, u: m });
    });
    const seen = new Set();
    for (const e of es) {
      const u = f.units[e.u];
      if (cost(f, e) > list.limit / 2) add('error', 'half', { u: e.u });
      if (e.x2 && !u.r) add('error', 'reinforce', { u: e.u });
      if (e.aux !== undefined && (required(u) || u.only || u.needs)) add('error', 'auxiliary', { u: e.u });
      if (seen.has(e.u)) continue;
      seen.add(e.u);
      if (u.u && es.filter(x => f.units[x.u].u === u.u).length > 1 && !out.some(o => o.code === 'unique' && f.units[o.u].u === u.u)) add('error', 'unique', { u: e.u });
      if (u.per && inArmy(list, e.u) > u.per.reduce((n, h) => n + inArmy(list, h), 0)) add('error', 'per', { u: e.u, need: u.per[0] });
      if (u.not && u.not.some(j => isIn(list, j)) && u.not[0] > e.u) add('error', 'together', { u: e.u, need: u.not[0] });
    }
    const types = {};
    for (const o of enhancements(f, list)) {
      if (!o.x.e.includes(o.entry.u)) add('error', 'enhTarget', { x: o.x, u: o.entry.u });
      if (!o.x.many) (types[o.x.t[0]] ||= []).push(o.x);
    }
    for (const t of Object.values(types)) if (t.length > 1) add('error', 'enhTable', { x: t[0] });
    if (!list.formation && f.extras.some(x => x.k === 'formation')) add('info', 'formation');
    if (list.aux.length) add('info', 'aux', { n: list.aux.length });
    if (list.regs.length && pts <= list.limit - UNDERSPEND) add('info', 'under', { n: list.limit - pts });
    return out;
  }
  return { fits, canJoin, canLead, canAux, cost, surcharge, entries, extra, enhancements, total, check, capacity, counted, MAX_REGS, PICKS };
})();
