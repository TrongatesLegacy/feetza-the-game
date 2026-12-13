// Bossbane's card (Epic: a window, always moving): David and Goliath (the Epic gate, BB1). A rocky valley at dawn:
// the sky going from night blue to rose and gold over a far line of peaks, a cloud bank lit pink behind, the valley's
// rock walls closing in either side, a dusty floor of pebbles and stones running to them. the Gargoyle, a titan of a boss
// foot in carved stone, stands in the valley towering out of the top of the frame, toes to camera. On a flat rock in the lower left
// Toe-Sock Tina, small and plucky, whirls a sling gripped in her toes, faster and faster, and lets fly: the stone
// streaks across and cracks into the giant's big toe in a ring of stars, and the giant hops and howls, the toe
// throbbing red, sweat flying, before it stamps down and stands, sore; Tina picks up the next stone and whirls again.
//
// (Thanfoot's sock and Doomstomp's face read as a bell and a monster at this size; the Gargoyle's clawed stone toes
// read as a giant's foot.)
//
// Far to near: the sky, the peaks, the valley's walls and floor, the rock: painted once. Live: the giant, its throb,
// Tina and her sling, the stone, the stars, the dust.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type Air, type R, glowFast, groundShadow, lightPool } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud, skyFill } from '../../art/scene/sky';
import { crag, farRidges } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('bossbane');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The horizon (the far peaks' feet). */
const HOR = 178;
/** The giant: Thanfoot, its sole on the valley floor, huge. */
const GIANT = { id: 'gargoyle', x: 392, y: 258, w: 230 };
/** Its big toe, where the stone strikes (set from the foot's picture). */
const TOE = { x: 330, y: 236 };
/** Tina on her rock, and the rock's top. */
const TINA = { id: 'tina', x: 126, y: 246, w: 90 };
const LEDGE = 246;
/** The sling's hand (the toes' grip) and its whirl's radius. */
const GRIP = { x: TINA.x + 24, y: TINA.y - 14 };
const SLING_R = 40;

// the beat (s)
const WHIRL1 = 1.7;
const HIT = 2.05;
const HOP1 = 3.5;
const PICK0 = 3.8;
const PICK1 = 4.4;
const STILL_T = 2.2;

// ——— the world ———

const AIR: Air = { color: '#d8a0a8', far: 0.7 };

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 20 }, [
    [0, '#3a2f6a'],
    [0.35, '#6a4a8a'],
    [0.62, '#e07a8a'],
    [0.85, '#ffb55c'],
    [1, '#ffd890'],
  ]);
  // the sun just under the peaks on the left: a glow, no rays
  lightPool(ctx, 150, HOR, 200, 70, '#fff0c0', 0.55, 'screen');
  // the cloud bank behind the giant, lit pink from below
  cloud(ctx, r, 400, 92, 260, 70, { lit: '#ffd0c0', body: '#c88aa0', shadow: '#6a5a88', sunX: 150, sunY: HOR + 10, rim: 0.6, kind: 'bank', soft: 0.5 });
  cloud(ctx, r, 190, 54, 150, 30, { lit: '#ffd8c8', body: '#b890a8', shadow: '#5a5a88', sunX: 150, sunY: HOR + 10, rim: 0.5, kind: 'stratus', soft: 0.6 });
  farRidges(ctx, r, 0, W, { horizon: HOR, n: 3, h: 46, kind: 'peaks', col: '#5a4a6a', air: AIR, light: [-0.8, 0.2], lightCol: '#ffc8a0' });
}

/** The valley's walls closing in either side, and its floor of dust and stones. */
function valley(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: HOR, w: W, h: H - HOR }, '#a8826a', { vary: 0.5, cells: 5, warm: '#ffc890', cool: '#6a5a7a', grain: 0.3, seed: 21 });
  // the floor goes from the haze far off to its own colour near
  const g = ctx.createLinearGradient(0, HOR, 0, H);
  g.addColorStop(0, rgba('#e8b0a8', 0.32));
  g.addColorStop(0.35, rgba('#e8b0a8', 0));
  g.addColorStop(1, rgba('#2a1a20', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, HOR, W, H - HOR);
  // the dawn's long light across it from the left
  lightPool(ctx, 160, HOR + 30, 260, 40, '#ffd8a0', 0.25, 'screen');
  // the walls
  crag(ctx, r, [[-10, 40], [30, 60], [58, 100], [70, 140], [86, 176], [96, HOR + 10], [-10, HOR + 30]], { col: '#8a6a6a', light: [-0.4, -0.6], lightCol: '#ffc8a0', facet: 22, strata: 14, dip: 0.1, air: AIR, depth: 0.25 });
  crag(ctx, r, [[570, 40], [556, 70], [542, 110], [530, 150], [522, HOR + 8], [570, HOR + 30]], { col: '#7a5a6a', light: [-1, -0.2], lightCol: '#ffb890', facet: 22, strata: 14, dip: -0.1, air: AIR, depth: 0.25 });
  // stones over the floor: small far, bigger near, each with its shadow
  for (let i = 0; i < 70; i++) {
    const v = r() ** 1.6;
    const y = HOR + 6 + v * (H - HOR - 4);
    const x = r() * W;
    const s = 1.2 + v * 7 * (0.5 + r());
    if (x > 60 && x < 220 && y > LEDGE - 10) continue;
    groundShadow(ctx, x + s * 0.5, y + s * 0.3, s * 1.1, s * 0.35, 0.4, '#2a1a20');
    ctx.fillStyle = mix('#8a6a68', '#c8a088', r());
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffe0c0', 0.4);
    ctx.beginPath();
    ctx.ellipse(x - s * 0.3, y - s * 0.25, s * 0.45, s * 0.22, 0, 0, TAU);
    ctx.fill();
  }
  // tufts of dry grass
  ctx.strokeStyle = '#8a7a4a';
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const v = r() ** 1.3;
    const y = HOR + 10 + v * (H - HOR - 14);
    const x = r() * W;
    const h = 3 + v * 9;
    for (let j = -2; j <= 2; j++) {
      ctx.beginPath();
      ctx.moveTo(x + j, y);
      ctx.quadraticCurveTo(x + j * 1.5, y - h * 0.6, x + j * 2.6, y - h);
      ctx.stroke();
    }
  }
}

/** Tina's rock: a flat-topped boulder in the lower left, its top lit by the dawn, a few pebbles in a heap on it. */
function ledge(ctx: Ctx, r: R): void {
  groundShadow(ctx, 150, H - 4, 120, 10, 0.5, '#2a1a20');
  crag(ctx, r, [[40, H + 10], [46, LEDGE + 18], [62, LEDGE + 2], [110, LEDGE - 3], [176, LEDGE - 1], [214, LEDGE + 8], [232, LEDGE + 30], [240, H + 10]], { col: '#9a7a70', light: [-0.6, -1], lightCol: '#ffd0a0', facet: 18, strata: 10, dip: 0.05 });
  // its top, flat and lit
  ctx.fillStyle = rgba('#ffd8b0', 0.28);
  ctx.beginPath();
  ctx.ellipse(140, LEDGE + 1, 72, 5, 0, 0, TAU);
  ctx.fill();
  // a few big pebbles at the rock's foot, for scale
  for (const [x, y, sz] of [[246, 282, 8], [262, 290, 6], [30, 286, 9], [228, 268, 5], [500, 288, 9], [522, 280, 6], [470, 294, 5]] as const) {
    groundShadow(ctx, x + sz * 0.6, y + sz * 0.4, sz * 1.2, sz * 0.4, 0.5, '#2a1a20');
    stoneAt(ctx, x, y, sz);
  }
  // her pile of stones by her
  for (let i = 0; i < 6; i++) {
    const x = 184 + (i % 3) * 7 + (r() - 0.5) * 3;
    const y = LEDGE + 1 - Math.floor(i / 3) * 5;
    stoneAt(ctx, x, y, 4.2);
  }
}

function stoneAt(ctx: Ctx, x: number, y: number, s: number): void {
  const g = ctx.createRadialGradient(x - s * 0.4, y - s * 0.4, 0, x, y, s * 1.1);
  g.addColorStop(0, '#f3ead4');
  g.addColorStop(0.6, '#b0a090');
  g.addColorStop(1, '#5a4a48');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, s, s * 0.85, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2a1a20';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  valley(ctx, r);
  ledge(ctx, r);
}

// ——— the parts ———

/** The dawn on the giant: low gold from the left, the sky's rose over all of it, the cloud's pink rim on its right. */
const DAWN: FootLight = {
  key: { from: [-0.9, -0.2], lit: '#ffe0b0', shade: '#2a2448' },
  wash: '#f0e0e8',
  bounce: { col: '#d8a080', a: 0.25, h: 0.25 },
  rims: [
    { from: [-1, 0.1], col: '#ffc070', a: 0.95, w: 3.2 },
    { from: [1, -0.3], col: '#a8a0ff', a: 0.5, w: 2 },
  ],
};
const TINA_LIGHT: FootLight = { ...DAWN, rims: [{ from: [-1, 0], col: '#ffe0b0', a: 0.8, w: 1.5 }], fade: [262, 236] };

interface Parts {
  giant: LitFoot;
  giantCol: HTMLCanvasElement;
  tina: LitFoot;
  star: HTMLCanvasElement;
  /** A stone (stoneAt at radius 10) for the live draws: one image, no gradient a frame. */
  stone: HTMLCanvasElement;
  dust: HTMLCanvasElement;
}

/** A cartoon star of impact: five fat points, white-gold, inked. */
function starSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(40, 40);
  x.translate(20, 20);
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const rr = i % 2 ? 7 : 17;
    x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  x.closePath();
  const g = x.createRadialGradient(-3, -4, 0, 0, 0, 17);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#fff0a0');
  g.addColorStop(1, '#ffb030');
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = '#6a3a10';
  x.lineWidth = 2;
  x.stroke();
  return c;
}

function stoneSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(24, 22);
  stoneAt(x, 12, 11, 10);
  return c;
}

/** A stone from the sprite, radius `s`. */
function stoneLive(ctx: Ctx, P: Parts, x: number, y: number, s: number): void {
  const k = s / 10;
  ctx.drawImage(P.stone, x - 12 * k, y - 11 * k, 24 * k, 22 * k);
}

/** A puff of valley dust. */
function dustSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(64, 64);
  const g = x.createRadialGradient(28, 28, 2, 32, 32, 31);
  g.addColorStop(0, rgba('#f0d0b8', 0.85));
  g.addColorStop(0.5, rgba('#c8a090', 0.5));
  g.addColorStop(1, rgba('#8a6a70', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const giant = legTop(yield* litFootSteps(GIANT.id, pose({ curl: 0.1, wiggle: [0.1, -0.05, 0.05, -0.05, 0.1] }), GIANT.w, { leg: 40, light: DAWN, flip: true }));
  yield;
  const giantCol = legColumn(giant, { col: '#2a1a3a', a: 0.3 }, 60);
  yield;
  const tina = yield* litFootSteps(TINA.id, pose({ curl: 0.45, wiggle: [0.3, 0.1, 0.2, 0.1, 0.3] }), TINA.w, { leg: 40, light: TINA_LIGHT });
  yield;
  return (partsC.v = { giant, giantCol, tina, star: starSprite(), dust: dustSprite(), stone: stoneSprite() });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** Where the sling lets go: near the top of its whirl, the pouch going right, towards the giant. */
const REL = -1.35;
/** The sling's whirl: its angle, whether it's loaded, how fast it spins (0…1). It whirls from PICK1 on through the
 *  loop's wrap to WHIRL1, three turns, speeding up, and lets go at REL; between, it hangs slack. */
function slingAt(t: number): { ang: number; loaded: boolean; spin: number } {
  const span = LOOP - PICK1 + WHIRL1;
  const into = t < WHIRL1 ? t + LOOP - PICK1 : t >= PICK1 ? t - PICK1 : -1;
  if (into >= 0) {
    const k = into / span;
    return { ang: REL - 3 * TAU * (1 - k * k), loaded: true, spin: k };
  }
  const d = t - WHIRL1;
  // slack after the throw: swinging down and settling
  // its follow-through: flung up after the stone, falling back and swinging to rest
  const swing = 2.4 * Math.exp(-d * 1.8) * Math.cos(d * 3.2);
  return { ang: swing, loaded: t > PICK0 + (PICK1 - PICK0) * 0.6, spin: 0 };
}

/** The giant's hop: up, the leg lifting, two hops of pain, then stamping back down and standing sore. */
function giantAt(t: number): { lift: number; tilt: number; sq: number; ow: boolean; throb: number; shake: number } {
  if (t < HIT) return { lift: 0, tilt: 0, sq: 0, ow: false, throb: 0, shake: 0 };
  const d = t - HIT;
  if (t < HOP1) {
    const k = d / (HOP1 - HIT);
    const hops = Math.abs(Math.sin(k * Math.PI * 2));
    const lift = hops * 50 * (1 - k * 0.25);
    return { lift, tilt: Math.sin(k * Math.PI * 4) * 0.06, sq: lift < 4 ? 0.06 : -0.03, ow: true, throb: 1, shake: d < 0.15 ? (1 - d / 0.15) * 4 : 0 };
  }
  const k = sat((t - HOP1) / 1.6);
  return { lift: 0, tilt: 0, sq: t - HOP1 < 0.15 ? 0.05 * (1 - (t - HOP1) / 0.15) : 0, ow: false, throb: 1 - k, shake: 0 };
}

/** Where the stone is in flight (null when it isn't). */
function stoneAt2(t: number): [number, number] | null {
  if (t < WHIRL1 || t > HIT) return null;
  const k = (t - WHIRL1) / (HIT - WHIRL1);
  const sx = GRIP.x + Math.cos(REL) * SLING_R;
  const sy = GRIP.y + Math.sin(REL) * SLING_R * 0.9;
  return [lerp(sx, TOE.x, k), lerp(sy, TOE.y, k) - Math.sin(k * Math.PI) * 46];
}

function giantDraw(ctx: Ctx, P: Parts, t: number): void {
  const G = giantAt(t);
  const f = P.giant;
  const s = { tilt: G.tilt, sx: 1 + G.sq * 0.6, sy: 1 - G.sq, lift: G.lift };
  const x = GIANT.x + (G.shake ? Math.sin(t * 120) * G.shake : 0);
  // its shadow over the floor, long to the right from the low sun, shrinking and paling as it hops
  const up = sat(G.lift / 50);
  groundShadow(ctx, GIANT.x + 40, GIANT.y, GIANT.w * (0.62 - up * 0.16), 14 - up * 4, 0.6 - up * 0.3, '#2a1428', 1.6);
  drawLegColumn(ctx, f, P.giantCol, s, x, GIANT.y, GIANT.w, GIANT.y + 40);
  drawLitFoot(ctx, f, s, x, GIANT.y, GIANT.w);
  // the struck toe throbbing red, swelling
  if (G.throb > 0) {
    const pulse = 0.6 + 0.4 * Math.sin((t - HIT) * 14);
    const tx = TOE.x + (x - GIANT.x);
    const ty = TOE.y - G.lift;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    glowFast(ctx, tx, ty - 4, 26 * (0.8 + 0.2 * pulse), '#ff3030', 0.55 * G.throb);
    ctx.restore();
    glowFast(ctx, tx, ty - 6, 14, '#ff8060', 0.4 * G.throb * pulse);
  }
  // the howl: sweat flying off and pain lines round the foot while it hops
  if (G.ow) {
    const d = t - HIT;
    for (let i = 0; i < 6; i++) {
      const p = (d * 1.3 + i / 6) % 1;
      const side = i % 2 ? 1 : -1;
      const a = -Math.PI / 2 + side * (0.5 + hash(i) * 0.6);
      const rr = 70 + p * 60;
      const px = GIANT.x + Math.cos(a) * rr * 1.3;
      const py = GIANT.y - 90 - G.lift + Math.sin(a) * rr * 0.6 + p * p * 40;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = '#d8f0ff';
      ctx.strokeStyle = '#3a5a8a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.quadraticCurveTo(px + 4, py + 1, px, py + 3);
      ctx.quadraticCurveTo(px - 4, py + 1, px, py - 5);
      ctx.fill();
      ctx.stroke();
    }
    // pain lines: short jagged strokes jumping out either side
    ctx.globalAlpha = 0.9 * Math.min(1, (HOP1 - t) * 3);
    ctx.strokeStyle = '#fff4d0';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const sd of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const bx = GIANT.x + sd * (GIANT.w * 0.55 + 6);
        const by = GIANT.y - 70 - G.lift + j * 22 - 22;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + sd * 10, by - 4);
        ctx.lineTo(bx + sd * 7, by + 3);
        ctx.lineTo(bx + sd * 18, by);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
}

function impact(ctx: Ctx, P: Parts, t: number): void {
  const d = t - HIT;
  if (d < 0 || d > 1.5) return;
  const G = giantAt(t);
  const tx = TOE.x;
  const ty = TOE.y - G.lift;
  // the crack: a white flash
  if (d < 0.2) glowFast(ctx, TOE.x, TOE.y, 40, '#ffffff', 0.9 * (1 - d / 0.2));
  // a ring of stars flying out and round, then fading
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + d * 2.4;
    const rr = 20 + ease(sat(d / 0.35)) * 38;
    const s = 19 * (1 - sat((d - 0.9) / 0.5)) * (0.8 + 0.2 * Math.sin(d * 10 + i));
    if (s <= 0.5) continue;
    ctx.save();
    ctx.translate(tx + Math.cos(a) * rr, ty - 14 + Math.sin(a) * rr * 0.55);
    ctx.rotate(d * 5 + i);
    ctx.drawImage(P.star, -s, -s, s * 2, s * 2);
    ctx.restore();
  }
  // the stone bouncing off and away
  const bx = TOE.x - 40 * d;
  const by = TOE.y - 30 * d + 90 * d * d;
  if (by < H - 10) stoneLive(ctx, P, bx, by, 3.6);
}

/** Dust where the giant lands each hop. */
function dust(ctx: Ctx, P: Parts, t: number): void {
  const lands = [HIT + (HOP1 - HIT) * 0.5, HOP1];
  for (const [j, l] of lands.entries()) {
    const d = t - l;
    if (d < 0 || d > 1.1) continue;
    const k = d / 1.1;
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      const x = GIANT.x + side * (GIANT.w * 0.35 + k * 70 * (0.6 + hash(i + j * 9) * 0.6));
      const y = GIANT.y - 4 - k * 14 * hash(i + 3);
      const s = 12 + k * 26;
      ctx.globalAlpha = 0.55 * (1 - k);
      ctx.drawImage(P.dust, x - s, y - s, s * 2, s * 2);
    }
  }
  ctx.globalAlpha = 1;
}

/** Tina and her sling: the cord from her toes to the pouch, whirling. */
function tinaDraw(ctx: Ctx, P: Parts, t: number): void {
  const S = slingAt(t);
  // she leans into the whirl, rocking with it; bobs as she picks up the next stone
  const pick = t > PICK0 && t < PICK1 ? Math.sin(((t - PICK0) / (PICK1 - PICK0)) * Math.PI) : 0;
  const up = (6 + 8 * S.spin + Math.abs(Math.sin(S.ang)) * 3) * Math.min(1, S.spin * 4);
  const lean = t < WHIRL1 ? -0.12 * ease(sat((t - (WHIRL1 - 0.7)) / 0.5)) : t < WHIRL1 + 0.5 ? 0.12 * Math.sin(((t - WHIRL1) / 0.5) * Math.PI) : 0;
  const s = { tilt: Math.sin(S.ang) * 0.04 * S.spin + lean, sx: 1, sy: 1 - pick * 0.1, lift: (up * 220) / TINA.w };
  groundShadow(ctx, TINA.x + 4, LEDGE + 2, TINA.w * 0.5, 4, 0.55, '#2a1420');
  drawLitFoot(ctx, P.tina, s, TINA.x, TINA.y, TINA.w);
  // the sling: a cord from the toes' grip out to the pouch
  const gx = GRIP.x;
  const gy = GRIP.y - up;
  let px: number;
  let py: number;
  if (S.spin > 0) {
    px = gx + Math.cos(S.ang) * SLING_R;
    py = gy + Math.sin(S.ang) * SLING_R * 0.9;
  } else {
    // hanging, swinging slack
    px = gx + Math.sin(S.ang) * 22;
    py = gy + Math.cos(S.ang) * 22;
  }
  // its whirl: a faint disc where the pouch sweeps, and a pale arc behind the pouch
  if (S.spin > 0.2) {
    ctx.fillStyle = rgba('#fff0d8', 0.16 * sat((S.spin - 0.2) * 2));
    ctx.beginPath();
    ctx.ellipse(gx, gy, SLING_R + 6, SLING_R * 0.9 + 6, 0, 0, TAU);
    ctx.fill();
  }
  if (S.spin > 0.5) {
    ctx.strokeStyle = rgba('#fff0d8', 0.7 * sat(S.spin - 0.5));
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(gx, gy, SLING_R, SLING_R * 0.9, 0, S.ang - 1.2 - S.spin, S.ang);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3a2010';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.quadraticCurveTo((gx + px) / 2, (gy + py) / 2 + 3, px, py);
  ctx.stroke();
  ctx.strokeStyle = '#f0d4a8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.quadraticCurveTo((gx + px) / 2, (gy + py) / 2 + 3, px, py);
  ctx.stroke();
  // the pouch, and the stone in it
  ctx.fillStyle = '#9a6a3a';
  ctx.strokeStyle = '#3a2010';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(px, py, 13, 9, S.ang, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (S.loaded) stoneLive(ctx, P, px, py - 1, 6);
}

function flight(ctx: Ctx, P: Parts, t: number): void {
  const p = stoneAt2(t);
  if (!p) return;
  const k = (t - WHIRL1) / (HIT - WHIRL1);
  // its streak behind it: a line along its arc fading back towards the sling, and glints along it
  const sx0 = GRIP.x + Math.cos(REL) * SLING_R;
  const sy0 = GRIP.y + Math.sin(REL) * SLING_R * 0.9;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const k0 = Math.max(0, k - (i + 1) * 0.05);
    const k1 = Math.max(0, k - i * 0.05);
    const at = (kk: number): [number, number] => [lerp(sx0, TOE.x, kk), lerp(sy0, TOE.y, kk) - Math.sin(kk * Math.PI) * 46];
    const [x0, y0] = at(k0);
    const [x1, y1] = at(k1);
    ctx.strokeStyle = rgba('#ffffff', 0.95 * (1 - i / 10));
    ctx.lineWidth = 7.5 * (1 - i / 12);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  for (let i = 1; i <= 6; i++) {
    const kk = Math.max(0, k - i * 0.04);
    const sx = GRIP.x + Math.cos(REL) * SLING_R;
    const sy = GRIP.y + Math.sin(REL) * SLING_R * 0.9;
    const x = lerp(sx, TOE.x, kk);
    const y = lerp(sy, TOE.y, kk) - Math.sin(kk * Math.PI) * 46;
    glowFast(ctx, x, y, 9 - i * 0.8, '#fff4d8', 0.6 - i * 0.08);
  }
  stoneLive(ctx, P, p[0], p[1], 6.5);
}

/** The valley's breeze: motes of dust drifting across the low sun, catching it. */
function motes(ctx: Ctx, t: number): void {
  for (let i = 0; i < 14; i++) {
    const p = (t / LOOP + hash(i)) % 1;
    const x = ((hash(i + 20) * W + p * W * (1 + (i % 2))) % (W + 40)) - 20;
    const y = HOR - 10 + hash(i + 40) * 70 + Math.sin(p * TAU * 2 + i) * 6;
    glowFast(ctx, x, y, 2.6, '#fff0c8', 0.55 * Math.sin(p * Math.PI));
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  motes(ctx, t);
  dust(ctx, P, t);
  giantDraw(ctx, P, t);
  impact(ctx, P, t);
  tinaDraw(ctx, P, t);
  flight(ctx, P, t);
}

export const BOSSBANE_CARD: CardSceneSpec = {
  id: 'bossbane',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 170, r: 130 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e8', 0.04, { warm: '#ffc090', cool: '#7a7ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.25, '#1a1020', 0.55),
};

registerCardScene(BOSSBANE_CARD, (k) => {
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
      scene(ctx, partsAt(), t);
    },
  };
});
