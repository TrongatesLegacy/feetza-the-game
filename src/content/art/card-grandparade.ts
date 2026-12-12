// Grand Parade's card (Legendary: full art, layered, tilting): the giant balloon parade (batch 5's concept gate, GP2).
// From an upper window over a grand avenue on a crisp autumn morning: the parade's giant balloons of the wave events
// drift past at our height, satin vinyl in panels against the sky: the Golden Seagull nearest (wings spread, the golden
// crust in its beak), the Tip Balloon, the Pizza Box Chest with its lid ajar on gold, the Delivery Drone with its
// parcel. Each is held down on ropes; the seagull's team of five roster feet stands on the avenue under it, the ropes
// tied round their ankles. A gust comes down the avenue (leaves and ticker tape streaming), the balloons lean one after
// another, the seagull heaves up and lifts its whole team off their toes, legs kicking, blown along under it; it
// passes, the seagull sinks back and they land one by one in puffs of confetti. Below: the avenue (the park's autumn
// trees on one side, the town houses on the other, the parade running on down it into the haze, the seagull's shadow
// on the road) and, right under the window, the street trees' crowns.
//
// Far to near: the sky, the far city and the avenue (0.75), the street trees' crowns (0.35), our cornice (0.15); live:
// the balloons, their ropes and shadows, the team, the gust, the ticker tape.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { type RGB, skyEnv, tubeH, vinyl } from '../../art/scene/vinyl';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('grandparade');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#2a1810';

/** The camera: the horizon, the vanishing point's x, the focal length and our eye's height over the avenue (metres). */
const HZ = 150;
const VX = 290;
const F = 480;
const EYE = 6.25;
const proj = (X: number, Y: number, Z: number): [number, number] => [VX + (X * F) / Z, HZ + ((EYE - Y) * F) / Z];
/** The roadway's half width, the kerbs, the park's edge (left) and the houses' fronts (right). */
const ROAD = 9;
const PARK = -10.5;
const HOUSE = 13;
/** The sun: high on the left, a little behind us (shadows fall down and right). */
const SUN = { x: -60, y: -40 };

// ——— the sky and the far city ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 20);
  g.addColorStop(0, '#3e7ac4');
  g.addColorStop(0.5, '#7aa8d8');
  g.addColorStop(0.85, '#d8d4c8');
  g.addColorStop(1, '#f0d8b0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 20);
  // the sun's warmth from the upper left
  const sg = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, 420);
  sg.addColorStop(0, rgba('#fff4d8', 0.85));
  sg.addColorStop(0.3, rgba('#ffe0a8', 0.3));
  sg.addColorStop(1, rgba('#ffe0a8', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, HZ + 20);
  // fair-weather cumulus, lit from the left, flattening into the haze towards the horizon
  for (const [x, y, cw, ch, a] of [
    [410, 40, 190, 44, 0.95],
    [120, 22, 150, 30, 0.85],
    [520, 76, 120, 22, 0.75],
    [250, 70, 130, 18, 0.7],
    [40, 72, 100, 16, 0.6],
  ] as [number, number, number, number, number][]) {
    cloud(ctx, r, x, y, cw, ch, { kind: 'cumulus', lit: '#fff8ec', body: '#e4e4ec', shadow: '#9aa4c4', sunX: SUN.x, sunY: SUN.y, rim: 0.5, a });
  }
}

/** The far skyline down the avenue: towers in the morning haze, their sunward faces warm, a few crowns catching the
 *  light; the avenue's far reach with the parade running on down it (a float, the bands' banners), all in the air. */
function farCity(ctx: Ctx, r: R): void {
  const AIR = '#c8c4c8';
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * W + (r() - 0.5) * 20;
    if (Math.abs(x - VX) < 24) continue;
    const bw = 14 + r() * 26;
    const bh = 18 + r() * 54 + (Math.abs(x - VX) < 160 ? r() * 30 : 0);
    const far = 0.5 + r() * 0.4;
    const base = mix('#6a7290', AIR, far);
    ctx.fillStyle = base;
    ctx.fillRect(x, HZ - bh, bw, bh + 2);
    // the sunward (left) face a little warmer, windows as faint rows
    ctx.fillStyle = rgba(mix('#ffd8a8', AIR, far * 0.6), 0.35);
    ctx.fillRect(x, HZ - bh, bw * 0.4, bh + 2);
    ctx.fillStyle = rgba('#40486a', 0.12);
    for (let y = HZ - bh + 4; y < HZ; y += 4) ctx.fillRect(x + 2, y, bw - 4, 1);
    if (r() < 0.3) {
      ctx.fillStyle = mix(base, '#40486a', 0.2);
      ctx.fillRect(x + bw * 0.3, HZ - bh - 8, bw * 0.4, 8);
      ctx.fillRect(x + bw * 0.48, HZ - bh - 16, 1, 8);
    }
  }
  // the haze lying low over it
  const hg = ctx.createLinearGradient(0, HZ - 50, 0, HZ + 6);
  hg.addColorStop(0, rgba('#f0e0c8', 0));
  hg.addColorStop(1, rgba('#f0e0c8', 0.7));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HZ - 50, W, 56);
}

// ——— the avenue ———

/** The road: warm asphalt in the morning sun, worn lanes, patches and a manhole, the parade's dashed lines running to
 *  the vanishing point, ticker tape and leaves strewn over it (thickest along the kerbs), crowd barriers. */
function road(ctx: Ctx, r: R): void {
  const y0 = HZ;
  // the ground plane from the horizon down: hazed far off
  surface(ctx, r, { x: 0, y: y0, w: W, h: H - y0 }, '#6e6460', { warm: '#8a7a6a', cool: '#4e4a58', cells: 5, strokes: 0.3 });
  const hg = ctx.createLinearGradient(0, y0, 0, y0 + 90);
  hg.addColorStop(0, rgba('#e8d8c0', 0.85));
  hg.addColorStop(1, rgba('#e8d8c0', 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, y0, W, 90);
  const quad = (pts: [number, number][], col: string, a = 1) => {
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  const ZN = 6;
  const ZF = 400;
  // the sidewalks beyond the kerbs: pale paving, the kerb's lit edge
  for (const s of [-1, 1]) {
    const k0 = s * ROAD;
    const k1 = s * (ROAD + 2.6);
    quad([proj(k0, 0, ZN), proj(k1, 0, ZN), proj(k1, 0, ZF), proj(k0, 0, ZF)], '#a89c8c');
    // paving joints
    ctx.strokeStyle = rgba('#5a5048', 0.25);
    ctx.lineWidth = 0.7;
    for (let z = ZN; z < 120; z *= 1.12) {
      const [ax, ay] = proj(k0, 0, z);
      const [bx, by] = proj(k1, 0, z);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    // the kerb: a lit top, a shaded face
    for (let z = ZN; z < ZF; z *= 1.05) {
      const [ax, ay] = proj(k0, 0.15, z);
      const [bx, by] = proj(k0, 0.15, z * 1.05);
      ctx.strokeStyle = s < 0 ? '#d8ccb8' : '#c8bca8';
      ctx.lineWidth = Math.max(0.6, 140 / z);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
  // the roadway: worn lanes (darker where the tyres run), patches of newer asphalt
  for (const X of [-6, -2.2, 2.2, 6]) {
    quad([proj(X - 0.7, 0, ZN), proj(X + 0.7, 0, ZN), proj(X + 0.7, 0, ZF), proj(X - 0.7, 0, ZF)], '#3a3238', 0.12);
  }
  for (let i = 0; i < 9; i++) {
    const X = (r() - 0.5) * 14;
    const Z = 8 + r() * 30;
    const pw = 1 + r() * 2.5;
    const pd = 1 + r() * 3;
    quad([proj(X, 0, Z), proj(X + pw, 0, Z), proj(X + pw, 0, Z + pd), proj(X, 0, Z + pd)], r() < 0.5 ? '#4a4248' : '#7a7068', 0.35);
  }
  // the lane lines: dashed white, a double yellow down the middle
  for (const X of [-4.5, 4.5]) {
    for (let z = ZN; z < ZF; z += 6) {
      if (z > 160 && (z / 6) % 2 > 1) continue;
      quad([proj(X - 0.09, 0, z), proj(X + 0.09, 0, z), proj(X + 0.09, 0, z + 3), proj(X - 0.09, 0, z + 3)], '#eae4d8', 0.75);
    }
  }
  for (const X of [-0.18, 0.18]) quad([proj(X - 0.07, 0, ZN), proj(X + 0.07, 0, ZN), proj(X + 0.07, 0, ZF), proj(X - 0.07, 0, ZF)], '#d8b040', 0.5);
  // a zebra crossing across the avenue just past us, its paint worn where the wheels run
  for (let X = -ROAD + 0.4; X < ROAD - 0.6; X += 1.2) {
    const worn = Math.abs(Math.abs(X) - 4.5) < 1 ? 0.32 : 0.55;
    quad([proj(X, 0, 15.2), proj(X + 0.6, 0, 15.2), proj(X + 0.6, 0, 17.6), proj(X, 0, 17.6)], '#ece6da', worn);
  }
  // a manhole cover, its rim lit
  {
    const [mx, my] = proj(-3.2, 0, 11);
    const s = F / 11;
    ctx.fillStyle = '#2e2a2e';
    ctx.beginPath();
    ctx.ellipse(mx, my, 0.6 * s, 0.6 * s * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#b8a890', 0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(mx, my, 0.6 * s, 0.6 * s * 0.42, 0, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
    ctx.strokeStyle = rgba('#141014', 0.5);
    ctx.lineWidth = 1;
    for (let j = -2; j <= 2; j++) {
      ctx.beginPath();
      ctx.moveTo(mx - 0.45 * s, my + j * 0.06 * s);
      ctx.lineTo(mx + 0.45 * s, my + j * 0.06 * s);
      ctx.stroke();
    }
  }
  // the park's trees' long morning shadows laid across the road from the left (the sun low beyond the park), soft
  softly(ctx, { x: 0, y: HZ, w: W, h: H - HZ }, (c) => {
    const rr = rng(31);
    c.fillStyle = '#1a2250';
    for (let Z = 7; Z < 90; Z *= 1.16 + rr() * 0.1) {
      const X0 = PARK - 1.6 - rr() * 1.5;
      for (let j = 0; j < 5; j++) {
        const X = X0 + 2.6 + j * 2.1 + (rr() - 0.5);
        const Zc = Z - j * 0.9;
        const [x, y] = proj(X, 0, Zc);
        const s2 = F / Zc;
        c.globalAlpha = 0.3 - j * 0.03;
        c.beginPath();
        c.ellipse(x + s2 * 1.6, y, s2 * (3 + rr() * 1.4), s2 * 0.32, -0.04, 0, TAU);
        c.fill();
      }
    }
  }, 0.25, 'multiply');
  // the morning sun warm on the road between the shadows, stronger towards the park side it comes from
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  const wg = ctx.createLinearGradient(0, 0, W, 0);
  wg.addColorStop(0, rgba('#ffb060', 0.35));
  wg.addColorStop(1, rgba('#ffb060', 0.12));
  ctx.fillStyle = wg;
  ctx.fillRect(0, HZ, W, H - HZ);
  ctx.restore();
  // ticker tape, streamers and fallen leaves strewn over it: thick along the kerbs and in drifts, thinning to the middle
  const TAPE = ['#fff8ec', '#ffe9b8', '#ff6a5a', '#ffd23f', '#5ab8ff', '#9ae07a', '#ff9ad8'];
  const LEAF = ['#e8902a', '#d8602a', '#c8a030', '#b84a20', '#f0b84a'];
  for (let i = 0; i < 1500; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const edge = r() < 0.55;
    const X = edge ? side * (ROAD - r() * r() * 3) : (r() - 0.5) * 2 * ROAD;
    const Z = 6.5 / (0.02 + r() * 0.98);
    // (sparser near us, under the card's text)
    if (Z > 120 || (Z < 16 && r() < 0.6)) continue;
    const [x, y] = proj(X, 0, Z);
    if (y < HZ || y > H + 4 || x < -10 || x > W + 10) continue;
    const s = F / Z;
    const leaf = r() < 0.3;
    const col = leaf ? LEAF[Math.floor(r() * LEAF.length)] : TAPE[Math.floor(r() * TAPE.length)];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * TAU);
    ctx.globalAlpha = 0.6 + r() * 0.4;
    ctx.fillStyle = col;
    if (leaf) {
      const l = s * (0.07 + r() * 0.05);
      ctx.beginPath();
      ctx.ellipse(0, 0, l, l * 0.38 * (0.5 + r() * 0.5), 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#5a2a10', 0.4);
      ctx.fillRect(-l, -0.3, l * 2, 0.6);
    } else {
      const l = s * (0.03 + r() * 0.05);
      ctx.fillRect(-l, -l * 0.25 * 0.5, l * 2, Math.max(0.5, l * 0.25));
    }
    ctx.restore();
  }
  // streamers lying in loops
  for (let i = 0; i < 26; i++) {
    const X = (r() - 0.5) * 2 * ROAD;
    const Z = 14 + r() * 30;
    const [x, y] = proj(X, 0, Z);
    const s = F / Z;
    ctx.strokeStyle = rgba(TAPE[2 + (i % 5)], 0.75);
    ctx.lineWidth = Math.max(0.6, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 1; j < 6; j++) ctx.quadraticCurveTo(x + (r() - 0.5) * s * 0.5, y + (r() - 0.5) * s * 0.12, x + j * s * 0.12 * (r() < 0.5 ? -1 : 1), y + (r() - 0.5) * s * 0.2);
    ctx.stroke();
  }
  // the barriers along the kerbs: blue police barriers, their rails lit
  for (const s of [-1, 1]) {
    for (let z = 9; z < 200; z += 2.6) {
      const X = s * (ROAD + 0.6);
      const [ax, ay] = proj(X, 0, z);
      const [bx, by] = proj(X, 0, z + 2.2);
      const [, at] = proj(X, 1.1, z);
      const [, bt] = proj(X, 1.1, z + 2.2);
      const hA = ay - at;
      ctx.strokeStyle = mix('#3a5a9a', '#c8c4c8', sat(z / 160));
      ctx.lineWidth = Math.max(0.6, hA * 0.12);
      ctx.beginPath();
      ctx.moveTo(ax, at);
      ctx.lineTo(bx, bt);
      ctx.moveTo(ax, at + hA * 0.4);
      ctx.lineTo(bx, bt + (by - bt) * 0.4);
      ctx.moveTo(ax, at);
      ctx.lineTo(ax, ay);
      ctx.stroke();
    }
  }
  // the near road falling into the shade of our side of the avenue (calm under the card's text)
  const ng = ctx.createLinearGradient(0, 330, 0, H);
  ng.addColorStop(0, rgba('#1a1e40', 0));
  ng.addColorStop(1, rgba('#1a1e40', 0.38));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 330, W, H - 330);
  // the far avenue: the parade running on into the haze (a float, the bands' banners), all small and in the air
  for (let i = 0; i < 14; i++) {
    const Z = 70 + i * 22;
    const X = (hash(i * 3.1) - 0.5) * 8;
    const [x, y] = proj(X, 0, Z);
    const s = F / Z;
    const col = ['#ff6a5a', '#ffd23f', '#5ab8ff', '#fff4e0', '#9ae07a'][i % 5];
    ctx.fillStyle = mix(col, '#d8ccc0', sat((Z - 70) / 300) * 0.7);
    if (i % 3 === 0) {
      // a float: a box on wheels with a big shape on it
      ctx.fillRect(x - s * 1.5, y - s * 1.2, s * 3, s * 1.2);
      ctx.beginPath();
      ctx.arc(x, y - s * 1.8, s * 0.9, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillRect(x - s * 1.2, y - s * 0.8, s * 2.4, s * 0.25);
      ctx.fillRect(x - s * 1.2, y - s * 0.8, s * 0.12, s * 0.8);
      ctx.fillRect(x + s * 1.08, y - s * 0.8, s * 0.12, s * 0.8);
    }
  }
}

/** The park on the left: autumn trees beyond the low wall, their crowns seen a little from above, lit from the left
 *  (amber, orange, rust and the last greens), shade between them, a path's glimpse. */
function park(ctx: Ctx, r: R): void {
  const COL = ['#e8902a', '#d8602a', '#e8b83a', '#b8502a', '#c8a040', '#8a9a3a', '#f0a040'];
  // the far park first: a band of canopy along the horizon
  const crowns: [number, number, number][] = [];
  for (let Z = 260; Z > 9; Z /= 1.12) {
    for (let k = 0; k < 3; k++) {
      const X = PARK - 1.6 - k * 4.2 - r() * 2;
      crowns.push([X, Z * (1 + (r() - 0.5) * 0.08), 2.4 + r() * 1.6]);
    }
  }
  crowns.sort((a, b) => b[1] - a[1]);
  // the park's low stone wall along the sidewalk
  for (let z = 9; z < 260; z *= 1.04) {
    const [ax, ay] = proj(PARK, 0, z);
    const [, at] = proj(PARK, 0.8, z);
    ctx.fillStyle = mix('#a8987c', '#d0c8bc', sat(z / 200));
    ctx.fillRect(ax - Math.max(0.6, 12 / z), at, Math.max(1, 30 / z), ay - at);
  }
  for (const [X, Z, rad] of crowns) treeCrown(ctx, r, X, Z, rad, COL);
}

/** One tree's crown, seen from a little above, at X, Z with radius rad (metres): a mass of clumps lit from the left,
 *  shade on its right and under it, a trunk below. */
function treeCrown(ctx: Ctx, r: R, X: number, Z: number, rad: number, cols: string[]): void {
  const s = F / Z;
  const [x, y] = proj(X, 5.2, Z);
  const [, gy] = proj(X, 0, Z);
  const air = sat((Z - 30) / 220) * 0.75;
  const AIR = '#d8d0c8';
  // its trunk
  ctx.fillStyle = mix('#3a2a20', AIR, air);
  ctx.fillRect(x - s * 0.18, y, s * 0.36, gy - y);
  const base = cols[Math.floor(r() * cols.length)];
  const R = rad * s;
  // the crown's shaded mass, then clumps lit from the upper left
  ctx.fillStyle = mix(mix(base, '#3a2030', 0.45), AIR, air);
  ctx.beginPath();
  ctx.ellipse(x, y - R * 0.2, R, R * 0.82, 0, 0, TAU);
  ctx.fill();
  const n = Math.max(4, Math.min(22, Math.round(R / 2.5)));
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * R * 0.72;
    const cx = x + Math.cos(a) * d;
    const cy = y - R * 0.2 + Math.sin(a) * d * 0.8;
    const cr = R * (0.22 + r() * 0.2);
    // lit towards the upper left
    const lit = sat(0.55 - (Math.cos(a) * d) / R * 0.5 - (Math.sin(a) * d) / R * 0.4);
    const col = mix(mix(cols[Math.floor(r() * cols.length)], base, 0.4), '#fff0c0', lit * 0.35);
    ctx.fillStyle = mix(mix(col, '#4a2030', (1 - lit) * 0.4), AIR, air);
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, TAU);
    ctx.fill();
    if (R > 10) {
      ctx.fillStyle = rgba(mix('#fff0b0', AIR, air), 0.35 * lit);
      ctx.beginPath();
      ctx.arc(cx - cr * 0.3, cy - cr * 0.3, cr * 0.5, 0, TAU);
      ctx.fill();
    }
  }
  // leaf speckle on near crowns
  if (R > 14) {
    for (let i = 0; i < R * 2; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * R * 0.95;
      ctx.fillStyle = rgba(r() < 0.5 ? '#ffd890' : '#5a2a1a', 0.35);
      ctx.fillRect(x + Math.cos(a) * d, y - R * 0.2 + Math.sin(a) * d * 0.8, 1.6, 1.2);
    }
  }
}

/** The town houses on the right: brick and limestone fronts facing the avenue, lit warm by the low sun from the left,
 *  rows of windows with their reveals in shade, cornices, flags and the parade's banners on the lamp posts, the
 *  avenue's plane trees in front of them. */
function houses(ctx: Ctx, r: R): void {
  const X = HOUSE;
  let z = 8;
  const fronts: { z0: number; z1: number; h: number; col: string; seed: number }[] = [];
  while (z < 300) {
    const len = 6 + r() * 7;
    fronts.push({ z0: z, z1: z + len, h: 8 + r() * 5, col: ['#b8684a', '#c8a888', '#a85a48', '#d8c0a0', '#8a5a4a'][Math.floor(r() * 5)], seed: Math.floor(r() * 1e6) });
    z += len;
  }
  for (const f of fronts.reverse()) {
    const rr = rng(f.seed);
    const air = sat((f.z0 - 20) / 200) * 0.8;
    const AIR = '#d8d0c8';
    const p = (u: number, v: number) => proj(X, v * f.h, lerp(f.z0, f.z1, u));
    const face: [number, number][] = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)];
    // (the front faces the avenue and the sun on the left: warm, lit)
    ctx.fillStyle = mix(mix(f.col, '#ffd8a8', 0.18), AIR, air);
    ctx.beginPath();
    face.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    // the gap to the next house: a dark slot
    const [gx0, gy0] = p(0, 0);
    const [, gy1] = p(0, 1);
    ctx.fillStyle = mix('#2a1a20', AIR, air);
    ctx.fillRect(gx0 - 0.5, gy1, Math.max(0.8, 60 / f.z0), gy0 - gy1);
    // windows in rows (dark glass taking the sky, white frames, a few with a flag or a face of bunting)
    const floors = Math.floor(f.h / 3.2);
    const bays = Math.max(2, Math.floor((f.z1 - f.z0) / 2.4));
    for (let fl = 0; fl < floors; fl++) {
      for (let b = 0; b < bays; b++) {
        const u0 = (b + 0.28) / bays;
        const u1 = (b + 0.72) / bays;
        const v0 = (fl + 0.3) / (f.h / 3.2);
        const v1 = (fl + 0.82) / (f.h / 3.2);
        const pts: [number, number][] = [p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)];
        if (pts.some(([, y]) => y > H + 10)) continue;
        ctx.fillStyle = mix(rr() < 0.15 ? '#6a88b8' : '#2a2a3e', AIR, air);
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
        // the reveal's shade on the window's far side and its sill's lit edge
        ctx.strokeStyle = rgba(mix('#fff4e0', AIR, air), 0.7);
        ctx.lineWidth = Math.max(0.5, 40 / f.z0);
        ctx.beginPath();
        ctx.moveTo(...pts[0]);
        ctx.lineTo(...pts[1]);
        ctx.stroke();
      }
      // a cornice line between floors
      if (fl === floors - 1) {
        const [ax, ay] = p(0, 1);
        const [bx, by] = p(1, 1);
        ctx.strokeStyle = mix('#f0e0c8', AIR, air);
        ctx.lineWidth = Math.max(0.8, 70 / f.z0);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }
    // a flag on a pole off the front
    if (rr() < 0.45 && f.z0 < 140) {
      const [fx, fy] = p(0.5, 0.7);
      const s = F / f.z0;
      ctx.strokeStyle = mix('#3a3030', AIR, air);
      ctx.lineWidth = Math.max(0.5, s * 0.06);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx - s * 1.4, fy - s * 0.6);
      ctx.stroke();
      ctx.fillStyle = mix(['#d83a2a', '#ffd23f', '#3a7ad8'][Math.floor(rr() * 3)], AIR, air);
      ctx.fillRect(fx - s * 1.4, fy - s * 0.6, s * 0.9, s * 0.55);
    }
  }
  // the avenue's plane trees in front of the houses, along the sidewalk
  const COL = ['#e8b83a', '#d8902a', '#c8a040', '#b8782a', '#a8a040'];
  for (let Z = 240; Z > 14; Z /= 1.22) treeCrown(ctx, r, HOUSE - 1.6, Z, 2.2 + r() * 0.6, COL);
  // the parade's banners on the lamp posts along the kerb
  for (let Z = 120; Z > 12; Z /= 1.3) {
    const [x, y] = proj(ROAD + 0.9, 0, Z);
    const [, ty] = proj(ROAD + 0.9, 5, Z);
    const s = F / Z;
    ctx.strokeStyle = '#2a2a32';
    ctx.lineWidth = Math.max(0.6, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, ty);
    ctx.stroke();
    ctx.fillStyle = '#ffe8a8';
    ctx.beginPath();
    ctx.arc(x, ty, Math.max(0.8, s * 0.2), 0, TAU);
    ctx.fill();
    ctx.fillStyle = Z % 2 < 1 ? '#d83a2a' : '#ffd23f';
    ctx.fillRect(x - s * 0.55, ty + s * 0.5, s * 0.5, s * 1.4);
  }
}

/** Our own building's cornice over the window, seen from under it at the top of the picture (a thin frame edge, not a
 *  wall): its soffit in shade, a row of carved modillions (their undersides lit by the road's bounce, their sides in
 *  shade), the crown moulding's lit lip, limestone grain. */
function cornice(ctx: Ctx, r: R): void {
  // (its lower edge slants a little: we look up and out under it)
  const edge = (x: number) => 30 - x * 0.07;
  const path = new Path2D();
  path.moveTo(0, 0);
  path.lineTo(300, 0);
  path.lineTo(300, edge(300) - 6);
  for (let x = 300; x >= 0; x -= 10) path.lineTo(x, edge(x));
  path.closePath();
  // the soffit: limestone in shade, warmer where the road's light bounces up
  const g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, '#5a5048');
  g.addColorStop(0.7, '#8a7c6a');
  g.addColorStop(1, '#b8a890');
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  surface(ctx, r, { x: 0, y: 0, w: 300, h: 34 }, '#8a7c6a', { over: true, vary: 0.3, strokes: 0.3 });
  // the modillions: blocks with scrolled ends, their undersides lit, their right sides in shade
  for (let x = 8; x < 296; x += 26) {
    const y = edge(x);
    const mw = 9;
    const mh = 14 + (300 - x) * 0.012;
    // (a bracket seen from below: its underside a long lit tongue tapering back into the soffit)
    const mg = ctx.createLinearGradient(0, y - mh, 0, y);
    mg.addColorStop(0, '#7a6c5c');
    mg.addColorStop(1, '#d8ccb0');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(x + 2, y - mh);
    ctx.lineTo(x + mw - 2, y - mh);
    ctx.lineTo(x + mw, y - 1);
    ctx.quadraticCurveTo(x + mw / 2, y + 2, x, y - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#3a2e28', 0.5);
    ctx.fillRect(x + mw - 2.5, y - mh, 2.5, mh - 1);
    // its shadow on the soffit behind it
    ctx.fillStyle = rgba('#2a2018', 0.35);
    ctx.fillRect(x + mw, y - mh, 5, mh - 2);
  }
  ctx.restore();
  // the crown moulding's lower lip along the edge: a lit bead, the ink line
  ctx.strokeStyle = '#f0e4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= 300; x += 10) (x ? ctx.lineTo(x, edge(x) + 1) : ctx.moveTo(x, edge(x) + 1));
  ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = 0; x <= 300; x += 10) (x ? ctx.lineTo(x, edge(x) + 2.4) : ctx.moveTo(x, edge(x) + 2.4));
  ctx.lineTo(300, edge(300) - 6);
  ctx.stroke();
}

/** The top of the crowns of the street trees right under our window (where the near road would be). */
const canopyTop = (x: number) => 452 + Math.sin(x * 0.021 + 0.6) * 22 + Math.sin(x * 0.057 + 2) * 9 + (x < 150 ? -(150 - x) * 0.35 : 0) + (x > 430 ? -(x - 430) * 0.28 : 0);

/** The crowns of the street trees right under our window, seen from above: a red maple on the left, the avenue's plane
 *  trees gold and orange across, clumps of leaves lit from the upper left with the sky's blue in their shade and deep
 *  wine-brown between them, single leaves crisp along the top, a few twigs; calm and darker towards the card's foot. */
function canopy(ctx: Ctx, r: R): void {
  const top = new Path2D();
  top.moveTo(-10, H + 10);
  for (let x = -10; x <= W + 10; x += 6) top.lineTo(x, canopyTop(x));
  top.lineTo(W + 10, H + 10);
  top.closePath();
  // (its crowns: each a dome, the clumps on it lit by where they sit on it)
  const crowns = [
    { x: 40, y: 430, r: 150, pal: ['#c83a22', '#a82a1e', '#e8602a', '#d84a26'] },
    { x: 230, y: 520, r: 170, pal: ['#e8a02a', '#d8802a', '#f0c040', '#c8702a'] },
    { x: 400, y: 510, r: 150, pal: ['#e8b83a', '#c89a2a', '#f0d060', '#d8902a'] },
    { x: 540, y: 440, r: 140, pal: ['#d8702a', '#e8902a', '#c85a22', '#f0a840'] },
  ];
  const crownOf = (x: number, y: number) => crowns.reduce((b, c) => (Math.hypot(x - c.x, y - c.y) / c.r < Math.hypot(x - b.x, y - b.y) / b.r ? c : b));
  ctx.save();
  ctx.clip(top);
  ctx.fillStyle = '#3a1a1a';
  ctx.fillRect(0, 340, W, H - 340);
  // clumps from the back (top) down
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 2600; i++) {
    const x = r() * (W + 40) - 20;
    const y0 = canopyTop(x);
    const y = y0 - 6 + Math.pow(r(), 0.9) * (H - y0 + 20);
    pts.push([x, y, 4 + r() * 7]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y, cr] of pts) {
    const c = crownOf(x, y);
    // (the dome's facing: lit towards the upper left)
    const nx = (x - c.x) / c.r;
    const ny = (y - c.y) / c.r;
    // (and a lumpy surface: sub-domes of clumps, each lit its own way)
    const bump = Math.sin(x * 0.11 + Math.sin(y * 0.07) * 2) * Math.sin(y * 0.13 + x * 0.03) * 0.25;
    const lit = sat(0.5 - nx * 0.5 - ny * 0.55 + bump + (r() - 0.5) * 0.15);
    const base = c.pal[Math.floor(r() * c.pal.length)];
    const depthDark = sat((y - canopyTop(x)) / 160);
    const col = mix(mix(base, '#40182a', (1 - lit) * 0.62 + depthDark * 0.25), '#ffe8b0', lit * lit * 0.22);
    // the clump's shade under it, then the clump, its lit top
    ctx.fillStyle = rgba('#2a1020', 0.35);
    ctx.beginPath();
    ctx.ellipse(x + cr * 0.3, y + cr * 0.4, cr, cr * 0.8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, cr, cr * 0.85, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(mix(base, '#fff4c8', 0.5), 0.45 * lit);
    ctx.beginPath();
    ctx.ellipse(x - cr * 0.3, y - cr * 0.3, cr * 0.5, cr * 0.4, 0, 0, TAU);
    ctx.fill();
    // single leaves on the clump: pointed, turned every way, the lit ones paler
    for (let j = 0; j < 4; j++) {
      const a = r() * TAU;
      const d = r() * cr;
      ctx.fillStyle = mix(col, j % 2 ? '#2a1020' : '#fff0c0', 0.12 + lit * 0.18);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 2.6, 1.1, r() * TAU, 0, TAU);
      ctx.fill();
    }
  }
  // twigs through the gaps
  ctx.strokeStyle = rgba('#2a1610', 0.7);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 10; i++) {
    const x = r() * W;
    const y = canopyTop(x) + 10 + r() * 40;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 30, y - 10, x + (r() - 0.5) * 50, y - 18 - r() * 10);
    ctx.stroke();
  }
  // calmer and darker towards the card's foot, under the text
  const g = ctx.createLinearGradient(0, 380, 0, H);
  g.addColorStop(0, rgba('#1a0c18', 0));
  g.addColorStop(1, rgba('#1a0c18', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, 380, W, H - 380);
  ctx.restore();
  // single leaves crisp along the crowns' top, lit, a dark edge under them
  for (let x = -6; x < W + 6; x += 3.2) {
    const y = canopyTop(x) + (r() - 0.5) * 6;
    const c = crownOf(x, y);
    const a = r() * TAU;
    ctx.fillStyle = mix(c.pal[Math.floor(r() * c.pal.length)], '#fff0c0', 0.25 + r() * 0.2);
    ctx.beginPath();
    ctx.ellipse(x, y, 3.6, 1.8, a, 0, TAU);
    ctx.fill();
  }
}

// ——— the balloons ———

/** A part of an inflatable (in its own units): an ellipse, a pillow over a parallelogram (a box's face), or a tube
 *  along a segment, at a base height `z` (what's in front sits higher), its colour (or a colour a point). */
type Part =
  | { k: 'ell'; x: number; y: number; rx: number; ry: number; rot?: number; d: number; z?: number; col: RGB | ((x: number, y: number) => RGB) }
  | { k: 'quad'; o: [number, number]; a: [number, number]; b: [number, number]; d: number; z?: number; sq?: number; col: RGB | ((x: number, y: number) => RGB) }
  | { k: 'tube'; p0: [number, number]; p1: [number, number]; r0: number; r1: number; d: number; z?: number; col: RGB | ((x: number, y: number) => RGB) };

const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** A part's height and edge distance (units, inside > 0) at a point, or null outside. */
function partAt(p: Part, x: number, y: number): { h: number; e: number } | null {
  if (p.k === 'ell') {
    // (outside its bounding circle: nothing to work out)
    const m = Math.max(p.rx, p.ry);
    if (Math.abs(x - p.x) > m || Math.abs(y - p.y) > m) return null;
    const c = Math.cos(-(p.rot ?? 0));
    const s = Math.sin(-(p.rot ?? 0));
    const dx = x - p.x;
    const dy = y - p.y;
    const u = (dx * c - dy * s) / p.rx;
    const v = (dx * s + dy * c) / p.ry;
    const q = u * u + v * v;
    if (q >= 1) return null;
    const e = (1 - Math.sqrt(q)) * Math.min(p.rx, p.ry);
    return { h: (p.z ?? 0) + Math.sqrt(1 - q) * p.d, e };
  }
  if (p.k === 'quad') {
    // (solve o + u a + v b = (x, y))
    const det = p.a[0] * p.b[1] - p.a[1] * p.b[0];
    const dx = x - p.o[0];
    const dy = y - p.o[1];
    const u = (dx * p.b[1] - dy * p.b[0]) / det;
    const v = (p.a[0] * dy - p.a[1] * dx) / det;
    if (Math.abs(u) >= 1 || Math.abs(v) >= 1) return null;
    const n = p.sq ?? 6;
    const hu = Math.sqrt(1 - Math.abs(u) ** n);
    const hv = Math.sqrt(1 - Math.abs(v) ** n);
    const e = Math.min((1 - Math.abs(u)) * Math.hypot(...p.a), (1 - Math.abs(v)) * Math.hypot(...p.b));
    return { h: (p.z ?? 0) + hu * hv * p.d, e };
  }
  const rm = Math.max(p.r0, p.r1);
  if (x < Math.min(p.p0[0], p.p1[0]) - rm || x > Math.max(p.p0[0], p.p1[0]) + rm || y < Math.min(p.p0[1], p.p1[1]) - rm || y > Math.max(p.p0[1], p.p1[1]) + rm) return null;
  const vx = p.p1[0] - p.p0[0];
  const vy = p.p1[1] - p.p0[1];
  const L2 = vx * vx + vy * vy;
  const t = sat(((x - p.p0[0]) * vx + (y - p.p0[1]) * vy) / L2);
  const cx = p.p0[0] + vx * t;
  const cy = p.p0[1] + vy * t;
  const rad = lerp(p.r0, p.r1, t);
  const d = Math.hypot(x - cx, y - cy);
  if (d >= rad) return null;
  return { h: (p.z ?? 0) + tubeH(d / rad, p.d, 0.1), e: rad - d };
}

const colAt = (p: Part, x: number, y: number): RGB => (typeof p.col === 'function' ? p.col(x, y) : p.col);

/** The morning's environment in the vinyl: a blue sky over a warm horizon, the avenue's grey under it. */
const ENV = skyEnv('#4a82cc', '#f4e4c8', '#6a6058', '#fff4d8', -0.7);

/** An inflatable painted from its parts (its box in its own units), glossy, lit from the upper left with the sky's
 *  blue in its shade, and an ink outline as the game's things have. */
function* inflatableSteps(box: { x: number; y: number; w: number; h: number }, parts: Part[], o: { gloss?: number; spec?: number; shine?: number; bands?: number } = {}): Generator<void, HTMLCanvasElement> {
  const pad = 3;
  const [c, x] = makeCanvas(Math.ceil(box.w + pad * 2), Math.ceil(box.h + pad * 2));
  x.translate(pad - box.x, pad - box.y);
  // (in bands across it, a slice each, each painted a little past its edges and kept to its own rows, so the light
  //  across a band's edge is worked out from both sides)
  const n = o.bands ?? 1;
  for (let b = 0; b < n; b++) {
    if (b) yield;
    const y0 = box.y + (box.h * b) / n;
    const y1 = box.y + (box.h * (b + 1)) / n;
    const ov = n > 1 ? 3 : 0;
    const by0 = Math.max(box.y, y0 - ov);
    const by1 = Math.min(box.y + box.h, y1 + ov);
    x.save();
    x.beginPath();
    x.rect(box.x - pad, b ? y0 : box.y - pad, box.w + pad * 2, (b === n - 1 ? box.y + box.h + pad : y1) - (b ? y0 : box.y - pad));
    x.clip();
    vinylOf(x, { x: box.x, y: by0, w: box.w, h: by1 - by0 }, parts, o);
    x.restore();
  }
  return outlined(c);
}

function vinylOf(x: Ctx, box: { x: number; y: number; w: number; h: number }, parts: Part[], o: { gloss?: number; spec?: number; shine?: number }): void {
  vinyl(
    x,
    box,
    (px, py) => {
      let best: { h: number; e: number } | null = null;
      let bp: Part | null = null;
      let second = -1;
      for (const p of parts) {
        const a = partAt(p, px, py);
        if (!a) continue;
        if (!best || a.h > best.h) {
          if (best) second = Math.max(second, best.h);
          best = a;
          bp = p;
        } else second = Math.max(second, a.h);
      }
      if (!best || !bp) return null;
      // (occlusion where a part tucks under another: a seam's crease)
      const ao = second < 0 ? 1 : 1 - 0.45 * sat(1 - (best.h - second) / 6);
      return { a: sat(best.e + 0.5), col: colAt(bp, px, py), h: best.h, ao };
    },
    { light: [-0.55, -0.6, 0.6], lightCol: '#fff0d8', lightA: 0.95, ambient: '#8a90b8', ambientA: 0.55, env: ENV, gloss: o.gloss ?? 0.6, shine: o.shine ?? 50, specA: o.spec ?? 0.9, rim: [0.6, -0.3, -0.75], rimCol: '#ffc878', rimA: 0.85 },
  );
}

/** A thin ink outline round an image (the game's line). */
function outlined(img: HTMLCanvasElement, wd = 1.4): HTMLCanvasElement {
  const [c, x] = makeCanvas(img.width, img.height);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    x.drawImage(img, Math.cos(a) * wd, Math.sin(a) * wd);
  }
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = INK;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  x.drawImage(img, 0, 0);
  return c;
}

/** A decal (print on the vinyl) drawn on a canvas in the inflatable's units; read back as a colour a point. */
function decal(box: { x: number; y: number; w: number; h: number }, draw: (x: Ctx) => void): (x: number, y: number) => [number, number, number, number] {
  // (a canvas kept on the CPU: reading a drawn canvas back costs a GPU round trip otherwise)
  const c = document.createElement('canvas');
  c.width = Math.ceil(box.w);
  c.height = Math.ceil(box.h);
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.translate(-box.x, -box.y);
  draw(x);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  return (px, py) => {
    const i = Math.floor(px - box.x);
    const j = Math.floor(py - box.y);
    if (i < 0 || j < 0 || i >= c.width || j >= c.height) return [0, 0, 0, 0];
    const k = (j * c.width + i) * 4;
    return [d[k], d[k + 1], d[k + 2], d[k + 3] / 255];
  };
}
const over = (base: RGB, d: [number, number, number, number]): RGB => (d[3] > 0 ? [lerp(base[0], d[0], d[3]), lerp(base[1], d[1], d[3]), lerp(base[2], d[2], d[3])] : base);

interface Balloon {
  img: HTMLCanvasElement;
  /** Its centre in the image (px) and where its ropes are tied (its own units from its centre). */
  cx: number;
  cy: number;
  ties: [number, number][];
}

/** The Golden Seagull (the game's: white, wings spread with dark tips, an orange beak with the golden crust in it) as a
 *  giant balloon, seen from a little below, its head turned to the right. In units of a 150-wide body. */
function* seagullSteps(): Generator<void, Balloon> {
  const WHITE = hex('#f4f2ee');
  const GREY = hex('#c8ccd4');
  const TIP = hex('#3a3e46');
  const ORANGE = hex('#ffa82a');
  const GOLD = hex('#ffcc3a');
  const box = { x: -190, y: -110, w: 390, h: 190 };
  const eye = decal(box, (x) => {
    x.fillStyle = '#2a1810';
    x.beginPath();
    x.arc(96, -38, 7.5, 0, TAU);
    x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(94, -41, 2.6, 0, TAU);
    x.fill();
    // the brow: a cheeky line
    x.strokeStyle = '#8a8e98';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(84, -52);
    x.lineTo(104, -50);
    x.stroke();
  });
  // (the vinyl's panels: a wing in inflated chambers sewn across it, the body in gores; a seam a darker line)
  const seam = (c: RGB, d: number) => (d < 1.4 ? lerp3(c, hex('#8a8a98'), 0.55 * (1 - d / 1.4)) : c);
  yield;
  const wingCol = (side: number) => (x: number, y: number): RGB => {
    const tip = sat((Math.abs(x) - (side > 0 ? 130 : 128)) / 24);
    const under = sat((y + 40) / 50);
    const c = lerp3(lerp3(WHITE, GREY, under * 0.45), TIP, tip);
    const u = Math.abs(x) + y * 0.35;
    const d = Math.abs(((u + 6) % 38) - 19);
    return Math.abs(x) > 40 ? seam(c, 19 - d) : c;
  };
  const bodyCol = (x: number, y: number): RGB => {
    const c = lerp3(WHITE, GREY, sat((y - 10) / 50) * 0.22);
    // (a gore seam along its side and one round its chest)
    return seam(seam(c, Math.abs(y - 8 - x * 0.08 + (x * x) / 900)), Math.abs(x - 44 + (y * y) / 160));
  };
  const parts: Part[] = [
    // the far wing (the right, up behind the head)
    { k: 'tube', p0: [20, -20], p1: [90, -70], r0: 30, r1: 22, d: 16, z: 0, col: wingCol(1) },
    { k: 'tube', p0: [90, -70], p1: [178, -84], r0: 22, r1: 9, d: 12, z: 0, col: wingCol(1) },
    // the tail
    { k: 'tube', p0: [-80, 16], p1: [-124, 26], r0: 20, r1: 13, d: 12, z: 4, col: (x) => lerp3(GREY, TIP, sat((-x - 108) / 16)) },
    // the body
    { k: 'ell', x: 0, y: 4, rx: 92, ry: 50, rot: -0.08, d: 48, z: 6, col: bodyCol },
    // the near wing (the left, sweeping up and out)
    { k: 'tube', p0: [-10, -14], p1: [-86, -56], r0: 34, r1: 24, d: 20, z: 22, col: wingCol(-1) },
    { k: 'tube', p0: [-86, -56], p1: [-176, -66], r0: 24, r1: 10, d: 14, z: 22, col: wingCol(-1) },
    // the head and neck
    { k: 'ell', x: 70, y: -22, rx: 44, ry: 40, d: 40, z: 30, col: (x, y) => over(WHITE, eye(x, y)) },
    // the beak, the gold crust in it
    { k: 'tube', p0: [104, -16], p1: [150, -4], r0: 12, r1: 5, d: 10, z: 56, col: ORANGE },
    { k: 'quad', o: [158, 6], a: [18, -12], b: [8, 22], d: 12, z: 60, sq: 3, col: (_x, y) => lerp3(GOLD, hex('#e89a1a'), sat((y + 4) / 30)) },
    // its feet tucked under (orange stubs)
    { k: 'ell', x: -18, y: 50, rx: 14, ry: 8, d: 8, z: 30, col: ORANGE },
    { k: 'ell', x: 18, y: 52, rx: 14, ry: 8, d: 8, z: 30, col: ORANGE },
  ];
  const img = yield* inflatableSteps(box, parts, { gloss: 0.12, spec: 0.4, shine: 22, bands: 4 });
  return { img, cx: -box.x + 3, cy: -box.y + 3, ties: [[-120, -40], [-60, 46], [-10, 56], [40, 52], [130, -60]] };
}

const lerp3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** The Tip Balloon (the game's: a red balloon with the gold tip coin printed on it) as a giant balloon: a balloon of a
 *  balloon, its knot at the bottom. */
function* tipBalloonSteps(): Generator<void, Balloon> {
  const RED = hex('#e23e26');
  const box = { x: -72, y: -82, w: 144, h: 182 };
  const coin = decal(box, (x) => {
    x.fillStyle = '#ffd23f';
    x.beginPath();
    x.ellipse(-4, 4, 26, 28, 0, 0, TAU);
    x.fill();
    x.strokeStyle = '#b8801a';
    x.lineWidth = 4;
    x.stroke();
    x.strokeStyle = '#e8a82a';
    x.lineWidth = 2;
    x.beginPath();
    x.ellipse(-4, 4, 19, 21, 0, 0, TAU);
    x.stroke();
    x.font = 'bold 34px "Lilita One", sans-serif';
    x.fillStyle = '#7a4a10';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('$', -4, 6);
  });
  const parts: Part[] = [
    { k: 'ell', x: 0, y: -6, rx: 68, ry: 74, d: 60, z: 0, col: (x, y) => over(lerp3(RED, hex('#a8261a'), sat((y - 20) / 50) * 0.5), coin(x, y)) },
    { k: 'ell', x: 0, y: 66, rx: 18, ry: 10, d: 14, z: 20, col: hex('#c8301a') },
    { k: 'quad', o: [0, 82], a: [9, 0], b: [0, 8], d: 8, z: 18, sq: 2, col: hex('#a8261a') },
  ];
  return { img: yield* inflatableSteps(box, parts, { gloss: 0.55, bands: 2 }), cx: -box.x + 3, cy: -box.y + 3, ties: [[0, 88], [-30, 60], [30, 60]] };
}

/** The Pizza Box Chest (the game's: a red-lidded PIZZA box with a cream body, a red stripe and gold corners) as a
 *  giant inflatable, three of its faces to us, the lid lifted a crack on gold. */
function* chestSteps(): Generator<void, Balloon> {
  const box = { x: -84, y: -74, w: 172, h: 140 };
  const front = decal(box, (x) => {
    x.fillStyle = '#e5402a';
    x.fillRect(-80, 14, 120, 10);
    x.fillStyle = '#ffd23f';
    for (const [cx, cy] of [[-76, -10], [36, -10], [-76, 42], [36, 42]]) {
      x.beginPath();
      x.arc(cx, cy, 7, 0, TAU);
      x.fill();
    }
  });
  const lid = decal(box, (x) => {
    x.save();
    x.translate(-12, -46);
    x.transform(1, -0.2, 0.5, 1, 0, 0);
    x.font = 'bold 24px "Lilita One", sans-serif';
    x.fillStyle = '#fff6e2';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('PIZZA', 0, 0);
    x.restore();
  });
  const CREAM = hex('#f4e4c2');
  const parts: Part[] = [
    // the side (right), in shade, the front, and the lid over the top lifted a crack
    { k: 'quad', o: [64, 8], a: [20, -10], b: [0, 38], d: 16, z: 0, sq: 4, col: hex('#d8c092') },
    { k: 'quad', o: [-20, 16], a: [64, 0], b: [0, 36], d: 30, z: 6, sq: 4, col: (x, y) => over(CREAM, front(x, y)) },
    // the gold inside, glowing through the gap
    { k: 'quad', o: [-6, -20], a: [72, -6], b: [14, -8], d: 4, z: 2, sq: 3, col: hex('#ffd860') },
    { k: 'quad', o: [-12, -42], a: [70, -6], b: [26, -22], d: 24, z: 20, sq: 4, col: (x, y) => over(lerp3(hex('#ff6a4d'), hex('#c92a1a'), sat((y + 50) / 40)), lid(x, y)) },
  ];
  return { img: yield* inflatableSteps(box, parts, { gloss: 0.55, bands: 2 }), cx: -box.x + 3, cy: -box.y + 3, ties: [[-60, 52], [40, 52]] };
}

/** The Delivery Drone (the game's: a grey body with a cyan eye, two arms with rotors, a parcel with a green ribbon
 *  hanging under it) as a giant inflatable. */
function* droneSteps(): Generator<void, Balloon> {
  const box = { x: -96, y: -40, w: 192, h: 116 };
  const GREY = hex('#c8d0d8');
  const parcelD = decal(box, (x) => {
    x.fillStyle = '#3f9a2e';
    x.fillRect(-5, 30, 10, 42);
    x.fillRect(-28, 46, 56, 9);
  });
  const parts: Part[] = [
    { k: 'tube', p0: [-80, -6], p1: [80, -6], r0: 7, r1: 7, d: 8, z: 0, col: hex('#8a909a') },
    { k: 'ell', x: -80, y: -22, rx: 22, ry: 6, d: 4, z: 6, col: hex('#e8eef4') },
    { k: 'ell', x: 80, y: -22, rx: 22, ry: 6, d: 4, z: 6, col: hex('#e8eef4') },
    { k: 'tube', p0: [-80, -20], p1: [-80, -6], r0: 4, r1: 4, d: 4, z: 6, col: hex('#6a707a') },
    { k: 'tube', p0: [80, -20], p1: [80, -6], r0: 4, r1: 4, d: 4, z: 6, col: hex('#6a707a') },
    { k: 'ell', x: 0, y: 0, rx: 42, ry: 22, d: 22, z: 8, col: (x, y) => {
      const e = Math.hypot(x - 0, y - 2);
      return e < 8 ? hex('#4cf0e0') : lerp3(GREY, hex('#6f7680'), sat((y + 4) / 26));
    } },
    { k: 'quad', o: [0, 50], a: [30, 0], b: [0, 22], d: 14, z: 4, col: (x, y) => over(hex('#f6ecd8'), parcelD(x, y)) },
  ];
  return { img: yield* inflatableSteps(box, parts, { gloss: 0.5, bands: 2 }), cx: -box.x + 3, cy: -box.y + 3, ties: [[-30, 70], [30, 70]] };
}

// ——— the team ———

/** The team in the morning sun: warm from the upper left, the sky's blue in the shade, a rim off the sky. */
const TEAM_LIGHT: FootLight = {
  key: { from: [-0.8, -0.6], lit: '#fff4e4', shade: '#98a4cc' },
  bounce: { col: '#c8b8a0', a: 0.2 },
  rims: [{ from: [0.8, -0.4], col: '#ffe8c8', a: 0.5, w: 2 }],
};
/** The seagull's team (front-on, each gripping its rope in its toes): who, where they stand (x on the road, y their
 *  sole), and which of the seagull's ties is theirs. */
const TEAM: { id: string; x: number; y: number; tie: number; lag: number; hi: number }[] = [
  { id: 'tina', x: 180, y: 300, tie: 0, lag: 0.0, hi: 0.9 },
  { id: 'bob', x: 236, y: 308, tie: 1, lag: 0.08, hi: 1.1 },
  { id: 'patty', x: 292, y: 302, tie: 2, lag: 0.16, hi: 1.0 },
  { id: 'tony', x: 348, y: 310, tie: 3, lag: 0.12, hi: 1.2 },
  { id: 'clara', x: 404, y: 302, tie: 4, lag: 0.04, hi: 0.95 },
];
const TW = 56;

interface Parts {
  gull: Balloon;
  tip: Balloon;
  chest: Balloon;
  drone: Balloon;
  /** Each handler gripping (feet on the ground) and dangling (toes flung open, kicking). */
  grip: LitFoot[];
  dangle: LitFoot[];
  /** The seagull's shadow: its silhouette, soft. */
  shadow: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const gull = yield* seagullSteps();
  yield;
  const tip = yield* tipBalloonSteps();
  yield;
  const ch = yield* chestSteps();
  yield;
  const dr = yield* droneSteps();
  yield;
  const grip: LitFoot[] = [];
  const dangle: LitFoot[] = [];
  for (const m of TEAM) {
    grip.push(yield* litFootSteps(m.id, pose({ curl: 0.45, wiggle: [0.1, -0.1, 0.1, -0.05, 0.1] }), TW, { leg: 90, light: { ...TEAM_LIGHT, fade: [350, 262] } }));
    dangle.push(yield* litFootSteps(m.id, pose({ curl: -0.7, wiggle: [0.7, -0.4, 0.5, -0.6, 0.5] }), TW, { leg: 90, light: { ...TEAM_LIGHT, fade: [350, 262] } }));
  }
  const shadow = silhouette(gull.img);
  return (partsC.v = { gull, tip, chest: ch, drone: dr, grip, dangle, shadow });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** A soft silhouette of an image (its shadow on the road), at a quarter size. */
function silhouette(img: HTMLCanvasElement): HTMLCanvasElement {
  const k = 0.25;
  const [c, x] = makeCanvas(img.width * k + 8, img.height * k + 8);
  x.filter = 'blur(0.6px)';
  x.drawImage(img, 4, 4, img.width * k, img.height * k);
  x.filter = 'none';
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#1e2448';
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

// ——— the beats ———

/** How far the seagull heaves up at the gust's height (px). */
const LIFT = 62;
/** The gust: in from the left at g0, at its height g1…g2, gone by g3. The seagull heaves at lift0…lift1, holds, sinks
 *  at sink0…sink1; the team lands one by one after it (landAt). */
const T = { g0: 2.0, g1: 2.8, g2: 4.6, g3: 5.6, lift0: 2.55, lift1: 3.3, sink0: 4.7, sink1: 5.6 };
/** The gust's strength at t (0…1). */
const gustAt = (t: number) => sstep(T.g0, T.g1, t) * (1 - sstep(T.g2, T.g3, t));
/** When handler m lands. */
const landAt = (m: { lag: number }) => T.sink0 + 0.45 + m.lag * 2.4;
/** How far the gust has carried loose things (px of a full wrap: 0 before it, all of it after, so the loop's ends
 *  match). */
const carriedAt = (t: number) => sstep(T.g0, T.g3, t);


/** A balloon's sway and lift at t: its own slow bob, a lean when the gust's front reaches it (x), easing back. */
function leanAt(t: number, x: number, ph: number, k: number): { dx: number; dy: number; rot: number } {
  const arrive = T.g0 + ((x + 200) / (W + 600)) * (T.g1 - T.g0 + 0.6);
  const g = sstep(arrive, arrive + 0.7, t) * (1 - sstep(T.g2 + 0.1, T.g3 + 0.2, t));
  const bob = Math.sin(t * w(0.8) + ph) * 3;
  const roll = Math.sin(t * w(0.55) + ph * 1.7) * 0.025;
  const shiver = g * Math.sin(t * w(7) + ph) * 0.012;
  return { dx: g * 22 * k, dy: bob - g * 8 * k, rot: roll + g * 0.14 * k + shiver };
}

/** The seagull at t: where its centre is, its roll, and how far it has heaved up. */
function gullAt(t: number): { x: number; y: number; rot: number; lift: number } {
  const up = sstep(T.lift0, T.lift1, t) * (1 - sstep(T.sink0, T.sink1, t));
  // (overshooting a little as it heaves, wobbling as it hangs, a bump as it settles)
  const over = Math.sin(sat((t - T.lift0) / 1.2) * Math.PI) * 0.18 * (t < T.sink0 ? 1 : 0);
  const settle = t > T.sink1 ? Math.exp(-(t - T.sink1) * 3) * Math.sin((t - T.sink1) * 10) * 0.25 : 0;
  const lift = (up + over * up) * LIFT - settle * 8;
  const b = leanAt(t, 300, 0, 0.5);
  const wob = up * Math.sin(t * w(3.2)) * 0.03;
  return { x: 280 + b.dx, y: 176 + b.dy - lift, rot: b.rot - up * 0.09 + wob, lift };
}

/** Where a tie point on the seagull is at t (card units). */
function tieAt(g: { x: number; y: number; rot: number }, tx: number, ty: number): [number, number] {
  const s = GULL_K;
  const c = Math.cos(g.rot);
  const n = Math.sin(g.rot);
  return [g.x + (tx * c - ty * n) * s, g.y + (tx * n + ty * c) * s];
}
const GULL_K = 0.7;

/** A handler at t: their lift off the road (px), swing (radians), squash, and whether they're dangling. */
function handlerAt(i: number, t: number, lift: number): { up: number; dx: number; tilt: number; sx: number; sy: number; dangle: boolean } {
  const m = TEAM[i];
  // (each is pulled up as the ropes go taut, a beat after the one before: lifted by more the higher the seagull)
  const k0 = T.lift0 + 0.25 + m.lag;
  const k1 = landAt(m);
  const on = sstep(k0, k0 + 0.35, t) * (1 - sstep(k1 - 0.3, k1, t));
  // (the slack in their ropes taken up first: they rise a little more than it does)
  const up = on * (lift + 24) * m.hi;
  // dangling: swinging and kicking; landing: a squash, a stagger
  const kick = on * (Math.sin(t * w(6 + i)) * 0.2 + Math.sin(t * w(2.4) + i) * 0.14);
  const land = t > k1 ? Math.exp(-(t - k1) * 7) * Math.sin(((t - k1) / 0.18) * Math.PI) * (t - k1 < 0.18 ? 1 : 0.4) : 0;
  // idle: a little shuffle in place, each its own beat
  const idle = (1 - on) * Math.max(0, Math.sin(t * w(1.6 + (i % 3) * 0.4) + i * 1.3)) ** 6 * 4;
  // (blown along under the seagull while they hang, swinging back as they come down)
  const dx = on * 16 * m.hi + Math.sin(t * w(1.9) + i) * on * 4;
  return { up: up + idle, dx, tilt: kick + on * 0.12 + (1 - on) * Math.sin(t * w(0.8) + i) * 0.03, sx: 1 + land * 0.1, sy: 1 - land * 0.12, dangle: on > 0.35 };
}

// ——— drawing ———

/** A rope from a to b, sagging a little when slack (taut: 0) and lit on its upper side. */
function rope(ctx: Ctx, a: [number, number], b: [number, number], slack: number, alpha = 1): void {
  const mx = (a[0] + b[0]) / 2 + slack * 6;
  const my = (a[1] + b[1]) / 2 + slack * 4;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#4a3428';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo(mx, my, b[0], b[1]);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0d0', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(a[0] - 0.6, a[1]);
  ctx.quadraticCurveTo(mx - 0.6, my, b[0] - 0.6, b[1]);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** The ankle's height over the sole (px), where each handler's rope is tied. */
const ANKLE = 40;
/** The rope's turns round an ankle, a knot. */
function coil(ctx: Ctx, x: number, y: number, tilt: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = '#4a3428';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, i * 3.2, 15, 3.2, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#e8d0a8', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, i * 3.2 - 0.8, 15, 3.2, 0, 0.5, Math.PI - 0.6);
    ctx.stroke();
  }
  ctx.fillStyle = '#5a4030';
  ctx.beginPath();
  ctx.arc(3, -1, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A rope from a balloon down into the trees (its team out of sight), fading as it goes. */
function ropeDown(ctx: Ctx, a: [number, number], len: number, lean: number): void {
  const g = ctx.createLinearGradient(0, a[1], 0, a[1] + len);
  g.addColorStop(0, rgba('#4a3428', 0.9));
  g.addColorStop(1, rgba('#4a3428', 0));
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo(a[0] - lean * 0.4, a[1] + len * 0.5, a[0] - lean, a[1] + len);
  ctx.stroke();
}

/** A balloon drawn at its place with a lean, a scale. */
function drawBalloon(ctx: Ctx, b: Balloon, x: number, y: number, rot: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.drawImage(b.img, -b.cx, -b.cy);
  ctx.restore();
}
const tieOf = (b: Balloon, i: number, x: number, y: number, rot: number, s: number): [number, number] => {
  const [tx, ty] = b.ties[i];
  const c = Math.cos(rot);
  const n = Math.sin(rot);
  return [x + (tx * c - ty * n) * s, y + (tx * n + ty * c) * s];
};

/** The far three balloons: the drone furthest, the chest on the left, the Tip Balloon on the right; their ropes run
 *  down into the trees. */
const FAR: { key: 'drone' | 'chest' | 'tip'; x: number; y: number; s: number; ph: number; k: number; down: number }[] = [
  { key: 'drone', x: 126, y: 96, s: 0.72, ph: 1.1, k: 1.0, down: 120 },
  { key: 'tip', x: 412, y: 94, s: 0.68, ph: 4.0, k: 1.1, down: 150 },
  { key: 'chest', x: 140, y: 204, s: 0.62, ph: 2.3, k: 1.2, down: 80 },
];

function balloonsFar(ctx: Ctx, P: Parts, t: number): void {
  for (const f of FAR) {
    const b = P[f.key];
    const l = leanAt(t, f.x, f.ph, f.k);
    const x = f.x + l.dx;
    const y = f.y + l.dy;
    for (let i = 0; i < b.ties.length; i++) ropeDown(ctx, tieOf(b, i, x, y, l.rot, f.s), f.down, l.dx * 0.8 + (i - 1) * 6);
    drawBalloon(ctx, b, x, y, l.rot, f.s);
  }
}

/** The seagull's shadow on the road: down and to the right of it, softer and further the higher it goes. */
function gullShadow(ctx: Ctx, P: Parts, g: { x: number; y: number; rot: number; lift: number }): void {
  const s = P.shadow;
  const k = 1 / 0.25;
  const sw = s.width * k * 0.95;
  const sh = s.height * k * 0.42;
  ctx.save();
  ctx.globalAlpha = 0.62 - g.lift * 0.004;
  ctx.translate(g.x + 70 + g.lift * 0.6, 364 + g.lift * 0.3);
  ctx.rotate(g.rot * 0.5);
  ctx.drawImage(s, -sw / 2, -sh / 2, sw, sh);
  ctx.restore();
}

/** Ticker tape fluttering down all the time (whole falls a loop, so it's seamless), swept right by the gust. */
function tape(ctx: Ctx, t: number, near: boolean): void {
  const n = near ? 26 : 50;
  const COLS = ['#fff8ec', '#ffe9b8', '#ff6a5a', '#ffd23f', '#5ab8ff', '#9ae07a', '#ff9ad8'];
  for (let i = 0; i < n; i++) {
    const seed = i + (near ? 500 : 0);
    const per = LOOP / (near ? 1 + (i % 2) : 2 + (i % 3));
    const u = ((t / per + hash(seed)) % 1 + 1) % 1;
    const s = near ? 3.2 + hash(seed * 2) * 2 : 1.4 + hash(seed * 2) * 1.4;
    const x0 = hash(seed * 3) * (W + 200) - 100;
    // (the gust carries it right as it passes)
    // (carried a whole wrap along by the gust as it passes, so it's where it started when the loop comes round)
    const drift = carriedAt(t) * (W + 200);
    const x = ((x0 + Math.sin(u * TAU * 2 + seed) * 12 + drift + 100) % (W + 200)) - 100;
    const y = -10 + u * (H + 20);
    const spin = t * w(4 + (i % 4)) + seed;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin * 0.5);
    ctx.scale(1, Math.cos(spin));
    ctx.fillStyle = COLS[i % COLS.length];
    ctx.globalAlpha = near ? 0.95 : 0.8;
    ctx.fillRect(-s, -s * 0.35, s * 2, s * 0.7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** The gust's leaves: autumn leaves torn off the park's trees and swept across the card, tumbling, while it blows. */
function leaves(ctx: Ctx, t: number): void {
  const g = gustAt(t);
  if (g < 0.02) return;
  const COLS = ['#e8902a', '#d8602a', '#e8b83a', '#b8502a', '#f0a040'];
  for (let i = 0; i < 80; i++) {
    const lane = hash(i * 1.7);
    const sp = 0.7 + hash(i * 2.3) * 0.6;
    // (each starts off the left as the front passes its lane, and crosses)
    const start = T.g0 + hash(i * 3.1) * (T.g2 - T.g0);
    const k = (t - start) * sp * 0.55;
    if (k < 0 || k > 1.1) continue;
    const x = -40 + k * (W + 120);
    const y = 60 + lane * 420 + Math.sin(k * 8 + i) * 18 - k * 30;
    const s = 5 + hash(i * 5.3) * 6;
    const spin = k * 14 + i;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.scale(1, Math.cos(spin * 0.7));
    ctx.fillStyle = COLS[i % COLS.length];
    ctx.globalAlpha = Math.min(1, g * 1.5);
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 0.7, s, 0);
    ctx.quadraticCurveTo(0, s * 0.7, -s, 0);
    ctx.fill();
    ctx.strokeStyle = rgba('#5a2a10', 0.6);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.lineTo(s, 0);
    ctx.stroke();
    ctx.restore();
  }
  // streaks of wind along the avenue
  ctx.strokeStyle = rgba('#ffffff', 0.35 * g);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const y = 80 + hash(i * 9.1) * 300;
    const x = ((t * 420 + hash(i * 4.4) * W) % (W + 200)) - 100;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 40, y - 4, x + 90, y + 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Confetti puffs where the handlers land. */
function puffs(ctx: Ctx, t: number): void {
  TEAM.forEach((m, i) => {
    const k1 = landAt(m);
    const k = (t - k1) / 0.7;
    if (k < 0 || k > 1) return;
    for (let j = 0; j < 16; j++) {
      const a = -Math.PI * (0.05 + hash(i * 20 + j) * 0.9);
      const d = 10 + k * (26 + hash(j * 3 + i) * 24);
      ctx.fillStyle = ['#ffd23f', '#ff6a5a', '#5ab8ff', '#fff8ec', '#9ae07a'][j % 5];
      ctx.globalAlpha = 1 - k * k;
      ctx.save();
      ctx.translate(m.x + Math.cos(a) * d, m.y - 6 + Math.sin(a) * d * 0.8 + k * k * 22);
      ctx.rotate(j + k * 6);
      ctx.fillRect(-2.2, -1.2, 4.4, 2.4);
      ctx.restore();
    }
    ctx.fillStyle = rgba('#f0e4d0', 0.5 * (1 - k));
    ctx.beginPath();
    ctx.ellipse(m.x, m.y - 3, 18 + k * 20, 5 + k * 4, 0, 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

/** The seagull, its team and its ropes at t. */
function team(ctx: Ctx, P: Parts, t: number): void {
  const g = gullAt(t);
  gullShadow(ctx, P, g);
  const hs = TEAM.map((_, i) => handlerAt(i, t, g.lift));
  // their shadows on the road (shrinking as they're lifted)
  TEAM.forEach((m, i) => {
    const h = hs[i];
    groundShadow(ctx, m.x + h.dx + 6 + h.up * 0.25, m.y, TW * 0.5 * (1 - h.up / 160), 5 * (1 - h.up / 160), 0.7 * (1 - h.up / 150), '#141838');
  });
  // the handlers, each gripping their rope: far ones first
  const order = TEAM.map((_, i) => i).sort((a, b) => TEAM[a].y - TEAM[b].y);
  for (const i of order) {
    const m = TEAM[i];
    const h = hs[i];
    const fy = m.y - h.up;
    const fx = m.x + h.dx;
    const img = h.dangle ? P.dangle[i] : P.grip[i];
    drawLitFoot(ctx, img, { tilt: h.tilt, lift: 0, sx: h.sx, sy: h.sy }, fx, fy, TW);
    // the rope tied round their ankle, up to the seagull (taut while it heaves)
    const tie = tieAt(g, ...P.gull.ties[m.tie]);
    const ank: [number, number] = [fx + Math.sin(h.tilt) * ANKLE, fy - ANKLE * Math.cos(h.tilt)];
    rope(ctx, ank, tie, 1 - sat(g.lift / 14));
    coil(ctx, ank[0], ank[1], h.tilt);
  }
  drawBalloon(ctx, P.gull, g.x, g.y, g.rot, GULL_K);
}

function scene(ctx: Ctx, t: number, far: boolean, near: boolean): void {
  const P = partsAt();
  if (far) {
    tape(ctx, t, false);
    balloonsFar(ctx, P, t);
  }
  if (near) {
    team(ctx, P, t);
    puffs(ctx, t);
    leaves(ctx, t);
    tape(ctx, t, true);
  }
}

/** The still: the gust at its height, the seagull heaved up and its team dangling off their toes. */
const STILL_T = 3.5;
// (the still's moment keeps to the band and the road below it; the ticker tape and leaves over the trees at the card's
//  foot are live only, under the text)
const MOMENT = { x: 0, y: 20, w: W, h: 420 };

export const GRANDPARADE_CARD: CardSceneSpec = {
  id: 'grandparade',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 290, y: 180, r: 108 },
  row: { x: 90, y: 70, w: 400, h: 220 },
  budget: 4.5 * 1048576,
  layers: [
    // (one piece: the sky, the far city and the avenue all sit far below and beyond us)
    { id: 'sky', depth: 0.75, box: { x: 0, y: 0, w: W, h: HZ + 20 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'far', depth: 0.75, box: { x: 0, y: 0, w: W, h: HZ + 6 }, draw: (ctx, r) => farCity(ctx, r) },
    { id: 'road', depth: 0.75, box: { x: 0, y: HZ, w: W, h: H - HZ }, draw: (ctx, r) => road(ctx, r) },
    { id: 'park', depth: 0.75, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => park(ctx, r) },
    { id: 'houses', depth: 0.75, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => houses(ctx, r) },
    { id: 'canopy', depth: 0.35, box: { x: 0, y: 320, w: W, h: H - 320 }, draw: (ctx, r) => canopy(ctx, r) },
    { id: 'cornice', depth: 0.15, box: { x: 0, y: 0, w: 300, h: 44 }, draw: (ctx, r) => cornice(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: MOMENT, draw: (ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(MOMENT.x, MOMENT.y, MOMENT.w, MOMENT.h);
      ctx.clip();
      scene(ctx, STILL_T, true, true);
      ctx.restore();
    } },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffe8c8', 0.05, { warm: '#ffc890', cool: '#5a78b8', a: 0.12 }),
  shade: cardVignette({ frame: 'full' }, 0.32, '#1a1830', 0.5),
};

registerCardScene(GRANDPARADE_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.75));
      scene(ctx, t, true, false);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.5));
      scene(ctx, t, false, true);
      ctx.restore();
    },
  };
});
