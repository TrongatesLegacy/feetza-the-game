// A distant crowd of feet: an army of roster feet in rows on a ground in perspective (world.ts's `Ground`), front-on as
// always, small and far, so a picture can show a horde without painting each foot big. Each foot is the game's own
// (style.figure's drawFigure, drawn once a kind at a reference size and scaled down), its leg fading up into the haze,
// a contact shadow under it; each row is seen through the air at its depth (paler, the haze's colour, less contrast)
// and caught on one side by the light (a fire, a low sun). Rows are baked apart, so live code can march them (each
// row hopping on its own beat).
//
// - `crowdRows(o)`: the rows, far to near, each a canvas with its place.
// - `footCrowd(ctx, o)`: the rows painted (a still).
// - `crowdLive(rows, o)`: the rows marching (drawn at t over a loop: seamless).

import { STANCES, type Stance, drawFigure } from '../style/figure';
import { type Ctx, makeCanvas, rgba, rng } from '../util';
import { type Air } from './kit';
import { type Ground, airDepth, groundX, groundY } from './world';

export interface CrowdOpts {
  g: Ground;
  /** The roster feet it's made of (each foot one of these, in turn with a shuffle). */
  ids: string[];
  /** Rows from depth z0 (near) to z1 (far). */
  rows: number;
  z0: number;
  z1: number;
  /** How wide the army is at each row (u, −1…1 the frame at z = 1). */
  u0: number;
  u1: number;
  /** A foot's width at z = 1 (units), and how many feet a row at z = 1 holds across its width. */
  size: number;
  density?: number;
  /** Its leg (design units) before it fades. */
  leg?: number;
  stance?: Stance;
  air: Air;
  /** The light on one side of them: where (x) and its colour. */
  lightX?: number;
  lightCol?: string;
  /** Backlit (the light behind them: a burning horizon, a low sun): how far they fall into silhouette (0…1), in
   *  this colour. */
  backlit?: number;
  shadowCol?: string;
  seed?: number;
}

export interface CrowdRow {
  img: HTMLCanvasElement;
  /** Its box (units) and depth. */
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

const REF = 90;

/** Each foot kind drawn once at the reference width, its leg fading out up top. */
function kindImage(id: string, stance: Stance, leg: number): HTMLCanvasElement {
  const k = REF / 220;
  const H = Math.ceil((leg + 280) * k);
  const [c, x] = makeCanvas(REF + 10, H);
  drawFigure(x, id, stance, (REF + 10) / 2, H - 6 * k, REF, { leg, px: 1 });
  // (the leg fades up into the air)
  x.globalCompositeOperation = 'destination-out';
  const g = x.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, H * 0.55);
  return c;
}

/** The crowd's rows, far to near, each baked with its feet, their shadows, the air and the light. */
export function crowdRows(o: CrowdOpts): CrowdRow[] {
  const r = rng(o.seed ?? 13);
  const leg = o.leg ?? 120;
  const kinds = o.ids.map((id) => kindImage(id, o.stance ?? STANCES.rest, leg));
  const out: CrowdRow[] = [];
  for (let i = o.rows - 1; i >= 0; i--) {
    const z = o.z0 * (o.z1 / o.z0) ** (i / Math.max(1, o.rows - 1));
    const fw = o.size / z;
    const y = groundY(o.g, z);
    const xa = groundX(o.g, o.u0, z);
    const xb = groundX(o.g, o.u1, z);
    const n = Math.max(1, Math.round(((xb - xa) / fw) * (o.density ?? 0.7)));
    const kh = kinds[0].height * (fw / REF);
    const pad = fw;
    const W = Math.ceil(xb - xa + pad * 2);
    const H = Math.ceil(kh + fw * 0.4);
    // (a row's canvas at the ctx's scale it'll be drawn at: 2 texels a unit, crisp when the card is shown big)
    const S = 2;
    const [c, x] = makeCanvas(W * S, H * S);
    x.scale(S, S);
    const ad = airDepth(z);
    for (let j = 0; j < n; j++) {
      const fx = pad + ((j + 0.5 + (r() - 0.5) * 0.5) / n) * (xb - xa);
      const fy = H - fw * 0.2 + (r() - 0.5) * fw * 0.15;
      const img = kinds[Math.floor(r() * kinds.length)];
      const s = (fw / REF) * (0.9 + r() * 0.2);
      // its shadow on the ground
      x.fillStyle = rgba('#000000', 0.45 * (1 - ad * 0.7));
      x.beginPath();
      x.ellipse(fx + fw * 0.08, fy, fw * 0.55, fw * 0.12, 0, 0, Math.PI * 2);
      x.fill();
      x.drawImage(img, fx - (img.width * s) / 2, fy - img.height * s + 6 * (REF / 220) * s, img.width * s, img.height * s);
    }
    // backlit: their faces towards us in shadow; then the air at its depth (by how far back in the army it is) and the
    // light on its side
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    if (o.backlit) {
      x.fillStyle = rgba(o.shadowCol ?? '#1a0a0a', o.backlit);
      x.fillRect(0, 0, c.width, c.height);
    }
    const rel = o.rows > 1 ? i / (o.rows - 1) : 0;
    x.fillStyle = rgba(o.air.color, Math.min(0.9, (0.08 + rel * 0.6) * o.air.far + ad * 0.05));
    x.fillRect(0, 0, c.width, c.height);
    if (o.lightCol) {
      const lx = ((o.lightX ?? 0) - (xa - pad)) * S;
      const g = x.createLinearGradient(lx, 0, lx + (lx < c.width / 2 ? c.width : -c.width), 0);
      g.addColorStop(0, rgba(o.lightCol, 0.22 * (1 - ad * 0.5)));
      g.addColorStop(1, rgba(o.lightCol, 0.05));
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = g;
      x.fillRect(0, 0, c.width, c.height);
    }
    out.push({ img: c, x: xa - pad, y: y - H + fw * 0.2, w: W, h: H, z });
  }
  return out;
}

/** The crowd painted as a still. */
export function footCrowd(ctx: Ctx, o: CrowdOpts): CrowdRow[] {
  const rows = crowdRows(o);
  for (const row of rows) ctx.drawImage(row.img, row.x, row.y, row.w, row.h);
  return rows;
}

/** The crowd marching: each row hopping (a stomp's up and down) `beats` times a loop, each row a step behind the one in
 *  front, the hop's height at its depth. Draw at t (seconds) over `loop`. */
export function crowdLive(rows: CrowdRow[], o: { loop: number; beats: number; hop?: number }): { draw(ctx: Ctx, t: number): void } {
  return {
    draw(ctx, t) {
      const u = (((t / o.loop) % 1) + 1) % 1;
      rows.forEach((row, i) => {
        const ph = (u * o.beats + i * 0.37) % 1;
        const hop = Math.abs(Math.sin(ph * Math.PI)) * (o.hop ?? 6) / row.z;
        ctx.drawImage(row.img, row.x, row.y - hop, row.w, row.h);
      });
    },
  };
}
