// Wave events' looks: the pictures of the core's events (src/core/events.ts, where where each is, its smacks and its
// rewards are rules): the flyers and their shadows, the chest and its bar, the hero sightings streaking across the sky
// (the squirrels' conga line, the top hat's dropped card), Charybdis's whirlpool, and the Signal in the clouds (whose
// fade and drift run on Phaser's time, as they always have: the core reads them).

import Phaser from 'phaser';
import { W } from '../config';
import { aliasTweens } from '../core/clock';
import { CHARYBDIS, SIGHTING_PATH, type Chest, type EventsLook, type Flyer, type FlyerId, type Signal, type Whirlpool } from '../core/events';
import type { SightingId } from './heroGoals';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import type { Foot } from './Foot';

// (which events there are, their names and the roll: the core's, src/core/waveEvents.ts)
export { eventName, rollEvent, type EventId } from '../core/waveEvents';

const FLYER_LOOK: Record<FlyerId, { key: string; sfx: string }> = {
  balloon: { key: 'ev_balloon', sfx: 'sfx_pop' },
  drone: { key: 'ev_drone', sfx: 'sfx_drone' },
  moth: { key: 'ev_moth', sfx: 'sfx_boing' },
  seagull: { key: 'ev_seagull', sfx: 'sfx_seagull' },
};

interface Flyby {
  key: string;
  name: string;
  sfx: string;
  /** Extra frames: trail, notes, a dropped card, the conga line. */
  extra?: (a: Arena, img: Phaser.GameObjects.Image, k: number, dir: number) => void;
}

/** The hero sightings' looks (their flights: SIGHTING_PATH, src/core/events.ts). */
const FLYBY: Record<SightingId, Flyby> = {
  bird: { key: 's_bird', name: 'IS IT A BIRD?', sfx: 'sfx_hero_flyby' },
  comet: { key: 's_comet', name: 'A GREEN COMET!', sfx: 'sfx_hero_flyby', extra: (a, img) => crand() < 0.6 && a.fx.trail(img.x - 70 * Math.sign(img.scaleX), img.y, 0x7dff9a) },
  visor: { key: 's_visor', name: 'A VISOR GLINT!', sfx: 'sfx_hero_glint', extra: (_a, img, k) => img.setAlpha(0.55 + Math.abs(Math.sin(k * 40)) * 0.45) },
  cassette: { key: 's_cassette', name: 'A CASSETTE SHIP!', sfx: 'sfx_hero_flyby' },
  kid: { key: 's_kid', name: 'THE LIGHTNING KID!', sfx: 'sfx_hero_flyby', extra: (a, img) => crand() < 0.12 && a.fx.glint(img.x, img.y, 2) },
  saucer: { key: 's_saucer', name: 'A GREEN SAUCER!', sfx: 'sfx_hero_saucer', extra: (_a, img, k) => img.setAlpha(0.45 + 0.55 * Math.abs(Math.sin(k * 7))) },
  tophat: { key: 's_tophat', name: 'A TOP HAT?', sfx: 'sfx_hero_magic', extra: (a, img) => crand() < 0.05 && a.fx.glint(img.x, img.y + 30, 2) },
  squirrels: { key: 'h_squirrel', name: 'A SQUIRREL PARADE!', sfx: 'sfx_hero_squeak' },
};

/** A flyer's pictures: itself, its shadow (the flyers'), the conga line (the squirrels'). */
interface FlyerPic {
  img: Phaser.GameObjects.Image;
  sh: Phaser.GameObjects.Image | null;
  followers: { img: Phaser.GameObjects.Image; lag: number }[];
}

/** The events' looks on the scene. */
export function eventsLook(a: Arena): EventsLook<Foot> {
  const flyers = new Map<Flyer, FlyerPic>();
  const chests = new Map<Chest, { img: Phaser.GameObjects.Image; bar: Phaser.GameObjects.Graphics }>();
  const pools = new Map<Whirlpool, { swirl: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; bar: Phaser.GameObjects.Graphics; full: { x: number; y: number } }>();
  const signals = new Map<Signal, Phaser.GameObjects.Image>();
  const drawBar = (c: Chest) => {
    const bar = chests.get(c)!.bar;
    bar.clear();
    if (c.done) return;
    bar.fillStyle(0x2a1810, 0.85).fillRoundedRect(c.x - 70, c.y - 100, 140, 18, 9);
    bar.fillStyle(0xffd23f, 1).fillRoundedRect(c.x - 66, c.y - 96, Math.max(8, 132 * (c.hits / c.need)), 10, 5);
  };
  const dropCard = (x: number, y: number) => {
    const c = a.sc.add.image(x, y + 30, a.sc.textures.exists('t_card') ? 't_card' : 'soft').setScale(0.35);
    a.fxLayer.add(c);
    a.sc.tweens.add({ targets: c, y: y + 420, angle: 540, alpha: 0, duration: 1600, ease: 'Sine.In', onComplete: () => c.destroy() });
  };
  return {
    flyerIn: (fl) => {
      const sc = a.sc;
      if (fl.id !== 'sighting') {
        const look = FLYER_LOOK[fl.id];
        const img = sc.add.image(fl.x0, fl.at.y, look.key).setFlipX(!fl.ltr && fl.id !== 'balloon');
        a.fxLayer.add(img);
        a.sfx(look.sfx, { volume: 0.6 });
        // its shadow on the table warns you it's coming
        const sh = sc.add.image(fl.x0, 740, 'shadow').setAlpha(0.25).setScale(0.6, 0.4);
        a.underLayer.add(sh);
        flyers.set(fl, { img, sh, followers: [] });
        return;
      }
      const hero = fl.hero!;
      const fb = FLYBY[hero];
      const key = sc.textures.exists(fb.key) ? fb.key : 'soft';
      const img = sc.add.image(fl.x0, fl.at.y, key).setScale(fl.ltr ? 0.9 : -0.9, 0.9);
      a.fxLayer.add(img);
      // the squirrels come as a conga line: four more follow the leader
      const followers =
        hero === 'squirrels'
          ? [1, 2, 3, 4].map((i) => {
              const f = sc.add.image(fl.x0, fl.at.y, key).setScale(fl.ltr ? 0.75 : -0.75, 0.75);
              a.fxLayer.add(f);
              return { img: f, lag: i * 0.035 };
            })
          : [];
      flyers.set(fl, { img, sh: null, followers });
      a.sfx(fb.sfx, { volume: 0.8 });
      a.quip(W / 2, 250, fb.name, '#fff6c0', 40);
    },
    flyerAt: (fl, k) => {
      const p = flyers.get(fl)!;
      p.img.setPosition(fl.at.x, fl.at.y);
      if (fl.id !== 'sighting') {
        p.sh!.x = fl.at.x;
        if (fl.id === 'drone') p.img.rotation = Math.sin(k * 30) * 0.05;
        return;
      }
      const hero = fl.hero!;
      FLYBY[hero].extra?.(a, p.img, k, fl.ltr ? 1 : -1);
      const fp = SIGHTING_PATH[hero];
      for (const f of p.followers) {
        const kk = Math.max(0, k - f.lag);
        f.img.x = fl.x0 + (fl.x1 - fl.x0) * kk;
        f.img.y = fp.y + fp.path(kk + 0.5);
      }
      if (hero === 'tophat' && !fl.done && Math.abs(k - 0.5) < 0.01) dropCard(fl.at.x, fl.at.y);
    },
    flyerHit: (fl) => {
      const { img } = flyers.get(fl)!;
      a.fx.impact(img.x, img.y, fl.hits >= fl.need);
      if (fl.id === 'sighting') {
        a.sfx('sfx_slap_3', { volume: 0.7, rate: 1.3 });
        img.setTintFill(0xffffff);
      } else {
        a.sfx('sfx_slap_3', { volume: 0.7, rate: 1.2 });
        img.setTint(0xffffff);
      }
      a.sc.time.delayedCall(60, () => img.clearTint());
    },
    flyerGone: (fl, caught) => {
      const p = flyers.get(fl)!;
      const all = [p.img, ...p.followers.map((f) => f.img)];
      if (fl.id !== 'sighting') {
        if (caught) {
          a.sc.tweens.add({ targets: p.img, y: fl.at.y - 400, alpha: 0, angle: 180, duration: 600, onComplete: () => p.img.destroy() });
          p.sh!.destroy();
        } else a.sc.tweens.add({ targets: [p.img, p.sh!], alpha: 0, duration: 300, onComplete: () => (p.img.destroy(), p.sh!.destroy()) });
        return;
      }
      if (caught) a.sc.tweens.add({ targets: all, y: -200, alpha: 0, duration: 600, ease: 'Back.In', onComplete: () => all.forEach((o) => o.destroy()) });
      else a.sc.tweens.add({ targets: all, alpha: 0, duration: 250, onComplete: () => all.forEach((o) => o.destroy()) });
    },
    flyerOver: (fl) => void flyers.delete(fl),
    chestIn: (c) => {
      const img = a.sc.add.image(c.x, -200, 'ev_chest').setScale(0.9);
      a.fxLayer.add(img);
      a.sc.tweens.add({
        targets: img,
        y: c.y,
        duration: 700,
        ease: 'Bounce.Out',
        onComplete: () => {
          a.sfx('sfx_stomp', { volume: 0.5, rate: 1.4 });
          a.shake(120, 0.004);
        },
      });
      // mimic tell: it wobbles
      if (c.mimic) a.sc.tweens.add({ targets: img, angle: { from: -3, to: 3 }, duration: 160, yoyo: true, repeat: -1, delay: 800 });
      const bar = a.sc.add.graphics();
      a.fxLayer.add(bar);
      chests.set(c, { img, bar });
      drawBar(c);
    },
    chestHit: (c) => {
      const { img } = chests.get(c)!;
      a.fx.impact(c.x + (crand() - 0.5) * 60, c.y - 20, false);
      a.sfx('sfx_slap_2', { volume: 0.6, rate: 0.9 });
      a.sc.tweens.add({ targets: img, scaleY: { from: 0.8, to: 0.9 }, duration: 120 });
      drawBar(c);
    },
    chestGone: (c, how) => {
      const { img, bar } = chests.get(c)!;
      chests.delete(c);
      bar.destroy();
      if (how === 'beaten') {
        img.setTexture('ev_mimic');
        a.sc.tweens.add({ targets: img, alpha: 0, y: c.y - 120, duration: 500, delay: 300, onComplete: () => img.destroy() });
      } else if (how === 'opened') {
        img.setTexture('ev_chest_open');
        a.sfx('sfx_chest');
        a.sc.tweens.add({ targets: img, alpha: 0, duration: 500, delay: 700, onComplete: () => img.destroy() });
      } else if (how === 'mimic') {
        img.setTexture('ev_mimic');
        a.sc.tweens.add({ targets: img, alpha: 0, duration: 300, onComplete: () => img.destroy() });
      } else if (how === 'slunk') a.sc.tweens.add({ targets: img, alpha: 0, duration: 300, onComplete: () => img.destroy() });
      else a.sc.tweens.add({ targets: img, alpha: 0, duration: 500, onComplete: () => img.destroy() });
    },
    charybdisIn: (w) => {
      const CH = CHARYBDIS;
      const swirl = a.sc.add.image(CH.x, CH.y, 'ev_charybdis').setScale(0, 0).setAlpha(0.95);
      const glow = a.sc.add.image(CH.x, CH.y, 'glow').setTint(0x3fb8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(4, 1.6).setAlpha(0);
      a.underLayer.add([glow, swirl]);
      const full = { x: (CH.rx * 2) / 360, y: (CH.ry * 2) / 360 };
      a.sc.tweens.add({ targets: swirl, scaleX: full.x, scaleY: full.y, duration: 700, ease: 'Back.Out' });
      a.sc.tweens.add({ targets: glow, alpha: 0.5, duration: 700 });
      a.quip(CH.x, CH.y - 200, 'CHARYBDIS!', '#8fe8ff', 56);
      a.sfx('sfx_whirlpool');
      a.shake(400, 0.004);
      const bar = a.sc.add.graphics();
      a.fxLayer.add(bar);
      pools.set(w, { swirl, glow, bar, full });
    },
    charybdisTick: (w, dt, pull, feet) => {
      const CH = CHARYBDIS;
      const { swirl, bar } = pools.get(w)!;
      swirl.rotation += dt * (2.2 + w.hits * 0.5);
      // the feet lean into the pull
      for (const f of feet) {
        if (!f.alive || f.isBossLike || f.y < 0) continue;
        f.root.angle = Phaser.Math.Clamp((CH.x - f.x) / 40, -10, 10) * pull;
      }
      bar.clear();
      bar.fillStyle(0x2a1810, 0.85).fillRoundedRect(CH.x - 90, CH.y + CH.ry + 14, 180, 20, 10);
      bar.fillStyle(0x8fe8ff, 1).fillRoundedRect(CH.x - 86, CH.y + CH.ry + 18, Math.max(10, 172 * (1 - w.t / CH.sec)), 12, 6);
    },
    charybdisHit: (w) => {
      const CH = CHARYBDIS;
      const { swirl, full } = pools.get(w)!;
      a.fx.impact(CH.x + (crand() - 0.5) * 120, CH.y, w.hits >= CH.hits);
      a.sfx('sfx_slap_2', { volume: 0.6, rate: 0.8 });
      a.sc.tweens.add({ targets: swirl, scaleX: full.x * 0.86, scaleY: full.y * 0.86, duration: 80, yoyo: true });
    },
    charybdisGone: (w, feet) => {
      const { swirl, glow, bar } = pools.get(w)!;
      pools.delete(w);
      bar.destroy();
      for (const f of feet) if (f.alive && !f.isBossLike) a.sc.tweens.add({ targets: f.root, angle: 0, duration: 250 });
      a.sc.tweens.add({ targets: swirl, scaleX: 0, scaleY: 0, rotation: swirl.rotation + 6, duration: 600, ease: 'Back.In', onComplete: () => swirl.destroy() });
      a.sc.tweens.add({ targets: glow, alpha: 0, duration: 600, onComplete: () => glow.destroy() });
      a.sfx('sfx_gulp');
    },
    signalIn: (s) => {
      const sc = a.sc;
      const { x, y } = s.at;
      const img = sc.add.image(x, y, sc.textures.exists('s_signal') ? 's_signal' : 'soft').setAlpha(0).setScale(0.7);
      // behind the feet, in the sky
      a.underLayer.add(img);
      signals.set(s, img);
      // (where it is and how strongly it shows: state the smack reads; the picture follows it. Its fade and drift run
      // on Phaser's time still, as they always have)
      const at = s.at;
      aliasTweens(img, at);
      sc.tweens.add({
        targets: at,
        alpha: 0.75,
        duration: 900,
        yoyo: true,
        hold: 4200,
        onUpdate: () => img.active && img.setAlpha(at.alpha),
        onComplete: () => {
          if (s.done) return;
          img.destroy();
          signals.delete(s);
        },
      });
      sc.tweens.add({ targets: at, x: x + 40, duration: 6000, onUpdate: () => img.active && (img.x = at.x) });
    },
    reset: () => {
      flyers.clear();
      chests.clear();
      pools.clear();
      signals.clear();
    },
    signalFound: (s) => {
      const img = signals.get(s)!;
      signals.delete(s);
      a.sfx('sfx_hero_secret');
      a.quip(img.x, img.y + 90, 'THE SIGNAL!', '#ffd23f', 44);
      a.fx.glint(img.x, img.y, 12);
      a.sc.tweens.add({ targets: img, alpha: 0, scale: 1, duration: 500, onComplete: () => img.destroy() });
    },
  };
}
