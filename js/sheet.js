/* Maquetación de la hoja. build() produce una lista de primitivas en milímetros que se pintan
   igual en SVG (vista previa) y en jsPDF (PDF), así que lo que se ve es lo que se descarga. */
window.SHSheet = (() => {
  const W = 210, H = 297, M = 8, IW = W - 2 * M, PT = 25.4 / 72;
  const FAMS = ['body', 'semi', 'bold', 'title'];
  const SCALE_MIN = 0.55, SCALE_MAX = 1.3;

  const L = {
    es: { qty: 'Min.', unit: 'Unidad', stats: ['Mov', 'Sal', 'Slv', 'Ctl', 'Sgd'], weapon: 'Arma', cols: ['Alc', 'Atq', 'Imp', 'Her', 'Per', 'Dañ'], ability: 'Habilidad',
      general: 'General', traits: 'Rasgos de batalla', regiment: 'Habilidad de regimiento', enh: 'Mejora del general', pick: 'elige 1', units: 'Habilidades de unidad', glossary: 'Habilidades de arma',
      reminder: 'Recordatorio de partida', notes: 'Notas', round: 'Ronda ', gear: 'Equipo', kw: 'Claves', passive: 'Pasiva',
      legend: 'Mov Movimiento   Sal Salud   Slv Salvación   Ctl Control   Sgd Salvaguarda   Alc Alcance   Atq Ataques   Imp Impactar   Her Herir   Per Perforar   Dañ Daño',
      unofficial: 'Traducción no oficial: no hay PDF en español de este ejército. ',
      foot: 'Hoja de fans no oficial. Datos: PDF oficiales de Warhammer Community. Warhammer Age of Sigmar y Spearhead son marcas de Games Workshop Ltd.' },
    en: { qty: 'Mod.', unit: 'Unit', stats: ['Mv', 'Hth', 'Sv', 'Ctl', 'Wrd'], weapon: 'Weapon', cols: ['Rng', 'Atk', 'Hit', 'Wnd', 'Rnd', 'Dmg'], ability: 'Ability',
      general: 'General', traits: 'Battle Traits', regiment: 'Regiment Ability', enh: 'General’s Enhancement', pick: 'pick 1', units: 'Unit Abilities', glossary: 'Weapon Abilities',
      reminder: 'Game Reminder', notes: 'Notes', round: 'Round ', gear: 'Wargear', kw: 'Keywords', passive: 'Passive',
      legend: 'Mv Move   Hth Health   Sv Save   Ctl Control   Wrd Ward   Rng Range   Atk Attacks   Hit Hit   Wnd Wound   Rnd Rend   Dmg Damage',
      foot: 'Unofficial fan-made sheet. Data: official Warhammer Community PDFs. Warhammer Age of Sigmar and Spearhead are trademarks of Games Workshop Ltd.' },
  };

  // ---------- Color ----------
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  /** Acerca `fg` a blanco o negro lo justo para que se lea sobre `bg`. */
  function readable(fg, bg, min = 4.5) {
    const to = contrast('#ffffff', bg) > contrast('#000000', bg) ? '#ffffff' : '#000000';
    for (let t = 0; t <= 1; t += 0.05) { const c = mix(fg, to, t); if (contrast(c, bg) >= min) return c; }
    return to;
  }

  // ---------- Textos ----------
  const idx = lang => (lang === 'es' ? 1 : 0);
  // Fases del turno, con el color que les da el reglamento. Una fase concreta manda sobre «inicio de» o «fin de».
  const PHASES = [
    ['deploy', '#26262b', /deployment|despliegue/i], ['hero', '#a8801a', /hero phase|fase de héroe/i], ['move', '#6b6f75', /movement phase|fase de movimiento/i],
    ['shoot', '#1f6f94', /shooting phase|fase de disparo/i], ['charge', '#c2601a', /charge phase|fase de carga/i], ['combat', '#a11f24', /combat phase|fase de combate/i],
    ['start', '#7a4a1e', /start of|inicio de/i], ['end', '#5d3a86', /end of|fin(al)? de/i], ['reaction', '#8c2f6b', /^(once[^,]*, )?reaction|^(una vez[^,]*, )?reacción/i], ['passive', '#3f6b22', /passive|pasiva/i],
  ];
  function phase(when) {
    if (!when) return 'passive';
    if (PHASES[8][2].test(when)) return 'reaction';
    return (PHASES.find(p => p[2].test(when)) || PHASES[9])[0];
  }
  const phaseColor = id => PHASES.find(p => p[0] === id)[1];
  const weaponAbility = (id, lang) => SH_WEAPON[id][idx(lang)];
  const wardOf = u => u.stats[4] || (u.kw.match(/(?:Ward|Salvaguarda) \((\d\+)\)/) || [])[1] || '';
  /** «10», «2×5» o «2+2+4». */
  const qtyOf = u => { const q = u.qty; return q.length === 1 ? `${q[0]}` : new Set(q).size === 1 ? `${q.length}×${q[0]}` : q.join('+'); };
  /** «On Magmadroth» sigue al nombre; un título como «Heir of the Kraken» va tras coma. */
  const subOf = s => (/^(On|With|And|En|Con|Kon|Y) /.test(s) ? ' ' + s[0].toLowerCase() : ', ' + s[0]) + s.slice(1);
  /** Convierte **negrita** en tramos. */
  const rich = (s, color, strong) => s.split('**').map((t, i) => ({ s: t, font: i % 2 ? 'semi' : 'body', color: i % 2 ? strong : color })).filter(r => r.s);

  // ---------- Medida ----------
  let ruler;
  function installFonts(doc) {
    for (const f of FAMS) { doc.addFileToVFS(f + '.ttf', SH_FONTS[f]); doc.addFont(f + '.ttf', f, 'normal'); }
    return doc;
  }
  const cache = new Map();
  function width(s, font, size) {
    const key = font + s;
    let w = cache.get(key);
    if (w === undefined) {
      ruler = ruler || installFonts(new jspdf.jsPDF({ unit: 'mm' }));
      ruler.setFont(font, 'normal'); ruler.setFontSize(100);
      w = ruler.getTextWidth(s) / 100;
      if (cache.size > 20000) cache.clear();
      cache.set(key, w);
    }
    return w * size;
  }

  /** Reparte tramos con estilo en líneas de ancho `max`. Devuelve líneas de {s, font, color, x}. */
  function wrap(runs, size, max) {
    const lines = [[]]; let x = 0;
    for (const r of runs) {
      for (const tok of r.s.split(/(?<= )/)) {
        const w = width(tok, r.font, size), wt = width(tok.trimEnd(), r.font, size);
        if (x > 0 && x + wt > max) { lines.push([]); x = 0; }
        const line = lines[lines.length - 1], last = line[line.length - 1];
        if (last && last.r === r) last.s += tok; else line.push({ r, s: tok, font: r.font, color: r.color, x });
        x += w;
      }
    }
    return lines;
  }

  // ---------- Composición ----------
  const RUN_ON = /^\*\*(Declare|Declara|Effect|Efecto|Used By|Usada por)/;
  function build(cfg) {
    const { lang } = cfg, army = cfg.army[lang], t = L[lang], [primary, accent, paper, inkRaw] = cfg.colors;
    const ink = readable(inkRaw, paper, 7), onPrimary = readable(paper, primary, 7);
    const zebra = mix(paper, primary, 0.08), line = mix(paper, primary, 0.35), soft = readable(mix(ink, paper, 0.3), zebra);
    const accentText = readable(accent, primary), head = readable(primary, paper);
    const statBg = mix(paper, primary, 0.17), onStat = readable(ink, statBg, 7);
    const units = army.sheets.filter((_, i) => !cfg.hidden.includes(i));
    const used = Object.keys(SH_WEAPON).filter(id => units.some(u => [...u.ranged, ...u.melee].some(w => w[w.length - 1].includes(id))));

    function compose(s, air = 0) {
      const ops = []; let y = 0;
      const rect = (x, y, w, h, fill) => ops.push({ k: 'r', x, y, w, h, fill });
      const poly = (pts, fill) => ops.push({ k: 'p', pts, fill });
      const text = (str, x, y, size, font, color, align = 'l') => {
        if (align !== 'l') { const w = width(str, font, size); x -= align === 'r' ? w : w / 2; }
        ops.push({ k: 't', s: str, x, y, size, font, color });
      };
      const fit = (str, font, size, max) => Math.min(size, size * max / width(str, font, size));
      const drawLines = (lines, x, y, size, lh) => lines.forEach((l, i) => l.forEach(r => r.s.trim() && text(r.s.trimEnd(), x + r.x, y + i * lh, size, r.font, r.color)));
      rect(0, 0, W, H, paper);

      // Cabecera
      const hh = 23;
      rect(0, 0, W, hh, primary);
      const title = cfg.name.trim() || army.name, right = W - M - 20;
      const ts = fit(title, 'title', 32, right - M);
      text(title, M, 8.6 + ts * PT * 0.34, ts, 'title', onPrimary);
      const info = [cfg.name.trim() && army.name, army.faction, `${t.general}: ${army.sheets.filter(u => u.general).map(u => u.name).join(', ')}`].filter(Boolean).join('  ·  ');
      text(info, M, 19.4, fit(info, 'semi', 11, right - M), 'semi', accentText);
      spear(poly, W - M - 9, hh / 2, accent, primary);
      rect(0, hh, W, 1.1, accent);
      for (let x = 0; x < W; x += 7) poly([[x, hh + 1.1], [x + 7, hh + 1.1], [x + 3.5, hh + 3]], accent);
      y = hh + 5;

      // Unidades y armas
      const ks = Math.min(s, 1.12), fs = 9 * ks, lh = fs * PT * 1.12, small = fs * 0.8, slh = small * PT * 1.14, pad = 0.9 * ks + 0.9 * air;
      const cw = [10.5, 39, 7.8, 7.8, 7.8, 7.8, 7.8, 0, 9, 9.5, 7.6, 7.6, 7, 8.5, 25];
      cw[7] = IW - cw.reduce((a, b) => a + b, 0);
      const cx = []; cw.reduce((a, w, i) => (cx[i] = a, a + w), M);
      const thh = 5 * ks, ths = 8 * ks;
      const cell = (str, c, cy, font, size, color, span = 1) => {
        const w = cw.slice(c, c + span).reduce((a, b) => a + b, 0);
        size = fit(str, font, size, w - 0.8); text(str, cx[c] + w / 2, cy + size * PT * 0.35, size, font, color, 'c');
      };
      rect(M, y, IW, thh, primary);
      [t.qty, t.unit, ...t.stats, t.weapon, ...t.cols, t.ability].forEach((c, i) => {
        if (i === 1 || i === 7) text(c, cx[i] + 1.2, y + thh / 2 + ths * PT * 0.35, ths, 'bold', onPrimary); else cell(c, i, y + thh / 2, 'bold', ths, onPrimary);
      });
      y += thh;
      units.forEach((u, i) => {
        const name = wrap([{ s: u.name, font: 'bold', color: ink }, ...(u.sub ? [{ s: subOf(u.sub), font: 'body', color: ink }] : [])], fs, cw[1] - 2);
        const kw = wrap([...(u.general ? [{ s: t.general + '. ', font: 'semi', color: head }] : []), { s: u.kw, font: 'body', color: soft }], small, cw[1] - 2);
        const rows = [...u.ranged.map(w => ({ w: [w[0], ...w.slice(1)], r: true })), ...u.melee.map(w => ({ w: [w[0], '–', ...w.slice(1)] }))].map(({ w, r }) => {
          const n = wrap([{ s: w[0], font: r ? 'semi' : 'body', color: ink }], fs, cw[7] - 2);
          const ab = wrap([{ s: w[7].map(id => weaponAbility(id, lang)).join(', ') || '–', font: 'body', color: ink }], small, cw[14] - 1.6);
          return { w, n, ab, h: Math.max(n.length * lh, ab.length * slh) + 0.9 * ks + 0.7 * air };
        });
        const nameH = name.length * lh + kw.length * slh, wh = rows.reduce((a, r) => a + r.h, 0), rh = Math.max(nameH, wh) + 2 * pad;
        if (i % 2) rect(M, y, IW, rh, zebra);
        rect(cx[2], y, cx[7] - cx[2], rh, statBg);
        const mid = y + rh / 2, ny = mid - nameH / 2 + fs * PT * 0.84;
        drawLines(name, cx[1] + 1.2, ny, fs, lh);
        drawLines(kw, cx[1] + 1.2, ny + name.length * lh - (fs - small) * PT * 0.84, small, slh);
        cell(qtyOf(u), 0, mid, 'semi', fs, ink);
        [...u.stats.slice(0, 4), wardOf(u) || '–'].forEach((v, j) => cell(v, 2 + j, mid, 'bold', fs * 1.15, onStat));
        let wy = mid - wh / 2;
        rows.forEach(({ w, n, ab, h }, j) => {
          const c = wy + h / 2;
          if (j) rect(cx[7], wy, W - M - cx[7], 0.12, line);
          drawLines(n, cx[7] + 1.2, c - n.length * lh / 2 + fs * PT * 0.84, fs, lh);
          for (let k = 1; k < 7; k++) {
            if (/^(See|Ver) /.test(w[k])) { cell(w[k].toLowerCase(), 7 + k, c, 'body', small, ink, 7 - k); break; }  // ocupa el resto de columnas
            cell(w[k] === '-' ? '–' : w[k], 7 + k, c, 'semi', fs, ink);
          }
          drawLines(ab, cx[14] + 1, c - ab.length * slh / 2 + small * PT * 0.84, small, slh);
          wy += h;
        });
        y += rh;
        rect(M, y - 0.1, IW, 0.2, line);
      });
      y += 2.4 * s + 1.5 * air;

      // Bloques de reglas
      const gs = 8.7 * s, glh = gs * PT * 1.13, gap = 5, bar = 2.2, colW = (IW - gap) / 2, itemGap = 1.1 * s + 0.9 * air;
      const heading = (str, extra) => {
        const sz = 13 * s, hgt = 5.2 * s;
        text(str, M, y + sz * PT * 0.78, sz, 'title', head);
        let x = M + width(str, 'title', sz) + 2;
        if (extra) { text(`(${extra})`, x, y + sz * PT * 0.78, gs, 'body', soft); x += width(`(${extra})`, 'body', gs) + 1.5; }
        rect(x, y + hgt * 0.5, W - M - x, 0.5, accent);
        y += hgt + 0.5 * s;
      };
      /** Una habilidad: franja con el color de la fase, nombre, momento, claves y texto. */
      const block = (a, w, before = []) => {
        const col = phaseColor(phase(a.when)), when = readable(col, paper), lines = [...before];
        const top = [];
        if (a.tag) top.push({ s: (/\+/.test(a.tag) ? a.tag : t.round + a.tag) + ': ', font: 'semi', color: soft });
        if (a.name) top.push({ s: a.name + (a.when ? '  ' : '. '), font: 'bold', color: head });
        if (a.when) top.push({ s: a.when + (a.kw ? ` [${a.kw}]` : '') + '. ', font: 'semi', color: when });
        const paras = [];
        a.text.forEach((p, i) => { const r = rich(p, ink, ink); if (i && RUN_ON.test(p) && paras.length) { paras[paras.length - 1].push({ s: ' ', font: 'body', color: ink }, ...r); } else paras.push(r); });
        paras.forEach((p, i) => lines.push(...wrap(i ? p : [...top, ...p], gs, w - bar)));
        return { lines, color: a.when ? col : accent, skip: before.length };
      };
      const paint = (b, x, yy) => {
        rect(x, yy + b.skip * glh + 0.25 * s, 0.9, (b.lines.length - b.skip) * glh - 0.2 * s, b.color);
        drawLines(b.lines, x + bar, yy + gs * PT * 0.84, gs, glh);
      };
      /** Reparte bloques en dos columnas equilibradas, manteniendo el orden de lectura. */
      const columns = blocks => {
        const hs = blocks.map(b => b.lines.length * glh + itemGap), total = hs.reduce((a, b) => a + b, 0);
        let cut = 1, best = Infinity, acc = hs[0];
        for (let i = 1; i <= hs.length; i++) { const m = Math.max(acc, total - acc); if (m < best) { best = m; cut = i; } acc += hs[i] || 0; }
        let yy = y;
        blocks.forEach((b, i) => { if (i === cut) yy = y; paint(b, M + (i < cut ? 0 : colW + gap), yy); yy += hs[i]; });
        y += best + 0.9 * s;
      };
      // Con una sola habilidad, el texto ocupa todo el ancho.
      const section = (title, list, extra) => { if (list.length) { heading(title, extra); columns(list.map(a => block(a, list.length > 1 ? colW : IW))); } };

      if (cfg.showRules) {
        section(t.traits, army.traits);
        for (const k of ['regiment', 'enh']) section(t[k], cfg[k] === '' ? army[k] : [army[k][cfg[k]]], cfg[k] === '' && t.pick);
      }
      const extras = units.filter(u => u.abilities.length || u.notes);
      if (cfg.showUnits && extras.length) {
        heading(t.units);
        columns(extras.flatMap(u => {
          const before = [[{ s: u.name.toUpperCase(), font: 'semi', color: soft, x: -bar }]];
          if (u.notes) before.push(...wrap([{ s: t.gear + ': ', font: 'semi', color: ink }, { s: u.notes.join(' '), font: 'body', color: ink }], gs, colW - bar));
          return u.abilities.map((a, i) => block(a, colW, i ? [] : before));
        }));
      }
      const plain = (title, list) => { heading(title); columns(list.map(g => ({ lines: wrap([{ s: g[idx(lang)] + '. ', font: 'bold', color: head }, { s: g[2 + idx(lang)], font: 'body', color: ink }], gs, colW - bar), color: accent, skip: 0 }))); };
      if (cfg.showGlossary && used.length) plain(t.glossary, used.map(id => SH_WEAPON[id]));
      if (cfg.showReminder) plain(t.reminder, Object.values(SH_REMINDER));
      const end = y;
      // El hueco sobrante sirve para apuntar.
      const floor = H - 9.6 - 3;
      if (floor - y > 24) {
        y += 2 * s; heading(t.notes);
        for (y += 6; y <= floor; y += 7.5) rect(M, y, IW, 0.2, line);
      }

      // Pie
      const fh = 9.6;
      rect(0, H - fh, W, fh, primary); rect(0, H - fh, W, 0.8, accent);
      text(t.legend, W / 2, H - 5.2, fit(t.legend, 'semi', 8, IW), 'semi', onPrimary, 'c');
      const foot = army.unofficial ? t.unofficial + t.foot : t.foot;
      text(foot, W / 2, H - 2, fit(foot, 'body', 6.3, IW), 'body', onPrimary, 'c');
      return { ops, over: end - (H - fh - 1.5), end };
    }

    // Mayor escala que cabe en una sola página.
    let lo = SCALE_MIN, hi = SCALE_MAX, best = compose(hi), scale = hi;
    if (best.over > 0) {
      best = compose(lo); scale = lo;
      for (let i = 0; i < 9 && best.over <= 0; i++) {
        const mid = (lo + hi) / 2, r = compose(mid);
        if (r.over <= 0) { lo = scale = mid; best = r; } else hi = mid;
      }
    }
    // Con el texto ya al máximo, el espacio que sobre separa filas y entradas.
    if (scale === hi && best.over <= 0) for (const air of [1, 0.75, 0.5, 0.25]) { const r = compose(hi, air); if (r.over <= 0) { best = r; break; } }
    return { ops: best.ops, scale, fits: best.over <= 0, minPt: 8.7 * scale, end: best.end };
  }

  function spear(poly, cx, cy, fill, detail) {
    const a = 0.6, rot = ([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
    const p = (pts, c) => poly(pts.map(rot), c);
    p([[-0.8, 2], [0.8, 2], [0.8, 12], [-0.8, 12]], fill);
    p([[0, -11.5], [4.2, -2.5], [2, 3], [-2, 3], [-4.2, -2.5]], fill);
    p([[-4.4, 2.4], [4.4, 2.4], [3, 4.4], [-3, 4.4]], fill);
    p([[-0.35, -8], [0.35, -8], [0.6, 1.4], [-0.6, 1.4]], detail);
  }

  // ---------- Salidas ----------
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = n => +n.toFixed(3);
  function toSVG(res, title) {
    const body = res.ops.map(o => o.k === 'r' ? `<rect x="${f(o.x)}" y="${f(o.y)}" width="${f(o.w)}" height="${f(o.h)}" fill="${o.fill}"/>`
      : o.k === 'p' ? `<polygon points="${o.pts.map(p => p.map(f).join()).join(' ')}" fill="${o.fill}"/>`
        : `<text x="${f(o.x)}" y="${f(o.y)}" font-size="${f(o.size * PT)}" font-family="sh-${o.font}" fill="${o.color}">${esc(o.s)}</text>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" xml:space="preserve">${body}</svg>`;
  }
  /** `res` es una hoja o una lista de hojas, una por página. */
  function toPDF(res, title) {
    const doc = installFonts(new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true }));
    doc.setProperties({ title });
    [].concat(res).forEach((page, n) => {
      if (n) doc.addPage();
      for (const o of page.ops) {
        if (o.k === 't') { doc.setFont(o.font, 'normal'); doc.setFontSize(o.size); doc.setTextColor(o.color); doc.text(o.s, o.x, o.y); continue; }
        doc.setFillColor(o.fill);
        if (o.k === 'r') doc.rect(o.x, o.y, o.w, o.h, 'F');
        else doc.lines(o.pts.slice(1).map((p, i) => [p[0] - o.pts[i][0], p[1] - o.pts[i][1]]), o.pts[0][0], o.pts[0][1], [1, 1], 'F', true);
      }
    });
    return doc;
  }
  // Piezas que comparte js/matched-sheet.js.
  const kit = { W, H, M, IW, PT, mix, readable, phase, phaseColor, weaponAbility, wardOf, rich, width, wrap, spear, RUN_ON };
  return { build, toSVG, toPDF, L, FAMS, kit };
})();
