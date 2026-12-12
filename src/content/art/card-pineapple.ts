// Explosive Pineapple's card (Epic: a window, always moving): the strike (the Epic gate, PA1). A neon bowling alley
// at night, seen from the foul line down our lane: six roster feet stand on the pin deck as the pins, in a tight
// triangle, toes to us. A pineapple with its fuse fizzing comes rolling away from us down the polished lane, smacks
// the head pin down, and the head pin goes off like a pineapple grenade: a gold burst of chunks, leaves and juice that
// flings the whole rack into the air; STRIKE blazes on the neon screen over the pins. The smoke drifts off, the sweep
// comes down and clears the deck, and the pinsetter lowers a fresh rack of feet. Below: the lane's maple boards running
// away in perspective, its arrows and dots, the gutters, the neon's pink and teal lying in the varnish.
//
// Far to near: the hall and the neighbouring lanes, the masking screen, the pin deck, the lane; live: the pineapple,
// the feet, the burst, the chunks, the smoke, the screen's neon, the sweep.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, solid, within } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { blast, billows } from '../../art/scene/fx';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { spec as specular } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('pineapple');

const W = 560;
const H = 300;
const LOOP = 7;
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
const INK = '#1a1020';

/** The lane in one-point perspective: its vanishing point, and its half-width at a row y. */
const VP = { x: 280, y: 36 };
const halfW = (y: number) => 236 * ((y - VP.y) / (H - VP.y));
/** Depth scale at a row (1 at the card's foot). */
const sAt = (y: number) => (y - VP.y) / (H - VP.y);
/** The pin deck's far edge (the pit behind it) and the foul line's row (out of the card at the foot). */
const DECK = 150;

/** The pins: six feet in three rows (the head pin nearest), their soles' places and widths. */
const PINS = [
  { id: 'bob', x: 280, y: 228, w: 104 },
  { id: 'tina', x: 214, y: 196, w: 86 },
  { id: 'clara', x: 346, y: 196, w: 86 },
  { id: 'tony', x: 156, y: 166, w: 72 },
  { id: 'patty', x: 280, y: 166, w: 72 },
  { id: 'harold', x: 404, y: 166, w: 72 },
] as const;

/** The beats (seconds). */
const T = { hit: 2.1, sweep0: 3.2, sweep1: 3.9, lower0: 3.9, lower1: 4.9 } as const;
/** The still: the burst at its height, the rack flung, STRIKE lit. */
const STILL_T = 2.22;

// ——— the pineapple ———

/** A pineapple at (x, y) (its body's centre), size s (1: a body 52 × 70): a golden body of diamond scales, each a
 *  lit bump with a dark point, under a crown of stiff leaves; `fuse`: a fuse out of its crown. */
export function pineapple(ctx: Ctx, r: R, x: number, y: number, s: number, rot = 0, fuse = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  const bw = 26;
  const bh = 35;
  // the crown: leaves fanning up, the back ones darker
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.32 + (r() - 0.5) * 0.12;
      const l = (pass ? 34 : 42) + r() * 10 - Math.abs(i - 3) * 4;
      const wd = 7;
      const leaf = (c: Ctx) => {
        c.beginPath();
        c.moveTo(Math.cos(a + 1.4) * wd * 0.5, -bh + 6 + Math.sin(a + 1.4) * wd * 0.5);
        c.quadraticCurveTo(Math.cos(a) * l * 0.5 + Math.cos(a + 1.4) * wd, -bh + 6 + Math.sin(a) * l * 0.5, Math.cos(a) * l, -bh + 6 + Math.sin(a) * l);
        c.quadraticCurveTo(Math.cos(a) * l * 0.5 - Math.cos(a + 1.4) * wd * 0.6, -bh + 6 + Math.sin(a) * l * 0.5, -Math.cos(a + 1.4) * wd * 0.5, -bh + 6 - Math.sin(a + 1.4) * wd * 0.5);
        c.closePath();
      };
      solid(ctx, leaf, { x: -l, y: -bh - l, w: l * 2, h: l + 8 }, 'plastic', pass ? '#4aa83a' : '#2e7a2a', { line: CARD_LINE / s, depth: 0, spec: false });
    }
  }
  const body = (c: Ctx) => {
    c.beginPath();
    c.ellipse(0, 0, bw, bh, 0, 0, Math.PI * 2);
  };
  solid(ctx, body, { x: -bw, y: -bh, w: bw * 2, h: bh * 2 }, 'leather', '#e0a032', { line: (CARD_LINE * 1.1) / s, depth: 0 });
  within(ctx, body, () => {
    const step = 11;
    for (let i = -5; i <= 5; i++) {
      for (let j = -6; j <= 6; j++) {
        const cx = i * step + (j % 2 ? step / 2 : 0);
        const cy = j * step * 0.62;
        if ((cx / bw) ** 2 + (cy / bh) ** 2 > 1.15) continue;
        ctx.strokeStyle = rgba('#6a3a10', 0.55);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - step / 2, cy);
        ctx.lineTo(cx, cy - step * 0.31);
        ctx.lineTo(cx + step / 2, cy);
        ctx.stroke();
        const g = ctx.createRadialGradient(cx - 2, cy - 2, 0.5, cx, cy, step * 0.55);
        g.addColorStop(0, rgba('#ffe08a', 0.7));
        g.addColorStop(1, rgba('#ffe08a', 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - step, cy - step, step * 2, step * 2);
        ctx.fillStyle = '#5a3008';
        ctx.beginPath();
        ctx.ellipse(cx + 0.5, cy + 0.8, 1.5, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // the neon's teal on its far side, its own shade
    const gg = ctx.createLinearGradient(-bw, 0, bw, 0);
    gg.addColorStop(0, rgba('#ff4aa8', 0.22));
    gg.addColorStop(0.5, rgba('#000000', 0));
    gg.addColorStop(1, rgba('#2ad8d0', 0.28));
    ctx.fillStyle = gg;
    ctx.fillRect(-bw, -bh, bw * 2, bh * 2);
  });
  specular(ctx, -bw * 0.35, -bh * 0.4, bw * 0.35, bh * 0.22, 0.35);
  if (fuse) {
    ctx.strokeStyle = '#2a1810';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, -bh + 2);
    ctx.bezierCurveTo(22, -bh - 6, 30, -bh - 22, 20, -bh - 34);
    ctx.stroke();
    ctx.strokeStyle = '#c84a2a';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
/** The fuse's tip in the pineapple's own frame (size 1). */
const FUSE: [number, number] = [20, -69];

// ——— the still world ———

/** The hall: a dark ceiling with neon strips running to the back, the neighbouring lanes and their far racks, the
 *  pit's black behind the deck, the masking screen over it (its neon drawn live). */
function hall(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0e0a1e');
  g.addColorStop(0.4, '#1c1232');
  g.addColorStop(1, '#120c20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#160e28', { over: true, vary: 0.3, mottle: 0.3, strokes: 0, seed: 3 });
  // neon strips along the ceiling, converging on the back
  for (const [x0, col] of [[-80, '#ff4aa8'], [80, '#2ad8d0'], [480, '#2ad8d0'], [640, '#ff4aa8']] as const) {
    ctx.strokeStyle = rgba(col, 0.75);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, -4);
    ctx.lineTo(lerp(x0, VP.x, 0.88), lerp(-4, VP.y - 8, 0.88));
    ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.18);
    ctx.lineWidth = 12;
    ctx.stroke();
  }
  // the neighbouring lanes either side: their boards, gutters and racks far down them, dim
  for (const s of [-1, 1]) {
    for (let k = 1; k <= 2; k++) {
      const off = s * k * 2.25;
      ctx.fillStyle = k === 1 ? '#5a3a2a' : '#3a2620';
      ctx.beginPath();
      ctx.moveTo(VP.x + off * halfW(DECK) - halfW(DECK) * 0.95, DECK);
      ctx.lineTo(VP.x + off * halfW(DECK) + halfW(DECK) * 0.95, DECK);
      ctx.lineTo(VP.x + off * halfW(H) + halfW(H) * 0.95, H);
      ctx.lineTo(VP.x + off * halfW(H) - halfW(H) * 0.95, H);
      ctx.closePath();
      ctx.fill();
      // their far pins, small white-ish feet shapes in a rack
      for (let i = 0; i < 6; i++) {
        const px = VP.x + off * halfW(DECK - 6) + (i - 2.5) * 9 * k * 0.6;
        ctx.fillStyle = rgba('#e8d8d0', 0.5 / k);
        ctx.beginPath();
        ctx.ellipse(px, DECK - 10, 3.2, 7, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
  // the pit: black behind our deck, a curtain's folds in it
  ctx.fillStyle = '#05030a';
  ctx.fillRect(VP.x - halfW(DECK) - 10, VP.y + 30, halfW(DECK) * 2 + 20, DECK - VP.y - 28);
  for (let i = 0; i < 14; i++) {
    const x = VP.x - halfW(DECK) + (i / 13) * halfW(DECK) * 2;
    ctx.fillStyle = rgba('#2a1a3a', 0.5);
    ctx.fillRect(x, VP.y + 30, 3, DECK - VP.y - 30);
  }
}

/** The masking screen over the pins (its frame; the neon's letters and glow are live): a dark panel in a chrome frame. */
function screen(ctx: Ctx): void {
  const x0 = VP.x - 150;
  const x1 = VP.x + 150;
  ctx.fillStyle = '#0a0614';
  ctx.beginPath();
  ctx.roundRect(x0, 30, x1 - x0, 54, 6);
  ctx.fill();
  ctx.strokeStyle = '#8a8aa8';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.4);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 + 6, 31.5);
  ctx.lineTo(x1 - 6, 31.5);
  ctx.stroke();
  // the lane's number and a little neon pineapple either side
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = rgba('#2ad8d0', 0.85);
  ctx.fillText('LANE 7', x0 + 34, 62);
  ctx.fillText('LANE 7', x1 - 34, 62);
}

/** Our lane: maple boards in perspective, varnished, the arrows and the dots, the gutters, the neon in the varnish;
 *  the pin deck's spots. */
function lane(ctx: Ctx): void {
  const edge = (s: number, y: number) => VP.x + s * halfW(y);
  // the gutters
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#1a1424';
    ctx.beginPath();
    ctx.moveTo(edge(s, DECK), DECK);
    ctx.lineTo(edge(s * 1.18, DECK), DECK);
    ctx.lineTo(edge(s * 1.18, H), H);
    ctx.lineTo(edge(s, H), H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#c8c8e0', 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(edge(s * 1.18, DECK), DECK);
    ctx.lineTo(edge(s * 1.18, H), H);
    ctx.stroke();
  }
  const lanePath = new Path2D();
  lanePath.moveTo(edge(-1, DECK), DECK);
  lanePath.lineTo(edge(1, DECK), DECK);
  lanePath.lineTo(edge(1, H), H);
  lanePath.lineTo(edge(-1, H), H);
  lanePath.closePath();
  ctx.save();
  ctx.clip(lanePath);
  const lg = ctx.createLinearGradient(0, DECK, 0, H);
  lg.addColorStop(0, '#c89a6a');
  lg.addColorStop(1, '#9a6a3e');
  ctx.fillStyle = lg;
  ctx.fillRect(0, DECK, W, H - DECK);
  texture(ctx, 'wood', lanePath, { x: edge(-1, H), y: DECK, w: halfW(H) * 2, h: H - DECK }, { scale: 90, rot: Math.PI / 2, alpha: 0.35 });
  // the boards: lines converging on the vanishing point, alternating a shade
  for (let i = 0; i <= 39; i++) {
    const u = -1 + (i / 39) * 2;
    if (i % 2) {
      ctx.fillStyle = rgba('#7a4a22', 0.1);
      ctx.beginPath();
      ctx.moveTo(edge(u, DECK), DECK);
      ctx.lineTo(edge(u + 2 / 39, DECK), DECK);
      ctx.lineTo(edge(u + 2 / 39, H), H);
      ctx.lineTo(edge(u, H), H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#5a3418', 0.3);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(edge(u, DECK), DECK);
    ctx.lineTo(edge(u, H), H);
    ctx.stroke();
  }
  // the varnish: the neon and the screen lying in it, long soft streaks down the lane
  for (const [u, col, a] of [[-0.75, '#ff4aa8', 0.45], [0.7, '#2ad8d0', 0.45], [0, '#ffd8a0', 0.3]] as const) {
    const g2 = ctx.createLinearGradient(0, DECK, 0, H);
    g2.addColorStop(0, rgba(col, a));
    g2.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(edge(u - 0.06, DECK), DECK);
    ctx.lineTo(edge(u + 0.06, DECK), DECK);
    ctx.lineTo(edge(u + 0.2, H), H);
    ctx.lineTo(edge(u - 0.2, H), H);
    ctx.closePath();
    ctx.fill();
  }
  // the arrows (a chevron of seven) and the dots before them
  const arrowY = 262;
  for (let i = -3; i <= 3; i++) {
    const y = arrowY + Math.abs(i) * 8;
    const x = edge(i * 0.2, y);
    const sz = 10 * sAt(y);
    // (an inlaid arrow: a dark slim triangle with a lighter inlay in it, flat on the boards)
    ctx.fillStyle = rgba('#4a2010', 0.75);
    ctx.beginPath();
    ctx.moveTo(x, y - sz * 0.9);
    ctx.lineTo(x + sz * 0.55, y + sz * 0.35);
    ctx.lineTo(x - sz * 0.55, y + sz * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#e8b8d8', 0.35);
    ctx.beginPath();
    ctx.moveTo(x, y - sz * 0.5);
    ctx.lineTo(x + sz * 0.25, y + sz * 0.15);
    ctx.lineTo(x - sz * 0.25, y + sz * 0.15);
    ctx.closePath();
    ctx.fill();
  }
  // the foul line across the near end
  ctx.fillStyle = rgba('#1a0a08', 0.75);
  ctx.fillRect(0, 294, W, 3);
  for (let i = -2; i <= 2; i++) {
    const y = 284;
    ctx.fillStyle = rgba('#2a160e', 0.8);
    ctx.beginPath();
    ctx.ellipse(edge(i * 0.25, y), y, 3, 1.4, 0, 0, TAU);
    ctx.fill();
  }
  // the pin deck: a paler, scuffed square with the pins' spots
  ctx.fillStyle = rgba('#f0d8b8', 0.35);
  ctx.fillRect(0, DECK, W, 46);
  for (const p of PINS) {
    ctx.fillStyle = rgba('#3a1a10', 0.5);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 4 * sAt(p.y) * 2, 1.6 * sAt(p.y) * 2, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the deck's back edge, the pit's lip
  ctx.fillStyle = '#2a1a14';
  ctx.fillRect(edge(-1.2, DECK), DECK - 2, halfW(DECK) * 2.4, 3);
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = CARD_LINE * 0.7;
  ctx.stroke(lanePath);
}

// ——— the live parts ———

const PIN_LIGHT: FootLight = {
  key: { from: [0, -1], lit: '#fff0f4', shade: '#5a3a7a' },
  wash: '#f4ecf4',
  bounce: { col: '#ffc890', a: 0.35 },
  rims: [
    { from: [-1, -0.3], col: '#ff6ab8', a: 0.8, w: 3 },
    { from: [1, -0.3], col: '#4ae8e0', a: 0.8, w: 3 },
  ],
  fade: [322, 292],
};

interface Parts {
  /** The screen's words, lettered once (STRIKE! in pink neon, the X, ROLL IT! in teal). */
  words: { strike: HTMLCanvasElement; x: HTMLCanvasElement; roll: HTMLCanvasElement };
  pins: LitFoot[];
  fruit: HTMLCanvasElement;
  boom: HTMLCanvasElement;
  smoke: HTMLCanvasElement[];
}
const partsC = C.slot<Parts>();
/** The pineapple's canvas: drawn at size 0.9 round its middle. */
const FR = { w: 110, h: 170, cx: 55, cy: 108, s: 0.9 };
const BOOM_R = 46;
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const pins: LitFoot[] = [];
  for (const p of PINS) {
    pins.push(yield* litFootSteps(p.id, STANCES.rest.pose, p.w, { leg: 60, light: PIN_LIGHT }));
    yield;
  }
  const [fc, fx] = makeCanvas(FR.w, FR.h);
  pineapple(fx, rng(17), FR.cx, FR.cy, FR.s, 0, true);
  yield;
  const S = BOOM_R * 5;
  const [bc, bx] = makeCanvas(S, S);
  blast(bx, rng(5), S / 2, S / 2, BOOM_R, { cols: ['#c8501a', '#ffb030', '#fff0a0'], smoke: 0.5, ring: 0 });
  yield;
  const smoke = billows('#6a5a78', true);
  const words = { strike: lettered('STRIKE!', 34, '#ffe8f6', '#ff4aa8'), x: lettered('X', 16, '#2ad8d0'), roll: lettered('ROLL IT!', 20, '#2ad8d0') };
  return (partsC.v = { words, pins, fruit: fc, boom: bc, smoke });
}
/** A word lettered once on a canvas of its own (bold, centred on its middle; a neon stroke behind it if `glow`). */
function lettered(text: string, size: number, fill: string, glow?: string): HTMLCanvasElement {
  const wd = Math.ceil(text.length * size * 0.75 + 16);
  const ht = Math.ceil(size * 1.6);
  const [c, x] = makeCanvas(wd, ht);
  x.font = `bold ${size}px sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  if (glow) {
    x.lineWidth = 6;
    x.strokeStyle = rgba(glow, 0.6);
    x.strokeText(text, wd / 2, ht / 2);
  }
  x.fillStyle = fill;
  x.fillText(text, wd / 2, ht / 2);
  return c;
}
const drawWord = (ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, a: number) => {
  ctx.globalAlpha = a;
  ctx.drawImage(img, x - img.width / 2, y - img.height / 2);
  ctx.globalAlpha = 1;
};

function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The pineapple rolling away down the lane: its place, size and turn at t (hidden after the hit). */
function fruitAt(t: number): { x: number; y: number; s: number; rot: number; al: number } | null {
  if (t > T.hit) return null;
  const k = sat(t / T.hit);
  // (it slows a little as it goes, rolling end over end)
  const e = k ** 1.5;
  const y = lerp(H + 70, PINS[0].y - 8, e);
  const x = lerp(292, PINS[0].x + 2, e);
  return { x, y: y - 46 * sAt(y), s: sAt(y) * 1.8, rot: t * 2.2, al: sstep(0, 0.3, t) };
}

/** A pin's place at t: standing, flung up and away tumbling after the hit, gone, lowered back in a fresh rack. */
function pinAt(i: number, t: number): { x: number; y: number; tilt: number; al: number; lift: number } | null {
  const p = PINS[i];
  if (i === 0 && t > T.hit && t < T.lower0) return null;
  const k = t - T.hit - i * 0.03;
  if (k > 0 && t < T.lower0) {
    // flung: out from the burst, up, tumbling, falling into the pit
    const dx = p.x - PINS[0].x;
    const dir = Math.sign(dx) || (i % 2 ? 1 : -1);
    const vx = dir * (50 + hash(i) * 70) + dx * 1.2;
    const vy = -(240 + hash(i + 5) * 90);
    const x = p.x + vx * k;
    const y = p.y + vy * k + 380 * k * k;
    const al = 1 - sstep(0.9, 1.3, k);
    if (al <= 0) return null;
    return { x, y, tilt: dir * k * (5 + hash(i + 9) * 4), al, lift: 0 };
  }
  if (t >= T.lower0) {
    // the fresh rack comes down from above on the pinsetter and settles
    const e = sstep(T.lower0 + i * 0.06, T.lower1 - 0.3 + i * 0.06, t);
    const bounce = t > T.lower1 - 0.3 ? Math.sin(sat((t - (T.lower1 - 0.3)) / 0.3) * Math.PI) * 3 : 0;
    const id = sstep(T.lower1, T.lower1 + 0.4, t);
    return { x: p.x, y: p.y, tilt: Math.sin(t * w(1.5) + i * 1.3) * 0.03 * id, al: sstep(0.2, 0.7, e), lift: (1 - e) * 36 + bounce + Math.max(0, Math.sin(t * w(2) + i)) * 2 * id };
  }
  // waiting: a slow sway, a nervous jiggle as the pineapple nears; the head pin swells as it's hit
  const near = sstep(T.hit - 1.2, T.hit, t);
  const idle = Math.sin(t * w(1.5) + i * 1.3) * 0.03;
  return { x: p.x, y: p.y, tilt: idle + Math.sin(t * w(14) + i) * 0.04 * near, al: 1, lift: Math.max(0, Math.sin(t * w(7) + i * 2)) * 3 * near + Math.max(0, Math.sin(t * w(2) + i)) * 2 };
}

function pins(ctx: Ctx, P: Parts, t: number): void {
  const order = PINS.map((p, i) => ({ i, p })).sort((a, b) => a.p.y - b.p.y);
  for (const { i, p } of order) {
    const s = pinAt(i, t);
    if (!s) continue;
    // (standing, or coming down in the fresh rack: its shadow and its reflection, fading in as it's lowered)
    const flung = t > T.hit + i * 0.03 && t < T.lower0;
    if (!flung && s.lift < 60) {
      groundShadow(ctx, s.x + 3, p.y + 1, p.w * 0.36, 3.2, 0.6 * s.al * (1 - s.lift / 60), '#140810');
      // (its reflection in the varnished deck, upside down, faint)
      ctx.save();
      ctx.globalAlpha = 0.2 * s.al * (1 - s.lift / 60);
      ctx.translate(0, p.y * 2 + 2);
      ctx.scale(1, -0.5);
      drawLitFoot(ctx, P.pins[i], { tilt: -s.tilt, lift: (s.lift * 220) / p.w, sx: 1, sy: 1 }, s.x, p.y, p.w);
      ctx.restore();
    }
    ctx.globalAlpha = s.al;
    drawLitFoot(ctx, P.pins[i], { tilt: s.tilt, lift: (s.lift * 220) / p.w, sx: 1, sy: 1 }, s.x, s.y, p.w);
    ctx.globalAlpha = 1;
  }
}

function fruit(ctx: Ctx, P: Parts, t: number): void {
  const f = fruitAt(t);
  if (!f) return;
  groundShadow(ctx, f.x + 2, f.y + 34 * f.s, 26 * f.s, 5 * f.s, 0.6, '#140810');
  ctx.save();
  ctx.globalAlpha = f.al;
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  const k = f.s / FR.s;
  ctx.drawImage(P.fruit, -FR.cx * k, -FR.cy * k, FR.w * k, FR.h * k);
  // the fuse's spark
  const fx = FUSE[0] * f.s;
  const fy = FUSE[1] * f.s;
  const fl = 0.7 + Math.sin(t * w(48)) * 0.3;
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, fx, fy, 22 * fl * f.s + 6, '#ffb84a', 0.95);
  glowFast(ctx, fx, fy, 6, '#ffffff', 1);
  ctx.restore();
  // sparks shed off the fuse, trailing
  for (let j = 0; j < 6; j++) {
    const ph = ((t * 3 + j / 6) % 1);
    const a = hash(j + Math.floor(t * 3 + j / 6) * 7) * TAU;
    const c = Math.cos(f.rot);
    const s2 = Math.sin(f.rot);
    const sx = f.x + fx * c - fy * s2 + Math.cos(a) * ph * 22;
    const sy = f.y + fx * s2 + fy * c + Math.sin(a) * ph * 22 + ph * ph * 20;
    ctx.fillStyle = rgba('#fff2a0', (1 - ph) * f.al);
    ctx.fillRect(sx - 1, sy - 1, 2, 2);
  }
}

/** The head pin going off: a flash, the fireball swelling and fading, smoke rolling up off it, chunks of pineapple,
 *  torn leaves and drops of juice flung out and falling. */
function burst(ctx: Ctx, P: Parts, t: number): void {
  const k = t - T.hit;
  if (k < 0 || k > 2.2) return;
  const bx = PINS[0].x;
  const by = PINS[0].y - 40;
  // smoke billows rising and spreading, darker as the fire goes
  for (let i = 0; i < 9; i++) {
    const h = hash(i + 3);
    const sk = k - h * 0.15;
    if (sk < 0) continue;
    const img = P.smoke[i % P.smoke.length];
    const sz = (40 + h * 40) * (0.6 + sk * 0.9);
    const x = bx + (h - 0.5) * 120 * Math.min(1, sk * 1.5) + Math.sin(sk * 2 + i) * 8;
    const y = by + 10 - sk * (20 + h * 20);
    ctx.globalAlpha = 0.5 * sstep(0, 0.15, sk) * (1 - sstep(0.8, 1.3, k));
    ctx.drawImage(img, x - sz / 2, y - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;
  // the fireball: in at once, swelling, fading
  const fb = sstep(0, 0.06, k) * (1 - sstep(0.35, 0.9, k));
  if (fb > 0) {
    const s = 1 + sstep(0, 0.5, k) * 0.5;
    ctx.globalAlpha = fb;
    const S = P.boom.width * s;
    ctx.drawImage(P.boom, bx - S / 2, by - S / 2, S, S);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, bx, by, 160 * s, '#ffb040', 0.55 * fb);
    ctx.globalCompositeOperation = 'source-over';
  }
  // the flash over everything at the instant
  const fl = 1 - sstep(0, 0.09, k);
  if (fl > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, bx, by, 200, '#fff4d0', 0.65 * fl);
    ctx.globalCompositeOperation = 'source-over';
  }
  // chunks of pineapple (golden wedges with their rind), torn crown leaves, drops of juice
  for (let i = 0; i < 26; i++) {
    const h1 = hash(i * 3 + 1);
    const h2 = hash(i * 7 + 2);
    const a = -Math.PI * (0.05 + h1 * 0.9);
    const v = 160 + h2 * 220;
    const r0 = 26 + h2 * 16;
    const x = bx + Math.cos(a) * (r0 + v * k);
    const y = by + Math.sin(a) * (r0 * 0.7 + v * k) + 420 * k * k;
    if (y > H + 20) continue;
    const sz = 12 + h2 * 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k * (6 + h1 * 10));
    if (i % 4 === 0) {
      ctx.fillStyle = '#3a9a30';
      ctx.beginPath();
      ctx.moveTo(-sz * 1.4, 0);
      ctx.quadraticCurveTo(0, -sz * 0.6, sz * 1.4, 0);
      ctx.quadraticCurveTo(0, sz * 0.3, -sz * 1.4, 0);
      ctx.fill();
    } else if (i % 4 === 1) {
      ctx.fillStyle = rgba('#fff4a0', 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.35, 0, TAU);
      ctx.fill();
    } else {
      // a piece of a pineapple ring: its golden flesh with fibres, the scaly brown rind round its outside
      const r1 = sz;
      const r0 = sz * 0.45;
      const sweep = 0.9 + h1 * 0.6;
      ctx.fillStyle = '#ffd448';
      ctx.beginPath();
      ctx.arc(0, 0, r1, 0, sweep);
      ctx.arc(0, 0, r0, sweep, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#fff4b0', 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, (r0 + r1) / 2, 0.15, sweep * 0.6);
      ctx.arc(0, 0, r0 * 1.15, sweep * 0.6, 0.15, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a4a12';
      ctx.lineWidth = sz * 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, r1 - sz * 0.1, 0, sweep);
      ctx.stroke();
      ctx.strokeStyle = rgba(INK, 0.75);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, r1, 0, sweep);
      ctx.arc(0, 0, r0, sweep, 0, true);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** The screen's neon: ROLL IT! breathing while it waits; STRIKE! blazing and flashing after the hit, an X either side,
 *  its glow round the screen. */
function neon(ctx: Ctx, P: Parts, t: number): void {
  const k = t - T.hit - 0.12;
  const on = k > 0 && k < 2.6 ? (Math.sin(k * 18) > -0.3 || k > 1.2 ? 1 : 0.35) * (1 - sstep(2.2, 2.6, k)) : 0;
  const x = VP.x;
  const y = 68;
  // (the two crossfade: ROLL IT! dims out as STRIKE! comes on and back in as it goes)
  const idle = 1 - sat(on * 3);
  if (on > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - 12, 150, '#ff4aa8', 0.5 * on);
    ctx.globalCompositeOperation = 'source-over';
    drawWord(ctx, P.words.strike, x, y - 12, on);
    drawWord(ctx, P.words.x, x - 112, y - 28, on);
    drawWord(ctx, P.words.x, x + 112, y - 28, on);
  }
  if (idle > 0) drawWord(ctx, P.words.roll, x, y - 13, idle * (0.55 + 0.25 * Math.sin(t * w(1.8))));
}

/** The sweep: the pinsetter's bar coming down in front of the deck and pushing through, then going up. */
function sweep(ctx: Ctx, t: number): void {
  const down = sstep(T.sweep0, T.sweep0 + 0.3, t) * (1 - sstep(T.sweep1 - 0.2, T.sweep1 + 0.2, t));
  if (down <= 0) return;
  const y = lerp(60, 192, down);
  const push = sstep(T.sweep0 + 0.3, T.sweep1 - 0.2, t);
  const yy = lerp(y, y - 30, push);
  const hw = halfW(yy) + 12;
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(VP.x - hw, yy - 12, hw * 2, 12);
  ctx.fillStyle = rgba('#e8e8f8', 0.6);
  ctx.fillRect(VP.x - hw, yy - 12, hw * 2, 2);
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = CARD_LINE * 0.7;
  ctx.strokeRect(VP.x - hw, yy - 12, hw * 2, 12);
  ctx.fillStyle = rgba('#ffd040', 0.9);
  for (let i = 0; i < 8; i++) ctx.fillRect(VP.x - hw + 6 + i * ((hw * 2 - 12) / 8), yy - 9, 8, 6);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  neon(ctx, P, t);
  pins(ctx, P, t);
  burst(ctx, P, t);
  sweep(ctx, t);
  fruit(ctx, P, t);
}

export const PINEAPPLE_CARD: CardSceneSpec = {
  id: 'pineapple',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 150, r: 104 },
  // (its caches: six pins, the pineapple, the fireball, the smoke and the screen's lettered words)
  budget: 2.5 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'hall', draw: (ctx, r) => {
      hall(ctx, r);
      screen(ctx);
      lane(ctx);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0f8', 0.03, { warm: '#ffb070', cool: '#5a6ad8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.45, '#06030c', 0.5),
};

registerCardScene(PINEAPPLE_CARD, (k) => {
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
