// The choreography of Batpeel's Gotham (src/core/bosses/gotham.ts): Bunion and the Jokester, played from their beats,
// with the act's comic print (speech bubbles and impact words: src/game/view/acts/act7.ts). Looks only: nothing here changes
// the state, apart from the hand-overs the fights read back as they always did (Bunion's picture's scale for his vials:
// `Rig`; a gift's bob and the wind-up teeth's walk, Phaser tweens of their places) and the boasts' timing (a cosmetic
// draw, as it always was: `Taunt`). Cosmetic randomness is crand.
//
// Their arenas, the Pit (src/content/art/scene-bunion.ts) and the Ha-Ha Funhouse (scene-jokester.ts), listen to these
// beats too (`BossViews.on`).

import Phaser from 'phaser';
import { TABLE_Y, W } from '../../../config';
import { FLOWER } from '../../../content/art/gotham';
import { auraFor } from '../../../core/bosses/brain';
import type { Box, BunionBeat, Gift, JackBox, JokesterBeat, Strain, Surge, Teeth, Vial } from '../../../core/bosses/gotham';
import { aliasTweens } from '../../../core/clock';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import { bubble, impactWord } from '../acts/act7';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { propImage } from './kit';
import { scatter } from './nzkit';

// ——— BUNION ———

const vialPics = new WeakMap<Vial, { glass: Phaser.GameObjects.Image; liquid: Phaser.GameObjects.Rectangle }>();
const surges = new WeakMap<Surge, { sx: number; sy: number }>();
const strains = new WeakMap<Strain<Pizza>, { bar: Phaser.GameObjects.Graphics; crack: Phaser.GameObjects.Image }>();

choreo<BunionBeat<Foot, Pizza>>('bunion', {
  landed: ({ f }, v) => {
    v.sfx('sfx_bunion_enter');
    v.shake(600, 0.016);
    v.rumble(1, 420);
    v.flash(160, 200, 255, 180);
    v.fx.ring(f.cx, f.cy + 60, 0x7dff6a, 2.2, 0.35);
    v.fx.puff(f.x, f.y, 20);
    impactWord(v, f.x, f.cy - 60, 1.8, 'CRUNCH!');
    const sx = f.root.scaleX;
    const sy = f.root.scaleY;
    v.sc.tweens.add({ targets: f.root, scaleX: sx * 1.15, scaleY: sy * 0.82, duration: 120, yoyo: true, ease: 'Quad.Out' });
    v.sc.time.delayedCall(450, () => f.alive && bubble(v, 'NOBODY CARED WHO I WAS UNTIL I PUT ON THE BOOT.', f, 2600));
  },
  vials: ({ vs }, v) => {
    for (const vl of vs) {
      const glass = v.sc.add.image(0, 0, 'p_gt_glass');
      const liquid = v.sc.add.rectangle(0, 0, 10, 10, 0x5de83a, 0.92).setOrigin(0.5, 1);
      v.fxLayer.add([liquid, glass]);
      vialPics.set(vl, { glass, liquid });
    }
  },
  vialGone: ({ v: vl }) => {
    const pic = vialPics.get(vl);
    if (!pic) return;
    pic.glass.destroy();
    pic.liquid.destroy();
  },
  // (his picture as drawn, its squash and stretch included: the fight reads it back)
  rigAim: ({ f, rig }) => {
    rig.sx = f.root.scaleX;
    rig.sy = f.root.scaleY;
  },
  vialsAt: ({ vs, s }) => {
    for (const vl of vs) {
      const pic = vialPics.get(vl);
      if (!pic) continue;
      pic.glass.setPosition(vl.x, vl.y).setScale(s);
      pic.liquid.setPosition(vl.x, vl.y + 57 * s).setSize(46 * s, Math.max(0.5, 114 * s * vl.level));
    }
  },
  pump: ({ v: vl }, v) => {
    v.sfx('sfx_bunion_pump', { throttle: 200 });
    v.quip(vl.x, vl.y - 110, 'PUMPED!', '#7dff6a', 30);
  },
  pumped: () => {},
  drain: () => {},
  drained: ({ v: vl }, v) => {
    v.sfx('sfx_bunion_drain', { throttle: 120 });
    v.fx.puff(vl.x, vl.y, 10);
    for (let i = 0; i < 6; i++) {
      const d = v.sc.add.image(vl.x, vl.y, 'soft').setTint(0x7dff6a).setScale(0.12).setBlendMode(Phaser.BlendModes.ADD);
      v.fxLayer.add(d);
      v.sc.tweens.add({ targets: d, x: d.x + (crand() - 0.5) * 200, y: d.y + 120 + crand() * 120, alpha: 0, duration: 600, onComplete: () => d.destroy() });
    }
  },
  glug: ({ v: vl }, v) => impactWord(v, vl.x, vl.y - 80, 1.1, 'GLUG!'),
  winded: ({ f }, v) => v.quip(f.x, f.cy - 200, 'WINDED!', '#7dff9a', 40),
  surge: () => {},
  surging: ({ f, s }, v) => {
    v.sfx('sfx_bunion_surge');
    v.banner('VENOM SURGE!', 'Drain a vial to stop it', 'phase');
    bubble(v, 'THE OVEN RISES!', f, 1600);
    f.tint(0xa8ff90);
    v.flash(180, 120, 255, 90);
    v.shake(500, 0.008);
    const sx = f.root.scaleX;
    const sy = f.root.scaleY;
    v.sc.tweens.add({ targets: f.root, scaleX: sx * 1.12, scaleY: sy * 1.12, duration: 300, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
    surges.set(s, { sx, sy });
  },
  surgeEnd: ({ f, s }, v) => {
    f.tint(null);
    // (through the scene's tween manager, as it always was: it reaches his picture's own clock tweens too)
    v.sc.tweens.killTweensOf(f.root);
    const was = surges.get(s);
    if (was) f.root.setScale(was.sx, was.sy);
  },
  surgeStopped: ({ f }, v) => {
    v.quip(f.x, f.cy - 200, 'SURGE STOPPED!', '#7dff9a', 44);
    v.sfx('sfx_bunion_saved');
  },
  smash: ({ p }, v) => {
    v.sfx('sfx_bunion_smash');
    v.shake(300, 0.012);
    v.fx.ring(p.x, p.surfaceY, 0x7dff6a, 1.3, 0.35);
    impactWord(v, p.x, p.surfaceY - 200, 1.2, 'CRUNCH!');
  },
  spent: ({ f }, v) => v.quip(f.x, f.cy - 200, 'VENOM SPENT', '#c8ffb0', 36),
  break: () => {},
  grab: (_e, v) => v.sfx('sfx_bunion_grab'),
  breakBanner: ({ f }, v) => {
    v.banner('THE BREAK!', 'Smack him to make him let go', 'phase');
    bubble(v, 'I WILL BREAK YOUR PIZZA.', f, 2000);
  },
  strain: ({ s }, v) => {
    const { p } = s;
    const bar = v.sc.add.graphics();
    v.fxLayer.add(bar);
    const crack = v.sc.add.image(p.x, p.surfaceY - p.radius * 0.2, 'p_gt_crack').setScale((p.radius * 1.6) / 260).setAlpha(0);
    v.fxLayer.add(crack);
    strains.set(s, { bar, crack });
  },
  planted: (_e, v) => {
    v.shake(240, 0.008);
    v.sfx('sfx_bunion_smash', { volume: 0.6 });
  },
  creak: ({ f, s }, v) => {
    v.sfx('sfx_bunion_strain', { volume: 0.7, throttle: 300 });
    strains.get(s)?.crack.setAlpha(Math.min(1, s.v * 1.2));
    v.sc.tweens.add({ targets: f.root, angle: { from: -3, to: 3 }, duration: 120, yoyo: true });
  },
  strainAt: ({ f, s }) => {
    const bar = strains.get(s)?.bar;
    if (!bar) return;
    const { p } = s;
    const w = 220;
    const x = p.x - w / 2;
    // over his cuff: he sits on the pizza, so the bar rides above him (clear of the boss bar)
    const y = Math.max(240, f.y - f.meta.footHeight * f.scale - 60);
    bar.clear();
    bar.fillStyle(0x2a1810, 0.9).fillRoundedRect(x - 6, y - 6, w + 12, 34, 12);
    bar.fillStyle(s.v > 0.7 ? 0xff3a2a : s.v > 0.4 ? 0xffb030 : 0x7dff6a, 1).fillRoundedRect(x, y, Math.max(8, w * s.v), 22, 8);
    bar.lineStyle(4, 0xfff6e2, 1).strokeRoundedRect(x - 6, y - 6, w + 12, 34, 12);
  },
  strainHit: ({ f }, v) => {
    v.fx.impact(f.cx + (crand() - 0.5) * 80, f.cy, false);
    if (crand() < 0.35) impactWord(v, f.cx, f.cy - 60, 0.9, cpick(['POW!', 'BIFF!', 'WHAM!']));
  },
  barGone: ({ s }) => {
    strains.get(s)?.bar.destroy();
  },
  letGo: ({ f, s }, v) => {
    v.sfx('sfx_bunion_saved');
    impactWord(v, f.cx, f.cy - 80, 1.6, 'LET GO!');
    const crack = strains.get(s)?.crack;
    if (crack) v.sc.tweens.add({ targets: crack, alpha: 0, duration: 400, onComplete: () => crack.destroy() });
  },
  snap: ({ s }, v) => {
    v.sfx('sfx_bunion_break');
    v.shake(500, 0.016);
    v.flash(200, 255, 255, 255);
    impactWord(v, s.p.x, s.p.surfaceY - 180, 2, 'SNAP!');
  },
  broken: ({ f, s }, v) => {
    const crack = strains.get(s)?.crack;
    if (crack) v.sc.tweens.add({ targets: crack, alpha: 0, delay: 600, duration: 400, onComplete: () => crack.destroy() });
    bubble(v, 'YOUR PIZZA... IS BROKEN.', f, 1800);
  },
  strainGone: ({ s }) => {
    const pic = strains.get(s);
    if (!pic) return;
    pic.bar.destroy();
    pic.crack.destroy();
  },
  aura: ({ f, n }) => f.setPhaseAura(n >= 2 ? 0x7dff6a : auraFor(f.phase)),
  venomStomp: (_e, v) => v.sfx('sfx_bunion_smash', { volume: 0.5 }),
  taunt: ({ f, t }, v) => {
    t.next = 11 + crand() * 6;
    bubble(v, cpick(['YOU MERELY ADOPTED THE CRUST.', 'NOW IS NOT THE TIME FOR SNACKS.', 'PEACE HAS COST YOU YOUR TOPPINGS.'])!, f);
  },
  death: ({ f, at }, v) => {
    v.sfx('sfx_bunion_death');
    v.flash(240, 200, 255, 180);
    v.shake(700, 0.016);
    v.rumble(1, 500);
    for (const p of at) {
      v.fx.explosion(p.x, p.y, 90);
      scatter(v, p.x, p.y, 'shard', 6, { scale: 0.7, tints: [0x7dff6a, 0xd8f2ff] });
      for (let i = 0; i < 8; i++) {
        const d = v.sc.add.image(p.x, p.y, 'soft').setTint(0x7dff6a).setScale(0.18).setBlendMode(Phaser.BlendModes.ADD);
        v.fxLayer.add(d);
        v.sc.tweens.add({ targets: d, x: d.x + (crand() - 0.5) * 400, y: d.y + (crand() - 0.7) * 300, alpha: 0, scale: 0.05, duration: 900, onComplete: () => d.destroy() });
      }
    }
    scatter(v, f.cx, f.cy, 'confetti', 18, { scale: 1.2, tints: [0x2c2e36, 0x7dff6a, 0xc9cfd8, 0x3a3c46] });
    impactWord(v, f.cx, f.cy - 80, 2.2, 'DEFLATED!');
    v.fx.party(f.cx, f.cy, 30);
    v.sc.time.delayedCall(300, () => bubble(v, 'YOU... MERELY... ADOPTED... THE CRUST...', { x: f.x, y: f.cy - 160 }, 2000));
  },
});

// ——— THE JOKESTER ———

const boxPics = new WeakMap<Box, Phaser.GameObjects.Image>();
const bombs = new WeakMap<Box, { shake: Phaser.Tweens.Tween; tick: Phaser.Time.TimerEvent }>();
const sparkles = new WeakMap<Gift, Phaser.Time.TimerEvent>();
const teethPics = new WeakMap<Teeth, { chatter: Phaser.Time.TimerEvent; mover: Phaser.Tweens.Tween }>();
const jacks = new WeakMap<JackBox, Phaser.GameObjects.Image>();
/** Where a dancing foot's picture stood before it began to dance (its bounce is drawn round it). */
const dancing = new WeakMap<Foot, { sx: number; sy: number }>();
/** His dizzy stars, while they're up (one Jokester at a time, as the fight kept them). */
let stars: Phaser.GameObjects.Image | null = null;

choreo<JokesterBeat<Foot, Pizza>>('jokester', {
  toss: ({ b }, v) => {
    v.sfx('sfx_jokester_toss', { throttle: 120 });
    const img = v.sc.add.image(b.at.x, b.at.y, b.key).setScale(b.s * 0.6);
    v.fxLayer.add(img);
    boxPics.set(b, img);
  },
  tossAt: ({ b }) => {
    const img = boxPics.get(b);
    if (!img) return;
    img.setPosition(b.at.x, b.at.y);
    img.setScale(b.s * (0.6 + 0.4 * b.t));
    img.angle = b.t * 360;
  },
  tossLanded: ({ b }, v) => {
    const img = boxPics.get(b);
    if (!img) return;
    img.angle = 0;
    v.sfx('sfx_jokester_land', { throttle: 100 });
    v.sc.tweens.add({ targets: img, scaleY: b.s * 0.8, scaleX: b.s * 1.12, duration: 90, yoyo: true });
  },
  tossGone: ({ b }) => {
    boxPics.get(b)?.destroy();
  },
  bomb: ({ b }, v) => {
    const img = boxPics.get(b);
    if (!img) return;
    const shake = v.sc.tweens.add({ targets: img, angle: { from: -6, to: 6 }, duration: 90, yoyo: true, repeat: -1 });
    const tick = v.sc.time.addEvent({ delay: 1000, loop: true, callback: () => img.active && v.sfx('sfx_jokester_tick', { volume: 0.7, throttle: 400 }) });
    v.sfx('sfx_jokester_tick', { volume: 0.7, throttle: 300 });
    img.setVisible(false);
    bombs.set(b, { shake, tick });
  },
  bombDone: ({ b }) => {
    const pic = bombs.get(b);
    pic?.shake.remove();
    pic?.tick.remove();
    boxPics.get(b)?.destroy();
  },
  boom: () => {},
  boomed: ({ p }, v) => {
    v.sfx('sfx_jokester_boom');
    v.fx.explosion(p.x, p.surfaceY - 30, 140);
    v.fx.party(p.x, p.surfaceY - 40, 20);
    impactWord(v, p.x, p.surfaceY - 200, 1.2, 'KA-BOOM!');
  },
  gift: ({ gf }, v) => {
    const img = boxPics.get(gf.box);
    if (!img) return;
    const { s } = gf.box;
    const at = gf.at;
    aliasTweens(img, at);
    sparkles.set(gf, v.sc.time.addEvent({ delay: 260, loop: true, callback: () => img.active && v.fx.glint(img.x + (crand() - 0.5) * 80 * s * 5, img.y - 30) }));
    // (its bob moves where it's hit: on Phaser's time, as it always was)
    v.sc.tweens.add({ targets: at, y: at.y - 10, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.InOut', onUpdate: () => img.active && (img.y = at.y) });
  },
  giftDone: ({ gf }, v) => {
    sparkles.get(gf)?.remove();
    const img = boxPics.get(gf.box);
    // (its picture's tweens, and with them its bob)
    if (img) v.sc.tweens.killTweensOf(img);
  },
  giftBroke: ({ gf }, v) => {
    const img = boxPics.get(gf.box);
    if (!img) return;
    v.sfx('sfx_kit_prophit');
    v.quip(img.x, img.y - 90, 'YOU BROKE IT!', '#ff8a6a', 34);
    v.fx.puff(img.x, img.y, 10);
    v.sc.tweens.add({ targets: img, alpha: 0, scaleY: gf.box.s * 0.2, duration: 220, onComplete: () => img.destroy() });
  },
  giftOpened: ({ gf }, v) => {
    const img = boxPics.get(gf.box);
    if (!img) return;
    v.sfx('sfx_jokester_gift');
    v.fx.party(img.x, img.y - 20, 26);
    v.sc.tweens.add({ targets: img, alpha: 0, scale: gf.box.s * 1.4, duration: 300, onComplete: () => img.destroy() });
  },
  giftSlice: ({ p }, v) => {
    v.fx.healBurst(p.x, p.surfaceY - 40);
    v.quip(p.x, p.surfaceY - 150, 'A SLICE BACK!', '#7dff9a', 34);
  },
  giftShield: ({ p }, v) => v.quip(p.x, p.surfaceY - 150, 'A SHIELD!', '#5fd8ff', 34),
  giftGone: ({ gf }) => {
    const img = boxPics.get(gf.box);
    if (img?.active) img.destroy();
  },
  boxes: ({ f, line }, v) => {
    v.sfx('sfx_jokester_laugh', { volume: 0.8, throttle: 1500 });
    bubble(v, line, f, 1300);
  },
  gas: ({ f, ms }, v) => {
    // the tell: his lapel flower swells and hisses
    const s = f.type.scale;
    const fl = { x: f.x + (FLOWER.x - 110) * s * f.root.scaleX, y: f.y + (FLOWER.y - FLOWER.contact) * s * f.root.scaleY };
    const glow = v.sc.add.image(fl.x, fl.y, 'glow').setTint(0xb88ae8).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4);
    v.fxLayer.add(glow);
    v.sc.tweens.add({ targets: glow, scale: 1.2, alpha: 0, duration: ms, onComplete: () => glow.destroy() });
    v.sfx('sfx_jokester_gas');
    v.quip(f.x, f.cy - 190, 'SMELL THE FLOWER!', '#c8a8ff', 36);
  },
  cloud: ({ prop }, v) => {
    const img = propImage(prop);
    if (!img) return;
    img.setAlpha(0.88);
    v.sc.tweens.add({ targets: img, scaleX: 1.25, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  },
  danceIn: ({ d }, v) => {
    dancing.set(d, { sx: d.root.scaleX, sy: d.root.scaleY });
    d.tint(0xd8c0ff);
    if (crand() < 0.5) v.sfx('sfx_jokester_giggle', { volume: 0.6, throttle: 700 });
  },
  dance: ({ d, dt }, v) => {
    const was = dancing.get(d);
    const b = Math.sin(v.now() * 12 + d.x);
    if (was) d.root.setScale(was.sx * (1 + b * 0.08), was.sy * (1 - b * 0.08));
    if (crand() < dt * 1.5) {
      const n = v.sc.add.image(d.cx + (crand() - 0.5) * 60, d.cy - 80, 'p_gt_note').setScale(0.5);
      v.fxLayer.add(n);
      v.sc.tweens.add({ targets: n, y: n.y - 90, x: n.x + (crand() - 0.5) * 60, alpha: 0, angle: (crand() - 0.5) * 60, duration: 900, onComplete: () => n.destroy() });
    }
  },
  danceOut: ({ d }) => {
    const was = dancing.get(d);
    if (was?.sx) d.root.setScale(was.sx, was.sy);
    d.tint(null);
  },
  heeHee: ({ d }, v) => v.quip(d.x, d.cy - 110, 'HEE HEE!', '#c8a8ff', 30),
  giggle: (_e, v) => v.sfx('sfx_jokester_giggle', { throttle: 300 }),
  punchline: ({ f, line }, v) => {
    v.sfx('sfx_jokester_laugh');
    bubble(v, line, f, 1600);
  },
  jackIn: (_e, v) => v.sfx('sfx_jokester_jack'),
  jack: ({ prop }, v) => {
    // the crank turns as it winds up
    const img = propImage(prop);
    if (img) v.sc.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 160, yoyo: true, repeat: -1 });
  },
  jackSprung: ({ x, y }, v) => {
    v.sfx('sfx_jokester_spring');
    const out = v.sc.add.image(x, y + 50, 'p_gt_jackout').setOrigin(0.5, 0.95).setScale(0.6, 0.1);
    v.fxLayer.add(out);
    v.sc.tweens.add({ targets: out, scaleY: 0.6, duration: 260, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: out, alpha: 0, delay: 1000, duration: 300, onComplete: () => out.destroy() });
    impactWord(v, x, y - 160, 1.2, 'BOING!');
  },
  pie: ({ f }, v) => {
    v.sfx('sfx_jokester_pie');
    v.quip(f.x, f.cy - 190, 'CATCH!', '#ffffff', 40);
  },
  pieSplat: (_e, v) => v.sfx('sfx_jokester_splat'),
  pieBack: ({ f, from }, v) => {
    // batted back: it flies home and splats him
    const img = v.sc.add.image(from.x, from.y, 'p_gt_pie').setScale(0.8);
    v.fxLayer.add(img);
    v.sc.tweens.add({
      targets: img,
      x: f.x,
      y: f.cy,
      angle: 540,
      duration: 420,
      ease: 'Quad.In',
      onComplete: () => {
        img.destroy();
        if (!f.alive) return;
        v.sfx('sfx_jokester_splat');
        impactWord(v, f.cx, f.cy - 60, 1.3, 'SPLAT!');
        v.fx.splat(f.cx, f.cy, true);
        f.flash(0xffffff, 200);
      },
    });
  },
  teeth: ({ t, prop }, v) => {
    v.sfx('sfx_jokester_teeth');
    const chatter = v.sc.time.addEvent({ delay: 1100, loop: true, callback: () => v.sfx('sfx_jokester_teeth', { volume: 0.7, throttle: 500 }) });
    // (they walk to their pizza on Phaser's time, as they always did)
    const mover = v.sc.tweens.add({ targets: t.pos, x: t.to, duration: t.sec * 1000, ease: 'Linear' });
    teethPics.set(t, { chatter, mover });
    const img = propImage(prop);
    if (!img) return;
    img.setFlipX(!t.left);
    v.sc.tweens.add({ targets: img, scaleY: 0.68, duration: 70, yoyo: true, repeat: -1 });
  },
  teethStop: ({ t }) => {
    teethPics.get(t)?.chatter.remove();
  },
  teethGone: ({ t }) => {
    const pic = teethPics.get(t);
    pic?.chatter.remove();
    pic?.mover.remove();
  },
  chomp: ({ p }, v) => impactWord(v, p.x, p.surfaceY - 160, 1, 'CHOMP!'),
  gunUp: (_e, v) => v.sfx('sfx_warning', { volume: 0.4, rate: 1.4 }),
  gun: ({ prop, flip }) => {
    propImage(prop)?.setFlipX(flip);
  },
  bang: ({ x, y, right, flip }, v) => {
    v.sfx('sfx_jokester_bang');
    const flag = v.sc.add.image(x + (right ? 120 : -120), y - 10, 'p_gt_bang').setScale(0.1);
    if (flip) flag.setFlipX(false);
    v.fxLayer.add(flag);
    v.sc.tweens.add({ targets: flag, scale: 0.8, duration: 160, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: flag, alpha: 0, delay: 900, duration: 300, onComplete: () => flag.destroy() });
  },
  dizzy: ({ flawless }, v) => {
    v.sfx('sfx_jokester_window');
    v.banner(flawless ? 'FLAWLESS!' : 'HE\'S DIZZY!', 'Hit him now', 'phase');
  },
  kapow: ({ f }, v) => impactWord(v, f.cx, f.cy - 80, 1.8, 'KAPOW!'),
  stars: ({ f, windowT }, v) => {
    stars?.destroy();
    stars = v.sc.add.image(f.x, f.cy - 140, 'star').setScale(0.7).setTint(0x9be23a);
    v.fxLayer.add(stars);
    v.sc.tweens.add({ targets: stars, angle: 360, duration: 900, repeat: -1 });
    v.sc.tweens.add({ targets: f.root, angle: { from: -10, to: 10 }, duration: 380, yoyo: true, repeat: Math.ceil(windowT / 0.76), ease: 'Sine.InOut' });
  },
  starsAt: ({ f }) => {
    stars?.setPosition(f.x, f.cy - 150);
  },
  starsGone: () => {
    stars?.destroy();
    stars = null;
  },
  again: ({ f }, v) => {
    // (through the scene's tween manager, as it always was: it reaches his picture's own clock tweens too)
    v.sc.tweens.killTweensOf(f.root);
    f.root.angle = 0;
    v.sfx('sfx_jokester_laugh', { volume: 0.8 });
    bubble(v, 'AGAIN! AGAIN!', f, 1400);
  },
  hidden: ({ f, box }, v) => {
    f.root.setVisible(false);
    const img = v.sc.add.image(W / 2, -200, 'p_gt_jack').setScale(1.4);
    v.fxLayer.add(img);
    v.sc.tweens.add({
      targets: img,
      y: TABLE_Y - 110,
      duration: 600,
      ease: 'Bounce.Out',
      onComplete: () => {
        v.sfx('sfx_jokester_jack');
        v.shake(200, 0.006);
        v.sc.tweens.add({ targets: img, angle: { from: -5, to: 5 }, duration: 120, yoyo: true, repeat: 6 });
      },
    });
    jacks.set(box, img);
  },
  spring: (_e, v) => v.sfx('sfx_jokester_enter'),
  phase: () => {},
  sprung: ({ box }, v) => {
    v.flash(180, 220, 200, 255);
    v.fx.party(W / 2, TABLE_Y - 160, 50);
    scatter(v, W / 2, TABLE_Y - 160, 'p_gt_card', 10, { scale: 0.6, spread: 1600 });
    const img = jacks.get(box);
    if (img) v.sc.tweens.add({ targets: img, alpha: 0, scaleY: 0.4, duration: 300, onComplete: () => img.destroy() });
  },
  surprise: ({ f }, v) => {
    f.root.setVisible(true);
    impactWord(v, W / 2, TABLE_Y - 260, 1.8, 'SURPRISE!');
  },
  solemn: ({ f }, v) => {
    v.sc.time.delayedCall(500, () => {
      if (!f.alive) return;
      v.sfx('sfx_jokester_laugh');
      bubble(v, 'WHY SO SOLEMN?', f, 2200);
    });
  },
  boxGone: ({ box }) => {
    const img = jacks.get(box);
    if (img?.active) img.destroy();
  },
  laugh: (_e, v) => v.sfx('sfx_jokester_laugh'),
  taunt: ({ f, t }, v) => {
    t.next = 10 + crand() * 6;
    bubble(v, cpick(['HA! HA! HA-HA-HA!', 'HERE\'S MY CARD.', 'JUST A LITTLE PRANK!', 'LET\'S PUT A SMILE ON THAT PIZZA.'])!, f);
    v.sfx('sfx_jokester_laugh', { volume: 0.6, throttle: 2000 });
  },
  death: ({ f }, v) => {
    v.sfx('sfx_jokester_death');
    v.flash(260, 255, 255, 255);
    v.shake(700, 0.016);
    v.rumble(1, 500);
    impactWord(v, f.cx, f.cy - 80, 2.2, 'KA-BLAM!');
    scatter(v, f.cx, f.cy, 'p_gt_card', 16, { scale: 0.7, spread: 1500 });
    scatter(v, f.cx, f.cy, 'confetti', 22, { scale: 1.2, tints: [0x5b2a86, 0x9be23a, 0xe0202a, 0xffd23f] });
    v.fx.party(f.cx, f.cy, 50);
    const flag = v.sc.add.image(f.cx, f.cy - 40, 'p_gt_bang').setScale(0.1);
    v.fxLayer.add(flag);
    v.sc.tweens.add({ targets: flag, scale: 1, y: f.cy - 200, duration: 300, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: flag, alpha: 0, delay: 1400, duration: 400, onComplete: () => flag.destroy() });
    v.sc.time.delayedCall(400, () => bubble(v, 'HA... HA... HA...', { x: f.x, y: f.cy - 160 }, 2000));
  },
});
