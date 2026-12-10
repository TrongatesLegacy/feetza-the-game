// Pizzapocalypse's card (Legendary: full art, layered, tilting). The Trattoria's roof terrace by night (cardSky.ts),
// seen from its floor looking up over the parapet: the sky has gone red and pizzas are falling out of it ablaze. One
// fills the sky's middle, coming down at us out of the top left, its face charred and its leading edge white-hot, fire
// tearing back off it in a long tail and smoke rolling after; more streak down over the city, where the last ones have
// struck (a fireball on the roofs to the left, a tower alight to the right). Tattoo Tony stands on the parapet's coping
// in its path, flinching, the fire it threw ahead of it already burning along the stone at his feet. Below the coping
// the terrace: the parapet's brick face and the floor's tiles, lit from the burning wreck of the last one. No table.
// Far to near: the red sky (depth 1), the falling ones far off (sprites), the city and the parapet (0.75), the strike on
// the roofs, the terrace (0.55), the fire on the coping, Tony (0.3), the meteor (0.2: it comes at us).
//
// Motion: the meteor shudders and roars, its fire burning back along its tail and embers torn off it, its glow
// throbbing; the far ones fall across the sky and burn out, one after another; the fireball on the roofs swells and
// fades; the coping's fire and the wreck burn; Tony trembles in the heat. Reduced motion: the still.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, fireLive, liveAll } from '../../art/scene/cardLive';
import { fireSheet, fireTrail, puff } from '../../art/scene/fx';
import { type R, SPLIT, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { bump, texture as tex } from '../../art/scene/texture';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, pizzaSolid } from './cardBits';
import { H, TOP, W, nightSky, skyline, stormBank } from './cardSky';
import { warmSide } from './cardShop';

/** The skyline taken down the card (we look up over the parapet from the terrace's floor): its coping at COPE. */
const DY = 92;
const COPE = TOP + DY;
/** The meteor: its centre, its width, the way it came (its tail goes that way: up and to the left). */
const MET = { x: 206, y: 158, w: 136 };
const FROM = -2.42;
/** The strike on the roofs to the left; Tony on the coping. */
const ROOF = { x: 78, y: 214, r: 34 };
const TONY = { x: 404, y: COPE + 4, w: 134 };
const RED = '#ff5a2a';
const FIRE: [string, string, string] = ['#c8261a', '#ff7a1c', '#ffd36a'];
/** The falling ones far off: where each one is when the card is at rest, its size, its seconds across the sky. */
const FAR = [
  { x: 446, y: 52, w: 20, t: 3.1, ph: 0.15 },
  { x: 330, y: 96, w: 13, t: 2.6, ph: 0.6 },
  { x: 120, y: 58, w: 16, t: 3.6, ph: 0.4 },
] as const;
const DIR: [number, number] = [-Math.cos(FROM), -Math.sin(FROM)];

/** The meteor: a pepperoni pizza tumbling down face first, seen tilted: its top charring from the edge in, its
 *  leading edge (down and right) white-hot, flames torn back off it, the air before it glowing. */
function meteor(ctx: Ctx, r: R): void {
  const { x, y, w } = MET;
  // smoke rolling after it, the fire's long tail, its glow
  fireTrail(ctx, r, x - DIR[0] * w * 0.1, y - DIR[1] * w * 0.1, w * 0.95, FROM, 360, { cols: FIRE });
  glowAt(ctx, x, y, w * 1.35, '#ff9a3a', 0.45);
  // the pizza: its baked edge under it, the top tilted towards us, turned with its fall
  const rot = FROM + Math.PI + 0.35;
  pizzaSolid(ctx, 'pepperoni', x, y, w, 0.74, { rot: rot - Math.PI, thick: 0.1, under: '#ffb040', underA: 0.9 });
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot - Math.PI);
  ctx.scale(1, 0.74);
  // the char eating in from the edge, the cheese blistering
  const ch = ctx.createRadialGradient(0, 0, w * 0.18, 0, 0, w * 0.5);
  ch.addColorStop(0, rgba('#1a0804', 0));
  ch.addColorStop(0.7, rgba('#1a0804', 0.35));
  ch.addColorStop(1, rgba('#0a0402', 0.75));
  ctx.fillStyle = ch;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.48, 0, Math.PI * 2);
  ctx.fill();
  // its leading half white-hot, burning through the char
  ctx.globalCompositeOperation = 'lighter';
  const hot = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
  hot.addColorStop(0, rgba('#ff6a1a', 0));
  hot.addColorStop(0.55, rgba('#ff7a1a', 0.25));
  hot.addColorStop(0.85, rgba('#ffc860', 0.6));
  hot.addColorStop(1, rgba('#fff4d0', 0.85));
  ctx.fillStyle = hot;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // the fire torn back off it: a sheet along its leading edge, burning back up its tail
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(FROM + Math.PI / 2);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.7;
  fireSheet(ctx, -w * 0.5, w * 0.5, w * 0.24, w * 0.7, 0, { n: 9, cols: FIRE, seed: 3, shape: (u) => 0.45 + Math.sin(u * Math.PI) * 0.6 });
  ctx.restore();
  // the air before it, white-hot
  glowAt(ctx, x + DIR[0] * w * 0.42, y + DIR[1] * w * 0.42, w * 0.42, '#fff4c8', 0.75);
}

/** A far one falling: a small fire tail with a white head. */
function farOne(ctx: Ctx, r: R, x: number, y: number, w: number): void {
  fireTrail(ctx, r, x, y, w, FROM, w * 7, { cols: FIRE, smoke: 0.4 });
  glowAt(ctx, x, y, w * 1.6, '#ffb040', 0.6);
  glowAt(ctx, x, y, w * 0.5, '#fff6d8', 1);
}

/** Below the coping: the parapet's brick face and the terrace's floor, lit from the wreck burning on it. */
function terrace(ctx: Ctx, r: R): void {
  const face = { x: -24, y: COPE + 8, w: W + 48, h: 128 };
  const fy = face.y + face.h;
  // the brick face, course by course, a little wider as it comes down to us
  ctx.fillStyle = '#3a1c18';
  ctx.fillRect(face.x, face.y, face.w, face.h);
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const y0 = face.y + (i / rows) * face.h;
    const bh = face.h / rows;
    const bw = 44 + i * 1.5;
    for (let x = face.x - (i % 2) * bw * 0.5; x < face.x + face.w; x += bw) {
      ctx.fillStyle = mix('#6a2e22', '#8a4430', r() * 0.6);
      ctx.fillRect(x + 1.2, y0 + 1.2, bw - 2.4, bh - 2.4);
    }
  }
  const all = (c: Ctx) => c.fillRect(face.x, face.y, face.w, face.h);
  tex(ctx, 'stone', all, face, { alpha: 0.55, scale: 150, offset: [r() * 200, r() * 200] });
  bump(ctx, 'stone', all, face, { alpha: 0.35, scale: 150, light: [0, 1] });
  // the face falling into the dark away from the wreck's light
  const dk = ctx.createRadialGradient(150, face.y + face.h + 60, 40, 150, face.y + face.h + 60, 420);
  dk.addColorStop(0, rgba('#0a0204', 0));
  dk.addColorStop(1, rgba('#0a0204', 0.6));
  ctx.fillStyle = dk;
  ctx.fillRect(face.x, face.y, face.w, face.h);
  // the coping's shadow on the face, and the wreck's light up it from below
  const sh = ctx.createLinearGradient(0, face.y, 0, face.y + 40);
  sh.addColorStop(0, rgba('#0a0204', 0.75));
  sh.addColorStop(1, rgba('#0a0204', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(face.x, face.y, face.w, 40);
  // the floor: terracotta tiles running to us
  ctx.fillStyle = '#4a2018';
  ctx.fillRect(face.x, fy, face.w, H + 24 - fy);
  ctx.save();
  ctx.strokeStyle = rgba('#140604', 0.6);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    const y = fy + (i * i * 3.2 + i * 10);
    ctx.beginPath();
    ctx.moveTo(face.x, y);
    ctx.lineTo(face.x + face.w, y);
    ctx.stroke();
  }
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 34, fy);
    ctx.lineTo(W / 2 + i * 150, H + 24);
    ctx.stroke();
  }
  ctx.restore();
  const floor = (c: Ctx) => c.fillRect(face.x, fy, face.w, H + 24 - fy);
  tex(ctx, 'stone', floor, { x: face.x, y: fy, w: face.w, h: H + 24 - fy }, { alpha: 0.5, scale: 200, offset: [r() * 200, r() * 200] });
  // the wreck of the last one: a pizza smashed on the tiles, burning
  const wx = 150;
  const wy = fy + 62;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, wx, wy - 10, 230, '#ff6a2a', 0.5, 0.55);
  ctx.restore();
  groundShadow(ctx, wx, wy + 6, 60, 10, 0.6, '#0a0204');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r();
    const d = 18 + r() * 26;
    pizzaShard(ctx, wx + Math.cos(a) * d * 1.6, wy + Math.sin(a) * d * 0.4, 14 + r() * 10, a);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  fireSheet(ctx, wx - 58, wx + 58, wy + 4, 64, 0, { n: 7, cols: FIRE, seed: 9 });
  ctx.restore();
}

/** A shard of a smashed pizza lying on the tiles: a wedge of crust and cheese, charred at its edges. */
function pizzaShard(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.45);
  ctx.rotate(a);
  ctx.fillStyle = '#b86a2a';
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, 0);
  ctx.lineTo(s, -s * 0.4);
  ctx.quadraticCurveTo(s * 1.15, 0, s, s * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f0c060';
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, 0);
  ctx.lineTo(s * 0.85, -s * 0.3);
  ctx.lineTo(s * 0.85, s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a81c18';
  ctx.beginPath();
  ctx.arc(s * 0.5, 0, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#1a0804', 0.8);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export const APOCALYPSE_CARD: CardSceneSpec = {
  id: 'apocalypse',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 190, r: 100 },
  textures: ['stone', 'smoke'],
  budget: 5.25 * 1048576,
  layers: [
    {
      // a sky gone red, smoke rolling over it lit from below by the fires
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#100306'],
            [0.4, '#2e0a10'],
            [0.75, '#6a1c16'],
            [1, '#d0561e'],
          ],
          stars: 30,
          glow: '#ff7a30',
          glowA: 0.55,
          to: COPE,
        });
        ctx.save();
        ctx.translate(0, DY);
        stormBank(ctx, r, -30, MET.x, 140, { lit: '#d8602a', body: '#3a1616', shadow: '#120606', n: 7, a: 0.85, h: 44 });
        ctx.restore();
        const all = { x: -24, y: -24, w: W + 48, h: COPE };
        tex(ctx, 'smoke', (c) => c.fillRect(all.x, all.y, all.w, all.h), all, { alpha: 0.4, scale: 260, blend: 'soft-light', offset: [r() * 300, r() * 300] });
      },
    },
    // the far ones falling (sprites: each crosses the sky and burns out)
    ...FAR.map((f, i) => ({
      id: `far${i}`,
      depth: 0.95,
      motion: 'sprite' as const,
      box: { x: f.x - f.w * 2, y: f.y - f.w * 7, w: f.w * 9, h: f.w * 9 },
      draw(ctx: Ctx, r: R) {
        farOne(ctx, r, f.x, f.y, f.w);
      },
    })),
    {
      // the city and the parapet, the roofs lit red by the fires
      id: 'city',
      depth: 0.75,
      box: { x: 0, y: 0, w: W, h: COPE + 12 },
      draw(ctx, r) {
        ctx.save();
        ctx.translate(0, DY);
        skyline(ctx, r, { tint: '#2a0c10', lights: 0.35, lit: [ROOF.x + 60, TOP - 30, RED, 0.6], top: 40 });
        ctx.restore();
        // a tower burning to the right, its glow on the roofs round it
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, 500, COPE - 70, 90, '#ff6a2a', 0.45);
        fireSheet(ctx, 474, 528, COPE - 66, 30, 0.3, { n: 5, cols: FIRE, seed: 4 });
        ctx.restore();
      },
    },
    {
      // the fireball where the last one struck the roofs (a sprite: it swells and fades)
      id: 'roof',
      depth: 0.72,
      motion: 'sprite',
      box: { x: ROOF.x - ROOF.r * 2.6, y: ROOF.y - ROOF.r * 2.6, w: ROOF.r * 5.2, h: ROOF.r * 3.6 },
      draw(ctx, r) {
        // a column of smoke over it lit from below, the fireball itself, its light
        puff(ctx, r, ROOF.x + 6, ROOF.y - ROOF.r * 1.5, ROOF.r * 3.2, ROOF.r * 1.4, '#2a1214', '#ff8a4a', 0.85, ROOF.x, ROOF.y + 20);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, ROOF.x, ROOF.y, ROOF.r * 2.2, '#ff6a2a', 0.6);
        fireSheet(ctx, ROOF.x - ROOF.r, ROOF.x + ROOF.r, ROOF.y + ROOF.r * 0.5, ROOF.r * 1.9, 0, { n: 7, cols: FIRE, seed: 11, shape: (u) => 0.4 + Math.sin(u * Math.PI) * 0.7 });
        glowAt(ctx, ROOF.x, ROOF.y + ROOF.r * 0.2, ROOF.r * 0.7, '#fff0c0', 0.7);
        ctx.restore();
      },
    },
    {
      // the terrace under the coping: the parapet's brick face and the floor, the wreck of the last one burning
      id: 'terrace',
      depth: 0.55,
      box: { x: 0, y: COPE + 6, w: W, h: H - COPE - 6 },
      draw(ctx, r) {
        terrace(ctx, r);
      },
    },
    {
      // the meteor's fire thrown ahead of it, burning along the coping behind Tony (the still's: live, it burns)
      id: 'cope',
      depth: 0.34,
      motion: 'sprite',
      box: { x: 270, y: COPE - 80, w: 260, h: 92 },
      draw(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        fireSheet(ctx, 290, 510, COPE + 2, 56, 0, { n: 9, cols: FIRE, seed: 5, shape: (u) => 0.5 + Math.sin(u * Math.PI) * 0.6 });
        ctx.restore();
      },
    },
    {
      // Tattoo Tony on the coping in its path, flinching from the heat, the meteor's light on his near side and the
      // fire's behind him on his edges
      id: 'tony',
      depth: 0.3,
      motion: 'sprite',
      box: { x: TONY.x - 120, y: 0, w: 250, h: TONY.y + 16 },
      draw(ctx) {
        groundShadow(ctx, TONY.x + 6, TONY.y - 2, TONY.w * 0.42, 6, 0.55, '#0a0204');
        footIn(ctx, 'tony', { ...STANCES.flinch, tilt: 0.12 }, TONY.x, TONY.y, TONY.w, (c) => {
          warmSide(c, TONY.x - 70, TONY.y - 120, 120, 140, '#ffb070', 0.55);
          warmSide(c, TONY.x + 60, TONY.y - 40, 80, 90, '#2a0a0c', 0.4);
          warmSide(c, TONY.x, TONY.y - 10, 90, 40, '#ff8a3a', 0.4);
        }, { rim: { from: [-1, -0.6], col: '#ffd0a0', a: 0.8 } });
        jolt(ctx, TONY.x + 84, TONY.y - 96, 18, -0.3, 3, '#ffd8b0');
      },
    },
    {
      // the meteor (a sprite: it shudders as it comes)
      id: 'meteor',
      depth: 0.2,
      motion: 'sprite',
      box: { x: -24, y: -60, w: 360, h: 320 },
      draw(ctx, r) {
        meteor(ctx, r);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffb080', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#5a2a4a', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.62, '#0a0204', 0.42),
};

registerCardScene(APOCALYPSE_CARD, (k) => {
  const met = k.sprite('meteor');
  const roof = k.sprite('roof');
  const tony = k.sprite('tony');
  const cope = k.sprite('cope');
  const fars = FAR.map((f, i) => ({ f, s: k.sprite(`far${i}`) }));
  met.pivot = [MET.x, MET.y];
  cope.pivot = [400, COPE + 2];
  roof.pivot = [ROOF.x, ROOF.y];
  tony.pivot = [TONY.x, TONY.y];
  let roar = 1;
  // (the meteor's live fire, in its own frame: turned so the fire burns back up its tail)
  const metFire = liveAll(
    fireLive({ x0: -MET.w * 0.55, x1: MET.w * 0.55, y: MET.w * 0.18, h: MET.w * 1.05, n: 9, cols: FIRE, seed: 3, period: 2.2, res: 0.45, shape: (u) => 0.55 + Math.sin(u * Math.PI) * 0.6, gain: () => roar * 0.6 }),
    embersLive({ x: 0, y: -MET.w * 0.1, w: MET.w * 0.9, h: 260, n: 22, wind: 0 }),
  );
  const fx = liveAll(
    fireLive({ x0: 92, x1: 208, y: COPE + 8 + 128 + 66, h: 64, n: 7, cols: FIRE, seed: 9, period: 3.4 }),
    fireLive({ x0: 474, x1: 528, y: COPE - 66, h: 30, n: 5, cols: FIRE, seed: 4, period: 2.6 }),
    embersLive({ x: 400, y: COPE - 10, w: 200, h: 160, n: 14, wind: -8 }),
  );
  let blink = 0;
  return {
    update(dt, t) {
      metFire.update(dt, k.calm);
      fx.update(dt, k.calm);
      if (k.calm) return;
      // the meteor shudders as it comes, its roar surging
      roar = 0.85 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 2.1) * 0.1;
      met.x = Math.sin(t * 31) * 1.3 + Math.sin(t * 1.3) * 3;
      met.y = Math.sin(t * 27) * 1.1 + Math.sin(t * 1.3) * 3;
      met.rotation = Math.sin(t * 1.7) * 0.02;
      // the far ones: each crosses its stretch of sky in its own time, fading in and burning out
      for (const { f, s } of fars) {
        const u = (t / f.t + f.ph) % 1;
        const d = (u - 0.5) * 150;
        s.x = DIR[0] * d;
        s.y = DIR[1] * d;
        s.alpha = Math.min(1, u * 5) * Math.min(1, (1 - u) * 3);
      }
      // the fireball on the roofs swells and fades, then flares again
      const b = (t / 3.2) % 1;
      const e = 1 - (1 - b) ** 3;
      roof.scaleX = roof.scaleY = 0.75 + e * 0.35;
      roof.alpha = b < 0.08 ? b / 0.08 : 1 - smooth((b - 0.4) / 0.6) * 0.65;
      // Tony trembling in the heat; the coping's fire is live
      tony.x = Math.sin(t * 23) * 0.8;
      tony.rotation = Math.sin(t * 17) * 0.006;
      // the coping's fire (behind him: a sprite) leaping and settling
      cope.scaleY = 1 + Math.sin(t * 6.1) * 0.08 + Math.sin(t * 9.7) * 0.05;
      cope.scaleX = 1 + Math.sin(t * 3.3) * 0.02;
      cope.alpha = 0.88 + Math.sin(t * 11) * 0.08;
      blink = Math.sin(t * 5.7) * 0.5 + Math.sin(t * 13) * 0.3;
    },
    draw(ctx, t) {
      if (!k.calm) {
        // the meteor's light throbbing on the sky round it, and its fire burning back up its tail
        ctx.save();
        ctx.translate(...k.shift(0.75));
        glowFast(ctx, MET.x, MET.y, MET.w * 1.6, '#ff8a3a', 0.12 + blink * 0.05);
        ctx.restore();
        ctx.save();
        ctx.translate(...k.shift(0.2));
        ctx.translate(MET.x + met.x, MET.y + met.y);
        ctx.rotate(FROM + Math.PI / 2);
        metFire.draw(ctx, t);
        ctx.restore();
      }
      fx.draw(ctx, t);
    },
  };
});

const smooth = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
