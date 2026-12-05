// The two Titans chained in the Titans' Prison (scene-titanking.ts): their forms for the location kit's carve()
// (src/art/scene/sculpt.ts), each in his own frame (metres of a man's proportions: u across, + towards his raised arm;
// v up from the lava he's sunk in to the waist; w towards us). Both face us, front-on.
//
// One anatomy for both (trunk, arm, hand, head), heroic: a small head on a thick neck, the trapezius sloping from it
// to the shoulders, the clavicles and the pit of the neck, the pectorals over a deep ribcage, the serratus's fingers
// along its sides, the lats flaring under the arms, the belly's muscles in their rows down to the obliques over the
// hips; deltoids capping the shoulders, a biceps swelling on the upper arm, the point of the elbow, the forearm
// swelling below it and tapering to the wrist; hands with knuckles and a thumb. The poses and builds tell them apart:
//
// - the broken one: gaunt (his ribs showing, his belly sunk under them), hanging from the chain that hauls his arm up
//   high and out (the shoulder dragged up to his ear, the hand closed loosely round the chain), the other arm hanging
//   into the lava; his head bowed on his chest, his eyes down, lank hair falling past his face and a long beard down
//   his chest;
// - the defiant one: massive, braced, his arm bent and flexed against the chain over his head, his fist clenched on
//   it, the other arm flared out pulling on the chain that holds it down, its fist clenched; his head flung back, his
//   face to the dark, roaring, his hair and short beard in curls, the cords of his neck standing out.
//
// Each wrist is in an iron cuff, riveted (carved too: 'metal'); the chains are drawn over him.

import type { Form, V2, V3 } from '../../art/scene/sculpt';

const limb = (a: V3, b: V3, r: number, r1: number, o: Partial<Form> = {}): Form => ({ a: [a[0], a[1]], b: [b[0], b[1]], w: a[2], w1: b[2], r, r1, blend: 0.035, ...o });
const mass = (c: V3, r: number, ry: number, o: Partial<Form> = {}): Form => ({ a: [c[0], c[1]], w: c[2], r, ry, blend: 0.035, ...o });
const hollow = (c: V2 | V3, r: number, ry: number, depth: number, rot = 0): Form => ({ a: [c[0], c[1]], r, ry, rot, cut: depth });
const hollowLine = (a: V2 | V3, b: V2 | V3, r: number, depth: number): Form => ({ a: [a[0], a[1]], b: [b[0], b[1]], r, cut: depth });
const add = (p: V3, d: V3): V3 => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
const along = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dirOf = (a: V3, b: V3): V2 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

export interface TitanPose {
  /** His build: 1 heroic; less gaunt, more massive. */
  g: number;
  /** How starved he is (0…1): his ribs showing, his belly sunk. */
  ribs: number;
  /** Joints, his hanging (chained down) side first, then his raised one. */
  sh: [V3, V3];
  el: [V3, V3];
  wr: [V3, V3];
  /** Where each hand reaches (its knuckles' end), and how tight it's clenched (0 loose … 1 a fist). */
  hand: [V3, V3];
  clench: [number, number];
  /** How far each biceps swells (flexed). */
  flex: [number, number];
  /** The head's centre; bowed (+, his face down) or flung back (−) (rad); tipped (+ to his hanging side). */
  head: V3;
  pitch: number;
  roll: number;
  /** How far his mouth is open (0…1). */
  mouth: number;
  hair: 'lank' | 'curls';
  /** The beard's length below the chin (m). */
  beard: number;
}

/** What the painter needs besides the forms: his eyes and mouth (u, v), the ends of his chains (u, v). */
export interface TitanFigure {
  forms: Form[];
  eyes: V2[];
  mouth: V2;
  /** Where the chain leaves his raised fist (its top) and runs up out of the frame. */
  chainUp: [V2, V2];
  /** Where the chain leaves his lower cuff and goes into the lava. */
  chainDown: [V2, V2];
  /** Where his hanging arm goes into the lava (u). */
  armIn: number;
}

/** The trunk: below the lava, the waist and obliques, the belly's muscles, the ribcage, lats and serratus, the chest,
 * clavicles, trapezius and neck (not the arms or head). */
function trunk(p: TitanPose): Form[] {
  const g = p.g;
  const [shL, shR] = p.sh;
  const lift = shR[1] - shL[1];
  const F: Form[] = [];
  // the hips and the waist (the lava cuts him off below)
  F.push(limb([0, 0.0, -0.01], [0, 0.05, 0.0], 0.14 * g, 0.13 * g, { rz: 0.11, blend: 0.04 }));
  // the obliques swelling over the hips
  for (const s of [-1, 1]) F.push(mass([s * 0.118 * g, 0.03, 0.01], 0.045 * g, 0.09, { rz: 0.075, rot: s * 0.22, prof: 0.8, blend: 0.05 }));
  // the belly up into the ribcage (sunk under it, starved), the ribcage (an egg, broad at the top), the chest's breadth
  F.push(limb([0, 0.0, 0.02 - p.ribs * 0.02], [0, 0.22, 0.02], 0.118 * g, 0.14 * g, { rz: 0.105 - p.ribs * 0.02, blend: 0.07 }));
  F.push(mass([lift * 0.2, 0.36, 0.0], 0.168 * g, 0.18, { rz: 0.14, blend: 0.08 }));
  F.push(mass([lift * 0.3, 0.42 + lift * 0.25, -0.02], 0.21 * g, 0.11, { rz: 0.125, rot: lift * 0.5, blend: 0.08 }));
  // the lats flaring out under the arms (the V of him), the raised side's drawn up with its arm
  for (const s of [0, 1]) {
    const sd = s ? 1 : -1;
    F.push(mass([sd * 0.178 * g, 0.37 + (s ? lift * 0.6 : 0), -0.02], 0.06 * g, 0.13, { rz: 0.09, rot: -sd * 0.3, blend: 0.05 }));
  }
  // the pectorals: heavy slabs, the raised side's stretched up towards its arm; the line down the breastbone and
  // their lower edges
  for (const s of [0, 1]) {
    const sd = s ? 1 : -1;
    const up = s ? lift * 0.45 : 0;
    F.push(mass([sd * 0.1 * g, 0.415 + up, 0.072], 0.105 * g, 0.072 + up * 0.15, { rz: 0.068 * g, rot: sd * (0.3 + (s ? lift * 0.9 : 0)), prof: 1, blend: 0.025 }));
  }
  // the serratus's fingers along the ribs, under the pectorals
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) F.push(mass([s * (0.128 - i * 0.004) * g, 0.335 - i * 0.04 + (s > 0 ? lift * 0.3 : 0), 0.07], 0.022, 0.012, { rz: 0.02, rot: s * 0.45, blend: 0.02 }));
  // the belly's muscles in their rows (just their swell), the line down the middle, the navel
  const rows: [number, number][] = [
    [0.27, 0.036],
    [0.19, 0.035],
    [0.11, 0.034],
    [0.035, 0.034],
  ];
  for (const [v, ry] of rows) for (const s of [-1, 1]) F.push(mass([s * 0.046 * g, v, 0.1 - p.ribs * 0.012], 0.041 * g, ry, { rz: 0.035 - p.ribs * 0.008, prof: 1.1, blend: 0.02 }));
  F.push(hollowLine([0, 0.3], [0, 0.1], 0.009, 0.004));
  F.push(hollow([0, 0.07], 0.012, 0.014, 0.016));
  if (p.ribs > 0) {
    // starved: the arch of the ribs standing out over his sunk belly, the ribs along his sides
    F.push(hollowLine([-0.15 * g, 0.19], [-0.04, 0.29], 0.02, 0.012 * p.ribs), hollowLine([0.04, 0.29], [0.15 * g, 0.19], 0.02, 0.012 * p.ribs));
    F.push(hollow([0, 0.13], 0.11 * g, 0.09, 0.03 * p.ribs));
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        // (each an arc round the cage: running out level from under the chest, then curving down its side)
        const v0 = 0.34 - i * 0.04 + (s > 0 ? lift * 0.3 : 0);
        const mid: V2 = [s * 0.15 * g, v0 - 0.01 - i * 0.003];
        F.push(hollowLine([s * 0.085 * g, v0 + 0.004], mid, 0.012, 0.007 * p.ribs), hollowLine(mid, [s * 0.19 * g, v0 - 0.05 - i * 0.008], 0.012, 0.007 * p.ribs));
      }
  }
  // the clavicles out to the shoulders
  for (const s of [0, 1]) {
    const sd = s ? 1 : -1;
    F.push(limb([sd * 0.026, 0.515, 0.06], [p.sh[s][0] - sd * 0.05, p.sh[s][1] + 0.005, 0.05], 0.011, 0.01, { rz: 0.008, blend: 0.035 }));
  }
  // the trapezius sloping from the neck to each shoulder (bunched up where it's hauled), the neck
  const neckTop = add(p.head, [0, -0.08, -0.03]);
  for (const s of [0, 1]) {
    const sd = s ? 1 : -1;
    F.push(limb([sd * 0.03, 0.57 + (s ? lift * 0.4 : 0), -0.05], add(p.sh[s], [-sd * 0.06, 0.005, -0.03]), 0.062 * g, 0.052 * g, { rz: 0.06, blend: 0.07 }));
  }
  F.push(limb([0, 0.48, 0.0], neckTop, 0.078 * g, 0.066 * g, { rz: 0.07, blend: 0.045 }));
  // the cords of the neck from behind the ears to its pit
  for (const s of [-1, 1]) F.push(limb(add(p.head, [s * 0.06, -0.06, -0.01]), [s * 0.022, 0.53, 0.075], 0.017 * g, 0.015 * g, { rz: 0.018, blend: 0.02 }));
  // the pit of the neck between them (cut last, so the neck doesn't fill it)
  F.push(hollow([0, 0.522], 0.026, 0.017, 0.02));
  return F;
}

/** An arm (its shoulder's deltoid, the upper arm and biceps, the elbow, the forearm), its cuff and its hand. */
function arm(p: TitanPose, s: 0 | 1): Form[] {
  const g = p.g;
  const sh = p.sh[s];
  const el = p.el[s];
  const wr = p.wr[s];
  const [ux, uy] = dirOf(sh, el);
  const F: Form[] = [];
  F.push(mass(add(along(sh, el, 0.14), [0, 0, 0.02]), 0.092 * g, 0.078 * g, { rz: 0.08, rot: Math.atan2(uy, ux), prof: 0.6, blend: 0.07 }));
  F.push(limb(sh, el, 0.066 * g, 0.048 * g, { blend: 0.045 }));
  // (the biceps on its front, rounder flexed; where the deltoid ends on the arm)
  F.push(limb(along(sh, el, 0.3), along(sh, el, 0.82), 0.045 * g + p.flex[s] * 0.012, 0.035 * g, { w: sh[2] + 0.03, w1: el[2] + 0.03, rz: 0.05 + p.flex[s] * 0.015, bulge: [0.45, p.flex[s] * 0.016], blend: 0.03 }));
  F.push(hollowLine(along(sh, el, 0.36), along(sh, el, 0.44), 0.03 * g, 0.006));
  F.push(mass(el, 0.046 * g, 0.046 * g, { rz: 0.05 * g, prof: 0.9, blend: 0.028 }));
  F.push(limb(el, wr, 0.052 * g, 0.034 * g, { bulge: [0.2, 0.016 * g], blend: 0.035 }));
  F.push(mass(add(along(el, wr, 0.25), [0, 0, 0.02]), 0.04 * g, 0.075 * g, { rz: 0.045, rot: Math.atan2(wr[1] - el[1], wr[0] - el[0]) - Math.PI / 2, prof: 0.8, blend: 0.03 }));
  // the cuff round the wrist: a short drum of iron standing proud of it, its rims, its rivets
  const [dx, dy] = dirOf(el, wr);
  const c0 = add(wr, [-dx * 0.04, -dy * 0.04, 0]);
  const c1 = add(wr, [dx * 0.03, dy * 0.03, 0]);
  const cr = 0.05 * g;
  F.push(limb(c0, c1, cr, cr, { rz: cr * 1.05, open: true, mat: 'metal', blend: 0.004 }));
  for (const e of [c0, c1]) F.push(limb(add(e, [-dy * cr * 0.9, dx * cr * 0.9, 0]), add(e, [dy * cr * 0.9, -dx * cr * 0.9, 0]), 0.004, 0.004, { w: e[2] + cr * 0.95, w1: e[2] + cr * 0.95, rz: 0.004, mat: 'metal', blend: 0.004 }));
  const mid = along(c0, c1, 0.5);
  for (const t of [-0.55, 0, 0.55]) F.push(mass(add(mid, [-dy * t * cr, dx * t * cr, cr * 0.98]), 0.0075, 0.0075, { rz: 0.006, mat: 'metal', blend: 0.002 }));
  F.push(...hand(add(wr, [dx * 0.03, dy * 0.03, 0.005]), p.hand[s], p.clench[s], g));
  return F;
}

/** A hand from the wrist to `to`: clenched (a fist, its knuckles to us, the fingers' rows across it and the thumb over
 * them) or loose (the fingers parted, half curled). */
function hand(wr: V3, to: V3, clench: number, g: number): Form[] {
  const [dx, dy] = dirOf(wr, to);
  const nx = -dy;
  const ny = dx;
  const len = Math.hypot(to[0] - wr[0], to[1] - wr[1]);
  const F: Form[] = [];
  const c = along(wr, to, 0.5);
  // the back of the hand and the palm's mass
  F.push(mass(c, 0.052 * g, len * 0.6, { rz: 0.048, rot: Math.atan2(dy, dx) - Math.PI / 2, prof: 0.7, blend: 0.025 }));
  // the knuckles: four, across its end
  const kn = along(wr, to, 0.78 - clench * 0.08);
  for (let i = 0; i < 4; i++) {
    const t = (i - 1.5) * 0.022 * g;
    F.push(mass(add(kn, [nx * t, ny * t, 0.03 + clench * 0.008]), 0.013 * g, 0.012 * g, { rz: 0.01, blend: 0.012 }));
    if (clench > 0.5) {
      // (the fingers folded under: their middle joints in a row below the knuckles)
      F.push(mass(add(kn, [nx * t - dx * 0.032, ny * t - dy * 0.032, 0.04]), 0.011 * g, 0.01 * g, { rz: 0.009, blend: 0.01 }));
    } else {
      // (loose: the fingers running on, half curled)
      const tip = add(kn, [nx * t * 1.15 + dx * 0.05, ny * t * 1.15 + dy * 0.05, 0.02]);
      F.push(limb(add(kn, [nx * t, ny * t, 0.025]), tip, 0.012 * g, 0.009 * g, { rz: 0.01, blend: 0.008 }));
    }
  }
  if (clench <= 0.5) for (let i = 0; i < 3; i++) F.push(hollowLine(add(kn, [nx * (i - 1) * 0.026 * g, ny * (i - 1) * 0.026 * g, 0]), add(kn, [nx * (i - 1) * 0.03 * g + dx * 0.05, ny * (i - 1) * 0.03 * g + dy * 0.05, 0]), 0.004, 0.012));
  // the thumb across the front of the fist (or alongside the loose hand)
  const th0 = add(wr, [-nx * 0.045 * g + dx * 0.02, -ny * 0.045 * g + dy * 0.02, 0.025]);
  const th1 = clench > 0.5 ? add(kn, [-dx * 0.03 + nx * 0.008, -dy * 0.03 + ny * 0.008, 0.06]) : add(kn, [-nx * 0.05 * g, -ny * 0.05 * g, 0.03]);
  F.push(limb(th0, th1, 0.018 * g, 0.013 * g, { rz: 0.016, blend: 0.012 }));
  return F;
}

/** The head: skull, the face's planes (a heavy brow, cheekbones, the nose, the jaw and chin), its sockets and eyes,
 * the mouth, the ears; the hair and beard. Bowed or flung back (`pitch`), tipped (`roll`). Hair and beard hang as
 * hair does, straight down, whichever way the head is turned. */
function head(p: TitanPose, out: { eyes: V2[]; mouth: V2 }): Form[] {
  const [hx, hy, hw] = p.head;
  const cp = Math.cos(p.pitch);
  const sp = Math.sin(p.pitch);
  const cr = Math.cos(p.roll);
  const sr = Math.sin(p.roll);
  /** A point of the head (its own frame) where it is. */
  const at = (du: number, dv: number, dw: number): V3 => {
    const v1 = dv * cp - dw * sp;
    const w1 = dv * sp + dw * cp;
    return [hx + du * cr - v1 * sr, hy + du * sr + v1 * cr, hw + w1];
  };
  /** A mass of the head, its height and depth turned with it. */
  const hm = (c: V3, r: number, ry: number, rz: number, o: Partial<Form> = {}): Form => {
    const ry1 = Math.hypot(ry * cp, rz * sp);
    const rz1 = Math.hypot(ry * sp, rz * cp);
    return mass(at(...c), r, ry1, { rz: rz1, rot: p.roll, ...o });
  };
  const m = p.mouth;
  const F: Form[] = [
    hm([0, 0.026, -0.016], 0.09, 0.11, 0.092, { blend: 0.02 }),
    hm([0, -0.024, 0.02], 0.073, 0.088, 0.078, { blend: 0.03 }),
    hm([0, -0.078 - m * 0.012, 0.03], 0.062, 0.042 + m * 0.01, 0.062, { blend: 0.03 }),
    hm([0, -0.104 - m * 0.016, 0.052], 0.03, 0.022, 0.03, { blend: 0.02 }),
    // the brow: heavy, arched over each eye
    ...[-1, 1].map((s) => hm([s * 0.031, 0.029, 0.074], 0.038, 0.017, 0.026, { rot: p.roll - s * 0.12, blend: 0.02 })),
    // the cheekbones
    ...[-1, 1].map((s) => hm([s * 0.046, -0.012, 0.056], 0.032, 0.024, 0.032, { blend: 0.025 })),
    // the ears
    ...[-1, 1].map((s) => hm([s * 0.094, 0.0, -0.014], 0.016, 0.032, 0.022, { blend: 0.012 })),
  ];
  // the nose: its bridge from the brow and its tip, its wings
  F.push(limb(at(0, 0.024, 0.09), at(0, -0.026, 0.108), 0.011, 0.018, { blend: 0.012 }));
  for (const s of [-1, 1]) F.push(hm([s * 0.016, -0.03, 0.09], 0.012, 0.01, 0.012, { blend: 0.01 }));
  // the sockets cut deep under the brow, the eyes in them, heavy-lidded
  const eyes: V2[] = [-1, 1].map((s) => {
    const e = at(s * 0.034, 0.004, 0.07);
    return [e[0], e[1]];
  });
  out.eyes = eyes;
  for (const e of eyes) F.push(hollow(e, 0.024, 0.014 * Math.max(0.55, cp), 0.032, p.roll));
  for (const s of [-1, 1]) F.push(hm([s * 0.034, 0.002, 0.066], 0.013, 0.008, 0.009, { blend: 0.008 }));
  // the furrows: between the brows, from the nose's wings down past the mouth; a gaunt one's hollow cheeks
  for (const s of [-1, 1]) F.push(hollowLine(at(s * 0.022, -0.028, 0.085), at(s * 0.038, -0.07, 0.07), 0.006, 0.008));
  if (p.ribs > 0) for (const s of [-1, 1]) F.push(hollow(at(s * 0.05, -0.046, 0.06), 0.02, 0.03, 0.012 * p.ribs, p.roll));
  // the hair
  if (p.hair === 'lank') {
    // bald on his crown (bowed to us), what's left of his hair falling lank from behind his ears to his shoulders
    for (const sd of [-1, 1])
      for (let n = 0; n < 3; n++) {
        const t0 = at(sd * (0.078 + n * 0.008), 0.045 - n * 0.012, -0.03 - n * 0.012);
        const e: V3 = [t0[0] + sd * (0.012 + n * 0.012), t0[1] - 0.15 - ((n * 5 + (sd > 0 ? 2 : 0)) % 3) * 0.03, t0[2] - 0.01];
        F.push(limb(t0, e, 0.014 - n * 0.002, 0.004, { rz: 0.016, mat: 'hair', folds: { src: [t0[0], t0[1] + 0.4], n: 80, amp: 0.002, seed: 23 + sd + n * 2 }, blend: 0.008 }));
      }
  } else {
    // curls over the crown and round the temples
    F.push(hm([0, 0.074, -0.042], 0.1, 0.08, 0.1, { mat: 'hair', curl: 0.026, blend: 0.025 }));
    for (const s of [-1, 1]) F.push(hm([s * 0.082, 0.024, -0.03], 0.028, 0.05, 0.056, { mat: 'hair', curl: 0.02, blend: 0.015 }));
  }
  // the beard
  const chin = at(0, -0.088 - m * 0.014, 0.06);
  if (p.beard > 0.1) {
    // long: from his jaw and chin straight down his chest, in strands, its moustache drooping into it
    F.push(hm([0, -0.07, 0.035], 0.074, 0.05, 0.05, { mat: 'hair', blend: 0.02 }));
    // (in five locks of different widths and lengths, each waving as it falls and tapering to a point)
    const locks: [number, number, number][] = [
      [-0.048, 0.62, 0.02],
      [-0.022, 0.92, 0.026],
      [0.004, 1, 0.03],
      [0.03, 0.8, 0.024],
      [0.052, 0.58, 0.019],
    ];
    locks.forEach(([du, fr, r], n) => {
      let a: V3 = add(chin, [du, 0.012, -Math.abs(du) * 0.4]);
      const len = p.beard * fr;
      for (let q = 1; q <= 3; q++) {
        const b: V3 = [chin[0] + du * (1 - q * 0.12) + Math.sin(n * 1.9 + q * 1.3) * 0.012, chin[1] + 0.012 - (len * q) / 3, Math.max(chin[2], 0.15 + 0.03 * q) - Math.abs(du) * 0.4];
        F.push(limb(a, b, r * (1 - (q - 1) * 0.3), r * (1 - q * 0.3), { rz: r * 0.9, mat: 'hair', folds: { src: [a[0], a[1] + 0.3], n: 70, amp: 0.003, seed: 25 + n * 3 + q }, blend: 0.012 }));
        a = b;
      }
    });
    for (const s of [-1, 1]) F.push(limb(at(s * 0.008, -0.04, 0.104), at(s * 0.042, -0.092, 0.085), 0.011, 0.008, { mat: 'hair', blend: 0.008 }));
  } else {
    // short and curled, along the jaw, jutting with the chin
    F.push(hm([0, -0.084 - m * 0.012, 0.05], 0.066, 0.05, 0.05, { mat: 'hair', curl: 0.018, blend: 0.02 }));
    for (const s of [-1, 1]) F.push(hm([s * 0.058, -0.05, 0.022], 0.03, 0.05, 0.05, { mat: 'hair', curl: 0.018, blend: 0.02 }));
    for (const s of [-1, 1]) F.push(limb(at(s * 0.008, -0.04, 0.104), at(s * 0.036, -0.06, 0.09), 0.011, 0.009, { mat: 'hair', curl: 0.01, blend: 0.008 }));
  }
  // the mouth, cut last (through the beard)
  const mo = at(0, -0.06 - m * 0.006, 0.09);
  out.mouth = [mo[0], mo[1]];
  F.push(hollow(mo, 0.024 + m * 0.004, (0.005 + m * 0.017) * Math.max(0.6, cp), 0.014 + m * 0.07, p.roll));
  return F;
}

export function titanForms(p: TitanPose): TitanFigure {
  const out = { eyes: [] as V2[], mouth: [0, 0] as V2 };
  // (the trunk, then the arms melting into its shoulders, then the head over its neck)
  const forms = [...trunk(p), ...arm(p, 0), ...arm(p, 1), ...head(p, out)];
  const up = p.hand[1];
  const dn = p.wr[0];
  const [dx, dy] = dirOf(p.el[0], p.wr[0]);
  const cuffEnd: V2 = [dn[0] - dx * 0.05 * p.g, dn[1] - dy * 0.05 * p.g];
  return {
    forms,
    eyes: out.eyes,
    mouth: out.mouth,
    chainUp: [
      [up[0], up[1] - 0.012],
      [up[0] + (up[0] - p.wr[1][0]) * 2, 1.6],
    ],
    chainDown: [
      [cuffEnd[0], cuffEnd[1] + 0.02],
      [cuffEnd[0] - 0.06, -0.03],
    ],
    armIn: p.hand[0][0],
  };
}

/** The broken one: gaunt, hanging from his raised arm, his head bowed, lank hair and a long beard. */
export const BROKEN: TitanPose = {
  g: 0.84,
  ribs: 1,
  sh: [
    [-0.2, 0.47, 0.0],
    [0.215, 0.59, -0.01],
  ],
  el: [
    [-0.27, 0.22, 0.04],
    [0.42, 0.755, 0.02],
  ],
  wr: [
    [-0.33, 0.02, 0.08],
    [0.455, 0.95, 0.02],
  ],
  hand: [
    [-0.345, -0.05, 0.1],
    [0.485, 1.06, 0.04],
  ],
  clench: [0.3, 0.7],
  flex: [0, 0.2],
  head: [-0.035, 0.625, 0.075],
  pitch: 0.7,
  roll: 0.2,
  mouth: 0.3,
  hair: 'lank',
  beard: 0.27,
};

/** The defiant one: massive, his raised arm bent and flexed against the chain, his other fist clenched pulling on the
 * chain that holds it down, his head flung back roaring. */
export const DEFIANT: TitanPose = {
  g: 1.1,
  ribs: 0,
  sh: [
    [-0.258, 0.515, 0.0],
    [0.262, 0.545, -0.01],
  ],
  el: [
    [-0.43, 0.29, 0.03],
    [0.45, 0.7, 0.02],
  ],
  wr: [
    [-0.41, 0.11, 0.09],
    [0.38, 0.885, 0.05],
  ],
  hand: [
    [-0.405, -0.005, 0.11],
    [0.36, 0.985, 0.07],
  ],
  clench: [1, 1],
  flex: [0.6, 1],
  head: [0.012, 0.745, -0.02],
  pitch: -0.62,
  roll: -0.07,
  mouth: 1,
  hair: 'curls',
  beard: 0.06,
};
