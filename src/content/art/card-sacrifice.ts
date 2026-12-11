// Sacrifice's card (Legendary: full art, layered, tilting): the breakwater (run 10's concept gate, S2). A beach at
// sunset, the sun going down into the sea behind; Surf's Up Sully's foot stands planted in the surf at the waterline
// (as the game draws him: toes to us), and in his lee on the sand a sandcastle flies a pizza-slice flag. A swell rises
// out of the sea behind him, lit through by the low sun, its lip curling; it breaks on his foot (his toes clench) and
// spray bursts up and over, foam rushing up the sand on both sides. The spray that falls on the castle never lands:
// it runs off a dome of light that flares over it (a shield), and the castle stays dry. Then the castle grows: sand
// streams up off the wet beach into its two broken turrets and they rise again, the flag lifting (every pizza regrows
// slices and gains a shield each wave; he's the one who takes the wave). The foam slides back down the gleaming sand;
// the turrets' fresh sand dries and slumps as the next swell comes. Far to near: the sky and the sun (depth 1), the
// sea (0.85), the beach and its reflections (0.6), the castle (0.5), the foot, the wave, the spray and the shield (the
// top drawing, 0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { type PathFn, type R, SPLIT, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { foamLace, sand, water } from '../../art/scene/materials';
import { cirrus, cloud, sun } from '../../art/scene/sky';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { MATERIALS, type Material } from '../../art/style/materials';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('sacrifice');

const W = 560;
const H = 600;
const LOOP = 8;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The horizon, the sun on it, the waterline (the sea's edge on the sand). */
const HZ = 172;
const SUN = { x: 196, y: 150 };
const SHORE = 262;
/** Sully's foot: its sole's contact (in the surf, just above the waterline), its width. */
const FOOT_ID = 'surfsully';
const FOOT = { x: 356, y: 266, w: 132 };
/** The castle: its base's middle on the sand, its width. */
const CASTLE = { x: 214, y: 344, w: 214 };
const SAND = '#d8a870';
const SAND_LIT = '#ffcf8a';
const SAND_SHADE = '#7a5a78';

// ——— the beats (seconds into the 8 s loop) ———
const T = { swell0: 1.2, crest: 2.7, hit: 3.0, foamTop: 3.9, shield0: 3.25, shield1: 4.2, grow0: 4.3, grow1: 5.9, back1: 6.9, slump0: 7.25 };

// ——— the sky and the sun ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#3a4a8a');
  g.addColorStop(0.35, '#a85a8a');
  g.addColorStop(0.7, '#f08a5a');
  g.addColorStop(1, '#ffc078');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 2);
  cirrus(ctx, r, { x: 0, y: 10, w: W, h: 70 }, '#ffd0b0', 0.35, -0.05, 14);
  // bars of cloud low along the horizon, lit from below by the sun; a few heaps higher up catching it pink
  for (const [x, y, cw, ch, kind] of [
    [90, 128, 190, 16, 'stratus'],
    [430, 120, 230, 18, 'stratus'],
    [300, 98, 160, 12, 'stratus'],
    [470, 70, 150, 40, 'cumulus'],
    [60, 60, 120, 30, 'cumulus'],
  ] as const) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#ffd6a0', body: '#c47a8a', shadow: '#6a4a7a', sunX: SUN.x, sunY: SUN.y, rim: 0.9, kind, a: 0.9 });
  }
  sun(ctx, SUN.x, SUN.y, 22, { disc: '#fff6dc', glow: '#ffb060', a: 0.9, bloom: 10, squash: 0.55, clipY: HZ });
  // (the haze along the sea's edge)
  const hg = ctx.createLinearGradient(0, HZ - 40, 0, HZ + 2);
  hg.addColorStop(0, rgba('#ffd8a0', 0));
  hg.addColorStop(1, rgba('#ffd8a0', 0.45));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HZ - 40, W, 42);
}

// ——— the sea ———

function sea(ctx: Ctx, r: R): void {
  water(ctx, r, 0, W, HZ, SHORE + 8, {
    far: '#e8a078',
    deep: '#3a6a7a',
    near: '#2a7a80',
    sky: '#ffcf98',
    skyA: 0.55,
    swells: 7,
    crest: '#ffd8a8',
    ripples: 160,
    ripple: '#ffe0b0',
    glitterX: SUN.x,
    glitter: '#ffe6b0',
    glitterA: 0.8,
    glitterW: 150,
    seed: 12,
  });
}

// ——— the beach: wet sand, its reflections, the foam's old lines ———

/** The foot's and the castle's reflection in the wet sand: painted into the beach (they hold still). */
function beach(ctx: Ctx, r: R): void {
  sand(ctx, r, { x: 0, y: SHORE - 4, w: W, h: H - SHORE + 4 }, SAND, { light: SAND_LIT, shadow: SAND_SHADE, ripples: 40, sparkle: 0.4, seed: 7 });
  // the wet band: darker, glossy, the sky in it (the sunset's colours laid along it, brightest under the sun)
  ctx.save();
  const wg = ctx.createLinearGradient(0, SHORE, 0, 470);
  wg.addColorStop(0, rgba('#4a3040', 0.55));
  wg.addColorStop(0.5, rgba('#5a3a48', 0.35));
  wg.addColorStop(1, rgba('#5a3a48', 0));
  ctx.fillStyle = wg;
  ctx.fillRect(0, SHORE, W, 470 - SHORE);
  ctx.globalCompositeOperation = 'lighter';
  const sg = ctx.createLinearGradient(0, SHORE, 0, 520);
  sg.addColorStop(0, rgba('#ff9a6a', 0.32));
  sg.addColorStop(0.5, rgba('#a85a8a', 0.16));
  sg.addColorStop(1, rgba('#3a4a8a', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, SHORE, W, 520 - SHORE);
  // the sun's path down the wet sand, broken by the sand's ripples
  ctx.translate(SUN.x, SHORE + 10);
  ctx.scale(0.55, 2.6);
  glowFast(ctx, 0, 40, 60, '#ffd090', 0.35);
  ctx.restore();
  // the reflections: the foot and the castle upside down in the wet sand, fading with the distance from what casts
  // them, broken by the sand's ripples into wavering slices
  const fr = footRest();
  const cs = castleImg();
  const [rc, rx] = makeCanvas(W, H);
  rx.save();
  rx.translate(0, SHORE * 2 + 8);
  rx.scale(1, -1);
  drawLitFoot(rx, fr, STANCES.rest, FOOT.x, FOOT.y, FOOT.w);
  rx.restore();
  rx.globalCompositeOperation = 'destination-in';
  const fg = rx.createLinearGradient(0, SHORE, 0, SHORE + 170);
  fg.addColorStop(0, 'rgba(0,0,0,1)');
  fg.addColorStop(1, 'rgba(0,0,0,0)');
  rx.fillStyle = fg;
  rx.fillRect(0, 0, W, H);
  rx.globalCompositeOperation = 'source-over';
  rx.save();
  rx.translate(0, CASTLE.y * 2 + 4);
  rx.scale(1, -1);
  rx.globalAlpha = 0.9;
  rx.drawImage(cs.c, cs.box.x, cs.box.y, cs.box.w, cs.box.h);
  rx.restore();
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.filter = 'blur(1.2px)';
  for (let y = SHORE; y < H; y += 3) {
    const dx = Math.sin(y * 0.35) * (1 + (y - SHORE) * 0.012) + Math.sin(y * 0.09) * 1.5;
    ctx.drawImage(rc, 0, y, W, 3, dx, y, W, 3);
  }
  ctx.restore();
  // the old high-water lines of foam, and the swash's lace just at the sea's edge
  for (const [y, a, seed] of [
    [SHORE + 10, 0.7, 3],
    [SHORE + 46, 0.35, 5],
    [SHORE + 104, 0.22, 9],
  ] as const) {
    foamLace(ctx, r, (x) => y + Math.sin(x * 0.03 + seed) * 4 + Math.sin(x * 0.011) * 6, 0, W, 6 + (y - SHORE) * 0.05, { a, col: '#fff2e0', shadow: '#5a3a48', seed });
  }
  // ripple marks the tide left: long wavy ridges, lit on their sea side, shadowed on ours, wider apart nearer us
  for (let j = 0; j < 22; j++) {
    const v = (j + 0.5) / 22;
    const y = SHORE + 60 + v ** 1.5 * (H - SHORE - 50);
    const amp = 2 + v * 5;
    const ph = r() * 6;
    for (const [dy, col, al] of [
      [-1.2, '#ffd8a8', 0.14],
      [1.4, '#4a2a3a', 0.13],
    ] as const) {
      ctx.strokeStyle = rgba(col, al);
      ctx.lineWidth = 0.8 + v * 1.6;
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 8) {
        const yy = y + dy * (1 + v) + Math.sin(x * (0.05 - v * 0.03) + ph) * amp;
        x < 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }
  // shells and pebbles, their shadows long towards us (the sun's low behind them)
  for (let i = 0; i < 26; i++) {
    const y = SHORE + 30 + r() ** 0.7 * (H - SHORE - 40);
    const x = r() * W;
    const s = 1.5 + ((y - SHORE) / (H - SHORE)) * 5;
    groundShadow(ctx, x + s * 0.2, y + s * 0.8, s * 0.8, s * 0.4, 0.3, '#3a2030', 1.4);
    ctx.fillStyle = mix(r() < 0.5 ? '#f4e2d0' : '#a88a7a', '#ff9a6a', 0.15);
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.6, r() * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffe0b0', 0.6);
    ctx.beginPath();
    ctx.ellipse(x - s * 0.2, y - s * 0.3, s * 0.4, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // calmer under the text: the near sand soft and dim
  const ng = ctx.createLinearGradient(0, 420, 0, H);
  ng.addColorStop(0, rgba('#2a1a2a', 0));
  ng.addColorStop(1, rgba('#2a1a2a', 0.45));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 420, W, H - 420);
}

// ——— the castle ———

const SANDMAT: Material = { ...MATERIALS.stone, name: 'Sand', tex: 'grain', texA: 0.55, texScale: 1.1, specA: 0.02, ramp: 0.65 };
/** The castle's parts (in card units): the keep, the wall, the two turrets (left, right), each a box and a path. */
const CB = (() => {
  const x = CASTLE.x;
  const y = CASTLE.y;
  const cw = CASTLE.w;
  return {
    wall: { x: x - cw * 0.5, y: y - 54, w: cw, h: 54 },
    keep: { x: x - 36, y: y - 128, w: 72, h: 128 },
    tl: { x: x - cw * 0.5 - 10, y: y - 102, w: 46, h: 102 },
    tr: { x: x + cw * 0.5 - 36, y: y - 102, w: 46, h: 102 },
  };
})();
/** A turret's top: how much of it stands above the broken stump (its regrown part). */
const TOP_H = 30;

/** A drip-sand tower: a slightly tapered column with bucket-mould rings and a crenellated top. */
function towerPath(b: { x: number; y: number; w: number; h: number }, cren = 3): PathFn {
  return (c) => {
    c.beginPath();
    const tp = 3;
    c.moveTo(b.x, b.y + b.h);
    c.lineTo(b.x + tp, b.y + 6);
    const cw = (b.w - tp * 2) / (cren * 2 - 1);
    for (let i = 0; i < cren * 2 - 1; i++) {
      const xx = b.x + tp + i * cw;
      const up = i % 2 === 0;
      c.lineTo(xx, up ? b.y : b.y + 6);
      c.lineTo(xx + cw, up ? b.y : b.y + 6);
    }
    c.lineTo(b.x + b.w - tp, b.y + 6);
    // (its sides a little lumpy, as packed sand is)
    for (let y = b.y + 10; y < b.y + b.h; y += 7) c.lineTo(b.x + b.w - tp * (1 - (y - b.y) / b.h) + Math.sin(y * 1.3 + b.x) * 0.9, y);
    c.lineTo(b.x + b.w, b.y + b.h);
    for (let y = b.y + b.h - 4; y > b.y + 8; y -= 7) c.lineTo(b.x + tp * (1 - (y - b.y) / b.h) + Math.sin(y * 1.7 + b.w) * 0.9, y);
    c.closePath();
  };
}

/** Sand modelled: its form lit from behind (the sun low beyond it, so its faces towards us in the sky's cool light, a
 *  hot rim along its top and its left), bucket rings, grains. */
function sandSolid(ctx: Ctx, path: PathFn, b: { x: number; y: number; w: number; h: number }, r: R): void {
  solid(ctx, path, b, SANDMAT, '#c89a70', { form: 0.6, line: 1.1, ink: '#6a3a3a' });
  ctx.save();
  path(ctx);
  ctx.clip();
  // round: a column of sand turning from the sun on its left into the shade on its right
  const hg = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
  hg.addColorStop(0, rgba('#ffc890', 0.3));
  hg.addColorStop(0.35, rgba('#ffc890', 0));
  hg.addColorStop(0.7, rgba('#4a2a4a', 0.12));
  hg.addColorStop(1, rgba('#3a1a3a', 0.4));
  ctx.fillStyle = hg;
  ctx.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
  // the cool front (backlit), warm along the top
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, rgba('#ffc890', 0.35));
  g.addColorStop(0.25, rgba('#8a6a8a', 0.12));
  g.addColorStop(1, rgba('#5a3a5a', 0.3));
  ctx.fillStyle = g;
  ctx.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
  // bucket rings: a shadowed groove and a lit lip, every so often
  for (let y = b.y + 14; y < b.y + b.h - 4; y += 11 + r() * 4) {
    ctx.strokeStyle = rgba('#4a2a3a', 0.35);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(b.x, y);
    ctx.quadraticCurveTo(b.x + b.w / 2, y + 2.5, b.x + b.w, y);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd8a8', 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.x, y - 1.4);
    ctx.quadraticCurveTo(b.x + b.w / 2, y + 1.1, b.x + b.w, y - 1.4);
    ctx.stroke();
  }
  // grains: specks of light and dark
  for (let i = 0; i < (b.w * b.h) / 18; i++) {
    ctx.fillStyle = r() < 0.5 ? rgba('#fff0d0', 0.3) : rgba('#4a2a3a', 0.25);
    ctx.fillRect(b.x + r() * b.w, b.y + r() * b.h, 0.9, 0.9);
  }
  ctx.restore();
  // the sun's rim: hot gold along its left and top edges
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffc070', 0.5);
  ctx.lineWidth = 1.6;
  path(ctx);
  ctx.clip();
  ctx.translate(1.2, 1.4);
  path(ctx);
  ctx.stroke();
  ctx.restore();
}

/** The castle without its turrets' tops (they're broken off; the live code grows them back), painted once. */
const castleC = C.slot<{ c: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number } }>();
function castleImg(): { c: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number } } {
  if (castleC.v) return castleC.v;
  const box = { x: CASTLE.x - CASTLE.w * 0.5 - 30, y: CASTLE.y - 200, w: CASTLE.w + 60, h: 214 };
  const [c, x] = makeCanvas(box.w, box.h);
  x.translate(-box.x, -box.y);
  const r = rng(31);
  // its shadow on the sand, long towards us
  groundShadow(x, CASTLE.x + 10, CASTLE.y + 4, CASTLE.w * 0.6, 8, 0.6, '#3a2030', 1.2);
  // (its foot darker where the damp sand wicks up into it)
  x.fillStyle = rgba('#3a2030', 0.35);
  x.beginPath();
  x.ellipse(CASTLE.x, CASTLE.y, CASTLE.w * 0.56, 5, 0, 0, Math.PI * 2);
  x.fill();
  // the turrets' stumps (broken: ragged tops), the wall, the keep
  for (const t of [CB.tl, CB.tr]) {
    const stump = { x: t.x, y: t.y + TOP_H, w: t.w, h: t.h - TOP_H };
    sandSolid(x, stumpPath(stump), stump, r);
  }
  sandSolid(x, towerPath(CB.wall, 5), CB.wall, r);
  sandSolid(x, towerPath(CB.keep, 3), CB.keep, r);
  // the gate: a dark arch
  x.fillStyle = '#3a2030';
  x.beginPath();
  x.moveTo(CASTLE.x - 9, CASTLE.y);
  x.lineTo(CASTLE.x - 9, CASTLE.y - 14);
  x.arc(CASTLE.x, CASTLE.y - 14, 9, Math.PI, 0);
  x.lineTo(CASTLE.x + 9, CASTLE.y);
  x.fill();
  // drip-sand blobs down the keep's corners, a few shells pressed in
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const yy = CB.keep.y + 10 + r() * 50;
    x.fillStyle = mix('#c89a70', '#ffc890', r() * 0.4);
    x.beginPath();
    x.ellipse(CASTLE.x + side * 24, yy, 3.5, 4.5, 0, 0, Math.PI * 2);
    x.fill();
  }
  for (const [sx, sy] of [
    [CASTLE.x - 40, CASTLE.y - 16],
    [CASTLE.x + 44, CASTLE.y - 20],
    [CASTLE.x + 6, CASTLE.y - 52],
  ]) {
    x.fillStyle = '#f4e0d0';
    x.beginPath();
    x.ellipse(sx, sy, 3, 2.2, 0.3, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = rgba('#a87a7a', 0.6);
    x.lineWidth = 0.6;
    x.stroke();
  }
  // the flagpole (a stick of driftwood) on the keep; the flag is the live code's (it flutters)
  x.strokeStyle = '#6a4a3a';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(CASTLE.x + 2, CB.keep.y + 2);
  x.lineTo(CASTLE.x + 3, CB.keep.y - 44);
  x.stroke();
  return (castleC.v = { c, box });
}

/** A turret's broken stump: ragged across the top. */
function stumpPath(b: { x: number; y: number; w: number; h: number }): PathFn {
  return (c) => {
    c.beginPath();
    c.moveTo(b.x, b.y + b.h);
    c.lineTo(b.x + 1, b.y + 5);
    c.lineTo(b.x + b.w * 0.25, b.y + 1);
    c.lineTo(b.x + b.w * 0.45, b.y + 6);
    c.lineTo(b.x + b.w * 0.7, b.y);
    c.lineTo(b.x + b.w - 1, b.y + 4);
    c.lineTo(b.x + b.w, b.y + b.h);
    c.closePath();
  };
}

/** A turret's top (the part that grows back), painted once a side; its foot at the stump's top. */
const topsC = C.map<number, HTMLCanvasElement>();
function topImg(i: number): HTMLCanvasElement {
  const got = topsC.get(i);
  if (got) return got;
  const t = i ? CB.tr : CB.tl;
  const b = { x: t.x, y: t.y, w: t.w, h: TOP_H + 6 };
  const [c, x] = makeCanvas(b.w + 4, b.h + 2);
  x.translate(-b.x + 2, -b.y + 1);
  sandSolid(x, towerPath(b, 2), b, rng(40 + i));
  // (fresh sand: darker, wet, glinting)
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba('#5a3a3a', 0.18);
  x.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
  topsC.set(i, c);
  return c;
}

// ——— the foot ———

/** The sunset behind him: his front in the sky's cool violet, a hot gold rim along his edges facing the sun (left and
 *  top), the wet sand's warm light coming up under his toes. */
const LIGHT_SUNSET: FootLight = {
  key: { from: [-0.6, -0.8], lit: '#fff0e0', shade: '#c0b0d4' },
  bounce: { col: '#ff9a6a', a: 0.25, h: 0.35 },
  rims: [
    { from: [-0.75, -0.65], col: '#ffc070', w: 7, soft: 2.5, a: 1 },
    { from: [-1, 0], col: '#ffd8a0', w: 3, soft: 1, a: 0.6 },
    { from: [0.8, -0.5], col: '#ff9a8a', w: 3, soft: 1.5, a: 0.4 },
  ],
  fade: [560, 420],
};
const feetC = C.map<string, LitFoot>();
function* footSteps(key: 'rest' | 'flinch'): Generator<void, LitFoot> {
  const got = feetC.get(key);
  if (got) return got;
  const f = yield* litFootSteps(FOOT_ID, STANCES[key].pose, FOOT.w, { leg: 320, light: LIGHT_SUNSET });
  // (in the surf: the sea's teal over the very foot of it, where the water stands round his toes)
  const g = f.canvas.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop';
  const wg = g.createLinearGradient(0, f.oy - 3 * f.k, 0, f.oy + 4 * f.k);
  wg.addColorStop(0, rgba('#5ab8a8', 0));
  wg.addColorStop(0.5, rgba('#5ab8a8', 0.3));
  wg.addColorStop(1, rgba('#2a6a78', 0.6));
  g.fillStyle = wg;
  g.fillRect(0, f.oy - 3 * f.k, f.canvas.width, 10 * f.k);
  // (the toes caught warm by the low sun and the sky behind them: lifted off the water)
  const tg = g.createLinearGradient(0, f.oy - FOOT.w * 0.34 * f.k, 0, f.oy - 2 * f.k);
  tg.addColorStop(0, rgba('#ffd8b0', 0));
  tg.addColorStop(0.6, rgba('#ffd8b0', 0.22));
  tg.addColorStop(1, rgba('#ffd8b0', 0));
  g.fillStyle = tg;
  g.fillRect(0, f.oy - FOOT.w * 0.34 * f.k, f.canvas.width, FOOT.w * 0.34 * f.k);
  g.globalCompositeOperation = 'source-over';
  feetC.set(key, f);
  return f;
}
function footOf(key: 'rest' | 'flinch'): LitFoot {
  const g = footSteps(key);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
const footRest = () => footOf('rest');

// ——— the wave, the spray, the foam, the shield ———

/** The swell rising behind him (0 … 1) and how far its lip has curled over (0 … 1); 0 after it breaks. */
function swellAt(t: number): { h: number; curl: number } {
  if (t < T.swell0 || t >= T.hit + 0.25) return { h: 0, curl: 0 };
  if (t < T.hit) return { h: sstep(T.swell0, T.crest, t) * (0.85 + 0.15 * sstep(T.crest, T.hit, t)), curl: sstep(T.crest - 0.3, T.hit, t) };
  // (collapsing into the spray)
  return { h: 1 - sstep(T.hit, T.hit + 0.25, t), curl: 1 };
}

/** The swell: a hump of water behind the foot, lit through gold by the sun behind it, its lip white. */
function swell(ctx: Ctx, t: number): void {
  const s = swellAt(t);
  if (s.h <= 0.01) return;
  const x0 = -10;
  const x1 = W + 10;
  const peakX = FOOT.x + 10;
  // (it comes in from out in the bay: its foot moving in to the shore as it rises)
  const come = sstep(T.swell0, T.hit, t);
  const base = HZ + 26 + (SHORE + 2 - HZ - 26) * come;
  const top = base - 6 - s.h * 120;
  // (a wall of water across the bay, highest where it meets his foot; its top a little uneven)
  const yAt = (x: number) => base - (base - top) * (0.55 + 0.45 * Math.exp(-(((x - peakX) / 170) ** 2))) + Math.sin(x * 0.045 + t * 3) * 3 * s.h;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, base);
  for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, yAt(x));
  ctx.lineTo(x1, base);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, top, 0, base);
  g.addColorStop(0, '#9ad8c0');
  g.addColorStop(0.25, '#4ab0a0');
  g.addColorStop(0.7, '#2a6a78');
  g.addColorStop(1, '#3a5068');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // the sun through it: a gold glow inside the crest, its face streaked
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, SUN.x + 40, top + 30, 140, '#ffb060', 0.35 * s.h);
  for (let i = 0; i < 9; i++) {
    const xx = x0 + ((i + 0.5) / 9) * (x1 - x0) + Math.sin(t * w(3) + i) * 6;
    ctx.strokeStyle = rgba('#d8fff0', 0.12);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xx, yAt(xx) + 4);
    ctx.quadraticCurveTo(xx + 8, (yAt(xx) + base) / 2, xx - 4, base);
    ctx.stroke();
  }
  ctx.restore();
  // the curl: near his foot the lip is thrown forward over a tube of shadow, its face lit through
  if (s.curl > 0.05) {
    const reach = 22 * s.curl;
    const span = 200;
    ctx.save();
    ctx.beginPath();
    for (let x = peakX - span; x <= peakX + span; x += 6) {
      ctx.lineTo(x, yAt(x) + 2);
    }
    for (let x = peakX + span; x >= peakX - span; x -= 6) {
      const k = Math.exp(-(((x - peakX) / (span * 0.55)) ** 2));
      ctx.lineTo(x, yAt(x) + 4 + reach * k * 1.6);
    }
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, top, 0, top + reach * 2 + 20);
    lg.addColorStop(0, '#bff0e0');
    lg.addColorStop(0.5, '#5ac0b0');
    lg.addColorStop(1, '#1e5a68');
    ctx.fillStyle = lg;
    ctx.fill();
    // the tube's shadow under the lip
    ctx.beginPath();
    for (let x = peakX - span * 0.8; x <= peakX + span * 0.8; x += 6) {
      const k = Math.exp(-(((x - peakX) / (span * 0.45)) ** 2));
      ctx.lineTo(x, yAt(x) + 4 + reach * k * 1.6);
    }
    for (let x = peakX + span * 0.8; x >= peakX - span * 0.8; x -= 6) {
      const k = Math.exp(-(((x - peakX) / (span * 0.45)) ** 2));
      ctx.lineTo(x, yAt(x) + 6 + reach * k * 2.6);
    }
    ctx.closePath();
    ctx.fillStyle = rgba('#0a2a34', 0.55 * s.curl);
    ctx.fill();
    // foam along the lip's falling edge
    ctx.strokeStyle = rgba('#ffffff', 0.85);
    ctx.lineWidth = 2.5 + s.curl * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = peakX - span; x <= peakX + span; x += 6) {
      const k = Math.exp(-(((x - peakX) / (span * 0.55)) ** 2));
      const y = yAt(x) + 4 + reach * k * 1.6 + Math.sin(x * 0.2) * 1.2;
      x === peakX - span ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
  // its lip: a band of white water along the top, thicker as it curls over; spray blown back off it
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [lw, col, al, dy] of [
    [4 + s.curl * 12, '#e8fff8', 0.45, 2 + s.curl * 5],
    [2 + s.curl * 6, '#ffffff', 0.85, s.curl * 3],
  ] as const) {
    ctx.strokeStyle = rgba(col, al);
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 10) (x === x0 ? ctx.moveTo(x, yAt(x) + dy) : ctx.lineTo(x, yAt(x) + dy));
    ctx.stroke();
  }
  const sp = splashImg();
  ctx.globalAlpha = 0.5 * s.curl;
  for (let i = 0; i < 8; i++) {
    const x = 30 + i * 72 + Math.sin(i * 3.1) * 20;
    const ss = 30 + (i % 3) * 10;
    ctx.drawImage(sp, x - ss / 2, yAt(x) - ss * 0.75, ss, ss * 0.7);
  }
  ctx.restore();
}

/** A splash of white water (painted once): a heap of soft foam blobs, the sun's gold on its left, the sea's teal in
 *  its shade low on the right. */
const splashC = C.slot<HTMLCanvasElement>();
function splashImg(): HTMLCanvasElement {
  if (splashC.v) return splashC.v;
  const S = 128;
  const [c, x] = makeCanvas(S, S);
  const r = rng(55);
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * S * 0.24;
    const bx = S / 2 + Math.cos(a) * d;
    const by = S / 2 + Math.sin(a) * d * 0.85;
    const br = S * (0.12 + r() * 0.14);
    const g = x.createRadialGradient(bx - br * 0.3, by - br * 0.3, 0, bx, by, br);
    g.addColorStop(0, rgba('#ffffff', 0.55));
    g.addColorStop(0.5, rgba('#f4fbff', 0.35));
    g.addColorStop(1, rgba('#e0f4f8', 0));
    x.fillStyle = g;
    x.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  x.globalCompositeOperation = 'source-atop';
  const lg = x.createLinearGradient(0, 0, S, S);
  lg.addColorStop(0, rgba('#ffc078', 0.45));
  lg.addColorStop(0.5, rgba('#ffffff', 0));
  lg.addColorStop(1, rgba('#4a8a9a', 0.45));
  x.fillStyle = lg;
  x.fillRect(0, 0, S, S);
  // (softened: spray, not cotton wool)
  const [o, ox] = makeCanvas(S, S);
  ox.filter = 'blur(2px)';
  ox.drawImage(c, 0, 0);
  return (splashC.v = o);
}

/** The spray: a burst off the back of his foot at the hit, up and over, falling; droplets thrown towards the castle
 *  and the other way. */
function spray(ctx: Ctx, t: number): void {
  const u = t - T.hit;
  if (u < 0 || u > 1.6) return;
  const B = billows('#fff6ec');
  const Bw = billows('#ffc89a');
  const SP = splashImg();
  const k = sat(u / 1.6);
  const a = (1 - k) ** 1.2;
  // the burst: a wall of white water thrown up off the back of his foot, towering over him, fanning out, then falling
  // back as it thins; lit gold on its sunward side, the sun through its thin edges
  for (let i = 0; i < 26; i++) {
    const ang = -Math.PI / 2 + (i - 12.5) * 0.1;
    const sp = 150 + (i % 3) * 40;
    const rise = Math.sqrt(sat(u / 0.6));
    const dist = sp * rise * (0.35 + ((i * 7) % 5) * 0.16);
    const x = FOOT.x + 6 + Math.cos(ang) * dist * 1.1;
    const y = FOOT.y - 110 + Math.sin(ang) * dist * 0.75 + u * u * 90;
    const s = (54 + (i % 5) * 14) * (0.55 + k * 0.8);
    ctx.globalAlpha = a * 0.95;
    ctx.drawImage(SP, x - s / 2, y - s / 2, s, s);
    ctx.globalAlpha = a * 0.6;
    ctx.drawImage(B[(i + 3) % B.length], x - s * 0.35, y - s * 0.4, s * 0.7, s * 0.7);
    ctx.globalAlpha = a * 0.5;
    ctx.drawImage(Bw[(i + 2) % Bw.length], x - s / 2 - s * 0.18, y - s / 2, s * 0.8, s * 0.8);
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, FOOT.x - 20, FOOT.y - 170, 130, '#ffc080', 0.25 * a);
  ctx.restore();
  // droplets: arcs out of the burst, lit gold on their sunward side
  const r = rng(77);
  for (let i = 0; i < 46; i++) {
    const left = i % 3 !== 0;
    const vx = (left ? -1 : 1) * (90 + r() * 160);
    const vy = -(160 + r() * 140);
    const d0 = r() * 0.15;
    const uu = u - d0;
    if (uu < 0) continue;
    const x = FOOT.x + (r() - 0.5) * 60 + vx * uu;
    const y = FOOT.y - 150 + vy * uu + 300 * uu * uu;
    if (left && shieldHit(x, y)) continue;
    const s = 1.2 + r() * 2.2;
    // (a streak along its flight, its head bright)
    const vyNow = vy + 600 * uu;
    ctx.strokeStyle = rgba('#fff4e0', 0.6 * a);
    ctx.lineWidth = s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - vx * 0.03, y - vyNow * 0.03);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
}

/** The shield: a dome of light over the castle. */
const DOME = { x: CASTLE.x, y: CASTLE.y, rx: CASTLE.w * 0.66, ry: 180 };
function shieldHit(x: number, y: number): boolean {
  const dx = (x - DOME.x) / DOME.rx;
  const dy = (y - DOME.y) / DOME.ry;
  return y < DOME.y && dx * dx + dy * dy < 1;
}

/** The dome flaring where the spray strikes it: its rim of light, rings running out from each hit, a shimmer over it. */
function shield(ctx: Ctx, t: number): void {
  if (t < T.shield0 || t > T.shield1) return;
  const k = (t - T.shield0) / (T.shield1 - T.shield0);
  const a = Math.sin(k * Math.PI) ** 0.7;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the dome's edge: an arc of light, brightest on the sea side where the spray hits
  for (const [lw, al] of [
    [16, 0.1],
    [7, 0.2],
    [2.4, 0.6],
  ] as const) {
    const g = ctx.createLinearGradient(DOME.x + DOME.rx, 0, DOME.x - DOME.rx, 0);
    g.addColorStop(0, rgba('#bff6ff', al * a));
    g.addColorStop(1, rgba('#ffd890', al * a * 0.4));
    ctx.strokeStyle = g;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(DOME.x, DOME.y, DOME.rx, DOME.ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // its face: a faint sheen, scanned by a band of light running over it
  ctx.beginPath();
  ctx.ellipse(DOME.x, DOME.y, DOME.rx, DOME.ry, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  const bandX = DOME.x + DOME.rx - k * DOME.rx * 2.2;
  const bg = ctx.createLinearGradient(bandX - 30, 0, bandX + 30, 0);
  bg.addColorStop(0, rgba('#bff6ff', 0));
  bg.addColorStop(0.5, rgba('#dffaff', 0.22 * a));
  bg.addColorStop(1, rgba('#bff6ff', 0));
  ctx.fillStyle = bg;
  ctx.fillRect(DOME.x - DOME.rx, DOME.y - DOME.ry, DOME.rx * 2, DOME.ry);
  ctx.fillStyle = rgba('#a8e8ff', 0.06 * a);
  ctx.fillRect(DOME.x - DOME.rx, DOME.y - DOME.ry, DOME.rx * 2, DOME.ry);
  ctx.restore();
  // rings where the drops strike it (on its sea side)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const th = Math.PI * (1.55 + i * 0.07);
    const hx = DOME.x + Math.cos(th) * DOME.rx;
    const hy = DOME.y + Math.sin(th) * DOME.ry;
    const tt = (t - T.shield0 - i * 0.1) / 0.45;
    if (tt < 0 || tt > 1) continue;
    ctx.strokeStyle = rgba('#e8fcff', 0.6 * (1 - tt));
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 6 + tt * 30, 3 + tt * 14, th + Math.PI / 2, 0, Math.PI * 2);
    ctx.stroke();
    glowFast(ctx, hx, hy, 16, '#ffffff', 0.6 * (1 - tt));
  }
  ctx.restore();
}

/** The foam: after the hit, a sheet of white water surging up the sand on both sides of his foot (stopped short on
 *  the castle's side), then sliding back. */
function foam(ctx: Ctx, t: number, r0: number): void {
  const u = t - T.hit;
  if (u < 0 || t > T.back1) return;
  const up = sstep(0, T.foamTop - T.hit, u);
  const back = sstep(T.foamTop, T.back1, t);
  const reach = up * (1 - back);
  const a = 1 - sstep(T.back1 - 0.6, T.back1, t);
  const r = rng(r0);
  ctx.save();
  // its edge: how far up the sand it runs at x (furthest beside his foot, short of the castle)
  const edge = (x: number) => {
    const nearFoot = Math.exp(-(((x - FOOT.x) / 200) ** 2));
    const lee = x < FOOT.x - 60 ? sstep(FOOT.x - 60, CASTLE.x + 30, x) * 0.55 : 0;
    return SHORE + reach * (24 + 64 * nearFoot) * (1 - lee) + Math.sin(x * 0.05 + t * 2) * 3;
  };
  // the sheet: thin water over the sand, the sky in it
  ctx.beginPath();
  ctx.moveTo(0, SHORE - 6);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, edge(x));
  ctx.lineTo(W, SHORE - 6);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, SHORE, 0, SHORE + 90);
  g.addColorStop(0, rgba('#f4fff8', 0.7 * a));
  g.addColorStop(1, rgba('#ffd8c0', 0.35 * a));
  ctx.fillStyle = g;
  ctx.fill();
  // its lace: bubbles and bands, thickest at the edge
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const e = edge(x);
    const y = SHORE + (e - SHORE) * (0.35 + r() * 0.65);
    ctx.fillStyle = rgba('#ffffff', (0.4 + r() * 0.4) * a);
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + r() * 6, 1 + r() * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#ffffff', 0.75 * a);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) (x ? ctx.lineTo(x, edge(x)) : ctx.moveTo(x, edge(x)));
  ctx.stroke();
  ctx.restore();
}

/** The swash at the sea's edge all the time: a lace line coming up and going back, twice a loop. */
function swash(ctx: Ctx, t: number): void {
  for (let n = 0; n < 2; n++) {
    const ph = (((t / LOOP) * 2 + n * 0.5) % 1 + 1) % 1;
    const up = Math.sin(ph * Math.PI);
    const y0 = SHORE - 4 + up * 12;
    ctx.strokeStyle = rgba('#fff4e6', 0.5 * up);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const y = y0 + Math.sin(x * 0.04 + n * 2) * 2.5;
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

/** The turrets: how much of each top has grown back (0 … 1), slumping again at the loop's end. */
function growAt(t: number, i: number): number {
  const g0 = T.grow0 + i * 0.35;
  const grown = sstep(g0, g0 + (T.grow1 - T.grow0) * 0.75, t);
  const slump = sstep(T.slump0 + i * 0.15, LOOP, t);
  return grown * (1 - slump);
}

/** The castle's live parts: the turrets' tops growing back out of a stream of sand, the flag. */
function castleLive(ctx: Ctx, t: number, still = false): void {
  for (let i = 0; i < 2; i++) {
    const g = still ? 1 : growAt(t, i);
    const tb = i ? CB.tr : CB.tl;
    const img = topImg(i);
    const yTop = tb.y - 1;
    const hh = img.height;
    if (g > 0.01) {
      // (rising out of the stump: revealed from the bottom up, settling)
      const vis = hh * g;
      ctx.drawImage(img, 0, hh - vis, img.width, vis, tb.x - 2, yTop + TOP_H + 6 - vis + 1, img.width, vis);
    }
    // the stream of sand: grains spiralling up off the wet beach into the turret as it grows
    const gr = sstep(T.grow0 + i * 0.35 - 0.3, T.grow0 + i * 0.35, t) * (1 - sstep(T.grow1 - 0.4 + i * 0.35, T.grow1 + i * 0.35, t));
    if (!still && gr > 0.01) {
      const r = rng(90 + i);
      const cx = tb.x + tb.w / 2;
      for (let j = 0; j < 30; j++) {
        const ph = (r() + t * 0.9) % 1;
        const sx = cx + (r() - 0.5) * 120;
        const sy = CASTLE.y + 30 + r() * 50;
        const ty = yTop + TOP_H - g * TOP_H;
        const x = sx + (cx - sx) * ph + Math.sin(ph * 9 + j) * 8 * (1 - ph);
        const y = sy + (ty - sy) * ph;
        ctx.fillStyle = rgba(j % 4 ? '#ffd8a0' : '#ffffff', 0.8 * gr * Math.sin(ph * Math.PI));
        ctx.fillRect(x, y, 1.6, 1.6);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, cx, yTop + TOP_H - g * TOP_H, 18, '#ffd890', 0.4 * gr);
      ctx.restore();
    }
    // done: a glint on its top
    const done = still ? 0 : sstep(T.grow1 - 0.2 + i * 0.35, T.grow1 + i * 0.35, t) * (1 - sstep(T.grow1 + 0.3 + i * 0.35, T.grow1 + 0.8 + i * 0.35, t));
    if (done > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, tb.x + tb.w / 2, yTop + TOP_H * 0.5, 40, '#ffd070', 0.6 * done);
      ctx.restore();
      twinkle(ctx, tb.x + tb.w / 2 + 4, yTop + 2, 12 * done, done);
    }
    // the slump: fresh sand drying and sliding down its side
    const sl = still ? 0 : sstep(T.slump0 + i * 0.15, LOOP, t);
    if (sl > 0.02 && sl < 0.98) {
      const r = rng(60 + i);
      for (let j = 0; j < 24; j++) {
        const x = tb.x + r() * tb.w;
        const y = yTop + TOP_H - g * TOP_H + ((sl * 2 + r()) % 1) * 46;
        ctx.fillStyle = rgba(j % 3 ? '#e8b880' : '#8a5a4a', 0.85 * Math.sin(sl * Math.PI));
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  // the flag: a pizza slice of cloth on the driftwood pole, fluttering in the onshore wind (lifting when the castle
  // is whole)
  const px = CASTLE.x + 3;
  const py = CB.keep.y - 44;
  const lift = still ? 1 : 0.55 + 0.45 * Math.min(growAt(t, 0), growAt(t, 1));
  ctx.save();
  ctx.translate(px, py);
  const L = 46;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const wav = Math.sin(u * 5 - t * w(5)) * 3 * u;
    pts.push([-u * L, u * (16 - lift * 10) + wav]);
  }
  ctx.beginPath();
  ctx.moveTo(0, 0);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  for (let i = 8; i >= 0; i--) {
    const u = i / 8;
    const [x, y] = pts[i];
    ctx.lineTo(x, y + 24 * (1 - u) + 1);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffc840';
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the crust along the pole, pepperoni on the cheese, the sun through the cloth
  ctx.fillStyle = '#c87a30';
  ctx.fillRect(-4, -2, 6, 28);
  ctx.fillStyle = '#c8302a';
  for (const [u, dv] of [
    [0.3, 7],
    [0.55, 4],
    [0.35, 13],
  ]) {
    const [x, y] = pts[Math.round(u * 8)];
    ctx.beginPath();
    ctx.arc(x, y + dv, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ff9a40', 0.25);
  ctx.fillRect(-L, -4, L + 4, 28);
  ctx.restore();
  ctx.strokeStyle = rgba('#7a3a1a', 0.6);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

/** The foot in the surf at time t: clenching as the wave hits, the water round his ankle. */
function footLive(ctx: Ctx, t: number, still = false): void {
  const hit = still ? 1 : sstep(T.hit - 0.08, T.hit, t) * (1 - sstep(T.hit + 0.7, T.hit + 1.2, t));
  const f = hit > 0.5 && !still ? footOf('flinch') : footRest();
  // shoved a touch towards us by the wave
  const shove = hit * 3;
  // (the trough behind his toes: darker water, so the toes stand out against it)
  ctx.save();
  ctx.translate(FOOT.x, FOOT.y - 4);
  ctx.scale(1, 0.28);
  const tr = ctx.createRadialGradient(0, 0, 4, 0, 0, FOOT.w * 0.75);
  tr.addColorStop(0, rgba('#0e3a48', 0.55));
  tr.addColorStop(1, rgba('#0e3a48', 0));
  ctx.fillStyle = tr;
  ctx.fillRect(-FOOT.w, -FOOT.w, FOOT.w * 2, FOOT.w * 2);
  ctx.restore();
  // its shadow in the shallow water (the sun behind: towards us)
  groundShadow(ctx, FOOT.x, FOOT.y + 4, FOOT.w * 0.5, 6, 0.45, '#2a1a2a', 1);
  drawLitFoot(ctx, f, { tilt: hit * -0.04, sx: 1 + hit * 0.04, sy: 1 - hit * 0.06, lift: 0 }, FOOT.x, FOOT.y + shove, FOOT.w);
  // after the hit: the sea running off him in streams down his foot, glinting
  const run = still ? 0.6 : sstep(T.hit, T.hit + 0.2, t) * (1 - sstep(T.hit + 1.0, T.hit + 2.2, t));
  if (run > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const x = FOOT.x - FOOT.w * 0.38 + i * FOOT.w * 0.095 + Math.sin(i * 2.7) * 4;
      const len = 30 + ((i * 37) % 40);
      const head = FOOT.y - 120 + (((t - T.hit) * 140 + i * 23) % 90);
      const g = ctx.createLinearGradient(0, head - len, 0, head);
      g.addColorStop(0, rgba('#d8fff4', 0));
      g.addColorStop(1, rgba('#fffaf0', 0.45 * run));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, head - len);
      ctx.lineTo(x + Math.sin(i) * 2, head);
      ctx.stroke();
    }
    ctx.restore();
  }
  // standing in the surf: the water over his toes (the sea's teal over his sole, the sky's light on its face), a
  // lace of foam round his foot at the water's line that breathes with the swash, a wake either side
  const sw = Math.sin((t / LOOP) * Math.PI * 4) * 0.5 + 0.5;
  const wl = FOOT.y + 4 + sw * 2;
  ctx.lineCap = 'round';
  for (const [lw, col, al] of [
    [6, '#e8fff8', 0.4],
    [2, '#ffffff', 0.85],
  ] as const) {
    ctx.strokeStyle = rgba(col, al);
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const x = FOOT.x - FOOT.w * 0.62 + (i / 16) * FOOT.w * 1.24;
      const y = wl + Math.sin(i * 1.9 + t * w(4)) * 1.6;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  // the wake: foam trailing off his foot to each side
  for (const side of [-1, 1]) {
    ctx.strokeStyle = rgba('#fff8ee', 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(FOOT.x + side * FOOT.w * 0.6, wl + 2);
    ctx.quadraticCurveTo(FOOT.x + side * FOOT.w * (0.9 + sw * 0.1), wl + 10, FOOT.x + side * FOOT.w * 1.2, wl + 4 + sw * 4);
    ctx.stroke();
  }
}

/** Everything that moves, at time t: the swell (behind him), his foot, the spray, the castle's growing turrets, the
 *  shield, the foam. */
function scene(ctx: Ctx, t: number, still = false): void {
  swash(ctx, t);
  // (the still: the wave cresting on him as it breaks, the burst just thrown up, the dome flaring)
  swell(ctx, still ? T.hit - 0.04 : t);
  foam(ctx, still ? T.hit + 0.3 : t, 5);
  // (the burst off the back of his foot: behind him)
  spray(ctx, still ? T.hit + 0.2 : t);
  footLive(ctx, still ? T.hit : t, still);
  // the castle (in front of the foam's far edge), its turrets, its flag
  const cs = castleImg();
  ctx.drawImage(cs.c, cs.box.x, cs.box.y, cs.box.w, cs.box.h);
  castleLive(ctx, still ? T.grow1 : t, still);
  shield(ctx, still ? T.shield0 + 0.3 : t);
}


export const SACRIFICE_CARD: CardSceneSpec = {
  id: 'sacrifice',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 290, y: 220, r: 120 },
  budget: 4.75 * 1048576,
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: HZ + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'sea', depth: 0.85, box: { x: 0, y: HZ - 2, w: W, h: SHORE - HZ + 12 }, draw: (ctx, r) => sea(ctx, r) },
    { id: 'beach', depth: 0.6, box: { x: 0, y: SHORE - 6, w: W, h: H - SHORE + 6 }, draw: (ctx, r) => beach(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, T.hit, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffb890', 0.03, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.4, '#1a0a1a', 0.5),
};

registerCardScene(SACRIFICE_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps('rest');
      yield* footSteps('flinch');
      topImg(0);
      yield;
      topImg(1);
      yield;
      splashImg();
      yield;
      castleImg();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
