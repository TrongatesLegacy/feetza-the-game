// Mozzarella Shield's card (Rare: a still and one idle beat; the Rare gate, SH1, the shadow). A daisy lawn at
// high noon: on it sits a great glossy dome of stretched mozzarella, warm cream and shining with the sky, a slice of
// pizza sheltering safe under it, its strands anchoring it in the grass. The foot is never seen: only its shadow,
// a bold, clean sole with five toes, hanging over the dome and the lawn. Every few seconds it comes down: the shadow
// shrinks and darkens as the foot drops, the dome squashes flat under it and springs back with a gleam running over
// it, and the shadow lifts away again.
//
// Far to near: the garden's blurred edge, the lawn and its daisies, the slice (painted once); the dome (a sprite that
// squashes) and the shadow (a sprite that shrinks). Live: the beat (the gleam).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { slice } from './cardKitchen';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { skyEnv, vinyl } from '../../art/scene/vinyl';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The dome: its base ellipse on the lawn (centre, radii) and its height. */
const DOME = { x: 270, y: 226, rx: 136, ry: 34, h: 128 };
/** The shadow's middle and its length (heel to toes). */
const SHADOW = { x: 312, y: 150, len: 190, ang: 0.12 };

// ——— the lawn ———

function lawn(ctx: Ctx, r: R): void {
  // the lawn running away to a blurred garden edge: a hedge, flowers, a sunlit haze
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#8ac860');
  g.addColorStop(0.3, '#5aa83e');
  g.addColorStop(1, '#3e8a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  softly(ctx, { x: 0, y: 0, w: W, h: 70 }, (s) => {
    s.fillStyle = '#e8f4d0';
    s.fillRect(0, 0, W, 16);
    s.fillStyle = '#3a6a2a';
    for (let i = 0; i < 20; i++) {
      s.beginPath();
      s.arc(r() * W, 26 + r() * 12, 20 + r() * 16, 0, Math.PI * 2);
      s.fill();
    }
    for (let i = 0; i < 40; i++) {
      s.fillStyle = ['#f0a0c0', '#ffe070', '#ffffff', '#c8a0f0'][i % 4];
      s.beginPath();
      s.arc(r() * W, 30 + r() * 26, 3 + r() * 4, 0, Math.PI * 2);
      s.fill();
    }
  }, 0.25);
  // mown stripes
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = rgba(i % 2 ? '#a8e070' : '#2a6a20', 0.1);
    ctx.beginPath();
    ctx.moveTo(W / 2 + (i - 4.5) * 50, 50);
    ctx.lineTo(W / 2 + (i - 3.5) * 50, 50);
    ctx.lineTo(W / 2 + (i - 3.5) * 200, H);
    ctx.lineTo(W / 2 + (i - 4.5) * 200, H);
    ctx.closePath();
    ctx.fill();
  }
  // grass: short blades, nearer ones longer, a light top
  for (let i = 0; i < 900; i++) {
    const y = 50 + r() ** 0.8 * (H - 50);
    const k = (y - 50) / (H - 50);
    const x = r() * W;
    const l = 2 + k * 7;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#9ad868' : '#2a6a22', 0.4 + k * 0.3);
    ctx.lineWidth = 0.7 + k * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * l * 0.5, y - l);
    ctx.stroke();
  }
  // daisies: white petals, a gold eye, each its own little noon shadow right under it
  for (let i = 0; i < 70; i++) {
    const y = 56 + r() ** 0.7 * (H - 56);
    const k = (y - 50) / (H - 50);
    const x = r() * W;
    const dx = (x - DOME.x) / (DOME.rx + 14);
    const dy = (y - DOME.y + 50) / 90;
    if (dx * dx + dy * dy < 1) continue;
    daisy(ctx, x, y, 2.5 + k * 7, r);
  }
}

function daisy(ctx: Ctx, x: number, y: number, s: number, r: R): void {
  groundShadow(ctx, x + 1, y + s * 0.3, s * 1.1, s * 0.35, 0.3, '#1a4a10');
  const rot = r() * Math.PI;
  for (let k = 0; k < 10; k++) {
    const a = rot + (k / 10) * Math.PI * 2;
    ctx.fillStyle = k % 2 ? '#ffffff' : '#f4f0f4';
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.36, s * 0.5, s * 0.17, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f8c020';
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.32, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.beginPath();
  ctx.arc(x - s * 0.1, y - s * 0.08, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function world(ctx: Ctx, r: R): void {
  lawn(ctx, r);
  // the dome's shade on the grass round its foot, and the slice it shelters
  groundShadow(ctx, DOME.x, DOME.y + 4, DOME.rx * 1.06, DOME.ry * 1.1, 0.4, '#1a3a10');
  slice(ctx, DOME.x - 8, DOME.y - 6, 120);
}

// ——— the dome ———

/** The mozzarella dome: a cap of stretched cheese, glossy, a little translucent, the sky and the lawn in its shine,
 *  its strands pulled down into the grass round its foot. */
function dome(ctx: Ctx, r: R): void {
  const { x: cx, y: by, rx, ry, h } = DOME;
  // the dome is a cap: its outline the base's back half lifted by h, the front its base ellipse
  vinyl(
    ctx,
    { x: cx - rx - 4, y: by - h - 4, w: rx * 2 + 8, h: h + ry + 8 },
    (x, y) => {
      const u = (x - cx) / rx;
      if (Math.abs(u) >= 1) return null;
      const s = Math.sqrt(1 - u * u);
      const top = by - h * s - ry * s * 0.15;
      const bottom = by + ry * s;
      if (y < top - 1 || y > bottom + 1) return null;
      // how far up the dome this pixel is (1 the crown … 0 the foot)
      const v = Math.max(0, Math.min(1, (bottom - y) / (bottom - top)));
      const hh = Math.sqrt(Math.max(0, v * (2 - v))) * s * 60;
      const edge = Math.min(1, (y - top + 1) * 0.8, (bottom - y + 1) * 0.8, (1 - Math.abs(u)) * rx * 0.6);
      const ripple = Math.sin(u * 9 + v * 4) * 0.04;
      const c = 236 - (1 - v) * 18 + ripple * 120;
      return { a: Math.max(0, edge) * 0.92, col: [c + 12, c, c - 40], h: hh + Math.sin(u * 14 + v * 9) * 1.4, ao: 0.75 + v * 0.25 };
    },
    {
      light: [-0.25, -0.6, 0.75],
      lightCol: '#fffbea',
      lightA: 0.95,
      ambient: '#c8d0a8',
      ambientA: 0.55,
      env: skyEnv('#5a9ae8', '#e8f4ff', '#5aa83e', '#ffffff', -0.3),
      gloss: 0.5,
      shine: 50,
      specA: 0.9,
      rim: [0.6, -0.2, -0.6],
      rimCol: '#ffffff',
      rimA: 0.4,
    },
  );
  // the strands: cheese pulled down from its foot into the grass, a lit top on each
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.04 + (i / 8) * 0.92);
    const x = cx + Math.cos(a) * rx * 0.98;
    const y = by + Math.sin(a) * ry;
    const len = 8 + r() * 10;
    const ox = (Math.cos(a) * len) / 2;
    ctx.strokeStyle = '#d8c8a0';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 4, y - 3);
    ctx.quadraticCurveTo(x + ox, y + 2, x + ox * 1.6, y + len * 0.3 + 4);
    ctx.stroke();
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // baked blisters: golden-brown freckles over its crown, soft-edged, thinning down its sides
  for (let i = 0; i < 26; i++) {
    const u = (r() - 0.5) * 1.5;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const x = cx + u * rx;
    const y = by - h * s * (0.45 + r() * 0.5);
    const bs = 2 + r() * 6 * s;
    const bg = ctx.createRadialGradient(x, y, 0, x, y, bs);
    bg.addColorStop(0, rgba('#b87a30', 0.55));
    bg.addColorStop(1, rgba('#d8a050', 0));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(x, y, bs, bs * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the outline: a fine warm line round it, as the game's things have
  ctx.strokeStyle = rgba('#8a6a30', 0.55);
  ctx.lineWidth = CARD_LINE * 0.6;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const u = -1 + (i / 60) * 2;
    const s = Math.sqrt(1 - u * u);
    const yy = by - h * s - ry * s * 0.15;
    if (i) ctx.lineTo(cx + u * rx, yy);
    else ctx.moveTo(cx + u * rx, yy);
  }
  ctx.stroke();
}

// ——— the shadow ———

/** The foot's shadow: its sole from above, heel nearest us, toes away, one clean dark shape laid over the dome and the
 *  lawn at noon. Drawn at (0, 0) along +y (the heel down), scaled to `len`. */
function sole(len: number): Path2D {
  const s = len;
  const p = new Path2D();
  // the sole: heel, the outer edge sweeping up to the ball, the arch's curve back in
  p.moveTo(0, s * 0.48);
  p.bezierCurveTo(s * 0.2, s * 0.48, s * 0.22, s * 0.2, s * 0.2, s * 0.02);
  p.bezierCurveTo(s * 0.2, -s * 0.16, s * 0.18, -s * 0.26, s * 0.02, -s * 0.28);
  p.bezierCurveTo(-s * 0.16, -s * 0.3, -s * 0.24, -s * 0.2, -s * 0.22, -s * 0.06);
  p.bezierCurveTo(-s * 0.2, s * 0.08, -s * 0.08, s * 0.14, -s * 0.12, s * 0.3);
  p.bezierCurveTo(-s * 0.14, s * 0.44, -s * 0.08, s * 0.48, 0, s * 0.48);
  p.closePath();
  // five toes, big toe on the left
  const toes: [number, number, number, number][] = [
    [-s * 0.15, -s * 0.4, s * 0.075, s * 0.09],
    [-s * 0.03, -s * 0.44, s * 0.055, s * 0.065],
    [s * 0.065, -s * 0.42, s * 0.05, s * 0.058],
    [s * 0.14, -s * 0.37, s * 0.045, s * 0.052],
    [s * 0.2, -s * 0.3, s * 0.04, s * 0.046],
  ];
  for (const [tx, ty, rx, ry] of toes) {
    p.moveTo(tx + rx, ty);
    p.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2);
  }
  return p;
}

function shadow(ctx: Ctx): void {
  ctx.save();
  ctx.translate(SHADOW.x, SHADOW.y);
  ctx.rotate(SHADOW.ang);
  // a slightly soft edge round a solid core: a shadow, not a smudge
  ctx.scale(1, 0.62);
  const p = sole(SHADOW.len);
  ctx.fillStyle = rgba('#14301c', 0.3);
  ctx.save();
  ctx.scale(1.05, 1.04);
  ctx.fill(p);
  ctx.restore();
  ctx.fillStyle = rgba('#14301c', 0.7);
  ctx.fill(p);
  ctx.restore();
}

export const SHIELD_CARD: CardSceneSpec = {
  id: 'shield',
  frame: 'window',
  motion: 'idle',
  focus: { x: 286, y: 170, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'dome', motion: 'sprite', box: { x: DOME.x - DOME.rx - 10, y: DOME.y - DOME.h - 12, w: DOME.rx * 2 + 20, h: DOME.h + DOME.ry + 30 }, draw: (ctx, r) => dome(ctx, r) },
    { id: 'shadow', motion: 'sprite', box: { x: SHADOW.x - 110, y: SHADOW.y - 90, w: 220, h: 170 }, draw: (ctx) => shadow(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fffff0', 0.03, { warm: '#fff0b0', cool: '#80b8a0', a: 0.08 }),
  shade: cardVignette({ frame: 'window' }, 0.22, '#0a1a08', 0.55),
};

registerCardScene(
  SHIELD_CARD,
  rareLive({
    loop: 5.4,
    at: 2.6,
    dur: 1.9,
    sprites: { dome: 1, shadow: 0.62 },
    setup(k) {
      const d = k.sprite('dome');
      const sh = k.sprite('shadow');
      d.pivot = [DOME.x, DOME.y + DOME.ry];
      sh.pivot = [SHADOW.x, SHADOW.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the foot drops (its shadow shrinking and darkening), lands, the dome squashes and springs, it lifts away
          const drop = u < 0.3 ? (u / 0.3) ** 2 : u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45;
          sh.scaleX = sh.scaleY = 1 - 0.22 * drop;
          sh.alpha = 0.62 + 0.38 * drop;
          const v = Math.max(0, (u - 0.3) / 0.7);
          squash(d, u < 0.3 ? 0 : spring(v, 3, 0.04) * (1 - v * 0.2), 0.22);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0.3) return;
          // the gleam: a bright band sweeping over the dome as it springs back
          const v = (u - 0.3) / 0.7;
          const gx = DOME.x - DOME.rx + v * DOME.rx * 2.2;
          const f = bump(v, 0.4);
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(DOME.x, DOME.y - DOME.h * 0.45, DOME.rx * 0.95, DOME.h * 0.6, 0, 0, Math.PI * 2);
          ctx.clip();
          ctx.translate(gx, DOME.y - DOME.h * 0.5);
          ctx.rotate(0.4);
          const g = ctx.createLinearGradient(-20, 0, 20, 0);
          g.addColorStop(0, rgba('#ffffff', 0));
          g.addColorStop(0.5, rgba('#ffffff', 0.7 * f));
          g.addColorStop(1, rgba('#ffffff', 0));
          ctx.fillStyle = g;
          ctx.fillRect(-20, -120, 40, 240);
          ctx.restore();
          glowFast(ctx, DOME.x - 40, DOME.y - DOME.h * 0.75, 18 * f, '#ffffff', 0.9 * f);
        },
      };
    },
  }),
);
