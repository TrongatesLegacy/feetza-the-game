// Freeze Frame's card (Legendary: full art, layered, tilting): the stuck reel (batch 5's concept gate, F3). From the
// dark stalls of an old picture palace we look up at the screen, framed by a gilded proscenium, red velvet curtains
// drawn back and the ornate edge of the ceiling; the projector's beam pours over our heads through the smoke. On the
// screen a black-and-white film: a stampede of feet thundering towards us across a dusty plain. A giant peel slams
// down among them, the projector rattles and the film sticks: one frame, held, every foot frozen mid-stride (the
// Peel Slam freezes them all); the frame blisters in the lamp's heat, an amber hole bubbling open with a rolling brown
// edge, its glow on the audience; then a thump from the box behind us (the projectionist's kick), the frame rolls and
// the stampede runs on. The stalls below: velvet seat backs in rows, the audience's feet in silhouette against the
// screen, popcorn, the exit sign's green glow.
//
// Far to near: the hall (the ceiling's edge, the walls and their sconces, the proscenium, the curtains, the stage),
// the stalls (0.3); live: the film on the screen, the beam, the screen's light on the stalls.

import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { drape } from '../../art/scene/props';
import { rimLit } from '../../art/scene/burn';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('freeze');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A number from 0 to 1 for an integer (a film frame's grain, scratches, flicker). */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The screen (the picture's own frame) and the proscenium round it. */
const SCR = { x: 128, y: 100, w: 304, h: 168 };
const PRO = { x: 96, y: 78, w: 368, h: 214 };
/** The stage's front edge and the stalls below it. */
const STAGE = 300;

/** The beats (seconds): the slam, the film sticking, the burn, the kick, the roll. */
const T = {
  slam0: 2.1,
  slam: 2.32,
  stick: 2.5,
  burn0: 3.15,
  kick: 5.35,
  roll1: 5.8,
};
/** The film's own clock: running, held while it's stuck (3 s), running again; a whole number of stampede cycles a
 *  loop, so it's seamless. */
const STAMPEDE = 2.5;
const filmT = (t: number) => t - Math.min(3, Math.max(0, t - T.stick));

// ——— the hall ———

/** The ceiling's edge over the proscenium: a coffered soffit in shadow, a gilded frieze of acanthus and egg-and-dart,
 *  caught by the beam's spill. */
function ceiling(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, 80);
  g.addColorStop(0, '#0e0a10');
  g.addColorStop(1, '#22161a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 80);
  // coffers: recessed panels in perspective, rimmed in gold
  for (let i = 0; i < 7; i++) {
    const x0 = -20 + i * 88;
    ctx.fillStyle = '#160e12';
    ctx.fillRect(x0 + 10, 6, 70, 30);
    ctx.strokeStyle = rgba('#8a6a3a', 0.5);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 + 10, 6, 70, 30);
    ctx.fillStyle = rgba('#d8b060', 0.12);
    ctx.fillRect(x0 + 12, 8, 66, 2);
    // a rosette in each
    ctx.fillStyle = rgba('#b8904a', 0.45);
    ctx.beginPath();
    ctx.arc(x0 + 45, 21, 5, 0, TAU);
    ctx.fill();
  }
  // the frieze: a gilded band with its ornament, lit along its lower edge
  frieze(ctx, r, 42, 30);
}

/** A gilded band: dark gold ground, ornament in relief (lit top-left, a shadow bottom-right), a beaded edge. */
function frieze(ctx: Ctx, r: R, y: number, h: number): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#6a4a1e');
  g.addColorStop(0.45, '#c89a48');
  g.addColorStop(0.6, '#a87a32');
  g.addColorStop(1, '#4a3014');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, h);
  // acanthus scrolls: C-curves in relief
  for (let x = 6; x < W; x += 28) {
    for (const [col, dx, dy] of [
      ['#2a1a08', 1, 1],
      ['#ffe0a0', -0.6, -0.6],
      ['#d0a050', 0, 0],
    ] as [string, number, number][]) {
      ctx.strokeStyle = rgba(col, col === '#d0a050' ? 0.9 : 0.6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 7 + dx, y + h / 2 + dy, 6, Math.PI * 0.2, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 19 + dx, y + h / 2 + dy, 6, Math.PI * 1.2, Math.PI * 2.5);
      ctx.stroke();
    }
  }
  // the beads along its edges
  for (const by of [y + 2, y + h - 2]) {
    for (let x = 2; x < W; x += 5) {
      ctx.fillStyle = '#3a2410';
      ctx.beginPath();
      ctx.arc(x + 0.6, by + 0.6, 1.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f0c870';
      ctx.beginPath();
      ctx.arc(x, by, 1.4, 0, TAU);
      ctx.fill();
    }
  }
  void r;
}

/** The side walls: dark damask panels between fluted pilasters, a warm sconce on each (its pool on the wall), and the
 *  exit sign low on the left. */
function walls(ctx: Ctx): void {
  for (const [x0, x1] of [
    [0, PRO.x],
    [PRO.x + PRO.w, W],
  ]) {
    const g = ctx.createLinearGradient(0, 70, 0, H);
    g.addColorStop(0, '#2a141a');
    g.addColorStop(1, '#120a0e');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 72, x1 - x0, H - 72);
    // damask: a faint repeat of diamonds
    ctx.strokeStyle = rgba('#5a2a30', 0.35);
    ctx.lineWidth = 1;
    for (let y = 90; y < 420; y += 22) {
      for (let x = x0 + 8; x < x1; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 6, y + 9);
        ctx.lineTo(x, y + 18);
        ctx.lineTo(x - 6, y + 9);
        ctx.closePath();
        ctx.stroke();
      }
    }
    // a fluted pilaster at the proscenium's side, gilded capital
    const px = x0 === 0 ? PRO.x - 26 : PRO.x + PRO.w + 4;
    const pg = ctx.createLinearGradient(px, 0, px + 22, 0);
    pg.addColorStop(0, '#2a1a14');
    pg.addColorStop(0.4, '#5a3a24');
    pg.addColorStop(1, '#1a100c');
    ctx.fillStyle = pg;
    ctx.fillRect(px, 80, 22, STAGE - 60);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = rgba('#0a0606', 0.5);
      ctx.fillRect(px + 3 + i * 5, 96, 1.5, STAGE - 90);
    }
    ctx.fillStyle = '#b88a3a';
    ctx.fillRect(px - 3, 80, 28, 8);
    ctx.fillStyle = '#f0c870';
    ctx.fillRect(px - 3, 80, 28, 1.5);
  }
  // the sconces: a frosted shade glowing warm, its pool on the wall above and below
  for (const sx of [44, W - 44]) {
    const sy = 196;
    softly(ctx, { x: sx - 70, y: sy - 90, w: 140, h: 180 }, (c) => {
      const g = c.createRadialGradient(sx, sy - 6, 2, sx, sy - 6, 70);
      g.addColorStop(0, rgba('#ffb860', 0.55));
      g.addColorStop(1, rgba('#ff9040', 0));
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(sx, sy - 10, 46, 80, 0, 0, TAU);
      c.fill();
    }, 0.3);
    ctx.fillStyle = '#5a3a18';
    ctx.fillRect(sx - 2, sy + 6, 4, 12);
    const sg = ctx.createLinearGradient(0, sy - 12, 0, sy + 6);
    sg.addColorStop(0, '#fff0c8');
    sg.addColorStop(1, '#ffb860');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy + 6);
    ctx.lineTo(sx - 5, sy - 12);
    ctx.lineTo(sx + 5, sy - 12);
    ctx.lineTo(sx + 9, sy + 6);
    ctx.closePath();
    ctx.fill();
    glowFast(ctx, sx, sy - 3, 26, '#ffb060', 0.35);
  }
  // the exit sign, low on the left wall: green glass, its glow on the wall
  const ex = 18;
  const ey = 262;
  glowFast(ctx, ex + 24, ey + 8, 44, '#3aff8a', 0.25);
  ctx.fillStyle = '#0a2a14';
  ctx.fillRect(ex - 2, ey - 2, 52, 20);
  ctx.fillStyle = '#4af09a';
  ctx.fillRect(ex, ey, 48, 16);
  ctx.fillStyle = '#eafff2';
  ctx.font = '700 12px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', ex + 24, ey + 8.5);
}

/** The proscenium: a gilded frame round the screen (moulded: a lit top-left, a dark bottom-right), the velvet
 *  curtains drawn back to its sides with gold tie-backs, a swagged valance across its top, the stage below. */
function proscenium(ctx: Ctx, r: R): void {
  // the dark behind the screen (the stage's depth)
  ctx.fillStyle = '#060406';
  ctx.fillRect(PRO.x, PRO.y, PRO.w, PRO.h);
  // the stage: its boards in perspective, its front edge, the footlights' little glows
  const sg = ctx.createLinearGradient(0, SCR.y + SCR.h, 0, STAGE);
  sg.addColorStop(0, '#1a0e0a');
  sg.addColorStop(1, '#3a2014');
  ctx.fillStyle = sg;
  ctx.fillRect(PRO.x - 30, SCR.y + SCR.h + 6, PRO.w + 60, STAGE - SCR.y - SCR.h - 6);
  for (let i = 0; i < 12; i++) {
    const x = PRO.x - 30 + i * ((PRO.w + 60) / 11);
    ctx.strokeStyle = rgba('#0a0604', 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lerp(x, W / 2, 0.2), SCR.y + SCR.h + 6);
    ctx.lineTo(x, STAGE);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a2a18';
  ctx.fillRect(PRO.x - 40, STAGE - 6, PRO.w + 80, 10);
  ctx.fillStyle = '#b88a3a';
  ctx.fillRect(PRO.x - 40, STAGE - 6, PRO.w + 80, 2);
  // the curtains: red velvet, drawn back, gathered at the tie-backs
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? PRO.x : SCR.x + SCR.w - 8;
    const x1 = side < 0 ? SCR.x + 8 : PRO.x + PRO.w;
    const tieY = 210;
    const path = (c: Ctx) => {
      c.beginPath();
      if (side < 0) {
        c.moveTo(x0, PRO.y);
        c.lineTo(x1 + 22, PRO.y);
        c.quadraticCurveTo(x1 + 6, tieY - 40, x1 - 6, tieY);
        c.quadraticCurveTo(x1 + 4, tieY + 50, x1 + 14, STAGE + 2);
        c.lineTo(x0, STAGE + 2);
      } else {
        c.moveTo(x1, PRO.y);
        c.lineTo(x0 - 22, PRO.y);
        c.quadraticCurveTo(x0 - 6, tieY - 40, x0 + 6, tieY);
        c.quadraticCurveTo(x0 - 4, tieY + 50, x0 - 14, STAGE + 2);
        c.lineTo(x1, STAGE + 2);
      }
      c.closePath();
    };
    drape(ctx, path, { x: Math.min(x0, x1) - 24, y: PRO.y, w: Math.abs(x1 - x0) + 48, h: STAGE - PRO.y + 4 }, '#8a1420', { fold: 9, depth: 0.9, phase: side, gather: [side < 0 ? x1 - 6 : x0 + 6, tieY, 0.7] });
    // the velvet's sheen down its folds (the screen's light from the side) and the tie-back
    const tx = side < 0 ? x1 - 4 : x0 + 4;
    ctx.fillStyle = '#c89a40';
    ctx.beginPath();
    ctx.ellipse(tx, tieY, 9, 4, side * 0.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#f0d080';
    ctx.lineWidth = 1;
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = rgba('#d8b060', 0.8);
      ctx.beginPath();
      ctx.moveTo(tx + side * 2, tieY + 3);
      ctx.lineTo(tx + side * (2 + i * 1.5), tieY + 16 + i);
      ctx.stroke();
    }
  }
  // the valance: swags of velvet across the top, gold fringe
  for (let i = 0; i < 4; i++) {
    const sx0 = PRO.x + (i * PRO.w) / 4;
    const sx1 = sx0 + PRO.w / 4;
    const path = (c: Ctx) => {
      c.beginPath();
      c.moveTo(sx0 - 4, PRO.y - 2);
      c.lineTo(sx1 + 4, PRO.y - 2);
      c.quadraticCurveTo((sx0 + sx1) / 2, PRO.y + 46, sx0 - 4, PRO.y - 2);
      c.closePath();
    };
    drape(ctx, path, { x: sx0 - 6, y: PRO.y - 4, w: sx1 - sx0 + 12, h: 40 }, '#7a1018', { fold: 7, depth: 0.8, phase: i });
    ctx.strokeStyle = '#d8a848';
    ctx.lineWidth = 3;
    ctx.setLineDash([1.5, 1.5]);
    ctx.beginPath();
    ctx.moveTo(sx0, PRO.y + 1);
    ctx.quadraticCurveTo((sx0 + sx1) / 2, PRO.y + 42, sx1, PRO.y + 1);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // the gilded frame: a moulding all round, lit top-left
  const fr = 9;
  for (const [x, y, ww, hh, lit] of [
    [PRO.x - fr, PRO.y - fr, PRO.w + fr * 2, fr, 1],
    [PRO.x - fr, PRO.y, fr, PRO.h - 8, 0.8],
    [PRO.x + PRO.w, PRO.y, fr, PRO.h - 8, 0.3],
  ] as [number, number, number, number, number][]) {
    const g = ww > hh ? ctx.createLinearGradient(0, y, 0, y + hh) : ctx.createLinearGradient(x, 0, x + ww, 0);
    g.addColorStop(0, mix('#5a3a14', '#f0c870', lit));
    g.addColorStop(0.5, mix('#4a3010', '#c89a48', lit));
    g.addColorStop(1, '#2a1a08');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, ww, hh);
  }
  // a cartouche at the top of the arch: a shield of gold with a peel on it
  const cx = W / 2;
  const cy = PRO.y - 6;
  ctx.fillStyle = '#3a2410';
  ctx.beginPath();
  ctx.ellipse(cx + 1, cy + 1, 22, 13, 0, 0, TAU);
  ctx.fill();
  const cg = ctx.createRadialGradient(cx - 6, cy - 5, 2, cx, cy, 22);
  cg.addColorStop(0, '#ffe8a8');
  cg.addColorStop(0.6, '#c89a48');
  cg.addColorStop(1, '#6a4a1e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 21, 12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5a3a14';
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 5, 0, TAU);
  ctx.fill();
  ctx.fillRect(cx - 1.2, cy + 2, 2.4, 8);
  void r;
}

// ——— the stalls ———

/** The rows of seats, far (just under the stage) to near (the card's foot): y of each row's seat-back tops, its scale. */
const ROWS: [number, number][] = [
  [318, 0.42],
  [334, 0.5],
  [354, 0.6],
  [380, 0.72],
  [414, 0.88],
  [458, 1.06],
  [516, 1.3],
  [590, 1.6],
];

/** Who's sitting where: a row, a seat across it (0…1), a foot's id. Silhouettes against the screen. */
const AUDIENCE: [number, number, string][] = [
  [0, 0.3, 'sandy'],
  [0, 0.62, 'harold'],
  [1, 0.18, 'bob'],
  [1, 0.5, 'tina'],
  [1, 0.78, 'patty'],
  [2, 0.36, 'clara'],
  [2, 0.66, 'bob'],
  [3, 0.12, 'harold'],
  [3, 0.46, 'sandy'],
  [3, 0.86, 'bob'],
  [4, 0.28, 'patty'],
  [4, 0.7, 'tina'],
  [5, 0.08, 'bob'],
  [5, 0.9, 'clara'],
  [6, 0.2, 'bob'],
  [6, 0.84, 'harold'],
];
const AUD_IDS = ['sandy', 'harold', 'bob', 'tina', 'patty', 'clara'];

/** A row's seat backs: red velvet, rounded tops, the screen's cold light on their top edges, the dark between. */
function seatRow(ctx: Ctx, y: number, s: number, lit: string): void {
  const sw = 40 * s;
  const sh = 46 * s;
  const n = Math.ceil(W / sw) + 2;
  const off = (y * 0.37) % sw;
  for (let i = -1; i < n; i++) {
    const x = i * sw - off;
    // (the row curves a little: the ends nearer)
    const dy = ((x - W / 2) / W) ** 2 * 18 * s;
    const top = y + dy;
    const p = new Path2D();
    p.moveTo(x + sw * 0.08, top + sh);
    p.lineTo(x + sw * 0.08, top + sh * 0.22);
    p.quadraticCurveTo(x + sw * 0.08, top, x + sw * 0.5, top);
    p.quadraticCurveTo(x + sw * 0.92, top, x + sw * 0.92, top + sh * 0.22);
    p.lineTo(x + sw * 0.92, top + sh);
    p.closePath();
    const g = ctx.createLinearGradient(0, top, 0, top + sh);
    g.addColorStop(0, '#6a1420');
    g.addColorStop(0.3, '#4a0c16');
    g.addColorStop(1, '#14060a');
    ctx.fillStyle = g;
    ctx.fill(p);
    // the velvet's nap catching the screen's light along the top, the piping
    ctx.strokeStyle = rgba(lit, 0.45);
    ctx.lineWidth = Math.max(0.8, 1.6 * s);
    ctx.beginPath();
    ctx.moveTo(x + sw * 0.12, top + sh * 0.2);
    ctx.quadraticCurveTo(x + sw * 0.12, top + 1, x + sw * 0.5, top + 1);
    ctx.quadraticCurveTo(x + sw * 0.88, top + 1, x + sw * 0.88, top + sh * 0.2);
    ctx.stroke();
    // a brass seat number plate
    ctx.fillStyle = rgba('#c89a48', 0.6);
    ctx.fillRect(x + sw * 0.42, top + sh * 0.12, sw * 0.16, Math.max(1, sh * 0.06));
  }
}

/** A popcorn bucket: red and white stripes, popcorn heaped over its rim, the screen's light on it. */
function popcorn(ctx: Ctx, r: R, x: number, y: number, s: number): void {
  const bw = 16 * s;
  const bh = 20 * s;
  ctx.save();
  const p = new Path2D();
  p.moveTo(x - bw / 2, y - bh);
  p.lineTo(x + bw / 2, y - bh);
  p.lineTo(x + bw * 0.38, y);
  p.lineTo(x - bw * 0.38, y);
  p.closePath();
  ctx.clip(p);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#e8e0d8' : '#c8202a';
    ctx.fillRect(x - bw / 2 + (i * bw) / 6, y - bh, bw / 6 + 0.5, bh);
  }
  const g = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
  g.addColorStop(0, rgba('#000000', 0.55));
  g.addColorStop(0.5, rgba('#000000', 0.1));
  g.addColorStop(1, rgba('#000000', 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(x - bw, y - bh, bw * 2, bh);
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    const px = x + (r() - 0.5) * bw * 0.9;
    const py = y - bh - r() * 6 * s;
    ctx.fillStyle = r() < 0.5 ? '#fff0c0' : '#e8c878';
    ctx.beginPath();
    ctx.arc(px, py, (2 + r() * 1.6) * s, 0, TAU);
    ctx.fill();
  }
}

// ——— the feet ———

/** The film's feet: grey, flat and contrasty, as an old film stock shows them. */
const FILM_LIGHT: FootLight = {
  key: { from: [-0.5, -1], lit: '#ffffff', shade: '#9a9a9a' },
  rims: [{ from: [-0.5, -1], col: '#ffffff', a: 0.4, w: 2 }],
  fade: [300, 230],
};
/** The audience in silhouette: dark, a cold rim off the screen above them. */
const AUD_LIGHT: FootLight = { wash: '#1a1014', fade: [230, 190] };
const FILM_IDS = ['bob', 'sandy', 'gymbro', 'patty'];

interface Parts {
  film: HTMLCanvasElement[];
  /** The film feet's sole point (all four painted alike at FILM_W). */
  filmFoot: { k: number; ox: number; oy: number };
  peel: HTMLCanvasElement;
  grain: HTMLCanvasElement;
  dust: HTMLCanvasElement;
  /** The plain the stampede crosses (the film's background, grey). */
  plain: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();

const PEEL: PeelLook = {
  shape: 'round',
  head: ['#f0f0f0', '#a8a8a8', '#484848'],
  handle: ['#c8c8c8', '#585858'],
  pattern: 'grain',
  patternColor: '#585858',
  trail: '#ffffff',
  seed: 'freezepeel',
};

/** Grey a foot: its own painting through a greyscale and a contrast lift, kept in its silhouette. */
function grey(f: LitFoot): HTMLCanvasElement {
  const [c, x] = makeCanvas(f.canvas.width, f.canvas.height);
  x.filter = 'grayscale(1) contrast(1.6) brightness(1.02)';
  x.drawImage(f.canvas, 0, 0);
  return c;
}

/** A foot in silhouette: filled dark, a cold rim along its top from the screen. */
function silhouette(f: LitFoot): LitFoot {
  const [c, x] = makeCanvas(f.canvas.width, f.canvas.height);
  x.drawImage(f.canvas, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#140c12';
  x.fillRect(0, 0, c.width, c.height);
  // (backlit by the screen beyond them: a cold rim all round their outline, strongest on top)
  const lit = rimLit(c, [
    { from: [0, -1], col: '#d8e4ff', a: 0.95, w: 2.2, soft: 0.8 },
    { from: [-1, 0.3], col: '#b8c8f4', a: 0.7, w: 1.8, soft: 0.8 },
    { from: [1, 0.3], col: '#b8c8f4', a: 0.7, w: 1.8, soft: 0.8 },
  ]) as HTMLCanvasElement;
  return { ...f, canvas: lit };
}

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const film: HTMLCanvasElement[] = [];
  const lits: LitFoot[] = [];
  for (const id of FILM_IDS) {
    const f = yield* litFootSteps(id, pose({ curl: 0.15 }), FILM_W, { leg: 140, light: FILM_LIGHT });
    lits.push(f);
    yield;
    film.push(grey(f));
    yield;
  }
  const src = drawPeelSkin(PEEL);
  const [peel, px] = makeCanvas(Math.round(src.width * PEEL_S), Math.round(src.height * PEEL_S));
  px.filter = 'grayscale(1) contrast(1.2)';
  px.drawImage(src, 0, 0, peel.width, peel.height);
  yield;
  const grain = grainCanvas();
  yield;
  const dust = dustCanvas();
  yield;
  const plain = plainCanvas();
  const filmFoot = { k: lits[0].k, ox: lits[0].ox, oy: lits[0].oy };
  return (partsC.v = { film, filmFoot, peel, grain, dust, plain });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** The film's peel, drawn at this scale (its head 74 units across on the screen). */
const PEEL_S = 0.55;
const FILM_W = 70;
const AUD_W = 64;

/** Film grain: a tile of speckle, light and dark, drawn at a new offset each frame. */
function grainCanvas(): HTMLCanvasElement {
  const S = 96;
  const [c, x] = makeCanvas(S, S);
  const img = x.createImageData(S, S);
  const r = rng(71);
  for (let i = 0; i < S * S; i++) {
    const v = r();
    const p = i * 4;
    const on = v < 0.06 || v > 0.94;
    img.data[p] = img.data[p + 1] = img.data[p + 2] = v < 0.5 ? 0 : 255;
    img.data[p + 3] = on ? 120 : 0;
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** A soft dust puff (grey), for the stampede's dust and the slam's cloud. */
function dustCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(48, 48);
  const g = x.createRadialGradient(24, 24, 2, 24, 24, 24);
  g.addColorStop(0, rgba('#d8d8d8', 0.85));
  g.addColorStop(0.6, rgba('#b8b8b8', 0.4));
  g.addColorStop(1, rgba('#a0a0a0', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return c;
}

/** The film's plain: a pale sky, far mesas, the dusty ground running to them in perspective, in greys. */
function plainCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(SCR.w, SCR.h);
  const hz = SCR.h * 0.42;
  const sg = x.createLinearGradient(0, 0, 0, hz);
  sg.addColorStop(0, '#9a9a9a');
  sg.addColorStop(1, '#e0e0e0');
  x.fillStyle = sg;
  x.fillRect(0, 0, SCR.w, hz + 1);
  // far mesas
  x.fillStyle = '#7a7a7a';
  x.beginPath();
  x.moveTo(0, hz);
  for (const [px, py] of [
    [0, hz - 8],
    [30, hz - 10],
    [40, hz - 22],
    [80, hz - 22],
    [92, hz - 8],
    [180, hz - 6],
    [200, hz - 18],
    [250, hz - 18],
    [262, hz - 5],
    [304, hz - 7],
    [304, hz],
  ] as [number, number][])
    x.lineTo(px, py);
  x.closePath();
  x.fill();
  // the ground: grey, darker near, furrows running to the horizon
  const gg = x.createLinearGradient(0, hz, 0, SCR.h);
  gg.addColorStop(0, '#d0d0d0');
  gg.addColorStop(1, '#8a8a8a');
  x.fillStyle = gg;
  x.fillRect(0, hz, SCR.w, SCR.h - hz);
  x.strokeStyle = rgba('#3a3a3a', 0.35);
  x.lineWidth = 1;
  for (let i = -10; i <= 10; i++) {
    x.beginPath();
    x.moveTo(SCR.w / 2 + i * 4, hz);
    x.lineTo(SCR.w / 2 + i * 60, SCR.h);
    x.stroke();
  }
  const r = rng(29);
  for (let i = 0; i < 60; i++) {
    const y = hz + r() ** 1.6 * (SCR.h - hz);
    const k = (y - hz) / (SCR.h - hz);
    x.fillStyle = rgba(r() < 0.5 ? '#ffffff' : '#2a2a2a', 0.25);
    x.beginPath();
    x.ellipse(r() * SCR.w, y, 2 + k * 8, 0.6 + k * 2, 0, 0, TAU);
    x.fill();
  }
  return c;
}

// ——— the film ———

/** The stampede at film time ft: nine feet running at us from the horizon on their own lanes, bounding (whole strides
 *  a cycle), dust kicked up behind them; far ones small and pale in the dust. Drawn in the screen's own frame. */
function stampede(x: Ctx, P: Parts, ft: number): void {
  const hz = SCR.h * 0.42;
  const items: { z: number; draw: () => void }[] = [];
  for (let i = 0; i < 14; i++) {
    const u = (ft / STAMPEDE + i / 14 + hash(i) * 0.03) % 1;
    const z = lerp(7, 1.15, u ** 1.2);
    const lane = (hash(i + 7) - 0.5) * 2.4;
    const fx = SCR.w / 2 + (lane * SCR.w * 0.5) / z;
    const fy = hz + (SCR.h * 0.66) / z + 14 / z;
    const s = 2.1 / z;
    const stride = Math.abs(Math.sin((ft / STAMPEDE) * TAU * 5 + i * 1.7));
    const a = sat(u * 8) * (1 - sstep(0.9, 1, u));
    items.push({
      z,
      draw: () => {
        if (a <= 0) return;
        // (its shadow on the plain under it, then the dust it kicks up)
        x.globalAlpha = a * 0.55;
        x.fillStyle = '#1a1a1a';
        x.beginPath();
        x.ellipse(fx + 4 * s, fy + 2 * s, FILM_W * s * 0.42, 4 * s, 0, 0, TAU);
        x.fill();
        x.globalAlpha = a * 0.7;
        const dr = 34 * s;
        x.drawImage(P.dust, fx - dr * 1.2, fy - dr * 0.9, dr * 2.4, dr * 1.4);
        x.globalAlpha = a;
        const img = P.film[i % P.film.length];
        drawLitFoot(x, { canvas: img, ...P.filmFoot }, { tilt: Math.sin(i + (ft / STAMPEDE) * TAU * 2) * 0.06, lift: 0, sx: 1 - stride * 0.04, sy: 1 + stride * 0.05 }, fx, fy - stride * 9 * s, FILM_W * s, FILM_W);
        x.globalAlpha = 1;
      },
    });
  }
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.draw();
}

/** The film's frame at film time ft (and the slam at real time t): the plain, the stampede, the peel coming down and
 *  its dust ring. */
function filmFrame(x: Ctx, P: Parts, ft: number, t: number): void {
  x.drawImage(P.plain, 0, 0);
  stampede(x, P, ft);
  // the peel slamming down among them
  if (t > T.slam0 && t < T.roll1 + 0.2) {
    const k = sstep(T.slam0, T.slam, Math.min(t, T.stick));
    const px = SCR.w * 0.56;
    const py = lerp(-60, SCR.h * 0.6, k);
    if (t >= T.slam) {
      // its dust ring and the cloud thrown up
      const d = sat((Math.min(t, T.stick) - T.slam) / 0.25);
      x.globalAlpha = 0.85;
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * TAU;
        const rr = 20 + d * 46;
        x.drawImage(P.dust, px + Math.cos(a) * rr - 16, SCR.h * 0.7 + Math.sin(a) * rr * 0.3 - 14, 32, 26);
      }
      x.globalAlpha = 1;
      x.strokeStyle = rgba('#ffffff', 0.7 * (1 - d * 0.6));
      x.lineWidth = 2;
      x.beginPath();
      x.ellipse(px, SCR.h * 0.72, 24 + d * 60, 6 + d * 14, 0, 0, TAU);
      x.stroke();
    }
    x.save();
    x.translate(px, py);
    x.rotate(-0.12);
    x.drawImage(P.peel, -PEEL_HEAD.x * PEEL_S, -PEEL_HEAD.y * PEEL_S - 120 * PEEL_S);
    x.restore();
  }
}

/** The film's look over a frame: grain, a scratch or two, the gate's soft dark corners, the flicker (`flick`: the
 *  projector's frame, which goes on turning while the film's stuck in the gate: the lamp still flickers through the
 *  shutter and the frame line's shadow still trembles; the frame itself, its grain and its scratch, held). */
function filmLook(x: Ctx, P: Parts, frame: number, stuck: boolean, flick = frame): void {
  const h = hash(frame);
  const hf = hash(flick);
  const ox = Math.floor(h * 96);
  const oy = Math.floor(hash(frame + 3) * 96);
  x.save();
  x.globalAlpha = 0.5;
  for (let gx = -ox; gx < SCR.w; gx += 96) for (let gy = -oy; gy < SCR.h; gy += 96) x.drawImage(P.grain, gx, gy);
  x.globalAlpha = 1;
  if (stuck) {
    // (stuck in the gate: one scratch burnt into the held frame, and the frame line's shadow trembling at its top)
    x.strokeStyle = rgba('#f8f8f8', 0.5);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(SCR.w * 0.63, 0);
    x.lineTo(SCR.w * 0.635, SCR.h);
    x.stroke();
    x.fillStyle = rgba('#000000', 0.7);
    x.fillRect(0, 0, SCR.w, 3 + hf * 3);
  } else {
    for (let j = 0; j < 2; j++) {
      if (hash(frame * 3 + j) < 0.45) continue;
      const sx = hash(frame * 7 + j) * SCR.w;
      x.strokeStyle = rgba(j ? '#ffffff' : '#1a1a1a', 0.45);
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(sx, 0);
      x.lineTo(sx + (hash(frame + j) - 0.5) * 4, SCR.h);
      x.stroke();
    }
  }
  const vg = x.createRadialGradient(SCR.w / 2, SCR.h / 2, SCR.h * 0.35, SCR.w / 2, SCR.h / 2, SCR.w * 0.62);
  vg.addColorStop(0, rgba('#000000', 0));
  vg.addColorStop(1, rgba('#000000', 0.5));
  x.fillStyle = vg;
  x.fillRect(0, 0, SCR.w, SCR.h);
  // the flicker: the lamp through the shutter, a frame brighter or darker
  x.fillStyle = rgba(hf < 0.5 ? '#000000' : '#ffffff', 0.05 + hf * 0.04);
  x.fillRect(0, 0, SCR.w, SCR.h);
  x.restore();
}

/** Before it burns through (live): the held frame browning in the lamp's heat where the holes will open, a scorch
 *  spreading and darkening, breathing with the flicker, handing over to the burn's own scorch as it starts. */
function scorch(x: Ctx, t: number): void {
  const k = sstep(T.stick + 0.05, T.stick + 0.45, t) * (1 - sstep(T.burn0 + 0.05, T.burn0 + 0.45, t));
  if (k <= 0.01) return;
  const grow = sstep(T.stick + 0.05, T.burn0 + 0.3, t);
  for (const [hx, hy, delay] of [
    [SCR.w * 0.3, SCR.h * 0.36, 0],
    [SCR.w * 0.74, SCR.h * 0.58, 0.3],
  ] as const) {
    const g2 = sat(grow - delay);
    if (g2 <= 0) continue;
    const rr = 8 + g2 * 26;
    const wob = 1 + 0.08 * Math.sin(t * 23 + hx);
    const g = x.createRadialGradient(hx, hy, 0, hx, hy, rr * wob);
    g.addColorStop(0, rgba('#6a3a14', 0.8 * k * Math.sqrt(g2)));
    g.addColorStop(0.45, rgba('#8a5a28', 0.5 * k * Math.sqrt(g2)));
    g.addColorStop(1, rgba('#8a5a28', 0));
    x.fillStyle = g;
    x.beginPath();
    x.arc(hx, hy, rr * wob, 0, TAU);
    x.fill();
  }
}

/** The burn: the stuck frame blistering in the lamp's heat. Two holes bubbling open and joining, each a white-hot
 *  centre (the lamp's light straight through), an amber ring, a rolling brown edge with blisters round it. */
function burn(x: Ctx, t: number): number {
  const k = sstep(T.burn0, T.kick, t);
  if (k <= 0) return 0;
  const holes: [number, number, number, number][] = [
    [SCR.w * 0.3, SCR.h * 0.36, 0, 50],
    [SCR.w * 0.74, SCR.h * 0.58, 0.35, 36],
  ];
  for (const [hx, hy, delay, rmax] of holes) {
    const kk = sat((k - delay) / (1 - delay));
    if (kk <= 0) continue;
    const R0 = rmax * kk ** 0.8;
    const ring = (dr: number, col: string, a: number, wob: number) => {
      x.fillStyle = rgba(col, a);
      x.beginPath();
      for (let j = 0; j <= 40; j++) {
        const an = (j / 40) * TAU;
        const n = vnoise(Math.cos(an) * 2 + hx, Math.sin(an) * 2 + t * 0.6, 11) - 0.5;
        const rr = Math.max(0, R0 + dr + n * wob * R0);
        x.lineTo(hx + Math.cos(an) * rr, hy + Math.sin(an) * rr * 0.92);
      }
      x.closePath();
      x.fill();
    };
    // (the scorch spreading ahead of it, the bubbled brown edge rolling back, a thin amber lip, the lamp's white)
    ring(28, '#3a1c0c', 0.35, 0.55);
    ring(18, '#4a2410', 0.8, 0.5);
    ring(11, '#6a3214', 1, 0.46);
    ring(6, '#a8541c', 1, 0.44);
    ring(2, '#e8963a', 1, 0.42);
    ring(-3, '#ffdc96', 1, 0.4);
    ring(-9, '#fffaf0', 1, 0.38);
    // (the melt's curl: a dark crescent where the emulsion rolls back over itself)
    x.strokeStyle = rgba('#2a1206', 0.7);
    x.lineWidth = 2.5;
    x.beginPath();
    x.arc(hx, hy, Math.max(1, R0 + 9), Math.PI * 0.9 + t * 0.2, Math.PI * 1.7 + t * 0.2);
    x.stroke();
    // blisters round the edge: bubbles with a lit top and a dark rim
    for (let j = 0; j < 10; j++) {
      const an = (j / 10) * TAU + hash(j + delay * 10) * 0.6;
      const rr = R0 + 14 + hash(j * 3) * 10;
      const bs = (2.5 + hash(j * 5) * 4.5) * Math.min(1, kk * 3);
      const bx = hx + Math.cos(an) * rr;
      const by = hy + Math.sin(an) * rr * 0.92;
      x.fillStyle = rgba('#8a5020', 0.9);
      x.beginPath();
      x.arc(bx, by, bs, 0, TAU);
      x.fill();
      x.fillStyle = rgba('#ffd890', 0.8);
      x.beginPath();
      x.arc(bx - bs * 0.3, by - bs * 0.35, bs * 0.4, 0, TAU);
      x.fill();
    }
  }
  return k;
}

/** The screen at t: the film running, stuck (the held frame, then burning), the jolt of the kick and the roll as it
 *  runs on. Returns how bright it is and how amber (for its light on the hall). */
function screen(ctx: Ctx, P: Parts, t: number, live = false): { bright: number; amber: number } {
  const ft = filmT(t);
  const stuck = t >= T.stick && t < T.kick + 0.05;
  // (24 frames a second, counted round the film's own loop so the frame at the wrap is the one it started on; each
  // frame centred on its moment, half a frame either side, so the loop point falls mid-frame, not on a change of grain)
  const frame = stuck ? Math.floor(T.stick * 24) : Math.floor(ft * 24 + 0.5) % Math.round((LOOP - 3) * 24);
  // (live, the projector runs on while the film's stuck: its own frame count, 24 a second round the loop; the still keeps
  // the held frame's)
  const flick = stuck && live ? 1000 + (Math.floor(t * 24 + 0.5) % (LOOP * 24)) : frame;
  ctx.save();
  ctx.beginPath();
  ctx.rect(SCR.x, SCR.y, SCR.w, SCR.h);
  ctx.clip();
  // the rattle as the peel lands, the jolt of the kick
  const rattle = t > T.slam && t < T.stick + 0.3 ? Math.sin(t * 90) * 2.2 * (1 - (t - T.slam) / 0.5) : 0;
  const kick = t > T.kick && t < T.kick + 0.25 ? Math.sin(((t - T.kick) / 0.25) * Math.PI) * 6 : 0;
  // the roll: the burnt frame sliding up out of the gate, the frame line, the film running on beneath it
  const roll = t >= T.kick && t < T.roll1 ? sstep(T.kick + 0.05, T.roll1, t) : 0;
  ctx.translate(SCR.x + rattle, SCR.y + kick);
  let amber = 0;
  const draw = (dy: number, held: boolean) => {
    ctx.save();
    ctx.translate(0, dy);
    if (held) {
      // (the held frame weaving a hair in the gate as the claw snatches at it)
      if (flick !== frame) ctx.translate((hash(flick * 1.7) - 0.5) * 2, (hash(flick * 2.3) - 0.5) * 1.6);
      filmFrame(ctx, P, T.stick, T.stick);
      filmLook(ctx, P, frame, true, flick);
      if (live) scorch(ctx, t);
      amber = burn(ctx, Math.min(t, T.kick));
    } else {
      // (the running film shows the peel only on its way down, before it sticks; after the roll it's moved on)
      filmFrame(ctx, P, ft, t < T.stick ? t : 0);
      filmLook(ctx, P, frame, false);
    }
    ctx.restore();
  };
  if (!stuck && roll === 0) draw(0, false);
  else if (roll === 0) draw(0, true);
  else {
    draw(-roll * (SCR.h + 8), true);
    draw((1 - roll) * (SCR.h + 8), false);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, (1 - roll) * (SCR.h + 8) - 8, SCR.w, 8);
  }
  ctx.restore();
  const h = hash(flick);
  // (the burning frame's amber light leaves with it as it rolls away, not at the kick's thump)
  return { bright: 0.93 + h * 0.07 - (stuck ? 0.05 : 0), amber: amber * (t < T.kick ? 1 : 1 - roll) };
}

/** The projector's beam: from the booth behind and above us to the screen, smoke drifting through it (lit where it's
 *  thick), motes; warm from the lamp, amber while the frame burns. */
function beam(ctx: Ctx, t: number, bright: number, amber: number): void {
  const apex = { x: W / 2, y: -260 };
  const col = mix('#fff0d0', '#ffb060', amber);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const p = new Path2D();
  p.moveTo(apex.x - 26, apex.y);
  p.lineTo(SCR.x + 6, SCR.y + SCR.h);
  p.lineTo(SCR.x + SCR.w - 6, SCR.y + SCR.h);
  p.lineTo(apex.x + 26, apex.y);
  p.closePath();
  ctx.clip(p);
  const g = ctx.createLinearGradient(0, 0, 0, SCR.y + SCR.h);
  g.addColorStop(0, rgba(col, 0.22 * bright));
  g.addColorStop(0.5, rgba(col, 0.1 * bright));
  g.addColorStop(1, rgba(col, 0.05));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, SCR.y + SCR.h);
  // its edges: the cone's sides catching the smoke
  for (const [x0, x1] of [
    [apex.x - 26, SCR.x + 6],
    [apex.x + 26, SCR.x + SCR.w - 6],
  ]) {
    const eg = ctx.createLinearGradient(0, 0, 0, SCR.y + SCR.h);
    eg.addColorStop(0, rgba(col, 0.3 * bright));
    eg.addColorStop(1, rgba(col, 0.02));
    ctx.strokeStyle = eg;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x0, apex.y);
    ctx.lineTo(x1, SCR.y + SCR.h);
    ctx.stroke();
  }
  // smoke curling through it (lit only inside the beam), drifting up and across: periodic in the loop
  for (let i = 0; i < 9; i++) {
    const ph = (t / LOOP + i / 9) % 1;
    const sx = 160 + hash(i) * 240 + Math.sin(ph * TAU + i) * 30;
    const sy = 120 - ph * 150;
    const rr = 26 + hash(i + 3) * 30;
    glowFast(ctx, sx, sy, rr, col, 0.16 * Math.sin(ph * Math.PI) * bright);
  }
  // motes
  for (let i = 0; i < 44; i++) {
    const ph = (t / LOOP + hash(i * 7)) % 1;
    const mx = 150 + hash(i * 3) * 260 + Math.sin(ph * TAU * 2 + i) * 6;
    const my = 10 + ((hash(i * 5) * 260 + ph * 40) % 260);
    ctx.fillStyle = rgba(col, 0.75 * Math.sin(ph * Math.PI) * bright);
    ctx.fillRect(mx, my, 1.5, 1.5);
  }
  ctx.restore();
}

/** The screen's light over the hall: cold flicker on the stalls and the curtains, amber while it burns. */
function hallLight(ctx: Ctx, bright: number, amber: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const col = mix('#8aa0d0', '#ff9a40', amber);
  const g = ctx.createRadialGradient(W / 2, SCR.y + SCR.h * 0.6, 40, W / 2, SCR.y + SCR.h, 420);
  g.addColorStop(0, rgba(col, 0.16 * bright + amber * 0.16));
  g.addColorStop(0.6, rgba(col, 0.06 * bright + amber * 0.08));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, SCR.y, W, H - SCR.y);
  ctx.restore();
}

function scene(ctx: Ctx, t: number, live = false): void {
  const P = partsAt();
  const s = screen(ctx, P, t, live);
  // the screen's glow spilling onto its frame and the curtains
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // (amber while it burns, cold otherwise: the two crossing as the last of the amber rolls away)
  const am = sat(s.amber / 0.05);
  glowFast(ctx, W / 2, SCR.y + SCR.h / 2, 230, '#ff9a40', (0.06 + s.amber * 0.12) * am);
  glowFast(ctx, W / 2, SCR.y + SCR.h / 2, 230, '#c8d4ff', (0.06 + s.amber * 0.12) * (1 - am));
  ctx.restore();
  beam(ctx, t, s.bright, s.amber);
  hallLight(ctx, s.bright, s.amber);
}

/** The stalls (still): the rows far to near, the audience in their seats, popcorn. */
function stalls(ctx: Ctx, r: R): void {
  // (the audience only the stalls' still layer draws: painted here and let go, not kept for the live card)
  const aud: Record<string, LitFoot> = {};
  for (const id of AUD_IDS) aud[id] = silhouette(litFoot(id, pose({}), AUD_W, { leg: 90, light: AUD_LIGHT }));
  // the floor of the aisle between the rows' ends, dark carpet
  const fg = ctx.createLinearGradient(0, STAGE, 0, H);
  fg.addColorStop(0, '#1a0c10');
  fg.addColorStop(1, '#0a0406');
  ctx.fillStyle = fg;
  ctx.fillRect(0, STAGE, W, H - STAGE);
  ROWS.forEach(([y, s], ri) => {
    // the heads of the row's audience above its seat backs (they sit behind the backs of the row in front: drawn first)
    for (const [row, u, id] of AUDIENCE) {
      if (row !== ri) continue;
      const x = 20 + u * (W - 40);
      const fw = AUD_W * s * 1.1;
      groundShadow(ctx, x, y + 8 * s, fw * 0.4, 3 * s, 0.4, '#000000');
      // (perched up in their seats: their toes over the seat backs, their legs rising into the dark)
      drawLitFoot(ctx, aud[id], { tilt: (hash(ri * 9 + u * 50) - 0.5) * 0.12, lift: 0, sx: 1, sy: 1 }, x, y + 1 * s, fw, AUD_W);
      if (hash(ri + u * 31) < 0.4) popcorn(ctx, r, x + fw * 0.55, y + 14 * s, s);
    }
    seatRow(ctx, y, s, '#a8b8e8');
  });
}

/** The still: the frame stuck and burning (the amber hole eating through the frozen stampede, the peel slammed down in
 *  it), its glow on the hall. */
const STILL_T = 4.25;

export const FREEZE_CARD: CardSceneSpec = {
  id: 'freeze',
  frame: 'full',
  motion: 'tilt',
  focus: { x: W / 2, y: 184, r: 112 },
  // (the list row: the screen in its frame)
  row: { x: 96, y: 78, w: 368, h: 214 },
  budget: 4.5 * 1048576,
  layers: [
    { id: 'ceiling', depth: 0.6, box: { x: 0, y: 0, w: W, h: 80 }, draw: (ctx, r) => ceiling(ctx, r) },
    { id: 'walls', depth: 0.6, box: { x: 0, y: 70, w: W, h: H - 70 }, draw: (ctx) => walls(ctx) },
    { id: 'pro', depth: 0.6, box: { x: 50, y: 60, w: 460, h: 250 }, draw: (ctx, r) => proscenium(ctx, r) },
    { id: 'stalls', depth: 0.3, box: { x: 0, y: 290, w: W, h: H - 290 }, draw: (ctx, r) => stalls(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.6, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffe8d8', 0.03, { warm: '#ffb070', cool: '#3a4a8a', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.45, '#060204', 0.5),
};

registerCardScene(FREEZE_CARD, (k) => {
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
      ctx.save();
      ctx.translate(...k.shift(0.6));
      scene(ctx, t, true);
      ctx.restore();
    },
  };
});
