// Wildfire's card (Epic: a window, always moving): the matchstick forest (the Epic gate, WI1). A forest of giant matches
// at night, standing on the forest floor like pines, rows of them going back into the haze, red heads up where the
// branches would be; far off a wildfire already glows orange under its smoke. A giant matchbox lies open in the
// foreground. One match flares (a scratch of sparks, a white flash, fwoomp) and the fire leaps from head to head, left
// to right, across the forest; embers rain. Three feet in front (Barefoot Bob, Pedicure Patty, Clumsy Clara) catch an
// ember on the toes as the front passes over them, toes alight, hop about on the spot, then flee off to the right. The
// whole forest blazes, the sticks charring down from their heads; then the smoke rolls in over the treetops, the fire
// dies, and as it clears the forest stands fresh and the feet tiptoe back in.
//
// Far to near: the sky and the far glow, the far rows, the near rows, the floor and the matchbox; live: the fire on
// every head (flare, flame, char), the leaps, the embers, the light on the floor, the feet, the smoke; and all loop, so
// it never sits still between fires (loops never pause): the far wildfire burning on behind the forest (its glow
// flickering, its smoke churning, its sparks rising, the stars over it twinkling) and the old fire's embers smouldering
// in the litter, spitting sparks.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows, fireJet } from '../../art/scene/fx';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud, stars } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('wildfire');
/** The fire's and the smoke's billows: Wildfire's own, not fx's shared ones (counted in its budget and let go with its
 *  caches), small (a live billow needs no more than a texel a unit), the fire in four colours. */
const BILLOWS = { cache: C.map<string, HTMLCanvasElement[]>(), size: 48 };
const SMOKES = { cache: BILLOWS.cache, size: 32 };
const FIRE = ['#fffbe8', '#ffd070', '#ff8a2a', '#c8300e'];

const W = 560;
const H = 300;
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
const INK = '#120c14';

/** The far forest's floor line (the horizon's haze sits on it). */
const HOR = 168;

interface Match {
  /** Its foot (the stick's base, centre) and how tall and thick. */
  x: number;
  y: number;
  h: number;
  w: number;
  /** 0 near … 2 far (the air between). */
  row: number;
  /** When it catches. */
  ign: number;
}
/** The forest, far to near. The fire front crosses it left to right from FRONT0 to FRONT1. */
const FRONT0 = 0.7;
const FRONT1 = 3.1;
const igniteAt = (x: number, row: number) => FRONT0 + (sat(x / W) * (FRONT1 - FRONT0)) + row * 0.12 + (hash(x * 3.1 + row) - 0.5) * 0.12;
const MATCHES: Match[] = (() => {
  const out: Match[] = [];
  const r = rng(41);
  // far row: thin, hazy, close set
  for (let i = 0; i < 13; i++) {
    const x = 8 + i * 45 + (r() - 0.5) * 18;
    out.push({ x, y: 184 + r() * 4, h: 96 + r() * 14, w: 7, row: 2, ign: 0 });
  }
  // middle row
  for (const x of [26, 128, 262, 392, 524]) out.push({ x: x + (r() - 0.5) * 10, y: 206 + r() * 4, h: 146 + r() * 10, w: 13, row: 1, ign: 0 });
  // near row: the four big ones the fire leaps along
  for (const [x, h] of [[56, 178], [212, 186], [358, 180], [506, 184]] as const) out.push({ x, y: 244, h, w: 34, row: 0, ign: 0 });
  for (const m of out) m.ign = m.row === 0 ? FRONT0 + (m.x / W) * (FRONT1 - FRONT0) : igniteAt(m.x, m.row);
  return out;
})();
const NEAR = MATCHES.filter((m) => m.row === 0);

/** The three feet: roster id, where each stands (sole), and the near match whose ember lands on it. */
const FEET = [
  { id: 'baby', x: 150, src: 0 },
  { id: 'patty', x: 284, src: 1 },
  { id: 'bob', x: 428, src: 2 },
] as const;
const FOOT_W = 80;
const SOLE = 288;
/** The ember's fall (s), then the hot-foot dance until they all flee at RUN; they're off by OFF; back in from RET. */
const FALL_S = 0.42;
const RUN = 4.0;
const RET = [5.55, 5.9, 6.25] as const;
/** The smoke rolling over the treetops: building, thick, clearing (the forest is fresh again behind it at RESET). */
const SMOKE = { in0: 5.7, in1: 6.55, out0: 7.15, out1: 7.95 };
const RESET = 6.85;
/** The still: the front halfway, Bob's toes alight mid-hop, the fire leaping to Patty's match. */
const STILL_T = 2.62;

// ——— the still world ———

/** The night sky: deep blue overhead, the far wildfire's orange glow along the horizon under its smoke, stars. */
function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HOR);
  g.addColorStop(0, '#05081c');
  g.addColorStop(0.45, '#0e1840');
  g.addColorStop(0.78, '#3a2a4a');
  g.addColorStop(0.92, '#a8482a');
  g.addColorStop(1, '#e8783a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HOR + 6);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 70 }, 60, '#e8f0ff');
  // the far fire's smoke: banks rising off the horizon, lit orange from below
  for (const [x, wd] of [[80, 220], [300, 260], [500, 200]] as const) {
    cloud(ctx, r, x, HOR - 10, wd, 70, { lit: '#f08a4a', body: '#4a2a3a', shadow: '#1c1428', sunX: x, sunY: HOR + 60, rim: 0.7, kind: 'bank', a: 0.75, depth: 0.6, air: { color: '#3a2a4a', far: 0.5 } });
  }
  glowAt(ctx, 280, HOR + 4, 300, '#ff7a2a', 0.35, 0.25);
}

/** A match: a square pine stick (its lit face and its shaded side, the grain up it) and its red head dipped on top. */
function match(ctx: Ctx, r: R, m: Match, air: number): void {
  const { x, y, h, w: sw } = m;
  const top = y - h;
  const side = sw * 0.32;
  const aired = (c: string) => mix(c, '#3a2c4a', air);
  // contact: the shadow round its foot
  groundShadow(ctx, x + sw * 0.3, y + 1, sw * 1.4, sw * 0.32, 0.6 - air * 0.3, '#0a060c');
  // the shaded side face
  ctx.fillStyle = aired('#6a4a34');
  ctx.fillRect(x + sw / 2 - side, top + sw * 0.4, side, h - sw * 0.4);
  // the lit face: pine, lit from the far fire's glow on the left and the sky above
  const fx0 = x - sw / 2;
  const fw = sw - side;
  const g = ctx.createLinearGradient(fx0, 0, fx0 + fw, 0);
  g.addColorStop(0, aired('#f0cc98'));
  g.addColorStop(0.6, aired('#d8ae78'));
  g.addColorStop(1, aired('#b08858'));
  ctx.fillStyle = g;
  ctx.fillRect(fx0, top + sw * 0.4, fw, h - sw * 0.4);
  if (air < 0.6) {
    texture(ctx, 'wood', (c) => c.rect(fx0, top, sw, h), { x: fx0, y: top, w: sw, h }, { scale: sw * 4, rot: Math.PI / 2, alpha: 0.55 - air * 0.4, map: 'c', offset: [x * 0.13, 0] });
    // the grain's long lines up it
    ctx.strokeStyle = rgba('#7a5434', 0.25 * (1 - air));
    ctx.lineWidth = 0.7;
    for (let i = 0; i < Math.max(2, sw / 4); i++) {
      const gx = fx0 + 1.5 + r() * (fw - 3);
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.bezierCurveTo(gx + (r() - 0.5) * 2, y - h * 0.4, gx + (r() - 0.5) * 2, y - h * 0.7, gx + (r() - 0.5) * 1.5, top + sw);
      ctx.stroke();
    }
  }
  // the light falling off down the stick into the floor's dark, and its foot in the occlusion
  const dk = ctx.createLinearGradient(0, top, 0, y);
  dk.addColorStop(0, rgba('#0a0614', 0));
  dk.addColorStop(0.55, rgba('#0a0614', 0.18));
  dk.addColorStop(1, rgba('#0a0614', 0.55));
  ctx.fillStyle = dk;
  ctx.fillRect(x - sw / 2, top, sw, h);
  // its edges: a thin lit edge on the left, the ink round it
  ctx.fillStyle = rgba('#fff0d0', 0.45 * (1 - air));
  ctx.fillRect(fx0, top + sw * 0.4, Math.max(0.8, sw * 0.06), h * 0.8);
  ctx.strokeStyle = rgba(INK, 0.85 - air * 0.4);
  ctx.lineWidth = CARD_LINE * (sw / 22) * 0.9 + 0.3;
  ctx.strokeRect(x - sw / 2, top + sw * 0.4, sw, h - sw * 0.4);
  head(ctx, r, x, top, sw, air);
}

/** A match's head: the red dip, a fat bulb over the stick's end, its dipped skirt running down the wood, glossy and a
 *  little gritty, lit from the upper left. */
function head(ctx: Ctx, r: R, x: number, top: number, sw: number, air: number): void {
  const hw = sw * 0.78;
  const hh = sw * 1.05;
  const cy = top + hh * 0.35;
  const path = (c: Ctx) => {
    c.moveTo(x - sw * 0.5, cy + hh * 0.9);
    c.bezierCurveTo(x - hw * 1.05, cy + hh * 0.4, x - hw * 1.02, cy - hh * 0.9, x, cy - hh);
    c.bezierCurveTo(x + hw * 1.02, cy - hh * 0.9, x + hw * 1.05, cy + hh * 0.4, x + sw * 0.5, cy + hh * 0.9);
    c.quadraticCurveTo(x, cy + hh * 1.15, x - sw * 0.5, cy + hh * 0.9);
    c.closePath();
  };
  const base = mix('#c8241a', '#4a2a44', air);
  ctx.save();
  ctx.beginPath();
  path(ctx);
  const g = ctx.createRadialGradient(x - hw * 0.4, cy - hh * 0.45, hw * 0.1, x, cy, hw * 1.4);
  g.addColorStop(0, mix('#ff7a5a', '#4a2a44', air));
  g.addColorStop(0.35, base);
  g.addColorStop(1, mix('#4a0608', '#2a1a34', air));
  ctx.fillStyle = g;
  ctx.fill();
  if (air < 0.6) {
    ctx.clip();
    // grit: dark and light specks
    for (let i = 0; i < sw * 3; i++) {
      ctx.fillStyle = r() < 0.5 ? rgba('#2a0404', 0.4) : rgba('#ff9a80', 0.35);
      ctx.fillRect(x - hw + r() * hw * 2, cy - hh + r() * hh * 2, 0.9, 0.9);
    }
    // a gloss on the bulb
    ctx.fillStyle = rgba('#fff4f0', 0.55 * (1 - air));
    ctx.beginPath();
    ctx.ellipse(x - hw * 0.38, cy - hh * 0.5, hw * 0.22, hh * 0.18, -0.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = rgba(INK, 0.9 - air * 0.4);
  ctx.lineWidth = CARD_LINE * (sw / 22) + 0.3;
  ctx.beginPath();
  path(ctx);
  ctx.stroke();
}

/** The far haze and the farthest rows: matches as silhouettes against the glow, smaller and paler going back. */
function farForest(ctx: Ctx, r: R): void {
  for (let i = 0; i < 34; i++) {
    const x = r() * W;
    const hh = 34 + r() * 26;
    const sw = 3 + r() * 1.5;
    ctx.fillStyle = rgba('#3a2238', 0.85);
    ctx.fillRect(x - sw / 2, HOR - hh, sw, hh + 2);
    ctx.fillStyle = rgba('#5a1a24', 0.9);
    ctx.beginPath();
    ctx.ellipse(x, HOR - hh + 1, sw * 0.85, sw * 1.1, 0, 0, TAU);
    ctx.fill();
  }
  // the haze lying on the far floor, lit by the glow
  const g = ctx.createLinearGradient(0, HOR - 40, 0, HOR + 14);
  g.addColorStop(0, rgba('#e8783a', 0));
  g.addColorStop(0.7, rgba('#c86a4a', 0.35));
  g.addColorStop(1, rgba('#6a3a4a', 0.2));
  ctx.fillStyle = g;
  ctx.fillRect(0, HOR - 40, W, 54);
}

/** The forest floor: dark loam and moss under a litter of needles, twigs and spent matches, receding into the haze;
 *  the far glow along it, the dark coming forward. */
function floor(ctx: Ctx, r: R): void {
  const box = { x: 0, y: HOR, w: W, h: H - HOR };
  surface(ctx, r, box, '#2a1e24', { vary: 0.7, warm: '#6a3a2a', cool: '#1a1a34', mottle: 0.5, strokes: 0.5, strokeAng: 0, seed: 23 });
  texture(ctx, 'stone', (c) => c.rect(box.x, box.y, box.w, box.h), box, { scale: 50, alpha: 0.3 });
  bump(ctx, 'stone', (c) => c.rect(box.x, box.y, box.w, box.h), box, { scale: 50, alpha: 0.35 });
  // the far glow lying along the floor, fading forward
  const g = ctx.createLinearGradient(0, HOR, 0, H);
  g.addColorStop(0, rgba('#c8683a', 0.45));
  g.addColorStop(0.35, rgba('#6a3a3a', 0.15));
  g.addColorStop(1, rgba('#0a0610', 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // moss: soft green-black patches with lit tops
  for (let i = 0; i < 26; i++) {
    const y = HOR + 12 + r() ** 0.8 * (H - HOR - 10);
    const s = (y - HOR) / (H - HOR);
    const x = r() * W;
    const rx = 10 + s * 40 * (0.5 + r());
    ctx.fillStyle = rgba('#1c2a1e', 0.55);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.22, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#4a5a34', 0.35);
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.15, y - rx * 0.06, rx * 0.6, rx * 0.1, 0, 0, TAU);
    ctx.fill();
  }
  // needles and twigs in perspective (smaller and denser going back)
  for (let i = 0; i < 520; i++) {
    const y = HOR + 4 + r() ** 0.7 * (H - HOR);
    const s = 0.25 + ((y - HOR) / (H - HOR)) * 1.1;
    const x = r() * W;
    const a = (r() - 0.5) * 2.4;
    const l = (3 + r() * 6) * s;
    ctx.strokeStyle = r() < 0.6 ? rgba('#8a5a3a', 0.55) : rgba('#c8905a', 0.5);
    ctx.lineWidth = 0.6 * s + 0.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.35);
    ctx.stroke();
  }
  // pebbles with a lit top and a shadow
  for (let i = 0; i < 40; i++) {
    const y = HOR + 20 + r() * (H - HOR - 20);
    const s = (y - HOR) / (H - HOR);
    const x = r() * W;
    const rr = 1 + s * 4 * r();
    ctx.fillStyle = rgba('#0a060a', 0.5);
    ctx.beginPath();
    ctx.ellipse(x + rr * 0.4, y + rr * 0.3, rr * 1.1, rr * 0.45, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a3a40';
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#d89a7a', 0.45);
    ctx.beginPath();
    ctx.ellipse(x - rr * 0.3, y - rr * 0.25, rr * 0.45, rr * 0.2, 0, 0, TAU);
    ctx.fill();
  }
}

/** A spent match lying on the floor: its stick burnt black at one end, the head a charred curl. */
function spent(ctx: Ctx, r: R, x0: number, y0: number, x1: number, y1: number, sw: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(a);
  groundShadow(ctx, len * 0.5 + 3, sw * 0.6, len * 0.52, sw * 0.5, 0.55, '#05030a');
  const g = ctx.createLinearGradient(0, -sw / 2, 0, sw / 2);
  g.addColorStop(0, '#e0b880');
  g.addColorStop(0.55, '#b88a58');
  g.addColorStop(1, '#6a4a30');
  ctx.fillStyle = g;
  ctx.fillRect(0, -sw / 2, len, sw);
  texture(ctx, 'wood', (c) => c.rect(0, -sw / 2, len, sw), { x: 0, y: -sw / 2, w: len, h: sw }, { scale: sw * 5, alpha: 0.5, map: 'c' });
  // burnt from the head back: black, then a brown scorch
  const cg = ctx.createLinearGradient(len, 0, len * 0.55, 0);
  cg.addColorStop(0, '#0a0606');
  cg.addColorStop(0.55, '#1a100c');
  cg.addColorStop(0.8, rgba('#4a2a18', 0.7));
  cg.addColorStop(1, rgba('#4a2a18', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(len * 0.5, -sw / 2, len * 0.5, sw);
  // the charred, cracked stick's grey ash bloom and a curl at the end
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rgba('#8a8088', 0.35 + r() * 0.3);
    ctx.fillRect(len * (0.7 + r() * 0.28), -sw / 2 + r() * sw, 1.4, 0.8);
  }
  ctx.fillStyle = '#140a0a';
  ctx.beginPath();
  ctx.ellipse(len + sw * 0.3, 0, sw * 0.95, sw * 0.75, 0.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#6a6068', 0.6);
  ctx.beginPath();
  ctx.ellipse(len + sw * 0.1, -sw * 0.3, sw * 0.5, sw * 0.2, 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.strokeRect(0, -sw / 2, len, sw);
  ctx.restore();
}

/** The giant matchbox lying open in the foreground, lower left: its cover (a printed label: a flame on red, the brand),
 *  its brown striker down the side, the drawer pulled out and full of red heads. */
function matchbox(ctx: Ctx, r: R): void {
  const x0 = -64;
  const y0 = 246;
  const bw = 132;
  const bh = 40;
  const dep = 26;
  groundShadow(ctx, x0 + bw * 0.55, y0 + bh + dep * 0.25, bw * 0.75, 12, 0.7, '#05030a');
  // the drawer, slid out towards us and to the right: its tray, the heads in rows, its front
  const dx = x0 + 60;
  const dy = y0 + 6;
  solid(ctx, (c) => c.rect(dx, dy, bw - 10, bh - 8), { x: dx, y: dy, w: bw - 10, h: bh - 8 }, 'wood', '#d8b080', { line: CARD_LINE, ink: INK });
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx + 3, dy + 3, bw - 16, bh - 16);
  ctx.clip();
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(dx, dy, bw, bh);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 14; i++) {
      const hx = dx + 50 + i * 6.2 + (row % 2) * 3;
      const hy = dy + 7 + row * 6;
      ctx.fillStyle = '#8a1a14';
      ctx.beginPath();
      ctx.ellipse(hx, hy, 3.4, 2.6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ff8a6a', 0.6);
      ctx.beginPath();
      ctx.ellipse(hx - 1, hy - 1, 1.2, 0.8, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // the sleeve (the cover): top face, front, its striker side
  const front = (c: Ctx) => c.rect(x0, y0, 90, bh);
  solid(ctx, front, { x: x0, y: y0, w: 90, h: bh }, 'canvas', '#c8281e', { line: CARD_LINE, ink: INK });
  texture(ctx, 'paper', (c) => c.rect(x0, y0, 90, bh), { x: x0, y: y0, w: 90, h: bh }, { scale: 60, alpha: 0.4 });
  // the label: a cream oval with a flame
  ctx.fillStyle = '#f0e0b0';
  ctx.beginPath();
  ctx.ellipse(x0 + 52, y0 + bh / 2, 26, 14, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1a1a3a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ff9a1a';
  ctx.beginPath();
  ctx.moveTo(x0 + 52, y0 + bh / 2 - 11);
  ctx.bezierCurveTo(x0 + 60, y0 + bh / 2 - 2, x0 + 60, y0 + bh / 2 + 9, x0 + 52, y0 + bh / 2 + 9);
  ctx.bezierCurveTo(x0 + 44, y0 + bh / 2 + 9, x0 + 44, y0 + bh / 2, x0 + 52, y0 + bh / 2 - 11);
  ctx.fill();
  ctx.fillStyle = '#ffe07a';
  ctx.beginPath();
  ctx.ellipse(x0 + 52, y0 + bh / 2 + 4, 3, 5, 0, 0, TAU);
  ctx.fill();
  // the striker along its top edge: brown grit
  ctx.fillStyle = '#5a3020';
  ctx.fillRect(x0, y0, 90, 6);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = r() < 0.5 ? rgba('#2a140a', 0.7) : rgba('#a8704a', 0.6);
    ctx.fillRect(x0 + r() * 90, y0 + r() * 6, 1, 1);
  }
  // a light along its top edge from the far glow, shade under
  ctx.fillStyle = rgba('#ffb080', 0.35);
  ctx.fillRect(x0, y0, 90, 1.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.strokeRect(x0, y0, 90, bh);
}

/** Everything still: the sky, the forest's rows far to near, the floor and what lies on it. */
function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  farForest(ctx, r);
  // the floor before the matches stand on it
  floor(ctx, r);
  for (const m of MATCHES.filter((q) => q.row === 2)) match(ctx, r, m, 0.62);
  // the haze between the rows
  const hz = ctx.createLinearGradient(0, 60, 0, 200);
  hz.addColorStop(0, rgba('#3a2a4a', 0));
  hz.addColorStop(1, rgba('#7a4a4a', 0.22));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 60, W, 140);
  for (const m of MATCHES.filter((q) => q.row === 1)) match(ctx, r, m, 0.3);
  // spent matches lying about, from an old fire
  spent(ctx, r, 470, 272, 548, 252, 9);
  spent(ctx, r, 300, 250, 250, 256, 6);
  spent(ctx, r, 160, 214, 116, 220, 5);
  spent(ctx, r, 330, 292, 400, 300, 10);
  spent(ctx, r, 230, 236, 196, 246, 7);
  spent(ctx, r, 540, 226, 506, 238, 6);
  // ash drifts and the old fire's embers in the litter
  for (let i = 0; i < 18; i++) {
    const x = r() * W;
    const y = 232 + r() * 64;
    const rx = 8 + r() * 26;
    ctx.fillStyle = rgba('#8a8494', 0.22);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#c8c0cc', 0.18);
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.2, y - rx * 0.05, rx * 0.5, rx * 0.08, 0, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = 226 + r() * 70;
    glowAt(ctx, x, y, 5 + r() * 5, '#ff6a1a', 0.35);
    ctx.fillStyle = '#ffb04a';
    ctx.fillRect(x - 0.8, y - 0.6, 1.6, 1.2);
  }
  for (const m of NEAR) match(ctx, r, m, 0);
  matchbox(ctx, r);
}

// ——— the live parts ———

/** A match's state at t: its flare (0…1, the first moment), its flame's strength, how far its head is burnt (0 red …
 *  1 black), how far down its stick has charred (units). Fresh again from RESET. */
function burnAt(m: Match, t: number): { flare: number; flame: number; black: number; char: number; lit: boolean } {
  if (t < m.ign || t > RESET) return { flare: 0, flame: 0, black: 0, char: 0, lit: false };
  const k = t - m.ign;
  const flare = k < 0.35 ? Math.sin((k / 0.35) * Math.PI) : 0;
  const flame = sstep(0.05, 0.3, k) * (1 - sstep(SMOKE.in0 + 0.1, RESET - 0.05, t));
  return { flare, flame, black: sstep(0.15, 1.2, k), char: (m.h * 0.28) * sstep(0.4, 5, k), lit: true };
}

/** Flames for the middle and far rows: a few soft flame shapes painted once, flickered live by stretching. */
interface Parts {
  feet: { stand: LitFoot; hot: LitFoot; col: HTMLCanvasElement }[];
  flames: HTMLCanvasElement[];
}

const NIGHT: FootLight = {
  key: { from: [-0.6, -0.9], lit: '#fff0dc', shade: '#3a2a48' },
  wash: '#d8c8d0',
  bounce: { col: '#ff8a3a', a: 0.42 },
  rims: [{ from: [-0.7, -0.7], col: '#ffc070', a: 1, w: 4.5 }, { from: [0.8, -0.5], col: '#ff9a4a', a: 0.8, w: 3 }],
};

/** A soft flame (64 × 128): white heart, gold, orange, a red tip, its edge lobed. */
function flameSprite(seed: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(64, 128);
  const r = rng(seed);
  x.globalCompositeOperation = 'lighter';
  for (const [k, col, a] of [[1, '#d8401a', 0.55], [0.78, '#ff8a2a', 0.6], [0.55, '#ffc84a', 0.7], [0.3, '#fff4c0', 0.85]] as const) {
    x.fillStyle = rgba(col, a);
    x.beginPath();
    const bx = 32;
    const by = 122;
    const hh = 116 * k + (r() - 0.5) * 6;
    const ww = 26 * k;
    const lean = (r() - 0.5) * 10 * k;
    x.moveTo(bx - ww, by - ww * 0.6);
    x.bezierCurveTo(bx - ww * 1.1, by - hh * 0.45, bx - ww * 0.2 + lean * 0.5, by - hh * 0.7, bx + lean, by - hh);
    x.bezierCurveTo(bx + ww * 0.35 + lean * 0.5, by - hh * 0.65, bx + ww * 1.1, by - hh * 0.4, bx + ww, by - ww * 0.6);
    x.quadraticCurveTo(bx, by + ww * 0.2, bx - ww, by - ww * 0.6);
    x.fill();
  }
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Parts['feet'] = [];
  for (const f of FEET) {
    const stand = legTop(yield* litFootSteps(f.id, STANCES.rest.pose, FOOT_W, { leg: 120, light: NIGHT }));
    yield;
    const hot = legTop(yield* litFootSteps(f.id, STANCES.flinch.pose, FOOT_W, { leg: 120, light: NIGHT }));
    yield;
    feet.push({ stand, hot, col: legColumn(stand, { col: '#080614', a: 0.8 }) });
  }
  const flames = [flameSprite(3), flameSprite(7), flameSprite(11)];
  yield;
  // the billows the fire and the smoke draw live, painted here a set a slice rather than on the first frame that needs
  // them: the fire's colours (the jets' and the leaps') and the smoke's three (the wisps' and the bank's; the jets draw
  // none)
  for (const col of FIRE) {
    billows(col, false, BILLOWS);
    yield;
  }
  for (const col of ['#3a3040', '#a8583a', '#8a8098']) {
    billows(col, true, SMOKES);
    yield;
  }
  return (partsC.v = { feet, flames });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** Where the fire front's leap is: from near match i's head to the next one's, over the last moments before it catches. */
function leaps(ctx: Ctx, t: number): void {
  for (let i = 0; i + 1 < NEAR.length; i++) {
    const a = NEAR[i];
    const b = NEAR[i + 1];
    const k = (t - (b.ign - 0.32)) / 0.32;
    if (k < 0 || k > 1.08) continue;
    const ax = a.x;
    const ay = a.y - a.h - 14;
    const bx = b.x;
    const by = b.y - b.h;
    const cx = (ax + bx) / 2;
    const cy = Math.min(ay, by) - 46;
    // a tongue of fire arcing over: billows along the arc up to its head
    const set = billows(FIRE[2], false, BILLOWS);
    const hot = billows(FIRE[1], false, BILLOWS);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = 14;
    for (let j = 0; j < n; j++) {
      const u = (j / (n - 1)) * Math.min(1, k);
      const tail = Math.min(1, k) - u;
      if (tail > 0.55) continue;
      const px = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * cx + u * u * bx;
      const py = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * cy + u * u * by;
      const rr = 9 + (1 - tail / 0.55) * 9;
      const al = (1 - tail / 0.55) * (k > 1 ? 1 - (k - 1) / 0.08 : 1);
      ctx.globalAlpha = 0.6 * al;
      ctx.drawImage(set[j % 4], px - rr, py - rr, rr * 2, rr * 2);
      ctx.globalAlpha = 0.5 * al;
      ctx.drawImage(hot[(j + 1) % 4], px - rr * 0.5, py - rr * 0.5, rr, rr);
    }
    ctx.restore();
  }
}

/** The fire on one match: its head charring black (embers in its cracks), its stick charring down, the flare when it
 *  catches, and its flame. */
function fire(ctx: Ctx, P: Parts, m: Match, t: number, i: number): void {
  const b = burnAt(m, t);
  if (!b.lit) return;
  const top = m.y - m.h;
  const sw = m.w;
  const hw = sw * 0.78;
  const hh = sw * 1.05;
  const cy = top + hh * 0.35;
  const air = m.row === 0 ? 0 : m.row === 1 ? 0.3 : 0.62;
  // the stick charring down from the head: black, a glowing seam at its edge, brown scorch below
  if (b.char > 0.5) {
    const y0 = top + sw * 0.4;
    const y1 = y0 + b.char;
    const g = ctx.createLinearGradient(0, y0, 0, y1 + sw * 0.8);
    g.addColorStop(0, '#0c0808');
    g.addColorStop(Math.max(0.01, b.char / (b.char + sw * 0.8)) * 0.92, '#1a0e0a');
    g.addColorStop(Math.max(0.02, b.char / (b.char + sw * 0.8)), mix('#ff6a1a', '#3a2a3a', air));
    g.addColorStop(1, rgba('#5a2a14', 0));
    ctx.fillStyle = g;
    ctx.fillRect(m.x - sw / 2, y0, sw, b.char + sw * 0.8);
  }
  // the head going black (glowing cracks), a little shrunk and curled
  if (b.black > 0) {
    ctx.save();
    ctx.globalAlpha = b.black;
    ctx.fillStyle = '#140a0a';
    ctx.beginPath();
    ctx.ellipse(m.x, cy - hh * 0.05, hw * 0.98, hh * 1.0, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = b.black * (0.6 + 0.4 * Math.sin(t * w(9) + i));
    ctx.strokeStyle = '#ff7a2a';
    ctx.lineWidth = Math.max(0.8, sw * 0.08);
    ctx.beginPath();
    ctx.moveTo(m.x - hw * 0.5, cy - hh * 0.3);
    ctx.lineTo(m.x - hw * 0.1, cy);
    ctx.lineTo(m.x + hw * 0.4, cy - hh * 0.2);
    ctx.moveTo(m.x - hw * 0.1, cy);
    ctx.lineTo(m.x, cy + hh * 0.5);
    ctx.stroke();
    ctx.restore();
  }
  // its light: on the air round the head, and (near and middle rows) on the floor round its foot
  const fl = b.flame * (0.85 + 0.15 * Math.sin(t * w(11) + i * 1.7));
  const lightK = (m.row === 0 ? 1 : m.row === 1 ? 0.6 : 0.35) * fl;
  glowFast(ctx, m.x, cy - sw, sw * 6, '#ff7a2a', 0.4 * lightK + b.flare * 0.3);
  // the flare: a white flash and a scratch of sparks
  if (b.flare > 0) {
    glowFast(ctx, m.x, cy, sw * 2, '#fffbe8', 0.8 * b.flare);
    ctx.save();
    ctx.strokeStyle = rgba('#fff2b0', 0.9 * b.flare);
    ctx.lineWidth = Math.max(0.8, sw * 0.07);
    ctx.lineCap = 'round';
    for (let j = 0; j < 10; j++) {
      const a = hash(i * 13 + j) * TAU;
      const l = sw * (1.1 + hash(i * 7 + j) * 1.7) * (0.6 + b.flare);
      ctx.beginPath();
      ctx.moveTo(m.x + Math.cos(a) * sw * 0.8, cy + Math.sin(a) * sw * 0.8);
      ctx.lineTo(m.x + Math.cos(a) * l, cy + Math.sin(a) * l);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (b.flame <= 0.01) return;
  // the flame
  if (m.row === 0) {
    glowFast(ctx, m.x, cy - sw * 1.6, sw * 2.6, '#ffd070', 0.5 * b.flame);
    fireJet(ctx, m.x, cy - hh * 0.1, -Math.PI / 2 + Math.sin(t * w(2) + i) * 0.1, sw * 5.2 * (0.88 + 0.12 * Math.sin(t * w(7) + i)), sw * 2.3, sw * 0.7, ((t / LOOP) * 4 + i * 0.27) % 1, { n: 9, cols: FIRE, a: b.flame * 1.15, rise: 6, seed: 5 + i, billows: BILLOWS });
  } else {
    const spr = P.flames[i % 3];
    const fh = sw * (m.row === 1 ? 5.6 : 5) * (0.85 + 0.15 * Math.sin(t * w(8) + i * 2.3)) * b.flame;
    const fw = sw * 2.6 * (0.9 + 0.1 * Math.sin(t * w(10) + i));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - air * 0.4) * b.flame;
    ctx.drawImage(spr, m.x - fw / 2, cy + hh * 0.3 - fh, fw, fh);
    ctx.restore();
  }
}

/** The floor's light from the burning near matches: warm pools breathing round their feet, the forest's glow over all. */
function floorLight(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  let lit = 0;
  for (const [i, m] of NEAR.entries()) {
    const b = burnAt(m, t);
    if (!b.lit) continue;
    const f = b.flame * (0.8 + 0.2 * Math.sin(t * w(9) + i * 2));
    lit += f;
    glowFast(ctx, m.x, m.y + 22, 150, '#ff6a20', 0.3 * f + b.flare * 0.3);
  }
  // the whole forest's glow as it goes up
  if (lit > 0) glowFast(ctx, 280, 120, 360, '#ff5a1a', 0.06 * lit);
  ctx.restore();
}

/** Sparks dropping off the near heads to the floor, each a little flash where it lands. */
function sparkRain(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const m = NEAR[i % NEAR.length];
    const b = burnAt(m, t);
    if (!b.lit || b.flame < 0.1) continue;
    const ph = ((t / LOOP) * 7 + hash(i + 50)) % 1;
    const gx = m.x + (hash(i + 60) - 0.5) * 120;
    const gy = 250 + hash(i + 70) * 40;
    const x = lerp(m.x, gx, ph);
    const y = lerp(m.y - m.h, gy, ph * ph);
    if (ph < 0.92) {
      // (a hot fleck with a softer halo round it: two rects, no glow image a spark)
      ctx.fillStyle = rgba('#ff8a2a', 0.35 * b.flame);
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = rgba('#ffd27a', 0.9 * b.flame);
      ctx.fillRect(x - 1, y - 1, 2, 2);
    } else glowFast(ctx, gx, gy, 10, '#ffb04a', ((1 - ph) / 0.08) * 0.7 * b.flame);
  }
  ctx.restore();
}

/** Embers raining off the burning heads and rising in the heat. */
function embers(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 28; i++) {
    const m = MATCHES[i % MATCHES.length];
    const b = burnAt(m, t);
    if (!b.lit || b.flame < 0.05) continue;
    const ph = ((t / LOOP) * (5 + (i % 3)) + hash(i)) % 1;
    const sw = m.w;
    const x = m.x + (hash(i + 3) - 0.5) * sw * 3 + Math.sin(ph * 9 + i) * 8 + ph * 30;
    const y = m.y - m.h - ph * (60 + hash(i + 5) * 60);
    const a = (1 - ph) * b.flame * (0.7 + 0.3 * Math.sin(t * w(20) + i));
    if (i % 2) glowFast(ctx, x, y, 3.5, '#ff9a2a', 0.5 * a);
    else {
      ctx.fillStyle = rgba('#ff9a2a', 0.3 * a);
      ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
    }
    ctx.fillStyle = rgba('#fff2b0', 0.9 * a);
    ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
  }
  ctx.restore();
}

interface FootNow {
  x: number;
  lift: number;
  tilt: number;
  sx: number;
  sy: number;
  hot: boolean;
  burn: number;
  vis: boolean;
}

/** Foot i at t: standing, the ember landing, the hot-foot dance, the flight to the right, gone, back in. */
function footAt(i: number, t: number): FootNow {
  const f = FEET[i];
  const catchT = NEAR[f.src].ign + 0.25 + FALL_S;
  const still: FootNow = { x: f.x, lift: 0, tilt: 0, sx: 1, sy: 1, hot: false, burn: 0, vis: true };
  // back in from the right: hopping in, quieter, tiptoeing to their places
  const ret = RET[i];
  if (t >= ret) {
    const k = sat((t - ret) / (7.9 - ret));
    const from = 640;
    const x = lerp(from, f.x, 1 - (1 - k) ** 1.6);
    const hops = 3 + (2 - i);
    const hk = (k * hops) % 1;
    const lift = k < 1 ? Math.sin(hk * Math.PI) * 26 * (1 - k * 0.6) : 0;
    return { x, lift, tilt: -0.08 * Math.sin(hk * Math.PI) * (1 - k), sx: 1, sy: 1, hot: false, burn: 0, vis: true };
  }
  if (t < catchT - 0.12) return still;
  // the dance: hop after hop, foot to foot, tilting, toes alight
  const burn = sstep(catchT, catchT + 0.12, t);
  if (t < RUN) {
    const k = t - catchT;
    const jolt = k < 0 ? 0 : k < 0.3 ? Math.sin((k / 0.3) * Math.PI) * 62 : 0;
    const dance = k > 0.3 ? Math.abs(Math.sin((k - 0.3) * w(7.5))) * 26 : 0;
    const side = k > 0.3 ? Math.sin((k - 0.3) * w(3.75)) : 0;
    const anticip = k > -0.12 && k < 0 ? -k / 0.12 : 0;
    return { x: f.x + side * 8, lift: jolt + dance, tilt: side * 0.14 + (k > 0 && k < 0.3 ? -0.12 : 0), sx: 1 + anticip * 0.06, sy: 1 - anticip * 0.08 + (jolt > 0 ? 0.06 : 0), hot: k > 0, burn, vis: true };
  }
  // the flight: bounding off to the right together
  const k = t - RUN - (2 - i) * 0.38;
  const x = f.x + Math.max(0, k) * 300 + Math.max(0, k) ** 2 * 200;
  const lift = Math.abs(Math.sin(Math.max(0, k) * w(9.5))) * 40;
  return { x, lift, tilt: 0.16, sx: 0.98, sy: 1.04, hot: true, burn, vis: x < 640 };
}

/** The ember dropping from a near head onto a foot's toes. */
function emberDrop(ctx: Ctx, t: number): void {
  for (const f of FEET) {
    const m = NEAR[f.src];
    const t0 = m.ign + 0.25;
    const k = (t - t0) / FALL_S;
    if (k < 0 || k > 1) continue;
    const x = lerp(m.x + 8, f.x - FOOT_W * 0.12, k);
    const y = lerp(m.y - m.h, SOLE - FOOT_W * 0.42, k * k);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // its streak
    ctx.strokeStyle = rgba('#ffb04a', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(lerp(m.x + 8, f.x - FOOT_W * 0.12, k - 0.12), lerp(m.y - m.h, SOLE - FOOT_W * 0.42, Math.max(0, k - 0.12) ** 2));
    ctx.stroke();
    glowFast(ctx, x, y, 9, '#ff8a2a', 0.8);
    ctx.fillStyle = '#fff4c0';
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** The three feet: their shadows, legs and feet, and the flames on their toes. */
function feet(ctx: Ctx, P: Parts, t: number): void {
  for (let i = 0; i < FEET.length; i++) {
    const s = footAt(i, t);
    if (!s.vis) continue;
    const pf = P.feet[i];
    const lf = s.hot ? pf.hot : pf.stand;
    const st = { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: (s.lift * 220) / FOOT_W };
    groundShadow(ctx, s.x + 6, SOLE + 1, FOOT_W * 0.48 * (1 - s.lift / 160), 7, 0.75 * (1 - s.lift / 140), '#05030a');
    drawLegColumn(ctx, lf, pf.col, st, s.x, SOLE, FOOT_W, 210);
    drawLitFoot(ctx, lf, st, s.x, SOLE, FOOT_W);
    // the forest's firelight on the foot and the shin, stronger on the side towards the burning heads
    const glow = sat((t - FRONT0) / 1.2) * (1 - sstep(SMOKE.in0, RESET, t));
    if (glow > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, s.x - FOOT_W * 0.3, SOLE - s.lift - FOOT_W * 0.6, FOOT_W * 0.7, '#ff7a2a', 0.22 * glow);
      glowFast(ctx, s.x - FOOT_W * 0.25, SOLE - s.lift - FOOT_W * 1.6, FOOT_W * 0.55, '#ff8a3a', 0.16 * glow);
      ctx.restore();
    }
    // the fire's light on the foot's upper side as the forest burns
    if (s.burn > 0) {
      // toes alight: little flames dancing on each toe, smoke streaming off
      const y = SOLE - s.lift - FOOT_W * 0.12;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 4; j++) {
        const u = (j - 1.5) / 1.5;
        const tx = s.x + u * FOOT_W * 0.34 + Math.sin(s.tilt) * 12;
        const fh = (40 + hash(i * 5 + j) * 22) * (0.75 + 0.25 * Math.sin(t * w(12) + j * 1.9 + i)) * s.burn;
        const fw = fh * (0.55 + 0.08 * Math.sin(t * w(9) + j));
        ctx.drawImage(P.flames[(i + j) % 3], tx - fw / 2, y - fh + 10 + Math.abs(u) * 6, fw, fh);
      }
      // their light on the floor under them
      glowFast(ctx, s.x, SOLE + 4, FOOT_W * 0.9, '#ff6a20', 0.3 * s.burn * (1 - s.lift / 120));
      glowFast(ctx, s.x, y - 4, FOOT_W * 0.55, '#ff7a2a', 0.35 * s.burn);
      glowFast(ctx, s.x, y + 2, FOOT_W * 0.42, '#ffb04a', 0.5 * s.burn);
      ctx.restore();
    }
  }
}

/** Smoke: wisps off the burning heads all along, and the bank that rolls over the treetops at the end. */
function smoke(ctx: Ctx, t: number): void {
  const env = sstep(SMOKE.in0, SMOKE.in1, t) * (1 - sstep(SMOKE.out0, SMOKE.out1, t));
  const set = billows('#3a3040', true, SMOKES);
  const lit = billows('#a8583a', true, SMOKES);
  ctx.save();
  // the bank: big billows rolling in from the left over the top of the forest, lit from below by the dying fire
  if (env > 0.01) {
    // (under the billows a wash, so no head shows through at the turn)
    const g = ctx.createLinearGradient(0, 0, 0, 170);
    g.addColorStop(0, rgba('#16121c', 0.7 * env));
    g.addColorStop(0.7, rgba('#241c28', 0.45 * env));
    g.addColorStop(1, rgba('#241c28', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 170);
    const roll = sstep(SMOKE.in0, SMOKE.out1, t);
    const top = billows('#8a8098', true, SMOKES);
    for (let j = 0; j < 18; j++) {
      const x = -60 + (j % 6) * 114 + hash(j) * 50 + roll * 90;
      const y = 14 + Math.floor(j / 6) * 46 + hash(j + 9) * 20 - roll * 14;
      const rr = 58 + hash(j + 4) * 40;
      ctx.globalAlpha = Math.min(1, env * 1.25);
      ctx.drawImage(set[j % 4], x - rr, y - rr, rr * 2, rr * 2);
      // a cool lit top (the moon over the smoke) and the fire's last light on the underside
      ctx.globalAlpha = env * 0.5;
      ctx.drawImage(top[(j + 1) % 4], x - rr * 0.75, y - rr * 0.95, rr * 1.2, rr * 1.0);
      ctx.globalAlpha = env * 0.6 * (1 - sstep(RESET - 0.4, SMOKE.out1, t));
      ctx.drawImage(lit[(j + 2) % 4], x - rr * 0.6, y - rr * 0.05, rr * 1.3, rr * 1.0);
    }
  }
  // the wisps off the burning heads
  for (const [i, m] of MATCHES.entries()) {
    if (m.row === 2) continue;
    const b = burnAt(m, t);
    if (!b.lit) continue;
    for (let j = 0; j < 2; j++) {
      const ph = ((t / LOOP) * 6 + j * 0.5 + hash(i)) % 1;
      const rr = m.w * (1 + ph * 2.5);
      ctx.globalAlpha = 0.35 * (1 - ph) * sstep(0.2, 0.8, t - m.ign);
      ctx.drawImage(set[(i + j) % 4], m.x + ph * 40 - rr, m.y - m.h - m.w * 2.5 - ph * 70 - rr, rr * 2, rr * 2);
    }
  }
  ctx.restore();
}

/** The far wildfire, burning all loop (it was already burning before this forest caught, and it still is when the
 *  forest stands fresh again): its glow under its smoke flickering along the horizon, its smoke banks churning up off
 *  it, lit orange from below, and sparks rising off it into the night. All behind the forest: the matches the world
 *  painted are kept out of it (`behindMatches`), and the live fire, smoke and feet are drawn over it. */
function farFire(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  ctx.save();
  behindMatches(ctx);
  // the glow along the horizon, flickering: a few hot spots breathing out of step
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 120 + Math.sin(TAU * (p * 2 + i * 0.3)) * 14;
    const f = 0.55 + 0.25 * Math.sin(TAU * (p * (5 + i) + hash(i + 40))) + 0.2 * Math.sin(TAU * (p * (11 + 2 * i) + hash(i + 41)));
    glowFast(ctx, x, HOR - 6, 70 + 18 * f, '#ff7a2a', 0.25 * f);
  }
  // the smoke churning up off the banks, slow, lit orange underneath
  ctx.globalCompositeOperation = 'source-over';
  const lit = billows('#a8583a', true, SMOKES);
  const set = billows('#3a3040', true, SMOKES);
  for (let i = 0; i < 9; i++) {
    const f = (p * (1 + (i % 2)) + hash(i + 20)) % 1;
    const x = [80, 300, 500][i % 3] + (hash(i + 21) - 0.5) * 160 + f * 22;
    const y = HOR - 22 - f * 46;
    const rr = 16 + f * 22;
    const a = Math.sin(Math.PI * f);
    ctx.globalAlpha = 0.2 * a;
    ctx.drawImage(set[i % 4], x - rr, y - rr, rr * 2, rr * 2);
    ctx.globalAlpha = 0.28 * a * (1 - f * 0.6);
    ctx.drawImage(lit[(i + 1) % 4], x - rr * 0.8, y - rr * 0.5, rr * 1.6, rr * 1.4);
  }
  ctx.globalAlpha = 1;
  // sparks off it, rising into the night and drifting with the wind, flickering out
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const f = (p * (4 + (i % 3)) + hash(i + 60)) % 1;
    const x = hash(i + 61) * W + f * 34 + Math.sin(TAU * (f * 1.5 + hash(i + 62))) * 6;
    const y = HOR - 34 - f * (60 + hash(i + 63) * 50);
    const a = smoothIn(f) * (1 - f) * (0.65 + 0.35 * Math.sin(TAU * (p * (17 + (i % 5)) + hash(i + 64))));
    if (a <= 0.01) continue;
    ctx.fillStyle = rgba('#ff8a2a', 0.45 * a);
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = rgba('#ffe2a0', a);
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  // a few stars over the smoke twinkling in the heat's shimmer
  for (let i = 0; i < 12; i++) {
    const x = 12 + hash(i + 80) * (W - 24);
    const y = 6 + hash(i + 81) * 70;
    const tw = Math.sin(TAU * (p * (3 + (i % 4)) + hash(i + 82))) ** 2;
    if (tw < 0.05) continue;
    glowFast(ctx, x, y, 3 + 3 * tw, '#c8d8ff', 0.35 * tw);
    ctx.fillStyle = rgba('#f0f4ff', 0.85 * tw);
    ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
  }
  ctx.restore();
}
const smoothIn = (f: number) => sstep(0, 0.12, f);

/** The old fire's embers still smouldering in the litter (where it went through before), all loop: each breathes hot and
 *  dim in its own time, now and then spitting a spark that hops up and falls back. In front of the forest's feet, under
 *  the three feet (drawn after), clear of the matchbox. */
const SMOULDER = Array.from({ length: 16 }, (_, i) => ({
  x: 128 + hash(i + 100) * 420,
  y: 250 + hash(i + 101) * 42,
  c: 5 + (i % 4),
  ph: hash(i + 102),
  hop: hash(i + 103),
}));
function smoulder(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, e] of SMOULDER.entries()) {
    const b = 0.5 + 0.5 * Math.sin(TAU * (p * e.c + e.ph));
    glowFast(ctx, e.x, e.y, 7 + 5 * b, '#ff5a1a', 0.18 + 0.3 * b);
    ctx.fillStyle = rgba('#ffc060', 0.35 + 0.6 * b);
    ctx.fillRect(e.x - 1, e.y - 0.7, 2, 1.4);
    // a spark spat out of it: a little hop up and over, four times a loop, out of step with the others
    const f = (p * 4 + e.hop) % 1;
    if (f < 0.4) {
      const k = f / 0.4;
      const sx = e.x + (i % 2 ? 1 : -1) * k * 10;
      const sy = e.y - Math.sin(Math.PI * k) * (12 + 10 * e.ph);
      ctx.fillStyle = rgba('#ff9a3a', 0.4 * Math.sin(Math.PI * k));
      ctx.fillRect(sx - 1.8, sy - 1.8, 3.6, 3.6);
      ctx.fillStyle = rgba('#ffe8b0', Math.sin(Math.PI * k));
      ctx.fillRect(sx - 0.9, sy - 0.9, 1.8, 1.8);
    }
  }
  ctx.restore();
}

/** Clip to the sky behind the forest: every match the world painted (its stick and its head) cut out of it, one by one
 *  (each clip cuts the next match out of what's left, so where two overlap neither shows through). */
function behindMatches(ctx: Ctx): void {
  for (const m of MATCHES) {
    const hw = Math.max(m.w / 2, m.w * 0.84) + 1;
    const top = m.y - m.h - m.w * 1.05 * 0.65 - 1;
    const c = new Path2D();
    c.rect(0, 0, W, H);
    c.rect(m.x - hw, top, hw * 2, m.y - top + 2);
    ctx.clip(c, 'evenodd');
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  floorLight(ctx, t);
  for (const [i, m] of MATCHES.entries()) if (m.row > 0) fire(ctx, P, m, t, i);
  for (const [i, m] of MATCHES.entries()) if (m.row === 0) fire(ctx, P, m, t, i);
  leaps(ctx, t);
  embers(ctx, t);
  sparkRain(ctx, t);
  smoke(ctx, t);
  emberDrop(ctx, t);
  feet(ctx, P, t);
}

export const WILDFIRE_CARD: CardSceneSpec = {
  id: 'wildfire',
  frame: 'window',
  motion: 'moving',
  focus: { x: 250, y: 160, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['wood', 'stone', 'paper'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e8', 0.03, { warm: '#ff9a50', cool: '#3a4ac8', a: 0.16 }),
  shade: cardVignette({ frame: 'window' }, 0.45, '#05040e', 0.5),
};

registerCardScene(WILDFIRE_CARD, (k) => {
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
      // (the far fire and the smouldering litter live only: the still is as it was painted)
      farFire(ctx, t);
      smoulder(ctx, t);
      scene(ctx, partsAt(), t);
    },
  };
});

