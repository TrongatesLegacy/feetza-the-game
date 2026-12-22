// Static Shock's card (Rare: a still and one idle beat; the Rare gate, SS1, the carpet; its feet rebuilt in Rare fix
// run 2, 2026-12-22, to the re-grade's plan). Down at foot height in a long hotel corridor, one-point: damask walls,
// numbered doors, the loud carpet, and at the far end the ice machine's blue glow. Four feet queue down the carpet for
// ice, big and front-on near us: Barefoot Bob nearest on the left, Pedicure Patty and Clumsy Clara down the middle,
// and on the right the Sweaty Sock, who has shuffled all the way along the carpet in his socks and stands by a door,
// its brass knob a whisker from his ankle, a spark already crackling across the gap. Every few seconds: SNAP, the
// spark leaps to the sock and the zap jumps on down the queue, foot to foot, three more, and each jolts as it lands.
//
// One key: the corridor's downlight just ahead of us and to the left, warm, so every foot has a lit left side, a hard
// terminator and a shade side, rimmed on the right by the ice machine's cool blue. Far to near: the corridor (painted
// once, with the knob and its spark); the four feet (sprites that jolt). Live: the beat (the snap, the chain, the
// flash on the walls).

import { type CardSceneSpec, cardVignette } from '../../art/scene/card';
import { type R, glowAt, glowFast, lightPool, solid } from '../../art/scene/kit';
import { keyLight } from '../../art/scene/keyLight';
import { type FootLight, drawLegColumn, drawLitFoot, legTop, litFoot, shapedLeg, terminatorOn } from '../../art/scene/litFoot';
import { bolt, sparks, strike } from '../../art/scene/fx';
import { RARE_BUDGET, rareLive, rise, spring } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The eye line, the vanishing point's x, the focal length, the camera's height and the corridor's half width and
 *  height (world units: a foot is about 34 across). */
const HY = 212;
const VX = 292;
const F = 300;
const CAM = 12;
const HW = 80;
const CEIL = 140;
/** World to picture. */
const px = (x: number, z: number) => VX + (x * F) / z;
const py = (y: number, z: number) => HY - ((y - CAM) * F) / z;
const sc = (z: number) => F / z;
/** The far end. */
const END = 720;
/** The sock foot by the door, and the knob beside his ankle (on the right wall's near door). */
const SOCK = { id: 'sock', x: 36, z: 108, w: 30 };
const KNOB = { z: 152, y: 44 };
/** The queue for ice, nearest first, and the order the zap takes down it (from the sock: Clara, Patty, Bob). */
const QUEUE = [
  { id: 'bob', x: -40, z: 84, w: 34 },
  { id: 'patty', x: -18, z: 130, w: 34 },
  { id: 'clara', x: 16, z: 170, w: 34 },
];
const CHAIN = [QUEUE[2], QUEUE[1], QUEUE[0]];
type Foot = typeof SOCK;
/** The zap's colours: the in-play chain lightning's cyan glow, pale body, white heart. */
const ARC = { glow: '#4cc9f0', body: '#bff4ff', core: '#ffffff' };

const at = (f: { x: number; z: number; w: number }) => ({ x: px(f.x, f.z), y: py(0, f.z), w: f.w * sc(f.z) });
const knob = () => ({ x: px(HW, KNOB.z) - 4, y: py(KNOB.y, KNOB.z) });

/** The key: the downlight just ahead of us and to the left (off the top of the picture), warm; the shade's fill the ice
 *  machine's cool blue. */
const L = keyLight({ x: 150, y: -30, col: '#ffcf8a', reach: 380, dark: '#1a0a16', fill: '#3a4a80', rimCol: '#ffe2b0' });

// ——— the corridor ———

function quad(ctx: Ctx, pts: [number, number][], fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function corridor(ctx: Ctx, r: R): void {
  const Z0 = 28;
  // the ceiling: cream, lit pools under its downlights
  quad(ctx, [[px(-HW, Z0), py(CEIL, Z0)], [px(HW, Z0), py(CEIL, Z0)], [px(HW, END), py(CEIL, END)], [px(-HW, END), py(CEIL, END)]], '#a89480');
  ctx.fillStyle = '#a89480';
  ctx.fillRect(0, 0, W, py(CEIL, END));
  // coffered: a beam across at each bay, a cornice along each wall
  for (let z = 85; z < END; z += 55) {
    ctx.strokeStyle = rgba('#8a7050', 0.45);
    ctx.lineWidth = Math.max(0.6, 3 * sc(z) * 0.4);
    ctx.beginPath();
    ctx.moveTo(px(-HW, z), py(CEIL, z));
    ctx.lineTo(px(HW, z), py(CEIL, z));
    ctx.stroke();
  }
  for (const X of [-HW, HW]) {
    ctx.strokeStyle = '#f4e8d0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(px(X, Z0), py(CEIL, Z0));
    ctx.lineTo(px(X, END), py(CEIL, END));
    ctx.stroke();
    ctx.strokeStyle = rgba('#5a3a2a', 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (let z = 140; z < END; z += 110) {
    const x = px(0, z);
    const y = py(CEIL, z);
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.ellipse(x, y + 2 * sc(z), 10 * sc(z), 2.6 * sc(z), 0, 0, Math.PI * 2);
    ctx.fill();
    glowFast(ctx, x, y + 4 * sc(z), 12 * sc(z), '#ffe8b0', 0.3);
  }
  // the walls: damask in dull gold and plum, a dado rail, a dark skirting
  for (const side of [-1, 1]) {
    const X = side * HW;
    const wall: [number, number][] = [[px(X, Z0), py(CEIL, Z0)], [px(X, END), py(CEIL, END)], [px(X, END), py(0, END)], [px(X, Z0), py(0, Z0)]];
    const g = ctx.createLinearGradient(side < 0 ? 0 : W, 0, VX, 0);
    g.addColorStop(0, '#8a6c48');
    g.addColorStop(1, '#4a3626');
    quad(ctx, wall, g);
    // the wallpaper's stripes and its damask motifs
    for (let z = Z0; z < END; z *= 1.07) {
      const x = px(X, z);
      ctx.strokeStyle = rgba('#5a3a2a', 0.35);
      ctx.lineWidth = Math.max(0.5, 2 * sc(z));
      ctx.beginPath();
      ctx.moveTo(x, py(CEIL, z));
      ctx.lineTo(x, py(38, z));
      ctx.stroke();
      ctx.fillStyle = rgba('#e8c890', 0.35);
      for (const y of [60, 90, 120]) {
        ctx.beginPath();
        ctx.ellipse(px(X, z * 1.035), py(y, z), 3 * sc(z) * 0.5, 6 * sc(z), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // the dado: plum below the rail
    quad(ctx, [[px(X, Z0), py(38, Z0)], [px(X, END), py(38, END)], [px(X, END), py(0, END)], [px(X, Z0), py(0, Z0)]], '#5a2a3a');
    ctx.strokeStyle = '#c8a060';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(X, Z0), py(38, Z0));
    ctx.lineTo(px(X, END), py(38, END));
    ctx.stroke();
    quad(ctx, [[px(X, Z0), py(6, Z0)], [px(X, END), py(6, END)], [px(X, END), py(0, END)], [px(X, Z0), py(0, Z0)]], '#2a1418');
    // the doors: dark wood in lit frames, brass numbers and knobs; sconces between
    for (const [k, z] of [110, 260, 430, 620].entries()) {
      const z1 = z + 40;
      const fr: [number, number][] = [[px(X, z), py(96, z)], [px(X, z1), py(96, z1)], [px(X, z1), py(0, z1)], [px(X, z), py(0, z)]];
      quad(ctx, [[px(X, z - 4), py(100, z - 4)], [px(X, z1 + 4), py(100, z1 + 4)], [px(X, z1 + 4), py(0, z1 + 4)], [px(X, z - 4), py(0, z - 4)]], '#e8dcc0');
      const dg = ctx.createLinearGradient(px(X, z), 0, px(X, z1), 0);
      dg.addColorStop(0, '#5a3020');
      dg.addColorStop(1, '#3a1e14');
      quad(ctx, fr, dg);
      ctx.strokeStyle = rgba('#1a0a08', 0.8);
      ctx.lineWidth = Math.max(0.8, 1.6 * sc(z));
      ctx.beginPath();
      fr.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      // the panels
      ctx.strokeStyle = rgba('#8a5a3a', 0.6);
      for (const [y0, y1] of [[54, 88], [10, 46]]) {
        ctx.beginPath();
        ctx.moveTo(px(X, z + 8), py(y1, z + 8));
        ctx.lineTo(px(X, z1 - 8), py(y1, z1 - 8));
        ctx.lineTo(px(X, z1 - 8), py(y0, z1 - 8));
        ctx.lineTo(px(X, z + 8), py(y0, z + 8));
        ctx.closePath();
        ctx.stroke();
      }
      // the number plate
      ctx.fillStyle = '#e8c060';
      ctx.fillRect(px(X, z + 16) - 4 * sc(z + 16) * 0.3, py(80, z + 16), 8 * sc(z + 16) * 0.3, 6 * sc(z + 16));
      // the knob (the near right one is the one: drawn bigger, later)
      if (!(side > 0 && k === 0)) {
        glowFast(ctx, px(X, z + 4) - side * 2, py(KNOB.y, z + 4), 3 * sc(z), '#ffd890', 0.6);
        ctx.fillStyle = '#d8a840';
        ctx.beginPath();
        ctx.arc(px(X, z + 4) - side * 2 * sc(z), py(KNOB.y, z + 4), 2.6 * sc(z + 4), 0, Math.PI * 2);
        ctx.fill();
      }
      // a sconce on the wall beyond the door
      const sz = z1 + 40;
      if (sz < END) {
        const sx = px(X, sz);
        const sy = py(78, sz);
        lightPool(ctx, sx, sy, 34 * sc(sz), 50 * sc(sz), '#ffd890', 0.45, 'screen');
        ctx.fillStyle = '#fff0c8';
        ctx.beginPath();
        ctx.moveTo(sx - 5 * sc(sz) * 0.5, sy);
        ctx.lineTo(sx + 5 * sc(sz) * 0.5, sy);
        ctx.lineTo(sx + 3 * sc(sz) * 0.5, sy - 8 * sc(sz));
        ctx.lineTo(sx - 3 * sc(sz) * 0.5, sy - 8 * sc(sz));
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // the far end: the ice machine glowing blue under its sign
  const ex0 = px(-HW, END);
  const ex1 = px(HW, END);
  quad(ctx, [[ex0, py(CEIL, END)], [ex1, py(CEIL, END)], [ex1, py(0, END)], [ex0, py(0, END)]], '#4a5a7a');
  const mx = px(0, END);
  solid(ctx, (p) => p.rect(mx - 10, py(64, END), 20, (64 * F) / END), { x: mx - 10, y: py(64, END), w: 20, h: (64 * F) / END }, 'chrome', '#9ab0d0', { line: 1 });
  glowFast(ctx, mx, py(40, END), 40, '#7ac8ff', 0.6);
  ctx.fillStyle = '#c8f0ff';
  ctx.font = 'bold 8px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ICE', mx, py(80, END));
  ctx.textAlign = 'start';
  glowFast(ctx, mx, py(82, END), 14, '#7ac8ff', 0.6);
  // the carpet: a loud hotel pattern, wine red with gold diamonds and a border, a runner of light down its middle
  const fl: [number, number][] = [[px(-HW, Z0), py(0, Z0)], [px(HW, Z0), py(0, Z0)], [px(HW, END), py(0, END)], [px(-HW, END), py(0, END)]];
  ctx.save();
  ctx.beginPath();
  fl.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  const cg = ctx.createLinearGradient(0, py(0, END), 0, H);
  cg.addColorStop(0, '#3a1420');
  cg.addColorStop(1, '#6a1e2a');
  ctx.fillStyle = cg;
  ctx.fillRect(0, py(0, END), W, H);
  for (let z = Z0; z < END; z *= 1.08) {
    for (let x = -HW + 10; x < HW; x += 20) {
      const s = sc(z);
      const cx = px(x, z);
      const cy = py(0, z);
      ctx.fillStyle = rgba('#d8a040', 0.55);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 1.2 * s * 0.25);
      ctx.lineTo(cx + 4 * s * 0.25, cy);
      ctx.lineTo(cx, cy + 1.2 * s * 0.25);
      ctx.lineTo(cx - 4 * s * 0.25, cy);
      ctx.fill();
    }
  }
  for (const X of [-HW + 8, HW - 8]) {
    ctx.strokeStyle = rgba('#d8a040', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(X, Z0), py(0, Z0));
    ctx.lineTo(px(X, END), py(0, END));
    ctx.stroke();
  }
  lightPool(ctx, VX, H, 160, 60, '#ffb890', 0.2, 'screen');
  ctx.restore();
  void r;
}

/** The near door's brass knob beside the sock, big and polished, lit from the downlight on its upper left. */
function bigKnob(ctx: Ctx): void {
  const k = knob();
  const s = sc(KNOB.z) * 2;
  // its rose on the door and the knob itself, a hot glint towards the key
  solid(ctx, (p) => p.ellipse(k.x + 2, k.y, 2.4 * s, 4.4 * s, 0, 0, Math.PI * 2), { x: k.x, y: k.y - 4.4 * s, w: 5 * s, h: 8.8 * s }, 'chrome', '#b88a38', { line: 1.4 });
  solid(ctx, (p) => p.arc(k.x - 2, k.y, 3.6 * s, 0, Math.PI * 2), { x: k.x - 2 - 3.6 * s, y: k.y - 3.6 * s, w: 7.2 * s, h: 7.2 * s }, 'chrome', '#e0b450', { line: 1.6 });
  glowFast(ctx, k.x - 2 - 1.4 * s, k.y - 1.6 * s, 1.6 * s, '#ffffff', 0.95);
}

/** Where the knob's spark jumps from, and where it lands on the sock (his ankle's right side). */
const knobTip = (): [number, number] => {
  const k = knob();
  return [k.x - 2 - 3.4 * sc(KNOB.z) * 2, k.y + 1];
};
const sockHit = (): [number, number] => {
  const a = at(SOCK);
  return [a.x + a.w * 0.36, a.y - a.w * 1.02];
};

/** The static in the still: a little spark already crackling across the gap from knob to ankle, a blue glint on both. */
function spark(ctx: Ctx, r: R): void {
  const [x0, y0] = knobTip();
  const [x1, y1] = sockHit();
  // a halo on the knob, the spark across the gap (forked, crackling), a cyan glow where it bites the sock
  glowAt(ctx, x0, y0, 44, ARC.glow, 0.5);
  bolt(ctx, r, x0, y0, x1, y1, { w: 3.4, forks: 3, col: ARC, amp: 8, segs: 5 });
  bolt(ctx, r, x0, y0 + 2, x1 + 2, y1 + 10, { w: 1.4, forks: 1, col: ARC, amp: 6, segs: 4 });
  strike(ctx, r, x0, y0, 7, ARC);
  glowAt(ctx, x1, y1, 20, ARC.glow, 0.45);
  glowAt(ctx, x1, y1, 6, '#ffffff', 0.8);
}

/** A foot standing on the carpet: the roster's own, lit by the key (its left), a hard terminator down its right, the
 *  ice machine's blue rimming its right edge, the carpet's red bounce under it, its leg a round column on up out of the
 *  picture; its contact shadow is the corridor's (so it stays put when the foot jolts). */
function foot(ctx: Ctx, f: Foot, stance: keyof typeof STANCES): void {
  const a = at(f);
  const res = Math.min(3, Math.max(2, pxPerUnit(ctx)));
  const light: FootLight = {
    key: { from: L.towards(a.x, a.y - a.w * 0.6), lit: '#fff0d8', shade: '#8a7a98' },
    wash: '#fff4ea',
    bounce: { col: '#c04a50', a: 0.26, h: 0.3 },
    rims: [
      { from: L.towards(a.x, a.y - a.w * 0.6), col: '#ffe0a8', a: 0.9, w: 3.5 },
      { from: [0.8, -0.5], col: '#a8d0ff', a: 0.95, w: 3 },
    ],
  };
  const lf = litFoot(f.id, STANCES[stance].pose, a.w, { leg: 70, light, res });
  terminatorOn(lf.canvas, { at: 0.6, soft: 0.07, depth: 0.46, lift: 0.3, shade: [0.42, 0.42, 0.7] });
  if (f === SOCK) knit(lf.canvas, lf.k * (a.w / 220));
  legTop(lf, Math.round(8 * res));
  const len = a.y + 40;
  const leg = shapedLeg(lf, len, { key: -1, lit: '#ffe0a8', litA: 0.25, shade: '#1a0a18', shadeA: 0.5, rim: { col: '#a8d0ff', a: 0.55 }, dark: { col: '#140a14', a: 0.55 }, calf: 0.14 });
  const st = { tilt: 0, sx: 1, sy: 1, lift: 0 };
  drawLegColumn(ctx, lf, leg, st, a.x, a.y, a.w, len);
  drawLitFoot(ctx, lf, st, a.x, a.y, a.w);
  if (f === SOCK) fuzz(ctx, a);
}

/** The sock's knit: fine ribs down the wool, laid over its own painting (kept to its silhouette). `k` texels a design
 *  unit. */
function knit(c: HTMLCanvasElement, k: number): void {
  const x = c.getContext('2d')!;
  x.save();
  x.globalCompositeOperation = 'source-atop';
  const step = Math.max(2, 9 * k);
  for (let i = 0; i < c.width; i += step) {
    x.fillStyle = 'rgba(60,40,60,0.10)';
    x.fillRect(i, 0, Math.max(1, step * 0.35), c.height);
    x.fillStyle = 'rgba(255,255,255,0.08)';
    x.fillRect(i + step * 0.45, 0, Math.max(1, step * 0.25), c.height);
  }
  x.restore();
}

/** Static clinging to the sock: a fuzz of tiny bright hairs standing off its edges, a few blue sparks among them. */
function fuzz(ctx: Ctx, a: { x: number; y: number; w: number }): void {
  const rr = lcg(11);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const side = rr() < 0.5 ? -1 : 1;
    const t = rr();
    const ex = a.x + side * a.w * (0.36 + 0.06 * Math.sin(t * 3));
    const ey = a.y - a.w * (0.15 + t * 0.95);
    const l = 2 + rr() * 4;
    ctx.strokeStyle = rgba('#e8f6ff', 0.55);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + side * l, ey - l * 0.4 * (rr() - 0.3));
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    glowFast(ctx, a.x + side * a.w * 0.42, a.y - a.w * (0.3 + i * 0.18), 5, ARC.glow, 0.7);
  }
  ctx.restore();
}

function scene(ctx: Ctx, r: R): void {
  corridor(ctx, r);
  // the corridor falls away from the key into its dark; the ice machine keeps its glow
  L.surround(ctx, 0.55);
  const mx = px(0, END);
  glowFast(ctx, mx, py(40, END), 46, '#7ac8ff', 0.5);
  // each foot's contact shadow on the carpet, thrown away from the key
  for (const f of [SOCK, ...QUEUE]) {
    const a = at(f);
    L.contact(ctx, a.x + a.w * 0.04, a.y + 1, a.w * 0.46, a.w * 0.06, 0.85);
  }
  shuffle(ctx, r);
  bigKnob(ctx);
  spark(ctx, r);
}

/** How the sock got charged: two scuffed tracks in the carpet's pile where he shuffled up the corridor to the door,
 *  the pile brushed pale along them, tiny blue sparks of static crackling in them. */
function shuffle(ctx: Ctx, r: R): void {
  const a = at(SOCK);
  for (const side of [-1, 1]) {
    const x1 = a.x + side * a.w * 0.2;
    const y1 = a.y + 2;
    const x0 = x1 - 60 + side * 26;
    const y0 = H + 6;
    const pts: [number, number][] = [];
    for (let t = 0; t <= 1.0001; t += 0.05) {
      pts.push([x0 + (x1 - x0) * t + Math.sin(t * 9 + side) * 3 * (1 - t), y0 + (y1 - y0) * t]);
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, col, al] of [[20, '#d88a90', 0.26], [11, '#f0b8b0', 0.3], [4, '#ffe0d0', 0.3]] as const) {
      ctx.strokeStyle = rgba(col, al);
      ctx.lineWidth = w;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    // the pile's brushed nap along the track
    ctx.strokeStyle = rgba('#ffd8d0', 0.22);
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 26; i++) {
      const [px0, py0] = pts[Math.floor(r() * (pts.length - 1))];
      ctx.beginPath();
      ctx.moveTo(px0 + (r() - 0.5) * 12, py0);
      ctx.lineTo(px0 + (r() - 0.5) * 12 + 3, py0 - 4);
      ctx.stroke();
    }
    ctx.restore();
    // static crackling in it
    for (let i = 0; i < 5; i++) {
      const [sx, sy] = pts[2 + Math.floor(r() * (pts.length - 5))];
      glowAt(ctx, sx, sy, 9, ARC.glow, 0.7);
      sparks(ctx, r, sx, sy, 5, 8, ARC.body, 1);
    }
  }
}

/** A foot's sprite box: its foot and its leg up to the top of the picture. */
const box = (f: Foot) => {
  const a = at(f);
  return { x: a.x - a.w * 0.56, y: 0, w: a.w * 1.12, h: a.y + a.w * 0.08 };
};

export const SHOCK_CARD: CardSceneSpec = {
  id: 'shock',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 180, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'corridor', draw: (ctx, r) => scene(ctx, r) },
    ...[...QUEUE].reverse().map((f) => ({ id: f.id, motion: 'sprite' as const, box: box(f), draw: (ctx: Ctx) => foot(ctx, f, 'rest') })),
    { id: 'sock', motion: 'sprite', box: box(SOCK), draw: (ctx) => foot(ctx, SOCK, 'rest') },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.22, sat: 0.08 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#100810', 0.55),
};

/** A tiny seeded random for the live bolts: a new shape every few frames of the zap, the same every loop. */
const lcg = (seed: number): R => {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

/** Where the chain lands on a foot and leaves it (its instep's middle), lifted with its jolt. */
const mid = (f: Foot, dy: number): [number, number] => {
  const a = at(f);
  return [a.x, a.y - a.w * 0.62 + dy];
};

registerCardScene(
  SHOCK_CARD,
  rareLive({
    loop: 5,
    at: 2.6,
    dur: 1.8,
    sprites: { sock: 1, bob: 1, patty: 1, clara: 1 },
    setup(k) {
      const sock = k.sprite('sock');
      const qs = CHAIN.map((f) => k.sprite(f.id));
      // (when each is hit, in the beat: the snap at 0.1, then down the queue)
      const HIT = [0.18, 0.28, 0.36, 0.44];
      let uu = -1;
      const jolt = (u: number, h: number) => (u > h ? -Math.abs(spring((u - h) / (1 - h), 4, 0.03)) : 0);
      return {
        beat(u) {
          uu = u;
          sock.y = 11 * jolt(u, HIT[0]);
          qs.forEach((s, i) => (s.y = (10 - i * 2) * jolt(u, HIT[i + 1])));
        },
        rest() {
          uu = -1;
        },
        draw(ctx) {
          const u = uu;
          if (u < 0) return;
          const [kx, ky] = knobTip();
          // the knob crackles up to the snap, the spark brightening
          const pre = rise(u / 0.18, 0.6);
          if (u < 0.18) {
            glowFast(ctx, kx, ky, 12 + pre * 26, ARC.glow, 0.8 * pre);
            glowFast(ctx, kx, ky, 6 + pre * 6, '#ffffff', 0.8 * pre);
            return;
          }
          // the zap: held most of a second, then fading back to the still's spark
          const v = (u - 0.18) / 0.82;
          const env = rise(v, 0.04) * rise(1 - v, 0.45);
          const rr = lcg(3 + Math.floor(u * 30));
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = rgba('#a8d0ff', 0.14 * env * rise(1 - v, 0.8));
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
          ctx.save();
          ctx.globalAlpha = env;
          const [sx, sy] = sockHit();
          bolt(ctx, rr, kx, ky, sx, sy + sock.y, { w: 5.5, col: ARC, forks: 3, amp: 8, live: true });
          strike(ctx, rr, kx, ky, 14, ARC);
          let from = mid(SOCK, sock.y);
          for (const [i, f] of CHAIN.entries()) {
            if (u < HIT[i + 1]) break;
            const to = mid(f, qs[i].y);
            bolt(ctx, rr, from[0], from[1], to[0], to[1], { w: 5.6 - i * 0.6, col: ARC, forks: 2, live: true });
            glowFast(ctx, to[0], to[1], 40, ARC.glow, 0.55);
            glowFast(ctx, to[0], to[1], 8, '#ffffff', 0.35);
            from = to;
          }
          ctx.restore();
        },
      };
    },
  }),
);
