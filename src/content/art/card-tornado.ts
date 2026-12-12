// Tornado's card (Epic: a window, always moving): the revolving door (the Epic gate, TO2). A grand hotel's entrance at
// dusk, seen from the wet pavement: the brass revolving door under a red awning, the lobby glowing gold behind its
// glass, stone columns and tall lit windows either side, the avenue running off to the left under a violet sky with its
// street lamps on. The door turns, then whirls so fast its wings blur, and flings the four feet inside out at us one
// after another (Tattoo Tony, Pedicure Patty, Clumsy Clara, Hairy Harold), tumbling through the air and landing
// sprawled on the pavement among the guests' luggage; they pick themselves up and shuffle back in, and the door slows.
// Below: the wet pavement holding the lobby's light and the lamps, a brass luggage trolley, suitcases knocked over.
//
// Far to near: the sky and the avenue, the facade and the lobby, the pavement and the luggage; live: the door's wings,
// the feet, the drum's front, the lamps' flicker and the rain-wet glints.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('tornado');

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
const INK = '#20140e';

/** The revolving door: its post, its drum's radius, its top (under the canopy) and its floor. */
const DOOR = { x: 300, r: 78, top: 74, bot: 222 };
/** The pavement's kerb line (the street beyond it to the left) and the facade's foot. */
const FOOT_Y = 224;

/** The beats (seconds): the whirl and the feet's flight, landing and shuffle back. */
const T = { spin0: 0.9, spin1: 1.9, spin2: 3.4, spin3: 4.6 } as const;
/** The four feet: their roster ids, where they land (sole), how wide, the turn they land at, when each flies. */
const FEET = [
  { id: 'tony', x: 104, y: 262, w: 74, tilt: -0.45, out: 2.0 },
  { id: 'clara', x: 488, y: 266, w: 74, tilt: 0.5, out: 2.3 },
  { id: 'patty', x: 178, y: 282, w: 80, tilt: -0.2, out: 2.6 },
  { id: 'harold', x: 418, y: 284, w: 80, tilt: 0.32, out: 2.9 },
] as const;
const FLY = 0.62;
/** The still: all four just landed, the door still a blur. */
const STILL_T = 3.2;

// ——— the door's turn: a slow turn, a whirl, a slow turn again; whole turns a loop (seamless) ———

const speed = (t: number) => 0.9 + 15 * sstep(T.spin0, T.spin1, t) * (1 - sstep(T.spin2, T.spin3, t));
const ANG: number[] = (() => {
  const n = 800;
  const a = [0];
  for (let i = 1; i <= n; i++) a.push(a[i - 1] + speed(((i - 0.5) / n) * LOOP) * (LOOP / n));
  const k = (TAU * Math.max(1, Math.round(a[n] / TAU))) / a[n];
  return a.map((v) => v * k);
})();
function doorAng(t: number): number {
  const u = (((t % LOOP) + LOOP) % LOOP) / LOOP * (ANG.length - 1);
  const i = Math.floor(u);
  return lerp(ANG[i], ANG[Math.min(ANG.length - 1, i + 1)], u - i);
}

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, FOOT_Y);
  g.addColorStop(0, '#2a2458');
  g.addColorStop(0.5, '#6a4a86');
  g.addColorStop(0.85, '#d8806a');
  g.addColorStop(1, '#f0a874');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 220, FOOT_Y);
  cloud(ctx, r, 70, 70, 150, 22, { lit: '#ffb890', body: '#6a4a7a', shadow: '#3a2a52', sunX: 40, sunY: 220, rim: 0.8, kind: 'stratus', a: 0.8 });
  cloud(ctx, r, 150, 40, 120, 16, { lit: '#ffa880', body: '#5a3e72', shadow: '#2e2248', sunX: 40, sunY: 220, rim: 0.8, kind: 'stratus', a: 0.6 });
}

/** The avenue running off to the left: far buildings with lit windows, the lamps' line, cars' lights. */
function avenue(ctx: Ctx, r: R): void {
  const vx = 30;
  const vy = 178;
  // the far blocks, smaller and hazier towards the vanishing point
  for (let i = 0; i < 9; i++) {
    const x0 = 196 - i * 20 - r() * 6;
    const k = 1 - i / 10;
    const top = lerp(vy - 20, 40, k) + r() * 14;
    const bw = 18 * k + 6;
    ctx.fillStyle = mix('#3a2e5a', '#a87a8a', 1 - k * 0.9);
    ctx.fillRect(x0 - bw, top, bw, vy - top + 6);
    for (let y = top + 6; y < vy - 4; y += 7 * k + 2) {
      for (let x = x0 - bw + 3; x < x0 - 3; x += 5 * k + 2) {
        if (r() < 0.45) continue;
        ctx.fillStyle = rgba('#ffd890', 0.5 + r() * 0.4);
        ctx.fillRect(x, y, Math.max(1, 2.4 * k), Math.max(1, 3 * k));
      }
    }
  }
  // the road going off: dark wet asphalt, the far lights' streaks in it
  ctx.fillStyle = '#2a2236';
  ctx.beginPath();
  ctx.moveTo(-10, FOOT_Y + 4);
  ctx.lineTo(vx, vy);
  ctx.lineTo(210, vy + 2);
  ctx.lineTo(210, FOOT_Y + 4);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    const t = r();
    const x = lerp(vx + 10, 200, t);
    const y = lerp(vy + 3, FOOT_Y, t * t);
    ctx.fillStyle = rgba(r() < 0.5 ? '#ff5a4a' : '#ffe0a0', 0.6);
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + t * 1.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffc890', 0.18);
    ctx.fillRect(x - 0.6, y, 1.2, 10 * t + 3);
  }
  // street lamps marching off
  for (let i = 0; i < 4; i++) {
    const k = 1 - i * 0.24;
    const x = lerp(vx + 30, 150, k);
    const yb = lerp(vy + 2, FOOT_Y + 2, k);
    const h = 110 * k;
    ctx.strokeStyle = '#1a1424';
    ctx.lineWidth = 2.6 * k;
    ctx.beginPath();
    ctx.moveTo(x, yb);
    ctx.lineTo(x, yb - h);
    ctx.stroke();
    glowAt(ctx, x, yb - h, 22 * k, '#ffd890', 0.5);
    ctx.fillStyle = '#fff2c8';
    ctx.beginPath();
    ctx.arc(x, yb - h, 3.2 * k, 0, TAU);
    ctx.fill();
  }
}

/** The hotel's facade: dressed stone, columns either side of the door, tall lit windows, the entrance arch with the
 *  lobby glowing gold through it, the red awning over the door. */
function facade(ctx: Ctx, r: R): void {
  // the stone, warm where the lobby's light falls on it
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(206, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, FOOT_Y);
  ctx.lineTo(206, FOOT_Y);
  ctx.closePath();
  ctx.clip();
  surface(ctx, r, { x: 200, y: 0, w: W - 200, h: FOOT_Y }, '#6a5a6a', { vary: 0.5, mottle: 0.45, strokes: 0.4, seed: 4 });
  const fbox = { x: 206, y: 0, w: W - 206, h: FOOT_Y };
  texture(ctx, 'stone', (c) => c.fillRect(fbox.x, fbox.y, fbox.w, fbox.h), fbox, { scale: 70, alpha: 0.5 });
  bump(ctx, 'stone', (c) => c.fillRect(fbox.x, fbox.y, fbox.w, fbox.h), fbox, { scale: 70, alpha: 0.35, light: [-0.3, -1] });
  // courses of stone
  ctx.strokeStyle = rgba('#2a2030', 0.35);
  ctx.lineWidth = 0.8;
  for (let y = 14; y < FOOT_Y; y += 16) {
    ctx.beginPath();
    ctx.moveTo(206, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    for (let x = 206 + ((y / 16) % 2) * 20; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 16);
      ctx.stroke();
    }
  }
  glowAt(ctx, DOOR.x, 150, 220, '#ffb860', 0.35);
  // tall windows, lit
  for (const wx of [452, 512]) {
    for (const wy of [20, 120]) {
      ctx.fillStyle = '#2a1a1a';
      ctx.fillRect(wx - 18, wy - 2, 36, 82);
      const g = ctx.createLinearGradient(0, wy, 0, wy + 78);
      g.addColorStop(0, '#ffd890');
      g.addColorStop(1, '#e08a48');
      ctx.fillStyle = g;
      ctx.fillRect(wx - 16, wy, 32, 78);
      ctx.fillStyle = rgba('#5a2a1a', 0.7);
      ctx.fillRect(wx - 1, wy, 2, 78);
      ctx.fillRect(wx - 16, wy + 36, 32, 2);
      // a curtain's edge, the light's pool on the sill
      ctx.fillStyle = rgba('#a83a2a', 0.8);
      ctx.fillRect(wx - 16, wy, 7, 78);
      ctx.fillStyle = rgba('#fff0c0', 0.5);
      ctx.fillRect(wx - 20, wy + 80, 40, 3);
    }
  }
  ctx.restore();
  // the entrance: an arch, the lobby inside it
  const ax0 = DOOR.x - 108;
  const ax1 = DOOR.x + 108;
  const arch = new Path2D();
  arch.moveTo(ax0, FOOT_Y);
  arch.lineTo(ax0, 66);
  arch.quadraticCurveTo(ax0, 26, DOOR.x, 24);
  arch.quadraticCurveTo(ax1, 26, ax1, 66);
  arch.lineTo(ax1, FOOT_Y);
  arch.closePath();
  ctx.save();
  ctx.clip(arch);
  const lg = ctx.createLinearGradient(0, 24, 0, FOOT_Y);
  lg.addColorStop(0, '#8a4a28');
  lg.addColorStop(0.5, '#e8a058');
  lg.addColorStop(1, '#ffd48a');
  ctx.fillStyle = lg;
  ctx.fillRect(ax0, 20, ax1 - ax0, FOOT_Y);
  // the lobby beyond: a marble floor going back, a far reception desk, a chandelier's blaze
  ctx.fillStyle = rgba('#fff0c8', 0.45);
  ctx.beginPath();
  ctx.moveTo(ax0, FOOT_Y);
  ctx.lineTo(DOOR.x - 40, 176);
  ctx.lineTo(DOOR.x + 40, 176);
  ctx.lineTo(ax1, FOOT_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#8a4a24', 0.5);
  ctx.fillRect(DOOR.x - 46, 150, 92, 26);
  ctx.fillStyle = rgba('#c8843a', 0.9);
  ctx.fillRect(DOOR.x - 46, 148, 92, 4);
  // potted palms either side of the desk, soft in the glow
  softly(ctx, { x: ax0, y: 60, w: ax1 - ax0, h: 140 }, (s2) => {
    for (const px of [DOOR.x - 74, DOOR.x + 74]) {
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.4;
        s2.strokeStyle = rgba('#4a3a14', 0.55);
        s2.lineWidth = 5;
        s2.beginPath();
        s2.moveTo(px, 168);
        s2.quadraticCurveTo(px + Math.cos(a) * 20, 168 + Math.sin(a) * 40, px + Math.cos(a) * 34, 160 + Math.sin(a) * 34);
        s2.stroke();
      }
    }
  }, 0.5);
  glowAt(ctx, DOOR.x, 58, 70, '#fff6d8', 0.75);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.beginPath();
    ctx.arc(DOOR.x + Math.cos(a) * 18, 56 + Math.sin(a) * 5, 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the arch's dressed surround and its keystone
  ctx.strokeStyle = '#8a7888';
  ctx.lineWidth = 9;
  ctx.stroke(arch);
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = CARD_LINE;
  ctx.stroke(arch);
  // columns either side
  for (const cx of [DOOR.x - 132, DOOR.x + 132]) {
    const g = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
    g.addColorStop(0, '#5a4a5a');
    g.addColorStop(0.35, '#d8c0b0');
    g.addColorStop(0.6, '#a08a90');
    g.addColorStop(1, '#3a2e3e');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 12, 10, 24, FOOT_Y - 10);
    ctx.strokeStyle = rgba(INK, 0.35);
    ctx.lineWidth = 0.8;
    for (let k = -8; k <= 8; k += 4) {
      ctx.beginPath();
      ctx.moveTo(cx + k, 14);
      ctx.lineTo(cx + k, FOOT_Y - 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#b8a0a0';
    ctx.fillRect(cx - 16, FOOT_Y - 10, 32, 10);
    ctx.fillRect(cx - 16, 6, 32, 8);
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.lineWidth = CARD_LINE * 0.8;
    ctx.strokeRect(cx - 12, 10, 24, FOOT_Y - 10);
  }
}

/** The red awning over the door: a scalloped valance, its stripes catching the lobby's light from under. */
function awning(ctx: Ctx): void {
  const x0 = DOOR.x - 120;
  const x1 = DOOR.x + 120;
  const y0 = 8;
  const y1 = 46;
  ctx.fillStyle = '#6a1018';
  ctx.beginPath();
  ctx.moveTo(x0 + 14, y0);
  ctx.lineTo(x1 - 14, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x0, y1);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = lerp(x0 + 14, x1 - 14, i / 12);
    const b = lerp(x0, x1, i / 12);
    const a2 = lerp(x0 + 14, x1 - 14, (i + 0.5) / 12);
    const b2 = lerp(x0, x1, (i + 0.5) / 12);
    ctx.fillStyle = i % 2 ? '#c8283a' : '#e8e0d0';
    ctx.beginPath();
    ctx.moveTo(a, y0);
    ctx.lineTo(a2, y0);
    ctx.lineTo(b2, y1);
    ctx.lineTo(b, y1);
    ctx.closePath();
    ctx.fill();
  }
  const sh = ctx.createLinearGradient(0, y0, 0, y1);
  sh.addColorStop(0, rgba('#2a0a10', 0.4));
  sh.addColorStop(1, rgba('#2a0a10', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // the valance's scallops, lit from below by the lobby
  for (let i = 0; i < 12; i++) {
    const cx = lerp(x0, x1, (i + 0.5) / 12);
    ctx.fillStyle = i % 2 ? '#b8202e' : '#e0d6c4';
    ctx.beginPath();
    ctx.arc(cx, y1, 10, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffd890', 0.6);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, y1, 9, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.beginPath();
  ctx.moveTo(x0 + 14, y0);
  ctx.lineTo(x1 - 14, y0);
  ctx.lineTo(x1, y1);
  ctx.moveTo(x0 + 14, y0);
  ctx.lineTo(x0, y1);
  ctx.stroke();
  ctx.fillStyle = '#ffe2a0';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = rgba('#3a0a10', 0.5);
  ctx.fillText('GRAND HOTEL', DOOR.x + 1, y0 + 24);
  ctx.fillStyle = '#ffe2a0';
  ctx.fillText('GRAND HOTEL', DOOR.x, y0 + 23);
}

/** The wet pavement: flags in perspective going dark towards us, the lobby's and the lamps' light lying in it, the
 *  luggage trolley and knocked-over suitcases. */
function pavement(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, FOOT_Y, 0, H);
  g.addColorStop(0, '#5a4650');
  g.addColorStop(1, '#1e1620');
  ctx.fillStyle = g;
  ctx.fillRect(0, FOOT_Y, W, H - FOOT_Y);
  surface(ctx, r, { x: 0, y: FOOT_Y, w: W, h: H - FOOT_Y }, '#3a2e3a', { over: true, vary: 0.4, mottle: 0.4, strokes: 0.2, seed: 8 });
  // the flags' joints in perspective
  ctx.strokeStyle = rgba('#120c14', 0.5);
  ctx.lineWidth = 0.8;
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(DOOR.x + i * 30, FOOT_Y);
    ctx.lineTo(DOOR.x + i * 70, H);
    ctx.stroke();
  }
  for (const y of [232, 244, 260, 282]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // the lit entrance mirrored in the wet flags, broken up: the arch's glow and the columns' dark bars upside down
  softly(ctx, { x: 150, y: FOOT_Y, w: 300, h: H - FOOT_Y }, (s) => {
    const mg = s.createLinearGradient(0, FOOT_Y, 0, H);
    mg.addColorStop(0, rgba('#ffd890', 0.75));
    mg.addColorStop(1, rgba('#ffb060', 0));
    s.fillStyle = mg;
    s.fillRect(DOOR.x - 100, FOOT_Y, 200, H - FOOT_Y);
    s.fillStyle = rgba('#20141e', 0.6);
    for (const cx of [DOOR.x - 132, DOOR.x + 132]) s.fillRect(cx - 12, FOOT_Y, 24, 60);
  }, 0.33, 'source-over');
  for (const lx of [74, 120, 150]) {
    const g2 = ctx.createLinearGradient(0, FOOT_Y, 0, H);
    g2.addColorStop(0, rgba('#ffd890', 0.45));
    g2.addColorStop(1, rgba('#ffd890', 0));
    ctx.fillStyle = g2;
    ctx.fillRect(lx - 1.5, FOOT_Y + 2, 3, H - FOOT_Y);
  }
  // the lobby's light lying in the wet, broken into streaks
  softly(ctx, { x: 120, y: FOOT_Y, w: 360, h: H - FOOT_Y }, (s) => {
    const rg = s.createRadialGradient(DOOR.x, FOOT_Y, 10, DOOR.x, FOOT_Y + 20, 170);
    rg.addColorStop(0, rgba('#ffc878', 0.7));
    rg.addColorStop(1, rgba('#ffc878', 0));
    s.fillStyle = rg;
    s.fillRect(120, FOOT_Y, 360, H - FOOT_Y);
  }, 0.25, 'lighter');
  for (let i = 0; i < 60; i++) {
    const x = DOOR.x + (r() - 0.5) * 230;
    const y = FOOT_Y + 3 + r() * (H - FOOT_Y - 6);
    ctx.fillStyle = rgba('#ffe2a8', 0.12 + r() * 0.3);
    ctx.fillRect(x, y, 0.9, 4 + r() * 12);
  }
  // the kerb at the left, the road beyond
  ctx.fillStyle = '#7a6a72';
  ctx.beginPath();
  ctx.moveTo(-10, 246);
  ctx.lineTo(206, FOOT_Y);
  ctx.lineTo(206, FOOT_Y + 3);
  ctx.lineTo(-10, 252);
  ctx.closePath();
  ctx.fill();
  // the brass luggage trolley at the right, suitcases strewn
  const tx = 512;
  const ty = 262;
  ctx.strokeStyle = '#c89a48';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx - 30, ty);
  ctx.lineTo(tx - 30, ty - 70);
  ctx.quadraticCurveTo(tx, ty - 92, tx + 30, ty - 70);
  ctx.lineTo(tx + 30, ty);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0c0', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tx - 31, ty - 4);
  ctx.lineTo(tx - 31, ty - 68);
  ctx.stroke();
  ctx.fillStyle = '#6a1a20';
  ctx.fillRect(tx - 34, ty - 2, 68, 6);
  suitcase(ctx, tx - 4, ty - 4, 46, 30, '#2a5a6a', 0);
  suitcase(ctx, tx + 2, ty - 34, 36, 26, '#a86a2a', 0);
  suitcase(ctx, 250, 278, 40, 24, '#7a2a3a', -0.25);
  suitcase(ctx, 30, 288, 52, 30, '#3a4a2a', 0.18);
  // a hatbox rolled away
  ctx.fillStyle = '#e8d8c0';
  ctx.beginPath();
  ctx.ellipse(350, 288, 14, 10, 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = '#c83a4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(350, 288, 14, 3, 0.3, 0, TAU);
  ctx.stroke();
}

function suitcase(ctx: Ctx, x: number, y: number, sw: number, sh: number, col: string, rot: number): void {
  groundShadow(ctx, x + 4, y + 2, sw * 0.6, 5, 0.5, '#0a0610');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(-sw / 2, -sh, sw / 2, 0);
  g.addColorStop(0, shade(col, 0.3));
  g.addColorStop(1, shade(col, -0.35));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-sw / 2, -sh, sw, sh, 4);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.stroke();
  ctx.fillStyle = rgba('#d8b060', 0.9);
  ctx.fillRect(-sw / 2 + 5, -sh, 3, sh);
  ctx.fillRect(sw / 2 - 8, -sh, 3, sh);
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, -sh);
  ctx.quadraticCurveTo(0, -sh - 7, 7, -sh);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe8c0', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-sw / 2 + 2, -sh + 2);
  ctx.lineTo(sw / 2 - 2, -sh + 2);
  ctx.stroke();
  ctx.restore();
}

// ——— the door ———

/** How deep the drum's cap and floor ellipses are (the door seen from a little above). */
const RY = 20;

/** The box the drum's front is painted in. */
const FR = { x: DOOR.x - DOOR.r - 14, y: DOOR.top - 40, w: DOOR.r * 2 + 28, h: DOOR.bot - DOOR.top + 60 };

/** The drum's fixed parts drawn over the wings: the canopy's brass-banded cap, the curved glass sides with their
 *  mullions, the floor ring. Painted once. */
function drumFront(): HTMLCanvasElement {
  const [c, x] = makeCanvas(FR.w, FR.h);
  x.translate(-FR.x, -FR.y);
  const { x: cx, r: R0, top, bot } = DOOR;
  // the curved side panels (glass held in brass, the lobby through them)
  for (const s of [-1, 1]) {
    const xa = cx + s * R0;
    const xb = cx + s * R0 * 0.62;
    const g = x.createLinearGradient(xa, 0, xb, 0);
    g.addColorStop(0, rgba('#ffd890', 0.35));
    g.addColorStop(1, rgba('#fff4d8', 0.12));
    x.fillStyle = g;
    x.fillRect(Math.min(xa, xb), top, Math.abs(xa - xb), bot - top);
    x.strokeStyle = '#c8963e';
    x.lineWidth = 3.4;
    for (const xx of [xa, (xa + xb) / 2, xb]) {
      x.beginPath();
      x.moveTo(xx, top);
      x.lineTo(xx, bot);
      x.stroke();
    }
    x.strokeStyle = rgba('#fff2c0', 0.8);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(xa + s * -1, top);
    x.lineTo(xa + s * -1, bot);
    x.stroke();
    // a streak of reflection down the curve
    x.fillStyle = rgba('#ffffff', 0.25);
    x.fillRect((xa + xb) / 2 + s * 4, top + 10, 2.4, bot - top - 20);
  }
  // the canopy: a brass-banded drum cap, its underside lit from inside
  x.fillStyle = '#3a2418';
  x.beginPath();
  x.ellipse(cx, top, R0 + 8, RY, 0, 0, TAU);
  x.fill();
  const cg = x.createLinearGradient(cx - R0, 0, cx + R0, 0);
  cg.addColorStop(0, '#6a3e18');
  cg.addColorStop(0.3, '#f0cc80');
  cg.addColorStop(0.45, '#c08838');
  cg.addColorStop(1, '#4a2a10');
  x.fillStyle = cg;
  x.fillRect(cx - R0 - 8, top - 16, (R0 + 8) * 2, 16);
  x.beginPath();
  x.ellipse(cx, top - 16, R0 + 8, RY - 2, 0, 0, TAU);
  x.fillStyle = '#d8a850';
  x.fill();
  x.beginPath();
  x.ellipse(cx, top, R0 + 8, RY, 0, 0, Math.PI);
  x.fillStyle = cg;
  x.fill();
  x.strokeStyle = rgba(INK, 0.8);
  x.lineWidth = CARD_LINE;
  x.beginPath();
  x.ellipse(cx, top - 16, R0 + 8, RY - 2, 0, 0, TAU);
  x.moveTo(cx - R0 - 8, top - 16);
  x.lineTo(cx - R0 - 8, top);
  x.moveTo(cx + R0 + 8, top - 16);
  x.lineTo(cx + R0 + 8, top);
  x.stroke();
  x.beginPath();
  x.ellipse(cx, top, R0 + 8, RY, 0, 0, Math.PI);
  x.stroke();
  x.strokeStyle = rgba('#fff2c0', 0.8);
  x.lineWidth = 1.4;
  x.beginPath();
  x.ellipse(cx, top - 8, R0 + 8, RY - 1, 0, Math.PI * 0.15, Math.PI * 0.6);
  x.stroke();
  // the floor ring
  x.strokeStyle = '#c8963e';
  x.lineWidth = 4;
  x.beginPath();
  x.ellipse(cx, bot, R0 + 4, RY, 0, 0, Math.PI);
  x.stroke();
  x.strokeStyle = rgba(INK, 0.8);
  x.lineWidth = CARD_LINE * 0.8;
  x.beginPath();
  x.ellipse(cx, bot + 2, R0 + 6, RY + 1, 0, 0, Math.PI);
  x.stroke();
  return c;
}

/** The wings at the door's turn `a`: four glass leaves in brass frames round the post, drawn back to front; fast, each
 *  is smeared into a fan of faint copies behind it. */
function wings(ctx: Ctx, a: number, spin: number): void {
  const { x: cx, r: R0, top, bot } = DOOR;
  const blur = sat((spin - 2) / 10);
  const copies = 1 + Math.round(blur * 3);
  const list: { ph: number; z: number; al: number }[] = [];
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < copies; k++) {
      const ph = a + (i * Math.PI) / 2 - k * 0.18 * blur * 3;
      list.push({ ph, z: Math.sin(ph), al: (k ? 0.5 / copies : 1) * (1 - blur * 0.55) + (k ? 0 : blur * 0.1) });
    }
  }
  list.sort((p, q) => p.z - q.z);
  // the drum's floor: a disc of polished marble seen from a little above, the lobby's light in it
  const fg = ctx.createRadialGradient(cx - 20, bot - 4, 4, cx, bot, R0);
  fg.addColorStop(0, '#fff0d0');
  fg.addColorStop(1, '#c89a6a');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(cx, bot, R0, RY, 0, 0, TAU);
  ctx.fill();
  for (const { ph, z, al } of list) {
    const c = Math.cos(ph);
    const ex = cx + c * R0 * 0.97;
    // (the drum seen from a little above: each leaf's top and foot run out along the cap's and the floor's ellipses)
    const ty = top + 2 + z * RY * 0.97;
    const by = bot + z * RY * 0.97;
    // (the glass: a warm sheen, stronger on the leaves nearer us; one flat fill a leaf, cheap with the blur's copies)
    ctx.fillStyle = `rgba(255, 228, 168, ${((0.22 + 0.12 * z) * al).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(cx, top + 2);
    ctx.lineTo(ex, ty);
    ctx.lineTo(ex, by);
    ctx.lineTo(cx, bot);
    ctx.closePath();
    ctx.fill();
    const dy = (by - bot) * 0.5;
    ctx.strokeStyle = rgba('#d8a448', al);
    ctx.lineWidth = 3;
    ctx.stroke();
    // a push bar across it, a glint down its edge
    ctx.strokeStyle = rgba('#f0c870', al);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lerp(cx, ex, 0.2), 150 + dy * 0.5);
    ctx.lineTo(lerp(cx, ex, 0.85), 150 + dy * 0.6);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', al * 0.5 * (0.5 + 0.5 * z));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ex - Math.sign(ex - cx) * 2, top + 8);
    ctx.lineTo(ex - Math.sign(ex - cx) * 2, bot - 6 + dy);
    ctx.stroke();
  }
  // the post
  const pg = ctx.createLinearGradient(cx - 4, 0, cx + 4, 0);
  pg.addColorStop(0, '#6a4420');
  pg.addColorStop(0.4, '#ffe0a0');
  pg.addColorStop(1, '#8a5a28');
  ctx.fillStyle = pg;
  ctx.fillRect(cx - 4, top, 8, bot - top);
  // at the whirl's height the leaves are one bright smear: a fan of light across the drum's mouth
  if (blur > 0.3) {
    const fa = (blur - 0.3) / 0.7;
    const sg = ctx.createLinearGradient(cx - R0, 0, cx + R0, 0);
    sg.addColorStop(0, rgba('#fff4d8', 0));
    sg.addColorStop(0.5, rgba('#fff4d8', 0.35 * fa));
    sg.addColorStop(1, rgba('#fff4d8', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(cx - R0, top, R0 * 2, bot - top);
    // gusts thrown out of the door's mouth, curling away either side
    ctx.strokeStyle = rgba('#fff8ea', 0.55 * fa);
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1;
      const y = top + 30 + (i >> 1) * 30;
      const ph = ((a * 0.25 + i * 0.37) % 1);
      const x0 = cx + s * R0 * 0.6;
      ctx.beginPath();
      ctx.moveTo(x0 + s * ph * 60, y + ph * 10);
      ctx.quadraticCurveTo(x0 + s * (ph * 60 + 40), y + ph * 10 - 8, x0 + s * (ph * 60 + 80), y + ph * 22);
      ctx.stroke();
    }
  }
  // the whirl itself: streaks of air round the drum, stronger as it spins
  if (blur > 0.05) {
    ctx.strokeStyle = rgba('#fff6e0', 0.35 * blur);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const y = top + 16 + i * 24;
      const o = (a * 0.7 + i) % TAU;
      ctx.beginPath();
      ctx.ellipse(cx, y, R0 + 10, 9, 0, o, o + 1.6);
      ctx.stroke();
    }
  }
}

// ——— the feet ———

const KEY: FootLight = {
  key: { from: [-0.6, -0.7], lit: '#ffe8c8', shade: '#5a4470' },
  wash: '#f2e4ec',
  bounce: { col: '#ffb868', a: 0.35 },
  rims: [{ from: [0.2, -1], col: '#ffd890', a: 0.8, w: 3 }],
  fade: [318, 282],
};

interface Parts {
  thrown: LitFoot[];
  rest: LitFoot[];
  front: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const thrown: LitFoot[] = [];
  const rest: LitFoot[] = [];
  for (const f of FEET) {
    thrown.push(yield* litFootSteps(f.id, STANCES.thrown.pose, f.w, { leg: 50, light: KEY }));
    yield;
    rest.push(yield* litFootSteps(f.id, STANCES.rest.pose, f.w, { leg: 50, light: KEY }));
    yield;
  }
  const front = drumFront();
  return (partsC.v = { thrown, rest, front });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** A foot's place at t: inside (hidden), flying out of the door, sprawled, getting up, shuffling back in. */
function footAt(i: number, t: number): { x: number; y: number; s: number; tilt: number; al: number; thrown: boolean; sy: number; z: number } | null {
  const f = FEET[i];
  const t0 = f.out;
  const k = (t - t0) / FLY;
  const back0 = 4.7 + i * 0.22;
  const back1 = back0 + 1.9;
  if (t < t0 || t > back1) return null;
  // (where it comes out: its place in the door as it's flung)
  const [ox, oy, s0] = insideAt(i, t0);
  if (k <= 1) {
    // flying out at us in an arc, turning over
    const e = k;
    const x = lerp(ox, f.x, e);
    const y = lerp(oy, f.y, e) - Math.sin(e * Math.PI) * 70;
    // (out of the whirl's blur into full view, the tumble winding up from its upright ride)
    const spin = sstep(0, 0.15, e);
    return { x, y, s: lerp(s0, 1, e * e), tilt: f.tilt * e - Math.sign(f.tilt) * (1 - e) * Math.PI * 1.5 * spin, al: lerp(0.45, 1, sstep(0, 0.25, e)), thrown: true, sy: 1, z: e };
  }
  const land = t - (t0 + FLY);
  if (t < back0) {
    // sprawled where it landed, squashed by the landing, wobbling dizzy
    const sq = Math.exp(-land * 7) * Math.sin(Math.min(1, land / 0.08) * Math.PI * 0.5);
    const wob = Math.sin(t * w(9)) * 0.04 * (1 - sstep(back0 - 0.6, back0, t));
    return { x: f.x, y: f.y, s: 1, tilt: f.tilt + wob, al: 1, thrown: true, sy: 1 - sq * 0.25, z: 1 };
  }
  // up, and hopping back to the door, smaller as it goes in, into its place in the turning door
  const e = sstep(back0, back1, t);
  const [ix, iy, is] = insideAt(i, back1);
  const hop = Math.abs(Math.sin((t - back0) * Math.PI * 3.2)) * 14 * (1 - e);
  return { x: lerp(f.x, ix, e), y: lerp(f.y, iy, e) - hop, s: lerp(1, is, e), tilt: lerp(f.tilt, 0, sstep(0, 0.25, e)), al: 1, thrown: false, sy: 1, z: 1 - e };
}

/** A foot's place riding round inside the door (its compartment's middle at the door's turn): x, y (its sole), scale. */
function insideAt(i: number, t: number): [number, number, number] {
  const ph = doorAng(t) + (i * Math.PI) / 2 + Math.PI / 4;
  const z = Math.sin(ph);
  return [DOOR.x + Math.cos(ph) * DOOR.r * 0.5, DOOR.bot - 2 + z * RY * 0.5, 0.6 + 0.08 * z];
}

/** The feet riding round in the door, behind its glass (the ones not out on the pavement), back to front. */
function riders(ctx: Ctx, P: Parts, t: number): void {
  const list: { i: number; x: number; y: number; s: number }[] = [];
  for (let i = 0; i < FEET.length; i++) {
    if (footAt(i, t)) continue;
    const [x, y, s] = insideAt(i, t);
    list.push({ i, x, y, s });
  }
  list.sort((p, q) => p.y - q.y);
  for (const o of list) {
    const ft = FEET[o.i];
    // (blurred into the whirl when it's fast)
    const bl = sat((speed(t) - 3) / 9);
    ctx.globalAlpha = (1 - bl * 0.45) * 0.85;
    drawLitFoot(ctx, P.rest[o.i], { tilt: 0, lift: 0, sx: 1, sy: 1 }, o.x, o.y, ft.w * o.s, ft.w);
    ctx.globalAlpha = 1;
  }
  // (behind the glass: its warm tint and sheen over them)
  ctx.fillStyle = rgba('#ffd890', 0.16);
  ctx.fillRect(DOOR.x - DOOR.r, DOOR.top, DOOR.r * 2, DOOR.bot - DOOR.top);
}

/** The splash where a foot lands on the wet flags: drops thrown up and out, a ring spreading. */
function splash(ctx: Ctx, t: number, i: number): void {
  const ft = FEET[i];
  const k = t - (ft.out + FLY);
  if (k < 0 || k > 0.7) return;
  const a = 1 - k / 0.7;
  ctx.strokeStyle = rgba('#fff4dc', 0.9 * a);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(ft.x, ft.y + 2, 30 + k * 90, 5 + k * 12, 0, 0, TAU);
  ctx.stroke();
  for (let j = 0; j < 10; j++) {
    const h = hash(i * 17 + j);
    const ang = Math.PI + h * Math.PI;
    const v = 60 + hash(j * 5 + i) * 90;
    const x = ft.x + Math.cos(ang) * v * k * 1.3;
    const y = ft.y + Math.sin(ang) * v * k + 260 * k * k;
    ctx.fillStyle = rgba('#fff2d8', 0.8 * a);
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, TAU);
    ctx.fill();
  }
}

function feet(ctx: Ctx, P: Parts, t: number, behind: boolean): void {
  const order = FEET.map((_, i) => ({ i, f: footAt(i, t) })).filter((o) => o.f && (o.f.z < 0.35) === behind);
  order.sort((p, q) => p.f!.y - q.f!.y);
  for (const { i, f } of order) {
    if (!f || f.al <= 0) continue;
    const ft = FEET[i];
    const img = f.thrown ? P.thrown[i] : P.rest[i];
    const wd = ft.w * f.s;
    if (f.z > 0.3) groundShadow(ctx, f.x + 4, ft.y + 1, wd * 0.38 * sat(1 - (ft.y - f.y) / 90), 4.5, 0.9 * f.al, '#040208');
    if (f.z > 0.6) {
      // (its reflection in the wet flags, upside down, faint)
      ctx.save();
      ctx.globalAlpha = 0.16 * f.al * sat(1 - (ft.y - f.y) / 40);
      ctx.translate(0, ft.y * 2 + 4);
      ctx.scale(1, -0.55);
      drawLitFoot(ctx, img, { tilt: -f.tilt * 0.5, lift: 0, sx: 1, sy: f.sy }, f.x, ft.y, wd, ft.w);
      ctx.restore();
    }
    ctx.globalAlpha = f.al;
    drawLitFoot(ctx, img, { tilt: f.tilt, lift: 0, sx: 1, sy: f.sy }, f.x, f.y, wd, ft.w);
    ctx.globalAlpha = 1;
    splash(ctx, t, i);
  }
}

/** The lamps' and the lobby's living light: the chandelier's shimmer, a lamp's flicker, a drip glinting from the awning. */
function lights(ctx: Ctx, t: number): void {
  glowFast(ctx, DOOR.x, 58, 60, '#fff2c8', 0.18 + 0.06 * Math.sin(t * w(5)));
  for (let i = 0; i < 5; i++) {
    const x = DOOR.x - 110 + i * 55 + hash(i) * 10;
    const ph = ((t * 0.5 + hash(i + 9)) % 1);
    const y = 56 + ph * (FOOT_Y - 56);
    const al = sat(ph * 8) * (1 - sstep(0.85, 1, ph));
    ctx.fillStyle = rgba('#fff0c8', 0.6 * al);
    ctx.fillRect(x, y, 1, 4);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const a = doorAng(t);
  lights(ctx, t);
  riders(ctx, P, t);
  feet(ctx, P, t, true);
  wings(ctx, a, speed(t));
  ctx.drawImage(P.front, FR.x, FR.y);
  feet(ctx, P, t, false);
}

export const TORNADO_CARD: CardSceneSpec = {
  id: 'tornado',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 190, r: 108 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', box: { x: 0, y: 0, w: 220, h: FOOT_Y + 10 }, draw: (ctx, r) => {
      sky(ctx, r);
      avenue(ctx, r);
    } },
    { id: 'facade', draw: (ctx, r) => {
      facade(ctx, r);
      awning(ctx);
    } },
    { id: 'pavement', box: { x: 0, y: FOOT_Y - 10, w: W, h: H - FOOT_Y + 10 }, draw: (ctx, r) => pavement(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e8', 0.04, { warm: '#ffc080', cool: '#6a5ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.45, '#0a0610', 0.5),
};

registerCardScene(TORNADO_CARD, (k) => {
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
