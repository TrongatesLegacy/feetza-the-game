// Exclusive Menu's card (Legendary: full art, layered, tilting with the pointer or a finger). The Trattoria after
// hours, its stage dressed for one guest: velvet curtains drawn back, a spotlight down through the dark onto a
// gold-tooled menu on a brass easel, a silk top hat hanging over it in the light, and Waiter Walt, nose in the air,
// presenting it on his silver tray. Far to near: the room (depth 1), the valance, the light, Walt, the easel and
// menu, the hat, the curtains (depth 0). The hat bobs, the light sways, the curtains breathe, sparkles turn in the
// beam and dust drifts through it.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette, kitCrop } from '../../art/scene/card';
import { type R, SPLIT, castShadow, glowAt, glowFast, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { kitSpec } from '../../art/scene/layers';
import { shaft } from '../../art/scene/light';
import { board } from '../../art/scene/materials';
import { drape } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { spec as specular, texture } from '../../art/style/kit';
import { type Ctx, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, patch } from './cardBits';

const W = 560;
const H = 600;
/** The spotlight's pool: where the menu stands. */
const SPOT = { x: 262, y: 200 };
const HAT = { x: 214, y: 96, w: 84 };
const MENU = { x: 300, y: 92, w: 70, h: 86 };
const WALT = { x: 398, y: 186, w: 84 };
const GOLD = '#e8b84a';

/** Gold tooling: a fine line of gold leaf, a lit edge above it and a shadow under it (tooled into leather). */
function tooled(ctx: Ctx, path: (c: Ctx) => void, w = 1.4): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.translate(0.6, 0.8);
  ctx.strokeStyle = rgba('#1a0408', 0.6);
  ctx.lineWidth = w * 1.4;
  path(ctx);
  ctx.stroke();
  ctx.translate(-0.6, -0.8);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = w;
  path(ctx);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff4c0', 0.7);
  ctx.lineWidth = w * 0.4;
  ctx.translate(-0.3, -0.4);
  path(ctx);
  ctx.stroke();
  ctx.restore();
}

/** The menu on its easel: a burgundy leather cover, gold-tooled, MENU in gold over a crown. */
function menu(ctx: Ctx, r: R): void {
  const { x, y, w, h } = MENU;
  const x0 = x - w / 2;
  // the brass easel: two legs splayed, a back leg, the ledge the menu rests on
  const brass = '#c89a3a';
  for (const [ax, bx] of [
    [x - 14, x - 34],
    [x + 14, x + 34],
  ] as const) {
    const leg = (c: Ctx) => {
      c.beginPath();
      c.moveTo(ax - 2.5, y - 10);
      c.lineTo(ax + 2.5, y - 10);
      c.lineTo(bx + 3, y + h + 46);
      c.lineTo(bx - 3, y + h + 46);
      c.closePath();
    };
    solid(ctx, leg, { x: Math.min(ax, bx) - 4, y: y - 10, w: Math.abs(bx - ax) + 8, h: h + 56 }, 'chrome', brass, { line: CARD_LINE, depth: 0 });
  }
  groundShadow(ctx, x + 6, y + h + 46, 54, 7, 0.55);
  // the cover, standing a little back on the ledge
  const cover = (c: Ctx) => {
    c.beginPath();
    c.roundRect(x0, y, w, h, 4);
  };
  castShadow(ctx, cover, 6, 6, 0.45);
  solid(ctx, cover, { x: x0, y, w, h }, 'leather', '#7a1424', { line: CARD_LINE, depth: 0 });
  within(ctx, cover, () => {
    texture(ctx, 'leather', { x: x0, y, w, h }, 0.35, 1.2);
    // the spine's shadow down its left edge
    const sg = ctx.createLinearGradient(x0, 0, x0 + 10, 0);
    sg.addColorStop(0, rgba('#1a0408', 0.6));
    sg.addColorStop(1, rgba('#1a0408', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(x0, y, 10, h);
  });
  // the tooling: a double border with corner flourishes
  tooled(ctx, (c) => {
    c.beginPath();
    c.roundRect(x0 + 6, y + 6, w - 12, h - 12, 2);
  }, 1.6);
  tooled(ctx, (c) => {
    c.beginPath();
    c.roundRect(x0 + 10, y + 10, w - 20, h - 20, 1);
  }, 0.8);
  for (const [cx, cy, sx, sy] of [
    [x0 + 10, y + 10, 1, 1],
    [x0 + w - 10, y + 10, -1, 1],
    [x0 + 10, y + h - 10, 1, -1],
    [x0 + w - 10, y + h - 10, -1, -1],
  ] as const)
    tooled(ctx, (c) => {
      c.beginPath();
      c.moveTo(cx, cy + sy * 12);
      c.quadraticCurveTo(cx + sx * 2, cy + sy * 2, cx + sx * 12, cy);
      c.moveTo(cx + sx * 5, cy + sy * 5);
      c.arc(cx + sx * 6, cy + sy * 6, 1.6, 0, Math.PI * 2);
    }, 1);
  // the crown, then MENU
  tooled(ctx, (c) => {
    const cy = y + h * 0.3;
    c.beginPath();
    const k = w / 84;
    c.moveTo(x - 14 * k, cy + 8 * k);
    c.lineTo(x - 16 * k, cy - 6 * k);
    c.lineTo(x - 7 * k, cy + 1 * k);
    c.lineTo(x, cy - 10 * k);
    c.lineTo(x + 7 * k, cy + 1 * k);
    c.lineTo(x + 16 * k, cy - 6 * k);
    c.lineTo(x + 14 * k, cy + 8 * k);
    c.closePath();
  }, 1.6);
  ctx.save();
  ctx.font = `${Math.round(h * 0.19)}px 'Lilita One', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#1a0408', 0.6);
  const ty = y + h * 0.6;
  ctx.fillText('MENU', x + 0.8, ty + 1);
  const tg = ctx.createLinearGradient(0, ty - 9, 0, ty + 9);
  tg.addColorStop(0, '#fff0b0');
  tg.addColorStop(0.5, GOLD);
  tg.addColorStop(1, '#a8741a');
  ctx.fillStyle = tg;
  ctx.fillText('MENU', x, ty);
  ctx.restore();
  tooled(ctx, (c) => {
    c.beginPath();
    c.moveTo(x - w * 0.26, y + h * 0.77);
    c.lineTo(x + w * 0.26, y + h * 0.77);
  }, 1);
  // the spotlight on it: bright on top, a sheen on the leather
  specular(ctx, x - w * 0.16, y + h * 0.18, w * 0.28, h * 0.12, 0.22);
  rim(ctx, cover, 0.4, 3);
  void r;
}

/** A silk top hat: a tall crown, a red satin band, a curled brim, the silk's sheen in soft vertical bands. */
function topHat(ctx: Ctx, x: number, y: number, w: number): void {
  const cw = w * 0.62;
  const ch = w * 0.7;
  const by = y + ch * 0.5;
  const crown = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - cw * 0.48, by);
    c.lineTo(x - cw * 0.52, y - ch * 0.5);
    c.quadraticCurveTo(x, y - ch * 0.58, x + cw * 0.52, y - ch * 0.5);
    c.lineTo(x + cw * 0.48, by);
    c.closePath();
  };
  const brim = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, by + 2, w / 2, w * 0.12, 0, 0, Math.PI * 2);
  };
  // the brim's back half, then the crown, then the brim's front lip
  solid(ctx, brim, { x: x - w / 2, y: by - w * 0.12, w, h: w * 0.28 }, 'enamel', '#22222c', { line: CARD_LINE, depth: 0 });
  solid(ctx, crown, { x: x - cw / 2, y: y - ch * 0.58, w: cw, h: ch * 1.08 }, 'enamel', '#1c1c26', { line: CARD_LINE, depth: 0 });
  within(ctx, crown, () => {
    // silk: soft vertical sheen, brightest on the side the spot falls on
    for (const [k, a] of [
      [-0.28, 0.5],
      [-0.12, 0.18],
      [0.3, 0.12],
    ] as const) {
      const sx = x + cw * k;
      const g = ctx.createLinearGradient(sx - 6, 0, sx + 6, 0);
      g.addColorStop(0, rgba('#c8d0ff', 0));
      g.addColorStop(0.5, rgba('#e8ecff', a));
      g.addColorStop(1, rgba('#c8d0ff', 0));
      ctx.fillStyle = g;
      ctx.fillRect(sx - 6, y - ch, 12, ch * 2);
    }
    // the band
    ctx.fillStyle = '#8a1020';
    ctx.fillRect(x - cw, by - ch * 0.26, cw * 2, ch * 0.2);
    ctx.fillStyle = rgba('#ff8a8a', 0.35);
    ctx.fillRect(x - cw, by - ch * 0.26, cw * 2, ch * 0.04);
    ctx.fillStyle = rgba('#000000', 0.35);
    ctx.fillRect(x - cw, by - ch * 0.09, cw * 2, ch * 0.03);
  });
  // the top's oval, catching the light
  ctx.save();
  ctx.fillStyle = rgba('#8a90b8', 0.35);
  ctx.beginPath();
  ctx.ellipse(x, y - ch * 0.53, cw * 0.48, cw * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // the brim's front lip: the curl, lit along its top
  ctx.save();
  ctx.strokeStyle = '#2e2e3a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(x, by + 2, w / 2 - 1.5, w * 0.12 - 1.5, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#dfe4ff', 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, by + 1, w / 2 - 2, w * 0.12 - 2.5, 0, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.restore();
  rim(ctx, crown, 0.5, 3);
}

/** A velvet curtain hanging from the top, drawn back to a tie at (tx, ty): `side` −1 the left one, 1 the right. */
function curtain(ctx: Ctx, side: -1 | 1, r: R): void {
  const x0 = side < 0 ? -10 : W + 10;
  // (its inner edge: wide at the top, swept back to the tie near the wall, flaring again below it)
  const inner = side < 0 ? 160 : W - 160;
  const tieY = 330;
  const tieX = inner + side * 90;
  const botX = inner + side * 40;
  const path = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x0, -10);
    c.lineTo(inner, -10);
    c.bezierCurveTo(inner + side * 6, 110, tieX - side * 36, tieY - 90, tieX, tieY);
    c.bezierCurveTo(tieX - side * 14, tieY + 70, botX + side * 6, H - 80, botX, H + 10);
    c.lineTo(x0, H + 10);
    c.closePath();
  };
  const bx = Math.min(x0, inner) - 10;
  const box = { x: bx, y: -10, w: Math.abs(inner - x0) + 20, h: H + 20 };
  castShadow(ctx, path, 14, 18, 0.5, '#0a0204');
  drape(ctx, path, box, '#8e1426', { fold: 19, depth: 0.9, phase: side < 0 ? 0.3 : 1.7, gather: [tieX, tieY, 0.85] });
  within(ctx, path, () => {
    // velvet: a soft bloom on the folds that face the spot
    const g = ctx.createLinearGradient(x0, 0, inner, 0);
    g.addColorStop(0, rgba('#000000', 0.55));
    g.addColorStop(0.7, rgba('#000000', 0.1));
    g.addColorStop(1, rgba('#ff6a7a', 0.16));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
  });
  ctx.strokeStyle = '#2a0408';
  ctx.lineWidth = CARD_LINE;
  path(ctx);
  ctx.stroke();
  // the gold tie-back and its tassel
  const tx = tieX;
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0, tieY - 6);
  ctx.quadraticCurveTo((x0 + tx) / 2, tieY + 14, tx + side * 6, tieY);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0b0', 0.6);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  const tassel = (c: Ctx) => {
    c.beginPath();
    c.moveTo(tx - 4, tieY);
    c.lineTo(tx + 4, tieY);
    c.lineTo(tx + 9, tieY + 30);
    c.lineTo(tx - 9, tieY + 30);
    c.closePath();
  };
  solid(ctx, tassel, { x: tx - 9, y: tieY, w: 18, h: 30 }, 'canvas', GOLD, { line: CARD_LINE, depth: 0 });
  within(ctx, tassel, () => {
    ctx.strokeStyle = rgba('#7a4a10', 0.6);
    ctx.lineWidth = 0.8;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(tx + i * 0.8, tieY + 6);
      ctx.lineTo(tx + i * 2.4, tieY + 30);
      ctx.stroke();
    }
  });
  void r;
}

export const EXCLUSIVE_MENU_CARD: CardSceneSpec = {
  id: 'exclusivemenu',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 262, y: 112, r: 62 },
  budget: 5.25 * 1048576,
  layers: [
    {
      // the Trattoria after hours: its own back wall and oven, far and dark beyond the stage
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        kitCrop(ctx, kitSpec('trattoria'), { x: 560, y: 30, w: 760, h: 810 }, { x: -20, y: -20, w: W + 40, h: H + 40 }, { blur: 2.2 });
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = '#5a3a46';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        // the stage floor: dark boards running back to the wall
        const fy = 214;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, fy, W, H - fy);
        ctx.clip();
        for (let i = 0; i < 9; i++) board(ctx, r, 0, fy + i * 40, W, 40, shade('#4a2a1a', (i % 3) * 0.04 - 0.05));
        const fg = ctx.createLinearGradient(0, fy, 0, fy + 120);
        fg.addColorStop(0, rgba('#0a0406', 0.75));
        fg.addColorStop(1, rgba('#0a0406', 0.15));
        ctx.fillStyle = fg;
        ctx.fillRect(0, fy, W, H - fy);
        ctx.restore();
        // the spot's pool on the boards
        glowAt(ctx, SPOT.x, fy + 30, 150, '#ffe6b0', 0.4, 0.3);
      },
    },
    {
      // the valance across the top: a swagged velvet pelmet, gold fringe
      id: 'valance',
      depth: 0.8,
      box: { x: 0, y: 0, w: W, h: 70 },
      draw(ctx) {
        const path = (c: Ctx) => {
          c.beginPath();
          c.moveTo(-10, -10);
          c.lineTo(W + 10, -10);
          c.lineTo(W + 10, 40);
          for (let i = 6; i >= 0; i--) c.quadraticCurveTo(i * (W / 6) + W / 12, 58, i * (W / 6), 36);
          c.closePath();
        };
        drape(ctx, path, { x: -10, y: -10, w: W + 20, h: 70 }, '#7a1020', { fold: 12, depth: 0.7 });
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(W + 10, 40);
        for (let i = 6; i >= 0; i--) ctx.quadraticCurveTo(i * (W / 6) + W / 12, 58, i * (W / 6), 36);
        ctx.stroke();
        ctx.strokeStyle = '#2a0408';
        ctx.lineWidth = CARD_LINE;
        path(ctx);
        ctx.stroke();
      },
    },
    {
      // the spotlight: a shaft down through the dark (a sprite of light: it adds)
      id: 'beam',
      depth: 0.6,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 60, y: 0, w: 380, h: 300 },
      draw(ctx, r) {
        shaft(ctx, r, [SPOT.x - 22, 0, SPOT.x + 22, 0], [SPOT.x - 130, 290, SPOT.x + 130, 290], '#ffe9b8', 0.34, { streaks: 7, motes: 0 });
        glowAt(ctx, SPOT.x, HAT.y + 20, 120, '#ffe0a0', 0.18);
      },
    },
    {
      // Waiter Walt, nose in the air, presenting it on his silver tray
      id: 'walt',
      depth: 0.45,
      box: { x: 290, y: 0, w: 220, h: 300 },
      draw(ctx) {
        groundShadow(ctx, WALT.x + 12, WALT.y + 30, 60, 8, 0.5);
        footIn(ctx, 'waiter', { ...STANCES.rest, tilt: -0.12 }, WALT.x, WALT.y, WALT.w, (c) => {
          // the spot's spill on the side facing it, the room's dark on the far side
          patch(c, WALT.x - 60, 140, 70, 90, '#ffe6b8', 0.35);
          patch(c, WALT.x + 60, 200, 80, 100, '#0a0410', 0.35);
        });
      },
    },
    {
      // the menu on its easel, in the pool of light
      id: 'menu',
      depth: 0.3,
      box: { x: 226, y: 76, w: 150, h: 170 },
      draw(ctx, r) {
        menu(ctx, r);
      },
    },
    {
      // the top hat, hanging over the menu in the light (a sprite: it bobs)
      id: 'hat',
      depth: 0.15,
      motion: 'sprite',
      box: { x: HAT.x - 62, y: 30, w: 124, h: 116 },
      draw(ctx) {
        ctx.translate(HAT.x, HAT.y);
        ctx.rotate(0.16);
        ctx.translate(-HAT.x, -HAT.y);
        topHat(ctx, HAT.x, HAT.y, HAT.w);
      },
    },
    {
      // the curtains, drawn back either side (sprites: they breathe)
      id: 'curtainL',
      depth: 0,
      motion: 'sprite',
      box: { x: 0, y: 0, w: 220, h: H },
      draw(ctx, r) {
        curtain(ctx, -1, r);
      },
    },
    {
      id: 'curtainR',
      depth: 0.02,
      motion: 'sprite',
      box: { x: W - 220, y: 0, w: 220, h: H },
      draw(ctx, r) {
        curtain(ctx, 1, r);
      },
    },
    { id: 'sparkle', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.4),
};

registerCardScene(EXCLUSIVE_MENU_CARD, (k) => {
  const hat = k.sprite('hat');
  const beam = k.sprite('beam');
  const cl = k.sprite('curtainL');
  const cr = k.sprite('curtainR');
  hat.pivot = [HAT.x, HAT.y + 40];
  beam.pivot = [SPOT.x, 0];
  cl.pivot = [0, 0];
  cr.pivot = [W, 0];
  interface Tw { x: number; y: number; t: number; life: number; s: number }
  const twinkles: Tw[] = [];
  const motes = Array.from({ length: 22 }, () => ({ x: SPOT.x + (crand() - 0.5) * 160, y: crand() * 280, v: 4 + crand() * 8, ph: crand() * 6 }));
  let next = 0;
  return {
    update(dt, t) {
      hat.y = Math.sin(t * 1.6) * 4;
      hat.rotation = Math.sin(t * 1.1) * 0.04;
      beam.rotation = Math.sin(t * 0.5) * 0.025;
      beam.alpha = 0.92 + Math.sin(t * 2.7) * 0.05;
      cl.scaleX = 1 + Math.sin(t * 0.8) * 0.012;
      cr.scaleX = 1 + Math.sin(t * 0.8 + 1.3) * 0.012;
      next -= dt;
      if (next <= 0 && !k.calm) {
        next = 0.18 + crand() * 0.3;
        const a = crand() * Math.PI * 2;
        const d = 40 + crand() * 50;
        twinkles.push({ x: HAT.x + Math.cos(a) * d, y: HAT.y + 30 + Math.sin(a) * d * 0.9, t: 0, life: 0.9 + crand() * 0.6, s: 3 + crand() * 4 });
      }
      for (const w of twinkles) w.t += dt;
      for (let i = twinkles.length - 1; i >= 0; i--) if (twinkles[i].t > twinkles[i].life) twinkles.splice(i, 1);
      for (const m of motes) {
        m.y -= m.v * dt;
        if (m.y < 0) m.y = 280;
      }
    },
    draw(ctx, t) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // dust drifting up through the beam
      for (const m of motes) {
        const inBeam = 1 - Math.min(1, Math.abs(m.x - SPOT.x) / (22 + m.y * 0.42));
        if (inBeam <= 0) continue;
        ctx.fillStyle = rgba('#fff0c8', 0.55 * inBeam * (0.6 + Math.sin(t * 2 + m.ph) * 0.4));
        ctx.beginPath();
        ctx.arc(m.x + Math.sin(t * 0.7 + m.ph) * 4, m.y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // sparkles turning round the hat: four-point stars that swell and fade
      for (const w of twinkles) {
        const f = Math.sin((w.t / w.life) * Math.PI);
        const s = w.s * f;
        ctx.save();
        ctx.translate(w.x, w.y + hat.y);
        ctx.rotate(w.t * 1.5);
        ctx.fillStyle = rgba('#fff6d0', 0.9 * f);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rr = i % 2 ? s * 0.22 : s;
          const a = (i / 8) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        glowFast(ctx, 0, 0, s * 1.6, mix(GOLD, '#ffffff', 0.4), 0.35 * f);
        ctx.restore();
      }
      ctx.restore();
    },
  };
});
