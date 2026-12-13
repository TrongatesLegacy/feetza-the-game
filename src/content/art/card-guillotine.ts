// Guillotine's card (Epic: a window, always moving): the clippers (the Epic gate, GU1). A pink pedicure salon, close
// and low: Pedicure Patty's foot, toes to us, propped on a towelled footrest over a bubbling foot bath, one last toenail
// grown long and yellow and curling. A giant chrome nail clipper glides in, its jaws round the nail; the foot quivers,
// a bead of sweat; the lever bears down slowly, then SNIP: a white glint, the foot squashed flat with the shock, the
// nail spinning away in an arc and plopping into the foot bath. The foot faints, wilting over sideways with stars
// round it; the clipper glides off; it comes round, straightens, and with a boing the nail is back for next time.
// Around it, soft behind: the salon's pink leather pedicure chairs and a spa basin, a teal NAILS sign and a ring
// mirror of bulbs, shelves of polish; in front, the floor's glossy pink and white tiles in perspective with the lights
// lying in them, the foot bath's chrome rim and its foam, a tray of polish bottles and a rolled towel.
//
// Far to near: the salon (soft), the floor, the footrest, the bath; live: the foot, its nail, the clipper, the fly
// away nail, the splash, the stars, the bath's bubbles and steam.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { dizzy } from '../../art/scene/fx';
import { type R, castShadow, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('guillotine');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#2a1420';

/** Patty's foot on the footrest (its sole's contact), and where its big toe's nail is (on our right), from the sole (card
 *  units at FOOT.w, before the stance). */
const FOOT = { x: 246, y: 248, w: 224 };
const NAIL = { dx: 83, dy: -16 };
/** Along the long nail (0 its root … 1 its tip), where the clipper cuts it. */
const CUT = 0.3;
/** The floor's horizon and the footrest's pad. */
const HORIZON = 150;
const PAD = { x: 246, y: 248, w: 260, h: 26 };
/** The foot bath (its rim's centre and radii). */
const BATH = { x: 104, y: 264, rx: 78, ry: 21 };

/** The beats. */
const T = { in: 0.15, set: 0.95, press: 1.05, snip: 1.55, faint: 1.85, out: 2.4, land: 2.75, wake: 4.5, grow: 5.0 };
/** The still: the instant after the snip. */
const STILL_T = 1.75;

// ——— the still world ———

/** The salon behind, painted small and drawn up soft (out of focus): the wall's blush pink and its tiled dado, two
 *  pink leather pedicure chairs, a spa basin, a ring mirror of bulbs, the teal NAILS sign, shelves of polish. */
function salon(ctx: Ctx, r: R): void {
  softly(ctx, { x: 0, y: 0, w: W, h: HORIZON + 10 }, (g) => {
    // the wall: blush plaster warmed by the ceiling lights, a tiled dado below
    surface(g, r, { x: 0, y: 0, w: W, h: HORIZON + 10 }, '#f2b8c4', { vary: 0.5, mottle: 0.3, strokes: 0.2, seed: 4 });
    const wg = g.createLinearGradient(0, 0, 0, HORIZON);
    wg.addColorStop(0, rgba('#ffe8ee', 0.5));
    wg.addColorStop(1, rgba('#c86a8a', 0.25));
    g.fillStyle = wg;
    g.fillRect(0, 0, W, HORIZON + 10);
    g.fillStyle = '#e8f4f2';
    g.fillRect(0, 96, W, HORIZON - 96 + 10);
    g.strokeStyle = rgba('#9ac8c4', 0.8);
    g.lineWidth = 1;
    for (let x = 0; x < W; x += 14) {
      g.beginPath();
      g.moveTo(x, 96);
      g.lineTo(x, HORIZON + 10);
      g.stroke();
    }
    for (let y = 96; y < HORIZON + 10; y += 14) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.fillStyle = '#d87a98';
    g.fillRect(0, 92, W, 5);
    // the shelves of polish, upper left: rows of little bright bottles
    for (const sy of [34, 58]) {
      g.fillStyle = '#ffffff';
      g.fillRect(20, sy, 120, 4);
      for (let i = 0; i < 12; i++) {
        const col = ['#e8204a', '#ff6aa0', '#8a2ad8', '#20c8b8', '#ffb020', '#c81870', '#ff4a30', '#4a8aff'][(i + sy) % 8];
        g.fillStyle = col;
        g.fillRect(24 + i * 9.6, sy - 13, 7, 11);
        g.fillStyle = '#1a1018';
        g.fillRect(25.5 + i * 9.6, sy - 18, 4, 5);
        g.fillStyle = rgba('#ffffff', 0.6);
        g.fillRect(25 + i * 9.6, sy - 12, 1.5, 8);
      }
    }
    // the ring mirror of bulbs, upper right
    g.fillStyle = '#c8d8e8';
    g.beginPath();
    g.arc(512, 50, 34, 0, TAU);
    g.fill();
    g.fillStyle = '#e8f0f8';
    g.beginPath();
    g.arc(504, 44, 22, 0, TAU);
    g.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.fillStyle = '#fff8e0';
      g.beginPath();
      g.arc(512 + Math.cos(a) * 40, 50 + Math.sin(a) * 40, 4.5, 0, TAU);
      g.fill();
    }
    // two pink leather pedicure chairs at the back, a spa basin between
    for (const [cx, s] of [[96, 1], [372, 0.9]] as const) {
      g.fillStyle = '#c8406a';
      g.beginPath();
      g.roundRect(cx - 40 * s, 66, 80 * s, 70 * s, 16 * s);
      g.fill();
      g.fillStyle = '#e86a90';
      g.beginPath();
      g.roundRect(cx - 32 * s, 72, 64 * s, 40 * s, 12 * s);
      g.fill();
      g.fillStyle = '#a83058';
      g.fillRect(cx - 48 * s, 104, 14 * s, 26 * s);
      g.fillRect(cx + 34 * s, 104, 14 * s, 26 * s);
      g.fillStyle = '#d8dce4';
      g.fillRect(cx - 4, 136, 8, 18);
    }
    g.fillStyle = '#f8fbff';
    g.beginPath();
    g.ellipse(236, 120, 46, 14, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#7ad8d0';
    g.beginPath();
    g.ellipse(236, 118, 38, 9, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#c8ccd8';
    g.fillRect(232, 98, 6, 16);
    // the NAILS sign, its teal glass tube a soft bar of light here (lettered sharp after)
    g.fillStyle = rgba('#40fff0', 0.5);
    g.beginPath();
    g.roundRect(330, 30, 130, 40, 12);
    g.fill();
  }, 0.4);
  // the lights' bloom, the sign lettered in tube light over its blur
  glowAt(ctx, 512, 50, 70, '#fff4d8', 0.35);
  glowAt(ctx, 395, 50, 100, '#40e8e0', 0.28);
  ctx.save();
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba('#40f0e8', 0.55);
  ctx.lineWidth = 7;
  ctx.strokeText('NAILS', 395, 51);
  ctx.strokeStyle = '#c8fffa';
  ctx.lineWidth = 2.4;
  ctx.strokeText('NAILS', 395, 51);
  ctx.restore();
  // a pink heart beside it
  heart(ctx, 395, 88, 11, '#ff7ab0');
}

function heart(ctx: Ctx, x: number, y: number, s: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.9);
  ctx.bezierCurveTo(-s * 1.3, 0, -s * 0.6, -s * 0.9, 0, -s * 0.3);
  ctx.bezierCurveTo(s * 0.6, -s * 0.9, s * 1.3, 0, 0, s * 0.9);
  ctx.closePath();
  ctx.strokeStyle = rgba(col, 0.5);
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#ffd8ea';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  glowAt(ctx, x, y, 30, col, 0.25);
}

/** The floor: pink and white tiles in perspective to the horizon, glossy, the lights lying in them. */
function floor(ctx: Ctx, r: R): void {
  const vx = 250;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HORIZON, W, H - HORIZON);
  ctx.clip();
  ctx.fillStyle = '#f4e4ea';
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // the tiles: rows by depth (z), columns fanning from the vanishing point
  const zy = (z: number) => HORIZON + 260 / z;
  for (let row = 0; row < 40; row++) {
    const z0 = 1.6 + row * 0.45;
    const y0 = zy(z0 + 0.45);
    const y1 = zy(z0);
    if (y1 < HORIZON + 0.5) break;
    for (let col = -30; col < 30; col++) {
      if ((row + col) % 2 === 0) continue;
      const xa0 = vx + (col * 60) / (z0 + 0.45);
      const xa1 = vx + ((col + 1) * 60) / (z0 + 0.45);
      const xb0 = vx + (col * 60) / z0;
      const xb1 = vx + ((col + 1) * 60) / z0;
      ctx.fillStyle = mix('#e86a92', '#f4e4ea', Math.min(0.6, row * 0.03));
      ctx.beginPath();
      ctx.moveTo(xa0, y0);
      ctx.lineTo(xa1, y0);
      ctx.lineTo(xb1, y1);
      ctx.lineTo(xb0, y1);
      ctx.closePath();
      ctx.fill();
    }
  }
  surface(ctx, r, { x: 0, y: HORIZON, w: W, h: H - HORIZON }, '#f0c0d0', { over: true, vary: 0.25, mottle: 0.2, strokes: 0.08, seed: 9 });
  // grout lines catching the light
  ctx.strokeStyle = rgba('#ffffff', 0.35);
  ctx.lineWidth = 0.8;
  for (let col = -30; col < 30; col++) {
    ctx.beginPath();
    ctx.moveTo(vx + (col * 60) / 40, HORIZON);
    ctx.lineTo(vx + (col * 60) / 1.6, zy(1.6));
    ctx.stroke();
  }
  // the gloss: the back wall's lights lying in the tiles (long soft streaks), the room's pink at the back
  for (const [x, col, a, wd] of [[512, '#fff4d8', 0.45, 34], [395, '#60f0e8', 0.35, 70], [96, '#ff8ab0', 0.3, 50], [236, '#ffffff', 0.25, 40]] as const) {
    const g = ctx.createLinearGradient(0, HORIZON, 0, H);
    g.addColorStop(0, rgba(col, a));
    g.addColorStop(0.6, rgba(col, a * 0.3));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - wd * 0.3, HORIZON);
    ctx.lineTo(x + wd * 0.3, HORIZON);
    ctx.lineTo(x + wd * 0.8 + (x - vx) * 0.4, H);
    ctx.lineTo(x - wd * 0.8 + (x - vx) * 0.4, H);
    ctx.closePath();
    ctx.fill();
  }
  const hz = ctx.createLinearGradient(0, HORIZON, 0, HORIZON + 30);
  hz.addColorStop(0, rgba('#c87a98', 0.5));
  hz.addColorStop(1, rgba('#c87a98', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(0, HORIZON, W, 30);
  ctx.restore();
  // the skirting's shadow where floor meets wall
  ctx.fillStyle = rgba('#8a3a5a', 0.35);
  ctx.fillRect(0, HORIZON - 1, W, 3);
}

/** The footrest: a padded pink leather pad on a chrome stem, a white towel folded over it. */
function footrest(ctx: Ctx, r: R): void {
  const { x, y, w: pw, h } = PAD;
  // its chrome stem and its round foot on the tiles, its reflection
  groundShadow(ctx, x + 10, 292, 70, 8, 0.45, '#6a2a48');
  const stem = (c: Ctx) => c.rect(x - 7, y + h - 4, 14, 292 - (y + h) + 2);
  solid(ctx, (c) => {
    stem(c);
  }, { x: x - 7, y: y + h - 4, w: 14, h: 60 }, 'chrome', '#d8dce8', { line: CARD_LINE * 0.7, ink: INK });
  solid(ctx, (c) => c.ellipse(x, 291, 46, 7, 0, 0, TAU), { x: x - 46, y: 284, w: 92, h: 14 }, 'chrome', '#d8dce8', { line: CARD_LINE * 0.7, ink: INK });
  // the pad: a cushion, its front face and its top in perspective
  const pad = (c: Ctx) => {
    c.moveTo(x - pw / 2 + 12, y - 10);
    c.lineTo(x + pw / 2 - 12, y - 10);
    c.quadraticCurveTo(x + pw / 2 + 4, y - 8, x + pw / 2, y + 6);
    c.lineTo(x + pw / 2 - 6, y + h);
    c.quadraticCurveTo(x, y + h + 6, x - pw / 2 + 6, y + h);
    c.lineTo(x - pw / 2, y + 6);
    c.quadraticCurveTo(x - pw / 2 - 4, y - 8, x - pw / 2 + 12, y - 10);
    c.closePath();
  };
  castShadow(ctx, pad, 8, 10, 0.4, '#6a2040');
  solid(ctx, pad, { x: x - pw / 2, y: y - 10, w: pw, h: h + 16 }, 'leather', '#d84a78', { line: CARD_LINE, ink: INK });
  texture(ctx, 'leather', pad, { x: x - pw / 2, y: y - 10, w: pw, h: h + 16 }, { scale: 40, alpha: 0.35 });
  // the piping and the buttons
  ctx.strokeStyle = rgba('#ff9ac0', 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - pw / 2 + 4, y + 4);
  ctx.quadraticCurveTo(x, y + 9, x + pw / 2 - 4, y + 4);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const bx = x - pw * 0.36 + i * pw * 0.18;
    ctx.fillStyle = '#8a1a40';
    ctx.beginPath();
    ctx.arc(bx, y + 18, 2.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffb0cc', 0.5);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(bx - 0.5, y + 17.5, 2.4, Math.PI, Math.PI * 1.6);
    ctx.stroke();
  }
  void r;
}

/** The foot bath at the front right: a round white basin with its chrome rim, teal water, foam and a rubber duck. */
function bath(ctx: Ctx, r: R): void {
  const { x, y, rx, ry } = BATH;
  groundShadow(ctx, x + 8, y + 40, rx * 1.05, 10, 0.45, '#6a2a48');
  const body = (c: Ctx) => {
    c.moveTo(x - rx, y);
    c.lineTo(x - rx * 0.86, y + 44);
    c.quadraticCurveTo(x, y + 58, x + rx * 0.86, y + 44);
    c.lineTo(x + rx, y);
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI, false);
    c.closePath();
  };
  solid(ctx, body, { x: x - rx, y: y - ry, w: rx * 2, h: ry + 60 }, 'plastic', '#f4f6fa', { line: CARD_LINE, ink: INK });
  // the water inside: teal, the lights in it, foam round the rim
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 6, ry - 4, 0, 0, TAU);
  ctx.clip();
  const wg = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  wg.addColorStop(0, '#7ae8e0');
  wg.addColorStop(1, '#2aa8b0');
  ctx.fillStyle = wg;
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  texture(ctx, 'caustics', (c) => c.ellipse(x, y, rx - 6, ry - 4, 0, 0, TAU), { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }, { blend: 'screen', alpha: 0.35, scale: 60 });
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU;
    const d = 0.75 + r() * 0.25;
    ctx.fillStyle = rgba('#ffffff', 0.6 + r() * 0.3);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * (rx - 10) * d, y + Math.sin(a) * (ry - 6) * d, 2 + r() * 4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the chrome rim
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#b8c0d0';
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 2, ry - 1, 0, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x, y - 1, rx - 3, ry - 2, 0, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.7;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.stroke();
  // its little control dial and a pink stripe round its body
  ctx.strokeStyle = rgba('#ff7aa8', 0.85);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y + 24, rx * 0.93, ry * 0.9, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
}

/** In front at the left: a tray of polish bottles and a rolled towel on the tiles. */
function tray(ctx: Ctx, r: R): void {
  const x = 486;
  const y = 278;
  groundShadow(ctx, x + 6, y + 10, 66, 8, 0.45, '#6a2a48');
  solid(ctx, (c) => c.roundRect(x - 62, y - 6, 124, 16, 5), { x: x - 62, y: y - 6, w: 124, h: 16 }, 'chrome', '#e8eaf2', { line: CARD_LINE * 0.8, ink: INK });
  const cols = ['#e8204a', '#20c8b8', '#ff6aa0', '#8a2ad8'];
  for (let i = 0; i < 4; i++) {
    const bx = x - 44 + i * 29;
    const by = y - 4;
    const h = 30 + (i % 2) * 4;
    const glass = (c: Ctx) => c.roundRect(bx - 10, by - h, 20, h, 6);
    solid(ctx, glass, { x: bx - 10, y: by - h, w: 20, h }, 'plastic', cols[i], { line: CARD_LINE * 0.7, ink: INK });
    ctx.fillStyle = rgba('#ffffff', 0.7);
    ctx.fillRect(bx - 6, by - h + 5, 2.4, h - 10);
    solid(ctx, (c) => c.roundRect(bx - 5, by - h - 16, 10, 17, 2), { x: bx - 5, y: by - h - 16, w: 10, h: 17 }, 'plastic', '#20141c', { line: CARD_LINE * 0.6, ink: INK });
  }
  // the rolled towel
  const tx = 398;
  const ty = 292;
  groundShadow(ctx, tx + 4, ty + 6, 34, 6, 0.4, '#6a2a48');
  solid(ctx, (c) => c.roundRect(tx - 34, ty - 22, 68, 26, 12), { x: tx - 34, y: ty - 22, w: 68, h: 26 }, 'knit', '#c8f0ec', { line: CARD_LINE * 0.8, ink: '#3a5a60' });
  ctx.strokeStyle = rgba('#3a7a80', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(tx + 26, ty - 9, 7, 12, 0, 0, TAU);
  ctx.ellipse(tx + 26, ty - 9, 3, 6, 0, 0, TAU);
  ctx.stroke();
  void r;
}

// ——— the live parts ———

/** The salon's lights on her: the ceiling's warm key from the top left, a rosy shade turning her far side, the ring
 *  mirror's bulbs a bright rim down her right, the NAILS sign's teal kiss, the pink towel's bounce under her toes. */
const SALON: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#fff6ee', shade: '#7a3a62' },
  wash: '#fff0f2',
  bounce: { col: '#ff7ab0', a: 0.45, h: 0.3 },
  rims: [
    { from: [0.95, -0.2], col: '#ffffff', a: 1, w: 6 },
    { from: [0.6, -0.8], col: '#50f0e8', a: 0.65, w: 4 },
    { from: [-0.9, -0.5], col: '#ffe8d0', a: 0.6, w: 2.5 },
  ],
};
/** Her leg's length: up out of the card. */
const LEG_LEN = 160;

interface Parts {
  /** The SNIP! burst, lettered once. */
  word: HTMLCanvasElement;
  rest: LitFoot;
  /** Gone (fainted): the toes slack and curled. */
  slack: LitFoot;
  /** Her leg, round and lit. */
  leg: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest = legTop(yield* litFootSteps('patty', STANCES.rest.pose, FOOT.w, { leg: 40, light: SALON, res: 0.8 }));
  yield;
  const slack = legTop(yield* litFootSteps('patty', pose({ curl: 0.85, wiggle: [-0.3, 0.2, -0.15, 0.25, -0.3] }), FOOT.w, { leg: 40, light: SALON, res: 0.8 }));
  yield;
  const leg = shapedLeg(rest, LEG_LEN, { key: -1, lit: '#fff6ee', litA: 0.22, shade: '#7a3a5a', shadeA: 0.42, rim: { col: '#fff8f0', a: 0.6 }, calf: 0.1 });
  yield;
  return (partsC.v = { rest, slack, leg, word: snipWord() });
}
/** The SNIP! burst: a jagged white star with the word in it, magenta outlined. */
function snipWord(): HTMLCanvasElement {
  const [c, x] = makeCanvas(170, 100);
  x.translate(85, 50);
  x.beginPath();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    const rr = i % 2 ? 0.62 : 1;
    const px = Math.cos(a) * 80 * rr;
    const py = Math.sin(a) * 46 * rr;
    if (i) x.lineTo(px, py);
    else x.moveTo(px, py);
  }
  x.closePath();
  x.fillStyle = '#fffaf0';
  x.fill();
  x.strokeStyle = '#c8185a';
  x.lineWidth = 3;
  x.lineJoin = 'round';
  x.stroke();
  x.font = 'bold 34px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.rotate(-0.08);
  x.lineWidth = 6;
  x.strokeStyle = '#7a0a3a';
  x.strokeText('SNIP!', 0, 2);
  x.fillStyle = '#ff3a8a';
  x.fillText('SNIP!', 0, 2);
  return c;
}

/** The burst over the clipper at the snip: popping in big, settling, fading. */
function snipBurst(ctx: Ctx, P: Parts, t: number): void {
  const k = (t - T.snip + 0.02) / 0.6;
  if (k < 0 || k > 1) return;
  const s = (k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - sstep(0.15, 0.4, k) * 0.2) * 0.9;
  const [cx, cy] = cutAt();
  ctx.save();
  ctx.globalAlpha = 1 - sstep(0.7, 1, k);
  ctx.translate(cx + 70, cy - 92);
  ctx.rotate(-0.1);
  ctx.scale(s, s);
  ctx.drawImage(P.word, -85, -50);
  ctx.restore();
}

function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The foot's stance at t: a nervous quiver, squashed by the snip, wilting over in a faint, coming round. */
function footAt(t: number): { tilt: number; sx: number; sy: number; lift: number; gone: number } {
  const quiver = sstep(T.in, T.set, t) * (1 - sstep(T.snip, T.snip + 0.05, t)) * Math.sin(t * w(44)) * 0.012;
  const hit = t > T.snip ? Math.exp(-(t - T.snip) * 7) * Math.sin((t - T.snip) * 26) : 0;
  // (squashed flat at the snip, held a beat, springing back)
  const squash = t > T.snip && t < T.snip + 0.7 ? sstep(T.snip, T.snip + 0.04, t) * (1 - sstep(T.snip + 0.16, T.snip + 0.45, t)) : 0;
  const gone = sstep(T.faint, T.faint + 0.5, t) * (1 - sstep(T.wake, T.wake + 0.6, t));
  // (out cold, it sways slowly where it's slumped)
  const sway = Math.sin(t * w(1.5)) * 0.03 * gone;
  const breathe = Math.sin(t * w(1)) * 0.01;
  return {
    tilt: quiver - gone * 0.12 + sway + hit * 0.03 + breathe * (1 - gone) * 0.4,
    sx: 1 + squash * 0.22 - hit * 0.03 + gone * 0.04,
    sy: 1 - squash * 0.24 - gone * 0.1 + hit * 0.03,
    lift: 0,
    gone,
  };
}

/** Where a point on the foot (dx, dy from its sole, at FOOT.w) is on the card at its stance. */
function onFoot(st: { tilt: number; sx: number; sy: number }, dx: number, dy: number): [number, number] {
  const x = dx * st.sx;
  const y = dy * st.sy;
  const c = Math.cos(st.tilt);
  const s = Math.sin(st.tilt);
  return [FOOT.x + x * c - y * s, FOOT.y + x * s + y * c];
}

/** The long nail's centre line (in the toe's frame: its root at the origin, curling out to our right and up) and its
 *  half-width, at u (0 root … 1 tip). */
function nailPt(u: number): [number, number] {
  const v = 1 - u;
  // a cubic from the root out and up, the tip hooking over
  const p = [[0, 0], [52, 2], [92, -28], [86, -78]];
  const b = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
  return [b.reduce((n, k, i) => n + k * p[i][0], 0), b.reduce((n, k, i) => n + k * p[i][1], 0)];
}
const nailW = (u: number) => 13 * (1 - u * 0.72);

/** The nail from u0 to u1 as one ridged horn of old yellow keratin, lit from the top left, outlined. */
function nailPiece(ctx: Ctx, u0: number, u1: number): void {
  const n = 14;
  const L: [number, number][] = [];
  const Rt: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = lerp(u0, u1, i / n);
    const [x, y] = nailPt(u);
    const [x2, y2] = nailPt(Math.min(1, u + 0.01));
    const [x1, y1] = nailPt(Math.max(0, u - 0.01));
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l = Math.hypot(dx, dy) || 1;
    const hw = nailW(u);
    L.push([x - (dy / l) * hw, y + (dx / l) * hw]);
    Rt.push([x + (dy / l) * hw, y - (dx / l) * hw]);
  }
  const path = (c: Ctx) => {
    L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (let i = Rt.length - 1; i >= 0; i--) c.lineTo(Rt[i][0], Rt[i][1]);
    c.closePath();
  };
  const xs = [...L, ...Rt].map((p) => p[0]);
  const ys = [...L, ...Rt].map((p) => p[1]);
  const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
  solid(ctx, path, box, 'plastic', '#ecd48c', { line: CARD_LINE * 0.8, ink: '#5a4020' });
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.clip();
  // growth ridges across it, a dark seam down its far side, its lit edge
  ctx.lineWidth = 0.9;
  for (let i = 1; i < 9; i++) {
    const u = lerp(u0, u1, i / 9);
    const [x, y] = nailPt(u);
    ctx.strokeStyle = rgba(i % 2 ? '#a07a30' : '#fff4c8', 0.55);
    ctx.beginPath();
    ctx.arc(x, y, nailW(u) * 1.05, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#7a5a20', 0.5);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  Rt.forEach(([x, y], i) => (i ? ctx.lineTo(x + 1, y + 1) : ctx.moveTo(x + 1, y + 1)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#fffbe8', 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  L.forEach(([x, y], i) => {
    const [cx, cy] = nailPt(lerp(u0, u1, i / n));
    const px = lerp(cx, x, 0.5);
    const py = lerp(cy, y, 0.5);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
}

/** The long nail on the big toe at the foot's stance: `k` how much of it there is past the cut (0 the stub … 1 all of
 *  it), `wob` a boing as it grows back. */
function longNail(ctx: Ctx, st: { tilt: number; sx: number; sy: number }, k: number, wob = 0): void {
  const [x, y] = onFoot(st, NAIL.dx, NAIL.dy);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(st.tilt + wob);
  // its shadow on the toe under it, then the nail, then the cuticle's fold of skin over its root: grown out of the toe
  ctx.fillStyle = rgba('#5a1a34', 0.35);
  ctx.beginPath();
  ctx.ellipse(16, 9, 20, 6, 0.05, 0, TAU);
  ctx.fill();
  nailPiece(ctx, 0, lerp(CUT, 1, Math.max(0, k)));
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e8987a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-1, -13);
  ctx.quadraticCurveTo(-6, 0, -1, 13);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0e0', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.quadraticCurveTo(-8, 0, -4, 8);
  ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(2, -12);
  ctx.quadraticCurveTo(-3, 0, 2, 12);
  ctx.stroke();
  ctx.restore();
}

/** Where the cut is on the card (the foot at its stance when it's made). */
function cutAt(): [number, number] {
  const st = footAt(T.press);
  const [x, y] = onFoot(st, NAIL.dx, NAIL.dy);
  const [cx, cy] = nailPt(CUT);
  return [x + cx, y + cy];
}

/** The clipper's place: gliding in from the right, held round the nail, the lever's press (0 open … 1 shut), gliding
 *  off. */
function clipperAt(t: number): { x: number; y: number; press: number; a: number } | null {
  const inK = sstep(T.in, T.set, t);
  const outK = sstep(T.out, T.out + 0.8, t);
  if (inK <= 0 || outK >= 1) return null;
  const [tx, ty] = cutAt();
  const x = lerp(W + 40, tx, inK) + outK * outK * 300;
  const y = ty - (1 - inK) * 30 + Math.sin(t * w(2)) * 1.5 * (1 - outK) - outK * 30;
  // the press: a slow bear-down, then the snap; and the jaws open again as it leaves
  const press = sstep(T.press, T.snip - 0.08, t) * 0.5 + sstep(T.snip - 0.08, T.snip, t) * 0.5 - sstep(T.out - 0.1, T.out + 0.3, t);
  return { x, y, press: Math.max(0, press), a: -0.48 - (1 - inK) * 0.2 + outK * 0.2 };
}

/** The giant nail clipper side on, as everyone knows one: two stubby chrome bars riveted at the back (to our right) with
 *  the key ring through them, their rounded jaws at the origin with the cutting edges' dark slit between, and the lever:
 *  pinned just behind the jaws, its long spoon of an arm swung up over the back, its ridged finger pad high, pressed
 *  down flat to close them. */
function clipper(ctx: Ctx, c: { x: number; y: number; press: number; a: number }, t: number): void {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.a);
  ctx.scale(1.15, 1.15);
  const g = 22 * (1 - c.press);
  const L = 128;
  // a bar: deep and rounded at the jaws, tapering to the rivet where the two meet
  const bar = (s: number) => (p: Ctx) => {
    p.moveTo(-2, (s * g) / 2);
    p.bezierCurveTo(-14, s * (g / 2 + 2), -14, s * (g / 2 + 26), 10, s * (g / 2 + 28));
    p.bezierCurveTo(50, s * (g / 2 + 28), L - 30, s * 18, L, s * 15);
    p.bezierCurveTo(L + 16, s * 14, L + 16, s * 1, L + 4, 0);
    p.lineTo(L - 10, 0);
    p.bezierCurveTo(70, s * (g / 2 + 2), 30, s * (g / 2 + 2), -2, (s * g) / 2);
    p.closePath();
  };
  const lower = bar(1);
  const upper = bar(-1);
  // the lever: pinned at PX over the upper bar, its arm swung up by `lift` towards the back, a round ridged pad
  const lift = 62 * (1 - c.press);
  const PX = 30;
  const top = -g / 2 - 26;
  const ang = Math.atan2(-lift, L);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const at = (u: number, v: number): [number, number] => [PX + u * ca - v * sa, top + u * sa + v * ca];
  const lever = (p: Ctx) => {
    const pts: [number, number][] = [at(-16, 6), at(-14, -4), at(40, -8), at(L - 6, -14), at(L + 20, -14), at(L + 26, 0), at(L + 18, 12), at(L - 8, 10), at(40, 4), at(-6, 12)];
    p.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      p.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    p.closePath();
  };
  castShadow(ctx, (p) => {
    lower(p);
    upper(p);
    lever(p);
  }, 12, 12, 0.35, '#5a1a3a');
  // the key ring through the back, swinging a little
  const sw = Math.sin(t * w(3)) * 0.25 + c.press * 0.3;
  const rx = L + 8 + Math.sin(sw) * 18;
  const ry = Math.cos(sw) * 18;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(rx, ry, 15, 15, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#d8dee8';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(rx, ry, 15, 15, 0, Math.PI * 1.1, Math.PI * 1.6);
  ctx.stroke();
  solid(ctx, lower, { x: -16, y: 0, w: L + 34, h: g / 2 + 30 }, 'chrome', '#a8b2c4', { line: CARD_LINE * 1.2, ink: INK });
  solid(ctx, upper, { x: -16, y: -g / 2 - 30, w: L + 34, h: g / 2 + 30 }, 'chrome', '#d4dae6', { line: CARD_LINE * 1.2, ink: INK });
  // the jaws' cutting edges: a dark slit between, each edge ground bright
  ctx.fillStyle = '#1a1020';
  ctx.beginPath();
  ctx.moveTo(-2, -g / 2);
  ctx.quadraticCurveTo(20, -g / 2 - 2, 36, -g / 2 - 1);
  ctx.lineTo(36, g / 2 + 1);
  ctx.quadraticCurveTo(20, g / 2 + 2, -2, g / 2);
  ctx.closePath();
  if (g > 1) ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-4, (s * g) / 2 + s * 2);
    ctx.quadraticCurveTo(-8, s * (g / 2 + 12), 4, s * (g / 2 + 18));
    ctx.stroke();
  }
  solid(ctx, lever, { x: -20, y: top - lift - 30, w: L + 60, h: lift + 50 }, 'plastic', '#ff5a9a', { line: CARD_LINE * 1.2, ink: INK });
  // the pad's ridges
  ctx.strokeStyle = rgba('#5a6478', 0.75);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const [x0, y0] = at(L - 4 + i * 5, -9);
    const [x1, y1] = at(L - 4 + i * 5, 7);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // the polish: the salon's lights in bands along the chrome, a white flare sweeping across now and then
  ctx.save();
  ctx.beginPath();
  lower(ctx);
  upper(ctx);
  lever(ctx);
  ctx.clip();
  const band = (((t / LOOP) * 3) % 1) * 300 - 80;
  const sg = ctx.createLinearGradient(band - 26, 0, band + 26, 0);
  sg.addColorStop(0, rgba('#ffffff', 0));
  sg.addColorStop(0.5, rgba('#ffffff', 0.65));
  sg.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(-30, -160, 260, 220);
  ctx.fillStyle = rgba('#40e8e0', 0.35);
  ctx.fillRect(-30, -g / 2 - 18, 260, 3);
  ctx.fillStyle = rgba('#ff7ab0', 0.35);
  ctx.fillRect(-30, g / 2 + 16, 260, 3);
  ctx.restore();
  // the lever's pin and the rivet
  for (const [px, py] of [[PX, top + 2], [L - 2, 0]] as const) {
    ctx.fillStyle = '#7a8298';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px - 1.8, py - 1.8, 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The cut nail flying: from the cut up in a high arc over the foot and down into the foot bath, spinning, a trail
 *  behind it. */
function flyPos(k: number): [number, number] {
  const [x0, y0] = cutAt();
  const x1 = BATH.x + 6;
  const y1 = BATH.y - 2;
  return [lerp(x0, x1, k), lerp(y0, y1, k) - Math.sin(k * Math.PI) * 150];
}
function flyingNail(ctx: Ctx, t: number): void {
  const k0 = (t - T.snip) / (T.land - T.snip);
  if (k0 < 0 || k0 > 1) return;
  // (it parts from the stub slowly, then flies)
  const k = k0 * (0.35 + 0.65 * k0);
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let j = 0; j <= 8; j++) {
    const [xx, yy] = flyPos(Math.max(0, k - j * 0.025));
    if (j) ctx.lineTo(xx, yy);
    else ctx.moveTo(xx, yy);
  }
  ctx.stroke();
  const [x, y] = flyPos(k);
  const [cx, cy] = nailPt((CUT + 1) / 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-k * 11);
  ctx.translate(-cx, -cy);
  nailPiece(ctx, CUT, 1);
  ctx.restore();
}

/** The plop in the bath: a crown of drops and rings spreading. */
function splash(ctx: Ctx, t: number): void {
  const k = t - T.land;
  if (k < 0 || k > 1.4) return;
  const x = BATH.x + 6;
  const y = BATH.y - 2;
  for (let i = 0; i < 3; i++) {
    const kk = k - i * 0.2;
    if (kk < 0) continue;
    ctx.strokeStyle = rgba('#ffffff', 0.85 * (1 - kk / 1.4));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + kk * 52, 2.5 + kk * 13, 0, 0, TAU);
    ctx.stroke();
  }
  // the crown: a ring of water thrown up and falling back, drops flung off it
  if (k < 0.5) {
    const h = Math.sin((k / 0.5) * Math.PI) * 34;
    ctx.fillStyle = rgba('#c8fffa', 0.75);
    ctx.strokeStyle = rgba('#2a8a90', 0.6);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 22 - k * 20, y);
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const px = lerp(x - 22 - k * 20, x + 22 + k * 20, u);
      ctx.lineTo(px, y - h * (0.6 + 0.4 * Math.abs(Math.sin(u * 9))));
    }
    ctx.lineTo(x + 22 + k * 20, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (k < 0.8) {
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * (0.1 + (i / 11) * 0.8);
      const sp = 110 + hash(i + 3) * 70;
      const dx = Math.cos(a) * sp * k;
      const dy = Math.sin(a) * sp * k + 300 * k * k;
      ctx.fillStyle = rgba('#e8fffc', 0.95 * (1 - k / 0.8));
      ctx.strokeStyle = rgba('#2a8a90', 0.5 * (1 - k / 0.8));
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, 3.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  }
}

/** The snip's flash: a sharp white star at the cut, streaks off it. */
function snipFlash(ctx: Ctx, t: number): void {
  const k = (t - T.snip) / 0.35;
  if (k < 0 || k > 1) return;
  const [x, y] = cutAt();
  const a = 1 - k;
  glowFast(ctx, x, y, 70 * (0.6 + k), '#ffffff', 0.7 * a);
  twinkle(ctx, x, y, 46 * (1 - k * 0.4), a, k * 0.6, '#ffffff');
  ctx.strokeStyle = rgba('#ffffff', a);
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 8; i++) {
    const an = (i / 8) * TAU + 0.2;
    const r0 = 24 + k * 30;
    const r1 = r0 + 18 * a;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0);
    ctx.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1);
    ctx.stroke();
  }
}

/** A drop of water (sweat): its point up, lit, outlined. */
function drop(ctx: Ctx, x: number, y: number, s: number, a: number, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.quadraticCurveTo(6.5, 0, 0, 4.5);
  ctx.quadraticCurveTo(-6.5, 0, 0, -9);
  ctx.fillStyle = rgba('#e8fcff', 0.95 * a);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a5a7a', 0.8 * a);
  ctx.lineWidth = 1.2 / s;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', a);
  ctx.beginPath();
  ctx.arc(-1.6, -0.5, 1.3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The shock of the snip: sweat thrown off the foot both ways and jolt lines round its toes. */
function shock(ctx: Ctx, t: number): void {
  const k = (t - T.snip) / 0.7;
  if (k < 0 || k > 1) return;
  const st = footAt(t);
  const [x, y] = onFoot(st, 0, -150);
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    const a = -Math.PI / 2 + side * (0.6 + (i >> 1) * 0.35);
    const sp = 150 + hash(i + 7) * 60;
    const dx = Math.cos(a) * sp * k;
    const dy = Math.sin(a) * sp * k + 260 * k * k;
    drop(ctx, x + side * 50 + dx, y + dy, 1.2, 1 - sstep(0.7, 1, k), Math.atan2(dy, dx) + Math.PI / 2);
  }
}

/** A bead of sweat running down the foot as the clipper closes in. */
function sweat(ctx: Ctx, t: number): void {
  const k = (t - T.set + 0.4) / 1.0;
  if (k < 0 || k > 1) return;
  const st = footAt(t);
  const [x, y] = onFoot(st, -40, -170 + k * 50);
  ctx.fillStyle = rgba('#e8fcff', 0.9 * (1 - sstep(0.8, 1, k)));
  ctx.strokeStyle = rgba('#3a6a8a', 0.7 * (1 - sstep(0.8, 1, k)));
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - 9);
  ctx.quadraticCurveTo(x + 6, y, x, y + 4);
  ctx.quadraticCurveTo(x - 6, y, x, y - 9);
  ctx.fill();
  ctx.stroke();
}

/** The bath's life: bubbles rising and popping, a little steam. */
function bathLife(ctx: Ctx, t: number): void {
  for (let i = 0; i < 10; i++) {
    const ph = (t * w(1) / TAU * (1 + (i % 3)) + hash(i)) % 1;
    const a = hash(i + 10) * TAU;
    const d = hash(i + 20) * 0.8;
    const x = BATH.x + Math.cos(a) * (BATH.rx - 14) * d;
    const y = BATH.y + Math.sin(a) * (BATH.ry - 8) * d;
    const rr = 1.5 + ph * 3.5;
    ctx.strokeStyle = rgba('#ffffff', 0.8 * (1 - ph));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y - ph * 3, rr, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const ph = (t / LOOP * 2 + i / 3) % 1;
    const x = BATH.x - 40 + i * 36 + Math.sin(ph * 5 + i) * 8;
    const y = BATH.y - 10 - ph * 60;
    ctx.fillStyle = rgba('#ffffff', 0.18 * Math.sin(ph * Math.PI));
    ctx.beginPath();
    ctx.arc(x, y, 8 + ph * 14, 0, TAU);
    ctx.fill();
  }
}

/** The nail's length at t: full, cut back at the snip, boinging back as the foot comes round. */
function nailLen(t: number): { k: number; wob: number } {
  if (t < T.snip) return { k: 1, wob: 0 };
  const g = sstep(T.grow, T.grow + 0.35, t);
  const wob = g > 0 ? Math.sin((t - T.grow) * 30) * Math.exp(-(t - T.grow) * 5) * 0.3 : 0;
  return { k: g * (1 + Math.sin((t - T.grow) * 22) * Math.exp(-(t - T.grow) * 6) * 0.15 * (g > 0 ? 1 : 0)), wob };
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const st = footAt(t);
  // the foot's shadow on the towel, its leg on up out of the card, the foot (slack while it's out)
  groundShadow(ctx, FOOT.x + 8, FOOT.y + 2, FOOT.w * 0.42, 6, 0.4, '#8a2a50');
  drawLegColumn(ctx, P.rest, P.leg, st, FOOT.x, FOOT.y, FOOT.w, LEG_LEN);
  if (st.gone < 1) drawLitFoot(ctx, P.rest, st, FOOT.x, FOOT.y, FOOT.w);
  if (st.gone > 0) {
    ctx.globalAlpha = st.gone;
    drawLitFoot(ctx, P.slack, st, FOOT.x, FOOT.y, FOOT.w);
    ctx.globalAlpha = 1;
  }
  // the lotion's sheen on her instep, from the ceiling's key: the round of the foot
  {
    const [hx, hy] = onFoot(st, -34, -128);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(hx, hy);
    ctx.rotate(-0.5);
    ctx.scale(1, 0.55);
    glowFast(ctx, 0, 0, 52, '#fff0e8', 0.24 * (1 - st.gone * 0.5));
    ctx.restore();
  }
  const n = nailLen(t);
  longNail(ctx, st, n.k, n.wob);
  sweat(ctx, t);
  shock(ctx, t);
  const c = clipperAt(t);
  if (c) clipper(ctx, c, t);
  snipFlash(ctx, t);
  snipBurst(ctx, P, t);
  flyingNail(ctx, t);
  splash(ctx, t);
  // out cold: stars round its toes
  if (st.gone > 0.3) {
    const [x, y] = onFoot(st, 0, -178);
    ctx.globalAlpha = sat((st.gone - 0.3) * 2);
    dizzy(ctx, x, y, 84, 5, t * w(2), '#ffe066');
    ctx.globalAlpha = 1;
  }
  bathLife(ctx, t);
}

export const GUILLOTINE_CARD: CardSceneSpec = {
  id: 'guillotine',
  frame: 'window',
  motion: 'moving',
  focus: { x: 262, y: 160, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['leather', 'wool', 'caustics'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      salon(ctx, r);
      floor(ctx, r);
      footrest(ctx, r);
      tray(ctx, r);
      bath(ctx, r);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4f6', 0.03, { warm: '#ffd0b0', cool: '#60c8d0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#3a1028', 0.5),
};

registerCardScene(GUILLOTINE_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});

