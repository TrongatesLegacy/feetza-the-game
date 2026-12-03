// The choreography of the Stages 7–9 fights (src/core/bosses/act2a.ts): Dough Boy, Nonna's Slipper, the Pigeon King,
// the Gargoyle, the Jellyfish Flip-Flop and Kraken Toes, played from their beats. Looks only: nothing here changes the
// state, apart from two hand-overs the fights read back as they always did (the pointer Nonna's tug reads, the
// player's input; the tentacle's drawn height for its hit shape). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { clockOf } from '../../../core/clock';
import type { ClockTween } from '../../../core/clock';
import type { Act2aBeat, Counter, DoughBoyBeat, Drop2, GargoyleBeat, Ink, JellyfishBeat, KrakenBeat, NonnaBeat, PigeonKingBeat, RollPin, Snatch, Tentacle } from '../../../core/bosses/act2a';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { crand } from '../../../systems/cosmeticRandom';
import { choreo } from './index';
import { markImage, propImage } from './kit';

const FONT = 'Lilita One, Fredoka, sans-serif';

/** A quip kept clear of the boss bar's move line (the Fx clamp stops at y 230, which still touches it). */
function say(v: Arena, x: number, y: number, msg: string, color: string, size: number): void {
  v.quip(x, Math.max(300, y), msg, color, size);
}

/** Stops the kit's ±6° hit wobble on a prop (very visible on wide or tall ones) and puts it back square. */
function steady(v: Arena, img: Phaser.GameObjects.Image, scale: number): void {
  v.sc.tweens.killTweensOf(img);
  img.setAngle(0).setScale(scale);
}

// ——— the act's shared moments: the drop and the counter ———

interface DropPic {
  img: Phaser.GameObjects.Image;
  col: Phaser.GameObjects.Graphics;
  spin: ClockTween | null;
}
const drops = new WeakMap<Drop2, DropPic>();

interface CounterPic {
  box: Phaser.GameObjects.Container;
  num: Phaser.GameObjects.Text;
  ev: ClockTween;
}
const counters = new WeakMap<Counter, CounterPic>();

choreo<Act2aBeat>('act2a', {
  drop: ({ d }, v) => {
    const { x: tx, ty, top, look } = d;
    // the lane lights up from the drop point down to the pizza, in front of the boss but translucent
    const col = v.sc.add.graphics();
    v.fxLayer.add(col);
    const tint = look.tint ?? 0xffd23f;
    col.fillStyle(tint, 0.13).fillRoundedRect(tx - 60, top - 40, 120, ty - top + 60, 30);
    col.lineStyle(5, tint, 0.6).strokeRoundedRect(tx - 60, top - 40, 120, ty - top + 60, 30);
    v.sc.tweens.add({ targets: col, alpha: { from: 0.5, to: 1 }, duration: 300, yoyo: true, repeat: -1 });
    v.quip(tx, ty - 150, '!', look.color ?? '#ff8a6a', 60);
    const scale = look.scale ?? 0.8;
    const img = v.sc.add.image(tx, top, d.key).setScale(0);
    if (look.tint !== undefined && d.key === 'p_snowball') img.setTint(look.tint);
    v.fxLayer.add(img);
    v.sfx('sfx_warning', { volume: 0.35, rate: 1.3, throttle: 200 });
    if (look.startSfx) v.sfx(look.startSfx[0], look.startSfx[1]);
    v.sc.tweens.add({ targets: img, scale, duration: 220, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: img, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: Math.max(1, Math.round((d.warn * 1000) / 220) - 1) });
    drops.set(d, { img, col, spin: null });
  },
  dropFall: ({ d }, v) => {
    const pic = drops.get(d);
    v.sfx('sfx_whoosh', { volume: 0.5, rate: 0.7 });
    // (its spin is a look, beside the fall)
    if (pic) pic.spin = clockOf(v.sc).tween({ targets: pic.img, angle: 200, duration: d.fall * 1000, ease: 'Linear' });
  },
  dropAt: ({ d }) => {
    const img = drops.get(d)?.img;
    if (img) img.y = d.at.y;
  },
  dropDone: ({ d }, v) => {
    drops.get(d)?.col.destroy();
    // the target marker goes with it (it used to linger on the pizza after a smash)
    const ret = markImage(d.ret);
    if (ret?.active) {
      v.sc.tweens.killTweensOf(ret);
      v.sc.tweens.add({ targets: ret, alpha: 0, scale: ret.scale * 1.3, duration: 180, onComplete: () => ret.destroy() });
    }
  },
  dropGone: ({ d, fade }, v) => {
    const pic = drops.get(d);
    if (!pic) return;
    const { img } = pic;
    if (!fade) {
      img.destroy();
      return;
    }
    pic.spin?.stop();
    v.sc.tweens.add({ targets: img, alpha: 0, scale: img.scale * 0.6, duration: 200, onComplete: () => img.destroy() });
  },
  dropSmashed: ({ d }, v) => {
    const img = drops.get(d)?.img;
    if (!img) return;
    v.sc.tweens.killTweensOf(img);
    v.fx.impact(img.x, img.y, true);
    v.sfx('sfx_slap_2', { volume: 0.8 });
    v.quip(img.x, img.y - 70, 'SMASHED!', '#7dff9a', 34);
    v.sc.tweens.add({ targets: img, alpha: 0, scale: 0.2, y: img.y - 120, duration: 260, onComplete: () => img.destroy() });
  },
  dropLanded: ({ d }, v) => {
    v.fx.explosion(d.x, d.ty, 110);
    if (d.look.landSfx) v.sfx(d.look.landSfx, { throttle: 120 });
  },
  // a counter in the kit's badge style (dark disc, cream ring, big number) with a small caption under it, following
  // its boss each frame: the same look as the hit counters on props
  count: ({ c }, v) => {
    const box = v.sc.add.container(0, 0).setAlpha(0);
    const disc = v.sc.add.circle(0, 0, 30, 0x2a1810, 0.92).setStrokeStyle(4, 0xfff6e2);
    const num = v.sc.add.text(0, 1, '', { fontFamily: FONT, fontSize: '38px', color: '#fff6e2' }).setOrigin(0.5);
    const cap = v.sc.add.text(0, 44, c.caption, { fontFamily: FONT, fontSize: '20px', color: '#fff6e2', stroke: '#2a1810', strokeThickness: 6 }).setOrigin(0.5);
    box.add([disc, num, cap]);
    v.fxLayer.add(box);
    v.sc.tweens.add({ targets: box, alpha: 1, duration: 200 });
    const place = () => {
      const p = c.at();
      box.setPosition(Phaser.Math.Clamp(p.x, 120, 1800), Phaser.Math.Clamp(p.y, 300, 940));
    };
    place();
    const ev = clockOf(v.sc).timer({ delay: 16, loop: true, callback: () => c.live && place() });
    counters.set(c, { box, num, ev });
  },
  countSet: ({ c, first }, v) => {
    const pic = counters.get(c);
    if (!pic) return;
    if (!first) v.sc.tweens.add({ targets: pic.box, scale: { from: 1.35, to: 1 }, duration: 180 });
    pic.num.setText(String(c.n));
  },
  countGone: ({ c }, v) => {
    const pic = counters.get(c);
    if (!pic) return;
    pic.ev.remove();
    const { box } = pic;
    v.sc.tweens.add({ targets: box, alpha: 0, scale: 0.6, duration: 200, onComplete: () => box.destroy() });
  },
});

// ——— 13. Dough Boy ———

choreo<DoughBoyBeat<Foot>>('doughboy', {
  rise: ({ f, call }, v) => {
    v.fx.healBurst(f.cx, f.cy);
    v.sfx('sfx_doughboy_rise', { throttle: 800 });
    const sx = f.root.scaleX;
    const sy = f.root.scaleY;
    v.sc.tweens.add({ targets: f.root, scaleX: sx * 1.05, scaleY: sy * 1.08, duration: 240, yoyo: true, ease: 'Sine.InOut' });
    // the call-out sits under its sole, where the peel is (above it is behind the boss bar)
    if (call) say(v, f.x, f.y + 50, 'RISING! KEEP HITTING', '#7dff9a', 34);
  },
});

// ——— 14. Nonna's Slipper ———

const FRAMES = ['p_rollpin', 'p_rollpin1', 'p_rollpin2', 'p_rollpin3', 'p_rollpin4', 'p_rollpin5'];

/** The rolling pin's picture handed to a stand-in (it fades or rolls on as the prop itself is hidden). */
function ghostPin(v: Arena, r: RollPin, img: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  const gh = v.sc.add.image(img.x, img.y, img.texture.key).setScale(r.scale);
  v.fxLayer.add(gh);
  img.setVisible(false);
  return gh;
}

interface SnatchPic {
  handle: Phaser.GameObjects.Graphics;
  bowl: Phaser.GameObjects.Image;
  arrows: Phaser.GameObjects.Graphics;
  panel: Phaser.GameObjects.Container;
  meter: Phaser.GameObjects.Graphics;
  /** Where the bowl let go (the words and the thrown peel start there). */
  at: { x: number; y: number };
}
const snatches = new WeakMap<Snatch<Foot>, SnatchPic>();

/** The spoon's handle from her hand to the bowl, with a highlight along its top. */
function drawHandle(handle: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number): void {
  handle.clear().lineStyle(32, 0x2a1810, 1).lineBetween(x0, y0, x1, y1).lineStyle(22, 0xc8884a, 1).lineBetween(x0, y0, x1, y1);
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ox = ((y1 - y0) / l) * -5;
  const oy = ((x0 - x1) / l) * -5;
  handle.lineStyle(5, 0xf6d29a, 0.8).lineBetween(x0 + ox, y0 + oy, x1 + ox, y1 + oy);
}

choreo<NonnaBeat<Foot, Pizza>>('nonna', {
  pinWarn: ({ r }, v) => {
    say(v, r.cx, r.top + 200, 'ROLLING PIN!', '#ffd9a0', 56);
    v.sfx('sfx_warning', { volume: 0.6 });
    v.shake(250, 0.006);
  },
  pinHit: ({ r, prop }, v) => {
    const img = propImage(prop);
    if (!img) return;
    steady(v, img, r.scale);
    v.sc.tweens.add({ targets: img, scaleY: r.scale * 0.86, scaleX: r.scale * 1.015, duration: 70, yoyo: true, ease: 'Quad.Out' });
    v.fx.puff(r.cx + (crand() - 0.5) * 900 * r.scale, r.st.y + 60, 4);
  },
  pinStopped: ({ r, prop }, v) => {
    // it bounces back up the table and fades
    const img = prop && propImage(prop);
    if (img) {
      const gh = ghostPin(v, r, img);
      v.sc.tweens.add({ targets: gh, y: gh.y - 70, scaleY: r.scale * 0.8, alpha: 0, duration: 420, ease: 'Quad.Out', onComplete: () => gh.destroy() });
    }
    v.sfx('sfx_crit');
  },
  pinFlattened: ({ r, prop }, v) => {
    // it keeps rolling, right over the pizzas and off the front of the table
    const img = prop && propImage(prop);
    if (img) {
      const gh = ghostPin(v, r, img);
      v.sc.tweens.add({ targets: gh, y: 1300, duration: 520, ease: 'Quad.In', onUpdate: () => gh.setTexture(FRAMES[Math.floor(gh.y / r.perFrame) % 6]), onComplete: () => gh.destroy() });
    }
    v.shake(400, 0.014);
    v.sfx('sfx_nonna_pinsmash');
  },
  pinRolling: (_e, v) => v.sfx('sfx_nonna_pin'),
  pinDust: ({ r }, v) => v.fx.puff(r.cx + (crand() - 0.5) * 1300 * r.scale, r.st.y + 70 * r.scale, 3),
  slippers: (_e, v) => {
    say(v, 960, 420, 'FLYING SLIPPERS!', '#ff9ad8', 52);
    v.sfx('sfx_nonna_slippers');
  },
  mitts: ({ f }, v) => say(v, f.x, f.y + 60, 'OVEN MITTS! NO SNATCHING', '#ffd23f', 44),
  snatch: ({ s }, v) => {
    const { f } = s;
    say(v, f.x, f.y + 60, 'PEEL SNATCH!', '#ffd23f', 56);
    v.sfx('sfx_warning', { volume: 0.6 });
    const handle = v.sc.add.graphics();
    v.fxLayer.add(handle);
    // the bowl is added to the scene itself, after the cursor layer, so it clamps down ON TOP of the peel
    const bowl = v.sc.add.image(0, 0, 'p_spoonbowl').setScale(0.85).setVisible(false);
    // the direction arrows also sit above the peel, so it never hides them
    const arrows = v.sc.add.graphics();
    // the panel: "PULL AWAY!", the tug meter and the time left, all in one place above the peel
    const panel = v.sc.add.container(0, 0).setVisible(false);
    const meter = v.sc.add.graphics();
    const txt = (x: number, y: number, str: string, size: number, color = '#fff6e2') =>
      v.sc.add.text(x, y, str, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#2a1810', strokeThickness: 6 }).setOrigin(0.5);
    const title = txt(0, -44, 'PULL AWAY!', 36, '#ffd23f');
    const tugL = txt(-128, 8, 'TUG', 20);
    const timeL = txt(-128, 42, 'TIME', 20);
    panel.add([meter, title, tugL, timeL]);
    v.fxLayer.add(panel);
    snatches.set(s, { handle, bowl, arrows, panel, meter, at: { x: 0, y: 0 } });
  },
  spoonSwing: ({ s }) => {
    const pic = snatches.get(s);
    if (!pic) return;
    const { me, pp } = s;
    const k = Phaser.Math.Easing.Back.Out(s.swing);
    const ex = me.x + (pp.x - me.x) * k;
    const ey = me.y + (pp.y - me.y) * k;
    drawHandle(pic.handle, me.x, me.y, ex, ey);
    pic.bowl.setVisible(true).setPosition(ex, ey).setRotation(Math.atan2(ey - me.y, ex - me.x) - Math.PI / 2);
  },
  spoonGrab: ({ s }, v) => {
    const pic = snatches.get(s);
    v.sfx('sfx_nonna_spoon');
    v.sfx('sfx_nonna_tug');
    say(v, s.me.x, s.me.y + 80, 'GOTCHA!', '#ff8a6a', 44);
    if (!pic) return;
    v.sc.tweens.add({ targets: pic.bowl, scale: { from: 1.1, to: 0.85 }, duration: 200, ease: 'Back.Out' });
    pic.panel.setVisible(true).setAlpha(0);
    v.sc.tweens.add({ targets: pic.panel, alpha: 1, duration: 150 });
  },
  // the tug reads the pointer (the mouse, as the player moves it)
  tugAim: ({ s }, v) => {
    const ptr = v.sc.input.activePointer;
    s.ptr.x = ptr.worldX;
    s.ptr.y = ptr.worldY;
  },
  tug: ({ s }) => {
    const pic = snatches.get(s);
    if (!pic) return;
    const { me, pp, ux, uy, left, fill, now } = s;
    const { bowl, arrows, panel, meter } = pic;
    // spoon handle from her to the peel, the bowl clamped over it and straining (it shakes)
    // the bowl hooks the near edge of the peel's head, so the peel itself stays in view under it
    const bx = pp.x - ux * 105;
    const by = pp.y - uy * 105;
    drawHandle(pic.handle, me.x, me.y, bx, by);
    const jig = 2 + 3 * (1 - left);
    bowl.setPosition(bx + (crand() - 0.5) * jig, by + (crand() - 0.5) * jig).setRotation(Math.atan2(uy, ux) - Math.PI / 2);
    // chevrons from the peel pointing away from her: which way to pull
    arrows.clear();
    for (let i = 0; i < 3; i++) {
      const dist = 150 + i * 56;
      const ax = pp.x + ux * dist;
      const ay = pp.y + uy * dist;
      const z = 28;
      const alpha = 0.35 + 0.65 * Math.max(0, Math.sin(now * 9 - i * 1.2));
      const pts = [ax - ux * z - uy * z, ay - uy * z + ux * z, ax, ay, ax - ux * z + uy * z, ay - uy * z - ux * z];
      arrows.lineStyle(20, 0x2a1810, alpha).beginPath().moveTo(pts[0], pts[1]).lineTo(pts[2], pts[3]).lineTo(pts[4], pts[5]).strokePath();
      arrows.lineStyle(10, 0xffd23f, alpha).beginPath().moveTo(pts[0], pts[1]).lineTo(pts[2], pts[3]).lineTo(pts[4], pts[5]).strokePath();
    }
    // the panel sits above the peel (below it when the peel is near the top), always fully on screen
    const above = pp.y - 210;
    panel.setPosition(Phaser.Math.Clamp(pp.x, 190, 1730), above >= 330 ? above : Math.min(960, pp.y + 220));
    meter.clear();
    meter.fillStyle(0x2a1810, 0.92).fillRoundedRect(-170, -78, 340, 140, 18);
    meter.lineStyle(4, 0xfff6e2, 1).strokeRoundedRect(-170, -78, 340, 140, 18);
    // tug meter, yellow → green near the end, with quarter ticks
    meter.fillStyle(0x4a3a30, 1).fillRoundedRect(-92, -6, 240, 28, 10);
    meter.fillStyle(fill > 0.7 ? 0x7dff9a : 0xffd23f, 1).fillRoundedRect(-92, -6, Math.max(10, 240 * Math.min(1, fill)), 28, 10);
    meter.lineStyle(2, 0x2a1810, 0.6);
    for (const q of [0.25, 0.5, 0.75]) meter.lineBetween(-92 + 240 * q, -4, -92 + 240 * q, 20);
    // time left drains red; it flashes in the last third
    const flash = left < 0.34 && Math.sin(now * 20) > 0;
    meter.fillStyle(0x4a3a30, 1).fillRoundedRect(-92, 34, 240, 16, 7);
    meter.fillStyle(flash ? 0xffffff : left < 0.34 ? 0xff4a3a : 0xff8a3a, 1).fillRoundedRect(-92, 34, Math.max(8, 240 * left), 16, 7);
  },
  pullAway: (_e, v) => v.quip(v.peelPoint().x, v.peelPoint().y + 90, 'PULL AWAY!', '#ffd23f', 30),
  snatchEnd: ({ s, fade }, v) => {
    const pic = snatches.get(s);
    if (!pic) return;
    const { handle, arrows, panel, bowl } = pic;
    pic.at = { x: bowl.x, y: bowl.y };
    for (const o of [handle, arrows, panel]) {
      if (fade) v.sc.tweens.add({ targets: o, alpha: 0, duration: 220, onComplete: () => o.destroy() });
      else o.destroy();
    }
    if (fade) {
      // the spoon lets go and springs back towards her
      const me = s.me;
      v.sc.tweens.add({ targets: bowl, x: me.x, y: Math.max(200, me.y), alpha: 0, scale: 0.6, duration: 300, ease: 'Quad.In', onComplete: () => bowl.destroy() });
    } else bowl.destroy();
  },
  gotBack: ({ s }, v) => {
    const at = snatches.get(s)?.at ?? s.pp;
    say(v, at.x, at.y - 100, 'GOT IT BACK!', '#7dff9a', 46);
    v.sfx('sfx_crit');
  },
  // she flings the peel at a pizza
  peelThrown: ({ s, p }, v) => {
    const at = snatches.get(s)?.at ?? s.pp;
    const fly = v.sc.add.image(at.x, at.y, 'peel').setScale(0.6);
    v.fxLayer.add(fly);
    v.sfx('sfx_whoosh', { rate: 0.8 });
    clockOf(v.sc).tween({ targets: fly, x: p.x, y: p.surfaceY - 20, angle: 540, duration: 450, ease: 'Quad.In', onComplete: () => fly.destroy() });
  },
  peelLanded: ({ p }, v) => v.fx.impact(p.x, p.surfaceY - 20, true),
});

// ——— 15. The Pigeon King ———

choreo<PigeonKingBeat<Foot>>('pigeonking', {
  flock: ({ f, n }, v) => {
    say(v, f.x, f.y + 190, `FLOCK CALL ×${n}`, '#c7ccd4', 44);
    v.sfx('sfx_pigeonking_flock');
  },
  exposed: ({ f }, v) => {
    say(v, f.x, f.y + 70, 'EXPOSED! HIT HIM!', '#7dff9a', 46);
    v.sfx('sfx_crit');
  },
  warded: ({ f, nag, left }, v) => {
    v.sfx('sfx_kit_shieldblock', { throttle: 150 });
    if (nag) say(v, f.x, f.y + 190, `CLEAR THE FLOCK · ${left} LEFT`, '#c7ccd4', 30);
  },
});

// ——— 16. The Gargoyle ———

const CRACKS = 6;

/** The statue's fissures: drawn on the foot itself, one more per crack (their paths are the view's own draw). */
interface Fissures {
  g: Phaser.GameObjects.Graphics;
  paths: { x: number; y: number }[][];
}
const fissures = new WeakMap<Foot, Fissures>();

choreo<GargoyleBeat<Foot>>('gargoyle', {
  swoop: (_e, v) => v.sfx('sfx_gargoyle_swoop'),
  stone: ({ f }, v) => {
    // cold slate blue: reads as a carved statue next to its usual warm grey
    f.tint(0x9fb2d0);
    const hw = f.meta.halfWidth * f.type.scale;
    const fh = f.meta.footHeight * f.type.scale;
    // fissure k: a jagged line down the lower body (the top of the statue is behind the boss bar)
    const paths: { x: number; y: number }[][] = [];
    for (let k = 0; k < CRACKS; k++) {
      let x = (((k * 0.37) % 1) - 0.5) * hw * 1.3;
      let y = -fh * (0.62 - 0.07 * (k % 3));
      const pts = [{ x, y }];
      for (let i = 0; i < 5; i++) {
        x += (crand() - 0.5) * hw * 0.35;
        y += fh * (0.06 + crand() * 0.04);
        pts.push({ x, y });
      }
      paths.push(pts);
    }
    const g = v.sc.add.graphics();
    f.root.add(g);
    fissures.set(f, { g, paths });
    v.fx.puff(f.cx, f.cy, 8);
    say(v, f.x, f.y + 190, 'STONE FORM!', '#c7ccd4', 44);
    v.sfx('sfx_gargoyle_stone');
  },
  crack: ({ f, cracks }, v) => {
    const fi = fissures.get(f);
    if (fi) {
      const g = fi.g.clear();
      for (const pts of fi.paths.slice(0, cracks)) {
        g.lineStyle(9, 0x1e1c22, 0.9).beginPath().moveTo(pts[0].x, pts[0].y);
        for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
        g.strokePath();
        g.lineStyle(3, 0xeef2fa, 0.75).beginPath().moveTo(pts[0].x + 3, pts[0].y + 2);
        for (const p of pts.slice(1)) g.lineTo(p.x + 3, p.y + 2);
        g.strokePath();
      }
    }
    if (cracks < CRACKS) v.sfx('sfx_gargoyle_stonecrack', { throttle: 80 });
    v.fx.puff(f.cx + (crand() - 0.5) * 80, f.y - 60, 5);
  },
  broken: ({ f }, v) => {
    v.fx.explosion(f.cx, f.y - 80, 160);
    v.shake(250, 0.008);
    say(v, f.x, f.y + 70, 'STONE BROKEN!', '#7dff9a', 46);
    v.sfx('sfx_gargoyle_stonebreak');
  },
  stoneEnd: ({ f }, v) => {
    f.tint(null);
    const fi = fissures.get(f);
    if (!fi) return;
    fissures.delete(f);
    const g = fi.g;
    v.sc.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() });
  },
  unstone: ({ f }, v) => v.fx.puff(f.cx, f.cy, 6),
  storm: ({ f, n }, v) => {
    say(v, f.x, f.y + 190, `GARGOYLE STORM ×${n}`, '#c7ccd4', 44);
    v.sfx('sfx_gargoyle_storm');
  },
  exposed: ({ f }, v) => {
    say(v, f.x, f.y + 70, 'EXPOSED! HIT IT!', '#7dff9a', 46);
    v.sfx('sfx_crit');
  },
  warded: ({ f, nag, left }, v) => {
    v.sfx('sfx_kit_shieldblock', { throttle: 150 });
    if (nag) say(v, f.x, f.y + 190, `CLEAR THE GARGOYLES · ${left} LEFT`, '#c7ccd4', 30);
  },
});

// ——— 17. Jellyfish Flip-Flop ———

interface Halo {
  g: Phaser.GameObjects.Graphics;
  sign: Phaser.GameObjects.Container;
}
const halos = new WeakMap<Foot, Halo>();
/** The tint the glow put on it (false: none), so hit flashes and status tints aren't wiped every frame. */
const glowTint = new WeakMap<Foot, number | false>();

function hideHalo(v: Arena, f: Foot): void {
  const h = halos.get(f);
  if (!h) return;
  halos.delete(f);
  const { g, sign } = h;
  v.sc.tweens.killTweensOf(sign);
  v.sc.tweens.add({ targets: [g, sign], alpha: 0, duration: 160, onComplete: () => (g.destroy(), sign.destroy()) });
}

choreo<JellyfishBeat<Foot>>('jellyfish', {
  glowOn: ({ f, still }, v) => {
    if (!halos.has(f)) {
      const g = v.sc.add.graphics();
      // a "don't hit" sign under the sole, where the peel is (above the foot is off the top of the screen):
      // the same dark pill as the hit counters, in the sting's pink, so it can't be mistaken for "hit this"
      const sign = v.sc.add.container(0, 0);
      const label = v.sc.add.text(0, 0, "⚡ DON'T HIT! ⚡", { fontFamily: FONT, fontSize: '34px', color: '#ff8ae0', stroke: '#2a1810', strokeThickness: 6 }).setOrigin(0.5);
      const w = label.width + 36;
      const bg = v.sc.add.graphics();
      bg.fillStyle(0x2a1810, 0.92).fillRoundedRect(-w / 2, -30, w, 60, 30);
      bg.lineStyle(4, 0xff8ae0, 1).strokeRoundedRect(-w / 2, -30, w, 60, 30);
      sign.add([bg, label]);
      v.fxLayer.add([g, sign]);
      sign.setScale(0.4);
      v.sc.tweens.add({ targets: sign, scale: 1, duration: 200, ease: 'Back.Out' });
      halos.set(f, { g, sign });
    }
    v.sfx(still ? 'sfx_jellyfish_charge' : 'sfx_jellyfish_bright');
  },
  glowOff: ({ f, hit }, v) => {
    hideHalo(v, f);
    // the all-clear, in the same green as every "hit it now" call-out
    if (hit) say(v, f.x, f.y + 40, 'HIT NOW!', '#7dff9a', 40);
  },
  glowing: ({ f, mode, t, charge }, v) => {
    const now = v.now();
    // only retint when the colour changes, so hit flashes and status tints aren't wiped every frame
    const want = mode === 'glow' ? 0xff5ad0 : mode === 'charge' ? (Math.sin(now * 30) > 0 ? 0xffb0ee : null) : null;
    if ((want ?? false) !== glowTint.get(f)) {
      glowTint.set(f, want ?? false);
      f.tint(want);
    }
    const halo = halos.get(f);
    if (!halo) return;
    const r = f.meta.halfWidth * f.scale * 0.9;
    const pulse = 0.5 + 0.5 * Math.sin(now * 14);
    const g = halo.g.clear();
    if (mode === 'charge') {
      // the wind-up: a ring closes in on it and brightens, with sparks along it
      const k = Phaser.Math.Clamp(1 - t / charge, 0, 1);
      const rr = r * (2 - 0.9 * k);
      g.fillStyle(0xff5ad0, 0.06 + 0.12 * k).fillCircle(f.cx, f.cy, rr);
      g.lineStyle(4 + 6 * k, 0xffb0ee, 0.4 + 0.55 * k).strokeCircle(f.cx, f.cy, rr);
      g.lineStyle(4, 0xffffff, 0.8 * k);
      for (let i = 0; i < 6; i++) {
        const ang = crand() * Math.PI * 2;
        g.lineBetween(f.cx + Math.cos(ang) * rr, f.cy + Math.sin(ang) * rr, f.cx + Math.cos(ang + 0.15) * (rr - 26), f.cy + Math.sin(ang + 0.15) * (rr - 26));
      }
    } else if (mode === 'glow') {
      g.fillStyle(0xff5ad0, 0.12 + pulse * 0.1).fillCircle(f.cx, f.cy, r);
      g.lineStyle(8, 0xffb0ee, 0.95).strokeCircle(f.cx, f.cy, r * (0.96 + pulse * 0.06));
      // a crackling ring: jagged zigzag that re-rolls every frame
      g.lineStyle(5, 0xffffff, 0.9);
      g.beginPath();
      const n = 28;
      for (let i = 0; i <= n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const rr = r * 1.12 + (i % 2 ? 1 : -1) * (10 + crand() * 14);
        const x = f.cx + Math.cos(ang) * rr;
        const y = f.cy + Math.sin(ang) * rr;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.strokePath();
    }
    halo.sign.setPosition(Phaser.Math.Clamp(f.x, 200, 1720), Phaser.Math.Clamp(f.y + 40, 320, 900)).setAlpha(mode === 'glow' ? 0.75 + 0.25 * pulse : 1);
  },
  phased: ({ f }, v) => {
    f.tint(null);
    glowTint.set(f, false);
    hideHalo(v, f);
  },
  sting: ({ f }, v) => {
    v.fx.lightning(f.cx, f.cy, v.peelPoint().x, v.peelPoint().y);
    v.sfx('sfx_jellyfish_sting', { throttle: 150 });
  },
});

// ——— 18. Kraken Toes ———

/** The coil round the front of a grabbed pizza (made as it's grabbed, then the tentacle's). */
const coils = new WeakMap<Pizza, Phaser.GameObjects.Image>();
const wraps = new WeakMap<Tentacle<Pizza>, Phaser.GameObjects.Image>();

/** The tentacle's picture handed to a stand-in that sinks back behind the table. */
function ghostTentacle(v: Arena, t: Tentacle<Pizza>, img: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  const gh = v.sc.add.image(img.x, img.y, 'p_bigtentacle').setOrigin(0.5, 1).setScale(t.scale).setRotation(img.rotation).setFlipX(!t.left);
  img.setVisible(false);
  v.underLayer.add(gh);
  return gh;
}

interface InkPic {
  blob: Phaser.GameObjects.Image;
  dripT: number;
}
const inks = new WeakMap<Ink<Pizza>, InkPic>();

choreo<KrakenBeat<Foot, Pizza>>('kraken', {
  soured: ({ p }, v) => v.quip(p.x + 130, p.surfaceY - 40, '-1 FRESH', '#9ad0ff', 30),
  grabbed: ({ p }, v) => {
    const left = p.x < 960;
    say(v, p.x, p.surfaceY - 340, 'GRABBED!', '#d9a0ff', 44);
    v.sfx('sfx_kraken_tentacle');
    v.shake(200, 0.006);
    // the coil round the front of the plate, in front of the pizza (the body is behind it)
    const wrap = v.sc.add.image(p.x, p.y, 'p_tentwrap').setOrigin(230 / 470, 40 / 200).setFlipX(left).setScale((p.radius * 1.12) / 200, 0).setAlpha(0);
    v.fxLayer.add(wrap);
    v.sc.tweens.add({ targets: wrap, scaleY: (p.radius * 1.12) / 200, alpha: 1, delay: 250, duration: 300, ease: 'Back.Out' });
    coils.set(p, wrap);
  },
  tentacle: ({ t }, v) => {
    const wrap = coils.get(t.p);
    coils.delete(t.p);
    if (wrap) wraps.set(t, wrap);
    const img = propImage(t.prop);
    if (!img) return;
    // the art leans right; mirror it on the left so the tip always curls over the pizza
    img.setOrigin(0.5, 1).setFlipX(!t.left);
    // it rises out from behind the pizza (the kit's pop-in, but growing upwards from the base)
    v.sc.tweens.killTweensOf(img);
    img.setScale(t.scale, t.scale * 0.05);
    v.sc.tweens.add({ targets: img, scaleY: t.scale, duration: 520, ease: 'Back.Out' });
    // (the hit shape reads its drawn height, as it always did)
    t.sy = () => img.scaleY;
  },
  sway: ({ t }) => {
    propImage(t.prop)?.setAngle(t.angle);
  },
  squeezed: ({ t }, v) => {
    const img = propImage(t.prop);
    if (!img) return;
    steady(v, img, t.scale);
    v.sc.tweens.add({ targets: img, scaleY: t.scale * 0.88, scaleX: t.scale * 1.08, duration: 80, yoyo: true, ease: 'Quad.Out' });
    const wrap = wraps.get(t);
    if (wrap) v.sc.tweens.add({ targets: wrap, scaleX: wrap.scaleX * 1.04, duration: 80, yoyo: true });
  },
  freed: ({ t }, v) => {
    v.sfx('sfx_kraken_drag', { volume: 0.5, rate: 1.3 });
    // it lets go and sinks back down behind the table
    const img = propImage(t.prop);
    if (img) {
      const gh = ghostTentacle(v, t, img);
      v.sc.tweens.add({ targets: gh, scaleY: 0.02, duration: 380, ease: 'Back.In', onComplete: () => gh.destroy() });
    }
    const wrap = wraps.get(t);
    if (wrap) v.sc.tweens.add({ targets: wrap, alpha: 0, scaleY: 0, duration: 260, onComplete: () => wrap.destroy() });
  },
  yanked: ({ t }, v) => {
    // it yanks hard: the tentacle snaps down and the coil tightens before it lets go
    const img = propImage(t.prop);
    if (img) {
      const gh = ghostTentacle(v, t, img);
      v.sc.tweens.add({ targets: gh, scaleY: 0.02, duration: 220, ease: 'Quad.In', onComplete: () => gh.destroy() });
    }
    const wrap = wraps.get(t);
    if (wrap) v.sc.tweens.add({ targets: wrap, scaleX: wrap.scaleX * 0.9, y: wrap.y + 30, duration: 160, yoyo: true, onComplete: () => v.sc.tweens.add({ targets: wrap, alpha: 0, duration: 200, onComplete: () => wrap.destroy() }) });
    v.shake(300, 0.012);
  },
  dragged: (_e, v) => v.sfx('sfx_kraken_drag'),
  tentacleGone: ({ t }) => {
    wraps.get(t)?.destroy();
  },
  squirt: ({ i }, v) => {
    say(v, i.tx, i.p.surfaceY - 250, 'SQUIRT!', '#d9a0ff', 48);
    v.sfx('sfx_kraken_squirt');
    const blob = v.sc.add.image(i.from.x, i.from.y, 'p_inkblob').setScale(0.42);
    v.fxLayer.add(blob);
    inks.set(i, { blob, dripT: 0 });
  },
  inkAt: ({ i }, v) => {
    const pic = inks.get(i);
    if (!pic) return;
    const { from, tx, ty } = i;
    const pos = (t: number) => ({ x: from.x + (tx - from.x) * t, y: from.y + (ty - from.y) * t - Math.sin(t * Math.PI) * 160 });
    const k = i.k.t;
    const at = pos(k);
    const ahead = pos(Math.min(1, k + 0.02));
    pic.blob.setPosition(at.x, at.y).setScale(0.42 + k * 0.2);
    // the drop's point trails behind it along the arc
    if (Math.hypot(ahead.x - at.x, ahead.y - at.y) > 0.5) pic.blob.setRotation(Math.atan2(-(ahead.x - at.x), ahead.y - at.y));
    // a dribble of ink drops behind it
    if (v.now() >= pic.dripT) {
      pic.dripT = v.now() + 0.06;
      const d = v.sc.add.circle(at.x, at.y, 9 + crand() * 6, 0x24143e).setStrokeStyle(3, 0x2a1810);
      v.fxLayer.add(d);
      v.sc.tweens.add({ targets: d, alpha: 0, scale: 0.3, y: d.y + 30, duration: 420, onComplete: () => d.destroy() });
    }
  },
  inkEnd: ({ i }, v) => {
    const ret = markImage(i.ret);
    if (ret?.active) {
      v.sc.tweens.killTweensOf(ret);
      v.sc.tweens.add({ targets: ret, alpha: 0, duration: 160, onComplete: () => ret.destroy() });
    }
  },
  inkBlocked: ({ i }, v) => {
    const blob = inks.get(i)?.blob;
    if (!blob) return;
    v.fx.impact(blob.x, blob.y, true);
    v.sfx('sfx_slap_2', { volume: 0.8 });
    say(v, blob.x, blob.y - 70, 'BLOCKED!', '#7dff9a', 36);
    v.sc.tweens.add({ targets: blob, alpha: 0, scale: 0.05, duration: 200, onComplete: () => blob.destroy() });
  },
  inkGone: ({ i }) => {
    inks.get(i)?.blob.destroy();
  },
  inked: ({ i }, v) => {
    v.sfx('sfx_kraken_inked');
    v.fx.puff(i.tx, i.ty, 8);
    say(v, i.tx, i.p.surfaceY - 230, 'INKED!', '#d9a0ff', 44);
  },
  inkSplat: ({ i, sec }, v) => {
    const p = i.p;
    const s = (p.radius * 1.6) / 360;
    const splat = v.sc.add.image(i.tx, p.y - p.radius * 0.12, 'p_inkpizza').setScale(s * 0.5).setAlpha(0);
    v.fxLayer.add(splat);
    v.sc.tweens.add({ targets: splat, alpha: 0.94, scale: s, duration: 220, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: splat, alpha: 0, delay: 220 + sec * 600, duration: sec * 400 - 220, ease: 'Quad.In', onComplete: () => splat.destroy() });
  },
});

