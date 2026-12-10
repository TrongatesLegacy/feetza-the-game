// Dragon's Breath's card (Legendary: full art, layered, tilting). Tron's idea: a foot comes in and is scorched to a
// black skeleton that crumbles to dust, and it loops, in an epic world: scorched earth to the horizon under a burning
// sky, dragons flying and breathing fire far off.
//
// The world: a burning sky over scorched earth that runs to a range of peaks on the horizon (world.ts: the ground in
// perspective, its crust broken into plates, the cracks glowing with the fire under it, rocks and burnt stumps, rock
// spires standing up off it, fires and their smoke far off); dragons wheeling over it, one and then another pouring
// fire down onto the plain (flyers.ts). Nothing fills the frame but the world.
//
// The story (one loop, 6.4 s): Barefoot Bob hops up out of the haze towards us, stomping, and stops in the clear
// band. A dragon swoops in low across the top of the card from the left (its shadow sweeps the ground, the sky at the
// top left flares), slows over him and breathes, its fire pouring from its jaws onto him: the fire wraps round him, a
// front of heat crosses him (red-hot, then char: burn.ts), embers in the char's cracks. The breath stops; he stands
// smoking, charred. The char flakes away on the wind and there he is: a black skeleton, its bones charred, embers in
// their cracks, its shin snapped off where the leg burned through (the payoff: it holds a second). Then it crumbles
// to dust from the top down, blowing away to the right, leaving a heap of ash that blows away in turn, and out of the
// haze behind the next one comes on. Reduced motion: the still (the dragon over him breathing, the fire just taking).
//
// Far to near: the sky (1), the land and the spires (0.75), the far fires and dragons (0.8, live), Bob and his fire
// (0.4), the dragon over him and its breath (0.2).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, loopRate } from '../../art/scene/cardLive';
import { billows, fireJet, fireRow } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { burnSweep, charOf, crumbler } from '../../art/scene/burn';
import { type FlyerSpec, breathAt, flyer, glideAt } from '../../art/scene/flyers';
import { type FarFire, type Ground, farFires, farRidges, groundY, groundZ, land, scatterFires, skyLight, spires, wideSky } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { texture as tex } from '../../art/scene/texture';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { H, W } from './cardSky';

// ——— the world ———

const HORIZON = 205;
const G: Ground = { horizon: HORIZON, vx: W / 2, foot: H, w: W };
const SKY = { horizon: HORIZON, kind: 'burning' as const, light: [0.36, 0.05] as [number, number] };
const LT = skyLight({ x: 0, y: 0, w: W, h: HORIZON }, SKY);
const LOOP = 6.4;
const w = (rate: number) => loopRate(LOOP, rate);

/** Rock spires standing up off the plain: two near ones framing him, more off in the haze. */
const SPIRES = [
  { u: -6.6, z: 7.5, h: 780, w: 380 },
  { u: 7, z: 8.5, h: 600, w: 320 },
  { u: -10, z: 16, h: 900, w: 420 },
  { u: 3.5, z: 22, h: 640, w: 360 },
  { u: 12, z: 18, h: 520, w: 300 },
  { u: -3, z: 34, h: 1000, w: 460 },
];

/** The fires across the land, far off. */
const FIRES: FarFire[] = scatterFires(rng(77), 14, 7, 60, 3.2);

/** The dragons far off: each on its path, beating its wings a whole number of times a loop, two of them breathing
 *  down onto the plain in turn. */
const FLYERS: FlyerSpec[] = [
  { path: { kind: 'orbit', x: 170, y: 120, rx: 420, ry: 24, s: 0.72, depth: 0.25, phase: 0.18 }, beats: 9, air: LT.air, depth: 0.22, rimCol: '#ffa040', rim: 0.8, breath: [[0.04, 0.22]] },
  { path: { kind: 'orbit', x: 420, y: 150, rx: 360, ry: 14, s: 0.46, depth: 0.2, phase: 0.55, ccw: true }, beats: 11, air: LT.air, depth: 0.45, rimCol: '#ffa040', rim: 0.7, breath: [[0.58, 0.76]] },
  { path: { kind: 'pass', x: 640, y: 88, x1: -100, y1: 104, s: 0.38, ry: 5, phase: 0.3 }, beats: 8, air: LT.air, depth: 0.55, rimCol: '#ffa040' },
];

// ——— the foot ———

/** Bob where he stops (his sole's contact, his width), and where he starts (out in the haze). */
const FOOT_ID = 'bob';
const END = { x: 286, y: 270, w: 150 };
const Z_END = groundZ(G, END.y);
const Z_START = 12;
const X_START = 318;
/** His sprites' box (card units): the foot at END, its leg fading out above. */
const FB = { x: END.x - 92, y: 8, w: 184, h: END.y - 8 + 14 };
const LEG = 150;
/** How far down his sprite his leg fades in from nothing (a fraction of its height): up into the smoke. */
const FADE = 0.6;

/** When things happen (fractions of the loop). */
const T = {
  /** Three hops in. */
  walk: [0, 0.25],
  /** The dragon swoops over: its shadow, the flare. */
  swoop: [0.24, 0.33],
  /** The breath pours. */
  breath: [0.3, 0.5],
  /** The heat crossing him. */
  burn: [0.33, 0.47],
  /** The char flaking off (the skeleton shows). */
  flake: [0.55, 0.65],
  /** The skeleton crumbling. */
  dust: [0.8, 0.96],
  /** The next one coming out of the haze. */
  next: [0.88, 1],
};
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** His foot alone, at END, its leg fading out up top (on a canvas of FB). */
let footCache: HTMLCanvasElement | null = null;
function footImg(): HTMLCanvasElement {
  if (footCache) return footCache;
  const [c, x] = makeCanvas(FB.w, FB.h);
  x.translate(-FB.x, -FB.y);
  // (lit from behind by the burning sky: a hot rim on his top and his left, his front in the shade, warm)
  footIn(x, FOOT_ID, STANCES.rest, END.x, END.y, END.w, (g) => {
    // (the whole of him in the burning sky's warm light, then his far side and his front in shade)
    g.fillStyle = 'rgba(214,92,40,0.34)';
    g.fillRect(END.x - 120, 0, 240, END.y + 20);
    const sg = g.createLinearGradient(END.x - 80, 0, END.x + 80, 0);
    sg.addColorStop(0, 'rgba(255,170,90,0.18)');
    sg.addColorStop(0.4, 'rgba(120,40,30,0.05)');
    sg.addColorStop(1, 'rgba(40,10,24,0.55)');
    g.fillStyle = sg;
    g.fillRect(END.x - 120, 0, 240, END.y + 20);
  }, { leg: LEG, rim: { from: [-0.7, -1], col: '#ffc070', a: 1, w: 6, soft: 2 } });
  x.setTransform(1, 0, 0, 1, 0, 0);
  // the leg fades up into the smoke
  x.globalCompositeOperation = 'destination-out';
  const g = x.createLinearGradient(0, 0, 0, FB.h * FADE);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.4, 'rgba(0,0,0,0.95)');
  g.addColorStop(0.75, 'rgba(0,0,0,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, FB.w, FB.h * FADE);
  // the fire-red sky on his near side, the fires' warmth from below
  x.globalCompositeOperation = 'source-atop';
  const lg = x.createLinearGradient(0, 0, FB.w, 0);
  lg.addColorStop(0, rgba('#ff7a30', 0.28));
  lg.addColorStop(0.5, rgba('#ff7a30', 0.04));
  lg.addColorStop(1, rgba('#3a1020', 0.22));
  x.fillStyle = lg;
  x.fillRect(0, 0, FB.w, FB.h);
  footCache = c;
  return c;
}

/** The silhouette's left and right edges, row by row (canvas px), for laying the bones inside it. */
function extents(c: HTMLCanvasElement): { l: number[]; r: number[] } {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const l: number[] = [];
  const r: number[] = [];
  for (let j = 0; j < c.height; j++) {
    let a = -1;
    let b = -1;
    for (let i = 0; i < c.width; i++)
      if (d[(j * c.width + i) * 4 + 3] > 140) {
        if (a < 0) a = i;
        b = i;
      }
    l.push(a);
    r.push(b);
  }
  return { l, r };
}

/** A bone: a shaft from (x0, y0) to (x1, y1) flaring into its ends (r0 and r1 their half-widths, the shaft's waist
 *  `waist` of them), shaded round (lit from the top left, a hard line of light along its lit edge), a dark joint-gap
 *  round it. `lump` swells one side of an end (a malleolus, a bunion's head). */
function bone(x: Ctx, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, waist = 0.62, lump = 0): void {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  // its outline along the axis (t 0…1): flared end, waist, flared end; rounded caps beyond each end
  const half = (t: number) => {
    const r = r0 + (r1 - r0) * t;
    const w = 1 - (1 - waist) * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.08) / 0.84))) ** 0.8;
    return r * w;
  };
  const shape = (grow: number) => {
    const N = 14;
    x.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const h = half(t) + grow + (t > 0.85 ? lump * (t - 0.85) / 0.15 : 0);
      const px = x0 + ca * len * t + nx * h;
      const py = y0 + sa * len * t + ny * h;
      if (i) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.arc(x1, y1, r1 + grow, ang + Math.PI / 2, ang - Math.PI / 2, true);
    for (let i = N; i >= 0; i--) {
      const t = i / N;
      const h = half(t) + grow;
      x.lineTo(x0 + ca * len * t - nx * h, y0 + sa * len * t - ny * h);
    }
    x.arc(x0, y0, r0 + grow, ang - Math.PI / 2, ang + Math.PI / 2, true);
    x.closePath();
  };
  // the joint's gap round it, then the bone lit across its width
  shape(1.4);
  x.fillStyle = '#0c0605';
  x.fill();
  shape(0);
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const rr = Math.max(r0, r1);
  // (the light from the top left: which side of the bone faces it)
  const side = nx * -0.7 + ny * -0.7 > 0 ? 1 : -1;
  const g = x.createLinearGradient(mx + nx * rr * side, my + ny * rr * side, mx - nx * rr * side, my - ny * rr * side);
  g.addColorStop(0, '#f2e6cc');
  g.addColorStop(0.35, '#c4ae90');
  g.addColorStop(0.8, '#6a5440');
  g.addColorStop(1, '#3a2a20');
  x.fillStyle = g;
  x.fill();
  // its ends a touch brighter (the knuckles' domes), a hard line of light down the lit edge
  for (const [px, py, pr] of [
    [x0, y0, r0],
    [x1, y1, r1],
  ]) {
    const kg = x.createRadialGradient(px - pr * 0.3, py - pr * 0.35, 0, px, py, pr * 1.1);
    kg.addColorStop(0, 'rgba(255,246,226,0.45)');
    kg.addColorStop(1, 'rgba(255,246,226,0)');
    x.fillStyle = kg;
    x.fillRect(px - pr * 1.2, py - pr * 1.2, pr * 2.4, pr * 2.4);
  }
  x.strokeStyle = 'rgba(255,240,214,0.55)';
  x.lineWidth = Math.max(0.8, rr * 0.16);
  x.beginPath();
  for (let i = 1; i < 14; i++) {
    const t = i / 14;
    const h = half(t) * 0.72 * side;
    const px = x0 + ca * len * t + nx * h;
    const py = y0 + sa * len * t + ny * h;
    if (i > 1) x.lineTo(px, py);
    else x.moveTo(px, py);
  }
  x.stroke();
}

/** His skeleton, front-on and a little from above, laid inside his foot's silhouette (on a canvas of FB): the shin's
 *  tibia and fibula, their ankle knobs either side of the talus; the instep's row of tarsals; the five metatarsals
 *  fanning down from them; each toe's phalanges, joined, the big toe's two on the right (as the foot's art has it). */
let skelCache: HTMLCanvasElement | null = null;
function skelImg(): HTMLCanvasElement {
  if (skelCache) return skelCache;
  const foot = footImg();
  const { l, r } = extents(foot);
  const [c, x] = makeCanvas(FB.w, FB.h);
  // (canvas px; the contact at the foot's base)
  const base = END.y - FB.y;
  const s = END.w / 150;
  const row = (y: number) => {
    const j = Math.max(0, Math.min(l.length - 1, Math.round(y)));
    return [l[j], r[j]] as const;
  };
  const [tl, tr] = row(base - 14 * s);
  const tw = tr - tl;
  const ankleY = base - 120 * s;
  const instepY = base - 82 * s;
  const [al, ar] = row(ankleY);
  const ac = (al + ar) / 2 + 3 * s;
  const aw = ar - al;
  // the shin, snapped off ragged where the leg burned through: the fibula (thin, the little toe's side, its knob lower),
  // the tibia (thick, tapering down to its knob on the big toe's side)
  const snap = ankleY - 74 * s;
  bone(x, ac - aw * 0.2, snap + 22 * s, ac - aw * 0.31, ankleY + 10 * s, 3.6 * s, 7 * s, 0.6);
  bone(x, ac + aw * 0.0, snap, ac + aw * 0.11, ankleY - 2 * s, 13 * s, 16 * s, 0.6, 6 * s);
  x.save();
  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(FB.w, 0);
  const jag = [0.1, 0.9, 0.3, 1.4, 0.2, 1.1, 0.5, 1.6, 0.4, 0.8, 0.2];
  for (let i = 0; i <= 10; i++) x.lineTo(ac + aw * (0.45 - i * 0.09), snap + 4 * s + jag[i] * 9 * s);
  x.lineTo(0, snap);
  x.closePath();
  x.fillStyle = '#000';
  x.fill();
  x.restore();
  // the talus: the ankle's dome between them
  bone(x, ac - aw * 0.16, ankleY + 10 * s, ac + aw * 0.2, ankleY + 8 * s, 12 * s, 12 * s, 0.9);
  // the heel bone behind the ankle (its back and underside showing past the talus on the outside)
  bone(x, ac - aw * 0.34, ankleY + 18 * s, ac - aw * 0.05, ankleY + 30 * s, 13 * s, 12 * s, 0.85);
  // the tarsals across the instep: the cuboid on the outside, the navicular, the three cuneiforms in front of it,
  // packed into one mass
  bone(x, ac - aw * 0.36, instepY - 2 * s, ac - aw * 0.26, instepY + 10 * s, 11 * s, 10 * s, 0.95);
  bone(x, ac - aw * 0.02, instepY - 12 * s, ac + aw * 0.22, instepY - 8 * s, 11 * s, 11 * s, 0.95);
  for (const [u, a] of [
    [-0.1, -0.3],
    [0.08, 0],
    [0.26, 0.3],
  ])
    bone(x, ac + aw * u, instepY + 4 * s, ac + aw * u + a * 6 * s, instepY + 14 * s, 7 * s, 6.5 * s, 0.92);
  // the toes: where each one's tip is, its size, how many bones, where its metatarsal starts on the tarsals
  const toes = [
    { u: 0.1, r: 6.5, n: 3, from: -0.3 },
    { u: 0.29, r: 7, n: 3, from: -0.17 },
    { u: 0.47, r: 7.5, n: 3, from: -0.04 },
    { u: 0.65, r: 8, n: 3, from: 0.1 },
    { u: 0.87, r: 11, n: 2, from: 0.26 },
  ];
  for (const t of toes) {
    const tx = tl + tw * t.u;
    const k = t.r / 8;
    // the metatarsal: from the tarsals down and forward, fanning out to the toe's root (its head the ball of the foot)
    const hx = tx + (ac - tx) * 0.08;
    const hy = base - 24 * s * k;
    bone(x, ac + aw * t.from, instepY + 14 * s, hx, hy, 4.4 * s * k, 6.4 * s * k, 0.55);
    // the phalanges, joined and short (they point at us): the last one the tip at the ground
    const seg = t.n === 2 ? [[hy + 6 * s * k, base - 9 * s * k, 6.4, 6], [base - 8 * s * k, base - 3 * s * k, 6.2, 6.6]] : [[hy + 5 * s * k, base - 12 * s * k, 5, 4.6], [base - 11 * s * k, base - 7 * s * k, 4.4, 4.2], [base - 6 * s * k, base - 2 * s * k, 4.2, 4.8]];
    for (const [y0, y1, r0, r1] of seg) bone(x, tx, y0, tx, y1, r0 * s * k, r1 * s * k, 0.72);
  }
  skelCache = c;
  return c;
}

let charCache: { char: HTMLCanvasElement; embers: HTMLCanvasElement } | null = null;
const footChar = () => (charCache ??= charOf(footImg(), { seed: 5, form: 1.2, light: [-0.7, -0.7] }));
let skelCharCache: { char: HTMLCanvasElement; embers: HTMLCanvasElement } | null = null;
const skelChar = () => (skelCharCache ??= charOf(skelImg(), { seed: 9, cell: 6, form: 0.95, light: [-0.7, -0.7] }));

// ——— the breath ———

/** The dragon that breathes on him: across the top of the card from the left, low over us, nose down to him. */
const NEAR = { x0: -280, y0: 44, x1: 780, y1: 8, s: 1.45, beats: 3, bank: 0.32 };

/** The dragon over him at sp (0…1 along its swoop), breathing at `jb` (0…1), its breath at phase ph: its place,
 *  turned nose down towards him, its breath from its jaws. */
function nearDragon(ctx: Ctx, sp: number, jb: number, ph: number): void {
  // (eased: it slows over him, as it breathes)
  const e = sp < 0.5 ? 0.5 * (2 * sp) ** 0.8 : 1 - 0.5 * (2 - 2 * sp) ** 0.8;
  const nx = NEAR.x0 + (NEAR.x1 - NEAR.x0) * e;
  const ny = NEAR.y0 + (NEAR.y1 - NEAR.y0) * e + Math.sin(sp * Math.PI) * 26;
  // (its nose turns down towards him, more as it passes over)
  const bank = NEAR.bank + Math.max(0, (nx - HIT[0]) / 500) * 0.5;
  const ca = Math.cos(bank);
  const sa = Math.sin(bank);
  const mx = nx + (51 * ca + 7 * sa) * NEAR.s;
  const my = ny + (51 * sa - 7 * ca) * NEAR.s + 3 * NEAR.s;
  if (jb > 0) breath(ctx, ph, jb, [mx, my]);
  // (lit from under by its own fire and the land's, a hot glow in its jaws)
  flyer(ctx, nx, ny, NEAR.s, (sp * NEAR.beats) % 1, { face: 1, bank, col: '#140909', rimCol: '#ffb050', rim: 1 + jb * 0.6, breath: 0 });
  if (jb > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, mx, my, 30, '#ffd070', 0.7 * jb);
    glowFast(ctx, nx + 10 * NEAR.s, ny + 8 * NEAR.s, 70 * NEAR.s, '#ff7a2a', 0.18 * jb);
    ctx.restore();
  }
}
/** Where the breath strikes him, and the way its heat crosses him (from the dragon over his left shoulder). */
const HIT: [number, number] = [END.x + 4, END.y - 92];
const HEAT_DIR: [number, number] = [0.55, 0.84];

/** The breath from the jaws at `from` onto him, at strength a, its phase ph (fireJet's: periodic). */
function breath(ctx: Ctx, ph: number, a: number, from: [number, number]): void {
  const ang = Math.atan2(HIT[1] - from[1], HIT[0] - from[0]);
  const len = Math.hypot(HIT[0] - from[0], HIT[1] - from[1]) + 70;
  fireJet(ctx, from[0], from[1], ang, len, 10, 170 * (0.7 + a * 0.3), ph, { a: a * 0.85, smoke: 0.6, rise: 24, n: 26 });
}

/** The fire wrapping round him where it strikes: flames along his base and licking up him, its light. */
function wrap(ctx: Ctx, ph: number, a: number): void {
  fireRow(ctx, END.x - 86, END.x + 90, END.y + 2, 70, ph, { n: 6, a: 0.6 * a, seed: 4 });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, END.x, END.y - 40, 150, '#ff7a2a', 0.14 * a);
  ctx.restore();
}

// ——— the still's moment: the breath on him, half charred ———

function stillMoment(ctx: Ctx): void {
  farFires(ctx, G, FIRES, 0, { air: LT.air, scale: 1.4 });
  for (const f of FLYERS) {
    const g = glideAt(f.path, 0.1);
    flyer(ctx, g.x, g.y, g.s, 0.3, { ...f, face: g.face, bank: g.bank, breath: breathAt(f.breath, 0.1) });
  }
  burnSweep(ctx, footImg(), footChar(), FB, 0.22, { dir: HEAT_DIR });
  wrap(ctx, 0, 0.55);
  nearDragon(ctx, 0.42, 0.75, 0);
}

// ——— the card ———

export const DRAGON_CARD: CardSceneSpec = {
  id: 'dragon',
  frame: 'full',
  motion: 'tilt',
  focus: { x: END.x, y: 182, r: 100 },
  textures: ['smoke'],
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      box: { x: 0, y: 0, w: W, h: HORIZON + 10 },
      draw(ctx, r) {
        wideSky(ctx, r, { x: 0, y: 0, w: W, h: HORIZON }, SKY);
        // smoke through it all, its billows lit from under by the fires
        const all = { x: -20, y: -20, w: W + 40, h: HORIZON + 30 };
        tex(ctx, 'smoke', (c) => c.fillRect(all.x, all.y, all.w, all.h), all, { alpha: 0.5, scale: 240, blend: 'soft-light', offset: [r() * 300, r() * 300] });
        farRidges(ctx, r, 0, W, { horizon: HORIZON, kind: 'peaks', n: 3, h: 30, air: LT.air, light: [LT.x, LT.y], lightCol: LT.col });
      },
    },
    {
      id: 'land',
      depth: 0.75,
      // (from where the spires' tops reach)
      box: { x: 0, y: 110, w: W, h: H - 110 },
      draw(ctx, r) {
        land(ctx, r, { x: 0, y: 0, w: W, h: H }, G, { kind: 'scorched', air: LT.air, light: [LT.x, LT.y], lightCol: LT.col, seed: 21 });
        spires(ctx, r, G, { items: SPIRES, air: LT.air, lightX: LT.x, lightCol: LT.col });
      },
    },
    {
      // the still's moment (live, the top drawing plays the story instead)
      id: 'moment',
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: END.y + 60 },
      draw(ctx) {
        stillMoment(ctx);
      },
    },
    { id: 'foot', depth: 0.4, motion: 'sprite', liveOnly: true, box: FB, draw: (ctx) => ctx.drawImage(footImg(), FB.x, FB.y) },
    { id: 'footChar', depth: 0.4, motion: 'sprite', liveOnly: true, box: FB, draw: (ctx) => ctx.drawImage(footChar().char, FB.x, FB.y) },
    { id: 'footEmbers', depth: 0.4, motion: 'sprite', liveOnly: true, box: FB, draw: (ctx) => ctx.drawImage(footChar().embers, FB.x, FB.y) },
    { id: 'skel', depth: 0.4, motion: 'sprite', liveOnly: true, box: FB, draw: (ctx) => ctx.drawImage(skelChar().char, FB.x, FB.y) },
    { id: 'skelEmbers', depth: 0.4, motion: 'sprite', liveOnly: true, box: FB, draw: (ctx) => ctx.drawImage(skelChar().embers, FB.x, FB.y) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffb080', 0.06, { ...SPLIT, cool: mix(SPLIT.cool, '#5a2a4a', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.5, '#0a0406', 0.5),
};

/** The heap of ash where he stood (k: how much of it there is, its glow dying as it goes). */
function ashHeap(ctx: Ctx, k: number): void {
  const x0 = END.x + 4;
  const y0 = END.y + 2;
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 1.4);
  // (its shadow on the ground, then lumps of ash heaped on each other, the top ones lit by the sky, embers in it)
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x0 + 8, y0 + 4, 80 * (0.6 + k * 0.4), 9, 0, 0, Math.PI * 2);
  ctx.fill();
  const lumps = [
    [-44, 0, 26],
    [-18, -4, 30],
    [10, -6, 34],
    [38, -2, 28],
    [58, 2, 20],
    [-6, -16, 26],
    [22, -18, 24],
    [6, -30, 20],
  ];
  for (const [dx, dy, rr] of lumps) {
    const r = rr * (0.5 + k * 0.5);
    const g = ctx.createRadialGradient(x0 + dx - r * 0.3, y0 + dy * k - r * 0.5, 0, x0 + dx, y0 + dy * k, r);
    g.addColorStop(0, '#7a6a62');
    g.addColorStop(0.55, '#3e302c');
    g.addColorStop(1, 'rgba(30,20,18,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x0 + dx, y0 + dy * k, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x0 + 14, y0 - 4, 30, '#ff6a1a', 0.35 * k);
  glowFast(ctx, x0 - 26, y0 - 2, 20, '#ff6a1a', 0.25 * k);
  ctx.restore();
}

/** His silhouette in the haze's colour (he comes out of it). */
let hazeCache: HTMLCanvasElement | null = null;
function hazeOf(foot: HTMLCanvasElement): HTMLCanvasElement {
  if (hazeCache) return hazeCache;
  const [c, x] = makeCanvas(foot.width, foot.height);
  x.drawImage(foot, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = mix(LT.haze, '#3a1a14', 0.35);
  x.fillRect(0, 0, c.width, c.height);
  hazeCache = c;
  return c;
}

/** A canvas of a sprite's image (the live code's crumblers cut it into flakes). */
function canvasOf(img: CanvasImageSource, w0: number, h0: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(w0, h0);
  x.drawImage(img, 0, 0, w0, h0);
  return c;
}

registerCardScene(DRAGON_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  const im = (id: string) => k.image(id);
  const foot = im('foot');
  const ch = im('footChar');
  const che = im('footEmbers');
  const sk = im('skel');
  const ske = im('skelEmbers');
  const cw = Math.round(FB.w);
  const chh = Math.round(FB.h);
  const charCv = canvasOf(ch.img, cw, chh);
  const charSet = { char: charCv, embers: canvasOf(che.img, cw, chh) };
  const footCv = canvasOf(foot.img, cw, chh);
  // the char flakes away on the wind from the breath's side; the skeleton crumbles from the top down, blowing right
  const flake = crumbler(charCv, { cell: 6, from: [-0.6, -0.8], wind: [260, -140], life: 0.45, dust: '#3a2a26', embers: 0.18, seed: 3 });
  const dust = crumbler(canvasOf(sk.img, cw, chh), { cell: 9, from: [0, -1], wind: [380, -120], life: 0.55, dust: '#6a5a52', embers: 0.16, seed: 8 });
  const smoke = billows('#1e1412', true);
  const fx = liveAll(embersLive({ x: END.x, y: END.y - 40, w: 160, h: 260, n: 26, wind: 22 }));
  const nJet = Math.round(LOOP / 0.5);
  const nFire = Math.round(LOOP / 1.1);
  let u = 0;
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      moment.visible = k.calm;
      u = (((t / LOOP) % 1) + 1) % 1;
    },
    draw(ctx, t) {
      if (k.calm) return fx.draw(ctx, t);
      // ——— far off: the fires, the dragons
      ctx.save();
      ctx.translate(...k.shift(0.8));
      farFires(ctx, G, FIRES, (u * nFire) % 1, { air: LT.air, scale: 1.4 });
      for (const f of FLYERS) {
        const g = glideAt(f.path, u);
        const b = breathAt(f.breath, u);
        flyer(ctx, g.x, g.y, g.s, (u * f.beats) % 1, { ...f, face: g.face, bank: g.bank, breath: b, breathPh: (u * nJet) % 1 });
        // where its breath lands on the plain: a flare on the ground
        if (b > 0) glowFast(ctx, g.x + g.face * 70 * g.s, HORIZON + 6, 40 * g.s, '#ff8a2a', 0.45 * b);
      }
      ctx.restore();
      // ——— Bob
      ctx.save();
      ctx.translate(...k.shift(0.4));
      // where he is: hopping in over the walk, then standing
      const wk = sat((u - T.walk[0]) / (T.walk[1] - T.walk[0]));
      const hop = Math.min(2, Math.floor(wk * 3));
      const hp = wk * 3 - hop;
      const go = (hop + sstep(0.15, 0.85, hp)) / 3;
      const coming = u >= T.next[0];
      const z = coming ? Z_START : Z_START + (Z_END - Z_START) * (u < T.walk[1] ? go : 1);
      const x = coming ? X_START : X_START + (END.x - X_START) * (u < T.walk[1] ? go : 1);
      const y = groundY(G, z);
      const sc = Z_END / z;
      // the hop: crouch, up, land squashed
      let lift = 0;
      let sy = 1;
      if (u < T.walk[1]) {
        lift = hp > 0.15 && hp < 0.85 ? Math.sin(((hp - 0.15) / 0.7) * Math.PI) * 26 * sc : 0;
        sy = hp < 0.15 ? 1 - Math.sin((hp / 0.15) * Math.PI) * 0.07 : hp > 0.85 ? 1 - Math.sin(((hp - 0.85) / 0.15) * Math.PI) * 0.1 : 1 + Math.sin(((hp - 0.15) / 0.7) * Math.PI) * 0.04;
      }
      // the blast pushes him back a little, he trembles in the fire
      const jb = sstep(T.breath[0], T.breath[0] + 0.03, u) * (1 - sstep(T.breath[1] - 0.04, T.breath[1], u));
      const shake = jb * Math.sin(t * w(47)) * 1.2;
      const lean = jb * 0.035;
      // his shadow on the ground, then him
      const alpha = coming ? sstep(T.next[0], T.next[0] + 0.08, u) : 1;
      ctx.fillStyle = rgba('#000000', 0.45 * alpha * (1 - sstep(T.dust[0], T.dust[1] - 0.05, u) * (coming ? 0 : 1)));
      ctx.beginPath();
      ctx.ellipse(x + 10 * sc, y + 2, 82 * sc * (1 - lift / 120), 12 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x + shake, y - lift);
      ctx.rotate(lean);
      ctx.scale(sc * (2 - sy), sc * sy);
      ctx.translate(-END.x, -END.y);
      const box = FB;
      const glow = 0.65 + 0.35 * Math.sin(t * w(7)) * Math.sin(t * w(3));
      if (u < T.burn[0] || coming) {
        ctx.drawImage(footCv, box.x, box.y, box.w, box.h);
        // (coming out of the haze: its colour over him, clearing as he comes on)
        const hz = coming ? 1 : 1 - sstep(0, 0.14, u);
        if (hz > 0.01) {
          ctx.globalAlpha = alpha * hz * 0.85;
          ctx.drawImage(hazeOf(footCv), box.x, box.y, box.w, box.h);
          ctx.globalAlpha = alpha;
        }
      }
      else if (u < T.flake[0]) burnSweep(ctx, footCv, charSet, box, sstep(T.burn[0], T.burn[1], u), { dir: HEAT_DIR, glow: glow * (1 - sstep(T.burn[1], T.flake[0], u) * 0.4) });
      else if (u < T.dust[0] && !coming) {
        // the skeleton under the char, glowing in its cracks; the char flaking off it
        ctx.drawImage(sk.img, box.x, box.y, box.w, box.h);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, glow * 1.3);
        ctx.drawImage(ske.img, box.x, box.y, box.w, box.h);
        // (the char's own embers, dying as it flakes away)
        const kf = sstep(T.flake[0], T.flake[1], u);
        ctx.globalAlpha = glow * (1 - kf);
        ctx.drawImage(che.img, box.x, box.y, box.w, box.h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        flake.draw(ctx, box, kf);
      }
      ctx.restore();
      // the skeleton crumbling where he stood (it runs on while the next one comes out of the haze)
      if (u >= T.dust[0] && u < T.dust[1] + 0.02) dust.draw(ctx, FB, sat((u - T.dust[0]) / (T.dust[1] - T.dust[0])));
      // the ash he leaves where he stood: heaping as he falls, then blowing away before the next one is up
      const ash = sstep(T.dust[0] + 0.03, T.dust[1], u) * (1 - sstep(0.965, 0.998, u));
      if (ash > 0) ashHeap(ctx, ash);
      // the fire round him while it pours, and dying down on the char after
      const after = sstep(T.breath[1] - 0.04, T.breath[1], u) * (1 - sstep(T.breath[1], T.flake[0] + 0.04, u));
      if (jb > 0 || after > 0) wrap(ctx, (u * nFire * 2) % 1, Math.max(jb, after * 0.45));
      // smoke rising off the char while it stands
      const sm = sstep(T.breath[1] - 0.06, T.breath[1] + 0.02, u) * (1 - sstep(T.dust[0], T.dust[0] + 0.08, u));
      if (sm > 0)
        for (let i = 0; i < 6; i++) {
          const p = (u * 9 + i / 6) % 1;
          const rad = 18 + p * 50;
          ctx.globalAlpha = 0.5 * sm * Math.sin(p * Math.PI);
          ctx.drawImage(smoke[i % 4], END.x - 30 + i * 12 + p * 60 - rad, END.y - 150 - p * 160 - rad, rad * 2, rad * 2);
        }
      ctx.globalAlpha = 1;
      ctx.restore();
      // ——— the dragon swooping over: its shadow sweeps the ground, the sky at the top left flares
      const sw = sat((u - T.swoop[0]) / (T.swoop[1] - T.swoop[0]));
      if (sw > 0 && sw < 1) {
        const sx = -260 + sw * 1000;
        ctx.save();
        ctx.scale(1, 0.55);
        const g = ctx.createRadialGradient(sx, 330 / 0.55, 0, sx, 330 / 0.55, 300);
        g.addColorStop(0, rgba('#0a0204', 0.5 * Math.sin(sw * Math.PI)));
        g.addColorStop(1, rgba('#0a0204', 0));
        ctx.fillStyle = g;
        ctx.fillRect(sx - 320, 330 / 0.55 - 320, 640, 640);
        ctx.restore();
      }
      const flare = sstep(T.swoop[0] + 0.02, T.breath[0] + 0.02, u) * (1 - sstep(T.breath[1] - 0.02, T.breath[1] + 0.04, u));
      // ——— the dragon swooping over, its breath from its jaws onto him
      const sp = sat((u - T.swoop[0] - 0.02) / (T.breath[1] + 0.06 - T.swoop[0] - 0.02));
      if (sp > 0 && sp < 1) {
        ctx.save();
        ctx.translate(...k.shift(0.2));
        nearDragon(ctx, sp, jb, (u * nJet) % 1);
        ctx.restore();
      }
      if (flare > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, 0, 0, 260, '#ff9a3a', 0.35 * flare);
        ctx.restore();
      }
      // embers off him, from the fire until he's dust
      const em = sstep(T.breath[0], T.breath[0] + 0.05, u) * (1 - sstep(T.dust[1] - 0.06, T.dust[1], u));
      if (em > 0) {
        ctx.globalAlpha = em;
        fx.draw(ctx, t);
        ctx.globalAlpha = 1;
      }
    },
  };
});
