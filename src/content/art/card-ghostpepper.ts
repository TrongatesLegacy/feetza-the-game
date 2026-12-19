// Ghost Pepper's card (Common: a still; Common batch 28, the gate's GG1, the haunting). The card trades a little reach
// for a lot of burn, so the picture is the pepper as a spectre: down a haunted manor's moonlit hallway a ghost pepper
// floats towards us, pale and glassy, its red-hot heart glowing through its skin, a trail of red smoke curling off its
// tip back down the hall; the portraits on the walls flinch from it. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pepper's heart, an opaque ember inside its pale
// skin and the brightest thing in the picture. Its red lands on the floor's sliver under it, the wainscot, the nearest
// portraits' gilt frames and the ceiling's beams over it. The cool fill is the moon, through the tall window at the
// hall's far end: it rims the pepper's back, lays the window's panes along the floor and lights the far end's walls.
//
// Far to near: the hall (a per-pixel box in perspective: a floor of dark boards, panelled walnut wainscot, a dado
// rail, damask paper, gilt-framed portraits, a beamed ceiling, the arched window with the moon at its far end), the red
// smoke's crisp wisps, then the pepper traced pixel by pixel with march.ts and inked (its wrinkled glassy skin, the
// ember heart seen through it, hollow eyes and a wailing mouth, a green calyx and stem), the heart's bloom and the
// portraits' flinch marks.
//
// Scale: the pepper about two thirds of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0a18';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);

// ——— the camera (world units: z up, y down the hall away from us), low, looking up a little ———

const CAM = camera({ cx: 165, cy: 170, k: 620, pitch: -0.12, dist: 7 });
const EYE = CAM.eye;

/** The hall: its floor and ceiling heights, its walls' x, its far end's y. */
const HALL = { floor: -1.6, ceil: 3.3, left: -0.7, right: 4.9, end: 22 };
/** The wainscot's top (the dado rail) and the picture rail. */
const DADO = -0.35;
const PRAIL = 2.75;

/** The pepper's centreline, tip (curled up at the left) to its head (the shoulders at the right): [x, y, z, radius]. */
const SPINE: [number, number, number, number][] = [
  [-0.36, -0.5, 0.36, 0.03],
  [-0.14, -0.5, 0.25, 0.065],
  [0.1, -0.5, 0.17, 0.11],
  [0.38, -0.5, 0.13, 0.17],
  [0.7, -0.5, 0.12, 0.25],
  [1.07, -0.5, 0.13, 0.34],
  [1.45, -0.5, 0.18, 0.43],
  [1.85, -0.5, 0.29, 0.53],
  [2.2, -0.5, 0.42, 0.61],
  [2.55, -0.5, 0.52, 0.6],
  [2.77, -0.5, 0.58, 0.47],
];
/** The heart inside it: the same line, from a third of the way along to the shoulders, a little over half as fat. */
const CORE: [number, number, number, number][] = [
  [1.15, -0.5, 0.33, 0.2],
  [1.5, -0.5, 0.38, 0.27],
  [1.85, -0.5, 0.46, 0.27],
  [2.05, -0.5, 0.52, 0.2],
];
/** Precomputed segments: a, b-a, |b-a|², r1, r2. */
interface Seg {
  a: V3;
  ba: V3;
  l2: number;
  r1: number;
  r2: number;
}
const segs = (pts: [number, number, number, number][]): Seg[] =>
  pts.slice(1).map((q, i) => {
    const p = pts[i];
    const ba: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    return { a: [p[0], p[1], p[2]], ba, l2: dot(ba, ba), r1: p[3], r2: q[3] };
  });
const SKIN = segs(SPINE);
const HEART = segs(CORE);

/** A chain of tapered capsules: the distance to the nearest (its radius blended along each). */
function chain(p: V3, S: Seg[]): number {
  let d = 1e9;
  for (const s of S) {
    const px = p[0] - s.a[0];
    const py = p[1] - s.a[1];
    const pz = p[2] - s.a[2];
    const h = sat((px * s.ba[0] + py * s.ba[1] + pz * s.ba[2]) / s.l2);
    const dx = px - s.ba[0] * h;
    const dy = py - s.ba[1] * h;
    const dz = pz - s.ba[2] * h;
    const e = Math.sqrt(dx * dx + dy * dy + dz * dz) - (s.r1 + (s.r2 - s.r1) * h);
    if (e < d) d = e;
  }
  return d;
}

/** The head's end, where the calyx sits, and the axis there. */
const HEAD: V3 = [2.97, -0.5, 0.63];
const HEAD_AX: V3 = norm([1, 0, 0.3]);
/** The stem: from the calyx up and over to the right. */
const STEM_A: V3 = [3.01, -0.5, 0.66];
const STEM_B: V3 = [3.23, -0.52, 0.98];
const STEM_C: V3 = [3.47, -0.55, 1.08];

function capsule(p: V3, a: V3, b: V3, r: number): number {
  const ba: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const pa: V3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const h = sat(dot(pa, ba) / dot(ba, ba));
  return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - r;
}

/** The skin's lumps: the pod's crinkled, blistered surface (a ghost pepper's) as a cheap displacement. */
function lumps(p: V3): number {
  return 0.028 * Math.sin(p[0] * 9.1 + Math.sin(p[2] * 6.3) * 2) * Math.sin(p[2] * 10.7 + p[1] * 7.3 + p[0] * 2.1) + 0.016 * Math.sin(p[0] * 21 + p[2] * 13);
}

/** The parts: 1 the skin, 2 the calyx, 3 the stem (eyes and mouth are ids 4 and 5, decided where they're shaded; 6 is
 *  the heart seen through the skin, set by `shadeSkin`). */
const D = [0, 0];
function nearest(p: V3): void {
  let d = (chain(p, SKIN) + lumps(p)) * 0.8;
  let id = 1;
  // the calyx: a squat crinkled cap over the head's end, five sepals curling back onto the shoulders
  const q: V3 = [p[0] - HEAD[0], p[1] - HEAD[1], p[2] - HEAD[2]];
  const ax = dot(q, HEAD_AX);
  const rq = Math.sqrt(Math.max(0, dot(q, q) - ax * ax));
  const ang = Math.atan2(q[1], q[2] - ax * HEAD_AX[2]);
  const lobe = 0.5 + 0.5 * Math.cos(ang * 5);
  const reach = 0.24 + 0.14 * lobe;
  const dcap = Math.max(len2(Math.max(rq - reach, 0), Math.abs(ax + 0.05 - rq * 0.35) - 0.05) - 0.012, -ax - 0.22);
  if (dcap < d) {
    d = dcap;
    id = 2;
  }
  const dst = Math.min(capsule(p, STEM_A, STEM_B, 0.07), capsule(p, STEM_B, STEM_C, 0.055));
  if (dst < d) {
    d = dst;
    id = 3;
  }
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};
const heartSdf = (p: V3): number => chain(p, HEART);
/** The smooth pod without its crinkle (for the window's glint). */
const skinSdf = (p: V3): number => chain(p, SKIN);
/** The pepper's distance in the hall's units. */
const sdfW = (p: V3): number => sdf(toLocal(p)) * PS;
function normalAtP(p: V3, f: (p: V3) => number): V3 {
  const e = 0.0015;
  const a = f([p[0] + e, p[1] - e, p[2] - e]);
  const b = f([p[0] - e, p[1] - e, p[2] + e]);
  const c = f([p[0] - e, p[1] + e, p[2] - e]);
  const d = f([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

/** The pepper is modelled in its own frame: scaled by PS about PIV and moved by POFF into the hall. */
const PS = 0.8;
const PIV: V3 = [1.7, -0.5, 0.45];
const POFF: V3 = [-0.02, 0, -0.12];
/** And turned (head up) by PROT about the hall's y. */
const PROT = 0.32;
const PC = Math.cos(PROT);
const PSN = Math.sin(PROT);
const toLocal = (p: V3): V3 => {
  const x = (p[0] - PIV[0] - POFF[0]) / PS;
  const z = (p[2] - PIV[2] - POFF[2]) / PS;
  return [PIV[0] + x * PC + z * PSN, PIV[1] + (p[1] - PIV[1] - POFF[1]) / PS, PIV[2] - x * PSN + z * PC];
};
/** A direction in the hall turned into the pepper's frame. */
const dirLocal = (d: V3): V3 => [d[0] * PC + d[2] * PSN, d[1], -d[0] * PSN + d[2] * PC];
const toWorld = (p: V3): V3 => {
  const x = (p[0] - PIV[0]) * PS;
  const z = (p[2] - PIV[2]) * PS;
  return [PIV[0] + POFF[0] + x * PC - z * PSN, PIV[1] + POFF[1] + (p[1] - PIV[1]) * PS, PIV[2] + POFF[2] + x * PSN + z * PC];
};
/** The heart's middle (the pepper's frame), the light's place in the hall and where it lands on the card. */
const HEART_P: V3 = [1.7, -0.5, 0.45];
const HEART_W = toWorld(HEART_P);
const HEART_S = CAM.proj(HEART_W);
/** The moon's direction (down the hall, high: it comes through the far window towards us). */
const MOON: V3 = dirLocal(norm([-0.25, 1, 0.55]));
/** The window reflected in the glassy skin: a cool light up and to the front left. */
const GLINT: V3 = norm([0.5, 0.05, 0.86]);
/** Its window's axes: across and up. */
const GLINT_U: V3 = norm([GLINT[2], 0, -GLINT[0]]);
const GLINT_V: V3 = norm([-GLINT[0] * GLINT[1], GLINT[0] * GLINT[0] + GLINT[2] * GLINT[2], -GLINT[2] * GLINT[1]]);

/** The face on the shoulders' front: eyes and the wailing mouth, in the skin's (x, z). [x, z, half-width, half-height]. */
const EYES: [number, number, number, number][] = [
  [1.91, 0.6, 0.12, 0.17],
  [2.35, 0.66, 0.115, 0.165],
];
const MOUTH: [number, number, number, number] = [2.15, 0.24, 0.1, 0.15];
const inOval = (x: number, z: number, o: [number, number, number, number]): number => ((x - o[0]) / o[2]) ** 2 + ((z - o[1]) / o[3]) ** 2;

/** The heart's glow on a point (0…1+): falls off with distance, lambert towards it. */
function heartOn(p: V3, n: V3, reach: number, at: V3 = HEART_W): number {
  const dx = at[0] - p[0];
  const dy = at[1] - p[1];
  const dz = at[2] - p[2];
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  const lam = Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / l);
  return (lam * 0.95 + 0.05) / (1 + (l / reach) ** 3);
}

/** The heart: an ember, white-gold at its middle, through orange to a deep red at its edge, faintly cracked. */
function heartCol(p: V3, n: V3, rd: V3): RGB {
  const face = Math.max(0, -dot(n, rd));
  const fl = fbm(p[0] * 7, p[2] * 7 + p[1] * 4, 2);
  let c = lerp3(hx('#a80c0c'), hx('#ff5a14'), smooth(0.1, 0.55, face));
  c = lerp3(c, hx('#ffc040'), smooth(0.5, 0.85, face) * (0.75 + 0.5 * fl));
  c = lerp3(c, hx('#fff6d8'), smooth(0.7, 0.95, face) * smooth(0.3, 0.6, fl + 0.2));
  // dark seams across it (an ember's cracks): thin lines in the noise
  const crack = Math.abs(fbm(p[0] * 11 + 4, p[2] * 11, 2) - 0.5);
  if (crack < 0.03) c = lerp3(c, hx('#5a0604'), 0.45 * (1 - face * 0.6));
  return mul3(c, 1.45);
}

function shadeSkin(p: V3, rd: V3, back: RGB): Sample {
  const n0 = normalAtP(p, sdf);
  // a fine crinkle in the light (bump only): the pod's blistered skin
  const bx = fbm(p[0] * 14 + 3, p[2] * 14, 2) - 0.5;
  const bz = fbm(p[0] * 14, p[2] * 14 + 9, 2) - 0.5;
  const n = norm([n0[0] + bx * 0.35, n0[1], n0[2] + bz * 0.35]);
  const [x, , z] = p;
  // the face (front-facing only)
  if (n0[1] < -0.35) {
    for (const e of EYES) {
      const k = inOval(x, z, e);
      if (k < 1) {
        // a hollow socket: deep blue-black, a red ember of a pupil low in it
        let c = lerp3(hx('#10122a'), hx('#1e2448'), smooth(0.2, 1, k));
        const pk = inOval(x, z, [e[0] + 0.012, e[1] - 0.03, e[2] * 0.34, e[3] * 0.3]);
        if (pk < 1) c = lerp3(hx('#ffd070'), hx('#ff3a10'), smooth(0.1, 0.9, pk));
        return { id: 4, c };
      }
    }
    const k = inOval(x, z, MOUTH);
    if (k < 1) {
      // the wail: a dark mouth, the heart's red deep in it
      const c = lerp3(hx('#c02010'), hx('#2a0a14'), smooth(0.0, 0.8, k));
      return { id: 5, c };
    }
  }
  // the skin: a pale, cold glassy white tinted by the moon, milky at its edges and clearer in its middle (the hall
  // shows faintly through it there)
  const fr = 1 - Math.abs(dot(n, rd));
  let c = lerp3(hx('#a8bce4'), hx('#e0eafc'), 0.5 + 0.5 * fbm(x * 4, z * 4, 2));
  c = mul3(c, 0.42 + 0.26 * Math.max(0, n[2]) + 0.06 * Math.max(0, -n[1]));
  c = lerp3(c, add3(mul3(back, 1.15), hx('#3a4a80'), 0.5), 0.4 * (1 - smooth(0.25, 0.8, fr)));
  // the heart seen through the skin: march on in until it's hit; an opaque ember behind a thin glaze of skin
  const th = march(heartSdf, p, rd, 0.01, 1.4, 0.002, 50);
  let id = 1;
  if (th > 0) {
    const q: V3 = [p[0] + rd[0] * th, p[1] + rd[1] * th, p[2] + rd[2] * th];
    const hc = heartCol(q, normalAtP(q, heartSdf), rd);
    c = lerp3(c, hc, 0.9 * Math.exp(-th * 0.35));
    id = 6;
  }
  // the heart's glow inside the skin round it (subsurface): red where the skin is near it
  const near = Math.exp(-Math.max(0, heartSdf(p)) / 0.3);
  c = add3(c, hx('#ff3a20'), near * 0.45 * (1 - fr * 0.5));
  // the moon behind: a cold rim round the silhouette, strongest on the back and the top
  c = add3(c, hx('#bcd0ff'), smooth(0.45, 0.95, fr) * (0.35 + 0.65 * Math.max(0, dot(n, MOON) + 0.4)) * 1.2);
  // the lumps' shadowed folds darker, so the crinkle reads
  c = mul3(c, 0.85 + 0.3 * smooth(-0.6, 0.6, dot(n, MOON) * 0.4 + n[2] * 0.6));
  // the glint: the far window mirrored in the glassy skin (off the smooth pod, not its crinkle), a hard white
  // four-paned highlight with a soft sheen round it, and the crinkle's own small sparkles near it
  const rf = reflect(rd, normalAtP(p, skinSdf));
  const g = dot(rf, GLINT);
  if (g > 0.75) {
    const u = dot(rf, GLINT_U);
    const v = dot(rf, GLINT_V);
    if (Math.abs(u) < 0.25 && Math.abs(v) < 0.32 && Math.abs(u) > 0.03 && Math.abs(v) > 0.035) c = lerp3(c, hx('#ffffff'), 0.9);
  }
  c = add3(c, hx('#cfe0ff'), smooth(0.7, 0.95, g) * 0.3);
  c = add3(c, hx('#ffffff'), smooth(0.955, 0.968, dot(reflect(rd, n), GLINT)) * 0.9);
  // the heart's red bouncing round inside the underside
  c = add3(c, hx('#ff4a2a'), smooth(0.1, -0.7, n[2]) * 0.32 * (1 - fr * 0.4));
  return { id, c };
}

function shade(id: number, p: V3, rd: V3, back: RGB): Sample {
  if (id === 1) return shadeSkin(p, rd, back);
  const n = normalAtP(p, sdf);
  const fr = 1 - Math.abs(dot(n, rd));
  // the calyx and stem: a ghostly sage green, glassy, the moon's rim on their tops, the heart's red under them
  let alb = id === 2 ? lerp3(hx('#4a7a58'), hx('#7aa878'), fbm(p[0] * 20, p[2] * 20, 2)) : lerp3(hx('#5a8a5c'), hx('#8ab888'), fbm(p[0] * 30, p[2] * 30, 2));
  if (id === 3 && Math.abs(Math.sin((p[0] + p[2]) * 60)) < 0.15) alb = mul3(alb, 0.8);
  let c = mul3(alb, 0.35 + 0.35 * Math.max(0, n[2]));
  c = add3(c, hx('#b8d0ff'), smooth(0.5, 0.95, fr) * 0.6);
  c = add3(c, hx('#ff4020'), heartOn(p, n, 0.8, HEART_P) * 0.5);
  c = add3(c, hx('#ffffff'), smooth(0.93, 0.96, dot(reflect(rd, n), GLINT)) * 0.9);
  return { id, c };
}

/** The traced box: the pepper. */
const TBOX = { x: 130, y: 8, w: 420, h: 236 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdfW, EYE, rd, 4, 10, 0.0012, 140);
  if (t < 0) return null;
  const p = toLocal([EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t]);
  nearest(p);
  return shade(D[1], p, dirLocal(rd), D[1] === 1 ? hallCol(x, y) : BLACK);
}

// ——— the hall, per pixel ———

/** Portraits: which wall (1 right, -1 left), along the hall (y0, y1), up the wall (z0, z1), who's in it, and which way
 *  they lean away from the ghost (-1 towards the far end, 1 towards us). */
interface Portrait {
  wall: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  who: number;
  lean: number;
}
const PORTRAITS: Portrait[] = [
  { wall: 1, y0: 1.3, y1: 2.6, z0: 0.65, z1: 2.35, who: 0, lean: 1 },
  { wall: 1, y0: 4.4, y1: 5.6, z0: 0.7, z1: 2.3, who: 1, lean: 1 },
  { wall: 1, y0: 9.6, y1: 10.7, z0: 0.75, z1: 2.2, who: 0, lean: 1 },
  { wall: -1, y0: -2.6, y1: -1.2, z0: 0.5, z1: 2.3, who: 1, lean: -1 },
  { wall: -1, y0: 2.4, y1: 3.8, z0: 0.6, z1: 2.3, who: 0, lean: -1 },
  { wall: -1, y0: 8.4, y1: 9.6, z0: 0.7, z1: 2.2, who: 1, lean: -1 },
];
/** The window at the far end: its middle x, half width, sill and the top of its arch's springing. */
const WIN = { x: 2.1, hw: 0.95, z0: -0.7, z1: 2.0 };

/** A flinching sitter painted in a portrait (u across 0…1, v up 0…1). */
function sitter(u: number, v: number, who: number, lean: number): RGB {
  // the ground: a dark varnished olive, lighter behind the head
  let c = lerp3(hx('#1a2018'), hx('#3a4228'), smooth(0.7, 0.1, len2(u - 0.5, v - 0.6)));
  const cx = 0.5 + lean * 0.09;
  // shoulders and coat (or a dress), leaning
  const sx = u - (0.5 + lean * 0.05);
  if (v < 0.42 - sx * sx * 1.4 + 0.08 && v < 0.5) c = who ? lerp3(hx('#3a1838'), hx('#5a2a58'), v * 2) : lerp3(hx('#141820'), hx('#2a3040'), v * 2);
  if (!who && v < 0.4 && Math.abs(sx) < 0.07 && v > 0.12) c = hx('#d8d4c8');
  // the head
  const hu = (u - cx) / 0.2;
  const hv = (v - 0.6) / 0.26;
  const hk = hu * hu + hv * hv;
  if (hk < 1) {
    c = lerp3(hx('#e8b890'), hx('#b87858'), smooth(0.2, 1, hk + hu * lean * 0.3));
    // eyes: wide, white, pupils sliding towards the ghost
    for (const ex of [-0.38, 0.38]) {
      const ek = len2(hu - ex, (hv - 0.12) * 0.95);
      if (ek < 0.27) c = hx('#fbf6ea');
      if (len2(hu - ex + lean * 0.12, hv - 0.1) < 0.1) c = hx('#141010');
      // raised brows
      if (Math.abs(len2(hu - ex, hv - 0.18) - 0.38) < 0.06 && hv > 0.48) c = who ? hx('#5a2a18') : hx('#2a2018');
    }
    // the mouth: an O of fright
    if (len2(hu * 1.2, (hv + 0.48) * 0.9) < 0.18) c = hx('#3a0e10');
    // a moustache (him)
    if (!who && hv < -0.22 && hv > -0.34 && Math.abs(hu) < 0.42 && Math.abs(hu) > 0.05) c = hx('#2a2018');
  }
  // hair: his standing on end, her piled up
  if (who) {
    if (len2((u - cx) / 0.24, (v - 0.86) / 0.13) < 1 && hk >= 0.85) c = hx('#6a3018');
  } else if (v > 0.8 && v < 0.98 && Math.abs(u - cx) < 0.2 && hk >= 0.8) {
    // spikes of fright
    if (Math.abs(((u - cx) * 30) % 1) < 0.5 - (v - 0.8) * 2.4) c = hx('#2a2420');
  }
  return c;
}

/** The light that reaches the walls: moonlight from the far end and the heart's red. */
function wallLit(alb: RGB, p: V3, n: V3, ao = 1, hk = 1): RGB {
  const toEnd = Math.exp(-(HALL.end - p[1]) / 7);
  let c = mul3(alb, 0.34 * ao);
  c = add3(c, mul3(alb, 1), toEnd * 1.4 * ao);
  c = add3(c, mul3(hx('#2a3c78'), 0.7), 0.4 * ao);
  const h = heartOn(p, n, 3.0);
  c = add3(c, [alb[0] * 2.4 + 80, alb[1] * 0.5 + 10, alb[2] * 0.4], h * 1.15 * hk);
  return c;
}

/** A wall at (along, up) on the given side: skirting, panelled wainscot, dado rail, damask, picture rail, cornice,
 *  portraits. */
function wall(p: V3, side: number): RGB {
  const s = p[1];
  const z = p[2];
  const n: V3 = [-side, 0, 0];
  for (const P of PORTRAITS) {
    if (P.wall !== side || s < P.y0 - 0.02 || s > P.y1 + 0.02 || z < P.z0 - 0.02 || z > P.z1 + 0.02) continue;
    const ed = Math.min(s - P.y0, P.y1 - s, z - P.z0, P.z1 - z);
    if (ed < 0) return wallLit(hx('#06060e'), p, n);
    const fw = 0.14;
    if (ed < fw) {
      // the gilt frame: a bead, a rounded moulding (lit along its ridge), a dark inner step; the heart's red in it
      const r = ed / fw;
      const ridge = Math.sin(r * Math.PI);
      let alb = lerp3(hx('#5a3a10'), hx('#d8a83a'), ridge * (0.7 + 0.3 * fbm(s * 30, z * 30, 2)));
      if (r < 0.18 || r > 0.88) alb = mul3(alb, 0.5);
      if (Math.abs(r - 0.5) < 0.05) alb = lerp3(alb, hx('#fff0b0'), 0.6);
      let c = wallLit(alb, p, n);
      // a gilt glint where its moulding catches the heart
      c = add3(c, hx('#ff8a40'), heartOn(p, n, 3.6) * smooth(0.5, 0.95, ridge) * 2.4);
      return c;
    }
    const u = side > 0 ? (s - P.y0) / (P.y1 - P.y0) : (P.y1 - s) / (P.y1 - P.y0);
    const v = (z - P.z0) / (P.z1 - P.z0);
    const alb = sitter(u, v, P.who, P.lean * side);
    // varnish: a cool sheen across the picture's upper corner
    return add3(wallLit(alb, p, n, 0.9, 0.3), hx('#6a7ab0'), smooth(0.7, 1.0, v + (1 - u) * 0.3) * 0.12);
  }
  if (z < HALL.floor + 0.2) {
    // the skirting: dark, a lit bead along its top
    let alb = hx('#1a120e');
    if (z > HALL.floor + 0.17) alb = hx('#8a6a4a');
    return wallLit(alb, p, n);
  }
  if (z < DADO) {
    // panelled walnut: frames and raised fields, their bevels lit from the top
    const pw = 1.5;
    const ps = ((s % pw) + pw) % pw;
    const gx = Math.min(ps - 0.16, pw - 0.16 - ps);
    const gz = Math.min(z - (HALL.floor + 0.36), DADO - 0.14 - z);
    const g = Math.min(gx, gz);
    let alb = lerp3(hx('#2a1a12'), hx('#5a3a24'), fbm(s * 3, z * 24, 3));
    let ao = 1;
    if (g > 0 && g < 0.06) {
      // the bevel: lit on its upper and far sides, dark on its lower and near
      const top = gz < gx ? (z > (HALL.floor + DADO) / 2 + 0.1 ? 0.55 : 1.6) : ps > pw / 2 ? 0.7 : 1.4;
      alb = mul3(alb, top);
    } else if (g > 0) {
      alb = mul3(alb, 1.15);
    } else if (g > -0.03) ao = 0.5;
    return wallLit(alb, p, n, ao);
  }
  if (z < DADO + 0.09) {
    // the dado rail: a rounded moulding, a lit top edge
    const r = (z - DADO) / 0.09;
    return wallLit(lerp3(hx('#3a2418'), hx('#a8805a'), Math.sin(r * Math.PI) * (r > 0.5 ? 1 : 0.6)), p, n);
  }
  if (z > PRAIL && z < PRAIL + 0.06) return wallLit(hx('#8a6a3a'), p, n);
  if (z > HALL.ceil - 0.28) {
    // the cornice: stepped mouldings
    const r = (z - (HALL.ceil - 0.28)) / 0.28;
    return wallLit(lerp3(hx('#2a3048'), hx('#6a7090'), Math.abs(Math.sin(r * 9))), p, n);
  }
  // damask: a deep blue paper, a lattice of diamonds with a fleur in each, a faint stripe
  const du = s / 0.55;
  const dv = z / 0.75;
  const fu = du - Math.floor(du) - 0.5;
  const fv = dv - Math.floor(dv) - 0.5;
  const diamond = Math.abs(fu) + Math.abs(fv);
  let alb = lerp3(hx('#1a2440'), hx('#243258'), fbm(s * 2, z * 2, 2));
  if (Math.abs(diamond - 0.48) < 0.03) alb = mul3(alb, 1.45);
  const fl = len2(fu * 1.6, fv - 0.08) < 0.14 || (Math.abs(fu) < 0.035 && fv < 0.05 && fv > -0.22) || len2((Math.abs(fu) - 0.12) * 1.8, fv + 0.05) < 0.07;
  if (fl) alb = lerp3(alb, hx('#4a5a88'), 0.75);
  return wallLit(alb, p, n);
}

/** The floor: dark oak boards running down the hall, the moon's window laid along it, the heart's red pool. */
function floorAt(p: V3): RGB {
  const [x, y] = p;
  const bw = 0.32;
  const bi = Math.floor(x / bw);
  const bx = x / bw - bi;
  const off = hash(bi, 3) * 3;
  const bl = Math.floor((y + off) / 2.6);
  let alb = lerp3(hx('#24160e'), hx('#4a301e'), 0.4 * hash(bi, bl) + 0.6 * fbm(x * 2, y * 0.4 + bi, 3));
  if (bx < 0.04 || (((y + off) / 2.6) % 1) < 0.01) alb = mul3(alb, 0.35);
  const n: V3 = [0, 0, 1];
  let c = wallLit(alb, p, n);
  // polish: the far window's long cool sheen down the boards
  c = add3(c, hx('#5a70b0'), smooth(1.2, 0, Math.abs(x - WIN.x)) * smooth(2, 18, y) * 0.35);
  // the moonlight through the window: its panes laid long on the floor, mullions crossing them
  const wy = HALL.end - y;
  if (wy > 1.2 && wy < 19) {
    const spread = WIN.hw * (0.9 + wy * 0.05);
    const ux = (x - WIN.x) / spread;
    if (Math.abs(ux) < 1) {
      const pv = (wy - 1.2) / 17.8;
      const bar = Math.abs(ux) < 0.05 || Math.abs(((pv * 4) % 1) - 0.5) > 0.45;
      if (!bar) c = add3(c, hx('#8aa4e8'), 0.9 * smooth(1, 0.9, Math.abs(ux)) * smooth(0, 0.1, pv) * smooth(1, 0.75, pv));
    }
  }
  // the heart's red pool under it: stronger, the floor's lacquer catching it
  c = add3(c, hx('#ff4020'), heartOn(p, n, 3.6) * 1.5);
  return c;
}

/** The ceiling: beams across the hall (lit along their lower edges), dark plaster between. */
function ceilingAt(p: V3): RGB {
  const [x, y] = p;
  const by = ((y % 2.2) + 2.2) % 2.2;
  const beam = by < 0.42;
  let alb = beam ? lerp3(hx('#2a1a12'), hx('#4a3020'), fbm(x * 0.8, y * 8, 2)) : lerp3(hx('#1a2034'), hx('#262c44'), fbm(x * 2, y * 2, 2));
  if (beam && by > 0.36) alb = mul3(alb, 1.9);
  if (!beam && by < 0.5) alb = mul3(alb, 0.5);
  return wallLit(alb, p, [0, 0, -1]);
}

/** The far end: the tall arched window (the night, the moon, mullions), heavy curtains, the wall round it. */
function endAt(p: V3): RGB {
  const [x, , z] = p;
  const dx = x - WIN.x;
  const archTop = WIN.z1 + Math.sqrt(Math.max(0, WIN.hw * WIN.hw - dx * dx));
  const inWin = Math.abs(dx) < WIN.hw && z > WIN.z0 && z < archTop;
  if (inWin) {
    // mullions and transoms
    if (Math.abs(dx) < 0.05 || Math.abs(Math.abs(dx) - WIN.hw * 0.5) < 0.03 || Math.abs(((z - WIN.z0) % 0.7) - 0.35) > 0.32) return hx('#0c1020');
    if (WIN.hw - Math.abs(dx) < 0.06 || archTop - z < 0.06) return hx('#0c1020');
    // the night: deep blue, lighter low; the moon high in it, cratered; a few stars
    let c = lerp3(hx('#6078c0'), hx('#20306a'), smooth(WIN.z0, archTop, z));
    const md = len2(dx - 0.42, z - 2.05);
    if (md < 0.42) {
      c = lerp3(hx('#f4f6ff'), hx('#b8c4e8'), smooth(0, 0.42, md));
      if (fbm(dx * 9, z * 9, 2) > 0.62) c = mul3(c, 0.86);
    } else c = add3(c, hx('#a8b8ff'), Math.exp(-(md - 0.42) / 0.3) * 0.5);
    if (hash(Math.floor(dx * 40), Math.floor(z * 40)) > 0.985) c = hx('#e8f0ff');
    return c;
  }
  // the curtains either side: heavy velvet in deep folds, rimmed by the window
  const cd = Math.abs(dx) - WIN.hw;
  if (cd > -0.02 && cd < 0.55 && z > HALL.floor) {
    const fold = 0.5 + 0.5 * Math.sin(cd * 26);
    let c = mul3(lerp3(hx('#1a1438'), hx('#3a3070'), fold), 1.2);
    c = add3(c, hx('#8aa0e8'), smooth(0.12, 0, cd) * 0.6);
    return c;
  }
  return wallLit(lerp3(hx('#1c2644'), hx('#283458'), fbm(x * 2, z * 2, 2)), p, [0, -1, 0]);
}

function hallCol(x: number, y: number): RGB {
  const rd = CAM.ray(x, y);
  let t = Infinity;
  let kind = 0;
  if (rd[2] < 0) {
    const tf = (HALL.floor - EYE[2]) / rd[2];
    if (tf < t) {
      t = tf;
      kind = 1;
    }
  } else if (rd[2] > 0) {
    const tc = (HALL.ceil - EYE[2]) / rd[2];
    if (tc < t) {
      t = tc;
      kind = 2;
    }
  }
  if (rd[0] < 0) {
    const tl = (HALL.left - EYE[0]) / rd[0];
    if (tl < t) {
      t = tl;
      kind = 3;
    }
  } else if (rd[0] > 0) {
    const tr = (HALL.right - EYE[0]) / rd[0];
    if (tr < t) {
      t = tr;
      kind = 4;
    }
  }
  const te = (HALL.end - EYE[1]) / rd[1];
  if (te < t) {
    t = te;
    kind = 5;
  }
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  let c = kind === 1 ? floorAt(p) : kind === 2 ? ceilingAt(p) : kind === 3 ? wall(p, -1) : kind === 4 ? wall(p, 1) : endAt(p);
  // the hall's air: a faint cool depth towards the far end
  c = lerp3(c, hx('#2a3a70'), smooth(6, 24, p[1]) * 0.35);
  // the corners where walls meet floor and ceiling, a little darker
  if (kind === 3 || kind === 4) c = mul3(c, 0.75 + 0.25 * smooth(HALL.floor, HALL.floor + 0.5, p[2]) * smooth(HALL.ceil, HALL.ceil - 0.6, p[2]));
  return c;
}

const BLACK: RGB = [0, 0, 0];
function hallPx(x: number, y: number, o: Float32Array): void {
  put(o, hallCol(x, y));
}

// ——— the smoke, the flinch marks ———

/** A path through `pts` (Catmull-Rom), N + 1 points. */
function spline(pts: [number, number][], N: number): [number, number][] {
  const P: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * (pts.length - 1);
    const k = Math.min(pts.length - 2, Math.floor(t));
    const f = t - k;
    const p0 = pts[Math.max(0, k - 1)];
    const p1 = pts[k];
    const p2 = pts[k + 1];
    const p3 = pts[Math.min(pts.length - 1, k + 2)];
    const cr = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    P.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
  }
  return P;
}

/** Where the tip ends on the card. */
const TIP_S = CAM.proj(toWorld([SPINE[0][0], SPINE[0][1], SPINE[0][2]]));

/** A wisp's path: from (x, y) a wave `len` long heading `dir` (radians), swaying `amp` across it; six points. */
function wispPath(x: number, y: number, dir: number, len: number, amp: number): [number, number][] {
  const out: [number, number][] = [];
  const cx = Math.cos(dir);
  const sy = Math.sin(dir);
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const w = Math.sin(t * Math.PI * 1.5) * amp;
    out.push([x + cx * len * t - sy * w, y + sy * len * t + cx * w]);
  }
  return out;
}

/** A tendril of smoke: a band along `pts` widening from `w0` to `w1` as it drifts, its end rolling up into a curl of
 *  radius `cr` (turning `turn`), its edges wavering. Its outline (the band out along one edge, back along the other). */
function tendril(pts: [number, number][], w0: number, w1: number, turn: number, cr: number, seed: number): [number, number][] {
  const P = spline(pts, 36);
  const e = P[P.length - 1];
  const d = P[P.length - 3];
  const dir = Math.atan2(e[1] - d[1], e[0] - d[0]);
  const a0 = dir - (turn * Math.PI) / 2;
  const ox = e[0] - Math.cos(a0) * cr;
  const oy = e[1] - Math.sin(a0) * cr;
  const n0 = P.length;
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    const r = cr * (1 - 0.55 * t);
    const a = a0 + turn * t * Math.PI * 1.5;
    P.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
  }
  const N = P.length - 1;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(N, i + 1)];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    const u = i / (n0 - 1);
    const w = i < n0 ? w0 + (w1 - w0) * Math.sqrt(u) : w1 * (1 - (0.85 * (i - n0 + 1)) / (N - n0 + 1));
    const wl = w * (1 + 0.15 * Math.sin(i * 0.5 + seed));
    const wr = w * (0.8 + 0.15 * Math.sin(i * 0.37 + seed * 2));
    left.push([P[i][0] - (ty / l) * wl, P[i][1] + (tx / l) * wl]);
    right.push([P[i][0] + (ty / l) * wr, P[i][1] - (tx / l) * wr]);
  }
  return [...left, ...right.reverse()];
}

function smoke(ctx: Ctx): void {
  const [tx, ty] = TIP_S;
  // the trail: red smoke streaming off the tip back down the hall, widening as it drifts and rolling up into crisp
  // curls; flat and hard-edged, two tones (its body, a lit band along its top), a dark edge, the hall seen through it
  const T = [
    tendril(wispPath(tx + 10, ty - 3, Math.PI + 0.45, 78, 6), 1.2, 12, 1, 10, 0),
    tendril(wispPath(tx + 10, ty + 1, Math.PI + 0.06, 100, -7), 1.5, 15, -1, 12, 2),
    tendril(wispPath(tx + 10, ty + 4, Math.PI - 0.4, 78, 6), 1.2, 12, 1, 9, 4),
  ];
  const path = (e: [number, number][]): void => {
    ctx.beginPath();
    e.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  for (const e of T) {
    path(e);
    ctx.strokeStyle = 'rgba(40,6,20,0.9)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
  }
  for (const e of T) {
    path(e);
    const g = ctx.createLinearGradient(tx, ty, tx - 110, ty);
    g.addColorStop(0, 'rgba(255,110,50,0.95)');
    g.addColorStop(0.35, 'rgba(214,40,44,0.86)');
    g.addColorStop(1, 'rgba(150,24,64,0.7)');
    // a lit band along its upper edges (the light colour, then the body over it moved down a little)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,190,130,0.95)';
    ctx.fill();
    ctx.translate(0, 2.6);
    path(e);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // embers: a few crisp sparks in the trail
  for (const [dx, dy, r] of [
    [-46, -20, 2.6],
    [-78, 8, 2.2],
    [-34, 30, 2],
    [-96, -30, 1.8],
  ] as const) {
    ctx.beginPath();
    ctx.arc(tx + dx, ty + dy, r + 1.2, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx + dx, ty + dy, r, 0, TAU);
    ctx.fillStyle = '#ffd070';
    ctx.fill();
  }
}

/** A portrait's flinch: three short crisp ticks off its frame's side away from the ghost. */
function flinch(ctx: Ctx, P: Portrait): void {
  const dir = P.lean;
  const side = P.wall > 0 ? HALL.right : HALL.left;
  const [ax, ay] = CAM.proj([side, P.lean < 0 ? P.y0 : P.y1, (P.z0 + P.z1) / 2 + 0.4]);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [a, l] of [
    [-0.6, 13],
    [0, 16],
    [0.6, 13],
  ] as const) {
    const ca = Math.cos(a) * dir;
    const sa = Math.sin(a);
    for (const [lw, col] of [
      [4.4, INK],
      [2.2, '#e8f0ff'],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(ax + ca * 5, ay + sa * 7);
      ctx.lineTo(ax + ca * (5 + l), ay + sa * (7 + l));
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The skin against the heart seen through it (ids 1 and 6): a thinner line. */
const skinHeart = (a: number, b: number): boolean => (a === 1 && b === 6) || (a === 6 && b === 1);

const L = keyLight({ x: HEART_S[0], y: HEART_S[1], col: '#ff4a24', reach: 230, dark: '#0a0c22', fill: '#2a3a78', hot: '#fff0d0', rimCol: '#ffc0a0' });

export const GHOSTPEPPER_CARD: CardSceneSpec = {
  id: 'ghostpepper',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 140, r: 122 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, hallPx, 2);
        L.surround(ctx, 0.22);
        // the heart's red pooled on the floor's sliver under it
        L.pool(ctx, HEART_S[0] - 10, 290, 200, 14, 0.85);
      },
    },
    {
      id: 'smoke',
      draw: (ctx) => {
        // the smoke's own red glow on the hall round it
        glowAt(ctx, TIP_S[0] - 40, TIP_S[1], 80, '#ff3020', 0.28);
        smoke(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        glowAt(ctx, HEART_S[0], HEART_S[1], 170, '#ff3018', 0.22);
        traceSolid(ctx, TBOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3.4 : skinHeart(a, b) ? 1.5 : 2), hex(INK), 40);
      },
    },
    {
      id: 'fx',
      draw: (ctx) => {
        glowAt(ctx, HEART_S[0], HEART_S[1], 70, '#ff7a30', 0.3);
        glowAt(ctx, HEART_S[0], HEART_S[1], 30, '#fff0c0', 0.35);
        // the two nearest sitters, one on each wall, get flinch ticks
        flinch(ctx, PORTRAITS[0]);
        flinch(ctx, PORTRAITS[3]);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.24, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.22, 0.6),
};

registerCardScene(GHOSTPEPPER_CARD);
