// Eaten pizzas crumbling away (GameLook.crumbling: Next Wave pressed with a pizza eaten and not rebaked; the core holds
// the shop CRUMBLE_MS, src/core/shop.ts, then takes them off and closes it). On the shop's table, each one's tile:
//
//   1. the crack (CRACK_MS): the tile shudders and jagged cracks run out across what's left on its plate from near the
//      middle to past the rim, branching, crumbs jumping off where they reach it, with a dry crunch;
//   2. the break: the plate falls apart along those same cracks, each piece its own cut of the picture, popping out a
//      little, then dropping and tumbling as a breath of wind carries it off (towards the nearer side of the screen),
//      crumbling smaller and fading, crumbs and dust coming off it, a dusty cloud where it was; a soft puff and a
//      trickle of falling crumbs. The tile's left an empty, dusty place.
//
// Drawn on a canvas in the bursts' layer (src/ui/pizzaDeal.ts), over the tile and the space below it, so it outlives
// the shop closing. Every random draw is the cosmetic generator's. Reduced motion: the sounds and the tile emptying, no
// cracks, pieces or crumbs.

import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { save } from '../systems/save';
import { burstLayer } from './pizzaDeal';

/** Its sounds that load lazily (wanted as a shop opens with a pizza eaten; sfx_legendpuff loads at boot). */
export const CRUMBLE_SFX = ['sfx_smack_crispy_heavy', 'sfx_sandcastle_pour'];
const CRACK_MS = 380;
const BREAK_MS = 700;
const PIECES = 7;
/** One tile a beat after another. */
const STAGGER = 70;

type Pt = [number, number];

/** `pizzas`: the crumbling pizzas' places on the table (the tiles in order) and crust colours. */
export function tableCrumble(screen: HTMLElement | null, pizzas: readonly { place: number; crust: string }[]): void {
  if (!screen || !pizzas.length) return;
  // (the shop is held while they go: nothing in it can be pressed)
  screen.classList.add('crumbling');
  const tiles = [...screen.querySelectorAll<HTMLElement>('.shop-sec.table .ptile')];
  const calm = !!save.settings.reducedMotion;
  const loud = pizzas.length > 1 ? 0.8 : 1;
  pizzas.forEach(({ place, crust }, n) => {
    const tile = tiles[place];
    const img = tile?.querySelector<HTMLImageElement>('.pt-pic img');
    if (!tile) return;
    const delay = n * STAGGER;
    setTimeout(() => {
      tile.classList.add(calm ? 'tcrumble-calm' : 'tcrumble');
      audio.sfx('sfx_smack_crispy_heavy', { volume: 0.75 * loud, rate: 0.8, throttle: 50 });
    }, delay);
    setTimeout(() => {
      tile.classList.add('tcrumble-gone');
      audio.sfx('sfx_legendpuff', { volume: 0.6 * loud, rate: 0.78, throttle: 50 });
      audio.sfx('sfx_sandcastle_pour', { volume: 0.4 * loud, rate: 1.15, throttle: 50 });
    }, delay + CRACK_MS);
    if (!calm && img && img.complete && img.naturalWidth) crumbleOne(img, crust, delay);
  });
}

/** The cracks, the pieces, the crumbs and the dust over one tile's picture. */
function crumbleOne(img: HTMLImageElement, crust: string, delay: number): void {
  const r = img.getBoundingClientRect();
  if (!r.width) return;
  const wind = r.left + r.width / 2 < window.innerWidth / 2 ? -1 : 1;
  // the canvas: the picture with room round it for the pieces to fly (more below, where they fall)
  const padX = r.width * 2.2;
  const padT = r.height * 0.8;
  const padB = r.height * 3;
  const cw = r.width + padX * 2;
  const ch = r.height + padT + padB;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  cv.className = 'tcrumble-canvas';
  cv.width = Math.ceil(cw * dpr);
  cv.height = Math.ceil(ch * dpr);
  cv.style.cssText = `left:${r.left - padX}px;top:${r.top - padT}px;width:${cw}px;height:${ch}px`;
  burstLayer().appendChild(cv);
  const ctx = cv.getContext('2d')!;
  ctx.scale(dpr, dpr);
  // (canvas px: the picture's top left at ox, oy)
  const ox = padX;
  const oy = padT;
  const w = r.width;
  const h = r.height;
  const rx = w * 0.49;
  const ry = h * 0.47;
  const mx = ox + w / 2 + (crand() - 0.5) * rx * 0.25;
  const my = oy + h / 2 + (crand() - 0.5) * ry * 0.25;
  const a0 = crand() * Math.PI * 2;
  const angles: number[] = [];
  for (let i = 0; i < PIECES; i++) angles.push(a0 + ((i + 0.25 + crand() * 0.5) / PIECES) * Math.PI * 2);
  const cracks: Pt[][] = angles.map((a) => {
    const pts: Pt[] = [[mx, my]];
    for (let j = 1; j <= 6; j++) {
      const jit = (crand() - 0.5) * 0.3;
      pts.push([mx + Math.cos(a + jit) * rx * (j / 6) * 1.08, my + Math.sin(a + jit) * ry * (j / 6) * 1.08]);
    }
    return pts;
  });
  const branches: Pt[][] = cracks.map((pts, i) => {
    const [bx, by] = pts[2 + (i % 3)];
    const a = angles[i] + (crand() < 0.5 ? -1 : 1) * (0.5 + crand() * 0.4);
    const len = 0.16 + crand() * 0.14;
    return [[bx, by], [bx + Math.cos(a) * rx * len * 0.5, by + Math.sin(a) * ry * len * 0.5], [bx + Math.cos(a + 0.2) * rx * len, by + Math.sin(a + 0.2) * ry * len]];
  });
  const lw = Math.max(1, w / 70);

  // the pieces: the picture cut along the cracks, out past the rim between each two
  const far = Math.max(w, h) * 3;
  const pieces = angles.map((aa, i) => {
    const a = cracks[i];
    const b = cracks[(i + 1) % PIECES];
    let ab = angles[(i + 1) % PIECES];
    if (ab <= aa) ab += Math.PI * 2;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * dpr);
    c.height = Math.ceil(h * dpr);
    const pc = c.getContext('2d')!;
    pc.scale(dpr, dpr);
    pc.translate(-ox, -oy);
    pc.beginPath();
    a.forEach(([x, y], j) => (j ? pc.lineTo(x, y) : pc.moveTo(x, y)));
    for (let j = 0; j <= 6; j++) {
      const t = aa + ((ab - aa) * j) / 6;
      pc.lineTo(mx + Math.cos(t) * far, my + Math.sin(t) * far);
    }
    for (let j = b.length - 1; j >= 0; j--) pc.lineTo(b[j][0], b[j][1]);
    pc.closePath();
    pc.clip();
    pc.drawImage(img, ox, oy, w, h);
    // (its broken edges darkened, so a piece reads against the tile at a phone's size)
    pc.strokeStyle = 'rgba(70,38,16,0.85)';
    pc.lineWidth = lw * 2.4;
    pc.stroke();
    const mid = (aa + ab) / 2;
    const dx = Math.cos(mid);
    const dy = Math.sin(mid);
    return {
      c,
      // its middle (half way out along its wedge): it turns about there
      px: mx + dx * rx * 0.5,
      py: my + dy * ry * 0.5,
      dx,
      dy,
      pop: w * (0.05 + crand() * 0.07),
      drop: h * (1.9 + crand() * 1.1),
      blow: wind * w * (0.7 + crand() * 0.7) + dx * w * 0.15,
      spin: ((crand() - 0.5) * 90 + wind * 35) * (Math.PI / 180),
      hold: crand() * 0.15,
      shed: 0,
    };
  });

  // crumbs and dust (their own little physics: px/s, s)
  const crumbCols = [crust, shade(crust, 0.75), shade(crust, 0.55), '#f2c37a', '#fff4e4'];
  const crumbs: { x: number; y: number; vx: number; vy: number; s: number; c: string; t: number; life: number; rot: number }[] = [];
  const dust: { x: number; y: number; vx: number; vy: number; s: number; t: number; life: number }[] = [];
  const unit = w / 120;
  const shedCrumbs = (x: number, y: number, n: number) => {
    for (let k = 0; k < n; k++)
      crumbs.push({ x, y, vx: (crand() - 0.3) * 60 * unit * wind + wind * 35 * unit, vy: -(40 + crand() * 160) * unit, s: (1.6 + crand() * 2.4) * unit, c: crumbCols[k % crumbCols.length], t: 0, life: 0.6 + crand() * 0.5, rot: crand() * 6 });
  };
  const puff = (x: number, y: number, n: number) => {
    for (let k = 0; k < n; k++) dust.push({ x: x + (crand() - 0.5) * w * 0.3, y: y + (crand() - 0.5) * h * 0.2, vx: wind * (20 + crand() * 90) * unit, vy: -(5 + crand() * 40) * unit, s: (10 + crand() * 12) * unit, t: 0, life: 0.8 + crand() * 0.6 });
  };

  let t0 = -1;
  let last = 0;
  let broke = false;
  let shownCrack = 0;
  const frame = (now: number) => {
    if (!cv.isConnected) return;
    if (t0 < 0) t0 = now + delay;
    const t = now - t0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    if (t < 0) return requestAnimationFrame(frame);
    ctx.clearRect(0, 0, cw, ch);
    if (t < CRACK_MS) {
      // 1. the crack, over the tile's own picture (and its EATEN stamp; the tile shudders, style.css): the cracks
      // growing (the branches from half way), crumbs off their ends
      const u = t / CRACK_MS;
      ctx.save();
      const g = Math.min(1, u * 1.3);
      const lines = [...cracks.map((pts) => ({ pts, g })), ...branches.map((pts) => ({ pts, g: Math.max(0, g * 2 - 1) }))];
      for (const [k, col] of [[1, 'rgba(52,30,16,0.9)'], [0.4, 'rgba(255,226,180,0.6)']] as [number, string][]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw * 1.7 * k;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const lift = k < 1 ? lw * 0.6 : 0;
        for (const { pts, g: lg } of lines) {
          if (lg <= 0) continue;
          const n = (pts.length - 1) * lg;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1] + lift);
          for (let q = 1; q <= Math.ceil(n); q++) {
            const f = Math.min(1, n - (q - 1));
            const [x0, y0] = pts[q - 1];
            const [x1, y1] = pts[q];
            ctx.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + lift);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
      // (a couple of crumbs off each crack as it reaches the rim)
      const reached = cracks.filter((_, i) => g >= 0.75 + (i % 3) * 0.08).length;
      for (; shownCrack < reached; shownCrack++) {
        const end = cracks[shownCrack][cracks[shownCrack].length - 1];
        shedCrumbs(end[0], end[1], 2);
      }
    } else {
      // 2. the break: the tile's own picture hidden, its pieces drawn from here
      if (!broke) {
        broke = true;
        img.style.visibility = 'hidden';
        puff(mx, my, 9);
        shedCrumbs(mx, my, 14);
      }
      const u = (t - CRACK_MS) / BREAK_MS;
      for (const p of pieces) {
        const v = Math.max(0, (u - p.hold) / (1 - p.hold));
        const pop = Math.min(1, u / 0.18);
        const popE = 1 - (1 - pop) * (1 - pop);
        const x = p.px + p.dx * p.pop * popE + p.blow * Math.pow(v, 1.6);
        const y = p.py + p.dy * p.pop * 0.6 * popE - h * 0.05 * popE + p.drop * v * v;
        const s = 1 - 0.7 * v * v;
        const a = 1 - Math.min(1, Math.max(0, (u - 0.3 - p.hold) / 0.6));
        if (a <= 0) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(x, y);
        ctx.rotate(p.spin * v);
        ctx.scale(s, s);
        // (a soft shadow under it: it stands off the tile)
        ctx.shadowColor = 'rgba(40,20,8,0.45)';
        ctx.shadowBlur = 5 * unit;
        ctx.shadowOffsetY = 3 * unit;
        ctx.drawImage(p.c, ox - p.px, oy - p.py, w, h);
        ctx.restore();
        // crumbs and a wisp of dust off it as it goes
        const due = Math.floor(v * 5);
        for (; p.shed < due; p.shed++) {
          shedCrumbs(x, y, 3);
          puff(x, y, 1);
        }
      }
    }
    // the crumbs fall (and blow), the dust drifts and spreads
    for (const d of dust) {
      d.t += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const k = d.t / d.life;
      if (k >= 1) continue;
      const rr = d.s * (1 + k * 2.4);
      const gr = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, rr);
      gr.addColorStop(0, `rgba(217,192,154,${0.42 * (1 - k)})`);
      gr.addColorStop(1, 'rgba(217,192,154,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(d.x - rr, d.y - rr, rr * 2, rr * 2);
    }
    for (const c of crumbs) {
      c.t += dt;
      c.vy += 1100 * unit * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const k = c.t / c.life;
      if (k >= 1) continue;
      ctx.save();
      ctx.globalAlpha = 1 - k * k;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot + c.t * 6);
      ctx.fillStyle = c.c;
      ctx.beginPath();
      ctx.moveTo(-c.s, -c.s * 0.4);
      ctx.lineTo(c.s * 0.3, -c.s);
      ctx.lineTo(c.s, c.s * 0.2);
      ctx.lineTo(-c.s * 0.2, c.s * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (t < CRACK_MS + BREAK_MS + 700) requestAnimationFrame(frame);
    else cv.remove();
  };
  requestAnimationFrame(frame);
}

/** A '#rrggbb' colour darkened by f. */
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(v * f);
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
