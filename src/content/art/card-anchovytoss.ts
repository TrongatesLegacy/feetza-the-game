// Anchovy Toss's card (Common: a still; Common batch 31, the gate's AT1, the slap). The card throws an anchovy at the
// front foot every few seconds, so the picture is the hit: on a Breton fishing quay at night, under one lamp, an
// anchovy hurled like a dart has slapped Pedicure Patty on her big toe with a wet SPLAT, the fish bent round the toe
// and a burst of brine flying off it, her foot jolting back. The foot earns its place: the card throws at the front
// foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the quay lamp in front of her, at the top left, warm
// yellow. It pools on the wet granite round her, lights her front and the fish (a hard window of it in the fish's
// silver and in every drop of brine) and lays its reflection down the wet stones. The cool fill is the harbour's night:
// the dark water behind, the boats and the far quay's houses, rimming her far side and the fish's back blue.
//
// Far to near: the night sky (brushed, a few stars), the far quay (granite houses, slate roofs, lit windows), the
// harbour (dark water, ripples, the lights' streaks, the jetty's green harbour light), two moored fishing boats
// (planked hulls, a wheelhouse, masts and rigging), a heap of nets with floats on the quay; the quay's wet granite
// setts in perspective with the lamp's pool, its streaked reflection and puddles; Patty (the game's roster foot,
// litFoot, front-on, her leg fading above her ankle) with her contact; the splash (jets of brine out from the hit, a
// white flash of foam); then traced pixel by pixel and inked: the anchovy (a glossy silver body bent round her big toe,
// its blue-green back, a lateral line, scales, an eye, a forked tail) and the drops of brine (each a lit glassy bead);
// then the lamp's head at the corner and its glints.
//
// Scale: the foot and the fish about two thirds of the frame; the hit near the focus.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { type Sample, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, catmull, fbm, hash, hex, lengths, lerp3, mul3, nearest, pixels, put, smooth } from '../../art/scene/pixels';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0c14';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

// ——— the quay's perspective (world: x right, z away from us, the stones at height 0, the eye EH over them) ———

/** The horizon's y, the vanishing point's x, the focal length (card units) and the eye's height. */
const HY = 112;
const VX = 280;
const FL = 300;
const EH = 1.6;
/** The quay's far edge (its coping) away from us, and the water beyond it. */
const EDGE_Z = 6.2;
const EDGE_Y = HY + (FL * EH) / EDGE_Z;

/** The lamp: its head at the top left in front of her (card units), its pool on the stones round her. */
const LAMP = { x: 60, y: 48 };
const POOL = { x: 262, y: 270, rx: 230, ry: 46 };

// ——— the foot ———

const FOOT = { id: 'patty', x: 280, y: 242, w: 128 };
const STANCE = { tilt: 0.08, sx: STANCES.struck.sx, sy: STANCES.struck.sy, lift: 0 };

/** Patty under the lamp: warm gold on her front from the top left, the harbour's blue in her shade and rimming her far
 *  side, the wet stones' warm bounce under her; her leg fading out above her ankle. */
const LIGHT: FootLight = {
  key: { from: [-0.7, -0.55], lit: '#ffe6b0', shade: '#3e4a8c' },
  wash: '#f4f0f8',
  bounce: { col: '#ffb060', a: 0.3, h: 0.2 },
  rims: [
    { from: [0.95, -0.2], col: '#8ab4ff', a: 0.95, w: 4.5 },
    { from: [-0.9, -0.3], col: '#ffd890', a: 0.95, w: 4 },
  ],
  fade: [312, 298],
  shin: { col: '#4a4a7a', a: 0.4, from: 262, to: 318 },
};

// ——— the anchovy: a body along a curve, bent round her big toe ———

/** Its spine, head to the root of its tail (card units): the head over the toe's top at the left, the body bent down
 *  round the toe's right side, the tail flung out behind it. */
const SPINE: Pt[] = catmull(
  [
    [294, 212],
    [312, 197],
    [337, 193],
    [358, 203],
    [369, 222],
    [372, 242],
    [386, 256],
    [406, 254],
  ],
  10,
);
const SPINE_S = lengths(SPINE);
const FISH_L = SPINE_S[SPINE_S.length - 1];
/** Its half-width along it (0 its snout, 1 the root of its tail). */
const halfW = (f: number): number => (f < 0.16 ? 17.5 * Math.sqrt(f / 0.16) : 17.5 - 11.5 * smooth(0.25, 1, f)) + 0.8;
/** The tail's fork: from the spine's end, its two lobes. */
const TAIL_END = SPINE[SPINE.length - 1];
const TAIL_DIR = (() => {
  const a = SPINE[SPINE.length - 3];
  const l = Math.hypot(TAIL_END[0] - a[0], TAIL_END[1] - a[1]);
  return [(TAIL_END[0] - a[0]) / l, (TAIL_END[1] - a[1]) / l] as const;
})();

/** The fish at a card point: [along (0…1), across (−1 its back … 1 its belly), the tangent] or null. */
function fishAt(x: number, y: number): [number, number, number, number] | null {
  if (x < 250 || x > 430 || y < 154 || y > 290) return null;
  const [s, a, tx, ty] = nearest(SPINE, SPINE_S, x, y);
  const f = s / FISH_L;
  const hw = halfW(f);
  if (s <= 0.01) {
    // the snout: rounded
    if (Math.hypot(x - SPINE[0][0], y - SPINE[0][1]) < 1.5) return [0, 0, tx, ty];
    return null;
  }
  if (Math.abs(a) > hw) return null;
  return [f, a / hw, tx, ty];
}
/** The tail fin at a card point: [along it (0…1), across (−1…1)] or null. */
function tailAt(x: number, y: number): [number, number] | null {
  const dx = x - TAIL_END[0];
  const dy = y - TAIL_END[1];
  const u = dx * TAIL_DIR[0] + dy * TAIL_DIR[1];
  const v = -dx * TAIL_DIR[1] + dy * TAIL_DIR[0];
  if (u < -2 || u > 34) return null;
  const spread = 3.5 + u * 0.8;
  if (Math.abs(v) > spread) return null;
  // the fork: a notch cut into its trailing edge
  if (u > 34 - 18 * (1 - Math.abs(v) / spread)) return null;
  return [u / 34, v / spread];
}

/** The lamp's light across the card (from the top left, in front: a little towards us). */
const LDIR: [number, number, number] = (() => {
  const v: [number, number, number] = [-0.55, -0.6, 0.58];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

/** The anchovy: a blue-green back with a dark stripe, a silver flank with its lateral line and scales, a white belly;
 *  modelled round its body by the lamp (a hard window of it along the flank), the harbour's blue rimming its back. */
function shadeFish(f: number, a: number, tx: number, ty: number, x: number, y: number): RGB {
  // the body's normal on the card: across it (+a towards its belly), out of the card by its roundness
  const nz = Math.sqrt(Math.max(0, 1 - a * a));
  const nx = -ty * a;
  const ny = tx * a;
  const lam = Math.max(0, nx * LDIR[0] + ny * LDIR[1] + nz * LDIR[2]);
  let alb: RGB;
  if (a < -0.35) alb = lerp3(hx('#16405a'), hx('#2a7a88'), smooth(-1, -0.35, a));
  else if (a < 0.45) alb = lerp3(hx('#b8c4d0'), hx('#e8eef4'), smooth(-0.35, 0.45, a));
  else alb = hx('#f4f4f0');
  // the dark stripe along its back and the silver band's bright edge under it
  if (a > -0.42 && a < -0.3) alb = hx('#7ac8c8');
  // scales: rows of crisp arcs on the flank
  const sx = (f * FISH_L) / 5.5;
  const sy = a * 4 + 0.5 * Math.floor(sx);
  const fx = sx - Math.floor(sx);
  const fy = sy - Math.floor(sy);
  if (f > 0.2 && f < 0.92 && a > -0.75 && a < 0.6 && Math.hypot(fx - 0.15, fy - 0.5) > 0.5 && Math.hypot(fx - 0.15, fy - 0.5) < 0.6) alb = mul3(alb, 0.72);
  // the lateral line
  if (Math.abs(a + 0.05 - 0.04 * Math.sin(f * 20)) < 0.04 && f > 0.22) alb = mul3(alb, 0.6);
  // the gill cover: a crisp curve behind the head
  const gill = Math.abs(f - 0.17 - 0.035 * a * a);
  if (gill < 0.008 && a > -0.8 && a < 0.8) alb = hx('#2a3a4a');
  // its light: the lamp, the night's blue fill, the harbour's rim on its back
  let c: RGB = [alb[0] * (0.22 + 0.95 * lam), alb[1] * (0.25 + 0.88 * lam), alb[2] * (0.34 + 0.75 * lam)];
  c = add3(c, hx('#2a4a8a'), 0.35 * smooth(-0.2, -0.9, a));
  // the lamp's hard window along the flank: a crisp warm-white band with a dark mirror band beside it
  const hl = a + 0.08 * Math.sin(f * 9);
  if (hl > -0.25 && hl < -0.08) c = add3(c, hx('#fff6dc'), 1.1);
  else if (hl > -0.08 && hl < 0.02) c = mul3(c, 0.6);
  else if (hl > 0.05 && hl < 0.12) c = add3(c, hx('#ffe0a0'), 0.45);
  // its iridescence: a violet and green shift along the silver
  c = add3(c, f % 0.2 < 0.1 ? hx('#5a3a8a') : hx('#2a8a6a'), 0.12 * smooth(-0.3, 0.3, a) * smooth(0.6, 0.2, a));
  // the eye: a big black bead in a silver ring, a hard glint
  const ex = SPINE[3][0] - 22;
  const ey = SPINE[3][1] - 8;
  const ed = Math.hypot(x - (SPINE[0][0] + 13), y - (SPINE[0][1] - 1));
  if (ed < 6) c = ed < 4.2 ? hx('#05060a') : lerp3(hx('#d8dce4'), hx('#8a96a8'), smooth(4.2, 6, ed));
  if (Math.hypot(x - (SPINE[0][0] + 12), y - (SPINE[0][1] - 2.5)) < 1.6) c = hx('#ffffff');
  void ex;
  void ey;
  // the mouth: a short dark line at the snout
  if (f < 0.07 && Math.abs(a - 0.15) < 0.09) c = hx('#1a1c24');
  return c;
}

function shadeTail(u: number, v: number, x: number, y: number): RGB {
  // its rays: fine stripes fanning out, the fin a see-through grey-blue, darker at its edges
  const ray = Math.abs(Math.sin(v * 9));
  let c: RGB = lerp3(hx('#4a6e8e'), hx('#b4c8d8'), 0.6 * (1 - Math.abs(v)) * (1 - 0.4 * u));
  if (ray < 0.2) c = mul3(c, 0.72);
  c = add3(c, hx('#ffe0a0'), 0.35 * smooth(0.4, 1, -v) * (1 - u));
  // a pale edge light round its lobes, so it holds against the stones
  c = add3(c, hx('#cfe6ff'), 0.55 * smooth(0.72, 0.95, Math.abs(v)));
  void x;
  void y;
  return c;
}

// ——— the brine: drops flung off the slap, each a glassy bead ———

/** The drops: [x, y, radius]; flying out from the hit (the fish's back, up and away over the water). */
const DROPS: readonly (readonly [number, number, number])[] = [
  [352, 138, 7.5],
  [388, 148, 6.5],
  [344, 110, 5.5],
  [412, 176, 7],
  [438, 150, 4.5],
  [370, 114, 4.8],
  [420, 126, 4.2],
  [358, 86, 4],
  [452, 196, 3.8],
  [432, 208, 5],
  [398, 100, 3.4],
  [464, 222, 3.2],
  [452, 170, 3.2],
  [382, 84, 3],
  [476, 186, 5.5],
  [494, 158, 4],
  [460, 132, 5],
  [486, 216, 3.6],
  [430, 100, 4.4],
];
const HIT: Pt = [346, 188];
/** A drop at a card point: [its index, dx, dy (−1…1 across it)] or null. Each a teardrop, its tail back towards the
 *  hit. */
function dropAt(x: number, y: number): [number, number, number] | null {
  for (let i = 0; i < DROPS.length; i++) {
    const [cx, cy, r] = DROPS[i];
    const dx = x - cx;
    const dy = y - cy;
    if (Math.abs(dx) > r * 2.6 || Math.abs(dy) > r * 2.6) continue;
    // its tail: stretched back along the line to the hit
    const bx = HIT[0] - cx;
    const by = HIT[1] - cy;
    const bl = Math.hypot(bx, by) || 1;
    const along = (dx * bx + dy * by) / bl;
    const across = (-dx * by + dy * bx) / bl;
    const rr = along > 0 ? r * (1 - clamp(along / (r * 2.4), 0, 1)) : r;
    if (Math.hypot(across, Math.min(along, 0)) < rr || (along > 0 && Math.abs(across) < rr && along < r * 2.4)) return [i, dx / r, dy / r];
  }
  return null;
}
function shadeDrop(dx: number, dy: number): RGB {
  const d = Math.min(1, Math.hypot(dx, dy));
  // glassy: dark-edged, the harbour's blue-green through it, the lamp as a hard warm glint at the top left and a
  // bright caustic at the bottom right
  let c: RGB = lerp3(hx('#9ad8e8'), hx('#2a5a7a'), d * d);
  c = add3(c, hx('#ffe8b0'), 0.6 * smooth(0.9, 0.2, Math.hypot(dx - 0.4, dy - 0.4)) * 0.6);
  if (Math.hypot(dx + 0.35, dy + 0.38) < 0.3) c = hx('#ffffff');
  return c;
}

const ID_FISH = 1;
const ID_TAIL = 2;
const ID_DROP = 10;

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return hi === ID_FISH || hi === ID_TAIL ? 3.4 : 2.4;
  if (lo === ID_FISH && hi === ID_TAIL) return 2.2;
  return 2;
}

function paintSolids(ctx: Ctx): void {
  const sample = (x: number, y: number): Sample | null => {
    const d = dropAt(x, y);
    if (d) return { id: ID_DROP + d[0], c: shadeDrop(d[1], d[2]) };
    const f = fishAt(x, y);
    if (f) return { id: ID_FISH, c: shadeFish(f[0], f[1], f[2], f[3], x, y) };
    const t = tailAt(x, y);
    if (t) return { id: ID_TAIL, c: shadeTail(t[0], t[1], x, y) };
    return null;
  };
  traceSolid(ctx, { x: 220, y: 90, w: 240, h: 210 }, 3, sample, inkW, hex(INK), 80);
}

// ——— the harbour and the quay ———

/** The wet granite setts: their colour, the lamp's pool and its streaked reflection, puddles. */
function quayPx(x: number, y: number, o: Float32Array): void {
  const z = (FL * EH) / Math.max(0.5, y - HY);
  const wx = ((x - VX) * z) / FL;
  // the setts: rows across, each stone its own shade, the joints dark
  const row = Math.floor(z / 0.42);
  const sx = (wx + (row % 2) * 0.33 + 50) / 0.66;
  const col = Math.floor(sx);
  const fx = sx - col;
  const fz = z / 0.42 - row;
  const t = hash(col, row);
  let c: RGB = lerp3(hx('#3a4252'), hx('#6a7080'), 0.45 * t + 0.55 * fbm(wx * 3, z * 3, 2));
  // granite speckle
  if (fbm(wx * 40, z * 40, 1) > 0.68) c = mul3(c, 1.25);
  // each sett domed: lit along its near edge (towards the lamp), darker into its joints
  const jx = Math.min(fx, 1 - fx);
  const jz = Math.min(fz, 1 - fz);
  const jw = 0.06 + 0.02 * z;
  c = mul3(c, 0.75 + 0.35 * smooth(0, 0.3, Math.min(jx, jz)));
  if (jx < jw * 0.5 || jz < jw) c = hx('#12141c');
  // the lamp's pool
  const pd = Math.hypot((x - POOL.x) / POOL.rx, (y - POOL.y) / POOL.ry);
  const pool = Math.exp(-pd * pd * 1.6);
  c = add3(mul3(c, 0.45 + 1.1 * pool), hx('#ff9a3a'), 0.35 * pool);
  // wet: the lamp's reflection streaked down the stones under it, broken by the joints; the sky's blue in the rest
  const streak = Math.exp(-(((x - (LAMP.x + 40 + (y - 150) * 0.55)) / 26) ** 2)) * smooth(150, 230, y);
  if (!(jx < jw * 0.5 || jz < jw)) c = add3(c, hx('#ffc870'), 0.9 * streak * (0.5 + 0.5 * fbm(x * 0.2, y * 0.6, 2)));
  c = add3(c, hx('#2a3c6a'), 0.25 * smooth(HY + 60, HY + 120, y) * (1 - pool));
  // puddles: mirror-dark, the lamp's light in their rims
  const pu = fbm(wx * 0.9 + 4, z * 0.9, 3);
  if (pu > 0.7) {
    c = lerp3(hx('#141c2e'), hx('#2a3c5e'), fbm(x * 0.05, y * 0.3, 2));
    c = add3(c, hx('#ffd080'), 1.2 * streak + 0.5 * pool * smooth(0.7, 0.72, pu) * smooth(0.76, 0.72, pu));
  }
  put(o, c);
}

/** The night behind: the sky, the far quay's houses, the harbour's dark water with the lights' streaks. */
function harbourPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  if (y < HY - 26 - 14 * houseLine(x)) {
    // the sky: a deep blue brushed with slanting strokes, a few stars
    c = lerp3(hx('#0e1a3a'), hx('#2a3c6a'), y / HY);
    const u = x * 0.98 + y * 0.2;
    const v = -x * 0.2 + y * 0.98;
    const row = Math.floor(v / 9);
    const seg = Math.floor((u + hash(row, 3) * 200) / 60);
    c = add3(c, [8, 9, 12], hash(seg, row) - 0.5);
    if (hash(Math.floor(x / 3), Math.floor(y / 3)) > 0.992) c = hx('#e8eeff');
  } else if (y < HY) {
    // the far quay: granite houses, slate roofs, a few lit windows
    const hx0 = Math.floor(x / 46);
    const roof = HY - 26 - 14 * houseLine(x);
    c = lerp3(hx('#1e2638'), hx('#2e3850'), hash(hx0, 2));
    if (y < roof + 6) c = lerp3(hx('#141a28'), hx('#2a3448'), smooth(roof, roof + 6, y));
    const wxx = (x % 46) / 46;
    const wyy = (y - roof - 10) / 9;
    if (wyy > 0 && wyy < 2.2 && wyy % 1.1 < 0.7 && ((wxx > 0.2 && wxx < 0.36) || (wxx > 0.6 && wxx < 0.76)) && hash(hx0, Math.floor(wyy)) > 0.45) c = hx('#f0b860');
  } else {
    // the harbour: dark water, its ripples catching the sky, the lights laid on it in broken streaks
    const zz = (FL * EH) / Math.max(0.5, y - HY);
    c = lerp3(hx('#0c1426'), hx('#1a2a46'), fbm(x * 0.02, y * 0.4, 2));
    const rip = Math.sin(x * 0.12 / (1 + 0.1 * zz) + fbm(x * 0.05, y * 0.6, 2) * 6 + y * 1.3);
    if (rip > 0.82) c = add3(c, hx('#3a5a8a'), 0.5);
    // the far windows' and the lamp's streaks
    for (const lx of [40, 96, 190, 330, 470]) {
      const k = Math.exp(-(((x - lx) / 4) ** 2)) * (rip > 0.2 ? 1 : 0.3);
      c = add3(c, hx('#f0b860'), 0.6 * k);
    }
    c = add3(c, hx('#50ffa0'), 0.55 * Math.exp(-(((x - 516) / 5) ** 2)) * (rip > 0.2 ? 1 : 0.3));
  }
  put(o, c);
}
const houseLine = (x: number): number => {
  const i = Math.floor(x / 46);
  const f = (x % 46) / 46;
  // pitched roofs: each house its own height, a gable
  return 0.4 * hash(i, 7) + 0.8 * (1 - Math.abs(f - 0.5) * 2) * (hash(i, 9) > 0.5 ? 1 : 0.3);
};

/** A moored fishing boat: a planked hull (its colour, a white stripe), a wheelhouse, a mast and rigging; its near side
 *  lit by the lamp, its waterline reflection. */
function boat(ctx: Ctx, x: number, y: number, s: number, hull: string, flip: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  // the reflection, broken
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = hull;
  for (let i = 0; i < 6; i++) ctx.fillRect(-56 + hash(i, 1) * 8, 4 + i * 4, 112 - hash(i, 2) * 20, 2);
  ctx.globalAlpha = 1;
  // the hull: a sheer line rising to the bow at the left, a rounded stern
  const hullPath = (): void => {
    ctx.beginPath();
    ctx.moveTo(-70, -22);
    ctx.quadraticCurveTo(0, -12, 58, -16);
    ctx.quadraticCurveTo(64, -6, 54, 2);
    ctx.lineTo(-50, 2);
    ctx.quadraticCurveTo(-66, -6, -70, -22);
    ctx.closePath();
  };
  hullPath();
  const g = ctx.createLinearGradient(0, -22, 0, 2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.2, hull);
  g.addColorStop(1, '#0a0e18');
  ctx.fillStyle = g;
  ctx.fill();
  // its planks
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-72, -14 + i * 5);
    ctx.quadraticCurveTo(0, -7 + i * 4, 64, -10 + i * 4);
    ctx.stroke();
  }
  // the white stripe under the gunwale
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-72, -18);
  ctx.quadraticCurveTo(0, -9, 64, -13);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // the wheelhouse
  ctx.fillStyle = '#c8c4b8';
  ctx.fillRect(14, -40, 26, 26);
  ctx.strokeRect(14, -40, 26, 26);
  ctx.fillStyle = '#f0c070';
  ctx.fillRect(19, -35, 7, 7);
  ctx.fillStyle = '#2a3448';
  ctx.fillRect(29, -35, 7, 7);
  ctx.fillStyle = '#7a2a20';
  ctx.fillRect(12, -44, 30, 5);
  ctx.strokeRect(12, -44, 30, 5);
  // the mast and its rigging
  ctx.strokeStyle = '#1a1c24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, -16);
  ctx.lineTo(-18, -96);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,180,220,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-18, -94);
  ctx.lineTo(-68, -22);
  ctx.moveTo(-18, -94);
  ctx.lineTo(40, -44);
  ctx.moveTo(-18, -70);
  ctx.lineTo(-40, -70);
  ctx.stroke();
  // the lamp's warm rim along the mast and the gunwale
  ctx.strokeStyle = 'rgba(255,190,100,0.8)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-19.5, -16);
  ctx.lineTo(-19.5, -94);
  ctx.moveTo(-70, -23);
  ctx.quadraticCurveTo(0, -13, 58, -17);
  ctx.stroke();
  ctx.restore();
}

/** The heap of nets on the quay at the right: green mesh in folds, orange floats, the lamp's warm on its top. */
function nets(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const heap = (): void => {
    ctx.beginPath();
    ctx.moveTo(-70, 0);
    ctx.bezierCurveTo(-66, -30, -30, -46, 0, -40);
    ctx.bezierCurveTo(30, -50, 64, -30, 70, 0);
    ctx.closePath();
  };
  heap();
  const g = ctx.createLinearGradient(-70, -46, 40, 0);
  g.addColorStop(0, '#6a9a5a');
  g.addColorStop(0.5, '#2a5a3a');
  g.addColorStop(1, '#0e2018');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the mesh: crossing diagonals, its folds' shadows
  ctx.strokeStyle = 'rgba(160,220,150,0.35)';
  ctx.lineWidth = 0.8;
  for (let i = -90; i < 90; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, -50);
    ctx.lineTo(i + 40, 0);
    ctx.moveTo(i + 40, -50);
    ctx.lineTo(i, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(6,16,10,0.6)';
  ctx.lineWidth = 3;
  for (const [a, b] of [
    [-50, -20],
    [-10, -30],
    [30, -18],
  ]) {
    ctx.beginPath();
    ctx.moveTo(a - 20, b + 10);
    ctx.quadraticCurveTo(a, b - 6, a + 24, b + 6);
    ctx.stroke();
  }
  ctx.restore();
  heap();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // the floats
  for (const [fx, fy] of [
    [-40, -26],
    [-6, -38],
    [28, -30],
    [52, -14],
  ]) {
    const fg = ctx.createRadialGradient(fx - 2, fy - 2, 0.5, fx, fy, 6);
    fg.addColorStop(0, '#ffd0a0');
    fg.addColorStop(0.5, '#f06a20');
    fg.addColorStop(1, '#7a2408');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 7, 5, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

/** The quay's coping along its edge: big dressed granite blocks, their top lit, a dark shadow line under. */
function coping(ctx: Ctx): void {
  ctx.save();
  const y = EDGE_Y;
  for (let x = -20; x < W + 40; ) {
    const w = 52 + hash(x, 3) * 20;
    const g = ctx.createLinearGradient(0, y - 6, 0, y + 6);
    g.addColorStop(0, '#8a90a0');
    g.addColorStop(0.35, '#4a5262');
    g.addColorStop(1, '#1a1e28');
    ctx.fillStyle = g;
    ctx.fillRect(x, y - 6, w - 2, 12);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y - 6, w - 2, 12);
    x += w;
  }
  ctx.restore();
}

/** Patty: the game's roster foot in the lamp's light, her bold ink outline stamped round her silhouette, her contact. */
function foot(ctx: Ctx): void {
  const f = litFoot(FOOT.id, STANCES.struck.pose, FOOT.w, { leg: 64, light: LIGHT, res: 2 });
  L.contact(ctx, FOOT.x + 2, FOOT.y + 2, FOOT.w * 0.5, 8, 1);
  L.contact(ctx, FOOT.x, FOOT.y + 1, FOOT.w * 0.38, 4, 1);
  const [sc, sx] = makeCanvas(f.canvas.width, f.canvas.height);
  sx.drawImage(f.canvas, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = INK;
  sx.fillRect(0, 0, f.canvas.width, f.canvas.height);
  const inked: LitFoot = { ...f, canvas: sc };
  for (let a = 0; a < 12; a++) drawLitFoot(ctx, inked, STANCE, FOOT.x + Math.cos((a / 12) * TAU) * 2.4, FOOT.y + Math.sin((a / 12) * TAU) * 2.4, FOOT.w);
  sc.width = sc.height = 0;
  drawLitFoot(ctx, f, STANCE, FOOT.x, FOOT.y, FOOT.w);
  f.canvas.width = f.canvas.height = 0;
}

/** The splash at the hit, behind the fish: jets of brine thrown out from the toe, each a tapered sheet of water
 *  (pale blue-white, its lit edge, inked) running out to its drop, a white flash of foam at the contact. */
function splash(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < DROPS.length; i++) {
    const [dx, dy, r] = DROPS[i];
    if (r < 4.4) continue;
    const ax = dx - HIT[0];
    const ay = dy - HIT[1];
    const l = Math.hypot(ax, ay) || 1;
    const nx = -ay / l;
    const ny = ax / l;
    const w0 = 7 + r * 0.6;
    const bend = (hash(i, 3) - 0.5) * 18;
    const jet = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(HIT[0] + nx * w0 * k, HIT[1] + ny * w0 * k);
      ctx.quadraticCurveTo(HIT[0] + ax * 0.5 + nx * (bend + w0 * 0.5 * k), HIT[1] + ay * 0.5 + ny * (bend + w0 * 0.5 * k), dx - (ax / l) * r * 0.6, dy - (ay / l) * r * 0.6);
      ctx.quadraticCurveTo(HIT[0] + ax * 0.5 + nx * (bend - w0 * 0.5 * k), HIT[1] + ay * 0.5 + ny * (bend - w0 * 0.5 * k), HIT[0] - nx * w0 * k, HIT[1] - ny * w0 * k);
      ctx.closePath();
    };
    jet(1);
    ctx.fillStyle = INK;
    ctx.fill();
    jet(0.62);
    const g = ctx.createLinearGradient(HIT[0], HIT[1], dx, dy);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#bfe6f4');
    g.addColorStop(1, '#5a9ec8');
    ctx.fillStyle = g;
    ctx.fill();
  }
  // the foam at the contact: a crisp white flash, lobed
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    const rr = (i % 2 ? 13 : 22) + 4 * hash(i, 8);
    if (i) ctx.lineTo(HIT[0] + Math.cos(a) * rr, HIT[1] + Math.sin(a) * rr * 0.8);
    else ctx.moveTo(HIT[0] + Math.cos(a) * rr, HIT[1] + Math.sin(a) * rr * 0.8);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

/** The harbour light at the end of the far jetty, upper right: a small white tower, its green lamp, its streak on the
 *  water. */
function harbourLight(ctx: Ctx): void {
  const x = 516;
  const top = 46;
  const base = HY + 4;
  ctx.save();
  // the jetty's arm running out to it
  ctx.fillStyle = '#1a2234';
  ctx.fillRect(430, base - 4, 120, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(430, base - 4, 120, 6);
  const g = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
  g.addColorStop(0, '#ffe0b0');
  g.addColorStop(0.4, '#c8ccd8');
  g.addColorStop(1, '#4a5268');
  ctx.beginPath();
  ctx.moveTo(x - 10, base - 4);
  ctx.lineTo(x - 7, top + 12);
  ctx.lineTo(x + 7, top + 12);
  ctx.lineTo(x + 10, base - 4);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.stroke();
  // its band and its lantern
  ctx.fillStyle = '#2a8a5a';
  ctx.fillRect(x - 8.5, top + 30, 17, 6);
  ctx.strokeRect(x - 8.5, top + 30, 17, 6);
  ctx.fillStyle = '#1a1c24';
  ctx.fillRect(x - 7, top + 2, 14, 10);
  ctx.restore();
  glowAt(ctx, x, top + 6, 34, '#40ff90', 0.35);
  ctx.save();
  ctx.fillStyle = '#c8ffd8';
  ctx.fillRect(x - 4.5, top + 3.5, 9, 7);
  ctx.beginPath();
  ctx.moveTo(x - 8, top + 2);
  ctx.lineTo(x, top - 6);
  ctx.lineTo(x + 8, top + 2);
  ctx.closePath();
  ctx.fillStyle = '#1a1c24';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

/** The lamp's head at the top left corner: a Breton cast-iron lantern, its glass blazing warm. */
function lamp(ctx: Ctx): void {
  glowAt(ctx, LAMP.x, LAMP.y + 8, 150, '#ffc060', 0.45);
  glowAt(ctx, LAMP.x, LAMP.y + 8, 60, '#fff0c0', 0.75);
  ctx.save();
  // drawn about its own centre a third bigger
  ctx.translate(LAMP.x, LAMP.y);
  ctx.scale(1.35, 1.35);
  const x = 0;
  const y = 0;
  ctx.lineJoin = 'round';
  // the arm from the post out of frame
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-60, -40);
  ctx.quadraticCurveTo(x - 20, y - 30, x, y - 18);
  ctx.stroke();
  ctx.strokeStyle = '#2a2c34';
  ctx.lineWidth = 3;
  ctx.stroke();
  // the cap, the glass, the base
  ctx.fillStyle = '#1a1c24';
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 8);
  ctx.lineTo(x, y - 20);
  ctx.lineTo(x + 20, y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 8);
  ctx.lineTo(x + 15, y - 8);
  ctx.lineTo(x + 11, y + 22);
  ctx.lineTo(x - 11, y + 22);
  ctx.closePath();
  const g = ctx.createRadialGradient(x, y + 6, 2, x, y + 6, 18);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#fff0b0');
  g.addColorStop(1, '#ffb040');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#1a1c24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y + 22);
  ctx.stroke();
  ctx.fillStyle = '#1a1c24';
  ctx.fillRect(x - 13, y + 22, 26, 5);
  ctx.strokeStyle = INK;
  ctx.strokeRect(x - 13, y + 22, 26, 5);
  ctx.restore();
}

/** Glints on the brine and the fish: four-pointed sparkles. */
const GLINTS: readonly (readonly [number, number, number])[] = [
  [356, 140, 7],
  [282, 160, 5],
  [418, 172, 5],
  [330, 112, 4],
];
function glints(ctx: Ctx): void {
  ctx.save();
  for (const [x, y, s] of GLINTS) {
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s * 0.6, y);
    ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s * 0.6, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: LAMP.x, y: LAMP.y, col: '#ffc060', reach: 420, dark: '#0a1020', fill: '#2a3c6a', hot: '#fff4d0', rimCol: '#ffe0a0' });

export const ANCHOVYTOSS_CARD: CardSceneSpec = {
  id: 'anchovytoss',
  frame: 'window',
  motion: 'still',
  focus: { x: 320, y: 190, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: EDGE_Y }, harbourPx);
        harbourLight(ctx);
        boat(ctx, 120, EDGE_Y - 10, 0.95, '#1a5aa8', 1);
        boat(ctx, 470, EDGE_Y - 6, 0.85, '#b82a24', -1);
        pixels(ctx, { x: 0, y: EDGE_Y, w: W, h: H - EDGE_Y }, quayPx);
        coping(ctx);
        nets(ctx, 486, EDGE_Y + 44, 0.9);
        L.surround(ctx, 0.35);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        foot(ctx);
        L.contact(ctx, 396, 266, 34, 5, 0.8);
        splash(ctx);
        paintSolids(ctx);
        glints(ctx);
        lamp(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.14, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(ANCHOVYTOSS_CARD);
