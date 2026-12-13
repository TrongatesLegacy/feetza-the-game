// Chef's Favourite's card (Epic: a window, always moving): Cupid in the rose garden (the Epic gate, CF1). A walled
// rose garden on a summer afternoon, low on its gravel path: the path runs away between box edging and rose beds to a
// white trellis arch heavy with climbing roses, a stone fountain playing beyond it and the clipped yew hedge behind.
// Up on the left, Baby Toes is Cupid: little wings beating at his ankle, a golden bow held in his curled toes. He draws,
// leans back and lets fly: a heart-tipped arrow whips across the garden and thunks into the Chef's Special, a pizza on a
// stone plinth on the right with its brass CHEF'S SPECIAL plate. The pizza glows pink and throws out a ring of hearts,
// and Pedicure Patty, standing on the path by it, is smitten: she jolts, sways and swoons with hearts popping off her
// toes, sinks back, then comes round as the arrow fades in sparkles and Cupid nocks the next.
//
// Far to near: the sky, the hedge, the fountain, the arch, the beds, the path, the plinth and its pizza: painted once.
// Live: Cupid (his wings, the bow, the arrow), the fountain's glints, the pizza's glow, the hearts, Patty, petals.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { wing } from '../../art/scene/divine';
import { type R, castShadow, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { cloud, skyFill } from '../../art/scene/sky';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid, reliefTopSteps } from './cardBits';

const C = cardCache('chefsfav');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The path's vanishing point (under the arch) and the garden's ground line behind the beds. */
const VP = { x: 252, y: 146 };
/** Cupid: Baby Toes hovering, his sole at (x, y). */
const CUPID = { id: 'baby', x: 166, y: 150, w: 88 };
/** Cupid's size against the one his bow, wings and garland were drawn at (74 wide). */
const CK = CUPID.w / 74;
/** Patty on the path, smitten. */
const PATTY = { id: 'patty', x: 322, y: 282, w: 90 };
/** The plinth and the Chef's Special on it. */
const PLINTH = { x: 428, top: 194, base: 280, w: 66 };
const PIZZA = { x: 428, y: 186, w: 142 };
/** The arrow's flight: from the bow to where it sticks in the pizza. */
const FROM = { x: 222, y: 120 };
const TO = { x: 406, y: 182 };

// the beat (s)
const DRAW0 = 0.55;
const REL = 1.45;
const HIT = 1.8;
const SWOON = 1.95;
const MELT = 3.5;
const BACK = 4.7;
const FADE0 = 4.3;
const FADE1 = 4.75;
const NOCK0 = 4.9;
const NOCK1 = 5.4;
const STILL_T = 2.35;

const ROSE = ['#e8304a', '#f06a8a', '#ffd0d8', '#d82050', '#ff9ab0', '#fff0e8'];

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: 150 }, [
    [0, '#7ab0e0'],
    [0.55, '#bcd8ec'],
    [1, '#ffe6c8'],
  ]);
  // the afternoon sun off the top left, its warmth across the sky
  lightPool(ctx, -20, -30, 320, 220, '#fff0c0', 0.55, 'screen');
  cloud(ctx, r, 120, 46, 150, 40, { lit: '#fff8ec', body: '#e8eef8', shadow: '#b8c4dc', sunX: -40, sunY: -40, depth: 0.7, a: 0.85 });
  cloud(ctx, r, 470, 34, 170, 36, { lit: '#fff8ec', body: '#e4ecf6', shadow: '#b0bcd8', sunX: -40, sunY: -40, depth: 0.8, a: 0.75 });
}

/** The trees over the garden wall and the clipped yew hedge in front of them. */
function hedge(ctx: Ctx, r: R): void {
  softly(ctx, { x: 0, y: 40, w: W, h: 110 }, (x) => {
    // far trees, soft round crowns, lit from the left
    for (let i = 0; i < 14; i++) {
      const cx = i * 44 + hash(i) * 30 - 10;
      const cy = 92 - hash(i + 9) * 26;
      const rr = 30 + hash(i + 3) * 22;
      // a crown of leafy clumps, lit on its upper left
      for (let k = 0; k < 9; k++) {
        const a = hash(i * 9 + k) * TAU;
        const d = Math.sqrt(hash(i * 9 + k + 50)) * rr * 0.7;
        const px = cx + Math.cos(a) * d;
        const py = cy + Math.sin(a) * d * 0.8;
        const pr = rr * (0.35 + hash(i * 9 + k + 90) * 0.2);
        const lit = sat(0.5 - (px - cx) / rr * 0.5 - (py - cy) / rr * 0.6);
        x.fillStyle = mix('#4a7a4a', '#b8d0a0', lit * 0.8);
        x.beginPath();
        x.arc(px, py, pr, 0, TAU);
        x.fill();
      }
    }
  }, 0.3);
  // the hedge: a long clipped wall of yew, its top lit, the front in its own shade
  const top = 104;
  const bot = VP.y + 2;
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#5a8040');
  g.addColorStop(0.25, '#3a6030');
  g.addColorStop(1, '#22401e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, top + 6);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, top + Math.sin(x * 0.11) * 1.2 + hash(x) * 1.6);
  ctx.lineTo(W, bot);
  ctx.lineTo(0, bot);
  ctx.closePath();
  ctx.fill();
  // its clipped leaf texture: little lit tufts
  for (let i = 0; i < 900; i++) {
    const x = r() * W;
    const y = top + 2 + r() ** 1.3 * (bot - top - 2);
    const lit = 1 - (y - top) / (bot - top);
    ctx.fillStyle = rgba(r() < 0.5 ? '#8ab860' : '#1a3018', 0.25 + lit * 0.25);
    ctx.fillRect(x, y, 1.6, 1.2);
  }
  ctx.fillStyle = rgba('#d8f0a0', 0.5);
  ctx.fillRect(0, top, W, 1.4);
}

/** The fountain beyond the arch: a basin, a pedestal, a bowl and its finial; water sheeting off the bowl. */
function fountain(ctx: Ctx): void {
  const x = VP.x;
  const y = VP.y - 2;
  groundShadow(ctx, x + 4, y + 1, 34, 4, 0.35);
  // the basin
  const basin = (p: Ctx) => {
    p.moveTo(x - 32, y - 10);
    p.lineTo(x + 32, y - 10);
    p.lineTo(x + 29, y);
    p.lineTo(x - 29, y);
    p.closePath();
  };
  solid(ctx, basin, { x: x - 32, y: y - 10, w: 64, h: 10 }, 'stone', '#d8d0c0', { depth: 0.6, line: 0.7 });
  ctx.fillStyle = '#8ab8d0';
  ctx.beginPath();
  ctx.ellipse(x, y - 10, 31, 3, 0, 0, TAU);
  ctx.fill();
  // the pedestal and bowl
  solid(ctx, (p) => p.rect(x - 4, y - 34, 8, 24), { x: x - 4, y: y - 34, w: 8, h: 24 }, 'stone', '#e0d8c8', { depth: 0.6, line: 0.6 });
  const bowl = (p: Ctx) => {
    p.moveTo(x - 20, y - 36);
    p.quadraticCurveTo(x, y - 24, x + 20, y - 36);
    p.closePath();
  };
  solid(ctx, bowl, { x: x - 20, y: y - 37, w: 40, h: 12 }, 'stone', '#e8e0d0', { depth: 0.6, line: 0.6 });
  solid(ctx, (p) => p.ellipse(x, y - 44, 2.6, 8, 0, 0, TAU), { x: x - 3, y: y - 52, w: 6, h: 16 }, 'stone', '#e8e0d0', { depth: 0.6, line: 0.5 });
  // its water: a plume up off the finial, falling in sheets off the bowl's lip
  ctx.strokeStyle = rgba('#e8f6ff', 0.7);
  ctx.lineWidth = 1;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(x, y - 52);
      ctx.quadraticCurveTo(x + s * (8 + k * 4), y - 64 + k * 2, x + s * (14 + k * 5), y - 37);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + s * (19 + k), y - 36);
      ctx.quadraticCurveTo(x + s * (24 + k * 2), y - 30, x + s * (25 + k * 2), y - 11);
      ctx.stroke();
    }
  }
}

/** A rose bloom, seen a little from above: petals in rings round a tight spiral heart, lit from the top left. */
function rose(ctx: Ctx, x: number, y: number, s: number, col: string, open = 1): void {
  const lit = mix(col, '#fff6ee', 0.45);
  const dark = mix(col, '#3a0a1a', 0.45);
  ctx.save();
  ctx.translate(x, y);
  // the outer petals, cupped
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.4;
    const px = Math.cos(a) * s * 0.55 * open;
    const py = Math.sin(a) * s * 0.42 * open;
    const g = ctx.createRadialGradient(px - s * 0.2, py - s * 0.2, 0, px, py, s * 0.6);
    g.addColorStop(0, lit);
    g.addColorStop(0.6, col);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, s * 0.52, s * 0.4, a, 0, TAU);
    ctx.fill();
  }
  // the heart: a tighter cup and its spiral
  const g = ctx.createRadialGradient(-s * 0.15, -s * 0.2, 0, 0, 0, s * 0.5);
  g.addColorStop(0, lit);
  g.addColorStop(1, col);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.05, s * 0.42, s * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(dark, 0.85);
  ctx.lineWidth = Math.max(0.6, s * 0.07);
  ctx.beginPath();
  for (let k = 0; k < 18; k++) {
    const a = k * 0.62;
    const rr = s * (0.32 - k * 0.016);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr * 0.8 - s * 0.05;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // a glint on the lit petal's lip
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = Math.max(0.5, s * 0.06);
  ctx.beginPath();
  ctx.arc(-s * 0.1, -s * 0.12, s * 0.3, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
}

/** A rose leaf: a pointed oval with its midrib, lit or in shade. */
function leaf(ctx: Ctx, x: number, y: number, s: number, a: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(0, -s * 0.55, s, 0);
  ctx.quadraticCurveTo(0, s * 0.55, -s, 0);
  ctx.fill();
  ctx.strokeStyle = rgba('#0a2010', 0.35);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, 0);
  ctx.lineTo(s * 0.9, 0);
  ctx.stroke();
  ctx.restore();
}

/** A rose bush: a mound of leaves, dark inside and lit on its upper left, its blooms among them. */
function bush(ctx: Ctx, r: R, cx: number, cy: number, rx: number, ry: number, size: number, blooms: number, cols: string[]): void {
  // its mass and its shadow on the ground
  groundShadow(ctx, cx + rx * 0.12, cy + ry * 0.85, rx * 1.05, ry * 0.25, 0.4, '#1a2a10');
  ctx.fillStyle = '#1e3a1a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fill();
  const n = Math.round((rx * ry) / (size * size) * 1.6);
  const leaves: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    leaves.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, r()]);
  }
  leaves.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k] of leaves) {
    const lit = sat(0.5 - (x - cx) / rx * 0.35 - (y - cy) / ry * 0.45 + (k - 0.5) * 0.4);
    leaf(ctx, x, y, size * (0.7 + k * 0.5), k * TAU, mix('#1a3a18', '#7ab050', lit));
  }
  for (let i = 0; i < blooms; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * 0.82;
    const x = cx + Math.cos(a) * rx * d;
    const y = cy + Math.sin(a) * ry * d - ry * 0.1;
    rose(ctx, x, y, size * (1.1 + r() * 0.5), cols[Math.floor(r() * cols.length)], 0.9 + r() * 0.2);
  }
}

/** The white trellis arch over the path, roses climbing it. */
function arch(ctx: Ctx, r: R): void {
  const x0 = VP.x - 46;
  const x1 = VP.x + 46;
  const foot = VP.y + 4;
  const spring = 66;
  const crown = 30;
  const post = (x: number) => {
    solid(ctx, (p) => p.rect(x - 3.5, spring, 7, foot - spring), { x: x - 4, y: spring, w: 8, h: foot - spring }, 'wood', '#f4f0e8', { depth: 0.45, line: 0.8 });
    // its lattice side panel
    ctx.strokeStyle = rgba('#f8f4ec', 0.8);
    ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      const y = spring + 6 + k * 13;
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + 3, y + 8);
      ctx.stroke();
    }
  };
  post(x0);
  post(x1);
  // the arch: two lit hoops
  for (const [off, a] of [[0, 1], [5, 0.7]] as const) {
    ctx.strokeStyle = rgba('#f4f0e8', a);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, spring);
    ctx.bezierCurveTo(x0, crown - 8 + off, x1, crown - 8 + off, x1, spring);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#8a7a6a', 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x0 + 2, spring + 1);
  ctx.bezierCurveTo(x0 + 2, crown - 4, x1 - 2, crown - 4, x1 - 2, spring + 1);
  ctx.stroke();
  // the climber: leaves and roses along the hoop and down both posts
  const along = (t: number): [number, number] => {
    const u = 1 - t;
    const bx = u * u * u * x0 + 3 * u * u * t * x0 + 3 * u * t * t * x1 + t * t * t * x1;
    const by = u * u * u * spring + 3 * u * u * t * (crown - 6) + 3 * u * t * t * (crown - 6) + t * t * t * spring;
    return [bx, by];
  };
  const pts: [number, number][] = [];
  for (let i = 0; i < 60; i++) pts.push(along(r()));
  for (let i = 0; i < 30; i++) pts.push([r() < 0.5 ? x0 : x1, spring + r() * (foot - spring - 10)]);
  for (const [x, y] of pts) leaf(ctx, x + (r() - 0.5) * 12, y + (r() - 0.5) * 10, 3 + r() * 2, r() * TAU, mix('#2a4a20', '#7aa850', r()));
  for (let i = 0; i < 26; i++) {
    const [x, y] = i < 18 ? along(r()) : [r() < 0.5 ? x0 : x1, spring + r() * (foot - spring - 20)];
    rose(ctx, x + (r() - 0.5) * 10, y + (r() - 0.5) * 8, 4 + r() * 2.2, ROSE[Math.floor(r() * 4)]);
  }
}

/** The gravel path running away to the arch, its box edging and the beds either side. */
function ground(ctx: Ctx, r: R): void {
  // the lawn and the beds' soil behind and either side
  const g = ctx.createLinearGradient(0, VP.y, 0, H);
  g.addColorStop(0, '#5a8a3a');
  g.addColorStop(1, '#3a6a28');
  ctx.fillStyle = g;
  ctx.fillRect(0, VP.y, W, H - VP.y);
  surface(ctx, r, { x: 0, y: VP.y, w: W, h: H - VP.y }, '#4a7a30', { over: true, vary: 0.5, cells: 5, grain: 0.15, seed: 3 });
  // the path: warm pale gravel in perspective
  const L = (y: number) => lerp(VP.x - 14, 70, (y - VP.y) / (H - VP.y));
  const Rr = (y: number) => lerp(VP.x + 14, 500, (y - VP.y) / (H - VP.y));
  const path = (p: Ctx) => {
    p.moveTo(L(VP.y), VP.y);
    p.lineTo(Rr(VP.y), VP.y);
    p.lineTo(Rr(H), H);
    p.lineTo(L(H), H);
    p.closePath();
  };
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.clip();
  surface(ctx, r, { x: 0, y: VP.y, w: W, h: H - VP.y }, '#d8c8a8', { vary: 0.55, cells: 4, warm: '#fff0d0', cool: '#a89a90', grain: 0.3, seed: 11 });
  // the stones: bigger near, finer far, each with a lit top and a shadow
  for (let i = 0; i < 2600; i++) {
    const y = VP.y + (H - VP.y) * r() ** 0.7;
    const x = lerp(L(y), Rr(y), r());
    const k = (y - VP.y) / (H - VP.y);
    const s = 0.5 + k * 2.2 * (0.5 + r());
    ctx.fillStyle = rgba('#6a5a4a', 0.35);
    ctx.fillRect(x + s * 0.3, y + s * 0.3, s, s * 0.6);
    ctx.fillStyle = r() < 0.5 ? rgba('#fff4e0', 0.55) : rgba('#b8a890', 0.5);
    ctx.fillRect(x, y, s, s * 0.6);
  }
  // darker pebbles and the path's edges shaded where the box edging overhangs
  for (let i = 0; i < 900; i++) {
    const y = VP.y + (H - VP.y) * r() ** 0.6;
    const x = lerp(L(y), Rr(y), r());
    const k = (y - VP.y) / (H - VP.y);
    const s = 0.8 + k * 2.6 * (0.4 + r());
    ctx.fillStyle = rgba(r() < 0.5 ? '#8a7a64' : '#a89070', 0.55);
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  for (const side of [-1, 1]) {
    const g2 = ctx.createLinearGradient(side < 0 ? 60 : 500, 0, side < 0 ? 140 : 420, 0);
    g2.addColorStop(0, rgba('#4a3a28', 0.35));
    g2.addColorStop(1, rgba('#4a3a28', 0));
    ctx.fillStyle = g2;
    ctx.fillRect(0, VP.y, W, H - VP.y);
  }
  // the sun's warmth along the path, the far end hazy
  lightPool(ctx, 210, 220, 220, 80, '#fff0c8', 0.1, 'screen');
  ctx.restore();
  // the box edging either side: little clipped hedges running to the arch
  for (const side of [-1, 1]) {
    const edge = side < 0 ? L : Rr;
    for (let i = 0; i < 40; i++) {
      const k = (i / 40) ** 1.6;
      const y = VP.y + (H - VP.y) * k;
      const x = edge(y) + side * (2 + k * 8);
      const s = 2 + k * 13;
      ctx.fillStyle = mix('#1e3a18', '#3a6a2a', 0.5);
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.4, s * 0.9, s * 0.6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#a8d070', 0.45);
      ctx.beginPath();
      ctx.ellipse(x - s * 0.25, y - s * 0.65, s * 0.5, s * 0.25, 0, 0, TAU);
      ctx.fill();
    }
  }
  // fallen petals on the gravel
  for (let i = 0; i < 70; i++) {
    const y = VP.y + 10 + (H - VP.y - 10) * r() ** 0.8;
    const x = lerp(L(y), Rr(y), r());
    const k = (y - VP.y) / (H - VP.y);
    ctx.fillStyle = rgba(ROSE[Math.floor(r() * 3)], 0.55);
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + k * 2.6, 0.6 + k * 1.4, r() * 3, 0, TAU);
    ctx.fill();
  }
}

/** The stone plinth on the path's right verge, with its brass plate, and the Chef's Special on it. */
function plinth(ctx: Ctx): void {
  const { x, top, base, w: pw } = PLINTH;
  groundShadow(ctx, x + 18, base, pw * 0.95, 9, 0.5, '#2a2a14');
  // the plinth's base, shaft and cap
  const shaft = (p: Ctx) => p.rect(x - pw * 0.32, top + 14, pw * 0.64, base - top - 26);
  castShadow(ctx, shaft, 6, 6, 0.3);
  solid(ctx, (p) => p.rect(x - pw * 0.5, base - 14, pw, 14), { x: x - pw * 0.5, y: base - 14, w: pw, h: 14 }, 'stone', '#d8ccb8', { line: 1 });
  solid(ctx, shaft, { x: x - pw * 0.32, y: top + 14, w: pw * 0.64, h: base - top - 26 }, 'stone', '#e4dac8', { line: 1, formSize: pw * 0.64 });
  // its flutes
  ctx.strokeStyle = rgba('#8a7a64', 0.35);
  ctx.lineWidth = 1.2;
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.moveTo(x + k * 6, top + 18);
    ctx.lineTo(x + k * 6, base - 16);
    ctx.stroke();
  }
  solid(ctx, (p) => p.rect(x - pw * 0.5, top + 2, pw, 12), { x: x - pw * 0.5, y: top + 2, w: pw, h: 12 }, 'stone', '#ece2d0', { line: 1 });
  // the brass plate
  solid(ctx, (p) => p.roundRect(x - 27, top + 30, 54, 24, 3), { x: x - 27, y: top + 30, w: 54, h: 24 }, 'chrome', '#e0b040', { line: 1, ink: '#5a3a08' });
  ctx.fillStyle = '#3a1e04';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("CHEF'S", x, top + 40);
  ctx.fillText('SPECIAL', x, top + 50);
  // ivy round its foot
  for (let i = 0; i < 26; i++) {
    const a = hash(i + 40) * Math.PI;
    leaf(ctx, x - pw * 0.5 + hash(i + 50) * pw, base - 4 - hash(i + 60) * 22, 3 + hash(i) * 2, a, mix('#1e4a1a', '#6aa040', hash(i + 70)));
  }
  // the pizza: a doily under it, the Chef's Special in relief
  ctx.fillStyle = '#fbf4ea';
  ctx.beginPath();
  ctx.ellipse(PIZZA.x, PIZZA.y + 6, PIZZA.w * 0.56, PIZZA.w * 0.16, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#d8c8b0', 0.9);
  ctx.lineWidth = 1;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    ctx.beginPath();
    ctx.arc(PIZZA.x + Math.cos(a) * PIZZA.w * 0.53, PIZZA.y + 6 + Math.sin(a) * PIZZA.w * 0.15, 2.2, 0, TAU);
    ctx.stroke();
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  hedge(ctx, r);
  fountain(ctx);
  arch(ctx, r);
  ground(ctx, r);
  // the beds: rose bushes either side, nearer ones bigger
  bush(ctx, r, 46, 160, 70, 34, 5, 9, ROSE);
  bush(ctx, r, 176, 152, 40, 14, 3.5, 6, ROSE);
  bush(ctx, r, 350, 152, 56, 18, 3.5, 7, ROSE);
  bush(ctx, r, 530, 168, 72, 40, 5.5, 10, ROSE);
  plinth(ctx);
  urn(ctx, r, 92, 292);
  // the foreground roses, big at the bottom corners
  bush(ctx, r, 18, 290, 62, 36, 8, 6, ROSE);
  bush(ctx, r, 548, 286, 54, 40, 8, 5, ROSE);
}

/** A terracotta urn on the path's edge, roses spilling out of it. */
function urn(ctx: Ctx, r: R, x: number, base: number): void {
  groundShadow(ctx, x + 14, base - 2, 44, 8, 0.45, '#2a2a14');
  const body = (p: Ctx) => {
    p.moveTo(x - 30, base - 62);
    p.lineTo(x + 30, base - 62);
    p.bezierCurveTo(x + 34, base - 40, x + 22, base - 18, x + 14, base - 10);
    p.lineTo(x + 18, base);
    p.lineTo(x - 18, base);
    p.lineTo(x - 14, base - 10);
    p.bezierCurveTo(x - 22, base - 18, x - 34, base - 40, x - 30, base - 62);
    p.closePath();
  };
  solid(ctx, body, { x: x - 34, y: base - 62, w: 68, h: 62 }, 'stone', '#c8704a', { line: 1, ink: '#5a2a14', formSize: 60 });
  solid(ctx, (p) => p.rect(x - 34, base - 68, 68, 8), { x: x - 34, y: base - 68, w: 68, h: 8 }, 'stone', '#d8805a', { line: 1, ink: '#5a2a14' });
  // a garland moulded round its belly
  ctx.strokeStyle = rgba('#7a3a1a', 0.5);
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(x - 18 + k * 18, base - 50, 9, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // the roses in it, spilling over its rim
  bush(ctx, r, x, base - 78, 40, 20, 5, 7, ROSE);
}

// ——— the parts ———

const SUN: FootLight = {
  key: { from: [-0.8, -0.6], lit: '#fff2dc', shade: '#7a6a9a' },
  wash: '#fff8f4',
  bounce: { col: '#b0c890', a: 0.25, h: 0.3 },
  rims: [{ from: [-0.9, -0.4], col: '#fff0c0', a: 0.55, w: 2 }],
};

/** Cupid in the open air: the sun on his left, a deeper rosy shade on his right, a bright rim off the sky. */
const AIR: FootLight = {
  key: { from: [-0.9, -0.5], lit: '#fff4e4', shade: '#a06a8a' },
  wash: '#fff6f2',
  bounce: { col: '#c8e0a0', a: 0.3, h: 0.35 },
  rims: [{ from: [0.9, -0.3], col: '#ffffff', a: 0.7, w: 2.2 }, { from: [-0.9, -0.4], col: '#fff0c0', a: 0.5, w: 1.6 }],
};

interface Parts {
  cupid: LitFoot;
  cupidDraw: LitFoot;
  patty: LitFoot;
  pattyCurl: LitFoot;
  pattyCol: HTMLCanvasElement;
  wings: HTMLCanvasElement[][];
  arrow: HTMLCanvasElement;
  heart: HTMLCanvasElement;
  petal: HTMLCanvasElement;
  garland: HTMLCanvasElement;
  pizza: HTMLCanvasElement;
}

/** The wings' flap, baked at a few lifts a side. */
const LIFTS = [-0.25, 0.05, 0.35, 0.65, 0.95];
const WSPAN = 44;
const WBOX = { w: 110, h: 104, ox: 6, oy: 70 };
function wingSprite(lift: number, side: 1 | -1): HTMLCanvasElement {
  const [c, x] = makeCanvas(WBOX.w, WBOX.h);
  const ox = side > 0 ? WBOX.ox : WBOX.w - WBOX.ox;
  let s = 7;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  wing(x, r, ox, WBOX.oy, WSPAN, side, lift, '#fffaf4', { shade: '#e8c8d8', ink: '#a07a8a' });
  return c;
}

/** The arrow: a gilded shaft, pink fletching, a red heart for its head. */
function arrowSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(70, 18);
  x.strokeStyle = '#5a3a0a';
  x.lineWidth = 3.4;
  x.beginPath();
  x.moveTo(8, 9);
  x.lineTo(58, 9);
  x.stroke();
  x.strokeStyle = '#ffe28a';
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(8, 8.2);
  x.lineTo(58, 8.2);
  x.stroke();
  // the fletching
  for (const s of [-1, 1]) {
    x.fillStyle = s < 0 ? '#ff9ab8' : '#e86a90';
    x.beginPath();
    x.moveTo(3, 9);
    x.lineTo(16, 9);
    x.lineTo(12, 9 + s * 6);
    x.lineTo(1, 9 + s * 6);
    x.closePath();
    x.fill();
  }
  // the head: a heart pointing along it
  x.save();
  x.translate(62, 9);
  x.rotate(-Math.PI / 2);
  heartPath(x, 0, 0, 6.5);
  const g = x.createLinearGradient(-6, -6, 6, 6);
  g.addColorStop(0, '#ff7a90');
  g.addColorStop(1, '#b8102a');
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = '#6a0818';
  x.lineWidth = 0.8;
  x.stroke();
  x.restore();
  return c;
}

/** A heart's path centred at (x, y), `s` its half width, its point down. */
function heartPath(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.95);
  ctx.bezierCurveTo(x - s * 1.35, y + s * 0.05, x - s * 0.75, y - s * 1.0, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.75, y - s * 1.0, x + s * 1.35, y + s * 0.05, x, y + s * 0.95);
  ctx.closePath();
}

/** A glossy heart: pink-red, lit top left, a gloss and an outline. */
function heartSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(40, 40);
  heartPath(x, 20, 21, 15);
  const g = x.createRadialGradient(14, 13, 2, 20, 22, 20);
  g.addColorStop(0, '#ffb0c4');
  g.addColorStop(0.45, '#f0405e');
  g.addColorStop(1, '#a00c28');
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = '#6a0418';
  x.lineWidth = 1.4;
  x.stroke();
  x.fillStyle = rgba('#ffffff', 0.75);
  x.beginPath();
  x.ellipse(13, 14, 3.6, 2.2, -0.7, 0, TAU);
  x.fill();
  return c;
}

function petalSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(10, 8);
  const g = x.createLinearGradient(0, 0, 10, 8);
  g.addColorStop(0, '#ffc0cc');
  g.addColorStop(1, '#d8304a');
  x.fillStyle = g;
  x.beginPath();
  x.ellipse(5, 4, 4.5, 3, 0.3, 0, TAU);
  x.fill();
  return c;
}

/** A leg column rounded by the sun from the top left: lit down its left, falling into shade on its right. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const a = c.width * 0.27;
  const b = c.width * 0.73;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba('#fff4e0', 0.42));
  g.addColorStop(0.16, rgba('#fff8f0', 0.16));
  g.addColorStop(0.42, rgba('#000000', 0));
  g.addColorStop(0.75, rgba('#4a2030', 0.34));
  g.addColorStop(1, rgba('#2a1020', 0.62));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/** Cupid's garland: a ring of little roses round his ankle where his wings spring from. */
function garlandSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(80, 30);
  for (let i = 0; i < 9; i++) leaf(x, 6 + i * 8.5, 15 + Math.sin(i * 1.3) * 3, 3.6, i * 0.9, mix('#2a5a20', '#7ab050', (i % 3) / 2));
  const cols = ['#e8304a', '#ff9ab0', '#f06a8a', '#ffd0d8'];
  for (let i = 0; i < 6; i++) rose(x, 9 + i * 12.4, 14 + Math.sin(i * 2.1) * 2, 5.2, cols[i % cols.length]);
  return c;
}

/** The Chef's Special, in relief: drawn live so it jumps when the arrow thunks in. */
const PZ = { w: 160, h: 70, oy: 34 };
function pizzaSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(PZ.w, PZ.h);
  pizzaSolid(x, 'pepperoni', PZ.w / 2, PZ.oy, PIZZA.w, 0.32, { thick: 0.08 });
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const fade: [number, number] = [262, 236];
  const cupid = yield* litFootSteps(CUPID.id, pose({ curl: 0.15, wiggle: [0.2, -0.1, 0.1, -0.1, 0.15] }), CUPID.w, { leg: 40, light: { ...AIR, fade } });
  yield;
  const cupidDraw = yield* litFootSteps(CUPID.id, pose({ curl: 0.65, wiggle: [0.4, 0.3, 0.3, 0.3, 0.4] }), CUPID.w, { leg: 40, light: { ...AIR, fade } });
  yield;
  const patty = legTop(yield* litFootSteps(PATTY.id, pose({ curl: 0, wiggle: [0.1, -0.05, 0.05, -0.05, 0.1] }), PATTY.w, { leg: 40, light: SUN }));
  yield;
  const pattyCurl = legTop(yield* litFootSteps(PATTY.id, pose({ curl: 0.6, wiggle: [0.5, 0.35, 0.3, 0.35, 0.5] }), PATTY.w, { leg: 40, light: SUN }));
  yield;
  const pattyCol = roundLeg(legColumn(patty, { col: '#2a3a20', a: 0.4 }, 60));
  yield;
  const wings: HTMLCanvasElement[][] = [[], []];
  for (const l of LIFTS) {
    wings[0].push(wingSprite(l, -1));
    wings[1].push(wingSprite(l, 1));
    yield;
  }
  const arrow = arrowSprite();
  const heart = heartSprite();
  const petal = petalSprite();
  yield;
  const garland = garlandSprite();
  yield;
  // (the pizza's top in relief, a slice at a time: made whole it was one 50 ms step)
  yield* reliefTopSteps('pepperoni');
  yield;
  const pizza = pizzaSprite();
  yield;
  return (partsC.v = { cupid, cupidDraw, patty, pattyCurl, pattyCol, wings, arrow, heart, petal, garland, pizza });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** How far the bow is drawn (0 slack … 1 full), and the string's snap after the release. */
function drawAt(t: number): { d: number; snap: number } {
  if (t >= DRAW0 && t < REL) return { d: ease(sat((t - DRAW0) / (REL - DRAW0 - 0.15))), snap: 0 };
  if (t >= REL && t < REL + 0.5) {
    const k = (t - REL) / 0.5;
    return { d: 0, snap: Math.sin(k * 18) * (1 - k) * 0.5 };
  }
  return { d: 0, snap: 0 };
}

/** Cupid's hover: a bob on his wingbeats, a lean back as he draws, the recoil, a happy bounce while she swoons. */
function cupidAt(t: number): { x: number; y: number; tilt: number; flap: number; happy: number } {
  const flapRate = w(TAU * 2.5);
  const flap = Math.sin(t * flapRate);
  const { d } = drawAt(t);
  const recoil = t >= REL && t < REL + 0.4 ? Math.sin(((t - REL) / 0.4) * Math.PI) : 0;
  const happy = t >= HIT + 0.2 && t < BACK ? Math.sin(((t - HIT - 0.2) / (BACK - HIT - 0.2)) * Math.PI) : 0;
  const bob = Math.sin(t * flapRate - 0.8) * 3 + Math.sin(t * w(TAU * 0.5)) * 3 - happy * Math.abs(Math.sin(t * w(TAU * 2))) * 8;
  return { x: CUPID.x - recoil * 6 - d * 3, y: CUPID.y + bob, tilt: -0.1 * d + recoil * 0.06 + happy * Math.sin(t * w(TAU * 2)) * 0.08, flap, happy };
}

/** The arrow: on the bow, in flight, stuck and quivering, or fading. Its tail point, angle and alpha. */
function arrowAt(t: number, c: { x: number; y: number }, d: number): { x: number; y: number; a: number; al: number; quiver: number } | null {
  const bx = c.x + 56 * CK;
  const by = c.y - 30 * CK;
  const ang0 = Math.atan2(TO.y - FROM.y, TO.x - FROM.x);
  if (t < REL) {
    if (t < NOCK0 - LOOP + LOOP && t >= NOCK1 - LOOP) return { x: bx - 26 - d * 14, y: by + 1, a: ang0 - 0.05, al: 1, quiver: 0 };
  }
  if (t >= NOCK0 && t < NOCK1) return { x: bx - 26, y: by + 1, a: ang0 - 0.05, al: sat((t - NOCK0) / (NOCK1 - NOCK0)), quiver: 0 };
  if (t >= NOCK1 || t < REL) return { x: bx - 26 - d * 14, y: by + 1, a: ang0 - 0.05, al: 1, quiver: 0 };
  if (t < HIT) {
    // in flight: quick, a slight arc
    const k = (t - REL) / (HIT - REL);
    const x = lerp(bx - 26, TO.x - Math.cos(ang0) * 70, k);
    const y = lerp(by + 1, TO.y - Math.sin(ang0) * 70, k) - Math.sin(k * Math.PI) * 10;
    return { x, y, a: ang0 + (k - 0.5) * 0.25, al: 1, quiver: 0 };
  }
  if (t < FADE1) {
    const k = t - HIT;
    const quiver = Math.sin(k * 60) * Math.exp(-k * 5) * 0.12;
    return { x: TO.x - Math.cos(ang0) * 70, y: TO.y - Math.sin(ang0) * 70, a: ang0 + quiver, al: 1 - sat((t - FADE0) / (FADE1 - FADE0)), quiver };
  }
  return null;
}

function cupid(ctx: Ctx, P: Parts, t: number): void {
  const c = cupidAt(t);
  const { d, snap } = drawAt(t);
  // his wings behind him at the ankle, beating
  const li = Math.round(((c.flap + 1) / 2) * (LIFTS.length - 1));
  const ay = c.y - CUPID.w * 1.12;
  ctx.drawImage(P.wings[0][li], c.x - (14 + WBOX.w - WBOX.ox) * CK, ay - WBOX.oy * CK, WBOX.w * CK, WBOX.h * CK);
  ctx.drawImage(P.wings[1][li], c.x + (14 - WBOX.ox) * CK, ay - WBOX.oy * CK, WBOX.w * CK, WBOX.h * CK);
  // a warm glow round him: he hangs in the sunlit air; his shadow far below on the gravel
  glowFast(ctx, c.x, c.y - 34 * CK, 62 * CK, '#fff4dc', 0.28);
  ctx.fillStyle = rgba('#3a3020', 0.3);
  ctx.beginPath();
  ctx.ellipse(c.x + 30, 214, 26 - (c.y - CUPID.y) * 0.3, 5, 0, 0, TAU);
  ctx.fill();
  const f = d > 0.2 ? P.cupidDraw : P.cupid;
  drawLitFoot(ctx, f, { tilt: c.tilt, sx: 1, sy: 1, lift: 0 }, c.x, c.y, CUPID.w);
  // the rose garland round his ankle, the wings' root
  ctx.save();
  ctx.translate(c.x, ay + 4);
  ctx.rotate(c.tilt);
  ctx.drawImage(P.garland, -40 * 0.62 * CK, -15 * 0.62 * CK, 80 * 0.62 * CK, 30 * 0.62 * CK);
  ctx.restore();
  // a flash at the bow as it looses
  if (t >= REL && t < REL + 0.25) glowFast(ctx, c.x + 56 * CK, c.y - 30 * CK, 26, '#fff0f4', 0.8 * (1 - (t - REL) / 0.25));
  // the bow in his toes: a gold recurve standing at his front, the string drawn back to his little toe
  const bx = c.x + 36 * CK;
  const by = c.y - 30 * CK;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(c.tilt * 0.5);
  ctx.scale(CK, CK);
  const bend = 14 + d * 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#7a4a10';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(-4, -38);
  ctx.bezierCurveTo(bend + 8, -28, bend + 8, 28, -4, 38);
  ctx.stroke();
  ctx.strokeStyle = '#ffd25a';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff8d0', 0.9);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3, -37);
  ctx.bezierCurveTo(bend + 6, -28, bend + 6, 0, bend * 0.9, 6);
  ctx.stroke();
  // the string: pulled back to a point, or quivering after the release
  const pull = -6 - d * 22 + snap * 10;
  ctx.strokeStyle = rgba('#fff4f0', 0.95);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-4, -38);
  ctx.lineTo(pull, 0);
  ctx.lineTo(-4, 38);
  ctx.stroke();
  ctx.restore();
  // his toes over the grip
  if (d > 0.2) {
    ctx.fillStyle = rgba('#f0b098', 0.9);
    ctx.beginPath();
    ctx.ellipse(bx - 2, by + 6, 5, 3.5, 0, 0, TAU);
    ctx.fill();
  }
}

function arrow(ctx: Ctx, P: Parts, t: number): void {
  const c = cupidAt(t);
  const { d } = drawAt(t);
  const A = arrowAt(t, c, d);
  if (!A || A.al <= 0) return;
  ctx.save();
  ctx.globalAlpha = A.al;
  ctx.translate(A.x, A.y);
  ctx.rotate(A.a);
  if (t >= REL && t < HIT) {
    // its trail: a pink streak and sparkles behind it
    const g = ctx.createLinearGradient(-90, 0, 4, 0);
    g.addColorStop(0, rgba('#ff9ab8', 0));
    g.addColorStop(1, rgba('#fff0f4', 0.95));
    ctx.fillStyle = g;
    ctx.fillRect(-110, -3, 114, 6);
    glowFast(ctx, 84, 0, 14, '#ffe0ea', 0.9);
  }
  ctx.scale(1.35, 1.35);
  ctx.drawImage(P.arrow, 0, -9);
  ctx.restore();
  // fading: it goes in a puff of sparkles
  if (t >= FADE0 && t < FADE1 + 0.3) {
    const k = (t - FADE0) / (FADE1 + 0.3 - FADE0);
    for (let i = 0; i < 8; i++) {
      const u = hash(i + 5);
      const x = A.x + u * 54 + Math.cos(i * 2.1) * k * 16;
      const y = A.y + (u - 0.5) * 6 - k * 22 * (0.5 + hash(i + 9));
      glowFast(ctx, x, y, 5 + 4 * (1 - k), '#ffd0e0', 0.6 * Math.sin(k * Math.PI));
    }
  }
}

/** The pizza struck: a pink glow on it and a ring of hearts thrown off. */
function pizzaGlow(ctx: Ctx, P: Parts, t: number): void {
  const k = t - HIT;
  // the pizza: a jump and a wobble at the thunk
  const j = k >= 0 && k < 0.6 ? Math.exp(-k * 7) * Math.sin(k * 34) : 0;
  ctx.drawImage(P.pizza, PIZZA.x - PZ.w / 2 - j * 2, PIZZA.y - PZ.oy - Math.abs(j) * 5, PZ.w * (1 + j * 0.03), PZ.h * (1 - j * 0.05));
  if (k < 0 || k > 2.6) return;
  const g = Math.exp(-k * 1.6) * sat(k / 0.05);
  // the thunk: a pink ring jumping out across the pizza
  if (k < 0.45) {
    const u = k / 0.45;
    ctx.strokeStyle = rgba('#ffd0e0', 0.8 * (1 - u));
    ctx.lineWidth = 3 * (1 - u) + 1;
    ctx.beginPath();
    ctx.ellipse(PIZZA.x - 20, PIZZA.y, 12 + u * 60, 4 + u * 18, 0, 0, TAU);
    ctx.stroke();
  }
  glowFast(ctx, PIZZA.x, PIZZA.y, PIZZA.w * (0.6 + (1 - g) * 0.3), '#ff7aa0', 0.55 * g + 0.1 * sat(1 - k / 2.6));
  // the ring of hearts: out and up, turning, fading
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + ((i - 4.5) / 9) * 2.6;
    const u = sat(k / 1.4);
    const dist = 20 + (1 - (1 - u) ** 2) * (60 + hash(i) * 30);
    const x = PIZZA.x + Math.cos(a) * dist;
    const y = PIZZA.y - 6 + Math.sin(a) * dist * 0.8 - u * 16;
    const s = (9 + hash(i + 3) * 7) * (u < 0.15 ? u / 0.15 : 1);
    ctx.globalAlpha = 1 - sat((u - 0.65) / 0.35);
    ctx.drawImage(P.heart, x - s, y - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
}

/** Patty smitten: a jolt, a sway with her toes curled, a melt back, and coming round. */
function pattyAt(t: number): { s: { tilt: number; sx: number; sy: number; lift: number }; curl: boolean; blush: number } {
  const idle = Math.sin(t * w(TAU * 0.5)) * 0.015;
  if (t < SWOON || t >= BACK + 0.6) return { s: { tilt: idle, sx: 1, sy: 1, lift: 0 }, curl: false, blush: 0 };
  const k = t - SWOON;
  if (k < 0.35) {
    // the jolt: a little hop, stretched
    const u = k / 0.35;
    return { s: { tilt: idle, sx: 1 - 0.06 * Math.sin(u * Math.PI), sy: 1 + 0.12 * Math.sin(u * Math.PI), lift: Math.sin(u * Math.PI) * 30 }, curl: false, blush: sat(u * 2) };
  }
  if (t < MELT) {
    // swaying, smitten, toes curled
    const v = t - SWOON - 0.35;
    return { s: { tilt: Math.sin(v * 5) * 0.07, sx: 1, sy: 1, lift: Math.abs(Math.sin(v * 5)) * 5 }, curl: true, blush: 1 };
  }
  if (t < BACK) {
    // the melt: she leans back and sinks, swooning
    const u = (t - MELT) / (BACK - MELT);
    const m = Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - sat((u - 0.75) / 0.25));
    const v = t - SWOON - 0.35;
    return { s: { tilt: Math.sin(v * 5) * 0.07 * (1 - m) - 0.1 * m, sx: 1 + 0.16 * m, sy: 1 - 0.26 * m, lift: 0 }, curl: true, blush: 1 };
  }
  // coming round
  const u = (t - BACK) / 0.6;
  return { s: { tilt: idle * u, sx: 1, sy: 1, lift: 0 }, curl: u < 0.5, blush: 1 - u };
}

function patty(ctx: Ctx, P: Parts, t: number): void {
  const { s, curl, blush } = pattyAt(t);
  groundShadow(ctx, PATTY.x + 16, PATTY.y + 1, PATTY.w * 0.72 * (1 - s.lift / 120), 11, 0.7, '#2a200c');
  groundShadow(ctx, PATTY.x + 4, PATTY.y - 1, PATTY.w * 0.48 * (1 - s.lift / 120), 5, 0.55, '#1a1008');
  const f = curl ? P.pattyCurl : P.patty;
  drawLegColumn(ctx, f, P.pattyCol, s, PATTY.x, PATTY.y, PATTY.w, PATTY.y + 40);
  drawLitFoot(ctx, f, s, PATTY.x, PATTY.y, PATTY.w);
  if (blush > 0) glowFast(ctx, PATTY.x, PATTY.y - PATTY.w * 0.45 - s.lift, PATTY.w * 0.75, '#ff5a82', 0.38 * blush);
  // hearts popping off her toes and floating up, while she's smitten
  if (t >= SWOON && t < BACK + 1.3) {
    for (let i = 0; i < 10; i++) {
      const born = SWOON + 0.2 + i * 0.24;
      const k = (t - born) / 1.45;
      if (k < 0 || k > 1) continue;
      const x = PATTY.x + (hash(i + 30) - 0.5) * PATTY.w * 0.8 + Math.sin(k * 6 + i) * 6;
      const y = PATTY.y - PATTY.w * 0.75 - k * 90;
      const pop = k < 0.12 ? Math.sin((k / 0.12) * Math.PI * 0.6) * 1.25 : 1;
      const sz = (9 + hash(i + 31) * 6) * pop;
      ctx.globalAlpha = 1 - sat((k - 0.7) / 0.3);
      ctx.drawImage(P.heart, x - sz, y - sz, sz * 2, sz * 2);
    }
    ctx.globalAlpha = 1;
  }
}

/** Petals drifting down across the garden on the breeze: whole drifts a loop. */
function petals(ctx: Ctx, P: Parts, t: number): void {
  for (let i = 0; i < 6; i++) {
    const u = ((t / LOOP) * (1 + (i % 2)) + hash(i + 80)) % 1;
    const x = ((hash(i + 81) * W + u * 220) % (W + 40)) - 20;
    const y = -10 + u * 320;
    const spin = t * w(TAU * (1 + (i % 3)));
    ctx.save();
    ctx.translate(x + Math.sin(spin) * 6, y);
    ctx.rotate(spin);
    ctx.scale(0.7, 0.7 * Math.cos(spin * 1.3));
    ctx.drawImage(P.petal, -5, -4);
    ctx.restore();
  }
}

/** The fountain's glints. */
function glints(ctx: Ctx, t: number): void {
  for (let i = 0; i < 6; i++) {
    const p = (t * w(TAU) / TAU + i / 6) % 1;
    glowFast(ctx, VP.x + (hash(i) - 0.5) * 44, VP.y - 40 + p * 28, 2.5, '#ffffff', 0.5 * Math.sin(p * Math.PI));
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  glints(ctx, t);
  pizzaGlow(ctx, P, t);
  patty(ctx, P, t);
  cupid(ctx, P, t);
  arrow(ctx, P, t);
  petals(ctx, P, t);
}

export const CHEFSFAV_CARD: CardSceneSpec = {
  id: 'chefsfav',
  frame: 'window',
  motion: 'moving',
  focus: { x: 296, y: 168, r: 128 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4ec', 0.03, { warm: '#ffc890', cool: '#7a8ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.22, '#1a1020', 0.55),
};

registerCardScene(CHEFSFAV_CARD, (k) => {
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
      scene(ctx, partsAt(), t);
    },
  };
});
