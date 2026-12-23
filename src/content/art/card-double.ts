// Double Slap's card (Rare: a still and one idle beat; the gate's DS1, the shadow play, with the pilot's re-check: the
// lantern behind the paper screen the light, the street in blue night; painted in Rare batch 14, 2026-12-15). The card
// gives a chance to hit twice. A shadow-puppet booth on a quiet street at night: its big paper screen glows amber from
// the lantern behind it, and on it a peel's shadow slaps a foot's shadow (Barefoot Bob's, the game's own foot made a
// flat silhouette, front-on, toes spread from the hit), the swing's echoes and two bursts behind it. Every few seconds
// the peel winds back and slaps twice: two quick squashes of the foot.
//
// Lit with the kit's lighting pass (keyLight): the glowing screen is the one light, warm amber; the street falls away
// from it into a blue night. The booth is traced pixel by pixel as one scene of rounded boxes (a walnut front with
// fielded red-lacquer panels under a worn oak play-board, a gilt frame round the screen, crimson velvet curtains drawn
// back on gold ropes, a scalloped pelmet, two paper lanterns on iron brackets), lit by the screen as an area light, the
// lanterns' red glow at the edges, the night's blue fill from above and a cool rim from behind; the house fronts across
// the street and the cobbles at the sides. The paper (its fibres, the seams of its sheets, the lantern's hot spot
// behind it) is traced too, as the light itself.
//
// Far to near: the street, the booth and the screen (traced), the lanterns' glow, the cords and tassels, the swing's
// echoes and the bursts on the paper (still); the peel's and the foot's shadows (sprites, multiplied onto the paper).
// Live: the two slaps, a flash of the bursts at each (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { smooth } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, rareLive } from '../../art/scene/rare';
import { footFigure } from '../../art/style/figure';
import { pose, pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

type V3 = [number, number, number];
type RGB = [number, number, number];

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

// ——— the camera (world: x right, y up, z away from us; the street at y 0, the booth's front at z 0) ———

/** The eye: a little left of the booth's middle, at a grown-up's chest height, looking straight at the screen (so the
 *  screen's plane is square to us and its shadows are flat 2D shapes on the card). */
const EYE_AT: V3 = [-0.4, 1.6, -6.5];
const FL = 910;
/** The paper's plane, and its opening (half-width, bottom, top). */
const ZP = 0.1;
const SWH = 1.25;
const SY0 = 0.62;
const SY1 = 1.82;
const CX = 280 - (FL * (0 - EYE_AT[0])) / (ZP - EYE_AT[2]);
const CY = 145 + (FL * ((SY0 + SY1) / 2 - EYE_AT[1])) / (ZP - EYE_AT[2]);

/** A world point on screen. */
function proj(p: V3): [number, number] {
  const z = p[2] - EYE_AT[2];
  return [CX + (FL * (p[0] - EYE_AT[0])) / z, CY - (FL * (p[1] - EYE_AT[1])) / z];
}

/** The paper on the card (card units). */
const [PX0, PY0] = proj([-SWH, SY1, ZP]);
const [PX1, PY1] = proj([SWH, SY0, ZP]);

// ——— the booth ———

/** Booth: half-width, top; the play-board's top and how far it stands out; the pelmet's line (its lobes hang below). */
const BHW = 1.62;
const BTOP = 2.6;
const LEDGE_Y = 0.55;
const LEDGE_D = 0.45;
const PEL_Y = 1.9;
const PEL_Z = -0.23;
/** The curtains: their middle plane, the tie-back's height, the outer edge. */
const CUR_Z = -0.13;
const TIE_Y = 1.08;
const CUR_X = 1.66;
/** The lanterns: where they hang (centre), their radii. */
const LANT: V3[] = [[-1.42, 1.6, -0.42], [1.42, 1.6, -0.42]];
const LR: V3 = [0.15, 0.19, 0.15];

const M = { WOOD: 1, GILT: 2, OAK: 3, PANEL: 4, PELMET: 5, VELVET: 6, ROPE: 7, IRON: 8, LANTERN: 9, COBBLE: 10, PLASTER: 11, PAPER: 12, BRASS: 13, COINS: 14 } as const;
/** On the play-board: the takings' tin and a brass hand-bell (where each stands). */
const TIN: V3 = [0.9, LEDGE_Y, -0.24];
const BELL: V3 = [1.17, LEDGE_Y, -0.3];
const MAT = { m: 0 };

function sdBox(x: number, y: number, z: number, bx: number, by: number, bz: number, r: number): number {
  const qx = Math.abs(x) - bx + r;
  const qy = Math.abs(y) - by + r;
  const qz = Math.abs(z) - bz + r;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

/** The curtain's inner edge at height y (|x|, from the middle): drawn back to the tie-back, flaring out below it. */
function curtainIn(y: number): number {
  if (y >= TIE_Y) return 1.36 - 0.26 * sat((y - TIE_Y) / (SY1 - TIE_Y)) ** 0.7;
  return 1.36 - 0.13 * sat((TIE_Y - y) / (TIE_Y - LEDGE_Y)) ** 0.8;
}

/** The curtain's folds: its surface's z at (|x|, y), and where across it (0 its outer edge … 1 the inner). */
function curtainZ(ax: number, y: number): number {
  const xin = curtainIn(y);
  const s = (CUR_X - ax) / (CUR_X - xin);
  // (the folds bunch and deepen into the tie-back)
  const pinch = Math.exp(-(((y - TIE_Y) / 0.35) ** 2));
  return CUR_Z + (0.03 + 0.012 * pinch) * Math.sin(s * 4.5 * TAU + 0.6);
}

/** Where a ray from the eye meets the curtains' front (its distance along the ray), or -1: the fold surface found by a
 *  few steps of z = curtainZ(x, y) along the ray (the ray runs nearly along z, so it settles at once). */
function curtainHit(dir: V3): number {
  let t = (CUR_Z - EYE_AT[2]) / dir[2];
  let x = 0;
  let y = 0;
  for (let i = 0; i < 6; i++) {
    x = EYE_AT[0] + dir[0] * t;
    y = EYE_AT[1] + dir[1] * t;
    const ax = Math.min(CUR_X, Math.max(0.9, Math.abs(x)));
    t = (curtainZ(ax, y) - 0.012 - EYE_AT[2]) / dir[2];
  }
  const ax = Math.abs(x);
  if (ax > CUR_X || y > BTOP || y < LEDGE_Y || ax < curtainIn(y)) return -1;
  return t;
}

/** The curtain's normal at p (towards us). */
function curtainNormal(p: V3): V3 {
  const ax = Math.abs(p[0]);
  const e = 0.002;
  const zx = ((curtainZ(ax + e, p[1]) - curtainZ(ax - e, p[1])) / (2 * e)) * Math.sign(p[0]);
  const zy = (curtainZ(ax, p[1] + e) - curtainZ(ax, p[1] - e)) / (2 * e);
  return norm3([zx, zy, -1]);
}

/** The pelmet's outline (2D, in its plane): a board above PEL_Y with a round lobe every 0.42 hanging below it. */
function pelmet2(x: number, y: number): number {
  const board = Math.max(PEL_Y - y, Math.abs(x) - BHW - 0.08);
  const ci = Math.round((x + 1.68) / 0.42);
  const cx = -1.68 + Math.max(0, Math.min(8, ci)) * 0.42;
  const lobe = Math.hypot(x - cx, y - PEL_Y) - 0.115;
  return Math.min(board, lobe);
}

/** The scene's distance at a point, setting MAT to what's nearest. */
function scene(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  // the street: the cobbles, the house fronts across it
  let d = y;
  MAT.m = M.COBBLE;
  const fac = 4.2 - z;
  if (fac < d) {
    d = fac;
    MAT.m = M.PLASTER;
  }
  // the booth's body and its front, the opening cut through it
  const body = sdBox(x, y - BTOP / 2, z - 0.625, BHW, BTOP / 2, 0.475, 0.02);
  const front = sdBox(x, y - BTOP / 2, z - 0.05, BHW, BTOP / 2, 0.05, 0.015);
  const hole = sdBox(x, y - (SY0 + SY1) / 2, z, SWH, (SY1 - SY0) / 2, 1.2, 0.0);
  const booth = Math.min(Math.max(front, -hole), body);
  if (booth < d) {
    d = booth;
    MAT.m = M.WOOD;
  }
  // the paper, stretched across the opening a little in from the front
  const paper = Math.max(Math.abs(z - ZP) - 0.004, sdBox(x, y - (SY0 + SY1) / 2, 0, SWH + 0.02, (SY1 - SY0) / 2 + 0.02, 1, 0));
  if (paper < d) {
    d = paper;
    MAT.m = M.PAPER;
  }
  // the gilt frame round the opening
  const gilt = Math.max(sdBox(x, y - (SY0 + SY1) / 2, z + 0.03, SWH + 0.11, (SY1 - SY0) / 2 + 0.11, 0.03, 0.022), -hole);
  if (gilt < d) {
    d = gilt;
    MAT.m = M.GILT;
  }
  // the play-board: a worn oak shelf under the screen
  const ledge = sdBox(x, y - (LEDGE_Y - 0.035), z + LEDGE_D / 2, 1.45, 0.035, LEDGE_D / 2, 0.016);
  if (ledge < d) {
    d = ledge;
    MAT.m = M.OAK;
  }
  // the tin of coins and the bell standing on it
  if (ax > 0.7 && ax < 1.35 && y < LEDGE_Y + 0.28 && z < 0) {
    const tx = x - TIN[0];
    const tz = z - TIN[2];
    const tr = Math.hypot(tx, tz);
    const tin = Math.max(tr - 0.115, Math.abs(y - LEDGE_Y - 0.045) - 0.045) - 0.004;
    if (tin < d) {
      d = tin;
      MAT.m = M.BRASS;
    }
    const coins = Math.max(tr - 0.104, Math.abs(y - LEDGE_Y - 0.08) - 0.02 + 0.03 * smooth(0.0, 0.1, tr));
    if (coins < d) {
      d = coins;
      MAT.m = M.COINS;
    }
    const bx = x - BELL[0];
    const bz = z - BELL[2];
    const br = Math.hypot(bx, bz);
    const by = y - LEDGE_Y;
    // (the bell: a flared skirt rounding over at its crown)
    const prof = 0.04 + 0.05 * (1 - sat(by / 0.13)) ** 1.6;
    const bell = Math.max((br - prof) * 0.8, Math.abs(by - 0.065) - 0.065);
    if (bell < d) {
      d = bell;
      MAT.m = M.BRASS;
    }
    const handle = Math.max(br - 0.016, Math.abs(by - 0.19) - 0.065);
    if (handle < d) {
      d = handle;
      MAT.m = M.WOOD;
    }
  }
  // the apron's two fielded panels under it
  if (y < LEDGE_Y && z < 0.02) {
    const pan = sdBox(ax - 0.66, y - 0.27, z + 0.006, 0.56, 0.18, 0.012, 0.012);
    if (pan < d) {
      d = pan;
      MAT.m = M.PANEL;
    }
  }
  // the pelmet: a board with its lobes, in front of the curtains
  if (y > 1.6) {
    const pel = Math.max(pelmet2(x, y), Math.abs(z - PEL_Z) - 0.03);
    if (pel < d) {
      d = pel;
      MAT.m = M.PELMET;
    }
  }
  // the tie-backs: gold ropes across the curtains
  if (ax > 1.0 && z < 0 && z > -0.3) {
    // (the velvet itself is found by curtainHit: a fold surface, not a distance)
    const xin = curtainIn(y);
    const rope = Math.hypot(y - TIE_Y, (z - (CUR_Z - 0.06)) * 0.8) - 0.026;
    const ropeD = Math.max(rope, ax - CUR_X - 0.01, xin - 0.03 - ax);
    if (ropeD < d) {
      d = ropeD;
      MAT.m = M.ROPE;
    }
  }
  // the lanterns: paper globes on iron brackets out from the booth's front
  if (ax > 1.1 && y > 1.3 && z < -0.1) {
    for (const L0 of LANT) {
      if (Math.sign(L0[0]) !== Math.sign(x)) continue;
      const px = x - L0[0];
      const py = y - L0[1];
      const pz = z - L0[2];
      const k0 = Math.hypot(px / LR[0], py / LR[1], pz / LR[2]);
      const lan = ((k0 - 1) * Math.min(LR[0], LR[1], LR[2])) * 0.9;
      if (lan < d) {
        d = lan;
        MAT.m = M.LANTERN;
      }
      // the caps top and bottom, and the bracket
      const cap = Math.min(
        sdBox(px, py - LR[1] * 0.98, pz, 0.07, 0.025, 0.07, 0.01),
        sdBox(px, py + LR[1] * 0.98, pz, 0.06, 0.02, 0.06, 0.01),
      );
      const arm = sdBox(px, y - 2.04, z - (L0[2] + PEL_Z) / 2, 0.018, 0.018, Math.abs(PEL_Z - L0[2]) / 2 + 0.02, 0.008);
      const iron = Math.min(cap, arm);
      if (iron < d) {
        d = iron;
        MAT.m = M.IRON;
      }
    }
  }
  return d;
}

// ——— the light ———

/** The lantern behind the paper: its hot spot (world x, y on the paper). */
const HOT: [number, number] = [0.12, 1.32];
const AMBER: RGB = [1.0, 0.62, 0.26];
const LANT_COL: RGB = [1.0, 0.36, 0.14];
const SKY: RGB = [0.2, 0.26, 0.52];
const RIM: RGB = [0.45, 0.55, 0.95];
/** The night's cool light from behind and above (rims on the booth's tops and edges). */
const NIGHT_L = norm3([-0.4, 0.7, 0.6]);
/** The moon, high behind us on the left: a cool key on the street and the booth's front. */
const MOON_L = norm3([-0.45, 0.65, -0.6]);
const MOON: RGB = [0.22, 0.28, 0.52];

/** The paper's own light at (x, y) on it (0…255+): the lantern's hot spot glowing through, falling off to the frame,
 *  the fibres of the paper, the seams where its sheets overlap. */
function paperAt(x: number, y: number, out: RGB): void {
  const hot = Math.exp(-(((x - HOT[0]) ** 2) / 0.75 + ((y - HOT[1]) ** 2) / 0.34));
  const ex = Math.min(x + SWH, SWH - x);
  const ey = Math.min(y - SY0, SY1 - y);
  const edge = 0.5 + 0.5 * smooth(0, 0.45, Math.min(ex, ey * 1.4));
  // the fibres: long streaks every way, a cloudiness, a few longer strands
  const cloud = fbm(x * 9 + 3, y * 9);
  const streak = vnoise(x * 70 + y * 14, y * 5 - x * 3) * 0.6 + vnoise(x * 6 - y * 90, x * 4) * 0.4;
  const strand = Math.max(0, 1 - Math.abs(vnoise(x * 3.5, y * 3.5) - 0.5) * 40) * 0.6 + Math.max(0, 1 - Math.abs(vnoise(x * 7 + 9, y * 7) - 0.5) * 50) * 0.35;
  let fib = 0.8 + 0.2 * cloud + 0.14 * (streak - 0.5) - 0.16 * strand;
  // the frame's ribs behind the paper: soft darker bands (they sit a little back from it)
  for (const ry of [SY0 + 0.4, SY0 + 0.8]) fib *= 1 - 0.16 * Math.exp(-(((y - ry) / 0.018) ** 2));
  // the sheets' overlaps: two layers of paper, darker; their edges a fine line
  for (const s of [-0.42, 0.42]) {
    const dd = Math.abs(x - s);
    if (dd < 0.022) fib *= 0.82 - 0.1 * smooth(0.022, 0.018, dd);
  }
  // the lantern itself behind the paper: its round body a soft brighter shape at the hot spot, its ribs across it
  const lx = (x - HOT[0]) / 0.17;
  const lyy = (y - HOT[1]) / 0.22;
  const body = smooth(1.15, 0.8, Math.hypot(lx, lyy)) * (0.85 + 0.15 * Math.cos(lyy * Math.PI * 3));
  const lum = (0.42 + 0.95 * hot + 0.45 * body) * edge * fib;
  const core = Math.min(1, hot * hot * 0.7 + body * 0.3);
  out[0] = 255 * lum * (1 * (1 - core) + 1.05 * core) + 30;
  out[1] = 255 * lum * (0.62 * (1 - core) + 0.9 * core) + 10;
  out[2] = 255 * lum * (0.24 * (1 - core) + 0.62 * core);
}

/** The screen as an area light: a few points over it, each as bright as the paper there. */
const SAMPLES: [number, number, number][] = [];
{
  const tmp: RGB = [0, 0, 0];
  for (const sx of [-0.85, 0, 0.85]) {
    for (const sy of [0.85, 1.55]) {
      paperAt(sx, sy, tmp);
      SAMPLES.push([sx, sy, (tmp[0] / 255) * 0.42]);
    }
  }
}

function occlusion(p: V3, n: V3): number {
  let o = 0;
  for (let i = 1; i <= 4; i++) {
    const h = 0.045 * i;
    o += (h - scene(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / 2 ** i;
  }
  return sat(1 - o * 3.5);
}

const WALNUT: [RGB, RGB] = [hex('#6a3c22'), hex('#2a160c')];
const OAKC: [RGB, RGB] = [hex('#b88450'), hex('#6a4224')];
const GOLD: RGB = hex('#d8a448');
const LACQ: RGB = hex('#8a1a1c');
const MAROON: RGB = hex('#6a1420');
const VELV: RGB = hex('#a8142a');
const IRONC: RGB = hex('#2a2a34');

/** Wood grain along x: 0…1 at (u along, v across), with a plank's seed. */
function grain(u: number, v: number, seed: number): number {
  const ring = Math.sin((v * 7 + fbm(u * 0.8 + seed, v * 3) * 5) * TAU * 0.5);
  return sat(0.3 + fbm(u * 1.2 + seed * 3, v * 9) * 0.5 + vnoise(u * 10 + seed, v * 40) * 0.25 + ring * 0.12);
}

/** A ray from the eye through screen (sx, sy): its colour (0…255) into out. */
function traceAt(sx: number, sy: number, out: RGB): void {
  const dir = norm3([(sx - CX) / FL, -(sy - CY) / FL, 1]);
  let t = 0;
  let hit = false;
  for (let i = 0; i < 140; i++) {
    const h = scene(EYE_AT[0] + dir[0] * t, EYE_AT[1] + dir[1] * t, EYE_AT[2] + dir[2] * t);
    if (h < 0.0012 * (1 + t * 0.2)) {
      hit = true;
      break;
    }
    t += h * 0.85;
    if (t > 40) break;
  }
  const tc = curtainHit(dir);
  if (tc > 0 && (!hit || tc < t)) {
    t = tc;
    hit = true;
  }
  if (!hit) {
    out[0] = 6;
    out[1] = 10;
    out[2] = 28;
    return;
  }
  const p: V3 = [EYE_AT[0] + dir[0] * t, EYE_AT[1] + dir[1] * t, EYE_AT[2] + dir[2] * t];
  scene(p[0], p[1], p[2]);
  const m = t === tc ? M.VELVET : MAT.m;
  if (m === M.PAPER) {
    paperAt(p[0], p[1], out);
    // (the frame's reveal shades the paper's very edge a touch)
    out[0] = tone(out[0]);
    out[1] = tone(out[1]);
    out[2] = tone(out[2]);
    return;
  }
  const e = 0.0015;
  const n = m === M.VELVET ? curtainNormal(p) : norm3([
    scene(p[0] + e, p[1], p[2]) - scene(p[0] - e, p[1], p[2]),
    scene(p[0], p[1] + e, p[2]) - scene(p[0], p[1] - e, p[2]),
    scene(p[0], p[1], p[2] + e) - scene(p[0], p[1], p[2] - e),
  ]);
  const v: V3 = [-dir[0], -dir[1], -dir[2]];
  let alb: RGB;
  let ks = 0.1;
  let pw = 12;
  let emit: RGB | null = null;
  let velvet = 0;
  const ax = Math.abs(p[0]);
  if (m === M.WOOD) {
    const g0 = grain(p[0] * 2 + p[2] * 3, p[1] * 1.4, 3);
    alb = [WALNUT[1][0] + (WALNUT[0][0] - WALNUT[1][0]) * g0, WALNUT[1][1] + (WALNUT[0][1] - WALNUT[1][1]) * g0, WALNUT[1][2] + (WALNUT[0][2] - WALNUT[1][2]) * g0];
    ks = 0.35;
    pw = 24;
  } else if (m === M.OAK) {
    // the play-board: grain along it, worn pale along its front edge where hands rest
    const g0 = grain(p[0] * 1.5, p[2] * 2.2 + p[1] * 4, 7);
    const wear = smooth(-0.3, -0.45, p[2]) * 0.35;
    const k = sat(g0 + wear);
    alb = [OAKC[1][0] + (OAKC[0][0] - OAKC[1][0]) * k, OAKC[1][1] + (OAKC[0][1] - OAKC[1][1]) * k, OAKC[1][2] + (OAKC[0][2] - OAKC[1][2]) * k];
    ks = 0.4;
    pw = 30;
  } else if (m === M.GILT) {
    // gilt moulding: bands across it (a bright bead at the opening, a dark cove, a flat, the outer bead), rubbed through
    // to the red bole on the corners
    const du = Math.max(Math.abs(p[0]) - SWH, p[1] < SY0 ? SY0 - p[1] : p[1] > SY1 ? p[1] - SY1 : -1);
    const band = du < 0.022 ? 1.15 : du < 0.045 ? 0.55 : du < 0.085 ? 0.9 : 1.1;
    const rub = smooth(0.62, 0.78, fbm(p[0] * 14, p[1] * 14));
    const k = band * (0.8 + 0.3 * vnoise(p[0] * 60, p[1] * 60));
    alb = [GOLD[0] * k * (1 - rub * 0.4) + 50 * rub, GOLD[1] * k * (1 - rub * 0.6), GOLD[2] * k * (1 - rub * 0.7)];
    ks = 1.6;
    pw = 18;
  } else if (m === M.PANEL) {
    // red lacquer with a gold pinstripe inset round its field
    const fx = 0.56 - Math.abs(ax - 0.66);
    const fy = 0.18 - Math.abs(p[1] - 0.27);
    const inset = Math.min(fx, fy);
    // (a gold-leaf roundel in the middle of each panel: a ring, a rosette of petals in it)
    const mx = ax - 0.66;
    const my = p[1] - 0.27;
    const mr = Math.hypot(mx, my * 1.1);
    const ring = Math.abs(mr - 0.11) < 0.008;
    const sl = mr < 0.075 && mr > 0.018 && Math.cos(Math.atan2(my, mx) * 8) > 0.35 - mr * 4;
    const stripe = Math.abs(inset - 0.045) < 0.006 || ring || sl;
    const craze = 0.9 + 0.12 * fbm(p[0] * 20, p[1] * 20);
    alb = stripe ? [GOLD[0] * 0.9, GOLD[1] * 0.9, GOLD[2] * 0.9] : [LACQ[0] * craze, LACQ[1] * craze, LACQ[2] * craze];
    ks = stripe ? 1.2 : 0.9;
    pw = stripe ? 20 : 60;
  } else if (m === M.PELMET) {
    // a maroon board, a gold band along its scalloped edge, a gold boss in each lobe
    const edge = -pelmet2(p[0], p[1]);
    const ci = Math.round((p[0] + 1.68) / 0.42);
    const cx = -1.68 + Math.max(0, Math.min(8, ci)) * 0.42;
    const boss = Math.hypot(p[0] - cx, p[1] - PEL_Y + 0.01) < 0.03;
    const band = (edge < 0.03 && edge > 0.008) || Math.abs(p[1] - 2.07) < 0.012;
    const g0 = (0.85 + 0.15 * fbm(p[0] * 10, p[1] * 10)) * (0.9 + 0.2 * grain(p[0] * 2, p[1] * 3, 11));
    alb = band || boss ? [GOLD[0], GOLD[1], GOLD[2]] : [MAROON[0] * g0, MAROON[1] * g0, MAROON[2] * g0];
    ks = band || boss ? 1.5 : 0.4;
    pw = band || boss ? 22 : 30;
  } else if (m === M.VELVET) {
    const g0 = 0.85 + 0.2 * vnoise(p[1] * 30, ax * 6);
    alb = [VELV[0] * g0, VELV[1] * g0, VELV[2] * g0];
    velvet = 1;
    ks = 0.05;
  } else if (m === M.ROPE) {
    // twisted gold cord
    const tw = 0.6 + 0.4 * Math.sin((p[0] * 60 + p[1] * 90) * 1.0);
    alb = [GOLD[0] * tw, GOLD[1] * tw, GOLD[2] * tw * 0.8];
    ks = 1.2;
    pw = 16;
  } else if (m === M.BRASS || m === M.COINS) {
    // polished brass, dulled a little with handling; the coins a heap of gold discs
    const k = m === M.COINS ? 0.7 + 0.5 * vnoise(p[0] * 120, p[2] * 120) : 0.85 + 0.2 * fbm(p[0] * 30, p[1] * 30);
    alb = [GOLD[0] * k, GOLD[1] * k * 0.92, GOLD[2] * k * 0.6];
    ks = 2.2;
    pw = 26;
  } else if (m === M.IRON) {
    alb = IRONC;
    ks = 0.8;
    pw = 40;
  } else if (m === M.LANTERN) {
    // the paper lantern: red paper glowing from its candle, the ribs dark bands round it, brighter where the paper is
    // thin to us (facing), its edges deeper red
    const L0 = p[0] < 0 ? LANT[0] : LANT[1];
    const ly = (p[1] - L0[1]) / LR[1];
    const rib = Math.abs(Math.sin(ly * Math.PI * 4.5));
    const face = Math.max(0, dot(n, v));
    const k = (0.35 + 0.75 * face ** 1.5) * (0.7 + 0.3 * smooth(0.1, 0.4, rib)) * (0.9 + 0.15 * fbm(p[0] * 40, p[1] * 40));
    emit = [255 * k * 1.05, 255 * k * 0.42, 255 * k * 0.18];
    alb = [0, 0, 0];
  } else if (m === M.COBBLE) {
    // cobbles: rounded setts in staggered rows, each its own grey, worn smooth on top, dark mud in the joints
    const row = Math.floor(p[2] * 5);
    const u = p[0] * 6 + (row % 2) * 0.5 + (vnoise(p[0] * 3, p[2] * 3) - 0.5) * 0.3;
    const w0 = p[2] * 5;
    const fu = u - Math.floor(u) - 0.5;
    const fw = w0 - Math.floor(w0) - 0.5;
    const r = Math.hypot(fu * 1.1, fw) + (vnoise(p[0] * 20, p[2] * 20) - 0.5) * 0.12;
    const stone = smooth(0.52, 0.34, r);
    const tint = 0.55 + 0.45 * hash(Math.floor(u), row);
    const g0 = 0.8 + 0.3 * vnoise(p[0] * 40, p[2] * 40);
    alb = [(46 + 30 * tint) * stone * g0 + 8, (46 + 28 * tint) * stone * g0 + 8, (54 + 26 * tint) * stone * g0 + 10];
    ks = 0.6 * stone;
    pw = 40;
  } else {
    // the house fronts: lime plaster over a stone plinth, a shuttered window and a door each side
    const win = (ax > 2.1 && ax < 2.9 && p[1] > 1.2 && p[1] < 2.4) || (ax > 3.4 && ax < 4.2 && p[1] < 2.2);
    const plinth = p[1] < 0.5;
    const pl = 0.75 + 0.3 * fbm(p[0] * 3, p[1] * 3);
    alb = win ? [24, 22, 30] : plinth ? [80 * pl, 80 * pl, 90 * pl] : [120 * pl, 116 * pl, 126 * pl];
    if (win && Math.abs(((p[1] * 8) % 1) - 0.5) < 0.12) alb = [50, 44, 50];
    // (one window still lit upstairs on the left, behind its curtain: a small warm square in the blue)
    if (p[0] < -2.25 && p[0] > -2.75 && p[1] > 1.5 && p[1] < 2.15) {
      const bar = Math.abs(p[0] + 2.5) < 0.025 || Math.abs(p[1] - 1.83) < 0.025;
      const kk = bar ? 0.25 : 0.55 + 0.3 * fbm(p[0] * 8, p[1] * 8);
      emit = [170 * kk, 100 * kk, 50 * kk];
    }
    ks = 0.05;
  }
  if (emit) {
    out[0] = tone(emit[0]);
    out[1] = tone(emit[1]);
    out[2] = tone(emit[2]);
    return;
  }
  // (the velvet's folds: the troughs in shade, the ridges out in the light)
  const ao = m === M.VELVET ? 0.35 + 0.65 * sat((CUR_Z + 0.04 - p[2]) / 0.08) : occlusion(p, n);
  // the screen: its points as lights shining out of the opening (towards us), each as bright as the paper there
  let scr = 0;
  let sspec = 0;
  for (const [lx, ly, li] of SAMPLES) {
    const lv: V3 = [lx - p[0], ly - p[1], ZP - 0.01 - p[2]];
    const dist = Math.hypot(lv[0], lv[1], lv[2]);
    const l: V3 = [lv[0] / dist, lv[1] / dist, lv[2] / dist];
    const ce = Math.max(0, l[2]);
    const ndl = Math.max(0, dot(n, l));
    const fall = li / (1 + (dist / 0.9) ** 2);
    scr += ndl * ce * fall;
    const hv = norm3([l[0] + v[0], l[1] + v[1], l[2] + v[2]]);
    sspec += Math.max(0, dot(n, hv)) ** pw * ce * fall;
  }
  // the opening's reveal: the paper's glow right beside it, grazing (the brighter the nearer the paper)
  const inX = ax < SWH + 0.005 && p[1] > SY0 - 0.005 && p[1] < SY1 + 0.005;
  if (inX && p[2] > -0.08 && p[2] < ZP) {
    const near = Math.exp(-(ZP - p[2]) / 0.07);
    const hot = Math.exp(-(((p[0] - HOT[0]) ** 2) / 0.75 + ((p[1] - HOT[1]) ** 2) / 0.34));
    scr += near * (0.9 + 1.4 * hot);
  }
  // the lanterns' red glow on what's round them
  let lan = 0;
  for (const L0 of LANT) {
    const lv: V3 = [L0[0] - p[0], L0[1] - p[1], L0[2] - p[2]];
    const dist = Math.hypot(lv[0], lv[1], lv[2]);
    const ndl = Math.max(0, dot(n, [lv[0] / dist, lv[1] / dist, lv[2] / dist]));
    lan += (ndl * 0.5) / (1 + (dist / 0.6) ** 2);
  }
  // the night: its blue fill from above and a cool rim from behind
  const sky = (0.35 + 0.65 * Math.max(0, n[1])) * ao;
  const moon = Math.max(0, dot(n, MOON_L)) * ao;
  const rim = Math.max(0, dot(n, NIGHT_L)) * (1 - Math.max(0, dot(n, v))) ** 2 * ao;
  // velvet: dark where it faces us, a sheen where it turns away (its pile catching the light at a graze)
  const vf = velvet ? 0.55 + 1.1 * (1 - Math.max(0, dot(n, v))) ** 2 : 1;
  const k0 = ao * vf;
  let r = alb[0] * (SKY[0] * sky + (AMBER[0] * scr + LANT_COL[0] * lan) * k0 + RIM[0] * rim + MOON[0] * moon);
  let g = alb[1] * (SKY[1] * sky + (AMBER[1] * scr + LANT_COL[1] * lan) * k0 + RIM[1] * rim + MOON[1] * moon);
  let bl = alb[2] * (SKY[2] * sky + (AMBER[2] * scr + LANT_COL[2] * lan) * k0 + RIM[2] * rim + MOON[2] * moon);
  r += 255 * ks * sspec * AMBER[0] * ao;
  g += 255 * ks * sspec * AMBER[1] * ao;
  bl += 255 * ks * sspec * AMBER[2] * ao;
  // the street in the night's haze, darker away from the booth
  if (m === M.COBBLE || m === M.PLASTER) {
    const fade = m === M.COBBLE ? 0.5 : 1.5;
    r *= fade;
    g *= fade;
    bl = bl * fade + 6;
  }
  out[0] = tone(r);
  out[1] = tone(g);
  out[2] = tone(bl);
}

function traced(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const w = Math.ceil(W * k);
  const h = Math.ceil(H * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const rgb: RGB = [0, 0, 0];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      traceAt((i + 0.5) / k, (j + 0.5) / k, rgb);
      const q = (j * w + i) * 4;
      d[q] = rgb[0];
      d[q + 1] = rgb[1];
      d[q + 2] = rgb[2];
      d[q + 3] = 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, 0, 0, W, H);
  cv.width = cv.height = 0;
}

// ——— the shadows on the paper ———

/** The shadows' colour, multiplied over the paper: the lantern's light blocked, only the street's glow left. */
const SHADOW = '#2a120c';

/** The foot: its sole's contact (card units), its width; struck, toes spread and squashed by the hit. */
const FOOT = { x: 350, y: 206, w: 116 };
const STRUCK = { pose: pose({ curl: -0.6, wiggle: [-0.8, 0.7, -0.6, 0.8, -0.7] }), tilt: 0.1, sx: 0.92, sy: 1.03 };
const FOOT_BOX = { x: FOOT.x - 96, y: 54, w: 192, h: FOOT.y + 8 - 54 };

/** The peel: the puppeteer's grip (the swing's pivot), the handle's angle (radians, from +x, screen y down), its length,
 *  the blade's width and length. */
const PEEL = { x: 132, y: 226, ang: -0.36, len: 92, bw: 70, bl: 70 };
const PEEL_BOX = { x: 112, y: 114, w: 194, h: 122 };

/** The peel's outline at a turn `rot` about its grip: a long round handle, shoulders flaring into a wide blade, its
 *  front a shallow curve with rounded corners, a hanging hole near the handle's end. */
function peelPath(ctx: Ctx, rot: number): void {
  const a = PEEL.ang + rot;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const at = (u: number, v: number): [number, number] => [PEEL.x + dx * u - dy * v, PEEL.y + dy * u + dx * v];
  const L0 = PEEL.len;
  const hw = PEEL.bw / 2;
  const F = L0 + PEEL.bl;
  ctx.beginPath();
  ctx.moveTo(...at(-4, -4.6));
  ctx.lineTo(...at(L0 - 16, -3.8));
  // the shoulder flaring out to the blade
  ctx.bezierCurveTo(...at(L0 - 4, -4), ...at(L0 - 2, -hw * 0.9), ...at(L0 + 8, -hw));
  ctx.lineTo(...at(F - 9, -hw - 1));
  ctx.quadraticCurveTo(...at(F, -hw - 1), ...at(F + 1, -hw + 9));
  ctx.quadraticCurveTo(...at(F + 5, 0), ...at(F + 1, hw - 9));
  ctx.quadraticCurveTo(...at(F, hw + 1), ...at(F - 9, hw + 1));
  ctx.lineTo(...at(L0 + 8, hw));
  ctx.bezierCurveTo(...at(L0 - 2, hw * 0.9), ...at(L0 - 4, 4), ...at(L0 - 16, 3.8));
  ctx.lineTo(...at(-4, 4.6));
  ctx.quadraticCurveTo(...at(-10, 0), ...at(-4, -4.6));
  ctx.closePath();
  const [hx, hy] = at(4, 0);
  ctx.moveTo(hx + 1.6, hy);
  ctx.arc(hx, hy, 1.6, 0, TAU, true);
  // a slice cut through the blade (the puppet-maker's mark), its pepperoni left standing in it
  ctx.moveTo(...at(L0 + 16, 0));
  ctx.lineTo(...at(F - 12, -hw * 0.62));
  ctx.quadraticCurveTo(...at(F - 4, 0), ...at(F - 12, hw * 0.62));
  ctx.closePath();
  for (const [u, v, r] of [[F - 22, -8, 4.2], [F - 21, 9, 3.8], [F - 38, 1, 3.4]] as const) {
    const [px, py] = at(u, v);
    ctx.moveTo(px + r, py);
    ctx.arc(px, py, r, 0, TAU);
  }
}

/** A shape's shadow on the paper: a soft penumbra, then the core (sharp: the puppet is pressed to the paper). */
function shadowOf(ctx: Ctx, draw: (c: Ctx) => void, box: { x: number; y: number; w: number; h: number }, a = 1, blur = 2.5): void {
  const k = Math.max(1, ctx.getTransform().a || 1);
  const [c, x] = makeCanvas(Math.ceil(box.w * k), Math.ceil(box.h * k));
  x.scale(k, k);
  x.translate(-box.x, -box.y);
  draw(x);
  ctx.save();
  ctx.globalAlpha = 0.45 * a;
  ctx.filter = `blur(${(blur * k).toFixed(1)}px)`;
  ctx.drawImage(c, box.x, box.y, box.w, box.h);
  ctx.filter = `blur(${(0.3 * k).toFixed(1)}px)`;
  ctx.globalAlpha = a;
  ctx.drawImage(c, box.x, box.y, box.w, box.h);
  ctx.restore();
  c.width = c.height = 0;
}

/** The foot's silhouette: Barefoot Bob as the game draws him, made one flat shape, struck (toes spread, squashed and
 *  knocked a little aside). Like a cut-out puppet's, the creases between his toes and round his nails are cut through,
 *  so the toes read apart; his leg runs up the paper, paler as it rises (further from the paper than his foot). */
function footShape(c: Ctx): void {
  const k = Math.max(1, c.getTransform().a || 1);
  const s = Math.min(3, (FOOT.w / 220) * k);
  const f = footFigure('bob', STRUCK.pose, s, 200);
  const d = FOOT.w / 220 / f.s;
  // the figure on its own canvas at texel size, its dark creases and outline found by their value
  const B = FOOT_BOX;
  const [fc, fx] = makeCanvas(Math.ceil(B.w * k), Math.ceil(B.h * k));
  fx.scale(k, k);
  fx.translate(FOOT.x - B.x, FOOT.y - B.y);
  fx.rotate(STRUCK.tilt);
  fx.scale(STRUCK.sx, STRUCK.sy);
  fx.drawImage(f.canvas, -f.ox * d, -f.oy * d, f.canvas.width * d, f.canvas.height * d);
  const img = fx.getImageData(0, 0, fc.width, fc.height);
  const px = img.data;
  const fw = fc.width;
  const fh = fc.height;
  // (its value, and the value round it: a crease is darker than the skin about it)
  const lum = new Float32Array(fw * fh);
  for (let i = 0, q = 0; i < lum.length; i++, q += 4) lum[i] = px[q + 3] ? 0.3 * px[q] + 0.59 * px[q + 1] + 0.11 * px[q + 2] : 200;
  const r = Math.max(2, Math.round(3 * k));
  const tmp = new Float32Array(fw * fh);
  const avg = new Float32Array(fw * fh);
  for (let j = 0; j < fh; j++) {
    for (let i = 0; i < fw; i++) {
      let sum = 0;
      let n = 0;
      for (let t = Math.max(0, i - r); t <= Math.min(fw - 1, i + r); t++, n++) sum += lum[j * fw + t];
      tmp[j * fw + i] = sum / n;
    }
  }
  for (let j = 0; j < fh; j++) {
    for (let i = 0; i < fw; i++) {
      let sum = 0;
      let n = 0;
      for (let t = Math.max(0, j - r); t <= Math.min(fh - 1, j + r); t++, n++) sum += tmp[t * fw + i];
      avg[j * fw + i] = sum / n;
    }
  }
  // (its alpha blurred: deep inside the shape it's near 1, at the rim it falls; a cut-out's thin middle lets a little
  // of the screen through, its edges stay dark)
  const al = new Float32Array(fw * fh);
  const R2 = Math.max(3, Math.round(6 * k));
  for (let j = 0; j < fh; j++) {
    for (let i = 0; i < fw; i++) {
      let sum = 0;
      let n = 0;
      for (let t = Math.max(0, i - R2); t <= Math.min(fw - 1, i + R2); t++, n++) sum += px[(j * fw + t) * 4 + 3];
      tmp[j * fw + i] = sum / n;
    }
  }
  for (let j = 0; j < fh; j++) {
    for (let i = 0; i < fw; i++) {
      let sum = 0;
      let n = 0;
      for (let t = Math.max(0, j - R2); t <= Math.min(fh - 1, j + R2); t++, n++) sum += tmp[t * fw + i];
      al[j * fw + i] = sum / n / 255;
    }
  }
  const [sr, sg, sb] = hex(SHADOW);
  const cutY = (FOOT.y - 70 - B.y) * k;
  for (let i = 0, q = 0; q < px.length; i++, q += 4) {
    const a = px[q + 3];
    if (!a) continue;
    // (cut through where it's darker than round it: the creases between the toes and round the nails, low down only)
    const row = Math.floor(i / fw);
    const cut = row > cutY ? smooth(0.99, 0.84, lum[i] / Math.max(1, avg[i])) * smooth(cutY, cutY + 8 * k, row) : 0;
    px[q] = sr;
    px[q + 1] = sg;
    px[q + 2] = sb;
    px[q + 3] = a * (1 - cut) * (1 - 0.16 * smooth(0.75, 1, al[i]));
  }
  fx.putImageData(img, 0, 0);
  // the leg paler as it rises
  fx.setTransform(1, 0, 0, 1, 0, 0);
  fx.globalCompositeOperation = 'destination-out';
  const fade = fx.createLinearGradient(0, (FOOT.y - 120 - B.y) * k, 0, 0);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.7, 'rgba(0,0,0,0.55)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  fx.fillStyle = fade;
  fx.fillRect(0, 0, fc.width, (FOOT.y - 120 - B.y) * k);
  c.drawImage(fc, B.x, B.y, B.w, B.h);
  fc.width = fc.height = 0;
}

function peelShape(c: Ctx, rot = 0): void {
  peelPath(c, rot);
  const g0 = c.createRadialGradient(HIT.x - 20, HIT.y, 10, HIT.x - 20, HIT.y, 170);
  g0.addColorStop(0, '#1a0806');
  g0.addColorStop(1, '#3e1c10');
  c.fillStyle = g0;
  c.fill('evenodd');
  // the grip's end fades: the puppeteer's hand is further back from the paper
  c.save();
  c.globalCompositeOperation = 'destination-out';
  const g = c.createRadialGradient(PEEL.x - 4, PEEL.y + 2, 0, PEEL.x - 4, PEEL.y + 2, 26);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(PEEL.x - 40, PEEL.y - 40, 80, 80);
  c.restore();
}

/** Where the blade meets the foot, and the two bursts (one for each slap). */
const HIT = { x: 296, y: 162 };
const BURSTS: [number, number, number][] = [[HIT.x + 2, HIT.y - 46, 1], [HIT.x + 6, HIT.y + 32, 1]];

/** The swing on the paper: two fading echoes of the peel back along its arc, speed lines behind its front edge, and
 *  the two bursts at the hit (one for each slap), all in shadow. */
function swing(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (const [rot, a] of [[-0.56, 0.2], [-0.3, 0.32]] as const) {
    shadowOf(ctx, (c) => peelShape(c, rot), { x: 100, y: 30, w: 210, h: 206 }, a, 4);
  }
  // speed lines: two fans of arcs about the grip, one swept into each burst (a slap each)
  ctx.strokeStyle = SHADOW;
  ctx.lineCap = 'round';
  for (const [bx, by] of BURSTS) {
    const R = Math.hypot(bx - PEEL.x, by - PEEL.y) - 14;
    const a1 = Math.atan2(by - PEEL.y, bx - PEEL.x) - 0.06;
    for (const [dr, w, len] of [[0, 2.8, 0.5], [-12, 2.2, 0.4], [-24, 1.6, 0.3]] as const) {
      const a0 = a1 - len;
      const n = 10;
      for (let i = 0; i < n; i++) {
        const u0 = i / n;
        const u1 = (i + 1) / n;
        ctx.lineWidth = w * (0.2 + 0.8 * u1);
        ctx.globalAlpha = 0.1 + 0.7 * u1;
        ctx.beginPath();
        ctx.arc(PEEL.x, PEEL.y, R + dr, a0 + (a1 - a0) * u0, a0 + (a1 - a0) * u1);
        ctx.stroke();
      }
    }
  }
  // the foot knocked twice: two fading echoes of it shaken aside
  for (const [dx, a] of [[20, 0.26], [10, 0.42]] as const) {
    shadowOf(ctx, (c) => {
      c.translate(dx, -dx * 0.15);
      footShape(c);
    }, { x: FOOT_BOX.x + dx, y: FOOT_BOX.y - dx * 0.15, w: FOOT_BOX.w, h: FOOT_BOX.h }, a, 3);
  }
  ctx.restore();
}

/** The bursts: two the same, one at the blade's top corner and one at its bottom (the two slaps), the paper flashing
 *  white-hot behind each. Over the shadows (a layer after them), so neither is dimmed where the blade or the toes reach. */
function bursts(ctx: Ctx): void {
  for (const [bx, by, seed] of BURSTS) {
    glowAt(ctx, bx, by, 30, '#fff4d0', 0.7);
    burst(ctx, bx, by, 26, 1, seed);
  }
}
const BURST_BOX = { x: HIT.x - 40, y: HIT.y - 90, w: 90, h: 165 };

/** A burst of spikes (a shadow-puppet's cut-out star) at (x, y). */
function burst(ctx: Ctx, x: number, y: number, r: number, a: number, seed: number, col = SHADOW): void {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = a;
  ctx.fillStyle = col;
  const n = 9;
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU + hash(i, seed) * 0.3 + 0.2;
    const r0 = r * 0.45;
    const r1 = r * (0.85 + hash(i, seed + 7) * 0.5);
    const wa = 0.16;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(an - wa) * r0, y + Math.sin(an - wa) * r0);
    ctx.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1);
    ctx.lineTo(x + Math.cos(an + wa) * r0, y + Math.sin(an + wa) * r0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ——— the lanterns' cords and tassels, the ropes' tassels ———

function hangings(ctx: Ctx): void {
  ctx.save();
  for (const L0 of LANT) {
    const [tx, ty] = proj([L0[0], L0[1] + LR[1], L0[2]]);
    const [ax0, ay0] = proj([L0[0], 2.04, L0[2]]);
    ctx.strokeStyle = '#120a0a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax0, ay0);
    ctx.lineTo(tx, ty - 2);
    ctx.stroke();
    // the lantern's tassel under it
    const [bx, by] = proj([L0[0], L0[1] - LR[1] - 0.02, L0[2]]);
    tassel(ctx, bx, by + 1, 16, '#c02a1a', '#ff8a3a');
  }
  // the curtains' rope tassels, hanging from the tie-back's front
  for (const s of [-1, 1]) {
    const [tx, ty] = proj([s * (curtainIn(TIE_Y) + 0.06), TIE_Y - 0.03, CUR_Z - 0.09]);
    tassel(ctx, tx, ty, 20, '#a87a2a', '#ffd070');
  }
  ctx.restore();
}

/** A tassel hanging from (x, y): a knob, a skirt of threads, lit from the screen's side. */
function tassel(ctx: Ctx, x: number, y: number, len: number, col: string, lit: string): void {
  const g = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
  const toScreen = x < 280;
  g.addColorStop(0, toScreen ? rgba(col, 1) : lit);
  g.addColorStop(1, toScreen ? lit : rgba(col, 1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y + 3, 3.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 2.2, y + 5);
  ctx.lineTo(x + 2.2, y + 5);
  ctx.lineTo(x + 4.5, y + len);
  ctx.lineTo(x - 4.5, y + len);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#1a0a06', 0.5);
  ctx.lineWidth = 0.6;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 0.6, y + 7);
    ctx.lineTo(x + i * 1.35, y + len);
    ctx.stroke();
  }
}

// ——— the picture ———

function world(ctx: Ctx): void {
  traced(ctx);
  L.surround(ctx, 0.35);
  // the screen's glow spilling over the frame and the curtains' inner edges, the lanterns' haloes
  glowAt(ctx, (PX0 + PX1) / 2, (PY0 + PY1) / 2, 260, '#ff9a3a', 0.16, 0.6);
  for (const L0 of LANT) {
    const [lx, ly] = proj(L0);
    glowAt(ctx, lx, ly, 70, '#ff5a20', 0.32);
    glowAt(ctx, lx, ly, 26, '#ffc080', 0.35);
  }
  boardRim(ctx);
  hangings(ctx);
  swing(ctx);
}

/** The play-board's front edge caught by the lanterns and the screen: a warm line along it, brightest under the screen. */
function boardRim(ctx: Ctx): void {
  const [x0, y0] = proj([-1.45, LEDGE_Y, -LEDGE_D]);
  const [x1, y1] = proj([1.45, LEDGE_Y, -LEDGE_D]);
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, rgba('#ff8a40', 0));
  g.addColorStop(0.2, rgba('#ffa050', 0.5));
  g.addColorStop(0.5, rgba('#ffd090', 0.7));
  g.addColorStop(0.8, rgba('#ffa050', 0.5));
  g.addColorStop(1, rgba('#ff8a40', 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = g;
  for (const [w, a] of [[4, 0.25], [1.2, 0.8]] as const) {
    ctx.globalAlpha = a;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 0.5);
    ctx.lineTo(x1, y1 + 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** The one light: the screen, its hot spot where the lantern burns behind it, amber; the night a deep blue. */
const [HX, HY] = proj([HOT[0], HOT[1], ZP]);
const L = keyLight({ x: HX, y: HY, col: '#ffa040', reach: 300, dark: '#060a1e', fill: '#2a3a72', hot: '#fff0c8', rimCol: '#ffd8a0' });

export const DOUBLE_CARD: CardSceneSpec = {
  id: 'double',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 140, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'peel', motion: 'sprite', blend: 'multiply', box: PEEL_BOX, draw: (ctx) => shadowOf(ctx, (c) => peelShape(c), PEEL_BOX) },
    { id: 'foot', motion: 'sprite', blend: 'multiply', box: FOOT_BOX, draw: (ctx) => shadowOf(ctx, footShape, FOOT_BOX, 1, 2) },
    { id: 'bursts', box: BURST_BOX, draw: (ctx) => bursts(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.32),
};

/** A candle's flicker (−1…1), whole cycles of the loop only: four waves at once, quick ones riding slow ones. */
const candle = (p: number, ph: number): number => 0.42 * Math.sin(TAU * (4 * p + ph)) + 0.28 * Math.sin(TAU * (9 * p + ph * 1.7)) + 0.18 * Math.sin(TAU * (17 * p + ph * 2.9)) + 0.08 * Math.sin(TAU * (29 * p + ph * 4.3));

/** A flame's light swelling (k > 0) or sinking (k < 0) round (x, y), out to r: it scales what's already lit there (the
 *  paper, the shadows on it, the curtains' lit edges) instead of adding over it, so the shadows stay shadows. */
function flameLight(ctx: Ctx, x: number, y: number, r: number, k: number, sy = 1): void {
  if (Math.abs(k) < 0.005) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  const col = k > 0 ? '#5a3410' : '#7a6a78';
  const a = Math.min(1, Math.abs(k));
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.5, rgba(col, a * 0.6));
  g.addColorStop(1, rgba(col, 0));
  ctx.globalCompositeOperation = k > 0 ? 'color-dodge' : 'multiply';
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

/** The ambient (all loop, under the beat): the candle in the lantern behind the screen flickering, the paper's light
 *  and everything it lights swelling and sinking with it, its hot spot wandering as the flame leans, the shadows
 *  trembling a little the other way; the two paper lanterns' candles flickering on their own. */
function doubleAmbient(k: CardLive): RareAmbient {
  const peel = k.sprite('peel');
  const foot = k.sprite('foot');
  const lants = LANT.map((l) => proj(l));
  /** The flame's lean (−1…1, x and y). */
  const lean = (p: number): [number, number] => [Math.sin(TAU * (2 * p + 0.1)) * 0.7 + Math.sin(TAU * (5 * p + 0.4)) * 0.3, Math.sin(TAU * (3 * p + 0.7)) * 0.6 + Math.sin(TAU * (7 * p)) * 0.4];
  return {
    update(p) {
      // (the shadows shift against the flame's lean: the puppets are close to the paper, so only a little; neither the
      // beat nor the rest moves them, so this is their whole offset)
      const [lx, ly] = lean(p);
      for (const s of [peel, foot]) {
        s.x = -0.9 * lx;
        s.y = -0.5 * ly;
      }
    },
    draw(ctx, p) {
      const [lx, ly] = lean(p);
      const f = candle(p, 0);
      flameLight(ctx, HX + 6 * lx, HY + 4 * ly, 250, 0.4 * f, 0.7);
      lants.forEach(([x, y], i) => {
        // (each its own flicker, and a slow breath of its own across the loop)
        const g = candle(p, 0.31 + i * 0.47) + 0.15 * Math.sin(TAU * (p + i * 0.5));
        flameLight(ctx, x, y, 46, 0.5 * g);
        if (g > 0) glowFast(ctx, x, y, 16, '#ffc080', 0.22 * g);
      });
    },
  };
}

/** The beat's two slaps: the peel's turn and the foot's squash at progress u (0 … 1). Each slap winds back and comes
 *  in fast; the foot springs back from the first hit and takes the second. */
function slaps(u: number): { rot: number; sq: number } {
  // wind back (0 … 0.16), slap (0.16 … 0.22), back (0.3 … 0.42), slap (0.42 … 0.48), settle
  const back = 0.55;
  let rot = 0;
  if (u < 0.16) rot = -back * smooth(0, 0.16, u);
  else if (u < 0.22) rot = -back * (1 - smooth(0.16, 0.22, u));
  else if (u < 0.3) rot = 0;
  else if (u < 0.42) rot = -back * 0.8 * smooth(0.3, 0.42, u);
  else if (u < 0.48) rot = -back * 0.8 * (1 - smooth(0.42, 0.48, u));
  // the foot: out of its squash while the peel is away (0 squashed as in the still … 1 at ease), squashed at each hit
  let sq = 0;
  if (u < 0.16) sq = smooth(0.02, 0.14, u);
  else if (u < 0.22) sq = 1 - smooth(0.2, 0.22, u);
  else if (u < 0.3) sq = 0;
  else if (u < 0.42) sq = 0.7 * smooth(0.32, 0.42, u);
  else if (u < 0.48) sq = 0.7 * (1 - smooth(0.46, 0.48, u));
  return { rot, sq };
}

registerCardScene(
  DOUBLE_CARD,
  rareLive({
    loop: 5,
    at: 1.5,
    dur: 1.5,
    sprites: { peel: 1, foot: 1 },
    ambient: doubleAmbient,
    setup(k) {
      const peel = k.sprite('peel');
      const foot = k.sprite('foot');
      peel.pivot = [PEEL.x, PEEL.y];
      foot.pivot = [FOOT.x, FOOT.y];
      return {
        beat(u) {
          const { rot, sq } = slaps(u);
          peel.rotation = rot;
          // (at ease: wider and lower than the still's struck pose, which the slap squeezes sideways, and leaning back)
          foot.scaleX = 1 + 0.2 * sq;
          foot.scaleY = 1 - 0.1 * sq;
          foot.rotation = -0.14 * sq;
        },
        draw(ctx, u) {
          // a flash of the paper behind the hit at each slap, and the burst's spikes thrown out
          for (const [t0, s] of [[0.22, 1], [0.48, 0.8]] as const) {
            const v = (u - t0) / 0.14;
            if (v <= 0 || v >= 1) continue;
            glowFast(ctx, HIT.x, HIT.y, 70 * s, '#ffd890', 0.35 * (1 - v) * s);
            const [bx, by] = BURSTS[t0 === 0.22 ? 0 : 1];
            burst(ctx, bx, by, (24 + 30 * v) * s, 0.75 * (1 - v), t0 === 0.22 ? 5 : 6);
          }
        },
      };
    },
  }),
);
