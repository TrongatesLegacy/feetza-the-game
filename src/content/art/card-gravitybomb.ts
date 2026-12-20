// Gravity Bomb's card (Epic: a window, always moving): the laundromat (the Epic gate, GB1). A launderette late at
// night, low on its tiled floor: the back a bank of big front-loading dryers two high, their round windows glowing
// orange with the washing tumbling inside, one door hanging open; the window at the left onto the wet night street,
// LAUNDRY lettered in orange neon on the glass; a strip light humming. Three feet wait for their washing (the Sweaty
// Sock, Barefoot Bob, Hairy Harold) with odd socks lost about the tiles. In the middle dryer's window, among the
// washing, tumbles a violet bomb; it pulses, a ring of violet light ripples out, and gravity lets go: the feet lift off
// the floor, toes dangling, the socks rise and drift and turn, everything hangs in the air... and drops: a thump, a
// squash, a bounce, a puff of lint, the socks fluttering back down to where they were. Then the hum again.
//
// Far to near: the street through the window, the dryers, the floor; live: the dryers' tumbling washing and glow,
// the bomb and its pulse, the feet, the socks, the lint, the strip light's flicker.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { dizzy } from '../../art/scene/fx';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegOn, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('gravitybomb');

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
const INK = '#1a1018';

/** Where the back wall meets the floor. */
const FLOOR = 196;
/** The dryers: columns across the back, two rows; the bomb's in this one. */
const DRYER = { x0: 140, w: 84, rows: [64, 150], r: 30 };
const BOMB_COL = 4;
const BOMB_ROW = 1;
/** The feet, far to near (their soles' contact). */
const FEET = [
  { id: 'harold', x: 384, y: 236, w: 86, ph: 0.7 },
  { id: 'sock', x: 128, y: 252, w: 104, ph: 0.2 },
  { id: 'bob', x: 272, y: 282, w: 128, ph: 0.45 },
] as const;
/** The odd socks on the tiles: where they lie, their colours, how they turn as they float. */
const SOCKS = [
  { x: 70, y: 268, col: '#e8402a', band: '#ffffff', rot: 0.3, spin: 1 },
  { x: 230, y: 236, col: '#3a8ae8', band: '#ffd040', rot: -0.6, spin: -1 },
  { x: 378, y: 292, col: '#ffffff', band: '#e8402a', rot: 1.2, spin: 1 },
  { x: 196, y: 292, col: '#5ac85a', band: '#f4f0e8', rot: -0.2, spin: -1 },
  { x: 290, y: 214, col: '#ff8ac0', band: '#8a3ae8', rot: 0.8, spin: 1 },
] as const;
/** The beats: the pulse, everything up, hanging, the drop. */
const T = { pulse: 1.6, up: 1.9, hang: 3.4, drop: 5.5, land: 5.85 };
const STILL_T = 3.0;

// ——— the still world ———

/** The window at the left onto the night street: wet tarmac, a lamp, a parked car's tail lights, the neon LAUNDRY
 *  lettered backwards across the glass in orange. */
function streetWindow(ctx: Ctx, r: R): void {
  const x0 = 0;
  const x1 = 118;
  const y0 = 22;
  const y1 = FLOOR - 8;
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#0e1430');
  g.addColorStop(0.6, '#1e2448');
  g.addColorStop(1, '#2a2440');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // the far side of the street: a shopfront's lit window, a lamp, the wet road
  ctx.fillStyle = '#2a2a48';
  ctx.fillRect(x0, 70, x1, 70);
  ctx.fillStyle = rgba('#ffd890', 0.8);
  ctx.fillRect(20, 92, 30, 22);
  ctx.fillStyle = rgba('#80e8ff', 0.6);
  ctx.fillRect(66, 96, 24, 18);
  ctx.fillStyle = '#1a1a2a';
  ctx.fillRect(x0, 140, x1, y1 - 140);
  for (const [lx, col] of [[35, '#ffd890'], [78, '#80e8ff']] as const) {
    const sg = ctx.createLinearGradient(0, 140, 0, y1);
    sg.addColorStop(0, rgba(col, 0.45));
    sg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = sg;
    ctx.fillRect(lx - 6, 140, 12, y1 - 140);
  }
  // a car's tail lights
  ctx.fillStyle = '#ff3a3a';
  ctx.fillRect(8, 150, 8, 4);
  ctx.fillRect(48, 150, 8, 4);
  glowAt(ctx, 12, 152, 14, '#ff3a3a', 0.6);
  glowAt(ctx, 52, 152, 14, '#ff3a3a', 0.6);
  // rain on the glass
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = rgba('#a8c0e8', 0.3);
    ctx.lineWidth = 1;
    const x = r() * x1;
    const y = y0 + r() * (y1 - y0);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 1, y + 4 + r() * 6);
    ctx.stroke();
  }
  // the glass's sheen and its frame
  ctx.fillStyle = rgba('#ffffff', 0.06);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + 50, y0);
  ctx.lineTo(x0 + 10, y1);
  ctx.lineTo(x0, y1);
  ctx.fill();
  ctx.strokeStyle = '#5a4a5a';
  ctx.lineWidth = 6;
  ctx.strokeRect(x0 - 3, y0, x1 + 3, y1 - y0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x0 - 3, y0 - 3, x1 + 6, y1 - y0 + 6);
  // the neon on the glass (lettered to read from in here: it's a card, not a shop front)
  ctx.save();
  ctx.translate(64, 46);
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba('#ff8a20', 0.55);
  ctx.lineWidth = 6;
  ctx.strokeText('LAUNDRY', 0, 0);
  ctx.strokeStyle = '#ffd8a0';
  ctx.lineWidth = 1.8;
  ctx.strokeText('LAUNDRY', 0, 0);
  ctx.restore();
  glowAt(ctx, 60, 46, 70, '#ff8a20', 0.3);
}

/** The back wall above and between the dryers: tiled, a strip light's glow on it, a notice board. */
function wall(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 118, y: 0, w: W - 118, h: FLOOR }, '#4a5a68', { vary: 0.4, mottle: 0.3, strokes: 0.2, seed: 2 });
  // the strip light's wash down the wall from the ceiling
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, rgba('#e8f4ff', 0.3));
  g.addColorStop(0.4, rgba('#e8f4ff', 0.05));
  g.addColorStop(1, rgba('#000000', 0.2));
  ctx.fillStyle = g;
  ctx.fillRect(118, 0, W - 118, FLOOR);
  // the strip light itself, along the top
  ctx.fillStyle = '#f4faff';
  ctx.fillRect(170, 4, 320, 6);
  glowAt(ctx, 330, 8, 120, '#e8f4ff', 0.35, 0.3);
}

/** The dryers: a bank of big steel front-loaders two high, each a square front with its round glass door glowing
 *  orange (the washing in it live), a coin slot, a dial; one on the bottom row stands open. */
function dryers(ctx: Ctx, r: R): void {
  for (let c = 0; c < 5; c++) {
    for (const [ri, cy] of DRYER.rows.entries()) {
      const cx = DRYER.x0 + c * DRYER.w;
      const x = cx - DRYER.w / 2 + 2;
      const y = cy - 42;
      const box = (p: Ctx) => p.rect(x, y, DRYER.w - 4, 84);
      solid(ctx, box, { x, y, w: DRYER.w - 4, h: 84 }, 'chrome', '#b8c0cc', { line: CARD_LINE * 0.8, ink: INK, texA: 0.2 });
      texture(ctx, 'brushed', box, { x, y, w: DRYER.w - 4, h: 84 }, { scale: 60, alpha: 0.25 });
      // the control strip above the door
      ctx.fillStyle = '#3a3a48';
      ctx.fillRect(x + 6, y + 4, DRYER.w - 16, 10);
      ctx.fillStyle = r() < 0.5 ? '#ff6a20' : '#5aff8a';
      ctx.fillRect(x + 10, y + 7, 4, 4);
      ctx.fillStyle = '#c8ccd8';
      ctx.beginPath();
      ctx.arc(x + DRYER.w - 18, y + 9, 3.5, 0, TAU);
      ctx.fill();
      // the door's ring and its glass (dark; the glow and the washing are live)
      const open = c === BOMB_COL && ri === BOMB_ROW;
      ctx.fillStyle = '#2a2430';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, DRYER.r + 6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#d8dce4';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, DRYER.r + 8.5, 0, TAU);
      ctx.stroke();
      if (open) {
        // the drum's dark mouth, the door swung out to the right
        ctx.fillStyle = '#120c14';
        ctx.beginPath();
        ctx.arc(cx, cy + 4, DRYER.r + 2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#c8ccd8';
        ctx.beginPath();
        ctx.ellipse(cx + DRYER.r + 18, cy + 4, 12, DRYER.r + 6, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = rgba('#ffa040', 0.4);
        ctx.beginPath();
        ctx.ellipse(cx + DRYER.r + 18, cy + 4, 8, DRYER.r, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
  // the plinth under the bottom row
  ctx.fillStyle = '#2a2a34';
  ctx.fillRect(DRYER.x0 - DRYER.w / 2, FLOOR - 4, DRYER.w * 5 + 40, 8);
}

/** The floor: black and white tiles in perspective (worn, scuffed), the dryers' orange lying in them, a laundry
 *  basket and a dropped box of powder. */
function floor(ctx: Ctx, r: R): void {
  const vx = 300;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, FLOOR, W, H - FLOOR);
  ctx.clip();
  ctx.fillStyle = '#c8c0b4';
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  const zy = (z: number) => FLOOR + 110 / z;
  for (let row = 0; row < 30; row++) {
    const z0 = 1 + row * 0.24;
    const z1 = z0 + 0.24;
    const y0 = zy(z1);
    const y1 = zy(z0);
    if (y1 < FLOOR + 0.5) break;
    for (let col = -20; col < 20; col++) {
      if ((row + col) % 2 === 0) continue;
      ctx.fillStyle = '#5a5258';
      ctx.beginPath();
      ctx.moveTo(vx + (col * 48) / z1, y0);
      ctx.lineTo(vx + ((col + 1) * 48) / z1, y0);
      ctx.lineTo(vx + ((col + 1) * 48) / z0, y1);
      ctx.lineTo(vx + (col * 48) / z0, y1);
      ctx.closePath();
      ctx.fill();
    }
  }
  surface(ctx, r, { x: 0, y: FLOOR, w: W, h: H - FLOOR }, '#807870', { over: true, vary: 0.45, mottle: 0.45, strokes: 0.15, seed: 9 });
  // (the far tiles in the room's dim air)
  const fog = ctx.createLinearGradient(0, FLOOR, 0, FLOOR + 50);
  fog.addColorStop(0, rgba('#3a3448', 0.55));
  fog.addColorStop(1, rgba('#3a3448', 0));
  ctx.fillStyle = fog;
  ctx.fillRect(0, FLOOR, W, 50);
  // the dryers' glow lying on the shiny tiles
  for (let c = 0; c < 5; c++) {
    const cx = DRYER.x0 + c * DRYER.w;
    const sg = ctx.createLinearGradient(0, FLOOR, 0, FLOOR + 70);
    sg.addColorStop(0, rgba('#ff9a3a', 0.35));
    sg.addColorStop(1, rgba('#ff9a3a', 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(cx - 18, FLOOR);
    ctx.lineTo(cx + 18, FLOOR);
    ctx.lineTo(cx + 28, FLOOR + 70);
    ctx.lineTo(cx - 28, FLOOR + 70);
    ctx.closePath();
    ctx.fill();
  }
  // the street's light in through the window across the floor at the left
  ctx.fillStyle = rgba('#80b0ff', 0.12);
  ctx.beginPath();
  ctx.moveTo(0, FLOOR);
  ctx.lineTo(118, FLOOR);
  ctx.lineTo(200, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // a puddle by the near foot holding the dryers' orange, and a spilt box of soap powder
  const pg = ctx.createLinearGradient(0, 276, 0, 296);
  pg.addColorStop(0, '#ff9a4a');
  pg.addColorStop(1, '#5a3a5a');
  ctx.fillStyle = pg;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(410, 288, 52, 8, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = rgba('#ffe0b0', 0.5);
  ctx.fillRect(386, 285, 30, 1.6);
  const sbx = 40;
  const sby = 290;
  groundShadow(ctx, sbx + 6, sby + 2, 24, 4, 0.5, '#0a0610');
  solid(ctx, (c) => {
    c.moveTo(sbx - 20, sby);
    c.lineTo(sbx + 6, sby - 6);
    c.lineTo(sbx + 14, sby - 34);
    c.lineTo(sbx - 12, sby - 28);
    c.closePath();
  }, { x: sbx - 22, y: sby - 36, w: 40, h: 38 }, 'plastic', '#3ab8e8', { line: CARD_LINE * 0.8, ink: INK, spec: false });
  ctx.fillStyle = '#ffd040';
  ctx.beginPath();
  ctx.arc(sbx - 3, sby - 18, 6, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.8);
    ctx.beginPath();
    ctx.arc(sbx + 16 + r() * 50, sby - 2 + r() * 8, 1 + r() * 1.4, 0, TAU);
    ctx.fill();
  }
  // the skirting
  ctx.fillStyle = '#1a1a22';
  ctx.fillRect(0, FLOOR - 2, W, 3);
  // a plastic laundry basket at the right, heaped
  const bx = 520;
  const by = 300;
  groundShadow(ctx, bx + 4, by - 2, 50, 7, 0.5, '#0a0610');
  const basket = (p: Ctx) => {
    p.moveTo(bx - 46, by - 46);
    p.lineTo(bx + 46, by - 46);
    p.lineTo(bx + 38, by);
    p.lineTo(bx - 38, by);
    p.closePath();
  };
  solid(ctx, basket, { x: bx - 46, y: by - 46, w: 92, h: 46 }, 'plastic', '#3ab8c8', { line: CARD_LINE, ink: INK, spec: false });
  ctx.fillStyle = rgba(INK, 0.5);
  for (let i = 0; i < 6; i++) ctx.fillRect(bx - 34 + i * 12, by - 36, 6, 24);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = ['#ffffff', '#e8402a', '#ffd040', '#8a5ae8', '#f4f0e8', '#3a8ae8'][i];
    ctx.beginPath();
    ctx.ellipse(bx - 32 + i * 13, by - 48 - (i % 2) * 5, 12, 8, 0.3 * i, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// ——— the live parts ———

const NIGHT: FootLight = {
  key: { from: [0, -1], lit: '#f4f8ff', shade: '#5a4a6a' },
  wash: '#f8f0f0',
  bounce: { col: '#ff9a4a', a: 0.3 },
  rims: [{ from: [0, -1], col: '#ffb070', a: 0.8, w: 3 }, { from: [-0.9, -0.2], col: '#80b0ff', a: 0.5, w: 2.5 }],
};

interface Parts {
  stand: LitFoot[];
  /** Floating: toes dangling. */
  dangle: LitFoot[];
  sock: HTMLCanvasElement[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const stand: LitFoot[] = [];
  const dangle: LitFoot[] = [];
  for (const f of FEET) {
    stand.push(legTop(yield* litFootSteps(f.id, STANCES.rest.pose, f.w, { leg: 120, light: NIGHT, res: 0.85 })));
    yield;
    dangle.push(legTop(yield* litFootSteps(f.id, pose({ curl: -0.55, wiggle: [0.3, -0.2, 0.25, -0.2, 0.3] }), f.w, { leg: 120, light: NIGHT, res: 0.85 })));
    yield;
  }
  const sock = SOCKS.map((s) => sockImg(s.col, s.band));
  return (partsC.v = { stand, dangle, sock });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** An odd sock, painted once: its tube and its heel turning to the toe, a band at the cuff, ribbing, lit from above. */
function sockImg(col: string, band: string): HTMLCanvasElement {
  const [c, x] = makeCanvas(64, 60);
  const path = (p: Ctx) => {
    p.moveTo(14, 4);
    p.lineTo(34, 4);
    p.lineTo(34, 30);
    p.quadraticCurveTo(36, 40, 50, 42);
    p.quadraticCurveTo(62, 44, 60, 52);
    p.quadraticCurveTo(58, 58, 40, 56);
    p.quadraticCurveTo(14, 56, 14, 36);
    p.closePath();
  };
  solid(x, path, { x: 12, y: 2, w: 52, h: 58 }, 'knit', col, { line: 1.8, ink: INK });
  x.save();
  x.beginPath();
  path(x);
  x.clip();
  x.fillStyle = band;
  x.fillRect(12, 6, 24, 5);
  x.fillRect(12, 14, 24, 3);
  x.strokeStyle = rgba(INK, 0.15);
  x.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    x.beginPath();
    x.moveTo(17 + i * 4, 18);
    x.lineTo(17 + i * 4, 34);
    x.stroke();
  }
  x.restore();
  return c;
}

/** How weightless the room is at t (0 on the floor … 1 floating), and the drop's thump (1 at the landing, dying). */
function floatAt(t: number): { up: number; thump: number } {
  const up = sstep(T.up - 0.2, T.up + 0.9, t) * (1 - sstep(T.drop, T.land, t) ** 2);
  const thump = t > T.land ? Math.exp(-(t - T.land) * 6) : 0;
  return { up, thump };
}

/** The dryers' live layer: their glow breathing, the washing tumbling round in each window, the bomb in its one. */
function dryersLive(ctx: Ctx, t: number): void {
  const fl = floatAt(t);
  for (let c = 0; c < 5; c++) {
    for (const [ri, cy0] of DRYER.rows.entries()) {
      if (c === BOMB_COL && ri === BOMB_ROW) continue;
      const cx = DRYER.x0 + c * DRYER.w;
      const cy = cy0 + 4;
      // (cheap a frame: a flat fill and a cached glow for the drum's light, no clip: the washing stays inside the glass)
      ctx.fillStyle = '#d8682a';
      ctx.beginPath();
      ctx.arc(cx, cy, DRYER.r, 0, TAU);
      ctx.fill();
      glowFast(ctx, cx, cy, DRYER.r * 0.95, '#ffd890', 0.8);
      // the washing: blobs going round (weightless, it drifts to the middle and hangs)
      const spin = t * w(1 + ((c + ri) % 3)) + c * 1.7 + ri;
      for (let k = 0; k < 5; k++) {
        const a = spin + (k / 5) * TAU;
        const d = DRYER.r * lerp(0.5, 0.25, fl.up);
        ctx.fillStyle = ['#f4f0e8', '#3a6ae8', '#e8402a', '#ffd040', '#8a5ae8'][(k + c) % 5];
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d + (1 - fl.up) * 8, 11, 7, a, 0, TAU);
        ctx.fill();
      }
      // the glass: a highlight
      ctx.fillStyle = rgba('#ffffff', 0.25);
      ctx.beginPath();
      ctx.ellipse(cx - 10, cy - 12, 12, 6, -0.6, 0, TAU);
      ctx.fill();
      glowFast(ctx, cx, cy, 44, '#ff9a3a', 0.25 + 0.05 * Math.sin(t * w(4) + c));
    }
  }
  // the bomb, sitting in the open dryer's mouth: a round black bomb, a violet core glowing through cracks in its
  // shell, a ring of violet orbiting it, its fuse fizzing; it swells before it pulses and floats with the rest
  const bx = DRYER.x0 + BOMB_COL * DRYER.w;
  const by = DRYER.rows[BOMB_ROW] + 8 - fl.up * 14;
  const pulse = sstep(T.pulse - 0.5, T.pulse, t) * (1 - sstep(T.pulse, T.pulse + 0.3, t));
  const throb = 0.5 + 0.5 * Math.sin(t * w(4));
  const R0 = 31 * (1 + pulse * 0.18);
  glowFast(ctx, bx, by, 60 + pulse * 80 + throb * 10, '#b060ff', 0.7 + pulse * 0.3);
  glowFast(ctx, bx, by, 34, '#e8c0ff', 0.35 + throb * 0.2);
  const sg = ctx.createRadialGradient(bx - R0 * 0.35, by - R0 * 0.4, 1, bx, by, R0);
  sg.addColorStop(0, '#5a5068');
  sg.addColorStop(0.6, '#26202e');
  sg.addColorStop(1, '#0e0a14');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(bx, by, R0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  // the violet light through its cracks
  ctx.strokeStyle = rgba('#e0b0ff', 0.6 + throb * 0.3 + pulse * 0.1);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - R0 * 0.6, by - R0 * 0.1);
  ctx.lineTo(bx - R0 * 0.1, by + R0 * 0.15);
  ctx.lineTo(bx + R0 * 0.2, by - R0 * 0.3);
  ctx.lineTo(bx + R0 * 0.65, by + R0 * 0.05);
  ctx.moveTo(bx - R0 * 0.1, by + R0 * 0.15);
  ctx.lineTo(bx, by + R0 * 0.6);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.beginPath();
  ctx.ellipse(bx - R0 * 0.4, by - R0 * 0.45, R0 * 0.25, R0 * 0.14, -0.6, 0, TAU);
  ctx.fill();
  // its fuse cap and the fuse, fizzing
  ctx.fillStyle = '#6a6070';
  ctx.fillRect(bx + R0 * 0.3, by - R0 * 1.1, 8, 7);
  ctx.strokeStyle = '#c8a060';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx + R0 * 0.3 + 4, by - R0 * 1.1);
  ctx.quadraticCurveTo(bx + R0 * 0.8, by - R0 * 1.8, bx + R0 * 1.2, by - R0 * 1.5);
  ctx.stroke();
  // (a new fizz 20 times a second, counted round the loop's 160 and centred on its moment: the same fizz either side of
  // the loop point)
  const fz = Math.floor(t * 20 + 0.5) % (LOOP * 20);
  for (let k = 0; k < 5; k++) {
    const sa = hash(fz + k) * TAU;
    const sl = 4 + hash(fz + k + 9) * 6;
    ctx.strokeStyle = rgba(k % 2 ? '#fff0a0' : '#e0a0ff', 0.9);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx + R0 * 1.2, by - R0 * 1.5);
    ctx.lineTo(bx + R0 * 1.2 + Math.cos(sa) * sl, by - R0 * 1.5 + Math.sin(sa) * sl);
    ctx.stroke();
  }
  // the ring orbiting it
  const a = t * w(2);
  ctx.strokeStyle = rgba('#e8c8ff', 0.9);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(bx, by, R0 * 1.6, R0 * 0.45, Math.sin(a) * 0.3, 0, TAU);
  ctx.stroke();
}

/** The pulse: a ring of violet light rippling out from the bomb's dryer over the whole room, the air bending. */
function pulseRing(ctx: Ctx, t: number): void {
  const k = (t - T.pulse) / 0.9;
  if (k < 0 || k > 1) return;
  const bx = DRYER.x0 + BOMB_COL * DRYER.w;
  const by = DRYER.rows[BOMB_ROW] + 4;
  const rr = 20 + k * 520;
  glowFast(ctx, bx, by, 80 * (1 - k), '#ffffff', 0.6 * (1 - k));
  for (const [dr, wd, a] of [[0, 16, 0.75], [-20, 6, 0.5], [18, 4, 0.4]] as const) {
    ctx.strokeStyle = rgba('#c890ff', a * (1 - k));
    ctx.lineWidth = wd * (1 - k * 0.5);
    ctx.beginPath();
    ctx.ellipse(bx, by, Math.max(1, rr + dr), Math.max(1, (rr + dr) * 0.7), 0, 0, TAU);
    ctx.stroke();
  }
}

/** A foot: standing; lifted off the floor and turning slowly in the air, toes dangling; dropped with a thump. */
function foot(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FEET[i];
  const fl = floatAt(t);
  const bob = Math.sin(t * w(1) + f.ph * TAU) * 6 * fl.up;
  const lift = fl.up * (100 + i * 14) + bob;
  const tilt = fl.up * Math.sin(t * w(0.5) + f.ph * TAU) * 0.08;
  const squash = fl.thump;
  const bounce = t > T.land ? Math.abs(Math.sin((t - T.land) * 9)) * Math.exp(-(t - T.land) * 5) * 14 : 0;
  const st = { tilt, sx: 1 + squash * 0.2, sy: 1 - squash * 0.22, lift: 0 };
  const y = f.y - lift - bounce;
  groundShadow(ctx, f.x + 6, f.y + 2, f.w * 0.45 * (1 - fl.up * 0.4), 7 * (1 - fl.up * 0.5), 0.75 - fl.up * 0.4, '#0a0610');
  groundShadow(ctx, f.x + 2, f.y + 1, f.w * 0.25 * (1 - fl.up * 0.5), 3, 0.6 * (1 - fl.up), '#000000');
  if (fl.up > 0.05) glowFast(ctx, f.x, y - f.w * 0.4, f.w * 0.9, '#a060ff', 0.35 * fl.up);
  drawLegOn(ctx, P.stand[i], st, f.x, y, f.w);
  const k = sat(fl.up * 1.6);
  if (k < 1) drawLitFoot(ctx, P.stand[i], st, f.x, y, f.w);
  if (k > 0) {
    ctx.globalAlpha = k;
    drawLitFoot(ctx, P.dangle[i], st, f.x, y, f.w);
    ctx.globalAlpha = 1;
  }
  // stunned while it hangs there: stars round its ankle
  if (fl.up > 0.4) {
    ctx.globalAlpha = sat((fl.up - 0.4) * 2.5);
    dizzy(ctx, f.x, y - f.w * 1.05, f.w * 0.42, 3, t * w(2) + i, '#ffe066');
    ctx.globalAlpha = 1;
  }
  // the slam: a burst of impact lines round its toes
  if (fl.thump > 0.3) {
    ctx.strokeStyle = rgba('#fff4c0', (fl.thump - 0.3) * 1.4);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    // (out to the sides of its toes, clear of the foot)
    for (const a of [-0.55, -0.2, 0.12, Math.PI - 0.12, Math.PI + 0.2, Math.PI + 0.55]) {
      const r0 = f.w * 0.6;
      const r1 = f.w * (0.8 + (1 - fl.thump) * 0.3);
      ctx.beginPath();
      ctx.moveTo(f.x + Math.cos(a) * r0, f.y - 12 + Math.sin(a) * r0 * 0.6);
      ctx.lineTo(f.x + Math.cos(a) * r1, f.y - 12 + Math.sin(a) * r1 * 0.6);
      ctx.stroke();
    }
  }
  // the thump's puff of lint off the tiles
  if (fl.thump > 0.05) {
    for (let j = 0; j < 7; j++) {
      const a = Math.PI + (j / 6) * Math.PI;
      const d = (1 - fl.thump) * f.w * 0.6;
      ctx.fillStyle = rgba('#d8d0e0', 0.6 * fl.thump);
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * d * 1.2, f.y + Math.sin(a) * d * 0.25, 4 + (1 - fl.thump) * 7, 0, TAU);
      ctx.fill();
    }
  }
}

/** An odd sock: lying on the tiles; rising, drifting and turning while the room's weightless; fluttering back down to
 *  where it was. */
function sock(ctx: Ctx, P: Parts, i: number, t: number): void {
  const s = SOCKS[i];
  const fl = floatAt(t);
  const rise = fl.up * (70 + hash(i) * 70);
  const dx = fl.up * Math.sin(t * w(0.5) + i) * 18;
  const rot = s.rot + fl.up * s.spin * (Math.sin(t * w(0.5) + i * 2) * 1.2 + 0.6);
  const flat = 1 - fl.up;
  const img = P.sock[i];
  if (flat > 0.05) groundShadow(ctx, s.x, s.y + 2, 22, 4, 0.4 * flat, '#0a0610');
  if (fl.up > 0.05) glowFast(ctx, s.x + dx, s.y - 10 - rise, 34, '#a060ff', 0.3 * fl.up);
  ctx.save();
  ctx.translate(s.x + dx, s.y - 10 - rise);
  ctx.rotate(rot);
  // (lying, it's squashed flat on the tiles; floating, it's round)
  ctx.scale(0.9, 0.9 * (0.6 + 0.4 * fl.up));
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

/** Lint and fluff hanging in the air while it's weightless. */
function lint(ctx: Ctx, t: number): void {
  const fl = floatAt(t);
  if (fl.up < 0.05) return;
  for (let i = 0; i < 16; i++) {
    const x = hash(i) * W;
    const y = 60 + hash(i + 3) * 200 - fl.up * 20 + Math.sin(t * w(1) + i) * 8;
    ctx.fillStyle = rgba('#f4e8ff', 0.6 * fl.up);
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + hash(i + 5) * 2, 0, TAU);
    ctx.fill();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  dryersLive(ctx, t);
  // the strip light's hum: a flicker as the pulse passes
  const fk = t > T.pulse && t < T.pulse + 0.5 ? (Math.sin(t * 90) > 0 ? 0.3 : 0) : 0;
  if (fk) {
    ctx.fillStyle = rgba('#000000', fk * 0.5);
    ctx.fillRect(0, 0, W, H);
  }
  // the room's violet tint while it's weightless
  const fl = floatAt(t);
  if (fl.up > 0.02) {
    ctx.fillStyle = rgba('#8a4ad8', 0.1 * fl.up);
    ctx.fillRect(0, 0, W, H);
  }
  sock(ctx, P, 4, t);
  sock(ctx, P, 1, t);
  for (let i = 0; i < FEET.length - 1; i++) foot(ctx, P, i, t);
  sock(ctx, P, 0, t);
  sock(ctx, P, 3, t);
  foot(ctx, P, FEET.length - 1, t);
  sock(ctx, P, 2, t);
  pulseRing(ctx, t);
  lint(ctx, t);
  // the slam: a flash as everything lands
  if (fl.thump > 0.4) {
    ctx.fillStyle = rgba('#ffe8ff', (fl.thump - 0.4) * 0.35);
    ctx.fillRect(0, 0, W, H);
  }
}

export const GRAVITYBOMB_CARD: CardSceneSpec = {
  id: 'gravitybomb',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 160, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['brushed'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      wall(ctx, r);
      streetWindow(ctx, r);
      dryers(ctx, r);
      floor(ctx, r);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.04, { warm: '#ff9a40', cool: '#5a6ad0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#0a0610', 0.5),
};

registerCardScene(GRAVITYBOMB_CARD, (k) => {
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

