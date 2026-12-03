// Toppings for batch 11's Legendaries (src/content/pizzas/legendaries/act6.ts: The Séance; the Saffron Crown, a
// Legendary topping, src/content/toppings/damage.ts), drawn as the game's centrepieces (one light from the top left, a
// dark ink line weighted on the shadow side):
// - The Séance (the Crypt under the Haunted Pizzeria, a séance at its table by candlelight): over a squid-ink base, a
//   sauce of black garlic and beetroot, dark as the table, pooled with the warm light of the candles round it and
//   spotted with their wax; mozzarella pulled into ghosts, translucent and green-white, their tails trailing; cloves of
//   roasted garlic standing like candle stubs, each with its own flame; basil with a spirit's pale glow at its edge; at
//   the back the planchette, carved of crust, its brass-rimmed lens alight; a crust burned with the talking board's
//   letters, YES and NO, a sun and a moon.
// - The Saffron Crown: laid on the pie it crowns (src/game/pizzaAlive.ts draws it over that pie, cut to its slices),
//   and on its peel: a glaze of saffron oil, gold, pooled across the pie; threads of saffron fanned in a ring round it
//   like a crown's points, each crimson and flared gold at its tip; crocus petals between; a few flecks of gold.
//
// Piece toppings draw one piece centred at the origin, already placed and turned by the caller. Overlays (count 1)
// reset the transform and paint across the 400×400 top. Every topping is wrapped in save/restore by the caller.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { registerTopping } from '../../art/registry';
import { type Ctx, ellipse, rgba, rng } from '../../art/util';
import { SAFFRON, SEANCE, paintCrocus, paintPlanchette, paintThread } from '../../art/perkPropsLegend11';
import type { ToppingArt } from '../../data/toppingArt';

const C = PIZZA_SIZE / 2;
const TAU = Math.PI * 2;
const INK = '#1c1418';
/** The centrepiece sits at the back of the pie, clear of its face. */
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

function cloud(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.5, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ════════════════════════════ The Séance ════════════════════════════

registerTopping('candleSauce', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // black garlic and beetroot over the ink: plum-dark, glossy, the candles' warm light pooled on it from round the
    // table and their wax dripped on it in pale spots
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    ctx.globalAlpha = 0.85;
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.35, 8, C, C, R);
    g.addColorStop(0, '#5a2440');
    g.addColorStop(0.6, SEANCE.plum);
    g.addColorStop(1, '#140a14');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    ctx.globalAlpha = 1;
    // the sauce's swirls, spread with the back of a spoon
    for (let i = 0; i < 14; i++) {
      const a = rand() * TAU;
      const d = rand() * R * 0.8;
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 10 + rand() * 26, a, a + 1.4 + rand());
      ctx.strokeStyle = rgba(rand() < 0.5 ? '#7a2a4a' : '#0e060c', 0.35);
      ctx.lineWidth = 2 + rand() * 3;
      ctx.stroke();
    }
    // the candles' light pooled warm round the rim (four candles round the table), and a cold green from the middle
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.7;
      cloud(ctx, C + Math.cos(a) * R * 0.78, C + Math.sin(a) * R * 0.78, R * 0.5, SEANCE.candleDeep, 0.22);
    }
    cloud(ctx, C, C - R * 0.2, R * 0.55, SEANCE.ectoDeep, 0.16);
    ctx.globalCompositeOperation = 'source-over';
    // drips of candle wax, pale and pooled
    for (let i = 0; i < 9; i++) {
      const a = rand() * TAU;
      const d = R * (0.25 + rand() * 0.65);
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      const s = 2.2 + rand() * 3;
      ctx.beginPath();
      ctx.ellipse(x, y, s * 1.3, s, rand() * TAU, 0, TAU);
      drop(ctx, 0.3, 0.8, 1.2);
      ctx.fillStyle = rgba('#f6eed8', 0.9);
      ctx.fill();
      ctx.strokeStyle = rgba('#8a7a5a', 0.6);
      ctx.lineWidth = 0.7;
      ctx.stroke();
      shine(ctx, x - s * 0.3, y - s * 0.3, s * 0.4, s * 0.22, 0.7);
    }
    // its gloss, lit from the top left
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C - R * 0.35, C - R * 0.42, R * 0.4, '#ffb8d8', 0.12);
    ctx.restore();
  },
});

piece('ectoMozzarella', 3.2, {
  count: 8,
  minDist: 40,
  draw(ctx, rand) {
    // mozzarella pulled into a little ghost: a soft round head, its tail trailing off and fading, green-white and
    // translucent, two dimples where its eyes are
    const tail = (rand() - 0.5) * 0.8;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, 11, SEANCE.ecto, 0.22);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-4.6, -1);
    ctx.bezierCurveTo(-5.2, -7, 5.2, -7, 4.6, -1);
    ctx.bezierCurveTo(4.4, 3, 2.4 + tail * 4, 6, 3 + tail * 6, 10);
    ctx.bezierCurveTo(0 + tail * 4, 8.6, -1.6 + tail * 3, 7, -3 + tail * 2, 8.6);
    ctx.bezierCurveTo(-3.6, 5, -4.6, 2.4, -4.6, -1);
    ctx.closePath();
    drop(ctx, 0.22, 0.8, 1.4);
    const g = ctx.createLinearGradient(0, -6, 0, 10);
    g.addColorStop(0, 'rgba(250,255,250,0.97)');
    g.addColorStop(0.55, 'rgba(214,255,232,0.85)');
    g.addColorStop(1, 'rgba(150,240,200,0.35)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba(SEANCE.ectoDeep, 0.55);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // its pull lines, and the eyes pressed into it
    ctx.strokeStyle = rgba('#ffffff', 0.6);
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-2, 2);
    ctx.quadraticCurveTo(0, 5, 1 + tail * 3, 7.5);
    ctx.stroke();
    ctx.fillStyle = rgba('#1a3a2e', 0.55);
    ellipse(ctx, -1.6, -2.2, 0.8, 1.2, 0);
    ctx.fill();
    ellipse(ctx, 1.6, -2.2, 0.8, 1.2, 0);
    ctx.fill();
    shine(ctx, -2, -4.4, 1.6, 0.7, 0.8);
  },
});

piece('wickGarlic', 3.3, {
  count: 5,
  minDist: 44,
  draw(ctx, rand) {
    // a clove of roasted garlic stood on end like a candle stub: its papery skin peeled back, the clove gold-brown and
    // soft, a drip of its own oil down its side, and a little flame at its tip
    const h = 9 + rand() * 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, -h - 3, 9, SEANCE.candleDeep, 0.35);
    ctx.restore();
    // the clove
    ctx.beginPath();
    ctx.moveTo(-3.4, 2);
    ctx.bezierCurveTo(-4, -h * 0.5, -2.4, -h, 0, -h);
    ctx.bezierCurveTo(2.4, -h, 4, -h * 0.5, 3.4, 2);
    ctx.quadraticCurveTo(0, 3.4, -3.4, 2);
    ctx.closePath();
    drop(ctx, 0.3, 1, 1.4);
    const g = ctx.createLinearGradient(-4, -h, 4, 2);
    g.addColorStop(0, '#fff0c0');
    g.addColorStop(0.5, '#e0a860');
    g.addColorStop(1, '#8a5420');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // the peeled skin at its foot
    ctx.beginPath();
    ctx.moveTo(-4.6, 2.2);
    ctx.quadraticCurveTo(-5.6, -1.6, -3.6, -3);
    ctx.quadraticCurveTo(-3, 0, -1.6, 2.8);
    ctx.closePath();
    ctx.fillStyle = rgba('#f6ecd8', 0.9);
    ctx.fill();
    ctx.strokeStyle = rgba('#8a7a6a', 0.7);
    ctx.lineWidth = 0.4;
    ctx.stroke();
    // a drip down its side
    ctx.strokeStyle = rgba('#fff6d0', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(1.6, -h + 1.4);
    ctx.quadraticCurveTo(2.6, -h * 0.5, 2, -h * 0.2);
    ctx.stroke();
    shine(ctx, -1.2, -h * 0.65, 0.9, 2, 0.6, 0);
    // the wick and its flame
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(0.3, -h - 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.3, -h - 8);
    ctx.bezierCurveTo(2, -h - 4.4, 1.8, -h - 1.6, 0.3, -h - 1.2);
    ctx.bezierCurveTo(-1.2, -h - 1.6, -1.4, -h - 4.4, 0.3, -h - 8);
    const fg = ctx.createLinearGradient(0, -h - 8, 0, -h - 1);
    fg.addColorStop(0, SEANCE.candleDeep);
    fg.addColorStop(0.5, SEANCE.candle);
    fg.addColorStop(1, '#fffbe8');
    ctx.fillStyle = fg;
    ctx.fill();
  },
});

piece('spiritBasil', 3.0, {
  count: 6,
  minDist: 34,
  draw(ctx, rand) {
    // a basil leaf, deep green and glossy, its edge lit with a spirit's pale green glow as if something passed over it
    ctx.rotate((rand() - 0.5) * 0.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, 9, SEANCE.ecto, 0.18);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.bezierCurveTo(-3, -4.8, 3.8, -4.4, 6, 0);
    ctx.bezierCurveTo(3.8, 4.2, -3, 3.8, -6, 0);
    drop(ctx, 0.3, 0.9, 1.3);
    const g = ctx.createLinearGradient(-5, -4, 5, 4);
    g.addColorStop(0, '#4ab85a');
    g.addColorStop(0.55, '#1e6a2a');
    g.addColorStop(1, '#0a3010');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba(SEANCE.ecto, 0.85);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.strokeStyle = rgba('#b8ffd0', 0.55);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-5.4, 0);
    ctx.quadraticCurveTo(0, -0.7, 5.4, 0);
    ctx.stroke();
    for (const s of [-1, 1]) {
      for (const u of [-2.4, 0, 2.4]) {
        ctx.beginPath();
        ctx.moveTo(u, -0.3 * s);
        ctx.lineTo(u + 1.6, -2.4 * s);
        ctx.stroke();
      }
    }
    shine(ctx, -1.8, -1.6, 1.8, 0.6, 0.55);
  },
});

registerTopping('planchette', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: the planchette, as if carved of the crust's own walnut-dark bread, its
    // lens alight with the spirit's green; a ring of candlelight under it
    const x = C;
    const y = C + BACK_DY + 4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x, y, 66, SEANCE.ecto, 0.18);
    cloud(ctx, x, y + 10, 50, SEANCE.candleDeep, 0.14);
    ctx.restore();
    paintPlanchette(ctx, x, y, 92, 1);
  },
});

registerTopping('ouijaCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust, dark-baked, burned with the talking board's letters round it, YES at the right and NO at the left,
    // a sun at the back and a moon at the front; the candlelight warm along its top left
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.83 + rand() * 0.15);
      cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 5 + rand() * 7, '#3a1a08', 0.25);
    }
    // the letters, scorched into it
    ctx.font = `bold ${Math.round(PIZZA_R * 0.085)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const n = 30;
    let li = 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - Math.PI / 2;
      const rr = PIZZA_R * 0.9;
      ctx.save();
      ctx.translate(C + Math.cos(a) * rr, C + Math.sin(a) * rr);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = rgba('#2a1206', 0.78);
      if (i === 0 || i === 15) {
        ctx.beginPath();
        ctx.arc(0, 0, PIZZA_R * 0.03, 0, TAU);
        if (i === 15) ctx.arc(PIZZA_R * 0.015, -PIZZA_R * 0.008, PIZZA_R * 0.026, 0, TAU, true);
        ctx.fill('evenodd');
      } else ctx.fillText(i === 7 ? 'YES' : i === 22 ? 'NO' : letters[li++ % 26], 0, 0);
      ctx.restore();
    }
    // the warm candlelight along its back and its shade at the front
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(SEANCE.candle, 0.32);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.93, Math.PI * 1.02, Math.PI * 1.52);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgba('#1a0a06', 0.28);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 0.05, Math.PI * 0.55);
    ctx.stroke();
    ctx.restore();
  },
});

// ════════════════════════════ The Saffron Crown ════════════════════════════

/** Paint the Saffron Crown across a 400×400 pie top (the crowned pie's layer, and its peel's pie). */
export function paintSaffronCrown(ctx: Ctx, seed = 4242): void {
  const r = rng(seed);
  const R = PIZZA_R * 0.8;
  ctx.save();
  // a glaze of saffron oil, gold, in pools across the pie (lighter at the top left)
  ctx.save();
  clipDisc(ctx, R);
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = r() * R * 0.75;
    cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 24 + r() * 26, SAFFRON.gold, 0.3);
  }
  ctx.globalCompositeOperation = 'lighter';
  cloud(ctx, C - R * 0.35, C - R * 0.4, R * 0.45, SAFFRON.goldLit, 0.12);
  ctx.restore();
  // the band of the crown: a ring of gold beads (saffron butter, piped) round the pie's middle, lit from the top left
  const band = R * 0.5;
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * TAU;
    const x = C + Math.cos(a) * band;
    const y = C + Math.sin(a) * band;
    ctx.beginPath();
    ctx.arc(x + 0.6, y + 1, 3.6, 0, TAU);
    ctx.fillStyle = rgba('#3a1606', 0.35);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, TAU);
    const g = ctx.createRadialGradient(x - 1, y - 1.2, 0.3, x, y, 3.6);
    g.addColorStop(0, SAFFRON.goldLit);
    g.addColorStop(0.6, SAFFRON.gold);
    g.addColorStop(1, SAFFRON.goldDeep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = rgba(INK, 0.7);
    ctx.stroke();
  }
  // its points: sheaves of saffron threads standing out from the band, each fanned like a crown's point, the front
  // ones shorter (the crown seen from above, leaning back)
  const sheaves = 8;
  for (let i = 0; i < sheaves; i++) {
    const a = (i / sheaves) * TAU + 0.2;
    const x = C + Math.cos(a) * band;
    const y = C + Math.sin(a) * band;
    cloud(ctx, x, y, 16, SAFFRON.gold, 0.4);
    const L0 = 40 + 10 * Math.max(0, -Math.sin(a));
    for (let k = 0; k < 7; k++) {
      const fan = a + (k - 3) * 0.11 + (r() - 0.5) * 0.05;
      const L = L0 - Math.abs(k - 3) * 4 + r() * 4;
      paintThread(ctx, x, y, x + Math.cos(fan) * L, y + Math.sin(fan) * L, 7, (r() - 0.5) * 0.22);
    }
    // a gold bead at the sheaf's foot, gathering it
    ctx.beginPath();
    ctx.arc(x, y, 4.6, 0, TAU);
    ctx.fillStyle = SAFFRON.gold;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    shine(ctx, x - 1.4, y - 1.6, 1.6, 0.9, 0.8);
  }
  // crocus flowers inside the crown, and a few loose threads
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.6;
    paintCrocus(ctx, C + Math.cos(a) * R * 0.27, C + Math.sin(a) * R * 0.27, 50, a);
  }
  for (let i = 0; i < 8; i++) {
    const a = r() * TAU;
    const d = R * (0.1 + r() * 0.3);
    const x = C + Math.cos(a) * d;
    const y = C + Math.sin(a) * d;
    const t = r() * TAU;
    paintThread(ctx, x, y, x + Math.cos(t) * 16, y + Math.sin(t) * 16, 4, (r() - 0.5) * 0.4);
  }
  // flecks of gold
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 30; i++) {
    const a = r() * TAU;
    const d = r() * R;
    const x = C + Math.cos(a) * d;
    const y = C + Math.sin(a) * d;
    ctx.fillStyle = rgba(i % 3 ? SAFFRON.goldLit : '#ffffff', 0.6 + r() * 0.3);
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + r() * 1.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

registerTopping('saffronCrown', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    paintSaffronCrown(ctx);
  },
});
