// How the themed feet's last batch moves in play (src/game/liveKit.ts): Raptor Claws, Seagull Feet, Penguin Paddlers,
// Petrified Feet and Shade Slippers. Their art is in src/content/style/acts-i-1.ts and acts-i-2.ts; their trait
// moments are the view's (src/game/view/acts/extras.ts). Cosmetic randomness only through crand() (the game's seeded
// generator).

import { CX } from '../../art/feetCommon';
import { type LiveFoot, registerLive } from '../../game/liveKit';
import { crand } from '../../systems/cosmeticRandom';
import { save } from '../../systems/save';
import { PET_CRACK, SHADE_COIN } from '../style/acts-i-2';

const R = () => crand();
const pm = () => crand() - 0.5;
type Em = ReturnType<LiveFoot['emitter']>;

/** A burst of dust (or sand, snow, grit) thrown out sideways when the foot lands. */
function landPuff(k: LiveFoot, em: Em, n: number, y: number, tint: number, spread = 70, a = 0.5): void {
  if (!k.landed) return;
  const s = k.f.type.scale;
  for (let i = 0, m = k.burst(n); i < m; i++) {
    const side = R() < 0.5 ? -1 : 1;
    em.emit(CX + side * (40 + R() * spread), y, { vx: side * (80 + R() * 160), vy: -30 - R() * 60, life: 0.6 + R() * 0.5, r0: 8 * s, r1: 26 * s, a, tint, fade: 0.05 });
  }
}

// Raptor Claws: the toes twitch (the wiggle), it breathes fast like a hunter, and its claws scrape sparks and grit off
// the floor as the pack lands.
registerLive<{ grit: Em; sparks: Em }>('raptor', {
  wiggle: true,
  rig: { swing: 1.5, squash: 1.35, breath: 1.7 },
  setup: (k) => ({
    grit: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 20 }),
    sparks: k.emitter({ frame: 'spark', add: true, drag: 0.3, max: 20 }),
  }),
  tick(k, _dt, { grit, sparks }) {
    const s = k.f.type.scale;
    if (k.landed) for (let i = 0, n = k.burst(7); i < n; i++) sparks.emit(CX + pm() * 180, 262, { vx: pm() * 340, vy: -40 - R() * 120, life: 0.25, r0: 2.4 * s, r1: 0.8 * s, a: 1, tint: 0xfff0c8, grav: 700, fade: 0.02 });
    landPuff(k, grit, 8, 262, 0xb8946a, 80, 0.45);
  },
});

// Seagull Feet: the wings beat (a flurry when it's knocked back: the flutter trait has it right itself fast), a white
// feather drifts off now and then, and it lands with a puff of sand.
registerLive<{ feathers: Em; sand: Em; ph: number; flap: number }>('gull', {
  wiggle: true,
  rig: { swing: 1.5, squash: 1.2 },
  sway: { wingL: { k: 50, c: 5, gain: 0.8, idle: 0.08, below: true }, wingR: { k: 50, c: 5, gain: 0.8, idle: 0.08, below: true } },
  setup: (k) => ({
    feathers: k.emitter({ frame: 'flake', curl: 50, drag: 0.8, max: 16 }),
    sand: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 20 }),
    ph: R() * 6,
    flap: 0,
  }),
  tick(k, dt, st) {
    const s = k.f.type.scale;
    const f = k.f;
    if (k.vy < -500) st.flap = 1;
    st.flap = Math.max(0, st.flap - dt * 1.4);
    const fast = f.state === 'descend' || k.windingUp ? 1.7 : 1;
    st.ph += dt * (3.2 * fast + st.flap * 6) * Math.PI * 2;
    const amp = (save.settings.reducedMotion ? 0.18 : 0.38) * (1 + st.flap * 0.6);
    const beat = Math.sin(st.ph) * amp;
    for (const [name, sd] of [['wingL', -1], ['wingR', 1]] as const) {
      const img = k.swayImg(name);
      if (img) img.rotation = sd * beat + img.rotation * 0.4;
    }
    st.feathers.rate('feather', 0.4 + st.flap * 3, dt, () => {
      const side = R() < 0.5 ? -1 : 1;
      st.feathers.emit(CX + side * (60 + R() * 50), 40 + R() * 50, { vx: side * (20 + R() * 40), vy: 20, life: 2, r0: 6 * s, r1: 5 * s, a: 0.95, tint: R() < 0.7 ? 0xf8f6f0 : 0xb8c0cc, spin: 2, grav: 30, fade: 0.1 });
    });
    landPuff(k, st.sand, 8, 262, 0xe0cc9a, 80, 0.4);
  },
});

// Penguin Paddlers: a broad waddle (the rig's swing), the flippers flap (wildly as it trips: clumsy bounces it back
// up), the scarf's end swings, and it lands in a puff of snow.
registerLive<{ snow: Em; ph: number; flail: number }>('penguin', {
  rig: { swing: 2.2, squash: 1.4, breath: 1.2 },
  sway: {
    flipL: { k: 40, c: 4, gain: 0.9, idle: 0.1, below: true },
    flipR: { k: 40, c: 4, gain: 0.9, idle: 0.1, below: true },
    scarf: { k: 22, c: 2.4, gain: 1.8, idle: 0.15, flop: 1.6 },
  },
  setup: (k) => ({
    snow: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 24 }),
    ph: R() * 6,
    flail: 0,
  }),
  tick(k, dt, st) {
    // a trip throws it back up (the clumsy trait's bounce): its flippers flail
    if (k.vy < -300) st.flail = 1;
    st.flail = Math.max(0, st.flail - dt * 1.6);
    st.ph += dt * (1.6 + st.flail * 7) * Math.PI * 2;
    const amp = (save.settings.reducedMotion ? 0.08 : 0.16) + st.flail * 0.5;
    const beat = Math.sin(st.ph) * amp;
    for (const [name, sd] of [['flipL', -1], ['flipR', 1]] as const) {
      const img = k.swayImg(name);
      if (img) img.rotation = sd * (beat + 0.06) + img.rotation * 0.4;
    }
    landPuff(k, st.snow, 10, 252, 0xf0f6ff, 80, 0.55);
  },
});

// Petrified Feet: heavy and slow (a stiff rig), grit trickles from its crack now and then, a glint runs over the polish,
// and it lands like a statue set down: stone dust and chips.
registerLive<{ grit: Em; glint: Em; dust: Em }>('petrified', {
  rig: { swing: 0.5, squash: 0.5, breath: 0.4 },
  setup: (k) => ({
    grit: k.emitter({ frame: 'spark', drag: 0.2, max: 16 }),
    glint: k.emitter({ frame: 'spark', add: true, drag: 0, max: 6 }),
    dust: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 30 }),
  }),
  tick(k, dt, { grit, glint, dust }) {
    const s = k.f.type.scale;
    grit.rate('grit', 1.2, dt, () => {
      const [x, y] = PET_CRACK[Math.floor(R() * PET_CRACK.length)];
      grit.emit(x + pm() * 4, y, { vx: pm() * 20, vy: 10, life: 0.8, r0: 2 * s, r1: 1.4 * s, a: 0.9, tint: R() < 0.5 ? 0xd8d4cc : 0x9a968e, grav: 600, fade: 0.05 });
    });
    glint.rate('polish', 0.6, dt, () => {
      glint.emit(CX - 60 + R() * 60, 40 + R() * 120, { life: 0.35, r0: 2, r1: 14 * s, a: 1, tint: 0xffffff, fade: 0.4 });
    });
    if (k.landed) for (let i = 0, n = k.burst(8); i < n; i++) grit.emit(CX + pm() * 200, 262, { vx: pm() * 300, vy: -60 - R() * 140, life: 0.4, r0: 3 * s, r1: 1 * s, a: 1, tint: 0xe8e4dc, grav: 900, fade: 0.02 });
    landPuff(k, dust, 14, 266, 0xd8d4cc, 110, 0.5);
  },
});

// Shade Slippers: a trail of grey smoke rises off it and cold motes drift up from its hem; its coin glints; its glow
// layer breathes (the cold light in its seams). Its phase (the trait) fades it nearly out and back (FootView).
registerLive<{ smoke: Em; motes: Em; glint: Em }>('shade', {
  rig: { swing: 1.0, squash: 0.8, breath: 1.4 },
  glow: { rate: 0.6, depth: 0.45, base: 0.55 },
  setup: (k) => ({
    smoke: k.emitter({ frame: 'soft', curl: 40, drag: 0.6, below: true, max: 40 }),
    motes: k.emitter({ frame: 'mote', add: true, drag: 0.5, max: 24 }),
    glint: k.emitter({ frame: 'spark', add: true, drag: 0, max: 4 }),
  }),
  tick(k, dt, { smoke, motes, glint }) {
    const s = k.f.type.scale;
    smoke.rate('smoke', 7, dt, () => {
      const side = R() < 0.5 ? -1 : 1;
      smoke.emit(CX + side * (50 + R() * 50), 60 + R() * 170, { vx: side * (10 + R() * 30), vy: -30 - R() * 40, life: 1.3 + R() * 0.7, r0: 20 * s, r1: 58 * s, a: 0.3, tint: R() < 0.6 ? 0x8a98ac : 0x5a6478, grav: -20, fade: 0.3 });
    });
    motes.rate('motes', 4, dt, () => {
      motes.emit(CX + pm() * 140, 240, { vx: pm() * 20, vy: -40 - R() * 40, life: 1 + R() * 0.5, r0: 3 * s, r1: 1 * s, a: 0.8, tint: R() < 0.5 ? 0xbfe6ff : 0xe8f6ff, grav: -20, fade: 0.2 });
    });
    glint.rate('coin', 0.5, dt, () => {
      glint.emit(SHADE_COIN[0] - 8, SHADE_COIN[1] - 6, { life: 0.35, r0: 2, r1: 12 * s, a: 1, tint: 0xffe8a0, fade: 0.4 });
    });
  },
});
