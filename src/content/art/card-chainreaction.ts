// Chain Reaction's card (Epic: a window, always moving): the popcorn pot (the Epic gate, CR2). Looking down into a giant
// steel pot on the stove: its far wall curving round (brushed steel, the heat's straw-to-blue tint round the oil line),
// its rolled rim across the near corners with the burner's blue flames licking up round it, the lid propped ajar on
// the far rim. In the hot oil (amber, a sheen of the kitchen light across it, the burner's ring glowing up through it)
// six feet sit in a ring like kernels. One sizzles, jiggles, glows, and POPS: a white burst of popcorn round it, it's
// flung up and drops back with a splash, popped kernels fly out of the pot, and a spark races round the ring to the
// next one, which pops, and the next, clockwise all the way round; the last one rattles the lid. Then the oil settles,
// bubbling, until it starts again.
//
// Far to near: the pot (its wall, the oil, the burner's ring under it, the rim, the stove and its flames: painted
// pixel by pixel once), the lid. Live: the flames, the oil's shimmer and bubbles, the feet (sizzling, popping, flung,
// splashing down), the bursts and the spark between them, the popped kernels flying, the steam at the lid.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('chainreaction');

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
const INK = '#140c08';

/** The pot's rim (an ellipse, mostly out of the frame: its near curve across the bottom), the oil's surface in it. */
const RIM = { x: 280, y: 120, rx: 340, ry: 176 };
const OIL = { x: 280, y: 176, rx: 290, ry: 118 };
/** The ring the kernels sit on. */
const RING = { x: 280, y: 188, rx: 204, ry: 82 };
/** The feet, clockwise from the far one (its angle round the ring, its width). */
const FEET = ['sneaker', 'patty', 'tony', 'clara', 'flipflop', 'bob'].map((id, i) => {
  const a = -Math.PI / 2 + 0.27 + (i * TAU) / 6;
  const x = RING.x + Math.cos(a) * RING.rx;
  const y = RING.y + Math.sin(a) * RING.ry;
  return { id, a, x, y, w: Math.round(76 + ((y - (RING.y - RING.ry)) / (RING.ry * 2)) * 26) };
});
/** The pops: the first, the gap between, how long a foot's flight lasts. */
const POP0 = 0.7;
const GAP = 0.5;
const FLIGHT = 0.9;
const popT = (i: number) => POP0 + i * GAP;
/** The still: the fourth one popping, the third coming down, the spark racing on. */
const STILL_T = popT(3) + 0.08;

// ——— the pot ———

/** The pot, the oil and the stove as one shader, a pixel at a time: the oil (amber, deeper in the middle, the burner's
 *  ring glowing up through it, the meniscus bright round its edge, the kitchen light lying across it), the wall (brushed
 *  steel streaking round the curve, lit from the upper left, its heat tint banded up from the oil line), the rim, and
 *  outside it the stove's black enamel. */
function potPx(x: number, y: number): [number, number, number] {
  const ox = (x - OIL.x) / OIL.rx;
  const oy = (y - OIL.y) / OIL.ry;
  const eo = Math.sqrt(ox * ox + oy * oy);
  const rxn = (x - RIM.x) / RIM.rx;
  const ryn = (y - RIM.y) / RIM.ry;
  const er = Math.sqrt(rxn * rxn + ryn * ryn);
  if (eo < 1) {
    // the oil
    // (deep amber, darker out towards the wall where it's in the wall's shadow and deeper over the curve)
    const deep = sstep(0.55, 0.95, eo);
    let c: [number, number, number] = [lerp(196, 120, deep), lerp(118, 58, deep), lerp(26, 12, deep)];
    // the burner's ring under it, glowing up through, and its heart
    const ring = Math.exp(-(((eo - 0.5) / 0.1) ** 2)) * 0.9 + Math.exp(-((eo / 0.2) ** 2)) * 0.3;
    c = [lerp(c[0], 255, ring * 0.6), lerp(c[1], 150, ring * 0.45), lerp(c[2], 40, ring * 0.25)];
    // the near oil catching the burner's blue at the rim
    const blue = sstep(0.75, 1, eo) * sstep(OIL.y + 20, OIL.y + OIL.ry, y) * 0.25;
    c = [lerp(c[0], 90, blue), lerp(c[1], 110, blue), lerp(c[2], 200, blue)];
    // the meniscus: a bright rim where it meets the wall
    const men = sstep(0.93, 0.995, eo);
    c = [lerp(c[0], 255, men * 0.6), lerp(c[1], 226, men * 0.6), lerp(c[2], 150, men * 0.6)];
    // the kitchen's light across it: a soft window's reflection upper left
    const sx = (x - 170) / 110;
    const sy = (y - 120) / 34;
    const sheen = Math.exp(-(sx * sx + sy * sy)) * 0.55;
    c = [lerp(c[0], 255, sheen), lerp(c[1], 244, sheen), lerp(c[2], 210, sheen)];
    return c;
  }
  if (er < 1) {
    // the wall: from the oil line up to the rim, curving round
    const ang = Math.atan2(y - OIL.y, (x - OIL.x) * 0.6);
    const up = sat((eo - 1) / Math.max(0.05, 1 / Math.max(0.3, er) - 1 + 0.25));
    // brushed streaks round the curve, lit from the upper left
    const br = Math.sin(ang * 90 + Math.sin(ang * 13) * 4) * 0.5 + 0.5;
    const lit = 0.55 + 0.45 * Math.cos(ang + 2.3);
    let c: [number, number, number] = [lerp(70, 196, lit) + br * 10, lerp(72, 200, lit) + br * 10, lerp(80, 210, lit) + br * 12];
    // the heat tint: straw, bronze, purple, blue, banded up from the oil line
    const h = up * 4;
    const tint: [number, number, number][] = [
      [230, 190, 110],
      [200, 130, 70],
      [130, 80, 150],
      [80, 120, 200],
      [c[0], c[1], c[2]],
    ];
    const k = Math.min(3.999, h);
    const i = Math.floor(k);
    const f = k - i;
    const tc: [number, number, number] = [lerp(tint[i][0], tint[i + 1][0], f), lerp(tint[i][1], tint[i + 1][1], f), lerp(tint[i][2], tint[i + 1][2], f)];
    const ta = 0.5 * (1 - sstep(0.7, 1, up));
    c = [lerp(c[0], tc[0], ta), lerp(c[1], tc[1], ta), lerp(c[2], tc[2], ta)];
    // a darker band just above the oil (its shadow on the wall), and the steam's haze
    const sh = (1 - sstep(0, 0.12, up)) * 0.3;
    c = [c[0] * (1 - sh), c[1] * (1 - sh), c[2] * (1 - sh)];
    return c;
  }
  // the stove's black enamel, the burner's light round the pot's foot
  const glow = Math.exp(-(((er - 1) / 0.08) ** 2)) * 0.9;
  return [16 + glow * 30, 16 + glow * 50, 22 + glow * 120];
}

function potCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, H);
  const img = x.createImageData(W, H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const [r, g, b] = potPx(i + 0.5, j + 0.5);
      const p = (j * W + i) * 4;
      img.data[p] = r;
      img.data[p + 1] = g;
      img.data[p + 2] = b;
      img.data[p + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  return c;
}

/** The rolled rim: a thick steel lip along the rim's ellipse, a highlight along its top, its shadow inside. */
function rim(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(RIM.x, RIM.y, RIM.rx, RIM.ry, 0, 0, TAU);
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#5a5e6a';
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#a8aeba';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(RIM.x, RIM.y - 3, RIM.rx, RIM.ry, 0, 0, TAU);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(RIM.x, RIM.y, RIM.rx, RIM.ry, 0, 0, TAU);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

/** The lid, propped ajar on the far rim: a big steel disc tilted up towards us (its underside, beaded with condensation),
 *  its knob, a dark gap under it where the steam gets out. */
function lid(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.rotate(-0.04);
  // the gap's shadow
  ctx.fillStyle = rgba('#0a0606', 0.5);
  ctx.beginPath();
  ctx.ellipse(0, 24, 220, 22, 0, 0, Math.PI);
  ctx.fill();
  const body = (p: Ctx) => p.ellipse(0, 0, 226, 38, 0, 0, TAU);
  solid(ctx, body, { x: -226, y: -38, w: 452, h: 76 }, 'chrome', '#b8c0cc', { line: 1.6, ink: INK });
  // its underside's beads
  ctx.save();
  ctx.beginPath();
  body(ctx);
  ctx.clip();
  ctx.fillStyle = rgba('#ffffff', 0.5);
  for (let i = 0; i < 60; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    const bx = Math.cos(a) * d * 210;
    const by = Math.sin(a) * d * 30 + 4;
    ctx.beginPath();
    ctx.arc(bx, by, 0.8 + r() * 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the oil's glow warming its underside, its rolled rim catching the light
  ctx.save();
  ctx.beginPath();
  body(ctx);
  ctx.clip();
  const warm = ctx.createLinearGradient(0, -10, 0, 38);
  warm.addColorStop(0, rgba('#ff9a3a', 0));
  warm.addColorStop(1, rgba('#ff9a3a', 0.45));
  ctx.fillStyle = warm;
  ctx.fillRect(-226, -38, 452, 76);
  ctx.restore();
  ctx.strokeStyle = rgba('#ffffff', 0.75);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -1, 222, 35, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb060', 0.6);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 2, 224, 36, 0, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // the knob's bolt seen from under: a dark boss in the middle
  ctx.fillStyle = '#2a2c34';
  ctx.beginPath();
  ctx.ellipse(0, 6, 20, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.4);
  ctx.fillRect(-12, 3, 10, 1.4);
  ctx.restore();
}

function world(ctx: Ctx): void {
  ctx.drawImage(potCanvas(), 0, 0);
  rim(ctx);
}

// ——— the parts ———

const HOT: FootLight = {
  key: { from: [-0.6, -0.7], lit: '#fff0d8', shade: '#6a4a40' },
  wash: '#fff0e0',
  bounce: { col: '#ffa040', a: 0.22 },
  rims: [
    { from: [0.4, 0.9], col: '#ffb050', a: 0.9, w: 3 },
    { from: [-0.7, -0.6], col: '#fff6e0', a: 0.8, w: 2.4 },
  ],
};

/** The legs: round columns, the kitchen light on their left, the oil's glow along their right. */
const LEG = { key: -1 as const, lit: '#fff0d8', litA: 0.25, shade: '#5a3a3a', shadeA: 0.45, rim: { col: '#ffb050', a: 0.6 }, dark: { col: '#3a2010', a: 0.25 }, calf: 0.14, res: 0.25 };
interface Kernel {
  rest: LitFoot;
  /** Its leg running on up out of the picture (a foot standing in the oil, not a vase sitting in it). */
  col: HTMLCanvasElement;
}
interface Parts {
  feet: Kernel[];
  /** The popcorn bursts (a few lumpy white clouds) and a popped kernel's look (a few). */
  bursts: HTMLCanvasElement[];
  corn: HTMLCanvasElement[];
}

/** A burst of popcorn: lumpy cream-white puffs heaped into a cloud, shaded under, a butter-yellow tinge, white tops. */
function burstCanvas(r: R): HTMLCanvasElement {
  const S = 120;
  const [c, x] = makeCanvas(S, S);
  const lumps: [number, number, number][] = [];
  for (let i = 0; i < 22; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * 34;
    lumps.push([S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.85, 9 + r() * 10]);
  }
  // its outline (each lump a little bigger, in ink), its shade, its body, the lit tops
  const pass = (grow: number, dx: number, dy: number, fill: (l: [number, number, number]) => string | CanvasGradient) => {
    for (const l of lumps) {
      x.fillStyle = fill(l);
      x.beginPath();
      x.arc(l[0] + dx, l[1] + dy, l[2] + grow, 0, TAU);
      x.fill();
    }
  };
  pass(1.6, 0, 0, () => rgba('#6a4a2a', 0.85));
  pass(0, 0, 0, () => '#e0c088');
  pass(-1.5, -1.5, -2, (l) => {
    const g = x.createRadialGradient(l[0] - l[2] * 0.4, l[1] - l[2] * 0.5, 1, l[0] - 1.5, l[1] - 2, l[2]);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#fff6e2');
    g.addColorStop(1, '#f0dcb0');
    return g;
  });
  return c;
}

/** A popped kernel: a knobbly white cloud on a little golden husk. */
function cornCanvas(r: R): HTMLCanvasElement {
  const S = 28;
  const [c, x] = makeCanvas(S, S);
  x.fillStyle = '#c88a2a';
  x.beginPath();
  x.ellipse(S / 2 + 2, S / 2 + 5, 4, 3, 0.4, 0, TAU);
  x.fill();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + r();
    const px = S / 2 + Math.cos(a) * 5;
    const py = S / 2 + Math.sin(a) * 4 - 1;
    const rr = 4 + r() * 2.5;
    const g = x.createRadialGradient(px - 1.5, py - 1.5, 0.5, px, py, rr);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.7, '#fff0d0');
    g.addColorStop(1, '#d8b478');
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, rr, 0, TAU);
    x.fill();
  }
  x.strokeStyle = rgba(INK, 0.5);
  x.lineWidth = 0.8;
  x.stroke();
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Kernel[] = [];
  for (const [i, f] of FEET.entries()) {
    // (one stance: toes splayed, as if braced for it)
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: -0.5, wiggle: [0.4, -0.2, 0.3, -0.2, 0.35 + 0.03 * i] }), f.w, { leg: 60, light: HOT }));
    yield;
    feet.push({ rest, col: shapedLeg(rest, f.y + 40, LEG) });
  }
  let s = 7;
  const r: R = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const bursts = [burstCanvas(r), burstCanvas(r)];
  yield;
  const corn = [cornCanvas(r), cornCanvas(r), cornCanvas(r), cornCanvas(r)];
  return (partsC.v = { feet, bursts, corn });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** Where a foot is in its pop (seconds since it popped, -… before), wrapped round the loop (so the first one's sizzle
 *  starts before the loop does). */
const kOf = (i: number, t: number) => ((((t - popT(i) + LOOP / 2) % LOOP) + LOOP) % LOOP) - LOOP / 2;
/** How hot a foot is: building up to its pop, gone after. */
const heatAt = (i: number, t: number) => {
  const k = kOf(i, t);
  return k < 0 ? sstep(-0.9, 0, k) : 1 - sstep(0, 0.3, k);
};
/** The lid's rattle: a knock at every pop, a big one at the last. */
function rattleAt(t: number): number {
  let s = 0;
  for (let i = 0; i < 6; i++) {
    const k = kOf(i, t);
    if (k >= 0 && k < 0.5) s += Math.exp(-k * 9) * Math.abs(Math.sin(k * 40)) * (i === 5 ? 1.6 : 0.35);
  }
  return s;
}

// ——— live layers ———

/** The burner's blue flames licking up round the pot's foot, outside the rim (the near corners). */
function flames(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    const a = Math.PI * (0.06 + u * 0.88);
    const x = RIM.x + Math.cos(a) * (RIM.rx + 6);
    const y = RIM.y + Math.sin(a) * (RIM.ry + 6);
    if (y > H + 6 || x < -6 || x > W + 6) continue;
    const f = 0.7 + Math.sin(t * w(TAU * (3 + (i % 4))) + i * 1.7) * 0.3;
    const len = (16 + hash(i) * 12) * f;
    const nx = Math.cos(a);
    const g = ctx.createLinearGradient(x, y, x + nx * 2, y - len);
    g.addColorStop(0, rgba('#6a9aff', 1));
    g.addColorStop(0.6, rgba('#8ab0ff', 0.35));
    g.addColorStop(1, rgba('#c8d8ff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 3, y);
    ctx.quadraticCurveTo(x - 2 + nx * 2, y - len * 0.6, x + nx * 2, y - len);
    ctx.quadraticCurveTo(x + 2 + nx * 2, y - len * 0.6, x + 3, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The oil: its shimmer (the burner's ring breathing), bubbles rising and popping, each its own beat. */
function oil(ctx: Ctx, t: number): void {
  // (the boil rolls up while the ring's quiet, before it all starts again)
  const boil = sstep(4.3, 5.6, t) + (1 - sstep(0.1, 1.2, t));
  for (let i = 0; i < 12; i++) {
    const ph = (t * cyc(1.1 + hash(i + 60) * 0.6) + hash(i + 61)) % 1;
    const a = hash(i + 62) * TAU;
    const d = 0.25 + hash(i + 63) * 0.5;
    const x = OIL.x + Math.cos(a) * d * OIL.rx;
    const y = OIL.y + Math.sin(a) * d * OIL.ry;
    const rr = 4 + hash(i + 64) * 5;
    const al = boil * Math.sin(ph * Math.PI);
    if (al < 0.02) continue;
    // a big bubble domed up, its highlight, then gone in a ring
    ctx.fillStyle = rgba('#ffd890', 0.35 * al);
    ctx.beginPath();
    ctx.ellipse(x, y, rr * (0.5 + ph), rr * 0.55 * (0.5 + ph), 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#fff4d0', 0.7 * al);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.8 * al);
    ctx.fillRect(x - rr * 0.3, y - rr * 0.25, 1.5, 1.2);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(OIL.x, OIL.y);
  ctx.scale(1, OIL.ry / OIL.rx);
  glowFast(ctx, 0, 0, OIL.rx * 0.62, '#ff8a2a', 0.08 + Math.sin(t * w(TAU * 0.5)) * 0.03);
  ctx.restore();
  // the kitchen light's sheen sliding over the oil as it swells and sways
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(180 + Math.sin(t * w(TAU / 6)) * 34, 128 + Math.sin(t * w(TAU / 3)) * 5);
  ctx.scale(2.6, 0.5);
  glowFast(ctx, 0, 0, 40, '#fff0c8', 0.22);
  ctx.restore();
  for (let i = 0; i < 26; i++) {
    const ph = (t * cyc(0.6 + hash(i) * 0.7) + hash(i + 3)) % 1;
    const a = hash(i + 5) * TAU;
    const d = Math.sqrt(hash(i + 7)) * 0.85;
    const x = OIL.x + Math.cos(a) * d * OIL.rx;
    const y = OIL.y + Math.sin(a) * d * OIL.ry;
    const rr = (1.5 + hash(i + 9) * 2.5) * (0.6 + 0.4 * (y / H));
    if (ph < 0.8) {
      const a2 = Math.sin((ph / 0.8) * Math.PI) * 0.7;
      ctx.strokeStyle = rgba('#fff0c0', a2);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(x, y, rr, rr * 0.55, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', a2 * 0.8);
      ctx.fillRect(x - rr * 0.4, y - rr * 0.35, 1, 1);
    } else {
      const k = (ph - 0.8) / 0.2;
      ctx.strokeStyle = rgba('#fff0c0', 0.5 * (1 - k));
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(x, y, rr * (1 + k * 2.5), rr * 0.55 * (1 + k * 2.5), 0, 0, TAU);
      ctx.stroke();
    }
  }
}

/** A foot now: sizzling (a jiggle building, a glow), popped (flung up, spinning a little, its toes splayed), dropping
 *  back with a splash, then sitting in the oil. */
function footAt(i: number, t: number): { lift: number; tilt: number; sx: number; sy: number; popped: boolean; splash: number } {
  const k = kOf(i, t);
  const h = heatAt(i, t);
  const jig = k < 0 ? Math.sin(t * w(TAU * 9) + i) * 0.06 * h + Math.sin(t * w(TAU * 23)) * 0.05 * sstep(-0.22, 0, k) : 0;
  // the swell just before it goes
  const swell = k < 0 ? sstep(-0.22, -0.02, k) : 0;
  const idle = Math.sin(t * w(TAU * 0.5) + i * 1.1) * 0.025;
  if (k >= 0 && k < FLIGHT) {
    const u = k / FLIGHT;
    // (the far ones less, so they don't fly up out of the picture)
    const far = sat((FEET[i].y - (RING.y - RING.ry)) / (RING.ry * 2));
    const lift = Math.sin(u * Math.PI) * lerp(70, 120, far) * (1 - u * 0.1);
    const pre = sstep(0, 0.06, k);
    return { lift, tilt: Math.sin(u * TAU) * 0.18 * (i % 2 ? 1 : -1), sx: 1 - pre * 0.08 + (1 - pre) * 0.1, sy: 1 + pre * 0.12 - (1 - pre) * 0.15, popped: true, splash: 0 };
  }
  const land = k - FLIGHT;
  const squash = land >= 0 && land < 0.4 ? Math.exp(-land * 10) * Math.sin(land * 30) * 0.12 : 0;
  return { lift: 0, tilt: idle + jig, sx: 1 + squash * 0.6 - h * 0.03 + swell * 0.1, sy: 1 - squash - h * 0.06 * Math.abs(Math.sin(t * w(TAU * 9))) + swell * 0.14 + Math.sin(t * w(TAU) + i * 1.7) * 0.02, popped: false, splash: land >= 0 && land < 0.6 ? land / 0.6 : -1 };
}

/** The feet, far to near: each with its waterline in the oil (sunk a little, a ring round it, its glow when hot), its
 *  splash when it lands. */
function feet(ctx: Ctx, P: Parts, t: number, front: boolean): void {
  for (const [i, f] of FEET.entries()) {
    if ((f.y > RING.y) !== front) continue;
    const s = footAt(i, t);
    const K = P.feet[i];
    const lf = K.rest;
    const h = heatAt(i, t);
    const sink = 3;
    // its glow in the oil, hot before it pops
    if (h > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(f.x, f.y);
      ctx.scale(1, 0.45);
      glowFast(ctx, 0, 0, f.w * 1.3, '#ff7020', 0.75 * h);
      ctx.restore();
      // the fizz round it: little bubbles boiling up all round its toes
      ctx.strokeStyle = rgba('#fff4c8', 0.8 * h);
      ctx.lineWidth = 0.9;
      for (let j = 0; j < 12; j++) {
        const ph = (t * cyc(3 + (j % 3)) + hash(j + i * 13)) % 1;
        const a = (j / 12) * TAU + i;
        const rr = f.w * (0.45 + ph * 0.18);
        const bx = f.x + Math.cos(a) * rr;
        const by = f.y - 3 + Math.sin(a) * rr * 0.22 - ph * 6;
        ctx.beginPath();
        ctx.arc(bx, by, 1.2 + (1 - ph) * 1.6, 0, TAU);
        ctx.stroke();
      }
    }
    // its shadow in the oil, shrinking as it flies
    ctx.fillStyle = rgba('#3a1804', 0.5 * (1 - Math.min(1, s.lift / 100)));
    ctx.beginPath();
    ctx.ellipse(f.x + 6, f.y + 2, f.w * 0.5 * (1 - s.lift / 300), f.w * 0.14, 0, 0, TAU);
    ctx.fill();
    // the foot: below the oil line hidden while it sits
    ctx.save();
    if (s.lift < sink) {
      ctx.beginPath();
      ctx.rect(f.x - f.w * 2, 0, f.w * 4, f.y - sink + s.lift);
      ctx.clip();
    }
    const st = { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: s.lift * (220 / f.w) };
    drawLegColumn(ctx, lf, K.col, st, f.x, f.y, f.w, f.y + 40);
    drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
    if (h > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 * h;
      drawLitFoot(ctx, lf, { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: s.lift * (220 / f.w) }, f.x, f.y, f.w);
    }
    ctx.restore();
    // the oil round it: a bright ring at its waterline, ripples
    if (s.lift < sink) {
      ctx.strokeStyle = rgba('#fff0b0', 0.22);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - sink, f.w * 0.5, f.w * 0.1, 0, 0, TAU);
      ctx.stroke();
    }
    // the splash as it lands: a crown of oil drops and a spreading ring
    if (s.splash >= 0) {
      const u = s.splash;
      ctx.strokeStyle = rgba('#fff0b0', 0.35 * (1 - u));
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - sink, f.w * (0.45 + u * 0.7), f.w * (0.1 + u * 0.16), 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = rgba('#ffd060', 0.9 * (1 - u));
      for (let j = 0; j < 9; j++) {
        const a = Math.PI + (j / 8) * Math.PI;
        const d = f.w * (0.35 + u * 0.6);
        const dy = Math.sin(u * Math.PI) * 22 * (0.6 + hash(j + i * 9) * 0.6);
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * d, f.y - sink + Math.sin(a) * d * 0.25 - dy, 1.6 * (1 - u * 0.5), 0, TAU);
        ctx.fill();
      }
    }
  }
}

/** The bursts: the white popcorn cloud round each one as it pops (swelling fast, then lifting and thinning), its flash,
 *  and the popped kernels flung out of the pot. */
function bursts(ctx: Ctx, P: Parts, t: number): void {
  for (const [i, f] of FEET.entries()) {
    const k = kOf(i, t);
    if (k < 0 || k > 1.4) continue;
    const cx = f.x;
    const cy = f.y - f.w * 0.55;
    // the flash
    if (k < 0.2) {
      const a = 1 - k / 0.2;
      glowFast(ctx, cx, cy, f.w * 2.2, '#fff4d0', 0.7 * a);
      glowFast(ctx, cx, cy, f.w * 0.9, '#ffffff', a);
    }
    // the cloud: swelling, then rising and going
    if (k < 0.9) {
      const sw = sstep(0, 0.12, k);
      const go = sstep(0.4, 0.62, k);
      const sz = f.w * (0.4 + sw * 0.75 + go * 0.25);
      ctx.globalAlpha = Math.min(1, sw * 2) * (1 - go);
      const img = P.bursts[i % P.bursts.length];
      ctx.drawImage(img, cx - sz, cy - sz - go * 30, sz * 2, sz * 2);
      ctx.globalAlpha = 1;
    }
    // the kernels flung out: up and away, tumbling, over the rim and gone
    for (let j = 0; j < 4 && k >= 0.06; j++) {
      const u = k / 1.4;
      const ang = -Math.PI / 2 + (hash(i * 7 + j) - 0.5) * 2.4 + Math.cos(f.a) * 0.5;
      const sp = 150 + hash(i * 7 + j + 50) * 140;
      const x = cx + Math.cos(ang) * sp * u * 1.3;
      const y = cy + Math.sin(ang) * sp * u + u * u * 260 - 10;
      const sz = 14 + hash(i * 7 + j + 90) * 8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(k * (4 + j) * (j % 2 ? 1 : -1));
      ctx.globalAlpha = Math.min(1, (k - 0.06) * 12) * (1 - sstep(0.85, 1, u));
      ctx.drawImage(P.corn[(i + j) % P.corn.length], -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
  }
}

/** A stray kernel in the quiet after: a little pop out in the oil, a kernel flung out of the pot. */
const STRAYS = [
  { t: 4.5, x: 250, y: 178, life: 1.0 },
  { t: 5.15, x: 340, y: 204, life: 0.78 },
];
function stray(ctx: Ctx, P: Parts, t: number): void {
  for (const [n, S] of STRAYS.entries()) {
    const k = t - S.t;
    if (k < 0 || k > S.life) continue;
    if (k < 0.15) glowFast(ctx, S.x, S.y - 10, 50, '#fff4d0', 0.7 * (1 - k / 0.15));
    if (k < 0.5) {
      const sw = sstep(0, 0.1, k);
      const go = sstep(0.25, 0.5, k);
      const sz = 26 * (0.4 + sw * 0.6 + go * 0.2);
      ctx.globalAlpha = Math.min(1, sw * 2) * (1 - go);
      ctx.drawImage(P.bursts[n % 2], S.x - sz, S.y - 12 - sz - go * 16, sz * 2, sz * 2);
      ctx.globalAlpha = 1;
    }
    for (let j = 0; j < 2; j++) {
      const u = k / S.life;
      const x = S.x + (j ? 1 : -1) * (120 + n * 40) * u;
      const y = S.y - 14 - 200 * u + 230 * u * u;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(k * (5 + j * 2));
      ctx.globalAlpha = Math.min(1, k * 10) * (1 - sstep(0.75, 1, u));
      ctx.drawImage(P.corn[(j + n) % P.corn.length], -9, -9, 18, 18);
      ctx.restore();
    }
  }
}

/** The spark racing round the ring from each one that pops to the next (clockwise), a bright head and a trail. */
function spark(ctx: Ctx, t: number): void {
  for (let i = 0; i < 5; i++) {
    const k = kOf(i, t);
    if (k < 0.04 || k > GAP) continue;
    const u = (k - 0.04) / (GAP - 0.04);
    const a0 = FEET[i].a;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 16; j++) {
      const uu = u - j * 0.03;
      if (uu < 0) break;
      const a = a0 + uu * (TAU / 6);
      const x = RING.x + Math.cos(a) * RING.rx;
      const y = RING.y + Math.sin(a) * RING.ry - 26 - Math.sin(uu * Math.PI) * 24;
      glowFast(ctx, x, y, (j ? 16 : 24) - j * 0.7, j ? '#ffb040' : '#ffffff', (1 - j / 16) * 0.95);
      if (!j) glowFast(ctx, x, y, 6, '#ffffff', 1);
    }
    ctx.restore();
  }
}

/** Steam curling out of the gap under the lid. */
function steam(ctx: Ctx, t: number): void {
  for (let i = 0; i < 7; i++) {
    const ph = (t * cyc(0.35) + i / 7) % 1;
    const x = 160 + i * 46 + Math.sin(ph * TAU + i) * 10;
    const y = 40 - ph * 60;
    const rr = 14 + ph * 26;
    glowFast(ctx, x, y, rr, '#ffffff', Math.sin(ph * Math.PI) * 0.14);
  }
}

const lidC = C.slot<HTMLCanvasElement>();
function lidImg(): HTMLCanvasElement {
  if (lidC.v) return lidC.v;
  // (only its lower part shows: the rest is out of the frame)
  const [c, x] = makeCanvas(480, 66);
  let s = 31;
  const r: R = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  x.translate(240, 14);
  lid(x, r);
  return (lidC.v = c);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  flames(ctx, t);
  oil(ctx, t);
  steam(ctx, t);
  const rt = rattleAt(t);
  ctx.save();
  ctx.translate(300, 14 - rt * 4);
  ctx.rotate(rt * 0.025);
  ctx.drawImage(lidImg(), -240, -14);
  ctx.restore();
  reflections(ctx, P, t);
  feet(ctx, P, t, false);
  spark(ctx, t);
  feet(ctx, P, t, true);
  bursts(ctx, P, t);
  stray(ctx, P, t);
}

/** The feet mirrored in the oil: upside down under each one, amber, fading (and gone while it's flung up). */
function reflections(ctx: Ctx, P: Parts, t: number): void {
  for (const [i, f] of FEET.entries()) {
    const s = footAt(i, t);
    const K = P.feet[i];
    const lf = K.rest;
    const a = 0.3 * (1 - Math.min(1, s.lift / 60));
    if (a < 0.02) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x - f.w, f.y - 3, f.w * 2, f.w * 0.5);
    ctx.clip();
    ctx.globalAlpha = a;
    ctx.translate(f.x, f.y - 3);
    ctx.scale(1, -0.7);
    ctx.translate(-f.x, -(f.y - 3));
    drawLitFoot(ctx, lf, { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: 0 }, f.x, f.y - 3, f.w);
    ctx.restore();
  }
}

export const CHAINREACTION_CARD: CardSceneSpec = {
  id: 'chainreaction',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 160, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e0', 0.03, { warm: '#ffb060', cool: '#4a5aa8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#0a0604', 0.55),
};

registerCardScene(CHAINREACTION_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
      lidImg();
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
