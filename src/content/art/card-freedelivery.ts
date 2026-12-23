// Free Delivery's card (Rare: a still and one idle beat; the gate's FD3, the mail train, as the pilot's re-check left it:
// night at the halt, the train's headlamp the light, the swinging bag rimmed, no feet; painted in Rare batch 12,
// 2026-12-15). The card makes one pizza from the counter free: the delivery that never stops. A little country halt at
// night, and the mail train comes through without stopping: head-on down the line, its headlamp blazing, it snatches
// the mailbag off the lineside crane on the fly with the catcher arm out of its side. The bag, stamped FREE with a
// slice for a postmark, is torn off its arm mid-swing, letters flying.
//
// Lit with the kit's lighting pass (keyLight): the headlamp is the light, a warm white-gold high on the smokebox; the
// night falls away from it into a deep navy with the moon as a cool fill. The rails, the ballast and the halt's coping
// are shaded pixel by pixel in perspective under it (the beam laid along the track towards us, the rails' heads
// gleaming), the smokebox front pixel by pixel as iron (its ring, the domed door, rivets, hinge straps, the dart), the
// bag pixel by pixel as coarse canvas (bulging between its strap and its tied neck, folds, weave), rimmed on the side
// towards the lamp and cool on the other.
//
// Far to near: the sky and the hills, the line and the halt (ground), the locomotive, the crane, the catcher arm (all
// still), the crane's arm (a sprite), the bag (a sprite). Live: the snatch (the bag swings, the arm springs up, the lamp
// flares, letters fly, a puff of steam; top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { smooth } from '../../art/scene/paint';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The horizon and the line's vanishing point, straight behind the locomotive. */
const HY = 150;
const VX = 178;
/** The locomotive's front (card units): its smokebox's centre and radius, the buffer beam's top and foot. */
const LOCO = { x: 178, y: 150, r: 72, beamTop: 222, beamFoot: 250, half: 108 };
/** The headlamp, high on the smokebox in front of the chimney: the one light. */
const LAMP = { x: LOCO.x, y: 66, r: 17 };
/** The crane on the halt: its post, the arm's end, and the bag hung from it (its top, width, height). */
const CRANE = { x: 452, base: 246, top: 60, armX: 332, armY: 74 };
const BAG = { x: 326, top: 104, w: 92, h: 132, tilt: -0.32 };
/** Where the catcher arm's hook bites the bag's strap. */
const HOOK = { x: BAG.x + 14 * Math.sin(BAG.tilt), y: BAG.top - 14 * Math.cos(BAG.tilt) };

const L = keyLight({ x: LAMP.x, y: LAMP.y, col: '#ffd27a', reach: 300, dark: '#040914', fill: '#2c3e6e', hot: '#fffbea', rimCol: '#ffe6a8' });

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
type RGB = [number, number, number];
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel at up to 2 texels a unit: `px(x, y, out)` fills out with 0…255 and returns the alpha. */
function raster(ctx: Ctx, x0: number, y0: number, w: number, h: number, px: (x: number, y: number, out: RGB) => number): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const cw = Math.ceil(w * k);
  const chh = Math.ceil(h * k);
  const [cv, cg] = makeCanvas(cw, chh);
  const img = cg.createImageData(cw, chh);
  const d = img.data;
  const rgb: RGB = [0, 0, 0];
  for (let j = 0; j < chh; j++) {
    for (let i = 0; i < cw; i++) {
      const a = px(x0 + (i + 0.5) / k, y0 + (j + 0.5) / k, rgb);
      if (a <= 0) continue;
      const q = (j * cw + i) * 4;
      d[q] = tone(rgb[0]);
      d[q + 1] = tone(rgb[1]);
      d[q + 2] = tone(rgb[2]);
      d[q + 3] = Math.min(1, a) * 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, x0, y0, cw / k, chh / k);
  cv.width = cv.height = 0;
}

// ——— the night ———

const MOON = { x: 418, y: 30, r: 12 };

function sky(ctx: Ctx): void {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, HY + 10);
  g.addColorStop(0, '#050a1e');
  g.addColorStop(0.65, '#0e1c40');
  g.addColorStop(1, '#1e3058');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HY + 10);
  for (let i = 0; i < 80; i++) {
    const x = hash(i, 3) * W;
    const y = hash(i, 4) * 120;
    ctx.fillStyle = rgba('#e0ecff', (0.2 + hash(i, 5) * 0.6) * (1 - y / 140));
    ctx.fillRect(x, y, 1.1, 1.1);
  }
  glowAt(ctx, MOON.x, MOON.y, 110, '#6a8ae0', 0.28);
  const mg = ctx.createRadialGradient(MOON.x - 4, MOON.y - 4, 2, MOON.x, MOON.y, MOON.r);
  mg.addColorStop(0, '#fbfcff');
  mg.addColorStop(1, '#bccaee');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  // the downs: two rolling ridges, the nearer darker, the moon along their crests; a farm's lit window
  for (const [base, amp, col, rim, seed] of [
    [HY - 14, 16, '#14224a', '#4a64a8', 1],
    [HY - 2, 12, '#0c1630', '#3a5090', 2],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(0, HY + 12);
    const pts: [number, number][] = [];
    for (let x = 0; x <= W; x += 6) {
      const y = base - amp * (fbm(x * 0.008 + seed * 7, seed) * 1.6 - 0.3);
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HY + 12);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = rgba(rim, 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [x, y] of pts) if (x > 300) ctx.lineTo(x, y);
    ctx.stroke();
  }
  // the halt's starter signal beyond the platform: a post, its arm off, a green lamp
  ctx.fillStyle = '#0a0e1a';
  ctx.fillRect(530, HY - 46, 2.4, 50);
  ctx.fillRect(522, HY - 44, 12, 3);
  glowAt(ctx, 528, HY - 38, 14, '#50ff9a', 0.45);
  ctx.fillStyle = '#c8ffd8';
  ctx.beginPath();
  ctx.arc(528, HY - 38, 1.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffc870';
  ctx.fillRect(492, HY - 9, 2.2, 1.8);
  glowAt(ctx, 493, HY - 8, 8, '#ffb050', 0.4);
  // telegraph poles along the line, smaller towards the vanishing point, their wires sagging between them
  const poles: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const z = 0.18 + i * 0.16;
    const x = VX - 30 - 300 * z;
    const top = HY - 150 * z;
    poles.push([x, top, z]);
    ctx.strokeStyle = '#0a0e1a';
    ctx.lineWidth = 1 + 3.5 * z;
    ctx.beginPath();
    ctx.moveTo(x, HY + 6 * z);
    ctx.lineTo(x, top);
    ctx.stroke();
    ctx.lineWidth = 0.8 + 2 * z;
    ctx.beginPath();
    ctx.moveTo(x - 12 * z, top + 6 * z);
    ctx.lineTo(x + 12 * z, top + 6 * z);
    ctx.stroke();
    ctx.strokeStyle = rgba('#8aa6e8', 0.6);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x + 1 + 1.2 * z, HY);
    ctx.lineTo(x + 1 + 1.2 * z, top + 2);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#40507a', 0.6);
  ctx.lineWidth = 0.6;
  for (const dy of [3, 7]) {
    ctx.beginPath();
    for (let i = 0; i + 1 < poles.length; i++) {
      const [x0, t0, z0] = poles[i];
      const [x1, t1, z1] = poles[i + 1];
      ctx.moveTo(x0, t0 + dy * z0 + 2);
      ctx.quadraticCurveTo((x0 + x1) / 2, (t0 + t1) / 2 + dy * (z0 + z1) * 0.5 + 6 * z1, x1, t1 + dy * z1 + 2);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the line and the halt ———

/** The track's half-gauge at screen row y (the rails' heads either side of the vanishing line). */
const gauge = (y: number): number => (y - HY) * 0.78;
/** The halt's coping edge at row y (right of the line). */
const edgeX = (y: number): number => VX + (y - HY) * 1.22;

/** The ground in perspective, pixel by pixel: ballast and sleepers between and round the rails, the rails' heads
 *  gleaming in the headlamp's beam laid along the track towards us, the halt's platform (flagstones, the coping's lit
 *  bullnose, the dark face under it) on the right, rough grass on the left; the moon's sheen far off. */
function ground(ctx: Ctx): void {
  raster(ctx, 0, HY - 2, W, H - HY + 2, (x, y, out) => {
    const dy = Math.max(0.5, y - HY);
    // depth (1 at the frame's foot), and the position across the line in gauges
    const z = 150 / dy;
    const u = (x - VX) / gauge(y);
    const ex = edgeX(y);
    // the beam: brightest straight down the line towards us, falling off sideways and with distance from the lamp
    const across = u / (1.6 + 0.4 / z);
    const beam = Math.exp(-across * across) * (0.35 + 0.65 * smooth(HY + 60, H, y));
    const spill = 1 / (1 + ((Math.hypot((x - LAMP.x) * 0.8, (y - 250) * 2.2)) / 140) ** 2);
    const light = beam * 1.1 + spill * 0.5;
    let r: number;
    let g: number;
    let b: number;
    if (x > ex + 1.5) {
      // the platform: a coping of big stones along its edge with a lit bullnose, then flagstones in perspective
      const v = (x - ex) / gauge(y);
      const along = z * 6;
      const coping = v < 0.32;
      const joint = coping ? Math.abs(((along * 0.9) % 1) - 0.5) > 0.47 : Math.abs(((along * 0.7) % 1) - 0.5) > 0.47 || Math.abs((((v - 0.32) * 1.6) % 1) - 0.5) > 0.47;
      const n = fbm(x * 0.12, y * 0.25);
      const base = coping ? 70 + n * 40 : 46 + n * 30;
      const nose = coping ? Math.exp(-(((v - 0.02) / 0.05) ** 2)) * 1.6 : 0;
      const lit = (light * (coping ? 1 : 0.55) + nose * (0.3 + light)) * (joint ? 0.35 : 1);
      r = base * 0.7 + 230 * lit;
      g = base * 0.75 + 170 * lit;
      b = base * 1.0 + 80 * lit;
      if (joint) {
        r *= 0.45;
        g *= 0.45;
        b *= 0.5;
      }
    } else if (x > ex - gauge(y) * 0.22) {
      // the platform's face below the coping: in shadow, a dark brick wall dropping to the ballast
      const n = vnoise(x * 0.5, y * 0.9);
      r = 16 + n * 10;
      g = 16 + n * 8;
      b = 30 + n * 10;
    } else {
      // ballast, sleepers and grass
      const ballast = fbm(x * 0.4 * z ** 0.3, y * 0.6 * z ** 0.3);
      const stone = vnoise(x * 0.9, y * 1.6);
      const sleeperK = (z * 9) % 1;
      const sleeper = Math.abs(u) < 1.32 && sleeperK < 0.42;
      const sleeperEdge = sleeper && sleeperK > 0.34;
      let c = 40 + ballast * 30 + stone * 24;
      let warm = light * (0.7 + stone * 0.6);
      if (sleeper) {
        const grain = vnoise(x * 0.15, y * 3.5);
        c = 28 + grain * 18;
        warm = light * 0.8 * (sleeperEdge ? 1.5 : 1);
      }
      r = c * 0.75 + 210 * warm;
      g = c * 0.78 + 140 * warm;
      b = c * 1.0 + 60 * warm;
      // grass on the line's far side and the left bank
      if (Math.abs(u) > 1.7) {
        const blade = vnoise(x * 1.3, y * 0.4);
        r = 8 + blade * 12 + 90 * light;
        g = 14 + blade * 18 + 80 * light;
        b = 22 + blade * 12 + 30 * light;
      }
      // the rails: steel bars, their heads gleaming in the beam, dark webs, the chairs on the sleepers
      for (const side of [-1, 1]) {
        const rx = VX + side * gauge(y);
        const hw = Math.max(0.6, 2.2 / z);
        const d = Math.abs(x - rx);
        if (d < hw * 2.2) {
          const head = d < hw ? 1 : 0;
          const web = head ? 0 : 1 - (d - hw) / (hw * 1.2);
          const gleam = head * (0.6 + 1.8 * Math.exp(-(((x - rx + side * hw * 0.3) / (hw * 0.6)) ** 2))) * (0.25 + beam * 1.6);
          r = head ? 60 + 255 * gleam : r * (1 - web * 0.6);
          g = head ? 64 + 220 * gleam : g * (1 - web * 0.6);
          b = head ? 80 + 150 * gleam : b * (1 - web * 0.5);
        }
      }
    }
    // the moon's sheen far off; the night's blue in the dark
    const far = 1 - smooth(HY, HY + 70, y);
    out[0] = r + 14 * far;
    out[1] = g + 22 * far;
    out[2] = b + 46 * far;
    return 1;
  });
}

/** The halt's lamp post and its nameboard at the far end of the platform, small, unlit (the halt sleeps). */
function halt(ctx: Ctx): void {
  const y = HY + 26;
  const x = edgeX(y) + 40;
  ctx.save();
  ctx.fillStyle = '#0c1020';
  ctx.fillRect(x - 1, y - 30, 2, 30);
  ctx.fillRect(x + 22, y - 30, 2, 30);
  ctx.fillStyle = '#1a2648';
  ctx.fillRect(x - 4, y - 36, 32, 9);
  ctx.strokeStyle = rgba('#d8c890', 0.65);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x - 3.5, y - 35.5, 31, 8);
  ctx.fillStyle = rgba('#e8dcb0', 0.75);
  ctx.font = '700 5.5px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CRUST END', x + 12, y - 31.3);
  ctx.restore();
}

// ——— the locomotive ———

/** The smokebox front pixel by pixel: the ring round it, the domed door with its rivets, hinge straps and dart, as
 *  black iron: the headlamp's warm spill across its top, the moon cool on its right shoulder, soot dulling it. */
function smokebox(ctx: Ctx): void {
  const R = LOCO.r;
  raster(ctx, LOCO.x - R - 2, LOCO.y - R - 2, R * 2 + 4, R * 2 + 4, (x, y, out) => {
    const dx = (x - LOCO.x) / R;
    const dy = (y - LOCO.y) / R;
    const d = Math.hypot(dx, dy);
    if (d > 1) return 0;
    const aa = sat((1 - d) * R * 1.5);
    // the door's dome inside the ring: its normal; the ring a flat face with a rolled lip
    const door = 0.74;
    let nx = 0;
    let ny = 0;
    let nz = 1;
    if (d < door) {
      const t = d / door;
      const dome = 0.42;
      nx = dx / door * dome * t;
      ny = dy / door * dome * t;
    } else if (d > 0.92) {
      const t = (d - 0.92) / 0.08;
      nx = dx / d * t * 0.9;
      ny = dy / d * t * 0.9;
    } else if (d < 0.78) {
      // the door's seat: a dark groove
      nz = 0.2;
    }
    nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)) * nz;
    // light: the lamp straight above and a little in front (it sits on the smokebox's top), the moon up and right
    const warm = Math.max(0, -ny * 0.95 + nz * 0.04) * (1.25 - Math.min(1, (y - LAMP.y) / 130));
    const moon = Math.max(0, nx * 0.7 - ny * 0.4 + nz * 0.15);
    const spec = Math.max(0, -ny * 0.6 + nz * 0.8) ** 24;
    const soot = 0.75 + fbm(x * 0.15, y * 0.15) * 0.4;
    const crescent = (d > 0.9 && dy < 0.1 ? smooth(0.1, -0.7, dy) * 1.2 : 0) + (d > 0.93 ? 0.18 : 0);
    const sweep = d < door ? Math.exp(-(((dx + dy * 0.6 + 0.35) / 0.12) ** 2)) * 0.35 : 0;
    let r = (12 + 200 * warm + 40 * moon) * soot + spec * 90 + crescent * 230 + sweep * 150;
    let g = (13 + 130 * warm + 55 * moon) * soot + spec * 75 + crescent * 170 + sweep * 120;
    let b = (20 + 50 * warm + 100 * moon) * soot + spec * 60 + crescent * 70 + sweep * 80;
    // rivets round the door and the ring: little domes lit on top
    for (const rr of [0.82, 0.68]) {
      const n = rr > 0.8 ? 24 : 18;
      const a = Math.atan2(dy, dx);
      const k = Math.round((a / TAU) * n) / n;
      const px = Math.cos(k * TAU) * rr - dx;
      const py = Math.sin(k * TAU) * rr - dy;
      const q = Math.hypot(px, py) * R;
      if (q < 1.6) {
        const top = -py / (Math.hypot(px, py) || 1);
        r = 30 + 260 * sat(top) * (0.6 + warm);
        g = 28 + 190 * sat(top) * (0.6 + warm);
        b = 30 + 90 * sat(top) * (0.6 + warm);
      }
    }
    out[0] = r;
    out[1] = g;
    out[2] = b;
    return aa;
  });
  // the dart: the door's handle wheel in the middle and its lever, brass, lit on top
  ctx.save();
  ctx.translate(LOCO.x, LOCO.y);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6a5228';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(14, 0);
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 14);
  ctx.stroke();
  ctx.strokeStyle = '#ffd890';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-14, -1);
  ctx.lineTo(14, -1);
  ctx.stroke();
  const hg = ctx.createRadialGradient(-2, -3, 1, 0, 0, 7);
  hg.addColorStop(0, '#fff0b8');
  hg.addColorStop(0.5, '#c8962e');
  hg.addColorStop(1, '#4a3410');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, TAU);
  ctx.fill();
  // the number plate under the door: brass, FD 3
  ctx.fillStyle = '#2a1e0c';
  ctx.beginPath();
  ctx.roundRect(-17, 42, 34, 12, 3);
  ctx.fill();
  const pg = ctx.createLinearGradient(0, 43, 0, 53);
  pg.addColorStop(0, '#ffe8a0');
  pg.addColorStop(1, '#8a6420');
  ctx.strokeStyle = pg;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#f0d080';
  ctx.font = '800 9px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FD 3', 0, 48.5);
  ctx.restore();
}

/** The locomotive head-on: the boiler's shoulders and the cab's roof behind the smokebox, the running boards and the
 *  cylinders either side, the chimney, the smokebox, the red buffer beam with its buffers, lamp irons and coupling,
 *  the wheels' flanges on the rails; the headlamp on top. */
function loco(ctx: Ctx): void {
  const { x, y, r, beamTop, beamFoot, half } = LOCO;
  const moonRim = { x: MOON.x, y: MOON.y, col: '#7a9ae0', a: 0.55, reach: 900, rim: 0.7, rimW: 2 };
  // its shadow on the ballast under it
  L.contact(ctx, x, beamFoot + 2, half * 1.05, 6, 0.95);
  // the cab's roof and the boiler's shoulders behind the smokebox
  L.lit(ctx, { x: x - half, y: y - 70, w: half * 2, h: 130 }, (c) => {
    c.fillStyle = '#1c2436';
    c.beginPath();
    c.moveTo(x - half + 4, y + 50);
    c.lineTo(x - half + 4, y - 36);
    c.quadraticCurveTo(x, y - 74, x + half - 4, y - 36);
    c.lineTo(x + half - 4, y + 50);
    c.closePath();
    c.fill();
    // the cab's spectacle windows high in its front either side, a faint firebox glow behind them; the handrails
    for (const s of [-1, 1]) {
      c.fillStyle = '#0a0c14';
      c.beginPath();
      c.arc(x + s * (half - 20), y - 40, 7, 0, TAU);
      c.fill();
      c.fillStyle = rgba('#ff8a30', 0.55);
      c.beginPath();
      c.arc(x + s * (half - 20), y - 38, 4.5, 0, Math.PI);
      c.fill();
      c.strokeStyle = '#8a7a5a';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(x + s * (half - 20), y - 40, 7, 0, TAU);
      c.stroke();
      c.strokeStyle = '#6a6458';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x + s * (half - 8), y - 20);
      c.lineTo(x + s * (half - 8), y + 40);
      c.stroke();
    }
    // the boiler's shoulders: a rounded band behind the smokebox, lit along its top
    const bg = c.createLinearGradient(0, y - 56, 0, y + 10);
    bg.addColorStop(0, '#4a5670');
    bg.addColorStop(0.25, '#1c2436');
    bg.addColorStop(1, '#0e121c');
    c.fillStyle = bg;
    c.beginPath();
    c.ellipse(x, y - 4, r + 14, r - 10, 0, Math.PI, TAU);
    c.fill();
  }, { a: 0.7, rim: 0.9, also: [moonRim] });
  // the running boards and the cylinders either side, low
  for (const s of [-1, 1]) {
    L.lit(ctx, { x: s < 0 ? x - half - 6 : x + r - 6, y: y + 40, w: half - r + 14, h: 42 }, (c) => {
      const x0 = s < 0 ? x - half - 4 : x + r - 4;
      const w = half - r + 8;
      // the running board's edge, lit along its top
      c.fillStyle = '#20283a';
      c.fillRect(x0, y + 42, w, 6);
      c.fillStyle = '#8a5a2a';
      c.fillRect(x0, y + 42, w, 1.6);
      // the cylinder's end: a drum with a cover, its studs
      const cx = x + s * (half - 18);
      const cy = y + 62;
      const g = c.createRadialGradient(cx - 4, cy - 6, 2, cx, cy, 17);
      g.addColorStop(0, '#5a6274');
      g.addColorStop(0.6, '#262c3c');
      g.addColorStop(1, '#0c0e16');
      c.fillStyle = g;
      c.beginPath();
      c.arc(cx, cy, 16, 0, TAU);
      c.fill();
      c.strokeStyle = '#0a0c12';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = '#9a8a6a';
      for (let i = 0; i < 8; i++) {
        c.beginPath();
        c.arc(cx + Math.cos((i / 8) * TAU) * 12.5, cy + Math.sin((i / 8) * TAU) * 12.5, 1, 0, TAU);
        c.fill();
      }
    }, { a: 0.8, rim: 0.8, also: [moonRim] });
  }
  // the chimney behind the lamp: a copper-capped stack, its lip lit
  L.lit(ctx, { x: x - 24, y: y - r - 50, w: 48, h: 56 }, (c) => {
    const g = c.createLinearGradient(x - 18, 0, x + 18, 0);
    g.addColorStop(0, '#0c0e16');
    g.addColorStop(0.35, '#2a3040');
    g.addColorStop(1, '#10131c');
    c.fillStyle = g;
    c.fillRect(x - 15, y - r - 40, 30, 46);
    c.fillStyle = '#6a3a1a';
    c.beginPath();
    c.ellipse(x, y - r - 42, 20, 6, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#e09050';
    c.beginPath();
    c.ellipse(x, y - r - 44, 20, 4, 0, Math.PI, TAU);
    c.fill();
    c.fillStyle = '#08080c';
    c.beginPath();
    c.ellipse(x, y - r - 44, 14, 2.6, 0, 0, TAU);
    c.fill();
  }, { a: 1.2, rim: 1 });
  smokebox(ctx);
  // a dark ring of shadow where the smokebox meets the beam and the boards
  ctx.strokeStyle = rgba('#05060c', 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 0.5, 0, TAU);
  ctx.stroke();
  // the buffer beam: red, lit along its top edge, its lamp irons and the coupling hook and chain
  L.lit(ctx, { x: x - half - 4, y: beamTop - 4, w: half * 2 + 8, h: beamFoot - beamTop + 8 }, (c) => {
    const g = c.createLinearGradient(0, beamTop, 0, beamFoot);
    g.addColorStop(0, '#e04a2a');
    g.addColorStop(0.15, '#a82818');
    g.addColorStop(1, '#4a0c08');
    c.fillStyle = g;
    c.fillRect(x - half, beamTop, half * 2, beamFoot - beamTop);
    c.strokeStyle = '#ffd890';
    c.lineWidth = 0.8;
    c.strokeRect(x - half + 4, beamTop + 4, half * 2 - 8, beamFoot - beamTop - 8);
    // the coupling: a hook and a hanging chain
    c.strokeStyle = '#1a1a22';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, beamTop + 10);
    c.lineTo(x, beamFoot + 4);
    c.stroke();
    c.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.ellipse(x, beamFoot + 6 + i * 4, 2, 2.6, 0, 0, TAU);
      c.stroke();
    }
  }, { a: 1, rim: 1, also: [moonRim] });
  // the buffers: shanks and round heads, their faces catching the lamp from above
  for (const s of [-1, 1]) {
    const bx = x + s * (half - 22);
    const by = (beamTop + beamFoot) / 2;
    L.lit(ctx, { x: bx - 16, y: by - 16, w: 32, h: 32 }, (c) => {
      c.fillStyle = '#14161e';
      c.fillRect(bx - 6, by - 6, 12, 12);
      const g = c.createRadialGradient(bx - 3, by - 6, 1, bx, by, 13);
      g.addColorStop(0, '#c8ccd8');
      g.addColorStop(0.45, '#5a6070');
      g.addColorStop(1, '#14161e');
      c.fillStyle = g;
      c.beginPath();
      c.arc(bx, by, 13, 0, TAU);
      c.fill();
      c.strokeStyle = '#06070c';
      c.lineWidth = 1.2;
      c.stroke();
    }, { a: 1, rim: 1, also: [moonRim] });
  }
  // the wheels' fronts under the beam, on the rails
  for (const s of [-1, 1]) {
    const wx = VX + s * gauge(beamFoot + 6);
    ctx.fillStyle = '#06070c';
    ctx.fillRect(wx - 5, beamFoot - 2, 10, 9);
    ctx.fillStyle = rgba('#ffd890', 0.5);
    ctx.fillRect(wx - 5, beamFoot + 5, 10, 1.2);
  }
  // the headlamp: a drum on a bracket, its glass blazing; its hood, its rim
  ctx.save();
  ctx.fillStyle = '#10131c';
  ctx.fillRect(LAMP.x - 6, LAMP.y + LAMP.r - 2, 12, 14);
  const dg = ctx.createLinearGradient(LAMP.x - 24, 0, LAMP.x + 24, 0);
  dg.addColorStop(0, '#3a2c18');
  dg.addColorStop(0.5, '#8a6a34');
  dg.addColorStop(1, '#1a140c');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.roundRect(LAMP.x - 24, LAMP.y - 22, 48, 44, 8);
  ctx.fill();
  ctx.strokeStyle = '#0a0806';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#c8a050';
  ctx.fillRect(LAMP.x - 26, LAMP.y - 25, 52, 5);
  const gg = ctx.createRadialGradient(LAMP.x - 3, LAMP.y - 3, 1, LAMP.x, LAMP.y, LAMP.r);
  gg.addColorStop(0, '#ffffff');
  gg.addColorStop(0.5, '#fff4c8');
  gg.addColorStop(0.85, '#ffc860');
  gg.addColorStop(1, '#b06a1a');
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, LAMP.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#e8c070';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** The catcher arm out of the locomotive's right side: an iron arm swung out on its pivot, a hook at its end biting the
 *  bag's strap, lit on top by the lamp, its shadow on the smokebox's shoulder. */
function catcher(ctx: Ctx): void {
  const x0 = LOCO.x + LOCO.r - 6;
  const y0 = LOCO.y + 8;
  // the arm's elbow: out from the side, then up to the claw
  const ex = HOOK.x - 30;
  const ey = HOOK.y + 30;
  L.lit(ctx, { x: x0 - 10, y: HOOK.y - 20, w: HOOK.x - x0 + 34, h: y0 - HOOK.y + 34 }, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const path = () => {
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(ex, ey);
      c.lineTo(HOOK.x - 2, HOOK.y + 6);
    };
    path();
    c.strokeStyle = '#06070c';
    c.lineWidth = 11;
    c.stroke();
    c.strokeStyle = '#3a4256';
    c.lineWidth = 7.5;
    c.stroke();
    // lit along its top by the lamp
    c.strokeStyle = '#ffd890';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x0 + 2, y0 - 3.5);
    c.lineTo(ex + 1, ey - 4);
    c.lineTo(HOOK.x - 3, HOOK.y + 2);
    c.stroke();
    // the claw: an iron hook curled round the bag's rope loop
    c.strokeStyle = '#06070c';
    c.lineWidth = 7.5;
    c.beginPath();
    c.moveTo(HOOK.x - 2, HOOK.y + 6);
    c.quadraticCurveTo(HOOK.x - 4, HOOK.y - 10, HOOK.x + 8, HOOK.y - 9);
    c.quadraticCurveTo(HOOK.x + 13, HOOK.y - 6, HOOK.x + 10, HOOK.y + 1);
    c.stroke();
    c.strokeStyle = '#6a7690';
    c.lineWidth = 4;
    c.stroke();
    c.strokeStyle = '#fff2c8';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(HOOK.x - 3, HOOK.y + 2);
    c.quadraticCurveTo(HOOK.x - 4, HOOK.y - 10, HOOK.x + 8, HOOK.y - 10.5);
    c.stroke();
    // the pivot on the loco's side and the elbow's bolt
    for (const [px, py, pr] of [
      [x0, y0, 6],
      [ex, ey, 4],
    ] as const) {
      c.fillStyle = '#6a5a40';
      c.beginPath();
      c.arc(px, py, pr, 0, TAU);
      c.fill();
      c.strokeStyle = '#0a0a10';
      c.lineWidth = 1.2;
      c.stroke();
    }
  }, { a: 1, rim: 0.9 });
}

// ——— the crane ———

/** The lineside crane on the halt: a stout timber post on an iron foot, a brace, its lamp-lit left faces and the moon on
 *  its right. Its arm is a sprite of its own. */
function crane(ctx: Ctx): void {
  const { x, base, top } = CRANE;
  L.contact(ctx, x, base, 26, 5, 1);
  L.lit(ctx, { x: x - 18, y: top - 6, w: 36, h: base - top + 10 }, (c) => {
    // the post: a square timber, its lit face and its shaded side, grain and bolts
    const g = c.createLinearGradient(x - 7, 0, x + 7, 0);
    g.addColorStop(0, '#9a6a3a');
    g.addColorStop(0.45, '#6a4424');
    g.addColorStop(0.55, '#3a2414');
    g.addColorStop(1, '#22160c');
    c.fillStyle = g;
    c.fillRect(x - 7, top, 14, base - top);
    c.strokeStyle = rgba('#1a0c04', 0.5);
    c.lineWidth = 0.6;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(x - 6 + i * 2.6, top + 4);
      for (let yy = top + 4; yy < base; yy += 8) c.lineTo(x - 6 + i * 2.6 + (vnoise(i * 5, yy * 0.08) - 0.5) * 1.6, yy);
      c.stroke();
    }
    c.fillStyle = '#d8c090';
    for (const yy of [top + 10, top + 60, base - 40]) {
      c.beginPath();
      c.arc(x - 3, yy, 1.2, 0, TAU);
      c.fill();
    }
    // its iron foot and a step
    c.fillStyle = '#1c2030';
    c.fillRect(x - 13, base - 10, 26, 10);
    c.fillStyle = '#7a6040';
    c.fillRect(x - 13, base - 10, 26, 1.4);
    // the brace up to the arm's root, and the arm's hinge at the post's top
    c.strokeStyle = '#4a3018';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(x - 6, top + 46);
    c.lineTo(x - 26, top + 16);
    c.stroke();
    c.fillStyle = '#2a2a34';
    c.fillRect(x - 9, top - 4, 18, 10);
  }, { a: 1.1, rim: 1, also: [{ x: MOON.x, y: MOON.y, col: '#7a9ae0', a: 0.6, reach: 400, rim: 0.8, rimW: 2 }] });
}

/** How far the crane's arm has sprung up (radians) now the bag is gone. */
const ARM_UP = 0.13;
/** The arm's sprite box: the beam and its clip at any angle the beat springs them to. */
const ARM_BOX = { x: CRANE.armX - 12, y: CRANE.top - 36, w: CRANE.x - CRANE.armX + 24, h: CRANE.armY - CRANE.top + 52 };
/** The crane's arm: a timber beam out from the post's top towards the line, sprung up now the bag's been torn off, its
 *  empty clip open and a snapped cord swinging from it. `ghost` draws it pale where it was before (in the still). */
function arm(ctx: Ctx, up = ARM_UP, ghost = false): void {
  const { x, top, armX, armY } = CRANE;
  const draw = (c: Ctx) => {
    c.save();
    c.translate(x, top);
    c.rotate(up);
    c.translate(-x, -top);
    c.lineCap = 'round';
    c.strokeStyle = '#5a3a1c';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(armX + 4, armY - 6);
    c.stroke();
    c.strokeStyle = '#a87440';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, top - 3);
    c.lineTo(armX + 4, armY - 9);
    c.stroke();
    if (!ghost) {
      // the clip: an iron jaw at its end, sprung open and empty; a snapped end of cord hanging from it
      c.strokeStyle = '#1a1c26';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(armX + 4, armY - 6);
      c.lineTo(armX - 2, armY + 5);
      c.moveTo(armX + 4, armY - 6);
      c.lineTo(armX + 11, armY + 4);
      c.stroke();
      // the jaw's edges catching the headlamp, so the empty clip reads at shop size
      c.strokeStyle = '#ffe6a8';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(armX + 3, armY - 5);
      c.lineTo(armX - 2.5, armY + 4.5);
      c.moveTo(armX + 5, armY - 5);
      c.lineTo(armX + 10.5, armY + 3);
      c.stroke();
      c.strokeStyle = '#f0d098';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(armX + 4, armY - 4);
      c.quadraticCurveTo(armX + 1, armY + 6, armX - 4, armY + 12);
      c.stroke();
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(armX - 4, armY + 12);
      c.lineTo(armX - 7, armY + 13);
      c.moveTo(armX - 4, armY + 12);
      c.lineTo(armX - 5, armY + 15);
      c.stroke();
    }
    c.restore();
  };
  if (ghost) {
    // a pale smear where it was: its shape lit by the lamp, half see-through, motion lines up to where it is
    ctx.save();
    ctx.globalAlpha = 0.65;
    draw(ctx);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35;
    draw(ctx);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = rgba('#ffe8b0', 0.55);
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    for (const f of [0.15, 0.4]) {
      const ax = CRANE.armX + (CRANE.x - CRANE.armX) * f;
      const ay = CRANE.armY + (CRANE.top - CRANE.armY) * f;
      ctx.beginPath();
      ctx.moveTo(ax, ay + 2);
      ctx.quadraticCurveTo(ax + 2, ay - 6, ax + 4, ay - 12 * (1 - f));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  L.lit(ctx, ARM_BOX, draw, { a: 1.2, rim: 1 });
}

// ——— the bag ———

const BAG_BOX = { x: BAG.x - BAG.w * 0.7, y: BAG.top - 20, w: BAG.w * 1.95, h: BAG.h + 34 };

/** The sack's outline at height v (0 its neck … 1 its foot): its half-width, the sack bulging between its tied neck and
 *  its strap, rounded at the foot. */
const bagHalf = (v: number): number => {
  const neck = 0.2 + 0.8 * smooth(0.02, 0.3, v);
  const foot = Math.sqrt(Math.max(0, 1 - smooth(0.82, 1, v) ** 2 * 0.95));
  return (BAG.w / 2) * neck * foot * (1 + 0.06 * Math.sin(v * Math.PI));
};

/** The mailbag: coarse canvas pixel by pixel (bulging, folds running down from the tied neck, the weave, wear), lit
 *  from the lamp on its left with a hot rim, cool on its right; a leather strap round its middle with the hook's ring,
 *  the neck's rope and tag; stamped FREE in red with a pizza slice for a postmark. Drawn upright about its own top and
 *  turned (mid-swing) as one piece. */
function bag(ctx: Ctx): void {
  ctx.save();
  ctx.translate(BAG.x, BAG.top);
  ctx.rotate(BAG.tilt);
  ctx.translate(-BAG.x, -BAG.top);
  const x0 = BAG.x - BAG.w / 2 - 6;
  // where the lamp is, in the bag's own (turned) frame
  const c = Math.cos(-BAG.tilt);
  const s = Math.sin(-BAG.tilt);
  const lx = BAG.x + (LAMP.x - BAG.x) * c - (LAMP.y - BAG.top) * s;
  const ly = BAG.top + (LAMP.x - BAG.x) * s + (LAMP.y - BAG.top) * c;
  const toL = Math.atan2(ly - (BAG.top + BAG.h / 2), lx - BAG.x);
  const lxN = Math.cos(toL);
  const lyN = Math.sin(toL);
  raster(ctx, x0, BAG.top, BAG.w + 12, BAG.h + 2, (x, y, out) => {
    const v = (y - BAG.top) / BAG.h;
    if (v < 0 || v > 1) return 0;
    const hw = bagHalf(v);
    const u = (x - BAG.x) / hw;
    if (Math.abs(u) > 1) return 0;
    const aa = sat((1 - Math.abs(u)) * hw * 1.2);
    // its round form across, folds running down from the neck and fading, the strap's pinch
    const strapV = 0.5;
    const pinch = Math.exp(-(((v - strapV) / 0.05) ** 2));
    const fold = Math.sin(u * 7 + fbm(u * 2, v * 3) * 3) * (1 - smooth(0.15, 0.75, v)) * 0.35;
    const nx = u * 0.85 + fold * 0.4;
    const ny = (v < strapV ? -0.25 : 0.2) * (1 - pinch) + smooth(0.8, 1, v) * 0.7;
    const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
    const key = Math.max(0, nx * lxN + ny * lyN + nz * 0.35);
    const moon = Math.max(0, nx * 0.7 - ny * 0.3) * (u > 0 ? 1 : 0.2);
    const rim = smooth(0.78, 0.98, -u) * 1.1;
    const weave = 0.84 + (vnoise(x * 2.4, y * 0.7) * 0.5 + vnoise(x * 0.7, y * 2.4) * 0.5) * 0.3 + (((Math.floor(x * 2) + Math.floor(y * 2)) & 1) ? 0.03 : -0.03);
    const wear = 0.9 + fbm(x * 0.12, y * 0.12) * 0.2;
    const ao = 1 - pinch * 0.55 - smooth(0.9, 1, Math.abs(u)) * 0.25;
    let r = (40 + 190 * key + 30 * moon) * weave * wear * ao + 240 * rim;
    let g = (36 + 150 * key + 50 * moon) * weave * wear * ao + 200 * rim;
    let b = (30 + 70 * key + 90 * moon) * weave * wear * ao + 120 * rim;
    // the canvas's oatmeal colour
    r *= 1.12;
    g *= 1.04;
    b *= 0.82;
    out[0] = r;
    out[1] = g;
    out[2] = b;
    return aa;
  });
  // its ink outline, as the game draws its things: dark, so it holds at the smallest sizes
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const v = i / 40;
    ctx.lineTo(BAG.x - bagHalf(v), BAG.top + v * BAG.h);
  }
  for (let i = 40; i >= 0; i--) {
    const v = i / 40;
    ctx.lineTo(BAG.x + bagHalf(v), BAG.top + v * BAG.h);
  }
  ctx.closePath();
  ctx.strokeStyle = rgba('#140a04', 0.85);
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // the stamp: FREE in red and a slice for a postmark, ink soaked into the weave (multiplied)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#a01208';
  ctx.strokeStyle = '#a01208';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 29px Fredoka, sans-serif';
  ctx.lineWidth = 2.6;
  ctx.strokeText('FREE', BAG.x + 2, BAG.top + BAG.h * 0.74);
  ctx.fillText('FREE', BAG.x + 2, BAG.top + BAG.h * 0.74);
  // the postmark: a ring round a slice
  const pmx = BAG.x + 3;
  const pmy = BAG.top + BAG.h * 0.3;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(pmx, pmy, 15, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pmx - 9, pmy - 7);
  ctx.lineTo(pmx + 9, pmy - 7);
  ctx.lineTo(pmx, pmy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd040';
  for (const [dx, dy] of [
    [-2.5, -3.8],
    [3.7, -3.2],
    [0.6, 1.8],
  ] as const) {
    ctx.beginPath();
    ctx.arc(pmx + dx, pmy + dy, 1.8, 0, TAU);
    ctx.fill();
  }
  // the strap round its middle: leather, its buckle, the ring the hook bites
  const sy = BAG.top + BAG.h * 0.5;
  const sh = bagHalf(0.5);
  const sg = ctx.createLinearGradient(BAG.x - sh, 0, BAG.x + sh, 0);
  sg.addColorStop(0, '#e0a060');
  sg.addColorStop(0.3, '#7a4420');
  sg.addColorStop(1, '#2a1208');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(BAG.x - sh, sy - 4);
  ctx.quadraticCurveTo(BAG.x, sy - 1, BAG.x + sh, sy - 4);
  ctx.lineTo(BAG.x + sh, sy + 4);
  ctx.quadraticCurveTo(BAG.x, sy + 7, BAG.x - sh, sy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1a0a04';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.strokeStyle = '#d8b060';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(BAG.x + sh * 0.35, sy - 3, 6, 7);
  // the ring on its left, where the hook is
  ctx.strokeStyle = '#e8d8a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(BAG.x - sh - 2, sy + 1, 4.5, 0, TAU);
  ctx.stroke();
  // the neck: gathered and tied with rope, the rope's loop up to the clip, a brass tag
  const ny = BAG.top + 8;
  ctx.strokeStyle = '#b89058';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(BAG.x, ny + 3, bagHalf(0.07) + 1, 2.2, 0, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(BAG.x - 3, ny + 4);
  ctx.quadraticCurveTo(BAG.x - 4, BAG.top - 8, BAG.x, BAG.top - 12);
  ctx.quadraticCurveTo(BAG.x + 4, BAG.top - 8, BAG.x + 3, ny + 4);
  ctx.stroke();
  ctx.fillStyle = '#d8a848';
  ctx.beginPath();
  ctx.roundRect(BAG.x + 6, ny + 8, 8, 11, 1.5);
  ctx.fill();
  ctx.strokeStyle = '#4a3010';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // the neck's frill of gathered canvas above the rope
  ctx.fillStyle = '#c8a878';
  ctx.beginPath();
  ctx.moveTo(BAG.x - 8, ny + 5);
  ctx.lineTo(BAG.x - 5, ny - 3);
  ctx.lineTo(BAG.x - 1, ny + 3);
  ctx.lineTo(BAG.x + 2, ny - 4);
  ctx.lineTo(BAG.x + 5, ny + 3);
  ctx.lineTo(BAG.x + 8, ny - 2);
  ctx.lineTo(BAG.x + 8, ny + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ——— air ———

/** Steam and smoke: the chimney's plume blown back and up, lit warm on its underside by the lamp; wisps from the
 *  cylinders. */
function steam(ctx: Ctx): void {
  const cx = LOCO.x;
  const cy = LOCO.y - LOCO.r - 48;
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = cx + 14 * t + Math.sin(t * 5) * 8;
    const y = cy - t * 60;
    const r = 12 + t * 22;
    const g = ctx.createRadialGradient(x, y + r * 0.4, 0, x, y, r);
    g.addColorStop(0, rgba(mix('#ffd8a0', '#7a8ab0', t), 0.55 * (1 - t * 0.5)));
    g.addColorStop(1, rgba('#3a4a70', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    const x = LOCO.x + s * (LOCO.half - 18);
    for (let i = 0; i < 4; i++) {
      const g = ctx.createRadialGradient(x + s * i * 9, LOCO.y + 80 - i * 3, 0, x + s * i * 9, LOCO.y + 80 - i * 3, 10 + i * 5);
      g.addColorStop(0, rgba('#e8ecf8', 0.3 - i * 0.05));
      g.addColorStop(1, rgba('#c8d4f0', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + s * i * 9, LOCO.y + 80 - i * 3, 10 + i * 5, 0, TAU);
      ctx.fill();
    }
  }
}

/** A handful of letters fluttering out of the bag's neck as it's snatched (u: how far they've flown, 0 … 1), lit on
 *  the side towards the lamp. `seed` picks the handful: the still's (0) hang where they are, the beat's (4) are a fresh
 *  handful out of the neck, so the still's letters are never drawn twice. */
function letters(ctx: Ctx, u: number, a: number, seed = 0): void {
  if (a <= 0) return;
  for (let i = 0; i < 4; i++) {
    const t = sat(u * 1.2 - i * 0.08);
    // spilling out of the neck's far side and blown back, clear of the claw and the crane
    const x = BAG.x + 20 + i * 15 + t * 34 + hash(i + seed, 7) * 6;
    const y = BAG.top + 2 + i * 7 - t * 34 + t * t * 22 + seed * 1.5;
    const rot = (hash(i + seed, 8) - 0.5) * 1.6 + t * (i % 2 ? 3 : -3);
    letter(ctx, x, y, rot, 1, a * (1 - smooth(0.7, 1, t)));
  }
}

/** One letter: an envelope with its flap and a red stamp, turned `rot` and flipped edge-on by `sx` (1 face-on … 0
 *  edge-on: it tumbling in the air). */
function letter(ctx: Ctx, x: number, y: number, rot: number, sx: number, a: number): void {
  if (a <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(2.1 * sx, 2.1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, -4, 12, 8);
  ctx.strokeStyle = '#3a3020';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(-6, -4, 12, 8);
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(0, 0.5);
  ctx.lineTo(6, -4);
  ctx.stroke();
  ctx.fillStyle = '#d83a2a';
  ctx.fillRect(2.5, -3, 2.6, 2.6);
  ctx.restore();
}

function world(ctx: Ctx): void {
  sky(ctx);
  ground(ctx);
  halt(ctx);
  L.surround(ctx, 0.55);
  steam(ctx);
  loco(ctx);
  crane(ctx);
  // where the arm was before it sprang up: a faint ghost
  arm(ctx, 0, true);
  catcher(ctx);
  // the swing: arcs behind the bag where it's been yanked from, pale in the lamp's light
  ctx.save();
  ctx.lineCap = 'round';
  for (const [rr, a] of [
    [BAG.h * 0.92, 0.5],
    [BAG.h * 1.05, 0.3],
  ] as const) {
    ctx.strokeStyle = rgba('#ffe8b0', a);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(BAG.x, BAG.top, rr, Math.PI / 2 - 0.18, Math.PI / 2 + 0.2);
    ctx.stroke();
  }
  ctx.restore();
  // the bag's shadow thrown onto the platform away from the lamp
  L.contact(ctx, BAG.x + 34, 262, 42, 6, 0.85);
  L.bloom(ctx, 0.9, 46);
  // the beam's haze down the line towards us
  glowAt(ctx, LAMP.x, LAMP.y + 120, 170, '#ffc870', 0.12, 0.4);
  L.pool(ctx, 400, 262, 120, 18, 0.55);
  // the lamp's warm bounce on the near grass at the left
  L.pool(ctx, 40, 272, 80, 14, 0.22);
}

/** The still's letters, hung where they've flown to (a still-only sprite: live, they keep spilling out of the neck,
 *  the ambient's). */
const LETTERS_BOX = { x: BAG.x + 4, y: BAG.top - 34, w: 112, h: 74 };

export const FREEDELIVERY_CARD: CardSceneSpec = {
  id: 'freedelivery',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 150, r: 125 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'letters', motion: 'sprite', stillOnly: true, box: LETTERS_BOX, draw: (ctx) => letters(ctx, 0.35, 0.95) },
    { id: 'arm', motion: 'sprite', box: ARM_BOX, draw: (ctx) => arm(ctx) },
    { id: 'bag', motion: 'sprite', box: BAG_BOX, draw: (ctx) => bag(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.3),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2.4;

// ——— the ambient: what keeps moving between the snatches (loops never pause) ———

/** A soft billow of steam: `lit` its colour where the lamp catches it, `body` its own shade. */
function billow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, lit: string, body: string, a: number): void {
  if (a <= 0.005 || r <= 0) return;
  const g = ctx.createRadialGradient(x - r * 0.2, y + r * 0.3, 0, x, y, r);
  g.addColorStop(0, rgba(lit, a));
  g.addColorStop(0.55, rgba(body, a * 0.6));
  g.addColorStop(1, rgba(body, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** The chimney's exhaust: puffs out of its mouth rising and streaming back over the train, warm where the lamp below
 *  lights them, cooling to the moon's blue as they go. */
const CHIMNEY = Array.from({ length: 9 }, (_, i) => ({ c: 2, ph: i / 9 + hash(i, 91) * 0.04, dx: (hash(i, 92) - 0.5) * 8, r: 8 + hash(i, 93) * 4, sway: 1 + (i % 3) }));
/** The cylinders' drain cocks hissing low either side: wisps blown out sideways and up. */
const COCKS = Array.from({ length: 8 }, (_, i) => ({ s: i % 2 ? 1 : -1, c: 2 + (i % 4 === 1 ? 1 : 0), ph: hash(i, 94), dy: (hash(i, 95) - 0.5) * 6, r: 7 + hash(i, 96) * 4 }));
/** Specks in the air ahead of the train, caught in the headlamp's beam and rushing past us: each comes out of the
 *  dark round the lamp and flies outward, quickening and growing as it nears. */
const SPECKS = Array.from({ length: 18 }, (_, i) => ({ ang: Math.PI * (0.06 + 0.88 * hash(i, 97)), c: 2 + Math.floor(hash(i, 98) * 2), ph: hash(i, 99), w: 0.6 + hash(i, 100) * 0.6 }));
/** The letters that keep spilling out of the bag's neck (from behind it) and blowing back: each crosses once a loop. */
const SPILL = Array.from({ length: 4 }, (_, i) => ({ ph: i / 4 + 0.1, rot: (hash(i, 101) - 0.5) * 1.4, spin: i % 2 ? 1 : -1, tumble: 1 + (i % 2), up: 130 - i * 9, out: 80 + i * 8 }));

/** The ambient: the train keeps steaming (the chimney's exhaust rising and streaming back, the drain cocks hissing
 *  either side), specks in the air ahead of it flash through the headlamp's beam towards us, the bag swings on the
 *  catcher's hook, and letters keep spilling out of its neck and blowing back. The snatch rides on top. */
function deliveryAmbient(k: CardLive): RareAmbient {
  const b = k.sprite('bag');
  const chim = k.calm ? CHIMNEY.slice(0, 4) : CHIMNEY;
  const cocks = k.calm ? COCKS.slice(0, 4) : COCKS;
  const specks = k.calm ? SPECKS.slice(0, 6) : SPECKS;
  const bagImg = k.image('bag');
  return {
    update(p) {
      // the bag swinging on the hook (on top of the snatch's yank)
      b.rotation += 0.024 * Math.sin(TAU * 2 * p + 0.6) + 0.008 * Math.sin(TAU * 3 * p);
    },
    draw(ctx, p) {
      ctx.save();
      // the specks: out from the lamp, quickening (perspective), a streak along their way
      ctx.lineCap = 'round';
      for (const s of specks) {
        const q = (((p * s.c + s.ph) % 1) + 1) % 1;
        const d = 30 + 300 * q * q * q;
        const dx = Math.cos(s.ang);
        const dy = Math.sin(s.ang) * 0.8 + 0.2;
        const x = LAMP.x + dx * d;
        const y = LAMP.y + 10 + dy * d;
        const len = 2 + 40 * q * q;
        const a = Math.sin(Math.PI * q) ** 0.8 * 0.85 / (1 + (Math.hypot(x - LAMP.x, (y - LAMP.y) * 0.8) / 240) ** 2);
        if (a < 0.01) continue;
        // dimmer over the bag, so its FREE still reads through them
        ctx.strokeStyle = rgba('#fff0c8', x > BAG.x - 40 ? a * 0.6 : a);
        ctx.lineWidth = s.w * (0.6 + 1.6 * q);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - dx * len, y - dy * len);
        ctx.stroke();
      }
      // the chimney's exhaust
      for (const c of chim) {
        const q = (((p * c.c + c.ph) % 1) + 1) % 1;
        const x = LOCO.x + c.dx * (1 - q) + q * 30 + Math.sin(TAU * (c.sway * p + c.ph)) * 4 * q;
        const y = LOCO.y - LOCO.r - 48 - q * 70;
        const r = c.r * (0.7 + 2 * q);
        const a = 0.5 * (Math.min(1, q / 0.12) * (1 - q) ** 1.3);
        billow(ctx, x, y, r, mix('#ffe2b0', '#9aaad0', Math.min(1, q * 1.6)), mix('#a08a78', '#3a4a70', q), a);
      }
      // the drain cocks
      for (const c of cocks) {
        const q = (((p * c.c + c.ph) % 1) + 1) % 1;
        const x = LOCO.x + c.s * (LOCO.half - 14 + q * 46);
        const y = LOCO.y + 80 + c.dy - q * 16;
        billow(ctx, x, y, c.r * (0.6 + 1.6 * q), '#f0f2fa', '#8a96b8', 0.42 * Math.min(1, q / 0.1) * (1 - q) ** 1.4);
      }
      ctx.restore();
      // the letters spilling out from behind the bag: drawn, then the bag (through its live placing) laid back over
      // them inside their outlines only, so it's in front of them where they overlap and nothing else is touched
      const cut = new Path2D();
      for (const l of SPILL) {
        const t = (((p + l.ph) % 1) + 1) % 1;
        const a = 0.95 * Math.min(1, t / 0.08) * (1 - smooth(0.72, 0.96, t));
        if (a <= 0.005) continue;
        const x = BAG.x + 12 + t * l.out + Math.sin(TAU * (l.tumble * p + l.ph)) * 3 * t;
        const y = BAG.top + 36 - t * l.up + t * t * 92;
        const rot = l.rot + l.spin * TAU * t;
        const flip = Math.cos(TAU * l.tumble * t + l.ph);
        letter(ctx, x, y, rot, flip, a);
        const m = new DOMMatrix().translate(x, y).rotate((rot * 180) / Math.PI).scale(2.1 * flip, 2.1);
        const rect = new Path2D();
        rect.rect(-6.6, -4.6, 13.2, 9.2);
        cut.addPath(rect, m);
      }
      ctx.save();
      ctx.clip(cut, 'nonzero');
      ctx.translate(b.pivot[0] + b.x, b.pivot[1] + b.y);
      ctx.rotate(b.rotation);
      ctx.scale(b.scaleX, b.scaleY);
      ctx.translate(-b.pivot[0], -b.pivot[1]);
      ctx.drawImage(bagImg.img, bagImg.box.x, bagImg.box.y, bagImg.box.w, bagImg.box.h);
      ctx.restore();
    },
  };
}

registerCardScene(
  FREEDELIVERY_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: DUR,
    sprites: { arm: 1, bag: 1 },
    ambient: deliveryAmbient,
    setup(k) {
      const b = k.sprite('bag');
      b.pivot = [BAG.x, BAG.top];
      const a = k.sprite('arm');
      a.pivot = [CRANE.x, CRANE.top];
      return {
        beat(u) {
          // the snatch: the bag yanked towards the train and swinging, the arm sprung up and ringing
          b.rotation = -0.22 * spring(u, 4, 0.05);
          b.x = -6 * bump(u, 0.12);
          a.rotation = 0.12 * spring(u, 5, 0.04);
        },
        draw(ctx, u) {
          // the lamp flares (on over 0.1 s), letters fly, a puff of steam from the cylinders
          glowFast(ctx, LAMP.x, LAMP.y, 90, '#ffe0a0', 0.5 * flash(u, 0.4, 0.1 / DUR));
          letters(ctx, u, bump(u, 0.3), 4);
          const p = bump(u, 0.5);
          if (p > 0) glowFast(ctx, LOCO.x + LOCO.half - 10, LOCO.y + 78, 30 + 20 * u, '#e8ecf8', 0.35 * p);
        },
      };
    },
  }),
);
