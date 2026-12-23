// Bottomless Pizza's card (Legendary: full art, layered, tilting): the vending machine at the end of the world (run 17's
// concept gate, B3). A lone vending machine on a salt flat at night under the Milky Way, its glass the only light for
// miles, humming; its power cord runs off across the salt to nowhere. Behind the glass the pizzas stand on their edges
// in their spiral coils, a stack going back into the machine for ever. Tattoo Tony hops up and taps it with his toes;
// one coil turns, its whole row shuffles forward a slot (a new one out of the dark at the back) and the front pizza tips
// off and drops: CLUNK (the machine jolts, the tube flickers); the flap swings and the pizza slides out of the tray
// across the salt, on and on towards us and away past the card's edge, where the last one went. Deadpan and lonely:
// moths round the glass, a flicker, the display reading ∞.
//
// Far to near: the sky and the salt (depth 0.85: the Milky Way, the far ranges, the hexagons of the crust running back
// lit in the machine's pool, the glass's glow mirrored in the wet), the machine (a sprite at 0.5: it jolts on the
// clunk); live: the turning coil, the drop, the flap, the pizzas sliding out, Tony, the moths, the flicker.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { stars } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { type Ground, groundShade, groundZ } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { fbm, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid, reliefTopSteps } from './cardBits';

const C = cardCache('bottomless');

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

/** The horizon (we're low on the salt), the ground plane. */
const HZ = 318;
const G: Ground = { horizon: HZ, vx: 280, foot: H, w: W };
/** The machine: its front face, its side, its glass, the panel beside it, the tray under it. */
const M = { x0: 300, x1: 512, top: 44, base: 378, side: 26 };
const GL = { x0: 312, x1: 440, top: 100, bot: 306 };
const PANEL = { x0: 450, x1: 502, top: 104, bot: 300 };
const TRAY = { x0: 316, x1: 418, top: 318, bot: 352 };
/** Inside the glass: the point the shelves run back to (it never ends), the coils (rows and columns). */
const VP = { x: 560, y: 176 };
const ROWS = [128, 180, 232, 284];
const COLS = [350];
const DISC = 23;
/** The coil that turns (the second row from the bottom, on the left: over the tray). */
const ACTIVE = { row: 2, col: 0 };
const SLOTS = 12;
/** Each row's pizza (the turning coil's is the pepperoni that slides out). */
const KINDS = ['margherita', 'hawaiian', 'pepperoni', 'veggie'];
/** Tony's place on the salt (his sole). */
const TONY = { x: 196, y: 398 };

// ——— the sky and the salt ———

/** The Milky Way's line across the sky: up out of the horizon on the left (its core low there), arching over to the top
 *  beside the machine. */
const mwAt = (u: number): [number, number] => [lerp(10, 330, u) - Math.sin(u * Math.PI) * 40, lerp(330, -40, u)];

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 4);
  g.addColorStop(0, '#05060e');
  g.addColorStop(0.55, '#0c1024');
  g.addColorStop(0.85, '#18203a');
  g.addColorStop(1, '#24304a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 4);
  // the airglow: a faint green-teal band low over the horizon
  const ag = ctx.createLinearGradient(0, HZ - 70, 0, HZ);
  ag.addColorStop(0, rgba('#3a6a5a', 0));
  ag.addColorStop(1, rgba('#3a6a5a', 0.25));
  ctx.fillStyle = ag;
  ctx.fillRect(0, HZ - 70, W, 70);
  // the Milky Way: a soft river of light along its line, brightest low on the left (the core), dark lanes of dust in it
  softly(ctx, { x: -60, y: -60, w: W + 120, h: HZ + 80 }, (c) => {
    for (let i = 0; i < 260; i++) {
      const u = r();
      const [x, y] = mwAt(u);
      const n = (r() + r() - 1) * 1.6;
      const wd = 30 + 16 * Math.sin(u * 5 + 1);
      const core = Math.exp(-((u - 0.16) ** 2) / 0.012) * 0.35;
      c.fillStyle = rgba(mix('#7a82b0', '#d8b898', core), 0.016 + core * 0.014);
      c.beginPath();
      c.ellipse(x + n * wd * 0.5, y + n * wd * 0.7, wd * (0.5 + r() * 0.5), wd * (0.4 + r() * 0.3), r() * TAU, 0, TAU);
      c.fill();
    }
  }, 0.25, 'lighter');
  // its dust lanes
  softly(ctx, { x: -60, y: -60, w: W + 120, h: HZ + 80 }, (c) => {
    c.strokeStyle = rgba('#05060e', 0.22);
    c.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      c.lineWidth = 3 + k * 3;
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const [x, y] = mwAt(u);
        const off = Math.sin(u * 9 + k * 2) * 8 + (k - 0.5) * 10 + fbm(u * 6, k, 2, 3) * 10;
        c.lineTo(x + off * 0.5, y + off);
      }
      c.stroke();
    }
  }, 0.25);
  // stars: everywhere, thick along the river
  stars(ctx, r, { x: 0, y: 0, w: W, h: HZ - 10 }, 420, '#eef0ff');
  for (let i = 0; i < 1400; i++) {
    const u = r();
    const [x, y] = mwAt(u);
    const n = (r() + r() + r() - 1.5) * 0.9;
    const px = x + n * 30;
    const py = y + n * 44;
    if (py > HZ - 4) continue;
    ctx.fillStyle = rgba(r() < 0.3 ? '#fff0d8' : '#e8ecff', 0.2 + r() * 0.5);
    ctx.fillRect(px, py, 0.9, 0.9);
  }
  // a few bright ones with a glint
  for (let i = 0; i < 9; i++) {
    const x = r() * W;
    const y = r() * (HZ - 60);
    glowFast(ctx, x, y, 7, '#f0f4ff', 0.5);
    ctx.fillStyle = rgba('#ffffff', 0.7);
    ctx.fillRect(x - 3, y - 0.4, 6, 0.8);
    ctx.fillRect(x - 0.4, y - 3, 0.8, 6);
  }
  // the far ranges along the horizon, faint under the starlight
  for (const [col, amp, base, seed] of [
    ['#1e2840', 16, HZ - 2, 3],
    ['#161c30', 9, HZ, 7],
  ] as [string, number, number, number][]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, HZ + 4);
    for (let x = 0; x <= W; x += 6) {
      const hgt = amp * (0.35 + fbm(x * 0.008, seed, 3, seed)) * (x > 280 ? 0.7 : 1);
      ctx.lineTo(x, base - hgt);
    }
    ctx.lineTo(W, HZ + 4);
    ctx.closePath();
    ctx.fill();
  }
}

/** The machine's base on the salt in the ground's own coordinates (for its pool of light). */
const MZ = groundZ(G, M.base);
const MX = ((M.x0 + M.x1) / 2 - 40 - G.vx) * MZ;

/** The salt crust as a ground shader: a net of raised hexagonal ridges running back to the horizon, damp and dark in
 *  the night, lit white and cold in the machine's pool (the ridges catching it, the cells' wet floors glossy). */
function saltShader(): (X: number, Z: number, fw: number) => [number, number, number, number] {
  const s = 92;
  const s3 = Math.sqrt(3);
  const focal = G.w * 0.9;
  return (X0, Z, fw) => {
    // the crust's cells: a hex grid (pointy-top) in the ground's plane, warped so no two cells are alike
    const X = X0 + (vnoise(X0 * 0.012, Z * 0.012, 21) - 0.5) * 70;
    Z = Z + (vnoise(X0 * 0.012, Z * 0.012, 23) - 0.5) * 70;
    const q = ((s3 / 3) * X - Z / 3) / s;
    const rr = ((2 / 3) * Z) / s;
    let cx = Math.round(q);
    let cz = Math.round(rr);
    const cy0 = Math.round(-q - rr);
    const dq = Math.abs(cx - q);
    const dr = Math.abs(cz - rr);
    const ds = Math.abs(cy0 - (-q - rr));
    if (dq > dr && dq > ds) cx = -cz - cy0;
    else if (dr > ds) cz = -cx - cy0;
    const hx = s * s3 * (cx + cz / 2);
    const hz = s * 1.5 * cz;
    const dx = X - hx;
    const dz = Z - hz;
    const hd = Math.max(Math.abs(dx), Math.abs(dx * 0.5 + dz * (s3 / 2)), Math.abs(dx * 0.5 - dz * (s3 / 2)));
    const edge = (s * s3) / 2 - hd;
    const ridgeW = 6 + vnoise(X * 0.05, Z * 0.05, 3) * 6 + fw * 1.2;
    const ridge = edge < ridgeW ? (1 - edge / ridgeW) ** 1.5 : 0;
    // the machine's pool: strong round its foot, spilling forward
    const pd = Math.hypot((X - MX) / 1.0, (Z - MZ * focal) * 0.9);
    const pool = Math.exp(-((pd / 1100) ** 2)) * 1.25 + 0.22 * Math.exp(-((pd / 2800) ** 2));
    const n = vnoise(X * 0.03, Z * 0.03, 5) * 0.5 + vnoise(X * 0.006, Z * 0.006, 9) * 0.5;
    const grit = vnoise(X * 0.5, Z * 0.5, 13);
    // fine cracks in the crust inside each cell
    const cr = Math.abs(vnoise(X * 0.045, Z * 0.045, 17) - 0.5);
    const crack = cr < 0.02 + fw * 0.002 ? 0.6 : 0;
    // the ridge's lit top (towards the machine, behind and to the right) and its shaded foot on our side
    const side = 0;
    const amb = 0.11 + n * 0.04;
    const lit = amb + pool;
    // matte crust, off-white; the ridges raised and whiter
    const salt = ridge ? 0.72 + ridge * 0.5 : 0.56 + n * 0.08 + grit * 0.07 - crack * 0.18 - side * 0.2;
    const k = Math.min(1.35, salt * lit);
    const cool = 1 - pool * 0.5;
    return [Math.min(255, 196 * k + 6 * cool), Math.min(255, 206 * k + 10 * cool), Math.min(255, 226 * k + 26 * cool), 0];
  };
}

function salt(ctx: Ctx, r: R): void {
  const box = { x: 0, y: HZ, w: W, h: H - HZ };
  groundShade(ctx, box, G, { color: '#2a344e', far: 0.9 }, saltShader(), { bloom: 0 });
  // the one light: the glass's, falling on the crust in a pool in front of the machine and spreading forward; the
  // salt beyond it sinks into the night
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.translate(370, M.base + 30);
  ctx.scale(1, 0.4);
  const dim = ctx.createRadialGradient(0, 0, 40, 0, 0, 560);
  dim.addColorStop(0, '#ffffff');
  dim.addColorStop(0.3, '#d8deea');
  dim.addColorStop(0.65, '#6a7490');
  dim.addColorStop(1, '#2a3048');
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = dim;
  ctx.fillRect(-700, -900, 1400, 1800);
  ctx.globalCompositeOperation = 'lighter';
  const pool = ctx.createRadialGradient(0, -20, 10, 0, 0, 300);
  pool.addColorStop(0, rgba('#d8ecff', 0.4));
  pool.addColorStop(0.5, rgba('#a8c8f0', 0.12));
  pool.addColorStop(1, rgba('#a8c8f0', 0));
  ctx.fillStyle = pool;
  ctx.fillRect(-400, -400, 800, 800);
  ctx.restore();
  // the glass's glow mirrored in the wet crust under the machine, smeared down; the header's red faintly
  softly(ctx, { x: GL.x0 - 60, y: M.base - 6, w: GL.x1 - GL.x0 + 120, h: 200 }, (c) => {
    const g = c.createLinearGradient(0, M.base, 0, M.base + 170);
    g.addColorStop(0, rgba('#cfe8ff', 0.22));
    g.addColorStop(1, rgba('#cfe8ff', 0));
    c.fillStyle = g;
    c.fillRect(GL.x0 + 6, M.base, GL.x1 - GL.x0 - 12, 90);
    c.fillStyle = rgba('#ff5a3a', 0.12);
    c.fillRect(M.x0 + 10, M.base + 40, M.x1 - M.x0 - 20, 40);
  }, 0.25, 'lighter');
  // the sky mirrored in the wet crust: the stars faintly, and the Milky Way's glow where it meets the horizon
  {
    const sr = (rr: number) => () => {
      rr = (rr * 16807) % 2147483647;
      return rr / 2147483647;
    };
    const q = sr(97);
    for (let i = 0; i < 160; i++) {
      const x = q() * W;
      const d = q() ** 1.6;
      const y = HZ + 2 + d * (H - HZ - 20);
      ctx.fillStyle = rgba('#dfe6ff', (0.35 - d * 0.25) * (0.4 + q() * 0.6));
      ctx.fillRect(x, y, 0.9, 0.9 + d * 0.8);
    }
    const mg0 = ctx.createRadialGradient(40, HZ + 6, 4, 40, HZ + 30, 120);
    mg0.addColorStop(0, rgba('#a8a0b8', 0.08));
    mg0.addColorStop(1, rgba('#a8a0b8', 0));
    ctx.fillStyle = mg0;
    ctx.fillRect(0, HZ, 200, 140);
  }
  // the machine's dark body mirrored under it
  ctx.save();
  const mg = ctx.createLinearGradient(0, M.base, 0, M.base + 120);
  mg.addColorStop(0, rgba('#0a0e1a', 0.5));
  mg.addColorStop(1, rgba('#0a0e1a', 0));
  ctx.fillStyle = mg;
  ctx.fillRect(M.x0 - M.side, M.base, M.x1 - M.x0 + M.side, 120);
  ctx.restore();
  // the power cord: out of the machine's back, across the salt to nowhere (thinner and lost in the dark)
  ctx.save();
  ctx.lineCap = 'round';
  const cord = (lw: number, col: string, dy: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(M.x0 - 12, M.base - 6 + dy);
    ctx.bezierCurveTo(250, 376 + dy, 200, 356 + dy, 150, 350 + dy);
    ctx.bezierCurveTo(110, 346 + dy, 86, 342 + dy, 62, 341 + dy);
    ctx.stroke();
  };
  cord(2.6, '#06080e', 0);
  cord(0.8, rgba('#9ab0d0', 0.5), -0.9);
  // ...to its plug, lying on the salt: it isn't plugged into anything
  ctx.fillStyle = '#10141c';
  ctx.beginPath();
  ctx.roundRect(50, 337, 13, 8, 2);
  ctx.fill();
  ctx.fillStyle = rgba('#9ab0d0', 0.5);
  ctx.fillRect(51, 337.5, 11, 1);
  ctx.fillStyle = '#b8c4d4';
  ctx.fillRect(44, 338.5, 6, 1.4);
  ctx.fillRect(44, 341.5, 6, 1.4);
  ctx.restore();
  // the near salt calm under the text: a soft darkening to the card's foot
  const ng = ctx.createLinearGradient(0, 430, 0, H);
  ng.addColorStop(0, rgba('#05060e', 0));
  ng.addColorStop(1, rgba('#05060e', 0.35));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 430, W, H - 430);
  // a few salt crystals glinting in the pool
  for (let i = 0; i < 40; i++) {
    const y = lerp(M.base + 4, 520, r() ** 1.5);
    const x = lerp(180, 520, r());
    const a = Math.max(0, 1 - Math.hypot(x - 380, (y - M.base) * 2) / 200);
    if (a <= 0) continue;
    ctx.fillStyle = rgba('#ffffff', 0.7 * a);
    ctx.fillRect(x, y, 1.2, 1.2);
  }
}

// ——— the machine ———

/** The pizza standing on its edge in a coil, seen from the front (its face to us), from its sprite: at its slot (0 at the
 *  front, further back towards the point the shelves run to, smaller and darker). */
function slotAt(row: number, col: number, s: number): { x: number; y: number; k: number; dim: number } {
  const f = 1 / (1 + s * 0.2);
  return { x: lerp(VP.x, COLS[col], f), y: lerp(VP.y, ROWS[row] - DISC, f), k: f, dim: 1 - f };
}

/** The coil's wire round one pizza's place: a loop of steel seen from the front at its turn (a whole turn a slot). */
function coilLoop(ctx: Ctx, x: number, y: number, k: number, ph: number, a: number): void {
  const rx = DISC * 1.05 * k;
  const ry = DISC * 1.05 * k;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineWidth = Math.max(0.6, 1.6 * k);
  ctx.strokeStyle = '#5a6270';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, Math.PI * 0.05, Math.PI * 0.95);
  ctx.stroke();
  // its glint where the tube's light catches it, going round as it turns
  const ga = Math.PI * (0.1 + 0.8 * ((ph % 1) + 1) % 1);
  ctx.strokeStyle = rgba('#e8f4ff', 0.8);
  ctx.lineWidth = Math.max(0.5, 1.1 * k);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, ga - 0.18, ga + 0.18);
  ctx.stroke();
  ctx.restore();
}

/** Inside the glass: the shelves running back into the dark for ever (their lips, the coils' rows of pizzas going
 *  back), lit from the tube along the top; the active coil is left out (the live code draws it). */
function interior(ctx: Ctx, P: { faces: HTMLCanvasElement[] }, skipActive: boolean): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(GL.x0, GL.top, GL.x1 - GL.x0, GL.bot - GL.top);
  ctx.clip();
  // the back: dark, a tunnel running to the point
  const g = ctx.createRadialGradient(VP.x, VP.y, 2, VP.x, VP.y, 230);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.45, '#05080e');
  g.addColorStop(1, '#2a3444');
  ctx.fillStyle = g;
  ctx.fillRect(GL.x0, GL.top, GL.x1 - GL.x0, GL.bot - GL.top);
  // the walls' lines running back to the point
  ctx.strokeStyle = rgba('#5a6a80', 0.35);
  ctx.lineWidth = 0.8;
  for (const [x, y] of [
    [GL.x0, GL.top],
    [GL.x1, GL.top],
    [GL.x0, GL.bot],
    [GL.x1, GL.bot],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(VP.x, VP.y);
    ctx.stroke();
  }
  // the shelves: each row's lip, and its run back (a band narrowing to the point)
  for (const [ri, ry] of ROWS.entries()) {
    // (the shelf's plane running back to the point: a lit lip at the front, its top a band narrowing away)
    ctx.fillStyle = rgba('#2a3240', 0.9);
    ctx.beginPath();
    ctx.moveTo(GL.x0, ry + 2);
    ctx.lineTo(GL.x1, ry + 2);
    ctx.lineTo(VP.x, VP.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8b4c4';
    ctx.fillRect(GL.x0, ry + 1, GL.x1 - GL.x0, 3);
    ctx.fillStyle = rgba('#e8f0ff', 0.5);
    ctx.fillRect(GL.x0, ry + 1, GL.x1 - GL.x0, 0.8);
    // price tags on its lip
    for (const cx of COLS) {
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(cx - 6, ry + 4, 12, 5);
      ctx.fillStyle = '#c8301e';
      ctx.fillRect(cx - 4, ry + 5.5, 8, 2);
    }
    // the pizzas in each coil, back to front
    for (const [ci] of COLS.entries()) {
      if (skipActive && ri === ACTIVE.row && ci === ACTIVE.col) continue;
      for (let s = SLOTS; s >= 0; s--) coilPizza(ctx, P.faces[ri], ri, ci, s, 0);
    }
  }
  ctx.restore();
}

/** One pizza in a coil at slot s (fractional while the coil turns) with its loop of wire, lit by the tube and dimmer
 *  further back. */
function coilPizza(ctx: Ctx, face: HTMLCanvasElement, row: number, col: number, s: number, ph: number): void {
  const p = slotAt(row, col, s);
  const size = DISC * 2 * p.k;
  if (size < 1.5) return;
  const light = Math.min(1, p.k ** 2 * (1 - row * 0.05) * 1.15);
  // (seen a little from the left: narrower across; further back, in the dark)
  const fw = face.width * p.k * 0.86;
  ctx.drawImage(face, p.x - fw / 2, p.y - (face.height / 2) * p.k, fw, face.height * p.k);
  if (light < 0.99) {
    ctx.fillStyle = rgba('#03050a', (1 - light) * 0.9);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, (fw / 2) * 0.92, (face.height / 2) * p.k * 0.92, 0, 0, TAU);
    ctx.fill();
  }
  coilLoop(ctx, p.x, p.y, p.k, s + ph, Math.min(1, light * 1.3));
}

/** The machine: an old enamelled cabinet, cream gone grey with years of dust, its corners rounded and chipped, rust
 *  bleeding from its bolts; a backlit red header lettered PIZZA; the glass in a chrome frame with the pizzas behind it
 *  (the turning coil left out); a panel of buttons beside it with a coin slot and a little display reading ∞; the tray
 *  under the glass with its flap; a kick plate scuffed with toe prints; its side in the night's shade. */
function machine(ctx: Ctx, r: R): void {
  const { x0, x1, top, base, side } = M;
  groundShadow(ctx, (x0 + x1) / 2 - 10, base + 2, (x1 - x0) * 0.62, 10, 0.7, '#02040a');
  // the side, turned from us: in the night's shade, the Milky Way's faint light down its edge
  const sp = new Path2D();
  sp.moveTo(x0, top);
  sp.lineTo(x0 - side, top + 10);
  sp.lineTo(x0 - side, base - 4);
  sp.lineTo(x0, base);
  sp.closePath();
  ctx.save();
  ctx.clip(sp);
  surface(ctx, r, { x: x0 - side, y: top, w: side, h: base - top }, '#3a3e4a', { cells: 2, mottle: 0.3, strokes: 0.1, grain: 0.25 });
  const sg = ctx.createLinearGradient(x0 - side, 0, x0, 0);
  sg.addColorStop(0, rgba('#8090b8', 0.25));
  sg.addColorStop(1, rgba('#000000', 0.25));
  ctx.fillStyle = sg;
  ctx.fillRect(x0 - side, top, side, base - top);
  ctx.restore();
  // the front
  const fp = new Path2D();
  fp.roundRect(x0, top, x1 - x0, base - top, 6);
  const fb = { x: x0, y: top, w: x1 - x0, h: base - top };
  ctx.save();
  ctx.clip(fp);
  surface(ctx, r, fb, '#8a909c', { warm: '#b8c0cc', cool: '#4a5262', cells: 3, mottle: 0.35, strokes: 0.15, strokeAng: Math.PI / 2, grain: 0.3 });
  texture(ctx, 'worn', 'alpha', fb, { scale: 120, alpha: 0.5 });
  bump(ctx, 'worn', 'alpha', fb, { scale: 120, alpha: 0.25, light: [0.3, -1] });
  // the glass's light on the enamel round it, falling off; the dark of the night at its edges
  glowFast(ctx, (GL.x0 + GL.x1) / 2, (GL.top + GL.bot) / 2, 190, '#cfe4ff', 0.28);
  const eg = ctx.createLinearGradient(x0, 0, x1, 0);
  eg.addColorStop(0, rgba('#000000', 0.15));
  eg.addColorStop(0.2, rgba('#000000', 0));
  eg.addColorStop(0.85, rgba('#000000', 0));
  eg.addColorStop(1, rgba('#000000', 0.3));
  ctx.fillStyle = eg;
  ctx.fillRect(x0, top, x1 - x0, base - top);
  // dust settled in the lower half and rust bleeding down from the bolts
  const dg = ctx.createLinearGradient(0, base - 90, 0, base);
  dg.addColorStop(0, rgba('#5a5040', 0));
  dg.addColorStop(1, rgba('#5a5040', 0.45));
  ctx.fillStyle = dg;
  ctx.fillRect(x0, base - 90, x1 - x0, 90);
  for (const [bx, by] of [
    [x0 + 8, top + 56],
    [x1 - 8, top + 56],
    [x0 + 8, base - 30],
    [x1 - 8, base - 30],
  ]) {
    ctx.fillStyle = '#2a2a30';
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, TAU);
    ctx.fill();
    const rg = ctx.createLinearGradient(0, by, 0, by + 30);
    rg.addColorStop(0, rgba('#8a4a1a', 0.5));
    rg.addColorStop(1, rgba('#8a4a1a', 0));
    ctx.fillStyle = rg;
    ctx.fillRect(bx - 1.2, by, 2.4, 30);
  }
  ctx.restore();
  // the chrome edge of the front, lit along its top and left by the sky
  ctx.strokeStyle = rgba('#c8d4ec', 0.45);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0 + 2, base - 4);
  ctx.lineTo(x0 + 2, top + 4);
  ctx.lineTo(x1 - 4, top + 2);
  ctx.stroke();
  ctx.strokeStyle = rgba('#05060a', 0.7);
  ctx.lineWidth = 1.2;
  ctx.stroke(fp);
  // the header: a backlit red panel, PIZZA in cream, its light bleeding round the letters
  const hb = { x: x0 + 10, y: top + 8, w: x1 - x0 - 20, h: 40 };
  const hg = ctx.createLinearGradient(0, hb.y, 0, hb.y + hb.h);
  hg.addColorStop(0, '#c8301e');
  hg.addColorStop(1, '#7a140c');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.roundRect(hb.x, hb.y, hb.w, hb.h, 4);
  ctx.fill();
  glowFast(ctx, hb.x + hb.w / 2, hb.y + hb.h / 2, 80, '#ff6a3a', 0.25);
  ctx.save();
  ctx.font = "30px 'Lilita One', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#ffd8a0', 0.4);
  ctx.fillText('PIZZA', hb.x + hb.w / 2, hb.y + hb.h / 2 + 2);
  ctx.fillStyle = '#fff2d8';
  ctx.fillText('PIZZA', hb.x + hb.w / 2, hb.y + hb.h / 2 + 1);
  ctx.restore();
  ctx.strokeStyle = rgba('#2a0806', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(hb.x, hb.y, hb.w, hb.h, 4);
  ctx.stroke();
  // the glass's chrome frame
  ctx.fillStyle = '#1a1e26';
  ctx.fillRect(GL.x0 - 6, GL.top - 6, GL.x1 - GL.x0 + 12, GL.bot - GL.top + 12);
  ctx.strokeStyle = rgba('#d8e4f4', 0.6);
  ctx.lineWidth = 1;
  ctx.strokeRect(GL.x0 - 5.5, GL.top - 5.5, GL.x1 - GL.x0 + 11, GL.bot - GL.top + 11);
  // the panel: a selection keypad, a coin slot, the display
  const pb = PANEL;
  ctx.fillStyle = '#20242c';
  ctx.beginPath();
  ctx.roundRect(pb.x0, pb.top, pb.x1 - pb.x0, pb.bot - pb.top, 3);
  ctx.fill();
  // the display: green LEDs reading ∞
  ctx.fillStyle = '#04140a';
  ctx.fillRect(pb.x0 + 6, pb.top + 8, pb.x1 - pb.x0 - 12, 20);
  ctx.save();
  ctx.font = "22px 'Lilita One', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#5aff8a', 0.4);
  ctx.fillText('∞', (pb.x0 + pb.x1) / 2, pb.top + 19);
  ctx.fillStyle = '#b8ffc8';
  ctx.fillText('∞', (pb.x0 + pb.x1) / 2, pb.top + 18);
  ctx.restore();
  glowFast(ctx, (pb.x0 + pb.x1) / 2, pb.top + 18, 22, '#5aff8a', 0.25);
  // the keypad's buttons
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 3; i++) {
      const bx = pb.x0 + 9 + i * 13;
      const by = pb.top + 40 + j * 14;
      const bg = ctx.createLinearGradient(0, by, 0, by + 9);
      bg.addColorStop(0, '#c8ccd4');
      bg.addColorStop(1, '#6a707a');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(bx, by, 10, 9, 2);
      ctx.fill();
      ctx.fillStyle = rgba('#1a1e26', 0.7);
      ctx.fillRect(bx + 3.5, by + 3, 3, 3);
    }
  }
  // the coin slot and the return
  ctx.fillStyle = '#0a0c10';
  ctx.fillRect((pb.x0 + pb.x1) / 2 - 1.5, pb.top + 106, 3, 18);
  ctx.strokeStyle = rgba('#d8e0ec', 0.5);
  ctx.strokeRect((pb.x0 + pb.x1) / 2 - 6, pb.top + 102, 12, 26);
  ctx.fillStyle = '#0a0c10';
  ctx.beginPath();
  ctx.roundRect(pb.x0 + 10, pb.top + 150, pb.x1 - pb.x0 - 20, 22, 3);
  ctx.fill();
  // a SOLD OUT lamp that has never lit
  ctx.fillStyle = '#3a1410';
  ctx.beginPath();
  ctx.roundRect(pb.x0 + 8, pb.bot - 18, pb.x1 - pb.x0 - 16, 10, 2);
  ctx.fill();
  ctx.save();
  ctx.font = "7px 'Lilita One', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5a2a22';
  ctx.fillText('SOLD OUT', (pb.x0 + pb.x1) / 2, pb.bot - 13);
  ctx.restore();
  // the tray: a dark recess with its smoked flap, PUSH on it
  ctx.fillStyle = '#05060a';
  ctx.beginPath();
  ctx.roundRect(TRAY.x0 - 4, TRAY.top - 4, TRAY.x1 - TRAY.x0 + 8, TRAY.bot - TRAY.top + 8, 4);
  ctx.fill();
  flap(ctx, 0);
  // the kick plate: scuffed with toe prints
  ctx.fillStyle = '#4a505a';
  ctx.fillRect(x0 + 6, base - 22, x1 - x0 - 12, 16);
  for (let i = 0; i < 9; i++) {
    const tx = x0 + 18 + r() * (x1 - x0 - 50);
    const ty = base - 18 + r() * 6;
    ctx.fillStyle = rgba('#1a1a1e', 0.35);
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(tx + k * 4, ty + Math.abs(k - 1.5) * 0.6, 1.6, 1.2, 0, 0, TAU);
      ctx.fill();
    }
  }
  // its feet on the salt
  for (const fx of [x0 + 12, x1 - 16]) {
    ctx.fillStyle = '#14161c';
    ctx.fillRect(fx, base - 4, 8, 6);
  }
}

/** The tray's flap at an opening (0 shut … 1 swung out): smoked plastic, its top hinged, PUSH on it. */
function flap(ctx: Ctx, open: number): void {
  const h = (TRAY.bot - TRAY.top) * (1 - open * 0.55);
  const g = ctx.createLinearGradient(0, TRAY.top, 0, TRAY.top + h);
  g.addColorStop(0, '#2a3040');
  g.addColorStop(1, mix('#161a24', '#3a4458', open));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(TRAY.x0, TRAY.top, TRAY.x1 - TRAY.x0, h, 3);
  ctx.fill();
  ctx.strokeStyle = rgba('#a8b8d0', 0.4);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  if (open < 0.3) {
    ctx.save();
    ctx.font = "9px 'Lilita One', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba('#8a98b0', 0.6 * (1 - open * 3));
    ctx.fillText('PUSH', (TRAY.x0 + TRAY.x1) / 2, TRAY.top + h / 2 + 1);
    ctx.restore();
  }
}

/** The glass itself over everything behind it: a long soft reflection across it, the tube's light along its top. */
function glassOver(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(GL.x0, GL.top, GL.x1 - GL.x0, GL.bot - GL.top);
  ctx.clip();
  const g = ctx.createLinearGradient(GL.x0, GL.top, GL.x1, GL.bot);
  g.addColorStop(0, rgba('#ffffff', 0));
  g.addColorStop(0.3, rgba('#ffffff', 0));
  g.addColorStop(0.36, rgba('#e8f0ff', 0.18));
  g.addColorStop(0.42, rgba('#ffffff', 0));
  g.addColorStop(0.6, rgba('#ffffff', 0));
  g.addColorStop(0.63, rgba('#e8f0ff', 0.07));
  g.addColorStop(0.66, rgba('#ffffff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(GL.x0, GL.top, GL.x1 - GL.x0, GL.bot - GL.top);
  // the tube along the top inside
  const tg = ctx.createLinearGradient(0, GL.top, 0, GL.top + 30);
  tg.addColorStop(0, rgba('#f4faff', 0.55));
  tg.addColorStop(1, rgba('#f4faff', 0));
  ctx.fillStyle = tg;
  ctx.fillRect(GL.x0, GL.top, GL.x1 - GL.x0, 30);
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.fillRect(GL.x0 + 4, GL.top + 2, GL.x1 - GL.x0 - 8, 2);
  ctx.restore();
}

// ——— the live parts ———

const TONY_W = 138;
const TONY_LIGHT: FootLight = {
  key: { from: [1, -0.15], lit: '#ffffff', shade: '#2a3254' },
  wash: '#d0d8ec',
  bounce: { col: '#a8c8ff', a: 0.18, h: 0.3 },
  rims: [
    { from: [1, -0.2], col: '#e8f4ff', w: 3, soft: 1.2, a: 0.95 },
    { from: [-0.6, -1], col: '#8a9ad8', w: 1.6, soft: 1, a: 0.45 },
  ],
};

interface Parts {
  /** Each row's pizza standing on its edge, its face to us. */
  faces: HTMLCanvasElement[];
  flat: HTMLCanvasElement;
  tony: LitFoot;
}
const partsC = C.slot<Parts>();

/** The pizza flat (sliding on the salt), painted at the biggest it's drawn. */
const FLAT_W = 150;

/** Each row's pizza face (the machine's still needs only these: kept apart from the live parts). */
const facesC = C.slot<HTMLCanvasElement[]>();
function* facesSteps(): Generator<void, HTMLCanvasElement[]> {
  if (facesC.v) return facesC.v;
  const faces: HTMLCanvasElement[] = [];
  for (const kind of KINDS) {
    yield* reliefTopSteps(kind);
    yield;
    const fs = DISC * 2 + 6;
    const [face, fx] = makeCanvas(fs, fs);
    pizzaSolid(fx, kind, fs / 2, fs / 2 - 1, DISC * 2, 0.97, { thick: 0.05 });
    // the tube's light from above on its upper rim
    fx.globalCompositeOperation = 'source-atop';
    const lg = fx.createLinearGradient(0, 0, 0, fs);
    lg.addColorStop(0, rgba('#ffffff', 0.25));
    lg.addColorStop(0.5, rgba('#ffffff', 0));
    lg.addColorStop(1, rgba('#000814', 0.35));
    fx.fillStyle = lg;
    fx.fillRect(0, 0, fs, fs);
    faces.push(face);
  }
  return (facesC.v = faces);
}
function facesAt(): HTMLCanvasElement[] {
  if (facesC.v) return facesC.v;
  const g = facesSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const faces = yield* facesSteps();
  const [flat, lx] = makeCanvas(FLAT_W + 10, Math.round(FLAT_W * 0.5));
  pizzaSolid(lx, 'pepperoni', flat.width / 2, flat.height / 2 - 2, FLAT_W, 0.4, { thick: 0.06 });
  // the night's cold light over it, the machine's white on its far rim
  lx.globalCompositeOperation = 'source-atop';
  lx.fillStyle = rgba('#3a4a7a', 0.28);
  lx.fillRect(0, 0, flat.width, flat.height);
  yield;
  const tony = yield* litFootSteps('tony', STANCES.rest.pose, TONY_W, { leg: 160, light: { ...TONY_LIGHT, fade: [330, 262] } });
  return (partsC.v = { faces, flat, tony });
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
  hop0: 0.7,
  tap1: 1.0,
  tap2: 1.28,
  hop1: 1.75,
  turn0: 1.5,
  turn1: 2.7,
  tip: 2.35,
  drop: 2.75,
  clunk: 3.3,
  flap0: 3.32,
  out: 3.45,
  flap1: 4.1,
  joy: 4.1,
};
/** How long a pizza takes to slide from the tray out past the card's edge. */
const SLIDE = 8.6;

/** Where a sliding pizza is at an age (from the tray out across the salt towards us and away past the left edge). */
function slideAt(age: number): { x: number; y: number; s: number; sq: number; a: number } | null {
  if (age < 0 || age > SLIDE) return null;
  const u = age / SLIDE;
  // (constant speed over the ground: its nearness grows evenly; out of the tray it's quicker, then glides)
  const e = 1 - (1 - u) * (1 - u) * 0.35 - 0.65 * (1 - u);
  const d = lerp(1 / MZ, 0.44, e);
  const x = lerp((TRAY.x0 + TRAY.x1) / 2, -100, e ** 1.1);
  const y = HZ + (H - HZ) * d + 4 + Math.sin(Math.PI * e) * 26;
  return { x, y, s: d * MZ, sq: Math.min(0.62, 0.34 + d * 0.4), a: Math.min(1, age * 6) };
}

interface Pose {
  tony: { x: number; lift: number; tilt: number; sx: number; sy: number };
  /** The active coil's turn (0…1 over a slot), the front pizza's tip and fall. */
  turn: number;
  tip: number;
  fall: number;
  flap: number;
  /** The machine's jolt (card units down) and the tube's light (0 off … 1 on). */
  jolt: number;
  light: number;
}

function poseAt(t: number, live = false): Pose {
  // Tony: idle, a hop over to the machine, two taps with his toes, back; a little hop of joy as it slides out
  const over = sstep(B.hop0, B.hop0 + 0.25, t) * (1 - sstep(B.hop1 - 0.25, B.hop1, t));
  const tapK = (tt: number) => (t > tt - 0.12 && t < tt + 0.12 ? Math.sin(((t - tt + 0.12) / 0.24) * Math.PI) : 0);
  const taps = tapK(B.tap1) + tapK(B.tap2);
  const hopArc = (a: number, b: number, hgt: number) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) * hgt : 0);
  const lift = hopArc(B.hop0, B.hop0 + 0.3, 26) + hopArc(B.hop1 - 0.3, B.hop1, 22) + over * 20 - taps * 10 + hopArc(B.joy, B.joy + 0.35, 18) + hopArc(B.joy + 0.45, B.joy + 0.8, 12);
  const breathe = Math.sin(t * w(1.5)) * 0.015;
  const land = (tt: number) => (t > tt && t < tt + 0.2 ? Math.sin(((t - tt) / 0.2) * Math.PI) * 0.06 : 0);
  const squash = land(B.hop0 + 0.3) + land(B.hop1) + land(B.joy + 0.35) + land(B.joy + 0.8);
  // (live: waiting on the salt he's never quite still: he rocks heel to toe and shifts his weight, more between the
  // beats than in them; whole turns a loop)
  const idle = live ? 1 - 0.8 * (sstep(B.hop0 - 0.3, B.hop0, t) * (1 - sstep(B.hop1, B.hop1 + 0.4, t)) + sstep(B.joy - 0.2, B.joy, t) * (1 - sstep(B.joy + 0.8, B.joy + 1.3, t))) : 0;
  const rock = idle * (Math.sin(t * w(TAU / LOOP) * 3 + 0.6) * 0.045 + Math.sin(t * w(TAU / LOOP) * 7 + 1.1) * 0.012);
  const bob = idle * Math.max(0, Math.sin(t * w(TAU / LOOP) * 6 + 0.6)) * 1.6;
  const tony = { x: TONY.x + over * 38, lift: lift + bob, tilt: over * 0.18 + taps * 0.07 + rock, sx: 1 + squash - breathe * (1 + idle), sy: 1 - squash + breathe * (1 + idle) };
  const tu = sat((t - B.turn0) / (B.turn1 - B.turn0));
  // (a step forward with a little overshoot as it settles)
  const turn = tu >= 1 ? 1 : sstep(0, 0.78, tu) + Math.sin(sat((tu - 0.66) / 0.34) * Math.PI) * 0.14;
  const tip = sstep(B.tip, B.drop, t);
  const fall = sat((t - B.drop) / (B.clunk - B.drop));
  const flapK = t > B.flap0 && t < B.flap1 ? Math.sin(((t - B.flap0) / (B.flap1 - B.flap0)) * Math.PI) ** 0.6 : 0;
  // the jolt: a shudder on each tap, a drop on the clunk with a bounce
  const tapJ = (tt: number) => (t > tt && t < tt + 0.15 ? Math.sin(((t - tt) / 0.15) * Math.PI * 2) * 0.8 : 0);
  const cl = t > B.clunk && t < B.clunk + 0.45 ? Math.sin(((t - B.clunk) / 0.45) * Math.PI * 3) * 5 * (1 - (t - B.clunk) / 0.45) : 0;
  const jolt = tapJ(B.tap1) + tapJ(B.tap2) + cl;
  // the tube: flickers after the clunk, and once on its own
  const fl = (a: number, b: number) => (t > a && t < b ? 1 : 0);
  const light = 1 - 0.7 * (fl(B.clunk + 0.05, B.clunk + 0.12) + fl(B.clunk + 0.2, B.clunk + 0.24) + fl(6.3, 6.36)) - 0.3 * fl(B.clunk + 0.12, B.clunk + 0.2);
  return { tony, turn, tip, fall, flap: flapK, jolt, light };
}

/** The turning coil: its pizzas moving forward a slot (a new one out of the dark at the back), the front one tipping
 *  off the shelf and dropping down behind the glass to the tray. */
function activeCoil(ctx: Ctx, P: Parts, p: Pose): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(GL.x0, GL.top, GL.x1 - GL.x0, GL.bot - GL.top);
  ctx.clip();
  const { row, col } = ACTIVE;
  const face = P.faces[row];
  // (the coil that's turning: lit up along its run while it turns)
  const on = Math.sin(Math.PI * p.turn);
  if (on > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const a0 = slotAt(row, col, 0);
    const a1 = slotAt(row, col, 6);
    const lg = ctx.createLinearGradient(a0.x, a0.y, a1.x, a1.y);
    lg.addColorStop(0, rgba('#bfe0ff', 0.3 * on));
    lg.addColorStop(1, rgba('#bfe0ff', 0));
    ctx.strokeStyle = lg;
    ctx.lineWidth = DISC * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a0.x, a0.y);
    ctx.lineTo(a1.x, a1.y);
    ctx.stroke();
    ctx.restore();
  }
  for (let s = SLOTS; s >= 1; s--) coilPizza(ctx, face, row, col, s - p.turn, p.turn);
  // the front one: in its place until it tips forward (its face tilting up), then falling
  if (p.fall < 1) {
    const f = slotAt(row, col, 0);
    const k = f.k;
    let y = f.y;
    let sq = 1;
    if (p.tip > 0) sq = 1 - p.tip * 0.6;
    if (p.fall > 0) {
      y = lerp(f.y + DISC * 0.4, GL.bot + 30, p.fall * p.fall);
      sq = 0.4 - p.fall * 0.1;
    }
    const fw = face.width * k;
    // (as narrow across as the coil's others: seen a little from the left; the one that stepped into its place at the
    // loop's end is drawn by coilPizza, so the loop comes round without a jump)
    ctx.drawImage(face, f.x - (fw * 0.86) / 2, y + DISC * k * (1 - sq) - (fw * sq) / 2, fw * 0.86, fw * sq);
    if (p.fall <= 0) coilLoop(ctx, f.x, f.y, k, p.turn, 1);
  }
  ctx.restore();
}

/** The pizzas sliding out across the salt: this loop's, and the last one on its way out; a faint track behind each. */
function sliders(ctx: Ctx, P: Parts, t: number, near: boolean): void {
  for (const age of [t - B.out, t - B.out + LOOP, t - B.out - LOOP]) {
    const s = slideAt(age);
    if (!s || s.y > TONY.y - 2 !== near) continue;
    const wd = 58 * s.s;
    const f = P.flat;
    // its track in the salt back to the tray
    ctx.strokeStyle = rgba('#dce8ff', 0.1 * s.a * (1 - age / SLIDE));
    ctx.lineWidth = Math.max(1, wd * 0.04);
    ctx.beginPath();
    ctx.moveTo((TRAY.x0 + TRAY.x1) / 2, TRAY.bot + 26);
    ctx.quadraticCurveTo(s.x + 60, s.y - 10, s.x, s.y);
    ctx.stroke();
    // its reflection in the wet crust and its shadow
    ctx.save();
    ctx.globalAlpha = 0.22 * s.a;
    ctx.translate(s.x, s.y + wd * s.sq * 0.18);
    ctx.scale(1, -0.6);
    ctx.drawImage(f, -wd / 2, -(wd * s.sq) / 2, wd, wd * s.sq);
    ctx.restore();
    groundShadow(ctx, s.x + 2, s.y + wd * s.sq * 0.2, wd * 0.5, wd * s.sq * 0.18, 0.5 * s.a, '#02040a');
    ctx.save();
    ctx.globalAlpha = s.a;
    ctx.translate(s.x, s.y);
    ctx.drawImage(f, -wd / 2, -(wd * s.sq) / 2, wd, wd * s.sq);
    ctx.restore();
  }
}

/** The tray: its flap swinging out as the pizza comes through, the pizza sliding out from under it. */
function trayAt(ctx: Ctx, p: Pose): void {
  if (p.flap <= 0.001) return;
  ctx.fillStyle = '#05060a';
  ctx.beginPath();
  ctx.roundRect(TRAY.x0, TRAY.top, TRAY.x1 - TRAY.x0, TRAY.bot - TRAY.top, 3);
  ctx.fill();
  // the light inside the machine spilling out of the opening
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, (TRAY.x0 + TRAY.x1) / 2, TRAY.bot - 4, 46, '#cfe4ff', 0.25 * p.flap);
  ctx.restore();
  flap(ctx, p.flap);
}

/** The moths round the glass: three, flitting on loops (whole turns a loop), pale wings beating, each a little glow. */
function moths(ctx: Ctx, t: number): void {
  for (let i = 0; i < 3; i++) {
    const a = t * w(0.5 + i * 0.25) * (i === 1 ? -1 : 1) + i * 2.1;
    const x = (GL.x0 + GL.x1) / 2 + Math.cos(a) * (58 + i * 10) + Math.sin(a * 3 + i) * 10;
    const y = GL.top + 40 + i * 50 + Math.sin(a * 2) * 26;
    const flap = Math.abs(Math.sin(t * w(14 + i * 2)));
    ctx.fillStyle = rgba('#e8e0d0', 0.85);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * 3.6 * flap, y, 3.8 * flap + 0.7, 2.6, side * 0.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#5a5048';
    ctx.fillRect(x - 0.6, y - 1.6, 1.2, 3.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 8, '#e8f0ff', 0.25);
    ctx.restore();
  }
}

/** The clunk you can see: short lines of the jolt off the machine's lower edge, a puff of salt dust at its feet. */
function clunk(ctx: Ctx, t: number): void {
  const k = (t - B.clunk) / 0.55;
  if (k <= 0 || k >= 1) return;
  ctx.save();
  // the bang inside: light bursting out of the tray's gap
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, (TRAY.x0 + TRAY.x1) / 2, TRAY.top + 6, 70 + k * 30, '#e8f2ff', 0.9 * (1 - k) ** 2);
  ctx.save();
  ctx.translate((TRAY.x0 + TRAY.x1) / 2, M.base + 14);
  ctx.scale(1, 0.25);
  glowFast(ctx, 0, 0, 120 + k * 40, '#cfe4ff', 0.5 * (1 - k) ** 2);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  // the jolt's lines off the machine's sides
  ctx.strokeStyle = rgba('#eef4ff', 0.85 * (1 - k));
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const [x, y, dx, dy] of [
    [M.x0 - M.side - 6, M.base - 70, -1, -0.35],
    [M.x0 - M.side - 8, M.base - 44, -1, 0],
    [M.x0 - M.side - 6, M.base - 18, -1, 0.35],
    [M.x1 + 6, M.base - 70, 1, -0.35],
    [M.x1 + 8, M.base - 44, 1, 0],
    [M.x1 + 6, M.base - 18, 1, 0.35],
  ]) {
    const d = 3 + k * 14;
    ctx.beginPath();
    ctx.moveTo(x + dx * d, y + dy * d);
    ctx.lineTo(x + dx * (d + 13), y + dy * (d + 13));
    ctx.stroke();
  }
  // salt dust kicked up round its feet
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 13) * Math.PI;
    const d = 12 + k * 50;
    ctx.fillStyle = rgba('#d8e0f0', 0.45 * (1 - k));
    ctx.beginPath();
    ctx.ellipse((M.x0 + M.x1) / 2 - 10 + Math.cos(a) * d * 2.4, M.base + 2 + Math.sin(a) * d * 0.3, 7 + k * 10, 3 + k * 4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** His taps on the machine you can see: a little ring and three ticks where his big toe strikes. */
function taps(ctx: Ctx, t: number): void {
  for (const tt of [B.tap1, B.tap2]) {
    const k = (t - tt) / 0.3;
    if (k <= 0 || k >= 1) continue;
    const x = M.x0 + 4;
    const y = M.base - 36;
    ctx.save();
    ctx.strokeStyle = rgba('#f0f6ff', 0.8 * (1 - k));
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, 5 + k * 14, -Math.PI * 0.7, Math.PI * 0.7);
    ctx.stroke();
    ctx.lineCap = 'round';
    for (const a of [-0.9, -0.3, 0.3]) {
      const d = 10 + k * 12;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      ctx.lineTo(x + Math.cos(a) * (d + 7), y + Math.sin(a) * (d + 7));
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Tony on the salt in the glass's light: his shadow, the foot. */
function tonyAt(ctx: Ctx, P: Parts, p: Pose): void {
  const T = p.tony;
  // his reflection in the wet crust, faint and squashed
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.translate(0, TONY.y * 2 + 4);
  ctx.scale(1, -1);
  ctx.beginPath();
  ctx.rect(0, TONY.y - 200, W, 200);
  ctx.clip();
  drawLitFoot(ctx, P.tony, { tilt: T.tilt, lift: 0, sx: T.sx, sy: T.sy }, T.x, TONY.y - T.lift, TONY_W);
  ctx.restore();
  groundShadow(ctx, T.x - 16, TONY.y + 2, TONY_W * 0.55 * (1 - T.lift / 120), 7, 0.75, '#02040a');
  drawLitFoot(ctx, P.tony, { tilt: T.tilt, lift: 0, sx: T.sx, sy: T.sy }, T.x, TONY.y - T.lift, TONY_W);
}

/** The night wind off the salt flat: low drifts of salt dust running across the crust from the right, long and thin,
 *  silver where the glass lights them and lost in the dark away from it; each on its own lane, fading in and out at
 *  its ends (a lane's phase comes round whole each loop: no join). */
function saltWind(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const h = (n: number) => {
      const v = Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const y = HZ + 14 + h(1) ** 1.4 * (H - HZ - 30);
    const d = (y - HZ) / (H - HZ);
    const len = 140 + d * 260;
    const turns = 1 + (h(2) < 0.35 ? 1 : 0);
    const u = (((t / LOOP) * turns + h(3)) % 1 + 1) % 1;
    const x = 40 + h(4) * 560 - u * len;
    // (the glass's light on it: brightest in the machine's pool, in front of the machine)
    const lit = 0.25 + 0.75 * Math.max(0, 1 - Math.hypot((x - 360) / 300, (y - 400) / 160));
    const a = Math.sin(Math.PI * u) ** 1.5 * lit * (0.5 + d * 0.4);
    const rx = 26 + d * 70;
    const ry = 1.5 + d * 4;
    const wave = Math.sin(u * TAU * 2 + i) * (2 + d * 4);
    ctx.save();
    ctx.translate(x, y + wave);
    ctx.scale(1, ry / rx);
    glowFast(ctx, 0, 0, rx, '#cfdcff', a);
    glowFast(ctx, rx * 0.5, 0, rx * 0.6, '#e8f0ff', a * 0.7);
    ctx.restore();
  }
  ctx.restore();
}

/** The tube's hum: the glass's light never quite steady, a slow swell and a fine flutter, on the glass and its pool on
 *  the salt (whole turns a loop). */
function hum(ctx: Ctx, t: number): void {
  const k = 0.5 + 0.3 * Math.sin(t * w(TAU / LOOP) * 5) + 0.2 * Math.sin(t * w(TAU / LOOP) * 37 + 0.7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#dceaff', 0.03 + 0.08 * k);
  ctx.fillRect(GL.x0, GL.top, GL.x1 - GL.x0, GL.bot - GL.top);
  ctx.translate((GL.x0 + GL.x1) / 2, M.base + 40);
  ctx.scale(1, 0.3);
  glowFast(ctx, 0, 0, 230, '#bcd4ff', 0.03 + 0.05 * k);
  ctx.restore();
}

/** Two more moths, live: further out, wandering in and out of the glass's light (whole turns a loop). */
function mothsOut(ctx: Ctx, t: number): void {
  for (let i = 0; i < 2; i++) {
    const a = t * w((TAU / LOOP) * (i ? 2 : 1)) * (i ? 1 : -1) + i * 3.7;
    const x = (GL.x0 + GL.x1) / 2 - 10 + Math.cos(a) * (110 + i * 20) + Math.sin(a * 3 + i) * 16;
    const y = GL.top + 70 + i * 90 + Math.sin(a * 2 + i) * 40;
    const flap = Math.abs(Math.sin(t * w(15 + i * 3)));
    const lit = Math.max(0.35, 1 - Math.abs(x - (GL.x0 + GL.x1) / 2) / 200);
    ctx.fillStyle = rgba('#e8e0d0', 0.85 * lit);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * 3.4 * flap, y, 3.6 * flap + 0.7, 2.5, side * 0.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#5a5048';
    ctx.fillRect(x - 0.6, y - 1.6, 1.2, 3.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 10, '#e8f0ff', 0.4 * lit);
    ctx.restore();
  }
}

function scene(ctx: Ctx, t: number, live = false): void {
  const P = partsAt();
  const p = poseAt(t, live);
  if (live) saltWind(ctx, t);
  // the flicker's dark over the pool on the salt
  if (p.light < 0.99) {
    ctx.save();
    ctx.globalAlpha = (1 - p.light) * 0.6;
    groundShadow(ctx, (M.x0 + M.x1) / 2 - 30, M.base + 40, 220, 70, 0.6, '#02040a');
    ctx.restore();
  }
  sliders(ctx, P, t, false);
  ctx.save();
  ctx.translate(0, p.jolt);
  activeCoil(ctx, P, p);
  glassOver(ctx);
  if (live) hum(ctx, t);
  if (p.light < 0.99) {
    ctx.fillStyle = rgba('#02040a', (1 - p.light) * 0.75);
    ctx.fillRect(GL.x0, GL.top, GL.x1 - GL.x0, GL.bot - GL.top);
  }
  trayAt(ctx, p);
  ctx.restore();
  clunk(ctx, t);
  tonyAt(ctx, P, p);
  taps(ctx, t);
  sliders(ctx, P, t, true);
  moths(ctx, t);
  if (live) mothsOut(ctx, t);
}

/** The still: the front pizza tipping off its coil, Tony back from his taps, the last one sliding away. */
const STILL_T = 3.0;

/** The machine with its glass and pizzas (the turning coil left out), painted once for the live code. */
function machineAll(ctx: Ctx, r: R): void {
  machine(ctx, r);
  interior(ctx, { faces: facesAt() }, true);
}

export const BOTTOMLESS_CARD: CardSceneSpec = {
  id: 'bottomless',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 360, y: 196, r: 112 },
  // (the list row: the machine's glass and Tony at its side)
  row: { x: 150, y: 50, w: 380, h: 340 },
  budget: 4.5 * 1048576,
  textures: ['worn'],
  layers: [
    { id: 'sky', depth: 0.85, box: { x: 0, y: 0, w: W, h: HZ + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'salt', depth: 0.85, box: { x: 0, y: HZ, w: W, h: H - HZ }, draw: (ctx, r) => salt(ctx, r) },
    { id: 'machine', depth: 0.5, motion: 'sprite', box: { x: M.x0 - M.side - 4, y: M.top - 4, w: M.x1 - M.x0 + M.side + 10, h: M.base - M.top + 18 }, draw: (ctx, r) => machineAll(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 0, y: 60, w: W, h: 540 }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c8d8ff', 0.04, { warm: '#ffb080', cool: '#3a4a8a', a: 0.12 }),
  shade: cardVignette({ frame: 'full' }, 0.45, '#02030a', 0.5),
};

registerCardScene(BOTTOMLESS_CARD, (k) => {
  const machineS = k.sprite('machine');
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
      machineS.y = k.calm ? 0 : poseAt(t).jolt;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.5));
      scene(ctx, t, true);
      ctx.restore();
    },
  };
});
