// Black Hole's card (Legendary: full art, layered, tilting). The concept gate's pick (run 5, "spaghettified"): out in
// deep space a black hole hangs over the card, its accretion disc a burning ring bent up over its shadow, and the three
// toughest feet are falling in: each drifts in out of the dark, starts to stretch towards it (its toes pulled out
// first, long), and is drawn out into noodles, a strand a toe, wound round the hole along the disc, thinning and
// glowing hotter as they go, burning out in sparks at the disc's inner edge. Everyone else hangs where they are,
// stunned, stars circling them (every foot stunned).
//
// Far to near: deep space (1: stars, a nebula's haze, a dead world's night side below lit by a crescent), the black hole (0.8), the stunned feet (0.5), the feet falling in
// (0.4, live). Reduced motion: the still (one foot starting to stretch, one drawn out half way round, one nearly gone).
//
// One loop, 9 s: each of the three falls in over the whole loop, a third of a loop apart, so one is always arriving,
// one stretching and one burning out.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { dizzy } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { blackHole, nebula, planet } from '../../art/scene/space';
import { stars } from '../../art/scene/sky';
import { rimLit } from '../../art/scene/burn';
import { type SpiralOpts, ribbon, spiralAt } from '../../art/scene/warp';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';

const LOOP = 9;
/** The black hole: its centre and its shadow's radius; its disc's tilt and turn. */
const HOLE = { x: 286, y: 164, r: 62, tilt: 0.26, rot: -0.1 };

// ——— the feet ———

interface Faller {
  id: string;
  /** Where it starts round the disc (radians: 0 to the right, π/2 in front, below the hole) and how far out. */
  a0: number;
  r0: number;
  /** Its width when it arrives. */
  w: number;
  /** Where it is in its fall at the loop's start (0…1). */
  off: number;
}
/** The three toughest, falling in a third of a loop apart. */
const FALLERS: Faller[] = [
  { id: 'troll', a0: Math.PI * 0.3, r0: 225, w: 106, off: 0 },
  { id: 'harold', a0: Math.PI * 1.28, r0: 215, w: 94, off: 1 / 3 },
  { id: 'stan', a0: Math.PI * 0.74, r0: 230, w: 100, off: 2 / 3 },
];
/** The feet stunned where they hang: each frozen at its own tilt, stars circling it. */
const STUNNED = [
  { id: 'bob', x: 112, y: 352, w: 72, tilt: -0.22 },
  { id: 'tina', x: 488, y: 330, w: 66, tilt: 0.18 },
  { id: 'patty', x: 470, y: 74, w: 40, tilt: 0.3 },
];

/** Each foot's picture (its sprite): the roster's own foot, front-on, its leg fading up, lit by the disc's fire from
 *  the hole's side (a hot rim) and by starlight from the other (cool). */
const FOOT_H = 1.7;
const footCache = new Map<string, HTMLCanvasElement>();
function footImg(id: string, w: number, from: [number, number]): HTMLCanvasElement {
  const key = `${id}:${w}`;
  const got = footCache.get(key);
  if (got) return got;
  const cw = Math.round(w * 1.6);
  const ch = Math.round(w * FOOT_H);
  const [c, x] = makeCanvas(cw, ch);
  drawFigure(x, id, STANCES.struck, cw / 2, ch - w * 0.1, w, { leg: ch });
  // (the dark of space over him: the far side in shade)
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(cw * (from[0] < 0 ? 0 : 1), 0, cw * (from[0] < 0 ? 1 : 0), 0);
  g.addColorStop(0, 'rgba(255,170,90,0.18)');
  g.addColorStop(0.5, 'rgba(20,16,40,0.15)');
  g.addColorStop(1, 'rgba(12,14,40,0.5)');
  x.fillStyle = g;
  x.fillRect(0, 0, cw, ch);
  // (his leg fading up into the dark)
  x.globalCompositeOperation = 'destination-out';
  const lg = x.createLinearGradient(0, 0, 0, ch * 0.4);
  lg.addColorStop(0, 'rgba(0,0,0,1)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = lg;
  x.fillRect(0, 0, cw, ch * 0.4);
  const lit = rimLit(c, [
    { from, col: '#ffb060', w: 3, soft: 1.2, a: 0.9 },
    { from: [-from[0], -0.3], col: '#8aa8ff', w: 2, soft: 1.2, a: 0.4 },
  ]);
  footCache.set(key, lit);
  return lit;
}

/** The same picture burning: the hot colour of the disc's inner edge over its own shape. */
const hotCache = new Map<HTMLCanvasElement, HTMLCanvasElement>();
function hotOf(img: HTMLCanvasElement): HTMLCanvasElement {
  const got = hotCache.get(img);
  if (got) return got;
  const [c, x] = makeCanvas(img.width, img.height);
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = '#ffb050';
  x.fillRect(0, 0, img.width, img.height);
  hotCache.set(img, c);
  return c;
}

// ——— the fall ———

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** How far round the disc a faller has gone by k (radians from where it started): slow far out, faster as it falls. */
const TURN = Math.PI * 2.3;
/** (its toes reach the inner edge at k = 0.82; the rest, trailing, by 0.95) */
const turnAt = (k: number) => TURN * (Math.max(0, k) / 0.82) ** 1.8;
/** Where its points burn out: this far round (the disc's inner edge). */
/** How fast a faller's spiral closes: from where it starts to the disc's inner edge in one fall. */
const fallOf = (f: Faller) => Math.log(f.r0 / (HOLE.r * 1.45)) / TURN;

/** The disc's spiral for a faller. */
const spiralOf = (f: Faller): SpiralOpts => ({ x: HOLE.x, y: HOLE.y, tilt: HOLE.tilt, rot: HOLE.rot, r0: f.r0, a0: f.a0, fall: fallOf(f) });

/** The noodles a foot is drawn out into: one a toe, side by side across it (fractions of its width). */
const STRANDS = [
  [0, 0.22],
  [0.22, 0.42],
  [0.42, 0.6],
  [0.6, 0.79],
  [0.79, 1],
];

/**
 * A faller at k (0…1 through its fall): drifting in out of the dark, upright; stretching towards the hole, its toes
 * first; drawn out into noodles a toe each, wound round the disc, thinning and burning hotter as they go, and burning
 * out at its inner edge. Each point along the foot (s: 0 its toes … 1 its leg's top) has its own place in the fall,
 * the toes ahead of the heel, the heel ahead of the leg, so it stretches along the spiral.
 */
function faller(ctx: Ctx, f: Faller, k: number, img: HTMLCanvasElement, sparks: boolean): void {
  if (k <= 0 || k >= 1) return;
  const sp = spiralOf(f);
  const appear = sstep(0, 0.07, k);
  // first the whole foot stretches towards the hole, toes first, thinning (still one piece, still a foot); then it bends
  // onto the spiral and its toes part into noodles
  const pull = sstep(0.06, 0.3, k);
  const st = sstep(0.26, 0.46, k);
  const part = sstep(0.32, 0.56, k);
  const hot = hotOf(img);
  const N = 22;
  const toW = f.w;
  const toH = f.w * FOOT_H;
  ctx.save();
  ctx.globalAlpha *= appear;
  // (a shadow of the dark round it, so a pale foot stands off the bright disc)
  if (st < 0.6) {
    const b0 = spiralAt(sp, f.a0 + turnAt(k));
    const g = ctx.createRadialGradient(b0[0], b0[1], 0, b0[0], b0[1], f.w * 1.3);
    g.addColorStop(0, rgba('#05030a', 0.45 * (1 - st / 0.6)));
    g.addColorStop(1, rgba('#05030a', 0));
    ctx.fillStyle = g;
    ctx.fillRect(b0[0] - f.w * 1.3, b0[1] - f.w * 1.3, f.w * 2.6, f.w * 2.6);
  }
  // (one piece while it stretches, so it stays a foot; a noodle a toe once they part)
  const strands = part < 0.04 ? [[0, 1]] : STRANDS;
  for (let j = 0; j < strands.length; j++) {
    const [c0, c1] = strands[j];
    // (each toe's noodle lags a little differently, so they part as they go)
    const lagJ = 0.035 * Math.sin(j * 2.1 + 0.6);
    const sideJ = (c0 + c1) / 2 - 0.5;
    const pts: [number, number][] = [];
    const life: number[] = [];
    const shown: number[] = [];
    // (the toes' place: where the foot has fallen to)
    const base = spiralAt(sp, f.a0 + turnAt(k));
    const dl = Math.hypot(HOLE.x - base[0], HOLE.y - base[1]) || 1;
    const dx = (HOLE.x - base[0]) / dl;
    const dy = (HOLE.y - base[1]) / dl;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      // (its place in the fall: the toes lead, the leg trails; further apart the further it's gone)
      const lag = (0.03 + 0.09 * st) * s + lagJ * part;
      const ks = k - lag;
      const a = f.a0 + turnAt(ks);
      const onSpiral = spiralAt(sp, a);
      // (each noodle's own offset out from the hole or in towards it: they part as they go)
      const across = sideJ * toW * (0.55 + part * 0.9);
      const rx = onSpiral[0] - HOLE.x;
      const ry = onSpiral[1] - HOLE.y;
      const rl = Math.hypot(rx, ry) || 1;
      const sx = onSpiral[0] + (rx / rl) * across;
      const sy = onSpiral[1] + (ry / rl) * across;
      // stretching: the foot in a straight line, its toes reaching for the hole (its leg where it was), drawn out up to
      // three times its length and
      // narrowing (the toes, nearest, the most)
      // (no further than the disc's inner edge)
      const len = Math.min(toH * (1 + pull * 2.2), Math.max(toH, toH + dl - HOLE.r * 1.5));
      const narrow = 1 - pull * 0.45 * (1 - s * 0.6);
      const ux = base[0] - dx * toH + dx * (1 - s) * len + dy * sideJ * toW * narrow;
      const uy = base[1] - dy * toH + dy * (1 - s) * len - dx * sideJ * toW * narrow;
      pts.push([ux + (sx - ux) * st, uy + (sy - uy) * st]);
      // (how far round it has gone: past the inner edge it's burnt out)
      life.push(turnAt(ks) / TURN);
      // (behind the hole, where the disc goes round its far side, its shadow hides the strand; and nothing comes
      // closer than the disc's inner edge: there it's burnt out)
      const dc = Math.hypot(pts[i][0] - HOLE.x, pts[i][1] - HOLE.y);
      const behind = (Math.sin(a) < 0 && dc < HOLE.r * 1.06) || dc < HOLE.r * 1.12;
      shown.push(behind ? 0 : 1);
    }
    // the part not yet burnt out (from the end that went in last)
    let first = 0;
    while (first < N && life[first] >= 0.995) first++;
    if (first >= N) continue;
    const path = pts.slice(first);
    const src = { x: img.width * (0.2 + c0 * 0.6), y: 0, w: img.width * (c1 - c0) * 0.6, h: img.height * (1 - first / N) };
    const width = (s: number) => {
      const i = first + s * (N - first);
      // (thinner as it stretches, the leading end the most; a noodle once it's parted)
      const stretch = 1 + pull * 1.4 * (1 - (i / N) * 0.6) + part * 1.0 * (1 - (i / N) * 0.5);
      return ((c1 - c0) * toW * 1.02) / Math.sqrt(stretch);
    };
    const at = (s: number) => Math.min(N, Math.round(first + s * (N - first)));
    ribbon(ctx, img, src, path, { width, alpha: (s) => shown[at(s)] });
    // burning hotter towards the end that's gone furthest in
    ribbon(ctx, hot, src, path, { width, alpha: (s) => shown[at(s)] * sstep(0.55, 0.97, life[at(s)]) * 0.95 });
    // drawn out thin, each strand is a noodle: round, a line of the disc's light along it and its far edge in shade
    const tube = part;
    if (tube > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < path.length - 1; i++) {
        const s = i / (path.length - 1);
        const vis = shown[at(s)] * tube;
        if (vis <= 0) continue;
        const [ax, ay] = path[i];
        const [bx, by] = path[i + 1];
        const wd = width(s);
        // (towards the hole: lit by the disc; away from it: in shade)
        const nx = HOLE.x - (ax + bx) / 2;
        const ny = HOLE.y - (ay + by) / 2;
        const nl = Math.hypot(nx, ny) || 1;
        const ox = (nx / nl) * wd * 0.22;
        const oy = (ny / nl) * wd * 0.22;
        ctx.strokeStyle = rgba('#100818', 0.35 * vis);
        ctx.lineWidth = wd * 0.35;
        ctx.beginPath();
        ctx.moveTo(ax - ox, ay - oy);
        ctx.lineTo(bx - ox, by - oy);
        ctx.stroke();
        ctx.strokeStyle = rgba('#ffe0b0', 0.45 * vis);
        ctx.lineWidth = wd * 0.18;
        ctx.beginPath();
        ctx.moveTo(ax + ox, ay + oy);
        ctx.lineTo(bx + ox, by + oy);
        ctx.stroke();
      }
      ctx.restore();
    }
    // sparks where it burns out
    if (sparks && first > 0 && shown[first]) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const [bx, by] = path[0];
      glowFast(ctx, bx, by, 10, '#ffd080', 0.8);
      glowFast(ctx, bx, by, 3, '#ffffff', 0.9);
      ctx.restore();
    }
  }
  ctx.restore();
}

// ——— the stunned ———

function stunnedFoot(ctx: Ctx, s: (typeof STUNNED)[number], bob: number, img: HTMLCanvasElement, sway = 0): void {
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.rotate(s.tilt + sway);
  ctx.drawImage(img, -img.width / 2, -img.height + s.w * 0.1);
  ctx.restore();
}

// ——— the still ———

function stillMoment(ctx: Ctx): void {
  for (const s of STUNNED) {
    stunnedFoot(ctx, s, 0, footImg(s.id, s.w, [s.x < HOLE.x ? 1 : -1, -0.4]));
    dizzy(ctx, s.x, s.y - s.w * 1.25, s.w * 0.45, 3, 0.4);
  }
  for (const [f, k] of FALLERS.map((f, i) => [f, [0.2, 0.52, 0.8][i]] as const)) faller(ctx, f, k, fallerImg(f), true);
}

/** A faller's picture, lit from the hole's side. */
const fallerImg = (f: Faller) => {
  const p = spiralAt(spiralOf(f), f.a0);
  return footImg(f.id, f.w, [p[0] < HOLE.x ? 1 : -1, -0.6]);
};

// ——— the card ———

export const BLACKHOLE_CARD: CardSceneSpec = {
  id: 'blackhole',
  frame: 'full',
  motion: 'tilt',
  focus: { x: HOLE.x, y: 178, r: 104 },
  budget: 5.25 * 1048576,
  layers: [
    {
      // deep space: the dark, a nebula's haze in it, stars, the light bent round the hole (stars crowding at its edge)
      id: 'space',
      depth: 1,
      draw(ctx, r) {
        const g = ctx.createRadialGradient(HOLE.x, HOLE.y, 0, HOLE.x, HOLE.y, 520);
        g.addColorStop(0, '#1a0e1e');
        g.addColorStop(0.5, '#0a0818');
        g.addColorStop(1, '#04040c');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        nebula(ctx, r, { x: -40, y: -40, w: W + 80, h: H + 80 }, ['#3a1a5a', '#1a2a6a', '#5a1a3a'], 0.3, 7);
        stars(ctx, r, { x: 0, y: 0, w: W, h: H }, 260);
        // (the stars' light bent round it: a ring of them crowding its edge)
        for (let i = 0; i < 70; i++) {
          const a = r() * Math.PI * 2;
          const d = HOLE.r * (1.6 + r() ** 2 * 2.2);
          ctx.fillStyle = rgba('#e8eeff', 0.3 + r() * 0.5);
          ctx.fillRect(HOLE.x + Math.cos(a) * d, HOLE.y + Math.sin(a) * d, 1.1, 1.1);
        }
        // a dead world close by under it all, its night side towards us, a thin crescent lit by the disc's fire
        const px = 60;
        const py = 640;
        planet(ctx, r, px, py, 300, { ocean: '#2a1c1e', land: '#4a3430', land2: '#5a4238', clouds: 0.2, cloud: '#8a6a60', atmo: '#ff9a50', sunAng: Math.atan2(HOLE.y - py, HOLE.x - px), phase: -0.55, scale: 0.6, view: { x: 0, y: 320, w: W, h: H - 320 }, seed: 9 });
      },
    },
    {
      id: 'hole',
      depth: 0.8,
      draw(ctx, r) {
        blackHole(ctx, r, HOLE.x, HOLE.y, HOLE.r, { tilt: HOLE.tilt, spin: HOLE.rot });
      },
    },
    {
      // the feet: falling in, and the stunned (live, the top drawing plays them)
      id: 'moment',
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: 390 },
      draw(ctx) {
        stillMoment(ctx);
      },
    },
    ...FALLERS.map((f) => {
      const img = () => fallerImg(f);
      return { id: `f-${f.id}`, depth: 0.4, motion: 'sprite' as const, liveOnly: true, box: { x: 0, y: 0, w: img().width, h: img().height }, draw: (ctx: Ctx) => ctx.drawImage(img(), 0, 0) };
    }),
    ...STUNNED.map((s) => {
      const img = () => footImg(s.id, s.w, [s.x < HOLE.x ? 1 : -1, -0.4]);
      return { id: `s-${s.id}`, depth: 0.5, motion: 'sprite' as const, liveOnly: true, box: { x: 0, y: 0, w: img().width, h: img().height }, draw: (ctx: Ctx) => ctx.drawImage(img(), 0, 0) };
    }),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffb080', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#020208', 0.45),
};

/** A canvas of a sprite's image. */
function canvasOf(img: CanvasImageSource, w0: number, h0: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(w0, h0);
  x.drawImage(img, 0, 0, w0, h0);
  return c;
}

registerCardScene(BLACKHOLE_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  const fImg = FALLERS.map((f) => {
    const i = k.image(`f-${f.id}`);
    return canvasOf(i.img, i.box.w, i.box.h);
  });
  const sImg = STUNNED.map((s) => {
    const i = k.image(`s-${s.id}`);
    return canvasOf(i.img, i.box.w, i.box.h);
  });
  let u = 0;
  return {
    loop: LOOP,
    update(_dt, t) {
      moment.visible = k.calm;
      u = (((t / LOOP) % 1) + 1) % 1;
    },
    draw(ctx) {
      if (k.calm) return;
      // the stunned, hanging where they are, bobbing a hair, stars circling them
      ctx.save();
      ctx.translate(...k.shift(0.5));
      STUNNED.forEach((s, i) => {
        stunnedFoot(ctx, s, Math.sin(u * Math.PI * 2 + i * 2) * 3, sImg[i], Math.sin(u * Math.PI * 4 + i) * 0.05);
        dizzy(ctx, s.x, s.y - s.w * 1.25 + Math.sin(u * Math.PI * 2 + i * 2) * 3, s.w * 0.45, 3, (u * 3 + i / 3) % 1);
      });
      ctx.restore();
      // the three falling in
      ctx.save();
      ctx.translate(...k.shift(0.4));
      FALLERS.forEach((f, i) => faller(ctx, f, (u + f.off) % 1, fImg[i], true));
      ctx.restore();
    },
  };
});
