// Act 6's Legendaries' auras and signatures on the table (docs/pizza-plan.md, section 17), plugged into the living
// pizzas' hooks (AURAS and SIGNATURES in src/game/pizzaAlive.ts) like the earlier acts' (src/game/legendAuras*.ts).
// Each stays round and under the pie: glows and lights under the plate, what circles or rises round it between the
// plate and the pie (passing behind it), so the face, slices, labels, freshness bar and shield always draw over it.
// Calm (reduced motion) and basic (low graphics) still show it, quieter; a stale or perk-frozen pie's aura dims.
// Cosmetic: crand().
//
// - Hammy Ha: a ring of ki round the plate, pink and gold, that brightens with each word of its charge (its flag,
//   hamCharge), sparks drifting up off it faster as it builds, a warm glow under the plate.
// - The Witching Hour: the Phantom King's clock cast on the table under the pie, its hands turning slowly (and
//   spinning back when it's stomped), the hourglass at the plate's edge with its sand trickling, wisps drifting up.
// - Yeti's Igloo: an icy glow and a drift of snow round the plate, the Yeti's footprints pressed in it, snow falling
//   gently round the pie.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { legendLook } from './legendary';
import { ensure6 } from './legendView6';
import { AURAS, SIGNATURES, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';

const ADD = Phaser.BlendModes.ADD;
const HAM = [0xff6fb4, 0xffd23f, 0xfff6e8];

interface Mote {
  img: Phaser.GameObjects.Image;
  t: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  s0: number;
  s1: number;
  a: number;
  ph: number;
  spin: number;
}

const mote = (img: Phaser.GameObjects.Image): Mote => ({ img: img.setVisible(false), t: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, s0: 0, s1: 0, a: 0, ph: 0, spin: 0 });
const free = (ms: Mote[]) => ms.find((m) => m.t >= m.life);

function stepMotes(ms: Mote[], dt: number, sway = 0, q = 1): void {
  for (const m of ms) {
    if (m.t >= m.life) {
      m.img.setVisible(false);
      continue;
    }
    m.t += dt;
    const u = Math.min(1, m.t / m.life);
    m.x += (m.vx + Math.sin(m.t * 2.2 + m.ph) * sway) * dt;
    m.y += m.vy * dt;
    m.img
      .setVisible(true)
      .setPosition(m.x, m.y)
      .setScale(m.s0 + (m.s1 - m.s0) * u)
      .setRotation(m.img.rotation + m.spin * dt)
      .setAlpha(q * m.a * Math.sin(Math.PI * Math.min(1, u * 1.1)));
  }
}

// ════════════════════════════ Hammy Ha ════════════════════════════

AURAS.hammyha = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure6(sc);
  const look = legendLook('hammyha');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.26);
  const warm = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.14);
  const ring = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col).setBlendMode(ADD).setAlpha(0.3);
  const ring2 = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col2).setBlendMode(ADD).setAlpha(0.15);
  const sparks: Mote[] = Array.from({ length: 12 }, () => mote(sc.add.image(0, 0, 'pk_hamspark').setBlendMode(ADD)));
  c.under.add([warm, glow, ring2, ring]);
  c.mid.add(sparks.map((m) => m.img));
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let ch = 0;
  let lastF: AuraFrame | null = null;
  const rise = (f: AuraFrame, burst: boolean) => {
    const m = free(sparks);
    if (!m) return;
    const s = c.s();
    const a = Math.PI + crand() * Math.PI;
    m.x = Math.cos(a) * f.prx * (0.95 + crand() * 0.15);
    m.y = -4 + Math.sin(a) * f.pry * (0.95 + crand() * 0.15);
    m.vx = burst ? Math.cos(a) * 50 * s : (crand() - 0.5) * 8 * s;
    m.vy = -(burst ? 70 : 26 + 40 * ch) * s;
    m.t = 0;
    m.life = 0.6 + crand() * 0.5;
    m.s0 = (0.22 + crand() * 0.16 + 0.1 * ch) * s;
    m.s1 = m.s0 * 0.3;
    m.a = 0.9;
    m.ph = crand() * 6;
    m.spin = (crand() - 0.5) * 4;
    m.img.setTint(HAM[Math.floor(crand() * 3)]);
  };
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      // (its charge: the word it's on, eased in)
      const want = Math.max(0, Math.min(3, Number(c.flags().hamCharge ?? 0))) / 3;
      ch += (want - ch) * Math.min(1, dt * 6);
      const q = f.quiet ? 0.45 : 1;
      const br = calm ? 0 : Math.sin(t * (1.6 + 6 * ch));
      const k = 1 + 1.2 * ch;
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * Math.min(0.9, (0.26 + 0.04 * br + 0.3 * flare) * k));
      warm.setPosition(0, -2).setScale((f.prx * 2.1) / 256, (f.pry * 2.1) / 256).setAlpha(q * Math.min(0.8, (0.14 + 0.04 * br + 0.2 * flare) * k));
      ring.setPosition(0, -4).setScale((f.prx * 2.2 * (1 + 0.02 * br)) / 256, (f.pry * 2.25 * (1 + 0.02 * br)) / 256).setAlpha(q * Math.min(1, (0.28 + 0.08 * br + 0.35 * flare) * k));
      const u = calm ? 0.5 : (t * (0.5 + ch)) % 1;
      ring2.setPosition(0, -4).setScale((f.prx * (2.0 + 0.6 * u)) / 256, (f.pry * (2.05 + 0.6 * u)) / 256).setAlpha(q * (0.2 + 0.3 * ch) * Math.sin(Math.PI * u));
      acc += dt * (calm ? 0.6 : 2 + 10 * ch + 6 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        rise(f, false);
      }
      stepMotes(sparks, dt, calm ? 0 : 6, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (lastF && !lastF.calm) for (let i = 0; i < Math.round(5 * k); i++) rise(lastF, true);
    },
    setVisible(on) {
      for (const o of [glow, warm, ring, ring2]) o.setVisible(on);
      if (!on) for (const m of sparks) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ The Witching Hour ════════════════════════════

AURAS.witchinghour = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure6(sc);
  const look = legendLook('witchinghour');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.24);
  const candle = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.12);
  // the clock cast on the table under the pie, its hands turning
  const face = sc.add.image(0, 0, 'pk_ghostclock').setBlendMode(ADD).setAlpha(0.3);
  const minute = sc.add.image(0, 0, 'pk_minutehand').setOrigin(0.5, 0.88).setBlendMode(ADD).setAlpha(0.4);
  const hour = sc.add.image(0, 0, 'pk_hourhand').setOrigin(0.5, 0.88).setBlendMode(ADD).setAlpha(0.4);
  // the hourglass at the plate's back-left edge, its sand trickling
  const glass = sc.add.image(0, 0, 'pk_hourglass').setOrigin(0.5, 1);
  const grains: Mote[] = Array.from({ length: 4 }, () => mote(sc.add.image(0, 0, 'pk_sandgrain').setBlendMode(ADD)));
  const wisps: Mote[] = Array.from({ length: 5 }, () => mote(sc.add.image(0, 0, 'pk_wisp').setBlendMode(ADD)));
  c.under.add([glow, candle, face, minute, hour]);
  c.mid.add([glass, ...grains.map((m) => m.img), ...wisps.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let back = 0;
  let acc = 0;
  let grainT = 0;
  let mA = crand() * Math.PI * 2;
  let hA = crand() * Math.PI * 2;
  let lastF: AuraFrame | null = null;
  const wisp = (f: AuraFrame) => {
    const m = free(wisps);
    if (!m) return;
    const s = c.s();
    const a = Math.PI + crand() * Math.PI;
    m.x = Math.cos(a) * f.prx * (1 + crand() * 0.15);
    m.y = -4 + Math.sin(a) * f.pry;
    m.vx = (crand() - 0.5) * 8 * s;
    m.vy = -18 * s;
    m.t = 0;
    m.life = 1.6 + crand() * 0.8;
    m.s0 = 0.25 * s;
    m.s1 = 0.45 * s;
    m.a = 0.45;
    m.ph = crand() * 6;
    m.spin = (crand() - 0.5) * 0.6;
  };
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      const s = c.s();
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      back = Math.max(0, back - dt * 1.6);
      const q = f.quiet ? 0.45 : 1;
      const br = calm ? 0 : Math.sin(t * 1.1);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.24 + 0.04 * br + 0.3 * flare));
      // (the candle's warm flicker, off the left)
      candle.setPosition(-f.prx * 0.6, -6).setScale((f.prx * 1.6) / 256, (f.pry * 1.8) / 256).setAlpha(q * (0.12 + (calm ? 0 : 0.05 * Math.sin(t * 9) * Math.sin(t * 3.3))));
      // the clock: a slow turn forward; stomped, it spins back
      if (!calm) {
        mA += dt * (Math.PI * 2 / 30) - dt * back * 14;
        hA += dt * (Math.PI * 2 / 360) - dt * back * 1.2;
      }
      const kx = (f.prx * 2.05) / 260;
      const ky = (f.pry * 2.05) / 260;
      face.setPosition(0, -4).setScale(kx, ky).setAlpha(q * (0.3 + 0.25 * flare));
      // (the hands lie flat on the table with the face: their angle squashed as it is)
      for (const [h, a, len] of [[minute, mA, 1], [hour, hA, 0.8]] as const) {
        const dx = Math.sin(a);
        const dy = -Math.cos(a) * (ky / kx);
        h.setPosition(0, -4).setRotation(Math.atan2(dx, -dy)).setScale(kx * 0.9, Math.hypot(dx, dy) * kx * 0.9 * len).setAlpha(q * (0.4 + 0.3 * flare));
      }
      // the hourglass: at the back left, behind the pie's edge
      glass.setPosition(-f.prx * 0.92, -4 - f.pry * 0.18).setScale(0.42 * s).setAlpha(q);
      grainT -= dt;
      if (!calm && grainT <= 0) {
        grainT = 0.18;
        const m = free(grains);
        if (m) {
          m.x = -f.prx * 0.92;
          m.y = -4 - f.pry * 0.18 - 75 * 0.42 * s;
          m.vx = 0;
          m.vy = 70 * s;
          m.t = 0;
          m.life = 0.35;
          m.s0 = 0.5 * s;
          m.s1 = 0.4 * s;
          m.a = 0.9;
          m.ph = 0;
          m.spin = 0;
        }
      }
      stepMotes(grains, dt, 0, q);
      acc += dt * (calm ? 0.3 : 0.9 + 3 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        wisp(f);
      }
      stepMotes(wisps, dt, calm ? 0 : 5, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      back = Math.max(back, k);
      if (lastF && !lastF.calm) for (let i = 0; i < Math.round(2 * k); i++) wisp(lastF);
    },
    setVisible(on) {
      for (const o of [glow, candle, face, minute, hour, glass]) o.setVisible(on);
      if (!on) for (const m of [...grains, ...wisps]) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ Yeti's Igloo ════════════════════════════

AURAS.yetiigloo = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure6(sc);
  const look = legendLook('yetiigloo');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.26);
  const cold = sc.add.image(0, 0, 'glow').setTint(0x7fb8e8).setBlendMode(ADD).setAlpha(0.14);
  const drift = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0xffffff).setBlendMode(ADD).setAlpha(0.3);
  // the Yeti's footprints pressed in the snow beside the plate (front right, back left)
  const prints = [sc.add.image(0, 0, 'pk_yetiprint'), sc.add.image(0, 0, 'pk_yetiprint')];
  const flakes: Mote[] = Array.from({ length: 12 }, () => mote(sc.add.image(0, 0, 'pk_snowflake')));
  c.under.add([cold, glow, drift, ...prints]);
  c.mid.add(flakes.map((m) => m.img));
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let lastF: AuraFrame | null = null;
  const fall = (f: AuraFrame, burst: boolean) => {
    const m = free(flakes);
    if (!m) return;
    const s = c.s();
    const a = crand() * Math.PI * 2;
    m.x = Math.cos(a) * f.prx * (1.0 + crand() * 0.3);
    m.y = -4 + Math.sin(a) * f.pry * (1 + crand() * 0.2) - (burst ? 10 : 70 + crand() * 40) * s;
    m.vx = burst ? Math.cos(a) * 60 * s : (crand() - 0.5) * 10 * s;
    m.vy = (burst ? -40 : 22 + crand() * 12) * s;
    m.t = 0;
    m.life = burst ? 0.7 : 2 + crand();
    m.s0 = (0.16 + crand() * 0.12) * s;
    m.s1 = m.s0 * 0.8;
    m.a = 0.85;
    m.ph = crand() * 6;
    m.spin = (crand() - 0.5) * 1.5;
  };
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      const s = c.s();
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      const q = f.quiet ? 0.45 : 1;
      const br = calm ? 0 : Math.sin(t * 0.9);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.26 + 0.04 * br + 0.3 * flare));
      cold.setPosition(0, -2).setScale((f.prx * 2.1) / 256, (f.pry * 2.1) / 256).setAlpha(q * (0.14 + 0.03 * br + 0.2 * flare));
      drift.setPosition(0, -2).setScale((f.prx * 2.25) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.32 + 0.06 * br + 0.3 * flare));
      prints[0].setPosition(f.prx * 1.08, f.pry * 0.55).setScale(0.32 * s, 0.16 * s).setRotation(-0.3).setAlpha(q * 0.8);
      prints[1].setPosition(-f.prx * 1.12, -f.pry * 0.25).setScale(0.28 * s, 0.14 * s).setRotation(0.4).setAlpha(q * 0.65);
      acc += dt * (calm ? 0.5 : 2.2 + 4 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        fall(f, false);
      }
      stepMotes(flakes, dt, calm ? 0 : 8, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (lastF && !lastF.calm) for (let i = 0; i < Math.round(5 * k); i++) fall(lastF, true);
    },
    setVisible(on) {
      for (const o of [glow, cold, drift, ...prints]) o.setVisible(on);
      if (!on) for (const m of flakes) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ signatures ════════════════════════════

/** A soft pulse of its light spreading over the table round it, under the plate. */
function pulse(c: SigCtx, col: number, k = 1): void {
  const u = c.under;
  if (!u || !u.active) return;
  const sc = c.scene;
  const g = sc.add.image(0, -4 * c.s, 'glow').setTint(col).setBlendMode(ADD).setAlpha(0.5 * k).setScale((300 * c.s) / 256, (150 * c.s) / 256);
  const r = sc.add.image(0, 0, 'ring').setTint(col).setBlendMode(ADD).setAlpha(0.7 * k).setScale((240 * c.s) / 256, (120 * c.s) / 256);
  u.add([g, r]);
  sc.tweens.add({ targets: g, scaleX: (720 * c.s) / 256, scaleY: (330 * c.s) / 256, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => g.destroy() });
  sc.tweens.add({ targets: r, scaleX: (820 * c.s) / 256, scaleY: (380 * c.s) / 256, alpha: 0, duration: 600, ease: 'Quad.Out', onComplete: () => r.destroy() });
}

SIGNATURES.hammyha = {
  stomp(c) {
    pulse(c, legendLook('hammyha').col, c.light ? 0.6 : 1);
    if (!c.calm) pulse(c, 0xffd23f, c.light ? 0.35 : 0.6);
    // a crackle of ki
    audio.sfx('sfx_jellyfish_charge', { volume: c.light ? 0.2 : 0.32, rate: 1.6, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xfff0c0, 0.8);
  },
};

SIGNATURES.witchinghour = {
  stomp(c) {
    pulse(c, legendLook('witchinghour').col, c.light ? 0.6 : 1);
    // the clock's tick, out of time
    audio.sfx('sfx_hades_tick', { volume: c.light ? 0.25 : 0.4, rate: 0.85, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xffd27a, 0.7);
  },
};

SIGNATURES.yetiigloo = {
  stomp(c) {
    pulse(c, legendLook('yetiigloo').col, c.light ? 0.6 : 1);
    pulse(c, 0xffffff, c.light ? 0.35 : 0.6);
    // a crunch of packed snow
    audio.sfx('sfx_smack_snow_1', { volume: c.light ? 0.25 : 0.4, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xffffff, 0.8);
  },
};
