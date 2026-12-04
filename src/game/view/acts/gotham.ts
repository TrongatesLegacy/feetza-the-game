// The Dark Kneader's Night Falls, drawn (its rules are src/core/acts/gotham.ts): the dark's words, the wing-boomerang's
// bursts and its split halves, from the hero kit's 'gotham' act beats. Looks only. Cosmetic randomness is crand.

import type Phaser from 'phaser';
import { W } from '../../../config';
import type { GothamBeat, Half } from '../../../core/acts/gotham';
import { audio } from '../../../systems/audio';
import { crand } from '../../../systems/cosmeticRandom';
import type { Foot } from '../../Foot';
import { heroChoreo } from '../../heroView';

const GOLD = 0xffd23f;

/** Each half's picture, and its bow (which way it arcs). */
const halves = new WeakMap<Half, { img: Phaser.GameObjects.Image; bow: number }>();

heroChoreo<GothamBeat<Foot>>('gotham', {
  nightFalls: (_e, v) => {
    v.quip(W / 2, 300, 'THE NIGHT IS DARKEST', '#ffd23f', 60);
    v.shake(260, 0.006);
    if (!v.sc.cache.audio.exists('sfx_hero_darkfalls')) audio.sfx('sfx_hero_nightfalls', { rate: 0.85 });
  },
  wingHit: ({ f }, v) => {
    v.fx.explosion(f.cx, f.cy, 140);
    audio.sfx('sfx_explosion', { volume: 0.4, throttle: 90 });
  },
  split: ({ f }, v) => {
    audio.sfx(v.sc.cache.audio.exists('sfx_hero_split') ? 'sfx_hero_split' : 'sfx_hittink', { volume: 0.7, throttle: 80 });
    v.fx.glint(f.cx, f.cy, 3);
  },
  half: ({ h }, v) => {
    const img = v.img('t_wingrang', h.from.x, h.from.y, 0.32).setTint(0xfff0b0);
    img.setAlpha(0);
    halves.set(h, { img, bow: 0 });
  },
  halfGo: ({ h }) => {
    const pic = halves.get(h);
    if (!pic?.img.active) return;
    pic.img.setAlpha(1);
    pic.bow = (crand() < 0.5 ? -1 : 1) * 120;
  },
  halfAt: ({ h }, v) => {
    const pic = halves.get(h);
    if (!pic?.img.active) return;
    const { img, bow } = pic;
    const tx = h.f.cx;
    const ty = h.f.cy;
    img.setPosition(h.from.x + (tx - h.from.x) * h.t, h.from.y + (ty - h.from.y) * h.t - Math.sin(h.t * Math.PI) * bow);
    img.rotation += 0.6;
    if (crand() < 0.5) v.fx.propTrail(img.x, img.y, GOLD, 0.3);
  },
  halfGone: ({ h }) => {
    halves.get(h)?.img.destroy();
    halves.delete(h);
  },
  halfBurst: ({ f }, v) => v.fx.propBurst(f.cx, f.cy, GOLD, 0.7),
});
