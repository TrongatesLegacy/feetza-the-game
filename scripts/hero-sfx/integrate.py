"""Copy the hero SFX into the repo, credit them, and write their TRIM block in src/systems/audio.ts.
usage: integrate.py OUTDIR REPO"""
import json
import os
import re
import shutil
import sys

PACK = {
    'imp': ('Impact Sounds', 'https://kenney.nl/assets/impact-sounds'),
    'sci': ('Sci-fi Sounds', 'https://kenney.nl/assets/sci-fi-sounds'),
    'rpg': ('RPG Audio', 'https://kenney.nl/assets/rpg-audio'),
    'dgt': ('Digital Audio', 'https://kenney.nl/assets/digital-audio'),
    'ui': ('Interface Sounds', 'https://kenney.nl/assets/interface-sounds'),
    'uia': ('UI Audio', 'https://kenney.nl/assets/ui-audio'),
    'cas': ('Casino Audio', 'https://kenney.nl/assets/casino-audio'),
}
CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'


def what(key):
    k = key.replace('sfx_hero_', '')
    if key == 'music_tape':
        return 'Star-Lard’s Awesome Mix: the 12-second retro tape'
    if key == 'sfx_hero_end':
        return 'a hero transformation wears off'
    if k in ('flyby', 'glint', 'saucer', 'magic', 'squeak'):
        return f'a hero sighting streaks past ({k})'
    if k in ('catch', 'secret'):
        return 'a hero sighting is caught' if k == 'catch' else 'Batpeel’s Signal is found'
    if k in ('web', 'snip'):
        return 'Spider Socks webs a pizza' if k == 'web' else 'a Spider Sock’s thread is cut'
    return f'a hero peel move ({k})'


out, repo = sys.argv[1], sys.argv[2]
rep = [d for d in json.load(open(os.path.join(out, 'report.json'))) if 'error' not in d]
# Files since re-made from real recordings by scripts/real-sfx/build.py (the audio pass): left
# out altogether (not copied, credited or trimmed here), so running this again on scripts/god-sfx/build.py's output
# doesn't put the synthesized versions back or replace their credits.
REAL = {
    'sfx_trumpet', 'sfx_spartanroar', 'sfx_bronzeshield',
    # batch 7: the god peels' charged moves
    'sfx_hero_zeus', 'sfx_hero_decree', 'sfx_hero_earthshaker', 'sfx_hero_harvest', 'sfx_hero_aegis',
    'sfx_hero_chariot', 'sfx_hero_warcry', 'sfx_hero_charm', 'sfx_hero_forge', 'sfx_hero_spark', 'sfx_hero_messenger',
    'sfx_hero_revel', 'sfx_hero_hearth', 'sfx_hero_underworld', 'sfx_hero_spring', 'sfx_hero_wings',
    'sfx_hero_spartaaa', 'sfx_hero_rage', 'sfx_hero_flamesmack', 'sfx_hero_ragehiss', 'sfx_hero_blade',
    'sfx_hero_allfather', 'sfx_hero_thundergod', 'sfx_hero_mjolnir', 'sfx_hero_mischief', 'sfx_hero_falcon',
    'sfx_hero_boar', 'sfx_hero_oath', 'sfx_hero_gjallarhorn', 'sfx_hero_radiance', 'sfx_hero_halfdeath',
    'sfx_hero_seawind', 'sfx_hero_winterhunt', 'sfx_hero_freeze', 'sfx_hero_saga', 'sfx_hero_verse',
    # batch 8: the last hero peels' charged moves, Idun's apples, the God Peel and the sightings
    'sfx_hero_nightfalls', 'sfx_hero_suitup', 'sfx_hero_berserker', 'sfx_hero_giant', 'sfx_hero_radar',
    'sfx_hero_tapeclick', 'sfx_hero_shazamozza', 'sfx_hero_firedup', 'sfx_hero_bulk', 'sfx_hero_lasso',
    'sfx_hero_calldeep', 'sfx_hero_bite', 'sfx_hero_ledger', 'sfx_hero_quiver', 'sfx_hero_storm', 'sfx_hero_thunder',
    'sfx_hero_timestone', 'sfx_hero_coins', 'sfx_hero_whoosh', 'sfx_hero_crust', 'sfx_hero_boing', 'sfx_hero_boxing',
    'sfx_hero_dive', 'sfx_hero_sponsored', 'sfx_hero_bog', 'sfx_hero_penance', 'sfx_hero_objection', 'sfx_hero_buzz',
    'sfx_hero_ice', 'sfx_hero_elastic', 'sfx_hero_squirrels', 'sfx_hero_apples', 'sfx_divinefeast', 'sfx_godreveal',
    'sfx_hero_flyby', 'sfx_hero_squeak',
}
rep = [d for d in rep if d['key'] not in REAL]
for d in rep:
    shutil.copy(os.path.join(out, d['key'] + '.mp3'), os.path.join(repo, 'public/audio', d['key'] + '.mp3'))


def kenney_list(used):
    by = {}
    for u in used:
        p, n = u.split('/')
        by.setdefault(p, []).append(n)
    return ' and '.join(f"{PACK[p][0]} {', '.join(ns)}" for p, ns in by.items())


def credit(d):
    k = d['key']
    w = f"Hero peels: {what(k)}"
    used, syn = d['used'], d['syn']
    if syn:
        notes = f'{w}; {syn}, made with ffmpeg and Python and released as CC0'
        if used:
            notes += f', layered with Kenney {kenney_list(used)} (CC0, kenney.nl)'
        return dict(file=k + '.mp3', title='Original synthesized sound', author='Made for Feetza', license='CC0 1.0', url=CC0, notes=notes)
    pk, name = used[0].split('/')
    notes = w
    if used[1:]:
        notes += f'; layered with {kenney_list(used[1:])} (Kenney, CC0)'
    return dict(file=k + '.mp3', title=f'{PACK[pk][0]} ({name})', author='Kenney (kenney.nl)', license='CC0 1.0', url=PACK[pk][1], notes=notes)


# credits.json and CREDITS.md: replace this set's rows (so a rebuild re-credits cleanly)
mine = {d['key'] + '.mp3' for d in rep}
cj = os.path.join(repo, 'public/audio/credits.json')
data = [e for e in json.load(open(cj)) if e['file'] not in mine]
new = [credit(d) for d in rep]
data += new
json.dump(data, open(cj, 'w'), indent=2, ensure_ascii=False)
open(cj, 'a').write('\n')

md = os.path.join(repo, 'public/audio/CREDITS.md')
lines = [ln for ln in open(md).read().split('\n') if not any(f'`{f}`' in ln for f in mine)]
text = '\n'.join(lines)
rows = ''.join(f"| `{c['file']}` | {c['title']} | {c['author']} | [CC0 1.0]({CC0}) | {c['url']} | {c['notes']} |\n" for c in new)
marker = '\nCC0 sounds need no attribution'
i = text.index(marker)
text = text[:i].rstrip('\n') + '\n' + rows + text[i:]
open(md, 'w').write(text)

# TRIM: one generated block, between markers
au = os.path.join(repo, 'src/systems/audio.ts')
src = open(au).read()
block = '  // ——— hero peels (generated by scripts/hero-sfx/integrate.py) ———\n' + ''.join(
    f"  {d['key']}: {d['trim']}, // {d['measured']} dB → {d['target']}\n" for d in rep) + '  // ——— end hero peels ———\n'
src = re.sub(r"  // ——— hero peels \(generated.*?// ——— end hero peels ———\n", '', src, flags=re.S)
anchor = '  // Stings are normalised to the music loudness'
src = src.replace(anchor, block + anchor, 1)
open(au, 'w').write(src)
print(len(new), 'credited and trimmed')
