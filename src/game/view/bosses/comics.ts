// The choreography of the comic heroes' nemesis minis (src/core/bosses/comics.ts): the Red Sole, Venomnom and the
// Cheetoe, played from their beats, with the act's comic print (speech bubbles and impact words: src/game/view/acts/act7.ts).
// Looks only: nothing here changes the state, apart from the hand-overs the fights read back as they always did (the
// Cosmic Crouton bobs on a Phaser tween of its place; Venomnom's tongue starts from its mouth as drawn: `Lash.sx`, `sy`)
// and the boasts' timing (a cosmetic draw, as it always was: `Taunt`). Cosmetic randomness is crand.
//
// Their arenas (src/content/art/scene-redsole.ts, scene-venomnom.ts, scene-cheetoe.ts) listen to these beats too
// (`BossViews.on`).

import Phaser from 'phaser';
import { NOM_MOUTH } from '../../../content/art/comics';
import { W } from '../../../config';
import type { CheetoeBeat, Claws, Cube, Lash, RedSoleBeat, VenomnomBeat } from '../../../core/bosses/comics';
import { SAFE_TOP } from '../../../core/bosses/nzkit';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import { bubble, impactWord } from '../acts/act7';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { propImage } from './kit';
import { scatter, shatter, timerRing } from './nzkit';

/** A glowing column down a pizza's lane, from y0 to the pizza (a strike's tell). Returns its remover. */
function laneColumn(v: Arena, p: Pizza, y0: number, color: number): () => void {
  const col = v.sc.add.graphics();
  v.underLayer.add(col);
  col.fillStyle(color, 0.12).fillRoundedRect(p.x - 60, y0, 120, p.surfaceY - y0, 30);
  col.lineStyle(4, color, 0.5).strokeRoundedRect(p.x - 60, y0, 120, p.surfaceY - y0, 30);
  v.sc.tweens.add({ targets: col, alpha: { from: 0.4, to: 1 }, duration: 220, yoyo: true, repeat: -1 });
  return () => col.destroy();
}

/** A straight energy beam between two points that fades out. */
function beamFx(v: Arena, x0: number, y0: number, x1: number, y1: number, color: number, width = 40): void {
  const g = v.sc.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
  v.fxLayer.add(g);
  for (const [w, c, al] of [
    [width * 2, color, 0.3],
    [width, color, 0.8],
    [width * 0.35, 0xffffff, 1],
  ] as const) {
    g.lineStyle(w, c, al);
    g.lineBetween(x0, y0, x1, y1);
  }
  v.sc.tweens.add({ targets: g, alpha: 0, duration: 420, ease: 'Quad.In', onComplete: () => g.destroy() });
}

const quipY = (f: Foot, dy: number) => Math.max(SAFE_TOP + 40, f.cy - dy);

// ——— THE RED SOLE ———

const cubes = new WeakMap<Cube<Pizza>, { unCol: () => void; ring?: () => void }>();

/** The Cosmic Crouton's column and countdown go. */
const cubeOff = (c: Cube<Pizza>) => {
  const pic = cubes.get(c);
  if (!pic) return;
  pic.unCol();
  pic.ring?.();
};

choreo<RedSoleBeat<Foot, Pizza>>('redsole', {
  cube: ({ c }, v) => {
    v.sfx('sfx_redsole_cube');
    cubes.set(c, { unCol: laneColumn(v, c.p, c.y, 0x5fb8ff) });
  },
  cubeUp: ({ c, at }, v) => {
    // (its bob moves where it's hit: on Phaser's time, as it always was)
    v.sc.tweens.add({ targets: at, y: c.y - 12, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const pic = cubes.get(c);
    if (pic) pic.ring = timerRing(v, () => (c.live ? { x: c.x, y: c.y } : null), 110, 0x5fb8ff, () => 1 - (v.now() - c.t0) / c.sec);
  },
  cubeOff: ({ c }) => cubeOff(c),
  cubeEnd: ({ c }) => cubeOff(c),
  backfire: () => {},
  kzzak: ({ c, f }, v) => {
    beamFx(v, c.x, c.y, f.cx, f.cy, 0x5fb8ff);
    v.fx.explosion(f.cx, f.cy, 140);
    impactWord(v, f.cx, f.cy - 60, 1.6, 'KZZAK!');
  },
  beam: (_e, v) => v.sfx('sfx_redsole_beam'),
  beamed: ({ c }, v) => {
    beamFx(v, c.x, c.y, c.p.x, c.p.surfaceY - 20, 0x5fb8ff, 60);
    v.shake(300, 0.01);
  },
  hydrant: ({ f }, v) => {
    v.quip(W / 2, SAFE_TOP + 70, 'HAIL HYDRANT!', '#ff5a4a', 50);
    bubble(v, 'CUT OFF ONE SLICE… TWO MORE SHALL TAKE ITS PLACE!', f, 2200);
  },
  turret: (_e, v) => v.sfx('sfx_redsole_turret'),
  turretUp: ({ t, prop }) => {
    if (t.side > 0) propImage(prop)?.setFlipX(true);
  },
  rattle: ({ prop }, v) => {
    const img = propImage(prop);
    if (img) v.sc.tweens.add({ targets: img, angle: { from: -6, to: 6 }, duration: 70, yoyo: true, repeat: 4 });
  },
  spray: ({ t, p }, v) => {
    v.sfx('sfx_redsole_spray', { throttle: 200 });
    const jet = v.sc.add.graphics();
    v.fxLayer.add(jet);
    const nx = t.x - t.side * 50;
    const ny = t.y - 20;
    for (const [w, c, al] of [
      [22, 0x5fb8ff, 0.4],
      [10, 0xd8f4ff, 0.9],
    ] as const) {
      jet.lineStyle(w, c, al);
      jet.beginPath();
      for (let i = 0; i <= 16; i++) {
        const k = i / 16;
        jet.lineTo(nx + (p.x - nx) * k, ny + (p.surfaceY - 30 - ny) * k - Math.sin(k * Math.PI) * 160);
      }
      jet.strokePath();
    }
    v.sc.tweens.add({ targets: jet, alpha: 0, duration: 500, onComplete: () => jet.destroy() });
    v.fx.puff(p.x, p.surfaceY - 30, 8);
  },
  capped: () => {},
  march: ({ f }, v) => {
    v.sfx('sfx_redsole_laugh');
    bubble(v, 'MARCH!', f, 1200);
  },
  goose: (_e, v) => v.sfx('sfx_redsole_march'),
  stomp: (_e, v) => v.sfx('sfx_redsole_stomp'),
  krunch: ({ p }, v) => {
    v.shake(300, 0.012);
    impactWord(v, p.x, p.surfaceY - 160, 1.3, 'KRUNCH!');
  },
  halted: ({ f }, v) => v.quip(f.x, quipY(f, 170), 'MARCH HALTED!', '#7dff9a', 44),
  intro: ({ f }, v) => bubble(v, 'I HAVE SEEN THE FUTURE, CAPTAIN. YOU ARE NOT IN IT.', f, 2400),
  laugh: (_e, v) => v.sfx('sfx_redsole_laugh'),
  taunt: ({ f, t }, v) => {
    t.next = 11 + crand() * 6;
    bubble(v, cpick(['THE CRUMB SHALL RISE!', 'YOU ARE A RELIC, CAPTAIN.', 'HAIL HYDRANT!'])!, f);
  },
  death: ({ f }, v) => {
    v.sfx('sfx_redsole_death');
    shatter(v, f, { burst: 0xff3a2a, tint: 0xffd8d0, n: 9 });
    scatter(v, f.cx, f.cy, 'confetti', 16, { scale: 1.1, tints: [0xc8102e, 0x1e1c20, 0xf4efe6] });
    impactWord(v, f.cx, f.cy - 80, 2.2, 'KA-BLAM!');
    v.sc.time.delayedCall(400, () => bubble(v, 'HYDRANT… WILL… RETURN…', { x: f.x, y: f.cy - 160 }, 2000));
  },
});

// ——— VENOMNOM ———

/** Design point on a foot's art → screen (as drawn: the picture's scale). */
function onFoot(f: Foot, x: number, y: number, contactY: number): { x: number; y: number } {
  const s = f.type.scale;
  return { x: f.x + (x - 110) * s * f.root.scaleX, y: f.y + (y - contactY) * s * f.root.scaleY };
}
const mouth = (f: Foot) => onFoot(f, NOM_MOUTH.x, NOM_MOUTH.y, NOM_MOUTH.contact);

const lashes = new WeakMap<Lash<Foot, Pizza>, { drool: Phaser.Time.TimerEvent; g: Phaser.GameObjects.Graphics; tip: Phaser.GameObjects.Image }>();

choreo<VenomnomBeat<Foot, Pizza>>('venomnom', {
  lash: ({ l }, v) => {
    const { f } = l;
    v.sfx('sfx_venomnom_growl');
    v.quip(f.x, quipY(f, 170), 'HUNGRY…', '#b8b8ff', 38);
    // drool: the tell
    const drool = v.sc.time.addEvent({
      delay: 120,
      repeat: 8,
      callback: () => {
        const m = mouth(f);
        const d = v.sc.add.image(m.x + (crand() - 0.5) * 60, m.y, 'soft').setTint(0xd8d8ff).setScale(0.05, 0.1);
        v.fxLayer.add(d);
        v.sc.tweens.add({ targets: d, y: d.y + 90, alpha: 0, duration: 500, onComplete: () => d.destroy() });
      },
    });
    const g = v.sc.add.graphics();
    v.fxLayer.add(g);
    const tip = v.sc.add.image(0, 0, 'p_cm_tongue').setScale(0.6).setVisible(false);
    v.fxLayer.add(tip);
    lashes.set(l, { drool, g, tip });
  },
  droolStop: ({ l }) => {
    lashes.get(l)?.drool.remove();
  },
  // (the mouth as drawn, its squash and stretch included: the fight reads it back)
  tongueAim: ({ l }) => {
    l.sx = l.f.root.scaleX;
    l.sy = l.f.root.scaleY;
  },
  tongueDraw: ({ l, m }) => {
    const pic = lashes.get(l);
    if (!pic) return;
    const { g, tip } = pic;
    g.clear();
    const tx = l.at.x;
    const ty = l.at.y;
    const cx = (m.x + tx) / 2 + 80;
    const cy = Math.min(m.y, ty) - 60;
    for (const [w, c] of [
      [34, 0x2a1810],
      [26, 0xc8406a],
      [8, 0xff9ab8],
    ] as const) {
      g.lineStyle(w, c, 1);
      g.beginPath();
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = (1 - t) * (1 - t) * m.x + 2 * (1 - t) * t * cx + t * t * tx;
        const y = (1 - t) * (1 - t) * m.y + 2 * (1 - t) * t * cy + t * t * ty;
        g.lineTo(x, y);
      }
      g.strokePath();
    }
    tip.setVisible(true).setPosition(tx, ty).setRotation(Math.atan2(ty - cy, tx - cx));
  },
  tongueHide: ({ l }) => {
    const pic = lashes.get(l);
    if (!pic) return;
    pic.g.clear();
    pic.tip.setVisible(false);
  },
  tongueGone: ({ l }) => {
    const pic = lashes.get(l);
    if (!pic) return;
    pic.g.destroy();
    pic.tip.destroy();
  },
  tongue: (_e, v) => v.sfx('sfx_venomnom_tongue'),
  snatch: (_e, v) => v.sfx('sfx_venomnom_snatch'),
  cut: ({ l }, v) => {
    const tip = lashes.get(l)?.tip;
    v.sfx('sfx_venomnom_cut');
    if (!tip) return;
    v.fx.impact(tip.x, tip.y, true);
    impactWord(v, tip.x, tip.y - 60, 1.2, 'THWAP!');
  },
  bind: (_e, v) => v.sfx('sfx_venomnom_goo'),
  bound: ({ p }, v) => v.quip(p.x, p.surfaceY - 200, 'BOUND!', '#b8b8ff', 40),
  drain: (_e, v) => v.sfx('sfx_venomnom_drain', { throttle: 200 }),
  emitter: () => {},
  pulse: () => {},
  pulsed: ({ x, y }, v) => {
    // rings of sound across the screen
    for (let k = 0; k < 4; k++) v.sc.time.delayedCall(k * 120, () => v.fx.ring(x, y, 0x9ff0ff, 4 + k, 0.6));
    v.flash(200, 200, 240, 255);
    v.shake(400, 0.01);
  },
  melt: ({ copy }, v) => {
    v.sfx('sfx_venomnom_split');
    v.fx.puff(copy.x, copy.cy, 20);
  },
  shriek: ({ f }, v) => {
    v.sfx('sfx_venomnom_shriek');
    bubble(v, 'TOO LOUD! TOO LOUD!', f, 1600);
  },
  flashed: ({ f }) => f.flash(0x9ff0ff, 300),
  loud: (_e, v) => v.quip(W / 2, SAFE_TOP + 90, 'IT HATES LOUD NOISES!', '#9ff0ff', 40),
  split: ({ f }, v) => {
    v.sfx('sfx_venomnom_split');
    bubble(v, 'WE ARE VENOMNOM!', f, 1600);
  },
  splitOff: () => {},
  intro: ({ f }, v) => {
    for (let i = 0; i < 6; i++) v.fx.puff(f.x + (crand() - 0.5) * 300, f.y, 3);
    bubble(v, 'EYES. LUNGS. PIZZA.', f, 1800);
  },
  growl: (_e, v) => v.sfx('sfx_venomnom_growl'),
  taunt: ({ f, t }, v) => {
    t.next = 11 + crand() * 6;
    bubble(v, cpick(['TASTY LITTLE SLICES…', 'WE WANT THE SPIDER.', 'EYES. LUNGS. PIZZA.'])!, f);
  },
  death: ({ f }, v) => {
    v.sfx('sfx_venomnom_death');
    for (let k = 0; k < 4; k++) v.sc.time.delayedCall(k * 110, () => v.fx.ring(f.cx, f.cy, 0x9ff0ff, 3 + k, 0.6));
    shatter(v, f, { burst: 0x8a8aff, tint: 0x3a3a4a, n: 9 });
    scatter(v, f.cx, f.cy, 'soft', 24, { scale: 0.3, tints: [0x14141c, 0x2a2a3a] });
    impactWord(v, f.cx, f.cy - 80, 2.2, 'SPLURCH!');
    v.sc.time.delayedCall(300, () => bubble(v, 'WE… WILL… BE… BACK…', { x: f.x, y: f.cy - 160 }, 2000));
  },
});

// ——— THE CHEETOE ———

const tells = new WeakMap<Claws, Phaser.GameObjects.Graphics>();

choreo<CheetoeBeat<Foot, Pizza>>('cheetoe', {
  dash: (_e, v) => v.sfx('sfx_cheetoe_dash'),
  trail: ({ f }, v) => v.fx.trail(f.x, f.cy, 0xf0a040),
  dashed: ({ f, x0 }, v) => v.fx.puff(x0, f.cy, 4),
  pounce: (_e, v) => v.sfx('sfx_cheetoe_pounce'),
  pounced: ({ p }, v) => {
    v.shake(260, 0.01);
    impactWord(v, p.x, p.surfaceY - 160, 1.3, 'RRRAWR!');
  },
  scratch: (_e, v) => v.sfx('sfx_cheetoe_scratch'),
  crouch: (_e, v) => v.sfx('sfx_cheetoe_crouch'),
  spoiled: ({ f }, v) => {
    v.sfx('sfx_cheetoe_hiss');
    v.quip(f.x, quipY(f, 170), 'SPOILED!', '#7dff9a', 44);
  },
  claws: ({ c }, v) => {
    const tell = v.sc.add.graphics();
    v.fxLayer.add(tell);
    v.sfx('sfx_cheetoe_hiss');
    tell.clear();
    for (const [x0, y0, x1, y1] of c.lines) {
      tell.lineStyle(10, 0xff3a2a, 0.25);
      tell.lineBetween(x0, y0, x1, y1);
      tell.lineStyle(3, 0xff6a4a, 0.9);
      tell.lineBetween(x0, y0, x1, y1);
    }
    v.sc.tweens.add({ targets: tell, alpha: { from: 0.4, to: 1 }, duration: 120, yoyo: true, repeat: -1 });
    tells.set(c, tell);
  },
  clawsGone: ({ c }) => {
    tells.get(c)?.destroy();
  },
  frenzy: () => {},
  rake: ({ line: [x0, y0, x1, y1] }, v) => {
    v.sfx('sfx_cheetoe_slash', { throttle: 60 });
    const g = v.sc.add.graphics();
    v.fxLayer.add(g);
    for (const [w, c] of [
      [18, 0x2a1810],
      [10, 0xfff6e8],
    ] as const) {
      g.lineStyle(w, c, 1);
      g.lineBetween(x0, y0, x1, y1);
    }
    v.sc.tweens.add({ targets: g, alpha: 0, duration: 380, onComplete: () => g.destroy() });
  },
  hunt: (_e, v) => v.sfx('sfx_cheetoe_rustle'),
  hide: ({ f }, v) => v.quip(f.x, quipY(f, 170), 'NOW YOU SEE ME…', '#f0a040', 40),
  blink: ({ prop, hers }, v) => {
    const img = propImage(prop);
    if (img) v.sc.tweens.add({ targets: img, alpha: { from: 1, to: hers ? 0.35 : 0.6 }, duration: hers ? 900 : 260, yoyo: true, repeat: -1, delay: 300 });
  },
  fireflies: ({ s }, v) => {
    v.fx.puff(s.x, s.y, 10);
    v.quip(s.x, s.y - 80, 'JUST FIREFLIES!', '#b8ff7a', 32);
  },
  flush: (_e, v) => v.sfx('sfx_cheetoe_flush'),
  foundYou: ({ s }, v) => v.quip(s.x, s.y - 120, 'FOUND YOU!', '#7dff9a', 46),
  ambush: (_e, v) => v.sfx('sfx_cheetoe_hiss'),
  huntEnd: () => {},
  hiss: (_e, v) => v.sfx('sfx_cheetoe_hiss'),
  taunt: ({ f, t }, v) => {
    t.next = 11 + crand() * 6;
    bubble(v, cpick(['NINE LIVES. HOW MANY HAVE YOU?', 'FASTER THAN YOUR PEEL, PRINCESS.', 'SSSSST!'])!, f);
  },
  death: ({ f }, v) => {
    v.sfx('sfx_cheetoe_death');
    shatter(v, f, { burst: 0xf0a040, tint: 0xfff0d8, n: 9 });
    scatter(v, f.cx, f.cy, 'confetti', 18, { scale: 1.1, tints: [0xf0a040, 0x2a1810, 0xfff0d8] });
    impactWord(v, f.cx, f.cy - 80, 2.2, 'MRROWW!');
    v.sc.time.delayedCall(300, () => bubble(v, 'EIGHT… LIVES… LEFT…', { x: f.x, y: f.cy - 160 }, 2000));
  },
});
