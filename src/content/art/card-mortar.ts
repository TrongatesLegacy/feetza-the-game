// Pizza Mortar's card (Epic: a window, always moving): the ball machine (the Epic gate, MR1). A clay court on a sunny
// afternoon, low behind a ball machine: the court's lines running away in perspective to the far baseline, the net and
// its post, the green windbreak on the fence, trees and a blue sky with fair-weather cloud. The machine is the biggest
// thing in the picture: a boxy green cabinet on wheels, a wire hopper on top heaped with pizzas, its launch mouth
// aimed over the net. It whirs, shudders and lobs a pizza, spinning, high over the net onto Hairy Harold's toes, waiting
// alone on the far baseline: splat, a puff of orange clay, Harold knocked back and hopping, cheese on his toes; the next
// pizza drops from the hopper into the machine, and it whirs up again.
//
// Far to near: the sky and the trees, the fence, the court and its lines, the net; live: Harold, the pizza in flight,
// the splat and the dust, the machine (its wheels, its shudder, the pizza feeding in), the hopper's pizzas.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('mortar');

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
const INK = '#1e1a14';

/** The fence's foot (where the court ends), the far baseline, the net's tape and its foot; the vanishing point. */
const FENCE = 118;
const BASE = 196;
const NET_TOP = 210;
const NET_FOOT = 236;
const VP = 330;
/** The foot on the far baseline: Harold, his sole, his width. */
const FEET = [
  { id: 'harold', x: 336, y: 200, w: 84 },
] as const;
/** The machine: its mouth (where the pizza leaves) and its body's box. */
const MOUTH = { x: 196, y: 168 };
/** The beats: whir, the pop, the hit, the knock done, the feed, whir again. */
const B = { whir: 0.0, pop: 0.8, hit: 2.25, recover: 4.2, feed0: 4.6, feed1: 5.6 };
/** The still: the pizza a moment from Harold's toes, its arc's trail back over the net to the machine's mouth, the
 *  foot bracing. */
const STILL_T = 2.16;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, FENCE);
  g.addColorStop(0, '#3a7ad8');
  g.addColorStop(1, '#a8d4f4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, FENCE);
  for (const [x, y, cw, ch] of [[90, 30, 120, 26], [300, 18, 150, 30], [500, 44, 110, 22]] as const) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#ffffff', body: '#e8f0f8', shadow: '#a8b8d0', sunX: 60, sunY: -40, rim: 0.4, kind: 'cumulus', a: 0.95 });
  }
  // the trees beyond the fence: rounded crowns lit on the left
  for (let i = 0; i < 16; i++) {
    const x = i * 38 + r() * 20;
    const y = 82 + r() * 10;
    const rr = 24 + r() * 12;
    const tg = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.4, rr * 0.1, x, y, rr);
    tg.addColorStop(0, '#7ab84a');
    tg.addColorStop(0.6, '#3a7a2a');
    tg.addColorStop(1, '#1e4a1a');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.fill();
  }
}

/** The fence: posts and chain-link, a green windbreak along its lower half with a club's sign, a bench under it. */
function fence(ctx: Ctx): void {
  // the windbreak
  const g = ctx.createLinearGradient(0, 74, 0, FENCE);
  g.addColorStop(0, '#2a5a3a');
  g.addColorStop(1, '#1a3a26');
  ctx.fillStyle = g;
  ctx.fillRect(0, 84, W, FENCE - 84);
  ctx.strokeStyle = rgba('#5a8a6a', 0.35);
  ctx.lineWidth = 0.6;
  for (let x = 0; x < W; x += 3) {
    ctx.beginPath();
    ctx.moveTo(x, 84);
    ctx.lineTo(x, FENCE);
    ctx.stroke();
  }
  // the chain-link above it, against the trees
  ctx.strokeStyle = rgba('#c8d0d0', 0.35);
  ctx.lineWidth = 0.5;
  for (let x = -40; x < W + 40; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 54);
    ctx.lineTo(x + 30, 84);
    ctx.moveTo(x + 30, 54);
    ctx.lineTo(x, 84);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5a6060';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 54);
  ctx.lineTo(W, 54);
  ctx.stroke();
  for (let x = 20; x < W; x += 90) {
    ctx.fillStyle = '#4a5050';
    ctx.fillRect(x, 50, 3, FENCE - 50);
    ctx.fillStyle = rgba('#e8f0f0', 0.5);
    ctx.fillRect(x, 50, 1, FENCE - 50);
  }
  // the club's sign on the windbreak
  ctx.fillStyle = '#f4f0e0';
  ctx.fillRect(176, 92, 110, 16);
  ctx.strokeStyle = '#1a3a26';
  ctx.lineWidth = 1;
  ctx.strokeRect(176, 92, 110, 16);
  ctx.fillStyle = '#c8401a';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FEETZA TENNIS CLUB', 231, 100.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // the umpire's chair at the right, by the net's post
  ctx.strokeStyle = '#e8e8e0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(536, FENCE + 50);
  ctx.lineTo(544, FENCE - 10);
  ctx.moveTo(556, FENCE + 52);
  ctx.lineTo(550, FENCE - 10);
  ctx.moveTo(538, FENCE + 20);
  ctx.lineTo(554, FENCE + 20);
  ctx.stroke();
  ctx.fillStyle = '#2a6a3a';
  ctx.fillRect(538, FENCE - 16, 18, 8);
}

/** The clay: brick-orange, brushed, its lines in perspective (white tape), the far baseline, the service boxes,
 *  scuffs and slide marks; the court's light: the sun from up and left. */
function court(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: FENCE, w: W, h: H - FENCE }, '#c8602e', { vary: 0.45, warm: '#e8804a', cool: '#9a4a2a', seed: 21, strokes: 0.8, strokeAng: 0 });
  texture(ctx, 'stone', (c) => c.rect(0, FENCE, W, H - FENCE), { x: 0, y: FENCE, w: W, h: H - FENCE }, { scale: 26, alpha: 0.3 });
  // the brushed drag marks across it
  for (let i = 0; i < 70; i++) {
    const z = r();
    const y = FENCE + 4 + z * z * (H - FENCE - 4);
    ctx.strokeStyle = rgba(r() < 0.5 ? '#e89060' : '#9a4a24', 0.15 + z * 0.12);
    ctx.lineWidth = 0.5 + z * 1.6;
    ctx.beginPath();
    ctx.moveTo(r() * W - 60, y);
    ctx.lineTo(r() * W + 60, y + (r() - 0.5) * 2);
    ctx.stroke();
  }
  // a band of the fence's shade along the back
  const sg = ctx.createLinearGradient(0, FENCE, 0, FENCE + 20);
  sg.addColorStop(0, rgba('#4a1a10', 0.4));
  sg.addColorStop(1, rgba('#4a1a10', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, FENCE, W, 20);
  // the lines: the far baseline, the service line, the sidelines and the centre line, running to the vanishing point
  const yAt = (z: number) => FENCE + (H - FENCE) * z;
  const xAt = (u: number, y: number) => VP + u * ((y - FENCE + 30) / (H - FENCE + 30)) * 400;
  ctx.strokeStyle = '#f8f4ec';
  ctx.lineCap = 'butt';
  const line = (pts: [number, number][], lw: number) => {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
  };
  line([[0, BASE], [W, BASE]], 2.2);
  for (const u of [-1.2, -0.95, 0.95, 1.2]) line([[xAt(u, BASE), BASE], [xAt(u, H + 40), H + 40]], 1.6);
  line([[xAt(-0.95, 262), 262], [xAt(0.95, 262), 262]], 2.6);
  line([[xAt(0, 236), 236], [xAt(0, H + 40), H + 40]], 2.4);
  // the lines' tape: a little dirt over it
  ctx.strokeStyle = rgba('#c8602e', 0.25);
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const y = BASE + (r() - 0.5) * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4 + r() * 6, y);
    ctx.stroke();
  }
  // slide marks near the baseline and a dropped pizza's sauce smear
  for (const [x, y, l] of [[250, 204, 30], [450, 212, 22]] as const) {
    ctx.strokeStyle = rgba('#8a3a1a', 0.35);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + l, y + 2);
    ctx.stroke();
  }
  // the near court: a deeper, damper band of clay towards us, ball marks, and bare footprints wandering up to the
  // baseline (where Harold walked out to wait)
  const ng = ctx.createLinearGradient(0, 236, 0, H);
  ng.addColorStop(0, rgba('#7a2a10', 0));
  ng.addColorStop(1, rgba('#7a2a10', 0.32));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 236, W, H - 236);
  for (const [x, y, s2] of [[300, 252, 1], [392, 274, 1.3], [470, 246, 0.9], [248, 288, 1.4], [520, 284, 1.2], [356, 240, 0.8]] as const) {
    ctx.fillStyle = rgba('#7a3014', 0.35);
    ctx.beginPath();
    ctx.ellipse(x, y, 7 * s2, 2.6 * s2, -0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#f0a070', 0.3);
    ctx.beginPath();
    ctx.ellipse(x - 1, y - 1.4 * s2, 5 * s2, 1 * s2, -0.1, 0, Math.PI);
    ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const y = lerp(296, 214, u);
    const x = lerp(480, 360, u) + (i % 2 ? 10 : -10) * (1 - u * 0.5);
    const sc = 1.3 - u * 0.7;
    ctx.fillStyle = rgba('#6a2410', 0.3);
    ctx.beginPath();
    ctx.ellipse(x, y, 6 * sc, 3 * sc, 0, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.arc(x - 6 * sc + k * 3 * sc, y - 4 * sc, (k === 0 ? 1.6 : 1.1) * sc, 0, TAU);
      ctx.fill();
    }
  }
  // a few tennis balls left lying in the near court, fuzz lit, seams curving
  for (const [x, y, rr] of [[436, 278, 6.5], [452, 284, 6.8], [520, 262, 5.6]] as const) {
    groundShadow(ctx, x + 3, y + rr * 0.8, rr * 1.3, rr * 0.35, 0.5, '#4a1406');
    const bg = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.4, 1, x, y, rr);
    bg.addColorStop(0, '#f4ff8a');
    bg.addColorStop(0.7, '#c8e040');
    bg.addColorStop(1, '#7a8a20');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x - rr * 1.1, y, rr * 0.9, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + rr * 1.1, y, rr * 0.9, Math.PI - 0.7, Math.PI + 0.7);
    ctx.stroke();
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.stroke();
  }
  void yAt;
}

/** The net: the posts, the white tape along its top, the dark mesh with the court seen through it, the centre strap. */
function net(ctx: Ctx): void {
  const x0 = 236;
  const x1 = W + 10;
  // its shadow on the clay, thrown down-right
  ctx.fillStyle = rgba('#3a1408', 0.3);
  ctx.beginPath();
  ctx.moveTo(x0, NET_FOOT);
  ctx.lineTo(x1, NET_FOOT);
  ctx.lineTo(x1, NET_FOOT + 10);
  ctx.lineTo(x0 + 16, NET_FOOT + 10);
  ctx.closePath();
  ctx.fill();
  // the mesh: a dark veil, its cords in a fine grid
  ctx.fillStyle = rgba('#1a1a1a', 0.3);
  ctx.beginPath();
  ctx.moveTo(x0, NET_TOP - 2);
  ctx.quadraticCurveTo((x0 + x1) / 2, NET_TOP + 3, x1, NET_TOP - 4);
  ctx.lineTo(x1, NET_FOOT);
  ctx.lineTo(x0, NET_FOOT);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#141414', 0.55);
  ctx.lineWidth = 0.5;
  for (let x = x0; x < x1; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, NET_TOP);
    ctx.lineTo(x, NET_FOOT);
    ctx.stroke();
  }
  for (let y = NET_TOP + 2; y < NET_FOOT; y += 4) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  // the tape, sagging to the centre strap
  ctx.strokeStyle = '#f8f8f0';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x0, NET_TOP - 2);
  ctx.quadraticCurveTo((x0 + x1) / 2, NET_TOP + 3, x1, NET_TOP - 4);
  ctx.stroke();
  ctx.strokeStyle = rgba('#a8a8a0', 0.8);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x0, NET_TOP);
  ctx.quadraticCurveTo((x0 + x1) / 2, NET_TOP + 5, x1, NET_TOP - 2);
  ctx.stroke();
  ctx.fillStyle = '#f8f8f0';
  ctx.fillRect(VP - 2, NET_TOP + 1, 4, NET_FOOT - NET_TOP - 1);
  // the near post on the left, painted green, its winder
  solid(ctx, (c) => c.rect(x0 - 6, NET_TOP - 10, 7, NET_FOOT - NET_TOP + 12), { x: x0 - 6, y: NET_TOP - 10, w: 7, h: NET_FOOT - NET_TOP + 12 }, 'iron', '#2a5a3a', { line: 1.2, ink: INK });
  ctx.fillStyle = '#c8c8c0';
  ctx.fillRect(x0 - 9, NET_TOP + 6, 4, 4);
  groundShadow(ctx, x0 + 2, NET_FOOT + 2, 8, 2, 0.5, '#3a1408');
}

/** The coach's ball cart on the far baseline at the right: a wire basket on four legs heaped with tennis balls, a
 *  racket leaning on it, its shadow on the clay (the sun up and to the left). */
function ballCart(ctx: Ctx): void {
  const x = 474;
  const y = 196;
  const bw = 62;
  const top = y - 62;
  const bot = y - 26;
  groundShadow(ctx, x + 12, y + 1, bw * 0.62, 6, 0.55, '#4a1406');
  const wire = '#3a3e44';
  // the legs
  ctx.strokeStyle = wire;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const dx of [-bw * 0.42, bw * 0.42]) {
    ctx.moveTo(x + dx, bot);
    ctx.lineTo(x + dx * 1.08, y);
  }
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const dx of [-bw * 0.3, bw * 0.3]) {
    ctx.moveTo(x + dx, bot - 2);
    ctx.lineTo(x + dx * 1.1, y - 4);
  }
  ctx.stroke();
  // the balls heaped in it, then the wire basket over them (a mesh you see them through)
  const rr = rng(77);
  const ball = (bx: number, by: number, rad: number) => {
    const g = ctx.createRadialGradient(bx - rad * 0.4, by - rad * 0.4, rad * 0.1, bx, by, rad);
    g.addColorStop(0, '#f4ff9a');
    g.addColorStop(0.55, '#d4e83a');
    g.addColorStop(1, '#7a8a14');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(bx + rad * 0.9, by - rad * 0.2, rad * 0.75, 2.2, 4.1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#2a3008', 0.7);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.stroke();
  };
  ctx.fillStyle = rgba('#2a2a1a', 0.55);
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, top + 4);
  ctx.lineTo(x + bw / 2, top + 4);
  ctx.lineTo(x + bw * 0.42, bot);
  ctx.lineTo(x - bw * 0.42, bot);
  ctx.fill();
  for (let row = 0; row < 4; row++) {
    const yy = bot - 5 - row * 8.5;
    const half = bw * (0.38 + row * 0.03);
    for (let bx = x - half + 5; bx < x + half - 3; bx += 9.5) ball(bx + (rr() - 0.5) * 2, yy + (rr() - 0.5) * 2, 4.8);
  }
  // the heap over the rim
  for (let i = 0; i < 6; i++) ball(x - bw * 0.34 + i * 11 + (rr() - 0.5) * 3, top - 1 - Math.sin((i / 5) * Math.PI) * 6, 4.8);
  ctx.strokeStyle = rgba(wire, 0.8);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    ctx.moveTo(x - bw / 2 + u * bw, top + 4);
    ctx.lineTo(x - bw * 0.42 + u * bw * 0.84, bot);
  }
  for (let k = 1; k < 4; k++) {
    const u = k / 4;
    const yy = top + 4 + (bot - top - 4) * u;
    const hw = bw / 2 - (bw * 0.08) * u;
    ctx.moveTo(x - hw, yy);
    ctx.lineTo(x + hw, yy);
  }
  ctx.stroke();
  // its rim and base, and the handles up
  ctx.strokeStyle = wire;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, top + 4);
  ctx.lineTo(x + bw / 2, top + 4);
  ctx.moveTo(x - bw * 0.42, bot);
  ctx.lineTo(x + bw * 0.42, bot);
  ctx.moveTo(x - bw / 2, top + 4);
  ctx.lineTo(x - bw * 0.42, bot);
  ctx.moveTo(x + bw / 2, top + 4);
  ctx.lineTo(x + bw * 0.42, bot);
  ctx.moveTo(x - bw / 2, top + 4);
  ctx.lineTo(x - bw * 0.38, top - 18);
  ctx.lineTo(x - bw * 0.2, top - 18);
  ctx.moveTo(x + bw / 2, top + 4);
  ctx.lineTo(x + bw * 0.38, top - 18);
  ctx.lineTo(x + bw * 0.2, top - 18);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, top + 3);
  ctx.lineTo(x + bw / 2, top + 3);
  ctx.stroke();
  // a racket leaning on its right side: the grip down on the clay, the strung head up against the rim
  ctx.save();
  ctx.translate(x + bw * 0.52, y - 2);
  ctx.rotate(-0.32);
  solid(ctx, (p) => p.roundRect(-2.2, -26, 4.4, 26, 1.5), { x: -2.2, y: -26, w: 4.4, h: 26 }, 'leather', '#2a2a34', { line: 0.8 });
  ctx.strokeStyle = '#c83a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -44, 12, 18, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba('#f4f0e8', 0.75);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let k = -9; k <= 9; k += 3) {
    const hh = 17 * Math.sqrt(1 - (k / 12) ** 2);
    ctx.moveTo(k, -44 - hh);
    ctx.lineTo(k, -44 + hh);
  }
  for (let k = -15; k <= 15; k += 3.5) {
    const ww = 11 * Math.sqrt(Math.max(0, 1 - (k / 18) ** 2));
    ctx.moveTo(-ww, -44 + k);
    ctx.lineTo(ww, -44 + k);
  }
  ctx.stroke();
  ctx.strokeStyle = '#1a1a22';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, -44, 13.5, 19.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  fence(ctx);
  court(ctx, r);
  // (a little back from Harold: smaller, its legs a few pixels up the clay)
  ctx.save();
  ctx.translate(476, 192);
  ctx.scale(0.9, 0.9);
  ctx.translate(-474, -196);
  ballCart(ctx);
  ctx.restore();
}

// ——— the machine (painted once) ———

const MW = 260;
const MH = 210;
/** Where the machine's canvas sits in the scene (its top left). */
const MX = -16;
const MY = 108;

/** The ball machine from behind and a little to its side: a boxy cabinet in green enamel (scuffed, a carry handle, a
 *  vent, a brand plate), its back panel with the controls (a dial, a toggle, a red light), two fat wheels, its chute
 *  angled up to the mouth, the wire hopper on top. The pizzas in the hopper are live. */
function machineCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(MW, MH);
  // (scene coordinates from here)
  x.translate(-MX, -MY);
  // its shadow on the clay: thrown down and right
  groundShadow(x, 120, 298, 110, 12, 0.55, '#3a1408');
  // the far wheel, peeping out
  x.fillStyle = '#1a1a1e';
  x.beginPath();
  x.ellipse(196, 282, 18, 24, 0, 0, TAU);
  x.fill();
  // the body: the back face (towards us) and the side (right, in shade), the top
  const back: [number, number][] = [[24, 176], [168, 170], [172, 296], [20, 302]];
  const side: [number, number][] = [[168, 170], [212, 160], [214, 278], [172, 296]];
  const top: [number, number][] = [[24, 176], [70, 160], [212, 160], [168, 170]];
  const P = (pts: [number, number][]) => (g: Ctx) => {
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
    g.closePath();
  };
  solid(x, P(back), { x: 20, y: 170, w: 152, h: 132 }, 'enamel', '#2e8a4a', { line: CARD_LINE, ink: INK });
  solid(x, P(side), { x: 168, y: 160, w: 46, h: 136 }, 'enamel', '#1e5a32', { line: CARD_LINE, ink: INK });
  solid(x, P(top), { x: 24, y: 160, w: 188, h: 16 }, 'enamel', '#4aa864', { line: CARD_LINE, ink: INK });
  // the sun on the back face's upper left, the shade down its right
  const lg = x.createLinearGradient(24, 176, 172, 300);
  lg.addColorStop(0, rgba('#fffbe0', 0.22));
  lg.addColorStop(0.5, rgba('#fffbe0', 0));
  lg.addColorStop(1, rgba('#0a1a10', 0.3));
  x.save();
  x.beginPath();
  P(back)(x);
  x.clip();
  x.fillStyle = lg;
  x.fillRect(20, 170, 156, 136);
  // scuffs and chips on the enamel, the metal showing
  const r = rng(12);
  for (let i = 0; i < 22; i++) {
    const sx = 26 + r() * 140;
    const sy = 180 + r() * 116;
    x.fillStyle = rgba(r() < 0.6 ? '#c8d0c8' : '#0e2a18', 0.35);
    x.beginPath();
    x.ellipse(sx, sy, 1 + r() * 3, 0.6 + r() * 1.2, r() * 3, 0, TAU);
    x.fill();
  }
  // clay dust up its lower edge
  const dg = x.createLinearGradient(0, 270, 0, 302);
  dg.addColorStop(0, rgba('#c8602e', 0));
  dg.addColorStop(1, rgba('#c8602e', 0.55));
  x.fillStyle = dg;
  x.fillRect(20, 270, 156, 34);
  x.restore();
  // the control panel: an inset plate with a dial, a toggle, a red light, a brand plate and a vent
  x.fillStyle = '#1a2a22';
  x.beginPath();
  x.roundRect(40, 190, 112, 52, 5);
  x.fill();
  x.strokeStyle = rgba('#8ac8a0', 0.4);
  x.lineWidth = 1;
  x.stroke();
  for (const [dx, lbl] of [[62, 'SPEED'], [104, 'SPIN']] as const) {
    const dg2 = x.createRadialGradient(dx - 3, 210, 1, dx, 213, 11);
    dg2.addColorStop(0, '#f4f4f0');
    dg2.addColorStop(1, '#9a9a96');
    x.fillStyle = dg2;
    x.beginPath();
    x.arc(dx, 213, 10, 0, TAU);
    x.fill();
    x.strokeStyle = INK;
    x.lineWidth = 1.2;
    x.stroke();
    x.strokeStyle = '#c8241a';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(dx, 213);
    x.lineTo(dx + 6, 207);
    x.stroke();
    x.fillStyle = '#c8e0d0';
    x.font = 'bold 5.5px sans-serif';
    x.textAlign = 'center';
    x.fillText(lbl, dx, 234);
  }
  x.fillStyle = '#d8d8d0';
  x.fillRect(134, 200, 6, 16);
  x.fillStyle = '#5a5a5a';
  x.fillRect(132, 198, 10, 4);
  // the brand plate
  x.fillStyle = '#f4ecd0';
  x.beginPath();
  x.roundRect(52, 252, 88, 18, 3);
  x.fill();
  x.strokeStyle = '#8a7a50';
  x.lineWidth = 1;
  x.stroke();
  x.fillStyle = '#c8241a';
  x.font = 'bold 10px sans-serif';
  x.fillText('PIZZA MORTAR', 96, 265);
  x.textAlign = 'left';
  // the vent slots on the side
  x.strokeStyle = rgba('#0a1a10', 0.7);
  x.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    x.beginPath();
    x.moveTo(180, 200 + i * 10);
    x.lineTo(204, 194 + i * 10);
    x.stroke();
  }
  // the carry handle on top
  x.strokeStyle = '#2a2a2a';
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(40, 172);
  x.quadraticCurveTo(60, 150, 90, 168);
  x.stroke();
  // the chute: a square tube up from the top's right to the mouth, its throat dark
  const chute: [number, number][] = [[150, 166], [176, 160], [MOUTH.x + 10, MOUTH.y - 6], [MOUTH.x - 10, MOUTH.y + 2]];
  solid(x, P(chute), { x: 150, y: MOUTH.y - 8, w: 60, h: 12 }, 'enamel', '#3a9a54', { line: CARD_LINE, ink: INK });
  x.fillStyle = '#0e1a12';
  x.beginPath();
  x.ellipse(MOUTH.x, MOUTH.y - 2, 13, 6, -0.4, 0, TAU);
  x.fill();
  x.strokeStyle = INK;
  x.lineWidth = 1.6;
  x.stroke();
  x.strokeStyle = rgba('#c8f0d0', 0.6);
  x.lineWidth = 1;
  x.beginPath();
  x.ellipse(MOUTH.x, MOUTH.y - 2, 13, 6, -0.4, Math.PI, TAU);
  x.stroke();
  // the hopper: a wire basket on top, its far rim
  x.strokeStyle = '#3a3a3a';
  x.lineWidth = 1.4;
  x.beginPath();
  x.moveTo(36, 170);
  x.lineTo(20, 120);
  x.lineTo(170, 116);
  x.lineTo(162, 166);
  x.stroke();
  x.beginPath();
  x.moveTo(20, 120);
  x.lineTo(56, 108);
  x.lineTo(196, 106);
  x.lineTo(170, 116);
  x.stroke();
  // the near wheel: a fat tyre, a hub
  x.fillStyle = '#1a1a1e';
  x.beginPath();
  x.ellipse(30, 284, 20, 26, 0, 0, TAU);
  x.fill();
  x.fillStyle = '#8a8a90';
  x.beginPath();
  x.ellipse(28, 284, 8, 11, 0, 0, TAU);
  x.fill();
  x.strokeStyle = rgba('#c8c8d0', 0.5);
  x.lineWidth = 1.5;
  x.beginPath();
  x.ellipse(30, 284, 18, 24, 0, Math.PI * 1.1, Math.PI * 1.6);
  x.stroke();
  return c;
}

/** A pizza seen at an angle: crust ring, sauce, cheese, pepperoni; `tilt` squashes it (0 face on … 1 edge on). */
function pizza(ctx: Ctx, x: number, y: number, rad: number, tilt: number, rot: number, seed: number): void {
  const ry = rad * Math.max(0.12, 1 - tilt);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // the crust's edge (thickness below)
  ctx.fillStyle = '#a8601e';
  ctx.beginPath();
  ctx.ellipse(0, rad * 0.06, rad, ry, 0, 0, TAU);
  ctx.fill();
  const cg = ctx.createRadialGradient(-rad * 0.3, -ry * 0.3, rad * 0.1, 0, 0, rad);
  cg.addColorStop(0, '#f8d070');
  cg.addColorStop(1, '#d8902e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(0, 0, rad, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c8301a';
  ctx.beginPath();
  ctx.ellipse(0, 0, rad * 0.8, ry * 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f8e090';
  ctx.beginPath();
  ctx.ellipse(-rad * 0.04, -ry * 0.04, rad * 0.7, ry * 0.68, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const a = hash(seed * 7 + i) * TAU;
    const d = 0.25 + hash(seed * 5 + i) * 0.35;
    ctx.fillStyle = '#b8281a';
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * rad * d, Math.sin(a) * ry * d, rad * 0.13, ry * 0.13, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.8, rad * 0.06);
  ctx.beginPath();
  ctx.ellipse(0, 0, rad, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

const SUN: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fffaf0', shade: '#8a7a8a' },
  wash: '#fffaf4',
  bounce: { col: '#e8885a', a: 0.3 },
  rims: [{ from: [-0.8, -0.5], col: '#fffbe0', a: 0.85, w: 3 }],
};
interface Parts {
  machine: HTMLCanvasElement;
  feet: { rest: LitFoot; hit: LitFoot; col: HTMLCanvasElement }[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Parts['feet'] = [];
  for (const [i, f] of FEET.entries()) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: -0.15, wiggle: [0.1, -0.1, 0.1, -0.05, 0.1] }), f.w, { leg: 120, light: SUN }));
    yield;
    const hit = legTop(yield* litFootSteps(f.id, i === 0 ? STANCES.struck.pose : pose({ curl: 0.4, wiggle: [0.2, 0.1, 0.15, 0.1, 0.2] }), f.w, { leg: 120, light: SUN }));
    yield;
    feet.push({ rest, hit, col: legColumn(rest, { col: '#5a4a4a', a: 0.25 }) });
  }
  return (partsC.v = { machine: machineCanvas(), feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the live parts ———

/** Where the flying pizza is at t: out of the mouth on a high arc over the net onto Harold's toes, shrinking with
 *  distance, spinning. */
function flight(t: number): { x: number; y: number; s: number; spin: number } | null {
  if (t < B.pop || t > B.hit) return null;
  const u = (t - B.pop) / (B.hit - B.pop);
  const tx = FEET[0].x - 4;
  const ty = FEET[0].y - FEET[0].w * 0.5;
  const x = lerp(MOUTH.x + 6, tx, u);
  const apex = -34;
  const y = (1 - u) * (1 - u) * (MOUTH.y - 6) + 2 * (1 - u) * u * apex + u * u * ty;
  return { x, y, s: lerp(1, 0.55, u), spin: t * 14 };
}

/** The machine: its shudder as it whirs, the pizza popping out, the next one dropping from the hopper into it. */
function machine(ctx: Ctx, P: Parts, t: number): void {
  const whir = sstep(0, 0.3, t) * (1 - sstep(B.pop, B.pop + 0.3, t)) + sstep(B.feed1, B.feed1 + 0.4, t) * (1 - sstep(LOOP - 0.5, LOOP - 0.1, t));
  const kick = sstep(B.pop - 0.02, B.pop + 0.04, t) * (1 - sstep(B.pop + 0.04, B.pop + 0.4, t));
  const jx = Math.sin(t * w(25)) * 1.2 * whir - kick * 4;
  const jy = Math.cos(t * w(19)) * 0.8 * whir + kick * 2;
  // the hopper's pizzas behind the wire's near side: a stack, the top one sliding to the chute when it feeds
  const feed = sstep(B.feed0, B.feed1, t);
  ctx.save();
  ctx.translate(jx, jy);
  // (the front one slides off into the chute, the rest shuffle up a place, and a fresh one drops in at the back, so
  // the stack is as it was when the feed is done)
  const slot = (v: number) => [70 + v * 22, 134 - Math.abs(Math.sin((v * Math.PI) / 2)) * 6] as const;
  // (the fresh one first: it ends where the stack's first starts, under the rest, so the loop comes round as it was)
  if (feed > 0.02) {
    const [sx, sy] = slot(0);
    const drop = (1 - sstep(0.3, 0.8, feed)) * 1.4 - Math.sin(sstep(0.8, 1, feed) * Math.PI) * 0.12;
    ctx.globalAlpha = sstep(0.02, 0.3, feed);
    pizza(ctx, sx, sy - drop * 40, 24, 0.66, -0.15, 3);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 5; i++) {
    const v = i + (i < 4 ? feed : 0);
    const [sx, sy] = slot(v);
    const px = sx + (i === 4 ? feed * 40 : 0);
    const py = sy + (i === 4 ? feed * 26 : 0);
    if (i === 4 && feed > 0.98) continue;
    pizza(ctx, px, py, 24, 0.66, -0.15 + Math.min(v, 4) * 0.05, 3);
  }
  // the machine itself
  ctx.drawImage(P.machine, MX, MY);
  // the hopper's near wires over the stack
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(36, 170);
  ctx.lineTo(56, 108);
  ctx.moveTo(162, 166);
  ctx.lineTo(196, 106);
  for (let k = 1; k < 6; k++) {
    const u = k / 6;
    ctx.moveTo(lerp(36, 162, u), lerp(170, 166, u));
    ctx.lineTo(lerp(56, 196, u), lerp(108, 106, u));
  }
  ctx.stroke();
  // the red light: on while it whirs
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 136 + 4, 228, 8, '#ff3a2a', 0.4 + whir * 0.6);
  ctx.restore();
  ctx.fillStyle = whir > 0.3 ? '#ff5a3a' : '#7a1a10';
  ctx.beginPath();
  ctx.arc(140, 228, 3, 0, TAU);
  ctx.fill();
  // the pop: a puff of flour and a whoosh out of the mouth
  const pk = t - B.pop;
  if (pk > 0 && pk < 0.6) {
    for (let i = 0; i < 6; i++) {
      const a = -0.6 + (hash(i) - 0.5) * 1.2;
      const d = 6 + pk * 60 * (0.5 + hash(i + 3));
      const rr = 4 + pk * 16;
      ctx.fillStyle = rgba('#f8f0e0', 0.5 * (1 - pk / 0.6));
      ctx.beginPath();
      ctx.arc(MOUTH.x + Math.cos(a) * d, MOUTH.y - 4 + Math.sin(a) * d, rr, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // the wheels' motor hum: a blur of the fan behind the vent
  if (whir > 0.1) {
    ctx.strokeStyle = rgba('#c8f0d0', 0.25 * whir);
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(180 + jx, 200 + i * 10 + jy);
      ctx.lineTo(204 + jx, 194 + i * 10 + jy);
      ctx.stroke();
    }
  }
}

/** The foot at t: waiting (a shuffle), bracing as the pizza comes, Harold knocked back and hopping. */
function footAt(i: number, t: number): { hit: boolean; lift: number; tilt: number; dx: number } {
  const k = t - B.hit;
  const brace = sstep(B.pop + 0.6, B.hit, t) * (1 - sstep(B.hit, B.hit + 0.2, t));
  if (i === 0) {
    const hit = k > 0 && k < 1.6;
    const knock = hit ? Math.exp(-k * 2.5) : 0;
    const hop = hit ? Math.abs(Math.sin((k / 0.5) * Math.PI)) * 18 * (1 - sstep(0.8, 1.6, k)) : 0;
    return { hit, lift: hop, tilt: knock * 0.2 + Math.sin(t * w(1)) * 0.02 - brace * 0.04, dx: knock * 16 };
  }
  return { hit: false, lift: 0, tilt: Math.sin(t * w(1) + i * 1.7) * 0.02 - brace * 0.03, dx: 0 };
}

function feet(ctx: Ctx, P: Parts, t: number): void {
  for (let i = FEET.length - 1; i >= 0; i--) {
    const f = FEET[i];
    const p = P.feet[i];
    const s = footAt(i, t);
    const st = { tilt: s.tilt, sx: 1, sy: 1, lift: (s.lift * 220) / f.w };
    groundShadow(ctx, f.x + 6 + s.dx, f.y + 1, f.w * 0.5 * (1 - s.lift / 70), f.w * 0.1, 0.62, '#4a1406');
    const lf = s.hit ? p.hit : p.rest;
    drawLegColumn(ctx, lf, p.col, st, f.x + s.dx, f.y, f.w, 260);
    drawLitFoot(ctx, lf, st, f.x + s.dx, f.y, f.w);
  }
  // the cheese and sauce left on Harold's toes, a slice dropping off
  const k = t - B.hit;
  const on = sstep(0, 0.05, k) * (1 - sstep(B.recover - B.hit, B.feed1 - B.hit, k));
  if (on > 0) {
    const f = FEET[0];
    const s = footAt(0, t);
    ctx.save();
    ctx.translate(f.x + s.dx, f.y - s.lift);
    ctx.rotate(s.tilt);
    ctx.globalAlpha = on;
    // a splat of it across his toes: a ragged sheet of melted cheese over a rim of sauce, pepperoni on it, and
    // cheese running off in thick drips that stretch as he hops
    const cy = -f.w * 0.3;
    const rw = f.w * 0.42;
    const blob = (grow: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * TAU;
        const rr = (1 + (hash(i * 3) - 0.5) * 0.35) * grow;
        const px = Math.cos(a) * rw * rr;
        const py = cy + Math.sin(a) * rw * 0.42 * rr;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = '#b8281a';
    blob(1.08);
    ctx.fill();
    const cg = ctx.createLinearGradient(0, cy - rw * 0.4, 0, cy + rw * 0.4);
    cg.addColorStop(0, '#fff4c0');
    cg.addColorStop(1, '#e8b850');
    ctx.fillStyle = cg;
    blob(0.92);
    ctx.fill();
    // the drips off its lower edge
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * rw * 0.6 + (hash(i + 7) - 0.5) * 6;
      const len = f.w * (0.1 + hash(i + 2) * 0.1) * (0.6 + sstep(0, 1.4, k) * 0.8);
      const top = cy + rw * 0.3;
      ctx.fillStyle = '#f0c860';
      ctx.beginPath();
      ctx.moveTo(dx - 4, top);
      ctx.quadraticCurveTo(dx - 3, top + len * 0.7, dx, top + len);
      ctx.quadraticCurveTo(dx + 3, top + len * 0.7, dx + 4, top);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(dx, top + len, 3, 0, TAU);
      ctx.fill();
    }
    // pepperoni
    for (let i = 0; i < 3; i++) {
      const px = (i - 1) * rw * 0.5 + (hash(i + 11) - 0.5) * 6;
      const py = cy + (hash(i + 13) - 0.5) * rw * 0.25;
      ctx.fillStyle = '#c8301a';
      ctx.beginPath();
      ctx.ellipse(px, py, f.w * 0.06, f.w * 0.035, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.35);
      ctx.beginPath();
      ctx.ellipse(px - 1.5, py - 1, f.w * 0.025, f.w * 0.012, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 1;
    blob(1.08);
    ctx.stroke();
    ctx.restore();
  }
  // the pizza itself, flopped on the clay at his feet
  if (k > 0 && k < LOOP - B.hit + B.pop - 0.1) {
    const sl = sstep(0.1, 0.5, k) * (1 - sstep(B.feed0 - B.hit, B.feed1 - B.hit, k));
    if (sl > 0) {
      ctx.globalAlpha = sl;
      groundShadow(ctx, FEET[0].x - 30 - sstep(0, 0.5, k) * 16, FEET[0].y + 12, 30, 5, 0.5, '#4a1406');
      pizza(ctx, FEET[0].x - 34 - sstep(0, 0.5, k) * 16, FEET[0].y + 8, 30, 0.75, 0.1, 9);
      ctx.globalAlpha = 1;
    }
  }
}

/** The hit: a splat of sauce, a puff of orange clay rolling out low, flecks of it thrown. */
function impact(ctx: Ctx, t: number): void {
  const k = t - B.hit;
  if (k < 0 || k > 1.8) return;
  const f = FEET[0];
  const x = f.x;
  const y = f.y;
  // the clay puff: a burst of orange dust, soft billows spreading low and rising, lighter at their edges, thinning
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (0.95 + (i / 12) * 1.1);
    const d = 8 + k * 80 * (0.5 + hash(i) * 0.7);
    const rr = (8 + k * 34) * (0.55 + hash(i + 40) * 0.9);
    const px = x + Math.cos(a) * d * 1.3;
    const py = y - 2 + Math.sin(a) * d * (0.3 + hash(i + 50) * 0.5) - k * (4 + hash(i + 60) * 26);
    const al = 0.42 * (1 - sstep(0.3, 1.8, k)) * sstep(0, 0.05, k);
    const g = ctx.createRadialGradient(px - rr * 0.25, py - rr * 0.3, rr * 0.1, px, py, rr);
    g.addColorStop(0, rgba('#e89058', al));
    g.addColorStop(0.55, rgba('#f0b080', al * 0.7));
    g.addColorStop(1, rgba('#f8d0a8', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rr, 0, TAU);
    ctx.fill();
  }
  // grains of clay drifting out of it
  for (let i = 0; i < 18; i++) {
    const a = Math.PI + hash(i + 70) * Math.PI;
    const d = k * (50 + hash(i + 80) * 90);
    const px = x + Math.cos(a) * d * 1.4;
    const py = y - 4 + Math.sin(a) * d * 0.5 + k * k * 30;
    ctx.fillStyle = rgba('#a8441a', 0.7 * (1 - sstep(0.6, 1.4, k)));
    ctx.fillRect(px, py, 1.6, 1.6);
  }
  // flecks of clay and sauce thrown out
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (hash(i + 20) - 0.5) * 2.8;
    const v = 60 + hash(i + 30) * 80;
    const tt = Math.min(k, 0.7);
    const px = x + Math.cos(a) * v * tt;
    const py = y - f.w * 0.5 + Math.sin(a) * v * tt + 200 * tt * tt;
    if (py > y + 6) continue;
    ctx.fillStyle = i % 3 ? '#b8501e' : '#d8281a';
    ctx.beginPath();
    ctx.arc(px, py, 1.6 + hash(i) * 1.4, 0, TAU);
    ctx.fill();
  }
  // a flash of the hit
  if (k < 0.15) {
    ctx.save();
    ctx.globalAlpha = 1 - k / 0.15;
    ctx.strokeStyle = '#fff8e0';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 26, y - f.w * 0.5 + Math.sin(a) * 26);
      ctx.lineTo(x + Math.cos(a) * 40, y - f.w * 0.5 + Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** The pizza in flight, with a faint whirl of motion behind it, and its shadow racing over the clay. */
function flyer(ctx: Ctx, t: number): void {
  // the arc's streak, hanging a moment after the hit and fading: the path's last stretch, thin to thick
  const sk = t - B.hit;
  if (sk > 0 && sk < 0.7) {
    const a = 1 - sstep(0.1, 0.7, sk);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const p0 = flight(B.hit - 0.75 + (i / 16) * 0.73);
      const p1 = flight(B.hit - 0.75 + ((i + 1) / 16) * 0.73);
      if (!p0 || !p1) continue;
      ctx.strokeStyle = rgba('#fff8e8', 0.7 * a * (i / 16));
      ctx.lineWidth = 1 + (i / 16) * 5;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const f = flight(t);
  if (!f) return;
  const u = (t - B.pop) / (B.hit - B.pop);
  // its trail: a dotted line back along its path to the mouth, fading behind it
  for (let i = 1; i < 26; i++) {
    const tt = t - i * 0.05;
    if (tt < B.pop) break;
    const p = flight(tt);
    if (!p) break;
    ctx.fillStyle = rgba('#fffaf0', 0.9 * (1 - i / 26));
    ctx.beginPath();
    ctx.arc(p.x, p.y, (1.6 + 2.6 * p.s) * (1 - i / 40), 0, TAU);
    ctx.fill();
  }
  // its shadow on the court (under its path, at the ground)
  const gy = lerp(290, FEET[0].y + 4, u);
  groundShadow(ctx, f.x + 10, gy, 22 * f.s, 5 * f.s, 0.3, '#3a1408');
  // the trail
  for (let i = 1; i <= 4; i++) {
    const g = flight(t - i * 0.03);
    if (!g) continue;
    ctx.globalAlpha = 0.18 * (1 - i / 5);
    pizza(ctx, g.x, g.y, 38 * g.s, 0.55, g.spin, 1);
  }
  ctx.globalAlpha = 1;
  // its shadow cast on Harold as it closes on him
  const near = sstep(0.75, 0.95, u);
  if (near > 0) {
    const sh = ctx.createRadialGradient(f.x + 8, f.y + 10, 2, f.x + 8, f.y + 10, 30 * f.s);
    sh.addColorStop(0, rgba('#2a1008', 0.35 * near));
    sh.addColorStop(1, rgba('#2a1008', 0));
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(f.x + 8, f.y + 10, 30 * f.s, 18 * f.s, 0, 0, TAU);
    ctx.fill();
  }
  pizza(ctx, f.x, f.y, 38 * f.s, 0.45 + Math.sin(f.spin) * 0.15, Math.sin(f.spin * 0.5) * 0.4, 1);
}

/** Sunlight glints on the net's tape and the far fence. */
function glints(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const on = Math.max(0, Math.sin(t * w(1.5) + i * 1.3)) ** 6;
    glowAt(ctx, 160 + i * 90, NET_TOP - 1, 8, '#ffffff', 0.5 * on);
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  feet(ctx, P, t);
  impact(ctx, t);
  net(ctx);
  glints(ctx, t);
  flyer(ctx, t);
  machine(ctx, P, t);
}

export const MORTAR_CARD: CardSceneSpec = {
  id: 'mortar',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 160, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8ec', 0.02, { warm: '#ffc080', cool: '#5a8ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#2a140a', 0.55),
};

registerCardScene(MORTAR_CARD, (k) => {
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
