#!/usr/bin/env python3
"""Credit the themed feet's last batch's sounds (scripts/extrafeet-sfx/build.py) and level them in the game: a row for every source of
every sound in public/audio/CREDITS.md and credits.json, and a TRIM entry in src/systems/audio.ts from each file's
measured 50 ms RMS peak to its target.

  python3 -I scripts/extrafeet-sfx/integrate.py SRC_DIR

SRC_DIR is the folder the sources were fetched to (its credits.json, written by scripts/sfx-fetch/freesound.mjs, gives
each source's title, author and licence). Re-running skips credits that are already there and writes the TRIM entries again."""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..', 'real-sfx'))
import build as rs  # noqa: E402  (scripts/real-sfx/build.py: read, rms50)
import importlib.util  # noqa: E402

_spec = importlib.util.spec_from_file_location('extrabuild', os.path.join(HERE, 'build.py'))
extra = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(extra)
# each sound's target is its recipe's level (scripts/extrafeet-sfx/build.py)
LEVEL = {v[0]: v[3] for v in extra.RECIPES.values()}

SRC = os.path.abspath(sys.argv[1])
LIC = {
    'CC0 1.0': ('CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'),
    'CC BY 4.0': ('CC-BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
}
HOW = 'built from real recordings with ffmpeg (scripts/extrafeet-sfx/build.py)'

# key -> (who, what it is, how it's built, [(source id, its part)]); its target level is its recipe's (LEVEL)
SOUNDS = {
    'sfx_raptorspawn': ('Raptor Claws', 'the pack shrieking and a clatter of claws as they run in (as they arrive)', 'a raptor cry pitched up, dry scratches and a scratchy creature',
                        [(642548, 'the shriek'), (844109, 'the claws'), (175216, 'the skitter')]),
    'sfx_raptorhurt': ('Raptor Claws', 'a short yelp (smacked)', 'a dinosaur call pitched up', [(316409, 'the yelp')]),
    'sfx_raptordie': ('Raptor Claws', 'a dying screech and a last scrape of claws (defeated)', 'a raptor death cry pitched up and a dry scratch',
                      [(643928, 'the screech'), (844109, 'the scrape')]),
    'sfx_gullspawn': ('Seagull Feet', 'the flock squabbling and a beat of wings as it wheels in (as they arrive)', 'seagulls fighting and a bird’s wing flap',
                      [(468836, 'the squabble'), (330966, 'the wings')]),
    'sfx_gullhurt': ('Seagull Feet', 'a squawk (smacked)', 'a seagull call pitched up', [(263786, 'the squawk')]),
    'sfx_gullflap': ('Seagull Feet', 'a flurry of wings as it flaps straight back after a smack (its flutter)', 'two bird wing flaps',
                     [(405552, 'the flap'), (330966, 'the flurry')]),
    'sfx_gulldie': ('Seagull Feet', 'a falling whine and a last flap (defeated)', 'a seagull’s trill and whine and a wing flap pitched down',
                    [(75195, 'the whine'), (405552, 'the flap')]),
    'sfx_penguinspawn': ('Penguin Paddlers', 'the flock honking as it waddles in (as they arrive)', 'soft goose honks pitched up and a cartoon waddle',
                         [(864291, 'the honks'), (212786, 'the waddle')]),
    'sfx_penguinhurt': ('Penguin Paddlers', 'a squeak (smacked)', 'a cartoon penguin squeak', [(459156, 'the squeak')]),
    'sfx_penguintrip': ('Penguin Paddlers', 'a skid on the ice and an alarmed honk as it trips (its clumsy trip)', 'a slide and a bird honk pitched up',
                        [(488508, 'the skid'), (510940, 'the honk')]),
    'sfx_penguindie': ('Penguin Paddlers', 'a sad honk and a flop into the snow (defeated)', 'a bird honk pitched up and a footstep in snow',
                       [(510939, 'the honk'), (384424, 'the flop')]),
    'sfx_petrifiedspawn': ('Petrified Feet', 'a heavy marble foot set down, stone grinding on stone (as it arrives)', 'a heavy stone impact and a stone scrape, pitched down',
                           [(513694, 'the stone'), (667284, 'the grind')]),
    'sfx_petrifiedhurt': ('Petrified Feet', 'a hard knock on stone (smacked)', 'a large stone laid on a pile and a stone being moved, pitched down',
                          [(570534, 'the knock'), (743243, 'the grind')]),
    'sfx_petrifiedslip': ('Petrified Feet', 'a clack and a scrape of stone as a smack skids off its polish (its glossy slip)', 'a pebble impact and a stone scrape, pitched up',
                          [(843546, 'the clack'), (667283, 'the scrape')]),
    'sfx_petrifieddie': ('Petrified Feet', 'a muffled groan, a heavy thud and the marble crumbling (defeated)', 'a grunt pitched down, a heavy stone impact pitched down, a crumbling rock and falling stones',
                         [(547207, 'the groan'), (513694, 'the thud'), (391919, 'the crumble'), (729214, 'the stones')]),
    'sfx_shadespawn': ('Shade Slippers', 'a cold breeze and a whisper as it drifts up out of the dark (as it arrives)', 'a spectral whisper breeze and a whisper, pitched down',
                       [(856169, 'the breeze'), (832743, 'the whisper')]),
    'sfx_shadehurt': ('Shade Slippers', 'a hollow knock and a gasp (smacked)', 'a soul hit pitched down and a whisper', [(561544, 'the knock'), (832743, 'the gasp')]),
    'sfx_shadefade': ('Shade Slippers', 'a breath drawn in backwards as it fades out (its phase)', 'a reversed, reverbed breath', [(181889, 'the breath')]),
    'sfx_shadedie': ('Shade Slippers', 'a ghostly moan and its ferryman’s coin dropping (defeated)', 'a ghost’s moan and a coin dropped on a table',
                     [(329519, 'the moan'), (510731, 'the coin')]),
}

meta = {c['id']: c for c in json.load(open(os.path.join(SRC, 'credits.json')))}

# which sources each sound pitches (an L() call with semitones other than 0), from build.py's recipes
import re  # noqa: E402
_src = open(os.path.join(HERE, 'build.py')).read()
PITCHED = {}
for _name, _body in re.findall(r'def (\w+)\(\):\n(.*?)(?=\ndef |\n# name ->)', _src, re.S):
    if _name in extra.RECIPES:
        PITCHED[extra.RECIPES[_name][0]] = {int(i) for i, s in re.findall(r'L\((\d+), [^,]+, [^,]+, [^,]+, (-?[\d.]+)', _body) if float(s) != 0}
def done_to(key, fid):
    return 'trimmed, pitch-shifted and layered' if fid in PITCHED.get(key, ()) else 'trimmed and layered'
dst = os.path.join(REPO, 'public', 'audio')

rows_md = []
rows_json = []
for key, (who, what, how, srcs) in SOUNDS.items():
    for n, (fid, part) in enumerate(srcs):
        m = meta[fid]
        lic, lurl = LIC[m['license']]
        author = '%s (freesound.org)' % m['author']
        if n == 0:
            notes = '%s: %s; %s: %s. This source: %s; %s' % (who, what, HOW, how, part, done_to(key, fid))
        else:
            notes = '%s: %s: %s; %s' % (who, what.split(' (')[0], part, done_to(key, fid))
        row = dict(file=key + '.mp3', title=m['title'], author=author, license=lic, url=m['url'], notes=notes)
        if lic.startswith('CC-BY'):
            row['attribution'] = '"%s" by %s, %s, licensed under Creative Commons Attribution 4.0 (%s); %s into this sound' % (m['title'], author, m['url'], lurl, done_to(key, fid))
        rows_json.append(row)
        rows_md.append('| `%s` | %s | %s | [%s](%s) | %s | %s |' % (row['file'], m['title'], author, lic, lurl, m['url'], notes))

jp = os.path.join(dst, 'credits.json')
cj = [c for c in json.load(open(jp)) if c['file'][:-4] not in SOUNDS]
have = {(c['file'], c.get('url')) for c in cj}
cj += [r for r in rows_json if (r['file'], r['url']) not in have]
with open(jp, 'w') as f:
    f.write(json.dumps(cj, indent=2, ensure_ascii=False) + '\n')

mp = os.path.join(dst, 'CREDITS.md')
md = '\n'.join(ln for ln in open(mp).read().split('\n') if not any(ln.startswith('| `%s.mp3` |' % k) for k in SOUNDS))
new = [r for r in rows_md if r not in md]
if new:
    i = md.index('\nCC0 sounds need no attribution')
    md = md[:i].rstrip('\n') + '\n' + '\n'.join(new) + '\n' + md[i:]
    open(mp, 'w').write(md)

ap = os.path.join(REPO, 'src', 'systems', 'audio.ts')
ts = open(ap).read()
HEAD = '  // The themed feet\'s last batch'
# (its block sits just before Act 7's, whose own re-run rewrites from its head to the god peels)
anchor = '  // Act 7, new Metropizza and Doom Lab feet'
assert anchor in ts
if HEAD in ts:
    # (a re-level: the block is written again from the files as they are now)
    ts = ts[:ts.index(HEAD)] + ts[ts.index(anchor):]
lines = ['  // The themed feet\'s last batch, the swarms and crew extras (scripts/extrafeet-sfx/build.py): arrivals as tells, hurt',
         '  // sounds low (they play on many smacks; a swarm\'s lower still), deaths at the slap, trait moments a little over.']
for key, (who, what, _how, _srcs) in SOUNDS.items():
    lvl = LEVEL[key]
    got = rs.rms50(rs.read(os.path.join(dst, key + '.mp3')))
    trim = round(10 ** ((lvl - got) / 20), 2)
    after = round(got + 20 * math.log10(trim), 1)
    t = ('%.2f' % trim).rstrip('0')
    t = t + '0' if t.endswith('.') else t
    lines.append('  %s: %s, // %.1f dB → %.1f: %s' % (key, t, got, after, what))
ts = ts.replace(anchor, '\n'.join(lines) + '\n' + anchor)
open(ap, 'w').write(ts)
print('ok', len(SOUNDS), 'sounds,', len(new), 'credit rows')
