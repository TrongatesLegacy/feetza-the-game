// Leftovers Box's card (Common: a still; Common batch 5, the gate's LB1, the midnight fridge; shipped in batch 10). The card keeps the next
// pizza that goes stale fresh 4 more waves, so the picture is a leftover kept fresh: seen from inside a fridge at
// midnight as its door swings open, a corrugated pizza box sits on the glass shelf with its lid ajar on one glossy,
// fresh slice, and frost has formed a little 4 on the inside of its lid. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the fridge's bulb, a cool white, just out of frame
// above the box and a little in front of it. It makes the box the brightest thing (the kraft's near walls and the lid's
// inside lit pale, the slice's cheese and pepperoni glossy with hard highlights, the frost 4 white), and falls away
// across the shelf to the other leftovers at the sides; beyond the door the kitchen is a small, blue-dark room (a
// window with the moon, the oven's clock at 12:00), a faint shaft of the bulb's light falling through the cold air.
//
// Far to near: the kitchen through the door (its window, cupboards, the oven's clock); the fridge's inside walls and
// the open door's shelves; the glass shelf (its front edge, the crisper under it); the other leftovers (a pickle jar,
// a milk bottle); the box, ray-traced in its own units pixel by pixel (its walls, rims and lid, the slice a heightfield on the
// box's floor, every edge inked from an id buffer); the box's print and the frost.
// All still (a Common has no motion: the shop's pop on buy is shared code).
//
// The bulb is the named light: it falls off across the box (the lid's top left and the near corner hottest) and lays a
// crisp-edged pool on the glass round the box's foot, the corners falling into the surround.
//
// Scale: the box with its lid stands about 85% of the clear band's height; the box itself about 190 across.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#050914';

// ——— the camera and the box ———

/** The camera: it looks out of the fridge, PIT down, from CAM_D away, K the scale on the card, (CX, CY) its centre. */
const PIT = (32 * Math.PI) / 180;
const CAM_D = 6;
const K = 515;
const CX = 280;
const CY = 199;
const CP = Math.cos(PIT);
const SP = Math.sin(PIT);

/** The box in its own units: 2 × 2 across, HB high, its cardboard TW thick, its floor FL up; it stands turned BOX_YAW
 *  on the shelf; its lid opens LID_TH about its back top edge. */
const HB = 0.25;
const TW = 0.035;
const FL = 0.02;
const BOX_YAW = (16 * Math.PI) / 180;
const BC = Math.cos(BOX_YAW);
const BS = Math.sin(BOX_YAW);
const LID_TH = (55 * Math.PI) / 180;
const LV: V3 = [0, -Math.cos(LID_TH), Math.sin(LID_TH)];
const LN_OUT: V3 = [0, Math.sin(LID_TH), Math.cos(LID_TH)];
const HINGE: V3 = [0, 1, HB];

// Its own small vector maths and analytic tracer (planes and a heightfield slice, not a distance field), so it
// doesn't use march.ts.
type V3 = [number, number, number];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The box's units to the world's (the shelf's: x right, y away, z up). */
const toWorld = (p: V3): V3 => [p[0] * BC - p[1] * BS, p[0] * BS + p[1] * BC, p[2]];
const toBox = (p: V3): V3 => [p[0] * BC + p[1] * BS, -p[0] * BS + p[1] * BC, p[2]];

/** A world point on the card. */
function proj(p: V3): [number, number] {
  const d = CAM_D + p[1] * CP - p[2] * SP;
  const up = p[1] * SP + p[2] * CP;
  return [CX + (K * p[0]) / d, CY - (K * up) / d];
}
/** A box point on the card. */
const projB = (p: V3): [number, number] => proj(toWorld(p));


/** The camera's ray through a point of the card, in the box's units: its origin and direction. */
const EYE = toBox([0, -CAM_D * CP, CAM_D * SP]);
function ray(sx: number, sy: number): V3 {
  const a = (sx - CX) / K;
  const b = -(sy - CY) / K;
  return norm(toBox([a, CP + b * SP, -SP + b * CP]));
}

/** The bulb, in the box's units: above the box, a little in front of it and to the left. */
const BULB = toBox([-2.8, -1.7, 2.7]);
const BULB_COL = hx('#eef6ff');
const FILL_COL = hx('#2a3c70');
const FOOD_FILL = hx('#6a4a3a');

/** The one light, on the card (just out of frame above the box). */
const L = keyLight({ x: 190, y: -16, col: '#cfe4ff', reach: 430, dark: '#040914', fill: '#22305e', hot: '#ffffff', rimCol: '#eef7ff' });

// ——— the slice: a heightfield on the box's floor ———

/** The slice's tip, the way it points (to its crust), its length and its half-angle. */
const TIP: [number, number] = [0.7, 0.82];
const AX = norm([-0.52, -0.86, 0]);
const SR = 1.7;
const HA = (26 * Math.PI) / 180;
const CRUST = 0.24;
/** Pepperoni on the slice: along it (0 tip … 1 crust), across it (-1 … 1), radius. */
const PEPS: [number, number, number][] = [
  [0.36, -0.1, 0.105],
  [0.6, 0.38, 0.115],
  [0.66, -0.42, 0.11],
  [0.83, 0.05, 0.1],
];

interface SlicePt {
  h: number;
  /** 0 the cheese, 1 a pepperoni, 2 the crust, 3 the sauce at the crust's foot, 4 the basil. */
  m: number;
  /** Along (0 tip … 1 crust) and across (-1 … 1). */
  s: number;
  t: number;
}

const SL = { h: 0, m: 0, s: 0, t: 0 } as SlicePt;

/** The slice's height and material at a point of the box's floor (h 0 off the slice). */
function slice(x: number, y: number): SlicePt {
  const qx = x - TIP[0];
  const qy = y - TIP[1];
  const along = qx * AX[0] + qy * AX[1];
  const across = qx * -AX[1] + qy * AX[0];
  const r = Math.hypot(qx, qy);
  const ang = Math.atan2(across, along);
  SL.h = 0;
  SL.m = 0;
  SL.s = r / SR;
  SL.t = ang / HA;
  if (along <= 0 || Math.abs(ang) > HA || r > SR) return SL;
  const dSide = r * Math.sin(HA - Math.abs(ang));
  const dArc = SR - r;
  const bevel = Math.sqrt(smooth(0, 0.045, dSide)) * smooth(0, 0.05, r);
  // the cheese: a melted top with a little relief
  let h = 0.05 + 0.01 * (fbm(x * 6, y * 6, 3) - 0.5) + 0.012 * smooth(0.55, 0.75, fbm(x * 8 + 5, y * 8, 2));
  let m = 0;
  // the crust: a puffed roll round the arc
  if (dArc < CRUST) {
    const s = 1 - dArc / CRUST;
    const roll = 0.15 * Math.sqrt(Math.max(0, 1 - ((s - 0.52) / 0.52) ** 2)) * (1 + 0.12 * (vnoise(ang * 30, 3) - 0.5));
    if (roll > h || s > 0.3) {
      h = Math.max(roll, s < 0.3 ? h : 0);
      m = 2;
    } else if (s > 0.12) {
      m = 3;
    }
  }
  if (m === 0) {
    // pepperoni, cupped: their rims curl up
    for (const [pa, pt, pr] of PEPS) {
      const px = TIP[0] + AX[0] * pa * SR + -AX[1] * pt * Math.tan(HA) * pa * SR;
      const py = TIP[1] + AX[1] * pa * SR + AX[0] * pt * Math.tan(HA) * pa * SR;
      const d = Math.hypot(x - px, y - py) / pr;
      if (d < 1) {
        h += 0.012 + 0.012 * d ** 4;
        m = 1;
        break;
      }
    }
  }
  SL.h = h * bevel;
  SL.m = m;
  return SL;
}

/** How far into the nearest pepperoni a point of the floor is (0 its middle … 1 its rim; 9 off them). */
function pepDist(x: number, y: number): number {
  let best = 9;
  for (const [pa, pt, pr] of PEPS) {
    const px = TIP[0] + AX[0] * pa * SR + -AX[1] * pt * Math.tan(HA) * pa * SR;
    const py = TIP[1] + AX[1] * pa * SR + AX[0] * pt * Math.tan(HA) * pa * SR;
    best = Math.min(best, Math.hypot(x - px, y - py) / pr);
  }
  return best;
}

// ——— the frost on the lid: a 4 ———

/** The 4's strokes on the lid's inside (u across, -1 … 1; v up from the hinge, 0 … 2). */
const FOUR: [number, number, number, number][] = [
  [0.26, 0.5, 0.26, 1.56],
  [0.26, 1.56, -0.44, 0.86],
  [-0.44, 0.86, 0.56, 0.86],
];
const FOUR_W = 0.1;
/** Sparkles on the 4's rime: where (u, v) and their arms' length. */
const SPARKS: [number, number, number][] = [
  [0.28, 1.42, 0.16],
  [-0.3, 0.92, 0.11],
  [0.5, 0.84, 0.09],
];

function segDist(u: number, v: number, s: [number, number, number, number]): number {
  const [ax, ay, bx, by] = s;
  const ex = bx - ax;
  const ey = by - ay;
  const t = Math.max(0, Math.min(1, ((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey)));
  return Math.hypot(u - ax - ex * t, v - ay - ey * t);
}

/** The 4's rime as a height (0 off it … 1 its crest): a rounded bead of frost with a crisp, crystalline edge. */
function rimeH(u: number, v: number): number {
  let d = 9;
  for (const s of FOUR) d = Math.min(d, segDist(u, v, s));
  const jag = (fbm(u * 26, v * 26, 3) - 0.5) * 0.045 + (vnoise(u * 80, v * 80) - 0.5) * 0.02;
  const dd = Math.max(0, d + jag);
  if (dd > FOUR_W) return 0;
  return Math.sqrt(1 - (dd / FOUR_W) ** 2) * (0.85 + 0.15 * vnoise(u * 40, v * 40));
}

/** The frost creeping in from the lid's edges and corners: crisp patches of crystals (0 … 1). */
function fernAt(u: number, v: number): number {
  const e = Math.min(1 - Math.abs(u), v * 0.7, 2 - v);
  const grow = fbm(u * 14, v * 14, 4) + (0.2 - e) * 3.2;
  return smooth(0.62, 0.66, grow) * (0.55 + 0.45 * smooth(0.4, 0.7, fbm(u * 60 + 2, v * 60, 2)));
}

/** The frost on the lid's inside over a colour `c` (lit kraft): the cover at the edges and the 4 in rime, each lit
 *  from the bulb's side (the lid's upper left) and shaded on its far side. */
function frostOver(c: RGB, u: number, v: number): RGB {
  const fern = fernAt(u, v);
  const h = rimeH(u, v);
  if (fern > 0) c = lerp3(c, lerp3(hx('#9cb8d0'), hx('#e6f2fc'), fern), fern * 0.85);
  if (h > 0) {
    // the bead's slope towards the light: up and left on the lid
    const e = 0.012;
    const gx = (rimeH(u + e, v) - rimeH(u - e, v)) / (2 * e);
    const gy = (rimeH(u, v + e) - rimeH(u, v - e)) / (2 * e);
    const facing = Math.max(-1, Math.min(1, (-gx * -0.6 + gy * 0.8) * 0.06));
    let r: RGB = lerp3(hx('#7fa6cc'), hx('#f4faff'), 0.55 + 0.45 * facing);
    // needles of ice across it
    const needle = smooth(0.62, 0.72, vnoise(u * 95 + v * 35, v * 95 - u * 35));
    r = add3(r, hx('#ffffff'), needle * 0.25);
    r = mul3(r, 0.92 + 0.12 * h);
    const edge = smooth(0, 0.35, h);
    c = lerp3(c, r, edge);
    // a cold blue shadow just off its lower right edge (it stands off the cardboard)
  } else {
    const sh = Math.max(rimeH(u - 0.03, v + 0.04), rimeH(u - 0.055, v + 0.075) * 0.7);
    if (sh > 0) c = lerp3(c, hx('#3a2a30'), 0.55 * smooth(0, 0.3, sh) + 0.15);
  }
  if ((h > 0.2 || fern > 0.5) && hash(Math.floor(u * 170), Math.floor(v * 170)) > 0.965) c = add3(c, hx('#ffffff'), 0.7);
  // a few sparkles on the 4's crest: four-pointed glints
  for (const [su, sv, sr] of SPARKS) {
    const du = Math.abs(u - su);
    const dv = Math.abs(v - sv);
    const g = Math.max(smooth(sr, 0, du) * smooth(0.012, 0, dv), smooth(sr, 0, dv) * smooth(0.012, 0, du)) + smooth(0.03, 0, Math.hypot(du, dv));
    if (g > 0) c = add3(c, hx('#ffffff'), Math.min(1, g) * 1.2);
  }
  return c;
}

// ——— the box, traced ———

/** What a ray hits: its object id (for the inks), the point, the normal, in the box's units. */
interface Hit {
  id: number;
  t: number;
  p: V3;
  n: V3;
  /** A surface's own coordinates (a face's u, v). */
  u: number;
  v: number;
}

/** Ids: 0 nothing, 1 the front wall, 2 the left wall, 3 the rims, 4 the back wall inside, 5 the right wall inside, 6
 *  the floor, 7 the slice, 8 a pepperoni, 9 the lid's inside, 10 the lid's edges. */
const BOX_IDS = [1, 2, 3, 4, 5, 6];
const LID_IDS = [9, 10];
/** Which piece an id is part of, for the rims and the inks: 0 nothing, 1 the box, 2 the lid, 3 the slice. */
const GROUP = Array.from({ length: 16 }, (_, id) => (id === 0 ? 0 : BOX_IDS.includes(id) ? 1 : LID_IDS.includes(id) ? 2 : 3));
const group = (id: number): number => GROUP[id];

function hitPlane(o: V3, d: V3, axis: 0 | 1 | 2, at: number): number {
  const dd = d[axis];
  if (Math.abs(dd) < 1e-9) return -1;
  return (at - o[axis]) / dd;
}

const H0: Hit = { id: 0, t: 1e9, p: [0, 0, 0], n: [0, 0, 1], u: 0, v: 0 };

function trace(o: V3, d: V3): Hit {
  const best: Hit = { ...H0, p: [0, 0, 0], n: [0, 0, 1] };
  const tryHit = (t: number, id: number, n: V3, ok: (p: V3) => [number, number] | null): void => {
    if (t <= 0 || t >= best.t) return;
    const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const uv = ok(p);
    if (!uv) return;
    best.id = id;
    best.t = t;
    best.p = p;
    best.n = n;
    best.u = uv[0];
    best.v = uv[1];
  };
  const I = 1 - TW;
  // the outer walls (the camera sees the front and the left)
  tryHit(hitPlane(o, d, 1, -1), 1, [0, -1, 0], (p) => (Math.abs(p[0]) <= 1 && p[2] >= 0 && p[2] <= HB ? [p[0], p[2]] : null));
  tryHit(hitPlane(o, d, 0, -1), 2, [-1, 0, 0], (p) => (Math.abs(p[1]) <= 1 && p[2] >= 0 && p[2] <= HB ? [p[1], p[2]] : null));
  // the rims: the walls' cut tops
  tryHit(hitPlane(o, d, 2, HB), 3, [0, 0, 1], (p) =>
    Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1 && (Math.abs(p[0]) > I || Math.abs(p[1]) > I) ? [p[0], p[1]] : null,
  );
  // the walls inside: the back and the right
  tryHit(hitPlane(o, d, 1, I), 4, [0, -1, 0], (p) => (Math.abs(p[0]) <= I && p[2] >= FL && p[2] <= HB ? [p[0], p[2]] : null));
  tryHit(hitPlane(o, d, 0, I), 5, [-1, 0, 0], (p) => (Math.abs(p[1]) <= I && p[2] >= FL && p[2] <= HB ? [p[1], p[2]] : null));
  // the floor, and the slice on it: march down from the slice's top (a ray from below, the glass's reflection, would
  // march it upwards; it can only come up under the box's floor, which hides it)
  const t0 = hitPlane(o, d, 2, FL + 0.17);
  const t1 = hitPlane(o, d, 2, FL);
  if (t1 > 0 && t1 < best.t) {
    const p1: V3 = [o[0] + d[0] * t1, o[1] + d[1] * t1, FL];
    const N = 40;
    let found = false;
    for (let i = 0; i <= N; i++) {
      const t = t0 + ((t1 - t0) * i) / N;
      const x = o[0] + d[0] * t;
      const y = o[1] + d[1] * t;
      const z = o[2] + d[2] * t;
      if (Math.abs(x) > I || Math.abs(y) > I) continue;
      const s = slice(x, y);
      if (s.h > 0 && z - FL <= s.h) {
        // refine between the last step and this one
        let lo = t0 + ((t1 - t0) * (i - 1)) / N;
        let hi = t;
        for (let k = 0; k < 6; k++) {
          const mid = (lo + hi) / 2;
          const mx = o[0] + d[0] * mid;
          const my = o[1] + d[1] * mid;
          const mz = o[2] + d[2] * mid;
          if (slice(mx, my).h > 0 && mz - FL <= slice(mx, my).h) hi = mid;
          else lo = mid;
        }
        if (hi < best.t) {
          const px = o[0] + d[0] * hi;
          const py = o[1] + d[1] * hi;
          const e = 0.006;
          const gx = slice(px + e, py).h - slice(px - e, py).h;
          const gy = slice(px, py + e).h - slice(px, py - e).h;
          const ss = slice(px, py);
          best.id = ss.m === 1 ? 8 : 7;
          best.t = hi;
          best.p = [px, py, FL + ss.h];
          best.n = norm([-gx / (2 * e), -gy / (2 * e), 1]);
          best.u = ss.m;
          best.v = ss.s;
        }
        found = true;
        break;
      }
    }
    if (!found && Math.abs(p1[0]) <= I && Math.abs(p1[1]) <= I && t1 < best.t) {
      best.id = 6;
      best.t = t1;
      best.p = p1;
      best.n = [0, 0, 1];
      best.u = p1[0];
      best.v = p1[1];
    }
  }
  // the lid: its inside, and its left edge and its tip (its thickness)
  const lidLocal = (p: V3): [number, number, number] => {
    const q: V3 = [p[0] - HINGE[0], p[1] - HINGE[1], p[2] - HINGE[2]];
    return [p[0], dot(q, LV), dot(q, LN_OUT)];
  };
  {
    const den = dot(d, LN_OUT);
    if (Math.abs(den) > 1e-9) {
      const t = dot([HINGE[0] - o[0], HINGE[1] - o[1], HINGE[2] - o[2]], LN_OUT) / den;
      tryHit(t, 9, [-LN_OUT[0], -LN_OUT[1], -LN_OUT[2]], (p) => {
        const [u, v] = lidLocal(p);
        return Math.abs(u) <= 1 && v >= 0 && v <= 2 ? [u, v] : null;
      });
    }
    tryHit(hitPlane(o, d, 0, -1), 10, [-1, 0, 0], (p) => {
      const [, v, w] = lidLocal(p);
      return v >= 0 && v <= 2 && w >= 0 && w <= TW ? [v, w] : null;
    });
    const denT = dot(d, LV);
    if (Math.abs(denT) > 1e-9) {
      const tipPt: V3 = [HINGE[0] + LV[0] * 2, HINGE[1] + LV[1] * 2, HINGE[2] + LV[2] * 2];
      const t = dot([tipPt[0] - o[0], tipPt[1] - o[1], tipPt[2] - o[2]], LV) / denT;
      tryHit(t, 10, LV, (p) => {
        const [u, , w] = lidLocal(p);
        return Math.abs(u) <= 1 && w >= 0 && w <= TW ? [u, w] : null;
      });
    }
  }
  return best;
}

/** Is the bulb hidden from a point of the box (by its walls, its lid or the slice)? 0 lit … 1 in shadow. */
function shadowAt(p: V3): number {
  const toL = norm([BULB[0] - p[0], BULB[1] - p[1], BULB[2] - p[2]]);
  const I = 1 - TW;
  let occ = 0;
  for (let i = 1; i <= 14; i++) {
    const s = i * 0.035;
    const x = p[0] + toL[0] * s;
    const y = p[1] + toL[1] * s;
    const z = p[2] + toL[2] * s;
    if (z > HB + 0.02) break;
    if (Math.abs(x) > I || Math.abs(y) > I) {
      if (Math.abs(x) <= 1 && Math.abs(y) <= 1 && z < HB) occ = Math.max(occ, 1);
      continue;
    }
    const h = slice(x, y).h;
    if (h > 0 && z - FL < h - 0.004) occ = Math.max(occ, 1 - i / 18);
  }
  return occ;
}

// ——— materials ———

const KRAFT = hx('#cc8c4c');
const KRAFT_IN = hx('#e0a868');
const RIM = hx('#f2d6a6');
/** Where the food's glints come from (a direction in the box's units). */
const GLINT = norm(toBox([-0.35, 0.45, 1]));
/** The bulb's strength on the box. */
const KEY = 3.7;

/** The light on a point: the bulb's (falling off, with shadow) and the fill. */
function lightOn(p: V3, n: V3): { diff: number; toL: V3 } {
  const dx = BULB[0] - p[0];
  const dy = BULB[1] - p[1];
  const dz = BULB[2] - p[2];
  const dist = Math.hypot(dx, dy, dz);
  const toL: V3 = [dx / dist, dy / dist, dz / dist];
  // a little wrap, so the light rolls round a form rather than cutting off
  const lam = Math.max(0, (dot(n, toL) + 0.2) / 1.2);
  const att = 1 / (1 + (Math.max(0, dist - 2.9) / 1.0) ** 2);
  return { diff: lam * att, toL };
}

function shadeHit(h: Hit, d: V3): RGB {
  // the lid's inside faces down towards the box: it is lit as if it leaned back a little more (it catches the bulb)
  const { diff } = lightOn(h.p, h.id === 9 ? norm([h.n[0], h.n[1], h.n[2] + 0.75]) : h.n);
  const sh = h.id >= 4 && h.id <= 8 ? 1 - shadowAt(h.p) * 0.85 : 1;
  const view: V3 = [-d[0], -d[1], -d[2]];
  let base: RGB;
  let spec = 0;
  let specK = 0;
  let specPow = 30;
  switch (h.id) {
    case 1:
    case 2: {
      // the outer walls: kraft with its fibre, and the corrugation's flutes showing through as faint ribs
      base = mul3(KRAFT, 0.86 + 0.2 * fbm(h.u * 30, h.v * 60, 3));
      base = mul3(base, 0.93 + 0.1 * smooth(-0.3, 0.6, Math.sin(h.u * 140)));
      break;
    }
    case 3:
      // the cut tops of the walls: pale, the corrugation's wave showing as a dashed line in them
      base = mul3(RIM, Math.sin((h.u + h.v) * 70) > 0.3 ? 0.78 : 1);
      break;
    case 4:
    case 5:
      base = mul3(KRAFT_IN, 0.84 + 0.2 * fbm(h.u * 30 + 7, h.v * 60, 3));
      break;
    case 6: {
      // the floor: kraft spotted with the grease of the slices that are gone, and crumbs
      base = mul3(KRAFT_IN, 0.86 + 0.18 * fbm(h.u * 24, h.v * 24, 3));
      const g = fbm(h.u * 3.2 + 5, h.v * 3.2, 4);
      const grease = smooth(0.56, 0.6, g) * 0.55 + smooth(0.62, 0.64, fbm(h.u * 9, h.v * 9 + 3, 3)) * 0.3;
      base = lerp3(base, hx('#8a5426'), grease);
      if (hash(Math.floor(h.u * 90), Math.floor(h.v * 90)) > 0.985) base = mul3(base, 0.55);
      // crumbs of crust: golden flecks, each lit on its top and dark on its lower side
      {
        const cu = h.u * 22;
        const cv = h.v * 22;
        const ci = Math.floor(cu);
        const cj = Math.floor(cv);
        if (hash(ci + 40, cj) > 0.86) {
          const ox = ci + 0.3 + 0.4 * hash(ci, cj + 3);
          const oy = cj + 0.3 + 0.4 * hash(ci + 7, cj);
          const rr = 0.12 + 0.12 * hash(ci + 1, cj + 1);
          const dd = Math.hypot(cu - ox, cv - oy) / rr;
          if (dd < 1) base = (cv - oy) / rr > 0.2 ? hx('#fff0c8') : dd > 0.7 ? hx('#5a3010') : hx('#e0a050');
          else if (dd < 1.6 && cv < oy) base = mul3(base, 0.7);
        }
      }
      // the corners and the slice's foot in their own shadow (an occlusion)
      const I = 1 - TW;
      base = mul3(base, 1 - 0.4 * smooth(I - 0.14, I, Math.max(Math.abs(h.u), Math.abs(h.v))));
      let near = 0;
      for (const [ox, oy] of [[0.025, 0], [-0.025, 0], [0, 0.025], [0, -0.025], [0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]]) if (slice(h.u + ox, h.v + oy).h > 0) near++;
      base = mul3(base, 1 - near * 0.085);
      // the slice's warm bounce on the cardboard round it
      if (near > 0 && near < 5) base = add3(base, hx('#ffb040'), 0.05 * near);
      break;
    }
    case 7:
    case 8: {
      const m = h.u;
      if (h.id === 8) {
        // a pepperoni: dark red, its cupped rim darker, a fat-shine in its middle
        const pd = pepDist(h.p[0], h.p[1]);
        base = lerp3(hx('#c42a18'), hx('#5a0c08'), smooth(0.6, 1, pd));
        base = mul3(base, 0.9 + 0.2 * fbm(h.p[0] * 50, h.p[1] * 50, 2));
        specK = 1.5;
        specPow = 70;
      } else if (m === 2) {
        // the crust: golden, browner on its top, flour dust
        base = lerp3(hx('#f2b45a'), hx('#b8682a'), smooth(0.06, 0.16, h.p[2] - FL) * 0.75);
        base = mul3(base, 0.88 + 0.24 * fbm(h.p[0] * 40, h.p[1] * 40, 2));
        // blisters: dark spots baked on its top
        base = lerp3(base, hx('#6a3412'), smooth(0.7, 0.78, fbm(h.p[0] * 26, h.p[1] * 26 + 4, 2)) * smooth(0.1, 0.15, h.p[2] - FL));
        specK = 0.25;
        specPow = 18;
      } else if (m === 3) {
        base = hx('#c8341c');
        specK = 0.6;
      } else {
        // the cheese: melted gold, orange oil pooling in it, a few browned spots
        const oil = fbm(h.p[0] * 11 + 2, h.p[1] * 11, 3);
        base = lerp3(hx('#ffb92a'), hx('#e8741a'), smooth(0.42, 0.68, oil));
        base = lerp3(base, hx('#b85a18'), smooth(0.72, 0.8, fbm(h.p[0] * 20, h.p[1] * 20 + 9, 2)) * 0.6);
        specK = 1;
        specPow = 55;
      }
      break;
    }
    case 9: {
      // the lid's inside: kraft with its long fibres and the liner's flutes pressed through as faint ribs, a ring of
      // grease where the pizza's edge touched it, darker in the fold along the hinge
      base = mul3(KRAFT_IN, 0.84 + 0.14 * fbm(h.u * 28, h.v * 28, 3) + 0.12 * (fbm(h.u * 4, h.v * 90, 2) - 0.5));
      base = mul3(base, 0.94 + 0.08 * smooth(-0.4, 0.5, Math.sin(h.u * 120)));
      {
        const gr = Math.hypot((h.u + 0.15) / 1.05, (h.v - 1.05) / 0.92);
        const ring = smooth(0.06, 0, Math.abs(gr - 1 + 0.08 * (fbm(h.u * 6, h.v * 6, 2) - 0.5)));
        base = lerp3(base, hx('#9a5e2a'), ring * 0.5 * smooth(0.5, 0.62, fbm(h.u * 3 + 1, h.v * 3, 3) + 0.2));
        const blot = smooth(0.62, 0.66, fbm(h.u * 4.5 + 8, h.v * 4.5 + 2, 3));
        base = lerp3(base, hx('#a8682e'), blot * 0.4);
        base = lerp3(base, hx('#7a4418'), smooth(0.66, 0.68, fbm(h.u * 4.5 + 8, h.v * 4.5 + 2, 3)) * smooth(0.7, 0.68, fbm(h.u * 4.5 + 8, h.v * 4.5 + 2, 3)) * 0.5);
      }
      base = mul3(base, 0.55 + 0.45 * smooth(0, 0.22, h.v));
      break;
    }
    default:
      base = RIM;
  }
  // light: the bulb's cool white, the fill in the shade (on the food a warmer bounce off the cardboard)
  const food = h.id === 7 || h.id === 8;
  const fl = food ? FOOD_FILL : FILL_COL;
  const key = food ? KEY * 0.8 : KEY;
  let c: RGB = [
    (base[0] / 255) * (fl[0] * 0.6 + BULB_COL[0] * key * diff * sh),
    (base[1] / 255) * (fl[1] * 0.6 + BULB_COL[1] * key * diff * sh),
    (base[2] / 255) * (fl[2] * 0.6 + BULB_COL[2] * key * diff * sh),
  ];
  if (specK > 0) {
    // the glints are placed by a light a little behind and above the slice (a painter's highlight: they face us)
    const hv = norm([GLINT[0] + view[0], GLINT[1] + view[1], GLINT[2] + view[2]]);
    const nh = Math.max(0, dot(h.n, hv));
    spec = (nh ** specPow + 0.1 * nh ** 10) * specK * sh;
    c = add3(c, BULB_COL, spec * 1.5);
    // a crisp cool rim where the food turns away from us (its edges catch the bulb)
    const fres = (1 - Math.max(0, dot(h.n, view))) ** 3;
    c = add3(c, hx('#dceaff'), fres * (h.u === 2 ? 0.45 : 0.15) * sh);
  }
  if (h.id === 1 || h.id === 2) {
    // the outer walls face the bulb in front of them as well as above: a lift over the kraft
    c = add3(c, mul3(base, 1 / 255), 70);
    // the outer walls' foot: the glass shelf throws the bulb back up onto them, a cool lit band just above the
    // contact, so the wall stands clear of the shelf
    c = add3(c, hx('#b8d4f0'), 0.32 * smooth(0.07, 0.01, h.p[2]) * smooth(0, 0.01, h.p[2]));
  }
  if (h.id === 9) c = frostOver(c, h.u, h.v);
  return c;
}

// ——— the raster: the box traced into the card, with its inks ———

/** Paint the box: traced on a grid ss times finer than the canvas's pixels, its edges inked from that grid's id buffer
 *  (so the inks are as smooth as the painting), then filtered down to the canvas. */
function paintBox(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, ss: number): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const GI = NI * ss;
  const GJ = NJ * ss;
  const col = new Float32Array(GI * GJ * 4);
  const ids = new Uint8Array(GI * GJ);
  /** Trace one sample of the grid into it. */
  const sample = (i: number, j: number): void => {
    const x = (I0 + (i + 0.5) / ss - m.e) / k;
    const y = (J0 + (j + 0.5) / ss - m.f) / k;
    const d = ray(x, y);
    const h = trace(EYE, d);
    if (!h.id) return;
    const c = shadeHit(h, d);
    const q = (j * GI + i) * 4;
    col[q] = c[0];
    col[q + 1] = c[1];
    col[q + 2] = c[2];
    col[q + 3] = 1;
    ids[j * GI + i] = h.id;
  };
  // each pixel's centre traced once (ss odd: the grid's middle sample of the pixel is its centre); the pixel is
  // supersampled only where a neighbour's centre hit another part or a colour far from its own (an edge, the frost's
  // rime, a pepperoni's rim), and filled from its centre elsewhere
  const c0 = (ss - 1) >> 1;
  for (let pj = 0; pj < NJ; pj++) for (let pi = 0; pi < NI; pi++) sample(pi * ss + c0, pj * ss + c0);
  const at = (pi: number, pj: number): number => (pj * ss + c0) * GI + pi * ss + c0;
  const TOL = 36;
  for (let pj = 0; pj < NJ; pj++) {
    for (let pi = 0; pi < NI; pi++) {
      const a = at(pi, pj);
      let edge = false;
      for (let nj = -1; nj <= 1 && !edge; nj++) {
        for (let ni = -1; ni <= 1; ni++) {
          const qi = pi + ni;
          const qj = pj + nj;
          if (qi < 0 || qj < 0 || qi >= NI || qj >= NJ) continue;
          const b = at(qi, qj);
          if (ids[b] !== ids[a]) {
            edge = true;
            break;
          }
          if (ids[a] && (ni === 0 || nj === 0)) {
            const qa = a * 4;
            const qb = b * 4;
            if (Math.abs(col[qa] - col[qb]) > TOL || Math.abs(col[qa + 1] - col[qb + 1]) > TOL || Math.abs(col[qa + 2] - col[qb + 2]) > TOL) {
              edge = true;
              break;
            }
          }
        }
      }
      for (let sj = 0; sj < ss; sj++) {
        for (let si = 0; si < ss; si++) {
          if (si === c0 && sj === c0) continue;
          const i = pi * ss + si;
          const j = pj * ss + sj;
          if (edge) sample(i, j);
          else if (ids[a]) {
            const q = (j * GI + i) * 4;
            col[q] = col[a * 4];
            col[q + 1] = col[a * 4 + 1];
            col[q + 2] = col[a * 4 + 2];
            col[q + 3] = 1;
            ids[j * GI + i] = ids[a];
          }
        }
      }
    }
  }
  // the rims: a cool white line just inside every edge that faces the bulb (up and to the left on the card)
  {
    const rw = Math.max(1, Math.round(4 * k * ss));
    const RL = [-0.42, -0.9];
    const rimC = hx('#eef7ff');
    for (let j = 0; j < GJ; j++) {
      for (let i = 0; i < GI; i++) {
        const id = ids[j * GI + i];
        if (!id) continue;
        let edge = 0;
        for (let st = 1; st <= rw; st++) {
          const ii = Math.round(i + RL[0] * st);
          const jj = Math.round(j + RL[1] * st);
          const o2 = ii < 0 || jj < 0 || ii >= GI || jj >= GJ ? 0 : ids[jj * GI + ii];
          if (group(o2) !== group(id)) {
            edge = 1 - (st - 1) / rw;
            break;
          }
        }
        if (!edge) continue;
        const q = (j * GI + i) * 4;
        const k2 = edge * (id === 7 || id === 8 ? 0.6 : 0.8);
        col[q] += (rimC[0] - col[q]) * k2;
        col[q + 1] += (rimC[1] - col[q + 1]) * k2;
        col[q + 2] += (rimC[2] - col[q + 2]) * k2;
      }
    }
  }
  // the inks: an outline where the box meets nothing, the lid meets the box or the slice meets the floor; a thinner
  // brown crease between the box's faces; a dark red line round each pepperoni
  const ink = new Float32Array(GI * GJ * 4);
  const stamp = (ci: number, cj: number, rad: number, c: RGB): void => {
    const R = Math.ceil(rad);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const ii = ci + x;
        const jj = cj + y;
        if (ii < 0 || jj < 0 || ii >= GI || jj >= GJ) continue;
        const cov = Math.max(0, Math.min(1, rad + 0.5 - Math.hypot(x, y)));
        const q = (jj * GI + ii) * 4;
        if (cov > ink[q + 3]) {
          ink[q] = c[0];
          ink[q + 1] = c[1];
          ink[q + 2] = c[2];
          ink[q + 3] = cov;
        }
      }
    }
  };
  const INKC = hex(INK);
  const CREASE = hx('#2a1508');
  const PEPC = hx('#3a0705');
  const u = k * ss;
  for (let j = 0; j < GJ - 1; j++) {
    for (let i = 0; i < GI - 1; i++) {
      const a0 = ids[j * GI + i];
      for (let e = 0; e < 2; e++) {
        const b0 = e === 0 ? ids[j * GI + i + 1] : ids[(j + 1) * GI + i];
        if (a0 === b0) continue;
        const ga = group(a0);
        const gb = group(b0);
        let w: number;
        let c = INKC;
        if (!ga || !gb) w = 4.6;
        else if (ga !== gb) w = 3.2;
        else if ((a0 === 7 && b0 === 8) || (a0 === 8 && b0 === 7)) {
          w = 0.7;
          c = PEPC;
        } else {
          w = 1.1;
          c = CREASE;
        }
        stamp(i, j, (w * u) / 2, c);
      }
    }
  }
  // composite the inks, then filter the grid down to the canvas's pixels
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const dd = img.data;
  const o = new Float32Array(4);
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sj = 0; sj < ss; sj++) {
        for (let si = 0; si < ss; si++) {
          const q = ((j * ss + sj) * GI + i * ss + si) * 4;
          const al = ink[q + 3];
          const a0 = col[q + 3];
          const aa = al + a0 * (1 - al);
          if (aa <= 0) continue;
          r += ink[q] * al + col[q] * a0 * (1 - al);
          g += ink[q + 1] * al + col[q + 1] * a0 * (1 - al);
          b += ink[q + 2] * al + col[q + 2] * a0 * (1 - al);
          a += aa;
        }
      }
      if (a <= 0) continue;
      put(o, [r / a, g / a, b / a]);
      const q = (j * NI + i) * 4;
      dd[q] = o[0];
      dd[q + 1] = o[1];
      dd[q + 2] = o[2];
      dd[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

/** The pizzeria's print on the box's front wall: a red band, the word and a little chef's hat, printed into the
 *  kraft (multiplied), on the wall's plane (near enough affine at this size). */
function print(ctx: Ctx): void {
  const o = projB([-1, -1, HB]);
  const ex = projB([1, -1, HB]);
  const ey = projB([-1, -1, 0]);
  const PW = 200;
  const PH = 25;
  ctx.save();
  ctx.transform((ex[0] - o[0]) / PW, (ex[1] - o[1]) / PW, (ey[0] - o[0]) / PH, (ey[1] - o[1]) / PH, o[0], o[1]);
  // clipped inside the wall's inks
  ctx.beginPath();
  ctx.rect(4, 2.5, PW - 9, PH - 5);
  ctx.clip();
  // a tomato-red band printed round the box, the pizzeria's name and its chef's hat knocked out of it in cream (a
  // little lighter on the left, where the bulb falls)
  const pg = ctx.createLinearGradient(0, 0, PW, 0);
  pg.addColorStop(0, '#e8442c');
  pg.addColorStop(1, '#a82a1a');
  ctx.fillStyle = pg;
  ctx.fillRect(0, 4.5, PW, PH - 9);
  ctx.fillStyle = '#f8e2b8';
  ctx.font = 'bold 15px "Lilita One", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIZZA  NAPOLI', PW / 2 + 14, PH / 2 + 1);
  // the chef's hat
  ctx.beginPath();
  ctx.arc(24, 10.5, 3.6, 0, TAU);
  ctx.arc(29, 9, 4.2, 0, TAU);
  ctx.arc(34, 10.5, 3.6, 0, TAU);
  ctx.fill();
  ctx.fillRect(23, 11.5, 12, 6);
  ctx.restore();
}

// ——— the fridge and the kitchen ———

/** The fridge in the world's units: its walls at x = ±FW, its mouth (the shelf's front edge, the door's frame) at
 *  y = MOUTH, its ceiling at FTOP; the shelf's trim from MOUTH - TRIM */
const FW = 3;
const MOUTH = 1.35;
const FTOP = 3.4;
const TRIM = 0.12;
/** The shelf's near rail (its lip at y = NEAR, across the card's foot). */
const NEAR = -1.6;
/** The bulb as the fridge's walls and glass see it: in the ceiling's middle-left, so it lights both walls. */
const BULB_W: V3 = [-1.3, -1.6, 3.1];

/** The camera's ray through a point of the card, in the world's units. */
const EYE_W: V3 = [0, -CAM_D * CP, CAM_D * SP];
function rayW(sx: number, sy: number): V3 {
  const a = (sx - CX) / K;
  const b = -(sy - CY) / K;
  return norm([a, CP + b * SP, -SP + b * CP]);
}

/** The mouth's corners on the card (the kitchen is seen through it). */
const MOUTH_PTS = [proj([-FW, MOUTH, 0]), proj([FW, MOUTH, 0]), proj([FW, MOUTH, FTOP]), proj([-FW, MOUTH, FTOP])];
const MOUTH_Y = MOUTH_PTS[0][1];

/** The bulb's light on a point of the fridge (white plastic, glass): lambert with a fall-off. */
function bulbOn(p: V3, n: V3): number {
  const dx = BULB_W[0] - p[0];
  const dy = BULB_W[1] - p[1];
  const dz = BULB_W[2] - p[2];
  const dist = Math.hypot(dx, dy, dz);
  return (Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / dist) * 1) / (1 + ((dist - 2) / 2.4) ** 2);
}

/** A side wall's colour at a point of it (side -1 the left wall, 1 the right). */
function wallCol(pw: V3, side: number): RGB {
  const z = pw[2];
  // the wall's moulding: a shelf rail every 1 up it, a rounded ridge (its top lit, its underside in shadow, a
  // shadow cast on the wall under it), the wall bowing a little between them
  const rz = z - Math.floor(z);
  let nz = 0.18 * (rz - 0.4);
  let ao = 1;
  if (rz > 0.86) nz = 0.9;
  else if (rz > 0.8) nz = -0.7;
  else if (rz > 0.66) ao = 0.22 + 0.78 * smooth(0.8, 0.66, rz);
  const n: V3 = norm([-side, 0, nz]);
  let c: RGB = hx('#e4ecf4');
  // a fine stipple in the plastic, and the moulding's faint vertical draw lines
  c = mul3(c, 0.93 + 0.08 * fbm(pw[1] * 14, z * 14, 2) + 0.03 * Math.sin(pw[1] * 40));
  // the mouth's gasket: a grey rubber band at the wall's front edge, its ridges
  const gas = pw[1] > MOUTH - 0.18;
  if (gas) c = mul3(hx('#566070'), 0.75 + 0.35 * Math.abs(Math.sin((pw[1] - MOUTH) * 70)));
  // the dark where the wall meets the shelf and the ceiling
  ao *= 0.55 + 0.45 * smooth(0, 0.35, z) * smooth(FTOP, FTOP - 0.4, z);
  const lit = Math.min(1.2, bulbOn(pw, n) * 1.7);
  const lv = (0.3 + 1.05 * lit) * ao;
  c = [c[0] * lv * 0.9, c[1] * lv * 0.97, c[2] * lv * 1.07];
  // the rails' top edges: a crisp white line where they catch the bulb
  if (!gas && rz > 0.86 && rz < 0.9) c = add3(c, hx('#ffffff'), 0.6 * lit);
  // the rails inked: a dark line under each and along its top
  if (!gas && ((rz > 0.795 && rz < 0.812) || rz > 0.988)) c = mul3(c, 0.18);
  // condensation: beads on the wall, each with a bright fleck on its top and a dark lower edge
  {
    const gy = pw[1] * 12;
    const gz = z * 12;
    const ci = Math.floor(gy);
    const cj = Math.floor(gz);
    const hb = hash(ci + side * 31, cj);
    if (hb > 0.86 && !gas) {
      const ox = ci + 0.5 + (hash(ci, cj + 9) - 0.5) * 0.4;
      const oz = cj + 0.5 + (hash(ci + 5, cj) - 0.5) * 0.4;
      const rr = 0.18 + 0.16 * hash(ci + 2, cj + 7);
      const dd = Math.hypot(gy - ox, gz - oz) / rr;
      if (dd < 1) {
        const up = (gz - oz) / rr;
        c = mul3(c, dd > 0.8 ? 0.35 : 0.8 + 0.25 * up);
        if (up > 0.35 && dd < 0.7) c = add3(c, hx('#ffffff'), 0.5 * lit + 0.1);
      }
    }
  }
  // frost in the back corners
  const fr = smooth(0.6, 0.64, fbm(pw[1] * 3, z * 3, 4) + smooth(0.2, MOUTH, pw[1]) * 0.25 - z * 0.05);
  c = lerp3(c, mul3(hx('#f0f8ff'), 0.3 + 0.8 * lit), fr * 0.6);
  return c;
}

/** The fridge pixel by pixel: its walls (white plastic, ribbed with the shelves' rails), the glass shelf (the bulb
 *  mirrored in it, the crisper's greens under it) and its trim; the kitchen beyond is left clear (painted under it). */
function fridgePx(x: number, y: number, o: Float32Array): void {
  const d = rayW(x, y);
  const e = EYE_W;
  // the walls
  const tw = d[0] !== 0 ? ((d[0] > 0 ? FW : -FW) - e[0]) / d[0] : -1;
  const ts = d[2] < 0 ? -e[2] / d[2] : -1;
  const pw: V3 = [e[0] + d[0] * tw, e[1] + d[1] * tw, e[2] + d[2] * tw];
  const ps: V3 = [e[0] + d[0] * ts, e[1] + d[1] * ts, 0];
  const wallOk = tw > 0 && pw[1] < MOUTH && pw[2] > 0 && pw[2] < FTOP;
  const shelfOk = ts > 0 && ps[1] < MOUTH && Math.abs(ps[0]) < FW;
  if (wallOk && (!shelfOk || tw < ts)) {
    put(o, wallCol(pw, d[0] > 0 ? 1 : -1));
    return;
  }
  if (shelfOk) {
    if (ps[1] < NEAR) {
      // the shelf's front: the glass's cut edge (a thick, bright sea-green band, its top a white line where it catches
      // the bulb), then the white plastic rail it sits in, lit on its lip and falling away into the dark
      const k = NEAR - ps[1];
      const lit = bulbOn(ps, [0, -0.5, 0.86]);
      let c: RGB;
      if (k < 0.07) {
        const g = lerp3(hx('#5ad2b4'), hx('#1a6a5c'), smooth(0.0, 0.07, k));
        c = mul3(g, 0.5 + 0.9 * lit);
        c = add3(c, hx('#ffffff'), 0.9 * smooth(0.016, 0.004, k) * (0.4 + lit));
        // the glass's inner reflections: brighter flecks along the edge
        c = add3(c, hx('#bff8e8'), 0.35 * smooth(0.6, 0.75, vnoise(ps[0] * 6, 3)) * smooth(0.06, 0.02, k));
      } else if (k < 0.1) {
        c = hx('#04080c');
      } else {
        const top = k < 0.2;
        c = mul3(hx('#dce6f2'), top ? 0.3 + 0.9 * lit : 0.1 + 0.3 * lit);
        if (top) c = add3(c, hx('#ffffff'), 0.55 * smooth(0.13, 0.1, k));
        c = mul3(c, 0.94 + 0.1 * fbm(ps[0] * 8, k * 30, 2));
        const fr = smooth(0.64, 0.7, fbm(ps[0] * 5, ps[1] * 30, 3)) * (top ? 0.8 : 0.3);
        c = lerp3(c, hx('#f2f8ff'), fr * 0.7);
      }
      put(o, c);
      return;
    }
    if (ps[1] > MOUTH - TRIM) {
      // the trim: white plastic, its top edge catching the bulb
      const k = (ps[1] - (MOUTH - TRIM)) / TRIM;
      const lit = bulbOn(ps, [0, -0.3, 0.95]);
      const c = mul3(hx('#d8e4f0'), 0.22 + 0.7 * lit * (k < 0.3 ? 1.5 : 1));
      put(o, c);
      return;
    }
    // the glass, a slab: through it, the crisper drawer's frosted white lid below (dim, its ribs), tinted sea-green by
    // the glass; on it the bulb's hot streak and the box mirrored, strongest where we see it at a glancing angle
    const graze = 1 - Math.abs(d[2]);
    const fres = 0.12 + 0.6 * graze ** 4;
    const under = bulbOn([ps[0], ps[1], -0.35], [0, -0.2, 0.98]) * 0.42;
    // the bulb's pool on the glass: a crisp-edged oval of cool light round the box's foot, thrown forward and left
    const pool = smooth(1.08, 0.94, Math.hypot((ps[0] + 0.35) / 2.45, (ps[1] + 0.35) / 1.55) + 0.05 * (fbm(ps[0] * 2, ps[1] * 2, 2) - 0.5));
    let c: RGB = mul3(hx('#9ab4c4'), 0.06 + under);
    // the crisper's lid: ribs across it, its front lip
    const rib = ((ps[1] * 3.2) % 1 + 1) % 1;
    c = mul3(c, rib < 0.1 ? 0.7 : rib < 0.16 ? 1.15 : 1);
    c = mul3(c, 0.9 + 0.2 * fbm(ps[0] * 3, ps[1] * 3, 3));
    c = lerp3(c, hx('#06181c'), 0.55);
    c = add3(c, hx('#a8d0f0'), 0.42 * pool * (0.55 + 0.45 * smooth(1.6, -0.6, ps[1])));
    // the glass's own sheen: the bulb's streak towards us
    const r: V3 = [d[0], d[1], -d[2]];
    const tb = norm([BULB_W[0] - ps[0], BULB_W[1] - ps[1], BULB_W[2] - ps[2]]);
    const sp = Math.max(0, dot(r, tb));
    c = add3(c, hx('#dff0ff'), sp ** 90 * 2.2 + sp ** 14 * 0.6 + sp ** 3 * 0.08);
    // the box mirrored in the glass: crisp, fading with the distance below its foot
    {
      const ro = toBox(ps);
      const rd = toBox(r);
      const hb = trace([ro[0], ro[1], 0.0001], rd);
      if (hb.id) {
        const away = hb.p[2];
        // darker than the box and tinted by the glass, fading fast with the height mirrored (so it reads as a
        // reflection under a dark contact, not as more box)
        const k = (0.15 * fres + 0.42) * (1 - 0.9 * smooth(0.0, 0.7, away));
        c = lerp3(c, mul3(lerp3(shadeHit(hb, rd), hx('#2a6a66'), 0.25), 0.8), k);
      }
      // the walls mirrored in it towards the sides: their lit rails as streaks in the glass
      if (!hb.id || hb.p[2] > 0.45) {
        const tr = r[0] !== 0 ? ((r[0] > 0 ? FW : -FW) - ps[0]) / r[0] : -1;
        const pr: V3 = [ps[0] + r[0] * tr, ps[1] + r[1] * tr, r[2] * tr];
        if (tr > 0 && pr[1] < MOUTH && pr[2] < FTOP) c = lerp3(c, wallCol(pr, r[0] > 0 ? 1 : -1), 0.3 * fres + 0.12);
      }
    }
    // hard sheens across the glass: two crisp bands of the bulb's light, as a painter puts them on a pane
    {
      const u = ps[0] + 0.9 * ps[1];
      const band = (smooth(-2.62, -2.6, u) - smooth(-2.32, -2.3, u)) * 0.13 + (smooth(-2.18, -2.16, u) - smooth(-2.1, -2.08, u)) * 0.09;
      c = add3(c, hx('#d8ecff'), band * smooth(0.6, -0.4, ps[1]));
    }
    // smudges and fine scratches on the glass, catching the bulb
    c = add3(c, hx('#b8d8f0'), 0.06 * smooth(0.6, 0.8, fbm(ps[0] * 1.6, ps[1] * 1.6, 3)) * (0.3 + sp));
    // frost along the glass's edges
    c = add3(c, hx('#a8c8e0'), 0.16 * smooth(FW - 0.35, FW, Math.abs(ps[0])) * (0.6 + 0.4 * fbm(ps[0] * 9, ps[1] * 9, 3)));
    put(o, c);
    return;
  }
  // the kitchen: left clear
  o[3] = 0;
}

/** The kitchen's furniture on the card: its cupboard doors (raised panels) and the oven's door, [x, y, w, h]. */
const DOORS: [number, number, number, number][] = [
  [376, 4, 54, 58],
  [434, 4, 54, 58],
  [376, 102, 54, 44],
  [434, 102, 54, 44],
];
const OVEN: [number, number, number, number] = [92, 108, 74, 40];
const WIN: [number, number, number, number] = [92, 6, 74, 74];
/** The counters' tops (y) and their spans. */
const COUNTERS: [number, number, number][] = [
  [60, 200, 100],
  [366, 498, 96],
];

/** A raised-panel door at a point: its frame, its bevels lit by the moon from the left, its panel; null off it. */
function doorPx(x: number, y: number, d: [number, number, number, number]): RGB | null {
  const [x0, y0, w0, h0] = d;
  const u = x - x0;
  const v = y - y0;
  if (u < 0 || v < 0 || u > w0 || v > h0) return null;
  const e = Math.min(u, v, w0 - u, h0 - v);
  let c: RGB = hx('#17264a');
  // the grain, running down the door
  c = mul3(c, 0.88 + 0.2 * fbm(x * 0.35, y * 0.03, 3));
  if (e < 1.2) return hx('#03060f');
  if (e > 5 && e < 8.5) {
    // the bevel: which edge is nearest says which way it faces
    const facing = e === u || e === v ? 1 : -1;
    c = mul3(c, facing > 0 ? 1.9 : 0.45);
    if (facing > 0 && e < 6.2) c = hx('#7a9ad8');
  } else if (e >= 8.5) {
    c = mul3(c, 1.12);
  }
  // the moon from the window on the left: the doors nearer it a little lighter
  c = mul3(c, 1 + 0.12 * smooth(520, 360, x));
  return c;
}

/** The kitchen through the door, pixel by pixel: a blue-dark wall, the window (a moonlit sky over the rooftops, a
 *  few warm windows in them), the counters and the cupboards, the oven. */
function kitchenPx(x: number, y: number, o: Float32Array): void {
  let c: RGB = lerp3(hx('#0c1834'), hx('#060c20'), smooth(0, MOUTH_Y, y));
  // the wall's tiles behind the counter, faint
  if (y > 84 && y < 100) {
    const t = (Math.abs(((x % 12) + 12) % 12 - 6) < 0.6 || Math.abs(((y - 84) % 8) - 4) < 0.5) ? 0.8 : 1.05;
    c = mul3(c, t);
  }
  c = mul3(c, 0.9 + 0.16 * fbm(x * 0.04, y * 0.04, 3));
  // the window
  const [wx, wy, ww, wh] = WIN;
  if (x > wx && x < wx + ww && y > wy && y < wy + wh) {
    const sky = lerp3(hx('#2450a8'), hx('#4a80d0'), (y - wy) / wh);
    c = sky;
    // the moon and its halo
    const md = Math.hypot(x - (wx + 50), y - (wy + 22));
    c = add3(c, hx('#9ab8ff'), 0.6 * Math.exp(-((md / 20) ** 2)));
    if (md < 9) c = lerp3(hx('#fafcff'), hx('#d8e4f8'), smooth(3, 9, md) * (x > wx + 50 ? 1 : 0.4));
    // stars
    if (hash(Math.floor(x), Math.floor(y)) > 0.992 && y < wy + 40) c = add3(c, hx('#ffffff'), 0.6);
    // the rooftops, a chimney, a few lit windows
    const roof = y > wy + 52 - (x > wx + 26 && x < wx + 42 ? 10 - Math.abs(x - wx - 34) : 0) - (x > wx + 56 && x < wx + 62 ? 8 : 0);
    if (roof) {
      c = hx('#0a1430');
      const lx = Math.floor((x - wx) / 7);
      const ly = Math.floor((y - wy - 56) / 6);
      if (ly >= 0 && hash(lx, ly) > 0.8 && (x - wx) % 7 > 2 && (y - wy - 56) % 6 > 2) c = hx('#ffb44a');
    }
  }
  // the oven: its dark glass door (the kitchen mirrored dimly), its handle lit by the moon
  const [ox, oy, ow, oh] = OVEN;
  if (x > ox && x < ox + ow && y > oy && y < oy + oh) {
    c = hx('#10182c');
    if (x > ox + 8 && x < ox + ow - 8 && y > oy + 12 && y < oy + oh - 4) c = lerp3(hx('#04060e'), hx('#1a2a50'), smooth(oy + 12, oy + oh, y) * 0.3 + 0.2 * smooth(0.5, 0.7, fbm(x * 0.1, y * 0.1, 2)));
    if (y > oy + 6 && y < oy + 9 && x > ox + 10 && x < ox + ow - 10) c = hx('#8aa8e0');
  }
  for (const d of DOORS) {
    const dc = doorPx(x, y, d);
    if (dc) c = dc;
  }
  // the counters: a lit front edge, the top's thickness
  for (const [x0, x1, cy] of COUNTERS) {
    if (x > x0 && x < x1 && y > cy && y < cy + 6) c = y < cy + 1.5 ? hx('#9ab4e8') : hx('#1c2c54');
  }
  put(o, c);
}

function kitchen(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: MOUTH_Y + 2 }, kitchenPx, 2);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  // the window's frame and mullions, its sill lit by the moon
  const [wx, wy, ww, wh] = WIN;
  ctx.lineWidth = 4;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();
  ctx.fillStyle = '#1e3264';
  ctx.fillRect(wx - 6, wy + wh + 1, ww + 12, 5);
  ctx.fillStyle = rgba('#b4ccff', 0.7);
  ctx.fillRect(wx - 6, wy + wh + 1, ww + 12, 1.2);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wx - 6, wy + wh + 1, ww + 12, 5);
  // the moon's light through the window, falling across the counter
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#7a9cff', 0.08);
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.lineTo(wx + ww + 30, 100);
  ctx.lineTo(wx + 22, 100);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // the oven's outline and its clock at 12:00
  const [ox, oy, ow, oh] = OVEN;
  ctx.lineWidth = 2;
  ctx.strokeRect(ox, oy, ow, oh);
  ctx.fillStyle = '#03060e';
  ctx.fillRect(ox + ow / 2 - 17, oy - 15, 34, 13);
  ctx.strokeRect(ox + ow / 2 - 17, oy - 15, 34, 13);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cg = ctx.createRadialGradient(ox + ow / 2, oy - 8, 4, ox + ow / 2, oy - 8, 30);
  cg.addColorStop(0, rgba('#3ac89a', 0.3));
  cg.addColorStop(1, rgba('#3ac89a', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(ox + ow / 2 - 30, oy - 38, 60, 60);
  ctx.restore();
  ctx.fillStyle = '#6af0c0';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('12:00', ox + ow / 2, oy - 5);
  // the cupboards' knobs, moonlit
  for (const [x0, y0, w0, h0] of DOORS) {
    const kx = x0 + (x0 < 430 ? w0 - 7 : 7);
    const ky = y0 + (y0 < 60 ? h0 - 9 : 8);
    ctx.fillStyle = '#8aa8e0';
    ctx.beginPath();
    ctx.arc(kx, ky, 2.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ——— the other leftovers on the shelf ———

/** A jar or a bottle on the shelf: where it stands (world x, y), its radius and height (world units), its outline
 *  (its radius at a height, 0 … 1 up it, as a share of the radius) and its material (its colour at a point: across
 *  it -1 … 1, up it 0 … 1; null leaves it clear). */
interface Vessel {
  at: [number, number];
  r: number;
  h: number;
  prof: (t: number) => number;
  mat: (nx: number, t: number, x: number, y: number) => RGB | null;
  /** Its lid's colour (the cap's top, an ellipse). */
  cap: string;
  /** How strongly the bulb reaches it (the shelf's far ends are dimmer than the box). */
  lit: number;
}

/** The vessel on the card: its foot's centre, its top's centre, its radius there, the ellipses' squash. */
function vesselFrame(v: Vessel): { bx: number; by: number; ty: number; rs: number; sq: number } {
  const [bx, by] = proj([v.at[0], v.at[1], 0]);
  const [, ty] = proj([v.at[0], v.at[1], v.h]);
  const d = CAM_D + v.at[1] * CP;
  return { bx, by, ty, rs: (K * v.r) / d, sq: 0.42 };
}

function vessel(ctx: Ctx, v: Vessel): void {
  const f = vesselFrame(v);
  const top = f.ty - f.rs * f.sq;
  const bot = f.by + f.rs * f.sq;
  const LS = norm([-0.55, 0.45, 0.7]);
  pixels(
    ctx,
    { x: f.bx - f.rs - 2, y: top - 2, w: f.rs * 2 + 4, h: bot - top + 4 },
    (x, y, o) => {
      const t = (f.by - y) / (f.by - f.ty);
      const hw = f.rs * v.prof(Math.max(0, Math.min(1, t)));
      const dx = (x - f.bx) / hw;
      if (Math.abs(dx) >= 1) return;
      const bottomY = f.by + f.rs * f.sq * Math.sqrt(1 - dx * dx);
      const capY = f.ty - f.rs * v.prof(1) * f.sq * Math.sqrt(1 - dx * dx);
      if (y > bottomY || y < capY) return;
      const onCap = y < f.ty + f.rs * v.prof(1) * f.sq * Math.sqrt(1 - dx * dx) && t > 0.9;
      const nz = Math.sqrt(1 - dx * dx);
      let c: RGB | null;
      if (onCap) {
        c = mul3(hx(v.cap), 0.9 + 0.3 * (0.5 - (y - capY) / (f.rs * f.sq * 2 + 1)));
        // the lid's lit lip on the bulb's side
        if (y - capY < 2.2 && dx < 0.2) c = add3(c, hx('#ffffff'), 0.55);
      } else {
        c = v.mat(dx, t, x, y);
      }
      if (!c) return;
      const lam = Math.max(0, dx * LS[0] + 0.2 * LS[1] + nz * LS[2]);
      const lv = (0.22 + 0.95 * lam) * v.lit;
      c = [c[0] * lv * 0.92, c[1] * lv * 0.98, c[2] * lv * 1.06];
      // the glass: darker through its thick edges, a hard specular streak and a lit rim on the bulb's side, a cool
      // rim on the far side
      c = mul3(c, (1 - 0.45 * smooth(0.7, 1, Math.abs(dx))) * (1 - 0.4 * smooth(0.05, 0.95, dx)));
      c = add3(c, hx('#ffffff'), smooth(0.1, 0.03, Math.abs(dx + 0.5)) * 2.2 * v.lit + smooth(0.05, 0, Math.abs(dx - 0.68)) * 0.35);
      c = add3(c, hx('#ffffff'), smooth(0.035, 0.015, Math.abs(dx + 0.36)) * 0.6 * v.lit);
      c = add3(c, hx('#dceaff'), smooth(-0.8, -0.93, dx) * 1.5 * v.lit);
      c = add3(c, hx('#6a8acc'), smooth(0.85, 1, dx) * 0.45);
      // the foot's dark underside, where the glass shelf presses
      c = mul3(c, 1 - 0.5 * smooth(0.08, 0.0, t));
      put(o, c);
    },
    2,
  );
  // its ink
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const y = f.by - t * (f.by - f.ty);
    const x = f.bx - f.rs * v.prof(t);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.ellipse(f.bx, f.ty, f.rs * v.prof(1), f.rs * v.prof(1) * f.sq, 0, Math.PI, 0);
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    ctx.lineTo(f.bx + f.rs * v.prof(t), f.by - t * (f.by - f.ty));
  }
  ctx.ellipse(f.bx, f.by, f.rs * v.prof(0), f.rs * v.prof(0) * f.sq, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

const VESSELS: Vessel[] = [
  // a jar of pickles at the back on the right
  {
    at: [1.55, 1.25],
    r: 0.36,
    h: 0.74,
    prof: (t) => (t < 0.85 ? 1 : 1 - 0.12 * smooth(0.85, 1, t)),
    mat: (nx, t, x, y) => {
      if (t > 0.88) return hx('#1c2a22');
      // three pickles standing in the brine, bumpy, a dill sprig's dark threads
      const brine = lerp3(hx('#a8b844'), hx('#dcd070'), 0.5 + 0.5 * nx);
      let c = brine;
      for (const [px, pw, top] of [[-0.5, 0.34, 0.8], [0.12, 0.36, 0.86], [0.66, 0.28, 0.72]]) {
        const u = (nx - px) / pw;
        const capT = top - 0.08 * (1 - Math.sqrt(Math.max(0, 1 - u * u)));
        if (Math.abs(u) < 1 && t < capT && t > 0.04) {
          const sh = Math.sqrt(1 - u * u);
          c = lerp3(hx('#1e3a10'), hx('#6aa22c'), sh * (0.7 + 0.3 * -u));
          if (hash(Math.floor(x * 0.5), Math.floor(y * 0.5)) > 0.9) c = mul3(c, 1.35);
          c = mul3(c, 0.85 + 0.3 * smooth(0.5, 0.8, vnoise(x * 0.7, y * 0.4)));
        }
      }
      return c;
    },
    cap: '#c89a3a',
    lit: 0.62,
  },
  // a milk bottle on the left, by the wall and nearer the bulb: milk-white glass, a blue band, a foil cap
  {
    at: [-2.45, -0.55],
    r: 0.27,
    h: 0.95,
    prof: (t) => (t < 0.55 ? 1 : t < 0.86 ? 1 - 0.48 * smooth(0.55, 0.86, t) : 0.52),
    mat: (nx, t) => {
      if (t > 0.86) return hx('#cfd6de');
      let c: RGB = t < 0.8 ? hx('#f4f6f8') : hx('#c8d4e0');
      if (t > 0.26 && t < 0.42) c = hx('#2a62c8');
      if (t > 0.3 && t < 0.38 && Math.abs(nx) < 0.45) c = hx('#f4f6f8');
      return c;
    },
    cap: '#d8dee6',
    lit: 0.7,
  },

];

/** Contact shadows of the leftovers on the glass. */
function vesselShadows(ctx: Ctx): void {
  for (const v of VESSELS) {
    const f = vesselFrame(v);
    L.contact(ctx, f.bx + 2, f.by + 1, f.rs * 1.15, f.rs * 0.42, 0.9);
  }
}

/** The bulb's light falling on the box: a crisp-edged shaft from up on the left, faint (it marks the light, it isn't
 *  a fog). */
function beamOn(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(120, -10, 300, 250);
  g.addColorStop(0, rgba('#dceaff', 0.12));
  g.addColorStop(0.7, rgba('#dceaff', 0.07));
  g.addColorStop(1, rgba('#dceaff', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(60, -4);
  ctx.lineTo(200, -4);
  ctx.lineTo(440, 262);
  ctx.lineTo(150, 268);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function fridge(ctx: Ctx): void {
  kitchen(ctx);
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, fridgePx);
  L.surround(ctx, 0.62);
  beamOn(ctx);
  L.bloom(ctx, 0.2, 160);
}

/** The box's footprint on the glass, a little larger and thrown back from the bulb: a hard, dark contact. */
function footprint(ctx: Ctx): void {
  const pts = ([[-1.05, -1.04], [1.04, -1.05], [1.1, 1.12], [-1.04, 1.1]] as [number, number][]).map(([x, y]) => projB([x + 0.05, y + 0.06, 0]));
  ctx.save();
  ctx.fillStyle = rgba('#01030a', 0.85);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The box's and the jar's cast shadows on the glass, thrown back and right, away from the bulb: soft-edged, so the
 *  pool reads as light falling past them. */
function castShadows(ctx: Ctx): void {
  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.fillStyle = rgba('#01040c', 0.5);
  // the box and its raised lid, thrown back across the glass
  const pts = ([[-1, -1, 0], [1, -1, 0], [1.9, 0.2, 0], [2.6, 2.4, 0], [0.9, 2.6, 0], [-1, 1, 0]] as V3[]).map((p) => projB(p));
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  // the vessels', long and thin
  for (const v of VESSELS) {
    const f = vesselFrame(v);
    ctx.beginPath();
    ctx.ellipse(f.bx + f.rs * 1.1, f.by - f.rs * 0.35, f.rs * 1.6, f.rs * 0.5, -0.25, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function boxLayer(ctx: Ctx): void {
  castShadows(ctx);
  vesselShadows(ctx);
  footprint(ctx);
  for (const v of VESSELS) if (v.at[1] > 0) vessel(ctx, v);
  // the box's contact: tight under its front corner and along its front, where it presses on the glass
  {
    const [fx, fy] = projB([-1, -1, 0]);
    const [rx, ry] = projB([1, -1, 0]);
    L.contact(ctx, (fx + rx) / 2, (fy + ry) / 2, Math.hypot(rx - fx, ry - fy) * 0.5, 2.5, 0.8);
    L.contact(ctx, fx + 4, fy + 1, 22, 4, 1);
  }
  paintBox(ctx, { x: 150, y: 16, w: 270, h: 270 }, 3);
  print(ctx);
  // where the box's front meets the glass: the glass's lit lip right under the wall's ink, so the wall stands on it
  {
    const a0 = projB([-1, -1, 0]);
    const a1 = projB([1, -1, 0]);
    const b1 = projB([-1, 1, 0]);
    ctx.save();
    ctx.strokeStyle = rgba('#cfeaff', 0.75);
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b1[0] - 2.5, b1[1] + 2.6);
    ctx.lineTo(a0[0] - 1.5, a0[1] + 3.2);
    ctx.lineTo(a1[0] - 3, a1[1] + 3);
    ctx.stroke();
    ctx.restore();
  }
  for (const v of VESSELS) if (v.at[1] <= 0) vessel(ctx, v);
}

export const LEFTOVERS_CARD: CardSceneSpec = {
  id: 'leftovers',
  frame: 'window',
  motion: 'still',
  focus: { x: 288, y: 150, r: 108 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'fridge', draw: (ctx) => fridge(ctx) },
    { id: 'box', draw: (ctx) => boxLayer(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.35, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.45),
};

registerCardScene(LEFTOVERS_CARD);

