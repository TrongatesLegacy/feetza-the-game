// Thunder Peel's card (Legendary: full art, layered, tilting). The concept gate's pick (run 5, "Worthy"): the Thunder
// Peel stuck blade-first in a cleft boulder on top of a sea stack in a storm, like the sword in the stone (its icon is
// Thor's hammer). Hairy Harold, the burliest foot, has his toes clamped round its handle and strains to pull it out; it
// won't budge. The storm answers: a bolt hits the peel, the charge leaps up into Harold (an X-ray flash: his bones show
// through him) and on down the queue of feet hanging in the storm waiting their turn, each flashing in turn (a
// smack's chain: here Harold and four more), and they're blown back smoking, Harold flung up out of sight. The next one
// comes down to try.
//
// Far to near: the storm over the sea (1), the far stacks (0.9), the ridge and its queue (0.6), the summit with the
// peel in it (0.5), Harold (0.35). Live, the top drawing plays the story over the base: Harold (normal and X-ray), the
// queue (normal and X-ray), the bolt, the chain, the crackle on the peel, sweat, smoke, sparks, the storm's flash. The
// still (and reduced motion): the strike, Harold and the queue lit up to the bone, the chain between them.
//
// One loop, 7 s: Harold comes down and grips; he strains (stretching, trembling, sweating; the peel crackles); the
// strike; the chain down the queue; blown back; the queue settles, smoking; the next comes down.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, loopRate, sparkBursts } from '../../art/scene/cardLive';
import { billows, bolt, strike } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { footBones } from '../../art/scene/bones';
import { rimLit } from '../../art/scene/burn';
import { type Ground, crag, land, skyLight, spires, wideSky } from '../../art/scene/world';
import { STANCES, drawFigure } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { bump } from '../../art/scene/texture';
import { registerCardScene } from '../../game/cardArt';
import { sweatDrop } from './cardBits';
import { peel } from './cardKitchen';
import { H, W, rain } from './cardSky';

const HORIZON = 330;
const G: Ground = { horizon: HORIZON, vx: W / 2, foot: H, w: W };
const SKY = { horizon: HORIZON, kind: 'storm' as const, light: [0.22, -0.7] as [number, number] };
const LT = skyLight({ x: 0, y: 0, w: W, h: HORIZON }, SKY);
const LOOP = 7;
const w = (rate: number) => loopRate(LOOP, rate);
/** The storm's light on everything (cold, from the upper left where the bolts come down). */
const COLD = '#c8dcff';
const LIGHT: [number, number] = [-0.6, -0.8];

// ——— the stack and the summit ———

/** The sea stack: a tower of rock standing out of the storm-tossed sea, its top in the band, its cliffs falling away
 *  past the card's foot. */
const STACK: [number, number][] = (() => {
  const r = rng(17);
  // (its sides: ragged, a ledge jutting here, a bite out of it there, flaring to the sea)
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = 300 + t * 310;
    const flare = t ** 1.6;
    const jut = i === 4 ? -14 : i === 9 ? 10 : 0;
    left.push([184 - flare * 50 + (r() - 0.5) * 14 + jut, y]);
    right.push([464 + flare * 36 + (r() - 0.5) * 14 - (i === 6 ? 16 : 0), y]);
  }
  return [...left.reverse(), [200, 292], [230, 288], [262, 284], [340, 286], [392, 290], [436, 294], ...right];
})();
/** The stack's top seen past its near edge: a strip of turf and rock running back (the queue stands on it). */
const RIDGE: [number, number][] = [[340, 287], [372, 278], [420, 280], [452, 284], [478, 292], [478, 306], [340, 306]];
/** The summit boulder, its cleft at the top where the peel's blade is buried. */
const BOULDER: [number, number][] = [[214, 292], [220, 262], [238, 240], [256, 232], [270, 236], [284, 260], [300, 262], [314, 238], [332, 230], [352, 244], [364, 270], [370, 294]];

/** The peel: its blade buried in the cleft (its centre, width), its handle up and a little right. */
const PEEL = { x: 292, y: 262, w: 76, ang: -1.36, len: 96 };
const GRIP: [number, number] = [PEEL.x + Math.cos(PEEL.ang) * (PEEL.w * 0.46 + PEEL.len), PEEL.y + Math.sin(PEEL.ang) * (PEEL.w * 0.46 + PEEL.len)];

// ——— the feet ———

/** Toes clamped tight round the handle. */
const GRIPPING = { ...STANCES.rest, pose: pose({ curl: 0.9, wiggle: [0.3, -0.2, 0.25, -0.2, 0.3] }) };
/** Harold over the grip (his toes' contact at the handle's top), and his box (his leg up off the card). */
const HAROLD = { id: 'harold', x: GRIP[0] + 2, y: GRIP[1] + 30, w: 112 };
const HB = { x: HAROLD.x - 80, y: -24, w: 160, h: HAROLD.y + 14 + 24 };
/** The queue waiting their turn, hanging in the storm off to the right as the game's feet do before they drop, the
 *  next in line nearest, the rest further back along the ridge's line (smaller). */
const QUEUE = [
  { id: 'clara', x: 404, y: 214, w: 64 },
  { id: 'garlicgary', x: 462, y: 232, w: 52 },
  { id: 'patty', x: 508, y: 248, w: 42 },
  { id: 'baby', x: 540, y: 262, w: 34 },
];
const qBox = (f: (typeof QUEUE)[number]) => ({ x: f.x - f.w * 0.8, y: f.y - f.w * 2.6, w: f.w * 1.6, h: f.w * 2.7 });

/** A foot lit by the storm (a cold rim from the upper left, its far side in the dark), or its X-ray (its silhouette a
 *  cyan glow you see through, its bones white inside): on a canvas of `b` at 2 px a unit. */
function footLook(id: string, st: typeof STANCES.rest, x0: number, y0: number, fw: number, b: { x: number; y: number; w: number; h: number }, leg: number, xray: boolean): HTMLCanvasElement {
  const S = 2;
  const [c, x] = makeCanvas(Math.ceil(b.w * S), Math.ceil(b.h * S));
  x.scale(S, S);
  x.translate(-b.x, -b.y);
  drawFigure(x, id, st, x0, y0, fw, { leg });
  x.setTransform(1, 0, 0, 1, 0, 0);
  // (the leg fades up into the storm)
  const fade = (g: Ctx, cv: HTMLCanvasElement, k: number) => {
    g.globalCompositeOperation = 'destination-out';
    const fg = g.createLinearGradient(0, 0, 0, cv.height * k);
    fg.addColorStop(0, 'rgba(0,0,0,1)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fg;
    g.fillRect(0, 0, cv.width, cv.height * k);
    g.globalCompositeOperation = 'source-over';
  };
  if (!xray) {
    x.globalCompositeOperation = 'source-atop';
    // the storm's dusk over him, his far side darker
    x.fillStyle = 'rgba(30,40,70,0.26)';
    x.fillRect(0, 0, c.width, c.height);
    const sg = x.createLinearGradient(0, 0, c.width, 0);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(8,10,24,0.45)');
    x.fillStyle = sg;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-over';
    bump(x, 'skin', (m) => m.drawImage(c, 0, 0), { x: 0, y: 0, w: c.width, h: c.height }, { scale: 90, light: LIGHT, depth: 0.7, alpha: 0.3 });
    const lit = rimLit(c, [
      { from: LIGHT, col: COLD, w: 3 * S, soft: 1.5 * S, a: 0.95 },
      { from: [0.8, 0.6], col: '#3a5a8a', w: 2 * S, soft: S, a: 0.4 },
    ]);
    const [o, ox] = makeCanvas(c.width, c.height);
    ox.drawImage(lit, 0, 0);
    fade(ox, o, b.y < 0 ? 0.35 : 0.72);
    return o;
  }
  // the X-ray: the silhouette a glow of cyan with a brighter edge, the bones bright inside
  const bones = footBones(c, (y0 - b.y) * S, fw * S, { snap: false });
  const [o, ox] = makeCanvas(c.width, c.height);
  ox.drawImage(c, 0, 0);
  ox.globalCompositeOperation = 'source-in';
  ox.fillStyle = 'rgba(60,170,240,0.3)';
  ox.fillRect(0, 0, o.width, o.height);
  ox.globalCompositeOperation = 'source-over';
  const edged = rimLit(o, [
    { from: [-1, 0], col: '#8ae0ff', w: 2 * S, soft: S, a: 0.8 },
    { from: [1, 0], col: '#8ae0ff', w: 2 * S, soft: S, a: 0.8 },
    { from: [0, 1], col: '#8ae0ff', w: 1.6 * S, soft: S, a: 0.6 },
  ]);
  const [f, fx] = makeCanvas(c.width, c.height);
  fx.drawImage(edged, 0, 0);
  // the bones, white-hot with the charge
  const [bb, bx] = makeCanvas(c.width, c.height);
  bx.drawImage(bones, 0, 0);
  bx.globalCompositeOperation = 'source-atop';
  bx.fillStyle = 'rgba(235,252,255,0.8)';
  bx.fillRect(0, 0, c.width, c.height);
  fx.drawImage(bb, 0, 0);
  fade(fx, f, b.y < 0 ? 0.35 : 0.72);
  return f;
}

const haroldImg = (xray: boolean) => footLook(HAROLD.id, GRIPPING, HAROLD.x, HAROLD.y, HAROLD.w, HB, 140, xray);
const queueImg = (i: number, xray: boolean) => footLook(QUEUE[i].id, STANCES.rest, QUEUE[i].x, QUEUE[i].y, QUEUE[i].w, qBox(QUEUE[i]), 170, xray);

// ——— the bolts ———

/** Where the bolt comes from (out of the cloud, up and left), where it strikes the peel, and the chain's stops. */
const CLOUD: [number, number] = [150, -10];
const HIT: [number, number] = [GRIP[0] - 6, GRIP[1] + 40];
const chainStops = (): [number, number][] => [[HAROLD.x, HAROLD.y - HAROLD.w * 0.5], ...QUEUE.map((f) => [f.x, f.y - f.w * 0.55] as [number, number])];

/** The strike and the chain at strength a (frame `seed` for its jags: a live bolt flickers). `n`: how far down the
 *  queue the chain has gone (0…5). */
function zap(ctx: Ctx, seed: number, a: number, n: number, strikeA: number): void {
  if (a <= 0) return;
  const r = rng(seed);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = 'lighter';
  if (strikeA > 0) {
    ctx.globalAlpha = a * strikeA;
    bolt(ctx, r, CLOUD[0], CLOUD[1], HIT[0], HIT[1], { w: 4, forks: 4, glow: 1 });
    strike(ctx, r, HIT[0], HIT[1], 20);
    ctx.globalAlpha = a;
  }
  const st = chainStops();
  let from: [number, number] = HIT;
  for (let i = 0; i < Math.min(n, st.length); i++) {
    const to = st[i];
    bolt(ctx, r, from[0], from[1], to[0], to[1], { w: 2.4 - i * 0.3, forks: 1, glow: 0.8, amp: 10 });
    glowFast(ctx, to[0], to[1], 40 - i * 5, '#4cc9f0', 0.5);
    from = to;
  }
  ctx.restore();
}

/** The crackle crawling over the peel (strength a, frame seed). */
function crackle(ctx: Ctx, seed: number, a: number): void {
  if (a <= 0) return;
  const r = rng(seed);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const t0 = r() * 0.8;
    const t1 = t0 + 0.12 + r() * 0.15;
    const at = (t: number): [number, number] => [PEEL.x + (GRIP[0] - PEEL.x) * t + (r() - 0.5) * 10, PEEL.y - 8 + (GRIP[1] - PEEL.y + 8) * t];
    const [ax, ay] = at(t0);
    const [bx, by] = at(t1);
    bolt(ctx, r, ax, ay, bx, by, { w: 1.2, forks: 1, glow: 0.6, amp: 6 });
  }
  glowFast(ctx, PEEL.x, PEEL.y - 14, 50, '#4cc9f0', 0.3);
  ctx.restore();
}

// ——— the timeline ———

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const T = { grip: 0.1, strike: 0.46, chain: 0.5, blown: 0.62, gone: 0.72 };
/** His heaves between the grip and the strike: three pulls, each harder, a stretch up and a sag back. */
const heaveAt = (u: number): number => {
  const k = (u - T.grip - 0.02) / (T.strike - T.grip - 0.02);
  if (k <= 0 || k >= 1) return 0;
  const p = k * 3;
  const i = Math.floor(p);
  const f = p - i;
  return Math.sin(f * Math.PI) ** 0.7 * (0.6 + i * 0.2);
};

// ——— the card ———

export const MJOLNIR_CARD: CardSceneSpec = {
  id: 'mjolnir',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 330, y: 186, r: 100 },
  textures: ['stone', 'wood', 'skin'],
  budget: 5.5 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      box: { x: 0, y: 0, w: W, h: HORIZON + 12 },
      draw(ctx, r) {
        wideSky(ctx, r, { x: 0, y: 0, w: W, h: HORIZON }, SKY);
      },
    },
    {
      id: 'sea',
      depth: 0.9,
      box: { x: 0, y: 200, w: W, h: H - 200 },
      draw(ctx, r) {
        land(ctx, r, { x: 0, y: 0, w: W, h: H }, G, { kind: 'sea', col: '#0e1c28', air: LT.air, light: [LT.x, LT.y], lightCol: COLD });
        spires(ctx, r, G, { items: [{ u: -1.1, z: 5, h: 520, w: 170 }, { u: 0.9, z: 9, h: 640, w: 200 }, { u: -0.2, z: 16, h: 700, w: 240 }], air: LT.air, lightX: 100, lightCol: COLD, col: '#10141c' });
      },
    },
    {
      id: 'stack',
      depth: 0.55,
      box: { x: 0, y: 90, w: W, h: H - 90 },
      draw(ctx, r) {
        crag(ctx, r, STACK, { col: '#38342e', light: LIGHT, lightCol: COLD, wet: 0.8, facet: 24, strata: 22, dip: 0.05, edgeX: 336 });
        crag(ctx, r, RIDGE, { col: '#2e3a34', light: LIGHT, lightCol: COLD, wet: 0.6, facet: 10, air: LT.air, depth: 0.2 });
        // the rain
        rain(ctx, r, { x: 0, y: 0, w: W, h: H }, 260, COLD);
      },
    },
    // the peel in the cleft (apart: it trembles as he heaves), the boulder round its buried blade
    { id: 'peel', depth: 0.5, motion: 'sprite', box: { x: PEEL.x - 50, y: GRIP[1] - 16, w: 100, h: PEEL.y + 46 - GRIP[1] }, draw: (ctx, r) => peel(ctx, r, PEEL.x, PEEL.y, PEEL.w, PEEL.ang, PEEL.len, 1) },
    {
      id: 'summit',
      depth: 0.5,
      box: { x: 200, y: 222, w: 360, h: 120 },
      draw(ctx, r) {
        crag(ctx, r, BOULDER, { col: '#30363e', light: LIGHT, lightCol: COLD, wet: 0.9, facet: 12 });
      },
    },
    { id: 'harold', depth: 0.35, motion: 'sprite', liveOnly: true, box: HB, draw: (ctx) => ctx.drawImage(haroldImg(false), HB.x, HB.y, HB.w, HB.h) },
    { id: 'haroldX', depth: 0.35, motion: 'sprite', blend: 'lighter', box: HB, draw: (ctx) => ctx.drawImage(haroldImg(true), HB.x, HB.y, HB.w, HB.h) },
    ...QUEUE.flatMap((f, i) => [
      { id: `q${i}`, depth: 0.6, motion: 'sprite' as const, liveOnly: true, box: qBox(f), draw: (ctx: Ctx) => ctx.drawImage(queueImg(i, false), qBox(f).x, qBox(f).y, qBox(f).w, qBox(f).h) },
      { id: `qX${i}`, depth: 0.6, motion: 'sprite' as const, blend: 'lighter' as const, box: qBox(f), draw: (ctx: Ctx) => ctx.drawImage(queueImg(i, true), qBox(f).x, qBox(f).y, qBox(f).w, qBox(f).h) },
    ]),
    // the still's strike and chain (live, the top drawing flickers them)
    { id: 'zap', stillOnly: true, depth: 0.4, motion: 'sprite', blend: 'lighter', box: { x: 100, y: 0, w: 430, h: 330 }, draw: (ctx) => zap(ctx, 3, 1, 5, 1) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.06, '#b8c8ff', 0.05, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.5, '#04060c', 0.5),
};

registerCardScene(MJOLNIR_CARD, (k) => {
  const harold = k.sprite('harold');
  const haroldX = k.sprite('haroldX');
  const zapS = k.sprite('zap');
  const peelS = k.sprite('peel');
  peelS.pivot = [PEEL.x, PEEL.y];
  const queue = QUEUE.map((f, i) => {
    const n = k.sprite(`q${i}`);
    const x = k.sprite(`qX${i}`);
    for (const s of [n, x]) s.pivot = [f.x, f.y];
    return { f, n, x };
  });
  for (const s of [harold, haroldX]) s.pivot = [HAROLD.x, HAROLD.y];
  const sparks = sparkBursts({ col: '#bff4ff', gravity: 260 });
  const fx = liveAll(sparks);
  const smoke = billows('#3a4048', true);
  let u = 0;
  let fired = -1;
  const place = (t: number) => {
    u = k.calm ? T.chain + 0.1 : (((t / LOOP) % 1) + 1) % 1;
    zapS.visible = k.calm;
    // Harold: down out of the storm onto the grip, straining (stretching, trembling), lit up, flung up and away
    const drop = 1 - sstep(0, T.grip, u);
    const strain = sstep(T.grip, T.strike, u) * (1 - sstep(T.strike, T.strike + 0.02, u));
    const heave = heaveAt(u);
    const tremble = k.calm ? 0 : Math.sin(t * w(60)) * 2.2 * heave;
    const flung = sstep(T.blown, T.gone, u);
    const hy = -drop * 260 - flung * 360 - heave * 9;
    // the peel shudders with him, budging nothing
    peelS.rotation = k.calm ? 0 : Math.sin(t * w(53)) * 0.012 * heave;
    peelS.y = -heave * 1.2;
    for (const s of [harold, haroldX]) {
      s.x = tremble;
      s.y = hy;
      s.scaleY = 1 + heave * 0.12 + strain * 0.02 + (u < T.grip + 0.03 ? Math.sin(sat((u - T.grip + 0.02) / 0.05) * Math.PI) * -0.08 : 0);
      s.scaleX = 1 - heave * 0.05;
      s.rotation = flung * 0.5;
    }
    const xr = (i: number) => {
      // (each lit up in turn as the chain reaches it, flickering, gone as they're blown back)
      const at = T.strike + 0.012 + i * 0.022;
      const on = sstep(at, at + 0.01, u) * (1 - sstep(T.blown - 0.01, T.blown + 0.04, u));
      return on * (k.calm ? 1 : 0.75 + 0.25 * Math.sin(t * w(90) + i));
    };
    haroldX.alpha = xr(0);
    harold.alpha = 1 - haroldX.alpha * 0.6;
    queue.forEach((q, i) => {
      const a = xr(i + 1);
      q.x.alpha = a;
      q.n.alpha = 1 - a * 0.6;
      // blown back: tipped over and hopping back, then settling, smoking
      const kb = sstep(T.blown, T.blown + 0.05, u) * (1 - sstep(T.gone + 0.05, 0.95, u));
      const hop = Math.sin(sat((u - T.blown) / 0.14) * Math.PI) * q.f.w * 0.9;
      for (const s of [q.n, q.x]) {
        s.rotation = kb * (0.6 - i * 0.06);
        s.x = kb * q.f.w * 0.45;
        s.y = -hop;
      }
    });
  };
  place(0);
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      place(t);
      // sparks thrown off the peel at the strike (once a loop; the same sparks every loop, so it repeats exactly)
      const loopN = Math.floor(t / LOOP);
      if (!k.calm && u > T.strike && fired !== loopN) {
        fired = loopN;
        sparks.fire(HIT[0], HIT[1], 26, 0, Math.PI, rng(4417));
        // (thrown at the strike itself, not at this frame a moment after it: on their way by as long as it's been)
        sparks.update((u - T.strike) * LOOP);
      }
    },
    draw(ctx, t) {
      if (k.calm) return;
      // (the flicker's frames counted from the loop's start, so its crackle and bolts are the same every loop; each
      // centred on its moment and counted round the loop's 168, so the loop point falls mid-frame on frame 0)
      const frame = Math.floor((((t % LOOP) + LOOP) % LOOP) * 24 + 0.5) % (LOOP * 24);
      // the storm's flash over everything at the strike, and now and then far off
      const flash = Math.exp(-(((u - T.strike) / 0.012) ** 2)) + 0.35 * Math.exp(-(((u - 0.86) / 0.01) ** 2)) + 0.25 * Math.exp(-(((u - 0.2) / 0.008) ** 2));
      if (flash > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba('#6a7aa8', 0.35 * Math.min(1, flash));
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(...k.shift(0.45));
      // the crackle on the peel: faint and fitful while he strains, wild after the strike
      const cr = 0.25 + 0.25 * Math.sin(t * w(7)) ** 2 + sstep(T.strike, T.strike + 0.01, u) * (1 - sstep(T.blown, 0.9, u)) * 0.8;
      if ((frame >> 1) % 3 !== 0) crackle(ctx, frame, cr);
      // the strike and the chain running down the queue
      const zt = u - T.strike;
      if (zt > 0 && u < T.blown + 0.03) {
        const n = Math.min(5, Math.floor(zt / 0.022) + 1);
        zap(ctx, frame, 1 - sstep(T.blown - 0.01, T.blown + 0.03, u), n, 1 - sstep(T.strike + 0.04, T.strike + 0.09, u));
        // its light on the summit and the stack's top
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, HIT[0], HIT[1] + 40, 160, '#6ab8ff', 0.25 * (1 - sstep(T.strike + 0.02, T.blown, u)));
        ctx.globalCompositeOperation = 'source-over';
      }
      // grit shaken off the cleft as he heaves
      const hv = heaveAt(u);
      if (hv > 0.3)
        for (let i = 0; i < 6; i++) {
          const p = (u * 23 + i / 6) % 1;
          ctx.fillStyle = rgba('#8a8478', hv * (1 - p));
          ctx.fillRect(PEEL.x - 18 + i * 7 + Math.sin(i * 3) * 4, PEEL.y - 22 + p * p * 60, 1.6, 1.6);
        }
      // sweat flying off Harold as he strains
      const strain = sstep(T.grip, T.strike, u) * (1 - sstep(T.strike, T.strike + 0.02, u));
      if (strain > 0.2)
        for (let i = 0; i < 3; i++) {
          const p = (u * 9 + i / 3) % 1;
          const side = i % 2 ? 1 : -1;
          ctx.globalAlpha = strain * Math.sin(p * Math.PI);
          sweatDrop(ctx, HAROLD.x + side * (HAROLD.w * 0.42 + p * 26), HAROLD.y - HAROLD.w * 0.7 + p * p * 40, 3.4, side > 0 ? 0.4 + p : Math.PI - 0.4 - p);
        }
      ctx.globalAlpha = 1;
      // smoke off the queue after the jolt
      const sm = sstep(T.blown, T.blown + 0.04, u) * (1 - sstep(0.85, 0.99, u));
      if (sm > 0)
        QUEUE.forEach((f, i) => {
          for (let j = 0; j < 2; j++) {
            const p = (u * 4 + j / 2 + i * 0.13) % 1;
            const rad = f.w * (0.25 + p * 0.5);
            ctx.globalAlpha = 0.7 * sm * Math.sin(p * Math.PI);
            ctx.drawImage(smoke[(i + j) % 4], f.x - rad + p * 18, f.y - f.w * 1.3 - p * 50 - rad, rad * 2, rad * 2);
          }
        });
      ctx.globalAlpha = 1;
      fx.draw(ctx, t);
      ctx.restore();
    },
  };
});
