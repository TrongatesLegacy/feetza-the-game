// Sizzle Plate's card (Rare: a still and one idle beat; the Rare gate, SZ2, the lava field). A field of black ropy
// lava under a smoky rose dusk, a far volcano breathing a plume on the horizon: across it runs a trail of glowing
// footprints, one foot's, hop after hop, winding up from right under us (the oldest, cooled to a dull red in the rock)
// to the newest, white-hot and steaming, where Pedicure Patty hops on far off, small against the dusk. Every few
// seconds she hops again: up off the rock and down, and the newest print flares and puffs up a gout of steam.
//
// Far to near: the sky, the volcano, the lava field and its prints (painted once); Patty (a sprite that hops). Live: the
// beat (the flare and the puff), and the ambient all loop (heat shimmer over the field, the trail breathing, steam,
// sparks and sputters off the warm prints, the volcano's plume).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, farFoot, litFoot } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { skyFill } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The horizon. */
const HY = 118;
/** The prints, oldest (nearest) first: their place and their size across (the newest, last, is the hottest). */
const PRINTS: { x: number; y: number; s: number }[] = [
  { x: 150, y: 282, s: 92 },
  { x: 262, y: 246, s: 74 },
  { x: 190, y: 214, s: 60 },
  { x: 272, y: 191, s: 49 },
  { x: 226, y: 173, s: 40 },
  { x: 288, y: 160, s: 33 },
  { x: 256, y: 149, s: 27 },
];
/** Pedicure Patty, hopping on from the newest print. */
const PATTY = { id: 'patty', x: 322, y: 150, w: 66 };
const NEW = PRINTS[PRINTS.length - 1];

/** The dusk behind her, the rock's glow under her. */
const DUSK: FootLight = {
  key: { from: [-0.6, -0.6], lit: '#ffd8c8', shade: '#6a4a6a' },
  wash: '#f4e0e8',
  bounce: { col: '#ff7a2a', a: 0.6, h: 0.45 },
  rims: [{ from: [0.8, -0.4], col: '#ffb0a0', a: 0.8, w: 1.6 }],
};

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HY + 6 }, [
    [0, '#2a2440'],
    [0.5, '#6a3a5a'],
    [0.85, '#c8607a'],
    [1, '#f0a088'],
  ]);
  // smoke banks low across the sky, lit rose underneath
  softly(ctx, { x: 0, y: 0, w: W, h: HY }, (g) => {
    for (let i = 0; i < 26; i++) {
      const x = r() * W;
      const y = 20 + r() * 70;
      g.fillStyle = rgba('#3a2a3a', 0.25);
      g.beginPath();
      g.ellipse(x, y, 50 + r() * 60, 10 + r() * 10, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = rgba('#ff9a88', 0.12);
      g.beginPath();
      g.ellipse(x, y + 6, 40 + r() * 40, 5, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, 0.3);
  // the far volcano: a dark cone on the horizon, a red glow in its crater, its plume leaning off right
  softly(ctx, { x: 360, y: 0, w: 200, h: HY }, (g) => {
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      g.fillStyle = rgba('#4a3040', 0.35 * (1 - t * 0.5));
      g.beginPath();
      g.arc(452 + t * 90, 62 - t * 60, 12 + t * 26, 0, Math.PI * 2);
      g.fill();
    }
  }, 0.35);
  solid(ctx, (p) => {
    p.moveTo(380, HY + 2);
    p.lineTo(440, 66);
    p.lineTo(466, 66);
    p.lineTo(540, HY + 2);
    p.closePath();
  }, { x: 380, y: 66, w: 160, h: HY - 64 }, 'stone', '#3a2a38', { line: CARD_LINE * 0.6, depth: 0.6 });
  glowFast(ctx, 453, 66, 26, '#ff5a2a', 0.7);
  // a thread of lava down its flank
  ctx.strokeStyle = rgba('#ff6a2a', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(448, 68);
  ctx.quadraticCurveTo(440, 90, 430, HY);
  ctx.stroke();
}

/** The lava field: black ropy pahoehoe in perspective, its folds lit faintly by the dusk on top, a few glowing seams. */
function field(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HY, 0, H);
  g.addColorStop(0, '#3a2a34');
  g.addColorStop(0.3, '#1e161c');
  g.addColorStop(1, '#141012');
  ctx.fillStyle = g;
  ctx.fillRect(0, HY, W, H - HY);
  // far ridges of rock along the horizon
  ctx.fillStyle = '#2a2028';
  ctx.beginPath();
  ctx.moveTo(0, HY + 4);
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, HY - 2 - Math.abs(Math.sin(x * 0.03)) * 6 - r() * 2);
  ctx.lineTo(W, HY + 6);
  ctx.closePath();
  ctx.fill();
  // the ropes: curved folds lying across the flow, smaller and closer further off, their tops catching the sky
  for (let i = 0; i < 140; i++) {
    const t = r();
    const y = HY + 4 + t ** 1.6 * (H - HY);
    const k = (y - HY) / (H - HY);
    const x = r() * W;
    const w = 8 + k * 50;
    const h = 2 + k * 8;
    ctx.strokeStyle = rgba('#0a0608', 0.7);
    ctx.lineWidth = 1 + k * 2;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, (r() - 0.5) * 0.3, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = rgba('#a87a90', 0.18 + (1 - k) * 0.12);
    ctx.lineWidth = 0.8 + k;
    ctx.beginPath();
    ctx.ellipse(x, y - 1.5, w * 0.9, h, (r() - 0.5) * 0.3, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // glowing seams: thin cracks with lava in them
  for (let i = 0; i < 9; i++) {
    let x = r() * W;
    let y = HY + 10 + r() ** 1.4 * (H - HY - 20);
    const k = (y - HY) / (H - HY);
    ctx.strokeStyle = rgba('#ff5a1a', 0.55);
    ctx.lineWidth = 0.8 + k * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 5; j++) {
      x += (r() - 0.3) * 30 * (0.4 + k);
      y += (r() - 0.5) * 6 * (0.4 + k);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // the dusk's sheen on the glassy rock near the horizon
  const sg = ctx.createLinearGradient(0, HY, 0, HY + 60);
  sg.addColorStop(0, rgba('#e8909a', 0.3));
  sg.addColorStop(1, rgba('#e8909a', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, HY, W, 60);
  // the prints, oldest first
  PRINTS.forEach((p, i) => print(ctx, r, p.x, p.y, p.s, (i + 1) / PRINTS.length, i % 2 === 1));
}

/** One footprint burned into the rock, `s` across, seen in perspective; `heat` 0 cold … 1 the newest: white-gold at
 *  its heart, orange, cooling to a dull red in the black. A wisp of steam off the warm ones. */
function print(ctx: Ctx, r: R, x: number, y: number, s: number, heat: number, flip: boolean): void {
  const col = heat > 0.85 ? '#ffe8a0' : heat > 0.6 ? '#ffa040' : heat > 0.35 ? '#ff6a2a' : '#c8301a';
  const a = 0.35 + heat * 0.65;
  glowFast(ctx, x, y, s * (0.9 + heat * 0.6), col, 0.25 + heat * 0.35);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -1 : 1, 0.5);
  // the sole: heel, the outer edge, the ball (a single shape), then five toes
  const sole = new Path2D();
  sole.ellipse(0, s * 0.42, s * 0.2, s * 0.22, 0, 0, Math.PI * 2);
  sole.ellipse(-s * 0.02, -s * 0.05, s * 0.3, s * 0.24, 0, 0, Math.PI * 2);
  sole.moveTo(s * 0.16, s * 0.42);
  sole.quadraticCurveTo(s * 0.26, s * 0.15, s * 0.26, -s * 0.05);
  sole.lineTo(-s * 0.1, -s * 0.02);
  sole.lineTo(-s * 0.06, s * 0.4);
  sole.closePath();
  const toes: [number, number, number][] = [
    [-s * 0.2, -s * 0.46, s * 0.1],
    [-s * 0.02, -s * 0.5, s * 0.072],
    [s * 0.12, -s * 0.47, s * 0.064],
    [s * 0.24, -s * 0.4, s * 0.056],
    [s * 0.33, -s * 0.3, s * 0.05],
  ];
  const draw = (k: number, c: string, al: number) => {
    ctx.save();
    ctx.scale(k, k);
    ctx.fillStyle = rgba(c, al);
    ctx.fill(sole, 'nonzero');
    for (const [tx, ty, tr] of toes) {
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  // its scorched rim, its glow, a hotter heart
  draw(1.06, '#0a0404', 0.7);
  draw(1, col, a);
  draw(0.72, mix(col, '#fff8d8', 0.5), a * heat);
  ctx.restore();
  // (its steam is the still's own layer, printSteam: live it rises; its draws kept, so the rest is as it was)
  if (heat > 0.3) for (let i = 0; i < 3; i++) r();
}

/** Steam rising off a warmer print, as the still holds it (live it rises and curls: sizzleAmbient). */
function printSteam(ctx: Ctx, x: number, y: number, s: number, heat: number, seed: number): void {
  if (heat > 0.3) {
    for (let i = 0; i < 3; i++) {
      const sx = x + (h01(seed, i) - 0.5) * s * 0.5;
      ctx.strokeStyle = rgba('#f0d8d8', 0.2 * heat);
      ctx.lineWidth = 1 + s * 0.05;
      ctx.beginPath();
      ctx.moveTo(sx, y - 2);
      ctx.bezierCurveTo(sx - s * 0.2, y - s * 0.4, sx + s * 0.2, y - s * 0.6, sx, y - s * (0.8 + heat * 0.4));
      ctx.stroke();
    }
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  field(ctx, r);
}

/** Patty, hopping on: one foot lifted off the rock, the rock's glow under her. */
function patty(ctx: Ctx): void {
  // the rock under her glowing from her hot sole
  glowFast(ctx, PATTY.x, PATTY.y, PATTY.w * 0.7, '#ff7a30', 0.5);
  groundShadow(ctx, PATTY.x, PATTY.y + 1, PATTY.w * 0.4, 3, 0.6, '#000000');
  const f = litFoot(PATTY.id, STANCES.awe.pose, PATTY.w, farFoot(DUSK, { leg: 90, shin: '#6a4a6a', a: 0.3 }));
  drawLitFoot(ctx, f, { tilt: 0.06, sx: 1, sy: 1, lift: 0 }, PATTY.x, PATTY.y, PATTY.w);
}

const TAU = Math.PI * 2;
/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand). */
function h01(i: number, j: number): number {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** A wisp's stroke: faint at its root, fading out at its top, in soft bands that run up it as `ph` grows (a whole
 *  band each 1 of `ph`, so whole numbers a loop come round seamlessly). */
function wispGrad(ctx: Ctx, y0: number, y1: number, col: string, a: number, ph: number, nb = 3): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let j = 0; j <= 16; j++) {
    const o = j / 16;
    const env = sat(o / 0.15) * (1 - o) ** 1.2;
    const band = 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(TAU * (o * nb - ph)));
    g.addColorStop(o, rgba(col, a * env * band));
  }
  return g;
}
/** Where the prints' steam rises (the still's steam layer). */
const STEAM_BOX = { x: 150, y: 100, w: 180, h: 160 };
/** A soft round puff (a radial fade, squashed to `sq` tall). */
function softPuff(ctx: Ctx, x: number, y: number, r: number, sq: number, col: string, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, sq);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.55, rgba(col, a * 0.7));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}
/** The far volcano's crater, where its plume comes out. */
const CRATER = { x: 453, y: 66 };

/** The heat shimmer's band: from the horizon's far air (strongest at the skyline, where the bending shows most) down
 *  the whole lava field, in strips SHIM.strip tall; round Patty (PATTY_GAP, faded at its sides) the strips skip her, so
 *  she is never bent. */
const SHIM = { y0: 98, y1: H, strip: 3 };
const PATTY_GAP = { x0: 284, x1: 360, y1: 168, feather: 14 };
/** How much the air bends at y (card units sideways, at most). */
const shimAmp = (y: number): number => 1.7 * Math.exp(-(((y - HY) / 12) ** 2)) + 2.3 * sat((y - 140) / 40);
/** The shimmer's copy of the band (device pixels; the one scratch canvas, sized to the card on screen). */
let shimCanvas: HTMLCanvasElement | null = null;

/** Heat shimmer: the scene as drawn so far (the world and Patty), its band copied once and laid back over itself in
 *  thin strips, each nudged sideways by waves rising through it (whole cycles a loop: seamless at the loop point). The
 *  air over the hot rock bends the skyline, the far volcano's foot, the ropy lava and the prints' edges. */
function shimmer(ctx: Ctx, p: number, calm: boolean): void {
  const m = ctx.getTransform();
  const sx = Math.max(0, Math.round(m.e));
  const sy = Math.max(0, Math.round(m.d * SHIM.y0 + m.f));
  const sw = Math.min(ctx.canvas.width - sx, Math.round(m.a * W));
  const sh = Math.min(ctx.canvas.height - sy, Math.round(m.d * (SHIM.y1 - SHIM.y0)));
  if (sw < 2 || sh < 2) return;
  shimCanvas ??= document.createElement('canvas');
  if (shimCanvas.width !== sw || shimCanvas.height !== sh) {
    shimCanvas.width = sw;
    shimCanvas.height = sh;
  }
  const g = shimCanvas.getContext('2d')!;
  g.clearRect(0, 0, sw, sh);
  g.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  const ky = sh / (SHIM.y1 - SHIM.y0);
  const kx = sw / W;
  const calmK = calm ? 0.4 : 1;
  const G = PATTY_GAP;
  /** A piece of a strip: x0…x1 nudged dx, at alpha a. */
  const piece = (y: number, x0: number, x1: number, dx: number, a: number) => {
    ctx.globalAlpha = a;
    ctx.drawImage(shimCanvas!, x0 * kx, (y - SHIM.y0) * ky, (x1 - x0) * kx, SHIM.strip * ky, x0 + dx, y, x1 - x0, SHIM.strip);
  };
  ctx.save();
  for (let y = SHIM.y0; y < SHIM.y1; y += SHIM.strip) {
    const A = shimAmp(y + SHIM.strip / 2) * calmK;
    if (A < 0.15) continue;
    const dx = A * (0.62 * Math.sin(TAU * 3 * p + y * 0.21) + 0.38 * Math.sin(TAU * 5 * p - y * 0.47 + 1.3));
    if (y + SHIM.strip <= G.y1) {
      // (round Patty: the strip in two, each faded towards her in three steps)
      const f = G.feather / 3;
      piece(y, 0, G.x0 - G.feather, dx, 1);
      piece(y, G.x1 + G.feather, W, dx, 1);
      for (let j = 0; j < 3; j++) {
        piece(y, G.x0 - G.feather + j * f, G.x0 - G.feather + (j + 1) * f, dx, 0.75 - j * 0.25);
        piece(y, G.x1 + G.feather - (j + 1) * f, G.x1 + G.feather - j * f, dx, 0.75 - j * 0.25);
      }
    } else piece(y, 0, W, dx, 1);
  }
  ctx.restore();
}

/** The sputters: the warm prints spit molten drops now and then, a little flare and a few bright beads arcing up and
 *  falling back (each at its own moment of the loop, so the trail is never quiet). */
interface Sputter {
  x: number;
  y: number;
  s: number;
  at: number;
  drops: { vx: number; vy: number; r: number }[];
}
const SPUTTER_DUR = 0.13;
function sputters(n: number): Sputter[] {
  const warm = PRINTS.slice(-4);
  return Array.from({ length: n }, (_, i) => {
    const q = warm[(i * 3 + 1) % warm.length];
    return {
      x: q.x + (h01(i, 121) - 0.5) * q.s * 0.4,
      y: q.y - 1,
      s: q.s,
      at: (i + 0.3 * h01(i, 122)) / n,
      drops: Array.from({ length: 4 + Math.floor(h01(i, 123) * 3) }, (_, j) => ({ vx: (h01(i * 7 + j, 124) - 0.5) * 1.6, vy: 0.55 + h01(i * 7 + j, 125) * 0.6, r: 1 + h01(i * 7 + j, 126) * 0.9 })),
    };
  });
}
function sputter(ctx: Ctx, sp: Sputter, p: number): void {
  const f = (((p - sp.at) % 1) + 1) % 1 / SPUTTER_DUR;
  if (f >= 1) return;
  const k = 0.6 + sp.s / 60;
  // the flare at the print: up fast, down slower
  const fl = f < 0.12 ? f / 0.12 : (1 - f) / 0.88;
  glowFast(ctx, sp.x, sp.y, 14 * k, '#ffb050', 0.6 * fl ** 1.5);
  glowFast(ctx, sp.x, sp.y - 1, 5 * k, '#fff0c0', 0.7 * fl ** 2);
  for (const d of sp.drops) {
    // (an arc: up and out, falling back by the end)
    const x = sp.x + d.vx * f * 16 * k;
    const y = sp.y - (d.vy * f - 0.9 * d.vy * f * f) * 44 * k;
    const a = sat(f / 0.08) * (1 - f) ** 0.7;
    glowFast(ctx, x, y, 4 + d.r * 3.5, '#ff7a20', 0.6 * a);
    ctx.fillStyle = rgba(mix('#ffd070', '#fff6d8', 1 - f), a);
    ctx.beginPath();
    ctx.arc(x, y, d.r * k * 0.8, 0, TAU);
    ctx.fill();
  }
}

/** The ambient (all loop, under the beat): heat shimmer bending the field over the hot rock; the trail's heat breathing,
 *  a slow wave of it running down from the newest print to the oldest; steam rising and curling off the warm prints;
 *  sparks lifting off the hottest, and the warm prints sputtering molten drops in turn; and far off, the volcano's
 *  crater pulsing, its lava thread glowing with it, its plume rolling up and away to the right. */
function sizzleAmbient(k: CardLive) {
  const warm = PRINTS.map((p, i) => ({ ...p, heat: (i + 1) / PRINTS.length, i })).filter((p) => p.heat > 0.3);
  const wisps = warm.flatMap((p) => [0, 1, 2].slice(0, k.calm ? 1 : 3).map((j) => ({ p, sx: p.x + (h01(p.i, j) - 0.5) * p.s * 0.5, ph: h01(p.i * 3 + j, 51) })));
  const NS = k.calm ? 8 : 22;
  const sparks = Array.from({ length: NS }, (_, i) => {
    // (off the hotter prints mostly: the newest three)
    const p = warm[warm.length - 1 - Math.floor(h01(i, 61) ** 1.6 * warm.length)];
    return { x: p.x + (h01(i, 62) - 0.5) * p.s * 0.5, y: p.y - 1, up: p.s * (0.7 + h01(i, 63) * 0.9), c: 1 + Math.floor(h01(i, 64) * 2), ph: h01(i, 65), sw: 1 + Math.floor(h01(i, 66) * 3), sz: 0.6 + p.s / 60 + h01(i, 67) * 0.5 };
  });
  const NP = k.calm ? 4 : 8;
  const plume = Array.from({ length: NP }, (_, i) => ({ ph: i / NP + 0.04 * h01(i, 71), w: 0.7 + h01(i, 72) * 0.5, lean: 0.85 + h01(i, 73) * 0.3 }));
  const sps = sputters(k.calm ? 3 : 7);
  return {
    draw(ctx: Ctx, p: number) {
      // the air over the hot rock shimmering (first: it bends the field and Patty's shadow, never what's drawn after)
      shimmer(ctx, p, k.calm);
      // far off: the volcano's plume rolling up out of the crater and drifting away right, swelling as it thins
      for (const q of plume) {
        const f = (p + q.ph) % 1;
        const a = sat(f / 0.15) * (1 - f) ** 1.3;
        const x = CRATER.x + 4 + f * 92 * q.lean;
        const y = CRATER.y - 4 - f * 58 + Math.sin(TAU * (p + q.ph)) * 2;
        const r = (12 + f * 28) * q.w;
        softPuff(ctx, x, y, r, 0.62, '#4a2c3c', 0.85 * a);
        // (lit from under by the crater, rose by the dusk)
        softPuff(ctx, x - r * 0.1, y + r * 0.25, r * 0.7, 0.4, mix('#ff6a3a', '#e8909a', sat(f * 2)), 0.28 * a);
      }
      // the crater breathing, and the lava thread down its flank with it
      const cb = 0.5 + 0.5 * Math.sin(TAU * 2 * p) * 0.7 + 0.15 * Math.sin(TAU * 5 * p);
      glowFast(ctx, CRATER.x, CRATER.y, 22 + 8 * cb, '#ff5a2a', 0.18 + 0.3 * cb);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ff8a3a', 0.25 * cb);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(448, 68);
      ctx.quadraticCurveTo(440, 90, 430, HY);
      ctx.stroke();
      ctx.restore();
      // the trail's heat breathing: a slow wave down it, newest first
      PRINTS.forEach((q, i) => {
        const heat = (i + 1) / PRINTS.length;
        const b = 0.5 + 0.5 * Math.sin(TAU * (2 * p + (PRINTS.length - i) * 0.11));
        const col = heat > 0.85 ? '#ffe8a0' : heat > 0.6 ? '#ffa040' : heat > 0.35 ? '#ff6a2a' : '#c8301a';
        glowFast(ctx, q.x, q.y, q.s * (0.55 + heat * 0.3), col, (0.08 + 0.14 * heat) * b);
      });
      // steam off the warm prints, rising and curling, its dashes running up it
      ctx.save();
      ctx.lineCap = 'round';
      for (const w of wisps) {
        const { y, s, heat } = w.p;
        const top = y - s * (0.8 + heat * 0.4);
        const sw = Math.sin(TAU * (p + w.ph)) * s * 0.14;
        ctx.strokeStyle = wispGrad(ctx, y, top, '#f0d8d8', 0.9 * heat, 3 * p + w.ph);
        ctx.lineWidth = 1.8 + s * 0.08;
        ctx.beginPath();
        ctx.moveTo(w.sx, y - 2);
        ctx.bezierCurveTo(w.sx - s * 0.2 + sw, y - s * 0.4, w.sx + s * 0.2 - sw, y - s * 0.6, w.sx + sw * 1.3, top);
        ctx.stroke();
      }
      ctx.restore();
      // sparks lifting off the hottest prints
      for (const e of sparks) {
        const f = (e.ph + e.c * p) % 1;
        const a = sat(f / 0.1) * sat((1 - f) / 0.5);
        if (a < 0.01) continue;
        const x = e.x + Math.sin(TAU * (e.sw * p + e.ph)) * 3 * f;
        const y = e.y - e.up * f;
        glowFast(ctx, x, y, 2 + e.sz * 2.4, '#ff6a1a', 0.55 * a);
        ctx.fillStyle = rgba(mix('#ff8a30', '#fff0c0', 1 - f), a);
        ctx.beginPath();
        ctx.arc(x, y, e.sz * 0.5, 0, TAU);
        ctx.fill();
      }
      // the warm prints sputtering, each in its turn
      for (const sp of sps) sputter(ctx, sp, p);
    },
  };
}

export const SIZZLE_CARD: CardSceneSpec = {
  id: 'sizzle',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 170, r: 110 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    // the steam off the warm prints as the still holds it (live it rises: sizzleAmbient)
    { id: 'steam', motion: 'sprite', stillOnly: true, box: STEAM_BOX, draw: (ctx) => PRINTS.forEach((p, i) => printSteam(ctx, p.x, p.y, p.s, (i + 1) / PRINTS.length, i)) },
    { id: 'patty', motion: 'sprite', box: { x: PATTY.x - 50, y: 20, w: 100, h: 136 }, draw: (ctx) => patty(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0f0', 0.03, { warm: '#ffa070', cool: '#604070', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#08040a', 0.55),
};

registerCardScene(
  SIZZLE_CARD,
  rareLive({
    loop: 5,
    at: 2.4,
    dur: 1.6,
    sprites: { patty: 1 },
    ambient: sizzleAmbient,
    setup(k) {
      const s = k.sprite('patty');
      s.pivot = [PATTY.x, PATTY.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // a crouch, a hop up off the hot rock, the landing's squash
          const pre = u < 0.12 ? bump(u / 0.12, 0.5) : 0;
          const v = Math.max(0, (u - 0.12) / 0.5);
          s.y = -bump(Math.min(1, v), 0.45) * 26;
          squash(s, u < 0.12 ? pre * 0.8 : u < 0.62 ? -bump(Math.min(1, v), 0.3) * 0.5 : spring((u - 0.62) / 0.38, 3, 0.05), 0.12);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0.55) return;
          // as she lands: the newest print flares, a gout of steam puffs up off it and drifts
          const v = (u - 0.55) / 0.45;
          const f = bump(v, 0.15);
          glowFast(ctx, NEW.x, NEW.y, 60 * f, '#ffc060', 0.8 * f);
          glowFast(ctx, NEW.x, NEW.y, 16 * f, '#ffffff', f);
          for (let i = 0; i < 7; i++) {
            const a = -Math.PI / 2 + (i - 3) * 0.32;
            const d = 6 + Math.sqrt(v) * 34 * (0.6 + (i % 3) * 0.2);
            const x = NEW.x + Math.cos(a) * d * 0.9 + v * 10;
            const y = NEW.y - 4 + Math.sin(a) * d;
            const sz = 5 + Math.sqrt(v) * 11;
            const fa = (1 - v) * Math.min(1, v / 0.08);
            ctx.fillStyle = rgba('#a89098', 0.5 * fa);
            ctx.beginPath();
            ctx.arc(x, y + 1, sz, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = rgba('#f8e8e8', 0.85 * fa);
            ctx.beginPath();
            ctx.arc(x - sz * 0.15, y - sz * 0.15, sz * 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
        },
      };
    },
  }),
);
