// Orbiting Cutter's card (Rare: a still and one idle beat; the Rare gate, OC1, the lighthouse). A lighthouse on a rocky
// headland at dusk, the sky running from the sunset's orange down on the sea to indigo overhead; in its lantern, where
// the lamp should be, a great pizza cutter's wheel, polished steel, glowing. Out in the bay three feet stand in rowing
// boats. Every few seconds the cutter turns and its beam swings round: out across the bay, flashing on each boat and
// its foot as it passes, round behind the tower and back to blaze at us.
//
// Far to near: the sky and the sun just down, the far shore, the bay, the boats and their feet, the headland, the
// tower (painted once); the cutter's wheel (a sprite that spins). Live: the beam (drawn while it sweeps) and its glints.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, solid, within } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { water } from '../../art/scene/materials';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, rareLive } from '../../art/scene/rare';
import { horizonGlow, skyFill, stars, sun } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The horizon. */
const HZ = 168;
/** The tower: its middle, its foot and its top (the gallery), its half widths at the foot and top. */
const TOWER = { x: 128, foot: 214, top: 104, hwFoot: 28, hwTop: 21 };
/** The lamp: the cutter's wheel in the lantern. */
const LAMP = { x: TOWER.x, y: 74, r: 19 };
/** The boats, nearest first: where each sits on the water, the hull's length, its foot. */
const BOATS = [
  { x: 330, y: 250, len: 96, id: 'bob', w: 46 },
  { x: 438, y: 214, len: 66, id: 'clara', w: 30 },
  { x: 508, y: 196, len: 46, id: 'baby', w: 23 },
];

/** The dusk on a foot: the sunset's orange from behind on the right, the indigo sky's cool on its front. */
const DUSK: FootLight = {
  key: { from: [0.2, -0.6], lit: '#fff0e0', shade: '#8a7aa0' },
  wash: '#ffe8e0',
  bounce: { col: '#4a6aa8', a: 0.25, h: 0.3 },
  rims: [{ from: [0.9, -0.3], col: '#ffb060', a: 0.95, w: 1.6 }],
  fade: [270, 222],
};

// ——— the bay ———

function bay(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HZ }, [
    [0, '#1e1a4a'],
    [0.35, '#4a3478'],
    [0.65, '#c45a6a'],
    [0.88, '#f08a4a'],
    [1, '#ffc070'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 60 }, 40);
  horizonGlow(ctx, HZ, 70, '#ffb060', 0.5, 0, W);
  sun(ctx, 446, HZ + 6, 18, { disc: '#fff0c0', glow: '#ff9a40', a: 0.75, bloom: 7, squash: 0.45, clipY: HZ });
  // clouds lit pink-gold from below
  for (const [x, y, w, h] of [[300, 96, 220, 9], [470, 74, 170, 7], [200, 124, 140, 6], [520, 128, 110, 5], [380, 140, 160, 4]] as const) {
    streak(ctx, r, x, y, w, h);
  }
  // the far shore: a low blue line of hills on the right, a village's lights
  ctx.fillStyle = '#4a3a6a';
  ctx.beginPath();
  ctx.moveTo(300, HZ);
  ctx.quadraticCurveTo(360, HZ - 14, 420, HZ - 8);
  ctx.quadraticCurveTo(470, HZ - 4, 500, HZ - 12);
  ctx.quadraticCurveTo(530, HZ - 18, W, HZ - 10);
  ctx.lineTo(W, HZ);
  ctx.closePath();
  ctx.fill();
  for (let k = 0; k < 7; k++) glowFast(ctx, 330 + r() * 220, HZ - 4 - r() * 5, 3, '#ffd890', 0.9);
  // the bay
  water(ctx, r, 0, W, HZ, H, {
    far: '#c87a7a',
    near: '#1a2a5a',
    deep: '#3a3a74',
    ripple: '#ffb880',
    ripples: 140,
    glitterX: 446,
    glitter: '#ffc070',
    glitterA: 0.75,
    glitterW: 110,
    sky: '#f0a080',
    skyA: 0.4,
    swells: 7,
    crest: '#ffb080',
    seed: 81,
  });
}

/** A long thin dusk cloud: violet body, lit gold-pink along its underside by the sun below the horizon. */
function streak(ctx: Ctx, r: R, x: number, y: number, w: number, h: number): void {
  for (let k = 0; k < 5; k++) {
    const cx = x + (r() - 0.5) * w * 0.5;
    const cw = w * (0.4 + r() * 0.4);
    const cy = y + (r() - 0.5) * h;
    ctx.fillStyle = rgba('#7a4a88', 0.55);
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffb88a', 0.75);
    ctx.beginPath();
    ctx.ellipse(cx + cw * 0.05, cy + h * 0.45, cw * 0.42, h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ——— the boats ———

/** A rowing boat seen from the side and a little above, its foot standing in it, oars shipped, its reflection. */
function boat(ctx: Ctx, b: (typeof BOATS)[number]): void {
  const { x, y, len } = b;
  const h = len * 0.2;
  const hull = (p: Path2D | CanvasPath) => {
    p.moveTo(x - len / 2, y - h);
    p.lineTo(x + len / 2, y - h * 1.15);
    p.quadraticCurveTo(x + len * 0.42, y + h * 0.1, x + len * 0.2, y + h * 0.2);
    p.lineTo(x - len * 0.3, y + h * 0.2);
    p.quadraticCurveTo(x - len * 0.46, y, x - len / 2, y - h);
    p.closePath();
  };
  // the reflection, broken
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#2a1a30';
  ctx.fillRect(x - len * 0.4, y + h * 0.3, len * 0.8, h * 0.6);
  ctx.restore();
  // the boat's inside (the far gunwale, the thwart) behind the foot
  ctx.fillStyle = '#5a3a2a';
  ctx.beginPath();
  ctx.ellipse(x, y - h * 1.05, len * 0.48, h * 0.45, -0.04, 0, Math.PI * 2);
  ctx.fill();
  // the foot standing in it
  const f = litFoot(b.id, STANCES.rest.pose, b.w, { leg: 34, light: DUSK });
  drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, x - len * 0.04, y - h * 1.1 - b.w * 0.3, b.w);
  // the hull: painted planks, a lit top strake
  solid(ctx, hull, { x: x - len / 2, y: y - h * 1.2, w: len, h: h * 1.4 }, 'wood', b.id === 'bob' ? '#d84a3a' : b.id === 'clara' ? '#3a8ab8' : '#e8c040', { line: Math.max(1.2, CARD_LINE * (len / 96)) });
  within(ctx, hull, () => {
    ctx.strokeStyle = rgba('#1a0a10', 0.35);
    ctx.lineWidth = 1;
    for (let k = 1; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(x - len / 2, y - h + (k * h * 1.1) / 3);
      ctx.lineTo(x + len / 2, y - h * 1.15 + (k * h * 1.2) / 3);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#ffb060', 0.35);
    ctx.fillRect(x - len / 2, y - h * 1.2, len, h * 0.3);
  });
  // an oar shipped along it
  ctx.strokeStyle = '#c8a070';
  ctx.lineWidth = Math.max(1.2, len * 0.03);
  ctx.beginPath();
  ctx.moveTo(x - len * 0.55, y - h * 1.5);
  ctx.lineTo(x + len * 0.4, y - h * 0.9);
  ctx.stroke();
  // the waterline's lit ripple
  ctx.strokeStyle = rgba('#ffc890', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.25, len * 0.55, h * 0.35, 0, 0, Math.PI);
  ctx.stroke();
}

// ——— the headland and the tower ———

function headland(ctx: Ctx, r: R): void {
  // the headland: dark rock stepping down to the sea, grass on its back, lit orange along its top
  const land = (p: Path2D | CanvasPath) => {
    p.moveTo(0, 150);
    p.quadraticCurveTo(60, 176, 120, 210);
    p.lineTo(200, 214);
    p.quadraticCurveTo(240, 220, 262, 246);
    p.lineTo(290, 270);
    p.lineTo(300, H);
    p.lineTo(0, H);
    p.closePath();
  };
  solid(ctx, land, { x: 0, y: 150, w: 300, h: H - 150 }, 'stone', '#3a3048', { line: CARD_LINE });
  within(ctx, land, () => {
    surface(ctx, r, { x: 0, y: 150, w: 300, h: H - 150 }, '#3a3048', { over: true, vary: 0.6, cells: 4, warm: '#6a4a5a', cool: '#1a1428', grain: 0.4, seed: 82 });
    // strata and cracks down the cliff face
    ctx.strokeStyle = rgba('#120c1a', 0.55);
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 9; k++) {
      const y0 = 214 + k * 10;
      ctx.beginPath();
      ctx.moveTo(150 + r() * 30, y0);
      ctx.lineTo(300, y0 + 14 + r() * 8);
      ctx.stroke();
    }
    // the grass cap
    ctx.fillStyle = '#3a5a3a';
    ctx.beginPath();
    ctx.moveTo(0, 150);
    ctx.quadraticCurveTo(60, 176, 120, 210);
    ctx.lineTo(200, 214);
    ctx.quadraticCurveTo(232, 218, 250, 232);
    ctx.lineTo(240, 238);
    ctx.quadraticCurveTo(180, 226, 120, 226);
    ctx.quadraticCurveTo(50, 210, 0, 196);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#ffb070', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 151);
    ctx.quadraticCurveTo(60, 177, 120, 211);
    ctx.lineTo(200, 215);
    ctx.stroke();
    // a dark foot to it all at the bottom
    const g = ctx.createLinearGradient(0, 230, 0, H);
    g.addColorStop(0, rgba('#0a0818', 0));
    g.addColorStop(1, rgba('#0a0818', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(0, 230, 300, 70);
  });
  // surf breaking at its foot: a soft lace of foam
  for (let k = 0; k < 14; k++) {
    const t = k / 13;
    glowFast(ctx, 266 + t * 40, 250 + t * 48, 6 + r() * 5, '#fff0e0', 0.35);
  }
  // the keeper's cottage, a warm window
  solid(ctx, (p) => p.rect(166, 192, 40, 22), { x: 166, y: 192, w: 40, h: 22 }, 'stone', '#e8dcd0', { line: CARD_LINE * 0.7 });
  solid(ctx, (p) => {
    p.moveTo(162, 193);
    p.lineTo(186, 178);
    p.lineTo(210, 193);
    p.closePath();
  }, { x: 162, y: 178, w: 48, h: 15 }, 'stone', '#5a3a4a', { line: CARD_LINE * 0.7 });
  ctx.fillStyle = '#ffd080';
  ctx.fillRect(176, 199, 8, 8);
  glowFast(ctx, 180, 203, 12, '#ffc060', 0.6);
}

function tower(ctx: Ctx, r: R): void {
  const { x, foot, top, hwFoot, hwTop } = TOWER;
  groundShadow(ctx, x + 14, foot, hwFoot * 1.4, 6, 0.6, '#0a0818');
  const body = (p: Path2D | CanvasPath) => {
    p.moveTo(x - hwFoot, foot);
    p.lineTo(x - hwTop, top);
    p.lineTo(x + hwTop, top);
    p.lineTo(x + hwFoot, foot);
    p.closePath();
  };
  solid(ctx, body, { x: x - hwFoot, y: top, w: hwFoot * 2, h: foot - top }, 'enamel', '#f0ece8', { line: CARD_LINE });
  within(ctx, body, () => {
    // red bands
    for (let k = 0; k < 2; k++) {
      const y0 = top + 16 + k * 44;
      ctx.fillStyle = '#d83a3a';
      ctx.fillRect(x - hwFoot, y0, hwFoot * 2, 24);
    }
    // round: the dusk on its right, indigo on its left
    const g = ctx.createLinearGradient(x - hwFoot, 0, x + hwFoot, 0);
    g.addColorStop(0, rgba('#2a2050', 0.6));
    g.addColorStop(0.55, rgba('#2a2050', 0.1));
    g.addColorStop(0.85, rgba('#ffb060', 0.2));
    g.addColorStop(1, rgba('#ff9a40', 0.45));
    ctx.fillStyle = g;
    ctx.fillRect(x - hwFoot, top, hwFoot * 2, foot - top);
    // windows
    for (const wy of [top + 28, top + 72]) {
      ctx.fillStyle = '#2a1a2a';
      ctx.fillRect(x - 3, wy, 6, 10);
    }
    ctx.fillStyle = '#ffd080';
    ctx.fillRect(x - 3, top + 94, 6, 9);
  });
  // the gallery: a ring of rail round the lantern's foot
  solid(ctx, (p) => p.rect(x - hwTop - 8, top - 4, (hwTop + 8) * 2, 7), { x: x - hwTop - 8, y: top - 4, w: (hwTop + 8) * 2, h: 7 }, 'iron', '#2a2430', { line: 1.4 });
  ctx.strokeStyle = '#1a1420';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - hwTop - 8, top - 14);
  ctx.lineTo(x + hwTop + 8, top - 14);
  for (let k = 0; k <= 8; k++) {
    const px = x - hwTop - 8 + (k * (hwTop + 8) * 2) / 8;
    ctx.moveTo(px, top - 14);
    ctx.lineTo(px, top - 4);
  }
  ctx.stroke();
  // the lantern: glazing bars round the wheel's glow, the dome and its vane
  glowFast(ctx, LAMP.x, LAMP.y, 70, '#ffe0a0', 0.45);
  glowFast(ctx, LAMP.x, LAMP.y, 30, '#fff4d0', 0.8);
  ctx.strokeStyle = '#1a1420';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 24, top - 54, 48, 50);
  // the cutter's handle and yoke, fixed: a red grip slanting down to the lantern floor, the fork up to the hub
  solid(ctx, (p) => {
    p.moveTo(LAMP.x - 3, LAMP.y);
    p.lineTo(LAMP.x + 3, LAMP.y);
    p.lineTo(LAMP.x + 16, top - 10);
    p.lineTo(LAMP.x + 9, top - 8);
    p.closePath();
  }, { x: LAMP.x - 3, y: LAMP.y, w: 19, h: top - 8 - LAMP.y }, 'chrome', '#b8c0cc', { line: 1.2 });
  solid(ctx, (p) => p.roundRect(LAMP.x + 10, top - 14, 22, 9, 4), { x: LAMP.x + 10, y: top - 14, w: 22, h: 9 }, 'plastic', '#d83a3a', { line: 1.2 });
  solid(ctx, (p) => {
    p.moveTo(x - 28, top - 54);
    p.quadraticCurveTo(x, top - 84, x + 28, top - 54);
    p.closePath();
  }, { x: x - 28, y: top - 78, w: 56, h: 24 }, 'iron', '#c83a3a', { line: CARD_LINE * 0.8 });
  ctx.strokeStyle = '#1a1420';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, top - 76);
  ctx.lineTo(x, top - 90);
  ctx.moveTo(x - 6, top - 86);
  ctx.lineTo(x + 8, top - 86);
  ctx.stroke();
  void r;
}

function scene(ctx: Ctx, r: R): void {
  bay(ctx, r);
  for (const b of [...BOATS].reverse()) boat(ctx, b);
  headland(ctx, r);
  tower(ctx, r);
}

// ——— the cutter ———

/** The lamp: a pizza cutter's wheel standing in the lantern, polished steel with a bevelled edge, its hub and rivets
 *  (they show it turn), its handle's yoke down to the floor, all blazing. */
function wheel(ctx: Ctx): void {
  const { x, y, r: rr } = LAMP;
  solid(ctx, (p) => p.arc(x, y, rr, 0, Math.PI * 2), { x: x - rr, y: y - rr, w: rr * 2, h: rr * 2 }, 'chrome', '#e8eef8', { line: 1.6 });
  ctx.strokeStyle = rgba('#ffffff', 0.95);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, rr - 2.4, 0, Math.PI * 2);
  ctx.stroke();
  // the bright bevel, a dark notch at two places so the turn reads
  ctx.strokeStyle = rgba('#5a6a8a', 0.8);
  ctx.lineWidth = 2;
  for (const a of [0.4, 0.4 + Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    ctx.lineTo(x + Math.cos(a) * (rr - 3), y + Math.sin(a) * (rr - 3));
    ctx.stroke();
  }
  solid(ctx, (p) => p.arc(x, y, 5, 0, Math.PI * 2), { x: x - 5, y: y - 5, w: 10, h: 10 }, 'chrome', '#c83a3a', { line: 1.2 });
  glowFast(ctx, x, y, rr * 1.6, '#fff8e0', 0.55);
}

export const CUTTER_CARD: CardSceneSpec = {
  id: 'cutter',
  frame: 'window',
  motion: 'idle',
  focus: { x: 250, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'bay', draw: (ctx, r) => scene(ctx, r) },
    { id: 'wheel', motion: 'sprite', box: { x: LAMP.x - 30, y: LAMP.y - 30, w: 60, h: 60 }, draw: (ctx) => wheel(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.04, { warm: '#ffb070', cool: '#5a5aa8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#0a0618', 0.6),
};

/** The beam at azimuth `phi` (0 at us, π/2 out to the right across the bay): a long wedge of light from the lamp, its
 *  far end dropping to the water, wider and brighter as it comes round at us. */
function beam(ctx: Ctx, phi: number, a: number): void {
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  const L = 620;
  const ex = LAMP.x + s * L;
  const ey = LAMP.y + (HZ + 26 - LAMP.y) * Math.abs(s);
  const half = 0.06 + 0.5 * Math.max(0, c) ** 4;
  const back = c < -0.1 ? 0.35 : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(LAMP.x, LAMP.y, ex, ey);
  g.addColorStop(0, rgba('#fff4d0', 0.85 * a * back));
  g.addColorStop(0.5, rgba('#ffe0a0', 0.35 * a * back));
  g.addColorStop(1, rgba('#ffd080', 0));
  ctx.fillStyle = g;
  const spread = L * half * (0.4 + Math.abs(s) * 0.6);
  ctx.beginPath();
  ctx.moveTo(LAMP.x, LAMP.y - 4);
  ctx.lineTo(ex, ey - spread * 0.6);
  ctx.lineTo(ex, ey + spread * 0.6);
  ctx.lineTo(LAMP.x, LAMP.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // facing us: the lamp blazes
  if (c > 0.6) glowFast(ctx, LAMP.x, LAMP.y, 40 + 120 * (c - 0.6), '#fff8e0', a * (c - 0.6) * 2.2);
}

registerCardScene(
  CUTTER_CARD,
  rareLive({
    loop: 6,
    at: 2.6,
    dur: 2.6,
    sprites: { wheel: 1 },
    setup(k) {
      const wh = k.sprite('wheel');
      wh.pivot = [LAMP.x, LAMP.y];
      let u0 = -1;
      // the beam comes round smoothly from rest (at us) and back
      const ease = (u: number) => u * u * (3 - 2 * u);
      return {
        beat(u) {
          u0 = u;
          // (two full turns to the beam's one: its notches are half a turn apart, so it ends as it began)
          wh.rotation = ease(u) * Math.PI * 4;
        },
        rest() {
          u0 = -1;
          wh.rotation = 0;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          const phi = ease(u) * Math.PI * 2;
          const a = Math.min(1, u * 6, (1 - u) * 6);
          beam(ctx, phi, a);
          // the glints: each boat and its foot flash as the beam passes over
          const s = Math.sin(phi);
          if (Math.cos(phi) > -0.1) {
            for (const b of BOATS) {
              const want = (b.x - LAMP.x) / 620;
              const d = Math.abs(s - want);
              if (d < 0.08) {
                const g = 1 - d / 0.08;
                glowFast(ctx, b.x, b.y - b.w * 0.6, b.w * 1.4, '#fff4d0', 0.8 * g * a);
                glowFast(ctx, b.x, b.y - b.w * 0.5, b.w * 0.4, '#ffffff', 0.9 * g * a);
              }
            }
          }
        },
      };
    },
  }),
);
