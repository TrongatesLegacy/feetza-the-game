// Calzone Bomb's card (Rare: a still and one idle beat; the Rare gate, CB3, the duck). A village pond on a summer
// morning: willows trailing over the water, reeds, the green and its cottages and church beyond, all mirrored in the
// still water. A big golden calzone floats across it like a mother duck, its lit fuse curling up at the front like a
// duck's neck with the spark for a head, and three feet follow it in a line on lily pads like ducklings. Every few
// seconds the fuse fizzes and the calzone goes POP: a puff of steam and flour out of its vent, a splash and a ring on
// the water, the calzone hops, and the ducklings jump on their pads.
//
// Far to near: the sky, the far bank and its reflection, the willows, the pads and ripples (painted once); the
// ducklings (a sprite that hops) and the calzone (a sprite that squashes and hops). Live: the beat (the spark, the
// puff, the splash).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { reflect } from '../../art/scene/mirror';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { cloud, skyFill } from '../../art/scene/sky';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The far bank's waterline. */
const WY = 132;
/** The calzone: its middle on the water, its half length and its height. */
const CAL = { x: 236, y: 206, hl: 86, h: 60 };
/** The fuse's tip (the duck's head: its spark). */
const SPARK = { x: CAL.x - CAL.hl - 6, y: CAL.y - 92 };
/** The ducklings on their lily pads, nearest first. */
const DUCKS = [
  { id: 'baby', x: 368, y: 232, w: 78 },
  { id: 'patty', x: 444, y: 210, w: 60 },
  { id: 'bob', x: 500, y: 192, w: 46 },
];

const MORNING: FootLight = {
  key: { from: [-0.8, -0.5], lit: '#fff6e0', shade: '#a8a0b0' },
  wash: '#fffaf0',
  bounce: { col: '#9ad0c0', a: 0.3, h: 0.35 },
  rims: [{ from: [0.7, -0.7], col: '#ffffff', a: 0.7, w: 2 }],
  fade: [270, 222],
};

// ——— the world ———

/** The far bank: the green rising to cottages with thatch and lit-white walls, the church's tower among trees, a
 *  footbridge; willows on the left bank hanging over the water. Painted on its own so the water can mirror it. */
function bank(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: WY + 4 }, [
    [0, '#6aa6dc'],
    [0.7, '#bcdcf0'],
    [1, '#f4ead0'],
  ]);
  lightPool(ctx, 60, 20, 240, 120, '#fff2c8', 0.4, 'screen');
  cloud(ctx, r, 400, 40, 170, 40, { lit: '#ffffff', body: '#eef2f8', shadow: '#a8b4d0', sunX: 0, sunY: 0, rim: 0.4 });
  cloud(ctx, r, 180, 26, 120, 26, { lit: '#ffffff', body: '#f0f4fa', shadow: '#b0bcd8', sunX: 0, sunY: 0, rim: 0.4, a: 0.8 });
  // far trees: soft rounded crowns in two greens, hazy
  for (let i = 0; i < 18; i++) {
    const x = r() * W;
    const y = WY - 18 - r() * 16;
    const rr = 14 + r() * 16;
    const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.4, 0, x, y, rr);
    g.addColorStop(0, '#a8c890');
    g.addColorStop(1, '#5a8a6a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the church tower behind the trees
  solid(ctx, (p) => p.rect(300, WY - 74, 26, 60), { x: 300, y: WY - 74, w: 26, h: 60 }, 'stone', '#d8ccb4', { line: CARD_LINE * 0.6, depth: 0.6 });
  solid(ctx, (p) => {
    p.moveTo(298, WY - 74);
    p.lineTo(313, WY - 104);
    p.lineTo(328, WY - 74);
    p.closePath();
  }, { x: 298, y: WY - 104, w: 30, h: 30 }, 'stone', '#8a8a9a', { line: CARD_LINE * 0.6, depth: 0.6 });
  ctx.fillStyle = '#5a4a3a';
  ctx.fillRect(309, WY - 66, 8, 12);
  // cottages along the green: white walls, thatch, a door, windows
  const cottage = (x: number, y: number, w: number) => {
    const h = w * 0.5;
    solid(ctx, (p) => p.rect(x, y - h, w, h), { x, y: y - h, w, h }, 'stone', '#f2ece0', { line: CARD_LINE * 0.6, depth: 0.5 });
    solid(ctx, (p) => {
      p.moveTo(x - 6, y - h + 2);
      p.quadraticCurveTo(x + w / 2, y - h - w * 0.55, x + w + 6, y - h + 2);
      p.closePath();
    }, { x: x - 6, y: y - h - w * 0.4, w: w + 12, h: w * 0.42 }, 'fur', '#b8945a', { line: CARD_LINE * 0.6, depth: 0.5 });
    ctx.fillStyle = '#4a5a6a';
    ctx.fillRect(x + w * 0.15, y - h * 0.7, w * 0.16, h * 0.3);
    ctx.fillRect(x + w * 0.68, y - h * 0.7, w * 0.16, h * 0.3);
    ctx.fillStyle = '#6a3a2a';
    ctx.fillRect(x + w * 0.44, y - h * 0.6, w * 0.14, h * 0.6);
  };
  cottage(360, WY - 6, 56);
  cottage(440, WY - 4, 64);
  cottage(206, WY - 8, 48);
  // the green's bank: grass down to the water, a lit edge, reeds
  const g = ctx.createLinearGradient(0, WY - 14, 0, WY + 2);
  g.addColorStop(0, '#8ab86a');
  g.addColorStop(1, '#5a8a4a');
  ctx.fillStyle = g;
  ctx.fillRect(0, WY - 12, W, 16);
  ctx.fillStyle = rgba('#e8f0c0', 0.5);
  ctx.fillRect(0, WY - 12, W, 1.2);
  ctx.strokeStyle = '#4a6a3a';
  ctx.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const h = 6 + r() * 12;
    ctx.beginPath();
    ctx.moveTo(x, WY + 2);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 4, WY - h * 0.6, x + (r() - 0.5) * 6, WY - h);
    ctx.stroke();
  }
  // the willow on the left, its trunk leaning out over the water, its curtain of fronds
  solid(ctx, (p) => {
    p.moveTo(-10, WY + 8);
    p.bezierCurveTo(14, WY - 40, 10, WY - 90, 40, WY - 140);
    p.lineTo(86, WY - 140);
    p.bezierCurveTo(56, WY - 96, 60, WY - 40, 44, WY + 8);
    p.closePath();
  }, { x: -10, y: WY - 140, w: 96, h: 148 }, 'wood', '#6a5848', { line: CARD_LINE * 0.8 });
  for (let i = 0; i < 110; i++) {
    const x = -20 + r() * 180;
    const y = -10 + r() * 60;
    const l = 40 + r() * 90;
    const col = mix('#5a8a3a', '#b8d888', r());
    ctx.strokeStyle = rgba(col, 0.85);
    ctx.lineWidth = 2 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 6, y + l * 0.3, x + 10, y + l * 0.7, x + 4 + (r() - 0.5) * 8, y + l);
    ctx.stroke();
  }
}

function world(ctx: Ctx, r: R): void {
  const [up, ux] = makeCanvas(W, WY + 4);
  bank(ux, r);
  ctx.drawImage(up, 0, 0);
  // the pond: the bank and sky mirrored, deepening green-blue nearer us
  ctx.fillStyle = '#3a6a6a';
  ctx.fillRect(0, WY, W, H - WY);
  reflect(ctx, up, { x: 0, y: 0, w: W, h: WY + 4 }, WY, { a: 0.75, row: 2, squash: 1.2, wobble: (y) => Math.sin(y * 0.5) * (0.6 + (y - WY) * 0.025), clip: { x: 0, y: WY, w: W, h: H - WY } });
  up.width = 0;
  const dg = ctx.createLinearGradient(0, WY, 0, H);
  dg.addColorStop(0, rgba('#2a5a5a', 0.1));
  dg.addColorStop(1, rgba('#14363a', 0.55));
  ctx.fillStyle = dg;
  ctx.fillRect(0, WY, W, H - WY);
  // the calm water's lines: long thin glints, shorter nearer
  for (let i = 0; i < 60; i++) {
    const y = WY + 4 + (r() ** 1.6) * (H - WY);
    const x = r() * W;
    const l = 10 + (1 - (y - WY) / (H - WY)) * 40;
    ctx.strokeStyle = rgba('#ffffff', 0.18 + r() * 0.15);
    ctx.lineWidth = 0.8 + ((y - WY) / (H - WY)) * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + l, y);
    ctx.stroke();
  }
  // lily pads, scattered (the ducklings' come with them)
  for (const [x, y, s] of [[90, 268, 26], [40, 210, 18], [520, 280, 30], [300, 284, 20], [150, 160, 12], [500, 150, 10]] as const) pad(ctx, x, y, s, r);
  // the calzone's wake: a V spreading back from its tail, and the ducklings' small ones
  ctx.strokeStyle = rgba('#ffffff', 0.4);
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 4; k++) {
    const d = 18 + k * 26;
    ctx.beginPath();
    ctx.ellipse(CAL.x + CAL.hl - 10 + d, CAL.y + 2, d * 0.9, 4 + k * 2.5, 0, Math.PI * 0.55, Math.PI * 1.45, true);
    ctx.stroke();
  }
}

/** A lily pad: a round leaf with its notch, veins from the centre, a lit rim; a white flower on some. */
function pad(ctx: Ctx, x: number, y: number, s: number, r: R): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.36);
  groundShadow(ctx, 2, 2, s, s * 0.4, 0.25, '#0a2a2a');
  const g = ctx.createRadialGradient(-s * 0.3, -s * 0.3, 0, 0, 0, s);
  g.addColorStop(0, '#9ac86a');
  g.addColorStop(1, '#4a7a3a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, s, -Math.PI * 0.42, Math.PI * 1.5 - 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#2a4a2a', 0.5);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = rgba('#d8f0a8', 0.4);
  ctx.lineWidth = 0.8;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.85);
    ctx.stroke();
  }
  ctx.restore();
  if (s > 20 && r() < 0.6) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ctx.fillStyle = k % 2 ? '#fff4f8' : '#f8d8e4';
      ctx.beginPath();
      ctx.ellipse(x - s * 0.2 + Math.cos(a) * 4, y - 4 + Math.sin(a) * 2, 4, 2.4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd040';
    ctx.beginPath();
    ctx.arc(x - s * 0.2, y - 4, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ——— the calzone ———

/** The calzone, floating side-on: a golden half-moon of baked dough, blistered and floured, its crimped edge along the
 *  top like a duck's back, its tail end tipped up, a steam vent slit with sauce peeking; the fuse curling up from its
 *  front like a neck, the spark at its tip; its reflection under it. */
function calzone(ctx: Ctx, r: R): void {
  const { x, y, hl, h } = CAL;
  const body = (p: Path2D) => {
    p.moveTo(x - hl, y);
    p.bezierCurveTo(x - hl * 0.95, y - h * 1.1, x + hl * 0.2, y - h * 1.15, x + hl * 0.85, y - h * 0.55);
    // the tail tipping up
    p.quadraticCurveTo(x + hl * 1.08, y - h * 0.62, x + hl * 1.06, y - h * 0.18);
    p.quadraticCurveTo(x + hl * 0.9, y + 6, x + hl * 0.4, y + 8);
    p.lineTo(x - hl * 0.6, y + 8);
    p.quadraticCurveTo(x - hl * 1.02, y + 6, x - hl, y);
    p.closePath();
  };
  // its reflection, dim and broken, then the water line against it
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.translate(0, (y + 8) * 2);
  ctx.scale(1, -0.55);
  const rp = new Path2D();
  body(rp);
  ctx.fillStyle = '#c88a40';
  ctx.fill(rp);
  ctx.restore();
  const p = new Path2D();
  body(p);
  solid(ctx, (q) => body(q as unknown as Path2D), { x: x - hl, y: y - h * 1.15, w: hl * 2.1, h: h * 1.15 + 8 }, 'skin', '#e0a85a', { line: CARD_LINE * 1.2 });
  ctx.save();
  ctx.clip(p);
  // baked colour: deep gold on top, paler underneath, darker browning on the crown
  const g = ctx.createLinearGradient(0, y - h * 1.1, 0, y + 8);
  g.addColorStop(0, rgba('#a85a20', 0.55));
  g.addColorStop(0.45, rgba('#e8b060', 0.15));
  g.addColorStop(1, rgba('#f4d89a', 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(x - hl, y - h * 1.2, hl * 2.2, h * 1.3);
  // blisters: dark-ringed bubbles with a light top
  for (let i = 0; i < 14; i++) {
    const bx = x - hl * 0.85 + r() * hl * 1.8;
    const by = y - h * 0.9 + r() * h * 0.8;
    const br = 1.5 + r() * 3.5;
    ctx.fillStyle = rgba('#7a3a10', 0.45);
    ctx.beginPath();
    ctx.ellipse(bx + 1, by + 1, br, br * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#f8d090', 0.65);
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.2, by - br * 0.2, br * 0.6, br * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // flour dusting
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rgba('#fffaf0', 0.25 + r() * 0.3);
    ctx.fillRect(x - hl + r() * hl * 2, y - h * 1.05 + r() * h * 0.6, 1, 1);
  }
  // the sun on its upper left
  const lg = ctx.createRadialGradient(x - hl * 0.45, y - h * 0.9, 0, x - hl * 0.45, y - h * 0.9, hl * 0.9);
  lg.addColorStop(0, rgba('#fff4d0', 0.5));
  lg.addColorStop(1, rgba('#fff4d0', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(x - hl, y - h * 1.2, hl * 2.2, h * 1.3);
  ctx.restore();
  // the crimp along its back: a rope of pinched folds
  for (let i = 0; i <= 15; i++) {
    const t = i / 15;
    const cx = x - hl * 0.92 + t * hl * 1.86;
    const cy = y - h * (1.02 - 0.55 * t * t) - Math.sin(t * Math.PI) * h * 0.12;
    solid(ctx, (q) => q.ellipse(cx, cy, 9, 6, -0.7 + t * 0.9, 0, Math.PI * 2), { x: cx - 9, y: cy - 6, w: 18, h: 12 }, 'skin', '#d89a48', { line: 1.2 });
  }
  // the steam vent: a slit with sauce in it, near its crown
  ctx.fillStyle = '#8a1a10';
  ctx.beginPath();
  ctx.ellipse(x - 6, y - h * 0.62, 13, 3.2, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#ff6a40', 0.8);
  ctx.beginPath();
  ctx.ellipse(x - 8, y - h * 0.63, 8, 1.4, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // the waterline against it
  ctx.strokeStyle = rgba('#ffffff', 0.6);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y + 7, hl * 1.08, 5, 0, 0, Math.PI);
  ctx.stroke();
  // the fuse: a twisted cord curling up from its front like a neck, singed at the tip
  const fuse = new Path2D();
  fuse.moveTo(x - hl * 0.82, y - h * 0.55);
  fuse.bezierCurveTo(x - hl * 1.25, y - h * 0.9, x - hl * 0.85, y - h * 1.35, SPARK.x, SPARK.y + 10);
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke(fuse);
  ctx.strokeStyle = '#b8a070';
  ctx.lineWidth = 3.6;
  ctx.stroke(fuse);
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = rgba('#6a5030', 0.8);
  ctx.lineWidth = 3.6;
  ctx.stroke(fuse);
  ctx.setLineDash([]);
  // the spark: the duck's head, a little fizzing star
  glowFast(ctx, SPARK.x, SPARK.y + 6, 22, '#ffb040', 0.7);
  glowFast(ctx, SPARK.x, SPARK.y + 6, 7, '#ffffff', 1);
  ctx.strokeStyle = '#fff0a0';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    const l = 7 + (k % 2) * 5;
    ctx.beginPath();
    ctx.moveTo(SPARK.x + Math.cos(a) * 3, SPARK.y + 6 + Math.sin(a) * 3);
    ctx.lineTo(SPARK.x + Math.cos(a) * l, SPARK.y + 6 + Math.sin(a) * l);
    ctx.stroke();
  }
}

// ——— the ducklings ———

function ducklings(ctx: Ctx, r: R): void {
  for (const d of [...DUCKS].reverse()) {
    pad(ctx, d.x, d.y + 2, d.w * 0.62, r);
    // the pad's little wake
    ctx.strokeStyle = rgba('#ffffff', 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(d.x + d.w * 0.7, d.y + 3, d.w * 0.5, 3, 0, Math.PI * 0.6, Math.PI * 1.4, true);
    ctx.stroke();
    groundShadow(ctx, d.x + 3, d.y, d.w * 0.4, 3, 0.45, '#1a3a2a');
    const f = litFoot(d.id, pose({ curl: 0.1, wiggle: [0.2, -0.1, 0.1, -0.1, 0.2] }), d.w, { leg: 50, light: MORNING });
    drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, d.x, d.y, d.w);
  }
}

export const CALZONEBOMB_CARD: CardSceneSpec = {
  id: 'calzonebomb',
  frame: 'window',
  motion: 'idle',
  focus: { x: 330, y: 180, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'ducks', motion: 'sprite', box: { x: 300, y: 100, w: 250, h: 160 }, draw: (ctx, r) => ducklings(ctx, r) },
    { id: 'calzone', motion: 'sprite', box: { x: CAL.x - CAL.hl - 34, y: SPARK.y - 22, w: CAL.hl * 2 + 54, h: CAL.y - SPARK.y + 60 }, draw: (ctx, r) => calzone(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e0', 0.04, { warm: '#ffd8a0', cool: '#80b0c8', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.28, '#0a1a1a', 0.55),
};

registerCardScene(
  CALZONEBOMB_CARD,
  rareLive({
    loop: 5.2,
    at: 3,
    dur: 1.5,
    sprites: { ducks: 1, calzone: 1 },
    setup(k) {
      const cal = k.sprite('calzone');
      const ducks = k.sprite('ducks');
      cal.pivot = [CAL.x, CAL.y + 8];
      ducks.pivot = [430, 236];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // it swells as the fuse fizzes, then POP: a squash and a hop
          const pre = u < 0.28 ? u / 0.28 : 0;
          const v = u < 0.28 ? 0 : (u - 0.28) / 0.72;
          squash(cal, u < 0.28 ? -pre * 0.6 : spring(v, 3, 0.04), 0.12);
          cal.y = -bump(v, 0.16) * 24;
          // the ducklings jump on their pads a moment after
          ducks.y = -bump(Math.max(0, v - 0.05) / 0.95, 0.2) * 14;
          squash(ducks, spring(Math.max(0, v - 0.05) / 0.95, 3, 0.05) * 0.4, 0.05);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the fuse fizzing: the spark flares and spits
          if (u < 0.3) {
            const f = 0.6 + 0.4 * Math.sin(u * 90);
            glowFast(ctx, SPARK.x, SPARK.y + 6, 30 * f, '#ffd060', 0.8 * Math.min(1, u / 0.05));
            for (let i = 0; i < 5; i++) {
              const a = u * 40 + i * 1.3;
              glowFast(ctx, SPARK.x + Math.cos(a) * 14 * f, SPARK.y + 6 + Math.sin(a) * 10 * f, 2.5, '#ffffff', 0.9);
            }
            return;
          }
          const v = (u - 0.28) / 0.72;
          // POP: a puff of steam and flour out of the vent, a flash
          const px = CAL.x - 6;
          const py = CAL.y - CAL.h * 0.62 + cal.y;
          glowFast(ctx, px, py, 60 * (1 - v), '#fff4d0', 0.9 * (1 - v) ** 2);
          // a cartoon puff: round lobes with a soft grey underside and an outline, rising and spreading
          const fa = Math.min(1, (1 - v) * 1.6);
          ctx.lineWidth = 2;
          for (let i = 0; i < 9; i++) {
            const a = -Math.PI / 2 + (i - 4) * 0.36;
            const d = 6 + Math.sqrt(v) * 70 * (0.3 + ((i * 5) % 9) / 11);
            const s = 9 + Math.sqrt(v) * 20 * (1 - (i % 2) * 0.25);
            const x = px + Math.cos(a) * d * 0.9;
            const y = py + Math.sin(a) * d;
            ctx.strokeStyle = rgba('#8a7a6a', 0.6 * fa);
            ctx.fillStyle = rgba('#d8d0c4', 0.95 * fa);
            ctx.beginPath();
            ctx.arc(x, y, s, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = rgba('#fffaf2', 0.95 * fa);
            ctx.beginPath();
            ctx.arc(x - s * 0.18, y - s * 0.2, s * 0.78, 0, Math.PI * 2);
            ctx.fill();
          }
          // flour specks flung out
          for (let i = 0; i < 16; i++) {
            const a = -Math.PI + (i / 15) * Math.PI;
            const d = 20 + v * (80 + (i % 4) * 16);
            ctx.fillStyle = rgba('#ffffff', 0.9 * fa);
            ctx.fillRect(px + Math.cos(a) * d * 1.4, py + Math.sin(a) * d + v * v * 30, 2.4, 2.4);
          }
          // the splash: drops thrown up and out, a ring spreading on the water
          for (let i = 0; i < 10; i++) {
            const a = Math.PI + (i / 9) * Math.PI;
            const vx = Math.cos(a) * (40 + (i % 3) * 20);
            const vy = -60 - (i % 4) * 14;
            const tt = v * 0.9;
            const x = CAL.x + Math.cos(a) * CAL.hl * 0.9 + vx * tt;
            const y = CAL.y + 6 + vy * tt + 160 * tt * tt;
            if (y > CAL.y + 10) continue;
            ctx.fillStyle = rgba('#f0fcff', 0.95 * (1 - v));
            ctx.strokeStyle = rgba('#3a7a8a', 0.6 * (1 - v));
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(x, y, 3.4, 4.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.strokeStyle = rgba('#ffffff', 0.7 * (1 - v));
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(CAL.x, CAL.y + 8, CAL.hl * (1.1 + v * 0.8), 8 + v * 10, 0, 0, Math.PI * 2);
          ctx.stroke();
        },
      };
    },
  }),
);
