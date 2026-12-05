// The heroes in Medusa's Garden, turned to stone (scene-medusa.ts): their forms for the location kit's sculpt()
// (src/art/scene/sculpt.ts), each in its own frame (metres: u across, v up from the soles, w towards us). Every one
// faces us, front-on, his toes to the camera, caught as her stare took him:
//
// - the hoplite: braced, his round shield up on his left arm with its blazon (a scorpion) in relief, his sword raised
//   over his head in his right (snapped off a hand above the guard), his weight on one leg; a crested Corinthian
//   helmet, a muscled cuirass over a skirt of leather strips, greaves;
// - the youth: recoiling a step, one forearm flung across his eyes (too late), the other arm thrown out behind (its
//   hand broken off at the wrist); a short belted chiton, his cloak flying out behind his shoulder;
// - the woman by the portico: her hands at her face, in a long peplos, its overfold falling to her hips;
// - the spearman by the portico: his spear upright in one fist (snapped above it), the other hand up, palm out;
// - the colossus: the head of a giant hero's statue, toppled and lying on its cheek.
//
// The bodies are built from one set of proportions (bodyForms), so the anatomy is the same stone for every hero and
// the poses tell them apart.

import type { Form, V2, V3 } from '../../art/scene/sculpt';

const limb = (a: V3, b: V3, r: number, r1: number, o: Partial<Form> = {}): Form => ({ a: [a[0], a[1]], b: [b[0], b[1]], w: a[2], w1: b[2], r, r1, blend: 0.035, ...o });
const mass = (c: V3, r: number, ry: number, o: Partial<Form> = {}): Form => ({ a: [c[0], c[1]], w: c[2], r, ry, blend: 0.035, ...o });
const hollow = (c: V2, r: number, ry: number, depth: number, rot = 0): Form => ({ a: c, r, ry, rot, cut: depth });
const hollowLine = (a: V2, b: V2, r: number, depth: number): Form => ({ a, b, r, cut: depth });
const add = (p: V3, d: V3): V3 => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
const along = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A pose: the joints, screen-left side first (u, v, w). */
export interface Pose {
  ankle: [V3, V3];
  knee: [V3, V3];
  hip: [V3, V3];
  sh: [V3, V3];
  el: [V3, V3];
  wr: [V3, V3];
  /** The head's centre, how far it's tipped (rad, + to the figure's left on screen) and thrown back (0…1). */
  head: V3;
  roll?: number;
  back?: number;
}

/** A front-on foot at its ankle: the instep running forward to the toes, the toes parted, the heel behind. A raised
 * heel (stepping back) shows the foot shorter, on its toes. */
function foot(an: V3, side: number, raised = 0): Form[] {
  const toeV = 0.024 + raised * 0.02;
  const toeW = an[2] + 0.15 - raised * 0.05;
  const out: Form[] = [
    limb(an, [an[0] + side * 0.012, toeV + 0.012, toeW - 0.03], 0.034, 0.046, { rz: 0.034, blend: 0.03 }),
    mass([an[0] + side * 0.014, toeV, toeW], 0.05, 0.022, { rz: 0.026, blend: 0.025 }),
    mass([an[0] - side * 0.03, toeV + 0.006, toeW + 0.012], 0.019, 0.016, { rz: 0.02, blend: 0.012 }),
  ];
  for (const t of [-0.6, 0, 0.6]) out.push(hollowLine([an[0] + side * 0.014 + t * 0.03, toeV - 0.022], [an[0] + side * 0.014 + t * 0.03, toeV + 0.004], 0.0035, 0.012));
  return out;
}

/** The body from one set of proportions: legs, pelvis and trunk, the shoulders' yoke, the neck and the arms (not the
 * hands or the head). `chest`: the pectorals and belly modelled (a nude torso, or the muscles a cuirass is beaten
 * into). */
function bodyForms(p: Pose, o: { chest?: boolean; lines?: boolean; raised?: [number, number]; th?: number } = {}): Form[] {
  const F: Form[] = [];
  const mid = (a: V3, b: V3) => along(a, b, 0.5);
  // (thicker for the far ones, so they hold up small)
  const th = o.th ?? 1;
  for (const s of [0, 1]) {
    const side = s ? 1 : -1;
    // the thigh swelling below the hip and tapering to the knee, the knee's cap standing out, the calf swelling a
    // third of the way down and the shin narrowing to the ankle
    F.push(limb(add(p.hip[s], [side * 0.01, 0, 0]), p.knee[s], 0.09 * th, 0.052 * th, { bulge: [0.3, 0.018 * th], blend: 0.06 }));
    F.push(mass(add(p.knee[s], [0, 0.012, 0.042]), 0.04 * th, 0.046 * th, { rz: 0.044, prof: 0.9, blend: 0.025 }));
    F.push(limb(p.knee[s], p.ankle[s], 0.048 * th, 0.03 * th, { bulge: [0.27, 0.022 * th], blend: 0.04 }));
    F.push(...foot(p.ankle[s], side, o.raised?.[s] ?? 0));
  }
  const hipC = mid(p.hip[0], p.hip[1]);
  const shC = mid(p.sh[0], p.sh[1]);
  const tilt = Math.atan2(p.hip[1][1] - p.hip[0][1], p.hip[1][0] - p.hip[0][0]);
  // the pelvis, the belly and waist, the ribcage
  F.push(mass(add(hipC, [0, 0.02, 0]), 0.165, 0.12, { rz: 0.11, rot: tilt, blend: 0.06 }));
  F.push(limb(add(hipC, [0, 0.06, 0.005]), add(shC, [0, -0.26, 0.01]), 0.128, 0.15, { rz: 0.11, blend: 0.07 }));
  F.push(mass(add(shC, [0, -0.15, 0.0]), 0.176, 0.19, { rz: 0.12, blend: 0.07 }));
  if (o.chest) {
    // the pectorals, the belly's muscles (just their swell), the line down the middle and the navel
    for (const s of [-1, 1]) F.push(mass(add(shC, [s * 0.08, -0.1, 0.06]), 0.09, 0.066, { rz: 0.075, rot: s * -0.18, prof: 0.8, blend: 0.03 }));
    for (const [dv, r] of [[-0.3, 0.05], [-0.38, 0.05], [-0.46, 0.048]] as V2[]) for (const s of [-1, 1]) F.push(mass(add(shC, [s * 0.042, dv, 0.095]), r * 0.85, 0.038, { rz: 0.03, prof: 1.1, blend: 0.022 }));
    if (o.lines !== false) {
      F.push(hollowLine([shC[0], shC[1] - 0.24], [shC[0], shC[1] - 0.5], 0.01, 0.006));
      F.push(hollow([shC[0], shC[1] - 0.52], 0.01, 0.012, 0.014));
      // the iliac line: where the belly meets the thighs
      for (const s of [-1, 1]) F.push(hollowLine([hipC[0] + s * 0.13, hipC[1] + 0.1], [hipC[0] + s * 0.04, hipC[1] - 0.04], 0.01, 0.008));
    }
  }
  // the yoke of the shoulders and the trapezius up into the neck; the deltoids
  F.push(limb(add(p.sh[0], [0.03, 0.01, -0.01]), add(p.sh[1], [-0.03, 0.01, -0.01]), 0.06, 0.06, { rz: 0.065, blend: 0.06 }));
  for (const s of [0, 1]) F.push(mass(add(p.sh[s], [0, -0.012, 0.005]), 0.07, 0.08, { rz: 0.06, prof: 0.8, blend: 0.05 }));
  F.push(limb(add(shC, [0, 0.0, -0.005]), add(p.head, [0, -0.1, -0.012]), 0.056, 0.05, { blend: 0.04 }));
  // the arms: the upper arm swelling at its biceps, the point of the elbow, the forearm swelling below it and
  // tapering to the wrist
  for (const s of [0, 1]) {
    F.push(limb(p.sh[s], p.el[s], 0.05 * th, 0.036 * th, { bulge: [0.45, 0.014 * th], blend: 0.04 }));
    F.push(mass(p.el[s], 0.034 * th, 0.034 * th, { rz: 0.04 * th, prof: 0.9, blend: 0.025 }));
    F.push(limb(p.el[s], p.wr[s], 0.04 * th, 0.026 * th, { bulge: [0.22, 0.012 * th], blend: 0.03 }));
  }
  return F;
}

/** A hand: a fist (knuckles to us), or open (the fingers running on from the wrist, together). */
function hand(wr: V3, to: V3, kind: 'fist' | 'open'): Form[] {
  if (kind === 'fist') {
    const c = along(wr, to, 0.5);
    return [mass(c, 0.042, 0.048, { rz: 0.04, blend: 0.025 }), ...[-1, 0, 1].map((t) => mass(add(c, [t * 0.022, 0.012, 0.035]), 0.014, 0.012, { rz: 0.01, blend: 0.01 }))];
  }
  const out: Form[] = [limb(wr, along(wr, to, 0.55), 0.03, 0.034, { rz: 0.022, blend: 0.02 }), limb(along(wr, to, 0.5), to, 0.03, 0.022, { rz: 0.016, blend: 0.015 })];
  // the gaps between the fingers
  const dx = to[0] - wr[0];
  const dy = to[1] - wr[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  for (const t of [-0.5, 0.05, 0.55]) {
    const a = along(wr, to, 0.62);
    out.push(hollowLine([a[0] + nx * t * 0.03, a[1] + ny * t * 0.03], [to[0] + nx * t * 0.026, to[1] + ny * t * 0.026], 0.003, 0.008));
  }
  return out;
}

/** A head: the skull, the face's planes (brow, cheekbones, nose, jaw), its sockets and mouth, ears; hair in curls, a
 * beard. Tipped by `roll`, thrown back by `back` (the face foreshortened, the chin up). `mouth`: how far open. */
function headForms(p: Pose, o: { hair?: boolean; beard?: boolean; mouth?: number; bun?: boolean } = {}): Form[] {
  const [hx, hy, hw] = p.head;
  const roll = p.roll ?? 0;
  const back = p.back ?? 0;
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  // (a point of the face, its height squeezed as the head goes back)
  const at = (du: number, dv: number, dw: number): V3 => {
    const v = dv * (1 - back * 0.3) + back * 0.02 * (dw > 0.05 ? 1 : 0);
    return [hx + du * cr - v * sr, hy + du * sr + v * cr, hw + dw];
  };
  const at2 = (du: number, dv: number): V2 => {
    const q = at(du, dv, 0);
    return [q[0], q[1]];
  };
  const m = o.mouth ?? 0;
  const F: Form[] = [
    mass(at(0, 0.022, -0.012), 0.088, 0.108, { rz: 0.088, rot: roll, blend: 0.02 }),
    mass(at(0, -0.022, 0.018), 0.068, 0.084, { rz: 0.074, rot: roll, blend: 0.03 }),
    mass(at(0, -0.074, 0.028 + back * 0.02), 0.048, 0.034, { rz: 0.058, rot: roll, blend: 0.03 }),
    mass(at(0, 0.03, 0.072), 0.062, 0.015, { rz: 0.02, rot: roll, blend: 0.02 }),
    limb(at(0, 0.022, 0.082), at(0, -0.024, 0.098), 0.01, 0.016, { blend: 0.012 }),
    ...[-1, 1].map((s) => mass(at(s * 0.042, -0.012, 0.052), 0.029, 0.024, { rz: 0.03, blend: 0.025 })),
    ...[-1, 1].map((s) => hollow(at2(s * 0.031, 0.006), 0.021, 0.011, 0.024, roll)),
    ...[-1, 1].map((s) => mass(at(s * 0.031, 0.004, 0.066), 0.013, 0.008, { rz: 0.009, blend: 0.008 })),
    hollow(at2(0, -0.05), 0.02, 0.005 + m * 0.012, 0.012 + m * 0.03, roll),
    ...[-1, 1].map((s) => mass(at(s * 0.087, 0.0, -0.012), 0.015, 0.03, { rz: 0.022, blend: 0.012 })),
  ];
  if (o.hair) {
    F.push(mass(at(0, 0.064, -0.03), 0.1, 0.086, { rz: 0.1, rot: roll, mat: 'hair', curl: 0.024, blend: 0.012 }));
    for (const s of [-1, 1]) F.push(mass(at(s * 0.078, 0.02, -0.035), 0.028, 0.05, { rz: 0.06, rot: roll, mat: 'hair', curl: 0.02, blend: 0.012 }));
  }
  if (o.bun) F.push(mass(at(0, 0.11, -0.06), 0.05, 0.042, { rz: 0.05, mat: 'hair', curl: 0.02, blend: 0.015 }));
  if (o.beard) F.push(mass(at(0, -0.08, 0.035), 0.056, 0.046, { rz: 0.055, rot: roll, mat: 'hair', curl: 0.016, blend: 0.02 }), hollow(at2(0, -0.052), 0.018, 0.006 + m * 0.012, 0.014 + m * 0.03, roll));
  return F;
}

/** A Corinthian helmet over the head: its dome, the face guard swept down into cheek pieces, the nose guard, the
 * almond eye holes and the slot between the cheeks; its crest worn across (`across`) or front to back. */
function helmet(p: Pose, across: boolean): Form[] {
  const [hx, hy, hw] = p.head;
  const roll = p.roll ?? 0;
  const at = (du: number, dv: number, dw: number): V3 => [hx + du * Math.cos(roll) - dv * Math.sin(roll), hy + du * Math.sin(roll) + dv * Math.cos(roll), hw + dw];
  const at2 = (du: number, dv: number): V2 => [at(du, dv, 0)[0], at(du, dv, 0)[1]];
  const F: Form[] = [];
  if (across) F.push(mass(at(0, 0.15, -0.03), 0.2, 0.11, { rz: 0.035, rot: roll, mat: 'hair', folds: { src: at2(0, 0.1), n: 3, amp: 0.012, seed: 5 }, blend: 0.01 }));
  else F.push(mass(at(0, 0.17, -0.0), 0.038, 0.11, { rz: 0.07, rot: roll, mat: 'hair', folds: { src: at2(0, 0.0), n: 12, amp: 0.008, seed: 6 }, blend: 0.01 }));
  F.push(
    mass(at(0, 0.028, -0.005), 0.102, 0.124, { rz: 0.1, rot: roll, blend: 0.02 }),
    mass(at(0, -0.035, 0.03), 0.088, 0.09, { rz: 0.078, rot: roll, blend: 0.025 }),
    mass(at(0, 0.034, 0.086), 0.08, 0.013, { rz: 0.016, rot: roll, blend: 0.012 }),
    limb(at(0, 0.03, 0.104), at(0, -0.03, 0.112), 0.01, 0.009, { blend: 0.008 }),
    ...[-1, 1].map((s) => hollow(at2(s * 0.037, 0.006), 0.03, 0.015, 0.06, roll + s * 0.22)),
    hollowLine(at2(0, -0.04), at2(0, -0.13), 0.014, 0.05),
    // the rim of the face guard, rolled
    ...[-1, 1].map((s) => limb(at(s * 0.016, -0.04, 0.1), at(s * 0.03, -0.12, 0.085), 0.008, 0.009, { blend: 0.006 })),
  );
  return F;
}

/** A skirt (a chiton's, a peplos's, strips of leather) hung from the waist: laid over the thighs, its folds fanning
 * from the belt, its hem rising and falling with them. */
function skirt(top: V3, hem: V3, r0: number, r1: number, o: { n?: number; amp?: number; rz?: number; seed?: number; hemAmp?: number } = {}): Form {
  return limb(top, hem, r0, r1, { rz: o.rz ?? 0.09, open: true, drape: 0.01, mat: 'cloth', blend: 0.03, folds: { src: [top[0], top[1] + 0.6], n: o.n ?? 20, amp: o.amp ?? 0.022, seed: o.seed ?? 1, hem: o.hemAmp ?? 0.025 } });
}

// ——— the heroes ———

export const HOPLITE: Pose = {
  ankle: [[-0.155, 0.075, 0.0], [0.16, 0.075, 0.0]],
  knee: [[-0.13, 0.5, 0.02], [0.17, 0.5, 0.08]],
  hip: [[-0.09, 0.935, 0.0], [0.09, 0.9, 0.0]],
  sh: [[-0.2, 1.425, 0.0], [0.2, 1.45, 0.0]],
  el: [[-0.34, 1.68, 0.03], [0.38, 1.22, 0.1]],
  wr: [[-0.25, 1.9, 0.06], [0.33, 1.12, 0.2]],
  head: [0.0, 1.7, 0.01],
  roll: 0.06,
};

export function hopliteForms(): Form[] {
  const p = HOPLITE;
  const F = bodyForms(p, { chest: true });
  // greaves: bronze shells over the shins, their edges standing proud
  for (const s of [0, 1]) F.push(limb(add(p.knee[s], [0, -0.02, 0.02]), add(p.ankle[s], [0, 0.03, 0.01]), 0.062, 0.046, { drape: 0.008, rz: 0.06, blend: 0.01 }));
  // the cuirass: one smooth shell over the chest and belly (the muscles it's beaten into showing through), its flared
  // lower edge; the shoulder flaps
  F.push(limb([-0.175, 1.0, 0.06], [0.175, 1.0, 0.06], 0.035, 0.035, { rz: 0.05, blend: 0.02 }));
  F.push(limb([-0.07, 1.47, 0.07], [0.07, 1.47, 0.07], 0.016, 0.016, { rz: 0.02, blend: 0.01 }));
  for (const s of [-1, 1]) F.push(limb([s * 0.06, 1.5, 0.02], [s * 0.2, 1.47, 0.02], 0.045, 0.06, { rz: 0.06, drape: 0.01, blend: 0.02 }));
  // the strips of the skirt
  F.push(skirt([0, 0.99, 0.0], [0, 0.68, 0.02], 0.2, 0.235, { n: 40, amp: 0.012, rz: 0.1, seed: 3, hemAmp: 0.012 }));
  // the raised fist, the sword's guard and its blade snapped off a hand above it
  F.push(...hand(p.wr[0], [-0.22, 2.0, 0.08], 'fist'));
  F.push(limb([-0.285, 2.0, 0.085], [-0.165, 2.0, 0.085], 0.012, 0.012, { blend: 0.005 }));
  F.push(limb([-0.225, 2.0, 0.08], [-0.2, 2.2, 0.06], 0.026, 0.02, { rz: 0.01, open: true, blend: 0.005 }));
  F.push(mass([-0.2, 2.195, 0.062], 0.021, 0.012, { rz: 0.008, rot: 0.4, mat: 'break', blend: 0.004 }));
  F.push(...helmet(p, false));
  F.push(mass([0.0, 1.565, 0.045], 0.045, 0.035, { rz: 0.04, mat: 'hair', curl: 0.016, blend: 0.015 }));
  // the shield on his left arm, its rim rolled, the scorpion of his blazon in low relief
  const S: V3 = [0.36, 1.1, 0.2];
  F.push(mass(S, 0.31, 0.37, { rz: 0.07, rot: -0.12, rim: [0.1, 0.026], blend: 0 }));
  const rel = (du: number, dv: number): V3 => [S[0] + du, S[1] + dv, S[2] + 0.058];
  F.push(mass(rel(0, -0.02), 0.036, 0.072, { rz: 0.028, blend: 0.006 }));
  F.push(mass(rel(0, 0.06), 0.028, 0.028, { rz: 0.024, blend: 0.006 }));
  const tail: V2[] = [[0, -0.08], [0.02, -0.15], [0.07, -0.18], [0.11, -0.14], [0.1, -0.08]];
  for (let i = 0; i < tail.length - 1; i++) F.push(limb(rel(...tail[i]), rel(...tail[i + 1]), 0.017 - i * 0.002, 0.015 - i * 0.002, { rz: 0.022, blend: 0.004 }));
  F.push(limb(rel(0.1, -0.08), rel(0.08, -0.05), 0.012, 0.005, { rz: 0.02, blend: 0.003 }));
  for (const s of [-1, 1]) {
    F.push(limb(rel(s * 0.02, 0.07), rel(s * 0.07, 0.12), 0.012, 0.011, { rz: 0.02, blend: 0.004 }));
    F.push(mass(rel(s * 0.085, 0.145), 0.026, 0.019, { rz: 0.022, rot: s * 0.6, blend: 0.004 }));
    for (const dv of [-0.04, 0, 0.04]) F.push(limb(rel(s * 0.02, dv), rel(s * 0.075, dv - 0.025), 0.006, 0.005, { rz: 0.016, blend: 0.003 }));
  }
  return F;
}

export const YOUTH: Pose = {
  ankle: [[-0.13, 0.075, 0.02], [0.15, 0.1, -0.05]],
  knee: [[-0.11, 0.5, 0.03], [0.15, 0.52, 0.04]],
  hip: [[-0.095, 0.935, 0.0], [0.085, 0.895, 0.0]],
  sh: [[-0.19, 1.45, -0.01], [0.19, 1.46, 0.0]],
  el: [[-0.38, 1.27, -0.04], [0.34, 1.64, 0.07]],
  wr: [[-0.46, 1.15, -0.05], [0.06, 1.745, 0.2]],
  head: [-0.02, 1.7, 0.0],
  roll: -0.14,
  back: 0.5,
};

export function youthForms(): Form[] {
  const p = YOUTH;
  const F: Form[] = [];
  // his cloak, pinned at his shoulder, flying out behind him
  F.push(limb([-0.17, 1.47, -0.1], [-0.5, 0.74, -0.14], 0.09, 0.17, { rz: 0.05, open: true, mat: 'cloth', folds: { src: [-0.25, 2.4], n: 16, amp: 0.03, seed: 7, hem: 0.05 }, blend: 0.02 }));
  F.push(...bodyForms(p, { chest: true, lines: false, raised: [0, 1] }));
  // the chiton over his trunk (his chest pushing it out), belted, its skirt falling to mid-thigh
  F.push(mass([-0.005, 1.24, 0.0], 0.195, 0.29, { rz: 0.115, drape: 0.012, mat: 'cloth', folds: { src: [0.14, 1.66], n: 4, amp: 0.016, seed: 9 }, blend: 0.03 }));
  F.push(hollow([0.0, 1.5], 0.07, 0.05, 0.03));
  F.push(skirt([-0.005, 1.03, 0.0], [0.0, 0.62, 0.02], 0.195, 0.25, { n: 18, amp: 0.024, rz: 0.1, seed: 11, hemAmp: 0.03 }));
  F.push(limb([-0.19, 1.04, 0.11], [0.19, 1.03, 0.11], 0.014, 0.014, { rz: 0.02, blend: 0.012 }));
  // the thrown arm's hand broken off at the wrist: its fracture
  F.push(mass([-0.46, 1.15, -0.04], 0.03, 0.03, { rz: 0.012, mat: 'break', blend: 0.004 }));
  F.push(...headForms(p, { hair: true, mouth: 1 }));
  // the forearm across his eyes carved again over his face (the head's hollows, cut after the body, would have cut
  // into it too), and the hand, palm out
  F.push(limb(p.el[1], p.wr[1], 0.044, 0.032, { blend: 0.03 }));
  F.push(...hand(p.wr[1], [-0.09, 1.75, 0.21], 'open'));
  return F;
}

export const WOMAN: Pose = {
  ankle: [[-0.08, 0.075, 0.0], [0.08, 0.075, 0.0]],
  knee: [[-0.075, 0.5, 0.02], [0.08, 0.5, 0.03]],
  hip: [[-0.085, 0.92, 0.0], [0.085, 0.92, 0.0]],
  sh: [[-0.17, 1.42, 0.0], [0.17, 1.42, 0.0]],
  el: [[-0.21, 1.2, 0.12], [0.21, 1.2, 0.12]],
  wr: [[-0.09, 1.52, 0.15], [0.09, 1.52, 0.15]],
  head: [0.0, 1.66, 0.01],
  roll: 0.05,
};

export function womanForms(): Form[] {
  const p = WOMAN;
  const F = bodyForms(p, { th: 1.25 });
  for (const s of [-1, 1]) F.push(mass([s * 0.08, 1.31, 0.09], 0.075, 0.06, { rz: 0.05, blend: 0.03 }));
  // the peplos: to her feet, its overfold to her hips, pinned at the shoulders
  F.push(skirt([0, 1.0, 0.0], [0, 0.035, 0.04], 0.19, 0.27, { n: 22, amp: 0.026, rz: 0.11, seed: 13, hemAmp: 0.014 }));
  F.push(limb([0, 1.49, 0.0], [0, 0.93, 0.02], 0.17, 0.25, { rz: 0.13, open: true, drape: 0.014, mat: 'cloth', folds: { src: [0, 1.8], n: 9, amp: 0.02, seed: 15, hem: 0.05 }, blend: 0.02 }));
  F.push(hollow([0, 1.5], 0.07, 0.07, 0.03));
  // her toes under the hem
  for (const s of [-1, 1]) F.push(mass([s * 0.075, 0.025, 0.15], 0.04, 0.02, { rz: 0.025, blend: 0.02 }));
  F.push(...headForms(p, { hair: true, bun: true, mouth: 1 }));
  for (const s of [0, 1]) F.push(...hand(p.wr[s], [(s ? 1 : -1) * 0.065, 1.63, 0.12], 'open'));
  return F;
}

export const SPEARMAN: Pose = {
  ankle: [[-0.17, 0.075, 0.0], [0.17, 0.075, 0.0]],
  knee: [[-0.16, 0.5, 0.04], [0.16, 0.5, 0.04]],
  hip: [[-0.09, 0.91, 0.0], [0.09, 0.91, 0.0]],
  sh: [[-0.2, 1.43, 0.0], [0.2, 1.43, 0.0]],
  el: [[-0.33, 1.2, 0.05], [0.37, 1.6, 0.06]],
  wr: [[-0.28, 1.27, 0.12], [0.32, 1.8, 0.08]],
  head: [0.0, 1.69, 0.01],
  roll: -0.05,
};

export function spearmanForms(): Form[] {
  const p = SPEARMAN;
  const F = bodyForms(p, { chest: true, th: 1.3 });
  F.push(skirt([0, 0.99, 0.0], [0, 0.66, 0.02], 0.195, 0.235, { n: 22, amp: 0.02, rz: 0.1, seed: 17 }));
  F.push(limb([-0.19, 0.99, 0.11], [0.19, 0.99, 0.11], 0.016, 0.016, { rz: 0.02, blend: 0.012 }));
  // the spear upright in his fist, snapped off above it
  F.push(limb([-0.28, 0.25, 0.12], [-0.28, 1.72, 0.12], 0.024, 0.022, { rz: 0.022, open: true, blend: 0.004 }));
  F.push(mass([-0.28, 1.715, 0.12], 0.024, 0.014, { rz: 0.012, mat: 'break', blend: 0.003 }));
  F.push(...hand(p.wr[0], [-0.28, 1.27, 0.16], 'fist'));
  F.push(...hand(p.wr[1], [0.3, 1.93, 0.08], 'open'));
  F.push(...headForms(p, { hair: true, beard: true, mouth: 0.6 }));
  return F;
}

/** A colossal head, toppled from a giant's statue: a bearded hero's face, its neck broken off. */
export function colossusForms(): Form[] {
  const p: Pose = { ...HOPLITE, head: [0, 0, 0], roll: 0, back: 0 };
  return [limb([0, -0.08, -0.02], [0, -0.2, -0.02], 0.052, 0.058, { open: true, blend: 0.03 }), mass([0, -0.2, -0.02], 0.058, 0.014, { rz: 0.012, mat: 'break', blend: 0.004 }), ...headForms(p, { hair: true, beard: true, mouth: 0.35 })];
}

/** Points on a hero that shed grit when the ground shakes (his own frame). */
export const TOPS: Record<'hoplite' | 'youth' | 'woman' | 'spearman', V2[]> = {
  hoplite: [[0, 1.84], [-0.2, 1.48], [0.2, 1.48], [-0.33, 1.7], [-0.22, 2.02], [0.36, 1.46], [0.55, 1.3]],
  youth: [[-0.06, 1.8], [-0.19, 1.5], [0.19, 1.5], [0.34, 1.68], [-0.38, 1.3], [-0.46, 1.15]],
  woman: [[0, 1.8], [-0.17, 1.46], [0.17, 1.46], [-0.21, 1.22], [0.21, 1.22]],
  spearman: [[0, 1.9], [-0.2, 1.47], [0.2, 1.47], [0.37, 1.63], [-0.28, 1.72]],
};
