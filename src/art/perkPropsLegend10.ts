// Sprites for the pizza plan's Act 10 Legendaries (src/content/pizzas/legendaries/act10.ts), in the finale's look:
// The Proprietor's Deed in the Sole Proprietor's office (plum velvet and gold, green leather tooled in gold, the deeds
// of every pizzeria he bought): his gold coin with his crest (a sole under a crown), the deed itself (cream parchment,
// ruled, his gold seal on it) and a seal of red wax. Oven Between Worlds in the Oven torn loose between the worlds
// (firebrick, the vortex's violet-white, magenta, cyan and the orange that lights it all): the oven's brick arch, the
// vortex's swirl (drawn pale, to be tinted in the borrowed world's colours) and a spark of it. The Very First Slice at
// the First Pizzeria before the first sunrise: the very first slice (a wild-tomato and fresh-cheese slice glowing gold
// in the dawn), a fan of the dawn's rays (pale, tinted) and an ember off its coals. Drawn once on canvases in the
// game's style (src/art/perkProps.ts): a dark outline, soft gradients, one light from the top left.

import { ellipse, makeCanvas, rgba, rng, shade, type Ctx } from './util';

const INK = '#1c1418';
const TAU = Math.PI * 2;

/** The Sole Proprietor's colours: his suit's violet, his gold, the deed's parchment, his seal's wax. */
export const DEED = { violet: '#2a1f4a', violetLit: '#5a4a8a', gold: '#ffd23f', goldLit: '#fff3b0', goldDeep: '#a8741a', parch: '#f2e6c8', parchDeep: '#c8b08a', ink: '#3a2a5a', wax: '#b0202a', waxLit: '#ff6a5a', leather: '#2e5a3a' } as const;
/** The Oven between the worlds: its firebrick and soot, the vortex's violet-white, magenta and cyan, the fire's orange. */
export const OVEN = { brick: '#9a4426', brickLit: '#d87a4a', brickDeep: '#4a1a10', soot: '#1e1418', violet: '#8a5aff', white: '#f4eaff', magenta: '#ff4ad8', cyan: '#4ae8ff', orange: '#ff9a3a' } as const;
/** The first dawn: its sun's gold, the low red of the horizon, the pale of first light, the night it rises out of. */
export const DAWN = { sun: '#ffd27a', sunDeep: '#ff8a3a', red: '#ff5a4a', pale: '#fff4d8', sky: '#3a2a6a', tomato: '#d8321e', cheese: '#fbf4e2', basil: '#2e8a2e' } as const;

function glow(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function ink(ctx: Ctx, lw: number, col = INK): void {
  ctx.lineWidth = lw;
  ctx.strokeStyle = col;
  ctx.stroke();
}

/** His crest: a sole (a foot's print) under a little crown, centred on (x, y), s tall. */
export function soleCrest(ctx: Ctx, x: number, y: number, s: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col;
  // the sole: a ball and a heel, joined at the arch
  ctx.beginPath();
  ctx.ellipse(-s * 0.02, -s * 0.06, s * 0.17, s * 0.2, -0.15, 0, TAU);
  ctx.ellipse(s * 0.04, s * 0.27, s * 0.12, s * 0.14, -0.15, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.13, s * 0.04);
  ctx.quadraticCurveTo(-s * 0.03, s * 0.16, -s * 0.06, s * 0.3);
  ctx.lineTo(s * 0.13, s * 0.25);
  ctx.quadraticCurveTo(s * 0.15, s * 0.12, s * 0.14, s * 0.02);
  ctx.closePath();
  ctx.fill();
  // the toes
  for (let i = 0; i < 5; i++) {
    const a = -2.35 + i * 0.36;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * s * 0.24, -s * 0.12 + Math.sin(a) * s * 0.2, s * (0.055 - i * 0.006), 0, TAU);
    ctx.fill();
  }
  // the crown over it
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.4);
  ctx.lineTo(-s * 0.22, -s * 0.56);
  ctx.lineTo(-s * 0.11, -s * 0.47);
  ctx.lineTo(0, -s * 0.6);
  ctx.lineTo(s * 0.11, -s * 0.47);
  ctx.lineTo(s * 0.22, -s * 0.56);
  ctx.lineTo(s * 0.2, -s * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ════════════════════════════ The Proprietor's Deed ════════════════════════════

/** His gold coin (72), face on: a milled rim, his crest struck in the middle, lit from the top left. */
export function drawDeedCoin(): HTMLCanvasElement {
  const S = 72;
  const [c, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const R = S * 0.42;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, 2, cx, cy, R);
  g.addColorStop(0, DEED.goldLit);
  g.addColorStop(0.5, DEED.gold);
  g.addColorStop(1, DEED.goldDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ink(ctx, 3);
  // the milled rim
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86);
    ctx.lineTo(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98);
    ctx.strokeStyle = rgba(shade(DEED.goldDeep, -0.2), 0.55);
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.8, 0, TAU);
  ctx.strokeStyle = rgba(DEED.goldDeep, 0.8);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // his crest, struck: its shadow under, its lit edge over
  soleCrest(ctx, cx + 1, cy + 3, R * 1.05, rgba(shade(DEED.goldDeep, -0.3), 0.6));
  soleCrest(ctx, cx, cy + 2, R * 1.05, DEED.gold);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffffff', 0.55);
  ellipse(ctx, cx - R * 0.42, cy - R * 0.45, R * 0.28, R * 0.12, -0.7);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** The deed (240 × 180), unrolled: cream parchment with a rolled end top and bottom, its heading and ruled lines in his
 *  violet ink, a border tooled in gold, and his gold seal low on the right, a ribbon under it. */
export function drawDeedScroll(): HTMLCanvasElement {
  const Wd = 240;
  const H = 180;
  const [c, ctx] = makeCanvas(Wd, H);
  const r = rng(1028);
  const x0 = 26;
  const x1 = Wd - 26;
  const y0 = 22;
  const y1 = H - 26;
  // the sheet, a little wavy at its sides
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(x0 + 60, y0 - 4, x1 - 60, y0 + 4, x1, y0);
  ctx.bezierCurveTo(x1 + 4, y0 + 50, x1 - 4, y1 - 50, x1, y1);
  ctx.bezierCurveTo(x1 - 60, y1 + 4, x0 + 60, y1 - 4, x0, y1);
  ctx.bezierCurveTo(x0 - 4, y1 - 50, x0 + 4, y0 + 50, x0, y0);
  ctx.closePath();
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(DEED.parch, 0.12));
  g.addColorStop(0.6, DEED.parch);
  g.addColorStop(1, DEED.parchDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // its age: soft foxing and fibre
  for (let i = 0; i < 14; i++) glow(ctx, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 10 + r() * 18, '#a88a50', 0.12);
  // the gold border, tooled
  ctx.strokeStyle = rgba(DEED.goldDeep, 0.85);
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x0 + 10, y0 + 10, x1 - x0 - 20, y1 - y0 - 20);
  ctx.strokeStyle = rgba(DEED.gold, 0.9);
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 14, y0 + 14, x1 - x0 - 28, y1 - y0 - 28);
  // the heading (a line of capitals in his hand) and the ruled lines
  ctx.fillStyle = rgba(DEED.ink, 0.85);
  let hx = x0 + 40;
  for (let i = 0; i < 9; i++) {
    const w = 7 + r() * 6;
    ctx.fillRect(hx, y0 + 26, w, 9);
    hx += w + 4;
  }
  for (let k = 0; k < 6; k++) {
    const y = y0 + 50 + k * 15;
    ctx.strokeStyle = rgba(DEED.ink, 0.22);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + 24, y + 4);
    ctx.lineTo(x1 - 24, y + 4);
    ctx.stroke();
    // the words on it, in a running hand
    let wx = x0 + 26;
    const end = k === 5 ? x0 + 110 : x1 - 30 - r() * 30;
    ctx.strokeStyle = rgba(DEED.ink, 0.7);
    ctx.lineWidth = 1.4;
    while (wx < end) {
      const w = 8 + r() * 16;
      ctx.beginPath();
      ctx.moveTo(wx, y + 1);
      for (let t = 0; t <= w; t += 3) ctx.lineTo(wx + t, y + 1 - Math.abs(Math.sin(t * 0.9 + k)) * 3.5);
      ctx.stroke();
      wx += w + 5;
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(x0 + 60, y0 - 4, x1 - 60, y0 + 4, x1, y0);
  ctx.bezierCurveTo(x1 + 4, y0 + 50, x1 - 4, y1 - 50, x1, y1);
  ctx.bezierCurveTo(x1 - 60, y1 + 4, x0 + 60, y1 - 4, x0, y1);
  ctx.bezierCurveTo(x0 - 4, y1 - 50, x0 + 4, y0 + 50, x0, y0);
  ctx.closePath();
  ink(ctx, 3);
  // the rolled ends, top and bottom
  for (const [y, up] of [[y0, true], [y1, false]] as const) {
    ctx.beginPath();
    ctx.roundRect(x0 - 10, y - 9, x1 - x0 + 20, 18, 9);
    const rg = ctx.createLinearGradient(0, y - 9, 0, y + 9);
    rg.addColorStop(0, shade(DEED.parch, up ? 0.2 : 0.05));
    rg.addColorStop(0.5, DEED.parch);
    rg.addColorStop(1, shade(DEED.parchDeep, -0.25));
    ctx.fillStyle = rg;
    ctx.fill();
    ink(ctx, 2.6);
    for (const ex of [x0 - 10, x1 + 10]) {
      ctx.beginPath();
      ctx.ellipse(ex, y, 4, 9, 0, 0, TAU);
      ctx.fillStyle = shade(DEED.parchDeep, -0.2);
      ctx.fill();
      ink(ctx, 2);
    }
  }
  // the ribbon and his gold seal, low on the right
  const sx = x1 - 46;
  const sy = y1 - 34;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx + s * 6, sy + 8);
    ctx.lineTo(sx + s * 18, sy + 40);
    ctx.lineTo(sx + s * 10, sy + 36);
    ctx.lineTo(sx + s * 6, sy + 44);
    ctx.lineTo(sx, sy + 10);
    ctx.closePath();
    ctx.fillStyle = DEED.violetLit;
    ctx.fill();
    ink(ctx, 2);
  }
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const rr = i % 2 ? 19 : 22;
    if (i) ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
    else ctx.moveTo(sx + rr, sy);
  }
  ctx.closePath();
  const sg = ctx.createRadialGradient(sx - 7, sy - 7, 1, sx, sy, 22);
  sg.addColorStop(0, DEED.goldLit);
  sg.addColorStop(0.5, DEED.gold);
  sg.addColorStop(1, DEED.goldDeep);
  ctx.fillStyle = sg;
  ctx.fill();
  ink(ctx, 2.4);
  soleCrest(ctx, sx, sy + 2, 24, rgba(DEED.goldDeep, 0.9));
  return c;
}

/** A seal of red wax (96), pressed with his crest: a pool of wax, its spill uneven, lit on its ridge. */
export function drawWaxSeal(): HTMLCanvasElement {
  const S = 96;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(2810);
  const cx = S / 2;
  const cy = S / 2;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU;
    const rr = S * (0.38 + (r() - 0.5) * 0.05);
    if (i) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else ctx.moveTo(cx + rr, cy);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(cx - 10, cy - 12, 2, cx, cy, S * 0.4);
  g.addColorStop(0, DEED.waxLit);
  g.addColorStop(0.45, DEED.wax);
  g.addColorStop(1, shade(DEED.wax, -0.45));
  ctx.fillStyle = g;
  ctx.fill();
  ink(ctx, 3);
  // the pressed ring
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.27, 0, TAU);
  ctx.strokeStyle = rgba(shade(DEED.wax, -0.5), 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 1, cy - 1, S * 0.27, Math.PI, Math.PI * 1.6);
  ctx.strokeStyle = rgba(DEED.waxLit, 0.7);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  soleCrest(ctx, cx + 1, cy + 4, S * 0.42, rgba(shade(DEED.wax, -0.5), 0.85));
  soleCrest(ctx, cx, cy + 3, S * 0.42, rgba(shade(DEED.wax, 0.15), 0.9));
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffffff', 0.35);
  ellipse(ctx, cx - 14, cy - 16, 10, 5, -0.6);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** A glint of his gold (40): a four-pointed sparkle. */
export function drawGoldGlint(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(40, 40);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 20, 20, 18, DEED.gold, 0.7);
  ctx.fillStyle = rgba(DEED.goldLit, 0.95);
  ctx.beginPath();
  ctx.moveTo(20, 2);
  ctx.quadraticCurveTo(22, 18, 38, 20);
  ctx.quadraticCurveTo(22, 22, 20, 38);
  ctx.quadraticCurveTo(18, 22, 2, 20);
  ctx.quadraticCurveTo(18, 18, 20, 2);
  ctx.fill();
  glow(ctx, 20, 20, 6, '#ffffff', 1);
  return c;
}

// ════════════════════════════ Oven Between Worlds ════════════════════════════

/** The oven's mouth (240 × 200): an arch of firebrick voussoirs round a dark mouth, its keystone loose, soot fanned up
 *  over it, its floor of hearth stone. Its mouth is left dark: the vortex (pk_ovenswirl) turns in it. */
export function drawOvenArch(): HTMLCanvasElement {
  const Wd = 240;
  const H = 200;
  const [c, ctx] = makeCanvas(Wd, H);
  const r = rng(1919);
  const cx = Wd / 2;
  const base = H - 30;
  const R0 = 72;
  const R1 = 104;
  // the soot fanned up over the mouth
  glow(ctx, cx, base - R1 - 4, 90, OVEN.soot, 0.55);
  // the voussoirs: wedges round the arch, each its own shade, mortar between
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI + (i / n) * Math.PI + 0.012;
    const a1 = Math.PI + ((i + 1) / n) * Math.PI - 0.012;
    const lift = i === Math.floor(n / 2) ? -7 : 0;
    ctx.beginPath();
    ctx.arc(cx, base + lift, R1, a0, a1);
    ctx.arc(cx, base + lift, R0, a1, a0, true);
    ctx.closePath();
    const am = (a0 + a1) / 2;
    const lx = cx + Math.cos(am) * (R0 + R1) * 0.5;
    const ly = base + Math.sin(am) * (R0 + R1) * 0.5;
    const tone = shade(OVEN.brick, (r() - 0.5) * 0.3);
    const g = ctx.createRadialGradient(lx - 8, ly - 10, 2, lx, ly, 26);
    g.addColorStop(0, shade(tone, 0.35));
    g.addColorStop(0.6, tone);
    g.addColorStop(1, shade(tone, -0.4));
    ctx.fillStyle = g;
    ctx.fill();
    ink(ctx, 2.4);
    // a crack or two and the soot on the inner face
    ctx.fillStyle = rgba(OVEN.soot, 0.35);
    ctx.beginPath();
    ctx.arc(cx, base + lift, R0 + 10, a0, a1);
    ctx.arc(cx, base + lift, R0, a1, a0, true);
    ctx.closePath();
    ctx.fill();
  }
  // the jambs down to the hearth
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const y = base + k * 14;
      ctx.beginPath();
      ctx.rect(cx + s * (R0 + 2) + (s < 0 ? -(R1 - R0) : 0), y, R1 - R0 - 4, 13);
      ctx.fillStyle = shade(OVEN.brick, -0.1 + k * 0.05);
      ctx.fill();
      ink(ctx, 2);
    }
  }
  // the hearth stone
  ctx.beginPath();
  ctx.roundRect(cx - R1 - 6, base + 26, (R1 + 6) * 2, 10, 4);
  ctx.fillStyle = '#5a4a48';
  ctx.fill();
  ink(ctx, 2);
  // the mouth's dark, with the fire's last glow on its floor
  ctx.beginPath();
  ctx.arc(cx, base, R0 - 1, Math.PI, 0);
  ctx.lineTo(cx + R0 - 1, base + 26);
  ctx.lineTo(cx - R0 + 1, base + 26);
  ctx.closePath();
  ctx.fillStyle = 'rgba(14,6,20,0.6)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, base + 22, 60, OVEN.orange, 0.5);
  ctx.restore();
  // the light on the arch from the top left
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.arc(cx, base, R1 - 3, Math.PI * 1.05, Math.PI * 1.45);
  ctx.strokeStyle = rgba(OVEN.brickLit, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** The vortex (256), pale so it can be tinted: spiral arms of light winding in to a bright eye, fading to nothing at
 *  its edge. */
export function drawOvenSwirl(): HTMLCanvasElement {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, cy, S * 0.48, '#d8c8ff', 0.35);
  for (let arm = 0; arm < 5; arm++) {
    const ph = (arm / 5) * TAU;
    for (const [lw, a] of [[14, 0.12], [6, 0.35], [2.4, 0.8]] as const) {
      ctx.beginPath();
      for (let k = 0; k <= 80; k++) {
        const u = k / 80;
        const rr = S * 0.46 * (1 - u) ** 1.3;
        const ang = ph + u * 4.2;
        const x = cx + Math.cos(ang) * rr;
        const y = cy + Math.sin(ang) * rr;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = rgba('#ffffff', a);
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  glow(ctx, cx, cy, S * 0.16, '#ffffff', 0.95);
  glow(ctx, cx, cy, S * 0.06, '#ffffff', 1);
  return c;
}

/** A spark of the vortex (40), pale for tinting. */
export function drawPortalSpark(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(40, 40);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 20, 20, 19, '#e8dcff', 0.75);
  glow(ctx, 20, 20, 6, '#ffffff', 1);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(32, 32);
  ctx.moveTo(32, 8);
  ctx.lineTo(8, 32);
  ctx.stroke();
  return c;
}

// ════════════════════════════ The Very First Slice ════════════════════════════

/** One slice of a margherita (90 wide at the crust), pointing down, drawn into ctx at (x, y) (its tip), turned `rot`:
 *  wild tomato, torn fresh cheese, a basil leaf, a charred, puffed crust. */
export function paintFirstSlice(ctx: Ctx, x: number, y: number, s: number, rot: number, r: () => number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  const L = 120;
  const half = 0.42;
  const wedge = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(-half) * L, -Math.cos(-half) * L);
    ctx.arc(0, 0, L, -Math.PI / 2 - half, -Math.PI / 2 + half);
    ctx.closePath();
  };
  // the crust (the whole wedge), then the top inside it
  wedge();
  const cg = ctx.createLinearGradient(-50, -L, 50, -L * 0.7);
  cg.addColorStop(0, '#f6c878');
  cg.addColorStop(0.6, '#d8944a');
  cg.addColorStop(1, '#9a5a2a');
  ctx.fillStyle = cg;
  ctx.fill();
  ink(ctx, 4);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, L - 16, -Math.PI / 2 - half + 0.05, -Math.PI / 2 + half - 0.05);
  ctx.closePath();
  const tg = ctx.createRadialGradient(-10, -L * 0.6, 4, 0, -L * 0.4, L);
  tg.addColorStop(0, '#ff6a40');
  tg.addColorStop(0.6, DAWN.tomato);
  tg.addColorStop(1, '#8a1a10');
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.clip();
  // torn fresh cheese
  for (let i = 0; i < 5; i++) {
    const cx = (r() - 0.5) * 50;
    const cy = -20 - r() * (L - 46);
    ctx.beginPath();
    for (let k = 0; k <= 9; k++) {
      const a = (k / 9) * TAU;
      const rr = 11 + r() * 6;
      if (k) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8);
      else ctx.moveTo(cx + rr, cy);
    }
    ctx.closePath();
    const mg = ctx.createRadialGradient(cx - 4, cy - 4, 1, cx, cy, 16);
    mg.addColorStop(0, '#ffffff');
    mg.addColorStop(0.7, DAWN.cheese);
    mg.addColorStop(1, '#e8d8b0');
    ctx.fillStyle = mg;
    ctx.fill();
    ink(ctx, 1.6, 'rgba(120,80,50,0.5)');
  }
  // a basil leaf
  ctx.save();
  ctx.translate(8, -L * 0.52);
  ctx.rotate(-0.5);
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.quadraticCurveTo(0, -12, 16, 0);
  ctx.quadraticCurveTo(0, 12, -16, 0);
  const bg = ctx.createLinearGradient(-16, -10, 16, 10);
  bg.addColorStop(0, '#6ac85a');
  bg.addColorStop(1, '#1e6a1e');
  ctx.fillStyle = bg;
  ctx.fill();
  ink(ctx, 1.6);
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(14, 0);
  ctx.strokeStyle = 'rgba(200,255,180,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  // a gloss of oil
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,230,150,0.35)';
  ellipse(ctx, -14, -L * 0.62, 10, 4, -0.8);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  // the crust's char spots
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 - half + 0.1 + r() * (half * 2 - 0.2);
    const rr = L - 8;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2 + r() * 2.5, 0, TAU);
    ctx.fillStyle = 'rgba(40,20,10,0.75)';
    ctx.fill();
  }
  ctx.restore();
}

/** The very first slice (200 × 220): one slice of the first pizza, glowing gold in the dawn, steam curling off it. */
export function drawFirstSlice(): HTMLCanvasElement {
  const Wd = 200;
  const H = 220;
  const [c, ctx] = makeCanvas(Wd, H);
  const r = rng(1001);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, Wd / 2, H * 0.42, 96, DAWN.sun, 0.5);
  ctx.globalCompositeOperation = 'source-over';
  paintFirstSlice(ctx, Wd / 2, H - 22, 1.3, 0, r);
  // its gold rim of light
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.arc(Wd / 2, H - 22, 120 * 1.3 - 4, -Math.PI / 2 - 0.4, -Math.PI / 2 + 0.4);
  ctx.strokeStyle = rgba(DAWN.pale, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  // steam
  for (let i = 0; i < 3; i++) {
    const sx = Wd / 2 - 30 + i * 30;
    ctx.beginPath();
    ctx.moveTo(sx, 40);
    ctx.bezierCurveTo(sx - 12, 26, sx + 12, 18, sx, 4);
    ctx.strokeStyle = 'rgba(255,248,230,0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** The dawn's rays (256): a fan of soft rays rising from its base's middle, pale, to be tinted. */
export function drawDawnRays(): HTMLCanvasElement {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI + 0.25 + (i / 10) * (Math.PI - 0.5);
    const w = 0.06 + (i % 2) * 0.04;
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, S * 0.98);
    g.addColorStop(0, 'rgba(255,255,255,0.7)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, S * 0.98, a - w, a + w);
    ctx.closePath();
    ctx.fill();
  }
  glow(ctx, cx, cy, S * 0.4, '#ffffff', 0.6);
  return c;
}

/** An ember off the first oven's coals (32). */
export function drawDawnEmber(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(32, 32);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 16, 16, 15, DAWN.sunDeep, 0.8);
  glow(ctx, 16, 16, 6, DAWN.pale, 1);
  return c;
}
