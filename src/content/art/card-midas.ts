// Golden Touch's card (Legendary: full art, layered, tilting): the gold car wash (run 14's concept gate, GT3). A foot
// wash at night in neon, seen front-on from the wet apron at its exit, looking down the tunnel: feet ride the conveyor
// in through the far door, under the foam arch, between the big spinning brushes and out through the mouth, where the
// blower's blast takes the foam off them all at once. Most come out clean and pink and hop off; one comes out solid
// gold. Far to near: the night, the sign and the tunnel (depth 0.85), the wet apron mirroring it (0.6), then the top
// drawing: the foam pouring, the feet, the brushes, the blast, the drips and bubbles.
//
// The loop is three turns of the belt (3 s each): the belt moves every foot on a slot (the far one in from the street,
// the middle one out through the mouth), the blower blasts the one at the exit, it shows clean (or gold), then hops
// off. Bob, Patty and Baby Toes, the game's own feet (litFoot); Bob is the one that comes out gold (gild: all at once).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, litFootSteps } from '../../art/scene/litFoot';
import { reflect } from '../../art/scene/mirror';
import { surface } from '../../art/scene/paint';
import { bump, texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('midas');

const W = 560;
const H = 600;
const TURN = 3;
const LOOP = TURN * 3;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ——— the perspective: one point, the eye a little above the belt ———

/** The vanishing point; the floor and the ceiling (world units under and over the eye at depth 1); the tunnel's half
 *  width. A world point (X, Y) at depth z is at (VX + X / z, HY + Y / z). */
const VX = 205;
const HY = 200;
const FL = 100;
const CE = -180;
const HW = 240;
const px = (X: number, z: number) => VX + X / z;
const py = (Y: number, z: number) => HY + Y / z;
/** The mouth (the building's front), the far door. */
const MZ = 1.3;
const DZ = 6;
const MOUTH = { x0: px(-HW, MZ), x1: px(HW, MZ), y0: py(CE, MZ), y1: py(FL, MZ) };
const DOOR = { x0: px(-HW, DZ), x1: px(HW, DZ), y0: py(CE, DZ), y1: py(FL, DZ) };
/** The gantries down the tunnel: the rinse, the foam arch, the pre-soak. */
const RINSE_Z = 2.2;
const FOAM_Z = 2.75;
const SOAK_Z = 4.7;
/** The belt's slots (depth): under the foam, between the brushes, out on the shine pad; where a foot comes in from.
 *  The belt runs down the tunnel's middle, then curves out of the mouth to the pad on the right (PAD_X across). */
const SLOT = [2.95, 1.82, 1.0];
const IN_Z = 7;
const PAD_X = 110;
/** Where the belt is across (world X) at depth z: the middle, curving out to the pad past the mouth. */
const beltX = (z: number) => PAD_X * sstep(1.8, 1.0, z);
/** A foot's width at depth 1 (card units). */
const FOOT_W = 150;
/** The big brushes: their middles on the card, radius, top and foot. */
const BRUSH = { x: [VX - 126, VX + 126], r: 54, top: 66, bot: 276 };

const AQUA = '#4af2e4';
const MINT = '#b4ff6a';
const NIGHT = '#06121c';

// ——— the night, the sign, the building's front ———

function night(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, MOUTH.y1);
  g.addColorStop(0, '#020812');
  g.addColorStop(0.6, '#0a2030');
  g.addColorStop(1, '#123444');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, MOUTH.y1 + 4);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#d8f0ff', 0.2 + r() * 0.5);
    ctx.fillRect(r() * W, r() * 60, 1, 1);
  }
  // palms over the roof at the corners, black against the sky, a little neon on their fronds' undersides
  // the lot beyond the building on the right: its far fence and street lights, a palm, the ground wet
  lot(ctx, r);
  palm(ctx, r, 10, 120, -0.3);
  palm(ctx, r, 536, 230, 0.2);
}

function palm(ctx: Ctx, r: R, x: number, y: number, lean: number): void {
  ctx.strokeStyle = '#03080c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 40, y - 50, x + lean * 70, y - 96);
  ctx.stroke();
  const hx = x + lean * 70;
  const hy = y - 96;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.42 + (r() - 0.5) * 0.2;
    const L = 40 + r() * 18;
    const ex = hx + Math.cos(a) * L;
    const ey = hy + Math.sin(a) * L * 0.6 + L * 0.35;
    ctx.fillStyle = '#03080c';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo((hx + ex) / 2 + Math.sin(a) * 8, (hy + ey) / 2 - 14, ex, ey);
    ctx.quadraticCurveTo((hx + ex) / 2 - Math.sin(a) * 4, (hy + ey) / 2 - 6, hx, hy);
    ctx.fill();
    ctx.strokeStyle = rgba(AQUA, 0.25);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 2);
    ctx.quadraticCurveTo((hx + ex) / 2, (hy + ey) / 2 - 4, ex, ey + 1);
    ctx.stroke();
  }
}

/** The lot beyond the building: the wet tarmac running off to a chain fence, a row of street lamps in the haze, the
 *  vacuum stand's post with its hose hanging. */
function lot(ctx: Ctx, r: R): void {
  const x0 = MOUTH.x1 + COL_W;
  const gy = py(FL, MZ);
  const hz = 214;
  // the far ground
  const g = ctx.createLinearGradient(0, hz, 0, gy);
  g.addColorStop(0, '#16303a');
  g.addColorStop(1, '#0a161c');
  ctx.fillStyle = g;
  ctx.fillRect(x0, hz, W - x0, gy - hz + 4);
  // the haze of the town's light over it
  const hg = ctx.createLinearGradient(0, hz - 60, 0, hz + 6);
  hg.addColorStop(0, rgba('#2a6a78', 0));
  hg.addColorStop(1, rgba('#3a8a90', 0.5));
  ctx.fillStyle = hg;
  ctx.fillRect(x0, hz - 60, W - x0, 66);
  // street lamps along the road beyond, getting smaller
  for (let i = 0; i < 4; i++) {
    const x = x0 + 20 + i * 30;
    const h = 60 - i * 9;
    ctx.fillStyle = '#04090c';
    ctx.fillRect(x, hz - h, 1.6, h);
    ctx.fillRect(x - 5, hz - h, 6, 1.4);
    glowFast(ctx, x - 4, hz - h + 2, 10 - i, '#e8fff4', 0.8);
    ctx.save();
    ctx.translate(x - 4, hz + 2);
    ctx.scale(1, 0.2);
    glowFast(ctx, 0, 0, 22 - i * 3, '#bfffee', 0.35);
    ctx.restore();
  }
  // the chain fence
  ctx.strokeStyle = rgba('#5a7a84', 0.45);
  ctx.lineWidth = 0.6;
  for (let x = x0; x < W; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x, hz - 14);
    ctx.lineTo(x + 5, hz);
    ctx.moveTo(x + 5, hz - 14);
    ctx.lineTo(x, hz);
    ctx.stroke();
  }
  ctx.fillStyle = '#04090c';
  ctx.fillRect(x0, hz - 16, W - x0, 1.5);
  // the vacuum stand: a post with a lit hood and a hose hanging in a loop
  const vx = 508;
  ctx.fillStyle = '#0a1418';
  ctx.fillRect(vx - 6, 168, 12, gy - 168 + 6);
  ctx.fillStyle = '#123a44';
  ctx.beginPath();
  ctx.roundRect(vx - 20, 150, 40, 22, 5);
  ctx.fill();
  ctx.fillStyle = rgba(AQUA, 0.85);
  ctx.fillRect(vx - 16, 166, 32, 2);
  glowFast(ctx, vx, 170, 26, AQUA, 0.35);
  ctx.strokeStyle = '#06100c';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(vx - 18, 158);
  ctx.bezierCurveTo(vx - 60, 190, vx - 50, 250, vx - 20, 236);
  ctx.stroke();
  void r;
}

/** A neon tube along a path: the glow round it, the tube, its hot core. */
function neon(ctx: Ctx, path: Path2D, col: string, wd = 3, a = 1): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(col, 0.1 * a);
  ctx.lineWidth = wd * 7;
  ctx.stroke(path);
  ctx.strokeStyle = rgba(col, 0.22 * a);
  ctx.lineWidth = wd * 3;
  ctx.stroke(path);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(col, 0.95 * a);
  ctx.lineWidth = wd;
  ctx.stroke(path);
  ctx.strokeStyle = rgba('#ffffff', 0.8 * a);
  ctx.lineWidth = wd * 0.35;
  ctx.stroke(path);
  ctx.restore();
}

/** The building's front round the mouth: ribbed metal cladding in the night, lit along its inner edges by the neon
 *  outlining the mouth; the sign box on the roof with FOOT WASH in mint tubes and a foot in aqua each side. */
function front(ctx: Ctx, r: R): void {
  const cladding = (x0: number, x1: number, y0: number) => {
    const box = { x: x0, y: y0, w: x1 - x0, h: MOUTH.y1 - y0 };
    surface(ctx, r, box, '#1c2a34', { warm: '#2e4450', cool: '#0a1218', cells: 3, mottle: 0.4, strokes: 0.15, grain: 0.3, seed: 41 });
    texture(ctx, 'worn', 'alpha', box, { scale: 90, alpha: 0.35 });
    // the ribs: a lit edge and a shaded one each
    for (let x = x0 + 4; x < x1; x += 9) {
      ctx.fillStyle = rgba('#8ac8d0', 0.12);
      ctx.fillRect(x, y0, 1.2, box.h);
      ctx.fillStyle = rgba('#000000', 0.3);
      ctx.fillRect(x + 3, y0, 2.2, box.h);
    }
    // streaks of rust and water down from the roof's edge
    for (let i = 0; i < 10; i++) {
      const x = x0 + r() * box.w;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + 40 + r() * 120);
      g.addColorStop(0, rgba('#5a3a20', 0.4));
      g.addColorStop(1, rgba('#5a3a20', 0));
      ctx.fillStyle = g;
      ctx.fillRect(x, y0, 2 + r() * 4, 160);
    }
    // the neon's light thrown across it from the mouth's edge
    const nearX = x0 < VX ? x1 : x0;
    const lg = ctx.createLinearGradient(nearX, 0, nearX + (x0 < VX ? -70 : 70), 0);
    lg.addColorStop(0, rgba(AQUA, 0.35));
    lg.addColorStop(1, rgba(AQUA, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = lg;
    ctx.fillRect(x0, y0, box.w, box.h);
    ctx.restore();
    // its foot on the apron: a dark crevice
    ctx.fillStyle = rgba('#000000', 0.5);
    ctx.fillRect(x0, MOUTH.y1 - 3, box.w, 3);
  };
  cladding(0, MOUTH.x0, 72);
  cladding(MOUTH.x1, MOUTH.x1 + COL_W, 52);
  // the roof's fascia across the top of the mouth
  const fas = { x: 0, y: MOUTH.y0 - 16, w: W, h: 16 };
  surface(ctx, r, fas, '#22323c', { warm: '#3a5058', cool: '#0c141a', cells: 3, mottle: 0.3, strokes: 0.1, grain: 0.3, seed: 43 });
  ctx.fillStyle = rgba('#a8e8f0', 0.25);
  ctx.fillRect(0, fas.y, W, 1.2);
  ctx.fillStyle = rgba('#000000', 0.5);
  ctx.fillRect(0, MOUTH.y0 - 1, W, 2);
  // a lit OPEN panel on the left, the exit's signal on the right
  ctx.fillStyle = '#081016';
  ctx.fillRect(4, 132, 38, 22);
  neonText(ctx, 'OPEN', 23, 143, 12, MINT);
  ctx.fillStyle = '#05090c';
  ctx.beginPath();
  ctx.roundRect(MOUTH.x1 + 2, 118, 26, 58, 6);
  ctx.fill();
  ctx.strokeStyle = rgba('#7a9aa8', 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  // chevrons pointing in, in mint tubes, down the left
  for (let i = 0; i < 3; i++) {
    const y = 196 + i * 22;
    const lp = new Path2D();
    lp.moveTo(14, y - 7);
    lp.lineTo(26, y);
    lp.lineTo(14, y + 7);
    neon(ctx, lp, MINT, 1.6, 0.8);
  }
  // the neon round the mouth
  const mp = new Path2D();
  mp.roundRect(MOUTH.x0 - 5, MOUTH.y0 - 5, MOUTH.x1 - MOUTH.x0 + 10, MOUTH.y1 - MOUTH.y0 + 20, 10);
  neon(ctx, mp, AQUA, 2.6);
  sign(ctx, r);
}

/** Text in neon tubes: its glow, the tube, its hot core (centred on x, y). */
function neonText(ctx: Ctx, str: string, x: number, y: number, size: number, col: string): void {
  ctx.save();
  ctx.font = `${size}px 'Lilita One', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  for (const [lw, a] of [
    [size * 0.36, 0.08],
    [size * 0.18, 0.18],
  ] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = lw;
    ctx.strokeText(str, x, y);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(col, 0.95);
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.strokeText(str, x, y);
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = Math.max(0.4, size * 0.024);
  ctx.strokeText(str, x, y);
  ctx.restore();
}

/** The sign box on the roof: a dark box with a chrome lip, FOOT WASH in mint tubes, an aqua foot each side, a row of
 *  bulbs along its foot (lit live). */
function sign(ctx: Ctx, r: R): void {
  const b = SIGN;
  // its posts up from the fascia
  ctx.fillStyle = '#0a1218';
  ctx.fillRect(b.x + 40, b.y + b.h, 8, MOUTH.y0 - 16 - b.y - b.h);
  ctx.fillRect(b.x + b.w - 48, b.y + b.h, 8, MOUTH.y0 - 16 - b.y - b.h);
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, '#16222a');
  g.addColorStop(1, '#070c10');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 6);
  ctx.fill();
  texture(ctx, 'brushed', 'alpha', b, { scale: 80, alpha: 0.25 });
  ctx.strokeStyle = rgba('#9ab8c4', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 6);
  ctx.stroke();
  // the letters: a tube each, glowing
  neonText(ctx, 'FOOT WASH', VX, b.y + b.h / 2 + 1, 34, MINT);
  // a foot in aqua tubes each side: a sole, five toes
  for (const [fx, flip] of [
    [b.x + 26, 1],
    [b.x + b.w - 26, -1],
  ] as const) {
    const p = new Path2D();
    p.ellipse(fx, b.y + b.h / 2 + 5, 9, 13, 0.1 * flip, 0, TAU);
    neon(ctx, p, AQUA, 1.6);
    for (let i = 0; i < 5; i++) {
      const tp = new Path2D();
      const a = -Math.PI / 2 + (i - 2) * 0.42 * flip - 0.2 * flip;
      tp.arc(fx + Math.cos(a) * 15, b.y + b.h / 2 + 5 + Math.sin(a) * 18, i === 0 ? 3.4 : 2.4, 0, TAU);
      neon(ctx, tp, AQUA, 1.2);
    }
  }
  void r;
}
const SIGN = { x: VX - 160, y: 2, w: 320, h: 44 };
/** The building's corner column right of the mouth; beyond it the lot. */
const COL_W = 30;

// ——— the tunnel ———

/** The inside of the tunnel in perspective from the mouth to the far door: white tile walls lit cool by the tubes along
 *  the ceiling, wet and streaked, an aqua strip along their feet; the ceiling's pipes; the wet floor and the belt down
 *  its middle; the gantries; the far door onto the street. */
function tunnel(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(MOUTH.x0, MOUTH.y0, MOUTH.x1 - MOUTH.x0, MOUTH.y1 - MOUTH.y0 + 2);
  ctx.clip();
  // the far door first: the street at night beyond it
  door(ctx, r);
  const quad = (pts: [number, number][], fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  // the walls: tiles, lit bright near the tubes and falling to blue-grey towards the floor and the door
  for (const s of [-1, 1]) {
    const near: [number, number][] = [
      [px(s * HW, MZ), py(CE, MZ)],
      [px(s * HW, MZ), py(FL, MZ)],
    ];
    const far: [number, number][] = [
      [px(s * HW, DZ), py(FL, DZ)],
      [px(s * HW, DZ), py(CE, DZ)],
    ];
    const g = ctx.createLinearGradient(near[0][0], 0, far[0][0], 0);
    g.addColorStop(0, '#7a9aa4');
    g.addColorStop(0.5, '#5a7a88');
    g.addColorStop(1, '#2a4250');
    quad([...near, ...far], g);
    // the tile grid: joints at every tile down the tunnel and every course up the wall
    ctx.strokeStyle = rgba('#1a2a34', 0.45);
    ctx.lineWidth = 0.7;
    for (let z = MZ; z < DZ; z *= 1.07) {
      ctx.beginPath();
      ctx.moveTo(px(s * HW, z), py(CE, z));
      ctx.lineTo(px(s * HW, z), py(FL, z));
      ctx.stroke();
    }
    for (let Y = CE; Y <= FL; Y += 20) {
      ctx.beginPath();
      ctx.moveTo(px(s * HW, MZ), py(Y, MZ));
      ctx.lineTo(px(s * HW, DZ), py(Y, DZ));
      ctx.stroke();
    }
    // the tubes' light on the wall's top, a wet sheen, streaks running down
    const tg = ctx.createLinearGradient(0, py(CE, MZ), 0, py(FL, MZ));
    tg.addColorStop(0, rgba('#e8ffff', 0.35));
    tg.addColorStop(0.3, rgba('#e8ffff', 0.05));
    tg.addColorStop(1, rgba('#02121a', 0.4));
    quad([...near, ...far], tg);
    for (let i = 0; i < 26; i++) {
      const z = MZ + r() ** 1.5 * (DZ - MZ);
      const Y = CE + r() * (FL - CE) * 0.6;
      ctx.fillStyle = rgba(r() < 0.6 ? '#e8ffff' : '#0a1a22', 0.12 + r() * 0.12);
      ctx.fillRect(px(s * HW, z), py(Y, z), 1.2 / Math.sqrt(z), (40 + r() * 80) / z);
    }
    // the aqua LED strip along its foot
    ctx.strokeStyle = rgba(AQUA, 0.8);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px(s * HW, MZ), py(FL - 10, MZ));
    ctx.lineTo(px(s * HW, DZ), py(FL - 10, DZ));
    ctx.stroke();
  }
  // the ceiling: dark, its two strip lights running down the tunnel
  quad(
    [
      [px(-HW, MZ), py(CE, MZ)],
      [px(HW, MZ), py(CE, MZ)],
      [px(HW, DZ), py(CE, DZ)],
      [px(-HW, DZ), py(CE, DZ)],
    ],
    '#0e1a22',
  );
  for (const X of [-120, 120]) {
    for (let z = MZ; z < DZ; z += 0.42) {
      ctx.strokeStyle = '#f4ffff';
      ctx.lineWidth = Math.max(0.6, 6 / z);
      ctx.beginPath();
      ctx.moveTo(px(X, z), py(CE + 2, z));
      ctx.lineTo(px(X, z + 0.3), py(CE + 2, z + 0.3));
      ctx.stroke();
      glowFast(ctx, px(X, z + 0.15), py(CE + 6, z + 0.15), 26 / z, '#c8ffff', 0.25);
    }
  }
  // the floor: wet dark concrete, the tubes and the walls mirrored in it in long streaks
  const fz = (z: number): [number, number] => [px(-HW, z), py(FL, z)];
  const fg = ctx.createLinearGradient(0, py(FL, DZ), 0, py(FL, MZ));
  fg.addColorStop(0, '#203640');
  fg.addColorStop(1, '#0c1a22');
  quad([fz(MZ), [px(HW, MZ), py(FL, MZ)], [px(HW, DZ), py(FL, DZ)], fz(DZ)], fg);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const X of [-120, 120]) {
    for (let z = MZ; z < DZ; z += 0.42) {
      ctx.strokeStyle = rgba('#c8ffff', 0.22);
      ctx.lineWidth = Math.max(0.5, 5 / z);
      ctx.beginPath();
      ctx.moveTo(px(X * 0.8, z), py(FL + 2, z));
      ctx.lineTo(px(X * 0.8, z + 0.25), py(FL + 2, z + 0.25));
      ctx.stroke();
    }
  }
  ctx.restore();
  belt(ctx, MZ, DZ);
  // the gantries: stainless pipe frames across the tunnel, nozzles along them
  for (const z of [SOAK_Z, FOAM_Z, RINSE_Z]) gantry(ctx, z, z === FOAM_Z);
  ctx.restore();
  // the mouth's soffit: the fascia's underside seen from below, the edge of the walls
  ctx.fillStyle = rgba('#000000', 0.35);
  ctx.fillRect(MOUTH.x0, MOUTH.y0, MOUTH.x1 - MOUTH.x0, 6);
}

/** The street seen through the far door: the night, a lamp's pool, the queue's dark kerb. */
function door(ctx: Ctx, r: R): void {
  const d = DOOR;
  const g = ctx.createLinearGradient(0, d.y0, 0, d.y1);
  g.addColorStop(0, '#0c2a3a');
  g.addColorStop(0.7, '#2a5a68');
  g.addColorStop(1, '#4a7a80');
  ctx.fillStyle = g;
  ctx.fillRect(d.x0 - 4, d.y0 - 4, d.x1 - d.x0 + 8, d.y1 - d.y0 + 8);
  // a street lamp and its pool, a palm, the kerb
  ctx.fillStyle = '#06141c';
  ctx.fillRect(d.x0 + 12, d.y0 + 4, 1.5, d.y1 - d.y0 - 4);
  glowFast(ctx, d.x0 + 13, d.y0 + 6, 14, '#e8fff8', 0.7);
  palm(ctx, r, d.x1 - 14, d.y1 - 2, 0.15);
  ctx.fillStyle = '#081820';
  ctx.fillRect(d.x0, d.y1 - 4, d.x1 - d.x0, 4);
  // the light coming in at the door, a haze over the far tunnel
  glowFast(ctx, VX, (d.y0 + d.y1) / 2, 70, '#bff8ff', 0.35);
}

/** The belt along the floor from depth z0 to z1 (following beltX: down the middle, curving out to the pad): a ribbed
 *  rubber belt between two steel rails, the ribs across it. */
function belt(ctx: Ctx, z0: number, z1: number): void {
  const B = 52;
  const zs: number[] = [];
  for (let z = z0; z < z1; z *= 1.04) zs.push(z);
  zs.push(z1);
  const edge = (s: number) => zs.map((z) => [px(beltX(z) + s * B, z), py(FL, z)] as [number, number]);
  const L = edge(-1);
  const Rt = edge(1);
  ctx.fillStyle = '#0a1014';
  ctx.beginPath();
  [...L, ...Rt.reverse()].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  Rt.reverse();
  // the ribs across it
  ctx.strokeStyle = rgba('#2a3a42', 0.9);
  for (let i = 0; i < zs.length; i += 1) {
    ctx.lineWidth = Math.max(0.4, 2 / zs[i]);
    ctx.beginPath();
    ctx.moveTo(L[i][0], L[i][1]);
    ctx.lineTo(Rt[i][0], Rt[i][1]);
    ctx.stroke();
  }
  for (const e of [edge(-1.08), edge(1.08)]) {
    ctx.strokeStyle = '#a8c8d0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    e.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.5);
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
}

/** A gantry at depth z: two posts and a beam of stainless pipe, nozzles hanging from the beam; the foam arch also has
 *  a hood of lit plastic over it. */
function gantry(ctx: Ctx, z: number, foam: boolean): void {
  const X = HW - 26;
  const top = CE + 20;
  const lw = 7 / z;
  const pipe = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.strokeStyle = '#4a5a64';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#e8ffff', 0.7);
    ctx.lineWidth = lw * 0.3;
    ctx.beginPath();
    ctx.moveTo(x0 - lw * 0.2, y0 - lw * 0.2);
    ctx.lineTo(x1 - lw * 0.2, y1 - lw * 0.2);
    ctx.stroke();
  };
  pipe(px(-X, z), py(FL, z), px(-X, z), py(top, z));
  pipe(px(X, z), py(FL, z), px(X, z), py(top, z));
  pipe(px(-X, z), py(top, z), px(X, z), py(top, z));
  for (let i = -4; i <= 4; i++) {
    const x = px((i * X) / 4.6, z);
    ctx.fillStyle = '#2a343a';
    ctx.fillRect(x - 1.5 / z, py(top, z), 3 / z, 10 / z);
  }
  if (foam) {
    // the hood: a bar of lit plastic in aqua and mint, its glow on the walls and the floor
    const y0 = py(top - 34, z);
    const y1 = py(top + 6, z);
    const g = ctx.createLinearGradient(px(-X, z), 0, px(X, z), 0);
    g.addColorStop(0, AQUA);
    g.addColorStop(0.5, '#e8fff8');
    g.addColorStop(1, MINT);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(px(-X, z), y0, px(X, z) - px(-X, z), y1 - y0, 4 / z);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, px(-X * 0.6, z), (y0 + y1) / 2, 60, AQUA, 0.35);
    glowFast(ctx, px(X * 0.6, z), (y0 + y1) / 2, 60, MINT, 0.3);
    // its light on the floor under it
    ctx.translate(VX, py(FL, z));
    ctx.scale(1, 0.22);
    glowFast(ctx, 0, 0, 90, '#b8fff0', 0.4);
    ctx.restore();
  }
}

// ——— the apron ———

/** The wet apron in front of the mouth: the tunnel, the sign and the neon mirrored in its water, broken by the wet; the
 *  belt running out to its end plate; a drain across it; the yellow kerbs; an arrow painted on it; a bucket and a hose
 *  by the walls. Calmer and darker towards us, under the text. */
function apron(ctx: Ctx, r: R): void {
  const top = MOUTH.y1;
  const box = { x: 0, y: top, w: W, h: H - top };
  surface(ctx, r, box, '#14222a', { warm: '#24363e', cool: '#060c10', cells: 4, mottle: 0.45, strokes: 0.2, grain: 0.4, seed: 53 });
  texture(ctx, 'stone', 'alpha', box, { scale: 70, alpha: 0.35 });
  bump(ctx, 'stone', 'alpha', box, { scale: 70, alpha: 0.25, light: [0, -1] });
  // the building and the tunnel mirrored in the wet, in rows broken by the water's skin
  const k = Math.max(1, ctx.getTransform().a || 1);
  const [c, x] = makeCanvas(Math.ceil(W * k), Math.ceil(top * k));
  x.scale(k, k);
  const rr = rng(5301);
  night(x, rr);
  tunnel(x, rr);
  front(x, rr);
  const wob = (y: number) => Math.sin(y * 0.045 + 1) * (0.5 + (y - top) * 0.012) + Math.sin(y * 0.13) * (0.15 + (y - top) * 0.003);
  const [rc, rx] = makeCanvas(Math.ceil(W * k), Math.ceil(H * k));
  rx.scale(k, k);
  // (the sign's not mirrored: it would sit under the card's text upside down)
  x.clearRect(0, 0, W, SIGN.y + SIGN.h + 10);
  reflect(rx, c, { x: 0, y: 0, w: W, h: top }, top, { a: 1, row: 1, wobble: wob, clip: box, squash: 1.05 });
  // (strongest in the puddles, a sheen everywhere else, fading as it comes near)
  rx.globalCompositeOperation = 'destination-in';
  const [mc, mx] = makeCanvas(Math.ceil(W * k), Math.ceil(H * k));
  mx.scale(k, k);
  mx.fillStyle = 'rgba(0,0,0,0.45)';
  mx.fillRect(0, top, W, H - top);
  for (let i = 0; i < 26; i++) {
    const py0 = top + 6 + r() ** 1.3 * 260;
    const z = (py0 - top) / 260;
    const pw = 40 + r() * 120 + z * 80;
    const ph = 4 + r() * 10 + z * 14;
    const pg = mx.createRadialGradient(0, 0, 0, 0, 0, 1);
    pg.addColorStop(0, 'rgba(0,0,0,0.85)');
    pg.addColorStop(0.7, 'rgba(0,0,0,0.7)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    mx.save();
    mx.translate(r() * W, py0);
    mx.scale(pw, ph);
    mx.fillStyle = pg;
    mx.beginPath();
    mx.arc(0, 0, 1, 0, TAU);
    mx.fill();
    mx.restore();
  }
  const fade = mx.createLinearGradient(0, top, 0, H);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.6, 'rgba(0,0,0,0.85)');
  fade.addColorStop(1, 'rgba(0,0,0,0.5)');
  mx.globalCompositeOperation = 'destination-in';
  mx.fillStyle = fade;
  mx.fillRect(0, top, W, H - top);
  rx.setTransform(1, 0, 0, 1, 0, 0);
  rx.drawImage(mc, 0, 0);
  // (wet concrete, not a mirror: the reflection soft)
  ctx.save();
  ctx.filter = `blur(${(1.6 * k).toFixed(1)}px)`;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(rc, 0, 0, W, H);
  ctx.restore();
  // the slab's sawn joints running out from the mouth, and across
  ctx.strokeStyle = rgba('#02080c', 0.55);
  ctx.lineWidth = 1.2;
  for (const X of [-200, -90, 30, 200, 330]) {
    ctx.beginPath();
    ctx.moveTo(px(X, MZ), py(FL, MZ));
    ctx.lineTo(px(X, 0.2), py(FL, 0.2));
    ctx.stroke();
  }
  for (const z of [0.85, 0.5, 0.34]) {
    ctx.beginPath();
    ctx.moveTo(0, py(FL, z));
    ctx.lineTo(W, py(FL, z));
    ctx.stroke();
  }
  // the neon in the wet: long broken streaks of light down the concrete under each lit thing
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [sx, col, a, len] of [
    [MOUTH.x0 - 3, AQUA, 0.55, 330],
    [MOUTH.x1 + 3, AQUA, 0.55, 330],
    [23, MINT, 0.35, 180],
    [MOUTH.x1 + 15, '#ff4a3a', 0.3, 160],
    [500, AQUA, 0.35, 200],
    [VX - 60, MINT, 0.22, 240],
    [VX + 60, MINT, 0.22, 240],
  ] as [number, string, number, number][]) {
    for (let y = top + 4; y < top + len; y += 2 + r() * 3) {
      const k = (y - top) / len;
      const wd = 3 + k * 10 + r() * 6;
      ctx.fillStyle = rgba(col, a * (1 - k) * (0.4 + r() * 0.6));
      ctx.fillRect(sx - wd / 2 + (r() - 0.5) * 3, y, wd, 1 + r());
    }
  }
  ctx.restore();
  // the belt out to its end plate (diamond-plate steel), its shadow under the plate's lip
  belt(ctx, 1.1, MZ);
  pad(ctx, r);
  dryMat(ctx);
  // the drain across the apron: a steel grating in its channel
  const dz = 0.6;
  const dy = py(FL, dz);
  ctx.fillStyle = rgba('#04080a', 0.7);
  ctx.fillRect(0, dy - 4, W, 9);
  ctx.strokeStyle = rgba('#8aa8b0', 0.35);
  ctx.lineWidth = 1;
  for (let gx = -6; gx < W; gx += 7) {
    ctx.beginPath();
    ctx.moveTo(gx, dy - 4);
    ctx.lineTo(gx + 3, dy + 5);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#c8f0f0', 0.4);
  ctx.fillRect(0, dy - 4, W, 0.8);
  // the kerbs: yellow-and-black guide rails running out from the walls towards us
  for (const s of [-1, 1]) {
    const X = s * (HW - 10);
    const z0 = MZ;
    const z1 = 0.36;
    const pts: [number, number][] = [
      [px(X, z0), py(FL, z0)],
      [px(X - s * 16, z0), py(FL, z0)],
      [px(X - s * 16, z1), py(FL, z1)],
      [px(X, z1), py(FL, z1)],
    ];
    ctx.fillStyle = '#8a7020';
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#141008';
    for (let z = z0; z > z1; z -= 0.09) {
      ctx.beginPath();
      ctx.moveTo(px(X, z), py(FL, z));
      ctx.lineTo(px(X - s * 16, z - 0.03), py(FL, z - 0.03));
      ctx.lineTo(px(X - s * 16, z - 0.055), py(FL, z - 0.055));
      ctx.lineTo(px(X, z - 0.025), py(FL, z - 0.025));
      ctx.fill();
    }
    ctx.restore();
    // its lit top edge, the neon caught in it
    ctx.strokeStyle = rgba(AQUA, 0.6);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px(X - s * 16, z0), py(FL, z0));
    ctx.lineTo(px(X - s * 16, z1), py(FL, z1));
    ctx.stroke();
  }
  // a white arrow painted on the concrete, worn, pointing out at us
  // soap suds left on the apron by the mouth, a few bubbles in them
  for (let i = 0; i < 40; i++) {
    const x = MOUTH.x0 + 30 + r() * (MOUTH.x1 - MOUTH.x0 - 60);
    const y = top + 2 + r() * 16;
    ctx.fillStyle = rgba('#e8fcff', 0.15 + r() * 0.25);
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + r() * 12, 1 + r() * 2, 0, 0, TAU);
    ctx.fill();
  }
  // a bucket with a sponge by the right kerb, a hose coiled by the left
  bucket(ctx, 528, 330, 26);
  // calmer and darker towards us, under the text
  const ng = ctx.createLinearGradient(0, 400, 0, H);
  ng.addColorStop(0, rgba(NIGHT, 0));
  ng.addColorStop(1, rgba(NIGHT, 0.55));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 400, W, H - 400);
}

/** The shine pad at the belt's end: a round plate of diamond-plate steel, wet, a ring of mint light round its rim, the
 *  sign's light on it. */
function pad(ctx: Ctx, r: R): void {
  const cx = px(PAD_X, SLOT[2]);
  const cy = py(FL, SLOT[2]) + 2;
  const rx = 96;
  const ry = 15;
  // its skirt: a short drum seen from above the rim
  const sg = ctx.createLinearGradient(0, cy, 0, cy + 10);
  sg.addColorStop(0, '#2a3a40');
  sg.addColorStop(1, '#0a1216');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, cy);
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  const g = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  g.addColorStop(0, '#3a4a52');
  g.addColorStop(1, '#6a7a80');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 260; i++) {
    const x = cx - rx + r() * rx * 2;
    const y = cy - ry + r() * ry * 2;
    ctx.fillStyle = rgba(r() < 0.5 ? '#c8e8f0' : '#101820', 0.45);
    ctx.fillRect(x, y, 2.6, 0.8);
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(cx, cy);
  ctx.scale(1, 0.16);
  glowFast(ctx, 0, 0, rx, '#b8fff4', 0.4);
  ctx.restore();
  // the ring of light round its rim
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(MINT, 0.25);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, rx, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = rgba(MINT, 0.9);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
}

/** The drying spot on the right: a ribbed rubber mat, its edge lit mint, DRY in tubes on the column above it. */
function dryMat(ctx: Ctx): void {
  const cx = px(LOT.X, LOT.z);
  const cy = py(FL, LOT.z) + 2;
  ctx.fillStyle = '#0a1418';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 74, 11, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#3a5058', 0.8);
  ctx.lineWidth = 0.8;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 12 - 4, cy - 9);
    ctx.lineTo(cx + i * 13 + 4, cy + 9);
    ctx.stroke();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(MINT, 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 74, 11, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function bucket(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.fillStyle = rgba('#000000', 0.4);
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 2, s * 0.75, s * 0.18, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createLinearGradient(x - s / 2, 0, x + s / 2, 0);
  g.addColorStop(0, '#2a9ad8');
  g.addColorStop(0.35, '#7ad0f8');
  g.addColorStop(1, '#0a3a6a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - s / 2, y - s * 0.9);
  ctx.lineTo(x + s / 2, y - s * 0.9);
  ctx.lineTo(x + s * 0.4, y);
  ctx.lineTo(x - s * 0.4, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0a2a44';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.9, s / 2, s * 0.12, 0, 0, TAU);
  ctx.fill();
  // suds over its rim, a yellow sponge on top
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = rgba('#f0fcff', 0.85);
    ctx.beginPath();
    ctx.arc(x - s * 0.4 + i * s * 0.1, y - s * 0.93 - (i % 3) * 2, 3 + (i % 2) * 2, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#e8c030';
  ctx.beginPath();
  ctx.roundRect(x - s * 0.18, y - s * 1.12, s * 0.42, s * 0.22, 3);
  ctx.fill();
  ctx.fillStyle = rgba('#a07010', 0.6);
  ctx.fillRect(x - s * 0.16, y - s * 0.94, s * 0.38, 2);
  // the handle
  ctx.strokeStyle = '#8aa0a8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.9, s * 0.5, Math.PI * 1.05, Math.PI * 1.95, false);
  ctx.stroke();
}

// ——— the feet ———

/** The tunnel's light on a foot: cool white from the tubes overhead, aqua and mint rims from the neon, the wet floor's
 *  aqua coming up under it. */
const WASH_LIGHT: FootLight = {
  key: { from: [0, -1], lit: '#f4ffff', shade: '#5a7484' },
  bounce: { col: '#3ad0d8', a: 0.3, h: 0.35 },
  rims: [
    { from: [-1, -0.3], col: AQUA, w: 4, soft: 1.5, a: 0.75 },
    { from: [1, -0.3], col: MINT, w: 3, soft: 1.5, a: 0.55 },
  ],
  fade: [400, 300],
};
/** The three on the belt: Bob comes out gold. */
const FEET = ['bob', 'patty', 'baby'] as const;
const GOLD = 0;
const LEG = 170;

interface FootImg {
  c: HTMLCanvasElement;
  ox: number;
  oy: number;
  /** The width it was painted at (card units). */
  w: number;
}
const imgC = C.map<string, FootImg>();

function* footSteps(id: string, wd: number): Generator<void, FootImg> {
  const f: LitFoot = yield* litFootSteps(id, STANCES.rest.pose, wd, { leg: LEG, light: WASH_LIGHT });
  return { c: f.canvas, ox: f.ox, oy: f.oy, w: wd };
}

/** A foot under a coat of foam: its painting with foam heaped over it (shaded balls, aqua in their shade, a few toes
 *  showing), drips running off. At the middle slot's size. */
function foamed(f: FootImg, seed: number): FootImg {
  const [c, x] = makeCanvas(f.c.width, f.c.height);
  x.drawImage(f.c, 0, 0);
  const r = rng(seed);
  const s = f.w / 160;
  // (heaped on the top of the foot and its instep, thinning down to the toes; kept to its shape after)
  const pts: [number, number][] = [];
  for (let i = 0; i < 70; i++) pts.push([f.ox + (r() - 0.5) * 140 * s, f.oy - 40 * s - r() ** 0.7 * 200 * s]);
  // a lather coat first: the foot's own shape gone soft white, then the suds heaped on it
  const [lc, lx] = makeCanvas(c.width, c.height);
  lx.drawImage(f.c, 0, 0);
  lx.globalCompositeOperation = 'source-in';
  const lg = lx.createLinearGradient(0, f.oy - 240 * s, 0, f.oy);
  lg.addColorStop(0, rgba('#f4ffff', 1));
  lg.addColorStop(0.55, rgba('#e0f4f8', 0.8));
  lg.addColorStop(1, rgba('#a8d4dc', 0));
  lx.fillStyle = lg;
  lx.fillRect(0, 0, c.width, c.height);
  x.globalAlpha = 0.14;
  x.drawImage(lc, 0, 0);
  x.globalAlpha = 1;
  const [bc, bx] = makeCanvas(c.width, c.height);
  for (const [X, Y] of pts) {
    const rad = (3 + r() * 6) * s * (1 + r() * r() * 1.4);
    const g = bx.createRadialGradient(X - rad * 0.35, Y - rad * 0.4, rad * 0.1, X, Y, rad);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#dcf0f4');
    g.addColorStop(0.85, '#7aa4b4');
    g.addColorStop(1, rgba('#4a7a8a', 0.6));
    bx.fillStyle = g;
    bx.beginPath();
    bx.arc(X, Y, rad, 0, TAU);
    bx.fill();
  }
  // (the suds kept to the foot, its toes' tips left bare)
  bx.globalCompositeOperation = 'destination-in';
  bx.drawImage(f.c, 0, 0);
  bx.globalCompositeOperation = 'destination-out';
  const tg = bx.createLinearGradient(0, f.oy - 40 * s, 0, f.oy - 10 * s);
  tg.addColorStop(0, 'rgba(0,0,0,0)');
  tg.addColorStop(1, 'rgba(0,0,0,0.7)');
  bx.fillStyle = tg;
  bx.fillRect(0, f.oy - 40 * s, c.width, 40 * s);
  x.drawImage(bc, 0, 0);
  // drips off its lower edge
  x.strokeStyle = rgba('#eaffff', 0.7);
  x.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const X = f.ox + (r() - 0.5) * 120 * s;
    x.lineWidth = (1.5 + r() * 2) * s;
    x.beginPath();
    x.moveTo(X, f.oy - 20 * s);
    x.lineTo(X, f.oy - 4 * s + r() * 8 * s);
    x.stroke();
  }
  return { c, ox: f.ox, oy: f.oy, w: f.w };
}

/** The gold's ramp, dark to light: deep brown in the shade, the body's yellow gold, pale gold, white where it shines. */
const GOLD_RAMP: [number, [number, number, number]][] = [
  [0, [40, 18, 2]],
  [0.25, [120, 62, 8]],
  [0.5, [214, 148, 32]],
  [0.72, [246, 206, 92]],
  [0.88, [255, 240, 176]],
  [1, [255, 255, 240]],
];
function goldAt(l: number): [number, number, number] {
  for (let i = 1; i < GOLD_RAMP.length; i++) {
    const [b, cb] = GOLD_RAMP[i];
    if (l <= b) {
      const [a, ca] = GOLD_RAMP[i - 1];
      const t = (l - a) / (b - a);
      return [lerp(ca[0], cb[0], t), lerp(ca[1], cb[1], t), lerp(ca[2], cb[2], t)];
    }
  }
  return GOLD_RAMP[GOLD_RAMP.length - 1][1];
}

/** Bob turned to solid gold, all at once: the game's foot, its own light and form kept as the metal's (its brightness
 *  through a steep curve onto gold's ramp: polished metal is darker in its shade and brighter in its lights than skin),
 *  the world in the metal (a dark band where the horizon is mirrored, the tubes' white along its top), the neon caught
 *  down its edges: aqua down its left, mint down its right. */
function* goldenSteps(f: FootImg): Generator<void, FootImg> {
  const [c, x] = makeCanvas(f.c.width, f.c.height);
  x.drawImage(f.c, 0, 0);
  const id = x.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  const s = f.w / 160;
  const top = f.oy - 236 * s;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const y = Math.floor(i / 4 / c.width);
    const v = sat((y - top) / (f.oy - top));
    let l = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    // (a steep curve: the metal's contrast)
    l = sat((l - 0.5) * 1.6 + 0.4) * (0.82 + 0.18 * v);
    // the horizon mirrored as a dark band a little under its middle, the sky's light above it, the wet floor's below
    l = sat(l * (1 - 0.5 * Math.exp(-(((v - 0.56) / 0.07) ** 2))) + 0.1 * Math.exp(-(((v - 0.22) / 0.08) ** 2)));
    // (the toes catch the pad's light and the wet floor's from below)
    l = sat(l + 0.16 * sstep(0.8, 1, v));
    const [R, G, B] = goldAt(l);
    d[i] = R;
    d[i + 1] = G;
    d[i + 2] = B;
  }
  x.putImageData(id, 0, 0);
  yield;
  // round: metal goes dark where it turns away (towards its silhouette), a hot line of light down its middle
  const [ec, ex] = makeCanvas(c.width, c.height);
  ex.fillStyle = '#2a1402';
  ex.fillRect(0, 0, c.width, c.height);
  ex.globalCompositeOperation = 'destination-out';
  ex.filter = `blur(${(9 * s).toFixed(1)}px)`;
  ex.drawImage(f.c, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.globalAlpha = 0.85;
  x.drawImage(ec, 0, 0);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'lighter';
  const sx0 = f.ox - 24 * s;
  const sg = x.createLinearGradient(sx0 - 10 * s, 0, sx0 + 10 * s, 0);
  sg.addColorStop(0, rgba('#fff4c0', 0));
  sg.addColorStop(0.5, rgba('#fff4c0', 0.3));
  sg.addColorStop(1, rgba('#fff4c0', 0));
  x.fillStyle = sg;
  x.fillRect(sx0 - 10 * s, top, 20 * s, f.oy - top - 30 * s);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(f.c, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, c.width, 0);
  g.addColorStop(0.14, rgba(AQUA, 0.45));
  g.addColorStop(0.3, rgba(AQUA, 0));
  g.addColorStop(0.72, rgba(MINT, 0));
  g.addColorStop(0.86, rgba(MINT, 0.35));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  return { c, ox: f.ox, oy: f.oy, w: f.w };
}

/** Everything the feet need, painted a step at a time: each foot clean at the exit's size (Bob small: he's only seen
 *  clean far off), foamed at the middle slot's, and Bob gold. */
function* feetSteps(): Generator<void> {
  for (const [i, id] of FEET.entries()) {
    const big = i === GOLD ? null : (imgC.get(`${id}:clean`) ?? (yield* footSteps(id, FOOT_W)));
    if (big) imgC.set(`${id}:clean`, big);
    const small = imgC.get(`${id}:small`) ?? (yield* footSteps(id, FOOT_W * 0.6));
    imgC.set(`${id}:small`, small);
    yield;
    if (!imgC.has(`${id}:foam`)) imgC.set(`${id}:foam`, foamed(small, 700 + i));
    yield;
  }
  if (!imgC.has('gold')) {
    const b = yield* footSteps(FEET[GOLD], FOOT_W);
    yield;
    imgC.set('gold', yield* goldenSteps(b));
  }
}
function feetReady(): void {
  const g = feetSteps();
  while (!g.next().done);
}

/** Draw a foot image with its sole's middle at (x, y), `wd` card units across, squashed (sy) and leaning. */
function drawFoot(ctx: Ctx, f: FootImg, x: number, y: number, wd: number, o: { sy?: number; tilt?: number; a?: number } = {}): void {
  const d = wd / f.w;
  ctx.save();
  ctx.globalAlpha *= o.a ?? 1;
  ctx.translate(x, y);
  if (o.tilt) ctx.rotate(o.tilt);
  ctx.scale(1 / (o.sy ?? 1) ** 0.5, o.sy ?? 1);
  ctx.drawImage(f.c, -f.ox * d, -f.oy * d, f.c.width * d, f.c.height * d);
  ctx.restore();
}

/** A foot mirrored in the wet under it: upside down from its sole, faint, fading in bands as it goes down. */
function drawReflection(ctx: Ctx, f: FootImg, x: number, y: number, wd: number, a: number, tint?: string): void {
  const d = wd / f.w;
  const h = 200 * (wd / 160);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - wd, y + (h * i) / 4, wd * 2, h / 4 + 0.5);
    ctx.clip();
    ctx.globalAlpha *= a * (1 - i / 4) ** 1.4;
    ctx.translate(x + Math.sin(y * 0.3 + i) * 1.5, y);
    ctx.scale(1, -0.9);
    ctx.drawImage(f.c, -f.ox * d, -f.oy * d, f.c.width * d, f.c.height * d);
    ctx.restore();
  }
  if (tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y + h * 0.3);
    ctx.scale(1, 0.4);
    glowFast(ctx, 0, 0, wd * 0.8, tint, a * 0.6);
    ctx.restore();
  }
}

/** A dark soft contact under a foot on the wet floor. */
function contact(ctx: Ctx, x: number, y: number, wd: number, a = 0.6): void {
  ctx.save();
  ctx.translate(x, y + 1);
  ctx.scale(1, 0.14);
  glowFast(ctx, 0, 0, wd * 0.55, '#000608', a);
  ctx.restore();
}

// ——— the moving parts ———

/** A brush's cloth unrolled (TEX_W round, BRUSH's height): stacked rings of soft foam flaps, the way a wash brush is
 *  built, each ring's flaps overlapping like shingles (a lit top edge, a shadow under it), blue and aqua rings, fibres
 *  smeared sideways by the spin, wet glints; the flaps' ends ragged at the foot. Painted once at a texel a unit. */
const TEX_W = 360;
const texC = C.slot<HTMLCanvasElement>();
function brushTex(): HTMLCanvasElement {
  if (texC.v) return texC.v;
  const h = BRUSH.bot - BRUSH.top;
  const [c, x] = makeCanvas(TEX_W, h);
  const r = rng(1771);
  x.fillStyle = '#04121e';
  x.fillRect(0, 0, TEX_W, h);
  const ring = 15;
  for (let y0 = -4; y0 < h; y0 += ring) {
    const blue = Math.round(y0 / ring) % 3 === 1;
    const base = blue ? [34, 118, 214] : [44, 200, 204];
    // the flaps of this ring, overlapping: each a tongue of foam hanging over the ring below
    const n = 26;
    for (let i = 0; i < n + 1; i++) {
      const fx = (i / n) * TEX_W + (r() - 0.5) * 6;
      const fw = (TEX_W / n) * (1.2 + r() * 0.3);
      const fh = ring * (1.5 + r() * 0.4);
      const k = 0.48 + r() * 0.3;
      const g = x.createLinearGradient(0, y0, 0, y0 + fh);
      g.addColorStop(0, `rgb(${Math.round(base[0] * k + 60)},${Math.round(base[1] * k + 50)},${Math.round(base[2] * k + 40)})`);
      g.addColorStop(0.35, `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * k)})`);
      g.addColorStop(1, `rgb(${Math.round(base[0] * k * 0.35)},${Math.round(base[1] * k * 0.35)},${Math.round(base[2] * k * 0.4)})`);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(fx - fw / 2, y0);
      x.lineTo(fx + fw / 2, y0);
      x.quadraticCurveTo(fx + fw * 0.55, y0 + fh * 0.8, fx + fw * 0.2, y0 + fh);
      x.lineTo(fx - fw * 0.3, y0 + fh * 0.95);
      x.quadraticCurveTo(fx - fw * 0.55, y0 + fh * 0.6, fx - fw / 2, y0);
      x.fill();
      // its fibres, smeared sideways by the spin
      x.strokeStyle = rgba('#e8ffff', 0.12);
      x.lineWidth = 0.6;
      for (let j = 0; j < 4; j++) {
        const yy = y0 + 2 + r() * fh * 0.8;
        x.beginPath();
        x.moveTo(fx - fw * 0.4, yy);
        x.lineTo(fx + fw * 0.4, yy + 1.5);
        x.stroke();
      }
    }
    // the ring's top: a lit lip, the shadow of the ring above on it
    x.fillStyle = rgba('#000814', 0.45);
    x.fillRect(0, y0, TEX_W, 2.5);
    x.fillStyle = rgba('#d8ffff', 0.22);
    x.fillRect(0, y0 + 2.5, TEX_W, 1.2);
  }
  // wet glints
  for (let i = 0; i < 260; i++) {
    x.fillStyle = rgba('#f0ffff', 0.25 + r() * 0.45);
    x.fillRect(r() * TEX_W, 6 + r() * (h - 30), 2 + r() * 3, 0.8);
  }
  // (the flaps' ragged ends at the foot: cut away)
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    const fx = r() * TEX_W;
    x.beginPath();
    x.ellipse(fx, h + 4 - r() * 8, 3 + r() * 6, 8 + r() * 6, 0, 0, TAU);
    x.fill();
  }
  return (texC.v = c);
}

/** A big wraparound brush: its cloth wrapped round a turning drum (columns of the unrolled cloth laid across it, each
 *  as wide as the drum shows it there), its strips flaring out at the foot as it spins, lit on the side towards the
 *  mouth's neon and in shade round the back; its hub and arm; spray flung off it. `swing`: how far it reaches in. */
function brush(ctx: Ctx, cx: number, t: number, side: number, swing: number): void {
  const R = BRUSH.r;
  const tex = brushTex();
  const h = BRUSH.bot - BRUSH.top;
  const rot = t * w(2.6) * side;
  const x0 = cx + swing * side;
  // the arm it hangs from; its shadow and the wet it throws on the floor under it
  ctx.fillStyle = '#2a363e';
  ctx.fillRect(x0 - 5, BRUSH.top - 14, 10, 16);
  ctx.save();
  ctx.translate(x0, BRUSH.bot + 2);
  ctx.scale(1, 0.14);
  glowFast(ctx, 0, 0, R * 1.4, '#000306', 0.7);
  ctx.restore();
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a0 = -Math.PI / 2 + (i / N) * Math.PI;
    const a1 = -Math.PI / 2 + ((i + 1) / N) * Math.PI;
    const xa = x0 + Math.sin(a0) * R;
    const xb = x0 + Math.sin(a1) * R;
    const u = (((((a0 + a1) / 2 + rot) / TAU) % 1) + 1) % 1;
    const du = (a1 - a0) / TAU;
    const su = u * TEX_W;
    const sw = Math.max(1, du * TEX_W);
    // (the strip's foot flares out with the spin: a skew, more the further round it is)
    const flare = Math.sin((a0 + a1) / 2) * 0.12;
    ctx.save();
    ctx.transform(1, 0, flare, 1, xa - flare * BRUSH.top, BRUSH.top);
    ctx.drawImage(tex, Math.min(su, TEX_W - sw), 0, sw, h, 0, 0, xb - xa + 0.6, h);
    ctx.restore();
  }
  // round: dark at its edges, the neon's sheen down its lit side, the tubes' light along its top
  const g = ctx.createLinearGradient(x0 - R, 0, x0 + R, 0);
  const lit = side > 0 ? 0.62 : 0.38;
  g.addColorStop(0, rgba('#00060a', 0.75));
  g.addColorStop(Math.max(0.05, lit - 0.3), rgba('#00060a', 0.1));
  g.addColorStop(lit, rgba('#00060a', 0));
  g.addColorStop(Math.min(0.95, lit + 0.3), rgba('#00060a', 0.15));
  g.addColorStop(1, rgba('#00060a', 0.75));
  ctx.fillStyle = g;
  ctx.save();
  ctx.beginPath();
  // (the column's own shape: the strips' foot flares out)
  ctx.moveTo(x0 - R, BRUSH.top);
  ctx.lineTo(x0 + R, BRUSH.top);
  ctx.lineTo(x0 + R * 1.12, BRUSH.top + h);
  ctx.lineTo(x0 - R * 1.12, BRUSH.top + h);
  ctx.closePath();
  ctx.clip();
  ctx.fillRect(x0 - R * 1.2, BRUSH.top, R * 2.4, h);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sg = ctx.createLinearGradient(x0 + (lit - 0.5) * 2 * R - 10, 0, x0 + (lit - 0.5) * 2 * R + 10, 0);
  sg.addColorStop(0, rgba(AQUA, 0));
  sg.addColorStop(0.5, rgba('#c8ffff', 0.22));
  sg.addColorStop(1, rgba(AQUA, 0));
  ctx.fillStyle = sg;
  ctx.fillRect(x0 - R, BRUSH.top, R * 2, h - 20);
  ctx.restore();
  // flaps flung out past its edges by the spin, blurred
  for (let i = 0; i < 16; i++) {
    const y = BRUSH.top + 10 + ((i * 41) % (h - 24));
    const ph = (t * cyc(1.4) + i * 0.61) % 1;
    for (const e of [-1, 1]) {
      const ex = x0 + e * R * 0.98;
      // (swelling in from nothing as it's flung, so a new one never pops in)
      ctx.fillStyle = rgba(i % 3 === 1 ? '#3a7ac8' : '#3ac8c4', 0.5 * (1 - ph) * Math.min(1, ph * 8));
      ctx.beginPath();
      ctx.ellipse(ex + e * (3 + ph * 8), y + ph * 3, 5 + ph * 6, 3, e * 0.2, 0, TAU);
      ctx.fill();
    }
  }
  // the hub's cap
  ctx.fillStyle = '#7a8a94';
  ctx.beginPath();
  ctx.ellipse(x0, BRUSH.top, R * 0.9, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#e8ffff', 0.45);
  ctx.beginPath();
  ctx.ellipse(x0, BRUSH.top - 1.5, R * 0.8, 3.5, 0, Math.PI, TAU);
  ctx.fill();
  // spray flung off its edges as it spins
  ctx.fillStyle = rgba('#dfffff', 0.6);
  for (let i = 0; i < 14; i++) {
    const ph = ((t * w(1.3)) / TAU + i / 14) % 1;
    const y = BRUSH.top + 20 + ((i * 37) % (h - 40));
    const xx = x0 + side * -(R + ph * 40);
    ctx.globalAlpha = (1 - ph) * Math.min(1, ph * 8);
    ctx.fillRect(xx, y + ph * ph * 30, 3 - ph * 2, 1.2);
  }
  ctx.globalAlpha = 1;
}

/** The top brush across the mouth: strips hanging from a turning drum, scrolling over. */
function topBrush(ctx: Ctx, t: number): void {
  const x0 = VX - 94;
  const x1 = VX + 94;
  const y = MOUTH.y0 + 6;
  const R = 22;
  const N = 18;
  const rot = t * w(2.2);
  ctx.fillStyle = '#3a4a54';
  ctx.fillRect(x0 - 8, y - 4, x1 - x0 + 16, 6);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + rot;
    const cs = Math.cos(a);
    if (cs < 0) continue;
    const sn = Math.sin(a);
    const yy = y + 4 + sn * R + R;
    const lit = 0.35 + 0.65 * cs;
    ctx.fillStyle = i % 3 ? `rgba(${Math.round(40 * lit + 20)},${Math.round(200 * lit)},${Math.round(196 * lit)},0.95)` : `rgba(${Math.round(26 * lit)},${Math.round(110 * lit)},${Math.round(200 * lit + 20)},0.95)`;
    ctx.fillRect(x0, yy - 2 * cs - 1, x1 - x0, 3.5 * cs + 1.5);
  }
  // its fringe swinging under it
  for (let i = 0; i < 26; i++) {
    const x = x0 + (i + 0.5) * ((x1 - x0) / 26);
    const sw = Math.sin(t * w(4) + i * 0.7) * 3;
    ctx.strokeStyle = i % 3 ? '#2ab8b0' : '#1a70b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y + 2 * R + 4);
    ctx.quadraticCurveTo(x + sw * 0.5, y + 2 * R + 14, x + sw, y + 2 * R + 22 + (i % 2) * 4);
    ctx.stroke();
  }
}

/** The foam arch's cascade: ropes of thick foam falling from its nozzles, lumpy, shaded round (white where the hood
 *  lights them, aqua-grey round the back), a tile two falls tall that the live code slides down. */
const CASCADE = { X: 190, top: CE + 22 };
const cascC = C.slot<HTMLCanvasElement>();
function cascadeTex(): HTMLCanvasElement {
  if (cascC.v) return cascC.v;
  const z = FOAM_Z;
  const w0 = Math.ceil(((CASCADE.X * 2) / z) + 10);
  const h0 = Math.ceil(py(FL, z) - py(CASCADE.top, z));
  // (one period painted wrapping round, then laid twice: the scroll comes round seamlessly)
  const [tile, x] = makeCanvas(w0, h0);
  const r = rng(2203);
  const ropes = 5;
  for (let i = 0; i < ropes; i++) {
    const cx = 5 + ((i + 0.5) / ropes) * (w0 - 10);
    const rw = 4.5 + r() * 2.5;
    for (let y = 0; y < h0; y += 2.5) {
      const rad = rw * (0.7 + r() * 0.5);
      const lx = cx + Math.sin(y * 0.15 + i) * 1.6 + (r() - 0.5) * 2;
      for (const ly of [y - h0, y, y + h0]) {
        const g = x.createRadialGradient(lx - rad * 0.3, ly - rad * 0.35, rad * 0.1, lx, ly, rad);
        g.addColorStop(0, rgba('#ffffff', 0.9));
        g.addColorStop(0.5, rgba('#e2f6f6', 0.8));
        g.addColorStop(0.85, rgba('#94c4cc', 0.6));
        g.addColorStop(1, rgba('#5a8a96', 0));
        x.fillStyle = g;
        x.beginPath();
        x.arc(lx, ly, rad, 0, TAU);
        x.fill();
      }
    }
  }
  // (a veil of spray between the ropes, thin)
  x.globalCompositeOperation = 'destination-over';
  x.fillStyle = rgba('#d8f4f4', 0.12);
  x.fillRect(0, 0, w0, h0);
  const [c, x2] = makeCanvas(w0, h0 * 2);
  x2.drawImage(tile, 0, 0);
  x2.drawImage(tile, 0, h0);
  return (cascC.v = c);
}

/** A lump of suds: the top half of a shaded ball (lit white, aqua-grey round its foot), painted once. */
const lumpC = C.slot<HTMLCanvasElement>();
function lumpImg(): HTMLCanvasElement {
  if (lumpC.v) return lumpC.v;
  const R = 16;
  const [c, x] = makeCanvas(R * 2, R);
  const g = x.createRadialGradient(R * 0.7, R * 0.2, R * 0.1, R, R * 0.7, R);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.7, '#cfeef0');
  g.addColorStop(1, rgba('#6a9aa4', 0.4));
  x.fillStyle = g;
  x.beginPath();
  x.arc(R, R, R, Math.PI, TAU);
  x.fill();
  return (lumpC.v = c);
}

/** The foam arch pouring: its cascade sliding down (whole tiles a loop), the heap it makes on the belt and the floor,
 *  the hood's light on it. */
function foamPour(ctx: Ctx, t: number): void {
  const z = FOAM_Z;
  const tex = cascadeTex();
  const yTop = py(CASCADE.top, z);
  const yBot = py(FL, z);
  const h0 = tex.height / 2;
  const x0 = px(-CASCADE.X, z) - 5;
  const off = ((t / LOOP) * 6 * h0) % h0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, yTop, tex.width, yBot - yTop);
  ctx.clip();
  ctx.drawImage(tex, x0, yTop - h0 + off);
  ctx.restore();
  // the heap on the floor: suds (one painted lump, drawn at each size)
  const lump = lumpImg();
  for (let i = 0; i < 16; i++) {
    const X = (i - 7.5) * 24;
    const rad = (14 + (i % 4) * 3 + Math.sin(t * w(1) + i) * 1.5) / z;
    ctx.drawImage(lump, px(X, z) - rad, yBot - rad * 1.3, rad * 2, rad);
  }
  // the hood's light running down the foam
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, px(-90, z), yTop + 14, 40, AQUA, 0.2);
  glowFast(ctx, px(90, z), yTop + 14, 40, MINT, 0.18);
  ctx.restore();
}

/** Where each foot is at time t: its depth, its place across, what it looks like (its foam, gold or not), its hop. */
interface Pose {
  i: number;
  z: number;
  x: number;
  y: number;
  foam: number;
  gold: boolean;
  hop: number;
  a: number;
}

/** Where a foot dries off after the pad: on the apron to the right of the mouth (world X, depth). */
const LOT = { X: 294, z: 1.25 };

/** The three stations a foot is at in a turn, the belt moving each on one: between the brushes (scrubbed, having come
 *  in at the far door and under the foam arch), on the pad (blasted clean, or gold), drying on the apron on the right
 *  (then it hops off, and comes in at the door again). Bob is gold from the pad on. */
function poses(t: number): Pose[] {
  const cyc = Math.floor(t / TURN);
  const ct = t - cyc * TURN;
  const out: Pose[] = [];
  const lotX = px(LOT.X, LOT.z);
  const lotY = py(FL, LOT.z);
  const padX = px(PAD_X, SLOT[2]);
  const padY = py(FL, SLOT[2]);
  for (let i = 0; i < 3; i++) {
    const st = (((1 - i + cyc) % 3) + 3) % 3;
    let x: number;
    let y: number;
    let z: number;
    let foam = 1;
    let a = 1;
    let hop = 0;
    let gold = false;
    if (st === 0) {
      if (ct < 0.4) {
        // still drying from its last turn: off it hops, out to the right
        const k = sstep(0, 0.4, ct);
        x = lotX + k * 160;
        y = lotY - Math.sin(k * Math.PI) * 50;
        z = LOT.z;
        foam = 0;
        hop = k;
        a = 1 - sstep(0.3, 0.4, ct);
        gold = i === GOLD;
      } else {
        // in at the far door, foamed under the arch, on to the brushes
        const k = sstep(0.4, 1.0, ct);
        y = lerp(py(FL, IN_Z), py(FL, SLOT[1]), k);
        z = FL / (y - HY);
        x = px(beltX(z), z);
        a = sstep(0.4, 0.6, ct);
        foam = sstep(0.55, 0.95, ct);
      }
    } else if (st === 1) {
      // out of the brushes, round the belt's curve onto the pad; the blast
      const k = sstep(0.1, 1.0, ct);
      y = lerp(py(FL, SLOT[1]), padY, k);
      z = FL / (y - HY);
      x = px(beltX(z), z);
      foam = 1 - sstep(1.1, 1.24, ct);
      gold = i === GOLD && ct > 1.14;
    } else {
      // from the pad to the drying spot: a hop up and over, then it stands, shining
      const k = sstep(0.1, 0.7, ct);
      x = lerp(padX, lotX, k);
      y = lerp(padY, lotY, k) - Math.sin(k * Math.PI) * 60;
      z = lerp(SLOT[2], LOT.z, k);
      foam = 0;
      hop = k > 0 && k < 1 ? k : 0;
      gold = i === GOLD;
    }
    out.push({ i, z, x, y, foam, gold, hop, a });
  }
  return out;
}

/** The blower's blast at the exit: the foam torn off the foot all at once in clumps flying out and up, a burst of mist;
 *  for the gold one a flash. `k` from the blast (seconds). */
function blast(ctx: Ctx, p: Pose, k: number): void {
  if (k < 0 || k > 1.2) return;
  const wd = FOOT_W / p.z;
  const r = rng(900 + p.i);
  // the mist
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, p.x, p.y - wd * 0.55, wd * (0.6 + k * 0.6), '#d8ffff', 0.45 * (1 - sat(k / 0.6)));
  ctx.restore();
  // the clumps
  for (let j = 0; j < 30; j++) {
    const ang = -Math.PI / 2 + (r() - 0.5) * 2.6;
    const sp = 120 + r() * 220;
    const ox = (r() - 0.5) * wd * 0.8;
    const oy = -r() * wd * 1.1;
    const x = p.x + ox + Math.cos(ang) * sp * k;
    const y = p.y + oy + Math.sin(ang) * sp * k + 260 * k * k;
    const rad = (3 + r() * 6) * (1 - k * 0.5);
    if (rad <= 0.5) continue;
    ctx.globalAlpha = sat(1 - k / 1.1);
    ctx.fillStyle = r() < 0.5 ? '#f4ffff' : '#c8f0f4';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Gold: the flash as it shows, its glints, its light on the wet floor round it. */
function goldShine(ctx: Ctx, p: Pose, k: number, t: number): void {
  const wd = FOOT_W / p.z;
  const cx = p.x;
  const cy = p.y - wd * 0.55;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flash = Math.exp(-k * 6);
  glowFast(ctx, cx, cy, wd * (0.7 + flash * 0.8), '#ffc840', 0.12 + flash * 0.55);
  // its light thrown on the wet apron, and broken gold streaks down the wet below it
  ctx.translate(cx, p.y + 6);
  ctx.scale(1, 0.18);
  glowFast(ctx, 0, 0, wd * 1.4, '#ffc040', 0.5 * (1 - Math.sin(p.hop * Math.PI)));
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const len = 230 * (wd / FOOT_W);
  for (let j = 0; j < 34; j++) {
    const yy = p.y + 14 + (j / 34) * len;
    const kk = j / 34;
    const sw = (wd * 0.5) * (0.6 + 0.4 * Math.sin(j * 2.1 + t * w(3))) * (1 - kk * 0.4);
    ctx.fillStyle = rgba('#ffc850', 0.32 * (1 - kk) * (1 - Math.sin(p.hop * Math.PI)));
    ctx.fillRect(cx - sw / 2 + Math.sin(j * 1.3 + t * w(2)) * 3, yy, sw, 1.6);
  }
  ctx.restore();
  // glints winking over the metal
  for (let j = 0; j < 5; j++) {
    const ph = ((t / LOOP) * 8 + j * 0.37) % 1;
    const s = Math.max(0, Math.sin(ph * Math.PI)) ** 3;
    if (s < 0.05) continue;
    const gx = cx + [-0.32, 0.28, -0.05, 0.36, -0.2][j] * wd;
    const gy = p.y + [-0.15, -0.3, -0.62, -0.08, -0.85][j] * wd;
    twinkle(ctx, gx, gy, (5 + flash * 10) * s, s, j * 0.4);
  }
}

/** Squeaky clean: a pink one's sparkles and the shine on its wet skin. */
function cleanShine(ctx: Ctx, p: Pose, k: number): void {
  const wd = FOOT_W / p.z;
  for (let j = 0; j < 4; j++) {
    const ph = sat((k - j * 0.18) / 0.5);
    const s = Math.sin(ph * Math.PI);
    if (s <= 0.02) continue;
    const gx = p.x + [-0.3, 0.25, 0.05, -0.12][j] * wd;
    const gy = p.y + [-0.4, -0.7, -0.2, -0.95][j] * wd;
    twinkle(ctx, gx, gy, 7 * s, s, 0.3, '#ffffff');
  }
}

/** Drips off the fascia, bubbles drifting out of the mouth. */
function drips(ctx: Ctx, t: number, live = false): void {
  ctx.fillStyle = rgba('#dfffff', 0.7);
  for (let i = 0; i < 12; i++) {
    const ph = ((t * w(1.8 + (i % 3) * 0.7)) / TAU + i * 0.29) % 1;
    const x = MOUTH.x0 + 16 + ((i * 97) % (MOUTH.x1 - MOUTH.x0 - 32));
    if (x > VX - 104 && x < VX + 104) continue;
    const y = MOUTH.y0 + ph * ph * (MOUTH.y1 - MOUTH.y0 + 40);
    // (live, each drip gathers and is gone into the wet at the bottom over a moment, not popping in and out)
    if (live) ctx.globalAlpha = sat(ph / 0.08) * sat((1 - ph) / 0.08);
    ctx.fillRect(x, y, 1.2, 4);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    const ph = ((t / LOOP) * (1 + (i % 2)) + i / 7) % 1;
    const x = 190 + ((i * 53) % 150) + Math.sin(ph * TAU * 2 + i) * 14;
    const y = 250 - ph * 200;
    const rad = 3 + (i % 3) * 1.5;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.7;
    const g = ctx.createRadialGradient(x, y, rad * 0.5, x, y, rad);
    g.addColorStop(0, rgba(i % 2 ? AQUA : MINT, 0.05));
    g.addColorStop(0.8, rgba('#e8ffff', 0.35));
    g.addColorStop(1, rgba('#e8ffff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.fillRect(x - rad * 0.45, y - rad * 0.45, 1.2, 1.2);
  }
  ctx.globalAlpha = 1;
}

/** The sign's bulbs chasing along its foot (gold when the gold one shows); the exit's signal; a tube that flickers. */
function signLive(ctx: Ctx, t: number, gold: number): void {
  const b = SIGN;
  const n = 16;
  // (a whole number of fours a loop, about six steps a second: the chase comes round where it started; a tenth of a
  // step on, so none changes at the loop point and the still, 0.89 of the way through a step, shows the step it did)
  const step = Math.floor(t * (56 / LOOP) + 0.1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const on = (i + step) % 4 === 0;
    const x = b.x + 14 + (i * (b.w - 28)) / (n - 1);
    const y = b.y + b.h - 2;
    glowFast(ctx, x, y, on ? 7 : 3, gold > 0.1 ? '#ffd860' : '#e8fff8', on ? 0.9 : 0.25);
  }
  // the exit's signal: red while a foot comes out, green as it hops off
  const turnK = t % TURN;
  const go = turnK > 0.05 && turnK < 0.75;
  glowFast(ctx, MOUTH.x1 + 15, 133, go ? 5 : 9, '#ff4a3a', go ? 0.25 : 0.95);
  glowFast(ctx, MOUTH.x1 + 15, 160, go ? 9 : 5, '#5aff7a', go ? 0.95 : 0.2);
  ctx.restore();
  // the sign's flicker: a dip now and then, the same every loop
  const f = Math.max(0, Math.sin(t * w(7.1)) * Math.sin(t * w(2.3)));
  if (f > 0.85) {
    ctx.fillStyle = rgba('#040a10', (f - 0.85) * 3);
    ctx.fillRect(b.x + b.w * 0.55, b.y + 6, b.w * 0.3, b.h - 12);
  }
}

function scene(ctx: Ctx, t: number, live = false): void {
  const ps = poses(t).sort((a, b) => b.z - a.z);
  const ct = t % TURN;
  const goldOn = ps.some((p) => p.gold && Math.abs(p.z - SLOT[2]) < 0.01) ? 1 : 0;
  // the gold one's light on the apron first, under everything near
  // (far to near: the foam's pour and the far foot, the middle one, the brushes, the exit's)
  let brushesDrawn = false;
  const brushes = () => {
    // (they close in to scrub the one between them, and open to let it out)
    const ctt = t % TURN;
    const scrub = sstep(1.0, 1.4, ctt) * (1 - sstep(2.7, 3.0, ctt)) * (26 + Math.sin(t * w(5)) * 5);
    const open = Math.sin(sstep(0.1, 1.0, ctt) * Math.PI) * 30;
    brush(ctx, BRUSH.x[0], t, 1, scrub - open * 0.3);
    brush(ctx, BRUSH.x[1], t, -1, scrub - open);
    topBrush(ctx, t);
    brushesDrawn = true;
  };
  let pourDrawn = false;
  for (const p of ps) {
    if (!pourDrawn && p.z < FOAM_Z) {
      foamPour(ctx, t);
      pourDrawn = true;
    }
    if (!brushesDrawn && p.z < MZ + 0.02) brushes();
    if (p.a <= 0) continue;
    const id = FEET[p.i];
    const wd = FOOT_W / p.z;
    const clean = p.gold ? imgC.get('gold') : (imgC.get(`${id}:clean`) ?? imgC.get(`${id}:small`));
    const foam = imgC.get(`${id}:foam`);
    if (!clean || !foam) continue;
    // its contact, its reflection in the wet
    contact(ctx, p.x, p.y, wd, (p.z < 1.05 ? 0.85 : 0.6) * p.a * (1 - Math.sin(p.hop * Math.PI)));
    const near = p.z < 1.3;
    if (near) drawReflection(ctx, p.foam > 0.5 ? foam : clean, p.x, p.y + 2, wd, (p.gold ? 0.55 : 0.32) * (1 - Math.sin(p.hop * Math.PI) * 0.6), p.gold ? '#ffc040' : undefined);
    // (on the pad from the blast on: its flash counted from the blast, across the turn's end too, where it waits a moment
    // on the pad before it hops; never from the turn's start, which would be a flash ahead of the blast, a white-out)
    if (p.gold) goldShine(ctx, p, Math.abs(p.z - SLOT[2]) < 0.01 ? (ct >= 1.14 ? ct - 1.14 : ct + TURN - 1.14) : 9, t);
    const jig = Math.abs(p.z - SLOT[1]) < 0.05 ? Math.sin(t * w(11)) * 0.03 : 0;
    const hopSq = p.hop > 0 ? 1 - Math.sin(Math.min(1, p.hop * 4) * Math.PI) * 0.12 : 1;
    const o = { a: p.a, tilt: jig + Math.sin(p.hop * Math.PI) * 0.12, sy: hopSq };
    // (Bob's clean one before he's gold is the small painting, drawn up as he comes out: he's foamed by then)
    if (p.foam < 1) drawFoot(ctx, clean, p.x, p.y, wd, o);
    if (p.foam > 0) drawFoot(ctx, foam, p.x, p.y, wd, { ...o, a: p.a * p.foam });
    if (Math.abs(p.z - SLOT[2]) < 0.01) {
      blast(ctx, p, ct - 1.1);
      if (!p.gold && ct > 1.15) cleanShine(ctx, p, ct - 1.15);
    }
    // drying off: drips falling from it, a squeaky sparkle now and then
    if (Math.abs(p.z - LOT.z) < 0.01 && !p.gold) cleanShine(ctx, p, (ct + p.i * 0.7) % 1.5);
  }
  if (!pourDrawn) foamPour(ctx, t);
  if (!brushesDrawn) brushes();
  drips(ctx, t, live);
  ripples(ctx, t, live);
  signLive(ctx, t, goldOn);
}

/** Rings spreading on the wet apron where drips land (each its own beat, whole rings a loop), the neon trembling in
 *  them. */
function ripples(ctx: Ctx, t: number, live: boolean): void {
  const at: [number, number, number][] = [
    [120, 470, 0],
    [410, 520, 0.37],
    [250, 560, 0.71],
    [480, 430, 0.2],
    [60, 540, 0.55],
  ];
  ctx.save();
  ctx.lineWidth = 1;
  for (const [x, y, ph0] of at) {
    const ph = ((t / LOOP) * 3 + ph0) % 1;
    for (const d of [0, 0.25]) {
      // (live, a drop's second ring runs on past the next drop's landing, so it never goes out at the wrap: the still
      // keeps the rings it always had)
      let k = ph - d;
      if (k <= 0 && live) k += 1;
      if (k <= 0) continue;
      const rr = 4 + k * 46;
      // (live, each ring swells in over its first moment as the drop lands, rather than popping in)
      ctx.strokeStyle = rgba('#bff8f4', 0.35 * (1 - k) * (live ? sat(k / 0.06) : 1));
      ctx.beginPath();
      ctx.ellipse(x, y, rr, rr * 0.22, 0, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const STILL_T = 1.75;

export const MIDAS_CARD: CardSceneSpec = {
  id: 'midas',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 293, y: 200, r: 100 },
  // (the list row: the gold foot on its pad, the brushes and the one between them)
  row: { x: 125, y: 86, w: 290, h: 230 },
  budget: 4.75 * 1048576,
  textures: ['stone', 'worn', 'brushed'],
  layers: [
    {
      id: 'back',
      depth: 0.85,
      box: { x: 0, y: 0, w: W, h: MOUTH.y1 + 4 },
      draw(ctx, r) {
        night(ctx, r);
        tunnel(ctx, r);
        front(ctx, r);
      },
    },
    { id: 'apron', depth: 0.6, box: { x: 0, y: MOUTH.y1 - 2, w: W, h: H - MOUTH.y1 + 2 }, draw: (ctx, r) => apron(ctx, r) },
    {
      id: 'moment',
      stillOnly: true,
      depth: 0.4,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw(ctx) {
        feetReady();
        brushTex();
        cascadeTex();
        lumpImg();
        scene(ctx, STILL_T);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c8fff4', 0.03, { warm: '#ffd890', cool: '#2a8aa8', a: 0.16 }),
  shade: cardVignette({ frame: 'full' }, 0.45, NIGHT, 0.5),
};

registerCardScene(MIDAS_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* feetSteps();
      brushTex();
      yield;
      cascadeTex();
      lumpImg();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.4));
      scene(ctx, t, true);
      ctx.restore();
    },
  };
});
