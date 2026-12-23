// Tip Leech's card (Rare: a still and one idle beat; the gate's TL2, the mosquito, with the pilot's re-check: the coin
// belly's gold glow the light, the swamp murky teal; painted in Rare batch 18, 2026-12-16). The card drinks the tips
// (more coin, quick tips, a tougher foot), so: a dusk swamp, and a mosquito sits on Hairy Harold's big toe with its
// proboscis in, drinking; its belly is a big, swollen sack of gold coins glowing through its skin, so heavy it rests on
// the log he stands on. Every few seconds it gulps: the belly swells, a coin runs up the proboscis and clinks in.
//
// Lit with the kit's lighting pass (keyLight): the belly is the one light, warm gold, low on the right of the foot and a
// little in front of it, so it lights the side of the foot we see; the swamp falls away into a murky teal dark (the
// cypress trunk behind the foot is the dark it stands against). Harold takes the kit's hard terminator down his far side
// and a cool rim from the dusk sky behind him.
//
// Far to near: the dusk sky, the far cypresses in mist, the water, the near trunk, the log, the moss (all still);
// Harold; the mosquito's wings, legs, thorax and head (still); its belly (a sprite that swells). Live: the gulp's coin up
// the proboscis, its clink and the glow's flare (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLegColumn, drawLitFoot, legTop, litFoot, shapedLeg, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { coin, twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#06100e';

/** Harold: his sole on the log, front-on. */
const FOOT = { id: 'harold', x: 198, y: 232, w: 138 };
/** The leg run on up out of the frame (card units). */
const LEG = 220;
/** The log's top along the picture (y at x): it runs from the lower left across under the foot and the belly. */
const logTop = (x: number): number => 234 + (x - 198) * 0.04 + Math.sin(x * 0.03) * 1.5;
/** The belly: its centre, its half-width and half-height, its tilt (it hangs from the thorax down to the log). */
const BELLY = { x: 392, y: 194, rx: 74, ry: 52, rot: 0.3 };
/** The thorax (its centre) and the head (its centre): the mosquito faces left, down at the big toe. */
const THORAX = { x: 322, y: 150 };
const HEAD = { x: 294, y: 180 };
/** Where the proboscis goes into the big toe. */
const BITE: [number, number] = [256, 209];

/** The one light: the coin belly's glow. */
const L = keyLight({ x: BELLY.x - 4, y: BELLY.y + 4, col: '#ffb43a', reach: 230, dark: '#03100f', fill: '#1d4650', hot: '#fff2c4', rimCol: '#ffd88a' });

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ——— the swamp ———

/** The dusk sky: a murky teal, a last dull copper low behind the trees. */
function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 150);
  g.addColorStop(0, '#04101a');
  g.addColorStop(0.55, '#142c32');
  g.addColorStop(0.85, '#34443e');
  g.addColorStop(1, '#5a5444');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 150);
}

/** A bald cypress's silhouette: a flared, buttressed trunk from the water at `base`, a flat crown with moss hanging. */
function cypress(ctx: Ctx, x: number, base: number, h: number, w: number, col: string, seed: number): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - w * 1.6, base);
  ctx.quadraticCurveTo(x - w * 0.6, base - h * 0.12, x - w * 0.45, base - h * 0.35);
  ctx.lineTo(x - w * 0.3, base - h * 0.92);
  ctx.lineTo(x + w * 0.3, base - h * 0.92);
  ctx.lineTo(x + w * 0.45, base - h * 0.35);
  ctx.quadraticCurveTo(x + w * 0.6, base - h * 0.12, x + w * 1.6, base);
  ctx.closePath();
  ctx.fill();
  // the crown: flat, layered tiers of foliage
  for (let i = 0; i < 9; i++) {
    const cx = x + (hash(seed, i) - 0.5) * w * 7;
    const cy = base - h * (0.82 + hash(seed, i + 20) * 0.22);
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * (1.4 + hash(seed, i + 40) * 1.6), h * 0.06, 0, 0, TAU);
    ctx.fill();
  }
  // the moss hanging from it, in strands
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const sx = x + (hash(seed, i + 60) - 0.5) * w * 7;
    const sy = base - h * (0.8 + hash(seed, i + 80) * 0.15);
    const len = h * (0.12 + hash(seed, i + 100) * 0.22);
    ctx.lineWidth = 0.8 + hash(seed, i + 120) * 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 2, sy + len * 0.5, sx - 1, sy + len);
    ctx.stroke();
  }
}

/** The far bank: cypresses in three layers of mist, each nearer one darker and bigger. */
function farTrees(ctx: Ctx): void {
  const layers: [string, number, number, number][] = [
    ['#3e5452', 142, 0.55, 11],
    ['#25393a', 146, 0.8, 7],
    ['#142424', 150, 1.1, 5],
  ];
  for (const [col, base, s, n] of layers) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.3 + hash(n, i) * 0.6) * (W / n);
      cypress(ctx, x, base, (70 + hash(i, n + 3) * 50) * s, (3 + hash(i, n + 5) * 2) * s, col, i * 13 + n);
    }
    // the mist sitting in front of each layer
    const g = ctx.createLinearGradient(0, base - 30 * s, 0, base + 4);
    g.addColorStop(0, rgba('#6a8a84', 0));
    g.addColorStop(1, rgba('#6a8a84', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(0, base - 30 * s, W, 34 * s);
  }
}

/** The swamp's water: still and murky, the trees mirrored in it, duckweed (the belly's gold on it is `reflection()`'s). */
function water(ctx: Ctx): void {
  const y0 = 148;
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, '#3a524c');
  g.addColorStop(0.2, '#1c3432');
  g.addColorStop(1, '#0a1a1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, H - y0);
  // the far trees mirrored: dark vertical smears breaking up in the ripples
  for (let i = 0; i < 70; i++) {
    const x = hash(i, 201) * W;
    const len = 8 + hash(i, 202) * 34;
    ctx.fillStyle = rgba('#081414', 0.25 + hash(i, 203) * 0.3);
    ctx.fillRect(x, y0 + 1, 1.5 + hash(i, 204) * 4, len);
  }
  // ripple lines: thin bright streaks of sky, more and finer further off
  for (let i = 0; i < 120; i++) {
    const t = hash(i, 205);
    const y = y0 + 2 + t * t * (H - y0 - 4);
    const x = hash(i, 206) * W;
    const w = 6 + t * 40 + hash(i, 207) * 20;
    ctx.fillStyle = rgba('#7a9a90', 0.08 + (1 - t) * 0.12);
    ctx.fillRect(x, y, w, 0.6 + t * 0.8);
  }
  // duckweed: speckled green rafts on the surface, flattened by the view
  for (let i = 0; i < 26; i++) {
    const t = hash(i, 210);
    const y = y0 + 6 + t * (H - y0 - 10);
    const cx = hash(i, 211) * W;
    const rw = 10 + t * 50;
    for (let k = 0; k < 30 + t * 60; k++) {
      const a = hash(i * 97 + k, 212) * TAU;
      const r = Math.sqrt(hash(i * 97 + k, 213));
      const x = cx + Math.cos(a) * r * rw;
      const yy = y + Math.sin(a) * r * rw * 0.12;
      ctx.fillStyle = mix('#3a5a22', '#6a8a30', hash(i * 97 + k, 214));
      ctx.globalAlpha = 0.5 + hash(i * 97 + k, 215) * 0.4;
      ctx.beginPath();
      ctx.ellipse(x, yy, 0.8 + t * 1.6, 0.4 + t * 0.6, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** The belly's gold on the water: a long broken reflection under it, wobbling in the ripples. */
function reflection(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const y = 272 + i * 0.6;
    const t = i / 46;
    const w = (40 + t * 50) * (0.6 + hash(i, 301) * 0.6);
    const x = BELLY.x + 10 + Math.sin(i * 1.7) * 8 * t - w / 2;
    ctx.fillStyle = rgba(i % 3 ? '#ffb040' : '#ffe0a0', (0.5 - t * 0.35) * (0.4 + hash(i, 302) * 0.6));
    ctx.fillRect(x, y, w, 0.9);
  }
  ctx.restore();
}

/** The near cypress behind Harold: its fluted, buttressed trunk standing in the water, its bark in vertical ridges,
 *  dark (the dark the foot stands against), its edge towards the belly catching a little gold; a cypress knee or two. */
function trunk(ctx: Ctx): void {
  const path = (p: Path2D | Ctx) => {
    p.moveTo(56, 252);
    p.bezierCurveTo(92, 238, 112, 222, 118, 180);
    p.bezierCurveTo(124, 120, 120, 60, 122, -4);
    p.lineTo(214, -4);
    p.bezierCurveTo(212, 60, 206, 130, 214, 182);
    p.bezierCurveTo(222, 224, 250, 240, 296, 252);
    p.closePath();
  };
  L.lit(ctx, { x: 50, y: -4, w: 252, h: 262 }, (c) => {
    c.save();
    c.beginPath();
    path(c);
    c.clip();
    const g = c.createLinearGradient(110, 0, 220, 0);
    g.addColorStop(0, '#2a2a22');
    g.addColorStop(0.5, '#3e3a2e');
    g.addColorStop(1, '#4e4634');
    c.fillStyle = g;
    c.fillRect(50, -4, 252, 262);
    // the bark's ridges, running down and spreading into the buttresses
    for (let i = 0; i < 40; i++) {
      const u = hash(i, 401);
      const xt = 122 + u * 92;
      const xb = 56 + u * 240;
      c.strokeStyle = rgba(hash(i, 402) > 0.5 ? '#14140e' : '#6a604a', 0.35 + hash(i, 403) * 0.35);
      c.lineWidth = 0.8 + hash(i, 404) * 2;
      c.beginPath();
      c.moveTo(xt + Math.sin(i) * 2, -4);
      c.bezierCurveTo(xt + Math.sin(i * 3) * 3, 100, xt + (xb - xt) * 0.2, 190, xb, 252);
      c.stroke();
    }
    // lichen patches, pale and greenish
    for (let i = 0; i < 30; i++) {
      c.fillStyle = rgba(mix('#6a7a5a', '#8a9a7a', hash(i, 405)), 0.25);
      c.beginPath();
      c.ellipse(124 + hash(i, 406) * 88, hash(i, 407) * 200, 2 + hash(i, 408) * 6, 3 + hash(i, 409) * 8, 0, 0, TAU);
      c.fill();
    }
    // the water line's dark band and a wet sheen above it
    c.fillStyle = rgba('#0a1210', 0.6);
    c.fillRect(50, 242, 252, 20);
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    path(c);
    c.stroke();
  }, { a: 0.55, rim: 0.6, shadeK: 0.5 });
  // a cypress knee poking up out of the water on the right, and one far left
  for (const [x, y, h, w] of [
    [470, 262, 30, 11],
    [34, 236, 18, 7],
  ] as const) {
    L.contact(ctx, x, y, w * 1.4, 3, 0.7);
    L.lit(ctx, { x: x - w - 4, y: y - h - 4, w: w * 2 + 8, h: h + 8 }, (c) => {
      c.beginPath();
      c.moveTo(x - w, y);
      c.quadraticCurveTo(x - w * 0.5, y - h * 0.6, x - w * 0.15, y - h);
      c.quadraticCurveTo(x + w * 0.25, y - h * 1.05, x + w * 0.4, y - h * 0.7);
      c.quadraticCurveTo(x + w * 0.6, y - h * 0.3, x + w, y);
      c.closePath();
      const g = c.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, '#3a3428');
      g.addColorStop(1, '#6a5a40');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.2;
      c.stroke();
    }, { rim: 0.9 });
  }
}

/** The log Harold stands on: half sunk, running across the picture, its bark furrowed, moss along its top, its face
 *  towards us lit gold by the belly, its underside in the water. */
function log(ctx: Ctx): void {
  const x0 = 24;
  const x1 = 548;
  /** Its silhouette's top (a little over where he stands: we look down on it a touch) and its waterline. */
  const up = (x: number) => logTop(x) - 8 + Math.sin(x * 0.011 + 1) * 1.5;
  const lo = (x: number) => logTop(x) + 26 + Math.sin(x * 0.017) * 2;
  const outline = (p: Ctx) => {
    p.beginPath();
    p.moveTo(x0, up(x0));
    for (let x = x0; x <= x1; x += 6) p.lineTo(x, up(x));
    for (let x = x1; x >= x0; x -= 6) p.lineTo(x, lo(x));
    p.closePath();
  };
  {
    const c = ctx;
    outline(c);
    // a cylinder: its top lit, its face rounding under into the dark water
    const g = c.createLinearGradient(0, 226, 0, 272);
    g.addColorStop(0, '#8a7a50');
    g.addColorStop(0.22, '#b08a5a');
    g.addColorStop(0.5, '#7a5a38');
    g.addColorStop(0.8, '#3a2a1c');
    g.addColorStop(1, '#14100c');
    c.fillStyle = g;
    c.fill();
    c.save();
    outline(c);
    c.clip();
    // the bark: long furrows along it and plates between, cracking
    for (let i = 0; i < 110; i++) {
      const t = hash(i, 501);
      const xa = x0 + hash(i, 502) * (x1 - x0);
      const len = 24 + hash(i, 503) * 110;
      const ya = up(xa) + 4 + t * (lo(xa) - up(xa) - 6);
      const dark = hash(i, 504) > 0.35;
      c.strokeStyle = rgba(dark ? '#140e08' : '#d8b888', dark ? 0.55 : 0.4 * (1 - t));
      c.lineWidth = dark ? 0.9 + hash(i, 506) * 1.4 : 0.7;
      c.beginPath();
      c.moveTo(xa, ya);
      c.quadraticCurveTo(xa + len / 2, ya + (logTop(xa + len / 2) - logTop(xa)) + (hash(i, 507) - 0.5) * 3, xa + len, ya + (logTop(xa + len) - logTop(xa)));
      c.stroke();
    }
    // the bark's plates cracked across, so it reads as rough bark round a trunk, not boards
    for (let i = 0; i < 90; i++) {
      const xa = x0 + hash(i, 540) * (x1 - x0);
      const t = hash(i, 541);
      const y0 = up(xa) + 3 + t * (lo(xa) - up(xa) - 10);
      const len = 4 + hash(i, 542) * 9;
      c.strokeStyle = rgba('#140e08', 0.6);
      c.lineWidth = 1 + hash(i, 543);
      c.beginPath();
      c.moveTo(xa, y0);
      c.quadraticCurveTo(xa + (hash(i, 544) - 0.5) * 4, y0 + len * 0.5, xa + (hash(i, 545) - 0.5) * 3, y0 + len);
      c.stroke();
    }
    // its round: a lit band along the top where the bark turns up to the sky, the underside dark
    for (let x = x0; x < x1; x += 2) {
      const yt = up(x);
      const g2 = c.createLinearGradient(0, yt, 0, yt + 12);
      g2.addColorStop(0, rgba('#e8d0a0', 0));
      g2.addColorStop(0.35, rgba('#e8d0a0', 0.28));
      g2.addColorStop(1, rgba('#e8d0a0', 0));
      c.fillStyle = g2;
      c.fillRect(x, yt, 2, 12);
    }
    // knots where branches were
    for (const [kx, ky, r] of [
      [96, 252, 6],
      [452, 258, 7],
    ] as const) {
      c.fillStyle = '#20160c';
      c.beginPath();
      c.ellipse(kx, ky, r, r * 0.6, 0, 0, TAU);
      c.fill();
      c.strokeStyle = rgba('#c8a070', 0.6);
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(kx, ky, r + 2, r * 0.6 + 1.5, 0, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
    }
    // the waterline: wet and dark, slimy green just above it
    for (let x = x0; x <= x1; x += 3) {
      const y = lo(x);
      c.fillStyle = rgba('#2a4020', 0.5);
      c.fillRect(x, y - 9, 3, 4);
      c.fillStyle = rgba('#060c0a', 0.7);
      c.fillRect(x, y - 5, 3, 6);
    }
    c.restore();
    // moss cushions along its top: fuzzy clumps, bright green where the gold falls
    for (let i = 0; i < 26; i++) {
      const x = x0 + 10 + hash(i, 515) * (x1 - x0 - 20);
      const w = 10 + hash(i, 516) * 22;
      for (let k = 0; k < w * 2.2; k++) {
        const px = x + (hash(i * 131 + k, 517) - 0.5) * w;
        const py = up(px) + 1 - Math.sqrt(Math.max(0, 1 - ((px - x) / (w / 2)) ** 2)) * 4 + hash(i * 131 + k, 518) * 5;
        c.fillStyle = mix('#203a14', '#6a8e2a', hash(i * 131 + k, 512));
        c.beginPath();
        c.arc(px, py, 1.2 + hash(i * 131 + k, 513) * 1.6, 0, TAU);
        c.fill();
      }
    }
    // the belly's light on it: full near the belly, falling into the swamp's teal dark away from it, a warm glow on
    // the bark nearest it
    c.save();
    outline(c);
    c.clip();
    c.globalCompositeOperation = 'multiply';
    const fall = c.createRadialGradient(BELLY.x - 30, BELLY.y + 30, 40, BELLY.x - 30, BELLY.y + 30, 340);
    fall.addColorStop(0, '#ffffff');
    fall.addColorStop(0.4, '#9a9a8a');
    fall.addColorStop(1, '#1a2a30');
    c.fillStyle = fall;
    c.fillRect(x0, 200, x1 - x0, 90);
    c.globalCompositeOperation = 'lighter';
    const warm = c.createRadialGradient(BELLY.x - 40, BELLY.y + 40, 0, BELLY.x - 40, BELLY.y + 40, 160);
    warm.addColorStop(0, rgba('#ff9a30', 0.4));
    warm.addColorStop(1, rgba('#ff9a30', 0));
    c.fillStyle = warm;
    c.fillRect(x0, 200, x1 - x0, 90);
    c.restore();
    // its top edge catching the glow, a rim along the bark nearest the belly
    c.save();
    c.lineWidth = 2;
    for (let x = x0; x < x1; x += 3) {
      const k = Math.max(0, 1 - Math.abs(x - BELLY.x + 30) / 220);
      if (k <= 0) continue;
      c.strokeStyle = rgba('#ffd080', 0.75 * k);
      c.beginPath();
      c.moveTo(x, up(x) + 1);
      c.lineTo(x + 3, up(x + 3) + 1);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    outline(c);
    c.stroke();
  }
  // the moss's lit tips along the top near the belly
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 160; i++) {
    const x = 140 + hash(i, 520) * 360;
    const k = Math.max(0, 1 - Math.abs(x - BELLY.x) / 190);
    ctx.fillStyle = rgba('#d8e070', 0.4 * k);
    ctx.fillRect(x, up(x) - 1 + hash(i, 521) * 4, 1.4, 1.2);
  }
  ctx.restore();
  // the water lapping at it: a thin bright line along the waterline and its dark reflection below
  ctx.fillStyle = rgba('#0a1414', 0.6);
  ctx.beginPath();
  ctx.moveTo(x0, lo(x0));
  for (let x = x0; x <= x1; x += 6) ctx.lineTo(x, lo(x));
  for (let x = x1; x >= x0; x -= 6) ctx.lineTo(x, lo(x) + 8 + Math.sin(x * 0.2) * 1.5);
  ctx.closePath();
  ctx.fill();
  for (let x = x0; x <= x1; x += 8) {
    const k = Math.max(0, 1 - Math.abs(x - BELLY.x) / 220);
    ctx.fillStyle = rgba(mix('#7a9a90', '#ffd080', k), 0.35 + k * 0.4);
    ctx.fillRect(x, lo(x) + 0.5, 5 + hash(x, 530) * 4, 0.9);
  }
}

/** Spanish moss hanging from the top edge, dark against the sky, its strands' edges catching a little of the dusk. */
function mossTop(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [cx, w, len, seed] of [
    [40, 110, 80, 1],
    [380, 90, 46, 2],
    [520, 90, 90, 3],
  ] as const) {
    // the branch it hangs from
    ctx.strokeStyle = '#0a1210';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.7, -6);
    ctx.quadraticCurveTo(cx, 10, cx + w * 0.7, 2);
    ctx.stroke();
    for (let i = 0; i < 70; i++) {
      const sx = cx + (hash(seed, i + 600) - 0.5) * w * 1.3;
      const sy = 4 + (1 - Math.abs(sx - cx) / w) * 4;
      const l = len * (0.3 + hash(seed, i + 700) * 0.8) * (1 - Math.abs(sx - cx) / (w * 0.9)) ** 0.5;
      if (!(l > 4)) continue;
      const sway = (hash(seed, i + 800) - 0.5) * 8;
      ctx.strokeStyle = mix('#0e1a18', '#2a3a30', hash(seed, i + 900));
      ctx.lineWidth = 0.6 + hash(seed, i + 950) * 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + sway, sy + l * 0.3, sx - sway, sy + l * 0.7, sx + sway * 0.5, sy + l);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Mist lying on the water, gold where the belly lights it. */
function mist(ctx: Ctx): void {
  for (let i = 0; i < 9; i++) {
    const x = hash(i, 1001) * W;
    const y = 160 + hash(i, 1002) * 90;
    const k = Math.max(0, 1 - Math.hypot(x - BELLY.x, y - BELLY.y) / 220);
    const col = mix('#5a7a74', '#ffc070', k);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 70);
    g.addColorStop(0, rgba(col, 0.16 + k * 0.1));
    g.addColorStop(1, rgba(col, 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.22);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.fillRect(x - 70, y - 70, 140, 140);
    ctx.restore();
  }
}

/** Cattails near us (from `x0`, `n` of them, `s` their height): dark stems and heads, rimmed gold on the belly's side. */
function reeds(ctx: Ctx, x0 = 470, n = 9, s = 1): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + hash(i + (x0 < 200 ? 40 : 0), 1101) * 90;
    const h = (90 + hash(i, 1102) * 80) * s;
    const lean = (hash(i, 1103) - 0.6) * 24;
    const yb = 304;
    const tx = x + lean;
    const ty = yb - h;
    ctx.strokeStyle = '#0c1a14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, yb);
    ctx.quadraticCurveTo(x + lean * 0.3, yb - h * 0.5, tx, ty);
    ctx.stroke();
    // a leaf blade
    ctx.fillStyle = '#0e2018';
    ctx.beginPath();
    ctx.moveTo(x - 2, yb);
    ctx.quadraticCurveTo(x - 10 - lean * 0.2, yb - h * 0.5, x - 18 + lean, yb - h * 0.8);
    ctx.quadraticCurveTo(x - 6, yb - h * 0.5, x + 2, yb);
    ctx.fill();
    if (i % 2 === 0) {
      // the cattail's head: brown velvet, a rim towards the belly
      ctx.save();
      ctx.translate(tx, ty + 16);
      ctx.rotate(lean / h);
      ctx.fillStyle = '#2a1a10';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.4, 12, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba('#ffb050', 0.6);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.4, 12, 0, Math.PI * 0.6, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    }
    // the stem's rim towards the light
    ctx.strokeStyle = rgba('#ffb050', 0.4);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 1, yb);
    ctx.quadraticCurveTo(x + lean * 0.3 - 1, yb - h * 0.5, tx - 1, ty);
    ctx.stroke();
  }
}

function world(ctx: Ctx): void {
  sky(ctx);
  farTrees(ctx);
  water(ctx);
  mossTop(ctx);
  trunk(ctx);
  log(ctx);
  L.surround(ctx, 1);
  // the mist hanging in the dark on the left, cool, a far cypress showing through it
  for (const [mx, my, r, a] of [
    [60, 170, 90, 0.2],
    [20, 120, 70, 0.14],
    [110, 220, 60, 0.12],
  ] as const) {
    const g = ctx.createRadialGradient(mx, my, 0, mx, my, r);
    g.addColorStop(0, rgba('#5a8280', a));
    g.addColorStop(1, rgba('#5a8280', 0));
    ctx.fillStyle = g;
    ctx.fillRect(mx - r, my - r, r * 2, r * 2);
  }
  cypress(ctx, 46, 160, 120, 5, rgba('#0a1a1c', 0.7), 77);
  cypress(ctx, 92, 154, 90, 3.5, rgba('#16302f', 0.6), 78);
  // the belly's glow on the log and the water round it
  reflection(ctx);
  mist(ctx);
  L.bloom(ctx, 0.75, 110);
  reeds(ctx);
  // a few far ones on the left, against the mist, so the dark there keeps some depth
  reeds(ctx, 4, 7, 0.75);
}

// ——— Harold ———

/** Harold in the belly's light: gold from the lower right, a little in front; the swamp's teal in his shade; a cool
 *  rim from the dusk sky behind him down his left. */
const FOOT_LIGHT: FootLight = {
  key: { from: [0.85, 0.3], lit: '#ffe6c8', shade: '#2c4664' },
  wash: '#f6ece2',
  bounce: { col: '#ffb050', a: 0.35, h: 0.28 },
  rims: [
    { from: [0.9, 0.25], col: '#ffc868', a: 1, w: 5.5 },
    { from: [-0.9, -0.2], col: '#a8f0ee', a: 1, w: 6 },
    { from: [-0.3, -1], col: '#7ab8c0', a: 0.6, w: 3 },
  ],
};

const FOOT_BOX = { x: FOOT.x - 80, y: 0, w: 160, h: FOOT.y + 12 };

function harold(ctx: Ctx): void {
  const f = legTop(litFoot(FOOT.id, STANCES.rest.pose, FOOT.w, { leg: 100, light: FOOT_LIGHT, res: 2 }));
  terminatorOn(f.canvas, { at: 0.52, depth: 0.68, shade: [0.3, 0.46, 0.62], far: 'left', lift: 0.45, bend: { mid: f.oy - 108 * (FOOT.w / 220) * f.k, half: 120, k: 0.08 } });
  const st = { tilt: 0, sx: 1, sy: 1, lift: 0 };
  const col = shapedLeg(f, LEG, {
    key: 1,
    lit: '#ffb050',
    litA: 0.72,
    shade: '#0a1a22',
    shadeA: 0.75,
    rim: { col: '#a8e8e8', a: 0.9 },
    dark: { col: '#040c0c', a: 0.5 },
    skin: { col: '#d8a070', a: 0.25 },
    calf: 0.28,
  });
  L.contact(ctx, FOOT.x - 4, FOOT.y + 1, FOOT.w * 0.5, 6, 1);
  drawLegColumn(ctx, f, col, st, FOOT.x, FOOT.y, FOOT.w, LEG);
  ctx.save();
  ctx.filter = 'drop-shadow(0px 0px 0.7px #06100e) drop-shadow(0px 0px 0.7px #06100e)';
  drawLitFoot(ctx, f, st, FOOT.x, FOOT.y, FOOT.w);
  ctx.restore();
  col.width = col.height = 0;
}

// ——— the mosquito ———

/** A leg: from the body through its knee and ankle to its foot, thin, banded black and white (a tiger mosquito), lit on
 *  the belly's side. */
function insectLeg(ctx: Ctx, pts: [number, number][], w: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the ink under it
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 1.6;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  // the leg, banded
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, ay] = pts[s];
    const [bx, by] = pts[s + 1];
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 6));
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      ctx.strokeStyle = (i + s) % 2 ? '#e8e4d8' : '#24201c';
      ctx.lineWidth = w * (1 - s * 0.18);
      ctx.beginPath();
      ctx.moveTo(ax + (bx - ax) * t0, ay + (by - ay) * t0);
      ctx.lineTo(ax + (bx - ax) * t1, ay + (by - ay) * t1);
      ctx.stroke();
    }
  }
  // its lit edge towards the belly
  ctx.strokeStyle = rgba('#ffd080', 0.75);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const [dx, dy] = L.towards(x, y);
    if (i) ctx.lineTo(x + dx * w * 0.35, y + dy * w * 0.35);
    else ctx.moveTo(x + dx * w * 0.35, y + dy * w * 0.35);
  });
  ctx.stroke();
  // its claws
  const [fx, fy] = pts[pts.length - 1];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(fx - 3, fy + 1);
  ctx.lineTo(fx, fy);
  ctx.lineTo(fx + 3, fy + 1);
  ctx.stroke();
  ctx.restore();
}

/** A wing's outline in its own frame (its root at 0, 0, along +x to its tip at `len`), `wd` its half-width. */
function wingShape(len: number, wd: number): Path2D {
  const shape = new Path2D();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(len * 0.25, -wd * 0.9, len * 0.8, -wd * 1.05, len, -wd * 0.2);
  shape.bezierCurveTo(len * 1.02, wd * 0.35, len * 0.7, wd * 0.6, len * 0.35, wd * 0.45);
  shape.quadraticCurveTo(len * 0.1, wd * 0.3, 0, 0);
  return shape;
}

/** The two wings (root, tip, half-width, strength), far then near: `bug` draws them, the ambient's sheen runs along them. */
const WINGS: { root: [number, number]; tip: [number, number]; wd: number; a: number }[] = [
  { root: [THORAX.x + 6, THORAX.y - 16], tip: [488, 30], wd: 28, a: 0.75 },
  { root: [THORAX.x + 2, THORAX.y - 12], tip: [506, 76], wd: 32, a: 1 },
];

/** A wing: a long veined membrane from the thorax, clear with a pearly, rainbow sheen, its veins dark, its edge fringed
 *  with scales, the belly's gold through it. */
function wing(ctx: Ctx, root: [number, number], tip: [number, number], wd: number, a: number): void {
  const [rx, ry] = root;
  const [tx, ty] = tip;
  const ang = Math.atan2(ty - ry, tx - rx);
  const len = Math.hypot(tx - rx, ty - ry);
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(ang);
  const shape = wingShape(len, wd);
  // the membrane: clear, cool at the root, a pearly sheen across it
  const g = ctx.createLinearGradient(0, -wd, len * 0.3, wd);
  g.addColorStop(0, rgba('#c8f0ff', 0.2 * a));
  g.addColorStop(0.35, rgba('#ffe0f8', 0.16 * a));
  g.addColorStop(0.6, rgba('#d8ffd0', 0.18 * a));
  g.addColorStop(1, rgba('#ffd890', 0.28 * a));
  ctx.fillStyle = g;
  ctx.fill(shape);
  // rainbow banding along it (thin film)
  ctx.save();
  ctx.clip(shape);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const hue = ['#ff60a0', '#60c0ff', '#80ff90', '#ffd040', '#c080ff'][i];
    ctx.strokeStyle = rgba(hue, 0.09 * a);
    ctx.lineWidth = wd * 0.3;
    ctx.beginPath();
    ctx.ellipse(len * 0.55, wd * 0.6, len * (0.35 + i * 0.09), wd * (0.9 + i * 0.25), 0, Math.PI, TAU);
    ctx.stroke();
  }
  // the belly's gold through the wing's lower edge
  const gg = ctx.createLinearGradient(0, wd * 0.6, 0, -wd);
  gg.addColorStop(0, rgba('#ffb040', 0.3 * a));
  gg.addColorStop(1, rgba('#ffb040', 0));
  ctx.fillStyle = gg;
  ctx.fillRect(0, -wd * 1.2, len * 1.05, wd * 1.9);
  ctx.restore();
  // the veins: a few long ones from the root, forking, and the cross-veins
  ctx.strokeStyle = rgba('#2a2418', 0.75 * a);
  ctx.lineCap = 'round';
  for (let v = 0; v < 6; v++) {
    const off = -wd * 0.75 + v * wd * 0.26;
    ctx.lineWidth = v === 0 ? 1.6 : 0.8;
    ctx.beginPath();
    ctx.moveTo(len * 0.02, off * 0.1);
    ctx.bezierCurveTo(len * 0.3, off * 0.7, len * 0.6, off, len * (0.92 - Math.abs(v - 2) * 0.05), off * 0.95 - wd * 0.05);
    ctx.stroke();
  }
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 4; i++) {
    const x = len * (0.35 + i * 0.13);
    ctx.beginPath();
    ctx.moveTo(x, -wd * 0.6);
    ctx.lineTo(x + 4, wd * 0.25);
    ctx.stroke();
  }
  // the belly's gold rimming its lower (trailing) edge
  ctx.strokeStyle = rgba('#ffc860', 0.75 * a);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(len, -wd * 0.2);
  ctx.bezierCurveTo(len * 1.02, wd * 0.35, len * 0.7, wd * 0.6, len * 0.35, wd * 0.45);
  ctx.quadraticCurveTo(len * 0.1, wd * 0.3, 0, 0);
  ctx.stroke();
  // its fringe of scales and a crisp edge, lit on the belly's side
  ctx.strokeStyle = rgba('#e8f4ff', 0.5 * a);
  ctx.lineWidth = 0.9;
  ctx.stroke(shape);
  ctx.strokeStyle = rgba('#3a3020', 0.6 * a);
  ctx.setLineDash([1, 2]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(len, -wd * 0.2);
  ctx.bezierCurveTo(len * 1.02, wd * 0.35, len * 0.7, wd * 0.6, len * 0.35, wd * 0.45);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** The legs: two front ones braced on the big toe, the middle pair on the next toes and the log, the hind pair up in the
 *  air behind (a mosquito's way), all thin and banded. */
const LEGS: { pts: [number, number][]; w: number; back: boolean }[] = [
  // the far front leg, on the next toe
  { pts: [[306, 164], [286, 166], [258, 194], [246, 208]], w: 2, back: true },
  // the near front leg, gripping the big toe beside the bite
  { pts: [[310, 170], [296, 196], [274, 205], [266, 210]], w: 2.4, back: false },
  // the middle legs: down past the toe to the log
  { pts: [[320, 168], [344, 146], [330, 212], [318, 240]], w: 2.1, back: true },
  { pts: [[316, 172], [324, 196], [300, 226], [294, 240]], w: 2.4, back: false },
  // the hind legs, raised up behind (a mosquito's way)
  { pts: [[334, 160], [372, 118], [420, 98], [452, 78]], w: 2, back: true },
  { pts: [[338, 166], [388, 142], [444, 132], [478, 112]], w: 2.2, back: false },
];

/** The proboscis: from under the head, a long straight beak down into the big toe. */
const PROB = (): Path2D => {
  const p = new Path2D();
  p.moveTo(HEAD.x - 12, HEAD.y + 8);
  p.quadraticCurveTo(HEAD.x - 24, HEAD.y + 20, BITE[0], BITE[1]);
  return p;
};

/** The thorax: a humped, hunched dome, scaled black with the tiger mosquito's silver-white lyre down its back and white
 *  patches on its side, its scales glinting, lit gold underneath and behind (the belly), cool on its top (the dusk). */
function thorax(ctx: Ctx): void {
  const { x, y } = THORAX;
  const path = new Path2D();
  path.moveTo(x - 24, y + 22);
  path.bezierCurveTo(x - 36, y + 2, x - 22, y - 30, x + 4, y - 30);
  path.bezierCurveTo(x + 30, y - 30, x + 40, y - 6, x + 34, y + 16);
  path.bezierCurveTo(x + 26, y + 32, x - 10, y + 36, x - 24, y + 22);
  {
    const c = ctx;
    // its volume: lit from below and behind by the belly (gold), falling to a cool near-black on its far upper side
    const g = c.createRadialGradient(x + 26, y + 26, 2, x + 14, y + 12, 62);
    g.addColorStop(0, '#c88a3e');
    g.addColorStop(0.3, '#6a4a2a');
    g.addColorStop(0.65, '#2a2420');
    g.addColorStop(1, '#121414');
    c.fillStyle = g;
    c.fill(path);
    c.save();
    c.clip(path);
    // its scales: fine overlapping flecks following the dome
    for (let i = 0; i < 420; i++) {
      const a = hash(i, 1201) * TAU;
      const r = Math.sqrt(hash(i, 1202)) * 36;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * 0.9;
      c.strokeStyle = rgba(hash(i, 1203) > 0.55 ? '#9a9286' : '#050404', 0.4);
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + Math.cos(a) * 2.2, py + Math.sin(a) * 1.6);
      c.stroke();
    }
    // the tiger mosquito's single silver-white stripe down the middle of its back, front to rear, scaled
    c.lineCap = 'round';
    c.strokeStyle = rgba('#f4f0e6', 0.95);
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(x - 24, y + 4);
    c.bezierCurveTo(x - 22, y - 16, x - 6, y - 27, x + 12, y - 26);
    c.stroke();
    c.strokeStyle = rgba('#8a8478', 0.6);
    c.lineWidth = 0.7;
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      const px = x - 23 + t * 32;
      const py = y + 2 - Math.sin(t * 1.9) * 26;
      c.beginPath();
      c.moveTo(px - 1.5, py);
      c.lineTo(px + 1.5, py + 0.6);
      c.stroke();
    }
    // the dusk's cool on its top
    const cg = c.createLinearGradient(0, y - 30, 0, y - 6);
    cg.addColorStop(0, rgba('#7ab0b8', 0.4));
    cg.addColorStop(1, rgba('#7ab0b8', 0));
    c.fillStyle = cg;
    c.fillRect(x - 40, y - 34, 84, 30);
    c.restore();
    // the belly's gold rimming its lower and back edges, hot
    c.save();
    c.clip(path);
    c.lineWidth = 5;
    c.strokeStyle = rgba('#ffc860', 0.9);
    c.translate(-2.5, -2.5);
    c.stroke(path);
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    c.stroke(path);
  }
  // a glossy specular on the hump, small and sharp
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - 6, y - 22, 5, 1.8, -0.25, 0, TAU);
  ctx.fill();
}

/** The head: a round capsule nearly all compound eye (dark red-brown, faceted, the belly's gold mirrored in it and a
 *  sharp white glint), feathery antennae, two hairy palps either side of the proboscis, the proboscis down into the toe. */
function head(ctx: Ctx): void {
  const { x, y } = HEAD;
  // the proboscis: dark, glossy, lit along its belly side, its tip sunk into the toe
  ctx.save();
  ctx.lineCap = 'round';
  const pb = PROB();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.4;
  ctx.stroke(pb);
  ctx.strokeStyle = '#5a4230';
  ctx.lineWidth = 4.2;
  ctx.stroke(pb);
  ctx.strokeStyle = rgba('#ffd880', 0.95);
  ctx.lineWidth = 1.4;
  ctx.translate(1, 1.2);
  ctx.stroke(pb);
  ctx.restore();
  // the gold it carries glowing along it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffb040', 0.35);
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke(PROB());
  ctx.restore();
  // a coin on its way up it: the proboscis bulging round it, gold showing through
  {
    const t = 0.45;
    const q = 1 - t;
    const cx = q * q * BITE[0] + 2 * q * t * (HEAD.x - 24) + t * t * (HEAD.x - 12);
    const cy = q * q * BITE[1] + 2 * q * t * (HEAD.y + 20) + t * t * (HEAD.y + 8);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 6.4, 5.2, -0.7, 0, TAU);
    ctx.fill();
    glowAt(ctx, cx, cy, 14, '#ffc040', 0.6);
    coin(ctx, cx, cy, 4.6, { turn: 0.9, rot: -0.7, stamp: false });
  }
  // the skin dimpled round the tip, and a bead of gold welling there: the tips it drinks
  ctx.strokeStyle = rgba('#7a3a20', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(BITE[0], BITE[1] + 1, 5, 2, 0, 0, Math.PI);
  ctx.stroke();
  glowAt(ctx, BITE[0], BITE[1] + 2, 14, '#ffc040', 0.55);
  ctx.fillStyle = '#ffd060';
  ctx.beginPath();
  ctx.ellipse(BITE[0] - 1, BITE[1] + 3, 3.2, 2.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.fillRect(BITE[0] - 2, BITE[1] + 1.8, 1.4, 1.2);
  twinkle(ctx, BITE[0] - 3, BITE[1] + 2, 9, 0.9);
  // the palps: short and hairy, either side of the proboscis
  ctx.save();
  ctx.lineCap = 'round';
  for (const [dx, l, a] of [
    [-10, 20, 2.3],
    [-6, 17, 2.0],
  ] as const) {
    const sx = x + dx;
    const sy = y + 10;
    const ex = sx + Math.cos(a) * l;
    const ey = sy + Math.sin(a) * l;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = '#3a3028';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = rgba('#e8e0d0', 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + (ex - sx) * 0.75, sy + (ey - sy) * 0.75);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  // the antennae: long, feathered with whorls of hairs, swept up and forward
  for (const [dx, dy, l, a] of [
    [-8, -10, 40, -2.45],
    [0, -14, 44, -2.1],
  ] as const) {
    const sx = x + dx;
    const sy = y + dy;
    const ex = sx + Math.cos(a) * l;
    const ey = sy + Math.sin(a) * l;
    const mx = sx + Math.cos(a + 0.25) * l * 0.55;
    const my = sy + Math.sin(a + 0.25) * l * 0.55;
    ctx.strokeStyle = '#1a1612';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const q = 1 - t;
      const px = q * q * sx + 2 * q * t * mx + t * t * ex;
      const py = q * q * sy + 2 * q * t * my + t * t * ey;
      const hl = 6.5 * (1 - t * 0.55);
      ctx.strokeStyle = rgba(i % 2 ? '#8a8070' : '#3a342c', 0.85);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(px - hl * 0.8, py - hl * 0.3);
      ctx.lineTo(px + hl * 0.8, py + hl * 0.3);
      ctx.moveTo(px - hl * 0.5, py + hl * 0.6);
      ctx.lineTo(px + hl * 0.5, py - hl * 0.6);
      ctx.stroke();
    }
  }
  ctx.restore();
  {
    const c = ctx;
    // the head capsule behind the eye
    c.fillStyle = '#2e2620';
    c.beginPath();
    c.ellipse(x + 2, y, 17, 15, -0.3, 0, TAU);
    c.fill();
    // the compound eye: a deep red-brown dome, faceted, darker at its edge
    const eg = c.createRadialGradient(x - 7, y - 6, 1, x - 2, y - 1, 15);
    eg.addColorStop(0, '#8a4a40');
    eg.addColorStop(0.45, '#4a1a1a');
    eg.addColorStop(1, '#120406');
    c.fillStyle = eg;
    c.beginPath();
    c.ellipse(x - 3, y - 1, 13.5, 13, -0.3, 0, TAU);
    c.fill();
    c.save();
    c.clip();
    // the facets: a fine honeycomb of dots
    for (let j = -7; j <= 7; j++) {
      for (let i = -7; i <= 7; i++) {
        const px = x - 3 + i * 2.1 + (j % 2) * 1.05;
        const py = y - 1 + j * 1.85;
        c.fillStyle = rgba('#c08070', 0.22);
        c.fillRect(px, py, 0.9, 0.9);
      }
    }
    // the belly's gold mirrored on its lower right
    const rg = c.createRadialGradient(x + 5, y + 6, 0, x + 5, y + 6, 9);
    rg.addColorStop(0, rgba('#ffd070', 0.95));
    rg.addColorStop(1, rgba('#ffa030', 0));
    c.fillStyle = rg;
    c.fillRect(x - 16, y - 14, 32, 30);
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(x - 3, y - 1, 13.5, 13, -0.3, 0, TAU);
    c.stroke();
    // its sharp white glint, up on the dusk side
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(x - 9, y - 7, 3.2, 1.8, -0.6, 0, TAU);
    c.fill();
    c.fillStyle = rgba('#ffffff', 0.7);
    c.beginPath();
    c.arc(x - 4, y - 9, 1, 0, TAU);
    c.fill();
    // the belly's gold rimming the capsule's back and underside
    c.strokeStyle = rgba('#ffc860', 0.85);
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(x + 2, y, 16, 14, -0.3, -0.4, 1.7);
    c.stroke();
  }
}

/** The whole mosquito except its belly: the far wing, the far legs, the thorax, the head, the near legs, the near wing. */
function bug(ctx: Ctx): void {
  // where its feet stand on the log: small firm shadows
  for (const l of LEGS) {
    const [fx, fy] = l.pts[l.pts.length - 1];
    if (fy > 230) L.contact(ctx, fx + 1, fy + 1, 5, 1.8, 0.95);
  }
  wing(ctx, WINGS[0].root, WINGS[0].tip, WINGS[0].wd, WINGS[0].a);
  for (const l of LEGS) if (l.back) insectLeg(ctx, l.pts, l.w);
  head(ctx);
  thorax(ctx);
  for (const l of LEGS) if (!l.back) insectLeg(ctx, l.pts, l.w);
  wing(ctx, WINGS[1].root, WINGS[1].tip, WINGS[1].wd, WINGS[1].a);
}

// ——— the belly ———

/** The belly's outline: an egg, fuller at its rear, hanging from the thorax down onto the log. */
function bellyPath(): Path2D {
  const { x, y, rx, ry, rot } = BELLY;
  const p = new Path2D();
  const n = 64;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    // fuller towards the rear (+x), narrowing to the waist at the thorax (-x)
    // (each segment bulging a little between its rings)
    const seg = Math.abs(Math.sin(((Math.cos(a) + 0.95) / 0.29) * Math.PI));
    const k = (1 + 0.12 * Math.cos(a) - 0.06 * Math.cos(2 * a)) * (1 + 0.03 * seg);
    const px = Math.cos(a) * rx * k;
    const py = Math.sin(a) * ry * (1 + 0.1 * Math.cos(a));
    const qx = x + px * Math.cos(rot) - py * Math.sin(rot);
    const qy = y + px * Math.sin(rot) + py * Math.cos(rot);
    if (i) p.lineTo(qx, qy);
    else p.moveTo(qx, qy);
  }
  p.closePath();
  return p;
}

/** The belly's box (the sprite's). */
const BELLY_BOX = { x: BELLY.x - 104, y: BELLY.y - 100, w: 216, h: 206 };

/**
 * The belly: a stretched, translucent sack packed with gold coins, glowing from inside. The coins jumbled at every
 * angle, the deepest ones dim, the skin over them amber and thin, the segments' rings pulled tight round it, darker
 * plates along its back with a fringe of fine hairs, a wet glossy highlight and a sharp window glint, an ink line.
 */
function belly(ctx: Ctx): void {
  const path = bellyPath();
  const { x, y, rx, ry, rot } = BELLY;
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  /** A point on the belly in its own frame (u, v in −1…1). */
  const at = (u: number, v: number): [number, number] => [x + u * rx * cs - v * ry * sn, y + u * rx * sn + v * ry * cs];
  // its glow round it, in the swamp's air
  glowAt(ctx, x, y + 4, rx * 1.35, '#ffa030', 0.35);
  // its contact where it rests on the log
  L.contact(ctx, x + 14, logTop(x + 14) + 2, rx * 0.85, 7, 1);
  L.contact(ctx, x + 6, logTop(x + 6) + 1, rx * 0.5, 3.5, 1);
  ctx.save();
  ctx.clip(path);
  // the deep inside: a dark amber between the coins, so each one stands off the next
  const ig = ctx.createRadialGradient(x - 6, y + 4, 4, x, y, rx * 1.1);
  ig.addColorStop(0, '#c86a14');
  ig.addColorStop(0.6, '#7a320a');
  ig.addColorStop(1, '#3a1204');
  ctx.fillStyle = ig;
  ctx.fillRect(x - rx * 1.4, y - ry * 1.6, rx * 2.8, ry * 3.2);
  // the coins, packed in at every angle: the deep ones first (dimmer), the near ones over them, big enough to read
  const coins: [number, number, number, number, number, number][] = [];
  for (let i = 0; i < 46; i++) {
    const depth = hash(i, 1301);
    const a = hash(i, 1302) * TAU;
    const r = Math.sqrt(hash(i, 1303)) * 1.02;
    coins.push([Math.cos(a) * r, Math.sin(a) * r * 0.95, depth, 0.25 + hash(i, 1304) * 1.15, (hash(i, 1305) - 0.5) * 2.4, 12 + hash(i, 1306) * 5]);
  }
  coins.sort((a, b) => a[2] - b[2]);
  for (const [u, v, depth, turn, r, rad] of coins) {
    const [cx, cy] = at(u, v);
    // its shadow on the coins behind it
    ctx.fillStyle = rgba('#2a0c02', 0.45);
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 3, rad * 1.02, rad * Math.max(0.2, Math.cos(turn)) + 2, r, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.5 + depth * 0.5;
    coin(ctx, cx, cy, rad * (0.85 + depth * 0.25), { turn, rot: r, stamp: false, glint: 0.4 + depth * 0.6 });
    ctx.restore();
  }
  // the glow from within: a hot core in the middle, the coins there warmed, not bleached
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(x - 8, y + 2, 0, x - 8, y + 2, rx * 0.85);
  gg.addColorStop(0, rgba('#ffe090', 0.5));
  gg.addColorStop(0.6, rgba('#ffa030', 0.2));
  gg.addColorStop(1, rgba('#ff7a20', 0));
  ctx.fillStyle = gg;
  ctx.fillRect(x - rx * 1.3, y - ry * 1.5, rx * 2.6, ry * 3);
  ctx.restore();
  // the skin over them: thin amber, thicker and redder towards the edges (looking through more of it)
  const sk = ctx.createRadialGradient(x - 6, y, rx * 0.4, x, y, rx * 1.15);
  sk.addColorStop(0, rgba('#ffb040', 0.12));
  sk.addColorStop(0.7, rgba('#c85a18', 0.4));
  sk.addColorStop(1, rgba('#5a1a08', 0.85));
  ctx.fillStyle = sk;
  ctx.fillRect(x - rx * 1.4, y - ry * 1.6, rx * 2.8, ry * 3.2);
  // the segments' rings, pulled tight round it: grooves that fade out down its stretched underside
  for (let s = 1; s < 7; s++) {
    const u = -0.95 + s * 0.29 - 0.035;
    for (let q = 0; q < 14; q++) {
      const v0 = -1.05 + (q / 14) * 2.1;
      const v1 = -1.05 + ((q + 1) / 14) * 2.1;
      const a = 0.55 * (1 - smooth(-0.6, 0.9, v0));
      if (a < 0.02) continue;
      const [ax, ay] = at(u + 0.2 * (1 - v0 * v0), v0);
      const [bx, by] = at(u + 0.2 * (1 - v1 * v1), v1);
      ctx.strokeStyle = rgba('#3a1606', a);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
  // the dark plates along its back, one a segment, spread apart by the swelling so the bright skin shows between them
  // (an engorged mosquito's look); each plate's front edge banded with white scales, its back edge lit
  const ring = (u: number, v: number): [number, number] => at(u + 0.2 * (1 - v * v), v);
  for (let s = 0; s < 7; s++) {
    const u0 = -0.95 + s * 0.29 + 0.01;
    const u1 = u0 + 0.19;
    const vb = (u: number) => -0.32 - 0.1 * (1 - u * u);
    ctx.beginPath();
    for (let q = 0; q <= 8; q++) ctx.lineTo(...ring(u0, -1.3 + (q / 8) * (vb(u0) + 1.3)));
    for (let q = 0; q <= 8; q++) {
      const u = u0 + (q / 8) * (u1 - u0);
      ctx.lineTo(...ring(u, vb(u) - 0.05 * Math.sin((q / 8) * Math.PI)));
    }
    for (let q = 8; q >= 0; q--) ctx.lineTo(...ring(u1, -1.3 + (q / 8) * (vb(u1) + 1.3)));
    ctx.closePath();
    const [ga, gb] = [at(0, -1.1), at(0, -0.5)];
    const pg = ctx.createLinearGradient(ga[0], ga[1], gb[0], gb[1]);
    pg.addColorStop(0, '#140a06');
    pg.addColorStop(1, '#5a3414');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = rgba('#ffc060', 0.55);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // its scales' white band along its front edge
    ctx.strokeStyle = rgba('#f0ece0', 0.85);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let q = 0; q <= 6; q++) ctx.lineTo(...ring(u0 + 0.03, -1.3 + (q / 6) * (vb(u0) + 1.25)));
    ctx.stroke();
  }
  // the dusk's cool on its upper back edge, the shade side
  const cg = ctx.createLinearGradient(...at(0, -1.1), ...at(0, -0.5));
  cg.addColorStop(0, rgba('#5a8a90', 0.5));
  cg.addColorStop(1, rgba('#5a8a90', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(x - rx * 1.4, y - ry * 1.6, rx * 2.8, ry * 3.2);
  ctx.restore();
  // fine hairs along its back and its tail, lit
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const a = -Math.PI * 0.95 + hash(i, 1401) * Math.PI * 1.15;
    const [px, py] = at(Math.cos(a) * 1.0, Math.sin(a) * 1.0);
    const [nx, ny] = [Math.cos(a) * cs - Math.sin(a) * sn, Math.cos(a) * sn + Math.sin(a) * cs];
    const l = 2 + hash(i, 1402) * 4;
    ctx.strokeStyle = rgba(hash(i, 1403) > 0.5 ? '#ffe0a0' : '#3a2010', 0.7);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + nx * l + 1, py + ny * l);
    ctx.stroke();
  }
  ctx.restore();
  // the ink line
  ctx.strokeStyle = '#2a0e04';
  ctx.lineWidth = 1.8;
  ctx.stroke(path);
  // the wet sheen: a broad soft highlight up on its shoulder and a sharp window glint, stretched skin
  ctx.save();
  ctx.clip(path);
  const [hx, hy] = at(-0.25, -0.55);
  const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, rx * 0.5);
  hg.addColorStop(0, rgba('#fff8e0', 0.5));
  hg.addColorStop(1, rgba('#fff8e0', 0));
  ctx.fillStyle = hg;
  ctx.fillRect(x - rx * 1.4, y - ry * 1.6, rx * 2.8, ry * 3.2);
  ctx.restore();
  ctx.fillStyle = rgba('#ffffff', 0.85);
  ctx.save();
  ctx.translate(...at(-0.32, -0.62));
  ctx.rotate(rot - 0.25);
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(18, 2, 4, 1.8, 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
  // a few twinkles on coins near the skin
  twinkle(ctx, ...at(0.3, 0.15), 7, 0.9);
  twinkle(ctx, ...at(-0.45, 0.35), 5, 0.7);
}

export const TIPLEECH_CARD: CardSceneSpec = {
  id: 'tipleech',
  frame: 'window',
  motion: 'idle',
  focus: { x: 318, y: 176, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'harold', box: FOOT_BOX, draw: (ctx) => harold(ctx) },
    { id: 'bug', draw: (ctx) => bug(ctx) },
    { id: 'belly', motion: 'sprite', box: BELLY_BOX, draw: (ctx) => belly(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2 }),
  shade: L.shade({ w: W, h: H }, 0.44, 0.3),
};

/** When in the beat (0…1) the coin reaches the belly. */
const CLINK = 0.5;

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.6;

// ——— the ambient: the swamp alive all loop ———

/** Apply a sprite's placing (its pivot, offset, turn and scale) to the context, so what's drawn next rides it. */
function onSprite(ctx: Ctx, sp: CardSprite): void {
  ctx.translate(sp.pivot[0] + sp.x, sp.pivot[1] + sp.y);
  ctx.rotate(sp.rotation);
  ctx.scale(sp.scaleX, sp.scaleY);
  ctx.translate(-sp.pivot[0], -sp.pivot[1]);
}

/** Fireflies over the dark water on the left, clear of Harold and his trunk's edge: each drifts on its own slow
 *  figure, and blinks (a slow swell and fade, whole times a loop). */
const FLIES = Array.from({ length: 8 }, (_, i) => ({
  x: 16 + hash(i, 1601) * 88,
  y: 70 + hash(i, 1602) * 140,
  ax: 5 + hash(i, 1603) * 7,
  ay: 3 + hash(i, 1604) * 5,
  nx: 1 + Math.floor(hash(i, 1605) * 2),
  ph: hash(i, 1606),
  blink: 1 + Math.floor(hash(i, 1607) * 2),
}));

/** Coins catching the light just under the belly's skin (its own frame, u and v in −1…1), each glinting once a loop. */
const GLINTS = Array.from({ length: 7 }, (_, i) => {
  const a = hash(i, 1611) * TAU;
  const r = 0.25 + Math.sqrt(hash(i, 1612)) * 0.5;
  return { u: Math.cos(a) * r, v: Math.sin(a) * r * 0.9, at: (i / 7 + hash(i, 1613) * 0.06) % 1, s: 9 + hash(i, 1614) * 3 };
});

/** The ambient (all loop, under the beat): a pearly sheen running along each wing as the light plays on the film; coins
 *  glinting in turn through the belly's skin (riding its gulp); the belly's gold on the water shimmering in the ripples;
 *  fireflies blinking over the dark water on the left. Whole cycles a loop. */
function leechAmbient(k: CardLive): RareAmbient {
  const belly = k.sprite('belly');
  const bp = bellyPath();
  const flies = k.calm ? FLIES.slice(0, 3) : FLIES;
  const cs = Math.cos(BELLY.rot);
  const sn = Math.sin(BELLY.rot);
  return {
    draw(ctx, p) {
      // the wings' sheen: a narrow band of thin-film colour sliding from root to tip, twice a loop on each (the far wing
      // half a pass behind), faded in at the root and out at the tip; kept off the belly
      ctx.save();
      const off = new Path2D();
      off.rect(0, 0, W, H);
      const m = new DOMMatrix().translate(belly.pivot[0] + belly.x, belly.pivot[1] + belly.y).scale(belly.scaleX, belly.scaleY).translate(-belly.pivot[0], -belly.pivot[1]);
      off.addPath(bp, m);
      ctx.clip(off, 'evenodd');
      WINGS.forEach((w, i) => {
        const len = Math.hypot(w.tip[0] - w.root[0], w.tip[1] - w.root[1]);
        const f = (2 * p + i * 0.5) % 1;
        const c = len * (0.05 + f * 0.95);
        const env = Math.sin(Math.PI * f) ** 1.5;
        if (env < 0.01) return;
        ctx.save();
        ctx.translate(w.root[0], w.root[1]);
        ctx.rotate(Math.atan2(w.tip[1] - w.root[1], w.tip[0] - w.root[0]));
        ctx.clip(wingShape(len, w.wd));
        ctx.globalCompositeOperation = 'lighter';
        const bw = len * 0.16;
        const g = ctx.createLinearGradient(c - bw, -w.wd * 0.3, c + bw, w.wd * 0.3);
        const al = 0.6 * env * (0.5 + 0.5 * w.a);
        g.addColorStop(0, rgba('#ff70b0', 0));
        g.addColorStop(0.3, rgba('#ff80c0', al * 0.7));
        g.addColorStop(0.5, rgba('#e8fff0', al));
        g.addColorStop(0.7, rgba('#70c8ff', al * 0.7));
        g.addColorStop(1, rgba('#70c8ff', 0));
        ctx.fillStyle = g;
        ctx.fillRect(c - bw, -w.wd * 1.2, bw * 2, w.wd * 2);
        ctx.restore();
      });
      ctx.restore();
      // the coins glinting through the skin, riding the belly's swell
      ctx.save();
      onSprite(ctx, belly);
      for (const gl of GLINTS) {
        const d = (((p - gl.at) % 1) + 1) % 1;
        if (d > 0.14) continue;
        const e = Math.sin((Math.PI * d) / 0.14) ** 2;
        const x = BELLY.x + gl.u * BELLY.rx * cs - gl.v * BELLY.ry * sn;
        const y = BELLY.y + gl.u * BELLY.rx * sn + gl.v * BELLY.ry * cs;
        twinkle(ctx, x, y, gl.s * e, e, d * 3);
      }
      ctx.restore();
      // the belly's gold on the water: brighter streaks running through the reflection as the ripples pass
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const t = i / 18;
        const y = 273 + t * 26;
        const ph = hash(i, 1621);
        const lit = 0.5 + 0.5 * Math.sin(TAU * (3 * p + ph + t * 1.5));
        if (lit < 0.05) continue;
        const w = (26 + t * 40) * (0.6 + hash(i, 1622) * 0.6);
        const x = BELLY.x + 10 + Math.sin(TAU * (2 * p + t * 2 + ph)) * (4 + 8 * t) - w / 2;
        ctx.fillStyle = rgba(i % 3 ? '#ffc060' : '#fff0c0', (0.5 - t * 0.25) * lit);
        ctx.fillRect(x, y, w, 1.6);
      }
      ctx.restore();
      // the fireflies
      for (const f of flies) {
        const x = f.x + Math.sin(TAU * (f.nx * p + f.ph)) * f.ax;
        const y = f.y + Math.sin(TAU * (2 * p + f.ph * 1.7)) * f.ay;
        const b = 0.5 + 0.5 * Math.sin(TAU * (f.blink * p + f.ph));
        const a = b * b;
        if (a < 0.02) continue;
        glowFast(ctx, x, y, 11, '#b8f060', 0.35 * a);
        glowFast(ctx, x, y, 3.2, '#f4ffc0', 0.95 * a);
      }
    },
  };
}

registerCardScene(
  TIPLEECH_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: DUR,
    sprites: { belly: 1 },
    ambient: leechAmbient,
    setup(k) {
      const s = k.sprite('belly');
      // (it swells from where it hangs at the waist)
      const [wx, wy] = [BELLY.x - BELLY.rx * 0.9, BELLY.y - 20];
      s.pivot = [wx, wy];
      return {
        beat(u) {
          // the gulp: a little draw-in as the coin comes up, then the swell when it lands, and its wobble
          const v = u < CLINK ? -0.04 * bump(u / CLINK, 0.6) : 0.1 * bump((u - CLINK) / (1 - CLINK), 0.18) + 0.03 * spring((u - CLINK) / (1 - CLINK), 4, 0.1);
          s.scaleX = 1 + v;
          s.scaleY = 1 + v * 1.1;
        },
        draw(ctx, u) {
          // the coin running up the proboscis from the toe into the head
          if (u < CLINK) {
            const t = u / CLINK;
            const [hx, hy] = [HEAD.x - 12, HEAD.y + 8];
            const q = 1 - t;
            const cx = q * q * BITE[0] + 2 * q * t * (HEAD.x - 24) + t * t * hx;
            const cy = q * q * BITE[1] + 2 * q * t * (HEAD.y + 20) + t * t * hy;
            // (faded in at the toe over 0.1 s)
            ctx.globalAlpha = rise(u, 0.1 / DUR);
            glowFast(ctx, cx, cy, 10, '#ffc040', 0.6);
            coin(ctx, cx, cy, 3.4, { turn: 1.2, rot: t * 4, stamp: false });
            ctx.globalAlpha = 1;
          }
          // the clink: a flash in the belly and a twinkle where it lands
          const f = flash(Math.max(0, u - CLINK), 0.4);
          if (f > 0) {
            glowFast(ctx, BELLY.x - 10, BELLY.y, 140, '#ffb040', 0.35 * f);
            twinkle(ctx, BELLY.x - 30, BELLY.y - 18, 14 * f, f);
          }
        },
      };
    },
  }),
);
