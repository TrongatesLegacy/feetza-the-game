// Act 7's new feet, drawn (their rules are src/core/acts/act7b.ts): the speedster's fake, the sidekick's plasters, the
// Ebony Toe's threads on your peel, the brute's glass cracking and SHATTERED!, the trooper's blaster charging, its
// target ring and its bolts, the feet's deaths, and their voices, from the 'act7b' beats. Looks only. Cosmetic
// randomness is crand. (The feet's own life in play, the speedster's blur, the sidekick's cape, the pack's claws, the
// trooper's blaster glow, the herald's drifting shards and the brute's cracks, is src/content/styleLive/act7.ts.)

import Phaser from 'phaser';
import { type Act7bBeat, type Bolt, MUZZLE } from '../../../core/acts/act7b';
import { save } from '../../../systems/save';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from '../bosses/index';
import { impactWord } from './act7';

const RED = 0xff3a2a;
const CYAN = 0x4ad8ff;
const VIOLET = 0xa07aff;
const GLASS = 0xb8a8ff;

const reduced = () => save.settings.reducedMotion;

/** The muzzle where it's drawn now (it rides the foot's rig). */
const muzzle = (f: Foot): [number, number] => f.styleWorld(MUZZLE[0], MUZZLE[1]);

// ——— the trooper's charge: a glow building at the muzzle and the target ring on its pizza ———

interface Charge {
  glow: Phaser.GameObjects.Image;
  core: Phaser.GameObjects.Image;
  ret: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image;
  p: Pizza;
}
const charges = new WeakMap<Foot, Charge>();

function dropCharge(f: Foot, v: Arena, spoiled: boolean): void {
  const c = charges.get(f);
  if (!c) return;
  charges.delete(f);
  for (const o of [c.glow, c.core, c.ret, c.ring]) v.sc.tweens.killTweensOf(o);
  if (spoiled) {
    const [x, y] = muzzle(f);
    v.fx.puff(x, y, 5);
    v.quip(f.x, Math.max(260, f.cy - 150), 'SHOT SPOILED!', '#9af0ff', 32);
    v.sfx('sfx_zap', { volume: 0.35, rate: 0.6, throttle: 200 });
  }
  for (const o of [c.glow, c.core, c.ret, c.ring]) v.sc.tweens.add({ targets: o, alpha: 0, duration: 160, onComplete: () => o.destroy() });
}

// ——— the bolts in flight ———

const bolts = new WeakMap<Bolt<Foot>, Phaser.GameObjects.Container>();

function boltPic(v: Arena, b: Bolt<Foot>): Phaser.GameObjects.Container {
  const sc = v.sc;
  const ang = Math.atan2(b.to.y - b.from.y, b.to.x - b.from.x);
  // a long cyan glow, a hotter sheath and a white-hot core, pointing where it's going
  const halo = sc.add.image(0, 0, 'glow').setTint(CYAN).setBlendMode(Phaser.BlendModes.ADD).setScale(3.4, 1.1).setAlpha(0.9);
  const sheath = sc.add.image(0, 0, 'soft').setTint(0x9af4ff).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4, 0.62);
  const core = sc.add.image(0, 0, 'soft').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setScale(1.5, 0.3);
  const c = sc.add.container(b.at.x, b.at.y, [halo, sheath, core]).setRotation(ang);
  v.fxLayer.add(c);
  if (!reduced()) sc.tweens.add({ targets: halo, scaleY: 1.4, alpha: 1, duration: 70, yoyo: true, repeat: -1 });
  return c;
}

choreo<Act7bBeat<Foot, Pizza>>('act7b', {
  sfx: ({ key, o }, v) => v.sfx(key, o),
  feint: ({ f }, v) => {
    v.sfx('sfx_speedsterfeint', { volume: 0.8, throttle: 300 });
    // a red streak where it faked, left behind as it snaps back up
    for (let i = 0; i < 5; i++) v.fx.trail(f.cx + (crand() - 0.5) * 60 * f.scale, f.cy + 40 + i * 26, 0xff6a4a);
    v.fx.lightning(f.cx - 50 * f.scale, f.cy + 70, f.cx + 40 * f.scale, f.cy + 150);
  },
  patch: ({ f }, v) => {
    v.sfx('sfx_sidekickpatch', { volume: 0.75, throttle: 1800 });
    v.fx.ring(f.cx, f.cy, 0x7dff9a, 0.8, 0.45);
  },
  pull: ({ f, on }, v) => {
    if (on) {
      v.sfx('sfx_ebonytoepull', { volume: 0.8, throttle: 1500 });
      return;
    }
    threads.get(f)?.destroy();
    threads.delete(f);
  },
  pulling: ({ f, dt }, v) => drawThreads(v, f, dt),
  crack: ({ f }, v) => {
    v.sfx('sfx_obsidiancrack', { volume: 0.45, rate: 1.2, throttle: 120 });
    for (let i = 0; i < 5; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 120 * f.scale, f.cy + 50 * f.scale + (crand() - 0.5) * 50, GLASS, 0.35);
  },
  shatter: ({ f }, v) => {
    v.quip(f.x, Math.max(260, f.cy - 170), 'SHATTERED!', '#d8ccff', 40);
    v.sfx('sfx_obsidiancrack');
    v.fx.ring(f.cx, f.cy + 30 * f.scale, GLASS, 1.3, 0.5);
    for (let i = 0; i < 10; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 180 * f.scale, f.cy + 40 * f.scale + (crand() - 0.5) * 80, i % 2 ? GLASS : 0x2a2436, 0.5);
    impactWord(v, f.cx, f.cy - 60, 1, 'KRSSH!');
    v.shake(140, 0.004);
  },
  charge: ({ f, p }, v) => {
    dropCharge(f, v, false);
    const sc = v.sc;
    const [x, y] = muzzle(f);
    const glow = sc.add.image(x, y, 'glow').setTint(CYAN).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setAlpha(0.4);
    const core = sc.add.image(x, y, 'soft').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.05);
    // the target ring locks onto the pizza it will hit: it closes in as the charge builds
    const ret = sc.add.image(p.x, p.surfaceY - 30, 'p_reticle').setScale(1.1).setAlpha(0).setTint(0x9af4ff);
    const ring = sc.add.image(p.x, p.surfaceY - 30, 'glow').setTint(CYAN).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2, 0.8).setAlpha(0);
    v.fxLayer.add([ring, ret, glow, core]);
    sc.tweens.add({ targets: ret, alpha: 0.95, duration: 160 });
    charges.set(f, { glow, core, ret, ring, p });
    v.sfx('sfx_chitoericharge', { volume: 0.75, throttle: 200 });
  },
  charging: ({ f, k }, v) => {
    const c = charges.get(f);
    if (!c) return;
    const [x, y] = muzzle(f);
    const pulse = reduced() ? 1 : 0.85 + Math.sin(v.now() * 30) * 0.15;
    c.glow.setPosition(x, y).setScale((0.25 + k * 0.95) * pulse).setAlpha(0.4 + k * 0.55);
    c.core.setPosition(x, y).setScale(0.05 + k * 0.32);
    c.ret.setScale(1.1 - k * 0.5).setRotation(k * 2.2);
    c.ring.setAlpha(k * 0.55);
    // sparks drawn into the muzzle as it fills
    if (!reduced() && crand() < 0.5) {
      const a = crand() * Math.PI * 2;
      v.fx.propTrail(x + Math.cos(a) * 46, y + Math.sin(a) * 46, CYAN, 0.25);
    }
  },
  chargeOff: ({ f, spoiled }, v) => dropCharge(f, v, spoiled),
  fired: ({ b }, v) => {
    const c = charges.get(b.f);
    if (c) {
      // the ring stays on its pizza until the bolt lands; the muzzle flashes
      charges.delete(b.f);
      for (const o of [c.glow, c.core]) v.sc.tweens.add({ targets: o, scale: o.scale * 1.8, alpha: 0, duration: 140, onComplete: () => o.destroy() });
      rings.set(b, [c.ret, c.ring]);
    }
    bolts.set(b, boltPic(v, b));
    v.fx.ring(b.from.x, b.from.y, CYAN, 0.5, 1);
    v.sfx('sfx_chitoerishot', { volume: 0.85, throttle: 60 });
  },
  boltAt: ({ b }, v) => {
    const pic = bolts.get(b);
    if (!pic) return;
    pic.setPosition(b.at.x, b.at.y);
    if (!reduced() && crand() < 0.7) v.fx.trail(b.at.x - Math.cos(pic.rotation) * 30, b.at.y - Math.sin(pic.rotation) * 30, CYAN);
  },
  boltLanded: ({ b, hit }, v) => {
    clearBolt(v, b);
    if (!hit) return;
    v.fx.ring(b.to.x, b.to.y, CYAN, 1.3, 0.4);
    v.fx.lightning(b.to.x - 70, b.to.y - 40, b.to.x + 60, b.to.y + 10);
    v.sfx('sfx_zap', { volume: 0.7, rate: 0.8, throttle: 120 });
    v.shake(90, 0.004);
    impactWord(v, b.to.x, b.to.y - 120, 1, 'ZZAK!');
  },
  boltReturned: ({ b }, v) => {
    const pic = bolts.get(b);
    const x = pic?.x ?? b.at.x;
    const y = pic?.y ?? b.at.y;
    clearBolt(v, b);
    v.fx.impact(x, y, true);
    v.sfx('sfx_slap_2', { volume: 0.8 });
    v.quip(x, y - 60, 'DEFLECTED!', '#7dff9a', 34);
  },
  // smacked with its trooper gone (or out of reach): it sputters out where it was: a white flash, the bolt flickering
  // and shrinking away for a moment, and a shower of sparks falling off it
  boltFizzled: ({ b }, v) => {
    const pic = bolts.get(b);
    const x = pic?.x ?? b.at.x;
    const y = pic?.y ?? b.at.y;
    // (the bolt's picture is kept a moment for its flicker; the rings go as usual)
    bolts.delete(b);
    clearBolt(v, b);
    const sc = v.sc;
    if (pic) {
      sc.tweens.add({ targets: pic, scale: pic.scale * 0.25, duration: 260, ease: 'Quad.In', onComplete: () => pic.destroy() });
      if (!reduced()) sc.tweens.add({ targets: pic, alpha: 0.15, duration: 45, yoyo: true, repeat: 2 });
      else sc.tweens.add({ targets: pic, alpha: 0, duration: 260 });
    }
    const flash = sc.add.image(x, y, 'glow').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setScale(1.5).setAlpha(0.95);
    v.fxLayer.add(flash);
    sc.tweens.add({ targets: flash, scale: 0.6, alpha: 0, duration: 160, ease: 'Quad.Out', onComplete: () => flash.destroy() });
    v.fx.ring(x, y, CYAN, 0.6, 0.35);
    v.fx.puff(x, y, 4);
    for (let i = 0; i < (reduced() ? 3 : 8); i++) {
      const spark = sc.add.image(x, y, 'soft').setTint(i % 2 ? 0xffffff : 0x9af4ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.16 + crand() * 0.08);
      v.fxLayer.add(spark);
      sc.tweens.add({
        targets: spark,
        x: x + (crand() - 0.5) * 140,
        y: y + 50 + crand() * 90,
        scale: 0.03,
        alpha: 0,
        duration: 380 + crand() * 220,
        ease: 'Quad.In',
        onComplete: () => spark.destroy(),
      });
    }
    v.sfx('sfx_zap', { volume: 0.4, rate: 0.5, throttle: 120 });
    v.quip(x, y - 60, 'FIZZLE…', '#9af0ff', 30);
  },
  killFx: ({ f, kind }, v) => {
    const s = f.scale;
    if (kind === 'speedster') {
      for (let i = 0; i < 6; i++) v.fx.trail(f.cx + (crand() - 0.5) * 120 * s, f.cy + (crand() - 0.5) * 80 * s, RED);
      v.fx.puff(f.cx, f.cy + 40 * s, 5);
    } else if (kind === 'sidekick') {
      for (let i = 0; i < 5; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 110 * s, f.cy + (crand() - 0.5) * 70 * s, i % 2 ? 0xf2c230 : 0xf4e8d0, 0.45);
      v.fx.puff(f.cx, f.cy + 30 * s, 4);
    } else if (kind === 'outrunner') {
      v.fx.puff(f.cx, f.cy + 30 * s, 5);
      for (let i = 0; i < 3; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 70 * s, f.cy + (crand() - 0.5) * 50 * s, 0xd8dccc, 0.35);
    } else if (kind === 'chitoeri') {
      dropCharge(f, v, false);
      v.fx.lightning(f.cx - 50 * s, f.cy - 30 * s, f.cx + 60 * s, f.cy + 30 * s);
      v.fx.ring(f.cx, f.cy, CYAN, 0.9, 0.5);
      v.fx.puff(f.cx + 70 * s, f.cy, 4);
    } else if (kind === 'ebonytoe') {
      threads.get(f)?.destroy();
      threads.delete(f);
      v.fx.ring(f.cx, f.cy, VIOLET, 1, 0.5);
      for (let i = 0; i < 6; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 140 * s, f.cy + (crand() - 0.5) * 100 * s, i % 2 ? 0xc8ccd8 : VIOLET, 0.4);
    } else {
      v.fx.ring(f.cx, f.cy + 40 * s, GLASS, 1.1, 0.5);
      for (let i = 0; i < 8; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 160 * s, f.cy + 40 * s + (crand() - 0.5) * 70, i % 2 ? GLASS : 0x1e1a28, 0.5);
      v.shake(140, 0.004);
    }
  },
});

/** The target rings a bolt in flight leaves on its pizza until it lands. */
const rings = new WeakMap<Bolt<Foot>, Phaser.GameObjects.Image[]>();

function clearBolt(v: Arena, b: Bolt<Foot>): void {
  const pic = bolts.get(b);
  bolts.delete(b);
  pic?.destroy();
  for (const o of rings.get(b) ?? []) {
    v.sc.tweens.killTweensOf(o);
    v.sc.tweens.add({ targets: o, alpha: 0, duration: 160, onComplete: () => o.destroy() });
  }
  rings.delete(b);
}

// ——— the Ebony Toe's threads: violet strands from its toe to your peel while its pull holds ———

const threads = new WeakMap<Foot, Phaser.GameObjects.Graphics>();

function drawThreads(v: Arena, f: Foot, _dt: number): void {
  let g = threads.get(f);
  if (!g || !g.active) {
    g = v.sc.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    v.fxLayer.add(g);
    threads.set(f, g);
  }
  g.clear();
  const [x0, y0] = f.styleWorld(110, 236);
  const to = v.peelPoint();
  const t = v.now();
  const wob = reduced() ? 0 : 1;
  for (let i = 0; i < 3; i++) {
    const ph = t * (2.4 + i * 0.7) + i * 2.1;
    const mx = (x0 + to.x) / 2 + Math.sin(ph) * 46 * wob;
    const my = (y0 + to.y) / 2 + Math.cos(ph * 1.3) * 36 * wob - 30;
    const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(x0, y0), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(to.x, to.y));
    g.lineStyle(9 - i * 2, VIOLET, 0.16);
    curve.draw(g, 24);
    g.lineStyle(2.4, i === 0 ? 0xe8dcff : 0xc0a8ff, 0.7 - i * 0.15);
    curve.draw(g, 24);
  }
  g.fillStyle(VIOLET, 0.35).fillCircle(to.x, to.y, 26 + Math.sin(t * 9) * 4 * wob);
}
