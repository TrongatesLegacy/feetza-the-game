// The themed feet's last batch, drawn (their rules are src/core/acts/extras.ts): the gull's flap, the penguin's trip,
// the marble's slip, the shade's fade, the feet's deaths, and their voices, from the 'extras' beats. Looks only.
// Cosmetic randomness is crand. (The feet's own life in play, the raptor's quills, the gull's wings, the penguins'
// scarves, the marble's dust and the shade's smoke, is src/content/styleLive/extras.ts.)

import { type ExtrasBeat } from '../../../core/acts/extras';
import { crand } from '../../../systems/cosmeticRandom';
import type { Foot } from '../../Foot';
import { choreo } from '../bosses/index';

const FEATHER = 0xf4f2ec;
const MARBLE = 0xece8de;
const SHADE = 0x9ab0c8;

choreo<ExtrasBeat<Foot>>('extras', {
  sfx: ({ key, o }, v) => v.sfx(key, o),
  flap: ({ f }, v) => {
    v.sfx('sfx_gullflap', { volume: 0.7, throttle: 260 });
    const s = f.scale;
    for (let i = 0; i < 5; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 120 * s, f.cy - 20 * s + (crand() - 0.5) * 60 * s, i % 2 ? FEATHER : 0xc8ccd4, 0.4);
  },
  trip: ({ f }, v) => {
    v.sfx('sfx_penguintrip', { volume: 0.75, throttle: 300 });
    v.quip(f.x, Math.max(260, f.cy - 110), crand() < 0.5 ? 'WHOOPS!' : 'WOBBLE!', '#bfe6ff', 32);
    v.fx.puff(f.x, f.y, 5);
    v.fx.frost(f.cx, f.cy + 30 * f.scale);
  },
  slip: ({ f }, v) => {
    v.sfx('sfx_petrifiedslip', { volume: 0.8, throttle: 200 });
    v.quip(f.x, Math.max(260, f.cy - 120), 'SLIPPED!', '#f2eee4', 40);
    v.fx.glint(f.cx - 30 * f.scale, f.cy - 10, 2);
    for (let i = 0; i < 4; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 80 * f.scale, f.cy + (crand() - 0.5) * 60 * f.scale, MARBLE, 0.3);
  },
  fade: ({ f }, v) => {
    v.sfx('sfx_shadefade', { volume: 0.75, throttle: 900 });
    v.fx.ring(f.cx, f.cy, SHADE, 0.8, 0.5);
  },
  killFx: ({ f, kind }, v) => {
    const s = f.scale;
    if (kind === 'raptor') {
      for (let i = 0; i < 4; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 100 * s, f.cy + (crand() - 0.5) * 70 * s, 0xc08a4a, 0.4);
      v.fx.puff(f.cx, f.cy + 40 * s, 5);
    } else if (kind === 'gull') {
      for (let i = 0; i < 7; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 140 * s, f.cy + (crand() - 0.5) * 90 * s, i % 3 ? FEATHER : 0xa8b0bc, 0.45);
    } else if (kind === 'penguin') {
      v.fx.frost(f.cx, f.cy + 20 * s);
      v.fx.puff(f.cx, f.cy + 40 * s, 6);
    } else if (kind === 'petrified') {
      // it crumbles: marble chips, dust and a thud
      for (let i = 0; i < 9; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 140 * s, f.cy + (crand() - 0.5) * 100 * s, i % 3 ? MARBLE : 0x9a968c, 0.5);
      for (let i = 0; i < 3; i++) v.fx.puff(f.cx + (crand() - 0.5) * 90 * s, f.cy + 40 * s, 4);
      v.shake(110, 0.003);
    } else {
      // the shade is let go: a pale ring and its coin dropping away
      v.fx.ring(f.cx, f.cy, SHADE, 1.2, 0.5);
      v.fx.glint(f.cx, f.cy + 40 * s, 2);
      for (let i = 0; i < 3; i++) v.fx.puff(f.cx + (crand() - 0.5) * 70 * s, f.cy - 20 * s, 3);
    }
  },
});
