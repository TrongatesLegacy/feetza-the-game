// The choreography of the rest of Act 8's fights (src/core/bosses/act8.ts): Fenrir's Paw, Thrym the Frost King and
// Surtr, played from their beats (Jörmungandr's is ./jormungandr.ts). Looks only: nothing here changes the state, apart
// from one hand-over the fight reads back as it always did (Fenrir's fallen links drop onto the table on a Phaser
// tween of their state) and the scene's own note that the "PEEL SLAM READY!" toast has nothing left to say once the
// sword's caption says it (`slamHinted`, a screen's flag). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { type Act8Beat, type Burn, type Chain, type FenrirBeat, type Fuse, type Slot, type Spread, type SurtrBeat, SWORD_X, SWORD_Y, type Sword, type ThrymBeat, type Wall } from '../../../core/bosses/act8';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { markImage, propImage } from './kit';

/** Scene internals the sword's caption reaches for (the Arena has no call for it). */
interface SceneBits {
  /** the one-time "PEEL SLAM READY!" toast has been shown */
  slamHinted: boolean;
}
const bits = (v: Arena) => v as unknown as SceneBits;

/** Pieces fly off and tumble (a death that lands): ice shards, embers, scales. */
function shatter(v: Arena, x: number, y: number, key: string, n: number, look: { scale?: number; tint?: number; spread?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const img = v.sc.add.image(x, y, key).setScale((look.scale ?? 0.45) * (0.5 + crand() * 0.7)).setAngle(crand() * 360);
    if (look.tint !== undefined) img.setTint(look.tint);
    v.fxLayer.add(img);
    const vx = (crand() - 0.5) * (look.spread ?? 1300);
    const vy = -300 - crand() * 700;
    const spin = (crand() - 0.5) * 900;
    const st = { t: 0 };
    v.sc.tweens.add({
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

choreo<Act8Beat<Pizza>>('act8', {
  hanging: ({ p }, v) => v.quip(p.x, p.surfaceY - 150, 'HANGING ON!', '#ffd23f', 34),
});

// ——— 29. FENRIR'S PAW ———

const CHAIN_W = 72;

interface ChainPic {
  chain: Phaser.GameObjects.TileSprite;
  shackle: Phaser.GameObjects.Image;
  pips: Phaser.GameObjects.Graphics;
}
const chains = new WeakMap<Chain<Pizza>, ChainPic>();

choreo<FenrirBeat<Foot, Pizza>>('fenrir', {
  bound: ({ ch, f, ankleY: y }, v) => {
    const x = f.x;
    const chain = v.sc.add.tileSprite(x, y, CHAIN_W, 400, 'p_gleipnir').setOrigin(0.5, 1).setScale(0.85);
    const shackle = v.sc.add.image(x, y, 'p_shackle').setScale(0.75);
    const pips = v.sc.add.graphics();
    v.fxLayer.addAt([chain, shackle, pips], 0);
    v.quip(960, 300, 'THE WOLF IS BOUND… FOR NOW', '#d8d0f0', 40);
    v.sfx('sfx_fenrir_howl');
    v.shake(500, 0.006);
    v.flash(300, 200, 200, 255);
    chains.set(ch, { chain, shackle, pips });
  },
  chainTick: ({ ch, f }) => {
    const pic = chains.get(ch);
    if (pic) {
      const { chain, shackle, pips } = pic;
      const ax = f.x;
      const ay = f.y - f.meta.footHeight * f.scale + 20;
      shackle.setPosition(ax, ay).setVisible(!ch.loose);
      const dx = ch.anchorX - ax;
      const dy = -60 - ay;
      const len = Math.hypot(dx, dy);
      chain.setVisible(!ch.loose).setPosition(ax, ay).setRotation(Math.atan2(dy, dx) + Math.PI / 2);
      chain.setSize(CHAIN_W, len / chain.scaleY);
      // strain shows as red heat creeping into the chain, and it shivers near breaking
      const k = ch.k;
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(new Phaser.Display.Color(255, 255, 255), new Phaser.Display.Color(255, 80, 60), 100, k * 100);
      chain.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      chain.x += k > 0.6 ? (crand() - 0.5) * 6 * k : 0;
      // three pips by the shackle: the chain's breaks so far
      pips.clear();
      if (!ch.loose)
        for (let i = 0; i < 3; i++) {
          const px = ax - 50 + i * 50;
          const py = ay + 62;
          pips.fillStyle(0x2a1810, 0.9).fillCircle(px, py, 17);
          pips.fillStyle(i < ch.breaks ? 0xff5a3c : 0xd8d0f0, 1).fillCircle(px, py, 12);
        }
    }
    // the pounce's marker follows its pizza
    const r = ch.race;
    const m = r?.mark && !r.mark.m.gone ? markImage(r.mark.m) : undefined;
    if (r && m) m.setPosition(r.p.x, r.p.surfaceY - 30);
  },
  chainGone: ({ ch }) => {
    const pic = chains.get(ch);
    if (!pic) return;
    chains.delete(ch);
    pic.chain.destroy();
    pic.shackle.destroy();
    pic.pips.destroy();
  },
  strain: (_e, v) => v.sfx('sfx_fenrir_strain', { throttle: 90 }),
  strained: ({ ch, f, breaks, ankleY }, v) => {
    v.sfx('sfx_fenrir_snap');
    v.quip(f.x, Math.max(280, f.cy - 170), `GLEIPNIR STRAINS! ${breaks}/3`, '#ff8a6a', 40);
    v.shake(200, 0.006);
    const chain = chains.get(ch)?.chain;
    if (chain) shatter(v, chain.x, ankleY - 80, 'p_chainlink', 2, { scale: 0.3 });
  },
  loose: ({ f, ankleY }, v) => {
    v.banner('FENRIR IS LOOSE!', 'Smack the fallen links to bind it again', 'phase');
    v.sfx('sfx_fenrir_snap');
    v.sfx('sfx_fenrir_howl');
    v.shake(600, 0.01);
    v.flash(240, 255, 120, 90);
    shatter(v, f.x, ankleY, 'p_chainlink', 6, { scale: 0.35 });
  },
  linkFall: ({ l }, v) => {
    // (the link's hit spot follows this, as it always did: a Phaser tween of its state)
    v.sc.tweens.add({ targets: l, y: l.restY, duration: 650, delay: 120 * l.i, ease: 'Bounce.Out' });
  },
  rebound: ({ f }, v) => {
    v.sfx('sfx_fenrir_bind');
    v.banner('BOUND AGAIN!', 'It’s stunned: hit it now', 'clear');
    v.fx.ring(f.cx, f.cy, 0xd8d0f0, 2, 0.6);
    v.flash(200, 220, 210, 255);
  },
  crouch: ({ f, p }, v) => {
    v.quip(p.x, Math.max(280, f.cy - 150), 'POUNCE…', '#d8d0f0', 34);
    v.sfx('sfx_fenrir_claw', { volume: 0.5, rate: 0.8 });
    v.sc.tweens.add({ targets: f.root, scaleY: f.root.scaleY * 0.86, duration: 220, yoyo: true });
  },
  knockedOff: ({ f }, v) => v.quip(f.x, Math.max(280, f.cy - 140), 'KNOCKED OFF!', '#7dff9a', 38),
  pounced: ({ p }, v) => {
    v.sfx('sfx_fenrir_pounce');
    v.shake(240, 0.008);
    v.fx.puff(p.x, p.surfaceY, 10);
  },
  clawed: (_e, v) => v.sfx('sfx_fenrir_claw'),
  died: ({ f }, v) => {
    v.sfx('sfx_fenrir_death');
    shatter(v, f.cx, f.cy, 'p_chainlink', 8, { scale: 0.4 });
    v.fx.ring(f.cx, f.cy, 0xd8d0f0, 2.4, 0.6);
  },
});

// ——— 30. THRYM THE FROST KING ———

const BLOCK_Y = 1000;

/** Each slot's crack (or, once sealed, its wall's block); each wall's block. */
const cracks = new WeakMap<Slot, Phaser.GameObjects.Image>();
const walls = new WeakMap<Wall, Phaser.GameObjects.Image>();
const spreads = new WeakMap<Spread<Pizza>, Phaser.GameObjects.Graphics>();

const dropCrack = (s: Slot) => {
  cracks.get(s)?.destroy();
  cracks.delete(s);
};

choreo<ThrymBeat<Foot, Pizza>>('thrym', {
  enter: (_e, v) => {
    v.sfx('sfx_thrym_enter');
    v.flash(400, 190, 230, 255);
    v.shake(800, 0.01);
    for (const p of v.alivePizzas()) v.fx.frost(p.x, p.surfaceY - 30);
    v.quip(960, 330, 'KNEEL BEFORE THE FROST KING!', '#bfe8ff', 46);
  },
  healed: ({ f, n }, v) => v.fx.number(f.cx, f.cy - 120, n, 'heal'),
  frozen: ({ p, prop }, v) => {
    propImage(prop)?.setAlpha(0.92);
    v.quip(p.x, p.surfaceY - 190, 'FROZEN SOLID!', '#bfe8ff', 42);
    v.sfx('sfx_thrym_freeze');
    v.fx.frost(p.x, p.surfaceY - 20);
  },
  thawed: ({ p }, v) => {
    v.quip(p.x, p.surfaceY - 170, 'THAWED!', '#bfe8ff', 40);
    v.sfx('sfx_thrym_thaw');
    shatter(v, p.x, p.surfaceY, 'p_hail', 6, { scale: 0.3 });
  },
  stompFrost: ({ p }, v) => v.fx.ring(p.x, p.surfaceY - 10, 0xbfe8ff, 1.6, 0.45),
  frostRun: ({ s: slot }, v) => {
    // frost runs along the table edge to the slot, then the block grows
    const streak = v.sc.add.graphics();
    v.fxLayer.add(streak);
    const from = slot.side < 0 ? 60 : 1860;
    const st = { k: 0 };
    v.sc.tweens.add({
      targets: st,
      k: 1,
      duration: 450,
      onUpdate: () => {
        streak.clear();
        const x = from + (slot.x - from) * st.k;
        streak.lineStyle(14, 0x2a1810, 0.35).lineBetween(from, BLOCK_Y + 50, x, BLOCK_Y + 50);
        streak.lineStyle(8, 0xbfe8ff, 0.9).lineBetween(from, BLOCK_Y + 50, x, BLOCK_Y + 50);
      },
      onComplete: () => v.sc.tweens.add({ targets: streak, alpha: 0, duration: 300, onComplete: () => streak.destroy() }),
    });
  },
  blockUp: ({ s }, v) => {
    v.sfx('sfx_thrym_block', { throttle: 120 });
    v.fx.frost(s.x, BLOCK_Y - 30);
  },
  blockHit: ({ s }, v) => {
    if (cracks.has(s)) return;
    const crack = v.sc.add.image(s.x, BLOCK_Y, 'p_icecrack').setScale(0.82);
    v.fxLayer.add(crack);
    cracks.set(s, crack);
  },
  blockSmashed: ({ s }, v) => {
    dropCrack(s);
    shatter(v, s.x, BLOCK_Y, 'p_hail', 5, { scale: 0.28 });
  },
  crackGone: ({ s }) => dropCrack(s),
  sealed: (_e, v) => {
    v.banner('THE FORTRESS IS SEALED!', 'Smash the keystone to break it', 'phase');
    v.sfx('sfx_thrym_close');
    v.shake(700, 0.012);
    v.flash(300, 190, 230, 255);
  },
  walled: ({ w }, v) => {
    const wall = v.sc.add.image(w.s.x, BLOCK_Y, 'p_iceblock').setScale(0.82);
    v.fxLayer.add(wall);
    walls.set(w, wall);
    dropCrack(w.s);
    cracks.set(w.s, wall);
  },
  wallGone: ({ w }) => walls.get(w)?.destroy(),
  slotCleared: ({ s }, v) => {
    if (cracks.has(s)) shatter(v, s.x, BLOCK_Y, 'p_hail', 4, { scale: 0.3 });
    dropCrack(s);
  },
  exposed: (_e, v) => {
    v.shake(500, 0.01);
    v.sfx('sfx_crit');
    v.quip(960, 420, 'THE KING IS EXPOSED!', '#7dff9a', 48);
  },
  hail: (_e, v) => v.sfx('sfx_thrym_hail'),
  iceHolds: ({ p }, v) => v.quip(p.x, p.surfaceY - 160, 'THE ICE HOLDS!', '#bfe8ff', 36),
  hailHit: (_e, v) => v.sfx('sfx_thrym_shatter', { volume: 0.7 }),
  spread: ({ sp }, v) => {
    v.quip(sp.to.x, sp.to.surfaceY - 200, 'THE ICE SPREADS…', '#bfe8ff', 34);
    v.sfx('sfx_thrym_spread');
    const line = v.sc.add.graphics();
    v.fxLayer.add(line);
    spreads.set(sp, line);
  },
  spreadAt: ({ sp }) => {
    const line = spreads.get(sp);
    if (!line) return;
    const { from, to } = sp;
    line.clear();
    const x = from.x + (to.x - from.x) * sp.st.k;
    line.lineStyle(12, 0xbfe8ff, 0.8).lineBetween(from.x, from.surfaceY + 30, x, to.surfaceY + 30);
  },
  spreadEnd: ({ sp }) => spreads.get(sp)?.destroy(),
  died: ({ f }, v) => {
    v.flash(500, 220, 245, 255);
    v.shake(900, 0.014);
    v.sfx('sfx_thrym_death');
    shatter(v, f.cx, f.cy, 'p_hail', 22, { scale: 0.5, spread: 1800 });
    shatter(v, f.cx, f.cy, 'p_iceblock', 6, { scale: 0.35, spread: 1400 });
    v.quip(960, 380, 'THE ICE MELTS!', '#bfe8ff', 56);
  },
});

// ——— 32. SURTR THE FIRE GIANT ———

const glows = new WeakMap<Burn, Phaser.GameObjects.Image>();
const fuses = new WeakMap<Fuse, Phaser.GameObjects.Graphics>();

interface SwordPic {
  img: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  rune: Phaser.GameObjects.Image;
  /** the sword's one caption: what to do, then NOW! (one place, so nothing piles up) */
  cap: Phaser.GameObjects.Container;
}
const swords = new WeakMap<Sword, SwordPic>();

/** Sets the sword's caption: a big line and an optional small one, popping in. */
function caption(v: Arena, cap: Phaser.GameObjects.Container, big: string, color: string, small = '', size = 56): void {
  const [bigT, smallT] = cap.list as Phaser.GameObjects.Text[];
  bigT.setText(big).setColor(color).setFontSize(size);
  smallT.setText(small).setY(size * 0.5 + 22);
  v.sc.tweens.killTweensOf(cap);
  cap.setScale(0.4).setAlpha(1);
  v.sc.tweens.add({ targets: cap, scale: 1, duration: 260, ease: 'Back.Out' });
}

choreo<SurtrBeat<Foot, Pizza>>('surtr', {
  enter: (_e, v) => {
    v.sfx('sfx_surtr_enter');
    v.flash(400, 255, 140, 40);
    v.shake(900, 0.012);
    for (let i = 0; i < 24; i++) v.sc.time.delayedCall(i * 40, () => v.fx.burn(crand() * 1920, 760 + crand() * 60));
    v.quip(960, 330, 'RAGNARÖK HAS COME!', '#ffb24a', 50);
  },
  died: ({ f }, v) => {
    v.flash(500, 255, 160, 60);
    v.shake(1000, 0.016);
    v.sfx('sfx_surtr_death');
    shatter(v, f.cx, f.cy, 'p_fireball', 16, { scale: 0.4, spread: 1800 });
    for (let i = 0; i < 30; i++) v.sc.time.delayedCall(i * 30, () => v.fx.puff(f.cx + (crand() - 0.5) * 300, f.cy + (crand() - 0.5) * 200, 2));
    v.quip(960, 380, 'THE FIRE GOES OUT!', '#ffd23f', 56);
  },
  roar: (_e, v) => v.sfx('sfx_surtr_roar'),
  embers: ({ p, m }, v) => {
    markImage(m)?.setTint(0xff7a1a);
    for (let i = 0; i < 6; i++) v.sc.time.delayedCall(i * 120, () => v.fx.burn(p.x + (crand() - 0.5) * 180, p.surfaceY - 10));
  },
  glow: ({ b, p }, v) => {
    const glow = v.sc.add.image(p.x, p.surfaceY, 'glow').setTint(0xff7a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4, 1.2).setAlpha(0.5);
    v.fxLayer.add(glow);
    v.sc.tweens.add({ targets: glow, alpha: 0.25, duration: 300, yoyo: true, repeat: -1 });
    glows.set(b, glow);
  },
  alight: ({ b, p }, v) => {
    if (b.prop) propImage(b.prop.p)?.setOrigin(0.5, 0.85);
    v.quip(p.x, p.surfaceY - 220, 'ALIGHT!', '#ffb24a', 48);
    v.sfx('sfx_surtr_ignite');
  },
  flameHit: ({ p }, v) => v.fx.puff(p.x + (crand() - 0.5) * 120, p.surfaceY - 40, 3),
  burnTick: ({ b, p, dt }, v) => {
    glows.get(b)?.setPosition(p.x, p.surfaceY);
    if (crand() < dt * 6) v.fx.burn(p.x + (crand() - 0.5) * p.radius * 1.4, p.surfaceY - 10);
  },
  burnHit: (_e, v) => v.sfx('sfx_fire', { volume: 0.7, throttle: 200 }),
  doused: ({ b, p, loud }, v) => {
    const glow = glows.get(b);
    if (glow) v.sc.tweens.add({ targets: glow, alpha: 0, duration: 300, onComplete: () => glow.destroy() });
    if (!loud) return;
    v.quip(p.x, p.surfaceY - 170, 'FLAMES OUT!', '#7dff9a', 40);
    v.sfx('sfx_surtr_douse');
    for (let i = 0; i < 6; i++) v.fx.puff(p.x + (crand() - 0.5) * 160, p.surfaceY - 20, 2);
  },
  fireball: (_e, v) => v.sfx('sfx_surtr_fireball'),
  scorched: (_e, v) => v.sfx('sfx_surtr_impact'),
  fuse: ({ fu, p }, v) => {
    const trail = v.sc.add.graphics();
    v.fxLayer.add(trail);
    fuses.set(fu, trail);
    v.quip(p.x, p.surfaceY - 200, 'THE BRIDGE BURNS!', '#ffb24a', 38);
    v.sfx('sfx_surtr_fuse');
  },
  fuseAt: ({ fu }, v) => {
    const trail = fuses.get(fu);
    if (!trail) return;
    const { fromX, y, st } = fu;
    trail.clear();
    trail.lineStyle(16, 0x2a1810, 0.3).lineBetween(fromX, y + 20, st.x, y + 20);
    trail.lineStyle(9, 0xff7a1a, 0.8).lineBetween(fromX, y + 20, st.x, y + 20);
    if (crand() < 0.5) v.fx.burn(st.x + (crand() - 0.5) * 40, y);
  },
  fuseEnd: ({ fu, ms }, v) => {
    const trail = fuses.get(fu);
    if (trail) v.sc.tweens.add({ targets: trail, alpha: 0, duration: ms, onComplete: () => trail.destroy() });
  },
  fuseGone: ({ fu }) => fuses.get(fu)?.destroy(),
  swordUp: ({ s, pressable, how }, v) => {
    // the sword rises up through the target circle, so the flash and the ring are one tell
    const img = v.sc.add.image(SWORD_X, SWORD_Y + 260, 'p_sword').setOrigin(0.5, 0.85).setScale(0.52).setAngle(0).setAlpha(0);
    v.fxLayer.add(img);
    v.sc.tweens.add({ targets: img, alpha: 1, y: SWORD_Y, duration: 700, ease: 'Back.Out' });
    const ring = v.sc.add.graphics();
    v.fxLayer.add(ring);
    const rune = v.sc.add.image(SWORD_X, SWORD_Y - 190, 'p_rune').setScale(0.6).setAlpha(0.35);
    v.fxLayer.add(rune);
    // the caption sits under the boss bar, above the ring: everything else stays clear of the middle
    const style = { fontFamily: 'Lilita One, Fredoka, sans-serif', color: '#fff6e2', stroke: '#2a1810', align: 'center' };
    const cap = v.sc.add.container(SWORD_X, 268, [
      v.sc.add.text(0, 0, '', { ...style, fontSize: '56px', strokeThickness: 12 }).setOrigin(0.5),
      v.sc.add.text(0, 50, '', { ...style, fontSize: '30px', strokeThickness: 8 }).setOrigin(0.5),
    ]);
    v.fxLayer.add(cap);
    swords.set(s, { img, ring, rune, cap });
    v.sfx('sfx_surtr_raise');
    // the caption says what the meter's for, so the one-time "PEEL SLAM READY!" toast would only pile on
    if (pressable) bits(v).slamHinted = true;
    caption(v, cap, 'THE SWORD RISES!', '#ffb24a', how);
    rune.setVisible(!pressable);
  },
  raising: ({ s, k }, v) => {
    const pic = swords.get(s);
    if (!pic) return;
    const cx = SWORD_X;
    const cy = SWORD_Y - 190;
    // a ring closes on the target circle: when it lands, the sword flashes and the window opens
    // (starts small enough to stay under the boss bar and the caption)
    const r = 110 + 150 * (1 - k);
    pic.ring.clear();
    pic.ring.lineStyle(14, 0x2a1810, 0.5).strokeCircle(cx, cy, 110);
    pic.ring.lineStyle(8, 0xffd23f, 0.9).strokeCircle(cx, cy, 110);
    pic.ring.lineStyle(10, 0x2a1810, 0.5).strokeCircle(cx, cy, r);
    pic.ring.lineStyle(6, 0xff7a1a, 1).strokeCircle(cx, cy, r);
    pic.img.setAngle(Math.sin(v.now() * 30) * 1.5 * k);
  },
  tooEarly: ({ s }, v) => {
    const pic = swords.get(s);
    if (pic) caption(v, pic.cap, 'TOO EARLY!', '#ff8a6a', 'THE METER’S SPENT: BRACE FOR THE SWEEP');
  },
  window: ({ s }, v) => {
    v.sfx('sfx_surtr_window');
    v.flash(140, 255, 255, 230);
    const pic = swords.get(s);
    if (!pic) return;
    pic.img.setTintFill(0xffffff).setAngle(0);
    if (!s.early) caption(v, pic.cap, 'NOW!', '#ffffff', '', 84);
  },
  windowOpen: ({ s }, v) => {
    const pic = swords.get(s);
    if (!pic) return;
    const cx = SWORD_X;
    const cy = SWORD_Y - 190;
    pic.ring.clear();
    pic.ring.fillStyle(0x7dff9a, 0.25).fillCircle(cx, cy, 110);
    pic.ring.lineStyle(14, 0x2a1810, 0.5).strokeCircle(cx, cy, 110);
    pic.ring.lineStyle(10, 0x7dff9a, 1).strokeCircle(cx, cy, 110);
    pic.rune.setAlpha(1).setScale(0.6 + Math.sin(v.now() * 20) * 0.04);
  },
  parried: (_e, v) => {
    v.sfx('sfx_surtr_parry');
    v.banner('PARRIED!', 'The sword shatters', 'clear');
    v.flash(300, 255, 255, 255);
    v.shake(700, 0.014);
  },
  swordShatter: ({ s }, v) => {
    const img = swords.get(s)?.img;
    if (img) shatter(v, img.x, img.y - 200, 'p_fireball', 10, { scale: 0.35 });
  },
  swordGone: ({ s }, v) => {
    const pic = swords.get(s);
    if (!pic) return;
    swords.delete(s);
    const { img, rune, cap, ring } = pic;
    v.sc.tweens.add({
      targets: [img, rune, cap],
      alpha: 0,
      duration: 300,
      onComplete: () => {
        img.destroy();
        rune.destroy();
        cap.destroy();
      },
    });
    ring.destroy();
  },
  sweep: (_e, v) => {
    const arc = v.sc.add.image(-500, 820, 'p_swordarc').setScale(1.4, 1.1).setAlpha(0.95);
    v.fxLayer.add(arc);
    v.sc.tweens.add({ targets: arc, x: 2400, duration: 650, ease: 'Sine.InOut', onComplete: () => arc.destroy() });
    v.sfx('sfx_surtr_sweep');
    v.flash(300, 255, 120, 40);
    v.shake(700, 0.016);
    v.rumble(1, 500);
  },
});
