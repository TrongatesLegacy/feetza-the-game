// Do Not Disturb's card (Rare: a still and one idle beat; the pilot's re-pitch DD4, the tent: a pup tent at night in a
// pine wood glowing from its lantern, DO NOT DISTURB on its flap, a sleeping foot's toes poking out; painted in Rare
// batch 11, 2026-12-15; finished in Rare batch 16 under the Epic feet bar, the bag and foot raised into the middle
// band). The card turns events off for a little more damage and coin, so nothing gets in: a pup tent
// pitched among the pines, its canvas glowing amber from the lantern hung inside, DO NOT DISTURB stencilled big across its
// door, and from under the door's hem a sleeper's toes poking out into the night. Past it, small against the blue wood,
// the events tiptoe by unheeded: a golden seagull and a pizza-box mimic. Every few seconds the sleeper snores: a puff and
// its Zs flare over the vent, the glow breathes, the toes twitch, and the passers freeze on tiptoe and creep on.
//
// Lit with the kit's lighting pass (keyLight): the lantern inside is the light, amber; the canvas is its lamp shade, so
// the tent is the brightest and biggest form, and the wood falls away from it into a blue night with the moon as a cool
// fill. The canvas is shaded pixel by pixel as a lit translucent fabric: brightest round the lantern, its seams and
// folds (sagging from the poles to the pegs) dark where the cloth doubles, the stencil's paint blocking the light so
// the letters stand dark against the glow, its hem and the side panel's far end falling into shade, the moon on its
// outside. The toes are the game's Barefoot Bob, front-on, lit from above and in front by the door's glow, rimmed cool
// by the moon, painted on their own canvas with creases and a glint on each toe, a hard cool terminator down the far
// side (the kit's `terminatorOn`), seated on the needles under a padded roll of the bag's quilt.
//
// Far to near: the sky and the wood, the ground, the tent and its ropes, the bag, the passers' shadows, the snore (all
// still); the gull and the mimic (a sprite); the foot (a sprite). Live: the snore (the puff and its Zs, the glow's
// breath; top), the toes' twitch and the passers' freeze. No module caches: everything is painted once into the still
// and the two sprites.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, type RareAmbient, bump, rareLive } from '../../art/scene/rare';
import { pose, pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The tent: its front's apex and base corners, and the back end of its ridge and its far base corner (card units). */
const T = { ax: 238, ay: 48, lx: 104, rx: 372, by: 240, bx: 446, bay: 220, rax: 330, ray: 66 };
/** The lantern inside, hung under the ridge. */
const LAMP = { x: 246, y: 88 };
/** The sleeper's foot: its sole's contact on the needles in front of the bag's mouth, its width, a slump to one side
 *  (radians). */
const FOOT = { x: 236, y: 250, w: 142, tilt: -0.04 };
/** The door's hem at x: along the tent's foot, rolled up in an arch over the sleeping bag where the foot pokes out. */
const hemY = (x: number): number => T.by - 60 * Math.exp(-(((x - FOOT.x + 4) / 92) ** 4));
/** The one light: the lantern in the tent, amber; the night a deep blue, the shade a moonlit blue. */
const L = keyLight({ x: LAMP.x, y: LAMP.y, col: '#ffa63a', reach: 250, dark: '#050a18', fill: '#2c4274', hot: '#fff2cc', rimCol: '#ffd390' });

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
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel at up to 2 texels a unit: `px(x, y, out)` fills out with 0…255 and returns the alpha. */
function raster(ctx: Ctx, x0: number, y0: number, w: number, h: number, px: (x: number, y: number, out: RGB) => number): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const cw = Math.ceil(w * k);
  const chh = Math.ceil(h * k);
  const [cv, cg] = makeCanvas(cw, chh);
  const img = cg.createImageData(cw, chh);
  const d = img.data;
  const rgb: RGB = [0, 0, 0];
  for (let j = 0; j < chh; j++) {
    for (let i = 0; i < cw; i++) {
      const a = px(x0 + (i + 0.5) / k, y0 + (j + 0.5) / k, rgb);
      if (a <= 0) continue;
      const q = (j * cw + i) * 4;
      d[q] = tone(rgb[0]);
      d[q + 1] = tone(rgb[1]);
      d[q + 2] = tone(rgb[2]);
      d[q + 3] = Math.min(1, a) * 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, x0, y0, cw / k, chh / k);
  cv.width = cv.height = 0;
}

// ——— the night wood ———

/** The moon behind the pines, up and right: the cool fill. */
const MOON = { x: 486, y: 46, r: 15 };

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 210);
  g.addColorStop(0, '#060c22');
  g.addColorStop(0.6, '#10224a');
  g.addColorStop(1, '#1c3462');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 210);
  for (let i = 0; i < 70; i++) {
    const x = hash(i, 3) * W;
    const y = hash(i, 4) * 150;
    ctx.fillStyle = rgba('#e0ecff', (0.25 + hash(i, 5) * 0.6) * (1 - y / 170));
    ctx.fillRect(x, y, 1.1, 1.1);
  }
  glowAt(ctx, MOON.x, MOON.y, 120, '#6a8ae0', 0.3);
  const mg = ctx.createRadialGradient(MOON.x - 4, MOON.y - 4, 2, MOON.x, MOON.y, MOON.r);
  mg.addColorStop(0, '#fbfcff');
  mg.addColorStop(1, '#c4d2f4');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#9aaad8', 0.35);
  for (const [dx, dy, r] of [
    [-4, 3, 3.5],
    [5, -3, 2.4],
    [2, 7, 1.8],
  ] as const) {
    ctx.beginPath();
    ctx.arc(MOON.x + dx, MOON.y + dy, r, 0, TAU);
    ctx.fill();
  }
}

/** A pine: a trunk with its bark, and tiers of drooping boughs; `far` 0 near … 1 far (bluer, flatter, smaller). */
function pine(ctx: Ctx, x: number, base: number, h: number, w: number, far: number, seed: number): void {
  const bark = mix('#2a2430', '#22345a', far);
  const tw = w * 0.11;
  // the trunk, its moonlit right side and its lamp-lit side towards the tent
  const towardsTent = x < LAMP.x ? 1 : -1;
  const tg = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
  tg.addColorStop(0, towardsTent < 0 ? mix(bark, '#ffa040', 0.35 * (1 - far)) : mix(bark, '#000000', 0.3));
  tg.addColorStop(0.5, bark);
  tg.addColorStop(1, towardsTent > 0 ? mix(bark, '#ffa040', 0.35 * (1 - far)) : mix(bark, '#7a9ae0', 0.3));
  ctx.fillStyle = tg;
  ctx.fillRect(x - tw, base - h * 0.55, tw * 2, h * 0.55 + 2);
  // bark ridges
  ctx.strokeStyle = rgba('#000000', 0.25 * (1 - far));
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) {
    const bx = x - tw + (i + 0.5) * ((tw * 2) / 5);
    ctx.beginPath();
    ctx.moveTo(bx, base);
    for (let y = base; y > base - h * 0.55; y -= 6) ctx.lineTo(bx + (vnoise(i * 3 + seed, y * 0.1) - 0.5) * 2, y);
    ctx.stroke();
  }
  // the boughs: tiers of drooping fans from the top down, wider below
  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1);
    const ty = base - h + u * h * 0.78;
    const bw = w * (0.18 + u * 0.82) * 0.5;
    const col = mix(mix('#0c1a24', '#1a2c50', far), '#000000', 0.1 * (1 - u));
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, ty - 10);
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const px = x - bw + s * bw * 2;
      const droop = Math.sin(s * Math.PI) * -4 + 12 + Math.abs(s - 0.5) * 14;
      const jag = (hash(t * 17 + i, seed) - 0.5) * 6;
      ctx.lineTo(px, ty + droop + jag);
    }
    ctx.closePath();
    ctx.fill();
    // the moon catching the top of each tier on its right, the lamp on the side towards the tent
    ctx.strokeStyle = rgba('#8aa8e8', 0.35 * (1 - far * 0.4));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 2, ty - 9);
    ctx.lineTo(x + bw * 0.9, ty + 10);
    ctx.stroke();
    if (far < 0.5) {
      ctx.strokeStyle = rgba('#ffa850', 0.5 * (1 - far));
      ctx.beginPath();
      if (towardsTent > 0) {
        ctx.moveTo(x + bw * 0.3, ty + 8);
        ctx.lineTo(x + bw * 0.95, ty + 14);
      } else {
        ctx.moveTo(x - bw * 0.3, ty + 8);
        ctx.lineTo(x - bw * 0.95, ty + 14);
      }
      ctx.stroke();
    }
  }
}

function wood(ctx: Ctx): void {
  // the far wood: a dark blue band of pines with mist at their feet
  for (let i = 0; i < 14; i++) {
    const x = (i / 13) * W + (hash(i, 40) - 0.5) * 30;
    pine(ctx, x, 214, 120 + hash(i, 41) * 50, 46 + hash(i, 42) * 20, 0.85, i + 50);
  }
  const mist = ctx.createLinearGradient(0, 170, 0, 222);
  mist.addColorStop(0, rgba('#3a5890', 0));
  mist.addColorStop(1, rgba('#3a5890', 0.5));
  ctx.fillStyle = mist;
  ctx.fillRect(0, 170, W, 52);
  // nearer pines, only a few: one either side of the tent's back, one behind the passers
  pine(ctx, 412, 222, 200, 90, 0.45, 3);
  pine(ctx, 30, 262, 300, 130, 0.12, 5);
  pine(ctx, 540, 226, 230, 110, 0.35, 4);
}

// ——— the ground ———

function ground(ctx: Ctx): void {
  raster(ctx, 0, 206, W, H - 206, (x, y, out) => {
    // the forest floor: needles, moss, a path of beaten earth towards the right
    const z = (y - 206) / (H - 206);
    const n = fbm(x * 0.06 / (0.3 + z), y * 0.2);
    const needles = vnoise(x * 0.9, y * 1.6) * 0.6 + vnoise(x * 1.7 + 3, y * 3.1) * 0.4;
    const path = Math.exp(-(((y - 222 - (x - 440) * 0.06) / 9) ** 2)) * smooth(360, 420, x);
    let r = 20 + n * 18 + needles * 12;
    let g = 26 + n * 18 + needles * 9;
    let b = 46 + n * 16;
    r = r * (1 - path * 0.4) + 52 * path * 0.4;
    g = g * (1 - path * 0.4) + 52 * path * 0.4;
    b = b * (1 - path * 0.4) + 70 * path * 0.4;
    // the moon's sheen on the far ground
    const moon = (1 - z) * 0.25;
    // the tent's light spilling onto the needles in front of it and round its foot
    const dl = Math.hypot((x - T.ax) / 1.7, (y - T.by) * 1.4);
    const lamp = 1.15 / (1 + (dl / 56) ** 2.2);
    const tex = 0.55 + needles * 0.7;
    r *= 0.8;
    g *= 0.82;
    out[0] = r + 20 * moon + 255 * lamp * tex * 0.75;
    out[1] = g + 30 * moon + 140 * lamp * tex * 0.75;
    out[2] = b + 50 * moon + 50 * lamp * tex * 0.75;
    return 1;
  });
  // pine cones and roots on the floor, lamp-lit on the sides towards the tent
  for (let i = 0; i < 9; i++) {
    const x = 30 + hash(i, 70) * 500;
    const y = 238 + hash(i, 71) * 56;
    if (x > T.lx - 10 && x < T.bx + 10 && y < T.by + 6) continue;
    const s = 3 + hash(i, 72) * 2.5;
    const lit = Math.exp(-((Math.hypot(x - LAMP.x, y - T.by) / 180) ** 2));
    ctx.fillStyle = rgba('#05080e', 0.6);
    ctx.beginPath();
    ctx.ellipse(x + 1.5, y + s * 0.7, s * 1.5, s * 0.45, 0, 0, TAU);
    ctx.fill();
    const cg = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
    cg.addColorStop(0, mix('#4a3428', '#ffb060', lit * 0.7));
    cg.addColorStop(1, '#140c10');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.3, s * 0.8, hash(i, 73), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#0a0608', 0.7);
    ctx.lineWidth = 0.5;
    for (let j = -1; j <= 1; j++) {
      ctx.beginPath();
      ctx.moveTo(x + j * s * 0.5 - s * 0.4, y - s * 0.5);
      ctx.lineTo(x + j * s * 0.5 + s * 0.3, y + s * 0.6);
      ctx.stroke();
    }
  }
}

// ——— the passers ———

/** The Golden Seagull on tiptoe, small, as the game draws it: a white body and head, a grey folded wing with a black
 *  tip, a grey tail with a black band, a yellow-orange beak with its red spot and the golden crust clamped in it, pink
 *  legs; the tent's glow gilding its breast and face, the moon on its back. `x, y` its feet, `s` its height; it faces
 *  left, sneaking past the tent. */
function gull(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 40, s / 40);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#141824';
  // legs: long, pink, one on the tips of its toes, one lifted mid-step
  ctx.strokeStyle = '#e8907a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-1, -15);
  ctx.lineTo(-2, -6);
  ctx.lineTo(-4, 0);
  ctx.moveTo(4, -15);
  ctx.lineTo(9, -9);
  ctx.lineTo(7, -5);
  ctx.stroke();
  // the tail: grey, a black band at its end
  const tail = new Path2D();
  tail.moveTo(14, -20);
  tail.lineTo(26, -24);
  tail.lineTo(25, -18);
  tail.lineTo(12, -16);
  tail.closePath();
  ctx.fillStyle = '#c8d0dc';
  ctx.fill(tail);
  ctx.fillStyle = '#20242c';
  ctx.fillRect(22, -24, 4, 7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke(tail);
  // the body: a long teardrop, breast forward, white
  const body = new Path2D();
  body.moveTo(-14, -26);
  body.bezierCurveTo(-14, -16, -2, -12, 8, -15);
  body.lineTo(18, -20);
  body.bezierCurveTo(12, -26, 2, -31, -8, -31);
  body.closePath();
  const bg = ctx.createLinearGradient(-16, -32, 6, -12);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.55, '#e8ecf4');
  bg.addColorStop(1, '#8a94b0');
  ctx.fillStyle = bg;
  ctx.fill(body);
  ctx.stroke(body);
  // the folded wing: a long grey blade along its back, its black tip with a white spot past the tail
  const wing = new Path2D();
  wing.moveTo(-6, -27);
  wing.bezierCurveTo(4, -31, 16, -28, 29, -24);
  wing.lineTo(14, -19);
  wing.bezierCurveTo(6, -19, -2, -21, -6, -27);
  wing.closePath();
  const wg = ctx.createLinearGradient(0, -31, 0, -19);
  wg.addColorStop(0, '#b8c4d8');
  wg.addColorStop(1, '#6a7690');
  ctx.fillStyle = wg;
  ctx.fill(wing);
  ctx.save();
  ctx.clip(wing);
  ctx.fillStyle = '#1a1c24';
  ctx.fillRect(19, -32, 12, 14);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(25.5, -24.6, 0.9, 0, TAU);
  ctx.fill();
  // the feathers' edges along its trailing edge
  ctx.strokeStyle = rgba('#40485c', 0.6);
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0 + i * 4.5, -20.5 - i * 0.2);
    ctx.lineTo(3 + i * 4.5, -24 - i * 0.4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke(wing);
  // the head, tucked low, white; the beak with its red spot, the golden crust clamped in it; a crafty eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-14, -31, 5.5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffc23a';
  ctx.beginPath();
  ctx.moveTo(-18.5, -31);
  ctx.lineTo(-27, -29.5);
  ctx.quadraticCurveTo(-28, -27.5, -26, -27.2);
  ctx.lineTo(-18.5, -28.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e03020';
  ctx.beginPath();
  ctx.arc(-23.5, -28.2, 0.9, 0, TAU);
  ctx.fill();
  // the golden crust: a curved wedge of crust, gold, in its beak
  const cg = ctx.createLinearGradient(-30, -33, -24, -24);
  cg.addColorStop(0, '#fff2a0');
  cg.addColorStop(0.5, '#ffc030');
  cg.addColorStop(1, '#a8600c');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-26, -33);
  ctx.quadraticCurveTo(-32, -30, -29, -24);
  ctx.lineTo(-25.5, -25);
  ctx.quadraticCurveTo(-27.5, -29, -23.5, -31);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-13, -32.5, 1.2, 0, TAU);
  ctx.fill();
  // the tent's glow gilding its breast and face, the moon along its back
  ctx.strokeStyle = rgba('#ffd27a', 0.95);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-14, -31, 6.3, Math.PI * 0.7, Math.PI * 1.25);
  ctx.moveTo(-14.6, -24);
  ctx.bezierCurveTo(-13, -17, -6, -14, 0, -14);
  ctx.stroke();
  ctx.strokeStyle = rgba('#c8d8ff', 0.7);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-6, -28.5);
  ctx.bezierCurveTo(4, -32.5, 16, -29.5, 28, -25.5);
  ctx.stroke();
  ctx.restore();
}

/** The mimic: a cardboard pizza box on tiptoe, side on, its lid gaping on big teeth (the gap see-through, a tongue
 *  lolling from the hinge), yellow eyes in its lid's edge, small; the moon on its lid, the tent's glow along its left
 *  side. */
function mimic(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 30, s / 30);
  ctx.lineJoin = 'round';
  // legs: little legs on tiptoe, one lifted mid-step
  ctx.strokeStyle = '#8a6a48';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -9);
  ctx.lineTo(-12, -1);
  ctx.moveTo(9, -9);
  ctx.lineTo(12, -4);
  ctx.lineTo(15, -3.5);
  ctx.stroke();
  // the box's base: its front face, cream card in the blue night
  const INK = '#1a1018';
  ctx.fillStyle = '#cfc4ac';
  ctx.beginPath();
  ctx.rect(-17, -19, 34, 10);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // the mouth, seen side on: see-through. A box's gape is open at the side (the lid has no side flaps), so between the
  // base's rim and the lid the night shows through; only the near edges are drawn: a gum along each, their teeth, and a
  // little throat back in the hinge's corner, the tongue lolling out of it over the base's rim.
  const GAPE = 0.42;
  const HX = -17;
  const HY = -19;
  const lidAt = (u: number): [number, number] => [HX + u * Math.cos(-GAPE), HY + u * Math.sin(-GAPE)];
  // the throat: a dark wedge only in the hinge's corner, fading out a few units along
  const thr = ctx.createLinearGradient(HX, HY, HX + 11, HY);
  thr.addColorStop(0, rgba('#16060a', 0.95));
  thr.addColorStop(0.55, rgba('#3a0c14', 0.75));
  thr.addColorStop(1, rgba('#3a0c14', 0));
  ctx.fillStyle = thr;
  ctx.beginPath();
  ctx.moveTo(HX, HY);
  ctx.lineTo(HX + 11, HY);
  ctx.lineTo(...lidAt(11.8));
  ctx.closePath();
  ctx.fill();
  // the base's gum: a dark-red strip along the inside of its near rim, the teeth standing on it
  ctx.fillStyle = '#8a2232';
  ctx.fillRect(-15.5, -20.2, 32, 1.3);
  ctx.fillStyle = '#fffaf0';
  for (let i = 0; i < 6; i++) {
    const tx = -15 + i * 5.4;
    ctx.beginPath();
    ctx.moveTo(tx, -19.6);
    ctx.lineTo(tx + 2.4, -23.9);
    ctx.lineTo(tx + 4.6, -19.6);
    ctx.fill();
  }
  // (the teeth inked faintly on their shade side, so they read against the sky)
  ctx.strokeStyle = rgba(INK, 0.55);
  ctx.lineWidth = 0.5;
  for (let i = 0; i < 6; i++) {
    const tx = -15 + i * 5.4;
    ctx.beginPath();
    ctx.moveTo(tx + 2.4, -23.9);
    ctx.lineTo(tx + 4.6, -19.6);
    ctx.stroke();
  }
  // the tongue: out of the throat, over the near rim and its teeth, lolling down the box's front
  ctx.fillStyle = '#e04a5a';
  ctx.beginPath();
  ctx.moveTo(HX + 1.5, HY - 1.4);
  ctx.quadraticCurveTo(HX + 6, HY - 2.6, HX + 9.4, HY - 0.6);
  ctx.quadraticCurveTo(HX + 11.4, HY + 1.6, HX + 11.2, HY + 4.4);
  ctx.quadraticCurveTo(HX + 10.4, HY + 6.4, HX + 8.6, HY + 5.4);
  ctx.quadraticCurveTo(HX + 8.2, HY + 2, HX + 6.4, HY + 0.2);
  ctx.quadraticCurveTo(HX + 4, HY - 0.6, HX + 1.5, HY - 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#7a1626', 0.9);
  ctx.lineWidth = 0.6;
  ctx.stroke();
  // its groove and the moon's sheen on its curl
  ctx.strokeStyle = rgba('#a82a3c', 0.9);
  ctx.beginPath();
  ctx.moveTo(HX + 8.2, HY + 0.6);
  ctx.quadraticCurveTo(HX + 9.6, HY + 2.4, HX + 9.9, HY + 4.6);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb0b8', 0.75);
  ctx.beginPath();
  ctx.moveTo(HX + 4, HY - 1.6);
  ctx.quadraticCurveTo(HX + 7.5, HY - 2.2, HX + 9.6, HY - 0.2);
  ctx.stroke();
  // the lid, gaping: a slab tilted up from the back, its top lit by the moon, a red logo on it
  ctx.save();
  ctx.translate(HX, HY);
  ctx.rotate(-GAPE);
  ctx.fillStyle = '#e4dac4';
  ctx.beginPath();
  ctx.rect(0, -4, 36, 4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the lid's gum along its underside, and its teeth hanging from it
  ctx.fillStyle = '#8a2232';
  ctx.fillRect(2, 0, 33, 1.2);
  ctx.fillStyle = '#fffaf0';
  for (let i = 0; i < 6; i++) {
    const tx = 3 + i * 5.4;
    ctx.beginPath();
    ctx.moveTo(tx, 0.8);
    ctx.lineTo(tx + 2.4, 5);
    ctx.lineTo(tx + 4.6, 0.8);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(INK, 0.55);
  ctx.lineWidth = 0.5;
  for (let i = 0; i < 6; i++) {
    const tx = 3 + i * 5.4;
    ctx.beginPath();
    ctx.moveTo(tx + 2.4, 5);
    ctx.lineTo(tx + 4.6, 0.8);
    ctx.stroke();
  }
  ctx.fillStyle = '#e04030';
  ctx.beginPath();
  ctx.arc(18, -2, 2.8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd060';
  ctx.fillRect(10, -3.2, 3, 1.4);
  ctx.fillRect(23, -3.2, 3, 1.4);
  // its eyes: two yellow eyes set in the lid's edge near its front, glinting, under heavy brows (with the mouth
  // see-through, the eyes live on the lid, as a chest mimic's do)
  for (const ex of [28.6, 33.4]) {
    ctx.fillStyle = '#16060a';
    ctx.beginPath();
    ctx.ellipse(ex, -2.1, 2.4, 2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe070';
    ctx.beginPath();
    ctx.arc(ex, -2, 1.7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1018';
    ctx.fillRect(ex - 0.35, -3.2, 0.7, 2.4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(ex - 2.4, -4.6);
    ctx.lineTo(ex + 2.3, -3.6);
    ctx.stroke();
  }
  ctx.restore();
  // the tent's glow along its left side
  ctx.strokeStyle = rgba('#ffb060', 0.85);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-17.5, -9);
  ctx.lineTo(-17.5, -19);
  ctx.stroke();
  ctx.restore();
}

/** Where the passers' feet are: in front of the tent's lit side, inside the shop's crops, a gap between them. */
const PASS = { gull: [356, 258] as const, mimic: [440, 263] as const };

/** The events tiptoeing past behind the tent, ignored: their shadows, their dotted tracks, a sneaking mark. */
function passers(ctx: Ctx): void {
  for (const [x, y, rx] of [
    [PASS.gull[0], PASS.gull[1], 21],
    [PASS.mimic[0], PASS.mimic[1], 23],
  ] as const) {
    ctx.fillStyle = rgba('#03060e', 0.85);
    ctx.beginPath();
    ctx.ellipse(x, y + 0.5, rx, 3, 0, 0, TAU);
    ctx.fill();
  }
  // tiptoe marks: little dots of their tracks behind them
  ctx.fillStyle = rgba('#8aa0d0', 0.45);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(PASS.mimic[0] + 22 + i * 9, PASS.mimic[1] + (i % 2) * 2, 1, 0, TAU);
    ctx.fill();
  }
}

/** The gull's height (card units) and where its golden crust sits in its own frame (`gull`'s 40-unit drawing). */
const GULL_H = 60;
const CRUST: [number, number] = [-28, -29];

/** The passers' sprite box (card units): the gull, the mimic and the hush over them. */
const PASS_BOX = { x: 294, y: 184, w: 182, h: 84 };

/** The passers themselves (a sprite: they freeze on tiptoe when the sleeper stirs), a hush over them. */
function passersUp(ctx: Ctx): void {
  gull(ctx, PASS.gull[0], PASS.gull[1], GULL_H);
  // its golden crust catching the tent's glow
  glowAt(ctx, PASS.gull[0] + CRUST[0] * (GULL_H / 40), PASS.gull[1] + CRUST[1] * (GULL_H / 40), 13, '#ffd040', 0.95);
  mimic(ctx, PASS.mimic[0], PASS.mimic[1], 53);
  // a hush: tiny tiptoe strokes over them
  ctx.strokeStyle = rgba('#c8d8ff', 0.55);
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  for (const [x, y] of [
    [PASS.gull[0], PASS.gull[1] - 64],
    [PASS.mimic[0] + 2, PASS.mimic[1] - 52],
  ] as const) {
    for (const d of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(x + d, y);
      ctx.lineTo(x + d * 1.3, y - 4);
      ctx.stroke();
    }
  }
}

// ——— the tent ———

/** The front panel's edges at height y: its left and right x. */
const frontAt = (y: number): [number, number] => {
  const u = (y - T.ay) / (T.by - T.ay);
  return [T.ax + (T.lx - T.ax) * u, T.ax + (T.rx - T.ax) * u];
};

/** The stencil's letters as a mask (card units, 2 texels a unit): DO NOT over DISTURB across the door. */
function stencil(): { data: Uint8ClampedArray; w: number; h: number } {
  const k = 2;
  const [c, x] = makeCanvas(W * k, H * k);
  x.scale(k, k);
  x.fillStyle = '#000';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '800 27px Fredoka, sans-serif';
  x.save();
  x.translate(T.ax - 1, 123);
  x.rotate(-0.02);
  x.fillText('DO NOT', 0, 0);
  x.restore();
  x.font = '800 30px Fredoka, sans-serif';
  x.save();
  x.translate(T.ax + 2, 147);
  x.rotate(0.015);
  x.scale(1.05, 1);
  x.fillText('DISTURB', 0, 0);
  x.restore();
  // the stencil's bridges: thin gaps across each letter
  x.globalCompositeOperation = 'destination-out';
  x.fillRect(0, 122.5, W, 1.2);
  x.fillRect(0, 146.5, W, 1.3);
  const data = x.getImageData(0, 0, W * k, H * k).data;
  c.width = c.height = 0;
  return { data, w: W * k, h: H * k };
}

/** The canvas's glow at a point (0…~1.3): the lantern behind it, through the cloth. */
function glowOf(x: number, y: number, side: boolean): number {
  const d = Math.hypot(x - LAMP.x, (y - LAMP.y) * 1.1);
  const g = 1.35 / (1 + (d / (side ? 70 : 95)) ** 1.8);
  return g * (side ? 0.9 : 1);
}

/** The tent: its side panel running back to the right, its front with the door, both glowing from inside; seams,
 *  folds, the stencil, the hem's shade, the moon on the outside of the cloth. */
function tent(ctx: Ctx): void {
  const S = stencil();
  // the shadow of the tent on the ground, thrown forward a little by the moon behind it
  ctx.fillStyle = rgba('#02040a', 0.6);
  ctx.beginPath();
  ctx.moveTo(T.lx - 8, T.by + 3);
  ctx.lineTo(T.rx + 6, T.by + 4);
  ctx.lineTo(T.bx + 10, T.bay + 3);
  ctx.lineTo(T.bx - 30, T.bay - 2);
  ctx.closePath();
  ctx.fill();
  // the side panel: a quad from the front's right edge back to the far corner
  raster(ctx, T.ax, T.ay - 2, T.bx - T.ax + 2, T.by - T.ay + 4, (x, y, out) => {
    // inside the quad (front-right edge, ridge, back edge, base)?
    const ridgeY = T.ay + ((x - T.ax) / (T.rax - T.ax)) * (T.ray - T.ay);
    const baseY = T.by + ((x - T.rx) / (T.bx - T.rx)) * (T.bay - T.by);
    const [, fr] = frontAt(y);
    if (x < fr || y < ridgeY || y > baseY) return 0;
    const backX = T.rax + ((y - T.ray) / (T.bay - T.ray)) * (T.bx - T.rax);
    if (x > backX) return 0;
    // across the panel (0 at the front edge … 1 at the back), down it (0 ridge … 1 base)
    const u = sat((x - fr) / Math.max(1, backX - fr));
    const v = sat((y - ridgeY) / Math.max(1, baseY - ridgeY));
    // folds: the cloth sagging between the poles, diagonals from the corners, and the seams down it
    const sag = Math.sin(u * Math.PI) * 0.5;
    const fold = 0.5 + 0.5 * Math.sin((u * 3 + v * 0.8) * TAU * 0.5 + fbm(u * 3, v * 3) * 2);
    const seam = Math.abs((u * 3) % 1 - 0.5) < 0.02 ? 1 : 0;
    const weave = 1 + (vnoise(x * 0.5, y * 0.5) - 0.5) * 0.12 + (vnoise(x * 3, y * 0.4) - 0.5) * 0.05;
    let gl = glowOf(x, y, true) * (0.55 + 0.45 * fold) * (1 - v * 0.35) * (1 - seam * 0.4) * weave;
    // the hem at its foot, doubled cloth: darker
    gl *= 1 - smooth(0.86, 0.97, v) * 0.55;
    // the moon on the outside of the cloth from behind and above right
    const moon = (1 - v) * 0.12 + sag * 0.04;
    out[0] = 255 * gl * 0.95 + 70 * moon;
    out[1] = 150 * gl * 0.92 + 90 * moon;
    out[2] = 56 * gl * 0.9 + 150 * moon + 14;
    return 1;
  });
  // the front: the door panel, the brightest
  const [fl0] = frontAt(T.by);
  raster(ctx, fl0, T.ay - 2, T.rx - fl0, T.by - T.ay + 4, (x, y, out) => {
    const [l, r] = frontAt(y);
    if (x < l || x > r || y < T.ay || y > hemY(x)) return 0;
    const u = (x - l) / Math.max(1, r - l);
    const v = (y - T.ay) / (T.by - T.ay);
    // the folds: radiating down from the apex, deepening towards the pegs at the corners, and the door's tie-back
    const ang = Math.atan2(x - T.ax, y - T.ay);
    const rays = 0.5 + 0.5 * Math.sin(ang * 22 + fbm(ang * 4, v * 2) * 3);
    const corner = Math.max(smooth(0.6, 1, v) * smooth(0.25, 0, u), smooth(0.6, 1, v) * smooth(0.75, 1, u));
    const weave = 1 + (vnoise(x * 0.4, y * 0.4) - 0.5) * 0.12 + (vnoise(x * 3, y * 0.4) - 0.5) * 0.06 + (((Math.floor(x * 2) + Math.floor(y * 2)) & 1) - 0.5) * 0.05;
    let gl = glowOf(x, y, false) * (0.74 + 0.26 * rays - corner * 0.35 * rays) * weave;
    // the door's zip down the middle and the flaps' overlap: a dark seam with a bright doubled edge beside it
    const dz = x - (T.ax + (y - T.ay) * 0.02);
    if (Math.abs(dz) < 1.1) gl *= 0.35;
    else if (dz > 1.1 && dz < 4) gl *= 1.15;
    // the panel's seams round its edges: doubled cloth, darker
    const edge = Math.min(u, 1 - u) * (r - l);
    if (edge < 3.2) gl *= 0.55 + 0.45 * (edge / 3.2);
    // the hem along its foot, doubled cloth: a darker band, its very edge glowing
    const hv = hemY(x) - y;
    gl *= hv < 1.4 ? 1.25 : 1 - smooth(14, 2, hv) * 0.55;
    // the stencil: the paint blocks the light
    const si = Math.floor(x * 2) + Math.floor(y * 2) * S.w;
    const ink = si >= 0 && si < S.w * S.h ? S.data[si * 4 + 3] / 255 : 0;
    let rr = 255 * gl;
    let gg = 152 * gl;
    let bb = 58 * gl;
    if (ink > 0) {
      // dark brown paint, a little light coming through it, rough at its edges
      const rough = 0.85 + 0.3 * vnoise(x * 1.3, y * 1.3);
      const k = sat(ink * rough);
      rr = rr * (1 - k) + (24 + 10 * gl) * k;
      gg = gg * (1 - k) + (8 + 5 * gl) * k;
      bb = bb * (1 - k) + (10 + 3 * gl) * k;
    }
    out[0] = rr;
    out[1] = gg;
    out[2] = bb + 8;
    return 1;
  });
  // the lantern through the cloth: its shape a soft shadow, its flame a hot core
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#6a2a0a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y - 12, 6, Math.PI, 0);
  ctx.moveTo(LAMP.x, LAMP.y - 18);
  ctx.lineTo(LAMP.x, T.ay + 14);
  ctx.stroke();
  ctx.fillStyle = '#6a2a0a';
  ctx.fillRect(LAMP.x - 8, LAMP.y - 12, 16, 3);
  ctx.fillRect(LAMP.x - 7, LAMP.y + 9, 14, 3);
  ctx.fillRect(LAMP.x - 7, LAMP.y - 9, 1.6, 18);
  ctx.fillRect(LAMP.x + 5.4, LAMP.y - 9, 1.6, 18);
  ctx.restore();
  glowAt(ctx, LAMP.x, LAMP.y, 22, '#fff4d0', 0.55);
  glowAt(ctx, LAMP.x, LAMP.y, 7, '#ffffff', 0.7);
  // stitched seams: the door's zip and the panel's edges, a dotted line of stitches
  ctx.save();
  ctx.setLineDash([2, 2.5]);
  ctx.strokeStyle = rgba('#7a3a10', 0.55);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(T.ax + 4, T.ay + 12);
  ctx.lineTo(T.ax + 4 + (T.by - T.ay) * 0.02, hemY(T.ax + 4) - 2);
  ctx.moveTo(T.ax - 6, T.ay + 12);
  ctx.lineTo(T.lx + 8, T.by - 4);
  ctx.moveTo(T.ax + 6, T.ay + 12);
  ctx.lineTo(T.rx - 8, T.by - 4);
  ctx.stroke();
  ctx.restore();
  // the outline: the tent's edges, its ridge pole's end, the front's poles at the apex
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba('#2a1206', 0.85);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(T.lx, T.by);
  ctx.lineTo(T.ax, T.ay);
  ctx.lineTo(T.rx, T.by);
  ctx.moveTo(T.ax, T.ay);
  ctx.lineTo(T.rax, T.ray);
  ctx.lineTo(T.bx, T.bay);
  ctx.stroke();
  // the moon along the ridge's top and the back edge
  ctx.strokeStyle = rgba('#a8c0ff', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(T.ax + 2, T.ay - 1.5);
  ctx.lineTo(T.rax + 1, T.ray - 1.5);
  ctx.lineTo(T.bx + 1, T.bay - 1);
  ctx.stroke();
  // the pole's tip through the apex and the vent's little hood
  ctx.fillStyle = '#3a2a20';
  ctx.fillRect(T.ax - 1.5, T.ay - 12, 3, 12);
  ctx.fillStyle = '#5a3a24';
  ctx.beginPath();
  ctx.moveTo(T.ax - 9, T.ay + 6);
  ctx.lineTo(T.ax, T.ay - 2);
  ctx.lineTo(T.ax + 9, T.ay + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // its contact with the ground: a dark line along its foot, and the lamp's glow spilling out under the hem
  L.contact(ctx, T.ax, T.by + 1, (T.rx - T.lx) * 0.52, 3.5, 0.8);
  // guy ropes from the apex and the ridge's end to pegs, lit on the side towards the tent
  ropes(ctx);
}

/** Guy ropes and pegs: from the apex forward-left and the ridge's back end, each rope lit where it crosses the glow. */
function ropes(ctx: Ctx): void {
  for (const [x0, y0, x1, y1] of [
    [T.ax, T.ay, 46, 266],
    [T.rax, T.ray, 520, 246],
    [T.lx + 6, T.by - 2, 72, 282],
    [T.rx - 4, T.by - 2, 384, 262],
  ] as const) {
    ctx.strokeStyle = rgba('#d8c8a0', 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    // the peg: a short stake, its top lit
    ctx.fillStyle = '#8a6a48';
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
    ctx.fillRect(-1.6, -2, 3.2, 9);
    ctx.restore();
    ctx.fillStyle = rgba('#03050c', 0.55);
    ctx.beginPath();
    ctx.ellipse(x1 + 2, y1 + 5, 4, 1.4, 0, 0, TAU);
    ctx.fill();
  }
}

/** Grass tufts and fallen needles round the tent's foot, lit on their tips by its glow. */
function tufts(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const u = hash(i, 90);
    const x = 30 + u * 500;
    const y = 248 + hash(i, 91) * 46;
    if (Math.abs(x - BAG.x) < BAG.rx + 6 && y < BAG.y + BAG.ry + 6) continue;
    const lit = Math.exp(-((Math.hypot((x - T.ax) / 1.6, y - T.by) / 110) ** 2));
    const n = 4 + Math.floor(hash(i, 92) * 4);
    for (let j = 0; j < n; j++) {
      const a = -Math.PI / 2 + (hash(i * 9 + j, 93) - 0.5) * 1.3;
      const l = 5 + hash(i * 9 + j, 94) * 7;
      const g = ctx.createLinearGradient(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.addColorStop(0, '#0a1410');
      g.addColorStop(1, mix('#3a5a50', '#ffc070', lit));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x + j - n / 2, y);
      ctx.quadraticCurveTo(x + j - n / 2 + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.6, x + j - n / 2 + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  }
  // needles strewn on the ground, catching the glow
  for (let i = 0; i < 170; i++) {
    const x = hash(i, 95) * W;
    const y = 232 + hash(i, 96) * 66;
    const a = hash(i, 97) * Math.PI;
    const lit = Math.exp(-((Math.hypot((x - T.ax) / 1.6, y - T.by) / 120) ** 2));
    ctx.strokeStyle = rgba(mix('#2a2a30', '#e09050', lit), 0.7);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the doorway: the sleeping bag, the foot ———

/** The sleeping bag's end, lying out under the rolled-up door towards us: its centre and radii; the mouth the foot
 *  comes out of. */
const BAG = { x: FOOT.x - 4, y: 195, rx: 98, ry: 28 };
const MOUTH = { x: FOOT.x + 2, y: 194, rx: 66, ry: 19 };
/** The mouth's upper lip at x (the roll of quilt lying over the foot's instep), or NaN outside it. */
const lipY = (x: number): number => {
  const u = (x - MOUTH.x) / MOUTH.rx;
  return Math.abs(u) > 1 ? NaN : MOUTH.y - MOUTH.ry * 0.35 * Math.sqrt(1 - u * u) + 6 * u * u;
};

/** Under the rolled-up door: the dark inside of the tent, warm at its top where the lantern reaches down. */
function doorway(ctx: Ctx): void {
  ctx.beginPath();
  for (let x = FOOT.x - 96; x <= FOOT.x + 96; x += 2) ctx.lineTo(x, hemY(x) - 1);
  ctx.lineTo(FOOT.x + 96, T.by + 1);
  ctx.lineTo(FOOT.x - 96, T.by + 1);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, T.by - 52, 0, T.by);
  g.addColorStop(0, '#6a3412');
  g.addColorStop(0.35, '#2a1208');
  g.addColorStop(1, '#0a0608');
  ctx.fillStyle = g;
  ctx.fill();
}

/** The sleeping bag's end, quilted, deep blue nylon: shaded pixel by pixel as a padded cushion (puffed between its
 *  stitched channels, which run in rings round its end), lit warm from above by the lantern through the door, the moon
 *  cool on its right, a satin sheen; the mouth a dark hole with a red flannel lining where the foot comes out. */
function bag(ctx: Ctx): void {
  // the bag's shadow thrown forward onto the needles by the lantern behind it: a cool dark the foot lies in
  ctx.save();
  ctx.translate(BAG.x + 2, BAG.y + BAG.ry + 10);
  ctx.scale(1, 0.4);
  const sg = ctx.createRadialGradient(0, 0, 4, 0, 0, BAG.rx * 1.3);
  sg.addColorStop(0, rgba('#02040c', 0.97));
  sg.addColorStop(0.6, rgba('#040a1c', 0.88));
  sg.addColorStop(1, rgba('#060c1e', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(-BAG.rx * 1.4, -BAG.rx * 1.4, BAG.rx * 2.8, BAG.rx * 2.8);
  ctx.restore();
  L.contact(ctx, BAG.x + 4, BAG.y + BAG.ry - 3, BAG.rx * 0.95, 7, 0.95);
  // the foot's seat on the needles: a hard dark core under its toes
  L.contact(ctx, FOOT.x - 4, FOOT.y + 1, FOOT.w * 0.46, 5, 1);
  raster(ctx, BAG.x - BAG.rx - 2, BAG.y - BAG.ry - 2, BAG.rx * 2 + 4, BAG.ry * 2 + 4, (x, y, out) => {
    const nx = (x - BAG.x) / BAG.rx;
    const ny = (y - BAG.y) / BAG.ry;
    // a soft superellipse: a squarish cushion
    const r = (Math.abs(nx) ** 2.6 + Math.abs(ny) ** 2.6) ** (1 / 2.6);
    if (r > 1) return 0;
    const edge = sat((1 - r) * BAG.rx * 0.9);
    // the mouth: a hole
    const mx = (x - MOUTH.x) / MOUTH.rx;
    const my = (y - MOUTH.y) / MOUTH.ry;
    const mr = Math.hypot(mx, my);
    // the quilting: channels in rings round the mouth, each puffed between its stitches
    const ring = (ny + 1) * 2.4 - nx * nx * 0.5 + fbm(x * 0.05, y * 0.05) * 0.12;
    const puff = Math.sin((ring % 1) * Math.PI);
    const stitch = 1 - smooth(0.0, 0.16, puff);
    // the cushion's normal: domed overall, bulging on each puff
    const dome = Math.sqrt(Math.max(0, 1 - r * r));
    const tilt = Math.cos((ring % 1) * Math.PI) * 0.55;
    let ny3 = -ny * 0.6 - tilt * 0.7;
    let nx3 = -nx * 0.6;
    const nz = dome * 0.7 + 0.3;
    const nl = Math.hypot(nx3, ny3, nz) || 1;
    nx3 /= nl;
    ny3 /= nl;
    // light: the lantern from above and a little behind, the moon from the right, the night's blue in the shade
    const warm = Math.max(0, -ny3 * 0.9 + nz * 0.25) * (1 - sat((y - BAG.y + 10) / 60) * 0.6);
    const moon = Math.max(0, nx3 * 0.9 - ny3 * 0.2);
    const sheen = Math.max(0, -ny3 * 0.7 + nz * 0.5) ** 8;
    const ao = 1 - stitch * 0.6 - (1 - edge) * 0.3;
    const weave = 1 + (vnoise(x * 1.4, y * 1.4) - 0.5) * 0.1;
    let rr = (14 + 150 * warm + 40 * moon) * ao * weave;
    let gg = (26 + 80 * warm + 70 * moon) * ao * weave;
    let bb = (54 + 30 * warm + 130 * moon) * ao * weave;
    rr += sheen * 110 * ao;
    gg += sheen * 90 * ao;
    bb += sheen * 80 * ao;
    // darker into its foot, where it lies on the needles
    const low = smooth(0.4, 1, ny);
    rr *= 1 - low * 0.55;
    gg *= 1 - low * 0.5;
    bb *= 1 - low * 0.4;
    if (mr < 1) {
      // the mouth: a red flannel lining going dark inside, its top in the shadow of the lip, warm light on its floor
      const depth = 1 - mr;
      const lit = smooth(-0.2, 0.9, my) * (1 - depth * 0.7);
      const check = (Math.floor(x * 0.4) + Math.floor(y * 0.4)) % 2 ? 1 : 0.82;
      rr = (12 + 70 * lit) * check;
      gg = (5 + 16 * lit) * check;
      bb = (10 + 14 * lit) * check;
      // its rim, rolled: a lit lip all round
      const rim = smooth(0.78, 0.97, mr) * (1 - smooth(0.97, 1, mr));
      rr += rim * 50 * (my < 0 ? 1.6 : 0.6);
      gg += rim * 60 * (my < 0 ? 1.6 : 0.6);
      bb += rim * 100 * (my < 0 ? 1.6 : 0.6);
    }
    out[0] = rr;
    out[1] = gg;
    out[2] = bb;
    return 1;
  });
  // a hard dark line where it lies on the ground
  ctx.save();
  ctx.strokeStyle = rgba('#03050c', 0.75);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(BAG.x, BAG.y + 1, BAG.rx * 0.96, BAG.ry * 0.97, 0, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

// ——— the foot ———

interface FootFinish {
  /** The width it is drawn at (card units). */
  w: number;
  /** Creases running up from between the toes: colour, strength, width (card units), length (of the foot's width). */
  crease?: { col: string; a: number; w: number; len: number };
  /** Each toe's pad lightened. */
  pad?: { col: string; a: number };
  /** A glint on each toe's top. */
  glint?: { col: string; a: number };
  /** The key laid over the toes' tops from `from` (the foot's frame). */
  key?: { from: [number, number]; col: string; a: number };
  /** Round the form across it: `lit` along its middle (moved `shift` of its half-width), `shade` down its sides. */
  form?: { lit: string; shade: string; a: number; shift: number };
  /** Dark at the sole where it sits (h card units up). */
  seat?: { col: string; a: number; h: number };
}

/** A lit foot finished for a small size: its toes found from its silhouette, creases between them, a glint on each, the
 *  key over their tops, a dark seat. */
function finishFoot(f: LitFoot, o: FootFinish): { foot: LitFoot; toes: [number, number, number][] } {
  const W0 = f.canvas.width;
  const H0 = f.canvas.height;
  const [c, x] = makeCanvas(W0, H0);
  x.drawImage(f.canvas, 0, 0);
  const px = x.getImageData(0, 0, W0, H0).data;
  const kd = (o.w / 220) * f.k;
  // the silhouette's lowest row in each column, near the sole
  const b = new Float32Array(W0).fill(NaN);
  for (let i = 0; i < W0; i++) {
    for (let j = Math.min(H0 - 1, Math.ceil(f.oy + 4 * kd)); j > f.oy - 70 * kd; j--) {
      if (px[(j * W0 + i) * 4 + 3] > 140) {
        b[i] = j;
        break;
      }
    }
  }
  const sb = Float32Array.from(b, (_, i) => {
    let s = 0;
    let n = 0;
    for (let d = -2; d <= 2; d++) {
      const v = b[i + d];
      if (!Number.isNaN(v) && v !== undefined) {
        s += v;
        n++;
      }
    }
    return n ? s / n : NaN;
  });
  const notches: number[] = [];
  const r = Math.max(2, Math.round(8 * kd));
  const r2 = Math.max(4, Math.round(24 * kd));
  for (let i = r; i < W0 - r; i++) {
    if (Number.isNaN(sb[i])) continue;
    let isMin = true;
    for (let d = -r; d <= r && isMin; d++) if (sb[i + d] < sb[i] || Number.isNaN(sb[i + d])) isMin = false;
    if (!isMin) continue;
    let l = 0;
    let rr = 0;
    for (let d = 1; d <= r2; d++) {
      if (!Number.isNaN(sb[i - d])) l = Math.max(l, sb[i - d] - sb[i]);
      if (!Number.isNaN(sb[i + d])) rr = Math.max(rr, sb[i + d] - sb[i]);
    }
    if (l > 3 * kd && rr > 3 * kd && (!notches.length || i - notches[notches.length - 1] > r)) notches.push(i);
  }
  let L0 = 0;
  while (L0 < W0 && Number.isNaN(sb[L0])) L0++;
  let R0 = W0 - 1;
  while (R0 > 0 && Number.isNaN(sb[R0])) R0--;
  const bounds = [L0, ...notches, R0];
  const toes: [number, number, number][] = [];
  for (let t = 0; t + 1 < bounds.length; t++) {
    let best = bounds[t];
    for (let i = bounds[t]; i <= bounds[t + 1]; i++) if (sb[i] > sb[best]) best = i;
    toes.push([best, sb[best], bounds[t + 1] - bounds[t]]);
  }
  x.globalCompositeOperation = 'source-atop';
  if (o.key) {
    const [lx, ly] = o.key.from;
    const n = Math.hypot(lx, ly) || 1;
    const cy = f.oy - 40 * kd;
    const g = x.createLinearGradient(f.ox + (lx / n) * 60 * kd, cy + (ly / n) * 60 * kd, f.ox - (lx / n) * 40 * kd, cy - (ly / n) * 40 * kd);
    g.addColorStop(0, rgba(o.key.col, o.key.a));
    g.addColorStop(1, rgba(o.key.col, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, W0, H0);
  }
  if (o.form) {
    // round the form: lit along the middle of its top towards the key, a core shadow down each side
    const cx = f.ox + o.form.shift * 110 * kd;
    const g = x.createLinearGradient(cx - 112 * kd, 0, cx + 112 * kd, 0);
    g.addColorStop(0, rgba(o.form.shade, o.form.a));
    g.addColorStop(0.22, rgba(o.form.shade, o.form.a * 0.35));
    g.addColorStop(0.42, rgba(o.form.lit, o.form.a * 0.5));
    g.addColorStop(0.58, rgba(o.form.lit, 0));
    g.addColorStop(0.8, rgba(o.form.shade, o.form.a * 0.45));
    g.addColorStop(1, rgba(o.form.shade, o.form.a * 0.9));
    x.fillStyle = g;
    x.fillRect(0, 0, W0, H0);
  }
  if (o.seat) {
    const g = x.createLinearGradient(0, f.oy + 2 * kd, 0, f.oy - o.seat.h * f.k);
    g.addColorStop(0, rgba(o.seat.col, o.seat.a));
    g.addColorStop(1, rgba(o.seat.col, 0));
    x.fillStyle = g;
    x.fillRect(0, f.oy - o.seat.h * f.k, W0, o.seat.h * f.k + 6 * kd);
  }
  if (o.crease) {
    const len = o.crease.len * o.w * f.k;
    for (const i of notches) {
      const y0 = sb[i] + 1;
      const bend = (f.ox - i) * 0.08;
      const g = x.createLinearGradient(i, y0, i, y0 - len);
      g.addColorStop(0, rgba(o.crease.col, o.crease.a));
      g.addColorStop(1, rgba(o.crease.col, 0));
      x.strokeStyle = g;
      x.lineCap = 'round';
      x.lineWidth = o.crease.w * f.k;
      x.beginPath();
      x.moveTo(i, y0);
      x.quadraticCurveTo(i + bend * 0.3, y0 - len * 0.5, i + bend, y0 - len);
      x.stroke();
    }
  }
  if (o.pad) {
    // each toe's pad a step lighter than the foot behind it, so the toes stand off it
    const big = Math.max(...toes.map((t) => t[2]));
    for (const [tx, ty, tw] of toes) {
      const g = x.createRadialGradient(tx, ty - tw * 0.5, 0, tx, ty - tw * 0.5, tw * 0.62);
      g.addColorStop(0, rgba(o.pad.col, Math.min(1, o.pad.a * (0.6 + 0.6 * (tw / big) ** 2))));
      g.addColorStop(1, rgba(o.pad.col, 0));
      x.fillStyle = g;
      x.fillRect(tx - tw, ty - tw * 1.2, tw * 2, tw * 1.4);
    }
  }
  if (o.glint) {
    for (const [tx, ty, tw] of toes) {
      // the nail's shine low on the toe's front
      x.fillStyle = rgba(o.glint.col, o.glint.a * 0.85);
      x.beginPath();
      x.ellipse(tx - tw * 0.04, ty - tw * 0.36, tw * 0.17, tw * 0.07, 0, 0, TAU);
      x.fill();
    }
  }
  x.globalCompositeOperation = 'source-over';
  return { foot: { ...f, canvas: c }, toes };
}

/** The sleeper's light: the lantern above it and a little to its left (the door's glow), warm; the moon's cool rim on
 *  its right and the lantern's warm bounce off the needles low on that side. */
const SLEEP: FootLight = {
  key: { from: [-0.35, -1], lit: '#fff0e2', shade: '#a47e90' },
  wash: '#fff0e4',
  bounce: { col: '#ff9a60', a: 0.2, h: 0.3 },
  rims: [
    { from: [-0.4, -1], col: '#ffd890', a: 1, w: 3 },
    { from: [1, -0.1], col: '#b0c8ff', a: 1, w: 4 },
    { from: [1, 0.4], col: '#ffb070', a: 0.7, w: 2.5 },
  ],
};

/** The foot's sprite box (card units). */
const FOOT_BOX = { x: FOOT.x - 92, y: MOUTH.y - 26, w: 184, h: FOOT.y - MOUTH.y + 38 };

/** The sleeper's bare foot poking out of the bag's mouth, front-on, slumped to one side, the toes curled lazily: the
 *  game's Barefoot Bob, finished on its own canvas for its size (creases, glints, a cool rim, its top in the lip's
 *  shadow, a hard terminator down its far side), its seat on the needles. */
function foot(ctx: Ctx): void {
  const f = finishFoot(litFoot('bob', pose({ curl: -0.3, wiggle: [0.6, -0.4, 0.45, -0.5, 0.7] }), FOOT.w, { leg: 60, light: SLEEP, res: Math.min(2, pxPerUnit(ctx)) }), {
    w: FOOT.w,
    crease: { col: '#200810', a: 1, w: 2.4, len: 0.2 },
    pad: { col: '#fff0e4', a: 0.75 },
    glint: { col: '#fff8ea', a: 1 },
    key: { from: [-0.35, -1], col: '#ffe4dc', a: 0.3 },
    form: { lit: '#fff2e4', shade: '#2a1a3a', a: 0.45, shift: -0.3 },
    seat: { col: '#160a14', a: 0.9, h: 8 },
  });
  // the lantern's terminator: its far side (right, away from the door's glow) a flat cool shade; the moon's rim stays
  terminatorOn(f.foot.canvas, { at: 0.68, depth: 0.26, lift: 0.24, shade: [0.5, 0.45, 0.75] });
  const k = Math.min(2, pxPerUnit(ctx));
  const bx = FOOT_BOX.x;
  const by = FOOT_BOX.y;
  const [cv, fg] = makeCanvas(FOOT_BOX.w * k, FOOT_BOX.h * k);
  fg.setTransform(k, 0, 0, k, -bx * k, -by * k);
  // its shadow thrown down onto the bag below it
  fg.save();
  fg.globalAlpha = 0.85;
  fg.filter = `blur(${(2 * k).toFixed(1)}px) brightness(0)`;
  drawLitFoot(fg, f.foot, { tilt: FOOT.tilt, sx: 1, sy: 1, lift: 0 }, FOOT.x + 3, FOOT.y + 5, FOOT.w);
  fg.restore();
  drawLitFoot(fg, f.foot, { tilt: FOOT.tilt, sx: 1, sy: 1, lift: 0 }, FOOT.x, FOOT.y, FOOT.w);
  fg.setTransform(1, 0, 0, 1, 0, 0);
  // only below the lip: the rest of it is in the bag
  const [cc, cx2] = makeCanvas(cv.width, cv.height);
  cx2.setTransform(k, 0, 0, k, -bx * k, -by * k);
  cx2.beginPath();
  cx2.moveTo(bx, by + FOOT_BOX.h);
  for (let x = bx; x <= bx + FOOT_BOX.w; x += 1) {
    const ly = lipY(x);
    cx2.lineTo(x, Number.isNaN(ly) ? MOUTH.y + MOUTH.ry * 0.2 : ly);
  }
  cx2.lineTo(bx + FOOT_BOX.w, by + FOOT_BOX.h);
  cx2.closePath();
  cx2.fillStyle = '#000';
  cx2.fill();
  // dark under the lip: the bag's roll shading the instep
  cx2.globalCompositeOperation = 'source-over';
  const fx = cv.getContext('2d')!;
  fx.globalCompositeOperation = 'destination-in';
  fx.drawImage(cc, 0, 0);
  fx.globalCompositeOperation = 'source-atop';
  fx.setTransform(k, 0, 0, k, -bx * k, -by * k);
  const lg = fx.createLinearGradient(0, MOUTH.y - 6, 0, MOUTH.y + 30);
  lg.addColorStop(0, rgba('#10060c', 0.95));
  lg.addColorStop(0.35, rgba('#1a0c1a', 0.3));
  lg.addColorStop(1, rgba('#1a0c1a', 0));
  fx.fillStyle = lg;
  fx.fillRect(bx, by, FOOT_BOX.w, MOUTH.y + 30 - by);
  fx.setTransform(1, 0, 0, 1, 0, 0);
  cc.width = cc.height = 0;
  ctx.save();
  ctx.filter = 'drop-shadow(0px 0px 0.6px #10060c)';
  ctx.drawImage(cv, bx, by, cv.width / k, cv.height / k);
  ctx.restore();
  cv.width = cv.height = 0;
  // the lip's quilted roll lying over the instep: an ink line, its lit top
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = MOUTH.x - MOUTH.rx * 0.98; x <= MOUTH.x + MOUTH.rx * 0.98; x += 1) ctx.lineTo(x, lipY(x) - 2);
  // a padded roll of quilt: its ink, the nylon, its top lit by the lantern, its stitched line
  ctx.strokeStyle = rgba('#0a0a18', 0.95);
  ctx.lineWidth = 10;
  ctx.stroke();
  const rg = ctx.createLinearGradient(0, MOUTH.y - 18, 0, MOUTH.y);
  rg.addColorStop(0, '#d89060');
  rg.addColorStop(0.35, '#4a5aa8');
  rg.addColorStop(1, '#141c44');
  ctx.strokeStyle = rg;
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.translate(0, -2.2);
  ctx.strokeStyle = rgba('#ffc890', 0.55);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.translate(0, 3.4);
  ctx.setLineDash([2, 2.5]);
  ctx.strokeStyle = rgba('#0a0a18', 0.5);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();
}

function world(ctx: Ctx): void {
  sky(ctx);
  wood(ctx);
  ground(ctx);
  tufts(ctx);
  L.surround(ctx, 0.5);
  doorway(ctx);
  tent(ctx);
  bag(ctx);
  // the lantern's warm bounce on the needles in front of the foot, and the foot's seat dark and firm in it
  glowAt(ctx, FOOT.x, FOOT.y + 10, 110, '#ff9a50', 0.2, 0.3);
  L.contact(ctx, FOOT.x - 2, FOOT.y + 1, FOOT.w * 0.44, 4, 1);
  passers(ctx);
  L.bloom(ctx, 0.25, 60);
  // the warm light thrown out round the tent onto the near trunks and needles
  glowAt(ctx, LAMP.x, T.by - 20, 260, '#ff9040', 0.12, 0.5);
  // (the snore puff and its Zs over the vent are the still-only 'zs' sprite: live they drift: dndAmbient)
}

/** The still-only snore's box: the wisp out of the vent and its four Zs. */
const ZS_BOX = { x: 232, y: 12, w: 196, h: 62 };

export const DONOTDISTURB_CARD: CardSceneSpec = {
  id: 'donotdisturb',
  frame: 'window',
  motion: 'idle',
  focus: { x: 268, y: 162, r: 125 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    // the snore puff and its Zs over the vent, as the still holds them (live they drift up out of the vent all loop)
    { id: 'zs', motion: 'sprite', stillOnly: true, box: ZS_BOX, draw: (ctx) => snore(ctx, 0.75, 1) },
    { id: 'pass', motion: 'sprite', box: PASS_BOX, draw: (ctx) => passersUp(ctx) },
    { id: 'foot', motion: 'sprite', box: FOOT_BOX, draw: (ctx) => foot(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.32),
};

/** The snore puff in the still and the beat: a soft puff from the vent with its Z, `u` 0 (small, at the vent) … 1. */
function snore(ctx: Ctx, u: number, a: number): void {
  wisp(ctx, u, a);
  const wx = T.ax + 6;
  const wy = T.ay + 2;
  // the Zs drifting out to the right from it, inside the picture, bigger as they go
  for (let i = 0; i < 4; i++) {
    const t = i / 3 + u * 0.33;
    zee(ctx, wx + 30 + t * 92, wy + 9 - t * 4, 12 + t * 12, t, a);
  }
}

/** One Z of the snore at (x, y), `fs` its size, `t` how far out it is (0 warm at the vent … 1 cool), `a` its alpha. */
function zee(ctx: Ctx, x: number, y: number, fs: number, t: number, a: number): void {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${fs}px Fredoka, sans-serif`;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = rgba('#141a3a', 0.85);
  ctx.lineJoin = 'round';
  ctx.strokeText('Z', x, y);
  ctx.fillStyle = mix('#ffe2a8', '#dfe8ff', t);
  ctx.fillText('Z', x, y);
  ctx.restore();
}

/** The wisp of breath out of the vent, curling up and right (`u` how far it has curled out). */
function wisp(ctx: Ctx, u: number, a: number): void {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'round';
  const wx = T.ax + 6;
  const wy = T.ay + 2;
  for (const [w, col, al] of [
    [7, '#8a9ad0', 0.35],
    [3.5, '#e0e8ff', 0.6],
  ] as const) {
    ctx.strokeStyle = rgba(col, al);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.bezierCurveTo(wx + 12, wy - 2 - u * 2, wx + 10, wy - 10 - u * 3, wx + 24 + u * 8, wy - 9 - u * 4);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the ambient: the night going on all loop ———

/** A candle's flicker (−1…1), whole cycles of the loop only: quick waves riding slow ones. */
const candle = (p: number, ph: number): number => 0.42 * Math.sin(TAU * (4 * p + ph)) + 0.28 * Math.sin(TAU * (9 * p + ph * 1.7)) + 0.18 * Math.sin(TAU * (17 * p + ph * 2.9)) + 0.08 * Math.sin(TAU * (29 * p + ph * 4.3));

/** A flame's light swelling (k > 0) or sinking (k < 0) round (x, y), out to r: it scales what's already lit there
 *  (color-dodge with a dark warm colour to swell, multiply with a grey to sink), so the canvas's seams and stencil stay
 *  dark and the night round it stays night (card-double.ts's flameLight). */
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

/** The stars the still shows in open sky (sky()'s, by index: not behind a pine, the tent, the snore or by the moon). */
const OPEN_STARS = [1, 3, 4, 5, 7, 9, 14, 18, 21, 23, 25, 28, 40, 46, 48, 50, 53, 59, 60, 66];

/** The ambient (all loop, under the beat): the lantern inside flickering, the canvas and everything it lights swelling
 *  and sinking with it; the stars twinkling in the open sky; the snore's Zs drifting up and out of the vent one after
 *  another, the wisp of breath curling and uncurling; the beat's snore puffs them bigger. Whole cycles a loop. */
function dndAmbient(k: CardLive): RareAmbient {
  const stars = (k.calm ? OPEN_STARS.slice(0, 7) : OPEN_STARS).map((i) => ({ x: hash(i, 3) * W, y: hash(i, 4) * 150, n: 2 + Math.floor(hash(i, 61) * 3), ph: hash(i, 62) }));
  const wx = T.ax + 6;
  const wy = T.ay + 2;
  return {
    draw(ctx, p, u) {
      // the lantern: its flicker scales the canvas's glow round it, the hot spot leaning a little with the flame
      const f = candle(p, 0);
      const lx = Math.sin(TAU * (2 * p + 0.1)) * 3;
      flameLight(ctx, LAMP.x + lx, LAMP.y + 30, 190, 0.3 * f, 0.9);
      if (f > 0) glowFast(ctx, LAMP.x + lx, LAMP.y, 26, '#ffc070', 0.14 * f);
      // the stars twinkling: each brightens and fades a few times a loop, never all at once
      for (const st of stars) {
        const tw = Math.max(0, Math.sin(TAU * (st.n * p + st.ph))) ** 3;
        if (tw < 0.02) continue;
        const a = tw * (1 - st.y / 170);
        glowFast(ctx, st.x + 0.55, st.y + 0.55, 3.8, '#c8dcff', 0.5 * a);
        glowFast(ctx, st.x + 0.55, st.y + 0.55, 1.1, '#ffffff', a);
      }
      // the snore: the beat's puff swells the wisp and the Zs
      const puff = u >= 0 ? bump(u, 0.35) : 0;
      wisp(ctx, 0.75 + 0.25 * Math.sin(TAU * 2 * p), Math.min(1, 0.92 + 0.08 * Math.sin(TAU * (2 * p + 0.25)) + 0.2 * puff));
      for (let i = 0; i < 4; i++) {
        // (each Z comes out of the wisp and drifts up and out to the right once a loop, a quarter apart, faded in at
        // the wisp and out at the far end)
        const q = (i / 4 + p) % 1;
        const t = q * 1.3;
        const a = Math.min(1, q / 0.14, (1 - q) / 0.22);
        const x = wx + 30 + t * 92 + Math.sin(TAU * (2 * p + i * 0.25)) * 3;
        // (out of the wisp's curled tip, clear above the ridge)
        const y = wy - 8 - q * 14 + Math.sin(TAU * (3 * p + i * 0.4)) * 2;
        zee(ctx, x, y, (12 + t * 12) * (1 + 0.18 * puff), Math.min(1, t), a);
      }
    },
  };
}

registerCardScene(
  DONOTDISTURB_CARD,
  rareLive({
    loop: 5.5,
    at: 1.4,
    dur: 2.2,
    sprites: { foot: 1, pass: 1 },
    ambient: dndAmbient,
    setup(k) {
      const s = k.sprite('foot');
      s.pivot = [FOOT.x, MOUTH.y];
      const p = k.sprite('pass');
      p.pivot = [PASS.gull[0] + 24, PASS.gull[1]];
      return {
        beat(u) {
          // the toes twitch and curl in their sleep (the foot rocks on its seat, a little squash)
          const tw = Math.sin(u * TAU * 2) * bump(u, 0.4);
          s.rotation = 0.1 * tw;
          s.scaleY = 1 - 0.035 * Math.abs(tw);
          // the passers freeze, up on tiptoe, then creep on
          const f = bump(u, 0.3);
          p.y = -3.5 * f;
          p.x = 2.5 * bump(u, 0.75);
        },
        draw(ctx, u) {
          // the snore: the glow breathes in (the ambient puffs the wisp and its Zs bigger)
          glowFast(ctx, LAMP.x, LAMP.y + 20, 170, '#ffa040', 0.3 * bump(u, 0.35));
        },
      };
    },
  }),
);
