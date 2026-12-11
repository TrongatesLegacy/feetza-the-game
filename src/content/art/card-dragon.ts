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
import { type FlyerSpec, breathAt, flyer, flyerMouth, glideAt } from '../../art/scene/flyers';
import { type FarFire, type Ground, farFires, farRidges, groundY, groundZ, land, scatterFires, skyLight, spires, wideSky } from '../../art/scene/world';
import { STANCES, drawFigure } from '../../art/style/figure';
import { footBones } from '../../art/scene/bones';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { bump, texture as tex } from '../../art/scene/texture';
import { registerCardScene } from '../../game/cardArt';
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

/** His foot alone, at END, its leg fading out up top (on a canvas of FB): the roster's own Bob (his toes, his nails,
 *  his jeans' hem), in this world's light. The burning sky behind and above him on the left (a hot rim along his top
 *  and that side, the warm key on his near side), his far side and his front falling into shade, the fire in the
 *  ground's cracks coming up warm under his toes; his skin's pores lit as bumps from the sky. */
let footCache: HTMLCanvasElement | null = null;
function footImg(): HTMLCanvasElement {
  if (footCache) return footCache;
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
  footCache = o2;
  return o2;
}

/** His skeleton (bones.ts), the shin snapped off ragged where the leg burned through. */
let skelCache: HTMLCanvasElement | null = null;
const skelImg = () => (skelCache ??= footBones(footImg(), END.y - FB.y, END.w, { snap: true }));

let charCache: { char: HTMLCanvasElement; embers: HTMLCanvasElement } | null = null;
const footChar = () => (charCache ??= charOf(footImg(), { seed: 5, form: 1.2, light: [-0.7, -0.7] }));
let skelCharCache: { char: HTMLCanvasElement; embers: HTMLCanvasElement } | null = null;
/** The skeleton charred, with a hot rim along it from the fire's side and the ground's glow from under it: it has to
 *  stand off the dark ground at a phone's size. */
function skelChar(): { char: HTMLCanvasElement; embers: HTMLCanvasElement } {
  if (skelCharCache) return skelCharCache;
  const ch = charOf(skelImg(), { seed: 9, cell: 6, form: 0.8, light: [-0.7, -0.7] });
  skelCharCache = {
    char: rimLit(ch.char, [
      { from: [-0.8, -0.9], col: '#ffdca8', w: 2.2, soft: 0.8, a: 1 },
      { from: [0.6, 0.8], col: '#ff6a20', w: 1.8, soft: 0.8, a: 0.8 },
    ]),
    embers: ch.embers,
  };
  return skelCharCache;
}

// ——— the breath ———

/** The dragon that breathes on him: across the top of the card from the left, low over us, nose down to him. */
const NEAR = { x0: -320, y0: 52, x1: 820, y1: 10, s: 1.85, beats: 3, bank: 0.32 };

/** The dragon over him at sp (0…1 along its swoop), breathing at `jb` (0…1), its breath at phase ph: its place,
 *  turned nose down towards him, its breath from its jaws. */
function nearDragon(ctx: Ctx, sp: number, jb: number, ph: number): void {
  // (eased: it slows over him, as it breathes)
  const e = sp < 0.5 ? 0.5 * (2 * sp) ** 0.8 : 1 - 0.5 * (2 - 2 * sp) ** 0.8;
  const nx = NEAR.x0 + (NEAR.x1 - NEAR.x0) * e;
  const ny = NEAR.y0 + (NEAR.y1 - NEAR.y0) * e + Math.sin(sp * Math.PI) * 26;
  // (its nose turns down towards him, more as it passes over)
  const bank = NEAR.bank + Math.max(0, (nx - HIT[0]) / 500) * 0.5;
  const beat = (sp * NEAR.beats) % 1;
  const [mx, my] = flyerMouth(nx, ny, NEAR.s, beat, { face: 1, bank });
  if (jb > 0) breath(ctx, ph, jb, [mx, my]);
  // (lit from under by its own fire and the land's, a hot glow in its jaws)
  flyer(ctx, nx, ny, NEAR.s, beat, { face: 1, bank, col: '#1a0b0a', rimCol: '#ffb050', rim: 1 + jb * 0.6, breath: 0, jaw: jb });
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

/** The smoke off the burning hanging behind him while he stands charred: dark against the burning sky, so the
 *  skeleton's lit edges stand off it. */
function pall(ctx: Ctx, a: number): void {
  if (a <= 0) return;
  for (const [dx, dy, r, k] of [
    [0, -80, 110, 0.95],
    [10, -160, 120, 0.9],
    [26, -240, 130, 0.6],
  ]) {
    const x = END.x + dx;
    const y = END.y + dy;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba('#140806', k * a));
    g.addColorStop(0.5, rgba('#140806', k * a * 0.6));
    g.addColorStop(1, rgba('#140806', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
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
  nearDragon(ctx, 0.7, 0, 0);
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
        // the char's smoke hanging behind, the skeleton under the char, glowing in its cracks; the char flaking off it
        pall(ctx, sstep(T.flake[0], T.flake[1], u) * (1 - sstep(T.dust[0] - 0.06, T.dust[0], u)));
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
        const g = ctx.createRadialGradient(sx, 330 / 0.55, 0, sx, 330 / 0.55, 210);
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
