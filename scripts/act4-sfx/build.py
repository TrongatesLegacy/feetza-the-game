#!/usr/bin/env python3
"""Act 4's new feet's sounds (Meat Mallet Boots, Oven Mitt Mitch, Stinky Cheese Clogs, Cobble Courier, Lamplighter
Lou), built from real recordings (Freesound, CC0 and CC-BY 4.0) with ffmpeg, with the helpers of
scripts/real-sfx/build.py (layers cut, pitched and placed, levelled to a 50 ms RMS peak, limited, saved as 44.1 kHz mono
96 kbps MP3).

  python3 -I scripts/act4-sfx/build.py SRC_DIR [OUT_DIR] [name ...]
  python3 -I scripts/act4-sfx/integrate.py SRC_DIR      (credits and TRIM entries)

SRC_DIR holds the Freesound HQ previews, fetched with

  node scripts/sfx-fetch/freesound.mjs get 766396 766393 784152 784153 784155 784157 540076 266890 547194 547202 \\
       547200 494789 494792 257946 257947 234124 320772 436791 649977 649978 649969 649971 670771 835123 804623 \\
       383624 815752 815753 815754 719053 438912 772165 500283 423809 423811 166142 532876 43745 322602 637099 \\
       826338 --out SRC_DIR

Levels as Act 8's new feet (scripts/act8-sfx/recipes_act8a.py): arrivals as tells (-11), hurt sounds low (-13.5: they
play on many smacks), deaths at the slap (-10.5), trait moments a little over (-10).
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
# (sounds that hold their level, a sizzle or a bell's ring, sound louder than their 50 ms peak says: these sit lower, to
# land near Act 8's arrivals and trait moments in loudness, -12 to -15 LUFS momentary)
HELD_TELL, HELD_MOMENT = -14.0, -15.0
# (a limiter ceiling for the bright ones, whose MP3 encoding otherwise overshoots -1 dBTP)
BRIGHT = 0.62


# ======================= Meat Mallet Boots =======================
def malletspawn():
    # a heavy boot coming down, its steel cap ringing, and the wet thwack of the mallet against it
    return layer([
        L(766396, 0.0, 0.6, 0.0, -2.0, 0),
        L(784152, 0.0, 0.9, 0.012, -3.0, 4, fout=0.3),
        L(540076, 0.04, 0.5, 0.02, -1.0, 3),
    ])


def mallethurt():
    return layer([
        L(266890, 0.0, 0.29, 0.0, -1.0, 0),
        L(784155, 0.0, 0.4, 0.0, 2.0, 9, fout=0.15),
        L(547202, 0.0, 0.25, 0.03, -3.0, -1),
    ])


def mallettender():
    # the last of its armour goes: a cracked clang and a wet thwack, then a high ring as the steel splits
    return layer([
        L(784157, 0.0, 0.75, 0.0, 0.0, 0, fout=0.25),
        L(540076, 0.04, 0.5, 0.0, 0.0, -1),
        L(784153, 0.0, 0.6, 0.1, 5.0, 4, fout=0.25),
    ])


def malletdie():
    return layer([
        L(547194, 0.0, 0.44, 0.0, -4.0, -2, keep=False),
        L(766393, 0.0, 0.6, 0.32, -3.0, 0),
        L(784153, 0.0, 0.7, 0.36, -4.0, 0, fout=0.25),
        L(784155, 0.0, 0.5, 0.62, -2.0, -6, fout=0.2),
    ])


# ======================= Oven Mitt Mitch =======================
def mittspawn():
    # a hot pan set down on the hob and a sizzle off it, the mitt's quilting rustling
    return layer([
        L(257947, 0.02, 0.5, 0.0, 0.0, -5),
        L(320772, 1.2, 1.0, 0.05, 0.0, 14, fin=0.05, fout=0.3),
        L(494789, 0.05, 0.6, 0.02, 0.0, 6),
    ])


def mitthurt():
    return layer([
        L(494792, 0.1, 0.4, 0.0, 0.0, 0),
        L(547200, 0.0, 0.33, 0.02, 2.0, -6),
        L(436791, 0.05, 0.35, 0.08, 0.0, -3, fout=0.12),
    ])


def mittscorch():
    # the stomped pizza singes: a fat sizzle off the pan, and its hiss
    return layer([
        L(234124, 0.1, 1.0, 0.0, 0.0, 0, fin=0.01, fout=0.35),
        L(436791, 0.0, 0.55, 0.0, -2.0, -2, fout=0.2),
    ])


def mittdie():
    return layer([
        L(547194, 0.0, 0.44, 0.0, 1.0, -3),
        L(257946, 0.42, 1.2, 0.12, 0.0, 2, fout=0.4),
        L(436791, 0.0, 0.6, 0.3, -3.0, -10, fout=0.25),
    ])


# ======================= Stinky Cheese Clogs =======================
def cheesespawn():
    # a wet, ripe squelch and a fly buzzing round it
    return layer([
        L(649977, 0.4, 0.8, 0.0, -2.0, 0, fout=0.2),
        L(670771, 0.0, 0.9, 0.1, 0.0, 4, fin=0.06, fout=0.2),
    ])


def cheesehurt():
    return layer([L(649978, 0.1, 0.45, 0.0, 1.0, 0, fout=0.1)])


def cheesestink():
    # its cloud fills over the pizza: a long squelch, and somebody's disgusted "eww"
    return layer([
        L(649969, 0.5, 1.0, 0.0, -1.0, 0, fout=0.3),
        L(804623, 0.0, 0.69, 0.25, 0.0, -21, fout=0.15),
    ])


def cheesedie():
    return layer([
        L(649971, 0.1, 1.0, 0.0, -3.0, 0, fout=0.3),
        L(835123, 0.9, 1.2, 0.2, 0.0, 2, fin=0.05, fout=0.4),
    ])


# ======================= Cobble Courier =======================
def courierspawn():
    # his bell, and quick running steps on stone
    return layer([
        L(383624, 0.0, 1.0, 0.0, 0.0, -6, fout=0.4),
        L(815753, 0.0, 0.2, 0.06, 0.0, 0),
        L(815752, 0.0, 0.2, 0.21, 0.0, 2),
        L(815754, 0.0, 0.2, 0.35, 0.0, 1),
        L(815753, 0.0, 0.2, 0.49, 1.0, -1),
    ])


def courierhurt():
    return layer([
        L(719053, 0.0, 0.27, 0.0, 1.0, 0),
        L(772165, 0.0, 0.35, 0.03, 0.0, 4),
    ])


def courierdie():
    # an "oof", his parcel tumbling to the cobbles, and a last sad ding of the bell
    return layer([
        L(438912, 0.0, 0.46, 0.0, -2.0, 0),
        L(500283, 0.0, 0.9, 0.18, 0.0, -2, fout=0.3),
        L(383624, 0.0, 0.5, 0.42, -5.0, -16, fout=0.3),
    ])


# ======================= Lamplighter Lou =======================
def lampspawn():
    # a match struck, the lantern's handle rattling, and an old man's chuckle
    return layer([
        L(423809, 0.1, 0.8, 0.0, 0.0, 0, fout=0.2),
        L(532876, 0.05, 0.4, 0.32, 3.0, -16, fout=0.15),
        L(166142, 0.15, 0.6, 0.48, 0.0, 10, fout=0.15),
    ])


def lamphurt():
    return layer([
        L(532876, 0.05, 0.35, 0.0, 2.0, -12, fout=0.12),
        L(547200, 0.0, 0.33, 0.02, -3.0, -2),
    ])


def lamplight():
    # he lights a lamp: a match flares and the gas catches with a soft whoomph
    return layer([
        L(423811, 0.0, 0.6, 0.0, 0.0, 6, fout=0.2),
        L(43745, 0.2, 0.7, 0.22, -2.0, 0, fout=0.3),
    ])


def lampdie():
    # the lantern's glass breaks, it drops on the boards, and its flame goes out
    return layer([
        L(547194, 0.0, 0.44, 0.0, -5.0, -6, keep=False),
        L(322602, 0.03, 1.1, 0.22, 0.0, 6, fout=0.3),
        L(637099, 0.12, 1.1, 0.2, 0.0, 10, fout=0.3),
        L(826338, 1.2, 0.6, 0.75, 0.0, -14, fout=0.25),
    ])


# name -> (file, render, max seconds, 50 ms RMS peak dB, fade-out s[, limiter ceiling: lower for a bright transient
# that MP3 encoding pushes past the usual one])
RECIPES = {
    'malletspawn': ('sfx_meatmalletspawn', malletspawn, 1.0, TELL + 1.5, 0.25),
    'mallethurt': ('sfx_meatmallethurt', mallethurt, 0.45, LOW - 1.5, 0.1, BRIGHT),
    'mallettender': ('sfx_meatmallettender', mallettender, 0.9, MOMENT, 0.25, BRIGHT),
    'malletdie': ('sfx_meatmalletdie', malletdie, 1.3, REF, 0.35),
    'mittspawn': ('sfx_ovenmittspawn', mittspawn, 1.2, HELD_TELL, 0.3, BRIGHT),
    'mitthurt': ('sfx_ovenmitthurt', mitthurt, 0.45, LOW, 0.1),
    'mittscorch': ('sfx_ovenmittscorch', mittscorch, 1.0, HELD_MOMENT, 0.3, BRIGHT),
    'mittdie': ('sfx_ovenmittdie', mittdie, 1.4, REF, 0.4),
    'cheesespawn': ('sfx_cheeseclogspawn', cheesespawn, 1.1, HELD_TELL, 0.25, BRIGHT),
    'cheesehurt': ('sfx_cheesecloghurt', cheesehurt, 0.5, LOW, 0.1),
    'cheesestink': ('sfx_cheeseclogstink', cheesestink, 1.1, MOMENT, 0.3),
    'cheesedie': ('sfx_cheeseclogdie', cheesedie, 1.4, REF, 0.4, BRIGHT),
    'courierspawn': ('sfx_courierspawn', courierspawn, 1.0, HELD_TELL, 0.3),
    'courierhurt': ('sfx_courierhurt', courierhurt, 0.35, LOW, 0.08),
    'courierdie': ('sfx_courierdie', courierdie, 1.0, REF, 0.3),
    'lampspawn': ('sfx_lamplighterspawn', lampspawn, 1.2, TELL, 0.3),
    'lamphurt': ('sfx_lamplighterhurt', lamphurt, 0.4, LOW, 0.1),
    'lamplight': ('sfx_lamplighterlight', lamplight, 1.0, MOMENT, 0.3, 0.7),
    'lampdie': ('sfx_lamplighterdie', lampdie, 1.4, REF, 0.35),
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
    rs.TMP = tempfile.mkdtemp(prefix='act4-sfx-')
    try:
        for nm in args or list(RECIPES):
            key, fn, dur, level, fade = RECIPES[nm][:5]
            master(fn(), key, dur, level, fade, limit=RECIPES[nm][5] if len(RECIPES[nm]) > 5 else 0.84)
    finally:
        shutil.rmtree(rs.TMP, ignore_errors=True)
