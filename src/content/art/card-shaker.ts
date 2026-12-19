// Herb Shaker's card (Common: a still; Common batch 14, the gate's SH1, the maraca). The card adds crit chance and stun
// chance, so the picture is a pair of maracas made of herb shakers, rattled so hard that herbs burst from their holes
// with crit stars and stun swirls: two painted gourd maracas crossed in the air at a night fiesta, each topped with a
// herb shaker's chrome cap, green herb flakes bursting out of the caps' holes. The rattle is told with crisp shake lines
// round each gourd, never a blur. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the gourds' own glow. Each is a painted lantern: its
// shell glows warm from within (hottest at its edges, where the light comes through it thinnest), its painted bands
// (a red zigzag, teal dots, yellow and green stripes) glowing through like stained glass; the glow lights the chrome caps
// from below and the wooden handles from above. The plaza far behind is only a dim night (strings of small bokeh, the
// papel picado's cut-paper flags at the top corners in silhouette), indigo against the gourds' gold (warm against cool).
//
// Far to near: the night (an indigo sky, a far string of lights as small bokeh, the dark outline of the plaza's
// rooftops and a bell tower far below), the papel picado at the top corners; traced pixel by pixel with march.ts as
// solids, every edge inked: the two maracas (each a painted gourd, the chrome cap of a herb shaker on its top with its
// holes, a turned wooden handle with a red cord wound round its neck, a knob at its end); then the rattle: crisp shake
// lines beside each gourd, bold herb flakes bursting from the holes (each a crisp inked leaf-flake, a few big), crit
// stars and stun swirls among them. All still.
//
// Scale: the pair about two thirds of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#0c0612';

// ——— the camera (world units: z up, y away from us) ———

const CAM = camera({ cx: 280, cy: 196, k: 900, pitch: (4 * Math.PI) / 180, dist: 9 });

/** The plaza's night light: cool, from above and the right (the far lights), for the chrome's glints. */
const SKY = norm([0.5, -0.4, 0.8]);
/** The plaza's warm lights' key on the gourds' volume: from above and the left, in front. */
const KEY = norm([-0.55, -0.6, 0.6]);

// ——— the maracas ———

interface Maraca {
  /** The gourd's middle (world), its axis (from the handle up through the gourd), and two axes across it. */
  c: V3;
  a: V3;
  u: V3;
  v: V3;
  /** Its seed (its paint's offsets). */
  seed: number;
}
const mkMaraca = (c: V3, a0: V3, seed: number): Maraca => {
  const a = norm(a0);
  const u = norm(cross([0, 1, 0], a));
  const v = cross(a, u);
  return { c, a, u, v, seed };
};
const MARACAS: Maraca[] = [mkMaraca([-0.82, 0.05, 0.5], [-0.42, 0.18, 1], 1), mkMaraca([0.86, -0.08, 0.42], [0.46, -0.12, 1], 2)];
/** The gourd's radii: across, and along its axis (an egg, fuller below). */
const GR = 0.56;
const GA = 0.64;
/** The cap: where it sits on the gourd (along the axis), its radius and height. */
const CAP_Z = 0.5;
const CAP_R = 0.36;
/** The handle: its length below the gourd and its radius. */
const HAN0 = -0.52;
const HAN1 = -2.3;

/** A point in a maraca's frame: along its axis (z), across (x, y). */
function local(m: Maraca, p: V3): V3 {
  const q = sub(p, m.c);
  return [dot(q, m.u), dot(q, m.v), dot(q, m.a)];
}

/** Part ids: 1 + 10k the gourd, 2 + 10k the cap, 3 + 10k the handle, 4 + 10k the cord, 5 + 10k the knob. */
const D = new Float64Array(32);

function maracaParts(m: Maraca, k: number, p: V3): void {
  const [x, y, z] = local(m, p);
  const r = len2(x, y);
  // the gourd: an egg (fuller below), its top cut flat where the cap sits
  const zz = z < 0 ? z / (GA * 1.02) : z / (GA * 0.92);
  let g = (len2(r / GR, zz) - 1) * Math.min(GR, GA) * 0.9;
  g = Math.max(g, z - CAP_Z - 0.02);
  D[1 + 10 * k] = g;
  // the cap: a short chrome cylinder with a domed top, seated on the cut
  const cz = z - CAP_Z;
  const cyl = Math.max(r - CAP_R, Math.abs(cz - 0.07) - 0.1);
  const dome = Math.max(len3(x, y, (cz - 0.14) * 2.2) - CAP_R, -(cz - 0.14));
  // (the dome's distance is stretched 2.2 times along the axis: scaled back to stay under the truth; a bead round the
  // cap's foot)
  D[2 + 10 * k] = Math.min(cyl, dome * 0.45, len2(r - CAP_R, cz) - 0.035);
  // the handle: a turned wooden stick tapering down from the gourd, a knob at its end
  const t = Math.max(HAN1, Math.min(HAN0, z));
  const rad = 0.1 - 0.025 * smooth(HAN0, HAN1, t) + 0.02 * smooth(HAN0 + 0.15, HAN0, t);
  D[3 + 10 * k] = (len2(r, z - t) - rad) * 0.9;
  // the cord wound round its neck: three rings
  let cord = 9;
  for (let i = 0; i < 3; i++) {
    const zc = HAN0 - 0.2 - i * 0.085;
    cord = Math.min(cord, len2(r - 0.11, z - zc) - 0.042);
  }
  D[4 + 10 * k] = cord;
  D[5 + 10 * k] = len3(x, y, (z - HAN1) * 1.1) - 0.14;
}

function sdf(p: V3): number {
  let m = 9;
  for (let k = 0; k < 2; k++) {
    const M = MARACAS[k];
    const q = sub(p, M.c);
    const along = dot(q, M.a);
    const across = len3(q[0] - M.a[0] * along, q[1] - M.a[1] * along, q[2] - M.a[2] * along);
    const b = Math.max(across - GR - 0.08, along - CAP_Z - 0.35, HAN1 - 0.25 - along);
    if (b > 0.06) m = Math.min(m, b);
    else {
      maracaParts(M, k, p);
      m = Math.min(m, D[1 + 10 * k], D[2 + 10 * k], D[3 + 10 * k], D[4 + 10 * k], D[5 + 10 * k]);
    }
  }
  return m;
}
function partAt(p: V3): number {
  D.fill(9);
  maracaParts(MARACAS[0], 0, p);
  maracaParts(MARACAS[1], 1, p);
  let m = 9;
  let id = 0;
  for (let i = 1; i < D.length; i++) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— shading ———

/** The gourds' glow on a point outside them (their handles, their caps): from each gourd's middle. */
function glowOn(p: V3, n: V3): number {
  let g = 0;
  for (const M of MARACAS) {
    const l = sub(M.c, p);
    const dl = len3(l[0], l[1], l[2]);
    g += Math.max(0, dot(n, l) / dl) / (1 + ((dl - 0.4) / 0.6) ** 2);
  }
  return g;
}

/** The gourd's paint, by where a point is on it: bands round it (latitude) and patterns along them (longitude). */
function gourdPaint(M: Maraca, x: number, y: number, z: number): RGB {
  const lat = z / GA;
  const lon = Math.atan2(y, x) + M.seed * 0.7;
  // the shell's own colour: warm gourd yellow
  let c: RGB = hx('#ffc860');
  // a red zigzag round its middle
  const zb = lat - 0.02 - (Math.abs(((lon * 6) / Math.PI + 20) % 2 - 1) - 0.5) * 0.22;
  if (Math.abs(zb) < 0.1) c = hx('#e8301a');
  // teal dots in a band above it
  const dl = lat - 0.36;
  if (Math.abs(dl) < 0.12) {
    const cell = Math.round((lon * 7) / Math.PI);
    const du = (lon * 7) / Math.PI - cell;
    if (len2(du * 0.9, dl / 0.12) < 0.42) c = hx('#18a8a0');
  }
  // green and teal stripes below
  if (Math.abs(lat + 0.32) < 0.05) c = hx('#3aa030');
  if (Math.abs(lat + 0.48) < 0.035) c = hx('#18a8a0');
  if (Math.abs(lat + 0.2) < 0.025) c = hx('#ffe080');
  // a band of magenta petals near the top
  const pl = lat - 0.62;
  if (Math.abs(pl) < 0.1) {
    const cell = Math.round((lon * 5) / Math.PI);
    const du = (lon * 5) / Math.PI - cell;
    if (len2(du, pl / 0.1) < 0.5) c = hx('#d0287a');
  }
  return c;
}

function shadeGourd(M: Maraca, p: V3, n: V3, d: V3): RGB {
  const [x, y, z] = local(M, p);
  const nv = Math.max(0, -dot(n, d));
  const paint = gourdPaint(M, x, y, z);
  // the glow from within, through the shell: warm, hottest at its edges (the shell thinnest to the eye) and its middle
  // (the lamp behind it), the paint glowing through like stained glass
  const thru = 0.7 + 0.5 * (1 - nv) ** 2 + 0.25 * nv ** 4;
  let c: RGB = [paint[0] * 1.05, paint[1] * 0.82, paint[2] * 0.6];
  c = mul3(c, thru * 1.2);
  // the light through its thin edges: a hot gold rim inside the ink
  c = add3(c, hx('#ffb040'), 0.9 * (1 - nv) ** 3);
  // the shell's grain: faint fibres along it
  c = mul3(c, 0.9 + 0.12 * fbm(Math.atan2(y, x) * 8 + M.seed, z * 3, 2));
  // the side away from the other maraca and the bottom a little deeper, so it rounds
  c = mul3(c, 0.78 + 0.22 * smooth(-0.9, 0.4, z / GA));
  // its volume: a terminator from the plaza's light above and to the left, the shade side taking a cool magenta
  // bounce from the night (warm glow against cool), the painted bands raised a little (a dark line at each edge)
  const kl = dot(n, KEY);
  c = mul3(c, 0.5 + 0.62 * smooth(-0.45, 0.5, kl));
  c = add3(c, hx('#7a34b0'), 0.55 * smooth(0.0, -0.8, kl) * (1 - nv) ** 0.5);
  const p2 = gourdPaint(M, x, y, z + 0.014);
  const p3 = gourdPaint(M, x * 0.985 - y * 0.02, y * 0.985 + x * 0.02, z);
  if (p2[0] !== paint[0] || p2[1] !== paint[1] || p3[0] !== paint[0] || p3[1] !== paint[1]) c = mul3(c, 0.55);
  // the night's cool on its top, a crisp glint of the far lights (a lacquered shell)
  const r = reflect(d, n);
  c = add3(c, hx('#9ab0ff'), 0.25 * smooth(0.3, 0.9, dot(n, SKY)));
  c = add3(c, hx('#ffffff'), 0.7 * smooth(0.975, 0.993, dot(r, SKY)));
  // the lacquer: a long soft streak of the far lights down its lit side, and a crisp one
  c = add3(c, hx('#fff4e0'), 0.35 * smooth(0.82, 0.95, dot(r, KEY)));
  c = add3(c, hx('#ffffff'), 0.55 * smooth(0.97, 0.988, dot(r, KEY)));
  return c;
}

function shadeCap(M: Maraca, p: V3, n: V3, d: V3): RGB {
  const [x, y, z] = local(M, p);
  const r = reflect(d, n);
  const cz = z - CAP_Z;
  // chrome: the night mirrored above, the gourd's gold mirrored below, the far lights' glint
  let c: RGB = lerp3(hx('#5a4020'), hx('#3a4670'), smooth(-0.3, 0.4, dot(r, M.a)));
  c = add3(c, hx('#ffb040'), 1.9 * smooth(0.1, -0.6, dot(r, M.a)));
  c = add3(c, hx('#c8d4ff'), 0.9 * smooth(0.4, 0.9, dot(r, SKY)));
  // a bright rim round its edge
  c = add3(c, hx('#fff0d8'), 1.2 * (1 - Math.max(0, -dot(n, d))) ** 4);
  c = add3(c, hx('#ffffff'), 1.6 * smooth(0.95, 0.99, dot(r, SKY)));
  // the holes on its dome: dark, a fleck of green herb in each
  if (cz > 0.14) {
    const rr = len2(x, y) / CAP_R;
    const ring = Math.round(rr * 2.4);
    if (ring > 0) {
      const n0 = ring * 5;
      const a = Math.atan2(y, x) + ring * 0.4;
      const ca = Math.round((a / (Math.PI * 2)) * n0);
      const da = (a / (Math.PI * 2)) * n0 - ca;
      const dr = rr * 2.4 - ring;
      if (len2(da * 0.8, dr) < 0.34) c = len2(da, dr) < 0.16 ? hx('#4aa028') : hx('#0a0806');
    } else if (rr < 0.14) c = hx('#0a0806');
  }
  return c;
}

function shadeHandle(id: number, p: V3, n: V3, d: V3): RGB {
  const k = id >= 10 ? 1 : 0;
  const M = MARACAS[k];
  const [x, y, z] = local(M, p);
  const part = id % 10;
  let alb: RGB;
  if (part === 4) alb = Math.floor((Math.atan2(y, x) * 4) / Math.PI + z * 30) % 2 === 0 ? hx('#d02818') : hx('#a01810');
  else {
    // turned wood: warm honey, its grain running along it, rings where it was turned
    const gr = fbm(Math.atan2(y, x) * 2 + M.seed * 3, z * 14, 3);
    alb = lerp3(hx('#8a4a1c'), hx('#e0a058'), smooth(0.3, 0.72, gr));
    // its grain: dark streaks running along it
    if (Math.abs(Math.sin(Math.atan2(y, x) * 7 + 3 * fbm(z * 3, M.seed, 2))) < 0.12) alb = mul3(alb, 0.6);
    if (part === 5 || Math.abs(((z * 9) % 1) + 1) % 1 < 0.06) alb = mul3(alb, 0.75);
  }
  const g = glowOn(p, n);
  let c = mul3(alb, 0.06);
  c = add3(c, [alb[0] * 0.3, alb[1] * 0.35, alb[2] * 0.7], 0.45 * smooth(-0.2, 0.9, dot(n, SKY)));
  c = add3(c, [alb[0] * 1.5, alb[1] * 1.0, alb[2] * 0.45], 1.6 * g);
  // lit like the gourds' volume: the plaza's warm key on its left, a cool magenta on its right
  c = add3(c, [alb[0] * 1.1, alb[1] * 0.85, alb[2] * 0.45], 1.1 * smooth(0.0, 0.8, dot(n, KEY)));
  c = mul3(c, 0.55 + 0.45 * smooth(-0.6, 0.2, dot(n, KEY)));
  c = add3(c, hx('#6a3a90'), 0.35 * smooth(0.1, -0.7, dot(n, KEY)));
  // shade where the other handle crosses close
  const o = MARACAS[1 - k];
  const oq = sub(p, o.c);
  const oz = dot(oq, o.a);
  const od = len3(oq[0] - o.a[0] * oz, oq[1] - o.a[1] * oz, oq[2] - o.a[2] * oz);
  if (oz < HAN0) c = mul3(c, 0.5 + 0.5 * smooth(0.1, 0.32, od));
  const r = reflect(d, n);
  c = add3(c, hx('#fff0d8'), 0.5 * smooth(0.92, 0.98, dot(r, SKY)));
  c = add3(c, hx('#ffb048'), 1.5 * (1 - Math.max(0, -dot(n, d))) ** 2.5 * smooth(-1.4, 0.3, z - HAN0 + 0.6));
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  const k = id >= 10 ? 1 : 0;
  const part = id % 10;
  if (part === 1) return shadeGourd(MARACAS[k], p, n, d);
  if (part === 2) return shadeCap(MARACAS[k], p, n, d);
  return shadeHandle(id, p, n, d);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.2;
  return 2.2;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 6, 13, 0.002, 100);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    if (!id) return null;
    return { id, c: shade(id, p, normalAt(sdf, p, 0.002), d) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 100);
}

// ——— the night ———

/** The plaza's skyline: a far row of rooftops (and the church's dome), a nearer row with the bell tower. */
const farRoof = (x: number): number => 236 - 8 * Math.floor(1.5 + 1.5 * Math.sin(x * 0.06 + 1)) - 26 * Math.max(0, 1 - ((x - 120) / 30) ** 2) ** 0.5;
const nearRoof = (x: number): number => {
  let y = 256 - 12 * Math.floor(1.5 + 1.5 * Math.sin(x * 0.04));
  // the bell tower at the right: its shaft, its belfry, a little cupola
  if (Math.abs(x - 468) < 15) y = 176;
  if (Math.abs(x - 468) < 9) y = Math.min(y, 160 + Math.abs(x - 468) * 1.2);
  return y;
};
function nightPx(x: number, y: number, o: Float32Array): void {
  // an indigo night, deeper at the top, a warm haze low down where the plaza's lights are
  let c = lerp3(hx('#0a0a26'), hx('#1e1440'), smooth(0, 300, y));
  c = add3(c, hx('#3a1a22'), smooth(170, 300, y) * 0.8);
  const fr = farRoof(x);
  if (y > fr) c = lerp3(hx('#261a40'), hx('#2a1c3e'), smooth(fr, 300, y));
  if (y > fr && y < fr + 1.6) c = hx('#5a3a5a');
  const nr = nearRoof(x);
  if (y > nr) {
    c = lerp3(hx('#140e20'), hx('#1a1024'), smooth(nr, 300, y));
    if (y < nr + 1.6) c = hx('#7a4a48');
    // lit windows: small warm squares in rows
    const wx = Math.floor(x / 14);
    const wy = Math.floor((y - nr) / 12);
    const fx = x / 14 - wx;
    const fy = (y - nr) / 12 - wy;
    if (wy >= 1 && hash(wx, wy + 7) > 0.72 && fx > 0.3 && fx < 0.7 && fy > 0.25 && fy < 0.75) c = hx('#c88a3a');
    // the belfry's arch lit warm
    if (Math.abs(x - 468) < 5 && y > 182 && y < 196) c = hx('#e0a048');
  }
  put(o, c);
}

/** The plaza's string of lights far behind: small soft bokeh, warm and a few cool, dim. */
function bokeh(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [y0, sag, n, ph] of [
    [196, 18, 22, 0],
    [214, 12, 26, 1],
  ] as [number, number, number, number][]) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = t * W;
      const y = y0 + sag * Math.sin(t * Math.PI * 3 + ph) * 0.5 + sag * 4 * t * (1 - t) * 0.4;
      const warm = hash(i, ph + 4) > 0.25;
      const r = 3 + 2.5 * hash(i, ph + 5);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2);
      g.addColorStop(0, rgba(warm ? '#ffc070' : '#80c8ff', 0.6));
      g.addColorStop(0.45, rgba(warm ? '#ff9040' : '#60a0ff', 0.26));
      g.addColorStop(1, rgba('#000000', 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    }
  }
  ctx.restore();
}

/** Papel picado: cut-paper flags on a string across each top corner, in near silhouette, a cut pattern in each. */
function picado(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, cols: string[]): void {
  ctx.save();
  const n = 4;
  ctx.strokeStyle = '#2a2030';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 14, x1, y1);
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * ((x0 + x1) / 2) + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * ((y0 + y1) / 2 + 14) + t * t * y1;
    const w = 22;
    const h = 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.08 * (hash(i, 3) - 0.5));
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    for (let k = 4; k >= 0; k--) ctx.lineTo(-w / 2 + (k * w) / 4 + (k % 2 ? 0 : 0), h - (k % 2 ? 4 : 0));
    ctx.closePath();
    ctx.fillStyle = cols[i % cols.length];
    ctx.fill();
    // the cut pattern: a flower and dots
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ctx.moveTo(0, h * 0.45);
      ctx.ellipse(Math.cos(a) * 3.6, h * 0.45 + Math.sin(a) * 3.6, 2.4, 1.4, a, 0, Math.PI * 2);
    }
    for (const dx of [-7, 7]) ctx.rect(dx - 1.2, 5, 2.4, 2.4);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ——— the rattle ———

/** Where each gourd is on the card, and its axis's direction there. */
const ON_CARD = MARACAS.map((M) => {
  const c = CAM.proj(M.c);
  const top = CAM.proj(addV(M.c, M.a, CAP_Z + 0.15));
  const r = (CAM.proj(addV(M.c, M.u, GR))[0] - c[0]) * Math.sign(M.u[0]);
  return { c, top, r: Math.abs(r) };
});

function inked(ctx: Ctx, draw: () => void, fill: string, w = 2): void {
  draw();
  ctx.lineWidth = w;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Crisp shake lines: short curved arcs either side of each gourd, three a side, the middle one longest. */
function shakeLines(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const { c, r } of ON_CARD) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const rr = r + 14 + i * 9;
        const span = (i === 1 ? 0.55 : 0.4) - i * 0.04;
        const a0 = side > 0 ? -span : Math.PI - span;
        for (const [w, col] of [
          [5, INK],
          [2.6, '#fff4d8'],
        ] as [number, string][]) {
          ctx.lineWidth = w;
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.arc(c[0], c[1], rr, a0, a0 + span * 2);
          ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

/** A herb flake: a crisp, slightly curled leaf shard (oregano, basil), bold green with a lighter vein. */
function flake(ctx: Ctx, x: number, y: number, s: number, a: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.75, s * 0.9, -s * 0.2);
    ctx.lineTo(s * 0.6, s * 0.15);
    ctx.quadraticCurveTo(-s * 0.1, s * 0.6, -s, 0);
    ctx.closePath();
  };
  inked(ctx, path, col, 1.8);
  ctx.strokeStyle = rgba('#d8ff90', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-s * 0.8, 0);
  ctx.quadraticCurveTo(0, -s * 0.2, s * 0.6, -s * 0.1);
  ctx.stroke();
  ctx.restore();
}

/** A soft glow behind a star or a swirl, so it sits in the light (added). */
function glowDot(ctx: Ctx, x: number, y: number, r: number, col: string): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, 0.35));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** A crit star: five-pointed, yellow, inked, a hot middle. */
function star(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  const path = (): void => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const t = a + (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      if (i) ctx.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
      else ctx.moveTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
    }
    ctx.closePath();
  };
  glowDot(ctx, x, y, r * 2.2, '#ffd040');
  inked(ctx, path, '#ffd830', 3);
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

/** A stun swirl: a crisp spiral, pale violet, inked. */
function swirl(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const ang = a + t * Math.PI * 3.6;
    const rr = r * (0.15 + 0.85 * t);
    pts.push([x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.8]);
  }
  glowDot(ctx, x, y, r * 1.8, '#b080ff');
  ctx.save();
  ctx.lineCap = 'round';
  for (const [w, col] of [
    [8, INK],
    [4.4, '#efe0ff'],
  ] as [number, string][]) {
    ctx.lineWidth = w;
    ctx.strokeStyle = col;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  }
  ctx.restore();
}

/** The burst: from each cap's holes, bold herb flakes fanning up and out, crit stars and stun swirls among them. */
function burst(ctx: Ctx): void {
  const greens = ['#3a9a28', '#4ab030', '#2a7a20', '#5ac040'];
  ON_CARD.forEach(({ c, top }, k) => {
    const ax = top[0] - c[0];
    const ay = top[1] - c[1];
    const base = Math.atan2(ay, ax);
    // spurts: short crisp streaks out of the holes, then the flakes riding them
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = base + (i - 2) * 0.28;
      for (const [w, col] of [
        [7, INK],
        [4, '#7ad040'],
      ] as [number, string][]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(top[0] + Math.cos(a) * 10, top[1] + Math.sin(a) * 10);
        ctx.lineTo(top[0] + Math.cos(a) * (30 + 8 * (i % 2)), top[1] + Math.sin(a) * (30 + 8 * (i % 2)));
        ctx.stroke();
      }
    }
    ctx.restore();
    for (let i = 0; i < 9; i++) {
      const a = base + (hash(i, k + 3) - 0.5) * 2.6 + (k ? 0.5 : -0.5);
      const sa = Math.sin(a);
      // pulled in (never past 26 px from the holes) so every flake stays whole inside the shop's crop (its top ~36, a flake ~8 px each way)
      const dist = Math.max(26, Math.min(36 + 34 * hash(i, k + 7) ** 0.8, sa < 0 ? (top[1] - 48) / -sa : 1e9));
      const x = top[0] + Math.cos(a) * dist;
      const y = top[1] + sa * dist;
      flake(ctx, x, y, 10 + 6 * hash(i, k + 9), a + hash(i, k + 11) * 3, greens[i % 4]);
    }
  });
  // stars and swirls: round the pair, where the flakes thin out
  star(ctx, 268, 72, 14, 0.2);
  star(ctx, 84, 150, 12, 0.5);
  star(ctx, 486, 160, 13, 0.1);
  swirl(ctx, 90, 82, 17, 2.2);
  swirl(ctx, 478, 90, 17, 1.1);
  swirl(ctx, 64, 236, 15, 1.6);
  star(ctx, 500, 236, 11, 0.3);
}

const [GX, GY] = (() => {
  const a = CAM.proj(MARACAS[0].c);
  const b = CAM.proj(MARACAS[1].c);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
})();
const L = keyLight({ x: GX, y: GY, col: '#ffa840', reach: 240, dark: '#06061a', fill: '#2a2a60', hot: '#fff0c0', rimCol: '#ffd080' });

export const SHAKER_CARD: CardSceneSpec = {
  id: 'shaker',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 140, r: 122 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, nightPx);
        bokeh(ctx);
        picado(ctx, -6, 150, 4, 18, ['#6a1838', '#154a60', '#704c10', '#1e4c1e']);
        picado(ctx, 410, 566, 18, 2, ['#704c10', '#6a1838', '#1e4c1e', '#154a60']);
        L.surround(ctx, 0.4);
        // the gourds' glow round them
        for (const { c, r } of ON_CARD) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(c[0], c[1], r * 0.5, c[0], c[1], r * 2.2);
          g.addColorStop(0, rgba('#ffa040', 0.48));
          g.addColorStop(1, rgba('#ff8020', 0));
          ctx.fillStyle = g;
          ctx.fillRect(c[0] - r * 2.2, c[1] - r * 2.2, r * 4.4, r * 4.4);
          ctx.restore();
        }
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        shakeLines(ctx);
        burst(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.25, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.45),
};

registerCardScene(SHAKER_CARD);
