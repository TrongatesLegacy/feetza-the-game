// Brutal Crits' card (Epic: a window, always moving): the wrecking peel (the Epic gate, BC1). A demolition site at
// dusk: an orange sky going violet, the sun down behind a city skyline with its first lit windows, a tower crane up on
// the left with its jib across the top, a half-knocked-down brick wall's broken end on the left, and rubble, rebar and
// dust across the ground. On the crane's cable hangs a giant steel peel, its blade swung right back. It lets go,
// swings down (the brightest thing in the picture, the low sun along its edge) and smacks Steel-Toe Stomper square on:
// a flash, CRIT!, a ring of dust blown out along the rubble, chunks thrown, and he's launched on a quick little arc over
// the skyline and twinkles away. The peel swings on and settles; he drops back in from the sky onto the rubble with a
// thump, and the crane hauls the peel back up for the next one.
//
// Far to near: the sky and the sun, the skyline, the crane, the wall's end, the rubble; live: the peel on its cable,
// the foot, the hit (flash, dust ring, chunks), the twinkle, the crane's warning light, drifting dust; the peel rocking
// on its cable in the evening wind while it hangs back between goes (loops never pause), still by the time it lets go.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { bricks } from '../../art/scene/materials';
import { surface } from '../../art/scene/paint';
import { sun } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('brutal');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#1a1018';

/** The skyline's foot (the horizon), where the rubble field starts. */
const HOR = 172;
/** The crane's jib tip: the cable's pivot; the cable's length to the peel's blade centre. */
const PIV = { x: 236, y: 14 };
const CABLE = 186;
/** The peel's blade radius on the card. */
const BLADE = 52;
/** The foot: its sole's contact on the rubble, its width. */
const FOOT = { id: 'boot', x: 424, y: 266, w: 100 };
/** Where he flies to: a spot over the skyline, small and far, where he twinkles. */
const AWAY = { x: 492, y: 104 };
/** The swing's angles (from straight down, + to the right): held back, and where the blade meets him. */
const BACK = -0.88;
/** The beats: let go, the hit, the flight done (the twinkle), back from the sky, landed, the haul back up. */
const B = { go: 0.7, hit: 1.6, away: 2.5, drop: 4.7, land: 5.05, haul0: 5.6, haul1: 7.7 };
/** The still: the moment of the hit, the flash and the dust going out, him just leaving the ground. */
const STILL_T = 1.7;

// ——— the swing ———

/** The peel's angle on its cable at t: held back, the swing down into him, the swing on (damped) and the haul back. */
function swingAt(t: number): number {
  return swingBeat(t) + swayAt(t);
}
/** The load's own sway while it hangs back between goes (a long cable in the evening wind never hangs dead still): it
 *  grows as the haul tops out and dies away before it lets go, so the swing down and the hit are as they were. */
function swayAt(t: number): number {
  const env = t >= B.haul0 ? sstep(B.haul0 + 0.9, B.haul1 - 0.2, t) : 1 - sstep(0.05, B.go - 0.05, t);
  return env * (Math.sin(t * w(2.4)) * 0.028 + Math.sin(t * w(4.7) + 1.1) * 0.006);
}
function swingBeat(t: number): number {
  if (t < B.go) return BACK - sstep(0, B.go, t) * 0.04 + Math.sin(t * w(2)) * 0.006;
  // the free swing down: a pendulum from BACK, reaching HIT_A at B.hit
  if (t < B.hit) {
    const u = (t - B.go) / (B.hit - B.go);
    return lerp(BACK - 0.04, HIT_A, 1 - Math.cos((u * Math.PI) / 2) ** 1.4);
  }
  // knocked back by the hit and swinging on, damped round the bottom, then hauled back up
  const k = t - B.hit;
  const free = HIT_A * Math.exp(-k * 0.55) * Math.cos(k * 2.6);
  const h = sstep(B.haul0, B.haul1, t);
  return lerp(free, BACK, h);
}
const HIT_A = 0.44;

/** The blade's centre at angle a. */
function bladeAt(a: number): [number, number] {
  return [PIV.x + Math.sin(a) * CABLE, PIV.y + Math.cos(a) * CABLE];
}

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HOR);
  g.addColorStop(0, '#2a2050');
  g.addColorStop(0.35, '#6a3a6a');
  g.addColorStop(0.7, '#e0603a');
  g.addColorStop(1, '#ffb060');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HOR + 4);
  // the sun just down behind the skyline, right of centre
  sun(ctx, 470, HOR - 18, 20, { disc: '#fff0c0', glow: '#ff9a4a', a: 0.75, squash: 0.55, clipY: HOR - 8 });
  // long thin clouds, lit underneath
  for (let i = 0; i < 7; i++) {
    const y = 26 + i * 15 + r() * 6;
    const x = r() * W;
    const l = 80 + r() * 160;
    const cg = ctx.createLinearGradient(0, y - 3, 0, y + 4);
    cg.addColorStop(0, rgba('#5a3a6a', 0.55));
    cg.addColorStop(1, rgba(i > 3 ? '#ffb070' : '#e8806a', 0.7));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, l / 2, 2.5 + r() * 2, 0, 0, TAU);
    ctx.fill();
  }
}

/** The city beyond the site: two rows of towers, the far one hazed into the dusk, the near one dark with lit windows. */
function skyline(ctx: Ctx, r: R): void {
  for (const [row, col, h0, h1, lit] of [
    [0, '#8a4a5a', 30, 70, 0.0],
    [1, '#3a2236', 20, 56, 0.5],
  ] as const) {
    let x = -10;
    while (x < W + 10) {
      const bw = 18 + r() * 34;
      const bh = h0 + r() * (h1 - h0);
      const y = HOR - bh - (row ? 0 : 8);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, bw, HOR - y + 2);
      // a roof detail: a water tank, an aerial, a stepped top
      const k = r();
      if (k < 0.25) {
        ctx.fillRect(x + bw * 0.3, y - 6, bw * 0.3, 6);
      } else if (k < 0.45) {
        ctx.fillRect(x + bw * 0.5, y - 14, 1.2, 14);
      } else if (k < 0.6) {
        ctx.fillRect(x + 4, y - 5, bw - 8, 5);
      }
      if (row === 0) {
        // the haze's rim: the sunset catching their right edges
        ctx.fillStyle = rgba('#ffb070', 0.3);
        ctx.fillRect(x + bw - 2, y, 2, HOR - y);
      }
      if (lit) {
        for (let wy = y + 5; wy < HOR - 4; wy += 6) {
          for (let wx = x + 3; wx < x + bw - 4; wx += 5) {
            if (r() < 0.22) {
              ctx.fillStyle = rgba(r() < 0.5 ? '#ffd890' : '#ffe8b0', 0.55 + r() * 0.4);
              ctx.fillRect(wx, wy, 2.4, 3);
            }
          }
        }
      }
      x += bw + r() * 4;
    }
  }
  // the dust and haze over the site's edge
  const hg = ctx.createLinearGradient(0, HOR - 30, 0, HOR + 6);
  hg.addColorStop(0, rgba('#ff9a60', 0));
  hg.addColorStop(1, rgba('#e8906a', 0.45));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HOR - 30, W, 36);
}

/** The tower crane: its mast up the left edge, the jib across the top to the cable's trolley, the counter-jib off the
 *  left, all lattice, dark against the sky with the sunset along its right-facing members. */
function crane(ctx: Ctx): void {
  const lattice = (x0: number, y0: number, x1: number, y1: number, wd: number, n: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy);
    const nx = (-dy / l) * wd;
    const ny = (dx / l) * wd;
    ctx.strokeStyle = '#2a1a22';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.moveTo(x0 + nx, y0 + ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const u0 = i / n;
      const u1 = (i + 1) / n;
      ctx.moveTo(x0 + dx * u0, y0 + dy * u0);
      ctx.lineTo(x0 + dx * u1 + nx, y0 + dy * u1 + ny);
      ctx.lineTo(x0 + dx * u1, y0 + dy * u1);
    }
    ctx.stroke();
    // the sunset along its lit chord
    ctx.strokeStyle = rgba('#ffa060', 0.7);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x0 + nx + 1, y0 + ny);
    ctx.lineTo(x1 + nx + 1, y1 + ny);
    ctx.stroke();
  };
  // the mast, up the left out of the frame's top, standing beyond the wall
  lattice(36, HOR + 10, 36, -10, 18, 14);
  // (the jib runs across just under the frame's top)
  // the jib: from the mast's top out to the right past the pivot
  lattice(10, PIV.y - 4, PIV.x + 60, PIV.y - 10, 10, 18);
  // the counter-jib off the left, its concrete weights
  ctx.fillStyle = '#4a3a40';
  ctx.fillRect(0, PIV.y - 6, 18, 16);
  // the cab at the mast's top
  ctx.fillStyle = '#3a2a30';
  ctx.fillRect(28, PIV.y + 6, 30, 18);
  ctx.fillStyle = rgba('#ffd890', 0.8);
  ctx.fillRect(32, PIV.y + 10, 9, 7);
  ctx.fillRect(44, PIV.y + 10, 9, 7);
  // the trolley on the jib over the pivot, its wheels
  ctx.fillStyle = '#2a1a22';
  ctx.fillRect(PIV.x - 10, PIV.y - 2, 20, 8);
  ctx.fillStyle = '#e8b030';
  ctx.fillRect(PIV.x - 10, PIV.y + 4, 20, 2);
}

/** The wall's broken end on the left: a column of brick, knocked down in steps, its torn edge and plaster, a few bricks
 *  hanging off it. Narrow; the site goes on behind it. */
function wall(ctx: Ctx, r: R): void {
  const edge: [number, number][] = [
    [0, 92], [44, 92], [48, 108], [62, 110], [66, 132], [82, 136], [80, 160], [96, 166], [94, 196], [110, 204], [106, 240], [0, 240],
  ];
  ctx.save();
  ctx.beginPath();
  edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  bricks(ctx, r, { x: 0, y: 88, w: 120, h: 156 }, ['#8a3a2a', '#9a4a30', '#7a2e22', '#a85a3a'], '#c8b8a0', 26, 11);
  // the dusk on its face from the right, shade on the left
  const g = ctx.createLinearGradient(0, 0, 110, 0);
  g.addColorStop(0, rgba('#1a0a18', 0.55));
  g.addColorStop(1, rgba('#ff9a5a', 0.18));
  ctx.fillStyle = g;
  ctx.fillRect(0, 88, 120, 156);
  ctx.restore();
  // the torn edge: an ink line, the brick ends lit along it
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.beginPath();
  edge.slice(0, -1).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb070', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  edge.slice(1, -1).forEach(([x, y], i) => (i ? ctx.lineTo(x - 1.5, y + 1) : ctx.moveTo(x - 1.5, y + 1)));
  ctx.stroke();
  // a rebar or two sticking out of its broken top
  ctx.strokeStyle = '#4a2a22';
  ctx.lineWidth = 1.8;
  for (const [x, y, dx, dy] of [[30, 92, 6, -22], [58, 110, 14, -16], [76, 136, 18, -6]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * 0.3, y + dy * 0.7, x + dx, y + dy);
    ctx.stroke();
  }
}

/** The rubble field: broken ground running from the horizon to the front, heaps of brick and concrete, rebar bent out
 *  of slabs, the dusk along their tops, the dust in the low places. Calm in its middle for the card's text. */
function rubble(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: HOR, w: W, h: H - HOR }, '#7a5a52', { vary: 0.5, warm: '#b8785a', cool: '#4a3a48', seed: 31, strokes: 0.5, strokeAng: 0 });
  texture(ctx, 'stone', (c) => c.rect(0, HOR, W, H - HOR), { x: 0, y: HOR, w: W, h: H - HOR }, { scale: 22, alpha: 0.35 });
  // the low sun across the ground: warm far off, cooler and darker towards us
  const g = ctx.createLinearGradient(0, HOR, 0, H);
  g.addColorStop(0, rgba('#ff9a60', 0.35));
  g.addColorStop(0.5, rgba('#ff9a60', 0));
  g.addColorStop(1, rgba('#2a1a2a', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, HOR, W, H - HOR);
  // chunks: far ones small and many, near ones bigger, each a lit top face and a shaded front, a contact shadow
  const chunk = (x: number, y: number, s: number, col: string) => {
    groundShadow(ctx, x + s * 0.3, y + s * 0.35, s * 1.1, s * 0.3, 0.5, '#1a0a14');
    const pts: [number, number][] = [];
    const n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      const rr = s * (0.7 + r() * 0.5);
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7]);
    }
    ctx.fillStyle = mix(col, '#1a1020', 0.35);
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.lineTo(x + s * 0.9, y + s * 0.3);
    ctx.lineTo(x - s * 0.9, y + s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py + s * 0.1) : ctx.moveTo(px, py + s * 0.1)));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#ffb880', 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.slice(Math.floor(n / 2)).forEach(([px, py], i) => (i ? ctx.lineTo(px, py + 1) : ctx.moveTo(px, py + 1)));
    ctx.stroke();
    ctx.strokeStyle = rgba(INK, 0.55);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  };
  const cols = ['#9a8a84', '#8a5040', '#a85a3a', '#7a7a80', '#b0a090'];
  for (let i = 0; i < 70; i++) {
    const z = r();
    const y = HOR + 4 + z * z * (H - HOR);
    const x = r() * W;
    // (keep the middle of the near ground calm: the card's text sits there)
    if (y > 240 && x > 160 && x < 360) continue;
    chunk(x, y, 2 + z * 12, cols[Math.floor(r() * cols.length)]);
  }
  // heaps: the near left and the right, mounded, chunks on them
  for (const [hx, hy, hw, hh] of [[150, 268, 120, 34], [540, 250, 110, 40], [300, 190, 90, 12]] as const) {
    const hg = ctx.createRadialGradient(hx + hw * 0.2, hy - hh, 4, hx, hy, hw);
    hg.addColorStop(0, '#a87a68');
    hg.addColorStop(1, '#4a3440');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(hx, hy, hw, hh, 0, Math.PI, TAU);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + r() * Math.PI;
      const d = r() * 0.9;
      chunk(hx + Math.cos(a) * hw * d, hy + Math.sin(a) * hh * d, 3 + r() * 7, cols[Math.floor(r() * cols.length)]);
    }
  }
  // a broken slab of concrete with its rebar bent out, front right
  ctx.fillStyle = '#8a8288';
  ctx.beginPath();
  ctx.moveTo(470, 290);
  ctx.lineTo(486, 262);
  ctx.lineTo(548, 258);
  ctx.lineTo(560, 284);
  ctx.lineTo(560, 300);
  ctx.lineTo(466, 300);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffc090', 0.35);
  ctx.beginPath();
  ctx.moveTo(486, 262);
  ctx.lineTo(548, 258);
  ctx.lineTo(552, 266);
  ctx.lineTo(484, 268);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = '#5a2a1a';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const [x, y, ex, ey] of [[496, 262, 486, 226], [516, 260, 530, 222], [534, 259, 556, 236], [478, 276, 448, 262]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + ex) / 2 + 6, (y + ey) / 2, ex, ey);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffa060', 0.6);
  ctx.lineWidth = 0.8;
  for (const [x, y, ex, ey] of [[496, 262, 486, 226], [516, 260, 530, 222], [534, 259, 556, 236]] as const) {
    ctx.beginPath();
    ctx.moveTo(x + 1, y);
    ctx.quadraticCurveTo((x + ex) / 2 + 7, (y + ey) / 2, ex + 1, ey);
    ctx.stroke();
  }
  // a broken slab front left, its rebar bundle bent up, and a knocked-over traffic cone by it
  ctx.fillStyle = '#7a7278';
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(70, 258);
  ctx.lineTo(118, 270);
  ctx.lineTo(126, 300);
  ctx.lineTo(0, 300);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffc090', 0.3);
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(70, 258);
  ctx.lineTo(118, 270);
  ctx.lineTo(70, 266);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(70, 258);
  ctx.lineTo(118, 270);
  ctx.lineTo(126, 300);
  ctx.stroke();
  ctx.lineCap = 'round';
  for (const [x, y, ex, ey] of [[40, 264, 26, 226], [48, 263, 58, 222], [56, 262, 84, 230], [64, 261, 96, 244]] as const) {
    ctx.strokeStyle = '#4a2418';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + ex) / 2 + 5, (y + ey) / 2, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffa060', 0.6);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  // the cone, on its side
  ctx.save();
  ctx.translate(146, 262);
  ctx.rotate(-1.35);
  groundShadow(ctx, 0, 10, 16, 4, 0.4, '#1a0a14');
  ctx.fillStyle = '#e8601a';
  ctx.beginPath();
  ctx.moveTo(-10, 12);
  ctx.lineTo(-2, -16);
  ctx.lineTo(2, -16);
  ctx.lineTo(10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8f0e0';
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.lineTo(6, -2);
  ctx.lineTo(7.5, 4);
  ctx.lineTo(-7.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2a2a';
  ctx.fillRect(-13, 12, 26, 4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(-13, 12, 26, 4);
  ctx.restore();
  // more rebar bent up out of the rubble, mid left and far right
  ctx.lineCap = 'round';
  for (const [x, y, ex, ey] of [[120, 214, 108, 186], [128, 216, 142, 190], [136, 214, 160, 200], [340, 196, 334, 178], [348, 196, 360, 182]] as const) {
    ctx.strokeStyle = '#4a2418';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + ex) / 2 + 4, (y + ey) / 2, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffa060', 0.55);
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
  // the dust lying in the low places
  for (let i = 0; i < 6; i++) {
    const dg = ctx.createRadialGradient(80 + i * 90, 232 + (i % 2) * 20, 4, 80 + i * 90, 232 + (i % 2) * 20, 70);
    dg.addColorStop(0, rgba('#d8a890', 0.2));
    dg.addColorStop(1, rgba('#d8a890', 0));
    ctx.fillStyle = dg;
    ctx.fillRect(0, HOR, W, H - HOR);
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  skyline(ctx, r);
  crane(ctx);
  rubble(ctx, r);
  wall(ctx, r);
}

// ——— the peel and the foot (painted once) ———

/** The wrecking peel: the game's peel (its handle; the head is replaced below by a baker's steel blade). */
const STEEL: PeelLook = {
  shape: 'square',
  head: ['#f4f6fa', '#aab2bc', '#4a525c'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'plain',
  patternColor: '#6a727c',
  metal: true,
  trail: '#ffffff',
  seed: 'brutalpeel',
};
/** The blade on the skin: its half-width (wider than the game's head), its straight front edge (top), where its sides turn in to the shoulders, the neck. */
const SQ = { w: PEEL_HEAD.r + 14, t: PEEL_HEAD.y - PEEL_HEAD.r + 34, sh: PEEL_HEAD.y + PEEL_HEAD.r * 0.4, b: PEEL_HEAD.y + PEEL_HEAD.r + 12 };

/** The blade's outline: a baker's steel peel, wider than it's long, its front edge straight across, its shoulders
 *  sweeping in to a short neck (a peel, not a pan or a spatula). */
function bladePath(g: Ctx): void {
  const { x: hx } = PEEL_HEAD;
  const hr = SQ.w;
  g.beginPath();
  g.moveTo(hx - 13, SQ.b);
  g.quadraticCurveTo(hx - 16, SQ.sh + 30, hx - hr + 22, SQ.sh + 12);
  g.quadraticCurveTo(hx - hr, SQ.sh + 6, hx - hr, SQ.sh - 10);
  g.lineTo(hx - hr, SQ.t + 10);
  g.quadraticCurveTo(hx - hr, SQ.t, hx - hr + 10, SQ.t);
  g.lineTo(hx + hr - 10, SQ.t);
  g.quadraticCurveTo(hx + hr, SQ.t, hx + hr, SQ.t + 10);
  g.lineTo(hx + hr, SQ.sh - 10);
  g.quadraticCurveTo(hx + hr, SQ.sh + 6, hx + hr - 22, SQ.sh + 12);
  g.quadraticCurveTo(hx + 16, SQ.sh + 30, hx + 13, SQ.b);
  g.closePath();
}

/** The peel's skin: the game's peel's handle with a steel baker's blade on it (polished, brushed across, the front
 *  edge ground to a bright bevel, a dusting of flour), the neck's strap riveted to the handle, a red crit star, scuffs. */
function peelSkin(): HTMLCanvasElement {
  const src = drawPeelSkin(STEEL);
  const [c, x] = makeCanvas(src.width, src.height);
  x.drawImage(src, 0, 0);
  const { x: hx } = PEEL_HEAD;
  const hr = SQ.w;
  // the game's round head off, the handle kept
  x.clearRect(0, 0, c.width, SQ.b - 6);
  solid(x, bladePath, { x: hx - hr, y: SQ.t, w: hr * 2, h: SQ.b - SQ.t }, 'chrome', '#d8dee6', { line: CARD_LINE * 1.4, ink: INK });
  x.save();
  bladePath(x);
  x.clip();
  // brushed across, a broad sheen down its middle
  const r = rng(77);
  x.strokeStyle = rgba('#ffffff', 0.16);
  x.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const y = SQ.t + r() * (SQ.sh - SQ.t + 20);
    x.beginPath();
    x.moveTo(hx - hr, y);
    x.lineTo(hx + hr, y + (r() - 0.5) * 2);
    x.stroke();
  }
  const sheen = x.createLinearGradient(hx - hr, 0, hx + hr, 0);
  sheen.addColorStop(0.15, rgba('#ffffff', 0));
  sheen.addColorStop(0.32, rgba('#ffffff', 0.4));
  sheen.addColorStop(0.45, rgba('#ffffff', 0));
  x.fillStyle = sheen;
  x.fillRect(hx - hr, SQ.t, hr * 2, SQ.b - SQ.t);
  // the bevel: the front edge ground thin and bright, the line where the grind starts
  const bev = x.createLinearGradient(0, SQ.t, 0, SQ.t + 18);
  bev.addColorStop(0, rgba('#ffffff', 0.95));
  bev.addColorStop(0.6, rgba('#eef2f6', 0.55));
  bev.addColorStop(1, rgba('#eef2f6', 0));
  x.fillStyle = bev;
  x.fillRect(hx - hr, SQ.t, hr * 2, 18);
  x.strokeStyle = rgba('#3a424c', 0.6);
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(hx - hr + 6, SQ.t + 17);
  x.lineTo(hx + hr - 6, SQ.t + 17);
  x.stroke();
  // the star
  const sy = (SQ.t + SQ.sh) / 2 + 6;
  x.fillStyle = '#d8281a';
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const rr = i % 2 ? hr * 0.17 : hr * 0.4;
    x.lineTo(hx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
  x.strokeStyle = '#5a0a08';
  x.lineWidth = 4;
  x.stroke();
  // scuffs: fine scratches across the steel
  x.strokeStyle = rgba('#ffffff', 0.25);
  for (let i = 0; i < 30; i++) {
    const px = hx + (r() - 0.5) * hr * 1.7;
    const py = SQ.t + 20 + r() * (SQ.sh - SQ.t);
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + (r() - 0.5) * 30, py + (r() - 0.5) * 8);
    x.stroke();
  }
  // a dusting of flour from the bakery it came from, thickest along the front edge
  for (let i = 0; i < 90; i++) {
    const px = hx + (r() - 0.5) * hr * 1.9;
    const py = SQ.t + 4 + r() * r() * 70;
    x.fillStyle = rgba('#fffaf0', 0.35 + r() * 0.4);
    x.beginPath();
    x.arc(px, py, 0.8 + r() * 1.6, 0, TAU);
    x.fill();
  }
  x.restore();
  // the neck's strap over the handle's top, two rivets
  x.fillStyle = '#8a929c';
  x.beginPath();
  x.roundRect(hx - 15, SQ.b - 14, 30, 30, 5);
  x.fill();
  x.strokeStyle = INK;
  x.lineWidth = CARD_LINE;
  x.stroke();
  for (const dy of [-4, 8]) {
    x.fillStyle = '#4a525c';
    x.beginPath();
    x.arc(hx, SQ.b + dy, 4, 0, TAU);
    x.fill();
    x.fillStyle = rgba('#ffffff', 0.75);
    x.beginPath();
    x.arc(hx - 1.2, SQ.b + dy - 1.2, 1.6, 0, TAU);
    x.fill();
  }
  return c;
}

const DUSK: FootLight = {
  key: { from: [0.8, -0.4], lit: '#ffe0c0', shade: '#8a6a9a' },
  wash: '#fff0ec',
  bounce: { col: '#c87a6a', a: 0.25 },
  rims: [{ from: [0.9, -0.3], col: '#ffb070', a: 1, w: 4 }],
};
const FLY: FootLight = { ...DUSK, fade: [330, 250] };

interface Parts {
  peel: HTMLCanvasElement;
  rest: LitFoot;
  hit: LitFoot;
  col: HTMLCanvasElement;
  colHit: HTMLCanvasElement;
  fly: LitFoot;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const peel = peelSkin();
  yield;
  const rest = legTop(yield* litFootSteps(FOOT.id, pose({ curl: 0.1, wiggle: [0.05, -0.05, 0.05, 0, 0.05] }), FOOT.w, { leg: 120, light: DUSK }));
  yield;
  const hit = legTop(yield* litFootSteps(FOOT.id, STANCES.struck.pose, FOOT.w, { leg: 120, light: DUSK }));
  yield;
  const fly = yield* litFootSteps(FOOT.id, STANCES.struck.pose, FOOT.w, { leg: 120, light: FLY });
  yield;
  const dark = { col: '#3a2440', a: 0.3 };
  return (partsC.v = { peel, rest, hit, fly, col: legColumn(rest, dark), colHit: legColumn(hit, dark) });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the live parts ———

/** The cable and the peel on it at angle a: the cable from the trolley, the hook and shackle, the peel hanging blade
 *  down off its handle; the low sun along its right edge, a glint that runs over it as it swings. */
function peel(ctx: Ctx, P: Parts, t: number): void {
  const a = swingAt(t);
  const [bx, by] = bladeAt(a);
  const m = BLADE / PEEL_HEAD.r;
  // the handle's end, where the hook holds it (near the end of the skin's handle, so it hangs long like a peel)
  const hookD = (336 - PEEL_HEAD.y) * m;
  const hx = bx - Math.sin(a) * hookD;
  const hy = by - Math.cos(a) * hookD;
  // its shadow on the rubble below, long in the low sun
  groundShadow(ctx, bx - 24, 238, BLADE * 1.2, 9, 0.5, '#1a0a14');
  // the cable
  ctx.strokeStyle = '#1a1418';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(PIV.x, PIV.y + 6);
  ctx.lineTo(hx, hy - 6);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb070', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PIV.x + 1, PIV.y + 6);
  ctx.lineTo(hx + 1, hy - 6);
  ctx.stroke();
  // the hook block
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-a);
  ctx.fillStyle = '#e8b030';
  ctx.beginPath();
  ctx.roundRect(-7, -16, 14, 12, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 5, -Math.PI * 0.9, Math.PI * 0.6);
  ctx.stroke();
  ctx.restore();
  // the peel: its skin turned so its handle points up the cable, the blade below
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.PI - a);
  ctx.scale(m, m);
  ctx.drawImage(P.peel, -PEEL_HEAD.x, -PEEL_HEAD.y);
  // the low sun along its right edge (the skin's left side, turned half round) and its front edge
  ctx.strokeStyle = rgba('#ffc888', 0.85);
  ctx.lineWidth = 2.4 / m;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-SQ.w + 2, SQ.sh - PEEL_HEAD.y - 10);
  ctx.lineTo(-SQ.w + 2, SQ.t - PEEL_HEAD.y + 10);
  ctx.quadraticCurveTo(-SQ.w + 2, SQ.t - PEEL_HEAD.y + 2, -SQ.w + 12, SQ.t - PEEL_HEAD.y + 2);
  ctx.lineTo(PEEL_HEAD.r * 0.2, SQ.t - PEEL_HEAD.y + 2);
  ctx.stroke();
  ctx.restore();
  // a glint running over the blade with the swing
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gl = 0.5 + 0.5 * Math.sin(a * 6 + 1);
  glowFast(ctx, bx + BLADE * 0.4, by - BLADE * 0.45, 18, '#fff4e0', 0.5 * gl);
  ctx.restore();
  // speed: a blur of arcs behind it on the way down
  const sp = sstep(B.go + 0.4, B.hit - 0.1, t) * (1 - sstep(B.hit, B.hit + 0.05, t));
  if (sp > 0) {
    ctx.strokeStyle = rgba('#fff4e0', 0.5 * sp);
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(PIV.x, PIV.y, CABLE - 30 + i * 18, Math.PI / 2 - a + 0.08, Math.PI / 2 - a + 0.38);
      ctx.stroke();
    }
  }
}

/** The foot through the loop: braced, smacked and launched (the flying one drawn small and far by `flyer`), gone,
 *  dropping back in from above, landing with a squash, settling. */
function footState(t: number): { show: boolean; hit: boolean; lift: number; tilt: number; sx: number; sy: number } {
  const breathe = Math.sin(t * w(1.5)) * 0.012;
  if (t >= B.hit + LAUNCH && t < B.drop) return { show: false, hit: false, lift: 0, tilt: 0, sx: 1, sy: 1 };
  if (t >= B.hit && t < B.hit + LAUNCH) {
    const k = (t - B.hit) / LAUNCH;
    return { show: true, hit: true, lift: k * 34, tilt: 0.1 * k, sx: 0.94, sy: 1.06 };
  }
  if (t >= B.drop && t < B.land) {
    const u = (t - B.drop) / (B.land - B.drop);
    return { show: true, hit: true, lift: (1 - u * u) * 300, tilt: 0, sx: 0.96, sy: 1.06 };
  }
  if (t >= B.land && t < B.land + 0.9) {
    const k = t - B.land;
    const sq = Math.exp(-k * 6) * Math.cos(k * 18);
    return { show: true, hit: k < 0.3, lift: 0, tilt: 0, sx: 1 + sq * 0.12, sy: 1 - sq * 0.14 };
  }
  // waiting: bracing a touch as the peel comes
  const brace = sstep(B.go + 0.3, B.hit, t) * (t < B.hit ? 1 : 0);
  return { show: true, hit: false, lift: 0, tilt: -brace * 0.05, sx: 1 + brace * 0.03, sy: 1 - brace * 0.04 + breathe };
}

function foot(ctx: Ctx, P: Parts, t: number): void {
  const s = footState(t);
  if (!s.show) return;
  const f = s.hit ? P.hit : P.rest;
  const st = { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: (s.lift * 220) / FOOT.w };
  groundShadow(ctx, FOOT.x + 6, FOOT.y + 2, FOOT.w * 0.56 * (1 - Math.min(0.8, s.lift / 300)), FOOT.w * 0.1, 0.6, '#1a0a14');
  drawLegColumn(ctx, f, s.hit ? P.colHit : P.col, st, FOOT.x, FOOT.y, FOOT.w, 330 + s.lift);
  drawLitFoot(ctx, f, st, FOOT.x, FOOT.y, FOOT.w);
}

/** How long he stays on the ground, struck, before he's launched. */
const LAUNCH = 0.16;

/** Him launched: a quick, small arc up and over the skyline, shrinking into the distance, upright with a little
 *  wobble; then the twinkle where he went. */
function flyer(ctx: Ctx, P: Parts, t: number): void {
  const k = t - B.hit - LAUNCH;
  const dur = B.away - B.hit - LAUNCH;
  if (k > 0 && k < dur) {
    const u = k / dur;
    const e = 1 - (1 - u) ** 1.6;
    const x = lerp(FOOT.x + 6, AWAY.x, e);
    const y = lerp(FOOT.y - 34, AWAY.y, e) - Math.sin(e * Math.PI) * 92;
    const sc = lerp(1, 0.06, e ** 0.8);
    const fw = FOOT.w * sc;
    drawLitFoot(ctx, P.fly, { tilt: Math.sin(u * 10) * 0.12, sx: 1, sy: 1, lift: 0 }, x, y, fw, FOOT.w);
    // a short streak behind him
    ctx.strokeStyle = rgba('#fff4e0', 0.5 * (1 - u));
    ctx.lineWidth = 3 * sc + 0.5;
    ctx.beginPath();
    ctx.moveTo(x - fw * 0.2, y - fw * 0.4);
    ctx.lineTo(x - fw * 1.4, y + fw * 0.4);
    ctx.stroke();
  }
  // the twinkle
  const tw = t - B.away;
  if (tw > 0 && tw < 0.7) {
    const a = Math.sin((tw / 0.7) * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, AWAY.x, AWAY.y, 16, '#fff0c0', 0.8 * a);
    ctx.strokeStyle = rgba('#ffffff', a);
    ctx.lineWidth = 1.6;
    const l = 6 + 10 * a;
    ctx.beginPath();
    ctx.moveTo(AWAY.x - l, AWAY.y);
    ctx.lineTo(AWAY.x + l, AWAY.y);
    ctx.moveTo(AWAY.x, AWAY.y - l);
    ctx.lineTo(AWAY.x, AWAY.y + l);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(AWAY.x - l * 0.5, AWAY.y - l * 0.5);
    ctx.lineTo(AWAY.x + l * 0.5, AWAY.y + l * 0.5);
    ctx.moveTo(AWAY.x + l * 0.5, AWAY.y - l * 0.5);
    ctx.lineTo(AWAY.x - l * 0.5, AWAY.y + l * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

/** The hit: a white-gold flash where the blade meets him, CRIT! punched out, a ring of dust blown out flat along the
 *  rubble from his feet, chunks thrown; the landing's own puff when he drops back. */
function hit(ctx: Ctx, t: number): void {
  const k = t - B.hit;
  const [bx, by] = bladeAt(HIT_A);
  const cx = bx + BLADE * 0.8;
  const cy = by;
  if (k > -0.02 && k < 0.35) {
    const fl = 1 - sstep(0, 0.35, k);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, cx, cy, 90, '#ffc870', 0.7 * fl);
    glowFast(ctx, cx, cy, 28, '#ffffff', 0.9 * fl);
    // the burst's spikes
    ctx.strokeStyle = rgba('#fff8e0', fl);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.2;
      const r0 = 24 + k * 80;
      const r1 = r0 + 18 + (i % 2) * 16;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }
  // CRIT!
  const ck = sstep(0, 0.08, k) * (1 - sstep(0.4, 0.6, k));
  if (ck > 0) {
    ctx.save();
    ctx.translate(cx + 22, cy - 104 - k * 10);
    ctx.rotate(-0.12);
    const s = 0.7 + 0.35 * sstep(0, 0.1, k) - 0.05 * sstep(0.1, 0.3, k);
    ctx.scale(s, s);
    ctx.globalAlpha = ck;
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3a0806';
    ctx.lineWidth = 7;
    ctx.strokeText('CRIT!', 0, 0);
    ctx.fillStyle = '#ffd040';
    ctx.fillText('CRIT!', 0, 0);
    ctx.restore();
  }
  // the dust ring, out flat along the ground from his feet, and the billows rising off it
  const ring = (t0: number, x: number, y: number, size: number) => {
    const q = t - t0;
    if (q < 0 || q > 1.8) return;
    const e = 1 - Math.exp(-q * 3);
    const rx = size * (0.4 + e * 1.6);
    const ry = rx * 0.22;
    const al = 0.78 * (1 - sstep(0.4, 1.8, q));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const px = x + Math.cos(a) * rx;
      const py = y + Math.sin(a) * ry - e * 10 * (0.5 + hash(i) * 0.5);
      const rr = size * (0.16 + e * 0.28) * (0.7 + hash(i + 9) * 0.6);
      const g = ctx.createRadialGradient(px - rr * 0.3, py - rr * 0.3, rr * 0.1, px, py, rr);
      g.addColorStop(0, rgba('#e8c0a0', al));
      g.addColorStop(0.6, rgba('#a8705a', al * 0.8));
      g.addColorStop(1, rgba('#7a4a40', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rr, 0, TAU);
      ctx.fill();
    }
  };
  ring(B.hit, FOOT.x, FOOT.y, 110);
  ring(B.land, FOOT.x, FOOT.y, 70);
  // chunks thrown up and out
  if (k > 0 && k < 1.4) {
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI / 2 + (hash(i + 3) - 0.5) * 2.6;
      const v = 140 + hash(i + 5) * 160;
      const px = FOOT.x + Math.cos(a) * v * k;
      const py = FOOT.y - 10 + Math.sin(a) * v * k + 320 * k * k;
      if (py > FOOT.y + 20) continue;
      const s = 2 + hash(i + 7) * 5;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(k * 9 + i);
      ctx.fillStyle = i % 3 ? '#8a7a78' : '#9a4a30';
      ctx.fillRect(-s / 2, -s / 2, s, s * 0.8);
      ctx.fillStyle = rgba('#ffc090', 0.5);
      ctx.fillRect(-s / 2, -s / 2, s, 1.2);
      ctx.restore();
    }
  }
}

/** A loose brick shaken off the wall's broken end by the hit: it teeters, drops, bounces on the rubble and lies. */
function brick(ctx: Ctx, t: number): void {
  const t0 = 2.9;
  const k = t - t0;
  const fade = 1 - sstep(B.haul1 - 0.6, B.haul1, t);
  if (fade <= 0) return;
  let x = 96;
  let y = 162;
  let rot = 0;
  if (k < 0) {
    rot = k > -0.5 ? Math.sin(k * 30) * 0.06 : 0;
  } else {
    const fall = Math.min(k, 0.42);
    y = 162 + 520 * fall * fall;
    x = 96 + 30 * Math.min(k, 0.7);
    rot = Math.min(k, 0.7) * 6;
    if (k > 0.42) {
      const b = k - 0.42;
      y = 254 - Math.max(0, Math.sin(Math.min(b, 0.3) / 0.3 * Math.PI)) * 14;
      if (b > 0.3) rot = 0.7 * 6 + 0.3;
    }
  }
  if (y > 254) y = 254;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#9a4a30';
  ctx.fillRect(-12, -5, 24, 10);
  ctx.fillStyle = rgba('#ffb070', 0.5);
  ctx.fillRect(-12, -5, 24, 2.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-12, -5, 24, 10);
  ctx.restore();
  // a puff where it lands
  const q = k - 0.42;
  if (q > 0 && q < 0.8) {
    ctx.fillStyle = rgba('#d8b098', 0.45 * (1 - q / 0.8));
    ctx.beginPath();
    ctx.ellipse(x, 258, 8 + q * 30, 3 + q * 8, 0, 0, TAU);
    ctx.fill();
  }
}

/** The crane's red warning light on the jib's tip, blinking; dust motes drifting in the low sun. */
function ambient(ctx: Ctx, t: number): void {
  const on = Math.sin(t * w(2)) > 0.3 ? 1 : 0.15;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, PIV.x + 58, PIV.y - 10, 12, '#ff3a2a', 0.7 * on);
  for (let i = 0; i < 18; i++) {
    const ph = (t / LOOP + hash(i)) % 1;
    const x = (hash(i + 1) * W + ph * 60) % W;
    const y = HOR + 10 + hash(i + 2) * 110 - ph * 30;
    const a = Math.sin(ph * Math.PI) * 0.5;
    ctx.fillStyle = rgba('#ffd0a0', a);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  ambient(ctx, t);
  brick(ctx, t);
  flyer(ctx, P, t);
  foot(ctx, P, t);
  hit(ctx, t);
  peel(ctx, P, t);
}

export const BRUTAL_CARD: CardSceneSpec = {
  id: 'brutal',
  frame: 'window',
  motion: 'moving',
  focus: { x: 360, y: 170, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#ffe8d8', 0.04, { warm: '#ff9a5a', cool: '#4a3a8a', a: 0.18 }),
  shade: cardVignette({ frame: 'window' }, 0.45, '#1a0a18', 0.5),
};

registerCardScene(BRUTAL_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
