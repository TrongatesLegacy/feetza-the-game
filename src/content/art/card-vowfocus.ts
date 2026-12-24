// Vow of Focus's card (Legendary: full art, layered, tilting): the eye of the storm (run 10's concept gate, V1). We're
// down on the sea in the eye of a hurricane: overhead a round hole of clear blue sky with the sun in it, and all round
// it the eyewall, a stadium of cloud rising from the horizon and leaning out over us, its upper terraces sunlit white,
// its foot dark with rain where it meets a white-capped sea. In the middle, on a black rock in the dead-calm water, in a
// shaft of sun, Barefoot Bob stands perfectly still with a butterfly on his big toe. The wall turns: scud races round it,
// and carried round in it, tumbling past behind him, go the things he gave up (no events, no golden feet): a Golden
// Menu card, a tip coin, an event's pennant and a Golden Foot. Nothing touches him. The butterfly opens and shuts its
// wings, flits once round his toes and lands again. The calm sea mirrors it all. Far to near: the sky (depth 1), the
// wall (0.85), the sea and the rock (0.6), the things in the wall, the foot, the butterfly (the top drawing, 0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, SPLIT, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { foamLace } from '../../art/scene/materials';
import { reflect } from '../../art/scene/mirror';
import { cirrus, cloud, sun } from '../../art/scene/sky';
import { coin, GOLD_COL, polish, twinkle } from '../../art/scene/treasure';
import { crag } from '../../art/scene/world';
import { billows } from '../../art/scene/fx';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('vowfocus');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The horizon (the wall's foot on the sea), the sun in the hole overhead. */
const HZ = 258;
const SUN = { x: 190, y: 38 };
/** The rim of the hole: how high the wall stands at x (it leans out over us, so it climbs off the card at the sides). */
const rimY = (x: number) => {
  const d = (x - 280) / 280;
  return 176 - 215 * d * d;
};
/** Baby Toes on his rock: his sole's contact, his width. */
const FOOT_ID = 'bob';
const FOOT = { x: 282, y: 271, w: 120 };
/** The rock's waterline. */
const WL = 318;

// ——— a little value noise (the wall's streaks) ———

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x, y) * a;
    n += a;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s / n;
}

const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// ——— the sky: the hole overhead ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createRadialGradient(SUN.x, SUN.y, 10, 280, 60, 420);
  g.addColorStop(0, '#d8ecff');
  g.addColorStop(0.18, '#6aa8e8');
  g.addColorStop(0.55, '#2a6ac4');
  g.addColorStop(1, '#5a8ad0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 2);
  cirrus(ctx, r, { x: 120, y: 10, w: 320, h: 70 }, '#ffffff', 0.22, 0.12, 10);
  sun(ctx, SUN.x, SUN.y, 20, { disc: '#fffdf2', glow: '#fff2c0', a: 1, bloom: 16 });
}

// ——— the eyewall ———

/** The wall's light: the far wall and the right-hand wall face the sun (up and behind us on the left); the left-hand wall
 *  is turned from it. 0 … 1. */
const litAt = (x: number) => 0.25 + 0.75 * sstep(40, 470, x);

/** The wall painted pixel by pixel: a bowl from the horizon up to the rim, banded along its curve (the spiral bands of
 *  cloud wheeling round it: streaks drawn out along the bowl, climbing a little as they go), sunlit white in its upper
 *  terraces on the sunny side, darkening down to the rain at its foot. */
function wallShade(ctx: Ctx): void {
  const k = ctx.getTransform().a || 1;
  const pw = Math.round(W * k);
  const ph = Math.round((HZ + 4) * k);
  const [c, x] = makeCanvas(pw, ph);
  const img = x.createImageData(pw, ph);
  const d = img.data;
  const DARK = hexRgb('#0c121c');
  const MID = hexRgb('#2e3a4e');
  const HIGH = hexRgb('#76869c');
  const SUNLIT = hexRgb('#fbf4e6');
  const SHADE = hexRgb('#3a4458');
  for (let py = 0; py < ph; py++) {
    const y = py / k;
    for (let px = 0; px < pw; px++) {
      const X = px / k;
      const rim = rimY(X) + (fbm(X * 0.035, 3.1) - 0.5) * 26;
      const span = HZ - rim;
      const q = (HZ - y) / span;
      if (q > 1.04) continue;
      const dd = (X - 280) / 280;
      // (along the bowl: a streak's coordinate runs round the wall; across it, up the wall, tilted into a spiral)
      const u = Math.atan2(dd, 1 - q * 0.6) * 3.2;
      const v = q * 9 + dd * 1.4;
      const n1 = fbm(u * 2.2, v, 4);
      const n2 = fbm(u * 9 + 7, v * 2.6, 3);
      const streak = n1 * 0.7 + n2 * 0.3;
      const L = litAt(X);
      // the body: dark at its foot, through the slate, up to the pale terraces
      const t0 = sat(q / 0.6);
      const t1 = sat((q - 0.6) / 0.4);
      let rr = DARK[0] + (MID[0] - DARK[0]) * t0 + (HIGH[0] - MID[0]) * t1;
      let gg = DARK[1] + (MID[1] - DARK[1]) * t0 + (HIGH[1] - MID[1]) * t1;
      let bb = DARK[2] + (MID[2] - DARK[2]) * t0 + (HIGH[2] - MID[2]) * t1;
      // its sunlit terraces (the bands' tops catching the sun), strongest high on the lit side
      const sunK = sat((q - 0.45) / 0.55) ** 1.2 * L * sat((streak - 0.32) * 2.2);
      rr += (SUNLIT[0] - rr) * sunK;
      gg += (SUNLIT[1] - gg) * sunK;
      bb += (SUNLIT[2] - bb) * sunK;
      // the shade between the bands, deeper on the side turned from the sun
      const sh = sat((0.5 - streak) * 2.4) * (0.55 + (1 - L) * 0.45);
      rr += (SHADE[0] - rr) * sh * 0.7;
      gg += (SHADE[1] - gg) * sh * 0.7;
      bb += (SHADE[2] - bb) * sh * 0.7;
      // rain at its foot: a dark blue veil, streaked down
      const rain = sat((0.32 - q) / 0.32) * (0.6 + 0.4 * fbm(X * 0.09, 40));
      rr += (24 - rr) * rain * 0.55;
      gg += (34 - gg) * rain * 0.55;
      bb += (52 - bb) * rain * 0.55;
      const a = q > 0.97 ? sat((1.04 - q) / 0.07) : 1;
      const i = (py * pw + px) * 4;
      d[i] = rr;
      d[i + 1] = gg;
      d[i + 2] = bb;
      d[i + 3] = a * 255;
    }
  }
  x.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, 0, W, HZ + 4);
}

/** The wall: its shaded bowl, the heaped cumulus along the rim of the hole (lit from the sun over our shoulder), the
 *  terraces' ledges, the rain hanging off its foot and the white-capped sea it stands in. */
function wall(ctx: Ctx, r: R): void {
  wallShade(ctx);
  // the heaps along the rim: bright towers on the sunny side, grey on the other, each a little in front of the bowl
  for (let i = 0; i < 26; i++) {
    const x = -30 + i * 24.5 + (r() - 0.5) * 14;
    const y = rimY(x) + 12 + r() * 8;
    const L = litAt(x);
    const s = (1 + Math.abs(x - 280) / 200) * (0.7 + r() * 0.5);
    cloud(ctx, r, x, y, 54 * s, 24 * s, {
      lit: mix('#a8b4c4', '#fffaf0', L),
      body: mix('#3e4a5c', '#b4bccc', L),
      shadow: mix('#2a3444', '#7a869a', L),
      sunX: SUN.x,
      sunY: SUN.y - 200,
      rim: 0.4 + L * 0.5,
      kind: 'cumulus',
      a: 0.8,
    });
  }
  // ledges down the bowl: long bars of cloud lying along its curve, their tops catching the light
  for (const q of [0.62, 0.4]) {
    for (let i = 0; i < 9; i++) {
      const x = -20 + i * 70 + (r() - 0.5) * 30;
      const y = HZ - q * (HZ - rimY(x));
      const L = litAt(x);
      cloud(ctx, r, x, y, 110, 16, {
        lit: mix('#4a5668', '#c8ccd4', L * q),
        body: mix('#222c3a', '#5a6678', L),
        shadow: '#0e141e',
        sunX: SUN.x,
        sunY: SUN.y - 300,
        rim: 0.2,
        kind: 'stratus',
        a: 0.55,
      });
    }
  }
  // rain hanging off its foot: grey veils streaked down and leaning with the wind
  ctx.save();
  ctx.filter = 'blur(2px)';
  for (let i = 0; i < 140; i++) {
    const x = r() * (W + 60) - 30;
    const top = HZ - 30 - r() * 60;
    const len = HZ - top + 4;
    const g = ctx.createLinearGradient(0, top, 0, HZ + 4);
    g.addColorStop(0, rgba('#8a98ac', 0));
    g.addColorStop(1, rgba('#8a98ac', 0.06 + r() * 0.08));
    ctx.strokeStyle = g;
    ctx.lineWidth = 4 + r() * 10;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - len * 0.25, HZ + 4);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the sea ———

/** The sky and the wall as one image, for the sea to mirror about the horizon (painted for the still only). */
function upperImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, HZ + 4);
  sky(x, rng(1));
  wall(x, rng(2));
  return c;
}
/** The rock and him as one image, mirrored about the waterline. */
function nearImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, WL + 6);
  rock(x, rng(3));
  drawLitFoot(x, footRest(), STANCES.rest, FOOT.x, FOOT.y, FOOT.w);
  return c;
}

/** The sea in the eye: dead calm, a long slow swell, the whole sky and wall mirrored in it (darker, broken a little
 *  by the swell), the sun's path glittering down from its reflection; the storm's white water along the wall's foot. */
function sea(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, '#1a2a3a');
  g.addColorStop(0.4, '#123048');
  g.addColorStop(1, '#0a1a2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ, W, H - HZ);
  // the mirror: the scene upside down about the horizon, each row slid by the swell
  const up = upperImg();
  reflect(ctx, up, { x: 0, y: 0, w: W, h: HZ + 4 }, HZ, { a: 0.62, row: 2, squash: (H - HZ) / (HZ + 4) + 0.02, wobble: (y) => Math.sin(y * 0.16) * (0.6 + (y - HZ) * 0.012) + Math.sin(y * 0.05 + 1) * 1.2, clip: { x: 0, y: HZ, w: W, h: H - HZ } });
  // (the rock and him mirrored from the waterline, not the horizon)
  const near = nearImg();
  reflect(ctx, near, { x: 0, y: 0, w: W, h: WL + 6 }, WL + 2, { a: 0.72, row: 2, wobble: (y) => Math.sin(y * 0.2) * (0.5 + (y - WL) * 0.02), clip: { x: 0, y: WL, w: W, h: H - WL } });
  // (the scratch pictures let go at once)
  up.width = 0;
  near.width = 0;
  // the water's own colour over the mirror: deep blue, more of it nearer (less sky reflected looking down)
  const dg = ctx.createLinearGradient(0, HZ, 0, H);
  dg.addColorStop(0, rgba('#1a3a5a', 0.1));
  dg.addColorStop(0.5, rgba('#0e2a48', 0.35));
  dg.addColorStop(1, rgba('#06162a', 0.6));
  ctx.fillStyle = dg;
  ctx.fillRect(0, HZ, W, H - HZ);
  // long swell: soft bands, a light edge on their far side and a shade on ours, wider apart nearer
  for (let j = 0; j < 16; j++) {
    const v = (j + 0.5) / 16;
    const y = HZ + 8 + v ** 1.7 * (H - HZ);
    const ph = r() * 6;
    for (const [dy, col, al] of [
      [-1, '#b8d4f0', 0.035 + v * 0.02],
      [1.5, '#020a14', 0.05 + v * 0.03],
    ] as const) {
      ctx.strokeStyle = rgba(col, al);
      ctx.lineWidth = 1 + v * 3;
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 10) {
        const yy = y + dy * (1 + v * 2) + Math.sin(x * (0.012 - v * 0.004) + ph) * (2 + v * 6);
        x < 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }
  // the sun's path: a glitter of points down from its reflection, broken by the swell
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sy = 2 * HZ - SUN.y;
  ctx.save();
  ctx.translate(SUN.x, sy);
  ctx.scale(0.5, 1.6);
  glowFast(ctx, 0, 0, 70, '#fff0c0', 0.28);
  ctx.restore();
  for (let i = 0; i < 420; i++) {
    const v = r();
    const y = WL + 10 + v * (H - WL - 10);
    const near = Math.exp(-(((y - sy) / 70) ** 2));
    const spread = 16 + near * 26 + (y - WL) * 0.08;
    const x = SUN.x + (r() + r() + r() - 1.5) * spread;
    ctx.fillStyle = rgba('#fff4d8', (0.12 + near * 0.55) * r());
    const lw = 2 + v * 5 + near * 3;
    ctx.fillRect(x - lw / 2, y, lw, 0.7 + v * 0.9);
  }
  ctx.restore();
  // the storm's edge: white water churning along the wall's foot, spray hanging over it
  foamLace(ctx, r, (x) => HZ + 2 + Math.sin(x * 0.07) * 1.5, -10, W + 10, 5, { a: 0.55, col: '#d8e2ee', shadow: '#0a1420', seed: 4 });
  const sg = ctx.createLinearGradient(0, HZ - 14, 0, HZ + 10);
  sg.addColorStop(0, rgba('#aab8c8', 0));
  sg.addColorStop(0.6, rgba('#aab8c8', 0.35));
  sg.addColorStop(1, rgba('#aab8c8', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, HZ - 14, W, 24);
  // calmer under the text: the near water dim
  const ng = ctx.createLinearGradient(0, 430, 0, H);
  ng.addColorStop(0, rgba('#040c18', 0));
  ng.addColorStop(1, rgba('#040c18', 0.5));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 430, W, H - 430);
}

// ——— the rock ———

/** A black rock standing out of the calm, wet at its foot, its top dry and warm in the sun; a ring of ripples where it
 *  meets the water. */
function rock(ctx: Ctx, r: R): void {
  const out: [number, number][] = [
    [184, WL + 4],
    [188, 302],
    [196, 286],
    [212, 273],
    [236, 265],
    [268, 262],
    [304, 263],
    [332, 268],
    [354, 279],
    [370, 296],
    [378, WL + 4],
  ];
  crag(ctx, r, out, { col: '#3e3832', light: [-0.6, -1], lightCol: '#ffe8c0', wet: 0.55, facet: 11, edgeX: 330, strata: 13, dip: -0.06 });
  // its sunlit top: warm, dry
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(FOOT.x - 14, 282);
  ctx.scale(1, 0.25);
  glowFast(ctx, 0, 0, 90, '#ffd8a0', 0.25);
  ctx.restore();
  // his shadow on its top, cast down and right by the sun
  groundShadow(ctx, FOOT.x + 8, FOOT.y + 1, FOOT.w * 0.52, 6, 0.8, '#0a0604', 1.2);
  // the water round its foot: a dark wet band, a lace of white
  const wg = ctx.createLinearGradient(0, WL - 12, 0, WL + 3);
  wg.addColorStop(0, rgba('#0a1018', 0));
  wg.addColorStop(1, rgba('#0a1018', 0.55));
  ctx.fillStyle = wg;
  ctx.fillRect(182, WL - 14, 200, 17);
  foamLace(ctx, r, (x) => WL + 1 + Math.sin(x * 0.2) * 1, 176, 388, 3, { a: 0.55, col: '#e8f0f8', shadow: '#0a1018', seed: 9 });
}

// ——— the foot ———

/** The sun high over our left shoulder: his front warm and bright, his shade the clear sky's blue, the sea's cool light
 *  up under his toes, a pale rim off the sunlit wall behind him on the right. */
const LIGHT_EYE: FootLight = {
  key: { from: [-1, -0.25], lit: '#ffe4bc', shade: '#5a5c8a' },
  bounce: { col: '#ffc890', a: 0.22, h: 0.22 },
  rims: [
    { from: [-0.6, -0.8], col: '#ffe0a0', w: 7, soft: 2.5, a: 0.9 },
    { from: [0.9, -0.4], col: '#c8d8f0', w: 3, soft: 1.2, a: 0.55 },
  ],
  fade: [214, 150],
};
const feetC = C.map<string, LitFoot>();
function* footSteps(id: string, w: number, light: FootLight): Generator<void, LitFoot> {
  const got = feetC.get(id);
  if (got) return got;
  const f = yield* litFootSteps(id, STANCES.rest.pose, w, { leg: 214, light });
  feetC.set(id, f);
  return f;
}
function footNow(id: string, w: number, light: FootLight): LitFoot {
  const g = footSteps(id, w, light);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}
const footRest = () => footNow(FOOT_ID, FOOT.w, LIGHT_EYE);

/** The Golden Foot (what he gave up): the game's own, lit flat by the storm's grey light with a sun glint on top. */
const LIGHT_GOLD: FootLight = {
  key: { from: [-0.5, -0.9], lit: '#fff4d8', shade: '#8a8aa0' },
  rims: [{ from: [-0.6, -0.8], col: '#fff4c0', w: 3, soft: 1, a: 0.8 }],
  fade: [240, 170],
};
const GOLD_W = 100;
const goldFoot = () => footNow('golden', GOLD_W, LIGHT_GOLD);

// ——— what he gave up, carried round in the wall ———

/** The Golden Menu card (painted once): a gold cover, tooled, a crown over MENU. */
const menuC = C.slot<HTMLCanvasElement>();
function menuImg(): HTMLCanvasElement {
  if (menuC.v) return menuC.v;
  const w = 48;
  const h = 64;
  const [c, x] = makeCanvas((w + 4) * 2, (h + 4) * 2);
  x.scale(2, 2);
  x.translate(2, 2);
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, GOLD_COL.hi);
  g.addColorStop(0.35, GOLD_COL.body);
  g.addColorStop(1, GOLD_COL.lo);
  x.fillStyle = g;
  x.beginPath();
  x.roundRect(0, 0, w, h, 4);
  x.fill();
  polish(x, (p) => {
    p.beginPath();
    p.roundRect(0, 0, w, h, 4);
  }, { x: 0, y: 0, w, h }, 0.6);
  x.strokeStyle = GOLD_COL.ink;
  x.lineWidth = 1.4;
  x.beginPath();
  x.roundRect(0.7, 0.7, w - 1.4, h - 1.4, 4);
  x.stroke();
  // the tooled border and a crown over the word
  x.strokeStyle = rgba('#7a4a08', 0.8);
  x.lineWidth = 1;
  x.strokeRect(5, 5, w - 10, h - 10);
  x.fillStyle = '#7a3a06';
  x.beginPath();
  x.moveTo(14, 30);
  x.lineTo(14, 18);
  x.lineTo(19, 24);
  x.lineTo(24, 14);
  x.lineTo(29, 24);
  x.lineTo(34, 18);
  x.lineTo(34, 30);
  x.closePath();
  x.fill();
  x.font = 'bold 9px Georgia, serif';
  x.textAlign = 'center';
  x.fillText('MENU', w / 2, 46);
  return (menuC.v = c);
}

/** The event's pennant (painted once, laid out flat; the live code waves it): a swallow-tailed banner in red and gold
 *  stripes with a star. */
const bannerC = C.slot<HTMLCanvasElement>();
const BAN = { w: 86, h: 30 };
function bannerImg(): HTMLCanvasElement {
  if (bannerC.v) return bannerC.v;
  const [c, x] = makeCanvas(BAN.w * 2, BAN.h * 2);
  x.scale(2, 2);
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(BAN.w, 0);
  x.lineTo(BAN.w - 14, BAN.h / 2);
  x.lineTo(BAN.w, BAN.h);
  x.lineTo(0, BAN.h);
  x.closePath();
  x.save();
  x.clip();
  for (let i = 0; i < 6; i++) {
    x.fillStyle = i % 2 ? '#ffd040' : '#d8282a';
    x.fillRect(0, (i * BAN.h) / 6, BAN.w, BAN.h / 6 + 0.5);
  }
  const sg = x.createLinearGradient(0, 0, 0, BAN.h);
  sg.addColorStop(0, rgba('#ffffff', 0.25));
  sg.addColorStop(1, rgba('#2a0a10', 0.3));
  x.fillStyle = sg;
  x.fillRect(0, 0, BAN.w, BAN.h);
  // the pole's sleeve and a star
  x.fillStyle = '#6a2a10';
  x.fillRect(0, 0, 6, BAN.h);
  x.restore();
  x.fillStyle = '#fff4c0';
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? 4 : 9;
    x.lineTo(30 + Math.cos(a) * rr, BAN.h / 2 + Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
  return (bannerC.v = c);
}

/** What's carried round: each goes once round the eye a loop, a quarter apart, at its height up the wall (0 at its foot,
 *  1 at the rim), tumbling `spin` turns a loop. */
const GIVEN = [
  { kind: 'menu', ph: 0.06, q: 0.6, spin: 2 },
  { kind: 'coin', ph: 0.31, q: 0.45, spin: 3 },
  { kind: 'banner', ph: 0.56, q: 0.72, spin: 1 },
  { kind: 'golden', ph: 0.81, q: 0.55, spin: -1 },
] as const;

/** Where a thing on the wall is at angle th round the eye (0 straight ahead, the wall wheeling right to left): x across
 *  the card, y up the wall at height q, how near (bigger at the sides, where the wall is nearer), whether it's in view. */
function onWall(th: number, q: number): { x: number; y: number; s: number; vis: number } {
  const c = Math.cos(th);
  const x = 280 - 262 * Math.sin(th);
  const y = HZ - q * (HZ - rimY(x));
  return { x, y, s: 1.3 + 1.0 * (1 - c), vis: sstep(-0.05, 0.25, c) * sstep(96, 150, Math.abs(x - 280)) };
}

function drawGiven(ctx: Ctx, t: number): void {
  const u = t / LOOP;
  for (const g of GIVEN) {
    const th = (u + g.ph) * TAU;
    const p = onWall(th, g.q + 0.3 * (Math.cos(th) - 0.5) + 0.06 * Math.sin(th));
    if (p.vis <= 0) continue;
    const spin = u * TAU * g.spin + g.ph * 7;
    // (a streak of spray behind it: it's being flung round)
    ctx.save();
    ctx.globalAlpha = 0.25 * p.vis;
    ctx.strokeStyle = '#c8d4e4';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6 * p.s;
    ctx.beginPath();
    ctx.moveTo(p.x + 14 * p.s, p.y + 2);
    ctx.lineTo(p.x + 54 * p.s, p.y + 6);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = p.vis * 0.95;
    ctx.translate(p.x, p.y);
    if (g.kind === 'menu') {
      const m = menuImg();
      // (a whole turn a loop, so it comes round where it started)
      ctx.rotate(u * TAU + g.ph * 2.45);
      ctx.scale((Math.cos(spin) * p.s) / 2, p.s / 2);
      ctx.drawImage(m, -m.width / 2, -m.height / 2);
    } else if (g.kind === 'coin') {
      coin(ctx, 0, 0, 24 * p.s, { turn: 0.3 + Math.abs(Math.sin(spin)) * 1.1, rot: u * TAU + g.ph * 2.8 });
    } else if (g.kind === 'banner') {
      const b = bannerImg();
      ctx.rotate(Math.sin(spin) * 0.3 - 0.15);
      ctx.scale(p.s / 2, p.s / 2);
      // (waving: drawn in slices, each lifted by the wave running down it)
      const n = 8;
      for (let i = 0; i < n; i++) {
        const sx = (i * b.width) / n;
        const dy = Math.sin(i * 0.9 - t * TAU * 2) * (4 + i * 1.6);
        ctx.drawImage(b, sx, 0, b.width / n + 0.5, b.height, sx - b.width / 2, dy - b.height / 2, b.width / n + 0.5, b.height);
      }
    } else {
      const f = goldFoot();
      // (rocked as it's carried, never turned over: a foot upside down reads as a fist; a whole rock a loop)
      ctx.rotate(Math.sin(spin) * 0.5);
      drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, 0, 24 * p.s, 56 * p.s, GOLD_W);
    }
    ctx.restore();
    // its gold catching the sun: a warm glow round it
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, p.x - 4 * p.s, p.y - 6 * p.s, 26 * p.s, '#ffd890', 0.18 * p.vis);
    ctx.restore();
    // a glint of the sun off the gold now and then
    const gl = Math.max(0, Math.sin(spin * 2)) ** 8;
    if (gl > 0.05) twinkle(ctx, p.x - 6 * p.s, p.y - 8 * p.s, 10 * p.s * gl, gl * p.vis);
  }
}

/** Scud: torn cloud racing round the wall in front of it, at every height. */
const SCUD = Array.from({ length: 26 }, (_, i) => {
  const r = rng(300 + i);
  return { ph: (i / 26 + r() * 0.03) % 1, q: 0.08 + r() * 0.9, w: 100 + r() * 120, a: 0.45 + r() * 0.3, lit: r() < 0.5, b: i % 4 };
});
function drawScud(ctx: Ctx, t: number, front: boolean): void {
  const u = t / LOOP;
  const dark = billows('#8a96a8');
  const pale = billows('#e4e8f0');
  for (const [i, s] of SCUD.entries()) {
    if ((i % 3 === 0) !== front) continue;
    const th = (u + s.ph) * TAU;
    const p = onWall(th, s.q);
    if (p.vis <= 0) continue;
    const L = litAt(p.x);
    const set = s.lit && L > 0.5 && s.q > 0.45 ? pale : dark;
    const img = set[s.b % set.length];
    const w = s.w * p.s;
    ctx.globalAlpha = s.a * p.vis;
    ctx.drawImage(img, p.x - w / 2, p.y - w * 0.2, w, w * 0.4);
  }
  ctx.globalAlpha = 1;
}

/** The rain sweeping along the wall's foot: a band of slanting streaks sliding left, once across a loop. */
const rainC = C.slot<HTMLCanvasElement>();
const RAIN = { w: 140, h: 70 };
function rainImg(): HTMLCanvasElement {
  if (rainC.v) return rainC.v;
  const [c, x] = makeCanvas(RAIN.w, RAIN.h);
  const r = rng(77);
  for (let i = 0; i < 70; i++) {
    const sx = r() * RAIN.w;
    const sy = r() * RAIN.h * 0.6;
    const len = 12 + r() * 30;
    for (const dx of [-RAIN.w, 0, RAIN.w]) {
      x.strokeStyle = rgba('#a8b6c8', 0.18 + r() * 0.2);
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(sx + dx, sy);
      x.lineTo(sx + dx - len * 0.3, sy + len);
      x.stroke();
    }
  }
  const g = x.createLinearGradient(0, 0, 0, RAIN.h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.4, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = g;
  x.fillRect(0, 0, RAIN.w, RAIN.h);
  return (rainC.v = c);
}
function drawRain(ctx: Ctx, t: number): void {
  const img = rainImg();
  const off = ((t / LOOP) * RAIN.w * 2) % RAIN.w;
  ctx.globalAlpha = 0.8;
  for (let x = -off; x < W; x += RAIN.w) ctx.drawImage(img, x, HZ - RAIN.h + 6);
  ctx.globalAlpha = 1;
}

// ——— the wall flowing round ———

/** Periodic value noise (period `px` lattice cells across): the flow's streaks wrap without a seam. */
function pnoise(x: number, y: number, px: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const m = (n: number) => ((n % px) + px) % px;
  const a = hash2(m(xi), yi);
  const b = hash2(m(xi + 1), yi);
  const c = hash2(m(xi), yi + 1);
  const d = hash2(m(xi + 1), yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

interface Flow {
  tile: HTMLCanvasElement;
  mask: HTMLCanvasElement;
  off: HTMLCanvasElement;
}

/** The flow: streaks of paler and darker cloud drawn out along the wall, a tile a card wide that wraps (painted at half
 *  a texel a unit: it's soft), and the bowl it's kept to. */
const FLOW_RES = 0.5;
const flowC = C.slot<Flow>();
function* flowSteps(): Generator<void, Flow> {
  if (flowC.v) return flowC.v;
  const pw = Math.round(W * FLOW_RES);
  const ph = Math.round((HZ + 4) * FLOW_RES);
  const [tile, tx] = makeCanvas(pw, ph);
  const img = tx.createImageData(pw, ph);
  const d = img.data;
  const P = 9;
  for (let py = 0; py < ph; py++) {
    for (let px = 0; px < pw; px++) {
      const u = (px / pw) * P;
      const v = (py / ph) * 22;
      let n = 0;
      let a = 0.5;
      let f = 1;
      for (let o = 0; o < 3; o++) {
        n += pnoise(u * f, v * f * 0.5 + o * 13, P * f) * a;
        a *= 0.5;
        f *= 2;
      }
      n /= 0.875;
      const i = (py * pw + px) * 4;
      const lite = n > 0.5;
      const k = sat(Math.abs(n - 0.5) * 4.5);
      d[i] = lite ? 236 : 10;
      d[i + 1] = lite ? 240 : 16;
      d[i + 2] = lite ? 246 : 28;
      d[i + 3] = 255 * k ** 1.6 * (lite ? 0.55 : 0.5);
    }
    if (py % 32 === 31) yield;
  }
  tx.putImageData(img, 0, 0);
  yield;
  const [mask, mx] = makeCanvas(pw, ph);
  const mi = mx.createImageData(pw, ph);
  for (let py = 0; py < ph; py++) {
    const y = py / FLOW_RES;
    for (let px = 0; px < pw; px++) {
      const X = px / FLOW_RES;
      const q = (HZ - y) / (HZ - rimY(X));
      const a = sat(q / 0.15) * sat((0.92 - q) / 0.2);
      mi.data[(py * pw + px) * 4 + 3] = a * 255;
    }
  }
  mx.putImageData(mi, 0, 0);
  const [off] = makeCanvas(pw, ph);
  return (flowC.v = { tile, mask, off });
}
function flowImg(): Flow {
  const g = flowSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The flow drawn at t: the tile slid right to left once a loop, kept to the bowl, laid over the wall. */
function drawFlow(ctx: Ctx, t: number): void {
  const f = flowImg();
  const o = f.off.getContext('2d')!;
  const pw = f.tile.width;
  const sh = Math.round(((t / LOOP) % 1) * pw);
  o.globalCompositeOperation = 'copy';
  o.drawImage(f.tile, -sh, 0);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(f.tile, pw - sh, 0);
  o.globalCompositeOperation = 'destination-in';
  o.drawImage(f.mask, 0, 0);
  o.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.85;
  ctx.drawImage(f.off, 0, 0, W, HZ + 4);
  ctx.globalAlpha = 1;
}

// ——— the butterfly ———

/** Where his big toe's tip is (the butterfly's perch). */
const PERCH = { x: FOOT.x - FOOT.w * 0.21, y: FOOT.y - FOOT.w * 0.13 };
/** The butterfly at time t: where it is, how open its wings are (0 shut … 1 flat open), its tilt. It rests, opening and
 *  shutting slowly, flits once round his toes (3.9–6.1 s) and lands again. */
function flyAt(t: number): { x: number; y: number; open: number; tilt: number } {
  const F0 = 3.9;
  const F1 = 6.1;
  // (resting: a slow breath of the wings, periodic in the loop)
  const rest = 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(((t + 1.2) / 2.6) * TAU * (2.6 / (LOOP / 3)))) ** 2;
  if (t < F0 || t > F1) return { x: PERCH.x, y: PERCH.y, open: rest, tilt: -0.08 };
  const k = (t - F0) / (F1 - F0);
  const e = sstep(0, 1, k);
  // a loop up and round over his toes and back to the perch, the wings easing into the flutter and out of it
  const a = e * TAU;
  const x = PERCH.x + Math.sin(a) * 52 + Math.sin(a * 2) * 10;
  const y = PERCH.y - Math.sin(a * 0.5) * 70 - Math.sin(a) * 10;
  const w = sstep(F0, F0 + 0.2, t) * (1 - sstep(F1 - 0.2, F1, t));
  const open = rest * (1 - w) + (0.5 + 0.5 * Math.sin(t * TAU * 6)) * w;
  return { x, y, open, tilt: Math.sin(a) * 0.4 };
}

/** One side's pair of wings (monarch orange, black veins and border, white spots), `open` its spread. */
function wings(ctx: Ctx, side: number, open: number, s: number): void {
  ctx.save();
  ctx.scale(side * (0.15 + 0.85 * open), 1);
  // the forewing, then the hindwing
  for (const [path, base] of [
    [
      (c: Ctx) => {
        c.beginPath();
        c.moveTo(0, -1 * s);
        c.bezierCurveTo(6 * s, -12 * s, 15 * s, -13 * s, 16 * s, -9 * s);
        c.bezierCurveTo(15 * s, -3 * s, 9 * s, 0, 0, 1 * s);
        c.closePath();
      },
      '#ec8420',
    ],
    [
      (c: Ctx) => {
        c.beginPath();
        c.moveTo(0, 1 * s);
        c.bezierCurveTo(9 * s, 0, 13 * s, 5 * s, 10 * s, 10 * s);
        c.bezierCurveTo(6 * s, 12 * s, 2 * s, 8 * s, 0, 3 * s);
        c.closePath();
      },
      '#f07a10',
    ],
  ] as const) {
    path(ctx);
    ctx.fillStyle = '#4a2410';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.translate(-0.4 * s, 0.2 * s);
    ctx.scale(0.9, 0.9);
    path(ctx);
    const g = ctx.createLinearGradient(0, -8 * s, 14 * s, 6 * s);
    g.addColorStop(0, '#ffc060');
    g.addColorStop(1, base);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    // veins
    ctx.strokeStyle = rgba('#4a2410', 0.55);
    ctx.lineWidth = 0.35 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(13 * s, -9 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(10 * s, -3 * s);
    ctx.moveTo(0, 2 * s);
    ctx.lineTo(9 * s, 8 * s);
    ctx.stroke();
  }
  // white spots along the border
  ctx.fillStyle = '#fff6e8';
  for (const [x, y] of [
    [14, -9],
    [12, -11],
    [15, -6.5],
    [9, 9],
    [11, 7],
  ]) {
    ctx.beginPath();
    ctx.arc(x * s, y * s, 0.7 * s, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function butterfly(ctx: Ctx, t: number): void {
  const b = flyAt(t);
  const s = 2.0;
  // its shadow on his toe while it rests
  const rest = b.y === PERCH.y ? 1 : 0;
  if (rest) groundShadow(ctx, b.x + 6, b.y + 12, 13 * b.open + 4, 3, 0.35, '#3a1a10', 1);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.tilt);
  wings(ctx, -1, b.open, s);
  wings(ctx, 1, b.open, s);
  // the body and antennae
  ctx.fillStyle = '#1a0e08';
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 1.3 * s, 6 * s, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1a0e08';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(-0.5, -3 * s);
  ctx.quadraticCurveTo(-3 * s, -8 * s, -4 * s, -9 * s);
  ctx.moveTo(0.5, -3 * s);
  ctx.quadraticCurveTo(3 * s, -8 * s, 4 * s, -9 * s);
  ctx.stroke();
  ctx.restore();
}

// ——— everything that moves ———

/** The sun's shaft down onto him: it breathes a little. */
function shaftLive(ctx: Ctx, t: number): void {
  const a = 0.75 + 0.25 * Math.sin((t / LOOP) * TAU * 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // motes hanging in it, barely moving: the air is dead still here
  const r = rng(12);
  for (let i = 0; i < 44; i++) {
    const k = r();
    const x = SUN.x + (FOOT.x - SUN.x) * k + (r() - 0.5) * (20 + k * 80) + Math.sin(t * TAU / LOOP + i) * 3;
    const y = SUN.y + (FOOT.y - 70 - SUN.y) * k + Math.cos(t * TAU / LOOP * 2 + i) * 3;
    ctx.fillStyle = rgba('#fff6dc', (0.2 + r() * 0.35) * a);
    ctx.fillRect(x, y, 1.3, 1.3);
  }
  ctx.restore();
}


/** The calm water moving: the sun's glitter twinkling, the swell's light sliding through the mirror, rings spreading
 *  slowly out from the rock (each starts as the last fades: seamless). */
const GLINTS = Array.from({ length: 70 }, (_, i) => {
  const r = rng(500 + i);
  const v = r();
  const y = WL + 12 + v * (H - WL - 12);
  const near = Math.exp(-(((y - (2 * HZ - SUN.y)) / 70) ** 2));
  return { x: SUN.x + (r() + r() + r() - 1.5) * (16 + near * 26 + (y - WL) * 0.08), y, w: 2 + v * 6, f: 1 + Math.floor(r() * 4), ph: r() * TAU, a: 0.3 + near * 0.6 };
});
function seaLive(ctx: Ctx, t: number): void {
  const u = t / LOOP;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const g of GLINTS) {
    const k = Math.max(0, Math.sin(u * TAU * g.f + g.ph)) ** 6;
    if (k < 0.02) continue;
    ctx.fillStyle = rgba('#fff6dc', g.a * k);
    ctx.fillRect(g.x - g.w / 2, g.y, g.w, 1.2);
  }
  // the rings round the rock: three a loop, each spreading and fading, only their near halves (the rock hides the rest)
  for (let i = 0; i < 3; i++) {
    const k = (u + i / 3) % 1;
    const rx = 104 + k * 150;
    const a = Math.sin(k * Math.PI) * 0.22;
    ctx.strokeStyle = rgba('#d8e8f8', a);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(FOOT.x, WL + 2, rx, rx * 0.12, 0, 0.05, Math.PI - 0.05);
    ctx.stroke();
    ctx.strokeStyle = rgba('#020a14', a * 0.8);
    ctx.beginPath();
    ctx.ellipse(FOOT.x, WL + 4, rx, rx * 0.12, 0, 0.05, Math.PI - 0.05);
    ctx.stroke();
  }
  ctx.restore();
}

function scene(ctx: Ctx, t: number): void {
  seaLive(ctx, t);
  drawFlow(ctx, t);
  drawScud(ctx, t, false);
  drawRain(ctx, t);
  drawGiven(ctx, t);
  drawScud(ctx, t, true);
  drawLitFoot(ctx, footRest(), STANCES.rest, FOOT.x, FOOT.y, FOOT.w);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, FOOT.x - FOOT.w * 0.22, FOOT.y - FOOT.w * 0.72, FOOT.w * 0.42, '#ffd8a0', 0.2 + 0.05 * Math.sin((t / LOOP) * TAU * 2));
  ctx.restore();
  butterfly(ctx, t);
  shaftLive(ctx, t);
}

/** The shaft of sun from the hole down onto him (a sprite of light: it breathes). */
function beam(ctx: Ctx): void {
  ctx.save();
  const ang = Math.atan2(FOOT.y - 50 - SUN.y, FOOT.x - SUN.x);
  const len = Math.hypot(FOOT.y - 50 - SUN.y, FOOT.x - SUN.x) + 70;
  ctx.translate(SUN.x, SUN.y);
  ctx.rotate(ang);
  // (soft-edged: the wedge laid several times, narrower each time)
  for (let i = 0; i < 6; i++) {
    const k = 1 - i * 0.15;
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, rgba('#fff4d0', 0.075));
    g.addColorStop(0.75, rgba('#fff0c8', 0.06));
    g.addColorStop(1, rgba('#fff0c8', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -16 * k);
    ctx.lineTo(len, -74 * k);
    ctx.lineTo(len, 74 * k);
    ctx.lineTo(0, 16 * k);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The pool of sun on the rock and the calm water round it (light that adds: in the still). */
function shaft(ctx: Ctx): void {
  // the pool of sun on the rock and the calm water round it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(FOOT.x, WL - 6);
  ctx.scale(1, 0.32);
  glowFast(ctx, 0, 0, 150, '#ffe8b0', 0.22);
  ctx.restore();
}

const STILL_T = 0.3;

export const VOW_FOCUS_CARD: CardSceneSpec = {
  id: 'vowfocus',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 278, y: 222, r: 112 },
  budget: 4.75 * 1048576,
  // (a material it paints with lays the stone map: listed, so it's loaded whatever was painted before it)
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: HZ + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'wall', depth: 0.85, box: { x: 0, y: 0, w: W, h: HZ + 4 }, draw: (ctx, r) => wall(ctx, r) },
    { id: 'sea', depth: 0.6, box: { x: 0, y: HZ - 16, w: W, h: H - HZ + 16 }, draw: (ctx, r) => sea(ctx, r) },
    { id: 'rock', depth: 0.55, box: { x: 150, y: 250, w: 270, h: 95 }, draw: (ctx, r) => rock(ctx, r) },
    { id: 'shaft', depth: 0.5, box: { x: 100, y: WL - 60, w: 360, h: 110 }, draw: (ctx) => shaft(ctx) },
    { id: 'beam', depth: 0.7, motion: 'sprite', blend: 'lighter', box: { x: 130, y: 0, w: 270, h: 296 }, draw: (ctx) => beam(ctx) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c8d8f0', 0.03, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.4, '#06101c', 0.5),
};

registerCardScene(VOW_FOCUS_CARD, (k) => {
  const moment = k.sprite('moment');
  const shaftS = k.sprite('beam');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps(FOOT_ID, FOOT.w, LIGHT_EYE);
      yield* footSteps('golden', GOLD_W, LIGHT_GOLD);
      menuImg();
      bannerImg();
      yield;
      rainImg();
      yield* flowSteps();
      billows('#8a96a8');
      billows('#e4e8f0');
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      shaftS.alpha = k.calm ? 1 : 0.8 + 0.2 * Math.sin((t / LOOP) * TAU * 2) + 0.06 * Math.sin((t / LOOP) * TAU * 5);
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.5));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
