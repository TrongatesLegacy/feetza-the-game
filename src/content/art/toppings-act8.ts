// Toppings for the pizza plan's Act 8 Legendaries (src/content/pizzas/legendaries/act8.ts), drawn as the game's
// centrepieces in the Norse act's look (cold light off the ice from the top left, gold and carved runes, a dark ink
// line weighted on the shadow side):
// - Bifröst Rainbow (the Bifröst): a base of whipped burrata cream, cool as the sky's ice, with the light refracting
//   across it in faint prism bands; the bridge itself laid across the pie in seven bands of roast vegetables (red
//   pepper, carrot, yellow pepper, courgette, blue-corn crumb, red cabbage, purple potato), each with its own grain,
//   glazed and glittering; salt crystals catching the light like the bridge's crystal; embers of nduja and chilli
//   where Surtr's sword struck it; at the back Heimdall's horn Gjallarhorn, gold-banded ivory; a crust glazed like
//   crystal, faceted, the seven colours glinting in its facets.
// - Hammer Feast (Thrym's hall, Jotunheim): a dark ale-and-tomato base, rimed with Jotunheim's frost from the rim
//   inwards; slices of the roast ox Thor ate whole, seared brown, pink within, glistening with jus; the eight salmon,
//   little fillets of it, coral with white fat lines and char; bolts of yellow pepper glowing like his lightning; at
//   the back Mjölnir, its head of dark rye crust banded in garlic-butter knotwork, Thurisaz glowing blue on it, its
//   handle a breadstick wrapped in prosciutto; a crust cracked with frost and lightning, the cracks lit blue.
// - Valhalla Feast (Valhalla): a mead-and-honey glaze over a smoky base, amber and glossy; slices of the boar
//   Sæhrímnir, roasted dark with crackling, rosy within; runes piped in honey; crisp sage leaves like Valkyries'
//   feathers, their edges gilt; at the back the hall's drinking horn brimming with mead, gold-banded; a crust
//   shingled with golden shields, as Valhalla's roof is.
//
// Piece toppings draw one piece centred at the origin, already placed and turned by the caller. Overlays (count 1)
// reset the transform and paint across the 400×400 top. Every topping is wrapped in save/restore by the caller.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { registerTopping } from '../../art/registry';
import { type Ctx, ellipse, mix, rgba, shade } from '../../art/util';
import { HALL, RAINBOW, STORM, boltPoints, runePath } from '../../art/perkPropsLegend8';
import type { ToppingArt } from '../../data/toppingArt';

const C = PIZZA_SIZE / 2;
const TAU = Math.PI * 2;
const INK = '#1a1420';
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

/** A horn (ivory, gold-banded) along `n` points from its tip to its mouth, its width growing to `w1`: returns its
 *  outline maker and its spine, for bands and a shine. */
function hornShape(pts: [number, number][], w0: number, w1: number): { outline: (ctx: Ctx) => void; side: (s: number, i: number) => [number, number]; width: (i: number) => number } {
  const n = pts.length - 1;
  const width = (i: number) => w0 + (w1 - w0) * Math.pow(i / n, 1.6);
  const side = (s: number, i: number): [number, number] => {
    const [x, y] = pts[i];
    const [x2, y2] = pts[Math.min(n, i + 1)];
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const a = Math.atan2(y2 - y0, x2 - x0) + (s * Math.PI) / 2;
    return [x + Math.cos(a) * width(i) * 0.5, y + Math.sin(a) * width(i) * 0.5];
  };
  const outline = (ctx: Ctx) => {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = side(-1, i);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    for (let i = n; i >= 0; i--) ctx.lineTo(...side(1, i));
    ctx.closePath();
  };
  return { outline, side, width };
}

function goldBand(ctx: Ctx, a: [number, number], b: [number, number], w: number): void {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2.4;
  ctx.stroke();
  const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
  g.addColorStop(0, shade(HALL.gold, 0.5));
  g.addColorStop(0.5, HALL.gold);
  g.addColorStop(1, HALL.deep);
  ctx.strokeStyle = g;
  ctx.lineWidth = w;
  ctx.stroke();
}

// ════════════════════════════ Bifröst Rainbow ════════════════════════════

registerTopping('prismCream', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // whipped burrata cream, cool white with blue in its hollows, the light refracting across it in faint bands of
    // the seven colours, frost-fine sparkle
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.35, C - R * 0.4, 6, C, C, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#eef4fa');
    g.addColorStop(1, '#c4d4e6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the whip's swirls: soft lit crests and blue hollows
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.92;
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      const r = 10 + rand() * 14;
      ctx.strokeStyle = rgba('#9ab4d0', 0.35);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x + 1.5, y + 2, r, 0.2, 2.6);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.8);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 3.4, 5.4);
      ctx.stroke();
    }
    // the light refracting in prism bands, diagonal from the top left
    ctx.globalCompositeOperation = 'multiply';
    for (let i = 0; i < RAINBOW.length; i++) {
      ctx.strokeStyle = rgba(mix(RAINBOW[i], '#ffffff', 0.55), 0.35);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(C - R + i * 7, C + R * 0.2 - R);
      ctx.lineTo(C + R * 0.6 + i * 7, C + R * 1.2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // frost-fine sparkle
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      ctx.fillStyle = rgba('#ffffff', 0.5 + rand() * 0.5);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.5 + rand() * 0.9, 0, TAU);
      ctx.fill();
    }
    // the shadow side's cool tone
    const s = ctx.createLinearGradient(C - R, C - R, C + R, C + R);
    s.addColorStop(0.5, 'rgba(60,90,140,0)');
    s.addColorStop(1, 'rgba(60,90,140,0.22)');
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    ctx.restore();
  },
});

/** Each band of the bridge: its colours (lit, mid, deep) and the grain its ingredient has. */
const BRIDGE_BANDS: { lit: string; mid: string; deep: string; grain: 'skin' | 'ridge' | 'crumb' | 'vein' | 'flesh' }[] = [
  { lit: '#ff8a7a', mid: '#e0302a', deep: '#8a1210', grain: 'skin' },
  { lit: '#ffc070', mid: '#f08a1e', deep: '#a04e08', grain: 'ridge' },
  { lit: '#fff0a0', mid: '#f6cc2a', deep: '#b08a08', grain: 'skin' },
  { lit: '#a8e880', mid: '#4aa83a', deep: '#1e5a1a', grain: 'flesh' },
  { lit: '#a8d0ff', mid: '#3a78d0', deep: '#1a3a80', grain: 'crumb' },
  { lit: '#b8a0ff', mid: '#5a3ab8', deep: '#2a1468', grain: 'vein' },
  { lit: '#e4a8ff', mid: '#9a3ac8', deep: '#4a1270', grain: 'flesh' },
];

registerTopping('bifrostArc', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the Bifröst laid across the pie, springing from its front left and landing at its right, in seven bands of
    // roast vegetables, outside in: red pepper (glossy skin), carrot (ridged), yellow pepper, courgette (pale flesh,
    // green skin), blue-corn crumb, red cabbage (veined), purple potato; each inked, glazed, with the light on top
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const cx = C + R * 0.12;
    const cy = C + R * 0.95;
    const r0 = R * 1.05;
    const bw = R * 0.075;
    // a soft shadow under the whole bridge
    ctx.beginPath();
    ctx.arc(cx + 3, cy + 4, r0 - bw * 3, Math.PI * 1.02, Math.PI * 1.98);
    ctx.strokeStyle = rgba('#203048', 0.28);
    ctx.lineWidth = bw * 7.4;
    ctx.lineCap = 'butt';
    ctx.stroke();
    for (let i = 0; i < BRIDGE_BANDS.length; i++) {
      const b = BRIDGE_BANDS[i];
      const rr = r0 - i * bw;
      const a0 = Math.PI * 1.04;
      const a1 = Math.PI * 1.96;
      // the band, lit along its outer (upper) edge
      const g = ctx.createRadialGradient(cx, cy, rr - bw / 2, cx, cy, rr + bw / 2);
      g.addColorStop(0, b.deep);
      g.addColorStop(0.55, b.mid);
      g.addColorStop(1, b.lit);
      ctx.beginPath();
      ctx.arc(cx, cy, rr, a0, a1);
      ctx.strokeStyle = g;
      ctx.lineWidth = bw * 0.92;
      ctx.stroke();
      // its grain
      ctx.lineWidth = 1;
      for (let k = 0; k < 60; k++) {
        const a = a0 + rand() * (a1 - a0);
        const d = rr + (rand() - 0.5) * bw * 0.8;
        const x = cx + Math.cos(a) * d;
        const y = cy + Math.sin(a) * d;
        if (b.grain === 'ridge') {
          ctx.strokeStyle = rgba(b.deep, 0.55);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * (rr - bw * 0.4), cy + Math.sin(a) * (rr - bw * 0.4));
          ctx.lineTo(cx + Math.cos(a) * (rr + bw * 0.4), cy + Math.sin(a) * (rr + bw * 0.4));
          ctx.stroke();
        } else if (b.grain === 'crumb') {
          ctx.fillStyle = rand() < 0.5 ? rgba(b.lit, 0.8) : rgba(b.deep, 0.6);
          ctx.beginPath();
          ctx.arc(x, y, 0.8 + rand() * 1.2, 0, TAU);
          ctx.fill();
        } else if (b.grain === 'vein') {
          ctx.strokeStyle = rgba('#e8d8ff', 0.5);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + (rand() - 0.5) * 6, y + (rand() - 0.5) * 6, x + Math.cos(a + 1.6) * 6, y + Math.sin(a + 1.6) * 6);
          ctx.stroke();
        } else if (b.grain === 'flesh') {
          ctx.fillStyle = rgba(b.lit, 0.45);
          ellipse(ctx, x, y, 1.6 + rand() * 1.4, 0.8, a + Math.PI / 2);
          ctx.fill();
        } else if (rand() < 0.35) {
          // a blister on the roast pepper's skin
          ctx.fillStyle = rgba('#ffffff', 0.35);
          ellipse(ctx, x, y, 2 + rand() * 2, 1, a + Math.PI / 2);
          ctx.fill();
        }
      }
      // its inked inner edge
      ctx.beginPath();
      ctx.arc(cx, cy, rr - bw * 0.48, a0, a1);
      ctx.strokeStyle = rgba(INK, 0.45);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // the outer edge inked, and the crystal deck's glaze along it, glittering
    ctx.beginPath();
    ctx.arc(cx, cy, r0 + bw * 0.5, Math.PI * 1.04, Math.PI * 1.96);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r0 + bw * 0.62, Math.PI * 1.04, Math.PI * 1.96);
    ctx.strokeStyle = rgba('#e8f8ff', 0.9);
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r0 - bw * 6.5, Math.PI * 1.04, Math.PI * 1.96);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.lineCap = 'round';
    // the glaze's long highlight over the top of the arch (the light from the top left)
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.arc(cx, cy, r0 - bw * 0.1, Math.PI * 1.18, Math.PI * 1.46);
    ctx.strokeStyle = rgba('#ffffff', 0.4);
    ctx.lineWidth = 2.6;
    ctx.stroke();
    for (let k = 0; k < 16; k++) {
      const a = Math.PI * (1.08 + rand() * 0.84);
      const d = r0 - rand() * bw * 6;
      cloud(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2 + rand() * 3, '#ffffff', 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

piece('prismSalt', 1.5, {
  count: 12,
  minDist: 26,
  draw(ctx, rand) {
    // a flake of salt crystal, faceted, catching the light: a pale hexagon, its facets cut, a rainbow edge on its
    // shadow side and a white star on its lit corner
    const r = 3.6 + rand() * 1.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + rand() * 0.3;
      const rr = r * (0.8 + rand() * 0.3);
      if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    drop(ctx, 0.25, 0.8, 1.2);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#dcecf8');
    g.addColorStop(1, '#9ab8d4');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#4a6a8a', 0.8);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.9);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.2);
    ctx.lineTo(0, 0);
    ctx.lineTo(r * 0.3, -r * 0.7);
    ctx.stroke();
    ctx.strokeStyle = rgba(RAINBOW[Math.floor(rand() * 7)], 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0.2, 1.6);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.45, -r * 0.45, 0.7, 0, TAU);
    ctx.fill();
  },
});

piece('surtrEmbers', 1.6, {
  count: 6,
  minDist: 34,
  draw(ctx, rand) {
    // an ember where Surtr's sword struck the bridge: a crumble of nduja, charred dark at its edge and glowing in its
    // cracks, a chilli flake on it, a heat glow round it
    const r = 4.5 + rand() * 1.8;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, r * 2.6, '#ff6a1a', 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const rr = r * (0.75 + rand() * 0.35);
      if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    drop(ctx, 0.35, 1, 1.4);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.5, 0, 0, r);
    g.addColorStop(0, '#ff6a3a');
    g.addColorStop(0.6, '#a8201a');
    g.addColorStop(1, '#3a0a08');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // its glowing cracks
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffc040', 0.9);
    ctx.lineWidth = 0.9;
    for (let k = 0; k < 3; k++) {
      const a = rand() * TAU;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
      ctx.lineTo(Math.cos(a + 0.5) * r * 0.85, Math.sin(a + 0.5) * r * 0.85);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // a chilli flake
    ctx.fillStyle = '#e8281a';
    ellipse(ctx, r * 0.2, -r * 0.3, 1.6, 0.8, rand() * TAU);
    ctx.fill();
  },
});

registerTopping('gjallarHorn', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: Heimdall's horn Gjallarhorn, a great curled horn of ivory (white
    // provolone, lit and shaded), four gold bands of saffron with knotwork pricked in them, its bell turned towards
    // the bridge, the gods' light round it
    const x0 = C;
    const y0 = C + BACK_DY;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, 92, '#fff4c8', 0.4);
    cloud(ctx, x0 + 30, y0, 50, '#a8e6ff', 0.3);
    ctx.globalCompositeOperation = 'source-over';
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      pts.push([x0 - 80 + 156 * u, y0 + 8 - 32 * Math.sin(u * Math.PI * 0.9) + 16 * u * u]);
    }
    const h = hornShape(pts, 7, 42);
    h.outline(ctx);
    drop(ctx, 0.4, 2.5, 3.5);
    const g = ctx.createLinearGradient(0, y0 - 30, 0, y0 + 26);
    g.addColorStop(0, '#fffaf0');
    g.addColorStop(0.55, HALL.ivory);
    g.addColorStop(1, HALL.ivoryDeep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its growth rings
    ctx.save();
    h.outline(ctx);
    ctx.clip();
    ctx.strokeStyle = rgba(HALL.ivoryDeep, 0.6);
    ctx.lineWidth = 0.9;
    for (let i = 2; i < 23; i += 2) {
      ctx.beginPath();
      ctx.moveTo(...h.side(-1, i));
      ctx.lineTo(...h.side(1, i));
      ctx.stroke();
    }
    // a shine along its back
    ctx.strokeStyle = rgba('#ffffff', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 2; i < 22; i++) {
      const [x, y] = h.side(-1, i);
      const [mx, my] = pts[i];
      if (i === 2) ctx.moveTo(x * 0.6 + mx * 0.4, y * 0.6 + my * 0.4);
      else ctx.lineTo(x * 0.6 + mx * 0.4, y * 0.6 + my * 0.4);
    }
    ctx.stroke();
    ctx.restore();
    for (const i of [1, 8, 15, 22]) {
      goldBand(ctx, h.side(-1, i), h.side(1, i), i < 4 ? 4 : 5);
      // knotwork pricked in the gold
      const [mx, my] = pts[i];
      ctx.fillStyle = HALL.deep;
      for (const k of [-0.25, 0, 0.25]) {
        ctx.beginPath();
        ctx.arc(mx, my + k * h.width(i), 0.8, 0, TAU);
        ctx.fill();
      }
    }
    // the bell's open mouth, dark within, a gold lip
    const [bx, by] = pts[24];
    ellipse(ctx, bx, by, 7, 21, -0.15);
    ctx.fillStyle = '#3a2a1a';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = HALL.gold;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its note: three faint rings off the bell
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(bx + 2, by, 10 + k * 8, -0.7, 0.7);
      ctx.strokeStyle = rgba('#fff4c8', 0.45 - k * 0.1);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  },
});

registerTopping('prismCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust glazed like crystal: a ring of cut facets, each lit on its face to the top left and shadowed away
    // from it, the seven colours caught in the facets on its shadow side, a cool sheen along its top left
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU;
      const a1 = ((i + 1) / n) * TAU;
      const am = (a0 + a1) / 2;
      const lit = Math.cos(am - Math.PI * 1.25);
      // two facets a step: the inner one and the outer one, split along the middle of the crust
      for (const [r0, r1, k] of [[0.81, 0.9, 1], [0.9, 0.99, -1]] as const) {
        ctx.beginPath();
        ctx.moveTo(C + Math.cos(a0) * PIZZA_R * r0, C + Math.sin(a0) * PIZZA_R * r0);
        ctx.lineTo(C + Math.cos(a1) * PIZZA_R * r0, C + Math.sin(a1) * PIZZA_R * r0);
        ctx.lineTo(C + Math.cos(a1) * PIZZA_R * r1, C + Math.sin(a1) * PIZZA_R * r1);
        ctx.lineTo(C + Math.cos(a0) * PIZZA_R * r1, C + Math.sin(a0) * PIZZA_R * r1);
        ctx.closePath();
        const t = lit * k * (i % 2 ? 1 : 0.6);
        ctx.fillStyle = t > 0 ? rgba('#ffffff', 0.08 + 0.22 * t) : rgba('#3a4a6a', 0.06 - 0.16 * t);
        ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.18);
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      if (lit < -0.15 && rand() < 0.8) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(RAINBOW[i % 7], 0.4);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(C, C, PIZZA_R * 0.9, a0 + 0.03, a1 - 0.03);
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffffff', 0.35);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    for (let k = 0; k < 10; k++) {
      const a = Math.PI * (1 + rand() * 0.6);
      cloud(ctx, C + Math.cos(a) * PIZZA_R * 0.9, C + Math.sin(a) * PIZZA_R * 0.9, 3 + rand() * 3, '#ffffff', 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

// ════════════════════════════ Hammer Feast ════════════════════════════

registerTopping('rimeBase', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a dark ale-and-tomato sauce, rich and glossy, with Jotunheim's frost creeping in from the rim: rime feathers
    // growing inwards, ice-white at the edge and fading blue
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.3, 6, C, C, R);
    g.addColorStop(0, '#b84a2a');
    g.addColorStop(0.6, '#8a2a1a');
    g.addColorStop(1, '#4a140e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the sauce's gloss and its herbs
    for (let i = 0; i < 70; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.9;
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      if (rand() < 0.5) {
        ctx.fillStyle = rgba('#ff9a6a', 0.25);
        ellipse(ctx, x, y, 3 + rand() * 5, 1.2 + rand() * 1.5, rand() * TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = rgba('#2a3a1a', 0.6);
        ctx.beginPath();
        ctx.arc(x, y, 0.6 + rand() * 0.9, 0, TAU);
        ctx.fill();
      }
    }
    // the rime: a frost band at the rim, then feathers of it reaching in
    const rim = ctx.createRadialGradient(C, C, R * 0.7, C, C, R);
    rim.addColorStop(0, 'rgba(220,240,255,0)');
    rim.addColorStop(0.75, 'rgba(220,240,255,0.35)');
    rim.addColorStop(1, 'rgba(240,250,255,0.85)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    const feather = (x: number, y: number, a: number, len: number, depth: number) => {
      const x1 = x + Math.cos(a) * len;
      const y1 = y + Math.sin(a) * len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = rgba('#f0f8ff', 0.7 - depth * 0.15);
      ctx.lineWidth = 1.4 - depth * 0.3;
      ctx.stroke();
      if (depth < 2)
        for (let k = 1; k <= 3; k++) {
          const u = k / 4;
          for (const s of [-1, 1]) feather(x + (x1 - x) * u, y + (y1 - y) * u, a + s * 0.8, len * 0.35, depth + 1);
        }
    };
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + rand() * 0.2;
      feather(C + Math.cos(a) * R * 0.98, C + Math.sin(a) * R * 0.98, a + Math.PI + (rand() - 0.5) * 0.4, R * (0.12 + rand() * 0.14), 0);
    }
    ctx.restore();
  },
});

piece('oxRoast', 2.3, {
  count: 5,
  minDist: 52,
  draw(ctx, rand) {
    // a slice of the roast ox Thor ate whole, cut across the joint: a thick seared crust of dark brown round it,
    // peppered, then a grey-brown band, rosy pink at its heart, its grain running across, a seam of fat along one
    // edge, jus glistening on top
    const w = 12 + rand() * 1.6;
    const h = 8 + rand() * 1.2;
    const sh = (k: number) => {
      ctx.beginPath();
      ctx.moveTo(-w * k, -h * 0.55 * k);
      ctx.quadraticCurveTo(-w * 0.85 * k, -h * k, -w * 0.1 * k, -h * 0.95 * k);
      ctx.quadraticCurveTo(w * 0.95 * k, -h * 1.05 * k, w * k, -h * 0.1 * k);
      ctx.quadraticCurveTo(w * 1.02 * k, h * 0.9 * k, w * 0.15 * k, h * k);
      ctx.quadraticCurveTo(-w * 0.9 * k, h * 1.02 * k, -w * k, h * 0.3 * k);
      ctx.closePath();
    };
    sh(1);
    drop(ctx, 0.4, 1.4, 2);
    let g = ctx.createLinearGradient(-w, -h, w, h);
    g.addColorStop(0, '#8a4a22');
    g.addColorStop(1, '#3a1a0a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the cooked band
    sh(0.84);
    ctx.fillStyle = '#a8705a';
    ctx.fill();
    // the rosy heart
    sh(0.66);
    g = ctx.createRadialGradient(-w * 0.15, -h * 0.15, 1, 0, 0, w * 0.7);
    g.addColorStop(0, '#f4a4a0');
    g.addColorStop(0.7, '#d8746e');
    g.addColorStop(1, '#b85a52');
    ctx.fillStyle = g;
    ctx.fill();
    // its grain
    ctx.save();
    sh(0.84);
    ctx.clip();
    ctx.strokeStyle = rgba('#7a2a24', 0.35);
    ctx.lineWidth = 0.6;
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      ctx.moveTo(-w, k * 2 - 2);
      ctx.lineTo(w, k * 2 + 2);
      ctx.stroke();
    }
    ctx.restore();
    // the seam of fat along its top edge
    ctx.strokeStyle = rgba('#fbecd8', 0.9);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-w * 0.78, -h * 0.66);
    ctx.quadraticCurveTo(-w * 0.1, -h * 1.02, w * 0.75, -h * 0.62);
    ctx.stroke();
    // pepper on the crust
    ctx.fillStyle = '#140a04';
    for (let k = 0; k < 9; k++) {
      const a = rand() * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * w * 0.92, Math.sin(a) * h * 0.9, 0.55, 0, TAU);
      ctx.fill();
    }
    // the jus's gloss
    shine(ctx, -w * 0.3, -h * 0.35, w * 0.32, h * 0.12, 0.5);
    shine(ctx, w * 0.35, h * 0.3, w * 0.12, h * 0.06, 0.35);
  },
});

piece('salmonEight', 2.0, {
  count: 8,
  minDist: 36,
  draw(ctx, rand) {
    // one of the eight salmon: a little fillet, coral, its white fat lines curving across it, charred stripes from
    // the hall's fire, a sheen
    const w = 9 + rand() * 1.5;
    const h = 4.6;
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(-w * 0.4, -h * 1.3, w, -h * 0.4);
    ctx.quadraticCurveTo(w * 1.05, h * 0.5, w * 0.4, h);
    ctx.quadraticCurveTo(-w * 0.5, h * 1.1, -w, 0);
    ctx.closePath();
    drop(ctx, 0.35, 1.2, 1.6);
    const g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, '#ffb08a');
    g.addColorStop(0.6, '#f07850');
    g.addColorStop(1, '#b84a2a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = rgba('#fff0e0', 0.8);
    ctx.lineWidth = 0.8;
    for (let k = -2; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 3.4 - 2, -h * 1.2);
      ctx.quadraticCurveTo(k * 3.4 + 2, 0, k * 3.4 - 1, h * 1.2);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#2a140a', 0.55);
    ctx.lineWidth = 1.3;
    for (const k of [-0.4, 0.3]) {
      ctx.beginPath();
      ctx.moveTo(k * w - 3, -h * 1.2);
      ctx.lineTo(k * w + 3, h * 1.2);
      ctx.stroke();
    }
    ctx.restore();
    shine(ctx, -w * 0.2, -h * 0.4, w * 0.35, h * 0.16, 0.5, -0.2);
  },
});

piece('boltPeppers', 1.7, {
  count: 5,
  minDist: 40,
  draw(ctx, rand) {
    // a bolt of lightning cut from roast yellow pepper, glowing white at its core, a blue spark at its tip
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, 14, STORM.blue, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    const s = 1 + rand() * 0.2;
    const P: [number, number][] = [[-2, -10], [4, -10], [1, -2], [6, -2], [-3, 10], [0, 1], [-5, 1]];
    ctx.beginPath();
    P.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
    ctx.closePath();
    drop(ctx, 0.35, 1, 1.4);
    const g = ctx.createLinearGradient(-5, -10, 6, 10);
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.5, '#ffd23f');
    g.addColorStop(1, '#c89a10');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.8);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1 * s, -8.5 * s);
    ctx.lineTo(2.5 * s, -8.5 * s);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, -3 * s, 10 * s, 4, STORM.core, 0.9);
    ctx.globalCompositeOperation = 'source-over';
  },
});

registerTopping('mjolnirHammer', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the centrepiece at the back of the pie: Mjölnir, laid head up: its head a block of dark rye crust, bevelled,
    // banded in garlic-butter knotwork, Thurisaz carved in it and glowing blue; its short handle a breadstick wrapped
    // in prosciutto like leather, a loop of chive at its end; his lightning crackling off it
    const x0 = C;
    const y0 = C + BACK_DY - 8;
    const w = 112;
    const h = 62;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, w * 1.15, STORM.blue, 0.45);
    cloud(ctx, x0, y0, w * 0.6, STORM.core, 0.25);
    ctx.globalCompositeOperation = 'source-over';
    // the handle, down towards the pie's middle
    const hx = x0;
    const hy0 = y0 + h * 0.4;
    const hy1 = y0 + h * 1.25;
    ctx.beginPath();
    ctx.roundRect(hx - 7, hy0, 14, hy1 - hy0, 6);
    drop(ctx, 0.4, 2, 3);
    let g = ctx.createLinearGradient(hx - 7, 0, hx + 7, 0);
    g.addColorStop(0, '#f0a8a0');
    g.addColorStop(0.5, '#c86a60');
    g.addColorStop(1, '#7a3028');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the prosciutto's wraps, its fat in white seams
    ctx.save();
    ctx.clip();
    for (let y = hy0 + 3; y < hy1; y += 6) {
      ctx.strokeStyle = rgba('#fff0e8', 0.75);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx - 8, y);
      ctx.lineTo(hx + 8, y + 4);
      ctx.stroke();
      ctx.strokeStyle = rgba('#5a1a14', 0.5);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(hx - 8, y + 1.6);
      ctx.lineTo(hx + 8, y + 5.6);
      ctx.stroke();
    }
    ctx.restore();
    // the chive loop at its end
    ctx.beginPath();
    ctx.ellipse(hx - 5, hy1 + 4, 7, 5, 0.5, 0, TAU);
    ctx.strokeStyle = '#2a7a2a';
    ctx.lineWidth = 2;
    ctx.stroke();
    // the head: a bevelled block of dark rye
    const L = x0 - w / 2;
    const T = y0 - h / 2;
    const bv = 9;
    const face = () => {
      ctx.beginPath();
      ctx.moveTo(L + bv, T);
      ctx.lineTo(L + w - bv, T);
      ctx.lineTo(L + w, T + bv);
      ctx.lineTo(L + w, T + h - bv);
      ctx.lineTo(L + w - bv, T + h);
      ctx.lineTo(L + bv, T + h);
      ctx.lineTo(L, T + h - bv);
      ctx.lineTo(L, T + bv);
      ctx.closePath();
    };
    face();
    drop(ctx, 0.45, 3, 4);
    g = ctx.createLinearGradient(L, T, L + w, T + h);
    g.addColorStop(0, '#8a6a4a');
    g.addColorStop(0.45, '#4a3020');
    g.addColorStop(1, '#22140c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the rye's crumb and its seeds
    ctx.save();
    face();
    ctx.clip();
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = rand() < 0.6 ? rgba('#1a0e06', 0.5) : rgba('#c8a070', 0.6);
      ctx.beginPath();
      ctx.arc(L + rand() * w, T + rand() * h, 0.5 + rand() * 0.8, 0, TAU);
      ctx.fill();
    }
    // the raised inner face
    ctx.strokeStyle = rgba('#c8a070', 0.45);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(L + bv * 1.2, T + bv * 0.8, w - bv * 2.4, h - bv * 1.6, 4);
    ctx.stroke();
    // two bands of garlic-butter knotwork across it
    for (const by of [T + h * 0.2, T + h * 0.8]) {
      for (const ph of [0, Math.PI]) {
        ctx.beginPath();
        for (let x = L; x <= L + w; x += 2) {
          const y = by + Math.sin((x - L) * 0.22 + ph) * 3.6;
          if (x === L) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#f4dc8a';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = rgba('#8a6a20', 0.6);
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    }
    ctx.restore();
    // Thurisaz carved at its heart, glowing
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, 22, STORM.blue, 0.8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgba(STORM.deep, 0.9);
    ctx.lineWidth = 5;
    runePath(ctx, 0, x0 - 9, y0 - 12, 18, 24);
    ctx.stroke();
    ctx.strokeStyle = STORM.core;
    ctx.lineWidth = 2.2;
    runePath(ctx, 0, x0 - 9, y0 - 12, 18, 24);
    ctx.stroke();
    // the light on its top-left bevel
    ctx.strokeStyle = rgba('#ffffff', 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(L + 2, T + bv);
    ctx.lineTo(L + bv, T + 2);
    ctx.lineTo(x0 - 6, T + 2);
    ctx.stroke();
    // lightning crackling off its corners
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 7; k++) {
      const side = k % 2 ? 1 : -1;
      const sx = side > 0 ? L + w : L;
      const sy = T + rand() * h;
      const pts = boltPoints(rand, sx, sy, sx + side * (12 + rand() * 16), sy + (rand() - 0.6) * 26, 4, 5);
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = rgba(STORM.blue, 0.9);
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.strokeStyle = rgba(STORM.core, 0.95);
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  },
});

registerTopping('stormCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a crust rimed with Jotunheim's frost and cracked by lightning: frost on its top, forked cracks running across
    // it, lit blue from within
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const fr = ctx.createRadialGradient(C, C, PIZZA_R * 0.8, C, C, PIZZA_R);
    fr.addColorStop(0, 'rgba(230,245,255,0.1)');
    fr.addColorStop(1, 'rgba(230,245,255,0.45)');
    ctx.fillStyle = fr;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rand() * 0.4;
      const pts = boltPoints(rand, C + Math.cos(a) * PIZZA_R * 0.82, C + Math.sin(a) * PIZZA_R * 0.82, C + Math.cos(a + 0.12) * PIZZA_R * 0.99, C + Math.sin(a + 0.12) * PIZZA_R * 0.99, 4, 4);
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = rgba(INK, 0.7);
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(STORM.blue, 0.75);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    // frost crystals on its top
    for (let i = 0; i < 60; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.84 + rand() * 0.14);
      ctx.fillStyle = rgba('#ffffff', 0.5 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.5 + rand() * 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#e8f6ff', 0.3);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

// ════════════════════════════ Valhalla Feast ════════════════════════════

registerTopping('goldMead', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a mead-and-honey glaze over a smoky base: deep amber, glossy, the honey's swirls catching the hall's light,
    // its pools darker
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.35, 6, C, C, R);
    g.addColorStop(0, '#e8a038');
    g.addColorStop(0.55, '#b0601a');
    g.addColorStop(1, '#5a2a0c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the honey's swirls, a spiral out from the middle
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      const wob = rand() * TAU;
      for (let t = 0; t < 1; t += 0.01) {
        const a = t * TAU * 1.3 + k * 2.1;
        const d = R * (0.15 + 0.75 * t) * (1 + 0.08 * Math.sin(t * 17 + wob));
        const x = C + Math.cos(a) * d;
        const y = C + Math.sin(a) * d;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba('#ffd87a', 0.28);
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = rgba('#fff4c0', 0.3);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // darker pools, and the glaze's glints
    for (let i = 0; i < 14; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.85;
      ctx.fillStyle = rgba('#5a2a08', 0.3);
      ellipse(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 6 + rand() * 8, 3 + rand() * 4, rand() * TAU);
      ctx.fill();
    }
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.9;
      shine(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 2 + rand() * 3, 0.8, 0.35 + rand() * 0.3, rand() * TAU);
    }
    ctx.restore();
  },
});

piece('boarRoast', 2.3, {
  count: 5,
  minDist: 52,
  draw(ctx, rand) {
    // a slice of Sæhrímnir, the boar eaten every night and whole again by morning: a slab of roast belly, its
    // crackling on top blistered golden, then layers of white fat and rosy meat, glazed with the mead
    const w = 12 + rand() * 1.5;
    const h = 8;
    ctx.beginPath();
    ctx.roundRect(-w, -h, w * 2, h * 2, 3);
    drop(ctx, 0.4, 1.4, 2);
    ctx.fillStyle = '#c87a5a';
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the layers, wavy: meat, fat, meat, fat
    const bands: [number, string][] = [[-h * 0.35, '#f6e6d0'], [h * 0.1, '#b85a48'], [h * 0.4, '#f4e2cc'], [h * 0.72, '#a84e3e']];
    for (const [y, col] of bands) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-w, y);
      for (let x = -w; x <= w; x += 2) ctx.lineTo(x, y + Math.sin(x * 0.5 + rand()) * 0.7);
      ctx.lineTo(w, h);
      ctx.lineTo(-w, h);
      ctx.closePath();
      ctx.fill();
    }
    // the crackling across the top: golden, blistered
    const g = ctx.createLinearGradient(0, -h, 0, -h * 0.35);
    g.addColorStop(0, '#f8d070');
    g.addColorStop(1, '#b8701e');
    ctx.fillStyle = g;
    ctx.fillRect(-w, -h, w * 2, h * 0.62);
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = rgba('#fff4c8', 0.8);
      ctx.beginPath();
      ctx.arc(-w + 1.5 + rand() * (w * 2 - 3), -h * (0.72 + rand() * 0.18), 0.6 + rand() * 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(-w, -h, w * 2, h * 2, 3);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the glaze's sheen
    shine(ctx, -w * 0.4, -h * 0.7, w * 0.35, h * 0.1, 0.55, 0);
  },
});

piece('honeyRunes', 1.6, {
  count: 6,
  minDist: 36,
  draw(ctx, rand) {
    // a rune piped in thick honey: raised gold strokes with a lit edge and a shadow, a drip at its foot
    const i = Math.floor(rand() * 8);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.translate(1, 1.4);
    ctx.strokeStyle = rgba('#3a1a04', 0.45);
    ctx.lineWidth = 3.4;
    runePath(ctx, i, -4, -6, 8, 12);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = HALL.deep;
    ctx.lineWidth = 3.2;
    runePath(ctx, i, -4, -6, 8, 12);
    ctx.stroke();
    ctx.strokeStyle = HALL.gold;
    ctx.lineWidth = 2.2;
    runePath(ctx, i, -4, -6, 8, 12);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff4c0', 0.85);
    ctx.lineWidth = 0.8;
    ctx.save();
    ctx.translate(-0.6, -0.6);
    runePath(ctx, i, -4, -6, 8, 12);
    ctx.stroke();
    ctx.restore();
  },
});

piece('valkyrieSage', 2.1, {
  count: 7,
  minDist: 32,
  draw(ctx, rand) {
    // a sage leaf fried crisp, laid like a Valkyrie's feather: grey-green, its veins pale, its edge gilt with the
    // honey glaze
    const len = 10 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(-len * 0.2, -5, len, -0.5);
    ctx.quadraticCurveTo(-len * 0.1, 4.6, -len, 0);
    ctx.closePath();
    drop(ctx, 0.3, 1, 1.4);
    const g = ctx.createLinearGradient(0, -5, 0, 5);
    g.addColorStop(0, '#a8b890');
    g.addColorStop(1, '#4a6a3a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = HALL.gold;
    ctx.stroke();
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = rgba('#e8f0d8', 0.7);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-len * 0.9, 0);
    ctx.lineTo(len * 0.85, -0.4);
    ctx.stroke();
    for (let k = 1; k <= 4; k++) {
      const x = -len + (k / 5) * len * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, -0.2);
      ctx.lineTo(x + 3, -3);
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 3, 2.6);
      ctx.stroke();
    }
  },
});

registerTopping('meadHorn', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: the hall's drinking horn, a curl of ivory (provolone) gold-banded in
    // saffron, its tip capped gold, lying on its side brimming with mead (a pool of honey glaze), a run of it spilled
    // onto the pie, foam on its lip; Valhalla's light round it
    const x0 = C;
    const y0 = C + BACK_DY;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, 96, HALL.pale, 0.45);
    ctx.globalCompositeOperation = 'source-over';
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      pts.push([x0 + 74 - 146 * u, y0 + 18 - 40 * Math.sin(u * Math.PI * 0.8) + 12 * u]);
    }
    const h = hornShape(pts, 7, 42);
    h.outline(ctx);
    drop(ctx, 0.4, 2.5, 3.5);
    const g = ctx.createLinearGradient(0, y0 - 30, 0, y0 + 30);
    g.addColorStop(0, '#fffaf0');
    g.addColorStop(0.55, HALL.ivory);
    g.addColorStop(1, HALL.ivoryDeep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    h.outline(ctx);
    ctx.clip();
    ctx.strokeStyle = rgba(HALL.ivoryDeep, 0.6);
    ctx.lineWidth = 0.9;
    for (let i = 2; i < 23; i += 2) {
      ctx.beginPath();
      ctx.moveTo(...h.side(-1, i));
      ctx.lineTo(...h.side(1, i));
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#ffffff', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 2; i < 22; i++) {
      const [x, y] = h.side(1, i);
      const [mx, my] = pts[i];
      if (i === 2) ctx.moveTo(x * 0.6 + mx * 0.4, y * 0.6 + my * 0.4);
      else ctx.lineTo(x * 0.6 + mx * 0.4, y * 0.6 + my * 0.4);
    }
    ctx.stroke();
    ctx.restore();
    for (const i of [0, 8, 16]) goldBand(ctx, h.side(-1, i), h.side(1, i), i ? 5 : 7);
    // the mouth brimming with mead, its foam, a run spilled onto the pie
    const [mx, my] = pts[24];
    ctx.fillStyle = rgba(HALL.mead, 0.95);
    ctx.beginPath();
    ctx.moveTo(mx + 2, my + 10);
    ctx.quadraticCurveTo(mx - 10, my + 30, mx - 2, my + 40);
    ctx.quadraticCurveTo(mx + 10, my + 34, mx + 8, my + 12);
    ctx.fill();
    shine(ctx, mx, my + 30, 2.5, 6, 0.5, 0.2);
    ellipse(ctx, mx, my, 9, 21, 0.15);
    const gm = ctx.createRadialGradient(mx - 2, my - 4, 1, mx, my, 16);
    gm.addColorStop(0, shade(HALL.mead, 0.5));
    gm.addColorStop(1, shade(HALL.mead, -0.3));
    ctx.fillStyle = gm;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = HALL.gold;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = rgba('#fff8e0', 0.9);
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.arc(mx + 3, my + k * 5.5, 2.4, 0, TAU);
      ctx.fill();
    }
  },
});

registerTopping('shieldRoofCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a crust shingled with golden shields, as Valhalla's roof is: a ring of overlapping round shields, each with its
    // boss and a lit rim, their gold warm, the light catching those on the top left
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.79, PIZZA_R * 1.01);
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const x = C + Math.cos(a) * PIZZA_R * 0.9;
      const y = C + Math.sin(a) * PIZZA_R * 0.9;
      const r = PIZZA_R * 0.1;
      const lit = Math.cos(a - Math.PI * 1.25);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      drop(ctx, 0.3, 1.2, 1.6);
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 1, x, y, r);
      g.addColorStop(0, shade(HALL.gold, 0.3 + 0.3 * Math.max(0, lit)));
      g.addColorStop(0.65, shade(HALL.gold, -0.05));
      g.addColorStop(1, HALL.deep);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // planks (a painted stripe across half of them) and the boss
      if (i % 2) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r - 1, 0, TAU);
        ctx.clip();
        ctx.fillStyle = rgba(HALL.red, 0.55);
        ctx.fillRect(x - r, y - r * 0.25, r * 2, r * 0.5);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(x, y, r * 0.3, 0, TAU);
      ctx.fillStyle = shade(HALL.gold, 0.4);
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.stroke();
      if (lit > 0.3) shine(ctx, x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.12, 0.6, -0.6);
      void rand;
    }
    ctx.restore();
  },
});
