// Midnight Snack's card (Epic: a window, always moving): the moon pie (the Epic gate, MS2). A blue summer night over
// sleeping hills: the full moon is a pizza, cheese-gold and glowing, its pepperoni its seas, its crust its rim. A long
// wooden ladder rises from a dark hill to a bank of cloud under it, and Barefoot Bob stands on its top rung. He grips
// the crust of one slice in his toes and pulls it out of the moon (strings of cheese stretching from the cut and
// snapping), chomps it down in three bites (crumbs tumbling down towards the village), and the moon waxes its slice
// back in a soft glow while he leans in for the next. Below: the hills going blue to the far ridge, a village asleep with
// a few windows lit and its church, a river holding the moon's light, hedgerows, fireflies drifting over the meadow.
//
// Far to near: the sky, the moon (its slice cut out) and the clouds, the hills, the village and the river, the near hill
// and the ladder; live: the slice, Bob, the cheese, the crumbs, the twinkling stars and windows, the fireflies.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { cloud, stars } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('midnightsnack');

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
const INK = '#1a1830';

/** The moon: its centre and radius; the slice Bob takes (its middle's angle, screen y down, and half its width). */
const MOON = { x: 390, y: 118, r: 84 };
const SL = { a: (152 * Math.PI) / 180, half: Math.PI / 8 };
/** Bob on the ladder's top rung (his sole's contact, his width). */
const BOB = { x: 238, y: 214, w: 112 };
/** The ladder: its foot on the hill and its top under Bob. */
const LAD = { bx: 196, by: 312, tx: 236, ty: 212, wb: 104, wt: 84 };
/** The horizon (the far ridge's foot) and the river's line. */
const HZ = 214;

/** The beats of the loop (seconds). */
const T = { pull0: 0.9, snap: 2.75, bite: [3.4, 4.15, 4.9], gone: 5.5, wax0: 5.6, wax1: 7.3 } as const;
/** The still: the slice pulled half out, the cheese stretched between it and the moon. */
const STILL_T = 2.6;

// ——— the moon ———

/** The pizza moon, whole, on a canvas of its own (a texel a unit; the slice is cut from it). */
function moonWhole(): HTMLCanvasElement {
  const R0 = MOON.r;
  const pad = 6;
  const S = (R0 + pad) * 2;
  const [c, x] = makeCanvas(S, S);
  const r = rng(4711);
  x.translate(S / 2, S / 2);
  const disc = () => {
    x.beginPath();
    x.arc(0, 0, R0, 0, TAU);
  };
  x.save();
  disc();
  x.clip();
  // the cheese: warm gold, brightest up and left, a cooler limb
  const g = x.createRadialGradient(-R0 * 0.3, -R0 * 0.35, R0 * 0.1, 0, 0, R0 * 1.05);
  g.addColorStop(0, '#fff6c8');
  g.addColorStop(0.55, '#ffe08a');
  g.addColorStop(1, '#e8b04e');
  x.fillStyle = g;
  x.fillRect(-R0, -R0, R0 * 2, R0 * 2);
  surface(x, r, { x: -R0, y: -R0, w: R0 * 2, h: R0 * 2 }, '#f8d47a', { over: true, vary: 0.45, mottle: 0.5, strokes: 0.2, seed: 11 });
  // the seas: a few broad, soft darker basins in the cheese, as the real moon's maria read
  for (const [mx, my, mr] of [[-0.25, -0.2, 0.34], [0.28, 0.05, 0.28], [-0.05, 0.38, 0.24], [0.35, -0.42, 0.18]] as const) {
    const sg = x.createRadialGradient(mx * R0, my * R0, 0, mx * R0, my * R0, mr * R0);
    sg.addColorStop(0, rgba('#d29a48', 0.42));
    sg.addColorStop(0.7, rgba('#d29a48', 0.22));
    sg.addColorStop(1, rgba('#d29a48', 0));
    x.fillStyle = sg;
    x.fillRect(-R0, -R0, R0 * 2, R0 * 2);
  }
  // blisters in the cheese like craters: a browned ring, a pale lit rim on the upper left, a shade inside
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * R0 * 0.82;
    const cx = Math.cos(a) * d;
    const cy = Math.sin(a) * d;
    const cr = 1.6 + r() ** 2 * 6;
    x.fillStyle = rgba('#b8782e', 0.35);
    x.beginPath();
    x.arc(cx, cy, cr, 0, TAU);
    x.fill();
    x.fillStyle = rgba('#fff4c8', 0.6);
    x.beginPath();
    x.arc(cx + cr * 0.25, cy + cr * 0.25, cr * 0.75, 0, TAU);
    x.fill();
    x.fillStyle = rgba('#c88838', 0.4);
    x.beginPath();
    x.arc(cx - cr * 0.2, cy - cr * 0.2, cr * 0.55, 0, TAU);
    x.fill();
  }
  // the pepperoni: cupped discs, dark at their rims, a grease sheen on the lit side
  const pep: [number, number, number][] = [[-38, -30, 13], [22, -48, 12], [40, 6, 14], [-8, 8, 11], [-46, 22, 12], [6, 46, 13], [46, 46, 10], [-24, 58, 9], [62, -22, 9], [-58, -6, 8]];
  for (const [px, py, pr] of pep) {
    x.fillStyle = rgba('#6a2a10', 0.35);
    x.beginPath();
    x.arc(px + 1.5, py + 2, pr + 1.2, 0, TAU);
    x.fill();
    const pg = x.createRadialGradient(px - pr * 0.3, py - pr * 0.35, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#e8805a');
    pg.addColorStop(0.7, '#c4503a');
    pg.addColorStop(1, '#7a2212');
    x.fillStyle = pg;
    x.beginPath();
    x.arc(px, py, pr, 0, TAU);
    x.fill();
    // little dark specks of the cure, a curled rim
    for (let k = 0; k < 5; k++) {
      x.fillStyle = rgba('#5a1608', 0.45);
      x.beginPath();
      x.arc(px + (r() - 0.5) * pr * 1.2, py + (r() - 0.5) * pr * 1.2, 0.8 + r() * 0.8, 0, TAU);
      x.fill();
    }
    x.strokeStyle = rgba('#ffb088', 0.55);
    x.lineWidth = 1.2;
    x.beginPath();
    x.arc(px, py, pr * 0.78, Math.PI * 1.05, Math.PI * 1.6);
    x.stroke();
  }
  // the limb: the moon's own darkening towards its edge, a cool cast in it
  const lg = x.createRadialGradient(0, 0, R0 * 0.55, 0, 0, R0);
  lg.addColorStop(0, rgba('#8a6a9a', 0));
  lg.addColorStop(1, rgba('#8a6a9a', 0.32));
  x.fillStyle = lg;
  x.fillRect(-R0, -R0, R0 * 2, R0 * 2);
  x.restore();
  // the crust: a baked rim round it, gold on its lit side, browned and blistered
  const cw = 11;
  x.save();
  x.lineWidth = cw;
  const cg = x.createLinearGradient(-R0, -R0, R0, R0);
  cg.addColorStop(0, '#ffd890');
  cg.addColorStop(0.5, '#e0a04a');
  cg.addColorStop(1, '#a8682a');
  x.strokeStyle = cg;
  x.beginPath();
  x.arc(0, 0, R0 - cw / 2, 0, TAU);
  x.stroke();
  // its inner edge in shade where it meets the cheese, a highlight along its crown
  x.lineWidth = 2;
  x.strokeStyle = rgba('#8a5220', 0.55);
  x.beginPath();
  x.arc(0, 0, R0 - cw, 0, TAU);
  x.stroke();
  x.lineWidth = 2.4;
  x.strokeStyle = rgba('#fff2c8', 0.7);
  x.beginPath();
  x.arc(0, 0, R0 - cw * 0.55, Math.PI * 0.95, Math.PI * 1.75);
  x.stroke();
  for (let i = 0; i < 30; i++) {
    const a = r() * TAU;
    x.fillStyle = rgba(r() < 0.5 ? '#7a4418' : '#fff0c0', 0.35 + r() * 0.3);
    x.beginPath();
    x.arc(Math.cos(a) * (R0 - cw / 2), Math.sin(a) * (R0 - cw / 2), 0.8 + r() * 1.6, 0, TAU);
    x.fill();
  }
  x.restore();
  x.lineWidth = CARD_LINE;
  x.strokeStyle = rgba(INK, 0.75);
  disc();
  x.stroke();
  return c;
}

const moonC = C.slot<HTMLCanvasElement>();
const moonAt = () => (moonC.v ??= moonWhole());

/** The slice's wedge (in the moon canvas's own frame, its centre at the middle). */
function wedge(x: Ctx, r: number, over = 0): void {
  x.beginPath();
  x.moveTo(0, 0);
  x.arc(0, 0, r, SL.a - SL.half - over, SL.a + SL.half + over);
  x.closePath();
}

/** The slice cut from the whole moon (its tip at the canvas's middle), with its cut faces: a layer of cheese and sauce
 *  over the baked dough, seen along each cut. */
function sliceImg(): HTMLCanvasElement {
  const m = moonAt();
  const [c, x] = makeCanvas(m.width, m.height);
  x.translate(m.width / 2, m.height / 2);
  x.save();
  wedge(x, MOON.r + 2);
  x.clip();
  x.drawImage(m, -m.width / 2, -m.height / 2);
  x.restore();
  // the cut faces' ink, and the cheese's sag along them
  x.strokeStyle = rgba(INK, 0.3);
  x.lineWidth = CARD_LINE * 0.6;
  for (const s of [-1, 1]) {
    const a = SL.a + s * SL.half;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(Math.cos(a) * MOON.r, Math.sin(a) * MOON.r);
    x.stroke();
  }
  return c;
}
const sliceC = C.slot<HTMLCanvasElement>();
const sliceAt = () => (sliceC.v ??= sliceImg());

/** The moon in the sky with its slice gone: the gap's cut faces (the bake's dough under the cheese, sauce between) and
 *  cheese drooping from the cut. */
function moonCut(ctx: Ctx): void {
  const m = moonAt();
  const [c, x] = makeCanvas(m.width, m.height);
  x.drawImage(m, 0, 0);
  x.translate(m.width / 2, m.height / 2);
  x.globalCompositeOperation = 'destination-out';
  wedge(x, MOON.r + 8, 0.002);
  x.fill();
  x.globalCompositeOperation = 'source-over';
  // the cut faces, each a thin section along its radius: cheese over sauce over dough
  for (const s of [-1, 1]) {
    const a = SL.a + s * SL.half;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    // (the face is seen on the side of the cut facing down, towards us: a band just outside the cut line)
    const nx = -uy * s;
    const ny = ux * s;
    const band = (off: number, wd: number, col: string, al: number) => {
      x.strokeStyle = rgba(col, al);
      x.lineWidth = wd;
      x.beginPath();
      x.moveTo(nx * off, ny * off);
      x.lineTo(ux * (MOON.r - 6) + nx * off, uy * (MOON.r - 6) + ny * off);
      x.stroke();
    };
    if (ny > 0) {
      band(1.5, 3, '#f0d8a0', 0.95);
      band(3.6, 1.6, '#c8442a', 0.9);
      band(5.2, 2, '#ffe28a', 0.95);
    }
    x.strokeStyle = rgba(INK, 0.7);
    x.lineWidth = CARD_LINE * 0.8;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(ux * MOON.r, uy * MOON.r);
    x.stroke();
  }
  // cheese drooping from the lower cut in two soft drips
  const a = SL.a + SL.half;
  for (const [d, l] of [[0.45, 9], [0.72, 6]] as const) {
    const px = Math.cos(a) * MOON.r * d;
    const py = Math.sin(a) * MOON.r * d + 3;
    x.fillStyle = '#ffe490';
    x.beginPath();
    x.ellipse(px, py + l * 0.5, 2.2, l * 0.6, 0, 0, TAU);
    x.fill();
    x.fillStyle = rgba('#fff8d8', 0.8);
    x.beginPath();
    x.arc(px - 0.6, py + l * 0.8, 1, 0, TAU);
    x.fill();
  }
  ctx.drawImage(c, MOON.x - m.width / 2, MOON.y - m.height / 2);
}

// ——— the still world ———

/** The night showing through the moon's gap: the deep sky (the halo held back there) and a few stars, so the gap
 *  reads as a hole in the moon, not a pane of light. */
function gapSky(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.translate(MOON.x, MOON.y);
  wedge(ctx, MOON.r + 1, 0.01);
  ctx.clip();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, MOON.r);
  g.addColorStop(0, '#0e1a44');
  g.addColorStop(1, '#1c2e66');
  ctx.fillStyle = g;
  ctx.fillRect(-MOON.r, -MOON.r, MOON.r * 2, MOON.r * 2);
  for (let i = 0; i < 9; i++) {
    const a = SL.a + (r() - 0.5) * SL.half * 1.6;
    const d = 20 + r() * (MOON.r - 26);
    ctx.fillStyle = rgba('#eef2ff', 0.5 + r() * 0.4);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.6 + r() * 0.7, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 20);
  g.addColorStop(0, '#060a24');
  g.addColorStop(0.45, '#10204e');
  g.addColorStop(0.85, '#1e3a78');
  g.addColorStop(1, '#2c4c84');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 20);
  surface(ctx, r, { x: 0, y: 0, w: W, h: HZ + 20 }, '#14285a', { over: true, vary: 0.25, mottle: 0.2, strokes: 0, seed: 5 });
  // the milky band across, faint
  softly(ctx, { x: 0, y: 0, w: W, h: HZ }, (g2) => {
    g2.save();
    g2.translate(W * 0.5, 60);
    g2.rotate(-0.32);
    const mg = g2.createLinearGradient(0, -40, 0, 40);
    mg.addColorStop(0, rgba('#9ab0e8', 0));
    mg.addColorStop(0.5, rgba('#9ab0e8', 0.14));
    mg.addColorStop(1, rgba('#9ab0e8', 0));
    g2.fillStyle = mg;
    g2.fillRect(-500, -40, 1000, 80);
    g2.restore();
  }, 0.25);
  stars(ctx, r, { x: 0, y: 0, w: W, h: HZ - 20 }, 190, '#eef2ff');
  // the moon's light in the air: a wide cool halo and a warmer one close in
  glowAt(ctx, MOON.x, MOON.y, MOON.r * 4, '#4a68c0', 0.45);
  glowAt(ctx, MOON.x, MOON.y, MOON.r * 2.4, '#ffe2a0', 0.4);
  glowAt(ctx, MOON.x, MOON.y, MOON.r * 1.45, '#fff4d0', 0.5);
}

/** Clouds lit by the moon: a bank under it where the ladder ends, wisps far off. */
function clouds(ctx: Ctx, r: R): void {
  const lit = { lit: '#e8ecff', body: '#4a5a94', shadow: '#1a2450', sunX: MOON.x, sunY: MOON.y, rim: 0.9 };
  cloud(ctx, r, 120, 92, 150, 26, { ...lit, kind: 'stratus', a: 0.55, depth: 0.6 });
  cloud(ctx, r, 540, 178, 110, 22, { ...lit, kind: 'stratus', a: 0.5 });
  cloud(ctx, r, 480, 222, 200, 26, { ...lit, kind: 'bank', a: 0.75 });
}

/** The far hills going blue to the ridge, the village asleep on them, the river with the moon in it. */
function hills(ctx: Ctx, r: R): void {
  const ridge = (y0: number, amp: number, col: string, top: string, seed: number) => {
    const rr = rng(seed);
    const ph = [rr() * 6, rr() * 6, rr() * 6];
    const yAt = (x: number) => y0 - amp * (0.5 + 0.3 * Math.sin(x * 0.011 + ph[0]) + 0.2 * Math.sin(x * 0.027 + ph[1]) + 0.08 * Math.sin(x * 0.09 + ph[2]));
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) ctx.lineTo(x, yAt(x));
    ctx.lineTo(W, H);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y0 - amp, 0, H);
    g.addColorStop(0, top);
    g.addColorStop(0.3, col);
    g.addColorStop(1, shade(col, -0.35));
    ctx.fillStyle = g;
    ctx.fill();
    // the moonlit crest
    ctx.strokeStyle = rgba('#a8b8f0', 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 4) (x ? ctx.lineTo(x, yAt(x) + 0.6) : ctx.moveTo(x, yAt(x) + 0.6));
    ctx.stroke();
    return yAt;
  };
  ridge(HZ - 2, 26, '#24346a', '#3a4c84', 3);
  const mid = ridge(HZ + 22, 30, '#1c2a58', '#2c3e74', 9);
  // the river: a band winding from the left down towards us, the moon's light in it
  ctx.save();
  const riv = riverPath();
  const rg = ctx.createLinearGradient(0, 230, 0, 300);
  rg.addColorStop(0, '#5a74b4');
  rg.addColorStop(1, '#2a3a70');
  ctx.fillStyle = rg;
  ctx.fill(riv);
  ctx.clip(riv);
  for (let i = 0; i < 26; i++) {
    const y = 236 + r() * 64;
    const x = 330 + r() * 200;
    ctx.fillStyle = rgba('#ffe6a8', 0.25 + r() * 0.35);
    ctx.fillRect(x, y, 6 + r() * 14, 0.9);
  }
  ctx.restore();
  // hedgerows: dark lines of bushes along the field edges, lit on their tops
  for (let k = 0; k < 4; k++) {
    const y0 = 232 + k * 15;
    const x0 = 200 + r() * 60;
    const x1 = x0 + 120 + r() * 200;
    for (let x = x0; x < x1; x += 4 + r() * 3) {
      const rr = 2.5 + r() * 2.5 + k * 0.6;
      const yy = y0 + (x - x0) * 0.04 + (r() - 0.5) * 2;
      ctx.fillStyle = mix('#0e1838', '#1a2a5a', r());
      ctx.beginPath();
      ctx.arc(x, yy, rr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#8aa0e0', 0.25);
      ctx.beginPath();
      ctx.arc(x + rr * 0.3, yy - rr * 0.4, rr * 0.5, 0, TAU);
      ctx.fill();
    }
  }
  // the village asleep on the near slope: cottages, a church with its tower, a few windows lit
  const hx = (x: number) => mid(x) + 6;
  const houses: [number, number, number][] = [[400, 18, 12], [422, 14, 11], [446, 20, 13], [476, 16, 12], [500, 13, 10], [520, 18, 12]];
  for (const [x, wd, ht] of houses) {
    const y = hx(x);
    ctx.fillStyle = '#2a3058';
    ctx.fillRect(x - wd / 2, y - ht, wd, ht + 4);
    // the gable lit on its moon side
    ctx.fillStyle = '#3e4878';
    ctx.fillRect(x - wd / 2, y - ht, wd * 0.35, ht + 4);
    ctx.fillStyle = '#1a1c3a';
    ctx.beginPath();
    ctx.moveTo(x - wd / 2 - 2, y - ht);
    ctx.lineTo(x, y - ht - wd * 0.45);
    ctx.lineTo(x + wd / 2 + 2, y - ht);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#9ab0ee', 0.45);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - wd / 2 - 2, y - ht);
    ctx.lineTo(x, y - ht - wd * 0.45);
    ctx.stroke();
  }
  // the church
  const cx = 462;
  const cy = hx(cx) - 6;
  ctx.fillStyle = '#262c54';
  ctx.fillRect(cx - 5, cy - 34, 10, 34);
  ctx.fillStyle = '#1a1c3a';
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 34);
  ctx.lineTo(cx, cy - 50);
  ctx.lineTo(cx + 6, cy - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#9ab0ee', 0.4);
  ctx.fillRect(cx - 5, cy - 34, 3, 34);
  // trees round the village and down the slope
  for (let i = 0; i < 22; i++) {
    const x = 360 + r() * 200;
    const y = hx(x) + 4 + r() * 12;
    const s = 4 + r() * 5;
    ctx.fillStyle = mix('#101a40', '#1c2a5a', r());
    ctx.beginPath();
    ctx.ellipse(x, y - s, s * 0.8, s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#7a90d8', 0.22);
    ctx.beginPath();
    ctx.ellipse(x + s * 0.25, y - s * 1.3, s * 0.4, s * 0.45, 0, 0, TAU);
    ctx.fill();
  }
}

/** Where the village's windows are (lit, twinkling live). */
const WINDOWS: [number, number][] = [[398, 0], [420, 0], [449, 0], [473, 0], [503, 0], [517, 0], [462, -1]];

/** The river's band, winding from the right down towards us. */
function riverPath(): Path2D {
  const riv = new Path2D();
  riv.moveTo(560, 236);
  riv.bezierCurveTo(470, 230, 420, 246, 380, 252);
  riv.bezierCurveTo(330, 260, 350, 280, 300, 300);
  riv.lineTo(352, 300);
  riv.bezierCurveTo(390, 282, 372, 266, 410, 258);
  riv.bezierCurveTo(450, 250, 500, 240, 560, 242);
  riv.closePath();
  return riv;
}
const RIVER = riverPath();

/** The open water the moon's glints flow along (the river between the hedgerows that cross it): each lane from where
 *  the current comes in to where it goes under the bushes, its middle line and how far either side of it. */
const RIVER_LANES = [
  { x0: 560, y0: 238.5, x1: 490, y1: 238.5, spread: 2 },
  { x0: 440, y0: 247, x1: 356, y1: 260.5, spread: 2.5 },
] as const;

/** The moon's light on the river, live, all loop: its gold glints flowing down the open water with the current, each
 *  forming, stretching and breaking up as it goes (whole cycles a loop), fading out before the hedgerows cross it. */
function riverGlints(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  ctx.save();
  ctx.clip(RIVER);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const L = RIVER_LANES[i % 3 === 0 ? 0 : 1];
    const h1 = hash(i * 3.7 + 11);
    const h2 = hash(i * 5.3 + 7);
    const h3 = hash(i * 1.9 + 5);
    // (along its lane with the current, a whole lap or two a loop; gone at either end of the lane)
    const u = (h1 + p * (1 + (i % 2))) % 1;
    const x = lerp(L.x0, L.x1, u);
    const y = lerp(L.y0, L.y1, u) + (h2 - 0.5) * 2 * L.spread;
    const ends = Math.sin(u * Math.PI);
    const life = 0.5 + 0.5 * Math.sin(t * w(4 + (i % 5) * 1.3) + h3 * 9);
    const a = ends * life * (0.55 + 0.45 * h3);
    if (a < 0.03) continue;
    // (brightest under the moon)
    const under = 0.6 + 0.4 * Math.max(0, 1 - Math.abs(x - MOON.x) / 160);
    const len = (3 + h3 * 7) * (0.5 + 0.5 * life) * (0.4 + 0.6 * ends);
    ctx.fillStyle = rgba(i % 3 ? '#ffe6a8' : '#fff6d8', Math.min(1, a * under));
    ctx.fillRect(x - len / 2, y - 0.6, len, 1.2);
  }
  ctx.restore();
}

/** The near hill at the lower left the ladder stands on: dark turf rimmed by the moon, grass tufts, a fence post. */
function nearHill(ctx: Ctx, r: R): void {
  const p = new Path2D();
  p.moveTo(-10, 300);
  p.lineTo(-10, 252);
  p.bezierCurveTo(60, 236, 150, 248, 230, 272);
  p.bezierCurveTo(270, 284, 300, 294, 330, 300);
  p.closePath();
  const g = ctx.createLinearGradient(0, 240, 0, 300);
  g.addColorStop(0, '#1e2c5e');
  g.addColorStop(1, '#080c22');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  surface(ctx, r, { x: -10, y: 236, w: 350, h: 64 }, '#121c40', { over: true, vary: 0.4, mottle: 0.4, strokes: 0.3, seed: 21 });
  ctx.restore();
  // the moonlit crest of the turf
  ctx.strokeStyle = rgba('#8ea4ea', 0.5);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, 253);
  ctx.bezierCurveTo(60, 237, 150, 249, 230, 273);
  ctx.bezierCurveTo(270, 285, 300, 295, 330, 301);
  ctx.stroke();
  // grass blades along the crest, catching the light
  for (let i = 0; i < 120; i++) {
    const x = -10 + r() * 330;
    const t = (x + 10) / 340;
    const y = lerp(250, 298, t * t) - (t < 0.65 ? 8 * Math.sin(t * 4.8) : 0) + r() * 22;
    const h = 4 + r() * 8;
    ctx.strokeStyle = r() < 0.4 ? rgba('#7a92d8', 0.55) : rgba('#0a1030', 0.8);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 1, y - h * 0.6, x + (r() - 0.3) * 4, y - h);
    ctx.stroke();
  }
}

/** The ladder from the hill up to Bob's rung: two rails and their rungs, weathered wood lit along the moon side. */
function ladder(ctx: Ctx): void {
  const dx = LAD.tx - LAD.bx;
  const dy = LAD.ty - LAD.by;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const at = (s: number, side: number): [number, number] => {
    const hw = lerp(LAD.wb, LAD.wt, s) / 2;
    return [LAD.bx + dx * s + nx * hw * side, LAD.by + dy * s + ny * hw * side];
  };
  groundShadow(ctx, LAD.bx + 8, 300, 40, 5, 0.5, '#04060e');
  // rungs (behind the rails' fronts)
  for (let i = 1; i <= 7; i++) {
    const s = i / 7;
    const [ax, ay] = at(s, -1);
    const [bx, by] = at(s, 1);
    const wd = lerp(7, 5, s);
    ctx.strokeStyle = INK;
    ctx.lineWidth = wd + CARD_LINE;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#6a5446';
    ctx.lineWidth = wd;
    ctx.stroke();
    ctx.strokeStyle = rgba('#c8c0d8', 0.5);
    ctx.lineWidth = wd * 0.35;
    ctx.beginPath();
    ctx.moveTo(ax, ay - wd * 0.25);
    ctx.lineTo(bx, by - wd * 0.25);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    const [ax, ay] = at(-0.1, side);
    const [bx, by] = at(1.04, side);
    const wd0 = 11;
    const wd1 = 8;
    // the rail: dark, its moon side lit (the moon is up and to the right)
    for (const [wdk, col] of [[1, INK], [0, '#5a4638']] as const) {
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineWidth = (wd0 + wd1) / 2 + wdk * CARD_LINE;
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#d8d4ee', side > 0 ? 0.55 : 0.3);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax + nx * 2.4, ay + ny * 2.4);
    ctx.lineTo(bx + nx * 1.8, by + ny * 1.8);
    ctx.stroke();
    // grain: a few dark streaks along it
    ctx.strokeStyle = rgba('#2a1e1a', 0.45);
    ctx.lineWidth = 0.7;
    for (let k = 0; k < 3; k++) {
      const o = (k - 1) * 1.6;
      ctx.beginPath();
      ctx.moveTo(ax + nx * o + ux * 20 * k, ay + ny * o + uy * 20 * k);
      ctx.lineTo(ax + nx * o + ux * (60 + 30 * k), ay + ny * o + uy * (60 + 30 * k));
      ctx.stroke();
    }
  }
}

// ——— the live parts ———

const BOB_LIGHT: FootLight = {
  key: { from: [0.9, -0.4], lit: '#fff4d4', shade: '#3e4c90' },
  wash: '#c8d0f4',
  bounce: { col: '#3a4a8a', a: 0.3 },
  rims: [
    { from: [0.9, -0.3], col: '#ffe8a8', a: 1, w: 5, soft: 2.5 },
    { from: [-0.9, -0.2], col: '#8aa0ff', a: 0.4, w: 2 },
  ],
};

interface Parts {
  bob: LitFoot;
  slice: HTMLCanvasElement;
  /** A scratch canvas the bitten slice is laid on a frame. */
  bit: [HTMLCanvasElement, Ctx];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const bob = yield* litFootSteps('bob', STANCES.sneak.pose, BOB.w, { leg: 180, light: BOB_LIGHT });
  yield;
  const slice = sliceAt();
  yield;
  const bit = makeCanvas(slice.width, slice.height);
  return (partsC.v = { bob, slice, bit });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** How far the slice is out of the moon (0 in place … 1 in his toes) and how much is eaten (0 … 3 bites, 4 gone). */
function sliceState(t: number): { out: number; bites: number; wax: number } {
  const out = sstep(T.pull0, T.snap, t) * 0.7 + sstep(T.snap, T.snap + 0.35, t) * 0.3;
  let bites = 0;
  for (const b of T.bite) bites += sstep(b - 0.06, b + 0.04, t);
  bites += sstep(T.gone - 0.06, T.gone + 0.04, t);
  // the moon waxing its slice back in: a glow growing from its middle out to the crust
  const wax = sstep(T.wax0, T.wax1, t);
  return { out, bites, wax };
}

/** Whether the live card is drawing (scene sets it): Bob's own life, and the river's glints, are live only, so the still
 *  is the one it always was. */
let liveNow = false;

/** Bob's own life on the rung, live, all loop (none in the still): swaying a little as he keeps his balance up there,
 *  his toes flexing for the grip as he reaches (whole cycles a loop). */
function bobIdle(t: number, reach: number): { tilt: number; dx: number; lift: number; sy: number } {
  const sway = Math.sin(t * w(TAU / 2.67)) * 0.7 + Math.sin(t * w(TAU / 1.14) + 1.1) * 0.3;
  const flex = reach * Math.max(0, Math.sin(t * w(TAU / 0.8) + 0.5)) ** 2;
  return { tilt: sway * 0.03 - flex * 0.02, dx: sway * 2.5, lift: flex * 4, sy: 1 - flex * 0.03 };
}

/** Bob's lean and bob on the rung. */
function bobAt(t: number, live = liveNow): { tilt: number; dx: number; lift: number; sx: number; sy: number } {
  // leaning in to grip, leaning back as he pulls, rocking back at the snap, chomping, leaning in again for the next
  const reach = 1 - sstep(T.pull0, T.snap, t) + sstep(T.wax0 + 0.6, LOOP, t);
  const snap = t > T.snap ? Math.exp(-(t - T.snap) * 3) * Math.sin(Math.min(1, (t - T.snap) / 0.15) * Math.PI * 0.5) : 0;
  let chomp = 0;
  for (const b of [...T.bite, T.gone]) {
    const k = t - b;
    if (k > -0.12 && k < 0.3) chomp += Math.sin(((k + 0.12) / 0.42) * Math.PI);
  }
  const pull = sstep(T.pull0, T.snap, t) * (1 - sstep(T.snap, T.snap + 0.6, t));
  const tremble = pull * Math.sin(t * w(40)) * 0.012;
  const id = live ? bobIdle(t, sat(reach)) : { tilt: 0, dx: 0, lift: 0, sy: 1 };
  return {
    tilt: 0.2 * reach - 0.2 * pull - 0.26 * snap + tremble + Math.sin(t * w(0.8)) * 0.02 + id.tilt,
    dx: 30 * reach - 12 * pull - 14 * snap + id.dx,
    lift: 42 * reach + chomp * 16 + snap * 10 + id.lift,
    sx: 1 + chomp * 0.08 - snap * 0.04,
    sy: (1 - chomp * 0.11 + snap * 0.06 + reach * 0.05) * id.sy,
  };
}

/** Where his toes grip (card units) at his stance: the right of his toes, a little up from the sole. */
function toesAt(b: ReturnType<typeof bobAt>): [number, number] {
  const k = BOB.w / 220;
  const lx = 104 * k * b.sx;
  const ly = -16 * k * b.sy;
  const c = Math.cos(b.tilt);
  const s = Math.sin(b.tilt);
  return [BOB.x + b.dx + lx * c - ly * s, BOB.y - b.lift + lx * s + ly * c];
}

/** The slice: in place in the moon, or pulled out along its middle line towards his toes and then held in them, turned
 *  to point up; bitten from its tip. */
function drawSlice(ctx: Ctx, P: Parts, t: number): { cx: number; cy: number } {
  const s = sliceState(t);
  const ux = Math.cos(SL.a);
  const uy = Math.sin(SL.a);
  // its crust's middle in the moon, and the toes it's carried to
  const c0x = MOON.x + ux * (MOON.r - 6);
  const c0y = MOON.y + uy * (MOON.r - 6);
  const b = bobAt(t);
  const [tx, ty] = toesAt(b);
  const k = s.out;
  const held = sstep(0.7, 1, k);
  // (in his toes from the grip: the crust goes where they go, sliding to them as he takes hold)
  const take = k > 0 ? sstep(T.pull0 - 0.05, T.pull0 + 0.3, t) : 0;
  // (out of the moon along its line first, then over into his toes)
  const ox = (tx - c0x) * take;
  const oy = (ty - c0y) * take;
  // turned from its place (crust down-left) to stand point-up out of his toes
  const rot = lerp(0, -0.55, held) + held * Math.sin(t * w(3)) * 0.05;
  const img = P.slice;
  const [bc, bx] = P.bit;
  const eaten = s.bites;
  if (eaten >= 3.98 && s.wax <= 0) return { cx: 0, cy: 0 };
  // (the slice whole, or a copy with the bites cut out of it on the scratch canvas)
  let src: HTMLCanvasElement = img;
  if (eaten > 0 && s.wax <= 0) {
    src = bc;
    bx.setTransform(1, 0, 0, 1, 0, 0);
    bx.clearRect(0, 0, bc.width, bc.height);
    bx.drawImage(img, 0, 0);
    bx.translate(bc.width / 2, bc.height / 2);
    // bites out of the tip: scalloped round holes, each a little further down the slice
    bx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < Math.ceil(eaten); i++) {
      const f = sat(eaten - i);
      const d = 10 + i * 22;
      for (const [o, rr] of [[-7, 9], [0, 11], [7, 9]] as const) {
        const a = SL.a + (o / (d + 8)) * 1.2;
        bx.beginPath();
        bx.arc(Math.cos(a) * d, Math.sin(a) * d, rr * f * (i === 3 ? 2.6 : 1), 0, TAU);
        bx.fill();
      }
    }
    bx.globalCompositeOperation = 'source-over';
  }
  ctx.save();
  if (s.wax > 0) {
    // back in the moon, waxing: drawn in place, fading in from its middle with a glow
    ctx.translate(MOON.x, MOON.y);
    ctx.globalAlpha = s.wax;
    ctx.drawImage(src, -src.width / 2, -src.height / 2);
    ctx.restore();
    const gl = Math.sin(s.wax * Math.PI);
    glowFast(ctx, MOON.x + ux * MOON.r * 0.5, MOON.y + uy * MOON.r * 0.5, 60, '#ffd88a', gl * 0.45);
    glowFast(ctx, BOB.x + 40, BOB.y - 60, 90, '#ffd890', gl * 0.2);
    return { cx: c0x, cy: c0y };
  }
  ctx.translate(c0x + ox, c0y + oy);
  ctx.rotate(rot);
  // (the canvas's middle is the slice's tip: the crust's middle sits MOON.r - 6 out along SL.a)
  ctx.translate(-ux * (MOON.r - 6), -uy * (MOON.r - 6));
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  ctx.restore();
  return { cx: c0x + ox, cy: c0y + oy };
}

/** The strings of cheese from the cut faces to the slice's sides, stretching thinner as it's pulled, snapping. */
function cheese(ctx: Ctx, t: number): void {
  const s = sliceState(t);
  if (t < T.pull0 || t > T.snap + 0.5) return;
  const out = Math.min(s.out, 0.7) / 0.7;
  // (the slice goes where his toes take it: drawSlice's offset)
  const [tx, ty] = toesAt(bobAt(t));
  const take = sstep(T.pull0 - 0.05, T.pull0 + 0.3, t);
  const c0x = MOON.x + Math.cos(SL.a) * (MOON.r - 6);
  const c0y = MOON.y + Math.sin(SL.a) * (MOON.r - 6);
  const offX = (tx - c0x) * take;
  const offY = (ty - c0y) * take;
  const snapK = sat((t - T.snap) / 0.5);
  for (let i = 0; i < 5; i++) {
    const side = i % 2 ? 1 : -1;
    const d = 22 + i * 13;
    const a = SL.a + side * SL.half;
    const ax = MOON.x + Math.cos(a) * d;
    const ay = MOON.y + Math.sin(a) * d;
    const bx = ax + offX;
    const by = ay + offY;
    const sag = 6 + out * 14 + i * 2;
    const wd = Math.max(3, 7 - out * 3 - i * 0.3);
    ctx.lineCap = 'round';
    if (snapK > 0) {
      // snapped: each half springs back and droops
      const k = 1 - snapK;
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2 + sag;
      for (const [px, py] of [[ax, ay], [bx, by]] as const) {
        ctx.strokeStyle = rgba('#ffe07a', k);
        ctx.lineWidth = wd;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(lerp(mx, px, snapK * 0.6), lerp(my, py, snapK * 0.4) + 6 * snapK, lerp(mx, px, 0.5 + snapK * 0.4), lerp(my + 8, py + 6, snapK));
        ctx.stroke();
      }
      continue;
    }
    ctx.strokeStyle = rgba('#b07a28', 0.6);
    ctx.lineWidth = wd + 1.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#ffe07a';
    ctx.lineWidth = wd;
    ctx.stroke();
    ctx.strokeStyle = rgba('#fffbe0', 0.75);
    ctx.lineWidth = wd * 0.35;
    ctx.beginPath();
    ctx.moveTo(ax, ay - wd * 0.2);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag - wd * 0.3, bx, by - wd * 0.2);
    ctx.stroke();
  }
}

/** Crumbs from each bite tumbling down towards the village, turning, gone by the next loop. */
function crumbs(ctx: Ctx, t: number): void {
  let i = 0;
  for (const tb of [T.snap, ...T.bite, T.gone]) {
    const k = t - tb;
    i++;
    if (k < 0 || k > 2.2) continue;
    // (where the slice's tip was at that bite: above his toes)
    const b0 = bobAt(tb);
    const [x0, y0] = toesAt(b0);
    for (let j = 0; j < 6; j++) {
      const h = hash(i * 31 + j);
      const vx = (h - 0.5) * 60;
      const vy = -30 - hash(i * 7 + j * 3) * 40;
      const x = x0 + 10 + vx * k;
      const y = y0 - 50 + vy * k + 110 * k * k;
      const a = 1 - sstep(1.4, 2.2, k);
      const sz = 3 + hash(j * 13 + i) * 2.6;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(k * (4 + h * 6));
      ctx.fillStyle = rgba(j % 3 ? '#e8b85a' : '#c8642e', a);
      ctx.fillRect(-sz, -sz * 0.7, sz * 2, sz * 1.4);
      ctx.fillStyle = rgba('#fff0c0', a * 0.7);
      ctx.fillRect(-sz, -sz * 0.7, sz * 2, sz * 0.5);
      ctx.restore();
    }
  }
}

/** Bob on the top rung, leaning, pulling, chomping. */
function bob(ctx: Ctx, P: Parts, t: number): void {
  const b = bobAt(t);
  const st = { tilt: b.tilt, lift: b.lift * (220 / BOB.w), sx: b.sx, sy: b.sy };
  groundShadow(ctx, BOB.x + b.dx + 4, BOB.y + 1, BOB.w * 0.36, 3, 0.45, '#04060e');
  drawLitFoot(ctx, P.bob, st, BOB.x + b.dx, BOB.y, BOB.w);
}

/** The village's windows breathing, a star or two twinkling, fireflies over the meadow. */
function lights(ctx: Ctx, t: number): void {
  for (let i = 0; i < WINDOWS.length; i++) {
    const [x] = WINDOWS[i];
    const on = 0.55 + 0.45 * Math.sin(t * w(0.6 + i * 0.13) + i * 1.7);
    // (just under each roof's eave: a warm window and its glow)
    const y = WINY[i];
    ctx.fillStyle = rgba('#ffd27a', 0.6 + on * 0.4);
    ctx.fillRect(x - 1.6, y - 2, 3.2, 3);
    glowFast(ctx, x, y, 7, '#ffc060', on * 0.35);
  }
  // twinkling stars
  for (let i = 0; i < 6; i++) {
    const x = hash(i * 9 + 1) * 250 + 10;
    const y = hash(i * 5 + 2) * 150 + 10;
    const k = Math.max(0, Math.sin(t * w(1.2 + hash(i) * 1.5) + i * 2.1)) ** 6;
    if (k < 0.02) continue;
    ctx.strokeStyle = rgba('#ffffff', k * 0.9);
    ctx.lineWidth = 0.8;
    const l = 3 + k * 3;
    ctx.beginPath();
    ctx.moveTo(x - l, y);
    ctx.lineTo(x + l, y);
    ctx.moveTo(x, y - l);
    ctx.lineTo(x, y + l);
    ctx.stroke();
  }
  // fireflies wandering over the meadow below, each on its own looping path
  for (let i = 0; i < 9; i++) {
    const cx = 60 + hash(i + 40) * 460;
    const cy = 246 + hash(i + 50) * 44;
    const x = cx + Math.sin(t * w(0.5 + hash(i + 60) * 0.5) + i) * 16;
    const y = cy + Math.sin(t * w(0.7 + hash(i + 70) * 0.6) + i * 2) * 7;
    const blink = Math.max(0, Math.sin(t * w(0.9 + hash(i + 80) * 0.8) + i * 1.3)) ** 2;
    if (blink < 0.03) continue;
    glowFast(ctx, x, y, 7, '#d8ff7a', blink * 0.8);
    ctx.fillStyle = rgba('#f4ffc0', blink);
    ctx.beginPath();
    ctx.arc(x, y, 1.1, 0, TAU);
    ctx.fill();
  }
}

/** The windows' heights (worked out once from the village's slope in `hills`). */
const WINY: number[] = WINDOWS.map(([x, dy]) => {
  const rr = rng(9);
  const ph = [rr() * 6, rr() * 6, rr() * 6];
  const y0 = HZ + 22;
  const amp = 30;
  const yAt = y0 - amp * (0.5 + 0.3 * Math.sin(x * 0.011 + ph[0]) + 0.2 * Math.sin(x * 0.027 + ph[1]) + 0.08 * Math.sin(x * 0.09 + ph[2]));
  return yAt + dy * 18;
});

function scene(ctx: Ctx, P: Parts, t: number, live = false): void {
  liveNow = live;
  if (live) riverGlints(ctx, t);
  lights(ctx, t);
  cheese(ctx, t);
  // (held, the slice's crust is tucked under his toes: drawn first; in the moon (in place or waxing back) it's in front)
  const s = sliceState(t);
  if (s.out > 0.02 && s.wax <= 0 && s.bites < 3.98) {
    drawSlice(ctx, P, t);
    // (his toes' shade on the crust where they grip it)
    const [tx, ty] = toesAt(bobAt(t));
    groundShadow(ctx, tx - 4, ty + 2, 16, 5, 0.55, '#3a1a08');
    bob(ctx, P, t);
  } else {
    bob(ctx, P, t);
    drawSlice(ctx, P, t);
  }
  crumbs(ctx, t);
}

export const MIDNIGHTSNACK_CARD: CardSceneSpec = {
  id: 'midnightsnack',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 140, r: 100 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'sky', draw: (ctx, r) => sky(ctx, r) },
    { id: 'moon', box: { x: MOON.x - 130, y: MOON.y - 130, w: 260, h: 260 }, draw: (ctx, r) => {
      gapSky(ctx, r);
      moonCut(ctx);
      // (its own light blooming over its face: the brightest thing in the sky)
      ctx.save();
      ctx.beginPath();
      ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
      ctx.clip();
      glowAt(ctx, MOON.x, MOON.y, MOON.r * 1.25, '#fff8dc', 0.22);
      ctx.restore();
    } },
    { id: 'clouds', draw: (ctx, r) => clouds(ctx, r) },
    { id: 'hills', box: { x: 0, y: HZ - 60, w: W, h: H - HZ + 60 }, draw: (ctx, r) => hills(ctx, r) },
    { id: 'near', box: { x: -10, y: 190, w: 350, h: 110 }, draw: (ctx, r) => {
      nearHill(ctx, r);
      ladder(ctx);
      // (turf over the ladder's feet, where they sink into the hill)
      for (let i = 0; i < 40; i++) {
        const x = LAD.bx - 60 + r() * 120;
        const y = LAD.by - 4 + r() * 10;
        const h = 5 + r() * 9;
        ctx.strokeStyle = r() < 0.35 ? rgba('#7a92d8', 0.6) : rgba('#0a1030', 0.9);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 1, y - h * 0.6, x + (r() - 0.4) * 5, y - h);
        ctx.stroke();
      }
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8ecff', 0.04, { warm: '#ffd8a0', cool: '#5a6ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#04061a', 0.5),
};

registerCardScene(MIDNIGHTSNACK_CARD, (k) => {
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
      scene(ctx, partsAt(), t, true);
    },
  };
});
