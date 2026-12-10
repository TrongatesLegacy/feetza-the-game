// Devil's Deal's card (Legendary: full art, layered, tilting). Close up in the Devil's parlour (cardParlour.ts), lit
// from below by the fire: the Devil himself, horns curling up off his brow, slicked hair, a pointed beard, his face
// carved by the underlight (the undersides of his cheekbones, nose and brow lit orange, his eyes burning gold in deep
// sockets), grinning, in a velvet coat with a red cravat; the contract he offers hangs in the air beside him, "×2" at
// its head, the quill's signature still burning; and what it costs steps in on his other side, Magma Toes poised to
// stomp, wrapped in his red, tougher and quicker for the bargain (double damage; the feet have more health and move
// faster). Far to near: the wall (depth 1), the Devil (a sprite: he breathes), his eyes (a sprite of light: they
// blink and burn), Magma Toes (depth 0.3), the contract and the quill (a sprite: it floats), the hellfire at the foot
// of the card (depth 0.1).
//
// Motion: the fire flickers, and its light flickers up over him (a glow from below that swells and dips); he breathes
// slowly, his head tilting into the deal; every few seconds his eyes narrow and flare; the contract floats and sways
// on the heat, its signature pulsing; embers rise through it all.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { type PathFn, type R, SPLIT, glowAt, glowFast, rim, solid, within } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { flameShape } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt } from './cardBits';
import { H, W, contract, parlour, quill, scaledAt } from './cardParlour';
import { warmSide } from './cardShop';

/** The Devil, drawn in his own units (his face's middle at 0, 0, the face about 100 across), at DEVIL, K times big. */
const DEVIL = { x: 280, y: 236 };
const K = 1.62;
const DEAL = { x: 112, y: 250, w: 122, h: 154, rot: -0.12 };
const LAVA = { x: 438, y: 316, w: 152 };
const RED = '#ff3a1a';
const FIRE = '#ff8a3a';
const SKIN = '#3a0a0e';

const face: PathFn = (c) => {
  c.beginPath();
  c.moveTo(0, -64);
  c.bezierCurveTo(30, -66, 46, -48, 47, -24);
  c.bezierCurveTo(49, 0, 44, 22, 30, 42);
  c.bezierCurveTo(20, 56, 8, 66, 0, 70);
  c.bezierCurveTo(-8, 66, -20, 56, -30, 42);
  c.bezierCurveTo(-44, 22, -49, 0, -47, -24);
  c.bezierCurveTo(-46, -48, -30, -66, 0, -64);
  c.closePath();
};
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
  c.moveTo(-26, 60);
  c.bezierCurveTo(-60, 78, -130, 90, -170, 130);
  c.lineTo(-200, 260);
  c.lineTo(200, 260);
  c.lineTo(170, 130);
  c.bezierCurveTo(130, 90, 60, 78, 26, 60);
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

/** The Devil (his own units): the coat and cravat, the neck, the ears, the face carved by the fire's light, the hair,
 *  the brows and sockets, the nose, the grin and its teeth, the beard, the horns. His eyes are their own sprite. */
function devil(ctx: Ctx, r: R): void {
  // the velvet coat and its lapels, the shirt's V and the red cravat
  solid(ctx, coat, { x: -200, y: 60, w: 400, h: 200 }, 'plush', '#2a0a12', { line: 2, depth: 0, ink: '#0a0204' });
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
    underlight(ctx, 60, 260, 0.55);
  });
  rim(ctx, coat, 0.5, 4, '#ff7a3a');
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
  // the face: crimson skin, lit from below
  const fb = { x: -50, y: -66, w: 100, h: 140 };
  solid(ctx, face, fb, 'skin', SKIN, { line: 2, depth: 0, ink: '#1a0204' });
  within(ctx, face, () => {
    surface(ctx, r, fb, SKIN, { over: true, vary: 0.12, cells: 10, mottle: 0.12, strokes: 0, grain: 0.18, grainKind: 'pores' });
    // the fire's light from below: the jaw, the undersides of the cheekbones and the nose lit, the brow in shadow
    underlight(ctx, -66, 74, 0.62);
    for (const sd of [-1, 1]) {
      // the cheekbones: a lit underside, a hollow below
      glowAt(ctx, sd * 30, 10, 16, FIRE, 0.22, 0.45);
      ctx.fillStyle = rgba('#0a0204', 0.3);
      ctx.beginPath();
      ctx.ellipse(sd * 28, 24, 12, 7, sd * -0.4, 0, Math.PI * 2);
      ctx.fill();
      // the sockets, deep under the brow
      const sg = ctx.createRadialGradient(sd * 19, -14, 0, sd * 19, -14, 16);
      sg.addColorStop(0, rgba('#0a0204', 0.85));
      sg.addColorStop(1, rgba('#0a0204', 0));
      ctx.fillStyle = sg;
      ctx.fillRect(sd * 19 - 16, -30, 32, 32);
    }
    // the hair: slicked back, a widow's peak, a sheen along it
    ctx.fillStyle = '#120406';
    ctx.beginPath();
    ctx.moveTo(-50, -30);
    ctx.bezierCurveTo(-40, -40, -14, -42, 0, -30);
    ctx.bezierCurveTo(14, -42, 40, -40, 50, -30);
    ctx.lineTo(50, -70);
    ctx.lineTo(-50, -70);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#8a4a5a', 0.14);
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(-36 + i * 9, -38 + Math.abs(i - 4) * 1.2);
      ctx.quadraticCurveTo(-34 + i * 9, -54, -30 + i * 8, -66);
      ctx.stroke();
    }
    // the brows: thick, arched up and out, wicked
    ctx.strokeStyle = '#120406';
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sd * 6, -20);
      ctx.quadraticCurveTo(sd * 20, -24, sd * 36, -36);
      ctx.stroke();
    }
    // the nose: hooked, its bridge in shadow, its underside and nostrils' rims lit from below
    ctx.fillStyle = rgba('#1a0204', 0.4);
    ctx.beginPath();
    ctx.moveTo(-3, -16);
    ctx.quadraticCurveTo(-8, 4, -6, 14);
    ctx.lineTo(6, 14);
    ctx.quadraticCurveTo(8, 4, 3, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#ffb070', 0.55);
    ctx.beginPath();
    ctx.ellipse(0, 17, 9, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a0406';
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sd * 4.5, 16, 2.6, 1.4, sd * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // the grin: the mouth dark, a row of white teeth, the lips lit from below
    const grin: PathFn = (c) => {
      c.beginPath();
      c.moveTo(-26, 30);
      c.quadraticCurveTo(0, 38, 26, 30);
      c.quadraticCurveTo(0, 54, -26, 30);
      c.closePath();
    };
    ctx.fillStyle = '#1a0204';
    grin(ctx);
    ctx.fill();
    within(ctx, grin, () => {
      ctx.fillStyle = '#f4ead8';
      for (let i = 0; i < 10; i++) {
        const x = -21 + i * 4.6;
        ctx.fillRect(x, 31 + Math.abs(x) * 0.06, 3.8, 5.5 - Math.abs(x) * 0.08);
      }
      ctx.fillStyle = rgba('#000000', 0.35);
      ctx.fillRect(-26, 30, 52, 2.4);
    });
    ctx.strokeStyle = rgba('#ffb080', 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-22, 38);
    ctx.quadraticCurveTo(0, 54, 22, 38);
    ctx.stroke();
    texture(ctx, 'pores', fb, 0.2, 0.6);
  });
  rim(ctx, face, 0.45, 3, '#ff8a4a');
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
    [12, 60, 110, 4, ['#8a1a0a', '#d8401a', '#ff8a2a']],
    [10, 90, 170, 2.5, ['#c8301a', '#ff7a1c', '#ffd060']],
    [7, 110, 190, 1.2, ['#ff6a1a', '#ffb03a', '#fff4c8']],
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
  focus: { x: 290, y: 230, r: 150 },
  budget: 5.5 * 1048576,
  layers: [
    {
      // the parlour's wall in the dark, the fire's glow climbing it from below
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [DEVIL.x, 330], glow: '#ff5a2a', glowA: 0.3, rail: 30 });
        glowAt(ctx, W / 2, H + 60, 460, RED, 0.45, 0.6);
      },
    },
    {
      // the Devil (a sprite: he breathes, leans into the deal)
      id: 'devil',
      depth: 0.7,
      motion: 'sprite',
      box: { x: DEVIL.x - 330, y: DEVIL.y - 132 * K - 10, w: 660, h: H + 24 - (DEVIL.y - 132 * K - 10) },
      draw(ctx, r) {
        scaledAt(ctx, 0, 0, 1, () => {
          ctx.translate(DEVIL.x, DEVIL.y);
          ctx.scale(K, K);
          devil(ctx, r);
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
      // breathing, and leaning in a little on each breath
      const b = Math.sin(t * 0.9);
      dv.scaleX = 1 + b * 0.008;
      dv.scaleY = 1 + b * 0.014;
      dv.rotation = Math.sin(t * 0.45) * 0.012;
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
