// How Act 4's new feet move in play (src/game/liveKit.ts): Meat Mallet Boots, Oven Mitt Mitch, Stinky Cheese Clogs,
// Cobble Courier and Lamplighter Lou. Their art is in src/content/style/acts-g-1.ts and acts-g-2.ts; their trait
// moments (the mallet's armour, the lamplighter's lamps) are on the foot's brain from src/core/acts/act4.ts. Cosmetic
// randomness only through crand() (the game's seeded generator).

import { CX } from '../../art/feetCommon';
import { type LiveFoot, registerLive } from '../../game/liveKit';
import { crand } from '../../systems/cosmeticRandom';
import { drawFly } from '../style/pilot-bare';
import { CHEESE_DRIP, CHEESE_FUMES, MITT_CHAR } from '../style/acts-g-1';
import { LANTERN } from '../style/acts-g-2';

const R = () => crand();
const pm = () => crand() - 0.5;
type Em = ReturnType<LiveFoot['emitter']>;

/** A burst of dust (or grit, or crumbs) thrown out sideways when the foot lands. */
function landPuff(k: LiveFoot, em: Em, n: number, y: number, tint: number, spread = 70, a = 0.5): void {
  if (!k.landed) return;
  const s = k.f.type.scale;
  for (let i = 0, m = k.burst(n); i < m; i++) {
    const side = R() < 0.5 ? -1 : 1;
    em.emit(CX + side * (40 + R() * spread), y, { vx: side * (80 + R() * 160), vy: -30 - R() * 60, life: 0.6 + R() * 0.5, r0: 8 * s, r1: 26 * s, a, tint, fade: 0.05 });
  }
}

/** Where a point of a swinging part is now: (x, y) in its drawn frame, turned about its pivot by the part's swing. */
function swung(k: LiveFoot, name: string, pivot: [number, number], x: number, y: number): [number, number] {
  const a = k.swayImg(name)?.rotation ?? 0;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const dx = x - pivot[0];
  const dy = y - pivot[1];
  return [pivot[0] + dx * c - dy * sn, pivot[1] + dx * sn + dy * c];
}

// Meat Mallet Boots: the mallet swings on its loop, heavy and slow; the steel cap cracks as its armour comes off (the
// `cracks` part's frame follows the armour it has left), chips of steel flying off with each new crack; it lands with
// a thud, grit and a spark off the cap.
registerLive<{ grit: Em; chips: Em; seen: number }>('meatmallet', {
  rig: { swing: 0.7, squash: 0.8, breath: 0.8 },
  sway: {
    mallet: { k: 34, c: 4, gain: 0.9, idle: 0.05, flop: 1.2 },
    // (held still: only its frame changes)
    cracks: { k: 400, c: 40, gain: 0, idle: 0, flop: 0 },
  },
  setup: (k) => ({
    grit: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 24 }),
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
          for (let i = 0, n = k.burst(10); i < n; i++) st.chips.emit(CX + pm() * 160, 190 + R() * 40, { vx: pm() * 380, vy: -100 - R() * 220, life: 0.4 + R() * 0.3, r0: 2.6 * s, r1: 0.8 * s, a: 1, tint: R() < 0.5 ? 0xf4f8ff : 0xc8d0dc, grav: 900, fade: 0.02 });
        st.seen = frame;
        img.setFrame(frame);
      }
    }
    if (k.landed) for (let i = 0, n = k.burst(8); i < n; i++) st.chips.emit(CX + pm() * 160, 262, { vx: pm() * 380, vy: -80 - R() * 160, life: 0.3 + R() * 0.25, r0: 2.4 * s, r1: 0.8 * s, a: 1, tint: 0xfff0c0, grav: 900, fade: 0.02 });
    landPuff(k, st.grit, 12, 270, 0x9a8a78, 90, 0.5);
  },
});

// Oven Mitt Mitch: smoke curls off the scorched mitt; the loop on its cuff swings; as it drops, the char glows red-hot
// (its heat layer) and embers spit off it; it lands in a hiss of smoke.
registerLive<{ smoke: Em; embers: Em }>('ovenmitt', {
  rig: { swing: 1.1, squash: 1.2 },
  sway: { loop: { k: 50, c: 4, gain: 1.4, idle: 0.1, flop: 1.2 } },
  heat: { of: (f) => (f.state === 'descend' || f.state === 'stomp' ? 1 : 0.18), boost: 0.5 },
  setup: (k) => ({
    smoke: k.emitter({ frame: 'puff', curl: 40, drag: 0.8, max: 50 }),
    embers: k.emitter({ frame: 'ember', add: true, curl: 30, drag: 0.5, max: 40 }),
  }),
  tick(k, dt, { smoke, embers }) {
    const s = k.f.type.scale;
    const h = k.heat;
    smoke.rate('smoke', 2.2 + h * 4, dt, () => {
      const [x, y, rx] = MITT_CHAR[Math.floor(R() * MITT_CHAR.length)];
      smoke.emit(x + pm() * rx, y - 6, { vx: pm() * 20, vy: -40 - R() * 40, life: 1.4 + R() * 0.8, r0: 6 * s, r1: 30 * s, a: 0.3, tint: R() < 0.5 ? 0x5a5250 : 0x8a8280, fade: 0.25, grav: -20 });
    });
    if (h > 0.4)
      embers.rate('spit', 10 * h, dt, () => {
        const [x, y, rx, ry] = MITT_CHAR[Math.floor(R() * 3)];
        embers.emit(x + pm() * rx, y + pm() * ry, { vx: pm() * 60, vy: -70 - R() * 90, life: 0.6 + R() * 0.4, r0: 2.8 * s, r1: 0.8 * s, a: 1, tint: R() < 0.5 ? 0xff6a1a : 0xffc060, grav: -30, fade: 0.05 });
      });
    if (k.landed) for (let i = 0, n = k.burst(6); i < n; i++) smoke.emit(CX + pm() * 180, 250, { vx: pm() * 160, vy: -50 - R() * 60, life: 0.9, r0: 10 * s, r1: 36 * s, a: 0.4, tint: 0x6a6260, fade: 0.1 });
  },
});

// Stinky Cheese Clogs: green fumes rise off the rind (thicker as its stink cloud builds over a pizza), flies circle,
// the melted string droops and swings and a drop falls off its tip now and then; a landing shakes crumbs loose.
registerLive<{ fumes: Em; drops: Em; crumbs: Em }>('cheeseclog', {
  rig: { swing: 1.2, squash: 1.4, breath: 1.2 },
  sway: { drip: { k: 30, c: 2.5, gain: 1.6, idle: 0.12, flop: 1.8 } },
  setup(k) {
    const key = k.sheet('lk_fly', 64, 56, 3, (ctx, i) => {
      ctx.translate(32, 30);
      drawFly(ctx, 1.9, [0, 0.55, 1][i]);
    });
    k.swarm({ key, frames: 3, count: 3, at: [CX, 150], rx: 150, ry: 110, speed: 1.3, jitter: 22, scale: 0.5 });
    return {
      fumes: k.emitter({ frame: 'soft', curl: 50, drag: 0.7, max: 60 }),
      drops: k.emitter({ frame: 'drop', drag: 0.2, max: 8 }),
      crumbs: k.emitter({ frame: 'mote', drag: 0.4, max: 24 }),
    };
  },
  tick(k, dt, { fumes, drops, crumbs }) {
    const s = k.f.type.scale;
    const stinking = Math.min(1, Number(k.f.stink ?? 0));
    fumes.rate('reek', 3 + stinking * 10, dt, () => {
      const [x, y] = CHEESE_FUMES[Math.floor(R() * CHEESE_FUMES.length)];
      fumes.emit(x + pm() * 30, y, { vx: pm() * 30, vy: -30 - R() * 40, life: 1.6 + R() * 0.8, r0: 10 * s, r1: 46 * s, a: 0.16 + stinking * 0.14, tint: R() < 0.5 ? 0x9ac850 : 0xc8d860, fade: 0.25, grav: -15 });
    });
    drops.rate('drip', 0.5, dt, () => {
      const [x, y] = swung(k, 'drip', CHEESE_DRIP, CHEESE_DRIP[0], CHEESE_DRIP[1] + 80);
      drops.emit(x, y, { vx: 0, vy: 30, life: 0.9, r0: 4 * s, r1: 3 * s, a: 0.95, tint: 0xf2c84a, grav: 700, fade: 0.05 });
    });
    if (k.landed)
      for (let i = 0, n = k.burst(8); i < n; i++) crumbs.emit(CX + pm() * 180, 230 + R() * 20, { vx: pm() * 260, vy: -80 - R() * 140, life: 0.7, r0: 3.4 * s, r1: 2.4 * s, a: 1, tint: R() < 0.6 ? 0xf2c84a : 0xd8742a, grav: 800, fade: 0.05 });
  },
});

// Cobble Courier: the parcel bounces on its strap as he weaves; dust kicks up off the cobbles behind him while he
// moves, and a puff of it when he lands.
registerLive<{ dust: Em; streak: Em }>('courier', {
  rig: { swing: 1.6, squash: 1.2 },
  sway: { parcel: { k: 44, c: 3, gain: 1.8, idle: 0.1, flop: 1.6 } },
  setup: (k) => ({
    dust: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 30 }),
    streak: k.emitter({ frame: 'mote', drag: 0.6, below: true, max: 30 }),
  }),
  tick(k, dt, { dust, streak }) {
    const s = k.f.type.scale;
    const moving = Math.min(1, Math.abs(k.vx) / 260);
    if (moving > 0.15) {
      const side = k.vx > 0 ? -1 : 1;
      streak.rate('streak', 14 * moving, dt, () => {
        streak.emit(CX + side * (90 + R() * 40), 60 + R() * 180, { vx: side * (120 + R() * 80), vy: pm() * 20, life: 0.35, r0: 3 * s, r1: 1.5 * s, a: 0.7, tint: 0xfff4e0, fade: 0.3 });
      });
      dust.rate('kick', 6 * moving, dt, () => {
        dust.emit(CX + side * (60 + R() * 50), 250, { vx: side * (40 + R() * 60), vy: -20 - R() * 30, life: 0.6, r0: 6 * s, r1: 20 * s, a: 0.35, tint: 0xb8a890, fade: 0.1 });
      });
    }
    landPuff(k, dust, 10, 264, 0xb8a890, 70, 0.45);
  },
});

// Lamplighter Lou: his lantern swings on its hook and its flame flickers, a moth or two circling it; when he lights a
// lamp (the brain's `lit` count changes) the lantern flares and sparks fly up off it.
registerLive<{ glow: Em; sparks: Em; dust: Em; seen: number; t: number }>('lamplighter', {
  rig: { swing: 1.0, squash: 1.0, breath: 1.2 },
  sway: { lantern: { k: 32, c: 3, gain: 1.2, idle: 0.08, flop: 1.0 } },
  setup(k) {
    const key = k.sheet('lk_moth', 40, 32, 3, (ctx, i) => {
      ctx.translate(20, 16);
      const w = [1, 0.55, 0.15][i];
      for (const sd of [-1, 1]) {
        ctx.fillStyle = '#d8ccb0';
        ctx.beginPath();
        ctx.ellipse(sd * 7 * w, -2, 8 * w + 1, 6, sd * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,40,20,.6)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = '#6a5a40';
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.6, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    k.swarm({ key, frames: 3, count: 2, at: [LANTERN.x, LANTERN.y - 10], rx: 40, ry: 30, speed: 2.2, jitter: 10, scale: 0.42 });
    return {
      glow: k.emitter({ frame: 'soft', add: true, drag: 0, max: 30 }),
      sparks: k.emitter({ frame: 'ember', add: true, drag: 0.5, max: 40 }),
      dust: k.emitter({ frame: 'puff', curl: 20, drag: 1.4, below: true, max: 20 }),
      seen: Number(k.f.brain.lit ?? 0),
      t: 9,
    };
  },
  tick(k, dt, st) {
    const s = k.f.type.scale;
    const lit = Number(k.f.brain.lit ?? 0);
    const [lx, ly] = swung(k, 'lantern', LANTERN.pivot, LANTERN.x + (LANTERN.y - LANTERN.pivot[1]) * -Math.sin(LANTERN.tilt), LANTERN.y);
    if (lit !== st.seen) {
      st.seen = lit;
      st.t = 0;
      for (let i = 0, n = k.burst(16); i < n; i++) st.sparks.emit(lx + pm() * 20, ly - 20, { vx: pm() * 160, vy: -80 - R() * 160, life: 0.6 + R() * 0.5, r0: 3 * s, r1: 1 * s, a: 1, tint: R() < 0.5 ? 0xffd27a : 0xfff4c0, grav: 120, fade: 0.05 });
    }
    st.t += dt;
    const flare = st.t < 1.2 ? 1 - st.t / 1.2 : 0;
    // the flame's flicker: a warm halo round the glass, pulsing
    st.glow.rate('halo', 14, dt, () => {
      st.glow.emit(lx + pm() * 4, ly + pm() * 4, { life: 0.22, r0: (34 + flare * 60) * s, r1: (30 + flare * 50) * s, a: 0.16 + R() * 0.08 + flare * 0.35, tint: R() < 0.5 ? 0xffc86a : 0xffa040, fade: 0.4 });
    });
    st.sparks.rate('ember', 0.8, dt, () => {
      st.sparks.emit(lx + pm() * 8, ly - 34, { vx: pm() * 20, vy: -40 - R() * 30, life: 0.8, r0: 2 * s, r1: 0.6 * s, a: 0.9, tint: 0xffc060, grav: -10, fade: 0.1 });
    });
    landPuff(k, st.dust, 8, 258, 0x9a9088, 70, 0.4);
  },
});
