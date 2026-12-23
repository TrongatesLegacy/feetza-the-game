// Doorbell's card (Rare: a still and one idle beat; the gate's DB1, the doormat; painted in Rare batch 4, recomposed
// in Rare batch 5, 2026-12-15). A foot's spot glows a second before it arrives and its first smack crits: the doorbell
// that tells you who's coming. Low on the wet pavement at night, looking up at a front doorstep: the door's teal paint
// and brass, its edges burning with the warm hall light leaking round them, and beside it on the brick a big brass
// doorbell, its button glowing amber with a bell on its face. The big stone step carries the lower half: its top with
// the coir mat, its rounded edge and its riser, all in the bell's light, and a puddle on the pavement holding the bell
// upside down. On the door, in the street lamp's cool pool, a foot's shadow is coming down, toes spread just above the
// sill, and on the mat right under its toes the foot's landing spot glows. Every few seconds the bell rings: the button
// flares, rings of light pulse out of it, the spot flares and the shadow comes down closer. And all the while it
// rains (the ambient: loops never pause).
//
// Lit with the kit's lighting pass (keyLight): the button is the one light, warm amber; the doorstep falls away into a
// navy night, every form near the bell rimmed amber, the street's blue the fill (and the light the shadow is cast in).
//
// Far to near: the brick, the door with its glowing gaps, the night past the pier, the bell, the step, the mat and the
// pavement (still); the foot's shadow on the door (a sprite). Live: the bell's flare and its rings, the spot's flare
// (top); under them, all loop, the rain: streaks lit amber by the bell and blue by the street lamp, splashing on the
// step and the pavement and ringing the puddle (rainAmbient).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowFast, lightPool, solid } from '../../art/scene/kit';
import { drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, rise } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { polish, twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#06070f';
const BRASS = '#d8a040';
const BRASS_INK = '#2a1404';
/** The threshold (the door's foot, the back of the step's top) and the step's front edge (its bullnose, near us, low
 *  in the picture: the step's top and its riser carry the lower half). */
const SILL = 178;
const EDGE = 230;
/** The pavement's line under the riser. */
const KERB = 264;
/** The door (its flat box before the worm's-eye keystone). */
const DOOR = { x0: 96, x1: 316, top: -30 };
/** The bell: its brass plate (centre, half-width, half-height) and its button. */
const PLATE = { x: 444, y: 94, hw: 62, hh: 80 };
const BTN = { x: PLATE.x, y: PLATE.y + 6, r: 42 };
/** The keystone: verticals lean in towards a vanishing point high over the door. */
const VP = { x: 300, y: -1100 };
const ks = (x: number, y: number): [number, number] => [VP.x + (x - VP.x) * ((y - VP.y) / (SILL - VP.y)), y];

const L = keyLight({ x: BTN.x, y: BTN.y, col: '#ffa83a', reach: 220, dark: '#03050f', fill: '#2a3c7a', hot: '#fff4d8' });
/** The street lamp behind us: the door's cool light, the one the shadow is cast in. */
const STREET = { col: '#5a7ad8' };
/** The foot's shadow on the door (its toes' centre and width), the coir mat on the step (its near edge's ends), and the
 *  foot's spot glowing on the mat right under the shadow's toes. */
const SH = { x: 196, y: SILL - 16, w: 112 };
const MAT = { x0: 92, x1: 312 };
const SPOT = { x: SH.x, y: SILL + 21, rx: 66, ry: 12 };

type P = Path2D | CanvasRenderingContext2D;
const poly = (p: P, pts: [number, number][]) => {
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
};
/** A flat rectangle through the keystone. */
const ksRect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [ks(x0, y0), ks(x1, y0), ks(x1, y1), ks(x0, y1)];
const boxOf = (pts: [number, number][], pad = 2) => {
  const xs = pts.map((v) => v[0]);
  const ys = pts.map((v) => v[1]);
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) - x + pad, h: Math.max(...ys) - y + pad };
};

// ——— the brick and the door ———

/** The house front: London stock brick in Flemish bond, its mortar in shade, the door's stone surround. */
function brick(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: 0, w: W, h: SILL + 4 }, '#6a5a52', { vary: 0.5, cells: 7, strokes: 1, warm: '#8a5a3a', cool: '#2a3050', mottle: 0.5, seed: 61 });
  texture(ctx, 'stone', (c) => c.rect(0, 0, W, SILL + 4), { x: 0, y: 0, w: W, h: SILL + 4 }, { scale: 90, alpha: 0.45 });
  // courses: bricks with their own tone, mortar lines in shade with a lit lower lip
  const bh = 13;
  for (let row = 0; row * bh < SILL; row++) {
    const y = SILL - (row + 1) * bh;
    const off = (row % 2) * 22;
    for (let x = -44 + off; x < W; x += 44) {
      const [a] = ks(x, y + bh);
      const [b] = ks(x + 42, y + bh);
      ctx.fillStyle = rgba(r() < 0.5 ? '#2a1a18' : '#e0b090', 0.06 + r() * 0.2);
      ctx.fillRect(a + 1, y + 1, b - a - 2, bh - 2);
      ctx.strokeStyle = rgba('#120c14', 0.55);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(a, y);
      ctx.lineTo(a, y + bh);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#120c14', 0.6);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    ctx.strokeStyle = rgba('#c8a890', 0.12);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 1.5);
    ctx.lineTo(W, y + 1.5);
    ctx.stroke();
  }
}

/** The door's stone surround (architrave) and its recess, the warm hall light leaking round the door's edges. */
function surroundAndGaps(ctx: Ctx): void {
  const { x0, x1, top } = DOOR;
  // the stone architrave, a band round the door
  const outer = ksRect(x0 - 26, top - 20, x1 + 26, SILL);
  const inner = ksRect(x0 - 4, top, x1 + 4, SILL);
  solid(ctx, (p) => {
    poly(p, outer);
    poly(p, [...inner].reverse());
  }, boxOf(outer), 'stone', '#b8b0a4', { line: CARD_LINE, ink: INK, depth: 0.1 });
  // the recess behind the door: dark, the hall's light burning through the gaps
  ctx.fillStyle = '#0a0608';
  ctx.beginPath();
  poly(ctx, inner);
  ctx.fill();
}

/** The hall's light leaking out round the door's edges, painted over the dark (it is a light of its own): a hot line in
 *  each gap and its glow spilling over the door's edge and the stone. */
function gapGlow(ctx: Ctx): void {
  const { x0, x1, top } = DOOR;
  const gap = ksRect(x0 - 2, top, x1 + 2, SILL - 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [w, col, a] of [[26, '#ff8a20', 0.16], [12, '#ff9a30', 0.35], [5, '#ffc060', 0.75], [2, '#fff0c0', 1]] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(gap[3][0], gap[3][1]);
    ctx.lineTo(gap[0][0], gap[0][1]);
    ctx.moveTo(gap[1][0], gap[1][1]);
    ctx.lineTo(gap[2][0], gap[2][1]);
    ctx.stroke();
  }
  ctx.restore();
}

/** The door: teal paint over six raised and fielded panels, brass letterbox, knob, knocker and number, lit cool by the
 *  street behind us, warm on its right where the bell's light falls. */
function door(ctx: Ctx, r: R): void {
  const { x0, x1, top } = DOOR;
  const face = ksRect(x0, top, x1, SILL - 3);
  const box = boxOf(face, 4);
  L.lit(ctx, box, (c) => {
    solid(c, (p) => poly(p, face), box, 'enamel', '#1e6a6a', { line: CARD_LINE, ink: INK, depth: 0.05 });
    texture(c, 'wood', (p) => poly(p, face), box, { scale: 70, rot: Math.PI / 2, alpha: 0.55 });
    // panels: two columns, three rows (the top row runs out of the picture)
    const cols: [number, number][] = [[x0 + 18, (x0 + x1) / 2 - 9], [(x0 + x1) / 2 + 9, x1 - 18]];
    const rows: [number, number][] = [[top + 6, 20], [36, 92], [116, 164]];
    for (const [a, b] of cols) {
      for (const [ya, yb] of rows) {
        const q = ksRect(a, ya, b, yb);
        const qi = ksRect(a + 9, ya + 9, b - 9, yb - 9);
        // the bevels: top and left lit by the street, bottom and right in shade
        c.fillStyle = rgba('#9ae0e0', 0.42);
        c.beginPath();
        poly(c, [q[0], q[1], qi[1], qi[0]]);
        c.fill();
        c.beginPath();
        poly(c, [q[0], qi[0], qi[3], q[3]]);
        c.fill();
        c.fillStyle = rgba('#020a10', 0.6);
        c.beginPath();
        poly(c, [q[3], qi[3], qi[2], q[2]]);
        c.fill();
        c.beginPath();
        poly(c, [q[1], q[2], qi[2], qi[1]]);
        c.fill();
        c.strokeStyle = rgba('#041010', 0.8);
        c.lineWidth = 1.2;
        c.beginPath();
        poly(c, q);
        c.stroke();
        c.beginPath();
        poly(c, qi);
        c.stroke();
      }
    }
    // paint wear: chips at the edges, a glossy streak down the stiles
    for (let i = 0; i < 30; i++) {
      const y = top + r() * (SILL - top);
      const [ex] = ks(r() < 0.5 ? x0 + 3 : x1 - 6, y);
      c.fillStyle = rgba('#a8d8d0', 0.25);
      c.fillRect(ex + r() * 3, y, 1.5 + r() * 2.5, 1);
    }
    // brass: the letterbox, the knob, the number plate
    const lb = ksRect((x0 + x1) / 2 - 42, 97, (x0 + x1) / 2 + 42, 111);
    solid(c, (p) => poly(p, lb), boxOf(lb), 'chrome', BRASS, { line: CARD_LINE * 0.8, ink: BRASS_INK });
    polish(c, (p) => poly(p, lb), boxOf(lb), 0.6);
    c.fillStyle = '#140804';
    c.fillRect(lb[0][0] + 8, 102, lb[1][0] - lb[0][0] - 16, 4);
    const KY = 104;
    const [kx] = ks(x1 - 28, KY);
    const knob = (p: P) => p.arc(kx, KY, 12, 0, TAU);
    const kb = { x: kx - 12, y: KY - 12, w: 24, h: 24 };
    solid(c, (p) => p.arc(kx + 1, KY + 1, 16, 0, TAU), { x: kx - 15, y: KY - 15, w: 32, h: 32 }, 'chrome', '#a07028', { line: CARD_LINE * 0.8, ink: BRASS_INK });
    solid(c, knob, kb, 'chrome', '#f0c060', { line: CARD_LINE * 0.8, ink: BRASS_INK });
    polish(c, knob, kb, 0.9);
    c.fillStyle = '#fffbe8';
    c.beginPath();
    c.arc(kx + 4, KY - 5, 2.6, 0, TAU);
    c.fill();
    // the knocker: a brass ring hanging from a lion's-head boss at the top of the middle rail
    const [nx] = ks((x0 + x1) / 2, 52);
    solid(c, (p) => {
      p.arc(nx, 66, 15, 0, TAU);
      p.moveTo(nx + 10, 66);
      p.arc(nx, 66, 10, 0, TAU, true);
    }, { x: nx - 15, y: 51, w: 30, h: 30 }, 'chrome', BRASS, { line: CARD_LINE * 0.8, ink: BRASS_INK });
    solid(c, (p) => p.arc(nx, 50, 7, 0, TAU), { x: nx - 7, y: 43, w: 14, h: 14 }, 'chrome', BRASS, { line: CARD_LINE * 0.7, ink: BRASS_INK });
  }, { a: 1.5, rim: 0.9, rimW: 3, shadeK: 0.7, also: [{ x: (x0 + x1) / 2, y: 420, col: STREET.col, a: 0.55, reach: 380, rim: 0.4 }] });
}

// ——— the bell ———

/** The doorbell: a big brass plate screwed to the brick, an engraved border, and its button, a domed amber glass push
 *  lit from inside with a bell on its face, in a polished bezel with a ring of light round it. The scene's light. */
function bell(ctx: Ctx): void {
  const { x, y, hw, hh } = PLATE;
  // the plate's shadow on the brick, a little down and out (the street behind us)
  ctx.save();
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = rgba('#0a0404', 0.85);
  ctx.beginPath();
  ctx.roundRect(x - hw + 2, y - hh + 6, hw * 2 + 4, hh * 2 + 4, 16);
  ctx.fill();
  ctx.restore();
  const plate = (p: P) => p.roundRect(x - hw, y - hh, hw * 2, hh * 2, 16);
  const pbox = { x: x - hw, y: y - hh, w: hw * 2, h: hh * 2 };
  solid(ctx, plate, pbox, 'chrome', BRASS, { line: CARD_LINE * 1.1, ink: BRASS_INK });
  texture(ctx, 'brushed', plate, pbox, { scale: 60, rot: Math.PI / 2, alpha: 0.35 });
  // the plate's form: lit hot round the button, falling to an old dark brass at its corners
  ctx.save();
  ctx.beginPath();
  plate(ctx);
  ctx.clip();
  const g = ctx.createRadialGradient(BTN.x, BTN.y, BTN.r, BTN.x, BTN.y, hh * 1.25);
  g.addColorStop(0, rgba('#fff0b0', 0.5));
  g.addColorStop(0.35, rgba('#ffb040', 0.15));
  g.addColorStop(1, rgba('#1a0a02', 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(pbox.x, pbox.y, pbox.w, pbox.h);
  // the bevel round its edge: a bright line inside the top and left, a dark one inside the bottom and right
  ctx.strokeStyle = rgba('#fff0c0', 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - hw + 4, y - hh + 4, hw * 2 - 8, hh * 2 - 8, 12);
  ctx.stroke();
  ctx.restore();
  // an engraved border and the scroll at top and bottom
  ctx.strokeStyle = rgba('#4a2808', 0.75);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - hw + 11, y - hh + 11, hw * 2 - 22, hh * 2 - 22, 9);
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x - 22, y + s * (hh - 26));
    ctx.bezierCurveTo(x - 10, y + s * (hh - 36), x + 10, y + s * (hh - 16), x + 22, y + s * (hh - 26));
    ctx.stroke();
    // a screw at either end
    const sy = y + s * (hh - 22);
    ctx.fillStyle = '#3a1c06';
    ctx.beginPath();
    ctx.arc(x, sy + s * 6, 4.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f0c870';
    ctx.beginPath();
    ctx.arc(x - 1, sy + s * 6 - 1, 2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3a1c06';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 3, sy + s * 6 + 2);
    ctx.lineTo(x + 3, sy + s * 6 - 2);
    ctx.stroke();
  }
  // a name card in its little frame above the button
  const nc = { x: x - 30, y: y - hh + 22, w: 60, h: 20 };
  ctx.fillStyle = '#f2e6c8';
  ctx.fillRect(nc.x, nc.y, nc.w, nc.h);
  ctx.strokeStyle = BRASS_INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(nc.x, nc.y, nc.w, nc.h);
  ctx.strokeStyle = rgba('#3a2a4a', 0.75);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const xx = nc.x + 10 + i * 7;
    ctx.moveTo(xx, nc.y + 13 - (i % 2) * 3);
    ctx.lineTo(xx + 4, nc.y + 7 + (i % 3));
  }
  ctx.stroke();
  // the bezel: a thick polished brass ring standing proud of the plate, its shadow below
  const { x: bx, y: by, r: br } = BTN;
  ctx.fillStyle = rgba('#1a0a02', 0.6);
  ctx.beginPath();
  ctx.arc(bx + 2, by + 5, br + 13, 0, TAU);
  ctx.fill();
  const bez = (p: P) => {
    p.arc(bx, by, br + 12, 0, TAU);
    p.moveTo(bx + br + 2, by);
    p.arc(bx, by, br + 2, 0, TAU, true);
  };
  solid(ctx, bez, { x: bx - br - 12, y: by - br - 12, w: (br + 12) * 2, h: (br + 12) * 2 }, 'chrome', '#e8b44a', { line: CARD_LINE, ink: BRASS_INK });
  // the bezel's turned form: hot on its upper left, dark on its lower right, a hard specular arc
  ctx.save();
  ctx.beginPath();
  bez(ctx);
  ctx.clip('evenodd');
  const bg = ctx.createLinearGradient(bx - br, by - br, bx + br, by + br);
  bg.addColorStop(0, rgba('#fff4c8', 0.55));
  bg.addColorStop(0.45, rgba('#ffd070', 0));
  bg.addColorStop(0.75, rgba('#2a1004', 0.35));
  bg.addColorStop(1, rgba('#2a1004', 0.6));
  ctx.fillStyle = bg;
  ctx.fillRect(bx - br - 14, by - br - 14, (br + 14) * 2, (br + 14) * 2);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#fffae0', 0.85);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(bx, by, br + 8, Math.PI * 1.1, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
  // the lit ring between the bezel and the button
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, col, a] of [[10, '#ff9a30', 0.55], [4, '#ffd080', 0.9], [1.6, '#fffae8', 1]] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(bx, by, br + 1, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // the button: a dome of amber glass lit from inside, brightest a little below its centre, its edge deeper
  const dome = ctx.createRadialGradient(bx - br * 0.15, by + br * 0.1, br * 0.05, bx, by, br);
  dome.addColorStop(0, '#fff6dc');
  dome.addColorStop(0.35, '#ffd27a');
  dome.addColorStop(0.75, '#ffa030');
  dome.addColorStop(1, '#c05a10');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, TAU);
  ctx.fill();
  // the bell on its face, moulded into the glass: a darker amber silhouette with a lit edge
  const bellShape = (p: P, s = 1) => {
    const bw = br * 0.5 * s;
    const top = by - br * 0.5 * s;
    p.moveTo(bx - bw, by + br * 0.28 * s);
    p.bezierCurveTo(bx - bw * 0.95, by - br * 0.05 * s, bx - bw * 0.7, top + br * 0.05, bx, top);
    p.bezierCurveTo(bx + bw * 0.7, top + br * 0.05, bx + bw * 0.95, by - br * 0.05 * s, bx + bw, by + br * 0.28 * s);
    p.lineTo(bx + bw * 1.12, by + br * 0.36 * s);
    p.lineTo(bx - bw * 1.12, by + br * 0.36 * s);
    p.closePath();
    p.moveTo(bx + br * 0.11 * s, by + br * 0.44 * s);
    p.arc(bx, by + br * 0.44 * s, br * 0.11 * s, 0, TAU);
  };
  ctx.fillStyle = rgba('#b8500c', 0.75);
  ctx.beginPath();
  bellShape(ctx);
  ctx.fill();
  ctx.strokeStyle = rgba('#fff0c8', 0.8);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(bx - br * 0.44, by + br * 0.2);
  ctx.bezierCurveTo(bx - br * 0.42, by - br * 0.1, bx - br * 0.3, by - br * 0.42, bx, by - br * 0.5);
  ctx.stroke();
  // the glass's highlight: a window of the street's light, a hot spec
  ctx.fillStyle = rgba('#ffffff', 0.55);
  ctx.beginPath();
  ctx.ellipse(bx - br * 0.38, by - br * 0.48, br * 0.28, br * 0.12, -0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx - br * 0.5, by - br * 0.52, 2.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = BRASS_INK;
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, TAU);
  ctx.stroke();
  twinkle(ctx, bx + br * 0.62, by - br * 0.7, 14, 0.9);
}

// ——— the step and the mat ———

/** The step's top recedes to a point high over the door (we look up at it from the pavement). */
const VPF = { x: 206, y: -300 };
const fl = (x: number, y: number): [number, number] => [VPF.x + (x - VPF.x) * ((y - VPF.y) / (EDGE - VPF.y)), y];
/** The street lamp behind us, low over the pavement: the cool light on the step's riser and the door. */
const STREET_LIGHT = { x: 210, y: 480, col: STREET.col, a: 0.6, reach: 520, rim: 0.35, rimW: 2 };

/** The stone step under the door, big and near: its top running back to the sill with a coir mat on it, its rounded
 *  front edge catching both lights, and its riser down to the wet pavement. */
function step(ctx: Ctx, r: R): void {
  // the top: worn York stone, a dip in the middle where every foot lands
  const top = (p: P) => p.rect(-4, SILL, W + 8, EDGE - SILL + 2);
  const tbox = { x: -4, y: SILL, w: W + 8, h: EDGE - SILL + 2 };
  L.lit(ctx, tbox, (c) => {
    solid(c, top, tbox, 'stone', '#aaa092', { line: CARD_LINE, ink: INK, depth: 0.05, texA: 0.08 });
    texture(c, 'stone', top, tbox, { scale: 34, alpha: 0.22 });
    // joints running back between the slabs
    c.strokeStyle = rgba('#1a1620', 0.6);
    c.lineWidth = 1.4;
    for (const x of [30, 382, 530]) {
      const [xa] = fl(x, SILL);
      c.beginPath();
      c.moveTo(xa, SILL);
      c.lineTo(x, EDGE);
      c.stroke();
    }
    // the wear: a paler, smoother hollow in front of the door
    lightPool(c, 206, EDGE - 18, 150, 22, '#e8dcc8', 0.18, 'source-over');
    for (let i = 0; i < 40; i++) {
      c.fillStyle = rgba(r() < 0.5 ? '#2a2430' : '#e8e0d0', 0.12 + r() * 0.15);
      c.fillRect(r() * W, SILL + 4 + r() * (EDGE - SILL - 8), 1 + r() * 3, 1);
    }
  }, { a: 1.2, rim: 0, shadeK: 0.8, also: [STREET_LIGHT] });
  // the shadow under the door's foot
  const g = ctx.createLinearGradient(0, SILL, 0, SILL + 10);
  g.addColorStop(0, rgba('#03040c', 0.8));
  g.addColorStop(1, rgba('#03040c', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, SILL, W, 10);
  mat(ctx, r);
  // the riser: one long dressed stone, its rounded edge on top
  const rbox = { x: -4, y: EDGE - 2, w: W + 8, h: KERB - EDGE + 4 };
  L.lit(ctx, rbox, (c) => {
    solid(c, (p) => p.rect(-4, EDGE + 7, W + 8, KERB - EDGE - 6), { x: -4, y: EDGE + 7, w: W + 8, h: KERB - EDGE - 6 }, 'stone', '#968e82', { line: CARD_LINE, ink: INK, depth: 0.05, texA: 0.08 });
    texture(c, 'stone', (p) => p.rect(-4, EDGE + 7, W + 8, KERB - EDGE - 6), rbox, { scale: 34, alpha: 0.3 });
    // the face darker towards the pavement, chisel marks across it
    const fg = c.createLinearGradient(0, EDGE + 7, 0, KERB);
    fg.addColorStop(0, rgba('#000000', 0));
    fg.addColorStop(1, rgba('#06040c', 0.45));
    c.fillStyle = fg;
    c.fillRect(-4, EDGE + 7, W + 8, KERB - EDGE - 6);
    c.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const x = r() * W;
      const y = EDGE + 12 + r() * (KERB - EDGE - 18);
      c.strokeStyle = rgba(r() < 0.6 ? '#2a2228' : '#d8ccb8', 0.2);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 3 + r() * 5, y + (r() - 0.5) * 1.5);
      c.stroke();
    }
    for (const x of [30, 382, 530]) {
      c.strokeStyle = rgba('#120e16', 0.75);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, EDGE + 8);
      c.lineTo(x, KERB);
      c.stroke();
    }
    // the bullnose: a rounded lip, lit along its crown, shaded under it
    solid(c, (p) => p.roundRect(-6, EDGE - 2, W + 12, 11, 5), { x: -6, y: EDGE - 2, w: W + 12, h: 11 }, 'stone', '#b4ac9e', { line: CARD_LINE, ink: INK, depth: 0.05 });
    const lg = c.createLinearGradient(0, EDGE - 2, 0, EDGE + 9);
    lg.addColorStop(0, rgba('#fff4e0', 0.5));
    lg.addColorStop(0.35, rgba('#fff4e0', 0.1));
    lg.addColorStop(1, rgba('#0a0610', 0.5));
    c.fillStyle = lg;
    c.fillRect(-6, EDGE - 1, W + 12, 9);
    c.fillStyle = rgba('#06040c', 0.55);
    c.fillRect(-4, EDGE + 9, W + 8, 4);
  }, { a: 1.3, rim: 0.7, rimW: 2, shadeK: 0.85, also: [STREET_LIGHT] });
  pavement(ctx, r);
}

/** The puddle on the pavement under the bell (its outline). */
const pud = (p: P) => {
  p.moveTo(250, KERB + 12);
  p.bezierCurveTo(330, KERB + 4, 470, KERB + 6, 540, KERB + 12);
  p.bezierCurveTo(574, KERB + 22, 560, H - 2, 500, H + 2);
  p.lineTo(236, H + 2);
  p.bezierCurveTo(200, H - 6, 214, KERB + 18, 250, KERB + 12);
  p.closePath();
};

/** The wet pavement in front of the step, right under us: dark flags shining with the night's rain, a puddle holding
 *  the bell's glow, the hall's light and the lamp's pool upside down. */
function pavement(ctx: Ctx, r: R): void {
  const box = { x: -4, y: KERB, w: W + 8, h: H - KERB + 4 };
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  const g = ctx.createLinearGradient(0, KERB, 0, H);
  g.addColorStop(0, '#1c2034');
  g.addColorStop(1, '#0c0e1a');
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  texture(ctx, 'stone', (p) => p.rect(box.x, box.y, box.w, box.h), box, { scale: 30, alpha: 0.25 });
  // the flags' joints, running towards us
  ctx.strokeStyle = rgba('#04050c', 0.8);
  ctx.lineWidth = 1.5;
  for (let i = -6; i <= 7; i++) {
    const x = 206 + i * 88;
    ctx.beginPath();
    ctx.moveTo(x, KERB);
    ctx.lineTo(206 + i * 120, H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-4, KERB + 17);
  ctx.lineTo(W + 4, KERB + 17);
  ctx.stroke();
  // the riser's shadow on the pavement
  const sg = ctx.createLinearGradient(0, KERB, 0, KERB + 9);
  sg.addColorStop(0, rgba('#020308', 0.9));
  sg.addColorStop(1, rgba('#020308', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(box.x, KERB, box.w, 9);
  // the puddle: a dark mirror, the lights upside down in it, broken by a ripple or two
  ctx.beginPath();
  pud(ctx);
  ctx.fillStyle = '#060814';
  ctx.fill();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // the bell, its plate and its glow (the plate's bottom is nearest the step, so it shows first)
  lightPool(ctx, BTN.x, KERB + 24, 80, 34, '#ff9a30', 0.6);
  lightPool(ctx, BTN.x, KERB + 24, 18, 26, '#ffe0a0', 0.8);
  ctx.fillStyle = rgba('#c88a30', 0.4);
  ctx.fillRect(PLATE.x - PLATE.hw + 6, KERB + 6, PLATE.hw * 2 - 12, 12);
  // the hall's light round the door's right edge and its pool of street light
  const gx = ks(DOOR.x1, SILL)[0] + 1;
  ctx.fillStyle = rgba('#ffb050', 0.5);
  ctx.fillRect(gx - 1.5, KERB + 6, 3, H - KERB);
  lightPool(ctx, SH.x + 40, KERB + 30, 70, 30, STREET.col, 0.3);
  // ripples: rings stretched flat, lit on their near side
  ctx.globalCompositeOperation = 'source-over';
  for (const [x, y, rx] of [[420, KERB + 24, 34], [478, KERB + 30, 18]] as const) {
    ctx.strokeStyle = rgba('#ffd890', 0.35);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.16, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#02030a', 0.6);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.16, 0, Math.PI + 0.1, TAU - 0.1);
    ctx.stroke();
  }
  ctx.restore();
  // the puddle's lip catching the light
  ctx.strokeStyle = rgba('#8aa0d8', 0.35);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  pud(ctx);
  ctx.stroke();
  // rain shine on the flags
  for (let i = 0; i < 30; i++) {
    const x = r() * W;
    const y = KERB + 4 + r() * (H - KERB);
    ctx.fillStyle = rgba(x > 330 ? '#ffc070' : '#8aa4e8', 0.15 + r() * 0.2);
    ctx.fillRect(x, y, 2 + r() * 6, 1);
  }
}

/** The coir doormat on the step's top in front of the door: its bristles catching the bell's light, WELCOME woven in. */
function mat(ctx: Ctx, r: R): void {
  const near = EDGE - 7;
  const far = SILL + 5;
  const [a0] = fl(MAT.x0, far);
  const [a1] = fl(MAT.x1, far);
  const shape = (p: P) => {
    p.moveTo(a0, far);
    p.lineTo(a1, far);
    p.lineTo(MAT.x1, near);
    p.lineTo(MAT.x0, near);
    p.closePath();
  };
  const box = { x: MAT.x0 - 2, y: far - 2, w: MAT.x1 - MAT.x0 + 4, h: near - far + 4 };
  L.contact(ctx, (MAT.x0 + MAT.x1) / 2, near + 1, (MAT.x1 - MAT.x0) * 0.52, 4, 0.8);
  L.lit(ctx, box, (c) => {
    solid(c, shape, box, 'canvas', '#c08a48', { line: CARD_LINE, ink: INK, depth: 0, texA: 0.6 });
    c.save();
    c.beginPath();
    shape(c);
    c.clip();
    for (let i = 0; i < 520; i++) {
      const t = r();
      const yy = far + t * (near - far);
      const xx = MAT.x0 + r() * (MAT.x1 - MAT.x0);
      c.strokeStyle = rgba(r() < 0.5 ? '#e8b878' : '#4a2a10', 0.35 + t * 0.25);
      c.lineWidth = 0.8 + t * 0.5;
      c.beginPath();
      c.moveTo(xx, yy);
      c.lineTo(xx + (r() - 0.5) * 1.5, yy - 1.5 - t * 3);
      c.stroke();
    }
    c.strokeStyle = rgba('#3a1e08', 0.65);
    c.lineWidth = 8;
    c.beginPath();
    shape(c);
    c.stroke();
    c.font = 'bold 30px Fredoka, sans-serif';
    c.textAlign = 'center';
    c.translate((MAT.x0 + MAT.x1) / 2, near - 6);
    c.scale(1, 0.42);
    c.fillStyle = rgba('#ffe0a0', 0.3);
    c.fillText('WELCOME', 0, -2);
    c.fillStyle = rgba('#24120a', 0.8);
    c.fillText('WELCOME', 0, 0);
    c.restore();
  }, { a: 1.2, rim: 0.6, rimW: 2, shadeK: 0.8, also: [STREET_LIGHT] });
}

// ——— the shadow ———

/** The foot's shadow on the door: Barefoot Bob's foot coming down onto the step, thrown by the street lamp behind us
 *  into its pool on the door, toes down and spread just above the sill, its leg running up out of the picture. Painted
 *  as the roster foot, made one dark shape and blurred. */
function shadow(ctx: Ctx): void {
  const f = litFoot('bob', STANCES.stomp.pose, SH.w, { leg: 420, light: {} });
  const k = Math.max(1, ctx.getTransform().a || 1);
  const pad = 20;
  const bw = SH.w + pad * 2;
  const bh = 300;
  const [c, x] = makeCanvas(Math.ceil(bw * k), Math.ceil(bh * k));
  x.scale(k, k);
  drawLitFoot(x, f, { tilt: 0.1, sx: 1, sy: 1, lift: 0 }, bw / 2, bh - pad, SH.w);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#0a1036';
  x.fillRect(0, 0, bw, bh);
  // the leg is further from the door than the toes: its shadow paler and softer the higher it goes
  x.globalCompositeOperation = 'destination-out';
  const fade = x.createLinearGradient(0, bh - pad - SH.y, 0, bh - pad - SH.w * 0.75);
  fade.addColorStop(0, 'rgba(0,0,0,0.72)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = fade;
  x.fillRect(0, 0, bw, bh);
  ctx.save();
  // only on the door
  ctx.beginPath();
  poly(ctx, ksRect(DOOR.x0, DOOR.top, DOOR.x1, SILL - 3));
  ctx.clip();
  // a soft penumbra, then the core (sharper where the foot is nearest the door, at its toes)
  ctx.filter = `blur(${(4 * k).toFixed(1)}px)`;
  ctx.globalAlpha = 0.45;
  ctx.drawImage(c, SH.x - bw / 2 - 3, SH.y - (bh - pad) - 2, bw + 6, bh + 4);
  ctx.filter = `blur(${(0.3 * k).toFixed(1)}px)`;
  ctx.globalAlpha = 0.9;
  ctx.drawImage(c, SH.x - bw / 2, SH.y - (bh - pad), bw, bh);
  ctx.filter = 'none';
  ctx.restore();
  c.width = 0;
}

function world(ctx: Ctx, r: R): void {
  brick(ctx, r);
  surroundAndGaps(ctx);
  door(ctx, r);
  L.surround(ctx, 0.75);
  // the street lamp behind us: a tall pool of its cool light on the door, the light the shadow is cast in (wider than
  // the shadow all round, so the shadow's edge and toes sit on lit paint)
  lightPool(ctx, SH.x + 6, 80, 124, 190, STREET.col, 0.85);
  lightPool(ctx, SH.x + 6, 96, 96, 140, '#a8c0ff', 0.55);
  // brightest low on the door round the toes, so they stand out sharp against it at shop size
  lightPool(ctx, SH.x, SILL - 22, 84, 26, '#c0d2ff', 0.4);
  gapGlow(ctx);
  night(ctx, r);
  // the bell's warm light over the brick round it and the door's right side
  L.pool(ctx, BTN.x - 20, BTN.y + 10, 220, 160, 0.4);
}

function front(ctx: Ctx, r: R): void {
  step(ctx, r);
  // the street lamp's pool runs on down the step in front of the door
  lightPool(ctx, SH.x + 6, SILL + 12, 150, 22, STREET.col, 0.3);
  // the bell's light across the step's top, the mat and the riser
  L.pool(ctx, BTN.x - 90, SILL + 30, 300, 46, 0.45);
  L.pool(ctx, BTN.x - 40, EDGE + 18, 270, 30, 0.45);
  // the hall's light under the door: a hot line along the sill and its spill on the step
  const [ua] = ks(DOOR.x0, SILL);
  const [ub] = ks(DOOR.x1, SILL);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sp = ctx.createLinearGradient(0, SILL, 0, SILL + 22);
  sp.addColorStop(0, rgba('#ffb050', 0.5));
  sp.addColorStop(1, rgba('#ff8a20', 0));
  ctx.fillStyle = sp;
  ctx.beginPath();
  ctx.moveTo(ua, SILL);
  ctx.lineTo(ub, SILL);
  ctx.lineTo(ub + 16, SILL + 22);
  ctx.lineTo(ua - 16, SILL + 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#fff0c0', 0.95);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ua + 2, SILL + 0.5);
  ctx.lineTo(ub - 2, SILL + 0.5);
  ctx.stroke();
  ctx.restore();
  landing(ctx, 1);
}

/** The foot's spot, glowing on the mat a second before it lands, right under its shadow's toes, in the bell's amber,
 *  its light spilling over the step's edge and down the riser. */
function landing(ctx: Ctx, a: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  lightPool(ctx, SPOT.x, SPOT.y, SPOT.rx * 1.7, SPOT.ry * 2.6, '#ff7a10', 0.55 * a);
  lightPool(ctx, SPOT.x, SPOT.y, SPOT.rx * 0.9, SPOT.ry * 1.1, '#ffa030', 0.45 * a);
  lightPool(ctx, SPOT.x, EDGE + 2, SPOT.rx * 1.4, 10, '#ff9a30', 0.4 * a);
  lightPool(ctx, SPOT.x, EDGE + 22, SPOT.rx * 1.2, 22, '#ff8a20', 0.2 * a);
  for (const [w, col, al] of [[10, '#ff6a00', 0.45], [4, '#ff9a20', 0.7], [1.8, '#ffe8b0', 0.95]] as const) {
    ctx.strokeStyle = rgba(col, al * a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(SPOT.x, SPOT.y, SPOT.rx, SPOT.ry, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** The night beyond the porch's side, past the brick pier on the left: a navy sky with stars, a hedge, a far lamp. */
function night(ctx: Ctx, r: R): void {
  const edge = (y: number) => ks(DOOR.x0 - 46, y)[0];
  const out = (p: P) => {
    p.moveTo(-2, -2);
    p.lineTo(edge(-2), -2);
    p.lineTo(edge(SILL), SILL);
    p.lineTo(-2, SILL);
    p.closePath();
  };
  ctx.save();
  ctx.beginPath();
  out(ctx);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, SILL);
  g.addColorStop(0, '#0a1440');
  g.addColorStop(1, '#2a3c80');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 60, SILL);
  for (let i = 0; i < 9; i++) twinkle(ctx, 3 + r() * 30, 8 + r() * 120, 2 + r() * 3, 0.5 + r() * 0.5, 0, '#dfe8ff');
  // the hedge over the garden wall, a dark mass with a cool top edge
  ctx.fillStyle = '#060a1c';
  ctx.beginPath();
  ctx.moveTo(-2, SILL);
  for (let x = -2; x <= 50; x += 6) ctx.lineTo(x, SILL - 52 - Math.sin(x * 0.4) * 4 - r() * 5);
  ctx.lineTo(50, SILL);
  ctx.fill();
  ctx.restore();
  // the pier's edge against it, catching the street's blue
  ctx.strokeStyle = rgba('#8aa4ff', 0.6);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(edge(-2), -2);
  ctx.lineTo(edge(SILL), SILL);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.stroke();
}

/** The shadow's sprite: its 152-unit canvas and penumbra, with room for the beat's 8% growth about its toes. */
const SHADOW_BOX = { x: SH.x - 95, y: 0, w: 190, h: SILL };

export const DOORBELL_CARD: CardSceneSpec = {
  id: 'doorbell',
  frame: 'window',
  motion: 'idle',
  focus: { x: 316, y: 150, r: 130 },
  budget: RARE_BUDGET,
  textures: ['stone', 'wood', 'brushed'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      world(ctx, r);
      bell(ctx);
      L.bloom(ctx, 0.55, 70);
      front(ctx, r);
    } },
    { id: 'shadow', motion: 'sprite', box: SHADOW_BOX, draw: (ctx) => shadow(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }),
  shade: L.shade({ w: W, h: H }, 0.5),
};

// ——— live: the rain (the ambient) ———

/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand: the same every loop). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The rain's light where it is: the bell's amber near it (and the spot's on the mat), the street lamp's blue over the
 *  door, and a little of the lamp's blue everywhere (it's behind us: the rain between us and the door catches it).
 *  [amber, blue]. */
function rainLight(x: number, y: number): [number, number] {
  const da = Math.hypot(x - BTN.x, (y - BTN.y) * 0.9);
  const amber = Math.exp(-((da / 150) ** 2)) + 0.35 * Math.exp(-(((x - SPOT.x) / 110) ** 2) - ((y - SILL - 20) / 40) ** 2);
  const blue = 0.45 + 0.55 * Math.exp(-(((x - SH.x) / 120) ** 2) - ((y - 90) / 170) ** 2);
  return [amber, blue];
}

/** A drop's streak or splash colour from its light (amber #ffc070 … the street's blue #a4bcff), or null if it's too
 *  faint to draw. */
function rainCol(x: number, y: number, a: number): string | null {
  const [am, bl] = rainLight(x, y);
  const w = am / (am + bl);
  const al = a * Math.min(1, am + bl);
  if (al < 0.01) return null;
  return `rgba(${Math.round(164 + 91 * w)},${Math.round(188 + 4 * w)},${Math.round(255 - 143 * w)},${al.toFixed(3)})`;
}

/** Where a drop lands, by its depth z (0 far … 1 near): the far ones on the step's top in front of the door, the middle
 *  ones on the pavement, the near ones past the card's foot. */
const landY = (z: number, j: number): number => (z < 0.3 ? SILL + 8 + j * (EDGE - SILL - 12) : z < 0.75 ? KERB + 6 + j * (H - KERB - 8) : H + 40);
/** The rain's slant (x per y: a breath of wind from the right). */
const SLANT = -0.09;

/** The ambient: rain coming down past the porch all loop, a function of the loop's phase p: each drop falls the card a
 *  whole number of times a loop (it comes round off the card's top), a streak as long as its speed, the nearer drops
 *  longer, faster and wider; lit amber by the bell near it and blue by the street lamp over the door; the far ones
 *  splash on the step, the middle ones on the pavement, and drops ring the puddle under the bell, each ripple a whole
 *  number of times a loop. */
function rainAmbient(k: CardLive): RareAmbient {
  const n = k.calm ? 34 : 104;
  const drops = Array.from({ length: n }, (_, i) => {
    const z = h01(i, 1);
    const gy = landY(z, h01(i, 2));
    const len = 7 + z * 14;
    return {
      x0: -20 + h01(i, 3) * (W + 40),
      f0: h01(i, 7),
      c: 9 + Math.round(z * 4) + (h01(i, 5) < 0.5 ? 0 : 1),
      z,
      gy,
      len,
      // (from above the card's top to its landing, and its own length on: its tail comes down too)
      d: gy + 30 + len,
      w: 0.7 + z * 0.8,
      a: 0.32 + z * 0.3 + h01(i, 6) * 0.12,
    };
  });
  /** The puddle's ripples: where, how wide they spread, how many times a loop. */
  const rings = Array.from({ length: k.calm ? 4 : 9 }, (_, i) => ({
    x: 262 + h01(i, 11) * 270,
    y: KERB + 14 + h01(i, 12) * 22,
    r: 10 + h01(i, 13) * 14,
    c: 3 + Math.floor(h01(i, 14) * 3),
    f0: h01(i, 15),
  }));
  return {
    draw(ctx, p) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const d of drops) {
        const f = (d.f0 + d.c * p) % 1;
        const head = -30 + f * d.d;
        const y1 = Math.min(head, d.gy);
        const y0 = head - d.len;
        if (y0 < d.gy) {
          // (its tail running into the ground fades it, so it never ends as a dot that winks out; thinner over the
          // foot's shadow, so its toes stay crisp)
          const x1 = d.x0 + y1 * SLANT;
          const over = y1 < SILL ? Math.exp(-(((x1 - SH.x) / 80) ** 2)) : 0;
          const col = rainCol(x1, y1, d.a * Math.min(1, (y1 - y0) / 4) * (1 - 0.35 * over));
          if (col) {
            ctx.strokeStyle = col;
            ctx.lineWidth = d.w;
            ctx.beginPath();
            ctx.moveTo(d.x0 + y0 * SLANT, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
        }
        // its splash where it lands (in view): a little flat ring of spray flicked out round it, gone by the time its
        // tail is down
        const s = (head - d.gy) / d.len;
        if (s > 0 && s < 1 && d.gy < H) {
          const x = d.x0 + d.gy * SLANT;
          const col = rainCol(x, d.gy - 2, 0.95 * Math.min(1, s * 5) * (1 - s));
          if (!col) continue;
          ctx.strokeStyle = col;
          ctx.lineWidth = 0.9;
          const rr = (1 + 3.5 * s) * (0.7 + d.z);
          ctx.beginPath();
          ctx.ellipse(x, d.gy - 0.6, rr, rr * 0.3, 0, Math.PI + 0.3, TAU - 0.3);
          ctx.stroke();
        }
      }
      // the puddle's ripples: rings stretched flat, spreading and fading, lit on their near side
      ctx.beginPath();
      pud(ctx);
      ctx.clip();
      for (const r of rings) {
        const f = (r.f0 + r.c * p) % 1;
        if (f > 0.7) continue;
        const v = f / 0.7;
        const rx = 1.5 + r.r * v;
        const a = (1 - v) ** 1.4 * Math.min(1, v * 12);
        const col = rainCol(r.x, r.y - 30, 0.9 * a);
        if (!col) continue;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rx, rx * 0.17, 0, 0.15, Math.PI - 0.15);
        ctx.stroke();
        if (v > 0.25) {
          const ix = rx * 0.55;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, ix, ix * 0.17, 0, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    },
  };
}

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.6;

registerCardScene(
  DOORBELL_CARD,
  rareLive({
    loop: 5,
    at: 1.6,
    dur: DUR,
    sprites: { shadow: 1 },
    setup(k) {
      const sh = k.sprite('shadow');
      sh.pivot = [SH.x, SILL];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the shadow leans in towards the door as the bell rings, and back
          const lean = bump(u, 0.4);
          sh.scaleX = sh.scaleY = 1 + 0.08 * lean;
          sh.y = 7 * lean;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the button flares (on over its first 0.1 s), rings of light pulse out of it
          const f = flash(u, 0.5, 0.1 / DUR);
          glowFast(ctx, BTN.x, BTN.y, 160, '#ffa83a', 0.5 * f);
          glowFast(ctx, BTN.x, BTN.y, 50, '#fff4d8', 0.7 * f);
          // and the foot's spot on the mat flares with it
          landing(ctx, 0.9 * f);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 3; i++) {
            const v = (u - i * 0.16) / 0.55;
            if (v <= 0 || v >= 1) continue;
            ctx.strokeStyle = rgba('#ffc060', 0.75 * (1 - v) * rise(v, 0.12));
            ctx.lineWidth = 4 * (1 - v) + 1;
            ctx.beginPath();
            ctx.arc(BTN.x, BTN.y, BTN.r + 16 + v * 90, 0, TAU);
            ctx.stroke();
          }
          ctx.restore();
          if (u > 0.05 && u < 0.6) twinkle(ctx, BTN.x + BTN.r * 0.7, BTN.y - BTN.r * 0.8, 18, bump((u - 0.05) / 0.55, 0.3));
        },
      };
    },
    ambient: rainAmbient,
  }),
);
