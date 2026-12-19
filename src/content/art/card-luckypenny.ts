// Lucky Penny's card (Common: a still; Common batch 21, the gate's LP3, the penny press). The card makes a rare event's
// drop likelier, so the picture is the lucky drop: at a museum's souvenir corner a brass hand-crank penny press has just
// squashed a penny into a long oval token stamped with a pizza, and out of the slot with it, popped up into the air, has
// come a rare blue gem, glowing.
//
// Lit with the kit's lighting pass (keyLight): the one light is the gem, glowing ice blue from within (a white-hot heart,
// its facets each a shade of its own), the brightest thing in the picture. Its light lands hard on the brass: blue
// speculars down the cabinet's front, the dome, the crank wheel's rim and spokes, the tray's lip and the slot's mouth;
// it lights the token's copper face and pools on the marble floor, mirrored there as a blue streak. A dim warm fill from
// the museum's lamps far off keeps the brass gold in its shade (the contrast: warm brass against the gem's blue).
//
// Far to near: the souvenir corner (a teal-painted wall over a dark wainscot, a postcard spinner at the left, a glass
// shelf of snow globes at the right, dimly lit, textured), the marble floor's checkered tiles (veined, polished, the gem's
// pool); traced pixel by pixel with march.ts as solids, every edge inked: the press (its brass cabinet, a window on its
// roller dies, an engraved plaque, the domed top and its finial, the crank wheel with its red grip, the slot and its tray,
// the pedestal and its plinth), the token in the air before the slot, and the gem (cut as a brilliant, facet by facet).
//
// Scale: the press with its token and gem about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0a14';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the floor at z = 0) ———

const CAM = camera({ cx: 268, cy: 274, k: 840, pitch: 0.14, dist: 6 });
const EYE = CAM.eye;

// ——— the press ———

/** The cabinet: its middle, half sizes and corner radius. Its front face at y = CB.y - CB.hy. */
const CB = { x: 0, y: 0.1, z: 0.82, hx: 0.6, hy: 0.38, hz: 0.5, r: 0.07 };
const FRONT_Y = CB.y - CB.hy;
/** The press is turned a little on its own middle, its front towards the left, so its right side shows. */
const TURN = 0.36;
const TC = Math.cos(TURN);
const TS = Math.sin(TURN);
/** A world point (or direction) in the press's own frame. */
const toLocal = (p: V3): V3 => [CB.x + (p[0] - CB.x) * TC + (p[1] - CB.y) * TS, CB.y - (p[0] - CB.x) * TS + (p[1] - CB.y) * TC, p[2]];
const dirLocal = (n: V3): V3 => [n[0] * TC + n[1] * TS, -n[0] * TS + n[1] * TC, n[2]];
/** The dome on top and its finial. */
const DOME = { z: CB.z + CB.hz, rx: 0.54, ry: 0.34, rz: 0.26 };
const FIN: V3 = [0, CB.y, DOME.z + DOME.rz + 0.05];
const FIN_FOOT: V3 = [FIN[0], FIN[1], DOME.z + DOME.rz - 0.04];
/** The pedestal and its plinth. */
const PED = { hx: 0.36, hy: 0.24, z0: 0.1, z1: CB.z - CB.hz };
const PLINTH = { hx: 0.5, hy: 0.36, h: 0.1 };
/** The window on the dies (upper left of the front) and the plaque under it: their rectangles on the front face. */
const WIN = { x0: -0.48, x1: 0.06, z0: 0.82, z1: 1.12 };
const PLQ = { x0: -0.44, x1: 0.44, z0: 1.17, z1: 1.28 };
/** The slot (low in the middle of the front) and the tray under it. */
const SLOT = { x0: -0.17, x1: 0.17, z0: 0.43, z1: 0.5 };
const TRAY = { hx: 0.24, y0: FRONT_Y - 0.2, z: 0.39 };
/** The crank wheel on the front's right: its hub, radius, the rim's tube; the grip on its rim. */
const WH: V3 = [0.33, FRONT_Y - 0.1, 0.96];
const WR = 0.2;
const WT = 0.032;
const GRIP_A = 0.65;
const GRIP: V3 = [WH[0] + WR * Math.cos(GRIP_A), WH[1], WH[2] + WR * Math.sin(GRIP_A)];
/** The wheel's four spokes' ends on its rim, and the grip's stem and handle (held once: they run per march step). */
const SPOKES: V3[] = [0, 1, 2, 3].map((i) => {
  const a = (i / 4) * TAU + 0.3;
  return [WH[0] + Math.cos(a) * WR, WH[1], WH[2] + Math.sin(a) * WR];
});
const SHAFT_END: V3 = [WH[0], FRONT_Y + 0.02, WH[2]];
const GRIP_STEM: V3 = [GRIP[0], GRIP[1] - 0.06, GRIP[2]];
const GRIP_A0: V3 = [GRIP[0], GRIP[1] - 0.07, GRIP[2]];
const GRIP_A1: V3 = [GRIP[0], GRIP[1] - 0.24, GRIP[2]];

// ——— the token and the gem ———

/** The token: an elongated oval, in the air before the slot, tipped back a little to face us. Its frame: across, up
 *  its face, out of it (towards us). */
const TK: V3 = [-0.3, FRONT_Y - 0.78, 0.7];
const TK_A = 0.155;
const TK_B = 0.24;
const TK_T = 0.016;
const TK_ROT = 0.3;
const TK_TIP = 0.35;
const TU: V3 = [Math.cos(TK_ROT), 0, -Math.sin(TK_ROT)];
const TV: V3 = norm([Math.sin(TK_ROT) * Math.cos(TK_TIP), Math.sin(TK_TIP), Math.cos(TK_ROT) * Math.cos(TK_TIP)]);
const TN: V3 = norm([TU[1] * TV[2] - TU[2] * TV[1], TU[2] * TV[0] - TU[0] * TV[2], TU[0] * TV[1] - TU[1] * TV[0]]);
/** The gem: a brilliant, popped up above the slot to the right of the token; its size, its frame (tipped so its table
 *  faces us and up). */
const GEM: V3 = [0.22, FRONT_Y - 0.86, 0.64];
const GS = 0.25;
const G_TIP = 0.75;
const G_SPIN = 0.3;
/** The gem's facets: each a normal and how far its plane is (in the gem's own frame, z up through its table). */
const FACETS: [V3, number][] = (() => {
  const f: [V3, number][] = [[[0, 0, 1], 0.5]];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const e = 0.72;
    f.push([[Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], 0.86]);
    const a2 = a + TAU / 16;
    f.push([[Math.cos(a2) * Math.cos(0.32), Math.sin(a2) * Math.cos(0.32), Math.sin(0.32)], 0.97]);
    const e3 = -0.78;
    f.push([[Math.cos(a2) * Math.cos(e3), Math.sin(a2) * Math.cos(e3), Math.sin(e3)], 0.8]);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    f.push([[Math.cos(a), Math.sin(a), 0], 1]);
  }
  return f;
})();
/** The gem's frame: tipped about x (its table towards us), spun about z. World = R · local. */
const GR = (() => {
  const ct = Math.cos(G_TIP);
  const st = Math.sin(G_TIP);
  const cs = Math.cos(G_SPIN);
  const ss = Math.sin(G_SPIN);
  // local x, y, z axes in the world
  const ax: V3 = [cs, ss * ct, ss * st];
  const ay: V3 = [-ss, cs * ct, cs * st];
  const az: V3 = [0, -st, ct];
  return { ax, ay, az };
})();
const GLOW = CAM.proj(GEM);
/** The museum's dim warm lamps, from far up on the left. */
const WARM = norm([-0.5, -0.4, 0.75]);

/** A rounded box's distance. */
function rbox(x: number, y: number, z: number, hx2: number, hy: number, hz: number, r: number): number {
  const qx = Math.abs(x) - hx2 + r;
  const qy = Math.abs(y) - hy + r;
  const qz = Math.abs(z) - hz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
/** An ellipsoid's distance (approximate). */
function ellD(x: number, y: number, z: number, rx: number, ry: number, rz: number): number {
  const k0 = len3(x / rx, y / ry, z / rz);
  const k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
}
/** A segment's capsule. */
function seg(p: V3, a: V3, b: V3, r: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const t = sat((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return len3(px - bx * t, py - by * t, pz - bz * t) - r;
}

/** The gem's local coordinates of p, and its distance (the largest of its facets' planes) with the facet that wins. */
const GL: V3 = [0, 0, 0];
let gemFacet = 0;
function gemD(p: V3): number {
  const qx = p[0] - GEM[0];
  const qy = p[1] - GEM[1];
  const qz = p[2] - GEM[2];
  GL[0] = (qx * GR.ax[0] + qy * GR.ax[1] + qz * GR.ax[2]) / GS;
  GL[1] = (qx * GR.ay[0] + qy * GR.ay[1] + qz * GR.ay[2]) / GS;
  GL[2] = (qx * GR.az[0] + qy * GR.az[1] + qz * GR.az[2]) / GS;
  const l = len3(GL[0], GL[1], GL[2]);
  if (l > 1.6) return (l - 1.2) * GS;
  let d = -9;
  for (let i = 0; i < FACETS.length; i++) {
    const [n, h] = FACETS[i];
    const di = GL[0] * n[0] + GL[1] * n[1] + GL[2] * n[2] - h;
    if (di > d) {
      d = di;
      gemFacet = i;
    }
  }
  return d * GS * 0.9;
}

/** The token's local coordinates of p (across, up, out) and its distance. */
const TL: V3 = [0, 0, 0];
function tokenD(p: V3): number {
  const qx = p[0] - TK[0];
  const qy = p[1] - TK[1];
  const qz = p[2] - TK[2];
  TL[0] = qx * TU[0] + qy * TU[1] + qz * TU[2];
  TL[1] = qx * TV[0] + qy * TV[1] + qz * TV[2];
  TL[2] = qx * TN[0] + qy * TN[1] + qz * TN[2];
  const e = (len2(TL[0] / TK_A, TL[1] / TK_B) - 1) * TK_A;
  return len2(Math.max(e + 0.008, 0), Math.max(Math.abs(TL[2]) - TK_T + 0.008, 0)) + Math.min(Math.max(e + 0.008, Math.abs(TL[2]) - TK_T + 0.008), 0) - 0.008;
}

/** The press's parts: the nearest's distance and id. Ids: 1 the cabinet, 2 the dome and finial, 3 the pedestal and
 *  plinth, 4 the window's glass, 5 the plaque, 6 the wheel, 7 the grip, 8 the slot's mouth, 9 the tray, 10 the token,
 *  11 the gem. */
const D = [0, 0];
function partAt(p: V3): void {
  const q = toLocal(p);
  const [x, y, z] = q;
  let d = 9;
  let id = 0;
  // the cabinet, its window and plaque sunk into its front, its slot cut in
  const cy = y - CB.y;
  let dc = rbox(x - CB.x, cy, z - CB.z, CB.hx, CB.hy, CB.hz, CB.r);
  const inRect = (r: { x0: number; x1: number; z0: number; z1: number }, pad: number): number => Math.max(r.x0 - pad - x, x - r.x1 - pad, r.z0 - pad - z, z - r.z1 - pad);
  const front = y - FRONT_Y;
  // the window: recessed 0.03 behind a raised brass frame
  const wr = inRect(WIN, 0);
  dc = Math.max(dc, -Math.max(wr, -front - 0.03 + 0.06 - 0.06, front - 0.03));
  const sl = inRect(SLOT, 0);
  dc = Math.max(dc, -Math.max(sl, front - 0.12));
  if (dc < d) {
    d = dc;
    id = 1;
  }
  // the window's glass, set back
  if (wr < 0.02 && front < 0.06) {
    const dg = Math.max(wr, Math.abs(front - 0.03) - 0.004);
    if (dg < d) {
      d = dg;
      id = 4;
    }
  }
  // the plaque: a raised plate
  const dpq = rbox(x - (PLQ.x0 + PLQ.x1) / 2, front + 0.012, z - (PLQ.z0 + PLQ.z1) / 2, (PLQ.x1 - PLQ.x0) / 2, 0.016, (PLQ.z1 - PLQ.z0) / 2, 0.012);
  if (dpq < d) {
    d = dpq;
    id = 5;
  }
  // the slot's dark mouth, set back
  if (sl < 0.02) {
    const dm = Math.max(sl, Math.abs(front - 0.1) - 0.01);
    if (dm < d) {
      d = dm;
      id = 8;
    }
  }
  // the dome and its finial
  const dd = Math.max(ellD(x, cy, z - DOME.z, DOME.rx, DOME.ry, DOME.rz), DOME.z - z);
  const df = Math.min(len3(x - FIN[0], y - FIN[1], z - FIN[2]) - 0.06, seg(q, FIN_FOOT, FIN, 0.025));
  if (Math.min(dd, df) < d) {
    d = Math.min(dd, df);
    id = 2;
  }
  // the pedestal (tapering a little) and its plinth
  const taper = 1 + 0.25 * sat((PED.z1 - z) / (PED.z1 - PED.z0));
  const dpe = rbox(x, cy, z - (PED.z0 + PED.z1) / 2, PED.hx * taper, PED.hy * taper, (PED.z1 - PED.z0) / 2, 0.03);
  const dpl = rbox(x, cy, z - PLINTH.h / 2, PLINTH.hx, PLINTH.hy, PLINTH.h / 2, 0.025);
  if (Math.min(dpe, dpl) < d) {
    d = Math.min(dpe, dpl);
    id = 3;
  }
  // the tray: a brass scoop out under the slot, its lip turned up
  const ty = y - (FRONT_Y + TRAY.y0) / 2;
  const thy = (FRONT_Y - TRAY.y0) / 2;
  const tb = rbox(x, ty, z - TRAY.z, TRAY.hx, thy, 0.05, 0.02);
  const tin = rbox(x, ty, z - TRAY.z - 0.04, TRAY.hx - 0.03, thy - 0.03, 0.05, 0.015);
  const dt = Math.max(tb, -tin);
  if (dt < d) {
    d = dt;
    id = 9;
  }
  // the crank wheel: a rim, four spokes, a hub and a shaft back into the cabinet; the grip out from the rim
  const wx = x - WH[0];
  const wy = y - WH[1];
  const wz = z - WH[2];
  const wl = len2(wx, wz);
  if (wl < WR + 0.12 && Math.abs(wy) < 0.35) {
    let dw = len2(wl - WR, wy) - WT;
    for (const e of SPOKES) dw = Math.min(dw, seg(q, WH, e, 0.018));
    dw = Math.min(dw, len3(wx, wy * 1.6, wz) - 0.055, seg(q, WH, SHAFT_END, 0.03));
    if (dw < d) {
      d = dw;
      id = 6;
    }
    const dgp = Math.min(seg(q, GRIP, GRIP_STEM, 0.016), seg(q, GRIP_A0, GRIP_A1, 0.035));
    if (dgp < d) {
      d = dgp;
      id = 7;
    }
  } else d = Math.min(d, Math.max(wl - WR - 0.1, Math.abs(wy) - 0.3));
  // the token and the gem
  const dtk = tokenD(p);
  if (dtk < d) {
    d = dtk;
    id = 10;
  }
  const dg = gemD(p);
  if (dg < d) {
    d = dg;
    id = 11;
  }
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  partAt(p);
  return D[0];
};
function normalAtP(p: V3): V3 {
  const e = 0.0015;
  const a = sdf([p[0] + e, p[1] - e, p[2] - e]);
  const b = sdf([p[0] - e, p[1] - e, p[2] + e]);
  const c = sdf([p[0] - e, p[1] + e, p[2] - e]);
  const d = sdf([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

// ——— the printed and engraved words ———

/** Words drawn once at paint into masks and read per sample (dropped after the paint). */
interface Mask {
  w: number;
  h: number;
  a: Uint8Array;
}
let plaqueMask: Mask | null = null;
let tokenMask: Mask | null = null;
function buildMask(text: string, w: number, h: number, px: number): Mask {
  const [, g] = makeCanvas(w, h);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${px}px Fredoka, sans-serif`;
  g.fillText(text, w / 2, h / 2 + 2);
  const d = g.getImageData(0, 0, w, h).data;
  const a = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
  return { w, h, a };
}
/** A mask's coverage at (u, v), both 0…1 across it. */
function maskAt(m: Mask | null, u: number, v: number): number {
  if (!m || u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
  return m.a[Math.floor((1 - v) * m.h) * m.w + Math.floor(u * m.w)] / 255;
}

// ——— shading ———

/** The token's stamped slice's three pepperoni (across, up it). */
const STAMP_PEPS: [number, number][] = [
  [-0.22, -0.02],
  [0.22, -0.05],
  [0.0, -0.32],
];

/** The gem's light at p: its direction and strength (a small hot source). */
function gemAt(p: V3): [V3, number] {
  const dx = GEM[0] - p[0];
  const dy = GEM[1] - p[1];
  const dz = GEM[2] - p[2];
  const l = len3(dx, dy, dz);
  return [[dx / l, dy / l, dz / l], 2.2 / (1 + l * l * 2.4)];
}

/** Light a surface: the gem's blue key (with a hard specular), the museum's dim warm fill and a cool room fill. */
function light(alb: RGB, p: V3, n: V3, rd: V3, spec: number, rough: number, metal = 0): RGB {
  const [ld, li] = gemAt(p);
  const nd = dot(n, ld);
  // metal takes little of the key as diffuse: its blue comes as speculars and the gem's mirror
  const diff = (Math.max(0, nd) * 0.85 + 0.15 * Math.max(0, nd + 0.4)) * (1 - 0.4 * metal);
  const key = hx('#6ab8ff');
  let c: RGB = [(alb[0] * key[0] * diff * li) / 255, (alb[1] * key[1] * diff * li) / 255, (alb[2] * key[2] * diff * li) / 255];
  const wd = Math.max(0, dot(n, WARM));
  c = add3(c, [(alb[0] * 220) / 255, (alb[1] * 160) / 255, (alb[2] * 100) / 255], (0.32 * wd + 0.16) * (1 + 0.7 * metal));
  if (spec > 0) {
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, metal ? hx('#78c0ff') : hx('#d0ecff'), spec * Math.pow(Math.max(0, dot(n, hv)), rough) * li * (metal ? 1.6 : 1.6));
    const hw = norm([WARM[0] - rd[0], WARM[1] - rd[1], WARM[2] - rd[2]]);
    c = add3(c, hx('#ffe0a8'), spec * 0.35 * Math.pow(Math.max(0, dot(n, hw)), rough * 0.6));
  }
  if (metal) {
    // the gem mirrored in the metal: where the reflected ray passes the gem, a crisp blue image of it
    const r: V3 = [rd[0] - 2 * dot(rd, n) * n[0], rd[1] - 2 * dot(rd, n) * n[1], rd[2] - 2 * dot(rd, n) * n[2]];
    const gx = GEM[0] - p[0];
    const gy = GEM[1] - p[1];
    const gz = GEM[2] - p[2];
    const t = gx * r[0] + gy * r[1] + gz * r[2];
    if (t > 0) {
      const m = len3(gx - r[0] * t, gy - r[1] * t, gz - r[2] * t);
      const k = smooth(GS * 0.95, GS * 0.75, m);
      if (k > 0) c = lerp3(c, lerp3(hx('#3a8aff'), hx('#e8f8ff'), smooth(GS * 0.5, 0, m)), k * metal * 0.85);
    }
    // polished brass mirrors the room: dark below its horizon, the lamps' warm band above, the gem in it blue
    const rz = rd[2] - 2 * dot(rd, n) * n[2];
    c = add3(c, mul3(alb, 0.55), smooth(-0.1, 0.5, rz) * metal);
    c = mul3(c, 1 - 0.3 * smooth(0.0, -0.5, rz) * metal);
  }
  return c;
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  // the normal's offset samples overwrote the gem's facet and the token's coordinates: take them again at p
  if (id === 11) gemD(p);
  if (id === 10) tokenD(p);
  if (id === 11) {
    // the gem: ice blue from within, each facet its own shade, a white-hot heart; the table's sparkle
    const f = gemFacet;
    const h = hash(f, 3);
    let c = lerp3(hx('#0a1e88'), hx('#4aa8ff'), h * h);
    if (h > 0.86) c = lerp3(c, hx('#e8f8ff'), 0.75);
    const [sx, sy] = CAM.proj(p);
    const r = len2(sx - GLOW[0], sy - GLOW[1]);
    c = lerp3(c, hx('#ffffff'), smooth(22, 3, r) * 0.92);
    if (f === 0) c = lerp3(c, hx('#8ad4ff'), 0.45);
    return mul3(c, 1.15);
  }
  if (id === 10) {
    // the token: polished copper, squashed long; a raised rim, a pizza stamped in its middle, LUCKY over it
    const u = TL[0] / TK_A;
    const v = TL[1] / TK_B;
    const e = len2(u, v);
    let alb = lerp3(hx('#a85a30'), hx('#e08a58'), 0.5 + 0.5 * fbm(u * 4, v * 4, 2));
    let bump = 0;
    if (TL[2] > TK_T * 0.4) {
      if (e > 0.82 && e < 0.9) bump = 1;
      // the pizza: a slice, point down, its crust a raised arc along the top, three pepperoni raised on it
      const sv = v + 0.05;
      const w = 0.72 * sat((sv + 0.66) / 0.98);
      if (sv > -0.66 && sv < 0.32 && Math.abs(u) < w) {
        const edge = Math.min(w - Math.abs(u), sv + 0.66, 0.32 - sv);
        bump = sv > 0.18 ? 1 : edge < 0.06 ? -0.8 : 0.4;
        for (const [cu, cv] of STAMP_PEPS) {
          const pd = len2(u - cu, sv - cv);
          if (pd < 0.12) bump = pd > 0.09 ? -0.8 : 1;
        }
      }
      if (maskAt(tokenMask, (u + 0.62) / 1.24, (v - 0.55) / 0.28 + 0.5) > 0.5) bump = 1;
    }
    alb = mul3(alb, 1 + 0.22 * bump);
    // a raised edge catches the light, a sunk one shadows (the stamp's relief); the rim bright all round
    let c = light(alb, p, n, rd, 1.2, 36, 0.6);
    if (bump > 0) c = add3(c, hx('#ffd8b0'), 0.32 * bump);
    if (bump < 0) c = mul3(c, 0.4);
    if (TL[2] > TK_T * 0.4 && e > 0.82 && e < 0.9) c = add3(c, hx('#ffe8c8'), 0.25);
    // the gem's blue on the copper's side towards it
    c = add3(c, hx('#4a9aff'), 0.3 * smooth(-0.2, 0.9, u));
    return c;
  }
  const pl = toLocal(p);
  const nl = dirLocal(n);
  if (id === 4) {
    // the window: dark glass on the dies, two steel rollers behind it, the gem's blue in its pane
    const u = (pl[0] - WIN.x0) / (WIN.x1 - WIN.x0);
    const v = (pl[2] - WIN.z0) / (WIN.z1 - WIN.z0);
    let c = lerp3(hx('#0e1420'), hx('#1c2638'), v);
    for (const rv of [0.36, 0.68]) {
      const d = Math.abs(v - rv);
      if (d < 0.14) {
        const t = d / 0.14;
        c = lerp3(hx('#8a98a8'), hx('#2a3240'), t * t);
        // its engraved die pattern
        if (Math.abs(((u * 14) % 1) - 0.5) < 0.08) c = mul3(c, 0.7);
      }
    }
    // the glass's reflection: a diagonal streak, the gem's blue
    const st = Math.abs(u * 0.8 + v - 0.95);
    if (st < 0.06) c = add3(c, hx('#a0d8ff'), 0.55);
    if (Math.abs(u * 0.8 + v - 1.15) < 0.025) c = add3(c, hx('#a0d8ff'), 0.35);
    return add3(c, hx('#2a6ac0'), 0.35 * smooth(0.0, 1.0, u));
  }
  if (id === 8) return add3(hx('#06080e'), hx('#3a7ad0'), smooth(0.0, 0.3, (pl[2] - SLOT.z0) / (SLOT.z1 - SLOT.z0)) * 0.4);
  if (id === 7) {
    // the grip: turned wood, lacquered red
    return light(lerp3(hx('#8a1a14'), hx('#c8301e'), fbm(pl[2] * 40, pl[0] * 40, 2)), p, n, rd, 1.4, 60);
  }
  // the brass: polished, worn brighter on its edges, faint fingermarks round the slot and the wheel
  const g = fbm(pl[0] * 12 + pl[1] * 7, pl[2] * 12, 3);
  let alb = lerp3(hx('#8a5c1a'), hx('#d4a440'), 0.4 + 0.6 * g);
  if (id === 3) alb = mul3(alb, 0.62);
  if (id === 5) {
    // the plaque: darker brass, engraved letters filled black
    alb = hx('#c8a050');
    const u = (pl[0] - PLQ.x0) / (PLQ.x1 - PLQ.x0);
    const v = (pl[2] - PLQ.z0) / (PLQ.z1 - PLQ.z0);
    if (nl[1] < -0.8 && maskAt(plaqueMask, u, v) > 0.5) alb = hx('#20140a');
    if (nl[1] < -0.8 && (Math.abs(v - 0.1) < 0.03 || Math.abs(v - 0.9) < 0.03) && u > 0.06 && u < 0.94) alb = mul3(alb, 0.5);
  }
  if (id === 1 && nl[1] < -0.8) {
    // the front's raised border: an engraved line in from its edge, rivets along it
    const ex = CB.hx - Math.abs(pl[0] - CB.x);
    const ez = CB.hz - Math.abs(pl[2] - CB.z);
    const e = Math.min(ex, ez);
    if (Math.abs(e - 0.06) < 0.008) alb = mul3(alb, 0.45);
    const along = ex < ez ? pl[2] : pl[0];
    const rv = len2(e - 0.035, ((((along * 10) % 1) + 1) % 1 - 0.5) / 10);
    if (rv < 0.014) alb = lerp3(hx('#fff0b0'), hx('#6a4010'), smooth(0.0, 0.014, rv + (pl[0] + pl[2]) * 0.0));
  }
  if (nl[1] < -0.8 && (id === 1 || id === 3)) {
    // a polished flat face mirrors the dark room in broad diagonal bands, the lamps' warm one between
    const b = Math.sin((pl[0] * 1.4 + pl[2] * 0.9) * 4.2);
    alb = mul3(alb, 0.78 + 0.3 * smooth(-0.3, 0.7, b));
  }
  let c = light(alb, p, n, rd, 1.6, 90, 1);
  // a cabinet's edge catches the gem's blue (a hard rim)
  if (id === 1 || id === 2 || id === 6 || id === 9) {
    const fr = 1 - Math.abs(dot(n, rd));
    const [ld, li] = gemAt(p);
    c = add3(c, hx('#7ac8ff'), smooth(0.55, 0.92, fr) * Math.max(0, dot(n, ld) + 0.2) * li * 0.7);
  }
  return c;
}

/** The solids' screen box. */
const BOX = { x: 90, y: 20, w: 380, h: 280 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 3.5, 8.4, 0.0012, 110);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  partAt(p);
  const id = D[1];
  if (id === 10) tokenD(p);
  if (id === 11) gemD(p);
  return { id, c: shade(id, p, rd) };
}

// ——— the souvenir corner ———

/** The wall's place (y) and the floor's tiles. */
const WALL_Y = 1.6;

function floorPx(x: number, px: number, py: number): RGB {
  // checkered marble: cream and dark green-black tiles, each veined, a grout line
  const T = 0.42;
  const ix = Math.floor(px / T);
  const iy = Math.floor(py / T);
  const fx = px / T - ix;
  const fy = py / T - iy;
  const dark = (ix + iy) % 2 !== 0;
  const vein = fbm(px * 3 + ix * 5, py * 3 + iy * 7, 4);
  const vl = Math.abs(Math.sin((px * 4 + py * 2 + vein * 6) * 1.3));
  let alb = dark ? lerp3(hx('#10201c'), hx('#1e3430'), vein) : lerp3(hx('#a89880'), hx('#d8ccb4'), vein);
  if (vl < 0.06) alb = dark ? lerp3(alb, hx('#5a7a70'), 0.6) : lerp3(alb, hx('#6a5a48'), 0.5);
  if (fx < 0.02 || fy < 0.02) alb = mul3(alb, 0.5);
  const p: V3 = [px, py, 0];
  const [ld, li] = gemAt(p);
  let c = add3(mul3(alb, 0.3), [(alb[0] * 106 * ld[2] * li * 2.2) / 255, (alb[1] * 184 * ld[2] * li * 2.2) / 255, (alb[2] * 255 * ld[2] * li * 2.2) / 255]);
  // the warm lamps' faint wash from the left
  c = add3(c, mul3(alb, 0.16), smooth(1.5, -1.5, px));
  // polished: the gem mirrored as a blue streak under it, the press's dark reflection
  c = add3(c, hx('#5ab0ff'), Math.exp(-Math.abs(x - GLOW[0]) / 14) * smooth(-0.3, -1.0, py) * 0.35);
  const [lx, ly] = toLocal(p);
  if (Math.abs(lx - CB.x) < PLINTH.hx && ly < CB.y - PLINTH.hy && ly > CB.y - PLINTH.hy - 0.5) c = mul3(c, 0.7 + 0.3 * smooth(CB.y - PLINTH.hy, CB.y - PLINTH.hy - 0.5, ly));
  // the plinth's contact shadow
  const cx = Math.max(0, Math.abs(lx - CB.x) - PLINTH.hx);
  const cy = Math.max(0, Math.abs(ly - CB.y) - PLINTH.hy);
  c = mul3(c, 1 - 0.75 * Math.exp(-len2(cx, cy) / 0.06));
  // the token's shadow on the floor under it, thrown away from the gem (it's in the air: soft, apart)
  c = mul3(c, 1 - 0.55 * Math.exp(-(((px - TK[0] + 0.12) / 0.16) ** 2) - (((py - TK[1]) / 0.1) ** 2)));
  return c;
}

function wallPx(rd: V3): RGB {
  const t = (WALL_Y - EYE[1]) / rd[1];
  const wx = EYE[0] + rd[0] * t;
  const wz = EYE[2] + rd[2] * t;
  // a teal-painted plaster wall over a dark oak wainscot with a rail
  let c: RGB;
  if (wz < 0.95) {
    const g = fbm(wx * 3, wz * 26, 3);
    const gr = Math.abs(Math.sin((wz * 40 + fbm(wx * 2, wz * 4, 2) * 9) * 1.0));
    c = mul3(lerp3(hx('#1e120c'), hx('#40281a'), g), 0.8 + 0.3 * gr);
    const pnl = (((wx + 0.1) % 0.7) + 0.7) % 0.7;
    if (pnl < 0.03 || Math.abs(wz - 0.12) < 0.015) c = mul3(c, 0.5);
    else if (pnl > 0.08 && pnl < 0.62 && wz > 0.22 && wz < 0.82) c = mul3(c, 1.15);
    if (wz > 0.88) c = lerp3(hx('#5a3a20'), hx('#2a180c'), (wz - 0.88) / 0.07);
  } else {
    const g = fbm(wx * 2, wz * 2, 4);
    c = lerp3(hx('#102628'), hx('#1c3a3e'), g);
    // a stencilled trellis: thin diagonal lines, a small dot where they cross
    const d1 = Math.abs((((wx * 2.4 + wz * 2.4) % 1) + 1) % 1 - 0.5);
    const d2 = Math.abs((((wx * 2.4 - wz * 2.4) % 1) + 1) % 1 - 0.5);
    if (Math.min(d1, d2) > 0.47) c = mul3(c, 1.28);
    if (len2(0.5 - d1, 0.5 - d2) < 0.07 || len2(d1, d2) < 0.06) c = mul3(c, 1.35);
    // a picture rail high up
    if (Math.abs(wz - 2.55) < 0.03) c = lerp3(hx('#4a3020'), hx('#2a180c'), (wz - 2.52) / 0.06);
  }
  // the gem's blue on the wall behind it, the lamps' warmth from the left
  const [ld, li] = gemAt([wx, WALL_Y, wz]);
  c = add3(c, hx('#3a80d0'), -ld[1] * li * 0.35);
  c = add3(c, hx('#a0602a'), 0.12 * smooth(1.2, -2.5, wx));
  return c;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  if (rd[2] < 0) {
    const t = -EYE[2] / rd[2];
    const px = EYE[0] + rd[0] * t;
    const py = EYE[1] + rd[1] * t;
    if (py < WALL_Y) {
      put(o, floorPx(x, px, py));
      return;
    }
  }
  put(o, wallPx(rd));
}

/** The postcard spinner at the left: a wire tower of pockets, postcards in them (each a picture: a sky, a pizza, a
 *  dinosaur's shape), the gem's light catching its right edges. */
function spinner(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  const x0 = 22;
  const x1 = 104;
  // the pole and the foot
  ctx.fillStyle = '#2a2a30';
  ctx.fillRect(60, 30, 5, 214);
  ctx.beginPath();
  ctx.ellipse(62, 246, 34, 6, 0, 0, TAU);
  ctx.fillStyle = '#1a1a20';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  const pics = ['#3a6ab0', '#c8502a', '#4a8a4a', '#d8a030', '#7a4a9a', '#c83a4a'];
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 2; k++) {
      const x = x0 + k * 42;
      const y = 40 + r * 48;
      const i = r * 2 + k;
      // the card: a white border round its picture
      ctx.fillStyle = '#c8c0b0';
      ctx.fillRect(x, y, 36, 26);
      ctx.fillStyle = pics[i % pics.length];
      ctx.fillRect(x + 3, y + 3, 30, 20);
      // its picture: a horizon and a shape
      ctx.fillStyle = rgba('#ffffff', 0.25);
      ctx.fillRect(x + 3, y + 3, 30, 8);
      ctx.fillStyle = rgba('#000000', 0.35);
      ctx.beginPath();
      if (i % 3 === 0) ctx.arc(x + 18, y + 16, 6, 0, TAU);
      else if (i % 3 === 1) ctx.ellipse(x + 16, y + 17, 9, 4, -0.3, 0, TAU);
      else {
        ctx.moveTo(x + 6, y + 23);
        ctx.lineTo(x + 18, y + 9);
        ctx.lineTo(x + 30, y + 23);
      }
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, y, 36, 26);
      // the wire pocket's front
      ctx.strokeStyle = '#7a7a80';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 2, y + 16);
      ctx.lineTo(x + 38, y + 16);
      ctx.stroke();
    }
  }
  void x1;
  ctx.restore();
}

/** A glass shelf at the right with snow globes (each a glass ball on a wooden base, a tiny scene in it). */
function shelf(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [y, n] of [
    [118, 3],
    [196, 3],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const x = 474 + i * 34;
      const r = 13;
      // the base
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x - 9, y - 10);
      ctx.lineTo(x + 9, y - 10);
      ctx.lineTo(x + 12, y);
      ctx.closePath();
      ctx.fillStyle = '#4a2a16';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // the globe: its water, a little scene, snow, the glass's highlight
      ctx.beginPath();
      ctx.arc(x, y - 10 - r + 2, r, 0, TAU);
      const g = ctx.createRadialGradient(x - 4, y - 26, 2, x, y - 21, r);
      g.addColorStop(0, '#5a8ab0');
      g.addColorStop(1, '#1a3048');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.fillStyle = ['#d8d0c0', '#c8402a', '#3a8a4a'][(i + n) % 3];
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 12);
      ctx.lineTo(x, y - 24);
      ctx.lineTo(x + 6, y - 12);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.8);
      for (let k = 0; k < 5; k++) ctx.fillRect(x - 8 + hash(i, k) * 16, y - 32 + hash(k, i + 4) * 16, 1.4, 1.4);
      ctx.beginPath();
      ctx.arc(x, y - 10 - r + 2, r, 0, TAU);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - 3, y - 25, r * 0.6, Math.PI * 1.1, Math.PI * 1.5);
      ctx.strokeStyle = rgba('#e0f4ff', 0.75);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // the glass shelf: a thin bright edge
    ctx.fillStyle = rgba('#a0d0e0', 0.5);
    ctx.fillRect(452, y, 112, 4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(452, y, 112, 4);
  }
  // the shelf's brackets
  ctx.fillStyle = '#3a3a40';
  ctx.fillRect(452, 104, 3, 100);
  ctx.restore();
}

/** The souvenir corner's sign: a small painted board hung from the picture rail at the upper right (inside the shop's crop), SOUVENIRS. */
function sign(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  const x = 396;
  const y = 34;
  ctx.strokeStyle = '#2a2a30';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 14, 0);
  ctx.lineTo(x + 20, y);
  ctx.moveTo(x + 96, 0);
  ctx.lineTo(x + 90, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x, y, 110, 30);
  const g = ctx.createLinearGradient(0, y, 0, y + 30);
  g.addColorStop(0, '#7a2a24');
  g.addColorStop(1, '#4a1612');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#c8a050';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 3, y + 3, 104, 24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, 110, 30);
  ctx.font = `700 14px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f0d890';
  ctx.fillText('SOUVENIRS', x + 55, y + 16);
  ctx.restore();
}

/** A crisp four-point sparkle. */
function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  glowAt(ctx, x, y, r * 2.2, '#a0d8ff', 0.35);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r * 0.55, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r * 0.55, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = '#f4fcff';
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

const L = keyLight({ x: GLOW[0], y: GLOW[1], col: '#4aa8ff', reach: 300, dark: '#0a0e18', fill: '#4a3a2a', hot: '#f0faff', rimCol: '#a8dcff' });

export const LUCKYPENNY_CARD: CardSceneSpec = {
  id: 'luckypenny',
  frame: 'window',
  motion: 'still',
  focus: { x: 272, y: 160, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        spinner(ctx);
        shelf(ctx);
        sign(ctx);
        L.surround(ctx, 0.55);
        L.pool(ctx, GLOW[0], 266, 160, 24, 0.4);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        plaqueMask = buildMask('PRESSED PENNY', 256, 40, 26);
        tokenMask = buildMask('LUCKY', 128, 40, 34);
        try {
          traceSolid(ctx, BOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3 : a === 4 || b === 4 || a === 8 || b === 8 ? 1.4 : 2), hex(INK), 60);
        } finally {
          plaqueMask = null;
          tokenMask = null;
        }
      },
    },
    {
      id: 'fx',
      draw: (ctx) => {
        glowAt(ctx, GLOW[0], GLOW[1], 210, '#3a90ff', 0.36);
        L.bloom(ctx, 0.3, 28);
        sparkle(ctx, GLOW[0] + 18, GLOW[1] - 20, 11);
        sparkle(ctx, GLOW[0] + 40, GLOW[1] - 46, 6);
        sparkle(ctx, GLOW[0] + 46, GLOW[1] + 8, 5);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.24, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(LUCKYPENNY_CARD);
