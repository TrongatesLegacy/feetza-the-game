// The kitchen and the tables of the shop's world (cardShop.ts: the Trattoria after closing), for the pizzas' own
// Legendaries (Second Helping, Pizza Angel, Second Oven, Pizza Party, Head Chef, Hand of Dough, Michelin Star, The
// Last Slice, Saffron Crown, Sixth Sense): the kitchen's things painted with the kit, so these cards share their props
// as the shop's cards share the counter. A wooden peel, a china plate, a chef's toque, party bunting and hats, a cake
// stand, a slice of pizza standing on its own. Card units (a full card is 560 × 600).

import { type R, castShadow, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { woodGrain } from '../../art/scene/materials';
import { goldSolid } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { pizzaDisc } from './cardBits';

/** The ink width for the set's soft things (a toque, a hat): the card's line, a touch lighter. */
const INK = 1.8;

/**
 * A baker's wooden peel (the paddle pizzas go in and out of the oven on): its round blade centred on (x, y), `w`
 * across, seen from above at `squash`, its handle running out along `ang` (radians) for `len`. Olive wood, floured,
 * the light along its near edge.
 */
export function peel(ctx: Ctx, r: R, x: number, y: number, w: number, ang: number, len: number, squash = 0.36): void {
  const hw = w / 2;
  const hh = hw * squash;
  const hx = x + Math.cos(ang) * hw * 0.92;
  const hy = y + Math.sin(ang) * hh * 0.92;
  const ex = hx + Math.cos(ang) * len;
  const ey = hy + Math.sin(ang) * len;
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const pole = (c: Ctx) => {
    c.beginPath();
    c.moveTo(hx + nx * 7, hy + ny * 7);
    c.lineTo(ex + nx * 6, ey + ny * 6);
    c.lineTo(ex - nx * 6, ey - ny * 6);
    c.lineTo(hx - nx * 7, hy - ny * 7);
    c.closePath();
  };
  castShadow(ctx, pole, 6, 8, 0.35);
  solid(ctx, pole, { x: Math.min(hx, ex) - 8, y: Math.min(hy, ey) - 8, w: Math.abs(ex - hx) + 16, h: Math.abs(ey - hy) + 16 }, 'wood', '#b07a42', { line: INK, depth: 0 });
  const blade = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y, hw, hh, 0, 0, Math.PI * 2);
  };
  castShadow(ctx, blade, 6, 8, 0.4);
  solid(ctx, blade, { x: x - hw, y: y - hh, w, h: hh * 2 }, 'wood', '#c08a50', { line: 2, depth: 0 });
  within(ctx, blade, () => {
    woodGrain(ctx, r, { x: x - hw, y: y - hh, w, h: hh * 2 }, '#c08a50', false, 0.5);
    ctx.fillStyle = rgba('#fff8ea', 0.22);
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.arc(x + (r() - 0.5) * w * 0.9, y + (r() - 0.5) * hh * 1.8, 1 + r() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.save();
  ctx.strokeStyle = rgba('#ffe8c0', 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, hw - 2, hh - 1.5, 0, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.restore();
}

/** A white china plate lying on a table, centred on (x, y), `w` across, seen at `squash`: its well, its rim, a gold
 *  line round it, the light's gloss on the far rim. */
export function plate(ctx: Ctx, x: number, y: number, w: number, squash = 0.32, line = '#c8963a'): void {
  const rx = w / 2;
  const ry = rx * squash;
  const body = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  };
  groundShadow(ctx, x + w * 0.04, y + ry * 0.4, rx * 1.02, ry * 0.7, 0.5);
  ctx.fillStyle = '#a8a4a4';
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.14, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  solid(ctx, body, { x: x - rx, y: y - ry, w, h: ry * 2 }, 'enamel', '#f6f2ea', { line: 1.6, depth: 0 });
  ctx.fillStyle = rgba('#8a8aa0', 0.16);
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.05, rx * 0.68, ry * 0.66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(line, 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.35, y - ry * 0.72, rx * 0.3, ry * 0.1, -0.08, 0, Math.PI * 2);
  ctx.fill();
}

/** A chef's toque: a tall pleated white hat puffed at its crown, on a band; (x, y) the middle of its band's foot, `w`
 *  across the band. */
export function toque(ctx: Ctx, x: number, y: number, w: number): void {
  const bh = w * 0.32;
  const top = y - bh - w * 0.95;
  const crown = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - w / 2, y - bh + 2);
    c.bezierCurveTo(x - w * 0.62, y - bh - w * 0.4, x - w * 0.95, top + w * 0.2, x - w * 0.55, top + w * 0.02);
    c.bezierCurveTo(x - w * 0.42, top - w * 0.22, x - w * 0.1, top - w * 0.2, x, top - w * 0.06);
    c.bezierCurveTo(x + w * 0.12, top - w * 0.24, x + w * 0.48, top - w * 0.2, x + w * 0.56, top + w * 0.04);
    c.bezierCurveTo(x + w * 0.95, top + w * 0.22, x + w * 0.62, y - bh - w * 0.4, x + w / 2, y - bh + 2);
    c.closePath();
  };
  const box = { x: x - w * 0.95, y: top - w * 0.24, w: w * 1.9, h: y - top + w * 0.24 };
  castShadow(ctx, crown, 6, 10, 0.35);
  solid(ctx, crown, box, 'canvas', '#fbf8f2', { line: INK, depth: 0, texA: 0.12 });
  within(ctx, crown, () => {
    // the pleats: soft folds running up from the band, fanning out into the puff
    for (let i = -3; i <= 3; i++) {
      const fx = x + (i / 3) * w * 0.45;
      const g = ctx.createLinearGradient(fx - 6, 0, fx + 6, 0);
      g.addColorStop(0, rgba('#8890a8', 0));
      g.addColorStop(0.5, rgba('#8890a8', 0.35));
      g.addColorStop(1, rgba('#8890a8', 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(fx, y - bh);
      ctx.quadraticCurveTo(fx + i * 4, y - bh - w * 0.5, fx + i * w * 0.12, top + w * 0.1);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, rgba('#ffffff', 0.3));
    g.addColorStop(0.6, rgba('#ffffff', 0));
    g.addColorStop(1, rgba('#5a6080', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
  });
  rim(ctx, crown, 0.4, 3);
  const band = (c: Ctx) => {
    c.beginPath();
    c.roundRect(x - w / 2, y - bh, w, bh, 3);
  };
  solid(ctx, band, { x: x - w / 2, y: y - bh, w, h: bh }, 'canvas', '#f2eee6', { line: INK, depth: 0, texA: 0.12 });
  within(ctx, band, () => {
    ctx.fillStyle = rgba('#5a6080', 0.18);
    ctx.fillRect(x + w * 0.1, y - bh, w * 0.4, bh);
  });
}

/** Party bunting strung from (x0, y0) to (x1, y1), sagging by `sag`: triangle flags in `cols`, each lit on its left
 *  and shaded on its right, the string over them. */
export function bunting(ctx: Ctx, r: R, x0: number, y0: number, x1: number, y1: number, sag: number, cols: string[], size = 22): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag];
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (size * 1.25)));
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at((i + 0.12) / n);
    const [bx, by] = at((i + 0.88) / n);
    const mx = (ax + bx) / 2 + (r() - 0.5) * 3;
    const my = (ay + by) / 2 + size * (1.1 + r() * 0.15);
    const flag = (c: Ctx) => {
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.lineTo(mx, my);
      c.closePath();
    };
    const box = { x: Math.min(ax, mx) - 2, y: Math.min(ay, by), w: Math.abs(bx - ax) + 4, h: my - Math.min(ay, by) };
    castShadow(ctx, flag, 3, 4, 0.3);
    solid(ctx, flag, box, 'canvas', cols[i % cols.length], { line: 1.4, depth: 0, texA: 0.2 });
    within(ctx, flag, () => {
      const g = ctx.createLinearGradient(ax, 0, bx, 0);
      g.addColorStop(0, rgba('#ffffff', 0.25));
      g.addColorStop(1, rgba('#1a0810', 0.3));
      ctx.fillStyle = g;
      ctx.fillRect(box.x, box.y, box.w, box.h);
    });
  }
  ctx.strokeStyle = '#efe2c8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const [px, py] = at(i / 24);
    if (!i) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

/** A paper party hat (a striped cone with a pompom), its brim's middle at (x, y), `h` tall, leaning `lean`. */
export function partyHat(ctx: Ctx, x: number, y: number, h: number, col: string, stripe = '#fff4d8', lean = 0): void {
  const w = h * 0.62;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  const cone = (c: Ctx) => {
    c.beginPath();
    c.moveTo(-w / 2, 0);
    c.quadraticCurveTo(0, w * 0.16, w / 2, 0);
    c.lineTo(0, -h);
    c.closePath();
  };
  castShadow(ctx, cone, 3, 5, 0.35);
  solid(ctx, cone, { x: -w / 2, y: -h, w, h: h + w * 0.1 }, 'canvas', col, { line: 1.6, depth: 0, texA: 0.15 });
  within(ctx, cone, () => {
    ctx.strokeStyle = rgba(stripe, 0.9);
    ctx.lineWidth = h * 0.09;
    for (let i = 1; i < 5; i++) {
      const yy = -h + (h * i) / 5;
      ctx.beginPath();
      ctx.moveTo(-w, yy + h * 0.18);
      ctx.lineTo(w, yy - h * 0.12);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, rgba('#ffffff', 0.25));
    g.addColorStop(1, rgba('#1a0810', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -h, w, h + 4);
  });
  const pr = h * 0.13;
  const pg = ctx.createRadialGradient(-pr * 0.4, -h - pr * 0.4, 0, 0, -h, pr * 1.2);
  pg.addColorStop(0, '#ffffff');
  pg.addColorStop(1, stripe);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, -h, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#3a1a10', 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** A cake stand on the table (its foot at (x, y)): a gold pedestal raising a china plate `w` across to `h` above the
 *  table. Returns the plate's centre (where what it holds sits). */
export function cakeStand(ctx: Ctx, x: number, y: number, w: number, h: number): [number, number] {
  const top = y - h;
  groundShadow(ctx, x + 6, y + 2, w * 0.34, 6, 0.5);
  const stem = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y - 3, w * 0.22, w * 0.05, 0, 0, Math.PI * 2);
    c.moveTo(x - w * 0.05, y - 6);
    c.bezierCurveTo(x - w * 0.02, y - h * 0.4, x - w * 0.08, top + h * 0.3, x - w * 0.04, top + 6);
    c.lineTo(x + w * 0.04, top + 6);
    c.bezierCurveTo(x + w * 0.08, top + h * 0.3, x + w * 0.02, y - h * 0.4, x + w * 0.05, y - 6);
    c.closePath();
  };
  castShadow(ctx, stem, 4, 6, 0.4);
  goldSolid(ctx, stem, { x: x - w * 0.22, y: top, w: w * 0.44, h }, { line: 1.6, polish: 0.5 });
  plate(ctx, x, top, w, 0.26);
  return [x, top];
}

/**
 * A pizza with slices gone: the pie `w` across centred on (x, y) at `squash`, the wedges between each pair of angles
 * in `gone` cut out of it (on the squashed ellipse, radians from the right going round clockwise). What's under it
 * shows through the gaps.
 */
export function pizzaCut(ctx: Ctx, id: string, x: number, y: number, w: number, squash: number, gone: [number, number][]): void {
  const m = ctx.getTransform();
  const [c, g] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  g.setTransform(m);
  pizzaDisc(g, id, x, y, w, squash);
  g.globalCompositeOperation = 'destination-out';
  for (const [a0, a1] of gone) {
    g.beginPath();
    g.moveTo(x, y);
    g.ellipse(x, y, w * 0.56, w * squash * 0.56, 0, a0, a1);
    g.closePath();
    g.fill();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

/**
 * One slice of pizza lying on its side, tip to the left, seen from the front (as it sits on a plate): the cheese
 * and toppings on its top, the bready crust at its back end. (x, y): the middle of its underside; `w` long.
 */
export function slice(ctx: Ctx, r: R, x: number, y: number, w: number, top = '#f4c24a', sauce = '#c8321a'): void {
  const h = w * 0.34;
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const body = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x0, y - 2);
    c.lineTo(x1 - w * 0.1, y - h * 0.62);
    c.lineTo(x1 - w * 0.1, y);
    c.closePath();
  };
  // the slice's top face: a wedge seen from just above, cheese over sauce
  const face = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x0, y - 2);
    c.quadraticCurveTo(x - w * 0.1, y - h * 0.62, x1 - w * 0.12, y - h * 1.05);
    c.lineTo(x1 - w * 0.06, y - h * 0.52);
    c.closePath();
  };
  castShadow(ctx, body, 4, 6, 0.4);
  solid(ctx, body, { x: x0, y: y - h, w, h }, 'wood', '#d8a058', { line: INK, depth: 0 });
  solid(ctx, face, { x: x0, y: y - h * 1.1, w, h: h * 1.1 }, 'plastic', top, { line: INK, depth: 0, spec: false });
  within(ctx, face, () => {
    ctx.fillStyle = rgba(sauce, 0.45);
    ctx.fillRect(x0, y - h * 1.1, w, h * 0.25);
    // pepperoni rounds and a little basil
    for (const [u, v, s] of [
      [0.42, 0.42, 0.13],
      [0.66, 0.66, 0.15],
      [0.24, 0.18, 0.1],
    ] as const) {
      const px = x0 + w * u;
      const py = y - 2 - h * v;
      ctx.fillStyle = mix(sauce, '#7a1408', 0.3);
      ctx.beginPath();
      ctx.ellipse(px, py, w * s * 0.5, w * s * 0.24, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#ffb0a0', 0.5);
      ctx.beginPath();
      ctx.ellipse(px - w * s * 0.15, py - w * s * 0.06, w * s * 0.14, w * s * 0.06, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3f9a3a';
    ctx.beginPath();
    ctx.ellipse(x0 + w * 0.52, y - h * 0.62, 6, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  });
  // the crust at its back: a puffed golden rim standing up
  const crust = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x1 - w * 0.1, y - h * 0.55, w * 0.075, h * 0.62, 0.1, 0, Math.PI * 2);
  };
  solid(ctx, crust, { x: x1 - w * 0.19, y: y - h * 1.2, w: w * 0.18, h: h * 1.25 }, 'wood', '#d89a50', { line: INK, depth: 0 });
  rim(ctx, face, 0.4, 2);
  void r;
}
