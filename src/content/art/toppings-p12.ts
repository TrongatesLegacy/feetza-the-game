// Toppings for the pizza plan's Act 5 Legendaries (src/content/pizzas/legendaries/act5.ts), drawn as the game's centrepieces:
// - Queen's Glide (the Rink, the Queen of the Rink): a rink of glossy mascarpone polished like ice and carved with the
//   skates' figure-eights; ribbons of roast pepper glazed bright as the rink's neon tubes (pink, gold, cyan and violet)
//   swooping across it; stars of roast yellow pepper; a burrata ball wrapped in silver leaf and faceted like the mirror
//   ball, at the back of the pie; pink peppercorns and silver dragées for sequins; a crust piped with the rink's barrier in pink and gold, the Queen's crown at its back.
// - Brain Freeze (the Rink's diner booth, Milkshake Max): a strawberry milkshake swirled with vanilla and frosted with
//   ice; piped rosettes of whipped cream; glossy maraschino cherries on their stems; two striped straws laid across the
//   back; ice crystals scattered over it; a crust sugared with frost, icicles of sugar hanging off its front.
// - Kraken's Hoard (the Pier, the Kraken): a squid-ink sea, wine-dark and shimmering; the Kraken's grilled tentacles
//   curling in over it, suckers and all; doubloons of saffron potato stamped with a cross; mozzarella pearls with an
//   oyster's sheen; black mussels open on their orange flesh; a crust crusted like a pier post with barnacles and salt.
//
// Piece toppings draw one piece centred at the origin, already placed and turned by the caller. Overlays (count 1)
// reset the transform and paint across the 400×400 top. Every topping is wrapped in save/restore by the caller.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { registerTopping } from '../../art/registry';
import { type Ctx, blob, ellipse, rgba } from '../../art/util';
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
function glint(ctx: Ctx, x: number, y: number, r: number, a = 0.9): void {
  ctx.fillStyle = rgba('#ffffff', a);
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

// ════════════════════════════ Queen's Glide ════════════════════════════

/** The rink's neon: pink, gold and cyan. */
const NEON = ['#ff3fa4', '#ffd23f', '#39f3ff'];

registerTopping('rinkIce', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a rink of mascarpone and white chocolate, polished glossy as fresh ice: cool and pale, the rink's neon caught in
    // it (pink from one side, cyan from the other), carved with the skates' figure-eights and swoops, frost in the
    // carved grooves, a long gloss where the light lies on it
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - 34, C - 40, 10, C, C, R);
    g.addColorStop(0, '#fbfcff');
    g.addColorStop(0.55, '#e6ecf8');
    g.addColorStop(1, '#bcc6de');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the neon in the ice
    ctx.globalCompositeOperation = 'lighter';
    cloud(ctx, C - R * 0.75, C + R * 0.1, R * 0.9, '#ff3fa4', 0.26);
    cloud(ctx, C + R * 0.8, C - R * 0.05, R * 0.9, '#39f3ff', 0.24);
    cloud(ctx, C + R * 0.1, C + R * 0.85, R * 0.7, '#ffd23f', 0.14);
    cloud(ctx, C - R * 0.2, C - R * 0.8, R * 0.6, '#b43cff', 0.16);
    ctx.globalCompositeOperation = 'source-over';
    // the skates' tracks: figure-eights and long swoops carved into it, each a groove (a shadowed edge and a bright
    // lip) with frost dusted along it
    const track = (pts: [number, number][]) => {
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      };
      path();
      ctx.strokeStyle = rgba('#7a84a8', 0.6);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.save();
      ctx.translate(-0.8, -1.1);
      path();
      ctx.strokeStyle = rgba('#ffffff', 0.85);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      for (let i = 0; i < pts.length; i += 3) {
        if (rand() < 0.5) continue;
        ctx.fillStyle = rgba('#ffffff', 0.6);
        ctx.beginPath();
        ctx.arc(pts[i][0] + (rand() - 0.5) * 3, pts[i][1] + (rand() - 0.5) * 3, 0.6 + rand() * 0.8, 0, TAU);
        ctx.fill();
      }
    };
    const eight = (cx: number, cy: number, w: number, h: number, rot: number) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 80; i++) {
        const t = (i / 80) * TAU;
        const x = Math.sin(t) * w;
        const y = Math.sin(t) * Math.cos(t) * h;
        pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
      }
      track(pts);
    };
    eight(C - 24, C + 30, 70, 90, 0.35);
    eight(C + 40, C - 20, 56, 70, -0.6);
    // long swoops across the rink, as a skater carves round it
    for (let k = 0; k < 4; k++) {
      const a0 = rand() * TAU;
      const r0 = R * (0.55 + rand() * 0.3);
      const pts: [number, number][] = [];
      for (let i = 0; i <= 40; i++) {
        const a = a0 + (i / 40) * (1.6 + rand() * 0.02);
        const r = r0 + Math.sin(i * 0.2) * 8;
        pts.push([C + Math.cos(a) * r, C + Math.sin(a) * r * 0.92]);
      }
      track(pts);
    }
    // frost and the ice's fine scratches
    for (let i = 0; i < 70; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      ctx.strokeStyle = rgba(rand() < 0.5 ? '#ffffff' : '#a8b4d0', 0.35);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      const ang = rand() * TAU;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * (3 + rand() * 6), y + Math.sin(ang) * (3 + rand() * 6));
      ctx.stroke();
    }
    // the polish: a long gloss lying across it
    const gl = ctx.createLinearGradient(C - R, C - R, C + R * 0.3, C + R * 0.4);
    gl.addColorStop(0, 'rgba(255,255,255,0)');
    gl.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    gl.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.ellipse(C - R * 0.25, C - R * 0.3, R * 0.95, R * 0.22, -0.7, 0, TAU);
    ctx.fill();
    ctx.restore();
  },
});

registerTopping('neonRibbons', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // ribbons of roast pepper glazed bright as the rink's neon tubes, laid in the swoops a skater carves: each glowing
    // out over the ice, its own colour, a hot white core down its middle, a little char where the pepper blistered
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R - 2);
    const ribbons: { pts: [number, number][]; col: string }[] = [];
    // (each a long S-swoop from one side of the rink to the other, as a skater carves it)
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * TAU + 0.35 + rand() * 0.25;
      const a1 = a0 + Math.PI + (rand() - 0.5) * 0.9;
      const p0: [number, number] = [C + Math.cos(a0) * R * 0.84, C + Math.sin(a0) * R * 0.84];
      const p1: [number, number] = [C + Math.cos(a1) * R * 0.84, C + Math.sin(a1) * R * 0.84];
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const amp = 22 + rand() * 14;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        // (each kept off the middle by its own offset, so they spread over the rink rather than cross in one place)
        const w = Math.sin(u * TAU) * amp * Math.sin(u * Math.PI) + (k - 1.5) * 30 * Math.sin(u * Math.PI);
        pts.push([p0[0] + dx * u + nx * w, p0[1] + dy * u + ny * w]);
      }
      ribbons.push({ pts, col: k === 3 ? '#b43cff' : NEON[k] });
    }
    const line = (pts: [number, number][]) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    };
    // the glow on the ice first, under them all
    ctx.globalCompositeOperation = 'lighter';
    for (const r of ribbons) {
      line(r.pts);
      ctx.strokeStyle = rgba(r.col, 0.2);
      ctx.lineWidth = 30;
      ctx.stroke();
      ctx.strokeStyle = rgba(r.col, 0.26);
      ctx.lineWidth = 18;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const r of ribbons) {
      // its shadow, its edge, the glazed pepper, the hot core
      ctx.save();
      ctx.translate(1.4, 2.2);
      line(r.pts);
      ctx.strokeStyle = rgba('#14081e', 0.3);
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.restore();
      line(r.pts);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 12.4;
      ctx.stroke();
      ctx.strokeStyle = r.col;
      ctx.lineWidth = 9.6;
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.8);
      ctx.lineWidth = 3;
      ctx.stroke();
      // a few blisters of char along it
      for (let i = 4; i < r.pts.length - 4; i += 5) {
        if (rand() < 0.45) continue;
        ctx.fillStyle = rgba('#3a1a10', 0.45);
        ellipse(ctx, r.pts[i][0] + (rand() - 0.5) * 3, r.pts[i][1] + (rand() - 0.5) * 3, 1.6 + rand(), 1, rand() * 3);
        ctx.fill();
      }
      // its ends, rounded and a little brighter
      for (const e of [r.pts[0], r.pts[r.pts.length - 1]]) {
        ctx.fillStyle = rgba('#ffffff', 0.8);
        ctx.beginPath();
        ctx.arc(e[0], e[1], 1.6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  },
});

registerTopping('mirrorBurrata', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a burrata ball wrapped in silver leaf, faceted like the rink's mirror ball, at the back of the pie: rows of
    // little mirrors, each catching its own light (most silver, a few the rink's neon), the cream of the burrata
    // spilling out round its foot, glints flashing off it
    const x0 = C;
    const y0 = C + BACK_DY;
    const r = 34;
    // its stracciatella spilling out round it
    ctx.beginPath();
    ctx.ellipse(x0, y0 + r * 0.72, r * 1.25, r * 0.38, 0, 0, TAU);
    drop(ctx, 0.22, 1, 2);
    const gs = ctx.createRadialGradient(x0 - 8, y0 + r * 0.6, 2, x0, y0 + r * 0.72, r * 1.25);
    gs.addColorStop(0, '#fffdf4');
    gs.addColorStop(0.7, '#f6ecd8');
    gs.addColorStop(1, '#e2d2b4');
    ctx.fillStyle = gs;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = rgba('#ffffff', 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const a = -0.3 + (i / 8) * Math.PI * 1.6 + Math.PI * 0.1;
      ctx.arc(x0 + Math.cos(a) * r * 0.9, y0 + r * 0.72 + Math.sin(a) * r * 0.22, 3 + rand() * 2, 0, Math.PI);
      ctx.stroke();
    }
    // the ball
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    drop(ctx, 0.4, 2.5, 3.5);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    ctx.clip();
    const gb = ctx.createRadialGradient(x0 - r * 0.4, y0 - r * 0.45, 2, x0, y0, r);
    gb.addColorStop(0, '#ffffff');
    gb.addColorStop(0.45, '#c8ccd8');
    gb.addColorStop(1, '#5a5e70');
    ctx.fillStyle = gb;
    ctx.fillRect(x0 - r, y0 - r, r * 2, r * 2);
    // the facets: rows of mirrors on a sphere (latitude bands, each split by longitude), each lit its own way
    const rows = 9;
    for (let i = 0; i < rows; i++) {
      const la0 = -Math.PI / 2 + (i / rows) * Math.PI;
      const la1 = -Math.PI / 2 + ((i + 1) / rows) * Math.PI;
      const ring = Math.max(1, Math.round(Math.cos((la0 + la1) / 2) * 12));
      for (let j = 0; j < ring; j++) {
        const lo0 = -Math.PI / 2 + (j / ring) * Math.PI;
        const lo1 = -Math.PI / 2 + ((j + 1) / ring) * Math.PI;
        const pt = (la: number, lo: number): [number, number] => [x0 + Math.sin(lo) * Math.cos(la) * r, y0 + Math.sin(la) * r];
        const q = [pt(la0, lo0), pt(la0, lo1), pt(la1, lo1), pt(la1, lo0)];
        ctx.beginPath();
        ctx.moveTo(q[0][0], q[0][1]);
        for (const p of q.slice(1)) ctx.lineTo(p[0], p[1]);
        ctx.closePath();
        const lit = Math.max(0, -Math.sin((la0 + la1) / 2) * 0.5 - Math.sin((lo0 + lo1) / 2) * 0.5) + rand() * 0.45;
        const tint = rand();
        ctx.fillStyle = tint < 0.1 ? rgba(NEON[0], 0.75) : tint < 0.18 ? rgba(NEON[2], 0.7) : tint < 0.23 ? rgba(NEON[1], 0.7) : rgba(lit > 0.6 ? '#ffffff' : lit > 0.35 ? '#d8dce6' : '#9aa0b4', 0.55 + lit * 0.4);
        ctx.fill();
        ctx.strokeStyle = rgba('#2a2c3a', 0.55);
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, TAU);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its glints
    glint(ctx, x0 - r * 0.42, y0 - r * 0.48, 9, 0.95);
    glint(ctx, x0 + r * 0.5, y0 - r * 0.1, 5, 0.8);
    glint(ctx, x0 - r * 0.05, y0 + r * 0.45, 4, 0.7);
    shine(ctx, x0 - r * 0.32, y0 - r * 0.4, r * 0.28, r * 0.14, 0.4);
  },
});

piece('sequinPeppercorns', 2.1, {
  count: 18,
  minDist: 14,
  draw(ctx, rand) {
    // sequins: a pink peppercorn (its papery skin crinkled) or a silver dragée, catching the light
    const silver = rand() < 0.4;
    const r = silver ? 2.2 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    drop(ctx, 0.3, 0.6, 0.9);
    const g = ctx.createRadialGradient(-r * 0.4, -r * 0.45, 0.2, 0, 0, r);
    if (silver) {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#c4c8d4');
      g.addColorStop(1, '#5a5e6e');
    } else {
      g.addColorStop(0, '#ffc0d4');
      g.addColorStop(0.5, '#ff4f8c');
      g.addColorStop(1, '#a01848');
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (!silver) {
      ctx.strokeStyle = rgba('#7a0c30', 0.5);
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.1);
      ctx.quadraticCurveTo(0, r * 0.4, r * 0.6, -r * 0.2);
      ctx.stroke();
    }
    shine(ctx, -r * 0.35, -r * 0.4, r * 0.35, r * 0.2, 0.85);
  },
});

piece('starPeppers', 2.3, {
  count: 6,
  minDist: 56,
  draw(ctx, rand) {
    // a star cut from roast yellow pepper, glossy and a little blistered: the rink's sparkle on the ice
    const R1 = 8.5;
    const R0 = 3.8;
    ctx.rotate(rand() * TAU);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * TAU;
      const r = i % 2 ? R0 : R1;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    drop(ctx, 0.35, 1.2, 1.8);
    const g = ctx.createRadialGradient(-2, -3, 0.5, 0, 0, R1);
    g.addColorStop(0, '#fff6b0');
    g.addColorStop(0.5, '#ffd23f');
    g.addColorStop(1, '#c88a08');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = rgba('#7a4a04', 0.35);
    ellipse(ctx, 2, 2.5, 1.8, 1, 0.5);
    ctx.fill();
    shine(ctx, -1.8, -3, 1.8, 0.9, 0.85);
  },
});

registerTopping('queenCrust', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // the crust piped round with the rink's barrier, bands of pink and gold glaze, and at its back the Queen's crown
    // in gold pastry, set with sequins
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU;
      const a1 = ((i + 1) / n) * TAU;
      ctx.beginPath();
      ctx.arc(C, C, PIZZA_R * 0.97, a0, a1);
      ctx.arc(C, C, PIZZA_R * 0.83, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = rgba(i % 2 ? '#ffd23f' : '#ff3fa4', 0.34);
      ctx.fill();
    }
    // the glaze's gloss, catching the light at the top left
    ctx.beginPath();
    ctx.arc(C, C, PIZZA_R * 0.92, Math.PI * 1.05, Math.PI * 1.55);
    ctx.strokeStyle = rgba('#ffffff', 0.55);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    // the crown at the back of the crust
    ctx.save();
    ctx.translate(C, C - PIZZA_R * 0.9);
    const w = 30;
    ctx.beginPath();
    ctx.moveTo(-w, 6);
    for (let i = 0; i <= 4; i++) {
      const x = -w + (i * 2 * w) / 4;
      ctx.lineTo(x, i % 2 ? -6 : -20 - (i === 2 ? 6 : 0));
    }
    ctx.lineTo(w, 6);
    ctx.quadraticCurveTo(0, 11, -w, 6);
    ctx.closePath();
    drop(ctx, 0.4, 1.6, 2.4);
    const g = ctx.createLinearGradient(0, -26, 0, 10);
    g.addColorStop(0, '#fff6b0');
    g.addColorStop(0.45, '#ffd23f');
    g.addColorStop(1, '#b8780a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (const [x, col] of [[-16, NEON[0]], [0, NEON[2]], [16, NEON[0]]] as [number, string][]) {
      ctx.beginPath();
      ctx.arc(x, 1, 3.2, 0, TAU);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      shine(ctx, x - 1, 0, 1.2, 0.7, 0.8);
    }
    for (const x of [-w, 0, w]) glint(ctx, x, x === 0 ? -26 : -20, 3.4, 0.85);
    ctx.restore();
  },
});

// ════════════════════════════ Brain Freeze ════════════════════════════

registerTopping('shakeSwirl', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a strawberry milkshake, thick and pink, swirled through with vanilla in a long spiral, flecked with strawberry,
    // frosted at its edge where it's colder, glossy where the light lies on it
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - 30, C - 36, 8, C, C, R);
    g.addColorStop(0, '#ffd6e4');
    g.addColorStop(0.6, '#ff9cc0');
    g.addColorStop(1, '#e8689a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the vanilla spiral: a soft wide band with a bright crest, turning in to the middle
    const spiral = (w: number, col: string, a: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 160;
        const ang = u * TAU * 2.6 + 0.4;
        const rr = R * (0.95 - u * 0.86);
        const x = C + Math.cos(ang) * rr;
        const y = C + Math.sin(ang) * rr * 0.96;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = w;
      ctx.stroke();
    };
    spiral(22, '#fff4ec', 0.5);
    spiral(12, '#fffaf4', 0.75);
    ctx.save();
    ctx.translate(-1.2, -1.6);
    spiral(3, '#ffffff', 0.8);
    ctx.restore();
    ctx.save();
    ctx.translate(2, 3);
    spiral(2, '#c84a7a', 0.3);
    ctx.restore();
    // strawberry flecks and seeds
    for (let i = 0; i < 50; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      ctx.fillStyle = rand() < 0.7 ? rgba('#d01a4a', 0.55) : rgba('#ffe68a', 0.7);
      blob(ctx, C + Math.cos(a) * d, C + Math.sin(a) * d, 0.8 + rand() * 1.8, 0.6, rand, 5);
      ctx.fill();
    }
    // frost round the edge, where it's coldest
    const fr = ctx.createRadialGradient(C, C, R * 0.7, C, C, R);
    fr.addColorStop(0, 'rgba(240,248,255,0)');
    fr.addColorStop(1, 'rgba(240,248,255,0.55)');
    ctx.fillStyle = fr;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    for (let i = 0; i < 60; i++) {
      const a = rand() * TAU;
      const d = R * (0.82 + rand() * 0.18);
      ctx.fillStyle = rgba('#ffffff', 0.5 + rand() * 0.4);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.5 + rand() * 1.1, 0, TAU);
      ctx.fill();
    }
    // its gloss
    shine(ctx, C - R * 0.38, C - R * 0.42, R * 0.42, R * 0.12, 0.35, -0.7);
    ctx.restore();
  },
});

piece('whipRosettes', 2.5, {
  count: 6,
  minDist: 62,
  draw(ctx, rand) {
    // a rosette of whipped cream piped from a star tip: ridged petals twisting up to a soft peak, cool shadows in its
    // folds, a bright crest on each ridge
    const lobes = 8;
    const R0 = 9.5;
    const tw = rand() * 0.6;
    ctx.beginPath();
    for (let i = 0; i <= lobes * 6; i++) {
      const a = (i / (lobes * 6)) * TAU + tw;
      const r = R0 * (0.86 + 0.14 * Math.cos(a * lobes));
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.9;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    drop(ctx, 0.28, 1, 1.8);
    const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, R0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#fbf2f4');
    g.addColorStop(1, '#e2cbd6');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(INK, 0.75);
    ctx.stroke();
    // the twisting ridges, in to the peak
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * TAU + tw;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R0 * 0.95, Math.sin(a) * R0 * 0.86);
      ctx.quadraticCurveTo(Math.cos(a + 0.6) * R0 * 0.55, Math.sin(a + 0.6) * R0 * 0.5, Math.cos(a + 1.1) * 1.5, Math.sin(a + 1.1) * 1.5 - 1);
      ctx.strokeStyle = rgba('#c8a8ba', 0.55);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.save();
      ctx.translate(-0.6, -0.7);
      ctx.strokeStyle = rgba('#ffffff', 0.85);
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    }
    // the peak
    ctx.beginPath();
    ctx.ellipse(-0.5, -1.5, 2.6, 2.2, 0, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    shine(ctx, -3, -3.5, 2.6, 1.2, 0.8);
  },
});

piece('shakeCherry', 2.6, {
  count: 3,
  minDist: 70,
  draw(ctx, rand) {
    // a maraschino cherry, glossy deep red, its stem curling up and away: Milkshake Max's own cherry on top
    const r = 7.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.6);
    ctx.bezierCurveTo(r * 0.3, -r * 1.3, r * 1.1, -r * 1.7, r * 1.6 + rand() * 2, -r * 2.2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = '#6a8a2a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.92, 0, 0, TAU);
    drop(ctx, 0.4, 1.4, 2.2);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 0.5, 0, 0, r * 1.1);
    g.addColorStop(0, '#ff7a8a');
    g.addColorStop(0.45, '#e5242f');
    g.addColorStop(1, '#6a0612');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its dimple where the stem goes in
    ctx.strokeStyle = rgba('#5a0410', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -r * 0.55, 1.8, 0.2, Math.PI - 0.2);
    ctx.stroke();
    shine(ctx, -r * 0.38, -r * 0.35, r * 0.34, r * 0.2, 0.9);
    shine(ctx, r * 0.35, r * 0.35, r * 0.16, r * 0.08, 0.35, 0.6);
  },
});

registerTopping('candyStraw', {
  count: 1,
  draw(ctx) {
    overlay(ctx);
    // two striped straws laid across the back of the pie, crossing: red and white stripes round each, shaded as a
    // tube, a drop of milkshake at the end of each
    const straw = (x0: number, y0: number, x1: number, y1: number) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const w = 9;
      ctx.save();
      ctx.translate(x0, y0);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.rect(0, -w / 2, len, w);
      drop(ctx, 0.35, 1.5, 3);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, -w / 2, len, w);
      ctx.clip();
      ctx.fillStyle = '#fff8f4';
      ctx.fillRect(0, -w / 2, len, w);
      ctx.fillStyle = '#e5242f';
      for (let x = -w; x < len + w; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, -w / 2);
        ctx.lineTo(x + 6, -w / 2);
        ctx.lineTo(x + 6 + w * 0.8, w / 2);
        ctx.lineTo(x + w * 0.8, w / 2);
        ctx.closePath();
        ctx.fill();
      }
      // the tube's shading: light along its top, shadow along its bottom
      const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.35, 'rgba(255,255,255,0)');
      g.addColorStop(0.7, 'rgba(60,0,10,0.05)');
      g.addColorStop(1, 'rgba(60,0,10,0.4)');
      ctx.fillStyle = g;
      ctx.fillRect(0, -w / 2, len, w);
      ctx.restore();
      ctx.beginPath();
      ctx.rect(0, -w / 2, len, w);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // its open end, and a drop of shake at it
      ctx.beginPath();
      ctx.ellipse(len, 0, 2.2, w / 2, 0, 0, TAU);
      ctx.fillStyle = '#d86a90';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(len + 3, w * 0.6, 3.4, 2.6, 0, 0, TAU);
      ctx.fillStyle = '#ff9cc0';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
      shine(ctx, len + 2, w * 0.45, 1.2, 0.7, 0.8, 0);
      ctx.restore();
    };
    straw(C - PIZZA_R * 0.62, C - PIZZA_R * 0.2, C + PIZZA_R * 0.18, C - PIZZA_R * 0.66);
    straw(C + PIZZA_R * 0.64, C - PIZZA_R * 0.14, C - PIZZA_R * 0.08, C - PIZZA_R * 0.7);
  },
});

piece('frostFlakes', 1.5, {
  count: 16,
  minDist: 18,
  draw(ctx, rand) {
    // an ice crystal: six arms with little barbs, pale blue-white, glinting
    const r = 3.6 + rand() * 1.4;
    const rot = rand() * TAU;
    ctx.save();
    ctx.rotate(rot);
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? '#f4fbff' : rgba('#5a7aa8', 0.6);
      ctx.lineWidth = pass ? 0.8 : 1.8;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const ex = Math.cos(a) * r;
        const ey = Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        const bx = Math.cos(a) * r * 0.6;
        const by = Math.sin(a) * r * 0.6;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.7) * r * 0.3, by + Math.sin(a + 0.7) * r * 0.3);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.7) * r * 0.3, by + Math.sin(a - 0.7) * r * 0.3);
        ctx.stroke();
      }
    }
    ctx.restore();
    glint(ctx, 0, 0, 1.8, 0.9);
  },
});

registerTopping('frostRim', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust sugared with frost: a cold pale glaze over it, crystals of sugar glinting, and icicles of sugar
    // hanging off its front edge
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const g = ctx.createRadialGradient(C, C, PIZZA_R * 0.8, C, C, PIZZA_R);
    g.addColorStop(0, 'rgba(236,246,255,0.15)');
    g.addColorStop(0.6, 'rgba(236,246,255,0.42)');
    g.addColorStop(1, 'rgba(200,222,250,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    for (let i = 0; i < 120; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.82 + rand() * 0.17);
      const x = C + Math.cos(a) * d;
      const y = C + Math.sin(a) * d;
      ctx.fillStyle = rgba(rand() < 0.5 ? '#ffffff' : '#cfe4ff', 0.6 + rand() * 0.4);
      ctx.fillRect(x - 0.8, y - 0.8, 1.2 + rand() * 1.4, 1.2 + rand() * 1.4);
    }
    ctx.restore();
    // the icicles off its front edge
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.18 + (i / 8) * Math.PI * 0.64;
      const x = C + Math.cos(a) * PIZZA_R * 0.97;
      const y = C + Math.sin(a) * PIZZA_R * 0.97;
      const L = 7 + ((i * 7) % 5) * 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 2);
      ctx.lineTo(x + 3, y - 2);
      ctx.lineTo(x + 0.4, y + L);
      ctx.closePath();
      const gi = ctx.createLinearGradient(x, y, x, y + L);
      gi.addColorStop(0, 'rgba(255,255,255,0.95)');
      gi.addColorStop(1, 'rgba(190,220,255,0.6)');
      ctx.fillStyle = gi;
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = rgba('#5a7aa8', 0.7);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = rand() * TAU;
      glint(ctx, C + Math.cos(a) * PIZZA_R * 0.9, C + Math.sin(a) * PIZZA_R * 0.9, 3 + rand() * 2, 0.85);
    }
  },
});

// ════════════════════════════ Kraken's Hoard ════════════════════════════

registerTopping('inkSea', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // a squid-ink sea, wine-dark: violet-black and glossy, the light on it moving in the deep (caustic threads of
    // violet and teal), a glimmer where the lantern catches it
    const R = PIZZA_R * 0.8;
    ctx.save();
    clipDisc(ctx, R);
    const g = ctx.createRadialGradient(C - 26, C - 30, 6, C, C, R);
    g.addColorStop(0, '#4a2462');
    g.addColorStop(0.55, '#24102e');
    g.addColorStop(1, '#0e0614');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // the caustics: soft threads of light netting the deep
    ctx.globalCompositeOperation = 'lighter';
    // (two families of wavy threads crossing, as light nets the bottom of a harbour)
    for (let fam = 0; fam < 2; fam++) {
      const ang = fam ? 0.55 : -0.75;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let k = -6; k <= 6; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 30; i++) {
          const t = (i / 30 - 0.5) * R * 2.2;
          const off = k * 16 + Math.sin(t * 0.06 + k * 1.7 + fam) * 7;
          const x = C + ca * t - sa * off;
          const y = C + sa * t + ca * off;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(fam ? '#3ad0c8' : '#9a5ad8', 0.07 + rand() * 0.07);
        ctx.lineWidth = 1.2 + rand() * 1.6;
        ctx.stroke();
      }
    }
    cloud(ctx, C + R * 0.45, C - R * 0.5, R * 0.6, '#ffb060', 0.12);
    ctx.globalCompositeOperation = 'source-over';
    // its gloss
    shine(ctx, C - R * 0.36, C - R * 0.42, R * 0.4, R * 0.1, 0.22, -0.65);
    for (let i = 0; i < 30; i++) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * R;
      ctx.fillStyle = rgba('#e8d8ff', 0.2 + rand() * 0.3);
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * d, C + Math.sin(a) * d, 0.5 + rand() * 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
});

/** A tentacle: a tapering curve (its points, its width at the root), violet on top and charred, its suckers along
 *  the inside of the curl. */
function tentacle(ctx: Ctx, pts: [number, number][], w0: number, rand: () => number): void {
  const n = pts.length;
  const width = (i: number) => w0 * (1 - (i / (n - 1)) * 0.86);
  const norm = (i: number): [number, number] => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  const outline = () => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [nx, ny] = norm(i);
      const w = width(i) / 2;
      if (i === 0) ctx.moveTo(pts[i][0] + nx * w, pts[i][1] + ny * w);
      else ctx.lineTo(pts[i][0] + nx * w, pts[i][1] + ny * w);
    }
    for (let i = n - 1; i >= 0; i--) {
      const [nx, ny] = norm(i);
      const w = width(i) / 2;
      ctx.lineTo(pts[i][0] - nx * w, pts[i][1] - ny * w);
    }
    ctx.closePath();
  };
  outline();
  drop(ctx, 0.45, 2, 3.5);
  const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[n - 1][0], pts[n - 1][1]);
  g.addColorStop(0, '#6a3490');
  g.addColorStop(0.6, '#8a4fb8');
  g.addColorStop(1, '#b07ad8');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  outline();
  ctx.clip();
  // the underside, pale and pink (one side of the tube)
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    const x = pts[i][0] - nx * w * 0.15;
    const y = pts[i][1] - ny * w * 0.15;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = n - 1; i >= 0; i--) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    ctx.lineTo(pts[i][0] - nx * w * 1.2, pts[i][1] - ny * w * 1.2);
  }
  ctx.closePath();
  ctx.fillStyle = rgba('#ffb3d1', 0.55);
  ctx.fill();
  // char from the grill: dark bars across it
  for (let i = 2; i < n - 2; i += 3) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    ctx.strokeStyle = rgba('#1a0820', 0.4);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[i][0] + nx * w, pts[i][1] + ny * w);
    ctx.lineTo(pts[i][0] + nx * w * 0.2 + (rand() - 0.5) * 2, pts[i][1] + ny * w * 0.2);
    ctx.stroke();
  }
  // the gloss along its top
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    const x = pts[i][0] + nx * w * 0.55;
    const y = pts[i][1] + ny * w * 0.55;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = rgba('#f2e0ff', 0.4);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  outline();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the suckers along the inside of the curl
  for (let i = 1; i < n - 1; i += 2) {
    const [nx, ny] = norm(i);
    const w = width(i) / 2;
    const r = Math.max(1.2, w * 0.36);
    const x = pts[i][0] - nx * w * 0.62;
    const y = pts[i][1] - ny * w * 0.62;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = '#ffd6e6';
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = rgba(INK, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, TAU);
    ctx.fillStyle = '#c86a9a';
    ctx.fill();
  }
}

registerTopping('krakenTentacle', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the Kraken's tentacles, grilled, curling in over the sea from either side of the back of the pie, their tips
    // curled tight (one round a doubloon of its hoard), suckers along the inside of each curl
    const curl = (x0: number, y0: number, dir: number, len: number, w0: number, turn: number) => {
      const pts: [number, number][] = [];
      let x = x0;
      let y = y0;
      let a = dir;
      const steps = 22;
      for (let i = 0; i <= steps; i++) {
        pts.push([x, y]);
        const u = i / steps;
        a += turn * (0.04 + u * u * 0.55);
        const step = (len / steps) * (1 - u * 0.6);
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
      }
      tentacle(ctx, pts, w0, rand);
    };
    curl(C - PIZZA_R * 0.84, C + PIZZA_R * 0.05, -0.55, PIZZA_R * 1.4, 32, 1);
    curl(C + PIZZA_R * 0.82, C - PIZZA_R * 0.12, Math.PI + 0.7, PIZZA_R * 1.25, 28, -1);
  },
});

piece('doubloonPotato', 2.7, {
  count: 6,
  minDist: 50,
  draw(ctx, rand) {
    // a doubloon of saffron potato: a gold disc, its rim milled, a cross stamped in it, gold leaf catching the light
    const r = 8;
    const tilt = 0.82 + rand() * 0.16;
    ctx.save();
    ctx.scale(1, tilt);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    drop(ctx, 0.45, 1.2, 2.2);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 0.5, 0, 0, r);
    g.addColorStop(0, '#fff2a8');
    g.addColorStop(0.5, '#ffc83a');
    g.addColorStop(1, '#a8680a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its milled rim
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, TAU);
    ctx.strokeStyle = rgba('#8a5206', 0.7);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
      ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
      ctx.strokeStyle = rgba('#8a5206', 0.5);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    // the stamped cross, a little raised
    ctx.lineCap = 'butt';
    for (const [dx, dy, col, lw] of [[0.5, 0.6, rgba('#7a4604', 0.7), 2.6], [0, 0, '#ffe680', 2]] as [number, number, string, number][]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(dx, -r * 0.55 + dy);
      ctx.lineTo(dx, r * 0.55 + dy);
      ctx.moveTo(-r * 0.4 + dx, -r * 0.1 + dy);
      ctx.lineTo(r * 0.4 + dx, -r * 0.1 + dy);
      ctx.stroke();
    }
    ctx.restore();
    shine(ctx, -r * 0.35, -r * 0.35 * tilt, r * 0.3, r * 0.14, 0.75);
  },
});

piece('pearlMozz', 2.3, {
  count: 10,
  minDist: 22,
  draw(ctx) {
    // a mozzarella pearl, round and white, with an oyster's sheen of pink and sea-green on it
    const r = 4.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    drop(ctx, 0.4, 0.8, 1.4);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 0.3, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#f4eee8');
    g.addColorStop(1, '#c8bcc4');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ff9ad0', 0.18);
    ellipse(ctx, r * 0.35, -r * 0.1, r * 0.6, r * 0.9, 0.4);
    ctx.fill();
    ctx.fillStyle = rgba('#7ae8d8', 0.16);
    ellipse(ctx, -r * 0.3, r * 0.4, r * 0.8, r * 0.5, -0.3);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = rgba(INK, 0.85);
    ctx.stroke();
    shine(ctx, -r * 0.35, -r * 0.4, r * 0.32, r * 0.2, 0.95);
  },
});

piece('blackMussel', 2.8, {
  count: 4,
  minDist: 60,
  draw(ctx, rand) {
    // a black mussel open on the pie: two blue-black shells hinged at the point, one holding its orange flesh, a
    // pearly lip inside
    const L = 12;
    const shell = (side: number) => {
      ctx.beginPath();
      ctx.moveTo(-L, 0);
      ctx.quadraticCurveTo(-L * 0.2, side * 9, L, side * 3.2);
      ctx.quadraticCurveTo(L * 0.4, side * 0.6, -L, 0);
      ctx.closePath();
    };
    ctx.rotate((rand() - 0.5) * 0.4);
    for (const side of [-1, 1]) {
      shell(side);
      drop(ctx, 0.4, 1, 1.8);
      const g = ctx.createLinearGradient(0, side * 8, 0, 0);
      g.addColorStop(0, '#1a1e34');
      g.addColorStop(0.7, '#2e3a5a');
      g.addColorStop(1, '#6a6a8a');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // its growth lines
      ctx.save();
      shell(side);
      ctx.clip();
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-L, 0);
        ctx.quadraticCurveTo(-L * 0.2, side * (9 - i * 2), L, side * (3.2 - i * 0.6));
        ctx.strokeStyle = rgba('#8a90b8', 0.25);
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
      ctx.restore();
    }
    // the flesh, in the lower shell, and the pearly lip round it
    ctx.beginPath();
    ctx.moveTo(-L * 0.7, 0.6);
    ctx.quadraticCurveTo(-L * 0.1, 6.4, L * 0.75, 2.6);
    ctx.quadraticCurveTo(L * 0.1, 1.2, -L * 0.7, 0.6);
    ctx.closePath();
    const gf = ctx.createLinearGradient(0, 0, 0, 6);
    gf.addColorStop(0, '#ffc070');
    gf.addColorStop(1, '#e2702a');
    ctx.fillStyle = gf;
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = rgba('#8a3a10', 0.8);
    ctx.stroke();
    ctx.strokeStyle = rgba('#e8e4ff', 0.6);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-L * 0.8, 0.2);
    ctx.quadraticCurveTo(-L * 0.1, 7.2, L * 0.85, 3);
    ctx.stroke();
    shine(ctx, -L * 0.2, -4, 3, 0.9, 0.5, 0.2);
  },
});

registerTopping('pierCrust', {
  count: 1,
  draw(ctx, rand) {
    overlay(ctx);
    // the crust crusted like a pier post: barnacles of toasted sesame and sea salt clinging to it in clusters, a dark
    // wet sheen at its foot, a strand of sea-green samphire caught here and there
    ctx.save();
    clipRing(ctx, PIZZA_R * 0.8);
    const g = ctx.createRadialGradient(C, C, PIZZA_R * 0.8, C, C, PIZZA_R);
    g.addColorStop(0, 'rgba(40,20,50,0.2)');
    g.addColorStop(1, 'rgba(30,14,40,0.38)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PIZZA_SIZE, PIZZA_SIZE);
    // salt
    for (let i = 0; i < 70; i++) {
      const a = rand() * TAU;
      const d = PIZZA_R * (0.82 + rand() * 0.16);
      ctx.fillStyle = rgba('#ffffff', 0.55 + rand() * 0.4);
      ctx.fillRect(C + Math.cos(a) * d, C + Math.sin(a) * d, 1 + rand() * 1.4, 1 + rand() * 1.2);
    }
    ctx.restore();
    // barnacles in clusters round the rim: little volcano cones, pale, each with its dark mouth
    for (let k = 0; k < 9; k++) {
      const a0 = (k / 9) * TAU + rand() * 0.3;
      const n = 2 + Math.floor(rand() * 3);
      for (let j = 0; j < n; j++) {
        const a = a0 + (rand() - 0.5) * 0.22;
        const d = PIZZA_R * (0.86 + rand() * 0.09);
        const x = C + Math.cos(a) * d;
        const y = C + Math.sin(a) * d;
        const r = 3 + rand() * 2.4;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.85, a, 0, TAU);
        drop(ctx, 0.35, 0.8, 1.2);
        const gb = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0.2, x, y, r);
        gb.addColorStop(0, '#fffaf0');
        gb.addColorStop(0.6, '#e2d8c4');
        gb.addColorStop(1, '#9a8a74');
        ctx.fillStyle = gb;
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.38, r * 0.3, a, 0, TAU);
        ctx.fillStyle = '#2a2030';
        ctx.fill();
        // its plates
        for (let i = 0; i < 4; i++) {
          const b = a + (i / 4) * TAU;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(b) * r * 0.4, y + Math.sin(b) * r * 0.34);
          ctx.lineTo(x + Math.cos(b) * r * 0.95, y + Math.sin(b) * r * 0.8);
          ctx.strokeStyle = rgba('#7a6a58', 0.6);
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
    // samphire caught on it
    for (let k = 0; k < 4; k++) {
      const a = rand() * TAU;
      const x = C + Math.cos(a) * PIZZA_R * 0.9;
      const y = C + Math.sin(a) * PIZZA_R * 0.9;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5, y - 4, x + 10, y - 2);
      ctx.stroke();
      ctx.strokeStyle = '#6aa84a';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  },
});
