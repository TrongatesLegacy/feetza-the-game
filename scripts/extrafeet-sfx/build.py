#!/usr/bin/env python3
"""The themed feet's last batch's sounds (Raptor Claws, Seagull Feet, Penguin Paddlers, Petrified Feet, Shade
Slippers), built from real recordings (Freesound, CC0 and CC-BY 4.0) with ffmpeg, with the helpers of
scripts/real-sfx/build.py (layers cut, pitched and placed, levelled to a 50 ms RMS peak, limited, saved as 44.1 kHz mono
96 kbps MP3).

  python3 -I scripts/extrafeet-sfx/build.py SRC_DIR [OUT_DIR] [name ...]
  python3 -I scripts/extrafeet-sfx/integrate.py SRC_DIR      (credits and TRIM entries)

SRC_DIR holds the Freesound HQ previews, fetched with

  node scripts/sfx-fetch/freesound.mjs get 642548 844109 175216 316409 643928 468836 330966 263786 405552 75195 \\
       864291 212786 459156 488508 510940 510939 384424 513694 667284 570534 743243 667283 843546 547207 391919 \\
       729214 856169 832743 561544 181889 329519 510731 --out SRC_DIR

Levels as Act 7's and Act 4's new feet: arrivals as tells (-11), hurt sounds low (-13.5; a swarm's a little lower: three
of them take smacks), deaths at the slap (-10.5; a swarm's a little lower), trait moments a little over (-10; a gull's
flap and a penguin's trip lower, as they come often); sounds that hold their level (the shade's whispering arrival and
its fade) sit lower (-14, -15), as their loudness runs past their 50 ms peak.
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


# ======================= Raptor Claws =======================
def raptorspawn():
    # the pack's shriek and a clatter of claws on the floor as they run in
    return layer([
        L(642548, 0.25, 0.85, 0.0, 2.0, 0, fout=0.2),
        L(844109, 0.5, 0.25, 0.02, 3.0, -6),
        L(844109, 1.6, 0.25, 0.2, 5.0, -8),
        L(175216, 0.1, 0.6, 0.05, 4.0, -10, fout=0.2),
    ])


def raptorhurt():
    return layer([L(316409, 0.0, 0.45, 0.0, 4.0, 0, fout=0.12)])


def raptordie():
    return layer([
        L(643928, 0.0, 0.85, 0.0, 2.0, 0, fout=0.3),
        L(844109, 2.4, 0.3, 0.45, 0.0, -8, fout=0.1),
    ])


# ======================= Seagull Feet =======================
def gullspawn():
    # the flock wheeling in, squabbling, and a beat of wings
    return layer([
        L(468836, 0.8, 0.8, 0.0, 0.0, 0, fin=0.03, fout=0.25),
        L(330966, 0.3, 0.65, 0.05, 0.0, -6, fout=0.15),
    ])


def gullhurt():
    return layer([L(263786, 0.0, 0.25, 0.0, 2.0, 0, fout=0.06)])


def gullflap():
    # it flaps straight back after a smack (its flutter)
    return layer([
        L(405552, 0.05, 0.6, 0.0, 0.0, 0, fout=0.12),
        L(330966, 0.3, 0.5, 0.08, 2.0, -6, fout=0.12),
    ])


def gulldie():
    return layer([
        L(75195, 0.15, 0.55, 0.0, 0.0, 0, fout=0.15),
        L(405552, 0.05, 0.6, 0.1, -3.0, -6, fout=0.2),
    ])


# ======================= Penguin Paddlers =======================
def penguinspawn():
    # the flock honking as it waddles in
    return layer([
        L(864291, 0.1, 1.2, 0.0, 3.0, 0, fout=0.25),
        L(212786, 0.1, 0.9, 0.05, 0.0, -6, fout=0.2),
    ])


def penguinhurt():
    return layer([L(459156, 0.0, 0.22, 0.0, 0.0, 0, fout=0.05)])


def penguintrip():
    # it trips: a skid on the ice and an alarmed honk
    return layer([
        L(488508, 0.0, 0.6, 0.0, 0.0, -2, fout=0.15),
        L(510940, 0.0, 0.42, 0.18, 4.0, 0, fout=0.12),
    ])


def penguindie():
    return layer([
        L(510939, 0.05, 0.55, 0.0, 3.0, 0, fout=0.2),
        L(384424, 0.0, 0.4, 0.35, 0.0, -4, fout=0.15),
    ])


# ======================= Petrified Feet =======================
def petrifiedspawn():
    # a heavy marble foot set down, grinding stone on stone
    return layer([
        L(513694, 0.09, 0.8, 0.0, -3.0, 0, fout=0.3),
        L(667284, 0.0, 0.7, 0.12, -4.0, 0, fout=0.2, fx='lowpass=f=5000'),
    ])


def petrifiedhurt():
    return layer([
        L(570534, 0.0, 0.4, 0.0, -2.0, 0, fout=0.12),
        L(743243, 0.05, 0.4, 0.0, -3.0, -6, fout=0.1),
    ])


def petrifiedslip():
    # the smack skids off the polish: a clack and a scrape of stone
    return layer([
        L(843546, 0.0, 0.15, 0.0, 2.0, 0),
        L(667283, 0.05, 0.35, 0.03, 4.0, -4, fout=0.2, fx='lowpass=f=6000'),
    ])


def petrifieddie():
    return layer([
        L(547207, 0.0, 0.22, 0.0, -5.0, -4),
        L(513694, 0.09, 0.8, 0.05, -5.0, -4, fout=0.3),
        L(391919, 0.0, 1.2, 0.1, -2.0, 0, fout=0.3),
        L(729214, 0.0, 1.0, 0.25, -3.0, -5, fout=0.3),
    ])


# ======================= Shade Slippers =======================
def shadespawn():
    # a cold breeze and a whisper as it drifts up out of the dark
    return layer([
        L(856169, 0.5, 1.3, 0.0, -2.0, 0, fin=0.08, fout=0.35),
        L(832743, 0.0, 0.75, 0.2, -2.0, -6, fout=0.25),
    ])


def shadehurt():
    return layer([
        L(561544, 0.0, 0.35, 0.0, -3.0, 0, fout=0.1),
        L(832743, 0.0, 0.4, 0.0, 0.0, -8, fout=0.15),
    ])


def shadefade():
    # it fades out: a breath drawn in, backwards
    return layer([L(181889, 1.1, 0.95, 0.0, 0.0, 0, fin=0.05, fout=0.2)])


def shadedie():
    return layer([
        L(329519, 0.0, 1.3, 0.0, 0.0, 0, fout=0.45),
        L(510731, 0.25, 0.9, 0.45, 0.0, -6, fout=0.3),
    ])


# name -> (file, render, max seconds, 50 ms RMS peak dB, fade-out s[, limiter ceiling])
RECIPES = {
    'raptorspawn': ('sfx_raptorspawn', raptorspawn, 1.0, TELL, 0.25, BRIGHT),
    'raptorhurt': ('sfx_raptorhurt', raptorhurt, 0.45, LOW - 5, 0.12),
    'raptordie': ('sfx_raptordie', raptordie, 1.0, REF - 1, 0.3),
    'gullspawn': ('sfx_gullspawn', gullspawn, 0.9, TELL, 0.25),
    'gullhurt': ('sfx_gullhurt', gullhurt, 0.3, LOW + 0.5, 0.06),
    'gullflap': ('sfx_gullflap', gullflap, 0.6, MOMENT - 3, 0.12),
    'gulldie': ('sfx_gulldie', gulldie, 0.8, REF - 1, 0.2),
    'penguinspawn': ('sfx_penguinspawn', penguinspawn, 1.3, TELL + 2, 0.3, BRIGHT),
    'penguinhurt': ('sfx_penguinhurt', penguinhurt, 0.25, LOW, 0.05),
    'penguintrip': ('sfx_penguintrip', penguintrip, 0.65, MOMENT - 2, 0.15),
    'penguindie': ('sfx_penguindie', penguindie, 0.8, REF - 1, 0.2),
    'petrifiedspawn': ('sfx_petrifiedspawn', petrifiedspawn, 0.9, TELL + 2, 0.3, BRIGHT),
    'petrifiedhurt': ('sfx_petrifiedhurt', petrifiedhurt, 0.4, LOW, 0.1),
    'petrifiedslip': ('sfx_petrifiedslip', petrifiedslip, 0.5, MOMENT - 3, 0.25, BRIGHT),
    'petrifieddie': ('sfx_petrifieddie', petrifieddie, 1.3, REF, 0.4, BRIGHT),
    'shadespawn': ('sfx_shadespawn', shadespawn, 1.5, HELD_TELL, 0.4),
    'shadehurt': ('sfx_shadehurt', shadehurt, 0.4, LOW - 2, 0.12),
    'shadefade': ('sfx_shadefade', shadefade, 0.95, HELD_MOMENT, 0.2),
    'shadedie': ('sfx_shadedie', shadedie, 1.4, REF - 2, 0.45),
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
    rs.TMP = tempfile.mkdtemp(prefix='extrafeet-sfx-')
    try:
        for nm in args or list(RECIPES):
            key, fn, dur, level, fade = RECIPES[nm][:5]
            master(fn(), key, dur, level, fade, limit=RECIPES[nm][5] if len(RECIPES[nm]) > 5 else 0.84)
    finally:
        shutil.rmtree(rs.TMP, ignore_errors=True)
