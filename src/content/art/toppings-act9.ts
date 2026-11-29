// Toppings for the pizza plan's Act 9 Legendaries (src/content/pizzas/legendaries/act9.ts), drawn as the game's
// centrepieces in the Greek act's look (warm Aegean light from the top left, marble, bronze and the palace's ochre
// and red, a dark ink line weighted on the shadow side):
// - Gorgon's Last Look (Medusa, the Labyrinth's heart): a base of ricotta and pecorino cream marbled with pesto, as
//   the marble of her temple, a few fine cracks in it; serpents of glossy green friggitelli chillies coiled across it,
//   blistered, their eyes peppercorns lit green, red pepper tongues; shards of aged pecorino broken like a statue's
//   pieces, gritty and pale; halved green olives, a slit of pimento in each like a serpent's eye; at the back her
//   gorgoneion, her face in saffron polenta with her hair of courgette snakes and her eyes lit; a crust turned to
//   grey stone, moss green in its cracks.
// - Ariadne's Thread (the Labyrinth): the Cretan labyrinth itself piped in ricotta over the tomato, its walls raised
//   and lit; through it the golden thread of saffron oil, from the outer gate to the heart; folds of bresaola, the
//   Minotaur's bull, dark red with the white of its fat; halved figs of Crete, honey glossing their seeds; at the
//   back Ariadne's clew of golden spaghetti, crisp, its end leading into the maze; a crust stamped with the Greek key,
//   the palace's red and gold.
// - Triple Crown (Tartarus): a smoked black-garlic and 'nduja base, ember-dark, smoke curling over it; roast red
//   chillies glowing like embers; Cerberus's chain in rings of charred red onion, linked; Persephone's pomegranate
//   seeds; at the back three little crowns of roast yellow pepper, a jewel in each lit in its head's colour (fire,
//   ice, poison); a crust charred to obsidian, embers glowing in its cracks and sulphur in its pores.
//
// Piece toppings draw one piece centred at the origin, already placed and turned by the caller. Overlays (count 1)
// reset the transform and paint across the 400×400 top. Every topping is wrapped in save/restore by the caller.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { registerTopping } from '../../art/registry';
import { type Ctx, ellipse, mix, rgba, rng, shade } from '../../art/util';
import { GORGON, HEADS, HOUND, THREAD, drawSnake, drawThreadClew, paintGorgon, snakePts } from '../../art/perkPropsLegend9';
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

/** A wandering line from (x, y) heading a, n steps of len, turning a little each (a vein, a crack). */
function wander(ctx: Ctx, rand: () => number, x: number, y: number, a: number, n: number, len: number, turn: number): [number, number][] {
  const pts: [number, number][] = [[x, y]];
  for (let i = 0; i < n; i++) {
    a += (rand() - 0.5) * turn;
    x += Math.cos(a) * len;
    y += Math.sin(a) * len;
    pts.push([x, y]);
  }
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  return pts;
}

// ════════════════════════════ Gorgon's Last Look ════════════════════════════

registerTopping('templeMarble', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // ricotta and pecorino cream, smoothed like polished marble, marbled through with pesto in green-grey veins; a
    // few fine cracks in it, as in her temple's floor; cool light from the top left
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.35, C - R * 0.4, 6, C, C, R);
    g.addColorStop(0, '#f4f2e4');
    g.addColorStop(0.6, '#d8dcc4');
    g.addColorStop(1, '#9aa48a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the marbling: soft wide clouds of pesto, then fine dark veins through them
    for (let i = 0; i < 9; i++) {
      const a = rand() * TAU;
      const d = rand() * R * 0.8;
      cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 30 + rand() * 30, '#5a8a3a', 0.32);
    }
    for (let i = 0; i < 9; i++) {
      const a0 = rand() * TAU;
      const x = C + Math.cos(a0) * R * (0.2 + rand() * 0.8);
      const y = C + Math.sin(a0) * R * (0.2 + rand() * 0.8);
      const dir = rand() * TAU;
      for (const [w, col, al] of [[6, '#4e7a34', 0.35], [2.2, '#2e5a1a', 0.75], [0.8, '#14280c', 0.85]] as const) {
        const r2 = rng(Math.floor(a0 * 1000));
        wander(ctx, r2, x, y, dir, 14, 9, 0.9);
        ctx.strokeStyle = rgba(col, al);
        ctx.lineWidth = w;
        ctx.stroke();
      }
    }
    // the polish: a broad sheen and flecks of pecorino
    for (let i = 0; i < 70; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      ctx.fillStyle = rgba(rand() < 0.5 ? '#ffffff' : '#d8d0b8', 0.5 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.6 + rand() * 1.2, 0, TAU);
      ctx.fill();
    }
    // fine cracks, dark in the break with a lit lip
    for (let i = 0; i < 3; i++) {
      const a = rand() * TAU;
      const x = C + Math.cos(a) * R * 0.95;
      const y = C + Math.sin(a) * R * 0.95;
      const r2 = rng(17 + i * 31);
      wander(ctx, r2, x, y, a + Math.PI + (rand() - 0.5) * 0.6, 7, 8, 1.1);
      ctx.strokeStyle = rgba('#ffffff', 0.7);
      ctx.lineWidth = 2;
      ctx.stroke();
      const r3 = rng(17 + i * 31);
      wander(ctx, r3, x + 0.8, y + 0.8, a + Math.PI + (rand() - 0.5) * 0.6, 7, 8, 1.1);
      ctx.strokeStyle = rgba('#4a4436', 0.8);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const s = ctx.createLinearGradient(C - R, C - R, C + R, C + R);
    s.addColorStop(0, 'rgba(255,255,255,0.18)');
    s.addColorStop(0.5, 'rgba(80,90,60,0)');
    s.addColorStop(1, 'rgba(60,70,40,0.22)');
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    ctx.restore();
  },
});

piece('chilliSerpents', 2.8, {
  count: 3,
  minDist: 44,
  draw(ctx, rand) {
    // a serpent of glossy green friggitello chilli, coiled in an S: blistered from the oven, a char spot or two, its
    // head a peppercorn-eyed wedge lit green, a red pepper tongue flicking
    const pts = snakePts(-14, 0, (rand() - 0.5) * 0.4, 30, 14, 5.5, rand() * 6, (rand() < 0.5 ? -1 : 1) * 0.5);
    ctx.save();
    ctx.translate(1.2, 1.8);
    ctx.globalAlpha = 0.3;
    drawSnake(ctx, pts, 5.6, rand, '#0a0610', 0);
    ctx.restore();
    drawSnake(ctx, pts, 5.6, rand, '#4c9a2a');
    // blisters and char along it
    for (let i = 2; i < pts.length - 2; i += 2) {
      const [x, y] = pts[i];
      if (rand() < 0.35) {
        ctx.fillStyle = rgba('#2a2a10', 0.6);
        ellipse(ctx, x + (rand() - 0.5) * 2, y + (rand() - 0.5) * 2, 1.4 + rand(), 0.9, rand() * TAU);
        ctx.fill();
      } else {
        shine(ctx, x - 1, y - 1.3, 1.5, 0.6, 0.55);
      }
    }
  },
});

piece('statueShards', 2.4, {
  count: 5,
  minDist: 32,
  draw(ctx, rand) {
    // a shard of aged pecorino broken like a piece of a statue: an angular chunk, its top face lit, its broken sides
    // in shadow, gritty with crystals; now and then a carved line on it (a fold of a robe, a curl of hair)
    const n = 5 + Math.floor(rand() * 2);
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (rand() - 0.5) * 0.5;
      const r = 5.5 + rand() * 3;
      pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.8]);
    }
    const path = () => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    };
    path();
    drop(ctx, 0.35, 1.2, 1.8);
    const g = ctx.createLinearGradient(-6, -6, 6, 6);
    g.addColorStop(0, '#fbf4e0');
    g.addColorStop(0.55, '#e2d6b4');
    g.addColorStop(1, '#a89a78');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // its broken facets: the far half shaded
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = rgba('#6a5e40', 0.3);
    ctx.beginPath();
    ctx.moveTo(-8, 3);
    ctx.lineTo(8, -2);
    ctx.lineTo(8, 8);
    ctx.lineTo(-8, 8);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = rgba(rand() < 0.5 ? '#ffffff' : '#8a7c58', 0.6);
      ctx.beginPath();
      ctx.arc((rand() - 0.5) * 12, (rand() - 0.5) * 10, 0.4 + rand() * 0.6, 0, TAU);
      ctx.fill();
    }
    if (rand() < 0.6) {
      ctx.strokeStyle = rgba('#7a6c48', 0.8);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(-1, -1, 3.4, 3.6, 5.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(1, 1, 2.2, 3.6, 5.6);
      ctx.stroke();
    }
    ctx.restore();
    shine(ctx, -2.5, -2.5, 2, 0.8, 0.5);
  },
});

piece('gorgonOlives', 2.0, {
  count: 7,
  minDist: 28,
  draw(ctx) {
    // a halved green olive, glossy, its pimento cut to a serpent's slit: an eye looking back, a faint green glare
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, 9, GORGON.glare, 0.22);
    ctx.globalCompositeOperation = 'source-over';
    ellipse(ctx, 0, 0, 5.6, 4.4);
    drop(ctx, 0.35, 1, 1.4);
    const g = ctx.createRadialGradient(-1.8, -1.6, 0.5, 0, 0, 6);
    g.addColorStop(0, '#c8d870');
    g.addColorStop(0.6, '#7a9a2a');
    g.addColorStop(1, '#3a5214');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // the cut face's paler flesh round the slit
    ellipse(ctx, 0, 0, 3.6, 2.8);
    ctx.fillStyle = '#d8e0a0';
    ctx.fill();
    ellipse(ctx, 0, 0, 0.9, 2.6);
    ctx.fillStyle = '#c8281e';
    ctx.fill();
    ellipse(ctx, 0, 0, 0.35, 2.2);
    ctx.fillStyle = '#2a0808';
    ctx.fill();
    shine(ctx, -2.4, -2, 1.5, 0.6, 0.7);
  },
});

registerTopping('gorgoneion', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: her gorgoneion, her face pressed in saffron polenta (golden, lit and
    // shaded), her hair of courgette snakes, her eyes lit with the glare
    const x0 = C;
    const y0 = C + BACK_DY;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, 90, GORGON.glare, 0.25);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(x0 + 3, y0 + 6, 72, 0, TAU);
    ctx.fillStyle = rgba('#0a0610', 0.22);
    ctx.fill();
    paintGorgon(ctx, x0, y0, 215, rng(907), { lit: '#ffe08a', mid: '#e8a830', deep: '#8a5a10', rim: false });
  },
});

registerTopping('petrifiedCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust turned to grey stone: a stone wash over it, gritty, cracked across, moss green deep in the cracks, a
    // cool light along its top left
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    ctx.fillStyle = rgba(GORGON.stone, 0.55);
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    for (let i = 0; i < 260; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.8 + rand() * 0.2);
      ctx.fillStyle = rgba(rand() < 0.5 ? GORGON.stoneLit : GORGON.stoneDeep, 0.4 + rand() * 0.3);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.6 + rand() * 1.2, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + rand() * 0.3;
      const x = C + Math.cos(a) * PIZZA_R * 0.99;
      const y = C + Math.sin(a) * PIZZA_R * 0.99;
      const pts = wander(ctx, rng(300 + i), x, y, a + Math.PI, 4, PIZZA_R * 0.05, 1.2);
      ctx.strokeStyle = rgba('#2a2620', 0.85);
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.strokeStyle = rgba(GORGON.green, 0.5);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffffff', 0.25);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

// ════════════════════════════ Ariadne's Thread ════════════════════════════

/** The labyrinth's walls: rings from the outer gate in (radius as a share of the sauce's), each with its gate's
 *  angle; and the short walls between rings that turn the path back. Fixed, so the thread can follow it. */
const MAZE = {
  rings: [0.95, 0.83, 0.71, 0.59, 0.47, 0.35, 0.23],
  gates: [Math.PI * 0.5, Math.PI * 1.5, Math.PI * 0.85, Math.PI * 1.85, Math.PI * 0.2, Math.PI * 1.2, Math.PI * 0.6],
  gate: 0.32,
  spokes: [[0, Math.PI * 1.1], [1, Math.PI * 0.2], [2, Math.PI * 1.35], [3, Math.PI * 0.55], [4, Math.PI * 1.7], [5, Math.PI * 0.05]] as const,
};

registerTopping('labyrinthSauce', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the Cretan labyrinth piped in ricotta over the tomato: seven walls round, each with its gate, short walls between
    // them turning the path back; each wall raised, lit on top, its shadow cast down to the bottom right
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    // the paths between the walls, a little darker (the sauce pooled)
    for (let i = 0; i < MAZE.rings.length - 1; i++) {
      ctx.beginPath();
      ctx.arc(C, C, R * (MAZE.rings[i] + MAZE.rings[i + 1]) * 0.5, 0, TAU);
      ctx.strokeStyle = rgba('#7a1208', 0.18);
      ctx.lineWidth = R * 0.08;
      ctx.stroke();
    }
    const wall = (draw: () => void) => {
      for (const [dx, dy, lw, col] of [[2.2, 3, 7, rgba('#3a0604', 0.38)], [0, 0, 6.4, '#e8dcc0'], [-0.8, -1, 2.6, '#fffaf0']] as const) {
        ctx.save();
        ctx.translate(dx, dy);
        draw();
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.restore();
      }
    };
    MAZE.rings.forEach((rr, i) => {
      const g = MAZE.gates[i];
      wall(() => {
        ctx.beginPath();
        ctx.arc(C, C, R * rr, g + MAZE.gate / 2, g - MAZE.gate / 2 + TAU);
      });
    });
    for (const [i, a] of MAZE.spokes) {
      wall(() => {
        ctx.beginPath();
        ctx.moveTo(C + Math.cos(a) * R * MAZE.rings[i], C + Math.sin(a) * R * MAZE.rings[i]);
        ctx.lineTo(C + Math.cos(a) * R * MAZE.rings[i + 1], C + Math.sin(a) * R * MAZE.rings[i + 1]);
      });
    }
    // the ricotta's grain on the walls, and flecks of oregano in the paths
    for (let i = 0; i < 80; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      ctx.fillStyle = rand() < 0.6 ? rgba('#3a5a1a', 0.6) : rgba('#ffffff', 0.5);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.6 + rand() * 0.8, 0, TAU);
      ctx.fill();
    }
    // the heart of the maze: a small dark pool of reduced sauce
    cloud(ctx, C, C, R * 0.18, '#4a0804', 0.5);
    ctx.restore();
  },
});

/** The thread's way through the maze: from outside the outer gate, round each ring's path to the next gate in. */
function threadPath(R: number): [number, number][] {
  const pts: [number, number][] = [];
  const at = (a: number, r: number) => pts.push([C + Math.cos(a) * R * r, C + Math.sin(a) * R * r]);
  let a = MAZE.gates[0];
  at(a, 1.08);
  for (let i = 0; i < MAZE.rings.length; i++) {
    const inner = i + 1 < MAZE.rings.length ? MAZE.rings[i + 1] : 0;
    const mid = (MAZE.rings[i] + inner) * 0.5;
    at(a, MAZE.rings[i]);
    at(a, mid);
    if (i + 1 >= MAZE.rings.length) break;
    // round the path to the next gate in (the shorter way)
    let b = MAZE.gates[i + 1];
    let d = b - a;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    b = a + d;
    const n = Math.max(2, Math.ceil(Math.abs(d) / 0.18));
    for (let k = 1; k <= n; k++) at(a + (d * k) / n, mid);
    a = b;
  }
  at(a + 0.6, 0.06);
  return pts;
}

registerTopping('goldenThread', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the golden thread of saffron oil, from the outer gate to the heart of the maze: a glow, the gold, a fine dark
    // edge, a bright glint along its top
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const pts = threadPath(R);
    const line = () => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    };
    ctx.globalCompositeOperation = 'lighter';
    line();
    ctx.strokeStyle = rgba(THREAD.gold, 0.25);
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    line();
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 4.4;
    ctx.stroke();
    line();
    ctx.strokeStyle = THREAD.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.translate(-0.7, -0.8);
    line();
    ctx.strokeStyle = rgba(THREAD.pale, 0.9);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    // beads of oil glinting along it
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 4; i < pts.length; i += 5) cloud(ctx, pts[i][0], pts[i][1], 4, '#ffffff', 0.6);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

piece('minotaurBresaola', 2.6, {
  count: 3,
  minDist: 46,
  draw(ctx, rand) {
    // a slice of bresaola folded into a ruffle: deep wine-red cured beef, darker at its folds, flecked with the white
    // of its fat, its cut edge glossy
    const folds = 3;
    for (let k = 0; k < folds; k++) {
      const a = (k / folds) * TAU + rand() * 0.4;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(4, -7, 11, -5, 10, 1);
      ctx.bezierCurveTo(9, 6, 3, 5, 0, 0);
      drop(ctx, 0.3, 1, 1.4);
      const g = ctx.createLinearGradient(0, -6, 8, 5);
      g.addColorStop(0, '#c8485a');
      g.addColorStop(0.5, '#8a1a2a');
      g.addColorStop(1, '#4a0814');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // the fat's marbling
      ctx.strokeStyle = rgba('#f4dcd0', 0.55);
      ctx.lineWidth = 0.5;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(2 + rand() * 4, -3 + rand() * 4);
        ctx.lineTo(4 + rand() * 5, -2 + rand() * 4);
        ctx.stroke();
      }
      shine(ctx, 6, -3, 1.8, 0.6, 0.35, 0.3);
      ctx.restore();
    }
  },
});

piece('honeyFigs', 2.3, {
  count: 4,
  minDist: 34,
  draw(ctx, rand) {
    // a halved fig of Crete: its purple skin, a pale rim, its deep pink flesh full of golden seeds, honey glossing it
    ellipse(ctx, 0, 0, 6.6, 7.4, rand() * 0.6 - 0.3);
    drop(ctx, 0.35, 1.2, 1.6);
    ctx.fillStyle = '#4a1a40';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ellipse(ctx, 0, 0.3, 5.4, 6.2);
    ctx.fillStyle = '#f0e4c8';
    ctx.fill();
    ellipse(ctx, 0, 0.5, 4.4, 5.2);
    const g = ctx.createRadialGradient(0, 0.8, 0.5, 0, 0.5, 5);
    g.addColorStop(0, '#f8c0a0');
    g.addColorStop(0.5, '#d8445a');
    g.addColorStop(1, '#8a1a3a');
    ctx.fillStyle = g;
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const a = rand() * TAU;
      const d = 1 + rand() * 3.2;
      ctx.fillStyle = rgba('#ffe08a', 0.85);
      ellipse(ctx, Math.cos(a) * d, 0.5 + Math.sin(a) * d * 1.1, 0.45, 0.3, a);
      ctx.fill();
    }
    // honey gloss
    ctx.fillStyle = rgba('#ffc040', 0.35);
    ellipse(ctx, -1, -1.5, 3.8, 2.4, -0.5);
    ctx.fill();
    shine(ctx, -2.4, -3.4, 1.6, 0.6, 0.7);
  },
});

let clewArt: HTMLCanvasElement | null = null;

registerTopping('threadClew', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: Ariadne's clew, a ball of golden spaghetti wound and baked crisp, its
    // loose end leading off into the maze
    clewArt ??= drawThreadClew();
    const x0 = C;
    const y0 = C + BACK_DY;
    ctx.beginPath();
    ctx.arc(x0 - 6, y0 + 10, 62, 0, TAU);
    ctx.fillStyle = rgba('#0a0610', 0.25);
    ctx.fill();
    const w = 215;
    ctx.drawImage(clewArt, x0 - w * 0.44, y0 - w * 0.52, w, w);
  },
});

registerTopping('meanderCrust', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the crust stamped with the Greek key all the way round, in the palace's red with a gold line either side, the
    // key's lines pressed dark; a warm light along its top left
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const r0 = PIZZA_R * 0.84;
    const r1 = PIZZA_R * 0.96;
    ctx.beginPath();
    ctx.arc(C, C, r1, 0, TAU);
    ctx.arc(C, C, r0, 0, TAU, true);
    ctx.fillStyle = rgba(THREAD.red, 0.55);
    ctx.fill('evenodd');
    for (const r of [r0, r1]) {
      ctx.beginPath();
      ctx.arc(C, C, r, 0, TAU);
      ctx.strokeStyle = rgba(THREAD.gold, 0.9);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // the key: one turn a step
    const n = 30;
    const at = (a: number, u: number): [number, number] => {
      const r = r0 + (r1 - r0) * u;
      return [C + Math.cos(a) * r, C + Math.sin(a) * r];
    };
    ctx.strokeStyle = rgba('#3a0e08', 0.9);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const s = TAU / n;
      ctx.beginPath();
      ctx.moveTo(...at(a, 0.2));
      ctx.lineTo(...at(a, 0.8));
      ctx.lineTo(...at(a + s * 0.7, 0.8));
      ctx.lineTo(...at(a + s * 0.7, 0.4));
      ctx.lineTo(...at(a + s * 0.35, 0.4));
      ctx.lineTo(...at(a + s * 0.35, 0.6));
      ctx.moveTo(...at(a, 0.2));
      ctx.lineTo(...at(a + s, 0.2));
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#fff0c0', 0.3);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});

// ════════════════════════════ Triple Crown ════════════════════════════

registerTopping('tartarusSmoke', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a smoked black-garlic and 'nduja base, ember-dark: deep red-black, mottled with the 'nduja's glowing orange,
    // smoke curling over it in pale grey wisps
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - R * 0.3, C - R * 0.35, 6, C, C, R);
    g.addColorStop(0, '#9a3a20');
    g.addColorStop(0.6, '#5a1e14');
    g.addColorStop(1, '#2e0e0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    for (let i = 0; i < 18; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.9;
      cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 10 + rand() * 16, '#c83a10', 0.28);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.9;
      cloud(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 3 + rand() * 4, HOUND.ember, 0.35);
    }
    ctx.globalCompositeOperation = 'source-over';
    // the smoke: pale wisps curling across
    for (let i = 0; i < 6; i++) {
      const a = rand() * TAU;
      const x = C + Math.cos(a) * R * 0.7;
      const y = C + Math.sin(a) * R * 0.7;
      const r2 = rng(500 + i);
      wander(ctx, r2, x, y, a + Math.PI + (rand() - 0.5), 12, 9, 0.8);
      ctx.strokeStyle = rgba('#b8a8b0', 0.16);
      ctx.lineWidth = 7;
      ctx.stroke();
      const r3 = rng(500 + i);
      wander(ctx, r3, x, y, a + Math.PI, 12, 9, 0.8);
      ctx.strokeStyle = rgba('#e0d4d8', 0.14);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  },
});

piece('houndChillies', 2.5, {
  count: 4,
  minDist: 38,
  draw(ctx, rand) {
    // a roast red chilli glowing like an ember: curved, glossy, blistered, its tip charred, its green stalk; a heat
    // glow round it
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, 13, '#ff6a1a', 0.45);
    ctx.globalCompositeOperation = 'source-over';
    const bend = (rand() - 0.5) * 4;
    ctx.beginPath();
    ctx.moveTo(-9, -1.6);
    ctx.quadraticCurveTo(0, -3.6 + bend, 9, 0);
    ctx.quadraticCurveTo(0, 2.6 + bend, -9, 1.6);
    ctx.closePath();
    drop(ctx, 0.35, 1, 1.4);
    const g = ctx.createLinearGradient(0, -3, 0, 3);
    g.addColorStop(0, '#ff8a5a');
    g.addColorStop(0.5, '#d8201a');
    g.addColorStop(1, '#6a0808');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // its charred tip and blisters
    ctx.fillStyle = rgba('#1a0a08', 0.7);
    ellipse(ctx, 7.6, 0.2, 1.6, 1.1);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = rgba('#2a0a08', 0.45);
      ellipse(ctx, -5 + rand() * 10, (rand() - 0.5) * 1.6, 1, 0.6, rand());
      ctx.fill();
    }
    shine(ctx, -2, -1.4 + bend * 0.3, 4.4, 0.6, 0.55, 0.05);
    // the stalk
    ctx.strokeStyle = '#3a6a1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(-11.5, -0.6, -12.4, -2.4);
    ctx.stroke();
  },
});

piece('chainOnions', 2.7, {
  count: 3,
  minDist: 52,
  draw(ctx, rand) {
    // Cerberus's chain: three rings of red onion, charred at their edges, each linked through the next (the near
    // half of a ring over the next one, its far half under)
    const ring = (x: number, y: number, rot: number, half: 'far' | 'near' | 'all') => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const a0 = half === 'near' ? 0 : half === 'far' ? Math.PI : 0;
      const a1 = half === 'all' ? TAU : a0 + Math.PI;
      for (const [w, col] of [[3.4, INK], [2.4, '#8a2a5a'], [1, '#f0d8e8']] as const) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.4, 3.6, 0, a0, a1);
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.stroke();
      }
      // char on its outer edge
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.4, 4.6, 0, a0 + 0.3, Math.min(a1, a0 + 1.4));
      ctx.strokeStyle = rgba('#1a0a10', 0.6);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    };
    const rot = rand() * 0.6 - 0.3;
    const pts: [number, number][] = [[-8, 0], [0, 0.6], [8, 0]];
    ring(pts[0][0], pts[0][1], rot, 'all');
    ring(pts[1][0], pts[1][1], rot + 1.4, 'far');
    ring(pts[2][0], pts[2][1], rot, 'all');
    ring(pts[1][0], pts[1][1], rot + 1.4, 'near');
  },
});

piece('pomegranateSeeds', 1.8, {
  count: 12,
  minDist: 18,
  draw(ctx, rand) {
    // a pomegranate seed, Persephone's: a jewel-red aril, translucent, a pale seed showing within, a bright glint
    const r = 2.6 + rand() * 0.8;
    ellipse(ctx, 0, 0, r, r * 1.2, rand() * TAU);
    drop(ctx, 0.3, 0.6, 1);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 0.3, 0, 0, r * 1.2);
    g.addColorStop(0, '#ff8a9a');
    g.addColorStop(0.55, '#d81a3a');
    g.addColorStop(1, '#6a0418');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ellipse(ctx, r * 0.15, r * 0.2, r * 0.35, r * 0.5);
    ctx.fillStyle = rgba('#f8e0d0', 0.45);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.4, -r * 0.45, 0.6, 0, TAU);
    ctx.fill();
  },
});

registerTopping('tripleCrowns', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: three little crowns of roast yellow pepper, gold and glossy, their
    // points tipped with char, a jewel in each lit in its head's colour (fire, ice, poison); the middle one set higher
    const y0 = C + BACK_DY;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C, y0, 120, HOUND.ember, 0.3);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const x = C + (i - 1) * 68;
      const y = y0 + (i === 1 ? -16 : 6);
      const s = i === 1 ? 1.55 : 1.32;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.rotate((i - 1) * 0.12);
      // the band and its three points
      const crown = () => {
        ctx.beginPath();
        ctx.moveTo(-20, 10);
        ctx.lineTo(-22, -10);
        ctx.lineTo(-12, -2);
        ctx.lineTo(0, -20);
        ctx.lineTo(12, -2);
        ctx.lineTo(22, -10);
        ctx.lineTo(20, 10);
        ctx.quadraticCurveTo(0, 15, -20, 10);
        ctx.closePath();
      };
      crown();
      drop(ctx, 0.4, 2, 3);
      const g = ctx.createLinearGradient(-20, -20, 20, 14);
      g.addColorStop(0, '#fff0a0');
      g.addColorStop(0.45, '#f6c02a');
      g.addColorStop(1, '#a06a08');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // the pepper's skin: a few blisters and the char on its points
      ctx.save();
      crown();
      ctx.clip();
      ctx.fillStyle = rgba('#2a1a08', 0.6);
      for (const [px, py] of [[-22, -10], [0, -20], [22, -10]]) {
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = rgba('#a06a08', 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-19, 5);
      ctx.quadraticCurveTo(0, 9, 19, 5);
      ctx.stroke();
      ctx.restore();
      shine(ctx, -9, -2, 5, 1.6, 0.55, -0.4);
      // its jewel, lit in its head's colour
      const col = HEADS[i];
      ctx.globalCompositeOperation = 'lighter';
      cloud(ctx, 0, 3, 12, col, 0.8);
      ctx.globalCompositeOperation = 'source-over';
      ellipse(ctx, 0, 3, 5, 4.2);
      ctx.fillStyle = mix(col, '#ffffff', 0.25);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = shade(col, -0.45);
      ellipse(ctx, 1, 4, 2.6, 2);
      ctx.fill();
      shine(ctx, -1.6, 1.4, 1.4, 0.8, 0.9);
      ctx.restore();
    }
  },
});

registerTopping('brimstoneCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust charred to obsidian: a dark glassy wash over it, embers glowing in its cracks, sulphur yellow in its
    // pores, a cold glint along its top left like volcanic glass
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    ctx.fillStyle = rgba('#1a1014', 0.55);
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + rand() * 0.3;
      const x = C + Math.cos(a) * PIZZA_R * 0.82;
      const y = C + Math.sin(a) * PIZZA_R * 0.82;
      ctx.globalCompositeOperation = 'lighter';
      wander(ctx, rng(700 + i), x, y, a + (rand() - 0.5) * 0.8, 4, PIZZA_R * 0.045, 1.4);
      ctx.strokeStyle = rgba('#ff6a1a', 0.45);
      ctx.lineWidth = 3.2;
      ctx.stroke();
      wander(ctx, rng(700 + i), x, y, a + (rand() - 0.5) * 0.8, 4, PIZZA_R * 0.045, 1.4);
      ctx.strokeStyle = rgba('#ffd070', 0.8);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.82 + rand() * 0.17);
      ctx.fillStyle = rand() < 0.3 ? rgba('#e8d040', 0.7) : rgba('#0a0608', 0.6);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.6 + rand() * 1, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#c8d0ff', 0.22);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  },
});
