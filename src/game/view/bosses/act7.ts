// The choreography of Act 7's fights (src/core/bosses/act7.ts): Lex Lugtoe, Doomstomp, Ultoe and Thanfoot, played from
// their beats with the act's comic layer (speech bubbles and impact words: src/game/view/acts/act7.ts). Looks only: nothing
// here changes the state, apart from one hand-over the fight reads back as it always did (Thanfoot's sockets ride his
// foot as drawn: `Sock.scale`). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { auraFor } from '../../../core/bosses/brain';
import { type Act7Beat, type Case, type Comet, type DoomBeat, type Lex, type LexBeat, type Snap, type ThanfootBeat, type UltoeBeat, STONE_POWER, stoneColour } from '../../../core/bosses/act7';
import { STONES } from '../../../content/props/act7';
import { audio } from '../../../systems/audio';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import { bubble, impactWord } from '../acts/act7';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { LOCATION_MUSIC, locationFor } from '../../Run';
import { baseScale, setBaseScale } from './director';
import { choreo } from './index';

// ——— the act's shared moments ———

choreo<Act7Beat<Foot>>('act7', {
  miniMusic: ({ id }, v) => {
    void audio.music(v.sc, [`music_boss_${id}`, 'music_boss'], 900);
  },
  stageMusic: (_e, v) => {
    void audio.music(v.sc, LOCATION_MUSIC[locationFor(v.core.run.wave)], 1800);
  },
  slammed: ({ f, word, line, sfx }, v) => {
    v.shake(520, 0.014);
    v.rumble(1, 380);
    v.flash(160, 255, 240, 200);
    v.fx.ring(f.cx, f.cy + 60, 0xffffff, 2.2, 0.35);
    v.fx.puff(f.x, f.y, 18);
    v.sfx(sfx);
    impactWord(v, f.x, f.cy - 60, 1.8, word);
    v.sc.time.delayedCall(450, () => f.alive && bubble(v, line, f, 2200));
  },
  burst: ({ f, colours, word, sfx }, v) => {
    const sc = v.sc;
    const x = f.cx;
    const y = f.cy;
    v.flash(260, 255, 255, 255);
    v.shake(700, 0.016);
    v.rumble(1, 500);
    if (sfx) v.sfx(sfx);
    impactWord(v, x, y - 80, 2.2, word);
    for (let i = 0; i < 22; i++) {
      const key = i % 3 ? 'confetti' : 'shard';
      const p = sc.add.image(x + (crand() - 0.5) * 80, y + (crand() - 0.5) * 80, key).setTint(colours[i % colours.length]).setScale(1.2 + crand());
      v.fxLayer.add(p);
      const ang = crand() * Math.PI * 2;
      const sp = 300 + crand() * 500;
      sc.tweens.add({ targets: p, x: p.x + Math.cos(ang) * sp, angle: (crand() - 0.5) * 900, duration: 1400, ease: 'Quad.Out' });
      sc.tweens.add({ targets: p, y: p.y + Math.sin(ang) * sp * 0.6 + 380, alpha: 0, duration: 1400, ease: 'Quad.In', onComplete: () => p.destroy() });
    }
    v.fx.party(x, y, 40);
  },
  lastLine: ({ f, line, dy, ms }, v) => {
    v.sc.time.delayedCall(300, () => bubble(v, line, { x: f.x, y: f.cy - dy }, ms));
  },
});

// ——— LEX LUGTOE ———

interface Tag {
  tag: Phaser.GameObjects.Image;
  text: Phaser.GameObjects.Text;
}
/** Each fight's price tags (by pizza) and its chatter's countdown. */
const lexes = new WeakMap<Lex<Pizza>, { tags: Map<Pizza, Tag>; quipT: number }>();
const caseImgs = new WeakMap<Case<Pizza>, Phaser.GameObjects.Image>();

const lexOf = (lx: Lex<Pizza>) => {
  let l = lexes.get(lx);
  if (!l) lexes.set(lx, (l = { tags: new Map(), quipT: 9 }));
  return l;
};

choreo<LexBeat<Foot, Pizza>>('lexlugtoe', {
  enter: (_e, v) => {
    v.sfx('sfx_lexlugtoe_tags');
  },
  coins: ({ f }, v) => {
    v.fx.coinFlight(f.x, 200, 12, { x: f.x, y: 900 }, () => {});
  },
  tags: ({ lx, f, dt }, v) => {
    const l = lexOf(lx);
    const { tags } = l;
    for (const p of v.alivePizzas()) {
      if (tags.has(p) || p.dead) continue;
      const tag = v.sc.add.image(0, 0, 'p_a7_tag').setScale(0.8);
      const text = v.sc.add.text(0, 0, '', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '26px', color: '#1a6a2a' }).setOrigin(0.5);
      v.fxLayer.add([tag, text]);
      tag.setAngle(-8).setScale(0);
      v.sc.tweens.add({ targets: tag, scale: 0.8, duration: 260, ease: 'Back.Out' });
      tags.set(p, { tag, text });
    }
    for (const [p, t] of tags) {
      if (p.dead) {
        t.tag.destroy();
        t.text.destroy();
        tags.delete(p);
        continue;
      }
      const sold = lx.cases.has(p);
      t.tag.setPosition(p.x + p.radius * 0.72, p.surfaceY - p.radius * 0.32 + Math.sin(v.now() * 2 + p.x) * 4);
      t.text.setPosition(t.tag.x + 10, t.tag.y + 1).setAngle(-8);
      t.text.setText(sold ? 'SOLD' : `$${lx.price}M`).setColor(sold ? '#d0202a' : '#1a6a2a');
    }
    l.quipT -= dt;
    if (l.quipT <= 0) {
      l.quipT = 10 + crand() * 6;
      bubble(v, cpick(['I\'LL TAKE THE LOT.', 'SOLD! TO THE BALD MAN.', 'NAME YOUR PRICE.', 'PUT IT ON MY TAB.'])!, f);
    }
  },
  sold: ({ p }, v) => {
    v.sfx('sfx_lexlugtoe_cash');
    const stamp = v.sc.add.image(p.x, p.surfaceY - 60, 'p_a7_sold').setScale(2).setAlpha(0);
    v.fxLayer.add(stamp);
    v.sc.tweens.add({ targets: stamp, scale: 0.9, alpha: 1, duration: 180, ease: 'Quad.In' });
    v.sc.tweens.add({ targets: stamp, alpha: 0, delay: 900, duration: 300, onComplete: () => stamp.destroy() });
  },
  caseDrop: ({ c }, v) => {
    const { p } = c;
    // the glass box (320 px of the 380 px art) spans the pizza; its plinth sits on the plate
    const scale = (p.radius * 2.5) / 320;
    const img = v.sc.add.image(p.x, p.surfaceY - 400, 'p_a7_case').setScale(scale).setAlpha(0.95);
    v.fxLayer.add(img);
    const y = p.surfaceY + p.radius * 0.3 - (295 - 165) * scale;
    v.sc.tweens.add({
      targets: img,
      y,
      duration: 260,
      ease: 'Quad.In',
      onComplete: () => {
        v.sfx('sfx_lexlugtoe_glass');
        v.shake(160, 0.005);
      },
    });
    caseImgs.set(c, img);
  },
  caseBroken: ({ c }, v) => {
    const img = caseImgs.get(c);
    if (!img) return;
    v.fx.puff(img.x, img.y, 16);
    for (let i = 0; i < 10; i++) {
      const s = v.sc.add.image(img.x + (crand() - 0.5) * 220, img.y + (crand() - 0.5) * 160, 'shard').setTint(0xd8f2ff).setScale(1.4);
      v.fxLayer.add(s);
      v.sc.tweens.add({ targets: s, y: s.y + 260 + crand() * 200, x: s.x + (crand() - 0.5) * 300, angle: 400, alpha: 0, duration: 700, onComplete: () => s.destroy() });
    }
    impactWord(v, c.p.x, c.p.surfaceY - 180, 1.2, 'KRASH!');
    v.sc.tweens.add({ targets: img, alpha: 0, scale: img.scale * 1.2, duration: 160, onComplete: () => img.destroy() });
  },
  caseLifted: ({ c }, v) => {
    const img = caseImgs.get(c);
    if (img) v.sc.tweens.add({ targets: img, y: img.y - 500, alpha: 0, duration: 500, ease: 'Back.In', onComplete: () => img.destroy() });
  },
  sealed: ({ f }, v) => {
    v.quip(f.x, f.cy - 200, 'ARMOUR SEALED!', '#7dff9a', 36);
  },
  tagsGone: ({ lx }, v) => {
    const l = lexes.get(lx);
    if (!l) return;
    for (const [, t] of l.tags) {
      v.fx.coinFlight(t.tag.x, t.tag.y, 3, { x: t.tag.x, y: t.tag.y - 200 }, () => {});
      t.tag.destroy();
      t.text.destroy();
    }
    l.tags.clear();
  },
});

// ——— DOOMSTOMP ———

/** The stars over his head while he's down or dazed. */
const stars = new WeakMap<Foot, Phaser.GameObjects.Image>();
/** His picture's size as he went down (he gets up bigger than it). */
const downAt = new WeakMap<Foot, { sx: number; sy: number }>();

const dropStars = (f: Foot) => {
  stars.get(f)?.destroy();
  stars.delete(f);
};

choreo<DoomBeat<Foot, Pizza>>('doomstomp', {
  rampage: ({ f }, v) => {
    v.sfx('sfx_doomstomp_roar');
    f.tint(0xff9080);
  },
  roarLine: ({ f, line }, v) => bubble(v, line, f, 1400),
  calm: ({ f }) => f.tint(null),
  thoom: ({ p }, v) => {
    v.sfx('sfx_doomstomp_stomp');
    v.shake(260, 0.01);
    v.fx.ring(p.x, p.surfaceY, 0xffd8a0, 1.2, 0.35);
    impactWord(v, p.x, p.surfaceY - 200, 1.1, 'THOOM!');
  },
  quake: ({ f }, v) => {
    v.sfx('sfx_doomstomp_quake');
    v.quip(f.x, f.cy - 170, 'BONE QUAKE!', '#efe6cf', 46);
    v.shake(600, 0.006);
  },
  spike: (_e, v) => v.sfx('sfx_doomstomp_spike', { throttle: 120 }),
  shunk: ({ p }, v) => impactWord(v, p.x, p.surfaceY - 200, 1, 'SHUNK!'),
  ko: ({ f }, v) => {
    f.tint(null);
    v.sfx('sfx_doomstomp_ko');
    impactWord(v, f.cx, f.cy - 100, 2, 'K.O.!');
    // flattened like a pancake on the table, seeing stars
    // (this replaces the phase change's own grow-and-settle, so its tween is stopped first)
    const { sx, sy } = baseScale(f);
    downAt.set(f, { sx, sy });
    v.sc.tweens.killTweensOf(f.root);
    f.root.setScale(sx, sy);
    v.sc.tweens.add({ targets: f.root, scaleY: sy * 0.62, scaleX: sx * 1.18, duration: 260, ease: 'Quad.In' });
    const s = v.sc.add.image(f.x, f.cy - 120, 'star').setScale(0.6).setTint(0xffd23f);
    v.fxLayer.add(s);
    v.sc.tweens.add({ targets: s, angle: 360, duration: 900, repeat: 2 });
    stars.set(f, s);
    v.sc.time.delayedCall(900, () => f.alive && bubble(v, 'DOOMSTOMP... NOT... DONE!', f, 1500));
  },
  koEnd: ({ f }) => dropStars(f),
  rise: ({ f }, v) => {
    v.sfx('sfx_doomstomp_rise');
    v.sc.tweens.killTweensOf(f.root);
  },
  risen: ({ f, last }, v) => {
    // he comes back bigger and tougher every time (his picture grows up from the squash)
    const { sx, sy } = downAt.get(f) ?? baseScale(f);
    f.root.setScale(sx, sy);
    f.drawSize(500);
    setBaseScale(f, sx * 1.12, sy * 1.12);
    v.shake(500, 0.012);
    impactWord(v, f.cx, f.cy - 120, 1.8, 'BIGGER!');
    v.quip(f.x, f.cy - 260, last ? 'LAST LIFE!' : 'LIFE 2 OF 3', '#ff6a4a', 44);
  },
  aura: ({ f }) => f.setPhaseAura(auraFor(f.phase)),
  dazed: ({ f }, v) => {
    f.tint(null);
    v.sfx('sfx_doomstomp_dazed');
    v.banner('FINISH IT!', 'Peel Slam or your peel ability', 'phase', 'He only goes down to your signature move · Smack him to fill the meter, then use it');
    v.sc.tweens.add({ targets: f.root, angle: -14, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  },
  dazedStars: ({ f }, v) => {
    const s = v.sc.add.image(f.x, f.cy - 140, 'star').setScale(0.7).setTint(0xffd23f);
    v.fxLayer.add(s);
    v.sc.tweens.add({ targets: s, angle: 360, duration: 900, repeat: -1 });
    stars.set(f, s);
    bubble(v, 'DOOMSTOMP... SO... SLEEPY...', f, 2000);
  },
  dazedTick: ({ f }) => {
    stars.get(f)?.setPosition(f.x, f.cy - 150);
  },
  nudge: ({ f }, v) => v.quip(f.x, f.cy - 210, 'USE YOUR SIGNATURE MOVE!', '#ffd23f', 38),
  lastDitch: (_e, v) => v.banner('LAST-DITCH!', 'Five smacks will do it', 'phase', 'Your peel has no finisher ready · Smack him five times to finish him'),
  lastDitchHit: ({ f, word }, v) => impactWord(v, f.cx, f.cy - 60, 1, word),
  charged: ({ f }, v) => v.fx.glint(f.cx + (crand() - 0.5) * 80, f.cy),
  starsGone: ({ f }) => dropStars(f),
});

// ——— ULTOE ———

/** Where the core sits on the robot sneaker (design space, contact y 266). */
const CORE = { x: 110, y: 82, contact: 266 };

/** His glowing red core (on whichever body he wears) and his chatter's countdown. */
const cores = new WeakMap<Foot, { core: Phaser.GameObjects.Image | null; quipT: number }>();
const ultoeOf = (f: Foot) => {
  let u = cores.get(f);
  if (!u) cores.set(f, (u = { core: null, quipT: 8 }));
  return u;
};

interface UploadPic {
  bar: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  tick: Phaser.Time.TimerEvent;
}
const uploads = new WeakMap<object, UploadPic>();

function addCore(v: Arena, f: Foot): void {
  const u = ultoeOf(f);
  u.core?.destroy();
  const y = (CORE.y - CORE.contact) * f.type.scale;
  const core = v.sc.add.image(0, y, 'glow').setTint(0xff2a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9);
  f.root.add(core);
  v.sc.tweens.add({ targets: core, scale: 1.25, alpha: { from: 1, to: 0.65 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  u.core = core;
}

choreo<UltoeBeat<Foot>>('ultoe', {
  enter: ({ f }, v) => {
    addCore(v, f);
    f.setVisualAlpha(0);
    v.sfx('sfx_ultoe_boot');
  },
  boot: ({ f, k }, v) => {
    // (the boot timer ticks 13 times: he's whole from the twelfth, and ONLINE! is said once)
    f.setVisualAlpha(k >= 12 ? 1 : k % 2 ? 0.25 + k / 16 : 0.1);
    v.fx.lightning(f.cx - 80 + crand() * 160, f.cy - 80, f.cx - 80 + crand() * 160, f.cy + 80);
    if (k === 12) {
      impactWord(v, f.cx, f.cy - 80, 1.4, 'ONLINE!');
      bubble(v, 'UPLOAD COMPLETE. HELLO, PIZZA.', f, 2000);
    }
  },
  chatter: ({ f, dt }, v) => {
    const u = ultoeOf(f);
    u.quipT -= dt;
    if (u.quipT <= 0) {
      u.quipT = 11 + crand() * 6;
      bubble(v, cpick(['I AM EVERY SHOE.', 'THERE ARE NO STRINGS ON ME. ONLY LACES.', 'WHICH ONE IS ME?', 'DELETING PIZZA…'])!, f);
    }
  },
  drone: ({ d, f }, v) => {
    if (f.phase >= 2) d.setPhaseAura(auraFor(f.phase));
    v.sfx('sfx_ultoe_boot', { volume: 0.5, throttle: 300 });
  },
  upload: ({ f, sec, up }, v) => {
    v.sfx('sfx_ultoe_upload');
    // the tell: an UPLOADING bar fills over him
    const bar = v.sc.add.graphics();
    const label = v.sc.add.text(0, 0, 'UPLOADING…', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '30px', color: '#ffffff', stroke: '#2a1810', strokeThickness: 7 }).setOrigin(0.5);
    v.fxLayer.add([bar, label]);
    const t0 = v.now();
    const tick = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (!label.active) return;
        const k = Math.min(1, (v.now() - t0) / sec);
        const x = f.x;
        const y = Math.max(290, f.cy - f.meta.footHeight * f.scale * 0.7 - 30);
        bar.clear();
        bar.fillStyle(0x2a1810, 0.9).fillRoundedRect(x - 110, y - 14, 220, 28, 10);
        bar.fillStyle(0xff3a3a, 1).fillRoundedRect(x - 104, y - 9, 208 * k, 18, 7);
        bar.lineStyle(4, 0xfff6e2, 1).strokeRoundedRect(x - 110, y - 14, 220, 28, 10);
        label.setPosition(x, y - 36).setText(`UPLOADING… ${Math.round(k * 100)}%`);
      },
    });
    uploads.set(up, { bar, label, tick });
  },
  uploadEnd: ({ up }) => {
    const pic = uploads.get(up);
    if (!pic) return;
    uploads.delete(up);
    pic.tick.remove();
    pic.bar.destroy();
    pic.label.destroy();
  },
  glitch: ({ all }, v) => {
    v.sfx('sfx_ultoe_glitch');
    v.flash(120, 255, 60, 60);
    for (const o of all) {
      o.flash(0xff3a3a, 160);
      v.fx.lightning(o.cx - 50, o.cy - 40, o.cx + 50, o.cy + 40);
    }
  },
  hostGone: ({ host }) => {
    host.root.setVisible(false);
    host.shadow.setVisible(false);
  },
  shell: ({ d, f }) => {
    if (f.phase >= 2) d.setPhaseAura(auraFor(f.phase));
  },
  body: ({ f, host, k }) => {
    const img = f.v.img;
    img.setTexture(host.v.img.texture.key);
    f.drawSize(0);
    img.setScale(img.scale / k);
    // phase changes restore the boss to this size, not his old one
    setBaseScale(f, f.root.scaleX, f.root.scaleY);
  },
  jumped: ({ f, off }, v) => {
    addCore(v, f);
    // FIREWALL: the real core blinks off for a moment after the jump
    if (off) ultoeOf(f).core?.setVisible(false);
    impactWord(v, f.cx, f.cy - 80, 1.1, 'BZZT!');
  },
  coreOn: ({ f }) => {
    ultoeOf(f).core?.setVisible(true);
  },
  fake: ({ d }, v) => {
    const y = (CORE.y - CORE.contact) * d.type.scale;
    const fake = v.sc.add.image(0, y, 'glow').setTint(0xff2a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8).setAlpha(0);
    d.root.add(fake);
    v.sc.tweens.add({ targets: fake, alpha: { from: 0, to: 0.9 }, duration: 70, yoyo: true, repeat: 4, onComplete: () => fake.destroy() });
  },
  phased: ({ ds, phase }) => {
    for (const d of ds) d.setPhaseAura(auraFor(phase));
  },
  crash: (_e, v) => v.sfx('sfx_ultoe_crash'),
  droneDown: ({ d }, v) => v.fx.lightning(d.cx - 40, d.cy - 40, d.cx + 40, d.cy + 40),
});

// ——— THANFOOT ———

const comets = new WeakMap<Comet, { img: Phaser.GameObjects.Image; trailT: number }>();
const snapGlows = new WeakMap<Snap, Phaser.GameObjects.Image>();
const thanQuips = new WeakMap<Foot, number>();

choreo<ThanfootBeat<Foot, Pizza>>('thanfoot', {
  sock: ({ f, sk }) => {
    // (the sockets ride his foot as drawn, its squash and stretch included: the fight reads them here, as it always did)
    sk.scale = () => ({ sx: f.root.scaleX, sy: f.root.scaleY });
  },
  portal: ({ f }, v) => {
    f.setVisualAlpha(0);
    v.sfx('sfx_thanfoot_portal');
    for (let k = 0; k < 4; k++) v.sc.time.delayedCall(k * 160, () => v.fx.ring(f.cx, f.cy, 0xb04dff, 1.4 + k * 0.4, 0.9));
  },
  portalAt: ({ f, k }) => f.setVisualAlpha(k),
  arrived: ({ f }, v) => {
    f.setVisualAlpha(1);
    impactWord(v, f.cx, f.cy - 80, 1.8, 'INEVITABLE!');
    v.shake(500, 0.01);
    bubble(v, 'DREAD IT. RUN FROM IT. THE PIZZA ARRIVES ALL THE SAME.', f, 2600);
  },
  chatter: ({ f, dt }, v) => {
    let q = (thanQuips.get(f) ?? 10) - dt;
    if (q <= 0) {
      q = 12 + crand() * 6;
      bubble(v, cpick(['PERFECTLY BALANCED.', 'I AM INEVITABLE.', 'A SMALL PRICE TO PAY FOR SALVATION.', 'THE HARDEST CHOICES REQUIRE THE STRONGEST FEET.'])!, f);
    }
    thanQuips.set(f, q);
  },
  comet: ({ f, cm }, v) => {
    const s = STONES[cm.i];
    // the tell: the stone streaks in from the sky before it clicks into the sock
    const img = v.sc.add.image(cm.x, cm.y, `p_a7_stone_${s.id}`).setScale(cm.scale).setBlendMode(Phaser.BlendModes.NORMAL);
    v.fxLayer.add(img);
    v.sfx('sfx_thanfoot_stone', { throttle: 150 });
    v.quip(f.x, 300, `THE ${s.name} STONE!`, s.color, 40);
    comets.set(cm, { img, trailT: 0 });
  },
  cometAt: ({ cm }, v) => {
    const pic = comets.get(cm);
    if (!pic?.img.active) return;
    pic.img.setPosition(cm.x, cm.y).setScale(cm.scale).setAngle(cm.angle);
    pic.trailT++;
    if (pic.trailT % 2 === 0) v.fx.propTrail(pic.img.x, pic.img.y, stoneColour(cm.i), 0.6);
  },
  cometGone: ({ cm }) => comets.get(cm)?.img.destroy(),
  socketed: ({ i, at }, v) => {
    v.sfx('sfx_thanfoot_socket');
    v.fx.ring(at.x, at.y, stoneColour(i), 0.5, 1);
  },
  power: ({ f, i }, v) => {
    const s = STONES[i];
    v.quip(f.x, f.cy - 220, STONE_POWER[s.id], s.color, 30);
  },
  plink: ({ i, at: p }, v) => {
    // the stone flies off and shatters (he can pull it back in later)
    const bit = v.sc.add.image(p.x, p.y, `p_a7_stone_${STONES[i].id}`).setScale(0.62);
    v.fxLayer.add(bit);
    v.sc.tweens.add({ targets: bit, x: p.x + (crand() - 0.5) * 700, y: p.y - 300, angle: 720, alpha: 0, duration: 700, ease: 'Quad.Out', onComplete: () => bit.destroy() });
    impactWord(v, p.x, p.y - 80, 1, 'PLINK!');
  },
  knocked: ({ i }, v) => {
    const s = STONES[i];
    v.quip(960, 330, `${s.name} STONE KNOCKED OUT!`, s.color, 38);
  },
  snapWind: ({ f, sn }, v) => {
    v.sfx('sfx_thanfoot_snapwind');
    v.banner('THE SNAP!', 'Knock out a stone to stop it', 'phase', 'All six stones are in · Knock any one out before he snaps');
    bubble(v, 'I AM INEVITABLE.', f, 2200);
    // the sock blazes and the screen darkens towards the snap
    const glow = v.sc.add.image(f.cx, f.cy - 60, 'glow').setTint(0xffe08a).setBlendMode(Phaser.BlendModes.ADD).setScale(2).setAlpha(0.2);
    v.fxLayer.add(glow);
    v.sc.tweens.add({ targets: glow, scale: 5, alpha: 0.75, duration: sn.sec * 1000 });
    snapGlows.set(sn, glow);
  },
  snapStopped: (_e, v) => v.banner('SNAP STOPPED!', 'One stone short', 'clear'),
  snapCancelled: ({ sn }, v) => {
    const glow = snapGlows.get(sn);
    if (!glow) return;
    v.sc.tweens.killTweensOf(glow);
    v.sc.tweens.add({ targets: glow, alpha: 0, duration: 300, onComplete: () => glow.destroy() });
  },
  snapGlowGone: ({ sn }) => snapGlows.get(sn)?.destroy(),
  snap: (_e, v) => {
    v.sfx('sfx_thanfoot_snap');
    v.flash(500, 255, 255, 255);
    v.shake(900, 0.018);
    v.rumble(1, 700);
  },
  snapWord: (_e, v) => impactWord(v, 960, 520, 2.4, '*SNAP*'),
  dust: ({ p }, v) => {
    for (let k = 0; k < 10; k++) {
      const d = v.sc.add.image(p.x + (crand() - 0.5) * p.radius * 1.6, p.surfaceY - crand() * 60, 'soft').setTint(0x8a6a5a).setScale(0.25);
      v.fxLayer.add(d);
      v.sc.tweens.add({ targets: d, y: d.y - 200 - crand() * 100, x: d.x + 80 + crand() * 120, alpha: 0, duration: 1600, onComplete: () => d.destroy() });
    }
  },
  blink: ({ f, from }, v) => {
    v.sfx('sfx_thanfoot_portal');
    v.fx.ring(from.x, from.y, 0x3a8dff, 1.6, 0.8);
    v.fx.ring(f.cx, f.cy, 0x3a8dff, 1.6, 0.8);
    v.quip(f.x, f.cy - 200, 'BLINK!', '#3a8dff', 36);
  },
  reality: (_e, v) => v.sfx('sfx_thanfoot_power', { rate: 0.9 }),
  soul: ({ f, dt }, v) => {
    if (crand() < dt * 3) v.fx.healBurst(f.cx + (crand() - 0.5) * 100, f.cy);
  },
  timeSlow: (_e, v) => {
    v.sfx('sfx_thanfoot_power', { rate: 0.7 });
    v.quip(v.peelPoint().x, v.peelPoint().y - 90, 'TIME SLOWS…', '#3ddc6a', 32);
  },
  powerStomp: (_e, v) => v.sfx('sfx_thanfoot_power'),
});
