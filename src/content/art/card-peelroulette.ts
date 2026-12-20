// Peel Roulette's card (Legendary: full art, layered, tilting): the big wheel (batch 5's concept gate, PR2). A TV game
// show's studio at its big moment: a giant upright prize wheel stands left of centre on the glossy stage, turned a
// little towards the contestant, ten wedges round its face, each with one of the game's peels on it (the classic, the
// copper pan, neon night, obsidian, marble, the ruby, the sapphire, the emerald, the amethyst, solid gold), gold pegs
// round its edge, a ring of bulbs, a leather flapper at its right. The contestant (Pedicure Patty) on her riser winds
// up and kicks the rim; the wheel spins, the bulbs chase, the flapper ticks faster and faster, then slower and slower,
// and it stops on one; the wedge lights up, the bulbs flash together, confetti comes down and she jumps for joy; the
// spotlights swing in on her. Behind: a starburst backdrop in rays of gold and violet, the audience in tiers either side
// (roster feet lit by the stage's spill), a lighting truss with its cans overhead, the show's marquee sign at the top
// left. Below: the black lacquer stage, the wheel, its lights and the contestant mirrored in it, gaffer-taped cables
// running off, a floor monitor.
//
// Far to near: the backdrop, the tiers and the truss (0.8), the stage floor (0.6); live: the spotlights' beams (0.75),
// the wheel, the flapper, the bulbs and their reflections, the contestant and the confetti (0.5).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { footCrowd } from '../../art/scene/crowd';
import type { Ground } from '../../art/scene/world';
import { PEEL_HEAD, type PeelLook, type PeelPattern, type PeelShape, drawPeelSkin, handleFrom, headFrom } from '../../art/peelArt';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('peelroulette');

const W = 560;
const H = 600;
const LOOP = 8;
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
const INK = '#2a1810';

/** The wheel: its hub on screen, its face's radius (units, before the turn), how far it's turned towards the contestant
 *  (its width's squash) and leaned, its rim's depth. */
const WH = { x: 222, y: 186, r: 138, sx: 0.8, roll: -0.06, depth: 16 };
/** The stage's front edge line and the floor (the stage runs from here down out of the card). */
const STAGE = 318;
/** The contestant (Pedicure Patty) on her riser at the right. */
const WHO = 'patty';
const PATTY = { x: 430, y: 300, w: 108 };
/** The wedges: the game's peels in plain colours (their shape, base, pattern, the pattern's colour, metal, the handle,
 *  studs). */
const WEDGES: { col: string; peel: [PeelShape, string, PeelPattern, string, boolean, string?, string?] }[] = [
  { col: '#d8302a', peel: ['round', '#d9a066', 'grain', '#7a4a22', false] },
  { col: '#f4c430', peel: ['round', '#c8743a', 'plain', '#ffd2a8', true, '#3a2a20'] },
  { col: '#7a3ac8', peel: ['paddle', '#1a1030', 'circuit', '#3ae8ff', false, '#ff4fa3'] },
  { col: '#2a9a8a', peel: ['oval', '#1d1a24', 'marble', '#8a7ad8', true, '#2a2430'] },
  { col: '#e8602a', peel: ['square', '#efe9e2', 'marble', '#7a7a8a', false, '#c7ccd4'] },
  { col: '#2a5ac8', peel: ['spade', '#c8102e', 'gems', '#ffd23f', true, '#ffd23f', '#ffd23f'] },
  { col: '#e83a8a', peel: ['oval', '#1f4fbf', 'gems', '#e8edf2', true, '#c9cfd8', '#e8edf2'] },
  { col: '#f4c430', peel: ['square', '#128a4a', 'gems', '#ffd23f', true, '#ffd23f', '#ffd23f'] },
  { col: '#2a9a8a', peel: ['round', '#7a3ac8', 'facets', '#e0c8ff', true, '#c9cfd8', '#e0c8ff'] },
  { col: '#d8302a', peel: ['spade', '#ffc93a', 'facets', '#b07a10', true, '#ffd23f', '#fff4b0'] },
];
const N = WEDGES.length;
const SEG = TAU / N;
/** The wedge the wheel lands on (under the flapper at the right). */
const WIN = 5;

// ——— the studio ———

/** The backdrop: a starburst of rays in gold and violet fanning from behind the wheel, edged in bulbs, deep violet in
 *  the dark beyond; a haze over it all. */
function backdrop(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, STAGE);
  g.addColorStop(0, '#120826');
  g.addColorStop(1, '#2a1240');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, STAGE + 4);
  // the starburst panel: an arch behind the wheel, its rays alternating, brighter at the centre
  const cx = WH.x + 20;
  const cy = WH.y + 10;
  ctx.save();
  const arch = new Path2D();
  arch.ellipse(cx, cy + 40, 270, 300, 0, 0, TAU);
  ctx.clip(arch);
  const nr = 28;
  for (let i = 0; i < nr; i++) {
    const a0 = (i / nr) * TAU;
    const a1 = ((i + 1) / nr) * TAU;
    ctx.fillStyle = i % 2 ? '#3a1a6a' : '#c8862a';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * 600, cy + Math.sin(a0) * 600);
    ctx.lineTo(cx + Math.cos(a1) * 600, cy + Math.sin(a1) * 600);
    ctx.closePath();
    ctx.fill();
  }
  surface(ctx, r, { x: 0, y: 0, w: W, h: STAGE }, '#6a4a6a', { over: true, vary: 0.35, strokes: 0.2 });
  // (the light falling off away from the wheel: the rays glow near it and go dark at the panel's edge)
  const fall = ctx.createRadialGradient(cx, cy, 40, cx, cy, 300);
  fall.addColorStop(0, rgba('#fff0c8', 0.35));
  fall.addColorStop(0.45, rgba('#000000', 0));
  fall.addColorStop(1, rgba('#0a0418', 0.75));
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, W, STAGE);
  ctx.restore();
  // the panel's bulb edge
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    const x = cx + Math.cos(a) * 270;
    const y = cy + 40 + Math.sin(a) * 300;
    if (y > STAGE - 4 || x < -4 || x > W + 4) continue;
    ctx.fillStyle = '#5a3a1a';
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = i % 2 ? '#ffe8a0' : '#ffb84a';
    ctx.beginPath();
    ctx.arc(x - 0.5, y - 0.5, 2.2, 0, TAU);
    ctx.fill();
  }
  softly(ctx, { x: 0, y: 0, w: W, h: STAGE }, (c) => {
    for (let i = 0; i < 64; i += 2) {
      const a = (i / 64) * TAU;
      const x = cx + Math.cos(a) * 270;
      const y = cy + 40 + Math.sin(a) * 300;
      if (y > STAGE - 4) continue;
      const lg = c.createRadialGradient(x, y, 0, x, y, 14);
      lg.addColorStop(0, rgba('#ffc860', 0.5));
      lg.addColorStop(1, rgba('#ffc860', 0));
      c.fillStyle = lg;
      c.fillRect(x - 14, y - 14, 28, 28);
    }
  }, 0.25, 'screen');
}

/** The audience in tiers either side of the stage: stepped risers going up and back, a row of roster feet on each
 *  (lit by the stage's spill on the edges towards it, dark behind), the tiers' rails lit. */
function tiers(ctx: Ctx): void {
  for (const side of [-1, 1]) {
    for (let k = 3; k >= 0; k--) {
      // each tier a step up and back (the far ones first): further out to the side and higher, smaller, sloping
      // down towards the stage (the seating wraps round it)
      const s = 1 - k * 0.12;
      const y = STAGE - 40 - k * 46;
      const x0 = side < 0 ? -30 : W - 160 + k * 12;
      const x1 = side < 0 ? 160 - k * 14 : W + 30;
      const pivot = side < 0 ? x1 : x0;
      ctx.save();
      ctx.translate(pivot, y);
      ctx.rotate(side * 0.1);
      ctx.translate(-pivot, -y);
      // the riser's face: dark, the stage's spill in violet along its top edge, aisle lights in it
      const fg = ctx.createLinearGradient(0, y, 0, y + 46);
      fg.addColorStop(0, '#2a1640');
      fg.addColorStop(1, '#0c0614');
      ctx.fillStyle = fg;
      ctx.fillRect(x0, y, x1 - x0, 46);
      const g: Ground = { horizon: y - 400, vx: (x0 + x1) / 2, foot: y + 4, w: x1 - x0 };
      footCrowd(ctx, {
        g,
        ids: ['bob', 'tony', 'harold', 'clara', 'baby', 'tina', 'bella', 'sock'],
        rows: 1,
        z0: 1,
        z1: 1,
        u0: -1,
        u1: 1,
        size: 40 * s,
        density: 0.95,
        leg: 50,
        stance: STANCES.awe,
        air: { color: '#1e0e30', far: 0.2 + k * 0.1 },
        lightX: side < 0 ? W : 0,
        lightCol: '#ffb0e0',
        backlit: 0.6 + k * 0.08,
        shadowCol: '#12081e',
        seed: 31 + k * 7 + (side + 1) * 3,
      });
      // the step's nosing: a thin lit edge, little aisle lights along it
      ctx.fillStyle = rgba('#c8a0ff', 0.35);
      ctx.fillRect(x0, y + 4, x1 - x0, 1);
      for (let x = x0 + 12; x < x1; x += 34) {
        ctx.fillStyle = '#ffcf7a';
        ctx.fillRect(x, y + 10, 3, 2);
      }
      ctx.restore();
    }
    // the haze of the stage lights between the audience and the stage
    const hz = ctx.createLinearGradient(side < 0 ? 170 : W - 170, 0, side < 0 ? -20 : W + 20, 0);
    hz.addColorStop(0, rgba('#5a2a8a', 0));
    hz.addColorStop(1, rgba('#5a2a8a', 0.25));
    ctx.fillStyle = hz;
    ctx.fillRect(side < 0 ? -20 : W - 170, 100, 190, STAGE - 100);
  }
}

/** The lighting truss across the top: a box truss in silver, the cans hanging off it (their lenses lit), its haze. */
function truss(ctx: Ctx): void {
  const y = 26;
  ctx.fillStyle = '#5a5a6a';
  ctx.fillRect(0, y - 8, W, 3);
  ctx.fillRect(0, y + 6, W, 3);
  ctx.strokeStyle = rgba('#9a9aaa', 0.8);
  ctx.lineWidth = 1.2;
  for (let x = 0; x < W; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + 14, y + 7);
    ctx.moveTo(x + 14, y - 6);
    ctx.lineTo(x, y + 7);
    ctx.stroke();
  }
  for (const [x, a] of [[40, 0.5], [120, 0.3], [440, -0.3], [520, -0.5]] as [number, number][]) {
    ctx.save();
    ctx.translate(x, y + 10);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(-9, 0, 9, 0);
    g.addColorStop(0, '#1a1a22');
    g.addColorStop(0.4, '#5a5a6a');
    g.addColorStop(1, '#141418');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-9, 0, 18, 24, 3);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.ellipse(0, 24, 8, 3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** The show's marquee at the top left: PEEL ROULETTE in red on cream, ringed with bulbs, on a gold frame, hanging
 *  from the truss on two chains. The bulbs chase live. */
const MARQ = { x: 24, y: 92, w: 94, h: 42 };
function marquee(ctx: Ctx): void {
  const { x, y, w: mw, h: mh } = MARQ;
  ctx.strokeStyle = '#6a6a78';
  ctx.lineWidth = 1.5;
  for (const cx of [x + 22, x + mw - 22]) {
    ctx.beginPath();
    ctx.moveTo(cx, 34);
    ctx.lineTo(cx, y);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#000000', 0.4);
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 5, mw, mh, 8);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + mh);
  g.addColorStop(0, '#ffe8a0');
  g.addColorStop(0.5, '#c8902a');
  g.addColorStop(1, '#7a4a10');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, mw, mh, 8);
  ctx.fill();
  ctx.fillStyle = '#2a0a1a';
  ctx.beginPath();
  ctx.roundRect(x + 7, y + 7, mw - 14, mh - 14, 5);
  ctx.fill();
  ctx.font = 'bold 14px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#ff4a3a', 0.4);
  ctx.fillText('PEEL', x + mw / 2, y + mh * 0.36 + 1);
  ctx.fillStyle = '#ffe8c8';
  ctx.fillText('PEEL', x + mw / 2, y + mh * 0.36);
  ctx.font = 'bold 10.5px Fredoka, sans-serif';
  ctx.fillStyle = '#ff5a4a';
  ctx.fillText('ROULETTE', x + mw / 2, y + mh * 0.68);
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, mw, mh, 8);
  ctx.stroke();
}
/** The marquee's bulbs (round its frame). */
const MARQ_BULBS: [number, number][] = (() => {
  const { x, y, w: mw, h: mh } = MARQ;
  const out: [number, number][] = [];
  for (let i = 0; i < 10; i++) out.push([x + 6 + (i * (mw - 12)) / 9, y + 3.5]);
  for (let i = 1; i < 4; i++) out.push([x + mw - 3.5, y + 3.5 + (i * (mh - 7)) / 4]);
  for (let i = 9; i >= 0; i--) out.push([x + 6 + (i * (mw - 12)) / 9, y + mh - 3.5]);
  for (let i = 3; i >= 1; i--) out.push([x + 3.5, y + 3.5 + (i * (mh - 7)) / 4]);
  return out;
})();

/** The stage: black lacquer in perspective (the studio's lights in long streaks on it, its boards' seams running away
 *  from us), its lit front lip; the riser under the contestant; gaffer-taped cables snaking off; a floor monitor. The
 *  wheel's and her reflections are live. */
function stage(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, STAGE, 0, H);
  g.addColorStop(0, '#1e1030');
  g.addColorStop(0.3, '#0e0818');
  g.addColorStop(1, '#06040a');
  ctx.fillStyle = g;
  ctx.fillRect(0, STAGE, W, H - STAGE);
  // the boards' seams, running away to a point behind the wheel
  ctx.strokeStyle = rgba('#3a2a4a', 0.5);
  ctx.lineWidth = 1;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(280 + i * 14, STAGE);
    ctx.lineTo(280 + i * 70, H);
    ctx.stroke();
  }
  // the lights mirrored in the lacquer: the starburst's glow, the bulbs' row, the cans' streaks
  softly(ctx, { x: 0, y: STAGE, w: W, h: H - STAGE }, (c) => {
    const lg = c.createRadialGradient(WH.x + 20, STAGE + 30, 10, WH.x + 20, STAGE + 30, 260);
    lg.addColorStop(0, rgba('#ffb860', 0.35));
    lg.addColorStop(0.5, rgba('#8a3ac8', 0.15));
    lg.addColorStop(1, rgba('#8a3ac8', 0));
    c.fillStyle = lg;
    c.fillRect(0, STAGE, W, H - STAGE);
    for (const x of [40, 120, 440, 520]) {
      const sg = c.createLinearGradient(0, STAGE, 0, H);
      sg.addColorStop(0, rgba('#fff0d0', 0.18));
      sg.addColorStop(1, rgba('#fff0d0', 0));
      c.fillStyle = sg;
      c.fillRect(x - 6, STAGE, 12, H - STAGE);
    }
  }, 0.25, 'screen');
  // the stage's front lip: a strip of light along the edge where it meets the backdrop's foot
  ctx.fillStyle = '#ffd890';
  ctx.fillRect(0, STAGE - 1, W, 2);
  ctx.fillStyle = rgba('#ffd890', 0.25);
  ctx.fillRect(0, STAGE + 1, W, 4);
  // gaffer-taped cables from the wheel's stand off to the lower left, a floor monitor at the lower right
  for (const [x0, y0, x1, y1, cx1, cy1] of [[200, STAGE + 30, -10, 520, 120, 470], [214, STAGE + 30, -10, 548, 150, 520]] as [number, number, number, number, number, number][]) {
    ctx.strokeStyle = '#020204';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx1, cy1, x1, y1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#a890d0', 0.7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 1.5);
    ctx.quadraticCurveTo(cx1, cy1 - 1.5, x1, y1 - 1.5);
    ctx.stroke();
  }
  for (const [x, y, a] of [[150, 452, -0.5], [80, 500, -0.35]] as [number, number, number][]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = '#c8c0b0';
    ctx.fillRect(-13, -5, 26, 10);
    ctx.fillStyle = rgba('#ffffff', 0.3);
    ctx.fillRect(-13, -5, 26, 2);
    ctx.restore();
  }
  // the spots' pools on the lacquer, and the floor's glow-tape marks (the contestant's spot, the wheel's)
  for (const [x, y, rx] of [[150, 400, 90], [420, 430, 80]] as [number, number, number][]) {
    const pg = ctx.createRadialGradient(x, y, 0, x, y, rx);
    pg.addColorStop(0, rgba('#fff0e0', 0.1));
    pg.addColorStop(1, rgba('#fff0e0', 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.3);
    ctx.translate(-x, -y);
    ctx.fillStyle = pg;
    ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
    ctx.restore();
  }
  for (const [x, y] of [[330, 372], [372, 360], [96, 384]] as [number, number][]) {
    ctx.strokeStyle = rgba('#c8ff9a', 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 2);
    ctx.lineTo(x + 6, y + 2);
    ctx.moveTo(x + 6, y - 2);
    ctx.lineTo(x - 6, y + 2);
    ctx.stroke();
  }
  // the floor monitor: a black wedge speaker facing back at the stage, its grille, a gleam on its edge
  const mx = 470;
  const my = 520;
  ctx.fillStyle = '#0a0a10';
  ctx.beginPath();
  ctx.moveTo(mx - 64, my + 30);
  ctx.lineTo(mx - 52, my - 22);
  ctx.lineTo(mx + 64, my - 22);
  ctx.lineTo(mx + 78, my + 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e1e28';
  ctx.beginPath();
  ctx.moveTo(mx - 48, my - 18);
  ctx.lineTo(mx + 60, my - 18);
  ctx.lineTo(mx + 66, my + 6);
  ctx.lineTo(mx - 54, my + 6);
  ctx.closePath();
  ctx.fill();
  texture(ctx, 'worn', 'alpha', { x: mx - 70, y: my - 24, w: 150, h: 56 }, { scale: 30, alpha: 0.3 });
  ctx.strokeStyle = rgba('#c8a8ff', 0.75);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(mx - 52, my - 22);
  ctx.lineTo(mx + 64, my - 22);
  ctx.stroke();
}

/** The contestant's riser: a round drum of light, gold-rimmed, glowing pink from inside. */
function riser(ctx: Ctx): void {
  const { x, y } = PATTY;
  const rx = 74;
  const ry = 16;
  const h = 22;
  ctx.fillStyle = rgba('#000000', 0.5);
  ctx.beginPath();
  ctx.ellipse(x, y + h + 6, rx + 10, ry + 4, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  g.addColorStop(0, '#5a1a4a');
  g.addColorStop(0.4, '#e84aa8');
  g.addColorStop(0.7, '#ff9ad8');
  g.addColorStop(1, '#6a1a5a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + h, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(x - rx, y);
  ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  // its top: a gold rim round a dark disc
  ctx.fillStyle = '#2a1030';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffd25a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y + h, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
}

// ——— the wheel ———

/** A peel look from its plain parts. */
function look(i: number): PeelLook {
  const [shape, base, pattern, pc, metal, handle, studs] = WEDGES[i].peel;
  return { shape, head: headFrom(base), handle: handleFrom(handle ?? '#8a5a2b'), pattern, patternColor: pc, metal, studs, trail: pc, seed: `roulette${i}` };
}

/** The wheel's face, flat (it's turned and leaned when drawn): ten wedges in lacquered colours, each with its peel laid
 *  along it (the handle towards the hub, the head out by the rim), white-and-gold dividers, gold pegs round the edge,
 *  the hub a gold boss with a star. A texel a unit. */
const FACE = 2 * WH.r + 8;
function faceImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(FACE, FACE);
  const o = FACE / 2;
  const R = WH.r;
  x.translate(o, o);
  for (let i = 0; i < N; i++) {
    const a0 = -SEG / 2 + i * SEG;
    const a1 = a0 + SEG;
    const g = x.createRadialGradient(0, 0, 20, 0, 0, R);
    g.addColorStop(0, WEDGES[i].col);
    g.addColorStop(0.85, WEDGES[i].col);
    g.addColorStop(1, rgba('#000000', 0.5));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 0);
    x.arc(0, 0, R, a0, a1);
    x.closePath();
    x.fill();
    // (lacquer: a lighter band across each wedge)
    x.fillStyle = rgba('#ffffff', 0.12);
    x.beginPath();
    x.moveTo(0, 0);
    x.arc(0, 0, R * 0.75, a0 + SEG * 0.15, a0 + SEG * 0.45);
    x.closePath();
    x.fill();
    // its peel along it, the head out
    const skin = drawPeelSkin(look(i));
    const k = (R * 0.72) / 300;
    x.save();
    x.rotate(i * SEG + Math.PI / 2);
    x.translate(0, -R * 0.66);
    x.scale(k, k);
    x.translate(-PEEL_HEAD.x, -PEEL_HEAD.y);
    // (its shadow on the wedge, then the peel)
    const [sh, shx] = makeCanvas(skin.width, skin.height);
    shx.drawImage(skin, 0, 0);
    shx.globalCompositeOperation = 'source-in';
    shx.fillStyle = '#000000';
    shx.fillRect(0, 0, skin.width, skin.height);
    x.globalAlpha = 0.35;
    x.drawImage(sh, 6, 8);
    x.globalAlpha = 1;
    x.drawImage(skin, 0, 0);
    x.restore();
  }
  // the dividers: white lines with a gold edge
  for (let i = 0; i < N; i++) {
    const a = -SEG / 2 + i * SEG;
    x.strokeStyle = '#fff6e0';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
    x.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    x.stroke();
    x.strokeStyle = rgba('#c8902a', 0.8);
    x.lineWidth = 1;
    x.stroke();
  }
  // the rim: a gold band, the pegs on it
  x.strokeStyle = '#7a4a10';
  x.lineWidth = 9;
  x.beginPath();
  x.arc(0, 0, R - 3, 0, TAU);
  x.stroke();
  const rg = x.createLinearGradient(-R, -R, R, R);
  rg.addColorStop(0, '#fff0b0');
  rg.addColorStop(0.5, '#d8a040');
  rg.addColorStop(1, '#8a5a1a');
  x.strokeStyle = rg;
  x.lineWidth = 6;
  x.stroke();
  for (let i = 0; i < N; i++) {
    const a = -SEG / 2 + i * SEG;
    const px = Math.cos(a) * (R - 3);
    const py = Math.sin(a) * (R - 3);
    x.fillStyle = '#5a3a10';
    x.beginPath();
    x.arc(px + 0.8, py + 0.8, 4.4, 0, TAU);
    x.fill();
    x.fillStyle = '#ffe8a0';
    x.beginPath();
    x.arc(px, py, 3.6, 0, TAU);
    x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(px - 1, py - 1, 1.2, 0, TAU);
    x.fill();
  }
  // the hub: a gold boss, a star
  const hg = x.createRadialGradient(-6, -6, 2, 0, 0, 24);
  hg.addColorStop(0, '#fff8d0');
  hg.addColorStop(0.5, '#e8b040');
  hg.addColorStop(1, '#6a4010');
  x.fillStyle = hg;
  x.beginPath();
  x.arc(0, 0, 24, 0, TAU);
  x.fill();
  x.strokeStyle = rgba(INK, 0.8);
  x.lineWidth = 1.6;
  x.stroke();
  x.fillStyle = '#d8302a';
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? 6 : 14;
    x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
  x.strokeStyle = rgba(INK, 0.9);
  x.lineWidth = 1.2;
  x.beginPath();
  x.arc(0, 0, R, 0, TAU);
  x.stroke();
  return c;
}

/** The wheel's stand: a tapered gold column from the stage up behind the hub, a heavy round base, lit from the left. */
function stand(ctx: Ctx): void {
  const { x, y } = WH;
  const g = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
  g.addColorStop(0, '#fff0b0');
  g.addColorStop(0.35, '#c8902a');
  g.addColorStop(1, '#4a2a08');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 12, y);
  ctx.lineTo(x + 12, y);
  ctx.lineTo(x + 22, STAGE + 18);
  ctx.lineTo(x - 22, STAGE + 18);
  ctx.closePath();
  ctx.fill();
  // (its shadow and a pool of the spots' light on the lacquer round its base)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffe0b0', 0.12);
  ctx.beginPath();
  ctx.ellipse(x, STAGE + 22, 110, 20, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = rgba('#000000', 0.6);
  ctx.beginPath();
  ctx.ellipse(x + 6, STAGE + 25, 70, 13, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a2408';
  ctx.beginPath();
  ctx.ellipse(x, STAGE + 22, 58, 12, 0, 0, TAU);
  ctx.fill();
  const bg = ctx.createLinearGradient(x - 58, 0, x + 58, 0);
  bg.addColorStop(0, '#ffe8a0');
  bg.addColorStop(0.4, '#b8802a');
  bg.addColorStop(1, '#3a2008');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(x, STAGE + 16, 56, 11, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the flapper's post: a gold arm out from the stand to the wheel's right edge
  const [fx, fy] = flapperBase();
  ctx.strokeStyle = '#7a4a10';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 70);
  ctx.quadraticCurveTo(fx + 24, y + 60, fx + 14, fy);
  ctx.stroke();
  ctx.strokeStyle = '#ffd890';
  ctx.lineWidth = 2;
  ctx.stroke();
}
/** Where the flapper hangs: just outside the rim at the right (3 o'clock), where the face's edge is on screen. */
function flapperBase(): [number, number] {
  const [ex, ey] = facePoint(0, WH.r + 18);
  return [ex, ey];
}
/** A point on the face (angle a from the face's right, radius rr) on screen, the face turned and leaned. */
function facePoint(a: number, rr: number): [number, number] {
  const fx = Math.cos(a) * rr * WH.sx;
  const fy = Math.sin(a) * rr;
  const c = Math.cos(WH.roll);
  const s = Math.sin(WH.roll);
  return [WH.x + fx * c - fy * s, WH.y + fx * s + fy * c];
}

// ——— the beats ———

/** The beats: the wind-up, the kick, the spin slowing to a stop, the win, the jump, the settle. */
const T = { wind: 0.3, kick: 0.85, stop: 5.0, win: 5.15, jump: 5.3, calm: 7.4 };
/** The spin's whole turn count: it lands back where it started, on the winning wedge. */
const TURNS = 3;
/** The wheel's angle at t: at rest on the winning wedge, nudged back by the kick's wind-up, then spun round TURNS times,
 *  slowing (the pegs biting at the end), a little rock back as it settles. */
function spinAt(t: number): number {
  const rest = -WIN * SEG;
  if (t < T.kick) return rest - sstep(T.wind, T.kick, t) * 0.03;
  if (t < T.stop) {
    const u = (t - T.kick) / (T.stop - T.kick);
    // (fast off the kick, easing out: 1 − (1 − u)^2.6)
    return rest - 0.03 + (TURNS * TAU + 0.03) * (1 - (1 - u) ** 2.6);
  }
  const d = t - T.stop;
  return rest + TURNS * TAU - Math.sin(d * 9) * Math.exp(-d * 5) * 0.04;
}
/** How fast the wheel turns at t (radians a second). */
const spinRate = (t: number) => (spinAt(Math.min(LOOP, t + 0.02)) - spinAt(Math.max(0, t - 0.02))) / 0.04;
/** How much the flapper's bent by the peg passing it (0 at rest … 1 flicked), at the wheel's angle. */
function flapAt(a: number): number {
  // (each peg reaches the flapper at a = −SEG/2 + i·SEG past it: it bends as the peg pushes and snaps back after)
  const ph = (((a + SEG / 2) % SEG) + SEG) % SEG / SEG;
  return ph < 0.3 ? Math.sin((ph / 0.3) * Math.PI * 0.5) : Math.max(0, Math.cos(((ph - 0.3) / 0.2) * Math.PI * 0.5)) * Math.exp(-(ph - 0.3) * 8);
}

/** The win's glow (0 … 1, flashing). */
const winAt = (t: number) => sstep(T.win, T.win + 0.15, t) * (1 - sstep(T.calm - 0.6, T.calm, t));

// ——— the live parts ———

interface Parts {
  face: HTMLCanvasElement;
  /** Patty winding up (toes curled), kicking (toes flung) and jumping for joy. */
  ready: LitFoot;
  kick: LitFoot;
  joy: LitFoot;
  /** A spotlight's beam, drawn once (a soft cone pointing down). */
  beam: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();

/** Patty under the stage lights: a warm spot from the upper left, the backdrop's gold and violet behind her, the
 *  riser's pink glow from below. */
const PATTY_LIGHT: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#fff0e0', shade: '#6a4a8a' },
  wash: '#ffeef0',
  bounce: { col: '#ff6ac0', a: 0.5 },
  rims: [
    { from: [0.9, -0.3], col: '#e0c8ff', a: 1, w: 3.5 },
    { from: [-0.8, -0.5], col: '#ffe0a0', a: 0.7, w: 2.5 },
  ],
  fade: [345, 292],
};

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const face = faceImg();
  yield;
  const ready = yield* litFootSteps(WHO, STANCES.sneak.pose, PATTY.w, { leg: 160, light: PATTY_LIGHT, flip: true });
  const kick = yield* litFootSteps(WHO, pose({ curl: -0.75, wiggle: [0.6, -0.4, 0.5, -0.5, 0.4] }), PATTY.w, { leg: 160, light: PATTY_LIGHT, flip: true });
  const joy = yield* litFootSteps(WHO, STANCES.awe.pose, PATTY.w, { leg: 160, light: PATTY_LIGHT, flip: true });
  yield;
  const [beam, bx] = makeCanvas(90, 300);
  const g = bx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, rgba('#fff4d8', 0.5));
  g.addColorStop(1, rgba('#fff4d8', 0));
  bx.fillStyle = g;
  bx.beginPath();
  bx.moveTo(40, 0);
  bx.lineTo(50, 0);
  bx.lineTo(90, 300);
  bx.lineTo(0, 300);
  bx.closePath();
  bx.fill();
  return (partsC.v = { face, ready, kick, joy, beam });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The wheel at angle a: its rim's depth behind it (the drum's edge on the side turned away), its face turned and
 *  leaned, its winning wedge lit at the win. */
function drawWheel(ctx: Ctx, P: Parts, a: number, t: number, mirror = false): void {
  ctx.save();
  ctx.translate(WH.x, WH.y);
  ctx.rotate(WH.roll);
  ctx.scale(WH.sx, 1);
  // the drum's edge: the rim's depth, showing on the side turned away (the left)
  if (!mirror) {
    ctx.fillStyle = '#3a2008';
    ctx.beginPath();
    ctx.arc(-WH.depth / WH.sx, 0, WH.r + 1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8a5a1a';
    ctx.beginPath();
    ctx.arc(-WH.depth / WH.sx / 2, 0, WH.r + 1, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
  }
  ctx.save();
  ctx.rotate(a);
  ctx.drawImage(P.face, -FACE / 2, -FACE / 2);
  ctx.restore();
  // (spinning fast: the face smeared round after itself)
  const sp = spinRate(t);
  if (sp > 3 && !mirror) {
    ctx.globalAlpha = Math.min(0.45, (sp - 3) / 12);
    for (const back of [0.035, 0.07]) {
      ctx.save();
      ctx.rotate(a - sp * back);
      ctx.drawImage(P.face, -FACE / 2, -FACE / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  const wk = mirror ? 0 : winAt(t);
  if (wk > 0) {
    // (the winning wedge, now under the flapper at the face's right, lit up and flashing)
    const fl = 0.55 + 0.45 * Math.sin(t * w(16));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(WH.r * 0.6, 0, 10, WH.r * 0.6, 0, WH.r * 0.6);
    g.addColorStop(0, rgba('#fff4c0', 0.35 * wk * fl));
    g.addColorStop(1, rgba('#fff4c0', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, WH.r, -SEG / 2, SEG / 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = rgba('#fffbe0', 0.95 * wk);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, WH.r - 2, -SEG / 2, SEG / 2);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/** The bulbs round the rim: chasing while it spins, all flashing at the win, a soft glow each. */
function bulbs(ctx: Ctx, a: number, t: number): void {
  const n = 30;
  const wk = winAt(t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const ang = a + (i / n) * TAU;
    const [x, y] = facePoint(ang, WH.r + 8);
    // (12 steps a second, 96 a loop: rounds of three; each step centred on its moment, so the loop point falls
    // mid-step)
    const chase = (i + Math.floor(t * 12 + 0.5)) % 3 === 0 ? 1 : 0.35;
    const flash = wk > 0 ? (Math.sin(t * w(14)) > 0 ? 1 : 0.4) : chase;
    ctx.fillStyle = rgba('#fff2c0', 0.5 + 0.5 * flash);
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, TAU);
    ctx.fill();
    if (flash > 0.5) glowFast(ctx, x, y, 9, '#ffc860', 0.35 * flash);
  }
  ctx.restore();
}

/** The flapper: a red leather tongue on its gold pivot just outside the rim at the right, pointing in, flicked up by
 *  each peg and slapping back. */
function flapper(ctx: Ctx, a: number): void {
  const [fx, fy] = flapperBase();
  const bend = flapAt(a);
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(Math.PI + WH.roll - bend * 0.55);
  ctx.scale(1.35, 1.35);
  ctx.fillStyle = rgba('#000000', 0.35);
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.lineTo(30, 7);
  ctx.lineTo(0, 11);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(0, -6, 0, 6);
  g.addColorStop(0, '#ff6a5a');
  g.addColorStop(0.5, '#c8201a');
  g.addColorStop(1, '#5a0a08');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.quadraticCurveTo(18, -6, 32, 0);
  ctx.quadraticCurveTo(18, 6, 0, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffd25a';
  ctx.beginPath();
  ctx.arc(fx, fy, 5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

/** Patty at t: winding up (leaning back on her riser), the kick (lunging at the rim, toes flung), watching it spin
 *  (leaning in as it slows), the jump for joy at the win, settling. */
function pattyAt(t: number): { img: 'ready' | 'kick' | 'joy'; tilt: number; dx: number; lift: number; sx: number; sy: number } {
  if (t < T.kick + 0.35) {
    // (wound up, then easing out of it into the watching stance)
    const wind = sstep(T.wind, T.kick - 0.05, t) * (1 - sstep(T.kick + 0.1, T.kick + 0.35, t));
    const lunge = t > T.kick - 0.08 ? Math.sin(sat((t - T.kick + 0.08) / 0.43) * Math.PI) : 0;
    return { img: lunge > 0.2 ? 'kick' : 'ready', tilt: 0.12 * wind - lunge * 0.4, dx: 14 * wind - lunge * 48, lift: lunge * 26, sx: 1 + lunge * 0.04, sy: 1 - lunge * 0.04 };
  }
  if (t < T.win) {
    // watching it go round: leaning in more as it slows, a nervous bob in time with the ticks
    const lean = sstep(T.kick + 0.4, T.stop, t);
    const bob = Math.abs(Math.sin(t * w(5))) * (1 - lean) * 4 * sstep(T.kick + 0.35, T.kick + 0.6, t);
    return { img: 'ready', tilt: -0.1 * lean, dx: -10 * lean, lift: bob, sx: 1, sy: 1 };
  }
  // the win: two hops for joy, toes spread, then she settles back
  const d = t - T.jump;
  const hop = d > 0 && d < 1.3 ? Math.abs(Math.sin((d / 0.65) * Math.PI)) * 62 * (1 - d / 2) : 0;
  const settle = sstep(T.calm - 0.5, T.calm + 0.4, t);
  return { img: settle > 0.5 ? 'ready' : 'joy', tilt: (Math.sin(Math.max(0, d) * 7) * 0.08 - 0.1) * (1 - settle), dx: -10 * (1 - settle), lift: hop, sx: 1 - hop / 900, sy: 1 + hop / 600 };
}

/** The kick's smack on the rim: a white star of impact and speed lines off it. */
function impact(ctx: Ctx, t: number): void {
  const d = t - T.kick;
  if (d < 0 || d > 0.35) return;
  const u = d / 0.35;
  const [x, y] = facePoint(0.55, WH.r + 4);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 40 * (1 - u * 0.5), '#fff4d0', 0.8 * (1 - u));
  ctx.strokeStyle = rgba('#ffffff', 0.9 * (1 - u));
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const a = 0.2 + (i / 7) * Math.PI * 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (8 + u * 18), y + Math.sin(a) * (8 + u * 18));
    ctx.lineTo(x + Math.cos(a) * (18 + u * 30), y + Math.sin(a) * (18 + u * 30));
    ctx.stroke();
  }
  ctx.restore();
}

function patty(ctx: Ctx, P: Parts, t: number, mirror = false): void {
  const c = pattyAt(t);
  const img = P[c.img];
  if (!mirror) {
    // (the spot's pool on her riser, and her shadow in it)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#fff0d8', 0.16);
    ctx.beginPath();
    ctx.ellipse(PATTY.x, PATTY.y + 1, 70, 14, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    groundShadow(ctx, PATTY.x + c.dx + 4, PATTY.y + 2, PATTY.w * 0.42 * (1 - c.lift / 120), 6, 0.75, '#140818');
  }
  drawLitFoot(ctx, img, { tilt: c.tilt, lift: c.lift * (220 / PATTY.w), sx: c.sx, sy: c.sy }, PATTY.x + c.dx, PATTY.y, PATTY.w);
}

/** The spotlights: two beams from the truss's cans, sweeping the stage while it spins, swinging in on Patty at the win. */
function spots(ctx: Ctx, P: Parts, t: number): void {
  const wk = winAt(t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x0, side] of [[40, 1], [520, -1]] as [number, number][]) {
    const sweep = Math.sin(t * w(1.6) + side) * 0.35;
    const toPatty = Math.atan2(PATTY.x - x0, PATTY.y - 30) * -1;
    const a = lerp(sweep + side * -0.45, toPatty, wk);
    ctx.save();
    ctx.translate(x0, 36);
    ctx.rotate(a);
    ctx.globalAlpha = 0.45 + 0.25 * wk;
    ctx.drawImage(P.beam, -45, 0, 90, 330);
    ctx.restore();
  }
  ctx.restore();
}

/** The marquee's bulbs chasing round it, all flashing at the win. */
function marqueeBulbs(ctx: Ctx, t: number): void {
  const wk = winAt(t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  MARQ_BULBS.forEach(([x, y], i) => {
    // (80 steps a loop, mid-step at the loop point)
    const on = wk > 0 ? Math.sin(t * w(14)) > 0 : (i + Math.floor(t * 10 + 0.5)) % 4 === 0;
    ctx.fillStyle = rgba(on ? '#fff6c8' : '#ffb84a', on ? 1 : 0.45);
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, TAU);
    ctx.fill();
    if (on) glowFast(ctx, x, y, 6, '#ffd070', 0.4);
  });
  ctx.restore();
}

/** Confetti: drifting down in the top right the whole time, and a cannon's burst over the stage at the win, every piece
 *  a tumbling paper square in the show's colours. */
function confetti(ctx: Ctx, t: number): void {
  const cols = ['#ff4a5a', '#ffd23f', '#5ad8ff', '#ff8ad8', '#7aff9a', '#ffffff'];
  const piece = (x: number, y: number, i: number, a: number) => {
    const spin = t * w(3 + (i % 4)) + i;
    ctx.fillStyle = rgba(cols[i % cols.length], a);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    // (its tumble half again its turn: |cos| repeats each half turn, so it's back where it started at the loop; at the
    // still's moment where it was at 1.3 times, so the still is as it was)
    ctx.scale(1, Math.abs(Math.cos(spin * 1.5 - 0.2 * (STILL_T * w(3 + (i % 4)) + i))) + 0.15);
    ctx.fillRect(-3.5, -2.4, 7, 4.8);
    ctx.restore();
  };
  // (the ambient drift in the top right corner)
  for (let i = 0; i < 18; i++) {
    const ph = ((t / LOOP) * (1 + (i % 2)) + hash(i)) % 1;
    const x = 400 + hash(i * 3.1) * 140 + Math.sin(t * w(1.2) + i) * 8;
    const y = -10 + ph * 170;
    piece(x, y, i, 0.85 * sstep(0, 0.12, ph) * (1 - sstep(0.75, 1, ph)));
  }
  // (the win's burst: out of the truss, spreading and falling over the stage)
  const d = t - T.win;
  if (d > 0 && d < LOOP - T.win) {
    for (let i = 0; i < 80; i++) {
      const life = 2.2 + hash(i * 7.7) * 0.6;
      if (d > life) continue;
      const u = d / life;
      const x0 = 80 + hash(i * 1.3) * 420;
      const x = x0 + Math.sin(d * 3 + i) * 12 + (hash(i * 2.9) - 0.5) * 60 * u;
      // (fired up out of the cannons by the truss, then falling)
      const y = 30 - hash(i * 5.3) * 70 + d * (110 + hash(i * 4.1) * 70) - Math.max(0, 0.35 - d) * 120 * hash(i * 6.1);
      piece(x, y, i + 3, 1 - u * u);
    }
  }
}

/** The stage's mirror: the wheel and Patty reflected in the lacquer, darkened, broken up a little at their feet. */
function reflections(ctx: Ctx, P: Parts, a: number, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, STAGE + 2, W, H - STAGE);
  ctx.clip();
  ctx.globalAlpha = 0.17;
  ctx.translate(0, 2 * (STAGE + 18));
  ctx.scale(1, -1);
  drawWheel(ctx, P, a, t, true);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, PATTY.y + 24, W, H - PATTY.y);
  ctx.clip();
  ctx.globalAlpha = 0.2;
  ctx.translate(0, 2 * (PATTY.y + 22));
  ctx.scale(1, -1);
  patty(ctx, P, t, true);
  ctx.restore();
  // (the lacquer's dark fade under them, the mirror going black away from the edge)
  const g = ctx.createLinearGradient(0, STAGE, 0, H);
  g.addColorStop(0, rgba('#06040a', 0));
  g.addColorStop(0.4, rgba('#06040a', 0.55));
  g.addColorStop(1, rgba('#06040a', 0.9));
  ctx.fillStyle = g;
  ctx.fillRect(0, STAGE + 2, W, H - STAGE);
}

function scene(ctx: Ctx, t: number, far: boolean, near: boolean): void {
  const P = partsAt();
  const a = spinAt(t);
  if (far) {
    spots(ctx, P, t);
    marqueeBulbs(ctx, t);
  }
  if (near) {
    reflections(ctx, P, a, t);
    drawWheel(ctx, P, a, t);
    bulbs(ctx, a, t);
    flapper(ctx, a);
    patty(ctx, P, t);
    impact(ctx, t);
    confetti(ctx, t);
    // (a twinkle on the winning wedge's peel)
    const wk = winAt(t);
    if (wk > 0) {
      const [x, y] = facePoint(0, WH.r * 0.62);
      // (a burst of light off the winning wedge, rays turning)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const burst = sstep(T.win, T.win + 0.25, t) * (1 - sstep(T.win + 0.6, T.calm, t));
      glowFast(ctx, x, y, 80, '#fff0b0', 0.18 * burst);
      ctx.translate(x, y);
      ctx.rotate(t * w(0.6));
      for (let i = 0; i < 10; i++) {
        ctx.rotate(TAU / 10);
        ctx.fillStyle = rgba('#fff4c8', 0.22 * burst);
        ctx.beginPath();
        ctx.moveTo(44, -1.5);
        ctx.lineTo(44 + 70 * burst, -7);
        ctx.lineTo(44 + 70 * burst, 7);
        ctx.lineTo(44, 1.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      twinkle(ctx, x, y - 6, 18 * wk * (0.7 + 0.3 * Math.sin(t * w(9))), wk, t * 0.8);
    }
  }
}

/** The still: the win, the wedge lit under the flapper, Patty in her jump, confetti coming down. */
const STILL_T = 6.2;

export const PEELROULETTE_CARD: CardSceneSpec = {
  id: 'peelroulette',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 196, r: 108 },
  row: { x: 70, y: 60, w: 440, h: 260 },
  budget: 4.75 * 1048576,
  textures: ['worn'],
  layers: [
    { id: 'backdrop', depth: 0.8, box: { x: 0, y: 0, w: W, h: STAGE + 4 }, draw: (ctx, r) => backdrop(ctx, r) },
    { id: 'tiers', depth: 0.8, box: { x: 0, y: 100, w: W, h: STAGE - 96 }, draw: (ctx) => tiers(ctx) },
    { id: 'truss', depth: 0.8, box: { x: 0, y: 0, w: W, h: 150 }, draw: (ctx) => {
      truss(ctx);
      marquee(ctx);
    } },
    { id: 'stage', depth: 0.6, box: { x: 0, y: STAGE - 4, w: W, h: H - STAGE + 4 }, draw: (ctx) => stage(ctx) },
    { id: 'stand', depth: 0.6, box: { x: 0, y: WH.y - 20, w: W, h: H - WH.y + 20 }, draw: (ctx) => {
      stand(ctx);
      riser(ctx);
    } },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T, true, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffe8f0', 0.04, { warm: '#ffc070', cool: '#6a4ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#0a0414', 0.5),
};

registerCardScene(PEELROULETTE_CARD, (k) => {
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
      ctx.save();
      ctx.translate(...k.shift(0.75));
      scene(ctx, t, true, false);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.5));
      scene(ctx, t, false, true);
      ctx.restore();
    },
  };
});
