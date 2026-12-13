// Shockwave's card (Epic: a window, always moving): the gong (the Epic gate, SW1). A high mountain monastery at dawn,
// up above a sea of cloud: snow peaks catching the first gold light, the monastery's whitewashed walls and maroon
// parapets on the ridge behind, strings of prayer flags across the sky, and stone steps running down past a ledge of
// brass bowls and butter lamps. On the terrace stands a huge bronze gong on a carved red frame. A wooden peel swings
// in from the left and strikes it: the gong shivers, and rings of gold-white sound ripple out through the air and blow
// the three big feet waiting on the terrace back on their heels, their toes splaying; the flags snap, the mist is
// pushed off the steps, then the hum dies away, the feet settle, and the peel draws back for the next strike.
//
// Far to near: the sky and the peaks, the cloud sea, the monastery, the terrace and its steps; live: the flags, the
// mist, the peel, the gong's shiver and shimmer, the rings, the feet, the lamps' flames.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { sun } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('shockwave');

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
const INK = '#1e1410';

/** The terrace's back edge (the cloud sea beyond it) and its front edge, where the steps go down. */
const TERRACE = 214;
const STEP = 246;
/** The gong: its centre and radius; its frame's posts. */
const GONG = { x: 160, y: 128, r: 66 };
/** The three feet on the terrace, nearest the gong first: their soles, widths. */
const FEET = [
  { id: 'bob', x: 304, y: 238, w: 78 },
  { id: 'stan', x: 400, y: 232, w: 72 },
  { id: 'sock', x: 492, y: 226, w: 66 },
] as const;
/** The beats: the peel drawn back, the strike, the rings (three), the feet settled, the draw back. */
const B = { back0: 5.4, strike: 1.0, settle: 3.6 };
const RINGS = [0, 0.22, 0.44];
const RING_V = 300;
/** The still: the strike's flash on the gong, the peel at it, the first ring reaching Bob. */
const STILL_T = 1.2;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, TERRACE);
  g.addColorStop(0, '#4a6aa8');
  g.addColorStop(0.45, '#a8b8d8');
  g.addColorStop(0.8, '#f8d8b0');
  g.addColorStop(1, '#ffe8c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, TERRACE + 4);
  sun(ctx, 468, 112, 16, { disc: '#fffaf0', glow: '#ffd8a0', a: 0.6, squash: 0.7 });
  // the peaks: far ones pale blue, snow lit gold on their right faces, rock in the shade
  const peak = (pts: [number, number][], base: number, rock: string, snow: string, lit: string) => {
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], base);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(pts[pts.length - 1][0], base);
    ctx.closePath();
    ctx.fill();
    // snow on the upper slopes: down from each summit
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      if (y > pts[i - 1][1] || y > pts[i + 1][1]) continue;
      const [lx, ly] = pts[i - 1];
      const [rx, ry] = pts[i + 1];
      const d = 0.45;
      ctx.fillStyle = snow;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(lerp(x, lx, d), lerp(y, ly, d));
      ctx.lineTo(lerp(x, lx, d * 0.6) + 4, lerp(y, ly, d * 0.6) + 8);
      ctx.lineTo(x + 2, y + (ly - y) * 0.3);
      ctx.lineTo(lerp(x, rx, d * 0.7) - 3, lerp(y, ry, d * 0.7) + 6);
      ctx.lineTo(lerp(x, rx, d), lerp(y, ry, d));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y + (ly - y) * 0.3);
      ctx.lineTo(lerp(x, rx, d * 0.7) - 3, lerp(y, ry, d * 0.7) + 6);
      ctx.lineTo(lerp(x, rx, d), lerp(y, ry, d));
      ctx.closePath();
      ctx.fill();
    }
  };
  peak([[-20, 150], [40, 96], [90, 120], [150, 70], [210, 112], [262, 88], [320, 130], [380, 82], [440, 106], [500, 64], [580, 120]], 180, '#8a9ac0', '#e8eef8', '#fff0d0');
  peak([[260, 170], [330, 118], [372, 140], [430, 104], [480, 136], [540, 110], [600, 160]], 186, '#5a6a90', '#d8e0f0', '#ffe8c0');
  // the cloud sea below the peaks: soft banks, lit gold on top, blue in their hollows
  for (let i = 0; i < 26; i++) {
    const x = r() * (W + 80) - 40;
    const y = 158 + r() * 36;
    const rw = 40 + r() * 70;
    const rh = 10 + r() * 12;
    const cg = ctx.createLinearGradient(0, y - rh, 0, y + rh);
    cg.addColorStop(0, '#fff4e0');
    cg.addColorStop(0.5, '#f0e4e0');
    cg.addColorStop(1, '#a8b4d0');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, 0, Math.PI, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#e8e4ec';
  ctx.fillRect(0, 190, W, TERRACE - 186);
}

/** The monastery on the ridge behind, right of the gong: whitewashed walls tapering up, a maroon parapet band, rows of
 *  small dark windows with their lintels, a gilded roof ornament catching the sun. */
function monastery(ctx: Ctx, r: R): void {
  const blocks: [number, number, number, number][] = [
    [300, 120, 70, 70], [362, 100, 86, 90], [440, 126, 64, 64], [250, 144, 56, 46], [500, 140, 70, 50],
  ];
  for (const [x, y, bw, bh] of blocks) {
    const taper = bw * 0.06;
    // the wall, lit on the right by the dawn
    const g = ctx.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, '#c8c0c8');
    g.addColorStop(1, '#fff6ec');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y + bh);
    ctx.lineTo(x + taper, y);
    ctx.lineTo(x + bw - taper, y);
    ctx.lineTo(x + bw, y + bh);
    ctx.closePath();
    ctx.fill();
    // the maroon parapet band
    ctx.fillStyle = '#7a2a2a';
    ctx.fillRect(x + taper, y, bw - taper * 2, 8);
    ctx.fillStyle = rgba('#ffb080', 0.35);
    ctx.fillRect(x + bw - taper - 8, y, 8, 8);
    // windows in rows
    for (let wy = y + 16; wy < y + bh - 8; wy += 14) {
      for (let wx = x + 8; wx < x + bw - 10; wx += 13) {
        if (r() < 0.25) continue;
        ctx.fillStyle = '#2a1a1e';
        ctx.fillRect(wx, wy, 5, 7);
        ctx.fillStyle = '#5a2a22';
        ctx.fillRect(wx - 1, wy - 2, 7, 2);
      }
    }
    ctx.strokeStyle = rgba(INK, 0.5);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y + bh);
    ctx.lineTo(x + taper, y);
    ctx.lineTo(x + bw - taper, y);
    ctx.lineTo(x + bw, y + bh);
    ctx.stroke();
  }
  // the gilded roof ornament on the tallest block
  ctx.fillStyle = '#e8b030';
  ctx.beginPath();
  ctx.moveTo(405, 100);
  ctx.lineTo(399, 86);
  ctx.quadraticCurveTo(405, 78, 411, 86);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(403.5, 74, 3, 8);
  // the ridge it stands on, falling away into the cloud
  ctx.fillStyle = '#6a5a6a';
  ctx.beginPath();
  ctx.moveTo(230, 196);
  ctx.quadraticCurveTo(300, 182, 380, 188);
  ctx.quadraticCurveTo(470, 182, 580, 192);
  ctx.lineTo(580, 206);
  ctx.lineTo(230, 206);
  ctx.closePath();
  ctx.fill();
  // mist over its foot
  const mg = ctx.createLinearGradient(0, 180, 0, 212);
  mg.addColorStop(0, rgba('#f4ecf0', 0));
  mg.addColorStop(1, rgba('#f4ecf0', 0.9));
  ctx.fillStyle = mg;
  ctx.fillRect(220, 180, W - 220, 32);
}

/** The terrace and the steps: big worn flagstones, then the steps going down towards us, each a lit tread and a shaded
 *  riser; the brass bowls and butter lamps along the ledge on the left; moss in the cracks. */
function terrace(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: TERRACE, w: W, h: H - TERRACE }, '#a89888', { vary: 0.45, warm: '#d8b898', cool: '#7a7088', seed: 41, strokes: 0.4, strokeAng: 0 });
  texture(ctx, 'stone', (c) => c.rect(0, TERRACE, W, H - TERRACE), { x: 0, y: TERRACE, w: W, h: H - TERRACE }, { scale: 24, alpha: 0.35 });
  // the flagstones' joints on the terrace, running into the distance
  ctx.strokeStyle = rgba('#4a3a3a', 0.4);
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const y = TERRACE + 6 + i * 9;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    for (let x = (i * 37) % 60; x < W; x += 56 + i * 6) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y + 9);
      ctx.stroke();
    }
  }
  // the steps: treads lit by the dawn, risers in shade
  for (let i = 0; i < 4; i++) {
    const y = STEP + i * 14;
    const tg = ctx.createLinearGradient(0, y, 0, y + 5);
    tg.addColorStop(0, '#d8c4b0');
    tg.addColorStop(1, '#b8a898');
    ctx.fillStyle = tg;
    ctx.fillRect(0, y, W, 5);
    ctx.fillStyle = '#86788a';
    ctx.fillRect(0, y + 5, W, 9);
    ctx.fillStyle = rgba('#ffe0b0', 0.4);
    ctx.fillRect(0, y, W, 1);
    // chips and moss along the nosing
    for (let k = 0; k < 14; k++) {
      const x = r() * W;
      ctx.fillStyle = r() < 0.5 ? rgba('#5a7a3a', 0.6) : rgba('#3a2a2a', 0.4);
      ctx.beginPath();
      ctx.ellipse(x, y + 5, 3 + r() * 6, 1.2, 0, 0, TAU);
      ctx.fill();
    }
  }
  // the terrace's front edge
  ctx.fillStyle = rgba('#3a2a30', 0.35);
  ctx.fillRect(0, STEP - 2, W, 2);
}

/** The gong's frame, behind and around it: two thick red posts on stone bases, a painted beam across with upswept
 *  ends, gilded caps, the cords the gong hangs from (the cords' knots live with the gong). */
function frame(ctx: Ctx): void {
  const x0 = GONG.x - GONG.r - 26;
  const x1 = GONG.x + GONG.r + 26;
  const top = GONG.y - GONG.r - 34;
  const foot = TERRACE + 12;
  for (const x of [x0, x1]) {
    groundShadow(ctx, x + 10, foot + 2, 22, 4, 0.5, '#2a1a20');
    // the stone base
    ctx.fillStyle = '#8a7a78';
    ctx.fillRect(x - 14, foot - 12, 28, 14);
    ctx.fillStyle = rgba('#ffe0c0', 0.4);
    ctx.fillRect(x - 14, foot - 12, 28, 2);
    // the post
    const g = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
    g.addColorStop(0, '#5a1410');
    g.addColorStop(0.55, '#a82a1e');
    g.addColorStop(1, '#e8644a');
    ctx.fillStyle = g;
    ctx.fillRect(x - 9, top + 6, 18, foot - 12 - top - 6);
    // gilded bands
    for (const by of [top + 30, foot - 40]) {
      ctx.fillStyle = '#d8a030';
      ctx.fillRect(x - 10, by, 20, 5);
      ctx.fillStyle = rgba('#fff0b0', 0.6);
      ctx.fillRect(x + 4, by, 6, 5);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = CARD_LINE * 0.8;
    ctx.strokeRect(x - 9, top + 6, 18, foot - 12 - top - 6);
  }
  // the beam: a straight painted lintel (blue, green and gold bands, a row of roundels), its ends carved into
  // blocky lotus capitals, and under it a pleated cloth valance in the five colours
  const bx0 = x0 - 22;
  const bx1 = x1 + 22;
  ctx.fillStyle = '#8a2a1e';
  ctx.fillRect(bx0, top, bx1 - bx0, 20);
  for (const [dy, col] of [[3, '#2a6aa8'], [8, '#3a9a5a'], [13, '#d8a030']] as const) {
    ctx.fillStyle = col;
    ctx.fillRect(bx0, top + dy, bx1 - bx0, 4);
  }
  for (let x = bx0 + 10; x < bx1 - 6; x += 18) {
    ctx.fillStyle = '#f0e0c0';
    ctx.beginPath();
    ctx.arc(x, top + 10, 3.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c8301e';
    ctx.beginPath();
    ctx.arc(x, top + 10, 1.6, 0, TAU);
    ctx.fill();
  }
  const sg = ctx.createLinearGradient(0, top, 0, top + 20);
  sg.addColorStop(0, rgba('#fff0d0', 0.3));
  sg.addColorStop(1, rgba('#1a0a10', 0.35));
  ctx.fillStyle = sg;
  ctx.fillRect(bx0, top, bx1 - bx0, 20);
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.strokeRect(bx0, top, bx1 - bx0, 20);
  // the capitals: stepped blocks at the beam's ends
  for (const x of [x0, x1]) {
    ctx.fillStyle = '#d8a030';
    ctx.fillRect(x - 16, top + 20, 32, 6);
    ctx.fillStyle = '#a82a1e';
    ctx.fillRect(x - 12, top + 26, 24, 5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 16, top + 20, 32, 6);
  }
  // the valance: short pleated drops along the beam between the posts
  const vc = ['#2a6ad8', '#f8f4ec', '#d8281e', '#2a9a4a', '#f8c828'];
  for (let x = x0 + 12, i = 0; x < x1 - 12; x += 9, i++) {
    ctx.fillStyle = vc[i % 5];
    ctx.beginPath();
    ctx.moveTo(x, top + 20);
    ctx.lineTo(x + 9, top + 20);
    ctx.lineTo(x + 8, top + 30);
    ctx.lineTo(x + 4.5, top + 33);
    ctx.lineTo(x + 1, top + 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#1a1020', 0.2);
    ctx.fillRect(x + 6, top + 20, 3, 11);
  }
  // a gilded victory banner on top of the beam's middle
  ctx.fillStyle = '#e8b030';
  ctx.beginPath();
  ctx.moveTo(GONG.x - 7, top);
  ctx.lineTo(GONG.x - 6, top - 16);
  ctx.quadraticCurveTo(GONG.x, top - 24, GONG.x + 6, top - 16);
  ctx.lineTo(GONG.x + 7, top);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillRect(GONG.x - 1, top - 30, 2, 8);
  // gilded finials on the posts' tops: little flame-jewels
  for (const x of [x0, x1]) {
    ctx.fillStyle = '#e8b030';
    ctx.beginPath();
    ctx.arc(x, top - 5, 5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** The brass bowls and butter lamps on a stone ledge front left: a row of polished bowls, rims lit, and lamps whose
 *  flames are live. */
const LAMPS = [
  [26, 262],
  [62, 266],
  [100, 262],
  [214, 258],
  [380, 258],
  [540, 258],
] as const;
function ledge(ctx: Ctx): void {
  const ledgePath = (c: Ctx) => {
    c.moveTo(0, 262);
    c.lineTo(150, 258);
    c.lineTo(158, 300);
    c.lineTo(0, 300);
    c.closePath();
  };
  const lg = ctx.createLinearGradient(0, 258, 0, 300);
  lg.addColorStop(0, '#a89890');
  lg.addColorStop(1, '#6a5a62');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ledgePath(ctx);
  ctx.fill();
  texture(ctx, 'stone', ledgePath, { x: 0, y: 258, w: 160, h: 42 }, { scale: 16, alpha: 0.45 });
  // a carved border of little lotus petals along its face
  ctx.strokeStyle = rgba('#3a2a2a', 0.5);
  ctx.lineWidth = 1;
  for (let x = 6; x < 150; x += 10) {
    ctx.beginPath();
    ctx.arc(x, 274, 4, Math.PI, TAU);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 276);
  ctx.lineTo(152, 274);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffe0c0', 0.35);
  ctx.fillRect(0, 258, 152, 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 262);
  ctx.lineTo(150, 258);
  ctx.lineTo(158, 300);
  ctx.stroke();
  const bowl = (x: number, y: number, rr: number, lamp: boolean) => {
    groundShadow(ctx, x + 3, y + 2, rr * 1.1, rr * 0.25, 0.5, '#2a1a10');
    const g = ctx.createLinearGradient(x - rr, 0, x + rr, 0);
    g.addColorStop(0, '#6a4a18');
    g.addColorStop(0.5, '#c8902a');
    g.addColorStop(0.8, '#ffe8a0');
    g.addColorStop(1, '#a8701e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - rr, y - rr * 0.7);
    ctx.quadraticCurveTo(x - rr, y, x - rr * 0.3, y);
    ctx.lineTo(x + rr * 0.3, y);
    ctx.quadraticCurveTo(x + rr, y, x + rr, y - rr * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lamp ? '#f8e8a0' : '#3a2a10';
    ctx.beginPath();
    ctx.ellipse(x, y - rr * 0.7, rr, rr * 0.25, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffe8a0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y - rr * 0.7, rr, rr * 0.25, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(x, y - rr * 0.7, rr, rr * 0.25, 0, 0, TAU);
    ctx.stroke();
  };
  bowl(44, 290, 13, false);
  bowl(84, 292, 11, false);
  bowl(124, 286, 9, false);
  for (const [x, y] of LAMPS) bowl(x, y, x > 160 ? 8 : 6, true);
  // brass bowls set along the first step, polished, each with its lit rim
  for (const [x, rr] of [[262, 9], [324, 11], [440, 10], [500, 9]] as const) bowl(x, 259, rr, false);
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  monastery(ctx, r);
  terrace(ctx, r);
  frame(ctx);
  ledge(ctx);
}

// ——— painted once ———

/** The gong: a bronze disc, a rolled rim, hammered rings round a raised boss with an eight-spoked wheel on it, the dawn
 *  across its face from the right. */
function gongCanvas(): HTMLCanvasElement {
  const R0 = GONG.r;
  const S = R0 * 2 + 8;
  const [c, x] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const g = x.createRadialGradient(cx + R0 * 0.35, cy - R0 * 0.3, R0 * 0.1, cx, cy, R0);
  g.addColorStop(0, '#ffe8a0');
  g.addColorStop(0.35, '#d8a040');
  g.addColorStop(0.8, '#8a5a1e');
  g.addColorStop(1, '#4a2a0e');
  x.fillStyle = g;
  x.beginPath();
  x.arc(cx, cy, R0, 0, TAU);
  x.fill();
  // hammer marks: little dents in rings, each a lit and a dark crescent
  const r = rng(5);
  for (let i = 0; i < 160; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * R0 * 0.9;
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d;
    x.fillStyle = rgba(r() < 0.5 ? '#fff0c0' : '#3a2008', 0.18);
    x.beginPath();
    x.arc(px, py, 2 + r() * 2.5, 0, TAU);
    x.fill();
  }
  // the turned rings
  for (const f of [0.92, 0.72, 0.5]) {
    x.strokeStyle = rgba('#3a2008', 0.45);
    x.lineWidth = 1.4;
    x.beginPath();
    x.arc(cx, cy, R0 * f, 0, TAU);
    x.stroke();
    x.strokeStyle = rgba('#fff0c0', 0.4);
    x.lineWidth = 0.9;
    x.beginPath();
    x.arc(cx, cy, R0 * f - 1.5, -1.2, 0.6);
    x.stroke();
  }
  // the boss and its wheel
  const bg = x.createRadialGradient(cx + 5, cy - 5, 2, cx, cy, R0 * 0.28);
  bg.addColorStop(0, '#fff4c0');
  bg.addColorStop(0.6, '#d8a040');
  bg.addColorStop(1, '#6a3a10');
  x.fillStyle = bg;
  x.beginPath();
  x.arc(cx, cy, R0 * 0.28, 0, TAU);
  x.fill();
  x.strokeStyle = '#5a3008';
  x.lineWidth = 1.6;
  x.beginPath();
  x.arc(cx, cy, R0 * 0.18, 0, TAU);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    x.moveTo(cx + Math.cos(a) * R0 * 0.06, cy + Math.sin(a) * R0 * 0.06);
    x.lineTo(cx + Math.cos(a) * R0 * 0.18, cy + Math.sin(a) * R0 * 0.18);
  }
  x.stroke();
  // the rolled rim
  x.strokeStyle = '#5a3410';
  x.lineWidth = 5;
  x.beginPath();
  x.arc(cx, cy, R0 - 2.5, 0, TAU);
  x.stroke();
  x.strokeStyle = rgba('#ffe8a0', 0.8);
  x.lineWidth = 1.6;
  x.beginPath();
  x.arc(cx, cy, R0 - 3, -1.4, 0.5);
  x.stroke();
  x.strokeStyle = INK;
  x.lineWidth = CARD_LINE;
  x.beginPath();
  x.arc(cx, cy, R0, 0, TAU);
  x.stroke();
  return c;
}

/** The peel's scale: its blade's radius on the card over the skin's. */
const PEEL_K = 34 / PEEL_HEAD.r;
const PEEL: PeelLook = {
  shape: 'round',
  head: ['#f0c48a', '#d9a066', '#8a5a2a'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'grain',
  patternColor: '#7a4a22',
  trail: '#f6cf94',
  seed: 'shockwavepeel',
};

const DAWN: FootLight = {
  key: { from: [0.8, -0.5], lit: '#fff0dc', shade: '#9a8ab0' },
  wash: '#fff8f4',
  bounce: { col: '#d8c0b0', a: 0.25 },
  rims: [{ from: [0.85, -0.4], col: '#ffe0b0', a: 0.9, w: 3.5 }],
};

interface Parts {
  gong: HTMLCanvasElement;
  peel: HTMLCanvasElement;
  feet: { rest: LitFoot; blown: LitFoot; col: HTMLCanvasElement; colB: HTMLCanvasElement }[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const gong = gongCanvas();
  yield;
  // (the peel's skin, shrunk to the size it's drawn at)
  const full = drawPeelSkin(PEEL);
  const [peel, px] = makeCanvas(Math.ceil(full.width * PEEL_K), Math.ceil(full.height * PEEL_K));
  px.drawImage(full, 0, 0, peel.width, peel.height);
  // (the full-size skin's pixels let go now)
  full.width = full.height = 0;
  yield;
  const feet: Parts['feet'] = [];
  const dark = { col: '#4a3a5a', a: 0.28 };
  for (const [i, f] of FEET.entries()) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: 0.1, wiggle: [0.05, -0.05, 0.1, 0, 0.05] }), f.w, { leg: 120, light: DAWN }));
    yield;
    // blown back: toes splayed wide and bent back by the blast
    const blown = legTop(yield* litFootSteps(f.id, pose({ curl: -0.9, wiggle: [0.7, -0.5, 0.6, -0.6, 0.8 - i * 0.1] }), f.w, { leg: 120, light: DAWN }));
    yield;
    feet.push({ rest, blown, col: legColumn(rest, dark), colB: legColumn(blown, dark) });
  }
  return (partsC.v = { gong, peel, feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the live parts ———

/** How hard the sound is hitting at (x) at t: the rings' passing fronts, each a pulse. */
function blastAt(x: number, t: number): number {
  let b = 0;
  for (const r0 of RINGS) {
    const t0 = B.strike + r0;
    const front = (t - t0) * RING_V + GONG.r;
    const d = front - (x - GONG.x);
    if (t > t0 && d > -10) b = Math.max(b, Math.exp(-Math.max(0, d) / 90) * (r0 === 0 ? 1 : 0.7));
  }
  return b;
}

/** The prayer flags: two strings sagging across the sky from the frame's beam to the monastery and off to the right,
 *  each flag a square in the five colours, rippling in the breeze and snapping out when a ring passes. */
const FLAG_COLS = ['#2a6ad8', '#f8f4ec', '#d8281e', '#2a9a4a', '#f8c828'];
function flags(ctx: Ctx, t: number): void {
  for (const [x0, y0, x1, y1, sag, n] of [
    [GONG.x + 90, 60, W + 10, 30, 26, 14],
    [GONG.x + 90, 64, W + 10, 96, 18, 13],
  ] as const) {
    const pt = (u: number) => [lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag] as const;
    ctx.strokeStyle = rgba('#3a2a2a', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const [x, y] = pt(i / 20);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const [x, y] = pt(u);
      const bl = blastAt(x, t);
      const flap = Math.sin(t * w(3) + i * 1.3) * (0.25 + bl * 0.6);
      const fw = 11;
      const fh = 13 * (1 - bl * 0.35);
      const lean = bl * 8 + Math.sin(t * w(2) + i) * 1.5;
      ctx.fillStyle = FLAG_COLS[i % 5];
      ctx.beginPath();
      ctx.moveTo(x - fw / 2, y);
      ctx.lineTo(x + fw / 2, y);
      ctx.lineTo(x + fw / 2 + lean + flap * 4, y + fh);
      ctx.lineTo(x - fw / 2 + lean - flap * 3, y + fh * (1 + flap * 0.1));
      ctx.closePath();
      ctx.fill();
      // its shade fold and a faint printed block
      ctx.fillStyle = rgba('#1a1020', 0.18 + Math.abs(flap) * 0.2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + fw / 2, y);
      ctx.lineTo(x + fw / 2 + lean + flap * 4, y + fh);
      ctx.lineTo(x + lean, y + fh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#1a1020', 0.25);
      ctx.fillRect(x - 3 + lean * 0.5, y + fh * 0.35, 6, fh * 0.3);
    }
  }
}

/** The peel: drawn back to the left, swung into the gong's boss at the strike, rebounding, hanging, drawn back again.
 *  Its handle runs off the left edge (a monk's hands out of the picture). */
function peelAt(t: number): { x: number; y: number; a: number } {
  // its blade's centre relative to the gong's boss: 0 at the strike
  let off: number;
  if (t < B.strike) {
    // (a last little lift at the top of the draw-back, then the swing in)
    off = t < 0.55 ? 70 + 12 * Math.sin((t / 0.55) * Math.PI) : 70 * (1 - sstep(0.55, B.strike, t)) ** 1.6;
  } else {
    const k = t - B.strike;
    const rebound = 34 * Math.sin(Math.min(k, 0.5) * Math.PI) * Math.exp(-k * 1.2);
    // (it rests clear of the gong's face, then draws back off the edge to where the loop starts)
    const rest = 46 * sstep(0.4, 1.2, k);
    off = Math.max(rebound, rest) + 24 * sstep(B.back0, LOOP, t);
  }
  return { x: GONG.x - 26 - off * 1.5, y: GONG.y + 10 + off * 0.5, a: -0.5 - off * 0.006 };
}
function peelDraw(ctx: Ctx, P: Parts, t: number): void {
  const p = peelAt(t);
  // its shadow on the gong's face as it comes close (cast down and right by the dawn's light from the upper right...
  // mostly the occlusion where it meets the bronze)
  const near = 1 - sstep(10, 60, GONG.x - 26 - p.x);
  if (near > 0) {
    const sh = ctx.createRadialGradient(p.x + 8, p.y + 6, 4, p.x + 8, p.y + 6, 42);
    sh.addColorStop(0, rgba('#2a1406', 0.45 * near));
    sh.addColorStop(1, rgba('#2a1406', 0));
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(p.x + 8, p.y + 6, 42, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  // (the skin's handle runs down from its head: turned so it runs off to the lower left)
  ctx.rotate(0.95 + p.a * 0.3);
  ctx.drawImage(P.peel, -PEEL_HEAD.x * PEEL_K, -PEEL_HEAD.y * PEEL_K);
  ctx.restore();
}

/** The gong: shivering after the strike (a quick small scale wobble and a sway on its cords), its face flaring gold
 *  where it was struck, a shimmer of bright rings running over it as it hums. */
function gongDraw(ctx: Ctx, P: Parts, t: number): void {
  const k = t - B.strike;
  const hum = k > 0 ? Math.exp(-k * 1.1) : 0;
  const shiver = hum * Math.sin(k * 60) * 0.04;
  const sway = Math.sin(t * w(1)) * 0.012 + hum * Math.sin(k * 7) * 0.08;
  const top = GONG.y - GONG.r - 12;
  // the cords from the beam
  ctx.strokeStyle = '#c8302a';
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(GONG.x + s * 30, top - 8);
    ctx.lineTo(GONG.x + s * 26 + sway * 60, GONG.y - GONG.r + 10);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(GONG.x + sway * 40, GONG.y);
  ctx.rotate(sway);
  ctx.scale(1 + shiver, 1 - shiver);
  const S = P.gong.width;
  ctx.drawImage(P.gong, -S / 2, -S / 2);
  // a slow sheen sweeping over its face as it sways, always
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sh = Math.sin(t * w(1) + 0.6);
  glowFast(ctx, GONG.r * 0.35 * sh, -GONG.r * 0.3, GONG.r * 0.5, '#fff0c0', 0.18 + 0.1 * sh);
  ctx.restore();
  // the flare and shimmer
  if (hum > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, -10, 4, GONG.r * 0.9, '#ffd070', 0.55 * hum);
    for (let i = 0; i < 3; i++) {
      const ph = (k * 1.6 + i / 3) % 1;
      ctx.strokeStyle = rgba('#fff4c8', 0.6 * hum * (1 - ph));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, GONG.r * (0.2 + ph * 0.75), 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
  // the strike's flash on the boss
  if (k > 0 && k < 0.45) {
    const f = 1 - k / 0.45;
    const cx = GONG.x - 26;
    const cy = GONG.y + 10;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, cx, cy, 70, '#ffd890', 0.8 * f);
    glowFast(ctx, cx, cy, 26, '#ffffff', f);
    ctx.strokeStyle = rgba('#fffbe8', f);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3;
      const r0 = 20 + k * 70;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r0 + 14 + (i % 2) * 10), cy + Math.sin(a) * (r0 + 14 + (i % 2) * 10));
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** The rings of sound: arcs of gold-white light spreading out from the gong to the right, through the air over the
 *  terrace, each a bright crest with a soft glow, fading as they go. */
function rings(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [j, r0] of RINGS.entries()) {
    const k = t - (B.strike + r0);
    if (k <= 0 || k > 1.8) continue;
    const rad = GONG.r + k * RING_V;
    const a = (1 - sstep(0.6, 1.8, k)) * (j === 0 ? 1 : 0.75) * sstep(0, 0.05, k);
    const span = 1.25 - k * 0.25;
    ctx.globalCompositeOperation = 'lighter';
    // (a faint full ring round the gong too, so it reads as spreading from it)
    ctx.strokeStyle = rgba('#ffe8b0', 0.22 * a * (1 - sstep(0, 0.5, k)));
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(GONG.x, GONG.y + 20, rad, rad * 0.86, 0, 0, TAU);
    ctx.stroke();
    for (const [lw, col, al] of [
      [34, '#ffc870', 0.26],
      [16, '#ffe0a0', 0.4],
      [6, '#fff4d8', 0.55],
      [2.4, '#ffffff', 0.95],
    ] as const) {
      ctx.strokeStyle = rgba(col, al * a);
      ctx.lineWidth = lw * (1 - k * 0.25);
      ctx.beginPath();
      ctx.ellipse(GONG.x, GONG.y + 20, rad, rad * 0.86, 0, -span, span);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** Each foot: shuffling, then blown back on its heels as a ring reaches it (a lean back, a slide, toes splayed),
 *  rocking back upright as the hum dies. */
function feetDraw(ctx: Ctx, P: Parts, t: number): void {
  for (let i = FEET.length - 1; i >= 0; i--) {
    const f = FEET[i];
    const p = P.feet[i];
    const bl = blastAt(f.x - f.w * 0.3, t);
    // (the push carried on after the rings pass, easing back by the settle)
    const k = t - B.strike - (f.x - f.w * 0.3 - GONG.x - GONG.r) / RING_V;
    const push = k > 0 ? Math.max(bl, Math.exp(-k * 1.4) * sstep(0, 0.12, k)) * (1 - sstep(B.settle - B.strike - 0.4, B.settle - B.strike + 0.6, k)) : 0;
    const blown = push > 0.25;
    const lf = blown ? p.blown : p.rest;
    const st = {
      tilt: push * 0.18 + Math.sin(t * w(1) + i * 1.9) * 0.022,
      sx: 1 - push * 0.04,
      sy: 1 + push * 0.03,
      lift: 0,
    };
    const dx = push * 22;
    groundShadow(ctx, f.x + 8 + dx, f.y + 2, f.w * 0.56, f.w * 0.1, 0.65, '#2a1a2a');
    drawLegColumn(ctx, lf, blown ? p.colB : p.col, st, f.x + dx, f.y, f.w, 280);
    drawLitFoot(ctx, lf, st, f.x + dx, f.y, f.w);
    // dust skidded off the flags under him as he's pushed
    if (push > 0.3) {
      ctx.fillStyle = rgba('#e8dcd0', 0.4 * push);
      ctx.beginPath();
      ctx.ellipse(f.x - f.w * 0.3 + dx, f.y, 10 + push * 14, 3, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** A soft white disc (the mist's puffs), made once and kept in the card's cache. */
const discC = C.slot<HTMLCanvasElement>();
function softDisc(): HTMLCanvasElement {
  if (discC.v) return discC.v;
  const [c, x] = makeCanvas(64, 64);
  const g = x.createRadialGradient(32, 32, 2.5, 32, 32, 32);
  g.addColorStop(0, rgba('#fbf6f4', 1));
  g.addColorStop(1, rgba('#fbf6f4', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (discC.v = c);
}

/** The mist drifting over the terrace's back edge and pushed along by the rings; the lamps' flames. */
function mist(ctx: Ctx, t: number): void {
  for (let i = 0; i < 7; i++) {
    const ph = (t / LOOP + i / 7) % 1;
    const x = ((hash(i) * W + ph * 120 + blastAt(hash(i) * W, t) * 30) % (W + 100)) - 50;
    const y = TERRACE - 6 + hash(i + 3) * 14;
    const rr = 50 + hash(i + 5) * 40;
    ctx.globalAlpha = 0.5 * Math.sin(ph * Math.PI);
    ctx.drawImage(softDisc(), x - rr, y - rr * 0.25, rr * 2, rr * 0.5);
  }
  ctx.globalAlpha = 1;
  // the butter lamps' flames, flickering, leaning away when the sound passes
  for (const [i, [x, y]] of LAMPS.entries()) {
    const bl = blastAt(x + 200, t) * 0.4;
    const fl = 1 + Math.sin(t * w(9) + i * 2) * 0.12;
    const top = y - 10 - 9 * fl;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - 12, 16, '#ffb040', 0.55);
    ctx.restore();
    ctx.fillStyle = '#ffd060';
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 9);
    ctx.quadraticCurveTo(x - 3 + bl * 6, top + 4, x + bl * 8, top);
    ctx.quadraticCurveTo(x + 3 + bl * 6, top + 4, x + 3, y - 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.ellipse(x + bl * 3, y - 11, 1.4, 3, 0, 0, TAU);
    ctx.fill();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  flags(ctx, t);
  mist(ctx, t);
  feetDraw(ctx, P, t);
  gongDraw(ctx, P, t);
  peelDraw(ctx, P, t);
  rings(ctx, t);
}

export const SHOCKWAVE_CARD: CardSceneSpec = {
  id: 'shockwave',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 150, r: 130 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e8', 0.03, { warm: '#ffc890', cool: '#6a7ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.35, '#2a1a2a', 0.5),
};

registerCardScene(SHOCKWAVE_CARD, (k) => {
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
