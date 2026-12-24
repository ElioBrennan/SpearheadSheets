/* PDF del juego equilibrado: hoja de lista, reglas de facción y una ficha por cada unidad distinta.
   build() devuelve una lista de páginas con las mismas primitivas que js/sheet.js. */
window.SHMatchedSheet = (() => {
  const { W, H, M, IW, PT, mix, readable, phase, phaseColor, weaponAbility, wardOf, rich, width, wrap, spear, RUN_ON } = SHSheet.kit;
  const R = SHRoster, FOOT = 9.6, TOP = 28, FLOOR = H - FOOT - 3;
  const T = {
    es: { regiment: 'Regimiento', general: 'General', aux: 'Unidades auxiliares', surcharge: 'recargo', points: 'pts', reinforced: 'reforzada', extras: 'Opciones del ejército', enh: 'Mejora', total: 'Total', issues: 'La lista no cumple',
      traits: 'Rasgos de batalla', rules: 'Reglas de la lista', cards: 'Fichas de unidad', gear: 'Equipo', kw: 'Claves', models: n => (n === 1 ? '1 miniatura' : `${n} miniaturas`),
      foot: d => `Hoja de fans no oficial. Puntos: Perfiles de batalla (${d}). Fichas: powered by Wahapedia, con traducción no oficial. Warhammer Age of Sigmar es una marca de Games Workshop Ltd.` },
    en: { regiment: 'Regiment', general: 'General', aux: 'Auxiliary units', surcharge: 'surcharge', points: 'pts', reinforced: 'reinforced', extras: 'Army options', enh: 'Enhancement', total: 'Total', issues: 'This list breaks the rules',
      traits: 'Battle Traits', rules: 'Rules for this list', cards: 'Warscrolls', gear: 'Wargear', kw: 'Keywords', models: n => (n === 1 ? '1 model' : `${n} models`),
      foot: d => `Unofficial fan-made sheet. Points: Battle Profiles (${d}). Warscrolls: powered by Wahapedia. Warhammer Age of Sigmar is a trademark of Games Workshop Ltd.` },
  };

  function build({ faction: f, lores, list, cards, lang, colors, name, date, issues }) {
    const li = lang === 'es' ? 1 : 0, t = T[lang], sheetL = SHSheet.L[lang], [primary, accent, paper, inkRaw] = colors;
    const ink = readable(inkRaw, paper, 7), onPrimary = readable(paper, primary, 7), zebra = mix(paper, primary, 0.08), line = mix(paper, primary, 0.35);
    const soft = readable(mix(ink, paper, 0.3), zebra), accentText = readable(accent, primary), head = readable(primary, paper), statBg = mix(paper, primary, 0.17), onStat = readable(ink, statBg, 7);
    const pages = [], pts = R.total(f, lores, list), title = name || f.n[li];
    let ops, y;
    const rect = (x, yy, w, h, fill) => ops.push({ k: 'r', x, y: yy, w, h, fill });
    const poly = (p, fill) => ops.push({ k: 'p', pts: p, fill });
    const text = (s, x, yy, size, font, color, align = 'l') => {
      if (align !== 'l') { const w = width(s, font, size); x -= align === 'r' ? w : w / 2; }
      ops.push({ k: 't', s, x, y: yy, size, font, color });
    };
    const fit = (s, font, size, max) => Math.min(size, size * max / width(s, font, size));
    const lines = (ls, x, yy, size, lh) => ls.forEach((l, i) => l.forEach(r => r.s.trim() && text(r.s.trimEnd(), x + r.x, yy + i * lh, size, r.font, r.color)));

    function newPage() {
      ops = []; pages.push({ ops }); y = TOP;
      rect(0, 0, W, H, paper); rect(0, 0, W, 21, primary);
      const right = W - M - 20, ts = fit(title, 'title', 28, right - M);
      text(title, M, 8 + ts * PT * 0.34, ts, 'title', onPrimary);
      const info = [name && f.n[li], `${pts} / ${list.limit} ${t.points}`].filter(Boolean).join('  ·  ');
      text(info, M, 17.8, fit(info, 'semi', 11, right - M), 'semi', accentText);
      spear(poly, W - M - 9, 10.5, accent, primary);
      rect(0, 21, W, 1.1, accent);
      rect(0, H - FOOT, W, FOOT, primary); rect(0, H - FOOT, W, 0.8, accent);
      const foot = t.foot(date);
      text(foot, M, H - 3.6, fit(foot, 'body', 6.6, IW - 10), 'body', onPrimary);
      text(String(pages.length), W - M, H - 3.4, 9, 'bold', onPrimary, 'r');
    }
    const room = h => { if (y + h > FLOOR && y > TOP) newPage(); };
    function heading(s, keep = 12) {
      room(6 + keep);
      text(s, M, y + 4, 14, 'title', head);
      const x = M + width(s, 'title', 14) + 2;
      rect(x, y + 2.7, W - M - x, 0.5, accent);
      y += 6.4;
    }

    // ---------- Lista ----------
    const enh = R.enhancements(f, list);
    function row(e) {
      const u = f.units[e.u], fs = 10.5, small = 8.6, mine = enh.filter(o => o.entry.key === e.key), extraPts = e.aux ? R.surcharge(e.aux) : 0;
      const sub = [t.models(u.s * (e.x2 ? 2 : 1)) + (e.x2 ? `, ${t.reinforced}` : ''), ...(extraPts ? [`${t.surcharge} +${extraPts}`] : []), ...mine.map(o => `${o.x.t[li]}: ${o.x.n[li]}${o.x.p ? ` (${o.x.p} ${t.points})` : ''}`)].join('  ·  ');
      const sl = wrap([{ s: sub, font: 'body', color: soft }], small, IW - 28), h = 6 + sl.length * small * PT * 1.15 + 0.8;
      room(h);
      if (e.hero) rect(M, y, 1.2, h - 0.4, accent);
      text(u.n[li], M + 3, y + 4, fit(u.n[li], e.hero ? 'bold' : 'semi', fs, IW - 28), e.hero ? 'bold' : 'semi', ink);
      text(String(R.cost(f, e) + extraPts + mine.reduce((n, o) => n + o.x.p, 0)), W - M - 2, y + 4.2, 11, 'bold', ink, 'r');
      lines(sl, M + 3, y + 7.3, small, small * PT * 1.15);
      y += h; rect(M, y - 0.4, IW, 0.15, line);
      y += 0.5;
    }
    function group(name_, es) {
      room(20);
      const sum = es.reduce((n, e) => n + R.cost(f, e) + (e.aux ? R.surcharge(e.aux) : 0) + enh.filter(o => o.entry.key === e.key).reduce((a, o) => a + o.x.p, 0), 0);
      rect(M, y, IW, 6, primary);
      text(name_, M + 2.5, y + 4.3, 11, 'bold', onPrimary); text(`${sum} ${t.points}`, W - M - 2, y + 4.3, 11, 'bold', onPrimary, 'r');
      y += 6.8; es.forEach(row); y += 2.6;
    }
    newPage();
    const all = R.entries(list);
    list.regs.forEach((_, i) => group(`${t.regiment} ${i + 1}${i === list.general ? `  ·  ${t.general}` : ''}`, all.filter(e => e.reg === i)));
    const aux = all.filter(e => e.aux !== undefined);
    if (aux.length) group(t.aux, aux);
    const picks = R.PICKS.map(k => R.extra(f, lores, list[k])).filter(Boolean);
    if (picks.length) {
      heading(t.extras, picks.length * 5);
      for (const x of picks) { text(`${x.t[li]}: `, M + 3, y + 3.6, 10, 'semi', soft); text(x.n[li], M + 3 + width(`${x.t[li]}: `, 'semi', 10), y + 3.6, 10, 'bold', ink); text(String(x.p), W - M - 2, y + 3.6, 10, 'bold', ink, 'r'); y += 5; }
      y += 2;
    }
    room(9); rect(M, y, IW, 7.5, statBg);
    text(t.total, M + 2.5, y + 5.4, 13, 'title', onStat); text(`${pts} / ${list.limit} ${t.points}`, W - M - 2, y + 5.4, 13, 'bold', onStat, 'r'); y += 10.5;
    if (issues.length) {
      heading(t.issues, 8);
      for (const s of issues) { const ls = wrap([{ s: '• ' + s, font: 'semi', color: readable('#a11f24', paper) }], 9.5, IW - 3); room(ls.length * 4); lines(ls, M + 3, y + 3.2, 9.5, 3.9); y += ls.length * 3.9 + 0.4; }
    }
    if (!cards) return pages;

    // ---------- Reglas y fichas ----------
    const gs = 8.8, glh = gs * PT * 1.15, gap = 5, bar = 2.2, colW = (IW - gap) / 2, itemGap = 1.5;
    const block = (a, w) => {
      const col = phaseColor(phase(a.when)), top = [{ s: a.name + '  ', font: 'bold', color: head }, { s: `${a.when || sheetL.passive}${a.kw ? ` [${a.kw}]` : ''}. `, font: 'semi', color: readable(col, paper) }], paras = [];
      a.text.forEach((p, i) => { const r = rich(p, ink, ink); if (i && RUN_ON.test(p)) paras[paras.length - 1].push({ s: ' ', font: 'body', color: ink }, ...r); else paras.push(r); });
      return { lines: paras.flatMap((p, i) => wrap(i ? p : [...top, ...p], gs, w - bar)), color: col };
    };
    /** Dos columnas equilibradas; devuelve la altura y cómo pintarlas. */
    const columns = abilities => {
      const one = abilities.length === 1, bs = abilities.map(a => block(a, one ? IW : colW)), hs = bs.map(b => b.lines.length * glh + itemGap), sum = hs.reduce((a, b) => a + b, 0);
      let cut = 1, h = Infinity, acc = 0;
      hs.forEach((v, i) => { acc += v; const m = Math.max(acc, sum - acc); if (m < h) { h = m; cut = i + 1; } });
      return { h: bs.length ? h : 0, paint: y0 => { let yy = y0; bs.forEach((b, i) => { if (i === cut) yy = y0; const x = M + (i < cut ? 0 : colW + gap); rect(x, yy + 0.25, 0.9, b.lines.length * glh - 0.2, b.color); lines(b.lines, x + bar, yy + gs * PT * 0.84, gs, glh); yy += hs[i]; }); } };
    };
    const rules = [[t.traits, cards.rules.traits], ...picks.map(x => [`${x.t[li]}: ${x.n[li]}`, cards.rules[x.id]]), ...enh.map(o => [`${o.x.t[li]}: ${o.x.n[li]} (${f.units[o.entry.u].n[li]})`, cards.rules[o.x.id]])].filter(r => r[1] && r[1][li].length);
    if (rules.length) {
      newPage();
      for (const [name_, r] of rules) { const c = columns(r[li]); heading(name_, c.h); c.paint(y); y += c.h + 1.5; }
    }

    const cx = [0, 62, 76, 90, 104, 118, 132, 146].map(x => M + x);  // arma, 6 atributos y habilidades
    function card(u, s) {
      const fs = 9.4, name_ = u.n[li], c = columns(s.abilities), ws = [...s.ranged.map(w => ({ w, r: 1 })), ...s.melee.map(w => ({ w: [w[0], '–', ...w.slice(1)] }))]
        .map(o => { const n = wrap([{ s: o.w[0], font: o.r ? 'semi' : 'body', color: ink }], fs, 58), ab = wrap([{ s: o.w[7].map(id => weaponAbility(id, lang)).join(', ') || '–', font: 'body', color: ink }], 8, W - M - cx[7] - 1); return { ...o, n, ab, h: Math.max(n.length * 3.8, ab.length * 3.2) + 1.2 }; });
      const gear = s.notes ? wrap([{ s: t.gear + ': ', font: 'semi', color: ink }, { s: s.notes.join(' '), font: 'body', color: ink }], gs, IW) : [];
      const kw = wrap([{ s: t.kw + ': ', font: 'semi', color: soft }, { s: s.kw, font: 'body', color: soft }], 8.2, IW);
      const h = 13.5 + (ws.length ? 5 + ws.reduce((a, r) => a + r.h, 0) + 1.6 : 0) + (gear.length ? gear.length * glh + 1.4 : 0) + c.h + kw.length * 3.4 + 5;
      room(h);
      rect(M, y, IW, 12, primary); rect(M, y + 12, IW, 0.6, accent);
      const stats = [...s.stats.slice(0, 4), wardOf(s) || s.stats[4] || '–'], sx = W - M - 5 * 13;
      text(name_, M + 2.5, y + 6, fit(name_, 'title', 16, sx - M - 5), 'title', onPrimary);
      const sub = [t.models(u.s), `${u.p} ${t.points}`, u.b].join('  ·  ');
      text(sub, M + 2.5, y + 10.3, fit(sub, 'semi', 8.8, sx - M - 5), 'semi', accentText);
      stats.forEach((v, i) => { const x = sx + i * 13; rect(x + 0.6, y + 1, 11.6, 10, statBg); text(sheetL.stats[i], x + 6.4, y + 3.9, 7.4, 'semi', onStat, 'c'); text(v || '–', x + 6.4, y + 9.4, fit(v || '–', 'bold', 14, 10.5), 'bold', onStat, 'c'); });
      y += 13.5;
      if (ws.length) {
        rect(M, y, IW, 4.6, statBg); text(sheetL.weapon, cx[0] + 1.2, y + 3.4, 8.4, 'bold', onStat);
        sheetL.cols.forEach((v, i) => text(v, cx[i + 1] + 7, y + 3.4, 8.4, 'bold', onStat, 'c')); text(sheetL.ability, cx[7] + 1, y + 3.4, 8.4, 'bold', onStat);
        y += 5;
        ws.forEach(({ w, n, ab, h: rh }, j) => {
          if (j % 2) rect(M, y, IW, rh, zebra);
          const mid = y + rh / 2;
          lines(n, cx[0] + 1.2, mid - n.length * 1.9 + 2.9, fs, 3.8);
          for (let k = 1; k < 7; k++) text(w[k] === '-' ? '–' : w[k], cx[k] + 7, mid + 1.15, fs, 'semi', ink, 'c');
          lines(ab, cx[7] + 1, mid - ab.length * 1.6 + 2.4, 8, 3.2);
          y += rh;
        });
        y += 1.6;
      }
      if (gear.length) { lines(gear, M, y + gs * PT * 0.84, gs, glh); y += gear.length * glh + 1.4; }
      c.paint(y); y += c.h;
      lines(kw, M, y + 2.6, 8.2, 3.4); y += kw.length * 3.4 + 5;
    }
    const shown = [...new Set(all.map(e => f.units[e.u]))].filter(u => cards.units[u.id]);
    if (shown.length) { newPage(); for (const u of shown) card(u, cards.units[u.id][li]); }
    return pages;
  }
  return { build };
})();
