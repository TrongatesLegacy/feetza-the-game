// Critical Mass's card (Epic: a window, always moving): the collider (the Epic gate, CM1). Inside a particle
// collider's ring tunnel, looking down it as it curves away to the right: steel ribs every few paces, lamps along its
// crown, cable trays along both walls, a painted floor with yellow walkway lines, and down the middle the beam line
// threaded through a row of blue magnet frames with copper coils at their poles. Two pepperoni discs are fired at each
// other along the beam, one from far down the curve, one from behind us, trailing light; they meet in the open stretch
// in front of the magnets in a white-gold flash star and a spray of golden particle tracks curling outward, crumbs of
// pepperoni flying. The four feet standing in the tunnel (Magnet Mike and Robo-Sock near, Antenna and Gravity further
// down) are flung outward by it, tumble, land dazed and walk back to their places while the beam hums for the next.
//
// Far to near: the tunnel, its ribs, lamps, cables, floor and the magnets: painted once, far slice by far slice so the
// curve hides what it should. Live: the beam's glow, the discs, the flash, the tracks and crumbs, the feet.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast } from '../../art/scene/kit';
import { dizzy } from '../../art/scene/fx';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { drift, lay } from '../../art/scene/paint';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('critmass');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ——— the tunnel's geometry: depth s (0 at us, 1 far down the curve) ———

/** Its scale at depth s. */
const kOf = (s: number) => 1 / (1 + 5 * s);
/** Its radius on screen. */
const rOf = (s: number) => 330 * kOf(s);
/** Its centre: drifting right as it curves away. */
const cOf = (s: number) => ({ x: 280 + 340 * s * s, y: 150 - 16 * s });
/** The floor's line across it (a flat floor laid in the bottom of the ring). */
const floorOf = (s: number) => cOf(s).y + 0.5 * rOf(s);
/** The beam's line down the middle. */
const axisOf = (s: number) => {
  const c = cOf(s);
  return { x: c.x, y: c.y + 0.14 * rOf(s), r: rOf(s) };
};
/** A point on the floor `lx` (of the radius) across at depth s. */
const onFloor = (s: number, lx: number) => ({ x: cOf(s).x + lx * rOf(s), y: floorOf(s) });

const S_NEAR = -0.12;
const S_FAR = 1;
const SLICES = 60;
/** Where the discs meet: the open stretch in front of the magnets. */
const S_MEET = 0.1;
const MEET = axisOf(S_MEET);
/** The magnet frames down the beam line. */
const FRAMES = [0.2, 0.28, 0.37, 0.47, 0.58, 0.7, 0.83, 0.97];

/** The four feet: where they stand (depth, across), their size, which way the burst throws them. */
const FEET = [
  { id: 'antenna', s: 0.22, lx: -0.58, flip: false },
  { id: 'gravity', s: 0.22, lx: 0.58, flip: true },
  { id: 'magnet', s: 0.03, lx: -0.62, flip: false },
  { id: 'robosock', s: 0.03, lx: 0.62, flip: true },
].map((f) => {
  const p = onFloor(f.s, f.lx);
  return { ...f, x: p.x, y: p.y, w: rOf(f.s) * (f.s < 0.1 ? 0.28 : 0.4), dir: Math.sign(p.x - MEET.x), near: f.s < 0.1 };
});

/** The beats: the hum, the launch, the meeting; the feet land, sit dazed, walk back. */
const LAUNCH = 0.3;
const MEET_T = 1.3;
const LAND = 2.25;
const BACK0 = 3.7;
const BACK1 = 4.9;
const STILL_T = MEET_T + 0.3;

// ——— the world ———

const FOG = '#8fa8cc';
const wallAt = (s: number, c: string) => mix(c, FOG, sat(s * 0.85));

/** One slice's walls and floor: everything outside its ring painted as the wall (lit from its crown) and the floor. */
function sliceFill(ctx: Ctx, s: number): void {
  const c = cOf(s);
  const r = rOf(s);
  const fy = floorOf(s);
  const g = ctx.createLinearGradient(0, c.y - r, 0, fy);
  g.addColorStop(0, wallAt(s, '#7c8ca6'));
  g.addColorStop(0.35, wallAt(s, '#5a6884'));
  g.addColorStop(1, wallAt(s, '#3c475e'));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.rect(-10, -10, W + 20, H + 20);
  ctx.arc(c.x, c.y, r, 0, TAU);
  ctx.fill('evenodd');
  // the floor, below its line
  ctx.save();
  ctx.beginPath();
  ctx.rect(-10, fy, W + 20, H + 20);
  ctx.clip();
  const fg = ctx.createLinearGradient(0, fy, 0, fy + r * 0.4);
  fg.addColorStop(0, wallAt(s, '#4a5468'));
  fg.addColorStop(1, wallAt(s, '#5c667a'));
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.rect(-10, -10, W + 20, H + 20);
  ctx.arc(c.x, c.y, r, 0, TAU);
  ctx.fill('evenodd');
  ctx.restore();
}

/** A steel rib round the ring at s: an I-beam, dark with a lit inner flange, standing on the floor. */
function rib(ctx: Ctx, s: number): void {
  const c = cOf(s);
  const r = rOf(s);
  const a0 = Math.PI * (5 / 6);
  const a1 = Math.PI * (2 + 1 / 6);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = wallAt(s, '#2a3244');
  ctx.lineWidth = r * 0.05;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 0.985, a0, a1);
  ctx.stroke();
  ctx.strokeStyle = wallAt(s, '#9aa8bc');
  ctx.lineWidth = Math.max(0.6, r * 0.012);
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 0.962, a0 + 0.02, a1 - 0.02);
  ctx.stroke();
  // bolts along its flange
  ctx.fillStyle = wallAt(s, '#c0ccdc');
  for (let a = a0 + 0.12; a < a1; a += 0.26) {
    ctx.beginPath();
    ctx.arc(c.x + Math.cos(a) * r * 0.962, c.y + Math.sin(a) * r * 0.962, Math.max(0.4, r * 0.006), 0, TAU);
    ctx.fill();
  }
}

/** The lamps along its crown at a rib: two strips, cool white, their light on the ceiling round them. */
function lamps(ctx: Ctx, s: number): void {
  const c = cOf(s);
  const r = rOf(s);
  for (const a of [Math.PI * 1.36, Math.PI * 1.64]) {
    const x = c.x + Math.cos(a) * r * 0.93;
    const y = c.y + Math.sin(a) * r * 0.93;
    glowFast(ctx, x, y, r * 0.22, '#cfe4ff', 0.28 * (1 - s * 0.5));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = wallAt(s, '#1e2534');
    ctx.fillRect(-r * 0.05, -r * 0.012, r * 0.1, r * 0.024);
    ctx.fillStyle = '#f4faff';
    ctx.fillRect(-r * 0.045, -r * 0.004, r * 0.09, r * 0.012);
    ctx.restore();
  }
}

/** The cable trays: bundles along both walls and the walkway lines along the floor, from depth s1 (far) to s0. */
const CABLES: { a: number; col: string; w: number }[] = [
  { a: 0.83, col: '#d8762a', w: 0.016 },
  { a: 0.855, col: '#1c1e26', w: 0.02 },
  { a: 0.878, col: '#b8302a', w: 0.014 },
  { a: 0.9, col: '#2a5aa8', w: 0.016 },
  { a: 0.12, col: '#e0b42a', w: 0.016 },
  { a: 0.145, col: '#1c1e26', w: 0.02 },
  { a: 0.168, col: '#d8762a', w: 0.014 },
  { a: 0.19, col: '#3a8a4a', w: 0.014 },
];
function runs(ctx: Ctx, s0: number, s1: number): void {
  const c0 = cOf(s0);
  const c1 = cOf(s1);
  const r0 = rOf(s0);
  const r1 = rOf(s1);
  // the trays' steel under the bundles
  for (const a of [Math.PI * 0.805, Math.PI * 0.215]) {
    ctx.strokeStyle = wallAt(s0, '#8a96a8');
    ctx.lineWidth = r0 * 0.008;
    ctx.beginPath();
    ctx.moveTo(c1.x + Math.cos(a) * r1 * 0.93, c1.y + Math.sin(a) * r1 * 0.93);
    ctx.lineTo(c0.x + Math.cos(a) * r0 * 0.93, c0.y + Math.sin(a) * r0 * 0.93);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  for (const k of CABLES) {
    const a = Math.PI * k.a;
    const x0 = c0.x + Math.cos(a) * r0 * 0.94;
    const y0 = c0.y + Math.sin(a) * r0 * 0.94;
    const x1 = c1.x + Math.cos(a) * r1 * 0.94;
    const y1 = c1.y + Math.sin(a) * r1 * 0.94;
    ctx.strokeStyle = wallAt(s0, k.col);
    ctx.lineWidth = r0 * k.w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x0, y0);
    ctx.stroke();
    // its sheen on top
    ctx.strokeStyle = rgba('#ffffff', 0.22 * (1 - s0 * 0.6));
    ctx.lineWidth = r0 * k.w * 0.3;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - r1 * k.w * 0.25);
    ctx.lineTo(x0, y0 - r0 * k.w * 0.25);
    ctx.stroke();
  }
  // the walkway lines and the beam line's floor groove
  for (const lx of [-0.36, -0.3, 0.3, 0.36]) {
    const a = onFloor(s1, lx);
    const b = onFloor(s0, lx);
    ctx.strokeStyle = wallAt(s0, Math.abs(lx) > 0.33 ? '#d8b030' : '#2a2a30');
    ctx.lineWidth = r0 * 0.012;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

/** A magnet frame at depth s: a blue steel yoke round the beam, copper coils at its four poles, on a yellow stand. */
function magnet(ctx: Ctx, s: number): void {
  const A = axisOf(s);
  const r = A.r;
  const h = r * 0.12;
  const hole = r * 0.06;
  const fy = floorOf(s);
  const back = axisOf(s + 0.035);
  const bh = back.r * 0.12;
  // its stand to the floor
  const sw = r * 0.06;
  const sg = ctx.createLinearGradient(A.x - sw, 0, A.x + sw, 0);
  sg.addColorStop(0, wallAt(s, '#f0cc4a'));
  sg.addColorStop(1, wallAt(s, '#8a6a18'));
  ctx.fillStyle = sg;
  ctx.fillRect(A.x - sw, A.y + h * 0.8, sw * 2, fy - A.y - h * 0.8);
  ctx.fillStyle = wallAt(s, '#2a2418');
  ctx.fillRect(A.x - sw * 1.6, fy - r * 0.02, sw * 3.2, r * 0.025);
  // its depth: the back face and the sides between
  ctx.fillStyle = wallAt(s, '#14244a');
  ctx.beginPath();
  ctx.moveTo(back.x - bh, back.y - bh);
  ctx.lineTo(back.x + bh, back.y - bh);
  ctx.lineTo(A.x + h, A.y - h);
  ctx.lineTo(A.x + h, A.y + h);
  ctx.lineTo(A.x - h, A.y + h);
  ctx.lineTo(A.x - h, A.y - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = wallAt(s, '#1e3668');
  ctx.beginPath();
  ctx.moveTo(back.x - bh, back.y - bh);
  ctx.lineTo(back.x + bh, back.y - bh);
  ctx.lineTo(A.x + h, A.y - h);
  ctx.lineTo(A.x - h, A.y - h);
  ctx.closePath();
  ctx.fill();
  // the face: a rounded square with the beam's hole, lit from the crown
  const face = (p: Ctx) => {
    p.beginPath();
    p.roundRect(A.x - h, A.y - h, h * 2, h * 2, h * 0.28);
    p.arc(A.x, A.y, hole, 0, TAU);
  };
  const fg = ctx.createLinearGradient(A.x - h, A.y - h, A.x + h * 0.6, A.y + h);
  fg.addColorStop(0, wallAt(s, '#6a9ae8'));
  fg.addColorStop(0.45, wallAt(s, '#2f5fb8'));
  fg.addColorStop(1, wallAt(s, '#1a3478'));
  ctx.fillStyle = fg;
  face(ctx);
  ctx.fill('evenodd');
  ctx.strokeStyle = wallAt(s, '#0c1630');
  ctx.lineWidth = Math.max(0.5, r * 0.006);
  face(ctx);
  ctx.stroke();
  // its lit top bevel
  ctx.strokeStyle = rgba('#d8e8ff', 0.55 * (1 - s * 0.5));
  ctx.lineWidth = Math.max(0.5, r * 0.007);
  ctx.beginPath();
  ctx.moveTo(A.x - h * 0.7, A.y - h + r * 0.006);
  ctx.lineTo(A.x + h * 0.7, A.y - h + r * 0.006);
  ctx.stroke();
  // the copper coils at its poles
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const cx = A.x + Math.cos(a) * h * 0.62;
    const cy = A.y + Math.sin(a) * h * 0.62;
    const cs = h * 0.24;
    const cg = ctx.createLinearGradient(cx - cs, cy - cs, cx + cs, cy + cs);
    cg.addColorStop(0, wallAt(s, '#ffc488'));
    cg.addColorStop(0.5, wallAt(s, '#c8722e'));
    cg.addColorStop(1, wallAt(s, '#6a3010'));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cs, cs * 0.7, a, 0, TAU);
    ctx.fill();
    // its windings
    ctx.strokeStyle = rgba('#4a1c08', 0.5);
    ctx.lineWidth = Math.max(0.4, r * 0.003);
    ctx.beginPath();
    ctx.ellipse(cx, cy, cs * 0.55, cs * 0.38, a, 0, TAU);
    ctx.stroke();
  }
  // the beam's glow in its hole
  glowFast(ctx, A.x, A.y, hole * 1.4, '#7fd8ff', 0.4);
  // a yellow-black warning band across its foot
  ctx.fillStyle = wallAt(s, '#e0b830');
  ctx.fillRect(A.x - h * 0.9, A.y + h * 0.72, h * 1.8, h * 0.14);
  ctx.fillStyle = wallAt(s, '#1a1a1a');
  for (let i = 0; i < 6; i++) ctx.fillRect(A.x - h * 0.9 + i * h * 0.3 + h * 0.05, A.y + h * 0.72, h * 0.12, h * 0.14);
}

/** The far end: the curve's outer wall lit and hazy where the ring bends out of sight. */
function farEnd(ctx: Ctx): void {
  const c = cOf(S_FAR);
  const r = rOf(S_FAR);
  const g = ctx.createRadialGradient(c.x - r * 0.4, c.y - r * 0.1, 0, c.x, c.y, r * 1.2);
  g.addColorStop(0, '#c8dcf4');
  g.addColorStop(1, FOG);
  ctx.fillStyle = g;
  ctx.fillRect(-10, -10, W + 20, H + 20);
  ctx.fillStyle = mix('#4a5468', FOG, 0.85);
  ctx.fillRect(-10, floorOf(S_FAR), W + 20, H);
}

function world(ctx: Ctx, _r: R): void {
  farEnd(ctx);
  const sAt = (i: number) => lerp(S_NEAR, S_FAR, 1 - i / SLICES);
  const frames = [...FRAMES].sort((a, b) => b - a);
  let fi = 0;
  for (let i = 0; i <= SLICES; i++) {
    const s = sAt(i);
    const sFar = sAt(i - 1);
    // what lies between this slice and the farther one, before this slice's walls cover what the curve hides
    if (i > 0) runs(ctx, s, sFar);
    while (fi < frames.length && frames[fi] >= s) magnet(ctx, frames[fi++]);
    sliceFill(ctx, s);
    if (i % 3 === 0 && s > -0.05) {
      rib(ctx, s);
      lamps(ctx, s);
    }
  }
  // grit over the concrete
  lay(ctx, drift('#ffffff', '#20283a', 16, 41, 280, 150), { x: 0, y: 0, w: W, h: H }, 0.16, 'soft-light');
}

// ——— the parts ———

const LAMP: FootLight = {
  key: { from: [0.1, -1], lit: '#eef4ff', shade: '#46507a' },
  wash: '#e4ecff',
  bounce: { col: '#7890b8', a: 0.25, h: 0.3 },
  rims: [{ from: [0, -1], col: '#d8ecff', a: 0.4, w: 2 }],
};
/** Lit by the burst: its gold on the side towards it. */
const burstLight = (dir: number): FootLight => ({
  key: { from: [-dir * 0.9, -0.4], lit: '#fff0c8', shade: '#40487a' },
  wash: '#f4ecf0',
  bounce: { col: '#7890b8', a: 0.2, h: 0.3 },
  rims: [{ from: [-dir, -0.3], col: '#ffd070', a: 0.85, w: 3 }],
});

interface Parts {
  feet: LitFoot[];
  flung: LitFoot[];
  cols: HTMLCanvasElement[];
  disc: HTMLCanvasElement;
  crumb: HTMLCanvasElement[];
  shadow: HTMLCanvasElement;
}

/** A pepperoni disc, face on: glossy, cupped at its rim, flecked with fat. */
function discSprite(): HTMLCanvasElement {
  const S = 72;
  const [c, x] = makeCanvas(S, S);
  const r = S / 2 - 2;
  const g = x.createRadialGradient(S / 2 - r * 0.3, S / 2 - r * 0.35, 1, S / 2, S / 2, r);
  g.addColorStop(0, '#e2563e');
  g.addColorStop(0.65, '#b02a1c');
  g.addColorStop(0.9, '#7a160e');
  g.addColorStop(1, '#4a0a08');
  x.fillStyle = g;
  x.beginPath();
  x.arc(S / 2, S / 2, r, 0, TAU);
  x.fill();
  // fat flecks
  for (let i = 0; i < 16; i++) {
    const a = hash(i + 3) * TAU;
    const d = Math.sqrt(hash(i + 7)) * r * 0.75;
    x.fillStyle = rgba('#f4c0a8', 0.55 + hash(i) * 0.3);
    x.beginPath();
    x.ellipse(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 1.4 + hash(i + 9) * 2, 1 + hash(i + 11) * 1.4, a, 0, TAU);
    x.fill();
  }
  // its cupped rim: lit on the top-left, a dark lip below
  x.lineWidth = 3;
  x.strokeStyle = rgba('#ff9a7a', 0.5);
  x.beginPath();
  x.arc(S / 2, S / 2, r - 2, Math.PI * 0.95, Math.PI * 1.7);
  x.stroke();
  x.strokeStyle = rgba('#2a0404', 0.5);
  x.beginPath();
  x.arc(S / 2, S / 2, r - 1.5, Math.PI * 0.05, Math.PI * 0.8);
  x.stroke();
  // its gloss
  x.fillStyle = rgba('#ffffff', 0.55);
  x.beginPath();
  x.ellipse(S / 2 - r * 0.35, S / 2 - r * 0.4, r * 0.22, r * 0.1, -0.6, 0, TAU);
  x.fill();
  return c;
}

/** A crumb of pepperoni (a torn wedge). */
function crumbSprite(i: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(16, 16);
  x.fillStyle = i % 2 ? '#b02a1c' : '#c8402a';
  x.beginPath();
  const n = 5;
  for (let j = 0; j < n; j++) {
    const a = (j / n) * TAU;
    const d = 4 + hash(i * 7 + j) * 3.5;
    if (j === 0) x.moveTo(8 + Math.cos(a) * d, 8 + Math.sin(a) * d);
    else x.lineTo(8 + Math.cos(a) * d, 8 + Math.sin(a) * d);
  }
  x.closePath();
  x.fill();
  x.fillStyle = rgba('#f4c0a8', 0.7);
  x.fillRect(6, 6, 2, 1.5);
  x.fillStyle = rgba('#ffffff', 0.4);
  x.fillRect(5, 5, 3, 1);
  return c;
}

/** A leg column rounded by the tunnel's light: lit from the crown on its left, falling to shade on its right. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const a = c.width * 0.27;
  const b = c.width * 0.73;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba('#d8e8ff', 0.3));
  g.addColorStop(0.18, rgba('#d8e8ff', 0.06));
  g.addColorStop(0.45, rgba('#000000', 0));
  g.addColorStop(0.8, rgba('#0a1030', 0.35));
  g.addColorStop(1, rgba('#0a1030', 0.6));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/** A leg column faded out at its top (a far foot's short leg into the tunnel). */
function fadeUp(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.35, rgba('#000000', 0.6));
  g.addColorStop(0.6, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: LitFoot[] = [];
  const flung: LitFoot[] = [];
  const cols: HTMLCanvasElement[] = [];
  for (const f of FEET) {
    feet.push(legTop(yield* litFootSteps(f.id, pose({ curl: 0.08, wiggle: [0.12, -0.06, 0.1, -0.06, 0.12] }), f.w, { leg: 40, light: LAMP, flip: f.flip })));
    yield;
    flung.push(legTop(yield* litFootSteps(f.id, pose({ curl: -0.75, wiggle: [-0.6, 0.5, -0.45, 0.5, -0.55] }), f.w, { leg: 40, light: burstLight(f.dir), flip: f.flip })));
    const col = roundLeg(legColumn(feet[feet.length - 1], { col: '#0c1430', a: f.near ? 0.32 : 0.3 }, 60));
    cols.push(f.near ? col : fadeUp(col));
    yield;
  }
  const disc = discSprite();
  const crumb = Array.from({ length: 4 }, (_, i) => crumbSprite(i));
  yield;
  const [shadow, sx] = makeCanvas(64, 20);
  const sg = sx.createRadialGradient(32, 10, 0, 32, 10, 32);
  sg.addColorStop(0, rgba('#0c1020', 0.8));
  sg.addColorStop(1, rgba('#0c1020', 0));
  sx.save();
  sx.scale(1, 20 / 64);
  sx.fillStyle = sg;
  sx.fillRect(0, 0, 64, 64);
  sx.restore();
  return (partsC.v = { feet, flung, cols, disc, crumb, shadow });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** The time since the meeting, or -1 before it. */
const since = (t: number) => (t >= MEET_T ? t - MEET_T : -1);

/** Where each disc is (its depth) as it's fired along the beam: accelerating to the meeting. */
function discDepth(t: number, far: boolean): number {
  const p = sat((t - LAUNCH) / (MEET_T - LAUNCH));
  const e = p ** 1.4;
  return far ? lerp(0.8, S_MEET, e) : lerp(S_NEAR, S_MEET, e);
}

/** The beam line: a faint hum along it, brightening behind each disc as it comes. */
const BEAM_N = 18;
/** Each beam's points along the axis (far beam, near beam), worked out once. */
const BEAM_PTS = [true, false].map((far) => Array.from({ length: BEAM_N + 1 }, (_, i) => {
  const sa = lerp(far ? S_MEET : S_NEAR, far ? 0.7 : S_MEET, i / BEAM_N);
  return { s: sa, ...axisOf(sa) };
}));
function beams(ctx: Ctx, t: number): void {
  const hum = 0.1 + 0.04 * Math.sin(t * w(TAU * 3));
  const live = t >= LAUNCH && t < MEET_T;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [bi, far] of [true, false].entries()) {
    const pts = BEAM_PTS[bi];
    const ds = live ? discDepth(t, far) : -9;
    for (let i = 0; i < BEAM_N; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      // the trail: brightest just behind the disc, back along the way it came
      let k = hum;
      if (live) {
        const behind = far ? a.s - ds : ds - a.s;
        if (behind >= -0.01 && behind < 0.35) k += (1 - behind / 0.35) * 0.75;
      }
      // (the colour fixed, its strength in the alpha: no colour strings made a frame)
      ctx.globalAlpha = Math.min(1, k);
      ctx.strokeStyle = far ? '#7fe0ff' : '#9cb4ff';
      ctx.lineWidth = a.r * 0.03;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.globalAlpha = Math.min(1, k * 0.7);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = a.r * 0.008;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function discs(ctx: Ctx, P: Parts, t: number): void {
  if (t < LAUNCH || t >= MEET_T) return;
  for (const far of [true, false]) {
    const s = discDepth(t, far);
    const A = axisOf(s);
    const r = Math.max(A.r * 0.085, 12);
    const a = far ? sat((t - LAUNCH) / 0.15) : sat((t - LAUNCH) / 0.2);
    glowFast(ctx, A.x, A.y, r * 2.4, far ? '#7fe0ff' : '#9cb4ff', 0.55 * a);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(A.x, A.y);
    ctx.rotate(t * (far ? 9 : -9));
    ctx.drawImage(P.disc, -r, -r, r * 2, r * 2);
    ctx.restore();
  }
}

/** The meeting: a white-gold flash star, golden tracks curling outward, crumbs flying, a warm light through it all. */
function burst(ctx: Ctx, P: Parts, t: number): void {
  const u = since(t);
  if (u < 0 || u > 1.8) return;
  const r0 = MEET.r;
  // the warm light thrown down the tunnel
  const l = u < 0.06 ? u / 0.06 : Math.exp(-(u - 0.06) * 3.2);
  glowFast(ctx, MEET.x, MEET.y, r0 * 1.6, '#ffb050', 0.5 * l);
  glowFast(ctx, MEET.x, MEET.y, r0 * 0.8, '#ffd080', 0.35 * Math.max(l, 0.5 * (1 - sat(u / 0.9))));
  glowFast(ctx, MEET.x, MEET.y, r0 * 0.35, '#fff0c0', 0.7 * l);
  // the tracks: curling out from the meeting, each a bright head and a fading tail
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const fade = 1 - sat((u - 0.7) / 0.6);
  for (let i = 0; i < 30; i++) {
    const a0 = hash(i + 20) * TAU;
    const curl = (hash(i + 30) - 0.5) * 5;
    const v = 260 + hash(i + 40) * 260;
    const col = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd070' : '#ff9a40';
    ctx.strokeStyle = rgba(col, 0.85 * fade);
    ctx.lineWidth = 1.8 + hash(i + 50) * 1.8;
    ctx.beginPath();
    for (let j = 0; j <= 10; j++) {
      const uj = Math.max(0, u - j * 0.03);
      const d = v * (1 - Math.exp(-uj * 2.4)) / 2.4;
      const a = a0 + curl * (d / 300);
      const x = MEET.x + Math.cos(a) * d;
      const y = MEET.y + Math.sin(a) * d * 0.8;
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // the flash star
  if (u < 0.6) {
    const f = u < 0.05 ? u / 0.05 : 1 - (u - 0.05) / 0.55;
    const L = r0 * (0.3 + 0.6 * f);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(MEET.x, MEET.y);
    ctx.rotate(u * 0.6);
    for (let i = 0; i < 8; i++) {
      const len = i % 2 ? L * 0.5 : L;
      const wd = len * 0.08;
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, rgba('#ffffff', f));
      g.addColorStop(0.4, rgba('#ffe090', f * 0.8));
      g.addColorStop(1, rgba('#ffa040', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -wd);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, wd);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(TAU / 8);
    }
    ctx.restore();
  }
  // crumbs of pepperoni flying out, falling, tumbling, gone by the time the feet land
  const cf = 1 - sat((u - 1.2) / 0.5);
  for (let i = 0; i < 7; i++) {
    const a = hash(i + 60) * TAU;
    const v = 140 + hash(i + 70) * 200;
    const x = MEET.x + Math.cos(a) * v * u;
    const y = MEET.y + Math.sin(a) * v * u * 0.8 + 220 * u * u;
    if (y > H + 10) continue;
    const s = 0.6 + hash(i + 80) * 0.4;
    ctx.save();
    ctx.globalAlpha = cf;
    ctx.translate(x, y);
    ctx.rotate(u * (6 + i));
    ctx.drawImage(P.crumb[i % 4], -8 * s, -8 * s, 16 * s, 16 * s);
    ctx.restore();
  }
}

/** A foot: standing, flung outward by the burst, tumbling, landing, sat dazed, walking back. */
function footAt(t: number, i: number): { x: number; s: { tilt: number; sx: number; sy: number; lift: number }; hit: boolean; daze: number } {
  const F = FEET[i];
  const sway = Math.sin(t * w(TAU * 0.5) + i * 1.7) * 0.025;
  const bob = (1 + Math.sin(t * w(TAU) + i)) * 2;
  const push = F.w * 0.6;
  const u = since(t);
  if (u < 0 || t >= BACK1) {
    return { x: F.x, s: { tilt: sway, sx: 1, sy: 1, lift: bob }, hit: false, daze: 0 };
  }
  if (t < LAND) {
    const k = sat(u / (LAND - MEET_T));
    const lift = Math.sin(k * Math.PI) * 260;
    const tilt = F.dir * Math.sin(k * Math.PI * 0.5 + k * Math.PI * 0.5) * 0.7;
    return { x: F.x + F.dir * push * ease(k), s: { tilt, sx: 1, sy: 1, lift }, hit: true, daze: 0 };
  }
  if (t < BACK0) {
    const v = t - LAND;
    const sq = v < 0.25 ? Math.sin((v / 0.25) * Math.PI) * 0.18 : 0;
    return { x: F.x + F.dir * push, s: { tilt: F.dir * 0.06 * Math.exp(-v * 2) * Math.sin(v * 20), sx: 1 + sq * 0.6, sy: 1 - sq, lift: 0 }, hit: v < 0.5, daze: sat(v / 0.3) * (1 - sat((t - BACK0 + 0.3) / 0.3)) };
  }
  const k = ease((t - BACK0) / (BACK1 - BACK0));
  const step = Math.abs(Math.sin(k * Math.PI * 3)) * 22;
  return { x: F.x + F.dir * push * (1 - k), s: { tilt: sway - F.dir * 0.05 * Math.sin(k * Math.PI * 3), sx: 1, sy: 1, lift: step + bob * k }, hit: false, daze: 0 };
}

function feet(ctx: Ctx, P: Parts, t: number, near: boolean): void {
  for (const [i, F] of FEET.entries()) {
    if (F.near !== near) continue;
    const { x, s, hit, daze } = footAt(t, i);
    ctx.globalAlpha = 0.95 * (1 - sat(s.lift / 260) * 0.7);
    ctx.drawImage(P.shadow, x - F.w * 0.7, F.y - F.w * 0.11, F.w * 1.4, F.w * 0.22);
    ctx.globalAlpha = 1;
    const f = hit ? P.flung[i] : P.feet[i];
    drawLegColumn(ctx, f, P.cols[i], s, x, F.y, F.w, F.near ? F.y + 40 : F.w * 1.6);
    drawLitFoot(ctx, f, s, x, F.y, F.w);
    // the dust where it lands
    const v = t - LAND;
    if (v > 0 && v < 0.7) {
      const k = v / 0.7;
      for (let j = 0; j < 5; j++) {
        const dx = (j - 2) * F.w * 0.22 * (0.6 + k);
        ctx.globalAlpha = (1 - k) * 0.5;
        ctx.fillStyle = '#c8d4e8';
        ctx.beginPath();
        ctx.ellipse(x + dx, F.y - F.w * 0.04 - k * F.w * 0.12, F.w * (0.1 + k * 0.12), F.w * (0.06 + k * 0.07), 0, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (daze > 0) {
      ctx.globalAlpha = daze;
      dizzy(ctx, x, F.y - F.w * 1.05 - s.lift * (F.w / 220), F.w * 0.45, 4, t * w(TAU * 1.5) + i, '#ffe080');
      ctx.globalAlpha = 1;
    }
  }
}

/** The tunnel alive: a light chasing down its crown lamps all the while, and the magnets' coils lit in turn, down the
 *  ring away from us, as the beam charges and again as the burst runs out along it. */
function pulses(ctx: Ctx, t: number): void {
  // the chase: two runs a loop down the lamps
  const ph = (t / LOOP) * 2 % 1;
  const sc = lerp(0, 0.9, ph);
  const c = cOf(sc);
  const r = rOf(sc);
  for (const a of [Math.PI * 1.36, Math.PI * 1.64]) glowFast(ctx, c.x + Math.cos(a) * r * 0.93, c.y + Math.sin(a) * r * 0.93, r * 0.16, '#bfe0ff', 0.45 * (1 - ph));
  // the coils: a charge running in to the meeting before it, the burst's light running out along them after
  const u = since(t);
  const runIn = sat((t - LAUNCH) / (MEET_T - LAUNCH));
  for (const sf of FRAMES) {
    const A = axisOf(sf);
    let k = 0;
    if (t >= LAUNCH && u < 0) k = Math.max(0, 1 - Math.abs((1 - runIn) - (sf - 0.2) / 0.8) * 5);
    if (u >= 0) k = Math.max(0, 1 - Math.abs(u * 1.6 - (sf - 0.2)) * 6) * 1.3;
    if (k <= 0) continue;
    glowFast(ctx, A.x, A.y, A.r * 0.3, u >= 0 ? '#ffc070' : '#80d0ff', 0.9 * Math.min(1, k));
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  pulses(ctx, t);
  feet(ctx, P, t, false);
  beams(ctx, t);
  discs(ctx, P, t);
  burst(ctx, P, t);
  feet(ctx, P, t, true);
}

export const CRITMASS_CARD: CardSceneSpec = {
  id: 'critmass',
  frame: 'window',
  motion: 'moving',
  focus: { x: 282, y: 170, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8f0ff', 0.03, { warm: '#ffb070', cool: '#4a6ab8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#060a18', 0.55),
};

registerCardScene(CRITMASS_CARD, (k) => {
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
