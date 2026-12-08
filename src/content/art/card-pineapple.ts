// Explosive Pineapple's card (Epic: always moving). A battle on the Pier: a pineapple has just burst between Coconut
// Kev and Crabby Craig, the blast (Fx.explosion's gold ring and orange burst) throwing them back off their feet,
// chunks of pineapple flying, smoke rolling up over the sea, and the next one already tumbling in on its fuse. The
// blast pulses, the smoke rolls, embers rise, the fuse fizzes and the next pineapple turns as it falls.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette, kitCrop } from '../../art/scene/card';
import { type R, SPLIT, glowAt, groundShadow, solid, within } from '../../art/scene/kit';
import { kitSpec } from '../../art/scene/layers';
import { BLAST, blast, puff } from '../../art/scene/fx';
import { STANCES } from '../../art/style/figure';
import { spec as specular } from '../../art/style/kit';
import { type Ctx, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, patch, pizzaOnTable } from './cardBits';

const W = 720;
const BOOM = { x: 366, y: 114, r: 50 };
const KEV = { x: 262, y: 200, w: 118 };
const CRAIG = { x: 470, y: 200, w: 118 };
/** The next pineapple, falling in on its fuse. */
const NEXT = { x: 448, y: 44, s: 0.7 };

/** A pineapple at (x, y) (its body's centre), size s (1: a body 52 × 70): a golden body of diamond scales, each a
 * lit bump with a dark point, under a crown of stiff leaves; `fuse`: a lit fuse out of its crown. */
export function pineapple(ctx: Ctx, r: R, x: number, y: number, s: number, rot = 0, fuse = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  const bw = 26;
  const bh = 35;
  // the crown: leaves fanning up, the back ones darker
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.32 + (r() - 0.5) * 0.12;
      const l = (pass ? 34 : 42) + r() * 10 - Math.abs(i - 3) * 4;
      const wd = 7;
      const leaf = (c: Ctx) => {
        c.beginPath();
        c.moveTo(Math.cos(a + 1.4) * wd * 0.5, -bh + 6 + Math.sin(a + 1.4) * wd * 0.5);
        c.quadraticCurveTo(Math.cos(a) * l * 0.5 + Math.cos(a + 1.4) * wd, -bh + 6 + Math.sin(a) * l * 0.5, Math.cos(a) * l, -bh + 6 + Math.sin(a) * l);
        c.quadraticCurveTo(Math.cos(a) * l * 0.5 - Math.cos(a + 1.4) * wd * 0.6, -bh + 6 + Math.sin(a) * l * 0.5, -Math.cos(a + 1.4) * wd * 0.5, -bh + 6 - Math.sin(a + 1.4) * wd * 0.5);
        c.closePath();
      };
      solid(ctx, leaf, { x: -l, y: -bh - l, w: l * 2, h: l + 8 }, 'plastic', pass ? '#4aa83a' : '#2e7a2a', { line: CARD_LINE / s, depth: 0, spec: false });
    }
  }
  // the body
  const body = (c: Ctx) => {
    c.beginPath();
    c.ellipse(0, 0, bw, bh, 0, 0, Math.PI * 2);
  };
  solid(ctx, body, { x: -bw, y: -bh, w: bw * 2, h: bh * 2 }, 'leather', '#e0a032', { line: CARD_LINE * 1.1 / s, depth: 0 });
  within(ctx, body, () => {
    // the scales: a diamond lattice, each cell a bump lit from the top left with a dark eye
    const step = 11;
    for (let i = -5; i <= 5; i++) {
      for (let j = -6; j <= 6; j++) {
        const cx = i * step + (j % 2 ? step / 2 : 0);
        const cy = j * step * 0.62;
        if ((cx / bw) ** 2 + (cy / bh) ** 2 > 1.15) continue;
        // the lattice's seams
        ctx.strokeStyle = rgba('#6a3a10', 0.55);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - step / 2, cy);
        ctx.lineTo(cx, cy - step * 0.31);
        ctx.lineTo(cx + step / 2, cy);
        ctx.stroke();
        const g = ctx.createRadialGradient(cx - 2, cy - 2, 0.5, cx, cy, step * 0.55);
        g.addColorStop(0, rgba('#ffe08a', 0.7));
        g.addColorStop(1, rgba('#ffe08a', 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - step, cy - step, step * 2, step * 2);
        ctx.fillStyle = '#5a3008';
        ctx.beginPath();
        ctx.ellipse(cx + 0.5, cy + 0.8, 1.5, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // green where it's still unripe at the base
    const gg = ctx.createLinearGradient(0, bh * 0.2, 0, bh);
    gg.addColorStop(0, rgba('#6a8a2a', 0));
    gg.addColorStop(1, rgba('#6a8a2a', 0.35));
    ctx.fillStyle = gg;
    ctx.fillRect(-bw, 0, bw * 2, bh);
  });
  specular(ctx, -bw * 0.35, -bh * 0.4, bw * 0.35, bh * 0.22, 0.35);
  if (fuse) {
    // a fuse out of the crown, curling, its end burning
    ctx.strokeStyle = '#2a1810';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, -bh + 2);
    ctx.bezierCurveTo(22, -bh - 6, 30, -bh - 22, 20, -bh - 34);
    ctx.stroke();
    ctx.strokeStyle = '#c84a2a';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** A chunk of pineapple flung by the blast: a golden wedge with its rind, or a torn leaf. */
function chunk(ctx: Ctx, r: R, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(r() * Math.PI * 2);
  if (r() < 0.35) {
    const leaf = (c: Ctx) => {
      c.beginPath();
      c.moveTo(-s, 0);
      c.quadraticCurveTo(0, -s * 0.5, s * 1.3, 0);
      c.quadraticCurveTo(0, s * 0.3, -s, 0);
      c.closePath();
    };
    solid(ctx, leaf, { x: -s, y: -s, w: s * 2.4, h: s * 2 }, 'plastic', '#3a8a30', { line: 1, depth: 0, spec: false });
  } else {
    const wedge = (c: Ctx) => {
      c.beginPath();
      c.moveTo(-s, s * 0.6);
      c.lineTo(s, s * 0.6);
      c.lineTo(s * 0.2, -s * 0.8);
      c.closePath();
    };
    solid(ctx, wedge, { x: -s, y: -s, w: s * 2, h: s * 1.6 }, 'slime', '#ffd84a', { line: 1, depth: 0 });
    ctx.fillStyle = '#a8641a';
    ctx.fillRect(-s, s * 0.45, s * 2, s * 0.25);
  }
  ctx.restore();
}

export const PINEAPPLE_CARD: CardSceneSpec = {
  id: 'pineapple',
  frame: 'window',
  motion: 'moving',
  // (laid out for the first, wider window: drawn 1.5 times as big into the taller one, round its subject)
  view: { x: -269, y: 0, k: 1.5 },
  focus: { x: 280, y: 168, r: 115 },
  budget: 2.25 * 1048576,
  layers: [
    {
      // the Pier: its sky, the sea and the railing, gone dark with smoke and lit orange by the blast
      id: 'place',
      draw(ctx) {
        kitCrop(ctx, kitSpec('pier'), { x: 200, y: 330, w: 1520, h: 422 }, { x: 0, y: 0, w: W, h: 200 }, { blur: 1.4 });
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const m = ctx.createLinearGradient(0, 0, 0, 200);
        m.addColorStop(0, '#4a3a4a');
        m.addColorStop(0.5, '#806058');
        m.addColorStop(1, '#4a2a20');
        ctx.fillStyle = m;
        ctx.fillRect(0, 0, W, 200);
        ctx.restore();
        // the fire's light on everything near it
        glowAt(ctx, BOOM.x, BOOM.y + 20, 300, '#ff8a3a', 0.3, 0.55);
      },
    },
    {
      // smoke from the last blasts rolling over the sea behind
      id: 'smokeBack',
      box: { x: 0, y: 0, w: W, h: 150 },
      draw(ctx, r) {
        for (let i = 0; i < 6; i++) puff(ctx, r, 60 + i * 120 + r() * 40, 60 + r() * 30, 150, 60, '#3a302c', '#d08a50', 0.7, BOOM.x, BOOM.y + 40);
        // the column the blast throws up, lit from under
        puff(ctx, r, BOOM.x, BOOM.y - 20, 240, 120, '#2e2622', '#ffa860', 0.8, BOOM.x, BOOM.y + 60);
      },
    },
    {
      // the pizza between them, scorched at its edge
      id: 'pizza',
      box: { x: 270, y: 160, w: 190, h: 40 },
      draw(ctx) {
        pizzaOnTable(ctx, 'hawaiian', BOOM.x, 194, 140, 0.28);
      },
    },
    {
      // Coconut Kev and Crabby Craig, thrown back off their feet, lit orange on the sides facing the blast
      id: 'feet',
      draw(ctx) {
        groundShadow(ctx, KEV.x + 20, 192, 50, 6, 0.45);
        groundShadow(ctx, CRAIG.x - 10, 192, 50, 6, 0.45);
        const fire = (fx: number) => (c: Ctx) => {
          patch(c, fx, 110, 80, 90, '#ffc860', 0.65);
          patch(c, fx, 110, 40, 50, '#fff0b0', 0.3);
        };
        footIn(ctx, 'coconut', { ...STANCES.thrown, tilt: -0.38 }, KEV.x, KEV.y, KEV.w, fire(KEV.x + 60));
        footIn(ctx, 'crabby', { ...STANCES.thrown, tilt: 0.38 }, CRAIG.x, CRAIG.y, CRAIG.w, fire(CRAIG.x - 60));
      },
    },
    {
      // the blast at its height (a sprite: it pulses)
      id: 'blast',
      motion: 'sprite',
      box: { x: BOOM.x - 130, y: 0, w: 260, h: 200 },
      draw(ctx, r) {
        blast(ctx, r, BOOM.x, BOOM.y, BOOM.r, { smoke: 0.9, sunX: BOOM.x, sunY: BOOM.y + 40 });
      },
    },
    {
      // the pineapple in pieces: chunks and leaves flung out from the blast
      id: 'chunks',
      box: { x: 160, y: 10, w: 420, h: 180 },
      draw(ctx, r) {
        for (let i = 0; i < 18; i++) {
          const a = r() * Math.PI * 2;
          const d = BOOM.r * (1.4 + r() * 1.8);
          chunk(ctx, r, BOOM.x + Math.cos(a) * d * 1.4, BOOM.y + Math.sin(a) * d * 0.7 - 10, 5 + r() * 5);
        }
        // the burst shell: half a pineapple's rind and its crown, blown up and away
        pineapple(ctx, r, BOOM.x - 64, BOOM.y - 70, 0.42, -0.9);
      },
    },
    {
      // the next one, tumbling in on its fuse (a sprite: it turns as it falls)
      id: 'next',
      motion: 'sprite',
      box: { x: NEXT.x - 56, y: 0, w: 112, h: 100 },
      draw(ctx, r) {
        glowAt(ctx, NEXT.x + 10, NEXT.y - 30, 26, '#ffd27a', 0.3);
        pineapple(ctx, r, NEXT.x, NEXT.y, NEXT.s, 0.35, true);
      },
    },
    { id: 'embers', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.03, '#ffb070', 0.12, SPLIT),
  shade: cardVignette({ frame: 'window' }, 0.55, '#0e0604'),
};

/** The fuse's burning end (card units), in the falling pineapple's own turn. */
const FUSE_TIP: [number, number] = [NEXT.x + 20 * NEXT.s * Math.cos(0.35) + 34 * NEXT.s * Math.sin(0.35), NEXT.y + 20 * NEXT.s * Math.sin(0.35) - 69 * NEXT.s * Math.cos(0.35)];

registerCardScene(PINEAPPLE_CARD, (k) => {
  const boom = k.sprite('blast');
  const next = k.sprite('next');
  boom.pivot = [BOOM.x, BOOM.y];
  next.pivot = [NEXT.x, NEXT.y];
  interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 0 | 1 | 2; s: number }
  const ps: P[] = [];
  let spawn = 0;
  return {
    update(dt, t) {
      // the blast breathes: a slow swell with a flicker in it
      const pulse = Math.sin(t * 4.4) * 0.5 + 0.5;
      boom.scaleX = boom.scaleY = 0.93 + pulse * 0.1 + Math.sin(t * 23) * 0.01;
      boom.alpha = 0.9 + pulse * 0.1;
      // the next pineapple turns and bobs as it comes
      next.rotation = Math.sin(t * 1.7) * 0.22;
      next.y = Math.sin(t * 2.3) * 3;
      // embers up from the blast, smoke rolling off it, sparks off the fuse
      spawn += dt * (k.calm ? 10 : 34);
      while (spawn >= 1) {
        spawn--;
        const kind = crand() < 0.55 ? 0 : crand() < 0.6 ? 1 : 2;
        if (kind === 2) ps.push({ x: FUSE_TIP[0], y: FUSE_TIP[1] + next.y, vx: (crand() - 0.5) * 60, vy: -20 - crand() * 50, life: 0.35, max: 0.35, kind, s: 1.2 });
        else {
          const a = crand() * Math.PI * 2;
          ps.push({ x: BOOM.x + Math.cos(a) * BOOM.r * 0.6, y: BOOM.y + Math.sin(a) * BOOM.r * 0.5, vx: (crand() - 0.5) * (kind ? 30 : 90), vy: kind ? -18 - crand() * 16 : -40 - crand() * 70, life: kind ? 2.4 : 1.2, max: kind ? 2.4 : 1.2, kind, s: kind ? 22 + crand() * 18 : 1.2 + crand() * 1.2 });
        }
      }
      for (const p of ps) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 0) p.vx += Math.sin(t * 3 + p.y * 0.05) * 30 * dt;
        p.life -= dt;
      }
      for (let i = ps.length - 1; i >= 0; i--) if (ps[i].life <= 0) ps.splice(i, 1);
    },
    draw(ctx, t) {
      ctx.save();
      for (const p of ps) {
        const f = p.life / p.max;
        if (p.kind === 1) {
          // smoke: soft, growing, fading
          const rr = p.s * (1.6 - f * 0.6);
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
          g.addColorStop(0, rgba(mix('#3a302c', '#8a5a3a', f * 0.5), 0.32 * f));
          g.addColorStop(1, rgba('#3a302c', 0));
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = g;
          ctx.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = rgba(p.kind === 2 ? '#fff0a0' : shade(BLAST.ring, f * 0.3), Math.min(1, f * 1.6));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // the fuse's flame
      const fl = 0.7 + Math.sin(t * 50) * 0.3;
      ctx.globalCompositeOperation = 'lighter';
      glowAt(ctx, FUSE_TIP[0], FUSE_TIP[1] + next.y, 9 * fl, '#ffb84a', 0.8);
      glowAt(ctx, FUSE_TIP[0], FUSE_TIP[1] + next.y, 3.5, '#ffffff', 0.9);
      ctx.restore();
    },
  };
});
