// The choreography of Zeus's fight (src/core/bosses/zeus.ts), played from his beats. Looks only: nothing here changes
// the state, apart from two hand-overs the fight reads back as it always did: a storm cloud rattles on a Phaser tween
// of its place, and the peacock gems circle by an angle this view's scene timer turns (`Crown.ang`). Cosmetic
// randomness is crand.
//
// His arena, the Storm Throne (src/content/art/scene-zeus.ts), listens to these beats too (`BossViews.on`): every
// bolt, an Olympian called, the crown settling and going.

import Phaser from 'phaser';
import { W } from '../../../config';
import { SAFE_TOP } from '../../../core/bosses/nzkit';
import type { Cloud, Crown, Helm, Wave, ZeusBeat } from '../../../core/bosses/zeus';
import { clockOf } from '../../../core/clock';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { propImage } from './kit';
import { cameo, scatter, shatter, timerRing } from './nzkit';

/** A thunderbolt from the sky down to (x, y). */
function strikeAt(v: Arena, x: number, y: number): void {
  v.fx.lightning(x + (crand() - 0.5) * 80, -20, x, y);
  v.fx.lightning(x + (crand() - 0.5) * 120, -20, x, y);
  v.fx.ring(x, y, 0x9fd8ff, 1.2, 0.4);
  v.flash(90, 220, 236, 255);
  v.shake(180, 0.008);
}

const cols = new WeakMap<Cloud, Phaser.GameObjects.Graphics>();
/** Poseidon's wave's picture; `kept` once it sinks or sweeps (those beats come straight after the fight's waveGone,
 *  which then leaves the picture to them). */
const waves = new WeakMap<Wave, { wave: Phaser.GameObjects.Image; ring?: () => void; kept?: boolean }>();
const helms = new WeakMap<Helm, { roar: Phaser.Time.TimerEvent; ring?: () => void }>();
const crowns = new WeakMap<Crown, { crown: Phaser.GameObjects.Image; follow: Phaser.Time.TimerEvent }>();

const MEDAL: Record<string, [string, string, string, string]> = {
  poseidon: ['p_nz_medal_poseidon', 'POSEIDON!', '#7fe0ff', 'sfx_zeus_poseidon'],
  ares: ['p_nz_medal_ares', 'ARES!', '#ff6a4a', 'sfx_zeus_ares'],
  hera: ['p_nz_medal_hera', 'HERA!', '#5fd0c0', 'sfx_zeus_hera'],
};

choreo<ZeusBeat<Foot, Pizza>>('zeus', {
  bolt: ({ x, y }, v) => strikeAt(v, x, y),
  deathBolt: ({ at }, v) => {
    at.x += (crand() - 0.5) * 300;
    at.y += (crand() - 0.5) * 200;
    strikeAt(v, at.x, at.y);
  },
  arrive: (_e, v) => v.flash(500, 200, 220, 255),
  cloud: ({ c }, v) => {
    const { x, y } = c;
    v.sfx('sfx_zeus_charge', { throttle: 200 });
    const col = v.sc.add.graphics();
    v.underLayer.add(col);
    col.fillStyle(0x9fd8ff, 0.12).fillRoundedRect(x - 60, y, 120, c.bottom - y, 30);
    col.lineStyle(4, 0x9fd8ff, 0.5).strokeRoundedRect(x - 60, y, 120, c.bottom - y, 30);
    v.sc.tweens.add({ targets: col, alpha: { from: 0.4, to: 1 }, duration: 220, yoyo: true, repeat: -1 });
    cols.set(c, col);
  },
  // (its rattle moves where it's hit: on Phaser's time, as it always was)
  cloudRattle: ({ c, at }, v) => {
    v.sc.tweens.add({ targets: at, x: { from: c.x - 6, to: c.x + 6 }, duration: 90, yoyo: true, repeat: -1 });
  },
  cloudGone: ({ c }) => {
    cols.get(c)?.destroy();
  },
  cloudStrike: (_e, v) => v.sfx('sfx_zeus_bolt'),
  hurl: ({ f, line }, v) => {
    v.sfx('sfx_zeus_hurl');
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 190), line, '#9fd8ff', 36);
  },
  peelZapped: (_e, v) => v.sfx('sfx_zeus_bolt'),
  deflected: (_e, v) => v.sfx('sfx_zeus_deflect'),
  backAtYou: ({ f }, v) => v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 170), 'RIGHT BACK AT YOU!', '#7dff9a', 40),
  olympian: ({ who, side }, v) => {
    const [key, text, color, sfx] = MEDAL[who];
    cameo(v, key, side, SAFE_TOP + 120, text, color, sfx);
  },
  wave: ({ w }, v) => {
    const wave = v.sc.add.image(w.x + w.side * 60, 760, 'p_nz_wave').setOrigin(0.5, 1).setScale(0.3).setFlipX(w.side > 0).setAlpha(0.95);
    v.fxLayer.addAt(wave, 0);
    v.sc.tweens.add({ targets: wave, scale: 0.9, duration: w.sec * 1000, ease: 'Sine.In' });
    v.sc.tweens.add({ targets: wave, angle: { from: -2, to: 2 }, duration: 260, yoyo: true, repeat: -1 });
    waves.set(w, { wave });
  },
  tridentUp: ({ w }, v) => {
    const pic = waves.get(w);
    if (pic) pic.ring = timerRing(v, () => (w.live ? { x: w.x, y: 600 } : null), 130, 0x7fe0ff, () => 1 - (v.now() - w.t0) / w.sec);
  },
  // (the fight says the wave is gone just before it sinks or sweeps: waveGone leaves the picture for these to play on)
  waveSank: ({ w }, v) => {
    const pic = waves.get(w);
    if (!pic?.wave.active) return;
    pic.kept = true;
    const wave = pic.wave;
    v.sc.tweens.killTweensOf(wave);
    v.sc.tweens.add({ targets: wave, scaleY: 0, alpha: 0, duration: 500, ease: 'Quad.In', onComplete: () => wave.destroy() });
  },
  tridentBack: ({ w, f, ms }, v) => {
    const t = v.sc.add.image(w.x, 600, 'p_nz_trident').setScale(0.5);
    v.fxLayer.add(t);
    clockOf(v.sc).tween({ targets: t, x: f.cx, y: f.cy, angle: w.side * -540, duration: ms, ease: 'Quad.In', onComplete: () => t.destroy() });
  },
  returned: ({ f }, v) => v.fx.explosion(f.cx, f.cy, 120),
  returnedQuip: ({ f }, v) => v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 170), 'RETURN TO SENDER!', '#7dff9a', 40),
  sweep: ({ w }, v) => {
    v.sfx('sfx_zeus_wave');
    v.shake(700, 0.012);
    const pic = waves.get(w);
    if (!pic?.wave.active) return;
    pic.kept = true;
    const wave = pic.wave;
    v.sc.tweens.killTweensOf(wave);
    // (if the sweep is cut short, the fight over mid-wave, it still goes: a little after the sweep's 1.1 s)
    v.sc.time.delayedCall(1700, () => wave.active && wave.destroy());
  },
  waveAt: ({ w, wx }) => {
    const wave = waves.get(w)?.wave;
    if (wave?.active) wave.setPosition(wx, 820).setScale(1.1);
  },
  swept: ({ w }, v) => {
    const wave = waves.get(w)?.wave;
    if (wave?.active) v.sc.tweens.add({ targets: wave, alpha: 0, duration: 300, onComplete: () => wave.destroy() });
  },
  waveGone: ({ w }) => {
    const pic = waves.get(w);
    if (!pic) return;
    pic.ring?.();
    pic.ring = undefined;
    // (a sinking or sweeping wave's picture is theirs: the beat comes straight after this one; otherwise it goes now)
    queueMicrotask(() => !pic.kept && pic.wave.active && pic.wave.destroy());
  },
  helm: ({ h }, v) => {
    v.sfx('sfx_zeus_warcry');
    v.quip(W / 2, SAFE_TOP + 70, 'WAR!', '#ff6a4a', 60);
    const roar = v.sc.time.addEvent({ delay: 1600, loop: true, callback: () => h.live && v.fx.ring(h.x, h.y, 0xff4a2a, 1.4, 0.5) });
    helms.set(h, { roar });
  },
  helmUp: ({ h, prop }, v) => {
    const img = propImage(prop);
    if (img) v.sc.tweens.add({ targets: img, scale: { from: 0.6, to: 0.66 }, duration: 200, yoyo: true, repeat: -1 });
    const pic = helms.get(h);
    if (pic) pic.ring = timerRing(v, () => (h.live ? { x: h.x, y: h.y } : null), 120, 0xff6a4a, () => 1 - (v.now() - h.t0) / h.sec);
  },
  silenced: ({ h }, v) => scatter(v, h.x, h.y, 'shard', 8, { scale: 0.7, tints: [0xc9873a, 0xffd890] }),
  warCry: (_e, v) => {
    v.sfx('sfx_zeus_warcry');
    v.flash(260, 255, 90, 60);
    v.quip(W / 2, SAFE_TOP + 90, 'THE WAR CRY LANDS!', '#ff6a4a', 46);
  },
  helmGone: ({ h }) => {
    const pic = helms.get(h);
    if (!pic) return;
    pic.roar.remove();
    pic.ring?.();
  },
  crown: ({ f, c }, v) => {
    const top = () => ({ x: f.x, y: Math.max(SAFE_TOP + 40, f.y - f.meta.footHeight * f.type.scale * f.root.scaleY - 30) });
    const crown = v.sc.add.image(top().x, -200, 'p_nz_crown').setScale(0.5);
    v.fxLayer.add(crown);
    v.sc.tweens.add({ targets: crown, y: top().y, duration: 600, ease: 'Bounce.Out' });
    // (the gems circle by this angle, on the scene's time, as they always did)
    const follow = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        c.ang += 0.03;
        if (crown.active && !v.sc.tweens.isTweening(crown)) crown.setPosition(top().x, top().y);
      },
    });
    crowns.set(c, { crown, follow });
  },
  crownEnd: ({ c }) => {
    crowns.get(c)?.follow.remove();
  },
  crownBroke: ({ c }, v) => {
    const crown = crowns.get(c)?.crown;
    if (!crown) return;
    v.sfx('sfx_zeus_crown');
    scatter(v, crown.x, crown.y, 'shard', 12, { scale: 0.8, tints: [0xffd23f, 0x5fd0c0, 0x7a5aff] });
    crown.destroy();
  },
  crownFaded: ({ c }, v) => {
    const crown = crowns.get(c)?.crown;
    if (crown) v.sc.tweens.add({ targets: crown, alpha: 0, duration: 300, onComplete: () => crown.destroy() });
  },
  dethroned: ({ f }, v) => v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 170), 'DETHRONED!', '#7dff9a', 46),
  thunder: (_e, v) => v.sfx('sfx_zeus_thunder'),
  taunt: ({ f, t }, v) => {
    t.next = 12 + crand() * 6;
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 190), cpick(['I AM THE STORM.', 'YOU WERE ALWAYS MY PAWN.', 'OLYMPUS, TO ME!'])!, '#9fd8ff', 34);
  },
  death: ({ f }, v) => {
    shatter(v, f, { burst: 0x9fd8ff, tint: 0xf4f0e8, sfx: 'sfx_zeus_death', n: 12 });
    scatter(v, f.cx, f.cy, 'shard', 14, { scale: 0.8, tints: [0xffd23f, 0xf4f0e8] });
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 170), 'OLYMPUS… FALLS…', '#9fd8ff', 44);
  },
});
