"""Regenera data/matched.js y data/cards/*.js, los datos del modo de juego equilibrado.

Uso:  python tools/build_matched.py [carpeta_cache]
Puntos y opciones de regimiento: Perfiles de batalla oficiales (manda el PDF en inglés; el español solo
aporta nombres y notas). Fichas: exportación CSV de Wahapedia. Los nombres se emparejan con
tools/names_es.json y los textos de las fichas se traducen con tools/es/<facción>.json.
"""
import collections, difflib, hashlib, html, json, pathlib, re, sys, tempfile, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build import ROOT, UA
from profiles import tables

WAHA = 'https://wahapedia.ru/aos4/'
CSV = ['Last_update', 'Factions', 'Warscrolls', 'Warscrolls_abilities', 'Warscrolls_keywords', 'Warscrolls_weapons', 'Faction_abilities']
NAMES = json.loads((ROOT / 'tools/names_es.json').read_text(encoding='utf8'))
warnings = []


def warn(*a):
    warnings.append(' '.join(map(str, a)))


# ---------- Fuentes ----------
def csv_table(name, cache):
    f = cache / f'waha_{name}.csv'
    with urllib.request.urlopen(urllib.request.Request(f'{WAHA}{name}.csv', headers=UA), timeout=90) as r:
        f.write_bytes(r.read())
    lines = f.read_text(encoding='utf-8-sig').split('\n')
    head = lines[0].rstrip('\r').split('|')
    out, acc = [], ''
    for l in lines[1:]:  # hay campos con saltos de línea dentro
        acc += l.rstrip('\r')
        if acc.count('|') >= len(head) - 1:
            out.append(dict(zip(head, acc.split('|'))))
            acc = ''
    return out


def by_faction(doc, names, stop):
    """{(facción, 'H'|'U'|'T'|'N'): filas}. `names` traduce el título impreso al nombre inglés."""
    out, cur, kind = collections.defaultdict(list), None, None
    for t in doc['tables']:
        if any(re.match(stop, x) for x in t['titles']):
            break
        for x in t['titles']:
            cur = names.get(x, cur)
        for r in t['rows']:
            if re.fullmatch('HEROES|HÉROES|UNITS|UNIDADES|TYPE|TIPO|NAME|NOMBRE', r[0]):
                kind = r[0][0]
            elif cur and kind and any(r):
                out['*' if kind == 'N' else cur, kind].append(r)
    return out


def slug(s):
    s = s.lower().replace('’', '').replace("'", '')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


key = lambda s: slug(re.sub(r'\s*\(\d models?\)', '', s))
base_name = lambda s: re.sub(r'^Scourge of Aqshy |\s*\(\d models?\)', '', s)
points = lambda s: int(re.match(r'\d+', s)[0])


# ---------- Regimientos ----------
# Qué unidades admite cada tabla de mejoras, según sus reglas. Lo que no esté aquí es para Héroes.
TARGETS = {
    'Decoration for Valour': lambda u: 'CHAMPION' in u['kw'], 'Ironweld Innovations': lambda u: u['en'] in ('Cannonade Cogfort', 'Conqueror Cogfort'),
    'Boon of Shadow': lambda u: not u['hero'], 'Ethersea Companion': lambda u: not u['hero'], 'Special Knick-Knack': lambda u: not u['hero'],
    'Plaguefather’s Pox': lambda u: not u['hero'], 'Mortisan Refinement': lambda u: not u['hero'],
    'Scar of War': lambda u: not u['hero'] and 'BEAST' not in u['kw'], 'Vision of Fate': lambda u: not u['hero'] and 'BEAST' not in u['kw'],
    'Artycle Reference': lambda u: not u['hero'] and 'INFANTRY' in u['kw'], 'Brand of the Dark Gods': lambda u: not u['hero'] and 'INFANTRY' in u['kw'],
    'Origin of Terrifying Folk Tales': lambda u: not u['hero'] and 'INFANTRY' in u['kw'],
    'Great Endrinworks': lambda u: 'SKYVESSEL' in u['kw'],
    'Flawless Manoeuvre': lambda u: not u['hero'] and 'MONSTER' not in u['kw'], 'Aspect of the Deepwoods': lambda u: not u['hero'] and 'MONSTER' not in u['kw'],
    'Mark of Vulcatrix': lambda u: {'GRIMMDRON', 'MONSTER'} <= u['kw'], 'Monstrous Trait': lambda u: 'MONSTER' in u['kw'],
    'Accursed Device': lambda u: 'WAR MACHINE' in u['kw'], 'Moulder Mutation': lambda u: not u['hero'] and 'WAR MACHINE' not in u['kw'],
    'Ensorcelled Banner': lambda u: 'STANDARD BEARER' in u['kw'] and u['kw'] & {'INFANTRY', 'CAVALRY'},
    'Cracked Heel': lambda u: base_name(u['en']) == 'Mancrusher Gargant', 'Realm-shaking Rampage': lambda u: 'BIG' in u['kw'],
    **{t: lambda u: not u['hero'] and u['kw'] & {'INFANTRY', 'CAVALRY'} for t in ('Brazen Mutation', 'Noble Pursuit', 'All-consuming Obsession', 'Crime of the Condemned')},
}
MANY = {'Realm-shaking Rampage'}  # se puede dar a cualquier número de unidades
KINDS = {'Battle Formation': 'formation', 'Spell Lore': 'spell', 'Prayer Lore': 'prayer', 'Manifestation Lore': 'manifestation', 'Faction Terrain': 'terrain'}


def singular(s):
    return re.sub(r's\b', '', s.lower().replace('’', '').replace("'", ''))


class Faction:
    def __init__(s, name, units):
        s.name, s.units = name, units
        s.roles = collections.defaultdict(list)
        for i, u in enumerate(units):
            for role in re.findall(r'join an eligible regiment as (?:an? )?([^.]+)', u['note']):
                s.roles[singular(role)].append(i)

    def named(s, term):
        """Unidades que se llaman así, incluidas las variantes. Vale el nombre corto: «Trugg», «Synessa»."""
        t = singular(term)
        same = [i for i, u in enumerate(s.units) if singular(base_name(u['en'])) == t]
        return same or [i for i, u in enumerate(s.units) if re.match(re.escape(t) + r'\b(,| the\b)', singular(base_name(u['en'])))]

    def match(s, term):
        if ' or ' in term:
            return sorted({i for t in term.split(' or ') for i in s.match(t)})
        if s.named(term):
            return s.named(term)
        t = singular(term)
        if t in s.roles:
            return s.roles[t]
        for role, who in s.roles.items():  # «Skryre Skaven Overclaw»
            if t.endswith(' ' + role):
                kw = t[:-len(role) - 1].upper()
                return [i for i in who if kw in s.units[i]['kw']]
        want, ban, rest = set(), set(), term.upper()
        for m in re.findall(r'NON-(\w+)', rest):
            ban.add(m)
        rest = re.sub(r'NON-\w+', '', rest).strip()
        rest = re.sub(re.escape(s.name.upper()), '', rest).strip()
        for k in sorted({k for u in s.units for k in u['rel']}, key=len, reverse=True):
            if re.search(rf'\b{re.escape(k)}\b', rest):
                want.add(k)
                rest = re.sub(rf'\b{re.escape(k)}\b', '', rest).strip()
        if rest:
            return []
        return [i for i, u in enumerate(s.units) if not u['hero'] and want <= u['rel'] and not ban & u['rel']]

    def slots(s, u):
        out = []
        for o in filter(None, re.split(r',\s*', u['opt'])):
            if o == 'None':
                continue
            m = re.match(r'(?:0-(\d)|(Any))?\s*(.+?)(\s*\(required\))?$', o)
            term = m[3]
            who = s.match(term)
            if not who:
                warn('OPCIÓN SIN UNIDADES', s.name, '|', u['en'], '|', o)
            out.append([0 if m[2] else int(m[1] or 1), 1 if m[4] else 0, who])
        return out


def faction(name, en, es, waha):
    names, code = NAMES['factions'][name], waha['code'][name]
    es_rows = {r[0].rstrip(':'): r for k in 'HU' for r in es[name, k]}
    units = []
    for k in 'HU':
        for r in en[name, k]:
            if re.search(r'only be taken in an? .*Army of Renown', r[4]):
                continue  # Ejércitos de Renombre: otra fase
            if r[0] not in names['units']:
                warn('NOMBRE NUEVO SIN TRADUCIR', name, r[0])
            t = es_rows.get(names['units'].get(r[0]))
            w = waha['sheet'].get((code, key(r[0])))
            if not w:
                warn('SIN FICHA EN WAHAPEDIA', name, r[0])
            elif w['Cost'] != str(points(r[2])) and '(' not in r[0]:
                warn('PUNTOS DISTINTOS EN WAHAPEDIA', name, r[0], r[2], w['Cost'])
            if t and points(t[2] or '0') != points(r[2]):
                warn('PUNTOS DISTINTOS EN EL PDF ESPAÑOL', name, r[0], points(r[2]), t[2])
            kw = set(waha['kw'].get(w['id'], ())) if w else set()
            rel = {x.strip().upper() for x in r[3].split(',')} if k == 'U' else set()
            units.append(dict(en=r[0], es=names['units'].get(r[0], r[0]), hero=k == 'H', size=points(r[1]), pts=points(r[2]), opt=r[3] if k == 'H' else '',
                              rel=rel, kw=kw | rel, note=r[4], es_row=t, base=r[5], waha=w))
    F = Faction(name, units)
    out = []
    for i, u in enumerate(units):
        d = dict(id=slug(u['en']), n=[u['en'], u['es']], s=u['size'], p=u['pts'], b=u['base'])
        note, row = u['note'], u['es_row']
        if u['hero']:
            d['h'] = 1
            d['o'] = [u['opt'], row[3] if row and row[3].count(',') == u['opt'].count(',') else u['opt']]
            d['slots'] = F.slots(u)
        if note:
            d['t'] = [note, row[4] if row and row[4] else note]
        unique = 'UNIQUE' in u['kw']
        if unique:
            d['u'] = slug(base_name(u['en']))
        if 'WARMASTER' in u['kw']:
            d['w'] = 1
        if u['size'] > 1 and not unique and 'cannot be reinforced' not in note:
            d['r'] = 1
        ref = lambda rx: (lambda m: m and (F.named(m[1]) or warn('REFERENCIA SIN RESOLVER', name, u['en'], m[1])))(re.search(rx, note))
        if ref(r'for each ([^.]+?) in your army'):
            d['per'] = ref(r'for each ([^.]+?) in your army')
        if ref(r'only be taken in ([^.]+?)’s regiment'):
            d['only'] = ref(r'only be taken in ([^.]+?)’s regiment')
        m = re.search(r'cannot include this unit and ([^.]+?) in the same army', note)
        if m and F.named(m[1]):
            d['not'] = F.named(m[1])
        if 'does not count towards the number' in note:
            d['free'] = 1
        if 'contains a Freeguild Command Corp Adjutant' in note:
            d['needs'] = F.named('Freeguild Command Corps Adjutants')
        m = re.search(r'more than 1 Skryre ([\w ]+) in a regiment led by a non-Skryre', note)
        if m:
            d['lim'] = 'Skryre ' + m[1]
        if 'SKRYRE' in u['kw']:
            d['skryre'] = 1
        out.append(d)
    # Un Héroe que puede unirse a un líder concreto cuyas opciones no lo citan por su nombre.
    for i, u in enumerate(units):
        for m in re.findall(r'can join (?:the regiment of |an? )?([^.]+?)(?:’s)?(?: regiment)?\.', u['note']):
            if 'eligible' in m:
                continue
            for h in [j for j, x in enumerate(units) if x['hero'] and re.search(r'\b' + re.escape(base_name(x['en'])) + r'(?!\w| on )', m) or x['hero'] and base_name(x['en']).split(',')[0].split(' ')[0] == m]:
                if not any(i in sl[2] for sl in out[h]['slots']):
                    out[h]['slots'].append([1, 0, [i]])
    extras = []
    for r in en[name, 'T']:
        typ, title, pts, src = r
        if title not in names['extras']:
            warn('NOMBRE NUEVO SIN TRADUCIR', name, title)
        d = dict(id=slug(typ + ' ' + title), n=[title, names['extras'].get(title, title)], k=KINDS.get(typ, 'enh'), t=[typ, NAMES['types'].get(typ, typ)], p=points(pts))
        if d['k'] == 'enh':
            ok = TARGETS.get(typ, lambda u: u['hero'])
            d['e'] = [i for i, u in enumerate(units) if 'UNIQUE' not in u['kw'] and ok(u)]
            if typ in ('Heroic Trait', 'Artefact of Power') and name == 'Cities of Sigmar':
                d['e'] = [i for i in d['e'] if units[i]['en'] not in ('Cannonade Cogfort', 'Conqueror Cogfort')]
            if typ in MANY:
                d['many'] = 1
            if not d['e']:
                warn('MEJORA SIN DESTINATARIOS', name, typ, title)
        extras.append(d)
    return dict(id=slug(name), n=[name, names['es']], units=out, extras=extras), units


# ---------- Fichas ----------
def md(t):
    """HTML de Wahapedia a párrafos con **negrita**. Las claves pasan de MAYÚSCULAS a **Negrita**."""
    t = re.sub(r'(?i)<(/?)b>', r'<\1b>', t or '')
    parts, bold = [], False
    for x in re.split(r'(</?b>|<span class="kwb">[^<]*</span>)', t):
        if x in ('<b>', '</b>'):
            bold = x == '<b>'
        elif x.startswith('<span class="kwb">'):
            k = re.sub(r"(^|[\s‑-])([a-z])", lambda m: m[1] + m[2].upper(), re.sub(r'<[^>]+>', '', x).lower())
            x = k if bold else f'<b>{k}</b>'
        parts.append(x)
    t = re.sub(r'</b>(\s*)<b>', r'\1', re.sub(r'<b>(\s*)<b>', r'\1<b>', re.sub(r'</b>(\s*)</b>', r'</b>\1', ''.join(parts))))
    t = re.sub(r'(?i)<br\s*/?>|</?ul[^>]*>|</?div[^>]*>|</li>', '\n', t)
    t = re.sub(r'(?i)<li[^>]*>', '\n• ', t)
    t = html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'(?i)</?b>', '**', t))).replace('\u2011', '-').replace('\xa0', ' ')
    t = re.sub(r"(?<!\w)['’]([A-Z][\w-]*(?: [\w-]+)*)[’'](?!\w)", r'‘\1’', t)
    t = re.sub(r'(Cities|Daughters|Disciples|Maggotkin|Blades|Hedonites|Helsmiths|Slaves|Sons|Warriors)\*\* (of|to) \*\*', lambda m: f'{m[1]} {m[2].lower()} ', t.replace('****', ''), flags=re.I)
    # Claves que Wahapedia deja en mayúsculas sin marcar.
    t = '**'.join(x if i % 2 else re.sub(r"\b[A-Z]{4,}(?:[ -][A-Z]{2,})*\b", lambda m: f'**{m[0].title()}**', x) for i, x in enumerate(t.split('**')))
    t = [re.sub(r'\s+', ' ', x).strip() for x in t.replace('****', '').split('\n')]
    # Cabeceras de tabla sin separador y viñetas repetidas.
    for x, y in (('Overgrown Tokens Creeping', 'Overgrown Tokens / Creeping'), ('DPP Effect', 'DPP / Effect'), ('Dirty Trick Dirty', 'Dirty Trick / Dirty')):
        t = [z.replace('**' + x, '**' + y) for z in t]
    return [x for i, x in enumerate(t) if x.strip('*• ') and (not i or x != t[i - 1])]


def table_rows(t):
    """Una tabla como lista: «celda: resto»."""
    rows = []
    for r in re.findall(r'<tr[^>]*>(.*?)</tr>', t[0], re.S):
        c = [x for x in re.findall(r'<td[^>]*>(.*?)</td>', r, re.S) if re.sub(r'<[^>]+>', '', x).strip()]
        if all(len(re.sub(r'<[^>]+>', '', x)) < 60 for x in c):
            c = [re.sub(r'<br\s*/?>', ' ', x) for x in c]
        rows.append('<li>' + (': ' if len(c) > 1 and '<b>' not in c[1] else ' ').join(c) + '</li>')
    if 'RANGED WEAPONS' in t[0]:  # el perfil de un arma dentro de una habilidad
        c = [re.sub(r'<[^>]+>', '', x).strip() for x in re.findall(r'<td[^>]*>(.*?)</td>', t[0], re.S)]
        return f'<li><b>{c[-7]}</b>: Rng {c[-6]}, Atk {c[-5]}, Hit {c[-4]}, Wnd {c[-3]}, Rnd {c[-2]}, Dmg {c[-1]}.</li>'
    return ''.join(rows)


def page_texts(faction, link, cache):
    """Textos completos de las páginas de una facción: {nombre: [html]}. El CSV corta algunos y deja las tablas fuera."""
    out = collections.defaultdict(list)
    for suffix in ('/', '/warscrolls.html'):
        path = cache / f'page_{slug(faction)}{"_w" if "html" in suffix else ""}.html'
        if not path.exists():
            with urllib.request.urlopen(urllib.request.Request(link.replace('http:', 'https:').rstrip('/') + suffix, headers=UA), timeout=60) as r:
                path.write_bytes(r.read())
            time.sleep(1)
        page = path.read_text(encoding='utf8')
        for m in re.finditer(r'class="abBody[^>]*><b>((?:(?!<br|</b>|<div).)*?)<span class="ShowFluff">:</span></b>', page, re.S):
            depth, end = 1, m.end()
            while depth:
                t = re.compile(r'<(/?)div\b').search(page, end)
                if not t:
                    break
                depth += -1 if t[1] else 1
                end = t.end()
            x = re.sub(r'^\s*(<span class="ShowFluff legend4">.*?</span>)?(<div><br></div>)?', '', page[m.end():end].rsplit('</div', 1)[0], flags=re.S)
            x = re.sub(r'<table class=" customTable".*?</table>', table_rows, x, flags=re.S)
            x = x.replace('<i>', '').replace('</i>', '').replace('kwb kwbu"', 'kwb"')
            out[re.sub(r'\W', '', html.unescape(m[1]).lower())].append(x)
    return out


def complete(a, texts):
    """Descripción de una habilidad, completada con la página si el CSV la trae cortada o con una tabla."""
    plain = lambda t: re.sub(r'\W', '', ' '.join(md(re.sub(r'<[^>]*$', '', re.sub(r'\$\d{6,}.*', '', t, flags=re.S)))).lower())
    mine = plain(a['description'])
    pages = {x: plain(x) for x in texts.get(re.sub(r'\W', '', html.unescape(a['name']).lower()), [])}
    for x, full in pages.items():
        if full.startswith(mine[:-12]) and len(full) > len(mine) + 1:
            return x
    # Acaba a medias, pero la página tiene además otra redacción: vale la más parecida.
    if pages and not re.search(r'[.:”)!*]$', (md(a['description']) or [''])[-1]):
        near = lambda x: difflib.SequenceMatcher(None, mine, pages[x][:len(mine)], autojunk=False).ratio()
        best = max(pages, key=near)
        if near(best) > .8 and len(pages[best]) >= len(mine):
            return best
    if re.search(r'\$\d{6,}|<[^>]*$', a['description']):
        warn('TEXTO CORTADO', a['name'])
    return a['description']


def digest(paragraphs):
    return hashlib.sha1(re.sub(r'[*\s]+', ' ', ' '.join(paragraphs)).strip().lower().encode()).hexdigest()[:10]


WEAPON_IDS = {'Companion': 'companion', 'Crit (Mortal)': 'crit-mortal', 'Crit (Auto-wound)': 'crit-wound', 'Shoot in Combat': 'shoot', 'Charge (+1 Damage)': 'charge',
              'Crit (2 Hits)': 'crit-hits', 'Anti-charge (+1 Rend)': 'anti-charge'}
WHEN = [('Once Per Battle Round (Army)', 'Una vez por ronda de batalla (ejército)'), ('Once Per Battle Round', 'Una vez por ronda de batalla'), ('Start of First Battle Round', 'Inicio de la primera ronda de batalla'), ('Start of Battle Round', 'Inicio de la ronda de batalla'),
        ('Once Per Battle (Army)', 'Una vez por batalla (ejército)'), ('Once Per Turn (Army)', 'Una vez por turno (ejército)'), ('Once Per Battle', 'Una vez por batalla'),
        ('Once Per Turn', 'Una vez por turno'), ('Reaction: You declared a Fight ability for this unit', 'Reacción: Has declarado una habilidad de Combatir con esta unidad'),
        ('Reaction: Opponent declared a Spell ability', 'Reacción: El oponente ha declarado una habilidad de Hechizo'),
        ('Reaction: This unit was picked to be the target of a non-Core ability', 'Reacción: Esta unidad ha sido designada como blanco de una habilidad no Básica'),
        ('Reaction: This unit was picked as the target of a non-Core ability', 'Reacción: Esta unidad ha sido designada como blanco de una habilidad no Básica'),
        ('Start of Any Turn', 'Inicio de cualquier turno'), ('End of Any Turn', 'Final de cualquier turno'), ('End of Your Turn', 'Final de tu turno'), ('Deployment Phase', 'Fase de despliegue')]
for en_p, es_p in (('Hero', 'héroe'), ('Movement', 'movimiento'), ('Shooting', 'disparo'), ('Charge', 'carga'), ('Combat', 'combate')):
    WHEN += [(f'Your {en_p} Phase', f'Tu fase de {es_p}'), (f'Any {en_p} Phase', f'Cualquier fase de {es_p}'), (f'Enemy {en_p} Phase', f'Fase de {es_p} enemiga')]
KW = dict(x.split('=') for x in '''Order=Orden|Stormcast Eternals=Forjados en la Tormenta|Infantry=Infantería|Hero=Héroe|Warrior Chamber=Cámara Guerrera|Champion=Campeón|Fly=Volar|Cavalry=Caballería|Unique=Única|Extremis Chamber=Cámara Extremis|Ruination Chamber=Cámara de Perdición|Monster=Monstruo|Vanguard Chamber=Cámara de Vanguardia|Ward=Salvaguarda|Warmaster=Señor de la guerra|Priest=Sacerdote|The Blacktalons=Los Garranegras|Wizard=Mago|Beast=Bestia|Standard Bearer=Portaestandarte|Vanguard-Palladors=Espoleadores de Vanguardia|Musician=Músico|War Machine=Máquina de Guerra|Idoneth Deepkin=Profundos Idoneth|Rampage=Acometida|Spell=Hechizo|Prayer=Plegaria|Core=Básica|Attack=Ataque|Fight=Combatir|Deploy=Desplegar|Summon=Invocar|Unlimited=Ilimitado
|Abhorrant=Abominable|Aelf=Aelf|Akhelian=Akheliano|Alarith=Alarith|Arachnarok=Aracnarok|Arcanite=Arcanita|Automaton=Autómata|Beastclaw=Garrabestias|Big=Grande|Blades of Khorne=Filos de Khorne|Bloodbound=Sangrejurados|Brute=Brutoz|Chaos=Caos|Cities of Sigmar=Ciudades de Sigmar|Daemon=Daemon|Darkoath=Pactoscuro|Daughters of Khaine=Hijas de Khaine|Deadwalkers=Putreandantes|Death=Muerte|Deathrattle=Repicahuesos|Destruction=Destrucción|Disciples of Tzeentch=Discípulos de Tzeentch|Duardin=Duardin|Eidolon=Eidolón|Eshin=Eshin|Flesh-eater Courts=Cortes Comecarne|Forest Elder=Anciano del Bosque|Gholem=Gólem|Gitmob=Muchachejoz|Gloomspite Gitz=Tipejoz Nokturnoz|Grimmdron=Grimmdron|Gunnar’s Oathsworn=Juramentados de Gunnar|Gutbusters=Rompetripas|Hedonites of Slaanesh=Hedonitas de Slaanesh|Helsmiths of Hashut=Herreros Infernales de Hashut|Hobgrot=Hobgrot|Hurakan=Hurakan|Ironjawz=Piñohierroz|Isharann=Isharanno|Kharadron Overlords=Altos Señores Kharadron|Khazalite Holds=Fortalezas Khazalitas|Knights=Caballeros|Kromdron=Kromdron|Kroxigor=Kroxigor|Kruleboyz=Mandamaloz|Kurnothi=Kurnothi|Little=Pequeño|Lumineth Realm-lords=Lumineth Soberanos|Maggotkin of Nurgle=Agusanados de Nurgle|Masterclan=Clan Maestro|Maw-krusha=Muerdeaplazta|Mawseekers=Buscafauces|Maw-grunta=Muerdegrunta|Moonclan=Klan Lunar|Moulder=Moulder|Namarti=Namarti|Nighthaunt=Noctánimas|Noble=Noble|Ogor=Ogor|Ogor Mawtribes=Mascatribus Ogor|Ossiarch Bonereapers=Osiarcas Cosechahuesos|Paragon=Dechado|Pestilens=Pestilens|Pledged to Khorne=Consagrada a Khorne|Pledged to Tzeentch=Consagrada a Tzeentch|Relentless Discipline=Disciplina implacable|Revenant=Revenant|Rotbringers=Putrefactores|Saurus=Saurio|Scinari=Scinari|Seraphon=Serafones|Serfs=Siervos|Sigmarite=Sigmarita|Skaven=Skaven|Skink=Eslizón|Skryre=Skryre|Skyfarer=Surcacielos|Skyvessel=Aerobajel|Slann=Slann|Slaves to Darkness=Esclavos de la Oscuridad|Sons of Behemat=Hijos de Behemat|Soulblight Gravelords=Necroseñores Pudrealmas|Spiderfang=Kolmilloaraña|Squig=Garrapato|Sybarite=Sibarita|Sylvaneth=Sylvaneth|Troggoth=Troggoth|Valayan=Valayana|Vampire=Vampiro|Vanari=Vanari|Verminus=Verminus|Warflock=Bandada de Guerra|Warriors of Chaos=Guerreros del Caos|Weapon Team=Equipo de Arma|Ydrilan=Ydrilano|Blood Tithe=Diezmo de sangre|Move=Movimiento|Exalted=Gloriosa|Unbind=Disipar|Charge=Carga|Delusion=Delirio|Retreat=Retirarse|Banish=Desterrar|Temptation=Tentación|Tidal=Marea|Waaagh!=¡Waaagh!|Ancestral Vow=Voto ancestral|Dirty Trick=Truco Zucio|Shoot=Disparo|Asterism=Asterismo|Ensorcelled Banner=Estandarte embrujado'''.replace('\n', '').split('|'))
KW_FOLD = {k.lower(): v for k, v in KW.items()}


# Nombres que Wahapedia escribe distinto que los Perfiles de batalla.
ALIAS = {'bloodblesssingsofkhorne': 'bloodblessingsofkhorne', 'shadowstrikewarhost': 'shadowstrikestarhost', 'thunderquakewarhost': 'thunderquakestarhost'}


def cards(name, units, waha, used):
    """Fichas y reglas de facción en los dos idiomas. Lo que no tenga traducción vigente sale en inglés y se avisa."""
    # Las facciones comparten textos: manda la traducción propia y, si falta, la de cualquier otra.
    tr = dict(names={}, abilities={}, weapons={}, gear={}, when={})
    for f in sorted((ROOT / 'tools/es').glob('*.json'), key=lambda f: f.stem == slug(name)):
        for k, v in json.loads(f.read_text(encoding='utf8')).items():
            tr[k].update(v)
    code, pending = waha['code'][name], {}
    texts = page_texts(name, waha['link'][name], waha['cache'])
    title = lambda s: s if s != s.upper() else re.sub(r"(?<![’'\w])([a-z])", lambda m: m[1].upper(), s.lower()).replace(' Of ', ' of ').replace(' The ', ' the ').replace(' And ', ' and ')

    def ability(a, lang):
        text, name_ = md(complete(a, texts)), title(a['name'].strip())
        when = re.sub(r'%\d{6,}([^%]*)%', r'\1', re.sub(r'<[^>]+>|&#x20;', '', a['condition'])).replace('(Army) ', '(Army), ', 1).replace('(Army), ,', '(Army),').strip(' .')
        kws = [k.strip() for k in a['keywords'].split(',') if k.strip()]
        out = dict(name=name_, when=when, text=text)
        if lang == 'es':
            t = tr['abilities'].get(digest(text))
            if t:
                out['text'] = t
                num = lambda ps: sorted(re.findall(r'\d+\+?', re.sub(r'(?<![\dD])1D(?=\d)|(?<!\d)D(?=\d)', 'd', ' '.join(ps).replace('a dice', 'D6').replace('un dado', '1D6').replace('1 daños', '1 daño'))))
                if num(t) != num(text):
                    warn('NÚMEROS DISTINTOS EN LA TRADUCCIÓN', name_, num(text), num(t))
            else:
                pending[digest(text)] = dict(name=name_, text=text)
            if name_.lower() in tr['names']:
                out['name'] = tr['names'][name_.lower()]
            else:
                pending['nombre ' + name_] = name_
            when = tr['when'].get(when, when)
            for x, y in WHEN:
                when = re.sub(re.escape(x), y, when, flags=re.I)
            out['when'] = when.replace('Passive', 'Pasiva')
            if re.search(r'Phase|Round|Turn\b|Reaction|\b(for|unit|within|this|declared|the)\b', out['when']):
                pending['momento ' + out['when']] = re.sub(r'%\d{6,}([^%]*)%', r'\1', re.sub(r'<[^>]+>|&#x20;', '', a['condition']))
            kws = [KW_FOLD.get(k.lower(), k) for k in kws]
        cost = a.get('points', '')
        if a['points_type'] and cost:
            kws = [f'{k} {cost}' if k in ('Spell', 'Prayer', 'Hechizo', 'Plegaria') else k for k in kws]
        if kws:
            out['kw'] = ', '.join(kws)
        if when == 'Passive' or out['when'] == 'Pasiva':
            out.pop('when')
        return out

    def weapon_ids(s):
        ids = []
        for x in filter(None, re.split(r',\s*(?=Anti|Crit|Charge|Comp|Shoot)', re.sub(r'<[^>]+>', '', s))):
            x = x.strip()
            i = WEAPON_IDS.get(x) or slug(re.sub(r' ?\(.*', '', x))
            if i not in used:
                warn('HABILIDAD DE ARMA SIN RESUMEN', name, x)
            ids.append(i)
        return ids

    def sheet(u, lang):
        w = u['waha']
        res = dict(name=u[lang], stats=[w['Move'], w['Health'], w['Save'], w['Control'], w['Ward']], ranged=[], melee=[])
        for g in waha['weapons'].get(w['id'], []):
            n = g['name'] if lang == 'en' else tr['weapons'].get(g['name'])
            if not n:
                n = g['name']
                pending['arma ' + n] = n
            row = [n, *([g['Rng']] if g['type'] == 'RANGED' else []), g['Atk'], g['Hit'], g['Wnd'], g['Rnd'], g['Dmg'], weapon_ids(g['abilities'])]
            if lang == 'es':
                row = [re.sub(r'^D(?=\d)', '1D', x) if isinstance(x, str) and i else x for i, x in enumerate(row)]
            res['ranged' if g['type'] == 'RANGED' else 'melee'].append(row)
        res['abilities'] = [ability(a, lang) for a in waha['abilities'].get(w['id'], [])]
        kws = [(k, p) for k, p in waha['kwp'].get(w['id'], []) if k != 'WARD']
        fix = lambda k: title(k).replace(' The ', ' the ')
        res['kw'] = ', '.join((fix(k) if lang == 'en' else KW_FOLD.get(k.lower().replace('\u2011', '-')) or warn('CLAVE SIN TRADUCIR', k) or fix(k)) + (f' ({p})' if p else '') for k, p in kws)
        gear = [x.replace('**', '') for x in md(w['description'])]
        gear = [x for x in gear if x.strip()]
        if gear:
            t = tr['gear'].get(digest(gear))
            if lang == 'es' and not t:
                pending['equipo ' + digest(gear)] = gear
            res['notes'] = t if lang == 'es' and t else gear
        return res

    out = {slug(u['en']): [sheet(u, 'en'), sheet(u, 'es')] for u in units if u['waha']}
    rules = collections.defaultdict(lambda: [[], []])
    mine = [a for a in waha['rules'] if a['faction_id'] == code]
    plain = lambda x: ALIAS.get(re.sub(r'\W', '', x.lower()), re.sub(r'\W', '', x.lower()))
    stem = lambda x, whole: re.sub(r's\b', '', x.lower() if whole else x.lower().split()[0]) if x else ''
    for a in mine:
        if a['type_name'] == 'Battle Traits':
            for n, lang in enumerate(('en', 'es')):
                rules['traits'][n].append(ability(a, lang))
    for t in waha['extras'][name]:
        # Formaciones y saberes son un subtipo con varias habilidades; las mejoras, una habilidad de su tabla.
        i, lore = slug(t[0] + ' ' + t[1]), t[0] in ('Battle Formation', 'Spell Lore', 'Prayer Lore', 'Manifestation Lore')
        got = [a for a in mine if stem(t[0], lore) in (stem(a['type_name'], lore), stem(a['subtype_name'], lore)) and plain(a['subtype_name'] if lore else a['name']) == plain(t[1])]
        if not lore:
            # Wahapedia conserva tablas retiradas: vale la que tenga más mejoras de las vigentes.
            names_ = {plain(x[1]) for x in waha['extras'][name]}
            got = sorted(got, key=lambda a: -sum(plain(b['name']) in names_ for b in mine if b['subtype_id'] == a['subtype_id']))[:1]
        for a in got:
            for n, lang in enumerate(('en', 'es')):
                rules[i][n].append(ability(a, lang))
    for t in waha['extras'][name]:
        if slug(t[0] + ' ' + t[1]) not in rules and t[0] != 'Faction Terrain':
            warn('REGLA DE FACCIÓN SIN TEXTO', name, *t[:2])
    return dict(units=out, rules=rules), pending


def main():
    cache = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(tempfile.gettempdir()) / 'spearhead-pdf')
    cache.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        docs_job = ex.submit(tables, cache)
        W = dict(zip(CSV, ex.map(lambda n: csv_table(n, cache), CSV)))
        docs = docs_job.result()
    full = {d['lang']: d for d in docs if re.fullmatch(r'(?i)Battle Profiles|Perfiles de batalla', d['title'].strip())}
    names = NAMES['factions']
    en = by_faction(full['en'], {k.upper(): k for k in names}, 'REGIMENTS OF RENOWN|WARHAMMER LEGENDS')
    es_title = {v['es'].upper(): k for k, v in names.items()}
    es = by_faction(full['es'], es_title, 'REGIMIENTOS DE RENOMBRE|WARHAMMER LEGENDS')
    waha = dict(code={}, sheet={}, kw=collections.defaultdict(list), kwp=collections.defaultdict(list), weapons=collections.defaultdict(list),
                abilities=collections.defaultdict(list), rules=W['Faction_abilities'], extras={f: en[f, 'T'] for f in names})
    codes = {slug(f['name']): f['id'] for f in W['Factions']}
    waha['code'] = {f: codes[slug(f)] for f in names}
    waha['link'] = {f: next(x['link'] for x in W['Factions'] if x['id'] == waha['code'][f]) for f in names}
    waha['cache'] = cache
    for w in W['Warscrolls']:
        if w['Cost'] and w['virtual'] == 'false':
            k = (w['faction_id'], key(w['name']))
            if '(' not in w['name'] or k not in waha['sheet']:
                waha['sheet'][k] = w
    alt = {'gryph-hounds': 'gryph hounds'}
    for k in W['Warscrolls_keywords']:
        waha['kw'][k['warscroll_id']].append(k['keyword'].upper())
        waha['kwp'][k['warscroll_id']].append((k['keyword'], k['parameter']))
    for t, src in (('weapons', 'Warscrolls_weapons'), ('abilities', 'Warscrolls_abilities')):
        for r in sorted(W[src], key=lambda r: int(r['line'])):
            waha[t][r['warscroll_id']].append(r)
    glossary = (ROOT / 'data/glossary.js').read_text(encoding='utf8')
    used = set(re.findall(r"^  '([\w-]+)': \['", glossary, re.M))
    result, pend = [], {}
    (ROOT / 'data/cards').mkdir(exist_ok=True)
    for f in names:
        d, units = faction(f, en, es, waha)
        c, p = cards(f, units, waha, used)
        d['cards'] = 1
        (ROOT / 'data/cards' / f'{d["id"]}.js').write_text('// Generado por tools/build_matched.py. No editar a mano. Datos: Wahapedia.\n(window.SH_CARDS = window.SH_CARDS || {})['
                                                           + json.dumps(d['id']) + '] = ' + json.dumps(c, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8', newline='\n')
        pend[f] = p
        result.append(d)
    lores = [dict(id='universal-' + slug(r[0]), n=[r[0], NAMES['universal'].get(r[0], r[0])], k='manifestation', t=['Manifestation Lore', NAMES['types']['Manifestation Lore']], p=points(r[1])) for r in en['*', 'N']]
    data = dict(date=full['en']['date'], waha=W['Last_update'][0]['last_update'][:10], lores=lores, factions=result)
    (ROOT / 'data/matched.js').write_text('// Generado por tools/build_matched.py. No editar a mano.\nwindow.SH_MATCHED = {\n' + ',\n'.join(
        f'{json.dumps(k)}:' + ('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in v) + '\n]' if isinstance(v, list) else json.dumps(v)) for k, v in data.items())
        + '\n};\n', encoding='utf8', newline='\n')
    (cache / 'pendientes.json').write_text(json.dumps(pend, ensure_ascii=False, indent=1), encoding='utf8')
    print(len(result), 'facciones,', sum(len(f['units']) for f in result), 'unidades')
    print(sum(map(len, pend.values())), 'textos por traducir en', cache / 'pendientes.json')
    print('\n'.join(warnings))


if __name__ == '__main__':
    main()
