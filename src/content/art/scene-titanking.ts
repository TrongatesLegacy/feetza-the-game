// The Titans' Prison (the arena of KRONOS THE TITAN KING, the mini-boss of Tartarus when the Kratos hero peel is
// equipped, wave 88: src/game/nemesis.ts), redrawn with the location kit (src/art/scene). Below the Styx of Tartarus
// (scene-tartarus.ts) and the throne hall's chasm (scene-hades.ts): the deepest prison, where the Titans are chained.
//
// Built at a Titan's scale (Kronos's stone head, rising out of the lava in the fight, is some 1200 px across): a
// chasm of black columnar basalt a couple of hundred metres across, filled with a lake of lava. Its walls are cliffs
// of jointed prisms rising sheer out of the frame and lost in smoke and dark hundreds of metres up, great buttresses
// standing out of them lit red from the lake, overhanging at the top corners; there is no roof to see. Things a man's size give the scale: a stair cut into the left cliff, its
// steps a few pixels high, climbing in switchbacks out of the frame past doorways with a lamp burning in one, a bronze
// ring for a Titan set in the rock beside them, and two galleries of cell doors cut in the right cliff, chain rings
// beside them.
//
// Across the lake, some two hundred metres off and veiled in haze and smoke, the far wall, and leaning against it the
// prison's great dial, a colossal carved disc tilted over and half sunk in the lava (a stone ring of twelve moons,
// new at the top and full under the lava, lit red from below, a band of running waves, a bronze pin at its hub and one hand left, a sickle, the other snapped off; cracked right through,
// a piece of the ring fallen out), and before it, either side of it, a Titan sunk to the waist in the lava, as tall
// out of it as the broken column: a giant of cracked grey stone, his beard on his chest, two embers of eyes deep
// under his brow (one bows his head, the other lifts his face to the dark); one arm hauled up by a chain running up into the dark, the other hanging, chained by
// the wrist down into the lava. He's lit as the lava lights everything here: hot orange from below on every surface
// facing down, his front in shadow, a red rim where the lit smoke is behind him, the magma glowing in the cracks of
// his stone (most of them low down, where its heat is in him). Golden sand pours in two streams (stolen time) out of
// cracks in the overhangs into the lava, hissing and glittering where it lands.
// The lava is a molten lake under a cooling crust broken into drifting rafts and floes, wide rivers of bright lava
// between them, a glossy hot rim on every edge, slow flow lines on the open melt; the crust thicker far off, the melt
// brightest along our lip and where the sand falls. On the left a colossal fluted column stands broken in the lava,
// weathered and chipped, its top a ragged fracture, a bronze band round its foot and a drum fallen beside it; on the
// right a Titan's statue has toppled, all but its foot, still standing in its sandal on a carved plinth, broken off
// at the shin, pieces of the rest half sunk round the plinth. Talus of fallen blocks slopes into the lava at the
// cliffs' feet, and each cliff is broken by a tier of fanned, crooked columns over its lower colonnade. Our side is a ledge of basalt, the columns' hexagonal tops worn into a pavement, its lip hot where the lava
// laps it (the lip follows titanDevour.ts's RIDGE exactly: the Titan's head rises out of the lava behind it). The
// table is a slab of the same basalt, polished, its bronze rim in the key pattern of Tartarus.
//
// No chains near us or over the middle: Kronos's own chains (src/game/skyChains.ts) are the only ones that should
// read there. The only chains here bind the Titans, out to either side, iron and dark. Every emblem is our own (the
// moons, the waves, the sickle, the sandal's knot).
//
// Live, the heroes:
// - the sand: each stream a painted frame loop of falling grains, clumps and glints, fading in out of the dark and
//   frayed at its foot, a plume of gold dust and a hiss of hot light where it meets the lava, glints falling beside it;
// - the lava: crust domes swelling, splitting, bursting and crusting over again (a painted frame loop), its glow
//   breathing, hot currents drifting under the crust, heat haze over it (a painted frame loop), embers rising;
// - the smoke: two banks of it, lit red from below, drifting slowly across the chasm between us and the far wall;
// - the Titans: each breathing, slowly, his own way (his chest rising, the magma in his cracks brightening as he draws
//   breath), now and then heaving against his chain, which shudders and shakes dust and grit off out of the dark;
// and dust and pebbles shaken out of the dark by stomps, falling into the lava with a spit of light.
//
// It answers the fight (its beats, src/core/bosses/titanking.ts, heard through the scene's BossViews):
// - 'glass' (the hourglass flips): the dial's twelve moons glint gold and fade, the sand glitters;
// - 'devour' (x: the head rises): the lava surges and boils there, embers burst;
// - 'pullOn' when he starts hauling on his chains, 'crumbleStop' when it ends: the sand streams pour thick, dust
//   and stones rain out of the dark, and the Titans strain on their own chains with him, leaning, shuddering, the
//   magma in them burning brighter;
// - 'shieldRoar' (he's unchained and raises his shield): the whole lake flares and the Titans' cracks and eyes blaze.
// The listeners are removed on scene SHUTDOWN. On the stages page the biggest stomps play these cues instead.

import Phaser from 'phaser';
import { type Ctx, type R, TY, W, calmLanes, crevice, lightPool, polyPath, vfill, vignetteAll, within } from '../../art/scene/kit';
import type { SceneSpec } from '../../art/scene/layers';
import { grain, tableFalloff } from '../../art/scene/materials';
import { chips, crack, drift, lay, noiseMask, softly, streaks } from '../../art/scene/paint';
import { ZB, xAt, yAt, zFront } from '../../art/sceneKit';
import { hashStr, hexToNum, makeCanvas, mix, rgba, rng } from '../../art/util';
import { crand } from '../../systems/cosmeticRandom';
import { Loop, Parts, Rate, sheet } from '../../game/sceneAnim';
import { type KitLive, calm, flicker, registerKitScene } from '../../game/sceneLive';
import { ridgeAt } from '../../core/bosses/titanDevour';
import type { TitanBeat } from '../../core/bosses/titanking';
import type { BossViews } from '../../game/view/bosses';
import { BRZ, KEY_U, SLAB, rimBand } from './scene-tartarus';

type Pt = [number, number];
type Box = { x: number; y: number; w: number; h: number };
const P2 = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const boxOfPts = (pts: Pt[], pad = 4): Box => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.floor(Math.min(...xs) - pad);
  const y = Math.floor(Math.min(...ys) - pad);
  return { x, y, w: Math.ceil(Math.max(...xs) + pad - x), h: Math.ceil(Math.max(...ys) + pad - y) };
};
const line = (ctx: Ctx, a: Pt, b: Pt, col: string, w: number) => {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
};

// ——— the view ———
//
// Units of about three metres: X across, Y up from the lava, z away. The eye EH above the lava (a little above our
// ledge), the vanishing point in the middle at HZ. The lava's near edge (our ledge's lip) is at z 10, the far wall at
// ZF (some 190 m off), the side walls at ±XW. The walls rise out of the frame; there is no roof to see. (The table has
// the game's own perspective.)

const F = 1100;
const HZ = 400;
const EH = 2.5;
const XW = 21;
const ZF = 62;
const sx = (X: number, z: number) => 960 + (F * X) / z;
const sy = (Y: number, z: number) => HZ + (F * (EH - Y)) / z;
const P = (X: number, Y: number, z: number): Pt => [sx(X, z), sy(Y, z)];
/** Screen px per unit at depth z. */
const pz = (z: number) => F / z;
/** The lava's depth at screen y. */
const zAtY = (y: number) => (F * EH) / Math.max(1, y - HZ);
/** The lava's screen y at depth z. */
const lavaY = (z: number) => sy(0, z);

/** The lava's far shore: the side walls' feet, and the far wall's. */
const SHORE_FAR = lavaY(ZF);
/** Where the left wall meets the far wall (screen x). */
const CORNER = sx(-XW, ZF);
const shoreY = (x: number): number => {
  if (x < CORNER) return HZ + (EH / XW) * (960 - x);
  if (x > W - CORNER) return HZ + (EH / XW) * (x - 960);
  return SHORE_FAR + Math.sin(x * 0.031) * 1;
};
/** The pit's near edge: our ledge's lip (the Titan's head is clipped here: titanDevour.ts). */
const lipY = (x: number) => ridgeAt(Math.max(0, Math.min(W, x))) - 3;

/** The layout the live layer relies on. */
export const TK = {
  front: 1040,
  /** The dial cut in the far wall: its centre and radius (screen px), half sunk in the lava. */
  dial: { x: 960, y: 452, r: 214 },
  /** The sand streams: X and z where they pour into the lava (out of cracks in the overhangs above), and how thick (units). */
  sand: [
    { X: -13.4, z: 20.5, w: 0.34 },
    { X: 13.6, z: 20.5, w: 0.34 },
  ],
  /** The Titans chained before the far wall either side of the dial, sunk to the waist in the lava: X, z, size, how
   * far they lean, and a little variety in their poses (0…1). */
  titans: [
    { X: -12.7, z: 50, s: 1.18, lean: -0.03, vr: 0 },
    { X: 12.6, z: 52, s: 1.16, lean: 0.03, vr: 1 },
  ],
};
/** The lip of the overhanging cliffs at the top corners (screen y at screen x, 0 where they end). */
const overhangY = (x: number): number => {
  const d = Math.min(x, W - x);
  const t = Math.min(1, d / 640);
  return Math.max(0, 150 * (1 - t) ** 1.6 - 14 * t + Math.sin(d * 0.07) * 4);
};
/** Each sand stream on screen: x, its top (a crack in the overhang above), its foot (the lava), its width, scale. */
const STREAMS = TK.sand.map((s) => {
  const [x] = P(s.X, 0, s.z);
  return { x, top: overhangY(x) - 6, bot: lavaY(s.z), w: s.w * pz(s.z), k: pz(s.z) / pz(20) };
});

// ——— colours and light ———

const BAS = { deep: '#060408', body: '#141018', mid: '#221c28', lit: '#3a3244', cool: '#525a78' };
const GOLD = { deep: '#6a4410', body: '#d8a040', lit: '#ffe08a', white: '#fff8e0' };
/** The chasm's air at height Y: smoke lit red low over the lava, grey-blue haze higher up. */
const hazeAt = (Y: number) => mix('#4a1a14', '#2a2a38', clamp01(Y / 16));

/** Basalt at height Y facing the pit by `pit` (0…1) and the faint key by `key`: the lava's light rising from below,
 * strongest at its foot, the dark high up. */
function basaltAt(Y: number, pit: number, key: number, tone = 0): string {
  const up = pit * (0.06 + 0.94 * Math.exp(-Math.max(0, Y) / 4));
  let c = mix('#0c0a0e', '#2a2530', clamp01(key * 0.9 + tone * 0.3));
  c = mix(c, BAS.cool, key * 0.14);
  c = mix(c, '#4a1a12', clamp01(up * 1.25));
  c = mix(c, '#b04626', clamp01(up - 0.5) * 0.9);
  c = mix(c, BAS.deep, clamp01((Y - 5) / 18) * 0.85);
  return c;
}

// ——— basalt prisms ———

interface Prism {
  X: number;
  z: number;
  Y0: number;
  Y1: number;
  /** Corners: angle and radius. */
  verts: [number, number][];
  /** Where its joints cross it (Y). */
  joints: number[];
  tone: number;
  seed: number;
}

function makePrism(r: R, X: number, z: number, rad: number, Y0: number, Y1: number, jStep = 1.1, hexRot?: number): Prism {
  const n = hexRot !== undefined ? 6 : 5 + Math.floor(r() * 3);
  const rot = hexRot ?? r() * P2;
  const jit = hexRot !== undefined ? 0.12 : 0.35;
  const verts: [number, number][] = Array.from({ length: n }, (_, i) => [rot + ((i + (r() - 0.5) * jit) / n) * P2, rad * (hexRot !== undefined ? 0.96 + r() * 0.06 : 0.86 + r() * 0.22)]);
  const joints: number[] = [];
  for (let y = Y0 + jStep * (0.3 + r() * 0.7); y < Y1 - 0.05; y += jStep * (0.5 + r() * 0.9)) joints.push(y);
  return { X, z, Y0, Y1, verts, joints, tone: r(), seed: Math.floor(r() * 1e6) };
}

const cornerW = (p: Prism, i: number): Pt => {
  const [a, rr] = p.verts[((i % p.verts.length) + p.verts.length) % p.verts.length];
  return [p.X + Math.cos(a) * rr, p.z + Math.sin(a) * rr];
};
const cornerS = (p: Prism, i: number, Y: number): Pt => {
  const [X, z] = cornerW(p, i);
  return P(X, Y, z);
};

interface Face {
  i: number;
  nx: number;
  nz: number;
  mx: number;
  mz: number;
  d: number;
}

/** The side faces of a prism turned to us, back to front. */
function facesOf(p: Prism): Face[] {
  const out: Face[] = [];
  const n = p.verts.length;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = cornerW(p, i);
    const [x1, z1] = cornerW(p, i + 1);
    let nx = z1 - z0;
    let nz = -(x1 - x0);
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl;
    nz /= nl;
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    if (nx * (mx - p.X) + nz * (mz - p.z) < 0) {
      nx = -nx;
      nz = -nz;
    }
    if (nx * -mx + nz * -mz > 0) out.push({ i, nx, nz, mx, mz, d: Math.hypot(mx, mz) });
  }
  return out.sort((a, b) => b.d - a.d);
}

/** How much a face looks towards the pit's middle (the lava's light). */
const pitFacing = (f: Face) => {
  const dx = 0 - f.mx;
  const dz = 32 - f.mz;
  const l = Math.hypot(dx, dz) || 1;
  return clamp01(0.12 + 0.88 * clamp01((f.nx * dx + f.nz * dz) / l) ** 1.3);
};
const keyFacing = (f: Face) => clamp01(-f.nx * 0.7 - f.nz * 0.35);

/** A basalt prism: its faces lit from below by the lava (a gradient up each face), its joints across it with a lit
 * lower lip, striations down it, its arrises catching the light; its top (when below our eye) or its underside (above
 * it) as asked. */
function prism(ctx: Ctx, p: Prism, o: { heat?: number; top?: boolean; under?: number; air?: number; detail?: number } = {}): void {
  const heat = o.heat ?? 1;
  const air = o.air ?? 0;
  const det = o.detail ?? 1;
  const faces = facesOf(p);
  const k = pz(p.z);
  const fcol: number[] = [];
  for (const f of faces) {
    const quad: Pt[] = [cornerS(p, f.i, p.Y0), cornerS(p, f.i + 1, p.Y0), cornerS(p, f.i + 1, p.Y1), cornerS(p, f.i, p.Y1)];
    const path = polyPath(quad);
    const pit = pitFacing(f) * heat;
    const key = keyFacing(f);
    fcol.push(pit * 0.6 + key);
    const yTop = (quad[2][1] + quad[3][1]) / 2;
    const yBot = (quad[0][1] + quad[1][1]) / 2;
    const g = ctx.createLinearGradient(0, yTop, 0, yBot);
    for (const t of [0, 0.3, 0.6, 0.85, 1]) {
      const Y = p.Y1 + (p.Y0 - p.Y1) * t;
      g.addColorStop(t, mix(basaltAt(Y, pit, key, p.tone), hazeAt(Y), air));
    }
    ctx.fillStyle = g;
    path(ctx);
    ctx.fill();
    if (det > 0 && k > 9) {
      within(ctx, path, () => {
        const fb = boxOfPts(quad, 1);
        // striations: faint cooling lines down the face
        const ns = Math.max(1, Math.round((fb.w / 14) * det));
        for (let s = 0; s < ns; s++) {
          const t = (s + 0.5 + ((p.seed * (s + 3)) % 7) / 14 - 0.25) / ns;
          const a = [quad[0][0] + (quad[1][0] - quad[0][0]) * t, quad[0][1] + (quad[1][1] - quad[0][1]) * t] as Pt;
          const b = [quad[3][0] + (quad[2][0] - quad[3][0]) * t, quad[3][1] + (quad[2][1] - quad[3][1]) * t] as Pt;
          line(ctx, a, b, s % 2 ? 'rgba(0,0,0,0.16)' : rgba('#a08890', 0.035 + key * 0.05), 1);
        }
        // the joints: a dark gap, the lip under it lit from the lava below
        for (const Y of p.joints) {
          const a0 = cornerS(p, f.i, Y);
          const a1 = cornerS(p, f.i + 1, Y);
          line(ctx, a0, a1, 'rgba(2,1,3,0.75)', Math.max(1, k * 0.012));
          const up = pit * Math.exp(-Math.max(0, Y) / 6);
          line(ctx, [a0[0], a0[1] - Math.max(1.2, k * 0.012)], [a1[0], a1[1] - Math.max(1.2, k * 0.012)], rgba(mix('#8a7a88', '#ff7a3a', clamp01(up * 1.6)), 0.06 + up * 0.35 + key * 0.06), 1);
        }
      });
    }
    ctx.strokeStyle = 'rgba(2,1,3,0.8)';
    ctx.lineWidth = Math.max(0.6, Math.min(1.4, k * 0.012));
    path(ctx);
    ctx.stroke();
  }
  // the arrises where a lit face turns into a darker one
  for (let q = 1; q < faces.length; q++) {
    const a = faces[q - 1];
    const b = faces[q];
    const n = p.verts.length;
    const shared = (a.i + 1) % n === b.i ? b.i : (b.i + 1) % n === a.i ? a.i : -1;
    if (shared < 0) continue;
    const y0 = Math.max(p.Y0, 0);
    const g0 = cornerS(p, shared, y0);
    const g1 = cornerS(p, shared, Math.min(p.Y1, 40));
    const g = ctx.createLinearGradient(0, g1[1], 0, g0[1]);
    const lit = Math.abs(fcol[q] - fcol[q - 1]);
    g.addColorStop(0, 'rgba(255,120,60,0)');
    g.addColorStop(0.6, rgba('#ff8a4a', 0.04 + lit * 0.12));
    g.addColorStop(1, rgba('#ffa060', 0.12 + lit * 0.3 * heat));
    line(ctx, g0, g1, '#000', 0);
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(0.8, k * 0.012);
    ctx.beginPath();
    ctx.moveTo(g0[0], g0[1]);
    ctx.lineTo(g1[0], g1[1]);
    ctx.stroke();
  }
  const n = p.verts.length;
  if (o.top && p.Y1 < EH - 0.05) {
    // its top, seen from above: worn, the far edge hot with the lava's glow beyond, ash and grit in it
    const top = Array.from({ length: n }, (_, i) => cornerS(p, i, p.Y1));
    const tp = polyPath(top);
    const tb = boxOfPts(top, 1);
    const up = Math.exp(-Math.max(0, p.Y1) / 4) * heat;
    ctx.fillStyle = mix(mix('#3e3440', '#5e4e56', p.tone), '#7a3a26', clamp01(up * 0.45));
    tp(ctx);
    ctx.fill();
    within(ctx, tp, () => {
      const g = ctx.createLinearGradient(0, tb.y, 0, tb.y + tb.h);
      g.addColorStop(0, rgba('#ff6a2a', 0.22 + up * 0.25));
      g.addColorStop(0.55, 'rgba(255,100,40,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(tb.x, tb.y, tb.w, tb.h);
      if (k > 20) lay(ctx, noiseMask(3, p.seed % 97, { cover: 0.42, soft: 0.35, col: '#9a8a90', w: 14, h: 14 }), tb, 0.4);
    });
    ctx.strokeStyle = 'rgba(2,1,3,0.9)';
    ctx.lineWidth = Math.max(0.6, Math.min(1.3, k * 0.012));
    tp(ctx);
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const a = top[i];
      const b = top[(i + 1) % n];
      const back = (a[1] + b[1]) / 2 < sy(p.Y1, p.z);
      line(ctx, [a[0], a[1] + (back ? 0.6 : -0.6)], [b[0], b[1] + (back ? 0.6 : -0.6)], back ? rgba('#ff7a3a', 0.25 + up * 0.35) : rgba('#c8b8c8', 0.1), 1);
    }
  }
  if (o.under !== undefined && p.Y0 > EH + 0.05) {
    // its broken underside, seen from below: lit by the lava
    const und = Array.from({ length: n }, (_, i) => cornerS(p, i, p.Y0));
    const up = polyPath(und);
    const ub = boxOfPts(und, 1);
    const u = o.under;
    ctx.fillStyle = mix(mix('#140a0c', '#22100e', p.tone), '#8a3018', clamp01(u));
    up(ctx);
    ctx.fill();
    within(ctx, up, () => {
      const g = ctx.createLinearGradient(0, ub.y, 0, ub.y + ub.h);
      g.addColorStop(0, 'rgba(0,0,0,0.4)');
      g.addColorStop(1, rgba('#ff8a4a', 0.04 + u * 0.18));
      ctx.fillStyle = g;
      ctx.fillRect(ub.x, ub.y, ub.w, ub.h);
      if (k > 60) {
        // a rough broken face: a pit or two and a crack
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(ub.x + ub.w * (0.3 + (p.seed % 5) * 0.1), ub.y + ub.h * 0.5, ub.w * 0.15, ub.h * 0.22, 0, 0, P2);
        ctx.fill();
      }
    });
    ctx.strokeStyle = 'rgba(2,1,3,0.85)';
    ctx.lineWidth = Math.max(0.6, Math.min(1.3, k * 0.012));
    up(ctx);
    ctx.stroke();
    // its near rim catches the glow
    let lo = 0;
    for (let i = 1; i < n; i++) if (und[i][1] > und[lo][1]) lo = i;
    line(ctx, und[(lo + n - 1) % n], und[lo], rgba('#ff9a5a', 0.2 + u * 0.3), 1);
    line(ctx, und[lo], und[(lo + 1) % n], rgba('#ff9a5a', 0.2 + u * 0.3), 1);
  }
}


// ——— the dial ———

const hourA = (h: number) => (h / 12) * P2 - Math.PI / 2;

/** One moon of the dial's ring: phase k of 12 (0 new, 6 full), q px across, in a carved roundel. */
function moon(ctx: Ctx, x: number, y: number, q: number, k: number, worn: number, glint = false): void {
  ctx.save();
  ctx.translate(x, y);
  if (!glint) {
    // the roundel cut into the ring: in shadow, its lower lip lit from below, its upper inside lit
    ctx.fillStyle = 'rgba(4,2,4,0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, q * 1.25, 0, P2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,110,60,0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, q * 1.25, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(180,160,170,0.08)';
    ctx.beginPath();
    ctx.arc(0, 0, q * 1.32, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  const c = Math.cos((k / 12) * P2);
  if (k % 12 === 0) {
    // the new moon: an empty ring
    ctx.strokeStyle = glint ? rgba(GOLD.lit, 0.9) : 'rgba(120,90,90,0.35)';
    ctx.lineWidth = glint ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, q * 0.85, 0, P2);
    ctx.stroke();
  } else {
    if (k > 6) ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.arc(0, 0, q, -Math.PI / 2, Math.PI / 2);
    const rx = q * Math.abs(c);
    if (c > 0) ctx.ellipse(0, 0, Math.max(0.01, rx), q, 0, Math.PI / 2, -Math.PI / 2, true);
    else ctx.ellipse(0, 0, Math.max(0.01, rx), q, 0, Math.PI / 2, (Math.PI * 3) / 2, false);
    ctx.closePath();
    if (glint) {
      ctx.fillStyle = rgba(GOLD.lit, 0.85);
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(0, -q, 0, q);
      g.addColorStop(0, '#2a2028');
      g.addColorStop(0.6, '#3a2a2c');
      g.addColorStop(1, '#7a3220');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(2,1,3,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
  if (worn > 0 && !glint) {
    // worn away: a pitted patch eaten out of it
    ctx.fillStyle = rgba('#1a1418', worn);
    ctx.beginPath();
    ctx.ellipse(x + q * 0.3, y - q * 0.2, q * 0.7, q * 0.5, 0.6, 0, P2);
    ctx.fill();
  }
}

/** The dial's carving (shared by the dial and its live glint): the ring's moons, the wave band, the hand. */
function dialPath(): (c: Ctx) => void {
  const { x, y, r } = TK.dial;
  return (c) => {
    c.beginPath();
    c.arc(x, y, r, 0, P2);
  };
}

function dial(ctx: Ctx, r: R): void {
  const { x, y, r: R0 } = TK.dial;
  // a colossal disc of carved stone, half sunk, tilted over and leaning back against the wall: its shadow thrown up
  // the wall by the lava's light, then its thickness, then its face
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.09);
  ctx.scale(1, 0.9);
  ctx.translate(-x, -y);
  softly(ctx, { x: x - R0 - 80, y: y - R0 - 100, w: R0 * 2 + 160, h: R0 + 120 }, (q) => {
    q.fillStyle = 'rgba(2,1,3,0.6)';
    q.beginPath();
    q.arc(x + 18, y - 30, R0 + 8, Math.PI, 0);
    q.fill();
  }, 0.25);
  for (let i = 16; i > 0; i -= 2) {
    ctx.fillStyle = mix('#0e0a0c', '#3a1a14', clamp01(1 - i / 16) * 0.4);
    ctx.beginPath();
    ctx.arc(x - i * 0.5, y - i, R0, 0, P2);
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#a87a70', 0.12);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x - 8, y - 16, R0, Math.PI * 1.05, Math.PI * 1.75);
  ctx.stroke();
  const disc = dialPath();
  // the recess: cut flat across the columns, smoother and a shade paler, the columns' seams still in it
  ctx.save();
  within(ctx, disc, () => {
    const g = ctx.createLinearGradient(0, y - R0, 0, y + R0);
    g.addColorStop(0, '#0a070b');
    g.addColorStop(0.45, '#1c161c');
    g.addColorStop(0.8, '#3a1a16');
    g.addColorStop(1, '#5a2214');
    ctx.fillStyle = g;
    ctx.fillRect(x - R0, y - R0, R0 * 2, R0 * 2);
    lay(ctx, drift('#2a2026', '#08060a', 5, 233, 96, 96), { x: x - R0, y: y - R0, w: R0 * 2, h: R0 * 2 }, 0.5);
    for (const p of FAR_COLS) {
      const [cx] = cornerS(p, 0, 2);
      if (Math.abs(cx - x) > R0) continue;
      const xx = sx(p.X + 0.9, p.z);
      line(ctx, [xx, y - R0], [xx, y + R0], 'rgba(0,0,0,0.25)', 1.2);
    }
    grain(ctx, { x: x - R0, y: y - R0, w: R0 * 2, h: R0 * 2 }, 'stone', 0.25, 1.2);
    // the rim's shadow along the bottom inside (the light comes from below), and the top inside wall of the cut lit
    ctx.strokeStyle = 'rgba(2,1,2,0.55)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(x, y + 6, R0, Math.PI * 0.05, Math.PI * 0.95);
    ctx.stroke();
  });
  ctx.lineWidth = 7;
  ctx.strokeStyle = rgba('#ff7a3a', 0.12);
  ctx.beginPath();
  ctx.arc(x, y, R0 - 3, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(2,1,3,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, R0, 0, P2);
  ctx.stroke();
  // the outer edge of the cut catches the lava's light along its lower half
  ctx.strokeStyle = rgba('#ff8a4a', 0.28);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, R0 + 2, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();

  // the raised ring of the moons
  const r1 = R0 - 14;
  const r2 = R0 - 66;
  ctx.beginPath();
  ctx.arc(x, y, r1, 0, P2);
  ctx.arc(x, y, r2, 0, P2, true);
  const gr = ctx.createLinearGradient(0, y - r1, 0, y + r1);
  gr.addColorStop(0, '#221c22');
  gr.addColorStop(0.5, '#3a2e32');
  gr.addColorStop(0.85, '#7a3420');
  gr.addColorStop(1, '#a8441e');
  ctx.fillStyle = gr;
  ctx.fill('evenodd');
  ctx.strokeStyle = 'rgba(2,1,3,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r1, 0, P2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r2, 0, P2);
  ctx.stroke();
  // its lit lower edges (the light from below), the inner one's top
  ctx.strokeStyle = rgba('#ff7a3a', 0.22);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r1 - 2, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r2 + 2, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  // the ticks between the moons, worn
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) continue;
    const a = (i / 60) * P2 - Math.PI / 2;
    if (r() < 0.25) continue;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    line(ctx, [x + ca * (r1 - 6), y + sa * (r1 - 6)], [x + ca * (r1 - 16), y + sa * (r1 - 16)], 'rgba(3,1,3,0.6)', 2.2);
  }
  // the twelve moons, new at the top, full at the bottom
  const rm = (r1 + r2) / 2 + 4;
  for (let h = 0; h < 12; h++) {
    const a = hourA(h);
    moon(ctx, x + Math.cos(a) * rm, y + Math.sin(a) * rm, 18, h, r() < 0.3 ? 0.4 + r() * 0.4 : 0);
  }
  // the band of running waves inside it
  const rw = r2 - 26;
  const wave = (dy: number, col: string, wd: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = wd;
    ctx.beginPath();
    for (let i = 0; i <= 720; i++) {
      const t = (i / 720) * P2;
      const ph = t * 24;
      const rr = rw + Math.sin(ph) * 8 + Math.sin(ph * 2 + 1) * 2.5;
      const px = x + Math.cos(t) * rr;
      const py = y + Math.sin(t) * rr + dy;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  };
  wave(0, 'rgba(3,1,3,0.55)', 3);
  wave(-1.6, 'rgba(255,120,70,0.1)', 1);
  for (const rr of [rw - 14, rw + 14]) {
    ctx.strokeStyle = 'rgba(3,1,3,0.5)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, P2);
    ctx.stroke();
  }
  // the hub, a tarnished bronze pin through it
  const hub = (rad: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, P2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(2,1,3,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  hub(40, '#1e1820');
  ctx.strokeStyle = rgba('#ff7a3a', 0.2);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 39, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  // the sickle: the one hand left, pointing to the eleventh moon, cracked across its blade
  const ha = hourA(10.6);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ha);
  const L = r2 - 6;
  const sickle = (c: Ctx) => {
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(L * 0.42, -8);
    // the blade's back, curving round to the point
    c.bezierCurveTo(L * 0.62, -10, L * 0.98, -30, L * 0.96, -82);
    // its edge, back down inside the curve
    c.bezierCurveTo(L * 0.88, -44, L * 0.66, -16, L * 0.44, 9);
    c.lineTo(0, 9);
    c.closePath();
  };
  // (its shadow thrown up the dial by the light below)
  ctx.save();
  ctx.translate(-2, -7);
  ctx.fillStyle = 'rgba(2,1,3,0.45)';
  sickle(ctx);
  ctx.fill();
  ctx.restore();
  const gs = ctx.createLinearGradient(0, -60, 0, 12);
  gs.addColorStop(0, '#1a1418');
  gs.addColorStop(0.6, '#2e2428');
  gs.addColorStop(1, '#5a2818');
  ctx.fillStyle = gs;
  sickle(ctx);
  ctx.fill();
  ctx.strokeStyle = 'rgba(2,1,3,0.8)';
  ctx.lineWidth = 2;
  sickle(ctx);
  ctx.stroke();
  // its edge bevelled, a thin line of old gilding left in it
  ctx.strokeStyle = rgba(GOLD.body, 0.22);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(L * 0.46, 6);
  ctx.bezierCurveTo(L * 0.66, -13, L * 0.86, -40, L * 0.94, -76);
  ctx.stroke();
  line(ctx, [L * 0.72, -36], [L * 0.8, -6], 'rgba(2,1,3,0.85)', 2.4);
  ctx.restore();
  // the other hand: snapped off short
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(hourA(4.2));
  ctx.fillStyle = '#2a2026';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(56, -9);
  ctx.lineTo(62, -3);
  ctx.lineTo(57, 2);
  ctx.lineTo(64, 9);
  ctx.lineTo(0, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(2,1,3,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  line(ctx, [2, 10], [60, 8], rgba('#ff7a3a', 0.25), 1.4);
  ctx.restore();
  hub(17, '#3a2a1e');
  ctx.fillStyle = mix(BRZ.shade, BRZ.green, 0.45);
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, P2);
  ctx.fill();
  ctx.fillStyle = rgba('#ff9a5a', 0.35);
  ctx.beginPath();
  ctx.arc(x + 1, y + 4, 6, 0, Math.PI);
  ctx.fill();

  // the great crack right through it, and the piece of the ring that has fallen out
  const cr: Pt[] = [[x + R0 * 0.56, y - R0 * 0.86], [x + R0 * 0.4, y - R0 * 0.55], [x + R0 * 0.3, y - R0 * 0.42], [x + R0 * 0.12, y - R0 * 0.2], [x + R0 * 0.04, y - 18], [x - 30, y + 26], [x - R0 * 0.28, y + R0 * 0.3], [x - R0 * 0.36, y + R0 * 0.52], [x - R0 * 0.52, y + R0 * 0.72]];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [w, col] of [[9, 'rgba(2,1,2,0.9)'], [3.2, 'rgba(0,0,0,0.95)']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    cr.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ff8a4a', 0.2);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  cr.forEach(([px, py], i) => (i ? ctx.lineTo(px + 3, py + 4) : ctx.moveTo(px + 3, py + 4)));
  ctx.stroke();
  for (const [i, ang, len] of [[2, -0.2, 70], [4, 2.4, 50], [6, 3.6, 60], [1, 0.9, 40]] as const) crack(ctx, r, cr[i][0], cr[i][1], ang, len, { w: 2, a: 0.7, col: '#020102', lip: '#ff7a3a' });
  const ch: Pt[] = [];
  for (let a = -0.42; a <= 0.1; a += 0.04) ch.push([x + Math.cos(a) * (R0 + 4 + Math.sin(a * 37) * 5), y + Math.sin(a) * (R0 + 4 + Math.sin(a * 37) * 5)]);
  ch.push([x + Math.cos(0.08) * (r2 - 2), y + Math.sin(0.08) * (r2 - 2)], [x + Math.cos(-0.12) * (r2 + 12), y + Math.sin(-0.12) * (r2 + 12)], [x + Math.cos(-0.3) * (r2 - 4), y + Math.sin(-0.3) * (r2 - 4)], [x + Math.cos(-0.42) * (r2 + 20), y + Math.sin(-0.42) * (r2 + 20)]);
  const chp = polyPath(ch);
  ctx.fillStyle = '#050306';
  chp(ctx);
  ctx.fill();
  within(ctx, chp, () => {
    const bb = boxOfPts(ch, 2);
    vfill(ctx, bb.x, bb.y, bb.w, bb.h, [[0, 'rgba(0,0,0,0)'], [1, rgba('#5a1a10', 0.6)]]);
  });
  ctx.strokeStyle = rgba('#ff8a4a', 0.3);
  ctx.lineWidth = 1.4;
  chp(ctx);
  ctx.stroke();
  // grime: soot run down from the roof over it, darker towards its top
  for (let i = 0; i < 12; i++) streaks(ctx, r, x - R0 + r() * R0 * 2, y - R0 + r() * 40, 10 + r() * 30, 80 + r() * 160, '#020102', 0.14, 3);
  within(ctx, disc, () => {
    vfill(ctx, x - R0 - 10, y - R0 - 10, R0 * 2 + 20, R0, [[0, 'rgba(3,1,3,0.35)'], [1, 'rgba(3,1,3,0)']]);
    // the lava's red climbing its face from below, strongest on the moons near the lava
    ctx.globalCompositeOperation = 'lighter';
    vfill(ctx, x - R0, y - R0 * 0.5, R0 * 2, R0 * 1.5, [[0, 'rgba(255,90,40,0)'], [1, 'rgba(255,90,40,0.38)']]);
    ctx.globalCompositeOperation = 'source-over';
    lay(ctx, noiseMask(5, 233, { cover: 0.4, soft: 0.4, col: '#040204', w: 40, h: 40 }), { x: x - R0, y: y - R0, w: R0 * 2, h: R0 * 2 }, 0.35);
  });
  ctx.restore();
}

/** The dial's moons and the sickle's gilding in gold (live only: the live layer flashes it when the hourglass
 * flips). */
function dialGlint(ctx: Ctx): void {
  const { x, y, r: R0 } = TK.dial;
  // (the same tilt as the dial)
  ctx.translate(x, y);
  ctx.rotate(-0.09);
  ctx.scale(1, 0.9);
  ctx.translate(-x, -y);
  const rm = (R0 - 14 + R0 - 66) / 2 + 4;
  for (let h = 0; h < 12; h++) {
    const a = hourA(h);
    const mx = x + Math.cos(a) * rm;
    const my = y + Math.sin(a) * rm;
    // (the lowest moons are under the lava's shore)
    if (my > SHORE_FAR - 16) continue;
    const g = ctx.createRadialGradient(mx, my, 0, mx, my, 34);
    g.addColorStop(0, rgba(GOLD.lit, 0.4));
    g.addColorStop(1, rgba(GOLD.body, 0));
    ctx.fillStyle = g;
    ctx.fillRect(mx - 34, my - 34, 68, 68);
    moon(ctx, mx, my, 15, h, 0, true);
  }
  ctx.strokeStyle = rgba(GOLD.lit, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, R0 - 14, Math.PI * 1.02, Math.PI * 1.98);
  ctx.stroke();
}




// ——— the far wall ———

const FAR_COLS: Prism[] = (() => {
  const r = rng(hashStr('tk:far'));
  const out: Prism[] = [];
  for (let X = -XW - 1.2; X < XW + 1.5; X += 1.6 + r() * 0.35) {
    const z = ZF + 0.6 + (r() - 0.5) * 0.8;
    out.push(makePrism(r, X, z, 0.9 + r() * 0.1, -1, 48, 3));
  }
  return out.sort((a, b) => b.z - a.z);
})();

export const FAR_BOX: Box = { x: Math.floor(CORNER - 60), y: 0, w: Math.ceil(W - 2 * CORNER + 120), h: Math.ceil(SHORE_FAR + 12) };

function farWall(ctx: Ctx, r: R): void {
  const b = FAR_BOX;
  ctx.fillStyle = '#0a0709';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  for (const p of FAR_COLS) prism(ctx, p, { heat: 0.9, air: 0.42, detail: 0.7 });
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
  grain(ctx, b, 'stone', 0.2, 1.3);
  lay(ctx, noiseMask(6, 211, { cover: 0.45, soft: 0.45, col: '#040205', w: 80, h: 60 }), b, 0.4);
  for (let i = 0; i < 30; i++) streaks(ctx, r, b.x + r() * b.w, 60 + r() * 200, 8 + r() * 20, 60 + r() * 160, '#030103', 0.16, 3);
  // up into the dark: the wall lost in smoke hundreds of metres up; down at its foot, the lava's light and smoke
  vfill(ctx, b.x, 0, b.w, b.h, [[0, 'rgba(3,2,4,0.97)'], [0.22, 'rgba(4,3,6,0.75)'], [0.48, rgba('#1a1620', 0.3)], [0.8, rgba('#4a1a14', 0.2)], [1, rgba('#8a2a16', 0.45)]]);
  ctx.restore();
}

// ——— the Titans, chained before the far wall ———
//
// Each Titan is modelled rather than drawn: a simple rig of parts (ellipsoids for the masses of his trunk, chest,
// shoulders and head, tapered limbs for his arms) blended into one continuous form as a height field, then shaded
// pixel by pixel under the place's lights: the lava's glow from below and in front (hot and orange near it, fading up
// his body), the cool of the smoke from above, a red rim where the lit smoke is behind him, occlusion in the creases
// between his muscles. His flesh is the same stone as the head that rises in the fight: grey basalt, mottled, split
// by fissures with the magma's light in them (most of them low down, where the lava's heat is in him). One arm is
// hauled up by a chain running up into the dark, the other hangs, chained down into the lava; his head is bowed on
// his chest, his beard on it, two embers of eyes under his brow. Painted once and kept: the still and the live bake
// share it. (u across his body, his outer side +; v up from the lava; w towards us; all in his own units.)

type Part = {
  /** An ellipsoid (centre u, v, w; radii rx, ry across and rz deep; turned by a), or a tapered limb from (u, v, w) to
   * limb's (u1, v1, w1), its radius rx to r1. */
  u: number;
  v: number;
  w: number;
  rx: number;
  ry: number;
  rz: number;
  a: number;
  limb?: { u1: number; v1: number; w1: number; r1: number };
  /** How softly it blends into what it joins (units). */
  b: number;
  hair?: boolean;
};

const E = (u: number, v: number, w: number, rx: number, ry: number, rz: number, a = 0, b = 0.5): Part => ({ u, v, w, rx, ry, rz, a, b });
const LIMB = (u: number, v: number, w: number, u1: number, v1: number, w1: number, r0: number, r1: number, b = 0.35): Part => ({ u, v, w, rx: r0, ry: r0, rz: r0, a: 0, b, limb: { u1, v1, w1, r1 } });

/** A Titan's rig, and the points of it his chains, shackles and face hang on. vr (0…1) sets him apart from the
 * other: 0 bows his head on his chest, his raised arm hauled out wide; 1 lifts his head (his face to the dark his
 * chain runs up into, his beard longer), his shoulder heaved higher, his raised arm drawn in more steeply. */
interface Rig {
  parts: Part[];
  /** His face's middle (u) and his eyes' height (v). */
  head: number;
  eyeV: number;
  elbowUp: Pt;
  wristUp: Pt;
  elbowDown: Pt;
  wristDown: Pt;
}
function titanRig(vr: number): Rig {
  const hu = -0.5 - vr * 0.25;
  const lift = vr * 0.65;
  const sh = vr * 0.3;
  const elbowUp: Pt = [7.55 - vr * 0.2, 10.9 + vr * 0.55];
  const wristUp: Pt = [7.2 - vr * 0.1, 13.1 + vr * 0.5];
  const elbowDown: Pt = [-6.75, 4.75];
  const wristDown: Pt = [-7.2, 1.5];
  const hair = (p: Part): Part => ({ ...p, hair: true });
  const parts: Part[] = [
    // his trunk: the narrow waist, belly, the obliques over his hips, the deep ribcage
    E(0, 0.2, 0.3, 2.6, 2.2, 1.9),
    E(0.05, 2.6, 0.9, 2.4, 2.2, 1.7, 0, 0.45),
    E(-2.2, 2.3, 0.5, 1.0, 2.1, 1.2, 0.18, 0.4),
    E(2.25, 2.4, 0.5, 1.0, 2.1, 1.2, -0.18, 0.4),
    E(0.15, 6.0, 0.7, 3.9, 2.9, 2.3, 0.04),
    // the muscles of his belly, in their rows (sunk into it, so only their swell shows)
    E(-0.76, 4.05, 1.75, 0.76, 0.68, 0.95, 0, 0.3),
    E(0.76, 4.05, 1.75, 0.76, 0.68, 0.95, 0, 0.3),
    E(-0.73, 2.75, 1.7, 0.74, 0.66, 0.95, 0, 0.3),
    E(0.73, 2.75, 1.7, 0.74, 0.66, 0.95, 0, 0.3),
    E(-0.7, 1.45, 1.6, 0.72, 0.7, 0.9, 0, 0.3),
    E(0.7, 1.45, 1.6, 0.72, 0.7, 0.9, 0, 0.3),
    // his back's great muscles flaring out under his arms (the V of him)
    E(-3.75, 5.9, 0.1, 1.25, 2.5, 1.1, -0.35, 0.45),
    E(3.85, 6.3 + sh * 0.5, 0.1, 1.25, 2.6, 1.1, 0.4, 0.45),
    // his chest: the outer side hauled up with the raised arm
    E(-1.85, 6.75, 1.9, 2.15, 1.4, 1.5, 0.2, 0.32),
    E(2.0, 7.2 + sh * 0.5, 1.9, 2.25, 1.45, 1.5, -0.25, 0.32),
    // the yoke of his shoulders and neck, heaved up round his head, and his shoulders
    E(0.1, 9.0 + sh * 0.3, 0.4, 3.0, 1.5, 1.5, -0.08),
    E(-4.75, 8.3, 1.1, 1.9, 1.8, 1.5, 0.35, 0.32),
    E(4.85, 9.45 + sh, 1.0, 1.9, 1.95, 1.5, 0.2, 0.32),
    // the raised arm, bent: the upper arm out from his shoulder, its biceps, the forearm up, the fist in its shackle
    LIMB(5.1, 9.7 + sh, 0.9, elbowUp[0], elbowUp[1], 0.9, 1.5, 1.2),
    E((5.1 + elbowUp[0]) / 2 + 0.1, (9.9 + sh + elbowUp[1]) / 2 + 0.3, 1.45, 1.5, 0.95, 0.85, Math.atan2(elbowUp[1] - 9.7 - sh, elbowUp[0] - 5.1), 0.26),
    LIMB(elbowUp[0], elbowUp[1], 0.9, wristUp[0], wristUp[1], 0.8, 1.3, 0.88),
    E(wristUp[0], wristUp[1] + 0.9, 0.85, 1.0, 1.1, 0.9, 0, 0.22),
    // the hanging arm, held off his side by its chain
    LIMB(-4.85, 8.1, 1.3, elbowDown[0], elbowDown[1], 1.6, 1.5, 1.15),
    E(-5.75, 6.5, 2.0, 0.92, 1.65, 0.85, 0.42, 0.26),
    LIMB(elbowDown[0], elbowDown[1], 1.6, wristDown[0], wristDown[1], 2.0, 1.28, 0.85),
    E(wristDown[0] - 0.05, wristDown[1] - 0.85, 2.1, 1.0, 1.05, 0.9, 0, 0.22),
    // his head: skull, jaw, the heavy brow, cheekbones, nose; his hair over his crown and falling either side of his
    // face onto his shoulders, his beard down his chest
    E(hu, 9.75 + lift, 2.5 - lift * 0.3, 1.55, 1.7, 1.6, 0, 0.28),
    E(hu, 8.45 + lift, 3.2, 1.25, 0.9, 1.0, 0, 0.25),
    E(hu, 8.95 + lift, 3.75, 1.28, 0.4, 0.55, 0, 0.22),
    E(hu - 0.72, 8.2 + lift, 3.6, 0.5, 0.36, 0.45, 0, 0.2),
    E(hu + 0.72, 8.2 + lift, 3.6, 0.5, 0.36, 0.45, 0, 0.2),
    E(hu, 8.4 + lift, 4.15, 0.28, 0.55, 0.42, 0, 0.16),
    hair(E(hu, 10.5 + lift, 2.5 - lift * 0.3, 1.62, 1.05, 1.5, 0, 0.3)),
    hair(E(hu - 1.5, 8.5 + lift, 2.5, 0.8, 2.15, 0.85, -0.12, 0.3)),
    hair(E(hu + 1.5, 8.5 + lift, 2.5, 0.8, 2.15, 0.85, 0.12, 0.3)),
    hair(E(hu * 0.95, 6.45 + lift * 0.5 - vr * 0.3, 2.9, 1.4, 2.15 + vr * 0.45, 1.3, 0, 0.35)),
  ];
  return { parts, head: hu, eyeV: 8.22 + lift, elbowUp, wristUp, elbowDown, wristDown };
}

type Titan = (typeof TK.titans)[number];
/** His frame: screen px per unit, where his waist meets the lava, and the screen point of a point (u, v) of him. */
function titanFrame(t: Titan, side: -1 | 1) {
  const k = pz(t.z) * t.s;
  const [cx, yl] = P(t.X, 0, t.z);
  const at = (u: number, v: number): Pt => [cx + (u * side + v * t.lean) * k, yl - v * k];
  return { k, cx, yl, at };
}
/** Where his upper chain runs up out of the frame (u, v), from his raised wrist. */
const chainTop = (wu: Pt): Pt => [wu[0] + 0.2, wu[1] + 22];
/** Where his lower chain goes into the lava (u, v), from his hanging wrist. */
const chainFoot = (wd: Pt): Pt => [wd[0] - 1.15, -0.45];

/** What each Titan paints (his body and its chains, the magma's light in him): screen px. */
const TITAN_BOXES: Box[] = TK.titans.map((t, i) => {
  const { k, yl, at } = titanFrame(t, i ? 1 : -1);
  const { parts, wristUp } = titanRig(t.vr);
  const pts: Pt[] = [at(...chainTop(wristUp))];
  for (const p of parts) {
    const r = Math.max(p.rx, p.ry) + 0.6;
    for (const [u, v] of p.limb ? [[p.u, p.v], [p.limb.u1, p.limb.v1]] : [[p.u, p.v]]) pts.push(at(u - r, v - r), at(u + r, v + r), at(u - r, v + r), at(u + r, v - r));
  }
  const b = boxOfPts(pts, 0.4 * k);
  // (from above the frame: his chain runs on out of it as he breathes and strains)
  const y = Math.max(b.y, -24);
  return { x: b.x, y, w: b.w, h: Math.ceil(yl + 0.7 * k - y) };
});

/** How a mass of him swells from its edge (a half, a ball; more, flatter muscle that melts into what's round it). */
const PROFILE = 0.65;
const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const norm3 = (x: number, y: number, z: number): [number, number, number] => {
  const l = Math.sqrt(x * x + y * y + z * z);
  return [x / l, y / l, z / l];
};
const rgbOf = (hex: string): [number, number, number] => {
  const n = hexToNum(hex);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
/** The lights on him (screen x right, y down, z towards us): the lava below and in front, the smoke above. */
const L_LAVA = norm3(0, 0.95, 0.3);
const L_SMOKE = norm3(-0.3, -0.82, 0.48);
const H_LAVA = norm3(L_LAVA[0], L_LAVA[1], L_LAVA[2] + 1);

/** A hash of a lattice cell (0…1). */
function cellHash(i: number, j: number, seed: number): number {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
/** Stone cracked into plates (a jittered cell pattern): how far (x, y) is from the nearest crack between two plates
 * (in cells: half the gap between its nearest two plates' centres), its plate's tone and which way it's tilted (0…1).
 * (One object, reused: read it before the next call.) */
const plate = { edge: 0, tone: 0, tilt: 0 };
function plates(x: number, y: number, seed: number): typeof plate {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let f1 = 81;
  let f2 = 81;
  let id = 0;
  let ci1 = 0;
  let cj1 = 0;
  for (let dj = -1; dj <= 1; dj++)
    for (let di = -1; di <= 1; di++) {
      const ci = xi + di;
      const cj = yi + dj;
      const px = ci + 0.15 + cellHash(ci, cj, seed) * 0.7;
      const py = cj + 0.15 + cellHash(ci, cj, seed + 1) * 0.7;
      const d = (x - px) * (x - px) + (y - py) * (y - py);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = cellHash(ci, cj, seed + 2);
        ci1 = ci;
        cj1 = cj;
      } else if (d < f2) f2 = d;
    }
  plate.edge = (Math.sqrt(f2) - Math.sqrt(f1)) / 2;
  plate.tone = id;
  plate.tilt = cellHash(ci1, cj1, seed + 3);
  return plate;
}

/** A box blur of a field (radius r px), for the occlusion. */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const n = r * 2 + 1;
  for (let j = 0; j < h; j++) {
    const row = j * w;
    let s = 0;
    for (let i = -r; i <= r; i++) s += src[row + Math.max(0, Math.min(w - 1, i))];
    for (let i = 0; i < w; i++) {
      tmp[row + i] = s / n;
      s += src[row + Math.min(w - 1, i + r + 1)] - src[row + Math.max(0, i - r)];
    }
  }
  for (let i = 0; i < w; i++) {
    let s = 0;
    for (let j = -r; j <= r; j++) s += tmp[Math.max(0, Math.min(h - 1, j)) * w + i];
    for (let j = 0; j < h; j++) {
      out[j * w + i] = s / n;
      s += tmp[Math.min(h - 1, j + r + 1) * w + i] - tmp[Math.max(0, j - r) * w + i];
    }
  }
  return out;
}

/** One Titan painted: his body (cut to his shape, his chains and shackles on it) and the magma's light in him. */
function paintTitan(t: Titan, side: -1 | 1, box: Box): { body: HTMLCanvasElement; glow: HTMLCanvasElement } {
  const { k, cx, yl, at } = titanFrame(t, side);
  const rig = titanRig(t.vr);
  const { parts, head, eyeV } = rig;
  const bw = box.w;
  const bh = box.h;
  const N = bw * bh;
  const Hf = new Float32Array(N).fill(-50);
  const Sf = new Float32Array(N).fill(50);
  const hairF = new Float32Array(N);
  const U = (px: number, v: number) => ((px - cx) / k - v * t.lean) * side;
  // the parts blended into one form: its height (towards us), and how far inside it each pixel is
  for (const p of parts) {
    const r = Math.max(p.rx, p.ry) + p.b + 0.3;
    const pts: Pt[] = [];
    for (const [u, v] of p.limb ? [[p.u, p.v], [p.limb.u1, p.limb.v1]] : [[p.u, p.v]]) pts.push(at(u - r, v - r), at(u + r, v + r), at(u - r, v + r), at(u + r, v - r));
    const pb = boxOfPts(pts, 1);
    const i0 = Math.max(0, pb.x - box.x);
    const i1 = Math.min(bw, pb.x + pb.w - box.x);
    const j0 = Math.max(0, pb.y - box.y);
    const j1 = Math.min(bh, pb.y + pb.h - box.y);
    const ca = Math.cos(p.a);
    const sa = Math.sin(p.a);
    for (let j = j0; j < j1; j++) {
      const v = (yl - (box.y + j + 0.5)) / k;
      for (let i = i0; i < i1; i++) {
        const u = U(box.x + i + 0.5, v);
        let sd: number;
        let h: number;
        if (p.limb) {
          const L = p.limb;
          const du = L.u1 - p.u;
          const dv = L.v1 - p.v;
          const s = clamp01(((u - p.u) * du + (v - p.v) * dv) / (du * du + dv * dv));
          const eu = u - p.u - du * s;
          const ev = v - p.v - dv * s;
          const d = Math.sqrt(eu * eu + ev * ev);
          const rr = p.rx + (L.r1 - p.rx) * s;
          const w = p.w + (L.w1 - p.w) * s;
          const q = d / rr;
          sd = d - rr;
          h = q < 1 ? w + rr * (1 - q * q) ** 0.6 : w - rr * (q - 1) * 1.6;
        } else {
          const du = u - p.u;
          const dv = v - p.v;
          const x = (du * ca + dv * sa) / p.rx;
          const y = (-du * sa + dv * ca) / p.ry;
          const q = Math.sqrt(x * x + y * y);
          sd = (q - 1) * Math.min(p.rx, p.ry);
          h = q < 1 ? p.w + p.rz * (1 - q * q) ** PROFILE : p.w - p.rz * (q - 1) * 1.6;
        }
        const o = j * bw + i;
        if (p.hair) {
          if (h > Hf[o] - 0.1) hairF[o] = Math.max(hairF[o], clamp01(-sd * 3));
        } else if (h > Hf[o]) hairF[o] *= clamp01(1 - (h - Hf[o]) * 4);
        Hf[o] = smax(Hf[o], h, p.b * 1.4);
        Sf[o] = smin(Sf[o], sd, p.b * 0.6);
      }
    }
  }
  // how much of each pixel he covers (cut at the lava lapping round his waist)
  const alpha = new Float32Array(N);
  const Hc = new Float32Array(N);
  for (let j = 0; j < bh; j++) {
    const v = (yl - (box.y + j + 0.5)) / k;
    for (let i = 0; i < bw; i++) {
      const o = j * bw + i;
      const u = U(box.x + i + 0.5, v);
      const vl = 0.14 * Math.sin(u * 1.9 + side) + 0.07 * Math.sin(u * 5.3 + 1);
      alpha[o] = clamp01(0.5 - Sf[o] * k) * clamp01((v - vl) * k + 0.5);
      Hc[o] = alpha[o] > 0 ? Hf[o] : 0;
    }
  }
  // occlusion: the height against a soft blur of it (deep in a crease, the blur stands above it)
  const rb = Math.round(0.7 * k);
  const blur = boxBlur(boxBlur(Hc, bw, bh, rb), bw, bh, rb);
  const [body, bq] = makeCanvas(bw, bh);
  const [glow, gq] = makeCanvas(bw, bh);
  const bi = bq.createImageData(bw, bh);
  const gi = gq.createImageData(bw, bh);
  const seed = side < 0 ? 0 : 50;
  const hz0 = rgbOf(hazeAt(0));
  const hz1 = rgbOf(hazeAt(12));
  for (let j = 0; j < bh; j++) {
    const v = (yl - (box.y + j + 0.5)) / k;
    const heat = Math.exp(-Math.max(0, v) / 6);
    const low = clamp01(1.15 - v / 12);
    const hm = clamp01(v / 12);
    const hz = 0.12 + 0.14 * low + 0.12 * hm;
    const hR = (hz0[0] + (hz1[0] - hz0[0]) * hm) / 255;
    const hG = (hz0[1] + (hz1[1] - hz0[1]) * hm) / 255;
    const hB = (hz0[2] + (hz1[2] - hz0[2]) * hm) / 255;
    for (let i = 0; i < bw; i++) {
      const o = j * bw + i;
      const a = alpha[o];
      if (a <= 0) continue;
      const u = U(box.x + i + 0.5, v);
      // the normal, from the height's slope (where a neighbour is off him, the surface turning away)
      const h0 = Hf[o];
      const hl = i > 0 && alpha[o - 1] > 0 ? Hf[o - 1] : h0 - 0.5;
      const hr = i < bw - 1 && alpha[o + 1] > 0 ? Hf[o + 1] : h0 - 0.5;
      const ht = j > 0 && alpha[o - bw] > 0 ? Hf[o - bw] : h0 - 0.5;
      const hd = j < bh - 1 && alpha[o + bw] > 0 ? Hf[o + bw] : h0 - 0.5;
      const hair = hairF[o];
      const stone = 1 - hair;
      // his stone: plates split by a network of cracks, each its own tone and hewn a little flat and tilted its own
      // way (so he reads as rock, not skin), mottled; the magma in the cracks where he's hot (low down, in patches)
      const wu = u + (vn(u * 0.55 + seed, v * 0.55, 421) - 0.5) * 1.1;
      const wv = v + (vn(u * 0.55 + seed, v * 0.55 + 9, 423) - 0.5) * 1.1;
      const pl = plates(wu / 2.8, wv / 2.3, 427 + seed);
      const ed = pl.edge * 2.5;
      const cell = pl.tone;
      const ta = pl.tilt * P2;
      const facet = 0.3 * stone * smooth(0.02, 0.12, ed);
      const gx = ((hl - hr) / 2) * k + Math.cos(ta) * facet;
      const gy = ((ht - hd) / 2) * k + Math.sin(ta) * facet;
      const nl = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const nx = gx * nl;
      const ny = gy * nl;
      const nz = nl;
      const n1 = fbm(u * 0.5 + seed, v * 0.5, 401);
      const n2 = vn(u * 2.6 + seed, v * 2.6, 409);
      let alb = (0.7 + n1 * 0.55 + (n2 - 0.5) * 0.3) * (0.85 + cell * 0.3);
      const cracked = smooth(0.3, 0.6, vn(u * 0.32 + 7 + seed, v * 0.32, 433) + heat * 0.35);
      const crackA = (1 - smooth(0.025, 0.08, ed)) * cracked;
      alb *= 1 - 0.55 * crackA * stone;
      // his eyes set deep in shadow under his brow
      const eu0 = u - head + 0.55;
      const eu1 = u - head - 0.55;
      const ev = v - eyeV;
      alb *= 1 - 0.6 * (Math.exp(-(eu0 * eu0 + ev * ev) / 0.16) + Math.exp(-(eu1 * eu1 + ev * ev) / 0.16));
      const patch = smooth(0.42, 0.68, vn(u * 0.2 + 3 + seed, v * 0.2, 437));
      const hot = clamp01(patch * 0.4 * (0.4 + heat) + heat * 1.3 - 0.42) * stone * cracked;
      const fis = (1 - smooth(0.012, 0.05, ed)) * hot;
      const seep = (1 - smooth(0.04, 0.22, ed)) * hot * 0.35;
      let ar = 0.3 * alb;
      let ag = 0.27 * alb;
      let ab = 0.28 * alb;
      if (hair > 0) {
        // (its locks: falling straight beside his face and down his beard, parted from the crown over his head)
        const cu = u - head;
        const cv = v - eyeV - 2.3;
        const crown = smooth(-1.2, 0.2, cv);
        const strand = vn(cu * 7 + seed, v * 0.9, 449) * (1 - crown) + vn(Math.atan2(cu, cv) * 9 + seed, Math.sqrt(cu * cu + cv * cv) * 0.9, 451) * crown;
        const hv = 0.11 + strand * 0.14;
        ar += (hv * 1.1 - ar) * hair;
        ag += (hv * 0.9 - ag) * hair;
        ab += (hv * 0.95 - ab) * hair;
      }
      // the lights: the lava's from below, the smoke's from above, occlusion in the creases
      const dU = Math.max(0, (nx * L_LAVA[0] + ny * L_LAVA[1] + nz * L_LAVA[2] + 0.1) / 1.1);
      const dT = Math.max(0, (nx * L_SMOKE[0] + ny * L_SMOKE[1] + nz * L_SMOKE[2] + 0.1) / 1.1);
      const ao = Math.max(0.3, Math.min(1.15, 1 + (h0 - blur[o]) * 0.85));
      const uI = 0.45 + 2.6 * heat;
      let R = ar * (0.06 + (0.95 + 0.05 * heat) * uI * dU + 0.26 * dT) * ao;
      let G = ag * (0.04 + (0.32 + 0.3 * heat) * uI * dU + 0.29 * dT) * ao;
      let B = ab * (0.05 + (0.12 + 0.14 * heat) * uI * dU + 0.4 * dT) * ao;
      // the rim: the lit smoke behind him, red low down, dusky rose higher
      const rim = (1 - nz) ** 2.2 * 1.05 * Math.sqrt(ao);
      R += rim * (0.42 + 0.5 * low);
      G += rim * (0.24 + 0.08 * low);
      B += rim * (0.3 - 0.16 * low);
      // (and the smoke's dusky light along his tops, his shoulders and crown against the dark wall)
      const top = (1 - nz) ** 1.6 * Math.max(0, -ny) * 0.55 * (1 - low * 0.6);
      R += top * 0.62;
      G += top * 0.44;
      B += top * 0.52;
      // a hot sheen on his stone where it faces the lava
      const sp = Math.max(0, nx * H_LAVA[0] + ny * H_LAVA[1] + nz * H_LAVA[2]) ** 14 * 0.32 * heat * stone * (1 - crackA);
      R += sp;
      G += sp * 0.6;
      B += sp * 0.32;
      // the magma in his cracks, and two embers of eyes under his brow
      const eye = Math.exp(-(eu0 * eu0 + ev * ev) / 0.025) + Math.exp(-(eu1 * eu1 + ev * ev) / 0.025);
      const em = fis * (0.5 + 1.4 * heat) + seep * (0.4 + heat) + eye * 0.5;
      const ew = clamp01(em * 0.8);
      const eR = 0.9 + 0.1 * ew;
      const eG = 0.2 + 0.58 * ew * ew;
      const eB = 0.05 + 0.35 * ew * ew * ew;
      R += eR * em;
      G += eG * em;
      B += eB * em;
      // the haze between us and him (red smoke low over the lava)
      R += (hR - R) * hz;
      G += (hG - G) * hz;
      B += (hB - B) * hz;
      // one outline, thin at his distance
      const ink = (1 - smooth(0.5, 1.5, -Sf[o] * k)) * 0.45;
      R += (0.022 - R) * ink;
      G += (0.01 - G) * ink;
      B += (0.016 - B) * ink;
      const q = o * 4;
      bi.data[q] = Math.min(255, R * 255);
      bi.data[q + 1] = Math.min(255, G * 255);
      bi.data[q + 2] = Math.min(255, B * 255);
      bi.data[q + 3] = a * 255;
      if (em > 0.02) {
        gi.data[q] = eR * 255;
        gi.data[q + 1] = eG * 255;
        gi.data[q + 2] = eB * 255;
        gi.data[q + 3] = Math.min(1, em) * a * 255;
      }
    }
  }
  bq.putImageData(bi, 0, 0);
  gq.putImageData(gi, 0, 0);
  bq.translate(-box.x, -box.y);
  titanDetail(bq, t, side, rig);
  return { body, glow };
}

/** An iron link (face-on a ring, edge-on a bar), lit from below by the lava. */
function ironLink(ctx: Ctx, x: number, y: number, ang: number, s: number, face: boolean, lit: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  if (face) {
    ctx.strokeStyle = '#050304';
    ctx.lineWidth = s * 0.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.95, s * 0.56, 0, 0, P2);
    ctx.stroke();
    ctx.strokeStyle = '#1e1a1e';
    ctx.lineWidth = s * 0.34;
    ctx.stroke();
    // (its lava-lit side: the one facing down, whichever way the chain runs)
    const down = Math.PI / 2 - ang;
    ctx.strokeStyle = rgba('#ff7a3a', 0.55 * lit);
    ctx.lineWidth = s * 0.14;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.95, s * 0.56, 0, down - 0.9, down + 0.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#050304';
    ctx.beginPath();
    ctx.roundRect(-s * 1.05, -s * 0.26, s * 2.1, s * 0.52, s * 0.26);
    ctx.fill();
    ctx.fillStyle = '#1c181c';
    ctx.beginPath();
    ctx.roundRect(-s * 0.95, -s * 0.16, s * 1.9, s * 0.32, s * 0.16);
    ctx.fill();
    ctx.fillStyle = rgba('#ff7a3a', 0.45 * lit);
    ctx.fillRect(-s * 0.8, Math.cos(ang) > 0 ? s * 0.06 : -s * 0.14, s * 1.6, s * 0.08);
  }
  ctx.restore();
}

/** An iron chain from a to b (screen), taut, its links lit by the lava more the lower they are. */
function ironChain(ctx: Ctx, a: Pt, b: Pt, s: number, litAt: (y: number) => number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let d = s * 0.6, n = 0; d < len; d += s * 1.5, n++) {
    const y = a[1] + Math.sin(ang) * d;
    ironLink(ctx, a[0] + Math.cos(ang) * d, y, ang, s, n % 2 === 0, litAt(y));
  }
}

/** His hair's and beard's locks, the lava lapping his waist, his shackles and his chains, over the modelled body
 * (screen px). */
function titanDetail(ctx: Ctx, t: Titan, side: -1 | 1, rig: Rig): void {
  const { k, yl, at } = titanFrame(t, side);
  const { head, eyeV, elbowUp, wristUp, elbowDown, wristDown } = rig;
  const rr = rng(hashStr('tk:titanHair' + side));
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.lineCap = 'round';
  // a few heavy locks standing out of the mass of his hair and beard: a dark parting beside each, lit orange along
  // its underside by the lava (the rest of their strands are in the stone's shading)
  const lock = (p0: Pt, p1: Pt, bend: number, w: number) => {
    const mx = (p0[0] + p1[0]) / 2 + bend * k;
    const my = (p0[1] + p1[1]) / 2;
    for (const [col, lw, dx] of [
      [rgba('#050304', 0.32), w, -w * 0.5],
      [rgba('#d0602c', 0.22), w * 0.4, w * 0.15],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(p0[0] + dx, p0[1]);
      ctx.quadraticCurveTo(mx + dx, my, p1[0] + dx, p1[1]);
      ctx.stroke();
    }
  };
  for (let i = 0; i < 6; i++) {
    const sd = i % 2 ? 1 : -1;
    const uu = sd * (1.15 + rr() * 0.8);
    lock(at(head + uu * 0.8, eyeV + 2.2 - rr() * 0.8), at(head + uu * 1.05 + sd * rr() * 0.4, eyeV - 1.2 + rr() * 1.6), sd * (rr() - 0.2) * 0.5, k * (0.1 + rr() * 0.08));
  }
  const beardLen = 2.9 + t.vr * 0.45;
  for (let i = 0; i < 5; i++) {
    const uu = (rr() - 0.5) * 2.2;
    lock(at(head * 0.95 + uu, eyeV - 0.5 - Math.abs(uu) * 0.2 - rr() * 0.3), at(head * 0.95 + uu * 0.4, eyeV - beardLen * (0.6 + rr() * 0.4) + Math.abs(uu) * 0.5), -uu * 0.35 + (rr() - 0.5) * 0.3, k * (0.1 + rr() * 0.08));
  }
  // the lava's light on his waist where it laps him, bright at the line
  const [lx0] = at(-3.6, 0);
  const [lx1] = at(3.6, 0);
  vfill(ctx, Math.min(lx0, lx1), yl - 1.6 * k, Math.abs(lx1 - lx0), 1.6 * k + 4, [[0, 'rgba(255,110,40,0)'], [0.6, rgba('#ff6a24', 0.32)], [0.92, rgba('#ffb050', 0.7)], [1, rgba('#fff0c0', 0.9)]]);
  ctx.restore();
  // his chains, to his scale: one hauling his raised arm up into the dark, one from the other down into the lava
  const s = 0.48 * k;
  const litAt = (y: number) => 0.25 + 0.75 * clamp01((y - (yl - 14 * k)) / (14 * k));
  ironChain(ctx, at(wristUp[0], wristUp[1] + 1.95), at(...chainTop(wristUp)), s, litAt);
  ironChain(ctx, at(wristDown[0] - 0.95, wristDown[1] - 0.1), at(...chainFoot(wristDown)), s, litAt);
  // the shackles round his wrists: heavy iron cuffs, riveted, lit from below
  for (const [w, e] of [
    [wristUp, elbowUp],
    [wristDown, elbowDown],
  ] as const) {
    const [x, y] = at(w[0], w[1] + 0.1);
    const [ex, ey] = at(e[0], e[1]);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(y - ey, x - ex) + Math.PI / 2);
    const cw = 2.15 * k;
    const ch = 0.78 * k;
    ctx.fillStyle = '#0a0809';
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -ch / 2, cw, ch, ch * 0.25);
    ctx.fill();
    const g = ctx.createLinearGradient(0, -ch / 2, 0, ch / 2);
    g.addColorStop(0, '#26222c');
    g.addColorStop(0.5, '#141114');
    g.addColorStop(1, '#3a1e14');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-cw / 2 + 1, -ch / 2 + 1, cw - 2, ch - 2, ch * 0.2);
    ctx.fill();
    // (its lava-lit edge: the one facing down)
    const down = Math.cos(Math.atan2(y - ey, x - ex) + Math.PI / 2) >= 0 ? 1 : -1;
    ctx.fillStyle = rgba('#ff8a4a', 0.5);
    ctx.fillRect(-cw / 2 + 2, down > 0 ? ch / 2 - Math.max(1, ch * 0.14) - 1 : -ch / 2 + 1, cw - 4, Math.max(1, ch * 0.14));
    for (let n = 0; n < 4; n++) {
      const rx = -cw / 2 + cw * (0.15 + n * 0.233);
      ctx.fillStyle = '#050304';
      ctx.beginPath();
      ctx.arc(rx, 0, ch * 0.14, 0, P2);
      ctx.fill();
      ctx.fillStyle = rgba('#ff9a5a', 0.4);
      ctx.beginPath();
      ctx.arc(rx, ch * 0.05 * down, ch * 0.07, down > 0 ? 0 : Math.PI, down > 0 ? Math.PI : P2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** The Titans painted (once: the still and the live bake share them). */
let titanArt: { body: HTMLCanvasElement; glow: HTMLCanvasElement }[] | null = null;
const titanPaint = () => (titanArt ??= TK.titans.map((t, i) => paintTitan(t, i ? 1 : -1, TITAN_BOXES[i])));

/** The air round the Titans: the smoke behind each lit, so his dark shape stands against it; and the lava round his
 * waist, a collar of crust pushed up against him with the melt glowing hot between it and him, rings spreading from
 * him, and a hot spot where his chain goes in. */
const TITAN_AIR_BOX: Box = { x: 220, y: -24, w: W - 440, h: 604 };
function titanAir(ctx: Ctx): void {
  TK.titans.forEach((t, i) => {
    const side = i ? 1 : -1;
    const { k, cx, yl, at } = titanFrame(t, side);
    const [bx, by] = at(0.5, 8);
    lightPool(ctx, bx, by, 15 * k, 11 * k, '#6a3040', 0.34);
    lightPool(ctx, bx, by + 5 * k, 12 * k, 5 * k, '#a8401e', 0.3);
    lightPool(ctx, cx, yl, 7 * k, 0.9 * k, '#ff7a2a', 0.55);
    // (the lava's surface round him, in its perspective: the crust pushed up in broken slabs against his waist with
    // the melt glowing between them and him, and faint rings spreading from him)
    const rr = rng(hashStr('tk:titanCollar' + i));
    for (let a0 = 0.12; a0 < Math.PI - 0.15; ) {
      const a1 = a0 + 0.18 + rr() * 0.3;
      const rx = (2.85 + rr() * 0.35) * k;
      const ry = (0.24 + rr() * 0.08) * k;
      ctx.strokeStyle = rgba('#140806', 0.75);
      ctx.lineWidth = (0.16 + rr() * 0.14) * k;
      ctx.beginPath();
      ctx.ellipse(cx, yl - 0.05 * k, rx, ry, 0, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ff9a40', 0.3);
      ctx.lineWidth = Math.max(1, 0.05 * k);
      ctx.beginPath();
      ctx.ellipse(cx, yl - 0.05 * k, rx - 0.12 * k, ry - 0.04 * k, 0, a0, a1);
      ctx.stroke();
      a0 = a1 + 0.08 + rr() * 0.25;
    }
    for (const [rx, ry, a] of [
      [4.6, 0.5, 0.1],
      [6.0, 0.7, 0.05],
    ] as const) {
      ctx.strokeStyle = rgba('#ffa050', a);
      ctx.lineWidth = Math.max(1, 0.06 * k);
      ctx.beginPath();
      ctx.ellipse(cx, yl - 0.05 * k, rx * k, ry * k, 0, 0.35, Math.PI - 0.35);
      ctx.stroke();
    }
    const [fx, fy] = at(...chainFoot(titanRig(t.vr).wristDown));
    lightPool(ctx, fx, fy, 1.1 * k, 0.3 * k, '#ffb050', 0.6);
  });
}

function titanBody(ctx: Ctx, i: number): void {
  const b = TITAN_BOXES[i];
  ctx.drawImage(titanPaint()[i].body, b.x, b.y);
}

/** How strong the magma's bloom is in the still (live, it breathes about this). */
const GLOW_STILL = 0.75;
/** The magma's light in him blooming into the air, added over him (live, it breathes with him). */
function titanGlow(ctx: Ctx, i: number, a = 1): void {
  const b = TITAN_BOXES[i];
  const g = titanPaint()[i].glow;
  ctx.save();
  ctx.globalAlpha = a * 0.8;
  softly(ctx, b, (q) => q.drawImage(g, b.x, b.y), 0.15, 'lighter');
  ctx.globalAlpha = a * 0.45;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(g, b.x, b.y);
  ctx.restore();
}

// ——— the side walls: cliffs of columns rising out of the frame ———

const WALL_COLS: Prism[] = (() => {
  const r = rng(hashStr('tk:walls'));
  const out: Prism[] = [];
  for (const s of [-1, 1]) {
    for (let z = 19.5; z < ZF + 0.5; z += 1.75 + r() * 0.35) {
      // (runs of them stand proud of the face, buttresses)
      const proud = Math.max(0, Math.sin(z * 0.37 + s * 1.7) * 1.4 + (r() - 0.5) * 0.6) * clamp01((54 - z) / 16);
      const X = s * (XW - 1 - proud);
      const x = sx(X, z);
      if (x < -120 || x > W + 120) continue;
      out.push(makePrism(r, X, z, 0.95 + r() * 0.12, -1, 90, 3.2));
    }
  }
  return out.sort((a, b) => b.z - a.z);
})();

const WALLS_BOX: Box = { x: 0, y: 0, w: W, h: 560 };
/** The cliff face's X (in front of the columns, where the stair and the doors are cut). */
const FACE = XW - 1.9;

/** A doorway cut in a side wall at (Y, z): figure-sized, dark, a lamp burning in some; a ring beside it. */
function doorway(ctx: Ctx, s: -1 | 1, Y: number, z: number, lamp: boolean, arch = false): void {
  const X = s * FACE;
  const w = 0.6;
  const h = 2.3;
  const q: Pt[] = [P(X, Y, z - w), P(X, Y, z + w), P(X, Y + h, z + w), P(X, Y + h, z - w)];
  const path = arch
    ? (c: Ctx) => {
        c.beginPath();
        c.moveTo(q[0][0], q[0][1]);
        c.lineTo(q[1][0], q[1][1]);
        c.lineTo(q[2][0], q[2][1] + 3);
        c.quadraticCurveTo((q[2][0] + q[3][0]) / 2, (q[2][1] + q[3][1]) / 2 - 5, q[3][0], q[3][1] + 3);
        c.closePath();
      }
    : polyPath(q);
  ctx.fillStyle = '#040203';
  path(ctx);
  ctx.fill();
  if (lamp) {
    within(ctx, path, () => {
      const [lx, ly] = P(X, Y + 0.7, z);
      lightPool(ctx, lx, ly, 10, 12, '#ffb050', 0.6);
    });
    const [lx, ly] = P(X, Y + 1.2, z);
    lightPool(ctx, lx, ly, 26, 22, '#ff9a40', 0.12);
  }
  // the lintel's underside lit from below, the sill's edge
  line(ctx, q[3], q[2], rgba('#ff8a4a', 0.35), 1);
  line(ctx, q[0], q[1], rgba('#ff8a4a', 0.25), 1);
  // a ring beside it, for a chain
  const [rx, ry] = P(X, Y + 1.3, z + s * 1.25);
  ctx.strokeStyle = rgba(BRZ.body, 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(rx, ry, 1.6, 2.4, 0, 0, P2);
  ctx.stroke();
}

/** A stair cut into a cliff: a notch rising along (Y0, z0) → (Y1, z1), its steps a man's height a few at a time. */
function stairRun(ctx: Ctx, s: -1 | 1, Y0: number, z0: number, Y1: number, z1: number): void {
  const X = s * FACE;
  const n = Math.round((Y1 - Y0) / 0.13);
  const pts: Pt[] = [];
  const under: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const Y = Y0 + (Y1 - Y0) * t;
    const z = z0 + (z1 - z0) * t;
    const zn = z0 + (z1 - z0) * Math.min(1, (i + 1) / n);
    pts.push(P(X, Y, z), P(X, Y, zn));
    under.push(P(X, Y - 0.5, z));
  }
  // the notch over the steps: the wall above them in shadow
  const notch: Pt[] = [...pts, ...pts.slice().reverse().map(([x, y]): Pt => [x, y - Math.max(2.5, pz(z0) * 0.9)])];
  ctx.fillStyle = 'rgba(2,1,2,0.7)';
  polyPath(notch)(ctx);
  ctx.fill();
  // the steps' edges: a jagged line, their risers lit warm from below
  ctx.strokeStyle = rgba('#e07040', 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  // the stair's outer face: a thin band under the steps
  ctx.strokeStyle = 'rgba(2,1,2,0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  under.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

/** A Titan's ring set in the cliff (on the wall plane, foreshortened): a hoop of bronze as tall as a house. */
function titanRing(ctx: Ctx, s: -1 | 1, Y: number, z: number, R0: number): void {
  const X = s * FACE;
  const outer = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * P2;
    return P(X, Y + Math.cos(a) * R0, z + Math.sin(a) * R0);
  });
  const k = pz(z);
  // its staple, a block of bronze bolted to the rock
  const st: Pt[] = [P(X, Y + R0 + 0.9, z - 0.8), P(X, Y + R0 + 0.9, z + 0.8), P(X, Y + R0 - 0.1, z + 0.8), P(X, Y + R0 - 0.1, z - 0.8)];
  ctx.fillStyle = mix(BRZ.deep, BRZ.green, 0.3);
  polyPath(st)(ctx);
  ctx.fill();
  // its shadow on the rock
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 0.55 * k;
  ctx.beginPath();
  outer.forEach(([x, y], i) => (i ? ctx.lineTo(x + 3, y - 3) : ctx.moveTo(x + 3, y - 3)));
  ctx.stroke();
  const g = ctx.createLinearGradient(0, outer[0][1], 0, outer[24][1]);
  g.addColorStop(0, mix(BRZ.deep, BRZ.green, 0.35));
  g.addColorStop(1, mix(BRZ.shade, '#c85a2a', 0.45));
  ctx.strokeStyle = g;
  ctx.lineWidth = 0.42 * k;
  ctx.beginPath();
  outer.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff9a5a', 0.3);
  ctx.lineWidth = Math.max(1, 0.08 * k);
  ctx.beginPath();
  outer.slice(16, 33).forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 0.1 * k) : ctx.moveTo(x, y + 0.1 * k)));
  ctx.stroke();
}

/** The top corners: the cliffs overhanging, their undersides lost in the dark, the broken ends of columns hanging. */
function overhang(ctx: Ctx, r: R, s: -1 | 1): void {
  const X = (x: number) => (s < 0 ? x : W - x);
  const edge: Pt[] = [];
  for (let x = 0; x <= 640; x += 16) {
    const t = x / 640;
    edge.push([x, 150 * (1 - t) ** 1.6 - 14 * t + Math.sin(x * 0.07) * 4 + (r() - 0.5) * 3]);
  }
  const pts: Pt[] = [[X(-10), -10], ...edge.map(([x, y]): Pt => [X(x), y]), [X(660), -10]];
  const path = polyPath(pts);
  ctx.fillStyle = '#050306';
  path(ctx);
  ctx.fill();
  // the column ends hanging off its lip: short prisms, their broken ends lit faintly from the lava far below
  for (let i = 0; i < edge.length - 1; i++) {
    const [x0, y0] = edge[i];
    if (y0 < 4) continue;
    const w = 14 + r() * 10;
    const len = 6 + r() * 26 * (1 - x0 / 640);
    const xx = X(x0 + r() * 8);
    ctx.fillStyle = '#0a0709';
    ctx.fillRect(xx - w / 2, y0 - 4, w, len + 4);
    ctx.fillStyle = rgba('#7a2a18', 0.4);
    ctx.beginPath();
    ctx.ellipse(xx, y0 + len, w / 2, 2.5, 0, 0, P2);
    ctx.fill();
    line(ctx, [xx - w / 2, y0], [xx - w / 2, y0 + len], 'rgba(0,0,0,0.6)', 1);
  }
  ctx.strokeStyle = rgba('#a03a1c', 0.18);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  edge.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), y + 1) : ctx.moveTo(X(x), y + 1)));
  ctx.stroke();
}

/** A buttress: a great mass of the cliff standing d out of it from z0 to z1, rising out of the frame. Its face to
 * the lake lit red from below and fading into the smoke above; its end towards us in shadow; columns' joints and
 * striations across it at a Titan's scale; a ragged fracture down its edge. */
function buttress(ctx: Ctx, r: R, s: -1 | 1, z0: number, z1: number, d: number): void {
  const Xb = s * (XW - 1);
  const Xf = s * (XW - 1 - d);
  const top = 70;
  const face: Pt[] = [P(Xf, -0.5, z0), P(Xf, -0.5, z1), P(Xf, top, z1), P(Xf, top, z0)];
  const end: Pt[] = [P(Xb, -0.5, z0), P(Xf, -0.5, z0), P(Xf, top, z0), P(Xb, top, z0)];
  const yb = (face[0][1] + face[1][1]) / 2;
  // its shadow on the wall beyond it (the light comes from the lake: it falls back along the wall)
  softly(ctx, boxOfPts([...face, P(Xb, -0.5, z1 + 4), P(Xb, top, z1 + 4)], 10), (q) => {
    q.fillStyle = 'rgba(2,1,3,0.55)';
    polyPath([P(Xf, -0.5, z1), P(Xb, -0.5, z1 + 3.5), P(Xb, top, z1 + 3.5), P(Xf, top, z1)])(q);
    q.fill();
  }, 0.25);
  // its face
  let g = ctx.createLinearGradient(0, 0, 0, yb);
  g.addColorStop(0, '#0a0709');
  g.addColorStop(0.45, '#1e161a');
  g.addColorStop(0.75, '#4a2016');
  g.addColorStop(1, '#b0461e');
  ctx.fillStyle = g;
  polyPath(face)(ctx);
  ctx.fill();
  within(ctx, polyPath(face), () => {
    const fb = boxOfPts(face, 0);
    // the columns of it: wide vertical prisms, their arrises lit low down, their joints across them
    const n = Math.max(3, Math.round((z1 - z0) / 1.1));
    for (let i = 1; i < n; i++) {
      const z = z0 + ((z1 - z0) * (i + (r() - 0.5) * 0.4)) / n;
      const a = P(Xf, -0.5, z);
      const b = P(Xf, 40, z);
      const lg = ctx.createLinearGradient(0, b[1], 0, a[1]);
      lg.addColorStop(0, 'rgba(0,0,0,0.5)');
      lg.addColorStop(0.75, 'rgba(0,0,0,0.5)');
      lg.addColorStop(1, 'rgba(255,120,60,0.3)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = Math.max(1, pz(z) * 0.05);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    for (let Y = 1.5 + r() * 2; Y < 30; Y += 2.5 + r() * 4) {
      const za = z0 + r() * (z1 - z0) * 0.4;
      const zb = za + (z1 - z0) * (0.3 + r() * 0.5);
      line(ctx, P(Xf, Y, za), P(Xf, Y + (r() - 0.5) * 0.6, Math.min(z1, zb)), 'rgba(2,1,3,0.6)', 1.4);
      line(ctx, P(Xf, Y - 0.12, za), P(Xf, Y - 0.12, Math.min(z1, zb)), rgba('#ff7a3a', 0.12 * Math.exp(-Y / 6)), 1);
    }
    lay(ctx, noiseMask(5, 401 + Math.round(z0), { cover: 0.42, soft: 0.4, col: '#030103', w: 30, h: 80 }), fb, 0.4);
    grain(ctx, fb, 'stone', 0.3, 1.3);
  });
  // its end towards us: in its own shadow, faintly warm at its foot
  g = ctx.createLinearGradient(0, 0, 0, end[0][1]);
  g.addColorStop(0, '#030204');
  g.addColorStop(0.75, '#0c080a');
  g.addColorStop(1, '#4a1a10');
  ctx.fillStyle = g;
  polyPath(end)(ctx);
  ctx.fill();
  // the arris between them, ragged, lit low down by the lava
  const ar: Pt[] = [];
  for (let Y = -0.5; Y <= 40; Y += 1.2) {
    const [ax, ay] = P(Xf, Y, z0);
    ar.push([ax + (r() - 0.5) * 3, ay]);
  }
  const ag = ctx.createLinearGradient(0, ar[ar.length - 1][1], 0, ar[0][1]);
  ag.addColorStop(0, 'rgba(255,120,60,0)');
  ag.addColorStop(0.7, 'rgba(255,120,60,0.06)');
  ag.addColorStop(1, 'rgba(255,140,80,0.5)');
  ctx.strokeStyle = ag;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ar.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  // where it stands in the lava
  const [fx, fy] = P(Xf, 0, (z0 + z1) / 2);
  lightPool(ctx, fx, fy, Math.abs(face[1][0] - face[0][0]) * 0.7, pz((z0 + z1) / 2) * 0.3, '#ff7a2a', 0.4);
}

/** A tier of a cliff: the band between the lower colonnade and the upper one, where the columns break up into thin
 * crooked prisms fanning every way, lit only along its ragged underside by the lava far below. */
function tier(ctx: Ctx, r: R, s: -1 | 1): void {
  const X = s * (XW - 1.4);
  const Yb = (z: number) => 8.5 + Math.sin(z * 0.27 + s) * 1.3 + Math.sin(z * 0.9) * 0.35;
  const Yt = (z: number) => Yb(z) + 3.2 + Math.sin(z * 0.41 + 2) * 0.9;
  const bot: Pt[] = [];
  const topE: Pt[] = [];
  for (let z = 16; z <= ZF + 0.5; z += 0.5) {
    bot.push(P(X, Yb(z) + (r() - 0.5) * 0.25, z));
    topE.push(P(X, Yt(z), z));
  }
  const pts = [...bot, ...topE.slice().reverse()];
  const path = polyPath(pts);
  ctx.fillStyle = '#0b080c';
  path(ctx);
  ctx.fill();
  within(ctx, path, () => {
    // the fanned prisms: short strokes leaning every way, dark and lit
    ctx.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const t = r();
      const z = 16 + t * (ZF - 16);
      const k = pz(z);
      const Y = Yb(z) + r() * (Yt(z) - Yb(z));
      const [x, y] = P(X, Y, z);
      const ang = (r() - 0.5) * 1.6 + s * 0.3;
      const len = (0.5 + r() * 1.4) * k;
      const lit = r() < 0.4;
      ctx.strokeStyle = lit ? rgba(mix('#3a2a30', '#7a3020', clamp01((Yt(z) - Y) / 4) * 0.4), 0.5) : 'rgba(3,1,4,0.6)';
      ctx.lineWidth = Math.max(1, (0.12 + r() * 0.25) * k);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
      ctx.stroke();
    }
    const bb = boxOfPts(pts, 0);
    // the haze far along it, the dark coming down over its top
    const n = ctx.createLinearGradient(s < 0 ? 0 : W, 0, s < 0 ? CORNER : W - CORNER, 0);
    n.addColorStop(0, 'rgba(30,24,34,0)');
    n.addColorStop(1, 'rgba(30,24,34,0.5)');
    ctx.fillStyle = n;
    ctx.fillRect(bb.x, bb.y, bb.w, bb.h);
  });
  // its ragged underside: an overhang catching the lava's light, the colonnade under it in its shadow
  ctx.strokeStyle = rgba('#c8582a', 0.32);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  bot.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  softly(ctx, boxOfPts(bot, 40), (q) => {
    q.strokeStyle = 'rgba(2,1,3,0.6)';
    q.lineWidth = 26;
    q.beginPath();
    bot.forEach(([x, y], i) => (i ? q.lineTo(x, y + 14) : q.moveTo(x, y + 14)));
    q.stroke();
  }, 0.25);
}

function walls(ctx: Ctx, r: R): void {
  for (const p of WALL_COLS) prism(ctx, p, { heat: 1, detail: 1, air: clamp01((p.z - 18) / 44) * 0.42 });
  for (const s of [-1, 1] as const) {
    const wx = s < 0 ? 0 : W - CORNER - 30;
    const wb: Box = { x: wx, y: 0, w: CORNER + 30, h: 560 };
    within(ctx, (c) => {
      c.beginPath();
      c.rect(wb.x, wb.y, wb.w, wb.h);
    }, () => {
      grain(ctx, wb, 'stone', 0.3, 1.4);
      lay(ctx, noiseMask(5, s < 0 ? 223 : 227, { cover: 0.42, soft: 0.42, col: '#040205', w: 48, h: 80 }), wb, 0.4);
      for (let i = 0; i < 26; i++) streaks(ctx, r, wb.x + r() * wb.w, 20 + r() * 300, 8 + r() * 20, 60 + r() * 200, '#030103', 0.15, 3);
    });
  }
  // the buttresses: great masses of the cliff standing out of it, their faces turned to the lake lit red from below
  for (const [sd, z0, z1, d] of [[-1, 20.5, 25.5, 3.2], [-1, 31, 34.5, 2.2], [-1, 41.5, 44.5, 1.8], [-1, 53, 56, 1.3], [1, 22.5, 28, 3.4], [1, 36, 39.5, 2.4], [1, 47.5, 51, 1.7], [1, 56.5, 59, 1.2]] as const) buttress(ctx, r, sd, z0, z1, d);
  // the cliffs' tiers: a band of broken, fanned columns over the lower colonnade, its underside lit from below
  for (const s of [-1, 1] as const) tier(ctx, r, s);
  // what gives the scale: a stair cut in the left cliff climbing out of the frame, doorways on its landings (a lamp
  // in one), a Titan's ring; a gallery of cell doors along the right cliff
  stairRun(ctx, -1, 0.5, 27, 8.6, 49);
  stairRun(ctx, -1, 8.6, 49, 16.6, 33);
  stairRun(ctx, -1, 16.6, 33, 27, 50);
  doorway(ctx, -1, 8.6, 50.6, false);
  doorway(ctx, -1, 16.6, 31.6, true);
  doorway(ctx, -1, 0.6, 25.4, false, true);
  titanRing(ctx, -1, 5.5, 40, 3.2);
  for (const [Y, z0, z1, step] of [[6.5, 24, 56, 3.4], [14.5, 40, 60, 3.6]] as const) {
    // the gallery's ledge: a lit lip along the cliff
    const a = P(FACE, Y, z0 - 1);
    const b = P(FACE, Y, z1 + 1);
    line(ctx, [a[0], a[1] + 1], [b[0], b[1] + 1], 'rgba(2,1,2,0.7)', Math.max(2, pz(z0) * 0.12));
    line(ctx, a, b, rgba('#e07040', 0.4), 1);
    let n = 0;
    for (let z = z0; z <= z1; z += step) doorway(ctx, 1, Y + 0.05, z, (n++ * 7) % 5 === 2, true);
  }
  // the overhanging tops of the cliffs, and the smoke and dark up there
  overhang(ctx, r, -1);
  overhang(ctx, r, 1);
  // the cracks in the overhangs' lips the near streams of sand pour from, gold glowing in them
  for (const st of STREAMS) {
    if (st.top < 0) continue;
    ctx.lineCap = 'round';
    const pts: Pt[] = [];
    for (let i = -4; i <= 4; i++) pts.push([st.x + i * 7 + (r() - 0.5) * 5, st.top - 2 - Math.abs(i) * 3 + (r() - 0.5) * 3]);
    for (const [wd, col] of [[6, 'rgba(0,0,0,0.9)'], [2.6, rgba(GOLD.body, 0.65)], [1, rgba(GOLD.white, 0.75)]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = wd;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
    lightPool(ctx, st.x, st.top, 46, 16, '#ffc860', 0.28);
  }
  for (const s of [-1, 1]) {
    const wx = s < 0 ? 0 : W - CORNER - 30;
    vfill(ctx, wx, 0, CORNER + 30, 380, [[0, 'rgba(3,1,3,0.85)'], [0.4, 'rgba(3,1,3,0.45)'], [1, 'rgba(3,1,3,0)']]);
    // the pit's red climbing the cliff from its foot
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 540, 0, 260);
    g.addColorStop(0, rgba('#ff5a26', 0.14));
    g.addColorStop(0.5, rgba('#ff4a20', 0.04));
    g.addColorStop(1, 'rgba(255,70,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(wx, 260, CORNER + 30, 300);
    ctx.restore();
  }
  // the golden sand's light on the cliffs beside the near streams
  for (const s of STREAMS) lightPool(ctx, s.x, s.bot - 160 * s.k, 50 * s.k, 200 * s.k, '#ffb84a', 0.05);
}

// ——— the smoke banks drifting across the chasm (sprites) ———

const SMOKE_FAR: Box = { x: 380, y: 250, w: 1160, h: 230 };
const SMOKE_MID: Box = { x: 160, y: 330, w: 1600, h: 220 };

function smokeBank(ctx: Ctx, b: Box, seed: number, a: number): void {
  const rr = rng(hashStr('tk:smoke' + seed));
  softly(ctx, b, (q) => {
    for (let i = 0; i < 46; i++) {
      const x = b.x + 60 + rr() * (b.w - 120);
      const y = b.y + b.h * (0.35 + rr() * 0.55);
      const rad = 50 + rr() * 110;
      const low = (y - b.y) / b.h;
      const g = q.createRadialGradient(x, y, 0, x, y, rad);
      const col = mix('#3a3440', '#8a3a22', low);
      g.addColorStop(0, rgba(col, a * (0.5 + rr() * 0.5)));
      g.addColorStop(1, rgba(col, 0));
      q.fillStyle = g;
      q.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // (faded out to its box's edges, so it can drift)
    q.globalCompositeOperation = 'destination-in';
    const gx = q.createLinearGradient(b.x, 0, b.x + b.w, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0)');
    gx.addColorStop(0.15, 'rgba(0,0,0,1)');
    gx.addColorStop(0.85, 'rgba(0,0,0,1)');
    gx.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = gx;
    q.fillRect(b.x, b.y, b.w, b.h);
    const gy = q.createLinearGradient(0, b.y, 0, b.y + b.h);
    gy.addColorStop(0, 'rgba(0,0,0,0)');
    gy.addColorStop(0.35, 'rgba(0,0,0,1)');
    gy.addColorStop(0.85, 'rgba(0,0,0,1)');
    gy.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = gy;
    q.fillRect(b.x, b.y, b.w, b.h);
  }, 0.25);
}

// ——— the lava ———

/** The lava's region: from the far shore to our lip. */
const lavaPath = (c: Ctx) => {
  c.beginPath();
  c.moveTo(-10, shoreY(0));
  for (let x = 0; x <= W; x += 8) c.lineTo(x, shoreY(x));
  c.lineTo(W + 10, shoreY(W));
  for (let x = W; x >= 0; x -= 10) c.lineTo(x, lipY(x) + 6);
  c.closePath();
};
const LAVA_BOX: Box = { x: 0, y: 200, w: W, h: 525 };

/** The crust's plates: Voronoi cells (world X, z) of sites spread evenly across the screen and in log depth, so they
 * are about the same width on screen near and far, and foreshortened by the perspective; fixed. */
interface Plate {
  pts: Pt[];
  site: Pt;
  open: boolean;
  tone: number;
  gap: number;
}
const PLATES: Plate[] = (() => {
  const r = rng(hashStr('tk:plates'));
  const nb = 22;
  const b0 = Math.log(9.3);
  const b1 = Math.log(ZF + 1);
  const sites: Pt[] = [];
  for (let j = 0; j < nb; j++) {
    // (bigger plates near us, many small ones far off)
    const na = Math.round(13 + 30 * (j / nb) ** 1.2);
    for (let i = 0; i < na; i++) {
      const z = Math.exp(b0 + ((j + 0.5 + (r() - 0.5) * 0.8) / nb) * (b1 - b0));
      const a = -1.06 + ((i + 0.5 + (r() - 0.5) * 0.85 + (j % 2) * 0.5) / na) * 2.12;
      sites.push([(a * 960 * z) / F, z]);
    }
  }
  const clip = (poly: Pt[], a: Pt, b: Pt): Pt[] => {
    const nx = b[0] - a[0];
    const nz = b[1] - a[1];
    const mx = (a[0] + b[0]) / 2;
    const mz = (a[1] + b[1]) / 2;
    const f = (p: Pt) => (p[0] - mx) * nx + (p[1] - mz) * nz;
    const out: Pt[] = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const fp = f(p);
      const fq = f(q);
      if (fp <= 0) out.push(p);
      if (fp < 0 !== fq < 0 && fp !== fq) {
        const t = fp / (fp - fq);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  };
  return sites.map((s) => {
    const R0 = s[1] * 0.16;
    let poly: Pt[] = [[s[0] - R0, s[1] - R0], [s[0] + R0, s[1] - R0], [s[0] + R0, s[1] + R0], [s[0] - R0, s[1] + R0]];
    for (const o of sites) {
      if (o === s || Math.abs(o[1] - s[1]) > R0 * 2 || Math.abs(o[0] - s[0]) > R0 * 2) continue;
      poly = clip(poly, s, o);
      if (poly.length < 3) break;
    }
    return { pts: poly, site: s, open: r() < 0.04, tone: r(), gap: s[1] * (0.004 + r() * 0.006) };
  });
})();
/** A plate shrunk to leave its seam, on screen. */
function plateScreen(p: Plate, g: number): Pt[] {
  const [cx, cz] = p.site;
  return p.pts.map(([X, z]) => {
    const dx = X - cx;
    const dz = z - cz;
    const l = Math.hypot(dx, dz) || 1;
    const k = Math.max(0, 1 - g / l);
    return P(cx + dx * k, 0, cz + dz * k);
  });
}

/** Smooth value noise (0…1) on a lattice, seeded. */
function vn(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => {
    let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x: number, y: number, seed: number) => vn(x, y, seed) * 0.55 + vn(x * 2.1, y * 2.1, seed + 7) * 0.3 + vn(x * 4.3, y * 4.3, seed + 13) * 0.15;

/** The crust on the lake at (X, z): rafts of it drifting on the molten lava, broken into big slabs and small floes,
 * thicker and more whole away from the heat; open rivers of molten lava between them, widest along our lip (where the
 * head comes up) and round the sand's falls. Crust where it's above 0. */
function crustAt(X: number, z: number): number {
  // (stretched across the flow: the rafts drift side to side, so they're longer than they are deep)
  let n = fbm(X * 0.13 + 3.1, z * 0.32 + 1.7, 41) - 0.39;
  n += (vn(X * 0.55, z * 1.2, 53) - 0.5) * 0.2;
  n -= Math.exp(-(((z - 10) / 1.6) ** 2)) * 0.22;
  for (const s of TK.sand) n -= Math.exp(-(((X - s.X) / (s.z * 0.12)) ** 2 + ((z - s.z) / (s.z * 0.14)) ** 2)) * 0.35;
  n += clamp01((z - 16) / 36) * 0.2 + smooth(4, 14, Math.abs(X)) * 0.06;
  // far off the detail is lost in the smoke: it settles to a crust seamed with thin bright lines
  const far = clamp01((z - 34) / 24);
  return n * (1 - far * 0.6) + far * 0.05;
}

/** The lake's masks on screen (made once): the crust's cover, the hot rim of molten lava along every raft's edge and
 * its glossy meniscus, at half the width (upscaled soft). */
const LAKE = { y0: Math.floor(SHORE_FAR - 2), y1: 712, k: 0.5 };
let lakeMasks: { crust: HTMLCanvasElement; rim: HTMLCanvasElement; gloss: HTMLCanvasElement } | null = null;
function lakeMaskCanvases() {
  if (lakeMasks) return lakeMasks;
  const w = Math.round(W * LAKE.k);
  const h = LAKE.y1 - LAKE.y0;
  const [cc, cq] = makeCanvas(w, h);
  const [rc, rq] = makeCanvas(w, h);
  const [gc, gq] = makeCanvas(w, h);
  const ci = cq.createImageData(w, h);
  const ri = rq.createImageData(w, h);
  const gi = gq.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    const y = LAKE.y0 + j + 0.5;
    const z = zAtY(y);
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / LAKE.k;
      const X = ((x - 960) * z) / F;
      const n = crustAt(X, z);
      const o = (j * w + i) * 4;
      // the crust: a soft-edged cover (its edge sharper near us)
      const e = 0.012 + clamp01((z - 10) / 50) * 0.02;
      ci.data[o + 3] = Math.round(255 * smooth(-e, e, n));
      // the hot rim on the molten side of every edge, and the bright gloss right at it
      const rim = n < 0 ? Math.exp(-((n / 0.07) ** 2)) : Math.exp(-((n / 0.012) ** 2));
      ri.data[o] = 255;
      ri.data[o + 1] = 120;
      ri.data[o + 2] = 40;
      ri.data[o + 3] = Math.round(255 * rim * 0.8);
      const gl = n < 0 ? Math.exp(-(((n + 0.008) / 0.012) ** 2)) : 0;
      gi.data[o] = 255;
      gi.data[o + 1] = 226;
      gi.data[o + 2] = 160;
      gi.data[o + 3] = Math.round(255 * gl * 0.85 * (1 - clamp01((z - 30) / 30)));
    }
  }
  cq.putImageData(ci, 0, 0);
  rq.putImageData(ri, 0, 0);
  gq.putImageData(gi, 0, 0);
  lakeMasks = { crust: cc, rim: rc, gloss: gc };
  return lakeMasks;
}

function lava(ctx: Ctx, r: R): void {
  const m = lakeMaskCanvases();
  const LB: Box = { x: 0, y: LAKE.y0, w: W, h: LAKE.y1 - LAKE.y0 };
  const draw = (c: Ctx, cv: HTMLCanvasElement, op: GlobalCompositeOperation = 'source-over', a = 1) => {
    c.save();
    c.globalCompositeOperation = op;
    c.globalAlpha = a;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(cv, LB.x, LB.y, LB.w, LB.h);
    c.restore();
  };
  ctx.save();
  within(ctx, lavaPath, () => {
    // the molten lava: deep red off in the smoke, orange and then near-yellow towards us, mottled with hotter and
    // cooler currents
    vfill(ctx, 0, SHORE_FAR - 4, W, 290, [[0, '#5a1608'], [0.15, '#7a240a'], [0.45, '#b03a14'], [0.8, '#d4521a'], [1, '#e4661e']]);
    lay(ctx, noiseMask(10, 251, { cover: 0.45, soft: 0.6, col: '#ffb040', w: 200, h: 26 }), { x: 0, y: SHORE_FAR, w: W, h: 290 }, 0.45);
    lay(ctx, noiseMask(14, 252, { cover: 0.4, soft: 0.6, col: '#8a1a08', w: 260, h: 30 }), { x: 0, y: SHORE_FAR, w: W, h: 290 }, 0.4);
    // slow flow lines: long ribbons of brighter and darker melt drifting across the lake, in its perspective
    ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const z = 10 + (r() ** 1.6) * 40;
      const k = pz(z);
      const X0 = (r() - 0.5) * 2 * ((960 * z) / F) * 1.1;
      const len = (3 + r() * 9) * (z / 14);
      const ph = r() * 9;
      const hot = r() < 0.5;
      ctx.strokeStyle = hot ? rgba('#ffc860', 0.1 + r() * 0.12) : rgba('#6a1406', 0.12 + r() * 0.12);
      ctx.lineWidth = Math.max(0.8, k * (0.03 + r() * 0.05));
      ctx.beginPath();
      for (let t = 0; t <= 1.001; t += 0.05) {
        const X = X0 + len * t;
        const zz = z + Math.sin(t * 5 + ph) * 0.25 * (z / 14);
        const [px, py] = P(X, 0, zz);
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // the heat's bloom over the open lava: along our lip and round the sand's falls
    lightPool(ctx, 960, 676, 980, 46, '#ffb050', 0.22);
    for (const st of STREAMS) lightPool(ctx, st.x, st.bot, 140 * st.k, 26 * st.k, '#ffc060', 0.3);

    // the crust: its own layer, cut to the rafts
    const [cc, cq] = makeCanvas(LB.w, LB.h);
    cq.translate(-LB.x, -LB.y);
    vfill(cq, 0, LB.y, W, LB.h, [[0, '#1c0c0c'], [0.3, '#1e0b09'], [1, '#2a0e0a']]);
    lay(cq, drift('#3a1610', '#070203', 9, 257, 180, 30), LB, 0.85);
    lay(cq, noiseMask(18, 263, { cover: 0.38, soft: 0.25, col: '#4a1e16', w: 300, h: 40 }), LB, 0.5);
    // its cracks: the old plates' seams, glowing faint red through the cooling skin
    cq.lineJoin = 'round';
    // (only some of each plate's edges, each bent: cracks wander, they don't tile)
    for (const p of PLATES) {
      const sp = plateScreen(p, 0);
      if (sp.every(([, y]) => y > LB.y + LB.h || y < LB.y)) continue;
      const my = sp.reduce((a2, b2) => a2 + b2[1], 0) / sp.length;
      const k = pz(zAtY(my));
      const near = 0.4 + 0.6 * clamp01((my - SHORE_FAR) / 160);
      for (let e = 0; e < sp.length; e++) {
        if (r() < 0.5) continue;
        const [ax, ay] = sp[e];
        const [bx, by] = sp[(e + 1) % sp.length];
        const hot = r() < 0.25;
        cq.strokeStyle = rgba(hot ? '#ff7a2a' : '#8a280c', (hot ? 0.32 : 0.2) * near);
        cq.lineWidth = Math.max(0.6, k * (hot ? 0.03 : 0.02));
        cq.beginPath();
        cq.moveTo(ax, ay);
        cq.quadraticCurveTo((ax + bx) / 2 + (r() - 0.5) * k * 0.3, (ay + by) / 2 + (r() - 0.5) * k * 0.06, bx, by);
        cq.stroke();
      }
    }
    // the faint gleam of the cooling skin, lit from the lava round it, and its pocks
    vfill(cq, 0, LB.y, W, LB.h, [[0, 'rgba(90,40,40,0)'], [1, 'rgba(255,120,60,0.08)']]);
    cq.setTransform(1, 0, 0, 1, 0, 0);
    cq.globalCompositeOperation = 'destination-in';
    cq.imageSmoothingEnabled = true;
    cq.imageSmoothingQuality = 'high';
    cq.drawImage(m.crust, 0, 0, LB.w, LB.h);
    ctx.drawImage(cc, LB.x, LB.y);
    // the molten rim along every raft and floe, its glossy meniscus
    draw(ctx, m.rim, 'lighter', 0.55);
    draw(ctx, m.gloss, 'lighter', 0.7);

    // the far lake lost in its own smoke
    vfill(ctx, 0, SHORE_FAR - 4, W, 110, [[0, rgba('#5a1e16', 0.8)], [0.4, rgba('#4a1a12', 0.4)], [1, 'rgba(74,26,18,0)']]);
    // calm over the middle, behind the lanes
    const c = ctx.createRadialGradient(960, 590, 0, 960, 590, 560);
    c.addColorStop(0, 'rgba(16,5,4,0.32)');
    c.addColorStop(1, 'rgba(16,5,4,0)');
    ctx.fillStyle = c;
    ctx.fillRect(0, SHORE_FAR, W, 300);
    // where the sand pours in: a gold-white flare in the lava
    for (const st of STREAMS) {
      lightPool(ctx, st.x, st.bot, 70 * st.k, 14 * st.k, '#ffb040', 0.4);
      lightPool(ctx, st.x, st.bot, 22 * st.k, 5 * st.k, '#fff0c0', 0.55);
    }
    // the meniscus along our lip: lava lapping hot against the rock
    for (const [w, col] of [[10, rgba('#ff7a2a', 0.35)], [4, rgba('#ffc060', 0.5)], [1.6, rgba('#fff0c0', 0.55)]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, lipY(x) - 1);
      ctx.stroke();
    }
    // and along the far shore and the cliffs' feet
    ctx.strokeStyle = rgba('#ff9a3a', 0.4);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, shoreY(x) + 1);
    ctx.stroke();
  });
  ctx.restore();
  // the smoke rising off it, lit red from below, against the cliffs' feet and the far wall
  softly(ctx, { x: 0, y: 150, w: W, h: 420 }, (q) => {
    for (let i = 0; i < 30; i++) {
      const x = r() * W;
      const y = shoreY(x) - 10 - r() * 80;
      const rr = 70 + r() * 140;
      const g = q.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, rgba('#8a2a18', 0.26));
      g.addColorStop(1, 'rgba(138,42,24,0)');
      q.fillStyle = g;
      q.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
  }, 0.2, 'lighter');
}

// ——— the cliffs' feet: talus of broken columns sloping into the lava ———

const SHORE_BOX: Box = { x: 0, y: 300, w: W, h: 420 };

/** A slope of fallen blocks against a cliff's foot (s: which side), from the corner of the far wall towards us. */
function talus(ctx: Ctx, r: R, s: -1 | 1): void {
  const top: Pt[] = [];
  const toe: Pt[] = [];
  for (let z = 19; z <= ZF + 0.5; z += 0.8) {
    const hgt = 2.2 + Math.sin(z * 0.45 + s) * 0.9 + Math.sin(z * 1.3) * 0.35;
    const wd = 3.2 + Math.sin(z * 0.31 + s * 2) * 1.2;
    top.push(P(s * (XW - 1.2), hgt, z));
    toe.push(P(s * (XW - 1.2 - wd), 0, z));
  }
  const pts = [...top, ...toe.slice().reverse()];
  const path = polyPath(pts);
  ctx.fillStyle = '#120c10';
  path(ctx);
  ctx.fill();
  within(ctx, path, () => {
    const bb = boxOfPts(pts, 0);
    // the blocks: broken lengths of column tumbled together, each lit on its upper edge and red from the lava below,
    // smaller with distance
    for (let i = 0; i < 260; i++) {
      const t = r();
      const z = 19 + t * t * (ZF - 19);
      const k = pz(z);
      const u = r();
      const hgt = (2.2 + Math.sin(z * 0.45 + s) * 0.9) * (1 - u);
      const X = s * (XW - 1.2 - u * (3.2 + Math.sin(z * 0.31 + s * 2) * 1.2));
      const [bx, by] = P(X, hgt, z);
      const w = (0.5 + r() * 0.8) * k;
      const h = (0.3 + r() * 0.5) * k;
      const ang = (r() - 0.5) * 0.8;
      const heat = 1 - u * 0.6;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(ang);
      ctx.fillStyle = mix(mix('#1a1418', '#2e2630', r()), '#6a2414', clamp01((1 - hgt / 3.5) * 0.7 * heat));
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(w * 0.3, -h / 2 - h * 0.15);
      ctx.lineTo(w / 2, -h * 0.1);
      ctx.lineTo(w * 0.45, h / 2);
      ctx.lineTo(-w / 2, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(2,1,3,0.7)';
      ctx.lineWidth = Math.max(0.6, k * 0.02);
      ctx.stroke();
      line(ctx, [-w / 2, -h / 2], [w * 0.3, -h / 2 - h * 0.15], rgba('#c87050', 0.18 + heat * 0.15), Math.max(0.6, k * 0.02));
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, bb.y, 0, bb.y + bb.h);
    g.addColorStop(0, 'rgba(255,80,30,0)');
    g.addColorStop(1, rgba('#ff5a24', 0.22));
    ctx.fillStyle = g;
    ctx.fillRect(bb.x, bb.y, bb.w, bb.h);
    ctx.restore();
    // far off, in the haze
    const n = ctx.createLinearGradient(s < 0 ? 0 : W, 0, s < 0 ? CORNER : W - CORNER, 0);
    n.addColorStop(0, 'rgba(60,20,16,0)');
    n.addColorStop(1, 'rgba(60,20,16,0.45)');
    ctx.fillStyle = n;
    ctx.fillRect(bb.x, bb.y, bb.w, bb.h);
  });
  // hot where it meets the lava
  ctx.strokeStyle = rgba('#ffa040', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  toe.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function shore(ctx: Ctx, r: R): void {
  talus(ctx, r, -1);
  talus(ctx, r, 1);
}

// ——— the broken column (left) ———

const COL = { X: -19.2, z: 38, rad: 0.78, top: 4.4, sc: 2.7 };
const COL_BOX: Box = (() => {
  const k = pz(COL.z) * COL.sc;
  const [x] = P(COL.X, 0, COL.z);
  const y0 = sy((COL.top + 0.6) * COL.sc, COL.z);
  return { x: Math.floor(x - COL.rad * k - 70), y: Math.floor(y0), w: Math.ceil(COL.rad * k * 2 + 170), h: Math.ceil(lavaY(COL.z - 1.6 * COL.sc) - y0 + 14) };
})();

function column(ctx: Ctx, r: R): void {
  const k = pz(COL.z) * COL.sc;
  const [x, yb] = P(COL.X, -0.2, COL.z);
  const rad = COL.rad * k;
  const yt = sy(COL.top * COL.sc, COL.z);
  // its broken top: jagged, higher at the back left
  const jag: Pt[] = [];
  const nj = 15;
  for (let i = 0; i <= nj; i++) {
    const t = i / nj;
    const bx = x - rad + t * rad * 2;
    const bump = Math.sin(t * 7.3 + 1) * 0.16 + Math.sin(t * 17) * 0.08 + (1 - t) ** 1.5 * 0.9 + (i % 2 ? 0.12 : -0.05);
    jag.push([bx, yt - bump * k + (r() - 0.5) * 8]);
  }
  const shaft: Pt[] = [[x - rad, yb], ...jag, [x + rad, yb]];
  const path = polyPath(shaft);
  // its shadow on the far wall behind (the light comes up from the lava in front)
  ctx.save();
  ctx.translate(14, -22);
  ctx.fillStyle = 'rgba(2,1,3,0.35)';
  path(ctx);
  ctx.fill();
  ctx.restore();
  // the drum: fluted, its curve lit from the pit (from the right, the middle of the cavern) and below
  const g = ctx.createLinearGradient(x - rad, 0, x + rad, 0);
  g.addColorStop(0, '#0c0a0e');
  g.addColorStop(0.3, '#24202a');
  g.addColorStop(0.62, '#3a3238');
  g.addColorStop(0.88, '#6a4038');
  g.addColorStop(1, '#2a1c1c');
  ctx.fillStyle = g;
  path(ctx);
  ctx.fill();
  within(ctx, path, () => {
    // the flutes: concave channels, each shaded on its left inside, lit on its right
    const nf = 14;
    for (let i = 0; i < nf; i++) {
      const a0 = -Math.PI / 2 + (i / nf) * Math.PI;
      const a1 = -Math.PI / 2 + ((i + 1) / nf) * Math.PI;
      const fx0 = x + Math.sin(a0) * rad;
      const fx1 = x + Math.sin(a1) * rad;
      const w = fx1 - fx0;
      const lit = clamp01(Math.sin((a0 + a1) / 2) * 0.7 + 0.4);
      const fg = ctx.createLinearGradient(fx0, 0, fx1, 0);
      fg.addColorStop(0, rgba('#000000', 0.5));
      fg.addColorStop(0.4, 'rgba(0,0,0,0.05)');
      fg.addColorStop(0.8, rgba('#d8a090', 0.1 * lit));
      fg.addColorStop(1, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = fg;
      ctx.fillRect(fx0, yt - 60, w, yb - yt + 60);
      // the ridge between two flutes: a thin lit arris, warmer low down
      const rg = ctx.createLinearGradient(0, yt, 0, yb);
      rg.addColorStop(0, rgba('#a89aa8', 0.05 * lit));
      rg.addColorStop(1, rgba('#ff9a6a', 0.3 * lit));
      ctx.strokeStyle = rg;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(fx1, yt - 60);
      ctx.lineTo(fx1, yb);
      ctx.stroke();
    }
    // the drums' joints, a shallow curve each, and a chipped one
    for (const Y of [1.6, 3.2]) {
      const jy = sy(Y * COL.sc, COL.z);
      ctx.strokeStyle = 'rgba(3,1,3,0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, jy, rad, rad * 0.06, 0, 0, Math.PI);
      ctx.stroke();
    }
    grain(ctx, { x: x - rad, y: yt - 60, w: rad * 2, h: yb - yt + 60 }, 'stone', 0.3, 1.2);
    lay(ctx, noiseMask(4, 271, { cover: 0.4, soft: 0.4, col: '#06030a', w: 20, h: 60 }), { x: x - rad, y: yt - 60, w: rad * 2, h: yb - yt + 60 }, 0.45);
    // soot from the top, the lava's red climbing from its foot
    vfill(ctx, x - rad, yt - 60, rad * 2, (yb - yt) * 0.6, [[0, 'rgba(3,1,3,0.7)'], [1, 'rgba(3,1,3,0)']]);
    ctx.globalCompositeOperation = 'lighter';
    vfill(ctx, x - rad, yb - (yb - yt) * 0.5, rad * 2, (yb - yt) * 0.5, [[0, 'rgba(255,80,30,0)'], [1, 'rgba(255,90,40,0.25)']]);
    ctx.globalCompositeOperation = 'source-over';
    // a crack up it from the break
    crack(ctx, r, x - rad * 0.2, yt + 6, 1.7, (yb - yt) * 0.45, { w: 2, a: 0.7, col: '#030103', lip: '#ff7a3a' });
    crack(ctx, r, x + rad * 0.5, yt + 30, 1.9, (yb - yt) * 0.3, { w: 1.6, a: 0.6, col: '#030103', lip: '#ff7a3a' });
    // weathering: the flutes' ridges worn and chipped, stains run down from the break, pocks of fallen fragments
    for (let i = 0; i < 26; i++) {
      const cx2 = x - rad + r() * rad * 2;
      const cy2 = yt + r() * (yb - yt) * 0.9;
      const cs = (0.04 + r() * 0.1) * k;
      ctx.fillStyle = 'rgba(4,2,4,0.55)';
      ctx.beginPath();
      ctx.moveTo(cx2 - cs, cy2);
      ctx.lineTo(cx2 + cs * 0.4, cy2 - cs * 0.8);
      ctx.lineTo(cx2 + cs, cy2 + cs * 0.3);
      ctx.lineTo(cx2, cy2 + cs * 0.6);
      ctx.closePath();
      ctx.fill();
      line(ctx, [cx2 - cs, cy2 + 1], [cx2, cy2 + cs * 0.6 + 1], rgba('#ff8a5a', 0.18), 1);
    }
    for (let i = 0; i < 10; i++) streaks(ctx, r, x - rad + r() * rad * 2, yt + r() * 40, 6 + r() * 14, (yb - yt) * (0.2 + r() * 0.4), '#050204', 0.2, 3);
  });
  ctx.strokeStyle = 'rgba(2,1,3,0.9)';
  ctx.lineWidth = 1.6;
  path(ctx);
  ctx.stroke();
  // the break's rough face, its back edge rimmed by the glow beyond
  ctx.strokeStyle = rgba('#ff8a4a', 0.35);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  jag.forEach(([px, py], i) => (i ? ctx.lineTo(px, py + 1.5) : ctx.moveTo(px, py + 1.5)));
  ctx.stroke();
  // the bronze band round its foot, a ring on it and the stub of a chain
  const by = sy(0.75 * COL.sc, COL.z);
  const bh = 0.32 * k;
  const bg = ctx.createLinearGradient(x - rad, 0, x + rad, 0);
  bg.addColorStop(0, mix(BRZ.deep, BRZ.green, 0.3));
  bg.addColorStop(0.4, mix(BRZ.shade, BRZ.green, 0.35));
  bg.addColorStop(0.8, mix(BRZ.body, '#ff7a3a', 0.3));
  bg.addColorStop(1, BRZ.shade);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(x - rad - 2, by - bh / 2);
  ctx.ellipse(x, by - bh / 2, rad + 2, rad * 0.08, 0, Math.PI, 0, true);
  ctx.lineTo(x + rad + 2, by + bh / 2);
  ctx.ellipse(x, by + bh / 2, rad + 2, rad * 0.08, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(2,1,3,0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const t = -0.85 + (i / 6) * 1.7;
    ctx.fillStyle = rgba(BRZ.lit, 0.35 + t * 0.2);
    ctx.beginPath();
    ctx.arc(x + t * rad, by + rad * 0.07 * Math.sqrt(1 - t * t), 2.2, 0, P2);
    ctx.fill();
  }
  // the drum fallen beside it, half sunk in the lava, lying towards us
  const dz = COL.z - 1.3 * COL.sc;
  const dk = pz(dz) * COL.sc;
  const [dx, dy] = P(COL.X + 1.05 * COL.sc, 0.05, dz);
  const dr = 0.62 * dk;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.rotate(-0.12);
  const side: Pt[] = [[-dr * 1.3, 0], [-dr * 1.3, -dr * 0.62], [dr * 0.2, -dr * 0.7], [dr * 0.2, 0]];
  const sg = ctx.createLinearGradient(0, -dr * 0.7, 0, 0);
  sg.addColorStop(0, '#2a2228');
  sg.addColorStop(1, '#8a3a1e');
  ctx.fillStyle = sg;
  polyPath(side)(ctx);
  ctx.fill();
  for (let i = 1; i < 6; i++) line(ctx, [-dr * 1.3, -dr * 0.12 * i], [dr * 0.2, -dr * 0.13 * i], 'rgba(0,0,0,0.28)', 1.4);
  // its broken face towards us: the flutes' scallops round its edge
  ctx.fillStyle = '#3a2a2a';
  ctx.beginPath();
  ctx.ellipse(dr * 0.2, -dr * 0.35, dr * 0.3, dr * 0.42, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(dr * 0.2, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(2,1,3,0.85)';
  ctx.lineWidth = 1.2;
  polyPath(side)(ctx);
  ctx.stroke();
  ctx.restore();
  lightPool(ctx, dx - dr * 0.5, dy, dr * 1.6, dr * 0.25, '#ff8a3a', 0.45);
  // where the column stands in the lava: hot round its foot
  lightPool(ctx, x, yb - 2, rad * 1.4, rad * 0.18, '#ffa040', 0.5);
  line(ctx, [x - rad, yb - 3], [x + rad, yb - 3], rgba('#ffc060', 0.6), 2);
}

// ——— the toppled statue (right): its foot still standing on the plinth ———

const STAT = { X: 17.4, z: 38, plinth: 0.9, shin: 3.25, sc: 3.1 };
const STAT_BOX: Box = (() => {
  const k = pz(STAT.z) * STAT.sc;
  const [x] = P(STAT.X, 0, STAT.z);
  const y0 = sy((STAT.shin + 0.3) * STAT.sc, STAT.z);
  return { x: Math.floor(x - 2.4 * k - 60), y: Math.floor(y0), w: Math.ceil(3.9 * k + 120), h: Math.ceil(lavaY(STAT.z - 2.6 * STAT.sc) - y0 + 16) };
})();
/** The statue's stone: pale marble gone grey, lit warm from the lava below. */
const MARB = { shade: '#1e181a', body: '#3e3436', lit: '#5e5250', hot: '#9a4a30' };

function statue(ctx: Ctx, r: R): void {
  const k = pz(STAT.z) * STAT.sc;
  const SC = STAT.sc;
  const [x, yb] = P(STAT.X, -0.2, STAT.z);
  const yp = sy(STAT.plinth * SC, STAT.z);
  // the plinth: two stepped blocks of basalt
  const steps: [number, number, number][] = [[1.35, -0.2, 0.45], [1.15, 0.45, STAT.plinth]];
  for (const [hw0, Y00, Y10] of steps) {
    const hw = hw0 * SC;
    const Y0 = Y00 * SC;
    const Y1 = Y10 * SC;
    const fy0 = sy(Y0, STAT.z - hw * 0.5);
    const fy1 = sy(Y1, STAT.z - hw * 0.5);
    const fx0 = sx(STAT.X - hw, STAT.z - hw * 0.5);
    const fx1 = sx(STAT.X + hw, STAT.z - hw * 0.5);
    // its top, seen from above
    const top: Pt[] = [[fx0, fy1], [fx1, fy1], [sx(STAT.X + hw, STAT.z + hw * 0.5), sy(Y1, STAT.z + hw * 0.5)], [sx(STAT.X - hw, STAT.z + hw * 0.5), sy(Y1, STAT.z + hw * 0.5)]];
    ctx.fillStyle = '#3a2c30';
    polyPath(top)(ctx);
    ctx.fill();
    ctx.strokeStyle = rgba('#ff8a4a', 0.3);
    ctx.lineWidth = 1;
    line(ctx, top[2], top[3], rgba('#ff7a3a', 0.35), 1);
    // its front face, lit from below; its left side (towards the middle of the cavern) lit more
    const front: Pt[] = [[fx0, fy0], [fx1, fy0], [fx1, fy1], [fx0, fy1]];
    const g = ctx.createLinearGradient(0, fy1, 0, fy0);
    g.addColorStop(0, '#1e161a');
    g.addColorStop(1, '#7a2a18');
    ctx.fillStyle = g;
    polyPath(front)(ctx);
    ctx.fill();
    const lside: Pt[] = [[fx0, fy0], [fx0, fy1], top[3], [sx(STAT.X - hw, STAT.z + hw * 0.5), sy(Y0, STAT.z + hw * 0.5)]];
    const g2 = ctx.createLinearGradient(0, fy1, 0, fy0);
    g2.addColorStop(0, '#2a1a1c');
    g2.addColorStop(1, '#a8401c');
    ctx.fillStyle = g2;
    polyPath(lside)(ctx);
    ctx.fill();
    ctx.strokeStyle = 'rgba(2,1,3,0.85)';
    ctx.lineWidth = 1.2;
    polyPath(front)(ctx);
    ctx.stroke();
    polyPath(lside)(ctx);
    ctx.stroke();
    // its face: worn stone, a band of running waves carved along it, cracked, the lava's red rising on it
    within(ctx, polyPath(front), () => {
      const fb = boxOfPts(front, 0);
      lay(ctx, drift('#3a2a2a', '#080406', 3, 331, 40, 16), fb, 0.5);
      grain(ctx, fb, 'stone', 0.35, 1.1);
      const wy = (fy0 + fy1) / 2;
      const amp = (fy0 - fy1) * 0.16;
      ctx.strokeStyle = 'rgba(4,2,4,0.6)';
      ctx.lineWidth = Math.max(1.2, amp * 0.35);
      ctx.beginPath();
      for (let xx = fx0; xx <= fx1; xx += 2) {
        const tt = (xx - fx0) / Math.max(1, amp * 3);
        const yy = wy + Math.sin(tt * P2) * amp;
        if (xx === fx0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
      line(ctx, [fx0, wy - amp * 1.8], [fx1, wy - amp * 1.8], 'rgba(4,2,4,0.5)', 1.2);
      line(ctx, [fx0, wy + amp * 1.8], [fx1, wy + amp * 1.8], 'rgba(4,2,4,0.5)', 1.2);
      crack(ctx, r, fx0 + (fx1 - fx0) * 0.7, fy1 + 2, 1.9, (fy0 - fy1) * 1.2, { w: 1.6, a: 0.7, col: '#040203', lip: '#ff8a5a' });
      chips(ctx, r, fx0, fx1, fy1 + 1, 8, '#040203', 3);
    });
    // a moulding: a lit line under the top's edge
    line(ctx, [fx0, fy1 + 3], [fx1, fy1 + 3], rgba('#ff9a5a', 0.25), 1.2);
  }
  // the foot, front on (its toes to us), on the plinth: broken off at the shin
  const fw = 1.85 * k * 0.5;
  const footY = yp + 0.25 * k * 0.3;
  const shinT = sy(STAT.shin * SC, STAT.z);
  const ankY = sy((STAT.plinth + 1.05) * SC, STAT.z);
  const shinW = 0.62 * k;
  // the silhouette: the shin's column, flaring to the ankle and the foot, the toes along its front
  const sil = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - shinW, shinT + 6);
    // the broken top: jagged
    const bt: number[] = [6, -4, 2, -10, -2, 4, -6, 0];
    bt.forEach((d, i) => c.lineTo(x - shinW + (i / (bt.length - 1)) * shinW * 2, shinT + d));
    c.bezierCurveTo(x + shinW * 1.02, shinT + (ankY - shinT) * 0.5, x + shinW * 0.9, ankY - 6, x + shinW * 1.15, ankY + 10);
    c.bezierCurveTo(x + fw * 0.95, ankY + (footY - ankY) * 0.45, x + fw * 1.05, footY - 18, x + fw, footY - 6);
    c.lineTo(x + fw, footY);
    c.lineTo(x - fw, footY);
    c.lineTo(x - fw * 1.02, footY - 10);
    c.bezierCurveTo(x - fw * 1.05, footY - 30, x - fw * 0.85, ankY + 6, x - shinW * 1.12, ankY + 6);
    c.bezierCurveTo(x - shinW * 0.92, ankY - 8, x - shinW * 1.02, shinT + (ankY - shinT) * 0.5, x - shinW, shinT + 6);
    c.closePath();
  };
  // its shadow up the wall behind
  ctx.save();
  ctx.translate(10, -18);
  ctx.fillStyle = 'rgba(2,1,3,0.35)';
  sil(ctx);
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(x - fw, 0, x + fw, 0);
  g.addColorStop(0, MARB.lit);
  g.addColorStop(0.35, MARB.body);
  g.addColorStop(0.8, MARB.shade);
  g.addColorStop(1, '#1a1416');
  ctx.fillStyle = g;
  sil(ctx);
  ctx.fill();
  within(ctx, sil, () => {
    const bb = { x: x - fw - 4, y: shinT - 14, w: fw * 2 + 8, h: footY - shinT + 18 };
    // the lava's light from below and in front, the dark of the cavern above
    vfill(ctx, bb.x, bb.y, bb.w, bb.h, [[0, 'rgba(4,2,4,0.55)'], [0.45, 'rgba(4,2,4,0.15)'], [0.8, rgba('#c8501e', 0.12)], [1, rgba('#ff6a2a', 0.35)]]);
    lay(ctx, drift('#8a7a74', '#2a2022', 3, 281, 24, 40), bb, 0.35);
    grain(ctx, bb, 'stone', 0.35, 1);
    // the shin's roundness: shade on its right, a lit edge on its left
    const sg = ctx.createLinearGradient(x - shinW, 0, x + shinW, 0);
    sg.addColorStop(0, rgba('#c8a090', 0.18));
    sg.addColorStop(0.5, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = sg;
    ctx.fillRect(x - shinW, shinT - 10, shinW * 2, ankY - shinT + 10);
    // the ankle bones
    for (const s of [-1, 1]) {
      ctx.fillStyle = s < 0 ? rgba('#c8a090', 0.16) : 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(x + s * shinW * 0.95, ankY + 2, shinW * 0.22, shinW * 0.28, 0, 0, P2);
      ctx.fill();
    }
    // the instep rising to the ankle: shaded towards its far side
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x + fw * 0.35, ankY + (footY - ankY) * 0.5, fw * 0.55, (footY - ankY) * 0.45, 0, 0, P2);
    ctx.fill();
    // the sandal: a strap across the instep, the knot of its thongs on top (our own knot, a ring tied in three)
    const sy0 = ankY + (footY - ankY) * 0.42;
    ctx.strokeStyle = 'rgba(20,10,8,0.6)';
    ctx.lineWidth = 0.12 * k;
    ctx.beginPath();
    ctx.moveTo(x - fw, sy0 + 10);
    ctx.quadraticCurveTo(x, sy0 - 12, x + fw, sy0 + 10);
    ctx.stroke();
    ctx.strokeStyle = rgba('#d8b8a0', 0.22);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - fw, sy0 + 10 - 0.05 * k);
    ctx.quadraticCurveTo(x, sy0 - 12 - 0.05 * k, x + fw, sy0 + 10 - 0.05 * k);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,10,8,0.55)';
    ctx.lineWidth = 0.08 * k;
    ctx.beginPath();
    ctx.moveTo(x - shinW, ankY + 8);
    ctx.lineTo(x, sy0 - 4);
    ctx.lineTo(x + shinW, ankY + 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,10,8,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, sy0 - 2, 0.12 * k, 0, P2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i / 3) * P2;
      line(ctx, [x + Math.cos(a) * 0.12 * k, sy0 - 2 + Math.sin(a) * 0.12 * k], [x + Math.cos(a) * 0.2 * k, sy0 - 2 + Math.sin(a) * 0.2 * k], 'rgba(20,10,8,0.55)', 2);
    }
  });
  ctx.strokeStyle = 'rgba(2,1,3,0.9)';
  ctx.lineWidth = 1.6;
  sil(ctx);
  ctx.stroke();
  // the toes along the front: five, each a rounded mass with its nail, the big one chipped
  const toes: [number, number, number][] = [[-0.74, 0.3, 0.27], [-0.32, 0.24, 0.22], [0.04, 0.22, 0.2], [0.38, 0.2, 0.18], [0.68, 0.17, 0.15]];
  for (const [t, hgt, wdt] of toes) {
    const tx = x + t * fw;
    const tw = wdt * fw;
    const th = hgt * k;
    const tp = (c: Ctx) => {
      c.beginPath();
      c.moveTo(tx - tw, footY);
      c.bezierCurveTo(tx - tw * 1.05, footY - th * 0.9, tx - tw * 0.6, footY - th * 1.15, tx, footY - th * 1.12);
      c.bezierCurveTo(tx + tw * 0.6, footY - th * 1.15, tx + tw * 1.05, footY - th * 0.9, tx + tw, footY);
      c.closePath();
    };
    const tg = ctx.createLinearGradient(0, footY - th * 1.15, 0, footY);
    tg.addColorStop(0, mix(MARB.body, MARB.lit, t < 0 ? 0.4 : 0));
    tg.addColorStop(0.6, MARB.body);
    tg.addColorStop(1, mix(MARB.hot, MARB.body, 0.3));
    ctx.fillStyle = tg;
    tp(ctx);
    ctx.fill();
    ctx.strokeStyle = 'rgba(2,1,3,0.85)';
    ctx.lineWidth = 1.2;
    tp(ctx);
    ctx.stroke();
    // its nail, seen from the front: a flat shield on its top
    ctx.fillStyle = rgba('#c8b0a0', 0.25);
    ctx.beginPath();
    ctx.ellipse(tx, footY - th * 0.78, tw * 0.5, th * 0.22, 0, 0, P2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,16,12,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // the big toe's broken corner
  const bx = x - 0.74 * fw - 0.27 * fw * 0.5;
  ctx.fillStyle = '#2a2022';
  ctx.beginPath();
  ctx.moveTo(bx - 6, footY - 0.3 * k * 1.05);
  ctx.lineTo(bx + 4, footY - 0.3 * k * 1.1);
  ctx.lineTo(bx + 1, footY - 0.3 * k * 0.7);
  ctx.closePath();
  ctx.fill();
  // the shin's broken top: rough, rimmed by the glow behind
  line(ctx, [x - shinW, shinT + 4], [x + shinW, shinT + 2], rgba('#ff8a4a', 0.35), 1.2);
  crack(ctx, r, x + shinW * 0.2, shinT + 8, 1.4, (ankY - shinT) * 0.6, { w: 1.6, a: 0.6, col: '#120a0a', lip: '#ff8a5a' });
  // contact: the foot on its plinth
  crevice(ctx, x - fw, x + fw, footY, -6, 0.5, '#000000');
  // the rest of him toppled long ago: broken pieces of the marble half sunk round the plinth's foot
  for (const [dx, dz, w, h] of [[-1.7, -1.0, 0.42, 0.3], [-2.3, -0.3, 0.3, 0.22], [1.4, -1.2, 0.36, 0.26]] as const) {
    const [px, py] = P(STAT.X + dx * SC, 0, STAT.z + dz * SC);
    const kk = pz(STAT.z + dz * SC) * SC;
    const pts: Pt[] = [[px - w * kk, py], [px - w * kk * 0.7, py - h * kk], [px + w * kk * 0.2, py - h * kk * 1.15], [px + w * kk, py - h * kk * 0.4], [px + w * kk * 0.9, py]];
    const pg = ctx.createLinearGradient(0, py - h * kk, 0, py);
    pg.addColorStop(0, MARB.body);
    pg.addColorStop(1, MARB.hot);
    ctx.fillStyle = pg;
    polyPath(pts)(ctx);
    ctx.fill();
    ctx.strokeStyle = 'rgba(2,1,3,0.85)';
    ctx.lineWidth = 1.2;
    polyPath(pts)(ctx);
    ctx.stroke();
    line(ctx, [px - w * kk, py - 1], [px + w * kk * 0.9, py - 1], rgba('#ffc060', 0.6), 1.6);
  }
  lightPool(ctx, x, yb - 2, 1.5 * k, 0.12 * k, '#ffa040', 0.45);
}


// ——— the sand: a stream of falling grains (a frame of its loop), and its splash ———

const SAND_F = { w: 40, h: 192 };
/** One frame of a falling stream of sand (tiles vertically): a gold core with clumps riding down it, loose grains,
 * glints. The pattern moves down a full frame's height over the loop. */
function sandFrame(c: Ctx, ph: number, seed: number, o: { top?: boolean; foot?: boolean } = {}): void {
  const rr = rng(hashStr('tk:sand' + seed));
  const { w, h } = SAND_F;
  const cx = w / 2;
  const fade = (y: number) => (o.top ? smooth(0, h * 0.7, y) : 1) * (o.foot ? 1 - smooth(h * 0.3, h, y) : 1);
  const spread = (y: number) => (o.foot ? 1 + (y / h) * 1.6 : 1);
  // the core: a smooth ribbon of pouring sand, a little denser where clumps ride down it, its edges soft and frayed
  const g = c.createLinearGradient(-9, 0, 9, 0);
  g.addColorStop(0, rgba(GOLD.deep, 0));
  g.addColorStop(0.25, rgba(GOLD.body, 0.35));
  g.addColorStop(0.45, rgba(GOLD.lit, 0.9));
  g.addColorStop(0.6, rgba(GOLD.body, 0.75));
  g.addColorStop(0.8, rgba('#8a5a18', 0.3));
  g.addColorStop(1, rgba(GOLD.deep, 0));
  c.fillStyle = g;
  for (let y = 0; y < h; y++) {
    let dens = 0;
    for (let q = 0; q < 3; q++) {
      const cy = (((q + 0.3 * Math.sin(q * 2.1 + seed)) / 3 + ph) % 1) * h;
      for (const yy of [cy - h, cy, cy + h]) dens += Math.exp(-(((y - yy) / 22) ** 2));
    }
    const sp = spread(y) * (0.85 + dens * 0.25);
    c.globalAlpha = clamp01((0.62 + dens * 0.25) * fade(y));
    c.save();
    c.translate(cx, 0);
    c.scale(sp, 1);
    c.fillRect(-9, y, 18, 1.05);
    c.restore();
  }
  c.globalAlpha = 1;
  // loose grains drifting off its edges, soft
  for (let i = 0; i < 46; i++) {
    const off = (rr() + rr() - 1) * 11;
    const y0 = rr() * h;
    const a = 0.25 + rr() * 0.4;
    const y = (y0 + ph * h) % h;
    for (const yy of [y - h, y]) {
      const f = fade(Math.max(0, Math.min(h, yy)));
      if (f <= 0.01) continue;
      c.fillStyle = rgba(rr() < 0.3 ? GOLD.white : GOLD.lit, a * f);
      c.beginPath();
      c.ellipse(cx + off * spread(yy), yy, 0.6, 1.6, 0, 0, P2);
      c.fill();
    }
  }
  // a glint or two: grains flashing as they turn
  for (let i = 0; i < 3; i++) {
    const off = (rr() - 0.5) * 6;
    const y = (rr() * h + ph * h) % h;
    const tw = Math.max(0, Math.sin((ph * 2 + rr()) * P2));
    if (tw < 0.5) continue;
    const gl = c.createRadialGradient(cx + off, y, 0, cx + off, y, 3);
    gl.addColorStop(0, rgba(GOLD.white, 0.8 * tw * fade(y)));
    gl.addColorStop(1, rgba(GOLD.white, 0));
    c.fillStyle = gl;
    c.fillRect(cx + off - 3, y - 3, 6, 6);
  }
}

const SPLASH = { w: 160, h: 90 };
/** Where a stream hits the lava (a frame of its loop): a plume of gold dust boiling up off the impact, hot light
 * flaring round it, grains bouncing out; the source at (w/2, h - 18). */
function splashFrame(c: Ctx, ph: number, seed: number): void {
  const rr = rng(hashStr('tk:splash' + seed));
  const { w, h } = SPLASH;
  const x0 = w / 2;
  const y0 = h - 18;
  // the hot ring in the lava round it
  const fl = 0.75 + 0.25 * Math.sin(ph * P2 * 2 + seed);
  let g = c.createRadialGradient(x0, y0, 0, x0, y0, 40);
  g.addColorStop(0, rgba('#fff0c0', 0.55 * fl));
  g.addColorStop(0.3, rgba('#ffa040', 0.35 * fl));
  g.addColorStop(1, 'rgba(255,120,40,0)');
  c.save();
  c.translate(x0, y0);
  c.scale(1, 0.3);
  c.translate(-x0, -y0);
  c.fillStyle = g;
  c.fillRect(x0 - 40, y0 - 40, 80, 80);
  c.restore();
  // the plume: soft lobes of gold dust and steam born at the impact, rising and spreading, thinning
  for (let i = 0; i < 9; i++) {
    const q = (ph + i / 9) % 1;
    const dir = Math.sin(i * 2.7 + seed) * 0.9;
    const x = x0 + dir * q * 34 + Math.sin(q * 5 + i) * 3;
    const y = y0 - 4 - q * 46;
    const rad = 6 + q * 18;
    const a = Math.min(1, q * 6) * (1 - q) ** 1.4;
    g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rgba(i % 3 ? '#e8b860' : '#c89a8a', 0.35 * a));
    g.addColorStop(1, 'rgba(232,184,96,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // grains thrown out in arcs
  for (let i = 0; i < 26; i++) {
    const q = (ph + rr()) % 1;
    const vx = (rr() - 0.5) * 70;
    const vy = -40 - rr() * 50;
    const x = x0 + vx * q;
    const y = y0 + vy * q + 110 * q * q;
    if (y > y0 + 2) continue;
    c.fillStyle = rgba(rr() < 0.4 ? GOLD.white : GOLD.lit, 0.8 * (1 - q));
    c.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
  }
  // the hiss: a bright core where it lands
  c.fillStyle = rgba('#fff4d0', 0.6 * fl);
  c.beginPath();
  c.ellipse(x0, y0, 7, 2.2, 0, 0, P2);
  c.fill();
}

/** The streams painted still (frame 0 of the loop). */
function sandStill(ctx: Ctx): void {
  for (const [i, s] of STREAMS.entries()) {
    const sc = s.w / 7;
    const segH = SAND_F.h * sc;
    let y = s.top;
    let first = true;
    while (y < s.bot) {
      const foot = y + segH >= s.bot;
      ctx.save();
      ctx.beginPath();
      ctx.rect(s.x - 40, y, 80, Math.min(segH, s.bot - y + 2));
      ctx.clip();
      ctx.translate(s.x - (SAND_F.w / 2) * sc, y);
      ctx.scale(sc, sc);
      sandFrame(ctx, (i * 0.37) % 1, i, { top: first, foot });
      ctx.restore();
      y += segH;
      first = false;
    }
    ctx.save();
    ctx.translate(s.x - (SPLASH.w / 2) * s.k, s.bot - (SPLASH.h - 18) * s.k);
    ctx.scale(s.k, s.k);
    splashFrame(ctx, 0.3 + i * 0.2, i);
    ctx.restore();
  }
}

// ——— the lava's bubbles (a frame of their loop) ———

const BUB = { w: 120, h: 70 };
/** A crust dome on the lava through its cycle (ph 0…1): it swells, its crust splitting with glowing seams; bursts,
 * throwing spatter; the opening glows and crusts over again, rings spreading. Source (w/2, h - 18). */
function bubbleFrame(c: Ctx, ph: number, seed: number): void {
  const { w, h } = BUB;
  const x0 = w / 2;
  const y0 = h - 18;
  const rr = rng(hashStr('tk:bub' + seed));
  // the cycle: the crust bulges into a dome (0 … 0.55), tears open along its crown (… 0.68), slumps and spills
  // (… 0.85), and the skin closes over the spill (… 1)
  const swell = smooth(0, 0.55, ph);
  const tear = smooth(0.5, 0.68, ph);
  const slump = smooth(0.62, 0.9, ph);
  const heal = smooth(0.8, 1, ph);
  const hgt = (3 + swell * 17) * (1 - slump * 0.85);
  const rw = (10 + swell * 24) * (1 + slump * 0.25);
  // the glow under it: the lava pushing up, brightest as it tears
  const gl = 0.2 + swell * 0.3 + tear * (1 - heal) * 0.7;
  let g = c.createRadialGradient(x0, y0, 0, x0, y0, rw * 1.5);
  g.addColorStop(0, rgba('#ffb040', 0.5 * gl));
  g.addColorStop(0.5, rgba('#ff6a1a', 0.22 * gl));
  g.addColorStop(1, 'rgba(255,100,30,0)');
  c.save();
  c.translate(x0, y0);
  c.scale(1, 0.3);
  c.fillStyle = g;
  c.fillRect(-rw * 1.5, -rw * 1.5, rw * 3, rw * 3);
  c.restore();
  // the dome of crust: dark on its crown, its skin thinning and red where it stretches, a hot fringe at its foot
  const dome = (c2: Ctx) => {
    c2.beginPath();
    c2.moveTo(x0 - rw, y0);
    c2.bezierCurveTo(x0 - rw * 0.75, y0 - hgt * 0.9, x0 - rw * 0.3, y0 - hgt, x0, y0 - hgt);
    c2.bezierCurveTo(x0 + rw * 0.3, y0 - hgt, x0 + rw * 0.75, y0 - hgt * 0.9, x0 + rw, y0);
    c2.bezierCurveTo(x0 + rw * 0.6, y0 + rw * 0.16, x0 - rw * 0.6, y0 + rw * 0.16, x0 - rw, y0);
    c2.closePath();
  };
  g = c.createLinearGradient(0, y0 - hgt, 0, y0 + 4);
  g.addColorStop(0, mix('#2a0e0a', '#5a1a0c', swell * 0.5));
  g.addColorStop(0.6, mix('#1c0907', '#8a2a0c', swell * 0.6));
  g.addColorStop(1, '#c8461a');
  c.fillStyle = g;
  dome(c);
  c.fill();
  within(c, dome, () => {
    // stretch cracks glowing through the skin as it swells
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * (0.12 + (i / 5) * 0.76) + (rr() - 0.5) * 0.3;
      c.strokeStyle = rgba(swell > 0.75 ? '#ffc060' : '#ff6a1a', (0.25 + swell * 0.5) * (1 - slump * 0.6));
      c.lineWidth = 0.6 + swell * 1.6;
      c.beginPath();
      c.moveTo(x0 + (rr() - 0.5) * 4, y0 - hgt * 0.8);
      c.quadraticCurveTo(x0 + Math.cos(a) * rw * 0.5 + (rr() - 0.5) * 5, y0 + Math.sin(a) * hgt * 0.6, x0 + Math.cos(a) * rw, y0 + Math.sin(a) * hgt * 0.15);
      c.stroke();
    }
    // the faint key on its crown
    c.fillStyle = rgba('#c89a8a', 0.12 * swell);
    c.beginPath();
    c.ellipse(x0 - rw * 0.3, y0 - hgt * 0.8, rw * 0.3, hgt * 0.18, -0.3, 0, P2);
    c.fill();
    // the tear: a bright split opening along its crown, the molten lava welling out of it
    if (tear > 0.02) {
      const tw = rw * 0.9 * tear * (1 - heal * 0.7);
      const th = Math.max(1.2, hgt * 0.35 * tear * (1 - slump * 0.5));
      g = c.createRadialGradient(x0, y0 - hgt * 0.75, 0, x0, y0 - hgt * 0.75, tw);
      g.addColorStop(0, rgba('#fff2c0', 0.95 * (1 - heal)));
      g.addColorStop(0.4, rgba('#ffb040', 0.9 * (1 - heal * 0.6)));
      g.addColorStop(1, rgba('#d8461a', 0));
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(x0, y0 - hgt * 0.72, tw, th, 0, 0, P2);
      c.fill();
    }
  });
  // the spill: molten lava slumping out over the crust round it, skinning over again
  if (slump > 0.02) {
    const sw = rw * (0.8 + slump * 0.6);
    g = c.createRadialGradient(x0, y0, 0, x0, y0, sw);
    g.addColorStop(0, rgba(mix('#ffc060', '#5a1a0c', heal), 0.8 * (1 - heal * 0.7)));
    g.addColorStop(0.7, rgba(mix('#ff7a2a', '#2a0e0a', heal), 0.5 * (1 - heal * 0.5)));
    g.addColorStop(1, 'rgba(60,16,10,0)');
    c.save();
    c.translate(x0, y0);
    c.scale(1, 0.26);
    c.fillStyle = g;
    c.fillRect(-sw, -sw, sw * 2, sw * 2);
    c.restore();
  }
  // spatter thrown up as it tears
  if (tear > 0.05 && slump < 0.9) {
    const q = clamp01((ph - 0.55) / 0.3);
    for (let i = 0; i < 9; i++) {
      const vx = (rr() - 0.5) * 70;
      const vy = -50 - rr() * 60;
      const x = x0 + vx * q;
      const y = y0 - hgt * 0.7 + vy * q + 150 * q * q;
      if (y > y0 + 1) continue;
      const sz = 1 + rr() * 1.8;
      c.fillStyle = rgba(q < 0.4 ? '#fff0c0' : '#ff9a3a', 0.9 * (1 - q * 0.6));
      c.beginPath();
      c.ellipse(x, y, sz * 1.3, sz, Math.atan2(vy + 300 * q, vx), 0, P2);
      c.fill();
    }
  }
}

/** Where the bubbles boil (world X, z; size), fixed: the still paints them at rest. */
const BUBBLES: [number, number, number][] = [
  [-7.2, 11.6, 1.6],
  [-3.6, 14.4, 1.4],
  [2.2, 12.8, 1.5],
  [6.2, 11.4, 1.6],
  [8.6, 16.8, 1.5],
  [-9.6, 19.5, 1.6],
  [-1.2, 22, 1.7],
  [5.8, 27, 1.8],
];

function pitStill(ctx: Ctx): void {
  for (const [i, [X, z, s]] of BUBBLES.entries()) {
    const k = (pz(z) / 100) * s;
    const [x, y] = P(X, 0, z);
    ctx.save();
    ctx.translate(x - (BUB.w / 2) * k, y - (BUB.h - 18) * k);
    ctx.scale(k, k);
    bubbleFrame(ctx, [0.3, 0.75, 0.5, 0.15, 0.9, 0.45][i % 6], i);
    ctx.restore();
  }
}

// ——— our ledge: the pit's near lip, and the pavement of the columns' tops ———

const LEDGE_BOX: Box = { x: 0, y: 650, w: W, h: TY - 650 };

/** The pavement: the basalt columns' hexagonal tops worn flat (world X, z), fixed. */
const PAVERS: { X: number; z: number; rad: number; rot: number; tone: number }[] = (() => {
  const r = rng(hashStr('tk:pave'));
  const out: { X: number; z: number; rad: number; rot: number; tone: number }[] = [];
  const rad = 0.56;
  const dz = rad * 1.5;
  for (let row = 0; row < 6; row++) {
    const z = 7.3 + row * dz;
    for (let X = -12 + (row % 2) * rad * 0.87; X < 12; X += rad * 1.73) out.push({ X: X + (r() - 0.5) * 0.06, z: z + (r() - 0.5) * 0.05, rad: rad * (0.97 + r() * 0.06), rot: Math.PI / 6 + (r() - 0.5) * 0.12, tone: r() });
  }
  return out.sort((a, b) => b.z - a.z);
})();

const ledgePath = (c: Ctx) => {
  c.beginPath();
  for (let x = -10; x <= W + 10; x += 8) c.lineTo(x, lipY(x));
  c.lineTo(W + 10, TY + 4);
  c.lineTo(-10, TY + 4);
  c.closePath();
};

function ledge(ctx: Ctx, r: R): void {
  ctx.fillStyle = '#16101a';
  ledgePath(ctx);
  ctx.fill();
  within(ctx, ledgePath, () => {
    const b = LEDGE_BOX;
    vfill(ctx, 0, 650, W, TY + 6 - 650, [[0, '#3a1a16'], [0.25, '#241820'], [1, '#141018']]);
    lay(ctx, drift('#2e2430', '#0a080c', 6, 301, 120, 12), b, 0.6);
    // the hexagonal tops, worn into a pavement: each its own tone, its joints dark, the far edge of each lit by the lava
    for (const pv of PAVERS) {
      const pts: Pt[] = [];
      for (let i = 0; i < 6; i++) {
        const a = pv.rot + (i / 6) * P2;
        pts.push(P(pv.X + Math.cos(a) * pv.rad, 0.2, pv.z + Math.sin(a) * pv.rad));
      }
      // (lowered: the shelf is a little above the lava)
      const yo = 0;
      const sp = pts.map(([x, y]): Pt => [x, y + yo]);
      if (sp.every(([, y]) => y < 640) || sp.every(([, y]) => y > TY + 8)) continue;
      const path = polyPath(sp);
      const near = clamp01((sp[0][1] - 670) / 90);
      ctx.fillStyle = mix(mix('#1c1519', '#2a2026', pv.tone), '#100b10', near * 0.5);
      path(ctx);
      ctx.fill();
      ctx.strokeStyle = 'rgba(2,1,3,0.75)';
      ctx.lineWidth = 1.6 - near * 0.4;
      ctx.stroke();
      // its back edges catch the lava's glow, its front edges a faint key
      let top = 0;
      for (let i = 1; i < 6; i++) if (sp[i][1] < sp[top][1]) top = i;
      const back1 = sp[(top + 5) % 6];
      const back2 = sp[(top + 1) % 6];
      const glowK = 1 - clamp01((sp[top][1] - 670) / 80);
      line(ctx, back1, [sp[top][0], sp[top][1] + 0.8], rgba('#ff7a3a', 0.15 + glowK * 0.35), 1.2);
      line(ctx, [sp[top][0], sp[top][1] + 0.8], back2, rgba('#ff7a3a', 0.15 + glowK * 0.35), 1.2);
    }
    lay(ctx, noiseMask(8, 307, { cover: 0.4, soft: 0.35, col: '#4a3a40', w: 200, h: 14 }), b, 0.18);
    grain(ctx, b, 'stone', 0.3, 1.3);
    // ash and grit gathered in the joints, a few loose stones
    for (let i = 0; i < 60; i++) {
      const x = r() * W;
      const y = lipY(x) + 10 + r() * (TY - lipY(x) - 10);
      const s = 1 + r() * 2.5;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + 1, y + s * 0.5, s * 1.2, s * 0.5, 0, 0, P2);
      ctx.fill();
      ctx.fillStyle = mix('#4a3a40', '#8a4a30', 1 - clamp01((y - 680) / 70));
      ctx.beginPath();
      ctx.ellipse(x, y, s, s * 0.7, r() * 3, 0, P2);
      ctx.fill();
    }
    // the lava's light over the lip, falling off towards us; the table's back edge throws the near pavement into shade
    const g = ctx.createLinearGradient(0, 665, 0, 735);
    g.addColorStop(0, rgba('#ff6a2a', 0.42));
    g.addColorStop(0.35, rgba('#ff5a20', 0.12));
    g.addColorStop(1, 'rgba(255,90,32,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(0, 650, W, 90);
    ctx.globalCompositeOperation = 'source-over';
    crevice(ctx, 0, W, TY + 2, -30, 0.55, '#000000');
  });
  // the lip itself: the rock's rounded edge, hot where the lava touches it
  ctx.lineCap = 'round';
  for (const [dy, w, col] of [[2.5, 5, 'rgba(10,4,4,0.9)'], [0.5, 2.2, rgba('#ff9a4a', 0.75)], [-0.3, 1, rgba('#fff0c0', 0.6)]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 8) ctx.lineTo(x, lipY(x) + dy);
    ctx.stroke();
  }
  // splashes of lava cooled on the lip: dark drips with a hot core here and there
  for (let x = 30 + r() * 80; x < W; x += 90 + r() * 160) {
    const y = lipY(x);
    const s = 3 + r() * 5;
    ctx.fillStyle = '#2a0c08';
    ctx.beginPath();
    ctx.ellipse(x, y + s * 0.6, s * 1.6, s * 0.7, 0, 0, P2);
    ctx.fill();
    ctx.fillStyle = rgba('#ff8a3a', 0.6);
    ctx.beginPath();
    ctx.ellipse(x - s * 0.2, y + s * 0.4, s * 0.6, s * 0.25, 0, 0, P2);
    ctx.fill();
  }
}

// ——— the table: polished basalt ———

function table(ctx: Ctx, r: R): void {
  const f = TK.front;
  const zf = zFront(f);
  const box = { x: 0, y: TY, w: W, h: f - TY };
  const T = (X: number, z: number): Pt => [xAt(X, z), yAt(z)];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TY, W, f - TY + 4);
  ctx.clip();
  vfill(ctx, 0, TY, W, f - TY + 4, [[0, '#0c0a0e'], [0.5, '#131016'], [1, '#18141b']]);
  lay(ctx, drift('#241a20', '#08080e', 4, 311, 160, 40), box, 0.4);
  lay(ctx, drift('#1c161c', '#0c0a10', 16, 313, 200, 50), box, 0.25);
  // the faint hexagons of its jointing, healed and polished over: only their lines, in the slab's perspective
  ctx.lineWidth = 1;
  const rad = 0.42;
  for (let row = 0; row < 40; row++) {
    const z = ZB + row * rad * 0.75 * 0.3;
    if (z > zf) break;
    for (let X = -10 + (row % 2) * rad * 0.87; X < 10; X += rad * 1.73) {
      const pts: Pt[] = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i / 6) * P2;
        pts.push(T(X + Math.cos(a) * rad, z + Math.sin(a) * rad * 0.3));
      }
      if (pts.every(([x]) => x < -20 || x > W + 20)) continue;
      ctx.strokeStyle = rgba(r() < 0.5 ? '#000000' : '#6a5a70', 0.06 + r() * 0.05);
      polyPath(pts)(ctx);
      ctx.stroke();
    }
  }
  // its polish: the lava's red mirrored along its back, soft, and a faint sheen down the middle
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  softly(ctx, { x: 0, y: TY, w: W, h: f - TY }, (q) => {
    const g = q.createLinearGradient(0, TY, 0, TY + 160);
    g.addColorStop(0, rgba('#ff5a26', 0.14));
    g.addColorStop(1, 'rgba(255,90,38,0)');
    q.fillStyle = g;
    q.fillRect(0, TY, W, 160);
    for (const s of STREAMS) {
      const sg = q.createLinearGradient(0, TY, 0, f);
      sg.addColorStop(0, rgba('#ffc060', 0.05));
      sg.addColorStop(1, 'rgba(255,192,96,0)');
      q.fillStyle = sg;
      const xb = s.x + (s.x - 960) * 0.25;
      q.beginPath();
      q.moveTo(s.x - 16, TY);
      q.lineTo(s.x + 16, TY);
      q.lineTo(xb + 60, f);
      q.lineTo(xb - 60, f);
      q.closePath();
      q.fill();
    }
  }, 0.05, 'lighter');
  ctx.restore();
  // the slabs' joints on the rim's spacing
  for (let n = -4; n <= 4; n++) {
    const xf = 960 + (n + 0.5) * KEY_U * SLAB;
    const X = (xf - 960) * (zf / 1210);
    line(ctx, [xAt(X, ZB), TY], [xAt(X, zf), f + 4], 'rgba(0,0,0,0.6)', 2.2);
    line(ctx, [xAt(X, ZB) + 2, TY], [xAt(X, zf) + 3, f + 4], 'rgba(200,120,90,0.07)', 1.2);
  }
  // chips along the front edge
  for (let x = 30 + r() * 60; x < W - 20; x += 110 + r() * 160) {
    const rw = 10 + r() * 20;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, f - 1, rw, 5 + r() * 5, 0, Math.PI, 0);
    ctx.fill();
  }
  grain(ctx, box, 'stone', 0.07, 1.4);
  ctx.restore();
  tableFalloff(ctx, f, 0.4, '#040205');
  crevice(ctx, 0, W, TY, 26, 0.55, '#000000');
  ctx.fillStyle = rgba('#ff8a5a', 0.16);
  ctx.fillRect(0, TY, W, 2);
  rimBand(ctx, f);
}


// ——— the shade ———

function shadeOver(ctx: Ctx): void {
  calmLanes(ctx, 0.2, '#050204', 140, 700);
  vignetteAll(ctx, 0.5, '#030103');
  // under the HUD: the dark above kept dark
  vfill(ctx, 0, 0, W, 200, [[0, 'rgba(2,1,3,0.6)'], [1, 'rgba(2,1,3,0)']]);
}

// ——— the stack ———

const DIAL_BOX: Box = { x: TK.dial.x - TK.dial.r - 30, y: TK.dial.y - TK.dial.r - 30, w: TK.dial.r * 2 + 60, h: Math.ceil(SHORE_FAR + 20 - (TK.dial.y - TK.dial.r - 30)) };
const TABLE_BOX: Box = { x: 0, y: TY, w: W, h: 1080 - TY };
const PIT_BOX: Box = { x: 160, y: 430, w: W - 320, h: 272 };
const SAND_BOX: Box = (() => {
  const xs = STREAMS.map((s) => s.x);
  return { x: Math.floor(Math.min(...xs) - 90), y: -20, w: Math.ceil(Math.max(...xs) - Math.min(...xs) + 180), h: Math.ceil(Math.max(...STREAMS.map((s) => s.bot)) + 40) };
})();
const DIAL_GLINT_BOX: Box = { x: TK.dial.x - TK.dial.r - 40, y: TK.dial.y - TK.dial.r - 40, w: TK.dial.r * 2 + 80, h: Math.ceil(SHORE_FAR - (TK.dial.y - TK.dial.r - 40)) };

export const TITANKING: SceneSpec = {
  id: 'titanking',
  info: {
    name: 'The Titans’ Prison',
    subtitle: 'Mini-boss: KRONOS THE TITAN KING',
    ambient: [],
    // (the lava's light and the sand are the live layer's)
    glows: [],
    light: '#e8b8a0',
    tableTint: '#f2e6e0',
  },
  layers: [
    { id: 'far', box: FAR_BOX, draw: farWall },
    { id: 'dial', box: DIAL_BOX, draw: dial },
    { id: 'walls', box: WALLS_BOX, draw: walls },
    { id: 'lava', box: LAVA_BOX, draw: lava },
    { id: 'shore', box: SHORE_BOX, draw: shore },
    // (the Titans after the lava: each is cut at the line where it laps him, so the lava in front of him is the base's)
    { id: 'titanAir', box: TITAN_AIR_BOX, draw: (c) => titanAir(c) },
    { id: 'titanL', box: TITAN_BOXES[0], motion: 'sprite', draw: (c) => titanBody(c, 0) },
    { id: 'titanR', box: TITAN_BOXES[1], motion: 'sprite', draw: (c) => titanBody(c, 1) },
    { id: 'titanGlowL', box: TITAN_BOXES[0], liveOnly: true, res: 0.5, draw: (c) => titanGlow(c, 0) },
    { id: 'titanGlowR', box: TITAN_BOXES[1], liveOnly: true, res: 0.5, draw: (c) => titanGlow(c, 1) },
    { id: 'titanGlowStill', box: TITAN_AIR_BOX, stillOnly: true, draw: (c) => [0, 1].forEach((i) => titanGlow(c, i, GLOW_STILL)) },
    { id: 'column', box: COL_BOX, draw: column },
    { id: 'statue', box: STAT_BOX, draw: statue },
    { id: 'dialGlint', box: DIAL_GLINT_BOX, liveOnly: true, res: 0.5, draw: (c) => dialGlint(c) },
    { id: 'smokeFar', box: SMOKE_FAR, motion: 'sprite', res: 0.5, draw: (c) => smokeBank(c, SMOKE_FAR, 1, 0.16) },
    { id: 'smokeMid', box: SMOKE_MID, motion: 'sprite', res: 0.5, draw: (c) => smokeBank(c, SMOKE_MID, 2, 0.14) },
    { id: 'pit', box: PIT_BOX, motion: 'slot', draw: () => {} },
    { id: 'pitStill', box: PIT_BOX, stillOnly: true, draw: (c) => pitStill(c) },
    { id: 'sand', box: SAND_BOX, motion: 'slot', draw: () => {} },
    { id: 'sandStill', box: SAND_BOX, stillOnly: true, draw: (c) => sandStill(c) },
    { id: 'ledge', box: LEDGE_BOX, draw: ledge },
    { id: 'table', box: TABLE_BOX, draw: table },
    { id: 'top', motion: 'top', draw: () => {} },
  ],
  shade: shadeOver,
};

// ——— live ———

registerKitScene(TITANKING, (k: KitLive) => {
  const top = k.slot('top');
  const pitC = k.slot('pit');
  const sandC = k.slot('sand');
  const ev = k.sc.events;

  // ——— the sand streams ———
  const sandKeys = ([['tk_sand', {}], ['tk_sandTop', { top: true }], ['tk_sandFoot', { foot: true }]] as const).map(([key, o]) =>
    sheet(k, key, SAND_F.w, SAND_F.h, 8, (c, ph) => sandFrame(c, ph, 0, o)),
  );
  const splashKey = sheet(k, 'tk_splash', SPLASH.w, SPLASH.h, 8, (c, ph) => splashFrame(c, ph, 2));
  const streams = STREAMS.map((s, i) => {
    const sc = s.w / 7;
    const segH = SAND_F.h * sc;
    const segs: Loop[] = [];
    const phase = i * 2.3;
    for (let y = s.top, n = 0; y < s.bot; y += segH, n++) {
      const foot = y + segH >= s.bot;
      const key = foot ? sandKeys[2] : n === 0 ? sandKeys[1] : sandKeys[0];
      segs.push(new Loop(k, key, 8, s.x, y, { into: sandC, origin: [0.5, 0], scale: sc, fps: 9, phase }));
    }
    const splash = new Loop(k, splashKey, 8, s.x, s.bot + 18 * s.k, { into: sandC, origin: [0.5, 1], scale: s.k, fps: 10, phase: i * 1.7 });
    const glow = k.glow(s.x, s.bot, 60 * s.k, 0xffa040, 0.25, { into: sandC, sy: 0.3 });
    return { s, sc, segs, splash, glow, rate: new Rate() };
  });
  const glints = new Parts(k, { frame: 'spark', add: true, into: sandC, max: 80 });
  let thick = 0;
  let thickT = 0;
  let sparkle = 0;

  // ——— the smoke banks drifting across the chasm ———
  const banks = (['smokeFar', 'smokeMid'] as const).map((id, i) => {
    const img = k.sprite(id);
    return { img, x0: img.x, y0: img.y, a0: img.alpha, seed: i * 2.1, amp: i ? 50 : 36, speed: i ? 0.05 : 0.035 };
  });

  // ——— the lava ———
  const bubKey = sheet(k, 'tk_bubble', BUB.w, BUB.h, 12, (c, ph) => bubbleFrame(c, ph, 5));
  const bubbles = BUBBLES.map(([X, z, s]) => {
    const kk = (pz(z) / 100) * s;
    const [x, y] = P(X, 0, z);
    const l = new Loop(k, bubKey, 12, x, y + 18 * kk, { into: pitC, origin: [0.5, 1], scale: kk, fps: 0.8 + crand() * 0.5, phase: crand() * 12 });
    return { l, x };
  });
  // the lava's breathing glow, hot currents drifting under the crust
  const breath = [
    k.glow(420, 600, 440, 0xff5a1a, 0.12, { into: pitC, sy: 0.2 }),
    k.glow(960, 630, 520, 0xff4a1a, 0.07, { into: pitC, sy: 0.18 }),
    k.glow(1500, 600, 440, 0xff5a1a, 0.12, { into: pitC, sy: 0.2 }),
  ];
  const currents = [0, 1, 2, 3, 4, 5].map((i) => ({ img: k.glow(0, 0, 140, i % 2 ? 0xff8a2a : 0xffb040, 0, { into: pitC, sy: 0.2 }), t: crand(), z: 11 + i * 3.2, speed: 0.01 + crand() * 0.008, dir: i % 2 ? 1 : -1 }));
  // heat shimmer over it (painted at 8 phases)
  const SHW = 90;
  const SHH = 200;
  const shimmerKey = sheet(k, 'tk_shimmer', SHW, SHH, 8, (c, ph) => {
    c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 5; j++) {
      const x0 = SHW * (0.15 + j * 0.17);
      c.strokeStyle = rgba(j % 2 ? '#ffb070' : '#ff7040', 0.07);
      c.lineWidth = 6 + (j % 3) * 3;
      c.beginPath();
      for (let y = SHH; y >= 0; y -= 6) {
        const t = 1 - y / SHH;
        const x = x0 + Math.sin(t * 9 - ph * P2 * 2 + j * 1.3) * (3 + t * 7) + Math.sin(t * 23 - ph * P2 * 3 + j) * 1.5;
        if (y === SHH) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, SHH);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.4, 'rgba(0,0,0,0.6)');
    g.addColorStop(0.85, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, SHW, SHH);
  });
  const shimmers = [
    { x: 330, y: 668, s: 1.6 },
    { x: 760, y: 676, s: 1.4 },
    { x: 1180, y: 676, s: 1.4 },
    { x: 1600, y: 672, s: 1.6 },
    { x: 560, y: 540, s: 1.0 },
    { x: 1380, y: 540, s: 1.0 },
  ].map((m, i) => new Loop(k, shimmerKey, 8, m.x, m.y, { into: top, add: true, origin: [0.5, 1], scale: m.s, fps: 5, phase: i * 2.7 }));
  const embers = new Parts(k, { frame: 'ember', add: true, into: top, max: 140 });
  const emberRate = new Rate();
  const spatter = new Parts(k, { frame: 'drop', add: true, into: pitC, max: 90 });
  const surge = k.glow(960, 640, 520, 0xff7a2a, 0, { into: pitC, sy: 0.4 });
  let surgeK = 0;
  let surgeX = 960;
  let boil = 0;
  let flare = 0;

  // ——— out of the dark above: dust and stones shaken loose ———
  const CS = 14;
  const chipKey = sheet(k, 'tk_chip', CS, CS, 6, (c, _p, i) => {
    const rr = rng(hashStr('tk:chip' + i));
    const n = 5 + (i % 3);
    const pts: Pt[] = [];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * P2 + rr() * 0.5;
      const rad = CS * (0.25 + rr() * 0.2);
      pts.push([CS / 2 + Math.cos(a) * rad, CS / 2 + Math.sin(a) * rad]);
    }
    c.fillStyle = '#1a1216';
    polyPath(pts)(c);
    c.fill();
    c.fillStyle = rgba('#ff7a3a', 0.45);
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    c.lineTo(pts[1][0], pts[1][1]);
    c.lineTo(CS / 2, CS / 2);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.6)';
    c.lineWidth = 0.8;
    polyPath(pts)(c);
    c.stroke();
  });
  const pebbles = new Parts(k, { frame: 'spark', sheet: { key: chipKey, n: 6, half: CS / 2 }, into: top, max: 50 });
  const grit = new Parts(k, { frame: 'mote', into: top, max: 160 });
  const dust = new Parts(k, { frame: 'puff', into: top, max: 90 });
  const hiss = new Parts(k, { frame: 'spark', add: true, into: top, max: 60 });
  const dustRate = new Rate();
  /** The lava's y under screen x at depth z. */
  const lavaUnder = (x: number, z: number) => Math.max(shoreY(x) + 3, Math.min(lipY(x) - 4, lavaY(z)));
  const shed = (n: number, p: number) => {
    for (let i = 0; i < n; i++) {
      const z = 13 + crand() * 30;
      const x = 80 + crand() * 1760;
      const y0 = -10 + crand() * 60;
      const floor = lavaUnder(x, z);
      const kk = pz(z) / 60;
      if (crand() < 0.45)
        pebbles.spawn({ x, y: y0, vx: (crand() - 0.5) * 30, vy: crand() * 60, life: 3, r0: (1.5 + crand() * 2.5) * kk, a: 1, tint: 0xffffff, grav: 900, drag: 0.1, spin: (crand() - 0.5) * 10, floor, onFloor: (fx, fy) => plop(fx, fy, kk), fade: 0.02 });
      else grit.spawn({ x, y: y0, vx: (crand() - 0.5) * 16, vy: crand() * 40, life: 3, r0: 0.8 + crand() * 1.2, a: 0.8, tint: crand() < 0.5 ? 0x8a6a68 : 0x5a4a50, grav: 700, drag: 0.3, floor, fade: 0.02 });
    }
    for (let i = 0; i < Math.round(1 + p * 4); i++) {
      const x = 120 + crand() * 1680;
      dust.spawn({ x, y: 20 + crand() * 120, vx: (crand() - 0.5) * 10, vy: 20 + crand() * 26, life: 2.8 + crand(), r0: 8, r1: 30 + crand() * 22, a: 0.18, tint: 0x6a5056, grav: 16, drag: 1.1, fade: 0.15 });
    }
  };
  /** Something small lands in the lava: a spit of light and a spark or two. */
  const plop = (x: number, y: number, s: number) => {
    for (let i = 0; i < 3; i++) hiss.spawn({ x, y: y - 1, vx: (crand() - 0.5) * 60 * s, vy: (-60 - crand() * 80) * s, life: 0.4 + crand() * 0.3, r0: 1.4 * s + 0.6, r1: 0.4, a: 1, tint: crand() < 0.5 ? 0xffd080 : 0xff8a3a, grav: 500, streak: 0.03, fade: 0.1 });
  };

  // ——— the Titans: breathing, straining on their chains ———
  const giants = TK.titans.map((t, i) => {
    const side: -1 | 1 = i ? 1 : -1;
    const { k: kk, cx, yl, at } = titanFrame(t, side);
    const body = k.pivot(k.sprite(i ? 'titanR' : 'titanL'), cx, yl);
    const glow = k.pivot(k.sprite(i ? 'titanGlowR' : 'titanGlowL'), cx, yl);
    glow.setBlendMode(Phaser.BlendModes.ADD);
    const { wristUp } = titanRig(t.vr);
    // where his chain runs up into the dark (just inside the frame)
    const [chx] = at(...chainTop(wristUp));
    return { body, glow, side, kk, chx, yl, sx0: body.scaleX, sy0: body.scaleY, gx0: glow.scaleX, gy0: glow.scaleY, ph: i * 2.6, period: 7.2 + i * 1.5, heave: 0, heaveT: 0, next: 6 + crand() * 10 + i * 5 };
  });
  let strain = 0;
  let strainT = 0;
  let blaze = 0;
  /** A Titan heaves on his chain: it shudders, and dust and grit fall off it out of the dark. */
  const heave = (g: (typeof giants)[number], p: number) => {
    g.heaveT = Math.max(g.heaveT, p);
    for (let i = 0; i < Math.round(3 + p * 6); i++) {
      const x = g.chx + (crand() - 0.5) * 30;
      grit.spawn({ x, y: -6 + crand() * 30, vx: (crand() - 0.5) * 14, vy: 20 + crand() * 40, life: 3, r0: 0.7 + crand() * 1.1, a: 0.8, tint: crand() < 0.5 ? 0x8a6a68 : 0x5a4a50, grav: 600, drag: 0.4, floor: g.yl + 2, onFloor: (fx, fy) => plop(fx, fy, 0.5), fade: 0.05 });
    }
    dust.spawn({ x: g.chx, y: 10 + crand() * 20, vx: (crand() - 0.5) * 10, vy: 14 + crand() * 14, life: 2.6, r0: 6, r1: 26 + crand() * 14, a: 0.14 * p + 0.04, tint: 0x6a5056, grav: 10, drag: 1.1, fade: 0.2 });
  };

  // ——— the dial's moons ———
  const dialG = k.sprite('dialGlint');
  dialG.setBlendMode(Phaser.BlendModes.ADD);
  let dialK = 0;

  const emberBurst = (p: number, x?: number) => {
    const ex = x !== undefined ? x + (crand() - 0.5) * 500 : 160 + crand() * 1600;
    const z = 10.5 + crand() * 25;
    const y = lavaUnder(ex, z);
    embers.spawn({ x: ex, y, vx: (crand() - 0.5) * 30 * p, vy: (-40 - crand() * 90) * p, life: 2 + crand() * 2.4, r0: (1.2 + crand() * 1.8) * Math.min(1.4, pz(z) / 80), r1: 0.4, a: 0.9, tint: crand() < 0.35 ? 0xffd27a : crand() < 0.6 ? 0xff8a2a : 0xff5a1c, grav: -14, drag: 0.35, streak: 0.02, fade: 0.1 });
  };

  // ——— the fight, heard ———
  const onGlass = () => {
    dialK = 1;
    sparkle = 1;
  };
  const onDevour = (x?: number) => {
    surgeX = typeof x === 'number' ? Math.max(560, Math.min(W - 560, x)) : 960;
    surgeK = 1;
    boil = 1;
    for (let i = 0; i < 30; i++) emberBurst(1.8, surgeX);
  };
  const onPull = (on?: number) => {
    thickT = on === 0 ? 0 : 1;
    strainT = thickT;
    if (thickT) {
      shed(16, 1);
      for (const g of giants) heave(g, 1);
    }
  };
  const onShield = () => {
    blaze = 1;
    for (const g of giants) heave(g, 0.8);
    flare = 1;
    sparkle = 1;
    dialK = 1;
    for (let i = 0; i < 40; i++) emberBurst(2);
    shed(24, 1);
  };
  // (the fight's beats: a game scene's choreography, src/game/view/bosses/titanking.ts)
  const views = (k.sc as unknown as { bossViews?: BossViews }).bossViews;
  type Beat<K extends TitanBeat['beat']> = Extract<TitanBeat, { beat: K }>;
  const offs = views
    ? [
        views.on<Beat<'glass'>>('titanking', 'glass', () => onGlass()),
        views.on<Beat<'devour'>>('titanking', 'devour', (e) => onDevour(e.x)),
        views.on<Beat<'pullOn'>>('titanking', 'pullOn', () => onPull(1)),
        views.on<Beat<'crumbleStop'>>('titanking', 'crumbleStop', () => onPull(0)),
        views.on<Beat<'shieldRoar'>>('titanking', 'shieldRoar', () => onShield()),
      ]
    : [];
  const unlisten = () => {
    offs.forEach((off) => off());
    ev.off(Phaser.Scenes.Events.SHUTDOWN, unlisten);
  };
  ev.once(Phaser.Scenes.Events.SHUTDOWN, unlisten);
  /** In a fight (the game scene has its boss slots), or on the stages page. */
  const inFight = 'core' in (k.sc as object);
  let demo = 0;
  let demoPull = 0;

  return {
    impact(x, _y, p) {
      // a stomp: dust and stones out of the dark, sparks jump from the lava
      shed(Math.round(4 + p * 14), p);
      for (let i = 0; i < Math.round(p * 8); i++) emberBurst(1.4, x);
      // (on the stages page, with no fight to hear, the biggest blows play the fight's cues in turn)
      if (!inFight && p >= 0.95) {
        const cue = demo++ % 4;
        if (cue === 0) onGlass();
        else if (cue === 1) onDevour(560 + crand() * 800);
        else if (cue === 2) {
          onPull(1);
          demoPull = 6;
        } else onShield();
      }
    },
    update(dt, t) {
      const cm = calm();
      surgeK = Math.max(0, surgeK - dt * 0.25);
      boil = Math.max(0, boil - dt * 0.18);
      flare = Math.max(0, flare - dt * 0.35);
      dialK = Math.max(0, dialK - dt * 0.33);
      sparkle = Math.max(0, sparkle - dt * 0.3);
      if (demoPull > 0) {
        demoPull -= dt;
        if (demoPull <= 0) onPull(0);
      }
      thick += (thickT - thick) * Math.min(1, dt * 1.2);
      const fl2 = flare * flare;

      // the Titans: breathing; leaning and shuddering on their chains while Kronos hauls on his, or now and then
      strain += (strainT - strain) * Math.min(1, dt * 0.9);
      blaze = Math.max(0, blaze - dt * 0.4);
      for (const g of giants) {
        g.next -= dt;
        if (g.next <= 0) {
          g.next = 14 + crand() * 16;
          heave(g, 0.5 + crand() * 0.4);
        }
        g.heave += (g.heaveT - g.heave) * Math.min(1, dt * 3);
        g.heaveT = Math.max(0, g.heaveT - dt * 0.45);
        // (a breath: slow in, held a moment, out)
        const b = Math.sin((t / g.period) * P2 + g.ph);
        const br = b * Math.abs(b) ** 0.3;
        const st = Math.max(strain, g.heave);
        const shake = st * (Math.sin(t * 21 + g.ph) * 0.6 + Math.sin(t * 34 + g.ph * 2) * 0.4);
        const sx = 1 + (0.004 * br + 0.004 * st) * cm;
        const sy = 1 + (0.011 * br + 0.012 * st) * cm;
        const rot = g.side * (0.014 * st + 0.0012 * shake) * cm;
        g.body.setScale(g.sx0 * sx, g.sy0 * sy).setRotation(rot);
        g.glow.setScale(g.gx0 * sx, g.gy0 * sy).setRotation(rot);
        // the magma in him: as the still at rest, brighter as he draws breath, strains or roars
        g.glow.setAlpha(Math.min(1, GLOW_STILL * (0.88 + 0.12 * br) + st * 0.25 + blaze * 0.5));
      }

      // the sand: pouring, thicker while he hauls on his chains
      for (const st of streams) {
        const sp = (1 + thick * 0.5) * cm;
        const wk = 1 + thick * 0.7 + fl2 * 0.3;
        for (const l of st.segs) {
          l.step(dt, sp);
          l.each((im) => im.setScale(st.sc * wk, st.sc));
        }
        st.splash.step(dt, sp);
        st.splash.each((im) => im.setScale(st.s.k * (1 + thick * 0.4)));
        st.glow.setAlpha((0.22 + 0.06 * flicker(t * 0.7, st.s.x) + thick * 0.2 + fl2 * 0.3) * cm + 0.05);
        st.rate.tick((3 + thick * 10 + sparkle * 14) * cm, dt, () => {
          const y = Math.max(40, st.s.top + crand() * (st.s.bot - st.s.top) * 0.9);
          glints.spawn({ x: st.s.x + (crand() - 0.5) * st.s.w * (2 + thick * 2), y, vx: (crand() - 0.5) * 8, vy: 160 + crand() * 120, life: 0.6 + crand() * 0.6, r0: 1.2 * st.s.k + crand(), r1: 0.3, a: 1, tint: crand() < 0.5 ? 0xfff0c0 : 0xffd27a, grav: 300, floor: st.s.bot, fade: 0.3 });
        });
      }
      glints.update(dt);

      // the smoke banks drifting, slowly, each its own way
      for (const b of banks) {
        b.img.x = b.x0 + Math.sin(t * b.speed + b.seed) * b.amp * cm;
        b.img.y = b.y0 + Math.sin(t * b.speed * 1.7 + b.seed * 2) * 6 * cm;
        b.img.setAlpha(Math.min(1, (0.85 + 0.15 * Math.sin(t * 0.11 + b.seed)) * (1 + thick * 0.2)));
      }

      // the lava: breathing, its bubbles boiling (faster round the head), currents drifting under the crust
      const br = 0.85 + 0.15 * Math.sin(t * 0.5) * Math.sin(t * 0.31 + 1);
      for (const [i, g] of breath.entries()) g.setAlpha(((i === 1 ? 0.06 : 0.11) * br + fl2 * 0.25) * cm + 0.02);
      for (const b of bubbles) {
        const near = Math.abs(b.x - surgeX) < 600 ? boil : 0;
        b.l.step(dt, (1 + near * 3) * cm);
      }
      for (const c of currents) {
        c.t = (c.t + dt * c.speed * c.dir * cm + 1) % 1;
        const X = (c.t - 0.5) * 2 * ((1000 * c.z) / F);
        const [x, y] = P(X, 0, c.z);
        const s = (pz(c.z) / 100) * (280 / 256);
        c.img.setPosition(x, y).setScale(s, s * 0.2);
        c.img.setAlpha((0.1 + 0.05 * Math.sin(t * 0.4 + c.z)) * Math.sin(c.t * Math.PI) * cm + fl2 * 0.1);
      }
      surge.setPosition(surgeX, lipY(surgeX) - 30).setAlpha(surgeK * surgeK * 0.6 + fl2 * 0.3);
      for (const [i, s] of shimmers.entries()) {
        s.step(dt, (1 + surgeK + fl2) * cm);
        s.alpha = (0.55 + 0.2 * flicker(t * 0.5, i) + surgeK * 0.4) * cm;
      }
      emberRate.tick((6 + surgeK * 40 + fl2 * 50) * cm, dt, () => emberBurst(1 + surgeK, surgeK > 0.3 && crand() < 0.6 ? surgeX : undefined));
      if (boil > 0.1 && crand() < boil * dt * 20) {
        // lava thrown up round the rising head
        const x = surgeX + (crand() - 0.5) * 900;
        const y = lipY(x) - 6 - crand() * 30;
        for (let i = 0; i < 4; i++) spatter.spawn({ x, y, vx: (crand() - 0.5) * 120, vy: -120 - crand() * 160, life: 1.2, r0: 2 + crand() * 2.5, r1: 1, a: 1, tint: crand() < 0.4 ? 0xffd080 : 0xff7a2a, grav: 700, floor: y + 4, streak: 0.02, fade: 0.05 });
      }
      embers.update(dt);
      spatter.update(dt);

      // dust and stones out of the dark while the prison crumbles
      dustRate.tick((thick * 8 + fl2 * 10) * cm, dt, () => shed(1, 0.3));
      grit.update(dt);
      pebbles.update(dt);
      dust.update(dt);
      hiss.update(dt);

      // the dial's moons glinting gold when the hourglass flips
      dialG.setAlpha(dialK * dialK * 0.9 * (0.85 + 0.15 * Math.sin(t * 6)));
    },
    destroy() {
      unlisten();
    },
  };
});
