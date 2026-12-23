// Garlic Lightning's card (Rare: a still and one idle beat; the Rare gate, GL3, the cellar bulb; rebuilt in Rare fix
// run 2, 2026-12-22, to the re-grade's plan: crisp front-on feet, the arc a chain between them). From the bottom of a
// wine cellar's stone steps, looking up under its brick vault: the one bare bulb hanging from the vault on its cord is
// a garlic bulb, glowing warm through its papery skin, and it is the cellar's one light. Two feet have come down the
// steps from the bright doorway at the top, Barefoot Bob on the low step, Pedicure Patty behind him, and the bulb has
// let fly: a violet-white arc jumps from it to Bob's foot and on from Bob to Patty, as Garlic Lightning chains in play
// (the arc is in the still). Every few seconds the bulb buzzes, flares and fires again: the chain thickens and
// flickers over a second, the feet light up where it lands, and it settles back.
//
// Far to near: the doorway, the steps, the vault, the barrels and the feet (painted once, the feet lit by the bulb:
// a lit side, a hard terminator, the doorway's cool rim, contact shadows on the treads); the bulb (a sprite that
// squashes as it fires); the chain as it stands (a sprite of light). Live: the beat (the flare, the live chain); and
// all loop (the ambient) the chain crackling, the bulb swaying a hair on its cord and flickering, dust drifting down
// through its light.

import { CARD_LINE, type CardSceneSpec, cardVignette } from '../../art/scene/card';
import { type R, glowAt, glowFast, groundShadow, lightPool, rim, solid, within } from '../../art/scene/kit';
import { keyLight } from '../../art/scene/keyLight';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFoot, shapedLeg, terminatorOn } from '../../art/scene/litFoot';
import { bolt, sparks, strike } from '../../art/scene/fx';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise, spring, squash } from '../../art/scene/rare';
import { pose, pxPerUnit } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The bulb: its centre and half width, hung on its cord from the vault's crown. */
const BULB = { x: 166, y: 114, r: 44 };
/** The stair: one-point up to the doorway; step i's riser runs from its foot y down to its nosing. */
const DOOR = { x: 350, y: 50, w: 64, h: 66 };
const STEPS = 10;
/** The feet: on their steps (the step's tread line), where across, how big, their lean. */
const NEAR = { id: 'patty', step: 1, x: 292, w: 128, tilt: -0.03 };
const FAR = { id: 'clara', step: 4, x: 400, w: 90, tilt: 0.04 };
type Foot = typeof NEAR;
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

/** The bulb: the cellar's one light (warm garlic gold), the surround a plum dark, the doorway's daylight the cool fill. */
const L = keyLight({ x: BULB.x, y: BULB.y, col: '#ffc060', reach: 300, dark: '#140a18', fill: '#3a4070', rimCol: '#ffe0a0' });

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
    surface(ctx, r, { x: x0 - 4, y: s.y, w: x1 - x0 + 8, h: s.h + 2 }, mix('#9a8a7c', '#6a6a78', d), { vary: 0.6, cells: 3, mottle: 0.6, warm: '#c8a888', cool: '#4a4450', grain: 0.7, seed: 20 + i });
    // the stone's pits and flecks
    for (let k = 0; k < (x1 - x0) * 0.12; k++) {
      const fx = x0 + r() * (x1 - x0);
      const fy = s.y + 2 + r() * (s.h - 3);
      ctx.fillStyle = r() < 0.6 ? rgba('#1a1218', 0.35) : rgba('#f0dcc0', 0.3);
      ctx.fillRect(fx, fy, 1 + r(), 1);
    }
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
      // lit from the bulb above and to its right: a warm upper right, a terminator, the lower left in shade
      const [tx, ty] = L.towards(x, y);
      const lg = ctx.createLinearGradient(x + tx * rad, y + ty * rad, x - tx * rad, y - ty * rad);
      lg.addColorStop(0, rgba('#ffd890', 0.42));
      lg.addColorStop(0.42, rgba('#ffd890', 0.08));
      lg.addColorStop(0.55, rgba('#1a0806', 0.35));
      lg.addColorStop(1, rgba('#1a0806', 0.6));
      ctx.fillStyle = lg;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    });
    // the iron hoop round the end
    ctx.strokeStyle = '#2a2428';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 0.92, rad, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd8a0', 0.75);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 0.92, rad, 0, Math.PI * 1.35, Math.PI * 1.95);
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
  sg.addColorStop(0, rgba('#000000', 0.35));
  sg.addColorStop(1, rgba('#000000', 0.7));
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
  // the world falls away from the bulb into the cellar's dark (the doorway keeps its daylight)
  L.surround(ctx, 0.75);
  doorGlow(ctx);
  // the bulb's warm pool on the steps and barrels below it
  L.pool(ctx, BULB.x + 60, 236, 190, 70, 0.22);
  glowAt(ctx, BULB.x, BULB.y, 120, '#ffd080', 0.3);
  for (const f of [FAR, NEAR]) foot(ctx, f);
}

// ——— the bulb ———

/** The garlic bulb's outline: squat and wide, its cloves bulging round its sides, drawn up to a pointed papery neck
 *  (its centre (x, y), half width `rad`). */
function garlicOutline(c: Path2D | Ctx, x: number, y: number, rad: number): void {
  const cy = y + rad * 0.12;
  const RX = rad * 1.1;
  const RY = rad * 0.8;
  const N = 96;
  const neck = 0.2;
  const pts: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const f = neck + (i / N) * (Math.PI * 2 - neck * 2);
    const cf = Math.cos(f);
    // the cloves: bulges round the sides, none at the neck or the root plate
    const lobe = 1 + 0.04 * Math.cos(f * 7 + 0.4) * Math.sin(f / 2) ** 4;
    // narrowed into the neck above its middle, flattened under it
    const narrow = 1 - 0.5 * Math.max(0, cf) ** 2.2;
    const px = x + RX * Math.sin(f) * narrow * lobe;
    const py = cy - RY * cf * (cf > 0 ? 1.08 : 0.86) * lobe;
    pts.push([px, py]);
  }
  // the neck: the skin gathered to a point under the holder
  c.moveTo(x - rad * 0.06, y - rad * 1.42);
  for (const [px, py] of pts) c.lineTo(px, py);
  c.lineTo(x + rad * 0.06, y - rad * 1.42);
  c.closePath();
}

/** The garlic bulb lamp: a bulb of garlic lit from inside (its papery skin glowing warm, the cloves' seams darker
 *  through it, fine paper grain, purple streaks at its base, a tuft of roots), its pointed neck clamped in a brass lamp
 *  holder on a braided cloth cord. */
function bulb(ctx: Ctx, r: R): void {
  const { x, y, r: rad } = BULB;
  const top = y - rad * 2.05;
  // the cord, up to the vault's crown
  ctx.strokeStyle = '#5a4434';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x + 2, -4);
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8b880', 0.75);
  ctx.lineWidth = 1;
  for (let yy = top; yy > 0; yy -= 5) {
    ctx.beginPath();
    ctx.moveTo(x - 1.4, yy);
    ctx.lineTo(x + 1.4, yy - 2.5);
    ctx.stroke();
  }
  const p = new Path2D();
  garlicOutline(p, x, y, rad);
  // lit from inside: hottest low in the middle, the skin warm amber at its edges and up the neck
  const g = ctx.createRadialGradient(x - rad * 0.08, y + rad * 0.2, 0, x, y + rad * 0.1, rad * 1.2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, '#fff6d4');
  g.addColorStop(0.7, '#f4d48e');
  g.addColorStop(1, '#c8945a');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  // the neck's paper darker and drier
  const ng = ctx.createLinearGradient(0, y - rad * 1.42, 0, y - rad * 0.5);
  ng.addColorStop(0, rgba('#a8783e', 0.8));
  ng.addColorStop(1, rgba('#a8783e', 0));
  ctx.fillStyle = ng;
  ctx.fillRect(x - rad, y - rad * 1.5, rad * 2, rad);
  // the cloves' seams from the neck to the root plate, darker through the skin, a bright lip beside each
  const seam = (k: number, dx: number) => {
    ctx.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const yy = y - rad * 1.25 + t * rad * 2.1;
      const w = Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.7;
      const xx = x + k * rad * 1.05 * w + dx;
      if (t) ctx.lineTo(xx, yy);
      else ctx.moveTo(xx, yy);
    }
    ctx.stroke();
  };
  for (const k of [-0.82, -0.5, -0.18, 0.16, 0.48, 0.8]) {
    ctx.strokeStyle = rgba('#9a6232', 0.55);
    ctx.lineWidth = 2;
    seam(k, 0);
    ctx.strokeStyle = rgba('#ffffff', 0.5);
    ctx.lineWidth = 1;
    seam(k, -1.8);
  }
  // the skin's papery grain: fine streaks along the cloves
  for (let i = 0; i < 40; i++) {
    const k = (r() - 0.5) * 1.9;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#ffffff' : '#b07a48', 0.12 + r() * 0.12);
    ctx.lineWidth = 0.6;
    const t0 = r() * 0.6;
    ctx.beginPath();
    for (let t = t0; t <= t0 + 0.35; t += 0.05) {
      const yy = y - rad * 1.25 + t * rad * 2.1;
      const w = Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.7;
      const xx = x + k * rad * 1.05 * w * 0.55;
      if (t === t0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  // purple streaks rising from its base
  for (let i = 0; i < 9; i++) {
    const sx = x + (i - 4) * rad * 0.22;
    const sg = ctx.createLinearGradient(0, y + rad * 0.85, 0, y - rad * 0.2);
    sg.addColorStop(0, rgba('#8a4a9a', 0.55));
    sg.addColorStop(1, rgba('#8a4a9a', 0));
    ctx.strokeStyle = sg;
    ctx.lineWidth = rad * 0.07 + r() * rad * 0.05;
    ctx.beginPath();
    ctx.moveTo(sx, y + rad * 0.95);
    ctx.quadraticCurveTo(sx + (sx - x) * 0.25, y + rad * 0.15, x + (sx - x) * 0.4, y - rad * 0.8);
    ctx.stroke();
  }
  // the root plate: a flat brown disc under it
  ctx.fillStyle = rgba('#7a5030', 0.75);
  ctx.beginPath();
  ctx.ellipse(x, y + rad * 0.86, rad * 0.3, rad * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#6a4024';
  ctx.lineWidth = CARD_LINE;
  ctx.stroke(p);
  rim(ctx, (q) => garlicOutline(q as unknown as Path2D, x, y, rad), 0.5, 3, '#fff8e0');
  // the roots: a dry tuft under it, lit through
  ctx.strokeStyle = '#e8c890';
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const a = Math.PI / 2 + (r() - 0.5) * 2;
    const l = rad * (0.18 + r() * 0.3);
    const x0 = x + (r() - 0.5) * rad * 0.5;
    const y0 = y + rad * 0.9;
    ctx.lineWidth = 0.6 + r() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + Math.cos(a) * l * 0.5 + (r() - 0.5) * 4, y0 + Math.sin(a) * l * 0.5, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l);
    ctx.stroke();
  }
  // the brass lamp holder clamped over its neck, its collar biting the paper
  const hw = rad * 0.26;
  const hy = y - rad * 1.95;
  const hh = rad * 0.62;
  solid(ctx, (q) => q.rect(x - hw, hy, hw * 2, hh), { x: x - hw, y: hy, w: hw * 2, h: hh }, 'chrome', '#c8a050', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = rgba('#3a2410', 0.6);
  for (let k = 1; k < 4; k++) ctx.fillRect(x - hw, hy + k * hh * 0.24, hw * 2, 1);
  solid(ctx, (q) => q.rect(x - hw * 1.2, hy + hh - 4, hw * 2.4, 5), { x: x - hw * 1.2, y: hy + hh - 4, w: hw * 2.4, h: 5 }, 'chrome', '#d8b060', { line: 1 });
  glowFast(ctx, x, y + rad * 0.1, rad * 1.4, '#fff0c0', 0.35);
}

/** The doorway's daylight again over the surround: the opening stays the picture's second brightest thing. */
function doorGlow(ctx: Ctx): void {
  const { x, y, w, h } = DOOR;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h);
  ctx.lineTo(x - w / 2, y + w / 2);
  ctx.arc(x, y + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w / 2, y + h);
  ctx.closePath();
  ctx.fillStyle = rgba('#dceaff', 0.55);
  ctx.fill();
  ctx.restore();
  lightPool(ctx, x, y + h + 6, 70, 26, '#cfe0ff', 0.2, 'screen');
}

// ——— the feet ———

/** A foot's sole on its step's tread. */
const sole = (f: Foot): [number, number] => [f.x, step(f.step).y + 1];
/** Where the chain meets a foot: its left side (towards the bulb) and its right (on to the next), at the instep. */
const inAt = (f: Foot): [number, number] => {
  const [x, y] = sole(f);
  return [x - f.w * 0.27, y - f.w * 0.5];
};
const outAt = (f: Foot): [number, number] => {
  const [x, y] = sole(f);
  return [x + f.w * 0.26, y - f.w * 0.56];
};

/** A foot lit by the bulb: the roster's own foot struck rigid (toes spread), the bulb's warm key on its left with a hard
 *  terminator down its right, the doorway's cool daylight rimming its right edge, the stone's warm bounce under it; its
 *  leg a round column on up into the dark of the stairwell; a firm contact shadow on the tread. */
function foot(ctx: Ctx, f: Foot): void {
  const [x, y] = sole(f);
  const res = Math.min(3, Math.max(2, pxPerUnit(ctx)));
  const light: FootLight = {
    key: { from: L.towards(x, y - f.w * 0.6), lit: '#fff0d0', shade: '#8a7a9a' },
    wash: '#fff2e2',
    bounce: { col: '#d08a50', a: 0.28, h: 0.3 },
    rims: [
      { from: L.towards(x, y - f.w * 0.6), col: '#ffe0a0', a: 1, w: 5 },
      { from: [0.7, -0.7], col: '#d8e6ff', a: 0.95, w: 3 },
    ],
  };
  const lf: LitFoot = litFoot(f.id, pose({ curl: -0.4, wiggle: [-0.7, 0.6, -0.5, 0.7, -0.6] }), f.w, { leg: 70, light, res });
  terminatorOn(lf.canvas, { at: 0.58, soft: 0.06, depth: 0.5, lift: 0.3, shade: [0.42, 0.4, 0.68] });
  legTop(lf, Math.round(8 * res));
  const leg = shapedLeg(lf, 320, { key: -1, lit: '#ffd890', litA: 0.25, shade: '#140a18', shadeA: 0.55, rim: { col: '#c8d8ff', a: 0.6 }, dark: { col: '#0c0610', a: 0.8 }, calf: 0.14 });
  const st = { tilt: f.tilt, sx: 1, sy: 1, lift: 0 };
  L.contact(ctx, x + 4, y + 1, f.w * 0.46, f.w * 0.05, 0.85);
  drawLegColumn(ctx, lf, leg, st, x, y, f.w, 320);
  drawLitFoot(ctx, lf, st, x, y, f.w);
}

// ——— the chain ———

/** The chain as it stands in the still: bulb to Bob, Bob to Patty, each landing in a splash of light on the skin. */
function chain(ctx: Ctx, r: R): void {
  const [ax, ay] = inAt(NEAR);
  const [bx, by] = outAt(NEAR);
  const [cx, cy] = inAt(FAR);
  const bulbX = BULB.x + BULB.r * 0.55;
  const bulbY = BULB.y + BULB.r * 0.62;
  // where it lands: violet light on the skin round the hit and on the tread under each foot
  glowAt(ctx, ax, ay, 22, ARC.glow, 0.22);
  glowAt(ctx, cx, cy, 18, ARC.glow, 0.2);
  for (const f of [NEAR, FAR]) {
    const [fx, fy] = sole(f);
    lightPool(ctx, fx - f.w * 0.2, fy + 2, f.w * 0.55, f.w * 0.08, ARC.glow, 0.3);
  }
  bolt(ctx, r, bulbX, bulbY, ax, ay, { w: 6, forks: 3, col: ARC, amp: 20, glow: 0.95 });
  bolt(ctx, r, bx, by, cx, cy, { w: 5, forks: 2, col: ARC, amp: 14, glow: 0.95 });
  strike(ctx, r, ax, ay, 7, ARC);
  strike(ctx, r, bx, by, 5, ARC);
  strike(ctx, r, cx, cy, 6, ARC);
  glowAt(ctx, bulbX, bulbY, 18, '#ffffff', 0.5);
}
const CHAIN_BOX = { x: BULB.x - 10, y: 80, w: 320, h: 180 };

export const ZAP_CARD: CardSceneSpec = {
  id: 'zap',
  frame: 'window',
  motion: 'idle',
  focus: { x: 270, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'cellar', draw: (ctx, r) => cellar(ctx, r) },
    { id: 'chain', motion: 'sprite', blend: 'lighter', box: CHAIN_BOX, draw: (ctx, r) => chain(ctx, r) },
    { id: 'bulb', motion: 'sprite', box: { x: BULB.x - 60, y: 0, w: 120, h: BULB.y + 66 }, draw: (ctx, r) => bulb(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.22, sat: 0.08 }),
  shade: cardVignette({ frame: 'window' }, 0.5, '#0c060e', 0.45),
};

/** A tiny seeded random for the live chain: a new shape every few frames of the flare, the same every loop. */
const lcg = (seed: number): R => {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

// ——— live: the arc never rests (the ambient) ———

const TAU = Math.PI * 2;
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** The bulb's flicker at the loop's phase p (about −1…1): a garlic filament's buzz, quick waves over a slow one. */
const buzzAt = (p: number): number => 0.45 * Math.sin(TAU * 3 * p) + 0.3 * Math.sin(TAU * (11 * p + 0.2)) + 0.25 * Math.sin(TAU * (23 * p + 0.6));
/** The bulb's sway on its cord (radians), once a loop. */
const swayAt = (p: number): number => 0.009 * Math.sin(TAU * p) + 0.003 * Math.sin(TAU * (3 * p + 0.3));

/** How clear of what stands in front of the cellar's dust a point is: the bulb, the barrels' ends, Patty's leg and foot
 *  (the dust only drifts in the bulb's light left of the stair). */
function dustClear(x: number, y: number): number {
  const bulb = Math.hypot((x - BULB.x) / 54, (y - BULB.y - 4) / 46) - 1;
  const neck = Math.max(Math.abs(x - BULB.x) - 18, -y, y - BULB.y + 20);
  let c = smooth(0, 0.12, bulb) * smooth(0, 4, neck);
  for (const [bx, by, br] of [[48, 262, 40], [130, 266, 38], [88, 196, 38]] as const) c *= smooth(br + 1, br + 6, Math.hypot(x - bx, y - by));
  return c * smooth(238, 214, x);
}

/** The ambient (all loop, under the beat): the chain crackling (its light flickering, a thin live arc flicking along it
 *  in new shapes, ten a second), the bulb buzzing (its glow and its light on the cellar flickering) and swaying
 *  a hair on its cord, and dust drifting down through its light. A function of the loop's phase p only, so the loop
 *  is seamless. */
function zapAmbient(k: CardLive): RareAmbient {
  const bulbS = k.sprite('bulb');
  const chainS = k.sprite('chain');
  const NM = k.calm ? 16 : 50;
  const motes = Array.from({ length: NM }, (_, i) => ({
    x: 12 + h01(i, 1) * 220,
    f0: h01(i, 2),
    c: 1,
    sway: 1 + Math.floor(h01(i, 3) * 2),
    amp: 4 + h01(i, 4) * 8,
    glint: 2 + Math.floor(h01(i, 5) * 3),
    ph: h01(i, 6) * TAU,
    r: 1 + h01(i, 7) * 1.2,
  }));
  const [ax, ay] = inAt(NEAR);
  const [bx, by] = outAt(NEAR);
  const [cx, cy] = inAt(FAR);
  /** The crackle's reshapes a loop. */
  const SNAPS = 25;
  return {
    update(p) {
      bulbS.rotation = swayAt(p);
      // (the beat sets the chain's alpha, or the rest puts it back at 1, every frame: the crackle scales it)
      chainS.alpha *= 0.86 + 0.14 * buzzAt(p + 0.13);
    },
    draw(ctx, p, u) {
      const b = buzzAt(p);
      // the bulb's light on the cellar, swelling and sinking with its buzz (scaled, so the dark stays dark)
      ctx.save();
      const g = ctx.createRadialGradient(BULB.x, BULB.y, 0, BULB.x, BULB.y, 280);
      const col = b > 0 ? '#4a2c0c' : '#8a7a80';
      const a = Math.min(1, Math.abs(b) * 0.16);
      g.addColorStop(0, rgba(col, a));
      g.addColorStop(0.5, rgba(col, a * 0.6));
      g.addColorStop(1, rgba(col, 0));
      ctx.globalCompositeOperation = b > 0 ? 'color-dodge' : 'multiply';
      ctx.fillStyle = g;
      ctx.fillRect(BULB.x - 280, BULB.y - 280, 560, 560);
      ctx.restore();
      if (b > 0) glowFast(ctx, BULB.x, BULB.y + 6, 50, '#ffd890', 0.2 * b);
      // the dust
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        const f = (m.f0 + m.c * p) % 1;
        const y = 8 + f * 220;
        const x = m.x + Math.sin(TAU * m.sway * p + m.ph) * m.amp;
        const d = Math.hypot(x - BULB.x, y - BULB.y);
        const lit = smooth(230, 60, d) * (1 + 0.15 * b);
        const al = lit * dustClear(x, y) * Math.sin(Math.PI * f) * (0.5 + 0.5 * Math.sin(TAU * m.glint * p + m.ph) ** 2);
        if (al < 0.02) continue;
        ctx.fillStyle = rgba('#ffe4b0', al);
        ctx.beginPath();
        ctx.arc(x, y, m.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // the crackle: thin live arcs along the chain, two at a time, each a new shape that flicks up and dies (the same
      // shapes every loop: none pops, so the loop point is seamless too), quieter in the flare, where the beat draws
      // its own
      const env = u < 0 ? 1 : 1 - bump(u, 0.3);
      for (const off of [0, 0.5]) {
        const q = p * SNAPS + off;
        const fr = q - Math.floor(q);
        const al = env * Math.sin(Math.PI * fr) * (0.32 + 0.22 * (0.5 + 0.5 * buzzAt(p + 0.31)));
        if (al < 0.02) continue;
        const rr = lcg(101 + (Math.floor(q) % SNAPS) * 13 + off * 7);
        ctx.save();
        ctx.globalAlpha = al;
        bolt(ctx, rr, BULB.x + BULB.r * 0.55, BULB.y + BULB.r * 0.62, ax, ay, { w: 2.2, forks: 1, col: ARC, amp: 16, glow: 0.5, live: true });
        bolt(ctx, rr, bx, by, cx, cy, { w: 1.8, forks: 1, col: ARC, amp: 12, glow: 0.5, live: true });
        ctx.restore();
      }
    },
  };
}

registerCardScene(
  ZAP_CARD,
  rareLive({
    loop: 5,
    at: 2.4,
    dur: 2,
    sprites: { bulb: 1, chain: 1 },
    setup(k) {
      const bulbS = k.sprite('bulb');
      const chainS = k.sprite('chain');
      bulbS.pivot = [BULB.x, BULB.y - BULB.r * 2];
      let buzz = 0;
      let env = 0;
      let uu = 0;
      return {
        beat(u) {
          uu = u;
          // the buzz (0.4 s): the bulb trembles and flickers, faded in and out
          const bu = u / 0.22;
          buzz = bu < 1 ? rise(bu, 0.2) * rise(1 - bu, 0.25) * (Math.sin(u * 160) > 0 ? 1 : 0.45) : 0;
          bulbS.x = buzz * Math.sin(u * 230) * 1.4;
          // the flare (about 1.6 s): the chain thickens and flickers, held for most of a second, and settles
          const v = Math.max(0, (u - 0.18) / 0.82);
          env = v > 0 ? rise(v, 0.1) * rise(1 - v, 0.4) : 0;
          chainS.alpha = 1 - 0.55 * env;
          squash(bulbS, spring(v, 3, 0.06) * 0.9 + bump(v, 0.15) * 0.3, 0.1);
        },
        rest() {
          buzz = 0;
          env = 0;
        },
        draw(ctx) {
          if (buzz > 0) glowFast(ctx, BULB.x, BULB.y, 70, '#fff0c0', 0.35 * buzz);
          if (env <= 0) return;
          // the flare lighting the cellar violet, a white-hot heart in the bulb
          glowFast(ctx, BULB.x, BULB.y, 280, ARC.glow, 0.26 * env);
          glowFast(ctx, BULB.x, BULB.y, 46, '#ffffff', 0.22 * env);
          const rr = lcg(7 + Math.floor(uu * 26));
          const [ax, ay] = inAt(NEAR);
          const [bx, by] = outAt(NEAR);
          const [cx, cy] = inAt(FAR);
          ctx.save();
          ctx.globalAlpha = env;
          // the feet lit where it lands
          glowFast(ctx, ax, ay, 44, ARC.glow, 0.32);
          glowFast(ctx, cx, cy, 36, ARC.glow, 0.3);
          bolt(ctx, rr, BULB.x + BULB.r * 0.55, BULB.y + BULB.r * 0.62, ax, ay, { w: 6, forks: 3, col: ARC, amp: 22, live: true });
          bolt(ctx, rr, bx, by, cx, cy, { w: 4.8, forks: 2, col: ARC, amp: 16, live: true });
          sparks(ctx, rr, ax, ay, 8, 26, ARC.body, 1.4);
          sparks(ctx, rr, cx, cy, 6, 20, ARC.body, 1.2);
          ctx.restore();
        },
      };
    },
    ambient: zapAmbient,
  }),
);
