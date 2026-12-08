// Bosses in the style kit (batch C), part 1: the five classic bosses (src/data/feet.ts).
// - BIGFOOT: a shaggy brown paw of a foot, matted fur with burrs and a twig in it, leathery muddy toes and ivory
//   claws. In play its big side locks sway, loose hairs and dust drift off it, and every stomp throws dirt.
// - KING HONK: a colossal patent-leather clown shoe, neon-green laces, a polka-dot bow with a little gold crown.
//   In play it squashes and springs like rubber, the bow bobs and every landing pops confetti.
// - T-REX TOES: three great scaly toes with banded scutes, bony osteoderms down the back and hooked black claws
//   that flex before it strikes. In play the ground shakes up dust and grit.
// - THE COLOSSUS: a towering hollow iron boot: one smooth riveted iron shell in three lapped lames over a dark hollow
//   lit red by the furnace in its toe, a furnace door with a smouldering slit across the toe cap and a hobnailed welt
//   sole (the lames and the door are live parts in play: the front folds up to fire, and the shell sheds phase by phase).
// - GHOST OF FEET PAST: a translucent, glowing spectral foot in a shackle with a broken chain, faces of feet past
//   drifting inside it. In play ectoplasm streams off it, cold mist pours off its toes and will-o'-wisps circle.
// Every boss overheats in its later phases (the heat layer: hot glow from the sole up, plus steam in play).

import type { FootArt } from '../../data/feet';
import { CX } from '../../art/feetCommon';
import { type StyleToe, onToe, poseToes, restToes } from '../../art/style/anatomy';
import { bareOutline, paintBare } from '../../art/style/bare';
import { LIGHT, type PathFn, type Pose, ao, crease, glint, inkOf, softFill, softStroke, spec, texture } from '../../art/style/kit';
import { Sil, lobe } from '../../art/style/sil';
import { type PartDef, registerStyle } from '../../art/style/registry';
import { blotches, clawPath, contact, eyelet, laceRun, paintClaw, rivet, stitches } from '../../art/style/details';
import { LX, LY, clip, fill, furCoat, glowDot, glowFinish, goldRamp, heatLayer, lightAll, lin, rad, streak } from '../../art/style/kit-bosses';
import { lockPath } from './pilot-fur';
import { type Ctx, hashStr, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { COLOSSUS_SLIT } from '../../core/bosses/colossusShape';

type Opts = { live: boolean; emissive?: boolean; heat?: boolean };

/** A lock of fur as a live sway part: root (x, y), angle, length, width, bend. */
export type Lock = [number, number, number, number, number, number];

/** Paint a lock of fur (strands running out along it). */
export function paintLock(g: Ctx, r: () => number, [x, y, a, l, w, b]: Lock, fur: string): void {
  const path = lockPath(x, y, a, l, w, b);
  clip(g, path, () => {
    g.fillStyle = lin(g, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, [
      [0, shade(fur, -0.35)],
      [1, shade(fur, 0.05)],
    ]);
    g.fillRect(x - l - w, y - l - w, (l + w) * 2, (l + w) * 2);
    g.lineCap = 'round';
    for (let i = 0; i < 80; i++) {
      const u = (r() - 0.5) * w * 0.8;
      const sx = x + Math.cos(a + Math.PI / 2) * u;
      const sy = y + Math.sin(a + Math.PI / 2) * u;
      const ll = l * (0.6 + r() * 0.45);
      const aa = a + b * 0.6 + (r() - 0.5) * 0.25;
      const t = r();
      g.strokeStyle = rgba(t < 0.3 ? shade(fur, -0.55) : t < 0.8 ? fur : shade(fur, 0.45), 0.4 + r() * 0.5);
      g.lineWidth = 1 + r() * 1.5;
      g.beginPath();
      g.moveTo(sx, sy);
      g.quadraticCurveTo(sx + Math.cos(a) * ll * 0.5, sy + Math.sin(a) * ll * 0.5, sx + Math.cos(aa) * ll, sy + Math.sin(aa) * ll);
      g.stroke();
    }
  });
}

/** A lock of fur as a live part, swinging from its root. */
export function lockPart(lk: Lock, fur: (art: FootArt) => string, ink: (art: FootArt) => string, seed: string): PartDef {
  const [x, y, a, l, w] = lk;
  const ex = x + Math.cos(a) * l;
  const ey = y + Math.sin(a) * l;
  const pad = w + 12;
  const bx = Math.min(x, ex) - pad;
  const by = Math.min(y, ey) - pad;
  const box = { x: bx, y: by, w: Math.abs(ex - x) + pad * 2, h: Math.abs(ey - y) + pad * 2 };
  return {
    box,
    frames: 1,
    pivot: [x, y],
    draw: (g, art) => {
      const s = new Sil(g, [lockPath(...lk)], box);
      paintLock(s.g, rng(hashStr(seed)), lk, fur(art));
      s.edge(rgba('#06060e', 0.35), 8, LX * 5, LY * 5);
      s.edge(rgba(LIGHT.rim, 0.5), 2.5, LX * 3, LY * 3);
      s.finish(ink(art), { inner: 0.3 });
      // melt the root into the body under it
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = rad(g, x, y, 0, x, y, w * 0.75, [
        [0, 'rgba(0,0,0,0.9)'],
        [1, 'rgba(0,0,0,0)'],
      ]);
      g.fillRect(x - w, y - w, w * 2, w * 2);
      g.restore();
    },
  };
}

const ellipsePath = (x: number, y: number, rx: number, ry: number, rot = 0): PathFn => (c) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
};
const toePath = (t: StyleToe): PathFn => ellipsePath(t.cx, t.cy, t.rx, t.ry, t.rot);

// ════════════════════════════ BIGFOOT ════════════════════════════

export const BIG_LOCKS: Lock[] = [
  [CX - 62, 34, Math.PI * 0.82, 52, 34, -0.45],
  [CX - 98, 128, Math.PI * 0.74, 56, 36, -0.4],
  [CX + 66, 38, Math.PI * 0.18, 52, 34, 0.45],
  [CX + 106, 134, Math.PI * 0.26, 56, 36, 0.4],
];

const bigToes = (p: Pose) => poseToes(restToes({ toe: 1.12, toeLen: 0.8, ball: 1.06 }), p);

const bigBody: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 58, -6);
  c.bezierCurveTo(CX - 62, 40, CX - 104, 80, CX - 106, 150);
  c.bezierCurveTo(CX - 107, 188, CX - 94, 204, CX - 72, 214);
  c.lineTo(CX + 74, 218);
  c.bezierCurveTo(CX + 98, 204, CX + 112, 188, CX + 110, 150);
  c.bezierCurveTo(CX + 108, 80, CX + 64, 40, CX + 60, -6);
  c.closePath();
};

function bigFringe(): { path: PathFn; x: number; y: number; ang: number; len: number }[] {
  const r = rng(hashStr('bigfoot-fringe'));
  const out: { path: PathFn; x: number; y: number; ang: number; len: number }[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const y = 4 + t * 200;
      const hw = 60 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * 46 + (s > 0 ? 4 : 0);
      const ang = Math.PI / 2 - s * (0.95 - t * 0.4) + (r() - 0.5) * 0.3;
      const len = 18 + r() * 16;
      const x = CX + s * (hw - 6);
      out.push({ path: lockPath(x, y, ang, len, 16 + r() * 8, s * (0.25 + r() * 0.25), 2 + (r() < 0.4 ? 1 : 0)), x, y, ang, len });
    }
  }
  return out;
}

function bigClaws(toes: StyleToe[], p: Pose) {
  const c = Math.max(0, p.curl);
  return toes.map((t, i) => {
    const [x, y] = onToe(t, Math.PI / 2);
    const big = i === 4;
    return { x, y: y - t.ry * 0.32, ang: Math.PI / 2 - t.rot * 1.2 + (i - 2) * 0.06, len: (big ? 50 : 40 - (i === 0 ? 6 : 0)) * (1 + c * 0.25), w: big ? 25 : 19, hook: (i < 2 ? 0.28 : i > 2 ? -0.28 : 0.06) * (1 + c * 0.7) };
  });
}

function drawBigfoot(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  const fur = art.primary ?? '#7a5233';
  const dark = art.secondary ?? '#2b1a10';
  const skin = art.skin;
  const toes = bigToes(p);
  const claws = bigClaws(toes, p);
  const fringe = bigFringe();
  const locks = o.live ? [] : BIG_LOCKS.map((lk) => lockPath(...lk));
  const box = { x: CX - 156, y: -8, w: 312, h: 320 };
  const sil = new Sil(ctx, [...locks, ...fringe.map((f) => f.path), bigBody, ...toes.map(toePath), ...claws.map((k) => clawPath(k.x, k.y, k.ang, k.len, k.w, k.hook))], box);
  const g = sil.g;
  if (o.heat) {
    heatLayer(sil, box, { seed: 41, y0: 290, y1: 0 });
    return;
  }
  const r = rng(hashStr('bigfoot-fur'));
  const deepF = mix(shade(fur, -0.62), '#140a10', 0.4);
  sil.form({ base: shade(fur, -0.1), shadowTint: '#1a0c10', ramp: 0.9, form: 0.65, formSize: 34, bevel: 0.12, rim: 0.55 });
  // the toes: bare, dark, leathery and callused, caked in dried mud
  toes.forEach((t, i) => {
    clip(g, toePath(t), () => {
      g.fillStyle = rad(g, t.cx - t.rx * 0.35, t.cy + t.ry * 0.1, 2, t.cx, t.cy + t.ry * 0.2, t.ry * 1.1, [
        [0, shade(skin, 0.45)],
        [0.5, skin],
        [1, shade(skin, -0.6)],
      ]);
      g.fillRect(t.cx - t.rx - 2, t.cy - t.ry - 2, t.rx * 2 + 4, t.ry * 2 + 4);
      texture(g, 'leather', box, 0.55, 1.3);
      for (const f of [0.12, 0.32, 0.5]) {
        crease(g, (c) => {
          c.moveTo(t.cx - t.rx * 0.55, t.cy + t.ry * f);
          c.quadraticCurveTo(t.cx, t.cy + t.ry * (f + 0.15), t.cx + t.rx * 0.55, t.cy + t.ry * f);
        }, 1.7, '#0a0604', 0.55, 0.22);
      }
      // a callus on the pad and mud caked low on the toe
      spec(g, t.cx - t.rx * 0.3, t.cy + t.ry * 0.28, t.rx * 0.5, t.ry * 0.22, 0.4, -0.4);
      blotches(g, { x: t.cx - t.rx, y: t.cy + t.ry * 0.15, w: t.rx * 2, h: t.ry }, '#3a2614', 0.85, 7, 0.45, 0.12, 60 + i);
      blotches(g, { x: t.cx - t.rx, y: t.cy + t.ry * 0.25, w: t.rx * 2, h: t.ry }, '#6a5034', 0.5, 4, 0.6, 0.08, 70 + i);
    });
    lobe(g, toePath(t), { x: t.cx - t.rx - 4, y: t.cy - t.ry - 4, w: t.rx * 2 + 8, h: t.ry * 2 + 8 }, t.cy - t.ry, t.cy - t.ry * 0.5, '#000000', 0.6, 7, 0.3);
  });
  // the coat: long, shaggy strands flowing down and out
  clip(g, bigBody, () => {
    // the coat thins out over the ball of the foot so the knuckles stay clear
    furCoat(g, r, { x: CX - 116, y: -6, w: 232, h: 200 }, (x) => Math.PI / 2 - ((x - CX) / 110) * 0.6, fur, deepF, { n: 1.1, len: 22, w: 1.1 });
  });
  // matted clumps: darker, heavier tangles
  for (let i = 0; i < 9; i++) {
    const x = CX - 80 + r() * 160;
    const y = 30 + r() * 130;
    softFill(g, ellipsePath(x, y, 12 + r() * 8, 18 + r() * 10, (r() - 0.5) * 0.6), rgba(deepF, 0.28), 5);
    furCoat(g, r, { x: x - 12, y: y - 14, w: 24, h: 24 }, () => Math.PI / 2 + (r() - 0.5) * 0.6, shade(fur, -0.2), deepF, { n: 0.06, len: 24, w: 1.2 });
  }
  for (const f of fringe) clip(g, f.path, () => furCoat(g, r, { x: f.x - f.len, y: f.y - f.len, w: f.len * 2, h: f.len * 2 }, () => f.ang, fur, deepF, { n: 0.05, len: f.len * 0.7 }));
  g.fillStyle = lin(g, CX - 100, 0, CX + 110, 230, [
    [0, rgba(LIGHT.key, 0.16)],
    [0.45, rgba(LIGHT.key, 0)],
    [1, rgba('#08040a', 0.42)],
  ]);
  g.fillRect(box.x, box.y, box.w, 250);
  // fur spilling over each knuckle
  toes.forEach((t) => {
    const [, ky] = onToe(t, -Math.PI / 2);
    const fy = ky + t.ry * 0.2;
    softStroke(g, (c) => {
      c.moveTo(t.cx - t.rx * 0.9, fy + 2);
      c.quadraticCurveTo(t.cx, fy + 10, t.cx + t.rx * 0.9, fy + 2);
    }, rgba('#000000', 0.5), 6, 3);
    g.save();
    g.lineCap = 'round';
    for (let j = 0; j < 26; j++) {
      const x = t.cx - t.rx * 0.95 + r() * t.rx * 1.9;
      const y0 = ky - 8 + r() * 6;
      const l = (fy - y0) * (0.7 + r() * 0.5);
      const a = Math.PI / 2 + (r() - 0.5) * 0.5;
      g.strokeStyle = rgba(r() < 0.3 ? deepF : r() < 0.8 ? shade(fur, -0.05) : shade(fur, 0.4), 0.85);
      g.lineWidth = 1.2 + r() * 1.8;
      g.beginPath();
      g.moveTo(x, y0);
      g.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y0 + l * 0.5, x + Math.cos(a) * l, y0 + Math.sin(a) * l);
      g.stroke();
    }
    g.restore();
  });
  // things caught in the fur: a pine twig with needles, a couple of burrs, a dry leaf
  const twig = (c: Ctx) => {
    c.moveTo(CX + 24, 58);
    c.quadraticCurveTo(CX + 46, 74, CX + 70, 80);
  };
  contact(g, (c) => {
    c.lineWidth = 4;
    c.beginPath();
    twig(c);
    c.stroke();
  }, 0.5, 2, 2);
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = '#4a3020';
  g.lineWidth = 3.4;
  g.beginPath();
  twig(g);
  g.stroke();
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    const x = CX + 26 + u * 42;
    const y = 59 + u * 20 - u * u * 6;
    for (const s of [-1, 1]) {
      g.strokeStyle = rgba(i % 3 ? '#2f5a2a' : '#4a7a34', 0.95);
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 5 + s * 2, y + s * 9);
      g.stroke();
    }
  }
  g.restore();
  for (const [bx, by] of [[CX - 40, 118], [CX + 54, 152], [CX - 74, 64]] as const) {
    contact(g, (c) => {
      c.beginPath();
      c.arc(bx, by, 6, 0, Math.PI * 2);
      c.fill();
    }, 0.5);
    g.fillStyle = rad(g, bx - 2, by - 2, 0.5, bx, by, 6.5, [
      [0, '#b89a5a'],
      [1, '#4a3a1a'],
    ]);
    g.beginPath();
    g.arc(bx, by, 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = rgba('#d8c088', 0.8);
    g.lineWidth = 0.9;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(bx + Math.cos(a) * 4, by + Math.sin(a) * 4);
      g.lineTo(bx + Math.cos(a) * 8.5, by + Math.sin(a) * 8.5);
      g.stroke();
    }
  }
  const leaf = (c: Ctx) => {
    c.beginPath();
    c.moveTo(CX - 26, 170);
    c.quadraticCurveTo(CX - 10, 154, CX + 8, 166);
    c.quadraticCurveTo(CX - 8, 182, CX - 26, 170);
  };
  contact(g, (c) => {
    leaf(c);
    c.fill();
  }, 0.5);
  fill(g, leaf, lin(g, CX - 26, 160, CX + 8, 176, [
    [0, '#d8a040'],
    [1, '#8a4a18'],
  ]));
  g.strokeStyle = rgba('#5a2a08', 0.7);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(CX - 24, 170);
  g.quadraticCurveTo(CX - 8, 166, CX + 6, 166);
  g.stroke();
  for (const k of claws) paintClaw(g, k.x, k.y, k.ang, k.len, k.w, k.hook, '#f2e6c4', '#4a3218');
  if (!o.live) BIG_LOCKS.forEach((lk, i) => paintLock(g, rng(hashStr('bigfoot-lock' + i)), lk, fur));
  lightAll(sil, 0.42, 22, 0.55);
  sil.finish(inkOf(dark), { openTop: -5, inner: 0.3 });
}

registerStyle('bigfoot', {
  contactY: 268,
  halfWidth: 108,
  rig: { from: 140, to: 162 },
  leg: { kind: 'fur', hw: 58, join: 'blend', fade: 26 },
  parts: Object.fromEntries(BIG_LOCKS.map((lk, i) => [`lock${i}`, lockPart(lk, (a) => a.primary ?? '#7a5233', (a) => inkOf(a.secondary ?? '#2b1a10'), 'bigfoot-lock' + i)])),
  draw(ctx, art, p, o) {
    drawBigfoot(ctx, art, p, o);
  },
});

// ════════════════════════════ KING HONK ════════════════════════════

/** The bow at the throat of the shoe (a live part: it bobs). Knot centre. */
export const HONK_BOW = { x: CX - 4, y: 160 };

/** The shaft, its foot flaring out into the bulb's shoulders (a fillet, not a corner). */
const honkShaft: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 62, -6);
  c.bezierCurveTo(CX - 64, 50, CX - 72, 100, CX - 79, 136);
  c.quadraticCurveTo(CX - 86, 170, CX - 122, 188);
  c.lineTo(CX + 120, 188);
  c.quadraticCurveTo(CX + 82, 170, CX + 76, 136);
  c.bezierCurveTo(CX + 70, 100, CX + 64, 50, CX + 62, -6);
  c.closePath();
};

const honkBulb = (flex: number, squash: number): PathFn => (c) => {
  const cy = 222 - flex * 8 + squash * 2;
  const rx = 142 + squash * 4;
  const ry = 52 - flex * 6 - squash * 2;
  c.beginPath();
  // a big round toe, swelling more on the big-toe side, flatter underneath
  c.moveTo(CX - rx + 6, cy + 4);
  c.bezierCurveTo(CX - rx - 4, cy - ry * 0.9, CX - 70, cy - ry * 1.35, CX + 4, cy - ry * 1.3);
  c.bezierCurveTo(CX + 90, cy - ry * 1.3, CX + rx + 6, cy - ry * 0.8, CX + rx, cy + 6);
  c.bezierCurveTo(CX + rx - 6, cy + ry * 0.9, CX + 60, cy + ry, CX, cy + ry);
  c.bezierCurveTo(CX - 70, cy + ry, CX - rx + 10, cy + ry * 0.85, CX - rx + 6, cy + 4);
  c.closePath();
};

const honkSole = (flex: number, squash: number): PathFn => (c) => {
  const b = 272 - flex * 7 + squash * 1;
  const rx = 130 + squash * 4;
  c.beginPath();
  c.moveTo(CX - rx, 236 - flex * 8);
  c.bezierCurveTo(CX - rx - 6, b - 8, CX - 90, b, CX, b);
  c.bezierCurveTo(CX + 90, b, CX + rx + 10, b - 8, CX + rx + 6, 236 - flex * 8);
  c.closePath();
};

/** A bow tie with polka dots, and a small gold crown on the knot. Drawn round (x, y). */
function honkBowPaths(x: number, y: number): PathFn[] {
  const wing = (s: number): PathFn => (c) => {
    c.beginPath();
    c.moveTo(x + s * 8, y - 6);
    c.bezierCurveTo(x + s * 30, y - 30, x + s * 58, y - 26, x + s * 56, y);
    c.bezierCurveTo(x + s * 58, y + 26, x + s * 30, y + 30, x + s * 8, y + 6);
    c.closePath();
  };
  return [wing(-1), wing(1), ellipsePath(x, y, 13, 15)];
}

function crownPath(x: number, y: number, w: number, h: number): PathFn {
  return (c) => {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.lineTo(x - w / 2 - 2, y - h * 0.75);
    c.lineTo(x - w / 4, y - h * 0.4);
    c.lineTo(x, y - h);
    c.lineTo(x + w / 4, y - h * 0.4);
    c.lineTo(x + w / 2 + 2, y - h * 0.75);
    c.lineTo(x + w / 2, y);
    c.closePath();
  };
}

function paintCrown(g: Ctx, x: number, y: number, w: number, h: number): void {
  const p = crownPath(x, y, w, h);
  contact(g, (c) => {
    p(c);
    c.fill();
  }, 0.5);
  fill(g, p, goldRamp(g, x - w / 2, y - h, x + w / 2, y));
  clip(g, p, () => {
    g.fillStyle = rgba('#5a3a08', 0.5);
    g.fillRect(x - w, y - h * 0.22, w * 2, h * 0.22);
  });
  for (const [px, py] of [[x - w / 2 - 2, y - h * 0.75], [x, y - h], [x + w / 2 + 2, y - h * 0.75]] as const) {
    g.fillStyle = rad(g, px - 0.6, py - 0.6, 0.2, px, py, 2.6, [
      [0, '#fffbe0'],
      [1, '#c8901a'],
    ]);
    g.beginPath();
    g.arc(px, py, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  for (const [gx, col] of [[x - w * 0.27, '#ff3d7f'], [x, '#39ff88'], [x + w * 0.27, '#3aa0ff']] as const) {
    g.fillStyle = rad(g, gx - 0.8, y - h * 0.3 - 0.8, 0.2, gx, y - h * 0.3, 2.8, [
      [0, mix(col, '#ffffff', 0.7)],
      [1, shade(col, -0.4)],
    ]);
    g.beginPath();
    g.arc(gx, y - h * 0.3, 2.6, 0, Math.PI * 2);
    g.fill();
  }
  glint(g, x - w * 0.3, y - h * 0.55, 3, 0.8);
}

function paintBow(g: Ctx, x: number, y: number, green: string): void {
  const [wl, wr, knot] = honkBowPaths(x, y);
  for (const [w, s] of [[wl, -1], [wr, 1]] as const) {
    contact(g, (c) => {
      w(c);
      c.fill();
    }, 0.5, 3, 4);
    fill(g, w, lin(g, x + s * 8, y - 28, x + s * 56, y + 28, s < 0 ? [[0, shade(green, 0.35)], [0.6, green], [1, shade(green, -0.4)]] : [[0, shade(green, 0.1)], [0.5, shade(green, -0.15)], [1, shade(green, -0.5)]]));
    clip(g, w, () => {
      // polka dots, and the fabric gathered into the knot
      g.fillStyle = rgba('#ffffff', 0.88);
      for (const [dx, dy] of [[22, -12], [40, 4], [26, 14], [48, -14]] as const) {
        g.beginPath();
        g.ellipse(x + s * dx, y + dy, 4.2, 4.6, 0, 0, Math.PI * 2);
        g.fill();
      }
      for (const f of [-14, -4, 6, 16]) softStroke(g, (c) => {
        c.moveTo(x + s * 10, y + f * 0.3);
        c.quadraticCurveTo(x + s * 30, y + f * 1.1, x + s * 52, y + f * 1.4);
      }, rgba('#062a14', 0.22), 2.5, 1.5);
      spec(g, x + s * 28, y - 14, 16, 6, s < 0 ? 0.55 : 0.25, -0.3);
    });
  }
  contact(g, (c) => {
    knot(c);
    c.fill();
  }, 0.5);
  fill(g, knot, rad(g, x - 4, y - 5, 1, x, y, 15, [
    [0, shade(green, 0.4)],
    [1, shade(green, -0.4)],
  ]));
  paintCrown(g, x, y - 9, 28, 24);
}

function drawHonk(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  const purple = art.primary ?? '#8a2be2';
  const green = art.secondary ?? '#39ff88';
  const flex = Math.max(0, p.curl);
  const squash = Math.max(0, -p.curl);
  const bulb = honkBulb(flex, squash);
  const sole = honkSole(flex, squash);
  const bowParts = o.live ? [] : honkBowPaths(HONK_BOW.x, HONK_BOW.y);
  const box = { x: CX - 152, y: -8, w: 304, h: 284 };
  const sil = new Sil(ctx, [honkShaft, sole, bulb, ...bowParts], box);
  const g = sil.g;
  if (o.heat) {
    heatLayer(sil, box, { seed: 43, y0: 275, y1: 20, mid: '#ff4a3a' });
    return;
  }
  // patent leather: deep, glossy, the light swinging hard across it
  sil.form({ base: purple, shadowTint: '#12043a', ramp: 1, form: 0.6, formSize: 30, bevel: 0.45, rim: 0.6 });
  texture(g, 'grain', box, 0.08);
  // the white rubber sole under the toe
  clip(g, sole, () => {
    g.fillStyle = lin(g, 0, 230, 0, 274, [
      [0, '#ffffff'],
      [0.6, '#e8e4ee'],
      [1, '#a8a2b8'],
    ]);
    g.fillRect(box.x, 220, box.w, 60);
    texture(g, 'rubber', box, 0.3);
    blotches(g, { x: box.x, y: 240, w: box.w, h: 34 }, '#3a3040', 0.35, 6, 0.6, 0.1, 47);
    stitches(g, (c) => {
      c.moveTo(CX - 128, 246 - flex * 8);
      c.bezierCurveTo(CX - 100, 262 - flex * 7, CX + 100, 262 - flex * 7, CX + 132, 246 - flex * 8);
    }, rgba('#8a80a0', 0.8), 1.6, 4, 3);
  });
  // the toe bulb over the sole, casting its shadow on it
  contact(g, (c) => {
    bulb(c);
    c.fill();
  }, 0.55, 3, 5);
  clip(g, bulb, () => {
    const cy = 222 - flex * 8;
    g.fillStyle = rad(g, CX - 50, cy - 36, 10, CX + 10, cy, 160, [
      [0, shade(purple, 0.45)],
      [0.35, shade(purple, 0.08)],
      [0.75, shade(purple, -0.35)],
      [1, mix(shade(purple, -0.6), '#12043a', 0.4)],
    ]);
    g.fillRect(box.x, 150, box.w, 130);
    // a reflected window on the patent, then a long hot highlight along the top of the bulb
    softFill(g, (c) => {
      c.beginPath();
      c.roundRect(CX - 92, cy - 40, 30, 16, 4);
      c.roundRect(CX - 58, cy - 42, 24, 16, 4);
    }, rgba('#ffffff', 0.5), 2);
    streak(g, (c) => {
      c.moveTo(CX - 118, cy - 4);
      c.bezierCurveTo(CX - 100, cy - 44, CX - 20, cy - 58, CX + 60, cy - 50);
    }, 4, 0.55);
    spec(g, CX + 96, cy + 14, 30, 10, 0.25, -0.6, '#e8d8ff');
    // the toe cap seam
    stitches(g, (c) => c.ellipse(CX + 6, cy + 8, 96, 30, 0, Math.PI + 0.25, -0.2), rgba('#d8c0ff', 0.55), 1.6, 4, 3.5);
  });
  // the shaft: patent too, with the neon lacing up the front. Painted on its own layer and faded out at its foot, so
  // it grows out of the bulb instead of sitting on it as a cut-out
  const [lc, x] = makeCanvas(g.canvas.width, g.canvas.height);
  x.setTransform(g.getTransform());
  clip(x, honkShaft, () => {
    x.fillStyle = lin(x, CX - 70, 0, CX + 70, 0, [
      [0, shade(purple, -0.15)],
      [0.25, shade(purple, 0.3)],
      [0.5, purple],
      [0.85, shade(purple, -0.45)],
      [1, shade(purple, -0.2)],
    ]);
    x.fillRect(box.x, -8, box.w, 190);
    streak(x, (c) => {
      c.moveTo(CX - 44, 6);
      c.bezierCurveTo(CX - 48, 60, CX - 54, 110, CX - 62, 166);
    }, 3, 0.45);
    // the tongue under the laces
    softFill(x, (c) => {
      c.beginPath();
      c.roundRect(CX - 26, -10, 52, 160, 14);
    }, rgba('#000000', 0.35), 4);
    x.fillStyle = lin(x, CX - 24, 0, CX + 24, 0, [
      [0, shade(purple, -0.05)],
      [1, shade(purple, -0.45)],
    ]);
    x.beginPath();
    x.roundRect(CX - 22, -10, 44, 156, 12);
    x.fill();
    // collar: a padded, rolled rim
    x.fillStyle = lin(x, 0, -8, 0, 16, [
      [0, rgba('#000000', 0.5)],
      [0.5, rgba(shade(purple, 0.4), 0.35)],
      [1, rgba('#000000', 0)],
    ]);
    x.fillRect(box.x, -8, box.w, 24);
  });
  x.globalCompositeOperation = 'destination-out';
  x.fillStyle = lin(x, 0, 132 - flex * 8, 0, 178 - flex * 8, [
    [0, 'rgba(0,0,0,0)'],
    [0.55, 'rgba(0,0,0,0.6)'],
    [1, 'rgba(0,0,0,1)'],
  ]);
  x.fillRect(box.x, 120, box.w, 70);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(lc, 0, 0);
  g.restore();
  const ys = [18, 46, 74, 102, 130];
  for (let i = ys.length - 1; i > 0; i--) for (const s of [-1, 1]) laceRun(g, CX - s * 30, ys[i], CX + s * 30, ys[i - 1], green, 6);
  for (const y of ys) for (const s of [-1, 1]) eyelet(g, CX + s * 31, y, 5.2, '#e8e0ff');
  if (!o.live) paintBow(g, HONK_BOW.x, HONK_BOW.y, green);
  glint(g, CX - 84, 190 - flex * 8, 6, 0.9);
  glint(g, CX - 40, 30, 3.5, 0.7);
  lightAll(sil, 0.38, 20, 0.6);
  sil.finish(inkOf(purple), { openTop: -5 });
}

registerStyle('clownking', {
  contactY: 270,
  halfWidth: 146,
  rig: { from: 186, to: 204 },
  leg: { kind: 'knit', hw: 60, join: 'into' },
  parts: {
    bow: {
      box: { x: HONK_BOW.x - 64, y: HONK_BOW.y - 40, w: 128, h: 74 },
      frames: 1,
      pivot: [HONK_BOW.x, HONK_BOW.y],
      draw: (g, art) => {
        const s = new Sil(g, honkBowPaths(HONK_BOW.x, HONK_BOW.y).concat(crownPath(HONK_BOW.x, HONK_BOW.y - 9, 28, 24)), { x: HONK_BOW.x - 64, y: HONK_BOW.y - 36, w: 128, h: 70 });
        paintBow(s.g, HONK_BOW.x, HONK_BOW.y, art.secondary ?? '#39ff88');
        s.edge(rgba(LIGHT.rim, 0.5), 2.5, LX * 3, LY * 3);
        s.finish(inkOf(shade(art.secondary ?? '#39ff88', -0.3)), { inner: 0.3 });
      },
    },
  },
  draw(ctx, art, p, o) {
    drawHonk(ctx, art, p, o);
  },
});

// ════════════════════════════ T-REX TOES ════════════════════════════

/** The three great toes: little-toe side, middle, big-toe side. */
function rexToes(p: Pose): StyleToe[] {
  const c = Math.max(0, p.curl);
  const s = Math.max(0, -p.curl);
  const base: StyleToe[] = [
    { cx: CX - 62, cy: 222, rx: 31, ry: 46, rot: 0.3 },
    { cx: CX + 2, cy: 236, rx: 35, ry: 52, rot: 0 },
    { cx: CX + 66, cy: 222, rx: 31, ry: 46, rot: -0.3 },
  ];
  return base.map((t, i) => {
    const w = p.wiggle[i + 1] ?? 0;
    return { cx: t.cx + (t.cx - CX) * 0.1 * s, cy: t.cy - t.ry * 0.26 * c + 4 * w + 2 * s, rx: t.rx * (1 + 0.06 * c), ry: t.ry * (1 - 0.22 * c + 0.05 * w), rot: t.rot * (1 + 0.5 * s) - w * 0.06 };
  });
}

function rexClaws(toes: StyleToe[], p: Pose) {
  const c = Math.max(0, p.curl);
  return toes.map((t, i) => {
    const [x, y] = onToe(t, Math.PI / 2);
    return { x, y: y - t.ry * 0.28, ang: Math.PI / 2 - t.rot * 1.1, len: (i === 1 ? 60 : 52) * (1 + c * 0.3), w: i === 1 ? 30 : 26, hook: (i === 0 ? 0.32 : i === 2 ? -0.32 : 0.1) * (1 + c * 0.9) };
  });
}

const rexBody: PathFn = (c) => {
  c.beginPath();
  c.moveTo(CX - 56, -6);
  c.bezierCurveTo(CX - 58, 50, CX - 98, 110, CX - 98, 170);
  c.bezierCurveTo(CX - 98, 200, CX - 86, 214, CX - 70, 222);
  c.lineTo(CX + 72, 222);
  c.bezierCurveTo(CX + 88, 214, CX + 100, 200, CX + 100, 170);
  c.bezierCurveTo(CX + 100, 110, CX + 60, 50, CX + 58, -6);
  c.closePath();
};

function drawRex(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  const green = art.skin;
  const gold = art.secondary ?? '#ffcc33';
  const toes = rexToes(p);
  const claws = rexClaws(toes, p);
  const box = { x: CX - 128, y: -8, w: 256, h: 318 };
  const sil = new Sil(ctx, [rexBody, ...toes.map(toePath), ...claws.map((k) => clawPath(k.x, k.y, k.ang, k.len, k.w, k.hook))], box);
  const g = sil.g;
  if (o.heat) {
    heatLayer(sil, box, { seed: 45, y0: 300, y1: 10 });
    return;
  }
  const deep = mix(shade(green, -0.6), '#0a1a20', 0.4);
  sil.form({ base: green, shadowTint: '#0a2030', ramp: 0.9, form: 0.6, formSize: 32, bevel: 0.3, rim: 0.55 });
  texture(g, 'scales', box, 0.32, 2.4);
  // tiger bands across the back, and a scatter of gold speckles
  for (let i = 0; i < 6; i++) {
    const y = 18 + i * 30;
    const w = 50 + i * 9;
    softFill(g, (c) => {
      c.beginPath();
      c.moveTo(CX - w, y);
      c.quadraticCurveTo(CX - w * 0.4, y + 10, CX - 6, y + 4 + (i % 2) * 4);
      c.quadraticCurveTo(CX - w * 0.4, y + 18, CX - w - 4, y + 14);
      c.closePath();
      c.moveTo(CX + w, y + 3);
      c.quadraticCurveTo(CX + w * 0.4, y + 12, CX + 8, y + 6);
      c.quadraticCurveTo(CX + w * 0.4, y + 20, CX + w + 4, y + 17);
      c.closePath();
    }, rgba(deep, 0.45), 2.5);
  }
  blotches(g, { x: box.x, y: 0, w: box.w, h: 170 }, mix(gold, green, 0.45), 0.35, 6, 0.7, 0.06, 51);
  // the hide's folds at the ankle
  for (const [y, w] of [[34, 40], [48, 46], [62, 52]] as const) {
    crease(g, (c) => {
      c.moveTo(CX - w, y);
      c.quadraticCurveTo(CX, y + 9, CX + w, y - 2);
    }, 2.4, deep, 0.5, 0.25);
  }
  // osteoderms: a ridge of bony plates down the middle of the foot
  for (let i = 0; i < 7; i++) {
    const y = 24 + i * 25;
    const rx = 8 + Math.sin((i / 6) * Math.PI) * 5;
    const op = ellipsePath(CX + Math.sin(i * 1.3) * 1.5, y, rx, rx * 1.25);
    contact(g, (c) => {
      op(c);
      c.fill();
    }, 0.55, 2.5, 3);
    fill(g, op, rad(g, CX - rx * 0.4, y - rx * 0.5, 1, CX, y, rx * 1.3, [
      [0, mix('#e8dcb0', green, 0.25)],
      [0.55, mix(shade(green, 0.1), '#a89a70', 0.4)],
      [1, shade(green, -0.5)],
    ]));
    // the keel
    g.strokeStyle = rgba('#fff6d8', 0.5);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(CX - 1, y - rx);
    g.lineTo(CX - 1, y + rx);
    g.stroke();
    for (const s of [-1, 1]) {
      const sx = CX + s * (30 + i * 4);
      const sy = y + 10;
      const sp = ellipsePath(sx, sy, 5, 6);
      contact(g, (c) => {
        sp(c);
        c.fill();
      }, 0.45, 1.6, 2);
      fill(g, sp, rad(g, sx - 2, sy - 2, 0.5, sx, sy, 7, [
        [0, shade(green, 0.4)],
        [1, shade(green, -0.4)],
      ]));
    }
  }
  // the toes: banded scutes across their backs, pale undersides showing at the edges
  toes.forEach((t, i) => {
    clip(g, toePath(t), () => {
      g.fillStyle = lin(g, t.cx - t.rx, 0, t.cx + t.rx, 0, [
        [0, rgba(mix(gold, '#ffffff', 0.2), 0.28)],
        [0.2, rgba(gold, 0)],
        [0.8, rgba('#000000', 0)],
        [1, rgba('#000000', 0.3)],
      ]);
      g.fillRect(t.cx - t.rx, t.cy - t.ry, t.rx * 2, t.ry * 2);
      for (let k = 0; k < 6; k++) {
        const f = -0.55 + k * 0.24;
        const [ax, ay] = [t.cx + Math.sin(-t.rot) * t.ry * f, t.cy + Math.cos(t.rot) * t.ry * f];
        const scute = (c: Ctx) => {
          c.moveTo(ax - Math.cos(t.rot) * t.rx * 0.85, ay - Math.sin(t.rot) * t.rx * 0.85);
          c.quadraticCurveTo(ax + Math.sin(-t.rot) * 8, ay + 8, ax + Math.cos(t.rot) * t.rx * 0.85, ay + Math.sin(t.rot) * t.rx * 0.85);
        };
        // each scute a lit band with a dark groove under its edge
        g.save();
        g.translate(0, -4);
        softStroke(g, scute, rgba(mix(shade(green, 0.35), gold, 0.2), 0.35), 4, 1.5);
        g.restore();
        crease(g, scute, 2.6, deep, 0.75, 0.35);
      }
      spec(g, t.cx - t.rx * 0.35, t.cy - t.ry * 0.1, t.rx * 0.45, t.ry * 0.5, 0.25, -0.2);
    });
    lobe(g, toePath(t), { x: t.cx - t.rx - 4, y: t.cy - t.ry - 4, w: t.rx * 2 + 8, h: t.ry * 2 + 8 }, t.cy - t.ry * 0.9, t.cy - t.ry * 0.2, deep, 0.6, 9, 0.3);
    void i;
  });
  // where the toes part
  for (let i = 0; i < 2; i++) {
    const a = toes[i];
    const b = toes[i + 1];
    const kx = (a.cx + a.rx * 0.6 + b.cx - b.rx * 0.6) / 2;
    softStroke(g, (c) => {
      c.moveTo(kx, Math.max(a.cy, b.cy) - 10);
      c.lineTo(kx - 1, Math.min(a.cy, b.cy) - 46);
    }, rgba(deep, 0.5), 5, 3);
  }
  for (const k of claws) paintClaw(g, k.x, k.y, k.ang, k.len, k.w, k.hook, '#cfc0a0', '#141008');
  lightAll(sil, 0.4, 20, 0.55);
  sil.finish(inkOf(green), { openTop: -5 });
}

registerStyle('trex', {
  contactY: 292,
  halfWidth: 104,
  rig: { from: 148, to: 170 },
  leg: { kind: 'skin', hw: 57, join: 'blend', fade: 26 },
  draw(ctx, art, p, o) {
    drawRex(ctx, art, p, o);
  },
});

// ════════════════════════════ THE COLOSSUS ════════════════════════════
// A towering hollow iron boot: one smooth wrought-iron shell (three great curved lames, the shaft, the instep and the
// toe, lapped over one another at two seams, a row of flush rivets along each), a heavy furnace door with the slit in
// it set into the toe, a welt sole, and under the shell a dark hollow with a furnace's light deep in it. In play the
// lames and the door are live parts (lame0…lame2, door: src/content/styleLive/bosses.ts folds them); the still art
// has them all down.

const CO = {
  iron: '#4a505a',
  dark: '#23262d',
  lit: '#8d95a1',
  ink: '#120f10',
  rust: '#8a4622',
};
/** The whole boot (design space). */
const CO_BOX = { x: CX - 126, y: -9, w: 252, h: 281 };
/** The two seams where the lames lap: design y of their middles; they sag towards the middle (the boot is round). */
const CO_SEAMS = [98, 158];
const CO_SAG = 7;
/** A seam's edge at design x: y, sagging towards the middle as the boot curves towards you. */
const coSag = (y: number, x: number) => y + CO_SAG * Math.max(0, 1 - ((x - CX) / 118) ** 2);

/** The boot's body, a shaft flaring into a broad round toe box (inset k design units). */
const coBody = (k = 0): PathFn => (c) => {
  c.beginPath();
  // the shaft, nearly straight, then the instep flaring out into the toe box
  c.moveTo(CX - 62 + k, 14 + k);
  c.bezierCurveTo(CX - 64 + k, 60, CX - 68 + k, 90, CX - 80 + k, 116);
  c.bezierCurveTo(CX - 94 + k, 146, CX - 116 + k, 164, CX - 115 + k, 196);
  // the toe's round front, down to its tip
  c.bezierCurveTo(CX - 113 + k * 0.8, 234 - k * 0.6, CX - 62, 254 - k, CX, 254 - k);
  c.bezierCurveTo(CX + 62, 254 - k, CX + 113 - k * 0.8, 234 - k * 0.6, CX + 115 - k, 196);
  c.bezierCurveTo(CX + 116 - k, 164, CX + 94 - k, 146, CX + 80 - k, 116);
  c.bezierCurveTo(CX + 68 - k, 90, CX + 64 - k, 60, CX + 62 - k, 14 + k);
  c.closePath();
};
const coCollar: PathFn = (c) => {
  c.beginPath();
  c.roundRect(CX - 71, -7, 142, 30, 9);
};
/** The welt sole's outline (no beginPath: it's also cut out of the toe lame). */
const soleTrace = (c: Ctx) => {
  // (it sticks out past the boot on both sides: a heavy welt, the way a boot's sole does)
  c.moveTo(CX - 124, 186);
  c.bezierCurveTo(CX - 122, 252, CX - 62, 270, CX, 270);
  c.bezierCurveTo(CX + 62, 270, CX + 122, 252, CX + 124, 186);
  c.quadraticCurveTo(CX + 116, 182, CX + 108, 192);
  c.lineTo(CX + 100, 204);
  c.bezierCurveTo(CX + 84, 240, CX + 46, 250, CX, 250);
  c.bezierCurveTo(CX - 46, 250, CX - 84, 240, CX - 100, 204);
  c.lineTo(CX - 108, 192);
  c.quadraticCurveTo(CX - 116, 182, CX - 124, 186);
  c.closePath();
};
/** The hobnailed sole: a thick crescent wrapping the toe's underside. */
const coSole: PathFn = (c) => {
  c.beginPath();
  soleTrace(c);
};
/** Along the sole's tread, u from −1 (left) to 1: a point for a hobnail. */
const coTread = (u: number): [number, number] => {
  const t = (u + 1) / 2;
  const bez = (a: number, b: number, cc: number, d: number, tt: number) => (1 - tt) ** 3 * a + 3 * (1 - tt) ** 2 * tt * b + 3 * (1 - tt) * tt ** 2 * cc + tt ** 3 * d;
  const half = t < 0.5;
  const tt = half ? t * 2 : t * 2 - 1;
  const x = half ? bez(CX - 117, CX - 114, CX - 58, CX, tt) : bez(CX, CX + 58, CX + 114, CX + 117, tt);
  const y = half ? bez(206, 252, 262, 262, tt) : bez(262, 262, 252, 206, tt);
  return [x, y];
};
/** The furnace door's outline, a heavy visor curving across the toe cap (no beginPath: it's also the toe lame's
 *  hole). */
const doorTrace = (c: Ctx) => {
  c.moveTo(CX - 84, 194);
  c.quadraticCurveTo(CX, 206, CX + 84, 194);
  c.quadraticCurveTo(CX + 92, 212, CX + 80, 228);
  c.quadraticCurveTo(CX, 262, CX - 80, 228);
  c.quadraticCurveTo(CX - 92, 212, CX - 84, 194);
  c.closePath();
};
const coDoor: PathFn = (c) => {
  c.beginPath();
  doorTrace(c);
};
/** The slit's lens: half width w, half height h, at its centre. */
const coLens = (w: number, h: number): PathFn => (c) => {
  const y = COLOSSUS_SLIT.y;
  c.beginPath();
  c.moveTo(CX - w, y);
  c.bezierCurveTo(CX - w * 0.55, y - h * 1.3, CX + w * 0.55, y - h * 1.3, CX + w, y);
  c.bezierCurveTo(CX + w * 0.55, y + h * 1.3, CX - w * 0.55, y + h * 1.3, CX - w, y);
  c.closePath();
};

/** A seam's sagging line from one side of the boot to the other (no beginPath), `dy` below it. */
const seamTrace = (y: number, dy = 0, x0 = CX - 130, x1 = CX + 130) => (c: Ctx) => {
  for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 32) {
    if (x === x0) c.moveTo(x, coSag(y, x) + dy);
    else c.lineTo(x, coSag(y, x) + dy);
  }
};

/** A band of the shell between its top edge (a seam's sag, or flat at y0 when `flat[0]`) and its bottom edge (a
 *  seam's sag at y1, or flat), wider than the boot (the body clips it). */
const coBand = (y0: number, y1: number, flat: [boolean, boolean]): PathFn => (c) => {
  c.beginPath();
  const n = 16;
  const x0 = CX - 130;
  const x1 = CX + 130;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = flat[0] ? y0 : coSag(y0, x);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  for (let i = n; i >= 0; i--) {
    const x = x0 + ((x1 - x0) * i) / n;
    c.lineTo(x, flat[1] ? y1 : coSag(y1, x));
  }
  c.closePath();
};

/** The shell's three lames, top first: the shaft (from under the collar to the first seam), the instep (to the second)
 *  and the toe (round the furnace door, down into the sole). Each laps over the top of the one below and hinges on its
 *  own top edge (its pivot); they shed from the toe up. */
export const CO_LAMES: { path: PathFn; box: { x: number; y: number; w: number; h: number }; pivot: [number, number]; seed: number; seam?: number }[] = [
  { path: coBand(21, CO_SEAMS[0], [true, false]), box: { x: CX - 122, y: 16, w: 244, h: 96 }, pivot: [CX, 21], seed: 11, seam: CO_SEAMS[0] },
  { path: coBand(CO_SEAMS[0] - 11, CO_SEAMS[1], [false, false]), box: { x: CX - 124, y: 82, w: 248, h: 88 }, pivot: [CX, CO_SEAMS[0] - 11], seed: 13, seam: CO_SEAMS[1] },
  { path: coBand(CO_SEAMS[1] - 11, 272, [false, true]), box: { x: CX - 122, y: 142, w: 244, h: 120 }, pivot: [CX, CO_SEAMS[1] - 11], seed: 15 },
];
/** The door's hinge (its top edge), for the fold. */
export const CO_DOOR_PIVOT: [number, number] = [CX, 194];
/** The front's rolled lower lip (live only, seen as the front folds up): its pivot is the middle of the toe lame's
 *  lower edge, where it meets the sole. */
export const CO_LIP_PIVOT: [number, number] = [CX, 250];

/** A flush iron rivet: a low dome of the shell's own iron, a little lighter, lit on the light's side with a soft
 *  shadow on the other, no outline. */
function coRivet(g: Ctx, x: number, y: number, r = 2.3, metal = '#6c737e'): void {
  g.fillStyle = rad(g, x - LX * r * 0.6, y - LY * r * 0.6, 0, x - LX * r * 0.6, y - LY * r * 0.6, r * 1.9, [[0, rgba('#000000', 0.3)], [1, rgba('#000000', 0)]]);
  g.beginPath();
  g.arc(x - LX * r * 0.6, y - LY * r * 0.6, r * 1.9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = rad(g, x + LX * r * 0.45, y + LY * r * 0.45, 0, x, y, r, [[0, shade(metal, 0.35)], [0.55, metal], [1, shade(metal, -0.25)]]);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** Rivets along a seam (sagging at design y), evenly spaced about `gap` apart from x0 to x1, kept to the ones well
 *  inside the boot's edge. */
function coRivetRow(g: Ctx, y: number, x0: number, x1: number, gap: number, r?: number, metal?: string): void {
  const [, c] = makeCanvas(1, 1);
  coBody(14)(c);
  const n = Math.max(1, Math.round(Math.abs(x1 - x0) / gap));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const yy = coSag(y, x);
    if (c.isPointInPath(x, yy)) coRivet(g, x, yy, r, metal);
  }
}

/** Dark wrought iron lit by the one light (top left), over the whole boot so every piece agrees. */
const coIronRamp = (g: Ctx, lift = 0) =>
  lin(g, CX - 120, -10, CX + 90, 270, [
    [0, shade(CO.lit, lift)],
    [0.28, shade('#666d78', lift)],
    [0.6, shade(CO.iron, lift)],
    [1, shade(CO.dark, lift)],
  ]);

/** The boot's roundness: everything falls into shadow towards its sides and its foot, lit up and to the left. */
function coRound(g: Ctx, box: { x: number; y: number; w: number; h: number }, a = 1): void {
  g.fillStyle = rad(g, CX - 34, 120, 20, CX - 10, 140, 170, [[0, rgba(LIGHT.key, 0.12 * a)], [0.45, rgba('#000000', 0)], [1, rgba('#000000', 0.5 * a)]]);
  g.fillRect(box.x - 10, box.y - 10, box.w + 20, box.h + 20);
}

/** Hammer dimples: little dents catching the light on their far side. */
function coDimples(g: Ctx, r: () => number, box: { x: number; y: number; w: number; h: number }, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = box.x + r() * box.w;
    const y = box.y + r() * box.h;
    const rr = 2.5 + r() * 4.5;
    g.fillStyle = rgba('#05060a', 0.1);
    g.beginPath();
    g.ellipse(x + LX * rr * 0.3, y + LY * rr * 0.3, rr, rr * 0.8, 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rgba(LIGHT.key, 0.07);
    g.beginPath();
    g.ellipse(x - LX * rr * 0.35, y - LY * rr * 0.35, rr * 0.7, rr * 0.5, 0.4, 0, Math.PI * 2);
    g.fill();
  }
}

/** Run fn with the given outlines cut out of the clip (each a closed outline with no beginPath). */
function clipOut(g: Ctx, traces: ((c: Ctx) => void)[], fn: () => void): void {
  g.save();
  for (const t of traces) {
    g.beginPath();
    g.rect(CO_BOX.x - 40, CO_BOX.y - 40, CO_BOX.w + 80, CO_BOX.h + 80);
    t(g);
    g.clip('evenodd');
  }
  fn();
  g.restore();
}

/** One lame of the shell: smooth hammered iron shaded as one with the rest (the same light, the same roundness), a
 *  rolled lower edge lapping over the lame below with a row of flush rivets along it, heat-tinted towards the
 *  furnace. Drawn in design space (its own part texture in play, the still art's layer otherwise). */
function coLame(g: Ctx, i: number): void {
  const L = CO_LAMES[i];
  const toe = i === CO_LAMES.length - 1;
  const cut = toe ? [doorTrace, soleTrace] : [];
  // its shadow on what's under its lower edge (inside the boot)
  if (!toe)
    clip(g, coBody(3), () =>
      contact(g, (c) => {
        L.path(c);
        c.fill();
      }, 0.8, 3.2, 4, '#000000'),
    );
  clip(g, coBody(3), () =>
    clipOut(g, cut, () =>
      clip(g, L.path, () => {
        g.fillStyle = coIronRamp(g, 0.04);
        g.fillRect(L.box.x - 10, L.box.y - 10, L.box.w + 20, L.box.h + 20);
        texture(g, 'cast', CO_BOX, 0.42, 1.2);
        coDimples(g, rng(L.seed), L.box, 6);
        // the boot is round: lit just left of its middle, falling away to both sides, darkest on the far side
        g.fillStyle = lin(g, CX - 118, 0, CX + 118, 0, [
          [0, rgba('#000000', 0.42)],
          [0.16, rgba('#000000', 0.08)],
          [0.34, rgba(LIGHT.key, 0.12)],
          [0.52, rgba('#000000', 0)],
          [0.82, rgba('#000000', 0.26)],
          [1, rgba('#000000', 0.62)],
        ]);
        g.fillRect(L.box.x, L.box.y - 10, L.box.w, L.box.h + 20);
        coRound(g, L.box, 0.75);
        // the broad sheens: down the shaft, across the instep's shoulder, over the toe box
        if (i === 0) spec(g, CX - 38, 56, 9, 32, 0.26, 0.08);
        if (i === 1) spec(g, CX - 50, 124, 26, 8, 0.26, -0.35);
        if (toe) spec(g, CX - 64, 180, 26, 9, 0.3, -0.55);
        // heat-tinted towards the furnace: straw, then blue, as forged iron colours
        if (i) {
          g.fillStyle = lin(g, 0, 250, 0, 110, [[0, rgba('#d9a85a', 0.4)], [0.35, rgba('#7a5aa0', 0.18)], [0.6, rgba('#4a6ab0', 0.1)], [1, rgba('#4a6ab0', 0)]]);
          g.fillRect(L.box.x, L.box.y, L.box.w, L.box.h);
        }
        // a little rust bloom in the lap of its lower edge
        if (L.seam) blotches(g, { x: L.box.x, y: L.seam - 14, w: L.box.w, h: 16 }, CO.rust, 0.26, 9, 0.5, 0.3, L.seed);
        // its top edge, tucked under the lame above, in that lame's shade
        if (i) softStroke(g, seamTrace(L.pivot[1], 1), rgba('#000000', 0.45), 8, 4);
        // the door sits in a recess: the shell's edge round it throws a soft shadow into it
        if (toe)
          clip(g, coDoor, () => {
            g.save();
            coDoor(g);
            g.lineWidth = 9;
            g.strokeStyle = rgba('#000000', 0.28);
            g.stroke();
            g.restore();
          });
      }),
    ),
  );
  clip(g, coBody(3), () =>
    clipOut(g, cut, () => {
      if (L.seam) {
        // its rolled lower edge: a lit lip, then the dark line of the lap, and a row of flush rivets along it
        streak(g, seamTrace(L.seam, -3.2), 1.6, 0.3, LIGHT.key);
        g.save();
        g.beginPath();
        seamTrace(L.seam, -0.4)(g);
        g.lineWidth = 2.6;
        g.strokeStyle = CO.ink;
        g.stroke();
        g.restore();
        coRivetRow(g, L.seam - 8, CX - 104, CX + 104, 23, 2.3);
      }
      if (toe) {
        g.save();
        coDoor(g);
        g.lineWidth = 2.4;
        g.strokeStyle = CO.ink;
        g.stroke();
        g.restore();
      }
    }),
  );
}

/** The toe lame's lower edge, where it meets the sole: it follows the round of the toe (no beginPath), `dy` below. */
const lipTrace = (dy: number) => (c: Ctx) => {
  c.moveTo(CX - 112, 190 + dy);
  c.lineTo(CX - 100, 204 + dy);
  c.bezierCurveTo(CX - 84, 240 + dy, CX - 46, 250 + dy, CX, 250 + dy);
  c.bezierCurveTo(CX + 46, 250 + dy, CX + 84, 240 + dy, CX + 100, 204 + dy);
  c.lineTo(CX + 112, 190 + dy);
};
/** The front's rolled lower lip (live only, shown as the front folds up; the sole hides that edge while it's shut):
 *  the shadow it throws down into the furnace, the underside of the shell's edge (its thickness, lit from below by
 *  the fire) and the rolled bead along the bottom, lit on top. It folds with the toe lame. */
function coLip(g: Ctx): void {
  softStroke(g, lipTrace(26), rgba('#000000', 0.6), 34, 10);
  // the underside: the shell's thickness seen from below as it folds up
  g.save();
  g.beginPath();
  lipTrace(0)(g);
  for (const [x, y] of [[CX + 112, 212], [CX + 100, 226]] as const) g.lineTo(x, y);
  g.bezierCurveTo(CX + 84, 262, CX + 46, 272, CX, 272);
  g.bezierCurveTo(CX - 46, 272, CX - 84, 262, CX - 100, 226);
  g.lineTo(CX - 112, 212);
  g.closePath();
  g.fillStyle = lin(g, 0, 250, 0, 272, [[0, '#2a2226'], [0.5, '#6a2a14'], [1, '#e8782a']]);
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = CO.ink;
  g.stroke();
  g.restore();
  // the rolled bead along the edge: dark iron lit on top, the light's side brightest
  g.save();
  g.beginPath();
  lipTrace(-1)(g);
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.strokeStyle = coIronRamp(g, 0.06);
  g.stroke();
  g.restore();
  streak(g, lipTrace(-4), 1.8, 0.5, LIGHT.key);
  g.save();
  g.beginPath();
  lipTrace(3.6)(g);
  g.lineWidth = 1.6;
  g.strokeStyle = rgba('#000000', 0.7);
  g.stroke();
  g.restore();
}

/** A lame forge-hot (live only: laid over a blacksmith's fresh lame and faded out as it cools): the same lame, its
 *  iron glowing cherry red, orange and yellow-hot along its lower edge where the hammer rang. */
function coLameHot(g: Ctx, i: number): void {
  const L = CO_LAMES[i];
  const toe = i === CO_LAMES.length - 1;
  const low = L.seam ?? 250;
  coLame(g, i);
  clip(g, coBody(3), () =>
    clipOut(g, toe ? [doorTrace, soleTrace] : [], () =>
      clip(g, L.path, () => {
        g.save();
        // the heat colours the iron itself, keeping its rivets and seams
        g.globalCompositeOperation = 'color-dodge';
        g.fillStyle = lin(g, 0, low + CO_SAG, 0, L.pivot[1], [[0, '#ffb020'], [0.35, '#e05010'], [1, '#801808']]);
        g.fillRect(L.box.x, L.box.y, L.box.w, L.box.h);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = lin(g, 0, low + CO_SAG, 0, L.pivot[1], [[0, rgba('#ffc84a', 0.85)], [0.3, rgba('#ff6a10', 0.75)], [1, rgba('#9a1c06', 0.7)]]);
        g.fillRect(L.box.x, L.box.y, L.box.w, L.box.h);
        g.restore();
      }),
    ),
  );
  // its seam line and rivets again over the heat, so it still reads as a riveted iron plate
  const seam = L.seam;
  if (seam)
    clip(g, coBody(3), () => {
      g.save();
      g.beginPath();
      seamTrace(seam, -0.4)(g);
      g.lineWidth = 2.6;
      g.strokeStyle = CO.ink;
      g.stroke();
      g.restore();
      coRivetRow(g, seam - 8, CX - 104, CX + 104, 23, 2.3, "#8a3a1a");
    });
}

/** The furnace door in the toe, with the slit in it: a heavy visor of the same iron, four dark brass studs. */
function coPaintDoor(g: Ctx): void {
  contact(g, (c) => {
    coDoor(c);
    c.fill();
  }, 0.8, 3.5, 5, '#000000');
  clip(g, coDoor, () => {
    g.fillStyle = coIronRamp(g, -0.06);
    g.fillRect(CX - 96, 186, 192, 70);
    texture(g, 'cast', CO_BOX, 0.45, 1.2);
    coDimples(g, rng(41), { x: CX - 90, y: 190, w: 180, h: 64 }, 8);
    // heat-tinted round the slit: straw near it, blue further out
    g.fillStyle = rad(g, CX, COLOSSUS_SLIT.y, 10, CX, COLOSSUS_SLIT.y, 90, [[0, rgba('#e6b86a', 0.55)], [0.35, rgba('#b07a3a', 0.35)], [0.6, rgba('#5a5ab0', 0.22)], [1, rgba('#5a5ab0', 0)]]);
    g.fillRect(CX - 96, 186, 192, 70);
    // soot licked up over the slit, and the round of the toe falling into shadow below it
    g.fillStyle = lin(g, 0, 194, 0, 214, [[0, rgba('#000000', 0)], [1, rgba('#000000', 0.35)]]);
    g.fillRect(CX - 60, 194, 120, 20);
    g.fillStyle = lin(g, 0, 232, 0, 256, [[0, rgba('#000000', 0)], [1, rgba('#000000', 0.4)]]);
    g.fillRect(CX - 96, 232, 192, 26);
  });
  g.save();
  coDoor(g);
  g.lineWidth = 2.6;
  g.strokeStyle = CO.ink;
  g.stroke();
  g.restore();
  // the door's bevel: its upper edge catches the light
  streak(g, (c) => {
    c.moveTo(CX - 80, 198);
    c.quadraticCurveTo(CX, 209, CX + 80, 198);
  }, 1.6, 0.35, LIGHT.key);
  // the toe's dome catching the light, up and to the left
  spec(g, CX - 44, 214, 30, 8, 0.28, -0.25);
  // four dark brass studs at the door's corners: its only accents
  for (const [x, y] of [[CX - 74, 206], [CX + 74, 206], [CX - 68, 227], [CX + 68, 227]] as const) coRivet(g, x, y, 2.8, '#7a6038');
  // the slit: heavy lips round a dark mouth with the fire showing in it
  fill(g, coLens(COLOSSUS_SLIT.hw + 7, 8), lin(g, 0, COLOSSUS_SLIT.y - 12, 0, COLOSSUS_SLIT.y + 12, [[0, '#1a1416'], [1, '#3a2a28']]));
  fill(g, coLens(COLOSSUS_SLIT.hw, 4.2), lin(g, 0, COLOSSUS_SLIT.y - 5, 0, COLOSSUS_SLIT.y + 5, [[0, '#3a0a04'], [0.5, '#ff8a2a'], [1, '#5a1206']]));
  fill(g, coLens(COLOSSUS_SLIT.hw - 4, 3.2), lin(g, 0, COLOSSUS_SLIT.y - 4, 0, COLOSSUS_SLIT.y + 4, [[0, '#ff7a20'], [0.5, '#fff0b0'], [1, '#ff6a10']]));
  streak(g, (c) => {
    c.moveTo(CX - COLOSSUS_SLIT.hw * 0.7, COLOSSUS_SLIT.y - 10);
    c.quadraticCurveTo(CX, COLOSSUS_SLIT.y - 16, CX + COLOSSUS_SLIT.hw * 0.5, COLOSSUS_SLIT.y - 11);
  }, 1.4, 0.4, LIGHT.key);
}

function drawColossus(ctx: Ctx, o: Opts): void {
  const box = CO_BOX;
  const sil = new Sil(ctx, [coCollar, coBody(), coSole], box);
  const g = sil.g;
  if (o.emissive) {
    // the slit smoulders: a glow round the door (the door paints the hot line in its slit, so it folds up with it)
    g.save();
    g.translate(CX, COLOSSUS_SLIT.y);
    g.scale(1, 0.4);
    g.fillStyle = rad(g, 0, 0, 4, 0, 0, 90, [[0, rgba('#ff9a3d', 0.6)], [1, rgba('#ff5a10', 0)]]);
    g.fillRect(-92, -92, 184, 184);
    g.restore();
    glowFinish(sil);
    return;
  }
  if (o.heat) {
    // (from the sole up over the whole boot: nothing on the seams or the door, which fold away from where this sits)
    heatLayer(sil, box, { seed: 49, y0: 266, y1: 10 });
    return;
  }
  sil.fillParts(CO.dark);
  // ——— the furnace under the shell: what shows as the front folds up ———
  clip(g, coBody(), () => {
    // the back wall: dark iron, hotter and redder down towards the firebox
    g.fillStyle = lin(g, 0, 0, 0, 252, [[0, '#0b0809'], [0.4, '#1c0d0c'], [0.72, '#5a1a0c'], [1, '#b0400f']]);
    g.fillRect(box.x, 0, box.w, 256);
    // the heat rising off the coals, lighting the inside of the shell
    g.fillStyle = rad(g, CX, 238, 8, CX, 196, 176, [[0, rgba('#ffd27a', 0.9)], [0.22, rgba('#ff7a1a', 0.62)], [0.55, rgba('#b02a0c', 0.28)], [1, rgba('#300808', 0)]]);
    g.fillRect(box.x, 0, box.w, 256);
    const r = rng(57);
    for (let i = 0; i < 6; i++) {
      const x0 = CX + (i - 2.5) * 30 + (r() - 0.5) * 10;
      softStroke(g, (c) => {
        c.moveTo(x0, 226);
        c.bezierCurveTo(x0 + 14, 180, x0 - 14, 140, x0 + 6, 70);
      }, rgba('#ffb347', 0.1), 9, 6);
    }
    // the shell's own wall round the rim, with its thickness: the outer edge, then its inner face lit from below by
    // the fire, then the dark where it turns away (no bars across the hollow)
    g.save();
    coBody()(g);
    g.lineWidth = 30;
    g.strokeStyle = coIronRamp(g, -0.02);
    g.stroke();
    g.restore();
    texture(g, 'cast', box, 0.3, 1.2);
    g.save();
    coBody(17)(g);
    g.lineWidth = 9;
    g.strokeStyle = lin(g, 0, 20, 0, 250, [[0, '#1a1214'], [0.55, '#4a1e12'], [0.85, '#b04a18'], [1, '#ff8a2a']]);
    g.stroke();
    g.restore();
    softStroke(g, (c) => coBody(21)(c), rgba('#000000', 0.55), 2.5, 2);
    streak(g, (c) => coBody(13)(c), 1, 0.18, LIGHT.key);
    coRound(g, box, 0.5);
  });
  // ——— the firebox: a bed of coals glowing in the bottom of the toe ———
  clip(g, coBody(20), () => {
    g.save();
    g.translate(CX, 238);
    g.scale(1, 0.3);
    g.fillStyle = rad(g, 0, 0, 4, 0, 0, 104, [[0, rgba('#fff4c0', 1)], [0.3, rgba('#ffb347', 0.95)], [0.65, rgba('#e0501a', 0.7)], [1, rgba('#5a1208', 0)]]);
    g.fillRect(-120, -120, 240, 240);
    g.restore();
    const r = rng(77);
    for (let i = 0; i < 38; i++) {
      // heaped in the middle, lower and smaller at the sides
      const u = (r() + r() - 1) * 0.95;
      const x = CX + u * 92;
      const y = 231 + Math.abs(u) * 10 - (1 - Math.abs(u)) * 6 + (r() - 0.5) * 12;
      const rr = (7 + r() * 7) * (1 - Math.abs(u) * 0.35);
      g.beginPath();
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * Math.PI * 2 + r() * 0.6;
        const q = rr * (0.7 + r() * 0.4);
        if (j) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7);
        else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7);
      }
      g.closePath();
      // a coal: dark on top, glowing from beneath and through its cracks
      g.fillStyle = lin(g, 0, y - rr, 0, y + rr, [[0, '#120806'], [0.55, '#3a1408'], [1, '#c8501a']]);
      g.fill();
      g.lineWidth = 1.3;
      g.strokeStyle = rgba(r() < 0.4 ? '#ffe08a' : '#ff8a2a', 0.85);
      g.stroke();
    }
    for (let i = 0; i < 22; i++) glowDot(g, CX + (r() - 0.5) * 170, 228 + r() * 20, 1.8 + r() * 3, r() < 0.5 ? '#fff0b0' : '#ff8a2a', 0.85);
  });
  // ——— embers and sparks drifting up through the dark ———
  clip(g, coBody(14), () => {
    const r = rng(31);
    for (let i = 0; i < 26; i++) {
      const y = 50 + r() * 170;
      glowDot(g, CX + (r() - 0.5) * 150, y, 1.6 + r() * 2.6 * (y / 220), r() < 0.4 ? '#ffd27a' : '#ff8a3d', 0.3 + (y / 230) * 0.6);
    }
  });
  // ——— the door and the shell's lames, bottom first (the still art's; in play they're live parts) ———
  if (!o.live) {
    coPaintDoor(g);
    for (let i = CO_LAMES.length - 1; i >= 0; i--) coLame(g, i);
  }
  // ——— the collar: a heavy riveted ring the leg drops into ———
  clip(g, coCollar, () => {
    g.fillStyle = lin(g, 0, -7, 0, 23, [[0, CO.lit], [0.45, CO.iron], [1, CO.dark]]);
    g.fillRect(box.x, -9, box.w, 34);
    texture(g, 'cast', box, 0.4, 1.2);
    g.fillStyle = rgba('#000000', 0.4);
    g.fillRect(CX - 71, 18, 142, 5);
  });
  for (let i = 0; i < 6; i++) coRivet(g, CX - 50 + i * 20, 8, 2.4);
  // ——— the hobnailed sole ———
  contact(g, (c) => {
    coSole(c);
    c.fill();
  }, 0.6, 2, 3, '#000000');
  clip(g, coSole, () => {
    g.fillStyle = lin(g, CX - 110, 200, CX + 60, 268, [[0, '#62676f'], [0.35, '#343840'], [1, '#121317']]);
    g.fillRect(box.x, 196, box.w, 74);
    texture(g, 'cast', box, 0.5, 1.2);
  });
  // the welt's lit edge, and the hobnails round the tread
  streak(g, (c) => {
    c.moveTo(CX - 120, 190);
    c.bezierCurveTo(CX - 112, 246, CX - 60, 266, CX, 266);
    c.bezierCurveTo(CX + 60, 266, CX + 112, 246, CX + 120, 190);
  }, 1.4, 0.3, LIGHT.key);
  for (let i = 0; i <= 8; i++) {
    const [x, y] = coTread(-0.85 + (i / 8) * 1.7);
    coRivet(g, x, y, 2.4, '#5a6068');
  }
  ao(g, CX, 26, 70, 6, 0.4);
  lightAll(sil, 0.45, 22, 0.6);
  sil.finish(CO.ink);
}

registerStyle('colossus', {
  contactY: 266,
  halfWidth: 112,
  leg: { kind: 'iron', hw: 62, join: 'into' },
  // (drawn in this order, bottom first, so each piece laps over the one below it: the lip, the door, then the toe,
  // instep and shaft lames; each hinges on its top edge)
  parts: {
    lip: { box: { x: CX - 130, y: 182, w: 260, h: 122 }, frames: 1, pivot: CO_LIP_PIVOT, draw: (ctx: Ctx) => coLip(ctx) },
    door: { box: { x: CX - 100, y: 186, w: 200, h: 72 }, frames: 1, pivot: CO_DOOR_PIVOT, draw: (ctx: Ctx) => coPaintDoor(ctx) },
    // (each lame's forge heat sits just over it, under the lame above)
    ...Object.fromEntries(
      [...CO_LAMES.keys()].reverse().flatMap((i) => [
        [`lame${i}`, { box: CO_LAMES[i].box, frames: 1, pivot: CO_LAMES[i].pivot, draw: (ctx: Ctx) => coLame(ctx, i) }],
        [`lameHot${i}`, { box: CO_LAMES[i].box, frames: 1, pivot: CO_LAMES[i].pivot, draw: (ctx: Ctx) => coLameHot(ctx, i) }],
      ]),
    ),
  },
  draw(ctx, _art, _p, o) {
    drawColossus(ctx, o);
  },
});

// ════════════════════════════ GHOST OF FEET PAST ════════════════════════════

/** The shackle's chain hangs from this link (a live part: it swings). */
export const GHOST_CHAIN = { x: CX - 54, y: 50 };
const CHAIN_LINKS = 6;

function paintChain(g: Ctx, metal: string, ink?: string): void {
  for (let i = 0; i < CHAIN_LINKS; i++) {
    const x = GHOST_CHAIN.x - 6 - i * 3;
    const y = GHOST_CHAIN.y + 8 + i * 15;
    const edge = i % 2 === 1;
    const rx = edge ? 3.5 : 8;
    g.save();
    if (ink) {
      g.lineWidth = (edge ? 4.5 : 3.6) + 2.6;
      g.strokeStyle = ink;
      g.beginPath();
      g.ellipse(x, y, rx - 1.5, 8.5, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.lineWidth = edge ? 4.5 : 3.6;
    g.strokeStyle = lin(g, x - rx, y - 10, x + rx, y + 10, [
      [0, mix(metal, '#ffffff', 0.5)],
      [0.5, metal],
      [1, shade(metal, -0.55)],
    ]);
    g.beginPath();
    g.ellipse(x, y, rx - 1.5, 8.5, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  // the last link snapped open
  const lx = GHOST_CHAIN.x - 6 - (CHAIN_LINKS - 1) * 3;
  const ly = GHOST_CHAIN.y + 8 + (CHAIN_LINKS - 1) * 15;
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillRect(lx + 2, ly + 2, 10, 8);
  g.restore();
}

function drawGhost(ctx: Ctx, art: FootArt, p: Pose, o: Opts): void {
  const skin = art.skin;
  const nails = art.nails ?? '#8fc7ff';
  const f = paintBare(ctx, { skin, nails, shadowTint: '#2a3aa8', pores: 0.08, detail: 0.5 }, p);
  const g = f.sil.g;
  const box = f.box;
  if (o.emissive || o.heat) {
    // the spectral glow from inside (emissive) or the cold flame (heat): both glow-only layers over the foot
    g.clearRect(-3000, -3000, 6000, 6000);
    if (o.heat) {
      heatLayer(f.sil, box, { seed: 53, y0: 280, y1: 0, hot: '#f2fdff', mid: '#7fd8ff', deep: '#3a4aff' });
      return;
    }
    f.sil.edge(rgba('#9fe0ff', 0.9), 16, 0, 0);
    for (const t of f.toes) {
      const [nx, ny] = onToe(t, Math.PI / 2);
      glowDot(g, nx, ny - t.ry * 0.35, t.rx * 0.7, nails, 0.7);
    }
    for (const [x, y, s] of GHOST_FACES) for (const dx of [-6, 6]) glowDot(g, x + dx * s, y - 4 * s, 4.5 * s, '#c8f0ff', 0.55);
    glowFinish(f.sil);
    return;
  }
  // translucency: the light passes through the edges and pools inside, cold and blue
  f.sil.edge(rgba('#e8f8ff', 0.55), 18, 0, 0, 'screen');
  g.fillStyle = rad(g, CX - 10, 120, 10, CX, 140, 150, [
    [0, rgba('#ffffff', 0.25)],
    [0.6, rgba('#a8d8ff', 0.1)],
    [1, rgba('#3a4aa8', 0.2)],
  ]);
  g.fillRect(box.x, box.y, box.w, box.h);
  // ectoplasm swirling inside, and faces of feet past drifting in it
  const r = rng(hashStr('ghost-swirl'));
  for (let i = 0; i < 7; i++) {
    const x0 = CX - 70 + r() * 140;
    const y0 = 20 + r() * 170;
    softStroke(g, (c) => {
      c.moveTo(x0, y0);
      c.bezierCurveTo(x0 + 30 * (r() - 0.5) * 2, y0 + 20, x0 + 40 * (r() - 0.5), y0 + 40, x0 + 20 * (r() - 0.5), y0 + 60);
    }, rgba(r() < 0.5 ? '#ffffff' : '#7fc8ff', 0.18), 6 + r() * 6, 4);
  }
  for (const [x, y, s] of GHOST_FACES) {
    softFill(g, ellipsePath(x, y, 22 * s, 26 * s), rgba('#ffffff', 0.12), 6);
    for (const dx of [-6, 6]) softFill(g, ellipsePath(x + dx * s, y - 4 * s, 3.4 * s, 4.6 * s), rgba('#1a2a6a', 0.4), 1.5);
    softFill(g, ellipsePath(x, y + 9 * s, 3.6 * s, 5.4 * s), rgba('#1a2a6a', 0.36), 1.5);
  }
  // the shackle: a band of ghostly iron round the ankle
  const cuff: PathFn = (c) => {
    c.beginPath();
    c.moveTo(CX - 58, 34);
    c.quadraticCurveTo(CX, 46, CX + 60, 34);
    c.lineTo(CX + 62, 56);
    c.quadraticCurveTo(CX, 68, CX - 60, 56);
    c.closePath();
  };
  contact(g, (c) => {
    cuff(c);
    c.fill();
  }, 0.5, 3, 4);
  const metal = '#7a90a8';
  fill(g, cuff, lin(g, CX - 60, 34, CX + 60, 66, [
    [0, mix(metal, '#ffffff', 0.45)],
    [0.35, metal],
    [1, shade(metal, -0.55)],
  ]));
  clip(g, cuff, () => {
    texture(g, 'cast', box, 0.5, 1.2);
    blotches(g, { x: CX - 62, y: 30, w: 124, h: 40 }, '#3a6a8a', 0.45, 6, 0.55, 0.1, 57);
    spec(g, CX - 30, 42, 26, 4, 0.5, 0.05);
  });
  for (const x of [CX - 40, CX + 40]) rivet(g, x, x < CX ? 48 : 48, 3.6, '#a8c0d8');
  // the ring the chain hangs from
  g.save();
  g.lineWidth = 4;
  g.strokeStyle = lin(g, GHOST_CHAIN.x - 8, GHOST_CHAIN.y - 8, GHOST_CHAIN.x + 8, GHOST_CHAIN.y + 8, [
    [0, '#d8e8f8'],
    [1, '#3a4a5a'],
  ]);
  g.beginPath();
  g.arc(GHOST_CHAIN.x, GHOST_CHAIN.y, 7, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  if (!o.live) paintChain(g, metal, '#1a2638');
  bareOutline(f, mix(inkOf(skin), '#3a5aa8', 0.4));
  if (!o.live) {
    // still art: the cold mist pooling under the toes
    softFill(ctx, ellipsePath(CX, 262, 100, 16), rgba('#cfe9ff', 0.18), 8);
  }
}

/** Faces of feet past, drifting inside the ghost: x, y, size. */
const GHOST_FACES: [number, number, number][] = [
  [CX - 34, 108, 0.9],
  [CX + 40, 150, 0.75],
  [CX + 8, 196, 0.6],
];

registerStyle('phantomking', {
  rig: { from: 140, to: 162 },
  leg: { kind: 'skin', hw: 50, join: 'blend', fade: 26 },
  parts: {
    chain: {
      box: { x: GHOST_CHAIN.x - 40, y: GHOST_CHAIN.y - 6, w: 54, h: CHAIN_LINKS * 15 + 22 },
      frames: 1,
      pivot: [GHOST_CHAIN.x, GHOST_CHAIN.y],
      draw: (g) => paintChain(g, '#7a90a8', '#1a2638'),
    },
  },
  draw(ctx, art, p, o) {
    drawGhost(ctx, art, p, o);
  },
});
