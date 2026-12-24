// Free Lunch's card (Legendary: full art, layered, tilting): the salmon leap (run 13's concept gate, FL2). Low at the
// foot of a wild waterfall in a pine gorge on a cool morning, looking up the white water: the river pours over the lip
// between the gorge's wet walls, pines standing over them against a misty sky. Hairy Harold's foot stands in the lip,
// off the falls' middle, toes spread like a bear's paw. Salmon leap up out of the boil in silver arcs and fall back
// (misses); one sails up into his toes and he grips it: the free lunch that comes to you. He holds it up,
// lets it go, and it drops back into the pool. Spray, a faint rainbow in it, foam spreading over the pool under the text.
// Far to near: the sky, the far hills and the gorge's walls and pines (depth 0.85), the pool and the lip (0.6), the
// falls, the fish, his foot and the spray (the top drawing, 0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { billows } from '../../art/scene/fx';
import { type R, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { foamLace } from '../../art/scene/materials';
import { reflect } from '../../art/scene/mirror';
import { cloud } from '../../art/scene/sky';
import { shaft } from '../../art/scene/light';
import { crag, farRidges } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('freelunch');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The far hills' foot, the falls' lip, the pool's surface at the falls' foot. */
const HZ = 236;
const LIP = 262;
const BASE = 446;
/** The falls' edges: at the lip and at its foot. */
const FALL_L0 = 170;
const FALL_R0 = 408;
const FALL_L1 = 150;
const FALL_R1 = 432;
const fallL = (y: number) => lerp(FALL_L0, FALL_L1, sat((y - LIP) / (BASE - LIP)));
const fallR = (y: number) => lerp(FALL_R0, FALL_R1, sat((y - LIP) / (BASE - LIP)));
/** His sole in the lip, his size. */
const FOOT = { x: 336, y: 270 };
const FOOT_ID = 'harold';
const FOOT_W = 138;

/** The morning's light: the sun low over the gorge's left rim, cool, the sky's blue in the shade. */
const SUN = { x: 40, y: -60 };
const LIGHT: [number, number] = [-0.55, -1];
const LIT = '#fff2dc';

// ——— the sky and the far hills ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 30);
  g.addColorStop(0, '#7fa4c8');
  g.addColorStop(0.45, '#a9c2d8');
  g.addColorStop(0.85, '#dfe6e4');
  g.addColorStop(1, '#eef0e6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 40);
  // the sun's glow over the left rim, soft in the haze
  glowFast(ctx, SUN.x + 60, SUN.y + 130, 300, '#fff4dc', 0.22);
  // a few morning clouds, thin, lit from the left
  const air = { color: '#dfe6e4', far: 0.6 };
  for (const [x, y, w, h] of [
    [300, 70, 180, 34],
    [470, 110, 150, 26],
    [190, 128, 120, 20],
  ] as const) cloud(ctx, r, x, y, w, h, { lit: '#fffaf0', body: '#d4dde4', shadow: '#9aaec4', sunX: SUN.x, sunY: SUN.y, rim: 0.4, depth: 0.6, air, kind: 'stratus', wisp: 0.6, a: 0.75 });
  // far ridges, blue in the morning haze, their crests lit from the left
  farRidges(ctx, r, 0, W, { horizon: HZ, n: 3, h: 62, kind: 'hills', col: '#3a5450', air: { color: '#c8d6dc', far: 0.85 }, light: LIGHT, lightCol: '#fff0d8' });
  // the far bank's forest beyond the lip: ranks of spires going back into the mist
  for (let row = 0; row < 3; row++) {
    const far = 1 - row / 2;
    const y = HZ + 8 + row * 9;
    const col = mix('#2c4640', '#b8c8cc', 0.25 + far * 0.5);
    // the forest's body, then its crowns along the top, tall and short together
    ctx.fillStyle = col;
    ctx.fillRect(-10, y - 4, W + 20, 26);
    for (let x = -10; x < W + 10; x += 4 + r() * 5) {
      const h = (6 + r() ** 1.8 * 30) * (0.7 + row * 0.25);
      spire(ctx, x, y + 2 + r() * 4, h, h * 0.34, col, mix(col, '#fff0d8', 0.18));
    }
    // mist pooled between the ranks
    const mg = ctx.createLinearGradient(0, y - 8, 0, y + 14);
    mg.addColorStop(0, rgba('#e4eaea', 0));
    mg.addColorStop(1, rgba('#e4eaea', 0.55 - row * 0.12));
    ctx.fillStyle = mg;
    ctx.fillRect(0, y - 8, W, 22);
  }
}

/** A far conifer as a spire: a dark triangle with ragged tiers, lit down its left edge. */
function spire(ctx: Ctx, x: number, base: number, h: number, w: number, col: string, lit: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, base - h);
  const tiers = 5;
  for (let i = 1; i <= tiers; i++) {
    const v = i / tiers;
    ctx.lineTo(x + w * v * 0.55, base - h + h * v - h * 0.06);
    ctx.lineTo(x + w * v * 0.4, base - h + h * v - h * 0.1);
  }
  ctx.lineTo(x + w * 0.5, base);
  ctx.lineTo(x - w * 0.5, base);
  for (let i = tiers; i >= 1; i--) {
    const v = i / tiers;
    ctx.lineTo(x - w * v * 0.4, base - h + h * v - h * 0.1);
    ctx.lineTo(x - w * v * 0.55, base - h + h * v - h * 0.06);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(lit, 0.5);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x, base - h);
  ctx.lineTo(x - w * 0.5, base - h * 0.08);
  ctx.stroke();
}

// ——— the gorge ———

/** The plunge basin's walls: sheer rock curving round towards us either side of the falls, their rims stepping down
 *  from the card's sides to the lip, their feet in the pool. */
const WALL_L: [number, number][] = [
  [-10, 510],
  [-10, 192],
  [30, 198],
  [66, 210],
  [98, 222],
  [124, 232],
  [146, 242],
  [162, 252],
  [FALL_L0 + 2, LIP - 2],
  [168, 300],
  [160, 350],
  [154, 404],
  [FALL_L1 - 2, BASE + 8],
  [104, 476],
  [40, 494],
];
const WALL_R: [number, number][] = [
  [W + 10, 504],
  [W + 10, 184],
  [530, 190],
  [496, 202],
  [466, 216],
  [442, 230],
  [424, 244],
  [414, 254],
  [FALL_R0 - 2, LIP - 2],
  [410, 320],
  [418, 384],
  [FALL_R1, BASE + 8],
  [476, 472],
  [536, 488],
];
/** Along a wall's rim (its outline's points from the card's side to the lip). */
const rimOf = (wall: [number, number][]) => wall.slice(1, 9);

/** The rock behind the falls: black and wet, seen through the gaps between the falling ropes of water. */
function behindFalls(ctx: Ctx, r: R): void {
  ctx.save();
  fallsPath(ctx, 8);
  ctx.clip();
  const g = ctx.createLinearGradient(0, LIP, 0, BASE);
  g.addColorStop(0, '#141c1c');
  g.addColorStop(1, '#2a3836');
  ctx.fillStyle = g;
  ctx.fillRect(FALL_L1 - 20, LIP - 10, FALL_R1 - FALL_L1 + 40, BASE - LIP + 30);
  for (let i = 0; i < 90; i++) {
    const x = FALL_L1 + r() * (FALL_R1 - FALL_L1);
    const y = LIP + 10 + r() * (BASE - LIP - 10);
    ctx.fillStyle = rgba('#9ab4b4', 0.12 + r() * 0.2);
    ctx.fillRect(x, y, 2 + r() * 6, 0.8);
  }
  ctx.restore();
}

/** A wall's outline as a path. */
const outlinePath = (ctx: Ctx, pts: [number, number][]) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

/** The gorge: the plunge basin's walls, sheer wet rock curving round towards us, dark with moss and seeps and hung
 *  with ferns, the left in the shade of its rim (the sun behind it), the right catching the low sun high up; pines along
 *  both rims against the sky, leaning in over the gorge, the nearest big at the card's top corners. */
function gorge(ctx: Ctx, r: R): void {
  behindFalls(ctx, r);
  // the rims' pines, behind the walls' tops: bigger towards the card's sides (nearer), the far ones in the mist
  for (const [wall, side] of [
    [WALL_L, -1],
    [WALL_R, 1],
  ] as const) {
    const rim = rimOf(wall);
    for (let i = 0; i < 22; i++) {
      const v = (i + r() * 0.7) / 22;
      const seg = Math.min(rim.length - 2, Math.floor(v * (rim.length - 1)));
      const f = v * (rim.length - 1) - seg;
      const x = lerp(rim[seg][0], rim[seg + 1][0], f);
      const y = lerp(rim[seg][1], rim[seg + 1][1], f) + 8;
      const near = 1 - v;
      const h = lerp(40, 230, near ** 1.4) * (0.8 + r() * 0.4);
      conifer(ctx, r, x, y, h, h * 0.34, lerp(0.7, 0.1, near), -side * 0.06 * near);
    }
  }
  crag(ctx, r, WALL_L, { col: '#2a2e2c', light: LIGHT, lightCol: '#b8c8d8', wet: 0.9, facet: 14, strata: 26, dip: 0.3, edgeX: 120 });
  crag(ctx, r, WALL_R, { col: '#3e3c34', light: LIGHT, lightCol: LIT, wet: 0.8, facet: 14, strata: 26, dip: -0.3 });
  seeps(ctx, r, WALL_L, '#c8d4e4', 0.6);
  seeps(ctx, r, WALL_R, LIT, 1);
  moss(ctx, r, WALL_L, 0.55);
  moss(ctx, r, WALL_R, 1);
  // the left wall in the shade of the rim: cool, darker down towards the pool
  ctx.save();
  outlinePath(ctx, WALL_L);
  ctx.clip();
  const sg = ctx.createLinearGradient(0, 190, 0, 500);
  sg.addColorStop(0, rgba('#1a2a3a', 0.2));
  sg.addColorStop(1, rgba('#060c10', 0.55));
  ctx.fillStyle = sg;
  ctx.fillRect(-10, 100, 200, 410);
  ctx.restore();
  // the right wall: the sun warm along its rim, the spray's shade low down
  ctx.save();
  outlinePath(ctx, WALL_R);
  ctx.clip();
  const lg = ctx.createLinearGradient(0, 90, 0, 500);
  lg.addColorStop(0, rgba('#ffe0b0', 0.2));
  lg.addColorStop(0.35, rgba('#ffe0b0', 0));
  lg.addColorStop(1, rgba('#060c10', 0.5));
  ctx.fillStyle = lg;
  ctx.fillRect(400, 80, 170, 430);
  ctx.restore();
  // the rims caught by the low sun (the right one most), and the spray's haze over the walls' feet by the falls
  for (const [wall, a] of [
    [WALL_L, 0.35],
    [WALL_R, 0.7],
  ] as const) {
    const rim = rimOf(wall);
    ctx.strokeStyle = rgba(LIT, a);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    rim.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 1.5) : ctx.moveTo(x, y + 1.5)));
    ctx.stroke();
  }
  for (const x of [FALL_L1 - 10, FALL_R1 + 10]) {
    ctx.save();
    ctx.translate(x, BASE - 30);
    ctx.scale(1, 1.6);
    const hg = ctx.createRadialGradient(0, 0, 4, 0, 0, 90);
    hg.addColorStop(0, rgba('#e4ecec', 0.4));
    hg.addColorStop(1, rgba('#e4ecec', 0));
    ctx.fillStyle = hg;
    ctx.fillRect(-100, -100, 200, 200);
    ctx.restore();
  }
  // ferns hanging from the ledges, wet and bright
  for (const [x, y, s, d] of [
    [158, 300, 11, 1],
    [150, 372, 10, 1],
    [70, 300, 14, 1],
    [418, 300, 11, -1],
    [430, 364, 10, -1],
    [500, 320, 14, -1],
  ] as const) fern(ctx, r, x, y, s, d);
  // the low sun through the left rim's pines: a pale shaft slanting down across the mist onto the falls
  shaft(ctx, r, [-40, -20, 60, -20], [230, 470, 400, 470], '#fff6e4', 0.1);
  // the nearest pines: over the card's top corners, lit down their left sides
  for (const [x, b, h, w, lean] of [
    [-14, 230, 290, 96, 0.06],
    [574, 220, 300, 100, -0.06],
  ] as const) conifer(ctx, r, x, b, h, w, 0, lean);
}

/** Seeps down a wall: dark wet stains running down from its ledges, a glint along each. */
function seeps(ctx: Ctx, r: R, outline: [number, number][], lit: string, a: number): void {
  ctx.save();
  outlinePath(ctx, outline);
  ctx.clip();
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  for (let i = 0; i < 30; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0) * 0.7;
    const l = 20 + r() * 80;
    const w = 2 + r() * 6;
    const g = ctx.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, rgba('#05080a', 0.35));
    g.addColorStop(1, rgba('#05080a', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, l);
    ctx.fillStyle = rgba(lit, 0.18 * a);
    ctx.fillRect(x + 0.5, y + 2, 0.8, l * 0.6);
  }
  ctx.restore();
}

/** Moss carpeting a wall: cushions of it in drifts over the ledges (clustered, not sprinkled), dark at their roots,
 *  their tops catching the light, wet and brighter where the sun reaches. */
function moss(ctx: Ctx, r: R, outline: [number, number][], lit: number): void {
  ctx.save();
  outlinePath(ctx, outline);
  ctx.clip();
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  for (let c = 0; c < 14; c++) {
    const cx = x0 + r() * (x1 - x0);
    const cy = y0 + r() ** 1.4 * (y1 - y0);
    const cw = 24 + r() * 44;
    const ch = 5 + r() * 8;
    const n = 30 + Math.floor(r() * 30);
    // the drift's dark body first
    for (let i = 0; i < n; i++) {
      const x = cx + (r() + r() - 1) * cw;
      const y = cy + (r() + r() - 1) * ch;
      const s = 3 + r() * 6;
      ctx.fillStyle = rgba(mix('#121e0c', '#263c16', r()), 0.6);
      ctx.beginPath();
      ctx.ellipse(x, y, s, s * 0.6, 0, 0, TAU);
      ctx.fill();
    }
    // the cushions' lit tops
    for (let i = 0; i < n; i++) {
      const x = cx + (r() + r() - 1) * cw;
      const y = cy + (r() + r() - 1) * ch;
      const s = 2 + r() * 4;
      ctx.fillStyle = rgba(mix('#3a5a24', '#7a9a48', r() * lit), 0.3 + 0.3 * lit);
      ctx.beginPath();
      ctx.ellipse(x - s * 0.2, y - s * 0.3, s * 0.8, s * 0.4, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** A fern hanging from a ledge: fronds arching out and down, tapering, their leaflets fine and lit on top. `dir` the
 *  way it hangs. */
function fern(ctx: Ctx, r: R, x: number, y: number, s: number, dir: number): void {
  ctx.lineCap = 'round';
  for (let f = 0; f < 5; f++) {
    const ang = -0.9 + f * 0.42 + (r() - 0.5) * 0.2;
    const len = s * (1.8 + r() * 0.9);
    const ex = x + dir * Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len * 0.6 + len * 0.55;
    const cx = x + dir * Math.cos(ang) * len * 0.7;
    const cy = y + Math.sin(ang) * len * 0.7 - s * 0.2;
    const pt = (v: number): [number, number] => [(1 - v) * (1 - v) * x + 2 * v * (1 - v) * cx + v * v * ex, (1 - v) * (1 - v) * y + 2 * v * (1 - v) * cy + v * v * ey];
    ctx.strokeStyle = '#24401a';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    for (let k = 1; k < 12; k++) {
      const v = k / 12;
      const [px, py] = pt(v);
      const [qx, qy] = pt(Math.min(1, v + 0.02));
      const a = Math.atan2(qy - py, qx - px);
      const l = s * 0.34 * Math.sin(Math.PI * (0.15 + v * 0.85)) + 0.5;
      for (const side of [-1, 1]) {
        const la = a + side * 1.1;
        ctx.strokeStyle = side * dir < 0 ? '#5a7e3a' : '#2c4a22';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(la) * l, py + Math.sin(la) * l);
        ctx.stroke();
      }
    }
  }
}

/**
 * A conifer: a trunk and tiers of drooping boughs, wider down the tree, broken and uneven; each bough a few clumps of
 * needles, dark at the heart, their upper sides lit from the left (the morning sun) and their undersides in the sky's
 * cool shade; `air` (0…1) pales it into the mist, `lean` tips it out over the gorge.
 */
function conifer(ctx: Ctx, r: R, x: number, base: number, h: number, w: number, air: number, lean: number): void {
  const fog = (c: string) => mix(c, '#c4d2d8', air * 0.85);
  const at = (u: number): [number, number] => [x + lean * h * u, base - h * u];
  ctx.strokeStyle = fog('#2a1e18');
  ctx.lineWidth = Math.max(1, w * 0.06);
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.lineTo(...at(1));
  ctx.stroke();
  const tiers = Math.max(7, Math.round(h / 11));
  for (let i = 0; i < tiers; i++) {
    const u = 0.08 + (0.92 * i) / (tiers - 1);
    const [cx, cy] = at(u);
    for (const side of [-1, 1]) {
      if (r() < 0.12 && u < 0.8) continue;
      const half = (w / 2) * (1 - u * 0.85) * (0.75 + r() * 0.5);
      const droop = half * (0.25 + r() * 0.2);
      // the bough's clumps along it, out to its tip
      const n = Math.max(2, Math.round(half / 7));
      for (let k = 0; k < n; k++) {
        const v = (k + 0.6) / n;
        const px = cx + side * half * v;
        const py = cy + droop * v * v;
        const cw = (half / n) * (1.2 + r() * 0.5);
        const ch = cw * (0.42 + r() * 0.2);
        // dark mass
        ctx.fillStyle = fog(side < 0 ? '#16281c' : '#0f1e16');
        ctx.beginPath();
        ctx.ellipse(px, py, cw, ch, side * 0.25 * v, 0, TAU);
        ctx.fill();
        // needles on its top, lit on the sun's side
        const lit = side < 0 ? 0.7 : 0.3;
        ctx.strokeStyle = fog(mix('#2a4a2c', '#9ab868', lit * (0.4 + r() * 0.5)));
        ctx.lineWidth = Math.max(0.6, w * 0.016);
        ctx.beginPath();
        for (let m = 0; m < 4; m++) {
          const nx = px + (r() - 0.5) * cw * 1.6;
          const ny = py - ch * (0.3 + r() * 0.5);
          ctx.moveTo(nx, ny);
          ctx.lineTo(nx + side * (1 + r() * 2), ny + 1.5 + r() * 2.5);
        }
        ctx.stroke();
      }
    }
  }
  // the sky's rim down its right side, the sun's down its left
  const [tx, ty] = at(1);
  ctx.strokeStyle = rgba(fog('#e0ecf4'), 0.25);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(x + w * 0.45, base - h * 0.08);
  ctx.stroke();
  ctx.strokeStyle = fog('#16281c');
  ctx.lineWidth = Math.max(0.8, w * 0.03);
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(tx + lean * 6, ty - h * 0.07);
  ctx.stroke();
}

/** The lip: the river's glassy tongue curling over the edge, the morning sky caught on it, green-dark beneath. */
function tongue(ctx: Ctx, r: R): void {
  const y0 = LIP - 8;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(FALL_L0 + 4, y0 + 6);
  ctx.quadraticCurveTo((FALL_L0 + FALL_R0) / 2, y0 - 4, FALL_R0 - 4, y0 + 5);
  ctx.quadraticCurveTo(FALL_R0 + 1, LIP + 2, FALL_R0 - 1, LIP + 8);
  ctx.lineTo(FALL_L0 + 1, LIP + 8);
  ctx.quadraticCurveTo(FALL_L0 - 1, LIP + 2, FALL_L0 + 4, y0 + 6);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y0, 0, LIP + 8);
  g.addColorStop(0, '#c8d8dc');
  g.addColorStop(0.3, '#6a8c84');
  g.addColorStop(0.75, '#2e4a44');
  g.addColorStop(1, '#a8c0c0');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 46; i++) {
    const x = FALL_L0 + r() * (FALL_R0 - FALL_L0);
    ctx.strokeStyle = rgba('#e8f0f0', 0.15 + r() * 0.35);
    ctx.lineWidth = 0.8 + r() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y0 + 1);
    ctx.quadraticCurveTo(x + 1, LIP, x + 2, LIP + 10);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the pool ———

/** The falls (at rest) alone, for the pool to mirror, broken (painted for the still). */
function upperImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, BASE + 8);
  falls(x, 0);
  return c;
}

/** Where the pool meets the basin's walls: at the falls' foot, coming down towards us at the sides. */
const shore = (x: number) => BASE + 4 + Math.max(0, Math.abs(x - 291) - 130) ** 1.35 * 0.1 + Math.sin(x * 0.07) * 1.5 + Math.sin(x * 0.19) * 1;

/** The pool under the falls: green-dark water churned white at the falls' foot, the gorge and the falls mirrored in it
 *  broken into wobbling bands, foam in lace and drifting lines, wet boulders at the near corners; calm under the text. */
function pool(ctx: Ctx, r: R): void {
  const y0 = BASE - 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, H + 10);
  for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, shore(x));
  ctx.lineTo(W + 10, H + 10);
  ctx.closePath();
  ctx.clip();
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, '#5a7c76');
  g.addColorStop(0.3, '#3e605a');
  g.addColorStop(1, '#1c3234');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, H - y0);
  const up = upperImg();
  reflect(ctx, up, { x: 0, y: 0, w: W, h: BASE + 8 }, BASE + 4, { a: 0.4, row: 2, squash: 0.6, wobble: (y) => Math.sin(y * 0.5) * (3 + (y - BASE) * 0.07) + Math.sin(y * 0.11) * 4, clip: { x: 0, y: y0, w: W, h: H - y0 } });
  up.width = 0;
  // the water's own colour over the mirror, deeper and darker nearer
  const dg = ctx.createLinearGradient(0, y0, 0, H);
  dg.addColorStop(0, rgba('#3a6660', 0.15));
  dg.addColorStop(1, rgba('#0e2024', 0.5));
  ctx.fillStyle = dg;
  ctx.fillRect(0, y0, W, H - y0);
  // foam: long broken lines of it drifting out from the boil, wavering, wider apart and thicker nearer
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const v = r() ** 1.2;
    const y = y0 + 8 + v * (H - y0 - 8);
    const spread = 110 + v * 280;
    const x = 290 + (r() + r() - 1) * spread;
    const len = 12 + r() * (24 + v * 70);
    const amp = 1 + v * 3;
    const ph = r() * TAU;
    ctx.strokeStyle = rgba('#e8f2f0', (0.12 + r() * 0.22) * (1 - v * 0.5));
    ctx.lineWidth = 0.6 + v * 1.4;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const px = x - len / 2 + (len * k) / 8;
      const py = y + Math.sin(ph + k * 0.9) * amp - (1 - ((px - 290) / (spread + 1)) ** 2) * 4;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // the boil's white spreading at the falls' foot, soft
  ctx.save();
  ctx.translate((FALL_L1 + FALL_R1) / 2, y0 + 2);
  ctx.scale(1, 0.22);
  const bg = ctx.createRadialGradient(0, 0, 10, 0, 0, (FALL_R1 - FALL_L1) * 0.7);
  bg.addColorStop(0, rgba('#eef4f2', 0.75));
  bg.addColorStop(0.6, rgba('#eef4f2', 0.3));
  bg.addColorStop(1, rgba('#eef4f2', 0));
  ctx.fillStyle = bg;
  ctx.fillRect(-W, -400, W * 2, 800);
  ctx.restore();
  foamLace(ctx, r, (x) => BASE + 4 + Math.sin(x * 0.05) * 3, FALL_L1 - 30, FALL_R1 + 30, 8, { a: 0.7, col: '#f0f6f4', shadow: '#1a2e2e', seed: 4 });
  // boulders at the near corners: wet, dark, moss on their tops, the water lapping round them
  boulder(ctx, r, 30, 604, 150, 96);
  boulder(ctx, r, 548, 610, 160, 110);
  boulder(ctx, r, 112, 512, 44, 18);
  // the walls' feet in the water: a lace of foam where they meet it
  foamLace(ctx, r, (x) => shore(x) + 1, 0, FALL_L1 - 4, 4, { a: 0.45, col: '#e0ecea', shadow: '#0e1e20', seed: 8 });
  foamLace(ctx, r, (x) => shore(x) + 1, FALL_R1 + 4, W, 4, { a: 0.45, col: '#e0ecea', shadow: '#0e1e20', seed: 9 });
  ctx.restore();
}

function boulder(ctx: Ctx, r: R, x: number, y: number, w: number, h: number): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    pts.push([x + Math.cos(a) * w * (0.5 + r() * 0.06), y + Math.sin(a) * h * (0.85 + r() * 0.15)]);
  }
  // its dark reflection under it, broken
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = rgba('#0a1618', 0.35 - k * 0.05);
    ctx.fillRect(x - w * 0.48 + Math.sin(k * 2) * 3, y + 2 + k * 3, w * 0.96, 2);
  }
  crag(ctx, r, pts, { col: '#3a3e3a', light: LIGHT, lightCol: LIT, wet: 1, facet: Math.max(8, w / 6), edgeX: x + w * 0.1 });
  // moss on its top
  ctx.fillStyle = rgba('#4a6a30', 0.6);
  ctx.beginPath();
  ctx.ellipse(x - w * 0.1, y - h * 0.8, w * 0.26, h * 0.1, -0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#a8c86a', 0.3);
  ctx.beginPath();
  ctx.ellipse(x - w * 0.14, y - h * 0.84, w * 0.18, h * 0.05, -0.1, 0, TAU);
  ctx.fill();
  // the water's edge: a wet dark band, a line of foam
  ctx.fillStyle = rgba('#0a1214', 0.5);
  ctx.beginPath();
  ctx.ellipse(x, y - 3, w * 0.5, 5, 0, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#e8f0ee', 0.55);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, w * 0.53, 4, 0, Math.PI * 1.02, Math.PI * 1.98);
  ctx.stroke();
}

// ——— the falls (live) ———

const TILE_W = FALL_R1 - FALL_L1 + 40;
const TILE_H = 160;
/** The falling water as a tile that repeats down: ropes of white water (bright where they're thick, parting into gaps
 *  where the rock shows), clumps of white with tails of spray running down them (lit from the left, cool on the right).
 *  Fixed across, so sliding it down keeps the ropes where they are and the water pours through them. */
const tileC = C.slot<HTMLCanvasElement>();
function fallsTile(): HTMLCanvasElement {
  if (tileC.v) return tileC.v;
  const [c, x] = makeCanvas(TILE_W, TILE_H);
  const r = rng(77);
  // each column's thickness: a few ropes and the gaps between them
  const raw: number[] = [];
  let v = 0.6;
  for (let i = 0; i < TILE_W; i++) {
    v += (r() - 0.5) * 0.16 + (0.65 - v) * 0.025;
    v = Math.max(0, Math.min(1, v));
    raw.push(v);
  }
  const rope = raw.map((_, i) => {
    let s = 0;
    for (let k = -5; k <= 5; k++) s += raw[Math.max(0, Math.min(TILE_W - 1, i + k))];
    return sat((s / 11 - 0.2) * 1.5);
  });
  for (let i = 0; i < TILE_W; i++) {
    const t = rope[i];
    const side = i / TILE_W;
    const col = mix(mix('#c8dce0', '#8aa4b0', sstep(0.5, 1, side)), '#ffffff', t * 0.6);
    x.fillStyle = rgba(col, 0.15 + t * 0.7);
    x.fillRect(i, 0, 1, TILE_H);
  }
  // clumps of white with tails, wrapping round the tile's height
  for (let i = 0; i < 300; i++) {
    const px = r() * TILE_W;
    const t = rope[Math.floor(px)];
    if (r() > t + 0.1) continue;
    const y = r() * TILE_H;
    const w = 1.5 + r() * 4;
    const len = 10 + r() * 34;
    const lit = 1 - 0.4 * sstep(0.5, 1, px / TILE_W);
    for (const dy of [-TILE_H, 0, TILE_H]) {
      const g = x.createLinearGradient(0, y + dy - len, 0, y + dy);
      g.addColorStop(0, rgba('#ffffff', 0));
      g.addColorStop(0.8, rgba('#ffffff', (0.2 + r() * 0.3) * lit));
      g.addColorStop(1, rgba('#ffffff', 0.55 * lit));
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(px, y + dy - len / 2, w / 2, len / 2, 0, 0, TAU);
      x.fill();
    }
  }
  // fine streaks over it, and a few cool shadows in the folds
  x.lineCap = 'round';
  for (let i = 0; i < 1100; i++) {
    const px = r() * TILE_W;
    const t = rope[Math.floor(px)];
    if (r() > t + 0.15) continue;
    const y = r() * TILE_H;
    const len = 8 + r() * 40;
    x.strokeStyle = r() < 0.75 ? rgba('#ffffff', 0.15 + r() * 0.4) : rgba('#4a6470', 0.25 + r() * 0.25);
    x.lineWidth = 0.6 + r() * 1.4;
    for (const dy of [-TILE_H, 0, TILE_H]) {
      x.beginPath();
      x.moveTo(px, y + dy);
      x.lineTo(px + (r() - 0.5) * 0.8, y + dy + len);
      x.stroke();
    }
  }
  return (tileC.v = c);
}

/** The falls' outline: from the lip, flaring as it falls, its edges ragged with spray (`pad` grows it). */
const EDGE = (() => {
  const r = rng(31);
  const n = 24;
  const l: [number, number][] = [];
  const rr: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const v = i / n;
    const y = LIP + 4 + v * (BASE + 6 - LIP - 4);
    const j = (r() - 0.5) * 6 * v;
    l.push([fallL(y) - v * v * 10 + j, y]);
    rr.push([fallR(y) + v * v * 10 - (r() - 0.5) * 6 * v, y]);
  }
  return { l, r: rr };
})();
function fallsPath(ctx: Ctx, pad = 0): void {
  ctx.beginPath();
  EDGE.l.forEach(([x, y], i) => (i ? ctx.lineTo(x - pad, y) : ctx.moveTo(x - pad, y - pad)));
  for (let i = EDGE.r.length - 1; i >= 0; i--) ctx.lineTo(EDGE.r[i][0] + pad, EDGE.r[i][1] - (i === 0 ? pad : 0));
  ctx.closePath();
}

/** The water pouring: the tile slid down four times a loop, the lip's top lit, its sides turning away into shade,
 *  its foot lost in the boil's white; spray streaming off its edges. */
function falls(ctx: Ctx, t: number): void {
  const tile = fallsTile();
  ctx.save();
  fallsPath(ctx);
  ctx.clip();
  const x0 = FALL_L1 - 20;
  const off = ((t / LOOP) * 4 * TILE_H) % TILE_H;
  // (as a pattern, so the tile's repeats meet without a seam)
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    pat.setTransform(new DOMMatrix([1, 0, 0, 1, x0, LIP + 4 + off]));
    ctx.fillStyle = pat;
    ctx.fillRect(x0, LIP, TILE_W, BASE - LIP + 12);
  }
  const sg = ctx.createLinearGradient(x0, 0, x0 + TILE_W, 0);
  sg.addColorStop(0, rgba('#0e1c22', 0.5));
  sg.addColorStop(0.14, rgba('#0e1c22', 0));
  sg.addColorStop(0.8, rgba('#0e1c22', 0));
  sg.addColorStop(1, rgba('#0e1c22', 0.55));
  ctx.fillStyle = sg;
  ctx.fillRect(x0, LIP, TILE_W, BASE - LIP + 10);
  const vg = ctx.createLinearGradient(0, LIP, 0, BASE + 10);
  vg.addColorStop(0, rgba('#ffffff', 0.3));
  vg.addColorStop(0.12, rgba('#ffffff', 0));
  vg.addColorStop(0.65, rgba('#f0f6f4', 0));
  vg.addColorStop(1, rgba('#f0f6f4', 0.75));
  ctx.fillStyle = vg;
  ctx.fillRect(x0, LIP, TILE_W, BASE - LIP + 10);
  ctx.restore();
  // spray off its edges: soft white streaming down and out
  const B = billows('#f4f8f6');
  const u = t / LOOP;
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const ph = (u * 4 + i * 0.083) % 1;
    const y = LIP + 30 + ph * (BASE - LIP - 30);
    const x = (side < 0 ? fallL(y) : fallR(y)) + side * (2 + ph * 14);
    const s = 14 + ph * 26;
    ctx.globalAlpha = 0.35 * Math.sin(ph * Math.PI);
    ctx.drawImage(B[i % B.length], x - s / 2, y - s / 2, s, s * 1.3);
  }
  ctx.globalAlpha = 1;
}

/** The boil at the falls' foot: white water heaving up in billows and falling back (each billow's life a whole
 *  fraction of the loop: seamless). */
function boil(ctx: Ctx, t: number): void {
  const B = billows('#f4f8f6');
  const u = t / LOOP;
  for (let i = 0; i < 30; i++) {
    const ph = (u * (2 + (i % 3)) + i * 0.137) % 1;
    const x = lerp(FALL_L1 - 24, FALL_R1 + 24, (i * 0.618) % 1) + Math.sin(ph * 3 + i) * 6;
    const y = BASE + 8 - ph * (26 + (i % 4) * 12);
    const s = 36 + (i % 5) * 9 + ph * 28;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.65;
    ctx.drawImage(B[i % B.length], x - s / 2, y - s / 2, s, s * 0.8);
  }
  ctx.globalAlpha = 1;
}

/** Mist off the boil: big soft drifts rising across the falls' foot and the walls (each its own whole number of drifts
 *  a loop). */
function mist(ctx: Ctx, t: number): void {
  const B = billows('#e8f0f0');
  const u = t / LOOP;
  for (let i = 0; i < 9; i++) {
    const ph = (u * (1 + (i % 2)) + i * 0.29) % 1;
    const x = lerp(110, 470, (i * 0.37) % 1) + ph * 40 * (i % 2 ? 1 : -1);
    const y = BASE - 6 - ph * 130;
    const s = 90 + (i % 3) * 30 + ph * 60;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.2;
    ctx.drawImage(B[(i + 2) % B.length], x - s / 2, y - s / 2, s, s * 0.7);
  }
  ctx.globalAlpha = 1;
}

/** The rainbow in the spray: a faint arc over the falls' foot, breathing as the mist thickens and thins. Painted once,
 *  at half a texel a unit (it's soft). */
const bowC = C.slot<HTMLCanvasElement>();
const BOW = { x: 290, y: 600, r: 196, box: { x: 80, y: 380, w: 420, h: 130 } };
function bowImg(): HTMLCanvasElement {
  if (bowC.v) return bowC.v;
  const b = BOW.box;
  const [c, x] = makeCanvas(b.w / 2, b.h / 2);
  x.scale(0.5, 0.5);
  x.translate(-b.x, -b.y);
  const cols = ['#ff5a4a', '#ffa040', '#fff060', '#60e070', '#50a0ff', '#8a60ff'];
  cols.forEach((col, i) => {
    x.strokeStyle = rgba(col, 0.55);
    x.lineWidth = 5;
    x.beginPath();
    x.arc(BOW.x, BOW.y, BOW.r - i * 4.5, Math.PI * 1.1, Math.PI * 1.9);
    x.stroke();
  });
  // kept to the spray: strongest over the falls' foot, gone towards its ends
  x.globalCompositeOperation = 'destination-in';
  const g = x.createRadialGradient(290, 450, 30, 290, 450, 190);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(b.x, b.y, b.w, b.h);
  return (bowC.v = c);
}
function rainbow(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalAlpha = 0.4 + 0.12 * Math.sin((t / LOOP) * TAU * 2);
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(bowImg(), BOW.box.x, BOW.box.y, BOW.box.w, BOW.box.h);
  ctx.restore();
}

/** Foam drifting out over the pool from the boil towards us, in broken arcs that spread and fade (seamless). */
function poolFoam(ctx: Ctx, t: number): void {
  const u = t / LOOP;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const k = (u * 2 + i / 6) % 1;
    const y = BASE + 12 + k * 120;
    const rx = 110 + k * 190;
    ctx.strokeStyle = rgba('#e8f2f0', 0.24 * Math.sin(k * Math.PI) * (1 - k * 0.4));
    ctx.lineWidth = 1 + k * 1.4;
    ctx.beginPath();
    for (let s = -1; s <= 1.001; s += 0.08) {
      const x = 290 + s * rx + Math.sin(s * 7 + i) * 6;
      const yy = y - (1 - s * s) * 10 + Math.sin(s * 9 + i * 2) * 2;
      if (Math.sin(s * 13 + i * 3.1) > 0.1) ctx.lineTo(x, yy);
      else ctx.moveTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the salmon ———

const FISH_L = 76;
/** The fish's canvas (card units): its length plus its tail's spread, and its depth. */
const FISH_CW = FISH_L + 24;
const FISH_CH = 44;
/** A leaping sockeye in its spawning colours, its head to the right: a crimson body, an olive-green head with a pale
 *  hooked jaw, a forked tail and fins, lit from the top left (a wet sheen along its back, its belly in shade); `flex`
 *  bends its tail (−1, 0, 1). Red on the white water, so it reads at any size. Painted once each. */
const fishC = C.map<number, HTMLCanvasElement>();
function fishImg(flex: number): HTMLCanvasElement {
  const got = fishC.get(flex);
  if (got) return got;
  const [straight, sx] = makeCanvas(FISH_CW, FISH_CH);
  sx.translate(FISH_CW / 2 + 4, FISH_CH / 2);
  sx.scale(FISH_L / 50, FISH_L / 50);
  paintFish(sx);
  let c = straight;
  if (flex) {
    // the tail half bent about the body's middle
    const pivot = FISH_CW / 2 - 2;
    const [b, bx] = makeCanvas(FISH_CW, FISH_CH);
    bx.save();
    bx.beginPath();
    bx.rect(pivot, 0, FISH_CW, FISH_CH);
    bx.clip();
    bx.drawImage(straight, 0, 0);
    bx.restore();
    bx.save();
    bx.beginPath();
    bx.rect(0, 0, pivot + 1, FISH_CH);
    bx.clip();
    bx.translate(pivot, FISH_CH / 2);
    bx.rotate(flex * 0.3);
    bx.translate(-pivot, -FISH_CH / 2);
    bx.drawImage(straight, 0, 0);
    bx.restore();
    c = b;
    straight.width = 0;
  }
  fishC.set(flex, c);
  return c;
}
/** The fish at 50 units long, centred, head to the right. */
function paintFish(x: Ctx): void {
  const L = 25;
  const body = () => {
    x.beginPath();
    x.moveTo(L, 1);
    x.bezierCurveTo(L - 2, -5, L - 12, -8.5, -2, -8.4);
    x.bezierCurveTo(-12, -8, -L + 12, -3.5, -L + 9, -2.2);
    x.lineTo(-L + 9, 2.2);
    x.bezierCurveTo(-L + 12, 3.6, -10, 7.2, 2, 7.2);
    x.bezierCurveTo(L - 12, 7, L - 3, 5, L, 1);
    x.closePath();
  };
  // the tail: a fork, dark red going green at its tips
  const tg = x.createLinearGradient(-L - 2, 0, -L + 10, 0);
  tg.addColorStop(0, '#2a3a22');
  tg.addColorStop(1, '#6a1810');
  x.fillStyle = tg;
  x.beginPath();
  x.moveTo(-L + 10, -1.8);
  x.lineTo(-L - 3, -9);
  x.quadraticCurveTo(-L + 1, 0, -L - 3, 9);
  x.lineTo(-L + 10, 1.8);
  x.closePath();
  x.fill();
  // fins (dorsal, adipose, anal, pelvic): dark, a little translucent
  x.fillStyle = rgba('#4a2018', 0.9);
  for (const [px, py, w, h] of [
    [2, -8, 9, -6],
    [-12, -5.8, 3.5, -2.8],
    [-10, 6, 6, 4.5],
    [-1, 7, 5.5, 4.5],
  ] as const) {
    x.beginPath();
    x.moveTo(px - w / 2, py);
    x.lineTo(px - w * 0.6, py + h);
    x.lineTo(px + w / 2, py);
    x.closePath();
    x.fill();
  }
  body();
  const g = x.createLinearGradient(0, -8.5, 0, 7.2);
  g.addColorStop(0, '#6a0e0a');
  g.addColorStop(0.35, '#c8281a');
  g.addColorStop(0.6, '#e04a2c');
  g.addColorStop(0.85, '#b83a2a');
  g.addColorStop(1, '#7a2a22');
  x.fillStyle = g;
  x.fill();
  x.save();
  body();
  x.clip();
  // the head: olive green, the hooked jaw pale
  const hg = x.createLinearGradient(L - 15, 0, L - 9, 0);
  hg.addColorStop(0, rgba('#4a6a34', 0));
  hg.addColorStop(1, '#4a6a34');
  x.fillStyle = hg;
  x.fillRect(L - 15, -10, 16, 20);
  const jg = x.createLinearGradient(0, 1, 0, 7);
  jg.addColorStop(0, rgba('#e8e0cc', 0));
  jg.addColorStop(1, rgba('#e8e0cc', 0.9));
  x.fillStyle = jg;
  x.fillRect(L - 11, 1, 12, 7);
  // the light along its back (wet), its belly in shade
  x.strokeStyle = rgba('#fff4e8', 0.8);
  x.lineWidth = 1.3;
  x.beginPath();
  x.moveTo(-L + 12, -3);
  x.quadraticCurveTo(-2, -7, L - 6, -3);
  x.stroke();
  x.strokeStyle = rgba('#ffd0b8', 0.35);
  x.lineWidth = 2.6;
  x.beginPath();
  x.moveTo(-L + 14, -1);
  x.quadraticCurveTo(0, -4, L - 14, -1.5);
  x.stroke();
  const sg = x.createLinearGradient(0, 2, 0, 7.5);
  sg.addColorStop(0, rgba('#2a0806', 0));
  sg.addColorStop(1, rgba('#2a0806', 0.4));
  x.fillStyle = sg;
  x.fillRect(-L, 2, 50, 6);
  // the belly catching the light off the white water below
  x.strokeStyle = rgba('#ffd8c8', 0.45);
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(-L + 14, 4.5);
  x.quadraticCurveTo(0, 7.4, L - 14, 5);
  x.stroke();
  // the gill cover
  x.strokeStyle = rgba('#1e2e16', 0.7);
  x.lineWidth = 0.8;
  x.beginPath();
  x.arc(L - 13, 0.5, 6, -1.1, 1.2);
  x.stroke();
  x.restore();
  // the eye
  x.fillStyle = '#f0e0a0';
  x.beginPath();
  x.arc(L - 6.5, -1.8, 1.7, 0, TAU);
  x.fill();
  x.fillStyle = '#0a0c08';
  x.beginPath();
  x.arc(L - 6.3, -1.8, 1.1, 0, TAU);
  x.fill();
  x.fillStyle = '#ffffff';
  x.fillRect(L - 7, -2.6, 0.7, 0.7);
  // the pectoral fin
  x.fillStyle = rgba('#5a2a1c', 0.9);
  x.beginPath();
  x.moveTo(L - 15, 3.5);
  x.lineTo(L - 22, 7);
  x.lineTo(L - 16, 5.6);
  x.closePath();
  x.fill();
  // its outline
  body();
  x.strokeStyle = rgba('#2a0806', 0.6);
  x.lineWidth = 0.55;
  x.stroke();
}

/** A fish at (x, y) heading `ang`, its tail beating at `beat` per second. */
function drawFish(ctx: Ctx, x: number, y: number, ang: number, t: number, beat = 7, s = 1): void {
  const f = Math.sin(t * TAU * beat);
  const img = fishImg(f > 0.35 ? 1 : f < -0.35 ? -1 : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  ctx.drawImage(img, -img.width / 2 - 4, -img.height / 2);
  ctx.restore();
}

interface Leap {
  t0: number;
  t1: number;
  from: [number, number];
  to: [number, number];
  h: number;
}
/** The leaps (seconds into the loop): five that fall back, and the one that reaches his toes. */
const MISSES: Leap[] = [
  { t0: 0.3, t1: 1.3, from: [214, BASE + 6], to: [178, BASE + 10], h: 168 },
  { t0: 1.9, t1: 2.95, from: [300, BASE + 6], to: [352, BASE + 12], h: 190 },
  { t0: 3.3, t1: 4.25, from: [238, BASE + 6], to: [196, BASE + 10], h: 140 },
  { t0: 4.2, t1: 5.2, from: [404, BASE + 6], to: [446, BASE + 10], h: 150 },
  { t0: 6.3, t1: 7.35, from: [372, BASE + 6], to: [420, BASE + 10], h: 176 },
];
/** Where the caught fish lies, under his toe tips (its middle a little above their lowest edge, so the toes close over
 *  its back): from the foot's middle, before he lifts it. */
const GRIP = { dx: -4, dy: -2, s: 1.15 };
// (it rises into his toes from below and is still rising as it gets there: never over them and back down)
const CATCH = { t0: 4.65, t1: 5.3, from: [270, BASE + 6] as [number, number], to: [FOOT.x + GRIP.dx, FOOT.y + GRIP.dy] as [number, number], h: 40 };
const HOLD_END = 6.75;
const DROP_END = 7.4;

function along(l: Leap, u: number): { x: number; y: number; ang: number } {
  const x = lerp(l.from[0], l.to[0], u);
  const y = lerp(l.from[1], l.to[1], u) - 4 * l.h * u * (1 - u);
  const dx = l.to[0] - l.from[0];
  const dy = l.to[1] - l.from[1] - 4 * l.h * (1 - 2 * u);
  return { x, y, ang: Math.atan2(dy, dx) };
}

/** A splash where a fish leaves or goes back into the pool: a crown of drops, a puff of white, a ring. */
function splash(ctx: Ctx, x: number, y: number, age0: number): void {
  // (its age round the loop: a splash late in the loop plays on past the wrap)
  const age = ((age0 % LOOP) + LOOP) % LOOP;
  if (age > 0.9) return;
  const B = billows('#f4f8f6');
  const a = 1 - age / 0.9;
  ctx.globalAlpha = a * 0.8;
  const s = 30 + age * 46;
  ctx.drawImage(B[1], x - s / 2, y - s * 0.75, s, s * 0.75);
  ctx.strokeStyle = rgba('#f0f6f4', 0.35 * a);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 4 + age * 70, 1 + age * 10, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba('#f0f6f4', 0.5 * a);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 8 + age * 40, 2 + age * 6, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.8 * a);
  for (let i = 0; i < 8; i++) {
    const vx = (i - 3.5) * 22;
    const vy = -70 - (i % 3) * 25;
    const px = x + vx * age;
    const py = y + vy * age + 260 * age * age;
    if (py > y + 2) continue;
    ctx.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
  }
}

/** The misses: up out of the boil, short of the lip, tumbling back down the face of the falls. */
function misses(ctx: Ctx, t: number): void {
  for (const [i, l] of MISSES.entries()) {
    splash(ctx, l.from[0], l.from[1], t - l.t0);
    splash(ctx, l.to[0], l.to[1], t - l.t1);
    if (t < l.t0 || t > l.t1) continue;
    const u = (t - l.t0) / (l.t1 - l.t0);
    const p = along(l, u);
    // (going over at the top: twisting as it gives up)
    const spin = sstep(0.45, 1, u) * (i % 2 ? -1.6 : 1.6);
    // a ghost of it a moment back (its speed) and a trail of water
    const q = along(l, Math.max(0, u - 0.04));
    ctx.globalAlpha = 0.25;
    drawFish(ctx, q.x, q.y, q.ang + spin, t, 8);
    ctx.globalAlpha = 1;
    drawFish(ctx, p.x, p.y, p.ang + spin, t, 8);
    // drops shaken off it
    ctx.fillStyle = rgba('#ffffff', 0.6);
    for (let k = 0; k < 4; k++) ctx.fillRect(p.x - Math.cos(p.ang) * (14 + k * 6) + Math.sin(k * 3) * 3, p.y - Math.sin(p.ang) * (14 + k * 6), 1.4, 1.4);
  }
}

// ——— his foot ———

/** The morning on him: the sun from the top left, the sky's cool blue in his shade, the white water's light under him,
 *  the sky's rim round his right side. */
const FOOT_LIGHT: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#fff2e0', shade: '#56689a' },
  wash: '#e4eaf0',
  bounce: { col: '#e8f4f4', a: 0.35, h: 0.25 },
  rims: [
    { from: [0.8, -0.5], col: '#d8e4f4', w: 3, soft: 1.4, a: 0.5 },
    { from: [-0.9, -0.6], col: '#fff0d0', w: 2.5, soft: 1.2, a: 0.55 },
  ],
  fade: [470, 330],
};
const feetC = C.map<string, LitFoot>();
type Stance = 'awe' | 'sneak';
function* footSteps(stance: Stance): Generator<void, LitFoot> {
  const got = feetC.get(stance);
  if (got) return got;
  const f = yield* litFootSteps(FOOT_ID, STANCES[stance].pose, FOOT_W, { leg: 470, light: FOOT_LIGHT });
  feetC.set(stance, f);
  return f;
}
function footNow(stance: Stance): LitFoot {
  const g = footSteps(stance);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}

/** How far he holds his catch up (units), and whether his toes grip. */
function holdAt(t: number): { lift: number; grip: boolean } {
  if (t < CATCH.t1 - 0.05 || t > HOLD_END + 0.1) return { lift: 0, grip: false };
  const up = sstep(CATCH.t1, CATCH.t1 + 0.5, t) * (1 - sstep(HOLD_END - 0.4, HOLD_END, t));
  return { lift: 30 * up, grip: true };
}

/** His foot in the lip, the river piling white against his ankle and pouring off either side of him, the catch. */
function foot(ctx: Ctx, t: number): void {
  const { lift, grip } = holdAt(t);
  // (a flinch as the fish hits his toes)
  const hit = Math.exp(-Math.max(0, t - CATCH.t1) * 9) * (t > CATCH.t1 ? 1 : 0);
  // his contact: the river's dark wet shadow on the lip round his sole, and the white piling up against him
  const u = t / LOOP;
  ctx.save();
  ctx.translate(FOOT.x, FOOT.y - 2);
  ctx.scale(1, 0.18);
  const cg = ctx.createRadialGradient(0, 0, 10, 0, 0, FOOT_W * 0.6);
  cg.addColorStop(0, rgba('#0a1a1a', 0.55 * (1 - lift / 40)));
  cg.addColorStop(1, rgba('#0a1a1a', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(-FOOT_W, -FOOT_W, FOOT_W * 2, FOOT_W * 2);
  ctx.restore();
  const B = billows('#f4f8f6');
  for (let i = 0; i < 8; i++) {
    const ph = (u * 6 + i / 8) % 1;
    const x = FOOT.x + (i - 3.5) * 17;
    const s = 26 + ph * 12;
    ctx.globalAlpha = 0.6 * Math.sin(ph * Math.PI);
    ctx.drawImage(B[i % B.length], x - s / 2, FOOT.y - 18 - ph * 8, s, s * 0.6);
  }
  ctx.globalAlpha = 1;
  const f = footNow(grip ? 'sneak' : 'awe');
  const sy = 1 - 0.05 * hit;
  const sway = Math.sin(u * TAU * 2) * 0.012;
  const stance = { tilt: -0.03 * hit + sway, sx: 1 + 0.04 * hit, sy, lift: lift * (220 / FOOT_W) };
  drawLitFoot(ctx, f, stance, FOOT.x, FOOT.y, FOOT_W);
  // the catch: rising into his toes, held under them, dropped. Drawn on his foot, then his toes drawn again over it
  // (the band from the creases at their roots to their tips, which rises with him): the toes close over the fish's
  // back and it shows between them and under their tips, never across them
  if (catchNow(ctx, t, lift)) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(FOOT.x - FOOT_W * 0.55, FOOT.y - lift - 36, FOOT_W * 1.1, 42);
    ctx.clip();
    drawLitFoot(ctx, f, stance, FOOT.x, FOOT.y, FOOT_W);
    ctx.restore();
  }
  if (grip) {
    // drips running off it
    const fy = FOOT.y + GRIP.dy - lift;
    ctx.fillStyle = rgba('#e8f4f8', 0.75);
    for (let k = 0; k < 6; k++) {
      const ph = (u * 16 + k / 6) % 1;
      ctx.fillRect(FOOT.x - 40 + k * 15, fy + 8 + ph * (FOOT.y - fy + 10), 1.4, 3);
    }
  }
  // drops thrown up where the river breaks on his toes
  ctx.fillStyle = rgba('#f4fafa', 0.8);
  for (let i = 0; i < 10; i++) {
    const ph = (u * 10 + i * 0.37) % 1;
    const x = FOOT.x - FOOT_W * 0.4 + ((i * 0.618) % 1) * FOOT_W * 0.8;
    const y = FOOT.y - 6 - Math.sin(ph * Math.PI) * 12;
    ctx.fillRect(x + ph * 4, y, 1.6, 1.6);
  }
  // water pouring off the lip in front of his toes and round him
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const ph = (u * 8 + i * 0.173) % 1;
    const x = FOOT.x + (i - 6.5) * 8;
    const y = FOOT.y - 2 + ph * 30;
    ctx.strokeStyle = rgba('#ffffff', 0.5 * (1 - ph));
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (i - 6.5) * 0.4, y + 10);
    ctx.stroke();
  }
  ctx.restore();
}

/** The caught fish, if it's near his toes (its leap, the hold, the drop back once he lets go): whether it drew. */
function catchNow(ctx: Ctx, t: number, lift: number): boolean {
  if (t >= CATCH.t0 && t < CATCH.t1) {
    const u = (t - CATCH.t0) / (CATCH.t1 - CATCH.t0);
    const p = along(CATCH, u);
    // (levelling out as it reaches his toes)
    const ang = lerp(p.ang, -0.06, sstep(0.7, 1, u));
    drawFish(ctx, p.x, p.y, ang, t, 9, lerp(1, GRIP.s, u));
    return true;
  }
  if (t >= CATCH.t1 && t <= HOLD_END) {
    // held under his toes as he lifts it, flapping (a wriggle that settles before he lets go)
    const calm = 1 - sstep(HOLD_END - 0.35, HOLD_END, t);
    const flap = t < HOLD_END - 0.3 ? 9 : 3;
    const wob = Math.sin((t - CATCH.t1) * TAU * 1.5) * 0.07 * calm * sstep(CATCH.t1, CATCH.t1 + 0.15, t);
    // (its nose tipped up a little as he lifts it, still under his toes)
    drawFish(ctx, FOOT.x + GRIP.dx, FOOT.y + GRIP.dy - lift, -0.06 - 0.2 * (lift / 30) + wob, t, flap, GRIP.s);
    return true;
  }
  if (t > HOLD_END && t < DROP_END) {
    const u = (t - HOLD_END) / (DROP_END - HOLD_END);
    const y = lerp(FOOT.y + GRIP.dy, BASE + 6, u * u);
    drawFish(ctx, FOOT.x + GRIP.dx + u * 10, y, -0.06 + u * 1.9, t, 6, lerp(GRIP.s, 1, u));
    return true;
  }
  return false;
}

/** The catch's leap from the pool (its splash and spray trail), its hit, and the splash where it drops back. */
function catchFish(ctx: Ctx, t: number): void {
  splash(ctx, CATCH.from[0], CATCH.from[1], t - CATCH.t0);
  if (t >= CATCH.t0 && t < CATCH.t1) {
    const u = (t - CATCH.t0) / (CATCH.t1 - CATCH.t0);
    // a trail of spray behind it
    ctx.fillStyle = rgba('#ffffff', 0.55);
    for (let k = 1; k < 8; k++) {
      const q = along(CATCH, Math.max(0, u - k * 0.03));
      ctx.fillRect(q.x + Math.sin(k * 2.3) * 3, q.y + Math.cos(k * 1.7) * 3, 1.5, 1.5);
    }
  }
  const hitK = t - CATCH.t1;
  if (hitK > 0 && hitK < 0.6) {
    const a = 1 - hitK / 0.6;
    const B = billows('#f4f8f6');
    ctx.globalAlpha = 0.9 * a;
    const s = 46 + hitK * 100;
    ctx.drawImage(B[2], FOOT.x - 4 - s / 2, FOOT.y - 20 - s * 0.5, s, s * 0.7);
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgba('#ffffff', 0.85 * a);
    glowFast(ctx, FOOT.x - 4, FOOT.y - 20, 40, '#ffffff', 0.5 * a);
    for (let i = 0; i < 20; i++) {
      const ang = -Math.PI * (0.05 + (i / 19) * 0.9);
      const sp = 90 + (i % 4) * 30;
      const x = FOOT.x - 4 + Math.cos(ang) * sp * hitK;
      const y = FOOT.y - 16 + Math.sin(ang) * sp * hitK + 240 * hitK * hitK;
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  splash(ctx, FOOT.x + 6, BASE + 6, t - DROP_END);
}

// ——— everything that moves ———

function scene(ctx: Ctx, t: number): void {
  falls(ctx, t);
  poolFoam(ctx, t);
  boil(ctx, t);
  rainbow(ctx, t);
  misses(ctx, t);
  foot(ctx, t);
  catchFish(ctx, t);
  mist(ctx, t);
}

/** The still: the fish sailing up into his toes, a miss tumbling back. */
const STILL_T = 5.08;

export const FREE_LUNCH_CARD: CardSceneSpec = {
  id: 'freelunch',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 332, y: 214, r: 108 },
  budget: 4.5 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 0.85, box: { x: 0, y: 0, w: W, h: HZ + 40 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'gorge', depth: 0.85, box: { x: 0, y: 0, w: W, h: 500 }, draw: (ctx, r) => gorge(ctx, r) },
    { id: 'pool', depth: 0.6, box: { x: 0, y: BASE - 10, w: W, h: H - BASE + 10 }, draw: (ctx, r) => pool(ctx, r) },
    { id: 'lip', depth: 0.6, box: { x: FALL_L0 - 8, y: LIP - 14, w: FALL_R0 - FALL_L0 + 16, h: 30 }, draw: (ctx, r) => tongue(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 30, w: W, h: 540 }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#9ab8c8', 0.04, { warm: '#ffe0b0', cool: '#5a80b0', a: 0.18 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#06100e', 0.55),
};

registerCardScene(FREE_LUNCH_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps('awe');
      yield* footSteps('sneak');
      fallsTile();
      yield;
      bowImg();
      for (const f of [-1, 0, 1]) fishImg(f);
      billows('#f4f8f6');
      billows('#e8f0f0');
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
