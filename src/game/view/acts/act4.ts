// Act 4's Kitchen and Old Town feet, drawn (their rules are src/core/acts/act4.ts): the mallet's armour cracking and
// TENDERISED!, the lamplighter's lamp, the feet's deaths, and their voices, from the 'act4feet' beats. Looks only.
// Cosmetic randomness is crand. (The feet's own life in play, the cracks on the mallet's cap, the mitt's smoke, the
// cheese's fumes and flies, the courier's parcel, the lantern's flame, is src/content/styleLive/act4.ts.)

import { type Act4FeetBeat } from '../../../core/acts/act4';
import { crand } from '../../../systems/cosmeticRandom';
import type { Foot } from '../../Foot';
import { choreo } from '../bosses/index';

const STEEL = 0xd8dde4;
const LAMP = 0xffc86a;

choreo<Act4FeetBeat<Foot>>('act4feet', {
  sfx: ({ key, o }, v) => v.sfx(key, o),
  crack: ({ f }, v) => {
    v.sfx('sfx_meatmallettender', { volume: 0.45, rate: 1.25, throttle: 120 });
    for (let i = 0; i < 4; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 90 * f.scale, f.cy + 40 * f.scale + (crand() - 0.5) * 40, STEEL, 0.35);
  },
  tender: ({ f }, v) => {
    v.quip(f.x, Math.max(260, f.cy - 150), 'TENDERISED!', '#ffb0a0', 40);
    v.sfx('sfx_meatmallettender');
    v.fx.ring(f.cx, f.cy + 30 * f.scale, STEEL, 1.1, 0.5);
    for (let i = 0; i < 8; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 140 * f.scale, f.cy + 40 * f.scale + (crand() - 0.5) * 60, STEEL, 0.45);
    v.shake(110, 0.003);
  },
  lamp: ({ f, reach }, v) => {
    v.sfx('sfx_lamplighterlight', { volume: 0.8, throttle: 2500 });
    v.quip(f.x + 40, Math.max(260, f.cy - 190), 'LAMPS ARE LIT!', '#ffe9a8', 38);
    v.fx.ring(f.cx, f.cy, LAMP, 1.4, 0.6);
    // the light spills over the feet near him: each one it reaches glows for a moment
    for (const o of v.core.feet) {
      if (o === f || !o.alive || Math.abs(o.x - f.x) >= reach) continue;
      v.fx.ring(o.cx, o.cy, LAMP, 0.7, 0.5);
      v.fx.glint(o.cx, o.cy - 30, 2);
    }
  },
  killFx: ({ f, kind }, v) => {
    const s = f.scale;
    if (kind === 'meatmallet') {
      v.fx.ring(f.cx, f.cy + 40 * s, STEEL, 0.9, 0.5);
      v.shake(120, 0.003);
    } else if (kind === 'ovenmitt') {
      for (let i = 0; i < 4; i++) v.fx.puff(f.cx + (crand() - 0.5) * 80 * s, f.cy - 20, 3);
      v.fx.burn(f.cx, f.cy + 30 * s);
    } else if (kind === 'cheeseclog') {
      for (let i = 0; i < 3; i++) v.fx.stinkPuff(f.cx + (crand() - 0.5) * 100 * s, f.cy + (crand() - 0.5) * 60 * s);
      for (let i = 0; i < 6; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 120 * s, f.cy + (crand() - 0.5) * 80 * s, 0xf2c84a, 0.45);
    } else if (kind === 'courier') {
      for (let i = 0; i < 5; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 100 * s, f.cy + (crand() - 0.5) * 70 * s, 0xc89a5a, 0.5);
      v.fx.puff(f.cx, f.cy + 40 * s, 6);
    } else {
      v.fx.ring(f.cx, f.cy, LAMP, 0.9, 0.5);
      v.fx.puff(f.cx + 60 * s, f.cy, 4);
    }
  },
});
