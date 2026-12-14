// Fridge Magnet's card (Rare: a still and one idle beat; the Rare gate, FM3, the ice house). We're inside an old ice
// house on a country estate, looking out of its low brick door at the garden in high summer: a lawn, a border of
// roses and lupins, a stone urn, the hedge and the trees, all hot and gold. In here it's winter: frosted brick, blocks
// of ice stacked in straw, and on them the pizzas kept fresh, rimed and glowing a cold blue. A foot has stepped onto
// the threshold out of the sun and stands there shivering. Every few seconds a drip falls from an icicle over the door
// and a puff of frost rolls out of the dark along the floor, round the foot, which shivers hard.
//
// Far to near: the garden (in the door), the ice house's frosted brick round the door, the ice and the pizzas, the
// straw floor in the door's light (painted once); the foot (a sprite that shivers). Live: the beat (the drip, the
// frost puff, the shiver lines).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, lightPool, solid, within } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { bricks } from '../../art/scene/materials';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive } from '../../art/scene/rare';
import { cloud, skyFill } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The door: its middle, its half width, the spring of its round arch and its threshold. */
const DOOR = { cx: 300, hw: 92, spring: 104, sill: 236 };
/** The foot on the threshold. */
const FOOT = { id: 'bob', x: 300, y: DOOR.sill + 2, w: 106 };
/** The icicle the drip falls from, and where it lands. */
const DRIP = { x: 236, y: 52, land: 262 };

const doorPath = (p: Path2D | CanvasPath, grow = 0) => {
  const { cx, hw, spring, sill } = DOOR;
  p.moveTo(cx - hw - grow, sill + grow);
  p.lineTo(cx - hw - grow, spring);
  p.arc(cx, spring, hw + grow, Math.PI, 0);
  p.lineTo(cx + hw + grow, sill + grow);
  p.closePath();
};

/** The foot in the door: the ice house's cold glow on its front, the sun hot on its edges from behind. */
const LIGHT: FootLight = {
  key: { from: [-0.4, -0.5], lit: '#fff0e4', shade: '#7a6a88' },
  wash: '#fff4ec',
  bounce: { col: '#8ab8e8', a: 0.22, h: 0.3 },
  rims: [
    { from: [0.8, -0.6], col: '#ffd890', a: 0.95, w: 2.6 },
    { from: [-0.8, -0.6], col: '#ffe6a8', a: 0.8, w: 2.2 },
  ],
  fade: [270, 222],
};

// ——— the garden ———

/** The garden in the door: hot blue sky, trees and a clipped hedge, a lawn running to us with a rose border, a stone
 *  urn on a plinth. */
function garden(ctx: Ctx, r: R): void {
  const { cx, hw, spring, sill } = DOOR;
  const x0 = cx - hw;
  const x1 = cx + hw;
  const top = spring - hw;
  skyFill(ctx, { x: x0, y: top, w: hw * 2, h: 110 }, [
    [0, '#4a9ae0'],
    [0.7, '#a8d4f4'],
    [1, '#fff0c8'],
  ]);
  lightPool(ctx, x1 - 20, top + 20, 90, 70, '#fff8d8', 0.55, 'screen');
  cloud(ctx, r, cx - 30, top + 34, 70, 18, { lit: '#ffffff', body: '#f4f6fa', shadow: '#b8c4dc', sunX: 0, sunY: 0, rim: 0.4 });
  // trees, then the hedge
  const hz = top + 110;
  for (let i = 0; i < 9; i++) {
    const x = x0 + r() * hw * 2;
    const rr = 16 + r() * 18;
    const y = hz - 22 - r() * 22;
    const g = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.4, 0, x, y, rr);
    g.addColorStop(0, '#c8e090');
    g.addColorStop(1, '#4a8040');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  solid(ctx, (p) => p.roundRect(x0 - 10, hz - 22, hw * 2 + 20, 26, 6), { x: x0 - 10, y: hz - 22, w: hw * 2 + 20, h: 26 }, 'fur', '#4a7a3a', { line: CARD_LINE * 0.5 });
  ctx.fillStyle = rgba('#e8f8b0', 0.35);
  ctx.fillRect(x0, hz - 22, hw * 2, 3);
  // the lawn, sunlit, mown in stripes
  const lg = ctx.createLinearGradient(0, hz, 0, sill);
  lg.addColorStop(0, '#9ccc5a');
  lg.addColorStop(1, '#6aa83a');
  ctx.fillStyle = lg;
  ctx.fillRect(x0, hz, hw * 2, sill - hz);
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = rgba(k % 2 ? '#d8f0a0' : '#4a8a2a', 0.18);
    ctx.beginPath();
    const a = x0 + (k / 6) * hw * 2;
    const b = x0 + ((k + 1) / 6) * hw * 2;
    ctx.moveTo(cx + (a - cx) * 0.3, hz);
    ctx.lineTo(cx + (b - cx) * 0.3, hz);
    ctx.lineTo(cx + (b - cx) * 2.2, sill);
    ctx.lineTo(cx + (a - cx) * 2.2, sill);
    ctx.fill();
  }
  // the border on the left: roses and lupins
  for (let i = 0; i < 26; i++) {
    const x = x0 + r() * 60;
    const y = hz + 4 + r() * 26;
    ctx.fillStyle = mix('#3a6a2a', '#6a9a3a', r());
    ctx.beginPath();
    ctx.arc(x, y, 6 + r() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 22; i++) {
    const x = x0 + 4 + r() * 58;
    const y = hz + r() * 26;
    const col = ['#f05a7a', '#ffd0dc', '#c070e0', '#fff4f0', '#ff9a5a'][i % 5];
    if (i % 3 === 0) {
      // a lupin spire
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = mix(col, '#ffffff', k * 0.1);
        ctx.beginPath();
        ctx.arc(x, y - k * 3.4, 2.6 - k * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.5);
      ctx.beginPath();
      ctx.arc(x - 1, y - 1, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // the stone urn on its plinth, on the right of the lawn
  const ux = x1 - 44;
  const uy = hz + 28;
  groundShadow(ctx, ux + 10, uy + 2, 22, 4, 0.35, '#2a4a1a');
  solid(ctx, (p) => p.rect(ux - 10, uy - 22, 20, 22), { x: ux - 10, y: uy - 22, w: 20, h: 22 }, 'stone', '#e0d6c0', { line: CARD_LINE * 0.6 });
  solid(ctx, (p) => {
    p.moveTo(ux - 18, uy - 40);
    p.quadraticCurveTo(ux - 16, uy - 24, ux - 5, uy - 22);
    p.lineTo(ux + 5, uy - 22);
    p.quadraticCurveTo(ux + 16, uy - 24, ux + 18, uy - 40);
    p.closePath();
  }, { x: ux - 18, y: uy - 40, w: 36, h: 18 }, 'stone', '#e8dec8', { line: CARD_LINE * 0.6 });
  for (let k = 0; k < 7; k++) {
    ctx.fillStyle = k % 2 ? '#e04a6a' : '#5a9a3a';
    ctx.beginPath();
    ctx.arc(ux - 14 + k * 4.6, uy - 43 - (k % 3) * 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // the heat: a gold haze over it all
  lightPool(ctx, cx + 30, hz, hw * 1.4, 80, '#ffe0a0', 0.22, 'screen');
}

// ——— the ice house ———

/** The ice house's inside wall round the door: old brick rimed with frost, blue in the dark, the door's deep reveal
 *  (the wall's thickness) lit by the sun at its edges, icicles hanging from the arch. */
function wall(ctx: Ctx, r: R): void {
  const out = new Path2D();
  out.rect(0, 0, W, H);
  doorPath(out, 22);
  ctx.save();
  ctx.clip(out, 'evenodd');
  bricks(ctx, r, { x: 0, y: 0, w: W, h: H }, ['#4a5a72', '#3e4c64', '#56647a', '#44506a', '#5a6a84'], '#2a3448', 52, 22);
  // frost on the brick: a pale rime in drifts, thicker low down and near the ice
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#c8dcf0', { over: true, vary: 0.8, cells: 5, warm: '#e8f4ff', cool: '#6a84a8', grain: 0.4, seed: 52 });
  const fg = ctx.createLinearGradient(0, 0, 0, H);
  fg.addColorStop(0, rgba('#0a1020', 0.55));
  fg.addColorStop(0.5, rgba('#0a1020', 0.2));
  fg.addColorStop(1, rgba('#c8e0ff', 0.15));
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 400; i++) {
    const x = r() * W;
    const y = r() * H;
    ctx.fillStyle = rgba('#eaf6ff', 0.25 + r() * 0.35);
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.restore();
  // the reveal: the wall's depth round the opening, its soffit and jambs, cold inside and catching the sun at the edge
  const rev = new Path2D();
  doorPath(rev, 22);
  doorPath(rev, 0);
  ctx.save();
  ctx.clip(rev, 'evenodd');
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#6a7a94', { vary: 0.5, cells: 4, warm: '#9aaac0', cool: '#3a4660', grain: 0.4, seed: 53 });
  const sg = ctx.createRadialGradient(DOOR.cx, DOOR.spring + 40, DOOR.hw, DOOR.cx, DOOR.spring + 40, DOOR.hw + 30);
  sg.addColorStop(0, rgba('#ffe0a0', 0.75));
  sg.addColorStop(0.35, rgba('#ffc880', 0.2));
  sg.addColorStop(1, rgba('#0a1020', 0.35));
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  ctx.strokeStyle = rgba('#0a1020', 0.9);
  ctx.lineWidth = CARD_LINE;
  const o = new Path2D();
  doorPath(o, 22);
  ctx.stroke(o);
  ctx.strokeStyle = rgba('#fff0c0', 0.9);
  ctx.lineWidth = 2;
  const i = new Path2D();
  doorPath(i, 0);
  ctx.stroke(i);
  // the threshold: a worn stone step, lit hot from outside along its front
  solid(ctx, (p) => p.rect(DOOR.cx - DOOR.hw - 30, DOOR.sill, DOOR.hw * 2 + 60, 12), { x: DOOR.cx - DOOR.hw - 30, y: DOOR.sill, w: DOOR.hw * 2 + 60, h: 12 }, 'stone', '#8a96a8', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = rgba('#ffe8b0', 0.75);
  ctx.fillRect(DOOR.cx - DOOR.hw, DOOR.sill, DOOR.hw * 2, 2);
  // icicles along the arch's outer edge
  for (let k = 0; k < 15; k++) {
    const a = Math.PI + ((k + 0.5) / 15) * Math.PI;
    const x = DOOR.cx + Math.cos(a) * (DOOR.hw + 12);
    const y = DOOR.spring + Math.sin(a) * (DOOR.hw + 12);
    icicle(ctx, x, y, 8 + ((k * 7) % 5) * 5 + (Math.abs(Math.cos(a)) < 0.5 ? 6 : 0), 3 + (k % 3));
  }
  icicle(ctx, DRIP.x, DRIP.y - 12, 26, 5);
}

/** An icicle: a thin tapering cone, glassy, lit along one side, a bead at its tip. */
function icicle(ctx: Ctx, x: number, y: number, len: number, w: number): void {
  const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
  g.addColorStop(0, rgba('#ffffff', 0.9));
  g.addColorStop(0.4, rgba('#b8dcff', 0.75));
  g.addColorStop(1, rgba('#4a7aaa', 0.8));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 0.4, y + len * 0.5, x, y + len);
  ctx.quadraticCurveTo(x + w * 0.4, y + len * 0.5, x + w, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#1a2a44', 0.6);
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** A block of ice: a cube seen a little from above, its faces clear blue with cracks and bubbles inside, frosted on top,
 *  a bright glassy edge, the cold glowing out of it. */
function block(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, d: number, side: -1 | 1): void {
  const dx = d * 0.55 * side;
  const front = (p: Path2D | CanvasPath) => p.rect(x, y, w, h);
  const top = (p: Path2D | CanvasPath) => {
    p.moveTo(x, y);
    p.lineTo(x + dx, y - d * 0.5);
    p.lineTo(x + w + dx, y - d * 0.5);
    p.lineTo(x + w, y);
    p.closePath();
  };
  const sideF = (p: Path2D | CanvasPath) => {
    const sx = side > 0 ? x + w : x;
    p.moveTo(sx, y);
    p.lineTo(sx + dx, y - d * 0.5);
    p.lineTo(sx + dx, y + h - d * 0.5);
    p.lineTo(sx, y + h);
    p.closePath();
  };
  const fill = (path: (p: Path2D) => void, a: string, b: string, gx: number) => {
    const p = new Path2D();
    path(p);
    const g = ctx.createLinearGradient(x, y - d, x + gx, y + h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fill(p);
    ctx.strokeStyle = rgba('#0e1a30', 0.75);
    ctx.lineWidth = 1.6;
    ctx.stroke(p);
  };
  fill(sideF, '#4a8ac0', '#24507a', w);
  fill(front, '#9ad4ff', '#3a7ab8', w * 0.6);
  fill(top, '#f4fbff', '#c4e4ff', w);
  within(ctx, front, () => {
    // inside it: a cloudy core, cracks, bubbles
    glowFast(ctx, x + w * 0.45, y + h * 0.5, Math.min(w, h) * 0.5, '#e8f8ff', 0.5);
    ctx.strokeStyle = rgba('#ffffff', 0.55);
    ctx.lineWidth = 0.9;
    for (let k = 0; k < 4; k++) {
      let px = x + r() * w;
      let py = y + r() * h;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let s = 0; s < 4; s++) {
        px += (r() - 0.5) * w * 0.4;
        py += (r() - 0.3) * h * 0.3;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = rgba('#ffffff', 0.5);
      ctx.beginPath();
      ctx.arc(x + r() * w, y + r() * h, 0.8 + r() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // a glassy streak
    ctx.fillStyle = rgba('#ffffff', 0.35);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y);
    ctx.lineTo(x + w * 0.24, y);
    ctx.lineTo(x + w * 0.08, y + h);
    ctx.lineTo(x - w * 0.04, y + h);
    ctx.fill();
  });
  // the bright front top edge
  ctx.strokeStyle = rgba('#ffffff', 0.9);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 1);
  ctx.lineTo(x + w - 2, y + 1);
  ctx.stroke();
}

/** A pizza kept on the ice: lying flat, seen edge-on from a little above, rimed with frost, the toppings dulled with
 *  cold and a blue glow on it. */
function pizza(ctx: Ctx, r: R, x: number, y: number, rx: number): void {
  const ry = rx * 0.32;
  groundShadow(ctx, x, y + ry * 0.6, rx * 0.9, ry * 0.4, 0.4, '#0a1428');
  // the crust's edge, then its top
  solid(ctx, (p) => p.ellipse(x, y + 4, rx, ry, 0, 0, Math.PI * 2), { x: x - rx, y: y - ry + 4, w: rx * 2, h: ry * 2 }, 'skin', '#c8a070', { line: CARD_LINE * 0.8 });
  solid(ctx, (p) => p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2), { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }, 'skin', '#e0b878', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = '#c86a5a';
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.82, ry * 0.76, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4e4c0';
  for (let k = 0; k < 7; k++) {
    ctx.beginPath();
    ctx.ellipse(x + (r() - 0.5) * rx * 1.2, y + (r() - 0.5) * ry * 1.1, rx * 0.16, ry * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = '#9a3a3a';
    ctx.beginPath();
    ctx.ellipse(x + (r() - 0.5) * rx * 1.2, y + (r() - 0.5) * ry * 1.1, rx * 0.09, ry * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the frost and the cold glow over it
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = rgba('#bfe0ff', 0.4);
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  for (let k = 0; k < 40; k++) {
    ctx.fillStyle = rgba('#ffffff', 0.4 + r() * 0.4);
    ctx.fillRect(x + (r() - 0.5) * rx * 2, y + (r() - 0.5) * ry * 2, 1.4, 1.4);
  }
  ctx.restore();
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 1, ry - 1, 0, Math.PI * 1.05, Math.PI * 1.7);
  ctx.stroke();
}

/** The stores either side of the door: the ice in its straw, the pizzas stacked on it, all glowing cold. */
function stores(ctx: Ctx, r: R): void {
  // the floor: straw scattered on stone, dark at the edges, the door's sun in a long gold pool
  const fl = new Path2D();
  fl.rect(0, DOOR.sill + 12, W, H);
  ctx.save();
  ctx.clip(fl);
  surface(ctx, r, { x: 0, y: DOOR.sill, w: W, h: H - DOOR.sill }, '#4a4a5a', { vary: 0.5, cells: 4, warm: '#7a6a5a', cool: '#20283a', grain: 0.4, seed: 61 });
  lightPool(ctx, DOOR.cx, H, DOOR.hw * 1.5, 50, '#ffd890', 0.55, 'screen');
  for (let i = 0; i < 220; i++) {
    const x = r() * W;
    const y = DOOR.sill + 12 + r() * (H - DOOR.sill);
    const a = r() * Math.PI;
    const l = 4 + r() * 9;
    const lit = Math.abs(x - DOOR.cx) < DOOR.hw * 1.2;
    ctx.strokeStyle = rgba(lit ? '#ffe0a0' : '#a89a70', 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4);
    ctx.stroke();
  }
  ctx.restore();
  // the cold of the stores: a blue glow off the ice
  lightPool(ctx, 90, 210, 150, 110, '#8ac8ff', 0.3, 'screen');
  lightPool(ctx, 480, 210, 140, 110, '#8ac8ff', 0.3, 'screen');
  // left: the ice stacked three and two, with pizzas on top
  block(ctx, r, -20, 222, 96, 80, 34, 1);
  block(ctx, r, 78, 232, 92, 70, 30, 1);
  block(ctx, r, 8, 152, 92, 70, 32, 1);
  block(ctx, r, -40, 86, 70, 66, 28, 1);
  pizza(ctx, r, 66, 140, 46);
  pizza(ctx, r, 66, 130, 44);
  pizza(ctx, r, 140, 222, 34);
  // right: two blocks and a tall stack of pizzas
  block(ctx, r, 410, 226, 104, 76, 34, -1);
  block(ctx, r, 506, 166, 80, 64, 30, -1);
  for (let k = 0; k < 5; k++) pizza(ctx, r, 466, 216 - k * 10, 50 - k);
  pizza(ctx, r, 536, 158, 38);
  // straw tufts round the blocks' feet
  for (const [x, y] of [[80, 300], [170, 300], [410, 300], [520, 230]] as const) {
    for (let k = 0; k < 18; k++) {
      ctx.strokeStyle = rgba(mix('#c8a860', '#806a3a', r()), 0.85);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + (r() - 0.5) * 30, y);
      ctx.lineTo(x + (r() - 0.5) * 40, y - 4 - r() * 12);
      ctx.stroke();
    }
  }
}

function house(ctx: Ctx, r: R): void {
  ctx.save();
  const d = new Path2D();
  doorPath(d, 0);
  ctx.clip(d);
  garden(ctx, r);
  ctx.restore();
  wall(ctx, r);
  stores(ctx, r);
  // the cold lying on the floor: a low frost fog drifting over the straw
  for (let k = 0; k < 16; k++) {
    const x = (k / 15) * W + (r() - 0.5) * 30;
    const y = H - 14 - r() * 22;
    glowFast(ctx, x, y, 34 + r() * 20, '#d8ecff', 0.28);
  }
  // the sun's light through the door in the cold air: a faint gold shaft onto the floor
  lightPool(ctx, DOOR.cx, DOOR.sill + 30, DOOR.hw * 1.3, 30, '#ffe0a0', 0.25, 'screen');
}

// ——— the foot ———

function foot(ctx: Ctx): void {
  // its shadow, cast by the sun behind it, stretching in at us across the step and the straw
  ctx.save();
  const sg = ctx.createLinearGradient(0, FOOT.y, 0, H);
  sg.addColorStop(0, rgba('#0a1020', 0.6));
  sg.addColorStop(1, rgba('#0a1020', 0.1));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(FOOT.x - FOOT.w * 0.42, FOOT.y);
  ctx.lineTo(FOOT.x + FOOT.w * 0.42, FOOT.y);
  ctx.lineTo(FOOT.x + FOOT.w * 0.62, H);
  ctx.lineTo(FOOT.x - FOOT.w * 0.62, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  groundShadow(ctx, FOOT.x, FOOT.y, FOOT.w * 0.45, 5, 0.5, '#0a1020');
  const f = litFoot(FOOT.id, STANCES.flinch.pose, FOOT.w, { leg: 60, light: LIGHT });
  drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, FOOT.x, FOOT.y, FOOT.w);
  shivers(ctx, 0.75, 0);
}

/** Shiver marks either side of the foot: little white zigzags (`a` their strength, `k` how far out they've shaken). */
function shivers(ctx: Ctx, a: number, k: number): void {
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const x = FOOT.x + side * (FOOT.w * 0.56 + j * 9 + k * 8);
      const y = FOOT.y - 30 - j * 14;
      for (const [col, w] of [['#1a2440', 4], ['#f4fbff', 2]] as const) {
        ctx.strokeStyle = rgba(col, a * (col === '#1a2440' ? 0.5 : 1));
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + side * 4, y - 4.5);
        ctx.lineTo(x, y);
        ctx.lineTo(x + side * 4, y + 4.5);
        ctx.stroke();
      }
    }
  }
}

export const FRIDGE_CARD: CardSceneSpec = {
  id: 'fridge',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 180, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'house', draw: (ctx, r) => house(ctx, r) },
    { id: 'foot', motion: 'sprite', box: { x: FOOT.x - 86, y: FOOT.y - 150, w: 172, h: H - FOOT.y + 150 }, draw: (ctx) => foot(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8f4ff', 0.04, { warm: '#ffd890', cool: '#7aa8e0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#060a18', 0.6),
};

registerCardScene(
  FRIDGE_CARD,
  rareLive({
    loop: 5,
    at: 2.6,
    dur: 1.8,
    sprites: { foot: 1 },
    setup(k) {
      const ft = k.sprite('foot');
      ft.pivot = [FOOT.x, FOOT.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the drip lands at 0.3; the frost reaches the foot at 0.45 and it shivers hard, then settles
          const s = u < 0.4 ? 0 : bump((u - 0.4) / 0.6, 0.12);
          ft.x = Math.sin(u * 140) * 2.6 * s;
          ft.scaleY = 1 - 0.05 * s;
          ft.scaleX = 1 + 0.03 * s;
        },
        rest() {
          u0 = -1;
          ft.x = 0;
          ft.scaleX = 1;
          ft.scaleY = 1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the drip: swells on the icicle's tip, falls, splashes in a ring
          if (u < 0.32) {
            const fall = Math.max(0, (u - 0.12) / 0.2);
            const y = DRIP.y + 14 + fall * fall * (DRIP.land - DRIP.y - 14);
            const rr = 2.4 + Math.min(1, u / 0.12) * 1.4;
            ctx.fillStyle = rgba('#dff2ff', 0.95);
            ctx.strokeStyle = rgba('#1a3a6a', 0.8);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(DRIP.x, y, rr, rr * (1 + fall * 0.6), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            const v = (u - 0.32) / 0.68;
            ctx.strokeStyle = rgba('#e8f6ff', 0.8 * (1 - v));
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(DRIP.x, DRIP.land, 6 + v * 26, 2 + v * 6, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          // the frost puff: white-blue billows rolling out from the ice on both sides along the floor, round the foot
          const p = Math.max(0, (u - 0.2) / 0.8);
          if (p > 0) {
            const a = Math.sin(Math.min(1, p) * Math.PI) * 0.85;
            for (let i = 0; i < 12; i++) {
              const side = i % 2 ? 1 : -1;
              const lane = (i >> 1) / 6;
              const x = DOOR.cx + side * (240 - p * (150 + lane * 60));
              const y = 262 + lane * 26 - p * 18 - Math.sin(i * 1.7) * 6;
              const s = 16 + p * 22 + lane * 10;
              glowFast(ctx, x, y, s * 1.6, '#a8d4ff', a * 0.6);
              ctx.fillStyle = rgba('#f2f9ff', a * 0.8);
              ctx.beginPath();
              ctx.ellipse(x, y, s, s * 0.55, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // the shiver marks shaken out wider while it shivers
          if (u > 0.42 && u < 0.85) shivers(ctx, Math.sin(((u - 0.42) / 0.43) * Math.PI), 1 + Math.sin(u * 140) * 0.3);
        },
      };
    },
  }),
);
