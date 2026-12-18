// Combo Chef's card (Common: a still; Common batch 3, the gate's CC3, the flip; rebuilt in Common batch 5 round the
// pan). The card makes a combo last longer and pay more, so the picture is a chef's combo: a big hammered copper sauté
// pan over a ring of blue gas flame has tossed a stack of five pizzas (five kinds) high, and they hang at the top of the
// toss in a fanned arc, each a little higher than the last. No foot, and no hand: the pan's long iron handle runs out
// of the frame.
//
// Lit with the kit's lighting pass (keyLight): the one light is the burner's ring of blue flame under the pan. It rims
// the pizzas from below (bluer and stronger the lower they hang) and lights the copper's foot blue; the copper mirrors
// the kitchen (a warm band from the hood's lamp far off, the steel's cool band at the horizon, the flame under it), and
// the pan's tin lining mirrors the pizzas over it, warm. The kitchen round it is a navy dark: brushed-steel panels, a
// rail of utensils on its hooks at the top left, no tiles, counter or worktop.
//
// Far to near: the dark kitchen (its steel panels, the rail and its utensils); the burner and its back flames; the pan
// (ray-marched pixel by pixel as a solid of revolution: its hammered copper wall, its rolled rim, its tin lining, its
// iron handle and rivets, every edge inked from an id buffer); the burner's front flames licking up its copper; the
// toss's swoosh; the five pizzas, lowest first; the crumbs and basil flicked off them. All still (a Common has no
// motion: the shop's pop on buy is shared code).
//
// Scale: the pan's rim is about 330 across (over half the frame), centred under the stack; the pan and the stack stand
// about 80% of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0c16';

type V3 = [number, number, number];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// ——— the camera and the pan ———

/** The camera: it looks at the pan from in front and a little above (PIT), CAM_D away, K its scale on the card. */
const PIT = (22 * Math.PI) / 180;
const CAM_D = 7;
const K = 1000;
const CX = 292;
const CY = 230;
const CP = Math.cos(PIT);
const SP = Math.sin(PIT);

/** The pan in its own units: its rim's radius 1, its floor's radius PB, its depth PD, the copper's thickness TH, the
 *  rolled rim's radius RR. It is tipped up a little to its right (the toss): TIP_Y about the y axis, TIP_X about x. */
const PB = 0.8;
const PD = 0.3;
const TH = 0.035;
const RR = 0.04;
const TIP_Y = (-7 * Math.PI) / 180;
const TIP_X = (-4 * Math.PI) / 180;
const cY = Math.cos(TIP_Y);
const sY = Math.sin(TIP_Y);
const cX = Math.cos(TIP_X);
const sX = Math.sin(TIP_X);
/** The pan's units to the world's (z up, y away from us). */
function toWorld(p: V3): V3 {
  // about y, then about x
  const x1 = p[0] * cY + p[2] * sY;
  const z1 = -p[0] * sY + p[2] * cY;
  return [x1, p[1] * cX - z1 * sX, p[1] * sX + z1 * cX];
}
function toPan(p: V3): V3 {
  const y1 = p[1] * cX + p[2] * sX;
  const z1 = -p[1] * sX + p[2] * cX;
  return [p[0] * cY - z1 * sY, y1, p[0] * sY + z1 * cY];
}

/** A world point on the card. */
function proj(p: V3): Pt {
  const d = CAM_D + p[1] * CP - p[2] * SP;
  return [CX + (K * p[0]) / d, CY - (K * (p[1] * SP + p[2] * CP)) / d];
}
const projP = (p: V3): Pt => proj(toWorld(p));
/** The camera, and its ray through a point of the card (the world's units). */
const EYE: V3 = [0, -CAM_D * CP, CAM_D * SP];
function ray(sx: number, sy: number): V3 {
  const a = (sx - CX) / K;
  const b = -(sy - CY) / K;
  return norm([a, CP + b * SP, -SP + b * CP]);
}

/** The handle: from the pan's left side out of the frame, low to high (pan units), its radius. */
const HA: V3 = [-1.0, -0.05, PD * 0.72];
const HB_: V3 = [-3.6, -0.55, PD + 0.62];
const HR = 0.15;

/** The 2D distance from (q, z) to a segment. */
function seg2(q: number, z: number, aq: number, az: number, bq: number, bz: number): number {
  const eq = bq - aq;
  const ez = bz - az;
  const t = Math.max(0, Math.min(1, ((q - aq) * eq + (z - az) * ez) / (eq * eq + ez * ez)));
  return Math.hypot(q - aq - eq * t, z - az - ez * t);
}
function seg3(p: V3, a: V3, b: V3): number {
  const e: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] + (p[2] - a[2]) * e[2]) / dot(e, e)));
  return Math.hypot(p[0] - a[0] - e[0] * t, p[1] - a[1] - e[1] * t, p[2] - a[2] - e[2] * t);
}

/** The pan's parts' distances at a point (pan units): the wall, the floor, the rim, the handle (a tapering bar), the
 *  rivets. */
const RIVETS: V3[] = [
  [-1.02, -0.2, PD * 0.62],
  [-1.04, 0.12, PD * 0.62],
];
function parts(p: V3): [number, number, number, number, number] {
  const q = Math.hypot(p[0], p[1]);
  const wall = seg2(q, p[2], PB, 0, 1, PD) - TH / 2;
  const floor = seg2(q, p[2], 0, 0, PB, 0) - TH / 2;
  const rim = Math.hypot(q - 1 - RR * 0.35, p[2] - PD) - RR;
  // the handle: a flattened bar, thicker towards its end
  const hs = seg3(p, HA, HB_);
  const handle = hs - HR * (0.85 + 0.35 * Math.min(1, Math.max(0, (-p[0] - 1) / 2.6)));
  let riv = 9;
  for (const r of RIVETS) riv = Math.min(riv, Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) - 0.045);
  return [wall, floor, rim, handle, riv];
}
function sdf(p: V3): number {
  const [a, b, c, d, e] = parts(p);
  return Math.min(a, b, c, d, e);
}

/** What a ray hits: the part (0 nothing, 1 copper outside, 2 tin inside, 3 the rim, 4 the handle, 5 a rivet), the point
 *  and normal in the pan's units. */
interface Hit {
  id: number;
  p: V3;
  n: V3;
}
function march(o: V3, d: V3): Hit {
  let t = 3.5;
  for (let i = 0; i < 110; i++) {
    const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const s = sdf(p);
    if (s < 0.0012) {
      const e = 0.0015;
      const n = norm([
        sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]),
        sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]),
        sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e]),
      ]);
      const [w, f, r, h, rv] = parts(p);
      const m = Math.min(w, f, r, h, rv);
      let id = 1;
      if (m === rv) id = 5;
      else if (m === h) id = 4;
      else if (m === r) id = 3;
      else if (m === f) id = p[2] > 0 ? 2 : 1;
      else {
        // the wall: its inside faces the axis and up, its outside away and down
        const q = Math.hypot(p[0], p[1]);
        const out = (q - PB) * PD - (p[2] - 0) * (1 - PB);
        id = out > 0 ? 1 : 2;
      }
      return { id, p, n };
    }
    t += s * 0.9;
    if (t > 14) break;
  }
  return { id: 0, p: [0, 0, 0], n: [0, 0, 1] };
}

// ——— the light ———

/** The burner's ring of flame under the pan (world units): its centre and radius. */
const RING_Z = -0.2;
const RING_R = 0.62;
const RING_C: V3 = [0.04, 0, RING_Z];
const RING_CARD = proj(RING_C);

/** The one light: the ring of blue flame. */
const L = keyLight({ x: RING_CARD[0], y: RING_CARD[1] - 10, col: '#3c8cff', reach: 300, dark: '#050814', fill: '#2a2440', hot: '#e8f8ff', rimCol: '#a8dcff' });

/** What the metal mirrors, by direction (world units): the dark kitchen, the steel's cool band at the horizon, the hood
 *  lamp's warm band high on the left, the pizzas' warm undersides up on the right, the flame's blue below. */
function env(r: V3, rough: number, flame = 1): RGB {
  let c: RGB = [8, 10, 22];
  // the flame far below, the dark hob round it
  c = add3(c, hex('#3a7cff'), 1.2 * flame * smooth(-0.45, -0.85, r[2]));
  c = add3(c, hex('#d8f4ff'), 0.6 * flame * smooth(-0.75, -0.95, r[2]) * (1 - rough));
  // the room's light: the extractor's strip light, a band high on the steel
  c = add3(c, hex('#b8cff0'), 0.75 * Math.exp(-(((r[2] - 0.38) / (0.05 + rough * 0.08)) ** 2)) * smooth(-0.6, 0.2, r[1]));
  // the hood's lamp: a warm spot high up on the left
  const hood = Math.max(0, dot(r, norm([-0.55, 0.45, 0.7])));
  c = add3(c, hex('#ffb070'), 1.3 * hood ** (30 - rough * 22));
  // the pizzas over the pan, up and to the right: a broad warm glow
  const pz = Math.max(0, dot(r, norm([0.25, 0.35, 0.9])));
  c = add3(c, hex('#ff9a40'), 1.2 * pz ** 4);
  return c;
}

/** The flame's own light on a point (pan units in, world out): from the nearest part of the ring below. */
function flameOn(pw: V3, n: V3): number {
  const a = Math.atan2(pw[1] - RING_C[1], pw[0] - RING_C[0]);
  const rp: V3 = [RING_C[0] + Math.cos(a) * RING_R, RING_C[1] + Math.sin(a) * RING_R, RING_Z + 0.12];
  const d: V3 = [rp[0] - pw[0], rp[1] - pw[1], rp[2] - pw[2]];
  const l = Math.hypot(d[0], d[1], d[2]);
  return (Math.max(0, (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / l) * 0.35) / (0.12 + l * l);
}

const COPPER: RGB = [1, 0.56, 0.34];

function shade(h: Hit, dW: V3): RGB {
  const pw = toWorld(h.p);
  let n = toWorld(h.n);
  const view: V3 = [-dW[0], -dW[1], -dW[2]];
  let c: RGB;
  if (h.id === 1 || h.id === 3) {
    // copper, hammered: dimples bend the normal, so the reflections break up into facets
    const n0 = n;
    let dimple = 0.5;
    if (h.id === 1) {
      const ang = Math.atan2(h.p[1], h.p[0]);
      const u = ang * 9;
      const v = h.p[2] * 30;
      const e = 0.08;
      const bu = vnoise(u + e, v) - vnoise(u - e, v);
      const bv = vnoise(u, v + e) - vnoise(u, v - e);
      n = norm([n[0] + bu * 1.3 * -Math.sin(ang), n[1] + bu * 1.3 * Math.cos(ang), n[2] + bv * 1.3]);
      dimple = vnoise(u, v);
    }
    const nv = Math.max(0, dot(n, view));
    const r: V3 = [2 * nv * n[0] - view[0], 2 * nv * n[1] - view[1], 2 * nv * n[2] - view[2]];
    // (its mirror leans up: it shows the room and the hood's lamp, the flame only along its foot)
    const e = env(norm([r[0], r[1], r[2] + 0.75]), 0.15, 0.3);
    const fres = 0.25 + 0.75 * (1 - nv) ** 4;
    c = [e[0] * COPPER[0] * 2.1, e[1] * COPPER[1] * 2.1, e[2] * COPPER[2] * 2.1];
    c = add3(c, e, fres * 0.3);
    // the copper's own warm body in the dark, deepest where it turns away from us; a hammered sparkle where a facet
    // catches the hood lamp; its foot lit blue by the flame (on the smooth wall, so the blue doesn't mottle)
    c = add3(c, hex('#c05418'), 0.35 + 0.45 * nv);
    const hood = Math.max(0, dot(n, norm(add3(view, norm([-0.55, 0.45, 0.7]), 1))));
    c = add3(c, hex('#ffe0b8'), 1.1 * hood ** 40);
    // each dent's own shading: a lit lip and a dark cup, so the hammering reads at a glance
    c = mul3(c, 0.55 + 0.9 * dimple);
    c = add3(c, hex('#ff9a50'), 0.35 * smooth(0.62, 0.8, dimple));
    c = add3(c, hex('#4a8cff'), flameOn(pw, n0) * 0.6);
    if (h.id === 3) c = add3(c, hex('#ffd8b0'), 0.25 * smooth(0.2, 0.8, n[2]));
  } else if (h.id === 2) {
    // the tin lining: a soft, silvery mirror (the pizzas over it warm, the room's band near the rim), a little grey of
    // its own, the flame's blue at its foot where the copper shows through its edge
    const nv = Math.max(0, dot(n, view));
    const r: V3 = [2 * nv * n[0] - view[0], 2 * nv * n[1] - view[1], 2 * nv * n[2] - view[2]];
    const e = env(r, 0.55);
    c = mul3(e, 0.9);
    c = add3(c, hex('#5a5650'), 0.6);
    c = mul3(c, 0.85 + 0.25 * fbm(h.p[0] * 6, h.p[1] * 6, 3));
    const q = Math.hypot(h.p[0], h.p[1]);
    if (h.p[2] > TH) {
      // the far wall: the room's strip light mirrored in a crisp band just under the rim, warmer to the right (the
      // pizzas over it)
      const band = smooth(0.62, 0.66, h.p[2] / PD) * (1 - smooth(0.8, 0.84, h.p[2] / PD)) * smooth(-0.2, 0.3, h.p[1]);
      c = add3(c, lerp3(hex('#dceaff'), hex('#ffd0a0'), smooth(-0.4, 0.7, h.p[0])), 1.1 * band);
    } else {
      // the floor: the lowest pizza mirrored in the tin, a warm oval with a crisp edge, its crust's rim and a glint
      const ex = (h.p[0] - 0.02) / 0.5;
      const ey = (h.p[1] - 0.18) / 0.36;
      const er = Math.hypot(ex, ey);
      const inR = 1 - smooth(0.94, 1, er);
      c = lerp3(c, lerp3(hex('#e8b050'), hex('#b8642a'), smooth(0.55, 0.9, er)), 0.85 * inR);
      c = lerp3(c, hex('#5a2a10'), 0.6 * smooth(0.86, 0.94, er) * inR);
      c = add3(c, hex('#fff4d8'), 0.8 * (1 - smooth(0.05, 0.12, Math.hypot(ex + 0.45, ey + 0.35))));
      // the floor darker towards the wall's foot
      c = mul3(c, 1 - 0.35 * smooth(PB * 0.7, PB, q));
    }
    // a smear of sauce left by the toss
    const sm = ((h.p[0] - 0.25) / 0.28) ** 2 + ((h.p[1] + 0.05) / 0.16) ** 2;
    if (h.p[2] < 0.05) c = lerp3(c, hex('#8a1a10'), 0.75 * (1 - smooth(0.7, 1, sm + 0.3 * fbm(h.p[0] * 9, h.p[1] * 9, 2))));
  } else {
    // cast iron (the handle and its rivets): near black, the flame's blue along its underside, a hard sheen on top
    const nv = Math.max(0, dot(n, view));
    const r: V3 = [2 * nv * n[0] - view[0], 2 * nv * n[1] - view[1], 2 * nv * n[2] - view[2]];
    const e = env(r, 0.35);
    c = add3(hex('#14161e'), e, h.id === 5 ? 0.6 : 0.35);
    c = add3(c, hex('#4a8cff'), flameOn(pw, n) * 1.2);
    // its round: a broad sheen along its top from the hood lamp, a hot line on its crest, darker as it turns under
    const hh = Math.max(0, dot(n, norm(add3(view, norm([-0.55, 0.45, 0.7]), 1))));
    c = add3(c, hex('#9ab0d0'), 0.55 * hh ** 6);
    c = add3(c, hex('#f0f6ff'), 0.9 * hh ** 60);
    c = mul3(c, 0.6 + 0.4 * smooth(-0.6, 0.3, n[2]));
    if (h.id === 5) c = add3(c, mul3(COPPER, 255), 0.25);
  }
  return c;
}

// ——— the raster: the pan traced into the card, with its inks ———

/** Paint the pan: traced on a grid ss times finer than the canvas's pixels, its edges inked from the grid's id buffer,
 *  then filtered down to the canvas. */
function paintPan(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, ss: number): void {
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
  const eye = toPan(EYE);
  for (let j = 0; j < GJ; j++) {
    for (let i = 0; i < GI; i++) {
      const x = (I0 + (i + 0.5) / ss - m.e) / k;
      const y = (J0 + (j + 0.5) / ss - m.f) / k;
      const dW = ray(x, y);
      const h = march(eye, toPan(dW));
      if (!h.id) continue;
      const c = shade(h, dW);
      const q = (j * GI + i) * 4;
      col[q] = c[0];
      col[q + 1] = c[1];
      col[q + 2] = c[2];
      col[q + 3] = 1;
      ids[j * GI + i] = h.id;
    }
  }
  // the inks: a bold outline round the pan and its handle, a thin dark line where the copper meets its tin
  const ink = new Float32Array(GI * GJ);
  const stamp = (ci: number, cj: number, rad: number): void => {
    const R = Math.ceil(rad);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const ii = ci + x;
        const jj = cj + y;
        if (ii < 0 || jj < 0 || ii >= GI || jj >= GJ) continue;
        const cov = Math.max(0, Math.min(1, rad + 0.5 - Math.hypot(x, y)));
        if (cov > ink[jj * GI + ii]) ink[jj * GI + ii] = cov;
      }
    }
  };
  const u = k * ss;
  for (let j = 0; j < GJ - 1; j++) {
    for (let i = 0; i < GI - 1; i++) {
      const a0 = ids[j * GI + i];
      for (let e = 0; e < 2; e++) {
        const b0 = e === 0 ? ids[j * GI + i + 1] : ids[(j + 1) * GI + i];
        if (a0 === b0) continue;
        const w = !a0 || !b0 ? 3.2 : a0 === 4 || b0 === 4 ? 2 : 1.3;
        stamp(i, j, (w * u) / 2);
      }
    }
  }
  const INKC = hex(INK);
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
          const gi = (j * ss + sj) * GI + i * ss + si;
          const al = ink[gi];
          const a0 = col[gi * 4 + 3];
          const aa = al + a0 * (1 - al);
          if (aa <= 0) continue;
          r += INKC[0] * al + col[gi * 4] * a0 * (1 - al);
          g += INKC[1] * al + col[gi * 4 + 1] * a0 * (1 - al);
          b += INKC[2] * al + col[gi * 4 + 2] * a0 * (1 - al);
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

// ——— the flame ———

/** One tongue of blue gas flame: a crisp cone (a translucent blue body, a bright inner cone, a white root), leaning out. */
function tongue(ctx: Ctx, x: number, y: number, w: number, h: number, lean: number): void {
  const shape = (k: number): void => {
    const ww = w * k;
    const hh = h * k;
    ctx.beginPath();
    ctx.moveTo(x - ww / 2, y);
    ctx.quadraticCurveTo(x - ww * 0.55 + lean * hh * 0.4, y - hh * 0.55, x + lean * hh, y - hh);
    ctx.quadraticCurveTo(x + ww * 0.55 + lean * hh * 0.4, y - hh * 0.55, x + ww / 2, y);
    ctx.closePath();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  shape(1);
  ctx.fillStyle = rgba('#2a5cff', 0.55);
  ctx.fill();
  shape(0.62);
  ctx.fillStyle = rgba('#6ac0ff', 0.85);
  ctx.fill();
  shape(0.3);
  ctx.fillStyle = rgba('#e8fbff', 0.95);
  ctx.fill();
  ctx.restore();
}


/** Crumbs, a basil leaf and a pepperoni slice flicked off the top of the toss, each crisp with an ink edge. */
function flecks(ctx: Ctx): void {
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const x = 372 + 70 * hash(i, 1);
    const y = 40 + 70 * hash(i, 2);
    const sz = 2 + 2.5 * hash(i, 3);
    ctx.fillStyle = ['#e8b060', '#f4e0a0', '#c06a2a'][i % 3];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - sz, y);
    ctx.lineTo(x, y - sz * 0.9);
    ctx.lineTo(x + sz, y - sz * 0.2);
    ctx.lineTo(x + sz * 0.3, y + sz * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // a basil leaf
  ctx.save();
  ctx.translate(436, 118);
  ctx.rotate(0.7);
  ctx.fillStyle = '#2e8a30';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 4, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = rgba('#a8e090', 0.9);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.stroke();
  ctx.restore();
  // a slice of pepperoni, turning
  ctx.fillStyle = '#b8281a';
  ctx.beginPath();
  ctx.ellipse(424, 36, 7, 3.4, -0.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}


/** The ring of flame: tongues round the burner under the pan, the back half (behind the pan) or the front half
 *  (licking up its copper). */
function flames(ctx: Ctx, front: boolean): void {
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.07;
    const sn = Math.sin(a);
    if (front !== sn < 0) continue;
    const [x, y] = proj([RING_C[0] + Math.cos(a) * RING_R, RING_C[1] + sn * RING_R, RING_Z]);
    const h = 30 + 10 * hash(i, 3) + (front ? 6 : 0);
    tongue(ctx, x, y, 13 + 3 * hash(i, 4), h, Math.cos(a) * 0.45);
  }
  if (front) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowAt(ctx, RING_CARD[0], RING_CARD[1] - 8, 170, '#2a6aff', 0.4, 0.4);
    glowAt(ctx, RING_CARD[0], RING_CARD[1] - 4, 90, '#8ad0ff', 0.34, 0.36);
    ctx.restore();
  }
}

/** The burner's cast-iron cap and the grate's arms under the flames (dark, their edges lit blue). */
function burner(ctx: Ctx): void {
  const [bx, by] = RING_CARD;
  const [rx] = [proj([RING_C[0] + RING_R, 0, RING_Z])[0] - bx];
  const ry = rx * 0.4;
  ctx.save();
  ctx.fillStyle = rgba('#000000', 0.8);
  ctx.beginPath();
  ctx.ellipse(bx + 2, by + 10, rx + 30, (rx + 30) * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0c0e18';
  ctx.beginPath();
  ctx.ellipse(bx, by + 3, rx + 8, ry + 4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#000000', 0.9);
  ctx.beginPath();
  ctx.ellipse(bx, by - 2, rx * 0.95, ry * 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#6ab4ff', 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(bx, by, rx, ry, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
  for (const a of [0.5, Math.PI - 0.5]) {
    const x0 = bx + Math.cos(a) * (rx - 10);
    const y0 = by + Math.sin(a) * (ry - 4);
    const x1 = bx + Math.cos(a) * (rx + 60);
    const y1 = by + Math.sin(a) * (ry + 22) + 4;
    ctx.strokeStyle = '#05060c';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 6);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#7ac0ff', 0.7);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 9.5);
    ctx.lineTo(x1, y1 - 3.5);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the pizzas ———

/** The five pizzas, lowest first: where each hangs, how wide, its tilt, how flat the view makes it, and its kind. Each
 *  a little higher than the last, fanning as the arc turns. */
const STACK: { at: Pt; w: number; rot: number; sq: number; id: string }[] = [
  { at: [250, 158], w: 136, rot: -0.22, sq: 0.36, id: 'margherita' },
  { at: [292, 131], w: 134, rot: -0.04, sq: 0.38, id: 'pepperoni' },
  { at: [332, 107], w: 132, rot: 0.12, sq: 0.4, id: 'funghi' },
  { at: [366, 86], w: 130, rot: 0.28, sq: 0.42, id: 'hawaiian' },
  { at: [392, 70], w: 128, rot: 0.44, sq: 0.44, id: 'diavola' },
];

/** The flame's light under a pizza: bluer and stronger the lower it hangs (and the copper's warm bounce on the lowest). */
function underCol(i: number): [string, number] {
  return i === 0 ? ['#ff9a5a', 0.5] : ['#3a7cff', 0.28 - (i - 1) * 0.06];
}

function stack(ctx: Ctx): void {
  STACK.forEach((p, i) => {
    const [col, a] = underCol(i);
    // its shadow on the pizza below it (the flame's light blocked): a dark crescent that parts the discs
    if (i > 0) {
      ctx.save();
      ctx.translate(p.at[0] - 4, p.at[1] + p.w * 0.17);
      ctx.rotate(p.rot - 0.08);
      ctx.fillStyle = rgba('#05060c', 0.55);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.w * 0.46, p.w * p.sq * 0.42, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    pizzaSolid(ctx, p.id, p.at[0], p.at[1], p.w, p.sq, { rot: p.rot, thick: 0.11, under: col, underA: a });
    ctx.save();
    ctx.translate(p.at[0], p.at[1]);
    ctx.rotate(p.rot);
    const rx = p.w * 0.47;
    const ry = p.w * p.sq * 0.47;
    const t = p.w * 0.11;
    // the top's sheen: the warm hood lamp catching the cheese on the near side, stronger the higher the pizza hangs
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createRadialGradient(-rx * 0.3, -ry * 0.35, 0, -rx * 0.3, -ry * 0.35, rx * 0.75);
    g.addColorStop(0, rgba('#ffe2a8', 0.38 + i * 0.04));
    g.addColorStop(1, rgba('#ffe2a8', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.92, ry * 0.92, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI, TAU);
    ctx.lineTo(rx, t);
    ctx.ellipse(0, t, rx, ry, 0, 0, Math.PI);
    ctx.closePath();
    ctx.stroke();
    // the flame's blue rim along the crust's foot
    ctx.strokeStyle = i === 0 ? rgba('#ffb070', 0.95) : rgba('#3a92ff', 1 - i * 0.16);
    ctx.lineWidth = 5 - i * 0.8;
    ctx.beginPath();
    ctx.ellipse(0, t - 1.6, rx - 1.6, ry - 1, 0, 0.3, Math.PI - 0.3);
    ctx.stroke();
    ctx.strokeStyle = rgba('#eaf8ff', 0.95 - i * 0.2);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, t - 1.4, rx - 1.6, ry - 1, 0, 0.7, Math.PI - 0.7);
    ctx.stroke();
    ctx.restore();
  });
}

/** The toss's path: two crisp swooshes from the pan's far lip up the stack's left side. */
function swoosh(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [off, a, wd] of [
    [0, 0.95, 4.4],
    [13, 0.7, 2.8],
  ]) {
    ctx.strokeStyle = rgba('#d8ecff', a);
    ctx.lineWidth = wd;
    ctx.beginPath();
    ctx.moveTo(150 + off, 170 - off * 0.2);
    ctx.bezierCurveTo(150 + off, 100 - off * 0.3, 210 + off, 44 - off * 0.5, 300 + off * 0.5, 30 + off * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}


// ——— the kitchen ———

/** The dark kitchen behind: navy black, falling darker away from the flame; brushed-steel panels (a fine vertical
 *  grain, their seams dark with a lit lip), the flame's blue mirrored up the steel over the burner. */
function roomPx(x: number, y: number, o: Float32Array): void {
  const d = Math.hypot(x - RING_CARD[0], (y - RING_CARD[1]) * 1.3);
  let c = lerp3(hex('#161c34'), hex('#05070f'), smooth(60, 400, d));
  c = mul3(c, 0.86 + 0.1 * vnoise(x * 1.6, y * 0.02) + 0.1 * fbm(x * 0.01, y * 0.01, 3));
  // the panels, nearer at the bottom: their seams converge a little up the wall (depth)
  const px = (x - 280) * (1 - (y / H) * 0.12) / 150 + 0.5;
  const pf = px - Math.floor(px);
  if (pf < 0.01) c = mul3(c, 0.45);
  else if (pf < 0.018) c = add3(c, hex('#6a8ad0'), 0.35 * Math.exp(-d / 300));
  // each panel's brushed sheen: brighter down its middle, so the steel bows rather than tiles
  else c = mul3(c, 0.85 + 0.3 * Math.sin(pf * Math.PI));
  // the room falls away into the dark at the frame's edges
  c = mul3(c, 1 - 0.45 * smooth(180, 340, Math.hypot(x - 290, (y - 160) * 1.4)));
  // a ledge across the wall low down (the back of the range), its lip lit blue
  if (y > 214 && y < 218) c = add3(c, hex('#6a9aff'), 0.5 * Math.exp(-d / 260));
  else if (y >= 218) c = mul3(c, 0.55);
  const refl = Math.abs(x - RING_CARD[0]) / (90 + (RING_CARD[1] - y) * 0.15);
  c = add3(c, hex('#2a5adf'), 0.18 * (1 - smooth(0.85, 1, refl)) * smooth(0, 200, y));
  c = add3(c, hex('#1a3a8a'), 0.3 * Math.exp(-d / 140));
  // the flame's blue bounce on the steel just above the burner, either side of the pan
  c = add3(c, hex('#2a6aff'), 0.35 * Math.exp(-(((x - RING_CARD[0]) / 200) ** 2) - (((y - RING_CARD[1] + 20) / 40) ** 2)));
  put(o, c);
}

/** A rail across the top left with S-hooks and the utensils hanging on them (a ladle, a whisk, a slotted spatula), dark
 *  steel in the dark, rimmed by the flame's blue on their lower edges. */
function rail(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the rail and its brackets
  ctx.fillStyle = '#1a2030';
  ctx.fillRect(-4, 16, 232, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-4, 16, 232, 6);
  ctx.strokeStyle = rgba('#8ab4ff', 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 21.5);
  ctx.lineTo(228, 21.5);
  ctx.stroke();
  ctx.fillStyle = '#10141f';
  for (const bx of [30, 210]) {
    ctx.fillRect(bx - 3, 0, 6, 17);
    ctx.strokeRect(bx - 3, 0, 6, 17);
  }
  const hook = (x: number): void => {
    ctx.strokeStyle = '#2a3042';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, 19, 4, Math.PI * 0.9, Math.PI * 2.1);
    ctx.moveTo(x + 4, 20);
    ctx.quadraticCurveTo(x + 4, 32, x, 32);
    ctx.quadraticCurveTo(x - 4, 32, x - 4, 28);
    ctx.stroke();
  };
  const metal = (path: () => void, lit: [number, number, number, number]): void => {
    const g = ctx.createLinearGradient(lit[0], lit[1], lit[2], lit[3]);
    g.addColorStop(0, '#5a6a8c');
    g.addColorStop(0.5, '#263048');
    g.addColorStop(1, '#0a0e18');
    ctx.fillStyle = g;
    path();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    path();
    ctx.stroke();
  };
  // the ladle
  hook(62);
  metal(() => {
    ctx.beginPath();
    ctx.moveTo(59, 30);
    ctx.lineTo(65, 30);
    ctx.lineTo(66, 92);
    ctx.lineTo(58, 92);
    ctx.closePath();
  }, [58, 0, 66, 0]);
  metal(() => {
    ctx.beginPath();
    ctx.ellipse(62, 104, 18, 15, 0, 0, TAU);
  }, [46, 92, 78, 118]);
  ctx.strokeStyle = rgba('#8ac4ff', 0.75);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(62, 104, 16.5, 13.5, 0, 0.3, Math.PI - 0.3);
  ctx.stroke();
  // the whisk
  hook(112);
  metal(() => {
    ctx.beginPath();
    ctx.rect(108, 30, 8, 34);
  }, [108, 0, 116, 0]);
  ctx.strokeStyle = '#4a5470';
  ctx.lineWidth = 1.4;
  for (const k of [-1, -0.5, 0, 0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(112 + k * 3, 64);
    ctx.bezierCurveTo(112 + k * 20, 80, 112 + k * 18, 110, 112, 116);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#8ac4ff', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(98, 100);
  ctx.quadraticCurveTo(106, 114, 112, 116);
  ctx.stroke();
  // the slotted spatula
  hook(164);
  metal(() => {
    ctx.beginPath();
    ctx.moveTo(161, 30);
    ctx.lineTo(167, 30);
    ctx.lineTo(168, 78);
    ctx.lineTo(160, 78);
    ctx.closePath();
  }, [160, 0, 168, 0]);
  metal(() => {
    ctx.beginPath();
    ctx.moveTo(150, 78);
    ctx.lineTo(178, 78);
    ctx.lineTo(182, 116);
    ctx.quadraticCurveTo(164, 122, 146, 116);
    ctx.closePath();
  }, [146, 78, 182, 120]);
  ctx.fillStyle = '#05070f';
  for (const sx of [156, 164, 172]) {
    ctx.beginPath();
    ctx.roundRect(sx - 1.6, 86, 3.2, 22, 1.6);
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#8ac4ff', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(147, 116.5);
  ctx.quadraticCurveTo(164, 122.5, 181, 116.5);
  ctx.stroke();
  ctx.restore();
}

// ——— the layers ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, roomPx);
  L.surround(ctx, 0.6);
  rail(ctx);
}

/** The pan's box on the card (its rim, wall and handle out to the frame's left edge). */
const PAN_BOX = { x: 0, y: 120, w: 440, h: 170 };

function pan(ctx: Ctx): void {
  burner(ctx);
  flames(ctx, false);
  paintPan(ctx, PAN_BOX, 2);
  flames(ctx, true);
}

/** The flecks were laid out round the old stack: moved with it (its top was at 354, 60 in the group). */
function flecksAt(ctx: Ctx): void {
  ctx.save();
  ctx.translate(36, 0);
  flecks(ctx);
  ctx.restore();
}

export const COMBO_CARD: CardSceneSpec = {
  id: 'combo',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 160, r: 112 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'pan', draw: (ctx) => pan(ctx) },
    { id: 'swoosh', draw: (ctx) => swoosh(ctx) },
    { id: 'stack', draw: (ctx) => stack(ctx) },
    { id: 'flecks', draw: (ctx) => flecksAt(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

registerCardScene(COMBO_CARD);

void projP;
