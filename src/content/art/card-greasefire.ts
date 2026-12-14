// Grease Fire's card (Rare: a still and one idle beat; the Rare gate, GF3, the fryer). Inside a chip shop's deep
// fryer, down among the chips in their wire basket, looking up through bubbling golden oil: fat golden chips lean
// up past us like tree trunks, beads of bubbles streaming off them and big bubbles wobbling up towards the surface,
// a bright rippling ceiling of oil. Up through it, wobbling, the fryer's steel rim and Tattoo Tony standing on it
// peering in, the shop's white tiles behind. Every few seconds the oil boils up: a rush of big bubbles, the surface
// flares orange (a lick of fire along the rim) and the foot jumps back.
//
// Far to near: the oil and the world above the surface (painted once, wobbled through the ripples), the chips and
// the basket (painted once); the foot (a sprite that jumps). Live: the beat (the boil and the flare).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The oil's surface (seen from under it): its line across the picture. */
const SY = 146;
/** The foot on the fryer's rim above it. */
const FOOT = { id: 'tony', x: 300, y: 98, w: 86 };

/** The shop's strip light from above, through the hot air; the oil's gold coming up from under. */
const SHOP: FootLight = {
  key: { from: [-0.3, -1], lit: '#fffaf0', shade: '#b8a8a0' },
  wash: '#fff6ea',
  bounce: { col: '#ffb040', a: 0.55, h: 0.45 },
  rims: [{ from: [0.8, -0.4], col: '#fff2d0', a: 0.6, w: 2 }],
};

// ——— above the surface ———

/** The fryer's steel wall and rim, the white tiles behind (painted upright, wobbled through the surface). */
function above(ctx: Ctx, r: R): void {
  // the tiles: white glazed squares with grey grout, a green band, a sheen from the strip light
  ctx.fillStyle = '#dcdcd0';
  ctx.fillRect(0, 0, W, 94);
  ctx.strokeStyle = rgba('#6a6a60', 0.8);
  ctx.lineWidth = 1.6;
  for (let x = 0; x <= W; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 94);
    ctx.stroke();
  }
  for (let y = 12; y <= 94; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a8a5a';
  ctx.fillRect(0, 60, W, 8);
  ctx.fillStyle = rgba('#ffffff', 0.4);
  ctx.fillRect(0, 60, W, 1.5);
  const sh = ctx.createLinearGradient(0, 0, W, 0);
  sh.addColorStop(0, rgba('#ffffff', 0));
  sh.addColorStop(0.45, rgba('#ffffff', 0.4));
  sh.addColorStop(0.6, rgba('#ffffff', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, W, 94);
  // the shop's warm gloom up towards the top
  const dk = ctx.createLinearGradient(0, 0, 0, 94);
  dk.addColorStop(0, rgba('#3a2010', 0.45));
  dk.addColorStop(1, rgba('#3a2010', 0));
  ctx.fillStyle = dk;
  ctx.fillRect(0, 0, W, 94);
  // the fryer's steel rim: a rolled brushed edge with the light along it
  solid(ctx, (p) => p.rect(-10, 92, W + 20, 12), { x: -10, y: 92, w: W + 20, h: 12 }, 'chrome', '#b8bcc4', { line: CARD_LINE * 0.8 });
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.fillRect(0, 94, W, 1.6);
  // its inside wall down to the oil: dark steel streaked with old fat
  const g = ctx.createLinearGradient(0, 104, 0, SY + 6);
  g.addColorStop(0, '#4a4440');
  g.addColorStop(1, '#2a1c10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 104, W, SY + 6 - 104);
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    ctx.strokeStyle = rgba('#c89040', 0.15 + r() * 0.15);
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(x, 104);
    ctx.lineTo(x + (r() - 0.5) * 3, 104 + 8 + r() * 30);
    ctx.stroke();
  }
}

function world(ctx: Ctx, r: R): void {
  // the oil: golden amber, bright under the surface, deepening to a toasted brown at the basket's floor; colour
  // drifting in big soft clouds so it's never one flat fill
  const g = ctx.createLinearGradient(0, SY, 0, H);
  g.addColorStop(0, '#ffcc5a');
  g.addColorStop(0.35, '#e89a2a');
  g.addColorStop(1, '#7a3a0e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 22; i++) {
    const x = r() * W;
    const y = SY + r() * (H - SY);
    const rr = 40 + r() * 80;
    const cg = ctx.createRadialGradient(x, y, 0, x, y, rr);
    const col = r() < 0.5 ? '#ffd870' : '#a8501a';
    cg.addColorStop(0, rgba(col, 0.22));
    cg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = cg;
    ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // above the surface, wobbled through it
  const [up, ux] = makeCanvas(W, SY + 8);
  above(ux, r);
  for (let y = 0; y < SY + 8; y += 2) {
    const dx = Math.sin(y * 0.33) * 2 + Math.sin(y * 0.09 + 2) * 1.5;
    ctx.drawImage(up, 0, y, W, 2, dx, y, W, 2);
  }
  up.width = 0;
  // the warm haze over it (seen through hot oil)
  const hg = ctx.createLinearGradient(0, 0, 0, SY);
  hg.addColorStop(0, rgba('#ffd890', 0.25));
  hg.addColorStop(1, rgba('#ffb040', 0.55));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, SY + 8);
  // the surface from under: a bright wavering band, its ripples catching the strip light
  ctx.beginPath();
  ctx.moveTo(0, SY);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, SY + Math.sin(x * 0.045) * 3 + Math.sin(x * 0.13 + 1) * 1.5);
  ctx.lineTo(W, SY + 16);
  ctx.lineTo(0, SY + 16);
  ctx.closePath();
  const sg = ctx.createLinearGradient(0, SY - 2, 0, SY + 16);
  sg.addColorStop(0, rgba('#fff8d8', 0.95));
  sg.addColorStop(1, rgba('#ffd060', 0));
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = rgba('#fffbe8', 0.5);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 30; i++) {
    const x = r() * W;
    const y = SY + 4 + r() * 22;
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + r() * 20, 2 + r() * 2, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  // the light coming down through the oil
  for (let i = 0; i < 6; i++) {
    const x0 = 30 + i * 96 + r() * 30;
    const w0 = 20 + r() * 30;
    shaft(ctx, r, [x0, SY + 6, x0 + w0, SY + 6], [x0 - 60, H, x0 + w0 * 2 - 30, H], '#fff0b0', 0.14, { streaks: 4, motes: 0 });
  }
  // far chips standing in the gold, soft and dim
  for (let i = 0; i < 11; i++) chip(ctx, r, 10 + i * 52 + r() * 20, H + 10, 12 + r() * 5, 70 + r() * 70, (r() - 0.5) * 1.1, 0.4);
  // the oil thick between us and them
  ctx.fillStyle = rgba('#d88a28', 0.35);
  ctx.fillRect(0, SY + 16, W, H - SY);
  // little bubbles streaming up everywhere
  for (let i = 0; i < 160; i++) {
    const x = r() * W;
    const y = SY + 10 + r() * (H - SY);
    bubble(ctx, x, y, 0.8 + r() * 2.2, 0.6);
  }
}

/** One chip (a fat chunky chip): a rounded baton, golden, darker and crisp along its edges and ends, a pale fluffy
 *  side to the light, beads of bubbles clinging to it. */
function chip(ctx: Ctx, r: R, x: number, y: number, w: number, len: number, ang: number, near: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const path = (p: Path2D | CanvasRenderingContext2D) => p.roundRect(-w / 2, -len, w, len, w * 0.42);
  const base = mix('#b86a10', '#e89a1c', near);
  solid(ctx, path, { x: -w / 2, y: -len, w, h: len }, 'skin', base, { line: Math.max(1, CARD_LINE * near), form: 0.7 });
  const p = new Path2D();
  path(p);
  ctx.save();
  ctx.clip(p);
  // round across its width: a lit face, a darker crisp edge
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, rgba('#fff0b0', 0.5 * near));
  g.addColorStop(0.35, rgba('#ffe090', 0.1));
  g.addColorStop(0.8, rgba('#8a4010', 0.25));
  g.addColorStop(1, rgba('#5a2a08', 0.5));
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -len, w, len);
  // its browned tip
  const tg = ctx.createLinearGradient(0, -len, 0, -len + w * 1.2);
  tg.addColorStop(0, rgba('#7a3a0a', 0.6));
  tg.addColorStop(1, rgba('#7a3a0a', 0));
  ctx.fillStyle = tg;
  ctx.fillRect(-w / 2, -len, w, w * 1.2);
  // crisp flecks
  for (let i = 0; i < len / 4; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#8a4a12' : '#fff2c0', 0.25 + r() * 0.25);
    ctx.fillRect(-w / 2 + r() * w, -len + r() * len, 1.4, 1.4);
  }
  ctx.restore();
  // beads of bubbles along its edge
  for (let i = 0; i < len / 14; i++) bubble(ctx, w / 2 + 1 + r() * 2, -r() * len, 1 + r() * 2.2 * near, 0.9);
  ctx.restore();
}

/** A bubble in oil: a clear ring with a bright top and a gold glow at its foot. */
function bubble(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  ctx.fillStyle = rgba('#fff4c8', 0.2 * a);
  ctx.strokeStyle = rgba('#fffbe8', 0.75 * a);
  ctx.lineWidth = Math.max(0.6, s * 0.18);
  ctx.beginPath();
  ctx.arc(x, y, s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.9 * a);
  ctx.beginPath();
  ctx.arc(x - s * 0.35, y - s * 0.4, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
  if (s > 4) {
    ctx.strokeStyle = rgba('#a85a10', 0.35 * a);
    ctx.beginPath();
    ctx.arc(x, y, s * 0.82, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }
}

/** The near chips leaning up past us, the basket's wire mesh across the bottom, the big bubbles. */
function near(ctx: Ctx, r: R): void {
  // the basket's mesh: a wire grid lying across the bottom, in perspective, dark against the gold
  ctx.strokeStyle = rgba('#2a1a08', 0.55);
  ctx.lineWidth = 2;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 22, 236);
    ctx.lineTo(W / 2 + i * 70, H + 4);
    ctx.stroke();
  }
  for (const y of [240, 252, 268, 290]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffe0a0', 0.25);
  ctx.lineWidth = 0.8;
  for (const y of [239, 251, 267, 289]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // the big chips, leaning up from the basket's floor past us on either side
  const CH: [number, number, number, number, number][] = [
    [36, 316, 36, 190, 0.34],
    [96, 312, 30, 150, -0.1],
    [150, 318, 26, 110, -0.42],
    [60, 330, 30, 120, 0.7],
    [452, 320, 30, 140, 0.26],
    [508, 314, 38, 200, -0.3],
    [404, 326, 24, 100, 0.52],
    [540, 330, 30, 110, -0.7],
  ];
  for (const [x, y, w, len, ang] of CH) chip(ctx, r, x, y, w, len, ang, 1);
  // big bubbles wobbling up the middle
  const BB: [number, number, number][] = [
    [214, 200, 9],
    [236, 164, 7],
    [226, 126, 5],
    [352, 214, 11],
    [340, 170, 8],
    [360, 132, 6],
    [286, 238, 6],
    [80, 120, 6],
    [474, 104, 7],
  ];
  for (const [x, y, s] of BB) {
    glowFast(ctx, x, y, s * 2.4, '#fff0a0', 0.25);
    bubble(ctx, x, y, s, 1);
  }
}

/** Tattoo Tony on the rim (above the surface: wobbled a little, warm-hazed). */
function foot(ctx: Ctx): void {
  const f = litFoot(FOOT.id, STANCES.rest.pose, FOOT.w, { leg: 120, light: { ...SHOP, shin: { col: '#a88a8a', a: 0.4, to: 420 } } });
  const [c, x] = makeCanvas(W, 108);
  drawLitFoot(x, f, { tilt: 0, sx: 1, sy: 0.94, lift: 0 }, FOOT.x, FOOT.y, FOOT.w);
  for (let y = 0; y < 108; y += 2) ctx.drawImage(c, 0, y, W, 2, Math.sin(y * 0.33) * 0.8 + Math.sin(y * 0.09 + 2) * 0.8, y, W, 2);
  c.width = 0;
  // the warm haze over it, and its toes' reflection bright on the surface's underside
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = rgba('#ffb040', 0.1);
  ctx.fillRect(0, 0, W, 108);
  ctx.restore();
}

/** A tongue of fire (the beat's flare): a curling flame shape, deep orange at its root to gold at its heart, a red
 *  outline, `lean` its flick. */
function tongue(ctx: Ctx, x: number, y: number, h: number, w: number, lean: number, a: number): void {
  const tip = [x + lean * h, y - h] as const;
  const path = (k: number) => {
    const p = new Path2D();
    p.moveTo(x - (w / 2) * k, y);
    p.bezierCurveTo(x - (w / 2) * k - 4, y - h * 0.45 * k, tip[0] - w * 0.4 * k, tip[1] + h * 0.35, tip[0], y - h * k);
    p.bezierCurveTo(tip[0] + w * 0.25 * k, tip[1] + h * 0.45, x + (w / 2) * k + 4, y - h * 0.4 * k, x + (w / 2) * k, y);
    p.closePath();
    return p;
  };
  const outer = path(1);
  const g = ctx.createLinearGradient(0, y, 0, y - h);
  g.addColorStop(0, rgba('#e8400e', 0.95 * a));
  g.addColorStop(1, rgba('#ff9a20', 0.9 * a));
  ctx.fillStyle = g;
  ctx.fill(outer);
  ctx.strokeStyle = rgba('#a81e08', 0.7 * a);
  ctx.lineWidth = 1.4;
  ctx.stroke(outer);
  ctx.fillStyle = rgba('#ffe070', 0.95 * a);
  ctx.fill(path(0.55));
}

export const GREASEFIRE_CARD: CardSceneSpec = {
  id: 'greasefire',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 128, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'near', draw: (ctx, r) => near(ctx, r) },
    { id: 'foot', motion: 'sprite', box: { x: FOOT.x - 64, y: 0, w: 128, h: 106 }, draw: (ctx) => foot(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0d0', 0.04, { warm: '#ffc070', cool: '#a06030', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#2a0e02', 0.55),
};

registerCardScene(
  GREASEFIRE_CARD,
  rareLive({
    loop: 5.4,
    at: 2.8,
    dur: 1.6,
    sprites: { foot: 1 },
    setup(k) {
      const ft = k.sprite('foot');
      ft.pivot = [FOOT.x, FOOT.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the foot jumps back off the rim as the flare licks up, then settles
          const v = Math.max(0, (u - 0.18) / 0.82);
          ft.y = -bump(v, 0.22) * 22;
          squash(ft, spring(v, 3, 0.05), 0.1);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the boil: a rush of big bubbles up from the basket
          for (let i = 0; i < 16; i++) {
            const x = 60 + ((i * 131) % 440);
            const s = 4 + (i % 4) * 3;
            const y = H + 20 - (u * 1.5 - (i % 5) * 0.08) * (H - SY + 30);
            if (y < SY + 4 || y > H + 20) continue;
            bubble(ctx, x + Math.sin(u * 20 + i) * 4, y, s, Math.min(1, (1 - u) * 3));
          }
          // the flare: the surface lit orange, a lick of fire along the rim above it
          const f = bump(u, 0.25);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createLinearGradient(0, 0, 0, SY + 30);
          g.addColorStop(0, rgba('#ff5a10', 0.1 * f));
          g.addColorStop(0.7, rgba('#ff7a20', 0.3 * f));
          g.addColorStop(1, rgba('#ff8a20', 0));
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, SY + 30);
          ctx.restore();
          // fire licking up off the oil along the rim: cartoon tongues, each rising on its own beat and dying back
          for (let i = 0; i < 11; i++) {
            const x = 10 + i * 54 + Math.sin(i * 2.3) * 14;
            const fi = bump(Math.min(1, Math.max(0, (u - (i % 3) * 0.04) / 0.9)), 0.25);
            if (fi < 0.02) continue;
            tongue(ctx, x, 108, (46 + (i % 3) * 18) * fi, 38 + (i % 2) * 10, Math.sin(u * 26 + i * 1.7) * 0.35, fi);
          }
        },
      };
    },
  }),
);
