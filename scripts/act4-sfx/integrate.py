#!/usr/bin/env python3
"""Credit Act 4's new feet's sounds (scripts/act4-sfx/build.py) and level them in the game: a row for every source of
every sound in public/audio/CREDITS.md and credits.json, and a TRIM entry in src/systems/audio.ts from each file's
measured 50 ms RMS peak to its target.

  python3 -I scripts/act4-sfx/integrate.py SRC_DIR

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

_spec = importlib.util.spec_from_file_location('act4build', os.path.join(HERE, 'build.py'))
act4 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(act4)
# each sound's target is its recipe's level (scripts/act4-sfx/build.py)
LEVEL = {v[0]: v[3] for v in act4.RECIPES.values()}

SRC = os.path.abspath(sys.argv[1])
LIC = {
    'CC0 1.0': ('CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'),
    'CC BY 4.0': ('CC-BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
}
HOW = 'built from real recordings with ffmpeg (scripts/act4-sfx/build.py)'

# key -> (who, what it is, how it's built, [(source id, its part)]); its target level is its recipe's (LEVEL)
SOUNDS = {
    'sfx_meatmalletspawn': ('Meat Mallet Boots', 'a heavy boot coming down, its steel cap ringing (as it arrives)', 'a heavy footstep pitched down, a metal plate hit and a meat slap',
                            [(766396, 'the footstep'), (784152, 'the cap ringing'), (540076, 'the thwack')]),
    'sfx_meatmallethurt': ('Meat Mallet Boots', 'a greasy thwack on steel and a grunt (smacked)', 'a meat slap, a metal plate hit and a grunt',
                           [(266890, 'the slap'), (784155, 'the steel'), (547202, 'the grunt')]),
    'sfx_meatmallettender': ('Meat Mallet Boots', 'a cracked clang and a wet thwack as the last of its armour goes (TENDERISED!)', 'two metal plate hits, one pitched up, and a meat slap',
                             [(784157, 'the clang'), (540076, 'the thwack'), (784153, 'the ring as it splits')]),
    'sfx_meatmalletdie': ('Meat Mallet Boots', 'a groan, a heavy fall and its steel cap clanging (defeated)', 'a grunt pitched down, a heavy footstep and two metal plate hits',
                          [(547194, 'the groan'), (766393, 'the fall'), (784153, 'the clang'), (784155, 'the bounce')]),
    'sfx_ovenmittspawn': ('Oven Mitt Mitch', 'a hot pan set down, its sizzle and the mitt rustling (as it arrives)', 'a frying pan, a hot pan sizzling and a cloth rustle',
                          [(257947, 'the pan'), (320772, 'the sizzle'), (494789, 'the mitt')]),
    'sfx_ovenmitthurt': ('Oven Mitt Mitch', 'a rustle, a grunt and a hiss (smacked)', 'a cloth rustle, a grunt and a short sizzle',
                         [(494792, 'the rustle'), (547200, 'the grunt'), (436791, 'the hiss')]),
    'sfx_ovenmittscorch': ('Oven Mitt Mitch', 'a fat sizzle as the pizza it stomped singes (its scorch)', 'two sizzles',
                           [(234124, 'the sizzle'), (436791, 'the hiss')]),
    'sfx_ovenmittdie': ('Oven Mitt Mitch', 'a grunt, the pan clanging down and a last hiss (defeated)', 'a grunt, a pan hit and a sizzle',
                        [(547194, 'the grunt'), (257946, 'the pan'), (436791, 'the hiss')]),
    'sfx_cheeseclogspawn': ('Stinky Cheese Clogs', 'a ripe squelch and a fly buzzing round it (as it arrives)', 'a squelch pitched down and a fly',
                            [(649977, 'the squelch'), (670771, 'the fly')]),
    'sfx_cheesecloghurt': ('Stinky Cheese Clogs', 'a squelch (smacked)', 'a squelch', [(649978, 'the squelch')]),
    'sfx_cheeseclogstink': ('Stinky Cheese Clogs', 'a long squelch and a disgusted "eww" as its stink spoils a slice', 'a squelch and a disgusted voice, far under it',
                            [(649969, 'the squelch'), (804623, 'the "eww"')]),
    'sfx_cheeseclogdie': ('Stinky Cheese Clogs', 'a collapsing squelch and its flies buzzing off (defeated)', 'a squelch pitched down and a bluebottle',
                          [(649971, 'the squelch'), (835123, 'the flies')]),
    'sfx_courierspawn': ('Cobble Courier', 'his bell and quick running steps on stone (as he arrives)', 'a bicycle bell and four running steps on stone',
                         [(383624, 'the bell'), (815752, 'a step'), (815753, 'the steps'), (815754, 'a step')]),
    'sfx_courierhurt': ('Cobble Courier', 'an "oof" and his parcel bumping (smacked)', 'an "oof" and a cardboard box',
                        [(719053, 'the "oof"'), (772165, 'the parcel')]),
    'sfx_courierdie': ('Cobble Courier', 'an "oof", his parcel tumbling down and a last sad ding (defeated)', 'an "oof", a box falling and the bell pitched down',
                       [(438912, 'the "oof"'), (500283, 'the parcel'), (383624, 'the ding')]),
    'sfx_lamplighterspawn': ('Lamplighter Lou', 'a match struck, his lantern rattling and a chuckle (as he arrives)', 'a match strike, a lantern clatter and an old man\'s laugh',
                             [(423809, 'the match'), (532876, 'the lantern'), (166142, 'the chuckle')]),
    'sfx_lamplighterhurt': ('Lamplighter Lou', 'his lantern rattling and a grunt (smacked)', 'a lantern clatter and a grunt',
                            [(532876, 'the lantern'), (547200, 'the grunt')]),
    'sfx_lamplighterlight': ('Lamplighter Lou', 'a match flaring and the gas catching as he lights a lamp (his cheer)', 'a match strike and a lighter\'s ignition',
                             [(423811, 'the match'), (43745, 'the gas catching')]),
    'sfx_lamplighterdie': ('Lamplighter Lou', 'a groan, his lantern\'s glass breaking as it falls and its flame going out (defeated)', 'a grunt, a small glass break, a lantern dropped on wood and a candle blown out',
                           [(547194, 'the groan'), (322602, 'the glass'), (637099, 'the lantern falling'), (826338, 'the flame going out')]),
}

meta = {c['id']: c for c in json.load(open(os.path.join(SRC, 'credits.json')))}
dst = os.path.join(REPO, 'public', 'audio')

rows_md = []
rows_json = []
for key, (who, what, how, srcs) in SOUNDS.items():
    for n, (fid, part) in enumerate(srcs):
        m = meta[fid]
        lic, lurl = LIC[m['license']]
        author = '%s (freesound.org)' % m['author']
        if n == 0:
            notes = '%s: %s; %s: %s. This source: %s; trimmed, pitch-shifted and layered' % (who, what, HOW, how, part)
        else:
            notes = '%s: %s: %s; trimmed, pitch-shifted and layered' % (who, what.split(' (')[0], part)
        row = dict(file=key + '.mp3', title=m['title'], author=author, license=lic, url=m['url'], notes=notes)
        if lic.startswith('CC-BY'):
            row['attribution'] = '"%s" by %s, %s, licensed under Creative Commons Attribution 4.0 (%s); trimmed, pitch-shifted and layered into this sound' % (m['title'], author, m['url'], lurl)
        rows_json.append(row)
        rows_md.append('| `%s` | %s | %s | [%s](%s) | %s | %s |' % (row['file'], m['title'], author, lic, lurl, m['url'], notes))

jp = os.path.join(dst, 'credits.json')
cj = json.load(open(jp))
have = {(c['file'], c.get('url')) for c in cj}
cj += [r for r in rows_json if (r['file'], r['url']) not in have]
with open(jp, 'w') as f:
    f.write(json.dumps(cj, indent=2, ensure_ascii=False) + '\n')

mp = os.path.join(dst, 'CREDITS.md')
md = open(mp).read()
new = [r for r in rows_md if r not in md]
if new:
    i = md.index('\nCC0 sounds need no attribution')
    md = md[:i].rstrip('\n') + '\n' + '\n'.join(new) + '\n' + md[i:]
    open(mp, 'w').write(md)

ap = os.path.join(REPO, 'src', 'systems', 'audio.ts')
ts = open(ap).read()
HEAD = '  // Act 4, new Kitchen and Old Town feet'
anchor = '  // ——— god peels and their feet'
assert anchor in ts
if HEAD in ts:
    # (a re-level: the block is written again from the files as they are now)
    ts = ts[:ts.index(HEAD)] + ts[ts.index(anchor):]
lines = ['  // Act 4, new Kitchen and Old Town feet (scripts/act4-sfx/build.py): arrivals as tells, hurt sounds low (they play',
         '  // on many smacks), deaths at the slap, trait moments a little over.']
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
