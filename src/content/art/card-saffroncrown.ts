// Saffron Crown's card (Legendary: full art, layered, tilting). The concept gate's pick (run 8, "pawn promotion"): a
// colossal chessboard of polished marble floating on a sea of clouds at sunrise, seen from just above its surface. Its
// pieces are feet on small turned ebony pedestals, each capped with its piece's head (a rook's battlements on Tattoo
// Tony, a bishop's mitre on Pedicure Patty and Garlic Gary, a knight's horse on Hairy Harold, a king's cross on
// Barefoot Bob), rim-lit by the low sun; its pawns are pizzas standing in their pawn stands. One pizza pawn hops square
// by square along its file to the board's right edge, the last rank, where the sun is coming up behind the cloud bank;
// the bank parts, rays pulse through, and the pawn is promoted: threads of saffron spiral up out of its crust and weave
// a crown on its top edge (a woven band, five sheaves rooted in the crust, flared crimson-gold tips) as it rises 1.6
// times as tall (a pizza you choose, its perk ×1.5). The king and the knight by it topple. A drift of cloud rolls over
// the board and leaves it set again. The board's front edge sinks into heaped cloud tops.
//
// Far to near: the dawn sky, the rays and the cloud bank (1), the sea of clouds (0.85), the board, its pieces and their
// reflections (0.5), the cloud tops at its edge (0.45), the pawn, the falling pieces, the threads and the mist (the top
// drawing). Reduced motion: the still (crowned, the bank parted, the king and the knight down).
//
// One loop, 8 s: the mist clears; three hops; the bank parts; the threads grow and the crown is woven; the pawn rises;
// the feet topple; it holds, glinting; the mist rolls over.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { loopRate } from '../../art/scene/cardLive';
import { SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { marbleVeins } from '../../art/scene/materials';
import { cloud, rays, skyFill, stars, sun } from '../../art/scene/sky';
import { STANCES, drawFigure } from '../../art/style/figure';
import { rimLit } from '../../art/scene/burn';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('saffroncrown');

const LOOP = 8;
/** The eye is just above the board: the horizon (the cloud sea's) and the board's plane under it. */
const HOR = 250;
const VPX = 280;
const K = 144;
/** Ground plane: depth z → screen y; world x at a depth → screen x. */
const gy = (z: number) => HOR + K / z;
const gx = (X: number, z: number) => VPX + (X * K) / z;
/** The board: its depth from near to far, its columns' edges (the last rank, column 8, at the right), a square's size. */
const Z0 = 0.86;
const Z1 = 8;
const SQ = (Z1 - Z0) / 8;
const X0 = -4.45;
const colX = (i: number) => X0 + (i + 0.5) * SQ;
const rowZ = (j: number) => Z0 + (j + 0.5) * SQ;
/** The sun, low behind the last rank. */
const SUN = { x: 392, y: HOR - 8 };
/** The pawn's file and the columns it hops through (the last, 7, is the eighth rank). */
const PAWN_Z = Z0 + 2.5 * ((8 - Z0) / 8);
const HOPS = [4, 5, 6, 7];

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const w = (rate: number) => loopRate(LOOP, rate);

// ——— the timeline ———

const T = { clear: 0.75, hop0: 0.85, hop: 0.72, part: 3.0, grow: 3.4, crowned: 4.7, topple: 4.4, mist: 6.85 };
/** The pawn: its column (fractional, with the hop's arc) and how far it's crowned (0…1). */
function pawnAt(t: number): { X: number; lift: number; sq: number; crown: number; size: number } {
  let i = 0;
  let lift = 0;
  let sq = 0;
  for (let h = 0; h < HOPS.length - 1; h++) {
    const t0 = T.hop0 + h * T.hop;
    if (t >= t0 + T.hop * 0.85) i = h + 1;
    else if (t >= t0) {
      const u = (t - t0) / (T.hop * 0.85);
      // (a crouch, a hop with an arc, a squash on landing)
      const k = sstep(0.15, 0.85, u);
      i = h + k;
      lift = Math.sin(Math.PI * sat((u - 0.15) / 0.7)) * 18;
      sq = u < 0.15 ? Math.sin((u / 0.15) * Math.PI) * 0.12 : u > 0.85 ? Math.sin(((u - 0.85) / 0.15) * Math.PI) * 0.1 : -0.05;
      break;
    }
  }
  const X = colX(HOPS[0]) + i * SQ;
  const crown = sstep(T.grow, T.crowned, t);
  return { X, lift, sq, crown, size: 1 + 0.6 * sstep(T.grow + 0.3, T.crowned + 0.2, t) };
}
/** The mist over the board (0…1): it rolls over at the loop's end, the board resets under it, it clears. */
const mistAt = (t: number) => Math.max(sstep(T.mist, LOOP, t), 1 - sstep(0, T.clear, t));
/** The cloud bank: how far it has parted (0…1), closing again as the mist comes. */
const partAt = (t: number) => sstep(T.part, T.part + 1.2, t) * (1 - sstep(T.mist - 0.4, LOOP, t));

// ——— the pieces ———

/** How far a piece has fallen (0…1): the one by the edge as the threads sprout, the king as the crown gathers. */
const fallAt = (p: Piece, t: number) => (p.fall && p.fall > 0 ? sstep(T.topple + 0.25, T.topple + 1.3, t) : sstep(T.topple, T.topple + 1.1, t));

interface Piece {
  id: string;
  kind: 'rook' | 'bishop' | 'knight' | 'king';
  col: number;
  z: number;
  /** Toppled at the crowning: which way (−1 left, 1 right) and whether it goes off the edge. */
  fall?: number;
  off?: boolean;
}
const PIECES: Piece[] = [
  { id: 'garlicgary', kind: 'bishop', col: 1.6, z: rowZ(6) },
  { id: 'harold', kind: 'knight', col: 4.8, z: rowZ(4.2), fall: 1 },
  { id: 'patty', kind: 'bishop', col: 2, z: rowZ(3) },
  { id: 'bob', kind: 'king', col: 6, z: rowZ(3.1), fall: -1 },
  { id: 'tony', kind: 'rook', col: 0.6, z: rowZ(1) },
];
/** A piece's height and width in world units (its foot a square and a half wide). */
const PIECE_W = SQ * 1.45;
/** The piece painted once, standing, its base's middle at (0, 0) and `px` pixels a world unit. */
const pieceCache = C.map<string, { img: HTMLCanvasElement; ox: number; oy: number; s: number }>();
const PX = 90;
function pieceImg(p: Piece): { img: HTMLCanvasElement; ox: number; oy: number; s: number } {
  const key = p.id + p.kind;
  const got = pieceCache.get(key);
  if (got) return got;
  const fw = PIECE_W * PX;
  const baseH = fw * 0.3;
  const legTop = fw * 1.5;
  const cw = fw * 1.5;
  const ch = legTop + fw * 0.9;
  const [c, x] = makeCanvas(cw, ch);
  const ox = cw / 2;
  const oy = ch - 4;
  x.translate(ox, oy);
  // the pedestal: a turned ebony plinth, a ring, a neck, a dish the foot stands in; lit from behind on the right (the
  // sun), the sky's violet on its front
  const prof: [number, number][] = [
    [0, 0.62],
    [-0.06, 0.62],
    [-0.1, 0.55],
    [-0.16, 0.56],
    [-0.22, 0.47],
    [-0.36, 0.36],
    [-0.5, 0.33],
    [-0.56, 0.42],
    [-0.62, 0.44],
  ];
  const pts = prof.map(([y, rr]) => [rr * fw * 0.5, y * baseH * 1.6] as [number, number]);
  const ped = new Path2D();
  ped.moveTo(-pts[0][0], pts[0][1]);
  for (const [px, py] of pts) ped.lineTo(-px, py);
  for (let i = pts.length - 1; i >= 0; i--) ped.lineTo(pts[i][0], pts[i][1]);
  ped.closePath();
  const pg = x.createLinearGradient(-fw * 0.32, 0, fw * 0.32, 0);
  pg.addColorStop(0, '#2a2240');
  pg.addColorStop(0.45, '#0e0a14');
  pg.addColorStop(0.8, '#3a2418');
  pg.addColorStop(1, '#ffb070');
  x.fillStyle = pg;
  x.fill(ped);
  // (its rings caught by the light: thin bright lines on the right, the sky on the left)
  for (const [py, rr] of prof) {
    if (py === 0) continue;
    x.strokeStyle = rgba('#ffc890', 0.5);
    x.lineWidth = 1;
    x.beginPath();
    x.ellipse(0, py * baseH * 1.6, rr * fw * 0.5, rr * fw * 0.08, 0, -0.9, 0.2);
    x.stroke();
    x.strokeStyle = rgba('#9a8ad8', 0.35);
    x.beginPath();
    x.ellipse(0, py * baseH * 1.6, rr * fw * 0.5, rr * fw * 0.08, 0, Math.PI - 0.2, Math.PI + 0.9);
    x.stroke();
  }
  const dishY = -0.62 * baseH * 1.6;
  // the foot on the dish, its leg short and rising into the piece's head
  drawFigure(x, p.id, STANCES.rest, 0, dishY + fw * 0.04, fw * 1.08, { leg: 70 });
  // (the leg cut level where the head sits)
  const capY = dishY - legTop * 0.78;
  x.save();
  x.globalCompositeOperation = 'destination-out';
  x.fillRect(-cw, -ch, cw * 2, capY + ch + 2);
  x.restore();
  // the piece's head on top of the leg, ebony
  const hw = fw * 0.44;
  const head = new Path2D();
  if (p.kind === 'rook') {
    head.rect(-hw, capY - hw * 0.9, hw * 2, hw * 1.0);
    for (let i = 0; i < 4; i++) head.rect(-hw + (i * hw * 2) / 3.5 + (i ? hw * 0.04 : 0), capY - hw * 1.32, (hw * 2) / 5.2, hw * 0.46);
  } else if (p.kind === 'bishop') {
    head.ellipse(0, capY - hw * 0.75, hw * 0.75, hw * 1.05, 0, 0, Math.PI * 2);
    head.arc(0, capY - hw * 1.95, hw * 0.22, 0, Math.PI * 2);
  } else if (p.kind === 'king') {
    head.ellipse(0, capY - hw * 0.55, hw * 0.95, hw * 0.65, 0, 0, Math.PI * 2);
    head.rect(-hw * 0.12, capY - hw * 1.95, hw * 0.24, hw * 0.9);
    head.rect(-hw * 0.42, capY - hw * 1.68, hw * 0.84, hw * 0.22);
  } else {
    // the knight: a horse's head, its muzzle to the left
    head.moveTo(hw * 0.7, capY);
    head.bezierCurveTo(hw * 0.9, capY - hw * 1.2, hw * 0.4, capY - hw * 2.1, -hw * 0.2, capY - hw * 2.0);
    head.lineTo(-hw * 0.05, capY - hw * 2.35);
    head.lineTo(-hw * 0.4, capY - hw * 1.9);
    head.bezierCurveTo(-hw * 1.1, capY - hw * 1.6, -hw * 1.3, capY - hw * 1.0, -hw * 1.1, capY - hw * 0.8);
    head.bezierCurveTo(-hw * 0.6, capY - hw * 0.7, -hw * 0.3, capY - hw * 0.9, -hw * 0.5, capY);
    head.closePath();
  }
  const hg = x.createLinearGradient(-hw, 0, hw, 0);
  hg.addColorStop(0, '#2a2240');
  hg.addColorStop(0.5, '#0e0a14');
  hg.addColorStop(0.85, '#4a2a18');
  hg.addColorStop(1, '#ffb070');
  x.fillStyle = hg;
  x.fill(head);
  x.strokeStyle = rgba('#ffc890', 0.6);
  x.lineWidth = 1.2;
  x.save();
  x.clip(head);
  x.translate(1.5, 0);
  x.stroke(head);
  x.restore();
  // (the collar where the head meets the leg)
  x.fillStyle = '#100c16';
  x.beginPath();
  x.ellipse(0, capY, hw * 0.95, hw * 0.22, 0, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = rgba('#ffc890', 0.5);
  x.beginPath();
  x.ellipse(0, capY, hw * 0.95, hw * 0.22, 0, -0.8, 0.4);
  x.stroke();
  // the foot and leg in the dawn: the sky's cool on its front, the sun's rim down its right edge
  x.save();
  x.globalCompositeOperation = 'source-atop';
  const lg = x.createLinearGradient(-fw * 0.5, 0, fw * 0.5, 0);
  lg.addColorStop(0, rgba('#6a5aa8', 0.35));
  lg.addColorStop(0.6, rgba('#3a2a5a', 0.15));
  lg.addColorStop(0.88, rgba('#ff9a50', 0));
  lg.addColorStop(1, rgba('#ffb070', 0.55));
  x.fillStyle = lg;
  x.fillRect(-cw, -ch, cw * 2, ch * 2);
  x.restore();
  const lit = rimLit(c, [
    { from: [1, -0.25], col: '#ffc080', w: 3.5, soft: 1.4, a: 0.95 },
    { from: [-1, -0.2], col: '#8a7ad8', w: 2, soft: 1.2, a: 0.4 },
  ]) as HTMLCanvasElement;
  const out = { img: lit, ox, oy, s: PX };
  pieceCache.set(key, out);
  return out;
}

/** A piece at its square (or falling: `fallK` 0…1 tipping it over its base's edge, off the board's edge if it goes),
 *  with its reflection in the polished board under it. */
function drawPiece(ctx: Ctx, p: Piece, fallK = 0, reflect = true): void {
  const pi = pieceImg(p);
  const X = colX(p.col);
  const sc = K / p.z / pi.s;
  let x = gx(X, p.z);
  let y = gy(p.z);
  let rot = 0;
  let a = 1;
  if (fallK > 0 && p.fall) {
    // (tipped over its base's edge, a bounce as it lands; off the edge: it goes on over and drops into the clouds)
    const tip = p.off ? sstep(0, 0.5, fallK) * 1.7 : Math.min(1, fallK * 1.6) * (Math.PI / 2) * 0.96 - Math.sin(sat((fallK - 0.62) / 0.38) * Math.PI) * 0.12;
    rot = p.fall * (p.off ? tip : tip);
    if (p.off) {
      const drop = sat((fallK - 0.4) / 0.6);
      x += p.fall * drop * 40;
      y += drop * drop * 260;
      a = 1 - sat((fallK - 0.75) / 0.25);
    }
    x += p.fall * Math.sin(Math.min(Math.abs(rot), Math.PI / 2)) * PIECE_W * K * 0.3 / p.z;
  }
  if (a <= 0) return;
  const draw = (flip: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flip);
    ctx.rotate(rot * flip);
    ctx.scale(sc, sc);
    ctx.drawImage(pi.img, -pi.ox, -pi.oy);
    ctx.restore();
  };
  if (reflect && !(p.off && fallK > 0.4)) {
    ctx.save();
    boardQuad(ctx);
    ctx.clip();
    ctx.globalAlpha *= 0.42 * a;
    draw(-1);
    ctx.restore();
  }
  // (its shadow on the board, cast towards us by the low sun behind)
  ctx.save();
  ctx.globalAlpha *= 0.35 * a * (1 - Math.min(1, Math.abs(rot)));
  const shw = (PIECE_W * K) / p.z;
  const sg = ctx.createRadialGradient(x, y + 2, 0, x, y + 2, shw * 0.6);
  sg.addColorStop(0, 'rgba(20,10,30,0.8)');
  sg.addColorStop(1, 'rgba(20,10,30,0)');
  ctx.fillStyle = sg;
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.scale(1, 0.25);
  ctx.translate(-x, -(y + 2));
  ctx.fillRect(x - shw, y + 2 - shw, shw * 2, shw * 2);
  ctx.restore();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= a;
  draw(1);
  ctx.restore();
}

// ——— the pawn ———

/** A pawn: a pizza standing in its stand (a turned ivory pawn's body with a cradle), its base's middle at (0, 0),
 *  painted once. */
const pawnCache = C.slot<{ img: HTMLCanvasElement; ox: number; oy: number; s: number; pizzaY: number; pizzaR: number }>();
function pawnImg() {
  if (pawnCache.v) return pawnCache.v;
  const fw = SQ * 1.25 * PX;
  const cw = fw * 1.6;
  const ch = fw * 2.3;
  const [c, x] = makeCanvas(cw, ch);
  const ox = cw / 2;
  const oy = ch - 4;
  x.translate(ox, oy);
  const prof: [number, number][] = [
    [0, 0.58],
    [-0.06, 0.58],
    [-0.1, 0.5],
    [-0.2, 0.48],
    [-0.3, 0.3],
    [-0.46, 0.24],
    [-0.52, 0.34],
    [-0.56, 0.36],
  ];
  const baseH = fw * 0.95;
  const pts = prof.map(([y, rr]) => [rr * fw * 0.5, y * baseH] as [number, number]);
  const ped = new Path2D();
  ped.moveTo(-pts[0][0], pts[0][1]);
  for (const [px, py] of pts) ped.lineTo(-px, py);
  for (let i = pts.length - 1; i >= 0; i--) ped.lineTo(pts[i][0], pts[i][1]);
  ped.closePath();
  const pg = x.createLinearGradient(-fw * 0.3, 0, fw * 0.3, 0);
  pg.addColorStop(0, '#5a4a7a');
  pg.addColorStop(0.45, '#a8909a');
  pg.addColorStop(0.82, '#d8b8a0');
  pg.addColorStop(1, '#ffd8a0');
  x.fillStyle = pg;
  x.fill(ped);
  for (const [py, rr] of prof) {
    if (py === 0) continue;
    x.strokeStyle = rgba('#fff4e0', 0.6);
    x.lineWidth = 1;
    x.beginPath();
    x.ellipse(0, py * baseH, rr * fw * 0.5, rr * fw * 0.08, 0, -0.9, 0.2);
    x.stroke();
    x.strokeStyle = rgba('#5a4a7a', 0.4);
    x.beginPath();
    x.ellipse(0, py * baseH, rr * fw * 0.5, rr * fw * 0.08, 0, Math.PI - 0.2, Math.PI + 0.9);
    x.stroke();
  }
  // the pizza standing in its cradle, face to us, tilted back a little
  const pr = fw * 0.72;
  const py = -0.56 * baseH - pr * 0.85;
  pizzaSolid(x, 'margherita', 0, py, pr * 2, 0.9, { thick: 0.07, under: '#ffb070', underA: 0.3 });
  // (the dawn on it: cool on its face, the sun's rim on its right edge)
  x.save();
  x.globalCompositeOperation = 'source-atop';
  const lg = x.createLinearGradient(-pr, 0, pr, 0);
  lg.addColorStop(0, rgba('#5a4a98', 0.3));
  lg.addColorStop(0.7, rgba('#3a2a5a', 0.05));
  lg.addColorStop(1, rgba('#ffb070', 0.45));
  x.fillStyle = lg;
  x.fillRect(-cw, -ch, cw * 2, ch * 2);
  x.restore();
  // (the cradle's lip in front of the pizza's foot)
  x.fillStyle = '#e0d4c4';
  x.beginPath();
  x.ellipse(0, -0.56 * baseH, fw * 0.24, fw * 0.06, 0, 0, Math.PI);
  x.fill();
  const lit = rimLit(c, [{ from: [1, -0.2], col: '#ffc080', w: 3, soft: 1.3, a: 0.9 }]) as HTMLCanvasElement;
  pawnCache.v = { img: lit, ox, oy, s: PX, pizzaY: py, pizzaR: pr };
  return pawnCache.v;
}

/** The threads' colours, worked out once (the live drawing uses them every frame). */
const THREAD_COL = [0, 1, 2].map((i) => mix('#a01810', '#e8601a', i / 2));
const BAND_COL = Array.from({ length: 9 }, (_, i) => mix('#8a1408', '#f0a020', 0.3 + 0.7 * (i / 8)));
const SHEAF_COL = Array.from({ length: 7 }, (_, f) => mix('#b01a0c', '#f07020', f / 6));
const TIP_COL = Array.from({ length: 7 }, (_, f) => mix('#d02a10', '#ffb030', f / 6));

/** The saffron threads: from the crust's top, winding round each other up into the crown's points as it gathers (k
 *  0…1), turning slowly. (x, y) is the pizza's middle, r its radius, all on screen. */
function threads(ctx: Ctx, x: number, y: number, r: number, k: number, t: number): void {
  if (k <= 0) return;
  const n = 14;
  const top = y - r * 0.92;
  const crownY = y - r * 1.35;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const grow = sat(k * 1.6 - (i % 5) * 0.08);
    if (grow <= 0) continue;
    // each starts on the crust's rim and spirals up to one of the crown's five points
    const pt = i % 5;
    const px = x + (pt - 2) * r * 0.32;
    const steps = 14;
    ctx.beginPath();
    let last: [number, number] = [x, y];
    for (let s = 0; s <= steps * grow; s++) {
      const u = s / steps;
      const ang = a0 + u * 3.2 + t * 1.4;
      const rad = r * (0.95 - u * 0.75);
      const sx = x + Math.cos(ang) * rad * (1 - u) + (px - x) * u;
      const sy = top + (Math.sin(ang) * rad * 0.25) * (1 - u) + (crownY - top) * u - Math.sin(u * Math.PI) * r * 0.25;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
      last = [sx, sy];
    }
    ctx.strokeStyle = 'rgba(40,6,2,0.5)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.strokeStyle = THREAD_COL[i % 3];
    ctx.lineWidth = 2;
    ctx.stroke();
    // its flared tip, orange gold
    ctx.fillStyle = '#ffb030';
    ctx.beginPath();
    ctx.arc(last[0], last[1], 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, crownY + r * 0.2, r * 1.2, '#ffb030', 0.35 * k);
  ctx.restore();
}

/** The pawn at its moment: hopping, crowned (the threads, then the crown gathered on its top edge), grown. */
function drawPawn(ctx: Ctx, t: number, s: ReturnType<typeof pawnAt>): void {
  const pi = pawnImg();
  const x = gx(s.X, PAWN_Z);
  const y = gy(PAWN_Z) - s.lift - Math.max(0, Math.sin(t * w(1.5))) * 3 * s.crown;
  const sc = (K / PAWN_Z / pi.s) * s.size;
  const sy = 1 - s.sq;
  const sx = 1 + s.sq * 0.6;
  // its reflection and shadow
  ctx.save();
  boardQuad(ctx);
  ctx.clip();
  ctx.globalAlpha *= 0.5 * (1 - s.lift / 40);
  ctx.translate(x, gy(PAWN_Z) + s.lift);
  ctx.scale(sc * sx, -sc * sy);
  ctx.drawImage(pi.img, -pi.ox, -pi.oy);
  ctx.restore();
  // (the crowned pawn's own glow on the board)
  if (s.crown > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, gy(PAWN_Z), 70 * s.size, '#ffb040', 0.3 * s.crown);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc * sx, sc * sy);
  ctx.drawImage(pi.img, -pi.ox, -pi.oy);
  ctx.restore();
  // the threads and the crown, on its top edge
  const pyS = y + pi.pizzaY * sc * sy;
  const prS = pi.pizzaR * sc;
  threads(ctx, x, pyS, prS, sat(s.crown * 1.6) * (1 - sstep(0.7, 1, s.crown) * 0.75), t);
  wovenCrown(ctx, x, pyS, prS, sstep(0.35, 1, s.crown), t);
}

/** The crown the threads make, on the pizza's top edge: a band of saffron threads woven round (gold where the light
 *  catches them, crimson in the shade under), and five points, each a sheaf of threads gathered at the band and fanned
 *  up to flared tips; k builds it (the band woven round from the back, then the points rising out of it). */
function wovenCrown(ctx: Ctx, x: number, y: number, r: number, k: number, t: number): void {
  if (k <= 0) return;
  const by = y - r * 0.9;
  const rb = r * 0.6;
  const ry = rb * 0.26;
  ctx.save();
  ctx.lineCap = 'round';
  // its shadow on the crust
  ctx.fillStyle = rgba('#3a1004', 0.35 * k);
  ctx.beginPath();
  ctx.ellipse(x + 2, by + ry * 0.9, rb * 1.02, ry * 0.9, 0, 0, Math.PI);
  ctx.fill();
  // the band: threads round and round, crossing, built from one side to the other
  const bandK = sat(k * 2);
  const band = rb * 0.34;
  for (let i = 0; i < 9; i++) {
    const off = (i / 8 - 0.5) * band;
    ctx.beginPath();
    const n = Math.round(40 * bandK);
    for (let j = 0; j <= n; j++) {
      const a = Math.PI * (j / 40);
      const wob = Math.sin(a * 9 + i * 1.7) * band * 0.18;
      const px = x - Math.cos(a) * rb;
      const py = by + Math.sin(a) * ry - off - wob;
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = BAND_COL[i];
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // (the band's lit top edge)
  if (bandK > 0.5) {
    ctx.strokeStyle = rgba('#ffe08a', 0.8 * (bandK - 0.5) * 2);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, by - band * 0.5, rb, ry, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  // the points: five sheaves round the front of the band, the middle one tallest
  const pk = sstep(0.35, 1, k);
  if (pk > 0) {
    for (let p = 0; p < 5; p++) {
      const th = (p / 4 - 0.5) * 2.1;
      const px = x + Math.sin(th) * rb;
      const py = by - band * 0.4 + Math.cos(th) * ry;
      const hgt = r * (p === 2 ? 1.15 : p % 2 ? 0.88 : 0.7) * pk;
      const lean = Math.sin(th) * 0.38 + Math.sin(t * w(1.2) + p) * 0.04;
      // (rooted down in the crust below the band)
      const root = py + r * 0.16;
      for (let pass = 0; pass < 2; pass++)
        for (let f = 0; f < 7; f++) {
          const fan = (f / 6 - 0.5) * 0.55;
          const tipx = px + Math.sin(lean + fan) * hgt;
          const tipy = py - Math.cos(lean + fan) * hgt;
          ctx.strokeStyle = pass ? SHEAF_COL[f] : 'rgba(40,6,2,0.55)';
          ctx.lineWidth = pass ? 1.7 : 3.2;
          ctx.beginPath();
          ctx.moveTo(px + (f - 3) * 0.9, root);
          ctx.quadraticCurveTo(px + Math.sin(lean) * hgt * 0.45, py - hgt * 0.5, tipx, tipy);
          ctx.stroke();
          if (!pass) continue;
          // (the stigma's flared tip: a little trumpet, crimson to gold)
          ctx.save();
          ctx.translate(tipx, tipy);
          ctx.rotate(lean + fan);
          ctx.fillStyle = TIP_COL[f];
          ctx.beginPath();
          ctx.moveTo(-0.8, 2);
          ctx.lineTo(-3, -3);
          ctx.quadraticCurveTo(0, -1.8, 3, -3);
          ctx.lineTo(0.8, 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      // (a glint running up the sheaf)
      const gk = ((t * 0.6 + p * 0.23) % 1 + 1) % 1;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, px + Math.sin(lean) * hgt * gk, py - Math.cos(lean) * hgt * gk, 5, '#fff0b0', 0.7 * pk * Math.sin(gk * Math.PI));
      ctx.restore();
      // (a gold bead where the sheaf meets the band)
      ctx.fillStyle = '#ffcf50';
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // its light
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, by - r * 0.3, r * 1.3, '#ffb030', (0.28 + 0.06 * Math.sin(t * w(2))) * k);
  ctx.restore();
}

// ——— the world ———

/** The dawn: deep violet overhead to rose and gold at the horizon, the last stars, the sun just up behind the last
 *  rank. */
function sky(ctx: Ctx, r: () => number): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 20 }, [
    [0, '#1a1840'],
    [0.3, '#3a2a62'],
    [0.6, '#8a4a78'],
    [0.82, '#e8806a'],
    [0.94, '#ffc890'],
    [1, '#fff0c8'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 110 }, 40, '#e8e0ff');
  sun(ctx, SUN.x, SUN.y, 20, { disc: '#fff6d8', a: 1, squash: 0.85 });
  glowAt(ctx, SUN.x, SUN.y, 260, '#ffb070', 0.35, 0.5);
  // high cirrus lit pink from below
  for (let i = 0; i < 9; i++) {
    const y = 40 + r() * 140;
    const x = r() * W;
    const wd = 120 + r() * 200;
    const g = ctx.createLinearGradient(x - wd / 2, 0, x + wd / 2, 0);
    g.addColorStop(0, rgba('#f0a0a0', 0));
    g.addColorStop(0.5, rgba('#f8b8a8', 0.12 + (y / 200) * 0.12));
    g.addColorStop(1, rgba('#f0a0a0', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, wd / 2, 3 + r() * 4, -0.04, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The bank of cloud over the sun (each half a sprite: they part). */
function bank(ctx: Ctx, r: () => number, side: -1 | 1): void {
  // (painted parted, as the still shows it; live, it closes and parts again)
  const x0 = SUN.x + side * 140;
  for (let i = 0; i < 5; i++) {
    const x = x0 + side * (i * 34 + r() * 20);
    const y = HOR - 10 - i * 6 - r() * 10;
    cloud(ctx, r, x, y, 150 - i * 10, 60 + r() * 30, { lit: '#ffd0a0', body: '#a86a88', shadow: '#5a3a6a', sunX: SUN.x, sunY: SUN.y, rim: 0.9, kind: 'cumulus', a: 0.95 });
  }
  // (its outer end thinning into the haze at the card's edge, so no cut edge shows as it closes in)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const e = side < 0 ? 0 : W;
  const g = ctx.createLinearGradient(e, 0, e - side * 110, 0);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(side < 0 ? -200 : W - 110, 0, 310, HOR + 20);
  ctx.restore();
}

/** The sea of clouds: tops heaped to the horizon, each lit from behind by the sun (a gold rim on its crown), its front
 *  in the dawn's violet shade; big and near at the card's foot, small and pale far off. */
function cloudSea(ctx: Ctx, r: () => number, from: number, to: number): void {
  const fg = ctx.createLinearGradient(0, from - 10, 0, H);
  fg.addColorStop(0, '#f0b8a0');
  fg.addColorStop(0.2, '#b88aa8');
  fg.addColorStop(1, '#5a4080');
  ctx.fillStyle = fg;
  ctx.fillRect(0, from - 6, W, H - from + 6);
  const rows = 9;
  for (let i = rows - 1; i >= 0; i--) {
    const u = i / (rows - 1);
    const y = from + (to - from) * u ** 1.6;
    const s = 0.25 + u * 1.5;
    const n = Math.round(10 - u * 5);
    for (let k = 0; k < n; k++) {
      const x = ((k + r() * 0.8) / n) * (W + 160) - 80;
      const wd = (70 + r() * 130) * s;
      const ht = (26 + r() * 40) * s;
      cloud(ctx, r, x, y + ht * 0.4, wd, ht, {
        lit: mix('#ffd0a8', '#ffe8c8', 1 - u),
        body: mix('#b08aa8', '#8a6a98', u),
        shadow: mix('#7a5a88', '#3a2a58', u),
        sunX: SUN.x,
        sunY: SUN.y,
        rim: 0.8,
        kind: 'cumulus',
        a: 0.96,
      });
    }
  }
}

/** The board: polished squares, ivory marble and onyx, in perspective; the sky and sun glowing in its gloss; the slab's
 *  front edge with a gold inlay. */
const boardQuad = (c: Ctx) => {
  c.beginPath();
  c.moveTo(gx(X0, Z0), gy(Z0));
  c.lineTo(gx(X0, Z1), gy(Z1));
  c.lineTo(gx(X0 + 8 * SQ, Z1), gy(Z1));
  c.lineTo(gx(X0 + 8 * SQ, Z0), gy(Z0));
  c.closePath();
};
function board(ctx: Ctx, r: () => number): void {
  // the slab's edges: its front and its right side (under the last rank) in the shade, a gold line along the top
  const slab = 9;
  ctx.fillStyle = '#2a2238';
  ctx.beginPath();
  ctx.moveTo(gx(X0 + 8 * SQ, Z1), gy(Z1));
  ctx.lineTo(gx(X0 + 8 * SQ, Z0), gy(Z0));
  ctx.lineTo(gx(X0 + 8 * SQ, Z0), gy(Z0) + slab);
  ctx.lineTo(gx(X0 + 8 * SQ, Z1), gy(Z1) + slab * (Z0 / Z1));
  ctx.closePath();
  const sg = ctx.createLinearGradient(gx(X0 + 8 * SQ, Z1), 0, W, 0);
  sg.addColorStop(0, '#4a3448');
  sg.addColorStop(1, '#8a5a58');
  ctx.fillStyle = sg;
  ctx.fill();
  const fg = ctx.createLinearGradient(0, gy(Z0), 0, gy(Z0) + slab);
  fg.addColorStop(0, '#d8b890');
  fg.addColorStop(0.3, '#8a6a78');
  fg.addColorStop(1, '#4a3a58');
  ctx.fillStyle = fg;
  ctx.fillRect(-10, gy(Z0), W + 20, slab);
  ctx.fillStyle = rgba('#2a1a38', 0.5);
  ctx.fillRect(-10, gy(Z0) + slab, W + 20, 6);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const xa = X0 + i * SQ;
      const za = Z0 + j * SQ;
      const light = (i + j) % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(gx(xa, za), gy(za));
      ctx.lineTo(gx(xa + SQ, za), gy(za));
      ctx.lineTo(gx(xa + SQ, za + SQ), gy(za + SQ));
      ctx.lineTo(gx(xa, za + SQ), gy(za + SQ));
      ctx.closePath();
      // (the sky in its gloss: brighter the further, the sun's warmth towards the right)
      const far = j / 7;
      const vary = (r() - 0.5) * 0.12;
      const base = light ? mix('#c8b8c8', '#f4dcc4', far + vary) : mix('#2a2040', '#6a4060', far + vary);
      ctx.fillStyle = base;
      ctx.fill();
      ctx.strokeStyle = rgba('#e8b060', 0.35 + far * 0.2);
      ctx.lineWidth = 0.8 + (1 - far) * 0.8;
      ctx.stroke();
    }
  // the veins through the ivory and the onyx
  ctx.save();
  boardQuad(ctx);
  ctx.clip();
  const map = (u: number, v: number): [number, number] => {
    const X = X0 + u * 8 * SQ;
    const z = Z1 - v * (Z1 - Z0);
    return [gx(X, z), gy(z)];
  };
  marbleVeins(ctx, r, { x: 0, y: gy(Z1), w: W, h: gy(Z0) - gy(Z1) }, map, { n: 16, col: '#8a7a90', a: 0.28, w: 2.2 });
  // the gloss: the dawn sky reflected, the sun's glare in a streak towards us from under it
  const gl = ctx.createLinearGradient(0, gy(Z1), 0, gy(Z0));
  gl.addColorStop(0, rgba('#ffd8b0', 0.35));
  gl.addColorStop(0.4, rgba('#c87a90', 0.12));
  gl.addColorStop(1, rgba('#2a2050', 0.2));
  ctx.fillStyle = gl;
  ctx.fillRect(0, gy(Z1), W, gy(Z0) - gy(Z1));
  ctx.globalCompositeOperation = 'lighter';
  const glare = ctx.createLinearGradient(SUN.x - 60, 0, SUN.x + 60, 0);
  glare.addColorStop(0, rgba('#ffb070', 0));
  glare.addColorStop(0.5, rgba('#ffc890', 0.45));
  glare.addColorStop(1, rgba('#ffb070', 0));
  ctx.fillStyle = glare;
  ctx.beginPath();
  ctx.moveTo(SUN.x - 10, gy(Z1));
  ctx.lineTo(SUN.x + 10, gy(Z1));
  ctx.lineTo(SUN.x + 120, gy(Z0));
  ctx.lineTo(SUN.x - 40, gy(Z0));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // (the gold inlay along its edges)
  ctx.strokeStyle = '#e8b060';
  ctx.lineWidth = 1.6;
  boardQuad(ctx);
  ctx.stroke();
}

// ——— the still ———

const STILL_T = T.crowned + 0.9;
function stillMoment(ctx: Ctx): void {
  const t = STILL_T;
  for (const p of PIECES) if (p.fall) drawPiece(ctx, p, fallAt(p, t));
  drawPawn(ctx, t, pawnAt(t));
}

// ——— the card ———

export const SAFFRON_CROWN_CARD: CardSceneSpec = {
  id: 'saffroncrown',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 368, y: 218, r: 96 },
  budget: 5.75 * 1048576,
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: HOR + 20 }, draw: (ctx, r) => sky(ctx, r) },
    {
      id: 'rays',
      depth: 0.97,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: SUN.x - 280, y: 0, w: 560, h: HOR + 10 },
      draw: (ctx, r) => rays(ctx, r, SUN.x, SUN.y, 14, 300, '#ffc890', 0.22, Math.PI * 0.9, -Math.PI / 2),
    },
    { id: 'bankL', depth: 0.95, motion: 'sprite', box: { x: SUN.x - 400, y: HOR - 140, w: 400, h: 160 }, draw: (ctx, r) => bank(ctx, r, -1) },
    { id: 'bankR', depth: 0.95, motion: 'sprite', box: { x: SUN.x, y: HOR - 140, w: 400, h: 160 }, draw: (ctx, r) => bank(ctx, r, 1) },
    {
      // the sea of clouds to the horizon and under the board
      id: 'sea',
      depth: 0.85,
      box: { x: 0, y: HOR - 30, w: W, h: H - HOR + 30 },
      draw: (ctx, r) => cloudSea(ctx, r, HOR - 2, H + 40),
    },
    {
      id: 'board',
      depth: 0.5,
      box: { x: 0, y: 90, w: W, h: gy(Z0) - 90 + 40 },
      draw: (ctx, r) => {
        board(ctx, r);
        for (const p of PIECES) if (!p.fall) drawPiece(ctx, p);
      },
    },
    {
      // cloud tops heaving up against the board's front edge (it floats in them: no seam)
      id: 'fringe',
      depth: 0.45,
      box: { x: 0, y: gy(Z0) - 30, w: W, h: 150 },
      draw: (ctx, r) => {
        const y0 = gy(Z0) + 26;
        const hz = ctx.createLinearGradient(0, gy(Z0), 0, y0 + 30);
        hz.addColorStop(0, rgba('#c89ab0', 0));
        hz.addColorStop(0.5, rgba('#c89ab0', 0.45));
        hz.addColorStop(1, rgba('#a07ab0', 0));
        ctx.fillStyle = hz;
        ctx.fillRect(0, gy(Z0), W, 60);
        for (let i = 0; i < 9; i++) {
          const x = -40 + i * 76 + r() * 30;
          cloud(ctx, r, x, y0 + 20 + r() * 16, 110 + r() * 60, 40 + r() * 20, { lit: '#ffd8b8', body: '#b890b0', shadow: '#6a4a88', sunX: SUN.x, sunY: SUN.y, rim: 0.6, kind: 'cumulus', a: 0.92 });
        }
      },
    },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 150, y: 40, w: 410, h: 400 }, draw: (ctx) => stillMoment(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ff9a6a', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#0a0618', 0.5),
};

registerCardScene(SAFFRON_CROWN_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  const bl = k.sprite('bankL');
  const ry = k.sprite('rays');
  ry.pivot = [SUN.x, SUN.y];
  ry.alpha = 0;
  const br = k.sprite('bankR');
  // (what the live drawing needs, painted now rather than mid-loop)
  const mistPuffs = makeMist();
  let t = 0;
  return {
    loop: LOOP,
    // (what it paints for itself, a slice at a time in idle moments before it first moves: src/ui/cardArt.ts)
    *prepare() {
      for (const p of PIECES) {
        pieceImg(p);
        yield;
      }
      pawnImg();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      if (k.calm) return;
      const p = partAt(t);
      ry.alpha = p * (0.75 + 0.25 * Math.sin(t * w(1.5)));
      ry.rotation = Math.sin(t * w(0.25)) * 0.04;
      bl.x = (1 - p) * 70 + Math.sin(t * w(0.5)) * 3;
      br.x = -(1 - p) * 70 + Math.sin(t * w(0.5) + 1) * 3;
    },
    draw(ctx) {
      if (k.calm) return;
      const p = partAt(t);
      // the sun's rays through the gap as the bank parts
      if (p > 0.02) {
        ctx.save();
        ctx.translate(...k.shift(0.95));
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, SUN.x, SUN.y - 10, 200, '#ffc080', 0.25 * p);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(...k.shift(0.5));
      const s = pawnAt(t);
      // far to near: the pieces behind the pawn's file, the pawn, the ones in front
      const m = mistAt(t);
      // (under the thick of the mist the board resets: what moves fades into it and back out)
      ctx.globalAlpha = 1 - sstep(0.55, 0.95, m);
      for (const pc of PIECES) if (pc.fall && pc.z > PAWN_Z) drawPiece(ctx, pc, fallAt(pc, t));
      drawPawn(ctx, t, s);
      for (const pc of PIECES) if (pc.fall && pc.z <= PAWN_Z) drawPiece(ctx, pc, fallAt(pc, t));
      ctx.globalAlpha = 1;
      // the mist rolling over the board
      if (m > 0.01) {
        const u = ((t > T.mist ? t : t + LOOP) - T.mist) / (LOOP - T.mist + T.clear) * 2;
        ctx.globalAlpha = m;
        ctx.drawImage(mistPuffs, -W * 0.8 + u * W * 0.2, 100, W * 2.2, 380);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },
  };
});

/** A drift of cloud to roll over the board (lit gold on its top, violet below), painted once. */
function makeMist(): HTMLCanvasElement {
  const [c, x] = makeCanvas(W * 1.1, 160);
  x.scale(0.5, 0.5);
  const r = rng(77);
  for (let i = 0; i < 16; i++) {
    const cx = (i / 15) * W * 2.2;
    cloud(x, r, cx, 250, 220 + r() * 80, 120 + r() * 60, { lit: '#ffe0c0', body: '#c8a0b8', shadow: '#8a6a98', sunX: W * 1.6, sunY: 100, rim: 0.7, kind: 'cumulus', a: 1 });
  }
  return c;
}
