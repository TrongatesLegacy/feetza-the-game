// Sprites for the pizza plan's Act 5 Legendaries (src/content/pizzas/legendaries/act5.ts): the Queen of the Rink's neon roller
// skate, its glide's streak and sparkles; Milkshake Max's brain freeze (the milkshake avalanche rolling in, the block
// of milkshake ice a foot is frozen in, cherries, chips of ice, snowflakes); and the Kraken's hoard (doubloons,
// pearls, gems, the tentacle that guards it). Drawn once on canvases in the game's style (src/art/perkProps.ts): a
// dark outline, soft gradients, one light from the top left, a sheen.

import { ellipse, makeCanvas, rgba, rng, type Ctx } from './util';

const INK = '#2a1810';
const TAU = Math.PI * 2;

/** The rink's neon: pink, gold and cyan (the Queen's colours). */
export const NEON = { pink: '#ff3fa4', gold: '#ffd23f', cyan: '#39f3ff', violet: '#b43cff' } as const;

function shine(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.5, rot = -0.6): void {
  ctx.fillStyle = rgba('#ffffff', a);
  ellipse(ctx, x, y, rx, ry, rot);
  ctx.fill();
}

/** A four-pointed glint. */
function glint(ctx: Ctx, x: number, y: number, r: number, a = 0.9, col = '#ffffff'): void {
  ctx.fillStyle = rgba(col, a);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.14, y - r * 0.14, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r);
  ctx.fill();
}

// ════════════════════════════ the Queen of the Rink ════════════════════════════

/** The Queen's roller skate, side on and facing right: a pink boot with gold trim and white laces, a chrome plate, a
 *  gold toe stop and two neon wheels lit cyan, a sparkle on its toe. */
export function drawRollerSkate(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(200, 170);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the wheels' glow under it
  const gg = ctx.createRadialGradient(100, 142, 4, 100, 142, 90);
  gg.addColorStop(0, rgba(NEON.cyan, 0.45));
  gg.addColorStop(1, rgba(NEON.cyan, 0));
  ctx.fillStyle = gg;
  ctx.fillRect(0, 60, 200, 110);
  // the boot: high at the back, the toe out to the right
  const boot = () => {
    ctx.beginPath();
    ctx.moveTo(38, 18);
    ctx.lineTo(92, 14);
    ctx.quadraticCurveTo(98, 50, 112, 66);
    ctx.quadraticCurveTo(160, 70, 176, 90);
    ctx.quadraticCurveTo(184, 106, 170, 112);
    ctx.lineTo(40, 112);
    ctx.quadraticCurveTo(28, 110, 30, 96);
    ctx.closePath();
  };
  boot();
  ctx.save();
  ctx.translate(3, 4);
  ctx.fillStyle = rgba('#14061e', 0.35);
  ctx.fill();
  ctx.restore();
  boot();
  const g = ctx.createLinearGradient(30, 14, 150, 112);
  g.addColorStop(0, '#ff8ad0');
  g.addColorStop(0.45, NEON.pink);
  g.addColorStop(1, '#a8106a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  boot();
  ctx.clip();
  // the shadowed back of the boot and the sole's edge
  ctx.fillStyle = rgba('#5a0a3a', 0.35);
  ctx.fillRect(30, 10, 22, 104);
  ctx.fillStyle = '#fff4fa';
  ctx.fillRect(28, 102, 160, 12);
  ctx.fillStyle = rgba('#c8a0b8', 0.6);
  ctx.fillRect(28, 110, 160, 4);
  // the gold trim round the cuff and a star on the side
  ctx.fillStyle = NEON.gold;
  ctx.fillRect(34, 14, 62, 9);
  ctx.restore();
  boot();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the laces up the front
  for (let i = 0; i < 5; i++) {
    const y = 30 + i * 12;
    const x = 90 + i * 4.5;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.lineTo(x + 9, y + 6);
    ctx.moveTo(x - 9, y + 6);
    ctx.lineTo(x + 9, y);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  // the star on its side
  ctx.save();
  ctx.translate(60, 70);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const r = i % 2 ? 6 : 14;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = NEON.gold;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  // the gloss along its top
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, 30);
  ctx.lineTo(44, 80);
  ctx.moveTo(118, 72);
  ctx.quadraticCurveTo(150, 74, 164, 86);
  ctx.stroke();
  // the chrome plate
  ctx.beginPath();
  ctx.rect(46, 114, 116, 9);
  const gp = ctx.createLinearGradient(0, 114, 0, 123);
  gp.addColorStop(0, '#ffffff');
  gp.addColorStop(1, '#7a8094');
  ctx.fillStyle = gp;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the toe stop
  ctx.beginPath();
  ctx.ellipse(178, 118, 11, 9, 0.3, 0, TAU);
  ctx.fillStyle = NEON.gold;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // the wheels: neon, lit from within, gold hubs
  for (const x of [66, 142]) {
    ctx.beginPath();
    ctx.arc(x, 138, 20, 0, TAU);
    const gw = ctx.createRadialGradient(x - 6, 132, 2, x, 138, 20);
    gw.addColorStop(0, '#e8ffff');
    gw.addColorStop(0.5, NEON.cyan);
    gw.addColorStop(1, '#0a7a90');
    ctx.fillStyle = gw;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, 138, 7, 0, TAU);
    ctx.fillStyle = NEON.gold;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
    shine(ctx, x - 7, 131, 6, 3, 0.7);
  }
  glint(ctx, 168, 84, 11, 0.95);
  return c;
}

/** A glide's streak: bright at its head (the right), tapering away to nothing behind; white, to be tinted. */
export function drawGlideTrail(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 48);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 24);
  ctx.quadraticCurveTo(160, 8, 250, 14);
  ctx.quadraticCurveTo(258, 24, 250, 34);
  ctx.quadraticCurveTo(160, 40, 0, 24);
  ctx.fill();
  // its bright core
  const g2 = ctx.createLinearGradient(60, 0, 256, 0);
  g2.addColorStop(0, 'rgba(255,255,255,0)');
  g2.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.strokeStyle = g2;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(60, 24);
  ctx.lineTo(250, 24);
  ctx.stroke();
  return c;
}

/** A sparkle: a four-pointed star with a soft glow. */
export function drawSparkle(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 48);
  const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 22);
  g.addColorStop(0, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.2)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  glint(ctx, 24, 24, 22, 1);
  glint(ctx, 24, 24, 9, 1);
  return c;
}

// ════════════════════════════ Milkshake Max's brain freeze ════════════════════════════

const SHAKE = '#ff9cc0';
const SHAKE_D = '#d8588a';

/** The milkshake avalanche, side on: a rolling wall of strawberry shake, a crest of whipped cream curling over its
 *  top, cherries tumbling in it, chips of ice and frost all through it (it rolls left to right). */
export function drawShakeWall(): HTMLCanvasElement {
  const W = 520;
  const H = 280;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(51);
  ctx.lineJoin = 'round';
  // the body: lumpy along its top, solid below
  const top: [number, number][] = [];
  for (let i = 0; i <= 26; i++) {
    const x = (i / 26) * W;
    const u = i / 26;
    const y = 110 - Math.sin(u * Math.PI) * 50 + Math.sin(i * 1.7) * 9 + (r() - 0.5) * 8 + (u > 0.8 ? (u - 0.8) * 160 : 0);
    top.push([x, y]);
  }
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (const [x, y] of top) ctx.lineTo(x, y);
    ctx.lineTo(W, H);
    ctx.closePath();
  };
  body();
  const g = ctx.createLinearGradient(0, 50, 0, H);
  g.addColorStop(0, '#ffd2e2');
  g.addColorStop(0.35, SHAKE);
  g.addColorStop(1, SHAKE_D);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  // swirls of vanilla through it, rolling
  for (let k = 0; k < 6; k++) {
    const cx = 40 + k * 90 + r() * 30;
    const cy = 170 + r() * 60;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU * 1.3;
      const rr = 8 + i * 1.2;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr * 0.7;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba('#fff4f0', 0.55);
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  // ice through it
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.4 + r() * 0.5);
    ctx.save();
    ctx.translate(r() * W, 70 + r() * (H - 70));
    ctx.rotate(r() * TAU);
    ctx.fillRect(-2, -2, 3 + r() * 5, 3 + r() * 4);
    ctx.restore();
  }
  ctx.restore();
  body();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the whipped cream crest along its top, curling over at the front
  for (let i = 1; i < top.length - 1; i++) {
    const [x, y] = top[i];
    const rr = 16 + r() * 10 + (i > top.length * 0.7 ? 8 : 0);
    ctx.beginPath();
    ctx.arc(x, y + 4, rr, 0, TAU);
    const gc = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.3, 1, x, y + 4, rr);
    gc.addColorStop(0, '#ffffff');
    gc.addColorStop(0.7, '#fbeef2');
    gc.addColorStop(1, '#dcc0ce');
    ctx.fillStyle = gc;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // cherries tumbling in the crest
  for (const [x, y] of [[120, 58], [300, 48], [430, 86]] as [number, number][]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.quadraticCurveTo(x + 6, y - 26, x + 18, y - 30);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#6a8a2a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, TAU);
    const gr = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, 13);
    gr.addColorStop(0, '#ff8a8a');
    gr.addColorStop(0.5, '#e5242f');
    gr.addColorStop(1, '#6a0612');
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    shine(ctx, x - 4, y - 4, 4, 2.2, 0.85);
  }
  // frost glints
  for (let i = 0; i < 10; i++) glint(ctx, r() * W, 60 + r() * 160, 4 + r() * 5, 0.85);
  // its tail (the left) trails off into spray, and its foot (the bottom) into snow: no hard edges as it rolls
  ctx.globalCompositeOperation = 'destination-in';
  const fx = ctx.createLinearGradient(0, 0, W * 0.45, 0);
  fx.addColorStop(0, 'rgba(0,0,0,0)');
  fx.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = fx;
  ctx.fillRect(0, 0, W, H);
  const fy = ctx.createLinearGradient(0, H * 0.6, 0, H);
  fy.addColorStop(0, 'rgba(0,0,0,1)');
  fy.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fy;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** A block of milkshake ice to freeze a foot in (about a foot's size; scaled to fit): pale pink and see-through,
 *  frosted at its edges and corners, cracked inside, a straw frozen in at its top and a cherry stuck on it. */
export function drawIceBlock(): HTMLCanvasElement {
  const W = 180;
  const H = 230;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(77);
  ctx.lineJoin = 'round';
  const blk = () => {
    ctx.beginPath();
    ctx.moveTo(22, 40);
    ctx.lineTo(150, 30);
    ctx.lineTo(166, 60);
    ctx.lineTo(160, 210);
    ctx.lineTo(28, 220);
    ctx.lineTo(14, 190);
    ctx.closePath();
  };
  blk();
  const g = ctx.createLinearGradient(0, 30, W, 220);
  g.addColorStop(0, 'rgba(255,240,248,0.55)');
  g.addColorStop(0.5, 'rgba(255,190,220,0.32)');
  g.addColorStop(1, 'rgba(200,220,255,0.5)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  blk();
  ctx.clip();
  // its frosted edges
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.lineWidth = 18;
  blk();
  ctx.stroke();
  // the cracks inside
  for (let k = 0; k < 5; k++) {
    let x = 30 + r() * 120;
    let y = 50 + r() * 150;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 4; i++) {
      x += (r() - 0.5) * 50;
      y += (r() - 0.3) * 40;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba('#ffffff', 0.65);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // its facets: a lighter top face, a shadowed side
  ctx.fillStyle = rgba('#ffffff', 0.3);
  ctx.beginPath();
  ctx.moveTo(22, 40);
  ctx.lineTo(150, 30);
  ctx.lineTo(166, 60);
  ctx.lineTo(40, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#a080c0', 0.16);
  ctx.beginPath();
  ctx.moveTo(166, 60);
  ctx.lineTo(160, 210);
  ctx.lineTo(140, 214);
  ctx.lineTo(146, 64);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  blk();
  ctx.lineWidth = 3;
  ctx.strokeStyle = rgba('#5a6a9a', 0.9);
  ctx.stroke();
  // gloss streaks
  ctx.strokeStyle = rgba('#ffffff', 0.8);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(34, 80);
  ctx.lineTo(30, 150);
  ctx.moveTo(48, 76);
  ctx.lineTo(46, 104);
  ctx.stroke();
  // the straw frozen into its top, and a cherry stuck on it
  ctx.save();
  ctx.translate(120, 40);
  ctx.rotate(0.35);
  ctx.beginPath();
  ctx.rect(-5, -42, 10, 50);
  ctx.fillStyle = '#fff8f4';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#e5242f';
  for (let y = -50; y < 10; y += 11) {
    ctx.beginPath();
    ctx.moveTo(-6, y);
    ctx.lineTo(6, y + 6);
    ctx.lineTo(6, y + 11);
    ctx.lineTo(-6, y + 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.strokeRect(-5, -42, 10, 50);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(54, 36, 13, 0, TAU);
  const gr = ctx.createRadialGradient(50, 32, 1, 54, 36, 14);
  gr.addColorStop(0, '#ff8a8a');
  gr.addColorStop(0.5, '#e5242f');
  gr.addColorStop(1, '#6a0612');
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  shine(ctx, 50, 31, 4, 2.2, 0.85);
  for (let i = 0; i < 4; i++) glint(ctx, 30 + r() * 120, 60 + r() * 140, 5 + r() * 4, 0.9);
  return c;
}

/** A maraschino cherry on its stem. */
export function drawCherry(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(60, 72);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, 38);
  ctx.bezierCurveTo(30, 22, 38, 12, 50, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#6a8a2a';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(28, 50, 17, 0, TAU);
  const gr = ctx.createRadialGradient(22, 44, 1, 28, 50, 18);
  gr.addColorStop(0, '#ff8a8a');
  gr.addColorStop(0.5, '#e5242f');
  gr.addColorStop(1, '#6a0612');
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  shine(ctx, 21, 43, 5.5, 3, 0.9);
  return c;
}

/** A chip of ice, pale and glinting. */
export function drawIceChip(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(30, 30);
  ctx.beginPath();
  ctx.moveTo(4, 16);
  ctx.lineTo(13, 3);
  ctx.lineTo(27, 10);
  ctx.lineTo(22, 25);
  ctx.lineTo(9, 27);
  ctx.closePath();
  ctx.fillStyle = 'rgba(230,242,255,0.9)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#5a7aa8';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, 16);
  ctx.lineTo(13, 3);
  ctx.lineTo(27, 10);
  ctx.lineTo(15, 15);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,170,210,0.35)';
  ctx.beginPath();
  ctx.moveTo(15, 15);
  ctx.lineTo(27, 10);
  ctx.lineTo(22, 25);
  ctx.closePath();
  ctx.fill();
  return c;
}

/** A snowflake: six arms, barbed. */
export function drawSnowflake(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(40, 40);
  ctx.lineCap = 'round';
  ctx.translate(20, 20);
  for (const [col, lw] of [[rgba('#5a7aa8', 0.7), 3.4], ['#ffffff', 1.8]] as [string, number][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
      for (const t of [0.5, 0.78]) {
        const bx = Math.cos(a) * 16 * t;
        const by = Math.sin(a) * 16 * t;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.8) * 5, by + Math.sin(a + 0.8) * 5);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.8) * 5, by + Math.sin(a - 0.8) * 5);
      }
      ctx.stroke();
    }
  }
  return c;
}

// ════════════════════════════ the Kraken's hoard ════════════════════════════

/** A gold doubloon, face on: a milled rim, a cross stamped in it. */
export function drawDoubloon(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 48);
  ctx.beginPath();
  ctx.arc(24, 24, 20, 0, TAU);
  const g = ctx.createRadialGradient(17, 16, 1, 24, 24, 21);
  g.addColorStop(0, '#fff6b8');
  g.addColorStop(0.5, '#ffc83a');
  g.addColorStop(1, '#9a5a06');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, 24, 15.5, 0, TAU);
  ctx.strokeStyle = rgba('#8a5206', 0.75);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.lineCap = 'butt';
  for (const [d, col, lw] of [[1.2, rgba('#7a4604', 0.75), 5.4], [0, '#ffe680', 3.6]] as [number, string, number][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(24 + d, 12 + d);
    ctx.lineTo(24 + d, 36 + d);
    ctx.moveTo(15 + d, 21 + d);
    ctx.lineTo(33 + d, 21 + d);
    ctx.stroke();
  }
  shine(ctx, 16, 15, 5, 2.6, 0.8);
  return c;
}

/** A pearl, with an oyster's sheen. */
export function drawPearl(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(32, 32);
  ctx.beginPath();
  ctx.arc(16, 16, 12, 0, TAU);
  const g = ctx.createRadialGradient(12, 11, 1, 16, 16, 13);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#f2ece6');
  g.addColorStop(1, '#b8aab8');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ff9ad0', 0.2);
  ellipse(ctx, 20, 14, 7, 11, 0.4);
  ctx.fill();
  ctx.fillStyle = rgba('#7ae8d8', 0.18);
  ellipse(ctx, 12, 21, 9, 6, -0.3);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  shine(ctx, 11.5, 10.5, 4, 2.4, 0.95);
  return c;
}

export const GEMS = ['#e0244c', '#2ad08a', '#3a7ae0'];

/** A cut gem from the hoard (i: ruby, emerald, sapphire). */
export function drawGem(i: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(36, 36);
  const col = GEMS[i % GEMS.length];
  ctx.lineJoin = 'round';
  const pts: [number, number][] = [[18, 3], [32, 13], [27, 32], [9, 32], [4, 13]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  // its facets: a table and its bezels
  ctx.fillStyle = rgba('#ffffff', 0.35);
  ctx.beginPath();
  ctx.moveTo(18, 3);
  ctx.lineTo(32, 13);
  ctx.lineTo(18, 16);
  ctx.lineTo(4, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#000000', 0.25);
  ctx.beginPath();
  ctx.moveTo(18, 16);
  ctx.lineTo(32, 13);
  ctx.lineTo(27, 32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  glint(ctx, 12, 9, 5, 0.95);
  return c;
}

/** The Kraken's tentacle rising from below and curling over at its tip (its suckers on the inside of the curl):
 *  violet over, pink under, glossy. Its root is at the bottom middle. */
export function drawTentacleTip(): HTMLCanvasElement {
  const W = 130;
  const H = 240;
  const [c, ctx] = makeCanvas(W, H);
  // its spine: up from the bottom, leaning, curling over into a spiral at the top
  const pts: [number, number][] = [];
  let x = 62;
  let y = H - 4;
  let a = -Math.PI / 2 - 0.12;
  const n = 34;
  for (let i = 0; i <= n; i++) {
    pts.push([x, y]);
    const u = i / n;
    a += 0.02 + u * u * 0.42;
    const step = 7.4 * (1 - u * 0.55);
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
  }
  const width = (i: number) => 34 * (1 - (i / n) * 0.84);
  const norm = (i: number): [number, number] => {
    const p = pts[Math.max(0, i - 1)];
    const q = pts[Math.min(n, i + 1)];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  const outline = () => {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [nx, ny] = norm(i);
      const w = width(i) / 2;
      if (i === 0) ctx.moveTo(pts[i][0] + nx * w, pts[i][1] + ny * w);
      else ctx.lineTo(pts[i][0] + nx * w, pts[i][1] + ny * w);
    }
    for (let i = n; i >= 0; i--) {
      const [nx, ny] = norm(i);
      const w = width(i) / 2;
      ctx.lineTo(pts[i][0] - nx * w, pts[i][1] - ny * w);
    }
    ctx.closePath();
  };
  outline();
  const g = ctx.createLinearGradient(0, H, W, 0);
  g.addColorStop(0, '#5a2a80');
  g.addColorStop(0.6, '#8a4fb8');
  g.addColorStop(1, '#c08ae8');
  ctx.fillStyle = g;
  ctx.fill();
  // the pink underside, on the inside of the curl
  ctx.save();
  outline();
  ctx.clip();
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    if (i === 0) ctx.moveTo(pts[i][0] + nx * w * 0.1, pts[i][1] + ny * w * 0.1);
    else ctx.lineTo(pts[i][0] + nx * w * 0.1, pts[i][1] + ny * w * 0.1);
  }
  for (let i = n; i >= 0; i--) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    ctx.lineTo(pts[i][0] + nx * w * 1.3, pts[i][1] + ny * w * 1.3);
  }
  ctx.closePath();
  ctx.fillStyle = rgba('#ffb3d1', 0.7);
  ctx.fill();
  ctx.restore();
  outline();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // its suckers
  for (let i = 1; i < n - 1; i += 2) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    const r = Math.max(2, w * 0.34);
    const sx = pts[i][0] + nx * w * 0.6;
    const sy = pts[i][1] + ny * w * 0.6;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fillStyle = '#ffe0ec';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.45, 0, TAU);
    ctx.fillStyle = '#c86a9a';
    ctx.fill();
  }
  // the gloss along its back
  ctx.beginPath();
  for (let i = 0; i <= n - 4; i++) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    const px = pts[i][0] - nx * w * 0.55;
    const py = pts[i][1] - ny * w * 0.55;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = rgba('#f4e4ff', 0.55);
  ctx.lineWidth = 3;
  ctx.stroke();
  return c;
}
