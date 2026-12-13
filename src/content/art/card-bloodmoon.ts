// Blood Moon's card (Epic: a window, always moving): the werewolf (the Epic gate, BM1). A castle bridge at night: the
// causeway running away between its crenellated parapets to the gatehouse, two black towers against the sky, and
// low between them, half hidden behind the left tower and a bank of cloud, a huge crimson moon. Mist creeps over the
// cobbles; bats flit across the moon. Close on the bridge stands Hairy Harold. The cloud slides off the moon, its
// red light floods over him, and he changes: his hair bristles out longer and wilder, claws slide out of his toes, he
// rears back and howls, AWOOOO, and red crits flash off his toes, one, two, three. Then the cloud drifts back, the
// red fades, the hair settles and the claws slide in, until the next time.
//
// Far to near: the sky and its stars, the moon and the cloud bank, the castle (the towers, the gatehouse, a lit
// window or two), the bridge (its cobbles painted pixel by pixel in their own perspective, the parapets in
// perspective along both sides); live: the moon's glow and the cloud sliding over it, the bats, the mist, Harold,
// his hair and claws, the howl, the crits.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { skyFill, stars } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { type Ground, groundShade } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('bloodmoon');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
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
const INK = '#120810';

/** The bridge: its far end (the gatehouse's foot), the vanishing point, the frame's foot; its half width. */
const G: Ground = { horizon: 150, vx: 250, foot: 300, w: W };
const FOCAL = W * 0.9;
const DECK = 330;
/** The moon: low between the towers, half hidden. */
const MOON = { x: 168, y: 128, r: 74 };
/** Harold: his sole on the cobbles, his width. */
const FOOT = { x: 350, y: 266, w: 152 };
const FOOT_ID = 'harold';
/** The beats: the cloud slides off, the change (hair and claws), the howl, the crits, the cloud back, the change
 *  undone. */
const B = { clear0: 0.3, clear1: 1.1, grow0: 1.0, grow1: 2.1, howl0: 2.3, howl1: 3.7, crits: [2.6, 3.0, 3.4], cover0: 4.2, cover1: 5.2, shrink0: 4.4, shrink1: 5.6 };
/** The still: mid-howl, the hair out, the claws out, the second crit flashing. */
const STILL_T = 3.04;

// ——— the night ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: G.horizon + 2 }, [
    [0, '#06040e'],
    [0.5, '#140a20'],
    [0.85, '#2a0e22'],
    [1, '#3a1020'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 110 }, 70, '#f0e0f0');
}

/** The moon: a crimson disc, its seas darker, its limb glowing; drawn whole (the castle and the cloud hide some). */
function moon(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, MOON.x, MOON.y, MOON.r * 3, '#a8101c', 0.35);
  glowFast(ctx, MOON.x, MOON.y, MOON.r * 1.6, '#e02030', 0.3);
  ctx.restore();
  const g = ctx.createRadialGradient(MOON.x - MOON.r * 0.3, MOON.y - MOON.r * 0.3, MOON.r * 0.1, MOON.x, MOON.y, MOON.r);
  g.addColorStop(0, '#ff6a5a');
  g.addColorStop(0.55, '#d8202a');
  g.addColorStop(1, '#8a0a18');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  // its seas and craters
  ctx.save();
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.clip();
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = r() * MOON.r * 0.8;
    const rr = MOON.r * (0.08 + r() * 0.22);
    ctx.fillStyle = rgba('#5a0412', 0.28 + r() * 0.2);
    ctx.beginPath();
    ctx.ellipse(MOON.x + Math.cos(a) * d, MOON.y + Math.sin(a) * d, rr, rr * (0.7 + r() * 0.3), r() * 3, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU;
    const d = r() * MOON.r * 0.9;
    const rr = 2 + r() * 5;
    ctx.strokeStyle = rgba('#ff8a7a', 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(MOON.x + Math.cos(a) * d, MOON.y + Math.sin(a) * d, rr, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();
}

/** The castle: two great towers either side of the bridge's far end and the gatehouse between, black against the
 *  sky, their edges caught red by the moon; a lit window or two. */
function castle(ctx: Ctx): void {
  const base = G.horizon + 2;
  const fill = '#0c0610';
  const tower = (x0: number, x1: number, top: number, roof: boolean) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x0, top, x1 - x0, base - top);
    // crenels or a conical roof
    if (roof) {
      ctx.beginPath();
      ctx.moveTo(x0 - 6, top);
      ctx.lineTo((x0 + x1) / 2, top - (x1 - x0) * 1.1);
      ctx.lineTo(x1 + 6, top);
      ctx.closePath();
      ctx.fill();
    } else {
      const n = Math.max(3, Math.round((x1 - x0) / 12));
      const cw = (x1 - x0) / (n * 2 - 1);
      for (let i = 0; i < n; i++) ctx.fillRect(x0 + i * cw * 2, top - 9, cw, 9);
    }
    // the moon's red on the edge facing it
    const mx = MOON.x < x0 ? x0 : MOON.x > x1 ? x1 : null;
    if (mx !== null) {
      ctx.fillStyle = rgba('#ff3a3a', 0.45);
      ctx.fillRect(mx - (MOON.x < x0 ? 0 : 2), top, 2, base - top);
    }
  };
  // the curtain wall
  ctx.fillStyle = fill;
  ctx.fillRect(-4, base - 34, W + 8, 34);
  for (let x = -4; x < W; x += 16) ctx.fillRect(x, base - 42, 9, 8);
  tower(222, 280, 86, false);
  tower(110, 150, 70, true);
  tower(330, 378, 62, true);
  tower(470, 510, 96, false);
  // the gatehouse arch, a portcullis glimmer, windows
  ctx.fillStyle = '#2a0a10';
  ctx.beginPath();
  ctx.moveTo(238, base);
  ctx.lineTo(238, base - 20);
  ctx.arc(251, base - 20, 13, Math.PI, 0);
  ctx.lineTo(264, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#ff6a3a', 0.35);
  ctx.lineWidth = 1;
  for (let x = 241; x < 263; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, base - 28);
    ctx.lineTo(x, base);
    ctx.stroke();
  }
  for (const [x, y] of [
    [484, 112],
    [492, 128],
    [530, 132],
    [348, 96],
    [356, 118],
    [128, 104],
    [246, 108],
  ] as const) {
    ctx.fillStyle = '#ffb04a';
    ctx.fillRect(x, y, 4, 7);
    glowFast(ctx, x + 2, y + 3, 10, '#ff9a3a', 0.35);
  }
}

/** The cobbles as a ground shader: rounded setts in courses across the bridge, mortar between, wet in places and
 *  catching the moon's red; the deck's edge where the parapets stand. */
function cobbleShader(X: number, Z: number, fw: number): [number, number, number, number] {
  const z = Z / FOCAL;
  const ax = Math.abs(X);
  // the setts: courses across, offset each course
  const row = Z / 34;
  const ri = Math.floor(row);
  const col = (X + (ri % 2) * 22 + Math.sin(ri * 3.7) * 9) / (40 + (ri % 3) * 4);
  const ci = Math.floor(col);
  const fx = col - ci - 0.5;
  const fy = row - ri - 0.5;
  const d = Math.max(Math.abs(fx) * 1.1, Math.abs(fy));
  const h = Math.sin(ri * 12.9898 + ci * 78.233) * 43758.5453;
  const n = h - Math.floor(h);
  let c: [number, number, number] = [lerp(48, 64, n), lerp(40, 52, n), lerp(50, 62, n)];
  // its rounded top lit from the moon (behind left), mortar dark
  const top = sat(1 - d * 2.2);
  c = [c[0] + top * 12, c[1] + top * 8, c[2] + top * 10];
  const mortar = sstep(0.4, 0.49, d) * (1 - sstep(6, 14, fw)) * 0.75;
  c = [lerp(c[0], 22, mortar), lerp(c[1], 16, mortar), lerp(c[2], 22, mortar)];
  // the wet: the moon's light lying down the deck towards us
  const mx = X / z - (MOON.x - G.vx);
  const sheen = Math.exp(-((mx / (30 + 60 / Math.sqrt(z))) ** 2)) * (0.4 + top * 0.6);
  c = [lerp(c[0], 230, sheen * 0.35), lerp(c[1], 50, sheen * 0.35), lerp(c[2], 60, sheen * 0.35)];
  // the gutters by the parapets, darker
  const gut = sstep(DECK - 40, DECK, ax);
  c = [c[0] * (1 - gut * 0.5), c[1] * (1 - gut * 0.5), c[2] * (1 - gut * 0.5)];
  return [c[0], c[1], c[2], sheen * top * 0.25];
}

/** The parapets: walls of dressed stone along both edges of the deck running away to the gatehouse, their merlons
 *  and embrasures, their tops caught red by the moon. */
function parapets(ctx: Ctx, r: R): void {
  for (const s of [-1, 1]) {
    const X = s * DECK;
    const hgt = 70;
    // the wall's inner face: a quad from near to far
    const zs = [1, 7];
    const pt = (z: number, up: number): [number, number] => [G.vx + (X / z) * 1, G.horizon + (G.foot - G.horizon) / z - (up / z)];
    const [ax, ay] = pt(zs[0], 0);
    const [bx, by] = pt(zs[1], 0);
    const [cx, cy] = pt(zs[1], hgt);
    const [dx, dy] = pt(zs[0], hgt);
    const face = (p: Ctx) => {
      p.moveTo(ax, ay + 40);
      p.lineTo(bx, by);
      p.lineTo(cx, cy);
      p.lineTo(dx, dy);
      p.closePath();
    };
    const box = { x: Math.min(ax, bx, cx, dx) - 2, y: Math.min(dy, cy) - 2, w: Math.abs(ax - bx) + 6, h: ay + 42 - Math.min(dy, cy) };
    solid(ctx, face, box, 'stone', s < 0 ? '#3a2a34' : '#2a1e28', { line: 1.4, ink: INK });
    texture(ctx, 'stone', face, box, { scale: 26, alpha: 0.45 });
    // the coursing: block joints in perspective
    ctx.save();
    face(ctx);
    ctx.clip();
    ctx.strokeStyle = rgba('#0a0408', 0.55);
    ctx.lineWidth = 1;
    for (let k = 1; k < 6; k++) {
      const up = (k / 6) * hgt;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const z = lerp(zs[0], zs[1], (i / 12) ** 2);
        const [px, py] = pt(z, up);
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const z = 1 + (i / 26) ** 1.6 * 6;
      const k = Math.floor(r() * 5);
      const [p0x, p0y] = pt(z, (k / 6) * hgt);
      const [, p1y] = pt(z, ((k + 1) / 6) * hgt);
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p0x, p1y);
      ctx.stroke();
    }
    ctx.restore();
    // the merlons along its top
    for (let i = 0; i < 16; i++) {
      const z0 = 1 + (i / 16) ** 1.5 * 6;
      const z1 = 1 + ((i + 0.55) / 16) ** 1.5 * 6;
      const [m0x, m0y] = pt(z0, hgt);
      const [m1x, m1y] = pt(z1, hgt);
      const mh = 26;
      const path = (p: Ctx) => {
        p.moveTo(m0x, m0y);
        p.lineTo(m1x, m1y);
        p.lineTo(m1x, m1y - mh / z1);
        p.lineTo(m0x, m0y - mh / z0);
        p.closePath();
      };
      solid(ctx, path, { x: Math.min(m0x, m1x), y: m0y - mh / z0 - 2, w: Math.abs(m1x - m0x) + 2, h: mh / z0 + 4 }, 'stone', '#3a2a34', { line: 1, ink: INK });
      ctx.strokeStyle = rgba('#ff4a4a', s < 0 ? 0.35 : 0.6);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(m0x, m0y - mh / z0);
      ctx.lineTo(m1x, m1y - mh / z1);
      ctx.stroke();
    }
    // the moon along the wall's top
    ctx.strokeStyle = rgba('#ff4a4a', s < 0 ? 0.3 : 0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(cx, cy);
    ctx.stroke();
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  moon(ctx, r);
  castle(ctx);
  groundShade(ctx, { x: 0, y: G.horizon, w: W, h: H - G.horizon }, G, { color: '#2a1020', far: 0.6 }, cobbleShader, { glow: '#ff4a4a', bloom: 2 });
  parapets(ctx, r);
}

// ——— the parts ———

const MOONLIT: FootLight = {
  key: { from: [-0.8, -0.4], lit: '#ffb0a8', shade: '#3a3060' },
  wash: '#f4e4ec',
  bounce: { col: '#5a2a40', a: 0.3 },
  rims: [{ from: [-0.9, -0.3], col: '#ff4a4a', a: 1, w: 4 }],
};

interface Edge {
  /** Points along the foot's outline (its top and sides), in its canvas, with the way out from it. */
  pts: { x: number; y: number; nx: number; ny: number }[];
}
interface Parts {
  rest: LitFoot;
  howl: LitFoot;
  col: HTMLCanvasElement;
  colH: HTMLCanvasElement;
  edge: Edge;
  edgeH: Edge;
  cloud: HTMLCanvasElement;
}

/** The outline of a lit foot (where its hair can bristle from): its silhouette's top and side edge, sampled across, with
 *  the outward way at each (from the alpha's gradient), below its leg's cut. */
function edgeOf(f: LitFoot): Edge {
  const cw = f.canvas.width;
  const ch = f.canvas.height;
  const d = f.canvas.getContext('2d')!.getImageData(0, 0, cw, ch).data;
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= cw || y >= ch ? 0 : d[(y * cw + x) * 4 + 3]);
  const pts: Edge['pts'] = [];
  const top = Math.max(8, (f.legRow ?? 0) + Math.round(f.oy * 0.38));
  for (let y = top; y < f.oy - 8; y += 4) {
    // the left and right edges of this row
    let l = -1;
    let rr = -1;
    for (let x = 0; x < cw; x++)
      if (a(x, y) > 128) {
        if (l < 0) l = x;
        rr = x;
      }
    if (l < 0) continue;
    pts.push({ x: l, y, nx: -1, ny: -0.2 }, { x: rr, y, nx: 1, ny: -0.2 });
  }
  // across the top of the toes: the first opaque pixel down each column, below the ankle
  for (let x = 4; x < cw - 4; x += 4) {
    for (let y = Math.round(f.oy * 0.55); y < f.oy; y++)
      if (a(x, y) > 128 && a(x, y - 3) < 64) {
        pts.push({ x, y, nx: 0, ny: -1 });
        break;
      }
  }
  return { pts };
}

/** The cloud bank that slides over the moon: a long soft bar of cloud, dark violet, lit red along its top. */
function cloudCanvas(r: R): HTMLCanvasElement {
  const [c, x] = makeCanvas(300, 70);
  for (let i = 0; i < 24; i++) {
    const cx = 20 + r() * 260;
    const cy = 30 + r() * 20;
    const rr = 14 + r() * 22;
    const g = x.createRadialGradient(cx, cy - rr * 0.3, 2, cx, cy, rr);
    g.addColorStop(0, rgba('#3a1a34', 0.95));
    g.addColorStop(0.7, rgba('#22101e', 0.8));
    g.addColorStop(1, rgba('#22101e', 0));
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, rr, 0, TAU);
    x.fill();
  }
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 8, 0, 40);
  g.addColorStop(0, rgba('#ff5a5a', 0.5));
  g.addColorStop(1, rgba('#ff5a5a', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 300, 70);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: 0.05, wiggle: [0.05, 0, 0.05, 0, 0.05] }), FOOT.w, { leg: 90, light: MOONLIT }));
  yield;
  const howl = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: -0.8, wiggle: [0.65, -0.5, 0.55, -0.5, 0.7] }), FOOT.w, { leg: 90, light: MOONLIT }));
  yield;
  const dark = { col: '#0a0410', a: 0.4 };
  const col = legColumn(rest, dark);
  const colH = legColumn(howl, dark);
  yield;
  const edge = edgeOf(rest);
  yield;
  const edgeH = edgeOf(howl);
  yield;
  let s = 11;
  const r: R = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return (partsC.v = { rest, howl, col, colH, edge, edgeH, cloud: cloudCanvas(r) });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
const MIST = { cache: C.map<string, HTMLCanvasElement[]>(), size: 40 };

// ——— the beats ———

/** How clear the moon is (0 under the cloud … 1 clear). */
const clearAt = (t: number) => sstep(B.clear0, B.clear1, t) * (1 - sstep(B.cover0, B.cover1, t));
/** How far changed (0 a foot … 1 a wolf): the hair and claws out. */
const wolfAt = (t: number) => sstep(B.grow0, B.grow1, t) * (1 - sstep(B.shrink0, B.shrink1, t));
/** The howl (0…1): reared back, toes splayed. */
const howlAt = (t: number) => sstep(B.howl0, B.howl0 + 0.3, t) * (1 - sstep(B.howl1 - 0.3, B.howl1, t));

// ——— live layers ———

/** The moon's glow breathing with how clear it is, and the cloud bank sliding over it and off again. */
function moonLive(ctx: Ctx, P: Parts, t: number): void {
  const c = clearAt(t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, MOON.x, MOON.y, MOON.r * 2.6, '#c01020', 0.12 * c);
  ctx.restore();
  // the cloud: across the moon's lower half when covered, slid off to the right when clear
  const x = MOON.x - 100 - c * 130;
  ctx.globalAlpha = 0.95 * (1 - c * 0.7);
  ctx.drawImage(P.cloud, x, MOON.y - 40 - c * 10, 200, 46);
  ctx.globalAlpha = 1;
}

/** Bats: flapping silhouettes flitting across the moon and the towers, each crossing a whole number of times a loop. */
function bats(ctx: Ctx, t: number): void {
  for (let i = 0; i < 5; i++) {
    const ph = (cyc(1) * t + hash(i + 2)) % 1;
    const x = -30 + ph * (W * 0.75) + Math.sin(ph * TAU * 2 + i) * 20;
    const y = 40 + hash(i + 5) * 80 + Math.sin(ph * TAU * 3 + i * 2) * 14;
    const s = 5 + hash(i + 7) * 5;
    const flap = Math.sin(w(TAU * (14 + i * 2)) * t + i);
    ctx.fillStyle = '#0a0408';
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (const sd of [-1, 1]) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + sd * s * 0.8, y - s * 0.7 * flap - s * 0.2, x + sd * s * 1.8, y - s * 0.4 * flap);
      ctx.lineTo(x + sd * s * 1.3, y + s * 0.1);
      ctx.lineTo(x + sd * s * 1.0, y - s * 0.05);
      ctx.lineTo(x + sd * s * 0.6, y + s * 0.25);
      ctx.closePath();
    }
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + 0.5, s * 0.3, s * 0.4, 0, 0, TAU);
    ctx.fill();
  }
}

/** The mist creeping over the deck: billows drifting along, each a whole number of crossings a loop. */
function mist(ctx: Ctx, t: number, near: boolean): void {
  const set = billows('#a07890', true, MIST);
  const n = near ? 7 : 9;
  for (let i = 0; i < n; i++) {
    const seed = i + (near ? 30 : 0);
    const ph = (cyc(1) * t + hash(seed)) % 1;
    const x = -80 + ph * (W + 160);
    const y = near ? 290 + hash(seed + 1) * 10 : 190 + hash(seed + 1) * 30;
    const rr = near ? 60 + hash(seed + 2) * 30 : 36 + hash(seed + 2) * 20;
    ctx.globalAlpha = (near ? 0.1 : 0.12) * Math.sin(ph * Math.PI);
    ctx.drawImage(set[i % 4], x - rr, y - rr * 0.45, rr * 2, rr * 0.9);
  }
  ctx.globalAlpha = 1;
}

/** Harold: changing as the moon comes out (his hair bristling, claws sliding out of his toes), rearing back for the
 *  howl and shaking, then settling. The moon's red floods over him with it. */
function harold(ctx: Ctx, P: Parts, t: number): void {
  const wf = wolfAt(t);
  const hw = howlAt(t);
  const c = clearAt(t);
  const howl = hw > 0.4;
  const lf = howl ? P.howl : P.rest;
  // (a shiver building before the howl, then the howl's shake)
  const pre = sstep(1.5, 2.3, t) * (1 - sstep(2.3, 2.5, t));
  const shake = (hw * 1.4 + pre * 1.8) * Math.sin(t * 60);
  const st = { tilt: -0.2 * hw + Math.sin(w(TAU * 1) * t) * 0.01, sx: 1 + hw * 0.04, sy: 1 + hw * 0.1 - wf * 0.02, lift: hw * 34 };
  const x = FOOT.x + shake;
  const y = FOOT.y;
  groundShadow(ctx, x + 20, y + 4, FOOT.w * 0.58, 12, 0.75, '#050208', 1.4);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y + 2, FOOT.w * 0.55, '#c0101c', 0.25 * c + 0.2 * hw);
  ctx.restore();
  drawLegColumn(ctx, lf, howl ? P.colH : P.col, st, x, y, FOOT.w, 300);
  // the hair: bristling out from his outline, longer and wilder as he changes, swaying
  const edge = howl ? P.edgeH : P.edge;
  const d = FOOT.w / 220 / lf.k;
  ctx.save();
  ctx.translate(x, y - st.lift * (FOOT.w / 220));
  ctx.rotate(st.tilt);
  ctx.scale(st.sx, st.sy);
  if (wf > 0.02) {
    ctx.lineCap = 'round';
    for (const [j, p] of edge.pts.entries()) {
      const px = (p.x - lf.ox) * d;
      const py = (p.y - lf.oy) * d;
      const len = wf * (14 + hash(j) * 18) * (p.ny < -0.5 ? 0.9 : 1.15);
      const sw = Math.sin(w(TAU * 3) * t + j) * 0.3 + (p.nx || 0) * 0.2;
      const ex = px + (p.nx + sw) * len;
      const ey = py + (p.ny - 0.3) * len;
      // a tuft: a tapered curved lock, thick at the root, its tip curling with the sway; the moon's red down the side
      // facing it
      const tx = -(p.ny - 0.3);
      const ty = p.nx + sw;
      const tn = Math.hypot(tx, ty) || 1;
      const rw = 6 + hash(j + 9) * 3;
      const ox = (tx / tn) * rw;
      const oy = (ty / tn) * rw;
      const mx = px + p.nx * len * 0.5 + sw * len * 0.2;
      const my = py + p.ny * len * 0.5 - 3;
      ctx.fillStyle = j % 3 ? '#6a3c28' : '#8a5434';
      ctx.beginPath();
      ctx.moveTo(px - p.nx * 3 - ox, py - p.ny * 3 - oy);
      ctx.quadraticCurveTo(mx - ox * 0.5, my - oy * 0.5, ex, ey);
      ctx.quadraticCurveTo(mx + ox * 0.5, my + oy * 0.5, px - p.nx * 3 + ox, py - p.ny * 3 + oy);
      ctx.closePath();
      ctx.fill();
      if (p.nx < 0 || p.ny < -0.5) {
        ctx.strokeStyle = rgba('#ff5a4a', 0.6 * c);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px - ox, py - oy);
        ctx.quadraticCurveTo(mx - ox * 0.5, my - oy * 0.5, ex, ey);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  drawLitFoot(ctx, lf, st, x, y, FOOT.w);
  // the claws: hooked, horn-dark, sliding out from under his toes
  if (wf > 0.05) {
    ctx.save();
    ctx.translate(x, y - st.lift * (FOOT.w / 220));
    ctx.rotate(st.tilt);
    ctx.scale(st.sx, st.sy);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const cx = (u - 0.5) * FOOT.w * 0.8;
      const cy = -FOOT.w * 0.06;
      const L = wf * (14 + (i === 0 || i === n - 1 ? 0 : 4)) * (howl ? 1.25 : 1);
      const lean = (u - 0.5) * 0.8;
      const path = (p: Ctx) => {
        p.moveTo(cx - 4, cy);
        p.quadraticCurveTo(cx - 3 + lean * L, cy + L * 0.6, cx + lean * L * 1.4, cy + L);
        p.quadraticCurveTo(cx + 2 + lean * L * 0.6, cy + L * 0.5, cx + 4, cy);
        p.closePath();
      };
      solid(ctx, path, { x: cx - 6, y: cy, w: 12 + Math.abs(lean * L * 1.4), h: L + 2 }, 'enamel', '#e8dcc8', { line: 1.2, ink: INK });
      ctx.strokeStyle = rgba('#ff6a5a', 0.6 * c);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy + 1);
      ctx.quadraticCurveTo(cx - 2 + lean * L, cy + L * 0.6, cx + lean * L * 1.4, cy + L);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** The howl: rings of sound rolling up off him and the word, rising and fading. */
function howlText(ctx: Ctx, t: number): void {
  const hw = howlAt(t);
  if (hw <= 0) return;
  const k = t - B.howl0;
  // rings of sound
  for (let i = 0; i < 3; i++) {
    const kk = (k * 1.4 + i / 3) % 1;
    ctx.strokeStyle = rgba('#ff8a8a', 0.6 * (1 - kk) * hw);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(FOOT.x + 40, FOOT.y - 150, 30 + kk * 80, Math.PI * 1.5, Math.PI * 1.95);
    ctx.stroke();
  }
  const sc = 1 + Math.exp(-k * 6) * 0.3;
  ctx.save();
  ctx.translate(FOOT.x + 86, 96 - k * 6);
  glowFast(ctx, 0, 0, 80, '#ff1a2a', 0.3 * hw);
  ctx.rotate(0.08);
  ctx.scale(sc, sc);
  ctx.globalAlpha = hw;
  ctx.font = 'bold 25px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2a0408';
  const word = 'AWOOOO!';
  ctx.strokeText(word, 0, 0);
  const g = ctx.createLinearGradient(0, -14, 0, 14);
  g.addColorStop(0, '#ffe0e0');
  g.addColorStop(1, '#e8202e');
  ctx.fillStyle = g;
  ctx.fillText(word, 0, 0);
  ctx.restore();
}

/** The crits: red stars flashing off his toes, each a burst and a ring. */
function crits(ctx: Ctx, t: number): void {
  for (const [i, c0] of B.crits.entries()) {
    const k = t - c0;
    if (k < 0 || k > 0.45) continue;
    const a = 1 - k / 0.45;
    const x = FOOT.x + ([0.15, 0.5, 0.85][i] - 0.5) * FOOT.w * 0.8;
    const y = FOOT.y - 18 - (i === 1 ? 8 : 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 40 + k * 60, '#ff1a2a', 0.6 * a);
    ctx.restore();
    ctx.fillStyle = rgba('#ff2a36', 0.95 * a);
    ctx.strokeStyle = rgba('#fff0f0', 0.9 * a);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let j = 0; j < 16; j++) {
      const an = (j / 16) * TAU + i;
      const rr = (j % 2 ? 12 : 36) * (0.7 + k * 1.4);
      ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff4a5a', 0.7 * a);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 26, 20 + k * 120, 5 + k * 26, 0, 0, TAU);
    ctx.stroke();
  }
}

/** The red light over everything as the moon clears: a crimson wash, strongest while he howls. */
function redWash(ctx: Ctx, t: number): void {
  const c = clearAt(t);
  if (c <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  const g = ctx.createLinearGradient(0, 120, 0, H);
  g.addColorStop(0, rgba('#e0102a', 0));
  g.addColorStop(0.4, rgba('#e0102a', 0.16 * c + 0.08 * howlAt(t)));
  g.addColorStop(1, rgba('#e0102a', 0.16 * c + 0.08 * howlAt(t)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 120, W, H - 120);
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  moonLive(ctx, P, t);
  bats(ctx, t);
  mist(ctx, t, false);
  harold(ctx, P, t);
  crits(ctx, t);
  mist(ctx, t, true);
  howlText(ctx, t);
  redWash(ctx, t);
}

export const BLOODMOON_CARD: CardSceneSpec = {
  id: 'bloodmoon',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 160, r: 115 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#ffe8ec', 0.03, { warm: '#ff8a8a', cool: '#4a3a9a', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.34, '#05020a', 0.55),
};

registerCardScene(BLOODMOON_CARD, (k) => {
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

