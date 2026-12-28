(() => {
  const S = SHSheet, $ = id => document.getElementById(id), KEY = 'sh-sheets';
  const UI = {
    es: { app: 'Hojas de ejército para Spearhead', army: 'Ejército', name: 'Nombre de tu ejército', download: 'Descargar PDF', many: 'Exportar varias hojas…', error: 'No se ha podido crear el PDF: ',
      choices: 'Elección para la partida', regiment: 'Habilidad de regimiento', enh: 'Mejora', allPick: 'Mostrar todas',
      colors: 'Colores', reset: 'Colores de la facción', white: 'Papel blanco', borrow: 'Usar los colores de otra facción', choose: 'Elegir…', content: 'Contenido',
      showRules: 'Rasgos, regimiento y mejoras', showUnits: 'Habilidades de unidad', showGlossary: 'Glosario de habilidades de arma', showReminder: 'Recordatorio de partida',
      units: 'Unidades', palette: ['Principal', 'Acento', 'Papel', 'Texto'],
      saved: f => `Descargado: ${f}`, tight: 'El texto queda pequeño. Oculta contenido o unidades para agrandarlo.', nofit: 'No cabe en una página. Oculta contenido o algunas unidades.', none: 'Marca al menos una unidad.' },
    en: { app: 'Spearhead army sheets', army: 'Army', name: 'Your army’s name', download: 'Download PDF', many: 'Export several sheets…', error: 'The PDF could not be created: ',
      choices: 'Choices for the battle', regiment: 'Regiment ability', enh: 'Enhancement', allPick: 'Show all',
      colors: 'Colours', reset: 'Faction colours', white: 'White paper', borrow: 'Use another faction’s colours', choose: 'Choose…', content: 'Content',
      showRules: 'Traits, regiment and enhancements', showUnits: 'Unit abilities', showGlossary: 'Weapon ability glossary', showReminder: 'Game reminder',
      units: 'Units', palette: ['Main', 'Accent', 'Paper', 'Text'],
      saved: f => `Downloaded: ${f}`, tight: 'The text is small. Hide some content or units to make it bigger.', nofit: 'It does not fit on one page. Hide some content or units.', none: 'Tick at least one unit.' },
  };
  const FLAGS = ['showRules', 'showUnits', 'showGlossary', 'showReminder'];
  const armies = SH_DATA, byId = Object.fromEntries(armies.map(a => [a.id, a]));
  // Por ejército se recuerdan nombre, colores, unidades ocultas y elecciones.
  let st = { lang: 'es', army: 'yndrastas-spearhead', showRules: true, showUnits: true, showGlossary: true, showReminder: false, per: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && byId[s.army] && UI[s.lang]) st = { ...st, ...s }; } catch { /* sin almacenamiento */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* sin almacenamiento */ } };
  const palette = id => [...SH_PALETTES[byId[id].en.faction]];
  const defaults = id => ({ name: '', colors: palette(id), hidden: [], regiment: '', enh: '' });
  const per = () => {
    const p = (st.per[st.army] ||= {});
    for (const [k, v] of Object.entries(defaults(st.army))) p[k] ??= v;
    return p;
  };
  /** Hoja de un ejército con lo que tenga guardado; null si no cabe en una página o no le quedan unidades. */
  function sheet(id) {
    const p = { ...defaults(id), ...st.per[id] };
    if (p.hidden.length >= byId[id][st.lang].sheets.length) return null;
    const res = S.build({ ...st, ...p, army: byId[id] });
    return res.fits ? res : null;
  }
  const army = () => byId[st.army][st.lang];
  const title = () => per().name.trim() || army().name;
  let result;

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
    renderArmy();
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
  /** Tiñe la interfaz con el color principal. */
  function theme(color) {
    document.documentElement.style.setProperty('--p', color);
    const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    document.documentElement.style.setProperty('--on', r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#111' : '#fff');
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
    if (!$('spearhead').hidden) theme(p.colors[0]);
    save();
  }

  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { st.lang = b.dataset.lang; renderText(); }));
  $('army').addEventListener('change', e => { st.army = e.target.value; renderArmy(); });
  $('name').addEventListener('input', e => { per().name = e.target.value; renderSheet(); });
  for (const k of FLAGS) $(k).addEventListener('change', e => { st[k] = e.target.checked; renderSheet(); });
  for (const k of ['regiment', 'enh']) $(k).addEventListener('change', e => { per()[k] = e.target.value; renderSheet(); });
  $('reset').addEventListener('click', () => { per().colors = palette(st.army); renderArmy(); });
  $('white').addEventListener('click', () => { per().colors[2] = '#ffffff'; renderArmy(); });
  $('borrow').addEventListener('change', e => { if (e.target.value) { per().colors = [...SH_PALETTES[e.target.value]]; e.target.value = ''; renderArmy(); } });
  $('many').addEventListener('click', () => SHExport.open([st.army], true));
  $('controls').addEventListener('submit', e => {
    e.preventDefault(); cancelAnimationFrame(frame); drawSheet();
    if ($('download').disabled) return;
    const file = title().replace(/[\\/:*?"<>|]+/g, '').trim() + '.pdf';
    try { S.toPDF(result, title()).save(file); $('status').textContent = UI[st.lang].saved(file); } catch (err) { $('status').textContent = UI[st.lang].error + err.message; }
  });

  const fonts = S.FAMS.map(f => new FontFace('sh-' + f, `url(data:font/ttf;base64,${SH_FONTS[f]})`));
  // js/matched.js arranca después y comparte idioma, color y fuentes.
  window.SHApp = { theme, lang: () => st.lang, sheet, redraw: renderText, ready: Promise.all(fonts.map(f => f.load().then(x => document.fonts.add(x)))).catch(() => {}).then(renderText) };
})();
