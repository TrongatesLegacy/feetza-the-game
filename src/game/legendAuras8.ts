// Act 8's Legendaries' auras and signatures on the table (docs/pizza-plan.md, section 20), plugged into the living
// pizzas' hooks (AURAS and SIGNATURES in src/game/pizzaAlive.ts) like the earlier acts' (src/game/legendAuras*.ts).
// Each stays round and under the pie: glows and lights under the plate, what circles or rises round it between the
// plate and the pie (passing behind it), so the face, slices, labels, freshness bar and shield always draw over it.
// Calm (reduced motion) and basic (low graphics) still show it, quieter; a stale or perk-frozen pie's aura dims.
// Cosmetic: crand().
//
// - Bifröst Rainbow: an arcing rainbow shimmer: a prism's soft light under the plate, a small Bifröst arching behind
//   the pie from one side of the plate to the other, its colours breathing, prismatic glints drifting up round it;
//   brighter while its bridge stands (its flag, bifrostOn).
// - Hammer Feast: crackling blue sparks: a cold storm light under the plate, a ring of twelve runes round it that
//   light one by one with the smacks counted towards the lightning (its flag, hammerN), arcs of lightning flicking
//   round the rim, faster as the count nears, sparks popping off.
// - Valhalla Feast: golden mead light and drifting runes: a warm gold glow under the plate, a ring of light turning
//   slowly, two shafts of the hall's light behind the pie, golden runes drifting up round it; once its feast is spent
//   (its flag, feasted) the light settles to an ember's.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import { boltPoints, RAINBOW, RUNES } from '../art/perkPropsLegend8';
import { legendLook } from './legendary';
import { ensure8 } from './legendView8';
import { AURAS, SIGNATURES, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';

const ADD = Phaser.BlendModes.ADD;
const TAU = Math.PI * 2;
const BAND = RAINBOW.map((c) => Number.parseInt(c.slice(1), 16));
const BLUE = [0x6ac8ff, 0xbfe8ff, 0xe8f6ff];
const GOLD = [0xffc23a, 0xfff0b8, 0xffe27a];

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
}

const mote = (img: Phaser.GameObjects.Image): Mote => ({ img: img.setVisible(false), t: 1, life: 0, x: 0, y: 0, vx: 0, vy: 0, s0: 0, s1: 0, a: 0 });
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
      .setAlpha(q * m.a * Math.sin(Math.PI * Math.min(1, u * 1.1)));
  }
}

/** A mote rising off the plate's back half (behind the pie). */
function rise(m: Mote, f: AuraFrame, s: number, speed: number, size: number, life: number): void {
  const a = Math.PI + crand() * Math.PI;
  m.x = Math.cos(a) * f.prx * (0.7 + crand() * 0.4);
  m.y = -4 + Math.sin(a) * f.pry * (0.8 + crand() * 0.3);
  m.vx = (crand() - 0.5) * 12 * s;
  m.vy = -speed * (0.7 + crand() * 0.6) * s;
  m.t = 0;
  m.life = life * (0.7 + crand() * 0.6);
  m.s0 = size * (0.7 + crand() * 0.5) * s;
  m.s1 = m.s0 * 0.6;
  m.a = 0.9;
}

// ════════════════════════════ Bifröst Rainbow ════════════════════════════

AURAS.bifrostrainbow = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure8(sc);
  const look = legendLook('bifrostrainbow');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const pink = sc.add.image(0, 0, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0.12);
  const rim = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(0xe8f8ff).setBlendMode(ADD).setAlpha(0.25);
  // the Bifröst arching behind the pie (its feet at the plate's sides, so the pie hides its middle's foot)
  const arch = sc.add.image(0, 0, 'pk_bifrostarch').setOrigin(0.5, 0.92).setBlendMode(ADD).setAlpha(0.5);
  const glints: Mote[] = Array.from({ length: 10 }, () => mote(sc.add.image(0, 0, 'pk_prismspark').setBlendMode(ADD)));
  c.under.add([pink, glow, rim]);
  c.mid.add([arch, ...glints.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let on = 0;
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.3);
      on += ((c.flags().bifrostOn ? 1 : 0) - on) * Math.min(1, dt * 3);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const br = calm ? 0 : Math.sin(t * 1.3);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.18 + 0.04 * br + 0.08 * on + 0.3 * flare));
      pink.setPosition(0, -2).setScale((f.prx * 2.0) / 256, (f.pry * 2.0) / 256).setAlpha(q * (0.1 + 0.04 * br + 0.2 * flare));
      rim.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.22 + 0.05 * br + 0.3 * flare));
      // the arch: as wide as the plate, its colours breathing (and, calm, still)
      // (low and wide: a rainbow just rising over the plate's back, not a dome over the pie)
      const w = (f.prx * 2.2) / 320;
      arch
        .setPosition(0, -f.pry * 0.25)
        .setScale(w, w * (0.55 + (calm ? 0 : 0.03 * Math.sin(t * 0.8))))
        .setAlpha(q * (0.3 + 0.06 * br + 0.16 * on + 0.35 * flare));
      acc += dt * (calm ? 0.6 : 2.4 + 2 * on + 8 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(glints);
        if (!m) break;
        rise(m, f, s, 40, 0.28, 1.1);
        m.img.setTint(crand() < 0.5 ? 0xffffff : BAND[Math.floor(crand() * 7)]).setRotation(crand() * TAU);
      }
      stepMotes(glints, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (!lastF || lastF.calm) return;
      for (let i = 0; i < Math.round(4 * k); i++) {
        const m = free(glints);
        if (!m) break;
        rise(m, lastF, c.s(), 90, 0.36, 0.7);
      }
    },
    setVisible(v) {
      for (const o of [glow, pink, rim, arch]) o.setVisible(v);
      if (!v) for (const m of glints) m.img.setVisible(false);
    },
    destroy() {},
  };
};

// ════════════════════════════ Hammer Feast ════════════════════════════

AURAS.hammerfeast = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure8(sc);
  const look = legendLook('hammerfeast');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.22);
  const storm = sc.add.image(0, 0, 'glow').setTint(0x2a5ab8).setBlendMode(ADD).setAlpha(0.18);
  // twelve runes round the plate, on the table, lit with the count
  const N = 12;
  const runes = Array.from({ length: N }, (_, i) => sc.add.image(0, 0, `pk_thorrune${i % RUNES.length}`).setBlendMode(ADD));
  const arcs = sc.add.graphics().setBlendMode(ADD);
  const sparks: Mote[] = Array.from({ length: 10 }, () => mote(sc.add.image(0, 0, 'pk_boltspark').setBlendMode(ADD)));
  c.under.add([storm, glow, ...runes]);
  c.mid.add([arcs, ...sparks.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let arcT = 0;
  let lit = 0;
  let lastF: AuraFrame | null = null;
  const zap = (f: AuraFrame, big: boolean) => {
    // an arc of lightning along a stretch of the rim (the back half: behind the pie)
    arcs.clear();
    const a0 = Math.PI + crand() * Math.PI * 0.7;
    const a1 = a0 + 0.35 + crand() * 0.4;
    const p0 = [Math.cos(a0) * f.prx * 1.08, -4 + Math.sin(a0) * f.pry * 1.08] as const;
    const p1 = [Math.cos(a1) * f.prx * 1.08, -4 + Math.sin(a1) * f.pry * 1.08] as const;
    const pts = boltPoints(crand, p0[0], p0[1], p1[0], p1[1], 5, 8 * c.s());
    for (const [w, col, al] of [[5, 0x4cc9f0, 0.4], [2, 0xe8f6ff, 0.95]] as const) {
      arcs.lineStyle(w * c.s() * (big ? 1.4 : 1), col, al);
      arcs.beginPath();
      arcs.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) arcs.lineTo(p[0], p[1]);
      arcs.strokePath();
    }
    arcs.setAlpha(1);
    arcT = 0.12;
    const m = free(sparks);
    if (m) {
      m.x = p1[0];
      m.y = p1[1];
      m.vx = (crand() - 0.5) * 40 * c.s();
      m.vy = -(30 + crand() * 40) * c.s();
      m.t = 0;
      m.life = 0.3 + crand() * 0.2;
      m.s0 = 0.4 * c.s();
      m.s1 = 0.15 * c.s();
      m.a = 1;
      m.img.setTint(BLUE[Math.floor(crand() * 3)]);
    }
  };
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.4);
      const q = f.quiet ? 0.45 : 1;
      const s = c.s();
      const fl = c.flags();
      const need = fl.enhanced ? 8 : 12;
      const count = Math.min(need, Number(fl.hammerN ?? 0));
      // (the runes light one by one: of twelve, as many as the count's share)
      lit += ((count / need) * N - lit) * Math.min(1, dt * 6);
      const near = count / need;
      const fk = calm ? 0 : 0.05 * Math.sin(t * 19) * Math.sin(t * 6.1);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.2 + fk + 0.1 * near + 0.35 * flare));
      storm.setPosition(0, -2).setScale((f.prx * 2.1) / 256, (f.pry * 2.1) / 256).setAlpha(q * (0.16 + fk + 0.2 * flare));
      for (let i = 0; i < N; i++) {
        const a = -Math.PI / 2 + (i / N) * TAU;
        const on = Math.max(0, Math.min(1, lit - i));
        runes[i]
          .setPosition(Math.cos(a) * f.prx * 1.12, -4 + Math.sin(a) * f.pry * 1.12)
          .setScale(0.34 * s, 0.34 * s * (f.pry / f.prx) * 1.3)
          .setAlpha(q * (0.16 + 0.7 * on + 0.3 * flare));
      }
      arcT -= dt;
      arcs.setAlpha(Math.max(0, arcT / 0.12));
      acc += dt * (calm ? 0.3 : 1.2 + 5 * near * near + 8 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        zap(f, flare > 0.3);
      }
      stepMotes(sparks, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (lastF && !lastF.calm) zap(lastF, true);
    },
    setVisible(v) {
      for (const o of [glow, storm, arcs, ...runes]) o.setVisible(v);
      if (!v) for (const m of sparks) m.img.setVisible(false);
    },
    destroy() {
      arcs.destroy();
    },
  };
};

// ════════════════════════════ Valhalla Feast ════════════════════════════

AURAS.valhallafeast = (c: AuraCtx): Aura => {
  const sc = c.scene;
  ensure8(sc);
  const look = legendLook('valhallafeast');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.26);
  const mead = sc.add.image(0, 0, 'glow').setTint(0xe8a020).setBlendMode(ADD).setAlpha(0.18);
  const ring = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col2).setBlendMode(ADD).setAlpha(0.3);
  // two shafts of the hall's light slanting down behind the pie
  const shafts = [-1, 1].map((s) => sc.add.image(0, 0, 'pk_hallshaft').setOrigin(0.5, 1).setBlendMode(ADD).setAngle(s * 10));
  const runes: Mote[] = Array.from({ length: 9 }, (_, i) => mote(sc.add.image(0, 0, `pk_valrune${i % RUNES.length}`).setBlendMode(ADD)));
  c.under.add([mead, glow, ring]);
  c.mid.add([...shafts, ...runes.map((m) => m.img)]);
  let t = crand() * 10;
  let flare = 0;
  let acc = 0;
  let spent = 0;
  let lastF: AuraFrame | null = null;
  return {
    update(dt, f) {
      lastF = f;
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.2);
      spent += ((c.flags().feasted ? 1 : 0) - spent) * Math.min(1, dt * 2);
      const q = (f.quiet ? 0.45 : 1) * (1 - 0.4 * spent);
      const s = c.s();
      const br = calm ? 0 : Math.sin(t * 1.1);
      glow.setPosition(0, -4).setScale((f.prx * 2.5) / 256, (f.pry * 2.8) / 256).setAlpha(q * (0.26 + 0.05 * br + 0.3 * flare));
      mead.setPosition(0, -2).setScale((f.prx * 2.0) / 256, (f.pry * 2.0) / 256).setAlpha(q * (0.16 + 0.04 * br + 0.2 * flare));
      ring.setPosition(0, -4).setScale((f.prx * (2.3 + 0.04 * br)) / 256, (f.pry * (2.35 + 0.04 * br)) / 256).setAlpha(q * (0.26 + 0.06 * br + 0.4 * flare));
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        const sway = calm ? 0 : Math.sin(t * 0.6 + i * 2) * 2;
        shafts[i]
          .setPosition(side * f.prx * 0.55, -f.pry * 0.2)
          .setScale(0.5 * s, (f.pry * 3.2) / 512)
          .setAngle(side * 10 + sway)
          .setAlpha(q * (0.22 + 0.08 * Math.sin(t * 0.9 + i * 1.7) + 0.3 * flare));
      }
      acc += dt * (calm ? 0.4 : 1.6 + 6 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const m = free(runes);
        if (!m) break;
        rise(m, f, s, 26, 0.36, 2.2);
        m.img.setTint(GOLD[Math.floor(crand() * 3)]);
      }
      stepMotes(runes, dt, q);
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (!lastF || lastF.calm) return;
      for (let i = 0; i < Math.round(3 * k); i++) {
        const m = free(runes);
        if (!m) break;
        rise(m, lastF, c.s(), 60, 0.42, 1.2);
      }
    },
    setVisible(v) {
      for (const o of [glow, mead, ring, ...shafts]) o.setVisible(v);
      if (!v) for (const m of runes) m.img.setVisible(false);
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

SIGNATURES.bifrostrainbow = {
  stomp(c) {
    // a ripple of the seven colours, one after another
    const n = c.calm ? 1 : 3;
    for (let i = 0; i < n; i++) clockOf(c.scene).after(i * 70, () => pulse(c, BAND[(i * 3) % 7], (c.light ? 0.5 : 0.85) * (1 - i * 0.2)));
    // the bridge's crystal ringing
    audio.sfx('sfx_smack_tail_glint', { volume: c.light ? 0.18 : 0.3, rate: 1.3, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xe8f8ff, 0.7);
  },
};

SIGNATURES.hammerfeast = {
  stomp(c) {
    pulse(c, legendLook('hammerfeast').col, c.light ? 0.6 : 1);
    // a crack of static off the runes
    audio.sfx('sfx_zap', { volume: c.light ? 0.15 : 0.26, rate: 1.3, throttle: 400 });
  },
  fire(c) {
    pulse(c, 0xe8f6ff, 0.8);
  },
};

SIGNATURES.valhallafeast = {
  stomp(c) {
    pulse(c, legendLook('valhallafeast').col, c.light ? 0.6 : 1);
    // a horn's low note from the hall, far off
    audio.sfx('sfx_hero_glint', { volume: c.light ? 0.15 : 0.25, rate: 0.7, throttle: 500 });
  },
  fire(c) {
    pulse(c, 0xfff0b8, 0.8);
  },
};
