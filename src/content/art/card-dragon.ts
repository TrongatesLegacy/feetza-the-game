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
// haze behind the next one comes on. Reduced motion: the still (the payoff: the black skeleton rim-lit against the char's smoke, embers in it, the dragon
// pulling away).
//
// Far to near: the sky (1), the land and the spires (0.75), the far fires and dragons (0.8, live), Bob and his fire
// (0.4), the dragon over him and its breath (0.2).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, loopRate } from '../../art/scene/cardLive';
import { billows, fireJet, fireRow } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { burnSweep, charOf, crumbler, rimLit } from '../../art/scene/burn';
import { type FlyerSpec, aimNeck, breathAt, breathDir, flyer, flyerMouth, glideAt } from '../../art/scene/flyers';
import { gust, gustEnv, gustTravel } from '../../art/scene/wind';
import { type FarFire, type Ground, farFires, farRidges, groundY, groundZ, land, scatterFires, skyLight, spires, wideSky } from '../../art/scene/world';
import { STANCES, drawFigure } from '../../art/style/figure';
import { footBones } from '../../art/scene/bones';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { bump, texture as tex } from '../../art/scene/texture';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('dragon');

// ——— the world ———

const HORIZON = 205;
const G: Ground = { horizon: HORIZON, vx: W / 2, foot: H, w: W };
const SKY = { horizon: HORIZON, kind: 'burning' as const, light: [0.36, 0.05] as [number, number] };
const LT = skyLight({ x: 0, y: 0, w: W, h: HORIZON }, SKY);
const LOOP = 7.2;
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
  { path: { kind: 'orbit', x: 170, y: 120, rx: 420, ry: 24, s: 0.72, depth: 0.25, phase: 0.18 }, beats: 9, air: LT.air, depth: 0.22, rimCol: '#ffa040', rim: 1.2, breath: [[0.04, 0.22]] },
  { path: { kind: 'orbit', x: 420, y: 150, rx: 360, ry: 14, s: 0.46, depth: 0.2, phase: 0.55, ccw: true }, beats: 11, air: LT.air, depth: 0.45, rimCol: '#ffa040', rim: 1.1, breath: [[0.58, 0.76]] },
  { path: { kind: 'pass', x: 640, y: 88, x1: -100, y1: 104, s: 0.38, ry: 5, phase: 0.3 }, beats: 8, air: LT.air, depth: 0.5, rimCol: '#ffa040', rim: 1 },
];

// ——— the foot ———

/** Bob where he stops (his sole's contact, his width), and where he starts (out in the haze). */
const FOOT_ID = 'bob';
const END = { x: 286, y: 272, w: 166 };
const Z_END = groundZ(G, END.y);
const Z_START = 12;
const X_START = 318;
/** His sprites' box (card units): the foot at END, its leg fading out above. */
const FB = { x: END.x - Math.round(END.w * 0.62), y: 8, w: Math.round(END.w * 1.24), h: END.y - 8 + 14 };
const LEG = 150;
/** How far down his sprite his leg fades in from nothing (a fraction of its height): his jeans' hem shows, the leg
 *  above it goes up into the smoke. */
const FADE = 0.13;

/** When things happen (fractions of the loop). */
const T = {
  /** Three hops in. */
  walk: [0, 0.25],
  /** The dragon swoops in and brakes over him: its shadow, the flare. */
  swoop: [0.2, 0.29],
  /** It rears back, its throat glowing (the breath's anticipation), then whips its head down at him. */
  rear: [0.27, 0.305],
  /** The breath pours. */
  breath: [0.31, 0.5],
  /** The heat crossing him. */
  burn: [0.34, 0.48],
  /** It climbs away. */
  leave: [0.5, 0.6],
  /** The first gust: it strips the char off him (the skeleton shows). */
  gust1: [0.52, 0.75],
  /** The second, bigger gust: it takes the skeleton. */
  gust2: [0.775, 0.995],
  /** The next one coming out of the haze. */
  next: [0.88, 1],
};
/** The wind's way (right and a little up): the gusts, the flakes, the dust all go with it. */
const WIND: [number, number] = [1, -0.28];
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** His foot alone, at END, its leg fading out up top (on a canvas of FB): the roster's own Bob (his toes, his nails,
 *  his jeans' hem), in this world's light. The burning sky behind and above him on the left (a hot rim along his top
 *  and that side, the warm key on his near side), his far side and his front falling into shade, the fire in the
 *  ground's cracks coming up warm under his toes; his skin's pores lit as bumps from the sky. */
const footCache = C.slot<HTMLCanvasElement>();
function footImg(): HTMLCanvasElement {
  if (footCache.v) return footCache.v;
  const [c, x] = makeCanvas(FB.w, FB.h);
  x.translate(-FB.x, -FB.y);
  drawFigure(x, FOOT_ID, STANCES.rest, END.x, END.y, END.w, { leg: LEG });
  x.setTransform(1, 0, 0, 1, 0, 0);
  const box = { x: 0, y: 0, w: FB.w, h: FB.h };
  const [mask, mx] = makeCanvas(FB.w, FB.h);
  mx.drawImage(c, 0, 0);
  const ex = END.x - FB.x;
  const ey = END.y - FB.y;
  const top = ey - END.w * 1.2;
  // the skin's pores, lit from the sky
  bump(x, 'skin', (m) => m.drawImage(mask, 0, 0), box, { scale: 56, light: [-0.6, -0.8], depth: 0.5, alpha: 0.16 });
  // the light's colour over all of him (kept: the roster's shading and detail show through)
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = '#ffc8a8';
  x.fillRect(0, 0, FB.w, FB.h);
  // his far side and his front in shade: across him, and down off his instep's top
  const sg = x.createLinearGradient(ex - END.w * 0.5, 0, ex + END.w * 0.55, 0);
  // (round: its left edge turning away from us before the rim catches it, lit across its near half, shade beyond)
  sg.addColorStop(0, '#c89c98');
  sg.addColorStop(0.22, '#ffffff');
  sg.addColorStop(0.55, '#f0d2c6');
  sg.addColorStop(1, '#4a3058');
  x.fillStyle = sg;
  x.fillRect(0, 0, FB.w, FB.h);
  // the leg up into the smoke's dusk
  const lg = x.createLinearGradient(0, top - 40, 0, top + 30);
  lg.addColorStop(0, '#9a7070');
  lg.addColorStop(1, '#ffffff');
  x.fillStyle = lg;
  x.fillRect(0, 0, FB.w, FB.h);
  // the warm key on his near side, and the ground's fire coming up under his toes
  x.globalCompositeOperation = 'soft-light';
  const kg = x.createRadialGradient(ex - END.w * 0.3, top + END.w * 0.35, 0, ex - END.w * 0.3, top + END.w * 0.35, END.w * 0.8);
  kg.addColorStop(0, 'rgba(255,170,90,1)');
  kg.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = kg;
  x.fillRect(0, 0, FB.w, FB.h);
  x.globalCompositeOperation = 'screen';
  const ug = x.createLinearGradient(0, ey - 50, 0, ey + 4);
  ug.addColorStop(0, 'rgba(255,90,30,0)');
  ug.addColorStop(1, 'rgba(255,90,30,0.35)');
  x.fillStyle = ug;
  x.fillRect(0, 0, FB.w, FB.h);
  // kept to his silhouette
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(mask, 0, 0);
  x.globalCompositeOperation = 'source-over';
  // the sky's hot rim along his top and his left, the ground's red along his right and the toes' undersides
  const lit = rimLit(c, [
    { from: [-0.75, -1], col: '#ffc070', w: 5, soft: 1.6, a: 0.95 },
    { from: [0.9, 0.5], col: '#c83a1a', w: 2.5, soft: 1.4, a: 0.3 },
  ]);
  const [o2, ox] = makeCanvas(FB.w, FB.h);
  ox.drawImage(lit, 0, 0);
  // the leg fades up into the smoke
  ox.globalCompositeOperation = 'destination-out';
  const g = ox.createLinearGradient(0, 0, 0, FB.h * FADE);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.85)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ox.fillStyle = g;
  ox.fillRect(0, 0, FB.w, FB.h * FADE);
  footCache.v = o2;
  return o2;
}

/** His skeleton (bones.ts), the shin snapped off ragged where the leg burned through. */
const skelCache = C.slot<HTMLCanvasElement>();
const skelImg = () => (skelCache.v ??= footBones(footImg(), END.y - FB.y, END.w, { snap: true }));

const charCache = C.slot<{ char: HTMLCanvasElement; embers: HTMLCanvasElement }>();
const footChar = () => (charCache.v ??= charOf(footImg(), { seed: 5, form: 1.2, light: [-0.7, -0.7] }));
const skelCharCache = C.slot<{ char: HTMLCanvasElement; embers: HTMLCanvasElement }>();
/** The skeleton charred, with a hot rim along it from the fire's side and the ground's glow from under it: it has to
 *  stand off the dark ground at a phone's size. */
function skelChar(): { char: HTMLCanvasElement; embers: HTMLCanvasElement } {
  if (skelCharCache.v) return skelCharCache.v;
  const ch = charOf(skelImg(), { seed: 9, cell: 6, form: 0.8, light: [-0.7, -0.7] });
  skelCharCache.v = {
    char: rimLit(ch.char, [
      { from: [-0.8, -0.9], col: '#ffdca8', w: 2.2, soft: 0.8, a: 1 },
      { from: [0.6, 0.8], col: '#ff6a20', w: 1.8, soft: 0.8, a: 0.8 },
    ]),
    embers: ch.embers,
  };
  return skelCharCache.v;
}

// ——— the breath ———

/** The dragon that breathes on him: it swoops in from the left, brakes over his left shoulder rearing up, beating hard,
 *  and wheels away, turning back the way it came and climbing off over the top left, clear of him. Its wingbeats a
 *  loop (a whole number: seamless). */
const NEAR = { s: 1.85, beats: 17 };
/** Where it is along its flight: coming in, hanging over him, climbing away ([u, x, y, bank (− nose up)]). */
const NEAR_PATH: [number, number, number, number][] = [
  [T.swoop[0], -330, 30, 0.22],
  [T.swoop[1], 92, 104, -0.2],
  [T.breath[1], 150, 80, -0.3],
  [T.leave[1], -380, -190, 0.42],
];

/** Where the dragon is at u: its place and its body's pitch (coming in it brakes, hanging it drifts, leaving it
 *  accelerates). */
function nearAt(u: number): { x: number; y: number; bank: number; face: number } {
  const P = NEAR_PATH;
  if (u <= P[0][0]) return { x: P[0][1], y: P[0][2], bank: P[0][3], face: 1 };
  for (let i = 0; i < P.length - 1; i++) {
    const [u0, x0, y0, b0] = P[i];
    const [u1, x1, y1, b1] = P[i + 1];
    if (u > u1) continue;
    const t = (u - u0) / (u1 - u0);
    const e = i === 0 ? 1 - (1 - t) ** 2.4 : i === 1 ? t : t ** 2;
    // (leaving, it turns: edge-on, then facing back the way it came)
    return { x: x0 + (x1 - x0) * e, y: y0 + (y1 - y0) * e, bank: b0 + (b1 - b0) * sstep(0, 1, t), face: i === 2 ? 1 - 2 * sstep(0.05, 0.45, t) : 1 };
  }
  const L = P[P.length - 1];
  return { x: L[1], y: L[2], bank: L[3], face: -1 };
}

/** Its neck at u: gliding in level, rearing back (the anticipation), whipping down onto him past its aim and settling
 *  on it, tracking him while it breathes, then lifting as it climbs away. `aim` is the turn that points its jaws at him. */
function neckAt(u: number, aim: number): number {
  const rest = 0.08;
  const back = -0.85;
  if (u < T.rear[0]) return rest;
  if (u < T.rear[1]) return rest + (back - rest) * sstep(T.rear[0], T.rear[1], u);
  const whip = T.breath[0] + 0.025;
  if (u < whip) return back + (aim + 0.18 - back) * sstep(T.rear[1], whip, u);
  // (while it breathes its head works the fire over him: a slow sweep across his top and back)
  if (u < T.breath[1] - 0.02) return aim + 0.18 * (1 - sstep(whip, whip + 0.03, u)) + Math.sin((u - whip) * 70) * 0.13 * sstep(whip, whip + 0.04, u) * (1 - sstep(T.breath[1] - 0.07, T.breath[1] - 0.025, u));
  // (the fire dies and at once it lifts its head and peels away)
  return aim + (-0.45 - aim) * sstep(T.breath[1] - 0.025, T.breath[1] + 0.03, u);
}

/** The dragon over him at u, breathing at jb (0…1), its breath at phase ph: its head turned to aim every breath at
 *  him, the breath straight out of its jaws along its head. */
function nearDragon(ctx: Ctx, u: number, jb: number, ph: number): void {
  const { x: nx, y: ny, bank, face } = nearAt(u);
  if (nx < -420 || nx > 900) return;
  const beat = (u * NEAR.beats) % 1;
  const o = { face, bank };
  const neck = neckAt(u, aimNeck(nx, ny, NEAR.s, beat, o, HIT[0], HIT[1]));
  // (rearing back its jaw opens and its throat glows; breathing it's wide)
  const rear = sstep(T.rear[0], T.rear[1], u) * (1 - sstep(T.breath[0], T.breath[0] + 0.02, u));
  const jaw = Math.max(jb, rear * 0.55);
  const [mx, my] = flyerMouth(nx, ny, NEAR.s, beat, { ...o, neck });
  if (jb > 0) breath(ctx, ph, jb, [mx, my], breathDir({ ...o, neck }));
  // (lit from under by its own fire and the land's, a hot glow in its jaws)
  flyer(ctx, nx, ny, NEAR.s, beat, { ...o, neck, col: '#1a0b0a', rimCol: '#ffb050', rim: 1 + jb * 0.6, breath: 0, jaw });
  const hot = Math.max(jb, rear * 0.6);
  if (hot > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, mx, my, 30, '#ffd070', 0.7 * hot);
    glowFast(ctx, nx + 10 * NEAR.s, ny + 8 * NEAR.s, 70 * NEAR.s, '#ff7a2a', 0.18 * jb);
    ctx.restore();
  }
}
/** Where the breath strikes him, and the way its heat crosses him (from the dragon over his left shoulder). */
const HIT: [number, number] = [END.x + 4, END.y - 92];
const HEAT_DIR: [number, number] = [0.55, 0.84];

/** The breath from the jaws at `from` along `ang` (its head's line), at strength a, its phase ph (fireJet's: periodic):
 *  long enough to reach him and splash on past, whichever way the head points as it whips down. */
function breath(ctx: Ctx, ph: number, a: number, from: [number, number], ang: number): void {
  const len = Math.hypot(HIT[0] - from[0], HIT[1] - from[1]) + 70;
  // (it roars in surges: the jet swelling and thinning)
  const surge = 1 + 0.12 * Math.sin(ph * Math.PI * 2 * 3);
  fireJet(ctx, from[0], from[1], ang, len * (0.45 + 0.55 * sstep(0, 0.6, a)) * (0.96 + 0.04 * surge), 10, 170 * (0.7 + a * 0.3) * surge, ph, { a: a * 0.85, smoke: 0.6, rise: 24, n: 26 });
}

/** The fire wrapping round him where it strikes: flames along his base and licking up him, its light. */
function wrap(ctx: Ctx, ph: number, a: number): void {
  fireRow(ctx, END.x - 86, END.x + 90, END.y + 2, 70, ph, { n: 6, a: 0.6 * a, seed: 4 });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, END.x, END.y - 40, 150, '#ff7a2a', 0.14 * a);
  ctx.restore();
}

/** The smoke off the burning hanging behind him while he stands charred: dark against the burning sky, so the
 *  skeleton's lit edges stand off it; `drift` carries it off down the wind (the higher, the further). */
function pall(ctx: Ctx, a: number, drift = 0): void {
  if (a <= 0) return;
  // (billows of smoke heaped up behind him, the higher ones bigger and fainter)
  const set = billows('#140806', true);
  const a0 = ctx.globalAlpha;
  for (const [i, [dx, dy, r, k]] of [
    [-30, -70, 80, 0.9],
    [34, -90, 84, 0.9],
    [-6, -150, 96, 0.85],
    [44, -170, 90, 0.75],
    [6, -235, 110, 0.6],
    [60, -250, 100, 0.5],
  ].entries()) {
    const x = END.x + dx + drift * (1 - dy / 160);
    const y = END.y + dy;
    ctx.globalAlpha = a0 * k * a * 0.6;
    // (stretched out down the wind as it goes, thinning)
    const st = 1 + drift / 40;
    ctx.drawImage(set[i % set.length], x - r * st, y - r / Math.sqrt(st), r * 2 * st, (r * 2) / Math.sqrt(st));
  }
  ctx.globalAlpha = a0;
}

// ——— the still's moment: the payoff, the black skeleton standing in the dying fire, the dragon pulling away ———

function stillMoment(ctx: Ctx): void {
  farFires(ctx, G, FIRES, 0, { air: LT.air, scale: 1.4 });
  for (const f of FLYERS) {
    const g = glideAt(f.path, 0.1);
    flyer(ctx, g.x, g.y, g.s, 0.3, { ...f, face: g.face, bank: g.bank, breath: breathAt(f.breath, 0.1) });
  }
  // the char's smoke hanging behind him, his shadow, the skeleton with its embers lit
  pall(ctx, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(END.x + 10, END.y + 2, 82 * (END.w / 150), 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(skelChar().char, FB.x, FB.y);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(skelChar().embers, FB.x, FB.y);
  glowFast(ctx, END.x - 10, END.y - 70, 120, '#ff7a2a', 0.12);
  ctx.restore();
  wrap(ctx, 0.3, 0.32);
  // (the dragon climbing away over his right, smaller already)
  flyer(ctx, 418, 70, 1.15, 0.3, { face: 1, bank: -0.38, neck: -0.2, col: '#1a0b0a', rimCol: '#ffb050', rim: 1.1 });
}

// ——— the card ———

export const DRAGON_CARD: CardSceneSpec = {
  id: 'dragon',
  frame: 'full',
  motion: 'tilt',
  focus: { x: END.x, y: 184, r: 96 },
  textures: ['smoke', 'skin'],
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
        land(ctx, r, { x: 0, y: 0, w: W, h: H }, G, { kind: 'scorched', air: LT.air, light: [LT.x, LT.y], lightCol: LT.col, seed: 21, quiet: 6 });
        spires(ctx, r, G, { items: SPIRES, air: LT.air, lightX: LT.x, lightCol: LT.col });
      },
    },
    {
      // the still's moment (live, the top drawing plays the story instead)
      id: 'moment', stillOnly: true,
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

/** The scorch where he stood (k: how strong it is): the ground burned black in a ring, a few embers dying in it, its
 *  ash streaming off down the wind. */
function scorch(ctx: Ctx, k: number, blow: number): void {
  const x0 = END.x + 6;
  const y0 = END.y + 2;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.scale(1, 0.16);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 95);
  g.addColorStop(0, rgba('#0c0606', 0.75 * k));
  g.addColorStop(0.6, rgba('#1a0c0a', 0.5 * k));
  g.addColorStop(1, rgba('#1a0c0a', 0));
  ctx.fillStyle = g;
  ctx.fillRect(-100, -100, 200, 200);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [dx, dy, r, ph] of [
    [-40, 1, 9, 0.2],
    [-12, -2, 12, 1.7],
    [18, 0, 10, 3.1],
    [46, 2, 8, 4.4],
  ])
    glowFast(ctx, x0 + dx + blow * (20 + ph * 6), y0 + dy, r, '#ff6a1a', 0.4 * k * (1 - blow));
  ctx.restore();
}

/** His silhouette in the haze's colour (he comes out of it). */
const hazeCache = C.slot<HTMLCanvasElement>();
function hazeOf(foot: HTMLCanvasElement): HTMLCanvasElement {
  if (hazeCache.v) return hazeCache.v;
  const [c, x] = makeCanvas(foot.width, foot.height);
  x.drawImage(foot, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = mix(LT.haze, '#3a1a14', 0.35);
  x.fillRect(0, 0, c.width, c.height);
  hazeCache.v = c;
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
  // two gusts from the left: the first strips the char off him, the second (bigger) takes the skeleton; each tears
  // its pieces off from the side the wind hits first and carries them its way
  const flake = crumbler(charCv, { cell: 6, from: [-1, -0.45], wind: [WIND[0] * 300, WIND[1] * 300], life: 0.45, dust: '#3a2a26', embers: 0.18, seed: 3 });
  const dust = crumbler(canvasOf(sk.img, cw, chh), { cell: 6, from: [-1, -0.6], wind: [WIND[0] * 430, WIND[1] * 430], life: 0.5, dust: '#6a5a52', embers: 0.16, seed: 8 });
  const gustBox = { x: -40, y: 20, w: W + 80, h: END.y + 60 };
  const gust1 = gust({ box: gustBox, dir: WIND, seed: 4, streaks: 26, dust: 10, ash: 40, flakes: 26, sparks: 6, flakeCol: '#160c0a', ashCol: '#8a7a74', streakCol: '#ffd8b0' });
  const gust2 = gust({ box: gustBox, dir: WIND, seed: 9, streaks: 40, dust: 16, ash: 70, flakes: 14, sparks: 10, ashCol: '#a89890', dustCol: '#8a766c', streakCol: '#ffe0c0' });
  let g1k = 0;
  let g2k = 0;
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
      g1k = (u - T.gust1[0]) / (T.gust1[1] - T.gust1[0]);
      g2k = (u - T.gust2[0]) / (T.gust2[1] - T.gust2[0]);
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
      // (the blast leans him back; each gust rocks him on his heel)
      const lean = jb * 0.035 + gustEnv(g1k) * 0.03 + gustEnv(g2k) * 0.025;
      // the ground scorched where he stands, from the breath until the next one comes (its embers blown off by the
      // second gust); his shadow on it, then him
      const sc0 = sstep(T.burn[0], T.burn[1], u) * (1 - sstep(0.94, 0.995, u));
      if (sc0 > 0) scorch(ctx, sc0, sat(gustTravel(g2k)));
      const alpha = coming ? sstep(T.next[0], T.next[0] + 0.08, u) : 1;
      ctx.fillStyle = rgba('#000000', 0.45 * alpha * (1 - sstep(T.gust2[0] + 0.04, T.gust2[0] + 0.16, u) * (coming ? 0 : 1)));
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
      else if (u < T.gust1[0]) burnSweep(ctx, footCv, charSet, box, sstep(T.burn[0], T.burn[1], u), { dir: HEAT_DIR, glow: glow * (1 - sstep(T.burn[1], T.gust1[0], u) * 0.4) });
      else if (u < T.gust2[0] + 0.02 && !coming) {
        // the char's smoke hanging behind (the gust tearing it away), the skeleton under the char, glowing in its
        // cracks; the char stripped off it by the first gust
        pall(ctx, sstep(T.gust1[0], T.gust1[0] + 0.08, u) * (1 - sstep(T.gust2[0] - 0.02, T.gust2[0] + 0.02, u)), gustTravel(g1k) * 60);
        ctx.drawImage(sk.img, box.x, box.y, box.w, box.h);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, glow * 1.3);
        ctx.drawImage(ske.img, box.x, box.y, box.w, box.h);
        // (the char's own embers, dying as it's stripped)
        // (the skin goes over the gust's whole life, faster at its peak: you see it stripped, not cut)
        const kf = sat((gustTravel(g1k) * 0.6 + sat(g1k) * 0.4) * 1.08);
        ctx.globalAlpha = glow * (1 - kf);
        ctx.drawImage(che.img, box.x, box.y, box.w, box.h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        flake.draw(ctx, box, kf);
        // (stripped, it sheds: ash trickling off the bones and drifting down the wind, the odd spark)
        const tr = sstep(T.gust1[0] + 0.08, T.gust1[0] + 0.14, u);
        if (tr > 0)
          for (let i = 0; i < 20; i++) {
            const p = (u * 11 + i / 20) % 1;
            const hx = Math.sin(i * 91.7) * 0.5 + 0.5;
            const hy = Math.sin(i * 47.3) * 0.5 + 0.5;
            const sx = END.x - 48 + hx * 96 + p * 26;
            const sy = END.y - 190 + hy * 150 + p * p * 60;
            ctx.globalAlpha = tr * Math.sin(p * Math.PI) * 0.8;
            ctx.fillStyle = i % 5 === 0 ? '#ffa040' : '#8a7a72';
            ctx.fillRect(sx, sy, 1.6, 1.6);
          }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      // the skeleton taken by the second gust where it stood (it runs on while the next one comes out of the haze)
      if (u >= T.gust2[0] + 0.02 && u < T.gust2[1]) dust.draw(ctx, FB, sat(gustTravel(g2k) * 1.05));
      // the fire round him while it pours, and dying down on the char after
      const after = sstep(T.breath[1] - 0.04, T.breath[1], u) * (1 - sstep(T.breath[1], T.gust1[0] + 0.06, u));
      if (jb > 0 || after > 0) wrap(ctx, (u * nFire * 2) % 1, Math.max(jb, after * 0.45));
      // smoke rising off the char while it stands, bent over by the first gust
      const sm = sstep(T.breath[1] - 0.06, T.breath[1] + 0.02, u) * (1 - sstep(T.gust1[0] + 0.04, T.gust1[1] - 0.04, u));
      const bend = gustEnv(g1k) * 140;
      if (sm > 0)
        for (let i = 0; i < 6; i++) {
          const p = (u * 9 + i / 6) % 1;
          const rad = 18 + p * 50;
          ctx.globalAlpha = 0.5 * sm * Math.sin(p * Math.PI);
          ctx.drawImage(smoke[i % 4], END.x - 30 + i * 12 + p * (60 + bend) - rad, END.y - 150 - p * 160 * (1 - bend / 300) - rad, rad * 2, rad * 2);
        }
      ctx.globalAlpha = 1;
      // the gusts themselves: streaks of wind, ash, flakes and dust all blowing his way
      gust1.draw(ctx, g1k);
      gust2.draw(ctx, g2k);
      ctx.restore();
      // ——— the dragon's shadow on the ground under it as it comes in and hangs over him
      const dn = nearAt(u);
      const sha = sstep(T.swoop[0], T.swoop[1], u) * (1 - sstep(T.breath[1], T.leave[0] + 0.05, u));
      if (sha > 0) {
        const sx = dn.x + 150;
        ctx.save();
        ctx.scale(1, 0.55);
        const g = ctx.createRadialGradient(sx, 320 / 0.55, 0, sx, 320 / 0.55, 200);
        g.addColorStop(0, rgba('#0a0204', 0.42 * sha));
        g.addColorStop(1, rgba('#0a0204', 0));
        ctx.fillStyle = g;
        ctx.fillRect(sx - 320, 320 / 0.55 - 320, 640, 640);
        ctx.restore();
      }
      const flare = sstep(T.swoop[0] + 0.02, T.breath[0] + 0.02, u) * (1 - sstep(T.breath[1] - 0.02, T.breath[1] + 0.04, u));
      // ——— the dragon: in, rearing back, its head whipping down to breathe on him, climbing away
      if (u > T.swoop[0] && u < T.leave[1]) {
        ctx.save();
        ctx.translate(...k.shift(0.2));
        nearDragon(ctx, u, jb, (u * nJet) % 1);
        ctx.restore();
      }
      if (flare > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, 0, 0, 260, '#ff9a3a', 0.35 * flare);
        ctx.restore();
      }
      // embers off him, from the fire until he's dust
      const em = sstep(T.breath[0], T.breath[0] + 0.05, u) * (1 - sstep(T.gust2[0] + 0.1, T.gust2[0] + 0.18, u));
      if (em > 0) {
        ctx.globalAlpha = em;
        fx.draw(ctx, t);
        ctx.globalAlpha = 1;
      }
    },
  };
});
