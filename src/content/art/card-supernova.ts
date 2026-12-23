// Supernova's card (Legendary: full art, layered, tilting): the puffball (run 17's concept gate, N2). A heather moor at
// dawn, mist lying in the hollows, a tor on the far hill and three standing stones on the near one, a sheep track
// winding back between them; on a hummock in the middle a giant puffball, swollen white and round as a moon, lit gold
// round its edge by the sun just up behind it. Hairy Harold's foot comes down out of the sky and stamps on it, and it
// bursts: a bright ring of spores races out across the heather and blasts the three feet standing round it over
// backwards, flipping, while the cloud billows up gold in the low sun, sparkles and settles; the feet hop back, and a
// new puffball swells out of the hummock where the old one's torn skin was.
//
// Far to near: the sky and the far moor (depth 0.9: the dawn, the sun, the tor, the mist), the near moor (0.7: the
// stones, the track, the heather), the hummock (0.45), the near heather (0.15); live: the puffball, Harold, the burst,
// the three feet, the drifting mist (0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { type Ground, groundShade } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { fbm, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('supernova');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The horizon; the sun just up behind the puffball's left shoulder. */
const HZ = 236;
const SUN = { x: 236, y: 196 };
/** The puffball on its hummock (its middle and radius), the hummock's top. */
const BALL = { x: 292, y: 222, r: 78 };
const MOUND = 296;
/** The three feet round it (their soles), their widths; Harold's. */
const FEET: { id: string; x: number; y: number; w: number; away: [number, number]; spin: number; hit: number }[] = [
  { id: 'bob', x: 140, y: 352, w: 100, away: [-40, -8], spin: -1, hit: 1.53 },
  { id: 'tina', x: 462, y: 350, w: 96, away: [36, -6], spin: 1, hit: 1.55 },
  { id: 'baby', x: 352, y: 330, w: 62, away: [22, -10], spin: 1, hit: 1.5 },
];
const STOMP_W = 132;

// ——— the dawn and the moor ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 10);
  g.addColorStop(0, '#3a3a6a');
  g.addColorStop(0.35, '#7a5a86');
  g.addColorStop(0.62, '#d8848a');
  g.addColorStop(0.82, '#f6b478');
  g.addColorStop(1, '#ffe0a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 10);
  // the sun's bloom low on the left
  glowFast(ctx, SUN.x, SUN.y, 300, '#ffd890', 0.4);
  glowFast(ctx, SUN.x, SUN.y, 80, '#fff2c8', 0.5);
  // long bars of cloud lit from under, gold near the sun and rose away from it
  for (let i = 0; i < 12; i++) {
    const y = 40 + i * 15 + r() * 10;
    const x = r() * W;
    const len = 80 + r() * 200;
    const th = 2 + r() * 4;
    const near = Math.max(0, 1 - Math.abs(x - SUN.x) / 300);
    const cg = ctx.createLinearGradient(0, y - th, 0, y + th);
    cg.addColorStop(0, rgba('#6a4a7a', 0.45));
    cg.addColorStop(0.55, rgba(mix('#d87a8a', '#fff0b0', near), 0.65));
    cg.addColorStop(1, rgba(mix('#ffb090', '#fff8d8', near), 0.75));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, len / 2, th, 0, 0, TAU);
    ctx.fill();
  }
  // the far moor: ranges of low hills, the farthest pale lavender in the haze, the tor on the right one
  const hill = (base: number, amp: number, seed: number, col: string, x0 = 0, x1 = W) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0, HZ + 40);
    for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, base - amp * fbm(x * 0.006 + seed, seed, 3, seed));
    ctx.lineTo(x1, HZ + 40);
    ctx.closePath();
    ctx.fill();
  };
  hill(HZ - 2, 28, 3, '#b8909a');
  // the tor: stacked granite slabs on the far right hill, their sunward edges lit
  tor(ctx, r, 456, HZ - 18, 84);
  hill(HZ + 4, 22, 7, '#9a7488');
  // mist lying along the valley under them
  const mg = ctx.createLinearGradient(0, HZ - 14, 0, HZ + 26);
  mg.addColorStop(0, rgba('#ffe8d0', 0));
  mg.addColorStop(0.5, rgba('#ffe8d0', 0.65));
  mg.addColorStop(1, rgba('#ffe8d0', 0.15));
  ctx.fillStyle = mg;
  ctx.fillRect(0, HZ - 14, W, 40);
  // the sun's disc, just clear of the far hill, behind where the puffball stands
  glowFast(ctx, SUN.x, SUN.y, 26, '#ffffff', 0.9);
}

/** A tor: rounded granite slabs piled on a hilltop, weathered into pillows, lit on the left by the low sun. */
function tor(ctx: Ctx, r: R, x: number, y: number, s: number): void {
  const slabs: [number, number, number, number][] = [
    [-0.4, 0, 0.42, 0.16],
    [0.15, 0.02, 0.5, 0.18],
    [-0.15, -0.16, 0.36, 0.14],
    [0.3, -0.18, 0.3, 0.13],
    [0.05, -0.32, 0.26, 0.12],
  ];
  for (const [dx, dy, rw, rh] of slabs) {
    const cx = x + dx * s;
    const cy = y + dy * s;
    const g = ctx.createLinearGradient(cx - rw * s, cy - rh * s, cx + rw * s, cy + rh * s);
    g.addColorStop(0, '#d8a898');
    g.addColorStop(0.4, '#9a7486');
    g.addColorStop(1, '#6a5070');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(cx - rw * s, cy - rh * s, rw * s * 2, rh * s * 2, rh * s * 0.9);
    ctx.fill();
    ctx.strokeStyle = rgba('#4a3050', 0.4);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  void r;
}

/** Heather in a patch of ground: little tufts (a dark woody tangle, its tips purple or rust or bleached), stamped
 *  between y0 and y1, smaller and hazier up the slope; lit from behind so their tops catch the sun. */
function heather(ctx: Ctx, r: R, x0: number, x1: number, y0: number, y1: number, n: number, s0: number, s1: number, haze: number, inside?: (x: number, y: number) => boolean): void {
  for (let i = 0; i < n; i++) {
    const v = r();
    const y = lerp(y0, y1, v);
    const x = lerp(x0, x1, r());
    if (inside && !inside(x, y)) continue;
    const s = lerp(s0, s1, v) * (0.7 + r() * 0.6);
    // (big patches: purple ling, rust bracken-brown, green-gold grass, mixed at their edges)
    const patch = fbm(x * 0.006, y * 0.012, 3, 5) + (r() - 0.5) * 0.08;
    const base = patch > 0.56 ? '#7a3a6a' : patch > 0.44 ? '#6a3a5a' : patch > 0.34 ? '#8a4a2a' : '#6a6030';
    const tip = patch > 0.56 ? '#b85a98' : patch > 0.44 ? '#9a5a8a' : patch > 0.34 ? '#c07a3a' : '#a8984a';
    const air = (c: string) => mix(c, '#c89aa8', haze);
    // a sprig: a few woody stems fanning up out of the carpet, tiny bells along their upper halves, the low sun from
    // behind catching their tips
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 1.1;
      const len = s * (0.8 + r() * 0.6);
      const x0 = x + (r() - 0.5) * s * 0.6;
      const ex = x0 + Math.cos(a) * len;
      const ey = y + Math.sin(a) * len;
      ctx.strokeStyle = air('#3a2a22');
      ctx.lineWidth = Math.max(0.6, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.quadraticCurveTo((x0 + ex) / 2 + (r() - 0.5) * s * 0.3, (y + ey) / 2, ex, ey);
      ctx.stroke();
      for (let j = 0; j < 5; j++) {
        const u = 0.45 + j * 0.12;
        const bx = lerp(x0, ex, u) + (r() - 0.5) * s * 0.12;
        const by = lerp(y, ey, u);
        ctx.fillStyle = air(j > 2 ? tip : base);
        ctx.beginPath();
        ctx.ellipse(bx, by, s * 0.09, s * 0.07, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = rgba(air('#ffe0b0'), 0.7);
      ctx.beginPath();
      ctx.ellipse(ex - s * 0.03, ey, s * 0.06, s * 0.05, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** The moor's ground plane (the slope falls towards us from the horizon). */
const G: Ground = { horizon: HZ, vx: 250, foot: H, w: W };

/** Heather as a ground shader: a carpet of low shrubs in big patches (purple ling, bell heather, rust-brown dead
 *  bracken, olive grass) with their own fine fuzz, the low sun behind catching the tops of the tufts, dark between
 *  them; the colours fading into the dawn's lavender haze far off. */
function heatherShader(): (X: number, Z: number, fw: number) => [number, number, number, number] {
  const cols: [number, number, number][] = [
    [140, 56, 124],
    [170, 72, 140],
    [150, 74, 40],
    [110, 100, 44],
  ];
  return (X, Z, fw) => {
    const p = fbm(X * 0.0016, Z * 0.0026, 3, 5);
    const q = fbm(X * 0.004 + 7, Z * 0.006, 2, 9);
    const k = p > 0.56 ? 0 : p > 0.47 ? 1 : p > 0.38 ? 2 : 3;
    const k2 = Math.min(3, k + (q > 0.6 ? 1 : 0));
    const [r0, g0, b0] = cols[k];
    const [r1, g1, b1] = cols[k2];
    const m = sat((q - 0.5) * 3);
    // the shrubs' fuzz: small tufts (bigger near), their tops lit, dark gaps; fading out where a pixel covers many
    const tuft = fbm(X * 0.09, Z * 0.14, 3, 13);
    const fine = Math.max(0, 1 - fw / 6);
    const lit = 0.55 + (tuft - 0.5) * 1.6 * fine + (vnoise(X * 0.3, Z * 0.45, 17) - 0.5) * 0.5 * Math.max(0, 1 - fw / 2);
    const top = tuft > 0.6 ? (tuft - 0.6) * 1.8 * fine : 0;
    const L = Math.max(0.15, lit);
    return [Math.min(255, lerp(r0, r1, m) * L + top * 120), Math.min(255, lerp(g0, g1, m) * L + top * 80), Math.min(255, lerp(b0, b1, m) * L + top * 40), 0];
  };
}

/** The near moor: a long slope of heather falling towards us, the three standing stones on its far crest on the left,
 *  the track winding up between the hummock and them, mist in the dip behind; patches of bleached grass. */
function moor(ctx: Ctx, r: R): void {
  // the slope: heather from the crest to our feet
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, HZ + 14);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, HZ + 14 - 10 * Math.sin(x * 0.008 + 0.6) - 6 * fbm(x * 0.02, 2, 2, 3));
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.clip();
  groundShade(ctx, { x: 0, y: HZ - 20, w: W, h: H - HZ + 20 }, { ...G, horizon: HZ - 24 }, { color: '#c89ab0', far: 0.85 }, heatherShader(), { bloom: 0 });
  ctx.restore();
  // the standing stones on the crest, on the left: three, leaning, their sun sides lit, long shadows towards us
  for (const [sx, sh, sw, lean] of [
    [58, 46, 13, -0.08],
    [88, 36, 12, 0.05],
    [114, 42, 13, 0.12],
  ] as [number, number, number, number][]) {
    const by = HZ + 12;
    ctx.fillStyle = rgba('#3a2230', 0.35);
    ctx.beginPath();
    ctx.moveTo(sx - sw * 0.4, by);
    ctx.lineTo(sx + sw * 0.4, by);
    ctx.lineTo(sx + 26, by + 30);
    ctx.lineTo(sx + 14, by + 30);
    ctx.closePath();
    ctx.fill();
    const sg = ctx.createLinearGradient(sx - sw / 2, 0, sx + sw / 2, 0);
    sg.addColorStop(0, '#d8a8a0');
    sg.addColorStop(0.4, '#8a7080');
    sg.addColorStop(1, '#4a3a50');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(sx - sw / 2, by);
    ctx.lineTo(sx - sw / 2 + lean * sh, by - sh);
    ctx.quadraticCurveTo(sx + lean * sh, by - sh - sw * 0.5, sx + sw / 2 + lean * sh, by - sh + 2);
    ctx.lineTo(sx + sw / 2, by);
    ctx.closePath();
    ctx.fill();
  }
  // heather over the slope, far (small, hazy) to near (big)
  // sprigs standing up out of the near carpet, catching the sun on their tips
  heather(ctx, r, -10, W + 10, 380, H + 10, 260, 9, 16, 0);
  // the track: a pale winding path of bare peat and stones from the card's foot up past the hummock to the stones
  const track = (u: number): [number, number, number] => {
    const y = lerp(H + 10, HZ + 14, u ** 0.7);
    const x = lerp(200, 90, u) + Math.sin(u * 5.2) * 50 * (1 - u);
    return [x, y, lerp(46, 3, u ** 0.6)];
  };
  ctx.fillStyle = '#7a5a4a';
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const [x, y, wd] = track(i / 40);
    ctx.lineTo(x - wd, y);
  }
  for (let i = 40; i >= 0; i--) {
    const [x, y, wd] = track(i / 40);
    ctx.lineTo(x + wd, y);
  }
  ctx.closePath();
  ctx.fill();
  // its stones and puddles catching the sky
  for (let i = 0; i < 40; i++) {
    const u = r() ** 1.4;
    const [x, y, wd] = track(u);
    const px = x + (r() - 0.5) * wd * 1.6;
    if (r() < 0.25) {
      ctx.fillStyle = rgba('#f8c8a0', 0.55);
      ctx.beginPath();
      ctx.ellipse(px, y, wd * 0.3, wd * 0.06, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = r() < 0.5 ? '#9a8070' : '#5a4038';
      ctx.beginPath();
      ctx.ellipse(px, y, wd * 0.1 + 1, wd * 0.05 + 0.6, 0, 0, TAU);
      ctx.fill();
    }
  }
  // mist in the dip behind the hummock
  softly(ctx, { x: 0, y: HZ, w: W, h: 80 }, (c) => {
    for (let i = 0; i < 10; i++) {
      c.fillStyle = rgba('#ffe4d8', 0.35);
      c.beginPath();
      c.ellipse(r() * W, HZ + 24 + r() * 26, 60 + r() * 80, 8 + r() * 6, 0, 0, TAU);
      c.fill();
    }
  }, 0.25);
  // a tarn in a hollow on the right, mirroring the dawn; reeds at its edge
  {
    const tx = 446;
    const ty = 396;
    const tg = ctx.createLinearGradient(0, ty - 12, 0, ty + 12);
    tg.addColorStop(0, '#ffe0a8');
    tg.addColorStop(0.5, '#e89a90');
    tg.addColorStop(1, '#6a5a8a');
    ctx.fillStyle = rgba('#3a2028', 0.5);
    ctx.beginPath();
    ctx.ellipse(tx, ty + 1.5, 60, 10, -0.03, 0, TAU);
    ctx.fill();
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.ellipse(tx, ty, 56, 8.5, -0.03, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#fff4e0', 0.5);
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(tx - 38 + i * 18, ty - 3 + i * 2.5);
      ctx.lineTo(tx - 16 + i * 18, ty - 3 + i * 2.5);
      ctx.stroke();
    }
    ctx.strokeStyle = '#4a3a2a';
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const rx = tx - 64 + r() * 30 + (i > 8 ? 96 : 0);
      ctx.beginPath();
      ctx.moveTo(rx, ty + 8);
      ctx.lineTo(rx + (r() - 0.5) * 4, ty - 8 - r() * 10);
      ctx.stroke();
    }
  }
  // boulders of granite by the track, lit on their sun side, sunk in the heather
  for (const [bx, by, bs] of [
    [268, 372, 16],
    [118, 420, 22],
    [300, 452, 12],
  ] as [number, number, number][]) {
    const g = ctx.createLinearGradient(bx - bs, by - bs, bx + bs, by + bs * 0.5);
    g.addColorStop(0, '#d8b0a8');
    g.addColorStop(0.5, '#8a7080');
    g.addColorStop(1, '#3a2a38');
    ctx.fillStyle = rgba('#24101c', 0.5);
    ctx.beginPath();
    ctx.ellipse(bx + bs * 0.4, by + bs * 0.2, bs * 1.2, bs * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - bs, by + bs * 0.2);
    ctx.quadraticCurveTo(bx - bs * 0.9, by - bs * 0.7, bx - bs * 0.1, by - bs * 0.8);
    ctx.quadraticCurveTo(bx + bs * 0.9, by - bs * 0.6, bx + bs, by + bs * 0.2);
    ctx.closePath();
    ctx.fill();
  }
  // mist lying in the hollows of the near slope, in thin layers going back
  softly(ctx, { x: 0, y: 280, w: W, h: 160 }, (c) => {
    for (const [y, a, n] of [
      [300, 0.2, 5],
      [342, 0.12, 4],
    ] as [number, number, number][]) {
      for (let i = 0; i < n; i++) {
        c.fillStyle = rgba('#ffe8e0', a);
        c.beginPath();
        c.ellipse(r() * W, y + (r() - 0.5) * 10, 60 + r() * 90, 5 + r() * 4, 0, 0, TAU);
        c.fill();
      }
    }
  }, 0.25);
  // the near slope calm and darker under the text
  const ng = ctx.createLinearGradient(0, 400, 0, H);
  ng.addColorStop(0, rgba('#1a0c14', 0));
  ng.addColorStop(1, rgba('#1a0c14', 0.4));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 400, W, H - 400);
}

/** The hummock the puffball grows on: a mound of moss and grass, a rim of heather round it, lit gold on its sun side. */
function hummock(ctx: Ctx, r: R): void {
  const x = BALL.x;
  const top = MOUND;
  const p = new Path2D();
  p.moveTo(x - 160, top + 40);
  p.bezierCurveTo(x - 120, top - 6, x - 60, top - 18, x, top - 16);
  p.bezierCurveTo(x + 70, top - 16, x + 130, top - 4, x + 170, top + 40);
  p.closePath();
  const g = ctx.createLinearGradient(x - 150, top - 18, x + 150, top + 40);
  g.addColorStop(0, '#9a8a4a');
  g.addColorStop(0.45, '#5a5a2a');
  g.addColorStop(1, '#2a2a1a');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  for (let i = 0; i < 260; i++) {
    const gx = x - 160 + r() * 330;
    const gy = top - 18 + r() * 60;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#c8b060' : '#4a4a22', 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + (r() - 0.3) * 4, gy - 3 - r() * 5);
    ctx.stroke();
  }
  ctx.restore();
  heather(ctx, r, x - 170, x + 180, top + 10, top + 46, 120, 7, 11, 0);
}

/** The near heather at the card's foot, out of focus, framing. */
function nearHeather(ctx: Ctx, r: R): void {
  softly(ctx, { x: 0, y: 470, w: W, h: 130 }, (c) => {
    heather(c, r, -20, 150, 510, 610, 40, 18, 26, 0);
    heather(c, r, 410, W + 20, 500, 610, 40, 18, 26, 0);
  }, 0.5);
}

// ——— the puffball ———

/** The puffball's warts: soft raised pads in a cellular pattern (1 on a pad, 0 in the grooves between). */
function wart(u: number, v: number): number {
  const x = u * 15;
  const y = v * 15;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const px = xi + i + vnoise((xi + i) * 3.1, (yi + j) * 1.7, 31) * 0.9;
      const py = yi + j + vnoise((xi + i) * 1.3, (yi + j) * 2.9, 37) * 0.9;
      const dd = Math.hypot(x - px, y - py);
      if (dd < d1) {
        d2 = d1;
        d1 = dd;
      } else if (dd < d2) d2 = dd;
    }
  return sat((d2 - d1) * 2.2);
}

/** The puffball painted pixel by pixel: a soft white ball, its skin like suede with faint cracks and brown flecks, the
 *  low sun behind it on the left glowing through its edge, the dawn's lavender in its shade, its foot in the grass. */
function* puffballSteps(R0: number): Generator<void, HTMLCanvasElement> {
  const S = Math.ceil(R0 * 2 + 8);
  const [c, x] = makeCanvas(S, S);
  const img = x.createImageData(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const L = [-0.55, -0.25, 0.8];
  const ln = Math.hypot(...L);
  for (let j = 0; j < S; j++) {
    // (a slice of rows at a time: the warts' cellular bumps are costly)
    if (j % 24 === 23) yield;
    for (let i = 0; i < S; i++) {
      const dx = (i + 0.5 - cx) / R0;
      // (a little flattened at its foot, as it sits)
      const dy = (j + 0.5 - cy) / (R0 * (j > cy ? 0.92 : 1));
      const d = Math.hypot(dx, dy);
      if (d > 1.01) continue;
      let nz = Math.sqrt(Math.max(0, 1 - d * d));
      // its warty skin: little raised pads (a cellular bump), bending the normal so each catches the light
      const wu = dx / (nz + 0.35);
      const wv = dy / (nz + 0.35);
      const e = 0.04;
      const h0 = wart(wu, wv);
      const gx = (wart(wu + e, wv) - h0) / e;
      const gy = (wart(wu, wv + e) - h0) / e;
      let nx = dx - gx * 0.025;
      let ny = dy - gy * 0.025;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const lam = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / ln);
      const sky = Math.max(0, -dy * 0.6 + nz * 0.4);
      // the skin: suede, shallow cracks into plates, brown flecks
      const u = dx / (nz + 0.4);
      const v = dy / (nz + 0.4);
      const n = fbm(u * 5, v * 5, 3, 3);
      const crack = Math.abs(vnoise(u * 7, v * 7, 9) - 0.5) < 0.035 ? 0.12 : 0;
      const fleck = vnoise(u * 30, v * 30, 4) > 0.82 ? 0.15 : 0;
      const base = 0.93 - crack * 0.5 - fleck * 0.5 + (n - 0.5) * 0.08 - (1 - h0) * 0.035;
      // backlit edge: the sun behind on the left glowing through the rim
      const rim = Math.max(0, d - 0.7) / 0.3;
      const back = rim * rim * Math.max(0, -dx * 0.75 - dy * 0.55 + 0.2) * 1.6;
      // (warm off-white, a dusty bloom over it; the dawn's lavender in its shade)
      let rr = base * (0.44 + lam * 0.62) * 252 + sky * 22 + back * 170;
      let gg = base * (0.41 + lam * 0.56) * 238 + sky * 14 + back * 120;
      let bb = base * (0.47 + lam * 0.38) * 214 + sky * 40 + back * 36;
      // its foot grubby and shaded where it sits in the grass
      if (dy > 0.55) {
        const k = (dy - 0.55) / 0.45;
        rr *= 1 - k * 0.45;
        gg *= 1 - k * 0.48;
        bb *= 1 - k * 0.55;
      }
      const o = (j * S + i) * 4;
      img.data[o] = Math.min(255, rr);
      img.data[o + 1] = Math.min(255, gg);
      img.data[o + 2] = Math.min(255, bb);
      img.data[o + 3] = Math.min(255, (1.01 - d) * 255 * R0 * 0.5);
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** The torn skin after the burst: the lower half of the ball split into ragged petals, dark spore mass inside. */
function skinImg(R0: number): HTMLCanvasElement {
  // (wider than the ball: its torn petals flop out past it)
  const S = Math.ceil(R0 * 2.6 + 8);
  const [c, x] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const r = rng(61);
  // (torn open into ragged petals of skin, some flopped outward over the grass, some still standing; never even)
  const petals = [0, 0.13, 0.22, 0.38, 0.47, 0.6, 0.71, 0.86, 1];
  x.beginPath();
  x.moveTo(cx - R0 * 1.15, cy + R0 * 0.36);
  for (let i = 1; i < petals.length; i++) {
    const a0 = Math.PI + petals[i - 1] * Math.PI;
    const a1 = Math.PI + petals[i] * Math.PI;
    const am = (a0 + a1) / 2;
    const tall = r() < 0.6 ? 0.04 + r() * 0.08 : 0.16 + r() * 0.12;
    const out = 1.06 + r() * 0.22;
    x.quadraticCurveTo(cx + Math.cos(a0 + 0.05) * R0 * 0.95, cy + R0 * 0.3 - R0 * 0.05, cx + Math.cos(am) * R0 * out + (r() - 0.5) * 6, cy + R0 * 0.3 - tall * R0);
    x.quadraticCurveTo(cx + Math.cos(a1 - 0.05) * R0 * 0.95, cy + R0 * 0.3 - R0 * 0.03, cx + Math.cos(a1) * R0 * 0.98, cy + R0 * 0.3);
  }
  x.lineTo(cx + R0 * 1.15, cy + R0 * 0.36);
  x.ellipse(cx, cy + R0 * 0.36, R0 * 1.08, R0 * 0.36, 0, 0, Math.PI);
  x.closePath();
  const g = x.createLinearGradient(cx - R0, 0, cx + R0, 0);
  g.addColorStop(0, '#f4e2c0');
  g.addColorStop(0.45, '#c8aa80');
  g.addColorStop(1, '#6a5060');
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = rgba('#5a4030', 0.6);
  x.lineWidth = 1;
  x.stroke();
  // the dark brown spore mass inside the cup
  x.fillStyle = '#5a4428';
  x.beginPath();
  x.ellipse(cx, cy + R0 * 0.3, R0 * 0.86, R0 * 0.17, 0, 0, TAU);
  x.fill();
  x.fillStyle = rgba('#a88050', 0.6);
  x.beginPath();
  x.ellipse(cx - R0 * 0.2, cy + R0 * 0.27, R0 * 0.42, R0 * 0.06, 0, 0, TAU);
  x.fill();
  // spores still smoking off it
  x.fillStyle = rgba('#c8a070', 0.35);
  for (let i = 0; i < 18; i++) {
    x.beginPath();
    x.arc(cx + (r() - 0.5) * R0 * 1.4, cy + R0 * 0.28 - r() * R0 * 0.2, 1 + r() * 2, 0, TAU);
    x.fill();
  }
  return c;
}

// ——— the live parts ———

const FOOT_LIGHT: FootLight = {
  key: { from: [-0.9, 0.1], lit: '#fff4e0', shade: '#c0a4b4' },
  bounce: { col: '#c86a7a', a: 0.15, h: 0.3 },
  rims: [{ from: [-0.95, -0.1], col: '#ffe0a0', w: 3, soft: 1.3, a: 0.9 }],
};

interface Parts {
  ball: HTMLCanvasElement;
  skin: HTMLCanvasElement;
  feet: LitFoot[];
  harold: LitFoot;
  gold: HTMLCanvasElement[];
  dusk: HTMLCanvasElement[];
}
const partsC = C.slot<Parts>();

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const ball = yield* puffballSteps(BALL.r);
  yield;
  const skin = skinImg(BALL.r);
  yield;
  const feet: LitFoot[] = [];
  for (const f of FEET) feet.push(yield* litFootSteps(f.id, STANCES.thrown.pose, f.w, { leg: 120, light: { ...FOOT_LIGHT, fade: [300, 240] } }));
  const harold = yield* litFootSteps('harold', STANCES.stomp.pose, STOMP_W, { leg: 220, light: FOOT_LIGHT });
  yield;
  // (the kit's billow masks are made the first time a page asks: a slice of their own, then each colour's)
  const gold = billows('#ffc870', true);
  yield;
  const dusk = billows('#6a4a58', true);
  return (partsC.v = { ball, skin, feet, harold, gold, dusk });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The beats (seconds). */
const B = {
  footIn: 0.35,
  hover: 0.95,
  stomp: 1.32,
  burst: 1.46,
  footOut0: 1.58,
  footOut1: 2.2,
  grow0: 4.4,
  grow1: 7.2,
};

/** The spore cloud: puffs thrown out along the ground in a ring and up in a dome, each with its own direction, speed
 *  and size (made once, the same each loop). */
const PUFFS = (() => {
  const r = rng(808);
  const out: { a: number; up: number; sp: number; s: number; v: number; d0: number }[] = [];
  // (the ring along the ground)
  for (let i = 0; i < 24; i++) out.push({ a: (i / 24) * TAU + r() * 0.2, up: r() * 0.12, sp: 0.85 + r() * 0.3, s: 0.5 + r() * 0.4, v: Math.floor(r() * 4), d0: r() * 0.06 });
  // (the dome billowing up out of the burst: puffs over a half sphere)
  for (let i = 0; i < 20; i++) out.push({ a: r() * TAU, up: 0.35 + r() * 0.65, sp: 0.35 + r() * 0.4, s: 0.7 + r() * 0.6, v: Math.floor(r() * 4), d0: 0.02 + r() * 0.12 });
  return out;
})();
const SPARKS = (() => {
  const r = rng(909);
  return Array.from({ length: 40 }, () => ({ a: r() * TAU, d: 0.3 + r() * 1.1, up: r(), ph: r() * TAU }));
})();

/** A thrown foot's pose at t: standing, hit by the ring (lifted and flung back, flipping over), landing, hopping back. */
function footAt(i: number, t: number): { x: number; y: number; rot: number; flipY: number; sq: number } {
  const f = FEET[i];
  const fly = sat((t - f.hit) / 0.8);
  const back = sat((t - 3.6 - i * 0.25) / 1.6);
  // (its idle hops fade out as it's hit and back in after its last hop home, so it never jumps)
  const idleOn = fly === 0 ? 1 : 1 - sat(fly * 8) + sstep(0.85, 1, back);
  const idle = Math.max(0, Math.sin(t * w(1.6) + i * 2)) * 9 * Math.min(1, idleOn);
  // (and between hops they shift their weight, leaning a little from side to side over their soles: never all still at
  // once; feetAt turns them round their middles, so the sole's slide is taken back here)
  const rock = (Math.sin(t * w(2.4) + i * 2.6) * 0.045 + Math.sin(t * w(5.5) + i * 1.1) * 0.014) * Math.min(1, idleOn);
  const lean = Math.sin(rock) * f.w * 0.62;
  let x = f.x + lean;
  let y = f.y - idle;
  let rot = rock;
  let flipY = 1;
  let sq = 0;
  if (fly > 0 && back < 1) {
    // out: an arc back and up, a whole turn over backwards
    const e = 1 - (1 - fly) * (1 - fly);
    x = f.x + lean + f.away[0] * e;
    y = f.y + f.away[1] * e - Math.sin(Math.PI * fly) * (90 + f.w * 0.3);
    rot = f.spin * TAU * e + rock;
    if (fly >= 1) {
      // landed out there; a squash, then hops home
      const land = t - f.hit - 0.8;
      sq = land < 0.2 ? Math.sin((land / 0.2) * Math.PI) * 0.1 : 0;
      const hb = back;
      if (hb > 0) {
        const hops = 3;
        const k = hb * hops;
        const hop = Math.sin((k % 1) * Math.PI);
        x = lerp(f.x + f.away[0], f.x, hb) + lean;
        y = lerp(f.y + f.away[1], f.y, hb) - hop * 16;
      }
    }
  }
  return { x, y, rot, flipY, sq };
}

interface Pose {
  /** Harold's sole's y; the puffball's squash (0 … 1 just before it bursts), its size (0 gone … 1 full), the skin's. */
  harold: number;
  squash: number;
  ball: number;
  skin: number;
  /** Time since the burst (s; negative before it). */
  since: number;
}

function poseAt(t: number): Pose {
  const inK = sstep(B.footIn, B.hover, t);
  const slam = sat((t - (B.stomp - 0.18)) / 0.18);
  const away = sstep(B.footOut0, B.footOut1, t);
  let hy = lerp(-240, BALL.y - BALL.r - 34, inK);
  hy = lerp(hy, BALL.y - BALL.r * 0.55, slam * slam);
  hy = lerp(hy, -300, away * away);
  const squash = t > B.stomp - 0.05 && t < B.burst ? sat((t - B.stomp + 0.05) / (B.burst - B.stomp + 0.05)) : 0;
  const grow = sstep(B.grow0, B.grow1, t);
  const ball = t < B.burst ? 1 : grow;
  const skin = t < B.burst ? 0 : sstep(B.burst + 0.3, B.burst + 0.75, t) * (1 - sstep(B.grow0 + 0.6, B.grow1 - 0.4, t));
  return { harold: hy, squash, ball, skin, since: t - B.burst };
}

/** The puffball: whole and swelling; squashed under the foot; burst (its skin a torn cup); a new one swelling. */
function ballAt(ctx: Ctx, P: Parts, p: Pose, t: number): void {
  const R0 = BALL.r;
  const foot = MOUND - 8;
  // the torn skin of the last one
  if (p.skin > 0.01) {
    ctx.save();
    ctx.globalAlpha = p.skin;
    const k = lerp(0.75, 1, p.skin);
    const S = P.skin.width * k;
    ctx.drawImage(P.skin, BALL.x - S / 2, foot - S / 2 - R0 * 0.25 * k + (1 - k) * 20, S, S);
    ctx.restore();
  }
  // (bursting: for a moment it's still there, split and slumping as the spores pour out of it)
  const pop = p.since > 0 && p.since < 0.75 ? 1 - p.since / 0.75 : 0;
  if (pop > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, pop * 1.6);
    // (from the squash under his foot: a split-second swell as it bursts, then the slump)
    const sx = lerp(1.36, 1.25, pop);
    const sy = lerp(0.42, 0.62, pop) + 0.22 * Math.sin(Math.PI * sat((1 - pop) / 0.5));
    const S = P.ball.width;
    ctx.drawImage(P.ball, BALL.x - (S / 2) * sx, foot - S * sy + 4 * sy, S * sx, S * sy);
    // its split: a dark ragged tear across its top, spores welling out
    ctx.fillStyle = rgba('#5a4028', 0.9);
    ctx.beginPath();
    ctx.ellipse(BALL.x, foot - S * sy * 0.82, R0 * 0.7 * sx * (1 - pop * 0.4), R0 * 0.16 * (1 - pop * 0.3), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (p.ball <= 0.01) return;
  // (it breathes a little while it's whole; it swells out of the ground when it grows back)
  const breathe = 1 + Math.sin(t * w(1)) * 0.018;
  const k = (p.ball < 1 ? p.ball ** 0.8 : 1) * breathe;
  const sx = k * (1 + p.squash * 0.25);
  const sy = k * (1 - p.squash * 0.38);
  const S = P.ball.width;
  groundShadow(ctx, BALL.x + 14, foot + 2, R0 * 1.05 * sx, 9 * sx, 0.5, '#2a1420');
  ctx.drawImage(P.ball, BALL.x - (S / 2) * sx, foot - S * sy + 4 * sy, S * sx, S * sy);
  // its gold halo from the sun behind it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, BALL.x - R0 * 0.55 * sx, foot - R0 * sy * 1.2, R0 * 0.9 * k, '#ffd080', 0.2 * k);
  ctx.restore();
}

/** The burst: a bright ring racing out over the heather (flattened: it lies on the ground), puffs flung out along it and
 *  up in a dome, lit gold through by the low sun, darker where they're thick; sparkles of spores; all settling. */
function burstAt(ctx: Ctx, P: Parts, p: Pose): void {
  const s = p.since;
  if (s < 0 || s > 4.4) return;
  const cx = BALL.x;
  const cy = MOUND - 6;
  // the flash at the heart
  if (s < 0.4) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, cx, cy - 40, 120 + s * 200, '#fff4d0', 0.9 * (1 - s / 0.4) ** 2);
    ctx.restore();
  }
  // the fountain out of the split: speckled puffs and grains thrown up and outward, lit gold
  if (s < 1.2) {
    const top = cy - BALL.r * 1.3;
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + ((i / 11) * 2 - 1) * 1.1;
      const go = 1 - Math.exp(-s * (4 + (i % 3)));
      const d = go * (70 + (i % 4) * 18);
      const x = cx + Math.cos(a) * d * 1.3;
      const y = top + Math.sin(a) * d * 0.9 + s * s * 40;
      const size = 26 + go * 34;
      const a2 = Math.min(1, s * 10) * (1 - s / 1.2);
      ctx.globalAlpha = a2 * 0.55;
      ctx.drawImage(P.dusk[i % 4], x - size * 0.4, y - size * 0.35, size * 0.8, size * 0.8);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a2 * 0.5;
      ctx.drawImage(P.gold[i % 4], x - size / 2, y - size / 2, size, size);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 30; i++) {
      const a = -Math.PI / 2 + (((i * 0.618) % 1) * 2 - 1) * 1.3;
      const go = 1 - Math.exp(-s * 5);
      const d = go * (60 + ((i * 37) % 11) * 9);
      ctx.fillStyle = rgba('#fff0c0', 0.9 * (1 - s / 1.2));
      ctx.fillRect(cx + Math.cos(a) * d * 1.4, top + Math.sin(a) * d + s * s * 60, 1.8, 1.8);
    }
    ctx.restore();
  }
  // the ring: out over the ground, fast then slowing; a bright edge, a softer wake behind it
  const rk = 1 - Math.exp(-s * 8);
  const R = 40 + rk * 230;
  const ra = Math.max(0, 1 - s / 1.2);
  if (ra > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffb850', 0.45 * ra);
    ctx.lineWidth = 9 * ra + 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 0.05, R * 0.985, R * 0.167, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fffbe8', ra);
    ctx.lineWidth = 2.6 * ra + 0.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 0.05, R, R * 0.17, 0, 0, TAU);
    ctx.stroke();
    // spore dust in its wake, thrown up off the heather
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      const rr = R * (0.86 + ((i * 37) % 7) * 0.012);
      ctx.fillStyle = rgba('#d8b080', 0.35 * ra);
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * rr, cy + R * 0.05 + Math.sin(a) * rr * 0.17 - 4, 6 + R * 0.02, 3 + R * 0.008, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // the cloud: puffs thrown out with the ring (low) and up (the dome), growing, slowing, thinning; the dusk side dark
  const fade = 1 - sstep(1.6, 3.6, s);
  // (two passes: the dusky cores in their own shade, then the gold lit through from the sun behind, the light adding)
  for (const gold of [false, true]) {
    if (gold) ctx.globalCompositeOperation = 'lighter';
    for (const pf of PUFFS) {
      const ss = s - pf.d0;
      if (ss <= 0) continue;
      const go = 1 - Math.exp(-ss * 2.6 * pf.sp);
      const dist = go * (pf.up > 0.3 ? 170 : 260) * pf.sp;
      const x = cx + Math.cos(pf.a) * dist + ss * 10;
      const y = cy - 30 + Math.sin(pf.a) * dist * 0.24 - pf.up * go * 105 - ss * 3;
      const size = (40 + go * 70) * pf.s;
      const a = Math.min(1, ss * 8) * fade * (pf.up > 0.3 ? 0.55 : 0.7);
      if (a < 0.01) continue;
      if (gold) {
        ctx.globalAlpha = a * 0.56;
        ctx.drawImage(P.gold[pf.v], x - size / 2, y - size / 2, size, size);
      } else {
        ctx.globalAlpha = a * 0.6;
        ctx.drawImage(P.dusk[pf.v], x - size * 0.42 + size * 0.1, y - size * 0.42 + size * 0.08, size * 0.84, size * 0.84);
      }
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  // spores glittering in the light, drifting down
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const sp of SPARKS) {
    const go = 1 - Math.exp(-s * 2);
    const x = cx + Math.cos(sp.a) * sp.d * 200 * go + s * 14;
    const y = cy - 40 + Math.sin(sp.a) * sp.d * 60 * go - sp.up * 120 * go + s * s * 6;
    const tw = 0.5 + 0.5 * Math.sin(s * 9 + sp.ph);
    ctx.fillStyle = rgba('#fff4d0', 0.8 * tw * fade);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.restore();
}

/** Harold: down out of the sky onto the puffball, the stamp, and away up again in the cloud. */
function haroldAt(ctx: Ctx, P: Parts, p: Pose): void {
  if (p.harold < -20) return;
  drawLitFoot(ctx, P.harold, { tilt: 0, lift: 0, sx: 1 + p.squash * 0.05, sy: 1 - p.squash * 0.05 }, BALL.x + 6, p.harold, STOMP_W);
}

/** The three feet round it: on the heather, then flung back flipping by the ring, home again. */
function feetAt(ctx: Ctx, P: Parts, t: number, back: boolean): void {
  for (const [i, f] of FEET.entries()) {
    if ((f.y < MOUND) !== back) continue;
    const s = footAt(i, t);
    const air = f.y - s.y;
    groundShadow(ctx, s.x + 8, f.y + 2, f.w * 0.5 * Math.max(0.3, 1 - air / 200), f.w * 0.07, 0.7 * Math.max(0.35, 1 - air / 160), '#24101c');
    // (turning round its middle: the sole's place moves round as it flips)
    const h = f.w * 0.62;
    const cxm = s.x;
    const cym = s.y - h;
    const sx = cxm - Math.sin(s.rot) * h;
    const sy = cym + Math.cos(s.rot) * h * s.flipY;
    drawLitFoot(ctx, P.feet[i], { tilt: s.rot, lift: 0, sx: 1 + s.sq, sy: (1 - s.sq) * s.flipY }, sx, sy, f.w);
  }
}

/** Mist drifting slowly along the dip (two soft bands, a whole width a loop). */
function mist(ctx: Ctx, t: number): void {
  for (let i = 0; i < 2; i++) {
    const off = ((t / LOOP) * (i ? -1 : 1) * W + i * 200) % W;
    for (const k of [-1, 0, 1]) {
      const x = off + k * W;
      ctx.save();
      ctx.globalAlpha = 0.22;
      glowFast(ctx, x + 140, HZ + 34 + i * 12, 120, '#fff0e0', 0.5);
      glowFast(ctx, x + 420, HZ + 30 + i * 14, 100, '#fff0e0', 0.5);
      ctx.restore();
    }
  }
}

function scene(ctx: Ctx, t: number): void {
  const P = partsAt();
  const p = poseAt(t);
  mist(ctx, t);
  feetAt(ctx, P, t, true);
  ballAt(ctx, P, p, t);
  burstAt(ctx, P, p);
  haroldAt(ctx, P, p);
  feetAt(ctx, P, t, false);
}

/** The still: the ring just past the three feet, all three mid-flip, the cloud going up gold, Harold lifting away. */
const STILL_T = 1.7;

export const SUPERNOVA_CARD: CardSceneSpec = {
  id: 'supernova',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 290, y: 200, r: 110 },
  // (the list row: the puffball, the ring and the three feet round it)
  row: { x: 40, y: 90, w: 480, h: 300 },
  budget: 4.5 * 1048576,
  layers: [
    { id: 'sky', depth: 0.9, box: { x: 0, y: 0, w: W, h: HZ + 40 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'moor', depth: 0.7, box: { x: 0, y: HZ - 6, w: W, h: H - HZ + 6 }, draw: (ctx, r) => moor(ctx, r) },
    { id: 'hummock', depth: 0.45, box: { x: BALL.x - 200, y: MOUND - 30, w: 400, h: 100 }, draw: (ctx, r) => hummock(ctx, r) },
    { id: 'near', depth: 0.15, box: { x: 0, y: 470, w: W, h: 130 }, draw: (ctx, r) => nearHeather(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: 470 }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffd8b0', 0.05, { warm: '#ffb070', cool: '#6a5aa8', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#1a0a14', 0.5),
};

registerCardScene(SUPERNOVA_CARD, (k) => {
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
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
