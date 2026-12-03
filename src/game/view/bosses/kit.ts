// The fights' shared kit, drawn (docs/core-split-plan.md, stage 6): the markers, hit-counter props, wind-ups, shields,
// twins and lane takeovers of src/core/bosses/kit.ts, played from its beats. Looks only: nothing here changes the
// state. Cosmetic randomness is crand.

import Phaser from 'phaser';
import { clockOf } from '../../../core/clock';
import { auraFor } from '../../../core/bosses/brain';
import type { Choreo } from '../../../core/bosses/beats';
import type { Drop, KitBeat, Mark, PropState, ScreenSplat, Thrown } from '../../../core/bosses/kit';
import { crand } from '../../../systems/cosmeticRandom';
import type { ClockTween } from '../../../core/clock';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';

const marks = new WeakMap<Mark, Phaser.GameObjects.Image>();
const drops = new WeakMap<Drop, { img: Phaser.GameObjects.Image; col: Phaser.GameObjects.Graphics; spin: ClockTween | null }>();
const thrown = new WeakMap<Thrown, Phaser.GameObjects.Image>();
const splats = new WeakMap<ScreenSplat, Phaser.GameObjects.Image>();

/** A marker's picture (a fight's view moves it with what it marks). */
export function markImage(m: Mark): Phaser.GameObjects.Image | undefined {
  return marks.get(m);
}

/** A prop's picture (a fight's view draws more on it: a grabbing hand flipped, a dino knocked out). */
export function propImage(p: PropState): Phaser.GameObjects.Image | undefined {
  return props.get(p)?.img;
}

interface PropPic {
  img: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Container;
  txt: Phaser.GameObjects.Text;
}
const props = new WeakMap<PropState, PropPic>();

/** A boss's force field, while it's up. */
const bubbles = new WeakMap<Foot, Phaser.GameObjects.Image>();

/** The marker's picture (a reticle): it pops in, pulses, and goes after its time. */
export function drawMark(v: Arena, m: Mark): Phaser.GameObjects.Image {
  const img = v.sc.add.image(m.x, m.y, m.key).setScale(m.scale).setAlpha(0);
  v.fxLayer.add(img);
  v.sc.tweens.add({ targets: img, alpha: 1, duration: 150 });
  v.sc.tweens.add({ targets: img, scale: m.scale * 1.12, duration: 300, yoyo: true, repeat: -1 });
  clockOf(v.sc).after(m.sec * 1000, () => img.destroy());
  marks.set(m, img);
  return img;
}

export const kitChoreo: Choreo<KitBeat<Foot, Pizza>, Arena> = {
  mark: (e, v) => {
    drawMark(v, e.m);
  },
  markGone: ({ m, fade }, v) => {
    const img = marks.get(m);
    if (!img?.active) return;
    if (fade) v.sc.tweens.add({ targets: img, alpha: 0, duration: 200, onComplete: () => img.destroy() });
    else img.destroy();
  },
  prop: ({ p }, v) => {
    const img = v.sc.add.image(p.at.x, p.at.y, p.key).setScale(0);
    if (p.tint !== undefined) img.setTint(p.tint);
    (p.under ? v.underLayer : v.fxLayer).add(img);
    v.sc.tweens.add({ targets: img, scale: p.scale, duration: 240, ease: 'Back.Out' });
    const badge = v.sc.add.container(p.at.x, p.at.y + p.badgeDy);
    // a chunky counter with a pulsing ring, so "hit this N times" reads at a glance
    const pulse = v.sc.add.circle(0, 0, 34, 0xffd23f, 0).setStrokeStyle(5, 0xffd23f, 0.9);
    const disc = v.sc.add.circle(0, 0, 34, 0x2a1810, 0.94).setStrokeStyle(5, 0xfff6e2);
    const txt = v.sc.add.text(0, 1, String(p.hits), { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '44px', color: '#fff6e2' }).setOrigin(0.5);
    badge.add([pulse, disc, txt]);
    v.sc.tweens.add({ targets: pulse, scale: { from: 1, to: 1.6 }, alpha: { from: 0.9, to: 0 }, duration: 900, repeat: -1 });
    v.fxLayer.add(badge);
    props.set(p, { img, badge, txt });
  },
  propAt: ({ p }) => {
    const pic = props.get(p);
    if (!pic) return;
    pic.img.setPosition(p.at.x, p.at.y);
    // the hit count stays on screen and clear of the top HUD and the boss bar, however high the prop rides
    const bx = Phaser.Math.Clamp(p.at.x, 50, 1870);
    const by = p.at.y + p.badgeDy * (pic.img.scale / p.scale || 1);
    pic.badge.setPosition(bx, Math.max(by, bx > 470 && bx < 1450 ? 268 : 165));
  },
  propKey: ({ p }) => {
    props.get(p)?.img.setTexture(p.key);
  },
  propHit: ({ p }, v) => {
    const pic = props.get(p);
    if (!pic) return;
    pic.txt.setText(String(Math.max(0, p.left)));
    v.fx.impact(pic.img.x, pic.img.y, p.left <= 0);
    if (p.left <= 0) v.sfx(p.clearSfx ?? 'sfx_kit_propclear');
    else v.sfx(p.hitSfx ?? 'sfx_kit_prophit', { throttle: 60 });
    v.sc.tweens.add({ targets: pic.badge, scale: { from: 1.35, to: 1 }, duration: 160 });
    v.sc.tweens.add({ targets: pic.img, angle: { from: -6, to: 6 }, duration: 60, yoyo: true });
  },
  propEnd: ({ p, fade, label }, v) => {
    const pic = props.get(p);
    if (!pic) return;
    const { img, badge } = pic;
    if (label) v.quip(img.x, img.y - 90, label, '#7dff9a', 38);
    badge.destroy();
    if (fade) v.sc.tweens.add({ targets: img, alpha: 0, scale: p.scale * 0.3, duration: 220, onComplete: () => img.destroy() });
    else img.destroy();
  },
  windup: ({ f, label, sec }, v) => {
    v.quip(f.x, f.cy - 160, label, '#ffd23f', 44);
    f.tint(0xffb0a0);
    v.sc.tweens.add({ targets: f.root, scaleY: f.root.scaleY * 0.88, duration: sec * 500, yoyo: true });
  },
  windupEnd: ({ f }) => {
    f.tint(null);
  },
  interrupted: ({ f }, v) => {
    f.tint(null);
    v.quip(f.x, f.cy - 140, 'INTERRUPTED!', '#7dff9a', 46);
    v.sfx('sfx_crit');
  },
  shield: ({ f, on }, v) => {
    let b = bubbles.get(f);
    if (on && !b) {
      b = v.sc.add.image(0, -f.meta.footHeight * f.type.scale * 0.5, 'p_bubble').setAlpha(0);
      b.setScale((f.meta.halfWidth * f.type.scale * 2.6) / 512);
      f.root.add(b);
      bubbles.set(f, b);
      v.sc.tweens.add({ targets: b, alpha: 0.85, duration: 200 });
      v.sc.tweens.add({ targets: b, scaleX: b.scaleX * 1.04, scaleY: b.scaleY * 0.97, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      v.sfx('sfx_kit_shieldup');
    } else if (!on && b) {
      bubbles.delete(f);
      const img = b;
      v.sc.tweens.killTweensOf(img);
      v.sc.tweens.add({ targets: img, alpha: 0, scale: img.scale * 1.3, duration: 220, onComplete: () => img.destroy() });
      v.sfx('sfx_kit_shielddown');
    }
  },
  twin: ({ f, t }, v) => {
    t.setPhaseAura(auraFor(f.phase));
    v.quip(t.x, 220, 'TWO OF THEM!', '#ff8a6a', 50);
  },
  lane: (_e, v) => {
    v.sfx('sfx_kit_lane', { throttle: 300 });
  },
  retreat: (_e, v) => {
    v.quip(960, 230, 'STAND BACK!', '#ffffff', 40);
    v.sfx('sfx_kit_retreat', { throttle: 400 });
  },
  drop: ({ d }, v) => {
    const { x: tx, ty, top, look } = d;
    // the lane lights up from the drop point down to the pizza
    // drawn in front of the boss (it hovers over the lane), translucent so the boss still reads
    const col = v.sc.add.graphics();
    v.fxLayer.add(col);
    const tint = look.tint ?? 0xffd23f;
    col.fillStyle(tint, 0.13).fillRoundedRect(tx - 60, top - 40, 120, ty - top + 60, 30);
    col.lineStyle(5, tint, 0.6).strokeRoundedRect(tx - 60, top - 40, 120, ty - top + 60, 30);
    v.sc.tweens.add({ targets: col, alpha: { from: 0.5, to: 1 }, duration: 300, yoyo: true, repeat: -1 });
    v.quip(tx, ty - 150, '!', look.color ?? '#ff8a6a', 60);
    const scale = look.scale ?? 0.8;
    const img = v.sc.add.image(tx, top, d.key).setScale(0);
    if (look.tint !== undefined) img.setTint(look.tint);
    v.fxLayer.add(img);
    v.sfx('sfx_warning', { volume: 0.35, rate: 1.3, throttle: 200 });
    // wind-up: pops in and wobbles at the top of the lane
    v.sc.tweens.add({ targets: img, scale, duration: 220, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: img, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: Math.max(1, Math.round((d.warn * 1000) / 220) - 1) });
    drops.set(d, { img, col, spin: null });
  },
  dropFall: ({ d }, v) => {
    const pic = drops.get(d);
    v.sfx(d.look.fallSfx ?? 'sfx_whoosh', d.look.fallSfx ? { throttle: 200 } : { volume: 0.5, rate: 0.7 });
    // (its spin is a look, beside the fall)
    if (pic) pic.spin = clockOf(v.sc).tween({ targets: pic.img, angle: 200, duration: d.fall * 1000, ease: 'Linear' });
  },
  dropAt: ({ d }) => {
    const img = drops.get(d)?.img;
    if (img) img.y = d.at.y;
  },
  dropDone: ({ d }) => {
    drops.get(d)?.col.destroy();
  },
  dropGone: ({ d, fade }, v) => {
    const pic = drops.get(d);
    if (!pic) return;
    const { img } = pic;
    if (!fade) {
      img.destroy();
      return;
    }
    pic.spin?.stop();
    v.sc.tweens.add({ targets: img, alpha: 0, scale: img.scale * 0.6, duration: 200, onComplete: () => img.destroy() });
  },
  dropSmashed: ({ d }, v) => {
    const img = drops.get(d)?.img;
    if (!img) return;
    v.sc.tweens.killTweensOf(img);
    v.fx.impact(img.x, img.y, true);
    v.sfx('sfx_slap_2', { volume: 0.8 });
    v.quip(img.x, img.y - 70, 'SMASHED!', '#7dff9a', 34);
    v.sc.tweens.add({ targets: img, alpha: 0, scale: 0.2, duration: 220, onComplete: () => img.destroy() });
  },
  dropLanded: ({ d }, v) => {
    v.fx.explosion(d.x, d.ty, 110);
    if (d.look.landSfx) v.sfx(d.look.landSfx);
  },
  thrown: ({ t }, v) => {
    const img = v.sc.add.image(t.at.x, t.at.y, t.key).setScale(t.scale);
    if (t.tint !== undefined) img.setTint(t.tint);
    v.fxLayer.add(img);
    thrown.set(t, img);
  },
  // (it follows its flight to the end, as it always did: batted away, it fights its own fly-off)
  thrownAt: ({ t }) => {
    const img = thrown.get(t);
    if (!img) return;
    img.setPosition(t.at.x, t.at.y);
    img.rotation += t.spin * 0.016;
  },
  thrownGone: ({ t }) => {
    thrown.get(t)?.destroy();
  },
  thrownBatted: ({ t }, v) => {
    const img = thrown.get(t);
    if (!img) return;
    v.fx.impact(img.x, img.y, true);
    v.sfx('sfx_slap_2', { volume: 0.8 });
    v.sc.tweens.add({ targets: img, y: img.y - 500, x: img.x + (crand() - 0.5) * 300, angle: 720, alpha: 0, duration: 500, onComplete: () => img.destroy() });
  },
  splat: ({ s }, v) => {
    const img = v.sc.add.image(s.x, s.y, s.key).setScale(0.2).setAlpha(0.95);
    v.fxLayer.add(img);
    v.sc.tweens.add({ targets: img, scale: 1, duration: 260, ease: 'Back.Out' });
    splats.set(s, img);
  },
  splatHit: ({ s }, v) => {
    const img = splats.get(s);
    v.fx.puff(s.x + (crand() - 0.5) * 160, s.y + (crand() - 0.5) * 120, 8);
    v.sfx('sfx_squish', { volume: 0.6, rate: 1.2 });
    if (!img) return;
    img.setScale(img.scale * 0.8);
    if (s.left <= 0) {
      v.quip(s.x, s.y - 80, s.label, '#ffffff', 40);
      v.sc.tweens.add({ targets: img, alpha: 0, scale: 0.2, duration: 200, onComplete: () => img.destroy() });
    }
  },
  splatGone: ({ s }, v) => {
    const img = splats.get(s);
    if (img) v.sc.tweens.add({ targets: img, alpha: 0, duration: 600, onComplete: () => img.destroy() });
  },
};
