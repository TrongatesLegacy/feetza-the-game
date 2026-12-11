// Supernova's card (Legendary: full art, layered, tilting). No table, no tablecloth, no feet: a star has blown itself
// apart over the Rooftop's city. Its white-hot heart and long spikes blaze in the card's middle, inside the ragged
// shell of what it threw off (filaments of gold, rose and violet gas, the smoke's texture through them); its blast
// waves roll out from it across the whole card, one after another, and where each reaches the city below it lights
// the roofs gold, the towers standing black against the glare with their tops caught; light pours out of it in rays.
// (A foot dying can burst like a star, knocking the feet round it far back: the blast is the topping.)
// Far to near: the night and its stars (1), the remnant's shell and the rays (0.9), the star (0.8), the city (0.6),
// the near roofs (0.4).
//
// Motion (a 6 s loop): the heart throbs and its spikes turn and breathe; a blast wave every 2 s rolls out from it,
// fast then slowing (eased), its edge bright and torn, fading as it goes, and as it passes over the city the roofs
// flare gold under it; the shell slowly turns; motes are thrown outward. Reduced motion: the still.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, loopRate, twinkles } from '../../art/scene/cardLive';
import { type Box, type R, SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { rays } from '../../art/scene/sky';
import { nova } from '../../art/scene/space';
import { texture as tex } from '../../art/scene/texture';
import { fbm } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, TOP, W, nightSky, skyline } from './cardSky';

const LOOP = 6;
const w = (rate: number) => loopRate(LOOP, rate);
/** The star, and its shell's radius. */
const STAR = { x: 270, y: 176, r: 64 };
const SHELL = 150;
/** The city's roofline down the card, and the near roofs at its foot. */
const CITY_DY = 220;
const NEAR_Y = 470;
const GOLD = '#ffd040';
/** A blast wave every WAVE seconds, out to its furthest. */
const WAVE = 2;
const FAR = 560;
/** The perspective: the waves seen a little from above, squashed. */
const SQ = 0.62;

/** The remnant's shell: filaments of gas in a ragged ring round the star, gold inside going rose and violet outside,
 *  the smoke's texture through it. */
function shell(ctx: Ctx, r: R): void {
  const { x, y } = STAR;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // a soft body of gas under the filaments
  const body = ctx.createRadialGradient(x, y, SHELL * 0.4, x, y, SHELL * 1.35);
  body.addColorStop(0, rgba('#ffb060', 0));
  body.addColorStop(0.55, rgba('#ff7a60', 0.16));
  body.addColorStop(0.8, rgba('#a04a9a', 0.12));
  body.addColorStop(1, rgba('#4a2a8a', 0));
  ctx.fillStyle = body;
  ctx.fillRect(x - SHELL * 1.4, y - SHELL * 1.4, SHELL * 2.8, SHELL * 2.8);
  const box: Box = { x: x - SHELL * 1.4, y: y - SHELL * 1.4, w: SHELL * 2.8, h: SHELL * 2.8 };
  tex(ctx, 'smoke', (c) => {
    const g = c.createRadialGradient(x, y, SHELL * 0.6, x, y, SHELL * 1.3);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, '#000');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(box.x, box.y, box.w, box.h);
  }, box, { blend: 'screen', alpha: 0.55, scale: 200, tint: '#ff9a6a', offset: [r() * 200, r() * 200] });
  // the filaments: streaks thrown outward through the shell, knotted and kinked, brighter where it's thick; painted
  // apart and softened so they glow as gas, not lines
  const [fc, fg] = makeCanvas(W, H);
  fg.setTransform(ctx.getTransform());
  fg.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2;
    const thick = fbm(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3, 3, 7);
    const d = SHELL * (0.6 + r() * 0.5 + (thick - 0.5) * 0.3);
    const out = (d / SHELL - 0.6) / 0.55;
    const col = out < 0.3 ? '#ffe0a0' : out < 0.65 ? '#ff8a6a' : r() < 0.5 ? '#d86ab0' : '#8a7ae8';
    const l = 10 + r() * 34;
    const kink = (r() - 0.5) * 0.5;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    fg.strokeStyle = rgba(col, (0.1 + thick * 0.35) * (0.5 + r() * 0.5));
    fg.lineWidth = 0.7 + r() * 1.8;
    fg.beginPath();
    fg.moveTo(px, py);
    fg.quadraticCurveTo(px + Math.cos(a + kink) * l * 0.5, py + Math.sin(a + kink) * l * 0.5, px + Math.cos(a - kink * 0.5) * l, py + Math.sin(a - kink * 0.5) * l);
    fg.stroke();
    // (a knot of brighter gas on some)
    if (r() < 0.12) glowAt(fg, px, py, 4 + r() * 6, col, 0.5);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = 'blur(1.2px)';
  ctx.drawImage(fc, 0, 0);
  ctx.filter = 'none';
  ctx.globalAlpha = 0.6;
  ctx.drawImage(fc, 0, 0);
  ctx.restore();
  fc.width = 0;
  ctx.restore();
}

/** The near roofs across the card's foot: black against the glare, their tops caught gold, a few windows lit. */
function nearRoofs(ctx: Ctx, r: R): void {
  for (let x = -20; x < W + 20; ) {
    const bw = 60 + r() * 90;
    const top = NEAR_Y + r() * 50;
    ctx.fillStyle = r() < 0.5 ? '#0c0814' : '#120c1a';
    ctx.fillRect(x, top, bw - 2, H + 20 - top);
    const wb: Box = { x, y: top, w: bw - 2, h: H + 20 - top };
    tex(ctx, 'stone', (c) => c.fillRect(wb.x, wb.y, wb.w, wb.h), wb, { alpha: 0.35, scale: 110, offset: [r() * 200, r() * 200] });
    // (its top edge caught by the star, brighter facing it)
    const facing = 1 - Math.min(1, Math.abs(x + bw / 2 - STAR.x) / 400);
    ctx.fillStyle = rgba('#ffd890', 0.35 + facing * 0.5);
    ctx.fillRect(x, top, bw - 2, 1.8);
    const g = ctx.createLinearGradient(0, top, 0, top + 30);
    g.addColorStop(0, rgba('#ffb050', 0.18 * facing));
    g.addColorStop(1, rgba('#ffb050', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, top, bw - 2, 30);
    for (let wy = top + 16; wy < H; wy += 28)
      for (let wx = x + 10; wx < x + bw - 16; wx += 24) {
        if (r() < 0.6) continue;
        ctx.fillStyle = rgba(r() < 0.3 ? '#a8c8ff' : '#ffc870', 0.35 + r() * 0.4);
        ctx.fillRect(wx, wy, 10, 13);
      }
    // a chimney or a tank on some
    if (r() < 0.5) {
      const cx = x + bw * (0.2 + r() * 0.5);
      ctx.fillStyle = '#0a0610';
      ctx.fillRect(cx, top - 22, 14, 22);
      ctx.fillStyle = rgba('#ffd890', 0.5);
      ctx.fillRect(cx, top - 22, 14, 1.4);
    }
    x += bw;
  }
}

/** The city's roofline and the blocks under it down to the near roofs, in the glare. */
function city(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.translate(0, CITY_DY);
  skyline(ctx, r, { tint: '#140c24', lights: 0.5, lit: [STAR.x, TOP - 80, GOLD, 0.35], top: 40, parapet: false });
  ctx.restore();
  const y0 = TOP + CITY_DY - 6;
  const g = ctx.createLinearGradient(0, y0 - 30, 0, NEAR_Y + 40);
  g.addColorStop(0, rgba('#1a1028', 0));
  g.addColorStop(0.2, '#1a1028');
  g.addColorStop(1, '#0c0814');
  ctx.fillStyle = g;
  ctx.fillRect(-24, y0 - 30, W + 48, NEAR_Y + 70 - y0);
  // the blocks under the roofline: dark masses, their tops caught by the glare, windows lit
  for (let x = -20; x < W + 20; ) {
    const bw = 26 + r() * 44;
    const top = y0 + 4 + r() * 36;
    ctx.fillStyle = r() < 0.5 ? '#140c20' : '#1a1028';
    ctx.fillRect(x, top, bw - 2, NEAR_Y + 60 - top);
    ctx.fillStyle = rgba('#ffd890', 0.3);
    ctx.fillRect(x, top, bw - 2, 1.2);
    for (let i = 0; i < 6; i++) {
      if (r() < 0.45) continue;
      ctx.fillStyle = rgba(r() < 0.2 ? '#a8c8ff' : '#ffc870', 0.3 + r() * 0.4);
      ctx.fillRect(x + 3 + r() * (bw - 10), top + 6 + r() * (NEAR_Y - top), 2.4, 3);
    }
    x += bw;
  }
  // the glare over the city's far edge
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, STAR.x, TOP + CITY_DY - 40, 340, '#ffb050', 0.22, 0.3);
  ctx.restore();
}

export const SUPERNOVA_CARD: CardSceneSpec = {
  id: 'supernova',
  frame: 'full',
  motion: 'tilt',
  focus: { x: STAR.x, y: STAR.y, r: 104 },
  textures: ['smoke', 'stone'],
  budget: 5 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#02030c'],
            [0.45, '#0a0a24'],
            [0.8, '#241a3a'],
            [1, '#4a2a3a'],
          ],
          stars: 260,
          glow: '#ffb060',
          glowA: 0.35,
          to: TOP + CITY_DY,
        });
        // the galaxy's band behind it, faint
        const all: Box = { x: -24, y: -24, w: W + 48, h: TOP + CITY_DY + 24 };
        tex(ctx, 'smoke', (c) => c.fillRect(all.x, all.y, all.w, all.h), all, { blend: 'screen', alpha: 0.18, scale: 240, tint: '#6a6ab8', offset: [r() * 300, r() * 300] });
        shell(ctx, r);
        ctx.globalCompositeOperation = 'lighter';
        rays(ctx, r, STAR.x, STAR.y, 22, 420, '#ffe08a', 0.22, Math.PI * 2, 0);
        ctx.globalCompositeOperation = 'source-over';
      },
    },
    {
      // the star (a sprite: it throbs)
      id: 'star',
      depth: 0.8,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: STAR.x - STAR.r * 2.6, y: STAR.y - STAR.r * 2.6, w: STAR.r * 5.2, h: STAR.r * 5.2 },
      draw(ctx, r) {
        nova(ctx, r, STAR.x, STAR.y, STAR.r);
      },
    },
    {
      id: 'city',
      depth: 0.6,
      box: { x: 0, y: TOP + CITY_DY - 100, w: W, h: H - TOP - CITY_DY + 100 },
      draw(ctx, r) {
        city(ctx, r);
      },
    },
    {
      id: 'near',
      depth: 0.4,
      box: { x: 0, y: NEAR_Y - 30, w: W, h: H - NEAR_Y + 30 },
      draw(ctx, r) {
        nearRoofs(ctx, r);
      },
    },
    {
      // a blast wave at rest (the still's; live, the top drawing rolls them out)
      id: 'wave', stillOnly: true,
      depth: 0.5,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: STAR.x - 230, y: STAR.y - 150, w: 460, h: 300 },
      draw(ctx) {
        wave(ctx, 0.16, 1.3);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffe0b0', 0.06, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#04020a', 0.42),
};

/** A blast wave `u` of the way out (0 at the star … 1 at its furthest): a squashed ring, its edge bright and torn,
 *  a haze inside it, fading as it goes. */
function wave(ctx: Ctx, u: number, a: number): void {
  const rad = 30 + (FAR - 30) * (1 - (1 - u) ** 2.2);
  const fade = a * Math.min(1, u / 0.12) ** 2 * (1 - u) ** 1.3;
  if (fade <= 0.01) return;
  const { x, y } = STAR;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, SQ);
  // the haze it leaves inside it
  const g = ctx.createRadialGradient(0, 0, rad * 0.5, 0, 0, rad);
  g.addColorStop(0, rgba('#ffb060', 0));
  g.addColorStop(0.85, rgba('#ffb060', 0.12 * fade));
  g.addColorStop(1, rgba('#ffe8b0', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();
  // its edge: a bright band, torn into arcs
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = rgba(i === 2 ? '#fff6d8' : i === 1 ? '#ffd070' : '#ffa050', Math.min(1, fade * [0.3, 0.5, 0.8][i]));
    ctx.lineWidth = [24, 11, 3.5][i] * (0.6 + u * 0.8);
    for (let k = 0; k < 9; k++) {
      const a0 = (k / 9) * Math.PI * 2 + i * 0.13 + Math.sin(k * 7.1) * 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, rad * (1 - i * 0.008), a0, a0 + (Math.PI * 2) / 9 - 0.08 - Math.abs(Math.sin(k * 3.3)) * 0.12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

registerCardScene(SUPERNOVA_CARD, (k) => {
  const star = k.sprite('star');
  const still = k.sprite('wave');
  star.pivot = [STAR.x, STAR.y];
  const fx = liveAll(twinkles({ x: STAR.x, y: STAR.y, rx: 170, ry: 150, every: [0.12, 0.3], size: [3, 7], col: '#fff0c0' }));
  // motes thrown out from the star, periodic: each comes out of it, flies out and fades
  const motes = Array.from({ length: 26 }, (_, i) => ({ a: (i / 26) * Math.PI * 2 + Math.sin(i * 9.1) * 0.2, sp: 1 + (i % 3 === 0 ? 1 : 0), ph: (i * 0.618) % 1 }));
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      still.visible = k.calm;
      if (k.calm) return;
      // the heart throbs on each wave's burst, its spikes turning slowly and breathing
      const u = (t / WAVE) % 1;
      // (a fast eased swell, not a jump, then a slow decay: back to nothing before the next)
      const kick = (u < 0.06 ? Math.sin((u / 0.06) * Math.PI * 0.5) : Math.exp(-(u - 0.06) * 8)) * 0.18;
      star.scaleX = star.scaleY = 1 + kick + Math.sin(t * w(2.1)) * 0.025;
      star.rotation = Math.sin(t * w(0.5)) * 0.06;
      star.alpha = 0.9 + kick * 0.5;
    },
    draw(ctx, t) {
      if (!k.calm) {
        ctx.save();
        ctx.translate(...k.shift(0.5));
        // the wave: one every WAVE seconds, out of nothing at the star and gone to nothing at its furthest
        const u = (t / WAVE) % 1;
        wave(ctx, u, 1);
        // the city's roofs flaring gold as a wave passes over them
        const rad = 30 + (FAR - 30) * (1 - (1 - u) ** 2.2);
        const reach = rad * SQ;
        const roof = TOP + CITY_DY - 40 - STAR.y;
        const pass = Math.exp(-(((reach - roof) / 60) ** 2)) * (1 - u);
        if (pass > 0.01) glowFast(ctx, STAR.x, TOP + CITY_DY - 30, 300, '#ffc060', 0.35 * pass);
        const near = Math.exp(-(((reach - (NEAR_Y - STAR.y)) / 60) ** 2)) * (1 - u);
        if (near > 0.01) glowFast(ctx, STAR.x, NEAR_Y + 10, 320, '#ffb050', 0.3 * near);
        // motes thrown out
        for (const m of motes) {
          const p = (t / (WAVE * 1.5) * m.sp + m.ph) % 1;
          const d = 40 + p * 300;
          glowFast(ctx, STAR.x + Math.cos(m.a) * d, STAR.y + Math.sin(m.a) * d * SQ, 3 + p * 2, '#ffe0a0', 0.7 * Math.sin(p * Math.PI));
        }
        ctx.restore();
      }
      fx.draw(ctx, t);
    },
  };
});
