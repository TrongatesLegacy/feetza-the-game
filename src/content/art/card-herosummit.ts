// Hero Summit's card (Legendary: full art, layered, tilting): the observatory (batch 5's concept gate, HS3). Inside an
// old domed observatory on a hill at dusk: the dome's riveted panels, ribs and brass-banded rings overhead, its shutter
// sliding up to open the slit on a green-violet twilight (the first stars, the last green glow over the far hills, a
// town's lights). The great telescope (cream enamel, brass bands, a dew cap, a finder) points up through the slit from
// its fork mount (brass setting circles, a gear, a cast-iron pier). Baby Toes stands on the ladder's top step and leans
// in, toes to the eyepiece; a lightning streak cuts across the slit, and in the eyepiece's view (a brass-rimmed circle
// by him) it's the Lightning Kid himself (the game's own hero sighting) flying by; the view snaps shut as he jolts back
// on the step in amazement, then he leans in for another look; the shutter slides shut. Below: the mount, star charts
// pinned to the drum's wall, the telescope's shadow, the ladder, a desk with a green banker's lamp's warm pool on an
// open star atlas.
//
// Far to near: the sky, the dome, the drum, the telescope and the desk (0.7); live: the shutter, the streak, the stars'
// twinkle and the lamp (0.7), the eyepiece's view and Baby Toes (0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { beamDust, loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegOn, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { stars } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { props as heroProps } from '../props/heroes';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('herosummit');

const W = 560;
const H = 600;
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
const INK = '#2a1810';

/** The slit: its top edge (the dome's crown, nearer, wider) and its foot (the dome's base, further, narrower). */
const SLIT = { tx0: 270, tx1: 508, by: 236, bx0: 330, bx1: 452 };
const slitPath = (): Path2D => {
  const p = new Path2D();
  p.moveTo(SLIT.tx0, -10);
  p.lineTo(SLIT.tx1, -10);
  p.quadraticCurveTo(SLIT.tx1 - 20, SLIT.by * 0.5, SLIT.bx1, SLIT.by);
  p.lineTo(SLIT.bx0, SLIT.by);
  p.quadraticCurveTo(SLIT.tx0 + 22, SLIT.by * 0.5, SLIT.tx0, -10);
  p.closePath();
  return p;
};
/** The dome's base ring where it meets the drum's wall (seen from inside, a little below: a smile). */
const ringY = (x: number) => 252 - ((x - 300) / 300) ** 2 * 70;
/** The telescope: its back end (the eyepiece's end) and where its axis points. */
const BACK: [number, number] = [244, 272];
const TUBE_ANG = Math.atan2(36 - 272, 404 - 244);
const TUBE_L = 262;
/** Where the fork holds the tube (its balance point) and the fork's base on the pier. */
const TRUNNION: [number, number] = [BACK[0] + Math.cos(TUBE_ANG) * TUBE_L * 0.46, BACK[1] + Math.sin(TUBE_ANG) * TUBE_L * 0.46];
const FORK_BASE: [number, number] = [318, 336];
/** The tube's silhouette (its dew cap with it), for keeping what's out in the sky behind it. */
function tubePath(): Path2D {
  const c = Math.cos(TUBE_ANG);
  const n = Math.sin(TUBE_ANG);
  const at = (u: number, v: number): [number, number] => [BACK[0] + u * c - v * n, BACK[1] + u * n + v * c];
  const pts: [number, number][] = [at(0, -27), at(TUBE_L - 2, -32), at(TUBE_L - 2, -36), at(TUBE_L + 36, -36), at(TUBE_L + 36, 36), at(0, 27)];
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}
/** Clip to the open sky in the slit, behind the tube. */
function skyClip(ctx: Ctx): void {
  ctx.clip(slitPath());
  const p = new Path2D();
  p.rect(-20, -20, W + 40, H + 40);
  p.addPath(tubePath());
  ctx.clip(p, 'evenodd');
}
/** The eyepiece (on the tube's back, sticking out towards the ladder) and where Baby Toes stands. */
const EYE_AT: [number, number] = [210, 280];
const BABY = { x: 170, y: 288, w: 92 };
/** The eyepiece's view: a circle up by the dome on the left. */
const VIEW = { x: 172, y: 110, r: 52 };
/** The desk lamp's bulb. */
const LAMP = { x: 486, y: 418 };

// ——— the twilight in the slit ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, SLIT.by + 10);
  g.addColorStop(0, '#1e1648');
  g.addColorStop(0.45, '#3e2e78');
  g.addColorStop(0.75, '#5a5a8a');
  g.addColorStop(0.9, '#4a9a7e');
  g.addColorStop(1, '#8ad0a0');
  ctx.fillStyle = g;
  ctx.fillRect(250, 0, 260, SLIT.by + 10);
  stars(ctx, r, { x: 280, y: 0, w: 220, h: 170 }, 60, '#f0ecff');
  // the far hills on the horizon, a town's lights in the valley, the last green glow above them
  ctx.fillStyle = '#1a2a30';
  ctx.beginPath();
  ctx.moveTo(300, SLIT.by + 4);
  for (let x = 300; x <= 470; x += 6) ctx.lineTo(x, SLIT.by - 8 - Math.sin(x * 0.05) * 4 - Math.sin(x * 0.13) * 2);
  ctx.lineTo(470, SLIT.by + 4);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = rgba(i % 3 ? '#ffd890' : '#fff0c8', 0.85);
    ctx.fillRect(340 + r() * 90, SLIT.by - 4 + r() * 4, 1.4, 1.2);
  }
}

// ——— the dome and the drum ———

/** The dome's inside: riveted steel panels in gores between ribs running up to its crown, lit cool by the twilight
 *  through the slit and warm from below by the lamp; the slit's edges (the shutter's rails) lit; the base ring. */
function dome(ctx: Ctx, r: R): void {
  const inside = new Path2D();
  inside.rect(0, 0, W, H);
  inside.addPath(slitPath());
  ctx.save();
  ctx.clip(inside, 'evenodd');
  const g = ctx.createLinearGradient(0, 0, 0, 280);
  g.addColorStop(0, '#262c44');
  g.addColorStop(1, '#46485e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 290);
  surface(ctx, r, { x: 0, y: 0, w: W, h: 290 }, '#3a3e58', { over: true, warm: '#5a5068', cool: '#262c44', vary: 0.5, strokes: 0.3 });
  texture(ctx, 'worn', 'alpha', { x: 0, y: 0, w: W, h: 290 }, { scale: 110, alpha: 0.45 });
  // the ribs: meridians from the base ring up to the crown (above the card), each lit on its edge towards the slit
  const crown: [number, number] = [384, -420];
  for (let i = -7; i <= 7; i++) {
    const bx = 300 + i * 52;
    const by = ringY(bx);
    if (bx > SLIT.bx0 - 20 && bx < SLIT.bx1 + 20) continue;
    ctx.strokeStyle = '#0c0e18';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + (bx - 300) * 0.25, by - 200, crown[0] + (bx - crown[0]) * 0.2, crown[1]);
    ctx.stroke();
    ctx.strokeStyle = rgba(bx < 384 ? '#8a9ac8' : '#6a7aa8', 0.45);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx + (bx < 384 ? 3 : -3), by);
    ctx.quadraticCurveTo(bx + (bx - 300) * 0.25 + (bx < 384 ? 3 : -3), by - 200, crown[0] + (bx - crown[0]) * 0.2, crown[1]);
    ctx.stroke();
    // rivets along it
    for (let k = 0.1; k < 1; k += 0.09) {
      const u = 1 - k;
      const px = u * u * bx + 2 * u * k * (bx + (bx - 300) * 0.25) + k * k * (crown[0] + (bx - crown[0]) * 0.2);
      const py = u * u * by + 2 * u * k * (by - 200) + k * k * crown[1];
      if (py < 0) break;
      ctx.fillStyle = rgba('#9aa8d0', 0.35);
      ctx.beginPath();
      ctx.arc(px + 5, py, 1.3, 0, TAU);
      ctx.fill();
    }
  }
  // the panels' horizontal seams (rings of the dome), curving with it
  for (let k = 1; k < 5; k++) {
    const ry = (x: number) => ringY(x) - k * 58 - ((x - 300) / 300) ** 2 * k * 14;
    // (brass-banded rings: a dark seam, the band, its lit upper edge catching the slit's light)
    for (const [lw, col, dy] of [[5, rgba('#0a0c16', 0.7), 1], [3, rgba('#7a5a2a', 0.85), 0], [1, rgba('#f0c878', 0.6), -1.2]] as [number, string, number][]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 10) (x ? ctx.lineTo(x, ry(x) + dy) : ctx.moveTo(x, ry(x) + dy));
      ctx.stroke();
    }
  }
  // the twilight through the slit lighting the panels beside it, the lamp's warmth from below on the right
  softly(ctx, { x: 150, y: 0, w: 420, h: 290 }, (c) => {
    const lg = c.createRadialGradient(390, 120, 20, 390, 120, 230);
    lg.addColorStop(0, rgba('#8a7ad8', 0.75));
    lg.addColorStop(0.5, rgba('#5a9a9a', 0.35));
    lg.addColorStop(1, rgba('#5a9a9a', 0));
    c.fillStyle = lg;
    c.fillRect(150, 0, 420, 290);
  }, 0.25, 'screen');
  softly(ctx, { x: 300, y: 120, w: 260, h: 180 }, (c) => {
    const lg = c.createRadialGradient(LAMP.x, 330, 10, LAMP.x, 330, 220);
    lg.addColorStop(0, rgba('#ffb060', 0.35));
    lg.addColorStop(1, rgba('#ffb060', 0));
    c.fillStyle = lg;
    c.fillRect(300, 120, 260, 180);
  }, 0.25, 'screen');
  ctx.restore();
  // the slit's rails: steel channels either side, their inner faces lit by the sky
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#0a0a12';
    ctx.lineWidth = 8;
    ctx.beginPath();
    const x0 = side < 0 ? SLIT.tx0 : SLIT.tx1;
    const x1 = side < 0 ? SLIT.bx0 : SLIT.bx1;
    ctx.moveTo(x0 - side * 4, -10);
    ctx.quadraticCurveTo((side < 0 ? SLIT.tx0 + 22 : SLIT.tx1 - 20) - side * 4, SLIT.by * 0.5, x1 - side * 4, SLIT.by);
    ctx.stroke();
    ctx.strokeStyle = rgba('#a8b8e0', 0.6);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, -10);
    ctx.quadraticCurveTo(side < 0 ? SLIT.tx0 + 22 : SLIT.tx1 - 20, SLIT.by * 0.5, x1, SLIT.by);
    ctx.stroke();
  }
}

/** The drum's wall under the dome: varnished boards in the lamplight, the base ring's iron rail and its wheels, star
 *  charts pinned up (the constellations in white on blue, a planisphere), a shelf of books. */
function drum(ctx: Ctx, r: R): void {
  const wall = new Path2D();
  wall.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) wall.lineTo(x, ringY(x));
  wall.lineTo(W, H);
  wall.closePath();
  ctx.save();
  ctx.clip(wall);
  const g = ctx.createLinearGradient(0, 200, 0, H);
  g.addColorStop(0, '#5a3c2a');
  g.addColorStop(1, '#2a1810');
  ctx.fillStyle = g;
  ctx.fillRect(0, 180, W, H - 180);
  // the boards: vertical, curving with the drum, wood grain
  for (let x = -10; x < W; x += 16) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#7a5238' : '#5a3a26', 0.5);
    ctx.fillRect(x, 180, 15, H);
    ctx.fillStyle = rgba('#140a06', 0.6);
    ctx.fillRect(x + 15, 180, 1, H);
  }
  texture(ctx, 'wood', wall, { x: 0, y: 180, w: W, h: H - 180 }, { scale: 90, alpha: 0.4, rot: Math.PI / 2 });
  // the lamp's warm pool on the wall behind the desk, and the twilight's cool from above
  softly(ctx, { x: 260, y: 200, w: 300, h: 400 }, (c) => {
    const lg = c.createRadialGradient(LAMP.x, LAMP.y - 30, 10, LAMP.x, LAMP.y - 30, 230);
    lg.addColorStop(0, rgba('#ffc070', 0.95));
    lg.addColorStop(0.5, rgba('#ff9a50', 0.35));
    lg.addColorStop(1, rgba('#ffc070', 0));
    c.fillStyle = lg;
    c.fillRect(260, 200, 300, 400);
  }, 0.25, 'screen');
  // the telescope's and the pier's shadows thrown on the wall by the lamp (up and to the left of them)
  softly(ctx, { x: 0, y: 180, w: W, h: H - 180 }, (c) => {
    c.fillStyle = rgba('#0a0406', 0.55);
    c.beginPath();
    c.moveTo(250, 600);
    c.lineTo(282, 330);
    c.lineTo(214, 250);
    c.lineTo(180, 262);
    c.lineTo(238, 350);
    c.lineTo(200, 600);
    c.closePath();
    c.fill();
  }, 0.25, 'multiply');
  // star charts pinned up
  chart(ctx, r, 30, 300, 120, 96, -0.04, 'map');
  chart(ctx, r, 352, 270, 92, 76, 0.05, 'disc');
  chart(ctx, r, 70, 410, 90, 70, 0.03, 'map');
  ctx.restore();
  // the base ring: an iron rail on its brackets, the dome's wheels on it
  ctx.strokeStyle = '#100c0c';
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 10) (x ? ctx.lineTo(x, ringY(x) + 2) : ctx.moveTo(x, ringY(x) + 2));
  ctx.stroke();
  ctx.strokeStyle = rgba('#c8a070', 0.55);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 10) (x ? ctx.lineTo(x, ringY(x) - 1) : ctx.moveTo(x, ringY(x) - 1));
  ctx.stroke();
  for (let x = 20; x < W; x += 70) {
    ctx.fillStyle = '#2a2222';
    ctx.beginPath();
    ctx.arc(x, ringY(x) + 6, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#c8a070', 0.6);
    ctx.fillRect(x - 3, ringY(x) + 2, 3, 1.5);
  }
}

/** A star chart pinned to the wall: aged paper, a deep blue field with white stars and the lines of a constellation, or
 *  a planisphere's disc, curling at a corner; brass pins. */
function chart(ctx: Ctx, r: R, x: number, y: number, cw: number, ch: number, rot: number, kind: 'map' | 'disc'): void {
  ctx.save();
  ctx.translate(x + cw / 2, y + ch / 2);
  ctx.rotate(rot);
  ctx.fillStyle = rgba('#0a0604', 0.4);
  ctx.fillRect(-cw / 2 + 3, -ch / 2 + 4, cw, ch);
  const paper = new Path2D();
  paper.rect(-cw / 2, -ch / 2, cw, ch);
  ctx.fillStyle = '#d8c8a0';
  ctx.fill(paper);
  texture(ctx, 'paper', paper, { x: -cw / 2, y: -ch / 2, w: cw, h: ch }, { scale: 60, alpha: 0.5 });
  if (kind === 'map') {
    ctx.fillStyle = '#1e2e5a';
    ctx.fillRect(-cw / 2 + 5, -ch / 2 + 5, cw - 10, ch - 10);
    const pts: [number, number][] = [];
    for (let i = 0; i < 30; i++) {
      const px = -cw / 2 + 8 + r() * (cw - 16);
      const py = -ch / 2 + 8 + r() * (ch - 16);
      ctx.fillStyle = '#f0f0ff';
      ctx.beginPath();
      ctx.arc(px, py, 0.5 + r() * 1.3, 0, TAU);
      ctx.fill();
      if (i < 6) pts.push([px, py]);
    }
    ctx.strokeStyle = rgba('#f0e0a0', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1e2e5a';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(cw, ch) * 0.42, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#e8d8a8', 0.8);
    ctx.lineWidth = 1;
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(cw, ch) * 0.14 * k, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = r() * TAU;
      const d = r() * Math.min(cw, ch) * 0.4;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1.2, 1.2);
    }
  }
  // a curled corner, the pins
  ctx.fillStyle = '#b8a880';
  ctx.beginPath();
  ctx.moveTo(cw / 2, ch / 2 - 12);
  ctx.lineTo(cw / 2 - 12, ch / 2);
  ctx.lineTo(cw / 2 - 4, ch / 2 - 4);
  ctx.closePath();
  ctx.fill();
  for (const [px, py] of [[-cw / 2 + 4, -ch / 2 + 4], [cw / 2 - 4, -ch / 2 + 4]]) {
    ctx.fillStyle = '#e8c060';
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ——— the telescope and its mount ———

/** The tube: cream-painted steel turned round as a cylinder (lit cool from the slit above, warm from the lamp on the
 *  right below), brass bands and a dew cap at its mouth, the finder scope riding on it, the focuser and the eyepiece
 *  at its back; drawn along its axis. */
function tube(ctx: Ctx): void {
  ctx.save();
  ctx.translate(BACK[0], BACK[1]);
  ctx.rotate(TUBE_ANG);
  const R0 = 26;
  const R1 = 31;
  const body = new Path2D();
  body.moveTo(0, -R0);
  body.lineTo(TUBE_L, -R1);
  body.lineTo(TUBE_L, R1);
  body.lineTo(0, R0);
  body.closePath();
  // (across it: its upper side, turned to the slit, cool and lit; its lower side warm from the lamp)
  const g = ctx.createLinearGradient(0, -R1, 0, R1);
  g.addColorStop(0, '#7a7aa8');
  g.addColorStop(0.15, '#dcdcec');
  g.addColorStop(0.3, '#f4f0f0');
  g.addColorStop(0.55, '#c8c0c4');
  g.addColorStop(0.8, '#6a5a5a');
  g.addColorStop(0.93, '#b8866a');
  g.addColorStop(1, '#4a3028');
  ctx.fillStyle = g;
  ctx.fill(body);
  texture(ctx, 'worn', body, { x: 0, y: -R1, w: TUBE_L, h: R1 * 2 }, { scale: 120, alpha: 0.12 });
  // the sky's glint running along its top, the enamel's sheen
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(6, -R0 * 0.55);
  ctx.lineTo(TUBE_L - 4, -R1 * 0.55);
  ctx.stroke();
  // brass bands
  for (const u of [0.04, 0.42, 0.56, 0.9]) {
    const x = u * TUBE_L;
    const rr = lerp(R0, R1, u) + 2;
    const bg = ctx.createLinearGradient(0, -rr, 0, rr);
    bg.addColorStop(0, '#8a6a2a');
    bg.addColorStop(0.2, '#ffe0a0');
    bg.addColorStop(0.45, '#c89030');
    bg.addColorStop(0.8, '#6a4a1a');
    bg.addColorStop(1, '#d8a050');
    ctx.fillStyle = bg;
    ctx.fillRect(x - 5, -rr, 10, rr * 2);
    for (let k = -2; k <= 2; k++) {
      ctx.fillStyle = rgba('#3a2a10', 0.6);
      ctx.beginPath();
      ctx.arc(x, k * rr * 0.4, 1.1, 0, TAU);
      ctx.fill();
    }
  }
  // the dew cap at its mouth: a darker, wider sleeve, the black inside of the tube
  const capG = ctx.createLinearGradient(0, -R1 - 5, 0, R1 + 5);
  capG.addColorStop(0, '#3a3a52');
  capG.addColorStop(0.2, '#8a8aa8');
  capG.addColorStop(0.7, '#2a2230');
  capG.addColorStop(1, '#5a3a2a');
  ctx.fillStyle = capG;
  ctx.fillRect(TUBE_L - 2, -R1 - 5, 36, (R1 + 5) * 2);
  ctx.fillStyle = '#06060c';
  ctx.beginPath();
  ctx.ellipse(TUBE_L + 34, 0, 9, R1 + 3, 0, 0, TAU);
  ctx.fill();
  // the finder scope on top
  ctx.fillStyle = '#2a2a34';
  ctx.fillRect(TUBE_L * 0.48, -R1 - 4, 6, 6);
  ctx.fillRect(TUBE_L * 0.7, -R1 - 6, 6, 8);
  const fg = ctx.createLinearGradient(0, -R1 - 22, 0, -R1 - 6);
  fg.addColorStop(0, '#9a9ab8');
  fg.addColorStop(0.4, '#e0dce8');
  fg.addColorStop(1, '#4a4258');
  ctx.fillStyle = fg;
  ctx.fillRect(TUBE_L * 0.42, -R1 - 22, TUBE_L * 0.36, 14);
  ctx.fillStyle = '#d8a050';
  ctx.fillRect(TUBE_L * 0.42 - 3, -R1 - 23, 4, 16);
  // its back plate
  ctx.fillStyle = '#3a3036';
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, R0 + 2, 0, 0, TAU);
  ctx.fill();
  // ink outline
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 2;
  ctx.stroke(body);
  ctx.restore();
  // the focuser and the eyepiece sticking out of its back towards the ladder: brass drawtube, black eyecup
  const [ex, ey] = EYE_AT;
  ctx.strokeStyle = '#2a2026';
  ctx.lineWidth = 16;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(BACK[0] + 4, BACK[1] - 6);
  ctx.lineTo(ex + 10, ey);
  ctx.stroke();
  ctx.strokeStyle = '#d8a050';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(BACK[0] - 4, BACK[1] - 4);
  ctx.lineTo(ex + 14, ey + 1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0c0', 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(BACK[0] - 4, BACK[1] - 8);
  ctx.lineTo(ex + 14, ey - 3);
  ctx.stroke();
  ctx.fillStyle = '#121014';
  ctx.beginPath();
  ctx.ellipse(ex + 6, ey + 1, 5, 11, 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#8a8ab8', 0.6);
  ctx.beginPath();
  ctx.ellipse(ex + 4, ey - 2, 1.5, 4, 0.1, 0, TAU);
  ctx.fill();
}

/** The mount under it: a fork on a cast-iron pier, its near arm rising to the tube's trunnion (the declination circle
 *  there, brass), the fork's base turning on the big brass hour circle, the drive's gear; the pier fluted, going down
 *  out of the card. */
function mount(ctx: Ctx): void {
  const [bx, by] = FORK_BASE;
  // the pier: a fluted cast-iron column, green-black, the lamp on its right edge
  const pier = new Path2D();
  pier.moveTo(bx - 34, by + 20);
  pier.lineTo(bx + 34, by + 20);
  pier.quadraticCurveTo(bx + 40, by + 120, bx + 58, H + 10);
  pier.lineTo(bx - 58, H + 10);
  pier.quadraticCurveTo(bx - 40, by + 120, bx - 34, by + 20);
  pier.closePath();
  const pg = ctx.createLinearGradient(bx - 58, 0, bx + 58, 0);
  pg.addColorStop(0, '#0c0e10');
  pg.addColorStop(0.3, '#2a3036');
  pg.addColorStop(0.7, '#16191c');
  pg.addColorStop(0.95, '#8a6a48');
  pg.addColorStop(1, '#2a1c14');
  ctx.fillStyle = pg;
  ctx.fill(pier);
  for (let k = -3; k <= 3; k++) {
    ctx.strokeStyle = rgba(k < 0 ? '#4a5a50' : '#0a0e0c', 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + k * 9, by + 22);
    ctx.lineTo(bx + k * 15, H + 10);
    ctx.stroke();
  }
  texture(ctx, 'worn', pier, { x: bx - 58, y: by + 20, w: 116, h: H - by }, { scale: 80, alpha: 0.35 });
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 2;
  ctx.stroke(pier);
  // the hour circle: a big brass ring the fork turns on, seen a little from above
  setCircle(ctx, bx, by + 14, 70, 18, 0);
  // the fork's base: a drum on the ring
  const fb = ctx.createLinearGradient(bx - 50, 0, bx + 50, 0);
  fb.addColorStop(0, '#141c18');
  fb.addColorStop(0.35, '#3e5046');
  fb.addColorStop(0.8, '#1e2822');
  fb.addColorStop(1, '#8a6a48');
  ctx.fillStyle = fb;
  ctx.beginPath();
  ctx.ellipse(bx, by + 4, 50, 12, 0, 0, Math.PI);
  ctx.lineTo(bx - 50, by - 14);
  ctx.ellipse(bx, by - 14, 50, 12, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.stroke();
  // the near fork arm: a tapering iron arm from the base up to the trunnion, lit on its left by the slit
  const [tx, ty] = TRUNNION;
  const arm = new Path2D();
  arm.moveTo(bx - 40, by - 16);
  arm.quadraticCurveTo(bx - 30, (by + ty) / 2, tx - 12, ty + 8);
  arm.lineTo(tx + 14, ty + 4);
  arm.quadraticCurveTo(bx + 8, (by + ty) / 2 + 10, bx + 20, by - 16);
  arm.closePath();
  const ag = ctx.createLinearGradient(bx - 40, 0, bx + 20, 0);
  ag.addColorStop(0, '#5a6a8a');
  ag.addColorStop(0.3, '#2e3a34');
  ag.addColorStop(1, '#141a16');
  ctx.fillStyle = ag;
  ctx.fill(arm);
  texture(ctx, 'worn', arm, { x: bx - 50, y: ty, w: 90, h: by - ty }, { scale: 70, alpha: 0.3 });
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 2;
  ctx.stroke(arm);
  // the drive's gear by the base
  ctx.save();
  ctx.translate(bx + 56, by + 2);
  ctx.fillStyle = '#b8862a';
  ctx.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    const rr = i % 2 ? 16 : 19;
    ctx.lineTo(Math.cos(a) * rr * 0.5, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/** The declination circle on the trunnion, over the tube (drawn after it). */
function trunnion(ctx: Ctx): void {
  const [tx, ty] = TRUNNION;
  setCircle(ctx, tx, ty + 4, 30, 30, 0);
}

/** A brass setting circle: a ring seen at an angle, its face graduated, polished, lit warm on its lamp side. */
function setCircle(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(-rx, 0, rx, 0);
  g.addColorStop(0, '#5a3a10');
  g.addColorStop(0.35, '#b8862a');
  g.addColorStop(0.7, '#ffe0a0');
  g.addColorStop(1, '#8a5a1a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.ellipse(0, 0, rx * 0.78, ry * 0.7, 0, 0, TAU, true);
  ctx.fill('evenodd');
  // its graduations
  ctx.strokeStyle = rgba('#3a2408', 0.8);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const l = i % 6 ? 0.92 : 0.84;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rx * 0.98, Math.sin(a) * ry * 0.98);
    ctx.lineTo(Math.cos(a) * rx * l, Math.sin(a) * ry * l);
    ctx.stroke();
  }
  // its spokes and hub
  ctx.strokeStyle = '#8a5a1a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * rx * 0.78, Math.sin(a) * ry * 0.7);
    ctx.stroke();
  }
  ctx.fillStyle = '#d8a050';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.16, ry * 0.18, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.stroke();
  // a glint of the lamp on it
  ctx.fillStyle = rgba('#fff8e0', 0.8);
  ctx.beginPath();
  ctx.ellipse(rx * 0.55, -ry * 0.55, 6, 1.6, 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The desk at the lower right: a wooden top in the lamp's pool, an open star atlas, a notebook and pencil, the
 *  green-shaded banker's lamp; and the ladder on the left, its top step under Baby Toes. */
function desk(ctx: Ctx, r: R): void {
  // the desk top, in perspective, wood grain
  const top = new Path2D();
  top.moveTo(372, 470);
  top.lineTo(W + 10, 452);
  top.lineTo(W + 10, 520);
  top.lineTo(352, 540);
  top.closePath();
  ctx.fillStyle = '#6a3e22';
  ctx.fill(top);
  texture(ctx, 'wood', top, { x: 352, y: 450, w: 220, h: 92 }, { scale: 80, alpha: 0.55 });
  ctx.fillStyle = '#3a2010';
  ctx.beginPath();
  ctx.moveTo(352, 540);
  ctx.lineTo(W + 10, 520);
  ctx.lineTo(W + 10, H + 10);
  ctx.lineTo(352, H + 10);
  ctx.closePath();
  ctx.fill();
  // the open atlas: two pages, a star chart on each, curving at the spine
  const atlas = new Path2D();
  atlas.moveTo(394, 486);
  atlas.quadraticCurveTo(440, 474, 470, 482);
  atlas.quadraticCurveTo(500, 470, 546, 474);
  atlas.lineTo(548, 508);
  atlas.quadraticCurveTo(504, 504, 474, 516);
  atlas.quadraticCurveTo(440, 508, 392, 520);
  atlas.closePath();
  ctx.fillStyle = '#e8dcb8';
  ctx.fill(atlas);
  texture(ctx, 'paper', atlas, { x: 390, y: 470, w: 160, h: 50 }, { scale: 50, alpha: 0.5 });
  ctx.fillStyle = rgba('#24346a', 0.85);
  ctx.beginPath();
  ctx.ellipse(432, 498, 26, 10, -0.08, 0, TAU);
  ctx.ellipse(510, 492, 26, 10, -0.05, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(410 + r() * 120, 488 + r() * 14, 1, 1);
  }
  ctx.strokeStyle = rgba('#5a4020', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(470, 482);
  ctx.quadraticCurveTo(472, 498, 474, 516);
  ctx.stroke();
  // the lamp: brass foot and stem, the green glass shade lit from inside, its light pooled on the desk
  const { x, y } = LAMP;
  ctx.fillStyle = '#8a6020';
  ctx.beginPath();
  ctx.ellipse(x + 8, 470, 20, 6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#c89040';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 8, 468);
  ctx.lineTo(x + 8, y + 10);
  ctx.stroke();
  const shade = new Path2D();
  shade.moveTo(x - 34, y + 12);
  shade.quadraticCurveTo(x - 30, y - 10, x, y - 12);
  shade.quadraticCurveTo(x + 30, y - 10, x + 36, y + 12);
  shade.closePath();
  const sg = ctx.createLinearGradient(0, y - 12, 0, y + 12);
  sg.addColorStop(0, '#1a5a3a');
  sg.addColorStop(0.6, '#2a8a5a');
  sg.addColorStop(1, '#6ad0a0');
  ctx.fillStyle = sg;
  ctx.fill(shade);
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = 1.6;
  ctx.stroke(shade);
  ctx.fillStyle = rgba('#fff0b0', 0.9);
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 12, 34, 3, 0, 0, TAU);
  ctx.fill();
  // the ladder on the left: two rails down out of the card, rungs, its top step (Baby Toes')
  ctx.strokeStyle = '#3a2214';
  ctx.lineWidth = 9;
  for (const [x0, x1] of [[108, 70], [212, 190]]) {
    ctx.beginPath();
    ctx.moveTo(x0, BABY.y + 4);
    ctx.lineTo(x1, H + 10);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#c89068', 0.5);
  ctx.lineWidth = 2;
  for (const [x0, x1] of [[106, 68], [210, 188]]) {
    ctx.beginPath();
    ctx.moveTo(x0, BABY.y + 4);
    ctx.lineTo(x1, H + 10);
    ctx.stroke();
  }
  for (let k = 1; k < 5; k++) {
    const y2 = BABY.y + 4 + k * 64;
    const u = (y2 - BABY.y) / (H - BABY.y);
    ctx.strokeStyle = '#4a2c18';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(lerp(108, 70, u), y2);
    ctx.lineTo(lerp(212, 190, u), y2);
    ctx.stroke();
  }
  // the top step: a little platform with a lit front edge
  ctx.fillStyle = '#5a3420';
  ctx.fillRect(98, BABY.y, 124, 10);
  ctx.fillStyle = rgba('#c88a5a', 0.55);
  ctx.fillRect(98, BABY.y, 124, 1.5);
  texture(ctx, 'wood', 'alpha', { x: 60, y: BABY.y, w: 170, h: H - BABY.y }, { scale: 60, alpha: 0.4 });
  // the card's foot: the room falling dark under the text
  const dg = ctx.createLinearGradient(0, 360, 0, H);
  dg.addColorStop(0, rgba('#0a0608', 0));
  dg.addColorStop(1, rgba('#0a0608', 0.3));
  ctx.fillStyle = dg;
  ctx.fillRect(0, 360, W, H - 360);
}

// ——— the live parts ———

/** The beats: the shutter opening, Baby Toes leaning in, the streak, the view, his jolt, the second look, the shutter
 *  closing. */
const T = { open0: 0.2, open1: 1.3, lean: 1.5, streak0: 2.3, streak1: 3.0, view0: 2.0, view1: 3.45, jolt: 3.15, back: 4.6, close0: 6.3, close1: 7.4 };

/** How far the shutter has slid open (0 shut … 1 open). */
const openAt = (t: number) => sstep(T.open0, T.open1, t) * (1 - sstep(T.close0, T.close1, t));

/** Baby Toes in the lamplight on the left and the twilight from the slit on his right. */
const BABY_LIGHT: FootLight = {
  key: { from: [0.8, -0.5], lit: '#fff0e0', shade: '#5e4e78' },
  wash: '#f4e8e8',
  bounce: { col: '#ffa860', a: 0.35 },
  rims: [
    { from: [0.9, -0.6], col: '#b8c8ff', a: 0.7, w: 2.5 },
    { from: [-0.7, 0.3], col: '#ffb060', a: 0.4, w: 2 },
  ],
};

interface Parts {
  /** Baby Toes leaning in (toes gripping, sneaking up to the eyepiece) and jolting back (toes flung open). */
  lean: LitFoot;
  jolt: LitFoot;
  /** The Lightning Kid (the game's hero sighting), and the shutter's panel. */
  kid: HTMLCanvasElement;
  shutter: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const lean = legTop(yield* litFootSteps('baby', STANCES.sneak.pose, BABY.w, { leg: 140, light: BABY_LIGHT }));
  yield;
  const jolt = legTop(yield* litFootSteps('baby', pose({ curl: -0.85, wiggle: [0.8, -0.5, 0.6, -0.7, 0.6] }), BABY.w, { leg: 140, light: BABY_LIGHT }));
  yield;
  const kid = heroProps.s_kid();
  yield;
  const shutter = shutterImg();
  return (partsC.v = { lean, jolt, kid, shutter });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The shutter's canvas covers the slit's width only. */
const SHUT_X = 260;
const SHUT_W = 270;
/** The shutter: a curved steel panel the slit's shape, its ribs across, rivets, lit at its lower edge. */
function shutterImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(SHUT_W, SLIT.by + 20);
  x.translate(-SHUT_X, 0);
  const g = x.createLinearGradient(0, 0, 0, SLIT.by);
  g.addColorStop(0, '#1a1e2c');
  g.addColorStop(1, '#2e3244');
  x.fillStyle = g;
  x.fillRect(260, 0, 270, SLIT.by + 20);
  const r = rng(3);
  for (let y = 10; y < SLIT.by + 20; y += 26) {
    x.fillStyle = rgba('#0a0c14', 0.7);
    x.fillRect(260, y, 270, 3);
    x.fillStyle = rgba('#7a88b0', 0.3);
    x.fillRect(260, y + 3, 270, 1);
    for (let k = 0; k < 10; k++) {
      x.fillStyle = rgba('#9aa8d0', 0.3);
      x.beginPath();
      x.arc(270 + k * 24 + r() * 4, y + 8, 1.2, 0, TAU);
      x.fill();
    }
  }
  // its lower edge: a lit lip, the seal
  x.fillStyle = '#5a6488';
  x.fillRect(260, SLIT.by + 12, 270, 3);
  return c;
}

/** Baby Toes' own life on the step, live, all loop (none in the still): rocking from heel to toe and back, bouncing a
 *  little on his toes as he waits for the shutter, his breath; eased down (not out) while he's at the eyepiece, so the
 *  lean and the jolt ride on it (whole cycles a loop). */
function babyIdle(t: number, lean: number): { tilt: number; dx: number; lift: number; sy: number } {
  const a = 1 - 0.5 * lean;
  const rock = Math.sin(t * w(TAU / 4)) * 0.75 + Math.sin(t * w(TAU / 1.6) + 0.8) * 0.25;
  const bounce = Math.max(0, Math.sin(t * w(TAU / 1.33) + 0.4)) ** 2;
  const breath = Math.sin(t * w(TAU / 2));
  return { tilt: a * rock * 0.035, dx: a * rock * 3, lift: a * (bounce * 2.5 + breath * 1), sy: 1 + a * breath * 0.012 };
}

/** Baby Toes at t: leaning in, toes to the eyepiece; jolting back in amazement; leaning in again; stepping back. */
function babyAt(t: number, live = false): { tilt: number; dx: number; lift: number; sx: number; sy: number; jolt: boolean } {
  const lean = sstep(T.lean - 0.4, T.lean + 0.3, t) * (1 - sstep(T.close0 - 0.3, T.close0 + 0.4, t));
  const jk = t - T.jolt;
  const jolt = jk > 0 && jk < 1.3;
  // the jolt: thrown back off the eyepiece, a hop on the step, settling
  const j = jolt ? Math.exp(-jk * 2.2) * Math.sin(Math.min(1, jk / 0.18) * Math.PI * 0.5) : 0;
  const hop = jk > 0 && jk < 0.55 ? Math.sin((jk / 0.55) * Math.PI) * 42 : 0;
  const peer = lean * (Math.sin(t * w(2.5)) * 0.015 + Math.max(0, Math.sin(t * w(1.2))) ** 4 * 0.03);
  const back = sstep(T.jolt + 0.9, T.back, t);
  // (thrown off the eyepiece at the jolt, a quick ramp, easing back in to look again)
  const leanAmt = lean * (jk > 0 ? lerp(1, lerp(0.2, 1, back), sstep(0, 0.1, jk)) : 1);
  const id = live ? babyIdle(t, lean) : { tilt: 0, dx: 0, lift: 0, sy: 1 };
  return {
    tilt: 0.22 * leanAmt + peer - j * 0.38 + id.tilt,
    dx: 14 * leanAmt - j * 26 + id.dx,
    lift: hop + leanAmt * 6 + id.lift,
    sx: 1 - j * 0.04,
    sy: (1 + j * 0.06) * id.sy,
    jolt: jk > 0 && jk < 1.0,
  };
}

/** The lightning streak across the slit: a zigzag bolt of light drawn out behind a bright head, crossing it left to
 *  right, flickering, its afterglow fading. Clipped to the slit. */
function streak(ctx: Ctx, t: number): void {
  const k = (t - T.streak0) / (T.streak1 - T.streak0);
  if (k < 0 || k > 1.8) return;
  ctx.save();
  skyClip(ctx);
  const head = lerp(300, 520, sat(k));
  const y0 = 196;
  const pts: [number, number][] = [];
  for (let x = head; x > head - 240; x -= 18) {
    const i = Math.round((head - x) / 18);
    pts.push([x, y0 - (x - 300) * 0.5 + (i % 2 ? -14 : 14) * (1 - (head - x) / 280)]);
  }
  const fade = k > 1 ? 1 - (k - 1) / 0.8 : 1;
  const flick = 0.75 + 0.25 * Math.sin(t * w(90));
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [lw, col, a] of [[22, '#ffd23f', 0.28], [9, '#fff0a0', 0.8], [3.4, '#ffffff', 1]] as [number, string, number][]) {
    ctx.strokeStyle = rgba(col, a * fade * flick);
    ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  if (k <= 1) {
    glowFast(ctx, head, pts[0][1], 46, '#fff4c0', 0.9);
    // (the Kid himself at its head, small: the game's sighting)
    const kid = partsAt().kid;
    const ks = 34 / kid.width;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(kid, head - kid.width * ks * 0.6, pts[0][1] - kid.height * ks * 0.5, kid.width * ks, kid.height * ks);
    ctx.globalCompositeOperation = 'lighter';
    // (a flash lighting the sky round it)
    glowFast(ctx, head, pts[0][1], 110, '#c8b0ff', 0.18);
  }
  ctx.restore();
}

/** The eyepiece's view: a brass-rimmed circle of twilight sky with the Lightning Kid flying through it (the game's
 *  own hero sighting, big), his speed lines, a crosshair; it opens out of the eyepiece and closes back. */
function view(ctx: Ctx, P: Parts, t: number): void {
  const open = sstep(T.view0, T.view0 + 0.35, t) * (1 - sstep(T.view1 - 0.35, T.view1, t));
  if (open < 0.01) return;
  const [ex, ey] = EYE_AT;
  const cx = lerp(ex, VIEW.x, open);
  const cy = lerp(ey, VIEW.y, open);
  const rr = VIEW.r * open;
  // a dotted line from the eyepiece, as a comic's thought-bubble trail
  ctx.fillStyle = rgba('#f0e8ff', 0.7 * open);
  for (let i = 1; i < 4; i++) {
    const u = i / 4;
    ctx.beginPath();
    ctx.arc(lerp(ex - 4, cx, u), lerp(ey - 10, cy + rr, u), 2 + i, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rr, 0, TAU);
  ctx.clip();
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
  g.addColorStop(0, '#3a3a7a');
  g.addColorStop(0.75, '#241e52');
  g.addColorStop(1, '#0c0a1e');
  ctx.fillStyle = g;
  ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.5 + hash(i) * 0.5);
    ctx.fillRect(cx + (hash(i * 3.1) - 0.5) * rr * 2, cy + (hash(i * 5.7) - 0.5) * rr * 2, 1.4, 1.4);
  }
  // the Kid flying through, left to right, a little up: the game's sighting, big, with speed lines behind
  const k = sat((t - T.view0 - 0.1) / (T.view1 - T.view0 - 0.3));
  const kx = cx + lerp(-1.3, 1.3, k) * rr;
  const ky = cy + lerp(0.25, -0.15, k) * rr + Math.sin(t * w(7)) * 2;
  const kid = P.kid;
  const s = (rr * 2.1) / kid.width;
  ctx.strokeStyle = rgba('#fff4c0', 0.6);
  ctx.lineWidth = 2;
  for (const dy of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.moveTo(kx - kid.width * s * 0.45, ky + dy);
    ctx.lineTo(kx - kid.width * s * 0.45 - 40, ky + dy);
    ctx.stroke();
  }
  ctx.drawImage(kid, kx - (kid.width * s) / 2, ky - (kid.height * s) / 2, kid.width * s, kid.height * s);
  // the crosshair
  ctx.strokeStyle = rgba('#c8d0ff', 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - rr, cy);
  ctx.lineTo(cx + rr, cy);
  ctx.moveTo(cx, cy - rr);
  ctx.lineTo(cx, cy + rr);
  ctx.stroke();
  // the lens's vignette
  const vg = ctx.createRadialGradient(cx, cy, rr * 0.6, cx, cy, rr);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vg;
  ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  ctx.restore();
  // the brass rim
  ctx.strokeStyle = '#2a1810';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, rr + 4, 0, TAU);
  ctx.stroke();
  const rg = ctx.createLinearGradient(cx - rr, cy - rr, cx + rr, cy + rr);
  rg.addColorStop(0, '#ffe0a0');
  rg.addColorStop(0.5, '#b8862a');
  rg.addColorStop(1, '#6a4a1a');
  ctx.strokeStyle = rg;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, rr + 4, 0, TAU);
  ctx.stroke();
}

/** Baby Toes on the ladder's top step, his shadow on it; an exclamation over his as he jolts back. */
function baby(ctx: Ctx, P: Parts, t: number, live: boolean): void {
  const c = babyAt(t, live);
  groundShadow(ctx, BABY.x + c.dx + 8, BABY.y + 2, BABY.w * 0.4 * (1 - c.lift / 80), 4, 0.6, '#120a08');
  const img = c.jolt ? P.jolt : P.lean;
  const st = { tilt: c.tilt, lift: c.lift * (220 / BABY.w), sx: c.sx, sy: c.sy };
  // (his leg running on up out of the card, then the foot)
  drawLegOn(ctx, img, st, BABY.x + c.dx, BABY.y, BABY.w);
  drawLitFoot(ctx, img, st, BABY.x + c.dx, BABY.y, BABY.w);
}

/** The "!" over his as he jolts back (over the eyepiece's view as it snaps shut). */
function exclaim(ctx: Ctx, t: number, live: boolean): void {
  const c = babyAt(t, live);
  const jk = t - T.jolt;
  if (jk > 0.05 && jk < 1.1) {
    const a = Math.min(1, (jk - 0.05) / 0.1) * (1 - sstep(0.8, 1.1, jk));
    const x = BABY.x + c.dx + 44;
    const y = BABY.y - 150 - Math.min(1, jk / 0.2) * 12;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(0.15);
    ctx.scale(1.7, 1.7);
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-5, -20);
    ctx.lineTo(5, -20);
    ctx.lineTo(2.5, 4);
    ctx.lineTo(-2.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 11, 4, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** The stars in the slit twinkling, the lamp's flame breathing. */
function twinkles(ctx: Ctx, t: number): void {
  const open = openAt(t);
  if (open > 0.05) {
    ctx.save();
    skyClip(ctx);
    for (let i = 0; i < 10; i++) {
      const ph = (t * w(0.9 + (i % 4) * 0.4) + i * 2.1) % TAU;
      const a = Math.max(0, Math.sin(ph)) ** 6 * open;
      if (a < 0.05) continue;
      twinkle(ctx, 300 + hash(i * 3.3) * 170, 10 + hash(i * 7.7) * 150, 3 + a * 4, a, 0, '#ffffff');
    }
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, LAMP.x, LAMP.y + 14, 60, '#ffc070', 0.16 + 0.03 * Math.sin(t * w(3.1)) + 0.02 * Math.sin(t * w(7.3)));
  ctx.restore();
}

/** The shutter over the slit, slid up by how open it is. */
function shutter(ctx: Ctx, P: Parts, t: number): void {
  const open = openAt(t);
  if (open > 0.995) return;
  ctx.save();
  skyClip(ctx);
  ctx.drawImage(P.shutter, SHUT_X, -open * (SLIT.by + 30));
  ctx.restore();
}

/** The lamp's light under its shade: a cone from the shade's rim down over the atlas, fading as it goes. */
const LAMP_CONE = [
  [LAMP.x - 31, LAMP.y + 13],
  [LAMP.x + 33, LAMP.y + 13],
  [LAMP.x + 76, LAMP.y + 92],
  [LAMP.x - 70, LAMP.y + 98],
] as const;
/** Dust hanging in the lamp's light all through the loop, warm, turning slowly (the room's air never stops). */
const lampDust = beamDust({
  beams: [{ pts: LAMP_CONE, a: 2.2, fade: [0, LAMP.y + 13, 0, LAMP.y + 100] }],
  drift: [
    [0, 1],
    [1, -1],
  ],
  tile: 56,
  n: 100,
  col: '#ffe2a8',
  seed: 13,
  fadeIn: 0.12,
  slot: C.slot<HTMLCanvasElement[]>(),
});

/** Motes turning in the lamp's warm pool on the wall above it and over the desk, each on its own slow loop, catching
 *  the light as they turn (whole cycles a loop). */
function lampMotes(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const ph = hash(i * 5.1) * TAU;
    const rx = 18 + hash(i * 2.3) * 60;
    const ry = 10 + hash(i * 4.7) * 40;
    const cx = LAMP.x - 30 + hash(i * 1.9) * 80;
    const cy = LAMP.y - 70 + hash(i * 3.7) * 120;
    const k = (i % 2 ? 1 : -1) * t * w(0.8 + (i % 3) * 0.8) + ph;
    const x = cx + Math.cos(k) * rx;
    const y = cy + Math.sin(k * (i % 3 ? 1 : 2)) * ry;
    // (brightest near the bulb, gone out in the dark)
    const d = Math.hypot(x - LAMP.x, (y - LAMP.y - 20) * 1.3);
    const lit = sat(1 - d / 120);
    const glint = 0.45 + 0.55 * Math.max(0, Math.sin(t * w(2 + (i % 4) * 1.1) + ph * 2)) ** 3;
    const a = lit * glint;
    // (none over the lamp's shade: they'd read as specks on its glass)
    const inShade = Math.abs(x - LAMP.x - 1) < 36 && y > LAMP.y - 14 && y < LAMP.y + 14;
    if (a < 0.03 || x > W || inShade) continue;
    ctx.fillStyle = rgba('#fff0c8', 0.85 * a);
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + hash(i * 6.3) * 0.9, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function sceneFar(ctx: Ctx, t: number, live = false): void {
  const P = partsAt();
  if (live) {
    lampDust(ctx, t / LOOP);
    lampMotes(ctx, t);
  }
  twinkles(ctx, t);
  streak(ctx, t);
  shutter(ctx, P, t);
}
function sceneNear(ctx: Ctx, t: number, live = false): void {
  const P = partsAt();
  baby(ctx, P, t, live);
  view(ctx, P, t);
  exclaim(ctx, t, live);
}

/** The still: the Kid in the eyepiece's view, the streak across the slit, Baby Toes' toes to the eyepiece. */
const STILL_T = 2.75;

export const HEROSUMMIT_CARD: CardSceneSpec = {
  id: 'herosummit',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 250, y: 190, r: 106 },
  row: { x: 80, y: 70, w: 420, h: 230 },
  budget: 4.5 * 1048576,
  textures: ['worn', 'wood', 'paper'],
  layers: [
    { id: 'sky', depth: 0.7, box: { x: 250, y: 0, w: 260, h: SLIT.by + 10 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'dome', depth: 0.7, box: { x: 0, y: 0, w: W, h: 300 }, draw: (ctx, r) => dome(ctx, r) },
    { id: 'drum', depth: 0.7, box: { x: 0, y: 170, w: W, h: H - 170 }, draw: (ctx, r) => drum(ctx, r) },
    { id: 'scope', depth: 0.7, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => {
      mount(ctx);
      tube(ctx);
      trunnion(ctx);
      desk(ctx, r);
    } },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 60, y: 0, w: 500, h: 490 }, draw: (ctx) => {
      sceneFar(ctx, STILL_T);
      sceneNear(ctx, STILL_T);
    } },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#fff0f0', 0.05, { warm: '#ffb878', cool: '#6a7ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.24, '#0a0610', 0.55),
};

registerCardScene(HEROSUMMIT_CARD, (k) => {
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
      ctx.save();
      ctx.translate(...k.shift(0.7));
      sceneFar(ctx, t, true);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.45));
      sceneNear(ctx, t, true);
      ctx.restore();
    },
  };
});
