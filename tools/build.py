"""Regenera data/generated.js a partir de los PDF oficiales de Spearhead (inglés y español).

Uso:  python tools/build.py [carpeta_cache]
Necesita PyMuPDF (pip install pymupdf). Consulta el catálogo de Warhammer Community, descarga los
PDF que falten en la caché (unos 1 GB, por las ilustraciones), extrae solo el texto de reglas (no la
ambientación) y comprueba que ambos idiomas tienen los mismos atributos, armas y habilidades.
"""
import collections, json, pathlib, re, sys, tempfile, unicodedata, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import pymupdf

API = 'https://www.warhammer-community.com/api/search/downloads/'
ASSETS = 'https://assets.warhammer-community.com/'
UA = {'User-Agent': 'Mozilla/5.0'}
ROOT = pathlib.Path(__file__).resolve().parent.parent
LANGS = {'english': 'en', 'spanish': 'es'}
# Documentos de la categoría que no son ejércitos.
SKIP = ('reference', 'referece', 'rules_module', 'doubles')

# ---------- Descarga ----------


def search(*terms):
    """Documentos del catálogo. La API corta en 1000 y no deja pasar de página, así que se suman varias búsquedas."""
    found = {}
    for term in ('', *terms):
        body = json.dumps(dict(index='downloads_v2', searchTerm=term, gameSystem='warhammer-age-of-sigmar')).encode()
        req = urllib.request.Request(API, body, {**UA, 'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=60) as r:
            hits = json.load(r)['hits']
        assert not term or 0 < len(hits) < 1000, f'búsqueda vacía o cortada: {term}'
        found.update((h['id']['file'], h) for h in hits)
    return list(found.values())


def catalogue():
    return [dict(lang=LANGS[h['download_languages']], file=h['id']['file'], date=h['id']['last_updated'])
            for h in search('spearhead', 'punta de lanza')
            if 'spearhead' in (h.get('download_categories') or []) and h.get('download_languages') in LANGS
            and not any(s in h['id']['file'] for s in SKIP)]


def download(cache, name):
    f = cache / pathlib.PurePosixPath(name).name
    if not f.exists():
        with urllib.request.urlopen(urllib.request.Request(ASSETS + name, headers=UA), timeout=180) as r:
            data = r.read()
        f.write_bytes(data)
    return str(f)


# ---------- Texto con estilo ----------
LIG = {'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', '\u2011': '-', '\u200b': '', '\xa0': ' ', 'ì': 'í', '\x07': '', '\t': ' '}
FLAGS = (pymupdf.TEXT_PRESERVE_WHITESPACE | pymupdf.TEXT_PRESERVE_LIGATURES | pymupdf.TEXT_MEDIABOX_CLIP
         | pymupdf.mupdf.FZ_STEXT_CLIP)


def clean(chars, font, size):
    """Une los caracteres de un tramo y repara las ligaduras.

    El PDF las devuelve con un espacio de más («fi nal») o pierde la segunda letra («MEJOR S»); esto
    último se nota en que la primera ocupa el ancho de las dos.
    """
    pairs = {'T': 'h'} if font.startswith('Minion') else {'R': 'A', 'K': 'A', 'T': 'T', 't': 't'}
    out, prev = [], None
    for i, ch in enumerate(chars):
        c, x0, x1 = ch['c'], ch['bbox'][0], ch['bbox'][2]
        nx = chars[i + 1]['bbox'] if i + 1 < len(chars) else None
        if c == ' ' and prev is not None and (x0 < prev - 0.8 or nx and nx[2] - nx[0] < 0.1):
            continue
        out.append(c)
        prev = x1
        if c in pairs and (x1 - x0) / size > (.55 if c == 't' else .95):
            nxt = next((n['c'] for n in chars[i + 1:] if not (n['c'] == ' ' and n['bbox'][0] < x1 - 0.8)), '')
            if nxt != pairs[c]:
                out.append(pairs[c])
    return ''.join(LIG.get(c, c) for c in out)


class Span:
    def __init__(s, sp):
        s.font, s.size, s.white = sp['font'].split('+')[-1], sp['size'], sp['color'] > 0xe0e0e0
        s.bullet = 'ingdings' in s.font or s.font.startswith('AdobePi')
        vis = [c for c in sp['chars'] if c['c'].strip()]
        s.text = '' if s.bullet else clean(sp['chars'], s.font, s.size)
        s.x0, s.x1 = (vis[0]['bbox'][0], vis[-1]['bbox'][2]) if vis else (0, 0)
        s.y0, s.y1, s.vis = sp['bbox'][1], sp['bbox'][3], bool(vis)
        w = s.font.split('-')[-1]
        s.italic = 'It' in w
        s.bold = not s.italic and bool(re.search('Bold|Smbd|Semibold', w))
        s.display = s.font[:4] in ('Arno', 'Figu', 'Coll', 'Pomp', 'Cele')
        s.lore = 'SemiboldCn' in w


class Line:
    def __init__(l, spans):
        l.spans = spans
        v = [s for s in spans if s.vis]
        l.first = next((s for s in v if not s.bullet and s.text.strip()), v[0])
        l.x0, l.x1 = min(s.x0 for s in v), max(s.x1 for s in v)
        l.y0, l.y1, l.size = l.first.y0, l.first.y1, l.first.size
        l.bullet = any(s.bullet for s in v)
        l.text = re.sub(r'\s+', ' ', ''.join(s.text for s in spans)).strip()
        l.y = (l.y0 + l.y1) / 2


def lines_of(page):
    out = []
    for b in page.get_text('rawdict', flags=FLAGS)['blocks']:
        for l in b.get('lines', []):
            if abs(l['dir'][0] - 1) > .01:
                continue
            spans = [Span(s) for s in l['spans']]
            if any(s.vis for s in spans):
                out.append(Line(spans))
    out = [l for l in out if not (re.fullmatch(r'\d+', l.text) and l.y0 > page.rect.height * .9)]  # número de página
    # Algún PDF trae el texto duplicado en el mismo sitio.
    out = list({(l.text or id(l), round(l.x0), round(l.y0)): l for l in out}.values())
    return [l for l in out if not any(m is not l and l.text and len(m.text) > len(l.text) and l.text in m.text and abs(m.y - l.y) < 1
                                      and m.x0 - 1 < l.x0 and l.x1 < m.x1 + 1 for m in out)]


# ---------- Reglas ----------
SECTIONS = [('traits', r'BATT?LE TRAITS|RASGOS DE BATALLA'), ('regiment', r'REGIMENT ABILIT|HABILIDAD(ES)? DEL? REGIMIENTO'),
            ('enh', r'ENHANCEMENT|MEJORA')]
SHEET = re.compile(r'SPEARHEAD WARSCROLL|HOJA DE UNIDAD')
KEYS = ('KEYWORDS', 'CLAVES', 'Keywords', 'Claves')
LABEL = re.compile(r'^(Declare|Declara|Declaración|Effect|Efecto|Used By|Usada por|Usado por)\s*:', re.I)


def section(l):
    return next((k for k, rx in SECTIONS if l.first.display and re.match(rx, l.text)), None)


def is_bar(l):
    s = l.first
    return s.white and l.text not in KEYS and s.font.startswith('MinionPro') and not s.lore and s.size < 10 and len(re.findall(r'[^\W\d_]', l.text)) > 3


def bars_of(lines):
    """Barras de momento. Si el texto ocupa dos renglones, se funden en la primera."""
    out, extra = [], []
    for b in sorted((l for l in lines if is_bar(l)), key=lambda l: (l.y0, l.x0)):
        up = next((o for o in out if abs(o.x0 - b.x0) < 14 and 0 < b.y0 - getattr(o, 'last', o.y0) < o.size * 1.6), None)
        if up:
            up.text += ' ' + b.text
            up.last = b.y0
            extra.append(b)
        else:
            out.append(b)
    return out, extra


def join(parts, lang):
    """Une líneas en un párrafo con **negrita**, resolviendo los guiones de final de línea."""
    runs = []
    for i, l in enumerate(parts):
        for s in l:
            t = s.text
            if not t:
                continue
            if runs and (runs[-1][0] == s.bold or not t.strip()):
                runs[-1][1] += t
            else:
                runs.append([s.bold, t])
        if i < len(parts) - 1 and runs:
            t = runs[-1][1].rstrip()
            if t.endswith('\xad') or (lang == 'es' and re.search(r'[^\W\d_]-$', t)):
                runs[-1][1] = t[:-1]
            elif not t.endswith('-'):
                runs[-1][1] = t + ' '
    out = ''
    for b, t in runs:
        t = t.replace('\xad', '')
        core = t.strip()
        if b and re.search(r'\w', core):
            out += t[:len(t) - len(t.lstrip())] + '**' + core + '**' + t[len(t.rstrip()):]
        else:
            out += t
    out = re.sub(r'\s+', ' ', out)
    out = re.sub(r'\s+([.,;:!?)])', r'\1', out) if lang == 'en' else re.sub(r'\s+([.,;:)])', r'\1', out)
    return re.sub(r'\*\*( ?)\*\*', r'\1', out).strip()


def split_lore(spans, state):
    """Separa nombre (versalitas de rótulo), ambientación (cursiva, se descarta) y reglas."""
    rules = []
    for s in spans:
        if state['stage'] == 0:
            if s.display and s.text.strip() or (not s.text.strip() and state['name']):
                state['name'] += s.text
                continue
            if not s.text.strip():
                continue
            state['stage'] = 1
        if state['stage'] == 1:
            if s.italic or not s.text.strip() or not re.search(r'\w', s.text):
                continue
            state['stage'] = 2
        rules.append(s)
    return rules


def ability(lines, lang, timing=None):
    """Una habilidad: nombre, momento, claves y párrafos de reglas."""
    # Tramos que comparten renglón
    lines = sorted(lines, key=lambda l: (round(l.y), l.x0))
    lines = [l for l in lines if l.text]
    keys = [l for l in lines if l.text in KEYS]
    kw = []
    for k in keys:
        kw += [l for l in lines if l is not k and abs(l.y - k.y) < 4 and l.x0 > k.x0]
    lines = [l for l in lines if l not in keys and l not in kw and not l.first.white and not re.fullmatch(r'(PPD|DPP) (Efecto|Effect)', l.text)]
    steps = sorted((l for l in lines if re.fullmatch(r'\d\+? (chords?|acordes?)', l.text)), key=lambda l: l.y)
    # Tabla de tirada: números centrados junto a su entrada.
    nums = sorted((l for l in lines if re.fullmatch(r'\d', l.text)), key=lambda l: l.y)
    if len(nums) > 3:
        steps = nums
        lines = [l for l in lines if l.text not in ('D6', '1D6', 'ABILITY', 'HABILIDAD')]
    lines = [l for l in lines if l not in steps]
    # Una segunda columna sin barra propia se lee después de la primera.
    x = min((l.x0 for l in lines), default=0)
    far = [l for l in lines if l.x0 - x > 110 * l.size / 9 and not any(abs(m.y - l.y) < 2.5 and 0 <= l.x0 - m.x1 < 9 for m in lines)]
    if len(far) > 2:
        x2 = min(l.x0 for l in far)
        side = [l for l in lines if l.x0 >= x2 - 2]
        end, col = max(l.y0 for l in side), [l for l in lines if l.x0 < x2 - 2]
        # Lo que siga a la tabla, solo desde el siguiente cambio de párrafo.
        end = min((b.y0 - 1 for a, b in zip(col, col[1:]) if b.y0 > end and b.y0 - a.y0 > b.size * 1.4), default=1e9)
        lines = [l for l in lines if l.x0 < x2 - 2 and l.y0 <= end] + side + [l for l in lines if l.x0 < x2 - 2 and l.y0 > end]
    else:
        x2 = 1e9
    rows = []
    for l in lines:
        if rows and (rows[-1][0].x0 >= x2 - 2) == (l.x0 >= x2 - 2) and abs(rows[-1][0].y - l.y) < 2.5:
            rows[-1].append(l)
        else:
            rows.append([l])
    st, paras, last, note = dict(stage=0, name=''), [], None, False
    for row in rows:
        row.sort(key=lambda l: l.x0)
        if st['stage'] == 2 and row[0].x0 < x2 - 2:  # pies de foto de las miniaturas
            row = [l for l in row if ':' in l.text or not all(s.italic or not s.text.strip() for s in l.spans)]
            if not row:
                continue
        spans = [s for l in row for s in l.spans if not s.bullet]
        side = row[0].x0 >= x2 - 2
        # Las notas de diseño no son reglas.
        if re.search('Designer’s Note|Nota de diseño', row[0].text):
            note = True
        elif note and row[0].y0 - last.y0 > row[0].size * 1.4:
            note = False
        if note:
            last = row[0]
            continue
        spans = split_lore(spans, st) if not side else spans
        if st['stage'] == 0 and st['name'] and not st['name'].endswith(' '):
            st['name'] = st['name'][:-1] if st['name'].endswith('-') and lang == 'es' else st['name'] + ('' if st['name'].endswith('-') else ' ')
        if not spans:
            last = row[0]
            continue
        txt = ''.join(s.text for s in spans).strip()
        gap = row[0].y0 - last.y0 if last else 0
        new = not paras or LABEL.match(txt) or gap > row[0].size * 1.4 or gap < 0 or row[0].first.display or any(l.bullet for l in row) or txt.startswith('•') or re.fullmatch(r'\d\+?', row[0].text)
        if gap < 0 and paras and not row[0].first.display and not LABEL.match(txt) and paras[-1][-1][-1].text.rstrip()[-1:] not in '.:':
            new = False  # el párrafo salta a la otra columna
        (paras.append([spans]) if new else paras[-1].append(spans))
        last = row[0]
    name = re.sub(r'\s+', ' ', st['name']).strip().rstrip(':').strip()
    a = dict(name=name, text=[join(p, lang) for p in paras])
    for i, l in enumerate(steps):
        a['text'][i - len(steps)] = f'**{l.text}:** ' + a['text'][i - len(steps)]
    if timing:
        a['when'] = timing
    if kw:
        a['kw'] = ', '.join(l.text for l in kw)
    return a


def under(lines, bars):
    """Asigna cada línea a la barra que tiene encima: primero por alineación de columna; lo que no
    esté alineado con ninguna (una columna sin barra propia) va a la última barra a su izquierda."""
    out, left = [[] for _ in bars], []
    loose = []  # (línea, grupo) de las columnas sin barra, para no partirlas
    for l in sorted(lines, key=lambda l: l.y0):
        above = [i for i, b in enumerate(bars) if l.y0 > b.y0 + 2]
        same = [i for i in above if -14 <= l.x0 - bars[i].x0 < 24]
        chain = next((g for m, g in reversed(loose) if abs(m.x0 - l.x0) < 4 and 0 < l.y0 - m.y0 < 4 * l.size), None)
        if not same and chain is not None:
            loose.append((l, chain))
            out[chain].append(l)
            continue
        pool = same or [i for i in above if l.x0 > bars[i].x0]
        if not pool:
            left.append(l)
            continue
        y = max(bars[i].y0 for i in pool)
        g = max((i for i in pool if bars[i].y0 > y - (4 if same else 9)), key=lambda i: bars[i].x0)
        out[g].append(l)
        if not same:
            loose.append((l, g))
    return out, left


def intro(lines, lang):
    """Texto suelto bajo un rótulo (sin barra de momento): introducciones y tablas por ronda."""
    nums = [l for l in lines if re.fullmatch(r'\d+\+?', l.text)]
    dial = [l for l in lines if re.match(r'\d\s+[A-ZÁÉÍÓÚÑ]{3}', l.text)]
    # Rótulos del dial de Nurgle: la segunda palabra cae justo debajo del número.
    dial2 = [l for l in lines if any(0 < l.y0 - d.y0 < 14 and abs(l.x0 - d.x0) < 34 and l.text.isupper() and l is not d for d in dial)]
    rest = [l for l in lines if l not in nums + dial + dial2 and not re.fullmatch(r'(ROUND|RONDA|ABILITY|HABILIDAD|DP|PD|ROUND ABILITY|RONDA HABILIDAD)', l.text)]
    cols = []
    for l in sorted(rest, key=lambda l: l.x0):
        if cols and l.x0 - cols[-1][0] < 17 * (l.size / 9):
            cols[-1][1].append(l)
        else:
            cols.append((l.x0, [l]))
    items = []
    for _, c in cols:
        c.sort(key=lambda l: l.y0)
        for l in c:
            named = l.first.display or (l.first.bold and re.match(r'[^a-z]{4,}:', l.text))
            cont = items and items[-1][-1].first.display and l.text.isupper() and ':' not in items[-1][-1].text and l.y0 - items[-1][-1].y0 < 14 and l.y0 > items[-1][-1].y0
            if named and not cont or not items:
                items.append([l])
            else:
                items[-1].append(l)
    out = []
    for it in items:
        a = ability(it, lang)
        n = [x for x in nums if it[0].y0 - 6 < x.y < it[-1].y1 + 4 and x.x0 < it[0].x0 and it[0].x0 - x.x0 < 60]
        if n:
            a['tag'] = n[0].text
        out.append(a)
    return out, {re.match(r'\d\s+(\S+)', d.text)[1]: d.text[0] for d in dial}


def rules_page(lines, army, lang):
    heads = [l for l in lines if section(l)]
    bars, extra = bars_of(lines)
    tops = sorted(heads + bars, key=lambda b: (b.y0, b.x0))
    groups, left = under([l for l in lines if l not in tops + extra], tops)
    dial = {}
    for b, g in zip(tops, groups):
        if b in heads:
            if g:
                its, dial2 = intro(g, lang)
                dial.update(dial2)
                army['traits'] += its
            m = re.sub(r'^[^:]*:?\s*', '', b.text)
            if m and section(b) != 'traits':
                army['pick'][section(b)] = m
        else:
            h = max((h for h in heads if h.y0 < b.y0), key=lambda h: h.y0)
            army[section(h)].append(ability(g, lang, b.text))
    for a in army['traits']:
        t = dial.get(a['name'].split(' ')[0]) or next((x['tag'] for x in army['traits'] if x['name'] == a['name'] and 'tag' in x and not x['text']), None)
        if t:
            a['tag'] = t
    army['traits'] = [a for a in army['traits'] if a['text'] or a['name'] and 'when' in a]
    tagged = iter(sorted((a for a in army['traits'] if 'tag' in a), key=lambda a: int(a['tag'].rstrip('+'))))
    army['traits'] = [next(tagged) if 'tag' in a else a for a in army['traits']]
    return [l.text for l in left]


# ---------- Hojas de unidad ----------


COLUMNS = ['Rang|Alc', 'Att?ac?k|Atq|Ata', 'Hit|Imp', 'Wou|He', 'Rend|Per', 'Dam|Da[ñn]', 'Abil|Hab']
HEADER = re.compile(r'(RANGED|MELEE) WEAPONS|ARMAS (A|DE) ')


def table(lines, hdrs, end):
    """Filas de armas: el texto cae en la columna cuyo rótulo tiene más cerca."""
    out = {'ranged': [], 'melee': []}
    for i, h in enumerate(hdrs):
        ranged = bool(re.search('RANGED|DISTANCIA', h.text))
        labels = [s for l in lines for s in l.spans if s.vis and s.display and abs(l.y - h.y) < 4 and s.x0 > h.x1 - 2]
        cx = []
        for rx in COLUMNS[0 if ranged else 1:]:
            m = next((s for s in labels if re.match(rx, s.text.strip())), None)
            cx.append((m.x0 + m.x1) / 2 if m else None)
        if cx[0] is None and ranged:  # a una tabla le falta el rótulo «Alc»
            cx[0] = 2 * cx[1] - cx[2]
        assert None not in cx, (h.text, [s.text for s in labels])
        bottom = hdrs[i + 1].y0 if i + 1 < len(hdrs) else end
        body = [l for l in lines if h.y1 - 5 < l.y < bottom + 2 and not l.first.white and not l.first.display and l.first.bold and l.x0 > h.x0 - 40]
        atk = 1 if ranged else 0
        pitch = h.size
        anchors = sorted((l for l in body if abs((l.x0 + l.x1) / 2 - cx[atk]) < 9 and l.y > h.y + 4 and re.fullmatch(r'(\d*D\d+|\d+)(\+\d+)?|\*|-|[Vv]er.*|See.*', l.text)), key=lambda l: l.y)
        rows = [[[] for _ in range(len(cx) + 1)] for _ in anchors]
        for l in body:
            if not anchors or l.y > anchors[-1].y + 2.2 * pitch:
                continue
            # Un texto de varios renglones va a la fila de su centro.
            cell = [m for m in body if l.text != '-' != m.text and abs(m.y - l.y) < 1.25 * l.size and m.x0 < l.x1 and l.x0 < m.x1]
            y = sum(m.y for m in cell or [l]) / len(cell or [l])
            r = min(range(len(anchors)), key=lambda j: abs(anchors[j].y - y))
            if abs(anchors[r].y - l.y) > 2.2 * pitch:
                continue
            mid = (l.x0 + l.x1) / 2
            c = 0 if mid < cx[0] - 14 else 1 + min(range(len(cx)), key=lambda j: abs(cx[j] - mid))
            rows[r][c].append(l)
        for row in rows:
            v = [re.sub(r'\s+', ' ', ' '.join(l.text for l in sorted(c, key=lambda l: (round(l.y), l.x0)))) for c in row]
            see = next((x for x in v[1:] if re.match('See|Ver', x)), None)
            if see:  # «Ver abajo» ocupa varias columnas: se guarda en la primera que quede libre
                v = ['' if x == see else x for x in v]
                v[v.index('', 1)] = see
            v[1:-1] = [x if x == see else re.sub("''|”", '"', x.replace(' ', '')) for x in v[1:-1]]
            v[-1] = re.sub(r'(?<=\w)- ', '-', v[-1])
            glued = re.fullmatch(r'(.+?) (\d+")', v[0])
            if ranged and not v[1] and glued:  # el alcance viene en el mismo renglón que el nombre
                v[:2] = glued.groups()
            out['ranged' if ranged else 'melee'].append(v)
        h.used = [l for r in rows for c in r for l in c]
    return out


def sheet(lines, lang):
    top = next(l for l in lines if SHEET.search(l.text))
    hdrs = sorted(({l.text: l for l in lines if l.first.display and HEADER.match(l.text)}.values()), key=lambda l: l.y)
    keys = [l for l in lines if l.text in ('KEYWORDS', 'CLAVES')]
    foot = max(keys, key=lambda l: l.y)
    kw = [l for l in lines if l is not foot and foot.y - 14 < l.y < foot.y + 14 and l.x0 > foot.x1 and l.first.bold and not l.first.white and abs(l.y - foot.y) < 9]
    big = [l for l in lines if l.first.white and l.first.font.startswith('MinionPro') and not l.first.lore
           and l.x0 < hdrs[0].x0 and l.y < hdrs[-1].y + 60 and re.fullmatch(r'[\dD+\-–"”\' ]+', l.text)]
    assert len(big) in (4, 5), [l.text for l in big]
    # La Salvaguarda, si la hay, va en un escudo aparte arriba a la derecha.
    ward = max(big, key=lambda l: l.x0) if len(big) == 5 else None
    big = sorted((l for l in big if l is not ward), key=lambda l: l.y)
    mid = sorted(big[1:3], key=lambda l: l.x0)
    stats = [re.sub("''|”", '"', x.text.replace(' ', '')) if x else '' for x in (big[0], mid[0], mid[1], big[3], ward)]
    title = [l for l in lines if l is not top and l.first.display and not l.first.white and top.y < l.y < hdrs[0].y and l.x0 > big[3].x1 + 20]
    title.sort(key=lambda l: (round(l.y), l.x0))
    size = max(l.size for l in title)
    name = ' '.join(l.text for l in title if l.size > size * .8)
    sub = ' '.join(l.text for l in title if l.size <= size * .8)
    bars, _ = bars_of([l for l in lines if l.y > hdrs[-1].y and l.x0 > foot.x0 - 20])
    first = min([b.y0 for b in bars], default=foot.y0)
    weapons = table(lines, hdrs, foot.y0)
    used = [l for h in hdrs for l in h.used]
    rest = [l for l in lines if l not in used + bars + kw + [foot, top] + title + big + [ward] and l.y > hdrs[-1].y and l.y < foot.y0 - 1
            and l.x0 > foot.x0 - 20 and not (l.first.white and l.text not in KEYS)]
    # Las cartas del pie de foto están en cursiva y a la derecha de las cajas.
    bars.sort(key=lambda b: (b.y0, b.x0))
    groups, left = under(rest, bars)
    ab = []
    for b, g in zip(bars, groups):
        edge = b.x0 + 24
        body = [l for l in g if l.x0 < edge or any(abs(l.y - m.y) < 2.5 and m.x0 < edge and l.x0 - m.x1 < 12 for m in g) or l.text in KEYS or any(abs(l.y - k.y) < 4 and k.text in KEYS for k in g)]
        left += [l for l in g if l not in body]
        ab.append(ability(body, lang, b.text))
    # Notas de equipo («1/5 miniaturas…»): cursiva seminegrita antes de la primera habilidad.
    notes, last = [], None
    for l in sorted((l for l in left if (l.first.italic or l.first.bold) and l.text not in KEYS), key=lambda l: (round(l.y), l.x0)):
        if not re.search('Bold|Semibold', l.first.font) and not last and not re.match(r'(Each|Cada|\d+/)', l.text):
            continue
        if l.x0 > foot.x0 + 40 and not (last and abs(l.y - last.y) < 3):
            continue
        plain = [s for s in l.spans if s.text]
        if last and l.y0 - last.y0 < l.size * 1.4 and not l.text.startswith('•') and not l.bullet:
            notes[-1].append(plain)
        else:
            notes.append([plain])
        last = l
    notes = [re.sub(r'^•\s*', '', join(n, lang).replace('**', '')) for n in notes]
    used2 = notes and ' '.join(notes)
    u = dict(name=name, stats=stats, **weapons, abilities=ab, kw=re.sub(r'\s+', ' ', ' '.join(l.text for l in sorted(kw, key=lambda l: (round(l.y), l.x0)))))
    if sub:
        u['sub'] = sub
    if notes:
        u['notes'] = notes
    u['_left'] = [l.text for l in left if not used2 or l.text.strip('• ')[:12] not in used2]
    return u


# ---------- Documento ----------


def cover(lines, lang):
    """Facción, nombre y composición."""
    gen = next(l for l in lines if l.text == 'GENERAL')
    uni = next(l for l in lines if l.text in ('UNITS', 'UNIDADES'))
    big = sorted((l for l in lines if l.first.display and l.size > gen.size * 1.4 and l.y < gen.y and l.text not in ('SPEARHEAD', 'PUNTA DE LANZA')), key=lambda l: l.y)
    size = max(l.size for l in big)
    faction = ' '.join(l.text for l in big if l.size > size * .8)
    name = ' '.join(l.text for l in big if l.size <= size * .8)
    col = sorted((l for l in lines if gen.x0 - 6 < l.x0 < gen.x0 + 22 and l.y > gen.y and l is not uni and l.first.font.startswith('MinionPro') and not l.first.italic), key=lambda l: l.y)
    items = []
    for l in col:
        if l.bullet or not items or (not items[-1][1] and l.y > uni.y):
            items.append([l.text, l.y > uni.y, l.y])
        elif l.y - items[-1][2] < l.size * 1.6:
            items[-1][0] += ' ' + l.text
            items[-1][2] = l.y
    return dict(faction=faction, name=name, general=[t for t, u, _ in items if not u], units=[t for t, u, _ in items if u],
                traits=[], regiment=[], enh=[], pick={}, sheets=[])


def parse(arg):
    path, lang = arg
    armies, warn = [], []
    for n, page in enumerate(pymupdf.open(path)):
        lines = lines_of(page)
        if any(l.text == 'GENERAL' for l in lines) and any(l.text in ('UNITS', 'UNIDADES') for l in lines):
            armies.append(cover(lines, lang))
        tops = sorted((l for l in lines if SHEET.search(l.text)), key=lambda l: l.y)
        if not tops:
            if armies and any(section(l) for l in lines):
                warn += [f'p{n + 1} suelto: {t}' for t in rules_page(lines, armies[-1], lang)]
            continue
        # La hoja de cada unidad empieza algo por encima de su rótulo (el octógono de atributos).
        for i, t in enumerate(tops):
            a = t.y0 - 20 if i else -1
            b = tops[i + 1].y0 - 20 if i + 1 < len(tops) else 1e9
            u = sheet([l for l in lines if a <= l.y0 < b], lang)
            warn += [f'p{n + 1} {u["name"]}: {x}' for x in u.pop('_left')]
            armies[-1]['sheets'].append(u)
    return armies, warn


def key(name):
    """Identifica el mismo documento en los dos idiomas."""
    k = re.sub(r'^(eng|spa)_|\.pdf$', '', name)
    k = re.sub(r'(-[a-z0-9]{10})+$', '', k)
    return re.sub(r'\d\d-\d\d_|aos_|warhammer_age_of_sigmar_|spearhead_?|rules_?|aug25_|jun25_', '', k)


def slug(s):
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s.replace("'", '')).strip('-')


def check(en, es):
    """Diferencias estructurales entre idiomas."""
    out = []
    val = lambda v: v.replace('Ver abajo', 'See below').replace('1D', 'D').replace(',', '.').replace('–', '-').replace('”', '"')
    for k in ('traits', 'regiment', 'enh', 'units', 'general'):
        if len(en[k]) != len(es[k]):
            out.append(f'{k}: {len(en[k])} en / {len(es[k])} es')
    for k in ('traits', 'regiment', 'enh'):
        for a, b in zip(en[k], es[k]):
            if len(a['text']) != len(b['text']) or a.get('tag') != b.get('tag'):
                out.append(f'{k}: {a["name"]} / {b["name"]}: {len(a["text"])} y {len(b["text"])} párrafos')
    if len(en['sheets']) != len(es['sheets']):
        return out + ['número de hojas']
    for a, b in zip(en['sheets'], es['sheets']):
        t = f'{a["name"]} / {b["name"]}'
        if [val(x) for x in a['stats']] != [val(x) for x in b['stats']]:
            out.append(f'{t}: atributos {a["stats"]} / {b["stats"]}')
        for k in ('ranged', 'melee'):
            wa, wb = [[val(x) for x in w[1:-1]] for w in a[k]], [[val(x) for x in w[1:-1]] for w in b[k]]
            if sorted(wa) != sorted(wb):
                out.append(f'{t}: {k} {wa} / {wb}')
            for x, y in zip(*(sorted(w, key=lambda w: [val(x) for x in w[1:-1]]) for w in (a[k], b[k]))):
                if weapon_ids(x[-1]) != weapon_ids(y[-1]):
                    out.append(f'{t}: habilidad de arma {x[0]}: {x[-1]} / {y[-1]}')
        if [len(x['text']) for x in a['abilities']] != [len(x['text']) for x in b['abilities']]:
            out.append(f'{t}: habilidades {[(x["name"], len(x["text"])) for x in a["abilities"]]} / {[(x["name"], len(x["text"])) for x in b["abilities"]]}')
        if len(a.get('notes', [])) != len(b.get('notes', [])):
            out.append(f'{t}: notas {a.get("notes")} / {b.get("notes")}')
        if a['kw'].count(',') != b['kw'].count(','):
            out.append(f'{t}: claves {a["kw"]} / {b["kw"]}')
    return out


def translate(army, file):
    """Versión española no oficial de un ejército sin PDF en español, a partir de las frases de tools/spearhead_es/."""
    texts, missing = json.loads(file.read_text('utf-8')), []

    def walk(x):
        if isinstance(x, dict):
            return {k: walk(v) for k, v in x.items()}
        if isinstance(x, list):
            return [walk(v) for v in x]
        if x not in texts and re.search('[A-Za-z]{2}|D\\d', x):
            missing.append(x)
        return texts.get(x, x)
    out = walk(army)
    assert not missing, (file.name, missing)
    return {**out, 'unofficial': True}


# ---------- Acabado ----------
SMALL = set('of the and in to on with for from by a an at de del la las el los y e o en con por para al un una da'.split())
# Rótulos que el PDF trae con los espacios mal.
FIXES = {'ALTOSSEÑORESKHARADRON': 'ALTOS SEÑORES KHARADRON', 'KR AKEN': 'KRAKEN', 'GR AN ': 'GRAN ', 'ARMADUR A ': 'ARMADURA '}
WEAPON = [(r'Shoot|A?\s*bocajarro', 'shoot'), (r'Companion|Acompañante', 'companion'), (r'Charge|Carga', 'charge'), (r'Cr[ií]t.*2', 'crit-hits'),
          (r'Cr[ií]t.*(auto)', 'crit-wound'), (r'Cr[ií]t.*mortal', 'crit-mortal'), (r'Anti.*(charge|carga)', 'anti-charge'), (r'Anti.*(cavalry|caballer)', 'anti-cavalry'),
          (r'Anti.*(hero|héroe)', 'anti-hero'), (r'Anti.*infan', 'anti-infantry'), (r'Anti.*monst', 'anti-monster'), (r'Anti.*(priest|sacerdote)', 'anti-priest'),
          (r'Anti.*(wizard|mago)', 'anti-wizard')]


def title(s):
    """De mayúsculas de rótulo a mayúscula inicial."""
    for a, b in FIXES.items():
        s = s.replace(a, b)
    words = s.lower().split(' ')
    cap = lambda w: re.sub(r'[^\W\d_]', lambda m: m[0].upper(), w, count=1)
    out = [w if i and w in SMALL and not words[i - 1].endswith((':', '–')) else '-'.join(cap(x) for x in w.split('-')) for i, w in enumerate(words)]
    return ' '.join(out)


def weapon_ids(text):
    if text in ('-', '–'):
        return []
    ids = []
    for part in re.split(r',\s*', text):
        m = next((i for rx, i in WEAPON if re.match(rx, part, re.I)), None)
        assert m, text
        ids.append(m)
    return sorted(ids)


def words(s):
    s = unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()
    return {re.sub(r'(es|s|z|ez)$', '', w) for w in re.findall(r'[a-z]{3,}', s) if w not in SMALL}


def quantities(army):
    """Reparte la composición del ejército entre las hojas de unidad."""
    for i, line in enumerate(army['general'] + army['units']):
        line = re.split(r'\s*(?:Designer’s Note|Nota de diseño)', line)[0]
        n, rest = re.match(r'(\d+)?\s*(.*)', line).groups()
        have = words(re.split(r'\(| (?:with|con) \d', rest)[0])
        score = lambda u: max(len(have & w) / len(have | w) for w in (words(u['name']), words(u['name'] + ' ' + u.get('sub', ''))))
        u = max(army['sheets'], key=score)
        if score(u) < .3:
            print(f'revisar {army["name"]}: composición sin hoja: {line}')
        u.setdefault('qty', []).append(int(n or 1))
        # «con 1 marcador de…», «(incl. Skypike)»: detalle que no está en la hoja.
        if words(rest) - words(u['name'] + ' ' + u.get('sub', '')) and re.search(r'\(| (with|con) ', rest):
            u.setdefault('notes', []).insert(0, line.rstrip('.') + '.')
        if i < len(army['general']):
            u['general'] = True
    for u in army['sheets']:
        if 'qty' not in u:
            print(f'revisar {army["name"]}: hoja sin composición: {u["name"]}')


# Mejoras que el PDF español ordena distinto; se siguen las inglesas para que la elección valga en ambos idiomas.
ES_ENH = {'SKYHAMMER TASK FORCE': (0, 1, 3, 2), 'MORTISAN ELITE': (0, 1, 3, 2)}


def finish(army):
    army['general'] = [re.split(r'\s*(?:Designer’s Note|Nota de diseño)', g)[0] for g in army['general']]
    quantities(army)
    army['name'], army['faction'] = title(army['name']), title(army['faction'])
    caps = lambda t: re.sub(r"\*\*([^*a-záéíóúüñ\d]{4,}?)(:?)\*\*", lambda m: f'**{title(m[1])}{m[2]}**', t)
    for a in [*army['traits'], *army['regiment'], *army['enh'], *(x for u in army['sheets'] for x in u['abilities'])]:
        a['name'] = title(a['name'])
        a['text'] = [caps(t).replace('”', '”') for t in a['text']]
        if 'when' in a:
            w = re.sub(r'^El final', 'Final', a['when'].rstrip('.')).replace(', tu fase', ', Tu fase')
            a['when'] = re.sub(r'\(ejército\)', '(Ejército)', w[0].upper() + w[1:])
    for u in army['sheets']:
        u['name'] = title(u['name'])
        u['kw'] = re.sub(r'\s+,', ',', u['kw'])
        if 'sub' in u:
            u['sub'] = title(u['sub'])
        for w in u['ranged'] + u['melee']:
            w[-1] = weapon_ids(w[-1])
    return army


def main():
    cache = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(tempfile.gettempdir()) / 'spearhead-pdf'
    cache.mkdir(parents=True, exist_ok=True)
    docs = catalogue()
    with ThreadPoolExecutor(6) as ex:
        paths = list(ex.map(lambda d: download(cache, d['file']), docs))
    with ProcessPoolExecutor(6) as ex:
        parsed = list(ex.map(parse, [(p, d['lang']) for p, d in zip(paths, docs)]))
    by = collections.defaultdict(dict)
    for d, (armies, warn) in zip(docs, parsed):
        by[key(d['file'])][d['lang']] = (d, armies)
        for w in warn:
            print(f'aviso {d["lang"]} {key(d["file"])}: {w}')
    out = []
    for k, v in sorted(by.items()):
        assert 'en' in v, k
        if 'es' not in v:
            print(f'aviso {k}: sin PDF en español, se usa la traducción propia')
            v['es'] = (None, [translate(a, ROOT / f'tools/spearhead_es/{slug(a["name"])}.json') for a in v['en'][1]])
        assert len(v['en'][1]) == len(v['es'][1]), k
        for en, es in zip(v['en'][1], v['es'][1]):
            es['enh'] = [es['enh'][i] for i in ES_ENH.get(en['name'], range(len(es['enh'])))]
            for x in check(en, es):
                print(f'revisar {en["name"]}: {x}')
            out.append(dict(id=slug(en['name']), date=v['en'][0]['date'], en=finish(en), es=finish(es)))
    assert len({a['id'] for a in out}) == len(out)
    (ROOT / 'data' / 'generated.js').write_text(
        '// Generado por tools/build.py. No editar a mano.\nwindow.SH_DATA = [\n'
        + ',\n'.join(json.dumps(a, ensure_ascii=False, separators=(',', ':')) for a in sorted(out, key=lambda a: a['id'])) + '\n];\n', 'utf-8')
    print(len(out), 'ejércitos,', sum(len(a['en']['sheets']) for a in out), 'hojas de unidad')


if __name__ == '__main__':
    main()
