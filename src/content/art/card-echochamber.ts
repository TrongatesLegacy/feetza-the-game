// Echo Chamber's card (Epic: a window, always moving): the long exposure (the Epic gate, EC3). A skate park at night,
// down in a concrete bowl: its far wall curving up to the steel coping, a graffitied wall and a chain-link fence
// beyond, two sodium lamps on their poles pouring orange light, the city's glow under a violet sky; the bowl's floor
// wet, the lamps lying long in it. Skateboard Skye rides laps of the bowl on a board with teal lights under it, the
// lights drawing long-exposure trails round the curve, teal to violet; at the top of the far wall it airs over the
// lip, and the peel swings in and smacks it in a hard white-gold flash; half a beat later the echo: a ghost of the peel
// and of the foot, translucent teal-violet, a foot's width along, smacks again in a second, colder flash.
//
// Far to near: the night (sky, city, fence, wall, lamps, the bowl, its wet floor, the faint loop of an earlier
// exposure): painted once. Live: the board's trails and their reflections, the foot on its board, the peel, the
// flashes, the echo, the lamps' flicker.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('echochamber');

const W = 560;
const H = 300;
const LOOP = 5;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const INK = '#0e0a18';

/** The bowl: its coping (the top of an ellipse round its middle), the floor's flat. */
const BOWL = { x: 280, y: 252, rx: 400, ry: 100 };
const FLOOR = 246;
/** The lap the board rides (an ellipse round the bowl, the air over the lip at its top), and its feet's widths far
 *  and near. */
const LAP = { x: 284, y: 232, rx: 132, ry: 46 };
const AIR = 54;
const FAR_W = 66;
const NEAR_W = 80;
/** The beats: the peel's smack at HIT (at the top of the air); its echo ECHO later, a foot's width along. */
const HIT = 2;
const ECHO = 0.5;
const STILL_T = HIT + 0.04;
/** The wheel sparks' rate: whole cycles a loop. */
const SPARK_RATE = Math.max(1, Math.round(3.2 * LOOP)) / LOOP;

/** The board's angle round the lap at t (0 at the top, its apex), and where it is. */
const lapAngle = (t: number) => -Math.PI / 2 + ((t - HIT) / LOOP) * TAU;
function lapAt(t: number): { x: number; y: number; w: number; tilt: number; near: number } {
  const a = lapAngle(t);
  const near = (Math.sin(a) + 1) / 2;
  const top = Math.max(0, -Math.sin(a)) ** 6;
  const x = LAP.x + Math.cos(a) * LAP.rx;
  const y = LAP.y + Math.sin(a) * LAP.ry - top * AIR;
  // the board leans with the wall it rides: out on the sides, level at the top and bottom
  const tilt = Math.cos(a) * 0.22 * (1 - top);
  return { x, y, w: FAR_W + (NEAR_W - FAR_W) * near, tilt, near };
}
const APEX = lapAt(HIT);

// ——— the night ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, 100);
  g.addColorStop(0, '#0c0a24');
  g.addColorStop(0.6, '#2a1a4a');
  g.addColorStop(1, '#6a3a5a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 102);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.3 + r() * 0.5);
    ctx.fillRect(r() * W, r() * 50, 1, 1);
  }
  // the city beyond: towers against the glow, a few lit windows
  for (let i = 0; i < 22; i++) {
    const x = r() * W;
    const bw = 14 + r() * 26;
    const bh = 14 + r() * 34;
    ctx.fillStyle = '#1a1230';
    ctx.fillRect(x, 92 - bh, bw, bh + 10);
    for (let q = 0; q < 6; q++) {
      if (r() < 0.5) continue;
      ctx.fillStyle = rgba(r() < 0.6 ? '#ffc870' : '#a8e0ff', 0.8);
      ctx.fillRect(x + 2 + r() * (bw - 5), 92 - bh + 3 + r() * (bh - 6), 2, 2);
    }
  }
}

/** The wall beyond the bowl: rough block, sprayed with tags in pink, teal, yellow and white; the fence over it. */
function wall(ctx: Ctx, r: R): void {
  const top = 84;
  const bot = 164;
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#4a3a4a');
  g.addColorStop(1, '#2a2030');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, bot - top);
  ctx.strokeStyle = rgba('#140e1a', 0.5);
  ctx.lineWidth = 0.8;
  for (let y = top + 10; y < bot; y += 10) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // the pieces: a big ECHO in pink to violet, and its echo, smaller, in teal along from it; throw-ups and drips
  const piece = (txt: string, x: number, y: number, size: number, c0: string, c1: string, rot: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#120a1a';
    ctx.lineWidth = size * 0.22;
    ctx.strokeText(txt, 0, 0);
    const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillText(txt, 0, 0);
    ctx.strokeStyle = rgba('#ffffff', 0.55);
    ctx.lineWidth = size * 0.05;
    ctx.strokeText(txt, -size * 0.03, -size * 0.04);
    ctx.restore();
    // drips off it
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = rgba(c1, 0.8);
      ctx.fillRect(x - size + q * size * 0.6 + r() * 8, y + size * 0.4, 1.6, 5 + r() * size * 0.35);
    }
  };
  piece('ECHO', 98, 126, 26, '#ff7ac8', '#8a3aff', -0.05);
  piece('ECHO', 448, 120, 20, '#8af8f0', '#2aa8c8', -0.04);
  piece('echo', 520, 104, 12, '#c8b0ff', '#6a4ab8', -0.03);
  // the wall's grime over it all
  const gg = ctx.createLinearGradient(0, top, 0, bot);
  gg.addColorStop(0, rgba('#0c0814', 0.35));
  gg.addColorStop(0.5, rgba('#0c0814', 0));
  gg.addColorStop(1, rgba('#0c0814', 0.3));
  ctx.fillStyle = gg;
  ctx.fillRect(0, top, W, bot - top);
  // the fence: posts and a chain-link mesh against the sky
  ctx.strokeStyle = rgba('#8a8a9a', 0.45);
  ctx.lineWidth = 0.6;
  for (let x = -40; x < W + 40; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x + 44, top);
    ctx.moveTo(x + 44, 40);
    ctx.lineTo(x, top);
    ctx.stroke();
  }
  ctx.fillStyle = '#5a5a6a';
  for (let x = 30; x < W; x += 110) ctx.fillRect(x, 36, 3, top - 36);
  ctx.fillRect(0, 38, W, 2);
}

/** The sodium lamps: poles, their heads, the orange halo and the cone of light they pour down. */
const LAMPS = [
  { x: 34, y: 22 },
  { x: 486, y: 18 },
];
function lamps(ctx: Ctx): void {
  for (const L of LAMPS) {
    ctx.fillStyle = '#2a2a34';
    ctx.fillRect(L.x - 2.5, L.y, 5, 130);
    solid(ctx, (p) => p.roundRect(L.x - 16, L.y - 6, 32, 9, 3), { x: L.x - 16, y: L.y - 6, w: 32, h: 9 }, 'iron', '#3a3a44', { line: 1, ink: INK });
    // the cone
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createLinearGradient(0, L.y, 0, FLOOR);
    cg.addColorStop(0, rgba('#ff9a30', 0.28));
    cg.addColorStop(1, rgba('#ff9a30', 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(L.x - 12, L.y + 3);
    ctx.lineTo(L.x + 12, L.y + 3);
    ctx.lineTo(L.x + 110, FLOOR + 20);
    ctx.lineTo(L.x - 110, FLOOR + 20);
    ctx.closePath();
    ctx.fill();
    glowFast(ctx, L.x, L.y + 2, 70, '#ff9a30', 0.55);
    glowFast(ctx, L.x, L.y + 2, 16, '#fff0c0', 1);
    ctx.restore();
  }
}

/** The bowl: the coping across the top of its far wall, the wall curving down to the floor, lit orange from the lamps
 *  and cold under the sky; the wet floor with the lamps lying long in it; cracks, a drain, a wax mark on the coping. */
function bowl(ctx: Ctx, r: R): void {
  const { x, y, rx, ry } = BOWL;
  const cope = y - ry;
  // the far wall: from the coping down to the floor, its curve shaded light at the lip, dark in the transition
  const g = ctx.createLinearGradient(0, cope, 0, FLOOR + 20);
  g.addColorStop(0, '#7a7484');
  g.addColorStop(0.45, '#4a4458');
  g.addColorStop(1, '#2a2638');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, Math.PI, TAU);
  ctx.lineTo(W + 40, H);
  ctx.lineTo(-40, H);
  ctx.closePath();
  ctx.fill();
  // the lamps' orange on the wall below them
  for (const L of LAMPS) {
    const lg = ctx.createRadialGradient(L.x, cope + 30, 4, L.x, cope + 30, 160);
    lg.addColorStop(0, rgba('#ff9a40', 0.35));
    lg.addColorStop(1, rgba('#ff9a40', 0));
    ctx.fillStyle = lg;
    ctx.fillRect(L.x - 160, cope, 320, H - cope);
  }
  // the concrete: speckle and pour seams following the curve
  for (let i = 0; i < 1200; i++) {
    const px = r() * W;
    const py = cope + 4 + r() * (H - cope);
    ctx.fillStyle = rgba(r() < 0.5 ? '#a8a0b8' : '#14101e', 0.18);
    ctx.fillRect(px, py, 1.2, 1.2);
  }
  ctx.strokeStyle = rgba('#14101e', 0.4);
  ctx.lineWidth = 1;
  for (const k of [0.82, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(x, y + (1 - k) * 60, rx * k, ry * k, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  // the coping: a steel pipe along the lip, a highlight along it, the wax gleaming
  ctx.strokeStyle = '#2a2a34';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8e0ff', 0.75);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y - 1.6, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  // the floor: wet, darker, the lamps lying long in it
  const fg = ctx.createLinearGradient(0, FLOOR, 0, H);
  fg.addColorStop(0, rgba('#1a1628', 0.45));
  fg.addColorStop(1, rgba('#0e0a18', 0.5));
  ctx.fillStyle = fg;
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const L of LAMPS) {
    for (let q = 0; q < 26; q++) {
      const yy = FLOOR + 3 + q * 2;
      const ww = 8 + q * 0.9 + Math.sin(q * 2.3) * 3;
      ctx.fillStyle = rgba('#ff9a30', 0.16 * (1 - q / 27));
      ctx.fillRect(L.x - ww / 2 + Math.sin(q * 0.9) * 2.5, yy, ww, 1.6);
    }
  }
  ctx.restore();
  // puddles: smooth patches mirroring the violet sky
  for (const [px, py, prx] of [
    [180, 268, 60],
    [400, 282, 80],
    [300, 250, 40],
  ]) {
    const pg = ctx.createRadialGradient(px, py, 2, px, py, prx);
    pg.addColorStop(0, rgba('#6a4a8a', 0.4));
    pg.addColorStop(1, rgba('#6a4a8a', 0));
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(px, py, prx, prx * 0.18, 0, 0, TAU);
    ctx.fill();
  }
  // cracks and the drain
  ctx.strokeStyle = rgba('#0a0812', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 272);
  ctx.lineTo(96, 262);
  ctx.lineTo(120, 270);
  ctx.moveTo(470, 256);
  ctx.lineTo(500, 266);
  ctx.stroke();
  ctx.fillStyle = '#0e0c14';
  ctx.beginPath();
  ctx.ellipse(286, 290, 16, 4, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#8a8a9a', 0.5);
  for (let q = -12; q <= 12; q += 4) {
    ctx.beginPath();
    ctx.moveTo(286 + q, 287);
    ctx.lineTo(286 + q, 293);
    ctx.stroke();
  }
}

/** An earlier exposure: the lap's ghost trail, faint, laid into the picture. */
function oldTrail(ctx: Ctx): void {
  // an older lap, wider and lower, nearly faded
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#a05aff', 0.1);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(LAP.x + 14, LAP.y + 18, LAP.rx + 40, LAP.ry + 16, 0.03, 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [wd, a] of [
    [7, 0.06],
    [2, 0.14],
  ] as const) {
    ctx.lineWidth = wd;
    ctx.beginPath();
    for (let q = 0; q <= 120; q++) {
      const p = lapAt(HIT + (q / 120) * LOOP);
      if (q === 0) ctx.moveTo(p.x, p.y + p.w * 0.1);
      else ctx.lineTo(p.x, p.y + p.w * 0.1);
    }
    ctx.strokeStyle = rgba('#5ae8e0', a);
    ctx.stroke();
  }
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  wall(ctx, r);
  bowl(ctx, r);
  lamps(ctx);
  oldTrail(ctx);
}

// ——— the pieces ———

const SODIUM: FootLight = {
  key: { from: [-0.6, -0.8], lit: '#ffd8a0', shade: '#5a4a7a' },
  wash: '#ffe8d0',
  bounce: { col: '#5ae8e0', a: 0.35 },
  rims: [
    { from: [0.8, -0.5], col: '#b07aff', a: 1, w: 4 },
    { from: [-0.8, -0.4], col: '#ffb060', a: 1, w: 3.5 },
  ],
};

/** The game's classic peel. */
const CLASSIC: PeelLook = {
  shape: 'round',
  head: ['#f4cc94', '#d9a066', '#8a5a2a'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'grain',
  patternColor: '#7a4a22',
  trail: '#f6cf94',
  seed: 'echopeel',
};

interface Parts {
  ride: LitFoot;
  hit: LitFoot;
  col: HTMLCanvasElement;
  ghostFoot: HTMLCanvasElement;
  ghostCol: HTMLCanvasElement;
  peel: HTMLCanvasElement;
  ghostPeel: HTMLCanvasElement;
  board: HTMLCanvasElement;
}

/** A copy of a picture washed teal to violet (no glow, no padding): the echo's leg. */
function tintOf(src: HTMLCanvasElement): HTMLCanvasElement {
  const [c, x] = makeCanvas(src.width, src.height);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba('#8a5aff', 0.6);
  x.fillRect(0, 0, src.width, src.height);
  return c;
}

/** A copy of a picture washed teal to violet for the echo, its detail kept, a violet glow round its edge. Padded by
 *  GHOST_PAD all round. */
const GHOST_PAD = 10;
function ghostOf(src: HTMLCanvasElement): HTMLCanvasElement {
  const [t, tx] = makeCanvas(src.width, src.height);
  tx.drawImage(src, 0, 0);
  tx.globalCompositeOperation = 'source-atop';
  const g = tx.createLinearGradient(0, 0, src.width, src.height);
  g.addColorStop(0, rgba('#3ae8e8', 0.5));
  g.addColorStop(1, rgba('#9a4aff', 0.5));
  tx.fillStyle = g;
  tx.fillRect(0, 0, src.width, src.height);
  const [c, x] = makeCanvas(src.width + GHOST_PAD * 2, src.height + GHOST_PAD * 2);
  x.shadowColor = '#b07aff';
  x.shadowBlur = 9;
  x.drawImage(t, GHOST_PAD, GHOST_PAD);
  x.shadowBlur = 0;
  x.drawImage(t, GHOST_PAD, GHOST_PAD);
  return c;
}

/** The board: a deck seen nose-on, black grip on top, its trucks and wheels, teal lights under it. Painted about the
 *  middle of its top (where the sole stands), 1 unit = 1 px at NEAR_W. */
const BOARD = { w: 150, h: 30 };
function boardSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(BOARD.w + 20, BOARD.h + 20);
  x.translate(10 + BOARD.w / 2, 10);
  const dw = BOARD.w / 2;
  // the lights' glow under it
  const lg = x.createRadialGradient(0, 18, 2, 0, 18, dw);
  lg.addColorStop(0, rgba('#5ae8e0', 0.8));
  lg.addColorStop(1, rgba('#5ae8e0', 0));
  x.fillStyle = lg;
  x.fillRect(-dw - 10, 0, BOARD.w + 20, BOARD.h + 10);
  // trucks and wheels
  for (const sd of [-1, 1]) {
    x.fillStyle = '#8a8a96';
    x.fillRect(sd * dw * 0.55 - 10, 7, 20, 5);
    solid(x, (p) => p.ellipse(sd * dw * 0.55 - 12, 17, 6, 7, 0, 0, TAU), { x: sd * dw * 0.55 - 18, y: 10, w: 12, h: 14 }, 'plastic', '#5ae8e0', { line: 1, ink: INK });
    solid(x, (p) => p.ellipse(sd * dw * 0.55 + 12, 17, 6, 7, 0, 0, TAU), { x: sd * dw * 0.55 + 6, y: 10, w: 12, h: 14 }, 'plastic', '#5ae8e0', { line: 1, ink: INK });
  }
  // the deck: edge-on, kicked up at nose and tail
  solid(
    x,
    (p) => {
      p.moveTo(-dw, -6);
      p.quadraticCurveTo(-dw + 8, 4, -dw + 26, 4);
      p.lineTo(dw - 26, 4);
      p.quadraticCurveTo(dw - 8, 4, dw, -6);
      p.lineTo(dw - 2, -2);
      p.quadraticCurveTo(dw - 10, 9, dw - 26, 9);
      p.lineTo(-dw + 26, 9);
      p.quadraticCurveTo(-dw + 10, 9, -dw + 2, -2);
      p.closePath();
    },
    { x: -dw, y: -6, w: BOARD.w, h: 15 },
    'wood',
    '#ff4fa3',
    { line: 1.3, ink: INK },
  );
  x.fillStyle = '#1a1620';
  x.fillRect(-dw + 22, 3, BOARD.w - 44, 2);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const ride = legTop(yield* litFootSteps('skateboard', pose({ curl: 0.1, wiggle: [0.1, 0, 0.1, -0.05, 0.15] }), NEAR_W, { leg: 34, light: SODIUM }));
  yield;
  const hit = legTop(yield* litFootSteps('skateboard', pose({ curl: -0.5, wiggle: [-0.8, 0.6, -0.6, 0.7, -0.7] }), NEAR_W, { leg: 34, light: SODIUM }));
  yield;
  const col = legColumn(ride, { col: '#1a1030', a: 0.3 }, 60);
  const ghostFoot = ghostOf(hit.canvas);
  yield;
  const ghostCol = tintOf(legColumn(hit, { col: '#1a1030', a: 0.2 }, 60));
  yield;
  const full = drawPeelSkin(CLASSIC);
  const [peel, px] = makeCanvas(Math.ceil(full.width * PEEL_S), Math.ceil(full.height * PEEL_S));
  px.drawImage(full, 0, 0, peel.width, peel.height);
  yield;
  const ghostPeel = ghostOf(peel);
  yield;
  const board = boardSprite();
  return (partsC.v = { ride, hit, col, ghostFoot, ghostCol, peel, ghostPeel, board });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** The peel's swing about its hands (off the top left): held back out of the picture, in to the smack at HIT,
 *  following through, back out. Its angle (0: its blade on the apex). */
const HANDS = { x: 150, y: -150 };
const PEEL_S = 0.42;
function peelAngle(t: number): number {
  const k = t - HIT;
  if (k < -0.35 || k > 0.7) return -1.4;
  if (k < 0) {
    const u = (k + 0.35) / 0.35;
    return -1.4 * (1 - u * u);
  }
  if (k < 0.12) return Math.sin((k / 0.12) * Math.PI) * 0.18;
  const u = (k - 0.12) / 0.58;
  return -1.4 * u * u;
}

/** The peel at angle a about the hands, offset (dx), its skin's head on the arc through the foot's side. */
function drawPeel(ctx: Ctx, skin: HTMLCanvasElement, a: number, dx: number, alpha: number, glow = false): void {
  // the blade's centre at a=0: just left of the apex foot's side
  const bx = APEX.x - APEX.w * 0.62;
  const by = APEX.y - APEX.w * 0.42;
  const L = Math.hypot(bx - HANDS.x, by - HANDS.y);
  const base = Math.atan2(by - HANDS.y, bx - HANDS.x);
  const ang = base + a;
  const px = HANDS.x + dx + Math.cos(ang) * L;
  const py = HANDS.y + Math.sin(ang) * L;
  if (py < -60) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (glow) ctx.globalCompositeOperation = 'lighter';
  ctx.translate(px, py);
  // the handle points back up to the hands
  ctx.rotate(ang - Math.PI / 2 + Math.PI);
  const pad = glow ? GHOST_PAD : 0;
  ctx.drawImage(skin, -PEEL_HEAD.x * PEEL_S - pad, -PEEL_HEAD.y * PEEL_S - pad);
  ctx.restore();
}

// ——— live ———

/** The board's lights' trail: the last stretch of its lap drawn as a long exposure, teal at the board fading to violet
 *  behind; and its reflection in the wet floor. */
function trail(ctx: Ctx, t: number, mirror: boolean): void {
  const N = 36;
  const SPAN = 1.6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  let prev: { x: number; y: number } | null = null;
  for (let q = 0; q <= N; q++) {
    const tq = t - SPAN + (q / N) * SPAN;
    const p = lapAt(tq);
    let y = p.y + p.w * 0.12;
    if (mirror) {
      y = FLOOR + (FLOOR - y) * 0.35 + 10;
      if (y < FLOOR) continue;
    }
    if (prev) {
      const u = q / N;
      const col = u > 0.6 ? '#5ae8e0' : '#a05aff';
      ctx.strokeStyle = rgba(col, (mirror ? 0.25 : 0.7) * u);
      ctx.lineWidth = (mirror ? 2 : 3) + u * (mirror ? 3 : 5);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, y);
      ctx.stroke();
    }
    prev = { x: p.x, y };
  }
  ctx.restore();
}

/** The foot on its board at t (the hit's pose for a beat after the smack). */
function rider(ctx: Ctx, P: Parts, t: number): void {
  const p = lapAt(t);
  const k = t - HIT;
  const struck = k >= 0 && k < 0.35;
  const sq = struck ? Math.sin(sat(k / 0.2) * Math.PI) : 0;
  const s = { tilt: p.tilt + (struck ? 0.12 * Math.sin(sat(k / 0.35) * Math.PI) : 0), sx: 1 + sq * 0.14, sy: 1 - sq * 0.12, lift: 0 };
  const fw = p.w;
  // the board under the sole
  const bs = fw / NEAR_W;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  ctx.scale(bs, bs);
  ctx.drawImage(P.board, -10 - BOARD.w / 2, -10);
  ctx.restore();
  // the underlights' pool on the concrete below the board (on the floor or the wall it rides), and sparks off the
  // wheels where they bite
  // (faded in and out over the lip rather than switched)
  const onWall = sat((p.y - APEX.y - 20) / 20);
  if (onWall > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(p.x, p.y + fw * 0.2);
    ctx.scale(1, 0.25);
    glowFast(ctx, 0, 0, fw * 1.1, '#3ae8d8', 0.45 * onWall);
    ctx.restore();
    for (let q = 0; q < 4; q++) {
      const ph = (t * SPARK_RATE + q / 4) % 1;
      const sd = q % 2 ? 1 : -1;
      glowFast(ctx, p.x + sd * fw * (0.45 + ph * 0.5), p.y + fw * 0.2 - ph * 10 + ph * ph * 14, 2.2, '#ffe0a0', (1 - ph) * onWall);
    }
  }
  const lf = struck ? P.hit : P.ride;
  drawLegColumn(ctx, lf, P.col, s, p.x, p.y, fw, 300, NEAR_W);
  drawLitFoot(ctx, lf, s, p.x, p.y, fw, NEAR_W);
}

/** The flashes: the smack's hard white-gold burst; the echo's colder teal-violet one. */
function flash(ctx: Ctx, x: number, y: number, k: number, hot: boolean): void {
  if (k < 0 || k > 0.3) return;
  const f = 1 - k / 0.3;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 46 * f + 12, hot ? '#ffe8a0' : '#7a4aff', (hot ? 0.75 : 0.6) * f);
  glowFast(ctx, x, y, 14 * f + 4, hot ? '#ffffff' : '#5ae8f0', (hot ? 1 : 0.6) * f);
  ctx.strokeStyle = rgba(hot ? '#fff4d0' : '#7ae8ff', f);
  ctx.lineWidth = 2.4;
  for (let q = 0; q < 12; q++) {
    const an = (q / 12) * TAU + (hot ? 0 : 0.26);
    const r0 = 12 + (1 - f) * 30;
    const r1 = r0 + 10 + (q % 2) * 10;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0);
    ctx.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

/** The echo: half a beat after the smack, the ghost of the struck foot and of the peel a foot's width along, smacking
 *  again, then fading. */
function echo(ctx: Ctx, P: Parts, t: number, still: boolean): void {
  const k = t - HIT - ECHO;
  const a = still ? 0.85 : k < -0.08 ? 0 : k < 0 ? ((k + 0.08) / 0.08) * 0.85 : k < 0.7 ? 0.85 : k < 1.1 ? 0.85 * (1 - (k - 0.7) / 0.4) : 0;
  if (a <= 0.01) return;
  const dx = APEX.w;
  // the ghost foot's leg, running up out of the picture
  const lf = P.hit;
  const fw = APEX.w;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * 0.45;
  drawLegColumn(ctx, lf, P.ghostCol, { tilt: 0.1, sx: 1.1, sy: 0.9, lift: 0 }, APEX.x + dx, APEX.y, fw, 300, NEAR_W);
  ctx.restore();
  // the ghost foot, as struck, a foot's width along; an after-image smeared back towards the real one
  const sc = fw / NEAR_W;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [f, al] of [
    [0.4, 0.14],
    [0.7, 0.22],
    [1, 1],
  ] as const) {
    ctx.save();
    ctx.globalAlpha = a * al;
    ctx.translate(APEX.x + dx * f, APEX.y);
    ctx.rotate(0.1);
    ctx.scale(sc * 1.1, sc * 0.9);
    ctx.drawImage(P.ghostFoot, -lf.ox / lf.k - GHOST_PAD / lf.k, -lf.oy / lf.k - GHOST_PAD / lf.k, P.ghostFoot.width / lf.k, P.ghostFoot.height / lf.k);
    ctx.restore();
  }
  // its board, as a streak of light, and the echo's glow lying in the wet floor below
  glowFast(ctx, APEX.x + dx, APEX.y + 6, fw * 0.7, '#a05aff', a * 0.5);
  ctx.translate(APEX.x + dx, FLOOR + 22);
  ctx.scale(1, 0.22);
  glowFast(ctx, 0, 0, fw * 1.3, '#8a5aff', a * 0.45);
  ctx.restore();
}

/** The echo's peel, over everything (it's light): the ghost of the smack a foot's width along. */
function echoPeel(ctx: Ctx, P: Parts, t: number, still: boolean): void {
  const k = t - HIT - ECHO;
  const a = still ? 0.85 : k < -0.08 ? 0 : k < 0 ? ((k + 0.08) / 0.08) * 0.85 : k < 0.7 ? 0.85 : k < 1.1 ? 0.85 * (1 - (k - 0.7) / 0.4) : 0;
  if (a <= 0.01) return;
  const pk = still ? 0.04 : Math.min(0.12, Math.max(-0.08, k + 0.02));
  drawPeel(ctx, P.ghostPeel, peelAngle(HIT + pk), APEX.w, a * 0.75, true);
}

function lampsFlicker(ctx: Ctx, t: number): void {
  // one lamp's sodium tube buzzes and dips now and then
  const L = LAMPS[1];
  const f = Math.max(0, Math.sin(t * w(TAU * 0.8))) ** 12;
  if (f < 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba('#0c0a24', 0.25 * f);
  ctx.beginPath();
  ctx.arc(L.x, L.y + 2, 60, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number, still = false): void {
  lampsFlicker(ctx, t);
  trail(ctx, t, true);
  trail(ctx, t, false);
  echo(ctx, P, t, still);
  // the foot behind the peel when the peel's in
  rider(ctx, P, t);
  drawPeel(ctx, P.peel, peelAngle(t), 0, 1);
  echoPeel(ctx, P, t, still);
  const hx = APEX.x - APEX.w * 0.42;
  const hy = APEX.y - APEX.w * 0.5;
  flash(ctx, hx, hy, t - HIT, true);
  flash(ctx, hx + APEX.w, hy, t - HIT - ECHO, false);
  if (still) flash(ctx, hx + APEX.w, hy, 0.16, false);
}

export const ECHOCHAMBER_CARD: CardSceneSpec = {
  id: 'echochamber',
  frame: 'window',
  motion: 'moving',
  focus: { x: 296, y: 110, r: 96 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8e0ff', 0.03, { warm: '#ffa050', cool: '#4a3a9a', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.45, '#06040e', 0.5),
};

registerCardScene(ECHOCHAMBER_CARD, (k) => {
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
