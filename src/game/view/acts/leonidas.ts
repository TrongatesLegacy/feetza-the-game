// King Leonidas's shield wall and spears, drawn (their rules are src/core/acts/leonidas.ts): the wall's lambda
// shields slamming down, riding the pizzas, fading in a lane a colossal prop has taken (src/game/laneShade.ts),
// re-forged red-hot when renewed and dropping away; the phalanx's chant; HELD!, from the hero kit's 'leonidas' act
// beats. Looks only (the re-forge's ripple waits on the game clock, as it always did). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { W } from '../../../config';
import { clockOf } from '../../../core/clock';
import type { LeonidasBeat, Wall } from '../../../core/acts/leonidas';
import { audio } from '../../../systems/audio';
import { crand } from '../../../systems/cosmeticRandom';
import type { Foot } from '../../Foot';
import { heroChoreo, type HeroKitView } from '../../heroView';
import { laneObscured } from '../../laneShade';

const BRONZE = 0xc9873a;
/** How far a shield fades in an obscured lane (to 18%). */
const SHADED = 0.82;

/** The phalanx's war chant (OOOOH... OOH! OOH!, spears on shields), on every raise and renewal of the wall. It runs
 *  about 2.1 s, so the throttle keeps a spammed raise or renewal from stacking copies; Hot Gates sings it a touch
 *  deeper. */
function chant(volume: number, rate = 1): void {
  audio.sfx('sfx_hero_spartanchant', { volume, rate, jitter: 0.02, throttle: 1600 });
}

/** The wall renewed while it stands: re-forged in place. The whole line comes up glowing with forge heat (a red-hot
 *  glow behind every shield and a hot tint), then a ripple runs out from the middle slamming each shield back down
 *  into the line: it lifts, drops hard, and the impact shakes sparks off its glowing rim. The heat then cools off
 *  over a few seconds. */
function reforge(v: HeroKitView, shields: Phaser.GameObjects.Image[], shove: boolean): void {
  v.shout('HOLD FAST!', BRONZE, 92);
  chant(0.85, shove ? 0.95 : 1);
  const mid = W / 2;
  const HEAT_MS = 3200;
  for (const s of shields) {
    if (!s.active) continue;
    // the forge heat, all at once: each shield glows in its own shape (an additive copy of the shield, red-hot, a
    // touch larger so it rims the bronze) and takes a hot tint that cools from white-gold through orange
    const glow = v.img(s.texture.key, s.x, s.y, s.scale * 1.08).setTint(0xff6a18).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    v.sc.tweens.add({ targets: glow, alpha: 0.85, duration: 160 });
    v.sc.tweens.add({ targets: glow, alpha: 0, delay: 900, duration: HEAT_MS - 900, ease: 'Quad.In', onComplete: () => glow.destroy() });
    const follow = v.sc.time.addEvent({ delay: 16, loop: true, callback: () => (s.active ? glow.setPosition(s.x, s.y).setScale(s.scaleX * 1.08, s.scaleY * 1.08).setVisible(laneObscured(v.sc, s.x) < 0.5) : follow.remove()) });
    v.sc.time.delayedCall(HEAT_MS, () => follow.remove());
    const heat = { k: 0 };
    v.sc.tweens.add({
      targets: heat,
      k: 1,
      duration: HEAT_MS,
      ease: 'Sine.In',
      onUpdate: () => {
        if (!s.active) return;
        const from = Phaser.Display.Color.ValueToColor(heat.k < 0.35 ? 0xfff0b0 : 0xff9a50);
        const to = Phaser.Display.Color.ValueToColor(heat.k < 0.35 ? 0xff9a50 : 0xffffff);
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, heat.k < 0.35 ? (heat.k / 0.35) * 100 : ((heat.k - 0.35) / 0.65) * 100);
        s.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      },
      onComplete: () => s.active && s.clearTint(),
    });
    // the ripple: from the middle out, each shield lifts and slams back down into the line
    const delay = 250 + Math.abs(s.x - mid) * 0.55;
    clockOf(v.sc).after(delay, () => {
      if (!s.active) return;
      const y0 = s.y;
      s.setData('slam', 1);
      v.sc.tweens.add({
        targets: s,
        y: y0 - 34,
        duration: 140,
        ease: 'Quad.Out',
        onComplete: () =>
          v.sc.tweens.add({
            targets: s,
            y: y0,
            duration: 110,
            ease: 'Quad.In',
            onComplete: () => {
              if (!s.active) return;
              s.setData('slam', 0);
              // the slam: a squash, a thud, and sparks shaken off the hot rim, arcing up and falling as embers
              v.sc.tweens.add({ targets: s, scaleY: { from: s.scaleX * 0.86, to: s.scaleX }, duration: 200, ease: 'Back.Out' });
              v.fx.ring(s.x, s.y + s.displayHeight * 0.4, 0xffa040, 0.45, 0.35);
              audio.sfx('sfx_hero_shieldblock', { volume: 0.35, rate: 1.2, throttle: 40 });
              const rim = s.y - s.displayHeight * 0.45;
              // a hot flash in the shield's shape on impact
              const flash = v.img(s.texture.key, s.x, s.y, s.scaleX * 1.04).setTint(0xfff0c0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9 * (1 - SHADED * laneObscured(v.sc, s.x)));
              v.sc.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
              for (let i = 0; i < 16; i++) {
                const ang = (crand() - 0.5) * 2.2;
                const sx = s.x + Math.sin(ang) * s.displayWidth * 0.48;
                const sp = v.img('soft', sx, rim + (1 - Math.cos(ang)) * s.displayHeight * 0.3, 0.07 + crand() * 0.07)
                  .setTint(crand() < 0.5 ? 0xffe8a0 : 0xff8a30)
                  .setBlendMode(Phaser.BlendModes.ADD);
                const vx = Math.sin(ang) * (120 + crand() * 200);
                const up = 90 + crand() * 170;
                const dur = 650 + crand() * 550;
                v.sc.tweens.add({ targets: sp, x: sp.x + vx, duration: dur });
                v.sc.tweens.add({
                  targets: sp,
                  y: sp.y - up,
                  duration: dur * 0.35,
                  ease: 'Quad.Out',
                  onComplete: () => v.sc.tweens.add({ targets: sp, y: sp.y + up * 1.8, alpha: 0, scale: sp.scale * 0.5, duration: dur * 0.65, ease: 'Quad.In', onComplete: () => sp.destroy() }),
                });
              }
            },
          }),
      });
    });
  }
  v.sc.time.delayedCall(250 + (W / 2) * 0.55 + 260, () => v.shake(220, 0.006));
}

const shieldsOf = new WeakMap<Wall, Phaser.GameObjects.Image[]>();

heroChoreo<LeonidasBeat<Foot>>('leonidas', {
  chant: ({ volume, rate }) => chant(volume, rate),
  sparta: () => audio.sfx('sfx_hero_spartaaa', { volume: 0.9, throttle: 1600 }),
  wallUp: ({ w }, v) => {
    const shields = w.xs.map((x, i) => {
      const y = w.ys[i];
      const s = v.img('p_lx_shield', x, y + 260, 0.62);
      s.setAlpha(0);
      v.sc.tweens.add({ targets: s, y, alpha: 1, duration: 220, delay: i * 30, ease: 'Back.Out' });
      return s;
    });
    shieldsOf.set(w, shields);
  },
  wallStep: ({ w, dt }, v) => {
    const shields = shieldsOf.get(w);
    if (!shields) return;
    // the wall rides up and down with the pizzas under it (a lifted pizza takes its shield with it)
    if (w.landed) shields.forEach((s, i) => !s.getData('slam') && (s.y += (w.ys[i] - s.y) * Math.min(1, dt * 8)));
    // a shield in a lane a boss's colossal prop has taken (Kronos's Titan head) steps back to a ghost of itself, so
    // what's behind it stays clear to see and hit, and comes back when the lane is clear (src/game/laneShade.ts)
    if (w.landed) shields.forEach((s) => s.setAlpha(1 - SHADED * laneObscured(v.sc, s.x)));
    // the last second, the shields shudder before they drop
    if (w.total - w.t < 1) shields.forEach((s, i) => s.setAngle(Math.sin(w.t * 40 + i) * 3));
  },
  wallDown: ({ w }, v) => {
    const shields = shieldsOf.get(w) ?? [];
    shieldsOf.delete(w);
    shields.forEach((s, i) => v.sc.tweens.add({ targets: s, y: s.y + 300, alpha: 0, delay: i * 20, duration: 300, ease: 'Quad.In', onComplete: () => s.destroy() }));
  },
  reforge: ({ w, shove }, v) => {
    const shields = shieldsOf.get(w) ?? [];
    shields.forEach((s) => s.setAngle(0));
    reforge(v, shields, shove);
  },
  slam: (_e, v) => {
    audio.sfx('sfx_hero_shieldblock', { volume: 0.55, rate: 0.9, throttle: 300 }); // the wall lands under the chant's swell
    v.shake(260, 0.01);
    v.rumble(0.8, 260);
  },
  spears: () => audio.sfx('sfx_hero_spear', { volume: 0.8, throttle: 80 }),
  held: ({ f, y }, v) => {
    audio.sfx('sfx_hero_shieldblock', { volume: 0.8, throttle: 80 });
    v.quip(f.x, f.cy - 120, 'HELD!', '#ffd890', 38);
    v.fx.ring(f.x, y, BRONZE, 0.8, 0.6);
  },
});
