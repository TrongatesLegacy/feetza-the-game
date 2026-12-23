// Midas' Curse's card (Legendary: full art, layered, tilting): the golden dandelion clock (run 10's concept gate, M2).
// Down in the grass of a hillside meadow at the golden hour, the valley far below going blue in the haze, the sun low
// behind a dandelion clock as big as a moon: every seed's parachute lit through from behind, a halo round it. Pedicure
// Patty's foot comes down out of the sky, hovers, and her big toe pins the stalk; gold runs up the stalk from the touch,
// the stalk bows under the weight, and the gold sweeps over the clock seed by seed; the breeze lifts the seeds away as
// gold parachutes drifting off across the sunset, glinting, and the clock is left a bare gold knob on a bent stalk. She
// lifts away and the stalk springs back; the spent stalk sinks into the grass and a new white clock rises in its place.
// Everything she touches turns to gold, and the gold is heavy (the topping: a kill may turn to gold; −25% damage). She
// never turns gold.
//
// Far to near: the sky, sun and valley (depth 1), the far meadow (0.8), the clock, its stalk and Patty's toes (the top
// drawing, 0.45), the near grass just out of focus (0.2). The still: the gold front half way over the clock, the first
// seeds lifting off.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { cirrus, skyFill, sun } from '../../art/scene/sky';
import { farRidges } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { type FootLight, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';

const C = cardCache('midascurse');

const W = 560;
const H = 600;
const LOOP = 8;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const TAU = Math.PI * 2;
/** A number from 0 to 1 for a number (the air's motes). */
const hashM = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The meadow's far edge at grass level (the valley falls away behind it). */
const CREST = 352;
/** The low sun, behind the clock's lower left. */
const SUN = { x: 148, y: 300 };
/** The clock: its centre and radius at rest. */
const HEAD = { x: 210, y: 190, r: 132 };
/** The stalk's foot (off the card's bottom) and the point her big toe pins. */
const BASE = { x: 360, y: 660 };
const TOUCH = { x: 400, y: 331 };
/** The foot: its sole's contact at rest, its width. */
const FOOT = { x: 466, y: 342, w: 180 };
/** Whose foot (Pedicure Patty: her painted nails read as toes at a glance). */
const FOOT_ID = 'patty';
const GOLD = { hi: '#fff4c0', body: '#f2be3a', mid: '#d0901c', lo: '#7a4a08' };

/** The story's beats (s). */
const T = { down0: 0.2, down1: 1.1, touch: 1.15, stalk1: 2.15, head0: 2.05, head1: 3.15, droop0: 2.1, droop1: 3.5, gust0: 3.35, gust1: 6.1, up0: 5.7, up1: 6.5, sink0: 5.9, sink1: 6.6, rise0: 6.45, rise1: 7.6 };

interface State {
  /** How far the foot is down (1: touching). */
  down: number;
  /** The gold's reach along the stalk from the touch (0…1: to the clock), and down it. */
  stalkUp: number;
  stalkDown: number;
  /** The gold's sweep over the clock (0…1). */
  head: number;
  /** How far the stalk has bowed (0…1). */
  droop: number;
  /** The share of the seeds gone. */
  gone: number;
  /** The spent stalk sunk (0…1) and the new clock risen (0 below the card … 1 in place). */
  sink: number;
  rise: number;
  /** A glint at the touch. */
  glint: number;
}

function stateAt(t: number): State {
  const ease = (a: number, b: number) => sstep(a, b, t);
  // (he comes down with a little overshoot and settles)
  // (fast down to just over the stalk, a hover with a wiggle of the toes, then the press)
  const hover = 0.93 + Math.sin(sat((t - 0.75) / 0.3) * Math.PI) * 0.012;
  const down = t < T.up0 ? (t < 0.75 ? (1 - (1 - sat((t - T.down0) / (0.75 - T.down0))) ** 3) * 0.93 : t < 1.0 ? hover : lerp(0.93, 1, sstep(1.0, T.touch, t))) : 1 - sstep(T.up0, T.up1, t);
  return {
    down,
    stalkUp: ease(T.touch, T.stalk1),
    stalkDown: ease(T.touch + 0.2, T.stalk1 + 0.7),
    head: ease(T.head0, T.head1),
    droop: ease(T.droop0, T.droop1),
    gone: ease(T.gust0, T.gust1 - 0.5),
    sink: ease(T.sink0, T.sink1),
    rise: t < T.sink0 ? 1 : ease(T.rise0, T.rise1),
    glint: t > T.touch ? Math.exp(-(t - T.touch) * 4) : 0,
  };
}

// ——— the sky and the valley ———

function sky(ctx: Ctx, r: () => number): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: CREST + 20 }, [
    [0, '#2a2050'],
    [0.28, '#6a3a6a'],
    [0.55, '#c8646a'],
    [0.75, '#f09a5a'],
    [0.9, '#ffd08a'],
    [1, '#ffe8b0'],
  ]);
  // high thin cloud lit gold from under, darker violet up top
  cirrus(ctx, r, { x: -40, y: 30, w: W + 80, h: 120 }, '#ffb890', 0.35, -0.05, 14);
  cirrus(ctx, r, { x: -40, y: 140, w: W + 80, h: 90 }, '#ffd8a0', 0.45, -0.03, 12);
  sun(ctx, SUN.x, SUN.y, 24, { disc: '#fffbe8', glow: '#ffd080', a: 0.85, bloom: 10, squash: 0.8 });
  // the valley: ranges going blue into the haze, their crests caught by the sun
  farRidges(ctx, r, -20, W + 20, { horizon: CREST - 18, n: 4, h: 46, kind: 'hills', col: '#5a4a6a', air: { color: '#f2b880', far: 0.9 }, light: [SUN.x, SUN.y], lightCol: '#ffd8a0' });
  // the low sun's haze laid over the valley
  const g = ctx.createLinearGradient(0, CREST - 90, 0, CREST + 10);
  g.addColorStop(0, rgba('#ffd8a0', 0));
  g.addColorStop(1, rgba('#ffd8a0', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, CREST - 90, W, 100);
}

/** A blade of grass from (x, y) up `h`, leaning `lean`, `wd` wide at its foot: a dark blade with its edge towards the
 *  sun lit. */
function blade(ctx: Ctx, x: number, y: number, h: number, lean: number, wd: number, col: string, rim: string, rimA: number): void {
  const tx = x + lean * h;
  const ty = y - h;
  const mx = x + lean * h * 0.35;
  const my = y - h * 0.55;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - wd / 2, y);
  ctx.quadraticCurveTo(mx - wd * 0.3, my, tx, ty);
  ctx.quadraticCurveTo(mx + wd * 0.3, my, x + wd / 2, y);
  ctx.closePath();
  ctx.fill();
  if (rimA > 0) {
    // (the sun's behind the blades: a thin bright line along the edge facing it)
    const side = SUN.x < x ? -1 : 1;
    ctx.strokeStyle = rgba(rim, rimA);
    ctx.lineWidth = Math.max(0.6, wd * 0.18);
    ctx.beginPath();
    ctx.moveTo(x + (side * wd) / 2, y);
    ctx.quadraticCurveTo(mx + side * wd * 0.3, my, tx, ty);
    ctx.stroke();
  }
}

/** The meadow's far edge: grass and seed heads against the valley, softened (out of focus behind the clock). */
function farMeadow(ctx: Ctx, r: () => number): void {
  const [c, x] = makeCanvas(W, H);
  // the slope of the hill, warm in the low sun, its tops lit
  const g = x.createLinearGradient(0, CREST - 10, 0, H);
  g.addColorStop(0, '#9a6a3a');
  g.addColorStop(0.15, '#5a4a2a');
  g.addColorStop(1, '#1e1a12');
  x.fillStyle = g;
  x.fillRect(0, CREST - 4, W, H);
  for (let i = 0; i < 520; i++) {
    const bx = r() * (W + 40) - 20;
    const by = CREST + r() * 50 - 6;
    const near = (by - CREST) / 50;
    const h = 14 + r() * 40 + near * 20;
    const k = r();
    blade(x, bx, by, h, (r() - 0.6) * 0.5, 2 + r() * 2, mix('#6a5a2a', '#2a2a14', near * 0.6 + k * 0.3), '#ffe0a0', 0.5 * (1 - near * 0.5));
  }
  // far wild flowers and seed heads standing up, out of focus: soft discs of light
  for (let i = 0; i < 26; i++) {
    const fx = r() * W;
    const fy = CREST - 6 - r() * 40;
    x.strokeStyle = rgba('#4a3a1a', 0.7);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(fx, fy);
    x.quadraticCurveTo(fx + (r() - 0.5) * 8, fy + 30, fx + (r() - 0.5) * 6, CREST + 30);
    x.stroke();
    const col = r() < 0.5 ? '#fff0d0' : r() < 0.5 ? '#ffd040' : '#e0a0d0';
    x.fillStyle = rgba(col, 0.55);
    x.beginPath();
    x.arc(fx, fy, 3 + r() * 5, 0, Math.PI * 2);
    x.fill();
  }
  ctx.save();
  ctx.filter = 'blur(2.2px)';
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  // the haze of the low sun hanging over it
  const hz = ctx.createLinearGradient(0, CREST - 40, 0, CREST + 60);
  hz.addColorStop(0, rgba('#ffd8a0', 0.35));
  hz.addColorStop(1, rgba('#ffd8a0', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(0, CREST - 40, W, 100);
}

/** A grass seed head (a panicle): a nodding stem with its spikelets, their tips caught by the sun behind. */
function panicle(ctx: Ctx, r: () => number, x: number, y: number, h: number, lean: number): void {
  const tx = x + lean * h;
  const ty = y - h;
  ctx.strokeStyle = '#2a2414';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * h * 0.3, y - h * 0.6, tx, ty);
  ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const k = 0.55 + (i / 14) * 0.45;
    const px = lerp(x + lean * h * 0.3, tx, k) + (r() - 0.5) * 3;
    const py = lerp(y - h * 0.6, ty, k);
    const side = i % 2 ? 1 : -1;
    const ex = px + side * (5 + r() * 4);
    const ey = py + 4 + r() * 3;
    ctx.fillStyle = '#3a3018';
    ctx.beginPath();
    ctx.ellipse((px + ex) / 2, (py + ey) / 2, 3.4, 1.4, Math.atan2(ey - py, ex - px), 0, Math.PI * 2);
    ctx.fill();
    // (lit through from behind: a bright edge on the sun's side)
    ctx.fillStyle = rgba('#ffd890', 0.75);
    ctx.beginPath();
    ctx.ellipse((px + ex) / 2 - 0.8, (py + ey) / 2 - 0.6, 2.4, 0.7, Math.atan2(ey - py, ex - px), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The grass in front of the clock: a layer of blades and seed heads just out of focus, their edges burning in the low
 *  sun; then right in front of us a few blades and two other clocks far out of focus; rounds of golden light where the
 *  sun comes through. Darker towards the foot of the card: the text sits over it. */
function nearGrass(ctx: Ctx, r: () => number): void {
  // the near grass's shade under it all, deepening down the card
  const g = ctx.createLinearGradient(0, 400, 0, H);
  g.addColorStop(0, rgba('#1a140c', 0));
  g.addColorStop(0.35, rgba('#1a140c', 0.52));
  g.addColorStop(1, rgba('#0e0a06', 0.8));
  ctx.fillStyle = g;
  ctx.fillRect(0, 400, W, H - 400);
  // the nearer layer: blades and seed heads, just soft
  const [c1, x1] = makeCanvas(W, H);
  for (let i = 0; i < 70; i++) {
    const bx = r() * (W + 60) - 30;
    const h = 110 + r() * 150;
    const lean = (r() - 0.6) * 0.45;
    blade(x1, bx, H + 10, h, lean, 3 + r() * 4, mix('#3a3018', '#16120a', r()), '#ffd890', 0.55);
  }
  for (let i = 0; i < 9; i++) panicle(x1, r, 20 + r() * (W - 40), H + 10, 150 + r() * 80, (r() - 0.6) * 0.4);
  ctx.save();
  ctx.filter = 'blur(1.1px)';
  ctx.drawImage(c1, 0, 0);
  ctx.restore();
  // right in front of us, far out of focus
  const [c2, x2] = makeCanvas(W, H);
  for (let i = 0; i < 16; i++) {
    const bx = r() < 0.5 ? r() * 120 - 20 : W - r() * 120 + 20;
    blade(x2, bx, H + 20, 160 + r() * 160, (r() - 0.5) * 0.5, 12 + r() * 12, mix('#20180c', '#0c0806', r()), '#ffc878', 0.7);
  }
  ctx.save();
  ctx.filter = 'blur(6px)';
  ctx.drawImage(c2, 0, 0);
  ctx.restore();
  // rounds of golden light where the sun comes through the grass (more near the crest, fewer down the card)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const by = 350 + r() ** 1.6 * 230;
    const bx = r() * W;
    const br = 5 + r() * 13;
    const gr = ctx.createRadialGradient(bx, by, br * 0.5, bx, by, br);
    const a = 0.16 * (1 - (by - 350) / 300);
    gr.addColorStop(0, rgba('#ffb848', a * 0.6));
    gr.addColorStop(0.85, rgba('#ffc860', a));
    gr.addColorStop(1, rgba('#ffc860', 0));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ——— the clock ———

interface Seed {
  /** Its direction from the clock's centre (unit; z towards us). */
  d: [number, number, number];
  /** Two directions across its parachute. */
  u: [number, number, number];
  v: [number, number, number];
  /** Its own small variations. */
  k: number;
  /** When the breeze takes it (share of the gust) and how it flies. */
  go: number;
  fly: { vx: number; vy: number; flutter: number; ph: number; spin: number; depth: number };
}

const N_SEEDS = 250;
/** Halfway between the sun's direction (low behind, on the left) and ours. */
const HV = norm([-0.55, 0.3, 0.45]);
const SEEDS: Seed[] = (() => {
  const r = rng(7);
  const out: Seed[] = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N_SEEDS; i++) {
    const z = 1 - (2 * (i + 0.5)) / N_SEEDS;
    const rad = Math.sqrt(1 - z * z);
    const a = i * ga;
    const d: [number, number, number] = [Math.cos(a) * rad, Math.sin(a) * rad, z];
    // (two directions across it: any perpendicular pair)
    const ref: [number, number, number] = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(d, ref));
    const v = cross(d, u);
    // the downwind side (left) and the top go first
    const go = sat(0.15 + (d[0] + 1) * 0.3 - d[1] * 0.12 + (r() - 0.5) * 0.5);
    out.push({ d, u, v, k: r(), go, fly: { vx: -(70 + r() * 90), vy: -(8 + r() * 40), flutter: 6 + r() * 10, ph: r() * 6.28, spin: (r() - 0.5) * 1.6, depth: r() } });
  }
  // (the stalk's side, below and behind: none hang there)
  return out.filter((s) => !(s.d[1] > 0.86));
})();

function cross(a: number[], b: number[]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(a: number[]): [number, number, number] {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

interface Look {
  /** A metal's dark (its filaments turn from it to `fil` and `rim` as they catch the light). */
  dark?: string;
  fil: string;
  filA: number;
  rim: string;
  beak: string;
  seed: string;
  glint: string;
}
const WHITE: Look = { fil: '#fffaf0', filA: 0.46, rim: '#fff0c8', beak: '#b8a888', seed: '#6a5030', glint: '#ffffff' };
const GILT: Look = { dark: '#8a560e', fil: '#ffcc40', filA: 0.72, rim: '#fff6c8', beak: '#a8700e', seed: GOLD.lo, glint: '#fffbe0' };

/** One seed's parachute at (x, y): its beak from `from`, its pappus (filaments in a shallow umbrella) seen as its
 *  direction turns it. `back`: on the far side (seen through the near ones, dimmer). */
function parachute(ctx: Ctx, s: Seed, x: number, y: number, fx: number, fy: number, R: number, look: Look, back: boolean, alpha = 1, shine = 0): void {
  const L = R * 0.3;
  const facing = s.d[2];
  // (lit through from behind: its edge-on parachutes at the rim glow the most)
  const through = 1 - Math.abs(facing);
  const a = alpha * (back ? 0.5 : 1);
  ctx.strokeStyle = rgba(look.beak, 0.55 * a);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(x, y);
  ctx.stroke();
  const n = 16;
  ctx.lineWidth = 0.5;
  for (let i = 0; i < n; i++) {
    const an = (i / n) * Math.PI * 2 + s.k * 3;
    const ca = Math.cos(an);
    const sa = Math.sin(an);
    // (the umbrella: out across it, and a little up along its direction)
    const ex = (s.u[0] * ca + s.v[0] * sa) * L + s.d[0] * L * 0.28;
    const ey = (s.u[1] * ca + s.v[1] * sa) * L + s.d[1] * L * 0.28;
    const lit = 0.5 + 0.5 * through + shine * 0.6;
    // (a gold one's filaments go from dark bronze to a hard glint as they turn to the light)
    const col = look.dark ? mix(look.dark, i % 4 === 0 ? look.rim : look.fil, Math.min(1, 0.35 + shine * 0.9 + through * 0.3)) : i % 4 === 0 ? look.rim : look.fil;
    ctx.strokeStyle = rgba(col, Math.min(1, look.filA * a * lit * (0.75 + 0.5 * ((i * 7 + s.k * 13) % 1))));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + ex * 0.5 + s.d[0] * 2, y + ey * 0.5 + s.d[1] * 2, x + ex, y + ey);
    ctx.stroke();
  }
  // a glint where the light catches its crown
  if (!back && (through > 0.6 || shine > 0.3)) {
    ctx.fillStyle = rgba(look.glint, Math.min(0.9, (0.35 * through + shine * 0.8) * a));
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + shine * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The clock's head on its own, centred in a canvas `R`-sized: its receptacle and every seed (`keep`: which seeds are
 *  still on it). */
function headPaint(ctx: Ctx, cx: number, cy: number, R: number, look: Look, keep: (s: Seed) => boolean): void {
  const r0 = R * 0.16;
  const tip = R * 0.7;
  const list = SEEDS.filter(keep).sort((a, b) => a.d[2] - b.d[2]);
  // the halo of the sun through the whole of it (behind it)
  const g = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.15);
  g.addColorStop(0, rgba(look.rim, 0));
  g.addColorStop(0.7, rgba(look.rim, 0.12));
  g.addColorStop(1, rgba(look.rim, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
  ctx.fill();
  const draw = (back: boolean) => {
    for (const s of list) {
      if (back !== s.d[2] < 0) continue;
      const fx = cx + s.d[0] * r0;
      const fy = cy + s.d[1] * r0;
      // (the light low behind it on the left: a seed facing between it and us shines)
      const sh = Math.max(0, s.d[0] * HV[0] + s.d[1] * HV[1] + s.d[2] * HV[2]) ** 3;
      parachute(ctx, s, cx + s.d[0] * tip, cy + s.d[1] * tip, fx, fy, R, look, back, 1, sh);
    }
  };
  // (its depth: a soft haze of filaments through the whole ball, thicker towards its edge, lit through by the sun)
  const vg = ctx.createRadialGradient(cx - R * 0.2, cy + R * 0.15, R * 0.3, cx, cy, R * 0.98);
  vg.addColorStop(0, rgba(look.fil, 0.04));
  vg.addColorStop(0.75, rgba(look.fil, 0.1));
  vg.addColorStop(1, rgba(look.rim, 0));
  ctx.fillStyle = vg;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  if (look.dark) {
    // (a gold clock: the depth of it in shadow behind its near seeds, so it stands off the sunset)
    const bg = ctx.createRadialGradient(cx + R * 0.15, cy - R * 0.1, R * 0.1, cx, cy, R * 0.85);
    bg.addColorStop(0, rgba(look.dark, 0.35));
    bg.addColorStop(1, rgba(look.dark, 0));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  draw(true);
  // the receptacle: a small dome pitted where seeds were, seen through the near ones
  const rg = ctx.createRadialGradient(cx - r0 * 0.3, cy - r0 * 0.4, r0 * 0.1, cx, cy, r0 * 1.1);
  rg.addColorStop(0, look === GILT ? GOLD.hi : '#d8c8a0');
  rg.addColorStop(0.6, look === GILT ? GOLD.body : '#9a8a60');
  rg.addColorStop(1, look === GILT ? GOLD.lo : '#4a3a20');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx, cy, r0 * 1.05, 0, Math.PI * 2);
  ctx.fill();
  // the seeds' bodies on it, the near ones
  for (const s of list) {
    if (s.d[2] < 0.2) continue;
    ctx.fillStyle = rgba(look.seed, 0.6);
    ctx.beginPath();
    ctx.ellipse(cx + s.d[0] * r0 * 1.15, cy + s.d[1] * r0 * 1.15, 1.6, 1, Math.atan2(s.d[1], s.d[0]), 0, Math.PI * 2);
    ctx.fill();
  }
  draw(false);
  if (look.dark) {
    // (polished: the sky's light in long curved streaks across its upper left, a hard glint at their brightest)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [a0, a1, rr, al] of [
      [3.5, 4.4, 0.78, 0.35],
      [3.7, 4.2, 0.62, 0.25],
      [0.4, 0.9, 0.82, 0.18],
    ] as const) {
      ctx.strokeStyle = rgba('#fff4c8', al);
      ctx.lineWidth = R * 0.05;
      ctx.beginPath();
      ctx.arc(cx, cy, R * rr, a0, a1);
      ctx.stroke();
    }
    ctx.restore();
  }
  // the rim lit through: the sun's behind it, low on the left
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rimG = ctx.createRadialGradient(cx - R * 0.35, cy + R * 0.3, R * 0.2, cx, cy, R * 1.05);
  rimG.addColorStop(0, rgba(look.rim, 0.08));
  rimG.addColorStop(0.8, rgba(look.rim, 0.05));
  rimG.addColorStop(0.95, rgba(look.rim, 0.12));
  rimG.addColorStop(1, rgba(look.rim, 0));
  ctx.fillStyle = rimG;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const HB = { w: HEAD.r * 2.32, h: HEAD.r * 2.32 };
const headBox = () => ({ x: HEAD.x - HB.w / 2, y: HEAD.y - HB.h / 2, w: HB.w, h: HB.h });

/** The clock's head painted once a look (white, gold, bald gold: a few seeds left), centred on HEAD. */
const heads = C.map<string, HTMLCanvasElement>();
function headImg(kind: 'white' | 'gold' | 'bald'): HTMLCanvasElement {
  const got = heads.get(kind);
  if (got) return got;
  const b = headBox();
  const [c, x] = makeCanvas(Math.ceil(b.w), Math.ceil(b.h));
  const keep = kind === 'bald' ? (s: Seed) => s.go > 0.92 : () => true;
  headPaint(x, b.w / 2, b.h / 2, HEAD.r, kind === 'white' ? WHITE : GILT, keep);
  heads.set(kind, c);
  return c;
}

/** A single gold seed in flight, painted once (its parachute open, seen a little from below). */
const seedC = C.slot<HTMLCanvasElement>();
function seedImg(): HTMLCanvasElement {
  if (seedC.v) return seedC.v;
  const [c, x] = makeCanvas(40, 48);
  const s: Seed = { d: norm([0.05, -1, 0.35]), u: [1, 0, 0], v: norm([0, 0.35, 1]), k: 0.3, go: 0, fly: { vx: 0, vy: 0, flutter: 0, ph: 0, spin: 0, depth: 0 } };
  s.v = cross(s.d, s.u);
  parachute(x, s, 20, 18, 20, 44, HEAD.r * 0.9, { ...GILT, filA: 1 }, false, 1, 0.8);
  // its seed at the beak's foot
  x.fillStyle = GOLD.mid;
  x.beginPath();
  x.ellipse(20, 44, 1.4, 3, 0, 0, Math.PI * 2);
  x.fill();
  seedC.v = c;
  return c;
}

// ——— the stalk ———

/** The clock's centre at a droop (it bows down and away from him under the gold's weight). */
const headAt = (droop: number, lift = 0): [number, number] => [HEAD.x - droop * 22, HEAD.y + droop * 40 + lift];

/** The stalk's curve at a droop and a rise (`lift` moves it all down): its points from its foot up to the clock, through
 *  the touch (pushed aside by the toe, `push`). TOUCH_K: the touch's share of the way up. */
const SEG = 12;
const TOUCH_K = 0.5;
function stalkPts(droop: number, lift: number, push: number): [number, number][] {
  const [hx, hy] = headAt(droop, lift);
  const top: [number, number] = [hx + 2, hy + HEAD.r * 0.1];
  const touch: [number, number] = [TOUCH.x - push * 4, TOUCH.y + lift + push * 5];
  // (through its foot, a point under the touch, the touch, and the bow above it: the weight bends it there)
  const ctrl: [number, number][] = [
    [BASE.x, BASE.y + lift],
    [BASE.x + 14, 490 + lift],
    touch,
    [lerp(touch[0], top[0], 0.55) + 8 - droop * 6, lerp(touch[1], top[1], 0.5) + droop * 6],
    top,
  ];
  const pts: [number, number][] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let j = 0; j < SEG; j++) {
      const t = j / SEG;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(top);
  return pts;
}

/** A band along the stalk's points i0…i1: its width going from `w0` at its foot to `w1` at the clock, its middle `shift`
 *  across from the stalk's line (towards its left edge < 0). */
function band(pts: [number, number][], i0: number, i1: number, wd: (k: number) => number, shift: (k: number) => number): Path2D {
  const n = pts.length - 1;
  const L: [number, number][] = [];
  const R: [number, number][] = [];
  for (let i = i0; i <= i1; i++) {
    const [ax, ay] = pts[Math.max(0, i - 1)];
    const [bx, by] = pts[Math.min(n, i + 1)];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    // (its normal, pointing to the stalk's left as it climbs)
    const nx = (by - ay) / len;
    const ny = -(bx - ax) / len;
    const k = i / n;
    const m = shift(k);
    const h = wd(k) / 2;
    L.push([pts[i][0] + nx * (m - h), pts[i][1] + ny * (m - h)]);
    R.push([pts[i][0] + nx * (m + h), pts[i][1] + ny * (m + h)]);
  }
  const p = new Path2D();
  L.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  for (let i = R.length - 1; i >= 0; i--) p.lineTo(R[i][0], R[i][1]);
  p.closePath();
  return p;
}

/** The stalk: a hollow tube, pale green going pink-brown at its foot, lit through its left edge by the sun behind it;
 *  gold where the curse has reached (from `g0` to `g1` along it, 0 its foot … 1 the clock): polished, the sky's warmth
 *  in it, a hard glint down its lit edge. */
function stalk(ctx: Ctx, pts: [number, number][], g0: number, g1: number, alpha = 1): void {
  const n = pts.length - 1;
  const wd = (k: number) => lerp(10, 6, k);
  const paint = (i0: number, i1: number, gold: boolean) => {
    if (i1 <= i0) return;
    // the body
    ctx.fillStyle = gold ? GOLD.mid : '#6e7448';
    ctx.fill(band(pts, i0, i1, wd, () => 0));
    // its lit side (towards the sun, its left) and its shaded right
    ctx.fillStyle = gold ? GOLD.body : '#a2b070';
    ctx.fill(band(pts, i0, i1, (k) => wd(k) * 0.45, (k) => -wd(k) * 0.2));
    ctx.fillStyle = gold ? rgba(GOLD.lo, 0.7) : rgba('#3a3a24', 0.5);
    ctx.fill(band(pts, i0, i1, (k) => wd(k) * 0.25, (k) => wd(k) * 0.36));
    // the light through its edge (the sun's behind it), a hard glint on the gold
    ctx.fillStyle = gold ? GOLD.hi : rgba('#fff0c0', 0.85);
    ctx.fill(band(pts, i0, i1, (k) => (gold ? 1.6 : 1.2) + wd(k) * 0.04, (k) => -wd(k) * 0.42));
    if (gold) {
      // the sky's rose in its shaded side
      ctx.fillStyle = rgba('#e07a6a', 0.35);
      ctx.fill(band(pts, i0, i1, (k) => wd(k) * 0.16, (k) => wd(k) * 0.18));
    }
  };
  ctx.save();
  ctx.globalAlpha = alpha;
  const a = Math.round(Math.max(0, g0) * n);
  const b = Math.round(Math.min(1, g1) * n);
  if (b <= a) paint(0, n, false);
  else {
    paint(0, a, false);
    paint(b, n, false);
    paint(a, b, true);
  }
  // the gold's front: a hot bright band where it's reaching
  for (const f of [g0, g1]) {
    if (f <= 0.001 || f >= 0.999 || g1 - g0 < 0.001) continue;
    const [fx, fy] = pts[Math.round(f * n)];
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, fx, fy, 20, '#ffe8a0', 0.9 * alpha);
    glowFast(ctx, fx, fy, 7, '#ffffff', 0.6 * alpha);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

// ——— the foot ———

/** Patty's foot and her leg up off the card, in the low sun: its warm rim on her left and top, her front in the cool
 *  of the shade, the meadow's warm bounce under her toes. Painted once; her sole's contact at FOOT. */
const FOOT_BOX = { x: FOOT.x - FOOT.w * 0.62, y: -60, w: FOOT.w * 1.24, h: FOOT.y + 40 + 60 };
const footC = C.slot<HTMLCanvasElement>();
/** The low sun behind the clock on her left: her front in the dusk's violet shade with the sky's light on it, a hot
 *  rim down her left edge and over her toes' tops, the meadow's warm bounce under her toes. */
const LIGHT_DUSK: FootLight = {
  key: { from: [-0.85, -0.3], lit: '#fff0dc', shade: '#b4a4d4' },
  bounce: { col: '#ffa850', a: 0.22, h: 0.4 },
  rims: [
    { from: [-1, -0.35], col: '#ffd890', w: 5, soft: 2, a: 0.85 },
    { from: [-0.4, -1], col: '#ffe0a8', w: 3, soft: 1.5, a: 0.35 },
  ],
};
function footImg(): HTMLCanvasElement {
  const g = footSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** footImg in the live code's prepare: Pedicure Patty as the game draws her (litFoot.ts: the roster foot in the
 *  dusk's light), turned round so her big toe is on the left, at the stalk. */
function* footSteps(): Generator<void, HTMLCanvasElement> {
  if (footC.v) return footC.v;
  const f = yield* litFootSteps(FOOT_ID, STANCES.rest.pose, FOOT.w, { leg: 520, light: LIGHT_DUSK, flip: true });
  const [c, x] = makeCanvas(Math.ceil(FOOT_BOX.w), Math.ceil(FOOT_BOX.h));
  x.translate(-FOOT_BOX.x, -FOOT_BOX.y);
  drawLitFoot(x, f, STANCES.rest, FOOT.x, FOOT.y, FOOT.w);
  footC.v = c;
  return c;
}

/** Her foot at `down` (1: touching), squashed a touch by `press`. */
function drawFoot(ctx: Ctx, down: number, press: number): void {
  if (down <= 0.001) return;
  const off = (1 - down) * -420;
  ctx.save();
  // (squashed a touch at the press: the toes taking the weight)
  ctx.translate(FOOT.x, FOOT.y);
  ctx.scale(1 + press * 0.03, 1 - press * 0.05);
  ctx.translate(-FOOT.x, -FOOT.y);
  ctx.drawImage(footImg(), FOOT_BOX.x, FOOT_BOX.y + off, FOOT_BOX.w, FOOT_BOX.h);
  ctx.restore();
}

// ——— the scene ———

/** How hard his toe presses the stalk aside (1: pressed), with a shiver as he comes near and a spring back when he lets
 *  go. */
function pushAt(t: number): number {
  const shiver = t > T.down1 - 0.5 && t < T.touch ? Math.sin(t * 46) * 0.12 * sstep(T.down1 - 0.5, T.touch, t) : 0;
  if (t < T.touch) return shiver;
  if (t < T.up0) {
    const u = t - T.touch;
    // (pressed, with a give as it takes the weight)
    return 1 - Math.exp(-u * 9) * Math.cos(u * 18) * 0.6;
  }
  const u = t - T.up0;
  return Math.exp(-u * 3.2) * Math.cos(u * 11);
}

/** The clock, its stalk and the foot at a state, at time t (`still`: the still's moment, its seeds at a fixed time). */
function scene(ctx: Ctx, s: State, t: number, still = false): void {
  // the new clock rising after the old one's gone, from below the card
  // (it grows up into its place out of the grass just under it, not from the card's foot)
  const riseOff = (1 - s.rise) * 150;
  const old = s.sink < 1 && (t >= T.touch || still) && t < T.rise0 + 0.4;
  const sinkOff = s.sink * s.sink * 480;
  const push = still ? 1 : pushAt(t);
  // (the evening breeze: a slow lean, and the stalk shivering in it all the time)
  const sway = still ? 0 : Math.sin(t * w(0.7)) * 3 + Math.sin(t * w(1.6) + 1) * 1.2 + Math.sin(t * w(4.7) + 2) * 0.9 + Math.sin(t * w(7.9) + 0.4) * 0.45;
  if (old) {
    // the cursed clock: gold up its stalk, bowing, its seeds going
    const pts = stalkPts(s.droop, sinkOff, push).map(([x, y]) => [x + sway * (1 - y / H) * 0.5, y] as [number, number]);
    // (the touch is about 0.78 of the way up)
    const tk = TOUCH_K;
    stalk(ctx, pts, tk - s.stalkDown * tk, tk + s.stalkUp * (1 - tk));
    const [cx, cy] = headAt(s.droop, sinkOff);
    drawHead(ctx, cx + sway * 0.5, cy, s, t, still);
  }
  if (!old || t >= T.rise0) {
    // the fresh clock
    const off = old ? riseOff : t >= T.rise0 ? riseOff : 0;
    const pts = stalkPts(0, off, 0).map(([x, y]) => [x + sway * (1 - y / H) * 0.5, y] as [number, number]);
    stalk(ctx, pts, 2, 2);
    const [hx, hy] = headAt(0, off);
    const img = headImg('white');
    const b = headBox();
    // (it opens as it rises: from a closed tuft to the full ball)
    const open = still ? 1 : t >= T.rise0 ? 0.25 + 0.75 * sstep(T.rise0 + 0.1, T.rise1, t) : 1;
    ctx.save();
    ctx.translate(hx + sway * 0.5, hy);
    ctx.scale(open, open);
    ctx.globalAlpha = still ? 1 : t >= T.rise0 ? sstep(T.rise0, T.rise0 + 0.5, t) : 1;
    ctx.drawImage(img, -b.w / 2, -b.h / 2, b.w, b.h);
    ctx.restore();
  }
  // her toe over the stalk, pinning it (a shadow where it presses)
  if (s.down > 0.9 && old) {
    const near = sat((s.down - 0.9) / 0.1);
    ctx.fillStyle = rgba('#1a0c08', 0.6 * near);
    ctx.beginPath();
    ctx.ellipse(TOUCH.x - push * 4, TOUCH.y + 7, 17, 6, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // (and her toes' shade on the grass tops behind the stalk, soft)
    ctx.save();
    ctx.translate(FOOT.x - 6, FOOT.y + 12);
    ctx.scale(FOOT.w * 0.55, 9);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    sg.addColorStop(0, rgba('#140806', 0.45 * near));
    sg.addColorStop(1, rgba('#140806', 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawFoot(ctx, s.down, Math.max(0, push) * (s.down > 0.98 ? 1 : 0));
  // the glint at the touch
  if (s.glint > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, TOUCH.x, TOUCH.y, 26, '#ffe6a0', 0.9 * s.glint);
    ctx.strokeStyle = rgba('#fffbe8', 0.8 * s.glint);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      const L = 18 * s.glint + 6;
      ctx.beginPath();
      ctx.moveTo(TOUCH.x + Math.cos(a) * 3, TOUCH.y + Math.sin(a) * 3);
      ctx.lineTo(TOUCH.x + Math.cos(a) * L, TOUCH.y + Math.sin(a) * L);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (!still) flying(ctx, t);
  else flyingAt(ctx, T.gust0 + 0.55, 0.28);
}

/** The meadow's air at the golden hour, all through the loop: pollen and seed fluff drifting left on the breeze (the
 *  way the gold seeds go), rising and sinking a little, lit up gold where they cross the low sun's glow and going dim
 *  away from it; a midge or two dancing over the grass tops. Whole drifts a loop, so it wraps seamlessly. */
function meadowAir(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  const span = W + 60;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const h1 = hashM(i * 1.3);
    const h2 = hashM(i * 2.9);
    const h3 = hashM(i * 4.1);
    // (1 or 2 crossings a loop: the nearer ones quicker)
    const laps = 1 + (i % 3 === 0 ? 1 : 0);
    const x = W + 30 - (((h1 + p * laps) % 1) * span);
    const y = 40 + h2 * 330 + Math.sin(p * TAU * (2 + (i % 3)) + h3 * 6) * (6 + h3 * 8) - Math.sin(p * TAU * laps + h1 * 6) * 10;
    const d = Math.hypot(x - SUN.x, (y - SUN.y) * 1.2);
    const lit = 0.25 + 0.75 * sat(1 - d / 300);
    const tw = 0.6 + 0.4 * Math.sin(t * w(3 + (i % 5)) + h3 * 9);
    const a = lit * tw * (0.5 + h3 * 0.5);
    const r0 = 0.7 + h3 * 1.1;
    ctx.fillStyle = rgba(i % 4 ? '#fff0c0' : '#ffd890', Math.min(1, a));
    ctx.beginPath();
    ctx.arc(x, y, r0, 0, TAU);
    ctx.fill();
    if (h3 > 0.6) glowFast(ctx, x, y, r0 * 4, '#ffc860', 0.25 * a);
  }
  // midges over the grass tops on the right, each on its own little loop
  for (let i = 0; i < 7; i++) {
    const cx = 290 + hashM(i * 7.7) * 230;
    const cy = 320 + hashM(i * 3.3) * 30;
    const k = t * w(2.4 + (i % 3) * 1.3) + i * 1.9;
    const x = cx + Math.sin(k) * (8 + (i % 3) * 3) + Math.sin(k * 2.0 + i) * 3;
    const y = cy + Math.sin(k * 3 + 0.7) * 4 + Math.cos(k + 0.3) * 4;
    glowFast(ctx, x, y, 4, '#ffd890', 0.15);
    ctx.fillStyle = rgba('#fff0c8', 1);
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  ctx.restore();
}

/** The near air's out-of-focus motes: a few soft discs of light drifting across just in front of the lens (live). */
function bokeh(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const h1 = hashM(i * 9.1 + 3);
    const x = W + 60 - (((h1 + p) % 1) * (W + 120));
    const y = 120 + hashM(i * 5.3 + 1) * 380 + Math.sin(p * TAU * 2 + i) * 12;
    const r0 = 6 + hashM(i * 2.2) * 12;
    const a = (0.26 + hashM(i * 4.4) * 0.16) * (0.8 + 0.2 * Math.sin(p * TAU * 3 + i * 2));
    // (a lens's disc of light: a soft glow, a faint brighter rim)
    glowFast(ctx, x, y, r0, '#ffe2a0', a);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffe8b8', a * 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r0 * 0.62, 0, TAU);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** The cursed head at (cx, cy): white, the gold sweeping up over it from its stalk, thinning as the seeds go. */
function drawHead(ctx: Ctx, cx: number, cy: number, s: State, t: number, still: boolean): void {
  const b = headBox();
  const lay = (img: HTMLCanvasElement, a: number) => {
    if (a <= 0.001) return;
    ctx.globalAlpha = a;
    ctx.drawImage(img, cx - b.w / 2, cy - b.h / 2, b.w, b.h);
    ctx.globalAlpha = 1;
  };
  ctx.save();
  // (tipped over a little as the stalk bows)
  ctx.translate(cx, cy);
  ctx.rotate(s.droop * 0.22);
  ctx.translate(-cx, -cy);
  const sweep = s.head;
  // (the white under the gold, its light through the gilt filaments and its halo: once the gold's over it all, it fades
  // out from under it rather than going in one frame)
  lay(headImg('white'), sweep < 1 ? 1 : 1 - sstep(T.head1, T.head1 + 0.6, t));
  if (sweep > 0) {
    // the gold from the stalk's end up over it: a circle growing from its foot
    ctx.save();
    const fy = cy + HEAD.r * 0.95;
    const rr = sweep * HEAD.r * 2.3;
    if (sweep < 1) {
      ctx.beginPath();
      ctx.arc(cx + 6, fy, rr, 0, Math.PI * 2);
      ctx.clip();
    }
    const gone = still ? 0.1 : s.gone;
    lay(headImg('gold'), 1 - gone);
    lay(headImg('bald'), gone);
    ctx.restore();
    // its front, bright where it's turning
    if (sweep < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, HEAD.r * 1.02, 0, Math.PI * 2);
      ctx.clip();
      // (a soft band of light just behind the front, not a line: the seeds catching as they turn)
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(cx + 6, fy, Math.max(0, rr - 16), cx + 6, fy, rr + 3);
      fg.addColorStop(0, rgba('#ffd060', 0));
      fg.addColorStop(0.75, rgba('#ffe8a0', 0.22));
      fg.addColorStop(1, rgba('#fff4d0', 0));
      ctx.fillStyle = fg;
      ctx.fillRect(cx - HEAD.r * 1.1, cy - HEAD.r * 1.1, HEAD.r * 2.2, HEAD.r * 2.2);
      ctx.restore();
    }
  }
  // the gold's glow round it
  if (sweep > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, cx, cy, HEAD.r * 1.4, '#ffc040', 0.1 * sweep * (1 - 0.6 * (still ? 0 : s.gone)));
    ctx.globalCompositeOperation = 'source-over';
  }
  // glints running over the gold
  if (sweep > 0.3 && !still) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const sd = SEEDS[(i * 29 + Math.floor(t * 3 + i) * 7) % SEEDS.length];
      if (sd.d[2] < 0.1) continue;
      const a = Math.max(0, Math.sin(t * w(2.4) + i * 1.9));
      glowFast(ctx, cx + sd.d[0] * HEAD.r * 0.72, cy + sd.d[1] * HEAD.r * 0.72, 5, '#fffbe0', 0.6 * a * (1 - s.gone));
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** The gold seeds the breeze has taken, at time t: off the clock and away left across the sunset, fluttering,
 *  turning, glinting; the far ones smaller and lost in the haze. */
function flying(ctx: Ctx, t: number): void {
  if (t < T.gust0 || t > LOOP) return;
  flyingAt(ctx, t, 1);
}
function flyingAt(ctx: Ctx, t: number, share: number): void {
  const img = seedImg();
  const s = stateAt(t);
  const span = T.gust1 - 0.5 - T.gust0;
  const tip = HEAD.r * 0.7;
  const [cx, cy] = headAt(s.droop);
  ctx.save();
  for (const sd of SEEDS) {
    if (sd.go > share) continue;
    const t0 = T.gust0 + sd.go * span;
    const u = t - t0;
    if (u <= 0) continue;
    const f = sd.fly;
    const x = cx + sd.d[0] * tip + f.vx * u - u * u * 10;
    const y = cy + sd.d[1] * tip + f.vy * u + Math.sin(u * f.flutter * 0.4 + f.ph) * 6 - u * u * 4;
    if (x < -40 || y < -40) continue;
    // (the far ones shrink into the haze, the near ones grow)
    const sc = (0.55 + f.depth * 0.6) * (1 + (f.depth - 0.5) * u * 0.25);
    // (each fades as it goes, and all are gone before the loop comes round)
    const a = sat(u * 4) * sat(1 - (u - 2.2) / 0.8) * sat((LOOP - 0.25 - t) / 0.7) * (0.55 + f.depth * 0.45);
    if (a <= 0.01) continue;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(-0.5 + Math.sin(u * 2 + f.ph) * 0.4 + f.spin * u * 0.3);
    ctx.scale(sc, sc);
    ctx.drawImage(img, -20, -24, 40, 48);
    ctx.restore();
    // (lit through by the low sun: a faint warm haze round its parachute)
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - 6 * sc, 9 * sc, '#ffc860', 0.22 * a);
    ctx.globalCompositeOperation = 'source-over';
    // a glint as it turns to the sun
    const gl = Math.max(0, Math.sin(u * 5 + f.ph * 3)) ** 8;
    if (gl > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, x, y - 6 * sc, 7 * sc, '#fff2c0', 0.8 * gl * a);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
}

// ——— the card ———

const STILL_T = 3.6;
const stillState = (): State => ({ ...stateAt(STILL_T), head: 0.6, droop: 0.6, stalkUp: 1, stalkDown: 0.45, glint: 0 });

export const MIDAS_CURSE_CARD: CardSceneSpec = {
  id: 'midascurse',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 250, y: 214, r: 116 },
  // (the list row: the golden seed head and the foot reaching for it)
  row: { x: 120, y: 90, w: 400, h: 220 },
  budget: 5 * 1048576,
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: CREST + 24 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'meadow', depth: 0.8, box: { x: 0, y: CREST - 60, w: W, h: H - CREST + 60 }, draw: (ctx, r) => farMeadow(ctx, r) },
    {
      // the moment, for the still (live, the top drawing plays it)
      id: 'moment',
      stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw: (ctx) => scene(ctx, stillState(), STILL_T, true),
    },
    { id: 'near', depth: 0.2, motion: 'sprite', box: { x: 0, y: 300, w: W, h: H - 300 }, draw: (ctx, r) => nearGrass(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffc890', 0.05, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.42, '#140a10', 0.5),
};

registerCardScene(MIDAS_CURSE_CARD, (k) => {
  const still = k.sprite('moment');
  const near = k.sprite('near');
  const nearI = k.image('near');
  let t = 0;
  let lean = 0;
  return {
    loop: LOOP,
    *prepare() {
      headImg('white');
      yield;
      headImg('gold');
      yield;
      headImg('bald');
      yield;
      seedImg();
      yield* footSteps();
    },
    update(_dt, time) {
      // (the still's moment and the near grass the stack would draw: live, the top drawing lays the grass over the clock)
      still.visible = k.calm;
      near.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      // the near grass stirring, the gust pressing it over
      const gust = sstep(T.gust0 - 0.3, T.gust0 + 0.6, t) * (1 - sstep(T.gust1 - 1, T.gust1 + 0.4, t));
      lean = Math.sin(t * w(0.9)) * 0.012 + Math.sin(t * w(2.1) + 1) * 0.004 - gust * 0.02;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      meadowAir(ctx, t);
      scene(ctx, stateAt(t), t);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.2));
      ctx.translate(W / 2, H);
      ctx.rotate(lean);
      ctx.translate(-W / 2, -H);
      ctx.drawImage(nearI.img, nearI.box.x, nearI.box.y, nearI.box.w, nearI.box.h);
      bokeh(ctx, t);
      ctx.restore();
    },
  };
});
