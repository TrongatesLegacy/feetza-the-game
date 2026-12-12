// Rainbow Road's card (Legendary: full art, layered, tilting): the end of the rainbow (batch 5's concept gate, RR1).
// Rolling green coastal hills on a warm afternoon just after a summer shower: the storm moving off to the left (its
// slate bank and a veil of rain over the far fields), the sky clearing blue behind, the sun on the wet hills, mist
// lying in the valley, the sea glinting beyond. A vivid double rainbow arcs over the valley, its near leg coming down
// right in front of us on the meadow by an old iron pot of gold. Down it slides a shiny foot (the game's Pedicure Patty,
// prismatic, glittering, a white-gold glow) as if it were a playground slide, faster and faster, and lands at its end
// with a burst of sparkle and a splash in the puddle, beside the pot; three plain feet in the wet meadow gawp, rocked
// back. It shimmers, gives a happy hop and twinkles away, and the next one pops out at the top of the arc. Below: the
// wet meadow running down to us, puddles mirroring the arc and the sky, grass and clover beaded with rain.
//
// Far to near: the sky, the hills and the rainbow (0.8), the meadow (0.5), the near grass (0.3); live: the shiny foot,
// its trail and sparkles, the gawpers, the puddle's ripples, the drips' glints.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegOn, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { coinPile, twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('rainbowroad');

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
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The sea's line far off on the right, and the meadow's ground line where the rainbow comes down. */
const SEA = 206;
const GROUND = 300;
/** The sun: behind us, high on the left (a rainbow stands opposite the sun). */
const SUN = { x: -80, y: -60 };

// ——— the rainbow's path ———

/** The primary bow's centre line: a cubic from its far foot in the valley, over the top, down to its near foot on the
 *  meadow in front of us (it comes towards us, so it widens as it comes down). */
const P0: [number, number] = [52, 238];
const P1: [number, number] = [78, 52];
const P2: [number, number] = [318, 18];
const P3: [number, number] = [366, GROUND + 4];
function bez(t: number): [number, number] {
  const u = 1 - t;
  return [
    u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0],
    u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1],
  ];
}
/** Its tangent's angle at t. */
function bezAng(t: number): number {
  const [a, b] = bez(Math.max(0, t - 0.002));
  const [c, d] = bez(Math.min(1, t + 0.002));
  return Math.atan2(d - b, c - a);
}
/** Its width at t (narrow far off, wide where it comes down near us). */
const bowW = (t: number) => lerp(14, 80, Math.pow(t, 1.9));
/** The bands from the outside (red) in (violet). */
const BANDS = ['#ff3a2a', '#ff8a1a', '#ffe02a', '#4ad84a', '#2a9aff', '#4a4ae8', '#9a4ae0'];

/** A bow along the path: bands laid side by side across it, `rev` for the secondary bow (its colours reversed),
 *  `off` to move it outwards, `a` its strength; faded at both feet (into the mist and onto the grass). */
function bow(ctx: Ctx, o: { off?: number; scale?: number; rev?: boolean; a: number; t0?: number; t1?: number }): void {
  const N = 90;
  const off = o.off ?? 0;
  const sc = o.scale ?? 1;
  const bands = o.rev ? [...BANDS].reverse() : BANDS;
  const t0 = o.t0 ?? 0;
  const t1 = o.t1 ?? 1;
  for (let b = 0; b < bands.length; b++) {
    ctx.fillStyle = bands[b];
    for (let i = 0; i < N; i++) {
      const ta = lerp(t0, t1, i / N);
      const tb = lerp(t0, t1, (i + 1) / N);
      const pa = bez(ta);
      const pb = bez(tb);
      const na = bezAng(ta) - Math.PI / 2;
      const nb = bezAng(tb) - Math.PI / 2;
      const wa = bowW(ta) * sc;
      const wb = bowW(tb) * sc;
      // (band b's two edges across the bow, outside first: the outside of the arc is its normal's side)
      const ea0 = off + wa / 2 - (b / bands.length) * wa;
      const ea1 = off + wa / 2 - ((b + 1) / bands.length) * wa;
      const eb0 = off + wb / 2 - (b / bands.length) * wb;
      const eb1 = off + wb / 2 - ((b + 1) / bands.length) * wb;
      // (fading in from its far foot in the mist, and out where it touches the grass)
      const fa = sat(ta / 0.12) * (1 - sstep(0.8, 0.97, ta));
      ctx.globalAlpha = o.a * fa;
      ctx.beginPath();
      ctx.moveTo(pa[0] + Math.cos(na) * ea0, pa[1] + Math.sin(na) * ea0);
      ctx.lineTo(pb[0] + Math.cos(nb) * eb0, pb[1] + Math.sin(nb) * eb0);
      ctx.lineTo(pb[0] + Math.cos(nb) * eb1, pb[1] + Math.sin(nb) * eb1);
      ctx.lineTo(pa[0] + Math.cos(na) * ea1, pa[1] + Math.sin(na) * ea1);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** The whole double rainbow as light over the sky: the sky brighter inside the primary bow, darker between the two
 *  (Alexander's band), the secondary faint outside with its colours reversed, the primary vivid; soft-edged. */
function rainbow(ctx: Ctx): void {
  // the light inside the primary, and the dark band between the bows (in the sky: the land in front isn't lit by it)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  for (let x = W; x >= 0; x -= 8) ctx.lineTo(x, Math.min(ridgeTop(0, x), x > 330 ? SEA : 999));
  ctx.closePath();
  ctx.clip();
  softly(ctx, { x: 0, y: 0, w: W, h: GROUND + 20 }, (c) => {
    c.globalAlpha = 0.16;
    c.fillStyle = '#ffffff';
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const [x, y] = bez(t);
      const n = bezAng(t) - Math.PI / 2;
      const e = -bowW(t) / 2;
      i ? c.lineTo(x + Math.cos(n) * e, y + Math.sin(n) * e) : c.moveTo(x + Math.cos(n) * e, y + Math.sin(n) * e);
    }
    c.closePath();
    c.fill();
  }, 0.25, 'screen');
  softly(ctx, { x: 0, y: 0, w: W, h: GROUND + 20 }, (c) => {
    c.globalAlpha = 0.14;
    c.strokeStyle = '#1a2240';
    c.lineWidth = 34;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = 0.08 + (i / 60) * 0.84;
      const [x, y] = bez(t);
      const n = bezAng(t) - Math.PI / 2;
      const e = bowW(t) / 2 + 26;
      i ? c.lineTo(x + Math.cos(n) * e, y + Math.sin(n) * e) : c.moveTo(x + Math.cos(n) * e, y + Math.sin(n) * e);
    }
    c.stroke();
  }, 0.25, 'multiply');
  ctx.restore();
  // the secondary bow (faint, wider, colours reversed), then the primary
  softly(ctx, { x: 0, y: 0, w: W, h: GROUND + 20 }, (c) => bow(c, { off: 56, scale: 1.15, rev: true, a: 0.88, t1: 0.9 }), 0.5, 'screen');
  softly(ctx, { x: 0, y: 0, w: W, h: GROUND + 20 }, (c) => bow(c, { a: 0.9 }), 0.6, 'screen');
  // its core a touch denser (the bands overlapping as real bows do), so it reads against the bright sky on the right
  softly(ctx, { x: 0, y: 0, w: W, h: GROUND + 20 }, (c) => bow(c, { a: 0.35 }), 0.6, 'source-over');
  // where it comes down: a soft glow of coloured mist on the wet grass, and where its far foot stands in the valley
  softly(ctx, { x: 0, y: 160, w: W, h: GROUND - 120 }, (c) => {
    const g = c.createRadialGradient(P3[0], P3[1] - 16, 0, P3[0], P3[1] - 16, 70);
    g.addColorStop(0, rgba('#fff8e8', 0.55));
    g.addColorStop(0.4, rgba('#d8f0ff', 0.25));
    g.addColorStop(1, rgba('#d8f0ff', 0));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(P3[0], P3[1] - 16, 80, 40, 0, 0, TAU);
    c.fill();
    const g2 = c.createRadialGradient(P0[0], P0[1], 0, P0[0], P0[1], 40);
    g2.addColorStop(0, rgba('#f8fff0', 0.4));
    g2.addColorStop(1, rgba('#f8fff0', 0));
    c.fillStyle = g2;
    c.fillRect(P0[0] - 40, P0[1] - 40, 80, 80);
  }, 0.5, 'screen');
}

// ——— the sky and the far land ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, SEA + 10);
  g.addColorStop(0, '#4a86d0');
  g.addColorStop(0.6, '#8ab8e0');
  g.addColorStop(1, '#e0e8e0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, SEA + 10);
  // the storm moving off to the left: a slate bank, darker towards the upper left
  const dg = ctx.createRadialGradient(-40, 40, 0, -40, 40, 380);
  dg.addColorStop(0, rgba('#36405a', 0.9));
  dg.addColorStop(0.55, rgba('#56627a', 0.65));
  dg.addColorStop(1, rgba('#6a7890', 0));
  ctx.fillStyle = dg;
  ctx.fillRect(0, 0, W, SEA + 10);
  for (const [x, y, cw, ch, a] of [
    [60, 70, 260, 70, 0.95],
    [170, 30, 300, 50, 0.9],
    [20, 150, 200, 50, 0.85],
    [250, 110, 160, 30, 0.6],
  ] as [number, number, number, number, number][]) {
    cloud(ctx, r, x, y, cw, ch, { kind: 'bank', lit: '#e4e6ee', body: '#6a7690', shadow: '#363e54', sunX: SUN.x + 300, sunY: SUN.y, rim: 0.7, a });
  }
  // a veil of rain falling from it over the far fields
  softly(ctx, { x: -40, y: 80, w: 340, h: 160 }, (c) => {
    const rr = rng(4);
    c.lineWidth = 2.5;
    for (let i = 0; i < 70; i++) {
      const x = rr() * 230;
      // (thinning out towards its edge, where the shower is passing)
      c.strokeStyle = rgba('#5a6880', 0.5 * (1 - x / 260));
      c.beginPath();
      c.moveTo(x, 110 + rr() * 30);
      c.lineTo(x - 18, 228);
      c.stroke();
    }
  }, 0.3);
  // the clearing on the right: sunlit cumulus, their tops white, their bases grey with the shower's last
  for (const [x, y, cw, ch, a] of [
    [470, 96, 170, 60, 0.95],
    [400, 160, 140, 34, 0.85],
    [540, 170, 110, 26, 0.8],
    [330, 60, 90, 24, 0.55],
  ] as [number, number, number, number, number][]) {
    cloud(ctx, r, x, y, cw, ch, { kind: 'cumulus', lit: '#ffffff', body: '#e8ecf4', shadow: '#8a98b4', sunX: SUN.x, sunY: SUN.y, rim: 0.4, a });
  }
}

/** The far land: the sea beyond the hills on the right (glinting), a headland with its white cliffs, far hills in a
 *  patchwork of fields and hedgerows hazed blue, a farm, the valley's mist. */
function farLand(ctx: Ctx, r: R): void {
  const AIR = '#b8c8d8';
  // the sea
  const sg = ctx.createLinearGradient(0, SEA - 4, 0, SEA + 30);
  sg.addColorStop(0, '#6a98c0');
  sg.addColorStop(1, '#4a7aa8');
  ctx.fillStyle = sg;
  ctx.fillRect(0, SEA - 2, W, 40);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rgba('#fff8e0', 0.4 + r() * 0.4);
    ctx.fillRect(260 + r() * 300, SEA + r() * 14, 2 + r() * 6, 0.8);
  }
  // the headland on the far right: green top, white cliff face lit
  ctx.fillStyle = mix('#5a8a4a', AIR, 0.5);
  ctx.beginPath();
  ctx.moveTo(470, SEA + 2);
  ctx.quadraticCurveTo(500, SEA - 22, 560, SEA - 26);
  ctx.lineTo(560, SEA + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix('#f0ece0', AIR, 0.35);
  ctx.beginPath();
  ctx.moveTo(478, SEA + 2);
  ctx.quadraticCurveTo(500, SEA - 12, 560, SEA - 16);
  ctx.lineTo(560, SEA + 4);
  ctx.closePath();
  ctx.fill();
  // ridges of far hills, each nearer one greener and less hazed, painted a pixel at a time: rolling, the slopes facing
  // the sun (on the left) lit and the far sides in shade, a patchwork of fields (irregular, foreshortened) bounded by
  // dark hedgerows, trees in the hedges
  farHills(ctx, r);
  // a farm on the middle ridge: white walls, a dark roof
  ctx.fillStyle = mix('#f0e8d8', AIR, 0.4);
  ctx.fillRect(196, 226, 12, 6);
  ctx.fillStyle = mix('#5a4a48', AIR, 0.4);
  ctx.beginPath();
  ctx.moveTo(194, 226);
  ctx.lineTo(202, 221);
  ctx.lineTo(210, 226);
  ctx.closePath();
  ctx.fill();
  // the valley's mist lying low between the ridges
  softly(ctx, { x: -40, y: 220, w: W + 80, h: 70 }, (c) => {
    c.fillStyle = rgba('#f0f4f4', 0.28);
    c.beginPath();
    c.ellipse(200, 252, 260, 9, -0.02, 0, TAU);
    c.fill();
    c.fillStyle = rgba('#f8f8f4', 0.4);
    c.beginPath();
    c.ellipse(80, 244, 140, 12, 0, 0, TAU);
    c.fill();
  }, 0.25);
}

/** The far ridges: their base line, haze, height and green. */
const RIDGES: [number, number, number, string][] = [
  [216, 0.42, 12, '#4a8a3e'],
  [238, 0.26, 16, '#3e8436'],
  [258, 0.12, 18, '#3a7a2e'],
];
const ridgeTop = (i: number, x: number) => {
  const [base, , amp] = RIDGES[i];
  return base - amp * (0.55 + 0.45 * Math.sin(x * 0.011 + base) + 0.3 * Math.sin(x * 0.029 + base * 2));
};

function farHills(ctx: Ctx, r: R): void {
  const AIR = [168, 188, 208];
  const y0 = 180;
  const y1 = GROUND - 6;
  const Wp = W;
  const Hp = y1 - y0;
  const [c, x] = makeCanvas(Wp, Hp);
  const img = x.createImageData(Wp, Hp);
  const d = img.data;
  const hexRgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const FIELD = ['#5a9a3a', '#7aa848', '#b0a848', '#4a8a34', '#98a044', '#5a9a3c', '#6a9a40'].map(hexRgb);
  // each ridge's fields: seeds along it (x, depth below its crest), a colour each
  const seeds = RIDGES.map(() => Array.from({ length: 34 }, () => ({ x: r() * (W + 60) - 30, v: r() * 40, c: FIELD[Math.floor(r() * FIELD.length)], tree: r() < 0.5 })));
  for (let j = 0; j < Hp; j++) {
    const y = y0 + j + 0.5;
    for (let i = 0; i < Wp; i++) {
      const xx = i + 0.5;
      // (the nearest ridge whose crest is above this point covers it)
      let ri = -1;
      for (let k = RIDGES.length - 1; k >= 0; k--) {
        if (y >= ridgeTop(k, xx)) {
          ri = k;
          break;
        }
      }
      if (ri < 0) continue;
      if (ri === 0 && xx > 330) continue;
      const [, haze, , col] = RIDGES[ri];
      const below = y - ridgeTop(ri, xx);
      // the field: the nearest seed, distances foreshortened (fields seen from the side are flat)
      let d1 = 1e9;
      let d2 = 1e9;
      let best = seeds[ri][0];
      for (const sd of seeds[ri]) {
        const dd = Math.hypot((xx - sd.x) * 0.5, (below - sd.v) * 2.2);
        if (dd < d1) {
          d2 = d1;
          d1 = dd;
          best = sd;
        } else if (dd < d2) d2 = dd;
      }
      let rgb = best.c.map((v, k2) => v * 0.7 + hexRgb(col)[k2] * 0.3);
      // the slope's light: rising to the left faces the sun
      const sl = ridgeTop(ri, xx + 3) - ridgeTop(ri, xx - 3);
      const lit = Math.max(-0.3, Math.min(0.25, sl * 0.09)) - 0.12 - below * 0.004;
      rgb = rgb.map((v) => v * (1 + lit));
      // hedgerows between the fields, trees in them
      const edge = d2 - d1;
      if (edge < 1.3) rgb = rgb.map((v) => v * 0.42);
      else if (edge < 2.4) rgb = rgb.map((v) => v * 0.78);
      if (best.tree && edge < 3.5 && vnoiseLite(xx * 0.4, below * 0.9) > 0.72) rgb = rgb.map((v) => v * 0.38);
      // the haze
      const hz = haze * (1 - Math.min(0.5, below * 0.01));
      const p = (j * Wp + i) * 4;
      d[p] = rgb[0] + (AIR[0] - rgb[0]) * hz;
      d[p + 1] = rgb[1] + (AIR[1] - rgb[1]) * hz;
      d[p + 2] = rgb[2] + (AIR[2] - rgb[2]) * hz;
      d[p + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, y0);
  // each crest's line, a touch of the sun on it
  for (let k = 0; k < RIDGES.length; k++) {
    ctx.strokeStyle = rgba('#eef4c0', 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let xx = 0; xx <= (k === 0 ? 330 : W); xx += 4) (xx ? ctx.lineTo(xx, ridgeTop(k, xx)) : ctx.moveTo(xx, ridgeTop(k, xx)));
    ctx.stroke();
  }
}

/** A cheap value noise (0…1) for the hedges' trees. */
function vnoiseLite(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h2 = (a: number, b: number) => hash(a * 57.3 + b * 131.7);
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v);
}

// ——— the meadow ———

/** The meadow's ground line (its top edge against the valley's mist): a low rise on the left where the gawpers stand,
 *  the slope down into the valley on the right. */
const meadowTop = (x: number) => 270 - (x < 260 ? (260 - x) * 0.05 : 0) + Math.sin(x * 0.02) * 3 + (x > 420 ? (x - 420) * 0.12 : 0);

/** The puddles in the meadow: where they lie (screen), their size. */
const PUDDLES: { x: number; y: number; rx: number; ry: number }[] = [
  { x: 372, y: 318, rx: 52, ry: 8 },
  { x: 232, y: 372, rx: 96, ry: 14 },
  { x: 480, y: 404, rx: 62, ry: 11 },
  { x: 300, y: 486, rx: 168, ry: 30 },
];

/** A puddle's outline: an ellipse with a ragged, lobed edge (the water filling the ground's dips). */
function puddlePath(p: { x: number; y: number; rx: number; ry: number }): Path2D {
  const path = new Path2D();
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    const wob = 1 + 0.12 * Math.sin(a * 3 + p.x) + 0.08 * Math.sin(a * 5 + p.y) + 0.05 * Math.sin(a * 9);
    const x = p.x + Math.cos(a) * p.rx * wob;
    const y = p.y + Math.sin(a) * p.ry * wob;
    i ? path.lineTo(x, y) : path.moveTo(x, y);
  }
  path.closePath();
  return path;
}

/** A puddle's reflection: the sky and the rainbow mirrored about the ground line (squashed a little, as a flat mirror
 *  low down shows it), darkened, the meadow's mud at its rim. */
function puddle(ctx: Ctx, p: { x: number; y: number; rx: number; ry: number }, src: HTMLCanvasElement): void {
  const path = puddlePath(p);
  ctx.save();
  ctx.clip(path);
  // (a flat mirror on the ground: a far puddle shows the sky low over the horizon, a near one, looked down into, the
  //  sky high overhead and the top of the arc; upside down)
  const ys = lerp(232, 60, sat((p.y - 300) / 200));
  const k = lerp(1.1, 2.2, sat((p.y - 300) / 200));
  ctx.translate(0, p.y);
  ctx.scale(1, -k);
  ctx.translate(0, -ys);
  ctx.drawImage(src, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.clip(path);
  // darker and browner towards its near edge (the water's own colour), a rim of mud
  const g = ctx.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry);
  g.addColorStop(0, rgba('#20302a', 0.1));
  g.addColorStop(1, rgba('#20302a', 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
  ctx.restore();
  // its edge: wet mud, grass blades standing in the water at the rim
  ctx.strokeStyle = rgba('#4a4026', 0.28);
  ctx.lineWidth = Math.max(1.2, p.ry * 0.12);
  ctx.stroke(path);
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = rgba('#f0f8f0', 0.35);
  ctx.lineWidth = 1;
  ctx.translate(0, 1.5);
  ctx.stroke(path);
  ctx.restore();
  const rr = rng(Math.round(p.x));
  for (let i = 0; i < p.rx * 1.2; i++) {
    const a = rr() * TAU;
    const x = p.x + Math.cos(a) * p.rx * (0.9 + rr() * 0.15);
    const y = p.y + Math.sin(a) * p.ry * (0.9 + rr() * 0.15);
    const len = 2 + (p.ry / 30) * 10 * rr();
    ctx.strokeStyle = rr() < 0.5 ? '#2a5a22' : '#6a9a40';
    ctx.lineWidth = 0.8 + p.ry / 30;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rr() - 0.5) * 3, y - len);
    ctx.stroke();
  }
}

/** What the puddles mirror: the sky and the rainbow, painted once. */
function skyForMirror(r: R): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, GROUND + 20);
  sky(x, r);
  rainbow(x);
  return c;
}

/** The meadow: wet grass from the rise down to us, the sun on it (warm), its shade cool; tufts and blades, clover and
 *  buttercups, raindrops beaded on them; the puddles; an old iron pot of gold where the rainbow comes down. */
function meadow(ctx: Ctx, r: R): void {
  const top = new Path2D();
  top.moveTo(-10, H + 10);
  for (let x = -10; x <= W + 10; x += 6) top.lineTo(x, meadowTop(x));
  top.lineTo(W + 10, H + 10);
  top.closePath();
  ctx.save();
  ctx.clip(top);
  const g = ctx.createLinearGradient(0, 260, 0, H);
  g.addColorStop(0, '#8ab05a');
  g.addColorStop(0.35, '#5a8a3c');
  g.addColorStop(1, '#2a5426');
  ctx.fillStyle = g;
  ctx.fillRect(0, 250, W, H - 250);
  surface(ctx, r, { x: 0, y: 250, w: W, h: H - 250 }, '#5a8a3c', { over: true, warm: '#a8c060', cool: '#2a5040', vary: 0.8, cells: 5, strokes: 0.6 });
  // the ground's swells and tussocks: sunlit tops, shaded hollows, soft
  softly(ctx, { x: 0, y: 250, w: W, h: H - 250 }, (c) => {
    for (let i = 0; i < 70; i++) {
      const y = 280 + Math.pow(r(), 0.8) * (H - 280);
      const x = r() * W;
      const k = (y - 250) / 350;
      const rx = 20 + k * 70 * (0.5 + r());
      c.fillStyle = rgba('#1e3a1e', 0.22);
      c.beginPath();
      c.ellipse(x + rx * 0.2, y + rx * 0.08, rx, rx * 0.22, 0, 0, TAU);
      c.fill();
      c.fillStyle = rgba('#d8e8a0', 0.2);
      c.beginPath();
      c.ellipse(x - rx * 0.15, y - rx * 0.06, rx * 0.8, rx * 0.16, 0, 0, TAU);
      c.fill();
    }
  }, 0.35);
  // grass texture: blades in perspective, bigger near us, lit on the left side
  for (let i = 0; i < 2600; i++) {
    const y = 268 + Math.pow(r(), 0.75) * (H - 268);
    const x = r() * W;
    const k = (y - 250) / 350;
    const len = 2 + k * 14 * (0.6 + r() * 0.6);
    const lean = (r() - 0.4) * len * 0.5;
    ctx.strokeStyle = r() < 0.5 ? rgba(mix('#b8e070', '#5aa040', r()), 0.7) : rgba('#1e4a1e', 0.55);
    ctx.lineWidth = 0.6 + k * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
    ctx.stroke();
  }
  // clover and buttercups, daisies
  for (let i = 0; i < 90; i++) {
    const y = 290 + Math.pow(r(), 1.3) * (H - 290);
    const x = r() * W;
    const k = (y - 250) / 350;
    const s = 1 + k * 4;
    const kind = r();
    ctx.fillStyle = kind < 0.45 ? '#ffd82a' : kind < 0.8 ? '#f8f8f0' : '#e870a0';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
    if (kind >= 0.45 && kind < 0.8) {
      ctx.fillStyle = '#ffc82a';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.35, 0, TAU);
      ctx.fill();
    }
  }
  // the puddles, mirroring the sky and the bow
  const mirror = skyForMirror(rng(11));
  for (const p of PUDDLES) puddle(ctx, p, mirror);
  // raindrops beaded on the grass, catching the sun
  for (let i = 0; i < 260; i++) {
    const y = 290 + Math.pow(r(), 0.7) * (H - 290);
    const x = r() * W;
    const k = (y - 250) / 350;
    ctx.fillStyle = rgba('#ffffff', 0.5 + r() * 0.4);
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + k * 1.4, 0, TAU);
    ctx.fill();
  }
  // the near meadow darker and calmer under the card's text
  const ng = ctx.createLinearGradient(0, 340, 0, H);
  ng.addColorStop(0, rgba('#0e2214', 0));
  ng.addColorStop(1, rgba('#0e2214', 0.42));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 340, W, H - 340);
  ctx.restore();
  // the meadow's crest against the mist: a fringe of tall wet grass, lit
  for (let x = 0; x < W; x += 2.2) {
    const y = meadowTop(x) + 2;
    const len = 4 + r() * 6;
    ctx.strokeStyle = r() < 0.5 ? '#a8d870' : '#5a9a40';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 3, y - len);
    ctx.stroke();
  }
  pot(ctx, r);
}

/** Where the pot of gold stands (the bow comes down just in front of it). */
const POT = { x: 434, y: 306 };

/** An old iron pot of gold at the rainbow's end: round-bellied black iron, its rim lit, coins heaped in it and spilt
 *  on the grass, standing in the wet. */
function pot(ctx: Ctx, r: R): void {
  const { x, y } = POT;
  groundShadow(ctx, x + 6, y + 1, 34, 6, 0.55, '#10200e');
  // the belly: black iron shaded round, lit on the upper left, the sky in its sheen
  const g = ctx.createRadialGradient(x - 10, y - 28, 2, x, y - 18, 34);
  g.addColorStop(0, '#6a6a72');
  g.addColorStop(0.35, '#2e2e36');
  g.addColorStop(1, '#0e0e14');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y - 18, 30, 22, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#a8c8f0', 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y - 18, 26, 18, 0, Math.PI * 1.05, Math.PI * 1.5);
  ctx.stroke();
  // its little legs
  ctx.fillStyle = '#141418';
  for (const dx of [-18, 0, 18]) ctx.fillRect(x + dx - 3, y - 4, 6, 5);
  // the rim, and the gold heaped in it
  ctx.fillStyle = '#1a1a20';
  ctx.beginPath();
  ctx.ellipse(x, y - 36, 27, 7, 0, 0, TAU);
  ctx.fill();
  coinPile(ctx, r, x, y - 36, 48, 16, 5);
  ctx.strokeStyle = '#4a4a56';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y - 36, 27, 7, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = rgba('#d8e0f0', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y - 37, 27, 7, 0, Math.PI * 0.95, Math.PI * 0.6, true);
  ctx.stroke();
  // coins spilt in the grass at its foot
  for (let i = 0; i < 6; i++) {
    const cx = x - 34 + r() * 70;
    const cy = y + 2 + r() * 8;
    ctx.fillStyle = '#e8b020';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 3.6, 1.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff0a0';
    ctx.fillRect(cx - 1.5, cy - 1, 2, 0.8);
  }
  // the ink outline the game's things carry
  ctx.strokeStyle = rgba('#1a1210', 0.9);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y - 18, 30, 22, 0, -0.35, Math.PI + 0.35);
  ctx.stroke();
}

/** The near grass at the card's foot: a few tall stems and seed heads against the light, darker, out of focus. */
function nearGrass(ctx: Ctx, r: R): void {
  softly(ctx, { x: 0, y: 470, w: W, h: H - 470 }, (c) => {
    for (let i = 0; i < 90; i++) {
      const x = r() * W;
      const y = H + 10;
      const len = 40 + r() * 90;
      c.strokeStyle = r() < 0.5 ? '#2a5a24' : '#3a6a2a';
      c.lineWidth = 3 + r() * 3;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + (r() - 0.5) * 30, y - len * 0.6, x + (r() - 0.5) * 50, y - len);
      c.stroke();
    }
  }, 0.5);
}

// ——— the feet ———

/** The meadow's afternoon light: the sun behind us on the left, the clearing sky's blue in the shade, the grass's green
 *  bounced up under them. */
const MEADOW_LIGHT: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#fff6e8', shade: '#9aaed0' },
  bounce: { col: '#8ad060', a: 0.25 },
  rims: [{ from: [0.8, -0.5], col: '#ffffff', a: 0.45, w: 2 }],
};
/** The shiny foot's own light: brighter, with a white-gold rim all round. */
const SHINY_LIGHT: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#ffffff', shade: '#c8c0f0' },
  bounce: { col: '#ffe0a0', a: 0.3 },
  rims: [
    { from: [0.8, -0.5], col: '#fff4c0', a: 0.9, w: 3 },
    { from: [-0.8, -0.4], col: '#ffffff', a: 0.6, w: 2 },
  ],
};

/** The three plain feet in the meadow gawping: who, where they stand, how big. */
const GAWPERS: { id: string; x: number; y: number; w: number; ph: number }[] = [
  { id: 'harold', x: 118, y: 286, w: 60, ph: 0 },
  { id: 'garlicgary', x: 196, y: 296, w: 66, ph: 1.3 },
  { id: 'clara', x: 270, y: 290, w: 58, ph: 2.6 },
];
/** The shiny foot's width at the bottom of the slide. */
const SW = 96;

interface Parts {
  shiny: LitFoot;
  shinyHop: LitFoot;
  gawp: LitFoot[];
  rest: LitFoot[];
  /** A scratch canvas the shine's sweep is laid on (the shiny foot's size). */
  scratch: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const base = yield* litFootSteps('patty', STANCES.awe.pose, SW, { leg: 170, light: SHINY_LIGHT });
  yield;
  const shiny = shinyOf(base);
  yield;
  const hop = yield* litFootSteps('patty', STANCES.thrown.pose, SW, { leg: 170, light: SHINY_LIGHT });
  yield;
  const shinyHop = shinyOf(hop);
  const gawp: LitFoot[] = [];
  const rest: LitFoot[] = [];
  for (const g of GAWPERS) {
    rest.push(legTop(yield* litFootSteps(g.id, STANCES.rest.pose, g.w, { leg: 150, light: MEADOW_LIGHT })));
    gawp.push(legTop(yield* litFootSteps(g.id, pose({ curl: -0.6, wiggle: [0.6, 0.3, -0.3, 0.4, -0.5] }), g.w, { leg: 150, light: MEADOW_LIGHT })));
  }
  const [scratch] = makeCanvas(shiny.canvas.width, shiny.canvas.height);
  return (partsC.v = { shiny, shinyHop, gawp, rest, scratch });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The foot gone shiny: a prismatic sheen over it (the spectrum laid diagonally, overlaid so its own painting shows),
 *  whitened a little, glitter, kept to its silhouette. */
function shinyOf(f: LitFoot): LitFoot {
  const Wc = f.canvas.width;
  const Hc = f.canvas.height;
  const [c, x] = makeCanvas(Wc, Hc);
  x.drawImage(f.canvas, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, Hc, Wc, Hc * 0.2);
  const cols = ['#ff6a8a', '#ffb84a', '#fff06a', '#7aff9a', '#5ad8ff', '#a87aff', '#ff7ad8', '#ffb84a'];
  cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
  // (the spectrum laid on a copy, strongest over the foot and fading up her leg, which keeps more of its skin)
  const [pr, px] = makeCanvas(Wc, Hc);
  px.fillStyle = g;
  px.fillRect(0, 0, Wc, Hc);
  px.globalCompositeOperation = 'destination-in';
  const vg = px.createLinearGradient(0, f.oy, 0, f.oy - 330 * (SW / 220));
  vg.addColorStop(0, 'rgba(0,0,0,1)');
  vg.addColorStop(0.55, 'rgba(0,0,0,0.85)');
  vg.addColorStop(1, 'rgba(0,0,0,0.15)');
  px.fillStyle = vg;
  px.fillRect(0, 0, Wc, Hc);
  x.globalAlpha = 0.3;
  x.globalCompositeOperation = 'multiply';
  x.drawImage(pr, 0, 0);
  x.globalAlpha = 0.75;
  x.globalCompositeOperation = 'soft-light';
  x.drawImage(pr, 0, 0);
  x.globalAlpha = 0.3;
  x.globalCompositeOperation = 'color';
  x.drawImage(pr, 0, 0);
  // glitter
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  const r = rng(17);
  for (let i = 0; i < 90; i++) {
    const gx = r() * Wc;
    const gy = r() * Hc;
    x.fillStyle = rgba(['#ffffff', '#fff6c0', '#c8f0ff', '#ffd0f0'][i % 4], 0.5 + r() * 0.5);
    x.fillRect(gx, gy, 1.4, 1.4);
  }
  // (back to its silhouette)
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(f.canvas, 0, 0);
  // a white-gold line round it (the shine's halo edge), then the game's ink outline outside that
  const [o, ox] = makeCanvas(Wc, Hc);
  for (const [wd, col] of [[3.2, '#2a1810'], [1.8, '#fff4c0']] as [number, string][]) {
    const [m, mx] = makeCanvas(Wc, Hc);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      mx.drawImage(c, Math.cos(a) * wd, Math.sin(a) * wd);
    }
    mx.globalCompositeOperation = 'source-in';
    mx.fillStyle = col;
    mx.fillRect(0, 0, Wc, Hc);
    ox.drawImage(m, 0, 0);
  }
  ox.drawImage(c, 0, 0);
  // (its leg runs on up out of the card: drawLegOn, from under the cut's outline)
  return legTop({ ...f, canvas: o }, 8);
}

// ——— the beats ———

/** The shiny foot's run (seconds): popping out at the top, the slide, the landing, its hop, twinkling away. */
const T = { pop: 0.15, slide0: 0.5, land: 2.6, hop0: 6.5, hop1: 7.05, away: 7.2, gone: 7.65 };
/** Where the slide starts on the bow (t along it) and ends. */
const TS0 = 0.66;
const TS1 = 0.985;

interface Shiny {
  x: number;
  y: number;
  w: number;
  tilt: number;
  sx: number;
  sy: number;
  a: number;
  hop: boolean;
  /** How fast it's going down the slide (0…1), for its trail. */
  speed: number;
  /** Where it is along the bow while sliding (−1 off it). */
  tb: number;
}

/** The point on the bow's top (outer) edge at t: where the foot rides. */
function rideAt(t: number): [number, number] {
  const [x, y] = bez(t);
  const n = bezAng(t) - Math.PI / 2;
  const e = bowW(t) / 2;
  return [x + Math.cos(n) * e, y + Math.sin(n) * e];
}

/** Its lean riding the slide at the bow's angle there. */
const slideTilt = (ang: number) => Math.max(-0.5, Math.min(0.75, ang * 0.55)) - 0.12;

function shinyAt(t: number): Shiny | null {
  if (t < T.pop || t > T.gone) return null;
  const pop = sstep(T.pop, T.pop + 0.35, t);
  if (t < T.land) {
    // (a beat at the top, then sliding faster and faster)
    const k = sat((t - T.slide0) / (T.land - T.slide0));
    const tb = lerp(TS0, TS1, k * k * (1.2 - 0.2 * k));
    const [x, y] = rideAt(tb);
    const ang = bezAng(tb);
    // (it sits on the slide, leaning back as it goes, growing as it comes towards us)
    const wv = lerp(66, SW, sat((tb - TS0) / (TS1 - TS0)) ** 1.3);
    const wob = t < T.slide0 ? Math.sin(t * w(18)) * 0.06 * (1 - pop * 0.5) : 0;
    return { x, y, w: wv * (0.4 + 0.6 * pop), tilt: slideTilt(ang) + wob, sx: 1, sy: 1, a: pop, hop: false, speed: t < T.slide0 ? 0 : k, tb };
  }
  // landed: a squash, settle, shimmer; then a happy hop and away in sparkle
  const u = t - T.land;
  const squash = u < 0.35 ? Math.sin((u / 0.35) * Math.PI) * 0.18 : 0;
  const bob = Math.sin(u * 3.2) * 0.02;
  // (off the end of the slide: a skid across the wet grass to a stop)
  const [ex, ey] = rideAt(TS1);
  const skid = sstep(0, 0.4, u);
  let y = lerp(ey, GROUND + 6, sstep(0, 0.12, u));
  let hop = false;
  // (the slide's lean easing off as it skids to a stop)
  let tilt = lerp(slideTilt(bezAng(TS1)), 0, sstep(0, 0.3, u)) + Math.sin(u * 2.2) * 0.04;
  if (t > T.hop0 && t < T.hop1) {
    const h = (t - T.hop0) / (T.hop1 - T.hop0);
    y -= Math.sin(h * Math.PI) * 40;
    hop = true;
    tilt = Math.sin(h * TAU) * 0.15;
  }
  const away = sstep(T.away, T.gone, t);
  return { x: lerp(ex, P3[0] - 20, skid), y, w: SW * (1 - away * 0.3), tilt, sx: 1 + squash + bob, sy: 1 - squash - bob, a: 1 - away, hop, speed: 0, tb: -1 };
}

// ——— drawing ———

/** The shiny foot with the shine sweeping across it, a white-gold glow behind it. */
function drawShiny(ctx: Ctx, P: Parts, s: Shiny, t: number): void {
  const img = s.hop ? P.shinyHop : P.shiny;
  ctx.save();
  ctx.globalAlpha = s.a;
  // its glow
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, s.x, s.y - s.w * 0.55, s.w * 0.9, '#fff0c0', 0.16 + 0.05 * Math.sin(t * w(3)));
  ctx.globalCompositeOperation = 'source-over';
  // the shine: a band of white light sweeping up across it (on the scratch canvas, kept to its silhouette)
  const sc = P.scratch;
  const x = sc.getContext('2d')!;
  x.clearRect(0, 0, sc.width, sc.height);
  x.globalCompositeOperation = 'source-over';
  x.drawImage(img.canvas, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const ph = (((t / LOOP) * 7) % 1) * 1.8 - 0.4;
  const g = x.createLinearGradient(0, sc.height * (1 - ph), sc.width, sc.height * (0.5 - ph));
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.55, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, sc.width, sc.height);
  const st = { tilt: s.tilt, lift: 0, sx: s.sx, sy: s.sy };
  // (the leg from the foot without the shine: the shine's band would stretch up it)
  drawLegOn(ctx, img, st, s.x, s.y, s.w, SW);
  drawLitFoot(ctx, { ...img, canvas: sc }, st, s.x, s.y, s.w, SW);
  ctx.restore();
}

/** Its sparkle: a short trail of twinkles behind it on the slide, glints round it while it shimmers. */
function sparkles(ctx: Ctx, s: Shiny, t: number): void {
  const COLS = ['#ffffff', '#fff06a', '#7dff9a', '#5fd8ff', '#ff7ad9', '#a77dff'];
  if (s.tb >= 0 && s.speed > 0.02) {
    for (let i = 1; i <= 9; i++) {
      const tb = s.tb - i * 0.012 * (0.4 + s.speed);
      if (tb < TS0) break;
      const [x, y] = rideAt(tb);
      const k = 1 - i / 10;
      twinkle(ctx, x + Math.sin(i * 2.1 + t * w(9)) * 5, y - 8 - hash(i) * 20, (3 + 6 * k) * (0.5 + s.speed), k * s.a, t * 2 + i, COLS[i % COLS.length]);
    }
  }
  // glints popping round it, each on its own beat
  for (let i = 0; i < 6; i++) {
    const ph = (t * w(1.3 + (i % 3) * 0.4) + i * 1.9) % TAU;
    const a = Math.max(0, Math.sin(ph)) ** 4 * s.a;
    if (a < 0.05) continue;
    const ang = hash(i * 7) * TAU;
    const rr = s.w * (0.35 + hash(i * 3) * 0.35);
    twinkle(ctx, s.x + Math.cos(ang) * rr, s.y - s.w * 0.6 + Math.sin(ang) * rr, 5 + a * 5, a, ph, COLS[i % COLS.length]);
  }
}

/** The landing: a burst of sparkle off the bow's foot, a splash and rings in the puddle it lands in. */
function landing(ctx: Ctx, t: number): void {
  const u = t - T.land;
  if (u < 0 || u > 1.6) return;
  const x = P3[0] - 20;
  const y = GROUND + 8;
  const COLS = ['#ffffff', '#fff06a', '#7dff9a', '#5fd8ff', '#ff7ad9', '#a77dff'];
  // the burst
  if (u < 0.9) {
    const k = u / 0.9;
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI * (0.05 + hash(i * 3.3) * 0.9);
      const d = 10 + k * (40 + hash(i) * 50);
      twinkle(ctx, x + Math.cos(a) * d, y - 20 + Math.sin(a) * d * 0.9 + k * k * 30, (4 + hash(i * 5) * 6) * (1 - k * 0.6), 1 - k, k * 4 + i, COLS[i % COLS.length]);
    }
  }
  // the splash: drops flung up, rings spreading on the puddle
  if (u < 0.7) {
    const k = u / 0.7;
    ctx.fillStyle = rgba('#e8f4ff', 0.8 * (1 - k));
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * (0.1 + hash(i * 9.1) * 0.8);
      const d = 8 + k * (26 + hash(i * 2) * 20);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + k * k * 34, 1.6, 0, TAU);
      ctx.fill();
    }
  }
  for (let j = 0; j < 3; j++) {
    const k = (u - j * 0.18) / 1.2;
    if (k < 0 || k > 1) continue;
    ctx.strokeStyle = rgba('#ffffff', 0.55 * (1 - k));
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(PUDDLES[0].x, PUDDLES[0].y, 8 + k * 48, 2 + k * 8, 0, 0, TAU);
    ctx.stroke();
  }
}

/** The twinkle as it pops out at the top of the bow, and as it twinkles away. */
function pops(ctx: Ctx, t: number): void {
  const COLS = ['#ffffff', '#fff06a', '#5fd8ff', '#ff7ad9'];
  const at = (t0: number, x: number, y: number, s: number) => {
    const k = (t - t0) / 0.6;
    if (k < 0 || k > 1) return;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const d = k * s;
      twinkle(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 6 * (1 - k), 1 - k, k * 3, COLS[i % COLS.length]);
    }
    twinkle(ctx, x, y, 16 * (1 - k), 1 - k, 0, '#ffffff');
  };
  const [tx, ty] = rideAt(TS0);
  at(T.pop - 0.1, tx, ty - 20, 30);
  at(T.away, P3[0] - 20, GROUND - 40, 60);
}

/** The gawpers: rocked back in awe as it comes down (each a beat after the one before), back to rest after it's gone. */
function gawpers(ctx: Ctx, P: Parts, t: number): void {
  GAWPERS.forEach((g, i) => {
    const on = sstep(T.slide0 + 0.6 + i * 0.15, T.slide0 + 1.0 + i * 0.15, t) * (1 - sstep(T.gone - 0.1, T.gone + 0.25, t));
    const jolt = t > T.land ? Math.exp(-(t - T.land) * 3) * Math.sin((t - T.land) * 16) * 0.14 * on : 0;
    // (jumping at the landing's burst)
    const jump = t > T.land + i * 0.08 && t < T.land + 0.45 + i * 0.08 ? Math.sin(((t - T.land - i * 0.08) / 0.45) * Math.PI) * 14 : 0;
    const idle = Math.sin(t * w(1.1) + g.ph) * 0.02;
    // (leaning towards where it is: up the bow, then at the landing)
    const tilt = idle - on * 0.12 + jolt;
    const lift = on * (Math.max(0, Math.sin(t * w(2.2) + g.ph)) ** 8 * 6 + 4) + jump;
    groundShadow(ctx, g.x + 5, g.y + 1, g.w * 0.5 * (1 - lift / 80), 7, 0.85 * (1 - lift / 60), '#0a1a08');
    const img = on > 0.5 ? P.gawp[i] : P.rest[i];
    const st = { tilt, lift: lift * (220 / g.w), sx: 1 - on * 0.02, sy: 1 + on * 0.03 };
    // (its leg running on up out of the card, then the foot)
    drawLegOn(ctx, img, st, g.x, g.y, g.w);
    drawLitFoot(ctx, img, st, g.x, g.y, g.w);
  });
}

/** Drips glinting on the grass blades in the sun (each its own beat). */
function glints(ctx: Ctx, t: number): void {
  for (let i = 0; i < 18; i++) {
    const ph = (t * w(0.7 + (i % 4) * 0.3) + i * 2.3) % TAU;
    const a = Math.max(0, Math.sin(ph)) ** 6;
    if (a < 0.05) continue;
    const y = 300 + hash(i * 1.9) * 240;
    const x = hash(i * 4.7) * W;
    twinkle(ctx, x, y, 2 + a * 4 * ((y - 250) / 350 + 0.4), a * 0.9, 0);
  }
}

function scene(ctx: Ctx, t: number): void {
  const P = partsAt();
  glints(ctx, t);
  gawpers(ctx, P, t);
  const s = shinyAt(t);
  if (s) {
    if (s.tb < 0) groundShadow(ctx, s.x + 6, GROUND + 7, s.w * 0.42 * (s.hop ? 0.7 : 1), 5, 0.45 * s.a, '#10280e');
    // its reflection in the puddle it lands in, once it stands there
    if (s.tb < 0) {
      ctx.save();
      ctx.clip(puddlePath(PUDDLES[0]));
      ctx.globalAlpha = 0.45 * s.a;
      ctx.translate(s.x, GROUND + 7);
      ctx.scale(1, -0.5);
      ctx.translate(-s.x, -(GROUND + 7));
      const st = { tilt: 0, lift: 0, sx: 1, sy: 1 };
      drawLegOn(ctx, s.hop ? P.shinyHop : P.shiny, st, s.x, s.y, s.w, SW);
      drawLitFoot(ctx, s.hop ? P.shinyHop : P.shiny, st, s.x, s.y, s.w, SW);
      ctx.restore();
    }
    drawShiny(ctx, P, s, t);
    sparkles(ctx, s, t);
  }
  landing(ctx, t);
  pops(ctx, t);
}

/** The still: it has just landed in its burst of sparkle, the gawpers rocked back. */
const STILL_T = 3.1;
const MOMENT = { x: 0, y: 0, w: W, h: 560 };

export const RAINBOWROAD_CARD: CardSceneSpec = {
  id: 'rainbowroad',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 196, r: 110 },
  row: { x: 70, y: 80, w: 420, h: 230 },
  budget: 4.5 * 1048576,
  layers: [
    { id: 'sky', depth: 0.8, box: { x: 0, y: 0, w: W, h: SEA + 10 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'far', depth: 0.8, box: { x: 0, y: 160, w: W, h: GROUND - 120 }, draw: (ctx, r) => farLand(ctx, r) },
    { id: 'bow', depth: 0.8, box: { x: 0, y: 0, w: W, h: GROUND + 20 }, draw: (ctx) => rainbow(ctx) },
    { id: 'meadow', depth: 0.8, box: { x: 0, y: 240, w: W, h: H - 240 }, draw: (ctx, r) => meadow(ctx, r) },
    { id: 'near', depth: 0.3, box: { x: 0, y: 460, w: W, h: H - 460 }, draw: (ctx, r) => nearGrass(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: MOMENT, draw: (ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(MOMENT.x, MOMENT.y, MOMENT.w, MOMENT.h);
      ctx.clip();
      scene(ctx, STILL_T);
      ctx.restore();
    } },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#fff0d8', 0.04, { warm: '#ffd8a0', cool: '#5a80b8', a: 0.1 }),
  shade: cardVignette({ frame: 'full' }, 0.3, '#0e1a20', 0.5),
};

registerCardScene(RAINBOWROAD_CARD, (k) => {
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
      ctx.translate(...k.shift(0.5));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
