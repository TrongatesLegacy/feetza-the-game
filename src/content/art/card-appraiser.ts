// The Appraiser's card (Legendary: full art, layered, tilting). The concept gate's pick (selling run 2, AP1 "Lot 25"):
// an auction saleroom at night, seen from high over the auctioneer's rostrum. On the far wall hangs a split-flap price
// board in a brass frame ringed with bulbs, the card's one light: under its LOT 25 plate the flaps clatter up the bids
// (60, 75, 90), reach 100 where a brass PAID marker stands on the gauge beneath them, and run on past it to 125 into
// the gauge's jade zone (sales pay more than you paid, up to 125%). The lot, a collector's peel with its LOT 25 tag,
// stands small on a velvet turntable off to the right in a spotlight; numbered paddles rise from the dark rows as the
// bids come in. The auctioneer's gavel, big and soft in the near corner, lifts and comes down on its block: SOLD
// flashes jade on the board, glints fly off the peel. The turntable turns the lot away, a gold glow at its back (the
// next lot, which the sold one's levels pass on to), the flaps clear, and the next lot turns in.
//
// Lit with the kit's lighting pass (keyLight): the board is the light, its bulbs and its amber flaps; the panelled room
// and its gilt paintings fall away into a plum dark round it; every form near it rimmed in its amber, a cool spot from
// the top right on the lot. No feet (the story needs none).
//
// Far to near: the room (the wall, its paintings, the floor; still), the spot's shaft (a sprite of light), the board
// (still: its frame, bulbs, blank flaps and gauge; its characters, needle, SOLD lamp and jade zone are drawn live), the
// turntable (still) and the lot on it (a sprite: it turns), the paddles (sprites: they rise), the chair rows (still),
// the rostrum's lip and the sound block (still) and the gavel (a sprite: it swings round the wrist). The still's moment
// (the board at 125 and SOLD, the glints) is a stillOnly sprite.
//
// One loop, 10 s: the lot turns in; five bids, each a paddle and a clatter of flaps; the gavel lifts and slams; SOLD
// and the glints; it holds; the lot turns away, the flaps clear.

import { type CardSceneSpec } from '../../art/scene/card';
import { beamDust, loopRate } from '../../art/scene/cardLive';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, lightPool } from '../../art/scene/kit';
import { panel, varnish, woodGrain } from '../../art/scene/materials';
import { shaft } from '../../art/scene/light';
import { texture } from '../../art/scene/texture';
import { GOLD, coin, polish, twinkle } from '../../art/scene/treasure';
import { solid } from '../../art/scene/kit';
import { type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('appraiser');
/** The spot's dust tiles (beamDust). */
const dustTiles = C.slot<HTMLCanvasElement[]>();
const once = C.map<string, HTMLCanvasElement>();
const cached = (key: string, make: () => HTMLCanvasElement): HTMLCanvasElement => {
  let c = once.get(key);
  if (!c) once.set(key, (c = make()));
  return c;
};

const W = 560;
const H = 600;
const TAU = Math.PI * 2;
const LOOP = 10;
const AMBER = '#ffae3c';
const JADE = '#5ee0b0';
const INK = '#140a0c';

/** The board on the far wall: its frame, its header plate (LOT 25 and the SOLD lamp), its four flap cells (a coin and
 *  three digits), the gauge under them (0 to 125, the PAID marker at 100). */
const BD = { x0: 104, x1: 376, y0: 82, y1: 204 };
const HEAD = { y0: 89, y1: 107 };
const SOLD_LAMP = { x0: 300, x1: 366, y0: 90, y1: 106 };
const CELL = { x0: 120, y: 112, w: 54, h: 50, gap: 8 };
const cellX = (i: number) => CELL.x0 + i * (CELL.w + CELL.gap);
const GAUGE = { x0: 124, x1: 356, y: 170, h: 9 };
const gaugeX = (v: number) => GAUGE.x0 + (Math.max(0, Math.min(125, v)) / 125) * (GAUGE.x1 - GAUGE.x0);
const PAID_X = gaugeX(100);

/** The turntable (its top's centre and radii, its drum's depth) and the lot standing on it. */
const TT = { x: 412, y: 270, rx: 58, ry: 13, h: 24 };
const PS = 0.4;
const PEEL_AT = { x: TT.x - 110 * PS, y: TT.y - 2 - 342 * PS };

/** The spot over the lot, from the top right out of the frame. */
const SPOT = { x: 528, y: -30 };
/** The gavel at the slam: its head's centre, half its length and radius, its tilt; the wrist it swings round. */
const GV = { x: 150, y: 270, half: 60, r: 22, rot: 0.04 };
const WRIST: [number, number] = [GV.x - 52, GV.y + 136];
/** The sound block the gavel strikes, on the rostrum's lip. */
const BLOCK = { x: 154, y: 292, rx: 50, ry: 10, h: 13 };

/** The one light: the board, its heart a little above its middle. */
const L = keyLight({ x: 240, y: 132, col: AMBER, reach: 240, dark: '#0b0610', fill: '#2c2c56', hot: '#fff2d0' });
/** The spot's cool light on what it falls on. */
const SPOT_LIGHT = { x: SPOT.x, y: SPOT.y, col: '#d8e4ff', a: 0.85, reach: 420, rim: 1, rimW: 3 };

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const backOut = (u: number) => {
  const s = 1.9;
  const v = u - 1;
  return 1 + v * v * ((s + 1) * v + s);
};
const w = (rate: number) => loopRate(LOOP, rate);

// ——— the timeline ———

/** The bids: when each lands, what the flaps show (a blank for a leading zero), its value; the last clears them. */
const BIDS: { t: number; s: string; v: number }[] = [
  { t: 8.6 - LOOP, s: '   ', v: 0 },
  { t: 1.4, s: ' 60', v: 60 },
  { t: 2.3, s: ' 75', v: 75 },
  { t: 3.2, s: ' 90', v: 90 },
  { t: 4.15, s: '100', v: 100 },
  { t: 5.05, s: '125', v: 125 },
  { t: 8.6, s: '   ', v: 0 },
];
const FLIP = 0.22;
const STAGGER = 0.06;
const T = { turnIn: 1.2, ready: 5.45, lift: 5.65, top: 6.0, slam: 6.2, settle: 7.8, rest: 8.6, turnOut: 8.2, paid: 4.15, past: 5.05 };

/** The last bid at or before t (wrapping to the loop's end), and the one before it. */
function bidAt(t: number, lag = 0): { cur: (typeof BIDS)[number]; prev: (typeof BIDS)[number] } {
  let k = 0;
  for (let i = 0; i < BIDS.length; i++) if (BIDS[i].t + lag <= t) k = i;
  return { cur: BIDS[k], prev: k ? BIDS[k - 1] : BIDS[BIDS.length - 2] };
}
/** A flap cell at t: what it shows, what it showed, how far through its flip (1: done). */
function cellAt(i: number, t: number): { cur: string; prev: string; u: number } {
  const lag = i * STAGGER;
  const { cur, prev } = bidAt(t, lag);
  const c = i ? cur.s[i - 1] : 'c';
  const p = i ? prev.s[i - 1] : 'c';
  return { cur: c, prev: p, u: c === p ? 1 : sat((t - cur.t - lag) / FLIP) };
}
/** The gauge's needle at t: springing to each bid's value. */
function needleAt(t: number): number {
  const { cur, prev } = bidAt(t);
  return prev.v + (cur.v - prev.v) * backOut(sat((t - cur.t) / 0.5));
}
/** The gavel's swing round the wrist (0 at the slam, negative lifted). */
function gavelAt(t: number): number {
  const ready = -0.1;
  if (t < T.ready) return ready + Math.sin(t * w(0.6)) * 0.008;
  if (t < T.lift) return ready + 0.04 * Math.sin((Math.PI * (t - T.ready)) / (T.lift - T.ready));
  if (t < T.top) return ready + (-0.52 - ready) * (1 - (1 - sat((t - T.lift) / (T.top - T.lift))) ** 2);
  if (t < T.slam) return -0.52 * (1 - sat((t - T.top) / (T.slam - T.top)) ** 2.2);
  if (t < T.slam + 0.16) return -0.07 * Math.sin((Math.PI * (t - T.slam)) / 0.16);
  if (t < T.settle) return 0;
  if (t < T.rest) return ready * sstep(T.settle, T.rest, t);
  return ready + Math.sin(t * w(0.6)) * 0.008;
}
/** The turntable's turn (0 … π a loop, from the lot facing us at T.turnIn): a quarter turn takes the sold lot away
 *  (accelerating), a quarter brings the next one round to face us (settling); the studs ride it. */
const SWAP = 9.3;
function tableTurn(t: number): number {
  const u = t < T.turnIn ? t + LOOP : t;
  if (u < T.turnOut) return 0;
  if (u < SWAP) return (Math.PI / 2) * sat((u - T.turnOut) / (SWAP - T.turnOut)) ** 1.6;
  const k = sat((u - SWAP) / (T.turnIn + LOOP - SWAP));
  return (Math.PI / 2) * (1 + (1 - (1 - k) ** 2.2));
}
/** The lot's turn (0 facing us; ±π/2 edge on): the sold one turning away, then the next coming round. */
function lotTurn(t: number): number {
  const a = tableTurn(t);
  return a <= Math.PI / 2 ? -a : Math.PI - a;
}
/** How lit the SOLD lamp is: a flash at the slam, steady, out as the flaps clear. */
const soldAt = (t: number) => (t < T.slam || t > T.rest ? 0 : (1 + 1.6 * Math.exp(-(t - T.slam) * 5)) * (1 - sstep(T.rest - 0.25, T.rest, t)));
/** The gold of the next lot coming round at the turntable's back. */
const nextAt = (t: number) => (t > 8.2 ? sstep(8.2, SWAP, t) : 1 - sstep(0, T.turnIn, t));

/** The paddles: where each stands raised (its blade's centre), its number, its tilt, and when it's up. */
interface Paddle {
  id: string;
  x: number;
  y: number;
  num: string;
  tilt: number;
  ups: [number, number][];
}
const PADDLES: Paddle[] = [
  { id: 'padA', x: 262, y: 270, num: '7', tilt: -0.12, ups: [[1.3, 2.6], [4.05, 4.95]] },
  { id: 'padB', x: 502, y: 226, num: '12', tilt: 0.1, ups: [[2.2, 3.4], [4.95, 7.9]] },
  { id: 'padC', x: 300, y: 296, num: '31', tilt: 0.06, ups: [[3.1, 4.2]] },
];
/** How far up a paddle is (0 down behind the chairs … 1 raised, springing past it), and its wobble. */
function paddleAt(p: Paddle, t: number): { up: number; wob: number } {
  let up = 0;
  let wob = 0;
  for (const [a, b] of p.ups) {
    if (t < a || t > b + 0.45) continue;
    const rise = backOut(sat((t - a) / 0.3));
    const fall = sat((t - b) / 0.45) ** 2;
    up = Math.max(up, rise * (1 - fall));
    wob = Math.sin((t - a) * 14) * Math.exp(-(t - a) * 3.5) * 0.18;
  }
  return { up, wob };
}

// ——— the flaps ———

/** A flap cell's face: its two leaves, the split between them, the character in amber light (c: the coin). */
const glyphs = C.map<string, HTMLCanvasElement>();
const GRES = 2;
function glyph(ch: string): HTMLCanvasElement {
  const got = glyphs.get(ch);
  if (got) return got;
  const [c, x] = makeCanvas(CELL.w * GRES, CELL.h * GRES);
  x.scale(GRES, GRES);
  const cw = CELL.w;
  const ch2 = CELL.h / 2;
  for (const half of [0, 1]) {
    const y0 = half * ch2;
    const g = x.createLinearGradient(0, y0, 0, y0 + ch2);
    g.addColorStop(0, half ? '#22140f' : '#3a2418');
    g.addColorStop(1, half ? '#120a08' : '#22140e');
    x.fillStyle = g;
    x.beginPath();
    x.roundRect(1, y0 + (half ? 0.8 : 1), cw - 2, ch2 - 1.8, half ? [0, 0, 4, 4] : [4, 4, 0, 0]);
    x.fill();
  }
  if (ch === 'c') {
    coin(x, cw / 2, CELL.h / 2, 16, { turn: 0.12 });
    x.save();
    x.globalCompositeOperation = 'lighter';
    glowAt(x, cw / 2, CELL.h / 2, 22, AMBER, 0.25);
    x.restore();
  } else if (ch !== ' ') {
    x.save();
    x.font = `800 44px Fredoka, sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.shadowColor = rgba('#ff9a20', 0.9);
    x.shadowBlur = 9;
    const tg = x.createLinearGradient(0, 4, 0, CELL.h - 4);
    tg.addColorStop(0, '#fff0c0');
    tg.addColorStop(0.45, '#ffc860');
    tg.addColorStop(0.55, '#ffb040');
    tg.addColorStop(1, '#e07a18');
    x.fillStyle = tg;
    x.fillText(ch, cw / 2, CELL.h / 2 + 2);
    x.restore();
  }
  // the split: a dark gap and the lower leaf's lit lip
  x.fillStyle = 'rgba(6,2,2,0.9)';
  x.fillRect(0, ch2 - 0.9, cw, 1.8);
  x.fillStyle = rgba('#ffd890', 0.22);
  x.fillRect(2, ch2 + 0.9, cw - 4, 0.8);
  // the upper leaf's sheen
  x.fillStyle = rgba('#ffe8c0', 0.07);
  x.fillRect(2, 2, cw - 4, ch2 * 0.4);
  glyphs.set(ch, c);
  return c;
}

/** A cell at (x, y) flipping from `prev` to `cur` (u: 0 … 1): the old top leaf folds down over the new one, then the
 *  new bottom leaf falls over the old. */
function drawCell(ctx: Ctx, x: number, y: number, cur: string, prev: string, u: number): void {
  const a = glyph(cur);
  const b = glyph(prev);
  const sw = CELL.w * GRES;
  const sh = (CELL.h * GRES) / 2;
  const hh = CELL.h / 2;
  if (u >= 1) {
    ctx.drawImage(a, x, y, CELL.w, CELL.h);
    return;
  }
  // the tops: the new one behind, the old one folding down to the hinge
  ctx.drawImage(a, 0, 0, sw, sh, x, y, CELL.w, hh);
  ctx.drawImage(u < 0.5 ? b : a, 0, sh, sw, sh, x, y + hh, CELL.w, hh);
  if (u < 0.5) {
    const s = 1 - u * 2;
    ctx.save();
    ctx.translate(x, y + hh);
    ctx.scale(1, s);
    ctx.drawImage(b, 0, 0, sw, sh, 0, -hh, CELL.w, hh);
    ctx.fillStyle = `rgba(0,0,0,${(1 - s) * 0.55})`;
    ctx.fillRect(0, -hh, CELL.w, hh);
    ctx.restore();
  } else {
    // the new bottom leaf falling from the hinge over the old
    const s = (u - 0.5) * 2;
    ctx.drawImage(b, 0, sh, sw, sh, x, y + hh, CELL.w, hh);
    ctx.save();
    ctx.translate(x, y + hh);
    ctx.scale(1, s);
    ctx.drawImage(a, 0, sh, sw, sh, 0, 0, CELL.w, hh);
    ctx.fillStyle = `rgba(255,220,160,${(1 - s) * 0.2})`;
    ctx.fillRect(0, 0, CELL.w, hh);
    ctx.restore();
  }
}

/** The board's live face at t: the four cells, the needle, the jade zone, the PAID marker's flash, the SOLD lamp. */
function boardFace(ctx: Ctx, t: number, judder = 0): void {
  for (let i = 0; i < 4; i++) {
    const c = cellAt(i, t);
    drawCell(ctx, cellX(i), CELL.y + judder * (i % 2 ? 1 : -1), c.cur, c.prev, c.u);
    // a spark of light as a leaf lands
    if (c.u < 1 && c.u > 0.5) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, cellX(i) + CELL.w / 2, CELL.y + CELL.h * 0.55, 34, AMBER, 0.35 * (1 - c.u) * 2);
      ctx.restore();
    }
  }
  const v = needleAt(t);
  // the jade zone past PAID, lit as the needle runs into it
  const jade = sat((v - 100) / 25);
  if (jade > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(PAID_X, 0, GAUGE.x1, 0);
    g.addColorStop(0, rgba(JADE, 0.85 * jade));
    g.addColorStop(1, rgba('#b8ffe4', 0.95 * jade));
    ctx.fillStyle = g;
    ctx.fillRect(PAID_X + 1, GAUGE.y + 1.5, Math.max(0, gaugeX(v) - PAID_X - 1), GAUGE.h - 3);
    glowFast(ctx, (PAID_X + GAUGE.x1) / 2, GAUGE.y + GAUGE.h / 2, 44, JADE, 0.3 * jade);
    ctx.font = `800 11px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = JADE;
    ctx.shadowBlur = 6;
    ctx.fillStyle = rgba('#c8ffe8', jade);
    ctx.fillText('+25%', (PAID_X + GAUGE.x1) / 2 + 2, GAUGE.y + GAUGE.h + 12);
    ctx.restore();
  }
  // the amber run up to the needle
  if (v > 0.5) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(GAUGE.x0, 0, PAID_X, 0);
    g.addColorStop(0, rgba('#a85a10', 0.6));
    g.addColorStop(1, rgba('#ffb040', 0.85));
    ctx.fillStyle = g;
    ctx.fillRect(GAUGE.x0 + 1, GAUGE.y + 2, Math.max(0, Math.min(gaugeX(v), PAID_X) - GAUGE.x0 - 1), GAUGE.h - 4);
    ctx.restore();
  }
  // the needle: a brass pointer riding the rail
  const nx = gaugeX(v);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(nx, GAUGE.y + GAUGE.h + 1);
  ctx.lineTo(nx - 5, GAUGE.y - 6);
  ctx.lineTo(nx + 5, GAUGE.y - 6);
  ctx.closePath();
  ctx.fill();
  const ng = ctx.createLinearGradient(nx - 4, 0, nx + 4, 0);
  ng.addColorStop(0, '#fff0b0');
  ng.addColorStop(0.5, '#f2c25a');
  ng.addColorStop(1, '#8a5410');
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.moveTo(nx, GAUGE.y + GAUGE.h - 1);
  ctx.lineTo(nx - 3.6, GAUGE.y - 5);
  ctx.lineTo(nx + 3.6, GAUGE.y - 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // PAID's flag flashes as the needle reaches it
  const paid = t > T.paid && t < T.paid + 0.9 ? Math.exp(-(t - T.paid) * 4) : 0;
  if (paid > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, PAID_X, GAUGE.y - 2, 26, '#ffe090', 0.6 * paid);
    ctx.restore();
  }
  soldLamp(ctx, soldAt(t));
}

/** The SOLD lamp in the header: jade glass lit from behind, its letters white-hot at the flash. */
function soldLamp(ctx: Ctx, k: number): void {
  if (k <= 0.01) return;
  const { x0, x1, y0, y1 } = SOLD_LAMP;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const a = Math.min(1, k);
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba('#2a8a6a', 0.7 * a));
  g.addColorStop(1, rgba('#145a44', 0.7 * a));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2, 3);
  ctx.fill();
  glowFast(ctx, cx, cy, 70 * (0.8 + 0.2 * k), JADE, 0.32 * k);
  if (k > 1) glowFast(ctx, (BD.x0 + BD.x1) / 2, (BD.y0 + BD.y1) / 2, 200, JADE, 0.2 * (k - 1));
  ctx.font = `800 14px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = rgba(JADE, 1);
  ctx.shadowBlur = 8;
  ctx.fillStyle = mix('#c8ffe8', '#ffffff', Math.min(1, Math.max(0, k - 1)));
  ctx.fillText('SOLD', cx, cy + 1);
  ctx.restore();
}

// ——— the room ———

/** The far wall: walnut panelling in two tiers, pilasters, gilt-framed paintings deep in the shadow either side, the
 *  parquet in front; the board's light over it all, the rest falling into the plum dark. */
function room(ctx: Ctx, r: R): void {
  ctx.fillStyle = '#24121a';
  ctx.fillRect(0, 0, W, H);
  const wall = '#4a2418';
  // the frieze and the upper tier
  ctx.fillStyle = '#2e140e';
  ctx.fillRect(0, 0, W, 30);
  texture(ctx, 'wood', (c) => c.rect(0, 0, W, 252), { x: 0, y: 0, w: W, h: 252 }, { scale: 90, alpha: 0.35, map: 'c' });
  const cols = [-30, 96, 214, 332, 450, 568];
  for (let i = 0; i < cols.length - 1; i++) {
    const x = cols[i] + 12;
    const wd = cols[i + 1] - cols[i] - 24;
    panel(ctx, r, x, 38, wd, 120, wall, { lights: [{ x: L.x, a: 0.5, col: AMBER, w: 80 }] });
    panel(ctx, r, x, 176, wd, 58, wall, { lights: [{ x: L.x, a: 0.4, col: AMBER, w: 80 }] });
  }
  // the pilasters between, and the rails
  for (const x of cols) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 9, 30, 18, 222);
    ctx.clip();
    ctx.fillStyle = '#3a1c12';
    ctx.fillRect(x - 9, 30, 18, 222);
    woodGrain(ctx, r, { x: x - 9, y: 30, w: 18, h: 222 }, '#3a1c12', true, 0.6);
    const pg = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
    const toward = x < L.x ? 1 : -1;
    pg.addColorStop(0, rgba(toward > 0 ? '#000000' : AMBER, toward > 0 ? 0.3 : 0.2));
    pg.addColorStop(1, rgba(toward > 0 ? AMBER : '#000000', toward > 0 ? 0.2 : 0.3));
    ctx.fillStyle = pg;
    ctx.fillRect(x - 9, 30, 18, 222);
    ctx.restore();
  }
  for (const y of [30, 164, 246]) {
    ctx.fillStyle = '#2a120c';
    ctx.fillRect(0, y - 3, W, 8);
    ctx.fillStyle = rgba(AMBER, 0.28);
    ctx.fillRect(0, y - 3, W, 1.6);
  }
  // the paintings in their gilt frames, the left a harbour at dusk, the right a still life: deep in the shadow
  painting(ctx, r, 6, 46, 88, 104, 'harbour');
  painting(ctx, r, 468, 40, 96, 110, 'still');
  // the parquet: herringbone receding, the board's light along it
  const fy = 252;
  const fg = ctx.createLinearGradient(0, fy, 0, H);
  fg.addColorStop(0, '#3a1e14');
  fg.addColorStop(0.3, '#24120c');
  fg.addColorStop(1, '#0e0608');
  ctx.fillStyle = fg;
  ctx.fillRect(0, fy, W, H - fy);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, fy, W, H - fy);
  ctx.clip();
  ctx.strokeStyle = rgba('#120604', 0.55);
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const y = fy + 3 + i * i * 4.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    const step = 16 + i * 6;
    for (let x = -step + ((i * 7) % step); x < W + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + step * 0.5, fy + 3 + (i + 1) * (i + 1) * 4.2);
      ctx.stroke();
    }
  }
  varnish(ctx, { x: 0, y: fy, w: W, h: 120 }, [{ x: L.x, a: 0.6, col: AMBER, w: 120 }, { x: TT.x, a: 0.35, col: '#d8e4ff', w: 70 }], { sheen: 0.06, vertical: true });
  ctx.restore();
  // the wall's skirting
  ctx.fillStyle = '#1a0a08';
  ctx.fillRect(0, fy - 6, W, 8);
  ctx.fillStyle = rgba(AMBER, 0.3);
  ctx.fillRect(0, fy - 6, W, 1.4);
  // the board's light on the wall and the floor, the rest falling into the dark
  L.pool(ctx, L.x, L.y + 10, 250, 150, 0.32);
  L.pool(ctx, L.x, fy + 14, 230, 26, 0.3);
  L.surround(ctx, 1);
}

/** A gilt frame and its dim painting. */
function painting(ctx: Ctx, r: R, x: number, y: number, wd: number, ht: number, kind: 'harbour' | 'still'): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8,2,4,0.55)';
  ctx.fillRect(x + 6, y + 8, wd, ht);
  const outer = (c: Ctx) => c.rect(x, y, wd, ht);
  solid(ctx, outer, { x, y, w: wd, h: ht }, GOLD, '#b07a24', { line: 1.6, ink: '#2a1404', depth: 0.3 });
  polish(ctx, outer, { x, y, w: wd, h: ht }, 0.35);
  const ix = x + 9;
  const iy = y + 9;
  const iw = wd - 18;
  const ih = ht - 18;
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();
  if (kind === 'harbour') {
    const g = ctx.createLinearGradient(0, iy, 0, iy + ih);
    g.addColorStop(0, '#3a3a5a');
    g.addColorStop(0.5, '#8a5a4a');
    g.addColorStop(0.56, '#2a2a38');
    g.addColorStop(1, '#1a1a24');
    ctx.fillStyle = g;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#1a1018';
    for (let i = 0; i < 3; i++) {
      const sx = ix + 12 + i * 22;
      ctx.beginPath();
      ctx.moveTo(sx, iy + ih * 0.56);
      ctx.lineTo(sx + 14, iy + ih * 0.56);
      ctx.lineTo(sx + 10, iy + ih * 0.62);
      ctx.lineTo(sx + 3, iy + ih * 0.62);
      ctx.fill();
      ctx.fillRect(sx + 6, iy + ih * 0.3 - i * 4, 1.4, ih * 0.27 + i * 4);
    }
    ctx.fillStyle = rgba('#ffb070', 0.5);
    ctx.beginPath();
    ctx.arc(ix + iw * 0.72, iy + ih * 0.44, 5, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#1e1610';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#5a2a1a';
    ctx.beginPath();
    ctx.ellipse(ix + iw * 0.45, iy + ih * 0.66, iw * 0.3, ih * 0.1, 0, 0, TAU);
    ctx.fill();
    for (const [fx, fyy, fr, col] of [
      [0.36, 0.56, 0.12, '#8a3a1a'],
      [0.56, 0.54, 0.1, '#a88a2a'],
      [0.46, 0.46, 0.09, '#6a2a3a'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ix + iw * fx, iy + ih * fyy, iw * fr, 0, TAU);
      ctx.fill();
    }
  }
  // old varnish
  ctx.fillStyle = rgba('#6a4010', 0.3);
  ctx.fillRect(ix, iy, iw, ih);
  ctx.restore();
  void r;
}

// ——— the board ———

const boardFrame = (c: Ctx) => c.roundRect(BD.x0, BD.y0, BD.x1 - BD.x0, BD.y1 - BD.y0, 8);
const bulbXs = (() => {
  const xs: number[] = [];
  for (let x = BD.x0 + 14; x <= BD.x1 - 14; x += 18.4) xs.push(x);
  return xs;
})();

/** The board: hung on brass chains, its brass frame ringed with bulbs, a black lacquer face, the LOT 25 plate, the
 *  SOLD lamp's dark glass, four recessed cells with blank flaps, the gauge's rail with its ticks and the PAID flag. */
function boardStill(ctx: Ctx, r: R): void {
  // the chains up into the dark, and the board's shadow on the wall
  for (const x of [BD.x0 + 34, BD.x1 - 34]) {
    ctx.strokeStyle = '#7a5418';
    ctx.lineWidth = 2;
    for (let y = -6; y < BD.y0; y += 7) {
      ctx.beginPath();
      ctx.ellipse(x, y, 2, 3.6, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#ffd890', 0.5);
    ctx.fillRect(x - 0.5, -6, 1, BD.y0 + 6);
  }
  L.cast(ctx, boardFrame, [(BD.x0 + BD.x1) / 2, (BD.y0 + BD.y1) / 2], 10, 14, 0.5);
  // the frame
  const box = { x: BD.x0 - 4, y: BD.y0 - 4, w: BD.x1 - BD.x0 + 8, h: BD.y1 - BD.y0 + 8 };
  L.lit(
    ctx,
    box,
    (c) => {
      solid(c, boardFrame, box, GOLD, '#d8a038', { line: 2.2, ink: '#3a1c04', depth: 0 });
      polish(c, boardFrame, box, 0.5);
      texture(c, 'brushed', (m) => boardFrame(m), box, { scale: 60, alpha: 0.35 });
    },
    { a: 0.6, rim: 0.8 },
  );
  // the lacquer face inside it
  const fx0 = BD.x0 + 8;
  const fy0 = BD.y0 + 5;
  const fw = BD.x1 - BD.x0 - 16;
  const fh = BD.y1 - BD.y0 - 10;
  const fg = ctx.createLinearGradient(0, fy0, 0, fy0 + fh);
  fg.addColorStop(0, '#1e0e0c');
  fg.addColorStop(1, '#0c0606');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.roundRect(fx0, fy0, fw, fh, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // the bulbs along the frame's top and bottom, warm and haloed (the board is the light)
  for (const bx of bulbXs) for (const by of [BD.y0 + 1, BD.y1 - 1]) bulb(ctx, bx, by, r);
  // the header plate: engraved brass, LOT 25
  const hp = (c: Ctx) => c.roundRect(fx0 + 6, HEAD.y0, SOLD_LAMP.x0 - fx0 - 12, HEAD.y1 - HEAD.y0, 3);
  solid(ctx, hp, { x: fx0, y: HEAD.y0, w: 200, h: 18 }, GOLD, '#c89030', { line: 1.2, ink: '#3a1c04', depth: 0 });
  polish(ctx, hp, { x: fx0, y: HEAD.y0, w: 200, h: 18 }, 0.4);
  ctx.save();
  ctx.font = `800 13px Fredoka, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba('#fff0c0', 0.6);
  ctx.fillText('LOT 25', fx0 + 13, (HEAD.y0 + HEAD.y1) / 2 + 2);
  ctx.fillStyle = '#3a1a04';
  ctx.fillText('LOT 25', fx0 + 12, (HEAD.y0 + HEAD.y1) / 2 + 1);
  ctx.font = `700 8px Fredoka, sans-serif`;
  ctx.fillStyle = '#5a3006';
  ctx.textAlign = 'right';
  ctx.fillText('THE PEEL · ONE OWNER', SOLD_LAMP.x0 - 14, (HEAD.y0 + HEAD.y1) / 2 + 1);
  ctx.restore();
  // the SOLD lamp's glass, dark
  ctx.fillStyle = '#0c2a22';
  ctx.beginPath();
  ctx.roundRect(SOLD_LAMP.x0, SOLD_LAMP.y0, SOLD_LAMP.x1 - SOLD_LAMP.x0, SOLD_LAMP.y1 - SOLD_LAMP.y0, 3);
  ctx.fill();
  ctx.strokeStyle = '#8a6018';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.save();
  ctx.font = `800 14px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#3a7a62', 0.45);
  ctx.fillText('SOLD', (SOLD_LAMP.x0 + SOLD_LAMP.x1) / 2, (SOLD_LAMP.y0 + SOLD_LAMP.y1) / 2 + 1);
  ctx.restore();
  // the cells: recessed slots, their blank flaps, amber light leaking round them
  for (let i = 0; i < 4; i++) {
    const x = cellX(i);
    ctx.fillStyle = '#050202';
    ctx.beginPath();
    ctx.roundRect(x - 3, CELL.y - 3, CELL.w + 6, CELL.h + 6, 5);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(AMBER, 0.28);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - 2, CELL.y - 2, CELL.w + 4, CELL.h + 4, 4);
    ctx.stroke();
    ctx.restore();
    ctx.drawImage(glyph(i ? ' ' : 'c'), x, CELL.y, CELL.w, CELL.h);
  }
  // the gauge's rail: a recessed track, ticks every 25, the jade zone's dark glass past PAID
  ctx.fillStyle = '#050202';
  ctx.beginPath();
  ctx.roundRect(GAUGE.x0 - 3, GAUGE.y - 1, GAUGE.x1 - GAUGE.x0 + 6, GAUGE.h + 2, 4);
  ctx.fill();
  ctx.fillStyle = '#0e3328';
  ctx.fillRect(PAID_X + 1, GAUGE.y + 1.5, GAUGE.x1 - PAID_X - 1, GAUGE.h - 3);
  ctx.fillStyle = '#24140c';
  ctx.fillRect(GAUGE.x0, GAUGE.y + 2, PAID_X - GAUGE.x0, GAUGE.h - 4);
  for (let v = 0; v <= 125; v += 12.5) {
    const x = gaugeX(v);
    ctx.fillStyle = v % 25 === 0 ? '#c8902c' : '#6a4a1a';
    ctx.fillRect(x - 0.6, GAUGE.y + GAUGE.h + 1, 1.2, v % 25 === 0 ? 4 : 2.5);
  }
  // PAID: a brass pin through the rail at 100, a bright tick across it, its plate hanging to the left under the
  // rail; past it, the jade zone's +25% (dim until the needle runs into it)
  const pin = (c: Ctx) => c.roundRect(PAID_X - 2, GAUGE.y - 8, 4, GAUGE.h + 24, 2);
  solid(ctx, pin, { x: PAID_X - 3, y: GAUGE.y - 9, w: 6, h: GAUGE.h + 26 }, GOLD, '#e8b448', { line: 1, ink: '#3a1c04', depth: 0 });
  ctx.fillStyle = '#fff4c8';
  ctx.fillRect(PAID_X - 0.6, GAUGE.y - 6, 1.2, GAUGE.h + 8);
  const plate = (c: Ctx) => c.roundRect(PAID_X - 46, GAUGE.y + GAUGE.h + 4, 42, 15, 3);
  const pb = { x: PAID_X - 46, y: GAUGE.y + GAUGE.h + 4, w: 42, h: 15 };
  solid(ctx, plate, pb, GOLD, '#e0aa40', { line: 1.2, ink: '#3a1c04', depth: 0 });
  polish(ctx, plate, pb, 0.5);
  ctx.save();
  ctx.font = `800 11px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#fff0c0', 0.6);
  ctx.fillText('PAID', PAID_X - 25 + 0.6, pb.y + 8.6);
  ctx.fillStyle = '#3a1a04';
  ctx.fillText('PAID', PAID_X - 25, pb.y + 8);
  ctx.fillStyle = rgba('#3a8a6a', 0.55);
  ctx.fillText('+25%', (PAID_X + GAUGE.x1) / 2 + 2, pb.y + 8);
  ctx.restore();
  // the face's gloss and the bolts at the corners
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(fx0, fy0, fw, fh, 4);
  ctx.clip();
  const gl = ctx.createLinearGradient(fx0, fy0, fx0 + fw * 0.6, fy0 + fh);
  gl.addColorStop(0, rgba('#fff0d0', 0.08));
  gl.addColorStop(0.3, rgba('#fff0d0', 0));
  ctx.fillStyle = gl;
  ctx.fillRect(fx0, fy0, fw, fh);
  ctx.restore();
  for (const [x, y] of [
    [BD.x0 + 5, BD.y0 + 5],
    [BD.x1 - 5, BD.y0 + 5],
    [BD.x0 + 5, BD.y1 - 5],
    [BD.x1 - 5, BD.y1 - 5],
  ]) {
    ctx.fillStyle = '#5a3a0a';
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe8a0';
    ctx.beginPath();
    ctx.arc(x - 0.7, y - 0.7, 1, 0, TAU);
    ctx.fill();
  }
  // the board's light: a halo round it on the wall, the bulbs' bloom
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, (BD.x0 + BD.x1) / 2, (BD.y0 + BD.y1) / 2, 230, AMBER, 0.16, 0.55);
  glowAt(ctx, (BD.x0 + BD.x1) / 2, BD.y0, 160, '#ffc870', 0.12, 0.3);
  glowAt(ctx, (BD.x0 + BD.x1) / 2, BD.y1, 160, '#ffc870', 0.12, 0.3);
  ctx.restore();
}

/** The bulbs chasing round the frame all the time (a saleroom board's marquee): a train of lit bulbs every third one
 *  running along the top and back along the bottom, a whole number of laps a loop, each bulb flaring hot and white as
 *  the chase reaches it and dying back to its glow behind (added over the still's bulbs, in light). */
function marquee(ctx: Ctx, t: number): void {
  const n = bulbXs.length;
  const p = t / LOOP;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // (as many lit as fit round the ring about three apart, so the train is even all the way round)
  const lit = Math.round((2 * n) / 3);
  for (let i = 0; i < 2 * n; i++) {
    const top = i < n;
    const x = bulbXs[top ? i : 2 * n - 1 - i];
    const y = top ? BD.y0 + 1 : BD.y1 - 1;
    // (13 laps of the train a loop: about four bulbs a second)
    const b = (0.5 + 0.5 * Math.cos(TAU * ((i * lit) / (2 * n) - p * 13))) ** 5;
    if (b < 0.02) continue;
    glowFast(ctx, x, y, 13, '#ffb040', 0.55 * b);
    glowFast(ctx, x, y, 4, '#fff6d8', 0.9 * b);
  }
  ctx.restore();
}

/** A bulb on the frame: a warm glass bead in a brass collar, its halo. */
function bulb(ctx: Ctx, x: number, y: number, r: R): void {
  const a = 0.85 + r() * 0.15;
  ctx.fillStyle = '#4a2a06';
  ctx.beginPath();
  ctx.arc(x, y, 3.8, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(x - 0.8, y - 0.8, 0.3, x, y, 3);
  g.addColorStop(0, '#fffbe8');
  g.addColorStop(0.5, '#ffe090');
  g.addColorStop(1, '#ff9a20');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 2.9, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y, 11, '#ffc060', 0.4 * a);
  ctx.restore();
}

// ——— the turntable and the lot ———

/** The dais and the turntable: crimson velvet drum, brass rims, its top a velvet disc in the spot's pool. */
function stage(ctx: Ctx, r: R): void {
  L.contact(ctx, TT.x, TT.y + TT.h + 2, TT.rx * 1.25, 9, 0.9);
  // the drum
  const drum = (c: Ctx) => {
    c.moveTo(TT.x - TT.rx, TT.y);
    c.lineTo(TT.x - TT.rx, TT.y + TT.h);
    c.ellipse(TT.x, TT.y + TT.h, TT.rx, TT.ry, 0, Math.PI, 0, true);
    c.lineTo(TT.x + TT.rx, TT.y);
    c.closePath();
  };
  const dbox = { x: TT.x - TT.rx - 4, y: TT.y - TT.ry - 4, w: TT.rx * 2 + 8, h: TT.h + TT.ry * 2 + 8 };
  L.lit(
    ctx,
    dbox,
    (c) => {
      c.beginPath();
      drum(c);
      const g = c.createLinearGradient(TT.x - TT.rx, 0, TT.x + TT.rx, 0);
      g.addColorStop(0, '#5a0e18');
      g.addColorStop(0.35, '#a81e2a');
      g.addColorStop(0.7, '#6a1018');
      g.addColorStop(1, '#2a060c');
      c.fillStyle = g;
      c.fill();
      texture(c, 'velvet', (m) => drum(m), dbox, { scale: 40, alpha: 0.5 });
      // the brass rims
      for (const y of [TT.y + 2, TT.y + TT.h - 2]) {
        c.strokeStyle = '#c8902c';
        c.lineWidth = 2.4;
        c.beginPath();
        c.ellipse(TT.x, y, TT.rx, TT.ry, 0, 0, Math.PI);
        c.stroke();
        c.strokeStyle = rgba('#fff0b0', 0.5);
        c.lineWidth = 0.8;
        c.beginPath();
        c.ellipse(TT.x, y - 0.8, TT.rx, TT.ry, 0, Math.PI * 0.15, Math.PI * 0.55);
        c.stroke();
      }
      c.strokeStyle = INK;
      c.lineWidth = 1.6;
      c.beginPath();
      drum(c);
      c.stroke();
    },
    { also: [SPOT_LIGHT], rim: 0.7 },
  );
  // the top: velvet in the spot's pool
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(TT.x, TT.y, TT.rx, TT.ry, 0, 0, TAU);
  const tg = ctx.createRadialGradient(TT.x + 8, TT.y - 3, 4, TT.x, TT.y, TT.rx);
  tg.addColorStop(0, '#d8404a');
  tg.addColorStop(0.6, '#8a1820');
  tg.addColorStop(1, '#4a0a12');
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.clip();
  texture(ctx, 'velvet', 'alpha', { x: TT.x - TT.rx, y: TT.y - TT.ry, w: TT.rx * 2, h: TT.ry * 2 }, { scale: 30, alpha: 0.5 });
  ctx.restore();
  ctx.strokeStyle = '#e8b850';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(TT.x, TT.y, TT.rx, TT.ry, 0, 0, TAU);
  ctx.stroke();
  lightPool(ctx, TT.x + 6, TT.y, TT.rx * 1.1, TT.ry * 1.6, '#e8eeff', 0.7);
  lightPool(ctx, TT.x + 10, TT.y - 1, TT.rx * 0.6, TT.ry * 0.9, '#ffffff', 0.4);
  // the spot's pool on the floor round the turntable, cut off by the drum's own shadow
  lightPool(ctx, TT.x + 30, TT.y + TT.h + 8, 120, 18, '#c8d4ff', 0.22);
  void r;
}

/** The lot: a collector's peel (walnut, its rim studded gold), upright in a brass cradle, its LOT 25 tag on a string. */
const PEEL: PeelLook = {
  shape: 'round',
  head: ['#e8b47a', '#b87a42', '#5a3216'],
  handle: ['#a8703a', '#4a2a12'],
  pattern: 'grain',
  patternColor: '#6a3a18',
  studs: '#f2c25a',
  trail: '#f6cf94',
  seed: 'appraiserlot',
};
function lot(ctx: Ctx): void {
  const pw = 220 * PS;
  const ph = 360 * PS;
  const box = { x: PEEL_AT.x - 12, y: PEEL_AT.y - 8, w: pw + 30, h: ph + 20 };
  // its shadow on the velvet
  L.contact(ctx, TT.x + 2, TT.y + 1, 26, 6, 1);
  L.contact(ctx, TT.x, TT.y, 14, 3, 1);
  L.lit(
    ctx,
    box,
    (c) => {
      c.drawImage(peelSkin(), PEEL_AT.x, PEEL_AT.y, pw, ph);
      // the brass cradle the handle stands in
      const cr = (m: Ctx) => {
        m.moveTo(TT.x - 12, TT.y);
        m.lineTo(TT.x - 9, TT.y - 16);
        m.lineTo(TT.x - 5, TT.y - 16);
        m.lineTo(TT.x - 6, TT.y - 4);
        m.lineTo(TT.x + 6, TT.y - 4);
        m.lineTo(TT.x + 5, TT.y - 16);
        m.lineTo(TT.x + 9, TT.y - 16);
        m.lineTo(TT.x + 12, TT.y);
        m.closePath();
      };
      solid(c, cr, { x: TT.x - 13, y: TT.y - 17, w: 26, h: 18 }, GOLD, '#d8a038', { line: 1.2, ink: '#3a1c04', depth: 0 });
    },
    { also: [SPOT_LIGHT], rim: 0.85, a: 0.8 },
  );
  // the tag: a string from the handle, a cream card with a jade edge
  const hx = TT.x + 2;
  const hy = PEEL_AT.y + 196 * PS + 22;
  const tx = TT.x + 30;
  const ty = hy + 22;
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(hx + 5, hy);
  ctx.quadraticCurveTo(hx + 16, hy + 14, tx - 15, ty - 4);
  ctx.stroke();
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(0.16);
  ctx.scale(1.25, 1.25);
  ctx.fillStyle = 'rgba(10,4,8,0.5)';
  ctx.beginPath();
  ctx.roundRect(-15, -6, 34, 16, 2);
  ctx.fill();
  ctx.fillStyle = '#f2e6c8';
  ctx.beginPath();
  ctx.moveTo(-17, -1);
  ctx.lineTo(-12, -8);
  ctx.lineTo(18, -8);
  ctx.lineTo(18, 7);
  ctx.lineTo(-12, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = JADE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.arc(-12, -0.5, 1.4, 0, TAU);
  ctx.fill();
  ctx.font = `800 7.5px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2a1a0c';
  ctx.fillText('LOT 25', 3, 0);
  ctx.fillStyle = rgba('#ffffff', 0.4);
  ctx.fillRect(-12, -7, 29, 1.2);
  ctx.restore();
}
const peelSkin = () => cached('peel', () => drawPeelSkin(PEEL));

// ——— the paddles, the rows, the rostrum, the gavel ———

/** A bidder's paddle: a cream blade with its number, a turned walnut handle running down into the rows. */
function paddle(ctx: Ctx, p: Paddle): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  const box = { x: -30, y: -30, w: 60, h: 130 };
  const blade = (c: Ctx) => c.ellipse(0, 0, 23, 20, 0, 0, TAU);
  const handle = (c: Ctx) => c.roundRect(-5, 16, 10, 110, 3);
  ctx.restore();
  // painted turned (L.lit works in card units, so the blade is painted in place)
  const at = (c: Ctx, fn: (m: Ctx) => void) => {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.tilt);
    fn(c);
    c.restore();
  };
  const wb = { x: p.x + box.x - 6, y: p.y + box.y - 6, w: box.w + 12, h: box.h + 12 };
  L.lit(
    ctx,
    wb,
    (c) => {
      at(c, (m) => {
        solid(m, handle, { x: -5, y: 16, w: 10, h: 110 }, 'wood', '#6a3a18', { line: 1.4, ink: INK, depth: 0.1 });
        solid(m, blade, { x: -23, y: -20, w: 46, h: 40 }, 'plastic', '#efe4cc', { line: 1.6, ink: INK, depth: 0.1 });
        m.strokeStyle = '#3a2410';
        m.lineWidth = 1.2;
        m.beginPath();
        m.ellipse(0, 0, 19, 16, 0, 0, TAU);
        m.stroke();
        m.font = `800 ${p.num.length > 1 ? 19 : 22}px Fredoka, sans-serif`;
        m.textAlign = 'center';
        m.textBaseline = 'middle';
        m.fillStyle = '#1a1010';
        m.fillText(p.num, 0, 1.5);
      });
    },
    { also: p.x > 440 ? [SPOT_LIGHT] : [], rim: 0.95, rimW: 2.5, a: 0.9 },
  );
}

/** The chair rows falling away into the dark: bentwood backs, their top rails catching the board's light. */
function rows(ctx: Ctx, r: R): void {
  const ROWS = [
    { y: 318, s: 0.75, step: 76, off: 10 },
    { y: 392, s: 1, step: 100, off: -30 },
    { y: 488, s: 1.35, step: 134, off: 30 },
  ];
  for (const row of ROWS) {
    // the dark between the rows
    const g = ctx.createLinearGradient(0, row.y - 4, 0, row.y + 80 * row.s);
    g.addColorStop(0, rgba('#0a0408', 0));
    g.addColorStop(0.35, rgba('#0a0408', 0.7));
    g.addColorStop(1, rgba('#0a0408', 0.95));
    ctx.fillStyle = g;
    ctx.fillRect(0, row.y + 10 * row.s, W, 90 * row.s);
    for (let x = row.off; x < W + 60; x += row.step) {
      const cx = x + (r() - 0.5) * 12;
      chairBack(ctx, cx, row.y + (r() - 0.5) * 6 * row.s, row.s * (0.92 + r() * 0.14), (r() - 0.5) * 0.12);
    }
  }
  // the paddles resting low in the rows, out of the bidding
  for (const p of [
    { id: 'lap1', x: 188, y: 372, num: '5', tilt: -0.55, ups: [] },
    { id: 'lap2', x: 452, y: 404, num: '19', tilt: 0.42, ups: [] },
    { id: 'lap3', x: 338, y: 456, num: '3', tilt: -0.25, ups: [] },
  ] as Paddle[])
    paddle(ctx, p);
  // the near rows falling away into the dark
  const fo = ctx.createLinearGradient(0, 420, 0, H);
  fo.addColorStop(0, rgba('#08040a', 0));
  fo.addColorStop(1, rgba('#08040a', 0.7));
  ctx.fillStyle = fo;
  ctx.fillRect(0, 420, W, H - 420);
}
function chairBack(ctx: Ctx, x: number, y: number, s: number, tilt: number): void {
  const rw = 30 * s;
  const rh = 34 * s;
  ctx.save();
  ctx.translate(x, y + rh);
  ctx.rotate(tilt);
  ctx.translate(-x, -y - rh);
  const loop = (c: Ctx) => {
    c.ellipse(x, y + rh * 0.55, rw, rh * 0.62, 0, 0, TAU);
    c.ellipse(x, y + rh * 0.6, rw - 6 * s, rh * 0.62 - 6 * s, 0, 0, TAU, true);
  };
  const box = { x: x - rw - 6, y: y - 6, w: rw * 2 + 12, h: rh * 2.4 };
  // how much of the board's light reaches it (the near rows less, the ones under the board most)
  const lit = sat(1 - Math.hypot(x - L.x, y - L.y) / 520);
  L.lit(
    ctx,
    box,
    (c) => {
      const g = c.createLinearGradient(x - rw, 0, x + rw, 0);
      g.addColorStop(0, '#2a120a');
      g.addColorStop(x < L.x ? 0.7 : 0.3, '#5a2a16');
      g.addColorStop(1, '#2a120a');
      c.fillStyle = g;
      c.beginPath();
      loop(c);
      c.fill('evenodd');
      // the posts down to the seat, the spindles
      c.fillRect(x - rw + 1, y + rh * 0.6, 5 * s, rh * 1.2);
      c.fillRect(x + rw - 6 * s, y + rh * 0.6, 5 * s, rh * 1.2);
      c.fillStyle = '#2a120c';
      for (const k of [-0.35, 0, 0.35]) c.fillRect(x + rw * k - 1.2 * s, y + rh * 0.2, 2.4 * s, rh * 0.85);
      c.strokeStyle = INK;
      c.lineWidth = 1.2;
      c.beginPath();
      loop(c);
      c.stroke();
    },
    { rim: 0.9, rimW: 2 * s, a: 0.9, shadeK: 0.5 },
  );
  // the bent rail's polished top catching the board
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffb860', 0.4 + 0.6 * lit);
  ctx.lineWidth = 1.6 * s;
  ctx.lineCap = 'round';
  const toward = Math.atan2(L.y - (y + rh * 0.55), L.x - x);
  ctx.beginPath();
  ctx.ellipse(x, y + rh * 0.55, rw - 1.5 * s, rh * 0.62 - 1.5 * s, 0, toward - 0.7, toward + 0.7);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** The rostrum's lip in the near corner: mahogany, a brass edge, and the sound block on it. */
function rostrum(ctx: Ctx, r: R): void {
  const top = (c: Ctx) => {
    c.moveTo(-20, 290);
    c.quadraticCurveTo(150, 290, 262, 308);
    c.quadraticCurveTo(220, 430, 150, H + 20);
    c.lineTo(-20, H + 20);
    c.closePath();
  };
  const box = { x: -20, y: 284, w: 360, h: H - 270 };
  ctx.save();
  ctx.beginPath();
  top(ctx);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 290, 0, H);
  g.addColorStop(0, '#5a2414');
  g.addColorStop(0.06, '#42180e');
  g.addColorStop(0.16, '#1e0a08');
  g.addColorStop(0.4, '#0c0406');
  g.addColorStop(1, '#070204');
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.save();
  ctx.globalAlpha = 0.7;
  woodGrain(ctx, r, { x: -20, y: 286, w: 290, h: 70 }, '#5a2414', false, 0.7);
  ctx.restore();
  varnish(ctx, { x: -20, y: 284, w: 260, h: 60 }, [{ x: 190, a: 0.5, col: AMBER, w: 70 }], { sheen: 0.06 });
  ctx.restore();
  // the brass edge along its far side
  ctx.strokeStyle = '#c8902c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-20, 290);
  ctx.quadraticCurveTo(150, 290, 262, 308);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0b0', 0.7);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(70, 290.2);
  ctx.quadraticCurveTo(170, 291, 246, 305);
  ctx.stroke();
  // the block: a turned round of hornbeam, its top worn pale where the gavel lands
  L.contact(ctx, BLOCK.x + 4, BLOCK.y + BLOCK.h + 2, BLOCK.rx * 1.1, 6, 0.9);
  const side = (c: Ctx) => {
    c.moveTo(BLOCK.x - BLOCK.rx, BLOCK.y);
    c.lineTo(BLOCK.x - BLOCK.rx, BLOCK.y + BLOCK.h);
    c.ellipse(BLOCK.x, BLOCK.y + BLOCK.h, BLOCK.rx, BLOCK.ry, 0, Math.PI, 0, true);
    c.lineTo(BLOCK.x + BLOCK.rx, BLOCK.y);
    c.closePath();
  };
  const bb = { x: BLOCK.x - BLOCK.rx - 4, y: BLOCK.y - BLOCK.ry - 4, w: BLOCK.rx * 2 + 8, h: BLOCK.h + BLOCK.ry * 2 + 8 };
  L.lit(
    ctx,
    bb,
    (c) => {
      solid(c, side, bb, 'wood', '#7a4420', { line: 1.6, ink: INK, depth: 0 });
      c.beginPath();
      c.ellipse(BLOCK.x, BLOCK.y, BLOCK.rx, BLOCK.ry, 0, 0, TAU);
      const tg = c.createRadialGradient(BLOCK.x + 6, BLOCK.y - 2, 2, BLOCK.x, BLOCK.y, BLOCK.rx);
      tg.addColorStop(0, '#e8b47a');
      tg.addColorStop(0.5, '#a8683a');
      tg.addColorStop(1, '#6a3618');
      c.fillStyle = tg;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.4;
      c.stroke();
      // the rings of its turning
      c.strokeStyle = rgba('#4a2410', 0.5);
      c.lineWidth = 0.8;
      for (const k of [0.35, 0.6, 0.85]) {
        c.beginPath();
        c.ellipse(BLOCK.x, BLOCK.y, BLOCK.rx * k, BLOCK.ry * k, 0, 0, TAU);
        c.stroke();
      }
    },
    { rim: 0.8, a: 0.8 },
  );
}

/** The gavel at the slam, its head on the block: a rosewood barrel with brass bands, its handle running down to the
 *  wrist out of the frame. Painted a little soft, as it's nearer than the focus. */
function gavelImg(): HTMLCanvasElement {
  return cached('gavel', () => {
    const [c, x] = makeCanvas(W, H);
    const box = { x: 0, y: 200, w: 280, h: 400 };
    L.lit(
      x,
      box,
      (m) => {
        m.save();
        m.translate(GV.x, GV.y);
        m.rotate(GV.rot);
        // the handle: a turned rosewood shaft from under the head's middle, down and towards us, thickening, lit on
        // the side towards the board; a brass ferrule where it enters the head, a ring a third of the way down
        const ax = -52;
        const ay = 132;
        const len = Math.hypot(ax, ay - GV.r);
        const nx = (ay - GV.r) / len;
        const ny = -ax / len;
        const w0 = 6;
        const w1 = 12;
        const hd = (p: Ctx) => {
          p.moveTo(nx * w0, GV.r - 2 + ny * w0);
          p.lineTo(ax + nx * w1, ay + ny * w1);
          p.ellipse(ax, ay, w1, w1 * 0.55, Math.atan2(ny, nx), 0, Math.PI);
          p.lineTo(-nx * w0, GV.r - 2 - ny * w0);
          p.closePath();
        };
        const hb = { x: ax - w1 - 2, y: GV.r - 4, w: -ax + w1 + w0 + 4, h: ay - GV.r + w1 + 6 };
        m.save();
        m.beginPath();
        hd(m);
        const sg = m.createLinearGradient(-nx * w1, -ny * w1 + 100, nx * w1, ny * w1 + 100);
        sg.addColorStop(0, '#4a1810');
        sg.addColorStop(0.45, '#9a3a22');
        sg.addColorStop(0.78, '#d07850');
        sg.addColorStop(0.9, '#ffc890');
        sg.addColorStop(1, '#5a1e10');
        m.fillStyle = sg;
        m.fill();
        m.clip();
        texture(m, 'wood', 'alpha', hb, { scale: 40, alpha: 0.4, map: 'c', rot: Math.atan2(ay, ax) });
        // the turned rings
        for (const k of [0.34, 0.38, 0.86]) {
          const px = ax * k;
          const py = GV.r - 2 + (ay - GV.r + 2) * k;
          const wk = w0 + (w1 - w0) * k;
          m.strokeStyle = rgba('#1a0604', 0.7);
          m.lineWidth = 1.4;
          m.beginPath();
          m.moveTo(px + nx * wk, py + ny * wk);
          m.lineTo(px - nx * wk, py - ny * wk);
          m.stroke();
        }
        m.restore();
        m.strokeStyle = INK;
        m.lineWidth = 2;
        m.beginPath();
        hd(m);
        m.stroke();
        // its varnish's streak down the lit side
        m.strokeStyle = rgba('#ffe0b8', 0.6);
        m.lineWidth = 1.6;
        m.lineCap = 'round';
        m.beginPath();
        m.moveTo(nx * w0 * 0.55, GV.r + 10 + ny * w0 * 0.55);
        m.lineTo(ax * 0.9 + nx * w1 * 0.55, GV.r - 2 + (ay - GV.r) * 0.9 + ny * w1 * 0.55);
        m.stroke();
        // the ferrule
        const fg = m.createLinearGradient(-9, 0, 9, 0);
        fg.addColorStop(0, '#5a3006');
        fg.addColorStop(0.6, '#f2c25a');
        fg.addColorStop(0.85, '#fff0b0');
        fg.addColorStop(1, '#8a5410');
        m.fillStyle = fg;
        m.beginPath();
        m.moveTo(-8, GV.r - 6);
        m.lineTo(8, GV.r - 6);
        m.lineTo(7 + nx * 0, GV.r + 8);
        m.lineTo(-9, GV.r + 8);
        m.closePath();
        m.fill();
        m.strokeStyle = INK;
        m.lineWidth = 1.2;
        m.stroke();
        // the head: a barrel, its right end face to the light
        const barrel = (p: Ctx) => {
          p.moveTo(-GV.half, -GV.r);
          p.lineTo(GV.half, -GV.r);
          p.ellipse(GV.half, 0, 8, GV.r, 0, -Math.PI / 2, Math.PI / 2);
          p.lineTo(-GV.half, GV.r);
          p.ellipse(-GV.half, 0, 8, GV.r, 0, Math.PI / 2, Math.PI * 1.5);
          p.closePath();
        };
        const bbox = { x: -GV.half - 8, y: -GV.r, w: GV.half * 2 + 16, h: GV.r * 2 };
        solid(m, barrel, bbox, 'wood', '#7a2e1c', { line: 2.2, ink: INK, depth: 0 });
        m.save();
        m.beginPath();
        barrel(m);
        m.clip();
        const cg = m.createLinearGradient(0, -GV.r, 0, GV.r);
        cg.addColorStop(0, rgba('#ffd0a0', 0.35));
        cg.addColorStop(0.3, rgba('#ffd0a0', 0.08));
        cg.addColorStop(0.62, rgba('#000000', 0.3));
        cg.addColorStop(1, rgba('#000000', 0.55));
        m.fillStyle = cg;
        m.fillRect(bbox.x, bbox.y, bbox.w, bbox.h);
        texture(m, 'wood', 'alpha', bbox, { scale: 50, alpha: 0.5, map: 'c' });
        // the brass bands
        for (const bx of [-GV.half + 14, GV.half - 14]) {
          const bg = m.createLinearGradient(0, -GV.r, 0, GV.r);
          bg.addColorStop(0, '#fff0b0');
          bg.addColorStop(0.25, '#e8b048');
          bg.addColorStop(0.7, '#7a4a10');
          bg.addColorStop(1, '#3a2006');
          m.fillStyle = bg;
          m.fillRect(bx - 4, -GV.r, 8, GV.r * 2);
          m.fillStyle = rgba('#2a1404', 0.6);
          m.fillRect(bx + 3, -GV.r, 1, GV.r * 2);
        }
        // the varnish's highlight along the top, the board's amber on the far curve
        const hl = m.createLinearGradient(-GV.half, 0, GV.half, 0);
        hl.addColorStop(0, rgba('#fff0d8', 0.1));
        hl.addColorStop(0.7, rgba('#fff0d8', 0.7));
        hl.addColorStop(1, rgba('#fff0d8', 0.3));
        m.fillStyle = hl;
        m.beginPath();
        m.ellipse(GV.half * 0.15, -GV.r * 0.55, GV.half * 0.95, 2.4, 0, 0, TAU);
        m.fill();
        m.fillStyle = rgba(AMBER, 0.35);
        m.fillRect(-GV.half, -GV.r, GV.half * 2, 3);
        m.restore();
        // the end face, lit
        m.beginPath();
        m.ellipse(GV.half, 0, 8, GV.r, 0, 0, TAU);
        const eg = m.createRadialGradient(GV.half - 2, -6, 1, GV.half, 0, GV.r);
        eg.addColorStop(0, '#e8a070');
        eg.addColorStop(0.6, '#9a4a2a');
        eg.addColorStop(1, '#4a1a0e');
        m.fillStyle = eg;
        m.fill();
        m.strokeStyle = INK;
        m.lineWidth = 1.6;
        m.stroke();
        m.strokeStyle = rgba('#3a1408', 0.5);
        m.lineWidth = 0.8;
        m.beginPath();
        m.ellipse(GV.half, 0, 4.5, GV.r * 0.55, 0, 0, TAU);
        m.stroke();
        m.restore();
      },
      { rim: 1, rimW: 3, a: 0.9 },
    );
    // soft: nearer than the focus
    const [s, sx] = makeCanvas(W, H);
    sx.filter = 'blur(0.9px)';
    sx.drawImage(c, 0, 0);
    return s;
  });
}

// ——— the moment (the still) ———

const STILL_T = T.slam + 0.05;
function stillMoment(ctx: Ctx): void {
  boardFace(ctx, STILL_T);
  peelGlints(ctx, 1);
  slamFx(ctx, 0.6);
}

/** The glints off the lot as the gavel lands (k 0 … 1). */
function peelGlints(ctx: Ctx, k: number): void {
  if (k <= 0.01) return;
  const hx = TT.x;
  const hy = PEEL_AT.y + 100 * PS;
  twinkle(ctx, hx - 20, hy - 22, 13 * k, k, 0.2);
  twinkle(ctx, hx + 26, hy - 4, 9 * k, k * 0.9, -0.3);
  twinkle(ctx, hx + 10, hy + 30, 7 * k, k * 0.8, 0.5, '#d8fff0');
  twinkle(ctx, hx - 30, hy + 18, 6 * k, k * 0.7, 0.1);
}

/** The slam at the block: a flash where the head lands, a ring along the block's top, flecks of light. */
function slamFx(ctx: Ctx, k: number): void {
  if (k <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, BLOCK.x + 6, BLOCK.y - 2, 70, '#ffd890', 0.35 * k);
  ctx.strokeStyle = rgba('#ffe8b0', 0.55 * k * k);
  ctx.lineWidth = 2;
  const sp = 1 + (1 - k) * 0.8;
  ctx.beginPath();
  ctx.ellipse(BLOCK.x + 4, BLOCK.y + 1, BLOCK.rx * 1.2 * sp, BLOCK.ry * 1.5 * sp, 0, 0, TAU);
  ctx.stroke();
  // the swing's streaks above the head: where it came down from
  for (const [dx, len, wd, al] of [
    [-GV.half * 0.7, 52, 3, 0.3],
    [-GV.half * 0.2, 70, 4.5, 0.45],
    [GV.half * 0.35, 64, 4, 0.4],
    [GV.half * 0.85, 46, 3, 0.28],
  ] as const) {
    const x = GV.x + dx;
    const y1 = GV.y - GV.r - 6;
    const g = ctx.createLinearGradient(0, y1 - len, 0, y1);
    g.addColorStop(0, rgba('#ffe8c0', 0));
    g.addColorStop(1, rgba('#ffe8c0', al * k));
    ctx.strokeStyle = g;
    ctx.lineWidth = wd;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 8, y1 - len);
    ctx.lineTo(x, y1);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    const d = 40 + (1 - k) * 50;
    twinkle(ctx, BLOCK.x + Math.cos(a) * d * 1.4, BLOCK.y - 6 + Math.sin(a) * d * 0.45, 4 * k, k, i);
  }
  ctx.restore();
}

// ——— the card ———

export const APPRAISER_CARD: CardSceneSpec = {
  id: 'appraiser',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 286, y: 186, r: 104 },
  budget: 5.75 * 1048576,
  textures: ['wood', 'velvet', 'brushed'],
  layers: [
    { id: 'room', depth: 1, draw: (ctx, r) => room(ctx, r) },
    {
      id: 'shaft',
      depth: 0.85,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 320, y: -40, w: 240, h: 330 },
      draw: (ctx, r) => shaft(ctx, r, [SPOT.x - 18, SPOT.y, SPOT.x + 18, SPOT.y], [TT.x - TT.rx - 14, TT.y + 4, TT.x + TT.rx + 18, TT.y + 4], '#dce6ff', 0.42, { streaks: 7, motes: 0 }),
    },
    { id: 'board', depth: 0.8, box: { x: 0, y: -10, w: W, h: 260 }, draw: (ctx, r) => boardStill(ctx, r) },
    { id: 'stage', depth: 0.6, box: { x: 300, y: 230, w: 240, h: 100 }, draw: (ctx, r) => stage(ctx, r) },
    { id: 'lot', depth: 0.6, motion: 'sprite', box: { x: PEEL_AT.x - 20, y: PEEL_AT.y - 12, w: 220 * PS + 80, h: 360 * PS + 30 }, draw: (ctx) => lot(ctx) },
    ...PADDLES.map((p) => ({
      id: p.id,
      depth: 0.42,
      motion: 'sprite' as const,
      liveOnly: p.id === 'padC',
      box: { x: p.x - 44, y: p.y - 40, w: 88, h: 160 },
      draw: (ctx: Ctx) => paddle(ctx, p),
    })),
    { id: 'rows', depth: 0.35, box: { x: 0, y: 296, w: W, h: H - 296 }, draw: (ctx, r) => rows(ctx, r) },
    { id: 'rostrum', depth: 0.12, box: { x: 0, y: 270, w: 340, h: H - 270 }, draw: (ctx, r) => rostrum(ctx, r) },
    { id: 'gavel', depth: 0.1, motion: 'sprite', box: { x: 40, y: 228, w: 200, h: 236 }, draw: (ctx) => ctx.drawImage(gavelImg(), 0, 0) },
    { id: 'moment', stillOnly: true, depth: 0.6, motion: 'sprite', box: { x: 60, y: 70, w: 440, h: 260 }, draw: (ctx) => stillMoment(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.16 }),
  shade: L.shade({ w: W, h: H }, 0.5),
};

registerCardScene(APPRAISER_CARD, (k) => {
  const moment = k.sprite('moment');
  const lotS = k.sprite('lot');
  lotS.pivot = [TT.x, TT.y - 60];
  const gavel = k.sprite('gavel');
  gavel.pivot = WRIST;
  const shaftS = k.sprite('shaft');
  const pads = PADDLES.map((p) => ({ p, s: k.sprite(p.id) }));
  for (const { p, s } of pads) s.pivot = [p.x, p.y + 60];
  // the dust hanging in the spot all through the loop, cool in its light, thickest where it pours onto the lot
  const spotDust = beamDust({
    beams: [
      {
        pts: [
          [SPOT.x - 18, SPOT.y],
          [SPOT.x + 18, SPOT.y],
          [TT.x + TT.rx + 16, TT.y],
          [TT.x - TT.rx - 16, TT.y],
        ],
        a: 0.75,
        // (thickest low in the cone, coming in from nothing where it lands on the turntable's top)
        fade: [TT.x, TT.y, SPOT.x, SPOT.y - 140],
      },
    ],
    drift: [
      [0, 1],
      [-1, 1],
    ],
    tile: 70,
    n: 60,
    col: '#e8f0ff',
    seed: 4,
    fadeIn: 0.3,
    slot: dustTiles,
  });
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      for (const ch of [' ', 'c', '0', '1', '2', '5', '6', '7', '9']) {
        glyph(ch);
        if (ch === '2') yield;
      }
      yield;
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      if (k.calm) return;
      const a = lotTurn(t);
      const c = Math.cos(a);
      lotS.scaleX = Math.max(0.03, c);
      lotS.alpha = sstep(0.04, 0.45, c);
      // (the swing: up and a little back round the wrist, nearer as it rises)
      const g = gavelAt(t);
      gavel.rotation = g * 0.55;
      gavel.y = g * 100;
      gavel.scaleX = gavel.scaleY = 1 - g * 0.16;
      const hit = t > T.slam && t < T.slam + 0.6 ? Math.exp(-(t - T.slam) * 6) : 0;
      shaftS.alpha = 0.85 + 0.1 * Math.sin(t * w(0.9)) + 0.25 * hit;
      for (const { p, s } of pads) {
        const { up, wob } = paddleAt(p, t);
        s.y = (1 - up) * 96;
        s.rotation = wob;
        s.alpha = sstep(0, 0.3, up);
      }
    },
    draw(ctx) {
      if (k.calm) return;
      const hit = t > T.slam && t < T.slam + 0.7 ? Math.exp(-(t - T.slam) * 5) : 0;
      // the board's face (characters, needle, SOLD), juddering at the slam
      ctx.save();
      ctx.translate(...k.shift(0.8));
      boardFace(ctx, t, hit > 0.2 ? Math.sin(t * 90) * hit * 1.2 : 0);
      // the bulbs brighten at each bid and at the slam
      const bid = BIDS.reduce((m, b) => (t >= b.t && t < b.t + 0.5 && b.v ? Math.max(m, 1 - (t - b.t) / 0.5) : m), 0);
      const lift = 0.35 * bid + 0.6 * hit;
      marquee(ctx, t);
      if (lift > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, (BD.x0 + BD.x1) / 2, (BD.y0 + BD.y1) / 2, 200, AMBER, 0.18 * lift);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      // the turntable's studs turning, the next lot's gold at its back
      ctx.save();
      ctx.translate(...k.shift(0.6));
      const ph = tableTurn(t);
      for (let i = 0; i < 12; i++) {
        const a = ph + (i / 12) * TAU;
        const z = Math.cos(a);
        if (z <= 0) continue;
        const sx = TT.x + Math.sin(a) * TT.rx * 0.98;
        const sy = TT.y + TT.h * 0.5 + z * TT.ry * 0.95;
        // (fading in as it comes round the drum's edge, never popping on)
        ctx.fillStyle = rgba('#ffe090', (0.35 + 0.55 * z) * sat(z / 0.15));
        ctx.beginPath();
        ctx.ellipse(sx, sy, 1.6 * z + 0.4, 1.8, 0, 0, TAU);
        ctx.fill();
      }
      const nx = nextAt(t);
      if (nx > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, TT.x, TT.y - 26, 70, '#ffc84a', 0.6 * nx);
        lightPool(ctx, TT.x, TT.y, TT.rx, TT.ry * 1.4, '#ffc84a', 0.45 * nx);
        twinkle(ctx, TT.x - 8, TT.y - 34, 7 * nx, nx, t * w(0.8));
        ctx.globalCompositeOperation = 'source-over';
      }
      // the glints off the lot as it's knocked down
      const gl = t > T.slam ? sat((t - T.slam) / 0.12) * Math.exp(-(t - T.slam - 0.12) * 1.6) : 0;
      peelGlints(ctx, Math.min(1, gl));
      ctx.restore();
      // the dust in the spot (never over a paddle raised in front of the cone)
      ctx.save();
      ctx.translate(...k.shift(0.85));
      const [sx0, sy0] = k.shift(0.85);
      const [px0, py0] = k.shift(0.42);
      const room = new Path2D();
      room.rect(-60, -80, W + 120, H + 160);
      for (const { p, s } of pads) {
        if (s.alpha <= 0.01) continue;
        // (its blade and handle where its sprite has them: risen, tilted round its foot, at its own depth)
        const shape = new Path2D();
        shape.ellipse(p.x, p.y, 26, 23, p.tilt, 0, TAU);
        shape.rect(p.x - 7, p.y, 14, 80);
        const m = new DOMMatrix()
          .translate(px0 - sx0, py0 - sy0 + s.y)
          .translate(p.x, p.y + 60)
          .rotate((s.rotation * 180) / Math.PI)
          .translate(-p.x, -(p.y + 60));
        room.addPath(shape, m);
      }
      ctx.clip(room, 'evenodd');
      spotDust(ctx, t / LOOP);
      ctx.restore();
      // the slam at the block
      if (hit > 0.01) {
        ctx.save();
        ctx.translate(...k.shift(0.12));
        slamFx(ctx, hit);
        ctx.restore();
      }
    },
  };
});
