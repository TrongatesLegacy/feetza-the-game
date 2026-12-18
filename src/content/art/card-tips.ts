// Tip Jar's card (Common: a still; Common batches 2 and 3, the gate's TJ1, the piano bar). The card makes every foot tip
// more (+25% tips), so the picture is a tip jar too full to hold them: on the closed lid of a black grand piano in a
// late-night piano bar, a glass jar with a TIPS label, crammed with the game's gold tip coins and heaped over its mouth,
// the coins pouring thickly down its side, across the lid and over the lid's curved edge in a stream, a few flying off
// the heap. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the jar of coins itself, glowing gold like a lantern;
// the black lacquer mirrors it (the jar and its label laid upside down in the lid, a warm streak down the case under the
// stream), the music desk, the lid's near edge and the case's curve catch its rim, and the bar behind (a velvet curtain,
// the back bar's bottles, the far lights as small discs) is a red-brown dark.
//
// Far to near: the bar; the piano (the lid's top in perspective, a corner of the keys and the music desk with an open
// score at the left, the curved case below the lid's edge) and the jar's reflection in the lid; the jar (the coins packed
// in it glowing, the dark glass wall, the thick base, its rim and threads, the label); the coins heaped over the mouth
// and pouring down its side; the pile on the lid; the stream over the edge; the coins in the air. All still (a Common
// has no motion: the shop's pop on buy is shared code).
//
// Scale (Common batch 3): the jar, the piano and all on it are laid out in their own units and drawn at GROUP_K
// (inGroup), so the jar and its heap stand about 75% of the clear band's height and the lid shows only what the
// reflection and the spill need; the bar behind is drawn on the card as it is.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth, vnoise } from '../../art/scene/pixels';
import { coin, twinkle } from '../../art/scene/treasure';
import { type Ctx, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#12060a';

// ——— the jar ———

/** The jar: its centre line, its base (on the lid), its radius, the top of its glass (the mouth's rim). The view is a
 *  little from above: its ellipses are RY of its radius deep. */
const JX = 250;
const JB = 196;
const JR = 62;
const JT = 98;
const RY = 0.22;
/** Its neck: the shoulder turns in to the threaded rim from SH down. */
const NECK = 54;
const SH = 118;

/** The jar and the piano round it are laid out in their own units and drawn at GROUP_K round GROUP_AT (inGroup): the
 *  jar and its heap about 75% of the clear band's height, a little left of centre, with only as much lid as the reflection
 *  and the spill need. The bar behind is not scaled. */
const GROUP_K = 1.3;
const GROUP_AT: Pt = [243, 161];
/** Draw in the group's own units. */
function inGroup(ctx: Ctx, draw: () => void): void {
  ctx.save();
  ctx.translate(GROUP_AT[0], GROUP_AT[1]);
  ctx.scale(GROUP_K, GROUP_K);
  ctx.translate(-GROUP_AT[0], -GROUP_AT[1]);
  draw();
  ctx.restore();
}
/** A point of the group on the card. */
const toCard = (p: Pt): Pt => [GROUP_AT[0] + (p[0] - GROUP_AT[0]) * GROUP_K, GROUP_AT[1] + (p[1] - GROUP_AT[1]) * GROUP_K];
/** The height of the jar's heart (its glow's centre) in the group's units, and the heart on the card. */
const HEART_Y = 150;
const HEART = toCard([JX, HEART_Y]);

/** The one light: the coins in the jar. */
const L = keyLight({ x: HEART[0], y: HEART[1], col: '#ffb030', reach: 230, dark: '#12060a', fill: '#4a2228', hot: '#fff4d0', rimCol: '#ffd27a' });

/** The jar's outline (its glass), as a path: the base's front curve, the sides, the shoulder in to the rim. `wall`
 *  insets it by the glass's thickness (the sides by `wall`, the thick bottom by twice that): the inside, where the
 *  coins are. */
function jarPath(c: Ctx | Path2D, wall = 0): void {
  const r = JR - wall;
  const n = NECK - wall;
  const b = JB - wall * 3;
  c.moveTo(JX - r, b);
  c.lineTo(JX - r, SH + 6);
  c.quadraticCurveTo(JX - r, SH - 6 + wall, JX - n, SH - 10 + wall);
  c.lineTo(JX - n, JT);
  c.ellipse(JX, JT, n, n * RY, 0, Math.PI, 0, false);
  c.lineTo(JX + n, SH - 10 + wall);
  c.quadraticCurveTo(JX + r, SH - 6 + wall, JX + r, SH + 6);
  c.lineTo(JX + r, b);
  c.ellipse(JX, b, r, r * RY, 0, 0, Math.PI, false);
  c.closePath();
}
/** The glass's thickness at the sides (three times it at the bottom). */
const WALL = 7;

// ——— the piano ———

/** The lid's near edge (the case's curve, the bentside): bulging towards us at the left and sweeping away to the tail at
 *  the right. */
const nearY = (x: number): number => 240 - 22 * smooth(60, 560, x) ** 1.2 - 16 * smooth(430, 600, x) ** 2;
/** The lid's far edge (the spine), nearly level behind the jar. */
const farY = (x: number): number => 180 - 0.022 * (x - 150);
/** The lid's front corners (over the keys), near and far. */
const LID_A: [number, number] = [96, nearY(96)];
const LID_B: [number, number] = [172, farY(172)];
/** The keys sit this much lower than the lid on the card, and reach this far out in front of it. */
const KEY_DROP = 10;
const KEY_OUT: [number, number] = [-58, 10];

/** The lid's top as a path (from the front edge round the spine and back along the curve). */
function lidPath(c: Ctx | Path2D): void {
  c.moveTo(LID_A[0], LID_A[1]);
  c.lineTo(LID_B[0], LID_B[1]);
  c.lineTo(W + 10, farY(W + 10));
  for (let x = W + 10; x >= LID_A[0]; x -= 6) c.lineTo(x, nearY(x));
  c.closePath();
}

/** Black lacquer: the lid's top (it mirrors the bar, the jar's glow streaks down it towards us) and the case's side
 *  below its edge (a long highlight along the curve, the coins' glow on it under the stream). */
function lacquerPx(x: number, y: number, o: Float32Array): void {
  const ny = nearY(x);
  const fy = farY(x);
  // left of the lid's front edge: the keys' business (drawn with paths)
  const frontX = LID_A[0] + ((y - LID_A[1]) / (LID_B[1] - LID_A[1])) * (LID_B[0] - LID_A[0]);
  if (x < frontX - 0.5 && y < ny + 3) return;
  // nor the case left of the piano's front corner (the cheek block and the bar there)
  if (x < LID_A[0] && y >= ny) return;
  let c: RGB;
  if (y < fy - 0.5) return;
  if (y < ny) {
    // the top: near-black, a faint warm sheen towards the light, the glow's streak (a long reflection, laid towards us
    // under the jar), the bar's far lights as soft vertical smears
    const t = (y - fy) / Math.max(1, ny - fy);
    c = lerp3(hex('#050305'), hex('#0c0508'), t);
    const streak = Math.exp(-(((x - JX) / 60) ** 2));
    c = add3(c, hex('#ff9a2a'), 0.3 * streak * (0.4 + 0.6 * t));
    // the stream's glow on the lid, off to the right
    c = add3(c, hex('#ff8a20'), 0.4 * Math.exp(-(((x - 330) / 36) ** 2)) * smooth(0.2, 1, t));
    // a wide, faint sky of the room in it near the spine
    c = add3(c, hex('#3a1a22'), 0.2 * (1 - t) * (0.6 + 0.4 * vnoise(x * 0.05, 3)));
    // the edge's bevel just inside the near edge: a crisp lit line
    const d = ny - y;
    c = add3(c, hex('#ffc070'), 0.8 * Math.exp(-(((d - 1.6) / 0.9) ** 2)) * (0.35 + 0.65 * Math.exp(-Math.abs(x - JX) / 170)));
    put(o, c);
    return;
  }
  // the case's side: a band below the edge, the lid's thickness and the rim first
  const d = y - ny;
  c = hex('#08050a');
  // the lid's edge (a thin band of its thickness), then a dark seam, then the case's long curved face
  if (d < 6) c = lerp3(hex('#1a0c10'), hex('#2a1418'), d / 6);
  else if (d < 7.4) c = hex('#030204');
  // the long highlight along the case's curve, warm towards the jar
  const hl = Math.exp(-(((d - 16) / 3.2) ** 2));
  c = add3(c, hex('#ffb060'), 0.45 * hl * (0.3 + 0.7 * Math.exp(-Math.abs(x - JX) / 200)));
  c = add3(c, hex('#fff0d0'), 0.75 * Math.exp(-(((d - 16) / 0.8) ** 2)) * (0.25 + 0.75 * Math.exp(-Math.abs(x - JX - 20) / 120)));
  // the stream's glow down the case under it, and the jar's
  c = add3(c, hex('#ff8a20'), 0.6 * Math.exp(-(((x - 356) / 28) ** 2)) * Math.exp(-d / 60));
  c = add3(c, hex('#ff9a2a'), 0.3 * Math.exp(-(((x - JX) / 50) ** 2)) * Math.exp(-d / 40));
  // the room's dim reflection low on the case, broken by its grain of polish
  c = add3(c, hex('#2a1218'), 0.35 * smooth(30, 80, d) * (0.7 + 0.3 * fbm(x * 0.02, d * 0.1, 2)));
  put(o, c);
}
const LACQUER_BOX = { x: 0, y: 160, w: W, h: H - 160 };

/** The keys at the left in front of the lid: white keys running back from their fronts, black keys in twos and threes,
 *  the cheek block at the near end, the fallboard standing behind them. */
function keys(ctx: Ctx): void {
  const [ax, ay] = LID_A;
  const [bx, by] = LID_B;
  // the keys' back line (under the lid's front edge) and front line
  const back = (t: number): [number, number] => [ax + (bx - ax) * t, ay + (by - ay) * t + KEY_DROP];
  const front = (t: number): [number, number] => [back(t)[0] + KEY_OUT[0], back(t)[1] + KEY_OUT[1]];
  const N = 13;
  ctx.save();
  ctx.lineJoin = 'round';
  // the case under the keys (its side towards us, below the nearest key's edge), down out of the frame
  const f0 = front(0);
  const b0 = back(0);
  ctx.fillStyle = '#0a0608';
  ctx.beginPath();
  ctx.moveTo(f0[0], f0[1]);
  ctx.lineTo(b0[0], b0[1]);
  ctx.lineTo(b0[0], H + 4);
  ctx.lineTo(f0[0], H + 4);
  ctx.closePath();
  ctx.fill();
  // the white keys
  for (let i = 0; i < N; i++) {
    const t0 = i / N;
    const t1 = (i + 1) / N;
    const p = [back(t0), back(t1), front(t1), front(t0)];
    const lit = 0.85 + 0.15 * Math.exp(-Math.hypot(p[0][0] - JX, p[0][1] - HEART_Y) / 200);
    ctx.fillStyle = `rgb(${Math.round(246 * lit)},${Math.round(226 * lit)},${Math.round(188 * lit)})`;
    ctx.beginPath();
    ctx.moveTo(...p[0]);
    for (const q of p.slice(1)) ctx.lineTo(...q);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#3a2418', 0.9);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // the key's front lip, catching the glow
    ctx.strokeStyle = rgba('#fff0d0', 0.7 * lit);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(...front(t0 + 0.08 / N));
    ctx.lineTo(...front(t1 - 0.08 / N));
    ctx.stroke();
  }
  // the black keys: in the back two-thirds, in groups of two and three
  const pattern = [1, 1, 0, 1, 1, 1, 0];
  for (let i = 0; i < N - 1; i++) {
    if (!pattern[i % 7]) continue;
    const t = (i + 1) / N;
    const w = 0.27 / N;
    const q = (tt: number, s: number): [number, number] => {
      const b = back(tt);
      return [b[0] + KEY_OUT[0] * s, b[1] + KEY_OUT[1] * s - 3];
    };
    const p = [q(t - w, 0), q(t + w, 0), q(t + w, 0.56), q(t - w, 0.56)];
    // its side, standing up off the white keys
    ctx.fillStyle = '#050304';
    ctx.beginPath();
    ctx.moveTo(...p[3]);
    ctx.lineTo(...p[2]);
    ctx.lineTo(p[2][0], p[2][1] + 3);
    ctx.lineTo(p[3][0], p[3][1] + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0c080a';
    ctx.beginPath();
    ctx.moveTo(...p[0]);
    for (const r of p.slice(1)) ctx.lineTo(...r);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#ffb060', 0.55);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(...p[1]);
    ctx.lineTo(...p[2]);
    ctx.stroke();
  }
  // the fallboard: a black lacquered board standing at the keys' back, up to the lid, its top edge lit
  ctx.fillStyle = '#0a0608';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(...back(1));
  ctx.lineTo(...back(0));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb868', 0.75);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ax + 1, ay - 0.6);
  ctx.lineTo(bx - 1, by - 0.6);
  ctx.stroke();
  // the cheek block at the near end of the keys: a black block a little higher than them, its top lit
  const cheek = [back(-0.07), back(0), front(0), front(-0.07)].map(([x, y]): [number, number] => [x, y - 3]);
  ctx.fillStyle = '#0c0709';
  ctx.beginPath();
  ctx.moveTo(...cheek[0]);
  for (const p of cheek.slice(1)) ctx.lineTo(...p);
  ctx.lineTo(cheek[3][0], H + 4);
  ctx.lineTo(cheek[0][0], H + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb868', 0.8);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(...cheek[3]);
  ctx.lineTo(...cheek[0]);
  ctx.stroke();
  ctx.restore();
}

// ——— the bar behind ———

/** The bar: a red velvet curtain at the left (crisp folds), panelling, the back bar's shelf of bottles at the right, all
 *  lit only by the jar and falling into a red-brown dark. */
function barPx(x: number, y: number, o: Float32Array): void {
  const lit = Math.exp(-Math.hypot(x - HEART[0], (y - HEART[1]) * 1.2) / 230);
  let c: RGB;
  if (x < 196 - y * 0.08) {
    // the curtain: folds hanging straight, each a lit ridge and a dark trough, a crisp edge where a fold turns
    const ph = (x + 6 * Math.sin(y * 0.02)) / 23;
    const f = ph - Math.floor(ph);
    const ridge = Math.sin(f * Math.PI) ** 0.6;
    c = lerp3(hex('#1c0508'), hex('#7a1a1e'), ridge);
    c = mul3(c, 0.85 + 0.25 * vnoise(x * 0.3, y * 0.02));
    // velvet's sheen: a bright crest on the side towards the light
    c = add3(c, hex('#ff7a5a'), 0.5 * Math.exp(-(((f - 0.62) / 0.06) ** 2)));
    c = mul3(c, 0.15 + 1.3 * lit);
    // its edge: a deep shadow where it meets the wall
    const e = 196 - y * 0.08 - x;
    c = mul3(c, 1 - 0.7 * Math.exp(-e / 4));
  } else {
    // panelling: dark mahogany in tall panels with lit mouldings
    const px = (x - 196) / 92;
    const pf = px - Math.floor(px);
    c = mul3(hex('#2a1210'), 0.8 + 0.3 * fbm(x * 0.04, y * 0.004, 3));
    if (pf < 0.05) c = mul3(c, 0.45);
    else if (pf < 0.075) c = add3(c, hex('#ffa060'), 0.35);
    c = mul3(c, 0.2 + 1.4 * lit);
    // the back bar's shelf at the right: a lit edge, bottles standing on it in silhouette
    if (x > 400) {
      const shelf = 118;
      if (y > shelf && y < shelf + 5) c = add3(mul3(hex('#1a0a08'), 1), hex('#ffa060'), 0.3 * (y < shelf + 1.5 ? 1 : 0.2) * lit * 2);
      const bi = Math.floor((x - 400) / 26);
      const bx = 400 + bi * 26 + 13 + 4 * (hash(bi, 3) - 0.5);
      const bh = 46 + 18 * hash(bi, 4);
      const neck = y < shelf - bh * 0.62;
      const half = neck ? 3 : 8 + 2 * hash(bi, 5);
      if (y < shelf && y > shelf - bh && Math.abs(x - bx) < half) {
        const g = [hex('#1a3020'), hex('#3a1a10'), hex('#20203a')][Math.floor(hash(bi, 6) * 3)];
        c = mul3(g, 0.55 + 0.6 * lit * 3);
        // a crisp warm rim on the side towards the jar
        if (x - bx < -half + 1.6) c = add3(c, hex('#ffb060'), 0.9 * lit * 2.5);
        // the glass's sheen: a crisp highlight stripe down each bottle's body
        if (!neck && Math.abs(x - bx + half * 0.45) < 1.1) c = add3(c, hex('#ffe0b0'), 0.55);
        if (Math.abs(x - bx) > half - 0.8) c = mul3(c, 0.4);
      }
    }
  }
  put(o, c);
}

/** The bar's far lights out of focus: crisp discs (a filled body and a brighter rim), dim, warm. */
function farLights(ctx: Ctx): void {
  const r = rng(91);
  ctx.save();
  for (let i = 0; i < 11; i++) {
    const x = 200 + r() * 360;
    const y = 18 + r() * 70;
    if (Math.abs(x - HEART[0]) < 90) continue;
    const rad = 5 + r() * 7;
    const col = ['#ff9a40', '#ffcf6a', '#ff6a4a'][i % 3];
    ctx.fillStyle = rgba(col, 0.13 + 0.1 * r());
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(col, 0.3);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the coins ———

/** A tip coin with a firmer ink edge (the hero's outline) and a sheen across its face. */
function tipCoin(ctx: Ctx, x: number, y: number, rad: number, turn: number, rot: number, lit: number): void {
  coin(ctx, x, y, rad, { turn, rot, glint: lit > 0.6 ? 1 : 0.5, stamp: false });
  const ry = Math.max(0.08, Math.cos(turn)) * rad;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // dimmed by how deep it lies (multiplied), a hot sheen across the lit ones
  if (lit < 0.98) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${Math.round(255 * (0.35 + 0.65 * lit))},${Math.round(255 * (0.25 + 0.75 * lit))},${Math.round(255 * (0.2 + 0.8 * lit))})`;
    ctx.beginPath();
    ctx.ellipse(0, rad * 0.06, rad + 0.6, ry + rad * 0.12, 0, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.9, rad * 0.12);
  ctx.beginPath();
  ctx.ellipse(0, rad * 0.06, rad, ry + rad * 0.1, 0, 0, TAU);
  ctx.stroke();
  if (lit > 0.6) {
    ctx.strokeStyle = rgba('#fffbe0', 0.8 * (lit - 0.5));
    ctx.lineWidth = Math.max(0.6, rad * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 0.86, ry * 0.86, 0, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
  }
  ctx.restore();
}

interface Coin {
  x: number;
  y: number;
  r: number;
  turn: number;
  rot: number;
  lit: number;
}

/** The coins packed in the jar: a back layer (deeper, dimmer) and a front layer against the glass (bright). */
const IN_JAR: Coin[] = (() => {
  const r = rng(7);
  const out: Coin[] = [];
  for (const layer of [0, 1]) {
    for (let y = JB + 4; y > SH - 18; y -= layer ? 13 : 15) {
      for (let x = JX - JR - 6 + r() * 10; x < JX + JR + 8; x += layer ? 16 : 19) {
        const glow = Math.exp(-Math.hypot(x - JX, (y - HEART_Y) * 1.1) / 60);
        out.push({ x: x + (r() - 0.5) * 6, y: y + (r() - 0.5) * 6, r: 9 + r() * 3, turn: 0.35 + r() * 1.05, rot: (r() - 0.5) * 1.6, lit: layer ? 0.55 + 0.45 * glow : 0.3 + 0.3 * glow });
      }
    }
  }
  return out;
})();

/** The heap over the mouth: a dome of coins higher than the rim, some tipping over its right side. */
const HEAP: Coin[] = (() => {
  const r = rng(12);
  const out: Coin[] = [];
  for (let i = 0; i < 60; i++) {
    const u = (r() - 0.5) * 2;
    const top = Math.sqrt(Math.max(0, 1 - u * u));
    const v = r() ** 0.8;
    out.push({ x: JX + u * (NECK - 2), y: JT + 2 - v * top * 30, r: 9 + r() * 3, turn: 0.6 + r() * 0.8, rot: (r() - 0.5) * 1.2, lit: 0.75 + 0.25 * v });
  }
  return out.sort((a, b) => a.y - b.y);
})();

/** The spill: down the jar's right side, across the lid in a pile, and over the edge in a stream. */
const SPILL: Coin[] = (() => {
  const r = rng(23);
  const out: Coin[] = [];
  // tumbling off the heap and down the jar's right shoulder and side
  // over the lip on the right and down the jar's shoulder and side, each lying against the glass
  for (const [x, y, turn, rot] of [
    [JX + NECK - 2, JT - 4, 0.9, 0.5],
    [JX + NECK + 6, JT + 4, 0.7, 0.9],
    [JX + JR + 2, SH - 4, 0.5, 1.2],
    [JX + JR + 5, SH + 14, 0.4, 1.4],
    [JX + JR + 6, SH + 36, 0.5, 1.3],
    [JX + JR + 4, SH + 58, 0.6, 1.1],
  ]) {
    out.push({ x, y, r: 10.5, turn, rot, lit: 0.92 - (y - JT) / 300 });
  }
  // the spill thick where it leaves the jar: a second and third coin deep down the shoulder and side
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = JX + NECK + 4 + t * (JR - NECK + 14) + (r() - 0.5) * 8 + 10 * Math.sin(t * 3);
    const y = JT - 2 + t * (JB - JT - 8) + (r() - 0.5) * 6;
    out.push({ x, y, r: 9.5 + r() * 2, turn: 0.3 + r() * 0.6, rot: 0.6 + r() * 0.9, lit: 1 - t * 0.12 });
  }
  // the pile on the lid, from the jar's foot out to the edge, lower as it goes
  for (let i = 0; i < 52; i++) {
    const t = r() ** 0.9;
    const x = JX + JR - 12 + t * 78;
    const ny = nearY(x);
    const base = JB + 2 + (ny - 6 - JB - 2) * t + (r() - 0.5) * 8;
    const hh = 26 * (1 - t) ** 1.2 + 6;
    const u = r();
    out.push({ x: x + (r() - 0.5) * 10, y: base - u * hh, r: 9 + r() * 2.5, turn: 0.85 + r() * 0.5, rot: (r() - 0.5) * 0.8, lit: 0.6 + 0.35 * u });
  }
  // a few loose ones on the lid round the jar's foot on the left
  for (const [x, y] of [
    [JX - JR - 12, JB + 8],
    [JX - JR - 30, JB + 16],
    [JX + 26, JB + 20],
  ]) {
    out.push({ x, y, r: 9.5, turn: 1.1, rot: (r() - 0.5) * 0.6, lit: 0.6 });
  }
  return out.sort((a, b) => a.y - b.y);
})();

/** The stream over the edge: coins pouring off the lid in a curve, turning as they fall. */
const STREAM: Coin[] = (() => {
  const r = rng(31);
  const out: Coin[] = [];
  for (let i = 0; i < 28; i++) {
    // where it went over (along the edge) and how far it has fallen (spaced wider as they speed up)
    const e = r();
    const t = (i / 27) ** 0.75;
    const x0 = 326 + e * 44;
    const fall = 40 * t ** 1.5;
    out.push({ x: x0 + 16 * t + 6 * e * t + (r() - 0.5) * 8, y: nearY(x0) - 3 + fall + (r() - 0.5) * 5, r: 8.5 + r() * 2.5, turn: 0.2 + r() * 1.2, rot: r() * TAU, lit: 0.95 - 0.4 * t });
  }
  // and a few in the air, flung off the front of it, turning
  for (const [x, y, rr, turn] of [
    [384, 240, 9.5, 0.3],
    [402, 254, 9, 1.2],
  ]) {
    out.push({ x, y, r: rr, turn, rot: r() * TAU, lit: 0.75 });
  }
  return out.sort((a, b) => a.y - b.y);
})();

/** Coins in the air: tumbling off the heap past the jar's right shoulder (each with a short trail back up the way it
 *  came), the jar too full to hold them. */
const FLYING: [number, number, number, number, number][] = [
  // x, y, radius, turn, rot
  [JX + NECK + 26, JT - 20, 10.5, 0.2, 0.4],
  [JX + JR + 30, JT + 12, 10, 1.25, 1.9],
  [JX + JR + 22, SH + 30, 10, 0.75, 2.6],
];

// ——— painting the jar ———

/** The inside: the coins packed in, glowing from the heart of the jar like a lantern. */
function jarInside(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  jarPath(ctx, WALL);
  ctx.clip();
  // the gold's glow inside
  const g = ctx.createRadialGradient(JX, HEART_Y, 6, JX, HEART_Y, 96);
  g.addColorStop(0, '#fff2b0');
  g.addColorStop(0.35, '#ffc23a');
  g.addColorStop(0.8, '#a85808');
  g.addColorStop(1, '#4a2004');
  ctx.fillStyle = g;
  ctx.fillRect(JX - JR - 2, JT - 12, JR * 2 + 4, JB - JT + 24);
  for (const k of IN_JAR) tipCoin(ctx, k.x, k.y, k.r, k.turn, k.rot, k.lit);
  // the light in the heart of it: added over the coins
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, JX, HEART_Y, 52, '#ffb030', 0.35);
  ctx.restore();
}

/** The glass over the coins: thicker at its sides (a darker amber band and a bright refracted edge), the light's
 *  streaks down its front, the shoulder's highlight, the threaded rim, the ink outline. */
function jarGlass(ctx: Ctx): void {
  const outline = new Path2D();
  jarPath(outline);
  ctx.save();
  ctx.save();
  ctx.clip(outline);
  // the glass wall between the outline and the coins: dark amber glass with the gold coming through it, its inner face
  // catching a bright line where it meets the coins (even-odd: the outline less the inside)
  const wallPath = new Path2D(outline);
  jarPath(wallPath, WALL);
  ctx.fillStyle = rgba('#1e0e04', 0.94);
  ctx.fill(wallPath, 'evenodd');
  ctx.fillStyle = rgba('#ffb040', 0.14);
  ctx.fill(wallPath, 'evenodd');
  ctx.strokeStyle = rgba('#fff2c8', 0.85);
  ctx.lineWidth = 1.2;
  const inner = new Path2D();
  jarPath(inner, WALL);
  ctx.stroke(inner);
  // the thick bottom: a lens of glass with the gold refracted in it, a cool line along its front edge
  ctx.fillStyle = rgba('#3a1c06', 0.9);
  ctx.beginPath();
  ctx.ellipse(JX, JB - WALL * 3, JR - WALL, (JR - WALL) * RY, 0, 0, Math.PI);
  ctx.ellipse(JX, JB, JR - 2, (JR - 2) * RY, 0, Math.PI, 0, true);
  ctx.fill();
  // the gold refracted in the lens: a bright band through its middle
  ctx.fillStyle = rgba('#ffc84a', 0.55);
  ctx.beginPath();
  ctx.ellipse(JX, JB - WALL * 1.6, JR - WALL - 4, (JR - WALL) * RY * 0.7, 0, 0.2, Math.PI - 0.2);
  ctx.ellipse(JX, JB - WALL * 2.4, JR - WALL - 4, (JR - WALL) * RY * 0.7, 0, Math.PI - 0.2, 0.2, true);
  ctx.fill();
  ctx.strokeStyle = rgba('#e8f4ff', 0.85);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(JX, JB - 1.5, JR - 4, (JR - 4) * RY, 0, 0.35, Math.PI - 0.35);
  ctx.stroke();
  // one long highlight stripe down the front, left of centre (a hard core in a soft sheen), and a faint one on the right
  ctx.fillStyle = rgba('#ffffff', 0.28);
  ctx.fillRect(JX - JR * 0.62, SH - 6, 13, JB - SH - 10);
  ctx.fillStyle = rgba('#ffffff', 0.95);
  ctx.fillRect(JX - JR * 0.56, SH - 4, 4.4, JB - SH - 16);
  ctx.fillStyle = rgba('#ffffff', 0.22);
  ctx.fillRect(JX + JR * 0.7, SH + 8, 3, JB - SH - 30);
  // the shoulder's highlight
  ctx.strokeStyle = rgba('#ffffff', 0.75);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(JX - JR + 6, SH + 4);
  ctx.quadraticCurveTo(JX - JR + 5, SH - 4, JX - NECK + 6, SH - 7);
  ctx.stroke();
  ctx.restore();
  // the glass's cool edge just inside the outline (it reads as glass against the warm gold), then the ink outline
  ctx.strokeStyle = rgba('#d8ecff', 0.85);
  ctx.lineWidth = 2.4;
  ctx.save();
  ctx.clip(outline);
  ctx.stroke(outline);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke(outline);
  ctx.restore();
}

/** The mouth's rim: its back half (behind the heap) and its front half with the threads (in front of the heap's foot). */
function rim(ctx: Ctx, front: boolean): void {
  ctx.save();
  const a0 = front ? 0 : Math.PI;
  const a1 = front ? Math.PI : TAU;
  ctx.lineCap = 'round';
  // the glass lip: thick, light catching it
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(JX, JT, NECK, NECK * RY, 0, a0, a1);
  ctx.stroke();
  ctx.strokeStyle = front ? '#f4f8ff' : '#b89a6a';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.ellipse(JX, JT, NECK, NECK * RY, 0, a0, a1);
  ctx.stroke();
  if (front) {
    // the threads below the lip, slanting round the neck
    for (const dy of [7, 13]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(JX, JT + dy, NECK, NECK * RY, -0.03, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.strokeStyle = rgba('#eef6ff', 0.9);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(JX, JT + dy - 1, NECK, NECK * RY, -0.03, 0.4, Math.PI - 0.6);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.beginPath();
    ctx.ellipse(JX - NECK * 0.6, JT + NECK * RY * 0.8, 6, 1.4, -0.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The label: a cream paper tag stuck on the front, hand-lettered TIPS, the glow behind it through the paper's edges. */
function label(ctx: Ctx): void {
  ctx.save();
  ctx.translate(JX + 4, 166);
  ctx.rotate(-0.06);
  const w = 74;
  const h = 32;
  ctx.fillStyle = '#f4e2b8';
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2 + 1);
  ctx.lineTo(w / 2 - 1, h / 2);
  ctx.lineTo(-w / 2 + 1, h / 2 - 1);
  ctx.closePath();
  ctx.fill();
  // the paper curves round the jar: darker at its ends, the glow through its edges
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, rgba('#8a5a2a', 0.5));
  g.addColorStop(0.25, rgba('#8a5a2a', 0));
  g.addColorStop(0.75, rgba('#8a5a2a', 0));
  g.addColorStop(1, rgba('#8a5a2a', 0.55));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#ffc860', 0.9);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // tape across its top corners
  ctx.fillStyle = rgba('#fff8e0', 0.55);
  ctx.fillRect(-w / 2 - 3, -h / 2 - 3, 12, 6);
  ctx.fillRect(w / 2 - 9, -h / 2 - 2, 12, 6);
  // the lettering: a thick marker
  ctx.fillStyle = '#2a1008';
  ctx.font = '700 23px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIPS', 0, 1.5);
  ctx.restore();
}

// ——— the layers ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, barPx);
  farLights(ctx);
  L.surround(ctx, 0.75);
}

function piano(ctx: Ctx): void {
  pixels(ctx, LACQUER_BOX, lacquerPx, 2);
  // the far lights mirrored in the lid: small crisp smears, squashed by the grazing view
  ctx.save();
  ctx.beginPath();
  lidPath(ctx);
  ctx.clip();
  for (const [x, a] of [
    [392, 0.35],
    [446, 0.25],
    [508, 0.3],
    [140, 0.2],
  ]) {
    const y = farY(x) + 6;
    ctx.fillStyle = rgba('#ffb060', a);
    ctx.beginPath();
    ctx.ellipse(x, y, 6, 1.3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fff0d0', a);
    ctx.beginPath();
    ctx.ellipse(x - 1, y - 0.3, 2.6, 0.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  keys(ctx);
  musicDesk(ctx);
  // the lid's front and near edges inked
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(LID_A[0], LID_A[1]);
  for (let x = LID_A[0]; x <= W + 6; x += 6) ctx.lineTo(x, nearY(x));
  ctx.stroke();
  // the near edge's rim, lit by the jar and hottest where the coins pour over it
  for (let x = LID_A[0] + 6; x < W; x += 3) {
    const k = 0.35 * Math.exp(-Math.abs(x - JX) / 160) + 0.65 * Math.exp(-(((x - 350) / 46) ** 2));
    ctx.strokeStyle = rgba('#ffd890', Math.min(1, 0.25 + k));
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, nearY(x) - 1.6);
    ctx.lineTo(x + 3, nearY(x + 3) - 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

/** The jar mirrored in the lacquer: the jar and its coins laid upside down about its base, dim, inside the lid. */
function reflection(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  lidPath(ctx);
  ctx.clip();
  ctx.globalAlpha = 0.85;
  ctx.translate(0, JB * 2 + 4);
  ctx.scale(1, -1);
  jarInside(ctx);
  jarGlass(ctx);
  // the label fainter than the jar, so its mirrored letters don't read as text at strip size
  ctx.globalAlpha = 0.45;
  label(ctx);
  ctx.restore();
  // the lacquer darkens it towards us
  ctx.save();
  ctx.beginPath();
  lidPath(ctx);
  ctx.clip();
  const g = ctx.createLinearGradient(0, JB + 8, 0, JB + 40);
  g.addColorStop(0, rgba('#0a0608', 0));
  g.addColorStop(1, rgba('#0a0608', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(JX - JR - 10, JB, JR * 2 + 20, 34);
  ctx.restore();
}

function jar(ctx: Ctx): void {
  // its contact on the lid (in the group's units against the light's card position: the light is almost straight above
  // the jar, so the direction barely moves)
  L.contact(ctx, JX, JB + 2, JR * 1.02, 6, 1);
  // the hard dark line where the glass meets the lacquer
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(JX, JB + 1, JR + 2, JR * RY + 2.5, 0, 0, TAU);
  ctx.fill();
  // the glass's foot lit where it sits: a hot line along the front of the contact
  ctx.strokeStyle = '#ffe6a0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(JX, JB + 1.5, JR + 1, JR * RY + 1.5, 0, 0.25, Math.PI - 0.25);
  ctx.stroke();
  jarInside(ctx);
  rim(ctx, false);
  for (const k of HEAP) tipCoin(ctx, k.x, k.y, k.r, k.turn, k.rot, k.lit);
  jarGlass(ctx);
  rim(ctx, true);
  label(ctx);
}

function spill(ctx: Ctx): void {
  for (const k of SPILL) {
    // a firm contact under each coin lying on the lid
    if (k.y > JB - 4 && k.x > JX + 30) {
      ctx.fillStyle = rgba('#000000', 0.5);
      ctx.beginPath();
      ctx.ellipse(k.x + 1, k.y + k.r * 0.45, k.r * 1.05, k.r * 0.3, 0, 0, TAU);
      ctx.fill();
    }
    tipCoin(ctx, k.x, k.y, k.r, k.turn, k.rot, k.lit);
  }
  for (const k of STREAM) tipCoin(ctx, k.x, k.y, k.r, k.turn, k.rot, k.lit);
  for (const [x, y, rad, turn, rot] of FLYING) {
    // its trail: two crisp speed lines back towards the heap it came off
    const dx = JX + 10 - x;
    const dy = JT - 14 - y;
    const d = Math.hypot(dx, dy);
    const [ux, uy] = [dx / d, dy / d];
    ctx.save();
    ctx.strokeStyle = rgba('#ffe0a0', 0.8);
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (const o of [-0.5, 0.5]) {
      const ox = -uy * o * rad;
      const oy = ux * o * rad;
      ctx.beginPath();
      ctx.moveTo(x + ux * (rad + 3) + ox, y + uy * (rad + 3) + oy);
      ctx.lineTo(x + ux * (rad + 15) + ox, y + uy * (rad + 15) + oy);
      ctx.stroke();
    }
    ctx.restore();
    tipCoin(ctx, x, y, rad, turn, rot, 0.95);
  }
}

/** The music desk: a black lacquered rack standing on the lid's front at the left, a score open on it (staves and
 *  notes in ink), its pages lit warm on the side towards the jar. */
function musicDesk(ctx: Ctx): void {
  // its foot along the lid's front edge (from t0 to t1 of the way from LID_A to LID_B), leaning back as it rises
  const along = (t: number): Pt => [LID_A[0] + (LID_B[0] - LID_A[0]) * t, LID_A[1] + (LID_B[1] - LID_A[1]) * t];
  const f0 = along(0.18);
  const f1 = along(0.95);
  const HT = 80;
  const LEAN = 10;
  const up = (p: Pt, h: number): Pt => [p[0] + LEAN * (h / HT), p[1] - h];
  ctx.save();
  ctx.lineJoin = 'round';
  // the rack: a lacquered board, its fretwork top
  const quad = (a: Pt, b: Pt, c: Pt, d: Pt): void => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.lineTo(...d);
    ctx.closePath();
  };
  quad(f0, f1, up(f1, HT), up(f0, HT));
  const g = ctx.createLinearGradient(f0[0], 0, f1[0], 0);
  g.addColorStop(0, '#050304');
  g.addColorStop(1, '#1c0e0c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // its lit edges: the top and the side towards the jar
  ctx.strokeStyle = rgba('#ffb868', 0.85);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(...up(f0, HT - 0.8));
  ctx.lineTo(...up(f1, HT - 0.8));
  ctx.lineTo(...up(f1, 2));
  ctx.stroke();
  // the score: two pages open on the rack, the right one curling up off it
  const pg = (t0: number, t1: number, curl: number): void => {
    const a = along(0.18 + (0.95 - 0.18) * t0);
    const b = along(0.18 + (0.95 - 0.18) * t1);
    const a0 = up(a, 8);
    const b0 = up(b, 8);
    const a1 = up(a, HT - 6);
    const b1 = up(b, HT - 6 + curl);
    quad(a0, b0, b1, a1);
    const pgG = ctx.createLinearGradient(a0[0], 0, b0[0], 0);
    pgG.addColorStop(0, '#7a684e');
    pgG.addColorStop(1, '#d8c8a6');
    ctx.fillStyle = pgG;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // the staves: five lines a system, three systems, and blobs of notes on them
    for (let sys = 0; sys < 3; sys++) {
      const h0 = HT - 16 - sys * 17;
      for (let ln = 0; ln < 5; ln++) {
        const h = h0 - ln * 2;
        const p = up(a, h);
        const q = up(b, h + curl * (h / HT));
        ctx.strokeStyle = rgba('#2a1a10', 0.7);
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(p[0] + 3, p[1]);
        ctx.lineTo(q[0] - 3, q[1]);
        ctx.stroke();
      }
      for (let k = 0; k < 6; k++) {
        const u = (k + 0.5) / 6;
        const hn = h0 - 1 - 8 * hash(sys * 7 + k, Math.round(t0 * 10));
        const p = up([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], hn);
        ctx.fillStyle = '#1a0e08';
        ctx.beginPath();
        ctx.ellipse(p[0], p[1], 1.5, 1.1, -0.4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#1a0e08';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(p[0] + 1.3, p[1]);
        ctx.lineTo(p[0] + 1.3 + LEAN * 0.08, p[1] - 6);
        ctx.stroke();
      }
    }
  };
  pg(0.04, 0.5, 0);
  pg(0.5, 0.97, 2);
  // the jar's light along the right page's edge
  const e = along(0.18 + (0.95 - 0.18) * 0.97);
  ctx.strokeStyle = rgba('#fff0c8', 0.9);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(...up(e, 9));
  ctx.lineTo(...up(e, HT - 4));
  ctx.stroke();
  // the rack's ledge the score stands on
  quad(up(f0, 9), up(f1, 9), up(f1, 5), up(f0, 5));
  ctx.fillStyle = '#0e0809';
  ctx.fill();
  ctx.strokeStyle = rgba('#ffb868', 0.7);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(...up(f0, 9));
  ctx.lineTo(...up(f1, 9));
  ctx.stroke();
  ctx.restore();
}

function glints(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the bloom centred a little above the heart, over the heap
  glowAt(ctx, JX, HEART_Y - 10, 120, '#ff9a20', 0.16);
  ctx.restore();
  for (const [x, y, s] of [
    [JX - 14, JT - 14, 14],
    [JX + 26, JT - 4, 10],
    [JX - 22, 140, 12],
    [360, 232, 11],
    [318, 192, 9],
  ]) {
    twinkle(ctx, x, y, s, 1, 0.2, '#fff6d8');
  }
}

export const TIPS_CARD: CardSceneSpec = {
  id: 'tips',
  frame: 'window',
  motion: 'still',
  focus: { x: HEART[0] + 30, y: HEART[1], r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'piano', draw: (ctx) => inGroup(ctx, () => piano(ctx)) },
    { id: 'reflection', draw: (ctx) => inGroup(ctx, () => reflection(ctx)) },
    { id: 'jar', draw: (ctx) => inGroup(ctx, () => jar(ctx)) },
    { id: 'spill', draw: (ctx) => inGroup(ctx, () => spill(ctx)) },
    { id: 'glints', draw: (ctx) => inGroup(ctx, () => glints(ctx)) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.25, cool: 0.35, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.55, 0.36),
};

registerCardScene(TIPS_CARD);
