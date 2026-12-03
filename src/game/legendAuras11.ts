// Batch 11's auras and signatures on the table, plugged into the living pizzas' hooks (AURAS, SIGNATURES and MARKS in
// src/game/pizzaAlive.ts) like the acts' (src/game/legendAuras*.ts). Each stays round and under the pie: glows and
// lights under the plate, what circles or rises round it between the plate and the pie, so the face, slices, labels,
// freshness bar and shield always draw over it. Calm (reduced motion) and basic (low graphics) still show it, quieter;
// a stale or perk-frozen pie's aura dims. Cosmetic: crand().
//
// - The Séance: candlelight and a séance ring: the ring of the talking board's letters turning slowly under the
//   plate in the spirits' green, four candle flames standing round the plate's back half and guttering, a wisp now
//   and then rising off it in the colours of the pizza it channels (the séance's own green while it channels none).
//   Stomped: the candles gutter low and flare back, a pulse of green, a ghost's moan.
// - The Saffron Crown (a mark: on whichever pie is crowned, whatever its tier): the saffron threads laid on the pie
//   (its picture, cut to its slices), a gold light under the plate with a slow shimmer running round its rim, saffron
//   threads and gold dust drifting up off the plate's back. Stomped: a pulse of gold and threads thrown up, a chime.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import { legendLook } from './legendary';
import { ensure11 } from './legendView11';
import { AURAS, MARKS, SIGNATURES, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';
import { PIZZAS } from '../content/pizzaData';
import { Rarity } from '../data/rarity';
import { makeCanvas } from '../art/util';
import { PIZZA_SIZE } from '../art/pizzaArt';
import { paintSaffronCrown } from '../content/art/toppings-legends11';

const ADD = Phaser.BlendModes.ADD;
const ECTO = 0x8affc8;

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
  spin: number;
}

const mote = (img: Phaser.GameObjects.Image): Mote => ({ img: img.setVisible(false), t: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, s0: 0, s1: 0, a: 0, spin: 0 });
const free = (ms: Mote[]) => ms.find((m) => m.t >= m.life);

function stepMotes(ms: Mote[], dt: number, q = 1): void {
  for (const m of ms) {
    if (m.t >= m.life) {
      m.img.setVisible(false);
      continue;
    }
    m.t += dt;
    const u = Math.min(1, m.t / m.life);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.img
      .setVisible(true)
      .setPosition(m.x, m.y)
      .setScale(m.s0 + (m.s1 - m.s0) * u)
      .setAngle(m.img.angle + m.spin * dt)
      .setAlpha(q * m.a * Math.sin(Math.PI * Math.min(1, u * 1.1)));
  }
}

/** A mote rising off the plate's back half (behind the pie). */
function rise(m: Mote, f: AuraFrame, s: number, speed: number, size: number, life: number, spin = 0): void {
  const a = Math.PI + crand() * Math.PI;
  m.x = Math.cos(a) * f.prx * (0.7 + crand() * 0.4);
  m.y = -4 + Math.sin(a) * f.pry * (0.8 + crand() * 0.3);
  m.vx = (crand() - 0.5) * 14 * s;
  m.vy = -speed * (0.7 + crand() * 0.6) * s;
  m.t = 0;
  m.life = life * (0.7 + crand() * 0.6);
  m.s0 = size * (0.7 + crand() * 0.5) * s;
  m.s1 = m.s0 * 0.7;
  m.a = 0.9;
  m.spin = spin * (crand() - 0.5);
  m.img.setAngle(crand() * 360);
}

// ════════════════════════════ The Séance ════════════════════════════

/** The colour of the spirit a Séance channels now (its pizza's look), or the séance's own green. */
function spiritCol(flags: Record<string, number | boolean>): number {
  const pz = PIZZAS[Number(flags.seanceFrom ?? 0) - 1];
  if (!pz) return ECTO;
  return pz.rarity === Rarity.Legendary ? legendLook(pz.id).col : pz.finish?.glow ?? ECTO;
}

AURAS.seance = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure11(sc);
  const look = legendLook('seance');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const warm = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.12);
  const ring = sc.add.image(0, 0, 'pk_seancering').setTint(look.col).setBlendMode(ADD).setAlpha(0.35);
  const flames = Array.from({ length: 4 }, () => sc.add.image(0, 0, 'pk_candleflame').setBlendMode(ADD).setOrigin(0.5, 0.85));
  const wisps: Mote[] = Array.from({ length: 3 }, () => mote(sc.add.image(0, 0, 'pk_spiritwisp').setBlendMode(ADD)));
  c.under.add([glow, warm, ring]);
  c.mid.add([...flames, ...wisps.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let gutter = 0;
  let acc = 0;
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      gutter = Math.max(0, gutter - dt * 1.8);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const br = calm ? 0 : Math.sin(t * 1.1);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.18 + 0.05 * br + 0.35 * flare));
      warm.setPosition(0, -10).setScale((f.prx * 2.2) / 256, (f.pry * 2.2) / 256).setAlpha(q * (0.1 + 0.04 * Math.sin(t * 5.3) + 0.2 * flare));
      // (the ring of letters turning slowly, flattened onto the table)
      ring.setPosition(0, -2).setScale((f.prx * 2.4) / 256, (f.pry * 2.4) / 256).setRotation(calm ? 0 : t * 0.12).setAlpha(q * (0.32 + 0.25 * flare));
      // the candles round the back half of the plate, guttering
      flames.forEach((fl, i) => {
        const a = Math.PI + 0.35 + (i / 3) * (Math.PI - 0.7);
        const flick = calm ? 1 : 0.85 + 0.15 * Math.sin(t * (9 + i * 1.7) + i) + 0.08 * Math.sin(t * 23 + i * 3);
        fl.setPosition(Math.cos(a) * f.prx * 0.98, -4 + Math.sin(a) * f.pry * 0.95)
          .setScale(0.32 * s * flick * (1 - 0.55 * gutter), 0.36 * s * flick * (1 - 0.55 * gutter) * (1 + 0.4 * flare))
          .setAlpha(q * (0.85 + 0.15 * flick));
      });
      // a wisp now and then, in the channelled spirit's colours
      acc += dt * (calm ? 0.12 : 0.35 + 1.5 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(wisps);
        if (!m) break;
        m.img.setTint(spiritCol(c.flags()));
        rise(m, f, s, 26, 0.32, 2.2);
      }
      stepMotes(wisps, dt, q * 0.8);
    },
    flare(k) {
      flare = Math.max(flare, k);
      gutter = Math.max(gutter, k);
      if (!lastF || lastF.calm) return;
      const m = free(wisps);
      if (m) {
        m.img.setTint(spiritCol(c.flags()));
        rise(m, lastF, c.s(), 70, 0.4, 1.1);
      }
    },
    setVisible(v) {
      for (const o of [glow, warm, ring, ...flames]) o.setVisible(v);
      if (!v) for (const m of wisps) m.img.setVisible(false);
    },
    destroy() {
      for (const o of [glow, warm, ring, ...flames, ...wisps.map((m) => m.img)]) o.destroy();
    },
  };
};

// ════════════════════════════ The Saffron Crown (a mark) ════════════════════════════

function crownAura(c: AuraCtx): Aura {
  const sc = c.scene;
  ensure11(sc);
  const look = legendLook('saffroncrown');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const rim = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const threads: Mote[] = Array.from({ length: 5 }, () => mote(sc.add.image(0, 0, 'pk_saffronthread')));
  const dust: Mote[] = Array.from({ length: 6 }, () => mote(sc.add.image(0, 0, 'pk_saffrondust').setBlendMode(ADD)));
  c.under.add([glow, rim]);
  c.mid.add([...threads.map((m) => m.img), ...dust.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let dacc = 0;
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      // (the crown is the topping's, not the perk's: it dims a little while the perk is off, never out)
      const q = f.quiet ? 0.6 : 1;
      const s = c.s();
      glow.setPosition(0, -4).setScale((f.prx * 2.6) / 256, (f.pry * 2.9) / 256).setAlpha(q * (0.32 + 0.06 * (calm ? 0 : Math.sin(t * 1.4)) + 0.35 * flare));
      rim.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.26 + 0.12 * Math.max(0, Math.sin(t * 2))) + 0.3 * flare);
      acc += dt * (calm ? 0.2 : 0.6 + 4 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(threads);
        if (!m) break;
        rise(m, f, s, 16, 0.3, 2.6, 120);
      }
      stepMotes(threads, dt, q);
      dacc += dt * (calm ? 0.3 : 1.2) * q;
      while (dacc >= 1) {
        dacc -= 1;
        const m = free(dust);
        if (!m) break;
        rise(m, f, s, 10, 0.5, 1.2);
      }
      stepMotes(dust, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (!lastF || lastF.calm) return;
      for (let i = 0; i < Math.round(3 * k); i++) {
        const m = free(threads);
        if (!m) break;
        rise(m, lastF, c.s(), 70, 0.36, 1.1, 360);
      }
    },
    setVisible(v) {
      for (const o of [glow, rim]) o.setVisible(v);
      if (!v) for (const m of [...threads, ...dust]) m.img.setVisible(false);
    },
    // (a mark comes off a pie that stays on the table: everything it made goes)
    destroy() {
      for (const o of [glow, rim, ...threads.map((m) => m.img), ...dust.map((m) => m.img)]) o.destroy();
    },
  };
}

MARKS.push({
  flag: 'crowned',
  art: () => {
    const [cv, ctx] = makeCanvas(PIZZA_SIZE, PIZZA_SIZE);
    paintSaffronCrown(ctx);
    return cv;
  },
  aura: crownAura,
  stomp(c) {
    pulse(c, legendLook('saffroncrown').col, c.light ? 0.55 : 0.9);
    audio.sfx('sfx_smack_tail_crown', { volume: c.light ? 0.1 : 0.2, throttle: 500 });
  },
});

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

SIGNATURES.seance = {
  stomp(c) {
    // the candles gutter and flare back: green, then the candles' gold
    const n = c.calm ? 1 : 2;
    for (let i = 0; i < n; i++) clockOf(c.scene).after(i * 110, () => pulse(c, i ? legendLook('seance').col2 : ECTO, (c.light ? 0.5 : 0.85) * (1 - i * 0.3)));
    audio.sfx('sfx_smack_ghost_heavy', { volume: c.light ? 0.1 : 0.2, rate: 0.8, throttle: 600 });
  },
  fire(c) {
    pulse(c, 0xe8fff4, 0.75);
  },
};
