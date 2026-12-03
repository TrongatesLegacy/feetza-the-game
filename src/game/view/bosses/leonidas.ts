// The choreography of King Leonidas's nemesis fights (src/core/bosses/leonidas.ts): the Immortal Brute and Xerxes,
// played from their beats. Looks only: nothing here changes the state, apart from one hand-over the fight reads back as
// it always did (the war rhino jolts on a Phaser tween of its place) and the boasts' timing and words (a cosmetic draw,
// as they always were: `Taunt`). Cosmetic randomness is crand.
//
// Their arenas, the Goat Path (src/content/art/scene-immortalbrute.ts) and the God-King's Pavilion (scene-xerxes.ts),
// listen to these beats too (`BossViews.on`): the war horn, the whirl and the feeding; the volleys, the rhino, the
// elephants and the bribes.

import Phaser from 'phaser';
import type { BruteBeat, Dark, Hook, Rhino, Whirl, XerxesBeat } from '../../../core/bosses/leonidas';
import { SAFE_TOP } from '../../../core/bosses/nzkit';
import { clockOf } from '../../../core/clock';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { propImage } from './kit';
import { scatter, shatter, timerRing } from './nzkit';

/** A glowing column down a pizza's lane (a charge's tell). Returns its remover. */
function laneColumn(v: Arena, p: Pizza, y0: number, color: number): () => void {
  const col = v.sc.add.graphics();
  v.underLayer.add(col);
  col.fillStyle(color, 0.14).fillRoundedRect(p.x - 70, y0, 140, p.surfaceY - y0, 30);
  col.lineStyle(5, color, 0.6).strokeRoundedRect(p.x - 70, y0, 140, p.surfaceY - y0, 30);
  v.sc.tweens.add({ targets: col, alpha: { from: 0.4, to: 1 }, duration: 200, yoyo: true, repeat: -1 });
  return () => col.destroy();
}

const quipY = (f: Foot, dy: number) => Math.max(SAFE_TOP + 40, f.cy - dy);

// ——— THE IMMORTAL BRUTE ———

interface WhirlPic {
  chain: Phaser.GameObjects.Graphics;
  spin?: Phaser.Tweens.Tween;
  draw?: Phaser.Time.TimerEvent;
  ring?: () => void;
}
const whirls = new WeakMap<Whirl<Foot>, WhirlPic>();
const hooks = new WeakMap<Hook<Foot>, { chain: Phaser.GameObjects.Graphics; draw: Phaser.Time.TimerEvent; ring: () => void }>();

choreo<BruteBeat<Foot>>('immortalbrute', {
  horn: (_e, v) => v.sfx('sfx_immortalbrute_horde'),
  marches: ({ f }, v) => v.quip(f.x, quipY(f, 180), 'THE HORDE MARCHES!', '#e8e4dc', 44),
  whirl: (_e, v) => v.sfx('sfx_immortalbrute_whirl'),
  whirlUp: ({ w }, v) => {
    v.quip(w.x, w.y - 140, 'WHIRL!', '#c9c4bc', 40);
    const chain = v.sc.add.graphics();
    v.fxLayer.add(chain);
    whirls.set(w, { chain });
  },
  blade: ({ w, prop }, v) => {
    const pic = whirls.get(w);
    const img = propImage(prop);
    if (!pic || !img) return;
    const { f } = w;
    pic.spin = v.sc.tweens.add({ targets: img, angle: 360, duration: 420, repeat: -1 });
    pic.draw = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        pic.chain.clear();
        if (!w.live || !f.alive) return;
        for (const [wd, c] of [
          [12, 0x2a1810],
          [6, 0x9aa3ad],
        ] as const) {
          pic.chain.lineStyle(wd, c, 1);
          pic.chain.lineBetween(f.x, f.cy, img.x, img.y);
        }
      },
    });
    pic.ring = timerRing(v, () => (w.live ? { x: w.x, y: w.y } : null), 120, 0xc9c4bc, () => 1 - (v.now() - w.t0) / w.sec);
  },
  whirlEnd: ({ w }) => {
    const pic = whirls.get(w);
    if (!pic) return;
    pic.spin?.stop();
    pic.draw?.remove();
    pic.chain.destroy();
    pic.ring?.();
  },
  snagged: ({ f }, v) => v.quip(f.x, quipY(f, 170), 'CHAIN SNAGGED!', '#7dff9a', 44),
  cleave: ({ x, y }, v) => {
    v.sfx('sfx_immortalbrute_slam');
    v.shake(420, 0.014);
    v.fx.explosion(x, y, 160);
  },
  feed: (_e, v) => v.sfx('sfx_immortalbrute_roar', { rate: 0.8 }),
  hook: ({ h }, v) => {
    const { f, victim, sec, t0 } = h;
    v.quip(f.x, quipY(f, 180), 'FEED ME!', '#ff6a5a', 42);
    v.quip(victim.x, quipY(victim, 150), 'SMACK IT!', '#ffd23f', 32);
    const chain = v.sc.add.graphics();
    v.fxLayer.add(chain);
    const draw = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        chain.clear();
        if (!victim.alive || !f.alive) return;
        // the chain pulls taut: it shakes more as time runs out
        const k = Math.min(1, (v.now() - t0) / sec);
        const j = (crand() - 0.5) * 8 * k;
        for (const [w, c] of [
          [12, 0x2a1810],
          [6, 0x9aa3ad],
        ] as const) {
          chain.lineStyle(w, c, 1);
          chain.lineBetween(f.x, f.cy, victim.x + j, victim.cy + j);
        }
        chain.fillStyle(0xff3a2a, 0.35 + 0.3 * Math.sin(v.now() * 18)).fillCircle(victim.x, victim.cy, 46);
      },
    });
    const ring = timerRing(v, () => (victim.alive ? { x: victim.x, y: victim.cy } : null), 70, 0xff6a5a, () => 1 - (v.now() - t0) / sec);
    hooks.set(h, { chain, draw, ring });
  },
  unhook: ({ h }) => {
    const pic = hooks.get(h);
    if (!pic) return;
    pic.draw.remove();
    pic.chain.destroy();
    pic.ring();
  },
  gulp: ({ f, victim }, v) => {
    v.fx.puff(victim.x, victim.cy, 12);
    v.fx.ring(f.x, f.cy, 0x2a2630, 1.3, 0.6);
  },
  devoured: ({ f }, v) => {
    v.sfx('sfx_gulp', { volume: 1.1, rate: 0.7 });
    v.shake(200, 0.008);
    v.quip(f.x, quipY(f, 170), 'DEVOURED!', '#7dff9a', 44);
  },
  denied: ({ f }, v) => {
    v.quip(f.x, quipY(f, 170), 'DENIED! SHIELD DOWN!', '#ffd23f', 40);
    v.sfx('sfx_immortalbrute_roar');
    v.shake(260, 0.008);
  },
  rise: ({ f }, v) => {
    v.quip(f.x, quipY(f, 190), 'RISE!', '#e8e4dc', 36);
    v.sfx('sfx_immortalreturn', { volume: 0.8, throttle: 200 });
  },
  open: ({ f }, v) => v.quip(f.x, quipY(f, 180), 'HE’S OPEN!', '#7dff9a', 42),
  roar: (_e, v) => v.sfx('sfx_immortalbrute_roar'),
  death: ({ f }, v) => {
    shatter(v, f, { burst: 0xffb070, tint: 0xd8d0c8, sfx: 'sfx_immortalbrute_death', n: 9 });
    scatter(v, f.cx, f.cy, 'shard', 12, { scale: 0.8, tints: [0x9aa3ad, 0x3a3440, 0xe8e4dc] });
    v.quip(f.x, quipY(f, 170), 'THE HORDE… BREAKS…', '#e8e4dc', 42);
  },
});

// ——— XERXES ———

const darks = new WeakMap<Dark, Phaser.GameObjects.Rectangle>();
const rhinos = new WeakMap<Rhino<Pizza>, { unCol: () => void; ring?: () => void; img?: Phaser.GameObjects.Image }>();
const wards = new WeakMap<Foot, Phaser.GameObjects.Image>();

choreo<XerxesBeat<Foot, Pizza>>('xerxes', {
  arrows: ({ f }, v) => {
    v.sfx('sfx_xerxes_arrows');
    v.quip(f.x, quipY(f, 190), 'MY ARROWS WILL BLOT OUT THE SUN!', '#ffd23f', 36);
  },
  dark: ({ d }, v) => {
    const dark = v.sc.add.rectangle(960, 540, 1920, 1080, 0x0a0610, 0).setDepth(-1);
    v.underLayer.addAt(dark, 0);
    v.sc.tweens.add({ targets: dark, fillAlpha: 0.45, duration: 500, yoyo: true, hold: 4200, onComplete: () => dark.destroy() });
    darks.set(d, dark);
  },
  darkGone: ({ d }) => {
    darks.get(d)?.destroy();
  },
  rhino: ({ r }, v) => {
    v.sfx('sfx_xerxes_rhino');
    rhinos.set(r, { unCol: laneColumn(v, r.p, r.y, 0xff5a3a) });
  },
  rhinoUp: ({ r, prop }, v) => {
    // (its jolt moves where it's hit: on Phaser's time, as it always was)
    v.sc.tweens.add({ targets: prop.at, y: r.y + 10, duration: 140, yoyo: true, repeat: -1 });
    const img = propImage(prop);
    if (img) v.sc.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 140, yoyo: true, repeat: -1 });
    const pic = rhinos.get(r);
    if (pic) pic.ring = timerRing(v, () => (r.live ? { x: r.x, y: r.y } : null), 130, 0xff5a3a, () => 1 - (v.now() - r.t0) / r.sec);
  },
  rhinoEnd: ({ r }) => {
    const pic = rhinos.get(r);
    if (!pic) return;
    pic.unCol();
    pic.ring?.();
  },
  turned: ({ r }, v) => {
    const img = v.sc.add.image(r.x, r.y, 'p_lx_rhino').setScale(0.6);
    v.fxLayer.add(img);
    v.sc.tweens.add({ targets: img, y: -200, scale: 0.3, angle: 180, duration: 500, ease: 'Quad.In', onComplete: () => img.destroy() });
  },
  charge: (_e, v) => v.sfx('sfx_xerxes_charge'),
  chargeGo: ({ r, ms }, v) => {
    const img = v.sc.add.image(r.x, r.y, 'p_lx_rhino').setScale(0.6);
    v.fxLayer.add(img);
    v.shake(700, 0.016);
    v.rumble(1, 500);
    clockOf(v.sc).tween({ targets: img, y: r.p.surfaceY - 30, scale: 0.9, duration: ms, ease: 'Quad.In' });
    const pic = rhinos.get(r);
    if (pic) pic.img = img;
  },
  trampled: ({ r }, v) => v.fx.explosion(r.x, r.p.surfaceY - 30, 160),
  rhinoOff: ({ r }, v) => {
    const img = rhinos.get(r)?.img;
    if (img) v.sc.tweens.add({ targets: img, y: 1300, duration: 300, ease: 'Quad.In', onComplete: () => img.destroy() });
  },
  elephants: ({ f }, v) => {
    v.sfx('sfx_xerxes_elephants');
    v.quip(f.x, quipY(f, 190), 'BRING THE ELEPHANTS!', '#ffd23f', 40);
    v.sc.time.delayedCall(600, () => f.alive && v.sfx('sfx_xerxes_guard'));
  },
  wardUp: ({ f }, v) => {
    const ward = v.sc.add.image(f.x, f.cy, 'p_lx_ward').setScale(1.6).setAlpha(0.9);
    v.underLayer.add(ward);
    v.sc.tweens.add({ targets: ward, angle: 360, duration: 6000, repeat: -1 });
    wards.set(f, ward);
  },
  wardAt: ({ f }) => {
    wards.get(f)?.setPosition(f.x, f.cy);
  },
  wardDown: ({ f }, v) => {
    const w = wards.get(f);
    if (!w) return;
    wards.delete(f);
    v.sc.tweens.add({ targets: w, alpha: 0, scale: 2.2, duration: 300, onComplete: () => w.destroy() });
  },
  bribe: () => {},
  generous: ({ f }, v) => scatter(v, f.x, f.y - 60, 'confetti', 20, { scale: 1, tints: [0xffd23f, 0xc8102e, 0x7a1a3a] }),
  laugh: (_e, v) => v.sfx('sfx_xerxes_laugh'),
  taunt: ({ f, t }, v) => {
    t.next = 12 + crand() * 6;
    v.sfx('sfx_xerxes_laugh', { volume: 0.7 });
    const line = cpick(['KNEEL, AND YOU MAY KEEP YOUR PIZZA.', 'A GOD-KING DOES NOT BLEED.', 'I AM GENEROUS.'])!;
    v.quip(f.x, quipY(f, 190), line, '#ffd23f', 34);
    t.line = line;
  },
  death: ({ f }, v) => {
    wards.get(f)?.destroy();
    wards.delete(f);
    shatter(v, f, { burst: 0xffd23f, tint: 0xfff0d0, sfx: 'sfx_xerxes_death', n: 12 });
    scatter(v, f.cx, f.cy, 'confetti', 26, { scale: 1.2, tints: [0xffd23f, 0xc8102e, 0xe8b23a] });
    v.quip(f.x, quipY(f, 170), 'A GOD-KING… BLEEDS…', '#ffd23f', 46);
  },
});
