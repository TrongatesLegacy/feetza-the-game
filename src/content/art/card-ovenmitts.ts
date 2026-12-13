// Oven Mitts' card (Epic: a window, always moving): the goalkeeper (the Epic gate, OM3). A football pitch on a rainy
// night under floodlights, seen from inside the goal, low behind the keeper: the posts at the edges, the net hanging
// from the crossbar overhead and dripping, the wet pitch running away with its white lines and puddles shining with
// the lights, the stand beyond with its glowing boards, the floodlight towers blazing at the corners and the rain
// streaking through their beams. In goal stands a peel, wearing a pair of huge quilted oven mitts. Out on the pitch
// three feet take their shots at it, one after another: Sneaker Steve fires a snowball (to freeze it), Cowboy Cal
// flings a net (to snatch it), Stinky Stan flicks a gob of glue (to stick it). The mitts catch the lot: the snowball
// bursts to powder, the net is batted away, the glue smacks into a mitt and gets shaken off; each catch a puff of
// flour. The peel never budges.
//
// (The gate put the feet "behind in the net"; feet are drawn toes to camera, so in the net behind a keeper we face
// they'd be hidden by it, and they can't shoot at it. They're the shooters out on the pitch instead, facing us, and
// the camera is in the net.)
//
// Far to near: the sky and the stand, the floodlights, the pitch (a ground painted pixel by pixel in its own
// perspective: mown stripes, the lines, puddles holding the lights), the posts and the net; live: the rain, the rings
// in the puddles, the feet and their shots, the keeper and its mitts, the catches.

import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { rimLit } from '../../art/scene/burn';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { skyFill } from '../../art/scene/sky';
import { type Ground, groundShade } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('ovenmitts');

const W = 560;
const H = 300;
const LOOP = 4.4;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** A time from a beat at t0, taken the short way round the loop (−LOOP/2 … LOOP/2): a wind-up just before a beat
 *  early in the loop happens at the end of the one before. */
const since = (t: number, t0: number) => ((((t - t0 + LOOP / 2) % LOOP) + LOOP) % LOOP) - LOOP / 2;
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#14121e';

/** The pitch: the horizon (the stand's foot), the vanishing point, the frame's foot. */
const G: Ground = { horizon: 128, vx: 280, foot: 300, w: W };
const FOCAL = W * 0.9;
/** The goal line's depth (Z units), the six-yard line's, the penalty area's and its spot. */
const Z_GOAL = 1.1 * FOCAL;
const Z_SIX = Z_GOAL + 413;
const Z_BOX = Z_GOAL + 1238;
const Z_SPOT = Z_GOAL + 825;
/** The floodlights at the far corners: their lamp banks. */
const LAMPS = [
  { x: 52, y: 30 },
  { x: 512, y: 26 },
];
/** The keeper: its blade's middle and radius; its mitts at rest. */
const KEEP = { x: 286, y: 148, r: 62 };
const MITT = { w: 92, h: 110 };
const REST = [
  { x: KEEP.x - 96, y: KEEP.y + 34 },
  { x: KEEP.x + 96, y: KEEP.y + 34 },
];
/** The shooters out on the pitch: where they stand (their soles), how wide. */
const FEET = [
  { id: 'sneaker', x: 74, y: 200, w: 48 },
  { id: 'bob', x: 488, y: 194, w: 50 },
  { id: 'stan', x: 128, y: 176, w: 40 },
];
/** The shots: who, when it leaves the foot and is caught, by which mitt (0 left, 1 right, 2 both), where. */
const SHOTS = [
  { kind: 'snow' as const, foot: 0, t0: 0.15, t1: 0.95, mitt: 0, at: { x: 196, y: 146 } },
  { kind: 'net' as const, foot: 1, t0: 0.6, t1: 1.5, mitt: 1, at: { x: 384, y: 128 } },
  { kind: 'glue' as const, foot: 2, t0: 1.62, t1: 2.45, mitt: 2, at: { x: KEEP.x, y: 88 } },
];
/** How far above a mitt's middle (its wrist) a catch lands: in its fingers. */
const CATCH_DY = 56;
/** The still: the snowball just caught (bursting into powder, the puff), the net on its way. */
const STILL_T = 2.52;

// ——— a little noise ———

function vn(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
function fbm(x: number, y: number, seed: number, oct = 3): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += vn(x, y, seed + o * 13) * a;
    n += a;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s / n;
}
type V3 = [number, number, number];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ——— the world ———

/** The night: low cloud lit from below by the floodlights, the rain's haze. */
function sky(ctx: Ctx): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: G.horizon + 2 }, [
    [0, '#0c0e1e'],
    [0.5, '#1a2038'],
    [0.85, '#2e3450'],
    [1, '#3a4060'],
  ]);
  // the cloud's underside catching the lights
  for (const l of LAMPS) {
    const g = ctx.createRadialGradient(l.x, l.y - 10, 4, l.x, l.y - 10, 200);
    g.addColorStop(0, rgba('#8a96c0', 0.35));
    g.addColorStop(1, rgba('#8a96c0', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, G.horizon);
  }
}

/** The stand across the far side: its roof, tiers of a crowd in the dark (dots of colour, a few camera flashes'
 *  worth of pale faces), the advertising boards glowing along the touchline. */
function stand(ctx: Ctx, r: R): void {
  const top = 92;
  const foot = G.horizon - 6;
  // the roof and its shadow
  ctx.fillStyle = '#0e101c';
  ctx.beginPath();
  ctx.moveTo(-4, top + 2);
  ctx.lineTo(W + 4, top - 4);
  ctx.lineTo(W + 4, top + 6);
  ctx.lineTo(-4, top + 10);
  ctx.closePath();
  ctx.fill();
  // the tiers
  const g = ctx.createLinearGradient(0, top + 6, 0, foot);
  g.addColorStop(0, '#141828');
  g.addColorStop(1, '#262a40');
  ctx.fillStyle = g;
  ctx.fillRect(0, top + 6, W, foot - top - 6);
  // the crowd: dots of shirts and faces under umbrellas, lit a little more near the lights
  for (let i = 0; i < 900; i++) {
    const x = r() * W;
    const y = top + 10 + r() * (foot - top - 12);
    const near = Math.max(...LAMPS.map((l) => Math.exp(-(((x - l.x) / 160) ** 2))));
    const col = ['#c8384a', '#3a5ab8', '#e8d8c0', '#f0c040', '#d8d8e0', '#2a8a5a'][Math.floor(r() * 6)];
    ctx.fillStyle = rgba(mix(col, '#1a1e30', 0.55 - near * 0.3), 0.8);
    ctx.fillRect(x, y, 1.6, 1.3);
  }
  // the roof's lights: a row of small lamps under its lip
  for (let x = 10; x < W; x += 22) {
    glowFast(ctx, x, top + 9, 5, '#ffe8c0', 0.35);
  }
  // the boards: glowing panels
  const cols = ['#e8402a', '#2a6ae8', '#f0c020', '#2ac06a', '#e8402a', '#8a4ae8'];
  for (let i = 0; i < 7; i++) {
    const x0 = -10 + i * 84;
    const col = cols[i % cols.length];
    ctx.fillStyle = col;
    ctx.fillRect(x0, foot - 1, 80, 7);
    ctx.fillStyle = rgba('#ffffff', 0.55);
    for (let j = 0; j < 5; j++) ctx.fillRect(x0 + 10 + j * 13, foot + 1, 8, 3);
    glowFast(ctx, x0 + 40, foot + 3, 30, col, 0.25);
  }
}

/** The floodlight towers: a lattice mast up out of the stand, its bank of lamps blazing, the glare round them. */
function floodlights(ctx: Ctx): void {
  for (const l of LAMPS) {
    // the mast
    ctx.strokeStyle = '#2a2e40';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(l.x - 4, l.y + 12);
    ctx.lineTo(l.x - 8, G.horizon - 30);
    ctx.moveTo(l.x + 4, l.y + 12);
    ctx.lineTo(l.x + 8, G.horizon - 30);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let y = l.y + 16; y < G.horizon - 34; y += 8) {
      ctx.beginPath();
      ctx.moveTo(l.x - 5, y);
      ctx.lineTo(l.x + 6, y + 8);
      ctx.stroke();
    }
    // its beam down through the rain onto the pitch
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tx = l.x < W / 2 ? l.x + 150 : l.x - 150;
    const bg = ctx.createLinearGradient(l.x, l.y, tx, G.horizon + 40);
    bg.addColorStop(0, rgba('#c8d8ff', 0.16));
    bg.addColorStop(1, rgba('#c8d8ff', 0));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(l.x - 16, l.y + 8);
    ctx.lineTo(l.x + 16, l.y + 8);
    ctx.lineTo(tx + 120, G.horizon + 60);
    ctx.lineTo(tx - 120, G.horizon + 60);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // the bank: a frame of lamps, 4 by 3
    ctx.fillStyle = '#20222e';
    ctx.fillRect(l.x - 20, l.y - 10, 40, 24);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, l.x, l.y + 2, 110, '#c8d8ff', 0.35);
    glowFast(ctx, l.x, l.y + 2, 44, '#f0f4ff', 0.7);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        glowFast(ctx, l.x - 14 + i * 9.4, l.y - 4 + j * 8, 6, '#ffffff', 1);
      }
    ctx.restore();
  }
}

const GRASS_A: V3 = [30, 98, 46];
const GRASS_B: V3 = [58, 146, 70];
/** The pitch as a ground shader: mown stripes across it, wet grass with a sheen, the white lines, and puddles: dark
 *  water holding the floodlights (the glow). */
function pitchShader(X: number, Z: number, fw: number): [number, number, number, number] {
  const z = Z / FOCAL;
  const stripe = Math.floor((Z - Z_GOAL) / 300) % 2 === 0 ? 1 : 0;
  let col = mix3(GRASS_A, GRASS_B, stripe);
  const n = fbm(X * 0.02, Z * 0.02, 3);
  col = mix3(col, [20, 70, 36], sat(0.55 - n) * 0.6);
  // the lines: the goal line, the six-yard box's front and the penalty area's, the spot and the arc
  const lw = 10 + fw * 0.6;
  const line = (d: number) => Math.abs(d) < lw;
  let onLine = line(Z - Z_GOAL) || line(Z - Z_SIX) || line(Z - Z_BOX);
  if (Z < Z_SIX && Z > Z_GOAL && line(Math.abs(X) - 690)) onLine = true;
  if (Math.hypot(X, Z - Z_SPOT) < 18) onLine = true;
  const arc = Math.hypot(X, Z - Z_SPOT);
  if (Z > Z_BOX && Math.abs(arc - 690) < lw) onLine = true;
  if (onLine) col = mix3(col, [244, 246, 244], 0.95);
  // the wet sheen: the floodlights' long reflections down the pitch towards us
  let glow = 0;
  for (const l of LAMPS) {
    const dx = X / z - (l.x - G.vx);
    const k = Math.exp(-((dx / (18 + 50 / Math.sqrt(z))) ** 2));
    col = mix3(col, [200, 214, 240], k * 0.12);
    glow += k * 0.03;
  }
  // puddles: dark, glassy, the lights in them
  const p = fbm(X * 0.0035, Z * 0.008, 17, 3);
  const pud = sat((p - 0.6) * 12);
  if (pud > 0) {
    col = mix3(col, [26, 32, 52], pud * 0.85);
    for (const l of LAMPS) {
      const dx = X / z - (l.x - G.vx);
      glow += pud * Math.exp(-((dx / 26) ** 2)) * 0.35;
    }
    glow += pud * sat((vn(X * 0.05, Z * 0.05, 5) - 0.75) * 4) * 0.3;
  }
  return [col[0], col[1], col[2], Math.min(1, glow)];
}

function pitch(ctx: Ctx): void {
  groundShade(ctx, { x: 0, y: G.horizon, w: W, h: H - G.horizon }, G, { color: '#2a3048', far: 0.6 }, pitchShader, { glow: '#e8f0ff', bloom: 2 });
}

/** The goal, from inside it: the posts at the edges (white, wet, the floodlights down their sides), the crossbar
 *  across the top, the net: its roof running back overhead and its sides hanging at the edges, sagging, beaded. */
function goal(ctx: Ctx): void {
  // the net: a mesh in perspective over the top band and the side panels
  ctx.save();
  ctx.strokeStyle = rgba('#d8dce8', 0.5);
  ctx.lineWidth = 1.1;
  // the roof: lines running back from the crossbar towards us, and across
  for (let i = -14; i <= 14; i++) {
    const x0 = KEEP.x + i * 22;
    ctx.beginPath();
    ctx.moveTo(x0, 22);
    ctx.quadraticCurveTo(KEEP.x + i * 30, 14, KEEP.x + i * 46, -4);
    ctx.stroke();
  }
  for (let j = 0; j < 4; j++) {
    const y = 20 - j * 6;
    ctx.beginPath();
    ctx.moveTo(-4, y + 4);
    ctx.quadraticCurveTo(W / 2, y + 10 - j * 1.5, W + 4, y + 4);
    ctx.stroke();
  }
  // the side panels: hanging from the posts, the mesh fanning out towards us
  for (const s of [-1, 1]) {
    const px = s < 0 ? 26 : W - 26;
    for (let j = 0; j < 9; j++) {
      const y = 22 + j * 30;
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.quadraticCurveTo(px - s * 14, y + 8, px - s * 32, y + 18);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = px - s * (i * 8 + 4);
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x - s * 2, H);
      ctx.stroke();
    }
  }
  ctx.restore();
  // the crossbar and the posts: white tubes, wet, lit along their inner edges
  const tube = (x0: number, y0: number, x1: number, y1: number, wd: number) => {
    ctx.strokeStyle = '#a8acb8';
    ctx.lineWidth = wd;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = '#f4f6fa';
    ctx.lineWidth = wd * 0.55;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.9);
    ctx.lineWidth = wd * 0.16;
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 === x0 ? wd * 0.2 : 0), y0 - (x1 === x0 ? 0 : wd * 0.2));
    ctx.lineTo(x1 + (x1 === x0 ? wd * 0.2 : 0), y1 - (x1 === x0 ? 0 : wd * 0.2));
    ctx.stroke();
    ctx.lineCap = 'butt';
  };
  tube(-10, 22, W + 10, 22, 13);
  tube(22, 22, 22, H + 10, 15);
  tube(W - 22, 22, W - 22, H + 10, 15);
  // beads of rain along the crossbar's underside
  ctx.fillStyle = rgba('#e8f0ff', 0.8);
  for (let x = 30; x < W - 30; x += 17) {
    ctx.beginPath();
    ctx.arc(x + hash(x) * 6, 29.5, 1.3, 0, TAU);
    ctx.fill();
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx);
  stand(ctx, r);
  floodlights(ctx);
  pitch(ctx);
  goal(ctx);
}

// ——— the parts ———

/** The keeper: a plain wooden peel, its blade up. */
const PEEL_K = KEEP.r / PEEL_HEAD.r;
const PEEL: PeelLook = {
  shape: 'square',
  head: ['#e8c08a', '#c89a62', '#7a5028'],
  handle: ['#b8844a', '#5a3818'],
  pattern: 'grain',
  patternColor: '#6a4220',
  trail: '#f6cf94',
  seed: 'ovenmittspeel',
};

/** An oven mitt: puffy quilted red cotton, white diamond stitching, a big thumb, a checked cuff and a hanging loop;
 *  wet, the floodlights rimming it from behind. Painted upright, its thumb on the right (mirrored for the other
 *  hand), at 1 unit a texel; `splay` its thumb out (0…1, a catch). */
function mittCanvas(splay: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(MITT.w + 16, MITT.h + 12);
  x.translate(8, 4);
  const mw = MITT.w;
  const mh = MITT.h;
  const body = (p: Ctx) => {
    // the mitten: a rounded paddle, the thumb out to the right
    p.moveTo(10, mh - 18);
    p.bezierCurveTo(2, mh * 0.45, 2, 6, mw * 0.4, 2);
    p.bezierCurveTo(mw * 0.72, 0, mw * 0.76, mh * 0.3, mw * 0.72, mh * 0.46);
    // the thumb
    const ta = 0.35 + splay * 0.5;
    p.quadraticCurveTo(mw * 0.8 + Math.cos(ta) * 4, mh * 0.34 - Math.sin(ta) * 10, mw * 0.94 + splay * 4, mh * 0.36 - splay * 6);
    p.bezierCurveTo(mw + 2 + splay * 4, mh * 0.42 - splay * 4, mw * 0.92, mh * 0.62, mw * 0.74, mh - 18);
    p.closePath();
  };
  solid(x, body, { x: 0, y: 0, w: mw, h: mh }, 'canvas', '#dc2a26', { line: 2, ink: INK, form: 1 });
  x.save();
  body(x);
  x.clip();
  // the quilting: big puffed diamonds, each swelling (lit on its top, shaded at its seams), the seams sunk and
  // stitched
  const step = 26;
  const diamonds: [number, number][] = [];
  for (let i = -2; i < 6; i++) for (let j = -1; j < 6; j++) diamonds.push([i * step + (j % 2) * (step / 2), j * step * 0.62]);
  for (const [cx, cy] of diamonds) {
    const g = x.createRadialGradient(cx - 3, cy - 5, 1, cx, cy, step * 0.62);
    g.addColorStop(0, rgba('#ff8a78', 0.55));
    g.addColorStop(0.55, rgba('#e83a30', 0));
    g.addColorStop(1, rgba('#4a0608', 0.45));
    x.fillStyle = g;
    x.fillRect(cx - step, cy - step, step * 2, step * 2);
  }
  const seam = (x0: number, y0: number, x1: number, y1: number) => {
    x.strokeStyle = rgba('#5a0a0c', 0.7);
    x.lineWidth = 2.2;
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(x1, y1);
    x.stroke();
    x.strokeStyle = rgba('#ffd8d0', 0.75);
    x.lineWidth = 1;
    x.setLineDash([3, 2.6]);
    x.beginPath();
    x.moveTo(x0 + 0.8, y0 - 0.8);
    x.lineTo(x1 + 0.8, y1 - 0.8);
    x.stroke();
    x.setLineDash([]);
  };
  for (let k = -4; k < 8; k++) {
    seam(k * step, 0, k * step + mh * 0.62 * 1.6, mh);
    seam(k * step + mh * 0.62 * 1.6, 0, k * step, mh);
  }
  // its volume: the light from above and behind along its top, the shade down its far side, the thumb's crease
  const v = x.createRadialGradient(mw * 0.32, mh * 0.18, 4, mw * 0.4, mh * 0.45, mw * 0.8);
  v.addColorStop(0, rgba('#ffffff', 0.18));
  v.addColorStop(0.5, rgba('#ffffff', 0));
  v.addColorStop(1, rgba('#2a0204', 0.5));
  x.fillStyle = v;
  x.fillRect(0, 0, mw + 6, mh);
  x.strokeStyle = rgba('#3a0406', 0.8);
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(mw * 0.72, mh * 0.46);
  x.quadraticCurveTo(mw * 0.7, mh * 0.6, mw * 0.66, mh * 0.7);
  x.stroke();
  // the fold's shadow under the cuff
  const fs = x.createLinearGradient(0, mh - 34, 0, mh - 20);
  fs.addColorStop(0, rgba('#1a0204', 0));
  fs.addColorStop(1, rgba('#1a0204', 0.55));
  x.fillStyle = fs;
  x.fillRect(0, mh - 34, mw + 6, 14);
  // the wet: a cold sheen down its left (the floodlight behind), drops beaded on it
  const g = x.createLinearGradient(0, 0, mw, 0);
  g.addColorStop(0, rgba('#c8d8ff', 0.45));
  g.addColorStop(0.18, rgba('#c8d8ff', 0));
  g.addColorStop(0.85, rgba('#c8d8ff', 0));
  g.addColorStop(1, rgba('#c8d8ff', 0.3));
  x.fillStyle = g;
  x.fillRect(0, 0, mw + 6, mh);
  for (let i = 0; i < 10; i++) {
    const dx = 8 + hash(i + 3) * (mw - 16);
    const dy = 6 + hash(i + 9) * (mh - 30);
    x.fillStyle = rgba('#ffffff', 0.75);
    x.beginPath();
    x.arc(dx, dy, 1.2, 0, TAU);
    x.fill();
  }
  x.restore();
  // the floodlight along its top edge
  x.strokeStyle = rgba('#f0f4ff', 0.85);
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(8, mh * 0.3);
  x.bezierCurveTo(6, 10, mw * 0.3, 3, mw * 0.45, 3.5);
  x.stroke();
  // the cuff: white and blue gingham, a red loop hanging off it
  const cuff = (p: Ctx) => p.roundRect(6, mh - 22, mw * 0.76, 20, 5);
  solid(x, cuff, { x: 6, y: mh - 22, w: mw * 0.76, h: 20 }, 'canvas', '#f0f0f4', { line: 1.6, ink: INK });
  x.save();
  cuff(x);
  x.clip();
  x.fillStyle = rgba('#3a6ac8', 0.45);
  for (let i = 0; i < 9; i++) x.fillRect(6 + i * 7, mh - 22, 3.5, 20);
  for (let j = 0; j < 4; j++) x.fillRect(6, mh - 20 + j * 5.5, mw, 2.5);
  x.restore();
  x.strokeStyle = '#a82020';
  x.lineWidth = 2.2;
  x.beginPath();
  x.arc(14, mh - 2, 5, Math.PI * 0.2, Math.PI * 1.1);
  x.stroke();
  return c;
}

const NIGHT: FootLight = {
  key: { from: [-0.3, -0.9], lit: '#ffffff', shade: '#6a74a0' },
  wash: '#f0f4ff',
  bounce: { col: '#4a8a5a', a: 0.25 },
  rims: [
    { from: [-0.9, -0.5], col: '#e8f0ff', a: 1, w: 3 },
    { from: [0.9, -0.5], col: '#e8f0ff', a: 0.9, w: 3 },
  ],
};

interface FootParts {
  rest: LitFoot;
  flick: LitFoot;
  col: HTMLCanvasElement;
  colF: HTMLCanvasElement;
}
interface Parts {
  peel: HTMLCanvasElement;
  mitt: HTMLCanvasElement;
  mittOpen: HTMLCanvasElement;
  feet: FootParts[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  // (the peel's skin, shrunk to the size it's drawn at; the full-size one let go)
  const full = drawPeelSkin(PEEL);
  const [sh, px] = makeCanvas(Math.ceil(full.width * PEEL_K), Math.ceil(full.height * PEEL_K));
  px.drawImage(full, 0, 0, sh.width, sh.height);
  full.width = full.height = 0;
  // its back to us, away from the lights: shaded, darkest low down; then the floodlights along its edges
  px.globalCompositeOperation = 'source-atop';
  const g = px.createLinearGradient(0, 0, 0, sh.height);
  g.addColorStop(0, rgba('#1a1028', 0.1));
  g.addColorStop(0.45, rgba('#1a1028', 0.38));
  g.addColorStop(1, rgba('#1a1028', 0.55));
  px.fillStyle = g;
  px.fillRect(0, 0, sh.width, sh.height);
  const peel = rimLit(sh, [
    { from: [-0.7, -0.7], col: '#e8f0ff', a: 1, w: 3 },
    { from: [0.7, -0.7], col: '#e8f0ff', a: 0.9, w: 3 },
  ]);
  sh.width = sh.height = 0;
  yield;
  const mitt = mittCanvas(0);
  const mittOpen = mittCanvas(1);
  yield;
  const feet: FootParts[] = [];
  const dark = { col: '#0a0c18', a: 0.45 };
  for (const [i, f] of FEET.entries()) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: 0.1, wiggle: [0.1, -0.05, 0.1, 0, 0.05 * i] }), f.w, { leg: 120, light: NIGHT }));
    yield;
    const flick = legTop(yield* litFootSteps(f.id, pose({ curl: 0.75, wiggle: [0.3, 0.2, 0.25, 0.2, 0.3] }), f.w, { leg: 120, light: NIGHT }));
    yield;
    feet.push({ rest, flick, col: legColumn(rest, dark), colF: legColumn(flick, dark) });
  }
  return (partsC.v = { peel, mitt, mittOpen, feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
const PUFF = { cache: C.map<string, HTMLCanvasElement[]>(), size: 32 };

// ——— the beats ———

/** A shot in flight (0…1 from the foot to the mitt): where, how big (it comes at us), its spin. */
function shotAt(s: (typeof SHOTS)[number], t: number): { x: number; y: number; s: number; u: number } | null {
  const u = (t - s.t0) / (s.t1 - s.t0);
  if (u < 0 || u >= 1) return null;
  const f = FEET[s.foot];
  const x = lerp(f.x, s.at.x, u);
  const y = lerp(f.y - f.w * 0.5, s.at.y, u) - 46 * 4 * u * (1 - u);
  return { x, y, s: lerp(0.45, 1, u ** 1.3), u };
}

/** Each mitt: where (reaching for its catch, snapping back), how open, a squash and a shake after the catch. */
function mittAt(i: number, t: number): { x: number; y: number; rot: number; open: boolean; sq: number } {
  let x = REST[i].x + Math.sin(w(TAU * 2) * t + i * 2) * 3;
  let y = REST[i].y + Math.sin(w(TAU * 3) * t + i) * 3;
  let rot = (i ? 1 : -1) * 0.12;
  let open = false;
  let sq = 0;
  for (const s of SHOTS) {
    if (s.mitt !== i && s.mitt !== 2) continue;
    // the reach: out to the catch as the shot comes, held, then back
    const reach = sstep(s.t1 - 0.45, s.t1 - 0.05, t) * (1 - sstep(s.t1 + 0.35, s.t1 + 0.8, t));
    if (reach <= 0) continue;
    // (the mitt goes to where the shot lands in its fingers: the shot at its top edge, still in sight over it)
    const at = s.mitt === 2 ? { x: s.at.x + (i ? 30 : -30), y: s.at.y + CATCH_DY * 0.6 } : { x: s.at.x, y: s.at.y + CATCH_DY };
    x = lerp(x, at.x, reach);
    y = lerp(y, at.y, reach);
    rot = lerp(rot, s.mitt === 2 ? (i ? -0.5 : 0.5) : (i ? 0.5 : -0.5), reach);
    open = t < s.t1 && reach > 0.4;
    const k = t - s.t1;
    if (k > 0 && k < 0.5) sq = Math.sin((k / 0.5) * Math.PI) * Math.exp(-k * 4);
    // the glue: shaken off, a quick wag
    if (s.kind === 'glue' && k > 0.45 && k < 1.0) rot += Math.sin((k - 0.45) * 40) * 0.25 * (1 - (k - 0.45) / 0.55);
  }
  return { x, y, rot, open, sq };
}

/** The keeper's blade: a lean towards each save, a bob. */
function keepAt(t: number): { tilt: number; dy: number } {
  let tilt = 0;
  for (const s of SHOTS) {
    const k = sstep(s.t1 - 0.45, s.t1 - 0.05, t) * (1 - sstep(s.t1 + 0.35, s.t1 + 0.8, t));
    tilt += k * (s.at.x - KEEP.x) * 0.0015;
  }
  return { tilt, dy: Math.sin(w(TAU * 2) * t) * 1.5 };
}

/** A shooter: the wind-up (rocked back), the flick (toes curled hard, rocked forward), back to rest. */
function footAt(i: number, t: number): { tilt: number; which: 'rest' | 'flick'; lift: number } {
  const s = SHOTS.find((q) => q.foot === i)!;
  const k = since(t, s.t0);
  const wind = sstep(-0.35, -0.08, k) * (1 - sstep(-0.08, 0, k));
  const flick = k >= 0 && k < 0.35 ? Math.sin((k / 0.35) * Math.PI) : 0;
  return { tilt: -0.18 * wind + 0.2 * flick + Math.sin(w(TAU * 2) * t + i * 2.1) * 0.04, which: k >= -0.05 && k < 0.3 ? 'flick' : 'rest', lift: flick * 10 };
}

// ——— live layers ———

/** The rain: streaks falling at a slant, brightest in the floodlights' beams; every drop falls a whole number of times
 *  a loop. */
function rain(ctx: Ctx, t: number, near: boolean): void {
  const n = near ? 50 : 110;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const seed = i + (near ? 500 : 0);
    const x0 = hash(seed) * (W + 60) - 30;
    const sp = near ? 3 + (i % 2) : 2 + (i % 3);
    const ph = (cyc(sp) * t + hash(seed + 1)) % 1;
    const y = ph * (H + 60) - 30;
    const x = x0 + (y / H) * 30;
    const len = near ? 22 : 12;
    let beam = 0;
    for (const l of LAMPS) beam = Math.max(beam, Math.exp(-(((x - (l.x + (y - l.y) * (l.x < W / 2 ? 0.55 : -0.55))) / 90) ** 2)));
    ctx.strokeStyle = rgba('#dce8ff', (near ? 0.32 : 0.2) + beam * 0.4);
    ctx.lineWidth = near ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len * 0.12, y + len);
    ctx.stroke();
  }
  ctx.restore();
}

/** The rings the rain makes in the puddles and on the wet pitch near us. */
function rings(ctx: Ctx, t: number): void {
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const ph = (cyc(3) * t + hash(i + 40)) % 1;
    const x = 40 + hash(i + 41) * (W - 80);
    const y = 220 + hash(i + 42) * 72;
    const rr = 2 + ph * 10 * (y / 260);
    ctx.strokeStyle = rgba('#e8f0ff', 0.45 * (1 - ph));
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.3, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function feet(ctx: Ctx, P: Parts, t: number): void {
  // (far to near)
  const order = [2, 0, 1];
  for (const i of order) {
    const f = FEET[i];
    const p = P.feet[i];
    const s = footAt(i, t);
    const lf = s.which === 'flick' ? p.flick : p.rest;
    const st = { tilt: s.tilt, sx: 1, sy: 1, lift: (s.lift * 220) / f.w };
    groundShadow(ctx, f.x + 2, f.y + 2, f.w * 0.5, 5, 0.55, '#050810');
    // its reflection on the wet pitch
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.translate(f.x, f.y + 2);
    ctx.scale(1, -0.5);
    drawLitFoot(ctx, lf, { tilt: -s.tilt, sx: 1, sy: 1, lift: 0 }, 0, 0, f.w);
    ctx.restore();
    drawLegColumn(ctx, lf, s.which === 'flick' ? p.colF : p.col, st, f.x, f.y, f.w, 220);
    drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
    // the kick's spray off the wet grass
    const k = since(t, SHOTS.find((q) => q.foot === i)!.t0);
    if (k > -0.02 && k < 0.45) {
      const a = 1 - sstep(0.15, 0.45, k);
      ctx.fillStyle = rgba('#e8f0ff', 0.8 * a);
      for (let j = 0; j < 12; j++) {
        const an = -Math.PI * (0.15 + hash(j + i * 20) * 0.7);
        const v = 40 + hash(j + i * 20 + 1) * 60;
        const kk = Math.max(0, k);
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(an) * v * kk, f.y - 2 + Math.sin(an) * v * kk + 200 * kk * kk, 1.2, 0, TAU);
        ctx.fill();
      }
    }
  }
}

/** A snowball: white, packed, blue in its shade; a glint. */
function snowball(ctx: Ctx, x: number, y: number, rad: number, rot: number): void {
  const g = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.35, rad * 0.1, x, y, rad);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#dce8f8');
  g.addColorStop(1, '#7a90c0');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + rot;
    const rr = rad * (0.92 + hash(i) * 0.12);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, rad * 1.8, '#c8dcff', 0.35);
  ctx.restore();
}

/** A thrown net: a square of mesh with lead weights at its corners, spread and spinning. */
function netShot(ctx: Ctx, x: number, y: number, sz: number, rot: number, spread: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const h = sz * (0.6 + spread * 0.4);
  const corners: [number, number][] = [
    [-h, -h * 0.8],
    [h, -h],
    [h * 0.9, h],
    [-h, h * 0.9],
  ];
  ctx.strokeStyle = '#d89450';
  ctx.lineWidth = Math.max(1.6, sz * 0.08);
  ctx.shadowColor = rgba('#2a1406', 0.8);
  ctx.shadowOffsetY = Math.max(1, sz * 0.03);
  const pt = (u: number, v: number): [number, number] => {
    const top = [lerp(corners[0][0], corners[1][0], u), lerp(corners[0][1], corners[1][1], u)];
    const bot = [lerp(corners[3][0], corners[2][0], u), lerp(corners[3][1], corners[2][1], u)];
    const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * h * 0.25;
    return [lerp(top[0], bot[0], v), lerp(top[1], bot[1], v) + sag];
  };
  for (let i = 0; i <= 5; i++) {
    ctx.beginPath();
    for (let j = 0; j <= 8; j++) {
      const [px, py] = pt(i / 5, j / 8);
      if (j) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let j = 0; j <= 8; j++) {
      const [px, py] = pt(j / 8, i / 5);
      if (j) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#4a4e5a';
    ctx.beginPath();
    ctx.arc(cx, cy, sz * 0.12 + 1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#e8f0ff', 0.7);
    ctx.beginPath();
    ctx.arc(cx - sz * 0.03, cy - sz * 0.04, sz * 0.04 + 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A gob of glue: glossy acid green, wobbling, a string trailing. */
function glue(ctx: Ctx, x: number, y: number, rad: number, ph: number): void {
  ctx.fillStyle = '#7ad82a';
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const rr = rad * (1 + Math.sin(a * 3 + ph * 9) * 0.12);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a5a0a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const g = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.4, 0, x, y, rad);
  g.addColorStop(0, rgba('#f0ffc0', 0.85));
  g.addColorStop(0.4, rgba('#b0f050', 0));
  g.addColorStop(1, rgba('#1a4a0a', 0.5));
  ctx.fillStyle = g;
  ctx.fill();
}

/** The shots in flight, and what's left of each after its catch: the snow's powder, the net batted off and falling,
 *  the glue stuck to the mitt then flung off in a string, each catch's puff of flour. */
function shots(ctx: Ctx, t: number, mits: ReturnType<typeof mittAt>[], front: boolean): void {
  const set = billows('#f4f0ea', true, PUFF);
  for (const s of SHOTS) {
    const f = shotAt(s, t);
    if (f && !front) {
      // its trail: a streak of rain it tears through
      ctx.strokeStyle = rgba('#e8f0ff', 0.25);
      ctx.lineWidth = 6 * f.s;
      const b = shotAt(s, t - 0.08);
      if (b) {
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(f.x, f.y);
        ctx.stroke();
      }
      if (s.kind === 'snow') snowball(ctx, f.x, f.y, 30 * f.s, t * 6);
      else if (s.kind === 'net') netShot(ctx, f.x, f.y, 60 * f.s, t * 5, f.u);
      else glue(ctx, f.x, f.y, 30 * f.s, t);
      continue;
    }
    const k = t - s.t1;
    if (k < 0 || k > 1.6) continue;
    const mm = s.mitt === 2 ? { x: (mits[0].x + mits[1].x) / 2, y: (mits[0].y + mits[1].y) / 2 } : mits[s.mitt];
    // (the catch point, up in its fingers)
    const m = { x: mm.x, y: mm.y - (s.mitt === 2 ? CATCH_DY * 0.6 : CATCH_DY) + 24 };
    if (front) {
      // the puff of flour: out of the mitt at the catch, drifting up and thinning
      if (k < 1.1) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + hash(i + s.t1 * 10);
          const d = (1 - Math.exp(-k * 5)) * (24 + hash(i) * 14);
          const rr = 14 + k * 34;
          ctx.globalAlpha = 0.7 * (1 - sstep(0.2, 1.1, k));
          ctx.drawImage(set[i % 4], m.x + Math.cos(a) * d - rr, m.y - 10 + Math.sin(a) * d * 0.7 - k * 16 - rr, rr * 2, rr * 2);
        }
        ctx.globalAlpha = 1;
      }
      // the snowball's powder: a burst of white and flakes falling
      if (s.kind === 'snow') {
        for (let i = 0; i < 22; i++) {
          const a = -Math.PI * hash(i + 3) * 1.2 + 0.1;
          const v = 60 + hash(i + 4) * 90;
          const x = m.x + Math.cos(a) * v * k * 0.8;
          const y = m.y - 16 + Math.sin(a) * v * k + 180 * k * k;
          const al = 1 - sstep(0.5, 1.4, k);
          ctx.fillStyle = rgba('#ffffff', 0.9 * al);
          ctx.beginPath();
          ctx.arc(x, y, 1 + hash(i + 5) * 2, 0, TAU);
          ctx.fill();
        }
        if (k < 0.15) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          glowFast(ctx, m.x, m.y - 14, 34, '#e8f4ff', 0.7 * (1 - k / 0.15));
          ctx.restore();
        }
      }
      // the glue: stuck to the mitts, then flung off in a string, falling
      if (s.kind === 'glue') {
        if (k < 0.75) {
          glue(ctx, m.x, m.y - 42, 24 * (1 + Math.sin(k * 20) * 0.08), t);
          ctx.strokeStyle = rgba('#ffffff', 0.6);
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.strokeStyle = rgba('#9ae040', 0.8);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(mits[0].x + 8, mits[0].y - 22);
          ctx.quadraticCurveTo(m.x, m.y - 6 + k * 20, mits[1].x - 8, mits[1].y - 22);
          ctx.stroke();
        } else {
          const kk = k - 0.75;
          const gx = m.x + 120 * kk;
          const gy = m.y - 24 - 120 * kk + 300 * kk * kk;
          if (gy < 290) glue(ctx, gx, gy, 11, t);
          else if (kk < 1.05) {
            // the splat on the pitch
            ctx.fillStyle = rgba('#7ad82a', 0.8 * (1 - sstep(0.6, 1.05, kk)));
            ctx.beginPath();
            ctx.ellipse(gx, 290, 16, 4, 0, 0, TAU);
            ctx.fill();
          }
        }
      }
      // the net: batted away, tumbling off to the right and down
      if (s.kind === 'net') {
        const kk = Math.max(0, k - 0.12);
        const nx = m.x + 90 * kk;
        const ny = m.y - 20 - 60 * kk + 150 * kk * kk;
        if (k < 0.12) netShot(ctx, m.x - 4, m.y - 30, 52, 0.3, 1);
        else if (ny < H + 30) netShot(ctx, nx, ny, 52 * (1 - kk * 0.2), 0.3 + kk * 6, 1 - kk * 0.4);
      }
    }
  }
}

function keeper(ctx: Ctx, P: Parts, t: number, mits: ReturnType<typeof mittAt>[]): void {
  const k = keepAt(t);
  // its shadow on the pitch, and its reflection in the wet
  groundShadow(ctx, KEEP.x, 292, 40, 7, 0.5, '#050810');
  ctx.save();
  ctx.translate(KEEP.x, KEEP.y + k.dy);
  ctx.rotate(k.tilt);
  ctx.drawImage(P.peel, -PEEL_HEAD.x * PEEL_K, -PEEL_HEAD.y * PEEL_K);
  // rain running down it
  ctx.strokeStyle = rgba('#ffffff', 0.3);
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const x = -KEEP.r * 0.6 + i * KEEP.r * 0.3;
    const ph = (cyc(1 + (i % 2)) * t + hash(i + 70)) % 1;
    ctx.beginPath();
    ctx.moveTo(x, -KEEP.r * 0.5 + ph * KEEP.r);
    ctx.lineTo(x + 1, -KEEP.r * 0.5 + ph * KEEP.r + 8);
    ctx.stroke();
  }
  ctx.restore();
  // the mitts' shadows on the pitch, thrown towards us by the lights behind (smaller and fainter the higher they are)
  for (const m of mits) {
    const hk = sat((250 - m.y) / 160);
    groundShadow(ctx, m.x, 278, 34 * (1 - hk * 0.4), 6, 0.45 * (1 - hk * 0.6), '#050810');
  }
  // the mitts
  for (const [i, m] of mits.entries()) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.rot);
    ctx.scale(i ? -1 : 1, 1);
    ctx.scale(1 + m.sq * 0.12, 1 - m.sq * 0.14);
    const img = m.open ? P.mittOpen : P.mitt;
    ctx.drawImage(img, -img.width / 2, -img.height * 0.62);
    ctx.restore();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  rain(ctx, t, false);
  rings(ctx, t);
  feet(ctx, P, t);
  const mits = [mittAt(0, t), mittAt(1, t)];
  shots(ctx, t, mits, false);
  keeper(ctx, P, t, mits);
  shots(ctx, t, mits, true);
  rain(ctx, t, true);
}

export const OVENMITTS_CARD: CardSceneSpec = {
  id: 'ovenmitts',
  frame: 'window',
  motion: 'moving',
  focus: { x: 286, y: 150, r: 115 },
  budget: 2.25 * 1048576,
  textures: [],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8f0ff', 0.04, { warm: '#ffd8a0', cool: '#4a68c8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#05060e', 0.55),
};

registerCardScene(OVENMITTS_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
