// Apex Predator's card (Legendary: full art, layered, tilting). Inside the Devil's shark tank, the whole card one
// scene: dark open air over the water (a lamp's warm haze far up to the left, mist drifting), and the sea below it,
// bright under the surface and falling away into the deep behind the text. A great white has burst up through the
// surface, jaws gaping, going for the healthiest foot in the room, Toe-Sock Tina, dangling down through the air and
// snatching her toes up (much more damage to healthy feet and to bosses; the feet are a quarter tougher). The shark is
// one wet body (sharkskin's pebble and the skin's pores as textures wrapped round it, lit bumps from the lamp): slate
// back and white belly meeting in a soft line, the light sheeting off its streaming skin, a warm rim from the lamp
// and the water's blue under it, its gills cut deep, a black eye with the room in it; the mouth open, nothing
// filling it, wet gums and serrated teeth, the upper row hanging. Where it leaves the water the sea heaps up round it
// in a foaming collar, and below the surface it's seen through the water, wavering. Far to near: the air and the sea
// (depth 1), the shark's body and throat (a sprite), its lower jaw (a sprite: it snaps), the collar and the splash (a
// sprite), the caustics over everything under the surface (two sprites of light), Tina (a sprite: she snatches up).
//
// Motion: every few seconds it sinks back, gathering (anticipation), then drives up at her (eased in, fast), the jaw
// gaping wider and snapping half shut at the top, and settles back with a little overshoot; she snatches her foot up
// as it comes and swings back down after; spray leaps off it at each lunge and falls under gravity, rings spread on
// the surface, the splash's light swells with the drive. Reduced motion: the still, mid-lunge.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type LiveFx, liveAll, motesLive } from '../../art/scene/cardLive';
import { type PathFn, type R, SPLIT, glowAt, glowFast, rim, solid, within } from '../../art/scene/kit';
import { foamLace } from '../../art/scene/materials';
import { bump, texture as tex } from '../../art/scene/texture';
import { surface } from '../../art/scene/paint';
import type { Material } from '../../art/style/materials';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, jolt, sweatDrop } from './cardBits';
import { H, W } from './cardParlour';
import { warmSide } from './cardShop';

/** The water's surface. */
const SURF = 285;
const TINA = { x: 420, y: 172, w: 186 };
/** The shark is drawn in its own units (snout tip at 0, 0, facing +x), placed at SHARK, turned LUNGE, SK times big. */
const SHARK = { x: 375, y: 128 };
const SK = 1.35;
const LUNGE = -1.1;
/** Where it breaks the surface (the splash's middle). */
const BREAK = 330;
/** The waterline round its body: from its back to its throat, where the sea heaps up into a collar. */
const COLLAR: [number, number] = [165, 500];
/** The hinge of its jaw (the gape's corner), in its own units. */
const HINGE: [number, number] = [-128, 44];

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
    // sharkskin: the tight pebble of its denticles wrapped round the body, lit as bumps from the lamp above, with the
    // skin's finer pores over it
    const all = (m: Ctx) => {
      body(m);
      m.fill();
    };
    tex(ctx, 'neoprene', all, box, { form: 'cyl', axis: Math.PI / 2, scale: 40, alpha: 0.2, blend: 'soft-light' });
    bump(ctx, 'neoprene', all, box, { scale: 40, alpha: 0.3, depth: 0.8, light: [-0.3, -1], blend: 'soft-light' });
    bump(ctx, 'skin', all, box, { scale: 110, alpha: 0.3, light: [-0.3, -1], blend: 'soft-light' });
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
    // the wet gloss: the lamp's highlight in hard little glints along the back and the snout, where the water beads
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const x = -440 + r() * 440;
      const y = -58 + (x > -60 ? (x + 60) * 0.5 : 0) + r() * 26 - (x < -330 && x > -350 ? 30 : 0);
      const s = 0.6 + r() * 1.8;
      ctx.fillStyle = rgba('#f4fbff', 0.15 + r() * 0.35);
      ctx.beginPath();
      ctx.ellipse(x, y, s * 1.8, s, 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
  rim(ctx, body, 0.5, 3.5, '#9ad8ff');
  // the lamp's warm rim along its back, and the water's cold light up its belly (directions in its own turned units)
  innerEdgeLit(ctx, body, '#ffd2a0', 0.85, 3.2, [0.41, -0.91]);
  innerEdgeLit(ctx, body, '#7ad0ff', 0.4, 3.5, [-0.66, 0.75]);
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
    const all = (m: Ctx) => {
      jaw(m);
      m.fill();
    };
    tex(ctx, 'neoprene', all, box, { form: 'cyl', axis: Math.PI / 2, scale: 40, alpha: 0.2, blend: 'soft-light' });
    bump(ctx, 'skin', all, box, { scale: 110, alpha: 0.25, light: [0, 1] });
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

/** A light along the inner edge of a shape on the side facing `from` (a unit direction towards the light): a lamp's
 *  warm rim on the back, the water's cold light up the belly. */
function innerEdgeLit(ctx: Ctx, path: PathFn, col: string, a: number, w: number, from: [number, number]): void {
  within(ctx, path, () => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w * 2;
    ctx.filter = `blur(${(w * 0.6).toFixed(1)}px)`;
    // (the outline, shifted away from the light: only its edge towards the light stays inside the shape)
    ctx.translate(-from[0] * w * 1.2, -from[1] * w * 1.2);
    path(ctx);
    ctx.stroke();
    ctx.restore();
  });
}

/** What's under the surface seen through the water: the layer below SURF redrawn in thin bands, each pushed sideways
 *  by a ripple (refraction), so the submerged body wavers. */
function refract(ctx: Ctx, r: R): void {
  const t = ctx.getTransform();
  const c = ctx.canvas;
  const y0 = Math.max(0, Math.floor(t.d * SURF + t.f));
  if (y0 >= c.height) return;
  const [cp, cx] = makeCanvas(c.width, c.height - y0);
  cx.drawImage(c, 0, y0, c.width, c.height - y0, 0, 0, c.width, c.height - y0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, y0, c.width, c.height - y0);
  const band = Math.max(2, Math.round(3 * t.d));
  const ph = r() * 6;
  for (let y = 0; y < c.height - y0; y += band) {
    const k = Math.min(1, y / (40 * t.d));
    const dx = (Math.sin(y / (9 * t.d) + ph) * 2.2 + Math.sin(y / (23 * t.d) + ph * 2) * 1.6) * t.a * k;
    ctx.drawImage(cp, 0, y, c.width, band, dx, y0 + y, c.width, band);
  }
  ctx.restore();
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
  g.addColorStop(0, rgba('#1a6a9a', 0.55));
  g.addColorStop(0.3, rgba('#0c3a64', 0.78));
  g.addColorStop(1, rgba('#06182e', 0.92));
  ctx.fillStyle = g;
  ctx.fillRect(-24, SURF + 2, W + 48, H);
  ctx.restore();
}

/** The air over the water and the sea: one place top to bottom. Dark air with a lamp's warm haze far up to the left
 *  and mist drifting in it, the water's glow lifting off the surface; under the surface bright blue falling into the
 *  deep, light shafts and caustics, weed at the bottom (under the text). */
function sea(ctx: Ctx, r: R): void {
  const air = ctx.createLinearGradient(0, 0, 0, SURF);
  air.addColorStop(0, '#0a0c12');
  air.addColorStop(0.6, '#10222e');
  air.addColorStop(1, '#1c4456');
  ctx.fillStyle = air;
  ctx.fillRect(-24, -24, W + 48, SURF + 24);
  glowAt(ctx, 50, 16, 380, '#ffb070', 0.38, 0.8);
  glowAt(ctx, BREAK, SURF, 300, '#3aa8e0', 0.3, 0.45);
  // mist hanging over the water, lit by both
  tex(ctx, 'smoke', (m) => {
    const g = m.createLinearGradient(0, 40, 0, SURF);
    g.addColorStop(0, rgba('#000000', 0));
    g.addColorStop(0.7, rgba('#000000', 0.8));
    g.addColorStop(1, rgba('#000000', 0.3));
    m.fillStyle = g;
    m.fillRect(-24, 0, W + 48, SURF);
  }, { x: -24, y: 0, w: W + 48, h: SURF }, { blend: 'screen', alpha: 0.42, tint: '#5a8094', scale: 420, offset: [r() * 300, r() * 300] });
  // the water: bright under the surface, the deep below
  const g = ctx.createLinearGradient(0, SURF, 0, H);
  g.addColorStop(0, '#7ad4f4');
  g.addColorStop(0.08, '#3a9ad4');
  g.addColorStop(0.4, '#145082');
  g.addColorStop(1, '#04101e');
  ctx.fillStyle = g;
  ctx.fillRect(-24, SURF, W + 48, H - SURF + 24);
  // light shafts down through it, soft
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(6px)';
  for (let i = 0; i < 12; i++) {
    const sx = -20 + r() * (W + 40);
    ctx.fillStyle = rgba('#8ad8ff', 0.07);
    ctx.beginPath();
    ctx.moveTo(sx, SURF);
    ctx.lineTo(sx + 18, SURF);
    ctx.lineTo(sx + 80, H);
    ctx.lineTo(sx + 16, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // the surface: its far sheet catching the air's light in long glints, the bright line where it meets the air
  const sheet = ctx.createLinearGradient(0, SURF - 10, 0, SURF + 4);
  sheet.addColorStop(0, rgba('#2a5a70', 0));
  sheet.addColorStop(0.7, rgba('#5ab0d4', 0.7));
  sheet.addColorStop(1, rgba('#c8f0ff', 0.9));
  ctx.fillStyle = sheet;
  ctx.fillRect(-24, SURF - 10, W + 48, 14);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const x = -20 + r() * (W + 40);
    ctx.strokeStyle = rgba('#e8f8ff', 0.15 + r() * 0.35);
    ctx.lineWidth = 0.8 + r() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, SURF - 2 - r() * 6);
    ctx.lineTo(x + 8 + r() * 26, SURF - 2 - r() * 6);
    ctx.stroke();
  }
  ctx.restore();
  // weed at the bottom
  for (let i = 0; i < 18; i++) {
    const sx = 10 + r() * (W - 20);
    ctx.strokeStyle = rgba(mix('#1a5a3a', '#06182e', 0.5), 0.85);
    ctx.lineWidth = 4 + r() * 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, H);
    ctx.quadraticCurveTo(sx + 14, H - 50, sx - 6, H - 90 - r() * 60);
    ctx.stroke();
  }
}

/** Where the shark leaves the water: the sea heaped up round it in a collar (displaced water, lit on its crest and
 *  clear underneath), foam laced along its crest and streaming off down its flanks. */
function collar(ctx: Ctx, r: R): void {
  const [x0, x1] = COLLAR;
  const crest = (x: number) => SURF - 26 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI) - 3 * Math.sin(x * 0.09);
  // the heaped water: translucent, lit from above, darker where it thickens at the waterline
  ctx.beginPath();
  ctx.moveTo(x0 - 30, SURF + 3);
  for (let x = x0 - 30; x <= x1 + 30; x += 6) ctx.lineTo(x, x < x0 || x > x1 ? SURF - 1 : crest(x));
  ctx.lineTo(x1 + 30, SURF + 6);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, SURF - 18, 0, SURF + 6);
  g.addColorStop(0, rgba('#d8f6ff', 0.75));
  g.addColorStop(0.45, rgba('#6ac4ec', 0.6));
  g.addColorStop(1, rgba('#2a7ab0', 0.5));
  ctx.fillStyle = g;
  ctx.fill();
  foamLace(ctx, r, crest, x0, x1, 18, { a: 0.85, col: '#f4fcff', shadow: '#1a5a8a', seed: 13 });
  // runs of foam and water streaming down off the crest
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const x = x0 + 10 + r() * (x1 - x0 - 20);
    ctx.strokeStyle = rgba('#eefaff', 0.3 + r() * 0.35);
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(x, crest(x) + 1);
    ctx.quadraticCurveTo(x + 3, crest(x) + 6, x + 1, SURF + 4 + r() * 4);
    ctx.stroke();
  }
  ctx.restore();
}

export const APEX_CARD: CardSceneSpec = {
  id: 'apex',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 400, y: 150, r: 70 },
  textures: ['neoprene', 'skin', 'caustics', 'smoke'],
  // (two sprites of caustic light over the water: about 1.1 MB of it)
  budget: 6 * 1048576,
  layers: [
    {
      // the air over the water and the sea, the whole card: no wall, no rim, one place
      id: 'sea',
      depth: 1,
      draw(ctx, r) {
        sea(ctx, r);
      },
    },
    {
      // the shark's body and throat (a sprite: it lunges)
      id: 'shark',
      depth: 0.5,
      motion: 'sprite',
      box: { x: -24, y: 80, w: 560, h: H - 56 },
      draw(ctx, r) {
        placed(ctx, () => sharkBody(ctx, r));
        underwater(ctx);
        refract(ctx, r);
      },
    },
    {
      // its lower jaw (a sprite: it gapes and snaps round the hinge)
      id: 'jaw',
      depth: 0.48,
      motion: 'sprite',
      box: { x: 200, y: 130, w: 340, h: 230 },
      draw(ctx, r) {
        // (a little less agape than its drawing: the jaw reads as hung from the head, its gape about 30°)
        placed(ctx, () => {
          ctx.translate(...HINGE);
          ctx.rotate(-0.35);
          ctx.translate(-HINGE[0], -HINGE[1]);
          sharkJaw(ctx, r);
        });
        underwater(ctx);
        refract(ctx, r);
      },
    },
    {
      // where it broke the surface: the sea heaped up round it in a foaming collar, drops thrown up, foam spreading (a
      // sprite: it swells with the lunge)
      id: 'splash',
      depth: 0.42,
      motion: 'sprite',
      box: { x: -24, y: SURF - 130, w: W + 48, h: 175 },
      draw(ctx, r) {
        glowAt(ctx, BREAK, SURF, 170, '#8ad0ff', 0.2, 0.5);
        collar(ctx, r);
        // drops thrown up round it, hanging in the air (the live spray falls), foam spreading on the surface
        for (let i = 0; i < 30; i++) {
          const x = COLLAR[0] - 30 + r() * (COLLAR[1] - COLLAR[0] + 60);
          const y = SURF - 12 - r() * 100 * (1 - Math.abs(x - BREAK) / 260);
          const sz = 1.2 + r() * 3;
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
    // the light through the surface playing over everything under it: two nets of caustics, drifting apart (sprites
    // of light)
    ...(['caustA', 'caustB'] as const).map((id, i) => ({
      id,
      depth: 0.45,
      motion: 'sprite' as const,
      blend: 'lighter' as GlobalCompositeOperation,
      box: { x: -40, y: SURF + 2, w: W + 80, h: 220 },
      draw(ctx: Ctx, r: R) {
        const fade = (m: Ctx) => {
          const g = m.createLinearGradient(0, SURF, 0, SURF + 220);
          g.addColorStop(0, rgba('#000000', 0.9));
          g.addColorStop(0.35, rgba('#000000', 0.45));
          g.addColorStop(1, rgba('#000000', 0));
          m.fillStyle = g;
          m.fillRect(-40, SURF + 2, W + 80, 220);
        };
        tex(ctx, 'caustics', fade, { x: -40, y: SURF + 2, w: W + 80, h: 220 }, { blend: 'source-over', alpha: i ? 0.3 : 0.4, tint: i ? '#5ab8f0' : '#9ae4ff', scale: i ? 170 : 230, rot: i ? 0.5 : -0.2, offset: [r() * 200, r() * 200] });
      },
    })),
    {
      // Toe-Sock Tina, dangling down through the air over the sea, snatching her toes up (a sprite)
      id: 'tina',
      depth: 0.3,
      motion: 'sprite',
      box: { x: TINA.x - 150, y: -24, w: 330, h: TINA.y + 50 },
      draw(ctx) {
        footIn(ctx, 'tina', { ...STANCES.flinch, tilt: 0.16, lift: 14 }, TINA.x, TINA.y, TINA.w, (c) => {
          // the sea's blue light from under her, her far side and her ankle in shadow, the lamp's light on her near side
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
  const ca = k.sprite('caustA');
  const cb = k.sprite('caustB');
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
  // Tina's leg: a damped spring on the lift, so she overshoots and settles after the snatch (follow-through)
  let legY = 0;
  let legV = 0;
  return {
    update(dt, t) {
      fx.update(dt, k.calm);
      if (k.calm) return;
      // the caustics drift apart and back, at their own speeds (a loop of the light on everything under the surface)
      ca.x = Math.sin(t * 0.42) * 16;
      ca.y = Math.cos(t * 0.31) * 5;
      cb.x = Math.sin(t * 0.29 + 2) * -20;
      cb.y = Math.sin(t * 0.37 + 1) * 6;
      ca.alpha = 0.85 + Math.sin(t * 1.7) * 0.15;
      cb.alpha = 0.8 + Math.sin(t * 1.3 + 1) * 0.2;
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
      const rot = -drive * 0.07;
      const dx = drive * 18;
      const dy = -drive * 32;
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
      // (she yanks it up; the spring carries it past and lets it down with a bounce)
      const aim = -lift * 28;
      legV += ((aim - legY) * 90 - legV * 9) * Math.min(dt, 0.05);
      legY += legV * Math.min(dt, 0.05);
      ti.y = legY;
      ti.rotation = legY * 0.0024 + Math.sin(t * 1.3) * 0.012;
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
