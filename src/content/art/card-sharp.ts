// Sharpened Edge's card (Rare: a still and one idle beat; the gate's SE1, the grinder, with the pilot's re-check: no
// onlookers, the spark fan the light; painted in Rare batch 8, 2026-12-15). Crits hit harder, so the pizza cutter gets
// an edge: at a street corner at night a knife-grinder's big sandstone wheel turns in its oak frame over a water
// trough, and a pizza cutter is held to its rim. Where steel meets stone a fan of white-gold sparks sprays down over
// the cobbles, and the cutter's freshly ground bevel blazes all round its edge: sharp. No foot: the edge is the picture.
// Every few seconds the sparks flare and spray further, and a glint runs round the blade's edge to a star at its top.
//
// Lit with the kit's lighting pass (keyLight): the spark fan is the one light, white-gold, its heart where the blade
// bites; the corner's brick, the frame and the cobbles fall away into a navy night, a moon over the rooftops the cool
// fill. The wheel and the blade are shaded pixel by pixel as solid forms: the stone's grit, its worn wet tread and its
// chamfer; the steel's brushed face, its rivet and its bevel catching the fan.
//
// Far to near: the night, the rooftops and the brick corner, the cobbles; the frame, the trough, the wheel and the
// cutter; the sparks and their light (all still). Live: the flare, a burst of sparks and the glint (top); all loop, the
// stone turning, live sparks down the fan and the bite flickering (the ambient: loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { cardCache } from '../../art/scene/cardCache';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#07060c';

/** The grinding wheel: its near face's centre and radius, and where its far face sits (the tread shows between). */
const WH = { x: 186, y: 146, r: 106, dx: 22, dy: -5 };
/** Where the blade bites the tread: the light. */
const BITE_A = -0.2;
const BITE: [number, number] = [WH.x + WH.dx + Math.cos(BITE_A) * WH.r, WH.y + WH.dy + Math.sin(BITE_A) * WH.r];
/** The cutter's blade: its centre, radius and the squash of its face (seen a little from the side). */
const BL = { x: BITE[0] + 70, y: BITE[1] - 14, r: 72, sx: 0.9 };
/** Where the bite is on the blade's edge: its angle about the blade's centre (in the blade's unsquashed frame). */
const BITE_ON_BLADE = Math.atan2(BITE[1] - BL.y, (BITE[0] - BL.x) / BL.sx);
/** The cobbles' top edge (the kerb's line) and the trough's top. */
const KERB = 238;
const TROUGH = 230;

/** The moon over the rooftops: the cool fill. */
const MOON = { x: 62, y: 34, col: '#7a98e8', a: 0.5, reach: 560, rim: 0.7, rimW: 2.5 };
/** The one light: the spark fan, white-gold, its heart where the blade bites. */
const L = keyLight({ x: BITE[0] + 6, y: BITE[1] + 26, col: '#ffae3a', reach: 240, dark: '#05060f', fill: '#2a3466', hot: '#fff6dc', rimCol: '#ffe0a0' });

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
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The fan's light at a point (frame units) on a surface facing n (3D, z towards us): warm, falling off with distance
 *  from the bite, brightest on faces turned to it. The bite sits a little in front of the wheel (z 40). */
function fanLight(x: number, y: number, n: [number, number, number], z = 0): [number, number] {
  const lx = BITE[0] + 10 - x;
  const ly = BITE[1] + 18 - y;
  const lz = 40 - z;
  const d = Math.hypot(lx, ly, lz);
  const ndl = Math.max(0, (n[0] * lx + n[1] * ly + n[2] * lz) / d);
  const att = 1 / (1 + (d / 95) ** 2);
  return [ndl * att, d];
}

// ——— the street ———

function night(ctx: Ctx, r: R): void {
  // the sky over the rooftops to the left, deep navy with a moon
  const g = ctx.createLinearGradient(0, 0, 0, KERB);
  g.addColorStop(0, '#0c1230');
  g.addColorStop(1, '#1c2448');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, KERB);
  glowAt(ctx, MOON.x, MOON.y, 70, '#8aa8ff', 0.35);
  ctx.fillStyle = '#e8ecff';
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, 13, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#a8b4e0', 0.6);
  for (const [x, y, rr] of [[-4, -3, 3], [4, 4, 2.2], [3, -6, 1.5]] as const) {
    ctx.beginPath();
    ctx.arc(MOON.x + x, MOON.y + y, rr, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#dfe6ff', 0.3 + r() * 0.5);
    ctx.fillRect(r() * 200, r() * 90, 1.2, 1.2);
  }
  // the far rooftops and a chimney or two, one lit window
  ctx.fillStyle = '#121630';
  ctx.beginPath();
  ctx.moveTo(0, 150);
  for (const [x, y] of [[0, 110], [30, 110], [30, 92], [64, 76], [98, 92], [98, 104], [120, 104], [120, 84], [128, 84], [128, 70], [138, 70], [138, 84], [170, 84], [170, 120], [200, 120], [200, 150]] as const) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffcf7a', 0.55);
  ctx.fillRect(48, 100, 7, 9);
}

/** The building on the corner: its brick walls meeting at the corner behind the cutter, a shuttered window, a
 *  street-name plaque; the kerb and the cobbles in front. */
function corner(ctx: Ctx, r: R): void {
  // the near wall, left of the corner, turned to us; the far wall running back to the right
  const cx = 452;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(150, 0);
  ctx.lineTo(cx, 0);
  ctx.lineTo(cx, KERB);
  ctx.lineTo(150, KERB);
  ctx.closePath();
  ctx.clip();
  surface(ctx, r, { x: 150, y: 0, w: cx - 150, h: KERB }, '#6a3a2e', { vary: 0.5, cells: 5, strokes: 1, warm: '#8a4a32', cool: '#2a2240', seed: 21 });
  bricks(ctx, r, 150, cx, 0, KERB, 0);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, KERB - 18);
  ctx.lineTo(cx, KERB);
  ctx.closePath();
  ctx.clip();
  surface(ctx, r, { x: cx, y: 0, w: W - cx, h: KERB }, '#4a2a2a', { vary: 0.5, cells: 4, warm: '#6a3a2a', cool: '#1a1a34', seed: 23 });
  bricks(ctx, r, cx, W, 0, KERB, -0.16);
  // a shuttered shop window on it
  ctx.fillStyle = '#1a1420';
  ctx.beginPath();
  ctx.moveTo(478, 40);
  ctx.lineTo(548, 30);
  ctx.lineTo(548, 190);
  ctx.lineTo(478, 196);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#5a4a5a', 0.8);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) {
    const y = 48 + i * 8.4;
    ctx.beginPath();
    ctx.moveTo(480, y);
    ctx.lineTo(546, y - 10 + (i / 18) * 1.5);
    ctx.stroke();
  }
  ctx.restore();
  // the corner's quoins, pale stone
  for (let y = 0; y < KERB; y += 22) {
    const w = (y / 22) % 2 ? 14 : 22;
    solid(ctx, (p) => p.rect(cx - w, y + 1, w + 4, 20), { x: cx - w, y, w: w + 4, h: 22 }, 'stone', '#b8a890', { line: 1.2, ink: INK, depth: 0.5 });
  }
  // the street-name plaque on the near wall, enamel blue with a white rim
  solid(ctx, (p) => p.roundRect(196, 8, 70, 24, 4), { x: 196, y: 8, w: 70, h: 24 }, 'plastic', '#2a4aa0', { line: 1.4, ink: INK, depth: 0.4 });
  ctx.strokeStyle = rgba('#e8ecf8', 0.85);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(200, 12, 62, 16);
  ctx.fillStyle = rgba('#e8ecf8', 0.85);
  for (const [x, w] of [[206, 14], [224, 10], [238, 18]] as const) ctx.fillRect(x, 18, w, 4);
  // the pavement: the kerb's granite edge, the cobbles running back
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, KERB, W, H - KERB);
  ctx.clip();
  surface(ctx, r, { x: 0, y: KERB, w: W, h: H - KERB }, '#3a3440', { vary: 0.4, cells: 5, warm: '#5a4a44', cool: '#1a1a2a', seed: 25 });
  for (let row = 0; row < 6; row++) {
    const y = KERB + 8 + row * row * 2.2 + row * 6;
    const h = 6 + row * 2.6;
    const w = 16 + row * 7;
    const off = (row % 2) * w * 0.5;
    for (let x = -w + off; x < W + w; x += w + 2) {
      const jx = (r() - 0.5) * 3;
      solid(ctx, (p) => p.ellipse(x + w / 2 + jx, y, w / 2, h / 2, 0, 0, TAU), { x: x + jx, y: y - h / 2, w, h }, 'stone', mix('#5a5058', '#3a3442', r()), { line: 1, ink: INK, depth: 0.5 - row * 0.05 });
    }
  }
  ctx.restore();
  solid(ctx, (p) => p.rect(-4, KERB - 4, W + 8, 8), { x: -4, y: KERB - 4, w: W + 8, h: 8 }, 'stone', '#7a7480', { line: 1.4, ink: INK, depth: 0.4 });
}

/** Brick courses across [x0, x1] × [y0, y1], their lines sloping `slope` (the far wall runs back). */
function bricks(ctx: Ctx, r: R, x0: number, x1: number, y0: number, y1: number, slope: number): void {
  ctx.strokeStyle = rgba('#140a10', 0.6);
  ctx.lineWidth = 1.1;
  const bh = 9;
  for (let k = 0; y0 + k * bh < y1 + 40; k++) {
    const y = y0 + k * bh;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y + (x1 - x0) * slope);
    ctx.stroke();
    for (let x = x0 + (k % 2) * 13; x < x1; x += 26) {
      const yy = y + (x - x0) * slope;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x, yy + bh);
      ctx.stroke();
      if (r() < 0.25) {
        ctx.fillStyle = rgba(r() < 0.5 ? '#8a4a36' : '#2a1820', 0.35);
        ctx.fillRect(x + 1, yy + 1, 24, bh - 2);
      }
    }
  }
}

// ——— the grinder ———

/** The grinder's oak frame: two legs either side of the wheel, its axle's bearing block, and the trough between. */
function frame(ctx: Ctx): void {
  const also = [MOON];
  // the far leg, behind the wheel (nearLeg draws the near one and the axle's block)
  L.lit(ctx, { x: WH.x - 30, y: WH.y - 10, w: 80, h: H - WH.y + 10 }, (c) => {
    solid(c, (p) => {
      p.moveTo(WH.x - 8, WH.y);
      p.lineTo(WH.x + 14, WH.y);
      p.lineTo(WH.x + 30, TROUGH + 10);
      p.lineTo(WH.x + 8, TROUGH + 10);
      p.closePath();
    }, { x: WH.x - 8, y: WH.y, w: 44, h: H - WH.y }, 'wood', '#6a4226', { line: 2, ink: INK, depth: 0.2 });
  }, { rim: 0.8, rimW: 2.5, also });
  // the trough: a tarred oak box of water under the wheel on the cobbles, catching the sparks
  const tx = 56;
  const tw = 290;
  const th = 52;
  L.contact(ctx, tx + tw / 2, TROUGH + th + 1, tw * 0.56, 6, 0.95);
  L.lit(ctx, { x: tx - 10, y: TROUGH - 6, w: tw + 20, h: th + 12 }, (c) => {
    solid(c, (p) => p.rect(tx, TROUGH, tw, th), { x: tx, y: TROUGH, w: tw, h: th }, 'wood', '#6a4426', { line: 2, ink: INK, depth: 0.1 });
    texture(c, 'wood', (p) => p.rect(tx, TROUGH, tw, th), { x: tx, y: TROUGH, w: tw, h: th }, { scale: 40, alpha: 0.5, map: 'c' });
    for (const y of [TROUGH + 17, TROUGH + 34]) {
      c.strokeStyle = rgba('#120a06', 0.7);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(tx + 2, y);
      c.lineTo(tx + tw - 2, y);
      c.stroke();
    }
    // its iron bands and their rivets
    for (const x of [tx + 24, tx + tw - 34]) {
      solid(c, (p) => p.rect(x, TROUGH - 1, 9, th + 2), { x, y: TROUGH - 1, w: 9, h: th + 2 }, 'iron', '#4a4a54', { line: 1.2, ink: INK, depth: 0.1 });
      for (let y = TROUGH + 6; y < TROUGH + th; y += 13) {
        c.fillStyle = '#9a9aa6';
        c.beginPath();
        c.arc(x + 4.5, y, 1.4, 0, TAU);
        c.fill();
      }
    }
  }, { a: 1.3, rim: 1, rimW: 3, also });
  // the water's surface in its mouth: dark, the sparks' gold in it
  ctx.fillStyle = '#0a1020';
  ctx.fillRect(tx + 4, TROUGH - 4, tw - 8, 5);
  glowAt(ctx, BITE[0] - 30, TROUGH - 2, 70, '#ffb040', 0.5, 0.12);
}

/** The wheel, pixel by pixel: the near face a sandstone disc with a chamfered edge, its grit, wear rings and the
 *  water's dark wet band low down, round an iron flange and nut; the tread between the near and far faces, worn
 *  smooth and wet, hottest where the blade bites. Lit by the fan (its light falling off from the bite) and the moon. */
function wheel(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const x0 = WH.x - WH.r - 4;
  const y0 = WH.y - WH.r - 10;
  const bw = WH.r * 2 + WH.dx + 10;
  const bh = WH.r * 2 + 16;
  const nw = Math.ceil(bw * k);
  const nh = Math.ceil(bh * k);
  const [cv, cg] = makeCanvas(nw, nh);
  const img = cg.createImageData(nw, nh);
  const d = img.data;
  const R0 = WH.r;
  const fx = WH.x + WH.dx;
  const fy = WH.y + WH.dy;
  const SS = 2;
  for (let j = 0; j < nh; j++) {
    for (let i = 0; i < nw; i++) {
      let ar = 0;
      let ag = 0;
      let ab = 0;
      let cov = 0;
      for (let sj = 0; sj < SS; sj++) {
        for (let si = 0; si < SS; si++) {
          const x = x0 + (i + (si + 0.5) / SS) / k;
          const y = y0 + (j + (sj + 0.5) / SS) / k;
          const dn = Math.hypot(x - WH.x, y - WH.y);
          const df = Math.hypot(x - fx, y - fy);
          let r: number;
          let g: number;
          let b: number;
          if (dn < R0) {
            // the near face
            const u = dn / R0;
            const a = Math.atan2(y - WH.y, x - WH.x);
            // its chamfer: the edge rolls away towards the tread
            const ch = smooth(0.9, 1, u);
            const nx0 = Math.cos(a) * (ch * 0.85 + u * 0.22);
            const ny0 = Math.sin(a) * (ch * 0.85 + u * 0.22);
            // grit and wear: concentric rings scored by years of blades, a bump field
            const grit = hash(Math.floor(x * 2), Math.floor(y * 2)) * 0.25 + fbm(x * 0.5, y * 0.5) * 0.25 + fbm(x * 0.08, y * 0.08) * 0.5;
            const ring = Math.sin(u * 140 + fbm(a * 3, u * 4) * 6) * 0.5 + 0.5;
            const bx = (fbm(x * 0.12 + 0.5, y * 0.12) - fbm(x * 0.12 - 0.5, y * 0.12)) * 0.6;
            const by = (fbm(x * 0.12, y * 0.12 + 0.5) - fbm(x * 0.12, y * 0.12 - 0.5)) * 0.6;
            let nx = nx0 + bx;
            let ny = ny0 + by;
            let nz = 1;
            const nl = Math.hypot(nx, ny, nz);
            nx /= nl;
            ny /= nl;
            nz /= nl;
            // the flange and its nut at the hub
            const hub = u < 0.2;
            let base: [number, number, number];
            if (hub) {
              const hu = u / 0.2;
              const iron = 0.32 + 0.2 * (1 - hu) + (hu > 0.86 && hu < 0.94 ? 0.18 : 0);
              base = [iron * 0.9, iron * 0.88, iron];
              if (u < 0.08) {
                const hex = Math.cos(6 * a) * 0.5 + 0.5;
                base = [0.5 + hex * 0.1, 0.46 + hex * 0.1, 0.42 + hex * 0.08];
              }
            } else {
              const sand = 0.58 + grit * 0.18 + ring * 0.12;
              base = [sand * 0.8, sand * 0.76, sand * 0.7];
              // a scored groove round the flange
              if (u > 0.2 && u < 0.25) {
                const gq = Math.sin(((u - 0.2) / 0.05) * Math.PI);
                base = [base[0] * (1 - gq * 0.6), base[1] * (1 - gq * 0.6), base[2] * (1 - gq * 0.55)];
              }
              // dark where the trough's water wets it, low down
              const wet = smooth(WH.y + R0 * 0.45, WH.y + R0 * 0.9, y);
              base = [base[0] * (1 - wet * 0.45), base[1] * (1 - wet * 0.42), base[2] * (1 - wet * 0.35)];
            }
            const [fl, dist] = fanLight(x, y, [nx, ny, nz], 0);
            const moon = Math.max(0, nx * -0.6 + ny * -0.5 + nz * 0.6) * 0.42;
            const amb = 0.1;
            const warm = smooth(260, 60, dist);
            r = base[0] * (amb * 0.6 + moon * 0.55 + fl * (3.0 + warm * 3.2));
            g = base[1] * (amb * 0.7 + moon * 0.65 + fl * (2.2 + warm * 2.6));
            b = base[2] * (amb * 1.2 + moon * 1.0 + fl * (1.1 + warm * 1.6));
            // the wet band's gloss and the chamfer's edge catch the fan
            const spec = (hub ? 0.8 : 0.25 * smooth(WH.y + R0 * 0.4, WH.y + R0 * 0.9, y) + ch * 0.5) * fl ** 1.2 * 3;
            r += spec;
            g += spec * 0.82;
            b += spec * 0.55;
          } else if (df < R0 && x > WH.x) {
            // the tread, seen between the faces: a band of the cylinder, its normal round the wheel
            const a = Math.atan2(y - fy, x - fx);
            const nx = Math.cos(a);
            const ny = Math.sin(a);
            const groove = Math.sin((x - WH.x) * 0.9 + fbm(a * 20, 1) * 3) * 0.5 + 0.5;
            const sand = 0.4 + hash(Math.floor(x * 2), Math.floor(y * 2)) * 0.18 + fbm(a * 60, (x - WH.x) * 0.3) * 0.2 + groove * 0.12;
            const [fl] = fanLight(x, y, [nx, ny, 0.25], -10);
            const da = ((a - BITE_A + Math.PI * 3) % TAU) - Math.PI;
            const near = Math.exp(-(da * da) / 0.02);
            r = sand * 0.82 * (0.08 + fl * 4.5) + near * 1.4;
            g = sand * 0.7 * (0.09 + fl * 3.4) + near * 1.0;
            b = sand * 0.6 * (0.14 + fl * 1.8) + near * 0.45;
            // the water it carries up: a glossy band
            const gl = Math.max(0, nx * 0.6 + ny * 0.3) ** 8 * fl * 6;
            r += gl;
            g += gl * 0.8;
            b += gl * 0.5;
          } else continue;
          ar += r;
          ag += g;
          ab += b;
          cov++;
        }
      }
      if (!cov) continue;
      const o = (j * nw + i) * 4;
      const tone = (v: number) => Math.round(255 * Math.min(1, v < 0.8 ? v : 0.8 + (v - 0.8) / (1 + (v - 0.8) * 3)));
      d[o] = tone(ar / cov);
      d[o + 1] = tone(ag / cov);
      d[o + 2] = tone(ab / cov);
      d[o + 3] = Math.round((255 * cov) / (SS * SS));
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, x0, y0, nw / k, nh / k);
  cv.width = cv.height = 0;
  // the face's ink line, the tread's far edge; the axle through the near leg
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(WH.x, WH.y, R0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fx, fy, R0, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
  ctx.stroke();
}

/** The near leg and the axle's bearing block in front of the wheel's hub: oak, an iron cap, a crank handle. */
function nearLeg(ctx: Ctx): void {
  L.lit(ctx, { x: WH.x - 60, y: WH.y - 20, w: 90, h: H - WH.y + 20 }, (c) => {
    solid(c, (p) => {
      p.moveTo(WH.x - 12, WH.y + 4);
      p.lineTo(WH.x + 10, WH.y + 4);
      p.lineTo(WH.x - 10, TROUGH + 50);
      p.lineTo(WH.x - 36, TROUGH + 50);
      p.closePath();
    }, { x: WH.x - 36, y: WH.y + 4, w: 48, h: TROUGH + 50 - WH.y }, 'wood', '#7a4a2a', { line: 2.2, ink: INK, depth: 0 });
    texture(c, 'wood', (p) => {
      p.moveTo(WH.x - 12, WH.y + 4);
      p.lineTo(WH.x + 10, WH.y + 4);
      p.lineTo(WH.x - 10, TROUGH + 50);
      p.lineTo(WH.x - 36, TROUGH + 50);
      p.closePath();
    }, { x: WH.x - 36, y: WH.y + 4, w: 48, h: TROUGH + 50 - WH.y }, { scale: 30, rot: 1.9, alpha: 0.45, map: 'c' });
    solid(c, (p) => p.roundRect(WH.x - 16, WH.y - 12, 30, 26, 4), { x: WH.x - 16, y: WH.y - 12, w: 30, h: 26 }, 'iron', '#4a4a56', { line: 2, ink: INK, depth: 0 });
    c.fillStyle = '#9a9aa8';
    for (const [x, y] of [[-10, -6], [8, -6], [-10, 8], [8, 8]] as const) {
      c.beginPath();
      c.arc(WH.x + x, WH.y + y, 1.8, 0, TAU);
      c.fill();
    }
  }, { a: 1.1, rim: 1, rimW: 3, also: [MOON] });
}

/** The cutter: its blade pixel by pixel (brushed steel, the rivet, the bevel ground bright all round its edge and
 *  white-hot where it bites), its steel fork and a turned beech handle running up out of the frame. */
function cutter(ctx: Ctx): void {
  blade(ctx);
  // the fork from the rivet out past the blade's edge, a chrome thumb guard, and a red grip with its hanging hole,
  // up and right from the hub, its end inside the frame
  const ang = -0.36;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const nx = -sa;
  const ny = ca;
  const at = (s0: number, w: number): [number, number] => [BL.x + ca * s0 + nx * w, BL.y + sa * s0 + ny * w];
  const band = (p: Path2D | CanvasRenderingContext2D, s0: number, s1: number, w0: number, w1: number) => {
    const a = at(s0, w0);
    const b = at(s1, w1);
    const c2 = at(s1, -w1);
    const d = at(s0, -w0);
    p.moveTo(a[0], a[1]);
    p.lineTo(b[0], b[1]);
    p.lineTo(c2[0], c2[1]);
    p.lineTo(d[0], d[1]);
    p.closePath();
  };
  const box = { x: BL.x - 10, y: BL.y - 90, w: 170, h: 110 };
  L.lit(ctx, box, (c) => {
    // the fork: a steel strap from the rivet, widening to the guard
    solid(c, (p) => band(p, 0, BL.r + 6, 6, 9), box, 'chrome', '#c0c4d0', { line: 2, ink: INK, depth: 0 });
    // the thumb guard: a chrome disc flange
    solid(c, (p) => band(p, BL.r + 4, BL.r + 12, 19, 19), box, 'chrome', '#d8dce8', { line: 2, ink: INK, depth: 0 });
    // the grip: red, swelling, with a hanging hole at its end
    solid(c, (p) => {
      const n = 20;
      const s0 = BL.r + 12;
      const s1 = BL.r + 74;
      const wAt = (t: number) => 11 + 3.5 * Math.sin(t * Math.PI) - (t > 0.9 ? (t - 0.9) * 30 : 0);
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const q = at(s0 + (s1 - s0) * t, wAt(t));
        if (k) p.lineTo(q[0], q[1]);
        else p.moveTo(q[0], q[1]);
      }
      for (let k = n; k >= 0; k--) {
        const t = k / n;
        const q = at(s0 + (s1 - s0) * t, -wAt(t));
        p.lineTo(q[0], q[1]);
      }
      p.closePath();
    }, box, 'plastic', '#d0302a', { line: 2.2, ink: INK, depth: 0 });
    // its finger grooves and the hole
    c.strokeStyle = rgba('#5a0a0a', 0.6);
    c.lineWidth = 1.4;
    for (const s0 of [BL.r + 26, BL.r + 36, BL.r + 46]) {
      const a = at(s0, -12);
      const b = at(s0 + 2, -5);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    }
    const hole = at(BL.r + 64, 0);
    c.fillStyle = '#100a10';
    c.beginPath();
    c.ellipse(hole[0], hole[1], 4.5, 3.4, ang, 0, TAU);
    c.fill();
  }, { a: 1.3, rim: 1, rimW: 3, also: [MOON] });
  // the axle nut over the fork's end
  ctx.fillStyle = '#2a2a34';
  ctx.beginPath();
  ctx.arc(BL.x, BL.y, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c8ccd8';
  ctx.beginPath();
  ctx.arc(BL.x - 1, BL.y - 1, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(BL.x - 2.5, BL.y - 2.5, 1.6, 0, TAU);
  ctx.fill();
  // last night's pizza still on its dull lower edge: a smear of sauce and a crumb of cheese
  ctx.fillStyle = rgba('#a8201a', 0.85);
  ctx.beginPath();
  ctx.ellipse(BL.x + 20, BL.y + BL.r * 0.72, 9, 3.4, -0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd860';
  ctx.beginPath();
  ctx.ellipse(BL.x + 12, BL.y + BL.r * 0.76, 3.5, 2.2, 0.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffc840';
  ctx.beginPath();
  ctx.ellipse(BL.x + 30, BL.y + BL.r * 0.62, 2.6, 1.8, 0, 0, TAU);
  ctx.fill();
}

/** The blade pixel by pixel. */
function blade(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const R0 = BL.r;
  const x0 = BL.x - R0 - 6;
  const y0 = BL.y - R0 - 6;
  const side = R0 * 2 + 12;
  const n = Math.ceil(side * k);
  const [cv, cg] = makeCanvas(n, n);
  const img = cg.createImageData(n, n);
  const d = img.data;
  const SS = 2;
  // where the bite is on the blade's edge (its angle about the blade's centre)
  const biteA = BITE_ON_BLADE;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let ar = 0;
      let ag = 0;
      let ab = 0;
      let cov = 0;
      for (let sj = 0; sj < SS; sj++) {
        for (let si = 0; si < SS; si++) {
          const x = x0 + (i + (si + 0.5) / SS) / k;
          const y = y0 + (j + (sj + 0.5) / SS) / k;
          const lx = (x - BL.x) / BL.sx;
          const ly = y - BL.y;
          const u = Math.hypot(lx, ly) / R0;
          if (u > 1) continue;
          const a = Math.atan2(ly, lx);
          // the bevel: the outer ring ground to an edge, its normal turned out; the face brushed in circles
          const bev = smooth(0.8, 0.84, u);
          const tilt = bev * 0.75 + smooth(0.97, 1, u) * 0.4;
          let nx = Math.cos(a) * tilt * BL.sx;
          let ny = Math.sin(a) * tilt;
          let nz = 1 - tilt * 0.5;
          const nl = Math.hypot(nx, ny, nz);
          nx /= nl;
          ny /= nl;
          nz /= nl;
          const [fl] = fanLight(x, y, [nx, ny, nz], 30);
          // brushed steel: a streak of the fan's light along the brushing (round the centre), broken by its scratches
          const brush = vnoise(a * 90, u * 3) * 0.5 + vnoise(a * 260, u * 8) * 0.5;
          const towards = Math.atan2(BITE[1] - y, BITE[0] - x);
          const aniso = Math.abs(Math.sin(a - towards)) ** 10;
          let r: number;
          let g: number;
          let b: number;
          if (u < 0.13) {
            // the rivet: a domed steel head
            const dome = Math.sqrt(Math.max(0, 1 - (u / 0.13) ** 2));
            const v = 0.25 + dome * 0.35 + Math.max(0, -Math.cos(a - towards)) * (1 - dome) * 0.6;
            r = v * 1.05;
            g = v;
            b = v * 0.98;
            if (u < 0.05 && Math.cos(a - towards) > 0.2) r = g = b = 1;
          } else {
            const baseV = 0.1 + brush * 0.07;
            const streak = aniso * fl * (2.2 + brush * 2);
            const fresh = bev;
            r = baseV * 0.9 + fl * 0.5 * (1 - fresh) + streak;
            g = baseV * 0.95 + fl * 0.42 * (1 - fresh) + streak * 0.85;
            b = baseV * 1.15 + fl * 0.3 * (1 - fresh) + streak * 0.6;
            // the moon's cool sheen on the face's upper left
            const moon = Math.max(0, nx * -0.5 + ny * -0.6 + nz * 0.6) * (1 - fresh) * 0.18;
            r += moon * 0.6;
            g += moon * 0.75;
            b += moon * 1.1;
            // the freshly ground bevel: bright, fine radial grind marks, white-gold all round, white-hot at the bite
            if (fresh > 0) {
              const grind = 0.75 + vnoise(a * 400, u * 40) * 0.5;
              const da = Math.abs(((a - biteA + Math.PI * 3) % TAU) - Math.PI);
              const hot = Math.exp(-(da * da) / 0.12);
              const edge = smooth(0.84, 1, u);
              // ground from the bite back over the top: bright and keen; the rest still dull, nicked steel
              const run = (((a - biteA) % TAU) + TAU) % TAU;
              const ground = 1 - smooth(3.6, 4.3, run);
              const nick = vnoise(a * 60, 3) > 0.72 ? 0.4 : 1;
              const glow = fresh * grind * (0.75 + 0.6 * edge + 1.6 * hot) * (0.8 + Math.min(1.2, fl * 4)) * (0.12 + 0.88 * ground);
              const wire = smooth(0.955, 0.99, u) * ground * (1.2 + hot * 2);
              const dull = fresh * (1 - ground) * 0.22 * nick;
              r += glow * 1.05 + wire + dull;
              g += glow * 0.72 + wire * 0.95 + dull;
              b += glow * 0.3 + wire * 0.8 + dull * 1.1;
            }
          }
          ar += r;
          ag += g;
          ab += b;
          cov++;
        }
      }
      if (!cov) continue;
      const o = (j * n + i) * 4;
      const tone = (v: number) => Math.round(255 * Math.min(1, v < 0.8 ? v : 0.8 + (v - 0.8) / (1 + (v - 0.8) * 2.5)));
      d[o] = tone(ar / cov);
      d[o + 1] = tone(ag / cov);
      d[o + 2] = tone(ab / cov);
      d[o + 3] = Math.round((255 * cov) / (SS * SS));
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, x0, y0, n / k, n / k);
  cv.width = cv.height = 0;
  // its ink line and the bevel's inner edge
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(BL.x, BL.y, R0 * BL.sx, R0, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#1a1410', 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(BL.x, BL.y, R0 * BL.sx * 0.8, R0 * 0.8, 0, 0, TAU);
  ctx.stroke();
  // the edge's glints: it's sharp now
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bA = BITE_ON_BLADE;
  for (const [a, s] of [[bA + 0.08, 26], [bA + 1.5, 12], [bA + 2.6, 8]] as const) twinkle(ctx, BL.x + Math.cos(a) * R0 * BL.sx, BL.y + Math.sin(a) * R0, s, 0.95, 0.2, '#fffaf0');
  ctx.restore();
}

// ——— the sparks ———

/** A spark's path from the bite: thrown down the wheel's turn at angle `a` (screen, down and right), speed v, falling
 *  as it goes. `t` 0…1 along it. */
function sparkAt(a: number, v: number, t: number): [number, number] {
  return [BITE[0] + Math.cos(a) * v * t, BITE[1] + Math.sin(a) * v * t + 60 * t * t];
}

/** The fan: hundreds of streaks white at the bite, gold, then orange as they cool, thinning to nothing; a few bouncing
 *  off the cobbles; a dense cone of light at its root. */
function fan(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // the cone of light at its root
  const cone = ctx.createRadialGradient(BITE[0], BITE[1], 2, BITE[0], BITE[1], 220);
  cone.addColorStop(0, rgba('#fff2c8', 0.34));
  cone.addColorStop(0.3, rgba('#ffb040', 0.22));
  cone.addColorStop(1, rgba('#ff7a20', 0));
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(BITE[0], BITE[1]);
  ctx.arc(BITE[0], BITE[1], 200, 0.55, 1.55);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 230; i++) {
    const a = 0.62 + r() ** 0.9 * 0.85 + (r() - 0.5) * 0.08;
    const v = 50 + r() ** 0.7 * 190;
    const t0 = 0.04 + r() * 0.6;
    const t1 = t0 + 0.2 + r() * 0.35;
    const [xa, ya] = sparkAt(a, v, t0);
    const [xb, yb] = sparkAt(a, v, Math.min(1, t1));
    if (yb > H + 10 || ya > H) continue;
    const heat = 1 - t0;
    const col = heat > 0.75 ? '#fffbe8' : heat > 0.55 ? '#ffe08a' : '#ffa040';
    const g = ctx.createLinearGradient(xa, ya, xb, yb);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(1, rgba(col, 0.55 + heat * 0.45));
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.5 + heat * 1.2;
    ctx.beginPath();
    ctx.moveTo(xa, ya);
    ctx.quadraticCurveTo((xa + xb) / 2, (ya + yb) / 2 - 2, xb, yb);
    ctx.stroke();
  }
  // where they land: little glows on the cobbles past the trough
  for (let i = 0; i < 16; i++) glowFast(ctx, 260 + r() * 190, TROUGH + 54 + r() * 12, 8 + r() * 8, '#ffae3a', 0.5);
  // sparks bouncing off the cobbles where the fan lands, past the trough: a hop up and on, and an ember where each struck
  for (let i = 0; i < 26; i++) {
    const x = 340 + r() * 140;
    const y = TROUGH + 56 + r() * 12;
    const len = 10 + r() * 16;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#ffd070' : '#ff9a40', 0.55 + r() * 0.35);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - len * 0.6, x + len, y - len * 0.2);
    ctx.stroke();
    ctx.fillStyle = rgba('#fff0c0', 0.9);
    ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  }
  ctx.restore();
}

/** Where the fan lands: its gold on the cobbles, on the trough's water and up the brick. */
function spill(ctx: Ctx): void {
  L.pool(ctx, BITE[0] + 50, KERB + 34, 190, 40, 0.65);
  glowAt(ctx, BITE[0] + 40, TROUGH, 130, '#ffae3a', 0.3, 0.25);
  glowAt(ctx, BITE[0] + 30, BITE[1] + 20, 170, '#ff9a30', 0.26);
}

/** A cast-iron gas lamp on the pavement at the left, its mantle turned low: a dim cool glow, rimmed by the sparks. */
function lamp(ctx: Ctx): void {
  const x = 40;
  glowAt(ctx, x, 40, 46, '#a8c8e8', 0.22);
  L.lit(ctx, { x: x - 22, y: 14, w: 44, h: H - 10 }, (c) => {
    solid(c, (p) => {
      p.moveTo(x - 3, 58);
      p.lineTo(x + 3, 58);
      p.lineTo(x + 5, KERB - 12);
      p.lineTo(x + 9, KERB + 30);
      p.lineTo(x - 9, KERB + 30);
      p.lineTo(x - 5, KERB - 12);
      p.closePath();
    }, { x: x - 10, y: 56, w: 20, h: KERB - 20 }, 'iron', '#2e3440', { line: 1.8, ink: INK, depth: 0.1 });
    solid(c, (p) => {
      p.moveTo(x - 11, 26);
      p.lineTo(x + 11, 26);
      p.lineTo(x + 7, 56);
      p.lineTo(x - 7, 56);
      p.closePath();
    }, { x: x - 12, y: 20, w: 24, h: 40 }, 'iron', '#3a4050', { line: 1.6, ink: INK, depth: 0.1 });
    c.fillStyle = rgba('#c8dcf0', 0.5);
    c.fillRect(x - 6, 30, 12, 22);
    solid(c, (p) => {
      p.moveTo(x - 14, 26);
      p.lineTo(x, 14);
      p.lineTo(x + 14, 26);
      p.closePath();
    }, { x: x - 14, y: 14, w: 28, h: 12 }, 'iron', '#2e3440', { line: 1.6, ink: INK, depth: 0.1 });
  }, { a: 0.9, rim: 1, rimW: 2.5, also: [MOON] });
  L.contact(ctx, x, KERB + 30, 14, 3, 0.8);
}

/** Soot and rain stains down the brick, and the sparks' warm light on it round the bite. */
function grime(ctx: Ctx, r: R): void {
  for (let i = 0; i < 14; i++) {
    const x = 160 + r() * 380;
    const w = 6 + r() * 18;
    const g = ctx.createLinearGradient(0, 0, 0, KERB);
    g.addColorStop(0, rgba('#0a0610', 0.3));
    g.addColorStop(0.5 + r() * 0.4, rgba('#0a0610', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, KERB);
  }
  const g = ctx.createLinearGradient(0, KERB - 30, 0, KERB);
  g.addColorStop(0, rgba('#0a0610', 0));
  g.addColorStop(1, rgba('#0a0610', 0.5));
  ctx.fillStyle = g;
  ctx.fillRect(150, KERB - 30, W - 150, 30);
}

function world(ctx: Ctx, r: R): void {
  night(ctx, r);
  corner(ctx, r);
  grime(ctx, r);
  L.surround(ctx, 1);
  spill(ctx);
  lamp(ctx);
  frame(ctx);
  wheel(ctx);
  nearLeg(ctx);
  cutter(ctx);
  fan(ctx, r);
  L.bloom(ctx, 0.55, 46);
  bite(ctx);
}

/** The bite: a thin white-hot line along the blade's edge where the stone takes it, and a star on it. */
function bite(ctx: Ctx): void {
  const bA = BITE_ON_BLADE;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [w, col, a, span] of [[6, '#ffae3a', 0.5, 0.55], [2.6, '#fff0c0', 0.9, 0.42], [1.2, '#ffffff', 1, 0.3]] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(BL.x, BL.y, BL.r * BL.sx - 1, BL.r - 1, 0, bA - span, bA + span);
    ctx.stroke();
  }
  ctx.restore();
  twinkle(ctx, BITE[0] + 3, BITE[1] - 2, 30, 1, 0.15, '#ffffff');
}

export const SHARP_CARD: CardSceneSpec = {
  id: 'sharp',
  frame: 'window',
  motion: 'idle',
  focus: { x: 292, y: 150, r: 135 },
  budget: RARE_BUDGET,
  textures: ['wood', 'stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2 }),
  shade: L.shade({ w: W, h: H }, 0.55, 0.3),
};

/** The near leg's outline and the bearing block over the hub (they stand in front of the wheel's face). */
function legPath(p: Path2D | Ctx): void {
  p.moveTo(WH.x - 12, WH.y + 4);
  p.lineTo(WH.x + 10, WH.y + 4);
  p.lineTo(WH.x - 10, TROUGH + 50);
  p.lineTo(WH.x - 36, TROUGH + 50);
  p.closePath();
}

const SHARP = cardCache('sharp');
const GRAIN = SHARP.slot<HTMLCanvasElement>();

/** The stone's grain for the turning face (a cache: the wheel's disc, 1 px a unit): mid grey where it changes nothing
 *  under overlay, darker and lighter in grains, scored rings and broad mottles, nothing over the iron hub or past the
 *  rim. */
function stoneGrain(): HTMLCanvasElement {
  if (GRAIN.v) return GRAIN.v;
  const R0 = WH.r;
  const n = Math.ceil(R0 * 2 + 2);
  const [cv, cg] = makeCanvas(n, n);
  const img = cg.createImageData(n, n);
  const d = img.data;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i + 0.5 - n / 2;
      const y = j + 0.5 - n / 2;
      const u = Math.hypot(x, y) / R0;
      const a = smooth(0.24, 0.3, u) * smooth(1, 0.96, u);
      if (a <= 0) continue;
      const v = 0.5 + (hash(i + 900, j) - 0.5) * 0.34 + (fbm(x * 0.45 + 40, y * 0.45) - 0.5) * 0.5 + (fbm(x * 0.05 + 9, y * 0.05 + 3) - 0.5) * 0.75 + Math.sin(u * 95 + fbm(x * 0.1, y * 0.1) * 5) * 0.06;
      // a few worn, darker patches big enough to follow round at shop size
      let wear = 0;
      for (let q = 0; q < 5; q++) {
        const pa = (q / 5) * TAU + hash(q, 32) * 0.8;
        const pu = (0.45 + hash(q, 31) * 0.4) * R0;
        const pr = 10 + hash(q, 33) * 6;
        wear = Math.max(wear, Math.exp(-(((x - Math.cos(pa) * pu) ** 2 + (y - Math.sin(pa) * pu) ** 2) / (pr * pr))));
      }
      const o = (j * n + i) * 4;
      d[o] = d[o + 1] = d[o + 2] = Math.round(255 * sat(v - 0.3 * wear));
      d[o + 3] = Math.round(255 * a);
    }
  }
  cg.putImageData(img, 0, 0);
  GRAIN.v = cv;
  return cv;
}

/** The ambient (all loop, under the beat): the wheel keeps turning and the fan keeps spraying. The stone's face carries
 *  its grit and a few worn patches round clockwise (down past the blade, the way the sparks are thrown), lit by the
 *  fan as they come round to it; the wet tread streams down past the bite; a live stream of sparks flies down the
 *  fan's paths, white at the bite, gold, then orange as they cool; and the bite's glow flickers as the stone takes
 *  the steel. Everything a whole number of times a loop. */
function sharpAmbient(k: CardLive): RareAmbient {
  const TURNS = 2;
  const R0 = WH.r;
  const fx = WH.x + WH.dx;
  const fy = WH.y + WH.dy;
  // the face's clip: the near disc, less the near leg and the bearing block (in front of it)
  const face = new Path2D();
  face.arc(WH.x, WH.y, R0 - 1.5, 0, TAU);
  const notLeg = new Path2D();
  notLeg.rect(0, 0, W, H);
  legPath(notLeg);
  const notBlock = new Path2D();
  notBlock.rect(0, 0, W, H);
  notBlock.roundRect(WH.x - 17, WH.y - 13, 32, 28, 4);
  // the tread's clip: the far disc, less the near disc and the blade
  const tread = new Path2D();
  tread.rect(WH.x, fy - R0, R0 + WH.dx, R0 * 2);
  const notNear = new Path2D();
  notNear.rect(0, 0, W, H);
  notNear.arc(WH.x, WH.y, R0 + 0.5, 0, TAU);
  const farDisc = new Path2D();
  farDisc.arc(fx, fy, R0 - 1, 0, TAU);
  const notBlade = new Path2D();
  notBlade.rect(0, 0, W, H);
  notBlade.ellipse(BL.x, BL.y, BL.r * BL.sx + 2, BL.r + 2, 0, 0, TAU);
  /** The fan's light on the face at (x, y), 0…1 or so. */
  const lit = (x: number, y: number): number => Math.min(1.2, fanLight(x, y, [0, 0, 1], 0)[0] * 3.2 + 0.05);
  // grains in the stone that catch the fan as they come round past the bite
  const grains = Array.from({ length: k.calm ? 10 : 28 }, (_, i) => ({ u: 0.4 + 0.56 * Math.sqrt(hash(i, 21)), a: hash(i, 22) * TAU, s: 0.8 + hash(i, 24) * 0.8 }));
  // the tread's wet streaks
  const streaks = Array.from({ length: k.calm ? 6 : 14 }, (_, i) => ({ a: hash(i, 41) * TAU, w: 0.1 + hash(i, 42) * 0.12, z: 0.15 + hash(i, 43) * 0.7 }));
  // the live sparks: each flies the fan's path from the bite several times a loop
  const sparks = Array.from({ length: k.calm ? 16 : 54 }, (_, i) => ({
    a: 0.62 + hash(i, 51) ** 0.9 * 0.85,
    v: 60 + hash(i, 52) ** 0.7 * 190,
    c: 7 + Math.floor(hash(i, 53) * 6),
    ph: hash(i, 54),
    len: 0.08 + hash(i, 55) * 0.08,
  }));
  return {
    draw(ctx, p, u) {
      const spin = TAU * TURNS * p;
      const beat = u >= 0 ? bump(u, 0.2) : 0;
      // the face: the stone's grain and its mottling going round with it (laid over the still's in overlay, so the
      // fan's light on it stays where it is), and a few bright grains glinting as they pass the bite
      ctx.save();
      ctx.clip(face);
      ctx.clip(notLeg, 'evenodd');
      ctx.clip(notBlock, 'evenodd');
      const tex = stoneGrain();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.55;
      ctx.translate(WH.x, WH.y);
      ctx.rotate(spin);
      ctx.drawImage(tex, -tex.width / 2, -tex.height / 2);
            ctx.restore();
      ctx.save();
      ctx.clip(face);
      ctx.clip(notLeg, 'evenodd');
      ctx.clip(notBlock, 'evenodd');
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const q of grains) {
        const a = q.a + spin;
        const r = q.u * R0;
        const x = WH.x + Math.cos(a) * r;
        const y = WH.y + Math.sin(a) * r;
        const l = lit(x, y);
        if (l < 0.25) continue;
        ctx.strokeStyle = rgba('#fff0c8', Math.min(0.8, (l - 0.25) * 0.9));
        ctx.lineWidth = q.s + 0.5;
        ctx.beginPath();
        ctx.arc(WH.x, WH.y, r, a - 6 / r, a);
        ctx.stroke();
      }
      ctx.restore();
      // the tread: wet streaks streaming down past the bite, bright where the fan lights them
      ctx.save();
      ctx.clip(farDisc);
      ctx.clip(tread);
      ctx.clip(notNear, 'evenodd');
      ctx.clip(notBlade, 'evenodd');
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const q of streaks) {
        const a = q.a + spin;
        // (a point on the tread: between the near rim and the far rim at depth z)
        const cx = WH.x + WH.dx * q.z;
        const cy = WH.y + WH.dy * q.z;
        const x = cx + Math.cos(a) * R0;
        const y = cy + Math.sin(a) * R0;
        const [fl] = fanLight(x, y, [Math.cos(a), Math.sin(a), 0.25], -10);
        const al = Math.min(0.85, fl * 5);
        if (al < 0.02) continue;
        ctx.strokeStyle = rgba('#fff0c8', al);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, R0, a - q.w, a);
        ctx.stroke();
      }
      ctx.restore();
      // the bite's glow flickering as the stone takes the steel
      const fl = 0.5 + 0.22 * Math.sin(TAU * 13 * p) + 0.16 * Math.sin(TAU * 29 * p + 1.3) + 0.12 * Math.sin(TAU * 47 * p + 0.4);
      glowFast(ctx, BITE[0], BITE[1], 60, '#ffc870', 0.22 * fl);
      glowFast(ctx, BITE[0] + 30, BITE[1] + 40, 120, '#ff9a30', 0.08 * fl);
      // the live sparks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const s of sparks) {
        const t = (s.c * p + s.ph) % 1;
        const [xa, ya] = sparkAt(s.a, s.v, Math.max(0, t - s.len));
        const [xb, yb] = sparkAt(s.a, s.v, t);
        const heat = 1 - t;
        const col = heat > 0.7 ? '#fffbe8' : heat > 0.45 ? '#ffe08a' : '#ffa040';
        // (born in the bite's glare, cooling out by the end of its flight)
        ctx.strokeStyle = rgba(col, Math.min(1, (0.5 + 0.5 * heat) * Math.min(1, t / 0.06) * Math.min(1, (1 - t) / 0.3) * (1 + 0.4 * beat)));
        ctx.lineWidth = 0.5 + heat * 1.1;
        ctx.beginPath();
        ctx.moveTo(xa, ya);
        ctx.lineTo(xb, yb);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

/** The beat's spark burst: fixed per spark, so every loop is the same. */
const BURST = Array.from({ length: 36 }, (_, i) => ({ a: 0.62 + hash(i, 1) * 0.85, v: 110 + hash(i, 2) * 160, d: hash(i, 3) * 0.25 }));

registerCardScene(
  SHARP_CARD,
  rareLive({
    loop: 5,
    at: 1.6,
    dur: 1.6,
    ambient: sharpAmbient,
    setup() {
      return {
        beat() {},
        draw(ctx, u) {
          // the fan flares as the blade is pressed in
          const f = flash(Math.max(0, u - 0.02), 0.5);
          const b = bump(u, 0.2);
          glowFast(ctx, BITE[0], BITE[1], 150, '#ffae3a', 0.55 * b + 0.3 * f);
          glowFast(ctx, BITE[0], BITE[1], 46, '#fff6dc', 0.7 * b);
          // a burst of sparks sprays further down the fan
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (const s of BURST) {
            const t = (u - s.d) / 0.7;
            if (t <= 0 || t >= 1) continue;
            const [xa, ya] = sparkAt(s.a, s.v, Math.max(0, t - 0.12));
            const [xb, yb] = sparkAt(s.a, s.v, t);
            ctx.strokeStyle = t < 0.4 ? '#fffbe8' : '#ffc060';
            ctx.globalAlpha = 0.9 * (1 - t);
            ctx.lineWidth = 2.2 * (1 - t) + 0.6;
            ctx.beginPath();
            ctx.moveTo(xa, ya);
            ctx.lineTo(xb, yb);
            ctx.stroke();
          }
          ctx.restore();
          // a glint runs round the blade's edge from the bite, over the top, to a star: sharp
          const g = Math.max(0, Math.min(1, (u - 0.25) / 0.55));
          if (g > 0 && g < 1) {
            const a = BITE_ON_BLADE + g * (Math.PI * 1.5 - BITE_ON_BLADE);
            const x = BL.x + Math.cos(a) * BL.r * BL.sx;
            const y = BL.y + Math.sin(a) * BL.r;
            glowFast(ctx, x, y, 22, '#fff6dc', 0.7);
            twinkle(ctx, x, y, 10 + 14 * bump(g, 0.8), 1, g * 2, '#ffffff');
          }
        },
      };
    },
  }),
);
