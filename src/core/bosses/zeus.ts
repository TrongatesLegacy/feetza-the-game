// Zeus (boss, wave 90), Kratos's nemesis in Tartarus, met only with the Kratos Peel (or Kratos, Ghost of Sparta)
// equipped (src/game/nemesis.ts), in the core: a brain with the `Game` as its arena.
// His moves are timelines on the game clock, his props core clickables, his outcomes commands on the game; each moment
// he names is a beat (`ZeusBeat` below) whose choreography is src/game/view/bosses/zeus.ts. Kronos the Titan King (the
// mini, wave 88) is src/core/bosses/titanking.ts. Shared helpers are src/core/bosses/kit.ts and nzkit.ts, the bin
// src/core/bosses/act2b.ts's; his props are drawn in src/content/props/kratos.ts and his arena, the Storm Throne, in
// src/content/art/scene-zeus.ts.
//
// Choices the spec left open (numbers are Regular; heat() scales them):
// - Zeus's phases, one Olympian each: POSEIDON'S WAVE, ARES'S WAR CRY and HERA'S CROWN (Mild has Poseidon and Hera;
//   Extra Hot and up open with KING OF THE SKY, all lightning). Throughout, storm clouds crackle over pizzas (2
//   smacks in 3.2 s scatters one, or it strikes for a slice) and he hurls a thunderbolt at your peel every 9 s
//   (smack it back for 2.5% of his health and a stun; let it land and your peel is stunned 1.2 s).
// - Poseidon: his trident plunges in at one edge of the table and a wave rears behind it. Knock the trident out (4
//   smacks in 5.5 s) and it flies back into Zeus (5% and a 1.5 s stun); leave it and the wave sweeps across, washing
//   the feet in its path back up but taking a slice from the two pizzas nearest that side.
// - Ares: his war helmet lands roaring: every foot hurries ×1.3 while it does. Smash it (5 smacks in 6.5 s) to
//   silence it and stun every foot for 1.5 s; leave it and the war cry lands (×1.5 for 6 s).
// - His arena, the Storm Throne, answers the fight through his beats: 'bolt' and 'deathBolt' (a fork pours out of the
//   rift and the hall lights white), 'olympian' (the cloud sea heaves for Poseidon, the braziers flare red for Ares,
//   the gold shimmers for Hera) and 'crown' / 'crownEnd' (the shimmer holds while he's crowned).
// - Hera: her crown settles on Zeus and makes him untouchable while three peacock-eye gems circle him (2 smacks
//   each). Break all three and the crown shatters: he's stunned 2.5 s and takes 4%. While crowned, his clouds come
//   twice as often. The crown comes back every 18 s.
//
// One thing the view still decides, handed over as it always was (core-split debt): the peacock gems circle the crown
// by an angle a scene timer turns (`Crown.ang`, on the 'crown' beat). A storm cloud's rattle is the core's.
//
// Gameplay randomness is rng.play (through the kit's `rnd`); his lines are the core's cosmetic draws (rng.look, `say`);
// the view's cosmetic randomness is its own.

import { W } from '../../config';
import { heatStats } from '../../data/heatEffects';
import { save } from '../../systems/save';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, type PhaseCard, type PhaseShow, Every } from './brain';
import { type Prop, type PropState, bossMove, heat, hitProp, rnd, shield, throwAtPeel } from './kit';
import { say } from '../rng';
import { SAFE_TOP, enterArena, entrance, hitSoft, once } from './nzkit';

type G = FightGame;
type Foot = FootState;

type ZMove = 'sky' | 'poseidon' | 'ares' | 'hera';
export type Olympian = 'poseidon' | 'ares' | 'hera';

/** A storm cloud over a pizza: its lane's column, from `y` down to the pizza. */
export interface Cloud {
  x: number;
  y: number;
  bottom: number;
}

/** Poseidon's wave rearing behind his trident: where (`x`, the side it sweeps from), how long it rears, whether it's
 *  still up, and when it began (its countdown ring). */
export interface Wave {
  x: number;
  side: 1 | -1;
  sec: number;
  t0: number;
  live: boolean;
}

/** Ares's war helmet: where it roars, how long, whether it's still up, when it began. */
export interface Helm {
  x: number;
  y: number;
  sec: number;
  t0: number;
  live: boolean;
}

/** Hera's crown: the angle the gems circle it by (turned by the view's scene timer, as it always was: see above). */
export interface Crown {
  ang: number;
}

/** When his next boast is due (the view says: a cosmetic draw, as it always was). */
export interface Taunt {
  next: number;
}

export type ZeusBeat<F = FootState, P = PizzaState> =
  /** A thunderbolt from the sky down to (x, y) (the arena's rift pours a fork of its own and the hall lights white). */
  | { beat: 'bolt'; x: number; y: number }
  /** One of the bolts flickering out of him as he dies: the view picks where and fills in `at` (for the arena). */
  | { beat: 'deathBolt'; f: F; at: { x: number; y: number } }
  /** The storm darkens as he arrives. */
  | { beat: 'arrive' }
  /** A storm cloud charges over a pizza (its column; `rattle`: its place, which the view rattles), and goes. */
  | { beat: 'cloud'; c: Cloud; p: P }
  | { beat: 'cloudRattle'; c: Cloud; at: PropState['at'] }
  | { beat: 'cloudGone'; c: Cloud }
  /** It strikes its pizza. */
  | { beat: 'cloudStrike' }
  /** A thunderbolt hurled at the peel (with his words), landing on the peel, batted back, and back into him. */
  | { beat: 'hurl'; f: F; line: string }
  | { beat: 'peelZapped' }
  | { beat: 'deflected' }
  | { beat: 'backAtYou'; f: F }
  /** An Olympian answers the call (their medallion flies in from `side`; the arena answers too). */
  | { beat: 'olympian'; who: Olympian; side: 1 | -1 }
  /** Poseidon's wave rears; the trident's countdown starts; the trident's knocked out (the wave sinks) and flies back
   *  into him (`ms`); it hits; the wave sweeps across (each step: `wx`), and is gone. */
  | { beat: 'wave'; w: Wave }
  | { beat: 'tridentUp'; w: Wave }
  | { beat: 'waveSank'; w: Wave }
  | { beat: 'tridentBack'; w: Wave; f: F; ms: number }
  | { beat: 'returned'; f: F }
  | { beat: 'returnedQuip'; f: F }
  | { beat: 'sweep'; w: Wave }
  | { beat: 'waveAt'; w: Wave; wx: number }
  | { beat: 'swept'; w: Wave }
  | { beat: 'waveGone'; w: Wave }
  /** Ares's war helmet roars (WAR!), its pulse; silenced; the war cry lands; gone. */
  | { beat: 'helm'; h: Helm }
  | { beat: 'helmUp'; h: Helm; prop: PropState }
  | { beat: 'silenced'; h: Helm }
  | { beat: 'warCry' }
  | { beat: 'helmGone'; h: Helm }
  /** Hera's crown settles on him (the gems circle by `c.ang`); it goes (the arena hears it), broken or faded; and
   *  DETHRONED!. */
  | { beat: 'crown'; f: F; c: Crown }
  | { beat: 'crownEnd'; c: Crown }
  | { beat: 'crownBroke'; c: Crown }
  | { beat: 'crownFaded'; c: Crown }
  | { beat: 'dethroned'; f: F }
  /** A new phase's thunder. */
  | { beat: 'thunder' }
  /** His boast, when it's due. */
  | { beat: 'taunt'; f: F; t: Taunt }
  /** The king of the gods falls: he shatters (the slow motion is the core's: `g.dramatic`). */
  | { beat: 'death'; f: F };

const zb = (g: G, e: ZeusBeat) => g.look.boss('zeus', e);

/** A thunderbolt from the sky down to (x, y). */
const strikeAt = (g: G, x: number, y: number) => zb(g, { beat: 'bolt', x, y });

const ZINFO: Record<ZMove, [string, string]> = {
  sky: ['KING OF THE SKY', 'Storm clouds gather two at a time and his bolts come faster · Smack each crackling cloud away before it strikes'],
  poseidon: ['POSEIDON’S WAVE', 'Poseidon’s trident plunges in and a wave rears behind it · Knock the trident out before the wave sweeps the table'],
  ares: ['ARES’S WAR CRY', 'Ares’s war helmet roars and every foot hurries · Smash the helmet to silence it and stun every foot'],
  hera: ['HERA’S CROWN', 'Hera crowns him and he can’t be hurt while three peacock gems circle him · Break every gem to shatter the crown'],
};

const ZPLAN: Record<number, ZMove[]> = {
  2: ['poseidon', 'hera'],
  3: ['poseidon', 'ares', 'hera'],
  4: ['sky', 'poseidon', 'ares', 'hera'],
};
const zplan = (n: number): ZMove[] => ZPLAN[Math.max(2, Math.min(4, n))];

const CLOUD: PhaseShow = { key: 'p_nz_cloud', label: 'Storm cloud', hits: (h) => h.hits(2) };

const ZCARDS: Record<ZMove, PhaseCard> = {
  sky: {
    what: 'Storm clouds gather two at a time and his bolts come faster',
    hit: 'Scatter each cloud, and bat every thunderbolt back at him',
    miss: 'A cloud strikes its pizza for a slice; a bolt stuns your peel',
    show: [CLOUD, { key: 'p_nz_bolt', label: 'Thunderbolt', hits: 1 }],
  },
  poseidon: {
    what: 'Poseidon’s trident plunges in and a wave rears behind it',
    hit: 'Knock the trident out before the wave breaks',
    miss: 'The wave sweeps across: the two nearest pizzas lose a slice',
    show: [{ key: 'p_nz_trident', label: 'Trident', hits: (h) => h.hits(4) }, { key: 'p_nz_wave', label: 'The wave', watch: true }, CLOUD],
  },
  ares: {
    what: 'Ares’s war helmet lands roaring and every foot hurries',
    hit: 'Smash the helmet to silence it and stun every foot',
    miss: 'The war cry lands: every foot runs even faster for 6 seconds',
    show: [{ key: 'p_nz_helm', label: 'War helmet', hits: (h) => h.hits(5) }, CLOUD],
  },
  hera: {
    what: 'Hera crowns him and three peacock gems circle him',
    hit: 'Break every gem to shatter the crown',
    miss: 'He can’t be hurt, and his storm clouds come twice as often',
    show: [{ key: 'p_nz_peacock', label: 'Peacock gem', hits: (h) => h.hits(2) }, CLOUD],
  },
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

const zeus = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  // the heat picked for this run (the first tick re-checks it with the arena)
  let order = zplan(heatStats(save.heat).bossPhases);
  let ready = false;
  const cloudT = new Every(7.5, 2.5);
  const boltT = new Every(9, 6);
  const giftT = new Every(14, 4);
  let clouds = 0;
  let gift: (() => void) | null = null;
  let crowned: { gems: Prop[]; crown: Crown; end: (broken: boolean) => void } | null = null;
  let quipT = 10;

  const names = order.map((m) => ZINFO[m][0]);
  const info = order.map((m) => ZINFO[m][1]);
  const cards = order.map((m) => ZCARDS[m]);
  const setPlan = (n: number) => {
    order = zplan(n);
    names.splice(0, names.length, ...order.map((m) => ZINFO[m][0]));
    info.splice(0, info.length, ...order.map((m) => ZINFO[m][1]));
    cards.splice(0, cards.length, ...order.map((m) => ZCARDS[m]));
  };
  const moveOf = (f: Foot): ZMove => order[Math.min(order.length, f.phase) - 1] ?? 'hera';

  // ——— storm clouds over a pizza: smack them away before they strike ———
  const cloud = (f: Foot, g: G) => {
    const h = heat(g);
    const ps = g.alivePizzas();
    const p = rnd(ps);
    if (!p) return;
    clouds++;
    const sec = h.windup(3.2);
    const x = p.x;
    const y = SAFE_TOP + 150;
    const c: Cloud = { x, y, bottom: p.surfaceY };
    zb(g, { beat: 'cloud', c, p });
    const forget = bin.add(() => {
      rattle.stop();
      zb(g, { beat: 'cloudGone', c });
      prop.destroy();
    });
    const done = () => {
      clouds--;
      rattle.stop();
      zb(g, { beat: 'cloudGone', c });
      forget();
    };
    const prop = hitProp(g, {
      key: 'p_nz_cloud',
      x,
      y,
      scale: 0.62,
      hits: h.hits(2),
      r: 110,
      sec,
      badgeDy: -80,
      label: 'SCATTERED!',
      hitSfx: 'sfx_zeus_scatter',
      clearSfx: 'sfx_zeus_scatter',
      onClear: done,
      onFail: () => {
        done();
        if (!g.inWave() || p.dead || !f.alive) return;
        strikeAt(g, p.x, p.surfaceY - 30);
        zb(g, { beat: 'cloudStrike' });
        hitSoft(g, p, h.slices(1), 'ZAPPED!', '#9fd8ff');
      },
    });
    // it rattles (where it's hit: on the game clock)
    const rattle = g.clock.tween({ targets: prop.at, x: { from: c.x - 6, to: c.x + 6 }, duration: 90, yoyo: true, repeat: -1 });
    zb(g, { beat: 'cloudRattle', c, at: prop.at });
  };

  // ——— a thunderbolt hurled at the peel: smack it back at him ———
  const hurl = (f: Foot, g: G) => {
    const h = heat(g);
    const line = say(['KNEEL!', 'FEEL MY WRATH!', 'CATCH!'])!;
    zb(g, { beat: 'hurl', f, line });
    throwAtPeel(
      g,
      'p_nz_bolt',
      { x: f.x, y: Math.max(SAFE_TOP, f.cy - 120) },
      h.windup(1.4),
      () => {
        zb(g, { beat: 'peelZapped' });
        const pp = g.peel.pos;
        strikeAt(g, pp.x, pp.y);
        g.peel.stun(h.stun(1.2), 'ZAPPED!');
      },
      () => {
        zb(g, { beat: 'deflected' });
        if (!f.alive) return;
        g.clock.after(220, () => {
          if (!f.alive) return;
          strikeAt(g, f.cx, f.cy);
          g.combat.damageFoot(f, f.maxHp * 0.025);
          f.stun(0.8);
          zb(g, { beat: 'backAtYou', f });
        });
      },
      8,
      { scale: 0.6 },
    );
  };

  // ——— Poseidon's trident and his wave ———
  const poseidon = (f: Foot, g: G) => {
    const h = heat(g);
    const side: 1 | -1 = f.x < W / 2 ? 1 : -1;
    zb(g, { beat: 'olympian', who: 'poseidon', side });
    g.clock.after(800, () => {
      if (!f.alive || !g.inWave()) return;
      const x = side > 0 ? W - 250 : 250;
      const sec = h.windup(5.5);
      const w: Wave = { x, side, sec, t0: g.clock.now, live: true };
      zb(g, { beat: 'wave', w });
      const end = () => {
        w.live = false;
        zb(g, { beat: 'waveGone', w });
        forget();
      };
      const prop = hitProp(g, {
        key: 'p_nz_trident',
        x,
        y: 600,
        scale: 0.62,
        hits: h.hits(4),
        r: 110,
        sec,
        badgeDy: -170,
        label: 'TRIDENT DOWN!',
        hitSfx: 'sfx_zeus_trident',
        clearSfx: 'sfx_zeus_trident',
        onClear: () => {
          end();
          zb(g, { beat: 'waveSank', w });
          if (!f.alive) return;
          // the trident flies back into Zeus
          zb(g, { beat: 'tridentBack', w, f, ms: 380 });
          const st = { t: 0 };
          g.clock.tween({
            targets: st,
            t: 1,
            duration: 380,
            ease: 'Quad.In',
            onComplete: () => {
              if (!f.alive) return;
              zb(g, { beat: 'returned', f });
              g.combat.damageFoot(f, f.maxHp * 0.05);
              f.stun(h.stun(1.5));
              zb(g, { beat: 'returnedQuip', f });
            },
          });
        },
        onFail: () => {
          end();
          if (!g.inWave()) return;
          // the wave sweeps across the table, washing feet back up
          zb(g, { beat: 'sweep', w });
          const hit = new Set<Foot>();
          const st = { u: 0 };
          g.clock.tween({
            targets: st,
            u: 1,
            duration: 1100,
            ease: 'Sine.InOut',
            onUpdate: () => {
              const wx = x - side * st.u * (W - 300);
              zb(g, { beat: 'waveAt', w, wx });
              for (const o of g.feet) {
                if (!o.alive || o.isBossLike || hit.has(o) || Math.abs(o.x - wx) > 160) continue;
                hit.add(o);
                o.knock(520);
              }
            },
            onComplete: () => zb(g, { beat: 'swept', w }),
          });
          const near = [...g.alivePizzas()].sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x)).slice(0, 2);
          near.forEach((p, i) => g.clock.after(250 + i * 260, () => !p.dead && hitSoft(g, p, 1, 'SOAKED!', '#7fe0ff')));
        },
      });
      zb(g, { beat: 'tridentUp', w });
      const forget = bin.add(() => {
        w.live = false;
        zb(g, { beat: 'waveGone', w });
        prop.destroy();
      });
      gift = forget;
    });
  };

  // ——— Ares's war helmet ———
  const ares = (f: Foot, g: G) => {
    const h = heat(g);
    const side: 1 | -1 = f.x < W / 2 ? 1 : -1;
    zb(g, { beat: 'olympian', who: 'ares', side });
    g.clock.after(800, () => {
      if (!f.alive || !g.inWave()) return;
      const x = clamp(f.x + side * 520, 260, W - 260);
      const y = SAFE_TOP + 230;
      const sec = h.windup(6.5);
      const hm: Helm = { x, y, sec, t0: g.clock.now, live: true };
      zb(g, { beat: 'helm', h: hm });
      g.hurry(1.3, sec);
      const end = () => {
        hm.live = false;
        zb(g, { beat: 'helmGone', h: hm });
        forget();
      };
      const prop = hitProp(g, {
        key: 'p_nz_helm',
        x,
        y,
        scale: 0.6,
        hits: h.hits(5),
        r: 100,
        sec,
        badgeDy: -110,
        label: 'SILENCED!',
        hitSfx: 'sfx_zeus_silence',
        clearSfx: 'sfx_zeus_silence',
        onClear: () => {
          end();
          g.hurryT = 0;
          for (const o of g.feet) if (o.alive && !o.isBossLike) o.stun(1.5);
          zb(g, { beat: 'silenced', h: hm });
        },
        onFail: () => {
          end();
          if (!g.inWave()) return;
          zb(g, { beat: 'warCry' });
          g.hurry(1.5, h.stun(6));
        },
      });
      zb(g, { beat: 'helmUp', h: hm, prop: prop.p });
      const forget = bin.add(() => {
        hm.live = false;
        zb(g, { beat: 'helmGone', h: hm });
        prop.destroy();
      });
      gift = forget;
    });
  };

  // ——— Hera's crown: untouchable until every peacock gem is broken ———
  const hera = (f: Foot, g: G) => {
    if (crowned) return;
    const h = heat(g);
    const side: 1 | -1 = f.x < W / 2 ? 1 : -1;
    zb(g, { beat: 'olympian', who: 'hera', side });
    g.clock.after(700, () => {
      if (!f.alive || !g.inWave() || crowned) return;
      shield(g, f, true);
      const crown: Crown = { ang: 0 };
      zb(g, { beat: 'crown', f, c: crown });
      const gems: Prop[] = [];
      const c = {
        gems,
        crown,
        end: (broken: boolean) => {
          if (crowned !== c) return;
          crowned = null;
          forget();
          for (const gm of gems) gm.destroy();
          shield(g, f, false);
          zb(g, { beat: 'crownEnd', c: crown });
          if (broken) {
            zb(g, { beat: 'crownBroke', c: crown });
            if (!f.alive) return;
            f.stun(h.stun(2.5));
            g.combat.damageFoot(f, f.maxHp * 0.04);
            zb(g, { beat: 'dethroned', f });
          } else zb(g, { beat: 'crownFaded', c: crown });
        },
      };
      crowned = c;
      const forget = bin.add(() => c.end(false));
      let left = 3;
      for (let i = 0; i < 3; i++) {
        const gm = hitProp(g, {
          key: 'p_nz_peacock',
          x: f.cx,
          y: f.cy,
          scale: 0.5,
          hits: h.hits(2),
          r: 70,
          badgeDy: -70,
          hitSfx: 'sfx_zeus_peacock',
          clearSfx: 'sfx_zeus_peacock',
          follow: () => {
            if (crowned !== c) return null;
            const t = crown.ang + (i / 3) * Math.PI * 2;
            return { x: clamp(f.x + Math.cos(t) * 260, 120, W - 120), y: Math.max(SAFE_TOP + 70, f.cy + Math.sin(t) * 110) };
          },
          onClear: () => {
            left--;
            if (left <= 0) c.end(true);
          },
        });
        gems.push(gm);
      }
    });
  };

  const special = (f: Foot, g: G, m: ZMove) => {
    if (m === 'poseidon') poseidon(f, g);
    else if (m === 'ares') ares(f, g);
    else if (m === 'hera') hera(f, g);
  };

  return {
    names,
    info,
    cards,
    upkeep(f, _dt, g) {
      start(() => {
        setPlan(g.bossPhases());
        bossMove(g, f, names[0], info[0]);
        enterArena(g, 'zeus');
        zb(g, { beat: 'arrive' });
        entrance(g, f, {
          sfx: 'sfx_zeus_enter',
          quip: 'KNEEL, SPARTAN.',
          color: '#9fd8ff',
          flash: [220, 236, 255],
          ring: 0x9fd8ff,
          delay: 500,
          onLanded: () => {
            strikeAt(g, f.x, f.y);
            g.clock.after(900, () => {
              ready = true;
              giftT.t = 3;
            });
          },
        });
      });
    },
    onPhase(f, _ph, g) {
      zb(g, { beat: 'thunder' });
      strikeAt(g, f.cx, f.cy);
      gift?.();
      gift = null;
      crowned?.end(false);
      giftT.t = 2.5;
    },
    update(f, dt, g) {
      if (!ready) return;
      const h = heat(g);
      const m = moveOf(f);
      // storm clouds all fight long; twice as many under the crown or in King of the Sky
      const fast = m === 'sky' || !!crowned;
      cloudT.every = h.cooldown(fast ? 4.2 : 7.5);
      if (clouds < (fast ? 3 : 2) && cloudT.tick(dt)) {
        cloud(f, g);
        if (m === 'sky' && h.rank >= 3) g.clock.after(400, () => f.alive && g.inWave() && cloud(f, g));
      }
      boltT.every = h.cooldown(m === 'sky' ? 6 : 9);
      if (boltT.tick(dt)) hurl(f, g);
      if (m !== 'sky') {
        giftT.every = h.cooldown(m === 'hera' ? 18 : m === 'ares' ? 16 : 13);
        if (giftT.tick(dt)) special(f, g, m);
      }
      quipT -= dt;
      if (quipT <= 0) {
        // (the next one's due when the view says: a cosmetic draw, as it always was)
        const t: Taunt = { next: 12 };
        zb(g, { beat: 'taunt', f, t });
        quipT = t.next;
      }
    },
    onDeath(f, g) {
      bin.flush();
      crowned = null;
      // the king of the gods falls: lightning flickers out of him, marble shards and gold fly
      for (let i = 0; i < 6; i++) g.clock.after(i * 120, () => zb(g, { beat: 'deathBolt', f, at: { x: f.cx, y: f.cy } }));
      g.dramatic(1);
      zb(g, { beat: 'death', f });
    },
  };
};

export const ZEUS: Record<string, () => Brain<G>> = { zeus };
