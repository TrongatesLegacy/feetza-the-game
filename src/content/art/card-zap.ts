// Garlic Lightning's card (Rare: a still and one idle beat; the Rare gate, GL3, the cellar bulb). From the bottom of a
// wine cellar's stone steps, looking up under its brick vault: the one bare bulb hanging from the vault on its cord is
// a garlic bulb, glowing warm through its papery skin. Two feet are coming down the steps from the bright doorway at
// the top, Clumsy Clara nearer, Pedicure Patty behind her. Barrels on their sides in the corner, cobwebs in the vault.
// Every few seconds the bulb buzzes, flickers, flares violet-white and arcs: to Clara, and on from Clara to Patty, as
// Garlic Lightning chains in play; both jolt; it settles back to its warm glow.
//
// Far to near: the doorway and the steps, the vault, the barrels (painted once); Patty and Clara (sprites that jolt);
// the bulb (a sprite that squashes as it fires); the arcs (a sprite of light, shown in the beat). Live: the beat.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowAt, glowFast, groundShadow, lightPool, rim, solid, within } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { bolt, strike } from '../../art/scene/fx';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, flash, rareLive, spring, squash } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The bulb: its centre and half width, hung on its cord from the vault's crown. */
const BULB = { x: 196, y: 104, r: 30 };
/** The stair: one-point up to the doorway; step i's riser runs from its foot y down to its nosing. */
const DOOR = { x: 368, y: 50, w: 64, h: 66 };
const STEPS = 10;
/** The feet: on their steps (the step's tread line), how big. */
const NEAR = { step: 2, w: 112, dx: -18 };
const FAR = { step: 6, w: 72, dx: 12 };
/** The arc's colours: the garlic's violet-white, not the storm's blue. */
const ARC = { glow: '#b48cff', body: '#efe0ff', core: '#ffffff' };

/** Step i: the y of its tread (its riser's top), its riser's height, its centre and half width. */
function step(i: number): { y: number; h: number; cx: number; hw: number } {
  const t = i / STEPS;
  const s = (1 - t) ** 1.15;
  const y0 = H + 6;
  // (the risers stack from the bottom of the picture up to the doorway's sill)
  let y = y0;
  let h = 0;
  for (let j = 0; j <= i; j++) {
    const sj = (1 - j / STEPS) ** 1.15;
    h = 7 + 23 * sj;
    y -= h;
  }
  return { y, h, cx: DOOR.x - 4 + (300 - DOOR.x) * s * 0.55, hw: DOOR.w / 2 + 6 + 150 * s };
}

/** The cellar's light on a foot: the bulb's warm key from the upper left, the doorway's cool daylight rim from behind. */
const footLight = (keyX: number): FootLight => ({
  key: { from: [keyX, -0.5], lit: '#fff0c8', shade: '#8a6a7a' },
  wash: '#ffe8d0',
  bounce: { col: '#c88a5a', a: 0.22, h: 0.35 },
  rims: [{ from: [0.6, -0.8], col: '#d8e8ff', a: 0.85, w: 2 }],
  fade: [215, 150],
});

// ——— the cellar ———

/** The doorway at the top of the stair: daylight through an arched opening, its light spilling down the steps. */
function doorway(ctx: Ctx): void {
  const { x, y, w, h } = DOOR;
  const arch = (c: Ctx | Path2D) => {
    c.moveTo(x - w / 2, y + h);
    c.lineTo(x - w / 2, y + w / 2);
    c.arc(x, y + w / 2, w / 2, Math.PI, 0);
    c.lineTo(x + w / 2, y + h);
    c.closePath();
  };
  const p = new Path2D();
  arch(p);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#f4fbff');
  g.addColorStop(1, '#cfe2f0');
  ctx.fillStyle = g;
  ctx.fill(p);
  // a glimpse of the yard outside: a green bank and a sunny wall
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = '#9ac888';
  ctx.fillRect(x - w / 2, y + h - 18, w, 18);
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.fillRect(x - w / 2, y + h - 19, w, 2);
  ctx.restore();
  lightPool(ctx, x, y + h, 120, 70, '#e8f2ff', 0.4, 'screen');
}

/** The stone steps from the bottom of the picture up to the door: worn risers (from below we see their faces), each
 *  nosing's edge lit by the bulb, dished in the middle where feet go; the stairwell's brick on the left, the dark of
 *  the cellar on the right. */
function stairs(ctx: Ctx, r: R): void {
  // the stairwell behind them, dark, the door's light falling down it
  const top = step(STEPS - 1);
  const bot = step(0);
  ctx.fillStyle = '#1e1418';
  ctx.beginPath();
  ctx.moveTo(top.cx - top.hw - 30, DOOR.y - 10);
  ctx.lineTo(top.cx + top.hw + 30, DOOR.y - 10);
  ctx.lineTo(bot.cx + bot.hw + 60, H);
  ctx.lineTo(bot.cx - bot.hw - 60, H);
  ctx.closePath();
  ctx.fill();
  doorway(ctx);
  for (let i = STEPS - 1; i >= 0; i--) {
    const s = step(i);
    const d = i / STEPS;
    const x0 = s.cx - s.hw;
    const x1 = s.cx + s.hw;
    const face = (c: Path2D) => {
      c.moveTo(x0, s.y);
      // (dished in the middle: worn by feet)
      c.quadraticCurveTo(s.cx, s.y + s.h * 0.12, x1, s.y);
      c.lineTo(x1 + 2, s.y + s.h);
      c.lineTo(x0 - 2, s.y + s.h);
      c.closePath();
    };
    const p = new Path2D();
    face(p);
    ctx.save();
    ctx.clip(p);
    surface(ctx, r, { x: x0 - 4, y: s.y, w: x1 - x0 + 8, h: s.h + 2 }, mix('#9a8a7c', '#6a6a78', d), { vary: 0.5, cells: 3, warm: '#c8a888', cool: '#4a4450', grain: 0.4, seed: 20 + i });
    // the bulb's warm light from the left, the door's cool from above on the high steps
    const lg = ctx.createRadialGradient(BULB.x, BULB.y, 30, BULB.x, BULB.y, 340);
    lg.addColorStop(0, rgba('#ffd890', 0.35));
    lg.addColorStop(0.5, rgba('#c08050', 0.08));
    lg.addColorStop(1, rgba('#0a0610', 0.5));
    ctx.fillStyle = lg;
    ctx.fillRect(x0 - 4, s.y, x1 - x0 + 8, s.h + 2);
    // the riser in shade under its nosing
    const sg = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    sg.addColorStop(0, rgba('#000000', 0.35));
    sg.addColorStop(0.3, rgba('#000000', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(x0 - 4, s.y, x1 - x0 + 8, s.h + 2);
    // chips and a crack or two
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = rgba('#2a2024', 0.4);
      ctx.lineWidth = 0.8;
      const cx = x0 + r() * (x1 - x0);
      ctx.beginPath();
      ctx.moveTo(cx, s.y + 2);
      ctx.lineTo(cx + (r() - 0.5) * 8, s.y + s.h * (0.4 + r() * 0.5));
      ctx.stroke();
    }
    ctx.restore();
    // the nosing's lit edge
    ctx.strokeStyle = rgba(mix('#ffe2a8', '#e8f0ff', d), 0.75);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, s.y);
    ctx.quadraticCurveTo(s.cx, s.y + s.h * 0.12, x1, s.y);
    ctx.stroke();
    ctx.strokeStyle = rgba('#0a0608', 0.6);
    ctx.lineWidth = CARD_LINE * 0.6;
    ctx.beginPath();
    ctx.moveTo(x0 - 2, s.y + s.h);
    ctx.lineTo(x1 + 2, s.y + s.h);
    ctx.stroke();
  }
  // the door's daylight down the middle of the upper steps
  lightPool(ctx, DOOR.x, DOOR.y + DOOR.h + 30, 60, 60, '#dcecff', 0.25, 'screen');
}

/** The brick vault over it all, seen from below: courses curving over the top of the picture round the arch's
 *  opening, the bulb's warm light on the bricks near it, soot above it. */
function vault(ctx: Ctx, r: R): void {
  const cx = 300;
  const cy = 190;
  const rx = 330;
  const ry = 190;
  const soffit = new Path2D();
  soffit.rect(0, 0, W, H);
  soffit.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2, true);
  ctx.save();
  ctx.clip(soffit, 'evenodd');
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#7a3e30', { vary: 0.5, cells: 4, warm: '#a85a40', cool: '#3a1e24', grain: 0.3, seed: 31 });
  // courses: rings round the opening; joints radial
  for (let k = 0; k < 7; k++) {
    const sx = rx + 10 + k * 16;
    const sy = ry + 10 + k * 16;
    ctx.strokeStyle = rgba('#2a1410', 0.65);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, sx, sy, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    const n = 26 + k * 3;
    for (let j = 0; j < n; j++) {
      const a = Math.PI + ((j + (k % 2) * 0.5) / n) * Math.PI;
      const x0 = cx + Math.cos(a) * (sx - 16);
      const y0 = cy + Math.sin(a) * (sy - 16);
      const x1 = cx + Math.cos(a) * sx;
      const y1 = cy + Math.sin(a) * sy;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      // a brick face's lit lower lip (the light's below)
      if (r() < 0.5) {
        ctx.strokeStyle = rgba('#e89a70', 0.18);
        ctx.beginPath();
        ctx.ellipse(cx, cy, sx - 15, sy - 15, 0, a, a + Math.PI / n);
        ctx.stroke();
        ctx.strokeStyle = rgba('#2a1410', 0.65);
      }
    }
  }
  // the bulb's light on the vault near it, darkness further off, soot over the bulb
  const lg = ctx.createRadialGradient(BULB.x, BULB.y, 10, BULB.x, BULB.y, 360);
  lg.addColorStop(0, rgba('#ffcf80', 0.45));
  lg.addColorStop(0.4, rgba('#ff9a50', 0.12));
  lg.addColorStop(1, rgba('#0a0408', 0.55));
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // the arch's inner edge: a lit lip of brick
  ctx.strokeStyle = rgba('#ffb880', 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba('#1a0a08', 0.8);
  ctx.lineWidth = CARD_LINE;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 3, ry - 3, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
}

/** The cellar's left corner under the vault: the old brick wall in the bulb's light, barrels on their sides stacked two
 *  and one, a wine rack's ends beyond. */
function corner(ctx: Ctx, r: R): void {
  // the back of the cellar on the left of the stair, warm near the bulb
  const back = new Path2D();
  back.moveTo(0, 0);
  back.lineTo(step(0).cx - step(0).hw - 20, 0);
  back.lineTo(step(0).cx - step(0).hw - 70, H);
  back.lineTo(0, H);
  back.closePath();
  ctx.save();
  ctx.clip(back);
  surface(ctx, r, { x: 0, y: 0, w: 240, h: H }, '#5a3a32', { vary: 0.5, cells: 3, warm: '#8a5a44', cool: '#2a1a1e', grain: 0.35, seed: 41 });
  for (let y = 9; y < H; y += 9) {
    ctx.fillStyle = rgba('#1e1010', 0.45);
    ctx.fillRect(0, y, 240, 1.2);
    for (let x = ((y / 9) % 2) * 11; x < 240; x += 22) ctx.fillRect(x, y - 9, 1.2, 9);
  }
  const g = ctx.createRadialGradient(BULB.x, BULB.y, 20, BULB.x, BULB.y, 260);
  g.addColorStop(0, rgba('#ffc070', 0.3));
  g.addColorStop(1, rgba('#0a0406', 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 240, H);
  ctx.restore();
  // the barrels: ends towards us, staves, iron hoops, a tap on the top one
  const barrel = (x: number, y: number, rad: number) => {
    groundShadow(ctx, x + 6, y + rad * 0.95, rad * 1.05, rad * 0.16, 0.6, '#0a0406');
    const end = (c: Path2D) => c.ellipse(x, y, rad * 0.92, rad, 0, 0, Math.PI * 2);
    const p = new Path2D();
    end(p);
    solid(ctx, (q) => q.ellipse(x, y, rad * 0.92, rad, 0, 0, Math.PI * 2), { x: x - rad, y: y - rad, w: rad * 2, h: rad * 2 }, 'wood', '#9a6a40', { line: CARD_LINE });
    within(ctx, (q) => q.ellipse(x, y, rad * 0.92, rad, 0, 0, Math.PI * 2), () => {
      // the end's boards
      ctx.strokeStyle = rgba('#3a2010', 0.55);
      ctx.lineWidth = 1;
      for (let k = -3; k <= 3; k++) {
        ctx.beginPath();
        ctx.moveTo(x + k * rad * 0.26, y - rad);
        ctx.lineTo(x + k * rad * 0.26, y + rad);
        ctx.stroke();
      }
      // the chime's ring and the bulb's light on its left
      ctx.strokeStyle = rgba('#2a1408', 0.7);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(x, y, rad * 0.8, rad * 0.88, 0, 0, Math.PI * 2);
      ctx.stroke();
      const lg = ctx.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
      lg.addColorStop(0, rgba('#ffd090', 0.35));
      lg.addColorStop(1, rgba('#1a0806', 0.4));
      ctx.fillStyle = lg;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    });
    // the iron hoop round the end
    ctx.strokeStyle = '#2a2428';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 0.92, rad, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffc890', 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 0.92, rad, 0, Math.PI * 0.9, Math.PI * 1.5);
    ctx.stroke();
  };
  barrel(48, 262, 40);
  barrel(130, 266, 38);
  barrel(88, 196, 38);
  // its tap
  solid(ctx, (q) => q.rect(84, 222, 9, 12), { x: 84, y: 222, w: 9, h: 12 }, 'chrome', '#b08a50', { line: 1 });
  // a cobweb in the vault's corner over the barrels, and another over the stair
  const web = (x: number, y: number, s: number, a0: number) => {
    ctx.strokeStyle = rgba('#e8e0d8', 0.35);
    ctx.lineWidth = 0.6;
    for (let k = 0; k < 7; k++) {
      const a = a0 + (k / 6) * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      ctx.stroke();
    }
    for (let ring = 1; ring <= 5; ring++) {
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = a0 + (k / 6) * (Math.PI / 2);
        const d = (ring / 5) * s * (0.9 + r() * 0.15);
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d;
        if (k) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
  };
  web(4, 4, 70, 0);
  web(W - 4, 4, 60, Math.PI / 2);
}

/** A wine rack in the dark on the right: bottles lying in their pigeonholes, their bottoms towards us, glinting. */
function rack(ctx: Ctx, r: R): void {
  const x0 = 470;
  ctx.fillStyle = '#2a1a14';
  ctx.fillRect(x0, 120, W - x0, H - 120);
  for (let y = 132; y < H; y += 22)
    for (let x = x0 + 12; x < W; x += 22) {
      ctx.fillStyle = '#120a0a';
      ctx.fillRect(x - 10, y - 10, 20, 20);
      const g = ctx.createRadialGradient(x - 2, y - 2, 0, x, y, 8);
      g.addColorStop(0, r() < 0.5 ? '#3a5a2a' : '#5a2a2a');
      g.addColorStop(1, '#0a0a08');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#ffd8a0', 0.5);
      ctx.beginPath();
      ctx.arc(x - 3, y - 3, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  ctx.strokeStyle = rgba('#8a5a3a', 0.6);
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, 120, W - x0 + 2, H - 118);
  const sg = ctx.createLinearGradient(x0, 0, W, 0);
  sg.addColorStop(0, rgba('#000000', 0.2));
  sg.addColorStop(1, rgba('#000000', 0.55));
  ctx.fillStyle = sg;
  ctx.fillRect(x0, 120, W - x0, H - 120);
}

function cellar(ctx: Ctx, r: R): void {
  ctx.fillStyle = '#140c10';
  ctx.fillRect(0, 0, W, H);
  stairs(ctx, r);
  rack(ctx, r);
  corner(ctx, r);
  vault(ctx, r);
  // the bulb's warm pool on the steps and barrels below it
  lightPool(ctx, BULB.x + 30, 230, 200, 90, '#ffc070', 0.22, 'screen');
  glowAt(ctx, BULB.x, BULB.y, 110, '#ffd890', 0.35);
}

// ——— the bulb ———

/** The garlic bulb lamp: a bulb of garlic lit from inside (its papery skin glowing warm, the cloves' seams darker
 *  through it, purple streaks at its base), a brass lamp holder at its top on a braided cloth cord. */
function bulb(ctx: Ctx, r: R): void {
  const { x, y, r: rad } = BULB;
  // the cord, up to the vault's crown
  ctx.strokeStyle = '#2a2020';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - rad * 1.9);
  ctx.lineTo(x + 2, -4);
  ctx.stroke();
  ctx.strokeStyle = rgba('#c89a70', 0.5);
  ctx.lineWidth = 1;
  for (let yy = y - rad * 1.9; yy > 0; yy -= 5) {
    ctx.beginPath();
    ctx.moveTo(x - 1.4, yy);
    ctx.lineTo(x + 1.4, yy - 2.5);
    ctx.stroke();
  }
  const body = (c: Path2D) => {
    c.moveTo(x, y - rad * 1.2);
    c.bezierCurveTo(x + rad * 0.3, y - rad * 0.85, x + rad * 1.1, y - rad * 0.7, x + rad * 1.05, y + rad * 0.12);
    c.bezierCurveTo(x + rad * 1.0, y + rad * 0.75, x + rad * 0.45, y + rad * 0.92, x, y + rad * 0.9);
    c.bezierCurveTo(x - rad * 0.45, y + rad * 0.92, x - rad * 1.0, y + rad * 0.75, x - rad * 1.05, y + rad * 0.12);
    c.bezierCurveTo(x - rad * 1.1, y - rad * 0.7, x - rad * 0.3, y - rad * 0.85, x, y - rad * 1.2);
    c.closePath();
  };
  const p = new Path2D();
  body(p);
  // lit from inside: hottest low in the middle, the skin's edges warm amber
  const g = ctx.createRadialGradient(x - rad * 0.1, y + rad * 0.1, 0, x, y, rad * 1.15);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#fff6cc');
  g.addColorStop(0.75, '#f6d68c');
  g.addColorStop(1, '#d8a868');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  // the cloves' seams fanning from the top, darker through the skin, each clove's bulge a little brighter
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const k = i / 3.4;
    ctx.strokeStyle = rgba('#a87040', 0.45);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y - rad * 1.1);
    ctx.bezierCurveTo(x + k * rad * 1.15, y - rad * 0.55, x + k * rad * 1.1, y + rad * 0.5, x + k * rad * 0.35, y + rad * 0.9);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 1.6, y - rad * 1.1);
    ctx.bezierCurveTo(x + k * rad * 1.15 - 1.6, y - rad * 0.55, x + k * rad * 1.1 - 1.6, y + rad * 0.5, x + k * rad * 0.35 - 1.6, y + rad * 0.9);
    ctx.stroke();
  }
  // purple streaks rising from its base, the skin's papery grain
  for (let i = 0; i < 9; i++) {
    const sx = x + (i - 4) * rad * 0.22;
    const sg = ctx.createLinearGradient(0, y + rad * 0.9, 0, y - rad * 0.1);
    sg.addColorStop(0, rgba('#8a4a9a', 0.5));
    sg.addColorStop(1, rgba('#8a4a9a', 0));
    ctx.strokeStyle = sg;
    ctx.lineWidth = rad * 0.07 + r() * rad * 0.05;
    ctx.beginPath();
    ctx.moveTo(sx, y + rad * 0.95);
    ctx.quadraticCurveTo(sx + (sx - x) * 0.25, y + rad * 0.15, x + (sx - x) * 0.4, y - rad * 0.8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#6a4024';
  ctx.lineWidth = CARD_LINE;
  ctx.stroke(p);
  rim(ctx, (q) => body(q as unknown as Path2D), 0.5, 3, '#fff8e0');
  // the roots: a dry tuft under it, lit through
  ctx.strokeStyle = '#e8c890';
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = Math.PI / 2 + (r() - 0.5) * 1.5;
    const l = rad * (0.2 + r() * 0.28);
    ctx.lineWidth = 0.8 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x + (r() - 0.5) * rad * 0.4, y + rad * 0.86);
    ctx.lineTo(x + Math.cos(a) * l, y + rad * 0.88 + Math.sin(a) * l);
    ctx.stroke();
  }
  // the brass lamp holder over its neck
  solid(ctx, (q) => q.rect(x - rad * 0.32, y - rad * 1.9, rad * 0.64, rad * 0.75), { x: x - rad * 0.32, y: y - rad * 1.9, w: rad * 0.64, h: rad * 0.75 }, 'chrome', '#c8a050', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = rgba('#3a2410', 0.6);
  for (let k = 1; k < 4; k++) ctx.fillRect(x - rad * 0.32, y - rad * 1.9 + k * rad * 0.18, rad * 0.64, 1);
  glowFast(ctx, x, y, rad * 1.4, '#fff0c0', 0.4);
}

// ——— the feet ———

function foot(ctx: Ctx, id: string, at: { step: number; w: number; dx: number }, keyX: number): void {
  const s = step(at.step);
  const x = s.cx + at.dx;
  groundShadow(ctx, x + 6, s.y + 1, at.w * 0.42, 4, 0.6, '#0a0406');
  const f = litFoot(id, STANCES.rest.pose, at.w, { leg: 130, light: footLight(keyX) });
  drawLitFoot(ctx, f, STANCES.rest, x, s.y + 1, at.w);
  // the leg going up into the dark of the stairwell, out of the bulb's reach
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(0, s.y - at.w * 0.55, 0, s.y - at.w * 0.95);
  g.addColorStop(0, rgba('#120a10', 0));
  g.addColorStop(1, rgba('#120a10', 0.92));
  ctx.fillStyle = g;
  ctx.fillRect(x - at.w, s.y - at.w * 1.4, at.w * 2, at.w * 0.9);
  ctx.restore();
}
const footBox = (at: { step: number; w: number; dx: number }) => {
  const s = step(at.step);
  return { x: s.cx + at.dx - at.w * 0.62, y: s.y - at.w * 1.2, w: at.w * 1.24, h: at.w * 1.2 + 6 };
};
/** Where the arc meets each foot: the top of its instep. */
const hit = (at: { step: number; w: number; dx: number }): [number, number] => {
  const s = step(at.step);
  return [s.cx + at.dx + at.w * 0.04, s.y - at.w * 0.62];
};

function arcs(ctx: Ctx, r: R): void {
  const [gx, gy] = hit(NEAR);
  const [px, py] = hit(FAR);
  bolt(ctx, r, BULB.x + 18, BULB.y + 22, gx - 8, gy, { w: 4.6, forks: 2, col: ARC, amp: 18 });
  bolt(ctx, r, gx + 14, gy - 10, px - 4, py, { w: 3.4, forks: 1, col: ARC, amp: 12 });
  strike(ctx, r, gx - 6, gy, 16, ARC);
  strike(ctx, r, px - 2, py, 11, ARC);
}

export const ZAP_CARD: CardSceneSpec = {
  id: 'zap',
  frame: 'window',
  motion: 'idle',
  focus: { x: 256, y: 150, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'cellar', draw: (ctx, r) => cellar(ctx, r) },
    { id: 'far', motion: 'sprite', box: footBox(FAR), draw: (ctx) => foot(ctx, 'patty', FAR, -0.9) },
    { id: 'near', motion: 'sprite', box: footBox(NEAR), draw: (ctx) => foot(ctx, 'clara', NEAR, -0.8) },
    { id: 'bulb', motion: 'sprite', box: { x: BULB.x - 46, y: BULB.y - 62, w: 92, h: 104 }, draw: (ctx, r) => bulb(ctx, r) },
    { id: 'arcs', motion: 'sprite', liveOnly: true, blend: 'lighter', box: { x: BULB.x, y: BULB.y - 10, w: 200, h: 110 }, draw: (ctx, r) => arcs(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.04, '#ffe8c0', 0.05, { warm: '#ffc070', cool: '#6a70c0', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.55, '#08040a', 0.45),
};

registerCardScene(
  ZAP_CARD,
  rareLive({
    loop: 4.8,
    at: 2.9,
    dur: 1.2,
    sprites: { far: 1, near: 1, bulb: 1, arcs: 0 },
    setup(k) {
      const bulbS = k.sprite('bulb');
      const arcS = k.sprite('arcs');
      const near = k.sprite('near');
      const far = k.sprite('far');
      bulbS.pivot = [BULB.x, 0];
      const gb = footBox(NEAR);
      const pb = footBox(FAR);
      near.pivot = [gb.x + gb.w / 2, gb.y + gb.h];
      far.pivot = [pb.x + pb.w / 2, pb.y + pb.h];
      let fl = 0;
      let buzz = 0;
      return {
        beat(u) {
          // the buzz first (a flicker, the bulb trembling), then the flare and the arcs, twice
          buzz = u < 0.25 ? (Math.sin(u * 140) > 0.2 ? 1 : 0.4) * Math.min(1, u / 0.05) : 0;
          bulbS.x = buzz ? Math.sin(u * 220) * 1.2 : 0;
          const v = u < 0.25 ? 0 : (u - 0.25) / 0.75;
          fl = flash(v, 0.5);
          arcS.alpha = fl;
          squash(bulbS, spring(v, 3, 0.05) * 0.8, 0.12);
          // the feet jolt where it hits them: Clara first, Patty a beat after
          const jg = spring(v, 4, 0.04);
          const jp = spring(Math.max(0, v - 0.06) / 0.94, 4, 0.04);
          squash(near, -jg, 0.1);
          near.y = -Math.abs(jg) * 5;
          squash(far, -jp, 0.1);
          far.y = -Math.abs(jp) * 3;
        },
        rest() {
          fl = 0;
          buzz = 0;
        },
        draw(ctx) {
          // the bulb's flare lighting the cellar, and its buzz's flicker
          if (fl > 0) {
            glowFast(ctx, BULB.x, BULB.y, 260, ARC.glow, 0.28 * fl);
            glowFast(ctx, BULB.x, BULB.y, 70, '#ffffff', 0.7 * fl);
          } else if (buzz) glowFast(ctx, BULB.x, BULB.y, 60, '#fff0c0', 0.25 * buzz);
        },
      };
    },
  }),
);
