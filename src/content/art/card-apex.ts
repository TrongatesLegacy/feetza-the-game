// Apex Predator's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) keeps a shark: its
// great tank fills the wall, lit blue from inside, and a great white has burst up through the surface, jaws gaping,
// going for the healthiest foot in the room, Toe-Sock Tina, dangling over the water and snatching her toes up (much
// more damage to healthy feet and to bosses; the feet are a quarter tougher). The shark is one wet body: slate back
// and white belly meeting in a soft line, the light sheeting off its streaming skin, the tank's blue on its rim, its
// gills cut deep, a black eye with the room in it; the mouth a throat going back into the dark past wet gums and
// rows of teeth, the back row half hidden. Far to near: the wall and the tank (depth 1), the shark's body and throat
// (a sprite), its lower jaw (a sprite: it snaps), the splash crown (a sprite), Tina (a sprite: she snatches up).
//
// Motion: every few seconds it sinks back, gathering (anticipation), then drives up at her (eased in, fast), the jaw
// gaping wider and snapping half shut at the top, and settles back with a little overshoot; she snatches her foot up
// as it comes and swings back down after; spray leaps off it at each lunge and falls under gravity, rings spread on
// the surface, the splash's light swells with the drive. Reduced motion: the still, mid-lunge.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type LiveFx, liveAll, motesLive } from '../../art/scene/cardLive';
import { type PathFn, type R, SPLIT, glowAt, glowFast, rim, solid, within } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { glassPane } from '../../art/scene/props';
import type { Material } from '../../art/style/materials';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, jolt, sweatDrop } from './cardBits';
import { BRASS, H, W, parlour } from './cardParlour';
import { warmSide } from './cardShop';

const TANK = { x: -10, y: 110, w: W + 20, h: H - 100 };
/** The water's surface in the tank. */
const SURF = 236;
const TINA = { x: 438, y: 128, w: 150 };
/** The shark is drawn in its own units (snout tip at 0, 0, facing +x), placed at SHARK, turned LUNGE, SK times big. */
const SHARK = { x: 360, y: 160 };
const SK = 1.15;
const LUNGE = -0.72;
/** Where it breaks the surface (the splash's middle). */
const BREAK = 262;
/** The hinge of its jaw (the gape's corner), in its own units. */
const HINGE: [number, number] = [-128, 44];
const WATER = '#2a8ac8';

/** A shark's wet skin: slate, a hard wet sheen, a fine grain. */
const SKIN: Material = { name: 'Shark skin', base: '#5a7484', shadowTint: '#0a1a2a', ramp: 0.7, form: 0.55, bevel: 0.45, rim: 0.6, tex: 'pores', texA: 0.1, specA: 0.5, specSize: 0.16 };

/** A point of the shark's drawing in the card's units. */
function toCard(x: number, y: number): [number, number] {
  const c = Math.cos(LUNGE);
  const s = Math.sin(LUNGE);
  return [SHARK.x + (c * x - s * y) * SK, SHARK.y + (s * x + c * y) * SK];
}
const HINGE_CARD = toCard(...HINGE);

const body: PathFn = (c) => {
  c.beginPath();
  c.moveTo(-460, -24);
  // the back, the dorsal fin, the long slope of the head to the snout
  c.bezierCurveTo(-420, -44, -380, -56, -342, -62);
  c.bezierCurveTo(-330, -110, -318, -160, -300, -190);
  c.bezierCurveTo(-282, -150, -262, -110, -234, -84);
  c.bezierCurveTo(-170, -82, -70, -64, -26, -34);
  c.bezierCurveTo(-4, -22, 8, -6, 4, 6);
  // the underside of the snout and the upper jaw back to the gape's corner
  c.bezierCurveTo(0, 16, -14, 20, -26, 18);
  c.bezierCurveTo(-60, 22, -100, 32, HINGE[0], HINGE[1]);
  // the throat and belly behind the jaw
  c.bezierCurveTo(-160, 70, -230, 104, -300, 118);
  c.bezierCurveTo(-360, 128, -420, 128, -460, 126);
  c.closePath();
};
const jaw: PathFn = (c) => {
  c.beginPath();
  c.moveTo(HINGE[0], HINGE[1]);
  c.bezierCurveTo(-96, 62, -62, 82, -40, 94);
  c.bezierCurveTo(-28, 100, -28, 114, -44, 118);
  c.bezierCurveTo(-80, 128, -120, 124, -150, 112);
  c.bezierCurveTo(-160, 90, -150, 62, HINGE[0], HINGE[1]);
  c.closePath();
};
const pectoral: PathFn = (c) => {
  c.beginPath();
  c.moveTo(-190, 96);
  c.bezierCurveTo(-210, 150, -240, 200, -276, 236);
  c.bezierCurveTo(-286, 226, -290, 200, -286, 170);
  c.bezierCurveTo(-280, 140, -262, 116, -236, 104);
  c.closePath();
};

/** A row of teeth along a gum line from (x0, y0) to (x1, y1), rooted on it and pointing off its left-hand side as you
 *  walk it (dir 1) or its right (−1): the upper jaw's walked back from the snout hang down, the lower jaw's walked
 *  forward from the corner stand up. Biggest at the front; `back`: the row behind, smaller and in shadow. */
function teeth(ctx: Ctx, r: R, x0: number, y0: number, x1: number, y1: number, n: number, dir: 1 | -1, size: number, back = false): void {
  const l = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / l;
  const uy = (y1 - y0) / l;
  // (into the mouth: the gum line's normal, turned the way the teeth point)
  const nx = -uy * dir;
  const ny = ux * dir;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const s = size * (1 - t * 0.55) * (0.85 + r() * 0.3);
    const bx = x0 + (x1 - x0) * t + nx * (back ? 6 : 0);
    const by = y0 + (y1 - y0) * t + ny * (back ? 6 : 0);
    const w = s * 0.42;
    const tip: [number, number] = [bx + nx * s + ux * s * 0.15, by + ny * s + uy * s * 0.15];
    const tooth: PathFn = (c) => {
      c.beginPath();
      c.moveTo(bx - ux * w, by - uy * w);
      // serrated edges: a few small notches up each side
      for (let k = 1; k <= 3; k++) {
        const f = k / 4;
        const ex = bx - ux * w * (1 - f) + (tip[0] - bx) * f;
        const ey = by - uy * w * (1 - f) + (tip[1] - by) * f;
        c.lineTo(ex - ux * 0.8, ey - uy * 0.8);
        c.lineTo(ex, ey);
      }
      c.lineTo(...tip);
      c.lineTo(bx + ux * w, by + uy * w);
      c.closePath();
    };
    const g = ctx.createLinearGradient(bx, by, ...tip);
    g.addColorStop(0, back ? '#6a5a58' : '#cfc6b8');
    g.addColorStop(0.5, back ? '#8a807a' : '#fbf6ea');
    g.addColorStop(1, back ? '#a8a098' : '#ffffff');
    ctx.fillStyle = g;
    tooth(ctx);
    ctx.fill();
    ctx.strokeStyle = rgba('#3a2a28', back ? 0.5 : 0.75);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    if (!back) {
      // the lit edge and the gum's shadow at the root
      ctx.strokeStyle = rgba('#ffffff', 0.8);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(bx - ux * w * 0.6 + nx * s * 0.2, by - uy * w * 0.6 + ny * s * 0.2);
      ctx.lineTo(tip[0] - ux * 0.6, tip[1] - uy * 0.6);
      ctx.stroke();
      ctx.fillStyle = rgba('#3a1018', 0.45);
      ctx.beginPath();
      ctx.ellipse(bx + nx * 1.5, by + ny * 1.5, w * 1.05, w * 0.4, Math.atan2(uy, ux), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The body and the throat (its own units): the wet slate skin, countershaded, the light sheeting off it, the gills, the
 *  eye, the pectoral fin, the mouth going back into the dark, the upper teeth, water streaming off it. */
function sharkBody(ctx: Ctx, r: R): void {
  // the pectoral fin, behind the jaw
  solid(ctx, pectoral, { x: -290, y: 96, w: 110, h: 140 }, SKIN, '#4a6272', { line: 2, depth: 0, ink: '#0e1a24' });
  within(ctx, pectoral, () => {
    const g = ctx.createLinearGradient(-190, 96, -276, 236);
    g.addColorStop(0, rgba('#000000', 0));
    g.addColorStop(1, rgba('#05101a', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(-300, 90, 130, 160);
  });
  rim(ctx, pectoral, 0.5, 3, '#9ad8ff');
  // the body: wet slate, its form
  const box = { x: -470, y: -200, w: 480, h: 340 };
  solid(ctx, body, box, SKIN, '#4a6474', { line: 2.4, depth: 0, ink: '#0a141c' });
  within(ctx, body, () => {
    surface(ctx, r, box, '#5a7484', { over: true, vary: 0.12, cells: 12, mottle: 0.1, strokes: 0.15, strokeAng: 0.1, grain: 0.12, grainKind: 'pores' });
    // countershading: the white belly meeting the slate in a soft wavering line
    ctx.save();
    ctx.filter = 'blur(5px)';
    ctx.fillStyle = '#e8ecec';
    ctx.beginPath();
    ctx.moveTo(-26, 18);
    ctx.bezierCurveTo(-70, 26, -110, 30, -150, 34);
    ctx.bezierCurveTo(-200, 40, -240, 56, -280, 60);
    ctx.bezierCurveTo(-340, 66, -400, 70, -470, 70);
    ctx.lineTo(-470, 160);
    ctx.lineTo(-20, 160);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // the light from above: the back bright, the flank turning into shadow over the belly line, the belly in the
    // tank's blue bounce
    const g = ctx.createLinearGradient(0, -90, 0, 130);
    g.addColorStop(0, rgba('#e0f0f8', 0.32));
    g.addColorStop(0.3, rgba('#000000', 0));
    g.addColorStop(0.55, rgba('#06101a', 0.5));
    g.addColorStop(0.75, rgba('#06101a', 0.15));
    g.addColorStop(1, rgba('#3a8ac8', 0.3));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    // the dorsal fin darker
    ctx.fillStyle = rgba('#0e1a24', 0.35);
    ctx.beginPath();
    ctx.moveTo(-342, -62);
    ctx.bezierCurveTo(-330, -110, -318, -160, -300, -190);
    ctx.bezierCurveTo(-282, -150, -262, -110, -234, -84);
    ctx.closePath();
    ctx.fill();
    // the gills: five deep slits, each a dark cut with a lit lip behind it
    for (let i = 0; i < 5; i++) {
      const gx = -176 - i * 15;
      ctx.strokeStyle = rgba('#0a121a', 0.8);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(gx, -30 + i * 3);
      ctx.bezierCurveTo(gx - 8, 0, gx - 8, 30, gx - 2, 58 + i * 4);
      ctx.stroke();
      ctx.strokeStyle = rgba('#c8dce4', 0.45);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx - 3, -28 + i * 3);
      ctx.bezierCurveTo(gx - 11, 0, gx - 11, 30, gx - 5, 58 + i * 4);
      ctx.stroke();
    }
    // the eye's socket, sunk in the shadow under the brow
    const sg = ctx.createRadialGradient(-78, -20, 0, -78, -20, 20);
    sg.addColorStop(0, rgba('#05080c', 0.6));
    sg.addColorStop(1, rgba('#05080c', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(-100, -42, 44, 44);
    // the nostril's slit along the snout
    ctx.strokeStyle = rgba('#0a121a', 0.6);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.quadraticCurveTo(-24, 2, -32, 6);
    ctx.stroke();
    // the wet sheen: long bright streaks along the back and down the snout
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [w, a, blur, dy] of [
      [7, 0.14, 4, 10],
      [2.2, 0.45, 1, 6],
    ] as const) {
      ctx.filter = `blur(${blur}px)`;
      ctx.strokeStyle = rgba('#e8f6ff', a);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(-420, -38 + dy);
      ctx.bezierCurveTo(-300, -58 + dy, -140, -66 + dy, -60, -44 + dy);
      ctx.bezierCurveTo(-34, -34 + dy, -16, -20 + dy, -8, -6 + dy * 0.3);
      ctx.stroke();
    }
    ctx.filter = 'none';
    ctx.restore();
    texture(ctx, 'pores', box, 0.12, 0.7);
  });
  rim(ctx, body, 0.5, 3.5, '#9ad8ff');
  // the eye: black and glossy, the room's light caught in it
  ctx.fillStyle = '#04060a';
  ctx.beginPath();
  ctx.ellipse(-78, -20, 8.5, 7.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#8aa4b4', 0.6);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.95);
  ctx.beginPath();
  ctx.ellipse(-81, -23, 2.4, 1.8, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#7ac8ff', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-78, -20, 5.5, 0.3, 1.4);
  ctx.stroke();
  // the corner of the mouth, where the jaws meet: a shadowed crease (the gap between the jaws is open: the water
  // shows through it)
  const cg = ctx.createRadialGradient(...HINGE, 0, ...HINGE, 14);
  cg.addColorStop(0, rgba('#1a0a10', 0.9));
  cg.addColorStop(1, rgba('#1a0a10', 0));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(...HINGE, 14, 0, Math.PI * 2);
  ctx.fill();
  // the upper gum, a thin wet pink-grey inner lip, its back row of teeth in shade, then the front row
  ctx.strokeStyle = '#a8727a';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, 20);
  ctx.bezierCurveTo(-60, 24, -100, 34, HINGE[0] + 4, HINGE[1] - 1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe0e4', 0.45);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  teeth(ctx, r, -30, 22, -122, 44, 8, -1, 14, true);
  teeth(ctx, r, -26, 20, -124, 44, 9, -1, 20);
  // water sheeting off it: thin translucent runs down the head
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x = -40 - r() * 380;
    const y = -60 + r() * 40 - (x < -240 ? 0 : (x + 240) * 0.12);
    ctx.strokeStyle = rgba('#e8f8ff', 0.18 + r() * 0.25);
    ctx.lineWidth = 1 + r() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 10, y + 30, x - 6, y + 50 + r() * 40);
    ctx.stroke();
  }
  ctx.restore();
}

/** The lower jaw (its own units): the white underside lit from below by the tank, the lower gum and teeth. */
function sharkJaw(ctx: Ctx, r: R): void {
  const box = { x: -210, y: 40, w: 190, h: 96 };
  solid(ctx, jaw, box, SKIN, '#dfe4e4', { line: 2.2, depth: 0, ink: '#0e1a24' });
  within(ctx, jaw, () => {
    surface(ctx, r, box, '#dfe4e4', { over: true, vary: 0.1, cells: 10, mottle: 0.08, strokes: 0.1, strokeAng: 0.3, grain: 0.1, grainKind: 'pores' });
    // its underside in shadow, the tank's blue bounce on its belly
    const g = ctx.createLinearGradient(0, 50, 0, 130);
    g.addColorStop(0, rgba('#000000', 0));
    g.addColorStop(0.6, rgba('#1a2a3a', 0.4));
    g.addColorStop(1, rgba('#3a9ad8', 0.3));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    // the corner's deep crease
    const ag = ctx.createRadialGradient(...HINGE, 0, ...HINGE, 40);
    ag.addColorStop(0, rgba('#05080c', 0.7));
    ag.addColorStop(1, rgba('#05080c', 0));
    ctx.fillStyle = ag;
    ctx.fillRect(HINGE[0] - 40, HINGE[1] - 40, 80, 80);
  });
  rim(ctx, jaw, 0.55, 3, '#9ad8ff');
  ctx.strokeStyle = '#a8727a';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(HINGE[0] + 6, HINGE[1] + 4);
  ctx.bezierCurveTo(-96, 64, -62, 84, -42, 92);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe0e4', 0.45);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  teeth(ctx, r, -118, 52, -46, 90, 7, -1, 12, true);
  teeth(ctx, r, -122, 50, -44, 92, 8, -1, 17);
  // drips off the chin
  for (const [dx, dy, s] of [
    [-44, 122, 3],
    [-60, 132, 2.2],
    [-36, 140, 1.8],
  ] as const) {
    ctx.fillStyle = rgba('#d8f0ff', 0.7);
    ctx.beginPath();
    ctx.ellipse(dx, dy, s, s * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draw something in the shark's own units at its place in the card. */
function placed(ctx: Ctx, paint: () => void): void {
  ctx.save();
  ctx.translate(SHARK.x, SHARK.y);
  ctx.rotate(LUNGE);
  ctx.scale(SK, SK);
  paint();
  ctx.restore();
}

/** The water over what's under the surface: the shark below the line seen through the tank's water. */
function underwater(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(0, SURF, 0, H);
  g.addColorStop(0, rgba('#1a5a8a', 0.2));
  g.addColorStop(0.5, rgba('#0a2a4a', 0.45));
  g.addColorStop(1, rgba('#06182e', 0.8));
  ctx.fillStyle = g;
  ctx.fillRect(-24, SURF + 2, W + 48, H);
  ctx.restore();
}

export const APEX_CARD: CardSceneSpec = {
  id: 'apex',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 350, y: 220, r: 150 },
  budget: 5 * 1048576,
  layers: [
    {
      // the wall and the great tank filling it, lit blue from inside
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [TINA.x, 80], glow: '#ffb070', glowA: 0.22, paper: '#221820', rail: 40 });
        const { x, y, w, h } = TANK;
        const win: PathFn = (c) => {
          c.beginPath();
          c.rect(x, y, w, h);
        };
        within(ctx, win, () => {
          // the air over the water, then the water: bright under the surface, deep below
          ctx.fillStyle = '#10202a';
          ctx.fillRect(x, y, w, SURF - y);
          const g = ctx.createLinearGradient(0, SURF, 0, y + h);
          g.addColorStop(0, '#6ac8f0');
          g.addColorStop(0.12, WATER);
          g.addColorStop(1, '#06182e');
          ctx.fillStyle = g;
          ctx.fillRect(x, SURF, w, y + h - SURF);
          // light rippling down through it, soft
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.filter = 'blur(6px)';
          for (let i = 0; i < 12; i++) {
            const sx = x + r() * w;
            ctx.fillStyle = rgba('#8ad8ff', 0.08);
            ctx.beginPath();
            ctx.moveTo(sx, SURF);
            ctx.lineTo(sx + 18, SURF);
            ctx.lineTo(sx + 70, y + h);
            ctx.lineTo(sx + 16, y + h);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          // the surface's bright line seen from just below, weed at the bottom
          ctx.fillStyle = rgba('#d8f4ff', 0.6);
          ctx.fillRect(x, SURF - 1, w, 2.5);
          for (let i = 0; i < 18; i++) {
            const sx = x + 10 + r() * (w - 20);
            ctx.strokeStyle = rgba(mix('#1a5a3a', '#06182e', 0.4), 0.85);
            ctx.lineWidth = 4 + r() * 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(sx, y + h);
            ctx.quadraticCurveTo(sx + 14, y + h - 50, sx - 6, y + h - 90 - r() * 60);
            ctx.stroke();
          }
        });
        glassPane(ctx, win, TANK, { sheen: 0.1 });
        // the tank's brass rim along its top
        ctx.fillStyle = BRASS;
        ctx.fillRect(x, y - 8, w, 10);
        ctx.fillStyle = rgba('#fff0b0', 0.6);
        ctx.fillRect(x, y - 7, w, 1.4);
        glowAt(ctx, W / 2, SURF + 120, 340, '#3a9ad8', 0.2, 0.6);
      },
    },
    {
      // the shark's body and throat (a sprite: it lunges)
      id: 'shark',
      depth: 0.5,
      motion: 'sprite',
      box: { x: -24, y: 40, w: 480, h: H - 16 },
      draw(ctx, r) {
        placed(ctx, () => sharkBody(ctx, r));
        underwater(ctx);
      },
    },
    {
      // its lower jaw (a sprite: it gapes and snaps round the hinge)
      id: 'jaw',
      depth: 0.48,
      motion: 'sprite',
      box: { x: 180, y: 140, w: 260, h: 220 },
      draw(ctx, r) {
        placed(ctx, () => sharkJaw(ctx, r));
        underwater(ctx);
      },
    },
    {
      // the water thrown up where it broke the surface: sheets climbing its back and its throat, torn into lobes at their top,
      // foam spreading at its foot (a sprite: it swells with the lunge)
      id: 'splash',
      depth: 0.42,
      motion: 'sprite',
      box: { x: -24, y: SURF - 130, w: W + 48, h: 160 },
      draw(ctx, r) {
        glowAt(ctx, BREAK, SURF, 170, '#8ad0ff', 0.2, 0.5);
        for (const [x0, x1, hgt, a] of [
          [BREAK - 270, BREAK - 140, 80, 0.45],
          [BREAK + 40, BREAK + 190, 64, 0.42],
        ] as const) {
          const sheet: PathFn = (c) => {
            c.beginPath();
            c.moveTo(x0, SURF + 4);
            const n = 6;
            for (let i = 0; i <= n; i++) {
              const t = i / n;
              const x = x0 + (x1 - x0) * t;
              const top = SURF - hgt * Math.sin(t * Math.PI) * (0.7 + r() * 0.5);
              c.quadraticCurveTo(x - (x1 - x0) / n / 2, top + 14, x, top);
            }
            c.lineTo(x1, SURF + 4);
            c.closePath();
          };
          const g = ctx.createLinearGradient(0, SURF - hgt, 0, SURF + 4);
          g.addColorStop(0, rgba('#f4fcff', a + 0.2));
          g.addColorStop(0.4, rgba('#cfeeff', a));
          g.addColorStop(1, rgba('#8ad0ff', a * 0.4));
          ctx.fillStyle = g;
          sheet(ctx);
          ctx.fill();
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba('#ffffff', 0.5);
          ctx.lineWidth = 1.2;
          sheet(ctx);
          ctx.stroke();
          ctx.restore();
        }
        // drops flung off the lobes' tips, foam on the surface
        for (let i = 0; i < 26; i++) {
          const x = r() < 0.5 ? BREAK - 260 + r() * 140 : BREAK + 40 + r() * 150;
          const y = SURF - 30 - r() * 90;
          const sz = 1.6 + r() * 3.4;
          ctx.fillStyle = rgba('#d8f0ff', 0.6 + r() * 0.3);
          ctx.beginPath();
          ctx.ellipse(x, y, sz, sz * 1.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = rgba('#ffffff', 0.9);
          ctx.beginPath();
          ctx.arc(x - sz * 0.3, y - sz * 0.3, sz * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < 30; i++) {
          ctx.fillStyle = rgba('#f4fcff', 0.25 + r() * 0.4);
          ctx.beginPath();
          ctx.ellipse(BREAK - 180 + r() * 360, SURF + (r() - 0.5) * 10, 8 + r() * 18, 2.5 + r() * 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    },
    {
      // Toe-Sock Tina, dangling over the tank, snatching her toes up (a sprite)
      id: 'tina',
      depth: 0.3,
      motion: 'sprite',
      box: { x: TINA.x - 150, y: -24, w: 330, h: TINA.y + 50 },
      draw(ctx) {
        footIn(ctx, 'tina', { ...STANCES.flinch, tilt: 0.16, lift: 14 }, TINA.x, TINA.y, TINA.w, (c) => {
          // the tank's blue light from under her, her far side and her ankle in shadow, the room's light on her near side
          warmSide(c, TINA.x - 40, TINA.y, 140, 70, '#a8dcff', 0.5);
          warmSide(c, TINA.x + 80, TINA.y - 100, 100, 170, '#06060e', 0.55);
          warmSide(c, TINA.x, TINA.y - 200, 120, 90, '#06060e', 0.45);
          warmSide(c, TINA.x - 70, TINA.y - 120, 70, 90, '#fff2d8', 0.22);
        }, { leg: 260, rim: { from: [-0.4, 1], col: '#c8ecff', a: 0.8, w: 6 } });
        jolt(ctx, TINA.x + 108, TINA.y - 120, 22, -0.2, 3, '#e0f4ff');
        sweatDrop(ctx, TINA.x + 94, TINA.y - 160, 5, -0.6);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#d0e8ff', 0.06, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#04060a', 0.45),
};

/** Seconds a lunge takes. */
const PERIOD = 3.4;
const ease = (u: number) => u * u * (3 - 2 * u);

/** Spray thrown off at each lunge, falling under gravity: drops of every size, lit on top. */
function sprayLive(): LiveFx & { burst(n: number): void } {
  let ps: { x: number; y: number; vx: number; vy: number; s: number; life: number; age: number }[] = [];
  return {
    burst(n) {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * (0.15 + crand() * 0.7);
        const v = 120 + crand() * 220;
        ps.push({ x: BREAK - 70 + crand() * 140, y: SURF - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 1.4 + crand() * 3.2, life: 0.9 + crand() * 0.6, age: 0 });
      }
    },
    update(dt) {
      for (const p of ps) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 520 * dt;
      }
      if (ps.some((p) => p.age > p.life || p.y > SURF + 30)) ps = ps.filter((p) => p.age <= p.life && p.y <= SURF + 30);
    },
    draw(ctx) {
      for (const p of ps) {
        const a = Math.min(1, (p.life - p.age) * 3);
        const ang = Math.atan2(p.vy, p.vx);
        ctx.fillStyle = rgba('#cfeeff', 0.75 * a);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.s * 1.4, p.s, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.9 * a);
        ctx.beginPath();
        ctx.arc(p.x - p.s * 0.3, p.y - p.s * 0.3, p.s * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}

/** Rings spreading on the surface from where it broke through. */
function ringsLive(): LiveFx & { start(): void } {
  const rings: number[] = [];
  return {
    start() {
      rings.push(0);
    },
    update(dt) {
      for (let i = 0; i < rings.length; i++) rings[i] += dt;
      while (rings.length && rings[0] > 2.4) rings.shift();
    },
    draw(ctx) {
      for (const t of rings) {
        const rx = 60 + t * 110;
        ctx.strokeStyle = rgba('#e8f8ff', 0.45 * (1 - t / 2.4));
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(BREAK, SURF + 2, rx, rx * 0.08, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
  };
}

registerCardScene(APEX_CARD, (k) => {
  const sh = k.sprite('shark');
  const jw = k.sprite('jaw');
  const sp = k.sprite('splash');
  const ti = k.sprite('tina');
  // (the body turns round a point deep in it; the jaw rides with it and turns round its own hinge on top)
  const PIV: [number, number] = toCard(-260, 60);
  sh.pivot = PIV;
  jw.pivot = HINGE_CARD;
  sp.pivot = [BREAK, SURF];
  ti.pivot = [TINA.x, -24];
  const spray = sprayLive();
  const rings = ringsLive();
  const fx = liveAll(spray, rings, motesLive({ box: { x: 0, y: SURF + 20, w: W, h: H - SURF - 20 }, n: 24, v: [14, 30], size: 2, col: '#d8f4ff', a: 0.6 }));
  let last = 0;
  let drive = 0;
  return {
    update(dt, t) {
      fx.update(dt, k.calm);
      if (k.calm) return;
      const u = (t % PERIOD) / PERIOD;
      // the lunge: sink back and gather (0–0.3), drive up fast (0.3–0.42), hold and snap (to 0.55), settle back with
      // a small overshoot (to 1)
      if (u < 0.3) drive = -ease(u / 0.3) * 0.35;
      else if (u < 0.42) drive = -0.35 + ease((u - 0.3) / 0.12) * 1.35;
      else if (u < 0.55) drive = 1;
      else {
        const v = (u - 0.55) / 0.45;
        drive = 1 - ease(v) + Math.sin(v * Math.PI * 2) * 0.12 * (1 - v);
      }
      const rot = -drive * 0.05;
      const dx = drive * 12;
      const dy = -drive * 16;
      sh.rotation = rot;
      sh.x = dx;
      sh.y = dy;
      // the jaw rides with the body (turned round the body's pivot), and gapes wider as it drives, snapping half
      // shut at the top
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const hx = HINGE_CARD[0] - PIV[0];
      const hy = HINGE_CARD[1] - PIV[1];
      jw.x = dx + (c * hx - s * hy) - hx;
      jw.y = dy + (s * hx + c * hy) - hy;
      const snap = u > 0.42 && u < 0.55 ? Math.sin(((u - 0.42) / 0.13) * Math.PI) : 0;
      jw.rotation = rot + Math.max(0, drive) * 0.12 - snap * 0.2;
      // the splash swells as it drives up
      sp.scaleY = 0.85 + Math.max(0, drive) * 0.3;
      sp.scaleX = 0.95 + Math.max(0, drive) * 0.08;
      sp.alpha = 0.7 + Math.max(0, drive) * 0.3;
      // Tina snatches her foot up as it comes, then swings back down after it
      const lift = u > 0.32 ? Math.max(0, Math.sin(Math.min(1, (u - 0.32) / 0.5) * Math.PI)) : 0;
      ti.y = -lift * 26;
      ti.rotation = -lift * 0.06 + Math.sin(t * 1.3) * 0.01;
      // a burst of spray and a ring at the moment it drives
      if (last < 0.3 && u >= 0.3) {
        spray.burst(26);
        rings.start();
      }
      last = u;
    },
    draw(ctx, t) {
      // the splash's light on the wall above the tank, swelling with the drive
      glowFast(ctx, BREAK, SURF - 20, 170, '#8ad0ff', 0.05 + Math.max(0, drive) * 0.08);
      fx.draw(ctx, t);
    },
  };
});
