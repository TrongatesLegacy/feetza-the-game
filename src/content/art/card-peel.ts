// Bigger Peel's card (Common: a still; Common batch 1, the gate's BP3, the sign). The card makes the peel bigger (a wider
// smack that hits every foot in range), so the picture is a peel too big for its shop: looking up from the pavement on a
// stormy night, over a pizzeria's little door a giant pizza-peel shop sign swings on its iron bracket, outlined in red
// neon, a gold neon pizza on its blade, rain streaking through the glow. The door and its awning down at the corner are
// for scale: the sign is the joke. No foot.
//
// Lit with the kit's lighting pass (keyLight): the only light is the sign's neon (red round its outline, gold in the
// pizza), on its wet lacquered board, the bracket's underside and chains, the rain. The street is blue-black, the
// building's corner and the far side only rimmed red.
//
// Far to near: the storm sky (crisp bands of cloud, pixel by pixel) and the far side of the street; the building's
// corner at the left with the pizzeria's door; the bracket and its chains; the board (pixel by pixel in its own frame,
// its underside edge showing: we're below it); the neon tubes; the rain and the drips off the sign. All still.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#06060e';
const RED = '#ff2a3a';
const GOLD = '#ffbe3a';

// ——— the sign, in its own frame (x along it, blade to the right; y down) ———

/** The sign's centre on the card, its tilt (swung by the wind), and its board's thickness showing underneath. */
const SIGN: Pt = [296, 140];
const ROT = -0.13;
/** Its scale on the card (sign units to card units). */
const SC = 0.86;
const THICK = 22;
const toCard = (x: number, y: number): Pt => [SIGN[0] + SC * (x * Math.cos(ROT) - y * Math.sin(ROT)), SIGN[1] + SC * (x * Math.sin(ROT) + y * Math.cos(ROT))];
const toSign = (x: number, y: number): Pt => {
  const dx = (x - SIGN[0]) / SC;
  const dy = (y - SIGN[1]) / SC;
  return [dx * Math.cos(ROT) + dy * Math.sin(ROT), -dx * Math.sin(ROT) + dy * Math.cos(ROT)];
};

/** The peel's half-height along it: the round end of the handle with its hanging hole, the handle, the shoulders, the
 *  square blade with its rounded front corners. */
const X0 = -214;
const X1 = 190;
function hw(x: number): number {
  if (x < X0 || x > X1) return 0;
  if (x < X0 + 20) return Math.sqrt(Math.max(0, 20 ** 2 - (X0 + 20 - x) ** 2));
  if (x < -64) return 20;
  if (x < -14) return 20 + 68 * smooth(-64, -14, x) ** 1.4;
  if (x < X1 - 38) return 88;
  return 50 + Math.sqrt(Math.max(0, 38 ** 2 - (x - (X1 - 38)) ** 2));
}
/** The hanging hole in the handle's end. */
const HOLE: Pt = [X0 + 20, 0];
const HOLE_R = 8;
/** The outline as a polygon (sign frame). */
function outline(inset: number): Pt[] {
  const top: Pt[] = [];
  const bot: Pt[] = [];
  for (let x = X0 + inset; x <= X1 - inset; x += 2) {
    const h = Math.max(0, hw(x) - inset);
    if (h <= 0 && x > X0 + inset + 1) continue;
    top.push([x, -h]);
    bot.push([x, h]);
  }
  const hf = hw(X1 - inset) - inset;
  top.push([X1 - inset, -Math.max(0, hf)]);
  bot.push([X1 - inset, Math.max(0, hf)]);
  return [...top, ...bot.reverse()];
}
const PEEL = outline(0);
function polyDist(poly: Pt[], x: number, y: number): number {
  let best = 1e9;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j];
    const [bx, by] = poly[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
    best = Math.min(best, Math.hypot(x - ax - ex * t, y - ay - ey * t));
  }
  return inside ? best : -best;
}
/** Signed distance to the outline (+ inside, sign units), on a grid worked out once a paint (the card's cache). */
const GX0 = X0 - 30;
const GY0 = -120;
const GW = X1 - X0 + 60;
const GH = 240;
const GRID = cardCache('peel').slot<Float32Array>();
function edgeAt(x: number, y: number): number {
  if (!GRID.v) {
    const g = new Float32Array((GW + 1) * (GH + 1));
    for (let j = 0; j <= GH; j++) for (let i = 0; i <= GW; i++) g[j * (GW + 1) + i] = polyDist(PEEL, GX0 + i, GY0 + j);
    GRID.v = g;
  }
  const fx0 = Math.min(GW - 1e-3, Math.max(0, x - GX0));
  const fy0 = Math.min(GH - 1e-3, Math.max(0, y - GY0));
  const i = Math.floor(fx0);
  const j = Math.floor(fy0);
  const fx = fx0 - i;
  const fy = fy0 - j;
  const g = GRID.v;
  const k = j * (GW + 1) + i;
  return (g[k] * (1 - fx) + g[k + 1] * fx) * (1 - fy) + (g[k + GW + 1] * (1 - fx) + g[k + GW + 2] * fx) * fy;
}

/** The neon: the red tube runs round the outline this far in; the gold pizza on the blade. */
const TUBE_IN = 9;
const PIZZA: Pt = [92, 0];
const PIZZA_R = 54;
const SLICES = 6;
const PEPS: Pt[] = [
  [PIZZA[0] - 22, -20],
  [PIZZA[0] + 24, -16],
  [PIZZA[0] + 4, 26],
  [PIZZA[0] - 28, 18],
  [PIZZA[0] + 30, 20],
  [PIZZA[0] + 2, -32],
];
const PEP_R = 6.5;

/** The one light: the sign's neon. */
const L = keyLight({ x: SIGN[0] + 10, y: SIGN[1], col: '#ff3a48', reach: 240, dark: '#050818', fill: '#24204a', hot: '#ffe0e4', rimCol: '#ff8a90' });

/** The neon's light on the board at a sign point: red from the outline tube, gold from the pizza. */
function neonOn(x: number, y: number, e: number): [number, number] {
  const dt = Math.abs(e - TUBE_IN);
  const red = Math.exp(-dt / 3.5) * 0.9 + Math.exp(-dt / 16) * 0.16;
  const dp = Math.hypot(x - PIZZA[0], y - PIZZA[1]);
  const ring = Math.abs(dp - PIZZA_R);
  let gold = Math.exp(-ring / 3.5) * 0.8 + Math.exp(-ring / 18) * 0.18;
  // the slice cuts and the pepperoni inside the ring
  if (dp < PIZZA_R) {
    const a = Math.atan2(y - PIZZA[1], x - PIZZA[0]);
    const sa = (((a / TAU) * SLICES) % 1 + 1) % 1;
    const dl = Math.min(sa, 1 - sa) * (TAU / SLICES) * dp;
    gold += Math.exp(-dl / 4) * 0.5 * smooth(6, 14, dp);
  }
  return [red, gold];
}

/** Lacquered boards: three planks along the sign, painted a deep oxblood, wet, the neon on them and mirrored in them. */
function boardPx(x: number, y: number, o: Float32Array): void {
  const [sx, sy] = toSign(x, y);
  const e = edgeAt(sx, sy);
  // the underside's edge: what shows below the outline (we're under it), the board's thickness
  const eu = edgeAt(sx, sy - THICK);
  const hole = Math.hypot(sx - HOLE[0], sy - HOLE[1]) - HOLE_R;
  if (e < -1 && eu < -1) return;
  let c: RGB;
  let a = 1;
  if (e >= -1 && hole > 0.6) {
    // the face: three planks along it, each its own oxblood, a long grain figure, seams with a lit lip
    const plank = Math.floor((sy + 88) / 59);
    const py = (sy + 88) / 59 - plank;
    let alb = lerp3(hex('#3a0c10'), hex('#561a18'), hash(plank, 3));
    const fig = fbm(sx * 0.012 + plank * 7, sy * 0.16 + plank * 3, 4);
    alb = mul3(alb, 0.7 + 0.6 * fig);
    // dark grain lines, stretched along the plank, bending round a knot or two
    const gl0 = Math.sin((sy + 30 * fbm(sx * 0.01 + plank, plank * 2, 3)) * 0.5 + plank * 5);
    alb = mul3(alb, 1 - 0.3 * smooth(0.88, 0.98, gl0) * smooth(0.35, 0.6, vnoise(sx * 0.04, sy * 0.2 + plank)));
    const [red, gold] = neonOn(sx, sy, e);
    c = mul3(alb, 0.9 + 0.25 * Math.exp(-(((py - 0.45) / 0.28) ** 2)));
    // the seams: a dark gap, its lower lip lit by the tube
    if (py < 0.035 || py > 0.965) c = mul3(c, 0.2);
    else if (py < 0.06) c = add3(c, hex('#ff6a70'), 0.4 * (red + gold));
    c = add3(c, hex('#ff3040'), 0.85 * red);
    c = add3(c, hex('#ffb040'), 0.8 * gold);
    // the lacquer's gloss: the night sky caught in a crisp diagonal band across the blade and the handle
    const gl = sx * 0.35 + sy;
    c = add3(c, hex('#8a86c8'), 0.28 * smooth(-62, -58, gl) * (1 - smooth(-46, -42, gl)));
    // the gold pizza's light mirrored in the wet wood below it
    c = add3(c, hex('#ffa040'), 0.35 * Math.exp(-(((sx - PIZZA[0]) / 30) ** 2)) * smooth(PIZZA_R - 4, PIZZA_R + 6, sy) * (1 - smooth(70, 88, sy)));
    // rain running down it: thin wet streaks (down the card), each with a bright neon highlight and a bead at its foot
    const [cx, cy] = toCard(sx, sy);
    const col = Math.floor(cx / 5);
    const rl = hash(col, 81);
    if (rl > 0.72) {
      const x0 = col * 5 + 2.5 + (hash(col, 82) - 0.5) * 2;
      const y0 = 40 + hash(col, 83) * 200;
      const len = 12 + 26 * hash(col, 84);
      const dx = Math.abs(cx - x0);
      if (dx < 0.9 && cy > y0 && cy < y0 + len) c = add3(c, hex('#ffc8cc'), 0.25 + 0.9 * (red + gold));
      if (Math.hypot(cx - x0, cy - y0 - len) < 1.5) c = add3(c, hex('#fff0f0'), 0.4 + 1.2 * (red + gold));
    }
    // a painted border just inside the outline (cream, dulled), and the outline in ink
    const bord = Math.exp(-(((e - 3) / 1.4) ** 2));
    c = lerp3(c, add3(hex('#8a6a50'), hex('#ff6a70'), 0.5 * red), 0.7 * bord);
    c = lerp3(c, hex(INK), 0.95 * (1 - smooth(0.2, 1.4, e)));
    a = smooth(-1, 0.4, e);
  } else if (e >= -1 && hole <= 0.6) {
    // the hanging hole: the night through it, its rim inked
    if (hole > -1.4) c = hex(INK);
    else return;
  } else {
    // the edge: the board's thickness under it (we're below), a darker lacquered face: the planks' ends, a rim of the
    // tube's red along its top where it turns from the face, dark towards its lower lip
    const k = sat(-e / THICK);
    c = mul3(hex('#2a0a0e'), 0.9 + 0.25 * vnoise(sx * 0.4, sy * 0.2));
    c = add3(c, hex('#ff3040'), 0.55 * (1 - smooth(0, 0.35, k)));
    c = mul3(c, 1 - 0.45 * k);
    // the plank ends: short dark lines across it
    if (Math.abs(((sx + 3) / 22) % 1) < 0.04) c = mul3(c, 0.5);
    // the pavement's wet glow caught on it
    c = add3(c, hex('#8a3a6a'), 0.2 * smooth(0.6, 1, k));
    c = lerp3(c, hex(INK), 0.9 * (1 - smooth(0.2, 1.4, eu)));
    a = smooth(-1, 0.4, eu);
  }
  put(o, c, a);
}
const BOARD_BOX = { x: 90, y: 40, w: 470, h: 230 };

/** A neon tube along a path (sign frame): the glow round it (soft, added), the tube (a saturated stroke) and its
 *  white-hot core. */
function tube(ctx: Ctx, path: (c: Ctx) => void, col: string, core: string, w = 4.2): void {
  const k = pxPerUnit(ctx);
  ctx.save();
  ctx.translate(...SIGN);
  ctx.rotate(ROT);
  ctx.scale(SC, SC);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the tube's shadow on the board (a dark line under it)
  ctx.strokeStyle = rgba('#100006', 0.55);
  ctx.lineWidth = w + 2;
  ctx.save();
  ctx.translate(1.6, 2.2);
  path(ctx);
  ctx.stroke();
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  for (const [lw, a, blur] of [
    [w * 5, 0.08, 14],
    [w * 2.4, 0.28, 6],
  ] as const) {
    ctx.shadowColor = rgba(col, a * 2);
    ctx.shadowBlur = blur * k;
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = lw;
    path(ctx);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  path(ctx);
  ctx.stroke();
  ctx.strokeStyle = core;
  ctx.lineWidth = w * 0.42;
  path(ctx);
  ctx.stroke();
  ctx.restore();
}

const TUBE_PATH = outline(TUBE_IN);
function neon(ctx: Ctx): void {
  // the whole sign inked round its face
  ctx.save();
  ctx.translate(...SIGN);
  ctx.rotate(ROT);
  ctx.scale(SC, SC);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  PEEL.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  // the red outline (the handle's two runs meet round its end, skirting the hole)
  tube(ctx, (c) => {
    c.beginPath();
    TUBE_PATH.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }, RED, '#ffd8dc');
  // the gold pizza: its crust ring, the cuts, the pepperoni (red)
  tube(ctx, (c) => {
    c.beginPath();
    c.arc(PIZZA[0], PIZZA[1], PIZZA_R, 0, TAU);
    for (let i = 0; i < SLICES; i++) {
      const a = (i / SLICES) * TAU + 0.26;
      c.moveTo(PIZZA[0] + Math.cos(a) * 8, PIZZA[1] + Math.sin(a) * 8);
      c.lineTo(PIZZA[0] + Math.cos(a) * (PIZZA_R - 6), PIZZA[1] + Math.sin(a) * (PIZZA_R - 6));
    }
  }, GOLD, '#fff6d8', 4);
  tube(ctx, (c) => {
    c.beginPath();
    for (const [x, y] of PEPS) {
      c.moveTo(x + PEP_R, y);
      c.arc(x, y, PEP_R, 0, TAU);
    }
  }, RED, '#ffd8dc', 3.2);
  // the tube clips (little standoffs) round the outline
  ctx.save();
  ctx.translate(...SIGN);
  ctx.rotate(ROT);
  ctx.scale(SC, SC);
  ctx.fillStyle = '#20141a';
  for (let i = 0; i < TUBE_PATH.length; i += 18) {
    const [x, y] = TUBE_PATH[i];
    ctx.fillRect(x - 1.5, y - 3, 3, 6);
  }
  ctx.restore();
}

// ——— the bracket and the chains ———

/** The bracket: a bar out from the wall over the street, a brace under it, scrollwork between; seen from below. */
const BAR_Y = 34;
const WALL_X = 90;
const BAR_END = 500;
/** Where the chains hang from the bar and meet the board's top edge (sign frame). */
const HANGS: [number, number][] = [
  [-120, 0],
  [150, 0],
];
function bracket(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const iron = (path: (c: Ctx) => void, w: number) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + 2.4;
    path(ctx);
    ctx.stroke();
    ctx.strokeStyle = '#1a1626';
    ctx.lineWidth = w;
    path(ctx);
    ctx.stroke();
  };
  const rim = (path: (c: Ctx) => void, w: number, a: number) => {
    ctx.save();
    ctx.translate(0, w * 0.3);
    ctx.strokeStyle = rgba('#ff5a64', a);
    ctx.lineWidth = Math.max(1, w * 0.3);
    path(ctx);
    ctx.stroke();
    ctx.restore();
  };
  const bar = (c: Ctx) => {
    c.beginPath();
    c.moveTo(WALL_X, BAR_Y);
    c.lineTo(BAR_END, BAR_Y - 4);
  };
  const brace = (c: Ctx) => {
    c.beginPath();
    c.moveTo(WALL_X, BAR_Y + 64);
    c.quadraticCurveTo(WALL_X + 70, BAR_Y + 20, WALL_X + 190, BAR_Y - 1);
  };
  const scrolls = (c: Ctx) => {
    c.beginPath();
    for (const [cx, cy, r, dir] of [
      [WALL_X + 38, BAR_Y + 22, 16, 1],
      [WALL_X + 90, BAR_Y + 12, 11, -1],
      [WALL_X + 132, BAR_Y + 7, 7, 1],
    ] as const) {
      for (let t = 0; t <= 1.001; t += 0.04) {
        const a = dir * t * TAU * 1.4 - Math.PI / 2;
        const rr = r * (1 - t * 0.75);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (t === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
    }
  };
  iron(scrolls, 3.4);
  rim(scrolls, 3.4, 0.6);
  iron(brace, 8);
  rim(brace, 8, 0.8);
  iron(bar, 12);
  rim(bar, 12, 0.95);
  // the bar's finial: a curl at its end
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(BAR_END + 4, BAR_Y - 11, 7, Math.PI * 0.5, Math.PI * 2.1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff5a64', 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(BAR_END + 4, BAR_Y - 11, 8, Math.PI * 0.4, Math.PI * 1.0);
  ctx.stroke();
  // the wall plate it's bolted to
  ctx.fillStyle = '#16121e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(WALL_X - 6, BAR_Y - 12, 12, 84);
  ctx.strokeRect(WALL_X - 6, BAR_Y - 12, 12, 84);
  ctx.fillStyle = rgba('#ff6a74', 0.8);
  for (const y of [BAR_Y - 6, BAR_Y + 30, BAR_Y + 64]) ctx.fillRect(WALL_X - 2, y, 3, 3);
  // the chains: links from rings on the bar to eyes on the board's top edge
  for (const [hx] of HANGS) {
    const [ex, ey] = toCard(hx, -hw(hx) - 2);
    const top: Pt = [ex - 8, BAR_Y - 2 + ((ex - 8 - WALL_X) / (BAR_END - WALL_X)) * -4];
    const n = Math.max(3, Math.round(Math.hypot(ex - top[0], ey - top[1]) / 10));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = top[0] + (ex - top[0]) * t;
      const y = top[1] + (ey - top[1]) * t;
      const flat = i % 2 === 1;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.ellipse(x, y, flat ? 1.8 : 4, 6, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ff6a74', 0.55 + 0.4 * t);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, y, flat ? 1.8 : 4, 6, 0, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }
    // the eye bolt
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey + 1, 4, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the street: the storm, the far side, the corner with the door ———

/** The storm sky: blue-black, bands of cloud with hard lower edges caught faintly red by the sign; the far side of the
 *  street (roofs and a few windows) low in it. */
function skyPx(x: number, y: number, o: Float32Array): void {
  const t = y / H;
  let c = lerp3(hex('#0a1030'), hex('#141a3e'), t);
  // bands of cloud: crisp lower edges, a lighter rim along them
  for (const [y0, sc, sh] of [
    [52, 0.006, 0],
    [110, 0.008, 7],
    [170, 0.01, 13],
  ] as const) {
    const edge = y0 + 26 * (fbm(x * sc + sh, sh, 3) - 0.5) + 10 * Math.sin(x * 0.02 + sh);
    const inC = smooth(edge + 1.5, edge - 1.5, y) * smooth(edge - 60, edge - 20, y);
    c = lerp3(c, lerp3(hex('#1a2046'), hex('#2a2a56'), fbm(x * 0.02, y * 0.05 + sh, 3)), 0.8 * inC);
    c = add3(c, hex('#6a5a9a'), 0.35 * Math.exp(-(((y - edge + 1) / 1.4) ** 2)));
  }
  // far off, the town's towers in the rain: hazy violet, low contrast, a few pinprick lights
  const ti = Math.floor((x + 7) / 34);
  const troof = 150 + 40 * hash(ti, 9) + (hash(ti, 10) > 0.7 ? -26 : 0);
  if (y > troof) {
    c = lerp3(hex('#2a2858'), hex('#1c1c44'), sat((y - troof) / 90));
    if (hash(Math.floor(x / 4), Math.floor(y / 6)) > 0.93) c = lerp3(c, hex('#a08ac8'), 0.6);
    if (Math.abs(y - troof) < 0.9) c = add3(c, hex('#5a5a9a'), 0.5);
  }
  // nearer, the far side of the street: a row of narrow houses well below the sign (roofs at their own heights, a
  // chimney or two), dark and crisp, rimmed along their roofs, their windows in rows (a few lit, the rest the sky's blue)
  const bi = Math.floor((x + 13) / 52);
  const bx = (x + 13) / 52 - bi;
  const roof = 222 + 16 * hash(bi, 2) + (bx > 0.7 && bx < 0.8 && hash(bi, 4) > 0.5 ? -12 : 0);
  if (y > roof) {
    c = lerp3(hex('#0e0e26'), hex('#08081a'), sat((y - roof) / 50));
    if (bx < 0.025) c = mul3(c, 0.45);
    const wy = (y - roof - 10) / 20;
    const wf = wy - Math.floor(wy);
    const col = Math.floor(bx * 3);
    const cf = bx * 3 - col;
    if (wy > 0 && wf < 0.5 && cf > 0.3 && cf < 0.7) {
      const on = hash(bi * 3 + col, Math.floor(wy)) > 0.75;
      c = on ? lerp3(hex('#c8803a'), hex('#ffc070'), 1 - wf * 2) : lerp3(hex('#2a3264'), hex('#141a3a'), wf * 2);
      if (wf < 0.05 || cf < 0.34 || cf > 0.66) c = mul3(c, 0.4);
    }
    if (Math.abs(y - roof) < 1.1) c = add3(c, hex('#8a6aaa'), 0.8);
  }
  put(o, c);
}

/** The building's face at the left (brick, seen from below so it leans in towards the top), its drainpipe and, down at
 *  the pavement, the pizzeria's shopfront: a lit window, the door and its little striped awning, all tiny under the
 *  sign. */
const faceEdge = (y: number): number => 152 - 0.24 * (H - y);
function corner(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(faceEdge(0), 0);
  ctx.lineTo(faceEdge(H), H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = '#0e0a18';
  ctx.fill();
  ctx.clip();
  // brick courses, converging a little towards the top
  for (let y = 0; y < H; y += 8) {
    const row = y / 8;
    const k = 0.75 + 0.25 * (y / H);
    for (let x = (row % 2) * -9 * k; x < 160; x += 18 * k) {
      ctx.fillStyle = hash(Math.round(x), row) > 0.5 ? '#1e1424' : '#170f1e';
      ctx.fillRect(x + 1, y + 1, 16 * k, 6);
      ctx.fillStyle = rgba('#ff5a64', 0.12 * (x / 160));
      ctx.fillRect(x + 1, y + 6, 16 * k, 1);
    }
  }
  // the neon's light on its edge towards the sign
  const g = ctx.createLinearGradient(faceEdge(150) - 70, 0, faceEdge(150), 0);
  g.addColorStop(0, rgba('#ff3040', 0));
  g.addColorStop(1, rgba('#ff3040', 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 160, H);
  // an upstairs window, dark, its sill and frame caught red
  ctx.fillStyle = '#0a0a18';
  ctx.fillRect(26, 92, 36, 50);
  ctx.strokeStyle = rgba('#ff5a64', 0.55);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(26, 92, 36, 50);
  ctx.fillStyle = rgba('#ff5a64', 0.7);
  ctx.fillRect(23, 142, 42, 3);
  // the shopfront: a fascia board, the shop window (warm, a counter and an oven's glow inside), the door
  ctx.fillStyle = '#2a0c12';
  ctx.fillRect(0, 214, 160, 14);
  ctx.fillStyle = rgba('#ffcf70', 0.85);
  for (let i = 0; i < 6; i++) ctx.fillRect(8 + i * 11, 219, 6, 4);
  const win = ctx.createLinearGradient(0, 236, 0, 286);
  win.addColorStop(0, '#ffcf80');
  win.addColorStop(1, '#c86a2a');
  ctx.fillStyle = win;
  ctx.fillRect(14, 238, 66, 44);
  ctx.fillStyle = rgba('#6a2a14', 0.8);
  ctx.fillRect(14, 266, 66, 16);
  ctx.fillStyle = rgba('#ff7a20', 0.9);
  ctx.beginPath();
  ctx.arc(58, 266, 10, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 238, 66, 44);
  ctx.beginPath();
  ctx.moveTo(47, 238);
  ctx.lineTo(47, 282);
  ctx.stroke();
  // the door
  ctx.fillStyle = '#ffb860';
  ctx.fillRect(98, 238, 34, 62);
  ctx.fillStyle = rgba('#7a3a18', 0.85);
  ctx.fillRect(101, 242, 13, 58);
  ctx.fillRect(117, 242, 12, 58);
  ctx.fillStyle = rgba('#fff0c0', 0.9);
  ctx.fillRect(103, 246, 9, 22);
  ctx.fillRect(119, 246, 8, 22);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(98, 238, 34, 62);
  ctx.restore();
  ctx.save();
  glowAt(ctx, 80, 270, 70, '#ffa040', 0.22);
  // the awnings: red and cream stripes over the window and the door, scalloped
  const awning = (x0: number, x1: number, y: number, d: number) => {
    const n = Math.round((x1 - x0) / 8);
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? '#e8d8b8' : '#c8202a';
      ctx.beginPath();
      ctx.moveTo(x0 + i * w, y);
      ctx.lineTo(x0 + (i + 1) * w, y);
      ctx.lineTo(x0 + (i + 1) * w + 1, y + d);
      ctx.quadraticCurveTo(x0 + (i + 0.5) * w + 0.5, y + d + 4, x0 + i * w + 1, y + d);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.lineTo(x1 + 1, y + d);
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + 1, y + d);
    ctx.stroke();
    ctx.fillStyle = rgba('#ff5a64', 0.5);
    ctx.fillRect(x0, y, x1 - x0, 1.4);
  };
  awning(10, 84, 228, 9);
  awning(94, 136, 228, 9);
  ctx.restore();
  // the drainpipe down the face's edge
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(faceEdge(0) - 6, 0);
  ctx.lineTo(faceEdge(212) - 6, 212);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff5a64', 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(faceEdge(0) - 4, 0);
  ctx.lineTo(faceEdge(212) - 4, 212);
  ctx.stroke();
  // the face's edge, rimmed by the sign
  ctx.strokeStyle = rgba('#ff7a84', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(faceEdge(0), 0);
  ctx.lineTo(faceEdge(H), H);
  ctx.stroke();
  ctx.restore();
}

/** The wet pavement along the bottom: black asphalt, crisp-edged puddles with the sign mirrored in them (its red and
 *  gold smeared down in streaks), a kerb's lit lip. */
const PAVE_Y = 278;
function pavePx(x: number, y: number, o: Float32Array): void {
  if (x < faceEdge(y) || y < PAVE_Y) return;
  const d = (y - PAVE_Y) / (H - PAVE_Y);
  let c = mul3(hex('#0a0a16'), 0.85 + 0.35 * vnoise(x * 0.6, y * 2));
  // the kerb's lit lip
  if (d < 0.1) c = add3(c, hex('#7a5a9a'), 0.7 * (1 - d / 0.1));
  // puddles: crisp edges, the sign's light mirrored, smeared down in streaks
  const pn = fbm(x * 0.025, y * 0.15, 3);
  const pud = smooth(0.5, 0.53, pn);
  const [sx] = toSign(x, 140);
  const under = sx > X0 && sx < X1 ? 1 : Math.exp(-((Math.min(Math.abs(sx - X0), Math.abs(sx - X1)) / 30) ** 2));
  const streak = 0.6 + 0.4 * vnoise(x * 0.7, y * 0.15);
  const gold = Math.exp(-(((sx - PIZZA[0]) / 40) ** 2));
  let m = lerp3(hex('#ff2a3a'), hex('#ffb040'), gold * 0.8);
  m = mul3(m, (0.3 + 0.6 * under) * streak);
  c = lerp3(c, add3(hex('#10102a'), m), pud);
  // the puddle's rim catches the light
  c = add3(c, hex('#ff8a90'), 0.4 * under * Math.exp(-(((pn - 0.5) / 0.008) ** 2)));
  put(o, c);
}

// ——— the rain ———

/** Rain driven from the left: streaks lit red and gold near the sign, faint blue away from it; drips off the board's
 *  lower edge and splashes on its top. */
const RAIN = Array.from({ length: 340 }, (_, i) => ({ x: hash(i, 61) * (W + 80) - 40, y: hash(i, 62) * (H + 20) - 10, l: 8 + 12 * hash(i, 63), w: 0.6 + 0.7 * hash(i, 64) }));
const WIND = 0.32;
function rain(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const d of RAIN) {
    const [sx, sy] = toSign(d.x, d.y);
    const e = edgeAt(sx, sy);
    const near = Math.exp(-Math.max(0, -e) / 40);
    const [red, gold] = e > -60 ? neonOn(sx, sy, e) : [0, 0];
    const col = gold > red ? '#ffd890' : near > 0.25 ? '#ff9aa4' : '#8a9ad8';
    ctx.strokeStyle = rgba(col, 0.1 + 0.8 * near * near);
    ctx.lineWidth = d.w;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.l * WIND, d.y - d.l);
    ctx.stroke();
  }
  // drips off the lower edge of the board, lit red
  for (let i = 0; i < 9; i++) {
    const x = -150 + i * 38 + 10 * hash(i, 71);
    const [cx, cy] = toCard(x, hw(x) + THICK + 2 + 14 * hash(i, 72));
    ctx.fillStyle = rgba('#ffb0b8', 0.9);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 1.4, 2.4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, skyPx);
  pixels(ctx, { x: 0, y: PAVE_Y, w: W, h: H - PAVE_Y }, pavePx);
  L.surround(ctx, 0.5);
  corner(ctx);
}

export const PEEL_CARD: CardSceneSpec = {
  id: 'peel',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 150, r: 122 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    {
      id: 'glow',
      draw(ctx) {
        // the sign's light in the wet air round it
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, SIGN[0], SIGN[1], 300, '#ff2a40', 0.1, 0.6);
        glowAt(ctx, SIGN[0] + 90, SIGN[1], 120, '#ffa030', 0.08);
        ctx.restore();
      },
    },
    { id: 'bracket', draw: (ctx) => bracket(ctx) },
    { id: 'board', box: BOARD_BOX, draw: (ctx) => pixels(ctx, BOARD_BOX, boardPx, 2) },
    { id: 'neon', draw: (ctx) => neon(ctx) },
    { id: 'rain', draw: (ctx) => rain(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.16, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.55, 0.36),
};

registerCardScene(PEEL_CARD);
