// Golden God's card (Legendary: full art, layered, tilting): the Colossus of the harbour (run 14's concept gate, GG2).
// A bright morning at a harbour's mouth, seen from the water inside it: a colossal statue of a foot in gold stands
// astride the mouth, one foot on each mole's head, its legs going up out of the card, the sea and the horizon seen
// through the arch between them. Big sailing ships come in from the sea under it one after another; as each passes
// between the feet a sailor tosses a coin over the side for luck, and the water glitters where it goes in. Gold only on
// the colossus and the coins' glints. Far to near: the sky and the far coast (depth 1), the sea (0.9), the moles and
// the colossus's reflection (0.6), the colossus on its pedestals (0.5), the ships, the gulls and the glitter (the top drawing).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, litFoot } from '../../art/scene/litFoot';
import { reflect } from '../../art/scene/mirror';
import { surface } from '../../art/scene/paint';
import { cloud, farLand } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { coin } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('goldengod');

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

/** The horizon; the moles' top and their foot in the water (the mouth's distance); the sun. */
const HZ = 236;
const MOLE_TOP = 252;
const MOLE_FOOT = 268;
const SUN = { x: 96, y: 54 };
/** The colossus: its two feet on their pedestals (the sole's middle), how wide each foot is; the mouth between them. */
const FEET = [
  { x: 150, flip: false, tilt: 0.09 },
  { x: 410, flip: true, tilt: -0.09 },
];
const FOOT_W = 178;
const SOLE_Y = 240;
const PED = { w: 196, top: 240 };
const MOUTH = { x0: 238, x1: 322 };

// ——— the sky, the far coast, the sea ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#3a86d8');
  g.addColorStop(0.55, '#78b4ea');
  g.addColorStop(1, '#d4ecf8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 2);
  // the morning sun high on the left, a soft bloom round it (no rays)
  glowFast(ctx, SUN.x, SUN.y, 150, '#fffbe8', 0.45);
  glowFast(ctx, SUN.x, SUN.y, 46, '#ffffff', 0.9);
  ctx.fillStyle = '#fffef8';
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, 15, 0, TAU);
  ctx.fill();
  // fair-weather cumulus over the sea, lit from the sun's side
  const cl = { lit: '#ffffff', body: '#e8f0f8', shadow: '#9ab0cc', sunX: SUN.x, sunY: SUN.y, rim: 0.4 };
  cloud(ctx, r, 470, 196, 150, 60, { ...cl, depth: 0.5 });
  cloud(ctx, r, 300, 214, 110, 34, { ...cl, depth: 0.7, a: 0.9 });
  cloud(ctx, r, 60, 206, 120, 40, { ...cl, depth: 0.6, a: 0.85 });
  cloud(ctx, r, 520, 120, 90, 26, { ...cl, kind: 'stratus', a: 0.6 });
  // the far coast: a headland on each side, hazy blue-green, a white town on the right one
  const air = { color: '#bcd8ee', far: 0.85 };
  farLand(ctx, [[0, HZ - 22], [40, HZ - 26], [90, HZ - 16], [140, HZ - 6], [170, HZ]], HZ, '#4a6a5a', 0.75, air, '#fff6d8', 0.35);
  farLand(ctx, [[380, HZ], [430, HZ - 12], [480, HZ - 20], [530, HZ - 18], [W, HZ - 24]], HZ, '#4a6a5a', 0.7, air, '#fff6d8', 0.35);
  for (let i = 0; i < 18; i++) {
    const x = 452 + r() * 90;
    const y = HZ - 6 - r() * 10;
    ctx.fillStyle = rgba(r() < 0.7 ? '#f4f0e8' : '#d8a080', 0.7);
    ctx.fillRect(x, y, 2 + r() * 3, 2 + r() * 2);
  }
}

/** The sea from the horizon in to us: pale where it mirrors the sky far off, deep blue in the middle, clear and green
 *  over the harbour's sand near us; the sun's glitter path down the left; little waves, bigger near us. */
function sea(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, '#9cc8e4');
  g.addColorStop(0.08, '#3a7ab8');
  g.addColorStop(0.35, '#1e5a96');
  g.addColorStop(0.7, '#1a6a86');
  g.addColorStop(1, '#0e4a5e');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ, W, H - HZ);
  // the waves: short strokes, lit tops and shaded troughs, growing as they come near
  for (let i = 0; i < 900; i++) {
    const k = r() ** 1.6;
    const y = HZ + 2 + k * (H - HZ);
    const z = (y - HZ) / (H - HZ);
    const len = 3 + z * 30 + r() * z * 20;
    const x = r() * (W + 40) - 20;
    const lit = r() < 0.5;
    ctx.fillStyle = rgba(lit ? '#cfe8f8' : '#0a2a4a', (lit ? 0.18 : 0.14) * (0.5 + z));
    ctx.fillRect(x, y, len, 0.6 + z * 2.2);
  }
  // the sun's glitter down the left
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 160; i++) {
    const y = HZ + 2 + r() ** 1.4 * (H - HZ) * 0.8;
    const sp = 12 + (y - HZ) * 0.45;
    const x = SUN.x + (r() + r() - 1) * sp;
    ctx.fillStyle = rgba('#fffbe8', 0.15 + r() * 0.35);
    ctx.fillRect(x, y, 2 + r() * 6, 0.9);
  }
  ctx.restore();
}

// ——— the moles ———

/** The two moles: breakwaters of big squared blocks running in from the sides to the mouth, a round bastion at each
 *  head (the pedestals the feet stand on), waves breaking white along their feet. */
function moles(ctx: Ctx, r: R): void {
  const stone = '#c8b490';
  const blocks = (x0: number, x1: number) => {
    const box = { x: x0, y: MOLE_TOP, w: x1 - x0, h: MOLE_FOOT - MOLE_TOP + 4 };
    surface(ctx, r, box, stone, { warm: '#f0dcb0', cool: '#6a7a8a', cells: 3, mottle: 0.4, strokes: 0.2, grain: 0.3, seed: 23 });
    // the courses and the blocks, each its own tone, the sun on their tops and left faces
    for (const [y0, y1] of [
      [MOLE_TOP, MOLE_TOP + 7],
      [MOLE_TOP + 7, MOLE_FOOT + 4],
    ]) {
      let x = x0 - r() * 20;
      while (x < x1) {
        const bw = 14 + r() * 12;
        ctx.fillStyle = rgba(r() < 0.5 ? '#fff4d8' : '#4a5060', 0.08 + r() * 0.12);
        ctx.fillRect(x, y0, bw, y1 - y0);
        ctx.fillStyle = rgba('#3a3a44', 0.6);
        ctx.fillRect(x, y0, 0.8, y1 - y0);
        x += bw;
      }
      ctx.fillStyle = rgba('#3a3a44', 0.5);
      ctx.fillRect(x0, y1 - 0.6, x1 - x0, 0.9);
    }
    ctx.fillStyle = rgba('#fff8e0', 0.55);
    ctx.fillRect(x0, MOLE_TOP, x1 - x0, 1.2);
    // weed and wet along the waterline
    ctx.fillStyle = rgba('#2a4a3a', 0.45);
    ctx.fillRect(x0, MOLE_FOOT - 2, x1 - x0, 3);
  };
  blocks(-10, FEET[0].x - 40);
  blocks(FEET[1].x + 40, W + 10);
  // the pedestals: round drums of dressed stone at the mole heads, a moulded cap, the sun on their left
  for (const f of FEET) {
    const x0 = f.x - PED.w / 2;
    const box = { x: x0, y: PED.top, w: PED.w, h: MOLE_FOOT + 6 - PED.top };
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, PED.top + 3, PED.w, MOLE_FOOT + 6 - PED.top);
    ctx.ellipse(f.x, PED.top + 3, PED.w / 2, 5, 0, 0, TAU);
    ctx.clip();
    surface(ctx, r, box, '#d8c8a4', { warm: '#fff0c8', cool: '#7a8494', cells: 3, mottle: 0.35, strokes: 0.2, grain: 0.3, seed: 29 });
    texture(ctx, 'stone', 'alpha', box, { scale: 60, alpha: 0.45 });
    bump(ctx, 'stone', 'alpha', box, { scale: 60, alpha: 0.35, light: [-0.7, -0.7] });
    const sg = ctx.createLinearGradient(x0, 0, x0 + PED.w, 0);
    sg.addColorStop(0, rgba('#fffbe8', 0.25));
    sg.addColorStop(0.35, rgba('#fffbe8', 0));
    sg.addColorStop(0.75, rgba('#2a3444', 0.2));
    sg.addColorStop(1, rgba('#2a3444', 0.55));
    ctx.fillStyle = sg;
    ctx.fillRect(x0, PED.top, PED.w, MOLE_FOOT + 6 - PED.top);
    ctx.strokeStyle = rgba('#4a4a54', 0.45);
    ctx.lineWidth = 0.8;
    for (let y = PED.top + 9; y < MOLE_FOOT + 4; y += 7) {
      ctx.beginPath();
      ctx.ellipse(f.x, y, PED.w / 2, 5, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();
    // its cap: a lit lip
    ctx.strokeStyle = rgba('#fff8e0', 0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(f.x, PED.top + 3, PED.w / 2, 5, 0, Math.PI * 0.05, Math.PI * 0.95);
    ctx.stroke();
  }
  // the surf along their feet
  ctx.fillStyle = rgba('#ffffff', 0.7);
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    if (x > MOUTH.x0 && x < MOUTH.x1) continue;
    ctx.beginPath();
    ctx.ellipse(x, MOLE_FOOT + 2 + r() * 2, 3 + r() * 8, 1 + r() * 1.4, 0, 0, TAU);
    ctx.fill();
  }
}

// ——— the colossus ———

/** The morning sun from the upper left on the gold, the sea's blue up into its shade. */
const GOLD_LIGHT: FootLight = {
  key: { from: [-0.75, -0.6], lit: '#fffaf0', shade: '#8a6438' },
  bounce: { col: '#8ac8e8', a: 0.25, h: 0.35 },
  rims: [
    { from: [-1, -0.4], col: '#ffffff', w: 4, soft: 1.5, a: 0.8 },
    { from: [1, 0.2], col: '#8ac8ff', w: 3, soft: 1.5, a: 0.45 },
  ],
};

/** One of the colossus's feet: the game's own Golden Foot, its leg going up out of the card, the harbour mirrored in
 *  its metal. `flip`: the other foot (its big toe on the inside). Painted for the still at its texels a unit. */
function goldFoot(res: number, flip: boolean): { c: HTMLCanvasElement; ox: number; oy: number; k: number } {
  const f = litFoot('golden', STANCES.rest.pose, FOOT_W, { leg: 330, light: GOLD_LIGHT, res, flip });
  const [c, x] = makeCanvas(f.canvas.width, f.canvas.height);
  x.drawImage(f.canvas, 0, 0);
  // the harbour in the metal: the sea's blue low on it, the sky's high, a hot band where the horizon is mirrored
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, f.oy, 0, f.oy - 240 * f.k * (FOOT_W / 220));
  g.addColorStop(0, rgba('#2a6aa0', 0.22));
  g.addColorStop(0.25, rgba('#2a6aa0', 0));
  g.addColorStop(0.5, rgba('#ffffff', 0.12));
  g.addColorStop(0.55, rgba('#ffffff', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return { c, ox: f.ox, oy: f.oy, k: f.k };
}

function colossus(ctx: Ctx): void {
  const res = Math.max(1, ctx.getTransform().a || 1);
  for (const f of FEET) {
    const g = goldFoot(res, f.flip);
    // its shadow on the pedestal's top, to the right of it
    groundShadow(ctx, f.x + 16, SOLE_Y + 2, FOOT_W * 0.56, 6, 0.75, '#2a1e0c');
    // (the hard contact under its toes and heel: a dark line of shadow where the gold meets the stone)
    ctx.fillStyle = rgba('#1a1208', 0.55);
    ctx.beginPath();
    ctx.ellipse(f.x + 4, SOLE_Y + 1, FOOT_W * 0.44, 2.6, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(f.x, SOLE_Y);
    ctx.rotate(f.tilt);
    ctx.drawImage(g.c, -g.ox / g.k, -g.oy / g.k, g.c.width / g.k, g.c.height / g.k);
    ctx.restore();
  }
}

/** The colossus and its pedestals mirrored in the harbour, broken into bands by the swell, gold running down the water. */
function reflection(ctx: Ctx, r: R): void {
  const k = Math.max(1, ctx.getTransform().a || 1);
  const [c, x] = makeCanvas(Math.ceil(W * k), Math.ceil(MOLE_FOOT * k));
  x.scale(k, k);
  moles(x, r);
  colossus(x);
  const wob = (y: number) => Math.sin(y * 0.42) * (0.8 + (y - MOLE_FOOT) * 0.05) + Math.sin(y * 0.13 + 2) * (1.5 + (y - MOLE_FOOT) * 0.03);
  // (laid on a scratch first, so it can fade with depth and take the sea's colour before it goes in)
  const [rc, rx] = makeCanvas(Math.ceil(W * k), Math.ceil(H * k));
  rx.scale(k, k);
  reflect(rx, c, { x: 0, y: 0, w: W, h: MOLE_FOOT }, MOLE_FOOT + 1, { a: 1, row: 2, wobble: wob, clip: { x: 0, y: MOLE_FOOT, w: W, h: H - MOLE_FOOT }, squash: 0.95 });
  rx.globalCompositeOperation = 'source-atop';
  rx.fillStyle = rgba('#3a7ab0', 0.35);
  rx.fillRect(0, MOLE_FOOT, W, H - MOLE_FOOT);
  rx.globalCompositeOperation = 'destination-in';
  const fg = rx.createLinearGradient(0, MOLE_FOOT, 0, 560);
  fg.addColorStop(0, 'rgba(0,0,0,0.6)');
  fg.addColorStop(0.5, 'rgba(0,0,0,0.38)');
  fg.addColorStop(1, 'rgba(0,0,0,0)');
  rx.fillStyle = fg;
  rx.fillRect(0, MOLE_FOOT, W, H - MOLE_FOOT);
  ctx.drawImage(rc, 0, 0, W, H);
  // the swell breaking it: pale crests and dark troughs laid back over it
  for (let i = 0; i < 260; i++) {
    const y = MOLE_FOOT + 4 + r() ** 1.2 * (H - MOLE_FOOT);
    const z = (y - MOLE_FOOT) / (H - MOLE_FOOT);
    const len = 8 + z * 50 + r() * 30;
    ctx.fillStyle = rgba(r() < 0.45 ? '#d8eefc' : '#06304a', 0.1 + z * 0.12);
    ctx.fillRect(r() * W - len / 2, y, len, 0.8 + z * 2);
  }
  // near us: a red-and-white mooring buoy on its chain, and the tops of an old jetty's piles at the right
  buoy(ctx, 92, 486, 22);
  for (const [px, top, pw] of [
    [508, 452, 15],
    [532, 430, 17],
    [556, 444, 16],
  ]) {
    const pg = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
    pg.addColorStop(0, '#8a6a48');
    pg.addColorStop(0.4, '#5a4028');
    pg.addColorStop(1, '#2a1c10');
    ctx.fillStyle = pg;
    ctx.fillRect(px - pw / 2, top, pw, H - top + 4);
    ctx.fillStyle = '#a88a64';
    ctx.beginPath();
    ctx.ellipse(px, top, pw / 2, 3, 0, 0, TAU);
    ctx.fill();
    // weed and wet at the waterline, a ring of ripple round each
    ctx.fillStyle = rgba('#1a3a2a', 0.7);
    ctx.fillRect(px - pw / 2, H - 70 + (px % 7), pw, 6);
    ctx.strokeStyle = rgba('#d8eefc', 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(px, H - 64 + (px % 7), pw * 0.9, 3, 0, 0, TAU);
    ctx.stroke();
  }
  // calmer and deeper under the text
  const ng = ctx.createLinearGradient(0, 420, 0, H);
  ng.addColorStop(0, rgba('#06283a', 0));
  ng.addColorStop(1, rgba('#06283a', 0.45));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 420, W, H - 420);
}

/** A mooring buoy: a red-and-white float riding the swell, its ring on top, its reflection and a ripple round it. */
function buoy(ctx: Ctx, x: number, y: number, rad: number): void {
  ctx.fillStyle = rgba('#06283a', 0.35);
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 3, rad * 1.3, rad * 0.3, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(x - rad * 0.4, y - rad * 0.9, 2, x, y - rad * 0.4, rad * 1.2);
  g.addColorStop(0, '#ff8a7a');
  g.addColorStop(0.5, '#c8282a');
  g.addColorStop(1, '#5a0a0c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y - rad * 0.4, rad, rad * 0.85, 0, Math.PI, 0);
  ctx.lineTo(x + rad, y);
  ctx.lineTo(x - rad, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(x - rad, y - rad * 0.5, rad * 2, rad * 0.28);
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y - rad * 1.35, rad * 0.3, rad * 0.25, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#d8eefc', 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, rad * 1.6, rad * 0.3, 0, 0, TAU);
  ctx.stroke();
}

// ——— the ships ———

const SHIP = { w: 150, h: 170 };
const shipC = C.slot<{ c: HTMLCanvasElement; ox: number; oy: number }>();
/** A three-masted ship seen from ahead and a little to the side: a dark hull with a pale strake, three tiers of sails
 *  full of the wind and lit by the sun from the left, pennants streaming. Painted once at a texel a unit; drawn
 *  smaller as it's farther. */
function shipImg(): { c: HTMLCanvasElement; ox: number; oy: number } {
  if (shipC.v) return shipC.v;
  const pad = 10;
  const [c, x] = makeCanvas(SHIP.w + pad * 2, SHIP.h + pad * 2);
  const ox = pad + SHIP.w / 2;
  const oy = pad + SHIP.h;
  x.translate(ox, oy);
  // the hull: bluff bow towards us, its side running back to the right
  const hull = new Path2D();
  hull.moveTo(-40, -30);
  hull.quadraticCurveTo(-46, -8, -20, 0);
  hull.lineTo(50, -6);
  hull.quadraticCurveTo(66, -18, 68, -34);
  hull.lineTo(20, -34);
  hull.quadraticCurveTo(-12, -36, -40, -30);
  hull.closePath();
  const hg = x.createLinearGradient(0, -36, 0, 0);
  hg.addColorStop(0, '#6a4428');
  hg.addColorStop(0.4, '#3a2214');
  hg.addColorStop(1, '#1a0e08');
  x.fillStyle = hg;
  x.fill(hull);
  x.strokeStyle = '#120804';
  x.lineWidth = 1.4;
  x.stroke(hull);
  // its strake and gunports, the bow's lit edge
  x.strokeStyle = rgba('#e8d8b0', 0.8);
  x.lineWidth = 2.2;
  x.beginPath();
  x.moveTo(-38, -24);
  x.quadraticCurveTo(-8, -28, 62, -26);
  x.stroke();
  x.fillStyle = '#0a0604';
  for (let i = 0; i < 6; i++) x.fillRect(-6 + i * 11, -21, 4, 3);
  x.strokeStyle = rgba('#fff4d8', 0.6);
  x.lineWidth = 1.2;
  x.beginPath();
  x.moveTo(-40, -30);
  x.quadraticCurveTo(-46, -8, -20, 0);
  x.stroke();
  // the bowsprit
  x.strokeStyle = '#2a1a0e';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(-36, -30);
  x.lineTo(-70, -56);
  x.stroke();
  // masts and sails: three masts, foremost nearest us; each with three square sails bellied out, lit on the left
  const masts = [
    { x: -14, h: 150, s: 1 },
    { x: 18, h: 160, s: 1.05 },
    { x: 48, h: 128, s: 0.85 },
  ];
  for (const m of [...masts].reverse()) {
    x.strokeStyle = '#2a1a0e';
    x.lineWidth = 2.2;
    x.beginPath();
    x.moveTo(m.x, -32);
    x.lineTo(m.x, -32 - m.h);
    x.stroke();
    for (let t = 0; t < 3; t++) {
      const top = -32 - m.h + 12 + t * m.h * 0.3;
      const sw = (26 - t * 3 + t * 6) * m.s;
      const sh = m.h * 0.26;
      const sail = new Path2D();
      sail.moveTo(m.x - sw, top);
      sail.lineTo(m.x + sw, top);
      sail.quadraticCurveTo(m.x + sw + 6, top + sh * 0.6, m.x + sw * 0.9, top + sh);
      sail.quadraticCurveTo(m.x, top + sh + 6, m.x - sw * 0.9, top + sh);
      sail.quadraticCurveTo(m.x - sw - 6, top + sh * 0.6, m.x - sw, top);
      sail.closePath();
      const sg = x.createLinearGradient(m.x - sw, 0, m.x + sw, 0);
      sg.addColorStop(0, '#fffef6');
      sg.addColorStop(0.5, '#f0e8d8');
      sg.addColorStop(1, '#b8b4b8');
      x.fillStyle = sg;
      x.fill(sail);
      x.strokeStyle = rgba('#6a6470', 0.7);
      x.lineWidth = 0.9;
      x.stroke(sail);
      // its belly's shade and seams
      x.strokeStyle = rgba('#8a8490', 0.35);
      for (let s = -2; s <= 2; s++) {
        x.beginPath();
        x.moveTo(m.x + (s / 2.5) * sw, top + 1);
        x.quadraticCurveTo(m.x + (s / 2.5) * sw * 1.1, top + sh * 0.6, m.x + (s / 2.5) * sw * 0.9, top + sh);
        x.stroke();
      }
      // the yard
      x.strokeStyle = '#2a1a0e';
      x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(m.x - sw - 2, top);
      x.lineTo(m.x + sw + 2, top);
      x.stroke();
    }
    // a red pennant streaming from the masthead
    x.fillStyle = '#c8282a';
    x.beginPath();
    x.moveTo(m.x, -32 - m.h);
    x.quadraticCurveTo(m.x + 12, -32 - m.h - 4, m.x + 26, -32 - m.h + 2);
    x.lineTo(m.x, -32 - m.h + 5);
    x.closePath();
    x.fill();
  }
  // the jib from the bowsprit
  x.fillStyle = '#f4ecdc';
  x.beginPath();
  x.moveTo(-68, -56);
  x.lineTo(-16, -150);
  x.lineTo(-18, -40);
  x.closePath();
  x.fill();
  x.strokeStyle = rgba('#6a6470', 0.7);
  x.lineWidth = 0.9;
  x.stroke();
  return (shipC.v = { c, ox, oy });
}

/** A ship's voyage at phase p (0 far on the horizon … 1 gone past us): its distance (the mouth at about 4.6), where its
 *  waterline is on the card, its size, which way it turns once inside. */
function voyage(p: number, veer: number): { x: number; y: number; s: number; z: number; a: number } {
  const z = 15 * Math.pow(2 / 15, p);
  const y = HZ + 2 + 120 / z;
  const s = 2.1 / z;
  const x = 280 + veer * sstep(0.62, 1, p) * 300;
  return { x, y, s, z, a: sstep(0, 0.08, p) * (1 - sstep(0.88, 0.99, p)) };
}

/** The ships: two a loop, half a loop apart, the second turning the other way once inside. The moles hide their hulls
 *  while they're beyond the mouth. */
function ships(ctx: Ctx, t: number): void {
  const im = shipImg();
  const order = [0, 1].map((i) => ({ i, p: ((t / LOOP + i * 0.5) % 1 + 1) % 1 })).sort((a, b) => a.p - b.p);
  for (const { i, p } of order) {
    const v = voyage(p, i ? -1 : 1);
    if (v.x - SHIP.w * v.s > W + 10 || v.x + SHIP.w * v.s < -10) continue;
    ctx.save();
    if (v.z > 4.7) {
      // (behind the moles: only what's over their tops and in the mouth shows)
      ctx.beginPath();
      ctx.rect(0, 0, W, MOLE_TOP + 1);
      ctx.rect(MOUTH.x0, MOLE_TOP, MOUTH.x1 - MOUTH.x0, H);
      ctx.clip();
    }
    ctx.globalAlpha = v.a;
    // its wake: a pale V spreading behind (towards the horizon) on the water
    ctx.fillStyle = rgba('#e8f4ff', 0.35);
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, 60 * v.s, 4 * v.s, 0, 0, TAU);
    ctx.fill();
    // its shadow on the water, its reflection
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(v.s * (i ? 1 : -1), -v.s * 0.4);
    ctx.globalAlpha = v.a * 0.25;
    ctx.drawImage(im.c, -im.ox, -im.oy);
    ctx.restore();
    ctx.globalAlpha = v.a;
    // (the swell rocks it: pitching a little, bobbing)
    const rock = Math.sin(t * w(2.2) + i * 3) * 0.025;
    ctx.translate(v.x, v.y + Math.sin(t * w(3) + i) * 1.2 * v.s);
    ctx.rotate(rock);
    ctx.scale(v.s * (i ? 1 : -1), v.s);
    ctx.drawImage(im.c, -im.ox, -im.oy);
    ctx.restore();
    ctx.globalAlpha = 1;
    // the coin for luck: tossed as it passes between the feet, spinning up and down into the water beside it
    const kc = (p - 0.57) / 0.1;
    if (kc > 0 && kc < 1) {
      const cx = v.x + (i ? 1 : -1) * 34 * v.s - kc * 10 * (i ? -1 : 1);
      const cy = v.y - 40 * v.s - Math.sin(kc * Math.PI) * 50 * v.s + kc * 40 * v.s;
      ctx.globalAlpha = sstep(0, 0.12, kc);
      coin(ctx, cx, cy, 8, { turn: Math.abs(Math.sin(kc * 14)) * 1.4, rot: kc * 3 });
      glowFast(ctx, cx, cy, 16, '#fff4c0', 0.7);
      ctx.globalAlpha = 1;
    }
    // where it goes in: a splash, then the water glittering gold in widening rings
    const kg = (p - 0.67) / 0.22;
    if (kg > 0 && kg < 1) {
      // (where the coin went in: fixed on the water as the ship sails on)
      const at = voyage(0.67, i ? -1 : 1);
      const gx = at.x + (i ? 1 : -1) * 34 * at.s - 10 * (i ? -1 : 1);
      const gy = at.y + 6;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(gx, gy);
      ctx.scale(1, 0.3);
      glowFast(ctx, 0, 0, 34 + kg * 50, '#ffd860', 0.7 * (1 - kg));
      ctx.restore();
      ctx.strokeStyle = rgba('#fff4c0', 0.85 * (1 - kg));
      ctx.lineWidth = 1.4;
      for (const d of [0, 0.35]) {
        const kk = kg - d;
        if (kk <= 0) continue;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 6 + kk * 46, 1.5 + kk * 9, 0, 0, TAU);
        ctx.stroke();
      }
      // the glints: points of gold winking on the rings
      ctx.fillStyle = rgba('#fff8d0', 0.9 * (1 - kg));
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4 + kg * 2;
        const rr = (6 + kg * 46) * (0.6 + ((j * 0.37) % 0.4));
        const tw = Math.max(0, Math.sin(kg * 18 + j * 1.7));
        if (tw < 0.3) continue;
        const px = gx + Math.cos(a) * rr;
        const py = gy + Math.sin(a) * rr * 0.2;
        ctx.fillRect(px - 2 * tw, py - 0.4, 4 * tw, 0.8);
        ctx.fillRect(px - 0.4, py - 2 * tw, 0.8, 4 * tw);
      }
      if (kg < 0.25) {
        ctx.fillStyle = rgba('#ffffff', 0.8 * (1 - kg * 4));
        for (let j = 0; j < 6; j++) ctx.fillRect(gx + (j - 2.5) * 3, gy - kg * 60 - (j % 2) * 6, 1.6, 4);
      }
    }
  }
}

/** The gulls wheeling round the colossus's legs (each on its own loop, whole turns a loop). */
function gulls(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.strokeStyle = '#3a4250';
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = t * w(0.8 + i * 0.25) * (i % 2 ? -1 : 1) + i * 1.7;
    const cx = [150, 410, 280, 330][i];
    const cy = [70, 96, 130, 60][i];
    const x = cx + Math.cos(a) * (60 + i * 10);
    const y = cy + Math.sin(a) * (16 + i * 4);
    const flap = Math.sin(t * w(9 + i)) * 0.5;
    const s = 5 + (i % 2) * 2;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x - s, y - s * (0.2 + flap));
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.4, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.4, x + s, y - s * (0.2 + flap));
    ctx.stroke();
  }
  ctx.restore();
}

/** The sea's glints: each one's place and phase (worked out once). */
const GLINTS = Array.from({ length: 26 }, (_, i) => {
  const rr = rng(400 + i);
  const y = HZ + 6 + rr() ** 1.3 * 200;
  return { y, x: SUN.x + (rr() + rr() - 1) * (16 + (y - HZ) * 0.5), ph: rr() };
});

/** The sea's sparkle: the sun's glints winking on the swell (seamless). */
function sparkle(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, { x, y, ph: p0 }] of GLINTS.entries()) {
    const ph = (t / LOOP) * (2 + (i % 3)) + p0;
    const f = Math.max(0, Math.sin(ph * TAU)) ** 6;
    if (f < 0.05) continue;
    ctx.fillStyle = rgba('#ffffff', f);
    ctx.fillRect(x - 3 * f, y, 6 * f, 1);
    ctx.fillRect(x - 0.5, y - 2 * f, 1, 4 * f);
  }
  ctx.restore();
}

/** The sun's glint travelling up the gold legs (twice a loop each, out of step). */
function glints(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, f] of FEET.entries()) {
    const ph = ((t / LOOP) * 2 + i * 0.5) % 1;
    const y = lerp(SOLE_Y - 40, -20, ph);
    const x = f.x - 40 + (SOLE_Y - y) * f.tilt * -0.5 + (f.flip ? 20 : 0);
    ctx.save();
    ctx.translate(x + 30, y);
    ctx.rotate(f.tilt);
    ctx.scale(3.2, 0.22);
    glowFast(ctx, 0, 0, 22, '#fffbe0', 0.6 * Math.sin(ph * Math.PI));
    ctx.restore();
  }
  ctx.restore();
}

function scene(ctx: Ctx, t: number): void {
  sparkle(ctx, t);
  ships(ctx, t);
  glints(ctx, t);
  gulls(ctx, t);
}

const STILL_T = 2.4;

export const GOLDEN_GOD_CARD: CardSceneSpec = {
  id: 'goldengod',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 190, r: 100 },
  // (the list row: both feet on their bastions, the ship between them)
  row: { x: 70, y: 110, w: 460, h: 200 },
  budget: 4.5 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: HZ + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'sea', depth: 0.9, box: { x: 0, y: HZ - 2, w: W, h: H - HZ + 2 }, draw: (ctx, r) => sea(ctx, r) },
    { id: 'mirror', depth: 0.6, box: { x: 0, y: MOLE_FOOT - 2, w: W, h: H - MOLE_FOOT + 2 }, draw: (ctx, r) => reflection(ctx, r) },
    { id: 'moles', depth: 0.6, box: { x: 0, y: PED.top - 6, w: W, h: MOLE_FOOT + 10 - PED.top }, draw: (ctx, r) => moles(ctx, r) },
    { id: 'colossus', depth: 0.5, box: { x: 0, y: 0, w: W, h: SOLE_Y + 8 }, draw: (ctx) => colossus(ctx) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#fff0d0', 0.04, { warm: '#ffe0a0', cool: '#4a7ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.3, '#06203a', 0.55),
};

registerCardScene(GOLDEN_GOD_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      shipImg();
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

