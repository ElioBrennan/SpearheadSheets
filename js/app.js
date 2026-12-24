(() => {
  const S = SHSheet, $ = id => document.getElementById(id), KEY = 'sh-sheets', PAGE = 120;
  const UI = {
    es: { app: 'Hojas de ejército para Spearhead', tabSheet: 'Hoja de ejército', tabAbilities: 'Habilidades', army: 'Ejército', name: 'Nombre de tu ejército', download: 'Descargar PDF',
      choices: 'Elección para la partida', regiment: 'Habilidad de regimiento', enh: 'Mejora', allPick: 'Mostrar todas',
      colors: 'Colores', reset: 'Colores de la facción', white: 'Papel blanco', borrow: 'Usar los colores de otra facción', choose: 'Elegir…', content: 'Contenido',
      showRules: 'Rasgos, regimiento y mejoras', showUnits: 'Habilidades de unidad', showGlossary: 'Glosario de habilidades de arma', showReminder: 'Recordatorio de partida',
      units: 'Unidades', search: 'Buscar', category: 'Categoría', phase: 'Momento', all: 'Todas', allPhases: 'Todos', palette: ['Principal', 'Acento', 'Papel', 'Texto'],
      saved: f => `Descargado: ${f}`, tight: 'El texto queda pequeño. Oculta contenido o unidades para agrandarlo.', nofit: 'No cabe en una página. Oculta contenido o algunas unidades.', none: 'Marca al menos una unidad.',
      count: n => `${n} ${n === 1 ? 'resultado' : 'resultados'}`, nores: 'Nada coincide con la búsqueda. Prueba con otra palabra o quita los filtros.', more: 'Mostrar más', error: 'No se ha podido generar el PDF: ',
      cats: { weapon: 'Habilidades de arma', keyword: 'Claves', reminder: 'Recordatorio de partida', traits: 'Rasgos de batalla', regiment: 'Habilidades de regimiento', enh: 'Mejoras', unit: 'Habilidades de unidad' },
      phases: { deploy: 'Despliegue', start: 'Inicio de ronda o turno', hero: 'Fase de héroe', move: 'Fase de movimiento', shoot: 'Fase de disparo', charge: 'Fase de carga', combat: 'Fase de combate', end: 'Final del turno', reaction: 'Reacción', passive: 'Pasiva' } },
    en: { app: 'Spearhead army sheets', tabSheet: 'Army sheet', tabAbilities: 'Abilities', army: 'Army', name: 'Your army’s name', download: 'Download PDF',
      choices: 'Choices for the battle', regiment: 'Regiment ability', enh: 'Enhancement', allPick: 'Show all',
      colors: 'Colours', reset: 'Faction colours', white: 'White paper', borrow: 'Use another faction’s colours', choose: 'Choose…', content: 'Content',
      showRules: 'Traits, regiment and enhancements', showUnits: 'Unit abilities', showGlossary: 'Weapon ability glossary', showReminder: 'Game reminder',
      units: 'Units', search: 'Search', category: 'Category', phase: 'Timing', all: 'All', allPhases: 'All', palette: ['Main', 'Accent', 'Paper', 'Text'],
      saved: f => `Downloaded: ${f}`, tight: 'The text is small. Hide some content or units to make it bigger.', nofit: 'It does not fit on one page. Hide some content or units.', none: 'Tick at least one unit.',
      count: n => `${n} ${n === 1 ? 'result' : 'results'}`, nores: 'Nothing matches your search. Try another word or clear the filters.', more: 'Show more', error: 'The PDF could not be generated: ',
      cats: { weapon: 'Weapon abilities', keyword: 'Keywords', reminder: 'Game reminder', traits: 'Battle traits', regiment: 'Regiment abilities', enh: 'Enhancements', unit: 'Unit abilities' },
      phases: { deploy: 'Deployment', start: 'Start of round or turn', hero: 'Hero phase', move: 'Movement phase', shoot: 'Shooting phase', charge: 'Charge phase', combat: 'Combat phase', end: 'End of turn', reaction: 'Reaction', passive: 'Passive' } },
  };
  const FLAGS = ['showRules', 'showUnits', 'showGlossary', 'showReminder'];
  const armies = SH_DATA, byId = Object.fromEntries(armies.map(a => [a.id, a]));
  // Por ejército se recuerdan nombre, colores, unidades ocultas y elecciones.
  let st = { lang: 'es', army: 'yndrastas-spearhead', showRules: true, showUnits: true, showGlossary: true, showReminder: false, per: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && byId[s.army] && UI[s.lang]) st = { ...st, ...s }; } catch { /* sin almacenamiento */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* sin almacenamiento */ } };
  const palette = id => [...SH_PALETTES[byId[id].en.faction]];
  const per = () => {
    const p = (st.per[st.army] ||= {});
    p.name ??= ''; p.colors ??= palette(st.army); p.hidden ??= []; p.regiment ??= ''; p.enh ??= '';
    return p;
  };
  const army = () => byId[st.army][st.lang];
  const title = () => per().name.trim() || army().name;
  let result, shown = PAGE;

  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const option = (value, textContent) => el('option', { value, textContent });
  const sorted = list => list.sort((a, b) => a[1].localeCompare(b[1], st.lang));
  /** Ejércitos agrupados por facción. */
  function armyGroups() {
    const f = {};
    for (const a of armies) (f[a[st.lang].faction] ||= []).push([a.id, a[st.lang].name]);
    return sorted(Object.keys(f).map(k => [k, k])).map(([k]) => el('optgroup', { label: k }, ...sorted(f[k]).map(o => option(...o))));
  }

  function renderText() {
    const u = UI[st.lang];
    document.documentElement.lang = st.lang; document.title = u.app;
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = u[e.dataset.t]; });
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === st.lang));
    $('army').replaceChildren(...armyGroups()); $('army').value = st.army;
    const fac = new Map(armies.map(a => [a.en.faction, a[st.lang].faction]));
    $('borrow').replaceChildren(option('', u.choose), ...sorted([...fac]).map(o => option(...o)));
    for (const [id, names, all] of [['cat', u.cats, u.all], ['phase', u.phases, u.allPhases]]) {
      const v = $(id).value;
      $(id).replaceChildren(option('', all), ...Object.keys(names).map(c => option(c, names[c]))); $(id).value = v;
    }
    renderArmy(); renderAbilities();
  }
  function renderArmy() {
    const p = per(), u = UI[st.lang];
    $('name').value = p.name; $('name').placeholder = army().name;
    for (const k of FLAGS) $(k).checked = st[k];
    for (const k of ['regiment', 'enh']) { $(k).replaceChildren(option('', u.allPick), ...army()[k].map((a, i) => option(i, a.name))); $(k).value = p[k]; }
    $('colors').replaceChildren(...p.colors.map((c, i) => {
      const inp = el('input', { type: 'color', value: c });
      inp.addEventListener('input', () => { p.colors[i] = inp.value; renderSheet(); });
      return el('label', {}, u.palette[i], inp);
    }));
    $('units').replaceChildren(...army().sheets.map((s, i) => {
      const inp = el('input', { type: 'checkbox', checked: !p.hidden.includes(i) });
      inp.addEventListener('change', () => { p.hidden = inp.checked ? p.hidden.filter(x => x !== i) : [...p.hidden, i]; renderSheet(); });
      return el('label', { className: 'check' }, inp, s.name);
    }));
    renderSheet();
  }
  let frame;
  function renderSheet() { cancelAnimationFrame(frame); frame = requestAnimationFrame(drawSheet); }
  function drawSheet() {
    const p = per(), u = UI[st.lang];
    result = S.build({ ...st, ...p, army: byId[st.army] });
    $('preview').innerHTML = S.toSVG(result, title());
    const none = p.hidden.length >= army().sheets.length;
    $('download').disabled = none || !result.fits;
    $('status').textContent = none ? u.none : !result.fits ? u.nofit : result.minPt < 6 ? u.tight : '';
    document.documentElement.style.setProperty('--p', p.colors[0]);
    const [r, g, b] = [1, 3, 5].map(i => parseInt(p.colors[0].slice(i, i + 2), 16));
    document.documentElement.style.setProperty('--on', r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#111' : '#fff');
    save();
  }

  // ---------- Buscador de habilidades ----------
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const index = {};
  function entries(lang) {
    if (index[lang]) return index[lang];
    const i = lang === 'es' ? 1 : 0, out = [];
    const own = (cat, table) => { for (const g of Object.values(table)) out.push({ cat, name: g[i], where: g[1 - i], text: [g[2 + i]] }); };
    own('weapon', SH_WEAPON); own('keyword', SH_KEYWORDS); own('reminder', SH_REMINDER);
    for (const a of armies) {
      const e = a[lang];
      for (const cat of ['traits', 'regiment', 'enh']) for (const x of e[cat]) out.push({ ...x, cat, name: x.name || e.name, where: `${e.name}, ${e.faction}`, id: a.id });
      for (const u of e.sheets) for (const x of u.abilities) out.push({ ...x, cat: 'unit', where: `${u.name}, ${e.name}`, id: a.id });
    }
    for (const x of out) { x.key = norm([x.name, x.where, x.when, x.kw, ...x.text].join(' ')); if (x.id) x.phase = S.phase(x.when); }
    const order = Object.keys(UI.es.cats);
    out.sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat) || a.name.localeCompare(b.name, lang));
    return index[lang] = out;
  }
  const rich = s => s.split('**').map((t, i) => (i % 2 ? el('b', { textContent: t }) : t));
  function renderAbilities() {
    const u = UI[st.lang], words = norm($('q').value.trim()).split(/\s+/).filter(Boolean), cat = $('cat').value, ph = $('phase').value;
    const list = entries(st.lang).filter(x => (!cat || x.cat === cat) && (!ph || x.phase === ph) && words.every(w => x.key.includes(w)));
    const out = []; let last, dl;
    for (const x of list.slice(0, shown)) {
      if (x.cat !== last) { last = x.cat; out.push(el('h2', { textContent: u.cats[last] }), dl = el('dl')); }
      const dd = el('dd');
      if (x.when) { const t = el('span', { className: 't', textContent: x.when + (x.kw ? ` [${x.kw}]` : '') }); t.style.color = S.phaseColor(x.phase); dd.append(t); }
      for (const p of x.text) dd.append(el('p', {}, ...rich(p)));
      dl.append(el('div', { className: 's' }, el('dt', {}, x.name + ' ', el('small', { textContent: x.where })), dd));
    }
    if (list.length > shown) {
      const b = el('button', { type: 'button', id: 'more', textContent: u.more });
      b.addEventListener('click', () => { shown += PAGE; renderAbilities(); }); out.push(b);
    }
    $('abilities').replaceChildren(...out); $('count').textContent = list.length ? u.count(list.length) : u.nores;
  }

  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { st.lang = b.dataset.lang; renderText(); }));
  $('army').addEventListener('change', e => { st.army = e.target.value; renderArmy(); });
  $('name').addEventListener('input', e => { per().name = e.target.value; renderSheet(); });
  for (const k of FLAGS) $(k).addEventListener('change', e => { st[k] = e.target.checked; renderSheet(); });
  for (const k of ['regiment', 'enh']) $(k).addEventListener('change', e => { per()[k] = e.target.value; renderSheet(); });
  $('reset').addEventListener('click', () => { per().colors = palette(st.army); renderArmy(); });
  $('white').addEventListener('click', () => { per().colors[2] = '#ffffff'; renderArmy(); });
  $('borrow').addEventListener('change', e => { if (e.target.value) { per().colors = [...SH_PALETTES[e.target.value]]; e.target.value = ''; renderArmy(); } });
  const search = () => { shown = PAGE; renderAbilities(); };
  $('q').addEventListener('input', search); $('cat').addEventListener('change', search); $('phase').addEventListener('change', search);
  for (const v of ['sheet', 'abilities']) $('tab-' + v).addEventListener('click', () => {
    for (const w of ['sheet', 'abilities']) { $('view-' + w).hidden = w !== v; $('tab-' + w).setAttribute('aria-pressed', w === v); }
  });
  $('controls').addEventListener('submit', e => {
    e.preventDefault(); cancelAnimationFrame(frame); drawSheet();
    if ($('download').disabled) return;
    const file = title().replace(/[\\/:*?"<>|]+/g, '').trim() + '.pdf';
    try { S.toPDF(result, title()).save(file); $('status').textContent = UI[st.lang].saved(file); } catch (err) { $('status').textContent = UI[st.lang].error + err.message; }
  });

  const fonts = S.FAMS.map(f => new FontFace('sh-' + f, `url(data:font/ttf;base64,${SH_FONTS[f]})`));
  Promise.all(fonts.map(f => f.load().then(x => document.fonts.add(x)))).finally(renderText);
})();
