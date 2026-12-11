// Shells: one valve of a ribbed bivalve (a giant clam, a cockle, a scallop) painted pixel by pixel. Generic: the valve is
// the region between its lip (a curve across, zigzag where the ribs meet the other valve's) and its far edge (the
// bottom of a lower valve, the dome's top of an upper one), seen from the front. Its form is a dome whose face turns
// away towards the far edge and the sides; on it the ribs fan out from the far edge to the lip, crossed by growth
// ledges (scutes: frilled plates standing up off the ribs' crests, fine growth lines between); lit by one light wrapped
// round its forms with the water's or the sky's colour in the shade, occlusion in the grooves, a wet glint, the lip's
// edge catching the light; its colour in growth bands, crusted with coralline algae and weed towards the far edge.
//
// `shellValve(ctx, o)`: paint it (the context's own scale: crisp at any bake). Clam's Star (Michelin Star's card).

import { vnoise } from '../style/kit';
import { type Ctx, makeCanvas } from '../util';

export interface ShellOpts {
  /** Its middle across, and half its width at the lip. */
  cx: number;
  half: number;
  /** The lip (y at x) and the far edge (y at x: below the lip for a lower valve, above it for an upper one). */
  lip: (x: number) => number;
  far: (x: number) => number;
  /** 'lower': the bowl under the lip; 'upper': the lid over it. */
  side: 'lower' | 'upper';
  /** How many ribs across, their depth (units), and how much they draw together towards the far edge (0…1). */
  ribs: number;
  ribAmp?: number;
  converge?: number;
  /** The ribs' phase (radians): line a lower valve's crests up with the lid's troughs, so they lock. */
  phase?: number;
  /** Growth ledges from lip to far edge, and how far the frills stand up on the crests (units). */
  scutes?: number;
  scuteAmp?: number;
  /** The light: its direction (towards it: x right, y down, z out of the picture), its colour; the shade's colour. */
  light: [number, number, number];
  lightCol: string;
  shadeCol: string;
  /** The shell's colours: its body, its growth bands, a crust of coralline algae (patches), weed towards the far edge. */
  base: string;
  band?: string;
  crust?: string;
  weed?: string;
  /** How much of the water's (or air's) colour lies over it, and that colour. */
  fog?: number;
  fogCol?: string;
  /** A warm light from the lip's side (a glow inside the shell spilling over its edge): its colour and strength. */
  lipGlow?: string;
  lipGlowA?: number;
  seed?: number;
}

const rgbOf = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Paint a valve (see the module's comment). */
export function shellValve(ctx: Ctx, o: ShellOpts): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const lower = o.side === 'lower';
  // its box: across the lip, from the lip's extreme to the far edge's
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let x = o.cx - o.half; x <= o.cx + o.half; x += 2) {
    for (const y of [o.lip(x), o.far(x)]) {
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  const bx = Math.floor(o.cx - o.half - 2);
  const by = Math.floor(y0 - 2);
  const bw = Math.ceil(o.half * 2 + 4);
  const bh = Math.ceil(y1 - y0 + 4);
  const Wp = Math.max(2, Math.round(bw * k));
  const Hp = Math.max(2, Math.round(bh * k));
  const sd = o.seed ?? 3;
  const ribs = o.ribs;
  const ribAmp = o.ribAmp ?? 10;
  const conv = o.converge ?? 0.35;
  const phase = o.phase ?? 0;
  const scutes = o.scutes ?? 8;
  const scuteAmp = o.scuteAmp ?? 3;
  // the height of the detail (ribs, ledges, growth lines, crust) and where the valve is, a pixel each
  const h = new Float32Array(Wp * Hp);
  const inside = new Float32Array(Wp * Hp);
  const dd = new Float32Array(Wp * Hp);
  const qq = new Float32Array(Wp * Hp);
  const rr = new Float32Array(Wp * Hp);
  for (let i = 0; i < Wp; i++) {
    const x = bx + (i + 0.5) / k;
    const yl = o.lip(x);
    const yf = o.far(x);
    const span = Math.abs(yf - yl);
    for (let j = 0; j < Hp; j++) {
      const y = by + (j + 0.5) / k;
      const p = j * Wp + i;
      const d = lower ? (y - yl) / (yf - yl || 1) : (yl - y) / (yl - yf || 1);
      // (antialiased: a pixel's coverage across the lip and the far edge)
      const eL = (lower ? y - yl : yl - y) * k + 0.5;
      const eF = (lower ? yf - y : y - yf) * k + 0.5;
      const cov = sat(eL) * sat(eF) * sat(span * k);
      inside[p] = cov;
      if (cov <= 0) continue;
      const dc = sat(d);
      const q = Math.max(-1.2, Math.min(1.2, (x - o.cx) / (o.half * (1 - conv * dc))));
      const ph = (q + 1) * 0.5 * ribs * Math.PI * 2 + phase;
      // (a rib: rounded crests, narrower troughs)
      const c = Math.cos(ph);
      const rib = lower ? 0.5 + 0.5 * c : 0.5 - 0.5 * c;
      const ribH = ribAmp * (1 - 0.45 * dc) * Math.pow(rib, 0.7);
      // (the ledges: each rises slowly from the lip's side and drops sharply; they stand up as frills on the crests)
      const g = dc * scutes + 0.55 * (vnoise(x / 11, y / 11, sd) - 0.5) + 0.3 * (vnoise(x / 4, y / 4, sd + 3) - 0.5);
      const fr = g - Math.floor(g);
      const ledge = scuteAmp * fr * fr * (0.35 + 0.65 * Math.pow(rib, 1.6)) * (0.4 + 0.6 * dc);
      // (fine growth lines between, and the crust's lumps)
      const fine = 0.3 * Math.sin(dc * scutes * 4.5 + vnoise(x / 9, y / 30, sd + 5) * 5);
      const crust = 2.2 * Math.pow(vnoise(x / 5, y / 5, sd + 9), 3) + 1.2 * vnoise(x / 2.2, y / 2.2, sd + 11);
      h[p] = ribH + ledge + fine + crust;
      dd[p] = dc;
      qq[p] = q;
      rr[p] = rib;
    }
  }
  // (each point against its neighbours': grooves sit below, for the occlusion)
  const R = Math.max(1, Math.round(3 * k));
  const tmp = new Float32Array(Wp * Hp);
  const blur = new Float32Array(Wp * Hp);
  for (let j = 0; j < Hp; j++) {
    let s = 0;
    for (let i = -R; i <= R; i++) s += h[j * Wp + Math.min(Wp - 1, Math.max(0, i))];
    for (let i = 0; i < Wp; i++) {
      tmp[j * Wp + i] = s / (2 * R + 1);
      s += h[j * Wp + Math.min(Wp - 1, i + R + 1)] - h[j * Wp + Math.max(0, i - R)];
    }
  }
  for (let i = 0; i < Wp; i++) {
    let s = 0;
    for (let j = -R; j <= R; j++) s += tmp[Math.min(Hp - 1, Math.max(0, j)) * Wp + i];
    for (let j = 0; j < Hp; j++) {
      blur[j * Wp + i] = s / (2 * R + 1);
      s += tmp[Math.min(Hp - 1, j + R + 1) * Wp + i] - tmp[Math.max(0, j - R) * Wp + i];
    }
  }
  const [lx0, ly0, lz0] = o.light;
  const ll = Math.hypot(lx0, ly0, lz0) || 1;
  const [lx, ly, lz] = [lx0 / ll, ly0 / ll, lz0 / ll];
  const LC = rgbOf(o.lightCol);
  const SC = rgbOf(o.shadeCol);
  const BASE = rgbOf(o.base);
  const BAND = rgbOf(o.band ?? o.base);
  const CRUST = rgbOf(o.crust ?? o.base);
  const WEED = rgbOf(o.weed ?? o.base);
  const FOG = rgbOf(o.fogCol ?? o.shadeCol);
  const fog = o.fog ?? 0;
  const GL = rgbOf(o.lipGlow ?? '#ffd27a');
  const glA = o.lipGlowA ?? 0;
  const img = new ImageData(Wp, Hp);
  const px = img.data;
  for (let j = 0; j < Hp; j++) {
    const y = by + (j + 0.5) / k;
    for (let i = 0; i < Wp; i++) {
      const p = j * Wp + i;
      const cov = inside[p];
      if (cov <= 0) continue;
      const x = bx + (i + 0.5) / k;
      const d = dd[p];
      const q = qq[p];
      // the dome: its face turns to the sides and away towards the far edge
      const nx0 = Math.max(-0.92, Math.min(0.92, q * 0.78));
      const ny0 = (lower ? 1 : -1) * (0.12 + 0.72 * d * d);
      const nz0 = Math.sqrt(Math.max(0.05, 1 - nx0 * nx0 - ny0 * ny0));
      const hx = (h[j * Wp + Math.min(Wp - 1, i + 1)] - h[j * Wp + Math.max(0, i - 1)]) * k * 0.5;
      const hy = (h[Math.min(Hp - 1, j + 1) * Wp + i] - h[Math.max(0, j - 1) * Wp + i]) * k * 0.5;
      // (the ribs' big folds lean the face hard; the ledges and crust less)
      const q1 = qq[j * Wp + Math.min(Wp - 1, i + 1)];
      const q0 = qq[j * Wp + Math.max(0, i - 1)];
      const ribSlope = -Math.sin((q + 1) * 0.5 * ribs * Math.PI * 2 + phase) * (lower ? 1 : -1) * ribAmp * 0.5 * (1 - 0.45 * d) * ribs * Math.PI * ((q1 - q0) * k * 0.5);
      let nx = nx0 - hx * 0.5 - ribSlope * 0.9;
      let ny = ny0 - hy * 0.5;
      let nz = nz0;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const ndl = nx * lx + ny * ly + nz * lz;
      const dif = sat((ndl + 0.3) / 1.3);
      // (the shade's colour from the water below and in front; occlusion in the grooves)
      const amb = 0.42 + 0.3 * sat(ny * 0.5 + 0.5);
      const occ = sat(1 + (h[p] - blur[p]) * 0.16);
      // its colour: the body in growth bands, crusted in patches, weedy towards the far edge
      const bandK = Math.pow(vnoise(d * 7 + 0.3, sd * 3.1, sd + 21), 2) * 0.8;
      const crustK = sat((vnoise(x / 26, y / 26, sd + 31) * 0.7 + vnoise(x / 9, y / 9, sd + 33) * 0.4 - 0.62) * 4) * (0.3 + 0.7 * d);
      const weedK = sat((d - 0.62) * 2.6) * (0.5 + 0.5 * vnoise(x / 7, y / 5, sd + 41));
      let ar = BASE[0] + (BAND[0] - BASE[0]) * bandK;
      let ag = BASE[1] + (BAND[1] - BASE[1]) * bandK;
      let ab = BASE[2] + (BAND[2] - BASE[2]) * bandK;
      ar += (CRUST[0] - ar) * crustK;
      ag += (CRUST[1] - ag) * crustK;
      ab += (CRUST[2] - ab) * crustK;
      ar += (WEED[0] - ar) * weedK;
      ag += (WEED[1] - ag) * weedK;
      ab += (WEED[2] - ab) * weedK;
      // (the ledges' tops paler: fresh shell where they stand up)
      const lift = sat((h[p] - blur[p]) * 0.2) * 0.25;
      ar += (255 - ar) * lift;
      ag += (250 - ag) * lift;
      ab += (240 - ab) * lift;
      let r = (ar / 255) * (LC[0] * dif + SC[0] * amb * (1 - dif * 0.6)) * occ;
      let g = (ag / 255) * (LC[1] * dif + SC[1] * amb * (1 - dif * 0.6)) * occ;
      let b = (ab / 255) * (LC[2] * dif + SC[2] * amb * (1 - dif * 0.6)) * occ;
      // a wet glint: the light's reflection off the domed face, broken by the ledges
      const rz = 2 * ndl * nz - lz;
      const spec = Math.pow(sat(rz), 22) * 0.55 * (1 - crustK * 0.7) * (1 - weedK);
      r += LC[0] * spec;
      g += LC[1] * spec;
      b += LC[2] * spec;
      // the lip's edge: the shell's thickness catching the light, and a glow from inside spilling over it
      const edge = sat(1 - d / 0.05);
      r += (255 - r) * edge * 0.35 + GL[0] * glA * Math.pow(sat(1 - d / 0.3), 2);
      g += (250 - g) * edge * 0.35 + GL[1] * glA * Math.pow(sat(1 - d / 0.3), 2);
      b += (235 - b) * edge * 0.3 + GL[2] * glA * Math.pow(sat(1 - d / 0.3), 2);
      // the water's colour over it
      r += (FOG[0] - r) * fog;
      g += (FOG[1] - g) * fog;
      b += (FOG[2] - b) * fog;
      const o4 = p * 4;
      px[o4] = r;
      px[o4 + 1] = g;
      px[o4 + 2] = b;
      px[o4 + 3] = cov * 255;
    }
  }
  const [c, x] = makeCanvas(Wp, Hp);
  x.putImageData(img, 0, 0);
  ctx.drawImage(c, bx, by, bw, bh);
}
