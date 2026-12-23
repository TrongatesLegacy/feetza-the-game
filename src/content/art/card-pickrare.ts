// Rare Pick's card (Rare: a still and one idle beat; the gate's RK1, the claw machine; painted in Rare batch 6,
// finished in Rare batch 7, 2026-12-15). The card hands over a pick of Rares, so it's the prize everybody wants out of
// the claw machine: inside the cabinet, on a heap of plush toppings (slices, mushrooms, tomatoes, peppers, olives, dough balls,
// each with a stitched face), three prize capsules: two ordinary ones, red and green, sat whole on the heap, and the
// rare one, blue, glowing, a Rare topping card (gold border, blue gem, a slice in its art window) inside its glass
// dome, caught at last in the claw, its two chrome prongs' rubber pads pressed into it at the equator (the third
// prong seen through the dome) and lifted clear. No foot: the prize is the picture. Every few seconds the claw jolts on
// its cable, the capsule swings and flares, a ring runs out over the heap and sparkles burst off it.
//
// Lit with the kit's lighting pass (keyLight): the rare capsule is the one light, blue; the cabinet falls away into a
// navy dark round it, the claw's chrome, the plush and the other two capsules rimmed in its blue, its light focused
// into a caustic on the heap below. The machine round it is warm in small things: the posts' and the header's amber
// chaser bulbs, the pink neon strip, the red grip pads, the arcade's amber through the front glass on the near toys
// and along the capsule's lower edge. The capsule reflects the cabinet (the neon bent over its dome, a grille on its
// shoulder) and carries a moulded stipple, scuffs and a thumbprint.
//
// Far to near: the back panel, its speaker grilles, the neon and the gantry, the cabinet's corner posts, the heap, the
// caustic and the two capsules on it, the glass's streaks (all still); the claw and the capsule it holds (a sprite
// that swings from the gantry). Live: the flare, the ring and the sparkles (top).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, lightPool, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#06060e';
/** The rare capsule in the claw: its centre, radius and tilt; the gantry's trolley the claw hangs from. */
const CAP = { x: 280, y: 164, r: 100, rot: -0.12 };
const TROLLEY = { x: 288, y: 14 };
/** The claw's hub, over the capsule. */
const HUB = { x: 282, y: 36 };
/** The heap's top edge. */
const HEAP = 214;

/** The arcade outside the glass: a faint warm fill from low in front, so the plush keep their colours. */
const ARCADE = { x: W / 2, y: H + 160, col: '#ff9a50', a: 0.8, reach: 520, rim: 0.35, rimW: 2 };
/** The one light: the rare capsule, blue, its heart in the glass dome round the card. */
const L = keyLight({ x: CAP.x - 6, y: CAP.y - 14, col: '#3a9cff', reach: 250, dark: '#04050e', fill: '#32285e', hot: '#e8f6ff' });

type P = Path2D | CanvasRenderingContext2D;

// ——— capsules ———

/** An ordinary capsule's look (the rare one is drawn pixel by pixel in heroCapsule). */
interface CapsuleLook {
  /** The bottom shell's plastic, mid colour. */
  shell: string;
  /** What's inside the dome. */
  inside(c: Ctx, r: number): void;
}

/** An ordinary prize capsule at (x, y), radius r, tilted rot, lit only from outside: a coloured plastic bottom shell,
 *  a clear glass dome over what's inside, the seam where they snap together. In local units: the equator seen a
 *  little from above (its front lower than its back). */
function capsule(ctx: Ctx, x: number, y: number, r: number, rot: number, look: CapsuleLook): void {
  const EQ = r * 0.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const bottom = pathOf((p) => {
    p.moveTo(r, 0);
    p.arc(0, 0, r, 0, Math.PI);
    p.ellipse(0, 0, r, EQ, 0, Math.PI, 0, true);
    p.closePath();
  });
  const dome = pathOf((p) => {
    p.moveTo(-r, 0);
    p.arc(0, 0, r, Math.PI, TAU);
    p.ellipse(0, 0, r, EQ, 0, 0, Math.PI);
    p.closePath();
  });
  // what's inside, seen through the dome (and its far half down to the back of the seam)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, TAU);
  ctx.clip();
  ctx.fillStyle = mix(look.shell, '#05050c', 0.75);
  ctx.fillRect(-r, -r, r * 2, r * 2);
  // the shell's inside wall, its far half, seen through the glass
  const iw = ctx.createLinearGradient(0, -EQ, 0, EQ);
  iw.addColorStop(0, mix(look.shell, '#000000', 0.5));
  iw.addColorStop(1, mix(look.shell, '#000000', 0.7));
  ctx.fillStyle = iw;
  ctx.beginPath();
  ctx.ellipse(0, 0, r - 2, EQ - 1, 0, Math.PI, TAU);
  ctx.lineTo(r, 6);
  ctx.lineTo(-r, 6);
  ctx.closePath();
  ctx.fill();
  look.inside(ctx, r);
  ctx.restore();
  // the bottom shell: plastic, darker towards its foot
  const g = ctx.createLinearGradient(0, 0, 0, r);
  g.addColorStop(0, mix(look.shell, '#ffffff', 0.15));
  g.addColorStop(0.6, look.shell);
  g.addColorStop(1, mix(look.shell, '#000000', 0.6));
  ctx.fillStyle = g;
  ctx.fill(bottom);
  // its roundness: shade along both sides, a broad sheen on the left
  ctx.save();
  ctx.clip(bottom);
  const sg = ctx.createRadialGradient(-r * 0.25, r * 0.2, r * 0.2, 0, r * 0.2, r * 1.05);
  sg.addColorStop(0, rgba('#000000', 0));
  sg.addColorStop(0.7, rgba('#000000', 0.12));
  sg.addColorStop(1, rgba('#000000', 0.55));
  ctx.fillStyle = sg;
  ctx.fillRect(-r, 0, r * 2, r);
  // a band of moulded ridges round the foot (the clip trims their ends to the shell), and the plastic's specular
  ctx.strokeStyle = rgba('#000000', 0.22);
  ctx.lineWidth = 1.2;
  for (const k of [0.62, 0.72]) {
    ctx.beginPath();
    ctx.ellipse(0, r * k * 0.55, r * Math.sqrt(1 - k * k) * 1.02 + r * 0.25, EQ * 0.8, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#ffffff', 0.35);
  ctx.beginPath();
  ctx.ellipse(-r * 0.55, r * 0.42, r * 0.09, r * 0.26, 0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.9;
  ctx.stroke(bottom);
  // the glass dome: a faint tint, a fresnel rim, the window's reflection and a hot specular
  ctx.save();
  ctx.clip(dome);
  const dg = ctx.createRadialGradient(-r * 0.1, -r * 0.2, r * 0.3, 0, -r * 0.1, r);
  dg.addColorStop(0, rgba('#bfe0ff', 0.04));
  dg.addColorStop(0.75, rgba('#bfe0ff', 0.12));
  dg.addColorStop(1, rgba('#e8f4ff', 0.55));
  ctx.fillStyle = dg;
  ctx.fillRect(-r, -r, r * 2, r);
  ctx.fillStyle = rgba('#ffffff', 0.42);
  ctx.beginPath();
  ctx.ellipse(-r * 0.42, -r * 0.5, r * 0.3, r * 0.13, -0.75, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.25);
  ctx.beginPath();
  ctx.ellipse(r * 0.5, -r * 0.42, r * 0.12, r * 0.06, 0.8, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba('#dcefff', 0.75);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.2, Math.PI * 1.08, Math.PI * 1.62);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, TAU);
  ctx.stroke();
  // the seam: the shell's lip, lit on its top edge
  ctx.strokeStyle = mix(look.shell, '#ffffff', 0.5);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, r - 0.5, EQ, 0, 0.02, Math.PI - 0.02);
  ctx.stroke();
  ctx.strokeStyle = rgba('#000000', 0.45);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 2.2, r - 0.8, EQ, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.6, r * 0.07, r * 0.035, -0.7, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A path function's outline as a reusable Path2D (so it can clip, fill and stroke more than once). */
function pathOf(fn: (p: P) => void): Path2D {
  const p = new Path2D();
  fn(p);
  return p;
}

/** The rare capsule's prize: a Rare topping card standing in the dome, as the shop deals one: a gold border, a blue
 *  rarity gem at its head, an art window with a slice in it, a cream name bar. Its light fills the glass. */
function rareCard(c: Ctx, r: number): void {
  c.save();
  c.translate(2, -r * 0.2);
  c.rotate(0.14);
  const cw = r * 0.6;
  const ch = r * 0.86;
  glowAt(c, 0, 0, r * 1.1, '#3aa0ff', 0.26);
  // its edge: the card has a thickness, its side lit pale by the core
  c.fillStyle = '#c8a860';
  c.beginPath();
  c.roundRect(-cw / 2 + 2, -ch / 2 + 3, cw + 3, ch + 1, 3);
  c.fill();
  // the gold border
  const bg = c.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2);
  bg.addColorStop(0, '#fff2b0');
  bg.addColorStop(0.35, '#f0b840');
  bg.addColorStop(0.7, '#b07818');
  bg.addColorStop(1, '#ffe08a');
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(-cw / 2, -ch / 2, cw, ch, 3);
  c.fill();
  c.strokeStyle = '#3a2408';
  c.lineWidth = 1.2;
  c.stroke();
  // the art window: a Rare's blue, a pizza slice in it
  const wx = -cw / 2 + 4;
  const wy = -ch / 2 + 9;
  const ww = cw - 8;
  const wh = ch * 0.52;
  const ig = c.createRadialGradient(0, wy + wh * 0.45, 0, 0, wy + wh * 0.45, ww * 0.7);
  ig.addColorStop(0, '#7ac8ff');
  ig.addColorStop(0.5, '#2a6ae0');
  ig.addColorStop(1, '#0e2a7a');
  c.fillStyle = ig;
  c.fillRect(wx, wy, ww, wh);
  c.strokeStyle = '#5a3a0a';
  c.lineWidth = 1;
  c.strokeRect(wx, wy, ww, wh);
  c.save();
  c.translate(0, wy + wh * 0.5);
  c.fillStyle = '#f2c24a';
  c.beginPath();
  c.moveTo(-ww * 0.32, -wh * 0.3);
  c.quadraticCurveTo(0, -wh * 0.44, ww * 0.32, -wh * 0.3);
  c.lineTo(0, wh * 0.36);
  c.closePath();
  c.fill();
  c.strokeStyle = '#4a2a08';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = '#c88a3a';
  c.beginPath();
  c.moveTo(-ww * 0.34, -wh * 0.3);
  c.quadraticCurveTo(0, -wh * 0.48, ww * 0.34, -wh * 0.3);
  c.quadraticCurveTo(0, -wh * 0.36, -ww * 0.34, -wh * 0.3);
  c.fill();
  c.fillStyle = '#c8301e';
  for (const [px, py] of [[-ww * 0.1, -wh * 0.16], [ww * 0.12, -wh * 0.14], [0, wh * 0.06]] as const) {
    c.beginPath();
    c.arc(px, py, ww * 0.07, 0, TAU);
    c.fill();
  }
  c.restore();
  // the rarity gem on the border's head
  c.save();
  c.translate(0, -ch / 2 + 1);
  const gg = c.createLinearGradient(-6, -6, 6, 6);
  gg.addColorStop(0, '#e8f8ff');
  gg.addColorStop(0.4, '#3aa0ff');
  gg.addColorStop(1, '#0a2a8a');
  c.fillStyle = gg;
  c.beginPath();
  c.moveTo(0, -7);
  c.lineTo(6.5, 0);
  c.lineTo(0, 7);
  c.lineTo(-6.5, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = '#3a2408';
  c.lineWidth = 1;
  c.stroke();
  c.restore();
  // the name bar and the text lines
  c.fillStyle = '#fff1d6';
  c.fillRect(wx, wy + wh + 4, ww, ch * 0.3);
  c.fillStyle = rgba('#2a1a40', 0.9);
  c.fillRect(-cw * 0.3, wy + wh + 9, cw * 0.6, 2.4);
  c.fillStyle = rgba('#2a2a50', 0.7);
  c.fillRect(-cw * 0.26, wy + wh + 15, cw * 0.52, 1.6);
  c.fillRect(-cw * 0.2, wy + wh + 20, cw * 0.4, 1.6);
  c.restore();
}

// ——— the cabinet ———

function cabinet(ctx: Ctx, r: R): void {
  // the back panel: a dark printed board, a faint pattern of stars on it
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#080a18', { vary: 0.35, cells: 5, warm: '#141028', cool: '#050816', mottle: 0.4, seed: 4 });
  ctx.fillStyle = rgba('#5a6aff', 0.05);
  for (let j = 0; j < 7; j++) {
    for (let i = 0; i < 12; i++) {
      const x = 22 + i * 48 + (j % 2) * 24;
      const y = 30 + j * 34;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 ? 3 : 7;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  // the panel's seams and the back corner where it meets the side glass
  for (const x of [70, 150, 420, 490]) {
    ctx.strokeStyle = rgba('#000000', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEAP);
    ctx.stroke();
    // its edge catching the capsule's light
    ctx.strokeStyle = rgba('#4a8aff', 0.22);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + (x < CAP.x ? 1.5 : -1.5), 30);
    ctx.lineTo(x + (x < CAP.x ? 1.5 : -1.5), HEAP);
    ctx.stroke();
  }
  // the capsule's reflection in the back panel's gloss, soft
  glowAt(ctx, CAP.x + 18, CAP.y - 30, 120, '#2a6aff', 0.1);
  L.surround(ctx, 1);
  // the machine's speaker grilles either side on the back panel: perforated steel in a bevelled frame, each hole's
  // lower lip catching the capsule's blue
  for (const gx of [34, 404]) grille(ctx, gx, 64, 122, 96);
  // depth: the cabinet's inner corners where the side glass runs back to the panel, and the capsule's light hanging
  // in the air in front of the panel as a haze, densest low over the heap
  for (const [x0, x1] of [[18, 26], [W - 18, W - 26]] as const) {
    ctx.strokeStyle = rgba('#5a8aff', 0.25);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, 40);
    ctx.lineTo(x1, HEAP);
    ctx.stroke();
  }
  const hz = ctx.createLinearGradient(0, 60, 0, HEAP + 10);
  hz.addColorStop(0, rgba('#2a5ad0', 0));
  hz.addColorStop(1, rgba('#2a5ad0', 0.14));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = hz;
  ctx.fillRect(0, 60, W, HEAP - 50);
  ctx.restore();
  // the header's neon strip under the gantry, pink, seen from inside the cabinet: a tube in its clips, glowing down
  neon(ctx);
  // the gantry: two chrome rails across the top, the trolley on them
  for (const y of [6, 20]) {
    L.lit(ctx, { x: 0, y: y - 6, w: W, h: 12 }, (c) => {
      solid(c, (p) => p.rect(-4, y - 3.5, W + 8, 7), { x: 0, y: y - 4, w: W, h: 8 }, 'chrome', '#9aa4b8', { line: CARD_LINE * 0.6, ink: INK });
    }, { a: 1.1, rim: 0.6 });
  }
  L.lit(ctx, { x: TROLLEY.x - 30, y: 0, w: 60, h: 34 }, (c) => {
    solid(c, (p) => p.roundRect(TROLLEY.x - 24, 2, 48, 24, 4), { x: TROLLEY.x - 24, y: 2, w: 48, h: 24 }, 'iron', '#4a4e60', { line: CARD_LINE * 0.7, ink: INK });
    for (const dx of [-14, 14]) {
      c.fillStyle = '#b8c0d0';
      c.beginPath();
      c.arc(TROLLEY.x + dx, 14, 3, 0, TAU);
      c.fill();
    }
  }, { a: 1.2, rim: 0.8 });
  // the corner posts of the cabinet, chrome, framing the window
  for (const [x0, w] of [[0, 16], [W - 16, 16]] as const) {
    L.lit(ctx, { x: x0 - 2, y: 0, w: w + 4, h: H }, (c) => {
      solid(c, (p) => p.rect(x0, -4, w, H + 8), { x: x0, y: 0, w, h: H }, 'chrome', '#6a7088', { line: CARD_LINE * 0.7, ink: INK });
    }, { a: 1, rim: 1, rimW: 2.5 });
  }
  // the posts' chaser bulbs, warm amber, every other one lit
  for (const x of [8, W - 8]) {
    for (let y = 44, i = 0; y < H - 10; y += 26, i++) {
      const on = (i + (x < W / 2 ? 0 : 1)) % 2 === 0;
      if (on) glowAt(ctx, x, y, 16, '#ffa040', 0.35);
      const bg = ctx.createRadialGradient(x - 1, y - 1, 0, x, y, 4.2);
      bg.addColorStop(0, on ? '#fff4d0' : '#8a6a4a');
      bg.addColorStop(0.5, on ? '#ffb040' : '#4a3020');
      bg.addColorStop(1, on ? '#a04a10' : '#1a1008');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

/** A speaker grille on the back panel: a bevelled steel frame round a perforated sheet. */
function grille(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  L.lit(ctx, { x: x - 4, y: y - 4, w: w + 8, h: h + 8 }, (c) => {
    solid(c, (p) => p.roundRect(x, y, w, h, 8), { x, y, w, h }, 'iron', '#3a3e52', { line: CARD_LINE * 0.6, ink: INK });
    c.fillStyle = '#121420';
    c.beginPath();
    c.roundRect(x + 7, y + 7, w - 14, h - 14, 5);
    c.fill();
    // the sheet sits sunk in its frame: a shadow under the frame's top lip, a lit lower lip
    c.fillStyle = rgba('#000000', 0.55);
    c.fillRect(x + 8, y + 7, w - 16, 4);
    c.fillStyle = rgba('#8aa0d0', 0.35);
    c.fillRect(x + 8, y + h - 9, w - 16, 1.5);
    for (let yy = y + 14; yy < y + h - 10; yy += 8) {
      for (let xx = x + 14 + ((yy - y) % 16 ? 4 : 0); xx < x + w - 10; xx += 8) {
        c.fillStyle = '#4a5068';
        c.beginPath();
        c.arc(xx, yy, 2.6, 0, TAU);
        c.fill();
        c.fillStyle = '#05060c';
        c.beginPath();
        c.arc(xx, yy - 0.5, 2, 0, TAU);
        c.fill();
      }
    }
    // four screws
    for (const [sx, sy] of [[x + 4.5, y + 4.5], [x + w - 4.5, y + 4.5], [x + 4.5, y + h - 4.5], [x + w - 4.5, y + h - 4.5]] as const) {
      c.fillStyle = '#9aa4b8';
      c.beginPath();
      c.arc(sx, sy, 2, 0, TAU);
      c.fill();
    }
  }, { a: 1.9, rim: 1, rimW: 2.5, shadeK: 1, also: [{ ...ARCADE, a: 0.9 }] });
}

/** The header's pink neon strip across the cabinet's top, under the gantry: its glow on the back panel, the tube with
 *  a white-hot core, and its dark clips. */
function neon(ctx: Ctx): void {
  const y = 34;
  glowAt(ctx, W / 2, y + 6, 260, '#ff3a9a', 0.22, 0.26);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [w, col, a] of [[14, '#ff2a8a', 0.18], [7, '#ff4aa8', 0.45], [3.4, '#ff9ad0', 0.95], [1.3, '#ffffff', 0.9]] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(26, y);
    ctx.lineTo(W - 26, y);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#14141e';
  for (let x = 60; x < W - 40; x += 92) {
    ctx.fillRect(x - 3, y - 4, 6, 8);
  }
  // a row of warm chaser bulbs under it, every other one lit (none behind the claw)
  for (let x = 52, i = 0; x < W - 40; x += 28, i++) {
    if (Math.abs(x - HUB.x) < 50) continue;
    const on = i % 2 === 0;
    if (on) glowAt(ctx, x, y + 13, 14, '#ffa040', 0.4);
    const bg = ctx.createRadialGradient(x - 1, y + 12, 0, x, y + 13, 3.6);
    bg.addColorStop(0, on ? '#fff4d0' : '#8a6a4a');
    bg.addColorStop(0.5, on ? '#ffb040' : '#4a3020');
    bg.addColorStop(1, on ? '#a04a10' : '#1a1008');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(x, y + 13, 3.6, 0, TAU);
    ctx.fill();
  }
}

// ——— the heap ———

/** A plush topping: a soft stitched toy with a face, sitting in the heap. */
interface Plush {
  kind: 'slice' | 'mushroom' | 'tomato' | 'olive' | 'dough' | 'pepper';
  x: number;
  y: number;
  s: number;
  rot: number;
}
const PLUSH: Plush[] = [
  // the back of the heap, under the capsule
  { kind: 'dough', x: 224, y: 230, s: 42, rot: 0.1 },
  { kind: 'olive', x: 352, y: 228, s: 34, rot: -0.3 },
  { kind: 'tomato', x: 46, y: 224, s: 46, rot: -0.2 },
  { kind: 'mushroom', x: 522, y: 222, s: 50, rot: 0.15 },
  // banked up behind the two capsules
  { kind: 'tomato', x: 106, y: 206, s: 52, rot: 0.2 },
  { kind: 'mushroom', x: 466, y: 204, s: 56, rot: -0.15 },
  // the near heap (open under the capsule, where its light pools), low, clear of the two capsules
  { kind: 'slice', x: 34, y: 282, s: 54, rot: -0.35 },
  { kind: 'slice', x: 214, y: 288, s: 56, rot: 0.2 },
  { kind: 'dough', x: 354, y: 288, s: 50, rot: 0.1 },
  { kind: 'pepper', x: 98, y: 286, s: 52, rot: 0.25 },
  { kind: 'olive', x: 472, y: 290, s: 44, rot: 0.5 },
  { kind: 'dough', x: 524, y: 282, s: 60, rot: -0.15 },
];

/** A plush's outline in its own frame (s across). */
function plushShape(kind: Plush['kind'], s: number): (p: P) => void {
  switch (kind) {
    case 'slice':
      return (p) => {
        p.moveTo(-s * 0.5, -s * 0.32);
        p.quadraticCurveTo(0, -s * 0.5, s * 0.5, -s * 0.32);
        p.quadraticCurveTo(s * 0.12, s * 0.2, 0, s * 0.46);
        p.quadraticCurveTo(-s * 0.12, s * 0.2, -s * 0.5, -s * 0.32);
        p.closePath();
      };
    case 'mushroom':
      return (p) => {
        p.moveTo(-s * 0.5, 0);
        p.bezierCurveTo(-s * 0.5, -s * 0.55, s * 0.5, -s * 0.55, s * 0.5, 0);
        p.quadraticCurveTo(s * 0.2, s * 0.06, s * 0.18, s * 0.08);
        p.lineTo(s * 0.2, s * 0.42);
        p.quadraticCurveTo(0, s * 0.5, -s * 0.2, s * 0.42);
        p.lineTo(-s * 0.18, s * 0.08);
        p.quadraticCurveTo(-s * 0.2, s * 0.06, -s * 0.5, 0);
        p.closePath();
      };
    case 'pepper':
      return (p) => {
        p.moveTo(-s * 0.42, -s * 0.1);
        p.bezierCurveTo(-s * 0.5, -s * 0.5, s * 0.5, -s * 0.5, s * 0.42, -s * 0.1);
        p.bezierCurveTo(s * 0.5, s * 0.3, s * 0.2, s * 0.45, 0, s * 0.4);
        p.bezierCurveTo(-s * 0.2, s * 0.45, -s * 0.5, s * 0.3, -s * 0.42, -s * 0.1);
        p.closePath();
      };
    default: {
      const ry = kind === 'olive' ? 0.38 : kind === 'dough' ? 0.42 : 0.46;
      return (p) => p.ellipse(0, 0, s * 0.5, s * ry, 0, 0, TAU);
    }
  }
}

const PLUSH_COL: Record<Plush['kind'], string> = {
  slice: '#f2c24a',
  mushroom: '#e8dcc8',
  tomato: '#e0402a',
  olive: '#3a4a2a',
  dough: '#f0dcb4',
  pepper: '#4a9a3a',
};

function plush(ctx: Ctx, o: Plush): void {
  const { x, y, s, rot } = o;
  const shape = plushShape(o.kind, s);
  const box = { x: x - s * 0.8, y: y - s * 0.8, w: s * 1.6, h: s * 1.6 };
  L.contact(ctx, x + 2, y + s * 0.4, s * 0.45, s * 0.1, 0.7);
  L.lit(ctx, box, (c) => {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    solid(c, shape, { x: -s * 0.55, y: -s * 0.55, w: s * 1.1, h: s * 1.1 }, 'plush', PLUSH_COL[o.kind], { line: CARD_LINE * 0.55, ink: mix(PLUSH_COL[o.kind], INK, 0.75) });
    // the toy's details: the slice's crust and pepperoni, the mushroom's cap, the tomato's and the pepper's stalks, the olive's hole
    if (o.kind === 'slice') {
      solid(c, (p) => {
        p.moveTo(-s * 0.52, -s * 0.32);
        p.quadraticCurveTo(0, -s * 0.52, s * 0.52, -s * 0.32);
        p.quadraticCurveTo(0, -s * 0.38, -s * 0.52, -s * 0.32);
        p.closePath();
      }, { x: -s * 0.52, y: -s * 0.52, w: s * 1.04, h: s * 0.24 }, 'plush', '#c88a3a', { line: CARD_LINE * 0.6, ink: INK });
      for (const [px, py] of [[-s * 0.18, -s * 0.18], [s * 0.2, -s * 0.2], [s * 0.02, s * 0.06]] as const) {
        solid(c, (p) => p.arc(px, py, s * 0.08, 0, TAU), { x: px - s * 0.08, y: py - s * 0.08, w: s * 0.16, h: s * 0.16 }, 'plush', '#c8301e', { line: CARD_LINE * 0.4, ink: INK });
      }
    } else if (o.kind === 'mushroom') {
      solid(c, (p) => {
        p.moveTo(-s * 0.5, 0);
        p.bezierCurveTo(-s * 0.5, -s * 0.55, s * 0.5, -s * 0.55, s * 0.5, 0);
        p.quadraticCurveTo(0, s * 0.1, -s * 0.5, 0);
        p.closePath();
      }, { x: -s * 0.5, y: -s * 0.42, w: s, h: s * 0.48 }, 'plush', '#a8683a', { line: CARD_LINE * 0.6, ink: INK });
    } else if (o.kind === 'tomato' || o.kind === 'pepper') {
      solid(c, (p) => {
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.55;
          p.moveTo(0, -s * 0.4);
          p.lineTo(Math.cos(a) * s * 0.2, -s * 0.4 + Math.sin(a) * s * 0.06 + s * 0.06);
        }
        p.rect(-s * 0.03, -s * 0.52, s * 0.06, s * 0.14);
      }, { x: -s * 0.2, y: -s * 0.52, w: s * 0.4, h: s * 0.2 }, 'plush', '#2a7a2a', { line: CARD_LINE * 0.4, ink: INK });
    } else if (o.kind === 'olive') {
      c.fillStyle = '#14180c';
      c.beginPath();
      c.ellipse(s * 0.18, -s * 0.12, s * 0.1, s * 0.07, 0, 0, TAU);
      c.fill();
    }
    // the seams, stitched: a sunk line with its stitches across it, and the fabric's soft fold beside it
    for (const [x0, y0, x1, y1, qx, qy] of [[-s * 0.34, s * 0.22, s * 0.34, s * 0.22, 0, s * 0.34], [-s * 0.3, -s * 0.24, -s * 0.36, s * 0.16, -s * 0.44, -s * 0.04]] as const) {
      c.strokeStyle = rgba('#000000', 0.3);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(qx, qy, x1, y1);
      c.stroke();
      c.strokeStyle = rgba('#ffffff', 0.45);
      c.lineWidth = 0.9;
      c.setLineDash([1.6, 2.6]);
      c.stroke();
      c.setLineDash([]);
    }
    // the fleece's nap: fine soft flecks
    for (let i = 0; i < Math.floor(s * 0.6); i++) {
      const a = (i * 2.399) % TAU;
      const d = Math.sqrt((i * 0.618) % 1) * s * 0.4;
      c.fillStyle = rgba(i % 2 ? '#ffffff' : '#000000', 0.08);
      c.fillRect(Math.cos(a) * d, Math.sin(a) * d * 0.8, 1.4, 1.4);
    }
    const fy = o.kind === 'slice' ? -s * 0.02 : o.kind === 'mushroom' ? s * 0.24 : s * 0.05;
    const e = s * 0.11;
    for (const ex of [-e, e]) {
      c.fillStyle = '#0a0a12';
      c.beginPath();
      c.arc(ex, fy, s * 0.045, 0, TAU);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(ex - s * 0.012, fy - s * 0.015, s * 0.014, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#0a0a12';
    c.lineWidth = Math.max(1, s * 0.025);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, fy + s * 0.04, s * 0.06, 0.3, Math.PI - 0.3);
    c.stroke();
    c.restore();
  }, { a: 1.3, rim: 1, rimW: 3, shadeK: 1, also: [ARCADE] });
}

/** The heap: a bank of soft dark plush going back into the cabinet, the toys on it, and the two ordinary capsules. */
function heap(ctx: Ctx, r: R): void {
  // the far bank: soft lumps in the dark
  L.lit(ctx, { x: 0, y: HEAP - 30, w: W, h: H - HEAP + 30 }, (c) => {
    const cols = ['#3a2a5a', '#2a3a6a', '#5a2a4a', '#2a4a4a', '#4a3a2a'];
    for (let i = 0; i < 46; i++) {
      const x = (i / 45) * W + (r() - 0.5) * 20;
      const y = HEAP + 4 + r() * 20;
      const s = 26 + r() * 24;
      solid(c, (p) => p.ellipse(x, y, s * 0.6, s * 0.4, (r() - 0.5) * 0.6, 0, TAU), { x: x - s * 0.6, y: y - s * 0.4, w: s * 1.2, h: s * 0.8 }, 'plush', cols[i % cols.length], { line: CARD_LINE * 0.5, ink: INK });
    }
    c.fillStyle = '#1a1430';
    c.fillRect(0, HEAP + 26, W, H - HEAP);
    // and on down to the glass: more rows of lumps, bigger as they come nearer, so there's no floor, only toys
    for (const [y0, n, s0] of [[HEAP + 34, 30, 34], [HEAP + 60, 22, 46]] as const) {
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * W + (r() - 0.5) * 24;
        const y = y0 + r() * 14;
        const s = s0 + r() * 20;
        solid(c, (p) => p.ellipse(x, y, s * 0.6, s * 0.42, (r() - 0.5) * 0.6, 0, TAU), { x: x - s * 0.6, y: y - s * 0.42, w: s * 1.2, h: s * 0.84 }, 'plush', cols[(i * 3) % cols.length], { line: CARD_LINE * 0.5, ink: INK });
      }
    }
  }, { a: 1.2, rim: 0.9, rimW: 2.5, shadeK: 0.8, also: [{ ...ARCADE, a: 0.25 }] });
  // the rare capsule's pool on the heap below it
  L.pool(ctx, CAP.x, HEAP + 34, 320, 80, 0.75);
  for (const o of PLUSH.slice(0, 6)) plush(ctx, o);
  // the arcade's warm light through the front glass, low across the near toys
  lightPool(ctx, W / 2, H + 20, 330, 70, '#ffa050', 0.3);
  // the rare one's light focused through its shell onto the heap below: a caustic
  caustic(ctx, CAP.x, HEAP + 38, 120, 26);
  // the two ordinary capsules, sat up on the heap, whole: red on the left, green on the right, each warm-lit from the
  // arcade in front and rimmed blue on the side facing the rare one
  for (const o of SPARES) {
    L.contact(ctx, o.x, o.y + o.r * 0.82, o.r * 1.1, 10, 1);
    L.lit(ctx, { x: o.x - o.r - 10, y: o.y - o.r - 10, w: o.r * 2 + 20, h: o.r * 2 + 20 }, (c) => capsule(c, o.x, o.y, o.r, o.rot, { shell: o.shell, inside: (cc, rr) => trinket(cc, rr, o.toy) }), { a: 1.35, rim: 1, rimW: 3.5, shadeK: 1, also: [{ ...ARCADE, a: 1.1 }] });
    // the plastic's own colour glowing back, and a hard window glint on the dome
    glowAt(ctx, o.x, o.y + o.r * 0.3, o.r * 0.9, o.shell, 0.16);
    twinkle(ctx, o.x - o.r * 0.38, o.y - o.r * 0.55, 8, 0.85);
  }
  for (const o of PLUSH.slice(6)) plush(ctx, o);
  // the moment it came free: a ring of its light still running out along the heap, glints thrown off the plush
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.ellipse(CAP.x, HEAP + 40, 230, 30, 0, 0.05, Math.PI - 0.05);
  ctx.strokeStyle = rgba('#3a9cff', 0.3);
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = rgba('#bfe6ff', 0.45);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  for (const [x, y, sz] of [[160, 250, 9], [412, 250, 10], [262, 290, 8], [330, 286, 9]] as const) twinkle(ctx, x, y, sz, 0.8, 0, '#d8f0ff');
}

/** The two ordinary capsules on the heap. */
const SPARES = [
  { x: 166, y: 232, r: 42, rot: 0.3, shell: '#ff4a38', toy: '#ffd050' },
  { x: 412, y: 234, r: 40, rot: -0.36, shell: '#5ae860', toy: '#ff6ab0' },
];

/** The caustic's net: each cell a loose closed loop round a jittered point, flattened into the heap's perspective (its
 *  middle, its radius, its line's width, its points). The still strokes them; the ambient ripples light along them. */
function causticCells(x: number, y: number, rx: number, ry: number): { x: number; y: number; r: number; w: number; pts: [number, number][] }[] {
  const out: { x: number; y: number; r: number; w: number; pts: [number, number][] }[] = [];
  const cell = 15;
  for (let gy = -3; gy <= 3; gy++) {
    for (let gx = -9; gx <= 9; gx++) {
      const h1 = hash(gx + 40, gy + 7);
      const h2 = hash(gy + 13, gx + 91);
      const cx = x + (gx + (gy % 2) * 0.5 + (h1 - 0.5) * 0.6) * cell;
      const cy = y + (gy + (h2 - 0.5) * 0.5) * cell * (ry / rx) * 2.2;
      const rr = cell * (0.55 + h1 * 0.25);
      const pts: [number, number][] = [];
      for (let a = 0; a < 12; a++) {
        const t = (a / 12) * TAU;
        const w = 1 + Math.sin(t * 3 + h1 * 9) * 0.18 + Math.sin(t * 2 + h2 * 7) * 0.12;
        pts.push([cx + Math.cos(t) * rr * w, cy + Math.sin(t) * rr * w * (ry / rx) * 2.2]);
      }
      out.push({ x: cx, y: cy, r: rr, w: 0.8 + h2 * 1.2, pts });
    }
  }
  return out;
}

/** The rare capsule's light focused through its shell onto the heap: a bright web of caustic lines and a hot centre,
 *  in an ellipse. */
function caustic(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y, rx * 0.9, '#3a9cff', 0.35, ry / rx);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.clip();
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, rgba('#dff4ff', 0.75));
  g.addColorStop(0.5, rgba('#7cc4ff', 0.45));
  g.addColorStop(1, rgba('#3a9cff', 0));
  ctx.strokeStyle = g;
  ctx.lineJoin = 'round';
  // a net of wobbly cells (the light bunched where the shell's curve focuses it): where loops cross, the lines brighten
  for (const c of causticCells(x, y, rx, ry)) {
    ctx.lineWidth = c.w;
    ctx.beginPath();
    c.pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
  glowAt(ctx, x, y, rx * 0.3, '#e8f6ff', 0.5, ry / rx);
}

/** An ordinary capsule's prize: a small toy ball, dim. */
function trinket(c: Ctx, r: number, col: string): void {
  c.fillStyle = mix(col, '#000000', 0.35);
  c.beginPath();
  c.arc(r * 0.05, -r * 0.08, r * 0.36, 0, TAU);
  c.fill();
  c.fillStyle = rgba('#ffffff', 0.3);
  c.beginPath();
  c.arc(-r * 0.08, -r * 0.2, r * 0.1, 0, TAU);
  c.fill();
}

/** The front glass's streaks of reflection, faint, clear of the capsule. */
function glass(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, w, a] of [[40, 22, 0.06], [74, 8, 0.05], [470, 26, 0.05], [508, 9, 0.05]] as const) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba('#c8dcff', a));
    g.addColorStop(0.7, rgba('#c8dcff', a * 0.4));
    g.addColorStop(1, rgba('#c8dcff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + w, 0);
    ctx.lineTo(x + w - 60, H);
    ctx.lineTo(x - 60, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ——— the claw and its prize (the sprite) ———

/** Where a side prong's tip meets the capsule: on its equator (the seam's end), side -1 left, 1 right. */
function gripAt(side: -1 | 1): [number, number] {
  return [CAP.x + side * CAP.r * Math.cos(CAP.rot), CAP.y + side * CAP.r * Math.sin(CAP.rot)];
}

/** One of the claw's side prongs: from the hub's collar out to a knuckle above the capsule's shoulder, then down
 *  its side and in, its rubber-padded tip pressed into the capsule at the equator (where the shell and the dome meet,
 *  the one place a real claw grips a capsule). `side` -1 left, 1 right. */
function prong(ctx: Ctx, side: -1 | 1): void {
  const sx = HUB.x + side * 18;
  const sy = HUB.y + 24;
  const [gx, gy] = gripAt(side);
  const kx = CAP.x + side * (CAP.r + 26);
  const ky = CAP.y - CAP.r * 0.66;
  const cx = CAP.x + side * (CAP.r + 34);
  const cy = gy - 26;
  const tx = gx + side * 9;
  const ty = gy;
  const w0 = 15;
  const w1 = 11;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    pts.push([sx + (kx - sx) * u, sy + (ky - sy) * u - Math.sin(u * Math.PI) * 9]);
  }
  for (let i = 1; i <= 14; i++) {
    const u = i / 14;
    const a = 1 - u;
    pts.push([a * a * kx + 2 * a * u * cx + u * u * tx, a * a * ky + 2 * a * u * cy + u * u * ty]);
  }
  const outline = (p: P) => {
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[Math.max(0, i - 1)];
      const [x1, y1] = pts[Math.min(pts.length - 1, i + 1)];
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = -(y1 - y0) / l;
      const ny = (x1 - x0) / l;
      const w = w0 + (w1 - w0) * (i / (pts.length - 1));
      left.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
      right.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
    }
    p.moveTo(left[0][0], left[0][1]);
    for (const [x, y] of left) p.lineTo(x, y);
    for (const [x, y] of right.reverse()) p.lineTo(x, y);
    p.closePath();
  };
  // its shadow on the capsule's shoulder where the arm passes close
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = rgba('#081438', 0.35);
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx - side * 6, gy - 30);
  ctx.quadraticCurveTo(gx - side * 4, gy - 8, gx - side * 10, gy + 2);
  ctx.stroke();
  ctx.restore();
  // chrome, painted as a polished bar: a near-black body, a broad grey reflection, a hard white line along its top,
  // the capsule's blue mirrored along the edge that faces it, the cabinet's warm bulbs caught on its outer edge
  ctx.fillStyle = '#161a26';
  ctx.fill(pathOf(outline));
  const along = (off: number, from = 0) => {
    ctx.beginPath();
    for (let i = from; i < pts.length; i++) {
      const [x0, y0] = pts[Math.max(0, i - 1)];
      const [x1, y1] = pts[Math.min(pts.length - 1, i + 1)];
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      // + off: towards the arm's outer (upper) edge
      const nx = ((y1 - y0) / l) * side;
      const ny = (-(x1 - x0) / l) * side;
      const x = pts[i][0] + nx * off;
      const y = pts[i][1] + ny * off;
      if (i === from) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  };
  ctx.save();
  ctx.clip(pathOf(outline));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  along(1.5);
  ctx.strokeStyle = '#6a7690';
  ctx.lineWidth = w0 * 1.1;
  ctx.stroke();
  along(3);
  ctx.strokeStyle = '#b4c2da';
  ctx.lineWidth = w0 * 0.38;
  ctx.stroke();
  along(4.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  along(-1.5);
  ctx.strokeStyle = '#0c0e16';
  ctx.lineWidth = w0 * 0.35;
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  along(-4, 6);
  ctx.strokeStyle = rgba('#3aa8ff', 0.9);
  ctx.lineWidth = w0 * 0.34;
  ctx.stroke();
  along(6, 10);
  ctx.strokeStyle = rgba('#ffb050', 0.35);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke(pathOf(outline));
  // the knuckle: a bevelled pivot, a dark ring, a bright bolt head
  const [bx, by] = pts[8];
  const kg = ctx.createRadialGradient(bx - 3, by - 3, 0, bx, by, 11);
  kg.addColorStop(0, '#e8f0ff');
  kg.addColorStop(0.45, '#7a88a8');
  kg.addColorStop(1, '#1a1e2c');
  ctx.fillStyle = kg;
  ctx.beginPath();
  ctx.arc(bx, by, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#20222e';
  ctx.beginPath();
  ctx.arc(bx, by, 4.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx - 1, by - 1.2, 1.2, 0, TAU);
  ctx.fill();
  // the tip's grip pad: red rubber, squashed flat against the capsule, a dent of shadow round it on the plastic
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const dg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 18);
  dg.addColorStop(0, rgba('#04081a', 0.75));
  dg.addColorStop(1, rgba('#04081a', 0));
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.ellipse(gx - side * 2, gy, 14, 20, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(gx + side * 3, gy);
  ctx.rotate(CAP.rot);
  const pg = ctx.createLinearGradient(-side * 5, 0, side * 6, 0);
  pg.addColorStop(0, '#ff6a4a');
  pg.addColorStop(0.45, '#c8301e');
  pg.addColorStop(1, '#3a0a0a');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.roundRect(-5.5, -13, 11, 26, 4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // its grip ribs, and its edge on the capsule's side lit blue
  ctx.strokeStyle = rgba('#1a0404', 0.6);
  ctx.lineWidth = 1;
  for (const yy of [-7, -2, 3, 8]) {
    ctx.beginPath();
    ctx.moveTo(-4, yy);
    ctx.lineTo(4, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#8ad0ff', 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-side * 5, -11);
  ctx.lineTo(-side * 5, 11);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffd0c0', 0.8);
  ctx.beginPath();
  ctx.ellipse(-side * 1.5, -8, 1.6, 3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The back prong, seen through the dome behind the card: drawn into the capsule's inside before it is refracted
 *  (local units, the capsule's frame). */
function backProng(c: Ctx, r: number): void {
  c.save();
  c.lineCap = 'round';
  const path = () => {
    c.beginPath();
    c.moveTo(r * 0.18, -r * 1.02);
    c.quadraticCurveTo(r * 0.66, -r * 0.62, r * 0.58, -r * 0.24);
  };
  path();
  c.strokeStyle = '#0a1840';
  c.lineWidth = 13;
  c.stroke();
  path();
  c.strokeStyle = '#4a7ac8';
  c.lineWidth = 6;
  c.stroke();
  path();
  c.strokeStyle = rgba('#d8f0ff', 0.7);
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = '#4a2040';
  c.beginPath();
  c.ellipse(r * 0.58, -r * 0.22, 7, 4, 0, 0, TAU);
  c.fill();
  c.restore();
}

/** The claw's hub: a ribbed chrome drum on the cable, its collar over the prongs' roots. */
function hub(ctx: Ctx): void {
  const { x, y } = HUB;
  ctx.save();
  // the cable, up to the trolley
  ctx.strokeStyle = '#1a1c26';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(TROLLEY.x, 24);
  ctx.lineTo(x, y - 16);
  ctx.stroke();
  ctx.strokeStyle = rgba('#9ab0d0', 0.6);
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 2]);
  ctx.stroke();
  ctx.setLineDash([]);
  solid(ctx, (p) => p.roundRect(x - 30, y - 20, 60, 36, 7), { x: x - 30, y: y - 20, w: 60, h: 36 }, 'iron', '#3a4058', { line: CARD_LINE * 0.8, ink: INK });
  solid(ctx, (p) => p.rect(x - 31, y - 6, 62, 8), { x: x - 31, y: y - 6, w: 62, h: 8 }, 'chrome', '#c8d0e0', { line: CARD_LINE * 0.6, ink: INK });
  for (const bx of [x - 22, x + 22]) {
    ctx.fillStyle = '#d8e0f0';
    ctx.beginPath();
    ctx.arc(bx, y - 13, 2.2, 0, TAU);
    ctx.fill();
  }
  // its lit edge towards the capsule, blue
  ctx.strokeStyle = rgba('#5ab8ff', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 27, y + 15);
  ctx.lineTo(x + 27, y + 15);
  ctx.stroke();
  solid(ctx, (p) => p.ellipse(x, y + 22, 36, 11, 0, 0, TAU), { x: x - 36, y: y + 11, w: 72, h: 22 }, 'chrome', '#d4dcea', { line: CARD_LINE * 0.8, ink: INK });
  ctx.restore();
}

/** The claw with the rare capsule in its grip: the capsule, the two side prongs pressing into it at the equator (the
 *  back one is seen through the dome), then the hub and its collar over the prongs' roots. */
function grab(ctx: Ctx): void {
  heroCapsule(ctx);
  prong(ctx, -1);
  prong(ctx, 1);
  hub(ctx);
  // the light spilling out round the grip
  glowAt(ctx, CAP.x, CAP.y - 10, CAP.r * 0.9, '#3aa0ff', 0.12);
  twinkle(ctx, CAP.x - CAP.r * 0.5, CAP.y - CAP.r * 0.42, 13, 0.95);
  twinkle(ctx, CAP.x + CAP.r * 0.3, CAP.y - CAP.r * 0.02, 8, 0.9, 0.4, '#ffd890');
}

/** A cheap per-pixel hash in [0, 1). */
const hash = (i: number, j: number): number => {
  const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** 0 … 1 … 0 across a band of half-width w round c. */
const band = (t: number, c: number, w: number): number => Math.max(0, 1 - Math.abs(t - c) / w);

/** What the capsule's skin reflects, looking along (rx, ry, rz) from it (rz towards us): the inside of the cabinet. The
 *  pink neon header and the gantry's chrome rails above, the corner posts and their warm bulbs either side, the red
 *  and green capsules low on the left and right, the heap lit blue below, the front glass and the arcade's warm light
 *  behind us. Written into `out` (0…255-ish, added). */
function env(rx: number, ry: number, rz: number, out: [number, number, number]): void {
  let r = 4;
  let g = 8;
  let b = 26;
  if (ry < -0.25) {
    const t = -ry;
    const neon = band(t, 0.5, 0.07);
    r += 255 * neon;
    g += 70 * neon;
    b += 160 * neon;
    const rail = band(t, 0.74, 0.04) + band(t, 0.88, 0.035);
    r += 150 * rail;
    g += 168 * rail;
    b += 205 * rail;
  }
  const sx = Math.abs(rx);
  if (sx > 0.66 && ry > -0.5 && ry < 0.5) {
    const post = band(sx, 0.8, 0.07);
    r += 80 * post;
    g += 92 * post;
    b += 125 * post;
    const bulb = band(sx, 0.92, 0.05) * (((ry * 7 + 10) % 1) < 0.4 ? 1 : 0.1);
    r += 255 * bulb;
    g += 165 * bulb;
    b += 60 * bulb;
  }
  if (ry > 0.08 && ry < 0.62 && sx > 0.35) {
    const k = band(ry, 0.35, 0.27) * Math.min(1, (sx - 0.35) / 0.2);
    if (rx < 0) {
      r += 230 * k;
      g += 50 * k;
      b += 36 * k;
    } else {
      r += 60 * k;
      g += 210 * k;
      b += 70 * k;
    }
  }
  if (ry > 0.5) {
    const k = Math.min(1, (ry - 0.5) * 2.5);
    r += 24 * k;
    g += 60 * k;
    b += 150 * k;
  }
  if (rz > 0.2) {
    const k = Math.min(1, (rz - 0.2) * 1.5);
    r += 46 * k;
    g += 26 * k;
    b += 22 * k;
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

/** The rare capsule, modelled and lit pixel by pixel. Inside, the Rare card and its light (a white-cyan core falling to
 *  a saturated blue at the glass) and the claw's back prong behind it; through the dome that inside is seen refracted
 *  (pulled in towards the edge, so the card swells a little), with a fresnel rim. The bottom shell is translucent blue
 *  plastic lit through from inside, bright by the seam and deep at its foot, with a moulded stipple and two moulded
 *  rings. Both reflect the cabinet round them (`env`) by the fresnel: the neon header and the gantry's rails across the
 *  dome's top, the posts' bulbs at its sides, the red and green capsules low on its flanks. The seam is a bevelled lip,
 *  lit along its top and sunk in a groove under it; a hard specular from the neon above and a warm one from the
 *  arcade in front. */
function heroCapsule(ctx: Ctx): void {
  const R0 = CAP.r;
  const k = Math.min(2, pxPerUnit(ctx));
  const side = R0 * 2 + 4;
  const n = Math.ceil(side * k);
  const [, ig] = makeCanvas(n, n);
  ig.scale(k, k);
  ig.translate(R0 + 2, R0 + 2);
  ig.rotate(CAP.rot);
  const core = ig.createRadialGradient(0, -R0 * 0.05, 0, 0, -R0 * 0.05, R0 * 1.05);
  core.addColorStop(0, '#b8e8ff');
  core.addColorStop(0.22, '#5ab8ff');
  core.addColorStop(0.55, '#1e62e0');
  core.addColorStop(1, '#061450');
  ig.fillStyle = core;
  ig.fillRect(-R0 - 2, -R0 - 2, side, side);
  backProng(ig, R0);
  ig.save();
  ig.scale(1.1, 1.1);
  rareCard(ig, R0);
  ig.restore();
  const src = ig.getImageData(0, 0, n, n).data;
  const [out, og] = makeCanvas(n, n);
  const img = og.createImageData(n, n);
  const d = img.data;
  const ca = Math.cos(CAP.rot);
  const sa = Math.sin(CAP.rot);
  // the neon header's light, up and a little left, and its half-vector with us looking straight on; the arcade's warm
  // light low in front
  const half = (lx: number, ly: number, lz: number): [number, number, number] => {
    const l = Math.hypot(lx, ly, lz + 1);
    return [lx / l, ly / l, (lz + 1) / l];
  };
  const [hx, hy, hz] = half(-0.3, -0.84, 0.45);
  const [wx, wy, wz] = half(0.35, 0.55, 0.75);
  const EQ = R0 * 0.3;
  const e: [number, number, number] = [0, 0, 0];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const X = (i + 0.5) / k - (R0 + 2);
      const Y = (j + 0.5) / k - (R0 + 2);
      const dist = Math.hypot(X, Y);
      const cover = Math.max(0, Math.min(1, (R0 - dist) * k + 0.5));
      if (cover <= 0) continue;
      const nx = Math.min(1, X / R0);
      const ny = Math.min(1, Y / R0);
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const xl = X * ca + Y * sa;
      const yl = -X * sa + Y * ca;
      const eq = EQ * Math.sqrt(Math.max(0, 1 - (xl / R0) ** 2));
      const fres = (1 - nz) ** 2.2;
      const bv = yl - eq;
      let r: number;
      let g: number;
      let b: number;
      let refl: number;
      if (bv > -2.5 && bv < 3.5) {
        // the seam's lip: a rounded bead of the shell's plastic, lit on its top, rolling into shade under it
        const tilt = Math.cos(((bv + 2.5) / 6) * Math.PI);
        const lift = 0.72 + 0.34 * tilt;
        r = 110 * lift;
        g = 214 * lift;
        b = 255 * Math.min(1, lift + 0.1);
        const sp = Math.max(0, tilt) ** 5 * 150;
        r += sp;
        g += sp;
        b += sp;
        refl = 0.05;
      } else if (bv <= -2.5) {
        // the dome: the inside refracted, the glass's rim
        const si = Math.max(0, Math.min(n - 1, Math.round(i - nx * R0 * 0.16 * k * (1 - nz * 0.5))));
        const sj = Math.max(0, Math.min(n - 1, Math.round(j - ny * R0 * 0.16 * k * (1 - nz * 0.5))));
        const q = (sj * n + si) * 4;
        r = src[q] * 0.86 + 190 * fres * 0.85;
        g = src[q + 1] * 0.86 + 228 * fres * 0.85;
        b = src[q + 2] * 0.9 + 255 * fres * 0.85;
        refl = 0.16 + 0.95 * fres;
      } else {
        // the shell: lit through from inside, bright by the seam, deep at the foot, darker where it turns away
        const t = Math.max(0, Math.min(1, (yl - eq) / (R0 - eq)));
        // (and modelled by the neon above-left: its lower right turns away into a deeper blue)
        let lit = (1 - t) ** 0.85 * (0.4 + 0.6 * nz) * (0.62 + 0.5 * Math.max(0, -0.4 * nx - 0.5 * ny + 0.77 * nz));
        // the groove under the lip
        if (bv < 6) lit *= 0.45 + 0.55 * ((bv - 3.5) / 2.5);
        // its moulded stipple, and two moulded rings round its foot (a lit edge over a shaded one)
        lit *= 1 + (hash(i, j) - 0.5) * 0.26 + (hash(i >> 2, j >> 2) - 0.5) * 0.12;
        const u = yl / R0;
        if (u > 0.5 && u < 0.86) lit += Math.sin((u - 0.5) * 34) * 0.06 * band(u, 0.68, 0.18);
        r = 8 + 110 * lit;
        g = 30 + 190 * lit;
        b = 110 + 145 * Math.min(1, lit * 1.1 + 0.1);
        // a little of the inside's light through the plastic, and its own fresnel rim
        const q = (j * n + i) * 4;
        r += src[q] * 0.12 + 60 * fres * 0.7;
        g += src[q + 1] * 0.12 + 150 * fres * 0.7;
        b += src[q + 2] * 0.12 + 255 * fres * 0.7;
        refl = 0.1 + 0.7 * fres;
      }
      // the cabinet, mirrored in its skin
      env(2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1, e);
      const keep = 1 - refl * 0.45;
      r = r * keep + e[0] * refl;
      g = g * keep + e[1] * refl;
      b = b * keep + e[2] * refl;
      // the arcade's warm light from low in front, a rim along its lower edge (the counter to the blue)
      const wr = (1 - nz) ** 1.4 * Math.max(0, ny * 0.8 - nx * 0.45);
      r += 255 * wr * 1.25;
      g += 140 * wr * 1.25;
      b += 40 * wr * 1.25;
      const nh = Math.max(0, nx * hx + ny * hy + nz * hz);
      const spec = nh ** 70 * 1.1 + nh ** 9 * 0.1;
      const nw = Math.max(0, nx * wx + ny * wy + nz * wz) ** 60 * 0.55;
      r += 255 * spec + 255 * nw;
      g += 255 * spec + 190 * nw;
      b += 255 * spec + 120 * nw;
      const p = (j * n + i) * 4;
      d[p] = r > 255 ? 255 : r;
      d[p + 1] = g > 255 ? 255 : g;
      d[p + 2] = b > 255 ? 255 : b;
      d[p + 3] = cover * 255;
    }
  }
  og.putImageData(img, 0, 0);
  ctx.drawImage(out, CAP.x - R0 - 2, CAP.y - R0 - 2, side, side);
  // let the two scratch canvases' backing stores go now, not at the next collection
  ig.canvas.width = 0;
  out.width = 0;
  // a fine dark edge round the shell's foot and the dome's top, and a few hairline scuffs on the glass and the shell
  ctx.save();
  ctx.translate(CAP.x, CAP.y);
  ctx.rotate(CAP.rot);
  ctx.strokeStyle = rgba('#02081e', 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, R0 - 0.3, 0.05, Math.PI - 0.05);
  ctx.stroke();
  ctx.strokeStyle = rgba('#02081e', 0.55);
  ctx.beginPath();
  ctx.arc(0, 0, R0 - 0.3, Math.PI + 0.05, TAU - 0.05);
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8f6ff', 0.5);
  ctx.lineWidth = 0.9;
  for (const [a0, a1, rr] of [[3.5, 3.75, 0.82], [4.9, 5.25, 0.7], [5.6, 5.8, 0.9], [3.9, 4.05, 0.55], [0.5, 0.75, 0.8], [2.2, 2.4, 0.72]] as const) {
    ctx.beginPath();
    ctx.arc(0, 0, R0 * rr, a0, a1);
    ctx.stroke();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R0 - 1, 0, TAU);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // the pink neon header bent across the dome's top, in two runs either side of the card, a white core in each
  for (const [a0, a1] of [[1.1, 1.34], [1.72, 1.92]] as const) {
    for (const [w, col, a] of [[7, '#ff3a9a', 0.32], [3, '#ff8ac8', 0.7], [1, '#ffffff', 0.8]] as const) {
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.ellipse(0, -R0 * 0.12, R0 * 0.8, R0 * 0.66, 0, Math.PI * a0, Math.PI * a1);
      ctx.stroke();
    }
  }
  // the right-hand speaker grille, a bent window of dots on the dome's right shoulder
  ctx.save();
  ctx.translate(R0 * 0.6, -R0 * 0.36);
  ctx.transform(0.75, 0.28, -0.1, 0.9, 0, 0);
  ctx.strokeStyle = rgba('#bfe0ff', 0.32);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-14, -18, 28, 34, 4);
  ctx.stroke();
  ctx.fillStyle = rgba('#bfe0ff', 0.28);
  for (let yy = -12; yy < 14; yy += 5) {
    for (let xx = -9; xx < 11; xx += 5) ctx.fillRect(xx, yy, 1.4, 1.4);
  }
  ctx.restore();
  // a fresnel edge round the whole silhouette, strongest on the side towards the neon
  ctx.strokeStyle = rgba('#9adcff', 0.28);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, R0 - 2.5, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8f6ff', 0.4);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, R0 - 2, Math.PI * 0.9, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
  // a thumbprint on the shell's lower left, where the last player's hand was: a matte oval and its ridges
  ctx.save();
  ctx.translate(-R0 * 0.42, R0 * 0.55);
  ctx.rotate(0.6);
  ctx.fillStyle = rgba('#0a1a4a', 0.24);
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#d8f0ff', 0.26);
  ctx.lineWidth = 0.8;
  for (let q = 2.5; q < 12; q += 2.2) {
    ctx.beginPath();
    ctx.ellipse(0.5, 0.3, q, q * 0.68, 0, 0.3, TAU - 0.6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

const GRAB_BOX = { x: CAP.x - CAP.r - 52, y: 0, w: CAP.r * 2 + 104, h: CAP.y + CAP.r + 18 };

function world(ctx: Ctx, r: R): void {
  cabinet(ctx, r);
  // the capsule's light, behind it
  L.bloom(ctx, 0.42, 90);
  heap(ctx, r);
  glass(ctx);
}

export const PICKRARE_CARD: CardSceneSpec = {
  id: 'pickrare',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 160, r: 140 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'grab', motion: 'sprite', box: GRAB_BOX, draw: (ctx) => grab(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22 }),
  shade: L.shade({ w: W, h: H }, 0.5),
};

/** The chaser bulbs in the order the chase runs: up the left post, along the header, down the right post (only those
 *  above the heap: it hides the posts' lower ones). */
const BULBS: [number, number][] = (() => {
  const post = (x: number) => Array.from({ length: 7 }, (_, i) => [x, 44 + i * 26] as [number, number]);
  const head: [number, number][] = [];
  for (let x = 52; x < W - 40; x += 28) if (Math.abs(x - HUB.x) >= 50) head.push([x, 47]);
  return [...post(8).reverse(), ...head, ...post(W - 8)];
})();

/** The ambient (all loop, under the beat): the cabinet's chaser bulbs running round it in packets, the caustic's net
 *  rippling as the capsule's light shifts through its shell, and the claw swaying a little on its cable. */
function pickAmbient(k: CardLive): RareAmbient {
  const g = k.sprite('grab');
  const cells = causticCells(CAP.x, HEAP + 38, 120, 26).map((c) => ({ ...c, d: Math.hypot((c.x - CAP.x) / 120, (c.y - HEAP - 38) / 26), ph: hash(c.x, c.y) }));
  /** The chase: packets 5 bulbs apart, each bulb lighting 11 times a loop. */
  const CHASE = 11;
  const GAP = 5;
  return {
    update(p) {
      // (a slow sway from the trolley, on top of the beat's swing)
      g.rotation += 0.02 * Math.sin(TAU * p);
    },
    draw(ctx, p) {
      BULBS.forEach(([x, y], i) => {
        const a = (0.5 + 0.5 * Math.cos(TAU * (CHASE * p - i / GAP))) ** 6;
        if (a < 0.02) return;
        glowFast(ctx, x, y, 15, '#ffa040', 0.5 * a);
        glowFast(ctx, x, y, 5, '#fff4d0', 0.85 * a);
      });
      // the caustic: light running out through its net from under the capsule, three ripples a loop; kept to its pool and
      // off what stands in front of it (the capsule as it sways, the two on the heap, the near toys)
      const c = Math.cos(g.rotation);
      const s = Math.sin(g.rotation);
      const cx = TROLLEY.x + (CAP.x - TROLLEY.x) * c - (CAP.y - TROLLEY.y) * s + g.x;
      const cy = TROLLEY.y + (CAP.x - TROLLEY.x) * s + (CAP.y - TROLLEY.y) * c + g.y;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(CAP.x, HEAP + 38, 120, 26, 0, 0, TAU);
      ctx.clip();
      for (const [ox, oy, orr] of [[cx, cy, CAP.r + 3], ...SPARES.map((o) => [o.x, o.y, o.r + 3]), [214, 290, 27], [354, 290, 26]] as const) {
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.arc(ox, oy, orr, 0, TAU);
        ctx.clip('evenodd');
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round';
      for (const cl of cells) {
        const a = (0.5 + 0.5 * Math.sin(TAU * (3 * p - cl.d * 1.4 + cl.ph * 0.3))) ** 3 * (1 - 0.6 * Math.min(1, cl.d));
        if (a < 0.03) continue;
        ctx.strokeStyle = rgba('#cfeaff', 0.75 * a);
        ctx.lineWidth = cl.w + 0.6;
        ctx.beginPath();
        cl.pts.forEach(([px, py], j) => (j === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.8;

registerCardScene(
  PICKRARE_CARD,
  rareLive({
    loop: 5.5,
    at: 2,
    dur: DUR,
    sprites: { grab: 1 },
    ambient: pickAmbient,
    setup(k) {
      const g = k.sprite('grab');
      g.pivot = [TROLLEY.x, TROLLEY.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the claw jolts up on its cable and the capsule swings, ringing down
          g.y = -7 * bump(u, 0.12);
          g.rotation = 0.09 * spring(Math.max(0, (u - 0.08) / 0.92), 3, 0.08);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // (the flash and the ring on over 0.1 s)
          const IN = 0.1 / DUR;
          const f = flash(Math.max(0, u - 0.06), 0.5, IN);
          const cx = CAP.x + g.x;
          const cy = CAP.y + g.y;
          glowFast(ctx, cx, cy - 10, 240, '#3a9cff', 0.55 * f);
          glowFast(ctx, cx, cy - 14, 80, '#e8f6ff', 0.6 * f);
          // its flash lights the heap, and a ring of light runs out along it
          glowFast(ctx, CAP.x, HEAP + 40, 260, '#3a9cff', 0.4 * f);
          const v = Math.min(1, u / 0.6);
          if (v < 1) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.ellipse(CAP.x, HEAP + 40, 130 + v * 290, 22 + v * 44, 0, 0, TAU);
            ctx.strokeStyle = rgba('#8fd0ff', 0.85 * (1 - v) * rise(u, IN));
            ctx.lineWidth = 10 * (1 - v) + 2;
            ctx.stroke();
            ctx.restore();
          }
          // sparkles burst off it
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + 0.3;
            const sv = Math.max(0, Math.min(1, (u - 0.08 - (i % 3) * 0.04) / 0.6));
            if (sv <= 0 || sv >= 1) continue;
            const d = CAP.r + 8 + sv * 100;
            twinkle(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, 18 - sv * 6, bump(sv, 0.25), sv * 2);
          }
        },
      };
    },
  }),
);
