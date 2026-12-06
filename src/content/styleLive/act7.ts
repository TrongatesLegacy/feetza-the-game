// How Act 7's new feet move in play (src/game/liveKit.ts): Speedster Sneakers, Sidekick Slippers, Outrunner Claws,
// the Chitoeri Trooper, the Ebony Toe and the Obsidian Brute. Their art is in src/content/style/acts-h-1.ts and
// acts-h-2.ts; their trait moments (the brute's armour) are on the foot's brain from src/core/acts/act7b.ts, and the
// trooper's charge, bolts and the herald's threads are the view's (src/game/view/acts/act7b.ts). Cosmetic randomness
// only through crand() (the game's seeded generator).

import { CX } from '../../art/feetCommon';
import { type LiveFoot, registerLive } from '../../game/liveKit';
import { crand } from '../../systems/cosmeticRandom';
import { SPEED_FINS } from '../style/acts-h-1';
import { EBON_STONE } from '../style/acts-h-2';

const R = () => crand();
const pm = () => crand() - 0.5;
type Em = ReturnType<LiveFoot['emitter']>;

/** A burst of dust (or grit) thrown out sideways when the foot lands. */
function landPuff(k: LiveFoot, em: Em, n: number, y: number, tint: number, spread = 70, a = 0.5): void {
  if (!k.landed) return;
  const s = k.f.type.scale;
  for (let i = 0, m = k.burst(n); i < m; i++) {
    const side = R() < 0.5 ? -1 : 1;
    em.emit(CX + side * (40 + R() * spread), y, { vx: side * (80 + R() * 160), vy: -30 - R() * 60, life: 0.6 + R() * 0.5, r0: 8 * s, r1: 26 * s, a, tint, fade: 0.05 });
  }
}

// Speedster Sneakers: a red blur streams off it whenever it moves (faster, thicker), static crackles off its gold fins,
// and it lands in a burst of sparks and dust.
registerLive<{ blur: Em; sparks: Em; dust: Em }>('speedster', {
  rig: { swing: 1.7, squash: 1.3 },
  setup: (k) => ({
    blur: k.emitter({ frame: 'soft', add: true, drag: 1.2, below: true, max: 60 }),
    sparks: k.emitter({ frame: 'spark', add: true, drag: 0.4, max: 30 }),
    dust: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 24 }),
  }),
  tick(k, dt, { blur, sparks, dust }) {
    const s = k.f.type.scale;
    const sp = Math.hypot(k.vx, k.vy);
    const moving = Math.min(1, sp / 300);
    // the red blur: ghosts of its body left behind as it goes
    blur.rate('blur', 4 + 26 * moving, dt, () => {
      const back = sp > 1 ? [-k.vx / sp, -k.vy / sp] : [0, -1];
      const d = 20 + R() * 60 * moving;
      blur.emit(CX + back[0] * d + pm() * 120, 140 + back[1] * d + pm() * 160, { vx: back[0] * 60, vy: back[1] * 60, life: 0.28 + R() * 0.2, r0: 40 * s, r1: 22 * s, a: 0.1 + 0.18 * moving, tint: R() < 0.6 ? 0xff2a1a : 0xff8a2a, fade: 0.35 });
    });
    // static crackling off the fins
    sparks.rate('static', 2.5 + 6 * moving, dt, () => {
      const [fx, fy] = SPEED_FINS[R() < 0.5 ? 0 : 1];
      const side = fx < CX ? -1 : 1;
      sparks.emit(fx + side * (20 + R() * 24), fy - 6 + pm() * 20, { vx: side * (60 + R() * 120), vy: -40 - R() * 80, life: 0.18 + R() * 0.14, r0: 3 * s, r1: 0.8 * s, a: 1, tint: R() < 0.5 ? 0xfff0a0 : 0xffd23f, fade: 0.05 });
    });
    if (k.landed) for (let i = 0, n = k.burst(10); i < n; i++) sparks.emit(CX + pm() * 160, 258, { vx: pm() * 420, vy: -60 - R() * 160, life: 0.3, r0: 2.6 * s, r1: 0.8 * s, a: 1, tint: 0xffe080, grav: 700, fade: 0.02 });
    landPuff(k, dust, 8, 262, 0xb89a90, 80, 0.4);
  },
});

// Sidekick Slippers: the yellow cape flaps behind every move; a little green sparkle now and then off its satchel (it's
// always ready with a plaster); it lands with a soft puff.
registerLive<{ glints: Em; dust: Em }>('sidekick', {
  rig: { swing: 1.3, squash: 1.3, breath: 1.1 },
  sway: { cape: { k: 26, c: 2.6, gain: 2.0, idle: 0.18, flop: 1.8 } },
  setup: (k) => ({
    glints: k.emitter({ frame: 'spark', add: true, drag: 0.6, max: 12 }),
    dust: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 20 }),
  }),
  tick(k, dt, { glints, dust }) {
    const s = k.f.type.scale;
    glints.rate('kit', 0.7, dt, () => {
      glints.emit(CX - 84 + pm() * 30, 130 + pm() * 30, { vx: pm() * 30, vy: -30 - R() * 30, life: 0.5, r0: 3 * s, r1: 0.8 * s, a: 0.9, tint: 0x9affb0, fade: 0.1 });
    });
    landPuff(k, dust, 8, 256, 0xa8b898, 70, 0.35);
  },
});

// Outrunner Claws: the six toes flex and twitch (the wiggle), it breathes fast, and the claws scrape sparks and grit
// off the table when it lands.
registerLive<{ grit: Em; sparks: Em }>('outrunner', {
  wiggle: true,
  rig: { swing: 1.5, squash: 1.4, breath: 1.6 },
  setup: (k) => ({
    grit: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 20 }),
    sparks: k.emitter({ frame: 'spark', add: true, drag: 0.3, max: 20 }),
  }),
  tick(k, _dt, { grit, sparks }) {
    const s = k.f.type.scale;
    if (k.landed) for (let i = 0, n = k.burst(8); i < n; i++) sparks.emit(CX + pm() * 190, 262, { vx: pm() * 360, vy: -40 - R() * 120, life: 0.25, r0: 2.4 * s, r1: 0.8 * s, a: 1, tint: 0xfff0d0, grav: 700, fade: 0.02 });
    landPuff(k, grit, 8, 262, 0x9a9a92, 80, 0.4);
  },
});

// Chitoeri Trooper: the cyan seams between its plates and the blaster's cell pulse (its glow layer); a thin wisp of
// vapour curls off the cell; it lands with a clank of sparks and a puff of dust.
registerLive<{ vapour: Em; sparks: Em; dust: Em }>('chitoeri', {
  rig: { swing: 1.0, squash: 0.9 },
  glow: { rate: 1.3, depth: 0.35, base: 0.7 },
  setup: (k) => ({
    vapour: k.emitter({ frame: 'soft', add: true, curl: 30, drag: 0.8, max: 20 }),
    sparks: k.emitter({ frame: 'spark', add: true, drag: 0.3, max: 20 }),
    dust: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 20 }),
  }),
  tick(k, dt, { vapour, sparks, dust }) {
    const s = k.f.type.scale;
    vapour.rate('cell', 2, dt, () => {
      vapour.emit(CX + 92 + pm() * 6, 40, { vx: pm() * 20, vy: -30 - R() * 20, life: 0.8, r0: 6 * s, r1: 16 * s, a: 0.18, tint: 0x6ae8ff, grav: -10, fade: 0.3 });
    });
    if (k.landed) for (let i = 0, n = k.burst(8); i < n; i++) sparks.emit(CX + pm() * 180, 260, { vx: pm() * 360, vy: -60 - R() * 140, life: 0.3, r0: 2.6 * s, r1: 0.8 * s, a: 1, tint: 0xfff0c0, grav: 800, fade: 0.02 });
    landPuff(k, dust, 10, 266, 0x9a9488, 80, 0.45);
  },
});

// Ebony Toe: the violet stone and the slipper's point glow and breathe (its glow layer); bits of the lab (bolts,
// shards of glass, a nut) drift round it in its mind's grip, and violet motes rise off its point.
registerLive<{ motes: Em }>('ebonytoe', {
  rig: { swing: 0.8, squash: 0.7, breath: 1.3 },
  glow: { rate: 0.7, depth: 0.4, base: 0.6 },
  setup(k) {
    const key = k.sheet('lk_ebonshards', 40, 40, 3, (ctx, i) => {
      ctx.translate(20, 20);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(20,16,40,.9)';
      if (i === 0) {
        // a shard of glass
        ctx.fillStyle = 'rgba(200,210,240,.85)';
        ctx.beginPath();
        ctx.moveTo(-9, 8);
        ctx.lineTo(2, -11);
        ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fillRect(0, -6, 2, 6);
      } else if (i === 1) {
        // a hex nut
        ctx.fillStyle = '#9aa0ac';
        ctx.beginPath();
        for (let j = 0; j < 6; j++) ctx.lineTo(Math.cos((j / 6) * Math.PI * 2) * 9, Math.sin((j / 6) * Math.PI * 2) * 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2a2a34';
        ctx.beginPath();
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // a bolt
        ctx.fillStyle = '#b8bcc8';
        ctx.fillRect(-2.5, -10, 5, 16);
        ctx.strokeRect(-2.5, -10, 5, 16);
        ctx.fillStyle = '#8a909c';
        ctx.fillRect(-6, 5, 12, 5);
        ctx.strokeRect(-6, 5, 12, 5);
      }
    });
    k.swarm({ key, frames: 3, count: 4, at: [CX, 120], rx: 150, ry: 70, speed: 0.9, jitter: 8, scale: 0.6, upright: 0.002 });
    return { motes: k.emitter({ frame: 'mote', add: true, drag: 0.5, max: 30 }) };
  },
  tick(k, dt, { motes }) {
    const s = k.f.type.scale;
    motes.rate('motes', 5, dt, () => {
      const at = R() < 0.6 ? [CX + pm() * 40, 236] : [EBON_STONE[0] + pm() * 16, EBON_STONE[1]];
      motes.emit(at[0], at[1], { vx: pm() * 30, vy: -40 - R() * 40, life: 0.9 + R() * 0.5, r0: 3 * s, r1: 1 * s, a: 0.8, tint: R() < 0.5 ? 0xb89aff : 0xe8dcff, grav: -20, fade: 0.2 });
    });
  },
});

// Obsidian Brute: the glass cracks as its armour comes off (the `cracks` part's frame follows the armour it has left),
// glass chips flying off with each new crack; it lands like a falling wall, grit and chips flying.
registerLive<{ grit: Em; chips: Em; seen: number }>('obsidian', {
  rig: { swing: 0.6, squash: 0.7, breath: 0.7 },
  sway: { cracks: { k: 400, c: 40, gain: 0, idle: 0, flop: 0 } },
  setup: (k) => ({
    grit: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 30 }),
    chips: k.emitter({ frame: 'spark', add: true, drag: 0.3, max: 30 }),
    seen: 0,
  }),
  tick(k, _dt, st) {
    const s = k.f.type.scale;
    const a0 = Number(k.f.brain.armor0 ?? 0);
    const img = k.swayImg('cracks');
    if (img && a0 > 0) {
      img.rotation = 0;
      const frame = Math.max(0, Math.min(4, Math.round((1 - Math.max(0, k.f.armor) / a0) * 4)));
      if (frame !== st.seen) {
        if (frame > st.seen)
          for (let i = 0, n = k.burst(10); i < n; i++) st.chips.emit(CX + pm() * 180, 190 + R() * 50, { vx: pm() * 380, vy: -100 - R() * 220, life: 0.4 + R() * 0.3, r0: 3 * s, r1: 1 * s, a: 1, tint: R() < 0.5 ? 0xd8ccff : 0x9a8ad8, grav: 900, fade: 0.02 });
        st.seen = frame;
        img.setFrame(frame);
      }
    }
    if (k.landed) for (let i = 0, n = k.burst(6); i < n; i++) st.chips.emit(CX + pm() * 200, 268, { vx: pm() * 380, vy: -80 - R() * 160, life: 0.3, r0: 2.4 * s, r1: 0.8 * s, a: 1, tint: 0xc8b8ff, grav: 900, fade: 0.02 });
    landPuff(k, st.grit, 14, 274, 0x6a6470, 110, 0.55);
  },
});
