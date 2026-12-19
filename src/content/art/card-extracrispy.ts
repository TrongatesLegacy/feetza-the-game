// Extra Crispy's card (Common: a still; Common batch 27, the gate's EX3, the bacon crown). The card gives the smallest
// pizza one more slice, so the picture is that pizza crowned: on a diner's flat-top griddle at night a small pizza
// sits in a ring of crisp bacon, one rasher curled up round its back like a crown, rippled, blistered and gold-hot,
// flakes of it crackling off into the air. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the bacon's own heat, glowing gold through its fat and
// deep orange through its lean. Its light lands on the pizza inside the crown (the cheese and pepperoni warm, falling
// off towards the front), pools on the griddle round it (a glossy warm glare on the seasoned steel, the rasher's
// streaks mirrored, beads of grease glinting), warms the backsplash and the chrome of the far stools; the diner round it
// is a deep teal night, a dim neon coffee cup its one cool counterpoint.
//
// Far to near: the diner (a long window of venetian blinds on the night, a teal tiled wall, the neon cup, a far counter
// with its chrome-rimmed red stools); then traced pixel by pixel with march.ts, every edge inked: the backsplash and the
// griddle (analytic planes), the pizza (cheese, sauce, pepperoni, the slice cuts, a crust), the bacon (a rippled ribbon
// curled round it, its fat and lean in stripes along it, blisters and a charred edge); then the griddle's knobs and
// the flakes and grease flying off it (crisp inked flecks and beads).
//
// Scale: the crown and pizza about 75% of the clear band's height, across x 110–450, inside the shop's 1.3:1 crop; the
// camera low, so the griddle is a band under them.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const TAU = Math.PI * 2;

const W = 560;
const H = 300;
const INK = '#0a0606';

// ——— the camera (world units: z up, y away from us; the pizza's middle on the griddle at the origin) ———

const CAM = camera({ cx: 280, cy: 205, k: 1125, pitch: (15 * Math.PI) / 180, dist: 9 });

// ——— the griddle: its top (z 0), its front lip and apron, its backsplash ———

const YF = -1.45;
const YB = 1.55;
const BS_H = 0.28;
const APRON = 0.7;

// ——— the pizza ———

const PR = 1.0;
const PT = 0.07;

function pizzaD(p: V3): number {
  const r = len2(p[0], p[1]);
  if (r > PR + 0.15 || p[2] > 0.3) return Math.max(r - PR - 0.05, p[2] - 0.25, 0.04);
  // the bread and cheese: a slab, its top a little domed
  const top = PT + 0.02 * (1 - (r / PR) ** 2);
  const slab = Math.max(p[2] - top, -p[2], r - PR + 0.08);
  // the crust: a fat ring round its edge
  const crust = len2(r - (PR - 0.1), (p[2] - 0.08) * 1.1) - 0.1;
  return Math.min(slab, crust * 0.9);
}

// ——— the bacon ———

/** The crown's radius at its foot, its span round the pizza (angles from +x, the back at π/2: the ends come round to
 *  the front at either side), the ripples a turn, how far it flares out with height. */
const RB = 1.13;
const TH0 = -0.38;
const TH1 = Math.PI + 0.38;
const RIP = 15;
const FLARE = 0.2;
/** Half the rasher's thickness. */
const BT = 0.035;
/** The angle round the pizza, in [−π/2, 3π/2) (so the span doesn't wrap). */
const thetaOf = (x: number, y: number): number => {
  const a = Math.atan2(y, x);
  return a < -Math.PI / 2 ? a + TAU : a;
};
/** How near an end (0 in the middle of the span, 1 at its ends). */
const endK = (th: number): number => smooth(0.9, 0, Math.min(th - TH0, TH1 - th));
/** The rasher's top edge at an angle: tallest at the back, lower round the ends, scalloped with the ripples. */
const topZ = (th: number): number =>
  (0.6 + 0.26 * Math.sin(Math.min(Math.PI, Math.max(0, th)))) * (1 - 0.25 * endK(th)) + 0.035 * Math.cos(RIP * th + 1.2) + 0.07 * (fbm(th * 5 + 3, 1.7, 2) - 0.5);
/** The ribbon's radius at an angle and height: the ripples, the flare, the ends curling out. */
function ribbonR(th: number, z: number): number {
  return RB + FLARE * z + 0.065 * Math.sin(RIP * th + 1.6 * z) + 0.28 * endK(th) ** 2;
}

function baconD(p: V3): number {
  const r = len2(p[0], p[1]);
  if (r < 0.85 || r > 1.75 || p[2] > 1.05) return Math.max(0.85 - r, r - 1.75, p[2] - 1.05, 0.03);
  const th = thetaOf(p[0], p[1]);
  const thc = Math.max(TH0, Math.min(TH1, th));
  const dr = Math.abs(r - ribbonR(thc, p[2])) - BT;
  const dz = Math.max(0.015 - p[2], p[2] - topZ(thc));
  const da = Math.abs(th - thc) * r;
  // a thin box bent round the ribbon's surface, its edges rounded a little
  const out = len3(Math.max(dr, 0), Math.max(dz + 0.02, 0), Math.max(da + 0.02, 0)) - 0.02;
  return (out + Math.min(0, Math.max(dr, dz, da))) * 0.55;
}

/** The bacon's heat, as points along the crown at mid-height (its light on everything else). */
const BL: V3[] = [];
for (let i = 0; i < 7; i++) {
  const th = TH0 + 0.2 + ((TH1 - TH0 - 0.4) * i) / 6;
  const r = ribbonR(th, 0.35);
  BL.push([r * Math.cos(th), r * Math.sin(th), 0.35]);
}

/** The bacon's light at p through a normal n: the sum of its points' diffuse light (wrapped by `wrap`) and their
 *  strength there. */
function baconLight(p: V3, n: V3, wrap: number): [number, number] {
  let lit = 0;
  let s = 0;
  for (const q of BL) {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const dz = q[2] - p[2];
    const l = len3(dx, dy, dz) || 1;
    const a = 0.75 / (1 + 1.6 * l * l);
    s += a;
    lit += a * smooth(-wrap, 1, (n[0] * dx + n[1] * dy + n[2] * dz) / l);
  }
  return [lit, s];
}
/** The bacon's glare in a mirror direction r from p (the griddle's and the pizza's gloss): a streak per point. */
function baconGlare(p: V3, r: V3, sharp: number): number {
  let g = 0;
  for (const q of BL) {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const dz = q[2] - p[2];
    const l = len3(dx, dy, dz) || 1;
    g += Math.max(0, (r[0] * dx + r[1] * dy + r[2] * dz) / l) ** sharp / (1 + 0.3 * l * l);
  }
  return g;
}

// ——— the scene ———

let wantPizza = true;
let wantBacon = true;
function sdf(p: V3): number {
  let m = 9;
  if (wantPizza) m = pizzaD(p);
  if (wantBacon) m = Math.min(m, baconD(p));
  return m;
}

function boxOf(pts: V3[], pad: number): [number, number, number, number] {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const q of pts) {
    const [x, y] = CAM.proj(q);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
/** The points round a circle the screen boxes are bounded by. */
const RING_N = 24;
const RING = Array.from({ length: RING_N }, (_, i) => (i / RING_N) * TAU);
const PIZZA_BOX = boxOf(RING.flatMap((a) => [0, 0.25].map((z) => [(PR + 0.05) * Math.cos(a), (PR + 0.05) * Math.sin(a), z] as V3)), 6);
const BACON_BOX = boxOf(RING.flatMap((a) => [0, 1.05].map((z) => [1.75 * Math.cos(a), 1.75 * Math.sin(a), z] as V3)), 6);

/** Part ids: 1 the bacon, 2 the pizza, 20 the griddle's top, 21 its apron, 22 the backsplash. */
const ID_GRIDDLE = 20;
const ID_APRON = 21;
const ID_SPLASH = 22;

// ——— shading ———

/** The diner's cool fill: from in front, above and to the left. */
const FILL = norm([-0.5, -0.6, 0.62]);
/** The night's cool rim from behind, high at the left. */
const RIM = norm([-0.5, 0.7, 0.5]);
const GOLD = hex('#ffb440');

/** The bacon: stripes of fat and lean along it, blistered, its top edge charred; glowing from its own heat (gold in the
 *  fat, deep orange in the lean), hotter where it faces us, the ripples modelled by the diner's cool fill from the left,
 *  hard glints on their crests. */
function shadeBacon(p: V3, n: V3, d: V3): RGB {
  const th = thetaOf(p[0], p[1]);
  const top = topZ(Math.max(TH0, Math.min(TH1, th)));
  const u = p[2] / top;
  const s = th * RB;
  // the stripes: wavy bands across its width (fat, lean, fat, lean), their edges wandering
  const wob = 0.16 * (fbm(s * 1.6, 7.3, 2) - 0.5) + 0.03 * Math.sin(s * 5);
  const v = u + wob;
  const fw = 0.035 * (fbm(s * 2.2, 2.1, 2) - 0.5);
  const fat = (v > 0.25 - fw && v < 0.34 + fw) || (v > 0.6 + fw && v < 0.68 - fw) || v > 0.9;
  // fine grain along the lean: streaks of a lighter and a darker red
  const grain = fbm(s * 2.5, p[2] * 40, 2);
  const nv = Math.max(0, -dot(n, d));
  let alb: RGB;
  if (fat) {
    alb = lerp3(hx('#f8a840'), hx('#ffdc8a'), fbm(s * 9, p[2] * 9, 2));
  } else {
    // the lean: deep red-brown, darker in its grain
    alb = lerp3(hx('#7a1c0a'), hx('#d0481a'), 0.6 * fbm(s * 7, p[2] * 14, 3) + 0.4 * grain);
    if (grain > 0.68) alb = lerp3(alb, hx('#ff8a4a'), 0.45);
    // crisped spots: dark brown, crisp-edged
    if (fbm(s * 22 + 4, p[2] * 22, 2) > 0.72) alb = hx('#4a1406');
  }
  // the ripples' crests crisped darker (a browned ridge down each), the troughs paler and wetter
  const crest = Math.sin(RIP * Math.max(TH0, Math.min(TH1, th)) + 1.6 * p[2]);
  alb = mul3(alb, 1.08 - 0.3 * smooth(0.35, 0.95, crest));
  // blisters: small bubbles in the fat, a dark pit with a glint on its upper left
  const bx = s * 14;
  const by = p[2] * 14;
  const gx = Math.floor(bx);
  const gy = Math.floor(by);
  const cx = gx + 0.25 + 0.5 * hash(gx, gy + 31);
  const cy = gy + 0.25 + 0.5 * hash(gy, gx + 7);
  const br = 0.16 + 0.14 * hash(gx + 3, gy);
  const bd = len2(bx - cx, by - cy);
  let blis = 0;
  if (fat && hash(gx + 11, gy + 5) > 0.5 && bd < br) blis = 1 - len2(bx - cx + br * 0.4, by - cy - br * 0.4) / br;
  // the top edge charred: a crisp dark band, ragged
  const char = u > 0.93 - 0.05 * fbm(s * 12, 3, 2) || u < 0.06;
  if (char) alb = lerp3(hx('#4a1608'), hx('#7a2a0c'), fbm(s * 20, p[2] * 20, 2));
  // its own heat: glowing from within, hotter facing us, deep at its grazing edges
  const glow = (0.78 + 0.62 * nv ** 0.8) * (char ? 0.7 : 1);
  let c: RGB = mul3(alb, glow);
  // the cool fill modelling the ripples: the faces turned to the left lit a cool lilac, the others in their own heat
  const f = dot(n, FILL);
  c = mul3(c, 0.55 + 0.6 * smooth(-0.4, 0.8, f));
  // the far folds and the undersides of the ripples cooler and deeper
  c = add3(mul3(c, 1 - 0.25 * smooth(0.1, -0.6, f)), hx('#2a1a48'), 0.3 * smooth(0.1, -0.6, f));
  c = add3(c, hx('#5a6aa8'), 0.22 * smooth(0.2, 0.9, f));
  if (blis !== 0) c = blis > 0.55 ? add3(c, hx('#fff6d8'), 0.9) : mul3(c, 0.78);
  // the fat glowing hot: a white-gold heart in its thickest bands
  if (fat && !char) c = add3(c, hx('#ffe6a0'), 0.5 * nv);
  // the lean's heat: a deep orange glow, strongest in its middle
  if (!fat && !char) c = add3(c, hx('#ff5a10'), 0.25 * nv);
  // hard glints on the ripples' crests (the diner's light in the grease) and a warm one from the pizza's glow
  const r = reflect(d, n);
  c = add3(c, hx('#f4f6ff'), 1.4 * smooth(0.9, 0.97, dot(r, FILL)) * smooth(0.58, 0.66, fbm(s * 16, p[2] * 16, 1)));
  c = add3(c, hx('#ffe8b8'), 0.8 * smooth(0.82, 0.95, dot(r, norm([0.3, -0.8, 0.5]))) * smooth(0.5, 0.62, fbm(s * 12 + 9, p[2] * 12, 1)));
  // the cool night rim on its far edges
  c = add3(c, hx('#3a5cc8'), 0.6 * (1 - nv) ** 2 * smooth(-0.1, 0.6, dot(n, RIM)));
  return c;
}

/** The pizza: cheese melting over a red sauce, pepperoni, the slice cuts, a toasted crust; lit by the crown round it. */
function shadePizza(p: V3, n: V3, d: V3): RGB {
  const x = p[0];
  const y = p[1];
  const r = len2(x, y);
  const a = Math.atan2(y, x);
  let alb: RGB;
  let gl = 0.3;
  if (r > PR - 0.2 || p[2] > PT + 0.03) {
    const bl = fbm(a * 22, r * 6 + p[2] * 9, 3);
    alb = lerp3(hx('#c27434'), hx('#eab872'), bl);
    if (bl > 0.68) alb = hx('#6e3412');
    gl = 0.12;
  } else {
    const ch = fbm(x * 5 + 2, y * 5, 3);
    alb = lerp3(hx('#f0b840'), hx('#ffdc80'), ch);
    const bl = fbm(x * 13 + 3, y * 13, 2);
    if (bl > 0.66) alb = lerp3(alb, hx('#b05a18'), smooth(0.66, 0.74, bl));
    if (bl > 0.78) alb = hx('#7a3410');
    if (ch < 0.28 || r > PR - 0.24) alb = lerp3(hx('#b0240c'), hx('#d84418'), fbm(x * 9, y * 9, 2));
    // pepperoni: rounds on a jittered grid
    const gx = Math.floor(x / 0.48);
    const gy = Math.floor(y / 0.48);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = (gx + i + 0.25 + 0.5 * hash(gx + i, gy + j)) * 0.48;
        const cy = (gy + j + 0.25 + 0.5 * hash(gy + j + 17, gx + i)) * 0.48;
        if (len2(cx, cy) > PR - 0.36) continue;
        const dd = len2(x - cx, y - cy);
        if (dd < 0.16) {
          alb = lerp3(hx('#5a0c06'), hx('#a81e10'), smooth(0.16, 0.03, dd));
          if (dd > 0.13) alb = hx('#3a0806');
          gl = 0.35;
        }
      }
    }
    // the slice cuts: six thin dark grooves from the middle
    const cut = Math.abs((((a / TAU) * 6 + 6.25) % 1) - 0.5) * r;
    if (cut < 0.02 && r > 0.04) alb = mul3(alb, 0.42);
  }
  const [lit, s] = baconLight(p, n, 0.5);
  let c: RGB = [alb[0] * (0.06 + lit * 1.5 * (GOLD[0] / 255)), alb[1] * (0.07 + lit * 1.35 * (GOLD[1] / 255)), alb[2] * (0.12 + lit * 1.0 * (GOLD[2] / 255))];
  // the diner's cool fill from the front
  c = add3(c, mul3(alb, 0.12), smooth(-0.3, 1, dot(n, FILL)));
  // the glow of the bacon on the cheese: warmest at the back, near the crown
  c = add3(c, hx('#ff8a20'), 0.25 * s * smooth(-0.2, 1, n[2]));
  const nv = Math.max(0, -dot(n, d));
  const rr = reflect(d, n);
  c = add3(c, hx('#ffd890'), gl * 1.2 * baconGlare(p, rr, 16));
  c = add3(c, hx('#3a5cc8'), 0.4 * (1 - nv) ** 2 * smooth(-0.1, 0.6, dot(n, RIM)));
  return c;
}

/** The griddle's top: seasoned steel, near black, brushed left to right; the bacon's light pooled round the crown and
 *  its glare streaked in the steel, beads of grease glinting, the pizza's and the crown's contact shadows. */
function shadeGriddle(p: V3, d: V3): RGB {
  const x = p[0];
  const y = p[1];
  const brush = fbm(x * 1.2, y * 40, 2);
  const patina = fbm(x * 2.2 + 5, y * 2.2, 3);
  let c: RGB = lerp3(hx('#141012'), hx('#2a2220'), 0.5 * brush + 0.5 * patina);
  // scrape marks: a few crisp bright streaks along it (JS's % keeps the sign, so only on the far half, y > 0: kept so,
  // as reviewed)
  const sc = Math.abs(((y * 9 + 0.3 * Math.sin(x * 2)) % 1) - 0.5);
  if (sc < 0.02 && hash(Math.floor(y * 9), Math.floor(x * 1.5)) > 0.6) c = add3(c, hx('#4a4448'), 0.6);
  const n: V3 = [0.03 * (brush - 0.5), 0.05 * (patina - 0.5), 1];
  const [lit, s] = baconLight(p, n, 0.2);
  c = add3(c, hx('#ff7a20'), 0.6 * lit);
  const r = reflect(d, norm(n));
  // the glare: the crown mirrored in the steel as warm streaks
  c = add3(c, hx('#ff9a40'), 0.45 * baconGlare(p, r, 14));
  c = add3(c, hx('#fff0c0'), 0.6 * baconGlare(p, r, 80));
  // the diner's cool light in it, far from the crown
  c = add3(c, hx('#2a4a6a'), 0.45 * smooth(0.6, 0.95, dot(r, norm([0, 1, 0.25]))));
  // contact shadows: under the pizza's edge and the crown's foot
  const rp = len2(x, y);
  c = mul3(c, 0.25 + 0.75 * smooth(PR - 0.02, PR + 0.22, rp));
  const th = thetaOf(x, y);
  if (th > TH0 - 0.1 && th < TH1 + 0.1) {
    const rr = ribbonR(Math.max(TH0, Math.min(TH1, th)), 0);
    c = mul3(c, 0.35 + 0.65 * smooth(0.02, 0.2, Math.abs(rp - rr)));
  }
  // beads of grease: small domes, each with a hot glint
  const gx = Math.floor(x * 7);
  const gy = Math.floor(y * 7);
  const bx = (gx + 0.5 + 0.35 * (hash(gx, gy) - 0.5)) / 7;
  const by = (gy + 0.5 + 0.35 * (hash(gy, gx + 9) - 0.5)) / 7;
  const bd = len2(x - bx, (y - by) * 0.8);
  if (hash(gx + 4, gy + 2) > 0.86 && bd < 0.026) {
    c = lerp3(c, hx('#3a2410'), 0.6);
    if (bd < 0.012) c = add3(c, hx('#ffe0a0'), 0.4 + 2 * s);
  }
  return c;
}

/** The griddle's apron: brushed steel, its top lip lit warm by the crown, a grease trough along it. */
function shadeApron(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const brush = fbm(x * 1.5, z * 60, 2);
  let c: RGB = lerp3(hx('#1a1a22'), hx('#30303a'), brush);
  // the lip: a rolled edge catching the bacon's glow, a dark seam under it
  if (z > -0.07) c = lerp3(hx('#6a5a50'), hx('#ffc070'), smooth(-0.07, -0.01, z) * (0.5 + 0.5 * Math.exp(-x * x * 0.5)));
  else if (z > -0.1) c = hx('#08060a');
  // the trough: a darker channel with a greasy glint along its top
  else if (z > -0.28 && z < -0.2) {
    c = lerp3(hx('#0c0a0c'), hx('#3a2a20'), smooth(-0.28, -0.2, z));
    if (z > -0.215) c = add3(c, hx('#ff9a40'), 0.6 * Math.exp(-x * x * 0.4));
  }
  // the crown's warmth falling down it from the middle
  c = add3(c, hx('#ff7a20'), 0.35 * Math.exp(-x * x * 0.35) * smooth(-0.7, 0, z));
  // the night's cool on its face
  c = add3(c, hx('#22384a'), 0.25 * smooth(-0.1, -0.6, z));
  return c;
}

/** The backsplash: a brushed steel plate, a rolled top edge; the crown's glow on it behind, fading out to the sides. */
function shadeSplash(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const brush = fbm(x * 30, z * 2, 2);
  let c: RGB = lerp3(hx('#1e2228'), hx('#353a44'), brush);
  // the rivets along it
  const rx = ((x + 10) % 0.6) - 0.3;
  if (len2(rx, z - BS_H * 0.5) < 0.025) c = lerp3(hx('#55606a'), hx('#c8ccd4'), smooth(0.025, 0, len2(rx + 0.008, z - BS_H * 0.5 - 0.008)));
  // the lit lip along its top
  if (z > BS_H - 0.035) c = lerp3(hx('#5a646e'), hx('#e0e8f0'), smooth(BS_H - 0.035, BS_H, z));
  const glow = Math.exp(-x * x * 0.45);
  c = add3(c, hx('#ff8a2a'), 0.9 * glow * smooth(BS_H, 0, z) + 0.4 * glow);
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 1) return shadeBacon(p, n, d);
  return shadePizza(p, n, d);
}

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi >= ID_GRIDDLE && lo >= ID_GRIDDLE) return hi === ID_APRON && lo === ID_GRIDDLE ? 2.2 : 1.6;
  if (lo === 0) return hi >= ID_GRIDDLE ? 1.8 : 3.4;
  return 2.6;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    // the planes first: the griddle's top, its apron's face, the backsplash
    let tp = 1e9;
    let pid = 0;
    if (d[2] < 0) {
      const t = -eye[2] / d[2];
      const py = eye[1] + d[1] * t;
      if (py > YF && py < YB) {
        tp = t;
        pid = ID_GRIDDLE;
      }
    }
    if (d[1] > 0) {
      const t = (YF - eye[1]) / d[1];
      const pz = eye[2] + d[2] * t;
      if (pz < 0 && pz > -APRON && t < tp) {
        tp = t;
        pid = ID_APRON;
      }
      const tb = (YB - eye[1]) / d[1];
      const bz = eye[2] + d[2] * tb;
      if (bz > 0 && bz < BS_H && tb < tp) {
        tp = tb;
        pid = ID_SPLASH;
      }
    }
    wantPizza = inBox(PIZZA_BOX, x, y);
    wantBacon = inBox(BACON_BOX, x, y);
    if (wantPizza || wantBacon) {
      const t = march(sdf, eye, d, 4, Math.min(tp, 16), 0.0012, 140);
      if (t > 0) {
        const p = addV(eye, d, t);
        wantPizza = wantBacon = true;
        const id = baconD(p) < pizzaD(p) ? 1 : 2;
        return { id, c: shade(id, p, normalAt(sdf, p, 0.0015), d) };
      }
    }
    if (!pid) return null;
    const p = addV(eye, d, tp);
    if (pid === ID_GRIDDLE) return { id: pid, c: shadeGriddle(p, d) };
    if (pid === ID_APRON) return { id: pid, c: shadeApron(p) };
    return { id: pid, c: shadeSplash(p) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the diner behind ———

const [BX, BY] = CAM.proj([0, 0.6, 0.45]);

/** The window's box (card units) and the far counter's top. */
const WIN = { x0: 14, x1: 392, y0: 10, y1: 78 };
const COUNTER_Y = 112;

function dinerPx(x: number, y: number, o: Float32Array): void {
  const dx = x - BX;
  const dy = y - BY;
  const dd = len2(dx, dy);
  let c: RGB;
  if (x > WIN.x0 && x < WIN.x1 && y > WIN.y0 && y < WIN.y1) {
    // the window: the night through venetian blinds (crisp slats, each lit along its top edge, a dark gap under it)
    const slat = (y - WIN.y0) % 7;
    const night = lerp3(hx('#081428'), hx('#12284a'), fbm(x * 0.03, y * 0.05, 2));
    if (slat < 4.6) {
      c = lerp3(hx('#1a3448'), hx('#3a6884'), smooth(4.6, 0.5, slat));
      c = add3(c, hx('#4a7088'), 0.35 * fbm(x * 0.4, y, 1));
      // the street's light through the slats from the left, a cool wash
      c = add3(c, hx('#5a8aa8'), 0.4 * smooth(260, 30, x) * smooth(4.6, 3, slat));
    } else c = night;
    // the window's frame: a chrome bar down its middle and at its sill
    if (Math.abs(x - (WIN.x0 + WIN.x1) / 2) < 3) c = lerp3(hx('#3a4a58'), hx('#7a8a98'), smooth(3, 0, Math.abs(x - (WIN.x0 + WIN.x1) / 2 + 1)));
  } else {
    // the wall: small teal tiles with dark grout, a little uneven
    const tx = x / 11;
    const ty = y / 11;
    const gx = Math.abs((tx % 1) - 0.5);
    const gy = Math.abs((ty % 1) - 0.5);
    const t = hash(Math.floor(tx), Math.floor(ty));
    c = lerp3(hx('#0c2a30'), hx('#16404a'), 0.5 * t + 0.5 * fbm(x * 0.05, y * 0.05, 2));
    // each tile's glaze catching the light along its top edge
    c = add3(c, hx('#2a6a70'), 0.25 * smooth(0.3, 0.45, 0.5 - (ty % 1)) * smooth(0.48, 0.4, gx));
    if (gx > 0.45 || gy > 0.45) c = hx('#061418');
    // the chrome trim band under the window
    if (y > WIN.y1 + 4 && y < WIN.y1 + 10) c = lerp3(hx('#2a3a44'), hx('#8a9aa8'), smooth(WIN.y1 + 4, WIN.y1 + 7, y) * smooth(WIN.y1 + 10, WIN.y1 + 7, y));
    // the window's chrome surround
    if (x > WIN.x0 - 5 && x < WIN.x1 + 5 && y > WIN.y0 - 5 && y < WIN.y1 + 3) c = lerp3(hx('#3a4652'), hx('#9aa6b2'), fbm(x * 0.2, y * 0.2, 1));
  }
  // the far counter: a dark red formica top, a ribbed chrome edge under it
  if (y > COUNTER_Y && y < COUNTER_Y + 30) {
    if (y < COUNTER_Y + 6) c = lerp3(hx('#4a1018'), hx('#6a1a22'), fbm(x * 0.2, y, 1));
    else if (y < COUNTER_Y + 13) c = lerp3(hx('#4a5866'), hx('#aab6c2'), 0.5 + 0.5 * Math.sin((y - COUNTER_Y) * 2.4));
    else c = lerp3(hx('#0a1a20'), hx('#14303a'), fbm(x * 0.06, y * 0.1, 2));
  }
  // the bacon's warmth carried into the room round it
  c = add3(c, hx('#ff7a20'), 0.75 * Math.exp(-dd / 110));
  c = add3(c, hx('#6a2a18'), 0.35 * Math.exp(-dd / 220));
  put(o, c);
}

/** The far stools' x and scale. */
const STOOLS: readonly (readonly [number, number])[] = [
  [34, 1],
  [100, 0.95],
  [168, 0.9],
  [392, 0.9],
  [460, 0.95],
  [528, 1],
];
/** The far stools along the counter: chrome-rimmed red vinyl seats, button-tufted, on chrome posts; lit warm on the
 *  side towards the crown, cool on the other. */
function stools(ctx: Ctx): void {
  ctx.save();
  for (const [x, k] of STOOLS) {
    const y = COUNTER_Y + 4;
    const rx = 26 * k;
    const ry = 8 * k;
    const warm = x < BX ? 1 : -1;
    // the post down behind the backsplash
    const pg = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
    pg.addColorStop(0, warm > 0 ? '#3a4652' : '#c08a60');
    pg.addColorStop(0.5, '#e8eef4');
    pg.addColorStop(1, warm > 0 ? '#c08a60' : '#3a4652');
    ctx.fillStyle = pg;
    ctx.fillRect(x - 5, y + 14, 10, 40);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 5, y + 14, 10, 40);
    // the seat's chrome band
    const bg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
    bg.addColorStop(0, warm > 0 ? '#4a5866' : '#ffb070');
    bg.addColorStop(0.35, '#dfe6ee');
    bg.addColorStop(0.7, '#6a7a88');
    bg.addColorStop(1, warm > 0 ? '#ffb070' : '#4a5866');
    ctx.beginPath();
    ctx.ellipse(x, y + 9, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(x - rx, y + 2);
    ctx.ellipse(x, y + 2, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // the vinyl top: a red cushion, tufted, its sheen on the side towards the crown
    const sg = ctx.createRadialGradient(x + warm * rx * 0.35, y - 2, 2, x, y, rx);
    sg.addColorStop(0, '#ff5a48');
    sg.addColorStop(0.5, '#b01c1c');
    sg.addColorStop(1, '#5a0a10');
    ctx.beginPath();
    ctx.ellipse(x, y, rx - 1, ry, 0, 0, TAU);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a060a';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2, 1.2, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,180,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x + warm * rx * 0.2, y - 2, rx * 0.45, ry * 0.4, 0, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();
}

/** The neon coffee cup on the wall, upper right: a dim teal tube, the one cool light, its steam two wavy lines. */
function neonCup(ctx: Ctx): void {
  const x = 470;
  const y = 44;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - 26, y - 8);
    ctx.lineTo(x - 20, y + 18);
    ctx.quadraticCurveTo(x, y + 24, x + 20, y + 18);
    ctx.lineTo(x + 26, y - 8);
    ctx.closePath();
    ctx.moveTo(x + 24, y);
    ctx.quadraticCurveTo(x + 40, y - 2, x + 36, y + 10);
    ctx.quadraticCurveTo(x + 32, y + 16, x + 20, y + 14);
    for (const sx of [-8, 6]) {
      ctx.moveTo(x + sx, y - 14);
      ctx.bezierCurveTo(x + sx - 7, y - 20, x + sx + 7, y - 26, x + sx, y - 34);
    }
  };
  ctx.globalCompositeOperation = 'lighter';
  path();
  ctx.strokeStyle = 'rgba(40,200,200,0.16)';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  path();
  ctx.strokeStyle = '#0a2a2c';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#38c8c0';
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.strokeStyle = '#b8fff4';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/** The griddle's knobs on its apron at either side: black bakelite on chrome skirts, a warm rim towards the crown. */
function knobs(ctx: Ctx): void {
  ctx.save();
  for (const x of [46, 514]) {
    const y = 277;
    const warm = x < BX ? 1 : -1;
    // the chrome skirt, a dial ring with ticks
    const sg = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
    sg.addColorStop(0, warm > 0 ? '#3a4652' : '#ffb070');
    sg.addColorStop(0.45, '#e8eef4');
    sg.addColorStop(1, warm > 0 ? '#ffb070' : '#3a4652');
    ctx.beginPath();
    ctx.ellipse(x, y, 19, 13, 0, 0, TAU);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = '#1a1e24';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.85 + (i / 6) * 1.3);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 15, y + Math.sin(a) * 10);
      ctx.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 12);
      ctx.stroke();
    }
    // the knob: a black ribbed cap, its pointer, a glint
    const kg = ctx.createRadialGradient(x + 4 * warm, y - 5, 1, x, y, 13);
    kg.addColorStop(0, '#5a5052');
    kg.addColorStop(0.5, '#1c1618');
    kg.addColorStop(1, '#060406');
    ctx.beginPath();
    ctx.ellipse(x, y - 3, 11, 9, 0, 0, TAU);
    ctx.fillStyle = kg;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = warm > 0 ? '#ffa860' : '#ff9a50';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y - 3, 10, 8, 0, warm > 0 ? -0.9 : Math.PI - 0.6, warm > 0 ? 0.6 : Math.PI + 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#e8e0d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x + 6 * warm, y - 9);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the flakes and the grease ———

/** Flakes of bacon in the air: [x, y, size, spin]; the crisp ones glowing gold at their edges. */
const FLAKES: readonly (readonly [number, number, number, number])[] = [
  [168, 58, 11, 0.4],
  [214, 30, 9, 1.9],
  [262, 46, 7, 2.6],
  [318, 26, 10, 0.9],
  [372, 50, 11, 3.4],
  [420, 74, 9, 1.1],
  [128, 96, 6, 2.2],
  [462, 112, 6, 0.3],
  [242, 14, 5, 1.4],
  [346, 64, 5, 2.9],
  [196, 74, 6, 2.0],
  [290, 50, 7, 0.2],
  [140, 122, 6, 1.0],
  [428, 118, 6, 2.5],
  [96, 150, 5, 0.7],
  [486, 166, 5, 1.6],
  [64, 250, 6, 0.5],
  [118, 268, 5, 2.4],
  [500, 246, 6, 1.2],
  [452, 272, 5, 2.8],
];
/** Beads of grease spat up: [x, y, r]. */
const BEADS: readonly (readonly [number, number, number])[] = [
  [190, 44, 3.2],
  [300, 38, 2.6],
  [398, 34, 3],
  [146, 82, 2.4],
  [440, 92, 2.6],
  [282, 20, 2],
  [228, 70, 2],
  [500, 140, 2.2],
];

function flakes(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < FLAKES.length; i++) {
    const [x, y, s, rot] = FLAKES[i];
    // an irregular shard: five to seven corners
    const nc = 5 + (i % 3);
    const pts: [number, number][] = [];
    for (let j = 0; j < nc; j++) {
      const a = rot + (j / nc) * TAU;
      const rr = s * (0.6 + 0.5 * hash(i, j));
      pts.push([x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr * 0.8]);
    }
    const shard = (): void => {
      ctx.beginPath();
      pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
    };
    shard();
    const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
    g.addColorStop(0, '#ffe8a0');
    g.addColorStop(0.45, i % 2 ? '#e8601c' : '#ffb040');
    g.addColorStop(1, '#7a200c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    // a stripe of fat across it
    ctx.strokeStyle = 'rgba(255,240,190,0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * 0.6 + x * 0.4, pts[0][1] * 0.6 + y * 0.4);
    ctx.lineTo(pts[Math.floor(nc / 2)][0] * 0.6 + x * 0.4, pts[Math.floor(nc / 2)][1] * 0.6 + y * 0.4);
    ctx.stroke();
  }
  for (const [x, y, r] of BEADS) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.15, 0, 0, TAU);
    ctx.fillStyle = '#ffcf6a';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: BX, y: BY, col: '#ff9a2a', reach: 300, dark: '#04121a', fill: '#1a4a5a', hot: '#fff0c0', rimCol: '#ffd890' });

export const EXTRACRISPY_CARD: CardSceneSpec = {
  id: 'extracrispy',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 165, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, dinerPx);
        neonCup(ctx);
        stools(ctx);
        L.surround(ctx, 0.6);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        knobs(ctx);
        flakes(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.18, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.42, 0.42),
};

registerCardScene(EXTRACRISPY_CARD);
