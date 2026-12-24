"""Lee las tablas de los Perfiles de batalla oficiales (inglés y español) y las guarda en la caché.

Lo usa tools/build_matched.py. Cada fila sale como {faction, kind, cells, page}, donde `faction` es el
título impreso sobre la tabla y `kind` la primera celda de su cabecera (HEROES, UNITS, TYPE…).
"""
import json, os, pathlib, re, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor
import pymupdf

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build import API, UA, download

HEAD = {'HEROES', 'UNITS', 'TYPE', 'HÉROES', 'UNIDADES', 'TIPO', 'NAME', 'NOMBRE', 'REGIMENT OF RENOWN', 'REGIMIENTO DE RENOMBRE'}


def documents():
    """Perfiles generales y los sueltos por facción: [(idioma, título, fichero)]."""
    body = json.dumps(dict(index='downloads_v2', searchTerm='', gameSystem='warhammer-age-of-sigmar')).encode()
    req = urllib.request.Request(API, body, {**UA, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        hits = json.load(r)['hits']
    lang = {'english': 'en', 'spanish': 'es'}
    return [(lang[h['download_languages']], h['id']['title'], h['id']['file'], h['id']['last_updated']) for h in hits
            if h.get('download_languages') in lang and re.match(r'Battle Profiles|Perfiles de batalla', h['id']['title'], re.I)]


def clean(s):
    s = re.sub(r'✹\s*(\w)\x07\s*', r'\1', s or '').replace('✹', '').replace('\x07', '').replace('\xad', '')
    s = re.sub(r'\bTuh', 'Thu', s).replace('\x03', '').replace('\u2011', '-').replace('\u200b', '').replace('\xa0', ' ')
    for a, b in (('ﬁ', 'fi'), ('ﬂ', 'fl'), ('ﬀ', 'ff'), ('ﬃ', 'ffi')):
        s = s.replace(a, b)
    return re.sub(r'\s+', ' ', s).strip()


def pages(job):
    path, first, last = job
    out = []
    with pymupdf.open(path) as doc:
        for n in range(first, min(last, len(doc))):
            page = doc[n]
            tables = [t for t in page.find_tables().tables]
            inside = [pymupdf.Rect(t.bbox) for t in tables]
            titles = []
            for b in page.get_text('dict')['blocks']:
                for l in b.get('lines', []):
                    t = clean(''.join(s['text'] for s in l['spans']))
                    box = pymupdf.Rect(l['bbox'])
                    if len(t) > 5 and t == t.upper() and re.search(r'[A-ZÑ]{4}', t) and not any(r.contains(box) for r in inside):
                        titles.append((box.y0, box.x0, t))
            for t in tables:
                over = [x for x in sorted(titles) if x[0] < t.bbox[1] + 2]
                out.append(dict(page=n + 1, y=t.bbox[1], titles=[x[2] for x in over], rows=[[clean(c) for c in r] for r in t.extract()]))
    return out


def read(path):
    with pymupdf.open(path) as doc:
        n = len(doc)
    size = 6
    with ProcessPoolExecutor(min(6, max(1, (os.cpu_count() or 2) - 2))) as ex:
        return [t for part in ex.map(pages, [(path, i, i + size) for i in range(0, n, size)]) for t in part]


def tables(cache):
    out = []
    for lang, title, file, date in documents():
        path = download(cache, file)
        stored = pathlib.Path(path + '.json')
        if not stored.exists():
            stored.write_text(json.dumps(read(path), ensure_ascii=False), encoding='utf8')
        out.append(dict(lang=lang, title=title, file=file, date=date, tables=json.loads(stored.read_text(encoding='utf8'))))
    return out


if __name__ == '__main__':
    for d in tables(pathlib.Path(sys.argv[1])):
        print(d['lang'], d['title'], d['date'], len(d['tables']), 'tablas')
