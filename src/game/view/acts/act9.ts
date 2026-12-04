// Act 9's myth feet, drawn (their rules are src/core/acts/act9.ts): the satyr's crouch and hop, the cyclops's eye,
// the harpy's snatch and the slice flying home, the siren's notes, the titan's tremors, from the 'act9feet' beats.
// Looks only. Cosmetic randomness is crand. (The live backdrops follow the wave of the stage through the scene's
// location look.)

import Phaser from 'phaser';
import { type Act9FeetBeat, CYCLOPS_EYE, type HomeSlice } from '../../../core/acts/act9';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from '../bosses/index';

/** Foot height in its root's own units (the root is scaled for elites). */
const footH = (f: Foot) => f.meta.footHeight * f.type.scale;

/** A sprite stuck to a foot (it moves, scales and dies with it). */
function attach(v: Arena, f: Foot, key: string, x: number, y: number, scale = 1): Phaser.GameObjects.Image {
  const img = v.sc.add.image(x, y, key).setScale(scale);
  f.root.add(img);
  return img;
}

const eyes = new WeakMap<Foot, Phaser.GameObjects.Image>();
/** The slice a harpy carries off. */
const carried = new WeakMap<Foot, Phaser.GameObjects.Image>();
const flying = new WeakMap<HomeSlice, Phaser.GameObjects.Image>();

choreo<Act9FeetBeat<Foot, Pizza>>('act9feet', {
  crouch: ({ f }, v) => {
    v.sc.tweens.add({ targets: f.root, scaleY: f.root.scaleY * 0.82, duration: 160, yoyo: true, ease: 'Sine.InOut' });
    v.fx.quip(f.x, f.cy - 120, '♪', '#e8d9b0', 34);
  },
  hop: ({ f }, v) => {
    v.fx.puff(f.x, f.y + 130, 5);
    v.sfx('sfx_boing', { volume: 0.5, rate: 1.5, throttle: 150 });
  },
  eye: ({ f }, v) => {
    const h = footH(f);
    const glow = v.sc.add.image(0, -h * CYCLOPS_EYE.y, 'glow').setTint(0xff5a3a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.55).setAlpha(0);
    f.root.add(glow);
    eyes.set(f, glow);
  },
  eyeGlow: ({ f, now }) => {
    const glow = eyes.get(f);
    if (!glow) return;
    // tell: the eye glows and narrows as it starts its dive; a blinded eye stays dark
    const diving = f.state === 'descend' || (f.state === 'hover' && f.stateT > f.hoverTime - 0.5);
    const want = f.brain.blind ? 0 : diving ? 0.75 + Math.sin(now * 18) * 0.2 : 0.12;
    glow.setAlpha(glow.alpha + (want - glow.alpha) * 0.2);
  },
  blinded: ({ f }, v) => {
    v.quip(f.x, f.cy - 150, 'BLINDED!', '#ffe14d', 46);
    v.sfx('sfx_eyepoke');
    v.fx.ring(f.x, f.y - f.meta.footHeight * f.scale * CYCLOPS_EYE.y, 0xffe14d, 0.8, 1);
  },
  inTheEye: ({ f }, v) => v.quip(f.x, f.cy - 130, 'RIGHT IN THE EYE!', '#ffe14d', 34),
  screech: ({ f }, v) => {
    v.sfx('sfx_harpy', { volume: 0.7, throttle: 300 });
    v.sc.tweens.add({ targets: f.root, scaleX: f.root.scaleX * 1.08, duration: 90, yoyo: true, repeat: 3 });
  },
  snatched: ({ f }, v) => {
    carried.set(f, attach(v, f, 'p9_slice', 0, 30, 0.8));
    v.quip(f.x, f.cy - 140, 'SNATCHED!', '#ffd23f', 42);
    v.sfx('sfx_harpy', { rate: 1.2 });
  },
  flapping: ({ f, s }) => {
    f.root.angle = Math.sin(s.t * 14) * 6 + s.dir * 8;
  },
  dropped: ({ f }) => {
    f.root.angle = 0;
    carried.get(f)?.destroy();
    carried.delete(f);
  },
  sliceOff: ({ sl }, v) => {
    const img = v.sc.add.image(sl.x, sl.y, 'p9_slice').setScale(0.8);
    v.fxLayer.add(img);
    flying.set(sl, img);
  },
  sliceAt: ({ sl }) => {
    flying.get(sl)?.setPosition(sl.x, sl.y).setAngle(sl.angle);
  },
  sliceHome: ({ sl }) => {
    flying.get(sl)?.destroy();
    flying.delete(sl);
  },
  sliceSaved: ({ p }, v) => {
    v.fx.healBurst(p.x, p.surfaceY - 20);
    v.quip(p.x, p.surfaceY - 150, 'SLICE SAVED!', '#7dff9a', 40);
    v.sfx('sfx_heal', { volume: 0.7 });
  },
  singing: ({ f, dt }, v) => {
    if (crand() >= dt * 2.2) return;
    const n = v.sc.add.image(f.x + (crand() - 0.5) * 90 * f.scale, f.cy - 40, 'p9_note').setScale(0.45).setAlpha(0).setTint(crand() < 0.5 ? 0xbff8f0 : 0xffffff);
    v.fxLayer.add(n);
    v.sc.tweens.add({ targets: n, alpha: { from: 0, to: 0.95 }, duration: 250, yoyo: true, hold: 600 });
    v.sc.tweens.add({ targets: n, y: n.y - 150, x: n.x + (crand() - 0.5) * 80, angle: (crand() - 0.5) * 40, duration: 1100, onComplete: () => n.destroy() });
  },
  song: (_e, v) => v.sfx('sfx_sirensong', { volume: 0.6, throttle: 2500 }),
  titanRises: ({ f }, v) => {
    v.shake(260, 0.005);
    v.rumble(0.5, 200);
    for (let i = 0; i < 5; i++) v.fx.puff(f.x + (crand() - 0.5) * 260, 760 + crand() * 40, 2);
  },
  titanLands: ({ f }, v) => {
    v.shake(380, 0.011);
    v.rumble(0.9, 260);
    v.fx.ring(f.x, f.y, 0xd9a441, 1.6, 0.35);
  },
  hiss: (_e, v) => v.sfx('sfx_medusa_hiss', { volume: 0.5, throttle: 600 }),
});
