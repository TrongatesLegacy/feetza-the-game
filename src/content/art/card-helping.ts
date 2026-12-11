// Second Helping's card (Legendary: full art, layered, tilting). No table, no tablecloth: the Trattoria's wood oven,
// close. Its brick mouth fills the left of the card, the fire roaring at its back; out of it, on the baker's long
// wooden peel, a brand-new pizza is coming to the table, big in the card's middle, bubbling and steaming, lit gold
// from the oven behind and from the kitchen's lamp; the peel's handle runs away off the card's foot to the right. On
// the oven's stone ledge, last time's pizza: its tray, the crusts and a slice left. The kitchen beyond, in the dark.
// Far to near: the kitchen (1), the oven and its fire (0.7), the ledge and the old pizza (0.5), the peel and the new
// pizza (0.2).
//
// Motion (a 6 s loop): the peel draws the pizza out towards us and lifts it (eased), checks and settles with a little
// bounce (follow-through), then eases back a touch, every 3 s; the fire in the oven rolls (fireRow, periodic), its light
// breathing on the pizza and the bricks; steam curls up off the pie; the cheese glistens; sparks drift up the mouth.
// Reduced motion: the still.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, loopRate, twinkles } from '../../art/scene/cardLive';
import { fireRow, steam } from '../../art/scene/fx';
import { type Box, type R, SPLIT, castShadow, glowAt, glowFast, groundShadow, polyPath, solid } from '../../art/scene/kit';
import { bump, texture as tex } from '../../art/scene/texture';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';
import { pizzaCut } from './cardKitchen';
import { H, W, room } from './cardShop';

const LOOP = 6;
const w = (rate: number) => loopRate(LOOP, rate);
/** The oven's mouth: an arch, its middle and half-width, its crown and its sill. */
const MOUTH = { x: 176, top: 112, sill: 300, hw: 118 };
/** The ledge in front of the mouth (its top edge, and its front edge's drop). */
const LEDGE = { y: 300, drop: 30 };
/** The new pizza on the peel, and the old one on the ledge. */
const NEW = { x: 300, y: 214, w: 196 };
const OLD = { x: 70, y: 312, w: 110 };
/** The peel's blade under the new pizza, its handle running off to the lower right. */
const PEEL_ANG = 0.92;
const FIRE = ['#ffe8a0', '#ffc04a', '#ff8a24', '#f0501a', '#a8200e'];

/** The arch of the mouth (to the sill). */
function mouthPath(c: Ctx): void {
  const { x, top, sill, hw } = MOUTH;
  const ry = sill - top;
  c.beginPath();
  c.moveTo(x - hw, sill);
  c.ellipse(x, sill, hw, ry, 0, Math.PI, Math.PI * 2);
  c.closePath();
}

/** Inside the oven: its dark dome, the fire at the back on the hearth, the glow on the vault. */
function inside(ctx: Ctx): void {
  const { x, top, sill, hw } = MOUTH;
  ctx.save();
  mouthPath(ctx);
  ctx.clip();
  const g = ctx.createRadialGradient(x - 30, sill - 30, 10, x, sill - 60, hw * 1.3);
  g.addColorStop(0, '#ff9a3a');
  g.addColorStop(0.35, '#a83a14');
  g.addColorStop(1, '#1a0604');
  ctx.fillStyle = g;
  ctx.fillRect(x - hw, top, hw * 2, sill - top);
  // the vault's bricks, faint in the glow
  ctx.strokeStyle = rgba('#2a0a04', 0.18);
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(x, sill + 20, hw * (1 - i * 0.12), (sill - top) * (1 - i * 0.1), 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // the hearth: glowing coals and ash across the oven's floor
  const hy = sill - 16;
  ctx.fillStyle = '#2a0c06';
  ctx.beginPath();
  ctx.ellipse(x, hy + 10, hw * 0.95, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    glowAt(ctx, x - 50 + Math.cos(a * 3.1) * 50, hy + 4 + Math.sin(a * 1.7) * 6, 6 + (i % 4) * 2, i % 3 ? '#ff6a1a' : '#ffc050', 0.55);
  }
  glowAt(ctx, x - 40, hy - 20, 110, '#ff8a2a', 0.4, 0.6);
  ctx.restore();
}

/** The fire at the oven's back (still; live it burns). */
function ovenFire(ctx: Ctx, ph: number): void {
  ctx.save();
  mouthPath(ctx);
  ctx.clip();
  fireRow(ctx, MOUTH.x - 110, MOUTH.x + 20, MOUTH.sill - 12, 120, ph, { n: 5, seed: 3, cols: FIRE });
  ctx.restore();
}

/** The oven's front: brick, the arch's voussoirs round the mouth, soot over it, the fire's light on its edge. */
function ovenFace(ctx: Ctx, r: R): void {
  const { x, top, sill, hw } = MOUTH;
  // the face: from off the card's left to past the arch, from the top down to the ledge
  const face = polyPath([[-30, -30], [x + hw + 110, -30], [x + hw + 80, LEDGE.y], [-30, LEDGE.y]]);
  const fb: Box = { x: -30, y: -30, w: x + hw + 140, h: LEDGE.y + 30 };
  ctx.save();
  face(ctx);
  ctx.clip();
  ctx.fillStyle = '#3a1a14';
  ctx.fillRect(fb.x, fb.y, fb.w, fb.h);
  // courses of brick
  const BH = 17;
  for (let row = 0; row * BH < LEDGE.y + 40; row++) {
    const y0 = -30 + row * BH;
    const off = (row & 1) * 22;
    for (let bx = -60 + off; bx < fb.x + fb.w; bx += 44) {
      ctx.fillStyle = mix(mix('#7a3424', '#5a2418', r()), '#8a5038', r() * 0.25);
      ctx.fillRect(bx + 1.2, y0 + 1.2, 41.6, BH - 2.4);
    }
  }
  const m = (c: Ctx) => face(c);
  void m;
  const fm = (c: Ctx) => c.fillRect(fb.x, fb.y, fb.w, fb.h);
  tex(ctx, 'stone', fm, fb, { alpha: 0.5, scale: 130, offset: [r() * 200, r() * 200] });
  bump(ctx, 'stone', fm, fb, { alpha: 0.4, scale: 130, light: [0.6, 1] });
  // the arch: two rings of wedge bricks round the mouth
  for (let ring = 0; ring < 2; ring++) {
    const r0 = 1 + ring * 0.16;
    const r1 = r0 + 0.15;
    const n = 15 + ring * 2;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI + (i / n) * Math.PI;
      const a1 = Math.PI + ((i + 1) / n) * Math.PI;
      const ry = sill - top;
      const pt = (a: number, k: number): [number, number] => [x + Math.cos(a) * hw * k, sill + Math.sin(a) * ry * k];
      const p = polyPath([pt(a0 + 0.008, r0), pt(a1 - 0.008, r0), pt(a1 - 0.008, r1), pt(a0 + 0.008, r1)]);
      ctx.fillStyle = mix(mix('#8a3a26', '#6a2a1c', r()), '#a05a40', r() * 0.3);
      p(ctx);
      ctx.fill();
    }
  }
  tex(ctx, 'stone', fm, fb, { alpha: 0.25, scale: 90, offset: [r() * 200, r() * 200] });
  // soot blown up the face over the mouth, the fire's light on the arch's inner edge and the face round it
  const so = ctx.createRadialGradient(x - 20, top - 10, 10, x - 20, top - 30, 150);
  so.addColorStop(0, rgba('#0a0402', 0.7));
  so.addColorStop(1, rgba('#0a0402', 0));
  ctx.fillStyle = so;
  ctx.fillRect(fb.x, fb.y, fb.w, fb.h);
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, sill - 20, hw * 1.7, '#ff6a2a', 0.3, 0.8);
  // the kitchen's lamp from the upper right on the face's far side
  glowAt(ctx, x + hw + 40, 40, 220, '#ffd8a0', 0.12, 0.8);
  ctx.globalCompositeOperation = 'source-over';
  // the face falling into the dark at the card's left and top
  const dk = ctx.createLinearGradient(-30, 0, x + 40, 0);
  dk.addColorStop(0, rgba('#0a0406', 0.6));
  dk.addColorStop(1, rgba('#0a0406', 0));
  ctx.fillStyle = dk;
  ctx.fillRect(fb.x, fb.y, fb.w, fb.h);
  ctx.restore();
  // the face's edge on the right, catching the lamp
  ctx.strokeStyle = rgba('#ffc890', 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + hw + 110, -30);
  ctx.lineTo(x + hw + 80, LEDGE.y);
  ctx.stroke();
}

/** The stone ledge in front of the mouth (its top and its front edge), and under it the oven's brick base with its
 *  arched store of logs, stacked end on to us, lit by the fire above. */
function ledge(ctx: Ctx, r: R): void {
  const T = LEDGE.y;
  const F = T + 22;
  const B = F + LEDGE.drop;
  // the base: brick, from under the ledge to the card's foot
  const base: Box = { x: -30, y: B, w: W + 60, h: H + 30 - B };
  ctx.fillStyle = '#2e140e';
  ctx.fillRect(base.x, base.y, base.w, base.h);
  const BH = 17;
  for (let row = 0; B + row * BH < H + 20; row++) {
    const off = (row & 1) * 22;
    for (let bx = -60 + off; bx < W + 40; bx += 44) {
      ctx.fillStyle = mix(mix('#6a2e20', '#4a2018', r()), '#7a4434', r() * 0.25);
      ctx.fillRect(bx + 1.2, B + row * BH + 1.2, 41.6, BH - 2.4);
    }
  }
  const bm = (c: Ctx) => c.fillRect(base.x, base.y, base.w, base.h);
  tex(ctx, 'stone', bm, base, { alpha: 0.45, scale: 130, offset: [r() * 200, r() * 200] });
  // the log store: an arch in the base, dark inside, logs stacked end on
  const LX = 210;
  const LW = 170;
  const LT = B + 60;
  const store = (c: Ctx) => {
    c.beginPath();
    c.moveTo(LX - LW, H + 30);
    c.lineTo(LX - LW, LT + 70);
    c.ellipse(LX, LT + 70, LW, 70, 0, Math.PI, Math.PI * 2);
    c.lineTo(LX + LW, H + 30);
    c.closePath();
  };
  ctx.fillStyle = '#0e0604';
  store(ctx);
  ctx.fill();
  ctx.save();
  store(ctx);
  ctx.clip();
  const logs: [number, number, number][] = [];
  for (let row = 0; row < 7; row++) {
    const rr = 21;
    const y = H + 10 - row * rr * 1.72;
    for (let i = -1; i < 10; i++) logs.push([LX - LW + i * rr * 2 + (row & 1) * rr + (r() - 0.5) * 4, y + (r() - 0.5) * 4, rr * (0.82 + r() * 0.24)]);
  }
  for (const [x, y, rr] of logs) {
    // bark, then the cut face: pale wood, its rings, a crack, darker towards its edge
    ctx.fillStyle = '#2a160c';
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - rr * 0.2, y - rr * 0.25, 1, x, y, rr * 0.86);
    g.addColorStop(0, '#d8a870');
    g.addColorStop(0.7, '#a87040');
    g.addColorStop(1, '#5a3418');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#5a3014', 0.4);
    ctx.lineWidth = 0.8;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(x + 1, y + 1, rr * 0.2 * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#2a1206', 0.6);
    ctx.beginPath();
    ctx.moveTo(x, y);
    const a = r() * 6.28;
    ctx.lineTo(x + Math.cos(a) * rr * 0.8, y + Math.sin(a) * rr * 0.8);
    ctx.stroke();
  }
  const lm = (c: Ctx) => c.fillRect(LX - LW, LT, LW * 2, H);
  tex(ctx, 'wood', lm, { x: LX - LW, y: LT, w: LW * 2, h: H - LT }, { alpha: 0.35, scale: 90, offset: [r() * 200, r() * 200] });
  // the store's dark: deep under its crown, the light from the room in front catching the lower logs
  const sd = ctx.createLinearGradient(0, LT, 0, H);
  sd.addColorStop(0, rgba('#050202', 0.85));
  sd.addColorStop(0.5, rgba('#050202', 0.35));
  sd.addColorStop(1, rgba('#050202', 0.5));
  ctx.fillStyle = sd;
  ctx.fillRect(LX - LW, LT, LW * 2, H);
  ctx.restore();
  // the store's arch: a ring of brick
  ctx.strokeStyle = '#7a3424';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(LX - LW - 6, H + 30);
  ctx.lineTo(LX - LW - 6, LT + 70);
  ctx.ellipse(LX, LT + 70, LW + 6, 76, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(LX + LW + 6, H + 30);
  ctx.stroke();
  // the base in the dark, the fire's light on its top under the ledge
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, MOUTH.x, B, 280, '#ff6a2a', 0.18, 0.3);
  ctx.restore();
  const dk = ctx.createLinearGradient(0, B, 0, H);
  dk.addColorStop(0, rgba('#0a0406', 0.25));
  dk.addColorStop(1, rgba('#0a0406', 0.6));
  ctx.fillStyle = dk;
  ctx.fillRect(base.x, base.y, base.w, base.h);
  // the ledge: its top (seen from a little above) and its front edge, stone, floured, lit by the oven
  const top = polyPath([[-30, T], [W + 30, T], [W + 30, F], [-30, F]]);
  const front = polyPath([[-30, F], [W + 30, F], [W + 30, B], [-30, B]]);
  const lb: Box = { x: -30, y: T, w: W + 60, h: B - T };
  solid(ctx, top, lb, 'stone', '#8a7a70', { line: false, depth: 0 });
  solid(ctx, front, lb, 'stone', '#4a3e3a', { line: false, depth: 0 });
  for (const [p, l] of [
    [top, [-0.4, -1]],
    [front, [0, -1]],
  ] as const) {
    const m = (c: Ctx) => {
      p(c);
      c.fill();
    };
    tex(ctx, 'stone', m, lb, { alpha: 0.55, scale: 90, offset: [r() * 200, r() * 200] });
    bump(ctx, 'stone', m, lb, { alpha: 0.4, scale: 90, light: l });
  }
  ctx.save();
  top(ctx);
  ctx.clip();
  ctx.fillStyle = rgba('#f4ece0', 0.3);
  for (let i = 0; i < 50; i++) {
    ctx.beginPath();
    ctx.arc(r() * W, T + 2 + r() * 18, 0.8 + r() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, MOUTH.x, T + 6, 220, '#ff7a2a', 0.45, 0.2);
  ctx.restore();
  // its near edge catching the light; its foot's shadow on the base
  ctx.strokeStyle = rgba('#ffd8b0', 0.45);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-30, F);
  ctx.lineTo(W + 30, F);
  ctx.stroke();
  const fs = ctx.createLinearGradient(0, B, 0, B + 18);
  fs.addColorStop(0, rgba('#050202', 0.7));
  fs.addColorStop(1, rgba('#050202', 0));
  ctx.fillStyle = fs;
  ctx.fillRect(-30, B, W + 60, 18);
}

/** The old pizza on its tray: the crusts gnawed, one slice left, crumbs. */
function old(ctx: Ctx, r: R): void {
  const { x, y, w: pw } = OLD;
  const rx = pw * 0.56;
  const ry = rx * 0.34;
  groundShadow(ctx, x + 8, y + 6, rx * 1.05, ry * 0.9, 0.55);
  const tray = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  };
  solid(ctx, tray, { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }, 'chrome', '#8a8480', { line: 1.4, depth: 0 });
  ctx.strokeStyle = rgba('#fff0d0', 0.4);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 3, ry - 2, 0, Math.PI * 1.1, Math.PI * 1.7);
  ctx.stroke();
  pizzaCut(ctx, 'margherita', x, y - 2, pw * 0.92, 0.34, [[-2.9, 1.9]]);
  // crusts left on the tray
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = 2.2 + i * 0.5;
    ctx.strokeStyle = '#a8662c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(x - 6 + i * 10, y + 2, rx * 0.6, ry * 0.5, 0, a, a + 0.5);
    ctx.stroke();
    ctx.strokeStyle = rgba('#e8b070', 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#d8a050', 0.8);
  for (let i = 0; i < 8; i++) ctx.fillRect(x + (r() - 0.5) * rx * 1.4, y + (r() - 0.5) * ry, 2, 1.6);
}

/** The peel's blade under the pie and its handle off the card's foot, wood lit by the oven and the lamp. */
function peelAndPie(ctx: Ctx, r: R): void {
  const { x, y, w: pw } = NEW;
  const bw = pw * 1.26;
  const bh = bw * 0.36;
  // the handle: from the blade's near edge away to the lower right, off the card
  const hx = x + Math.cos(PEEL_ANG) * bw * 0.42;
  const hy = y + Math.sin(PEEL_ANG) * bh * 0.9;
  const ex = hx + Math.cos(PEEL_ANG) * 520;
  const ey = hy + Math.sin(PEEL_ANG) * 520;
  const nx = -Math.sin(PEEL_ANG);
  const ny = Math.cos(PEEL_ANG);
  const pole = polyPath([[hx + nx * 9, hy + ny * 9], [ex + nx * 16, ey + ny * 16], [ex - nx * 16, ey - ny * 16], [hx - nx * 9, hy - ny * 9]]);
  const pb: Box = { x: hx - 20, y: hy - 20, w: ex - hx + 40, h: ey - hy + 40 };
  castShadow(ctx, pole, 10, 10, 0.4);
  solid(ctx, pole, pb, 'wood', '#a8743e', { line: 1.6, depth: 0 });
  const pm = (c: Ctx) => {
    pole(c);
    c.fill();
  };
  tex(ctx, 'wood', pm, pb, { alpha: 0.6, scale: 140, rot: PEEL_ANG, form: 'cyl', axis: PEEL_ANG, offset: [r() * 200, r() * 200] });
  // the blade: a thin board, its edge showing, the pie on it
  const blade = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y + 6, bw / 2, bh / 2, 0, 0, Math.PI * 2);
  };
  ctx.fillStyle = '#5a3a1c';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, bw / 2, bh / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  castShadow(ctx, blade, 12, 12, 0.35);
  const bb: Box = { x: x - bw / 2, y: y + 6 - bh / 2, w: bw, h: bh };
  solid(ctx, blade, bb, 'wood', '#c08a50', { line: 1.8, depth: 0 });
  const bm = (c: Ctx) => {
    blade(c);
    c.fill();
  };
  tex(ctx, 'wood', bm, bb, { alpha: 0.55, scale: 120, offset: [r() * 200, r() * 200] });
  ctx.save();
  blade(ctx);
  ctx.clip();
  ctx.fillStyle = rgba('#fff8ea', 0.3);
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc(x + (r() - 0.5) * bw, y + 6 + (r() - 0.5) * bh, 1 + r() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // the pie: fresh, thick, its toppings in relief; the oven's gold under its edge
  pizzaSolid(ctx, 'pepperoni', x, y, pw, 0.36, { thick: 0.07, under: '#ffb050', underA: 0.6 });
  // the oven's light from behind on its far edge, the lamp's on its near cheese
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x - pw * 0.3, y - pw * 0.12, pw * 0.4, '#ff9a3a', 0.35, 0.4);
  glowAt(ctx, x + pw * 0.15, y - 4, pw * 0.25, '#fff0c0', 0.25, 0.4);
  ctx.restore();
}

export const HELPING_CARD: CardSceneSpec = {
  id: 'helping',
  frame: 'full',
  motion: 'tilt',
  focus: { x: NEW.x - 20, y: NEW.y - 10, r: 104 },
  textures: ['stone', 'wood'],
  // (raised from 4.75: the peel and its pie are one big sprite, its handle running off the card)
  budget: 5.25 * 1048576,
  layers: [
    {
      // the kitchen beyond, dark and out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'kitchen', { x: 900, y: 200, w: 760, h: 820 }, '#3a2a30', 3);
        glowAt(ctx, 470, 60, 200, '#ffd8a0', 0.16, 0.8);
      },
    },
    {
      id: 'oven',
      depth: 0.7,
      box: { x: 0, y: 0, w: W, h: LEDGE.y + 4 },
      draw(ctx, r) {
        ovenFace(ctx, r);
        inside(ctx);
      },
    },
    {
      // the fire (still; live it burns)
      id: 'fire', stillOnly: true,
      depth: 0.7,
      motion: 'sprite',
      box: { x: MOUTH.x - MOUTH.hw, y: MOUTH.top, w: MOUTH.hw * 2, h: MOUTH.sill - MOUTH.top },
      draw(ctx) {
        ovenFire(ctx, 0);
      },
    },
    {
      id: 'ledge',
      depth: 0.5,
      box: { x: 0, y: LEDGE.y - 10, w: W, h: H - LEDGE.y + 10 },
      draw(ctx, r) {
        ledge(ctx, r);
        old(ctx, r);
      },
    },
    {
      // the peel and the new pie (it comes out to us and settles)
      id: 'new',
      depth: 0.2,
      motion: 'sprite',
      box: { x: NEW.x - 130, y: NEW.y - 90, w: W - NEW.x + 130, h: H - NEW.y + 90 },
      draw(ctx, r) {
        peelAndPie(ctx, r);
        steam(ctx, r, NEW.x, NEW.y - 26, 90, 90, 0.35);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffc890', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(HELPING_CARD, (k) => {
  const pie = k.sprite('new');
  const fire = k.sprite('fire');
  pie.pivot = [W, H];
  const fx = liveAll(
    twinkles({ x: NEW.x, y: NEW.y - 4, rx: 80, ry: 24, every: [0.2, 0.5], size: [3, 6], follow: () => [pie.x, pie.y] }),
    embersLive({ x: MOUTH.x - 30, y: MOUTH.sill - 40, w: 160, h: 200, n: 14, wind: 6 }),
  );
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      fire.visible = k.calm;
      if (k.calm) return;
      // every 3 s: drawn out to us and lifted (eased in and out), a check and a little bounce as it settles, then
      // eased back a touch, ready to come again
      const b = (t / (LOOP / 2)) % 1;
      const out = b < 0.35 ? ease(b / 0.35) : b < 0.75 ? 1 : 1 - ease((b - 0.75) / 0.25);
      const bounce = b > 0.35 && b < 0.75 ? Math.sin(((b - 0.35) / 0.4) * Math.PI * 3) * Math.exp(-((b - 0.35) / 0.4) * 5) : 0;
      pie.x = out * 16;
      pie.y = out * 12 - Math.sin(Math.min(1, b / 0.35) * Math.PI) ** 2 * 10 + bounce * 4;
      pie.rotation = -bounce * 0.008 + Math.sin(t * w(1.1)) * 0.003;
    },
    draw(ctx, t) {
      if (!k.calm) {
        ctx.save();
        ctx.translate(...k.shift(0.7));
        ovenFire(ctx, (t / 1.5) % 1);
        ctx.restore();
        // the fire's light breathing on the pie and the bricks
        glowFast(ctx, MOUTH.x, MOUTH.sill - 40, 260, '#ff6a2a', 0.06 + Math.sin(t * w(5.2)) * 0.02 + Math.sin(t * w(8.9)) * 0.015);
        // steam curling up off the pie
        for (let i = 0; i < 5; i++) {
          const p = (t / 2 + i / 5) % 1;
          const sx = NEW.x + pie.x - 40 + i * 20 + Math.sin(p * 5 + i) * 10;
          const sy = NEW.y + pie.y - 20 - p * 110;
          glowFast(ctx, sx, sy, 10 + p * 26, '#fff4e4', 0.12 * Math.sin(p * Math.PI));
        }
      }
      fx.draw(ctx, t);
    },
  };
});

const ease = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
