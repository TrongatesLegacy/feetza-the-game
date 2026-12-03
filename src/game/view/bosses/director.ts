// What the bosses' director shows (src/core/bosses/director.ts): a boss's picture size as its fight begins, and a new
// phase's moment (its sound, flash, shake, rumble and aura, and the transform beat's rearing up). Looks only.

import { auraFor } from '../../../core/bosses/brain';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';

/** Each boss's picture's own size, which its squashes go back to (a look's number, never a rule's: it used to sit in
 *  the brain's data). */
const base = new WeakMap<Foot, { sx: number; sy: number }>();

/** A boss's picture's own size (its picture's size now, if none was noted). */
export function baseScale(f: Foot): { sx: number; sy: number } {
  return base.get(f) ?? { sx: f.root.scaleX, sy: f.root.scaleY };
}

/** Note a boss's picture's own size (after a fight changes it). */
export function setBaseScale(f: Foot, sx: number, sy: number): void {
  base.set(f, { sx, sy });
}

/** A boss's fight began: its picture's own size, which the squashes go back to. */
export function bossAttached(f: Foot): void {
  setBaseScale(f, f.root.scaleX, f.root.scaleY);
}

/** A boss reached a new phase. */
export function bossPhased(v: Arena, f: Foot, transform: boolean): void {
  v.sfx('sfx_phase');
  v.flash(220, 255, 220, 160);
  v.shake(500, 0.012);
  v.rumble(0.8, 350);
  f.setPhaseAura(auraFor(f.phase));
  if (transform) {
    // it rears up (back to its real size first, never a mid-wind-up squash)
    const { sx, sy } = baseScale(f);
    v.sc.tweens.killTweensOf(f.root);
    f.root.setScale(sx, sy);
    v.sc.tweens.add({ targets: f.root, scaleX: sx * 1.14, scaleY: sy * 1.14, duration: 260, yoyo: true, repeat: 1, ease: 'Sine.InOut', onComplete: () => f.root.setScale(sx, sy) });
  }
  v.fx.ring(f.cx, f.cy, auraFor(f.phase) ?? 0xffffff, 2, 0.6);
}
