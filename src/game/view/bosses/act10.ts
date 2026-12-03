// The choreography of Act 10's fights (src/core/bosses/act10.ts): the Mirror Peel, the Sole Proprietor, the Ghost of
// Feet Future and the Sole Proprietor Unbound, played from their beats. Looks only: nothing here changes the state,
// apart from one hand-over the fight reads back as it always did (the Last Slice's montage plays the peels on the wall
// of peels as far as it's been drawn: the `montage` beat fills in their ids). Cosmetic randomness is crand.
//
// The arenas of the Sole Proprietor (src/content/art/scene-soleprop.ts) and the Unbound
// (src/content/art/scene-soleunbound.ts) listen to these beats too (`BossViews.on`).

import Phaser from 'phaser';
import { SURVIVE_SEC, type Act10Beat, type Deed, type GhostFutureBeat, type Gaze, type Hole, type LaneDrop, type MirrorCharge, type MirrorPeelBeat, type Print, type SolePropBeat, type UnboundBeat } from '../../../core/bosses/act10';
import { SAFE_TOP } from '../../../core/bosses/nzkit';
import { clockOf } from '../../../core/clock';
import { FOOT_BY_ID } from '../../../data/feet';
import { audio } from '../../../systems/audio';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import { ui } from '../../../ui/ui';
import { type Ability, abilityFor } from '../../abilities';
import type { Arena } from '../../arena';
import { finaleOf, peelThumbKey, screenGlitch } from '../../finale';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { LOCATION_MUSIC, locationFor } from '../../Run';
import { choreo } from './index';
import { propImage } from './kit';

/** The private sprite inside a foot or pizza. */
const imgOf = (o: Foot | Pizza) => o.v.img;

const hexStr = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** A fight's own music; the stage loop comes back when a mini-boss goes down. */
function fightMusic(v: Arena, key: string): void {
  void audio.music(v.sc, [key, 'music_boss'], 900);
}
function stageMusic(v: Arena): void {
  void audio.music(v.sc, LOCATION_MUSIC[locationFor(v.core.run.wave)], 1400);
}

/** A comic-book impact word over a starburst (the Comics act's look). */
function comic(v: Arena, x: number, y: number, word: string, color = '#e5242f'): void {
  const burst = v.sc.add.image(x, y, 'p_comicburst').setScale(0.2).setAngle((crand() - 0.5) * 30);
  const t = v.sc.add.text(x, y, word, { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '76px', color, stroke: '#2a1810', strokeThickness: 12 }).setOrigin(0.5).setScale(0.2).setAngle(burst.angle * 0.5);
  v.fxLayer.add([burst, t]);
  v.sc.tweens.add({ targets: [burst, t], scale: 1, duration: 200, ease: 'Back.Out' });
  v.sc.tweens.add({
    targets: [burst, t],
    alpha: 0,
    duration: 300,
    delay: 650,
    onComplete: () => {
      burst.destroy();
      t.destroy();
    },
  });
}

/** Shards of dark glass bursting out (the Mirror Peel breaking, echo peels shattering). */
function shatter(v: Arena, x: number, y: number, n: number, tint = 0xb06bff): void {
  for (let i = 0; i < n; i++) {
    const s = v.sc.add.triangle(x, y, 0, 0, 18 + crand() * 20, 4, 6, 22 + crand() * 18, i % 3 ? 0x1d1a2c : tint).setStrokeStyle(2, 0xe0c8ff, 0.8);
    v.fxLayer.add(s);
    const ang = crand() * Math.PI * 2;
    const d = 120 + crand() * 260;
    v.sc.tweens.add({ targets: s, x: x + Math.cos(ang) * d, y: y + Math.sin(ang) * d + 160, angle: (crand() - 0.5) * 720, alpha: 0, duration: 700 + crand() * 400, ease: 'Quad.Out', onComplete: () => s.destroy() });
  }
}

const dropCols = new WeakMap<LaneDrop<Pizza>, Phaser.GameObjects.Graphics>();

choreo<Act10Beat<Pizza>>('act10', {
  stageMusic: (_e, v) => stageMusic(v),
  glitch: ({ ms, peak }, v) => screenGlitch(v.sc, ms, peak),
  comic: ({ x, y, word, color }, v) => comic(v, x, y, word, color),
  drop: ({ d }, v) => {
    const col = v.sc.add.graphics();
    v.fxLayer.add(col);
    v.sfx('sfx_warning', { volume: 0.35, rate: 1.3, throttle: 200 });
    dropCols.set(d, col);
  },
  dropAt: ({ d }, v) => {
    const col = dropCols.get(d);
    if (!col) return;
    const { p, warn, fall, halfW, halfH, color, top } = d;
    const s = d.st.t * (warn + fall);
    const k = s < warn ? 0 : (s - warn) / fall;
    const y0 = top - halfH - 20;
    const y1 = p.surfaceY - 40 + 30;
    const pulse = 0.75 + Math.sin(v.now() * 10) * 0.25;
    col.clear();
    col.fillStyle(color, 0.14 * pulse).fillRoundedRect(p.x - 74, y0, 148, y1 - y0, 36);
    col.lineStyle(9, 0x2a1810, 0.35).strokeRoundedRect(p.x - 74, y0, 148, y1 - y0, 36);
    col.lineStyle(5, color, 0.6 + 0.35 * pulse).strokeRoundedRect(p.x - 74, y0, 148, y1 - y0, 36);
    col.fillStyle(0x000000, 0.12 + 0.33 * k).fillEllipse(p.x, p.surfaceY - 6, halfW * (0.9 + 0.9 * k), halfW * (0.3 + 0.32 * k));
    const img = propImage(d.prop);
    if (img && s < warn) img.angle = Math.sin(s * 18) * 10;
  },
  dropEnd: ({ d }, v) => {
    const col = dropCols.get(d);
    if (col) v.sc.tweens.add({ targets: col, alpha: 0, duration: 200, onComplete: () => col.destroy() });
  },
  dropLanded: ({ x, y }, v) => {
    v.fx.explosion(x, y, 100);
    v.shake(220, 0.007);
  },
  shards: ({ x, y, n }, v) => shatter(v, x, y, n),
});

// ——— 37. THE MIRROR PEEL ———

interface MirrorPic {
  overlay: Phaser.GameObjects.Image;
  eyes: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics | null;
}
const mirrorPics = new WeakMap<Foot, MirrorPic>();
const ringTicks = new WeakMap<MirrorCharge<Foot>, Phaser.Time.TimerEvent>();

choreo<MirrorPeelBeat<Foot, Pizza>>('mirrorpeel', {
  enter: ({ f, ab: _ab }, v) => {
    // its look is your own peel, mirrored and darkened, with the mirror's angry eyes over it
    const k = f.type.scale;
    const overlay = v.sc.add.image(0, -112 * k, 'peel').setOrigin(0.5, 100 / 360).setAngle(180).setFlipX(true).setScale(1.06 * k).setTint(0x8a70c8).setAlpha(0.92);
    const eyes = v.sc.add.image(0, -118 * k, 'p_mirroreyes').setScale(0.9 * k);
    f.root.add([overlay, eyes]);
    const ring = v.sc.add.graphics();
    v.fxLayer.add(ring);
    mirrorPics.set(f, { overlay, eyes, ring });
    fightMusic(v, 'music_boss_mirrorpeel');
    // the entrance: it steps out of a mirror
    screenGlitch(v.sc, 900, 1);
    v.flash(260, 176, 107, 255);
    v.sfx('sfx_mirrorpeel_enter');
    v.quip(f.x, 300, 'YOU, BUT BETTER.', '#c8a8ff', 46);
  },
  knows: ({ f, ab }, v) => v.quip(f.x, 340, `IT KNOWS ${ab.name.toUpperCase()}!`, hexStr(ab.color), 38),
  ringGone: ({ f }) => {
    const pic = mirrorPics.get(f);
    if (!pic) return;
    pic.ring?.destroy();
    pic.ring = null;
  },
  charge: ({ f, ab }, v) => {
    v.quip(f.x, Math.max(SAFE_TOP + 30, f.cy - 170), `MIRROR ${ab.name.toUpperCase()}!`, hexStr(ab.color), 44);
    v.sfx('sfx_mirrorpeel_charge');
  },
  ring: ({ c }, v) => {
    const { f, ab, need, sec, t0 } = c;
    const pic = mirrorPics.get(f);
    const tick = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        const ring = pic?.ring;
        if (!ring || !f.alive) return;
        const k = Math.min(1, (v.now() - t0) / sec);
        const left = Number(f.brain.windup ?? 0);
        ring.clear();
        ring.lineStyle(22, 0x08060c, 0.7).beginPath().arc(f.cx, f.cy, 150 * f.scale * 0.55, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).strokePath();
        ring.lineStyle(14, ab.color, 1).beginPath().arc(f.cx, f.cy, 150 * f.scale * 0.55, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).strokePath();
        // pips: smacks still needed to cancel it
        for (let i = 0; i < need; i++) {
          const on = i < need - left;
          const py = Math.max(SAFE_TOP + 30, f.cy - 150 * f.scale * 0.55 - 34);
          ring.fillStyle(0x2a1810, 0.8).fillCircle(f.cx - (need - 1) * 22 + i * 44, py, 16);
          ring.fillStyle(on ? 0x7dff9a : 0xffffff, on ? 1 : 0.6).fillCircle(f.cx - (need - 1) * 22 + i * 44, py, 11);
        }
      },
    });
    ringTicks.set(c, tick);
    f.tint(ab.color);
  },
  ringOff: ({ c }) => {
    ringTicks.get(c)?.remove();
    mirrorPics.get(c.f)?.ring?.clear();
    c.f.tint(null);
  },
  broken: (_e, v) => v.sfx('sfx_mirrorpeel_interrupt'),
  fired: ({ ab }, v) => {
    v.sfx('sfx_mirrorpeel_fire');
    v.flash(160, (ab.color >> 16) & 255, (ab.color >> 8) & 255, ab.color & 255);
    v.shake(300, 0.008);
    v.quip(960, 380, `${ab.name.toUpperCase()}… REFLECTED!`, hexStr(ab.color), 52);
  },
  struck: ({ f, p, ab }, v) => {
    v.fx.lightning(f.cx, f.cy, p.x, p.surfaceY - 20);
    v.fx.ring(p.x, p.surfaceY - 10, ab.color, 1, 0.4);
    if (ab.vfx === 'frost') v.fx.frost(p.x, p.surfaceY - 30);
    else if (ab.vfx === 'fire') v.fx.burn(p.x, p.surfaceY - 30);
  },
  selfHeal: ({ f }, v) => {
    v.fx.healBurst(f.cx, f.cy);
    v.quip(f.x, f.cy - 160, 'IT HEALS ITSELF!', '#7dff9a', 34);
  },
  echo: (_e, v) => v.sfx('sfx_mirrorpeel_echo'),
  copyLanded: (_e, v) => v.sfx('sfx_mirrorpeel_land'),
  beatYourself: ({ f }, v) => {
    v.sfx('sfx_mirrorpeel_interrupt');
    v.quip(f.x, f.cy - 190, 'YOU BEAT YOURSELF!', '#7dff9a', 40);
  },
  everyMove: (_e, v) => v.quip(960, 420, 'EVERY MOVE YOU MAKE…', '#c8a8ff', 48),
  died: ({ f }, v) => {
    // the mirror breaks
    v.sfx('sfx_mirrorpeel_death');
    screenGlitch(v.sc, 700, 1);
    shatter(v, f.cx, f.cy, 26);
    v.flash(240, 220, 200, 255);
    const pic = mirrorPics.get(f);
    pic?.overlay.destroy();
    pic?.eyes.destroy();
  },
});

// ——— 38. THE SOLE PROPRIETOR ———

function say(v: Arena, f: Foot, msg: string): void {
  v.sfx('sfx_soleprop_voice');
  // beside him (left of centre when he's on the right), so he stays in view while he talks
  const side = f.x > 960 ? -1 : 1;
  const bubble = v.sc.add.container(f.x + side * 470, Math.max(SAFE_TOP + 90, f.cy - 120));
  const txt = v.sc.add.text(0, 0, msg, { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '40px', color: '#2a1810', align: 'center', wordWrap: { width: 620 } }).setOrigin(0.5);
  const g = v.sc.add.graphics();
  const w = txt.width + 60;
  const hh = txt.height + 40;
  g.fillStyle(0xfff6e2, 1).fillRoundedRect(-w / 2, -hh / 2, w, hh, 26);
  g.lineStyle(7, 0x2a1810, 1).strokeRoundedRect(-w / 2, -hh / 2, w, hh, 26);
  // the tail points back at him
  const tx = -side * (w / 2);
  g.lineStyle(7, 0x2a1810, 1).strokeTriangle(tx, -18, tx, 18, tx - side * 44, 30);
  g.fillStyle(0xfff6e2, 1).fillTriangle(tx + side * 6, -16, tx + side * 6, 16, tx - side * 40, 28);
  bubble.add([g, txt]);
  bubble.setScale(0.3);
  v.fxLayer.add(bubble);
  v.sc.tweens.add({ targets: bubble, scale: 1, duration: 220, ease: 'Back.Out' });
  v.sc.tweens.add({ targets: bubble, alpha: 0, duration: 250, delay: 2100, onComplete: () => bubble.destroy() });
}

const deeds = new WeakMap<Deed, Phaser.GameObjects.Image>();

/** His gold pocket watch, top right, while the shift runs (one fight at a time: it goes with the fight). */
let watch: { box: Phaser.GameObjects.Container; hands: Phaser.GameObjects.Graphics; secs: Phaser.GameObjects.Text } | null = null;

choreo<SolePropBeat<Foot>>('soleprop', {
  enter: ({ f }, v) => {
    fightMusic(v, 'music_boss_soleprop');
    v.sfx('sfx_soleprop_enter');
    v.flash(500, 255, 210, 63);
    v.shake(900, 0.008);
    // he talks once the phase banner has gone (on the scene's own time, as he always did)
    v.sc.time.delayedCall(4900, () => f.alive && say(v, f, "SO. YOU'RE THE ONE SMACKING MY STAFF."));
    v.sc.time.delayedCall(7100, () => f.alive && say(v, f, 'I OWN EVERY PIZZERIA IN EVERY WORLD. NOW I OWN YOUR SHOP.'));
    v.sc.time.delayedCall(12300, () => f.alive && say(v, f, 'MY AGENTS WILL BE IN TOUCH.'));
  },
  deed: ({ d }, v) => {
    const deed = v.sc.add.image(960, 560, 'p_contract').setScale(0).setAngle(-4);
    v.fxLayer.add(deed);
    v.sfx('sfx_soleprop_cash');
    v.sc.tweens.add({ targets: deed, scale: 1, duration: 360, ease: 'Back.Out' });
    deeds.set(d, deed);
  },
  stamp: ({ d }, v) => {
    const deed = deeds.get(d);
    const stamp = v.sc.add.image(960, 600, 'p_sold').setScale(2.4).setAlpha(0);
    v.fxLayer.add(stamp);
    // (the stamp comes down on the clock, beside the fight's own 180 ms)
    clockOf(v.sc).tween({ targets: stamp, scale: 1, alpha: 1, duration: 180, ease: 'Quad.In' });
    v.sc.tweens.add({
      targets: deed ? [deed, stamp] : [stamp],
      alpha: 0,
      duration: 400,
      delay: 2000,
      onComplete: () => {
        deed?.destroy();
        stamp.destroy();
      },
    });
  },
  // (the office answers: the ticker spikes, papers burst off the desk; scene-soleprop.ts listens)
  sold: (_e, v) => {
    v.sfx('sfx_soleprop_stamp');
    v.shake(400, 0.014);
    v.rumble(1, 300);
    v.banner('SHOP BOUGHT OUT!', 'The next shop: every price doubled', 'boss');
  },
  leave: ({ f }, v) => {
    v.sfx('sfx_soleprop_leave');
    screenGlitch(v.sc, 700, 0.9);
    v.fx.ring(f.cx, f.cy, 0xffd23f, 3, 0.5);
  },
  agents: (_e, v) => {
    // his gold pocket watch hangs top right, counting down your shift
    const box = v.sc.add.container(1790, 330).setScale(0);
    const img = v.sc.add.image(0, 0, 'p_watch').setScale(0.6);
    const hands = v.sc.add.graphics();
    const secs = v.sc.add.text(0, 118, '60', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '46px', color: '#ffe28a', stroke: '#2a1810', strokeThickness: 10 }).setOrigin(0.5);
    const lbl = v.sc.add.text(0, -122, 'SURVIVE', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '30px', color: '#fff6e2', stroke: '#2a1810', strokeThickness: 8 }).setOrigin(0.5);
    box.add([img, hands, secs, lbl]);
    v.fxLayer.add(box);
    v.sc.tweens.add({ targets: box, scale: 1, duration: 400, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: box, angle: { from: -6, to: 6 }, duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    watch = { box, hands, secs };
    v.banner('COLLECTION AGENTS!', `Survive ${SURVIVE_SEC} seconds`, 'boss');
  },
  watchGone: (_e, v) => {
    if (!watch) return;
    const w = watch.box;
    watch = null;
    v.sc.tweens.add({ targets: w, scale: 0, alpha: 0, duration: 300, onComplete: () => w.destroy(true) });
  },
  // (the grandfather clock in his office ticks the shift round with it: scene-soleprop.ts listens)
  second: ({ s }, v) => {
    const secs = watch?.secs;
    secs?.setText(String(s));
    if (s <= 10 && s > 0) {
      v.sfx('sfx_soleprop_clock', { volume: 0.9 });
      if (secs) v.sc.tweens.add({ targets: secs, scale: { from: 1.4, to: 1 }, duration: 200 });
    }
  },
  shift: ({ f, k, left, s }) => {
    const hands = watch?.hands;
    if (hands) {
      hands.clear();
      hands.lineStyle(7, 0x2a1810, 1).lineBetween(0, 7, Math.sin(k * Math.PI * 2) * 40, 7 - Math.cos(k * Math.PI * 2) * 40);
      hands.lineStyle(4, 0xe5242f, 1).lineBetween(0, 7, Math.sin(k * Math.PI * 24) * 52, 7 - Math.cos(k * Math.PI * 24) * 52);
    }
    // the boss bar is the clock
    ui.hud.setBoss(f.type.name, left / SURVIVE_SEC, 1, 1);
    ui.hud.setBossMove('SURVIVE', `${s}s left · his agents are after your slices`);
  },
  agent: ({ f, id, first }, v) => {
    f.setPhaseAura(0xffd23f);
    v.sfx('sfx_soleprop_agent', { throttle: 400 });
    if (first) v.quip(Phaser.Math.Clamp(f.x, 300, 1620), SAFE_TOP + 60, `AGENT: ${FOOT_BY_ID[id].name.toUpperCase()}`, '#ffd23f', 30);
  },
  // (his clock strikes twelve, the ticker reads it, papers burst off the desk: scene-soleprop.ts listens)
  shiftOver: (_e, v) => {
    v.sfx('sfx_soleprop_bell');
    v.banner('SHIFT OVER!', "He'll see you at the First Pizzeria", 'clear');
  },
  cantAfford: ({ f }, v) => v.quip(f.x, f.cy - 140, "YOU CAN'T AFFORD ME.", '#ffd23f', 34),
});

// ——— 39. THE GHOST OF FEET FUTURE ———

/** The future peel and its dotted line (one fight at a time: they go with the fight). */
let future: { img: Phaser.GameObjects.Image; line: Phaser.GameObjects.Graphics } | null = null;

interface PrintPic {
  print: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  tick: Phaser.Time.TimerEvent;
  foot?: Phaser.GameObjects.Image;
}
const prints = new WeakMap<Print, PrintPic>();

choreo<GhostFutureBeat<Foot>>('ghostfuture', {
  enter: ({ f, x, y }, v) => {
    const img = v.sc.add.image(x, y, 'peel').setOrigin(0.5, 100 / 360).setScale(0.55).setAngle(-28).setTintFill(0xdff4ff).setAlpha(0);
    const line = v.sc.add.graphics();
    v.fxLayer.add([line, img]);
    future = { img, line };
    fightMusic(v, 'music_boss_ghostfuture');
    v.sfx('sfx_ghostfuture_enter');
    screenGlitch(v.sc, 700, 0.7);
    // it arrives as a smear of afterimages, the future catching up with the present
    for (let i = 1; i <= 4; i++) {
      const ghost = v.sc.add
        .image(f.x + i * 120, 360, `foot_${f.type.id}`)
        .setScale(f.scale / (f.type.scale * f.meta.textures.res))
        .setAlpha(0.35 / i)
        .setTint(0xbfe6ff);
      v.fxLayer.add(ghost);
      v.sc.tweens.add({ targets: ghost, x: f.x, alpha: 0, duration: 700 + i * 120, onComplete: () => ghost.destroy() });
    }
    v.quip(f.x, 300, "I'VE SEEN HOW THIS ENDS.", '#bfe6ff', 44);
  },
  futureGone: () => {
    future?.img.destroy();
    future?.line.destroy();
    future = null;
  },
  foresight: ({ f, o }, v) => {
    const { peel: p, pred, foreseen } = o;
    // the future peel: where it thinks you're going
    if (o.shown && future) {
      const { img, line } = future;
      const show = Math.hypot(pred.x - p.x, pred.y - p.y) > 30 || foreseen;
      img.setPosition(pred.x, pred.y).setAlpha(show ? (foreseen ? 0.8 : 0.5) : 0.15);
      line.clear();
      if (show) {
        line.lineStyle(4, 0xbfe6ff, 0.5);
        const n = 8;
        for (let i = 0; i < n; i += 2) line.lineBetween(p.x + ((pred.x - p.x) * i) / n, p.y + ((pred.y - p.y) * i) / n, p.x + ((pred.x - p.x) * (i + 1)) / n, p.y + ((pred.y - p.y) * (i + 1)) / n);
      }
    }
    // foreseen: it shimmers out of reach
    imgOf(f).setAlpha(foreseen ? 0.32 + Math.sin(v.now() * 30) * 0.08 : 0.88);
  },
  print: ({ fp }, v) => {
    const { x, y, tell, t0 } = fp;
    const print = v.sc.add.image(x, y, 'p_futureprint').setScale(0.2).setAlpha(0);
    const ring = v.sc.add.graphics();
    v.fxLayer.add([ring, print]);
    v.sfx('sfx_ghostfuture_mark', { throttle: 120 });
    v.sc.tweens.add({ targets: print, scale: 0.75, alpha: 0.9, duration: 260, ease: 'Back.Out' });
    const R = 120;
    const tick = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        const k = Math.min(1, (v.now() - t0) / tell);
        ring.clear();
        ring.lineStyle(8, 0x2a1810, 0.5).strokeCircle(x, y, R + 4);
        ring.lineStyle(5, 0xbfe6ff, 0.9).strokeCircle(x, y, R);
        ring.fillStyle(0xbfe6ff, 0.12 + 0.2 * k).fillCircle(x, y, R * k);
      },
    });
    prints.set(fp, { print, ring, tick });
  },
  printGone: ({ fp }) => {
    const pic = prints.get(fp);
    if (!pic) return;
    pic.tick.remove();
    pic.ring.destroy();
    pic.print.destroy();
  },
  paleFoot: ({ f, fp }, v) => {
    // the pale foot from the future lands (on the clock, beside the fight's own 140 ms)
    const { x, y } = fp;
    const foot = v.sc.add
      .image(x, y - 420, `foot_${f.type.id}`)
      .setOrigin(0.5, 0.85)
      .setScale((0.7 * f.scale) / (f.type.scale * f.meta.textures.res))
      .setAlpha(0.75)
      .setTint(0xdff4ff);
    v.fxLayer.add(foot);
    clockOf(v.sc).tween({ targets: foot, y, duration: 140, ease: 'Quad.In' });
    const pic = prints.get(fp);
    if (pic) pic.foot = foot;
  },
  stamped: ({ fp }, v) => {
    v.sfx('sfx_ghostfuture_stomp');
    v.fx.ring(fp.x, fp.y, 0xbfe6ff, 1.4, 0.5);
    v.shake(160, 0.006);
    const foot = prints.get(fp)?.foot;
    if (foot) v.sc.tweens.add({ targets: foot, alpha: 0, scaleX: 0.7, scaleY: 0.4, duration: 300, onComplete: () => foot.destroy() });
  },
  paradox: (_e, v) => v.sfx('sfx_ghostfuture_paradox'),
  rewind: (_e, v) => {
    v.sfx('sfx_ghostfuture_rewind');
    screenGlitch(v.sc, 500, 0.6);
    v.quip(960, SAFE_TOP + 90, 'REWIND!', '#bfe6ff', 46);
  },
  foreseen: ({ f }, v) => {
    v.sfx('sfx_ghostfuture_foresee', { throttle: 120 });
    v.quip(f.x, f.cy - 150, 'FORESEEN!', '#bfe6ff', 36);
    v.fx.ring(f.cx, f.cy, 0xbfe6ff, 0.8, 0.8);
  },
  overload: ({ f }, v) => v.quip(f.x, f.cy - 200, 'TOO MANY FUTURES!', '#7dff9a', 40),
  died: ({ f }, v) => {
    v.sfx('sfx_ghostfuture_death');
    screenGlitch(v.sc, 600, 0.8);
    for (let i = 0; i < 14; i++) v.fx.glint(f.cx + (crand() - 0.5) * 200, f.cy + (crand() - 0.5) * 200, 2);
    v.fx.puff(f.cx, f.cy, 16);
  },
});

// ——— 40. THE SOLE PROPRIETOR UNBOUND ———

/** One peel's ability, as a quick burst on the boss (the Last Slice montage). */
function burstOf(v: Arena, f: Foot, ab: Ability): void {
  const x = f.cx + (crand() - 0.5) * 140;
  const y = f.cy + (crand() - 0.5) * 100;
  switch (ab.vfx) {
    case 'frost':
      v.fx.frost(x, y);
      break;
    case 'fire':
      for (let i = 0; i < 3; i++) v.fx.burn(x + (crand() - 0.5) * 80, y);
      break;
    case 'zap':
      v.fx.lightning(x - 300, y - 400, x, y);
      break;
    case 'gold':
      v.fx.glint(x, y, 6);
      break;
    case 'heal':
      v.fx.healBurst(x, y);
      break;
    case 'wind':
      v.fx.ring(x, y, ab.color, 1.2, 0.4);
      break;
    case 'ink':
      v.fx.splat(x, y, true);
      break;
    case 'rain':
      v.fx.explosion(x, y, 80);
      break;
    case 'slam':
      v.fx.explosion(x, y, 160);
      break;
    default:
      v.fx.impact(x, y, true);
  }
  v.fx.ring(x, y, ab.color, 0.8, 0.8);
  v.flash(90, (ab.color >> 16) & 255, (ab.color >> 8) & 255, ab.color & 255);
  v.shake(100, 0.006);
  f.flash(0xffffff, 60);
}

interface GazePic {
  eyes: Phaser.GameObjects.Image[];
  beam: Phaser.GameObjects.Graphics;
  tick?: Phaser.Time.TimerEvent;
}
const gazes = new WeakMap<Gaze<Foot, Pizza>, GazePic>();
const holes = new WeakMap<Hole, Phaser.GameObjects.Image>();
/** Where each pizza he ate sat on the table (it flies back there). */
const homeY = new WeakMap<Pizza, number>();
/** His chewing clock round the last pizza (one fight at a time: it goes with the fight). */
let chewRing: Phaser.GameObjects.Graphics | null = null;

choreo<UnboundBeat<Foot, Pizza>>('soleunbound', {
  enter: ({ f }, v) => {
    v.sfx('sfx_soleunbound_enter');
    v.flash(600, 255, 120, 220);
    v.shake(1200, 0.014);
    v.rumble(1, 800);
    screenGlitch(v.sc, 1000, 1);
    v.quip(960, 300, 'YOUR TABLE IS MINE.', '#ffd23f', 60);
    v.sc.time.delayedCall(1200, () => f.alive && comic(v, 760, 420, 'ACT I: COMICS', '#ffd23f'));
  },
  // (the Dawn of Time answers each phase: the tear in the sky, frost, stone, the pull of the hole, the frozen sun
  // straining; scene-soleunbound.ts listens)
  act: () => {},
  actCard: ({ phase }, v) => {
    if (phase === 2) {
      v.flash(300, 160, 220, 255);
      comic(v, 960, 420, 'ACT II: FROST AND FIRE', '#9ad8ff');
    } else if (phase === 3) {
      v.flash(300, 230, 230, 220);
      comic(v, 960, 420, 'ACT III: THE GAZE', '#e8e0c8');
    } else if (phase === 4) {
      screenGlitch(v.sc, 900, 1);
      comic(v, 960, 420, 'ACT IV: THE VOID', '#c8a8ff');
    }
  },
  fist: (_e, v) => v.sfx('sfx_soleunbound_fist'),
  pow: ({ p }, v) => comic(v, p.x, p.surfaceY - 260, 'POW!', '#7dff9a'),
  krak: ({ p }, v) => {
    v.sfx('sfx_soleunbound_krak');
    comic(v, p.x, p.surfaceY - 180, 'KRAK!');
  },
  // comic-book hits in the first act
  smacked: ({ f }, v) => {
    if (crand() < 0.18) comic(v, f.cx + (crand() - 0.5) * 200, f.cy - 100, cpick(['BAM!', 'POW!', 'WHAM!', 'ZOK!'])!, '#ffd23f');
  },
  frost: (_e, v) => v.sfx('sfx_soleunbound_frost'),
  thawed: ({ p }, v) => v.fx.ring(p.x, p.surfaceY - 40, 0x9ad8ff, 1, 0.4),
  fire: (_e, v) => v.sfx('sfx_soleunbound_fire'),
  burn: ({ p }, v) => v.fx.burn(p.x, p.surfaceY - 30),
  putOut: ({ p }, v) => v.fx.puff(p.x, p.surfaceY - 60, 12),
  gaze: ({ gz }, v) => {
    const f = gz.f;
    v.sfx('sfx_soleunbound_gaze');
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 200), 'HIS EYES GLOW…', '#9affd0', 40);
    const eyes = [-1, 1].map((s) => {
      const e = v.sc.add.image(f.cx + s * 44, f.cy - 40, 'glow').setTint(0x9affd0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5).setAlpha(0);
      v.fxLayer.add(e);
      v.sc.tweens.add({ targets: e, alpha: 1, scale: 0.9, duration: 500, yoyo: true, repeat: -1 });
      return e;
    });
    const beam = v.sc.add.graphics();
    v.fxLayer.addAt(beam, 0);
    gazes.set(gz, { eyes, beam });
  },
  gazeTick: ({ gz }, v) => {
    const pic = gazes.get(gz);
    if (!pic) return;
    const { f, p, tell, t0 } = gz;
    const { eyes, beam } = pic;
    pic.tick = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        const k = Math.min(1, (v.now() - t0) / tell);
        beam.clear();
        beam.lineStyle(10 + 26 * k, 0x9affd0, 0.15 + 0.35 * k).lineBetween(f.cx, f.cy - 40, p.x, p.surfaceY - 20);
        beam.lineStyle(4, 0xffffff, 0.4 + 0.5 * k).lineBetween(f.cx, f.cy - 40, p.x, p.surfaceY - 20);
        for (const e of eyes) e.setPosition(f.cx + (e.x > f.cx ? 44 : -44), f.cy - 40);
      },
    });
  },
  gazeEnd: ({ gz }) => {
    const pic = gazes.get(gz);
    if (!pic) return;
    pic.tick?.remove();
    pic.beam.destroy();
    pic.eyes.forEach((e) => e.destroy());
  },
  reflected: ({ gz }, v) => v.fx.lightning(gz.shieldX, 560, gz.f.cx, gz.f.cy),
  greyed: ({ f }, v) => {
    f.tint(0xa0a0a0);
    v.sc.time.delayedCall(1600, () => f.alive && f.tint(null));
  },
  stoneGaze: (_e, v) => v.sfx('sfx_soleunbound_stone'),
  petrified: ({ p, ms }, v) => {
    const img = imgOf(p);
    img.setTint(0x9a9a9a);
    v.sc.time.delayedCall(ms, () => img.active && img.clearTint());
  },
  hole: ({ o }, v) => {
    v.sfx('sfx_soleunbound_hole');
    screenGlitch(v.sc, 500, 0.6);
    const img = v.sc.add.image(o.x, o.y, 'p_blackhole').setScale(0).setAlpha(0.95);
    v.underLayer.add(img);
    v.sc.tweens.add({ targets: img, scale: 0.85, duration: 500, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: img, angle: 360, duration: 3000, repeat: -1 });
    holes.set(o, img);
  },
  // (everything floating in the arena is dragged towards it, and let go: scene-soleunbound.ts listens)
  holeOpen: () => {},
  holeClosed: () => {},
  holeGone: ({ o, collapsed }, v) => {
    const img = holes.get(o);
    if (img) {
      v.sc.tweens.killTweensOf(img);
      v.sc.tweens.add({ targets: img, scale: 0, angle: img.angle + 540, duration: 400, ease: 'Back.In', onComplete: () => img.destroy() });
    }
    if (collapsed) {
      v.fx.ring(o.x, o.y, 0xb06bff, 2, 0.6);
      v.shake(300, 0.01);
    }
  },
  swallowed: ({ p, o }, v) => {
    const sl = v.sc.add.image(p.x, p.surfaceY - 20, `slice_${p.type.id}`).setScale(0.5);
    v.fxLayer.add(sl);
    v.sc.tweens.add({ targets: sl, x: o.x, y: o.y, scale: 0, angle: 540, duration: 600, ease: 'Quad.In', onComplete: () => sl.destroy() });
  },
  heartbeat: (_e, v) => {
    void audio.music(v.sc, ['music_heartbeat', 'music_boss'], 1800);
  },
  gulp: ({ f, p }, v) => {
    homeY.set(p, p.root.y);
    v.sfx('sfx_soleunbound_eat');
    v.shake(250, 0.01);
    v.quip(p.x, p.surfaceY - 160, 'GULP!', '#ff4fd8', 48);
    v.sc.tweens.add({ targets: p.root, x: f.cx, y: f.cy, scaleX: 0.1, scaleY: 0.1, alpha: 0, duration: 420, ease: 'Back.In', onComplete: () => p.root.setVisible(false) });
  },
  lastSlice: (_e, v) => v.banner('THE LAST SLICE', 'Every peel on the wall lends you its power', 'phase'),
  gather: (_e, v) => {
    v.sfx('sfx_soleunbound_gather');
    const wall = finaleOf(v.sc)?.wallImgs ?? [];
    wall.forEach((w, i) => {
      v.sc.time.delayedCall(i * 40, () => {
        if (!w.img.active) return;
        w.img.setTint(0xfff2a0);
        v.sc.tweens.add({ targets: w.img, scale: 1.25, duration: 160, yoyo: true });
      });
    });
  },
  goldUp: (_e, v) => {
    v.quip(960, 330, 'SMACK THE GOLDEN PEEL!', '#ffd23f', 50);
    chewRing = v.sc.add.graphics();
    v.fxLayer.add(chewRing);
  },
  chew: ({ p, k }) => {
    if (!chewRing) return;
    chewRing.clear();
    chewRing.lineStyle(16, 0x2a1810, 0.6).beginPath().arc(p.x, p.surfaceY - 10, 150, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).strokePath();
    chewRing.lineStyle(9, 0xff4fd8, 1).beginPath().arc(p.x, p.surfaceY - 10, 150, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).strokePath();
  },
  chewClear: () => chewRing?.clear(),
  chewGone: () => {
    chewRing?.destroy();
    chewRing = null;
  },
  bite: (_e, v) => v.sfx('sfx_soleunbound_eat'),
  holdOn: ({ p }, v) => v.quip(p.x, p.surfaceY - 160, 'HOLD ON!', '#7dff9a', 44),
  // (the hand-over: the peels on the wall as far as it's drawn, the equipped one first)
  montage: ({ m }, v) => {
    m.ids = (finaleOf(v.sc)?.wallImgs ?? []).map((w) => w.id);
  },
  montagePeel: ({ f, id, i }, v) => {
    const ab = abilityFor(id);
    const from = finaleOf(v.sc)?.wallImgs.find((w) => w.id === id)?.img;
    const fx0 = from ? from.parentContainer.x + from.x : 960;
    const fy0 = from ? from.parentContainer.y + from.y : 600;
    const key = peelThumbKey(v.sc, id, 104);
    const flyer = v.sc.add.image(fx0, fy0, key).setScale(0.9);
    v.fxLayer.add(flyer);
    v.sfx('sfx_soleunbound_montage', { throttle: 60 });
    v.sc.tweens.add({
      targets: flyer,
      x: f.cx + (crand() - 0.5) * 120,
      y: f.cy + (crand() - 0.5) * 80,
      angle: 360,
      scale: 1.3,
      duration: 220,
      ease: 'Quad.In',
      onComplete: () => {
        flyer.destroy();
        burstOf(v, f, ab);
        // the names fan out across five columns and three rows, so a quick burst still reads (they piled up)
        v.quip(f.cx + ((i % 5) - 2) * 250, f.cy - 150 - (Math.floor(i / 5) % 3) * 56, ab.name.toUpperCase(), hexStr(ab.color), 30);
      },
    });
  },
  smackHim: ({ f }, v) => {
    f.tint(0xfff2a0);
    v.flash(300, 255, 242, 160);
    v.banner('SMACK HIM FOR GOOD!', 'One smack. Make it count.', 'clear');
  },
  wallDim: (_e, v) => {
    for (const w of finaleOf(v.sc)?.wallImgs ?? []) if (w.img.active) w.img.clearTint();
  },
  forGood: ({ f }, v) => {
    v.sfx('sfx_soleunbound_final');
    v.shake(900, 0.02);
    v.rumble(1, 900);
    v.flash(400, 255, 255, 255);
    comic(v, f.cx, f.cy - 120, 'FOR GOOD!', '#ffd23f');
  },
  // (the tear in the sky seals and the sun breaks free: scene-soleunbound.ts listens)
  beaten: () => {},
  died: ({ f }, v) => {
    // the sole cracks open into light, and the pizzas he ate come flying back out
    v.sfx('sfx_soleunbound_crack');
    audio.stop('music', 1500);
    const x = f.cx;
    const y = f.cy;
    const rays = v.sc.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    v.fxLayer.add(rays);
    const st = { k: 0 };
    v.sc.tweens.add({
      targets: st,
      k: 1,
      duration: 1800,
      ease: 'Quad.In',
      onUpdate: () => {
        rays.clear();
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + st.k * 0.6;
          const len = 200 + st.k * 1800;
          rays.fillStyle(i % 2 ? 0xfff2a0 : 0xffffff, 0.25 + st.k * 0.4);
          rays.beginPath();
          rays.moveTo(x, y);
          rays.lineTo(x + Math.cos(ang - 0.06) * len, y + Math.sin(ang - 0.06) * len);
          rays.lineTo(x + Math.cos(ang + 0.06) * len, y + Math.sin(ang + 0.06) * len);
          rays.closePath();
          rays.fillPath();
        }
      },
      onComplete: () => v.sc.tweens.add({ targets: rays, alpha: 0, duration: 900, onComplete: () => rays.destroy() }),
    });
    // jagged cracks of light across the sole
    const cracks = v.sc.add.graphics();
    v.fxLayer.add(cracks);
    for (let i = 0; i < 6; i++) {
      let cx = x;
      let cy = y;
      const ang0 = crand() * Math.PI * 2;
      cracks.lineStyle(10, 0xfff2a0, 1).beginPath().moveTo(cx, cy);
      for (let k = 0; k < 5; k++) {
        const ang = ang0 + (crand() - 0.5) * 0.9;
        cx += Math.cos(ang) * 50;
        cy += Math.sin(ang) * 50;
        cracks.lineTo(cx, cy);
      }
      cracks.strokePath();
    }
    v.sc.tweens.add({ targets: cracks, alpha: 0, duration: 1600, delay: 600, onComplete: () => cracks.destroy() });
    v.flash(900, 255, 255, 240);
    screenGlitch(v.sc, 1200, 1);
  },
  freed: ({ f, p }, v) => {
    v.sc.tweens.killTweensOf(p.root);
    p.root.setVisible(true).setPosition(f.cx, f.cy);
    v.sc.tweens.add({ targets: p.root, x: p.x, y: homeY.get(p) ?? p.root.y, alpha: 1, scaleX: 1, scaleY: 1, duration: 700, delay: 500, ease: 'Back.Out' });
  },
  free: (_e, v) => v.quip(960, 380, 'THE PIZZAS ARE FREE!', '#ffd23f', 60),
});
