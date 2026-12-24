// The Last Slice's card (Legendary: full art, layered, tilting). The concept gate's pick (run 8, "high noon"): a
// frontier town's main street in the heat of the day, a tumbleweed bowling through. The last slice stands alone in the
// street, seen from just behind it: a great wedge on its crust, its baked underside to us (char and risen bubbles), a
// bead of melted cheese down both flanks, pepperoni peeking past its edges, its gun belt slung round it. The sun is
// behind us, high on the left: the slice's long shadow runs up the street to a row of five feet in cowboy hats, ankle
// holsters on, their own hard shadows falling away from us. The mission's clock at the end of the street ticks to
// twelve and strikes, the bell swings, the doves go up; a long beat; the slice draws (a white flash over the street and
// thin ghosts of the draw at its holster: too fast to see) and all five are thrown over at once, smacked (+100% damage,
// every smack hits all in range), bouncing on the street, their hats tumbling. Its tip smokes like a barrel. Dust. One
// by one they get up again and their hats come down on them.
//
// Far to near: the sky, the mesas and the mission (1), the street and the storefronts (0.6), the feet, their shadows
// and the tumbleweed (0.45, live), the slice (0.2: a sprite the still shows, laid over the feet live). Reduced motion:
// the still (the instant of the draw: the flash's ghosts at the holster, the five jolted, their hats leaving them).
//
// One loop, 8 s: tension, the tumbleweed; the clock strikes; the beat; the draw; they drop; the smoke and the dust;
// they get up; tension.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { skyFill } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { rimLit } from '../../art/scene/burn';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('lastslice');

const LOOP = 8;
/** The street's perspective: its vanishing point, the depth mapping (z from 1 at the card's foot). */
const VPX = 300;
const HOR = 190;
const K = 364;
const gy = (z: number) => HOR + K / z;
const gx = (X: number, z: number) => VPX + (X * K) / z;
/** The five, in a row across the street, and where the slice stands. */
const ROW_Z = 3.6;
const FEET = [
  { id: 'bob', X: -1.5, hat: '#7a4a24' },
  { id: 'harold', X: -0.75, hat: '#2a2220' },
  { id: 'tony', X: 0, hat: '#c8b48a' },
  { id: 'patty', X: 0.75, hat: '#5a3a2a' },
  { id: 'tina', X: 1.5, hat: '#3a3a44' },
];
const FW = 62;
const SLICE = { x: 196, base: 578, tip: 262, half: 132 };

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const w = (rate: number) => loopRate(LOOP, rate);

// ——— the timeline ———

const T = { strike: 2.3, draw: 3.95, hit: 4.02, up0: 5.35, up: 0.28 };
/** Each foot: how far it's knocked over (0 up … 1 flat; a bounce as it lands), its hat's flight (0 on it … 1 landed
 *  beside it), whether it's getting up. */
function footAt(i: number, t: number): { fall: number; hat: number; jolt: number; twitch: number } {
  const side = i % 2 ? 1 : -1;
  void side;
  // (thrown over fast, eased in, past where it'll lie; it bounces up off the street and settles at an angle)
  const u = sat((t - T.hit) / 0.42);
  const knock = u * u * (3 - 2 * u) * 1.08;
  const bounce = Math.sin(sat((t - T.hit - 0.42) / 0.32) * Math.PI) * 0.2 + Math.sin(sat((t - T.hit - 0.74) / 0.2) * Math.PI) * 0.06;
  const settle = 0.88 + 0.04 * (i % 3);
  const upAt = T.up0 + i * T.up;
  // (getting up: pushing off, past upright, settling)
  const uu = sat((t - upAt) / 0.5);
  const up = uu < 1 ? uu * uu * (3 - 2 * uu) : 1;
  const over = Math.sin(sat((t - upAt - 0.35) / 0.35) * Math.PI) * 0.08;
  const fall = Math.min(knock, settle + (t > T.hit + 0.42 ? 0 : 1)) * (1 - up) - bounce * (1 - up) - over;
  const hat = sat((t - T.hit) / 0.9) * (1 - sstep(upAt + 0.25, upAt + 0.5, t));
  const jolt = Math.max(0, 1 - Math.abs(t - T.hit) / 0.12);
  // (before the draw, the tension: toes twitching over their holsters)
  const twitch = Math.max(0, Math.sin(t * w(3) + i * 1.9)) ** 6 * sstep(0.3, 0.9, t) * (1 - sstep(T.draw - 0.3, T.draw, t));
  return { fall, hat, jolt, twitch };
}

// ——— the world ———

function sky(ctx: Ctx, r: () => number): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 20 }, [
    [0, '#4a8ac8'],
    [0.45, '#86b8dc'],
    [0.85, '#d8e4e0'],
    [1, '#f0e8d8'],
  ]);
  // (the sun's behind us, high on the left: its glare in the sky's corner)
  glowAt(ctx, 0, 0, 260, '#fff8e0', 0.5, 1);
  // a few thin streaks of cloud, bleached
  for (let i = 0; i < 6; i++) {
    const y = 60 + r() * 100;
    const x = r() * W;
    const wd = 100 + r() * 180;
    ctx.fillStyle = rgba('#ffffff', 0.1 + r() * 0.08);
    ctx.beginPath();
    ctx.ellipse(x, y, wd / 2, 2 + r() * 3, -0.03, 0, Math.PI * 2);
    ctx.fill();
  }
  // the mesas on the horizon, pale in the heat
  const mesa = (x0: number, x1: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0, HOR + 2);
    ctx.lineTo(x0 + 18, HOR - h * 0.7);
    ctx.lineTo(x0 + 30, HOR - h);
    ctx.lineTo(x1 - 34, HOR - h);
    ctx.lineTo(x1 - 16, HOR - h * 0.6);
    ctx.lineTo(x1, HOR + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#fff4e0', 0.25);
    ctx.fillRect(x0 + 30, HOR - h, x1 - x0 - 64, 3);
  };
  mesa(-20, 150, 34, '#c8b0a0');
  mesa(380, 600, 44, '#c4aa9c');
  mesa(150, 260, 22, '#d4bcaa');
  const hz = ctx.createLinearGradient(0, HOR - 50, 0, HOR + 10);
  hz.addColorStop(0, rgba('#f0e4d4', 0));
  hz.addColorStop(1, rgba('#f0e4d4', 0.7));
  ctx.fillStyle = hz;
  ctx.fillRect(0, HOR - 50, W, 60);
}

/** The mission at the end of the street: white adobe, its tower with the clock at twelve and the bell in its arch
 *  (the live drawing adds the clock's hand and the bell swinging as it strikes). */
const TOWER = { x: VPX + 6, base: HOR + 6, w: 40, h: 96 };
function mission(ctx: Ctx, r: () => number): void {
  const { x, base, w: tw, h } = TOWER;
  // the church's body behind the tower
  ctx.fillStyle = '#e8dccc';
  ctx.fillRect(x - 62, base - 40, 124, 40);
  ctx.fillStyle = '#c8b8a8';
  ctx.fillRect(x + 20, base - 40, 42, 40);
  // the tower: shaded on its right (the sun is up and a little left of it), its stepped top
  ctx.fillStyle = '#f4ece0';
  ctx.beginPath();
  ctx.moveTo(x - tw / 2, base);
  ctx.lineTo(x - tw / 2, base - h);
  ctx.lineTo(x - tw / 2 + 6, base - h);
  ctx.lineTo(x - tw / 2 + 6, base - h - 8);
  ctx.quadraticCurveTo(x, base - h - 26, x + tw / 2 - 6, base - h - 8);
  ctx.lineTo(x + tw / 2 - 6, base - h);
  ctx.lineTo(x + tw / 2, base - h);
  ctx.lineTo(x + tw / 2, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#a89888', 0.45);
  ctx.fillRect(x + tw * 0.18, base - h, tw * 0.32, h);
  // the bell's arch (dark), the clock face (twelve)
  ctx.fillStyle = '#3a2a22';
  ctx.beginPath();
  ctx.moveTo(x - 9, base - h + 30);
  ctx.lineTo(x - 9, base - h + 12);
  ctx.arc(x, base - h + 12, 9, Math.PI, 0);
  ctx.lineTo(x + 9, base - h + 30);
  ctx.closePath();
  ctx.fill();
  const cy = base - h + 50;
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(x, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillStyle = '#3a2a22';
    ctx.fillRect(x + Math.cos(a) * 8.5 - 0.6, cy + Math.sin(a) * 8.5 - 0.6, 1.2, 1.2);
  }
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x, cy - 8);
  ctx.moveTo(x, cy);
  ctx.lineTo(x + 0.6, cy - 6);
  ctx.stroke();
  // a door, the heat's haze at its foot
  ctx.fillStyle = '#5a3a26';
  ctx.fillRect(x - 6, base - 14, 12, 14);
  void r;
}

/** One storefront on the right side of the street, from depth z0 (near) to z1 (far): its false front, sign, windows,
 *  its porch roof on posts with the porch's hard shadow, boards running back to the vanishing point. */
interface Store {
  z0: number;
  z1: number;
  h: number;
  col: string;
  sign: string;
  side: 1 | -1;
}
// The town in scale with the five and the slice (Tron, 2026-12-24: "the western village seems tiny compared to the feet
// and pizza and randomly starts away from the pizza slice"): a foot in its hat stands about 1.3 units, so the storefronts'
// doors are taller than that, their porches over the five's hats, the false fronts two storeys, 2.4–3.2 units; and
// they run the street's whole length on both sides, from beside us (the nearest run on past the card's edges) to the
// mission, the street between them wide enough for the five abreast, and for the outer two to be knocked flat with
// their hats landing beside them, short of the boardwalks: the slice stands in the street, the town round it.
// An alley on each side at the tumbleweed's depth, where it blows out of one and into the other.
const STORES: Store[] = [
  { z0: 0.8, z1: 3.1, h: 3.0, col: '#8a5a3a', sign: 'SALOON', side: 1 },
  { z0: 3.3, z1: 5.6, h: 2.6, col: '#a07a52', sign: 'BANK', side: 1 },
  { z0: 5.6, z1: 8.2, h: 3.2, col: '#7a6a5a', sign: 'HOTEL', side: 1 },
  { z0: 8.2, z1: 11, h: 2.4, col: '#9a7048', sign: '', side: 1 },
  { z0: 0.8, z1: 3.1, h: 2.6, col: '#7a5238', sign: 'JAIL', side: -1 },
  { z0: 3.3, z1: 6.0, h: 2.68, col: '#9a7a5a', sign: 'GENERAL', side: -1 },
  { z0: 6.0, z1: 8.6, h: 2.4, col: '#8a6248', sign: '', side: -1 },
  { z0: 8.6, z1: 11, h: 2.7, col: '#7a5a40', sign: '', side: -1 },
];
/** The storefronts' line (each side), the boardwalks' depth out from them, the porch roofs' height. */
const EDGE = 3.0;
const BOARD = 0.3;
const PORCH = 1.85;
/** The tumbleweed's depth: the alleys either side of it (between the stores' z1 and the next one's z0). */
const WEED_Z = 3.2;
function store(ctx: Ctx, r: () => number, s: Store): void {
  const X = s.side * EDGE;
  const P = (z: number, yW: number): [number, number] => [gx(X, z), gy(z) - (yW * K) / z];
  const quad = (z0: number, z1: number, y0: number, y1: number) => {
    const a = P(z0, y0);
    const b = P(z1, y0);
    const c = P(z1, y1);
    const d = P(z0, y1);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.lineTo(...d);
    ctx.closePath();
  };
  // (the left side faces away from the sun, high on our left: in shade; the right side faces it: lit)
  const lit = s.side > 0;
  // the facade: boards running back, its colour weathered; its false front's top edge stepped at the middle
  quad(s.z0, s.z1, 0, s.h);
  ctx.fillStyle = lit ? s.col : mix(s.col, '#2a1a20', 0.42);
  ctx.fill();
  ctx.save();
  ctx.clip();
  const NB = Math.round(s.h * 9);
  for (let k = 0; k < NB; k++) {
    const yW = (k / NB) * s.h;
    const a = P(s.z0, yW);
    const b = P(s.z1, yW);
    ctx.strokeStyle = rgba('#2a1a10', 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffe8c8', lit ? 0.12 : 0.05);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1] - 1.2);
    ctx.lineTo(b[0], b[1] - 0.4);
    ctx.stroke();
  }
  const bx = Math.min(P(s.z0, 0)[0], P(s.z1, 0)[0]);
  const bw = Math.abs(P(s.z0, 0)[0] - P(s.z1, 0)[0]);
  texture(ctx, 'wood', (m) => m.fill(ctxPath(s, P)), { x: bx, y: P(s.z0, s.h)[1], w: bw, h: P(s.z0, 0)[1] - P(s.z0, s.h)[1] }, { blend: 'overlay', alpha: 0.5, scale: 60, rot: 0.04 * s.side });
  // the porch roof's shadow, hard, across the ground floor
  quad(s.z0, s.z1, 0, PORCH + 0.05);
  ctx.fillStyle = rgba('#1a0e08', lit ? 0.42 : 0.3);
  ctx.fill();
  const len = s.z1 - s.z0;
  // the ground floor: a door (taller than a foot in its hat) between two windows, in the porch's shade
  const opening = (za: number, zb: number, y0: number, y1: number, door: boolean) => {
    quad(za, zb, y0, y1);
    ctx.fillStyle = '#1a1210';
    ctx.fill();
    ctx.strokeStyle = rgba('#e8d0a8', lit ? 0.45 : 0.25);
    ctx.lineWidth = Math.max(0.8, 3 / ((za + zb) / 2));
    ctx.stroke();
    if (!door) {
      // (the glass's glint and its cross bar)
      const [gxa, gya] = P(za + (zb - za) * 0.25, y1 - (y1 - y0) * 0.3);
      ctx.fillStyle = rgba('#fff4e0', lit ? 0.22 : 0.1);
      ctx.beginPath();
      ctx.arc(gxa, gya, Math.max(0.8, 6 / za), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(...P(za, (y0 + y1) / 2));
      ctx.lineTo(...P(zb, (y0 + y1) / 2));
      ctx.stroke();
    }
  };
  const zd = s.z0 + len * 0.5;
  opening(zd - 0.28, zd + 0.28, 0, 1.6, true);
  opening(s.z0 + len * 0.1, s.z0 + len * 0.32, 0.55, 1.3, false);
  opening(s.z0 + len * 0.68, s.z0 + len * 0.9, 0.55, 1.3, false);
  // the upper storey's windows, in the sun (or the shade)
  // (a signed store whose board comes down over them has none: the board fills the upper storey's front)
  if (s.h > 2.5 && !(s.sign && boardBand(s)[0] < 2.52)) {
    for (const f of [0.18, 0.62]) opening(s.z0 + len * f, s.z0 + len * (f + 0.2), 2.05, 2.5, false);
  }
  ctx.restore();
  // the false front's cornice: a capping board along its top, a lit lip under it on the sunny side
  quad(s.z0, s.z1, s.h - 0.12, s.h + 0.04);
  ctx.fillStyle = lit ? '#4a2c18' : '#2a1810';
  ctx.fill();
  quad(s.z0, s.z1, s.h - 0.17, s.h - 0.12);
  ctx.fillStyle = rgba(lit ? '#ffe0b0' : '#a08868', lit ? 0.45 : 0.25);
  ctx.fill();
  // the sign: a painted board on the false front under the cornice, in the facade's own plane
  if (s.sign) signboard(ctx, s, lit);
  // the porch roof's edge and its posts, standing at the boardwalk's edge
  const zp = (z: number, y = PORCH): [number, number] => [gx(X - s.side * BOARD, z), gy(z) - (y * K) / z];
  ctx.fillStyle = lit ? '#6a4228' : '#3a2418';
  ctx.beginPath();
  ctx.moveTo(...P(s.z0, PORCH + 0.08));
  ctx.lineTo(...P(s.z1, PORCH + 0.08));
  ctx.lineTo(...zp(s.z1, PORCH - 0.04));
  ctx.lineTo(...zp(s.z0, PORCH - 0.04));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a160c';
  ctx.lineWidth = Math.max(1, 6 / s.z0);
  ctx.beginPath();
  ctx.moveTo(...zp(s.z0, PORCH - 0.04));
  ctx.lineTo(...zp(s.z1, PORCH - 0.04));
  ctx.stroke();
  const NP = Math.max(2, Math.round(len / 0.9));
  for (let k = 0; k <= NP; k++) {
    const z = s.z0 + (len * k) / NP;
    const [px, py] = zp(z);
    ctx.strokeStyle = lit ? '#5a3a20' : '#3a2416';
    ctx.lineWidth = Math.max(1, 26 / z);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, gy(z));
    ctx.stroke();
  }
  // the boardwalk at its foot, its planks across it
  ctx.fillStyle = lit ? '#7a5636' : '#4a3020';
  ctx.beginPath();
  ctx.moveTo(...P(s.z0, 0));
  ctx.lineTo(...P(s.z1, 0));
  ctx.lineTo(gx(X - s.side * BOARD, s.z1), gy(s.z1));
  ctx.lineTo(gx(X - s.side * BOARD, s.z0), gy(s.z0));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#1a0e08', 0.4);
  ctx.lineWidth = 0.8;
  for (let z = s.z0; z < s.z1; z += 0.18) {
    ctx.beginPath();
    ctx.moveTo(gx(X, z), gy(z));
    ctx.lineTo(gx(X - s.side * BOARD, z), gy(z));
    ctx.stroke();
  }
  // (its edge, a little raised: a dark lip)
  ctx.strokeStyle = '#2a160c';
  ctx.lineWidth = Math.max(1, 8 / s.z0);
  ctx.beginPath();
  ctx.moveTo(gx(X - s.side * BOARD, s.z0), gy(s.z0));
  ctx.lineTo(gx(X - s.side * BOARD, s.z1), gy(s.z1));
  ctx.stroke();
  // the noon haze over the far stores: they pale and cool with distance, so the street reads deep
  const haze = 0.32 * sat((s.z0 - 3) / 7);
  if (haze > 0.01) {
    quad(s.z0, s.z1, 0, s.h + 0.04);
    ctx.fillStyle = rgba('#e8dcd0', haze);
    ctx.fill();
  }
  void r;
}
/** A signed store's board, from y0 to y1 up its false front (under the cornice's lip). */
const boardBand = (s: Store): [number, number] => [s.h - 0.58, s.h - 0.2];
/** Each sign's board and its lettering. */
const BOARDS: Record<string, { board: string; ink: string; letter: string; edge?: number }> = {
  SALOON: { board: '#5a1c14', ink: '#1a0a06', letter: '#f2e2bc' },
  BANK: { board: '#3a2616', ink: '#160c06', letter: '#f2cc6a' },
  // (dark letters on a pale board: a fine edge, or the ink swallows them far off)
  HOTEL: { board: '#eadcb8', ink: '#1a0806', letter: '#6e1c10', edge: 0.05 },
  JAIL: { board: '#24201c', ink: '#0c0a08', letter: '#e8e0cc' },
  GENERAL: { board: '#2e3e2c', ink: '#0e140c', letter: '#f2e4bc' },
};
// The signs lie flat on their storefronts (Tron, 2026-12-24, on t2: "the building names are incorrectly angled with the
// buildings"). A storefront's face is the plane X = ±EDGE: on it a point at depth z, height y is at screen x = VPX + XK/z
// (x depends on z alone, so the face's verticals stay vertical) and y = HOR + K(1 - y)/z, a straight line in x for a
// given y: the board's top and bottom, its lettering's cap line and baseline, all run to the vanishing point, and the
// letters narrow and shorten with depth. So the board and its lettering are painted flat on a small scratch canvas (in
// the board's own units, the letters their true shape) and laid on the face a device pixel's column at a time: each
// column is one depth, where the mapping is only a vertical scale, so a column of the scratch canvas drawn into it is
// the exact projection (a proper projective map, not a skew). The board's edge is inked over it in the face's lines.
function signboard(ctx: Ctx, s: Store, lit: boolean): void {
  const X = s.side * EDGE;
  const len = s.z1 - s.z0;
  const [y0, y1] = boardBand(s);
  const pal = BOARDS[s.sign] ?? BOARDS.GENERAL;
  const tone = (c: string) => (lit ? c : mix(c, '#2a1a20', 0.42));
  // (where the face leaves the card, the board starts a little inside it: x at 12 from the edge; the nearest stores,
  // SALOON and JAIL, run off the card before it, so theirs isn't drawn)
  const zEdge = (Math.abs(X) * K) / (s.side > 0 ? W - 12 - VPX : VPX - 12);
  const za0 = Math.max(s.z0 + len * 0.1, zEdge);
  const zb0 = s.z1 - len * 0.1;
  if (zb0 - za0 < 0.4) return;
  // the board's flat painting: its size in face units, the letters fitted to it
  const bh = y1 - y0;
  const em = bh * 0.62;
  const m = ctx.getTransform();
  const dpr = Math.max(1, Math.hypot(m.a, m.b));
  // (the letters at their true width; the board as long as they need, up to the face's room, condensed past that)
  const [mcv, mc] = makeCanvas(1, 1);
  mc.font = `bold 100px Georgia, serif`;
  const tw = (mc.measureText(s.sign).width / 100) * em * 1.12;
  const bl = Math.min(zb0 - za0, tw + bh * 0.9);
  const zm = za0 + (zb0 - za0) * 0.5;
  const za = zm - bl / 2;
  const zb = zm + bl / 2;
  // (sharp at the near end: as many scratch pixels to a face unit as the near end has screen pixels, and half again)
  const ppu = (K / za) * dpr * 1.5;
  const [src, sc] = makeCanvas(bl * ppu, bh * ppu);
  const sw = src.width;
  const sh = src.height;
  const u = sh / bh;
  sc.fillStyle = tone(pal.board);
  sc.fillRect(0, 0, sw, sh);
  // (two plank joints along it, the paint worn paler at the top, darker at the foot)
  const wear = sc.createLinearGradient(0, 0, 0, sh);
  wear.addColorStop(0, rgba('#fff4dc', lit ? 0.14 : 0.06));
  wear.addColorStop(0.5, rgba('#fff4dc', 0));
  wear.addColorStop(1, rgba('#1a0c06', 0.22));
  sc.fillStyle = wear;
  sc.fillRect(0, 0, sw, sh);
  sc.strokeStyle = rgba('#1a0c06', 0.3);
  sc.lineWidth = Math.max(1, 0.012 * u);
  for (const f of [0.34, 0.68]) {
    sc.beginPath();
    sc.moveTo(0, sh * f);
    sc.lineTo(sw, sh * f);
    sc.stroke();
  }
  // (an inked frame, a fine pinstripe of the lettering's colour inside it)
  sc.strokeStyle = tone(pal.ink);
  sc.lineWidth = 0.05 * u;
  sc.strokeRect(0.025 * u, 0.025 * u, sw - 0.05 * u, sh - 0.05 * u);
  sc.strokeStyle = rgba(tone(pal.letter), 0.7);
  sc.lineWidth = 0.014 * u;
  sc.strokeRect(0.07 * u, 0.07 * u, sw - 0.14 * u, sh - 0.14 * u);
  // the lettering: inked, its strokes outlined, filled in the sign's colour
  const fpx = em * u;
  sc.font = `bold ${fpx}px Georgia, serif`;
  sc.textAlign = 'center';
  sc.textBaseline = 'alphabetic';
  const met = sc.measureText(s.sign);
  const room = sw - 0.36 * u;
  const squeeze = Math.min(1, room / (met.width * 1.06));
  const cap = met.actualBoundingBoxAscent;
  sc.save();
  sc.translate(sw / 2, sh / 2 + cap / 2);
  sc.scale(squeeze, 1);
  sc.lineJoin = 'round';
  sc.strokeStyle = tone(pal.ink);
  sc.lineWidth = fpx * (pal.edge ?? 0.15);
  sc.strokeText(s.sign, 0, 0);
  sc.fillStyle = tone(pal.letter);
  sc.fillText(s.sign, 0, 0);
  sc.restore();
  // laid on the face, column by column (a device pixel wide; each a hair over its neighbour so no seam shows)
  const xAt = (z: number) => VPX + (X * K) / z;
  const zAt = (x: number) => (X * K) / (x - VPX);
  // (the scratch canvas runs left to right on the card: near to far on the left side, far to near on the right)
  const uAt = (z: number) => (s.side < 0 ? (z - za) / bl : (zb - z) / bl) * sw;
  const x0 = Math.min(xAt(za), xAt(zb));
  const x1 = Math.max(xAt(za), xAt(zb));
  const step = 1 / dpr;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (let xl = x0; xl < x1; xl += step) {
    const xr = Math.min(x1, xl + step);
    const ua = Math.max(0, Math.min(sw, uAt(zAt(xl))));
    const ub = Math.max(0, Math.min(sw, uAt(zAt(xr))));
    const zc = zAt((xl + xr) / 2);
    const top = gy(zc) - (y1 * K) / zc;
    const bot = gy(zc) - (y0 * K) / zc;
    ctx.drawImage(src, Math.min(ua, ub), 0, Math.max(0.01, Math.abs(ub - ua)), sh, xl, top, xr - xl + step * 0.4, bot - top);
  }
  // (its edge inked in the face's own lines: top and bottom run to the vanishing point, its ends stand upright)
  const P = (z: number, y: number): [number, number] => [xAt(z), gy(z) - (y * K) / z];
  ctx.beginPath();
  ctx.moveTo(...P(za, y0));
  ctx.lineTo(...P(zb, y0));
  ctx.lineTo(...P(zb, y1));
  ctx.lineTo(...P(za, y1));
  ctx.closePath();
  ctx.strokeStyle = tone(pal.ink);
  ctx.lineWidth = Math.max(1.2, 4 / za);
  ctx.lineJoin = 'miter';
  ctx.stroke();
  ctx.restore();
  // (the scratch canvases let go at once: nothing kept)
  src.width = src.height = 0;
  mcv.width = mcv.height = 0;
}
const ctxPath = (s: Store, P: (z: number, y: number) => [number, number]) => {
  const p = new Path2D();
  p.moveTo(...P(s.z0, 0));
  p.lineTo(...P(s.z1, 0));
  p.lineTo(...P(s.z1, s.h));
  p.lineTo(...P(s.z0, s.h));
  p.closePath();
  return p;
};
/** The alleys between the stores: the dark gap, its far wall in shade. Drawn first, behind the stores. */
function alleys(ctx: Ctx): void {
  for (const side of [-1, 1] as const) {
    const row = STORES.filter((q) => q.side === side).sort((a, b) => a.z0 - b.z0);
    for (let i = 0; i + 1 < row.length; i++) {
      const a = row[i];
      const b = row[i + 1];
      if (b.z0 - a.z1 < 0.05) continue;
      const X = side * EDGE;
      const hgt = Math.min(a.h, b.h);
      // (the next store's side wall, seen down the gap, and the ground of the alley)
      ctx.fillStyle = '#2a1a14';
      ctx.beginPath();
      ctx.moveTo(gx(X, a.z1), gy(a.z1));
      ctx.lineTo(gx(X, b.z0), gy(b.z0));
      ctx.lineTo(gx(X, b.z0), gy(b.z0) - (hgt * K) / b.z0);
      ctx.lineTo(gx(X, a.z1), gy(a.z1) - (hgt * K) / a.z1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#e8c890', 0.18);
      ctx.beginPath();
      ctx.moveTo(gx(X, a.z1), gy(a.z1));
      ctx.lineTo(gx(X, b.z0), gy(b.z0));
      ctx.lineTo(gx(X, b.z0), gy(b.z0) - (0.4 * K) / b.z0);
      ctx.lineTo(gx(X, a.z1), gy(a.z1) - (0.4 * K) / a.z1);
      ctx.closePath();
      ctx.fill();
    }
  }
}
/** The left-hand stores' shadow on the street at their feet (the sun's high on the left: a short band). */
function storeShade(ctx: Ctx): void {
  ctx.fillStyle = rgba('#3a1e10', 0.3);
  ctx.beginPath();
  ctx.moveTo(gx(-EDGE, 0.8), gy(0.8));
  ctx.lineTo(gx(-EDGE, 11), gy(11));
  ctx.lineTo(gx(-EDGE + BOARD + 0.28, 11), gy(11));
  ctx.lineTo(gx(-EDGE + BOARD + 0.28, 0.8), gy(0.8));
  ctx.closePath();
  ctx.fill();
}
/** The street: dust and hard-packed earth, wagon ruts running away to the mission, hoof prints, pebbles; darker and
 *  coarser near us; the heat shimmering on it far off. */
function street(ctx: Ctx, r: () => number): void {
  const box = { x: 0, y: HOR, w: W, h: H - HOR };
  surface(ctx, r, box, '#c8a47a', { vary: 0.6, cells: 5, mottle: 0.5, strokes: 0.3, strokeAng: 0, grain: 0.3, seed: 12 });
  const g = ctx.createLinearGradient(0, HOR, 0, H);
  g.addColorStop(0, rgba('#f0e0c8', 0.55));
  g.addColorStop(0.3, rgba('#d8b890', 0.1));
  g.addColorStop(1, rgba('#6a4a30', 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, HOR, W, H - HOR);
  // the ruts: two pairs of grooves running away, each a dark trough and a lit lip
  for (const X of [-0.62, -0.38, 0.4, 0.64]) {
    for (const [dx, col, a] of [
      [0, '#4a2a14', 0.5],
      [0.025, '#fff4e0', 0.35],
    ] as [number, string, number][]) {
      ctx.strokeStyle = rgba(col, a);
      ctx.beginPath();
      for (let z = 1; z <= 14; z *= 1.08) {
        ctx.lineWidth = Math.max(0.5, 18 / z);
        ctx.lineTo(gx(X + dx + Math.sin(z * 1.3) * 0.01, z), gy(z));
      }
      ctx.stroke();
    }
  }
  // a steer's skull by the right-hand rut, bleached, its shadow hard
  {
    const kx = 430;
    const ky = 470;
    ctx.fillStyle = rgba('#4a2810', 0.4);
    ctx.beginPath();
    ctx.ellipse(kx + 16, ky + 8, 30, 6, 0.1, 0, Math.PI * 2);
    ctx.fill();
    const sk = ctx.createLinearGradient(kx - 20, ky - 20, kx + 20, ky + 10);
    sk.addColorStop(0, '#fffaf0');
    sk.addColorStop(1, '#c8b49a');
    ctx.fillStyle = sk;
    ctx.beginPath();
    ctx.moveTo(kx - 10, ky - 10);
    ctx.quadraticCurveTo(kx, ky - 16, kx + 10, ky - 10);
    ctx.lineTo(kx + 7, ky + 8);
    ctx.quadraticCurveTo(kx, ky + 13, kx - 7, ky + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(kx - 9, ky - 9);
    ctx.quadraticCurveTo(kx - 26, ky - 14, kx - 32, ky - 26);
    ctx.moveTo(kx + 9, ky - 9);
    ctx.quadraticCurveTo(kx + 26, ky - 14, kx + 32, ky - 26);
    ctx.stroke();
    ctx.fillStyle = '#3a2418';
    ctx.beginPath();
    ctx.ellipse(kx - 4.5, ky - 4, 2.6, 3.2, 0.3, 0, Math.PI * 2);
    ctx.ellipse(kx + 4.5, ky - 4, 2.6, 3.2, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // hoof prints and wheel scuffs, pebbles, a little scrub at the edges
  for (let i = 0; i < 160; i++) {
    const z = 1 + r() ** 1.4 * 10;
    const X = (r() - 0.5) * 3.2;
    const x = gx(X, z);
    const y = gy(z);
    const s = 7 / z + r() * 2 / z;
    if (r() < 0.6) {
      ctx.fillStyle = rgba('#5a3a20', 0.3);
      ctx.beginPath();
      ctx.ellipse(x, y, s * 1.4, s * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#fff0d8', 0.25);
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.3, s * 1.2, s * 0.3, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = mix('#8a6a4a', '#e8d4b4', r());
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.6, s * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // the heat over the street far off: pale wavering bands
  for (let i = 0; i < 6; i++) {
    const y = HOR + 4 + i * 5;
    ctx.fillStyle = rgba('#f8f0e4', 0.18 - i * 0.02);
    ctx.fillRect(0, y, W, 2);
  }
}

// ——— the feet ———

/** A foot in its hat (its leg short, the hat on top) with a holster at its ankle; painted once, its sole's contact at
 *  (0, 0). Lit from high ahead: its top edges caught, its front in the shade of the brim. */
const footCache = C.map<string, { img: HTMLCanvasElement; ox: number; oy: number }>();
const HAT_W = FW * 1.3;
function footImg(i: number): { img: HTMLCanvasElement; ox: number; oy: number } {
  const f = FEET[i];
  const got = footCache.get(f.id);
  if (got) return got;
  const res = 2;
  const cw = FW * 1.8;
  const ch = FW * 2.9;
  const [c, x] = makeCanvas(cw * res, ch * res);
  x.scale(res, res);
  const ox = cw / 2;
  const oy = ch - 6;
  x.translate(ox, oy);
  drawFigure(x, f.id, STANCES.rest, 0, 0, FW, { leg: 90 });
  // the leg cut where the hat sits
  const top = -FW * 1.62;
  x.save();
  x.globalCompositeOperation = 'destination-out';
  x.fillRect(-cw, -ch, cw * 2, top + ch);
  x.restore();
  // the holster on its gun belt round the ankle
  const ay = -FW * 0.86;
  x.fillStyle = '#4a2a16';
  x.fillRect(-FW * 0.4, ay - 4, FW * 0.8, 7);
  x.fillStyle = '#c8a060';
  for (let k = 0; k < 5; k++) x.fillRect(-FW * 0.32 + k * FW * 0.15, ay - 3, 3, 5);
  x.fillStyle = '#5a3218';
  x.beginPath();
  x.moveTo(FW * 0.28, ay + 2);
  x.lineTo(FW * 0.46, ay + 2);
  x.lineTo(FW * 0.42, ay + FW * 0.36);
  x.lineTo(FW * 0.3, ay + FW * 0.36);
  x.closePath();
  x.fill();
  x.fillStyle = '#2a2a30';
  x.fillRect(FW * 0.31, ay - 6, 7, 9);
  const out = { img: rimLit(c, [{ from: [0.3, -1], col: '#fff4d8', w: 4, soft: 1.5, a: 0.8 }]) as HTMLCanvasElement, ox: ox * res, oy: oy * res };
  footCache.set(f.id, out);
  return out;
}
/** A cowboy hat: its brim (curled up at the sides), its crown creased down the middle, its band; lit from above. */
function hat(ctx: Ctx, col: string, w0: number): void {
  const bw = w0;
  ctx.fillStyle = mix(col, '#000000', 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, bw * 0.5, bw * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -bw * 0.5, 0, 0);
  g.addColorStop(0, mix(col, '#fff0d8', 0.35));
  g.addColorStop(1, col);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.5, -bw * 0.02);
  ctx.quadraticCurveTo(-bw * 0.42, -bw * 0.12, -bw * 0.26, -bw * 0.06);
  ctx.bezierCurveTo(-bw * 0.3, -bw * 0.42, -bw * 0.12, -bw * 0.46, 0, -bw * 0.38);
  ctx.bezierCurveTo(bw * 0.12, -bw * 0.46, bw * 0.3, -bw * 0.42, bw * 0.26, -bw * 0.06);
  ctx.quadraticCurveTo(bw * 0.42, -bw * 0.12, bw * 0.5, -bw * 0.02);
  ctx.quadraticCurveTo(0, bw * 0.08, -bw * 0.5, -bw * 0.02);
  ctx.fill();
  ctx.fillStyle = mix(col, '#000000', 0.55);
  ctx.fillRect(-bw * 0.26, -bw * 0.12, bw * 0.52, bw * 0.06);
  ctx.strokeStyle = rgba('#fff4e0', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.2, -bw * 0.4);
  ctx.quadraticCurveTo(0, -bw * 0.44, bw * 0.2, -bw * 0.4);
  ctx.stroke();
}

/** A foot at its moment: standing (its toes twitching), knocked over (onto its side, the way it was hit), its hat in the
 *  air or on it; its hard little shadow under it. */
function drawFoot(ctx: Ctx, i: number, t: number): void {
  const f = FEET[i];
  const s = footAt(i, t);
  const fi = footImg(i);
  const x = gx(f.X, ROW_Z);
  const y = gy(ROW_Z);
  const k = K / ROW_Z / 96;
  const side = i < 2 ? -1 : i > 2 ? 1 : i % 2 ? 1 : -1;
  const rot = side * s.fall * 1.5;
  // its shadow: hard, cast away from us up the street and a little right (the sun's behind us, high on the left)
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, 0.55, -0.32, 0, 0);
  ctx.rotate(rot);
  ctx.scale(k, k);
  ctx.globalAlpha *= 0.38;
  ctx.drawImage(shadowOf(fi.img), -fi.ox / 2, -fi.oy / 2, fi.img.width / 2, fi.img.height / 2);
  ctx.restore();
  ctx.fillStyle = rgba('#2a1408', 0.5);
  ctx.beginPath();
  ctx.ellipse(x + side * Math.abs(s.fall) * FW * k * 0.7, y + 1, FW * k * (0.42 + Math.abs(s.fall) * 0.5), FW * k * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x + side * s.jolt * 3, y);
  ctx.rotate(rot);
  ctx.scale(k * (1 + s.twitch * 0.02), k * (1 - s.twitch * 0.03));
  ctx.drawImage(fi.img, -fi.ox / 2, -fi.oy / 2, fi.img.width / 2, fi.img.height / 2);
  // its hat, on it (the brim's shadow on its leg)
  if (s.hat <= 0) {
    ctx.translate(0, -FW * 1.54);
    ctx.fillStyle = rgba('#2a1408', 0.4);
    ctx.beginPath();
    ctx.ellipse(2, 6, HAT_W * 0.36, HAT_W * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    hat(ctx, f.hat, HAT_W);
  }
  ctx.restore();
  // its hat flying: up off it, tumbling end over end, down beside it (its shadow on the street under it)
  if (s.hat > 0) {
    const u = s.hat;
    // (the outer two's hats land a little nearer them: short of the boardwalk)
    const hx = x + side * u * FW * k * (i === 0 || i === 4 ? 1.35 : 1.7);
    const hy = y - FW * 1.54 * k - Math.sin(u * Math.PI) * 80 * k + u * FW * 1.45 * k;
    ctx.fillStyle = rgba('#3a2010', 0.3 * (0.4 + 0.6 * u));
    ctx.beginPath();
    ctx.ellipse(hx + 10, y - 4, HAT_W * k * 0.4, HAT_W * k * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(side * u * 0.8);
    ctx.scale(k, k * Math.cos(u * Math.PI * 2.5));
    hat(ctx, f.hat, HAT_W);
    ctx.restore();
  }
}

/** A dark copy of an image (a cast shadow). */
const shadowCache = C.map<HTMLCanvasElement, HTMLCanvasElement>();
function shadowOf(img: HTMLCanvasElement): HTMLCanvasElement {
  const got = shadowCache.get(img);
  if (got) return got;
  // (a hard shadow, small and squashed: a quarter of the image's texels is plenty)
  const [c, x] = makeCanvas(Math.ceil(img.width / 4), Math.ceil(img.height / 4));
  x.drawImage(img, 0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#3a2010';
  x.fillRect(0, 0, c.width, c.height);
  shadowCache.set(img, c);
  return c;
}

// ——— the slice ———

/** The last slice from behind: a great wedge standing on its crust, tip up; its baked underside towards us (toasted,
 *  floured, blistered dark), the cheese drooping over its edges, pepperoni peeking; a gun belt slung round it, the
 *  holster on its right towards the five; the sun ahead rimming its edges gold. Painted once. */
const SLICE_BOX = { x: SLICE.x - SLICE.half - 30, y: SLICE.tip - 30, w: SLICE.half * 2 + 90, h: H - SLICE.tip + 60 };
function sliceImg(): HTMLCanvasElement {
  const b = SLICE_BOX;
  const [c, x] = makeCanvas(b.w, b.h);
  x.translate(-b.x, -b.y);
  const { x: sx, base, tip, half } = SLICE;
  const body = new Path2D();
  body.moveTo(sx - half, base - 40);
  body.quadraticCurveTo(sx - half * 0.55, (base + tip) * 0.5, sx - 6, tip + 8);
  body.quadraticCurveTo(sx, tip - 2, sx + 6, tip + 8);
  body.quadraticCurveTo(sx + half * 0.55, (base + tip) * 0.5, sx + half, base - 40);
  body.lineTo(sx + half, base);
  body.lineTo(sx - half, base);
  body.closePath();
  // the underside: toasted brown, in the shade (the sun's ahead), warmer near the crust
  const g = x.createLinearGradient(0, tip, 0, base);
  g.addColorStop(0, '#e0a868');
  g.addColorStop(0.6, '#c08448');
  g.addColorStop(1, '#8a5a2c');
  x.fillStyle = g;
  x.fill(body);
  x.save();
  x.clip(body);
  const r = rng(51);
  // flour dusting and dark blisters
  for (let i = 0; i < 220; i++) {
    const px = sx + (r() - 0.5) * half * 2;
    const py = tip + r() * (base - tip);
    x.fillStyle = r() < 0.5 ? rgba('#f0e0c0', 0.12 + r() * 0.12) : rgba('#2a1408', 0.3 + r() * 0.3);
    x.beginPath();
    x.ellipse(px, py, 1 + r() * 4, 1 + r() * 2.5, r() * 3, 0, Math.PI * 2);
    x.fill();
  }
  texture(x, 'wood', (m) => m.fill(body), { x: sx - half, y: tip, w: half * 2, h: base - tip }, { blend: 'soft-light', alpha: 0.45, scale: 80 });
  // the shade deeper down its middle, its edges turned to the light
  const sg = x.createLinearGradient(sx - half, 0, sx + half, 0);
  sg.addColorStop(0, rgba('#fff0c8', 0.3));
  sg.addColorStop(0.35, rgba('#000000', 0));
  sg.addColorStop(0.7, rgba('#2a1206', 0.3));
  sg.addColorStop(1, rgba('#2a1206', 0.5));
  x.fillStyle = sg;
  x.fillRect(sx - half, tip, half * 2, base - tip);
  x.restore();
  // its underside's bake: bubbles risen dark, char spots, a paler dusting
  for (let i = 0; i < 70; i++) {
    const u = r();
    const py = tip + 30 + u * (base - 80 - tip);
    const wd = half * ((py - tip) / (base - tip)) * 0.85;
    const px = sx + (r() - 0.5) * 2 * wd;
    const rr = 2 + r() * 6;
    const bg = x.createRadialGradient(px - rr * 0.3, py - rr * 0.3, 0, px, py, rr);
    bg.addColorStop(0, rgba('#3a1a08', 0.55));
    bg.addColorStop(0.6, rgba('#6a3814', 0.3));
    bg.addColorStop(1, rgba('#6a3814', 0));
    x.fillStyle = bg;
    x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
  }
  // pepperoni on its top, peeking out past its edges
  for (const [u, s, rr] of [
    [0.3, 1, 13],
    [0.55, -1, 16],
    [0.72, 1, 18],
    [0.45, 1, 12],
  ] as [number, number, number][]) {
    const ex = sx + s * half * (0.06 + u * 0.92) * 0.98;
    const ey = tip + u * (base - 40 - tip);
    const pg = x.createRadialGradient(ex - s * 3, ey - 3, 1, ex, ey, rr);
    pg.addColorStop(0, '#e05038');
    pg.addColorStop(0.7, '#a82418');
    pg.addColorStop(1, '#6a1008');
    x.fillStyle = pg;
    x.beginPath();
    x.arc(ex + s * rr * 0.35, ey, rr, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = rgba('#3a0804', 0.5);
    x.beginPath();
    x.arc(ex + s * rr * 0.35 + s * 2, ey + 2, rr * 0.3, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = rgba('#ffd8c0', 0.7);
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(ex + s * rr * 0.35, ey, rr - 1.5, -2.4, -1.2);
    x.stroke();
  }
  // the cheese's edge along both flanks: a bead of melted cheese where the top meets the edge, lit
  for (const s2 of [-1, 1]) {
    x.strokeStyle = '#f0b838';
    x.lineWidth = 6;
    x.lineCap = 'round';
    x.beginPath();
    for (let k = 0; k <= 30; k++) {
      const u = k / 30;
      const yy = tip + 8 + u * (base - 50 - tip);
      const hw = half * (1 - Math.pow(1 - (yy - tip) / (base - 40 - tip), 1)) ;
      const xx = sx + s2 * (hw * 0.98 + 2 + Math.sin(u * 23) * 1.5);
      if (k === 0) x.moveTo(xx, yy);
      else x.lineTo(xx, yy);
    }
    x.stroke();
    x.strokeStyle = rgba('#fff2b8', 0.8);
    x.lineWidth = 2;
    x.stroke();
  }
  // the cheese drooping over its edges: drips of orange-gold, sunlit
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const u = 0.18 + k * 0.14;
      const ex = sx + s * half * (0.06 + u * 0.92) * (0.9 + 0.1 * Math.sin(k));
      const ey = tip + u * (base - 40 - tip);
      const len = 14 + ((k * 7) % 5) * 7;
      x.fillStyle = '#f4c040';
      x.beginPath();
      x.moveTo(ex - s * 4, ey - 8);
      x.quadraticCurveTo(ex + s * 7, ey, ex + s * 2, ey + len);
      x.arc(ex + s * 0.5, ey + len, 4, 0, Math.PI);
      x.quadraticCurveTo(ex - s * 5, ey + 4, ex - s * 9, ey - 6);
      x.fill();
      x.fillStyle = rgba('#fff4c0', 0.7);
      x.fillRect(ex + s * 1, ey, 1.5, len * 0.6);
    }
  }
  // the crust along its foot: thick, golden, blistered
  const cg = x.createLinearGradient(0, base - 60, 0, base);
  cg.addColorStop(0, '#d89048');
  cg.addColorStop(0.5, '#a86028');
  cg.addColorStop(1, '#5a3014');
  x.fillStyle = cg;
  x.beginPath();
  x.moveTo(sx - half - 6, base - 34);
  x.quadraticCurveTo(sx, base - 70, sx + half + 6, base - 34);
  x.lineTo(sx + half + 8, base);
  x.lineTo(sx - half - 8, base);
  x.closePath();
  x.fill();
  for (let i = 0; i < 30; i++) {
    const px = sx + (r() - 0.5) * half * 2;
    x.fillStyle = rgba(r() < 0.5 ? '#3a1a08' : '#ffd890', 0.35);
    x.beginPath();
    x.ellipse(px, base - 40 + r() * 30, 2 + r() * 5, 1 + r() * 3, 0, 0, Math.PI * 2);
    x.fill();
  }
  // the gun belt slung round it, and the holster on its right
  const by = base - 150;
  x.strokeStyle = '#3a1e0e';
  x.lineWidth = 16;
  x.beginPath();
  x.moveTo(sx - half * 0.8, by - 10);
  x.quadraticCurveTo(sx, by + 14, sx + half * 0.82, by - 6);
  x.stroke();
  x.fillStyle = '#d8b060';
  for (let k = 0; k < 9; k++) {
    const u = k / 8;
    const bx = sx - half * 0.7 + u * half * 1.4;
    const byy = by - 10 + Math.sin(u * Math.PI) * 13;
    x.fillRect(bx - 2, byy - 5, 4, 9);
  }
  x.fillStyle = '#4a2612';
  x.beginPath();
  x.moveTo(sx + half * 0.72, by - 6);
  x.lineTo(sx + half * 0.98, by - 2);
  x.lineTo(sx + half * 0.92, by + 56);
  x.lineTo(sx + half * 0.74, by + 52);
  x.closePath();
  x.fill();
  x.fillStyle = '#2a2a30';
  x.fillRect(sx + half * 0.76, by - 18, 14, 16);
  // (the crust's lit top edge and its shade under; the belt's leather catching the light)
  x.strokeStyle = rgba('#ffe0a8', 0.7);
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(sx - half - 6, base - 35);
  x.quadraticCurveTo(sx, base - 71, sx + half + 6, base - 35);
  x.stroke();
  const lit = rimLit(c, [
    { from: [-0.6, -1], col: '#fff4d8', w: 4, soft: 1.8, a: 0.85 },
    { from: [1, 0.2], col: '#5a6a9a', w: 3, soft: 1.5, a: 0.35 },
  ]) as HTMLCanvasElement;
  return lit;
}

/** The slice's long shadow, cast up the street away from us (the sun's behind), its tip reaching the five. */
function sliceShadow(ctx: Ctx): void {
  const { x: sx, base, half } = SLICE;
  const tipX = gx(0.35, ROW_Z - 0.15);
  const tipY = gy(ROW_Z - 0.15);
  ctx.save();
  ctx.filter = 'blur(1.5px)';
  ctx.fillStyle = rgba('#4a2810', 0.5);
  ctx.beginPath();
  ctx.moveTo(sx - half * 0.95, base - 34);
  ctx.quadraticCurveTo((sx + tipX) / 2 - 40, (base + tipY) / 2, tipX - 3, tipY);
  ctx.lineTo(tipX + 3, tipY);
  ctx.quadraticCurveTo((sx + tipX) / 2 + 60, (base + tipY) / 2 + 10, sx + half * 0.95, base - 34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ——— the draw, the smoke, the dust, the tumbleweed ———

/** The draw: too fast to see; a white after-image of it sweeping from its holster across at them, fading. */
function drawFlash(ctx: Ctx, t: number): void {
  const k = (t - T.draw) / 0.5;
  if (k <= 0 || k >= 1) return;
  const hx = SLICE.x + SLICE.half * 0.86;
  const hy = SLICE.base - 160;
  const a = (1 - k) ** 1.8;
  ctx.save();
  // (the flash: the whole street white for an instant)
  const fl = Math.max(0, 1 - (t - T.draw) / 0.07);
  if (fl > 0) {
    ctx.fillStyle = rgba('#fffcf0', 0.45 * fl);
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, hx + 10, hy - 6, 60, '#fffbe8', 0.7 * a);
  // the after-image: thin ghosts of the draw, an arc up out of the holster and level (too fast to see)
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const ang = -1.6 + i * 0.34;
    ctx.strokeStyle = rgba('#fffef4', (0.2 + 0.15 * i) * a);
    ctx.lineWidth = 2.2 - i * 0.2;
    ctx.beginPath();
    ctx.arc(hx - 6, hy + 10, 34, ang, ang + 0.26);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#fffef4', 0.7 * a);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx + 26, hy - 8);
  ctx.lineTo(hx + 26 + 90 * (1 - k * 0.6), hy - 20 - 40 * (1 - k * 0.6));
  ctx.stroke();
  ctx.restore();
}
/** Smoke curling up off its tip, like a barrel after the shot. */
function tipSmoke(ctx: Ctx, t: number, puffs: HTMLCanvasElement[]): void {
  const age = t - T.hit;
  if (age <= 0 || age > 2.6) return;
  for (let i = 0; i < 8; i++) {
    const u = sat(age / 2.6 - i * 0.04);
    const x = SLICE.x + Math.sin(age * 2 + i) * 8 * u + i * 2;
    const y = SLICE.tip - 8 - u * 120 - i * 6;
    const s = 12 + u * 40;
    ctx.globalAlpha = 0.35 * (1 - u) * sat(age * 4) * (1 - sstep(2.2, 2.6, age));
    ctx.drawImage(puffs[i % puffs.length], x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}
/** Dust kicked up where they land. */
function dust(ctx: Ctx, t: number, puffs: HTMLCanvasElement[]): void {
  const age = t - T.hit - 0.4;
  if (age <= 0 || age > 2) return;
  FEET.forEach((f, i) => {
    const side = i < 2 ? -1 : i > 2 ? 1 : i % 2 ? 1 : -1;
    const x = gx(f.X, ROW_Z) + side * 30;
    const y = gy(ROW_Z);
    for (let k = 0; k < 3; k++) {
      const s = 30 + age * 40 + k * 10;
      ctx.globalAlpha = 0.6 * (1 - age / 2) * sat(age * 6);
      ctx.drawImage(puffs[(i + k) % puffs.length], x - s / 2 + (k - 1) * 14 + side * age * 10, y - s * 0.7 - age * 8, s, s * 0.8);
    }
  });
  ctx.globalAlpha = 1;
}
const weedCache = C.slot<HTMLCanvasElement>();
/** A tumbleweed: a ball of dry twigs, painted once. */
function weed(): HTMLCanvasElement {
  if (weedCache.v) return weedCache.v;
  const [c, x] = makeCanvas(120, 120);
  const r = rng(9);
  x.translate(60, 60);
  for (let i = 0; i < 90; i++) {
    const a0 = r() * Math.PI * 2;
    const r0 = r() * 40;
    x.strokeStyle = mix('#7a5a32', '#d8b880', r());
    x.lineWidth = 1 + r() * 1.2;
    x.beginPath();
    x.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
    const a1 = a0 + (r() - 0.5) * 2;
    x.quadraticCurveTo(Math.cos(a1) * 50, Math.sin(a1) * 50, Math.cos(a0 + 1.5) * (30 + r() * 20), Math.sin(a0 + 1.5) * (30 + r() * 20));
    x.stroke();
  }
  weedCache.v = c;
  return c;
}
/** The tumbleweed bowling across the street in front of the five, bouncing (it comes in at 0.2 s, out at 3.6 s). */
function tumbleweed(ctx: Ctx, t: number): void {
  const u = (((t - 0.2) % LOOP) + LOOP) % LOOP / 3.4;
  if (u >= 1) return;
  const z = WEED_Z;
  // (out of the left-hand alley and into the right-hand one: hidden where the storefronts stand in front of it)
  const x = gx(-EDGE - 0.4 + u * (2 * EDGE + 0.8), z);
  const s = 70 / z * 1.5;
  ctx.save();
  ctx.beginPath();
  ctx.rect(gx(-EDGE, z), 0, gx(EDGE, z) - gx(-EDGE, z), H);
  ctx.clip();
  const y = gy(z) - s * 0.45 - Math.abs(Math.sin(u * Math.PI * 5)) * 22;
  // its shadow
  ctx.fillStyle = rgba('#3a2010', 0.3);
  ctx.beginPath();
  ctx.ellipse(x, gy(z) + 2, s * 0.4, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(u * Math.PI * 8);
  ctx.drawImage(weed(), -s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.restore();
}

/** The clock's minute hand ticking up to twelve, and the doves going up off the tower as it strikes. */
function clockAndDoves(ctx: Ctx, t: number): void {
  const cx = TOWER.x;
  const cy = TOWER.base - TOWER.h + 50;
  // (the minute hand: a minute to twelve, ticking on at the strike, and back under the next loop's haze)
  const to12 = t < T.strike ? -0.1 : t < T.up0 ? 0 : -0.1 * sstep(T.up0, LOOP, t);
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(to12 * Math.PI * 2) * 7.5, cy - Math.cos(to12 * Math.PI * 2) * 7.5);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(to12 * 0.08) * 5, cy - 5);
  ctx.stroke();
  // (the bell swinging in its arch as it strikes)
  const sw = t > T.strike && t < T.strike + 1.2 ? Math.sin((t - T.strike) * 14) * 0.5 * (1 - (t - T.strike) / 1.2) : 0;
  ctx.save();
  ctx.translate(cx, TOWER.base - TOWER.h + 13);
  ctx.rotate(sw);
  ctx.fillStyle = '#a87a3a';
  ctx.beginPath();
  ctx.moveTo(-5, 12);
  ctx.quadraticCurveTo(-5, 2, 0, 1);
  ctx.quadraticCurveTo(5, 2, 5, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the doves
  const age = t - T.strike - 0.05;
  if (age > 0 && age < 2.2) {
    for (let i = 0; i < 6; i++) {
      const a = age - i * 0.05;
      if (a <= 0) continue;
      const x = cx + (i - 2.5) * 6 + a * (30 + i * 14) * (i % 2 ? 1 : 0.6);
      const y = TOWER.base - TOWER.h + 10 - a * (60 + i * 10) + a * a * 4;
      const flap = Math.sin(a * 30 + i) * 0.8;
      ctx.fillStyle = rgba('#fffaf0', sat((2.2 - age) / 0.5));
      ctx.beginPath();
      ctx.ellipse(x, y, 2.6, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba('#fffaf0', sat((2.2 - age) / 0.5));
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 3 * flap);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 6, y - 3 * flap);
      ctx.stroke();
    }
  }
}
/** The heat shimmering over the far street: pale bands wavering across it. */
function shimmer(ctx: Ctx, t: number): void {
  ctx.save();
  // (only over the far street, in the gap between the stores at its end)
  ctx.beginPath();
  ctx.rect(gx(-EDGE, 11), 0, gx(EDGE, 11) - gx(-EDGE, 11), H);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const y = HOR + 6 + i * 6;
    ctx.strokeStyle = rgba('#fff4e0', 0.07);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 14) ctx.lineTo(x, y + Math.sin(x * 0.05 + t * w(2.2) + i) * 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

/** The wind that brings the tumbleweed never drops: ribbons of sand skating down the street from the left all
 *  through the loop, low and quick, each a run of thin drifts with grains bouncing along under it, a whole crossing a
 *  loop, only on the street between the boardwalks (fading in and out where they meet them), the far ones smaller
 *  and fainter in the haze. Those beyond the five go behind them, the near ones in front (and under the slice). */
const TAU = Math.PI * 2;
/** The street's edge: the boardwalks' inner edge (they run out from the storefronts at EDGE). */
const WALK = EDGE - 0.3;
const SAND = [
  { z: 7.5, ph: 0.1, lift: 1 },
  { z: 5.2, ph: 0.55, lift: 2 },
  { z: 4.3, ph: 0.3, lift: 1 },
  { z: 2.7, ph: 0.8, lift: 3 },
  { z: 2.2, ph: 0.05, lift: 2 },
  { z: 1.6, ph: 0.45, lift: 4 },
];
function sand(ctx: Ctx, t: number, puffs: HTMLCanvasElement[], near: boolean): void {
  const p = t / LOOP;
  SAND.forEach((d, i) => {
    if (d.z < ROW_Z !== near) return;
    const k = 3.2 / d.z;
    const len = 200 * k;
    const u = (p + d.ph) % 1;
    // (only on the street: between the boardwalks at its depth, fading where it meets them; it crosses that once a
    // loop, so the far ones go slower across the card, as they would)
    const xl = gx(-WALK, d.z);
    const xr = gx(WALK, d.z);
    const x0 = xl - 20 * k + u * (xr - xl + len + 40 * k);
    const y0 = gy(d.z) - d.lift * k;
    const haze = Math.min(1, 0.45 + 0.6 * k);
    const edge = (x: number) => sat((x - xl) / (30 * k)) * sat((xr - x) / (30 * k));
    ctx.save();
    ctx.beginPath();
    ctx.rect(xl, 0, xr - xl, H);
    ctx.clip();
    // the drifts: thin, long, rippling, thickest at their head and trailing away behind
    for (let j = 0; j < 5; j++) {
      const f = j / 4;
      const x = x0 - f * len * 0.8;
      const y = y0 - Math.sin(TAU * (p * 3 + f * 0.8 + i * 0.3)) * 3 * k;
      const sw = (88 - f * 24) * k;
      const sh = (12 + 6 * Math.sin(TAU * (p * 2 + f + i * 0.21))) * k;
      ctx.globalAlpha = 0.75 * haze * (1 - f * 0.6) * edge(x);
      ctx.drawImage(puffs[(i + j) % puffs.length], x - sw / 2, y - sh * 0.8, sw, sh);
    }
    // the grains under it, hopping
    for (let j = 0; j < 22; j++) {
      const f = ((j * 0.37 + i * 0.13) % 1) * 0.9;
      const x = x0 - f * len + Math.sin(j * 4.1) * 10 * k;
      const hop = Math.abs(Math.sin(TAU * (p * (4 + (j % 3)) + j * 0.29))) * 5 * k;
      const y = gy(d.z) - hop + Math.cos(j * 2.7) * 2 * k;
      ctx.globalAlpha = (0.5 + 0.4 * (j % 2)) * haze * (1 - f) * edge(x);
      ctx.fillStyle = j % 3 ? '#f4e2c0' : '#8a6438';
      ctx.fillRect(x, y, Math.max(2, 2.2 * k), Math.max(1.5, 1.6 * k));
    }
    ctx.restore();
  });
  ctx.globalAlpha = 1;
}

/** A dust devil out on the far flat beyond the mission, twisting all the time, wandering a little back and forth. */
function devil(ctx: Ctx, t: number, puffs: HTMLCanvasElement[]): void {
  const p = t / LOOP;
  // (in the gap at the street's far end, left of the mission: the stores hide the flat either side)
  const bx = 262 + Math.sin(TAU * p) * 5;
  const by = HOR + 3;
  const h = 44;
  ctx.save();
  ctx.lineCap = 'round';
  // (its foot: a scuff of dust spreading on the ground)
  ctx.fillStyle = rgba('#d8c09a', 0.22);
  ctx.beginPath();
  ctx.ellipse(bx, by, 11, 2.4, 0, 0, TAU);
  ctx.fill();
  // (its body: a column of dust, thin at the foot, spreading and thinning up it, churning)
  for (let j = 0; j < 20; j++) {
    const v = j / 19;
    const cx = bx + v * 9 + Math.sin(TAU * (p * 2 + v * 0.6)) * 3 * v;
    const cy = by - v * h;
    const rx = 4 + v * v * 16;
    ctx.globalAlpha = 0.5 * (1 - v * 0.55);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.62);
    ctx.rotate(TAU * (p * 12 + j * 0.37));
    ctx.drawImage(puffs[j % puffs.length], -rx * 1.3, -rx * 1.3, rx * 2.6, rx * 2.6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // (its funnel: rings of sand whipping round, wider and fainter up it, leaning with the wind, its top bending)
  for (let j = 0; j < 24; j++) {
    const v = j / 23;
    const cx = bx + v * 9 + Math.sin(TAU * (p * 2 + v * 0.6)) * 3 * v;
    const cy = by - v * h;
    const rx = 3 + v * v * 15;
    const a0 = TAU * (p * 24 + v * 1.7);
    ctx.strokeStyle = rgba(j % 2 ? '#e8d2aa' : '#a88458', 0.32 * (1 - v * 0.7));
    ctx.lineWidth = 1.8 - v * 0.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 0.22, 0, a0, a0 + Math.PI * 1.1);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the still ———

const STILL_T = T.hit + 0.06;
function stillMoment(ctx: Ctx): void {
  const t = STILL_T;
  for (let i = 0; i < FEET.length; i++) drawFoot(ctx, i, t);
  drawFlash(ctx, T.draw + 0.1);
}

// ——— the card ———

export const LAST_SLICE_CARD: CardSceneSpec = {
  id: 'lastslice',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 330, y: 200, r: 110 },
  budget: 5.25 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: HOR + 10 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'mission', depth: 1, box: { x: TOWER.x - 70, y: TOWER.base - TOWER.h - 30, w: 140, h: TOWER.h + 40 }, draw: (ctx, r) => mission(ctx, r) },
    // (the street and its stores: one layer, at one depth)
    {
      id: 'street',
      depth: 0.6,
      // (from just under the card's top: the tallest storefront's top, where the card's edge cuts it, is below 18)
      box: { x: 0, y: 18, w: W, h: H - 18 },
      draw: (ctx, r) => {
        street(ctx, r);
        storeShade(ctx);
        alleys(ctx);
        for (const s of [...STORES].sort((a, b) => b.z0 - a.z0)) store(ctx, r, s);
        sliceShadow(ctx);
      },
    },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 90, y: 60, w: 470, h: 380 }, draw: (ctx) => stillMoment(ctx) },
    // the slice (a sprite the still shows; live, the top drawing lays it over the feet and the tumbleweed)
    { id: 'slice', depth: 0.2, motion: 'sprite', box: SLICE_BOX, draw: (ctx) => ctx.drawImage(sliceImg(), SLICE_BOX.x, SLICE_BOX.y) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.05, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.4, '#1a0c04', 0.5),
};

registerCardScene(LAST_SLICE_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  const slice = k.sprite('slice');
  slice.visible = k.calm;
  const sliceI = k.image('slice');
  const smoke = billows('#c8c0b8', true);
  const dustP = billows('#d8b890', true);
  // (the blown sand: lit pale by the noon sun)
  const sandP = billows('#fff0d4', true);
  // (the dust devil's column, darker against the far mesa)
  const devilP = billows('#a88458', true);
  let t = 0;
  return {
    loop: LOOP,
    // (what it paints for itself, a slice at a time in idle moments before it first moves: src/ui/cardArt.ts)
    *prepare() {
      for (let i = 0; i < FEET.length; i++) {
        footImg(i);
        yield;
      }
    },
    update(_dt, time) {
      moment.visible = k.calm;
      slice.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      shimmer(ctx, t);
      ctx.save();
      // (the clock and its doves move with the mission, far off; the dust devil out on the flat)
      ctx.translate(...k.shift(1).map((v, j) => v - k.shift(0.45)[j]) as [number, number]);
      devil(ctx, t, devilP);
      clockAndDoves(ctx, t);
      ctx.restore();
      sand(ctx, t, sandP, false);
      for (let i = 0; i < FEET.length; i++) drawFoot(ctx, i, t);
      dust(ctx, t, dustP);
      tumbleweed(ctx, t);
      sand(ctx, t, sandP, true);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.2));
      ctx.drawImage(sliceI.img, sliceI.box.x, sliceI.box.y, sliceI.box.w, sliceI.box.h);
      drawFlash(ctx, t);
      tipSmoke(ctx, t, smoke);
      ctx.restore();
    },
  };
});
