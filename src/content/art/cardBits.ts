// Shared pieces for the topping cards' scenes (card-*.ts; the card kit: src/art/scene/card.ts): a pizza on the table
// in perspective, a roster foot painted with what happens to it (a sting's blush, a bolt's glare, a blast's fire
// light: lit only where the foot is), salt and grains, sweat flung off a flinch.

import { PIZZA_BY_ID } from '../pizzaData';
import { PIZZA_SIZE, drawPizzaTop, pizzaTopSteps } from '../../art/pizzaArt';
import { PIZZA_R } from '../../core/pizzaShape';
import { type Stance, drawFigure } from '../../art/style/figure';
import { LIGHT } from '../../art/style/kit';
import type { R } from '../../art/scene/kit';
import { groundShadow } from '../../art/scene/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('shared');

const tops = C.map<string, HTMLCanvasElement>();
function pizzaTop(id: string): HTMLCanvasElement {
  let c = tops.get(id);
  if (!c) {
    c = drawPizzaTop(PIZZA_BY_ID[id]);
    tops.set(id, c);
  }
  return c;
}

/** A pizza lying on the table, seen from the players' height: its top squashed by `squash` (0.3 for a table seen
 * from above its edge), `w` across, centred on (x, y), with its contact shadow. */
export function pizzaOnTable(ctx: Ctx, id: string, x: number, y: number, w: number, squash = 0.32): void {
  const top = pizzaTop(id);
  const h = w * squash;
  groundShadow(ctx, x + w * 0.04, y + h * 0.36, w * 0.5, h * 0.3, 0.5);
  ctx.save();
  // the crust's edge: a sliver of its side under the top
  ctx.translate(x, y);
  ctx.fillStyle = '#8a4a1c';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.06, w * 0.47, h * 0.47, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(top, -w / 2, -h / 2, w, h * (top.height / PIZZA_SIZE));
  ctx.restore();
}

/** A pizza with nothing under it (held up, flying, stacked): its top squashed by `squash`, `w` across, centred on
 *  (x, y), turned `rot`, a sliver of crust under it. */
export function pizzaDisc(ctx: Ctx, id: string, x: number, y: number, w: number, squash = 0.32, rot = 0): void {
  const top = pizzaTop(id);
  const h = w * squash;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#7a3e14';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.1, w * 0.47, h * 0.47, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(top, -w / 2, -h / 2, w, h * (top.height / PIZZA_SIZE));
  ctx.restore();
}

const reliefs = C.map<string, HTMLCanvasElement>();
/** A pizza's top with its toppings standing up off it: each piece's shadow cast down and right on the cheese, its
 *  edge towards the light (top left) lit and its far edge shaded, and the crust's ring rounded (lit on its upper
 *  left, falling into shade on its lower right). Made once a pizza. */
export function reliefTop(id: string): HTMLCanvasElement {
  const g = reliefTopSteps(id);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** reliefTop a slice at a time (a card's live code making it in idle moments: CardHooks.prepare). */
export function* reliefTopSteps(id: string): Generator<void, HTMLCanvasElement> {
  const have = reliefs.get(id);
  if (have) return have;
  const S = PIZZA_SIZE;
  const [c, ctx] = makeCanvas(S, S);
  // (the toppings on a canvas kept on the CPU: their silhouette is read back below, and reading a GPU canvas back
  // blocks till the GPU catches up, a 45-70 ms step in the shop)
  const tc = document.createElement('canvas');
  tc.width = tc.height = S;
  const tx = tc.getContext('2d', { willReadFrequently: true })!;
  tx.lineJoin = 'round';
  tx.lineCap = 'round';
  const gen = pizzaTopSteps(PIZZA_BY_ID[id], { base: ctx, cheese: ctx, tops: tx });
  while (!gen.next().done) yield;
  // (the toppings' silhouette: their solid pixels, not the faint gloss laid over the whole pie)
  const [sc, sx] = makeCanvas(S, S);
  const im = tx.getImageData(0, 0, S, S);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const on = d[i + 3] > 120;
    d[i] = d[i + 1] = d[i + 2] = 0;
    d[i + 3] = on ? 255 : 0;
  }
  sx.putImageData(im, 0, 0);
  yield;
  const pie = (g: Ctx, paint: (h: Ctx) => void, op: GlobalCompositeOperation) => {
    const [e, ex] = makeCanvas(S, S);
    paint(ex);
    g.save();
    g.globalCompositeOperation = op;
    g.drawImage(e, 0, 0);
    g.restore();
  };
  // their shadows on the cheese
  pie(ctx, (h) => {
    h.filter = 'blur(4px)';
    h.globalAlpha = 0.5;
    h.drawImage(sc, 7, 9);
    h.filter = 'none';
    h.globalAlpha = 1;
    h.globalCompositeOperation = 'destination-in';
    h.drawImage(c, 0, 0);
  }, 'source-over');
  ctx.drawImage(tc, 0, 0);
  yield;
  // their rims: lit towards the light, shaded away from it
  const rim = (dx: number, dy: number, col: string, a: number, op: GlobalCompositeOperation) =>
    pie(ctx, (h) => {
      h.drawImage(sc, 0, 0);
      h.globalCompositeOperation = 'destination-out';
      h.drawImage(sc, dx, dy);
      h.globalCompositeOperation = 'source-in';
      h.fillStyle = rgba(col, a);
      h.fillRect(0, 0, S, S);
      h.globalCompositeOperation = 'source-over';
      const [b, bx] = makeCanvas(S, S);
      bx.filter = 'blur(2px)';
      bx.drawImage(h.canvas, 0, 0);
      h.clearRect(0, 0, S, S);
      h.drawImage(b, 0, 0);
      h.globalCompositeOperation = 'destination-in';
      h.drawImage(sc, 0, 0);
    }, op);
  rim(6, 7, '#fff6e0', 0.75, 'screen');
  yield;
  rim(-6, -7, '#2a0a02', 0.55, 'multiply');
  yield;
  // the crust's ring, rounded: lit on its upper left, shaded on its lower right
  const C = S / 2;
  const ring = (g: Ctx) => {
    g.beginPath();
    g.arc(C, C, PIZZA_R, 0, Math.PI * 2);
    g.arc(C, C, PIZZA_R * 0.84, 0, Math.PI * 2, true);
  };
  ctx.save();
  ring(ctx);
  ctx.clip();
  const lg = ctx.createLinearGradient(C - PIZZA_R, C - PIZZA_R, C + PIZZA_R, C + PIZZA_R);
  lg.addColorStop(0, rgba('#fff0c8', 0.4));
  lg.addColorStop(0.45, rgba('#fff0c8', 0));
  lg.addColorStop(0.55, rgba('#3a1404', 0));
  lg.addColorStop(1, rgba('#3a1404', 0.45));
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, S, S);
  // (its crown catching the light, its inner foot in the shade of the rise)
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = PIZZA_R * 0.05;
  ctx.strokeStyle = rgba('#fff4d8', 0.3);
  ctx.beginPath();
  ctx.arc(C, C, PIZZA_R * 0.93, Math.PI * 0.85, Math.PI * 1.65);
  ctx.stroke();
  ctx.lineWidth = PIZZA_R * 0.04;
  ctx.strokeStyle = rgba('#3a1404', 0.35);
  ctx.beginPath();
  ctx.arc(C, C, PIZZA_R * 0.85, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  reliefs.set(id, c);
  return c;
}

/**
 * A pizza as a solid (held up, flying, hanging in the air): its baked crust's thick edge under its top (lit on the
 * left, turning into shade on the right, darker at its foot), the top with its toppings in relief and its crust's
 * ring rounded. `thick` is the edge's height as a share of its width; `under` a light from below catching the edge's
 * foot (the gold of a glow under it).
 */
export function pizzaSolid(ctx: Ctx, id: string, x: number, y: number, w: number, squash = 0.32, o: { rot?: number; thick?: number; under?: string; underA?: number } = {}): void {
  const top = reliefTop(id);
  const h = w * squash;
  const t = w * (o.thick ?? 0.07);
  const rx = w * 0.47;
  const ry = h * 0.47;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.rot ?? 0);
  // the edge: the band between the top's rim and the same rim `t` lower
  const edge = (c: Ctx) => {
    c.beginPath();
    c.ellipse(0, t, rx, ry, 0, 0, Math.PI);
    c.lineTo(-rx, 0);
    c.ellipse(0, 0, rx, ry, 0, Math.PI, 0, true);
    c.closePath();
  };
  const eg = ctx.createLinearGradient(-rx, 0, rx, 0);
  eg.addColorStop(0, '#d8904a');
  eg.addColorStop(0.35, '#b8682a');
  eg.addColorStop(0.75, '#7a3a12');
  eg.addColorStop(1, '#4a1e08');
  ctx.fillStyle = eg;
  edge(ctx);
  ctx.fill();
  ctx.save();
  edge(ctx);
  ctx.clip();
  // (its baked bubbles and the char at its foot)
  const vg = ctx.createLinearGradient(0, 0, 0, t + ry);
  vg.addColorStop(0, rgba('#fff0c8', 0.12));
  vg.addColorStop(0.5, rgba('#000000', 0));
  vg.addColorStop(1, rgba('#2a0c02', 0.45));
  ctx.fillStyle = vg;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2 + t * 2);
  ctx.fillStyle = rgba('#3a1606', 0.35);
  for (let i = 0; i < 9; i++) {
    const a = 0.15 + (i / 9) * (Math.PI - 0.3);
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * rx * 0.96, Math.sin(a) * ry + t * 0.55, w * 0.012, t * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (o.under) {
    const ug = ctx.createLinearGradient(0, t * 0.3, 0, t + ry);
    ug.addColorStop(0, rgba(o.under, 0));
    ug.addColorStop(1, rgba(o.under, o.underA ?? 0.6));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = ug;
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2 + t * 2);
  }
  ctx.restore();
  ctx.drawImage(top, -w / 2, -h / 2, w, h * (top.height / PIZZA_SIZE));
  ctx.restore();
}

/** A light catching a figure's edge (footIn's `rim`): `from` is the way to the light (a direction, any length), `w`
 * how deep the lit edge runs (scene units), `soft` its blur. */
export interface RimLight {
  from: [number, number];
  col: string;
  a: number;
  w?: number;
  soft?: number;
}

/** An aura round a figure (footIn's `glow`): its silhouette blurred `r` scene units out in `col`, behind it. */
export interface Aura {
  col: string;
  a: number;
  r: number;
}

/**
 * A roster foot at a stance (src/art/style/figure.ts), with `over` painted only where the foot is (its alpha):
 * the blush of a sting, a bolt's cold glare, a fire's warm light. `rim` lights its edge on the side towards a light
 * (a door's crack, a spotlight behind it), so a dark foot reads against a dark room; `glow` puts an aura round it (a
 * foot marked by a sense, a fury). The leg runs off the top of the frame.
 */
export function footIn(ctx: Ctx, id: string, stance: Stance, x: number, y: number, w: number, over?: (c: Ctx) => void, o: { leg?: number; rim?: RimLight; glow?: Aura } = {}): void {
  if (!over && !o.rim && !o.glow) return drawFigure(ctx, id, stance, x, y, w, o);
  // (painted on a layer of its own, so `over` can keep to the foot)
  apart(ctx, (g) => {
    const m = g.getTransform();
    const k = Math.hypot(m.a, m.b) || 1;
    drawFigure(g, id, stance, x, y, w, o);
    if (o.rim) rimLight(g, g.canvas, o.rim, k);
    if (over) {
      g.globalCompositeOperation = 'source-atop';
      over(g);
    }
    if (o.glow) aura(g, g.canvas, o.glow, k);
  });
}

/**
 * Paint something on a canvas of its own (the size of ctx's, with its transform) and then lay it over ctx as it is:
 * for what has to be composited apart before it joins the scene (a figure lit only where it is, a pizza with a slice
 * cut out of it).
 */
export function apart(ctx: Ctx, paint: (g: Ctx) => void, alpha = 1): void {
  const [c, g] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  g.setTransform(ctx.getTransform());
  paint(g);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

/** An aura behind what's on `c` (`g` its context, k its scale): its silhouette in the aura's colour, blurred, twice
 * (a wide soft glow and a tight bright one). */
function aura(g: Ctx, c: HTMLCanvasElement, au: Aura, k: number): void {
  const [e, ex] = makeCanvas(c.width, c.height);
  ex.drawImage(c, 0, 0);
  ex.globalCompositeOperation = 'source-in';
  ex.fillStyle = au.col;
  ex.fillRect(0, 0, e.width, e.height);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-over';
  for (const [blur, a] of [
    [au.r * 0.35, au.a],
    [au.r, au.a * 0.8],
  ] as const) {
    g.filter = `blur(${(blur * k).toFixed(2)}px)`;
    g.globalAlpha = a;
    g.drawImage(e, 0, 0);
    g.drawImage(e, 0, 0);
  }
  g.restore();
}

/** The lit edge of what's on `c` (its alpha) towards the light, added over it (`g` is c's context, k its scale). */
function rimLight(g: Ctx, c: HTMLCanvasElement, rl: RimLight, k: number): void {
  const [fx, fy] = rl.from;
  const n = Math.hypot(fx, fy) || 1;
  const d = (rl.w ?? 5) * k;
  const [e, ex] = makeCanvas(c.width, c.height);
  // the figure less itself moved away from the light: what's left is its edge facing the light
  const dx = (-fx / n) * d;
  const dy = (-fy / n) * d;
  ex.drawImage(c, 0, 0);
  ex.globalCompositeOperation = 'destination-out';
  ex.drawImage(c, dx, dy);
  // (not the strip along the canvas's edge the move uncovered: a leg running off the top is no edge)
  if (dx > 0) ex.clearRect(0, 0, Math.ceil(dx), e.height);
  if (dx < 0) ex.clearRect(e.width + Math.floor(dx), 0, Math.ceil(-dx), e.height);
  if (dy > 0) ex.clearRect(0, 0, e.width, Math.ceil(dy));
  if (dy < 0) ex.clearRect(0, e.height + Math.floor(dy), e.width, Math.ceil(-dy));
  ex.globalCompositeOperation = 'source-in';
  ex.fillStyle = rl.col;
  ex.fillRect(0, 0, e.width, e.height);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = rl.a;
  const s = (rl.soft ?? 1.5) * k;
  if (s > 0) g.filter = `blur(${s.toFixed(2)}px)`;
  g.drawImage(e, 0, 0);
  g.filter = 'none';
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = rl.a * 0.5;
  g.drawImage(e, 0, 0);
  g.restore();
}

/** A soft wash of colour over a round patch (inside footIn's `over`: a sting's redness, a glare). */
export function patch(ctx: Ctx, x: number, y: number, rx: number, ry: number, col: string, a: number, op: GlobalCompositeOperation = 'source-atop'): void {
  ctx.save();
  ctx.globalCompositeOperation = op;
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.55, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

/** A grain of salt or sugar: a tiny cube, its top lit, its right side shaded, a glint. */
export function crystal(ctx: Ctx, x: number, y: number, s: number, rot: number, col = '#ffffff'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const lo = mix(col, '#7a8ea8', 0.45);
  ctx.fillStyle = mix(col, '#b8c8dc', 0.25);
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.fillStyle = lo;
  ctx.beginPath();
  ctx.moveTo(s / 2, -s / 2);
  ctx.lineTo(s / 2 + s * 0.35, -s / 2 + s * 0.3);
  ctx.lineTo(s / 2 + s * 0.35, s / 2 + s * 0.3);
  ctx.lineTo(-s / 2 + s * 0.35, s / 2 + s * 0.3);
  ctx.lineTo(-s / 2, s / 2);
  ctx.lineTo(s / 2, s / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = col;
  ctx.fillRect(-s / 2, -s / 2, s * 0.6, s * 0.5);
  ctx.strokeStyle = rgba('#3a4a60', 0.55);
  ctx.lineWidth = Math.max(0.4, s * 0.14);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
}

/** A stream of grains poured from (x0, y0) falling to (x1, y1): thin where it leaves the holes, spreading as it falls. */
export function pour(ctx: Ctx, r: R, x0: number, y0: number, x1: number, y1: number, n: number, size: number, sag = 0.25): void {
  for (let i = 0; i < n; i++) {
    const t = r() ** 0.8;
    // a falling arc: out along the pour, then down
    const mx = x0 + (x1 - x0) * t;
    const my = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * (y1 - y0) * -sag;
    const spread = (2 + t * 14) * (r() - 0.5) * 2;
    crystal(ctx, mx + spread, my + spread * 0.4, size * (0.6 + r() * 0.7), r() * Math.PI, '#ffffff');
  }
}

/** A drop of sweat flung off (a glossy bead, lit from the key light, with a short trail behind it). */
export function sweatDrop(ctx: Ctx, x: number, y: number, s: number, dir: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);
  // the trail
  ctx.strokeStyle = rgba('#d8f0ff', 0.55);
  ctx.lineWidth = s * 0.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 2.6, 0);
  ctx.lineTo(-s * 0.8, 0);
  ctx.stroke();
  // the bead: pointed behind, round ahead
  const g = ctx.createRadialGradient(-s * 0.2, -s * 0.3, s * 0.1, 0, 0, s);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, '#c9ecff');
  g.addColorStop(1, '#5aa8d8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-s * 1.4, 0);
  ctx.quadraticCurveTo(-s * 0.4, -s * 0.85, s * 0.3, -s * 0.7);
  ctx.arc(s * 0.2, 0, s * 0.72, -Math.PI / 2, Math.PI / 2);
  ctx.quadraticCurveTo(-s * 0.4, s * 0.85, -s * 1.4, 0);
  ctx.fill();
  ctx.strokeStyle = shade('#2a4a68', -0.1);
  ctx.lineWidth = Math.max(0.6, s * 0.18);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(s * 0.05, -s * 0.28, s * 0.22, s * 0.13, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Short ink strokes beside something that jerks (a flinch): curved, thicker in the middle. */
export function jolt(ctx: Ctx, x: number, y: number, len: number, ang: number, n = 3, col = '#2a1810'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = rgba(col, 0.85);
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const oy = (i - (n - 1) / 2) * len * 0.42;
    ctx.lineWidth = Math.max(1, len * 0.12) * (i === (n - 1) / 2 ? 1.2 : 0.9);
    ctx.beginPath();
    ctx.moveTo(0, oy);
    ctx.quadraticCurveTo(len * 0.5, oy - len * 0.12, len * (i === (n - 1) / 2 ? 1 : 0.75), oy);
    ctx.stroke();
  }
  ctx.restore();
}

/** The key light's warm edge along the top left of whatever was just drawn on a layer of its own (source-atop). */
export function keyEdge(ctx: Ctx, x: number, y: number, r: number, a = 0.3): void {
  patch(ctx, x, y, r, r, LIGHT.key, a, 'source-atop');
}

/** What's painted below `y` (scene units) seen through water: shifted sideways band by band on a slow wave (more the
 *  deeper it goes), then softened, as the surface bends and the water blurs it. On a sprite's or a layer's own canvas. */
export function refractBelow(ctx: Ctx, y: number, o: { amp?: number; wave?: number; blur?: number } = {}): void {
  const m = ctx.getTransform();
  const cv = ctx.canvas;
  const k = Math.hypot(m.a, m.b) || 1;
  const y0 = Math.max(0, Math.floor(m.d * y + m.f));
  if (y0 >= cv.height) return;
  const h = cv.height - y0;
  const [src, sx] = makeCanvas(cv.width, h);
  sx.drawImage(cv, 0, y0, cv.width, h, 0, 0, cv.width, h);
  const [out, ox] = makeCanvas(cv.width, h);
  const band = Math.max(2, Math.round(3 * k));
  const amp = (o.amp ?? 3) * k;
  const wave = (o.wave ?? 26) * k;
  for (let j = 0; j < h; j += band) {
    const dx = Math.sin((j / wave) * Math.PI * 2) * amp * Math.min(1, j / (30 * k));
    ox.drawImage(src, 0, j, cv.width, band, dx, j, cv.width, band);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, y0, cv.width, h);
  ctx.filter = `blur(${((o.blur ?? 1.5) * k).toFixed(2)}px)`;
  ctx.drawImage(out, 0, y0);
  ctx.restore();
}
