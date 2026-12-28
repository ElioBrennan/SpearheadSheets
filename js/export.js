/* Ventana para exportar varias hojas de Spearhead a un solo PDF, una por página.
   Cada hoja sale como en la pestaña Spearhead: con el nombre, los colores y las elecciones guardadas de ese ejército. */
window.SHExport = (() => {
  const { el, on, field, button } = SHInventory.kit, dialog = document.getElementById('export');
  const UI = {
    es: { title: 'Exportar varias hojas', intro: 'Un solo PDF con una página por ejército. Cada hoja lleva el nombre, los colores y las elecciones que le hayas puesto en la pestaña Spearhead, y el contenido marcado allí.',
      search: 'Buscar ejército o facción', all: 'Marcar todos', found: 'Marcar los encontrados', mine: 'Marcar mis Spearheads', none: 'Desmarcar todos', empty: 'Ningún ejército coincide con la búsqueda.',
      file: 'Nombre del archivo', fileName: 'Spearheads', go: n => (n === 1 ? 'Exportar 1 hoja' : `Exportar ${n} hojas`), goNone: 'Exportar', close: 'Cerrar',
      working: (i, n) => `Preparando ${i} de ${n}…`, saved: (f, n) => `Descargado: ${f} (${n === 1 ? '1 página' : `${n} páginas`})`,
      bad: names => `No se ha exportado nada. Estas hojas no caben en una página o no tienen unidades marcadas: ${names}. Ajústalas en la pestaña Spearhead o desmárcalas aquí.`, error: 'No se ha podido crear el PDF: ' },
    en: { title: 'Export several sheets', intro: 'A single PDF with one page per army. Each sheet has the name, colours and choices you gave it in the Spearhead tab, and the content ticked there.',
      search: 'Search army or faction', all: 'Tick all', found: 'Tick results', mine: 'Tick my Spearheads', none: 'Untick all', empty: 'No army matches your search.',
      file: 'File name', fileName: 'Spearheads', go: n => (n === 1 ? 'Export 1 sheet' : `Export ${n} sheets`), goNone: 'Export', close: 'Close',
      working: (i, n) => `Preparing ${i} of ${n}…`, saved: (f, n) => `Downloaded: ${f} (${n === 1 ? '1 page' : `${n} pages`})`,
      bad: names => `Nothing was exported. These sheets do not fit on one page or have no units ticked: ${names}. Adjust them in the Spearhead tab or untick them here.`, error: 'The PDF could not be created: ' },
  };
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const pause = () => new Promise(done => setTimeout(done));
  let picked = new Set(), run = 0;

  /** Abre la ventana con esos ejércitos marcados. Con `keep` se respeta la selección anterior si había varios. */
  function open(ids, keep = false) {
    const lang = SHApp.lang(), t = UI[lang], byText = (a, b) => a.localeCompare(b, lang);
    if (!keep || picked.size < 2) picked = new Set(ids);
    // El orden de la lista, por facción y nombre, es también el de las páginas.
    const rows = SH_DATA.map(a => ({ id: a.id, name: a[lang].name, faction: a[lang].faction })).sort((a, b) => byText(a.faction, b.faction) || byText(a.name, b.name));
    const groups = [];
    for (const r of rows) {
      r.box = on(el('input', { type: 'checkbox', checked: picked.has(r.id) }), 'change', () => { picked[r.box.checked ? 'add' : 'delete'](r.id); update(); });
      r.label = el('label', { className: 'check' }, r.box, r.name);
      if (groups.at(-1)?.faction !== r.faction) groups.push({ faction: r.faction, rows: [] });
      groups.at(-1).rows.push(r);
    }
    for (const g of groups) g.node = el('fieldset', {}, el('legend', { textContent: g.faction }), ...g.rows.map(r => r.label));

    const mark = (list, value) => { for (const r of list) { r.box.checked = value; picked[value ? 'add' : 'delete'](r.id); } update(); };
    const owned = new Set(SHSpearheads.data().map(e => e.id));
    const search = on(el('input', { type: 'text', autocomplete: 'off' }), 'input', filter);
    const all = button('all', t.all, t.all, () => mark(rows.filter(r => !r.label.hidden), true));
    const mine = owned.size > 0 && button('mine', t.mine, t.mine, () => mark(rows.filter(r => owned.has(r.id)), true));
    const none = button('none', t.none, t.none, () => mark(rows, false));
    const empty = el('p', { textContent: t.empty, hidden: true });
    const list = el('div', { className: 'xList' }, el('div', {}, ...groups.map(g => g.node)), empty);
    const file = el('input', { type: 'text', maxLength: 80, value: t.fileName, autocomplete: 'off' });
    const status = el('p', { className: 'xStatus' });
    status.setAttribute('role', 'status');
    const go = button('go', '', '', save, { className: 'primary' });
    const controls = el('fieldset', { className: 'xBody' }, field(t.search, search), el('div', { className: 'row' }, all, mine, none), list, field(t.file, file));

    function filter() {
      const words = plain(search.value).split(/\s+/).filter(Boolean);
      for (const g of groups) {
        for (const r of g.rows) r.label.hidden = !words.every(w => plain(`${r.name} ${r.faction}`).includes(w));
        g.node.hidden = g.rows.every(r => r.label.hidden);
      }
      empty.hidden = groups.some(g => !g.node.hidden);
      all.textContent = all.ariaLabel = words.length ? t.found : t.all;
    }
    function update() {
      status.textContent = '';
      go.textContent = go.ariaLabel = picked.size ? t.go(picked.size) : t.goNone;
      go.disabled = !picked.size;
    }
    async function save() {
      const me = ++run, chosen = rows.filter(r => picked.has(r.id)), pages = [], bad = [];
      controls.disabled = go.disabled = true;
      let message;
      try {
        for (const [i, r] of chosen.entries()) {
          status.textContent = t.working(i + 1, chosen.length);
          await pause();
          if (me !== run) return; // Se ha cerrado la ventana.
          const page = SHApp.sheet(r.id);
          if (page) pages.push(page); else bad.push(r.name);
        }
        if (bad.length) message = t.bad(bad.join(', '));
        else {
          const name = file.value.replace(/[\\/:*?"<>|]+/g, '').trim().replace(/\.pdf$/i, '') || t.fileName;
          SHSheet.toPDF(pages, name).save(name + '.pdf');
          message = t.saved(name + '.pdf', pages.length);
        }
      } catch (err) { message = t.error + err.message; }
      controls.disabled = go.disabled = false;
      status.textContent = message;
      go.focus();
    }

    const title = el('h2', { id: 'xTitle', textContent: t.title });
    dialog.replaceChildren(title, el('p', { textContent: t.intro }), controls, status,
      el('div', { className: 'row xEnd' }, button('close', t.close, t.close, () => dialog.close()), go));
    update();
    dialog.showModal();
    // La lista se abre a la altura del primer ejército marcado.
    const first = rows.find(r => r.box.checked);
    list.scrollTop = first ? first.label.getBoundingClientRect().top - list.getBoundingClientRect().top - 40 : 0;
    search.focus();
  }
  dialog.addEventListener('close', () => { run++; });
  // Pulsar fuera de la ventana la cierra.
  dialog.addEventListener('pointerdown', e => {
    const b = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) dialog.close();
  });
  return { open };
})();
