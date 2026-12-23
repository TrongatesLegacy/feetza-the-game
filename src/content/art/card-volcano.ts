// Volcano's card (Epic: a window, always moving): the science fair (the Epic gate, VO1). A school gym on fair day, low
// on the varnished maple floor: the court's lines running off under the bleachers, high windows throwing shafts of
// daylight across the hall, a SCIENCE FAIR banner, the hoop and the scoreboard on the far wall, project boards on
// their display rails. In the middle of the floor stands a papier-mâché volcano as tall as a fridge (newspaper strips
// under poster paint, a prize rosette pinned to it, on its plywood base). It rumbles, puffs, and erupts: a fountain of
// tomato sauce shoots up out of its crater and rains down on the three feet standing round it (Tattoo Tony, Garlic
// Gary and Baby Toes), splat; they flinch and hop, the sauce sizzles and steams on their toes, runs down the cone in
// rivulets and spreads over the floor, then drains away and drips off, ready for the next go.
//
// Far to near: the ceiling and the far wall, the floor and its lines; live: the volcano and its reflection, the
// sauce (fountain, blobs, rivulets, puddles), the feet and the sauce on them, steam, smoke, the motes in the shafts;
// and all loop, so it never sits still between goes (loops never pause): the volcano simmering (fresh sauce oozing down
// the old dribbles, bubbles popping and spitting in the crater) and motes glinting in the shafts.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('volcano');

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
const INK = '#2a1a12';
/** Tomato sauce: thick and orange-red, glossy, with herbs in it (never a dark blood red). */
const SAUCE = { dark: '#9a2410', body: '#e8401c', light: '#ff7a3a', gloss: '#ffe0c0', herb: '#4a8a2a' };

/** Where the floor meets the far wall, and the floor's vanishing point. */
const HOR = 136;
const VP = 290;
/** The volcano: its base's centre on the floor, its half-width there, its crater's height above it and half-width. */
const VOL = { x: 296, y: 226, hw: 122, h: 136, cw: 26 };
const CRATER = { x: VOL.x + 4, y: VOL.y - VOL.h };
/** The three feet round it, near to far drawn last to first: their soles, widths, when the sauce lands on each. */
const FEET = [
  { id: 'harold', x: 88, y: 276, w: 86, land: 2.32 },
  { id: 'baby', x: 476, y: 276, w: 80, land: 2.44 },
  { id: 'patty', x: 404, y: 254, w: 66, land: 2.2 },
] as const;
/** The beats: the rumble, the burst, the fountain's fall, the sauce running, the drain. */
const B = { rumble: 0.3, burst: 1.6, peak: 2.05, fall: 3.8, run: 2.6, drain: 5.2, dry: 7.4 };
/** The still: the fountain at its height, the first blobs landing. */
const STILL_T = 4.3;

// ——— the still world ———

/** The ceiling: steel trusses in the gloom over the lights, three dome lamps hanging on their rods. */
function ceiling(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, 40);
  g.addColorStop(0, '#3a3a44');
  g.addColorStop(1, '#6a6a72');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 40);
  // the trusses: a bottom chord and zigzag webbing, running away towards the far wall
  ctx.strokeStyle = '#2a2a34';
  ctx.lineWidth = 2;
  for (const y of [8, 26]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 22) {
    ctx.moveTo(x, 8);
    ctx.lineTo(x + 11, 26);
    ctx.lineTo(x + 22, 8);
  }
  ctx.stroke();
  ctx.strokeStyle = rgba('#c8c8d0', 0.35);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 25);
  ctx.lineTo(W, 25);
  ctx.stroke();
  void r;
}

/** A dome lamp on its rod, lit: its shade, its glowing mouth, its glow. */
function lamp(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.strokeStyle = '#24242c';
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, y - 6 * s);
  ctx.stroke();
  ctx.fillStyle = '#4a5058';
  ctx.beginPath();
  ctx.moveTo(x - 3 * s, y - 7 * s);
  ctx.lineTo(x + 3 * s, y - 7 * s);
  ctx.lineTo(x + 12 * s, y);
  ctx.lineTo(x - 12 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#c8d0d8', 0.5);
  ctx.fillRect(x - 9 * s, y - 3 * s, 4 * s, 2 * s);
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.ellipse(x, y, 11.5 * s, 2.4 * s, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y + 4 * s, 34 * s, '#fff4d0', 0.35);
  ctx.restore();
}

/** The far wall: painted block, a band of high windows, the banner, the hoop, the scoreboard, the bleachers folded
 *  back, and the project boards on their rails along its foot. */
function farWall(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: 36, w: W, h: HOR - 36 }, '#d8d0c0', { vary: 0.35, warm: '#e8dcc4', cool: '#a8b0b8', seed: 4 });
  // the blockwork's courses
  ctx.strokeStyle = rgba('#8a8478', 0.35);
  ctx.lineWidth = 0.7;
  for (let y = 76; y < HOR; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    const off = ((y - 76) / 7) % 2 ? 7 : 0;
    for (let x = off; x < W; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 7);
      ctx.stroke();
    }
  }
  // the painted dado: the school's colours, a blue band with a gold stripe
  ctx.fillStyle = '#2a5a9a';
  ctx.fillRect(0, 104, W, HOR - 104);
  ctx.fillStyle = '#f0b830';
  ctx.fillRect(0, 102, W, 3);
  // the high windows: daylight through wired glass, mullions
  for (let i = 0; i < 6; i++) {
    const x0 = 14 + i * 94;
    const wx = 70;
    const g = ctx.createLinearGradient(0, 40, 0, 68);
    g.addColorStop(0, '#d8ecff');
    g.addColorStop(1, '#a8c8e8');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 40, wx, 26);
    ctx.fillStyle = rgba('#ffffff', 0.5);
    ctx.fillRect(x0 + 4, 42, wx * 0.3, 22);
    ctx.strokeStyle = '#5a6068';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x0, 40, wx, 26);
    ctx.lineWidth = 1;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (wx * k) / 4, 40);
      ctx.lineTo(x0 + (wx * k) / 4, 66);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x0, 53);
    ctx.lineTo(x0 + wx, 53);
    ctx.stroke();
    ctx.fillStyle = rgba('#5a5048', 0.35);
    ctx.fillRect(x0 - 2, 66, wx + 4, 2.5);
  }
  // the hoop, hung from the roof on its frame and swung up out of the way of the fair: a glass backboard, its orange
  // square, the rim and the net
  ctx.save();
  ctx.translate(152, -48);
  ctx.fillStyle = rgba('#e8f0f8', 0.55);
  ctx.fillRect(28, 70, 52, 32);
  ctx.strokeStyle = '#3a3a42';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(28, 70, 52, 32);
  ctx.strokeStyle = '#e86a1a';
  ctx.strokeRect(46, 86, 16, 12);
  ctx.strokeStyle = '#3a3a42';
  ctx.beginPath();
  ctx.moveTo(44, 70);
  ctx.lineTo(44, 40);
  ctx.moveTo(64, 70);
  ctx.lineTo(64, 40);
  ctx.moveTo(44, 56);
  ctx.lineTo(64, 48);
  ctx.stroke();
  ctx.strokeStyle = '#e8601a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(54, 104, 9, 2.4, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.8);
  ctx.lineWidth = 0.7;
  for (let i = 0; i <= 6; i++) {
    const x = 45 + i * 3;
    ctx.beginPath();
    ctx.moveTo(x, 105);
    ctx.lineTo(48 + i * 2, 116);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(47, 110);
  ctx.lineTo(61, 110);
  ctx.moveTo(48, 115);
  ctx.lineTo(60, 115);
  ctx.stroke();
  ctx.restore();
  // the scoreboard right of the volcano's peak: a black box, amber digits, HOME and GUEST
  ctx.save();
  ctx.translate(320, 74);
  ctx.scale(0.76, 0.76);
  ctx.translate(-452, -72);
  ctx.fillStyle = '#1a1c22';
  ctx.fillRect(452, 72, 86, 28);
  ctx.strokeStyle = '#5a5e68';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(452, 72, 86, 28);
  ctx.fillStyle = '#f0f0f0';
  ctx.font = 'bold 6px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOME', 470, 79);
  ctx.fillText('GUEST', 520, 79);
  ctx.fillStyle = '#ff9a2a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('03', 470, 95);
  ctx.fillText('02', 520, 95);
  ctx.fillStyle = '#ff5a2a';
  ctx.font = 'bold 8px monospace';
  ctx.fillText('9:00', 495, 92);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 495, 88, 30, '#ff8a2a', 0.15);
  ctx.restore();
  ctx.restore();
  // the banner across the wall: SCIENCE FAIR in white on red, tied at its corners, sagging a little
  const bx0 = 150;
  const bx1 = 266;
  ctx.fillStyle = rgba('#3a2010', 0.25);
  ctx.beginPath();
  ctx.moveTo(bx0 + 2, 76);
  ctx.quadraticCurveTo((bx0 + bx1) / 2, 81, bx1 + 2, 76);
  ctx.lineTo(bx1 + 2, 96);
  ctx.quadraticCurveTo((bx0 + bx1) / 2, 101, bx0 + 2, 96);
  ctx.fill();
  const bg = ctx.createLinearGradient(0, 72, 0, 96);
  bg.addColorStop(0, '#e8402a');
  bg.addColorStop(1, '#b82418');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(bx0, 72);
  ctx.quadraticCurveTo((bx0 + bx1) / 2, 77, bx1, 72);
  ctx.lineTo(bx1, 92);
  ctx.quadraticCurveTo((bx0 + bx1) / 2, 97, bx0, 92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a1810';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fff8e8';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SCIENCE FAIR', (bx0 + bx1) / 2, 86);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  // bunting strung over the hall
  for (const [x0, y0, x1, y1, sag] of [[0, 34, 300, 40, 14], [260, 38, W, 32, 12]] as const) {
    ctx.strokeStyle = '#4a4040';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1);
    ctx.stroke();
    const n = 14;
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const x = lerp(x0, x1, u);
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * ((y0 + y1) / 2 + sag * 2) + u * u * y1;
      ctx.fillStyle = ['#e8402a', '#f0b830', '#2a8ae8', '#3ab85a', '#e86ab8'][i % 5];
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 11);
      ctx.closePath();
      ctx.fill();
    }
  }
  // the bleachers folded back against the wall, either side: wooden tiers
  for (const [x0, x1] of [[0, 96], [404, W]] as const) {
    for (let k = 0; k < 4; k++) {
      const y = 108 + k * 7;
      ctx.fillStyle = mix('#c8945a', '#8a5a34', k / 4);
      ctx.fillRect(x0, y, x1 - x0, 4);
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(x0, y + 4, x1 - x0, 3);
    }
  }
  // the project boards on their rails along the foot of the wall: trifolds in bright card, pictures and titles
  const boards = [
    { x: 104, c: '#3a9ae8' },
    { x: 150, c: '#f0c030' },
    { x: 196, c: '#e85a8a' },
    { x: 352, c: '#5ac85a' },
    { x: 398, c: '#f08a2a' },
  ];
  for (const [i, b] of boards.entries()) {
    const y0 = 112;
    const y1 = 134;
    // the rail and its stand
    ctx.fillStyle = '#6a6a72';
    ctx.fillRect(b.x - 2, y1 - 1, 44, 2);
    // the wings, angled, then the middle panel
    ctx.fillStyle = mix(b.c, '#2a2a3a', 0.3);
    ctx.beginPath();
    ctx.moveTo(b.x, y0 + 2);
    ctx.lineTo(b.x + 10, y0);
    ctx.lineTo(b.x + 10, y1);
    ctx.lineTo(b.x, y1 - 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(b.x + 30, y0);
    ctx.lineTo(b.x + 40, y0 + 2);
    ctx.lineTo(b.x + 40, y1 - 1);
    ctx.lineTo(b.x + 30, y1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = b.c;
    ctx.fillRect(b.x + 10, y0, 20, y1 - y0);
    // a title and pictures
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(b.x + 12, y0 + 2, 16, 3);
    const rr = rng(40 + i);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = rgba('#ffffff', 0.85);
      ctx.fillRect(b.x + 12 + (k % 2) * 8, y0 + 8 + Math.floor(k / 2) * 8, 6, 5);
      ctx.fillStyle = rgba('#ffffff', 0.7);
      ctx.fillRect(b.x + 1.5, y0 + 5 + k * 5, 7, 2);
      ctx.fillRect(b.x + 31.5, y0 + 5 + k * 5, 7 * (0.5 + rr() * 0.5), 2);
    }
  }
  // the wall's foot in shade where the floor meets it
  const sg = ctx.createLinearGradient(0, HOR - 8, 0, HOR);
  sg.addColorStop(0, rgba('#1a1410', 0));
  sg.addColorStop(1, rgba('#1a1410', 0.35));
  ctx.fillStyle = sg;
  ctx.fillRect(0, HOR - 8, W, 8);
  // the lamps
  lamp(ctx, 120, 30, 1);
  lamp(ctx, 296, 34, 1.15);
  lamp(ctx, 470, 30, 1);
}

/** The floor: varnished maple in strips running away to the far wall, the court's painted lines, the windows' and the
 *  lamps' light lying in the varnish, scuffs. */
function floor(ctx: Ctx, r: R): void {
  const fg = ctx.createLinearGradient(0, HOR, 0, H);
  fg.addColorStop(0, '#c8a070');
  fg.addColorStop(0.4, '#d8a868');
  fg.addColorStop(1, '#b8844a');
  ctx.fillStyle = fg;
  ctx.fillRect(0, HOR, W, H - HOR);
  surface(ctx, r, { x: 0, y: HOR, w: W, h: H - HOR }, '#d0a066', { vary: 0.25, warm: '#e8b878', cool: '#a87a48', seed: 9, over: true });
  texture(ctx, 'wood', (c) => c.rect(0, HOR, W, H - HOR), { x: 0, y: HOR, w: W, h: H - HOR }, { scale: 60, alpha: 0.45, rot: Math.PI / 2 });
  // the strips: seams fanning from the vanishing point; butt joints across them, closer together far away
  const fan = (u: number, y: number) => VP + (u - VP) * ((y - HOR + 6) / (H - HOR + 6));
  ctx.lineWidth = 0.7;
  for (let u = -900; u <= 1500; u += 16) {
    ctx.strokeStyle = rgba('#6a4020', 0.35);
    ctx.beginPath();
    ctx.moveTo(fan(u, HOR), HOR);
    ctx.lineTo(fan(u, H), H);
    ctx.stroke();
  }
  for (let i = 0; i < 160; i++) {
    const z = r();
    const y = HOR + z * z * (H - HOR);
    const u = -900 + Math.floor(r() * 150) * 16;
    const xa = fan(u, y);
    const xb = fan(u + 16, y);
    if (xb < 0 || xa > W) continue;
    ctx.strokeStyle = rgba('#5a3418', 0.3);
    ctx.beginPath();
    ctx.moveTo(xa, y);
    ctx.lineTo(xb, y);
    ctx.stroke();
  }
  // the court's lines: the baseline, the key's lane in blue, the centre circle's arc (in perspective)
  const zy = (y: number) => (y - HOR) / (H - HOR);
  ctx.strokeStyle = rgba('#fff8e8', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 160);
  ctx.lineTo(W, 160);
  ctx.stroke();
  ctx.fillStyle = rgba('#2a6ac8', 0.55);
  ctx.beginPath();
  ctx.moveTo(fan(-200, 160), 160);
  ctx.lineTo(fan(-200, H), H);
  ctx.lineTo(fan(-120, H), H);
  ctx.lineTo(fan(-120, 160), 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#e8402a', 0.4);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(VP + 10, 272, 300, 58, 0, Math.PI * 1.04, Math.PI * 1.96);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff8e8', 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(fan(1100, 160), 160);
  ctx.lineTo(fan(1100, H), H);
  ctx.stroke();
  void zy;
  // the windows' light lying in the varnish: long soft bars down the floor, and the lamps' gleam
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x = 49 + i * 94;
    const xf = VP + (x - VP) * 1.9;
    const g = ctx.createLinearGradient(0, HOR, 0, H);
    g.addColorStop(0, rgba('#e8f0ff', 0.2));
    g.addColorStop(0.6, rgba('#e8f0ff', 0.05));
    g.addColorStop(1, rgba('#e8f0ff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 12, HOR);
    ctx.lineTo(x + 12, HOR);
    ctx.lineTo(xf + 26, H);
    ctx.lineTo(xf - 26, H);
    ctx.closePath();
    ctx.fill();
  }
  for (const [x, a] of [[120, 0.25], [296, 0.3], [470, 0.25]] as const) glowAt(ctx, VP + (x - VP) * 1.2, 176, 46, '#fff4d8', a, 0.3);
  ctx.restore();
  // scuffs: rubber marks from trainers
  for (let i = 0; i < 26; i++) {
    const y = HOR + 20 + r() * (H - HOR - 20);
    const x = r() * W;
    ctx.strokeStyle = rgba('#3a2a20', 0.12 + r() * 0.12);
    ctx.lineWidth = 0.8 + ((y - HOR) / (H - HOR)) * 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 6 + r() * 14, r() * TAU, r() * TAU + 0.8);
    ctx.stroke();
  }
  // the floor's far edge in shade under the bleachers and rails
  const sg = ctx.createLinearGradient(0, HOR, 0, HOR + 14);
  sg.addColorStop(0, rgba('#3a2214', 0.45));
  sg.addColorStop(1, rgba('#3a2214', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, HOR, W, 14);
}

/** The window shafts slanting down through the hall's air. */
function shafts(ctx: Ctx, r: R): void {
  for (let i = 0; i < 4; i++) {
    const x = 40 + i * 140;
    shaft(ctx, r, [x, 66, x + 60, 66], [x + 120, H, x + 230, H], '#fff8e0', 0.1, { streaks: 5, motes: 0 });
  }
}

function world(ctx: Ctx, r: R): void {
  ceiling(ctx, r);
  farWall(ctx, r);
  floor(ctx, r);
  shafts(ctx, r);
}

// ——— the volcano (painted once, live) ———

const VW = 300;
const VH = 200;
/** The volcano's canvas: its base's centre at (VOX, VOY). */
const VOX = 150;
const VOY = 184;

/** The cone's outline: lumpy flanks from the base up to the crater's lips, as points (relative to its base's centre). */
function coneOutline(): [number, number][] {
  const pts: [number, number][] = [];
  const n = 18;
  // the left flank, bottom to top
  const half = (u: number) => (VOL.hw - VOL.cw) * (1 - u) ** 1.7 + VOL.cw;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const lump = Math.sin(u * 17 + 1.3) * 3 + Math.sin(u * 7.1) * 4;
    pts.push([-half(u) - lump * (1 - u) * (u > 0.02 ? 1 : 0), -VOL.h * u]);
  }
  // the crater's rim
  pts.push([-VOL.cw * 0.4, -VOL.h - 4], [VOL.cw * 0.5, -VOL.h - 3]);
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    const lump = Math.sin(u * 15 + 0.4) * 3 + Math.sin(u * 6.3 + 2) * 4;
    pts.push([half(u) + lump * (1 - u) * (u > 0.02 ? 1 : 0), -VOL.h * u]);
  }
  return pts;
}

/** The papier-mâché volcano: newspaper strips laid over chicken wire, painted brown with green slopes and grey rock,
 *  old red paint dribbled down from the crater for lava, its plywood base, a prize rosette, a hand-lettered sign; lit
 *  from the lamps above and the windows to the left, its own shadow on its base. */
function volcanoCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(VW, VH);
  const r = rng(31);
  const ox = VOX;
  const oy = VOY;
  // the plywood base: a thick board seen from a little above
  x.fillStyle = '#7a5434';
  x.beginPath();
  x.moveTo(ox - 140, oy - 2);
  x.lineTo(ox + 140, oy - 2);
  x.lineTo(ox + 132, oy + 10);
  x.lineTo(ox - 132, oy + 10);
  x.closePath();
  x.fill();
  x.fillStyle = '#c89a62';
  x.beginPath();
  x.moveTo(ox - 130, oy - 12);
  x.lineTo(ox + 130, oy - 12);
  x.lineTo(ox + 140, oy - 2);
  x.lineTo(ox - 140, oy - 2);
  x.closePath();
  x.fill();
  x.strokeStyle = rgba('#8a5a30', 0.5);
  x.lineWidth = 0.6;
  for (let i = 0; i < 8; i++) {
    x.beginPath();
    x.moveTo(ox - 126 + r() * 20, oy - 11 + i * 1.2);
    x.lineTo(ox + 126 - r() * 20, oy - 11 + i * 1.2);
    x.stroke();
  }
  x.strokeStyle = INK;
  x.lineWidth = CARD_LINE * 0.6;
  x.beginPath();
  x.moveTo(ox - 130, oy - 12);
  x.lineTo(ox + 130, oy - 12);
  x.lineTo(ox + 140, oy - 2);
  x.lineTo(ox + 132, oy + 10);
  x.lineTo(ox - 132, oy + 10);
  x.lineTo(ox - 140, oy - 2);
  x.closePath();
  x.stroke();
  // the cone
  const pts = coneOutline().map(([px, py]) => [ox + px, oy - 8 + py] as [number, number]);
  const cone = (g: Ctx) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
    g.closePath();
  };
  const top = oy - 8 - VOL.h;
  x.save();
  cone(x);
  x.clip();
  // the paint: brown earth, green slopes low down, grey rock up top
  const pg = x.createLinearGradient(0, top, 0, oy);
  pg.addColorStop(0, '#5a5050');
  pg.addColorStop(0.3, '#7a5a40');
  pg.addColorStop(0.75, '#8a6440');
  pg.addColorStop(1, '#6a5a34');
  x.fillStyle = pg;
  x.fillRect(0, 0, VW, VH);
  // brushy patches of the paint
  for (let i = 0; i < 160; i++) {
    const u = r();
    const py = top + u * VOL.h;
    const half = VOL.cw + (VOL.hw - VOL.cw) * u ** 1.7;
    const px = ox + (r() - 0.5) * 2 * half;
    x.fillStyle = rgba(u > 0.8 && r() < 0.4 ? (r() < 0.5 ? '#6a9a3a' : '#4a7a2a') : u > 0.3 ? (r() < 0.5 ? '#9a7448' : '#5a3e28') : r() < 0.5 ? '#8a8078' : '#4a403c', 0.4);
    x.beginPath();
    x.ellipse(px, py, 4 + r() * 9, 2 + r() * 4, (r() - 0.5) * 0.8, 0, TAU);
    x.fill();
  }
  // the papier-mâché: strips of newspaper showing through the paint, their edges catching the light, a few printed
  // columns still legible where the paint missed (lower left, near the base)
  for (let i = 0; i < 110; i++) {
    const u = r();
    const py = top + 10 + u * (VOL.h - 8);
    const half = VOL.cw + (VOL.hw - VOL.cw) * u ** 1.7;
    const px = ox + (r() - 0.5) * 2 * half;
    const ang = (r() - 0.5) * 1.2;
    const sw = 12 + r() * 18;
    const sh = 6 + r() * 6;
    x.save();
    x.translate(px, py);
    x.rotate(ang);
    // (the paint missed the lower slopes more: bare newsprint there, a thin wash of the paint over some strips)
    const bare = r() < 0.15 + u * 0.45;
    const torn = (g: Ctx) => {
      g.beginPath();
      g.moveTo(-sw / 2, -sh / 2);
      for (let k = 1; k <= 5; k++) g.lineTo(-sw / 2 + (sw * k) / 5, -sh / 2 + (r() - 0.5) * 1.6);
      g.lineTo(sw / 2, sh / 2);
      for (let k = 4; k >= 0; k--) g.lineTo(-sw / 2 + (sw * k) / 5, sh / 2 + (r() - 0.5) * 1.6);
      g.closePath();
    };
    torn(x);
    x.fillStyle = bare ? rgba(r() < 0.5 ? '#ece6d4' : '#dcd4c0', 0.92) : rgba('#ffffff', 0.08);
    x.fill();
    if (bare) {
      x.fillStyle = rgba('#4a4a4a', 0.6);
      for (let k = 0; k < Math.floor(sh / 1.7); k++) x.fillRect(-sw / 2 + 1.5, -sh / 2 + 1.2 + k * 1.7, sw * (0.45 + r() * 0.45), 0.6);
      if (r() < 0.3) x.fillRect(-sw / 2 + 1.5, -sh / 2 + 1, sw * 0.6, 1.6);
      // a wash of the volcano's paint dragged over it
      x.fillStyle = rgba(u > 0.5 ? '#8a6440' : '#7a5a40', 0.15 + r() * 0.35);
      x.fillRect(-sw / 2, -sh / 2 + r() * sh * 0.5, sw, sh * 0.5);
    }
    x.strokeStyle = rgba('#fff8e8', 0.22);
    x.lineWidth = 0.6;
    x.beginPath();
    x.moveTo(-sw / 2, -sh / 2);
    x.lineTo(sw / 2, -sh / 2);
    x.stroke();
    x.strokeStyle = rgba('#1a1008', 0.2);
    x.beginPath();
    x.moveTo(-sw / 2, sh / 2);
    x.lineTo(sw / 2, sh / 2);
    x.stroke();
    x.restore();
  }
  // gullies down the flanks: dark grooves from the crater with a lit lip on their left
  for (let i = 0; i < 9; i++) {
    const s = (i / 8) * 2 - 1;
    const x0 = ox + s * VOL.cw * 0.8;
    const x1 = ox + s * VOL.hw * 0.86 + (r() - 0.5) * 10;
    const mx = lerp(x0, x1, 0.15) + (r() - 0.5) * 8;
    for (const [col, dx, lw] of [[rgba('#1a100a', 0.4), 0, 3], [rgba('#e8d0a0', 0.22), -2, 1]] as const) {
      x.strokeStyle = col;
      x.lineWidth = lw;
      x.beginPath();
      x.moveTo(x0 + dx, top + 4);
      x.quadraticCurveTo(mx + dx, oy - 8 - VOL.h * 0.25, x1 + dx, oy - 10);
      x.stroke();
    }
  }
  // old eruptions: red paint dribbled down from the lips, dried glossy
  for (const [dx, len, wd] of [[-14, 0.55, 7], [6, 0.38, 6], [18, 0.62, 8], [-4, 0.28, 5]] as const) {
    const x0 = ox + dx;
    const y0 = top + 2;
    const x1 = ox + dx * 2.2;
    const y1 = y0 + VOL.h * len;
    x.strokeStyle = '#a8201a';
    x.lineWidth = wd;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(x0, y0);
    x.quadraticCurveTo(x0 + dx * 0.6, (y0 + y1) / 2, x1, y1);
    x.stroke();
    x.fillStyle = '#a8201a';
    x.beginPath();
    x.arc(x1, y1 + wd * 0.2, wd * 0.62, 0, TAU);
    x.fill();
    x.strokeStyle = rgba('#ff8a6a', 0.5);
    x.lineWidth = wd * 0.22;
    x.beginPath();
    x.moveTo(x0 - wd * 0.2, y0 + 2);
    x.quadraticCurveTo(x0 + dx * 0.6 - wd * 0.2, (y0 + y1) / 2, x1 - wd * 0.25, y1 - 2);
    x.stroke();
  }
  // the light: the lamps' key from up and to the left, the shade round to the right; a cool bounce off the windows
  const lg = x.createLinearGradient(ox - VOL.hw, top, ox + VOL.hw, oy);
  lg.addColorStop(0, rgba('#fff4d8', 0.32));
  lg.addColorStop(0.45, rgba('#fff4d8', 0));
  lg.addColorStop(0.55, rgba('#1a1028', 0));
  lg.addColorStop(1, rgba('#1a1028', 0.5));
  x.fillStyle = lg;
  x.fillRect(0, 0, VW, VH);
  // the form's roundness: dark at both flanks (the cone turning away), a highlight band down its lit side
  const rg = x.createLinearGradient(ox - VOL.hw, 0, ox + VOL.hw, 0);
  rg.addColorStop(0, rgba('#1a1010', 0.4));
  rg.addColorStop(0.18, rgba('#1a1010', 0));
  rg.addColorStop(0.34, rgba('#fff0d0', 0.16));
  rg.addColorStop(0.5, rgba('#fff0d0', 0));
  rg.addColorStop(0.75, rgba('#1a1010', 0.05));
  rg.addColorStop(1, rgba('#1a1010', 0.5));
  x.fillStyle = rg;
  x.fillRect(0, 0, VW, VH);
  // the foot of the cone in its own occlusion on the board
  const fg = x.createLinearGradient(0, oy - 30, 0, oy - 8);
  fg.addColorStop(0, rgba('#1a1008', 0));
  fg.addColorStop(1, rgba('#1a1008', 0.35));
  x.fillStyle = fg;
  x.fillRect(0, oy - 30, VW, 22);
  x.restore();
  // its outline, and a rim of window light on the left flank
  x.strokeStyle = INK;
  x.lineWidth = CARD_LINE;
  x.lineJoin = 'round';
  cone(x);
  x.stroke();
  x.save();
  x.strokeStyle = rgba('#e8f4ff', 0.55);
  x.lineWidth = 2;
  x.beginPath();
  const left = pts.slice(2, 17);
  x.moveTo(left[0][0] + 2, left[0][1]);
  for (const p of left) x.lineTo(p[0] + 2, p[1]);
  x.stroke();
  x.restore();
  // the crater's mouth: its far lip, the hole, the sauce glowing down in it (the live code adds its boil)
  x.fillStyle = '#3a1a10';
  x.beginPath();
  x.ellipse(ox + 4, top + 1, VOL.cw * 0.95, 6, 0, 0, TAU);
  x.fill();
  const cg = x.createRadialGradient(ox + 4, top + 2, 1, ox + 4, top + 2, VOL.cw * 0.9);
  cg.addColorStop(0, '#ff6a2a');
  cg.addColorStop(0.6, '#c8241a');
  cg.addColorStop(1, '#5a1008');
  x.fillStyle = cg;
  x.beginPath();
  x.ellipse(ox + 4, top + 2.5, VOL.cw * 0.78, 4.2, 0, 0, TAU);
  x.fill();
  x.strokeStyle = INK;
  x.lineWidth = CARD_LINE * 0.8;
  x.beginPath();
  x.ellipse(ox + 4, top + 1, VOL.cw * 0.95, 6, 0, 0, TAU);
  x.stroke();
  x.strokeStyle = rgba('#e8d0a0', 0.6);
  x.lineWidth = 1.2;
  x.beginPath();
  x.ellipse(ox + 4, top + 1.6, VOL.cw * 0.95, 6, 0, 0.1, Math.PI - 0.1);
  x.stroke();
  // the prize rosette pinned to the lit flank: blue ribbons, a gold centre, 1st
  const rx = ox - 46;
  const ry = oy - 70;
  x.fillStyle = '#1a4aa8';
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(rx + s * 3, ry + 6);
    x.lineTo(rx + s * 9, ry + 30);
    x.lineTo(rx + s * 5, ry + 27);
    x.lineTo(rx + s * 2, ry + 31);
    x.lineTo(rx, ry + 8);
    x.closePath();
    x.fill();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    x.fillStyle = i % 2 ? '#2a6ae8' : '#1a4aa8';
    x.beginPath();
    x.moveTo(rx, ry);
    x.arc(rx, ry, 12, a, a + TAU / 16 + 0.05);
    x.closePath();
    x.fill();
  }
  const gg = x.createRadialGradient(rx - 2, ry - 2, 1, rx, ry, 7);
  gg.addColorStop(0, '#fff0a0');
  gg.addColorStop(1, '#d8a020');
  x.fillStyle = gg;
  x.beginPath();
  x.arc(rx, ry, 7, 0, TAU);
  x.fill();
  x.strokeStyle = '#8a6010';
  x.lineWidth = 0.8;
  x.stroke();
  x.fillStyle = '#6a4008';
  x.font = 'bold 6px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('1st', rx, ry + 0.5);
  // the sign propped against the base: MOUNT SAUCEUVIUS in marker on card
  const sx = ox - 96;
  const sy = oy - 34;
  x.save();
  x.translate(sx, sy);
  x.rotate(-0.1);
  x.scale(1.35, 1.35);
  x.fillStyle = rgba('#1a1008', 0.3);
  x.fillRect(-21, -8, 44, 20);
  x.fillStyle = '#fff8e8';
  x.fillRect(-23, -11, 44, 20);
  x.strokeStyle = '#5a4a3a';
  x.lineWidth = 0.8;
  x.strokeRect(-23, -11, 44, 20);
  x.fillStyle = '#b81a10';
  x.font = 'bold 7px sans-serif';
  x.fillText('MOUNT', -1, -5);
  x.fillText('SAUCEUVIUS', -1, 3);
  x.restore();
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  return c;
}

// ——— the feet ———

const GYM: FootLight = {
  key: { from: [-0.6, -0.8], lit: '#fffaf0', shade: '#8a7a8a' },
  wash: '#fffaf2',
  bounce: { col: '#e8a860', a: 0.28 },
  rims: [{ from: [-0.8, -0.6], col: '#eef6ff', a: 0.85, w: 3 }],
};
interface Parts {
  vol: HTMLCanvasElement;
  feet: { rest: LitFoot; hot: LitFoot; col: HTMLCanvasElement }[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Parts['feet'] = [];
  for (const f of FEET) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: -0.2, wiggle: [0.15, -0.1, 0.1, -0.05, 0.1] }), f.w, { leg: 120, light: GYM }));
    yield;
    const hot = legTop(yield* litFootSteps(f.id, STANCES.flinch.pose, f.w, { leg: 120, light: GYM }));
    yield;
    // (a round leg: the gym's windows lighting its left, a cool shade down its right, the far windows' rim)
    feet.push({ rest, hot, col: shapedLeg(rest, 340, { key: -1, lit: '#fffaf0', litA: 0.24, shade: '#3a2a38', shadeA: 0.42, rim: { col: '#eef6ff', a: 0.45 }, dark: { col: '#3a3038', a: 0.45 }, calf: 0.14 }) });
  }
  const vol = volcanoCanvas();
  return (partsC.v = { vol, feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the live parts ———

/** How hard the volcano is shaking at t: the rumble building to the burst, a shudder through it, quiet after. */
function shakeAt(t: number): number {
  return sstep(B.rumble, B.burst, t) * (1 - sstep(B.peak, B.fall, t)) + 0.0;
}
/** The fountain's height above the crater at t (0 when it's in). */
function fountainAt(t: number): number {
  const up = sstep(B.burst, B.peak, t);
  const down = sstep(B.peak + 0.95, B.fall, t);
  // (after the burst it sinks to a low boil-over at the lips that lasts through the drip, gone as the sauce drains)
  const boil = 16 * sstep(B.peak, B.peak + 0.4, t) * (1 - sstep(B.drain, B.drain + 0.9, t));
  return Math.max(60 * up * (1 - down), boil) * (1 + 0.06 * Math.sin(t * w(31)));
}

/** The volcano: drawn at its base with its shake (a wobble and a squash), its reflection in the varnish under it. */
function volcano(ctx: Ctx, P: Parts, t: number): void {
  const s = shakeAt(t);
  const wob = Math.sin(t * w(53)) * 1.6 * s;
  const sq = 1 + Math.sin(t * w(29)) * 0.012 * s + sstep(B.burst - 0.08, B.burst + 0.05, t) * (1 - sstep(B.burst + 0.05, B.burst + 0.4, t)) * -0.04;
  const c = P.vol;
  // the reflection: the cone upside down in the varnish, faint and fading away from its base
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.translate(VOL.x + wob, VOL.y + 10);
  ctx.scale(1, -0.5);
  ctx.drawImage(c, -VOX, -VOY, VW, VH);
  ctx.restore();
  // its shadow on the floor, thrown down and right by the lamps
  groundShadow(ctx, VOL.x + 18, VOL.y + 6, VOL.hw + 24, 14, 0.4, '#3a2210');
  ctx.save();
  ctx.translate(VOL.x + wob, VOL.y);
  ctx.scale(1 / sq, sq);
  ctx.drawImage(c, -VOX, -VOY, VW, VH);
  ctx.restore();
}

/** The sauce boiling in the crater: bubbles swelling and popping, its glow on the lips and the air over it. */
function crater(ctx: Ctx, t: number): void {
  const s = shakeAt(t);
  const f = fountainAt(t);
  const heat = 0.35 + s * 0.65 + (f > 0 ? 0.6 : 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, CRATER.x, CRATER.y, 40 + heat * 30, '#ff5a1a', 0.25 * heat);
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    const ph = ((t / LOOP) * (6 + i) + hash(i + 9)) % 1;
    const bx = CRATER.x + (hash(i) - 0.5) * VOL.cw * 1.1;
    const rr = (1.5 + hash(i + 2) * 2.5) * Math.sin(ph * Math.PI) * (0.6 + heat);
    if (rr <= 0.2) continue;
    ctx.fillStyle = '#d8301a';
    ctx.beginPath();
    ctx.arc(bx, CRATER.y + 1 - rr * 0.5, rr, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(SAUCE.gloss, 0.7);
    ctx.beginPath();
    ctx.arc(bx - rr * 0.3, CRATER.y + 1 - rr * 0.8, rr * 0.3, 0, TAU);
    ctx.fill();
  }
}

/** The smoke's soft puffs (a plain one, and one lit from its upper left with a shaded rim), made once and kept in the
 *  card's cache; drawn at each puff's strength. */
const puffC = C.slot<HTMLCanvasElement[]>();
function smokePuff(lit: boolean): HTMLCanvasElement {
  if (!puffC.v) {
    puffC.v = [false, true].map((l) => {
      const [c, x] = makeCanvas(64, 64);
      const g = l ? x.createRadialGradient(22.4, 22.4, 3.2, 32, 32, 32) : x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, rgba('#f4ece4', 1));
      if (l) g.addColorStop(0.6, rgba('#c8b8b0', 0.7));
      g.addColorStop(1, rgba(l ? '#a89890' : '#c8b8b0', 0));
      x.fillStyle = g;
      x.beginPath();
      x.arc(32, 32, 32, 0, Math.PI * 2);
      x.fill();
      return c;
    });
  }
  return puffC.v[lit ? 1 : 0];
}

/** Smoke puffing out of the crater during the rumble, a cloud with the burst, drifting up and thinning; a lazy wisp
 *  curling off it all along. */
function smoke(ctx: Ctx, t: number): void {
  for (let i = 0; i < 3; i++) {
    const k = ((t / LOOP) * 2 + i / 3) % 1;
    const x = CRATER.x + Math.sin(k * 5 + i) * 6 + k * 18;
    const y = CRATER.y - 4 - k * 60;
    const rr = 4 + k * 14;
    ctx.globalAlpha = 0.22 * Math.sin(k * Math.PI);
    ctx.drawImage(smokePuff(false), x - rr, y - rr, rr * 2, rr * 2);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 9; i++) {
    const born = B.rumble + i * 0.32;
    const k = (t - born) / 2.6;
    if (k < 0 || k > 1) continue;
    const x = CRATER.x + Math.sin(i * 2.1) * 6 + k * 40 * (hash(i) - 0.3);
    const y = CRATER.y - 6 - k * 90;
    const rr = 6 + k * 26 + (i >= 4 ? 8 : 0);
    ctx.globalAlpha = Math.min(1, 0.35 * Math.sin(k * Math.PI) * (i >= 4 ? 1.2 : 0.8));
    ctx.drawImage(smokePuff(true), x - rr, y - rr, rr * 2, rr * 2);
    ctx.globalAlpha = 1;
  }
}

/** A gobbet of sauce: a lumpy glossy drop (dark rim, red body, a bright highlight up and left), a fleck of herb. */
function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0, i = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // (a soft liquid edge: its points joined by curves through their midpoints, gently uneven)
  const lumpy = (k: number, ox = 0, oy = 0) => {
    const pt = (j: number): [number, number] => {
      const a = ((j % 9) / 9) * TAU;
      const rr = k * (0.9 + 0.18 * hash(i * 11 + (j % 9)));
      return [ox + Math.cos(a) * rx * rr, oy + Math.sin(a) * ry * rr];
    };
    ctx.beginPath();
    for (let j = 0; j <= 9; j++) {
      const [px, py] = pt(j);
      const [qx, qy] = pt(j + 1);
      if (j) ctx.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2);
      else ctx.moveTo((px + qx) / 2, (py + qy) / 2);
    }
    ctx.closePath();
  };
  ctx.fillStyle = SAUCE.dark;
  lumpy(1.05);
  ctx.fill();
  if (rx > 5) {
    ctx.strokeStyle = rgba(INK, 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = SAUCE.body;
  lumpy(0.86, -rx * 0.06, -ry * 0.1);
  ctx.fill();
  ctx.fillStyle = SAUCE.light;
  lumpy(0.5, -rx * 0.18, -ry * 0.22);
  ctx.fill();
  ctx.fillStyle = rgba(SAUCE.gloss, 0.9);
  ctx.beginPath();
  ctx.ellipse(-rx * 0.38, -ry * 0.42, rx * 0.22, ry * 0.14, -0.4, 0, TAU);
  ctx.fill();
  if (rx > 3.5) {
    ctx.fillStyle = SAUCE.herb;
    for (let j = 0; j < (rx > 9 ? 3 : 1); j++) ctx.fillRect(rx * (0.3 * hash(i + j * 5) - 0.1), ry * (0.5 * hash(i * 3 + j) - 0.1), Math.max(1, rx * 0.16), Math.max(0.8, rx * 0.09));
  }
  ctx.restore();
}

/** The fountain: a fat column of sauce out of the crater, glossy, swelling into a mushroom crown that sheds gobbets
 *  all round; lit from inside by its own heat. */
function fountain(ctx: Ctx, t: number): void {
  const hgt = fountainAt(t);
  if (hgt < 2) return;
  const x0 = CRATER.x;
  const y0 = CRATER.y + 2;
  const k = hgt / 60;
  const sway = (u: number) => Math.sin(t * w(13) + u * 5) * 3 * u;
  const wd = (u: number) => (17 + u * 3 + Math.sin(t * w(21) + u * 9) * 2) * (0.6 + 0.4 * k);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x0, y0 - hgt * 0.6, 60 + hgt, '#ff5a1a', 0.3 * k);
  ctx.restore();
  const n = 10;
  const side = (s0: number, s1: number) => {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      ctx.lineTo(x0 + sway(u) + wd(u) * s0, y0 - hgt * u);
    }
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      ctx.lineTo(x0 + sway(u) + wd(u) * s1, y0 - hgt * u);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = SAUCE.dark;
  side(-1.1, 1.1);
  ctx.fillStyle = SAUCE.body;
  side(-0.9, 0.75);
  ctx.fillStyle = SAUCE.light;
  side(-0.55, 0.1);
  ctx.fillStyle = rgba(SAUCE.gloss, 0.8);
  side(-0.42, -0.25);
  // the crown: a dome of sauce boiling over at the top, rolling out and down all round
  const cx = x0 + sway(1);
  const cy = y0 - hgt;
  const cr = (14 + 12 * k) * (0.9 + 0.1 * Math.sin(t * w(17)));
  // (sheets of it rolling over the dome's rim and down the column, then the dome itself over them)
  for (let j = 0; j < 4; j++) {
    const sgn = j % 2 ? 1 : -1;
    const ph = (t * 1.6 + j / 4) % 1;
    const d = cr * (0.75 + ph * 0.35);
    blob(ctx, cx + sgn * d, cy + cr * 0.1 + ph * ph * cr * 1.6, cr * 0.36 * (1 - ph * 0.5), cr * 0.26 * (1 - ph * 0.5), sgn * 0.5, j + 20);
  }
  blob(ctx, cx, cy - cr * 0.15, cr * 1.1, cr * 0.66, 0, 40);
  // the spray at the height of it: droplets streaming out and down in an umbrella, each with a streak
  const spray = sstep(B.burst + 0.1, B.peak, t) * (1 - sstep(B.peak + 0.6, B.peak + 1.1, t));
  if (spray > 0.02) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const ph = (t * 1.4 + hash(i + 60)) % 1;
      const vx = side * (40 + hash(i + 61) * 120);
      const px = cx + vx * ph;
      const py = cy - 10 - 50 * ph + 120 * ph * ph;
      const sz = (1.6 + hash(i + 62) * 2.8) * spray;
      ctx.strokeStyle = rgba(SAUCE.body, 0.55 * spray);
      ctx.lineWidth = sz * 0.9;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - vx * 0.06, py - (-50 + 240 * ph) * 0.06);
      ctx.stroke();
      blob(ctx, px, py, sz * 1.2, sz, 0, i);
    }
  }
  // gobbets flung off the crown
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (hash(i + 30) - 0.5) * 2.8;
    const ph = (t * 2.2 + hash(i)) % 1;
    const d = cr + ph * 34;
    const bx = cx + Math.cos(a) * d;
    const by = cy + Math.sin(a) * d * 0.8 + ph * ph * 30;
    blob(ctx, bx, by, 4.5 * (1 - ph * 0.4) * (0.6 + 0.4 * k), 3.8 * (1 - ph * 0.4) * (0.6 + 0.4 * k), a, i);
  }
}

/** The blobs thrown out to the feet and the floor: launched with the burst, arcing, landing at their marks. */
const BLOBS = (() => {
  const out: { tx: number; ty: number; t0: number; t1: number; r: number; foot: number }[] = [];
  // onto each foot's toes: three each
  for (const [fi, f] of FEET.entries()) {
    for (let k = 0; k < 3; k++) {
      const tx = f.x + (k - 1) * f.w * 0.12;
      const ty = f.y - f.w * (0.62 + hash(fi * 3 + k) * 0.06);
      out.push({ tx, ty, t0: B.burst + 0.15 + k * 0.07 + fi * 0.05, t1: f.land + k * 0.06, r: f.w * 0.1, foot: fi });
    }
  }
  // and the floor round the base
  for (let k = 0; k < 7; k++) {
    const tx = VOL.x + (hash(k + 70) - 0.5) * 380;
    const ty = VOL.y + 10 + hash(k + 80) * 50;
    out.push({ tx, ty, t0: B.burst + 0.1 + k * 0.06, t1: B.burst + 0.75 + hash(k + 90) * 0.4, r: 5 + hash(k) * 3, foot: -1 });
  }
  return out;
})();

function flyingBlobs(ctx: Ctx, t: number): void {
  for (const [i, b] of BLOBS.entries()) {
    if (t < b.t0 || t > b.t1) continue;
    const u = (t - b.t0) / (b.t1 - b.t0);
    const x0 = CRATER.x;
    const y0 = CRATER.y - 58;
    const apex = Math.min(y0, b.ty) - 70 - hash(i) * 40;
    const x = lerp(x0, b.tx, u);
    // (a parabola through the launch, the apex and the mark)
    const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * apex + u * u * b.ty;
    const vy = 2 * (1 - u) * (apex - y0) + 2 * u * (b.ty - apex);
    const stretch = Math.min(1.8, 1 + Math.abs(vy) / 300);
    blob(ctx, x, y, b.r, b.r / stretch, Math.atan2(vy, b.tx - x0) + Math.PI / 2, i);
  }
}

/** Where the sauce lies at t: how much of a splat has spread (0 before it lands … 1), and how much is left (draining). */
function splatAt(t1: number, t: number): number {
  const on = sstep(t1, t1 + 0.12, t);
  const off = 1 - sstep(B.drain, B.dry, t);
  return on * off;
}

/** A splat of sauce on the floor: a flat glossy puddle with a crown of drops round it. */
function floorSplat(ctx: Ctx, x: number, y: number, r: number, k: number, i: number): void {
  if (k <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.4);
  const rr = r * (0.4 + 0.9 * k);
  ctx.fillStyle = rgba(SAUCE.dark, 0.9 * k);
  ctx.beginPath();
  for (let a = 0; a <= 12; a++) {
    const ang = (a / 12) * TAU;
    const rad = rr * (0.85 + 0.3 * hash(i * 13 + a));
    ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba(SAUCE.body, 0.95 * k);
  ctx.beginPath();
  ctx.ellipse(-rr * 0.05, -rr * 0.08, rr * 0.75, rr * 0.7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba(SAUCE.light, 0.8 * k);
  ctx.beginPath();
  ctx.ellipse(-rr * 0.15, -rr * 0.2, rr * 0.45, rr * 0.35, 0, 0, TAU);
  ctx.fill();
  // the windows' light in it: a bright streak, and the drops thrown round it
  ctx.fillStyle = rgba(SAUCE.gloss, 0.85 * k);
  ctx.beginPath();
  ctx.ellipse(-rr * 0.32, -rr * 0.38, rr * 0.3, rr * 0.1, -0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.7 * k);
  ctx.beginPath();
  ctx.ellipse(-rr * 0.4, -rr * 0.42, rr * 0.08, rr * 0.05, 0, 0, TAU);
  ctx.fill();
  for (let a = 0; a < 5; a++) {
    const ang = hash(i * 7 + a) * TAU;
    const d = rr * (1.15 + hash(i + a * 3) * 0.4);
    ctx.fillStyle = rgba(SAUCE.body, 0.9 * k);
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, rr * 0.08 + 1, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The sauce running down the cone in rivulets after the fountain, pooling round the base and over the floor, then
 *  draining away. */
function rivulets(ctx: Ctx, t: number): void {
  const grow = sstep(B.run, B.run + 1.2, t);
  const left = 1 - sstep(B.drain, B.dry, t);
  if (grow <= 0 || left <= 0) return;
  const top = CRATER.y + 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const s = [-0.85, -0.25, 0.3, 0.9][i];
    const x0 = CRATER.x + s * VOL.cw * 0.7;
    const x1 = VOL.x + s * VOL.hw * 0.62 + (hash(i + 3) - 0.5) * 20;
    const len = grow * [0.95, 0.62, 1, 0.78][i];
    // (it drains from the top first: the head stays, the tail draws down)
    const tail = 1 - left;
    if (len <= tail) continue;
    const pt = (u: number) => {
      const y = lerp(top, VOL.y - 12, u);
      // (down the concave flank: steep near the crater, spreading out at the foot, meandering)
      const x = lerp(x0, x1, u ** 2.2) + Math.sin(u * 9 + i * 2) * 5 * u;
      return [x, y] as const;
    };
    // (a ribbon that swells where it pools in a hollow and thins on the steeps)
    const wd = (u: number) => (6 + 6 * Math.sin(u * 7 + i * 3) ** 2) * (1.2 - 0.3 * u) * [1.5, 0.8, 1.3, 1][i];
    // (a flat run soaking down the paper: a dark wet edge, the sauce over it, lumps riding in it, a gloss here and there)
    const n = 18;
    for (const [col, kw, dx] of [[rgba(SAUCE.dark, 0.9), 1.2, 0.6], [SAUCE.body, 0.95, 0]] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        const u = lerp(tail, len, k / n);
        const [x, y] = pt(u);
        ctx.lineTo(x + dx - (wd(u) * kw) / 2, y);
      }
      for (let k = n; k >= 0; k--) {
        const u = lerp(tail, len, k / n);
        const [x, y] = pt(u);
        ctx.lineTo(x + dx + (wd(u) * kw) / 2, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    // (the gloss running down it: the gym's lights in the wet, a streak a little left of its middle)
    ctx.strokeStyle = rgba(SAUCE.gloss, 0.75);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k <= n; k++) {
      const u = lerp(tail, len, k / n);
      const [x, y] = pt(u);
      const gx = x - wd(u) * 0.2;
      if (k) ctx.lineTo(gx, y);
      else ctx.moveTo(gx, y);
    }
    ctx.stroke();
    for (let k = 1; k < 3; k++) {
      const u = lerp(tail, len, (k + hash(i * 9 + k) * 0.6) / 3.6);
      const [x, y] = pt(u);
      const rr = wd(u) * (0.3 + hash(i * 5 + k) * 0.15);
      blob(ctx, x + (hash(k + i) - 0.5) * wd(u) * 0.2, y, rr, rr * 0.6, 0, i * 7 + k);
    }
    // its head, a fat drop
    const [hx, hy] = pt(len);
    blob(ctx, hx, hy + 1, wd(len) * 0.75, wd(len) * 0.45, 0, i);
  }
  // the pool spreading round the base of the cone and onto the floor
  const pool = sstep(B.run + 0.8, B.run + 2, t) * left;
  if (pool > 0.01) {
    floorSplat(ctx, VOL.x - 40, VOL.y + 8, 46, pool, 90);
    floorSplat(ctx, VOL.x + 52, VOL.y + 12, 38, pool, 91);
    floorSplat(ctx, VOL.x + 6, VOL.y + 16, 40, pool, 92);
    floorSplat(ctx, VOL.x - 92, VOL.y + 22, 30, pool * sstep(B.run + 1.4, B.run + 2.4, t), 93);
  }
}

/** The splats on the floor where the thrown blobs landed. */
function floorSplats(ctx: Ctx, t: number): void {
  for (const [i, b] of BLOBS.entries()) {
    if (b.foot >= 0) continue;
    floorSplat(ctx, b.tx, b.ty, b.r * 2.6, splatAt(b.t1, t), i);
  }
}

/** A foot's hop and stance at t: calm, then flinching and hopping as the sauce lands and sizzles, settling back. */
function footAt(i: number, t: number): { hot: boolean; lift: number; tilt: number; sx: number; sy: number } {
  const f = FEET[i];
  const k = t - f.land;
  const hot = k > 0 && k < 2.4;
  let lift = 0;
  if (hot) lift = Math.abs(Math.sin((k / 0.42) * Math.PI)) * 34 * (1 - sstep(1.4, 2.4, k));
  const flinch = hot ? Math.sin(k * 24) * 0.05 * (1 - sstep(0.2, 1.6, k)) : 0;
  const breathe = Math.sin(t * w(1) + i * 2) * 0.015;
  // (anticipation: a little lean back as the fountain goes up)
  const lean = sstep(B.burst, B.peak, t) * (1 - sstep(f.land, f.land + 0.2, t)) * -0.05 * (f.x < VOL.x ? -1 : 1);
  const land = hot ? sstep(0, 0.06, k) * (1 - sstep(0.06, 0.24, k)) : 0;
  return { hot, lift, tilt: flinch + breathe + lean, sx: 1 + land * 0.06, sy: 1 - land * 0.08 };
}

/** The sauce on a foot: a dollop slopped over its instep, spreading as it lands, runs of it sliding down over the toes
 *  and dripping off; it slides off and thins away as the sauce drains. Drawn in the foot's own frame (its sole at 0, 0,
 *  w across). */
function sauceOn(ctx: Ctx, i: number, t: number, w0: number): void {
  const marks = BLOBS.filter((b) => b.foot === i);
  const t1 = Math.min(...marks.map((b) => b.t1));
  const k = splatAt(t1, t);
  if (k <= 0.01) return;
  const spread = sstep(t1, t1 + 0.15, t);
  const cy = -w0 * 0.62;
  const cw = w0 * (0.2 + 0.16 * spread);
  ctx.save();
  ctx.globalAlpha = k;
  // the runs down over the toes, each its own length and pace, a drop at its end
  for (let j = 0; j < 3; j++) {
    const u = j - 1;
    const x = u * cw * 0.7 + (hash(i * 7 + j) - 0.5) * 4;
    const run = sstep(t1 + 0.05 + j * 0.12, t1 + 1.8 + hash(j + i) * 0.8, t) * w0 * (0.12 + hash(i * 5 + j) * 0.14);
    if (run < 1) continue;
    const ww = w0 * (0.08 + hash(j * 3 + i) * 0.04);
    ctx.fillStyle = SAUCE.dark;
    ctx.beginPath();
    ctx.roundRect(x - ww / 2 - 0.6, cy, ww + 1.2, run, ww / 2);
    ctx.fill();
    ctx.fillStyle = SAUCE.body;
    ctx.beginPath();
    ctx.roundRect(x - ww / 2, cy, ww, run, ww / 2);
    ctx.fill();
    ctx.fillStyle = rgba(SAUCE.gloss, 0.7);
    ctx.fillRect(x - ww * 0.3, cy + 2, ww * 0.22, run - 4);
    blob(ctx, x, cy + run, ww * 0.62, ww * 0.72, 0, j + i);
  }
  // the dollop on the instep: a lumpy cap, glossy, a herb fleck or two
  blob(ctx, 0, cy, cw, w0 * 0.11 * (0.7 + 0.3 * spread), 0, i * 3);
  blob(ctx, -cw * 0.45, cy - w0 * 0.05, cw * 0.45, w0 * 0.07, 0.3, i * 3 + 1);
  ctx.restore();
}

/** Steam off the hot sauce on a foot while it sizzles. */
function sizzle(ctx: Ctx, i: number, t: number, x: number, y: number, w0: number): void {
  const f = FEET[i];
  const k = t - f.land;
  if (k < 0.1 || k > 3.2) return;
  const a = sstep(0.1, 0.4, k) * (1 - sstep(2.2, 3.2, k));
  for (let j = 0; j < 5; j++) {
    const ph = ((k * 0.9 + j * 0.2) % 1);
    const sx = x + (j - 1.5) * w0 * 0.2 + Math.sin(ph * 6 + j) * 5;
    const sy = y - w0 * 0.75 - ph * 46;
    const rr = 5 + ph * 14;
    glowFast(ctx, sx, sy, rr, '#ffffff', 0.6 * a * (1 - ph));
  }
}

function feet(ctx: Ctx, P: Parts, t: number): void {
  for (const i of [2, 1, 0]) {
    const f = FEET[i];
    const p = P.feet[i];
    const s = footAt(i, t);
    const st = { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: (s.lift * 220) / f.w };
    groundShadow(ctx, f.x + 6, f.y + 1, f.w * 0.5 * (1 - s.lift / 80), f.w * 0.1, 0.5 * (1 - s.lift / 60), '#3a2210');
    const lf = s.hot ? p.hot : p.rest;
    drawLegColumn(ctx, lf, p.col, st, f.x, f.y, f.w, 340);
    drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
    // the sauce on it, in its frame
    ctx.save();
    ctx.translate(f.x, f.y - s.lift);
    ctx.rotate(s.tilt);
    sauceOn(ctx, i, t, f.w);
    ctx.restore();
    sizzle(ctx, i, t, f.x, f.y - s.lift, f.w);
  }
}

/** Dust motes turning in the window shafts. */
function motes(ctx: Ctx, t: number): void {
  for (let i = 0; i < 18; i++) {
    const ph = ((t / LOOP) * (1 + (i % 3)) + hash(i)) % 1;
    const sh = i % 4;
    const u = hash(i + 11);
    const x = 40 + sh * 140 + lerp(30, 180, u) + Math.sin(ph * TAU + i) * 6;
    const y = lerp(70, 250, u) + Math.cos(ph * TAU * 2 + i) * 5;
    ctx.fillStyle = rgba('#fffbe8', 0.5 * Math.sin(ph * Math.PI));
    ctx.fillRect(x, y, 1.4, 1.4);
  }
}

/** The burst's flash: the hall lit red for a moment. */
function flash(ctx: Ctx, t: number): void {
  const k = sstep(B.burst - 0.05, B.burst + 0.05, t) * (1 - sstep(B.burst + 0.05, B.burst + 0.6, t));
  if (k <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, CRATER.x, CRATER.y, 220, '#ff4a1a', 0.3 * k);
  ctx.restore();
}

// ——— live only: the volcano simmering between goes (the still is as it was painted) ———

/** The old eruptions' dribbles down the cone (volcanoCanvas paints them dried): where each leaves the lips, how far down
 *  it runs (of the cone's height), how wide. */
const DRIBBLES = [
  [-14, 0.55, 7],
  [6, 0.38, 6],
  [18, 0.62, 8],
  [-4, 0.28, 5],
] as const;

/** The volcano simmering, all loop: fresh sauce oozing over the lips and creeping down the old dribbles, a glossy drop at
 *  its head, soaking into the paper and gone; bubbles in the crater popping and spitting drops that fall back in. Rides
 *  the cone's shake. */
function simmer(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  const wob = Math.sin(t * w(53)) * 1.6 * shakeAt(t);
  const top = VOL.y - 8 - VOL.h + 2;
  ctx.save();
  ctx.translate(wob, 0);
  ctx.lineCap = 'round';
  for (const [i, [dx, len, wd]] of DRIBBLES.entries()) {
    const f = (p * (i % 2 ? 3 : 2) + hash(i + 120)) % 1;
    const a = sstep(0, 0.08, f) * (1 - sstep(0.7, 1, f));
    if (a <= 0.01) continue;
    const x0 = VOL.x + dx;
    const x1 = VOL.x + dx * 2.2;
    const y1 = top + VOL.h * len;
    const cx = x0 + dx * 0.6;
    const cy = (top + y1) / 2;
    const at = (u: number): [number, number] => [(1 - u) ** 2 * x0 + 2 * (1 - u) * u * cx + u * u * x1, (1 - u) ** 2 * top + 2 * (1 - u) * u * cy + u * u * y1];
    // (oozing: quick over the lip, slowing as it thickens down the flank)
    const u = 0.92 * (1 - (1 - f) ** 1.6);
    const ww = wd * 0.62;
    // its trail: wet and dark down the old paint behind it, fading from the top as it soaks in
    const from = u * sstep(0.3, 1, f);
    const run = (dx2: number) => {
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) {
        const [x, y] = at(lerp(from, u, k / 10));
        if (k) ctx.lineTo(x + dx2, y);
        else ctx.moveTo(x + dx2, y);
      }
      ctx.stroke();
    };
    ctx.strokeStyle = rgba(SAUCE.light, 0.9 * a);
    ctx.lineWidth = ww;
    run(0);
    // (wet: the gym's lights in it, a streak a little left of its middle)
    ctx.strokeStyle = rgba(SAUCE.gloss, 0.7 * a);
    ctx.lineWidth = Math.max(1, ww * 0.22);
    run(-ww * 0.2);
    const [hx, hy] = at(u);
    ctx.globalAlpha = a;
    blob(ctx, hx, hy + ww * 0.25, ww * 0.62, ww * 0.78, 0, i + 40);
    ctx.globalAlpha = 1;
  }
  // bubbles popping at the crater's surface, spitting a drop or two up and back in
  for (let i = 0; i < 5; i++) {
    const f = (p * (5 + i) + hash(i + 130)) % 1;
    const bx = CRATER.x + (hash(i + 131) - 0.5) * VOL.cw * 1.3;
    const by = CRATER.y + 1;
    if (f < 0.7) {
      const rr = 4.5 * Math.sin((f / 0.7) * Math.PI * 0.5);
      ctx.fillStyle = '#d8301a';
      ctx.beginPath();
      ctx.arc(bx, by - rr * 0.5, rr, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(SAUCE.gloss, 0.75);
      ctx.beginPath();
      ctx.arc(bx - rr * 0.3, by - rr * 0.8, rr * 0.32, 0, TAU);
      ctx.fill();
    } else {
      const k = (f - 0.7) / 0.3;
      for (const s of [-1, 1]) {
        const x = bx + s * k * (4 + 3 * hash(i + 132));
        const y = by - Math.sin(Math.PI * k) * (8 + 6 * hash(i + 133 + s));
        ctx.fillStyle = SAUCE.body;
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba(SAUCE.gloss, 0.8);
        ctx.fillRect(x - 0.9, y - 0.9, 0.9, 0.9);
      }
    }
  }
  ctx.restore();
}

/** Motes in the window shafts catching the light as they turn: a glint swelling and gone, here and there down each
 *  shaft, drifting with the hall's air. */
function glints(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const sh = i % 4;
    const u = hash(i + 140);
    const tw = Math.sin(TAU * (p * (3 + (i % 3)) + hash(i + 141))) ** 6;
    if (tw < 0.03) continue;
    const x = 40 + sh * 140 + lerp(34, 176, u) + Math.sin(TAU * (p + hash(i + 142))) * 10;
    const y = lerp(74, 240, u) + Math.sin(TAU * (p * 2 + hash(i + 143))) * 6;
    glowFast(ctx, x, y, 3 + 3 * tw, '#fff4d0', 0.4 * tw);
    ctx.fillStyle = rgba('#ffffff', 0.9 * tw);
    ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number, live = false): void {
  motes(ctx, t);
  if (live) glints(ctx, t);
  floorSplats(ctx, t);
  volcano(ctx, P, t);
  rivulets(ctx, t);
  crater(ctx, t);
  if (live) simmer(ctx, t);
  smoke(ctx, t);
  feet(ctx, P, t);
  fountain(ctx, t);
  flyingBlobs(ctx, t);
  flash(ctx, t);
}

export const VOLCANO_CARD: CardSceneSpec = {
  id: 'volcano',
  frame: 'window',
  motion: 'moving',
  focus: { x: 296, y: 150, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e8', 0.03, { warm: '#ffc080', cool: '#5a78c8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#1a0c06', 0.55),
};

registerCardScene(VOLCANO_CARD, (k) => {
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
      scene(ctx, partsAt(), t, true);
    },
  };
});
