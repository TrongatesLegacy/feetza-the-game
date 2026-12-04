// The hero variants' moves, drawn (their rules are src/core/acts/variants.ts): Kratos's fire trail and ember aura, the
// Endgame portals, Superpeel Prime's raking beams, the Infinity Beam, Gungnir, the symbiote's tendrils, the lasso's
// rings, from the hero kit's 'variants' act beats. Looks only. Cosmetic randomness is crand.

import Phaser from 'phaser';
import { TABLE_Y } from '../../../config';
import { clockOf } from '../../../core/clock';
import type { Fired, Portal, Roped, Spear, Tendril, VariantsBeat } from '../../../core/acts/variants';
import { audio } from '../../../systems/audio';
import { crand } from '../../../systems/cosmeticRandom';
import type { Foot } from '../../Foot';
import { heroChoreo, type HeroKitView } from '../../heroView';

/** Each firing's graphics (the fire trail, the beams, the Infinity Beam) and Superpeel Prime's eyes. */
const gfx = new WeakMap<Fired, Phaser.GameObjects.Graphics>();
const eyesOf = new WeakMap<Fired, Phaser.GameObjects.Image[]>();
const rings = new WeakMap<Portal, { ring: Phaser.GameObjects.Graphics; o: { r: number; a: number } }>();
const spears = new WeakMap<Spear, Phaser.GameObjects.Image>();
const tendrils = new WeakMap<Tendril, { g: Phaser.GameObjects.Graphics; ax: number }>();
const ropes = new WeakMap<Roped, Phaser.GameObjects.Image>();
/** Kratos's ember aura round the peel (one per kit view). */
const auras = new WeakMap<HeroKitView, Phaser.GameObjects.Image>();

const ADD = Phaser.BlendModes.ADD;

function drawPortal(o: Portal, ring: Phaser.GameObjects.Graphics, s: { r: number; a: number }, now: number): void {
  ring.clear();
  // a spinning ring of gold sparks round an amber rim
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + now * 6;
    ring.fillStyle(0xffd23f, 0.9 * s.a).fillCircle(o.x + Math.cos(a) * s.r, o.y + Math.sin(a) * s.r * 0.45, 5);
  }
  ring.lineStyle(6, 0xffb040, 0.7 * s.a).strokeEllipse(o.x, o.y, s.r * 2, s.r * 0.9);
}

heroChoreo<VariantsBeat<Foot>>('variants', {
  sfx: ({ key, volume, throttle }) => audio.sfx(key, throttle === undefined ? { volume } : { volume, throttle }),
  ghostSparta: ({ s }, v) => {
    audio.sfx('sfx_hero_ghostsparta', { volume: 0.9 });
    const g = v.sc.add.graphics().setBlendMode(ADD);
    v.layers.under.add(g);
    gfx.set(s, g);
  },
  flameDrop: () => {
    if (crand() < 0.15) audio.sfx('sfx_hero_firetrail', { volume: 0.35, throttle: 220 });
  },
  flames: ({ s, flames, now }, v) => {
    const g = gfx.get(s);
    if (!g) return;
    g.clear();
    for (const fl of flames) {
      const a = Math.min(1, fl.t / 0.8);
      const w = 1 + Math.sin(now * 18 + fl.x) * 0.12;
      g.fillStyle(0xd8201a, 0.32 * a).fillEllipse(fl.x, fl.y, 92 * w, 40 * w);
      g.fillStyle(0xff8a1a, 0.5 * a).fillEllipse(fl.x, fl.y - 4, 60 * w, 26 * w);
      g.fillStyle(0xfff0c0, 0.55 * a).fillEllipse(fl.x, fl.y - 6, 24, 10);
      if (crand() < 0.05 * a) v.fx.burn(fl.x + (crand() - 0.5) * 50, fl.y - 10);
    }
  },
  flamesOut: ({ s }) => {
    gfx.get(s)?.destroy();
    gfx.delete(s);
  },
  ember: ({ p, now }, v) => {
    let glow = auras.get(v);
    if (!glow || !glow.active) {
      glow = v.sc.add.image(0, 0, 'glow').setTint(0xff5a1a).setBlendMode(ADD).setAlpha(0.35);
      v.layers.cursor.addAt(glow, 0);
      auras.set(v, glow);
    }
    glow.setPosition(p.x, p.y - 20).setScale(0.75 + Math.sin(now * 5) * 0.06).setVisible(true);
    if (crand() < 0.35) v.fx.burn(p.x + (crand() - 0.5) * 90, p.y - 40 + (crand() - 0.5) * 60);
  },
  emberHide: (_e, v) => void auras.get(v)?.setVisible(false),
  portal: ({ o }, v) => {
    const ring = v.sc.add.graphics().setBlendMode(ADD);
    v.layers.fx.add(ring);
    const s = { r: 0, a: 1 };
    rings.set(o, { ring, o: s });
    v.sc.tweens.add({ targets: s, r: 70, duration: 300, delay: o.i * 90, ease: 'Back.Out', onUpdate: () => drawPortal(o, ring, s, clockOf(v.sc).now) });
  },
  portalBeam: ({ o, f }, v) => v.beam(o.x, o.y, f.cx, f.cy, 0xffd23f, 16, 300),
  portalBurst: ({ f }, v) => v.fx.propBurst(f.cx, f.cy, 0xffd23f, 1),
  portalClose: ({ o }, v) => {
    const pic = rings.get(o);
    if (!pic) return;
    rings.delete(o);
    v.sc.tweens.add({ targets: pic.o, a: 0, duration: 400, onUpdate: () => drawPortal(o, pic.ring, pic.o, clockOf(v.sc).now), onComplete: () => pic.ring.destroy() });
  },
  primeStart: ({ s, p }, v) => {
    audio.sfx('sfx_hero_primebeam', { volume: 1 });
    const eyes = [-1, 1].map((side) => {
      const e = v.img('glow', p.x + side * 14, p.y - 12, 0.05).setTint(0xff3a2a).setBlendMode(ADD);
      v.sc.tweens.add({ targets: e, scale: 0.7, duration: 450, ease: 'Quad.In' });
      return e;
    });
    eyesOf.set(s, eyes);
    const g = v.sc.add.graphics().setBlendMode(ADD);
    v.layers.fx.add(g);
    gfx.set(s, g);
  },
  primeEyes: ({ s, p }, v) => {
    const peel = v.peel();
    eyesOf.get(s)?.forEach((e, i) => e.setPosition(p.x + (i ? 14 : -14) + Math.sin(peel.rotation) * 6, p.y - 12));
    gfx.get(s)?.clear();
  },
  primeBeam: ({ s, ex, ey, fx, fy }) => {
    const g = gfx.get(s);
    if (!g) return;
    for (const [w, c, a] of [[52, 0xff2a1a, 0.25], [22, 0xff4a2a, 0.8], [8, 0xfff0e0, 1]] as const) {
      g.lineStyle(w, c, a);
      g.lineBetween(ex, ey, fx, fy);
    }
  },
  primeHit: ({ f }, v) => v.fx.explosion(f.cx, f.cy, 100),
  primeScorch: ({ x, y }, v) => {
    if (crand() < 0.7) v.fx.burn(x, y);
  },
  primeShake: (_e, v) => {
    if (crand() < 0.4) v.shake(60, 0.004);
  },
  primeEnd: ({ s }) => {
    gfx.get(s)?.destroy();
    gfx.delete(s);
    eyesOf.get(s)?.forEach((e) => e.destroy());
    eyesOf.delete(s);
  },
  repulsor: ({ p, f }, v) => v.beam(p.x, p.y, f.cx, f.cy, 0xffd23f, 12, 180),
  infinity: ({ s }, v) => {
    audio.sfx('sfx_hero_infinity', { volume: 1 });
    const g = v.sc.add.graphics().setBlendMode(ADD);
    v.layers.fx.add(g);
    gfx.set(s, g);
  },
  infinityAt: ({ s, x }) => {
    const g = gfx.get(s);
    if (!g) return;
    const cols = [0x7a5aff, 0xff3a3a, 0x3a8aff, 0xffd23f, 0xff8a1c, 0x3acf6a];
    g.clear();
    cols.forEach((c, i) => {
      g.lineStyle(26, c, 0.55);
      g.lineBetween(x + (i - 2.5) * 16, -40, x + (i - 2.5) * 16, TABLE_Y);
    });
    g.lineStyle(20, 0xffffff, 0.9);
    g.lineBetween(x, -40, x, TABLE_Y);
  },
  infinityHit: ({ f }, v) => v.fx.explosion(f.cx, f.cy, 110),
  infinityShake: (_e, v) => v.shake(40, 0.004),
  infinityEnd: ({ s }, v) => {
    const g = gfx.get(s);
    gfx.delete(s);
    if (g) v.sc.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() });
  },
  glint: ({ f }, v) => v.fx.glint(f.cx, f.cy - 30),
  gungnir: ({ sp }, v) => spears.set(sp, v.img('g_spear', sp.x, sp.y, 0.8).setAngle(90).setTint(0xffe680)),
  gungnirAt: ({ sp }) => void spears.get(sp)?.setPosition(sp.x, sp.y),
  gungnirGone: ({ sp }, v) => {
    const img = spears.get(sp);
    spears.delete(sp);
    if (img) v.sc.tweens.add({ targets: img, alpha: 0, duration: 300, onComplete: () => img.destroy() });
  },
  tendril: ({ o }, v) => {
    audio.sfx('sfx_hero_tendril', { volume: 0.7, throttle: 120 });
    const ax = o.f.cx + (crand() - 0.5) * 120;
    const g = v.sc.add.graphics();
    v.layers.fx.add(g);
    tendrils.set(o, { g, ax });
  },
  tendrilAt: ({ o }) => {
    const pic = tendrils.get(o);
    if (!pic) return;
    const { g, ax } = pic;
    const f = o.f;
    g.clear();
    const tx = ax + (f.cx - ax) * Math.min(1, o.u * 2);
    const ty = 200 + (f.cy - 200) * Math.min(1, o.u * 2);
    for (const [w, c] of [[16, 0x2a1810], [10, 0x16161e], [3, 0x6a6aff]] as const) {
      g.lineStyle(w, c, 1);
      g.beginPath();
      g.moveTo(ax, 200);
      g.lineTo((ax + tx) / 2 + Math.sin(o.u * 20) * 18, (200 + ty) / 2);
      g.lineTo(tx, ty);
      g.strokePath();
    }
  },
  tendrilGone: ({ o }) => {
    tendrils.get(o)?.g.destroy();
    tendrils.delete(o);
  },
  webbed: ({ f }, v) => v.fx.propBurst(f.cx, f.cy, 0x6a6aff, 0.8),
  roped: ({ r }, v) => ropes.set(r, v.img('glow', r.t.cx, r.t.cy, 0.5).setTint(0xffd23f).setBlendMode(ADD).setAlpha(0.8)),
  ropedAt: ({ r }) => {
    const ring = ropes.get(r);
    if (!ring) return;
    ring.setPosition(r.t.cx, r.t.cy).setScale(0.45 + Math.sin(r.tt * 8) * 0.08);
    if (!r.t.alive) ring.setVisible(false);
  },
  ropedEnd: ({ r }) => {
    ropes.get(r)?.destroy();
    ropes.delete(r);
  },
});
