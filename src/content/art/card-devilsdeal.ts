// Devil's Deal's card (Legendary: full art, layered, tilting). Close up in the Devil's parlour (cardParlour.ts), lit
// from below by the fire: the Devil himself, horns curling up off his brow, slicked hair, a pointed beard, his face
// carved by the underlight (the undersides of his cheekbones, nose and brow lit orange, his eyes burning gold in deep
// sockets), grinning, in a velvet coat with a red cravat; the contract he offers hangs in the air beside him, "×2" at
// its head, the quill's signature still burning; and what it costs steps in on his other side, Magma Toes poised to
// stomp, wrapped in his red, tougher and quicker for the bargain (double damage; the feet have more health and move
// faster). Composed for the card's clear band (between its chips and its text): his horns, his face and the contract
// in it, his coat and the fire running down behind the text. Textured (texture.ts): his skin's pores wrapped round
// his head and lit as bumps by the fire below, the coat's wool twill with its folds and velvet lapels, the horns'
// ridged stone, the contract's parchment fibre. Far to near: the wall (depth 1), the Devil (a sprite: he breathes), his eyes (a sprite of light: they
// blink and burn), Magma Toes (depth 0.3), the contract and the quill (a sprite: it floats), the hellfire at the foot
// of the card (depth 0.1).
//
// Motion: the fire flickers, and its light flickers up over him (a glow from below that swells and dips); he breathes
// slowly, his head tilting into the deal; every few seconds his eyes narrow and flare; the contract floats and sways
// on the heat, its signature pulsing; embers rise through it all.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { type Box, type PathFn, type R, SPLIT, glowAt, glowFast, rim, solid, within } from '../../art/scene/kit';
import { type Form, sculpt } from '../../art/scene/sculpt';
import { flameShape } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { bump, texture as tex } from '../../art/scene/texture';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt } from './cardBits';
import { H, W, contract, parlour, quill, scaledAt } from './cardParlour';
import { warmSide } from './cardShop';

/** The Devil, drawn in his own units (his face's middle at 0, 0, the face about 100 across), at DEVIL, K times big. */
const DEVIL = { x: 282, y: 180 };
const K = 1.45;
const DEAL = { x: 104, y: 178, w: 118, h: 150, rot: -0.12 };
const LAVA = { x: 462, y: 250, w: 140 };
const RED = '#ff3a1a';
const FIRE = '#ff8a3a';
const SKIN = '#3a0a0e';

const ear = (sd: 1 | -1): PathFn => (c) => {
  c.beginPath();
  c.moveTo(sd * 44, -18);
  c.bezierCurveTo(sd * 60, -26, sd * 70, -40, sd * 76, -52);
  c.bezierCurveTo(sd * 70, -28, sd * 62, -6, sd * 44, 8);
  c.closePath();
};
const horn = (sd: 1 | -1): PathFn => (c) => {
  c.beginPath();
  c.moveTo(sd * 40, -50);
  c.bezierCurveTo(sd * 76, -62, sd * 94, -92, sd * 86, -130);
  c.bezierCurveTo(sd * 82, -104, sd * 64, -84, sd * 26, -62);
  c.closePath();
};
const coat: PathFn = (c) => {
  c.beginPath();
  c.moveTo(-24, 56);
  c.bezierCurveTo(-60, 70, -116, 76, -146, 94);
  c.bezierCurveTo(-178, 112, -194, 150, -198, 200);
  c.lineTo(-226, 340);
  c.lineTo(226, 340);
  c.lineTo(198, 200);
  c.bezierCurveTo(194, 150, 178, 112, 146, 94);
  c.bezierCurveTo(116, 76, 60, 70, 24, 56);
  c.closePath();
};

/** The underlight: the fire below him, warm on everything's lower side, falling off upwards. */
function underlight(ctx: Ctx, y0: number, y1: number, a: number): void {
  const g = ctx.createLinearGradient(0, y1, 0, y0);
  g.addColorStop(0, rgba(FIRE, a));
  g.addColorStop(0.55, rgba(FIRE, a * 0.25));
  g.addColorStop(1, rgba('#1a0204', a * 0.9));
  ctx.fillStyle = g;
  ctx.fillRect(-220, y0, 440, y1 - y0);
}

/** His head as one carved form (sculpt.ts), in card units: the skull and the long jaw, the cheekbones and a hooked
 *  nose, a brow ridge over deep sockets, a cut for the grin, a pointed chin, the slicked hair; lit from below by the
 *  fire (a point under his chin, warm and strong), a cold rim off the top left behind him, a dim red ambient. Made once
 *  (the eyes and the grin are drawn over it). */
let carvedHead: { canvas: HTMLCanvasElement; box: Box } | null = null;
function head(): { canvas: HTMLCanvasElement; box: Box } {
  if (carvedHead) return carvedHead;
  // (metres: the head about 0.21 across; k card units a metre, so the sockets land where the eyes are drawn: ±19 devil units × K)
  const k = 651;
  const v0 = 0.23;
  const forms: Form[] = [
    { a: [0, 0.3], r: 0.1, ry: 0.088, w: -0.012 },
    { a: [0, 0.235], r: 0.094, ry: 0.1, w: 0, blend: 0.03 },
    { a: [0, 0.14], r: 0.068, ry: 0.062, w: 0.012, blend: 0.035 },
    { a: [0, 0.088], r: 0.028, ry: 0.026, w: 0.052, blend: 0.025, prof: 0.6 },
    { a: [-0.058, 0.212], r: 0.03, ry: 0.021, w: 0.048, blend: 0.025 },
    { a: [0.058, 0.212], r: 0.03, ry: 0.021, w: 0.048, blend: 0.025 },
    { a: [-0.074, 0.281], b: [0.074, 0.281], r: 0.017, w: 0.066, blend: 0.02 },
    { a: [0, 0.272], b: [0, 0.196], r: 0.01, r1: 0.019, w: 0.082, w1: 0.106, blend: 0.016 },
    { a: [-0.042, 0.257], r: 0.026, ry: 0.016, w: 0.074, cut: 0.024 },
    { a: [0.042, 0.257], r: 0.026, ry: 0.016, w: 0.074, cut: 0.024 },
    { a: [0, 0.146], r: 0.046, ry: 0.009, w: 0.078, cut: 0.012 },
    { a: [0, 0.335], r: 0.103, ry: 0.066, w: 0.004, mat: 'hair', blend: 0.012 },
  ];
  const ox = DEVIL.x;
  const oy = DEVIL.y + v0 * k;
  carvedHead = sculpt(forms, {
    k,
    x: ox,
    y: oy,
    lamps: [
      { at: [ox + 20, oy + 40, 160], col: [1.25, 0.56, 0.26], reach: 300, wrap: 0.2 },
      { dir: [-0.7, -0.6, -0.35], col: [0.34, 0.22, 0.5], wrap: 0.05 },
      { dir: [0.2, 0.9, 0.5], col: [0.3, 0.08, 0.04], wrap: 0.4 },
    ],
    ambient: [0.05, 0.012, 0.02],
    stone: [0.5, 0.13, 0.12],
    seed: 41,
    ink: 0.6,
    ao: 1.1,
    grain: 0.15,
    pits: 0,
    sheen: 0.18,
  });
  return carvedHead;
}

/** The Devil (his own units): the coat and cravat, the neck, the ears, the face carved by the fire's light, the hair,
 *  the brows and sockets, the nose, the grin and its teeth, the beard, the horns. His eyes are their own sprite. */
function devil(ctx: Ctx): void {
  // the velvet coat and its lapels, the shirt's V and the red cravat
  solid(ctx, coat, { x: -220, y: 60, w: 440, h: 280 }, 'plush', '#2a0a12', { line: 2, depth: 0, ink: '#0a0204' });
  within(ctx, coat, () => {
    texture(ctx, 'fleece', { x: -200, y: 60, w: 400, h: 200 }, 0.3, 0.9);
    // the shirt and cravat in the V of the lapels
    ctx.fillStyle = '#e8dccc';
    ctx.beginPath();
    ctx.moveTo(-24, 62);
    ctx.lineTo(24, 62);
    ctx.lineTo(0, 150);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b01828';
    ctx.beginPath();
    ctx.moveTo(-14, 66);
    ctx.quadraticCurveTo(0, 74, 14, 66);
    ctx.lineTo(8, 120);
    ctx.quadraticCurveTo(0, 130, -8, 120);
    ctx.closePath();
    ctx.fill();
    // the lapels' edges, satin, catching the fire
    ctx.strokeStyle = rgba('#ff9a6a', 0.45);
    ctx.lineWidth = 2;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sd * 24, 62);
      ctx.lineTo(sd * 6, 170);
      ctx.stroke();
    }
    // the cloth: a wool twill, its weave catching the fire from below, and its folds: the shoulders' drag down to the
    // lapels, creases fanning from the buttoned waist, each a shadowed trough with a lit ridge beside it
    const cb = { x: -220, y: 60, w: 440, h: 280 };
    const all = (m: Ctx) => {
      coat(m);
      m.fill();
    };
    tex(ctx, 'wool', all, cb, { alpha: 0.55, scale: 46 });
    bump(ctx, 'wool', all, cb, { alpha: 0.4, scale: 46, light: [0, 1], depth: 1.2 });
    for (const sd of [-1, 1]) {
      for (const [x0, y0, x1, y1, cx, cy] of [
        [70, 84, 104, 300, 112, 170],
        [146, 100, 176, 300, 186, 190],
        [40, 150, 58, 320, 38, 230],
      ] as const) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = rgba('#050002', 0.4);
        ctx.lineWidth = 9;
        ctx.filter = 'blur(4px)';
        ctx.beginPath();
        ctx.moveTo(sd * x0, y0);
        ctx.quadraticCurveTo(sd * cx, cy, sd * x1, y1);
        ctx.stroke();
        ctx.strokeStyle = rgba('#ff8a4a', 0.16);
        ctx.lineWidth = 4;
        ctx.filter = 'blur(2.5px)';
        ctx.beginPath();
        ctx.moveTo(sd * (x0 + 6), y0 + 2);
        ctx.quadraticCurveTo(sd * (cx + 7), cy, sd * (x1 + 6), y1);
        ctx.stroke();
      }
    }
    ctx.filter = 'none';
    // the lapels: velvet, their pile breaking the light along the roll
    const lapel = (sd: number) => (m: Ctx) => {
      m.beginPath();
      m.moveTo(sd * 24, 62);
      m.lineTo(sd * 70, 80);
      m.lineTo(sd * 46, 120);
      m.lineTo(sd * 58, 132);
      m.lineTo(sd * 8, 176);
      m.closePath();
      m.fill();
    };
    for (const sd of [-1, 1]) {
      ctx.fillStyle = rgba('#14030a', 0.55);
      lapel(sd)(ctx);
      tex(ctx, 'velvet', lapel(sd), cb, { alpha: 0.6, scale: 60 });
    }
    underlight(ctx, 60, 340, 0.55);
  });
  rim(ctx, coat, 0.85, 6, '#ff7a3a');
  // the neck, in his own shadow under the jaw
  const neck: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-22, 40);
    c.lineTo(-24, 72);
    c.lineTo(24, 72);
    c.lineTo(22, 40);
    c.closePath();
  };
  solid(ctx, neck, { x: -24, y: 40, w: 48, h: 32 }, 'skin', mix(SKIN, '#000000', 0.35), { line: 1.6, depth: 0, ink: '#1a0204' });
  // the ears behind the face
  for (const sd of [-1, 1] as const) {
    solid(ctx, ear(sd), { x: Math.min(sd * 44, sd * 76), y: -52, w: 32, h: 60 }, 'skin', SKIN, { line: 1.8, depth: 0, ink: '#1a0204' });
    within(ctx, ear(sd), () => underlight(ctx, -60, 10, 0.4));
  }
  // the head: one modelled form (sculpt.ts: a height field lit pixel by pixel), crimson skin lit from below by the
  // fire, a cold rim from behind; then the skin's pores over it, his brows and his grin
  const hd = head();
  const hx = (hd.box.x - DEVIL.x) / K;
  const hy = (hd.box.y - DEVIL.y) / K;
  ctx.drawImage(hd.canvas, hx, hy, hd.box.w / K, hd.box.h / K);
  const hb = { x: hx, y: hy, w: hd.box.w / K, h: hd.box.h / K };
  const skinMask = (m: Ctx) => m.drawImage(hd.canvas, hx, hy, hb.w, hb.h);
  tex(ctx, 'skin', skinMask, hb, { form: 'sphere', alpha: 0.4, scale: 60, blend: 'soft-light' });
  bump(ctx, 'skin', skinMask, hb, { alpha: 0.35, scale: 60, light: [0, 1], depth: 1, blend: 'soft-light' });
  // the brows: thick, arched up and out, wicked, lit on their undersides
  ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    ctx.strokeStyle = rgba('#0a0204', 0.9);
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(sd * 6, -21);
    ctx.quadraticCurveTo(sd * 20, -26, sd * 38, -38);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff8a4a', 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sd * 7, -18.5);
    ctx.quadraticCurveTo(sd * 20, -23, sd * 37, -35);
    ctx.stroke();
  }
  // the grin: the mouth's dark, a row of teeth lit from below, the lower lip catching the fire
  const grin: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-27, 36);
    c.quadraticCurveTo(0, 44, 27, 36);
    c.quadraticCurveTo(0, 58, -27, 36);
    c.closePath();
  };
  ctx.fillStyle = '#120104';
  grin(ctx);
  ctx.fill();
  within(ctx, grin, () => {
    for (let i = 0; i < 11; i++) {
      const x = -23 + i * 4.4;
      const g = ctx.createLinearGradient(0, 37, 0, 44);
      g.addColorStop(0, '#8a6a58');
      g.addColorStop(1, '#ffe6c8');
      ctx.fillStyle = g;
      ctx.fillRect(x, 37 + Math.abs(x) * 0.07, 3.6, 5.4 - Math.abs(x) * 0.09);
    }
    glowAt(ctx, 0, 56, 20, FIRE, 0.25, 0.5);
  });
  ctx.strokeStyle = rgba('#ffb080', 0.65);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-22, 44);
  ctx.quadraticCurveTo(0, 58, 22, 44);
  ctx.stroke();
  // the beard: a sharp black point off the chin, strands lit at their tips
  const beard: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-14, 56);
    c.quadraticCurveTo(0, 64, 14, 56);
    c.quadraticCurveTo(10, 80, 0, 104);
    c.quadraticCurveTo(-10, 80, -14, 56);
    c.closePath();
  };
  solid(ctx, beard, { x: -14, y: 56, w: 28, h: 48 }, 'fur', '#140406', { line: 1.4, depth: 0, ink: '#000000' });
  within(ctx, beard, () => underlight(ctx, 56, 106, 0.45));
  // the horns: ridged, dark at the root to bone at the tips, the fire on their undersides, a cold rim along the top
  for (const sd of [-1, 1] as const) {
    const hb = { x: Math.min(sd * 26, sd * 94), y: -132, w: 70, h: 84 };
    solid(ctx, horn(sd), hb, 'stone', '#3a2420', { line: 1.8, depth: 0, ink: '#0a0204' });
    within(ctx, horn(sd), () => {
      const g = ctx.createLinearGradient(sd * 30, -56, sd * 86, -130);
      g.addColorStop(0, rgba('#0a0204', 0.5));
      g.addColorStop(1, rgba('#e8d4b0', 0.55));
      ctx.fillStyle = g;
      ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
      // the ridges round it
      ctx.strokeStyle = rgba('#0a0204', 0.45);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 9; i++) {
        const t = i / 9;
        const px = sd * (40 + 46 * t);
        const py = -52 - 70 * t * t;
        ctx.beginPath();
        ctx.arc(px, py, 12 - t * 8, sd > 0 ? 2.2 : -0.9, sd > 0 ? 4.6 : 1.4);
        ctx.stroke();
      }
      glowAt(ctx, sd * 50, -58, 22, FIRE, 0.4, 0.6);
      const all = (m: Ctx) => {
        horn(sd)(m);
        m.fill();
      };
      bump(ctx, 'stone', all, hb, { alpha: 0.45, scale: 60, light: [0, 1] });
    });
    rim(ctx, horn(sd), 0.4, 2.4, '#ffd0a0');
  }
}

/** The fire at the foot of the card: a bed of coals glowing along the bottom, and tongues of flame of every size over
 *  it, soft-edged (painted blurred, the way the stage fires are), a white-yellow heart in the near ones. */
function hellfire(ctx: Ctx, r: R): void {
  glowAt(ctx, W / 2, H + 20, 360, '#ff5a1a', 0.55, 0.45);
  ctx.save();
  // the coals
  for (let i = 0; i < 40; i++) {
    const x = -20 + r() * (W + 40);
    const y = H - 6 + r() * 18;
    const s = 8 + r() * 14;
    const g = ctx.createRadialGradient(x, y - s * 0.3, 0, x, y, s);
    g.addColorStop(0, mix('#fff0a0', '#ff9a2a', r()));
    g.addColorStop(0.55, '#d8400c');
    g.addColorStop(1, rgba('#3a0802', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the flames: far ones low and soft, near ones tall with a hot heart
  for (const [n, hMin, hMax, blur, cols] of [
    [12, 60, 110, 7, ['#8a1a0a', '#d8401a', '#ff8a2a']],
    [10, 90, 170, 4.5, ['#c8301a', '#ff7a1c', '#ffd060']],
    [7, 110, 190, 2.5, ['#ff6a1a', '#ffb03a', '#fff4c8']],
  ] as const) {
    ctx.filter = `blur(${blur}px)`;
    for (let i = 0; i < n; i++) {
      const x = -10 + ((i + r()) / n) * (W + 20);
      flameShape(ctx, x, H + 4, 34 + r() * 40, hMin + r() * (hMax - hMin), [...cols] as [string, string, string], (r() - 0.5) * 0.35);
    }
  }
  ctx.restore();
}

/** His eyes: gold fire in the sockets, `open` how wide (0 shut … 1). */
function eyes(ctx: Ctx, open: number): void {
  for (const sd of [-1, 1]) {
    const ex = sd * 19;
    const ey = -13;
    glowAt(ctx, ex, ey, 20, '#ff5a1a', 0.55 * open);
    ctx.fillStyle = rgba('#ffcf3a', 0.95);
    ctx.beginPath();
    ctx.moveTo(ex - sd * 10, ey - 2);
    ctx.quadraticCurveTo(ex, ey - 6 * open, ex + sd * 9, ey + 2);
    ctx.quadraticCurveTo(ex, ey + 4 * open, ex - sd * 10, ey - 2);
    ctx.fill();
    ctx.fillStyle = rgba('#1a0204', 0.9);
    ctx.beginPath();
    ctx.ellipse(ex, ey - 0.5, 1.4, 3.6 * open, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const DEVILS_DEAL_CARD: CardSceneSpec = {
  id: 'devilsdeal',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 270, y: 182, r: 98 },
  textures: ['skin', 'wool', 'velvet', 'paper', 'stone'],
  budget: 5.5 * 1048576,
  layers: [
    {
      // the parlour's wall in the dark, the fire's glow climbing it from below
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [DEVIL.x, 330], glow: '#ff5a2a', glowA: 0.3, rail: null });
        glowAt(ctx, W / 2, H + 60, 460, RED, 0.45, 0.6);
        // (the fire's glow on the wall behind his shoulders: his silhouette stands off it)
        glowAt(ctx, DEVIL.x, DEVIL.y + 150, 280, '#ff5a2a', 0.35, 0.55);
      },
    },
    {
      // the Devil (a sprite: he breathes, leans into the deal)
      id: 'devil',
      depth: 0.7,
      motion: 'sprite',
      box: { x: DEVIL.x - 330, y: DEVIL.y - 132 * K - 10, w: 660, h: H + 24 - (DEVIL.y - 132 * K - 10) },
      draw(ctx) {
        scaledAt(ctx, 0, 0, 1, () => {
          ctx.translate(DEVIL.x, DEVIL.y);
          ctx.scale(K, K);
          devil(ctx);
        });
      },
    },
    {
      // his eyes (a sprite of light: they burn, narrow and flare)
      id: 'eyes',
      depth: 0.68,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: DEVIL.x - 70, y: DEVIL.y - 70, w: 140, h: 80 },
      draw(ctx) {
        ctx.translate(DEVIL.x, DEVIL.y);
        ctx.scale(K, K);
        eyes(ctx, 1);
      },
    },
    {
      // Magma Toes, made tougher and quicker by the deal: poised to stomp, wrapped in the Devil's red
      id: 'lava',
      depth: 0.3,
      box: { x: LAVA.x - 140, y: -24, w: 290, h: LAVA.y + 40 },
      draw(ctx) {
        footIn(ctx, 'lava', { ...STANCES.poised, lift: 10, tilt: -0.08 }, LAVA.x, LAVA.y, LAVA.w, (c) => {
          warmSide(c, LAVA.x - 60, LAVA.y - 20, 110, 90, '#ffb070', 0.5);
          warmSide(c, LAVA.x + 70, LAVA.y - 120, 80, 140, '#120206', 0.4);
        }, { leg: 300, rim: { from: [-0.4, 1], col: '#ffa060', a: 0.85, w: 6 }, glow: { col: RED, a: 0.55, r: 18 } });
        jolt(ctx, LAVA.x + 86, LAVA.y - 140, 20, -0.15, 3, '#ff9a6a');
      },
    },
    {
      // the contract hanging in the air beside him, just signed, and the quill (a sprite: it floats on the heat)
      id: 'deal',
      depth: 0.2,
      motion: 'sprite',
      box: { x: DEAL.x - 110, y: DEAL.y - 120, w: 240, h: 250 },
      draw(ctx, r) {
        glowAt(ctx, DEAL.x, DEAL.y, 120, '#ffb060', 0.25);
        contract(ctx, r, DEAL.x, DEAL.y, DEAL.w, DEAL.h, DEAL.rot, { title: '×2', burn: 1, sig: '#ff4a1a' });
        quill(ctx, DEAL.x + 6, DEAL.y + 56, 100, -1.15, '#1a1014', RED);
      },
    },
    {
      // the hellfire at the foot of the card: coals and flames
      id: 'fire',
      depth: 0.1,
      motion: 'sprite',
      box: { x: -24, y: H - 200, w: W + 48, h: 224 },
      draw(ctx, r) {
        hellfire(ctx, r);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffb090', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#5a1a3a', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.55, '#08020a', 0.45),
};

/** Seconds between his eyes narrowing and flaring. */
const BLINK = 4.2;

registerCardScene(DEVILS_DEAL_CARD, (k) => {
  const dv = k.sprite('devil');
  const ey = k.sprite('eyes');
  const deal = k.sprite('deal');
  const fire = k.sprite('fire');
  fire.pivot = [W / 2, H + 10];
  dv.pivot = [DEVIL.x, H];
  ey.pivot = [DEVIL.x, H];
  deal.pivot = [DEAL.x, DEAL.y];
  const fx = liveAll(
    embersLive({ x: W / 2, y: H - 20, w: W, h: 420, n: 26, wind: 6 }),
    embersLive({ x: LAVA.x, y: LAVA.y - 40, w: 120, h: 220, n: 10, col: RED }),
    twinkles({ x: DEAL.x - 20, y: DEAL.y + 56, rx: 50, ry: 12, every: [0.25, 0.5], size: [3, 6], col: '#ffd0a0' }),
  );
  let flick = 0;
  return {
    update(dt, t) {
      fx.update(dt, k.calm);
      // the fire's flicker (a few sines at odd rates, never repeating the same beat)
      flick = Math.sin(t * 7.3) * 0.4 + Math.sin(t * 11.9 + 1.3) * 0.3 + Math.sin(t * 2.1) * 0.3;
      if (k.calm) return;
      // the flames: their bed heaves with the flicker (tall on a gust, squat between), swaying a little
      fire.scaleY = 1 + flick * 0.06;
      fire.scaleX = 1 - flick * 0.012;
      fire.rotation = Math.sin(t * 1.7) * 0.008;
      // breathing, and leaning in a little on each breath
      const b = Math.sin(t * 0.9);
      dv.scaleX = 1 + b * 0.008;
      dv.scaleY = 1 + b * 0.014;
      dv.rotation = Math.sin(t * 0.45) * 0.028;
      ey.scaleX = dv.scaleX;
      ey.scaleY = dv.scaleY;
      ey.rotation = dv.rotation;
      // the eyes: steady, then a narrowing (eased in), a flare, back
      const u = (t % BLINK) / BLINK;
      const narrow = u > 0.82 ? Math.sin(((u - 0.82) / 0.18) * Math.PI) : 0;
      ey.alpha = 0.85 - narrow * 0.5 + Math.max(0, flick) * 0.1 + (u > 0.95 ? 0.15 : 0);
      // the contract floats and sways on the heat
      deal.y = Math.sin(t * 1.1) * 5 + Math.sin(t * 2.7) * 1.2;
      deal.rotation = Math.sin(t * 0.7) * 0.03;
    },
    draw(ctx, t) {
      // the fire's light flickering up over him and the wall
      glowFast(ctx, W / 2, H - 40, 420, '#ff6a2a', 0.1 + flick * 0.04);
      glowFast(ctx, DEVIL.x, DEVIL.y + 120, 200, '#ff8a3a', 0.06 + Math.max(0, flick) * 0.05);
      fx.draw(ctx, t);
    },
  };
});
