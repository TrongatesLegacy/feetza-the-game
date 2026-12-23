// Pizza Mortar's card (Epic: a window, always moving): the mortar pit (the Epic gate, MR1; set in a war, Tron's note).
// Dusk over no man's land: a low sun burning orange through the smoke on the left, a lid of cloud lit along its belly,
// flashes flickering under the far line, plumes leaning away on the wind, blasted trees and a burnt-out farmhouse on the
// ridge; churned mud with rain in its shell holes, wire on its knife rests across the middle distance; the parapet's
// sandbags across the near right. The mortar is the biggest thing in the picture: a tube in olive drab on its baseplate
// and bipod in its pit at the left, a crate of pizza shells by it. A shell slides down the tube, the mortar kicks and
// lobs it, spinning, high over the wire onto Hairy Harold's toes, alone out in the mud: splat, a burst of mud, Harold
// knocked back and hopping, cheese on his toes; the smoke rolls off the muzzle and curls from it all the while.
//
// Far to near: the sky, the far line, the mud, the wire, the parapet and the crate: painted once; the mortar painted
// once and kicked; live: the far war (flashes, plumes, the window's fire), the wire's glints, Harold, the shell in
// flight, the splat and the mud, the shot and its smoke. No soldier and no other foot.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, airMix, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud, horizonGlow, skyFill, sun } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('mortar');

const W = 560;
const H = 300;
const LOOP = 7;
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
const INK = '#1e1a14';

/** The far line (where the field meets the sky); the low sun behind the smoke, the key light. */
const HORIZON = 118;
const SUN_AT = { x: 96, y: 88 };
/** The far plumes' roots and sizes; the snapped trees on the far line (x, height, trunk width); the shell holes (x, y,
 *  half-width), far to near; the mud's shadow colour. */
const PLUMES = [[236, 112, 1], [472, 110, 0.8]] as const;
const TREES = [[30, 22, 3], [72, 14, 2.4], [178, 26, 3.2], [214, 12, 2], [286, 18, 2.6], [352, 10, 2], [500, 24, 3], [536, 16, 2.4]] as const;
const CRATERS = [[128, 127, 16], [498, 133, 22], [236, 150, 22], [56, 190, 30], [482, 186, 32], [440, 232, 46]] as const;
const MUD_SH = '#1e140c';
/** The foot out in no man's land: Harold, his sole, his width. */
const FEET = [
  { id: 'harold', x: 336, y: 200, w: 84 },
] as const;
/** The mortar's muzzle (where the pizza leaves). */
const MOUTH = { x: 250, y: 118 };
/** The beats: the next shell slid in, the shot, the hit, the knock done, the splat cleared. */
const B = { load0: 0.3, pop: 0.8, hit: 2.25, recover: 4.2, feed0: 4.6, feed1: 5.6 };
/** The still: the pizza a moment from Harold's toes, its arc's trail back over the wire to the mortar's mouth, the
 *  foot bracing. */
const STILL_T = 2.16;

// ——— the still world ———

/** The air of the distance: the dusk's smoky orange. */
const AIR = '#b88468';

/** The sky at dusk under a lid of smoke and cloud: slate overhead, a low sun burning orange through the haze on the
 *  left (the key: everything is lit from there), bars of cloud lit along their undersides, two far plumes of smoke. */
function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HORIZON + 6 }, [
    [0, '#2a2632'],
    [0.4, '#4e4248'],
    [0.75, '#a0644a'],
    [1, '#e8a060'],
  ]);
  sun(ctx, SUN_AT.x, SUN_AT.y, 10, { disc: '#fff0c8', glow: '#ffa050', a: 0.75, bloom: 11, squash: 0.55 });
  // the lid: heavy banks overhead, dark, their bellies caught by the sun
  for (const [x, y, cw, ch] of [[110, 26, 300, 44], [420, 18, 320, 48], [560, 40, 160, 30]] as const) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#d8885a', body: '#463a44', shadow: '#241e2a', sunX: SUN_AT.x, sunY: SUN_AT.y, rim: 0.7, kind: 'bank', a: 0.96 });
  }
  // low bars across the glow
  for (const [x, y, cw, ch] of [[250, 74, 240, 9], [470, 62, 200, 8], [40, 66, 120, 7]] as const) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#ffc080', body: '#7a5658', shadow: '#4a3640', sunX: SUN_AT.x, sunY: SUN_AT.y, rim: 0.8, kind: 'stratus', a: 0.9 });
  }
  horizonGlow(ctx, HORIZON, 44, '#ffb070', 0.4, 0, W);
  // two far plumes of smoke, leaning away on the wind (their live puffs rise from the same places)
  for (const [px, py, s] of PLUMES) {
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const x = px + u * u * 70 * s;
      const y = py - u * 70 * s;
      const rr = (6 + u * 20) * s;
      const g = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.3, rr * 0.1, x, y, rr);
      g.addColorStop(0, rgba('#a8806a', 0.5 * (1 - u * 0.5)));
      g.addColorStop(0.6, rgba('#5a4a4e', 0.42 * (1 - u * 0.5)));
      g.addColorStop(1, rgba('#4a3e44', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, TAU);
      ctx.fill();
    }
  }
}

/** The far line: a low ridge, blasted trees snapped off short, the shell of a farmhouse (a fire in its window), all
 *  dark against the glow and softened by the haze. */
function farLine(ctx: Ctx, r: R): void {
  const far = airMix('#3a3036', 0.55, { color: AIR, far: 0.7 });
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 2);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, HORIZON - 6 - Math.sin(x * 0.012 + 1) * 5 - r() * 2);
  ctx.lineTo(W, HORIZON + 2);
  ctx.closePath();
  ctx.fill();
  // the farmhouse: two walls, a gable with its roof caved in, a chimney, a lit window
  const fh = airMix('#2e262c', 0.45, { color: AIR, far: 0.7 });
  ctx.fillStyle = fh;
  ctx.beginPath();
  ctx.moveTo(392, HORIZON - 4);
  ctx.lineTo(392, HORIZON - 26);
  ctx.lineTo(406, HORIZON - 38);
  ctx.lineTo(414, HORIZON - 31);
  ctx.lineTo(418, HORIZON - 34);
  ctx.lineTo(424, HORIZON - 26);
  ctx.lineTo(446, HORIZON - 24);
  ctx.lineTo(450, HORIZON - 18);
  ctx.lineTo(452, HORIZON - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(398, HORIZON - 42, 4, 10);
  ctx.fillStyle = '#3a1e14';
  ctx.fillRect(400, HORIZON - 20, 6, 7);
  ctx.fillRect(430, HORIZON - 18, 5, 6);
  // the trees: trunks snapped off, a stub of a branch or two, darker nearer
  for (const [x, h, lw] of TREES) {
    const col = airMix('#241c22', 0.4, { color: AIR, far: 0.7 });
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineCap = 'round';
    ctx.lineWidth = lw;
    const top = HORIZON - 6 - h;
    ctx.beginPath();
    ctx.moveTo(x, HORIZON - 4);
    ctx.lineTo(x + 1, top + 4);
    ctx.stroke();
    // the splintered top
    ctx.beginPath();
    ctx.moveTo(x - lw / 2, top + 5);
    ctx.lineTo(x - 1, top);
    ctx.lineTo(x + 0.5, top + 3);
    ctx.lineTo(x + 2, top - 2);
    ctx.lineTo(x + lw / 2 + 1, top + 5);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = lw * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, top + h * 0.4);
    ctx.lineTo(x + h * 0.3, top + h * 0.2);
    ctx.moveTo(x, top + h * 0.6);
    ctx.lineTo(x - h * 0.25, top + h * 0.45);
    ctx.stroke();
    // the sun's rim down its left
    ctx.strokeStyle = rgba('#ffb070', 0.45);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - lw / 2 + 0.3, HORIZON - 6);
    ctx.lineTo(x - lw / 2 + 0.6, top + 5);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

/** An uneven ring (a shell hole's lip, its bowl, its water): an ellipse with its radius worn ragged, seeded. */
function ragged(ctx: Ctx, x: number, y: number, rx: number, ry: number, seed: number, amt = 0.18): void {
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * TAU;
    const k = 1 + (hash(seed * 13 + (i % 24)) - 0.5) * 2 * amt;
    const px = x + Math.cos(a) * rx * k;
    const py = y + Math.sin(a) * ry * k;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/** One shell hole: dirt thrown out round it in clods and streaks, a churned lip, a dark bowl whose far wall catches
 *  the low sun on its right, rainwater in its bottom holding the orange of the sky. */
function crater(ctx: Ctx, x: number, y: number, rx: number, seed: number): void {
  const ry = rx * 0.32;
  // the throw: streaks and clods out over the mud
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + hash(seed + i) * 0.3;
    const d0 = 1.05 + hash(seed * 2 + i) * 0.2;
    const d1 = d0 + 0.25 + hash(seed * 3 + i) * 0.45;
    ctx.strokeStyle = rgba('#2e2218', 0.35);
    ctx.lineWidth = 1 + rx * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * rx * d0, y + Math.sin(a) * ry * d0);
    ctx.lineTo(x + Math.cos(a) * rx * d1, y + Math.sin(a) * ry * d1);
    ctx.stroke();
    ctx.fillStyle = rgba(i % 2 ? '#3a2c20' : '#7a5e44', 0.8);
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * rx * (d1 + 0.08), y + Math.sin(a) * ry * (d1 + 0.08), 0.8 + rx * 0.04, 0.6 + rx * 0.025, 0, 0, TAU);
    ctx.fill();
  }
  // the lip: heaped mud, lit along its far crest
  ctx.fillStyle = '#6a5240';
  ragged(ctx, x, y - ry * 0.05, rx * 1.18, ry * 1.32, seed, 0.12);
  ctx.fill();
  const lg = ctx.createLinearGradient(0, y - ry * 1.4, 0, y + ry * 1.4);
  lg.addColorStop(0, rgba('#c89a6a', 0.55));
  lg.addColorStop(0.5, rgba('#c89a6a', 0));
  lg.addColorStop(1, rgba('#2a1e14', 0.35));
  ctx.fillStyle = lg;
  ragged(ctx, x, y - ry * 0.05, rx * 1.18, ry * 1.32, seed, 0.12);
  ctx.fill();
  // the bowl
  const bg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  bg.addColorStop(0, '#20180f');
  bg.addColorStop(0.6, '#3a2c20');
  bg.addColorStop(1, '#7a5a40');
  ctx.fillStyle = bg;
  ragged(ctx, x, y, rx, ry, seed + 1, 0.1);
  ctx.fill();
  // its near wall's shadow falling into it from the lip
  const ng = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  ng.addColorStop(0, rgba('#120c08', 0.55));
  ng.addColorStop(0.4, rgba('#120c08', 0));
  ctx.fillStyle = ng;
  ragged(ctx, x, y, rx, ry, seed + 1, 0.1);
  ctx.fill();
  // the water: the sky in it, a bright streak where it meets the light
  const wy = y + ry * 0.3;
  const wg = ctx.createLinearGradient(0, wy - ry * 0.5, 0, wy + ry * 0.5);
  wg.addColorStop(0, '#c07c50');
  wg.addColorStop(1, '#4a3a40');
  ctx.fillStyle = wg;
  ragged(ctx, x + rx * 0.06, wy, rx * 0.6, ry * 0.42, seed + 2, 0.15);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffe8b8', 0.75);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.32, wy - ry * 0.12);
  ctx.lineTo(x + rx * 0.12, wy - ry * 0.14);
  ctx.stroke();
}

/** A knife rest: two timber crosses joined by a rail, wire wound across it. */
function knifeRest(ctx: Ctx, x: number, y: number, s: number): void {
  const col = airMix('#3a2c22', 0.25 * (1 - s), { color: AIR, far: 0.7 });
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2 * s;
  for (const dx of [-14 * s, 14 * s]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - 7 * s, y);
    ctx.lineTo(x + dx + 6 * s, y - 18 * s);
    ctx.moveTo(x + dx + 7 * s, y);
    ctx.lineTo(x + dx - 6 * s, y - 18 * s);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - 14 * s, y - 9 * s);
  ctx.lineTo(x + 14 * s, y - 9 * s);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb070', 0.5);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x - 14 * s - 6 * s, y - 1);
  ctx.lineTo(x - 14 * s + 5 * s, y - 17 * s);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** The barbed wire: strands sagging from rest to rest, barbs along them. */
function wire(ctx: Ctx, pts: [number, number, number][]): void {
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = rgba('#2a2220', 0.85);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, s0] = pts[i];
      const [x1, y1, s1] = pts[i + 1];
      const a0 = y0 - (5 + k * 5) * s0;
      const a1 = y1 - (5 + k * 5) * s1;
      ctx.moveTo(x0, a0);
      ctx.quadraticCurveTo((x0 + x1) / 2, (a0 + a1) / 2 + 4 * (s0 + s1), x1, a1);
      // the barbs
      for (let q = 1; q < 12; q++) {
        const u = q / 12;
        const bx = lerp(x0, x1, u);
        const by = (1 - u) * (1 - u) * a0 + 2 * (1 - u) * u * ((a0 + a1) / 2 + 4 * (s0 + s1)) + u * u * a1;
        ctx.moveTo(bx - 1.4, by - 1.4);
        ctx.lineTo(bx + 1.4, by + 1.4);
        ctx.moveTo(bx + 1.4, by - 1.4);
        ctx.lineTo(bx - 1.4, by + 1.4);
      }
    }
    ctx.stroke();
  }
}

/** No man's land: churned mud running away to the far line, the haze over its distance, ruts and puddles, shell holes,
 *  the wire on its knife rests across the middle distance, a snapped post and a plank. */
function mud(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: HORIZON, w: W, h: H - HORIZON }, '#5a4636', { vary: 0.5, warm: '#8a6a4c', cool: '#2e2a2a', seed: 21, strokes: 0.8, strokeAng: 0 });
  texture(ctx, 'stone', (c) => c.rect(0, HORIZON, W, H - HORIZON), { x: 0, y: HORIZON, w: W, h: H - HORIZON }, { scale: 26, alpha: 0.32 });
  // wet and dry patches: soft blotches, flattened by the distance
  for (let i = 0; i < 160; i++) {
    const z = r();
    const y = HORIZON + 3 + z * z * (H - HORIZON - 3);
    const rx = 6 + z * 40 * (0.4 + r());
    ctx.fillStyle = rgba(r() < 0.55 ? '#2e2218' : '#8a6c50', 0.12 + r() * 0.14);
    ctx.beginPath();
    ctx.ellipse(r() * W, y, rx, rx * (0.16 + z * 0.12), 0, 0, TAU);
    ctx.fill();
  }
  // the churn: short ruts and ridges, each lit on its sun side, bigger nearer
  for (let i = 0; i < 70; i++) {
    const z = r();
    const y = HORIZON + 4 + z * z * (H - HORIZON - 4);
    const x = r() * W;
    const l = 4 + z * 22;
    const bend = (r() - 0.5) * 6 * (0.3 + z);
    ctx.strokeStyle = rgba('#1e160e', 0.3 + z * 0.25);
    ctx.lineWidth = 0.6 + z * 1.8;
    ctx.beginPath();
    ctx.moveTo(x - l, y);
    ctx.quadraticCurveTo(x, y + bend, x + l, y + bend * 0.3);
    ctx.stroke();
    ctx.strokeStyle = rgba('#c09468', 0.25 + z * 0.25);
    ctx.lineWidth = 0.5 + z * 0.9;
    ctx.beginPath();
    ctx.moveTo(x - l, y - 1 - z * 1.6);
    ctx.quadraticCurveTo(x, y + bend - 1 - z * 1.6, x + l, y + bend * 0.3 - 1 - z * 1.6);
    ctx.stroke();
  }
  // rain standing in the ruts: slivers of the sky
  for (let i = 0; i < 14; i++) {
    const z = 0.15 + r() * 0.85;
    const y = HORIZON + 6 + z * z * (H - HORIZON - 30);
    const x = r() * W;
    const l = 5 + z * 26;
    const pg = ctx.createLinearGradient(0, y - 2, 0, y + 2);
    pg.addColorStop(0, '#c08058');
    pg.addColorStop(1, '#4a3634');
    ctx.fillStyle = '#20160e';
    ctx.beginPath();
    ctx.ellipse(x, y + 0.5, l + 1.4, 1 + z * 1.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(x, y, l, 0.6 + z * 1.1, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#fff0c8', 0.7);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x - l * 0.6, y - 0.2);
    ctx.lineTo(x - l * 0.1, y - 0.2);
    ctx.stroke();
  }
  // dead grass in tufts, its tips catching the sun
  for (let i = 0; i < 34; i++) {
    const z = r();
    const y = HORIZON + 6 + z * (H - HORIZON - 6);
    const x = r() * W;
    const h = 2 + z * 7;
    for (let q = 0; q < 5; q++) {
      const lean = (q - 2) * 0.35 + (r() - 0.5) * 0.3;
      ctx.strokeStyle = rgba(q % 2 ? '#8a7048' : '#c8a070', 0.8);
      ctx.lineWidth = 0.5 + z * 0.5;
      ctx.beginPath();
      ctx.moveTo(x + q - 2, y);
      ctx.lineTo(x + q - 2 + Math.sin(lean) * h, y - Math.cos(lean) * h);
      ctx.stroke();
    }
  }
  // the sun raking in from the left over the field, the distance lost in the haze
  const sg = ctx.createLinearGradient(0, 0, W, 0);
  sg.addColorStop(0, rgba('#ffa060', 0.18));
  sg.addColorStop(0.6, rgba('#ffa060', 0.04));
  sg.addColorStop(1, rgba('#1a1018', 0.15));
  ctx.fillStyle = sg;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  const hg = ctx.createLinearGradient(0, HORIZON, 0, HORIZON + 50);
  hg.addColorStop(0, rgba(AIR, 0.65));
  hg.addColorStop(1, rgba(AIR, 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HORIZON, W, 50);
  // the sun's glare off the wet ground under it
  glowAt(ctx, SUN_AT.x + 10, HORIZON + 12, 130, '#ffb070', 0.32, 0.16);
  // the shell holes, far to near
  for (const [i, [x, y, rx]] of CRATERS.entries()) crater(ctx, x, y, rx, i * 7 + 3);
  // the near ground darker, so the mortar and Harold stand off it
  const fg = ctx.createLinearGradient(0, 214, 0, H);
  fg.addColorStop(0, rgba('#140e0a', 0));
  fg.addColorStop(1, rgba('#140e0a', 0.45));
  ctx.fillStyle = fg;
  ctx.fillRect(0, 214, W, H - 214);
  // a near tree, blasted to a splintered stump, at the right: a round trunk flaring to its roots, lit on its left,
  // its top torn into pale splinters
  ctx.save();
  ctx.translate(524, 219);
  ctx.scale(1.4, 1.4);
  ctx.translate(-524, -219);
  groundShadow(ctx, 534, 218, 30, 4.5, 0.65, MUD_SH);
  const trunk = (c: Ctx | Path2D) => {
    c.moveTo(500, 219);
    c.quadraticCurveTo(511, 214, 512, 196);
    c.lineTo(513, 168);
    c.lineTo(509, 156);
    c.lineTo(516, 162);
    c.lineTo(519, 146);
    c.lineTo(523, 160);
    c.lineTo(528, 150);
    c.lineTo(530, 164);
    c.lineTo(536, 158);
    c.lineTo(533, 172);
    c.lineTo(534, 196);
    c.quadraticCurveTo(536, 214, 548, 219);
    c.closePath();
  };
  const tp = new Path2D();
  trunk(tp);
  const bg2 = ctx.createLinearGradient(506, 0, 540, 0);
  bg2.addColorStop(0, '#8a6448');
  bg2.addColorStop(0.3, '#5a3e2c');
  bg2.addColorStop(1, '#22160e');
  ctx.fillStyle = bg2;
  ctx.fill(tp);
  ctx.save();
  ctx.clip(tp);
  ctx.strokeStyle = rgba('#1a100a', 0.55);
  ctx.lineWidth = 1;
  for (let q = 0; q < 6; q++) {
    const bx = 514 + q * 4;
    ctx.beginPath();
    ctx.moveTo(bx, 166);
    ctx.quadraticCurveTo(bx + (q - 2.5) * 0.8, 196, bx + (q - 2.5) * 3, 220);
    ctx.stroke();
  }
  // the splintered top: pale torn wood
  ctx.fillStyle = '#d8b088';
  ctx.beginPath();
  ctx.moveTo(509, 156);
  ctx.lineTo(516, 162);
  ctx.lineTo(519, 146);
  ctx.lineTo(523, 160);
  ctx.lineTo(528, 150);
  ctx.lineTo(530, 164);
  ctx.lineTo(536, 158);
  ctx.lineTo(533, 170);
  ctx.lineTo(513, 168);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#3a2416', 0.5);
  ctx.fillRect(522, 158, 14, 14);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.lineJoin = 'round';
  ctx.stroke(tp);
  ctx.strokeStyle = rgba('#ffc080', 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(505, 217);
  ctx.quadraticCurveTo(512.5, 212, 513.5, 196);
  ctx.lineTo(514.2, 168);
  ctx.stroke();
  ctx.restore();
  // scorch marks: old bursts burnt into the mud
  for (const [sx, sy, sr] of [[300, 196, 26], [150, 214, 22], [420, 172, 18]] as const) {
    const scg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
    scg.addColorStop(0, rgba('#120c08', 0.5));
    scg.addColorStop(1, rgba('#120c08', 0));
    ctx.fillStyle = scg;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#120c08', 0.35);
    ctx.lineWidth = 1;
    for (let q = 0; q < 9; q++) {
      const a = (q / 9) * TAU + sx;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * sr * 0.5, sy + Math.sin(a) * sr * 0.15);
      ctx.lineTo(sx + Math.cos(a) * sr * (1 + hash(q + sx) * 0.4), sy + Math.sin(a) * sr * 0.3 * (1 + hash(q + sx) * 0.4));
      ctx.stroke();
    }
  }
  // spent shells: two empty pizza boxes lying flat by the pit, one sprung open
  groundShadow(ctx, 290, 292, 28, 4, 0.6, MUD_SH);
  solid(ctx, (c) => {
    c.moveTo(258, 288);
    c.lineTo(276, 276);
    c.lineTo(318, 279);
    c.lineTo(302, 293);
    c.closePath();
  }, { x: 258, y: 276, w: 60, h: 17 }, 'canvas', '#d8c090', { line: 1.2, ink: INK });
  ctx.fillStyle = rgba('#b8281a', 0.85);
  ctx.font = 'bold 6px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PIZZA', 288, 287);
  ctx.textAlign = 'left';
  solid(ctx, (c) => {
    c.moveTo(232, 296);
    c.lineTo(244, 286);
    c.lineTo(262, 287);
    c.lineTo(252, 298);
    c.closePath();
  }, { x: 232, y: 286, w: 30, h: 12 }, 'canvas', '#c8ac7c', { line: 1, ink: INK });
  solid(ctx, (c) => {
    c.moveTo(244, 286);
    c.lineTo(250, 274);
    c.lineTo(268, 275);
    c.lineTo(262, 287);
    c.closePath();
  }, { x: 244, y: 274, w: 24, h: 13 }, 'canvas', '#e4d0a4', { line: 1, ink: INK });
  // a snapped fence post and a plank lying
  solid(ctx, (c) => {
    c.moveTo(268, 214);
    c.lineTo(268, 192);
    c.lineTo(271, 188);
    c.lineTo(273, 193);
    c.lineTo(275, 190);
    c.lineTo(275, 214);
    c.closePath();
  }, { x: 268, y: 188, w: 7, h: 26 }, 'wood', '#6a4a30', { line: 1, ink: INK });
  groundShadow(ctx, 276, 214, 9, 2, 0.5, MUD_SH);
  ctx.save();
  ctx.translate(486, 204);
  ctx.rotate(-0.08);
  solid(ctx, (c) => c.rect(-26, -3, 52, 6), { x: -26, y: -3, w: 52, h: 6 }, 'wood', '#7a5a3a', { line: 1, ink: INK });
  ctx.restore();
  // the wire: knife rests across the middle distance, a strand run between them
  const rests: [number, number, number][] = [[-10, 164, 0.8], [58, 160, 0.75], [128, 158, 0.72], [404, 158, 0.72], [470, 161, 0.76], [580, 165, 0.8]];
  wire(ctx, rests);
  for (const [x, y, s] of rests) knifeRest(ctx, x, y, s);
}

/** A sandbag: a fat burlap pillow, its tied ears, lit from the left, the bag above pressing a crease along its top. */
function sandbag(ctx: Ctx, x: number, y: number, bw: number, bh: number, seed: number): void {
  const body = (c: Ctx | Path2D) => {
    c.moveTo(x + 5, y + 2);
    c.quadraticCurveTo(x + bw / 2, y - 3, x + bw - 5, y + 2);
    c.quadraticCurveTo(x + bw + 3, y + bh / 2, x + bw - 5, y + bh - 1);
    c.quadraticCurveTo(x + bw / 2, y + bh + 3, x + 5, y + bh - 1);
    c.quadraticCurveTo(x - 3, y + bh / 2, x + 5, y + 2);
    c.closePath();
  };
  const tone = ['#a88a5c', '#8e744c', '#b0905e', '#9c8458', '#7e6a48'][seed % 5];
  // the dark gap it sits in
  ctx.fillStyle = rgba('#120c08', 0.55);
  ctx.beginPath();
  ctx.ellipse(x + bw / 2, y + bh, bw / 2 + 1, 3, 0, 0, TAU);
  ctx.fill();
  solid(ctx, (c) => body(c), { x: x - 3, y: y - 3, w: bw + 6, h: bh + 6 }, 'canvas', tone, { line: 1.2, ink: INK });
  // its weave and a seam
  ctx.save();
  const p = new Path2D();
  body(p);
  ctx.clip(p);
  ctx.strokeStyle = rgba('#5a4428', 0.22);
  ctx.lineWidth = 0.6;
  for (let q = 2; q < bh; q += 3) {
    ctx.beginPath();
    ctx.moveTo(x, y + q);
    ctx.lineTo(x + bw, y + q + 1);
    ctx.stroke();
  }
  const lg = ctx.createLinearGradient(0, y, 0, y + bh);
  lg.addColorStop(0, rgba('#ffd8a0', 0.3));
  lg.addColorStop(0.4, rgba('#ffd8a0', 0));
  lg.addColorStop(1, rgba('#1a1008', 0.45));
  ctx.fillStyle = lg;
  ctx.fillRect(x - 4, y - 4, bw + 8, bh + 8);
  // its stitched seam along the middle
  ctx.strokeStyle = rgba('#3a2a18', 0.55);
  ctx.lineWidth = 0.7;
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.moveTo(x + 6, y + bh * 0.42 + (seed % 3));
  ctx.quadraticCurveTo(x + bw / 2, y + bh * 0.36 + (seed % 3), x + bw - 6, y + bh * 0.44 + (seed % 3));
  ctx.stroke();
  ctx.setLineDash([]);
  // mud splashed up its lower half
  ctx.fillStyle = rgba('#4a3828', 0.35);
  for (let q = 0; q < 4; q++) {
    ctx.beginPath();
    ctx.ellipse(x + 6 + hash(seed * 3 + q) * (bw - 12), y + bh - 2, 4 + hash(seed + q) * 5, 3, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the low sun's rim along its top
  ctx.strokeStyle = rgba('#ffd090', 0.75);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 1.6);
  ctx.quadraticCurveTo(x + bw * 0.4, y - 1.6, x + bw * 0.7, y + 0.4);
  ctx.stroke();
  // the tied ear on its left
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + bh / 2 - 3);
  ctx.lineTo(x - 3, y + bh / 2 - 5);
  ctx.moveTo(x + 1, y + bh / 2 + 2);
  ctx.lineTo(x - 3, y + bh / 2 + 4);
  ctx.stroke();
}

/** The trench's parapet across the near right: three courses of sandbags, staggered, stepping down at their left end;
 *  the low wall of the mortar's pit behind it on the left. */
function parapet(ctx: Ctx): void {
  // the pit's back wall, on the far side of the mortar
  for (const [x, y, bw] of [[-14, 218, 44], [26, 216, 44], [66, 220, 42], [-30, 236, 44], [8, 234, 44], [48, 238, 44], [88, 240, 40]] as const) sandbag(ctx, x, y, bw, 20, Math.round(x + y));
  // its contact shadow along the front, then the courses back to front
  ctx.fillStyle = rgba(MUD_SH, 0.4);
  ctx.beginPath();
  ctx.moveTo(296, 262);
  ctx.lineTo(W, 242);
  ctx.lineTo(W, 260);
  ctx.lineTo(300, 276);
  ctx.closePath();
  ctx.fill();
  const rows: [number, number, number][] = [
    [346, 246, 0],
    [318, 262, 20],
    [298, 278, 0],
  ];
  for (const [x0, y, off] of rows) {
    for (let x = x0 - off; x < W + 10; x += 46) sandbag(ctx, x, y, 48, 21, Math.round(x * 0.1 + y));
  }
}

/** The crate of pizza shells at the left, its lid off: pizzas stood on edge in it, the stencil on its side. */
function crate(ctx: Ctx): void {
  const x = 18;
  const y = 252;
  const cw = 96;
  groundShadow(ctx, x + cw / 2 + 14, y + 46, cw * 0.6, 6, 0.6, MUD_SH);
  // the inside back wall and the opening
  solid(ctx, (c) => {
    c.moveTo(x, y);
    c.lineTo(x + 12, y - 12);
    c.lineTo(x + cw + 12, y - 12);
    c.lineTo(x + cw, y);
    c.closePath();
  }, { x, y: y - 12, w: cw + 12, h: 12 }, 'wood', '#3a2618', { line: 1.2, ink: INK });
  // the pizzas stood on edge, leaning back
  for (let i = 0; i < 4; i++) pizza(ctx, x + 20 + i * 20, y - 6, 15, 0.55, -1.3 + i * 0.08, 20 + i);
  // the side towards us and the right end
  solid(ctx, (c) => c.rect(x, y, cw, 46), { x, y, w: cw, h: 46 }, 'wood', '#7a6a3c', { line: CARD_LINE, ink: INK });
  solid(ctx, (c) => {
    c.moveTo(x + cw, y);
    c.lineTo(x + cw + 12, y - 12);
    c.lineTo(x + cw + 12, y + 34);
    c.lineTo(x + cw, y + 46);
    c.closePath();
  }, { x: x + cw, y: y - 12, w: 12, h: 58 }, 'wood', '#4a4024', { line: 1.2, ink: INK });
  ctx.strokeStyle = rgba('#2a2010', 0.6);
  ctx.lineWidth = 1;
  for (const yy of [y + 15, y + 31]) {
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + cw, yy);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#f0e4b8', 0.85);
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIZZA SHELLS', x + cw / 2, y + 23);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // the sun along its top edge
  ctx.strokeStyle = rgba('#ffd090', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + 1);
  ctx.lineTo(x + cw - 1, y + 1);
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  farLine(ctx, r);
  mud(ctx, r);
  parapet(ctx);
  crate(ctx);
}

// ——— the mortar (painted once) ———

const MW = 220;
const MH = 220;
/** Where the mortar's canvas sits in the scene (its top left). */
const MX = 110;
const MY = 86;
/** The tube: its breech (on the baseplate) to its muzzle; its length, its angle, its half-width. */
const BREECH = { x: 196, y: 272 };
const TUBE_L = Math.hypot(MOUTH.x - BREECH.x, MOUTH.y - BREECH.y);
const TUBE_A = Math.atan2(MOUTH.y - BREECH.y, MOUTH.x - BREECH.x);
const TUBE_R = 17;

/** The mortar from behind and a little to its side: a round steel baseplate bedded in the mud, the tube in olive
 *  drab standing up out of its socket towards the far line (PIZZA stencilled up it, a reinforced muzzle), on its
 *  bipod: an elevating screw with its crank, two legs splayed to spade feet. */
function mortarCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(MW, MH);
  x.translate(-MX, -MY);
  const { x: bx, y: by } = BREECH;
  // the baseplate: its shadow, its thick rim, its ribbed top, mud heaped against it
  // the tube's long shadow thrown off to the right by the low sun
  const shg = x.createLinearGradient(bx, 0, bx + 130, 0);
  shg.addColorStop(0, rgba(MUD_SH, 0.6));
  shg.addColorStop(1, rgba(MUD_SH, 0));
  x.fillStyle = shg;
  x.beginPath();
  x.moveTo(bx, by - 2);
  x.lineTo(bx + 130, by + 4);
  x.lineTo(bx + 128, by + 16);
  x.lineTo(bx, by + 12);
  x.closePath();
  x.fill();
  groundShadow(x, bx + 22, by + 10, 60, 10, 0.7, MUD_SH, 1.6);
  solid(x, (p) => p.ellipse(bx, by + 4, 44, 12, 0, 0, TAU), { x: bx - 44, y: by - 8, w: 88, h: 24 }, 'iron', '#4a4c3a', { line: CARD_LINE, ink: INK });
  solid(x, (p) => p.ellipse(bx, by, 44, 12, 0, 0, TAU), { x: bx - 44, y: by - 12, w: 88, h: 24 }, 'iron', '#5e6248', { line: 1.4, ink: INK });
  x.strokeStyle = rgba('#2a2c20', 0.7);
  x.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    x.beginPath();
    x.moveTo(bx + Math.cos(a) * 12, by + Math.sin(a) * 3.4);
    x.lineTo(bx + Math.cos(a) * 40, by + Math.sin(a) * 10.6);
    x.stroke();
  }
  x.strokeStyle = rgba('#e8d0a0', 0.6);
  x.lineWidth = 1;
  x.beginPath();
  x.ellipse(bx, by, 43, 11, 0, Math.PI * 1.05, Math.PI * 1.7);
  x.stroke();
  // the mud it's bedded in, heaped over its near rim
  x.fillStyle = '#4a3828';
  x.beginPath();
  x.moveTo(bx - 50, by + 8);
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    x.lineTo(bx - 50 + u * 100, by + 10 + Math.sin(u * Math.PI) * 4 - hash(i + 30) * 4);
  }
  x.lineTo(bx + 50, by + 18);
  x.lineTo(bx - 50, by + 18);
  x.closePath();
  x.fill();
  for (let i = 0; i < 9; i++) {
    const cx2 = bx - 46 + hash(i + 40) * 92;
    const cy2 = by + 10 + hash(i + 41) * 6;
    x.fillStyle = i % 2 ? '#6a5038' : '#2e2218';
    x.beginPath();
    x.ellipse(cx2, cy2, 2 + hash(i + 42) * 3, 1.4 + hash(i + 43) * 1.4, hash(i) * 2, 0, TAU);
    x.fill();
  }
  // the bipod: the elevating screw down from the tube's collar, its crank, the legs splayed to their spades
  const col = { x: bx + Math.cos(TUBE_A) * TUBE_L * 0.62, y: by + Math.sin(TUBE_A) * TUBE_L * 0.62 };
  const yoke = { x: col.x + 12, y: col.y + 30 };
  const feet: [number, number][] = [[yoke.x - 8, by - 4], [yoke.x + 40, by - 14]];
  x.lineCap = 'round';
  for (const [i, [fx, fy]] of feet.entries()) {
    const shade = i ? '#2e3226' : '#40442e';
    x.strokeStyle = INK;
    x.lineWidth = 8.5;
    x.beginPath();
    x.moveTo(yoke.x, yoke.y);
    x.lineTo(fx, fy);
    x.stroke();
    x.strokeStyle = shade;
    x.lineWidth = 6;
    x.stroke();
    x.strokeStyle = rgba('#e8d0a0', 0.5);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(yoke.x - 1.5, yoke.y);
    x.lineTo(fx - 1.5, fy);
    x.stroke();
    groundShadow(x, fx + 4, fy + 3, 9, 2.4, 0.55, MUD_SH);
    solid(x, (p) => p.ellipse(fx, fy + 1, 7, 2.6, 0, 0, TAU), { x: fx - 7, y: fy - 2, w: 14, h: 6 }, 'iron', '#3a3c2c', { line: 1, ink: INK });
  }
  // the cross bar between the legs
  x.strokeStyle = INK;
  x.lineWidth = 3.6;
  x.beginPath();
  x.moveTo(lerp(yoke.x, feet[0][0], 0.55), lerp(yoke.y, feet[0][1], 0.55));
  x.lineTo(lerp(yoke.x, feet[1][0], 0.55), lerp(yoke.y, feet[1][1], 0.55));
  x.stroke();
  x.strokeStyle = '#40442e';
  x.lineWidth = 2;
  x.stroke();
  x.lineCap = 'butt';
  solid(x, (p) => p.roundRect(col.x - 1, col.y, 9, yoke.y - col.y + 4, 2), { x: col.x - 1, y: col.y, w: 9, h: yoke.y - col.y + 4 }, 'iron', '#55593e', { line: 1.2, ink: INK });
  x.strokeStyle = rgba('#1a1a12', 0.6);
  x.lineWidth = 0.8;
  for (let yy = col.y + 6; yy < yoke.y; yy += 3) {
    x.beginPath();
    x.moveTo(col.x, yy);
    x.lineTo(col.x + 7, yy + 1.5);
    x.stroke();
  }
  // the crank: an arm out to the left, its knob
  x.strokeStyle = INK;
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(col.x + 2, yoke.y - 2);
  x.lineTo(col.x - 12, yoke.y - 6);
  x.stroke();
  solid(x, (p) => p.ellipse(col.x - 13, yoke.y - 9, 2.6, 4, 0, 0, TAU), { x: col.x - 16, y: yoke.y - 13, w: 6, h: 8 }, 'enamel', '#2a2a24', { line: 0.8, ink: INK });
  // the tube, in its own frame: along +x from the breech, its sunlit side towards -y (up and left)
  x.save();
  x.translate(bx, by);
  x.rotate(TUBE_A);
  const L = TUBE_L;
  const R = TUBE_R;
  // the ball of the breech in its socket
  solid(x, (p) => p.ellipse(4, 0, 10, R + 2, 0, 0, TAU), { x: -6, y: -R - 2, w: 20, h: R * 2 + 4 }, 'iron', '#4a4e38', { line: CARD_LINE, ink: INK });
  solid(x, (p) => p.rect(6, -R, L - 6, R * 2), { x: 6, y: -R, w: L - 6, h: R * 2 }, 'iron', '#5a6440', { line: CARD_LINE, ink: INK });
  const tg = x.createLinearGradient(0, -R, 0, R);
  tg.addColorStop(0, rgba('#ffd8a0', 0.4));
  tg.addColorStop(0.22, rgba('#ffe8c0', 0.62));
  tg.addColorStop(0.4, rgba('#ffd8a0', 0.08));
  tg.addColorStop(0.52, rgba('#0a0c06', 0.3));
  tg.addColorStop(1, rgba('#0a0c06', 0.72));
  x.fillStyle = tg;
  x.fillRect(7, -R + 0.8, L - 7, R * 2 - 1.6);
  // the sun's hard rim down its lit edge
  x.strokeStyle = rgba('#ffd8a0', 0.95);
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(10, -R + 1.2);
  x.lineTo(L - 2, -R + 1.2);
  x.stroke();
  // a hard specular streak along the lit side
  x.strokeStyle = rgba('#fff4dc', 0.8);
  x.lineWidth = 1.4;
  x.beginPath();
  x.moveTo(14, -R * 0.55);
  x.lineTo(L - 14, -R * 0.55);
  x.stroke();
  // the bands: the bipod's collar, the muzzle's reinforcing ring
  for (const [u0, u1, rr] of [[0.56, 0.68, R + 3], [L - 12, L, R + 2.6]] as const) {
    const a0 = u0 < 1 ? L * u0 : u0;
    const a1 = u1 <= 1 ? L * u1 : u1;
    solid(x, (p) => p.roundRect(a0, -rr, a1 - a0, rr * 2, 2), { x: a0, y: -rr, w: a1 - a0, h: rr * 2 }, 'iron', '#4e5636', { line: 1.4, ink: INK });
    x.fillStyle = tg;
    x.fillRect(a0 + 0.6, -rr + 0.6, a1 - a0 - 1.2, rr * 2 - 1.2);
  }
  // scuffs on the paint, the bare steel
  for (let i = 0; i < 12; i++) {
    x.fillStyle = rgba(hash(i + 3) < 0.6 ? '#b8b8a8' : '#2a2a1a', 0.35);
    x.beginPath();
    x.ellipse(16 + hash(i) * (L - 34), (hash(i + 9) - 0.5) * R * 1.5, 1 + hash(i + 1) * 2.4, 0.6 + hash(i + 2), 0, 0, TAU);
    x.fill();
  }
  // PIZZA stencilled up it
  x.fillStyle = rgba('#efe4c0', 0.88);
  x.font = 'bold 11px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('PIZZA', L * 0.32, 1.5);
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  // the muzzle: its mouth seen a little end-on, dark inside, its lip lit
  x.fillStyle = '#4e5636';
  x.beginPath();
  x.ellipse(L, 0, 5.5, R + 2.6, 0, 0, TAU);
  x.fill();
  x.fillStyle = '#0e0c08';
  x.beginPath();
  x.ellipse(L + 0.5, 0, 4, R - 1, 0, 0, TAU);
  x.fill();
  x.strokeStyle = INK;
  x.lineWidth = 1.4;
  x.beginPath();
  x.ellipse(L, 0, 5.5, R + 2.6, 0, 0, TAU);
  x.stroke();
  x.strokeStyle = rgba('#ffe8c0', 0.8);
  x.lineWidth = 1.1;
  x.beginPath();
  x.ellipse(L, 0, 5.5, R + 2.6, 0, Math.PI * 1.15, Math.PI * 1.85);
  x.stroke();
  x.restore();
  return c;
}

/** A pizza seen at an angle: crust ring, sauce, cheese, pepperoni; `tilt` squashes it (0 face on … 1 edge on). */
function pizza(ctx: Ctx, x: number, y: number, rad: number, tilt: number, rot: number, seed: number): void {
  const ry = rad * Math.max(0.12, 1 - tilt);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // the crust's edge (thickness below)
  ctx.fillStyle = '#a8601e';
  ctx.beginPath();
  ctx.ellipse(0, rad * 0.06, rad, ry, 0, 0, TAU);
  ctx.fill();
  const cg = ctx.createRadialGradient(-rad * 0.3, -ry * 0.3, rad * 0.1, 0, 0, rad);
  cg.addColorStop(0, '#f8d070');
  cg.addColorStop(1, '#d8902e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(0, 0, rad, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c8301a';
  ctx.beginPath();
  ctx.ellipse(0, 0, rad * 0.8, ry * 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f8e090';
  ctx.beginPath();
  ctx.ellipse(-rad * 0.04, -ry * 0.04, rad * 0.7, ry * 0.68, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const a = hash(seed * 7 + i) * TAU;
    const d = 0.25 + hash(seed * 5 + i) * 0.35;
    ctx.fillStyle = '#b8281a';
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * rad * d, Math.sin(a) * ry * d, rad * 0.13, ry * 0.13, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.8, rad * 0.06);
  ctx.beginPath();
  ctx.ellipse(0, 0, rad, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

const SUN: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fffaf0', shade: '#8a7a8a' },
  wash: '#fffaf4',
  bounce: { col: '#e8885a', a: 0.3 },
  rims: [{ from: [-0.8, -0.5], col: '#fffbe0', a: 0.85, w: 3 }],
};
interface Parts {
  mortar: HTMLCanvasElement;
  feet: { rest: LitFoot; hit: LitFoot; col: HTMLCanvasElement }[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Parts['feet'] = [];
  for (const [i, f] of FEET.entries()) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: -0.15, wiggle: [0.1, -0.1, 0.1, -0.05, 0.1] }), f.w, { leg: 120, light: SUN }));
    yield;
    const hit = legTop(yield* litFootSteps(f.id, i === 0 ? STANCES.struck.pose : pose({ curl: 0.4, wiggle: [0.2, 0.1, 0.15, 0.1, 0.2] }), f.w, { leg: 120, light: SUN }));
    yield;
    feet.push({ rest, hit, col: legColumn(rest, { col: '#5a4a4a', a: 0.25 }) });
  }
  return (partsC.v = { mortar: mortarCanvas(), feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the live parts ———

/** A soft puff of smoke: lit towards the sun on its upper left, its body grey-brown. */
function puff(ctx: Ctx, x: number, y: number, rr: number, a: number, body = '#6a5c5a', lit = '#e0a070'): void {
  if (a <= 0.003 || rr <= 0) return;
  const g = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.35, rr * 0.05, x, y, rr);
  g.addColorStop(0, rgba(lit, a));
  g.addColorStop(0.45, rgba(body, a * 0.85));
  g.addColorStop(1, rgba(body, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rr, 0, TAU);
  ctx.fill();
}

/** The war going on far off, all the time: flashes flickering under the far line, the plumes rising and leaning
 *  away, the fire in the farmhouse window. (Each a whole number of turns a loop: no join.) */
function distance(ctx: Ctx, t: number): void {
  const ph = t / LOOP;
  // the flashes: a glow under the ridge, then gone
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, HORIZON - 2);
  ctx.clip();
  for (const [i, [x, n]] of ([[150, 2], [330, 3], [520, 1]] as const).entries()) {
    const on = Math.max(0, Math.sin(t * w(TAU * (n / LOOP)) + i * 2.1)) ** 14;
    glowFast(ctx, x, HORIZON - 4, 40, '#ffc070', 0.55 * on);
  }
  ctx.restore();
  // the plumes: puffs rising off the same roots, swelling, leaning off on the wind, thinning
  for (const [j, [px, py, s]] of PLUMES.entries()) {
    for (let i = 0; i < 7; i++) {
      const u = (ph * 2 + i / 7 + j * 0.37) % 1;
      const x = px + u * u * 70 * s + Math.sin(u * 5 + i) * 3;
      const y = py - u * 74 * s;
      puff(ctx, x, y, (5 + u * 18) * s, 0.32 * Math.sin(u * Math.PI), '#5a4a4e', '#c08a6a');
    }
  }
  // far shell bursts on the ridge: a flash, then a dark puff climbing and spreading (two, half a loop apart)
  for (const [i, [bx2, off]] of ([[150, 0.12], [350, 0.62]] as const).entries()) {
    const u = (ph + off) % 1;
    if (u < 0.32) {
      const k = u / 0.32;
      glowFast(ctx, bx2, HORIZON - 8, 30 * (1 - k) + 6, '#ffd080', 0.8 * (1 - sstep(0, 0.25, k)));
      for (let q = 0; q < 5; q++) {
        const qx = bx2 + (hash(q + i * 9) - 0.5) * 16 * (0.4 + k) + k * 10;
        const qy = HORIZON - 8 - k * (18 + q * 5);
        puff(ctx, qx, qy, 4 + k * 10, 0.45 * sstep(0, 0.08, k) * (1 - sstep(0.4, 1, k)), '#4e4246', '#d09a70');
      }
    }
  }
  // the fire in the farmhouse window
  const fl = 0.55 + 0.25 * Math.sin(t * w(TAU * 3)) + 0.2 * Math.sin(t * w(TAU * 7) + 1);
  glowFast(ctx, 403, HORIZON - 16, 9, '#ff8a3a', 0.6 * fl);
  ctx.fillStyle = rgba('#ffb050', 0.5 + 0.4 * fl);
  ctx.fillRect(400.5, HORIZON - 19.5, 5, 5.5);
}

/** The pizza's flight: out of the muzzle up its line, over the top of the picture and down on Harold's toes. */
function flight(t: number): { x: number; y: number; s: number; spin: number } | null {
  if (t < B.pop || t > B.hit) return null;
  const u = (t - B.pop) / (B.hit - B.pop);
  const tx = FEET[0].x - 4;
  const ty = FEET[0].y - FEET[0].w * 0.5;
  const sx = MOUTH.x + Math.cos(TUBE_A) * 4;
  const sy = MOUTH.y + Math.sin(TUBE_A) * 4;
  const x = lerp(sx, tx, u);
  const apex = -34;
  const y = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * apex + u * u * ty;
  return { x, y, s: lerp(1, 0.55, u), spin: t * 14 };
}

/** The mortar: the next pizza shell slid down its tube, the shot (the tube driven back into its plate, a flash, a
 *  blast of smoke out of the muzzle, mud jumping off the plate), and the smoke still curling from its mouth after. */
function mortar(ctx: Ctx, P: Parts, t: number): void {
  const dx = Math.cos(TUBE_A);
  const dy = Math.sin(TUBE_A);
  // the shell going in: down the tube's line from off the top, into the mouth
  if (t > B.load0 && t < B.pop) {
    const u = sstep(B.load0, B.pop - 0.08, t);
    const d = lerp(150, -24, u * u);
    const sx = MOUTH.x + dx * d;
    const sy = MOUTH.y + dy * d;
    ctx.save();
    // (only the part still out of the mouth shows)
    ctx.translate(MOUTH.x, MOUTH.y);
    ctx.rotate(TUBE_A);
    ctx.beginPath();
    ctx.rect(1, -80, 300, 160);
    ctx.rotate(-TUBE_A);
    ctx.translate(-MOUTH.x, -MOUTH.y);
    ctx.clip();
    // its streak behind it
    ctx.strokeStyle = rgba('#fff4e0', 0.35 * u);
    ctx.lineWidth = 2;
    for (const o of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(sx - dy * o + dx * 18, sy + dx * o + dy * 18);
      ctx.lineTo(sx - dy * o + dx * 44, sy + dx * o + dy * 44);
      ctx.stroke();
    }
    pizza(ctx, sx, sy, 13, 0.8, TUBE_A + Math.PI / 2, 4);
    ctx.restore();
  }
  // the kick: the tube driven back down its line into the plate and springing back
  const k = t - B.pop;
  const kick = k > -0.02 && k < 0.5 ? sstep(-0.02, 0.03, k) * (1 - sstep(0.03, 0.4, k)) : 0;
  ctx.drawImage(P.mortar, MX - dx * kick * 10, MY - dy * kick * 10);
  // the shot
  if (k > 0 && k < 0.2) {
    const f = 1 - k / 0.2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, MOUTH.x + dx * 10, MOUTH.y + dy * 10, 60 * f + 10, '#ffd080', 0.9 * f);
    ctx.restore();
    // the flash: a star of flame out of the mouth
    ctx.save();
    ctx.translate(MOUTH.x, MOUTH.y);
    ctx.rotate(TUBE_A);
    ctx.fillStyle = rgba('#fff0b0', f);
    ctx.beginPath();
    ctx.moveTo(2, -TUBE_R);
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI;
      const rr = (i % 2 ? 16 : 34) * (0.6 + f * 0.6);
      ctx.lineTo(4 + Math.cos(a) * rr, Math.sin(a) * rr * 0.75);
    }
    ctx.lineTo(2, TUBE_R);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#ff9a3a', f * 0.8);
    ctx.beginPath();
    ctx.ellipse(10, 0, 12 * f + 4, 9 * f + 3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // the blast's dust rolling out low round the plate
  if (k > 0 && k < 1.6) {
    for (let i = 0; i < 9; i++) {
      const sd = i % 2 ? 1 : -1;
      const out = (1 - Math.exp(-k * 3)) * (30 + hash(i + 90) * 40);
      puff(ctx, BREECH.x + sd * (36 + out), BREECH.y + 4 - out * 0.12 - k * 6, (6 + k * 12) * (0.7 + hash(i + 91) * 0.6), 0.4 * (1 - sstep(0.2, 1.6, k)), '#6a5644', '#c8a070');
    }
  }
  // a ring of smoke blown off the muzzle
  if (k > 0 && k < 1.2) {
    const u = k / 1.2;
    ctx.save();
    ctx.translate(MOUTH.x + dx * (8 + u * 30), MOUTH.y + dy * (8 + u * 30));
    ctx.rotate(TUBE_A);
    ctx.strokeStyle = rgba('#d8ccc0', 0.55 * (1 - u));
    ctx.lineWidth = 5 * (1 - u * 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, 5 + u * 8, TUBE_R + 4 + u * 22, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // mud jumping off round the plate
  if (k > 0 && k < 0.9) {
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * (1.05 + (i / 9) * 0.9);
      const v = 40 + hash(i + 70) * 50;
      const px = BREECH.x + Math.cos(a) * (30 + v * k);
      const py = BREECH.y + 2 + Math.sin(a) * v * k * 0.9 + 160 * k * k;
      if (py > BREECH.y + 12) continue;
      ctx.fillStyle = '#3a2a1e';
      ctx.beginPath();
      ctx.arc(px, py, 1.4 + hash(i) * 1.4, 0, TAU);
      ctx.fill();
    }
  }
}

/** The smoke off the mortar: the blast's cloud rolling out of the muzzle and up on the wind, then thinning; and all
 *  the while a thin curl rising out of the hot tube (two rounds a loop: it never stops). */
function muzzleSmoke(ctx: Ctx, t: number): void {
  const dx = Math.cos(TUBE_A);
  const dy = Math.sin(TUBE_A);
  const k = t - B.pop;
  if (k > 0 && k < 4.6) {
    for (let i = 0; i < 12; i++) {
      const sp = 0.4 + hash(i + 5) * 0.8;
      const out = (1 - Math.exp(-k * 4)) * (20 + hash(i) * 46) * sp;
      const side = (hash(i + 2) - 0.5) * 2;
      const x = MOUTH.x + dx * out - dy * side * 18 + k * (10 + hash(i + 3) * 14);
      const y = MOUTH.y + dy * out + dx * side * 18 - k * (8 + hash(i + 4) * 10);
      const rr = (8 + hash(i + 6) * 8) * (0.6 + Math.sqrt(k) * 1.1);
      const a = 0.6 * sstep(0, 0.06, k) * (1 - sstep(0.6, 4.6, k));
      puff(ctx, x, y, rr, a, '#8a7e78', '#f0c090');
    }
  }
  // the curl
  for (let i = 0; i < 8; i++) {
    const u = ((t / LOOP) * 2 + i / 8) % 1;
    const x = MOUTH.x + dx * 4 + Math.sin(u * 6 + i * 0.7) * 4 + u * u * 34;
    const y = MOUTH.y + dy * 4 - u * 62;
    puff(ctx, x, y, 3 + u * 12, 0.3 * Math.sin(u * Math.PI), '#7a706c', '#e8b080');
  }
}

/** Ash and a few embers coming down over everything, drifting on the wind, and the smoke off the blasted stump: all
 *  loop long (each crosses the frame a whole number of times a loop). */
function ash(ctx: Ctx, t: number): void {
  const ph = t / LOOP;
  for (let i = 0; i < 26; i++) {
    const ember = i % 6 === 0;
    const y = ((hash(i + 200) + ph * (1 + (i % 2))) % 1) * (H + 20) - 10;
    const x = (hash(i + 201) * W + Math.sin(ph * TAU * 2 + i) * 14 + y * 0.25) % W;
    if (ember) {
      const fl = 0.6 + 0.4 * Math.sin(ph * TAU * 6 + i);
      glowFast(ctx, x, y, 4, '#ff9040', 0.5 * fl);
      ctx.fillStyle = rgba('#ffc060', 0.9 * fl);
      ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
    } else {
      ctx.fillStyle = rgba(i % 3 ? '#cfc4b8' : '#8a7e76', 0.55);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ph * TAU * 3 + i);
      ctx.fillRect(-1.4, -0.5, 2.8, 1);
      ctx.restore();
    }
  }
}

/** The smoke still coming off the blasted stump at the right, embers glowing in its splinters. */
function stumpSmoke(ctx: Ctx, t: number): void {
  for (const [i, [ex, ey]] of ([[520, 152], [530, 162], [536, 150]] as const).entries()) {
    const fl = 0.55 + 0.45 * Math.sin(t * w(TAU * (3 + i) / LOOP) + i * 2);
    glowFast(ctx, ex, ey, 7, '#ff7a30', 0.7 * fl);
    ctx.fillStyle = rgba('#ffb050', 0.6 + 0.4 * fl);
    ctx.beginPath();
    ctx.arc(ex, ey, 1.4, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    const u = ((t / LOOP) * 2 + i / 6) % 1;
    puff(ctx, 528 + u * u * 26 + Math.sin(u * 5 + i) * 2, 148 - u * 60, 3 + u * 10, 0.3 * Math.sin(u * Math.PI), '#5e5254', '#d09a70');
  }
}

/** The wire's barbs catching the sun in turn. */
function glints(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, [x, y]] of ([[30, 150], [96, 146], [432, 144], [505, 148], [168, 144]] as const).entries()) {
    const on = Math.max(0, Math.sin(t * w(TAU * (2 / LOOP)) + i * 1.3)) ** 8;
    glowAt(ctx, x, y, 6, '#ffe0a0', 0.6 * on);
  }
  ctx.restore();
}

/** The foot at t: waiting (a shuffle), bracing as the pizza comes, Harold knocked back and hopping. */
function footAt(i: number, t: number): { hit: boolean; lift: number; tilt: number; dx: number } {
  const k = t - B.hit;
  const brace = sstep(B.pop + 0.6, B.hit, t) * (1 - sstep(B.hit, B.hit + 0.2, t));
  if (i === 0) {
    const hit = k > 0 && k < 1.6;
    const knock = hit ? Math.exp(-k * 2.5) : 0;
    const hop = hit ? Math.abs(Math.sin((k / 0.5) * Math.PI)) * 18 * (1 - sstep(0.8, 1.6, k)) : 0;
    return { hit, lift: hop, tilt: knock * 0.2 + Math.sin(t * w(1)) * 0.02 - brace * 0.04, dx: knock * 16 };
  }
  return { hit: false, lift: 0, tilt: Math.sin(t * w(1) + i * 1.7) * 0.02 - brace * 0.03, dx: 0 };
}

function feet(ctx: Ctx, P: Parts, t: number): void {
  for (let i = FEET.length - 1; i >= 0; i--) {
    const f = FEET[i];
    const p = P.feet[i];
    const s = footAt(i, t);
    const st = { tilt: s.tilt, sx: 1, sy: 1, lift: (s.lift * 220) / f.w };
    groundShadow(ctx, f.x + 6 + s.dx, f.y + 1, f.w * 0.5 * (1 - s.lift / 70), f.w * 0.1, 0.62, MUD_SH);
    const lf = s.hit ? p.hit : p.rest;
    drawLegColumn(ctx, lf, p.col, st, f.x + s.dx, f.y, f.w, 260);
    drawLitFoot(ctx, lf, st, f.x + s.dx, f.y, f.w);
  }
  // the cheese and sauce left on Harold's toes, a slice dropping off
  const k = t - B.hit;
  const on = sstep(0, 0.05, k) * (1 - sstep(B.recover - B.hit, B.feed1 - B.hit, k));
  if (on > 0) {
    const f = FEET[0];
    const s = footAt(0, t);
    ctx.save();
    ctx.translate(f.x + s.dx, f.y - s.lift);
    ctx.rotate(s.tilt);
    ctx.globalAlpha = on;
    // a splat of it across his toes: a ragged sheet of melted cheese over a rim of sauce, pepperoni on it, and
    // cheese running off in thick drips that stretch as he hops
    const cy = -f.w * 0.3;
    const rw = f.w * 0.42;
    const blob = (grow: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * TAU;
        const rr = (1 + (hash(i * 3) - 0.5) * 0.35) * grow;
        const px = Math.cos(a) * rw * rr;
        const py = cy + Math.sin(a) * rw * 0.42 * rr;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = '#b8281a';
    blob(1.08);
    ctx.fill();
    const cg = ctx.createLinearGradient(0, cy - rw * 0.4, 0, cy + rw * 0.4);
    cg.addColorStop(0, '#fff4c0');
    cg.addColorStop(1, '#e8b850');
    ctx.fillStyle = cg;
    blob(0.92);
    ctx.fill();
    // the drips off its lower edge
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * rw * 0.6 + (hash(i + 7) - 0.5) * 6;
      const len = f.w * (0.1 + hash(i + 2) * 0.1) * (0.6 + sstep(0, 1.4, k) * 0.8);
      const top = cy + rw * 0.3;
      ctx.fillStyle = '#f0c860';
      ctx.beginPath();
      ctx.moveTo(dx - 4, top);
      ctx.quadraticCurveTo(dx - 3, top + len * 0.7, dx, top + len);
      ctx.quadraticCurveTo(dx + 3, top + len * 0.7, dx + 4, top);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(dx, top + len, 3, 0, TAU);
      ctx.fill();
    }
    // pepperoni
    for (let i = 0; i < 3; i++) {
      const px = (i - 1) * rw * 0.5 + (hash(i + 11) - 0.5) * 6;
      const py = cy + (hash(i + 13) - 0.5) * rw * 0.25;
      ctx.fillStyle = '#c8301a';
      ctx.beginPath();
      ctx.ellipse(px, py, f.w * 0.06, f.w * 0.035, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.35);
      ctx.beginPath();
      ctx.ellipse(px - 1.5, py - 1, f.w * 0.025, f.w * 0.012, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 1;
    blob(1.08);
    ctx.stroke();
    ctx.restore();
  }
  // the pizza itself, flopped in the mud at his feet
  if (k > 0 && k < LOOP - B.hit + B.pop - 0.1) {
    const sl = sstep(0.1, 0.5, k) * (1 - sstep(B.feed0 - B.hit, B.feed1 - B.hit, k));
    if (sl > 0) {
      ctx.globalAlpha = sl;
      groundShadow(ctx, FEET[0].x - 30 - sstep(0, 0.5, k) * 16, FEET[0].y + 12, 30, 5, 0.5, MUD_SH);
      pizza(ctx, FEET[0].x - 34 - sstep(0, 0.5, k) * 16, FEET[0].y + 8, 30, 0.75, 0.1, 9);
      ctx.globalAlpha = 1;
    }
  }
}

/** The hit: a splat of sauce, a burst of mud rolling out low, flecks of it thrown. */
function impact(ctx: Ctx, t: number): void {
  const k = t - B.hit;
  if (k < 0 || k > 1.8) return;
  const f = FEET[0];
  const x = f.x;
  const y = f.y;
  // the mud's burst: spray and dirt, soft billows spreading low and rising, lighter at their edges, thinning
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (0.95 + (i / 12) * 1.1);
    const d = 8 + k * 80 * (0.5 + hash(i) * 0.7);
    const rr = (10 + k * 42) * (0.55 + hash(i + 40) * 0.9);
    const px = x + Math.cos(a) * d * 1.3;
    const py = y - 2 + Math.sin(a) * d * (0.3 + hash(i + 50) * 0.5) - k * (4 + hash(i + 60) * 26);
    const al = 0.42 * (1 - sstep(0.3, 1.8, k)) * sstep(0, 0.05, k);
    const g = ctx.createRadialGradient(px - rr * 0.25, py - rr * 0.3, rr * 0.1, px, py, rr);
    g.addColorStop(0, rgba('#a8845e', al));
    g.addColorStop(0.55, rgba('#8a6e52', al * 0.7));
    g.addColorStop(1, rgba('#7a6048', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rr, 0, TAU);
    ctx.fill();
  }
  // clods of mud dropping out of it
  for (let i = 0; i < 18; i++) {
    const a = Math.PI + hash(i + 70) * Math.PI;
    const d = k * (50 + hash(i + 80) * 90);
    const px = x + Math.cos(a) * d * 1.4;
    const py = y - 4 + Math.sin(a) * d * 0.5 + k * k * 30;
    ctx.fillStyle = rgba('#3a2a1e', 0.7 * (1 - sstep(0.6, 1.4, k)));
    ctx.fillRect(px, py, 1.6, 1.6);
  }
  // flecks of mud and sauce thrown out
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (hash(i + 20) - 0.5) * 2.8;
    const v = 60 + hash(i + 30) * 80;
    const tt = Math.min(k, 0.7);
    const px = x + Math.cos(a) * v * tt;
    const py = y - f.w * 0.5 + Math.sin(a) * v * tt + 200 * tt * tt;
    if (py > y + 6) continue;
    ctx.fillStyle = i % 3 ? '#4a3626' : '#d8281a';
    ctx.beginPath();
    ctx.arc(px, py, 1.6 + hash(i) * 1.4, 0, TAU);
    ctx.fill();
  }
  // a flash of the hit
  if (k < 0.15) {
    ctx.save();
    ctx.globalAlpha = 1 - k / 0.15;
    ctx.strokeStyle = '#fff8e0';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 26, y - f.w * 0.5 + Math.sin(a) * 26);
      ctx.lineTo(x + Math.cos(a) * 40, y - f.w * 0.5 + Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** The pizza in flight, with a faint whirl of motion behind it, and its shadow racing over the mud. */
function flyer(ctx: Ctx, t: number): void {
  // the arc's streak, hanging a moment after the hit and fading: the path's last stretch, thin to thick
  const sk = t - B.hit;
  if (sk > 0 && sk < 0.7) {
    const a = 1 - sstep(0.1, 0.7, sk);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const p0 = flight(B.hit - 0.75 + (i / 16) * 0.73);
      const p1 = flight(B.hit - 0.75 + ((i + 1) / 16) * 0.73);
      if (!p0 || !p1) continue;
      ctx.strokeStyle = rgba('#fff8e8', 0.7 * a * (i / 16));
      ctx.lineWidth = 1 + (i / 16) * 5;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const f = flight(t);
  if (!f) return;
  const u = (t - B.pop) / (B.hit - B.pop);
  // its trail: a dotted line back along its path to the mouth, fading behind it
  for (let i = 1; i < 26; i++) {
    const tt = t - i * 0.05;
    if (tt < B.pop) break;
    const p = flight(tt);
    if (!p) break;
    ctx.fillStyle = rgba('#fffaf0', 0.9 * (1 - i / 26));
    ctx.beginPath();
    ctx.arc(p.x, p.y, (1.6 + 2.6 * p.s) * (1 - i / 40), 0, TAU);
    ctx.fill();
  }
  // its shadow on the mud (under its path, at the ground)
  const gy = lerp(BREECH.y, FEET[0].y + 4, u);
  groundShadow(ctx, f.x + 10, gy, 22 * f.s, 5 * f.s, 0.3 * sstep(0.15, 0.35, u), MUD_SH);
  // the trail
  for (let i = 1; i <= 4; i++) {
    const g = flight(t - i * 0.03);
    if (!g) continue;
    ctx.globalAlpha = 0.18 * (1 - i / 5);
    pizza(ctx, g.x, g.y, 38 * g.s, 0.55, g.spin, 1);
  }
  ctx.globalAlpha = 1;
  // its shadow cast on Harold as it closes on him
  const near = sstep(0.75, 0.95, u);
  if (near > 0) {
    const sh = ctx.createRadialGradient(f.x + 8, f.y + 10, 2, f.x + 8, f.y + 10, 30 * f.s);
    sh.addColorStop(0, rgba('#2a1008', 0.35 * near));
    sh.addColorStop(1, rgba('#2a1008', 0));
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(f.x + 8, f.y + 10, 30 * f.s, 18 * f.s, 0, 0, TAU);
    ctx.fill();
  }
  pizza(ctx, f.x, f.y, 38 * f.s, 0.45 + Math.sin(f.spin) * 0.15, Math.sin(f.spin * 0.5) * 0.4, 1);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  distance(ctx, t);
  glints(ctx, t);
  stumpSmoke(ctx, t);
  feet(ctx, P, t);
  impact(ctx, t);
  mortar(ctx, P, t);
  muzzleSmoke(ctx, t);
  flyer(ctx, t);
  ash(ctx, t);
}

export const MORTAR_CARD: CardSceneSpec = {
  id: 'mortar',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 160, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8ec', 0.02, { warm: '#ffc080', cool: '#5a8ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#2a140a', 0.55),
};

registerCardScene(MORTAR_CARD, (k) => {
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
