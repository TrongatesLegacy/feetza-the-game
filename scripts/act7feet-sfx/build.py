#!/usr/bin/env python3
"""Act 7's new feet's sounds (Speedster Sneakers, Sidekick Slippers, Outrunner Claws, Chitoeri Trooper, Ebony Toe,
Obsidian Brute), built from real recordings (Freesound, CC0 and CC-BY 4.0) with ffmpeg, with the helpers of
scripts/real-sfx/build.py (layers cut, pitched and placed, levelled to a 50 ms RMS peak, limited, saved as 44.1 kHz mono
96 kbps MP3).

  python3 -I scripts/act7feet-sfx/build.py SRC_DIR [OUT_DIR] [name ...]
  python3 -I scripts/act7feet-sfx/integrate.py SRC_DIR      (credits and TRIM entries)

SRC_DIR holds the Freesound HQ previews, fetched with

  node scripts/sfx-fetch/freesound.mjs get 877978 512471 719053 19307 881272 547194 802453 391945 323703 547200 \\
       494792 494795 879801 536228 880770 106126 175216 483771 559621 421146 875419 406559 547202 881277 406560 \\
       588242 881256 136542 120673 554791 547207 203373 802450 120668 785400 513694 593458 418194 570534 703248 \\
       203375 345733 203372 --out SRC_DIR

Levels as Act 4's and Act 8's new feet: arrivals as tells (-11), hurt sounds low (-13.5: they play on many smacks),
deaths at the slap (-10.5), trait moments a little over (-10); sounds that hold their level (a charge's whine, a hum)
sit lower (-14, -15), as their loudness runs past their 50 ms peak.
"""
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'real-sfx'))
import build as rs  # noqa: E402  (the real-sfx helpers; its own recipes only run from its __main__)
from build import L, layer, master  # noqa: E402

TELL, LOW, REF, MOMENT = -11.0, -13.5, -10.5, -10.0
HELD_TELL, HELD_MOMENT = -14.0, -15.0
# (a limiter ceiling for the bright ones, whose MP3 encoding otherwise overshoots -1 dBTP)
BRIGHT = 0.62


# ======================= Speedster Sneakers =======================
def speedspawn():
    # a fast pass-by and a crackle of static as it arrives
    return layer([
        L(877978, 0.05, 1.0, 0.0, 0.0, 0, fout=0.3),
        L(512471, 0.0, 0.22, 0.32, 4.0, -4, fout=0.05),
    ])


def speedhurt():
    return layer([
        L(719053, 0.0, 0.27, 0.0, 2.0, 0),
        L(19307, 0.5, 0.35, 0.02, 3.0, -8, fout=0.15),
    ])


def speedfeint():
    # it fakes the dive: a short reverse whoosh up and a zap of static
    return layer([
        L(802453, 0.09, 0.45, 0.0, 2.0, 0, fout=0.08),
        L(512471, 0.0, 0.2, 0.3, 7.0, -5, fout=0.05),
    ])


def speeddie():
    return layer([
        L(547194, 0.0, 0.43, 0.0, 2.0, -3),
        L(19307, 0.03, 0.9, 0.12, -5.0, -2, fout=0.4),
        L(881272, 0.0, 0.34, 0.2, 0.0, -6, fout=0.1),
    ])


# ======================= Sidekick Slippers =======================
def kickspawn():
    # its cape snaps out and it gives a little cheer
    return layer([
        L(391945, 0.07, 0.6, 0.0, 0.0, 0, fout=0.1),
        L(323703, 0.03, 0.43, 0.12, 2.0, -3, fout=0.08),
    ])


def kickhurt():
    return layer([
        L(547200, 0.02, 0.3, 0.0, 6.0, 0),
        L(494792, 0.11, 0.4, 0.0, 2.0, -6, fout=0.1),
    ])


def kickpatch():
    # a plaster peeled off its backing and slapped on, and a little sparkle
    return layer([
        L(536228, 0.03, 0.45, 0.0, 2.0, -2, fout=0.06),
        L(880770, 0.0, 0.55, 0.22, 0.0, -6, fout=0.2),
    ])


def kickdie():
    return layer([
        L(547194, 0.0, 0.43, 0.0, 6.0, -2),
        L(494795, 0.19, 0.8, 0.1, 0.0, -4, fout=0.25),
        L(879801, 0.0, 1.1, 0.3, 0.0, -9, fout=0.4),
    ])


# ======================= Outrunner Claws =======================
def runspawn():
    # the pack's chitter and a skitter of claws
    return layer([
        L(106126, 0.0, 0.53, 0.0, 0.0, 0, fout=0.08),
        L(175216, 0.08, 0.9, 0.05, 2.0, -6, fout=0.3),
    ])


def runhurt():
    return layer([L(483771, 0.1, 0.4, 0.0, 4.0, 0, fout=0.12)])


def rundie():
    return layer([
        L(559621, 0.04, 0.85, 0.0, 4.0, 0, fout=0.25),
        L(175216, 1.2, 0.5, 0.1, 0.0, -8, fout=0.2),
    ])


# ======================= Chitoeri Trooper =======================
def troopspawn():
    # an armoured step, its servos whirring, its blaster humming on
    return layer([
        L(421146, 0.07, 0.36, 0.0, -4.0, 0),
        L(875419, 0.0, 0.85, 0.08, 0.0, -5, fout=0.2),
        L(136542, 0.0, 0.5, 0.25, -6.0, -10, fout=0.2),
    ])


def troophurt():
    return layer([
        L(406559, 0.0, 0.3, 0.0, 2.0, -2, fout=0.12),
        L(547202, 0.0, 0.2, 0.01, -3.0, -2),
    ])


def troopcharge():
    # the blaster charging: a rising whine (the shot's tell)
    return layer([
        L(588242, 0.0, 1.08, 0.0, -2.0, 0, fin=0.05, fout=0.08),
        L(785400, 0.0, 0.8, 0.25, 0.0, -10, fin=0.2, fout=0.2),
    ])


def troopshot():
    # the energy bolt fired: a blaster shot and a crackle off the muzzle
    return layer([
        L(881256, 0.0, 0.29, 0.0, 0.0, 0, fout=0.08),
        L(136542, 0.0, 0.4, 0.02, 3.0, -8, fout=0.15),
    ])


def troopdie():
    return layer([
        L(547194, 0.0, 0.43, 0.0, -4.0, -3),
        L(881277, 0.0, 1.1, 0.1, 0.0, -2, fout=0.3),
        L(406560, 0.0, 0.28, 0.3, -2.0, -2, fout=0.12),
    ])


# ======================= Ebony Toe =======================
def ebonspawn():
    # a whisper and a cold shimmer as its mind reaches out
    return layer([
        L(554791, 0.1, 1.2, 0.0, -2.0, -3, fout=0.3),
        L(120673, 0.0, 1.4, 0.05, -3.0, -6, fout=0.3),
    ])


def ebonhurt():
    return layer([
        L(547207, 0.0, 0.27, 0.0, -3.0, 0),
        L(203373, 0.0, 0.3, 0.02, 5.0, -12, fout=0.12),
    ])


def ebonpull():
    # its mind takes hold of your peel: a rising, humming pull
    return layer([
        L(785400, 0.0, 0.8, 0.0, -5.0, -2, fin=0.1, fout=0.2),
        L(554791, 0.1, 1.0, 0.05, -5.0, -4, fout=0.3),
    ])


def ebondie():
    return layer([
        L(547207, 0.0, 0.27, 0.0, -5.0, -2),
        L(802450, 0.21, 1.2, 0.08, 0.0, -4, fout=0.4),
        L(120668, 0.05, 1.0, 0.2, -5.0, -8, fout=0.4),
    ])


# ======================= Obsidian Brute =======================
def brutespawn():
    # a heavy glass-and-stone foot coming down, its chain rattling
    return layer([
        L(513694, 0.09, 0.9, 0.0, -3.0, 0, fout=0.3),
        L(593458, 0.09, 0.8, 0.05, -2.0, -8, fout=0.3),
    ])


def brutehurt():
    return layer([
        L(418194, 0.0, 0.38, 0.0, -3.0, -2, fout=0.12),
        L(570534, 0.0, 0.17, 0.0, -2.0, -4),
    ])


def brutecrack():
    # its glass cracks; on the last plate (SHATTERED!) the same at full strength
    return layer([
        L(203372, 0.0, 0.41, 0.0, -2.0, 0, fout=0.15),
        L(418194, 0.0, 0.38, 0.0, -5.0, -4, fout=0.12),
    ])


def brutedie():
    return layer([
        L(345733, 0.18, 1.1, 0.0, 2.0, -6, fout=0.3),
        L(703248, 0.0, 1.4, 0.12, 0.0, -2, fout=0.4),
        L(203375, 0.0, 0.74, 0.18, -3.0, -5, fout=0.25),
    ])


# name -> (file, render, max seconds, 50 ms RMS peak dB, fade-out s[, limiter ceiling])
RECIPES = {
    'speedspawn': ('sfx_speedsterspawn', speedspawn, 1.1, TELL, 0.3, BRIGHT),
    'speedhurt': ('sfx_speedsterhurt', speedhurt, 0.4, LOW, 0.1),
    'speedfeint': ('sfx_speedsterfeint', speedfeint, 0.6, MOMENT, 0.15, BRIGHT),
    'speeddie': ('sfx_speedsterdie', speeddie, 1.1, REF, 0.35),
    'kickspawn': ('sfx_sidekickspawn', kickspawn, 0.8, TELL, 0.2),
    'kickhurt': ('sfx_sidekickhurt', kickhurt, 0.4, LOW, 0.1),
    'kickpatch': ('sfx_sidekickpatch', kickpatch, 0.8, MOMENT - 2, 0.2, BRIGHT),
    'kickdie': ('sfx_sidekickdie', kickdie, 1.4, REF, 0.4),
    'runspawn': ('sfx_outrunnerspawn', runspawn, 1.0, TELL + 2, 0.3, BRIGHT),
    'runhurt': ('sfx_outrunnerhurt', runhurt, 0.45, LOW - 4, 0.12),
    'rundie': ('sfx_outrunnerdie', rundie, 1.0, REF - 1, 0.3),
    'troopspawn': ('sfx_chitoerispawn', troopspawn, 1.0, TELL, 0.3),
    'troophurt': ('sfx_chitoerihurt', troophurt, 0.35, LOW, 0.1, BRIGHT),
    'troopcharge': ('sfx_chitoericharge', troopcharge, 1.1, HELD_TELL, 0.1),
    'troopshot': ('sfx_chitoerishot', troopshot, 0.45, MOMENT, 0.12, BRIGHT),
    'troopdie': ('sfx_chitoeridie', troopdie, 1.3, REF, 0.35),
    'ebonspawn': ('sfx_ebonytoespawn', ebonspawn, 1.3, HELD_TELL, 0.35),
    'ebonhurt': ('sfx_ebonytoehurt', ebonhurt, 0.35, LOW - 2, 0.1),
    'ebonpull': ('sfx_ebonytoepull', ebonpull, 1.0, HELD_MOMENT, 0.3),
    'ebondie': ('sfx_ebonytoedie', ebondie, 1.4, REF, 0.45),
    'brutespawn': ('sfx_obsidianspawn', brutespawn, 1.0, TELL + 1, 0.3, BRIGHT),
    'brutehurt': ('sfx_obsidianhurt', brutehurt, 0.4, LOW, 0.1, BRIGHT),
    'brutecrack': ('sfx_obsidiancrack', brutecrack, 0.5, MOMENT, 0.15, BRIGHT),
    'brutedie': ('sfx_obsidiandie', brutedie, 1.5, REF, 0.45),
}

if __name__ == '__main__':
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    rs.SRC = os.path.abspath(args.pop(0))
    rs.OUT = os.path.join(rs.ROOT, 'public', 'audio')
    if args and args[0] not in RECIPES:
        rs.OUT = os.path.abspath(args.pop(0))
    bad = [a for a in args if a not in RECIPES]
    if bad:
        sys.exit('unknown sound(s) %s; known: %s' % (' '.join(bad), ' '.join(RECIPES)))
    os.makedirs(rs.OUT, exist_ok=True)
    rs.TMP = tempfile.mkdtemp(prefix='act7feet-sfx-')
    try:
        for nm in args or list(RECIPES):
            key, fn, dur, level, fade = RECIPES[nm][:5]
            master(fn(), key, dur, level, fade, limit=RECIPES[nm][5] if len(RECIPES[nm]) > 5 else 0.84)
    finally:
        shutil.rmtree(rs.TMP, ignore_errors=True)
