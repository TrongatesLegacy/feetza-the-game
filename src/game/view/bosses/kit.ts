// The fights' shared kit, drawn (docs/core-split-plan.md, stage 6): the markers, hit-counter props, wind-ups, shields,
// twins and lane takeovers of src/core/bosses/kit.ts, played from its beats. Looks only: nothing here changes the
// state. Cosmetic randomness is crand.

import Phaser from 'phaser';
import { clockOf } from '../../../core/clock';
import { auraFor } from '../../../core/bosses/brain';
import type { Choreo } from '../../../core/bosses/beats';
import type { KitBeat, Mark, PropState } from '../../../core/bosses/kit';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';

const marks = new WeakMap<Mark, Phaser.GameObjects.Image>();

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

/** A prop's picture (for a fight that draws more on it: the bear trap built). */
export function propImage(p: PropState): Phaser.GameObjects.Image | undefined {
  return props.get(p)?.img;
}

export const kitChoreo: Choreo<KitBeat<Foot, Pizza>, Arena> = {
  mark: (e, v) => {
    drawMark(v, e.m);
  },
  markGone: (e) => {
    marks.get(e.m)?.destroy();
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
};
