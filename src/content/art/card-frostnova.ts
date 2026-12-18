// Frost Nova's card (Rare: a still and one idle beat; the Rare gate, FN2, the window). From inside a cottage at
// night, warm in the candlelight, looking out through its old four-paned window: the night beyond is a cold deep
// blue, a hard moon over a frozen garden and a bare apple tree, and right up against the glass stands Clumsy Clara,
// her toes pressed to the pane, her warm breath (the foot's own steam) misting it. Frost ferns already grip the panes'
// corners. Every few seconds the cold bites: a frost bloom bursts out across the glass from her toes, feathery ferns
// racing out in a ring, a glint at their tips, then they fade back to the rime they grew from.
//
// Far to near: the garden and the moon, Clara outside (painted once), the glass's frost and mist, the window's warm
// frame, the curtains and the small sill with its candle (painted once). Live: the beat (the ferns growing).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { frost } from '../../art/scene/fx';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { skyFill, stars } from '../../art/scene/sky';
import { pose } from '../../art/style/kit';
import { type Ctx, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The window's glass: its outer box, the mullion's centre lines, the bars' width. */
const GLASS = { x: 46, y: 0, w: 468, h: 262 };
const MX = 284;
const MY = 128;
const BAR = 14;
/** Clara's toes on the glass: where the bloom starts. */
const TOES = { x: 300, y: 214 };
const FOOT = { id: 'clara', x: 300, y: 248, w: 156 };

/** The moon from above right, the cottage's candlelight on her front through the glass. */
const MOON: FootLight = {
  key: { from: [0.1, -1], lit: '#ffe8c8', shade: '#7080b0' },
  wash: '#dce4ff',
  bounce: { col: '#ffb060', a: 0.35, h: 0.4 },
  rims: [{ from: [0.8, -0.6], col: '#c8dcff', a: 0.8, w: 2.4 }],
};

// ——— outside ———

function night(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: 190 }, [
    [0, '#081a3a'],
    [0.6, '#16305a'],
    [1, '#3a5480'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 150 }, 90, '#e8f2ff');
  // the moon, hard and white, a ring of ice haze round it
  glowFast(ctx, 438, 50, 90, '#a8c8ff', 0.3);
  ctx.strokeStyle = rgba('#c8dcff', 0.25);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(438, 50, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f4f8ff';
  ctx.beginPath();
  ctx.arc(438, 50, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#a8b8d8', 0.5);
  for (const [dx, dy, s] of [[-6, -4, 5], [5, 6, 4], [7, -7, 2.5]] as const) {
    ctx.beginPath();
    ctx.arc(438 + dx, 50 + dy, s, 0, Math.PI * 2);
    ctx.fill();
  }
  // a far hedge and a field, frosted silver
  ctx.fillStyle = '#1a2a48';
  ctx.beginPath();
  ctx.moveTo(0, 176);
  for (let x = 0; x <= W; x += 14) ctx.lineTo(x, 168 - Math.abs(Math.sin(x * 0.04)) * 10 - r() * 4);
  ctx.lineTo(W, 190);
  ctx.lineTo(0, 190);
  ctx.closePath();
  ctx.fill();
  const fg = ctx.createLinearGradient(0, 176, 0, H);
  fg.addColorStop(0, '#5a7098');
  fg.addColorStop(1, '#2a3a60');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 178, W, H - 178);
  // frost glittering on the grass
  for (let i = 0; i < 220; i++) {
    const y = 180 + r() * (H - 180);
    ctx.fillStyle = rgba('#e8f4ff', 0.3 + r() * 0.5);
    ctx.fillRect(r() * W, y, 1.2, 1.2);
  }
  // the bare apple tree on the left: a twisted trunk, branches reaching, rimed white on top
  ctx.strokeStyle = '#141e34';
  ctx.lineCap = 'round';
  const branch = (x: number, y: number, ang: number, len: number, w: number, d: number) => {
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    ctx.strokeStyle = '#141e34';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(ang + 0.3) * len * 0.5, y + Math.sin(ang + 0.3) * len * 0.5, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = rgba('#d8e8ff', 0.5);
    ctx.lineWidth = Math.max(0.6, w * 0.25);
    ctx.beginPath();
    ctx.moveTo(x, y - w * 0.3);
    ctx.quadraticCurveTo(x + Math.cos(ang + 0.3) * len * 0.5, y + Math.sin(ang + 0.3) * len * 0.5 - w * 0.3, ex, ey - w * 0.3);
    ctx.stroke();
    if (d > 0) {
      branch(ex, ey, ang - 0.5 - r() * 0.3, len * 0.7, w * 0.62, d - 1);
      branch(ex, ey, ang + 0.4 + r() * 0.3, len * 0.66, w * 0.6, d - 1);
    }
  };
  ctx.fillStyle = '#141e34';
  ctx.beginPath();
  ctx.moveTo(110, 206);
  ctx.quadraticCurveTo(118, 170, 114, 140);
  ctx.lineTo(124, 140);
  ctx.quadraticCurveTo(126, 172, 134, 206);
  ctx.closePath();
  ctx.fill();
  branch(119, 142, -1.9, 44, 8, 3);
  branch(120, 146, -1.0, 46, 8, 3);
  // her shadow on the frosted grass
  groundShadow(ctx, FOOT.x + 10, FOOT.y + 2, 90, 10, 0.45, '#0a1428');
}

/** Clara outside, close to the glass: the moon on her top, the candlelight through the glass on her toes. */
function clara(ctx: Ctx): void {
  const f = litFoot(FOOT.id, pose({ curl: -0.2, wiggle: [0.1, -0.1, 0.1, 0, 0.2] }), FOOT.w, { leg: 260, light: { ...MOON, shin: { col: '#3a4a80', a: 0.5, to: 520 } } });
  drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, FOOT.x, FOOT.y, FOOT.w);
}

// ——— the glass ———

/** The panes: their cold sheen, the frost already gripping their corners, her breath misting the glass round her toes,
 *  her toes' prints pressed on it. */
function glass(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(GLASS.x, GLASS.y, GLASS.w, GLASS.h);
  ctx.clip();
  // the glass's own cold sheen and a soft diagonal reflection of the candle
  const sg = ctx.createLinearGradient(GLASS.x, 0, GLASS.x + GLASS.w, GLASS.h);
  sg.addColorStop(0, rgba('#a8c8ff', 0.08));
  sg.addColorStop(0.5, rgba('#ffffff', 0));
  sg.addColorStop(1, rgba('#a8c8ff', 0.1));
  ctx.fillStyle = sg;
  ctx.fillRect(GLASS.x, GLASS.y, GLASS.w, GLASS.h);
  glowFast(ctx, 130, 220, 40, '#ffc070', 0.25);
  // her breath on the glass: a soft white mist round her toes
  const mg = ctx.createRadialGradient(TOES.x, TOES.y, 0, TOES.x, TOES.y, 110);
  mg.addColorStop(0, rgba('#e8f0ff', 0.38));
  mg.addColorStop(1, rgba('#e8f0ff', 0));
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.ellipse(TOES.x, TOES.y, 130, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  // the rime in each pane's corners: frost feathers reaching in
  const panes: [number, number, number, number][] = [
    [GLASS.x, GLASS.y, MX - BAR / 2, MY - BAR / 2],
    [MX + BAR / 2, GLASS.y, GLASS.x + GLASS.w, MY - BAR / 2],
    [GLASS.x, MY + BAR / 2, MX - BAR / 2, GLASS.y + GLASS.h],
    [MX + BAR / 2, MY + BAR / 2, GLASS.x + GLASS.w, GLASS.y + GLASS.h],
  ];
  for (const [x0, y0, x1, y1] of panes) {
    for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.clip();
      frost(ctx, r, cx, cy, 34 + r() * 26, 34 + r() * 26, 0.75);
      ctx.restore();
    }
  }
  ctx.restore();
}

// ——— the room ———

/** The window's frame and bars (warm painted wood in the candlelight), the curtains at the edges, the small sill and
 *  its candle. */
function room(ctx: Ctx): void {
  const wood = '#8a5a34';
  const frame = (p: Path2D | CanvasRenderingContext2D) => {
    p.rect(0, 0, W, H);
    p.rect(GLASS.x + GLASS.w, GLASS.y, -GLASS.w, GLASS.h);
  };
  // the wall round the window: warm plaster in the candlelight
  ctx.save();
  const fp = new Path2D();
  frame(fp);
  ctx.clip(fp, 'evenodd');
  const wg = ctx.createRadialGradient(110, 250, 0, 110, 250, 420);
  wg.addColorStop(0, '#c88a50');
  wg.addColorStop(1, '#4a2a1a');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // the window's casing: a broad moulded frame
  solid(ctx, (p) => {
    p.rect(GLASS.x - 16, -10, GLASS.w + 32, GLASS.h + 26);
    p.rect(GLASS.x + GLASS.w, GLASS.y, -GLASS.w, GLASS.h);
  }, { x: GLASS.x - 16, y: -10, w: GLASS.w + 32, h: GLASS.h + 26 }, 'wood', wood, { line: CARD_LINE });
  // the bars: a cross of glazing bars, lit warm on the side to the candle, a cold rim off the glass
  for (const bar of [
    { x: MX - BAR / 2, y: GLASS.y, w: BAR, h: GLASS.h },
    { x: GLASS.x, y: MY - BAR / 2, w: GLASS.w, h: BAR },
  ]) {
    solid(ctx, (p) => p.rect(bar.x, bar.y, bar.w, bar.h), bar, 'wood', wood, { line: CARD_LINE * 0.9 });
    ctx.fillStyle = rgba('#ffc890', 0.35);
    if (bar.w === BAR) ctx.fillRect(bar.x, bar.y, 3, bar.h);
    else ctx.fillRect(bar.x, bar.y + bar.h - 3, bar.w, 3);
  }
  // the casing's inner edge in shade against the glass, a cold glint along it
  ctx.strokeStyle = rgba('#1a0e08', 0.5);
  ctx.lineWidth = 3;
  ctx.strokeRect(GLASS.x + 1.5, GLASS.y - 2, GLASS.w - 3, GLASS.h + 0.5);
  // the curtains: heavy red wool drawn back to the edges, folds lit by the candle
  for (const [x0, x1, flip] of [[-6, 44, false], [516, 566, true]] as const) {
    solid(ctx, (p) => {
      p.moveTo(x0, -10);
      p.lineTo(x1, -10);
      p.quadraticCurveTo(flip ? x0 + 4 : x1 - 4, 160, x1 + (flip ? -2 : 2), H + 10);
      p.lineTo(x0, H + 10);
      p.closePath();
    }, { x: x0, y: -10, w: x1 - x0 + 4, h: H + 20 }, 'fur', '#9a2a26', { line: CARD_LINE });
    for (let k = 0; k < 4; k++) {
      const fx = x0 + 6 + k * ((x1 - x0) / 4);
      ctx.strokeStyle = rgba('#3a0a0a', 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, -10);
      ctx.quadraticCurveTo(fx + (flip ? -6 : 6), 150, fx + (flip ? -4 : 4), H + 10);
      ctx.stroke();
    }
  }
  // the small sill: a ledge along the bottom, the candle in its brass stick, a chipped mug
  solid(ctx, (p) => p.rect(GLASS.x - 22, 262, GLASS.w + 44, 14), { x: GLASS.x - 22, y: 262, w: GLASS.w + 44, h: 14 }, 'wood', '#a06a3a', { line: CARD_LINE });
  ctx.fillStyle = rgba('#ffd8a0', 0.5);
  ctx.fillRect(GLASS.x - 22, 262, GLASS.w + 44, 2);
  const cx = 110;
  groundShadow(ctx, cx + 4, 264, 18, 3, 0.5);
  solid(ctx, (p) => p.ellipse(cx, 262, 14, 4, 0, 0, Math.PI * 2), { x: cx - 14, y: 258, w: 28, h: 8 }, 'chrome', '#d8a040', { line: 1.4 });
  solid(ctx, (p) => p.rect(cx - 6, 222, 12, 40), { x: cx - 6, y: 222, w: 12, h: 40 }, 'enamel', '#f4ead8', { line: 1.4 });
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx, 222);
  ctx.lineTo(cx, 216);
  ctx.stroke();
  glowFast(ctx, cx, 206, 70, '#ffb050', 0.45);
  ctx.fillStyle = '#ffd070';
  ctx.beginPath();
  ctx.moveTo(cx, 194);
  ctx.quadraticCurveTo(cx + 6, 208, cx, 216);
  ctx.quadraticCurveTo(cx - 6, 208, cx, 194);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, 210, 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  solid(ctx, (p) => p.roundRect(452, 238, 22, 24, 3), { x: 452, y: 238, w: 22, h: 24 }, 'enamel', '#4a7a9a', { line: 1.4 });
  ctx.strokeStyle = '#2a4a6a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(476, 250, 6, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
}

// ——— the beat: the frost bloom ———

interface Fern {
  /** Segments: from, to, the growth (0…1) at which it starts and ends. */
  seg: Float32Array;
  n: number;
}

/** The bloom's ferns, grown once: arms out from the toes, each a stem with barbs branching off it, every segment
 *  timed by its distance from the toes. */
function ferns(): Fern {
  const r = rng(7);
  const out: number[] = [];
  const R = 190;
  const grow = (x: number, y: number, ang: number, len: number, d0: number, depth: number) => {
    const steps = depth === 2 ? 6 : depth === 1 ? 4 : 3;
    let px = x;
    let py = y;
    for (let i = 1; i <= steps; i++) {
      const a = ang + Math.sin(i * 1.3 + len) * 0.12;
      const nx = px + Math.cos(a) * (len / steps);
      const ny = py + Math.sin(a) * (len / steps);
      const t0 = (d0 + ((i - 1) / steps) * len) / R;
      const t1 = (d0 + (i / steps) * len) / R;
      out.push(px, py, nx, ny, t0, t1);
      if (depth > 0 && i > 1) {
        for (const s of [-1, 1]) grow(nx, ny, a + s * (0.75 + r() * 0.25), len * (0.34 - i * 0.03), d0 + (i / steps) * len, depth - 1);
      }
      px = nx;
      py = ny;
    }
  };
  for (let i = 0; i < 11; i++) {
    const ang = -Math.PI + (i / 10) * Math.PI + (r() - 0.5) * 0.2;
    grow(TOES.x + Math.cos(ang) * 22, TOES.y + Math.sin(ang) * 10, ang, 120 + r() * 60, 0, 2);
  }
  return { seg: new Float32Array(out), n: out.length / 6 };
}

/** The bloom's ferns, grown before the card first moves. */
const fernsC = cardCache('frostnova').slot<Fern>();

export const FROSTNOVA_CARD: CardSceneSpec = {
  id: 'frostnova',
  frame: 'window',
  motion: 'idle',
  focus: { x: 296, y: 170, r: 116 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'night', draw: (ctx, r) => night(ctx, r) },
    { id: 'clara', box: { x: 150, y: 0, w: 300, h: 262 }, draw: (ctx) => clara(ctx) },
    { id: 'glass', draw: (ctx, r) => glass(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
    { id: 'room', draw: (ctx) => room(ctx) },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f4f0ff', 0.03, { warm: '#ffb070', cool: '#6080c0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#0a0610', 0.55),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2.2;

registerCardScene(
  FROSTNOVA_CARD,
  rareLive({
    loop: 5.6,
    at: 2.6,
    dur: DUR,
    setup() {
      let u0 = -1;
      return {
        *prepare() {
          fernsC.v ??= ferns();
        },
        beat(u) {
          u0 = u;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          const f = fernsC.v;
          if (u < 0 || !f) return;
          // the ferns race out (fast, then slowing), hold a moment glittering, then melt back
          const g = Math.min(1, (u / 0.45) ** 0.6);
          // (and in over the beat's first 0.1 s: the glints at the toes don't pop on)
          const a = (u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.4)) * rise(u, 0.1 / DUR);
          ctx.save();
          // (on the panes, behind the bars)
          ctx.beginPath();
          ctx.rect(GLASS.x, GLASS.y, MX - BAR / 2 - GLASS.x, MY - BAR / 2);
          ctx.rect(MX + BAR / 2, GLASS.y, GLASS.x + GLASS.w - MX - BAR / 2, MY - BAR / 2);
          ctx.rect(GLASS.x, MY + BAR / 2, MX - BAR / 2 - GLASS.x, GLASS.h - MY - BAR / 2);
          ctx.rect(MX + BAR / 2, MY + BAR / 2, GLASS.x + GLASS.w - MX - BAR / 2, GLASS.h - MY - BAR / 2);
          ctx.clip();
          glowFast(ctx, TOES.x, TOES.y, 150 * g, '#c8e4ff', 0.3 * a * bump(u, 0.3));
          ctx.lineCap = 'round';
          ctx.strokeStyle = rgba('#f0f8ff', 0.9 * a);
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          const s = f.seg;
          for (let i = 0; i < f.n; i++) {
            const o = i * 6;
            const t0 = s[o + 4];
            const t1 = s[o + 5];
            if (t0 >= g) continue;
            const k = Math.min(1, (g - t0) / (t1 - t0));
            ctx.moveTo(s[o], s[o + 1]);
            ctx.lineTo(s[o] + (s[o + 2] - s[o]) * k, s[o + 1] + (s[o + 3] - s[o + 1]) * k);
          }
          ctx.stroke();
          // glints racing at the tips
          if (g < 1) {
            for (let i = 0; i < 11; i++) {
              const ang = -Math.PI + (i / 10) * Math.PI;
              const d = 22 + g * 150;
              glowFast(ctx, TOES.x + Math.cos(ang) * d, TOES.y + Math.sin(ang) * d * 0.9, 7, '#ffffff', 0.8 * a);
            }
          }
          ctx.restore();
        },
      };
    },
  }),
);
