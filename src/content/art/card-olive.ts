// Olive Launcher's card (Rare: a still and one idle beat; the gate's OL5, the oil-jar mortar, re-pitched in the Rare
// pilot's re-check: one warm lantern, rimming the jar and the olive, the courtyard in blue dark; painted in Rare batch
// 19, 2026-12-17). The card lobs olives at the feet on its own, so: a taverna's courtyard at night under a vine pergola,
// and a big terracotta olive jar, chocked back in a wooden cradle with a brass spout in its mouth, is a mortar. It has
// lobbed an olive in a high arc across the courtyard and it lands on Toe-Sock Tina's big toe, BONK; her toes spread. Every
// few seconds it thumps again: the jar kicks down in its cradle, smoke puffs from the spout and the next olive flies.
//
// Lit with the kit's lighting pass (keyLight): the one light is the jar's own lantern, a brass lantern hung from a brass
// arm off the collar on the jar's neck, warm; it rims the jar, the spout and the olive and lights Tina on the side we see; the
// courtyard falls away into a blue dark (the whitewashed wall behind her is the dark she stands against, the vine
// overhead in silhouette).
//
// Far to near: the night sky, the whitewashed wall and its doorway, the flagstones, the olive's arc (still); Tina, her
// leg running up into the vine's leaves; the pergola's beam and the vine (still); the jar in its cradle (a sprite that
// kicks); the lantern (a sprite that swings). Live: the thump's smoke and flash and the next olive (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, type RareAmbient, ambientMotes, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#060a14';

/** The jar: its base's centre on the cradle, how far it leans back (radians: its mouth up to the right), its height,
 *  its belly's half-width, its neck's and its foot's. */
const JAR = { x: 168, y: 268, tilt: 0.5, h: 186, belly: 70, neck: 30, foot: 34 };
/** A point on the jar in its own frame (x across, y up its axis from the base, negative up) on the picture. */
const onJar = (x: number, y: number): [number, number] => {
  const c = Math.cos(JAR.tilt);
  const s = Math.sin(JAR.tilt);
  return [JAR.x + x * c - y * s, JAR.y + x * s + y * c];
};
/** The spout's muzzle (where the olive leaves). */
const MUZZLE = onJar(0, -JAR.h - 40);
/** The lantern's arm leaves the jar's shoulder here; the lantern hangs from its hook, its flame at LAMP. */
const ARM = onJar(34, -JAR.h + 26);
const HOOK: [number, number] = [ARM[0] + 40, ARM[1] - 14];
const LAMP: [number, number] = [HOOK[0], HOOK[1] + 44];
/** Tina: her sole, her width; she has hopped a little off the flags, flinching. */
const FOOT = { id: 'tina', x: 422, y: 252, w: 100 };
/** Where the olive strikes her big toe. */
const HIT: [number, number] = [FOOT.x - 58, FOOT.y - 30];
/** The olive's arc: from the muzzle up over the courtyard and down onto her toe (a quadratic's control point). */
const ARC_C: [number, number] = [330, -6];
/** The floor's back edge (the wall's foot). */
const FLOOR = 196;
/** The pergola's beam's underside. */
const BEAM = 24;

/** The one light: the jar's lantern, warm. */
const L = keyLight({ x: LAMP[0], y: LAMP[1], col: '#ffaa48', reach: 210, dark: '#040a1c', fill: '#24406e', hot: '#fff4d0', rimCol: '#ffd690' });

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** The arc at t (0 the muzzle … 1 the toe). */
const arcAt = (t: number): [number, number] => {
  const q = 1 - t;
  return [q * q * MUZZLE[0] + 2 * q * t * ARC_C[0] + t * t * HIT[0], q * q * MUZZLE[1] + 2 * q * t * ARC_C[1] + t * t * HIT[1]];
};

// ——— the courtyard ———

/** The night over the wall: a deep blue with a few stars, lighter at the wall's top. */
function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 90);
  g.addColorStop(0, '#040818');
  g.addColorStop(1, '#14284a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 90);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#dce8ff', 0.3 + hash(i, 1) * 0.6);
    ctx.fillRect(hash(i, 2) * W, 24 + hash(i, 3) * 50, 1.1, 1.1);
  }
}

/** The courtyard's back wall: whitewashed lime, rough and patched, in the blue night; a flat roof's edge; an arched
 *  doorway with a blue door ajar onto the dark; a niche with an icon lamp unlit. */
function wall(ctx: Ctx): void {
  const top = (x: number) => 78 + Math.sin(x * 0.02) * 2 + (x > 330 ? -12 : 0);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, FLOOR + 2);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, top(x));
  ctx.lineTo(W, FLOOR + 2);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 70, 0, FLOOR);
  g.addColorStop(0, '#6a7ea4');
  g.addColorStop(1, '#4a5a80');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  texture(ctx, 'stone', 'alpha', { x: 0, y: 60, w: W, h: FLOOR - 58 }, { scale: 140, alpha: 0.55 });
  // patches of old lime, flaking
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rgba(hash(i, 11) > 0.5 ? '#8a9cc4' : '#34426a', 0.3);
    ctx.beginPath();
    ctx.ellipse(hash(i, 12) * W, 90 + hash(i, 13) * 100, 6 + hash(i, 14) * 22, 3 + hash(i, 15) * 10, 0, 0, TAU);
    ctx.fill();
  }
  // the parapet's lip along the top, and the step where the wall rises
  ctx.fillStyle = rgba('#a8c0f0', 0.45);
  for (let x = 0; x < W; x += 4) ctx.fillRect(x, top(x), 4, 2);
  // hairline cracks in the plaster, with a lit lip, and a patch where the lime has fallen to the stone beneath
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    let x = 30 + hash(i, 31) * (W - 60);
    let y = 96 + hash(i, 32) * 70;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (hash(i * 7 + k, 33) - 0.4) * 10;
      y += 3 + hash(i * 7 + k, 34) * 6;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba('#1a2238', 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.translate(0.8, 0.8);
    ctx.strokeStyle = rgba('#b8c8e8', 0.3);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.translate(-0.8, -0.8);
  }
  for (const [px, py, pw, ph] of [
    [70, 120, 46, 26],
    [508, 150, 34, 22],
  ] as const) {
    ctx.fillStyle = '#3a3a4a';
    ctx.beginPath();
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * TAU;
      const rr = 1 + (hash(k, px) - 0.5) * 0.35;
      ctx.lineTo(px + Math.cos(a) * pw * 0.5 * rr, py + Math.sin(a) * ph * 0.5 * rr);
    }
    ctx.fill();
    for (let k = 0; k < 7; k++) {
      ctx.strokeStyle = rgba('#1a1a24', 0.7);
      ctx.lineWidth = 1;
      const sx = px - pw * 0.4 + hash(k, py) * pw * 0.8;
      const sy = py - ph * 0.35 + (k % 3) * ph * 0.3;
      ctx.strokeRect(sx, sy, 7 + hash(k, 99) * 6, 5);
    }
  }
  // the wall turning away from the lantern towards its ends, a second, cooler tone of lime there
  {
    const eg = ctx.createLinearGradient(0, 0, W, 0);
    eg.addColorStop(0, rgba('#0a1430', 0.5));
    eg.addColorStop(0.3, rgba('#0a1430', 0));
    eg.addColorStop(0.7, rgba('#0a1430', 0));
    eg.addColorStop(1, rgba('#0a1430', 0.45));
    ctx.fillStyle = eg;
    ctx.fillRect(0, 60, W, FLOOR - 58);
    // a pilaster standing proud at the left: its lit face and its shadow on the wall
    ctx.fillStyle = rgba('#8aa0c8', 0.22);
    ctx.fillRect(28, 74, 22, FLOOR - 74);
    ctx.fillStyle = rgba('#060c1e', 0.4);
    ctx.fillRect(50, 74, 10, FLOOR - 74);
  }
  // a damp band along the foot
  const dg = ctx.createLinearGradient(0, FLOOR - 26, 0, FLOOR);
  dg.addColorStop(0, rgba('#3a4660', 0));
  dg.addColorStop(1, rgba('#3a4660', 0.6));
  ctx.fillStyle = dg;
  ctx.fillRect(0, FLOOR - 26, W, 28);
  ctx.restore();
  // the doorway: a round-headed arch, a blue door ajar, the dark inside
  const [dx, dw, dt] = [262, 56, 108];
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.moveTo(dx - dw / 2, FLOOR);
  ctx.lineTo(dx - dw / 2, dt + dw / 2);
  ctx.arc(dx, dt + dw / 2, dw / 2, Math.PI, 0);
  ctx.lineTo(dx + dw / 2, FLOOR);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e4a8a';
  ctx.beginPath();
  ctx.moveTo(dx + dw / 2 - 2, FLOOR);
  ctx.lineTo(dx + dw / 2 - 2, dt + dw / 2 - 6);
  ctx.lineTo(dx + dw / 2 - 16, dt + dw / 2 - 2);
  ctx.lineTo(dx + dw / 2 - 16, FLOOR + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#5a8ad0', 0.6);
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(dx + dw / 2 - 5 - i * 4, dt + dw / 2);
    ctx.lineTo(dx + dw / 2 - 5 - i * 4, FLOOR);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#e8eef8', 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dx, dt + dw / 2, dw / 2 + 2, Math.PI, 0);
  ctx.stroke();
  // pots of basil on the wall's step at the far right, in silhouette
  for (const [px, ph] of [
    [500, 16],
    [530, 12],
  ] as const) {
    const py = top(px);
    ctx.fillStyle = '#1a1420';
    ctx.beginPath();
    ctx.moveTo(px - 7, py);
    ctx.lineTo(px + 7, py);
    ctx.lineTo(px + 5, py - 10);
    ctx.lineTo(px - 5, py - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0e1a14';
    ctx.beginPath();
    ctx.ellipse(px, py - 10 - ph / 2, 10, ph / 2 + 2, 0, 0, TAU);
    ctx.fill();
  }
}

/** The flagstones: big worn slabs in perspective from the wall's foot to us, their joints dark, their tops catching the
 *  lantern near the jar and the sky's blue further off. */
function floor(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, FLOOR, 0, H);
  g.addColorStop(0, '#2a3450');
  g.addColorStop(1, '#4a4458');
  ctx.fillStyle = g;
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, FLOOR, W, H - FLOOR);
  ctx.clip();
  texture(ctx, 'stone', 'alpha', { x: 0, y: FLOOR, w: W, h: H - FLOOR }, { scale: 90, alpha: 0.6 });
  // rows of slabs: each row deeper, its joints converging on a vanishing point above the wall
  const vx = 300;
  const vy = -60;
  ctx.strokeStyle = rgba('#141a28', 0.75);
  ctx.lineWidth = 1.3;
  let y = FLOOR;
  let row = 0;
  while (y < H + 10) {
    const h = 9 + (y - FLOOR) * 0.28;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    // joints across this row, staggered
    for (let k = -8; k <= 8; k++) {
      const bx = vx + (k + (row % 2) * 0.5 + (hash(row, k + 20) - 0.5) * 0.3) * 70;
      const t0 = (y - vy) / (FLOOR - vy);
      const t1 = (y + h - vy) / (FLOOR - vy);
      ctx.beginPath();
      ctx.moveTo(vx + (bx - vx) * t0 * 0.55, y);
      ctx.lineTo(vx + (bx - vx) * t1 * 0.55, y + h);
      ctx.stroke();
    }
    // the slabs' worn lit edges
    ctx.strokeStyle = rgba('#c8d0e0', 0.2);
    ctx.beginPath();
    ctx.moveTo(0, y + 1.3);
    ctx.lineTo(W, y + 1.3);
    ctx.stroke();
    ctx.strokeStyle = rgba('#141a28', 0.75);
    y += h;
    row++;
  }
  ctx.restore();
}

/** A few olives spilled on the flags by the cradle (the jar's ammunition). */
function spilled(ctx: Ctx): void {
  for (const [x, y, r, a] of [
    [70, 286, 6.5, 0.4],
    [86, 292, 6, -0.3],
    [230, 284, 6.5, 0.9],
    [246, 290, 5.5, 0.2],
  ] as const) {
    L.contact(ctx, x, y + r * 0.6, r * 1.2, 2.2, 0.8);
    olive(ctx, x, y, r, a);
  }
}

// ——— the olive ———

/** An olive: a glossy green-black ellipsoid with a red pimento in its end, lit by the lantern, a hard specular. */
function olive(ctx: Ctx, x: number, y: number, r: number, rot: number): void {
  const [tx, ty] = L.towards(x, y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createRadialGradient(tx * r * 0.4, ty * r * 0.4, r * 0.1, 0, 0, r * 1.3);
  g.addColorStop(0, '#9ab040');
  g.addColorStop(0.45, '#4a6a1a');
  g.addColorStop(1, '#14200a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.28, r, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.8, r * 0.12);
  ctx.stroke();
  // the pimento in its end
  ctx.fillStyle = '#d02a1a';
  ctx.beginPath();
  ctx.ellipse(r * 1.02, 0, r * 0.26, r * 0.4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the rim towards the lantern and a hard specular
  ctx.strokeStyle = rgba('#ffd690', 0.9);
  ctx.lineWidth = Math.max(0.8, r * 0.16);
  ctx.beginPath();
  const a = Math.atan2(ty, tx);
  ctx.arc(x, y, r * 1.02, a - 0.9, a + 0.9);
  ctx.stroke();
  ctx.fillStyle = rgba('#fffaf0', 0.95);
  ctx.beginPath();
  ctx.ellipse(x + tx * r * 0.45, y + ty * r * 0.45, r * 0.26, r * 0.16, a, 0, TAU);
  ctx.fill();
}

/** The olive's flight: a warm streak along its arc fading back towards the muzzle, ghosts of it at intervals, and the
 *  olive itself at the toe with the BONK: a star of strike lines and a flash. */
function flight(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  // the streak: dashes along the arc, brighter and wider near the end
  for (let i = 0; i < 46; i++) {
    const t0 = 0.08 + (i / 46) * 0.86;
    const t1 = t0 + 0.012;
    const [x0, y0] = arcAt(t0);
    const [x1, y1] = arcAt(t1);
    ctx.strokeStyle = rgba('#ffd690', 0.2 + t0 * 0.55);
    ctx.lineWidth = 1.6 + t0 * 4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
  // its ghosts along the way, fading
  for (const t of [0.62, 0.8]) {
    const [x, y] = arcAt(t);
    ctx.globalAlpha = 0.18 + (t - 0.5) * 0.6;
    olive(ctx, x, y, 7 + t * 4, 0.6 + t);
    ctx.globalAlpha = 1;
  }
}

/** The strike at her toe: the olive squashed against it, strike lines and a warm flash. */
function strike(ctx: Ctx): void {
  const [x, y] = HIT;
  glowAt(ctx, x - 2, y, 60, '#ffc060', 0.6);
  glowAt(ctx, x + 2, y, 20, '#fff4d0', 0.42);
  ctx.strokeStyle = rgba('#fff0c8', 0.95);
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.95 + (i / 8) * Math.PI * 1.25;
    const r0 = 17 + (i % 2) * 4;
    const r1 = r0 + 13 + (i % 3) * 5;
    ctx.lineWidth = 3 - (i % 2) * 1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.stroke();
  }
  // the olive squashed flat against the toe
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.82, 1.12);
  olive(ctx, 0, 0, 10, Math.PI * 0.1);
  ctx.restore();
  twinkle(ctx, x + 6, y - 16, 14, 1);
}

// ——— Tina ———

/** Tina in the lantern's light: warm from the upper left and a little in front; the night's blue in her shade and down
 *  her far (right) side, a cool rim off the whitewash. */
const FOOT_LIGHT: FootLight = {
  key: { from: [-0.85, -0.35], lit: '#ffe8c8', shade: '#2a3a6a' },
  wash: '#f4ecea',
  bounce: { col: '#ffb060', a: 0.45, h: 0.3 },
  rims: [
    { from: [-0.9, -0.3], col: '#ffc878', a: 1, w: 6.5 },
    { from: [-0.4, 0.9], col: '#ffb060', a: 0.8, w: 4 },
    { from: [0.95, -0.1], col: '#9ac0ff', a: 0.9, w: 5 },
    { from: [0.2, -1], col: '#7a9ad8', a: 0.5, w: 3 },
  ],
};
/** Her leg runs up to the vine's leaves (design units of leg above the ankle). */
const LEG = Math.ceil((FOOT.y - 40) / (FOOT.w / 220) - 268);
const ST = STANCES.struck;

function tina(ctx: Ctx): void {
  const f = litFoot(FOOT.id, ST.pose, FOOT.w, { leg: LEG, light: FOOT_LIGHT, res: 2 });
  terminatorOn(f.canvas, { at: 0.54, depth: 0.76, shade: [0.3, 0.38, 0.62], far: 'right', lift: 0.45, bend: { mid: f.oy - 100 * (FOOT.w / 220) * f.k, half: 120, k: 0.08 } });
  // her shadow on the flags under her (she's hopped a little): thrown away from the lantern, to the right
  L.contact(ctx, FOOT.x + 6, FOOT.y + 3, FOOT.w * 0.56, 6, 1);
  L.contact(ctx, FOOT.x + 4, FOOT.y + 2, FOOT.w * 0.36, 3, 1);
  ctx.save();
  ctx.filter = 'drop-shadow(0px 0px 0.7px #060a14) drop-shadow(0px 0px 0.7px #060a14)';
  drawLitFoot(ctx, f, { tilt: -0.06, sx: ST.sx, sy: ST.sy, lift: ST.lift }, FOOT.x, FOOT.y, FOOT.w);
  ctx.restore();
  f.canvas.width = f.canvas.height = 0;
}

// ——— the pergola ———

/** A vine leaf: five-lobed, its veins lit, dark in the night with the lantern's warmth on its underside. */
function leaf(ctx: Ctx, x: number, y: number, r: number, rot: number, lit: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    const lobe = 1 + 0.28 * Math.cos(a * 5) - 0.12 * Math.max(0, Math.cos(a * 2 + Math.PI));
    const px = Math.sin(a) * r * lobe;
    const py = -Math.cos(a) * r * lobe * 0.9;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = mix('#0e1e1a', '#5a6a2a', lit);
  ctx.fill();
  ctx.strokeStyle = rgba('#020606', 0.8);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.strokeStyle = rgba(mix('#2a4a3a', '#e0c070', lit), 0.6);
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(a) * r * 0.9, -Math.cos(a) * r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

/** A bunch of grapes hanging from the vine, dark purple with a warm rim. */
function grapes(ctx: Ctx, x: number, y: number, s: number, lit: number): void {
  for (let row = 0; row < 5; row++) {
    const n = 4 - Math.floor(row * 0.7);
    for (let i = 0; i < n; i++) {
      const gx = x + (i - (n - 1) / 2) * 5 * s + (row % 2) * 1.5;
      const gy = y + row * 4.4 * s;
      ctx.fillStyle = '#1e0e2a';
      ctx.beginPath();
      ctx.arc(gx, gy, 2.8 * s, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffc878', 0.25 + lit * 0.5);
      ctx.beginPath();
      ctx.arc(gx - 1 * s, gy - 1 * s, 0.9 * s, 0, TAU);
      ctx.fill();
    }
  }
}

/** The pergola's beam across the top, its rafters running back, and the vine over it: leaves hanging thick over Tina
 *  (where her leg goes up into them), grapes, tendrils; dark against the night, warm underneath near the lantern. */
function pergola(ctx: Ctx): void {
  // rafters running back over the courtyard, seen from below
  ctx.fillStyle = '#1a120e';
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 100;
    ctx.beginPath();
    ctx.moveTo(x - 6, 0);
    ctx.lineTo(x + 6, 0);
    ctx.lineTo(x + 3, BEAM - 4);
    ctx.lineTo(x - 3, BEAM - 4);
    ctx.closePath();
    ctx.fill();
  }
  // the beam
  L.lit(ctx, { x: -4, y: 0, w: W + 8, h: BEAM + 6 }, (c) => {
    const g = c.createLinearGradient(0, 0, 0, BEAM);
    g.addColorStop(0, '#3a281a');
    g.addColorStop(0.7, '#6a4a2e');
    g.addColorStop(1, '#a87a4a');
    c.fillStyle = g;
    c.fillRect(-4, 0, W + 8, BEAM);
    texture(c, 'wood', 'alpha', { x: -4, y: 0, w: W + 8, h: BEAM }, { scale: 80, alpha: 0.7 });
    c.strokeStyle = INK;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-4, BEAM);
    c.lineTo(W + 4, BEAM);
    c.stroke();
  }, { rim: 0.8, rimW: 2 });
  // the vine: leaves along the beam, hanging thicker over Tina, warm where the lantern reaches
  const lit = (x: number, y: number) => Math.max(0, 1 - Math.hypot(x - LAMP[0], y - LAMP[1]) / 300) * 0.9;
  for (let i = 0; i < 60; i++) {
    const x = hash(i, 301) * W;
    const over = Math.exp(-(((x - FOOT.x) / 60) ** 2));
    const y = BEAM - 4 + hash(i, 302) * (10 + over * 30);
    leaf(ctx, x, y, 9 + hash(i, 303) * 6, (hash(i, 304) - 0.5) * 1.2, lit(x, y));
  }
  // the clump over her leg: big leaves layered, so the leg goes up into them
  for (let i = 0; i < 16; i++) {
    const x = FOOT.x - 40 + hash(i, 311) * 80;
    const y = 28 + hash(i, 312) * 28;
    leaf(ctx, x, y, 12 + hash(i, 313) * 6, (hash(i, 314) - 0.5) * 1.4, lit(x, y) * 0.8 + 0.1);
  }
  // grapes
  for (const [x, y, s] of [
    [72, 30, 1],
    [196, 28, 1.1],
    [356, 34, 1],
    [500, 30, 1.1],
  ] as const) grapes(ctx, x, y, s, lit(x, y));
  // tendrils curling down
  ctx.strokeStyle = rgba('#2a3a20', 0.9);
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 9; i++) {
    const x = 20 + hash(i, 321) * (W - 40);
    let y = BEAM + 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      y += 1.6;
      ctx.lineTo(x + Math.sin(k * 0.9 + i) * (2 + k * 0.3), y);
    }
    ctx.stroke();
  }
}

// ——— the jar ———

/** The jar's outline in its own frame (base at 0, up negative): a pithos, a narrow foot swelling to a big belly high
 *  on the shoulder, in to a short neck and a rolled lip. */
function jarPath(p: Path2D | Ctx): void {
  const { h, belly, neck, foot } = JAR;
  const prof: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const y = -u * (h - 14);
    const w = u < 0.62 ? foot + (belly - foot) * Math.sin((u / 0.62) * Math.PI * 0.5) ** 0.8 : neck + (belly - neck) * Math.cos(((u - 0.62) / 0.38) * Math.PI * 0.5) ** 0.9;
    prof.push([w, y]);
  }
  p.moveTo(-foot, 0);
  for (const [w, y] of prof) p.lineTo(-w, y);
  // the rolled lip
  p.lineTo(-neck - 7, -h + 14);
  p.quadraticCurveTo(-neck - 9, -h, -neck, -h);
  p.lineTo(neck, -h);
  p.quadraticCurveTo(neck + 9, -h, neck + 7, -h + 14);
  for (let i = prof.length - 1; i >= 0; i--) p.lineTo(prof[i][0], prof[i][1]);
  p.lineTo(foot, 0);
  p.closePath();
}

/** The jar and its spout and cradle, in the jar's own frame. */
function jarBody(c: Ctx): void {
  const { h, belly, neck } = JAR;
  // the body: terracotta, glazed a little at the shoulder, rounded by a gradient across its width
  c.beginPath();
  jarPath(c);
  const g = c.createLinearGradient(-belly, 0, belly, 0);
  g.addColorStop(0, '#2a0e06');
  g.addColorStop(0.3, '#7a3418');
  g.addColorStop(0.62, '#c8622e');
  g.addColorStop(0.82, '#f49a5a');
  g.addColorStop(0.93, '#ffc890');
  g.addColorStop(1, '#a84a22');
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  // the belly rounding under: darker towards the foot, the shoulder catching more
  const vg = c.createLinearGradient(0, 0, 0, -h);
  vg.addColorStop(0, rgba('#1a0604', 0.55));
  vg.addColorStop(0.35, rgba('#1a0604', 0));
  vg.addColorStop(0.7, rgba('#ffd0a0', 0.12));
  vg.addColorStop(1, rgba('#ffd0a0', 0));
  c.fillStyle = vg;
  c.fillRect(-belly, -h, belly * 2, h);
  // a slip-glazed sheen down the lit side: a soft long highlight and a hard one inside it
  const hl = c.createLinearGradient(belly * 0.45, 0, belly * 0.85, 0);
  hl.addColorStop(0, rgba('#fff0d8', 0));
  hl.addColorStop(0.5, rgba('#fff0d8', 0.35));
  hl.addColorStop(1, rgba('#fff0d8', 0));
  c.fillStyle = hl;
  c.beginPath();
  c.ellipse(belly * 0.62, -h * 0.55, belly * 0.16, h * 0.3, 0, 0, TAU);
  c.fill();
  c.fillStyle = rgba('#fffaf0', 0.7);
  c.beginPath();
  c.ellipse(belly * 0.64, -h * 0.6, 3, h * 0.12, 0, 0, TAU);
  c.fill();
  texture(c, 'stone', 'alpha', { x: -belly, y: -h, w: belly * 2, h }, { scale: 70, alpha: 0.5, form: 'cyl' });
  // the relief bands: raised rope cords round it, a shadow under and a lit top on each
  for (const by of [-h * 0.3, -h * 0.52, -h * 0.72]) {
    for (let x = -belly; x <= belly; x += 5) {
      const curve = (1 - (x / belly) ** 2) * 6;
      c.fillStyle = rgba('#2a0e06', 0.45);
      c.beginPath();
      c.ellipse(x, by + curve + 2.4, 3, 2.2, 0.6, 0, TAU);
      c.fill();
      c.fillStyle = rgba('#f8b880', 0.55);
      c.beginPath();
      c.ellipse(x, by + curve, 2.6, 1.8, 0.6, 0, TAU);
      c.fill();
    }
  }
  // a painted band of wave scrolls round the shoulder, dark slip on the red
  c.strokeStyle = rgba('#1a0a06', 0.6);
  c.lineWidth = 2;
  for (let x = -belly; x < belly; x += 14) {
    const curve = (1 - (x / belly) ** 2) * 6;
    const y = -h * 0.62 + curve;
    c.beginPath();
    c.arc(x + 7, y, 4.5, Math.PI, Math.PI * 2.6);
    c.stroke();
  }
  // olive oil's dark stain dribbled down from the lip
  c.fillStyle = rgba('#2a1a06', 0.35);
  for (const [x, len] of [
    [-12, 60],
    [6, 40],
    [18, 74],
  ]) {
    c.beginPath();
    c.moveTo(x - 3, -h + 10);
    c.quadraticCurveTo(x - 4, -h + 10 + len * 0.6, x, -h + 10 + len);
    c.quadraticCurveTo(x + 3, -h + 10 + len * 0.6, x + 3, -h + 10);
    c.fill();
  }
  // chips and wear on the belly
  for (let i = 0; i < 14; i++) {
    c.fillStyle = rgba('#e8b090', 0.4);
    c.beginPath();
    c.ellipse((hash(i, 401) - 0.5) * belly * 1.6, -hash(i, 402) * h * 0.9, 2 + hash(i, 403) * 3, 1 + hash(i, 404) * 2, hash(i, 405) * 3, 0, TAU);
    c.fill();
  }
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 1.8;
  c.beginPath();
  jarPath(c);
  c.stroke();
  // the brass collar round the neck the arm is bolted to
  const cg = c.createLinearGradient(-neck - 6, 0, neck + 6, 0);
  cg.addColorStop(0, '#5a3a10');
  cg.addColorStop(0.6, '#e8b850');
  cg.addColorStop(0.8, '#fff0b0');
  cg.addColorStop(1, '#8a5a18');
  c.fillStyle = cg;
  const cy = -h + 22;
  const band = (q: Ctx) => {
    q.beginPath();
    q.moveTo(-neck - 3, cy);
    q.quadraticCurveTo(0, cy + 7, neck + 3, cy);
    q.lineTo(neck + 3, cy + 8);
    q.quadraticCurveTo(0, cy + 15, -neck - 3, cy + 8);
    q.closePath();
  };
  band(c);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.2;
  c.stroke();
  c.fillStyle = '#fff0b0';
  for (const x of [-neck + 4, 0, neck - 4]) {
    c.beginPath();
    c.arc(x, cy + 4 + (1 - (x / neck) ** 2) * 3.5, 1.3, 0, TAU);
    c.fill();
  }
  // the spout: a brass barrel set in the mouth, flared at its muzzle, banded, its bore dark
  const sp = (q: Ctx) => {
    q.beginPath();
    q.moveTo(-neck + 6, -h + 2);
    q.lineTo(-17, -h - 32);
    q.quadraticCurveTo(-24, -h - 40, -20, -h - 42);
    q.lineTo(20, -h - 42);
    q.quadraticCurveTo(24, -h - 40, 17, -h - 32);
    q.lineTo(neck - 6, -h + 2);
    q.closePath();
  };
  sp(c);
  const bg = c.createLinearGradient(-24, 0, 24, 0);
  bg.addColorStop(0, '#4a2e0a');
  bg.addColorStop(0.45, '#c8902e');
  bg.addColorStop(0.72, '#ffe8a0');
  bg.addColorStop(0.86, '#e8b048');
  bg.addColorStop(1, '#6a4410');
  c.fillStyle = bg;
  c.fill();
  c.save();
  c.clip();
  texture(c, 'brushed', 'alpha', { x: -26, y: -h - 44, w: 52, h: 50 }, { scale: 30, alpha: 0.5, rot: Math.PI / 2 });
  c.strokeStyle = rgba('#3a2206', 0.7);
  c.lineWidth = 2;
  for (const y of [-h - 8, -h - 26]) {
    c.beginPath();
    c.moveTo(-30, y);
    c.lineTo(30, y);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  sp(c);
  c.stroke();
  // the muzzle's bore
  c.fillStyle = '#120a04';
  c.beginPath();
  c.ellipse(0, -h - 42, 18, 4.5, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#ffe8a0';
  c.lineWidth = 1.2;
  c.beginPath();
  c.ellipse(0, -h - 42, 18, 4.5, 0, Math.PI * 0.05, Math.PI * 0.95);
  c.stroke();
}

/** The cradle: two chocks of rough timber under the jar's foot and belly, holding it leaned back. */
function cradle(ctx: Ctx): void {
  L.lit(ctx, { x: JAR.x - 80, y: JAR.y - 50, w: 170, h: 66 }, (c) => {
    for (const [x0, w, h] of [
      [JAR.x - 74, 66, 26],
      [JAR.x + 2, 70, 44],
    ] as const) {
      const y1 = JAR.y + 10;
      c.beginPath();
      c.moveTo(x0, y1);
      c.lineTo(x0 + 4, y1 - h);
      c.lineTo(x0 + w - 4, y1 - h - 4);
      c.lineTo(x0 + w, y1);
      c.closePath();
      const g = c.createLinearGradient(0, y1 - h, 0, y1);
      g.addColorStop(0, '#a87a4a');
      g.addColorStop(1, '#3a2614');
      c.fillStyle = g;
      c.fill();
      c.save();
      c.clip();
      texture(c, 'wood', 'alpha', { x: x0, y: y1 - h - 6, w, h: h + 6 }, { scale: 50, alpha: 0.8 });
      c.restore();
      c.strokeStyle = INK;
      c.lineWidth = 1.3;
      c.stroke();
    }
  }, { rim: 1, rimW: 2 });
  L.contact(ctx, JAR.x + 4, JAR.y + 12, 96, 8, 0.95);
}

/** The jar, lit by its own lantern: drawn in its own frame, relit by the light (its near side warm, a rim on its edges
 *  facing the lantern, the night's blue in its far side). */
function jar(ctx: Ctx): void {
  L.lit(ctx, { x: JAR.x - 90, y: MUZZLE[1] - 20, w: 260, h: JAR.y - MUZZLE[1] + 52 }, (c) => {
    c.save();
    c.translate(JAR.x, JAR.y);
    c.rotate(JAR.tilt);
    jarBody(c);
    c.restore();
  }, { rim: 1, rimW: 4, a: 1.2, reach: 200, shadeK: 0.6 });
  // the lantern's light pooled on the jar's shoulder right under it, and a hot glint on the brass muzzle
  glowAt(ctx, ARM[0] - 6, ARM[1] + 10, 40, '#ffb050', 0.3);
  twinkle(ctx, MUZZLE[0] + 12, MUZZLE[1] + 4, 9, 0.9);
}

// ——— the lantern ———

/** The lantern on its brass arm: a curled arm from the collar out to a hook, a pierced brass lantern with glass panes,
 *  the flame inside; its own glow is the still's bloom. */
function lantern(ctx: Ctx): void {
  // the arm: a brass rod curled up from the collar and out to the hook
  ctx.strokeStyle = '#6a4410';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ARM[0], ARM[1]);
  ctx.quadraticCurveTo(ARM[0] + 8, HOOK[1] - 8, HOOK[0], HOOK[1]);
  ctx.stroke();
  ctx.strokeStyle = '#ffe090';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ARM[0] + 1, ARM[1] - 1);
  ctx.quadraticCurveTo(ARM[0] + 9, HOOK[1] - 9, HOOK[0], HOOK[1] - 1.5);
  ctx.stroke();
  // the curl at its end
  ctx.strokeStyle = '#c89030';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(HOOK[0] + 5, HOOK[1] - 2, 4, Math.PI, Math.PI * 2.6);
  ctx.stroke();
  // the chain down to the lantern's ring
  ctx.strokeStyle = '#a87a28';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(HOOK[0], HOOK[1] + 3 + i * 4, 1.6, 2.4, 0, 0, TAU);
    ctx.stroke();
  }
  const [lx, ly] = LAMP;
  ctx.save();
  ctx.translate(lx, ly);
  ctx.scale(1.4, 1.4);
  ctx.translate(-lx, -ly);
  // the cap: a brass dome
  const cap = ctx.createLinearGradient(lx - 12, 0, lx + 12, 0);
  cap.addColorStop(0, '#ffe8a0');
  cap.addColorStop(0.5, '#c8902e');
  cap.addColorStop(1, '#4a2e0a');
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.moveTo(lx - 12, ly - 12);
  ctx.quadraticCurveTo(lx, ly - 24, lx + 12, ly - 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  // the glass, glowing
  const gg = ctx.createRadialGradient(lx, ly + 1, 0, lx, ly + 1, 13);
  gg.addColorStop(0, '#fff8e0');
  gg.addColorStop(0.5, '#ffd070');
  gg.addColorStop(1, '#e88a28');
  ctx.fillStyle = gg;
  ctx.fillRect(lx - 10, ly - 12, 20, 24);
  // the flame
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(lx, ly - 7);
  ctx.quadraticCurveTo(lx + 4, ly + 1, lx, ly + 4);
  ctx.quadraticCurveTo(lx - 4, ly + 1, lx, ly - 7);
  ctx.fill();
  // the frame's brass uprights and base
  ctx.fillStyle = '#8a5a18';
  for (const x of [lx - 11, lx - 1, lx + 9]) ctx.fillRect(x, ly - 12, 2, 24);
  ctx.fillStyle = cap;
  ctx.fillRect(lx - 13, ly + 12, 26, 4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(lx - 13, ly + 12, 26, 4);
  ctx.strokeRect(lx - 11, ly - 12, 22, 24);
  ctx.restore();
}

// ——— the picture ———

function world(ctx: Ctx): void {
  sky(ctx);
  wall(ctx);
  floor(ctx);
  L.surround(ctx, 1);
  // the lantern's pool on the flags round the jar, reaching towards Tina
  L.pool(ctx, LAMP[0] - 30, 266, 200, 30, 0.45);
  L.pool(ctx, FOOT.x - 30, FOOT.y + 2, 90, 12, 0.2);
  spilled(ctx);
  cradle(ctx);
  // the lantern's light bounced up off the flags onto the jar's foot
  glowAt(ctx, JAR.x + 40, JAR.y - 4, 60, '#ffa040', 0.25, 0.6);
  flight(ctx);
  L.bloom(ctx, 0.75, 84);
}

const RAIL_BOX = { x: JAR.x - 96, y: JAR.y - 40, w: 200, h: 56 };

/** The cradle's front: two stout timber legs and a rail across in front of the jar's foot, pegged, the jar chocked
 *  back against it (in front of the jar, so it holds it as it kicks). */
function rail(ctx: Ctx): void {
  L.lit(ctx, RAIL_BOX, (c) => {
    const y0 = JAR.y - 22;
    for (const x of [JAR.x - 84, JAR.x + 72]) {
      c.fillStyle = '#8a5a30';
      c.fillRect(x, y0 - 6, 13, JAR.y + 12 - y0 + 6);
      texture(c, 'wood', 'alpha', { x, y: y0 - 6, w: 13, h: 40 }, { scale: 30, rot: Math.PI / 2, alpha: 0.8 });
      c.strokeStyle = INK;
      c.lineWidth = 1.2;
      c.strokeRect(x, y0 - 6, 13, JAR.y + 12 - y0 + 6);
    }
    c.beginPath();
    c.moveTo(JAR.x - 90, y0);
    c.lineTo(JAR.x + 92, y0 - 6);
    c.lineTo(JAR.x + 92, y0 + 8);
    c.lineTo(JAR.x - 90, y0 + 14);
    c.closePath();
    const g = c.createLinearGradient(0, y0 - 6, 0, y0 + 14);
    g.addColorStop(0, '#f0c080');
    g.addColorStop(0.35, '#b07a42');
    g.addColorStop(1, '#5a3418');
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    texture(c, 'wood', 'alpha', { x: JAR.x - 92, y: y0 - 8, w: 186, h: 24 }, { scale: 60, alpha: 0.8 });
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 1.3;
    c.stroke();
    // pegs
    c.fillStyle = '#2a1408';
    for (const x of [JAR.x - 78, JAR.x + 78]) {
      c.beginPath();
      c.arc(x, y0 + 4 - (x - JAR.x) * 0.033, 2.4, 0, TAU);
      c.fill();
    }
  }, { rim: 1, rimW: 2 });
}

const JAR_BOX = { x: JAR.x - 96, y: MUZZLE[1] - 24, w: 250, h: JAR.y - MUZZLE[1] + 48 };
const LAMP_BOX = { x: ARM[0] - 6, y: HOOK[1] - 12, w: HOOK[0] - ARM[0] + 30, h: LAMP[1] - HOOK[1] + 40 };

export const OLIVE_CARD: CardSceneSpec = {
  id: 'olive',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 168, r: 130 },
  budget: RARE_BUDGET,
  textures: ['stone', 'wood', 'brushed'],
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'tina', draw: (ctx) => tina(ctx) },
    { id: 'pergola', draw: (ctx) => pergola(ctx) },
    { id: 'strike', draw: (ctx) => strike(ctx) },
    { id: 'jar', motion: 'sprite', box: JAR_BOX, draw: (ctx) => jar(ctx) },
    { id: 'lantern', motion: 'sprite', box: LAMP_BOX, draw: (ctx) => lantern(ctx) },
    { id: 'rail', box: RAIL_BOX, draw: (ctx) => rail(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.26, cool: 0.3, sat: 0.14 }),
  shade: L.shade({ w: W, h: H }, 0.46, 0.32),
};

// ——— the ambient: the lantern alive all loop ———

/** A candle's flicker (−1…1), whole cycles of the loop only: quick waves riding slow ones. */
const candle = (p: number, ph: number): number => 0.42 * Math.sin(TAU * (4 * p + ph)) + 0.28 * Math.sin(TAU * (9 * p + ph * 1.7)) + 0.18 * Math.sin(TAU * (17 * p + ph * 2.9)) + 0.08 * Math.sin(TAU * (29 * p + ph * 4.3));

/** A flame's light swelling (k > 0) or sinking (k < 0) round (x, y), out to r: it scales what's already lit there
 *  (color-dodge with a dark warm colour to swell, multiply with a grey to sink), so the shadows stay shadows
 *  (card-double.ts's flameLight). */
function flameLight(ctx: Ctx, x: number, y: number, r: number, k: number): void {
  if (Math.abs(k) < 0.005) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  const col = k > 0 ? '#5a3410' : '#6a6a80';
  const a = Math.min(1, Math.abs(k));
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.5, rgba(col, a * 0.6));
  g.addColorStop(1, rgba(col, 0));
  ctx.save();
  ctx.globalCompositeOperation = k > 0 ? 'color-dodge' : 'multiply';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** The moths round the lantern: each circles it on its own tilted ring (radii, tilt, turns a loop, which way round). */
const MOTHS = [
  { rx: 26, ry: 10, tilt: 0.25, n: 2, dir: 1, ph: 0.1, dy: -10 },
  { rx: 20, ry: 13, tilt: -0.4, n: 3, dir: -1, ph: 0.55, dy: -2 },
  { rx: 28, ry: 8, tilt: 0.1, n: 2, dir: -1, ph: 0.8, dy: -22 },
];

/** A moth at (x, y), its wings at `flap` (−1…1: up … down), `lit` how much of the lantern's light falls on the side we
 *  see (on the near side of its ring it's against the glass, backlit: a dark shape with a warm rim), facing `dir` (its
 *  flight's way across). One outline: the wings swept from the body as a single bow, the body through them. */
function moth(ctx: Ctx, x: number, y: number, flap: number, dir: number, lit: number, rim: number): void {
  const span = 6.5;
  const up = 4.8 * flap;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * 1.4, 1.4);
  ctx.beginPath();
  ctx.moveTo(-3.2, 0.4);
  ctx.quadraticCurveTo(-span * 0.6, -up - 1.8, -span, -up);
  ctx.quadraticCurveTo(-span * 0.4, -up * 0.2 + 1.8, -0.6, 1.2);
  ctx.quadraticCurveTo(span * 0.3, -up * 0.2 + 2, span * 0.95, -up + 0.6);
  ctx.quadraticCurveTo(span * 0.5, -up - 1.5, 2.2, -0.3);
  ctx.quadraticCurveTo(3.8, -0.6, 3.5, 0.6);
  ctx.quadraticCurveTo(0, 2, -3.2, 0.4);
  ctx.closePath();
  ctx.fillStyle = mix('#2a1c14', '#ffd8a0', lit);
  ctx.fill();
  if (rim > 0.02) {
    ctx.strokeStyle = rgba('#ffcf70', rim);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

/** The ambient (all loop, under the beat): the lantern's flame flickering, the jar, the flags and Tina's lit side
 *  swelling and sinking with it; moths circling the lantern (dark against its glass on the near side of their rings, lit by it on the far side, hidden
 *  behind it there); dust
 *  rising slowly through its light. Whole cycles a loop, riding the lantern as the thump jolts it. */
function oliveAmbient(k: CardLive): RareAmbient {
  const ln = k.sprite('lantern');
  const motes = ambientMotes({
    box: { x: 236, y: 92, w: 128, h: 150 },
    n: 26,
    cross: 2,
    size: [0.7, 1.4],
    col: '#ffd8a0',
    a: 0.85,
    lit: (x, y) => Math.max(0, 1 - Math.hypot(x - LAMP[0], y - LAMP[1]) / 90),
    calm: k.calm,
  });
  const moths = k.calm ? MOTHS.slice(0, 1) : MOTHS;
  return {
    draw(ctx, p, u) {
      // where the lantern is now (the thump carries it)
      const m = new DOMMatrix().translate(ln.pivot[0] + ln.x, ln.pivot[1] + ln.y).rotate((ln.rotation * 180) / Math.PI).translate(-ln.pivot[0], -ln.pivot[1]);
      const lp = m.transformPoint(new DOMPoint(LAMP[0], LAMP[1]));
      const f = candle(p, 0);
      flameLight(ctx, lp.x, lp.y, 230, 0.4 * f);
      glowFast(ctx, lp.x, lp.y, 22, '#ffd070', 0.14 + 0.14 * f);
      motes.draw?.(ctx, p, u);
      // the moths: drawn behind the lantern's glass and frame when on the far side of their ring
      for (const mo of moths) {
        const a = TAU * (mo.dir * mo.n * p + mo.ph);
        const ox = Math.cos(a) * mo.rx;
        const oy = Math.sin(a) * mo.ry;
        const x = lp.x + ox * Math.cos(mo.tilt) - oy * Math.sin(mo.tilt);
        const y = lp.y + mo.dy + ox * Math.sin(mo.tilt) + oy * Math.cos(mo.tilt) + Math.sin(TAU * (7 * p + mo.ph)) * 1.5;
        const front = Math.sin(a) > 0;
        // (near side: backlit against the glass; far side: the lantern lights the side we see)
        const near = Math.max(0, 1 - Math.hypot(x - lp.x, y - lp.y) / 50);
        const lit = front ? 0 : 0.75 * near;
        const rim = front ? Math.min(1, 1.2 * near) : 0;
        const flap = Math.sin(TAU * (40 * p + mo.ph * 7));
        ctx.save();
        if (!front) {
          // (behind: off the lantern, from its cap down to its base, turned with it)
          const clip = new Path2D();
          clip.rect(0, 0, W, H);
          const box = new Path2D();
          box.rect(LAMP[0] - 19, LAMP[1] - 36, 38, 62);
          clip.addPath(box, m);
          ctx.clip(clip, 'evenodd');
        }
        moth(ctx, x, y, flap, -Math.sign(Math.cos(a) * mo.dir) || 1, lit, rim);
        ctx.restore();
      }
    },
  };
}

/** The beat (0…1): the thump at 0.12, the olive leaving and flying to LAND. */
const THUMP = 0.12;
const LAND = 0.82;

registerCardScene(
  OLIVE_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 1.8,
    sprites: { jar: 1, lantern: 1 },
    ambient: oliveAmbient,
    setup(k) {
      const jr = k.sprite('jar');
      const ln = k.sprite('lantern');
      jr.pivot = [JAR.x, JAR.y + 6];
      ln.pivot = [ARM[0], ARM[1]];
      let u0 = -1;
      /** Where a point bolted to the jar is carried by the jar's squash and kick (the sprite's own transform). */
      const onKicked = (p: readonly [number, number]): [number, number] => {
        const dx = (p[0] - jr.pivot[0]) * jr.scaleX;
        const dy = (p[1] - jr.pivot[1]) * jr.scaleY;
        const c = Math.cos(jr.rotation);
        const s = Math.sin(jr.rotation);
        return [jr.pivot[0] + jr.x + dx * c - dy * s, jr.pivot[1] + jr.y + dx * s + dy * c];
      };
      return {
        beat(u) {
          u0 = u;
          // the thump: the jar crouches into its cradle a moment before, then kicks down hard and springs back
          const pre = u < THUMP ? bump(u / THUMP, 0.7) : 0;
          const kick = u >= THUMP ? spring((u - THUMP) / (1 - THUMP), 3, 0.03) : 0;
          jr.scaleY = 1 - 0.03 * pre - 0.07 * Math.max(0, kick);
          jr.scaleX = 1 + 0.02 * pre + 0.04 * Math.max(0, kick);
          jr.rotation = -0.02 * kick;
          // the lantern rides the collar it is bolted to, and jolts and swings on its arm
          const [ax, ay] = onKicked(ARM);
          ln.x = ax - ARM[0];
          ln.y = ay - ARM[1];
          ln.rotation = 0.12 * (u >= THUMP ? spring((u - THUMP) / (1 - THUMP), 4, 0.05) : 0);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the muzzle's flash and smoke, where the kick has carried the muzzle
          const [mx, my] = onKicked(MUZZLE);
          const f = flash(Math.max(0, u - THUMP), 0.25);
          if (f > 0) {
            glowFast(ctx, mx, my, 60, '#ffc060', 0.6 * f);
            glowFast(ctx, mx, my, 22, '#fff4d0', 0.9 * f);
          }
          const sm = u > THUMP ? Math.min(1, (u - THUMP) / 0.6) : 0;
          if (sm > 0 && sm < 1) {
            for (let i = 0; i < 4; i++) {
              const t = sm * (0.7 + i * 0.1);
              const r = 8 + t * 26;
              glowFast(ctx, mx + 6 + t * 30 + i * 6, my - 6 - t * 22 - i * 4, r, '#b8b0c0', 0.32 * (1 - sm));
            }
          }
          // the next olive in flight, arriving as the still's olive does
          if (u > THUMP && u < LAND) {
            const t = (u - THUMP) / (LAND - THUMP);
            const [x, y] = arcAt(0.05 + t * 0.95);
            glowFast(ctx, x, y, 16, '#ffc060', 0.35);
            olive(ctx, x, y, 7 + t * 5, t * 8);
          }
          // its bonk on her toe, the strike flaring
          const b = flash(Math.max(0, u - LAND), 1 - LAND);
          if (b > 0) {
            glowFast(ctx, HIT[0], HIT[1], 60, '#ffd070', 0.55 * b);
            twinkle(ctx, HIT[0] + 4, HIT[1] - 12, 18 * b, b);
          }
        },
      };
    },
  }),
);
