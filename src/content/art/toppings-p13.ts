// Toppings for the pizza plan's Act 6 Legendaries (src/content/pizzas/legendaries/act6.ts), drawn as the game's centrepieces:
// - Hammy Ha (the Slopes): a melt of Alpine fontina glowing pink-gold from its middle, with lines of ki radiating
//   through it; ruffled ribbons of smoked speck, the Slopes' own ham, rosy and glossy with their white fat edges lit;
//   rings of pickled pink onion like rings of energy; chilli-honey sparks; at the back, a ball of burrata wrapped in
//   speck, glowing like the gathering ki; a crust crackling with glowing cracks, dusted with mountain snow.
// - The Witching Hour (the Cellar, the Phantom King): a clock dial of smoked provolone over a pale ghostly base, its
//   numerals of black olive and its hands of crisp prosciutto stopped at midnight; little ghosts of mozzarella with
//   olive eyes drifting over it; candles of smoked scamorza with chilli flames and wax drips; trickles of golden
//   breadcrumb sand; a cobweb of stretched cheese across one edge; a crust gilt like a clock case, its minutes marked.
// - Yeti's Igloo (the Slopes, the Yeti): a snowfield of whipped ricotta, ski tracks carved through it and the Yeti's
//   big footprint pressed in; sprigs of rosemary for pines, frosted blueberries, tufts of shaved grana like the Yeti's
//   fur; at the back an igloo of mozzarella blocks with its dark doorway; a crust built of packed snow blocks.
//
// Piece toppings draw one piece centred at the origin, already placed and turned by the caller. Overlays (count 1)
// reset the transform and paint across the 400×400 top. Every topping is wrapped in save/restore by the caller.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { registerTopping } from '../../art/registry';
import { type Ctx, ellipse, rgba } from '../../art/util';
import type { ToppingArt } from '../../data/toppingArt';

const C = PIZZA_SIZE / 2;
const TAU = Math.PI * 2;
const INK = '#2a1810';

function shine(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.5, rot = -0.6): void {
  ctx.fillStyle = rgba('#ffffff', a);
  ellipse(ctx, x, y, rx, ry, rot);
  ctx.fill();
}

/** A soft contact shadow under the current path. */
function drop(ctx: Ctx, alpha = 0.3, dx = 1.6, dy = 2.4): void {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = rgba('#120604', alpha);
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

/** A four-pointed glint. */
function glint(ctx: Ctx, x: number, y: number, r: number, a = 0.9, col = '#ffffff'): void {
  ctx.fillStyle = rgba(col, a);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.14, y - r * 0.14, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r);
  ctx.fill();
}

/** The centrepieces sit at the back of the pie, clear of its face (a little in front of the middle). */
const BACK_DY = -PIZZA_R * 0.46;

// ════════════════════════════ Hammy Ha ════════════════════════════

const HAM_PINK = '#ff6fb4';
const HAM_GOLD = '#ffd23f';

registerTopping('kiMelt', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a melt of Alpine fontina, golden and blistered, glowing pink-gold from its middle where the ki gathers; faint
    // lines of energy radiating out through the cheese, bubbles browned at their tops
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C, C + BACK_DY * 0.5, 6, C, C, R);
    g.addColorStop(0, '#fff0c8');
    g.addColorStop(0.45, '#f4c66e');
    g.addColorStop(1, '#d8963e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the ki, pooling pink and gold in the melt
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C, C + BACK_DY, R * 1.1, HAM_PINK, 0.5);
    cloud(ctx, C, C + BACK_DY, R * 0.6, HAM_GOLD, 0.45);
    cloud(ctx, C - R * 0.6, C + R * 0.5, R * 0.6, HAM_PINK, 0.2);
    cloud(ctx, C + R * 0.6, C + R * 0.45, R * 0.6, HAM_PINK, 0.2);
    ctx.globalCompositeOperation = 'source-over';
    // lines of energy radiating out from the orb's place, wavering
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + rand() * 0.2;
      ctx.beginPath();
      let x = C + Math.cos(a) * 26;
      let y = C + BACK_DY + Math.sin(a) * 26;
      ctx.moveTo(x, y);
      for (let k = 1; k <= 6; k++) {
        const d = 26 + k * 22;
        const w = (rand() - 0.5) * 0.18;
        x = C + Math.cos(a + w) * d;
        y = C + BACK_DY + Math.sin(a + w) * d;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(i % 2 ? HAM_PINK : HAM_GOLD, 0.6);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = rgba('#fffaf0', 0.65);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // the melt's blisters: browned bubbles, a shadow under each and a gloss on top
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R * 0.95;
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      const r = 3 + rand() * 6;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, rand(), 0, TAU);
      const bg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0.5, x, y, r);
      bg.addColorStop(0, '#fff3cf');
      bg.addColorStop(0.6, '#e9b866');
      bg.addColorStop(1, rgba('#a8692a', 0.9));
      ctx.fillStyle = bg;
      ctx.fill();
      shine(ctx, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.2, 0.55);
    }
    ctx.restore();
  },
});

piece('speckRibbons', 2.5, {
  count: 8,
  minDist: 46,
  draw(ctx, rand) {
    // a ruffled ribbon of Alpine speck: deep rose meat marbled lighter, a white fat edge along one side, a dark smoky
    // rind at the other, folded back on itself; its edges glowing a little pink with the ki
    ctx.rotate(rand() * TAU);
    const L = 14;
    const W = 5;
    const pts: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      pts.push([-L + u * L * 2, Math.sin(u * Math.PI * 2.2 + rand() * 0.4) * 3.2]);
    }
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1] - W);
      for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y - W + Math.sin(x) * 0.6);
      for (const [x, y] of [...pts].reverse()) ctx.lineTo(x, y + W);
      ctx.closePath();
    };
    path();
    drop(ctx, 0.35, 1.2, 1.8);
    const g = ctx.createLinearGradient(0, -W, 0, W);
    g.addColorStop(0, '#fff0f0');
    g.addColorStop(0.22, '#f4b6b8');
    g.addColorStop(0.32, '#d24a5e');
    g.addColorStop(0.8, '#a8283e');
    g.addColorStop(1, '#4a1a14');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the marbling and the folds' shadows
    ctx.save();
    path();
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = rgba('#ffd4d8', 0.4);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      const x = -L + rand() * L * 2;
      ctx.moveTo(x, -1);
      ctx.quadraticCurveTo(x + 2, 1.5, x + 4 + rand() * 2, 2.5);
      ctx.stroke();
    }
    for (const [x] of pts.filter((_, i) => i % 2 === 1)) {
      ctx.fillStyle = rgba('#3a0c10', 0.22);
      ctx.fillRect(x - 0.8, -W, 1.6, W * 2);
    }
    ctx.restore();
    // its ki glow at the fat edge, and a gloss
    ctx.strokeStyle = rgba(HAM_PINK, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1] - W + 0.6);
    for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y - W + 0.6);
    ctx.stroke();
    shine(ctx, -L * 0.3, -1.5, 4, 1, 0.5, 0);
  },
});

piece('pinkOnionRings', 2.2, {
  count: 8,
  minDist: 40,
  draw(ctx, rand) {
    // a ring of pickled pink onion, translucent magenta with a paler inner layer, like a ring of energy rippling out
    const r = 6.5 + rand() * 1.5;
    const sq = 0.75 + rand() * 0.2;
    ctx.rotate(rand() * TAU);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * sq, 0, 0, TAU);
    ctx.ellipse(0, 0, r - 2.4, (r - 2.4) * sq, 0, 0, TAU, true);
    drop(ctx, 0.25, 0.8, 1.2);
    ctx.fillStyle = rgba('#d8286e', 0.85);
    ctx.fill('evenodd');
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = rgba('#5a0828', 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r - 1.2, (r - 1.2) * sq, 0, 0, TAU);
    ctx.strokeStyle = rgba('#ffc0dc', 0.7);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, r - 0.4, (r - 0.4) * sq, 0, Math.PI * 1.1, Math.PI * 1.5);
    ctx.stroke();
  },
});

piece('hamSparks', 1.6, {
  count: 20,
  minDist: 14,
  draw(ctx, rand) {
    // a spark of chilli honey: a glossy amber drop with a hot gold heart, a few with a fleck of chilli in them
    const r = 1.8 + rand() * 1.2;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, r * 3, rand() < 0.5 ? HAM_GOLD : HAM_PINK, 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.2, 0, 0, r);
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.5, '#ffc83a');
    g.addColorStop(1, '#c8700a');
    ctx.fillStyle = g;
    ctx.fill();
    if (rand() < 0.4) {
      ctx.fillStyle = '#c81e1e';
      ctx.fillRect(-0.6, -0.4, 1.2, 0.8);
    }
  },
});

registerTopping('kiOrb', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the centrepiece at the back of the pie: a ball of burrata wrapped round in speck, glowing from inside like the
    // gathering ki: a hot pink-gold light through its cream, a crackle of light round it, sparks thrown off
    const x0 = C;
    const y0 = C + BACK_DY;
    const r = 40;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, x0, y0, r * 2.4, HAM_PINK, 0.6);
    cloud(ctx, x0, y0, r * 1.5, HAM_GOLD, 0.6);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    drop(ctx, 0.35, 2.5, 3.5);
    const g = ctx.createRadialGradient(x0 - r * 0.3, y0 - r * 0.35, 2, x0, y0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#fff2d6');
    g.addColorStop(0.7, '#ffc0d8');
    g.addColorStop(1, '#e8708e');
    ctx.fillStyle = g;
    ctx.fill();
    // the speck wrapped round it: two bands, rosy with white fat edges
    ctx.save();
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    ctx.clip();
    for (const [dy, rot] of [[r * 0.35, -0.25], [-r * 0.45, 0.3]] as [number, number][]) {
      ctx.save();
      ctx.translate(x0, y0 + dy);
      ctx.rotate(rot);
      const bg = ctx.createLinearGradient(0, -7, 0, 7);
      bg.addColorStop(0, '#fff0f0');
      bg.addColorStop(0.25, '#e87888');
      bg.addColorStop(0.8, '#b8344a');
      bg.addColorStop(1, '#5a1a1a');
      ctx.fillStyle = bg;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const x = -r * 1.2 + (i / 12) * r * 2.4;
        ctx.lineTo(x, -6 + Math.sin(i * 1.3) * 1.5);
      }
      for (let i = 12; i >= 0; i--) {
        const x = -r * 1.2 + (i / 12) * r * 2.4;
        ctx.lineTo(x, 6 + Math.sin(i * 1.3) * 1.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(INK, 0.7);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the crackle round it
    for (let i = 0; i < 6; i++) {
      let a = (i / 6) * TAU + rand() * 0.4;
      let x = x0 + Math.cos(a) * (r + 3);
      let y = y0 + Math.sin(a) * (r + 3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        a += (rand() - 0.5) * 0.9;
        x += Math.cos(a) * (5 + rand() * 5);
        y += Math.sin(a) * (5 + rand() * 5);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : HAM_GOLD, 0.9);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    glint(ctx, x0 - r * 0.4, y0 - r * 0.45, 8, 0.95);
    glint(ctx, x0 + r * 0.95, y0 - r * 0.6, 5, 0.8, HAM_GOLD);
    glint(ctx, x0 - r * 1.05, y0 + r * 0.2, 4, 0.75, HAM_PINK);
    shine(ctx, x0 - r * 0.3, y0 - r * 0.42, r * 0.3, r * 0.14, 0.5);
  },
});

registerTopping('chargeCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust crackling with the charge: glowing pink-gold cracks running through the bake, sparks at their ends,
    // and a dusting of mountain snow along its top edge
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + rand() * 0.2;
      let r = PIZZA_R * (0.82 + rand() * 0.04);
      let aa = a;
      ctx.beginPath();
      ctx.moveTo(C + Math.cos(aa) * r, C + Math.sin(aa) * r);
      for (let k = 0; k < 4; k++) {
        r += PIZZA_R * 0.035;
        aa += (rand() - 0.5) * 0.08;
        ctx.lineTo(C + Math.cos(aa) * r, C + Math.sin(aa) * r);
      }
      ctx.strokeStyle = rgba('#5a1a10', 0.6);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = rgba(i % 2 ? HAM_PINK : HAM_GOLD, 0.95);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = rgba('#fffaf0', 0.8);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    // the snow dusted along its back
    for (let i = 0; i < 90; i++) {
      const a = Math.PI + rand() * Math.PI;
      const r = PIZZA_R * (0.84 + rand() * 0.14);
      ctx.fillStyle = rgba('#ffffff', 0.5 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * r, C + Math.sin(a) * r, 0.8 + rand() * 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
});

// ════════════════════════════ The Witching Hour ════════════════════════════

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

registerTopping('clockDial', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a dial of smoked provolone laid over the pale base, its rind browned at the edge, its numerals cut from black
    // olive, its minute marks pricked in, and its two hands of crisp prosciutto stopped at midnight; a ghostly blue
    // light sitting in it
    const R = PIZZA_R * 0.66;
    const x0 = C;
    const y0 = C + 6;
    ctx.save();
    clipDisc(ctx, PIZZA_R * 0.8);
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C, C, PIZZA_R * 0.85, '#9ad8ff', 0.2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x0, y0, R, 0, TAU);
    drop(ctx, 0.3, 2, 3);
    const g = ctx.createRadialGradient(x0 - R * 0.35, y0 - R * 0.4, 8, x0, y0, R);
    g.addColorStop(0, '#fff6dc');
    g.addColorStop(0.7, '#f0dcae');
    g.addColorStop(0.92, '#d8a860');
    g.addColorStop(1, '#a86a2c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the smoke's mottling
    ctx.save();
    ctx.beginPath();
    ctx.arc(x0, y0, R, 0, TAU);
    ctx.clip();
    for (let i = 0; i < 24; i++) {
      const a = rand() * TAU;
      const d = rand() * R;
      cloud(ctx, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 6 + rand() * 10, '#b8803a', 0.12);
    }
    ctx.restore();
    // the minute marks
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      const big = i % 5 === 0;
      ctx.strokeStyle = rgba('#3a2414', big ? 0.75 : 0.45);
      ctx.lineWidth = big ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x0 + Math.cos(a) * (R - 4), y0 + Math.sin(a) * (R - 4));
      ctx.lineTo(x0 + Math.cos(a) * (R - (big ? 11 : 8)), y0 + Math.sin(a) * (R - (big ? 11 : 8)));
      ctx.stroke();
    }
    // the numerals, in olive
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px Georgia, "Times New Roman", serif';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU - Math.PI / 2;
      const x = x0 + Math.cos(a) * (R - 23);
      const y = y0 + Math.sin(a) * (R - 23);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = '#1e1a22';
      ctx.fillText(ROMAN[i], 0, 0);
      ctx.fillStyle = rgba('#ffffff', 0.35);
      ctx.fillText(ROMAN[i], -0.6, -0.8);
      ctx.restore();
    }
    // the hands of prosciutto, both at XII: the long one and the short one with its spade tip
    const hand = (len: number, w: number, rot: number) => {
      ctx.save();
      ctx.translate(x0, y0);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(-w, 6);
      ctx.lineTo(-w * 0.7, -len + 12);
      ctx.quadraticCurveTo(-w * 2.4, -len + 8, 0, -len);
      ctx.quadraticCurveTo(w * 2.4, -len + 8, w * 0.7, -len + 12);
      ctx.lineTo(w, 6);
      ctx.closePath();
      drop(ctx, 0.35, 1.2, 1.8);
      const hg = ctx.createLinearGradient(-w * 2, 0, w * 2, 0);
      hg.addColorStop(0, '#7a1e22');
      hg.addColorStop(0.45, '#d65a62');
      hg.addColorStop(0.6, '#f0a0a4');
      hg.addColorStop(1, '#8a2a2c');
      ctx.fillStyle = hg;
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    };
    hand(R - 16, 2.6, -0.05);
    hand(R * 0.58, 3.4, 0.08);
    ctx.beginPath();
    ctx.arc(x0, y0, 5, 0, TAU);
    ctx.fillStyle = '#1e1a22';
    ctx.fill();
    shine(ctx, x0 - 1.5, y0 - 1.5, 1.6, 1, 0.8);
    // the dial's gloss
    shine(ctx, x0 - R * 0.45, y0 - R * 0.5, R * 0.3, R * 0.08, 0.3, -0.7);
  },
});

piece('ghostMozz', 2.4, {
  count: 6,
  minDist: 56,
  draw(ctx, rand) {
    // a little ghost of fresh mozzarella, its tail drifting off in wisps, two black olive eyes and an O of a mouth,
    // a pale blue glow about it
    const flip = rand() < 0.5 ? -1 : 1;
    ctx.scale(flip, 1);
    ctx.rotate((rand() - 0.5) * 0.5);
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, 0, 16, '#9ad8ff', 0.25);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.bezierCurveTo(-8, -10, 8, -10, 7, 2);
    ctx.quadraticCurveTo(8, 7, 5, 9);
    ctx.quadraticCurveTo(3, 6, 1.5, 10);
    ctx.quadraticCurveTo(-0.5, 6, -2.5, 10.5);
    ctx.quadraticCurveTo(-4.5, 7, -8, 9);
    ctx.quadraticCurveTo(-6, 6, -7, 2);
    ctx.closePath();
    drop(ctx, 0.25, 1, 1.6);
    const g = ctx.createRadialGradient(-2.5, -4, 0.5, 0, 0, 11);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#f2f4f8');
    g.addColorStop(1, '#c8d4e4');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = rgba('#3a4a6a', 0.9);
    ctx.stroke();
    for (const x of [-2.6, 2.6]) {
      ctx.beginPath();
      ctx.ellipse(x, -2.5, 1.5, 2, 0, 0, TAU);
      ctx.fillStyle = '#1a1620';
      ctx.fill();
      shine(ctx, x - 0.4, -3.3, 0.5, 0.4, 0.9);
    }
    ctx.beginPath();
    ctx.ellipse(0, 2, 1.2, 1.6, 0, 0, TAU);
    ctx.fillStyle = '#2a2030';
    ctx.fill();
    shine(ctx, -3, -6, 2.6, 1.2, 0.7);
  },
});

piece('candleScamorza', 2.6, {
  count: 4,
  minDist: 70,
  draw(ctx, rand) {
    // a candle of smoked scamorza: a stubby pale-gold stick, wax running down it, a wick of chive and a chilli flame
    // with a warm glow round it
    const h = 11 + rand() * 4;
    const w = 3.4;
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, 0, -h - 3, 13, '#ffd27a', 0.4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, w * 1.6, 1.6, 0, 0, TAU);
    drop(ctx, 0.25, 1, 1.4);
    ctx.fillStyle = '#e8c88a';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w, 1);
    ctx.lineTo(-w, -h);
    ctx.quadraticCurveTo(0, -h - 1.4, w, -h);
    ctx.lineTo(w, 1);
    ctx.quadraticCurveTo(0, 2.4, -w, 1);
    ctx.closePath();
    const g = ctx.createLinearGradient(-w, 0, w, 0);
    g.addColorStop(0, '#c8a060');
    g.addColorStop(0.4, '#fbe8c0');
    g.addColorStop(1, '#a87a3a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the wax runs
    ctx.fillStyle = '#fff4dc';
    for (const x of [-1.8, 1.2]) {
      ctx.beginPath();
      ctx.moveTo(x - 0.8, -h + 0.5);
      ctx.lineTo(x - 0.8, -h + 4 + rand() * 4);
      ctx.arc(x, -h + 4 + rand() * 4, 0.8, Math.PI, 0, true);
      ctx.lineTo(x + 0.8, -h + 0.5);
      ctx.fill();
    }
    // the wick and its flame
    ctx.strokeStyle = '#2a5a1a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(0.3, -h - 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -h - 1.5);
    ctx.quadraticCurveTo(2.8, -h - 4, 0.4, -h - 9);
    ctx.quadraticCurveTo(-2.6, -h - 4, 0, -h - 1.5);
    const fg = ctx.createLinearGradient(0, -h - 9, 0, -h - 1);
    fg.addColorStop(0, '#ffd23f');
    fg.addColorStop(0.6, '#ff7a1a');
    fg.addColorStop(1, '#c81e1e');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = rgba('#5a0a0a', 0.8);
    ctx.stroke();
    ctx.fillStyle = rgba('#fffbe0', 0.9);
    ellipse(ctx, 0.2, -h - 4, 0.6, 1.4, 0);
    ctx.fill();
    shine(ctx, -1.6, -h * 0.6, 0.6, 2.6, 0.5, 0);
  },
});

piece('sandCrumbs', 1.5, {
  count: 22,
  minDist: 12,
  draw(ctx, rand) {
    // a trickle of golden breadcrumb sand, as from an hourglass: three or four grains in a little drift, catching the
    // light
    const n = 3 + Math.floor(rand() * 2);
    for (let i = 0; i < n; i++) {
      const x = (rand() - 0.5) * 5;
      const y = (rand() - 0.5) * 3;
      const r = 0.9 + rand() * 0.8;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = rand() < 0.5 ? '#f6cf7a' : '#d8a040';
      ctx.fill();
      ctx.lineWidth = 0.4;
      ctx.strokeStyle = rgba('#5a3a10', 0.7);
      ctx.stroke();
    }
    glint(ctx, 0, -0.5, 1.6, 0.6, '#fff2c0');
  },
});

registerTopping('cobwebCheese', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // a cobweb of stretched cheese spun across the pie's front right edge: spokes and threads that sag between them,
    // glistening, a tiny olive spider hanging in it
    const x0 = C + PIZZA_R * 0.6;
    const y0 = C + PIZZA_R * 0.44;
    ctx.save();
    clipDisc(ctx, PIZZA_R * 0.82);
    const spokes = 7;
    const a0 = Math.PI * 0.85;
    const a1 = Math.PI * 1.7;
    const ang = (i: number) => a0 + ((a1 - a0) * i) / (spokes - 1);
    ctx.strokeStyle = rgba('#fffaf0', 0.85);
    ctx.lineWidth = 1.3;
    for (let i = 0; i < spokes; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.cos(ang(i)) * 82, y0 + Math.sin(ang(i)) * 82);
      ctx.stroke();
    }
    for (const d of [16, 30, 46, 62, 76]) {
      ctx.beginPath();
      for (let i = 0; i < spokes; i++) {
        const x = x0 + Math.cos(ang(i)) * d;
        const y = y0 + Math.sin(ang(i)) * d;
        if (!i) ctx.moveTo(x, y);
        else {
          const am = (ang(i - 1) + ang(i)) / 2;
          ctx.quadraticCurveTo(x0 + Math.cos(am) * d * 0.86, y0 + Math.sin(am) * d * 0.86, x, y);
        }
      }
      ctx.strokeStyle = rgba('#3a2a1a', 0.35);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = rgba('#fffaf0', 0.8);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
    // the spider on its thread
    const sx = x0 - 26;
    const sy = y0 - 30;
    ctx.strokeStyle = rgba('#fffaf0', 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22);
    ctx.lineTo(sx, sy - 4);
    ctx.stroke();
    ctx.strokeStyle = '#1a1620';
    ctx.lineWidth = 1;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + s * 5, sy - 3 + k * 2.5, sx + s * 7, sy + 1 + k * 3);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(sx, sy, 3.4, 0, TAU);
    ctx.fillStyle = '#1e1a22';
    ctx.fill();
    shine(ctx, sx - 1, sy - 1.2, 1.2, 0.7, 0.8);
  },
});

registerTopping('clockCrust', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the crust gilt like a grandfather clock's case: a band of old gold leaf round it, the minutes marked in it in
    // dark lines, a gilt finial at the back
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.9, 0, TAU);
    ctx.strokeStyle = rgba('#e8c060', 0.5);
    ctx.lineWidth = PIZZA_R * 0.08;
    ctx.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      ctx.strokeStyle = rgba('#3a2010', i % 5 ? 0.35 : 0.65);
      ctx.lineWidth = i % 5 ? 1 : 2;
      ctx.beginPath();
      ctx.moveTo(C + Math.cos(a) * PIZZA_R * 0.87, C + Math.sin(a) * PIZZA_R * 0.87);
      ctx.lineTo(C + Math.cos(a) * PIZZA_R * (i % 5 ? 0.92 : 0.94), C + Math.sin(a) * PIZZA_R * (i % 5 ? 0.92 : 0.94));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.55);
    ctx.strokeStyle = rgba('#fff4c0', 0.6);
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
    // the finial at the back: a gilt crown-and-ball, the Phantom King's
    ctx.save();
    ctx.translate(C, C - PIZZA_R * 0.9);
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.lineTo(-20, -10);
    ctx.lineTo(-10, -2);
    ctx.lineTo(0, -16);
    ctx.lineTo(10, -2);
    ctx.lineTo(20, -10);
    ctx.lineTo(18, 6);
    ctx.quadraticCurveTo(0, 10, -18, 6);
    ctx.closePath();
    drop(ctx, 0.4, 1.6, 2.4);
    const g = ctx.createLinearGradient(0, -18, 0, 8);
    g.addColorStop(0, '#fff2b0');
    g.addColorStop(0.5, '#e8b840');
    g.addColorStop(1, '#8a5a10');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1, 3.4, 0, TAU);
    ctx.fillStyle = '#9ad8ff';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    shine(ctx, -1, 0, 1.2, 0.7, 0.85);
    for (const x of [-20, 0, 20]) glint(ctx, x, x === 0 ? -16 : -10, 3, 0.8);
    ctx.restore();
  },
});

// ════════════════════════════ Yeti's Igloo ════════════════════════════

registerTopping('powderRicotta', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a snowfield of whipped ricotta: soft white drifts with cool blue hollows, two ski tracks swooping down it, and the
    // Yeti's big footprint pressed into it, sparkling where the light falls
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - 40, C - 46, 10, C, C, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#e4eef8');
    g.addColorStop(1, '#a8c4de');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the cold light of the slopes on it
    cloud(ctx, C + R * 0.5, C - R * 0.3, R * 0.9, '#9ad0ff', 0.3);
    // the drifts: soft lumps, each lit on its top left and blue in its hollow
    for (let i = 0; i < 22; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      const r = 10 + rand() * 18;
      cloud(ctx, x + r * 0.3, y + r * 0.35, r, '#7fa4c8', 0.38);
      cloud(ctx, x - r * 0.2, y - r * 0.25, r * 0.8, '#ffffff', 0.6);
    }
    // the ski tracks: two parallel grooves swooping down across it
    for (const off of [-4, 4]) {
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        const x = C - R * 0.85 + u * R * 1.7 + off * 0.3;
        const y = C - R * 0.55 + u * R * 1.1 + Math.sin(u * TAU * 1.5) * 22 + off;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = rgba('#5a80a8', 0.7);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.save();
      ctx.translate(-0.6, -0.9);
      ctx.strokeStyle = rgba('#ffffff', 0.9);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    // the Yeti's footprint, front left: a big five-toed print in blue shadow, its lit lip
    const fx = C - R * 0.42;
    const fy = C + R * 0.28;
    const pad = (x: number, y: number, rx: number, ry: number, rot: number) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
      const pg = ctx.createRadialGradient(x - rx * 0.3, y - ry * 0.45, 1, x, y, Math.max(rx, ry));
      pg.addColorStop(0, rgba('#4a6f98', 0.75));
      pg.addColorStop(1, rgba('#8fb0d0', 0.5));
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.85);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot, 0.2, Math.PI - 0.2);
      ctx.stroke();
    };
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(-0.5);
    ctx.scale(1.5, 1.5);
    pad(0, 8, 13, 18, 0.05);
    for (const [x, y, s] of [[-13, -14, 3.6], [-7, -20, 4], [0, -22, 4.4], [7, -20, 4], [13, -14, 3.6]] as [number, number, number][]) pad(x, y, s, s * 1.2, 0);
    ctx.restore();
    // sparkles in the snow
    for (let i = 0; i < 40; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      if (rand() < 0.15) glint(ctx, x, y, 2.4 + rand() * 1.6, 0.85);
      else {
        ctx.fillStyle = rgba(rand() < 0.6 ? '#ffffff' : '#bfe6ff', 0.8);
        ctx.beginPath();
        ctx.arc(x, y, 0.6 + rand() * 0.8, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  },
});

piece('pineSprigs', 2.4, {
  count: 6,
  minDist: 56,
  draw(ctx, rand) {
    // a sprig of rosemary stood like a little pine on the slope: needles in tiers, darker underneath, snow on them
    ctx.rotate((rand() - 0.5) * 0.3);
    const tiers = 4;
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -10);
    ctx.stroke();
    for (let i = 0; i < tiers; i++) {
      const y = 4 - i * 4;
      const w = 7 - i * 1.4;
      ctx.beginPath();
      ctx.moveTo(-w, y);
      ctx.lineTo(0, y - 6);
      ctx.lineTo(w, y);
      ctx.quadraticCurveTo(0, y + 1.6, -w, y);
      ctx.closePath();
      if (i === 0) drop(ctx, 0.3, 1, 1.6);
      const g = ctx.createLinearGradient(0, y - 6, 0, y + 1);
      g.addColorStop(0, '#6aa05a');
      g.addColorStop(1, '#1e4a2a');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // snow on the tier
      ctx.fillStyle = rgba('#ffffff', 0.9);
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, y - 3);
      ctx.lineTo(0, y - 5.6);
      ctx.lineTo(w * 0.4, y - 3.2);
      ctx.quadraticCurveTo(0, y - 2.4, -w * 0.5, y - 3);
      ctx.fill();
    }
  },
});

piece('frostedBlueberries', 2.2, {
  count: 10,
  minDist: 22,
  draw(ctx, rand) {
    // a frozen blueberry: deep blue with its bloom, frost crystals on its top, the little crown at its end
    const r = 3.6 + rand() * 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    drop(ctx, 0.3, 0.9, 1.3);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 0.3, 0, 0, r);
    g.addColorStop(0, '#8aa0e0');
    g.addColorStop(0.5, '#3a4aa0');
    g.addColorStop(1, '#18184a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its crown
    ctx.strokeStyle = rgba('#10102a', 0.9);
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, r * 0.2);
      ctx.lineTo(r * 0.3 + Math.cos(a) * 1, r * 0.2 + Math.sin(a) * 1);
      ctx.stroke();
    }
    // frost on its top
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = rgba('#ffffff', 0.8);
      ctx.beginPath();
      ctx.arc(-r * 0.4 + rand() * r * 0.8, -r * 0.5 + rand() * r * 0.4, 0.4 + rand() * 0.5, 0, TAU);
      ctx.fill();
    }
    shine(ctx, -r * 0.35, -r * 0.4, r * 0.3, r * 0.18, 0.7);
  },
});

piece('yetiFur', 2.3, {
  count: 8,
  minDist: 36,
  draw(ctx, rand) {
    // a tuft of shaved grana, curled like the Yeti's shaggy white fur: a few fine curls fanning out, cream in their
    // shade, glinting
    ctx.rotate(rand() * TAU);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = -0.9 + (i / (n - 1)) * 1.8;
      const len = 7 + rand() * 3;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(Math.sin(a) * len * 0.6 + 2, -len * 0.5, Math.sin(a) * len, -len * Math.cos(a));
      ctx.quadraticCurveTo(Math.sin(a) * len * 0.5 - 1, -len * 0.4, 0, 2);
      ctx.closePath();
      if (i === 0) drop(ctx, 0.25, 0.8, 1.2);
      const g = ctx.createLinearGradient(0, 2, Math.sin(a) * len, -len);
      g.addColorStop(0, '#c8d8e6');
      g.addColorStop(0.5, '#f4f8fb');
      g.addColorStop(1, '#ffffff');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = rgba('#4a6a86', 0.75);
      ctx.stroke();
    }
    glint(ctx, -1, -6, 1.8, 0.7);
  },
});

registerTopping('iglooMozz', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the centrepiece at the back of the pie: an igloo of mozzarella blocks, its courses curving up to a dome, the
    // blocks' joints in blue shade, its doorway a dark arch with a warm light inside, snow drifted at its foot
    const x0 = C;
    const y0 = C + BACK_DY + 20;
    const R = 46;
    // the drift at its foot
    ctx.beginPath();
    ctx.ellipse(x0, y0 + 2, R * 1.3, R * 0.32, 0, 0, TAU);
    drop(ctx, 0.25, 1, 2);
    ctx.fillStyle = '#f4f9fd';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = rgba('#4a6a86', 0.7);
    ctx.stroke();
    // the dome
    ctx.beginPath();
    ctx.moveTo(x0 - R, y0);
    ctx.arc(x0, y0, R, Math.PI, 0);
    ctx.closePath();
    drop(ctx, 0.35, 2.5, 3);
    const g = ctx.createRadialGradient(x0 - R * 0.4, y0 - R * 0.7, 3, x0, y0 - R * 0.3, R * 1.1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#e8f0f6');
    g.addColorStop(1, '#9cb8d2');
    ctx.fillStyle = g;
    ctx.fill();
    // its courses of blocks
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0 - R, y0);
    ctx.arc(x0, y0, R, Math.PI, 0);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = rgba('#6f93b4', 0.85);
    ctx.lineWidth = 1.2;
    const rows = 5;
    for (let i = 1; i < rows; i++) {
      const y = y0 - (i / rows) * R;
      ctx.beginPath();
      ctx.moveTo(x0 - R, y);
      ctx.lineTo(x0 + R, y);
      ctx.stroke();
    }
    for (let i = 0; i < rows; i++) {
      const yb = y0 - (i / rows) * R;
      const yt = y0 - ((i + 1) / rows) * R;
      const half = Math.sqrt(Math.max(0, R * R - (y0 - yb) * (y0 - yb)));
      const n = Math.max(2, Math.round((half * 2) / 14));
      for (let k = 1; k < n; k++) {
        const x = x0 - half + ((k + (i % 2) * 0.5) / n) * half * 2;
        ctx.beginPath();
        ctx.moveTo(x, yb);
        ctx.lineTo(x, yt);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(x0 - R, y0);
    ctx.arc(x0, y0, R, Math.PI, 0);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // the doorway: a little tunnel of blocks with a dark arch and a warm glow inside
    const dw = 12;
    ctx.beginPath();
    ctx.moveTo(x0 + 4 - dw, y0 + 4);
    ctx.lineTo(x0 + 4 - dw, y0 - 8);
    ctx.arc(x0 + 4, y0 - 8, dw, Math.PI, 0);
    ctx.lineTo(x0 + 4 + dw, y0 + 4);
    ctx.closePath();
    ctx.fillStyle = '#e8f0f6';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + 4 - dw * 0.62, y0 + 4);
    ctx.lineTo(x0 + 4 - dw * 0.62, y0 - 7);
    ctx.arc(x0 + 4, y0 - 7, dw * 0.62, Math.PI, 0);
    ctx.lineTo(x0 + 4 + dw * 0.62, y0 + 4);
    ctx.closePath();
    const dg = ctx.createRadialGradient(x0 + 4, y0 - 2, 1, x0 + 4, y0 - 4, dw);
    dg.addColorStop(0, '#ffb84a');
    dg.addColorStop(0.5, '#6a3a1a');
    dg.addColorStop(1, '#1a1020');
    ctx.fillStyle = dg;
    ctx.fill();
    // snow on top and its gloss
    shine(ctx, x0 - R * 0.35, y0 - R * 0.72, R * 0.3, R * 0.12, 0.7, -0.4);
    glint(ctx, x0 - R * 0.55, y0 - R * 0.55, 4, 0.9);
    glint(ctx, x0 + R * 0.6, y0 - R * 0.45, 3, 0.7);
  },
});

registerTopping('snowBlockCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust built of packed snow blocks laid round it like an igloo's bottom course: white blocks, blue in their
    // joints, sparkling, the bake showing warm between them here and there
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + 0.02;
      const a1 = ((i + 1) / n) * TAU - 0.02;
      if (rand() < 0.15) continue;
      ctx.beginPath();
      ctx.arc(C, C, PIZZA_R * 0.98, a0, a1);
      ctx.arc(C, C, PIZZA_R * 0.82, a1, a0, true);
      ctx.closePath();
      const mid = (a0 + a1) / 2;
      const lit = 0.5 + 0.5 * -Math.cos(mid + 0.9);
      ctx.fillStyle = rgba(lit > 0.5 ? '#ffffff' : '#d4e4f0', 0.9);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = rgba('#4a6f98', 0.9);
      ctx.stroke();
      if (rand() < 0.6) glint(ctx, C + Math.cos(mid) * PIZZA_R * 0.9, C + Math.sin(mid) * PIZZA_R * 0.9, 2.2, 0.8);
    }
    ctx.restore();
  },
});
