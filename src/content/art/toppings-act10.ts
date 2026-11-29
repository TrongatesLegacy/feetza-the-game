// Toppings for the pizza plan's Act 10 Legendaries (src/content/pizzas/legendaries/act10.ts), drawn as the game's
// centrepieces in the finale's look (the orange light from the top left that lights the whole act, a dark ink line
// weighted on the shadow side):
// - The Proprietor's Deed (the Sole Proprietor's office: plum velvet, gold, green leather tooled in gold): a base of
//   béchamel ruled like his ledger, its columns in a fine violet ink of balsamic, a gilt margin; shavings of black
//   truffle like blots of his ink; coins of potato roasted gold, each struck with his crest (a sole under a crown);
//   red tape in ribbons of roast red pepper, tied in bows; at the back the deed itself, rolled in a crisp frico of
//   parmigiano and sealed in his red wax; a crust gilded with gold leaf, ruled like a ledger's spine.
// - Oven Between Worlds (the Oven torn loose between the worlds): a charred tomato and 'nduja base, ember-dark at its
//   edge, a glaze of the vortex's violet swirling through it; black olives with coals glowing in them; little squares
//   of pepper from the other worlds, each glitching in the vortex's violet, magenta and cyan; basil curled in the
//   heat, its edges caught; at the back the oven's mouth in charred bread, its voussoirs and its loose keystone, the
//   vortex of burrata and blueberry turning in it; a crust laid in courses of firebrick, soot fanned over it.
// - The Very First Slice (the First Pizzeria, before the first sunrise): the first tomato sauce, of wild tomatoes,
//   warmed from the back by the dawn as if lit by the sun coming up; the first olive oil, drizzled in rays; hand-torn
//   fresh cheese; wild basil; at the back the very first slice cut, its cuts glowing gold, a wisp of steam off it; a
//   hand-stretched crust, charred in leopard spots, flecked with quern-ground grain and ash.
//
// Piece toppings draw one piece centred at the origin, already placed and turned by the caller. Overlays (count 1)
// reset the transform and paint across the 400×400 top. Every topping is wrapped in save/restore by the caller.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { registerTopping } from '../../art/registry';
import { type Ctx, ellipse, rgba, rng, shade } from '../../art/util';
import { DAWN, DEED, OVEN, soleCrest } from '../../art/perkPropsLegend10';
import type { ToppingArt } from '../../data/toppingArt';

const C = PIZZA_SIZE / 2;
const TAU = Math.PI * 2;
const INK = '#1c1418';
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

/** Grains over the crust ring (flecks of flour, grain, grit): n of them, from cols. */
function ringFlecks(ctx: Ctx, rand: () => number, n: number, cols: string[], a0 = 0.4, r0 = 0.82): void {
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU;
    const d = PIZZA_R * (r0 + rand() * (0.99 - r0));
    ctx.fillStyle = rgba(cols[Math.floor(rand() * cols.length)], a0 + rand() * 0.35);
    ctx.beginPath();
    ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.6 + rand() * 1.3, 0, TAU);
    ctx.fill();
  }
}

/** The crust's light along its top left and its shade at the bottom right. */
function ringLight(ctx: Ctx, lit: string, a = 0.3): void {
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(lit, a);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(C, C, PIZZA_R * 0.93, Math.PI * 1.02, Math.PI * 1.52);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba('#1a0a06', 0.25);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 0.05, Math.PI * 0.55);
  ctx.stroke();
}

// ════════════════════════════ The Proprietor's Deed ════════════════════════════

registerTopping('ledgerBechamel', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a béchamel cream, ivory and smooth, ruled like the Sole Proprietor's ledger: its columns in fine violet balsamic,
    // its lines in a fainter wash, a gilt margin down one side; warm light from the top left
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.35, C - R * 0.4, 6, C, C, R);
    g.addColorStop(0, '#fffaea');
    g.addColorStop(0.6, '#f2e4c2');
    g.addColorStop(1, '#c8ae80');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // browned blisters of the bake
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU;
      const d = rand() * R * 0.95;
      cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 6 + rand() * 10, '#c8903a', 0.22);
    }
    // the ruled lines (a slight tilt, as his ledger lies on the desk)
    ctx.translate(C, C);
    ctx.rotate(-0.12);
    for (let y = -R; y <= R; y += 17) {
      ctx.strokeStyle = rgba(DEED.ink, 0.22);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-R, y);
      ctx.lineTo(R, y);
      ctx.stroke();
    }
    // the columns, drizzled: a little uneven, beaded where the balsamic pooled
    for (const x of [-R * 0.42, R * 0.12, R * 0.5]) {
      for (const [w, col, al] of [[3.4, '#2a1030', 0.3], [1.6, '#3a1a4a', 0.85]] as const) {
        ctx.strokeStyle = rgba(col, al);
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let y = -R; y <= R; y += 8) {
          const xx = x + Math.sin(y * 0.07 + x) * 1.4;
          if (y === -R) ctx.moveTo(xx, y);
          else ctx.lineTo(xx, y);
        }
        ctx.stroke();
      }
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = rgba('#2a1030', 0.75);
        ellipse(ctx, x, -R + rand() * R * 2, 2.2, 3);
        ctx.fill();
      }
    }
    // the gilt margin
    ctx.fillStyle = rgba(DEED.gold, 0.55);
    ctx.fillRect(-R * 0.64, -R, 3, R * 2);
    ctx.fillStyle = rgba(DEED.goldDeep, 0.6);
    ctx.fillRect(-R * 0.64 + 3, -R, 1.2, R * 2);
    // figures in the columns: tiny tallies in his hand
    for (let i = 0; i < 26; i++) {
      const x = (rand() < 0.5 ? R * 0.22 : R * 0.58) + rand() * R * 0.18;
      const y = -R * 0.85 + Math.floor(rand() * 10) * 17 + 13;
      ctx.strokeStyle = rgba(DEED.ink, 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let t = 0; t < 12; t += 3) {
        ctx.moveTo(x + t, y);
        ctx.lineTo(x + t + 1.5, y - 4);
      }
      ctx.stroke();
    }
    ctx.restore();
  },
});

piece('inkTruffle', 2.6, {
  count: 6,
  minDist: 26,
  draw(ctx, rand) {
    // a shaving of black truffle, thin as paper, its marbled flesh showing: dark as a blot of his ink, a violet sheen
    const n = 11;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      const r = 5.2 + (rand() - 0.5) * 1.6;
      if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.85);
      else ctx.moveTo(r, 0);
    }
    ctx.closePath();
    drop(ctx, 0.3, 0.8, 1.2);
    const g = ctx.createRadialGradient(-1.5, -1.5, 0.5, 0, 0, 6);
    g.addColorStop(0, '#5a4a5a');
    g.addColorStop(0.6, '#2a1e2a');
    g.addColorStop(1, '#120a12');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // the marbling: pale veins winding through it
    ctx.strokeStyle = rgba('#d8c8d0', 0.55);
    ctx.lineWidth = 0.45;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      let x = (rand() - 0.5) * 6;
      let y = (rand() - 0.5) * 6;
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += (rand() - 0.5) * 4;
        y += (rand() - 0.5) * 4;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    shine(ctx, -2, -2, 2, 0.8, 0.22);
    ctx.fillStyle = rgba(DEED.violetLit, 0.25);
    ellipse(ctx, 1.4, 1.2, 2.6, 1.2, 0.5);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  },
});

piece('coinPotatoes', 3.0, {
  count: 7,
  minDist: 30,
  draw(ctx, rand) {
    // a coin of potato, roasted gold, its edge crisp and browned: struck with his crest like a coin of his mint, a
    // fleck of rosemary on it
    ellipse(ctx, 0, 0, 6.2, 5.8);
    drop(ctx, 0.35, 1.1, 1.7);
    const g = ctx.createRadialGradient(-2, -2, 0.5, 0, 0, 6.5);
    g.addColorStop(0, '#fff0a0');
    g.addColorStop(0.55, '#f0b84a');
    g.addColorStop(1, '#a8681e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // the crisp rim
    ellipse(ctx, 0, 0, 5.3, 4.9);
    ctx.strokeStyle = rgba('#8a4a14', 0.6);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // his crest struck into it
    soleCrest(ctx, 0.3, 0.9, 7.2, rgba('#8a4a14', 0.55));
    soleCrest(ctx, 0, 0.5, 7.2, rgba('#ffe48a', 0.7));
    if (rand() < 0.5) {
      ctx.strokeStyle = '#3a5a2a';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(2.5, -3.5);
      ctx.lineTo(4.6, -1.6);
      ctx.stroke();
    }
    shine(ctx, -2.6, -2.4, 1.8, 0.8, 0.7);
  },
});

piece('redTapePeppers', 3.2, {
  count: 4,
  minDist: 40,
  draw(ctx, rand) {
    // red tape: a ribbon of roast red pepper, glossy and a little charred, tied in a bow with its two tails
    const bend = (rand() - 0.5) * 0.6;
    const ribbon = (x0: number, y0: number, x1: number, y1: number, w: number) => {
      const mx = (x0 + x1) / 2 + bend * 6;
      const my = (y0 + y1) / 2 - 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - w / 2);
      ctx.quadraticCurveTo(mx, my - w / 2, x1, y1 - w / 2);
      ctx.lineTo(x1, y1 + w / 2);
      ctx.quadraticCurveTo(mx, my + w / 2, x0, y0 + w / 2);
      ctx.closePath();
    };
    const paint = () => {
      drop(ctx, 0.28, 0.8, 1.2);
      const g = ctx.createLinearGradient(-8, -4, 8, 4);
      g.addColorStop(0, '#ff6a4a');
      g.addColorStop(0.5, '#d8281e');
      g.addColorStop(1, '#7a1010');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    };
    // the tails, the loops, the knot
    ribbon(-1, 0, -7, 6, 2.4);
    paint();
    ribbon(1, 0, 7, 6.5, 2.4);
    paint();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 4, -1.6, 4.2, 2.6, s * 0.35, 0, TAU);
      ctx.ellipse(s * 4, -1.6, 1.7, 0.9, s * 0.35, 0, TAU, true);
      paint();
    }
    ellipse(ctx, 0, -0.6, 1.8, 1.6);
    paint();
    // char and the gloss
    ctx.fillStyle = rgba('#2a0a06', 0.5);
    ellipse(ctx, -5, -2.5, 0.9, 0.5);
    ctx.fill();
    shine(ctx, -4.4, -2.8, 1.6, 0.5, 0.6);
    shine(ctx, 3.4, -2.8, 1.4, 0.4, 0.45);
  },
});

registerTopping('deedScroll', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: the deed to the pizzeria, a sheet of thin crêpe unrolled from a crisp
    // golden frico of parmigiano, ruled and written over in balsamic like his deeds, sealed low on the right in his
    // red wax with his crest, a chive ribbon under the seal
    const x0 = C;
    const y0 = C + BACK_DY - 4;
    const r = rng(1028);
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0 + 10, 130, DEED.gold, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(-0.08);
    const L = 74;
    const R = 15;
    const top = -26;
    const bot = 44;
    // the sheet: its shadow, then the crêpe, a little wavy, curling at its foot
    const sheet = () => {
      ctx.beginPath();
      ctx.moveTo(-L + 8, top);
      ctx.lineTo(L - 8, top);
      ctx.bezierCurveTo(L - 4, top + 30, L - 12, bot - 20, L - 6, bot);
      ctx.bezierCurveTo(L * 0.3, bot + 8, -L * 0.3, bot - 6, -L + 6, bot);
      ctx.bezierCurveTo(-L + 12, bot - 20, -L + 4, top + 30, -L + 8, top);
      ctx.closePath();
    };
    sheet();
    ctx.save();
    ctx.translate(4, 6);
    ctx.fillStyle = rgba('#0a0610', 0.25);
    ctx.fill();
    ctx.restore();
    sheet();
    const pg = ctx.createLinearGradient(-L, top, L, bot);
    pg.addColorStop(0, '#fff8e2');
    pg.addColorStop(0.6, DEED.parch);
    pg.addColorStop(1, DEED.parchDeep);
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the crêpe's lace of browning
    for (let i = 0; i < 26; i++) cloud(ctx, -L + r() * L * 2, top + r() * (bot - top), 5 + r() * 8, '#c8903a', 0.2);
    // a gilt border, the heading in capitals, the lines written in his hand
    ctx.strokeStyle = rgba(DEED.goldDeep, 0.8);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-L + 16, top + 10, L * 2 - 32, bot - top - 16);
    ctx.fillStyle = rgba(DEED.ink, 0.85);
    let hx = -34;
    for (let i = 0; i < 7; i++) {
      const w = 6 + r() * 4;
      ctx.fillRect(hx, top + 16, w, 6);
      hx += w + 3;
    }
    for (let k = 0; k < 4; k++) {
      const y = top + 30 + k * 9;
      let wx = -L + 22;
      const end = k === 3 ? -10 : L - 24 - r() * 16;
      ctx.strokeStyle = rgba(DEED.ink, 0.65);
      ctx.lineWidth = 1.2;
      while (wx < end) {
        const w = 6 + r() * 12;
        ctx.beginPath();
        ctx.moveTo(wx, y);
        for (let t = 0; t <= w; t += 2.5) ctx.lineTo(wx + t, y - Math.abs(Math.sin(t * 0.9 + k)) * 2.6);
        ctx.stroke();
        wx += w + 4;
      }
    }
    ctx.restore();
    sheet();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // the roll at its head: lacy frico, golden, its holes and its browned lace
    ctx.beginPath();
    ctx.roundRect(-L, top - R, L * 2, R * 2, R);
    const g = ctx.createLinearGradient(0, top - R, 0, top + R);
    g.addColorStop(0, '#fff0b0');
    g.addColorStop(0.45, '#f0c060');
    g.addColorStop(1, '#a8682a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 40; i++) {
      const x = -L + r() * L * 2;
      const y = top - R + r() * R * 2;
      ctx.fillStyle = rgba(r() < 0.5 ? '#a8682a' : '#c87a2a', 0.45);
      ellipse(ctx, x, y, 1.2 + r() * 2.2, 0.8 + r() * 1.4, r() * TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(-L, top - R, L * 2, R * 2, R);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    for (const ex of [-L + 6, L - 6]) {
      ctx.beginPath();
      ctx.ellipse(ex, top, 5, R - 1, 0, 0, TAU);
      ctx.fillStyle = '#e8d6a8';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, top, 3, 0.5, 5.4);
      ctx.strokeStyle = rgba('#8a6a40', 0.8);
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffffff', 0.45);
    ctx.beginPath();
    ctx.roundRect(-L + 12, top - R + 3, L * 1.5, 4, 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // the chive ribbon and his seal of red wax, low on the right
    const sx = L - 30;
    const sy = bot - 12;
    for (const s2 of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + s2 * 8, sy + 14, sx + s2 * 12, sy + 26);
      ctx.strokeStyle = '#1e4a1a';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#5aa83a';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * TAU;
      const rr = 17 + (r() - 0.5) * 3;
      if (i) ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
      else ctx.moveTo(sx + rr, sy);
    }
    ctx.closePath();
    const sg = ctx.createRadialGradient(sx - 5, sy - 5, 1, sx, sy, 18);
    sg.addColorStop(0, DEED.waxLit);
    sg.addColorStop(0.5, DEED.wax);
    sg.addColorStop(1, shade(DEED.wax, -0.45));
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, 11.5, 0, TAU);
    ctx.strokeStyle = rgba(shade(DEED.wax, -0.5), 0.8);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    soleCrest(ctx, sx + 0.5, sy + 1.5, 17, rgba(shade(DEED.wax, -0.5), 0.9));
    soleCrest(ctx, sx, sy + 1, 17, rgba(shade(DEED.wax, 0.2), 0.9));
    shine(ctx, sx - 6, sy - 7, 4, 1.8, 0.4);
    ctx.restore();
  },
});

registerTopping('gildedCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust gilded: leaf of gold laid on in torn flakes over the bake, the edge ruled in two fine violet lines like
    // a ledger's spine, a warm light along its top left
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.82 + rand() * 0.16);
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      ctx.beginPath();
      const n = 5;
      const s = 2.5 + rand() * 4;
      for (let k = 0; k <= n; k++) {
        const b = (k / n) * TAU;
        const rr = s * (0.6 + rand() * 0.6);
        if (k) ctx.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr);
        else ctx.moveTo(x + rr, y);
      }
      ctx.closePath();
      const lit = Math.cos(a + 2.3) * 0.5 + 0.5;
      ctx.fillStyle = rgba(lit > 0.5 ? DEED.goldLit : DEED.gold, 0.55 + rand() * 0.35);
      ctx.fill();
    }
    for (const [rr, w] of [[0.84, 1.2], [0.875, 0.8]] as const) {
      ctx.strokeStyle = rgba(DEED.ink, 0.55);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(C, C, PIZZA_R * rr, 0, TAU);
      ctx.stroke();
    }
    ringLight(ctx, DEED.goldLit, 0.35);
    ctx.restore();
  },
});

// ════════════════════════════ Oven Between Worlds ════════════════════════════

registerTopping('emberSauce', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a tomato and 'nduja sauce, charred dark at its edge as if baked at the mouth of the fire, ember specks in it,
    // and a glaze of the vortex's violet swirling in through it, winding to the pie's back where the oven stands
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.35, 6, C, C, R);
    g.addColorStop(0, '#e24a28');
    g.addColorStop(0.6, '#a8261a');
    g.addColorStop(1, '#3a0e0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the 'nduja's oil pooling, ember specks
    for (let i = 0; i < 18; i++) {
      const a = rand() * TAU;
      const d = rand() * R;
      cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 8 + rand() * 14, '#ff7a2a', 0.22);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU;
      const d = R * (0.55 + rand() * 0.45);
      ctx.fillStyle = rgba(rand() < 0.7 ? OVEN.orange : '#ffd27a', 0.5 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.7 + rand() * 1.1, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // the vortex's glaze: spiral arms winding in to the back of the pie
    const ox = C;
    const oy = C + BACK_DY;
    for (let arm = 0; arm < 3; arm++) {
      const ph = (arm / 3) * TAU + 0.4;
      for (const [w, col, al] of [[9, '#3a1a6a', 0.35], [3.4, OVEN.violet, 0.55], [1.2, '#e8dcff', 0.6]] as const) {
        ctx.strokeStyle = rgba(col, al);
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let k = 0; k <= 60; k++) {
          const u = k / 60;
          const rr = R * 1.15 * (1 - u) ** 1.2;
          const a = ph + u * 3.6;
          const x = ox + Math.cos(a) * rr;
          const y = oy + Math.sin(a) * rr * 0.9;
          if (k) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  },
});

piece('coalOlives', 2.6, {
  count: 6,
  minDist: 30,
  draw(ctx, rand) {
    // a black olive halved, its cut face cracked like a coal and glowing orange in the cracks
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, 9, OVEN.orange, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ellipse(ctx, 0, 0, 5.4, 4.4);
    drop(ctx, 0.35, 1, 1.4);
    const g = ctx.createRadialGradient(-1.6, -1.6, 0.5, 0, 0, 6);
    g.addColorStop(0, '#4a3a40');
    g.addColorStop(0.6, '#1e1418');
    g.addColorStop(1, '#0a0608');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // the cracks, lit from inside
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const a = rand() * TAU;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 2.2 + (rand() - 0.5), Math.sin(a) * 2);
      ctx.lineTo(Math.cos(a + 0.4) * 4, Math.sin(a + 0.4) * 3.4);
      ctx.strokeStyle = rgba(k ? OVEN.orange : '#ffd27a', 0.9);
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    cloud(ctx, 0, 0, 2.4, '#ffd27a', 0.8);
    ctx.globalCompositeOperation = 'source-over';
    shine(ctx, -2.4, -2, 1.4, 0.6, 0.4);
  },
});

piece('glitchPeppers', 2.7, {
  count: 6,
  minDist: 30,
  draw(ctx, rand) {
    // a little square of pepper from another world, glitching in the vortex's light: its colour split into violet,
    // magenta and cyan ghosts either side, a scanline across it
    const cols = ['#4ac84a', '#ffd23f', '#ff7a2a', '#e8e8e8'];
    const base = cols[Math.floor(rand() * cols.length)];
    // (a curved strip of pepper, its skin side and its cut flesh)
    const sq = (dx: number, dy: number) => {
      ctx.beginPath();
      ctx.arc(dx, dy + 5, 8, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.arc(dx, dy + 5, 4.6, -Math.PI * 0.2, -Math.PI * 0.8, true);
      ctx.closePath();
    };
    ctx.globalCompositeOperation = 'lighter';
    sq(-1.6, 0);
    ctx.fillStyle = rgba(OVEN.magenta, 0.55);
    ctx.fill();
    sq(1.6, 0.3);
    ctx.fillStyle = rgba(OVEN.cyan, 0.5);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    sq(0, 0);
    drop(ctx, 0.3, 1, 1.4);
    const g = ctx.createLinearGradient(-4, -4, 4, 4);
    g.addColorStop(0, shade(base, 0.35));
    g.addColorStop(0.55, base);
    g.addColorStop(1, shade(base, -0.4));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // its scanline and a torn pixel
    ctx.save();
    sq(0, 0);
    ctx.clip();
    ctx.fillStyle = rgba(OVEN.violet, 0.65);
    ctx.fillRect(-8, -1.6 + (rand() - 0.5) * 2, 16, 1);
    ctx.fillStyle = rgba(OVEN.cyan, 0.6);
    ctx.fillRect(-8, -0.2 + (rand() - 0.5) * 2, 16, 0.6);
    ctx.restore();
    ctx.fillStyle = rgba('#ffffff', 0.8);
    ctx.fillRect(3 + rand(), -2.6, 1.4, 1.4);
    shine(ctx, -3, -1.6, 2, 0.6, 0.55, -0.3);
  },
});

piece('heatBasil', 2.9, {
  count: 5,
  minDist: 30,
  draw(ctx, rand) {
    // a basil leaf curled in the oven's heat: still green at its heart, its edges caught dark and crisp
    const bend = (rand() - 0.5) * 0.5;
    ctx.save();
    ctx.rotate(bend);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.bezierCurveTo(-4, -5.5, 4, -5, 7, 0.5);
    ctx.bezierCurveTo(4, 4.6, -4, 4, -7, 0);
    drop(ctx, 0.3, 1, 1.4);
    const g = ctx.createLinearGradient(-6, -4, 6, 4);
    g.addColorStop(0, '#5ab84a');
    g.addColorStop(0.6, '#2a7a2a');
    g.addColorStop(1, '#1a3a12');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#1a0a06', 0.85);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // the vein and its ribs
    ctx.strokeStyle = rgba('#b8f0a0', 0.6);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(0, -0.8, 6, 0.4);
    for (let k = -4; k <= 4; k += 2) {
      ctx.moveTo(k, -0.3);
      ctx.lineTo(k + 1.5, -2.6);
      ctx.moveTo(k, -0.1);
      ctx.lineTo(k + 1.5, 2.2);
    }
    ctx.stroke();
    // the curl: its tip catching the light
    shine(ctx, -2.6, -2, 1.8, 0.6, 0.5);
    ctx.restore();
  },
});

registerTopping('ovenPortal', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: the oven's mouth in charred bread, an arch of voussoirs, its keystone
    // lifting loose; in its mouth the vortex of burrata and blueberry turning in on its bright eye
    const x0 = C;
    const y0 = C + BACK_DY + 22;
    const r = rng(1919);
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0 - 24, 120, OVEN.violet, 0.36);
    ctx.globalCompositeOperation = 'source-over';
    const R0 = 48;
    const R1 = 72;
    // the mouth: the vortex
    ctx.save();
    ctx.beginPath();
    ctx.arc(x0, y0, R0, Math.PI, 0);
    ctx.lineTo(x0 + R0, y0 + 14);
    ctx.lineTo(x0 - R0, y0 + 14);
    ctx.closePath();
    ctx.fillStyle = '#1a0e2a';
    ctx.fill();
    ctx.clip();
    for (let arm = 0; arm < 4; arm++) {
      const ph = (arm / 4) * TAU;
      for (const [w, col, al] of [[7, '#5a2aa8', 0.6], [3, '#c8a8ff', 0.85], [1.2, '#ffffff', 0.9]] as const) {
        ctx.strokeStyle = rgba(col, al);
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let k = 0; k <= 40; k++) {
          const u = k / 40;
          const rr = R0 * 1.3 * (1 - u) ** 1.2;
          const a = ph + u * 4;
          const x = x0 + Math.cos(a) * rr;
          const y = y0 - 10 + Math.sin(a) * rr * 0.85;
          if (k) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    }
    // blueberries caught in the swirl, burrata's cream
    for (let i = 0; i < 6; i++) {
      const a = r() * TAU;
      const d = 8 + r() * 28;
      ctx.beginPath();
      ctx.arc(x0 + Math.cos(a) * d, y0 - 10 + Math.sin(a) * d * 0.8, 3.4, 0, TAU);
      ctx.fillStyle = '#3a3a8a';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      shine(ctx, x0 + Math.cos(a) * d - 0.8, y0 - 10.8 + Math.sin(a) * d * 0.8, 0.9, 0.5, 0.7);
    }
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0 - 10, 20, '#ffffff', 0.95);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    // the voussoirs, in charred bread
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI + (i / n) * Math.PI + 0.02;
      const a1 = Math.PI + ((i + 1) / n) * Math.PI - 0.02;
      const lift = i === Math.floor(n / 2) ? -5 : 0;
      ctx.beginPath();
      ctx.arc(x0, y0 + lift, R1, a0, a1);
      ctx.arc(x0, y0 + lift, R0, a1, a0, true);
      ctx.closePath();
      const am = (a0 + a1) / 2;
      const lx = x0 + Math.cos(am) * (R0 + R1) * 0.5;
      const ly = y0 + Math.sin(am) * (R0 + R1) * 0.5;
      const tone = shade(OVEN.brick, (r() - 0.5) * 0.35);
      const g = ctx.createRadialGradient(lx - 4, ly - 5, 1, lx, ly, 14);
      g.addColorStop(0, shade(tone, 0.4));
      g.addColorStop(0.6, tone);
      g.addColorStop(1, shade(tone, -0.45));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // the bread's char on the edges
      ctx.fillStyle = rgba(OVEN.soot, 0.4);
      ctx.beginPath();
      ctx.arc(x0, y0 + lift, R0 + 5, a0, a1);
      ctx.arc(x0, y0 + lift, R0, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
    // the jambs
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.rect(s < 0 ? x0 - R1 : x0 + R0, y0, R1 - R0, 14);
      ctx.fillStyle = shade(OVEN.brick, -0.15);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // the vortex's light spilling out over the arch
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#c8a8ff', 0.45);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x0, y0, R0 + 1, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.strokeStyle = rgba(OVEN.brickLit, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x0, y0, R1 - 2, Math.PI * 1.05, Math.PI * 1.45);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  },
});

registerTopping('firebrickCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust laid in courses of firebrick: brick-red blocks with mortar between, soot fanned over the top, the
    // fire's orange catching its inner edge
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    ctx.fillStyle = rgba(OVEN.brick, 0.42);
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    for (const [r0, r1, n, off] of [[0.81, 0.9, 30, 0], [0.9, 1.0, 34, 0.5]] as const) {
      for (let i = 0; i < n; i++) {
        const a0 = ((i + off) / n) * TAU + 0.015;
        const a1 = ((i + 1 + off) / n) * TAU - 0.015;
        ctx.beginPath();
        ctx.arc(C, C, PIZZA_R * r1, a0, a1);
        ctx.arc(C, C, PIZZA_R * r0, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = rgba(shade(OVEN.brick, (rand() - 0.5) * 0.4), 0.45);
        ctx.fill();
        ctx.strokeStyle = rgba('#2a120c', 0.5);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    // soot over the back
    cloud(ctx, C, C - PIZZA_R * 0.9, PIZZA_R * 0.6, OVEN.soot, 0.45);
    ringFlecks(ctx, rand, 90, ['#2a1a14', '#ffb070'], 0.3);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(OVEN.orange, 0.4);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.81, 0, TAU);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ringLight(ctx, OVEN.brickLit, 0.3);
    ctx.restore();
  },
});

// ════════════════════════════ The Very First Slice ════════════════════════════

registerTopping('dawnTomato', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the first sauce, of wild tomatoes crushed by hand: bright and seedy, a few skins in it, warmed from the back of
    // the pie by the dawn as if the sun were coming up behind it
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.35, 6, C, C, R);
    g.addColorStop(0, '#f2502e');
    g.addColorStop(0.6, '#c82a1a');
    g.addColorStop(1, '#6a1208');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // crushed flesh and skins
    for (let i = 0; i < 30; i++) {
      const a = rand() * TAU;
      const d = rand() * R;
      cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 6 + rand() * 12, rand() < 0.5 ? '#ff6a40' : '#8a1a10', 0.25);
    }
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU;
      const d = rand() * R;
      ctx.fillStyle = rgba('#ffd890', 0.6);
      ellipse(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 1.4, 0.8, rand() * TAU);
      ctx.fill();
    }
    // the dawn on it: a warm light from the back
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C, C - R * 0.95, R * 1.1, DAWN.sunDeep, 0.35);
    cloud(ctx, C, C - R * 0.85, R * 0.55, DAWN.sun, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

registerTopping('goldenOil', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the first olive oil, green-gold, drizzled from the back in rays, as the sun's first rays
    const R = PIZZA_R * 0.78;
    ctx.save();
    clipDisc(ctx, R);
    const ox = C;
    const oy = C - R * 0.62;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.18 + (i / 6) * Math.PI * 0.64;
      for (const [w, col, al] of [[8, '#8a7a10', 0.16], [4, '#e8c838', 0.42], [1.4, '#fff4b0', 0.6]] as const) {
        ctx.strokeStyle = rgba(col, al);
        ctx.lineWidth = w;
        ctx.beginPath();
        const len = R * (1.1 + (i % 2) * 0.25);
        for (let k = 0; k <= 16; k++) {
          const u = k / 16;
          const x = ox + Math.cos(a) * len * u + Math.sin(u * 9 + i) * 3;
          const y = oy + Math.sin(a) * len * u;
          if (k) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      // beads where the oil pooled, each catching the light
      for (let k = 1; k <= 3; k++) {
        const len = R * (1.1 + (i % 2) * 0.25) * (0.3 + k * 0.2);
        const bx = ox + Math.cos(a) * len;
        const by = oy + Math.sin(a) * len;
        ctx.beginPath();
        ctx.arc(bx, by, 3.4, 0, TAU);
        ctx.fillStyle = rgba('#d8b020', 0.75);
        ctx.fill();
        shine(ctx, bx - 1, by - 1.2, 1.4, 0.8, 0.8);
      }
    }
    ctx.restore();
  },
});

piece('firstMozzarella', 3.4, {
  count: 6,
  minDist: 38,
  draw(ctx, rand) {
    // fresh cheese torn by hand and melted into the sauce: a wide soft pool, its torn edge running thin into the
    // tomato, a few browned bubbles where the coals caught it, a glint of the dawn on it
    const n = 14;
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const r = 6.4 + (rand() - 0.5) * 3.4;
      pts.push([Math.cos(a) * r * 1.15, Math.sin(a) * r * 0.78]);
    }
    const path = () => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        const [px, py] = pts[(i + n - 1) % n];
        if (i) ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        else ctx.moveTo((pts[n - 1][0] + x) / 2, (pts[n - 1][1] + y) / 2);
      });
      ctx.closePath();
    };
    // the thin melt round it, then the pool
    ctx.save();
    ctx.scale(1.14, 1.14);
    path();
    ctx.fillStyle = rgba('#ffe8c8', 0.45);
    ctx.fill();
    ctx.restore();
    path();
    drop(ctx, 0.18, 0.8, 1.2);
    const g = ctx.createRadialGradient(-2.4, -2, 0.5, 0, 0, 8);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, DAWN.cheese);
    g.addColorStop(1, '#f0d8a8');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#c8946a', 0.55);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // browned bubbles
    for (let k = 0; k < 3; k++) {
      const bx = (rand() - 0.5) * 8;
      const by = (rand() - 0.3) * 4;
      cloud(ctx, bx, by, 2.4, '#c8823a', 0.5);
      ellipse(ctx, bx, by, 0.9, 0.6);
      ctx.fillStyle = rgba('#8a4a1a', 0.55);
      ctx.fill();
    }
    shine(ctx, -3, -2.2, 2.6, 1, 0.75);
  },
});

piece('firstBasil', 3.0, {
  count: 5,
  minDist: 32,
  draw(ctx, rand) {
    // a sprig of wild basil, two leaves on a stalk, glossy and fresh
    for (const [dx, dy, rot, s] of [[-2.4, -1, -0.5 + rand() * 0.2, 1], [2.6, 1.2, 0.6 + rand() * 0.2, 0.85]] as const) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.moveTo(-5.5, 0);
      ctx.bezierCurveTo(-3, -4.6, 3.5, -4.2, 5.5, 0);
      ctx.bezierCurveTo(3.5, 4, -3, 3.6, -5.5, 0);
      drop(ctx, 0.28, 0.9, 1.3);
      const g = ctx.createLinearGradient(-5, -4, 5, 4);
      g.addColorStop(0, '#7ad86a');
      g.addColorStop(0.55, DAWN.basil);
      g.addColorStop(1, '#145a14');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.strokeStyle = rgba('#c8ffb0', 0.6);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.quadraticCurveTo(0, -0.6, 5, 0);
      ctx.stroke();
      shine(ctx, -1.6, -1.6, 1.8, 0.6, 0.55);
      ctx.restore();
    }
  },
});

registerTopping('firstCut', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: the very first slice, cut and lifted a hair, its two cuts glowing gold
    // as if the dawn came through them, and behind it the first sun rising: a round of golden dough, puffed and
    // blistered, its edge lit, soft rays fanning off it inside the rim; a wisp of steam off the slice
    const half = 0.3;
    const a0 = -Math.PI / 2 - half;
    const a1 = -Math.PI / 2 + half;
    const R = PIZZA_R * 0.8;
    const r0 = PIZZA_R * 0.22;
    const wedge = () => {
      ctx.beginPath();
      ctx.moveTo(C + Math.cos(a0) * r0, C + Math.sin(a0) * r0);
      ctx.arc(C, C, R, a0, a1);
      ctx.lineTo(C + Math.cos(a1) * r0, C + Math.sin(a1) * r0);
      ctx.arc(C, C, r0, a1, a0, true);
      ctx.closePath();
    };
    // the slice's own warmth
    ctx.save();
    wedge();
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C, C - PIZZA_R * 0.55, PIZZA_R * 0.6, DAWN.sun, 0.32);
    ctx.restore();
    // the sun: soft tapered rays first (clipped inside the rim), then its disc of dough
    const sx = C;
    const sy = C - PIZZA_R * 0.58;
    const sr = 24;
    ctx.save();
    clipDisc(ctx, R);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.13;
      const len = sr + 22 + (i % 2) * 14;
      const w = 0.12;
      const g = ctx.createRadialGradient(sx, sy, sr * 0.8, sx, sy, len);
      g.addColorStop(0, rgba(DAWN.sun, 0.75));
      g.addColorStop(1, rgba(DAWN.sun, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a - w) * sr * 0.9, sy + Math.sin(a - w) * sr * 0.9);
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      ctx.lineTo(sx + Math.cos(a + w) * sr * 0.9, sy + Math.sin(a + w) * sr * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    cloud(ctx, sx, sy, sr * 2.6, DAWN.sun, 0.4);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(sx + 1.6, sy + 2.6, sr, 0, TAU);
    ctx.fillStyle = rgba('#3a1006', 0.3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TAU);
    const dg = ctx.createRadialGradient(sx - 8, sy - 9, 2, sx, sy, sr);
    dg.addColorStop(0, '#fff2b8');
    dg.addColorStop(0.55, '#f6c35a');
    dg.addColorStop(1, '#c8782a');
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // its blisters and the char where the coals kissed it
    const r = rng(1777);
    for (let k = 0; k < 9; k++) {
      const a = r() * TAU;
      const d = r() * sr * 0.75;
      cloud(ctx, sx + Math.cos(a) * d, sy + Math.sin(a) * d, 4 + r() * 3, '#b8641a', 0.45);
      ctx.fillStyle = rgba('#4a1e08', 0.6);
      ellipse(ctx, sx + Math.cos(a) * d, sy + Math.sin(a) * d, 1.2 + r() * 1.2, 0.9, r() * TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.arc(sx, sy, sr - 2, Math.PI * 1.05, Math.PI * 1.6);
    ctx.strokeStyle = rgba(DAWN.pale, 0.8);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    shine(ctx, sx - 9, sy - 10, 6, 3, 0.55);
    // the cuts, glowing and tapering to the crust's inner edge
    ctx.globalCompositeOperation = 'lighter';
    for (const a of [a0, a1]) {
      for (const [w, col, al] of [[8, DAWN.sunDeep, 0.25], [3.4, DAWN.sun, 0.65], [1.2, DAWN.pale, 0.9]] as const) {
        const g = ctx.createLinearGradient(C + Math.cos(a) * r0, C + Math.sin(a) * r0, C + Math.cos(a) * R, C + Math.sin(a) * R);
        g.addColorStop(0, rgba(col, al * 0.3));
        g.addColorStop(0.6, rgba(col, al));
        g.addColorStop(1, rgba(col, al * 0.2));
        ctx.strokeStyle = g;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
        ctx.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R);
        ctx.stroke();
      }
    }
    // the steam off the slice
    for (let i = 0; i < 3; i++) {
      const x = C - 16 + i * 16;
      const y = C - PIZZA_R * 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 8, y - 10, x + 8, y - 18, x, y - 28);
      ctx.strokeStyle = rgba('#fff8ea', 0.26);
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  },
});

registerTopping('dawnCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a hand-stretched crust, puffed and uneven, charred in leopard spots from the first oven's coals, flecked with
    // grain ground on the quern and a little ash; the dawn warm along its back
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    for (let i = 0; i < 46; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.83 + rand() * 0.15);
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      const s = 1.6 + rand() * 3.6;
      // a leopard spot: a dark core, a browned halo
      cloud(ctx, x, y, s * 2.2, '#7a3a10', 0.35);
      ctx.fillStyle = rgba('#2a1206', 0.75);
      ellipse(ctx, x, y, s, s * (0.6 + rand() * 0.5), rand() * TAU);
      ctx.fill();
    }
    ringFlecks(ctx, rand, 140, ['#f8e8c0', '#c8a870', '#5a4a40'], 0.35);
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C, C - PIZZA_R * 0.92, PIZZA_R * 0.5, DAWN.sun, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ringLight(ctx, DAWN.pale, 0.35);
    ctx.restore();
  },
});
