// Pizza Angel's card (Legendary: full art, layered, tilting). The Trattoria's dining room after closing, seen low from
// its floor: a pizza lies stomped flat on the dark boards, sauce splashed out round it, and Baby Toes, who stomped it,
// stands beside it in awe, toes spread, leaning back from what's happening: down a shaft of light from above comes its
// angel, rising out of it, the same pizza whole again (a solid pie: its thick baked edge, its toppings standing up off
// it) and cut in four (the next pizza destroyed rises again with 4 slices), its slices just parted so the cut faces
// show, white wings spread and a halo over it, a ribbon of its light still trailing down to the flattened one. The room
// behind is cold and dark and out of focus; the shaft lights the dust, the floor's pool and Baby Toes' near side.
// Far to near: the room (depth 1), the floor, the shaft (light), the flattened pie and its pool, the trail (light),
// Baby Toes, the wings, the angel pie, its halo (depth 0.1).
//
// Motion: the angel floats up and settles on a slow eased bob, its wings beating (a stroke down, the tips lagging
// behind it and catching up: follow-through), its halo breathing and tipping with it; the trail ripples, the pool and
// the shaft breathe, the flattened pie glows as it gives its light up; feathers drift down turning, motes turn in the
// shaft; Baby Toes trembles and leans back as it rises highest. Reduced motion: the still.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll, motesLive, twinkles, loopRate } from '../../art/scene/cardLive';
import { feather, halo, wing, wingBox } from '../../art/scene/divine';
import { splat } from '../../art/scene/fx';
import { type R, SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { surface } from '../../art/scene/paint';
import { bump, texture as tex } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { apart, footIn, jolt, pizzaOnTable, pizzaSolid } from './cardBits';
import { H, W, room, warmSide } from './cardShop';

/** Where the floor meets the wall, and the eye's level (the boards run to a point on it). */
const FLOOR = 214;
const EYE: [number, number] = [262, 150];
const FLAT = { x: 204, y: 272, w: 196 };
const ANGEL = { x: 208, y: 148, w: 160 };
const BABY = { x: 414, y: 300, w: 146 };
/** The wings' shoulders (either side of the angel pie) and their span. */
const SHOULDER = 68;
const SPAN = 104;
/** How high the wings are raised (radians). */
const LIFT = 0.58;
const LIGHT = '#fff2c8';

/** The floor: dark oiled boards running away from us to the wall, their joints and grain, the light falling off into
 *  the dark at the back, the shaft's pool where the pie lies. */
function floor(ctx: Ctx, r: R): void {
  const box = { x: -24, y: FLOOR, w: W + 48, h: H - FLOOR + 24 };
  const clip = (c: Ctx) => c.fillRect(box.x, box.y, box.w, box.h);
  surface(ctx, r, box, '#3a2214', { vary: 0.35, cells: 5, mottle: 0.3, strokes: 0.2, strokeAng: Math.PI / 2, grain: 0.1 });
  tex(ctx, 'wood', clip, box, { map: 'c', alpha: 0.8, scale: 300, rot: Math.PI / 2, offset: [r() * 300, r() * 300] });
  tex(ctx, 'wood', clip, box, { alpha: 0.5, scale: 300, rot: Math.PI / 2 });
  bump(ctx, 'wood', clip, box, { alpha: 0.25, scale: 300, rot: Math.PI / 2, light: [0, -1] });
  // the boards: joints running to the eye's point, butt joints across them here and there
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  const xs: number[] = [];
  for (let x = -900; x <= W + 900; x += 74) xs.push(x);
  for (const x of xs) {
    ctx.strokeStyle = rgba('#080302', 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...EYE);
    ctx.lineTo(EYE[0] + (x - EYE[0]) * 1.0, H + 24);
    ctx.stroke();
    ctx.strokeStyle = rgba('#d8a070', 0.12);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(EYE[0] + 1, EYE[1]);
    ctx.lineTo(EYE[0] + (x - EYE[0]) + 2, H + 24);
    ctx.stroke();
  }
  for (let i = 0; i < xs.length - 1; i++) {
    // (a butt joint at a depth of its own on each board)
    const f = 0.15 + r() * 0.8;
    const y = FLOOR + (H + 24 - FLOOR) * f * f;
    const k = (y - EYE[1]) / (H + 24 - EYE[1]);
    const xa = EYE[0] + (xs[i] - EYE[0]) * k;
    const xb = EYE[0] + (xs[i + 1] - EYE[0]) * k;
    ctx.strokeStyle = rgba('#080302', 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xa, y);
    ctx.lineTo(xb, y);
    ctx.stroke();
  }
  ctx.restore();
  // the far floor in the room's dark, the near floor out of the light too
  const g = ctx.createLinearGradient(0, FLOOR, 0, H);
  g.addColorStop(0, rgba('#06060e', 0.7));
  g.addColorStop(0.3, rgba('#06060e', 0.2));
  g.addColorStop(0.7, rgba('#06060e', 0.35));
  g.addColorStop(1, rgba('#06060e', 0.7));
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // where it meets the wall: a skirting board and its shadow
  ctx.fillStyle = '#1a1018';
  ctx.fillRect(-24, FLOOR - 14, W + 48, 14);
  ctx.fillStyle = rgba('#8a7aa0', 0.25);
  ctx.fillRect(-24, FLOOR - 14, W + 48, 1.5);
  ctx.fillStyle = rgba('#000000', 0.5);
  ctx.fillRect(-24, FLOOR, W + 48, 4);
  // the shaft's pool on the boards, and its sheen along the grain towards us
  glowAt(ctx, FLAT.x, FLAT.y, 190, LIGHT, 0.45, 0.28);
  glowAt(ctx, FLAT.x, FLAT.y + 30, 120, LIGHT, 0.2, 1.4);
}

/** The angel pie: the pizza whole again seen a little from below its edge, cut in four, the slices just parted; its
 *  crust's edge under it, made of light at its rim, a white-gold wash over it. */
function angelPie(ctx: Ctx): void {
  const { x, y, w } = ANGEL;
  const sq = 0.42;
  const t = w * 0.1;
  glowAt(ctx, x, y, w * 1.2, '#fff0b0', 0.5, 0.7);
  // (painted whole on a canvas of its own, a solid pizza with its thick baked edge, then laid down in four quarters
  // each pushed out from the middle)
  const k = ctx.getTransform().a || 1;
  const s = Math.ceil(w * 1.3 * k);
  const c0 = (w * 1.3) / 2;
  const [pc, px] = makeCanvas(s, s);
  px.scale(k, k);
  pizzaSolid(px, 'margherita', c0, c0 - t * 0.4, w, sq, { thick: 0.1, under: '#ffe7a0', underA: 0.35 });
  // the light from above on its top, brightest on the crust's crown
  px.globalCompositeOperation = 'source-atop';
  const rg = px.createRadialGradient(c0, c0 - w * 0.12, w * 0.3, c0, c0, w * 0.55);
  rg.addColorStop(0, rgba('#fff8d8', 0.14));
  rg.addColorStop(1, rgba('#ffe7a0', 0.25));
  px.fillStyle = rg;
  px.fillRect(0, 0, w * 1.3, w * 1.3);
  const gx = 5;
  const gy = 4.5;
  const top = y - t * 0.4;
  const rx = w * 0.47;
  // the cut face of a back quarter, seen through the gap in front of it: the bread under a line of sauce and the
  // melted cheese over it
  const face = (x0: number, x1: number) => {
    const fg = ctx.createLinearGradient(0, top, 0, top + t);
    fg.addColorStop(0, '#ffe8a0');
    fg.addColorStop(0.18, '#f4d070');
    fg.addColorStop(0.26, '#c83a1a');
    fg.addColorStop(0.36, '#e8b878');
    fg.addColorStop(1, '#a86a30');
    ctx.fillStyle = fg;
    ctx.fillRect(x0, top, x1 - x0, t);
    ctx.fillStyle = rgba('#5a2a0a', 0.35);
    for (let i = 0; i < 7; i++) {
      const fx = x0 + ((i + 0.5) / 7) * (x1 - x0);
      ctx.beginPath();
      ctx.ellipse(fx, top + t * 0.65, 1.6, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  for (const [qx, qy, a0] of [
    [-1, -1, Math.PI],
    [1, -1, (3 * Math.PI) / 2],
    [1, 1, 0],
    [-1, 1, Math.PI / 2],
  ] as const) {
    ctx.save();
    ctx.translate(qx * gx, qy * gy);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.ellipse(x, top, w * 0.6, w * 0.6 * sq + t + 4, 0, a0, a0 + Math.PI / 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(pc, x - c0, y - c0, w * 1.3, w * 1.3);
    ctx.restore();
    if (qy < 0) {
      // (under the quarter, past its clip: the face hangs below its cut edge)
      ctx.save();
      ctx.translate(qx * gx, qy * gy);
      ctx.beginPath();
      ctx.ellipse(x, top, rx, w * 0.47 * sq + t, 0, 0, Math.PI * 2);
      ctx.clip();
      face(qx < 0 ? x - rx : x + 0.5, qx < 0 ? x - 0.5 : x + rx);
      ctx.restore();
    }
  }
  // made of light: the cuts glowing, a bright rim round it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#fff2c0', 0.45);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, top - w * 0.47 * sq - gy);
  ctx.lineTo(x, top + w * 0.47 * sq + t + gy);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff6d0', 0.4);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, top + t * 0.5, rx + gx + 2, w * 0.47 * sq + t * 0.5 + gy + 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The pizza stomped flat where it lay: squashed wide and thin, its toppings smeared, a footprint pressed in it, sauce
 *  splashed out round it on the boards. */
function flatPie(ctx: Ctx, r: R): void {
  const { x, y, w } = FLAT;
  splat(ctx, r, x + 76, y + 6, 18, '#a8241a', 0.15);
  splat(ctx, r, x - 92, y + 8, 14, '#a8241a', Math.PI - 0.1);
  splat(ctx, r, x + 20, y + 22, 10, '#a8241a', Math.PI / 2);
  apart(ctx, (g) => {
    pizzaOnTable(g, 'margherita', x, y, w, 0.2);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = rgba('#3a1008', 0.4);
    g.beginPath();
    g.ellipse(x + 4, y - 1, w * 0.2, w * 0.05, 0.05, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(x - w * 0.14 + i * w * 0.07, y - w * 0.06, w * 0.022, w * 0.012, 0, 0, Math.PI * 2);
      g.fill();
    }
    // the light it's giving up: a glow lying on it
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = rgba('#fff0c0', 0.25);
    g.beginPath();
    g.ellipse(x, y, w * 0.5, w * 0.1, 0, 0, Math.PI * 2);
    g.fill();
  });
}

/** Its light rising from the flattened pie to the angel: a ribbon of light, brighter at its middle, wisps along it. */
function trail(ctx: Ctx, r: R): void {
  const y0 = FLAT.y - 4;
  const y1 = ANGEL.y + 26;
  for (let i = 0; i < 4; i++) {
    const sway = (r() - 0.5) * 22;
    const w = 10 + r() * 16;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgba(LIGHT, 0.05));
    g.addColorStop(0.4, rgba(LIGHT, 0.22));
    g.addColorStop(1, rgba('#ffffff', 0.32));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(FLAT.x - w, y0);
    ctx.bezierCurveTo(FLAT.x - w + sway, (y0 * 2 + y1) / 3, ANGEL.x - w * 0.4 - sway, (y0 + y1 * 2) / 3, ANGEL.x - w * 0.3, y1);
    ctx.lineTo(ANGEL.x + w * 0.3, y1);
    ctx.bezierCurveTo(ANGEL.x + w * 0.4 - sway, (y0 + y1 * 2) / 3, FLAT.x + w + sway, (y0 * 2 + y1) / 3, FLAT.x + w, y0);
    ctx.closePath();
    ctx.filter = 'blur(4px)';
    ctx.fill();
    ctx.filter = 'none';
  }
}

/** A wing in the shaft's light: its feathers lit warm along the top where the light falls on them, falling into the
 *  room's cold violet underneath, a glow of its own round the edge. */
function litWing(ctx: Ctx, r: R, side: 1 | -1): void {
  const x = ANGEL.x + side * SHOULDER;
  const y = ANGEL.y - 2;
  const b = wingBox(x, y, SPAN, side, LIFT);
  glowAt(ctx, b.x + b.w / 2, b.y + b.h * 0.45, b.w * 0.55, LIGHT, 0.18, 0.7);
  apart(ctx, (g) => {
    wing(g, r, x, y, SPAN, side, LIFT);
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    sh.addColorStop(0, rgba('#fff4d8', 0.15));
    sh.addColorStop(0.45, rgba('#c8bce0', 0.1));
    sh.addColorStop(1, rgba('#3a3060', 0.55));
    g.fillStyle = sh;
    g.fillRect(b.x, b.y, b.w, b.h);
    // (the light from the shaft is brightest on the feathers nearest it)
    const near = g.createRadialGradient(x, y, 0, x, y, SPAN * 1.2);
    near.addColorStop(0, rgba('#fffaf0', 0.35));
    near.addColorStop(1, rgba('#fffaf0', 0));
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = near;
    g.fillRect(b.x, b.y, b.w, b.h);
  });
}

export const ANGEL_CARD: CardSceneSpec = {
  id: 'angel',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 318, y: 200, r: 104 },
  // (the list row: the winged pizza and the foot beside it)
  row: { x: 20, y: 60, w: 470, h: 260 },
  textures: ['wood'],
  budget: 4.5 * 1048576,
  layers: [
    {
      // the dining room after closing: dark, cold, out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 380, y: 60, w: 760, h: 820 }, '#2a2c4c', 3.2);
        ctx.fillStyle = rgba('#05050c', 0.35);
        ctx.fillRect(-24, -24, W + 48, FLOOR + 24);
      },
    },
    {
      id: 'floor',
      depth: 1,
      box: { x: -24, y: FLOOR - 16, w: W + 48, h: H - FLOOR + 40 },
      draw(ctx, r) {
        floor(ctx, r);
      },
    },
    {
      // the shaft of light from above onto the floor (light: it adds)
      id: 'shaft',
      depth: 0.7,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: FLAT.x - 200, y: -24, w: 400, h: FLAT.y + 40 },
      draw(ctx, r) {
        shaft(ctx, r, [ANGEL.x - 34, -24, ANGEL.x + 34, -24], [FLAT.x - 150, FLAT.y + 8, FLAT.x + 150, FLAT.y + 8], LIGHT, 0.34, { streaks: 8, motes: 0 });
      },
    },
    {
      // the pizza stomped flat where it lay
      id: 'flat',
      depth: 0.4,
      box: { x: FLAT.x - FLAT.w * 0.62 - 70, y: FLAT.y - 40, w: FLAT.w * 1.24 + 150, h: 80 },
      draw(ctx, r) {
        flatPie(ctx, r);
      },
    },
    {
      // its light rising to the angel (a sprite of light: it ripples)
      id: 'trail',
      depth: 0.3,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: ANGEL.x - 70, y: ANGEL.y, w: 140, h: FLAT.y - ANGEL.y + 20 },
      draw(ctx, r) {
        trail(ctx, r);
      },
    },
    {
      // Baby Toes, standing on the boards in awe of it, toes spread, leaning back from the light: the shaft's light on
      // their near side, the room's cold dark on the far side and up the leg, a contact shadow on the boards
      id: 'baby',
      depth: 0.32,
      motion: 'sprite',
      box: { x: BABY.x - 120, y: -24, w: 240, h: BABY.y + 40 },
      draw(ctx) {
        groundShadow(ctx, BABY.x + 8, BABY.y + 2, BABY.w * 0.5, 9, 0.75, '#050208');
        footIn(ctx, 'baby', { ...STANCES.awe, tilt: 0.06, lift: 4 }, BABY.x, BABY.y, BABY.w, (c) => {
          // the shaft's warm light on the near side of the foot and on the toes' tips
          warmSide(c, BABY.x - 76, BABY.y - 36, 96, 100, '#fff0c8', 0.6);
          warmSide(c, BABY.x - 20, BABY.y - 4, 90, 26, '#fff4d8', 0.35);
          // (the far side in the room's cool dark, so the pale foot holds its shape; the leg falling into the room's
          // dark above the ankle, so the foot, not the leg, is what's lit)
          warmSide(c, BABY.x + 74, BABY.y - 50, 86, 140, '#1a1634', 0.78);
          warmSide(c, BABY.x + 6, BABY.y - 150, 150, 70, '#0a0814', 0.72);
          warmSide(c, BABY.x + 6, BABY.y - 250, 160, 110, '#05040a', 0.85);
          // (the gaps between the toes and the sole's edge in shadow)
          warmSide(c, BABY.x + 12, BABY.y + 8, 90, 14, '#2a1a2a', 0.55);
        }, { leg: 240, rim: { from: [-1, -0.2], col: '#fff4d0', a: 0.9, w: 6 } });
        jolt(ctx, BABY.x - 84, BABY.y - 34, 16, Math.PI + 0.2, 3, '#f4ecd8');
      },
    },
    {
      // the left wing (a sprite: it beats)
      id: 'wingL',
      depth: 0.16,
      motion: 'sprite',
      box: wingBox(ANGEL.x - SHOULDER, ANGEL.y - 2, SPAN, -1, LIFT),
      draw(ctx, r) {
        litWing(ctx, r, -1);
      },
    },
    {
      id: 'wingR',
      depth: 0.16,
      motion: 'sprite',
      box: wingBox(ANGEL.x + SHOULDER, ANGEL.y - 2, SPAN, 1, LIFT),
      draw(ctx, r) {
        litWing(ctx, r, 1);
      },
    },
    {
      // the angel pie (a sprite: it rises and settles)
      id: 'angel',
      depth: 0.12,
      motion: 'sprite',
      box: { x: ANGEL.x - 200, y: ANGEL.y - 140, w: 400, h: 280 },
      draw(ctx) {
        angelPie(ctx);
      },
    },
    {
      // its halo (a sprite of light: it rises with it and breathes)
      id: 'halo',
      depth: 0.1,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: ANGEL.x - 80, y: ANGEL.y - 110, w: 160, h: 80 },
      draw(ctx) {
        halo(ctx, ANGEL.x, ANGEL.y - 70, 96, 0.3);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#e8d8ff', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#08060e', 0.42),
};

/** Seconds a wingbeat takes, and a float up and down. */
const BEAT = 1.4;
const FLOAT = 4.2;

/** The card's loop (s): two floats, six wingbeats; every motion in it comes round exactly (seamless). */
const LOOP = 8.4;
const w = (rate: number) => loopRate(LOOP, rate);

registerCardScene(ANGEL_CARD, (k) => {
  const pie = k.sprite('angel');
  const wl = k.sprite('wingL');
  const wr = k.sprite('wingR');
  const shaftS = k.sprite('shaft');
  const hal = k.sprite('halo');
  const tr = k.sprite('trail');
  const baby = k.sprite('baby');
  wl.pivot = [ANGEL.x - SHOULDER, ANGEL.y - 2];
  wr.pivot = [ANGEL.x + SHOULDER, ANGEL.y - 2];
  hal.pivot = [ANGEL.x, ANGEL.y - 70];
  tr.pivot = [FLAT.x, FLAT.y];
  baby.pivot = [BABY.x, -24];
  const fx = liveAll(
    twinkles({ x: ANGEL.x, y: ANGEL.y - 20, rx: 130, ry: 70, every: [0.15, 0.4], size: [2.5, 6], follow: () => [pie.x, pie.y] }),
    motesLive({ box: { x: ANGEL.x - 140, y: 0, w: 280, h: FLAT.y }, n: 22, lit: (x, y) => 1 - Math.min(1, Math.abs(x - ANGEL.x) / (40 + y * 0.45)) }),
    fallingLive({ box: { x: ANGEL.x - 160, y: 40, w: 320, h: FLAT.y - 40 }, n: 6, v: [14, 26], size: [9, 14], fade: 0.25, draw: (c, s, spin) => feather(c, 0, 0, s, spin * 0.4 + 0.8) }),
  );
  // the wing tips: a spring that lags the stroke and catches up (follow-through)
  let tip = 0;
  let tipV = 0;
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      if (k.calm) return;
      const st = Math.min(dt, 0.05);
      // the float: up and a slower settle (eased), a little bounce on each wingbeat
      const fp = ((t % FLOAT) / FLOAT) * Math.PI * 2;
      const bp = ((t % BEAT) / BEAT) * Math.PI * 2;
      // the stroke: down fast, up slow (a power stroke)
      const stroke = Math.sin(bp) * 0.7 + Math.sin(bp * 2 + 0.6) * 0.2;
      const y = -Math.sin(fp) * 14 - Math.max(0, -Math.cos(bp)) * 5;
      tipV += ((stroke - tip) * 60 - tipV * 9) * st;
      tip += tipV * st;
      pie.y = y;
      pie.rotation = Math.sin(fp + 0.8) * 0.035;
      hal.y = y - Math.sin(fp - 0.4) * 4;
      hal.rotation = Math.sin(fp + 0.2) * 0.08;
      hal.alpha = 0.82 + Math.sin(t * w(2.4)) * 0.18;
      hal.scaleX = 1 + Math.sin(t * w(2.4)) * 0.03;
      wl.y = y;
      wr.y = y;
      // (the wing's turn is the stroke, its tips' lag on top of it)
      wl.rotation = stroke * 0.32 + (tip - stroke) * 0.18;
      wr.rotation = -wl.rotation;
      wl.scaleY = 1 - stroke * 0.08;
      wr.scaleY = wl.scaleY;
      tr.alpha = 0.75 + Math.sin(t * w(1.9)) * 0.15 + Math.sin(t * w(4.3)) * 0.08;
      tr.scaleX = 1 + Math.sin(t * w(1.3)) * 0.12;
      shaftS.alpha = 0.9 + Math.sin(t * w(1.7)) * 0.08;
      // Baby Toes trembling, and leaning back as the angel rises highest (eased, a beat behind it)
      const lean = Math.max(0, Math.sin(fp - 0.6));
      baby.x = Math.sin(t * w(31)) * 1.2 + lean * 4;
      // (turned on the top of its leg: a negative turn swings the foot away from the angel)
      baby.rotation = Math.sin(t * w(23)) * 0.006 - lean * lean * 0.03;
    },
    draw(ctx, t) {
      // the flattened pie's glow, pulsing as it gives its light up
      glowAt(ctx, FLAT.x, FLAT.y, 110, LIGHT, 0.08 + Math.sin(t * w(1.9)) * 0.04, 0.3);
      fx.draw(ctx, t);
    },
  };
});
