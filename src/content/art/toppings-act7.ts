// Toppings for the pizza plan's Act 7 Legendaries (src/content/pizzas/legendaries/act7.ts), drawn as the game's
// centrepieces in the Comics act's print (bold ink weighted on the shadow side, halftone dots, Kirby krackle):
// - Doom Gauntlet (Doomstomp, Metropizza and the Doom Lab): a base of dark basil pesto swirled with molten
//   mozzarella glowing toxic green at its seams; rounds of salami cured dark and riveted like armour plates; rings of
//   green olive lit like reactor cores; capers strung like the black krackle of his energy; at the back, his gauntlet
//   built of charred aubergine plates with garlic-clove knuckles, green energy crackling off it; a crust plated like
//   armour, riveted.
// - Star-Spangled Crust (Captain Pizzeria, the HYDRANT Bunker): the shield across the whole pie, rings of San Marzano
//   red and fior di latte white; ribbons of roast red pepper laid as stripes; little stars cut from provolone; at the
//   back the shield's blue heart, a disc of blue-corn polenta with a white mozzarella star; a crust stamped with stars
//   and rimmed in steel.
// - Midnight Slice (Goth-Ham Rooftops): a squid-ink base wet with rain, the city's lit windows reflected in it in
//   streaks of saffron; a searchlight's beam of stracciatella across it; crescents of black olive like wings in the
//   night; pearls of balsamic and olive oil like rain on the pie; at the back a full moon of burrata with the signal's
//   slice cast on it; a crust dark as slate roof tiles, wet and shining.
//
// Piece toppings draw one piece centred at the origin, already placed and turned by the caller. Overlays (count 1)
// reset the transform and paint across the 400×400 top. Every topping is wrapped in save/restore by the caller.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { registerTopping } from '../../art/registry';
import { type Ctx, ellipse, rgba } from '../../art/util';
import { starPath } from '../../art/perkPropsLegend7';
import type { ToppingArt } from '../../data/toppingArt';

const C = PIZZA_SIZE / 2;
const TAU = Math.PI * 2;
const INK = '#16121c';
/** The centrepieces sit at the back of the pie, clear of its face (a little in front of the middle). */
const BACK_DY = -PIZZA_R * 0.46;

function shine(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.5, rot = -0.6): void {
  ctx.fillStyle = rgba('#ffffff', a);
  ellipse(ctx, x, y, rx, ry, rot);
  ctx.fill();
}

/** A soft contact shadow under the current path. */
function drop(ctx: Ctx, alpha = 0.3, dx = 1.6, dy = 2.4): void {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = rgba('#0a0610', alpha);
  ctx.fill();
  ctx.restore();
}

function piece(id: ToppingArt, scale: number, d: { count?: number; minDist?: number; draw(ctx: Ctx, rand: () => number): void }): void {
  registerTopping(id, {
    count: d.count,
    minDist: d.minDist === undefined ? undefined : d.minDist * (1 + (scale - 1) * 0.7),
    draw(ctx, rand) {
      ctx.scale(scale, scale);
      d.draw(ctx, rand);
    },
  });
}

function overlay(ctx: Ctx): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function clipDisc(ctx: Ctx, r = PIZZA_R * 0.8): void {
  ctx.beginPath();
  ctx.arc(C, C, r, 0, TAU);
  ctx.clip();
}

function clipRing(ctx: Ctx, r0: number, r1 = PIZZA_R): void {
  ctx.beginPath();
  ctx.arc(C, C, r1, 0, TAU);
  ctx.arc(C, C, r0, 0, TAU, true);
  ctx.clip('evenodd');
}

/** A soft round glow. */
function cloud(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.5, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Halftone dots over the clip, their size by k(x, y) (0…1): the comic print's shading. */
function dots(ctx: Ctx, x0: number, y0: number, w: number, h: number, step: number, col: string, a: number, k: (x: number, y: number) => number): void {
  ctx.fillStyle = rgba(col, a);
  for (let y = y0 + step / 2; y < y0 + h; y += step)
    for (let x = x0 + (Math.round((y - y0) / step) % 2 ? step / 2 : 0); x < x0 + w; x += step) {
      const r = (step / 2) * Math.max(0, Math.min(1, k(x, y)));
      if (r < 0.3) continue;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
}

/** A jagged bolt of energy from (x0, y0), `n` steps of `len`. */
function bolt(ctx: Ctx, rand: () => number, x0: number, y0: number, ang: number, n: number, len: number, col: string, core: string, w = 2.4): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  let x = x0;
  let y = y0;
  for (let k = 0; k < n; k++) {
    const a = ang + (rand() - 0.5) * 1.1;
    x += Math.cos(a) * len;
    y += Math.sin(a) * len;
    ctx.lineTo(x, y);
  }
  ctx.strokeStyle = rgba(col, 0.85);
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.strokeStyle = rgba(core, 0.95);
  ctx.lineWidth = w * 0.4;
  ctx.stroke();
}

// ════════════════════════════ Doom Gauntlet ════════════════════════════

const DOOM_GREEN = '#6dff7a';
const DOOM_TOXIC = '#2ed65a';

registerTopping('doomPesto', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a base of dark basil pesto, oily and flecked with pine nut, swirled with molten mozzarella whose seams glow
    // toxic green; the shadow side in the print's dot screen
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.3, 8, C, C, R);
    g.addColorStop(0, '#4a7a2a');
    g.addColorStop(0.6, '#2e5a1e');
    g.addColorStop(1, '#1a3412');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the mozzarella swirls, their glowing seams
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rand() * 0.4;
      const d = R * (0.2 + rand() * 0.6);
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      const rx = 20 + rand() * 16;
      const ry = 12 + rand() * 8;
      const rot = rand() * TAU;
      ctx.beginPath();
      ellipse(ctx, x, y, rx, ry, rot);
      ctx.fillStyle = rgba('#f4ead0', 0.92);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(DOOM_GREEN, 0.55);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba(INK, 0.6);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      shine(ctx, x - rx * 0.3, y - ry * 0.3, rx * 0.35, ry * 0.2, 0.5, rot);
    }
    // oil and pine nut flecks
    for (let i = 0; i < 140; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      ctx.fillStyle = rand() < 0.7 ? rgba('#0e2408', 0.55) : rgba('#e8d8a0', 0.7);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.8 + rand() * 1.6, 0, TAU);
      ctx.fill();
    }
    // the energy pooling in the melt
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C, C + BACK_DY, R * 0.9, DOOM_GREEN, 0.28);
    ctx.globalCompositeOperation = 'source-over';
    // the dot screen on the shadow side (light from the top left)
    dots(ctx, C - R, C - R, R * 2, R * 2, 7, '#06120a', 0.4, (x, y) => ((x - C) + (y - C)) / (R * 1.3));
    ctx.restore();
  },
});

piece('armourSalami', 2.4, {
  count: 6,
  minDist: 50,
  draw(ctx, rand) {
    // a round of salami cured dark, its fat flecks pale, riveted at its rim like an armour plate (peppercorn rivets),
    // inked, with a hard gleam on its top left
    const r = 9 + rand() * 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    drop(ctx, 0.4, 1.4, 2);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r);
    g.addColorStop(0, '#a83a3a');
    g.addColorStop(0.6, '#6e1e22');
    g.addColorStop(1, '#3a0e12');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = rand() * TAU;
      const d = rand() * r * 0.7;
      ctx.fillStyle = rgba('#f0d8c8', 0.75);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.6 + rand() * 0.8, 0, TAU);
      ctx.fill();
    }
    // the plate's rim and its rivets
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.8, 0, TAU);
    ctx.strokeStyle = rgba('#2a0a0c', 0.7);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const x = Math.cos(a) * (r - 1.8);
      const y = Math.sin(a) * (r - 1.8);
      ctx.fillStyle = '#1a1416';
      ctx.beginPath();
      ctx.arc(x, y, 1.1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.6);
      ctx.beginPath();
      ctx.arc(x - 0.35, y - 0.35, 0.35, 0, TAU);
      ctx.fill();
    }
    shine(ctx, -r * 0.4, -r * 0.45, r * 0.32, r * 0.12, 0.45);
  },
});

piece('reactorOlives', 2.0, {
  count: 9,
  minDist: 30,
  draw(ctx, rand) {
    // a ring of green olive, glossy, its stone's hollow glowing like a reactor core
    const r = 4.8 + rand() * 0.6;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, r * 2.6, DOOM_GREEN, 0.4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.arc(0, 0, r * 0.45, 0, TAU, true);
    drop(ctx, 0.3, 0.8, 1.2);
    const g = ctx.createRadialGradient(-r * 0.4, -r * 0.4, 0.5, 0, 0, r);
    g.addColorStop(0, '#c8e070');
    g.addColorStop(0.6, '#6a8a2a');
    g.addColorStop(1, '#3a5014');
    ctx.fillStyle = g;
    ctx.fill('evenodd');
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, TAU);
    ctx.fillStyle = rgba('#e6ffe0', 0.95);
    ctx.fill();
    ctx.fillStyle = rgba(DOOM_TOXIC, 0.7);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, TAU);
    ctx.fill();
    shine(ctx, -r * 0.45, -r * 0.5, r * 0.3, r * 0.12, 0.6);
  },
});

piece('krackleCapers', 1.5, {
  count: 18,
  minDist: 14,
  draw(ctx, rand) {
    // a cluster of capers, near-black and glossy, strung like the black krackle in his energy, a green edge on each
    const n = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU;
      const d = i ? 2.2 + rand() * 1.4 : 0;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const r = 1.4 + rand() * 0.9;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = '#141c12';
      ctx.fill();
      ctx.strokeStyle = rgba(DOOM_GREEN, 0.7);
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.55);
      ctx.beginPath();
      ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, TAU);
      ctx.fill();
    }
  },
});

registerTopping('gauntletFist', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the centrepiece at the back of the pie: Doomstomp's gauntlet, a fist seen knuckles on, built of charred
    // aubergine plates (glossy violet-black, lit on their left faces) with garlic-clove knuckle studs, a cuff of
    // roast pepper, green energy crackling off it in bolts
    const x0 = C;
    const y0 = C + BACK_DY;
    const w = 118;
    const h = 82;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, w * 1.3, DOOM_GREEN, 0.5);
    cloud(ctx, x0, y0, w * 0.7, '#e6ffe0', 0.3);
    ctx.globalCompositeOperation = 'source-over';
    // the cuff below the fist
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.34, y0 + h * 0.4);
    ctx.lineTo(x0 + w * 0.34, y0 + h * 0.4);
    ctx.lineTo(x0 + w * 0.42, y0 + h * 0.72);
    ctx.lineTo(x0 - w * 0.42, y0 + h * 0.72);
    ctx.closePath();
    drop(ctx, 0.4, 2.5, 3);
    let g = ctx.createLinearGradient(x0 - w * 0.4, 0, x0 + w * 0.4, 0);
    g.addColorStop(0, '#3a9a4a');
    g.addColorStop(1, '#14442a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the back of the fist
    ctx.beginPath();
    ctx.roundRect(x0 - w * 0.5, y0 - h * 0.5, w, h * 0.95, 16);
    drop(ctx, 0.45, 3, 4);
    g = ctx.createLinearGradient(x0 - w * 0.5, y0 - h * 0.5, x0 + w * 0.5, y0 + h * 0.5);
    g.addColorStop(0, '#8a6a9a');
    g.addColorStop(0.45, '#4a2e5a');
    g.addColorStop(1, '#1e1028');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // four knuckle plates with their garlic studs
    for (let i = 0; i < 4; i++) {
      const x = x0 - w * 0.36 + i * w * 0.24;
      const y = y0 - h * 0.28 - Math.sin((i / 3) * Math.PI) * 4;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.11, y - h * 0.2, w * 0.22, h * 0.36, 7);
      g = ctx.createLinearGradient(x - w * 0.11, 0, x + w * 0.11, 0);
      g.addColorStop(0, '#a888b8');
      g.addColorStop(0.5, '#5a3a6a');
      g.addColorStop(1, '#22122e');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // a garlic clove stud, roasted gold
      ctx.beginPath();
      ellipse(ctx, x, y - 1, 4.2, 5.4, 0);
      const gg = ctx.createRadialGradient(x - 1.5, y - 2.5, 0.5, x, y, 5.4);
      gg.addColorStop(0, '#fff6d8');
      gg.addColorStop(0.6, '#e8c070');
      gg.addColorStop(1, '#a87a30');
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // the thumb across the front
    ctx.beginPath();
    ctx.roundRect(x0 - w * 0.3, y0 + h * 0.05, w * 0.56, h * 0.22, 8);
    g = ctx.createLinearGradient(0, y0, 0, y0 + h * 0.3);
    g.addColorStop(0, '#9a7aaa');
    g.addColorStop(1, '#2a1636');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
    // the shadow side in dots
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0 - w * 0.5, y0 - h * 0.5, w, h * 0.95, 16);
    ctx.clip();
    dots(ctx, x0 - w * 0.5, y0 - h * 0.5, w, h, 5, '#0a0410', 0.4, (x) => (x - x0) / (w * 0.5));
    ctx.restore();
    shine(ctx, x0 - w * 0.32, y0 - h * 0.36, 10, 3, 0.4, -0.2);
    // the energy crackling off it
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (rand() - 0.5) * 2.6;
      bolt(ctx, rand, x0 + Math.cos(a) * w * 0.45, y0 + Math.sin(a) * h * 0.5, a, 4, 7, DOOM_GREEN, '#f0fff0', 2.6);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
});

registerTopping('rivetCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust plated like armour: a bake banded with seams like plates, a riveted strip along each seam, green
    // light glinting in the joints
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const plates = 14;
    for (let i = 0; i < plates; i++) {
      const a = (i / plates) * TAU;
      const r0 = PIZZA_R * 0.81;
      const r1 = PIZZA_R * 0.99;
      ctx.beginPath();
      ctx.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
      ctx.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1);
      ctx.strokeStyle = rgba(INK, 0.6);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(DOOM_GREEN, 0.35);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      for (const u of [0.25, 0.75]) {
        const aa = a + (u * TAU) / plates;
        for (const rr of [0.85, 0.94]) {
          const x = C + Math.cos(aa) * PIZZA_R * rr;
          const y = C + Math.sin(aa) * PIZZA_R * rr;
          ctx.fillStyle = '#4a3a2a';
          ctx.beginPath();
          ctx.arc(x, y, 1.8, 0, TAU);
          ctx.fill();
          ctx.fillStyle = rgba('#fff0d0', 0.7);
          ctx.beginPath();
          ctx.arc(x - 0.6, y - 0.6, 0.6, 0, TAU);
          ctx.fill();
        }
      }
    }
    // a gleam along its lit top left
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffffff', 0.22);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.45);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    void rand;
    ctx.restore();
  },
});

// ════════════════════════════ Star-Spangled Crust ════════════════════════════

const STAR_RED = '#d8283a';
const STAR_WHITE = '#f6f2ea';
const STAR_BLUE = '#2a4ab8';

registerTopping('starRings', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the shield across the whole pie: rings of San Marzano sauce, red and glossy, and fior di latte, white and soft,
    // a little uneven as a cook's are; the sauce's dark oil at its edges, the cheese's browned blisters
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const rings: [number, string, string][] = [[1, STAR_RED, '#8a1424'], [0.8, STAR_WHITE, '#d8ccb8'], [0.6, STAR_RED, '#8a1424']];
    for (const [k, col, deep] of rings) {
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * TAU;
        const rr = R * k * (1 + Math.sin(a * 5 + k * 9) * 0.012 + (rand() - 0.5) * 0.01);
        if (i) ctx.lineTo(C + Math.cos(a) * rr, C + Math.sin(a) * rr);
        else ctx.moveTo(C + Math.cos(a) * rr, C + Math.sin(a) * rr);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(C - R * 0.35, C - R * 0.35, 4, C, C, R * k);
      g.addColorStop(0, col === STAR_RED ? '#f05a5a' : '#ffffff');
      g.addColorStop(0.7, col);
      g.addColorStop(1, deep);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = rgba(INK, 0.55);
      ctx.stroke();
    }
    // blisters on the cheese ring, oil on the sauce
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU;
      const d = R * (0.62 + rand() * 0.16);
      ctx.fillStyle = rgba('#c8904a', 0.35 + rand() * 0.3);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 1 + rand() * 2.2, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 30; i++) {
      const a = rand() * TAU;
      const d = R * (rand() < 0.5 ? 0.85 + rand() * 0.12 : 0.42 + rand() * 0.16);
      shine(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 2 + rand() * 2, 0.8 + rand(), 0.35, a);
    }
    dots(ctx, C - R, C - R, R * 2, R * 2, 7, '#1a0810', 0.28, (x, y) => ((x - C) + (y - C)) / (R * 1.4));
    ctx.restore();
  },
});

piece('pepperStripes', 2.3, {
  count: 6,
  minDist: 44,
  draw(ctx, rand) {
    // a ribbon of roast red pepper, its skin charred at the edges, glossy, laid like a stripe
    ctx.rotate(rand() * TAU);
    const L = 13;
    const w = 2.6;
    ctx.beginPath();
    ctx.moveTo(-L, -w);
    ctx.quadraticCurveTo(0, -w - 1.5, L, -w + 0.5);
    ctx.lineTo(L, w);
    ctx.quadraticCurveTo(0, w + 1.2, -L, w - 0.4);
    ctx.closePath();
    drop(ctx, 0.35, 1, 1.5);
    const g = ctx.createLinearGradient(0, -w, 0, w);
    g.addColorStop(0, '#ff6a5a');
    g.addColorStop(0.5, '#d01e28');
    g.addColorStop(1, '#6a0a12');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = rgba('#1a0a08', 0.5);
    ctx.fillRect(L - 2.5, -w, 2.5, w * 2);
    shine(ctx, -3, -w * 0.4, 6, 0.6, 0.55, 0);
  },
});

piece('spangleStars', 1.7, {
  count: 12,
  minDist: 24,
  draw(ctx, rand) {
    // a little star cut from provolone, pale gold, its points browned, inked
    ctx.rotate((rand() - 0.5) * 0.6);
    const r = 4.6 + rand() * 0.8;
    starPath(ctx, 0, 0, r);
    drop(ctx, 0.3, 0.8, 1.2);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.3, 0, 0, r);
    g.addColorStop(0, '#fffbe8');
    g.addColorStop(0.6, '#f4dc9a');
    g.addColorStop(1, '#c89a4a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    shine(ctx, -r * 0.3, -r * 0.35, r * 0.25, r * 0.1, 0.6);
  },
});

registerTopping('shieldStar', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: the shield's blue heart, a disc of blue-corn polenta, griddled at its
    // rim, a five-point star of mozzarella in it, inked, with the shield's gleam
    const x0 = C;
    const y0 = C + BACK_DY;
    const r = 38;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, r * 2, '#6a8aff', 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    drop(ctx, 0.4, 2.5, 3.5);
    const g = ctx.createRadialGradient(x0 - r * 0.35, y0 - r * 0.35, 2, x0, y0, r);
    g.addColorStop(0, '#5a7ae0');
    g.addColorStop(0.7, STAR_BLUE);
    g.addColorStop(1, '#152a6e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its griddled rim
    ctx.beginPath();
    ctx.arc(x0, y0, r - 3, 0, TAU);
    ctx.strokeStyle = rgba('#0a1430', 0.5);
    ctx.lineWidth = 3;
    ctx.stroke();
    starPath(ctx, x0, y0, r * 0.82);
    drop(ctx, 0.3, 1.5, 2);
    const sg = ctx.createLinearGradient(x0 - r, y0 - r, x0 + r, y0 + r);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(1, '#e0d8c8');
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.stroke();
    dots(ctx, x0 - r, y0 - r, r * 2, r * 2, 5, '#0a1030', 0.3, (x, y) => ((x - x0) + (y - y0)) / (r * 1.3));
    ctx.globalCompositeOperation = 'lighter';
    shine(ctx, x0 - r * 0.45, y0 - r * 0.5, r * 0.4, r * 0.12, 0.45, -0.7);
    ctx.globalCompositeOperation = 'source-over';
  },
});

registerTopping('starCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a crust rimmed in steel (a bright band at its outer edge) and stamped round with little stars
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    ctx.strokeStyle = rgba('#c8ced8', 0.55);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.965, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(INK, 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.94, 0, TAU);
    ctx.stroke();
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand() * 0.05;
      const x = C + Math.cos(a) * PIZZA_R * 0.875;
      const y = C + Math.sin(a) * PIZZA_R * 0.875;
      starPath(ctx, x, y, 4.2, 0.42, a);
      ctx.fillStyle = rgba('#7a4a1a', 0.55);
      ctx.fill();
      ctx.save();
      ctx.translate(-0.6, -0.6);
      starPath(ctx, x, y, 4.2, 0.42, a);
      ctx.fillStyle = rgba('#fff2d0', 0.5);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffffff', 0.3);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.97, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

// ════════════════════════════ Midnight Slice ════════════════════════════

const NIGHT_BEAM = '#fff2b8';
const NIGHT_VIOLET = '#a88aff';

registerTopping('inkRain', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a squid-ink base, wet with rain: deep indigo-black with a sheen, the city's lit windows reflected in it as
    // streaks of saffron and violet, raindrops ringing out on it
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.4, 6, C, C, R);
    g.addColorStop(0, '#2a2850');
    g.addColorStop(0.6, '#14122e');
    g.addColorStop(1, '#08061a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the windows' reflections, long vertical streaks broken by the ripples
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) {
      const x = C - R + rand() * R * 2;
      const y = C - R * 0.2 + rand() * R;
      const h = 8 + rand() * 22;
      const col = rand() < 0.7 ? '#ffb840' : NIGHT_VIOLET;
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = rgba(col, 0.25 + rand() * 0.2);
        ctx.fillRect(x + (rand() - 0.5) * 2, y + k * (h / 3), 2.2, h / 3 - 1.5);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    // raindrops ringing out
    for (let i = 0; i < 16; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.95;
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      for (const k of [1, 1.8]) {
        ctx.beginPath();
        ellipse(ctx, x, y, 3.5 * k, 1.6 * k, 0);
        ctx.strokeStyle = rgba('#c8d8ff', 0.35 / k);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
    // the wet sheen across its top left
    ctx.globalCompositeOperation = 'lighter';
    const sh = ctx.createLinearGradient(C - R, C - R, C, C);
    sh.addColorStop(0, rgba('#8aa0ff', 0.2));
    sh.addColorStop(1, rgba('#8aa0ff', 0));
    ctx.fillStyle = sh;
    ctx.fillRect(C - R, C - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

registerTopping('searchBeam', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the searchlight's beam laid across the pie in stracciatella: a pale creamy cone from the front left edge up to
    // the moon at the back, its shreds catching the light, dust motes of grated parmesan in it
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const sx = C - R * 0.55;
    const sy = C + R * 0.72;
    const tx = C;
    const ty = C + BACK_DY;
    const ang = Math.atan2(ty - sy, tx - sx);
    const len = Math.hypot(tx - sx, ty - sy) + 30;
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(len, -38);
    ctx.lineTo(len, 38);
    ctx.lineTo(0, 5);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, rgba('#fffaf0', 0.95));
    g.addColorStop(1, rgba(NIGHT_BEAM, 0.45));
    ctx.fillStyle = g;
    ctx.fill();
    // its shreds of stracciatella
    for (let i = 0; i < 26; i++) {
      const u = rand();
      const x = u * len;
      const y = (rand() - 0.5) * (8 + u * 64);
      ctx.strokeStyle = rgba('#ffffff', 0.7);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 4, y - 2, x + 7 + rand() * 4, y + (rand() - 0.5) * 3);
      ctx.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const u = rand();
      ctx.fillStyle = rgba('#f8e8b0', 0.8);
      ctx.beginPath();
      ctx.arc(u * len, (rand() - 0.5) * (8 + u * 64), 0.7 + rand() * 0.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
});

piece('nightOlives', 2.0, {
  count: 8,
  minDist: 32,
  draw(ctx, rand) {
    // a crescent of black olive, sliced thin and curved like a wing in the night, glossy, inked
    ctx.rotate(rand() * TAU);
    const r = 6.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.1, Math.PI * 0.9);
    ctx.quadraticCurveTo(-r * 0.2, r * 0.1, 0, r * 0.25);
    ctx.quadraticCurveTo(r * 0.2, r * 0.1, Math.cos(Math.PI * 0.1) * r, Math.sin(Math.PI * 0.1) * r);
    ctx.closePath();
    drop(ctx, 0.35, 0.9, 1.4);
    const g = ctx.createLinearGradient(0, 0, 0, r);
    g.addColorStop(0, '#3a3450');
    g.addColorStop(1, '#0a0814');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = rgba('#a8b0ff', 0.55);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, Math.PI * 0.6, Math.PI * 0.85);
    ctx.stroke();
  },
});

piece('rainPearls', 1.5, {
  count: 22,
  minDist: 12,
  draw(ctx, rand) {
    // a pearl of balsamic or olive oil, beaded like rain: a clear drop with the light caught in it
    const r = 1.6 + rand() * 1.1;
    const oil = rand() < 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.2, 0, 0, r);
    g.addColorStop(0, oil ? '#fff6c0' : '#c8d8ff');
    g.addColorStop(0.6, oil ? '#c8a830' : '#3a3a6a');
    g.addColorStop(1, oil ? '#6a5410' : '#14142e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.35, r * 0.28, 0, TAU);
    ctx.fill();
  },
});

registerTopping('moonBurrata', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: a full moon of burrata, its seas a little grey in the dot screen, the
    // signal's slice cast on it in black olive tapenade, the searchlight's glow round it
    const x0 = C;
    const y0 = C + BACK_DY;
    const r = 36;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, r * 2.2, NIGHT_BEAM, 0.45);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    drop(ctx, 0.4, 2.5, 3.5);
    const g = ctx.createRadialGradient(x0 - r * 0.3, y0 - r * 0.35, 2, x0, y0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#f4ecd0');
    g.addColorStop(1, '#c8bc98');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    ctx.clip();
    dots(ctx, x0 - r, y0 - r, r * 2, r * 2, 5, '#8a7e60', 0.35, (x, y) => 0.3 + 0.7 * Math.max(0, Math.sin(x * 0.09) * Math.cos(y * 0.11)));
    // the slice's silhouette, the signal
    ctx.beginPath();
    ctx.moveTo(x0, y0 + r * 0.55);
    ctx.lineTo(x0 - r * 0.5, y0 - r * 0.36);
    ctx.quadraticCurveTo(x0, y0 - r * 0.62, x0 + r * 0.5, y0 - r * 0.36);
    ctx.closePath();
    ctx.fillStyle = '#14101e';
    ctx.fill();
    for (const [dx, dy] of [[-0.15, -0.1], [0.12, 0.05], [0, -0.3]] as const) {
      ctx.fillStyle = '#2a2236';
      ctx.beginPath();
      ctx.arc(x0 + dx * r, y0 + dy * r, r * 0.07, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    shine(ctx, x0 - r * 0.45, y0 - r * 0.5, r * 0.3, r * 0.1, 0.5, -0.7);
  },
});

registerTopping('slateCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a crust dark as Goth-Ham's slate roofs: courses of tiles, each with its lit lower edge, wet and shining with
    // the rain, a violet glint off it
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    ctx.fillStyle = rgba('#1a1828', 0.45);
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R, 0, TAU);
    ctx.arc(C, C, PIZZA_R * 0.8, 0, TAU, true);
    ctx.fill('evenodd');
    for (const [rr, off] of [[0.86, 0], [0.93, 0.5]] as const) {
      const n = 26;
      for (let i = 0; i < n; i++) {
        const a0 = ((i + off) / n) * TAU;
        const a1 = ((i + off + 0.92) / n) * TAU;
        ctx.beginPath();
        ctx.arc(C, C, PIZZA_R * rr, a0, a1);
        ctx.strokeStyle = rgba('#5a5878', 0.7);
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(C, C, PIZZA_R * (rr + 0.03), a0, a1);
        ctx.strokeStyle = rgba(INK, 0.5);
        ctx.lineWidth = 1;
        ctx.stroke();
        if (rand() < 0.3) {
          const am = (a0 + a1) / 2;
          shine(ctx, C + Math.cos(am) * PIZZA_R * rr, C + Math.sin(am) * PIZZA_R * rr, 2.5, 0.8, 0.5, am + Math.PI / 2);
        }
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(NIGHT_VIOLET, 0.25);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.96, Math.PI * 1.1, Math.PI * 1.55);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});
