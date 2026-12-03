// Boss brains, Act 8 · Norse (stages 15–16, waves 71–80): Fenrir's Paw (mini), Thrym the Frost King and Surtr.
// Jörmungandr (mini) is the core's (src/core/bosses/jormungandr.ts; his body painted in
// src/content/art/jormungandr.ts and rigged in src/game/view/bosses/jormRig.ts). Shared helpers and the heat scaling
// live in ./kit.ts (laneFall too; Bin is src/core/bosses/act2b.ts's); this act's props are drawn in
// src/content/props/act8.ts.
// The two mini-bosses take the stage over: their arena backdrop and music crossfade in when they
// arrive and the location comes back when they go down.

import type { Game } from '../../core/game';
import { clockOf } from '../../core/clock';
import Phaser from 'phaser';
import { BACKDROPS, type ArenaId, type BackdropId } from '../../art/backdrops';
import { HOVER_Y } from '../../config';
import { audio } from '../../systems/audio';
import type { Arena } from '../arena';
import type { Foot } from '../Foot';
import type { Pizza } from '../Pizza';
import { LOCATION_MUSIC, bossMusic, locationFor } from '../Run';
import { Bin } from '../../core/bosses/act2b';
import { type Brain, type PhaseCard, type Prop, Every, heat, hitProp, laneFall, mark, rnd, shield, takeLane } from './kit';
import { crand } from '../../systems/cosmeticRandom';

// ——— Act helpers ———

/** Scene internals a few set-pieces reach for (the Arena has no call for them). */
interface SceneBits {
  /** The run's core (src/core/game.ts): the run, the field and the wave's state and rules. */
  core: Game<Foot, Pizza>;
  backdrop: { show(id: BackdropId, fadeMs?: number): void };
  tintGrade(hex: string, ms: number): void;
  /** the one-time "PEEL SLAM READY!" toast has been shown */
  slamHinted: boolean;
}
const bits = (a: Arena) => a as unknown as SceneBits;

/** A mini-boss takes the stage: its arena and music crossfade in over the location. */
function enterArena(a: Arena, id: ArenaId): void {
  const sc = bits(a);
  if (!sc.backdrop || !BACKDROPS[id]) return;
  sc.backdrop.show(id, 1400);
  sc.tintGrade(BACKDROPS[id].light, 1400);
  sc.core.backdrop = id;
  void audio.music(a.sc, bossMusic(id), 1200);
}

/** …and gives it back when it goes down. */
function leaveArena(a: Arena): void {
  const sc = bits(a);
  if (!a.inWave() || !sc.backdrop) return;
  const loc = locationFor(sc.core.run.wave);
  sc.backdrop.show(loc, 1800);
  sc.tintGrade(BACKDROPS[loc].light, 1800);
  sc.core.backdrop = loc;
  void audio.music(a.sc, LOCATION_MUSIC[loc], 1800);
}

/** Pieces fly off and tumble (a death that lands): ice shards, embers, scales. */
function shatter(a: Arena, x: number, y: number, key: string, n: number, look: { scale?: number; tint?: number; spread?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const img = a.sc.add.image(x, y, key).setScale((look.scale ?? 0.45) * (0.5 + crand() * 0.7)).setAngle(crand() * 360);
    if (look.tint !== undefined) img.setTint(look.tint);
    a.fxLayer.add(img);
    const vx = (crand() - 0.5) * (look.spread ?? 1300);
    const vy = -300 - crand() * 700;
    const spin = (crand() - 0.5) * 900;
    const st = { t: 0 };
    a.sc.tweens.add({
      targets: st,
      t: 1.5,
      duration: 1500,
      onUpdate: () => {
        img.setPosition(x + vx * st.t, y + vy * st.t + 900 * st.t * st.t);
        img.angle += spin * 0.016;
        img.setAlpha(Math.min(1, (1.5 - st.t) * 2));
      },
      onComplete: () => img.destroy(),
    });
  }
}

/** Gentle follow towards a point (bosses moved by hand). */
function glide(f: Foot, x: number, y: number, dt: number, k = 3): void {
  f.x += (x - f.x) * Math.min(1, dt * k);
  f.y += (y - f.y) * Math.min(1, dt * k);
}

const lanePizzas = (a: Arena) => [...a.alivePizzas()].sort((p, q) => p.x - q.x);

/** Y of the boss's ankle (where a chain or shackle sits). */
const ankleOf = (f: Foot) => f.y - f.meta.footHeight * f.scale;

/** Hit a pizza, but on Mild never take its last slice (a fallback that keeps a big miss from ending the run). */
function hitSoft(a: Arena, p: Pizza, n: number, label: string, color: string, spareLast: boolean): void {
  if (p.dead) return;
  const take = spareLast ? Math.min(n, p.slices - 1) : n;
  if (take <= 0) {
    a.quip(p.x, p.surfaceY - 150, 'HANGING ON!', '#ffd23f', 34);
    return;
  }
  a.hitPizza(p, take, label, color);
}

// ——— 29. FENRIR'S PAW (mini-boss) ———

const CHAIN_W = 72;

const fenrir = (): Brain => {
  const bin = new Bin();
  let ready = false;
  let strain = 0;
  let breaks = 0;
  let loose = false;
  let chain: Phaser.GameObjects.TileSprite | null = null;
  let shackle: Phaser.GameObjects.Image | null = null;
  let pips: Phaser.GameObjects.Graphics | null = null;
  let anchorX = 0;
  let links: Prop[] = [];
  let vulnT = 0;
  // the race while it's loose: crouch over a pizza, pounce, spring to the next
  let race: { p: Pizza; t: number; stage: 'move' | 'crouch' | 'pounce' | 'rest'; hits: number; mark?: Phaser.GameObjects.Image } | null = null;

  const perBreak = (a: Arena, f: Foot) => Math.max(3, [5, 4, 4, 3, 3][heat(a).rank] - (f.phase >= 2 ? 1 : 0));

  const setup = (f: Foot, a: Arena) => {
    ready = true;
    enterArena(a, 'fenrir');
    anchorX = f.x < 960 ? Math.min(1880, f.x + 560) : Math.max(40, f.x - 560);
    chain = a.sc.add.tileSprite(f.x, ankleOf(f), CHAIN_W, 400, 'p_gleipnir').setOrigin(0.5, 1).setScale(0.85);
    shackle = a.sc.add.image(f.x, ankleOf(f), 'p_shackle').setScale(0.75);
    pips = a.sc.add.graphics();
    a.fxLayer.addAt([chain, shackle, pips], 0);
    a.quip(960, 300, 'THE WOLF IS BOUND… FOR NOW', '#d8d0f0', 40);
    a.sfx('sfx_fenrir_howl');
    a.shake(500, 0.006);
    a.flash(300, 200, 200, 255);
    bin.add(() => {
      for (const o of [chain, shackle, pips]) o?.destroy();
      chain = shackle = null;
      pips = null;
    });
  };

  const drawChain = (f: Foot, a: Arena) => {
    if (!chain || !shackle || !pips) return;
    const ax = f.x;
    const ay = ankleOf(f) + 20;
    shackle.setPosition(ax, ay).setVisible(!loose);
    const dx = anchorX - ax;
    const dy = -60 - ay;
    const len = Math.hypot(dx, dy);
    chain.setVisible(!loose).setPosition(ax, ay).setRotation(Math.atan2(dy, dx) + Math.PI / 2);
    chain.setSize(CHAIN_W, len / chain.scaleY);
    // strain shows as red heat creeping into the chain, and it shivers near breaking
    const k = strain / perBreak(a, f);
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(new Phaser.Display.Color(255, 255, 255), new Phaser.Display.Color(255, 80, 60), 100, k * 100);
    chain.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    chain.x += k > 0.6 ? (crand() - 0.5) * 6 * k : 0;
    // three pips by the shackle: the chain's breaks so far
    pips.clear();
    if (loose) return;
    for (let i = 0; i < 3; i++) {
      const px = ax - 50 + i * 50;
      const py = ay + 62;
      pips.fillStyle(0x2a1810, 0.9).fillCircle(px, py, 17);
      pips.fillStyle(i < breaks ? 0xff5a3c : 0xd8d0f0, 1).fillCircle(px, py, 12);
    }
  };

  const goLoose = (f: Foot, a: Arena) => {
    loose = true;
    strain = 0;
    const h = heat(a);
    a.banner('FENRIR IS LOOSE!', 'Smack the fallen links to bind it again', 'phase');
    a.sfx('sfx_fenrir_snap');
    a.sfx('sfx_fenrir_howl');
    a.shake(600, 0.01);
    a.flash(240, 255, 120, 90);
    shatter(a, f.x, ankleOf(f), 'p_chainlink', 6, { scale: 0.35 });
    f.puppet = true;
    f.setState('hover');
    // the links fall onto the table in front of the pizzas
    const n = [2, 3, 3, 4, 4][h.rank];
    const xs = Array.from({ length: n }, (_, i) => 330 + ((1620 - 330) * (i + 0.5)) / n + (Math.random() - 0.5) * 80);
    links = xs.map((x, i) => {
      const fall = { y: -120 };
      const restY = 1000 + (i % 2) * 18;
      a.sc.tweens.add({ targets: fall, y: restY, duration: 650, delay: 120 * i, ease: 'Bounce.Out' });
      const prop = hitProp(a, {
        key: 'p_chainlink',
        x,
        y: -120,
        scale: 0.8,
        hits: h.hits(1),
        r: 95,
        follow: () => ({ x, y: fall.y }),
        badgeDy: -70,
        label: 'LINKED!',
        hitSfx: 'sfx_fenrir_link',
        clearSfx: 'sfx_fenrir_link',
        onClear: () => {
          if (links.every((l) => !l.alive())) rebind(f, a);
        },
      });
      bin.add(() => prop.destroy());
      return prop;
    });
    race = null;
  };

  const rebind = (f: Foot, a: Arena) => {
    if (!loose || !f.alive) return;
    loose = false;
    breaks = 0;
    strain = 0;
    links = [];
    race?.mark?.destroy();
    race = null;
    const h = heat(a);
    a.sfx('sfx_fenrir_bind');
    a.banner('BOUND AGAIN!', 'It’s stunned: hit it now', 'clear');
    a.fx.ring(f.cx, f.cy, 0xd8d0f0, 2, 0.6);
    a.flash(200, 220, 210, 255);
    f.puppet = false;
    f.vy = -200;
    f.setState('lift');
    f.stun(h.stun(3) + 0.6);
    f.vuln = 1.5;
    vulnT = 4;
  };

  const pickNext = (a: Arena, from: Pizza | null): Pizza | null => {
    const ps = a.alivePizzas().filter((p) => p !== from);
    return rnd(ps.length ? ps : a.alivePizzas()) ?? null;
  };

  return {
    names: ['GLEIPNIR', 'THE WOLF RUNS', 'RAGNARÖK HOWL'],
    info: [
      'Every smack strains the chain; at 3 breaks it gets loose and pounces lane to lane · smack the fallen links to bind it, then hit it while stunned',
      'Breaks free sooner, races faster and its claws freeze the perk it pounces on · bind it fast',
      'More links fall, each needs more hits · keep the links in sight',
    ],
    cards: [
      {
        what: 'Each smack strains Gleipnir; at 3 breaks the wolf runs loose',
        hit: 'Smack the fallen links to bind it, then hit it while stunned',
        miss: 'Loose, it pounces lane to lane, a slice off each pizza',
        show: [
          { key: 'p_chainlink', label: 'Fallen link', hits: (h) => h.hits(1) },
          { key: '@boss', label: 'Then the wolf' },
        ],
      },
      {
        what: 'It breaks free sooner and races faster',
        hit: 'Bind it fast: smack every fallen link',
        miss: 'Its claws freeze the perk of each pizza it pounces on',
        show: [
          { key: 'p_chainlink', label: 'Fallen link', hits: (h) => h.hits(1) },
          { key: '@boss', label: 'Then the wolf' },
        ],
      },
      {
        what: 'The Ragnarök howl: it breaks loose and pounces hard',
        hit: 'Keep the links in sight and bind it again',
        miss: 'Each pounce takes a slice and freezes that pizza’s perk',
        show: [
          { key: 'p_chainlink', label: 'Fallen link', hits: (h) => h.hits(1) },
          { key: '@boss', label: 'Then the wolf' },
        ],
      },
    ],
    upkeep: (f, dt, a) => {
      if (!ready) setup(f, a);
      drawChain(f, a);
      if (vulnT > 0) {
        vulnT -= dt;
        if (vulnT <= 0) f.vuln = 1;
      }
      if (race?.mark) race.mark.setPosition(race.p.x, race.p.surfaceY - 30);
    },
    update: (f, dt, a) => {
      if (!loose) return;
      const h = heat(a);
      if (f.stunT > 0) return;
      if (!race) {
        const p = pickNext(a, null);
        if (!p) return;
        race = { p, t: 0, stage: 'move', hits: 0 };
      }
      const r = race;
      if (r.p.dead) {
        r.mark?.destroy();
        race = null;
        return;
      }
      r.t += dt;
      const hoverY = HOVER_Y - 30;
      if (r.stage === 'move') {
        // a fast lope over to the next pizza
        glide(f, r.p.x, hoverY, dt, 7);
        if (Math.abs(f.x - r.p.x) < 24 || r.t > 0.9) {
          r.stage = 'crouch';
          r.t = 0;
          r.mark = mark(a, 'p_reticle', r.p.x, r.p.surfaceY - 30, 3, 0.7);
          a.quip(r.p.x, Math.max(280, f.cy - 150), 'POUNCE…', '#d8d0f0', 34);
          a.sfx('sfx_fenrir_claw', { volume: 0.5, rate: 0.8 });
          a.sc.tweens.add({ targets: f.root, scaleY: f.root.scaleY * 0.86, duration: 220, yoyo: true });
        }
      } else if (r.stage === 'crouch') {
        glide(f, r.p.x, hoverY - 20, dt, 6);
        if (r.t > h.windup(f.phase >= 2 ? 0.8 : 1.05)) {
          r.stage = 'pounce';
          r.t = 0;
          r.mark?.destroy();
          r.mark = undefined;
        }
      } else if (r.stage === 'pounce') {
        f.x = r.p.x;
        f.y = hoverY + (r.p.surfaceY + 4 - hoverY) * Math.min(1, r.t / 0.16);
        if (r.t >= 0.16) {
          r.stage = 'rest';
          r.t = 0;
          if (!r.p.dead && a.inWave()) {
            a.hitPizza(r.p, 1, 'POUNCED!', '#d8d0f0');
            a.sfx('sfx_fenrir_pounce');
            a.shake(240, 0.008);
            a.fx.puff(r.p.x, r.p.surfaceY, 10);
            if (f.phase >= 2 && !r.p.dead) {
              a.freezePerk(r.p, h.stun(4));
              a.sfx('sfx_fenrir_claw');
            }
          }
        }
      } else {
        glide(f, f.x, hoverY, dt, 5);
        if (r.t > h.cooldown(f.phase >= 2 ? 0.9 : 1.3)) {
          const next = pickNext(a, r.p);
          race = next ? { p: next, t: 0, stage: 'move', hits: 0 } : null;
        }
      }
    },
    onSmacked: (f, a) => {
      // loose: two smacks during the crouch knock the pounce off
      if (loose) {
        if (race?.stage === 'crouch') {
          race.hits++;
          if (race.hits >= 2) {
            race.mark?.destroy();
            race.mark = undefined;
            race.stage = 'rest';
            race.t = 0;
            f.stun(0.8);
            a.quip(f.x, Math.max(280, f.cy - 140), 'KNOCKED OFF!', '#7dff9a', 38);
          }
        }
        return false;
      }
      strain++;
      a.sfx('sfx_fenrir_strain', { throttle: 90 });
      if (strain >= perBreak(a, f)) {
        strain = 0;
        breaks++;
        a.sfx('sfx_fenrir_snap');
        a.quip(f.x, Math.max(280, f.cy - 170), `GLEIPNIR STRAINS! ${breaks}/3`, '#ff8a6a', 40);
        a.shake(200, 0.006);
        if (chain) shatter(a, chain.x, ankleOf(f) - 80, 'p_chainlink', 2, { scale: 0.3 });
        if (breaks >= 3) goLoose(f, a);
      }
      return false;
    },
    onDeath: (f, a) => {
      race?.mark?.destroy();
      race = null;
      bin.flush();
      if (!a.inWave()) return;
      a.dramatic(1);
      a.sfx('sfx_fenrir_death');
      shatter(a, f.cx, f.cy, 'p_chainlink', 8, { scale: 0.4 });
      a.fx.ring(f.cx, f.cy, 0xd8d0f0, 2.4, 0.6);
      leaveArena(a);
    },
  };
};

// ——— 30. THRYM THE FROST KING (boss) ———

/** A pizza frozen solid: no perk, no healing, until the ice thaws or is smacked off. */
interface Ice {
  p: Pizza;
  t: number;
  prop: Prop;
  heal: Pizza['heal'];
}

const thrym = (): Brain => {
  const bin = new Bin();
  let ready = false;
  const ices = new Map<Pizza, Ice>();
  // the fortress: wall slots from the table's outer edges in towards the middle
  let slots: { x: number; side: -1 | 1; block: Prop | null; crack?: Phaser.GameObjects.Image }[] = [];
  const build = new Every(3, 3);
  const hail = new Every(4.5, 2);
  const spread = new Every(7, 5);
  let pause = 0;
  let sealed: { key: Prop; healT: number } | null = null;
  let vulnT = 0;

  const melt = (a: Arena, p: Pizza, quiet = false) => {
    const ice = ices.get(p);
    if (!ice) return;
    ices.delete(p);
    ice.prop.destroy();
    // give healing back (the instance override goes; the prototype's heal shows through)
    delete (p as unknown as { heal?: unknown }).heal;
    if (p.perkFrozenT > 0) p.perkFrozenT = 0.01;
    if (!quiet && !p.dead) {
      a.quip(p.x, p.surfaceY - 170, 'THAWED!', '#bfe8ff', 40);
      a.sfx('sfx_thrym_thaw');
      shatter(a, p.x, p.surfaceY, 'p_hail', 6, { scale: 0.3 });
    }
  };

  const freezeSolid = (a: Arena, p: Pizza, sec: number) => {
    if (p.dead) return;
    const old = ices.get(p);
    if (old) {
      old.t = Math.max(old.t, sec);
      return;
    }
    const h = heat(a);
    a.freezePerk(p, Math.min(15, sec));
    const heal = p.heal;
    // frozen solid: it can't be healed while the ice holds
    (p as unknown as { heal: Pizza['heal'] }).heal = () => 0;
    const prop = hitProp(a, {
      key: 'p_icecase',
      x: p.x,
      y: p.surfaceY + 6,
      scale: (p.radius * 2.3) / 420,
      // 2 smacks (was 3): with blocks, hail and spreading ice all wanting smacks the fight ran 4–6 minutes
      hits: h.hits(2),
      follow: () => ({ x: p.x, y: p.surfaceY + 6 }),
      // only the front of the pizza: feet stomping on top of it still take the smack
      contains: (px, py) => Math.abs(px - p.x) < p.radius * 1.05 && py > p.surfaceY - 8 && py < p.surfaceY + p.radius * 0.75,
      badgeDy: 70,
      hitSfx: 'sfx_thrym_crack',
      clearSfx: 'sfx_thrym_thaw',
      onClear: () => melt(a, p),
    });
    prop.img.setAlpha(0.92);
    ices.set(p, { p, t: sec, prop, heal });
    a.quip(p.x, p.surfaceY - 190, 'FROZEN SOLID!', '#bfe8ff', 42);
    a.sfx('sfx_thrym_freeze');
    a.fx.frost(p.x, p.surfaceY - 20);
  };

  const layoutSlots = (a: Arena) => {
    const n = heat(a).rank === 0 ? 3 : 4;
    const L = 250;
    const R = 1670;
    const inner = 150;
    slots = [];
    for (let i = 0; i < n; i++) {
      const k = i / n;
      slots.push({ x: L + (960 - inner - L) * k + 20, side: -1, block: null });
      slots.push({ x: R - (R - 960 - inner) * k - 20, side: 1, block: null });
    }
  };

  const filled = (side: -1 | 1) => slots.filter((s) => s.side === side && s.block?.alive()).length;

  const BLOCK_Y = 1000;

  const addBlock = (f: Foot, a: Arena, side: -1 | 1) => {
    const slot = slots.find((s) => s.side === side && !s.block?.alive());
    if (!slot) return;
    const h = heat(a);
    // frost runs along the table edge to the slot, then the block grows
    const streak = a.sc.add.graphics();
    a.fxLayer.add(streak);
    const from = side < 0 ? 60 : 1860;
    const st = { k: 0 };
    a.sc.tweens.add({
      targets: st,
      k: 1,
      duration: 450,
      onUpdate: () => {
        streak.clear();
        const x = from + (slot.x - from) * st.k;
        streak.lineStyle(14, 0x2a1810, 0.35).lineBetween(from, BLOCK_Y + 50, x, BLOCK_Y + 50);
        streak.lineStyle(8, 0xbfe8ff, 0.9).lineBetween(from, BLOCK_Y + 50, x, BLOCK_Y + 50);
      },
      onComplete: () => a.sc.tweens.add({ targets: streak, alpha: 0, duration: 300, onComplete: () => streak.destroy() }),
    });
    clockOf(a.sc).after(450, () => {
      if (!f.alive || !a.inWave() || sealed) return;
      const block = hitProp(a, {
        key: 'p_iceblock',
        x: slot.x,
        y: BLOCK_Y,
        scale: 0.82,
        hits: h.hits(2),
        r: 80,
        badgeDy: -66,
        label: 'SMASHED!',
        hitSfx: 'sfx_thrym_crack',
        clearSfx: 'sfx_thrym_shatter',
        onHit: () => {
          if (!slot.crack) {
            slot.crack = a.sc.add.image(slot.x, BLOCK_Y, 'p_icecrack').setScale(0.82);
            a.fxLayer.add(slot.crack);
          }
        },
        onClear: () => {
          slot.crack?.destroy();
          slot.crack = undefined;
          shatter(a, slot.x, BLOCK_Y, 'p_hail', 5, { scale: 0.28 });
        },
      });
      slot.block = block;
      a.sfx('sfx_thrym_block', { throttle: 120 });
      a.fx.frost(slot.x, BLOCK_Y - 30);
      bin.add(() => {
        block.destroy();
        slot.crack?.destroy();
        slot.crack = undefined;
      });
      // both walls reach the middle: the fortress is sealed
      if (slots.every((s) => s.block?.alive())) seal(f, a);
    });
  };

  const seal = (f: Foot, a: Arena) => {
    if (sealed) return;
    const h = heat(a);
    a.banner('THE FORTRESS IS SEALED!', 'Smash the keystone to break it', 'phase');
    a.sfx('sfx_thrym_close');
    a.shake(700, 0.012);
    a.flash(300, 190, 230, 255);
    // the blocks lock into a wall (no longer smackable one by one)
    for (const s of slots) {
      const img = s.block?.img;
      if (img && s.block) {
        const x = img.x;
        s.block.destroy();
        const wall = a.sc.add.image(x, BLOCK_Y, 'p_iceblock').setScale(0.82);
        a.fxLayer.add(wall);
        s.block = null;
        bin.add(() => wall.destroy());
        s.crack?.destroy();
        s.crack = (wall as unknown) as Phaser.GameObjects.Image;
      }
    }
    for (const p of a.alivePizzas()) freezeSolid(a, p, 30);
    shield(a, f, true);
    const key = hitProp(a, {
      key: 'p_keystone',
      x: 960,
      y: 960,
      scale: 0.72,
      hits: h.hits(6),
      r: 110,
      badgeDy: -120,
      label: 'FORTRESS BROKEN!',
      hitSfx: 'sfx_thrym_keystone',
      clearSfx: 'sfx_thrym_shatter',
      onClear: () => unseal(f, a, true),
    });
    sealed = { key, healT: 0 };
    bin.add(() => key.destroy());
  };

  const unseal = (f: Foot, a: Arena, broken: boolean) => {
    if (!sealed) return;
    sealed = null;
    for (const s of slots) {
      if (s.crack) shatter(a, s.x, BLOCK_Y, 'p_hail', 4, { scale: 0.3 });
      s.crack?.destroy();
      s.crack = undefined;
      s.block?.destroy();
      s.block = null;
    }
    for (const p of [...ices.keys()]) melt(a, p, true);
    shield(a, f, false);
    pause = 4;
    if (!broken || !f.alive) return;
    const h = heat(a);
    a.shake(500, 0.01);
    a.sfx('sfx_crit');
    f.stun(h.stun(2.5) + 0.5);
    f.vuln = 1.5;
    vulnT = 4;
    a.quip(960, 420, 'THE KING IS EXPOSED!', '#7dff9a', 48);
  };

  return {
    names: ['FROST STOMP', 'HAILSTORM', 'FIMBULWINTER'],
    info: [
      'His stomp freezes a pizza solid (no perk, no healing) while he builds an ice fortress · smash the ice blocks before the walls meet, and smack the ice off a frozen pizza',
      'Hail falls on the pizzas that aren’t frozen · smack each shard as it falls',
      'The ice spreads from pizza to pizza and the walls grow two at a time · smack the ice off and keep the walls down',
    ],
    cards: [
      {
        what: 'His stomp freezes pizzas while he builds an ice fortress',
        hit: 'Smash the ice blocks before the walls meet',
        miss: 'Sealed in, he heals and every pizza freezes: smash the keystone',
        show: [
          { key: 'p_iceblock', label: 'Ice block', hits: (h) => h.hits(2) },
          { key: 'p_icecase', label: 'Frozen pizza', hits: (h) => h.hits(2) },
          { key: 'p_keystone', label: 'Keystone', hits: (h) => h.hits(6) },
        ],
      },
      {
        what: 'Hail falls on the pizzas that aren’t frozen',
        hit: 'Smack each hailstone before it lands',
        miss: 'Hail takes a slice from that pizza',
        show: [
          { key: 'p_hail', label: 'Hailstone', hits: 1 },
          { key: 'p_iceblock', label: 'Ice block', hits: (h) => h.hits(2) },
        ],
      },
      {
        what: 'The ice spreads and the walls grow two blocks at a time',
        hit: 'Smack the ice off pizzas and keep the walls down',
        miss: 'Frozen pizzas lose their perk and can’t be healed',
        show: [
          { key: 'p_icecase', label: 'Frozen pizza', hits: (h) => h.hits(2) },
          { key: 'p_iceblock', label: 'Ice block', hits: (h) => h.hits(2) },
          { key: 'p_hail', label: 'Hailstone', hits: 1 },
        ],
      },
    ],
    upkeep: (f, dt, a) => {
      if (!ready) {
        ready = true;
        layoutSlots(a);
        a.sfx('sfx_thrym_enter');
        a.flash(400, 190, 230, 255);
        a.shake(800, 0.01);
        for (const p of a.alivePizzas()) a.fx.frost(p.x, p.surfaceY - 30);
        a.quip(960, 330, 'KNEEL BEFORE THE FROST KING!', '#bfe8ff', 46);
      }
      // the ice on frozen pizzas: keeps the perk off until it thaws
      for (const [p, ice] of ices) {
        if (p.dead) {
          melt(a, p, true);
          continue;
        }
        ice.t -= dt;
        if (p.perkFrozenT < 0.4) p.perkFrozenT = 0.4;
        if (ice.t <= 0 && !sealed) melt(a, p);
      }
      if (vulnT > 0) {
        vulnT -= dt;
        if (vulnT <= 0) f.vuln = 1;
      }
      // sealed in: he heals slowly behind the walls
      if (sealed && f.alive) {
        sealed.healT += dt;
        if (sealed.healT >= 1) {
          sealed.healT -= 1;
          const heal = Math.min(f.maxHp - f.hp, Math.round(f.maxHp * [0.006, 0.009, 0.01, 0.012, 0.014][heat(a).rank]));
          if (heal > 0) {
            f.hp += heal;
            a.fx.number(f.cx, f.cy - 120, heal, 'heal');
          }
        }
      }
    },
    update: (f, dt, a) => {
      const h = heat(a);
      if (pause > 0) pause -= dt;

      // ——— the fortress: a block every few seconds (two at a time in Fimbulwinter) ———
      // (a block every 3.6 s on Regular, 4.7 s two at a time in Fimbulwinter; was 3.1 s and 4.1 s)
      build.every = h.cooldown(f.phase >= 3 ? 3.9 : 3);
      if (!sealed && pause <= 0 && build.tick(dt)) {
        const l = filled(-1);
        const r = filled(1);
        if (f.phase >= 3) {
          addBlock(f, a, -1);
          addBlock(f, a, 1);
        } else addBlock(f, a, l < r ? -1 : r < l ? 1 : Math.random() < 0.5 ? -1 : 1);
      }

      // ——— hailstorm: shards fall on pizzas that aren't frozen (ice shrugs them off) ———
      hail.every = h.cooldown(4.2);
      if (f.phase >= 2 && !sealed && hail.tick(dt)) {
        const p = rnd(a.alivePizzas().filter((q) => !ices.has(q))) ?? rnd(a.alivePizzas());
        if (p) {
          a.sfx('sfx_thrym_hail');
          laneFall(a, p, {
            key: 'p_hail',
            scale: 0.85,
            warn: h.windup(0.6),
            fall: h.windup(1.5),
            halfW: 75,
            halfH: 105,
            color: 0x9ad8ff,
            label: 'SHATTERED!',
            onLand: (q) => {
              if (ices.has(q)) {
                a.quip(q.x, q.surfaceY - 160, 'THE ICE HOLDS!', '#bfe8ff', 36);
                return;
              }
              a.hitPizza(q, h.slices(1), 'HAIL!', '#bfe8ff');
              a.sfx('sfx_thrym_shatter', { volume: 0.7 });
            },
          }, bin);
        }
      }

      // ——— Fimbulwinter: the ice creeps to a neighbour ———
      spread.every = h.cooldown(7);
      if (f.phase >= 3 && !sealed && ices.size && spread.tick(dt)) {
        const from = rnd([...ices.keys()]);
        const ps = lanePizzas(a);
        const i = from ? ps.indexOf(from) : -1;
        const to = rnd([ps[i - 1], ps[i + 1]].filter((q): q is Pizza => !!q && !ices.has(q)));
        if (from && to) {
          a.quip(to.x, to.surfaceY - 200, 'THE ICE SPREADS…', '#bfe8ff', 34);
          a.sfx('sfx_thrym_spread');
          const line = a.sc.add.graphics();
          a.fxLayer.add(line);
          const st = { k: 0 };
          clockOf(a.sc).tween({
            targets: st,
            k: 1,
            duration: 1400,
            onUpdate: () => {
              line.clear();
              const x = from.x + (to.x - from.x) * st.k;
              line.lineStyle(12, 0xbfe8ff, 0.8).lineBetween(from.x, from.surfaceY + 30, x, to.surfaceY + 30);
            },
            onComplete: () => {
              line.destroy();
              if (f.alive && a.inWave() && !to.dead && ices.has(from)) freezeSolid(a, to, h.stun(7));
            },
          });
        }
      }
    },
    // his stomp freezes instead of taking slices: the stomp's slice loss is skipped once, right now
    onStomp: (_f, p, a) => {
      if (p.dead) return;
      freezeSolid(a, p, heat(a).stun(9));
      a.fx.ring(p.x, p.surfaceY - 10, 0xbfe8ff, 1.6, 0.45);
      const own = p as unknown as { takeSlices?: Pizza['takeSlices'] };
      own.takeSlices = () => {
        delete own.takeSlices;
        return [];
      };
      clockOf(a.sc).after(0, () => delete own.takeSlices);
    },
    onDeath: (f, a) => {
      unseal(f, a, false);
      bin.flush();
      for (const p of [...ices.keys()]) melt(a, p, true);
      if (!a.inWave()) return;
      a.dramatic(1.4);
      a.flash(500, 220, 245, 255);
      a.shake(900, 0.014);
      a.sfx('sfx_thrym_death');
      shatter(a, f.cx, f.cy, 'p_hail', 22, { scale: 0.5, spread: 1800 });
      shatter(a, f.cx, f.cy, 'p_iceblock', 6, { scale: 0.35, spread: 1400 });
      a.quip(960, 380, 'THE ICE MELTS!', '#bfe8ff', 56);
    },
  };
};

// ——— 31. JÖRMUNGANDR (mini-boss): in the core (src/core/bosses/jormungandr.ts, its choreography and rig
// src/game/view/bosses/jormungandr.ts and jormRig.ts) ———

// ——— 32. SURTR THE FIRE GIANT (boss) ———

/** Phase names by how many phases this heat gives him: the sword is always the last. */
function surtrNames(n: number): string[] {
  const mid = ['THE BRIDGE BURNS', 'TWILIGHT OF THE GODS', 'TWILIGHT OF THE GODS'];
  return ['MUSPEL FIRE', ...mid.slice(0, Math.max(0, n - 2)), 'SWORD OF RAGNARÖK'];
}

const SURTR_INFO: Record<string, string> = {
  'MUSPEL FIRE': 'Sets a pizza alight (it loses a slice every 4 s) and hurls fireballs · smack out the flames and the fireballs as they fall',
  'THE BRIDGE BURNS': 'Fire runs along the bridge towards a pizza and sets it alight · smack the running flame before it gets there',
  'TWILIGHT OF THE GODS': 'Fire and fireballs come faster · keep the flames out',
  'SWORD OF RAGNARÖK': 'He raises his sword to sweep the table · fire your signature move (or Peel Slam) the moment the sword flashes',
};

/** Each phase's intro card, by phase name (as the names above, so the sword is always the last card). */
const SURTR_CARDS: Record<string, PhaseCard> = {
  'MUSPEL FIRE': {
    what: 'He sets a pizza alight and hurls fireballs',
    hit: 'Smack out the flames and each fireball as it falls',
    miss: 'A burning pizza loses a slice every 4 s; fireballs scorch one',
    show: [
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
      { key: 'p_fireball', label: 'Fireball', hits: 1 },
    ],
  },
  'THE BRIDGE BURNS': {
    what: 'Fire runs along the bridge towards a pizza',
    hit: 'Stamp out the running flame before it gets there',
    miss: 'It sets that pizza alight too',
    show: [
      { key: 'p_fuse', label: 'Running flame', hits: 1 },
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
      { key: 'p_fireball', label: 'Fireball', hits: 1 },
    ],
  },
  'TWILIGHT OF THE GODS': {
    what: 'Fire and fireballs come faster',
    hit: 'Keep the flames out and the fireballs off',
    miss: 'Burning pizzas lose a slice every 4 s',
    show: [
      { key: 'p_fireball', label: 'Fireball', hits: 1 },
      { key: 'p_fuse', label: 'Running flame', hits: 1 },
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
    ],
  },
  'SWORD OF RAGNARÖK': {
    what: 'He raises his sword to sweep the whole table',
    hit: 'Fire your peel (or Peel Slam) the moment the sword flashes',
    miss: 'The sweep takes slices from every pizza',
    show: [
      { key: 'p_sword', label: 'Wait for the flash', watch: true },
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
    ],
  },
};

/** Seconds the counter window stays open, by heat (Mild … Inferno). */
const WINDOW = [1.0, 0.72, 0.56, 0.46, 0.38];
/** Slices the sweep takes from every pizza, by heat; Mild and Regular never take the last one. */
const SWEEP = [1, 2, 2, 3, 3];

/** Where the sword rises: its hilt, in the middle of the table; the ring and rune sit on the blade. */
const SWORD_X = 960;
const SWORD_Y = 790;

const surtr = (): Brain => {
  const bin = new Bin();
  let ready = false;
  let n = 4;
  const burning = new Map<Pizza, { prop: Prop; t: number; glow: Phaser.GameObjects.Image }>();
  const fireball = new Every(4, 2.5);
  const fuse = new Every(8, 4);
  const swordT = new Every(12, 4);
  let sword: {
    stage: 'raise' | 'window' | 'done';
    t: number;
    img: Phaser.GameObjects.Image;
    ring: Phaser.GameObjects.Graphics;
    rune: Phaser.GameObjects.Image;
    /** the sword's one caption: what to do, then NOW! (one place, so nothing piles up) */
    cap: Phaser.GameObjects.Container;
    open: number;
    early: boolean;
    countered: boolean;
    lane: { release(): void } | null;
  } | null = null;
  let vulnT = 0;

  const douse = (a: Arena, p: Pizza, quiet = false) => {
    const b = burning.get(p);
    if (!b) return;
    burning.delete(p);
    b.prop.destroy();
    a.sc.tweens.add({ targets: b.glow, alpha: 0, duration: 300, onComplete: () => b.glow.destroy() });
    if (!quiet && !p.dead) {
      a.quip(p.x, p.surfaceY - 170, 'FLAMES OUT!', '#7dff9a', 40);
      a.sfx('sfx_surtr_douse');
      for (let i = 0; i < 6; i++) a.fx.puff(p.x + (crand() - 0.5) * 160, p.surfaceY - 20, 2);
    }
  };

  const ignite = (a: Arena, p: Pizza) => {
    if (p.dead || burning.has(p)) return;
    const h = heat(a);
    const glow = a.sc.add.image(p.x, p.surfaceY, 'glow').setTint(0xff7a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4, 1.2).setAlpha(0.5);
    a.fxLayer.add(glow);
    a.sc.tweens.add({ targets: glow, alpha: 0.25, duration: 300, yoyo: true, repeat: -1 });
    const prop = hitProp(a, {
      key: 'p_pizzaflame',
      x: p.x,
      y: p.surfaceY + 10,
      scale: (p.radius * 2.1) / 360,
      hits: h.hits(3),
      follow: () => ({ x: p.x, y: p.surfaceY - 20 }),
      contains: (px, py) => Math.abs(px - p.x) < p.radius * 1.05 && py > p.surfaceY - 150 && py < p.surfaceY + p.radius * 0.7,
      badgeDy: -150,
      hitSfx: 'sfx_surtr_douse',
      clearSfx: 'sfx_surtr_douse',
      onHit: () => a.fx.puff(p.x + (crand() - 0.5) * 120, p.surfaceY - 40, 3),
      onClear: () => douse(a, p),
    });
    prop.img.setOrigin(0.5, 0.85);
    burning.set(p, { prop, t: 4, glow });
    a.quip(p.x, p.surfaceY - 220, 'ALIGHT!', '#ffb24a', 48);
    a.sfx('sfx_surtr_ignite');
    bin.add(() => douse(a, p, true));
  };

  /** Each phase sets one pizza alight (the one with the most slices, so it has the most to lose). */
  const lightOne = (f: Foot, a: Arena) => {
    const ps = a.alivePizzas().filter((p) => !burning.has(p));
    if (!ps.length) return;
    const p = ps.reduce((b, q) => (q.slices > b.slices ? q : b));
    // embers gather first
    mark(a, 'p_reticle', p.x, p.surfaceY - 30, 0.9, 0.75).setTint(0xff7a1a);
    for (let i = 0; i < 6; i++) a.sc.time.delayedCall(i * 120, () => a.fx.burn(p.x + (crand() - 0.5) * 180, p.surfaceY - 10));
    clockOf(a.sc).after(900, () => f.alive && a.inWave() && ignite(a, p));
  };

  const finishSword = (a: Arena) => {
    for (const o of a.allFeet()) if (o.type.id === 'surtr') o.brain.swordWindow = false;
    if (!sword) return;
    const s = sword;
    sword = null;
    s.lane?.release();
    a.sc.tweens.add({ targets: [s.img, s.rune, s.cap], alpha: 0, duration: 300, onComplete: () => { s.img.destroy(); s.rune.destroy(); s.cap.destroy(); } });
    s.ring.destroy();
  };

  /** Sets the sword's caption: a big line and an optional small one, popping in. */
  const caption = (a: Arena, cap: Phaser.GameObjects.Container, big: string, color: string, small = '', size = 56) => {
    const [bigT, smallT] = cap.list as Phaser.GameObjects.Text[];
    bigT.setText(big).setColor(color).setFontSize(size);
    smallT.setText(small).setY(size * 0.5 + 22);
    a.sc.tweens.killTweensOf(cap);
    cap.setScale(0.4).setAlpha(1);
    a.sc.tweens.add({ targets: cap, scale: 1, duration: 260, ease: 'Back.Out' });
  };

  const startSword = (f: Foot, a: Arena) => {
    const h = heat(a);
    const lane = takeLane(a, f, lanePizzas(a)[Math.floor(lanePizzas(a).length / 2)] ?? null);
    // the sword rises up through the target circle, so the flash and the ring are one tell
    const img = a.sc.add.image(SWORD_X, SWORD_Y + 260, 'p_sword').setOrigin(0.5, 0.85).setScale(0.52).setAngle(0).setAlpha(0);
    a.fxLayer.add(img);
    a.sc.tweens.add({ targets: img, alpha: 1, y: SWORD_Y, duration: 700, ease: 'Back.Out' });
    const ring = a.sc.add.graphics();
    a.fxLayer.add(ring);
    const rune = a.sc.add.image(SWORD_X, SWORD_Y - 190, 'p_rune').setScale(0.6).setAlpha(0.35);
    a.fxLayer.add(rune);
    // the caption sits under the boss bar, above the ring: everything else stays clear of the middle
    const style = { fontFamily: 'Lilita One, Fredoka, sans-serif', color: '#fff6e2', stroke: '#2a1810', align: 'center' };
    const cap = a.sc.add.container(SWORD_X, 268, [
      a.sc.add.text(0, 0, '', { ...style, fontSize: '56px', strokeThickness: 12 }).setOrigin(0.5),
      a.sc.add.text(0, 50, '', { ...style, fontSize: '30px', strokeThickness: 8 }).setOrigin(0.5),
    ]);
    a.fxLayer.add(cap);
    sword = { stage: 'raise', t: h.windup(2.2), img, ring, rune, cap, open: 0, early: false, countered: false, lane };
    bin.add(() => finishSword(a));
    a.sfx('sfx_surtr_raise');
    // the runes charge the peel, so the counter is always in hand (abilities that fire themselves can't
    // be timed: those peels strike the rune instead)
    const sc = bits(a);
    const t = sc.core.ability?.kind;
    const pressable = !sc.core.ability || t === 'active';
    const charged = pressable && sc.core.run.super < 1;
    if (charged) sc.core.run.super = 1;
    // the caption says what the meter's for, so the one-time "PEEL SLAM READY!" toast would only pile on
    if (pressable) sc.slamHinted = true;
    const how = !pressable ? 'STRIKE THE RUNE WHEN THE SWORD FLASHES' : charged ? 'THE RUNES CHARGE YOUR PEEL: FIRE IT ON THE FLASH' : 'FIRE YOUR PEEL ON THE FLASH';
    caption(a, cap, 'THE SWORD RISES!', '#ffb24a', how);
    sword.rune.setVisible(!pressable);
    // passive peels: the rune can be struck only while the window is open
    a.addClickable({
      x: SWORD_X,
      y: SWORD_Y - 190,
      r: 110,
      priority: 3,
      alive: () => !!sword && sword.img === img && sword.stage === 'window' && !pressable,
      hit: () => {
        if (sword && sword.img === img) counter(f, a);
      },
    });
  };

  const counter = (f: Foot, a: Arena) => {
    if (!sword || sword.countered) return;
    sword.countered = true;
    const h = heat(a);
    a.sfx('sfx_surtr_parry');
    a.banner('PARRIED!', 'The sword shatters', 'clear');
    a.flash(300, 255, 255, 255);
    a.shake(700, 0.014);
    a.dramatic(0.8);
    shatter(a, sword.img.x, sword.img.y - 200, 'p_fireball', 10, { scale: 0.35 });
    finishSword(a);
    if (f.alive) {
      a.damageFoot(f, Math.round(f.maxHp * 0.06), 'SWORD BROKEN!');
      f.stun(h.stun(3) + 0.5);
      f.vuln = 1.5;
      vulnT = 4;
    }
  };

  const sweep = (f: Foot, a: Arena) => {
    const h = heat(a);
    const arc = a.sc.add.image(-500, 820, 'p_swordarc').setScale(1.4, 1.1).setAlpha(0.95);
    a.fxLayer.add(arc);
    a.sc.tweens.add({ targets: arc, x: 2400, duration: 650, ease: 'Sine.InOut', onComplete: () => arc.destroy() });
    a.sfx('sfx_surtr_sweep');
    a.flash(300, 255, 120, 40);
    a.shake(700, 0.016);
    a.rumble(1, 500);
    const spare = h.rank <= 1;
    lanePizzas(a).forEach((p, i) => clockOf(a.sc).after(80 + i * 110, () => f.alive && a.inWave() && hitSoft(a, p, SWEEP[h.rank], 'SWEPT!', '#ff7a1a', spare)));
  };

  return {
    get names() {
      return surtrNames(n);
    },
    get info() {
      return surtrNames(n).map((k) => SURTR_INFO[k]);
    },
    get cards() {
      return surtrNames(n).map((k) => SURTR_CARDS[k]);
    },
    setPhases: (k) => {
      n = k;
    },
    onPhase: (f, ph, a) => {
      n = a.bossPhases();
      // each phase sets another pizza alight
      lightOne(f, a);
      if (ph === n) {
        // the first raise waits for the phase banner to go, so the banner never sits over the ring
        swordT.t = heat(a).rank === 0 ? 5.2 : 4.2;
        a.sfx('sfx_surtr_roar');
      }
    },
    upkeep: (f, dt, a) => {
      if (!ready) {
        ready = true;
        n = a.bossPhases();
        a.sfx('sfx_surtr_enter');
        a.flash(400, 255, 140, 40);
        a.shake(900, 0.012);
        for (let i = 0; i < 24; i++) a.sc.time.delayedCall(i * 40, () => a.fx.burn(crand() * 1920, 760 + crand() * 60));
        a.quip(960, 330, 'RAGNARÖK HAS COME!', '#ffb24a', 50);
        clockOf(a.sc).after(1200, () => f.alive && lightOne(f, a));
      }
      if (vulnT > 0) {
        vulnT -= dt;
        if (vulnT <= 0) f.vuln = 1;
      }
      // burning pizzas lose a slice every 4 s until the flames are smacked out (Mild spares the last one)
      for (const [p, b] of burning) {
        if (p.dead) {
          douse(a, p, true);
          continue;
        }
        b.glow.setPosition(p.x, p.surfaceY);
        b.t -= dt;
        if (crand() < dt * 6) a.fx.burn(p.x + (crand() - 0.5) * p.radius * 1.4, p.surfaceY - 10);
        if (b.t <= 0) {
          b.t = 4;
          hitSoft(a, p, 1, 'BURNING!', '#ff8a3d', heat(a).rank === 0);
          a.sfx('sfx_fire', { volume: 0.7, throttle: 200 });
        }
      }
      // the sword's ring and its window run even if he's stunned mid-raise
      if (sword) {
        const s = sword;
        s.t -= dt;
        const h = heat(a);
        const cx = SWORD_X;
        const cy = SWORD_Y - 190;
        s.ring.clear();
        if (s.stage === 'raise') {
          // a ring closes on the target circle: when it lands, the sword flashes and the window opens
          const total = h.windup(2.2);
          const k = Phaser.Math.Clamp(1 - s.t / total, 0, 1);
          // (starts small enough to stay under the boss bar and the caption)
          const r = 110 + 150 * (1 - k);
          s.ring.lineStyle(14, 0x2a1810, 0.5).strokeCircle(cx, cy, 110);
          s.ring.lineStyle(8, 0xffd23f, 0.9).strokeCircle(cx, cy, 110);
          s.ring.lineStyle(10, 0x2a1810, 0.5).strokeCircle(cx, cy, r);
          s.ring.lineStyle(6, 0xff7a1a, 1).strokeCircle(cx, cy, r);
          s.img.setAngle(Math.sin(a.now() * 30) * 1.5 * k);
          // fired too soon: the meter's spent and the sweep comes anyway
          if (a.now() - a.slammedAt() < 0.05 && !s.early && s.t < total - 0.2) {
            s.early = true;
            caption(a, s.cap, 'TOO EARLY!', '#ff8a6a', 'THE METER’S SPENT: BRACE FOR THE SWEEP');
          }
          if (s.t <= 0) {
            s.stage = 'window';
            s.t = WINDOW[h.rank];
            // the window is open (the dev bot and tests read this)
            f.brain.swordWindow = true;
            s.open = a.now();
            a.sfx('sfx_surtr_window');
            a.flash(140, 255, 255, 230);
            s.img.setTintFill(0xffffff).setAngle(0);
            if (!s.early) caption(a, s.cap, 'NOW!', '#ffffff', '', 84);
          }
        } else if (s.stage === 'window') {
          s.ring.fillStyle(0x7dff9a, 0.25).fillCircle(cx, cy, 110);
          s.ring.lineStyle(14, 0x2a1810, 0.5).strokeCircle(cx, cy, 110);
          s.ring.lineStyle(10, 0x7dff9a, 1).strokeCircle(cx, cy, 110);
          s.rune.setAlpha(1).setScale(0.6 + Math.sin(a.now() * 20) * 0.04);
          if (!s.early && a.slammedAt() >= s.open - 0.02) counter(f, a);
          else if (s.t <= 0) {
            s.stage = 'done';
            finishSword(a);
            if (f.alive && a.inWave()) sweep(f, a);
          }
        }
      }
    },
    update: (f, dt, a) => {
      const h = heat(a);
      // fireballs: all phases (slower once the sword's out)
      // (phase 1: every 5 s, was 4: with a pizza already burning, Regular tables ran dry before phase 2)
      fireball.every = h.cooldown(f.phase >= n ? 6 : f.phase >= 3 ? 3.2 : 5);
      if (!sword && fireball.tick(dt)) {
        const p = rnd(a.alivePizzas());
        if (p) {
          a.sfx('sfx_surtr_fireball');
          laneFall(a, p, {
            key: 'p_fireball',
            scale: 0.8,
            warn: h.windup(0.6),
            fall: h.windup(1.5),
            halfW: 75,
            halfH: 100,
            spin: 0,
            color: 0xff7a1a,
            label: 'PUT OUT!',
            onLand: (q) => {
              a.hitPizza(q, h.slices(1), 'SCORCHED!', '#ff8a3d');
              a.sfx('sfx_surtr_impact');
            },
          }, bin);
        }
      }
      // the bridge burns: a running flame heads for a pizza (middle phases)
      fuse.every = h.cooldown(f.phase >= 3 && f.phase < n ? 6.5 : 8);
      if (f.phase >= 2 && f.phase < n && fuse.tick(dt)) {
        const p = rnd(a.alivePizzas().filter((q) => !burning.has(q)));
        if (p) {
          const fromX = p.x < 960 ? -60 : 1980;
          const st = { x: fromX };
          const speed = [240, 300, 340, 380, 420][h.rank];
          const dur = (Math.abs(p.x - fromX) / speed) * 1000;
          const y = 760;
          let done = false;
          const trail = a.sc.add.graphics();
          a.fxLayer.add(trail);
          const tw = clockOf(a.sc).tween({
            targets: st,
            x: p.x,
            duration: dur,
            onUpdate: () => {
              trail.clear();
              trail.lineStyle(16, 0x2a1810, 0.3).lineBetween(fromX, y + 20, st.x, y + 20);
              trail.lineStyle(9, 0xff7a1a, 0.8).lineBetween(fromX, y + 20, st.x, y + 20);
              if (crand() < 0.5) a.fx.burn(st.x + (crand() - 0.5) * 40, y);
            },
            onComplete: () => {
              if (done) return;
              done = true;
              prop.destroy();
              a.sc.tweens.add({ targets: trail, alpha: 0, duration: 400, onComplete: () => trail.destroy() });
              if (f.alive && a.inWave() && !p.dead) ignite(a, p);
            },
          });
          const prop = hitProp(a, {
            key: 'p_fuse',
            x: fromX,
            y,
            scale: 0.8,
            hits: 1,
            r: 85,
            follow: () => ({ x: st.x, y: y - 10 }),
            badgeDy: -80,
            label: 'STAMPED OUT!',
            clearSfx: 'sfx_surtr_douse',
            onClear: () => {
              done = true;
              tw.remove();
              a.sc.tweens.add({ targets: trail, alpha: 0, duration: 300, onComplete: () => trail.destroy() });
            },
          });
          a.quip(p.x, p.surfaceY - 200, 'THE BRIDGE BURNS!', '#ffb24a', 38);
          a.sfx('sfx_surtr_fuse');
          bin.add(() => {
            done = true;
            tw.remove();
            prop.destroy();
            trail.destroy();
          });
        }
      }
      // the sword: last phase
      swordT.every = h.cooldown(12);
      if (f.phase >= n && !sword && swordT.tick(dt)) startSword(f, a);
    },
    onDeath: (f, a) => {
      finishSword(a);
      bin.flush();
      for (const p of [...burning.keys()]) douse(a, p, true);
      if (!a.inWave()) return;
      a.dramatic(1.5);
      a.flash(500, 255, 160, 60);
      a.shake(1000, 0.016);
      a.sfx('sfx_surtr_death');
      shatter(a, f.cx, f.cy, 'p_fireball', 16, { scale: 0.4, spread: 1800 });
      for (let i = 0; i < 30; i++) a.sc.time.delayedCall(i * 30, () => a.fx.puff(f.cx + (crand() - 0.5) * 300, f.cy + (crand() - 0.5) * 200, 2));
      a.quip(960, 380, 'THE FIRE GOES OUT!', '#ffd23f', 56);
    },
  };
};

export const brains: Record<string, () => Brain> = { fenrir, thrym, surtr };
