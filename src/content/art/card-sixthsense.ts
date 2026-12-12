// Sixth Sense's card (Legendary: full art, layered, tilting). The concept gate's pick (run 8, "the cat's eye"): the
// eye of a tabby in a rainy alley at night fills the card. Its iris is amber going to green round a pupil wide in the
// dark; its fur is wet with the rain. We never see the alley itself: it is the reflection curving over the eye's
// glossy dome, a mirror bending the world: wet brick walls running away to a street lamp, a pink and a teal neon sign
// (their words back to front), the rain, and four feet coming down the alley towards it. One after another a foot
// tenses to stomp: in the reflection it flares red (it's marked: it will take more damage), and the pupil snaps to a
// slit on it; it stomps into a puddle, the red fades, the pupil opens again.
//
// Far to near: the iris and the eye's white (1), the pupil, the reflection over it and the feet in it (live: they
// change), the lids and the fur round the eye, drawn last so their lashes and wet fur lie over the eye. Reduced motion:
// the still (a foot flaring red in the reflection, the pupil a slit on it).
//
// One loop, 6 s: four feet, each tensing in turn (1.5 s apart): flare, slit, stomp, splash, open.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { loopRate } from '../../art/scene/cardLive';
import { SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { STANCES, type Stance } from '../../art/style/figure';
import { vnoise } from '../../art/style/kit';
import { lay, noiseMask } from '../../art/scene/paint';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('sixthsense');

const W = 560;
const H = 600;
const LOOP = 6;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const RED = '#ff2a3a';
/** Texels a unit the reflected feet are painted at (they're drawn at about their own size or smaller, squeezed by the
 *  dome: a texel a unit is all a card at full size shows). */
const RES = 1;

// ——— the eye ———

/** The eye: its middle, its half width, how far its lids open above and below the middle. */
const EYE = { x: 280, y: 188, ax: 238, up: 150, down: 124 };
/** The iris's middle and radius (it fills the opening: the lids cut it), the pupil's half height. */
const IRIS = { x: 284, y: 192, r: 168 };
const PH = 142;
/** The opening's lids at x: the upper and the lower (an almond, its inner corner at the left a little lower). */
function lids(x: number): [number, number] {
  const u = (x - EYE.x) / EYE.ax;
  if (Math.abs(u) >= 1) return [EYE.y, EYE.y];
  const k = 1 - u * u;
  const tilt = -u * 10;
  return [EYE.y - EYE.up * Math.pow(k, 0.62) * (1 - 0.08 * u) + tilt, EYE.y + EYE.down * Math.pow(k, 0.8) + tilt * 0.5];
}
const openings = C.map<number, Path2D>();
/** Whether (x, y) is inside the opening (grown by `grow`). */
function inEye(x: number, y: number, grow: number): boolean {
  if (Math.abs(x - EYE.x) > EYE.ax + grow) return false;
  const [u, d] = lids(Math.max(EYE.x - EYE.ax + 0.01, Math.min(EYE.x + EYE.ax - 0.01, x)));
  return y > u - grow && y < d + grow;
}
function openingPath(grow = 0): Path2D {
  const got = openings.get(grow);
  if (got) return got;
  const p = new Path2D();
  for (let x = EYE.x - EYE.ax - grow; x <= EYE.x + EYE.ax + grow; x += 4) p.lineTo(x, lids(x)[0] - grow);
  for (let x = EYE.x + EYE.ax + grow; x >= EYE.x - EYE.ax - grow; x -= 4) p.lineTo(x, lids(x)[1] + grow);
  p.closePath();
  openings.set(grow, p);
  return p;
}

// ——— the timeline: each foot's turn ———

const TURN = 1.5;
/** How tense foot i is at t (0 … 1: it rises, flares red), whether it is stomping, the pupil's narrowing. */
function tension(i: number, t: number): { tense: number; stomp: number; red: number } {
  const t0 = i * TURN + 0.2;
  const u = ((((t - t0) % LOOP) + LOOP) % LOOP);
  const tense = u < 0.55 ? sstep(0, 0.45, u) : u < 0.75 ? 1 : 1 - sstep(0.75, 0.85, u);
  const stomp = u > 0.72 && u < 1.2 ? Math.sin(sat((u - 0.72) / 0.48) * Math.PI) : 0;
  const red = u < 0.25 ? sstep(0.05, 0.25, u) : u < 1.1 ? 1 : 1 - sstep(1.1, 1.45, u);
  return { tense, stomp, red };
}
/** The pupil's half width at t: wide in the dark, snapping to a slit as a foot tenses, opening again. */
function pupilW(t: number): number {
  let narrow = 0;
  for (let i = 0; i < 4; i++) {
    const u = ((((t - (i * TURN + 0.2)) % LOOP) + LOOP) % LOOP);
    // (snaps shut in a tenth of a second, eases open over most of a second)
    const k = u < 0.1 ? u / 0.1 : u < 0.6 ? 1 : 1 - sstep(0.6, 1.4, u);
    narrow = Math.max(narrow, k);
  }
  const breathe = Math.sin(t * w(1.05)) * 3;
  return 64 - narrow * 52 + breathe * (1 - narrow);
}

// ——— painted once: the iris ———

/** The iris and the corners' white, pixel by pixel: amber round the pupil going to green, fibres radiating, crypts, a
 *  dark ring at its edge; a little moist pink at the inner corner; the dome's shading. */
function iris(ctx: Ctx): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const bx = EYE.x - EYE.ax;
  const by = EYE.y - EYE.up - 4;
  const bw = EYE.ax * 2;
  const bh = EYE.up + EYE.down + 14;
  const Wp = Math.round(bw * k);
  const Hp = Math.round(bh * k);
  const [c, x] = makeCanvas(Wp, Hp);
  const img = x.createImageData(Wp, Hp);
  const d = img.data;
  for (let j = 0; j < Hp; j++) {
    const py = by + (j + 0.5) / k;
    for (let i = 0; i < Wp; i++) {
      const px = bx + (i + 0.5) / k;
      const [lu, ld] = lids(px);
      if (py < lu - 2 || py > ld + 2) continue;
      const dx = px - IRIS.x;
      const dy = py - IRIS.y;
      const r = Math.hypot(dx, dy) / IRIS.r;
      const th = Math.atan2(dy, dx);
      let col: [number, number, number];
      if (r < 1) {
        // fibres: streaks along the radius, wavy; crypts: dark pits; colour: amber inside, green-gold outside
        // (fibres: fine, wavy, crossing each other; crypts: dark pits between them; mottling)
        const wav = Math.sin(r * 22 + th * 3) * 0.35;
        const fib = vnoise(th * 90 + wav, r * 28, 4) * 0.35 + vnoise(th * 55 - wav, r * 18, 7) * 0.25 + vnoise(dx / 5, dy / 5, 9) * 0.4;
        const crypt = Math.pow(vnoise(dx / 9, dy / 9, 11), 4) * 1.3 + Math.pow(vnoise(th * 20, r * 14, 13), 6) * 0.8;
        const ring = sat((r - 0.86) / 0.14);
        const inner = sat(1 - r / 0.45);
        const blot = vnoise(dx / 16, dy / 16, 21);
        const base: [number, number, number] = [
          (160 + inner * 45 - r * 55) * (0.8 + blot * 0.35),
          (140 + inner * 30 + r * 16) * (0.9 + blot * 0.2),
          30 + r * 26,
        ];
        const lit = 0.72 + fib * 0.32 - crypt * 0.5;
        col = [base[0] * lit, base[1] * lit, base[2] * lit];
        // (the dark limbal ring, and a collarette: a paler ring round the pupil's edge)
        col = col.map((v) => v * (1 - ring * 0.75)) as [number, number, number];
        const coll = Math.exp(-(((r - 0.3) / 0.03) ** 2)) * 0.18;
        col = col.map((v, q) => v + coll * [255, 220, 140][q]) as [number, number, number];
      } else {
        // the white at the corners, in shadow, moist pink at the inner corner
        const pink = sat((EYE.x - 150 - px) / 80);
        col = [150 + pink * 60, 140 - pink * 20, 140 - pink * 10];
        col = col.map((v) => v * 0.55) as [number, number, number];
      }
      // the dome: darker towards its edges, the upper lid's shadow over its top
      const edge = Math.hypot(dx / EYE.ax, dy / (EYE.up + 10));
      const shade = (1 - 0.45 * Math.pow(sat(edge), 2.5)) * (0.45 + 0.55 * sat((py - lu) / 55));
      const p = (j * Wp + i) * 4;
      d[p] = col[0] * shade;
      d[p + 1] = col[1] * shade;
      d[p + 2] = col[2] * shade;
      d[p + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  ctx.drawImage(c, bx, by, bw, bh);
}

// ——— the reflection: the alley, bent round the eye's dome ———

/** The alley as a flat picture (A_W × A_H), seen from where the cat sits: brick walls running away to a lamp, neon
 *  signs on them, wet cobbles shining with them. Mirror-reversed (it is a reflection). */
const A_W = 520;
const A_H = 340;
const AVP = { x: 270, y: 150 };
function alley(x: Ctx, r: () => number): void {
  // the night sky between the roofs, a little city glow
  const sg = x.createLinearGradient(0, 0, 0, AVP.y);
  sg.addColorStop(0, '#05060e');
  sg.addColorStop(1, '#1a1830');
  x.fillStyle = sg;
  x.fillRect(0, 0, A_W, A_H);
  // the walls: left and right, bricks in perspective, wet
  const wall = (side: -1 | 1) => {
    const x0 = side < 0 ? 0 : A_W;
    x.fillStyle = '#1a1418';
    x.beginPath();
    x.moveTo(x0, -10);
    x.lineTo(AVP.x + side * 40, AVP.y - 60);
    x.lineTo(AVP.x + side * 40, AVP.y + 18);
    x.lineTo(x0, A_H);
    x.closePath();
    x.fill();
    // brick courses: lines converging on the vanishing point
    x.strokeStyle = rgba('#3a2a2a', 0.7);
    x.lineWidth = 0.8;
    for (let k = -12; k <= 22; k++) {
      x.beginPath();
      x.moveTo(x0, A_H * 0.5 + k * 14 - 30);
      x.lineTo(AVP.x + side * 40, AVP.y - 20 + k * 2.2);
      x.stroke();
    }
  };
  wall(-1);
  wall(1);
  // the neon's light washing the walls, the lamp's down the far end, a lit window or two
  x.save();
  x.globalCompositeOperation = 'lighter';
  glowAt(x, 92, 100, 140, '#ff4aa8', 0.22, 1.3);
  glowAt(x, 430, 110, 140, '#3ae8e0', 0.2, 1.3);
  glowAt(x, AVP.x - 10, AVP.y - 20, 120, '#ffe0a8', 0.18, 1);
  for (const [wx, wy, ww, wh, col] of [
    [40, 30, 34, 26, '#ffd890'],
    [470, 40, 30, 24, '#ffd890'],
    [200, 96, 12, 10, '#ffe8b0'],
  ] as [number, number, number, number, string][]) {
    x.fillStyle = rgba(col, 0.55);
    x.fillRect(wx, wy, ww, wh);
    x.fillStyle = rgba('#1a1418', 0.8);
    x.fillRect(wx + ww / 2 - 0.6, wy, 1.2, wh);
  }
  x.restore();
  // straight things the mirror bends: the walls' lit edges and kerbs running to the far end, wires sagging across
  // overhead, a drainpipe, the gutter down the middle
  x.save();
  x.lineCap = 'round';
  for (const [x0, y0, col, lw] of [
    [0, 18, '#ff7ac0', 2.4],
    [A_W, 30, '#6af0e8', 2.4],
    [0, A_H - 40, '#ffb0d8', 1.6],
    [A_W, A_H - 36, '#a8fff8', 1.6],
  ] as [number, number, string, number][]) {
    x.strokeStyle = rgba(col, 0.75);
    x.lineWidth = lw;
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(AVP.x + (x0 > AVP.x ? 40 : -40), AVP.y + (y0 > AVP.y ? 18 : -60));
    x.stroke();
  }
  for (const [ya, yb, sag] of [
    [40, 70, 30],
    [64, 52, 22],
  ] as [number, number, number][]) {
    x.strokeStyle = rgba('#c8c0d8', 0.55);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(0, ya);
    x.quadraticCurveTo(A_W / 2, (ya + yb) / 2 + sag, A_W, yb);
    x.stroke();
  }
  x.strokeStyle = rgba('#8a8aa0', 0.7);
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(470, 0);
  x.lineTo(470, A_H - 30);
  x.stroke();
  x.strokeStyle = rgba('#e8e0ff', 0.5);
  x.lineWidth = 1.2;
  x.beginPath();
  x.moveTo(AVP.x, AVP.y + 18);
  x.lineTo(AVP.x - 30, A_H);
  x.stroke();
  // cobble rows across the street, each a faint lit line
  for (let k = 1; k < 9; k++) {
    const yy = AVP.y + 18 + (A_H - AVP.y - 18) * (k / 9) ** 1.6;
    const half = 40 + ((yy - AVP.y) / (A_H - AVP.y)) * 300;
    x.strokeStyle = rgba('#b8b0d0', 0.18);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(AVP.x - half, yy);
    x.lineTo(AVP.x + half, yy);
    x.stroke();
  }
  x.restore();
  // the street lamp at the far end, its glow; rain falling through its light
  glowAt(x, AVP.x - 10, AVP.y - 40, 80, '#ffe0a8', 0.4, 1);
  glowAt(x, AVP.x - 10, AVP.y - 40, 10, '#fffbe8', 0.7, 1);
  // neon signs (back to front: it's a reflection): pink on the left wall, teal on the right
  const neon = (cx: number, cy: number, sk: number, text: string, col: string) => {
    x.save();
    x.translate(cx, cy);
    x.transform(1, sk, 0, 1, 0, 0);
    x.scale(-1, 1);
    glowAt(x, 0, 0, 70, col, 0.5, 0.5);
    x.font = 'bold 22px Georgia, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.strokeStyle = rgba(col, 0.6);
    x.lineWidth = 6;
    x.strokeText(text, 0, 0);
    x.fillStyle = mix(col, '#ffffff', 0.65);
    x.fillText(text, 0, 0);
    x.restore();
  };
  neon(92, 92, 0.22, 'PIZZA', '#ff4aa8');
  neon(430, 110, -0.2, 'OPEN', '#3ae8e0');
  // the cobbles: wet, the lamp and the signs smeared down them in long reflections
  const gg = x.createLinearGradient(0, AVP.y, 0, A_H);
  gg.addColorStop(0, '#141420');
  gg.addColorStop(1, '#08080e');
  x.fillStyle = gg;
  x.beginPath();
  x.moveTo(AVP.x - 40, AVP.y + 18);
  x.lineTo(AVP.x + 40, AVP.y + 18);
  x.lineTo(A_W + 60, A_H);
  x.lineTo(-60, A_H);
  x.closePath();
  x.fill();
  x.save();
  x.globalCompositeOperation = 'lighter';
  for (const [sx, col, a] of [
    [AVP.x - 10, '#ffe0a8', 0.5],
    [100, '#ff4aa8', 0.45],
    [420, '#3ae8e0', 0.45],
  ] as [number, string, number][]) {
    const rg = x.createLinearGradient(0, AVP.y + 18, 0, A_H);
    rg.addColorStop(0, rgba(col, a));
    rg.addColorStop(1, rgba(col, 0));
    x.fillStyle = rg;
    x.beginPath();
    x.moveTo(sx - 6, AVP.y + 18);
    x.lineTo(sx + 6, AVP.y + 18);
    x.lineTo(sx + (sx - AVP.x) * 0.8 + 30, A_H);
    x.lineTo(sx + (sx - AVP.x) * 0.8 - 30, A_H);
    x.closePath();
    x.fill();
  }
  // cobbles' glints and puddles
  for (let i = 0; i < 120; i++) {
    const z = r();
    const yy = AVP.y + 20 + z * z * (A_H - AVP.y - 20);
    const xx = AVP.x + (r() - 0.5) * (40 + z * z * 700);
    x.fillStyle = rgba(['#ff4aa8', '#3ae8e0', '#ffe0a8'][i % 3], 0.18 + r() * 0.2);
    x.fillRect(xx, yy, 2 + z * 6, 1);
  }
  x.restore();
}

/** The fisheye of the eye's dome: alley point (ax, ay) → card point. Its edges squeezed, its middle swollen. */
const KF = 1.25;
function toEye(ax: number, ay: number): [number, number, number] {
  const u = (ax - A_W / 2) / (A_W / 2);
  const v = (ay - A_H / 2) / (A_H / 2);
  const r = Math.hypot(u, v);
  const s = r < 1e-4 ? KF / Math.tanh(KF) : Math.tanh(KF * r) / Math.tanh(KF) / r;
  // (how much it's magnified there, along the radius: for things drawn at the point)
  const mag = r < 1e-4 ? KF / Math.tanh(KF) : (KF * (1 - Math.tanh(KF * r) ** 2)) / Math.tanh(KF);
  return [IRIS.x + u * s * (EYE.ax + 8), IRIS.y + v * s * (EYE.up + 12), mag];
}
/** The dome's bend at alley point (ax, ay), as an affine: the way out from the middle, and the magnification along it
 *  and across it (a foot drawn there is squeezed along the radius as the mirror squeezes it). */
function bendAt(ax: number, ay: number): { ang: number; rad: number; tan: number } {
  const u = (ax - A_W / 2) / (A_W / 2);
  const v = (ay - A_H / 2) / (A_H / 2);
  const r = Math.hypot(u, v);
  const tan = r < 1e-4 ? KF / Math.tanh(KF) : Math.tanh(KF * r) / Math.tanh(KF) / r;
  const rad = r < 1e-4 ? tan : (KF * (1 - Math.tanh(KF * r) ** 2)) / Math.tanh(KF);
  return { ang: Math.atan2(v * (EYE.up + 12), u * (EYE.ax + 8)), rad, tan };
}
function fromEye(x: number, y: number): [number, number] {
  const su = (x - IRIS.x) / (EYE.ax + 8);
  const sv = (y - IRIS.y) / (EYE.up + 12);
  const s = Math.hypot(su, sv);
  const r = s < 1e-4 ? 0 : Math.atanh(Math.min(0.999, s * Math.tanh(KF))) / KF;
  const k = s < 1e-4 ? Math.tanh(KF) / KF : r / s;
  return [A_W / 2 + su * k * (A_W / 2), A_H / 2 + sv * k * (A_H / 2)];
}

/** The alley bent round the dome (painted once): what the eye's gloss shows over everything in it. */
function reflection(ctx: Ctx): void {
  const [, ax] = makeCanvas(A_W, A_H);
  alley(ax, rng(17));
  const src = ax.getImageData(0, 0, A_W, A_H).data;
  const m = ctx.getTransform();
  const k = Math.min(2, Math.hypot(m.a, m.b) || 1);
  const bx = EYE.x - EYE.ax;
  const by = EYE.y - EYE.up - 4;
  const bw = EYE.ax * 2;
  const bh = EYE.up + EYE.down + 14;
  const Wp = Math.round(bw * k);
  const Hp = Math.round(bh * k);
  const [c, x] = makeCanvas(Wp, Hp);
  const img = x.createImageData(Wp, Hp);
  const d = img.data;
  for (let j = 0; j < Hp; j++) {
    const py = by + (j + 0.5) / k;
    for (let i = 0; i < Wp; i++) {
      const px = bx + (i + 0.5) / k;
      const [lu, ld] = lids(px);
      if (py < lu - 2 || py > ld + 2) continue;
      const [sx, sy] = fromEye(px, py);
      const qx = Math.max(0, Math.min(A_W - 1, Math.round(sx)));
      const qy = Math.max(0, Math.min(A_H - 1, Math.round(sy)));
      const q = (qy * A_W + qx) * 4;
      // (stronger towards the dome's edge, as a glossy dome is)
      const edge = Math.hypot((px - IRIS.x) / EYE.ax, (py - IRIS.y) / EYE.up);
      const f = 1.05 + 0.5 * sat(edge);
      // (as light over the eye: its brightness is its strength, so it lays on like a screen in any stack)
      const R = src[q] * f;
      const G = src[q + 1] * f;
      const B = src[q + 2] * f;
      const a = Math.max(R, G, B, 1) / 255;
      const p = (j * Wp + i) * 4;
      d[p] = R / a;
      d[p + 1] = G / a;
      d[p + 2] = B / a;
      d[p + 3] = a * 255;
    }
  }
  x.putImageData(img, 0, 0);
  ctx.drawImage(c, bx, by, bw, bh);
}

// ——— the feet in the reflection ———

/** Where each foot is in the alley (its sole on the cobbles: alley units) and how big it is there. */
const FEET = [
  { id: 'bob', ax: 186, ay: 240, w: 52 },
  { id: 'tina', ax: 330, ay: 224, w: 44 },
  { id: 'patty', ax: 262, ay: 200, w: 34 },
  { id: 'garlicgary', ax: 370, ay: 276, w: 60 },
];
const footCache = C.map<string, { img: HTMLCanvasElement; ox: number; oy: number }>();
function footImg(id: string, st: Stance, key: string, fw: number): { img: HTMLCanvasElement; ox: number; oy: number } {
  const ck = `${id}:${key}`;
  const got = footCache.get(ck);
  if (got) return got;
  const cw = fw * 2;
  const ch = fw * 3.6;
  const [c, x] = makeCanvas(cw * RES, ch * RES);
  x.scale(RES, RES);
  const ox = cw / 2;
  const oy = ch - fw * 0.45;
  footIn(x, id, { ...st, lift: 0 }, ox, oy, fw, (g) => {
    // (the alley's light: the lamp ahead of them is behind them; the neon on their sides)
    g.fillStyle = rgba('#141430', 0.35);
    g.fillRect(0, 0, cw, ch);
    const lg = g.createLinearGradient(ox - fw * 0.6, 0, ox + fw * 0.6, 0);
    lg.addColorStop(0, rgba('#ff4aa8', 0.5));
    lg.addColorStop(0.2, rgba('#2a1030', 0.25));
    lg.addColorStop(0.5, rgba('#000000', 0.05));
    lg.addColorStop(0.8, rgba('#0a2030', 0.3));
    lg.addColorStop(1, rgba('#3ae8e0', 0.5));
    g.fillStyle = lg;
    g.fillRect(0, 0, cw, ch);
  }, { leg: 110, rim: { from: [0, -1], col: '#ffe0a8', a: 0.6, w: 2 } });
  // (their legs fading into the dark above)
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, (oy - fw * 2.6) * RES, 0, (oy - fw * 1.6) * RES);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(1, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  const out = { img: c, ox, oy };
  footCache.set(ck, out);
  return out;
}
/** A foot marked: graded red, its edges burning (painted once a foot and stance). */
const markedCache = C.map<HTMLCanvasElement, HTMLCanvasElement>();
function markedOf(img: HTMLCanvasElement): HTMLCanvasElement {
  const got = markedCache.get(img);
  if (got) return got;
  const [c, x] = makeCanvas(img.width, img.height);
  x.drawImage(img, 0, 0);
  // (its own shading kept: red multiplied over it, cut back to its shape, a little red light over that)
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = '#ff6a62';
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba('#ff2030', 0.22);
  x.fillRect(0, 0, c.width, c.height);
  // (a foot or two is marked at a time, in a stance or two: only the latest copies kept)
  if (markedCache.size >= 2) markedCache.clear();
  markedCache.set(img, c);
  return c;
}
/** A red copy of a foot (its glow when it's marked). */
const redCache = C.map<HTMLCanvasElement, HTMLCanvasElement>();
function redOf(img: HTMLCanvasElement): HTMLCanvasElement {
  const got = redCache.get(img);
  if (got) return got;
  // (soft all over: made at half size, a quarter of the texels and the blur's work, drawn up)
  const [c, x] = makeCanvas(Math.ceil(img.width / 2), Math.ceil(img.height / 2));
  x.filter = `blur(${1.5 * RES}px)`;
  x.drawImage(img, 0, 0, c.width, c.height);
  x.filter = 'none';
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = RED;
  x.fillRect(0, 0, c.width, c.height);
  if (redCache.size >= 2) redCache.clear();
  redCache.set(img, c);
  return c;
}

/** The feet in the reflection at t: hopping down the alley, the marked one rising, flaring red, stomping (a splash);
 *  each drawn where the dome puts it, as big as the dome makes it there. Clipped to the eye. */
function feet(ctx: Ctx, t: number, still = false): void {
  ctx.save();
  ctx.clip(openingPath());
  const order = FEET.map((_, i) => i).sort((a, b) => FEET[a].ay - FEET[b].ay);
  for (const i of order) {
    const f = FEET[i];
    const tt = still ? 0.2 + 2 * TURN + 0.4 : t;
    const s = still && i !== 2 ? { tense: 0, stomp: 0, red: 0 } : tension(i, tt);
    const hop = Math.max(0, Math.sin(tt * w(4.2) + i * 1.7)) * 3 * (1 - s.tense);
    const lift = s.tense * 24 + hop;
    const [ex, ey] = toEye(f.ax, f.ay);
    const bd = bendAt(f.ax, f.ay);
    const sc = 0.85;
    const fw = f.w;
    const st = s.tense > 0.3 ? STANCES.poised : s.stomp > 0.1 ? STANCES.stomp : STANCES.rest;
    const key = s.tense > 0.3 ? 'poised' : s.stomp > 0.1 ? 'stomp' : 'rest';
    const im = footImg(f.id, st, key, fw);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(bd.ang);
    ctx.scale(bd.rad * sc * 1.1, bd.tan * sc);
    ctx.rotate(-bd.ang);
    // (the crouch before it rises: squashed down, then stretched as it lifts)
    const crouch = s.tense > 0 && s.tense < 0.35 ? Math.sin((s.tense / 0.35) * Math.PI) * 0.18 : 0;
    // its reflection in the wet cobbles, its shadow, and the splash of its stomp
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.scale(1, -0.6);
    ctx.drawImage(im.img, -im.ox, -im.oy, im.img.width / RES, im.img.height / RES);
    ctx.restore();
    ctx.fillStyle = rgba('#000000', 0.65);
    ctx.beginPath();
    ctx.ellipse(0, 1, fw * 0.4, fw * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    if (s.stomp > 0) {
      ctx.strokeStyle = rgba('#bfe8ff', 0.7 * s.stomp);
      ctx.lineWidth = 1.5;
      for (const rr of [0.5, 0.8]) {
        ctx.beginPath();
        ctx.ellipse(0, 1, fw * rr * (1.5 - s.stomp * 0.5), fw * rr * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = rgba('#d8f0ff', 0.8 * s.stomp);
      for (let k = 0; k < 7; k++) {
        const a = Math.PI + (k / 6) * Math.PI;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * fw * 0.5 * (1.3 - s.stomp * 0.3), Math.sin(a) * fw * 0.3 * s.stomp - 2, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.translate(0, -lift);
    ctx.scale(1 + crouch * 0.6, 1 - crouch + s.tense * 0.06);
    const dw = im.img.width / RES;
    const dh = im.img.height / RES;
    if (s.red > 0) {
      // marked: a red aura round it (light), and the foot itself graded red with a hot rim
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85 * s.red;
      ctx.drawImage(redOf(im.img), -im.ox, -im.oy, dw, dh);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(im.img, -im.ox, -im.oy, dw, dh);
    ctx.restore();
    if (s.red > 0) {
      // (the red climbs it from the sole up as it tenses)
      ctx.save();
      ctx.beginPath();
      ctx.rect(-im.ox, -im.oy + dh * (1 - Math.min(1, s.red * 1.3)) - 2, dw, dh);
      ctx.clip();
      ctx.globalAlpha = 0.95;
      ctx.drawImage(markedOf(im.img), -im.ox, -im.oy, dw, dh);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Rain in the reflection: streaks falling through the alley's light, bent with the dome. */
const RAIN = Array.from({ length: 46 }, (_, i) => {
  const r = rng(300 + i);
  return { ax: r() * A_W, ph: r(), v: 0.8 + r() * 0.6 };
});
function rain(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.clip(openingPath());
  ctx.strokeStyle = rgba('#d8e8ff', 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of RAIN) {
    // (whole falls a loop: each drop's phase repeats)
    const ay = (((d.ph + (t / LOOP) * Math.round(d.v * 6)) % 1) + 1) % 1 * A_H;
    const [x0, y0] = toEye(d.ax, ay);
    const [x1, y1] = toEye(d.ax - 2, ay + 22);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  }
  ctx.stroke();
  ctx.restore();
}

/** The pupil: a black slit or a wide dark oval, its depth catching a little blue. */
function pupil(ctx: Ctx, pw: number): void {
  ctx.save();
  ctx.clip(openingPath());
  const g = ctx.createRadialGradient(IRIS.x - pw * 0.2, IRIS.y - 20, 2, IRIS.x, IRIS.y, Math.max(pw, 20) * 1.2);
  g.addColorStop(0, '#0a1018');
  g.addColorStop(1, '#010103');
  ctx.fillStyle = g;
  ctx.beginPath();
  // (an oval when wide in the dark; a lens pointed top and bottom as it closes to a slit, a cat's)
  const open = sat((pw - 12) / 52);
  const e = 1 - 0.5 * open;
  const ph = PH * (1 - 0.18 * open);
  const pts = 36;
  for (let k = 0; k <= pts; k++) {
    const v = -1 + (2 * k) / pts;
    ctx.lineTo(IRIS.x + pw * Math.pow(1 - v * v, e), IRIS.y + v * ph);
  }
  for (let k = pts; k >= 0; k--) {
    const v = -1 + (2 * k) / pts;
    ctx.lineTo(IRIS.x - pw * Math.pow(1 - v * v, e), IRIS.y + v * ph);
  }
  ctx.closePath();
  ctx.fill();
  // its rim: the iris's edge lifting a little round it
  ctx.strokeStyle = rgba('#3a2a10', 0.7);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// ——— painted once: the lids and the fur ———

/** The fur round the eye: a tabby's, wet with the rain, strands flowing round the eye; the lids' black rims; the wet
 *  line along the lower lid catching the neon; whiskers; drops of rain on the fur. Drawn over the eye. */
function fur(ctx: Ctx, r: () => number): void {
  const opening = openingPath();
  ctx.save();
  // (everything outside the opening)
  const outside = new Path2D();
  outside.rect(-20, -20, W + 40, H + 40);
  outside.addPath(openingPath(2));
  ctx.clip(outside, 'evenodd');
  const bg = ctx.createRadialGradient(EYE.x, EYE.y, 120, EYE.x, EYE.y + 60, 480);
  bg.addColorStop(0, '#4a3c30');
  bg.addColorStop(1, '#1c1612');
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  // depth in the coat: hollows and swells, the cheek rounding away under the eye
  lay(ctx, noiseMask(6, 19, { cover: 0.5, soft: 0.45, col: '#0a0604' }), { x: -20, y: -20, w: W + 40, h: H + 40 }, 0.55);
  // the neon spilling onto the wet fur under the eye: pink from the left, teal from the right
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 60, EYE.y + 150, 220, '#ff4aa8', 0.1, 0.8);
  glowAt(ctx, 500, EYE.y + 150, 220, '#3ae8e0', 0.09, 0.8);
  ctx.restore();
  // the coat in wet clumps: each a bunch of strands drawn together to a point, flowing round the eye near it and out
  // and down further off; dark at the root, lighter at the tip, tabby-barred, the clump's lit side wet and shining
  for (let i = 0; i < 6500; i++) {
    const x = -10 + r() * (W + 20);
    const y = -10 + r() * (H + 20);
    if (inEye(x, y, 0)) continue;
    const dx = x - EYE.x;
    const dy = (y - EYE.y) * 1.5;
    const dist = Math.hypot(dx / EYE.ax, dy / (EYE.up * 1.5));
    const round = Math.atan2(dy, dx) + Math.PI / 2;
    const out = Math.atan2(dy, dx);
    const ang = (dist < 1.35 ? round + (dx > 0 ? 0.3 : -0.3) : out * 0.35 + (Math.PI / 2) * 0.65 + (dx > 0 ? -0.55 : 0.55)) + (vnoise(x / 30, y / 30, 5) - 0.5) * 0.7;
    const L = 8 + r() * 9 + (dist > 1.6 ? 4 : 0);
    const cw = 1.6 + r() * 1.6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const tx = x + ca * L;
    const ty = y + sa * L;
    const bar = vnoise((x * 0.6 + y * 0.8) / 38, (y - x * 0.3) / 16, 3);
    const tone = 0.35 + r() * 0.5;
    const dark = bar > 0.6;
    const base = dark ? '#140e0a' : mix('#3a3026', '#7a6650', tone);
    const nl = x < EYE.x ? sat((EYE.x - x) / 260) : 0;
    const nr = x > EYE.x ? sat((x - EYE.x) / 260) : 0;
    let tip = dark ? '#3a2e24' : mix(base, '#d8c8a8', 0.45 * tone);
    tip = mix(tip, '#ff6ab8', nl * 0.3);
    tip = mix(tip, '#5ae8e0', nr * 0.28);
    const g = ctx.createLinearGradient(x, y, tx, ty);
    g.addColorStop(0, rgba(base, 0.95));
    g.addColorStop(1, rgba(tip, 0.9));
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const off = (k / 3 - 0.5) * 2 * cw;
      ctx.moveTo(x - sa * off, y + ca * off);
      ctx.quadraticCurveTo(x + ca * L * 0.55 - sa * off * 0.7, y + sa * L * 0.55 + ca * off * 0.7, tx - sa * off * 0.3, ty + ca * off * 0.3);
    }
    ctx.stroke();
    // (the wet shine down the clump's lit side)
    if (!dark && r() < 0.5) {
      ctx.strokeStyle = rgba(nl > nr ? '#ffb8e0' : '#b8fff8', 0.25 + 0.2 * tone);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - sa * cw * 0.6, y + ca * cw * 0.6);
      ctx.quadraticCurveTo(x + ca * L * 0.5 - sa * cw * 0.3, y + sa * L * 0.5 + ca * cw * 0.3, tx, ty);
      ctx.stroke();
    }
  }
  // drops of rain caught in the fur: a dark under, a bright glint
  // (the rain's light running in wet streaks down the cheek under the eye)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(3px)';
  for (const [x0, col] of [
    [120, '#ff6ab8'],
    [190, '#ff8ac8'],
    [400, '#5ae8e0'],
    [450, '#8af0e8'],
  ] as [number, string][]) {
    ctx.strokeStyle = rgba(col, 0.12);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x0, EYE.y + EYE.down + 20);
    ctx.quadraticCurveTo(x0 + (x0 < EYE.x ? -30 : 30), EYE.y + EYE.down + 120, x0 + (x0 < EYE.x ? -60 : 60), EYE.y + EYE.down + 230);
    ctx.stroke();
  }
  ctx.filter = 'none';
  ctx.restore();
  for (let i = 0; i < 150; i++) {
    const x = r() * W;
    const y = r() * H;
    if (inEye(x, y, 12)) continue;
    const s = 1.6 + r() * 2.6;
    const col = x < EYE.x ? '#ffb8e0' : '#b8fff8';
    ctx.fillStyle = rgba('#05040a', 0.5);
    ctx.beginPath();
    ctx.ellipse(x + 0.6, y + 0.8, s, s * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    const dg = ctx.createRadialGradient(x - s * 0.3, y - s * 0.3, 0, x, y, s);
    dg.addColorStop(0, rgba('#ffffff', 0.95));
    dg.addColorStop(0.4, rgba(col, 0.5));
    dg.addColorStop(1, rgba(col, 0.1));
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // the lower lid: a fleshy rim under the eye, rounded, wet, the neon along it
  ctx.save();
  for (let x = EYE.x - EYE.ax + 16; x <= EYE.x + EYE.ax - 16; x += 2) {
    const yl = lids(x)[1];
    const u = (x - (EYE.x - EYE.ax)) / (EYE.ax * 2);
    const g = ctx.createLinearGradient(0, yl, 0, yl + 11);
    g.addColorStop(0, '#2a1a1a');
    g.addColorStop(0.35, mix('#7a4a48', '#8a5a58', u));
    g.addColorStop(0.6, mix('#ff8ac8', '#8af0e8', u));
    g.addColorStop(1, rgba('#2a1e18', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, yl + 2, 2.4, 11);
  }
  ctx.restore();
  // the lids' rims: black, a little thick, wet; the lower one's wet line catching the neon
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0a0806';
  ctx.lineWidth = 9;
  ctx.stroke(openingPath(3));
  const up = new Path2D();
  const lo = new Path2D();
  for (let x = EYE.x - EYE.ax + 20; x <= EYE.x + EYE.ax - 20; x += 4) {
    up.lineTo(x, lids(x)[0] - 1);
    lo.lineTo(x, lids(x)[1] + 1);
  }
  const lg = ctx.createLinearGradient(EYE.x - EYE.ax, 0, EYE.x + EYE.ax, 0);
  lg.addColorStop(0, rgba('#ff8ac8', 1));
  lg.addColorStop(0.5, rgba('#fff0e0', 0.85));
  lg.addColorStop(1, rgba('#8af8f0', 1));
  ctx.strokeStyle = lg;
  ctx.lineWidth = 2.6;
  ctx.stroke(lo);
  // the wet lid below its rim: a fleshy roll catching the neon along its top
  const lid2 = new Path2D();
  for (let x = EYE.x - EYE.ax + 30; x <= EYE.x + EYE.ax - 30; x += 4) lid2.lineTo(x, lids(x)[1] + 8);
  ctx.strokeStyle = rgba('#5a3434', 0.9);
  ctx.lineWidth = 7;
  ctx.stroke(lid2);
  ctx.strokeStyle = lg;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.4;
  ctx.translate(0, -2.5);
  ctx.stroke(lid2);
  ctx.translate(0, 2.5);
  ctx.globalAlpha = 1;
  // the tear duct: moist pink in the inner corner
  const tx = EYE.x - EYE.ax + 12;
  const ty = lids(EYE.x - EYE.ax + 12)[1] - 6;
  const tg = ctx.createRadialGradient(tx - 2, ty - 2, 0, tx, ty, 12);
  tg.addColorStop(0, '#ffd0d8');
  tg.addColorStop(0.5, '#d87888');
  tg.addColorStop(1, rgba('#6a3038', 0));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.ellipse(tx, ty, 12, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // the upper lid's shadow over the top of the eye, soft
  ctx.clip(opening);
  ctx.strokeStyle = rgba('#000000', 0.45);
  ctx.lineWidth = 26;
  ctx.filter = 'blur(6px)';
  ctx.stroke(up);
  ctx.filter = 'none';
  ctx.restore();
  // whiskers: a few long white ones off the cheek, and the brow's over the eye
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1, cxp, cyp] of [
    [60, 470, -40, 420, 20, 430],
    [80, 500, -30, 520, 20, 500],
    [500, 470, 600, 410, 560, 430],
    [490, 505, 600, 520, 550, 500],
    [220, 40, 150, -20, 190, 0],
    [330, 34, 400, -20, 360, 0],
  ] as number[][]) {
    ctx.strokeStyle = rgba('#000000', 0.4);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0 + 1, y0 + 1.5);
    ctx.quadraticCurveTo(cxp + 1, cyp + 1.5, x1 + 1, y1 + 1.5);
    ctx.stroke();
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, rgba('#fff8f0', 0.95));
    g.addColorStop(1, rgba('#fff8f0', 0.2));
    ctx.strokeStyle = g;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cxp, cyp, x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** The eye's wet catchlights: the lamp's small sharp one and a soft one (they sit on the dome, not in the alley). */
function gloss(ctx: Ctx): void {
  ctx.save();
  ctx.clip(openingPath());
  ctx.globalCompositeOperation = 'lighter';
  const [lx, ly] = toEye(AVP.x - 10, AVP.y - 40);
  glowAt(ctx, lx, ly, 18, '#fff4e0', 0.3, 1);
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(lx, ly, 3.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // the dome's sheen: a soft curved band of the sky's light along its upper left
  // (two widths laid over each other: soft without a blur)
  for (const [lw, a] of [
    [22, 0.05],
    [12, 0.07],
  ]) {
    ctx.strokeStyle = rgba('#e8f0ff', a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(IRIS.x + 40, IRIS.y + 60, 210, Math.PI * 1.08, Math.PI * 1.38);
    ctx.stroke();
  }
  // the dome's broad sheen along its top
  const g = ctx.createLinearGradient(0, EYE.y - EYE.up, 0, EYE.y);
  g.addColorStop(0, rgba('#c8d8ff', 0));
  g.addColorStop(0.5, rgba('#c8d8ff', 0.06));
  g.addColorStop(1, rgba('#c8d8ff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(EYE.x - EYE.ax, EYE.y - EYE.up, EYE.ax * 2, EYE.up);
  ctx.restore();
}

// ——— the card ———

const STILL_T = 0.2 + 2 * TURN + 0.4;
const EYE_BOX = { x: EYE.x - EYE.ax - 6, y: EYE.y - EYE.up - 8, w: EYE.ax * 2 + 12, h: EYE.up + EYE.down + 22 };

export const SIXTH_SENSE_CARD: CardSceneSpec = {
  id: 'sixthsense',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 284, y: 192, r: 104 },
  // (the list row: the eye's middle, the bottle and the feet in it)
  row: { x: 120, y: 90, w: 330, h: 230 },
  budget: 5.25 * 1048576,
  layers: [
    { id: 'iris', depth: 0.6, box: EYE_BOX, draw: (ctx) => iris(ctx) },
    {
      // the reflection (live only: the top drawing lays it over the pupil)
      id: 'refl',
      depth: 0.6,
      motion: 'sprite',
      liveOnly: true,
      box: EYE_BOX,
      draw: (ctx) => reflection(ctx),
    },
    {
      // the moment, for the still: the pupil a slit on a foot flaring red
      id: 'moment', stillOnly: true,
      depth: 0.6,
      motion: 'sprite',
      box: EYE_BOX,
      draw: (ctx) => {
        pupil(ctx, pupilW(STILL_T));
        reflection(ctx);
        feet(ctx, STILL_T, true);
        gloss(ctx);
      },
    },
    // the fur and the lids over the eye (a sprite the still shows; live, the top drawing lays it over everything)
    { id: 'fur', depth: 0.5, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => fur(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#c8b8e8', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.4, '#05040a', 0.5),
};

registerCardScene(SIXTH_SENSE_CARD, (k) => {
  const still = k.sprite('moment');
  const furS = k.sprite('fur');
  const refl = k.image('refl');
  const furI = k.image('fur');
  still.visible = k.calm;
  furS.visible = k.calm;
  let t = 0;
  return {
    loop: LOOP,
    // (what it paints for itself, a slice at a time in idle moments before it first moves: src/ui/cardArt.ts)
    *prepare() {
      // (each foot's three stances; its marked and red copies the first time it's marked)
      for (const f of FEET) {
        footImg(f.id, STANCES.rest, 'rest', f.w);
        footImg(f.id, STANCES.poised, 'poised', f.w);
        footImg(f.id, STANCES.stomp, 'stomp', f.w);
        yield;
      }
    },
    update(_dt, time) {
      still.visible = k.calm;
      furS.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.6));
      pupil(ctx, pupilW(t));
      ctx.drawImage(refl.img, refl.box.x, refl.box.y, refl.box.w, refl.box.h);
      feet(ctx, t);
      rain(ctx, t);
      gloss(ctx);
      // the red of a marked foot lighting the eye a little
      let red = 0;
      for (let i = 0; i < 4; i++) red = Math.max(red, tension(i, t).red);
      if (red > 0) {
        ctx.save();
        ctx.clip(openingPath());
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, IRIS.x, IRIS.y + 30, 200, RED, 0.08 * red);
        ctx.restore();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.5));
      ctx.drawImage(furI.img, furI.box.x, furI.box.y, furI.box.w, furI.box.h);
      ctx.restore();
    },
  };
});
