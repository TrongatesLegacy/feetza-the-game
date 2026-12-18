// Spring-Loaded's card (Common: a still; Common batch 3, the gate's SL2, the jack-in-the-box). The card sends feet flying
// back up, so the picture is the spring's burst: in a toy shop at night a painted jack-in-the-box has just sprung, its lid
// flung open past upright on its hinge, and out of it on a big coiled steel spring a pizza has shot up in place of the
// clown, the spring still bent and quivering from the pop. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the brass display lamp at the top edge, a warm white,
// its beam a crisp-edged cone down to the shelf. It makes the spring's chrome coils the brightest thing (a warm rim and
// a white streak along each turn's top, the room's dark horizon mirrored along it, a cool bounce under), lights the
// pizza's top, the lid's lining and the box's top edges and pools on the shelf; the shop's shelves and the toys on them
// (dulled towards the dark) fall away into a plum dark.
//
// Far to near: the dark shop (the shelving's uprights, its upper shelf's plank, the toys painted in their colours and
// lit by the lamp: alphabet blocks, a drum, a top, a tin, a toy soldier, a beach ball), the shelf the box stands on, the
// lamp's beam and pool; the lid (hinged on the top's right edge), its lining towards us; the box (pixel by pixel in
// perspective: lacquered tin, a harlequin of red and gold on its front and stars on its side, gold trim, wear, its crank
// in profile) and its dark mouth; a lettered block and two marbles in front of it; the spring's far halves of turn, its
// near halves; the pizza on the spring's cap; the pop's action lines; the lamp. All still (a Common has no motion: the
// shop's pop on buy is shared code).
//
// Scale: the spring and its pizza stand about 65% of the clear band's height, the box below them about a third.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Pt, type RGB, add3, fbm, hash, hex, homography, lerp3, mul3, pixels, put, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120a16';

// ——— the box ———

/** The box's corners on the card: its top's four (front left, front right, back right, back left) and its foot's
 *  front three (the back left one is hidden). Seen from a little above and to its left. */
const TFL: Pt = [214, 196];
const TFR: Pt = [314, 204];
const TBR: Pt = [350, 186];
const TBL: Pt = [252, 179];
const BFL: Pt = [216, 262];
const BFR: Pt = [312, 268];
const BBR: Pt = [347, 249];
const UNIT: Pt[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
/** Each face from its own unit square (u across, v down). */
const FRONT = homography(UNIT, [TFL, TFR, BFR, BFL]);
const SIDE = homography(UNIT, [TFR, TBR, BBR, BFR]);
const TOP = homography(UNIT, [TFL, TFR, TBR, TBL]);
/** The lid, hinged along the top's right edge and flung open past upright, leaning out to the right with its lining
 *  towards us: its free edge's near and far corners (u along the hinge, v from the free edge to the hinge). */
const LID_FREE_N: Pt = [348, 136];
const LID_FREE_F: Pt = [386, 118];
const LID = homography(UNIT, [LID_FREE_N, LID_FREE_F, TBR, TFR]);

/** The one light: the display lamp above, out of frame. */
const L = keyLight({ x: 290, y: -20, col: '#ffe2a8', reach: 300, dark: '#0c0612', fill: '#2c2240', hot: '#fffaf0', rimCol: '#fff0d0' });
/** The lamp's light on a point (1 under it, falling off to the sides and down). */
/** The lamp's shade (its arm's foot) on the card, just inside the top edge. */
const LAMP: Pt = [292, 4];
const lampAt = (x: number, y: number): number => Math.exp(-(((x - 290) / 170) ** 2)) * (0.55 + 0.45 * Math.exp(-Math.max(0, y - 120) / 160));

/** Two '#rrggbb' colours mixed. */
const mixHex = (a: string, b: string, t: number): string => {
  const c = lerp3(hex(a), hex(b), t);
  return `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
};
const inside = (p: Pt): boolean => p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1;

/** Lacquered tin with its paint: a little grain, wear on the edges (bare tin showing), a varnish sheen. */
function tin(c: RGB, u: number, v: number, x: number, y: number): RGB {
  let o = mul3(c, 0.88 + 0.16 * fbm(x * 0.06, y * 0.06, 3));
  // worn at the edges: bare tin through the paint
  const edge = Math.min(u, 1 - u, v, 1 - v);
  const wear = smooth(0.5, 0.7, vnoise(x * 0.35, y * 0.35)) * (1 - smooth(0.02, 0.09, edge));
  o = lerp3(o, hex('#c8c0b0'), 0.75 * wear);
  // scuffs and chips across the paint
  if (vnoise(x * 0.9 + 7, y * 0.9) > 0.86) o = lerp3(o, hex('#a8a090'), 0.5);
  return o;
}

/** The box pixel by pixel: the front's harlequin, the side's stars, the trim, the open top's dark mouth and rim. */
function boxPx(x: number, y: number, o: Float32Array): void {
  const lit = lampAt(x, y);
  let p = FRONT.inv(x, y);
  if (inside(p)) {
    const [u, v] = p;
    // a harlequin of red and gold diamonds, a gold border, a pizza-slice badge in the middle of it all
    const du = u * 4;
    const dv = v * 3;
    const a = Math.abs((du % 1) - 0.5) + Math.abs((dv % 1) - 0.5);
    let c: RGB = a < 0.5 ? hex('#d82a22') : hex('#8a1210');
    if (Math.abs(a - 0.5) < 0.035) c = hex('#f0c040');
    // the border: a gold band inset from the edges, with a dark line inside it
    const e = Math.min(u, 1 - u, v * 1.4, (1 - v) * 1.4);
    if (e < 0.06) c = hex('#e8b030');
    else if (e < 0.075) c = hex('#3a0a08');
    if (e < 0.06) c = add3(c, hex('#fff0b0'), 0.25);
    c = tin(c, u, v, x, y);
    // the lamp from above: the front lit at its top, falling off down it and towards its left end; the lacquer's
    // sheen as a vertical band (the lamp mirrored) and a lit top edge
    c = mul3(c, (0.45 + 0.75 * lit * (1 - 0.55 * v)) * (0.7 + 0.3 * smooth(0, 0.45, u)));
    c = add3(c, hex('#fff0d0'), 0.45 * Math.exp(-(((v - 0.05) / 0.04) ** 2)) * lit);
    c = add3(c, hex('#ffe8c8'), 0.32 * smooth(0.6, 0.66, u) * (1 - smooth(0.7, 0.76, u)) * (1 - 0.6 * v));
    // the pool's warm bounce up its lower front
    c = add3(c, hex('#ff9a50'), 0.22 * smooth(0.7, 1, v));
    if (e < 0.012) c = mul3(c, 0.3);
    put(o, c);
    return;
  }
  p = SIDE.inv(x, y);
  if (inside(p)) {
    const [u, v] = p;
    // a blue side with gold stars; in shade (it faces away from the lamp)
    let c: RGB = hex('#1c3a8a');
    const su = u * 3;
    const sv = v * 2.4;
    const cx = (su % 1) - 0.5;
    const cy = (sv % 1) - 0.5;
    const r = Math.hypot(cx, cy * 1.2);
    const th = Math.atan2(cy, cx);
    const star = 0.24 + 0.12 * Math.cos(th * 5 + 1.57);
    if (r < star) c = hex('#e8b030');
    const e = Math.min(u, 1 - u, v * 1.2, (1 - v) * 1.2);
    if (e < 0.06) c = hex('#c89428');
    const isStar = r < star;
    c = tin(c, u, v, x, y);
    c = mul3(c, 0.5 + 0.55 * lit * (1 - 0.45 * v));
    // the stars' gold picks up the lamp on their upper points
    if (isStar && cy < 0) c = add3(c, hex('#fff0c0'), 0.3);
    if (e < 0.012) c = mul3(c, 0.3);
    put(o, c);
    return;
  }
  p = TOP.inv(x, y);
  if (inside(p)) {
    const [u, v] = p;
    // the open top: a gold rim round the mouth, the mouth dark (the inside in shadow but for the lamp down the back)
    const e = Math.min(u, 1 - u, v, 1 - v);
    let c: RGB;
    if (e < 0.09) {
      c = tin(hex('#f0c040'), u, v, x, y);
      c = mul3(c, 0.6 + 0.6 * lit);
      // the rim's front edge catching the lamp: a crisp white line
      if (v > 0.91 - 0.04 && v < 0.94) c = add3(c, hex('#fff8e0'), 0.6);
    } else {
      c = lerp3(hex('#050308'), hex('#2a1418'), smooth(0.55, 0.12, v));
    }
    if (e < 0.01) c = mul3(c, 0.3);
    put(o, c);
  }
}
const BOX_BOX = { x: 206, y: 172, w: 152, h: 104 };

/** The lid's inside (towards us): its painted lining (cream with a red border and a gold star), in shade under the
 *  lamp, its free edge lit. */
function lidPx(x: number, y: number, o: Float32Array): void {
  const p = LID.inv(x, y);
  if (!inside(p)) return;
  const [u, v] = p;
  const e = Math.min(u, 1 - u, v, 1 - v);
  let c: RGB = hex('#e8d8b0');
  if (e < 0.1) c = hex('#b8201a');
  // a gold star in its middle
  const cx = u - 0.5;
  const cy = (v - 0.45) * 0.55;
  const r = Math.hypot(cx, cy);
  const th = Math.atan2(cy, cx);
  if (r < 0.3 + 0.14 * Math.cos(th * 5 + 1.57)) c = hex('#f0b020');
  else if (r < 0.34 + 0.15 * Math.cos(th * 5 + 1.57)) c = hex('#7a3a10');
  c = tin(c, u, v, x, y);
  // lit by the lamp (it faces up and towards us), darker down towards the hinge, its free edge's lip hot
  c = mul3(c, 1.15 - 0.35 * v);
  // the shadow down its hinge side (u 1 is the far side, turned from the lamp)
  c = mul3(c, 1 - 0.35 * smooth(0.55, 1, u));
  c = add3(c, hex('#fff0d0'), 0.8 * Math.exp(-v / 0.03));
  if (e < 0.012) c = mul3(c, 0.3);
  put(o, c);
}
const LID_BOX = { x: 308, y: 112, w: 84, h: 98 };

/** The box's ink outline and its crank in clean profile on the side (a bent wire, a red knob). */
function boxInk(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(...TFL);
  ctx.lineTo(...TBL);
  ctx.lineTo(...TBR);
  ctx.lineTo(...BBR);
  ctx.lineTo(...BFR);
  ctx.lineTo(...BFL);
  ctx.closePath();
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(...TFL);
  ctx.lineTo(...TFR);
  ctx.lineTo(...BFR);
  ctx.moveTo(...TFR);
  ctx.lineTo(...TBR);
  ctx.stroke();
  // the lid's outline and its hinge
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(...TFR);
  ctx.lineTo(...LID_FREE_N);
  ctx.lineTo(...LID_FREE_F);
  ctx.lineTo(...TBR);
  ctx.stroke();
  // the hinge's two brass knuckles
  for (const k of [0.25, 0.75]) {
    const h: Pt = [TFR[0] + (TBR[0] - TFR[0]) * k, TFR[1] + (TBR[1] - TFR[1]) * k];
    ctx.fillStyle = '#d8a838';
    ctx.beginPath();
    ctx.ellipse(h[0], h[1], 4, 2.6, -0.45, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // the crank: its boss on the side, the bent arm, the knob
  const boss = SIDE.map(0.5, 0.5);
  ctx.fillStyle = '#c89428';
  ctx.beginPath();
  ctx.ellipse(boss[0], boss[1], 4, 6, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(boss[0] + 2, boss[1]);
  ctx.lineTo(boss[0] + 16, boss[1] - 3);
  ctx.lineTo(boss[0] + 18, boss[1] + 18);
  ctx.stroke();
  ctx.strokeStyle = '#c8ccd8';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(boss[0] + 3, boss[1] - 1);
  ctx.lineTo(boss[0] + 15, boss[1] - 4);
  ctx.stroke();
  ctx.fillStyle = '#c82018';
  ctx.beginPath();
  ctx.ellipse(boss[0] + 19, boss[1] + 24, 4.5, 7, 0.1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffd0c0', 0.9);
  ctx.beginPath();
  ctx.ellipse(boss[0] + 17.6, boss[1] + 21, 1.4, 2.6, 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the spring ———

/** The spring's axis: from the box's mouth up and over to its cap (bent by the pop), the coil's radius along it, and
 *  how many turns. */
const AX0: Pt = [282, 192];
const AX1: Pt = [236, 148];
const AX2: Pt = [298, 100];
const TURNS = 4.6;
const SPRING_R = (t: number): number => 36 - 8 * t;
/** The view's squash of a turn (a little from above). */
const SQ = 0.27;
/** A point of the axis and its direction at t (0 the mouth, 1 the cap). */
function axis(t: number): { p: Pt; d: Pt } {
  const a = 1 - t;
  const p: Pt = [a * a * AX0[0] + 2 * a * t * AX1[0] + t * t * AX2[0], a * a * AX0[1] + 2 * a * t * AX1[1] + t * t * AX2[1]];
  const d: Pt = [2 * a * (AX1[0] - AX0[0]) + 2 * t * (AX2[0] - AX1[0]), 2 * a * (AX1[1] - AX0[1]) + 2 * t * (AX2[1] - AX1[1])];
  const l = Math.hypot(d[0], d[1]);
  return { p, d: [d[0] / l, d[1] / l] };
}
/** The coil's wire at t: its point on the card and whether it's on the near side. */
function wire(t: number): { q: Pt; near: number } {
  const { p, d } = axis(t);
  const n: Pt = [-d[1], d[0]]; // across the axis (in the picture)
  const ph = t * TURNS * TAU;
  const r = SPRING_R(t);
  // across: r cos; towards us (drawn down the axis' normal into the view): r sin squashed
  const q: Pt = [p[0] + n[0] * r * Math.cos(ph) - d[0] * r * SQ * Math.sin(ph), p[1] + n[1] * r * Math.cos(ph) - d[1] * r * SQ * Math.sin(ph)];
  return { q, near: Math.sin(ph) };
}

/** The coils: the far halves of the turns (darker) or the near halves (bright steel: lit where a turn faces us,
 *  falling to a cool shade where it turns away at the sides, a hot highlight along its top from the lamp), each over a
 *  fat ink line. */
function coils(ctx: Ctx, near: boolean): void {
  const N = 640;
  const WIRE = 10;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the runs of wire on this side, each point with how squarely it faces us (0 at the sides … 1 facing)
  const runs: { q: Pt; face: number }[][] = [];
  let cur: { q: Pt; face: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const w = wire(t);
    if (w.near > 0 === near) cur.push({ q: w.q, face: Math.abs(w.near) });
    else if (cur.length) {
      runs.push(cur);
      cur = [];
    }
  }
  if (cur.length) runs.push(cur);
  const steel = (k: number): string => {
    const c = lerp3(hex(near ? '#262c44' : '#161a28'), hex(near ? '#f4f6fc' : '#5a6480'), k);
    return `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
  };
  for (const pts of runs) {
    if (pts.length < 2) continue;
    ctx.strokeStyle = INK;
    ctx.lineWidth = WIRE + 5;
    ctx.beginPath();
    ctx.moveTo(...pts[0].q);
    for (const p of pts.slice(1)) ctx.lineTo(...p.q);
    ctx.stroke();
    // in passes (each segment is short and round-capped, so a pass laid segment by segment would bury the one before)
    const seg = (i: number, dy: number): void => {
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].q[0], pts[i - 1].q[1] + dy);
      ctx.lineTo(pts[i].q[0], pts[i].q[1] + dy);
      ctx.stroke();
    };
    const kOf = (i: number): number => Math.sqrt(pts[i].face) * (0.55 + 0.45 * lampAt(pts[i].q[0], pts[i].q[1]));
    // its dark core, its cool bounce along the underside, its lit body, then (near) the lamp's warm rim and white streak
    ctx.lineWidth = WIRE;
    for (let i = 1; i < pts.length; i++) {
      ctx.strokeStyle = steel(kOf(i) * 0.3);
      seg(i, 0);
    }
    ctx.lineWidth = 2;
    for (let i = 1; i < pts.length; i++) {
      ctx.strokeStyle = rgba('#4a62a8', (near ? 0.9 : 0.4) * Math.sqrt(pts[i].face));
      seg(i, 3);
    }
    ctx.lineWidth = WIRE * 0.46;
    for (let i = 1; i < pts.length; i++) {
      ctx.strokeStyle = steel(Math.min(1, kOf(i) * 1.15));
      seg(i, -1.8);
    }
    // the room's dark horizon mirrored along the middle of the tube (chrome, not paint)
    ctx.lineWidth = 1.3;
    for (let i = 1; i < pts.length; i++) {
      ctx.strokeStyle = rgba('#0a0c18', 0.7 * Math.sqrt(pts[i].face));
      seg(i, 0.6);
    }
    if (near) {
      ctx.lineWidth = 1.4;
      for (let i = 1; i < pts.length; i++) {
        ctx.strokeStyle = rgba('#ffd89a', Math.sqrt(pts[i].face));
        ctx.lineWidth = 2;
        seg(i, -4.2);
      }
      ctx.lineWidth = 2.6;
      for (let i = 1; i < pts.length; i++) {
        const f = pts[i].face;
        if (f <= 0.2) continue;
        ctx.strokeStyle = rgba('#ffffff', smooth(0.2, 0.6, f) * (0.6 + 0.4 * lampAt(pts[i].q[0], pts[i].q[1])));
        seg(i, -2.6);
      }
      // the specular dashes: where a turn faces us squarely, a hard white dash and the lamp's warm glint
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = '#ffffff';
      for (let i = 1; i < pts.length; i++) if (pts[i].face > 0.85) seg(i, -2.8);
    }
  }
  ctx.restore();
}

/** The spring's cap: a small steel cup the pizza sits on. */
function cap(ctx: Ctx): void {
  const { p } = axis(1);
  ctx.save();
  ctx.fillStyle = '#8a92a8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p[0], p[1] - 2, 20, 7, 0.25, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.8);
  ctx.beginPath();
  ctx.ellipse(p[0] - 6, p[1] - 5, 7, 1.6, 0.25, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the pizza ———

/** The pizza on the spring: where it sits, its width, its tilt (thrown up and rocking), its squash. */
const PZ: Pt = [304, 82];
const PZ_W = 128;
const PZ_ROT = 0.2;
const PZ_SQ = 0.42;

function pizza(ctx: Ctx): void {
  pizzaSolid(ctx, 'pepperoni', PZ[0], PZ[1], PZ_W, PZ_SQ, { rot: PZ_ROT, thick: 0.1 });
  ctx.save();
  ctx.translate(PZ[0], PZ[1]);
  ctx.rotate(PZ_ROT);
  const rx = PZ_W * 0.47;
  const ry = PZ_W * PZ_SQ * 0.47;
  const t = PZ_W * 0.1;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI, TAU);
  ctx.lineTo(rx, t);
  ctx.ellipse(0, t, rx, ry, 0, 0, Math.PI);
  ctx.closePath();
  ctx.stroke();
  // the crust's side band in shade, the lamp being above: darkest along the bottom edge (the top's ellipse cut out)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI, TAU);
  ctx.lineTo(rx, t);
  ctx.ellipse(0, t, rx, ry, 0, 0, Math.PI);
  ctx.closePath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.clip('evenodd');
  const under = ctx.createLinearGradient(0, 0, 0, t + ry);
  under.addColorStop(0, rgba('#2a0e06', 0.1));
  under.addColorStop(1, rgba('#2a0e06', 0.6));
  ctx.fillStyle = under;
  ctx.fillRect(-rx - 2, -2, rx * 2 + 4, t + ry + 4);
  ctx.restore();
  // the lamp's light across its top: a warm sheen on the near half of the cheese
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 2, ry - 1, 0, 0, TAU);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, -rx * 0.15, -ry * 0.3, rx * 0.8, '#ffe8b0', 0.08, 0.45);
  ctx.restore();
  ctx.restore();
}

/** The pop: crisp action lines fanned round the pizza and the spring's top, and two short arcs where the lid swung. */
function pop(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  // the burst's lines round the pizza
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.95 + (i / 8) * Math.PI * 0.9 + 0.08 * hash(i, 2);
    const r0 = 92 + 8 * hash(i, 3);
    const r1 = r0 + 14 + 10 * hash(i, 4);
    const sx = 1;
    const sy = 0.62;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(PZ[0] + Math.cos(a) * r0 * sx, PZ[1] + 4 + Math.sin(a) * r0 * sy);
    ctx.lineTo(PZ[0] + Math.cos(a) * r1 * sx, PZ[1] + 4 + Math.sin(a) * r1 * sy);
    ctx.stroke();
    ctx.strokeStyle = '#fff2c8';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  // the spring's wobble: two short arcs either side of its middle
  const { p } = axis(0.5);
  for (const s of [-1, 1]) {
    ctx.strokeStyle = rgba('#e8ecff', 0.85);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 46, s < 0 ? Math.PI * 0.85 : -Math.PI * 0.15, s < 0 ? Math.PI * 1.15 : Math.PI * 0.15);
    ctx.stroke();
  }
  // the lid's swing: an arc past its free edge
  ctx.strokeStyle = rgba('#e8ecff', 0.7);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(LID_FREE_F[0] + 12, LID_FREE_F[1] + 4);
  ctx.quadraticCurveTo(LID_FREE_F[0] + 30, LID_FREE_F[1] + 30, LID_FREE_F[0] + 26, LID_FREE_F[1] + 60);
  ctx.stroke();
  ctx.restore();
}

// ——— the shop ———

/** The shop behind: a plum dark with the shelves' plank edges (lit by the lamp near it) and the toys on them in
 *  silhouette, edges caught. */
function roomPx(x: number, y: number, o: Float32Array): void {
  const lit = lampAt(x, y);
  let c = lerp3(hex('#0e0814'), hex('#2a1a2a'), lit);
  c = mul3(c, 0.85 + 0.2 * fbm(x * 0.02, y * 0.02, 3));
  // the back of the shelving: dark wood, a vertical grain
  c = lerp3(c, mul3(hex('#2a160e'), 0.4 + 0.8 * lit), 0.55 * (0.7 + 0.3 * vnoise(x * 0.4, y * 0.01)));
  // the shelf planks' edges at two heights: a lit lip, a dark underside
  for (const sy of [104]) {
    if (y > sy && y < sy + 8) c = mul3(hex('#5a3420'), 0.5 + 0.9 * lit);
    if (y > sy && y < sy + 1.4) c = add3(c, hex('#ffd8a0'), 0.6 * lit);
    if (y >= sy + 8 && y < sy + 22) c = mul3(c, 0.45 + 0.5 * smooth(sy + 8, sy + 22, y));
  }
  // the shelf the box stands on: a wide plank seen from a little above, its grain running across, its front edge lit
  if (y > 236) {
    const t = (y - 236) / 44;
    c = mul3(hex('#4a2a18'), (0.45 + 0.9 * lit) * (0.85 + 0.25 * fbm(x * 0.012, y * 0.3, 3)));
    c = mul3(c, 1 - 0.3 * t);
    if (y > 280 && y < 282) c = add3(c, hex('#ffd8a0'), 0.5 * lit);
    if (y >= 282) c = mul3(hex('#1a0e08'), 0.5 + 0.5 * lit);
  }
  put(o, c);
}

/** The toys on the shelves, out of the lamp's middle: alphabet blocks, a drum, a spinning top, a tin, a toy soldier, a
 *  beach ball; each painted flat in its colours, then lit by the lamp (its shade in the fill, a rim on the edges facing
 *  the light), outlined. */
function toys(ctx: Ctx): void {
  // their colours dulled towards the shop's dark: they sit out of the lamp's middle
  const dim = (c: string): string => mixHex(c, '#160c1a', 0.7);
  const ink = (w = 1.6): void => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  const block = (x: number, y: number, s: number, col: string, ch: string): void => {
    // a wooden cube: its front face, its lit top, a letter
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.rect(x, y, s, s);
    ctx.fill();
    ink();
    ctx.fillStyle = mixHex(col, '#ffe8c0', 0.35);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s * 0.2, y - s * 0.22);
    ctx.lineTo(x + s * 1.2, y - s * 0.22);
    ctx.lineTo(x + s, y);
    ctx.closePath();
    ctx.fill();
    ink(1.2);
    ctx.fillStyle = dim('#f0e0c0');
    ctx.font = `700 ${Math.round(s * 0.7)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x + s / 2, y + s * 0.55);
  };
  const lit = (box: { x: number; y: number; w: number; h: number }, paint: () => void): void => L.lit(ctx, box, () => paint(), { a: 0.35, rim: 1, rimW: 2.6, shadeK: 0.38 });
  // upper shelf (stands on y 104): three alphabet blocks
  lit({ x: 38, y: 34, w: 74, h: 72 }, () => {
    block(44, 72, 30, dim('#8a2a24'), 'A');
    block(76, 78, 26, dim('#2a4a8a'), 'B');
    block(56, 44, 26, dim('#2a6a3a'), 'C');
  });
  // a drum: its shell with a zigzag cord, its skin on top, red rims
  lit({ x: 114, y: 44, w: 54, h: 62 }, () => {
    ctx.fillStyle = dim('#c8a040');
    ctx.beginPath();
    ctx.rect(118, 60, 44, 40);
    ctx.ellipse(140, 100, 22, 6, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = dim('#f4ead0');
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) ctx.lineTo(118 + i * 7.3, i % 2 ? 94 : 66);
    ctx.stroke();
    ctx.fillStyle = dim('#b8201a');
    ctx.fillRect(118, 60, 44, 5);
    ctx.fillRect(118, 95, 44, 5);
    ctx.fillStyle = dim('#efe2c4');
    ctx.beginPath();
    ctx.ellipse(140, 60, 22, 6, 0, 0, TAU);
    ctx.fill();
    ink();
    ctx.beginPath();
    ctx.rect(118, 60, 44, 40);
    ink();
  });
  // a spinning top: striped, on its point
  lit({ x: 408, y: 56, w: 46, h: 50 }, () => {
    ctx.beginPath();
    ctx.moveTo(430, 104);
    ctx.lineTo(410, 78);
    ctx.quadraticCurveTo(430, 66, 450, 78);
    ctx.closePath();
    ctx.fillStyle = dim('#2a8a8a');
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = dim('#e8c040');
    for (const y of [80, 90]) ctx.fillRect(400, y, 60, 4);
    ctx.restore();
    ink();
    ctx.fillStyle = dim('#5a3018');
    ctx.fillRect(427, 62, 6, 12);
  });
  // a tin of marbles: a striped label
  lit({ x: 482, y: 46, w: 40, h: 60 }, () => {
    ctx.fillStyle = dim('#7a2a1a');
    ctx.beginPath();
    ctx.rect(486, 56, 30, 48);
    ctx.fill();
    ctx.fillStyle = dim('#e8c040');
    ctx.fillRect(486, 70, 30, 6);
    ctx.fillRect(486, 86, 30, 3);
    ctx.beginPath();
    ctx.rect(486, 56, 30, 48);
    ink();
    ctx.fillStyle = dim('#a8a8b0');
    ctx.beginPath();
    ctx.ellipse(501, 56, 15, 5, 0, 0, TAU);
    ctx.fill();
    ink();
  });
  // lower shelf (stands on y 240): a toy soldier at the left (bearskin, red coat, white belts, blue trousers)
  lit({ x: 100, y: 146, w: 40, h: 96 }, () => {
    ctx.fillStyle = dim('#1a1a2a');
    ctx.beginPath();
    ctx.ellipse(119, 160, 10, 13, 0, 0, TAU);
    ctx.fill();
    ink();
    ctx.fillStyle = dim('#e8b890');
    ctx.beginPath();
    ctx.rect(113, 170, 12, 10);
    ctx.fill();
    ink(1.2);
    ctx.fillStyle = dim('#b8201a');
    ctx.beginPath();
    ctx.rect(109, 180, 20, 30);
    ctx.fill();
    ink();
    ctx.strokeStyle = dim('#f0ead8');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(110, 181);
    ctx.lineTo(128, 208);
    ctx.moveTo(128, 181);
    ctx.lineTo(110, 208);
    ctx.stroke();
    ctx.fillStyle = dim('#1e2a6a');
    ctx.beginPath();
    ctx.rect(111, 210, 7, 30);
    ctx.rect(120, 210, 7, 30);
    ctx.fill();
    ink(1.2);
  });
  // a beach ball at the right: red, white and blue panels
  lit({ x: 428, y: 190, w: 56, h: 54 }, () => {
    const cx = 456;
    const cy = 216;
    const r = 24;
    const cols = ['#c82a22', '#f0ead8', '#2a4ab0', '#f0ead8'].map(dim);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, -Math.PI / 2 + (i * TAU) / 4, -Math.PI / 2 + ((i + 1) * TAU) / 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ink();
    ctx.fillStyle = rgba('#ffffff', 0.25);
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy - 10, 6, 3, -0.5, 0, TAU);
    ctx.fill();
  });
  ctx.save();
  // the shelving's uprights at the sides: dark boards, unlit, so no line shows at the edge of a wide crop
  ctx.fillStyle = '#140a0c';
  ctx.fillRect(0, 0, 18, 240);
  ctx.fillRect(540, 0, 20, 240);
  ctx.restore();
}

/** In front of the box on its shelf, in the lamp's pool: a wooden block lying at its left, two marbles at its right. */
function front(ctx: Ctx): void {
  L.contact(ctx, 190, 272, 16, 4, 0.8);
  L.contact(ctx, 370, 274, 8, 3, 0.8);
  L.contact(ctx, 386, 270, 6, 2.4, 0.8);
  L.lit(ctx, { x: 170, y: 248, w: 44, h: 28 }, () => {
    ctx.fillStyle = '#d8a040';
    ctx.beginPath();
    ctx.moveTo(174, 258);
    ctx.lineTo(200, 262);
    ctx.lineTo(206, 252);
    ctx.lineTo(182, 249);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#a86a20';
    ctx.beginPath();
    ctx.moveTo(174, 258);
    ctx.lineTo(200, 262);
    ctx.lineTo(200, 274);
    ctx.lineTo(174, 270);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5a2010';
    ctx.font = '700 11px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z', 187, 266);
  }, { a: 1, rim: 1, rimW: 2 });
  for (const [x, y, r, col] of [
    [370, 268, 7, '#2a8ae0'],
    [386, 266, 5.5, '#e04a2a'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.28, 0, TAU);
    ctx.fill();
  }
}

// ——— the layers ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, roomPx);
  toys(ctx);
  L.surround(ctx, 0.65);
  // the lamp's beam: a crisp-edged cone of warm light from its mouth down to the shelf, and its pool there
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffd890', 0.07);
  ctx.beginPath();
  ctx.moveTo(LAMP[0] - 22, LAMP[1] + 16);
  ctx.lineTo(LAMP[0] + 22, LAMP[1] + 16);
  ctx.lineTo(LAMP[0] + 150, 262);
  ctx.lineTo(LAMP[0] - 150, 262);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffd890', 0.05);
  ctx.beginPath();
  ctx.moveTo(LAMP[0] - 14, LAMP[1] + 16);
  ctx.lineTo(LAMP[0] + 14, LAMP[1] + 16);
  ctx.lineTo(LAMP[0] + 90, 262);
  ctx.lineTo(LAMP[0] - 90, 262);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  L.pool(ctx, 290, 262, 160, 20, 0.95);
}

/** The display lamp at the top: a brass shade on its arm, its mouth glowing. */
function lamp(ctx: Ctx): void {
  const [x, y] = LAMP;
  ctx.save();
  ctx.lineJoin = 'round';
  // its arm up out of the frame
  ctx.fillStyle = '#2a1a12';
  ctx.fillRect(x - 2.5, -4, 5, y - 2);
  // the shade: a flared brass cone, lit on its left, its rolled rim
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 4);
  ctx.lineTo(x + 9, y - 4);
  ctx.lineTo(x + 24, y + 15);
  ctx.lineTo(x - 24, y + 15);
  ctx.closePath();
  const g = ctx.createLinearGradient(x - 24, 0, x + 24, 0);
  g.addColorStop(0, '#f0c060');
  g.addColorStop(0.35, '#a8701c');
  g.addColorStop(1, '#3a2008');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  // the mouth: its hot bulb seen from a little below
  ctx.fillStyle = '#fff6dc';
  ctx.beginPath();
  ctx.ellipse(x, y + 15, 23, 4, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y + 17, 40, '#ffd890', 0.45, 0.5);
  ctx.restore();
}

function box(ctx: Ctx): void {
  L.contact(ctx, 282, 264, 84, 10, 0.9);
  // the hard dark line where the box's foot meets the shelf
  ctx.save();
  ctx.strokeStyle = rgba('#000000', 0.9);
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(BFL[0] - 2, BFL[1] + 2);
  ctx.lineTo(BFR[0], BFR[1] + 2);
  ctx.lineTo(BBR[0] + 2, BBR[1] + 2);
  ctx.stroke();
  ctx.restore();
  pixels(ctx, LID_BOX, lidPx, 2);
  pixels(ctx, BOX_BOX, boxPx, 2);
  boxInk(ctx);
}

export const SPRING_CARD: CardSceneSpec = {
  id: 'spring',
  frame: 'window',
  motion: 'still',
  focus: { x: 288, y: 150, r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'box', draw: (ctx) => box(ctx) },
    { id: 'front', draw: (ctx) => front(ctx) },
    { id: 'back', draw: (ctx) => coils(ctx, false) },
    { id: 'front', draw: (ctx) => coils(ctx, true) },
    {
      id: 'pizza',
      draw(ctx) {
        cap(ctx);
        pizza(ctx);
      },
    },
    { id: 'pop', draw: (ctx) => pop(ctx) },
    { id: 'lamp', draw: (ctx) => lamp(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.35, cool: 0.45, sat: 0.14 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

registerCardScene(SPRING_CARD);
