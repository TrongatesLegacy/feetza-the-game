// Cold Feet's card (Legendary: full art, layered, tilting): the tightrope (batch 5's concept gate, CF3). Dawn high over
// a city: a wire strung between the roofs of two tall narrow towers, the whole city far below (rooftops and water
// tanks in perspective, the avenue running away into the morning haze with its car lights, fog in the streets), the
// far skyline's towers catching the first pink-gold. Pedicure Patty inches along the wire with a balancing pole behind
// her, frozen with nerves: frost creeping up her toes, shivering, edging forward at half speed; two pigeons land on
// the wire and set it swaying and she freezes stiff; then the cold wears off (the topping's five seconds): the frost
// cracks off, she dashes the rest, hops onto the far roof and off; the next walker comes out onto the near roof and
// her toes start to frost.
//
// Far to near: the sky and the far skyline (0.95), the city below (0.75), the two towers (0.4); live: the wire, Patty and
// her pole, the frost, the pigeons, the cars, the aircraft lights.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { frost } from '../../art/scene/fx';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { cloud, stars } from '../../art/scene/sky';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('coldfeet');

const W = 560;
const H = 600;
const LOOP = 9;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The camera: the horizon, the vanishing point's x, the focal length (px) and our height over the street (units). */
const HZ = 196;
const VX = 280;
const F = 520;
const EYE = 420;
const proj = (X: number, Y: number, Z: number): [number, number] => [VX + (X * F) / Z, HZ + ((EYE - Y) * F) / Z];
/** The wire's anchors (on the two towers' roofs). */
const A = { x: 66, y: 246 };
const B = { x: 494, y: 246 };
/** The towers' roofs (their parapets' tops) and their inner edges. */
const ROOF = 262;
const TOWER_L = 70;
const TOWER_R = 490;
/** Patty's width. */
const TW = 132;
/** The sun, low on the right behind the far towers. */
const SUN = { x: 430, y: 186 };

// ——— the sky and the far skyline ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 30);
  g.addColorStop(0, '#121a46');
  g.addColorStop(0.42, '#323676');
  g.addColorStop(0.74, '#94588a');
  g.addColorStop(0.9, '#e88a6a');
  g.addColorStop(1, '#ffc890');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 30);
  const sg = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, 260);
  sg.addColorStop(0, rgba('#fff4d0', 0.95));
  sg.addColorStop(0.16, rgba('#ffc080', 0.5));
  sg.addColorStop(1, rgba('#ff9a8a', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, HZ + 30);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 70 }, 30, '#e8ecff');
  // bars of cloud, their undersides lit pink and gold by the sun below them
  for (const [x, y, cw, ch, a] of [
    [140, 70, 280, 18, 0.8],
    [420, 104, 240, 14, 0.85],
    [90, 128, 200, 12, 0.7],
    [300, 150, 260, 10, 0.75],
    [500, 140, 160, 10, 0.7],
  ] as [number, number, number, number, number][]) {
    cloud(ctx, r, x, y, cw, ch, { kind: 'stratus', lit: '#ffb88a', body: '#7a5288', shadow: '#36326a', sunX: SUN.x, sunY: SUN.y + 40, rim: 0.9, a: a * 0.85 });
  }
}

/** A block of the city: its footprint (X0…X1 across, Z0…Z1 away) and height, its colour and windows. */
interface Block {
  X0: number;
  X1: number;
  Z0: number;
  Z1: number;
  h: number;
  tank: boolean;
  tone: number;
  seed: number;
}

/** The city's blocks, laid along an avenue running away from us (X −70…70) and the cross streets. */
function blocks(): Block[] {
  const r = rng(77);
  const out: Block[] = [];
  for (let z = 280; z < 9000; z += 260 + (z > 2000 ? 200 : 0)) {
    for (const side of [-1, 1]) {
      let x = 80;
      while (x < 2600 * (z / 1400) + 400) {
        const bw = 120 + r() * 140;
        const bd = 150 + r() * 80;
        const tall = z > 2600 && r() < 0.18;
        const h = tall ? 520 + r() * 520 : 50 + r() * 160 + (z > 1600 ? r() * 120 : 0);
        const X0 = side > 0 ? x : -x - bw;
        out.push({ X0, X1: X0 + bw, Z0: z, Z1: z + bd, h, tank: !tall && r() < 0.4, tone: r(), seed: Math.floor(r() * 1e6) });
        x += bw + 18 + r() * 30;
      }
    }
  }
  return out;
}
const BLOCKS = blocks();

const AIR = '#8e6a9a';
/** A colour seen at depth Z through the morning haze. */
const hazed = (col: string, Z: number) => mix(col, AIR, Math.min(0.66, (Z / 7000) ** 1.1));

/** One block: the faces we see (its top, its near face, the side facing the avenue), shaded by the low sun on the
 *  right, windows in rows (dark glass taking the sky, a few lit), a water tank on stilts on some roofs. */
function block(ctx: Ctx, b: Block): void {
  const r = rng(b.seed);
  const p = (X: number, Y: number, Z: number) => proj(X, Y, Z);
  const base = mix('#7a6a7a', '#585a72', b.tone);
  // (the low sun: roofs and the sunward faces catch it, the faces turned from it deep in the canyon's shade)
  const faceNear = hazed(mix(base, '#241c3a', 0.55), b.Z0);
  const faceLit = hazed(mix(base, '#ffa878', 0.55), b.Z0);
  const faceDark = hazed(mix(base, '#161228', 0.68), b.Z0);
  const top = hazed(mix(base, '#e0a090', 0.26), b.Z0);
  const poly = (pts: [number, number][], col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  // the side facing the avenue (we see a block's inner side): its right side if it's left of us, lit by the sun
  if (b.X1 < 0) {
    const pts: [number, number][] = [p(b.X1, 0, b.Z0), p(b.X1, b.h, b.Z0), p(b.X1, b.h, b.Z1), p(b.X1, 0, b.Z1)];
    poly(pts, faceLit);
    windows(ctx, r, (u, v) => p(b.X1, v * b.h, lerp(b.Z0, b.Z1, u)), b.Z1 - b.Z0, b.h, b.Z0, true);
  } else if (b.X0 > 0) {
    const pts: [number, number][] = [p(b.X0, 0, b.Z0), p(b.X0, b.h, b.Z0), p(b.X0, b.h, b.Z1), p(b.X0, 0, b.Z1)];
    poly(pts, faceDark);
    windows(ctx, r, (u, v) => p(b.X0, v * b.h, lerp(b.Z0, b.Z1, u)), b.Z1 - b.Z0, b.h, b.Z0, false);
  }
  // the near face
  const nf: [number, number][] = [p(b.X0, 0, b.Z0), p(b.X1, 0, b.Z0), p(b.X1, b.h, b.Z0), p(b.X0, b.h, b.Z0)];
  // (a tall far tower's face to us is against the dawn: near silhouette, the haze lifting it only a little)
  poly(nf, b.h >= EYE ? hazed(mix(base, '#1a1430', 0.72), b.Z0 * 0.7) : faceNear);
  windows(ctx, r, (u, v) => p(lerp(b.X0, b.X1, u), v * b.h, b.Z0), b.X1 - b.X0, b.h, b.Z0, false);
  // the roof (seen from above when it's below our eye), its parapet's lit edge
  if (b.h < EYE) {
    poly([p(b.X0, b.h, b.Z0), p(b.X1, b.h, b.Z0), p(b.X1, b.h, b.Z1), p(b.X0, b.h, b.Z1)], top);
    const [x0, y0] = p(b.X0, b.h, b.Z0);
    const [x1] = p(b.X1, b.h, b.Z0);
    ctx.fillStyle = hazed('#ffd0b0', b.Z0);
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x0, y0 - 0.6, x1 - x0, 1);
    ctx.globalAlpha = 1;
    // roof clutter: a stair house, vents
    if (r() < 0.5) {
      const sx = lerp(b.X0, b.X1, 0.2 + r() * 0.5);
      const sz = lerp(b.Z0, b.Z1, 0.3 + r() * 0.4);
      const [ax, ay] = p(sx, b.h + 14, sz);
      const [bx, by] = p(sx + 30, b.h, sz);
      ctx.fillStyle = hazed(mix(base, '#4a3e5a', 0.2), sz);
      ctx.fillRect(ax, ay, bx - ax, by - ay);
    }
    if (b.tank) tank(ctx, p, lerp(b.X0, b.X1, 0.3 + r() * 0.4), b.h, lerp(b.Z0, b.Z1, 0.4 + r() * 0.3));
  } else {
    // a tall far tower: its crown catching the first light, an antenna
    const [x0, y0] = p(b.X0, b.h, b.Z0);
    const [x1] = p(b.X1, b.h, b.Z0);
    ctx.fillStyle = hazed('#ffc898', b.Z0);
    ctx.globalAlpha = 0.7;
    ctx.fillRect(x0, y0, x1 - x0, 2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = hazed('#3a3050', b.Z0);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo((x0 + x1) / 2, y0);
    ctx.lineTo((x0 + x1) / 2, y0 - (40 * F) / b.Z0);
    ctx.stroke();
  }
}
/** The aircraft lights on the far towers' antennas (worked out once: the live code blinks them). */
const LIGHTS: [number, number][] = BLOCKS.filter((b) => b.h >= EYE + 160 && b.Z0 >= 2000 && Math.abs(proj(b.X0, 0, b.Z0)[0] - VX) < 300).slice(0, 6).map((b) => {
  const [x0, y0] = proj(b.X0, b.h, b.Z0);
  const [x1] = proj(b.X1, b.h, b.Z0);
  return [(x0 + x1) / 2, y0 - (40 * F) / b.Z0];
});

/** A water tank on stilts on a roof: a wooden barrel with hoops and a conical cap. */
function tank(ctx: Ctx, p: (X: number, Y: number, Z: number) => [number, number], X: number, Y: number, Z: number): void {
  const [cx, cy] = p(X, Y + 22, Z);
  const [, gy] = p(X, Y, Z);
  const s = F / Z;
  const rw = 12 * s;
  const bh = 18 * s;
  ctx.strokeStyle = hazed('#3a2a30', Z);
  ctx.lineWidth = Math.max(0.6, s * 1.2);
  for (const dx of [-0.8, 0.8]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * rw, cy);
    ctx.lineTo(cx + dx * rw * 0.9, gy);
    ctx.stroke();
  }
  ctx.fillStyle = hazed('#7a5a48', Z);
  ctx.fillRect(cx - rw, cy - bh, rw * 2, bh);
  ctx.fillStyle = hazed('#c89070', Z);
  ctx.fillRect(cx + rw * 0.3, cy - bh, rw * 0.7, bh);
  ctx.fillStyle = hazed('#4a3438', Z);
  for (let i = 1; i < 3; i++) ctx.fillRect(cx - rw, cy - bh + (bh * i) / 3, rw * 2, Math.max(0.5, s * 0.8));
  ctx.fillStyle = hazed('#5a4048', Z);
  ctx.beginPath();
  ctx.moveTo(cx - rw * 1.08, cy - bh);
  ctx.lineTo(cx, cy - bh - rw * 0.8);
  ctx.lineTo(cx + rw * 1.08, cy - bh);
  ctx.closePath();
  ctx.fill();
}

/** Windows on a face (u across, v up, mapped to the screen by `at`): a grid of dark glass taking the sky's pink, a
 *  few lit warm, fewer and finer with distance. */
function windows(ctx: Ctx, r: R, at: (u: number, v: number) => [number, number], wUnits: number, hUnits: number, Z: number, lit: boolean): void {
  const cols = Math.max(1, Math.floor(wUnits / 11));
  const rows = Math.max(1, Math.floor(hUnits / 10));
  const s = F / Z;
  if (s < 0.08) return;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [x0, y0] = at((i + 0.25) / cols, (j + 0.75) / rows);
      const [x1, y1] = at((i + 0.75) / cols, (j + 0.25) / rows);
      const on = r() < 0.07;
      ctx.fillStyle = on ? hazed('#ffd890', Z * 0.6) : hazed(lit ? '#d89090' : '#2a2650', Z);
      ctx.globalAlpha = on ? 0.9 : 0.4;
      ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.max(0.6, Math.abs(x1 - x0)), Math.max(0.6, Math.abs(y1 - y0)));
    }
  }
  ctx.globalAlpha = 1;
}

/** The far city (Z beyond 2000): the skyline over the horizon and the blocks fading into the haze. */
function farCity(ctx: Ctx): void {
  // the ground far off: the haze over the streets
  const g = ctx.createLinearGradient(0, HZ - 10, 0, HZ + 70);
  g.addColorStop(0, '#d8a0a8');
  g.addColorStop(1, '#5a4670');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ - 4, W, 140);
  const far = BLOCKS.filter((b) => b.Z0 >= 2000).sort((a, b) => b.Z0 - a.Z0);
  for (const b of far) block(ctx, b);
  // the morning haze lying low over it
  const hg = ctx.createLinearGradient(0, HZ - 30, 0, HZ + 40);
  hg.addColorStop(0, rgba('#ffd8c0', 0));
  hg.addColorStop(0.5, rgba('#ffc8a8', 0.2));
  hg.addColorStop(1, rgba('#b888a8', 0.06));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HZ - 30, W, 70);
}

/** The near city below us (Z under 2000): the streets and the avenue, the blocks, fog in the streets, street lamps. */
function nearCity(ctx: Ctx): void {
  const [, yFar] = proj(0, 0, 2000);
  // the street level: asphalt in the shade of the blocks, the avenue paler with the haze
  const g = ctx.createLinearGradient(0, yFar, 0, H);
  g.addColorStop(0, '#6a5478');
  g.addColorStop(0.5, '#2e2444');
  g.addColorStop(1, '#100c1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, yFar - 2, W, H - yFar + 2);
  const near = BLOCKS.filter((b) => b.Z0 < 2000).sort((a, b) => b.Z0 - a.Z0);
  let zBand = 2000;
  for (const b of near) {
    // fog lying in the streets as we come nearer: a soft band at each depth step
    if (b.Z0 < zBand - 300) {
      zBand = b.Z0;
      const [, fy] = proj(0, 0, b.Z1 + 60);
      softly(ctx, { x: -40, y: fy - 30, w: W + 80, h: 50 }, (c) => {
        c.fillStyle = rgba('#e8c8d0', 0.22);
        c.beginPath();
        c.ellipse(VX, fy, W * 0.8, 14, 0, 0, TAU);
        c.fill();
      }, 0.25);
    }
    block(ctx, b);
  }
  // street lamps along the avenue: warm points in rows running away
  for (let z = 300; z < 2600; z += 90) {
    for (const X of [-76, 76]) {
      const [x, y] = proj(X, 8, z);
      if (y > H) continue;
      glowFast(ctx, x, y, Math.max(2, 900 / z), '#ffcf80', 0.35);
    }
  }
  // the canyon's depth: the near streets and the blocks' feet still in the night's shade, darkening down the card
  const dg = ctx.createLinearGradient(0, yFar + 60, 0, H);
  dg.addColorStop(0, rgba('#0e0a1e', 0));
  dg.addColorStop(1, rgba('#0e0a1e', 0.42));
  ctx.fillStyle = dg;
  ctx.fillRect(0, yFar + 60, W, H - yFar - 60);
}

// ——— the two towers ———

/** A tower's face: stone piers and glass in tall bays, a cornice at its roof, the sun on one side. */
function tower(ctx: Ctx, r: R, x0: number, x1: number, side: -1 | 1): void {
  // its inner side face, turned to the avenue (the left tower's right side, lit by the low sun; the right's dark)
  const depth = 36;
  const inner = side < 0 ? x1 : x0;
  const sideFace = new Path2D();
  sideFace.moveTo(inner, ROOF);
  sideFace.lineTo(inner - side * depth, ROOF - 6);
  sideFace.lineTo(inner - side * depth * 0.55, H + 10);
  sideFace.lineTo(inner, H + 10);
  sideFace.closePath();
  ctx.fillStyle = side < 0 ? '#cc8068' : '#1a1630';
  ctx.fill(sideFace);
  // the near face
  const face = new Path2D();
  face.rect(x0, ROOF, x1 - x0, H - ROOF + 10);
  const fg = ctx.createLinearGradient(0, ROOF, 0, H);
  fg.addColorStop(0, side < 0 ? '#4a3c5c' : '#2e2644');
  fg.addColorStop(1, '#120e1e');
  ctx.fillStyle = fg;
  ctx.fill(face);
  // its bays: stone piers and dark glass taking the sky, a few lit
  ctx.save();
  ctx.clip(face);
  const bays = 3;
  const bw = (x1 - x0) / bays;
  for (let i = 0; i < bays; i++) {
    const bx = x0 + i * bw;
    for (let y = ROOF + 22; y < H + 10; y += 22) {
      const on = r() < 0.12;
      ctx.fillStyle = on ? '#ffd090' : mix('#7a6a9a', '#221c3a', (y - ROOF) / (H - ROOF));
      ctx.globalAlpha = on ? 0.85 : 0.6;
      ctx.fillRect(bx + 3, y, bw - 6, 14);
      ctx.globalAlpha = 1;
      ctx.fillStyle = rgba('#ffffff', 0.12);
      ctx.fillRect(bx + 3, y, (bw - 6) * 0.3, 14);
    }
    ctx.fillStyle = rgba('#1a1428', 0.35);
    ctx.fillRect(bx, ROOF, 2, H);
  }
  // the low sun along its lit edge, the haze climbing up from below
  const eg = ctx.createLinearGradient(side < 0 ? x1 - 14 : x0, 0, side < 0 ? x1 : x0 + 14, 0);
  eg.addColorStop(side < 0 ? 0 : 1, rgba('#ffb88a', 0));
  eg.addColorStop(side < 0 ? 1 : 0, rgba('#ffb88a', 0.35));
  ctx.fillStyle = eg;
  ctx.fillRect(x0, ROOF, x1 - x0, H);
  const hg = ctx.createLinearGradient(0, H - 200, 0, H);
  hg.addColorStop(0, rgba('#b88aa8', 0));
  hg.addColorStop(1, rgba('#6a4a78', 0.25));
  ctx.fillStyle = hg;
  ctx.fillRect(x0, H - 200, x1 - x0, 200);
  ctx.restore();
  // the cornice and the parapet's top, seen a little from above: its top lit by the sky, its lip catching the sun
  ctx.fillStyle = '#7a6a88';
  ctx.fillRect(x0 - 4, ROOF - 8, x1 - x0 + 8, 10);
  ctx.fillStyle = '#b8a0b8';
  ctx.fillRect(x0 - 4, ROOF - 10, x1 - x0 + 8, 3);
  ctx.fillStyle = side < 0 ? '#ffc8a0' : '#c8a8c0';
  ctx.fillRect(x0 - 4, ROOF - 10, x1 - x0 + 8, 1);
  ctx.fillStyle = rgba('#1a1428', 0.45);
  ctx.fillRect(x0 - 4, ROOF + 2, x1 - x0 + 8, 3);
  // the wire's anchor: a steel post with a turnbuckle on the roof's inner corner
  const ax = side < 0 ? A.x : B.x;
  ctx.fillStyle = '#3a3448';
  ctx.fillRect(ax - 3, A.y - 4, 6, ROOF - A.y - 4);
  ctx.fillStyle = '#9a90a8';
  ctx.fillRect(ax - 3, A.y - 4, 2, ROOF - A.y - 4);
  ctx.beginPath();
  ctx.arc(ax, A.y - 4, 4, 0, TAU);
  ctx.fillStyle = '#5a5068';
  ctx.fill();
  // the stay wire back down to the roof
  ctx.strokeStyle = rgba('#2a2438', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ax, A.y - 2);
  ctx.lineTo(ax + side * 26, ROOF - 9);
  ctx.stroke();
}

function towers(ctx: Ctx, r: R): void {
  tower(ctx, r, -10, TOWER_L, -1);
  tower(ctx, r, TOWER_R, W + 10, 1);
}

// ——— the live parts ———

/** Patty in the dawn: the low sun's warmth on her right, the sky's violet in her shade, a pink rim off the sky behind. */
const PATTY_LIGHT: FootLight = {
  key: { from: [1, -0.2], lit: '#fff0e4', shade: '#8a82b8' },
  wash: '#f4ecf4',
  bounce: { col: '#c8a0d0', a: 0.18 },
  rims: [
    { from: [1, -0.3], col: '#ffc89a', a: 0.7, w: 3 },
    { from: [-1, -0.5], col: '#c8b0ff', a: 0.4, w: 2.5 },
  ],
};
interface Parts {
  patty: LitFoot;
  /** Patty frozen: the same foot in an icy blue with rime over her toes, laid over her as the frost grows. Cut to her
   *  foot's lower part, where the cold is (it has faded out well below the cut), with its sole point moved to match. */
  icy: LitFoot;
  pigeons: HTMLCanvasElement[];
}
const partsC = C.slot<Parts>();

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const patty = yield* litFootSteps('patty', pose({ curl: 0.08, wiggle: [0.2, -0.1, 0.15, -0.15, 0.2] }), TW, { leg: 420, light: PATTY_LIGHT });
  yield;
  shinShade(patty);
  const icy = icyOf(patty);
  yield;
  const pigeons = [pigeon(0), pigeon(1), pigeon(-1)];
  return (partsC.v = { patty, icy, pigeons });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** Her leg turned round as a column in the dawn: the sun's side (the right) warm, the far side falling into the
 *  sky's violet, a core shadow between (the foot below keeps the litFoot's own key). */
function shinShade(f: LitFoot): void {
  const x = f.canvas.getContext('2d')!;
  const W0 = f.canvas.width;
  const top = f.oy - 130 * f.k;
  x.save();
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(f.ox - 40 * f.k, 0, f.ox + 40 * f.k, 0);
  g.addColorStop(0, rgba('#2a1e48', 0.5));
  g.addColorStop(0.3, rgba('#3a2a58', 0.18));
  g.addColorStop(0.62, rgba('#3a2a58', 0));
  g.addColorStop(0.85, rgba('#ffd8b0', 0.12));
  g.addColorStop(1, rgba('#ffd8b0', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, W0, top);
  // (fading out down over her ankle into the foot's own light)
  for (let i = 0; i < 4; i++) {
    x.globalAlpha = 0.75 - i * 0.2;
    x.fillRect(0, top + i * 8 * f.k, W0, 8 * f.k);
  }
  x.restore();
}

/** The foot gone icy: blue multiplied over it, frost (rime and feathered crystals) over its toes and up its front,
 *  a white rim. Kept to its silhouette, and cut to the part of it the cold reaches (her leg runs on above). */
function icyOf(f0: LitFoot): LitFoot {
  const top = Math.max(0, Math.floor(f0.oy - 100 * f0.k));
  const Wc = f0.canvas.width;
  const Hc = f0.canvas.height - top;
  const f = { ...f0, oy: f0.oy - top };
  const [c, x] = makeCanvas(Wc, Hc);
  x.drawImage(f0.canvas, 0, -top);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = '#b8d8ff';
  x.fillRect(0, 0, Wc, Hc);
  // (kept to her silhouette)
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(f0.canvas, 0, -top);
  x.globalCompositeOperation = 'source-atop';
  const r = rng(5);
  // rime thickest over the toes, thinning up the foot
  const toeY = f.oy - 30 * f.k;
  // a thin rime first, then hard ice capping each toe: faceted chunks, a pale fill, a lit upper edge, a blue shade
  for (let i = 0; i < 6; i++) frost(x, r, f.ox + (i - 2.5) * 17 * f.k, toeY + 6 * f.k, 14 * f.k, 9 * f.k, 0.45);
  for (let i = 0; i < 9; i++) {
    const cx = f.ox + (i - 4) * 12.5 * f.k + (r() - 0.5) * 4;
    const cy = f.oy - (16 + r() * 14) * f.k;
    const s = (5 + r() * 4) * f.k;
    const pts: [number, number][] = [];
    const n = 5 + Math.floor(r() * 2);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + r() * 0.5;
      const rr = s * (0.7 + r() * 0.5);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]);
    }
    x.fillStyle = rgba('#e4f8ff', 0.9);
    x.beginPath();
    pts.forEach(([px, py], j) => (j ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.closePath();
    x.fill();
    x.fillStyle = rgba('#5aa0e8', 0.6);
    x.beginPath();
    x.moveTo(cx, cy);
    for (let j = Math.floor(n / 2); j <= n; j++) x.lineTo(pts[j % n][0], pts[j % n][1]);
    x.closePath();
    x.fill();
    x.strokeStyle = rgba('#ffffff', 0.95);
    x.lineWidth = 1;
    x.beginPath();
    for (let j = 0; j <= Math.floor(n / 2); j++) (j ? x.lineTo(pts[j][0], pts[j][1]) : x.moveTo(pts[j][0], pts[j][1]));
    x.stroke();
  }
  const wg = x.createLinearGradient(0, f.oy, 0, f.oy - 120 * f.k);
  wg.addColorStop(0, rgba('#ffffff', 0.3));
  wg.addColorStop(1, rgba('#ffffff', 0));
  x.fillStyle = wg;
  x.fillRect(0, 0, Wc, Hc);
  // (the cold strongest in her toes, fading up her foot: her own colour shows above)
  x.globalCompositeOperation = 'destination-in';
  const mg = x.createLinearGradient(0, f.oy, 0, f.oy - 150 * f.k);
  mg.addColorStop(0, 'rgba(0,0,0,1)');
  mg.addColorStop(0.3, 'rgba(0,0,0,0.8)');
  mg.addColorStop(0.6, 'rgba(0,0,0,0)');
  mg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = mg;
  x.fillRect(0, 0, Wc, Hc);
  // icicles hanging off the toes' tips
  x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 6; i++) {
    const ix = f.ox + (i - 2.5) * 17 * f.k + (r() - 0.5) * 4;
    const len = (18 + r() * 16) * f.k;
    const iw = 4 * f.k;
    x.fillStyle = rgba('#dcf4ff', 1);
    x.beginPath();
    x.moveTo(ix - iw, f.oy - 4);
    x.lineTo(ix + iw, f.oy - 4);
    x.lineTo(ix, f.oy - 4 + len);
    x.closePath();
    x.fill();
    x.fillStyle = rgba('#5a9ee0', 0.85);
    x.beginPath();
    x.moveTo(ix + iw * 0.2, f.oy - 4);
    x.lineTo(ix + iw, f.oy - 4);
    x.lineTo(ix, f.oy - 4 + len);
    x.closePath();
    x.fill();
  }
  return { ...f, canvas: c };
}

/** A pigeon (a rock dove), side-on, perched (wing 0) or with its wings up (1) or down (−1) as it flaps. Painted once
 *  a pose: grey-blue body shaded round, two black wing bars, the neck's green and violet sheen, an orange eye, the
 *  white cere, pink feet. Facing left. */
function pigeon(wing: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(60, 52);
  x.translate(30, 30);
  const body = new Path2D();
  body.ellipse(2, 2, 15, 9.5, -0.15, 0, TAU);
  const bg = x.createLinearGradient(0, -8, 0, 12);
  bg.addColorStop(0, '#dce0ee');
  bg.addColorStop(0.6, '#9aa0b8');
  bg.addColorStop(1, '#4a4a66');
  // the tail
  x.fillStyle = '#6a6a88';
  x.beginPath();
  x.moveTo(12, 0);
  x.lineTo(26, 4);
  x.lineTo(24, 9);
  x.lineTo(11, 7);
  x.closePath();
  x.fill();
  x.fillStyle = '#2a2a3a';
  x.fillRect(22, 4, 3, 5);
  x.fillStyle = bg;
  x.fill(body);
  // the neck and head, the sheen
  x.fillStyle = '#9aa0bc';
  x.beginPath();
  x.ellipse(-10, -6, 7, 8, 0.3, 0, TAU);
  x.fill();
  x.fillStyle = rgba('#5ad8a0', 0.55);
  x.beginPath();
  x.ellipse(-9, -3, 6, 4, 0.3, 0, TAU);
  x.fill();
  x.fillStyle = rgba('#b878d8', 0.45);
  x.beginPath();
  x.ellipse(-7, -1, 5, 3, 0.3, 0, TAU);
  x.fill();
  x.fillStyle = '#a8aecc';
  x.beginPath();
  x.arc(-13, -12, 5.2, 0, TAU);
  x.fill();
  x.fillStyle = '#ff8a2a';
  x.beginPath();
  x.arc(-14.5, -13, 1.6, 0, TAU);
  x.fill();
  x.fillStyle = '#1a1a1a';
  x.beginPath();
  x.arc(-14.7, -13, 0.7, 0, TAU);
  x.fill();
  x.fillStyle = '#f0ecec';
  x.fillRect(-19, -12.5, 2.4, 1.6);
  x.fillStyle = '#3a3038';
  x.beginPath();
  x.moveTo(-17.5, -12);
  x.lineTo(-22, -10.5);
  x.lineTo(-17.5, -10);
  x.closePath();
  x.fill();
  // the wing: folded along its back, or raised or lowered in a beat
  x.save();
  x.translate(-2, -3);
  x.rotate(wing * -1.1);
  const wg = x.createLinearGradient(0, -6, 0, 8);
  wg.addColorStop(0, '#c0c8de');
  wg.addColorStop(1, '#7a7e9a');
  x.fillStyle = wg;
  x.beginPath();
  x.moveTo(-4, 0);
  x.quadraticCurveTo(10, wing ? -16 * Math.sign(wing) : -6, 24, wing ? -4 * Math.sign(wing) : 3);
  x.quadraticCurveTo(10, 8, -4, 4);
  x.closePath();
  x.fill();
  x.fillStyle = '#2a2a3a';
  x.fillRect(4, 1, 9, 1.4);
  x.fillRect(6, 3.6, 9, 1.4);
  x.restore();
  // its feet
  if (!wing) {
    x.strokeStyle = '#e8708a';
    x.lineWidth = 1.4;
    for (const fx of [-1, 4]) {
      x.beginPath();
      x.moveTo(fx, 10);
      x.lineTo(fx, 14);
      x.stroke();
    }
  }
  // an outline in the game's ink, thin
  x.strokeStyle = rgba('#1e1a2e', 0.85);
  x.lineWidth = 1;
  x.stroke(body);
  return c;
}

/** The beats (seconds). A walker's own time τ: 0 is the creep's start; the next walker comes out onto the near roof at
 *  τ = IN0 − LOOP, while the one before is still dashing for the far roof, so the wire is never left empty. */
const T = {
  creep1: 5.0,
  crack: 5.0,
  dash0: 5.4,
  dash1: 6.0,
  hop1: 6.38,
  joy1: 6.65,
  off1: 7.0,
  land: 2.25,
  fly0: 5.75,
};
/** The next walker: out onto the near roof, a nervous wait at its edge, the step out onto the wire, two shuffles. */
const IN0 = 4.9;
const N = { walk: IN0 - LOOP, wait: IN0 + 0.8 - LOOP, step: IN0 + 1.5 - LOOP, creep: IN0 + 2.3 - LOOP };
const X_START = 128;
const X_CREEP = 292;
const X_EDGE = 34;
const X_ON = 84;

/** A load on the wire: a walker at x pressing it down by d. */
type Load = [number, number];

/** The wire's height at x under its loads (the walkers on it). */
function wireY(x: number, loads: Load[]): number {
  const u = (x - A.x) / (B.x - A.x);
  let y = A.y + Math.sin(u * Math.PI) * 4;
  for (const [sx, d] of loads) {
    if (sx <= A.x || sx >= B.x) continue;
    const k = x < sx ? (x - A.x) / (sx - A.x) : (B.x - x) / (B.x - sx);
    // (the dip eases off as she nears an anchor: none at the posts)
    y += d * sat(k) * sat(Math.min(sx - A.x, B.x - sx) / 60);
  }
  return y;
}

interface Pose {
  /** Where she is (x) and how high (y: her sole), on the wire or a roof; her lean, squash, shiver. */
  x: number;
  y: number;
  onWire: boolean;
  tilt: number;
  sx: number;
  sy: number;
  /** The frost on her toes (0…1) and its shatter (0…1, as it cracks off). */
  frost: number;
  shatter: number;
  /** The pole's tilt (radians) and the wire's dip under her. */
  pole: number;
  dip: number;
  /** The dash's speed (for its streaks). */
  dash: number;
}

/** Shuffling steps from a to b across k (0…1): each step eases in and out, still at both ends. */
const shuffle = (a: number, b: number, k: number, steps: number) => {
  const sh = sat(k) * steps;
  const st = Math.floor(sh) + sstep(0.35, 0.9, sh - Math.floor(sh));
  return lerp(a, b, Math.min(steps, st) / steps);
};

/** A walker at its own time τ (null before it comes out or after it's gone), and the wire's other load. */
function poseAt(tau: number, other: Load[] = []): Pose | null {
  if (tau < N.walk || tau > T.off1) return null;
  const t = tau;
  let x: number;
  let onWire = true;
  let hop = 0;
  // (stepping up off the roof onto the wire: the height blended from one to the other)
  let stepK = -1;
  if (t < N.wait) {
    // the next walker coming out onto the near roof
    // (from far enough off that her pole comes in with her)
    x = lerp(-260, X_EDGE, sstep(N.walk, N.wait, t));
    onWire = false;
    hop = Math.abs(Math.sin(sat((t - N.walk) / (N.wait - N.walk)) * Math.PI * 4)) * 5;
  } else if (t < N.step) {
    x = X_EDGE;
    onWire = false;
  } else if (t < N.creep) {
    const k = (t - N.step) / (N.creep - N.step);
    x = lerp(X_EDGE, X_ON, sstep(0, 1, k));
    hop = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 16;
    onWire = k > 0.45;
    stepK = sstep(0.2, 0.8, k);
  } else if (t < 0) x = shuffle(X_ON, X_START, (t - N.creep) / -N.creep, 2);
  else if (t < T.creep1) {
    // the creep: small shuffles, a stop when the pigeons land and she freezes
    const tt = t < T.land ? t : t < T.land + 1.0 ? T.land : t - 1.0;
    x = shuffle(X_START, X_CREEP, tt / (T.creep1 - 1.0), 9);
  } else if (t < T.dash0) x = X_CREEP;
  else if (t < T.dash1) x = lerp(X_CREEP, B.x - 6, sstep(T.dash0, T.dash1, t));
  else if (t < T.hop1) {
    const k = (t - T.dash1) / (T.hop1 - T.dash1);
    x = lerp(B.x - 6, 524, k);
    hop = Math.sin(k * Math.PI) * 30;
    onWire = k < 0.5;
  } else if (t < T.joy1) {
    x = 524;
    onWire = false;
    hop = Math.sin(((t - T.hop1) / (T.joy1 - T.hop1)) * Math.PI) * 14;
  } else {
    // (off far enough that her pole goes with her)
    x = lerp(524, W + 260, sstep(T.joy1, T.off1, t));
    onWire = false;
    hop = Math.abs(Math.sin(sat((t - T.joy1) / (T.off1 - T.joy1)) * Math.PI * 4)) * 6;
  }
  // the frost: creeping up her toes from her first step out, gone in a crack when the cold wears off
  let fr: number;
  if (t < 0) fr = 0.55 * sstep(N.step, 0, t);
  else if (t < T.crack) fr = 0.55 + 0.45 * sstep(0, 2.6, t);
  else fr = 1 - sstep(T.crack, T.crack + 0.25, t);
  const shatter = t > T.crack && t < T.crack + 0.9 ? (t - T.crack) / 0.9 : 0;
  // her shiver: a fast small tremble as the frost grows, a stiff freeze when the pigeons land
  const frozenStiff = t > T.land && t < T.land + 1.0;
  const shiver = fr * (frozenStiff ? 0.4 : 1) * Math.sin(tau * w(31)) * 1.6;
  // the wobble: always a little on the wire, a big one when the pigeons land, shaking herself at the crack
  const land = t > T.land ? Math.exp(-(t - T.land) * 1.6) * Math.sin((t - T.land) * 9) : 0;
  const wob = onWire ? Math.sin(tau * w(1.3)) * 0.05 + Math.sin(tau * w(2.9) + 1) * 0.025 + land * 0.22 : 0;
  // (the nervous look down at the roof's edge before she steps out)
  const peer = t > N.wait && t < N.step ? Math.sin(sat((t - N.wait) / (N.step - N.wait)) * Math.PI) * 0.08 : 0;
  const crackShake = t > T.crack && t < T.dash0 ? Math.sin((t - T.crack) * 50) * 0.06 * (1 - (t - T.crack) / 0.4) : 0;
  const dash = t > T.dash0 && t < T.dash1 ? Math.sin(((t - T.dash0) / (T.dash1 - T.dash0)) * Math.PI) : 0;
  const tilt = wob * 0.6 + crackShake + dash * 0.12 + peer;
  // her weight on the wire
  const dip = onWire ? 15 + land * 24 : 0;
  const yWire = wireY(x, [[x, dip], ...other]);
  const y = (stepK >= 0 ? lerp(ROOF - 8, wireY(x, [[x, 12], ...other]), stepK) : onWire ? yWire : ROOF - 8) - hop;
  const sq = (t > T.hop1 && t < T.hop1 + 0.12 ? Math.sin(((t - T.hop1) / 0.12) * Math.PI) * 0.08 : 0) + (dash ? 0.04 : 0);
  const knock = fr * Math.sin(tau * w(23)) * 0.015;
  return { x: x + shiver, y, onWire, tilt, sx: 1 + sq + knock, sy: 1 - sq - knock, frost: fr, shatter, pole: wob * 1.2 + crackShake * 0.5 + peer * 0.6, dip: onWire ? dip : 0, dash };
}

/** The walkers at t (the one crossing, and the next one coming out after IN0) and the wire's loads under them. */
function walkersAt(t: number): { poses: Pose[]; loads: Load[] } {
  // (each walker's load first, alone, so each can feel the other's)
  const taus = [t, t - LOOP];
  const solo = taus.map((tau) => poseAt(tau));
  const loads: Load[] = solo.filter((p): p is Pose => !!p && p.onWire && p.x > A.x && p.x < B.x).map((p) => [p.x, p.dip]);
  const poses = taus
    .map((tau, i) => {
      const own = solo[i];
      return own ? poseAt(tau, loads.filter(([lx]) => !own.onWire || Math.abs(lx - own.x) > 0.5)) : null;
    })
    .filter((p): p is Pose => !!p);
  return { poses, loads };
}

/** The pigeons: two fly in from the upper right, land on the wire (it dips), bob and coo; when she dashes at them they
 *  burst off up and away. Their place, pose and wing beat at t. */
function pigeonsAt(t: number, loads: Load[]): { x: number; y: number; frame: number; flip: boolean }[] {
  const out: { x: number; y: number; frame: number; flip: boolean }[] = [];
  const spots = [400, 438];
  spots.forEach((px, i) => {
    const arr = T.land - 0.6 + i * 0.18;
    const land = arr + 0.6;
    const go = T.fly0 + i * 0.07;
    if (t < arr || t > go + 1.1) return;
    const flapF = Math.sin(t * w(26)) > 0 ? 1 : 2;
    if (t < land) {
      const k = (t - arr) / 0.6;
      const x = lerp(px + 160, px, sstep(0, 1, k));
      const y = lerp(wireY(px, loads) - 110, wireY(px, loads) - 15, k * (2 - k));
      out.push({ x, y, frame: flapF, flip: false });
    } else if (t < go) {
      const bob = Math.abs(Math.sin((t - land) * (3 + i))) * 2 * (Math.sin((t - land) * 0.9 + i) > 0.6 ? 1 : 0);
      out.push({ x: px, y: wireY(px, loads) - 15 - bob, frame: 0, flip: false });
    } else {
      const k = (t - go) / 1.1;
      out.push({ x: px + k * 220 + i * 20, y: wireY(px, loads) - 15 - k * 200 - Math.sin(k * 3) * 10, frame: flapF, flip: true });
    }
  });
  return out;
}

/** The wire: from anchor to anchor, pressed down under her and a little under the pigeons, a glint of the sun on it. */
function wire(ctx: Ctx, loads: Load[]): void {
  ctx.strokeStyle = '#1e1a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = A.x; x <= B.x; x += 6) ctx.lineTo(x, wireY(x, loads));
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd8b8', 0.6);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let x = A.x + 4; x <= B.x - 4; x += 6) ctx.lineTo(x, wireY(x, loads) - 0.8);
  ctx.stroke();
}

/** The balancing pole in her toes: long and thin, its weighted ends drooping, tipping with her wobble. */
function pole(ctx: Ctx, x: number, y: number, a: number, frost: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const L = 176;
  ctx.strokeStyle = '#4a2a1a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-L, 10);
  ctx.quadraticCurveTo(0, -6, L, 10);
  ctx.stroke();
  ctx.strokeStyle = '#b8804e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-L + 2, 8.6);
  ctx.quadraticCurveTo(0, -7.6, L - 2, 8.6);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0d8', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-L + 4, 7.4);
  ctx.quadraticCurveTo(0, -8.8, L - 4, 7.4);
  ctx.stroke();
  // the end weights, red and white banded
  for (const sd of [-1, 1]) {
    ctx.fillStyle = '#d8402a';
    ctx.beginPath();
    ctx.ellipse(sd * L, 11, 8, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f4ece0';
    ctx.fillRect(sd * L - 8, 9.5, 16, 2.6);
  }
  // frost on the pole too, where her toes hold it
  if (frost > 0.05) {
    ctx.fillStyle = rgba('#e8f6ff', 0.7 * frost);
    ctx.fillRect(-28, -2, 56, 3);
  }
  ctx.restore();
}

/** The frost cracking off her: shards flung out and falling away into the canyon, a puff of rime. */
function shards(ctx: Ctx, x: number, y: number, k: number): void {
  if (k <= 0 || k >= 1) return;
  const r = rng(9);
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const a = -Math.PI * (0.1 + r() * 0.8);
    const v = 60 + r() * 120;
    const px = x + Math.cos(a) * v * k * (r() < 0.5 ? -1 : 1);
    const py = y - 20 + Math.sin(a) * v * k * 0.6 + 260 * k * k;
    const s = 2.5 + r() * 4.5;
    ctx.fillStyle = rgba(r() < 0.5 ? '#ffffff' : '#bfe4ff', 0.95 * (1 - k));
    ctx.beginPath();
    ctx.moveTo(px, py - s);
    ctx.lineTo(px + s * 0.6, py);
    ctx.lineTo(px, py + s);
    ctx.lineTo(px - s * 0.6, py);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = rgba('#e8f4ff', 0.45 * (1 - k));
  ctx.beginPath();
  ctx.ellipse(x, y - 24, 40 + k * 50, 18 + k * 20, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The cars on the avenue far below: headlights coming, tail lights going, steady speeds (whole trips a loop). */
function cars(ctx: Ctx, t: number): void {
  for (let i = 0; i < 10; i++) {
    const toward = i % 2 === 0;
    const ph = (t / LOOP + i * 0.137) % 1;
    const u = toward ? 1 - ph : ph;
    const Z = 320 + u * u * 4200;
    const X = toward ? -28 : 28;
    const [x, y] = proj(X, 3, Z);
    if (y > H + 4) continue;
    const s = Math.max(0.6, 900 / Z);
    ctx.fillStyle = toward ? '#fff4d8' : '#ff4a3a';
    ctx.globalAlpha = Math.min(1, 300 / Z + 0.3);
    ctx.fillRect(x - s, y - s * 0.4, s * 2, s * 0.8);
  }
  ctx.globalAlpha = 1;
}

function scene(ctx: Ctx, t: number): void {
  const P = partsAt();
  const { poses, loads } = walkersAt(t);
  wire(ctx, loads);
  // the pigeons on the wire (behind her: she's nearer)
  for (const g of pigeonsAt(t, loads)) {
    const img = P.pigeons[g.frame];
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(g.flip ? -1.5 : 1.5, 1.5);
    ctx.drawImage(img, -30, -30);
    ctx.restore();
  }
  for (const p of poses) walker(ctx, P, p, t);
}

/** One walker: her shadow, the dash's streaks, the pole, her foot and its frost, the shiver marks, the shards. */
function walker(ctx: Ctx, P: Parts, p: Pose, t: number): void {
  const onWire = p.onWire && p.x > A.x && p.x < B.x;
  // her shadow on the roof when she's on one
  if (!onWire && p.x > -60 && p.x < W + 60) groundShadow(ctx, p.x + 8, ROOF - 7, TW * 0.4, 4, 0.5, '#1a1428');
  // the dash's streaks behind her
  if (p.dash > 0.05) {
    ctx.strokeStyle = rgba('#ffffff', 0.55 * p.dash);
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = p.y - 20 - i * 18;
      ctx.beginPath();
      ctx.moveTo(p.x - TW * 0.5 - 10, y);
      ctx.lineTo(p.x - TW * 0.5 - 10 - 60 * p.dash, y);
      ctx.stroke();
    }
  }
  // the balancing pole across behind her (she carries it on her instep)
  pole(ctx, p.x + Math.sin(p.tilt) * 40, p.y - 66, p.pole, p.frost);
  const st = { tilt: p.tilt, lift: 0, sx: p.sx, sy: p.sy };
  if (onWire) {
    ctx.fillStyle = rgba('#140e22', 0.7);
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 2, TW * 0.4, 4, 0, 0, TAU);
    ctx.fill();
  }
  drawLitFoot(ctx, P.patty, st, p.x, p.y, TW);
  if (p.frost > 0.01) {
    ctx.save();
    ctx.globalAlpha = p.frost;
    drawLitFoot(ctx, P.icy, st, p.x, p.y, TW);
    ctx.restore();
  }
  // shiver marks either side of her while she's frosted (a cartoon tremble)
  if (p.frost > 0.3 && p.onWire) {
    ctx.strokeStyle = rgba('#e8f4ff', 0.8 * (p.frost - 0.3) / 0.7);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const j = Math.sin(t * w(17)) * 2;
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = p.y - 70 + i * 16;
        const x = p.x + sd * (TW * 0.5 + 8 + i * 2) + j * sd;
        ctx.beginPath();
        ctx.moveTo(x, y - 5);
        ctx.quadraticCurveTo(x + sd * 4, y, x, y + 5);
        ctx.stroke();
      }
    }
  }
  shards(ctx, p.x, p.y, p.shatter);
}

/** The aircraft lights on the far towers, blinking (each on its own beat, whole blinks a loop). */
function blinks(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  LIGHTS.forEach(([x, y], i) => {
    const on = Math.sin(t * w(1.2 + (i % 3) * 0.4) + i * 1.7) > 0.6 ? 1 : 0;
    if (on) glowFast(ctx, x, y, 3.5, '#ff4a3a', 0.7);
  });
  ctx.restore();
}

/** The still: the pigeons just landed, the wire swaying, her frozen stiff and frosted, the pole tipped. */
const STILL_T = 2.6;

export const COLDFEET_CARD: CardSceneSpec = {
  id: 'coldfeet',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 250, y: 190, r: 104 },
  // (the list row: the wire across, Patty on it and the pigeons)
  row: { x: 70, y: 100, w: 420, h: 190 },
  budget: 4.5 * 1048576,
  layers: [
    { id: 'sky', depth: 0.95, box: { x: 0, y: 0, w: W, h: HZ + 30 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'far', depth: 0.95, box: { x: 0, y: 60, w: W, h: HZ + 80 }, draw: (ctx) => farCity(ctx) },
    { id: 'near', depth: 0.75, box: { x: 0, y: HZ, w: W, h: H - HZ }, draw: (ctx) => nearCity(ctx) },
    { id: 'towers', depth: 0.4, box: { x: 0, y: A.y - 12, w: W, h: H - A.y + 12 }, draw: (ctx, r) => towers(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.4, motion: 'sprite', box: { x: 0, y: 0, w: W, h: 460 }, draw: (ctx) => {
      blinks(ctx, STILL_T);
      cars(ctx, STILL_T);
      scene(ctx, STILL_T);
    } },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffe0e8', 0.04, { warm: '#ffc090', cool: '#5a5aa8', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.38, '#14102a', 0.5),
};

registerCardScene(COLDFEET_CARD, (k) => {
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
      ctx.save();
      ctx.translate(...k.shift(0.95));
      blinks(ctx, t);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.75));
      cars(ctx, t);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.4));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
