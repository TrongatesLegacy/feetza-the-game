#!/usr/bin/env python3
"""Credit Act 7's new feet's sounds (scripts/act7feet-sfx/build.py) and level them in the game: a row for every source of
every sound in public/audio/CREDITS.md and credits.json, and a TRIM entry in src/systems/audio.ts from each file's
measured 50 ms RMS peak to its target.

  python3 -I scripts/act7feet-sfx/integrate.py SRC_DIR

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

_spec = importlib.util.spec_from_file_location('act7build', os.path.join(HERE, 'build.py'))
act7 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(act7)
# each sound's target is its recipe's level (scripts/act7feet-sfx/build.py)
LEVEL = {v[0]: v[3] for v in act7.RECIPES.values()}

SRC = os.path.abspath(sys.argv[1])
LIC = {
    'CC0 1.0': ('CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'),
    'CC BY 4.0': ('CC-BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
}
HOW = 'built from real recordings with ffmpeg (scripts/act7feet-sfx/build.py)'

# key -> (who, what it is, how it's built, [(source id, its part)]); its target level is its recipe's (LEVEL)
SOUNDS = {
    'sfx_speedsterspawn': ('Speedster Sneakers', 'a fast pass-by and a crackle of static (as it arrives)', 'a whoosh pass-by and an electric zap',
                           [(877978, 'the pass-by'), (512471, 'the static')]),
    'sfx_speedsterhurt': ('Speedster Sneakers', 'an "oof" and a flick of wind (smacked)', 'an "oof" and the tail of a whoosh', [(719053, 'the "oof"'), (19307, 'the wind')]),
    'sfx_speedsterfeint': ('Speedster Sneakers', 'a short reverse whoosh and a zap as it fakes its dive and snaps back up', 'a reversed whoosh and an electric zap pitched up',
                           [(802453, 'the whoosh'), (512471, 'the zap')]),
    'sfx_speedsterdie': ('Speedster Sneakers', 'a grunt, its whoosh running down and a fizzle of static (defeated)', 'a grunt, a whoosh pitched down and an electric zap',
                         [(547194, 'the grunt'), (19307, 'the whoosh'), (881272, 'the fizzle')]),
    'sfx_sidekickspawn': ('Sidekick Slippers', 'its cape snapping out and a little cheer (as it arrives)', 'a cloth flap and a "yay"', [(391945, 'the cape'), (323703, 'the cheer')]),
    'sfx_sidekickhurt': ('Sidekick Slippers', 'a yelp and a rustle (smacked)', 'a grunt pitched up and a cloth rustle', [(547200, 'the yelp'), (494792, 'the rustle')]),
    'sfx_sidekickpatch': ('Sidekick Slippers', 'a plaster peeled and slapped on and a little sparkle as it patches feet up (its medic)', 'a velcro pull and a sparkle',
                          [(536228, 'the plaster'), (880770, 'the sparkle')]),
    'sfx_sidekickdie': ('Sidekick Slippers', 'a yelp, its cape crumpling and a sad little chime falling (defeated)', 'a grunt pitched up, a cloth rustle and a celesta run',
                        [(547194, 'the yelp'), (494795, 'the cape'), (879801, 'the chime')]),
    'sfx_outrunnerspawn': ('Outrunner Claws', 'the pack chittering and a skitter of claws (as they arrive)', 'a creature chitter and a scratchy creature',
                           [(106126, 'the chitter'), (175216, 'the claws')]),
    'sfx_outrunnerhurt': ('Outrunner Claws', 'a short screech (smacked)', 'a creature screech pitched up', [(483771, 'the screech')]),
    'sfx_outrunnerdie': ('Outrunner Claws', 'a squealing death and a last scratch (defeated)', 'a monster death pitched up and a scratchy creature',
                         [(559621, 'the squeal'), (175216, 'the scratch')]),
    'sfx_chitoerispawn': ('Chitoeri Trooper', 'an armoured step, its servos whirring and its blaster humming on (as it arrives)', 'a metal footstep pitched down, a servo and an electric zap pitched down',
                          [(421146, 'the step'), (875419, 'the servos'), (136542, 'the blaster')]),
    'sfx_chitoerihurt': ('Chitoeri Trooper', 'a clank on its armour and a grunt (smacked)', 'a metal hit and a grunt', [(406559, 'the clank'), (547202, 'the grunt')]),
    'sfx_chitoericharge': ('Chitoeri Trooper', 'its blaster charging with a rising whine (the shot’s tell)', 'a laser charge-up and a railgun charge loop',
                           [(588242, 'the charge'), (785400, 'the whine')]),
    'sfx_chitoerishot': ('Chitoeri Trooper', 'its energy bolt fired: a blaster shot and a crackle (its shot)', 'a blaster shot and an electric zap pitched up',
                         [(881256, 'the shot'), (136542, 'the crackle')]),
    'sfx_chitoeridie': ('Chitoeri Trooper', 'a grunt, its armour shorting out and a clank as it drops (defeated)', 'a grunt pitched down, a short circuit and a metal hit',
                        [(547194, 'the grunt'), (881277, 'the short circuit'), (406560, 'the clank')]),
    'sfx_ebonytoespawn': ('Ebony Toe', 'a whisper and a cold shimmer as its mind reaches out (as it arrives)', 'a mage’s teleport and a whisper, both pitched down',
                          [(554791, 'the shimmer'), (120673, 'the whisper')]),
    'sfx_ebonytoehurt': ('Ebony Toe', 'a grunt and a tinkle of the glass round it (smacked)', 'a grunt pitched down and glass shattering pitched up',
                         [(547207, 'the grunt'), (203373, 'the glass')]),
    'sfx_ebonytoepull': ('Ebony Toe', 'a rising hum as its mind takes hold of your peel (its pull)', 'a railgun charge loop and a mage’s teleport, both pitched down',
                         [(785400, 'the hum'), (554791, 'the shimmer')]),
    'sfx_ebonytoedie': ('Ebony Toe', 'a grunt, a rush sucked away and a fading whisper (defeated)', 'a grunt pitched down, reversed whooshes and a whisper pitched down',
                        [(547207, 'the grunt'), (802450, 'the rush'), (120668, 'the whisper')]),
    'sfx_obsidianspawn': ('Obsidian Brute', 'a heavy foot of stone and glass coming down, its chain rattling (as it arrives)', 'a heavy stone impact pitched down and a chain rattle',
                          [(513694, 'the stone'), (593458, 'the chain')]),
    'sfx_obsidianhurt': ('Obsidian Brute', 'a hard knock on glass and stone (smacked)', 'a glass impact and a large stone, pitched down', [(418194, 'the glass'), (570534, 'the stone')]),
    'sfx_obsidiancrack': ('Obsidian Brute', 'its glass cracking as its armour comes off (and SHATTERED!)', 'glass shattering and a glass impact, pitched down',
                          [(203372, 'the crack'), (418194, 'the knock')]),
    'sfx_obsidiandie': ('Obsidian Brute', 'a growl, falling rubble and glass shattering (defeated)', 'a deep growl, falling debris and glass shattering',
                        [(345733, 'the growl'), (703248, 'the rubble'), (203375, 'the glass')]),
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
HEAD = '  // Act 7, new Metropizza and Doom Lab feet'
anchor = '  // ——— god peels and their feet'
assert anchor in ts
if HEAD in ts:
    # (a re-level: the block is written again from the files as they are now)
    ts = ts[:ts.index(HEAD)] + ts[ts.index(anchor):]
lines = ['  // Act 7, new Metropizza and Doom Lab feet (scripts/act7feet-sfx/build.py): arrivals as tells, hurt sounds low (they',
         '  // play on many smacks), deaths at the slap, trait moments a little over.']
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
