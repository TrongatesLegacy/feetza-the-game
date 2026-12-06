// The choreography of the Stages 4–6 fights (src/core/bosses/act1b.ts): the Short-Order Shoe, T-Rex Toes, Ice Skate
// Ivy, the Colossus, the UFO Toe and the Cosmic Croc, played from their beats. Looks only: nothing here changes the
// state (the Cosmic Croc's turned camera keeps the pointer's world point fresh, as the player's input does).
// Cosmetic randomness is crand.

import Phaser from 'phaser';
import { clockOf } from '../../../core/clock';
import type { ColossusBeat, CosmicCrocBeat, Dino, IceSkateBeat, Order, ShortOrderBeat, Snow, TrexBeat, UfoBeat, Beam } from '../../../core/bosses/act1b';
import type { PropState } from '../../../core/bosses/kit';
import { ui } from '../../../ui/ui';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { crand } from '../../../systems/cosmeticRandom';
import { choreo } from './index';
import { markImage, propImage } from './kit';

/** Refresh the boss bar after a heal (it only refreshes on damage otherwise). */
function syncBar(v: Arena, f: Foot): void {
  ui.hud.setBoss(f.type.name, f.hp / f.maxHp, f.type.mini ? Math.max(1, v.bossPhases() - 1) : v.bossPhases(), f.phase);
}

// ——— Stage 4 mini-boss: SHORT-ORDER SHOE ———

const sleeves = new WeakMap<Order<Pizza>, Phaser.GameObjects.Image>();

/** Stretch the sleeve from the shoulder (off screen) to the cuff of a hand at x, y. */
function drawArm(o: Order<Pizza>, img: Phaser.GameObjects.Image, x: number, y: number): void {
  const wx = x - o.dir * 150 * o.S;
  const wy = y + 4;
  const dx = wx - o.shoulder.x;
  const dy = wy - o.shoulder.y;
  img.setPosition(o.shoulder.x, o.shoulder.y).setRotation(Math.atan2(dy, dx)).setDisplaySize(Math.max(1, Math.hypot(dx, dy)), 84);
}

choreo<ShortOrderBeat<Pizza>>('shortorder', {
  order: ({ o }, v) => {
    v.quip(o.p.x, o.p.surfaceY - 140, o.slices > 1 ? 'RUSH ORDER!' : 'ORDER UP!', '#ffffff', 40);
    v.sfx(o.slices > 1 ? 'sfx_shortorder_rush' : 'sfx_shortorder_bell');
  },
  grab: ({ o }, v) => {
    v.sfx('sfx_shortorder_grab');
    const sleeve = v.sc.add.image(o.shoulder.x, o.shoulder.y, 'p_order_sleeve').setOrigin(0, 0.5).setFlipY(!o.fromLeft);
    v.fxLayer.add(sleeve);
    sleeves.set(o, sleeve);
  },
  hand: ({ o, prop }) => {
    propImage(prop)?.setFlipX(!o.fromLeft);
  },
  arm: ({ o, x, y }) => {
    const sl = sleeves.get(o);
    if (sl?.active) drawArm(o, sl, x, y);
  },
  jolt: (_e, v) => v.shake(80, 0.003),
  togo: (_e, v) => v.sfx('sfx_shortorder_togo'),
  whip: ({ o, prop, got }, v) => {
    const img = propImage(prop);
    const sl = sleeves.get(o);
    if (!img) {
      sl?.destroy();
      return;
    }
    const { p, dir, S, start } = o;
    // the hand whips back out the way it came, with a slice if it got one (the prop's own fade is hidden)
    img.setVisible(false);
    const ghost = v.sc.add.image(img.x, img.y, 'p_order_hand').setScale(S).setFlipX(!o.fromLeft);
    v.fxLayer.add(ghost);
    const key = `slice_${p.type.id}`;
    const slice = got && v.sc.textures.exists(key) ? v.sc.add.image(img.x + dir * 70, img.y + 20, key) : null;
    if (slice) {
      slice.setScale(130 / slice.width).setAngle(dir * 20);
      v.fxLayer.add(slice);
    } else if (!got) ghost.setTintFill(0xffffff);
    const dx = slice ? dir * 70 : 0;
    v.sc.tweens.add({
      targets: ghost,
      x: start.x - dir * 120,
      y: start.y - 40,
      duration: got ? 520 : 340,
      delay: got ? 120 : 60,
      ease: got ? 'Sine.In' : 'Back.In',
      onStart: () => ghost.clearTint(),
      onUpdate: () => {
        slice?.setPosition(ghost.x + dx, ghost.y + 20);
        if (sl?.active) drawArm(o, sl, ghost.x, ghost.y);
      },
      onComplete: () => {
        ghost.destroy();
        slice?.destroy();
        sl?.destroy();
      },
    });
  },
  sleeveGone: ({ o }) => {
    sleeves.get(o)?.destroy();
  },
});

// ——— Stage 4 boss: T-REX TOES ———

interface DinoPic {
  shadow: Phaser.GameObjects.Image;
  arrow: Phaser.GameObjects.Image;
}
const dinoPics = new WeakMap<Dino<Pizza>, DinoPic>();
const trembles = new WeakMap<Foot, Phaser.Time.TimerEvent>();

choreo<TrexBeat<Foot, Pizza>>('trex', {
  flee: (e, v) => {
    const o = e.o;
    v.quip(o.x, Math.max(140, o.cy - 120), 'EEK!', '#ffffff', 34);
    o.shadow.setVisible(false);
    clockOf(v.sc).tween({ targets: o.root, y: -600, duration: 600, delay: e.delay, ease: 'Back.In' });
  },
  hungry: ({ p }, v) => {
    v.quip(p.x, p.surfaceY - 150, 'HUNGRY!', '#9cff6a', 38);
  },
  dino: ({ d }, v) => {
    const { sx, dir, fromLeft, y, feetY, p } = d;
    v.sfx('sfx_trex_dinosqueak', { throttle: 200 });
    // a ground shadow so it sits on the table on any backdrop, and a dashed run line to its pizza
    const shadow = v.sc.add.image(sx, feetY, 'p_ground_shadow').setScale(0.9).setAlpha(0);
    v.fxLayer.add(shadow);
    v.sc.tweens.add({ targets: shadow, alpha: 1, duration: 200 });
    const len = Math.abs(p.x - sx) - 150;
    const arrow = v.sc.add.image(sx + dir * 110, feetY - 8, 'p_run_arrow').setOrigin(fromLeft ? 0 : 1, 0.5).setFlipX(!fromLeft).setAlpha(0);
    arrow.setDisplaySize(Math.max(80, len), 34);
    v.fxLayer.add(arrow);
    v.sc.tweens.add({ targets: arrow, alpha: { from: 0.45, to: 1 }, duration: 180, yoyo: true, repeat: -1 });
    v.quip(sx, y - 130, '!', '#ffd23f', 64);
    dinoPics.set(d, { shadow, arrow });
  },
  dinoProp: ({ d }, v) => {
    const pic = dinoPics.get(d);
    const prop = d.prop;
    const img = prop ? propImage(prop) : undefined;
    if (!pic || !prop || !img) return;
    const { shadow, arrow } = pic;
    img.setFlipX(!d.fromLeft);
    // the run line goes when the dino sets off, the shadow when the dino does
    const tidy = clockOf(v.sc).timer({
      delay: 50,
      loop: true,
      callback: () => {
        const t = (v.now() * 1000 - d.t0) / 1000;
        if (t > d.pause && arrow.active && arrow.alpha > 0 && !arrow.getData('going')) {
          arrow.setData('going', true);
          v.sc.tweens.killTweensOf(arrow);
          v.sc.tweens.add({ targets: arrow, alpha: 0, duration: 200, onComplete: () => arrow.destroy() });
        }
        if (!prop.live) {
          tidy.remove();
          if (arrow.active) arrow.destroy();
          v.sc.tweens.add({ targets: shadow, alpha: 0, duration: 200, onComplete: () => shadow.destroy() });
        }
      },
    });
    // flash white while it waits, then it's off
    const blink = clockOf(v.sc).timer({
      delay: 120,
      repeat: Math.max(1, Math.floor((d.pause * 1000) / 120) - 1),
      callback: () => {
        if (!prop.live) return;
        if (img.isTinted) img.clearTint();
        else img.setTintFill(0xffffff);
      },
    });
    clockOf(v.sc).after(d.pause * 1000, () => {
      blink.remove();
      if (prop.live) {
        img.clearTint();
        v.sfx('sfx_trex_dinorun', { throttle: 150 });
      }
    });
  },
  dinoAt: ({ d, x }) => {
    dinoPics.get(d)?.shadow.setPosition(x, d.feetY);
  },
  dust: ({ x, y }, v) => v.fx.puff(x, y, 2),
  bonk: ({ d }, v) => {
    // knocked out: it flips over and tumbles off backwards
    const img = d.prop ? propImage(d.prop) : undefined;
    if (!img) return;
    img.setVisible(false);
    const ko = v.sc.add.image(img.x, img.y, img.texture.key).setScale(0.5).setFlipX(img.flipX);
    v.fxLayer.add(ko);
    v.sc.tweens.add({ targets: ko, x: ko.x - d.dir * 260, angle: -d.dir * 540, duration: 650, ease: 'Quad.Out' });
    v.sc.tweens.add({ targets: ko, y: ko.y - 160, duration: 300, ease: 'Quad.Out', yoyo: true });
    v.sc.tweens.add({ targets: ko, alpha: 0, delay: 400, duration: 250, onComplete: () => ko.destroy() });
  },
  chomp: (_e, v) => v.sfx('sfx_trex_snack', { volume: 0.6 }),
  snack: ({ f, v: s, vy, vh, ret }, v) => {
    const tremble = v.sc.time.addEvent({ delay: 50, loop: true, callback: () => s.alive && (s.root.rotation = (crand() - 0.5) * 0.12) });
    trembles.set(s, tremble);
    s.flash(0xffd0a0, 140);
    v.quip(Phaser.Math.Clamp(f.x, 300, 1620), Math.max(330, f.y + 40), 'SNACK TIME!', '#ffb03d', 54);
    v.sc.time.delayedCall(450, () => s.alive && v.quip(s.x, vy - vh - 30, 'UH OH…', '#ffffff', 34));
    const img = markImage(ret);
    const follow = v.sc.time.addEvent({ delay: 16, loop: true, callback: () => (s.alive && img?.active ? img.setPosition(s.x, s.y - vh * 0.45) : follow.remove()) });
    v.sfx('sfx_trex_growl');
  },
  lunge: (_e, v) => v.sfx('sfx_whoosh', { volume: 1, rate: 0.6 }),
  bite: ({ f, v: s, vy }, v) => {
    trembles.get(s)?.remove();
    v.shake(250, 0.008);
    v.quip(s.x, vy + 60, 'CHOMP!', '#ff4d3d', 58);
    v.sfx('sfx_trex_snack');
    // squash on the bite, then spring back
    const sx = f.root.scaleX;
    const sy = f.root.scaleY;
    v.sc.tweens.add({ targets: f.root, scaleX: sx * 1.12, scaleY: sy * 0.86, duration: 110, yoyo: true, ease: 'Quad.Out', onComplete: () => f.root.setScale(sx, sy) });
    v.fx.splat(s.x, vy - 30, false);
  },
  eaten: ({ f, v: s }, v) => {
    s.shadow.setVisible(false);
    clockOf(v.sc).tween({ targets: s.root, scaleX: 0, scaleY: 0, y: f.y - 120, duration: 260, ease: 'Quad.In' });
  },
  healed: ({ f, heal, vy, full }, v) => {
    v.fx.ring(f.x, f.y - 60, 0x7dff9a, 1.6, 0.5);
    v.quip(Phaser.Math.Clamp(f.x + 200, 200, 1720), vy - 60, `+${heal} HP`, '#7dff9a', 46);
    // his last snack this phase: he's full, and the snacking stops until the next phase
    // (under the +HP, clear of the bite's CHOMP!)
    if (full) v.quip(Phaser.Math.Clamp(f.x + 200, 200, 1720), vy + 10, 'FULL!', '#ffd166', 46);
    syncBar(v, f);
  },
  released: ({ v: s }) => {
    trembles.get(s)?.remove();
    if (s.alive) s.root.rotation = 0;
  },
  roarStopped: ({ f }, v) => v.quip(f.x, f.cy - 150, 'ROAR STOPPED!', '#7dff9a', 46),
  breath: ({ f }, v) => {
    v.quip(f.x, Math.max(f.y + 60, 340), 'DEEP BREATH…', '#ffb0a0', 46);
    v.sfx('sfx_trex_breath');
  },
  roar: ({ f }, v) => {
    v.quip(f.x, Math.max(f.y + 60, 340), 'ROOOOAR!', '#ff4d3d', 64);
    v.quip(960, 430, 'EVERY STOMP LANDS TWICE!', '#ffb0a0', 40);
    v.shake(600, 0.01);
    v.rumble(0.6, 600);
    v.sfx('sfx_trex_roar');
  },
  untinted: ({ o }) => o.tint(null),
});

// ——— Stage 5 mini-boss: ICE SKATE IVY ———

interface SnowPic {
  col: Phaser.GameObjects.Graphics;
  blink: Phaser.Tweens.Tween;
  cloud: Phaser.GameObjects.Image;
  frost: Phaser.GameObjects.Image;
  fullSY: number;
  sign: Phaser.GameObjects.Image;
}
const snows = new WeakMap<Snow<Pizza>, SnowPic>();

choreo<IceSkateBeat<Foot, Pizza>>('iceskate', {
  snow: ({ s }, v) => {
    const { p, half, top, bottom } = s;
    // warning: a blinking dashed outline of the lane, and the cloud rolls in over it
    const col = v.sc.add.graphics();
    v.fxLayer.add(col);
    col.fillStyle(0xbfe6ff, 0.12).fillRoundedRect(p.x - half, top, half * 2, bottom - top, 34);
    for (let y = top + 20; y < bottom - 30; y += 46) {
      col.lineStyle(7, 0xbfe6ff, 0.95).lineBetween(p.x - half, y, p.x - half, y + 24).lineBetween(p.x + half, y, p.x + half, y + 24);
    }
    const blink = v.sc.tweens.add({ targets: col, alpha: { from: 0.3, to: 1 }, duration: 260, yoyo: true, repeat: -1 });
    const cloud = v.sc.add.image(p.x, -100, 'p_ivy_cloud').setScale(Math.min(1.1, (half * 2.3) / 320));
    v.fxLayer.add(cloud);
    v.sc.tweens.add({ targets: cloud, y: top + 10, duration: 600, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: cloud, x: p.x + 10, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    v.quip(p.x, top + 120, 'SNOW INCOMING!', '#bfe6ff', 42);
    v.sfx('sfx_iceskate_snow');
    // live: frost creeps down the lane from the cloud, with a no-smack sign
    const frost = v.sc.add.image(p.x, top, 'p_ivy_frost').setOrigin(0.5, 0).setAlpha(0);
    frost.setDisplaySize(half * 2, bottom - top);
    const fullSY = frost.scaleY;
    frost.setScale(frost.scaleX, 0.01);
    v.fxLayer.addAt(frost, v.fxLayer.getIndex(cloud));
    const sign = v.sc.add.image(p.x, top + 150, 'p_ivy_nopeel').setScale(0).setAlpha(0.95);
    v.fxLayer.add(sign);
    snows.set(s, { col, blink, cloud, frost, fullSY, sign });
  },
  frozen: ({ s }, v) => {
    const pic = snows.get(s);
    if (!pic) return;
    const { col, blink, frost, fullSY, sign } = pic;
    blink.remove();
    v.sc.tweens.add({ targets: col, alpha: 0, duration: 300 });
    frost.setAlpha(1);
    v.sc.tweens.add({ targets: frost, scaleY: fullSY, duration: 420, ease: 'Quad.Out' });
    v.sc.tweens.add({ targets: sign, scale: 0.62, duration: 260, delay: 200, ease: 'Back.Out' });
    v.quip(s.p.x, s.top + 260, 'FROZEN LANE!', '#ffffff', 44);
    v.sfx('sfx_iceskate_freeze');
  },
  flake: ({ s }, v) => {
    const { p, half, top, bottom } = s;
    const fl = v.sc.add.image(p.x + (crand() - 0.5) * half * 1.7, top + 40, 'p_ivy_flake').setScale(0.6 + crand() * 0.5);
    v.fxLayer.add(fl);
    v.sc.tweens.add({ targets: fl, y: bottom - 30, x: fl.x + (crand() - 0.5) * 60, angle: 180, duration: 1300 + crand() * 500, onComplete: () => fl.destroy() });
  },
  frost: ({ o }, v) => v.fx.frost(o.cx, o.cy),
  frostbite: ({ s, x, y }, v) => {
    v.fx.puff(x, y, 6);
    v.fx.frost(x, y);
    const sign = snows.get(s)?.sign;
    if (sign) v.sc.tweens.add({ targets: sign, scale: { from: 0.85, to: 0.62 }, angle: { from: -12, to: 0 }, duration: 260, ease: 'Back.Out' });
    v.sfx('sfx_iceskate_frostbite', { throttle: 150 });
  },
  snowEnd: ({ s }, v) => {
    const pic = snows.get(s);
    if (!pic) return;
    const { col, blink, cloud, frost, sign } = pic;
    blink.remove();
    v.sc.tweens.killTweensOf([cloud, sign]);
    v.sc.tweens.add({ targets: [col, frost, sign], alpha: 0, duration: 450 });
    v.sc.tweens.add({
      targets: cloud,
      y: -120,
      alpha: 0,
      duration: 500,
      ease: 'Quad.In',
      onComplete: () => {
        col.destroy();
        cloud.destroy();
        frost.destroy();
        sign.destroy();
      },
    });
  },
  glide: ({ f, dt }, v) => {
    if (crand() < dt * 20) v.fx.glint(f.x + (crand() - 0.5) * 80, f.y - 20, 1);
  },
  faster: ({ o }, v) => {
    v.quip(o.x, Math.max(330, o.y + 30), 'FASTER!', '#d9c8ff', 30);
    o.flash(0xd9c8ff, 160);
  },
  axel: ({ f }, v) => {
    v.quip(f.x, Math.max(f.y + 50, 330), 'TRIPLE AXEL!', '#d9c8ff', 40);
    v.sfx('sfx_iceskate_axel');
  },
});

// ——— Stage 5 boss: THE COLOSSUS ———

interface ColossusPic {
  cracks: Phaser.GameObjects.Image[];
  plates: Phaser.GameObjects.Image[];
}
const colossi = new WeakMap<Foot, ColossusPic>();
const picOf = (f: Foot): ColossusPic => {
  let p = colossi.get(f);
  if (!p) colossi.set(f, (p = { cracks: [], plates: [] }));
  return p;
};
/** The parry's glint and shield, and the blacksmith's line to him (one fight at a time). */
let glintImg: Phaser.GameObjects.Image | null = null;
let shieldImg: Phaser.GameObjects.Image | null = null;
let smithLine: Phaser.GameObjects.Image | null = null;

/** A spot on his armour, in the foot's local space. */
const spot = (f: Foot, i: number, side = 0) => {
  const w = f.meta.halfWidth * f.type.scale;
  const h = f.meta.footHeight * f.type.scale;
  // the lower part of his armour: that's what's on screen while he hovers
  const xs = [-0.35, 0.3, -0.05, 0.42, -0.45, 0.1];
  const ys = [-0.2, -0.3, -0.12, -0.24, -0.34, -0.16];
  const x = xs[i % xs.length] * w;
  return { x: side ? side * Math.abs(x || 0.3 * w) : x, y: ys[i % ys.length] * h };
};
/** Where the glint and parry shield sit: on the part of him that's on screen, clear of the boss bar. */
const guardY = (f: Foot) => Math.max(f.y - f.meta.footHeight * f.scale * 0.3, Math.min(350, f.y - 40));
/** Local foot point → world. */
const world = (f: Foot, lx: number, ly: number) => ({ x: f.root.x + lx * f.root.scaleX, y: f.root.y + ly * f.root.scaleY });
const shards = (v: Arena, x: number, y: number, n: number, burst = false) => {
  for (let i = 0; i < n; i++) {
    const s = v.sc.add.image(x, y, 'p_colossus_shard').setScale(0.45 + crand() * 0.4).setAngle(crand() * 360);
    v.fxLayer.add(s);
    const dx = (crand() - 0.5) * (burst ? 900 : 300);
    const up = burst ? 200 + crand() * 300 : 60 + crand() * 100;
    v.sc.tweens.add({ targets: s, x: x + dx, duration: burst ? 1100 : 900, ease: 'Linear' });
    v.sc.tweens.add({
      targets: s,
      y: y - up,
      duration: burst ? 300 : 220,
      ease: 'Quad.Out',
      onComplete: () => {
        v.sc.tweens.add({ targets: s, y: 1150, angle: s.angle + (crand() - 0.5) * 720, duration: burst ? 900 : 800, ease: 'Quad.In', onComplete: () => s.destroy() });
      },
    });
  }
};
/** A whole slab of plating breaks away and tumbles off the table. */
const slab = (v: Arena, x: number, y: number, kick = 0) => {
  const s = v.sc.add.image(x, y, 'p_colossus_chunk').setScale(0.7).setAngle((crand() - 0.5) * 30);
  v.fxLayer.add(s);
  const dir = kick || (crand() < 0.5 ? -1 : 1);
  v.sc.tweens.add({ targets: s, x: x + dir * (160 + crand() * 200), duration: 1000, ease: 'Linear' });
  v.sc.tweens.add({
    targets: s,
    y: y - 90,
    duration: 240,
    ease: 'Quad.Out',
    onComplete: () => {
      v.sc.tweens.add({ targets: s, y: 1200, angle: s.angle + dir * (200 + crand() * 200), duration: 760, ease: 'Quad.In', onComplete: () => s.destroy() });
    },
  });
};
/** Every crack bursts: his plating falls away in slabs. */
const shatterAll = (v: Arena, f: Foot) => {
  const pic = picOf(f);
  for (const c of pic.cracks) {
    const w = world(f, c.x, c.y);
    slab(v, w.x, w.y, Math.sign(c.x) || 1);
    shards(v, w.x, w.y, 3, true);
    c.destroy();
  }
  pic.cracks.length = 0;
  const cy = Math.max(f.y - 160, 300);
  shards(v, f.x, cy, 8, true);
  for (let i = 0; i < 3; i++) slab(v, f.x + (i - 1) * 90, cy);
};
const dropLine = (v: Arena) => {
  const l = smithLine;
  smithLine = null;
  if (l) v.sc.tweens.add({ targets: l, alpha: 0, duration: 180, onComplete: () => l.destroy() });
};

choreo<ColossusBeat<Foot>>('colossus', {
  crack: ({ f, pieces }, v) => {
    const pic = picOf(f);
    const at = spot(f, pic.cracks.length);
    const sc = 0.55 + crand() * 0.15;
    const img = v.sc.add.image(at.x, at.y, 'p_colossus_crack').setScale(sc * 0.4).setAngle(crand() * 360).setAlpha(0);
    f.root.add(img);
    pic.cracks.push(img);
    // the crack splits open: it snaps out past full size, then settles
    v.sc.tweens.add({
      targets: img,
      alpha: 1,
      scale: sc * 1.15,
      duration: 110,
      ease: 'Quad.Out',
      onComplete: () => {
        v.sc.tweens.add({ targets: img, scale: sc, duration: 160, ease: 'Sine.Out' });
      },
    });
    const w = world(f, at.x, at.y);
    shards(v, w.x, w.y, 4);
    slab(v, w.x, w.y, Math.sign(at.x) || 1);
    v.fx.impact(w.x, w.y, true);
    v.shake(160, 0.006);
    v.sfx(pieces > 0 ? 'sfx_colossus_crack' : 'sfx_colossus_shatter');
    if (pieces > 0) v.quip(w.x, w.y - 90, `CRACK! (${pieces} LEFT)`, '#e6ebf2', 40);
    else v.quip(f.x, Math.max(f.y - 140, 360), 'SHELL BROKEN!', '#7dff9a', 54);
  },
  shatterAll: ({ f }, v) => shatterAll(v, f),
  shattered: ({ f }, v) => {
    // every slab of plating bursts off him at once
    const cy = Math.max(f.y - 160, 300);
    shatterAll(v, f);
    v.fx.explosion(f.x, cy, 260);
    shards(v, f.x, cy, 14, true);
    for (let i = 0; i < 4; i++) slab(v, f.x + (i - 1.5) * 110, cy - 40 + crand() * 80);
    v.flash(160, 255, 255, 255);
    v.sfx('sfx_colossus_shatter');
    v.quip(f.x, Math.max(f.y + 60, 420), 'SHATTERED!', '#ffffff', 60);
  },
  chip: ({ x, y }, v) => v.fx.puff(x, y, 3),
  clang: ({ x, y, label }, v) => {
    v.quip(x, y - 50, label, '#c7ccd4', label === 'CLANG!' ? 30 : 28);
    v.sfx('sfx_colossus_clang', { throttle: 120 });
  },
  plate: ({ f, side }, v) => {
    const pic = picOf(f);
    const at = spot(f, pic.plates.length + 1, side);
    const img = v.sc.add.image(at.x, at.y, 'p_colossus_plate').setScale(0);
    f.root.add(img);
    pic.plates.push(img);
    v.sc.tweens.add({ targets: img, scale: 1.25, duration: 220, ease: 'Back.Out' });
    // fresh from the forge: it glows hot, then cools to steel
    img.setTintFill(0xffb050);
    v.sc.time.delayedCall(120, () => img.active && img.setTint(0xffc890));
    v.sc.time.delayedCall(700, () => img.active && img.clearTint());
  },
  plateOff: ({ f, left }, v) => {
    const img = picOf(f).plates.pop();
    if (!img) return;
    const w = world(f, img.x, img.y);
    img.destroy();
    shards(v, w.x, w.y, 3);
    slab(v, w.x, w.y, Math.sign(img.x) || 1);
    v.fx.impact(w.x, w.y, true);
    v.sfx('sfx_colossus_crack');
    v.quip(w.x, w.y - 90, left ? `PLATE OFF! (${left} LEFT)` : 'ARMOUR OFF!', '#7dff9a', 42);
  },
  glint: ({ f, warn }, v) => {
    glintImg = v.sc.add.image(f.x, guardY(f), 'p_colossus_glint').setScale(0.3).setAlpha(0.95);
    v.fxLayer.add(glintImg);
    v.sc.tweens.add({ targets: glintImg, scale: 2, angle: 90, duration: warn * 1000, ease: 'Sine.In' });
    v.quip(f.x, guardY(f) + 150, 'GLINT!', '#ffe14d', 50);
    v.sfx('sfx_colossus_glint');
  },
  glintEnd: () => {
    glintImg?.destroy();
    glintImg = null;
  },
  shieldUp: ({ f }, v) => {
    shieldImg = v.sc.add.image(f.x, guardY(f) + 80, 'p_colossus_shield').setScale(0.2).setAngle(-25).setAlpha(0.95);
    v.fxLayer.add(shieldImg);
    v.sc.tweens.add({ targets: shieldImg, scale: 0.9, angle: 0, duration: 200, ease: 'Back.Out' });
    v.fx.ring(f.x, guardY(f), 0xffd34d, 1.2, 1);
    v.sfx('sfx_kit_shieldup');
  },
  guardAt: ({ f }) => {
    shieldImg?.setPosition(f.x, guardY(f));
    glintImg?.setPosition(f.x, guardY(f));
  },
  shieldDown: (_e, v) => {
    const s = shieldImg;
    shieldImg = null;
    if (s) v.sc.tweens.add({ targets: s, alpha: 0, scale: 0.6, duration: 200, onComplete: () => s.destroy() });
  },
  parried: ({ f, x, y }, v) => {
    v.fx.ring(x, y, 0xffd34d, 0.9, 1);
    v.quip(f.x, guardY(f) + 170, 'PARRIED!', '#ffd34d', 48);
    v.sfx('sfx_colossus_parry', { throttle: 150 });
    if (shieldImg) {
      // the shield takes the blow: a white flash, a knock and sparks off its face
      const sh = shieldImg;
      sh.setTintFill(0xffffff);
      v.sc.time.delayedCall(70, () => sh.active && sh.clearTint());
      v.sc.tweens.add({ targets: sh, scale: { from: 1.05, to: 0.9 }, angle: { from: (crand() - 0.5) * 16, to: 0 }, duration: 160, ease: 'Back.Out' });
      v.fx.impact(sh.x, sh.y, true);
    }
  },
  parryOff: () => {
    glintImg?.destroy();
    glintImg = null;
    shieldImg?.destroy();
    shieldImg = null;
  },
  smith: ({ s }, v) => v.quip(s.x, 300, 'BLACKSMITH!', '#ff9a3d', 42),
  smithLine: ({ s, to }, v) => {
    if (!smithLine) {
      smithLine = v.sc.add.image(s.x, s.y - 120, 'p_run_arrow').setOrigin(0, 0.5).setTint(0xffa040).setAlpha(0);
      v.fxLayer.add(smithLine);
      v.sc.tweens.add({ targets: smithLine, alpha: { from: 0.4, to: 1 }, duration: 220, yoyo: true, repeat: -1 });
    }
    const fx = s.x + Math.sign(to.x - s.x) * 120;
    const fy = s.y - 120;
    const ex = to.x - Math.sign(to.x - s.x) * 60;
    const ey = to.y - 120;
    smithLine.setPosition(fx, fy).setRotation(Math.atan2(ey - fy, ex - fx)).setDisplaySize(Math.max(60, Math.hypot(ex - fx, ey - fy)), 34);
  },
  smithLineGone: (_e, v) => dropLine(v),
  hammerTime: ({ s }, v) => {
    v.quip(s.x, s.y - s.meta.footHeight * s.scale - 30, 'HAMMER TIME!', '#ff9a3d', 38);
    // three quick orange flashes, not one long solid fill
    v.sfx('sfx_colossus_smith');
    for (let i = 0; i < 3; i++) v.sc.time.delayedCall(i * 260, () => s.alive && s.flash(0xff9a3d, 110));
  },
  smithPose: ({ s, rot }) => {
    s.root.rotation = rot;
  },
  smithSwing: ({ s }, v) => {
    s.root.parentContainer?.bringToTop(s.root);
    v.sfx('sfx_whoosh', { volume: 0.7, rate: 0.9 });
  },
  blow: ({ s, side }, v) => {
    v.sc.tweens.add({ targets: s.root, rotation: { from: side * 0.55, to: -side * 0.15 }, duration: 110, ease: 'Quad.In' });
  },
  blowHit: ({ s, x, i }, v) => {
    v.fx.impact(x, s.y - 80, true);
    v.shake(110, 0.004 + i * 0.002);
    if (i === 1) {
      v.sfx('sfx_colossus_anvil');
      v.quip(s.x, s.y - s.meta.footHeight * s.scale - 30, 'FRESH PLATE!', '#ff9a3d', 42);
    } else v.sfx('sfx_colossus_clang', { volume: 0.7 });
  },
  smithLeave: ({ s }, v) => {
    s.shadow.setVisible(false);
    clockOf(v.sc).tween({ targets: s.root, y: -500, rotation: 0, duration: 700, delay: 520, ease: 'Back.In' });
  },
});

// ——— Stage 6 mini-boss: UFO TOE ———

interface BeamPic {
  b: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  slice: Phaser.GameObjects.Image | null;
  rings: Phaser.Time.TimerEvent;
}
const beams = new WeakMap<Beam<Pizza>, BeamPic>();

choreo<UfoBeat<Pizza>>('ufotoe', {
  beam: ({ b: bm }, v) => {
    const { p, top, bottom, width, sec } = bm;
    // the beam shoots down from the saucer, a glow pools on the pizza, and a slice starts to lift
    const b = v.sc.add.image(p.x, top, 'p_ufo_beam').setOrigin(0.5, 0).setAlpha(0.95);
    b.setDisplaySize(width, bottom - top);
    const fullSY = b.scaleY;
    b.setScale(b.scaleX, 0.01);
    v.fxLayer.add(b);
    v.sc.tweens.add({ targets: b, scaleY: fullSY, duration: 220, ease: 'Quad.Out' });
    v.sc.tweens.add({ targets: b, alpha: { from: 0.8, to: 1 }, duration: 160, yoyo: true, repeat: -1, delay: 220 });
    const glow = v.sc.add.image(p.x, p.surfaceY, 'p_ufo_glow').setAlpha(0);
    glow.setDisplaySize(width * 1.15, width * 0.42);
    v.fxLayer.add(glow);
    v.sc.tweens.add({ targets: glow, alpha: 1, duration: 300 });
    const key = `slice_${p.type.id}`;
    const slice = v.sc.textures.exists(key) ? v.sc.add.image(p.x, p.surfaceY - 20, key) : null;
    if (slice) {
      slice.setScale(120 / slice.width);
      v.fxLayer.add(slice);
      // it rises the whole way up the beam: when it reaches the saucer, it's gone
      v.sc.tweens.add({ targets: slice, y: top + 50, duration: sec * 1000, ease: 'Sine.In' });
      v.sc.tweens.add({ targets: slice, angle: { from: -12, to: 12 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    // rings climb the beam, so it reads as pulling up
    const rings = v.sc.time.addEvent({
      delay: 260,
      loop: true,
      callback: () => {
        const r = v.sc.add.image(p.x, bottom - 20, 'p_ufo_ring').setAlpha(0.9);
        r.setDisplaySize(width * 0.95, width * 0.22);
        v.fxLayer.add(r);
        const sx = r.scaleX;
        const sy = r.scaleY;
        v.sc.tweens.add({ targets: r, y: top + 30, scaleX: sx * 0.32, scaleY: sy * 0.32, alpha: 0.2, duration: 1100, ease: 'Sine.In', onComplete: () => r.destroy() });
      },
    });
    v.sfx('sfx_ufotoe_beam');
    v.quip(p.x, p.surfaceY - 190, 'TRACTOR BEAM!', '#a0ff8c', 36);
    beams.set(bm, { b, glow, slice, rings });
  },
  beamEnd: ({ b: bm, broken }, v) => {
    const pic = beams.get(bm);
    if (!pic) return;
    const { b, glow, slice, rings } = pic;
    const { p, top } = bm;
    rings.remove();
    v.sc.tweens.killTweensOf(b);
    if (broken) {
      // it sputters out: a quick flicker, then gone; the slice drops back onto the pizza
      v.sc.tweens.add({
        targets: b,
        alpha: { from: 0.2, to: 0.9 },
        duration: 45,
        yoyo: true,
        repeat: 2,
        onComplete: () => {
          v.sc.tweens.add({ targets: b, alpha: 0, scaleX: b.scaleX * 0.3, duration: 160, onComplete: () => b.destroy() });
        },
      });
      if (slice) {
        v.sc.tweens.killTweensOf(slice);
        v.sc.tweens.add({
          targets: slice,
          y: p.surfaceY - 10,
          angle: 0,
          duration: 320,
          ease: 'Bounce.Out',
          onComplete: () => {
            v.sc.tweens.add({ targets: slice, alpha: 0, duration: 200, onComplete: () => slice.destroy() });
          },
        });
      }
    } else {
      v.sc.tweens.add({ targets: b, alpha: 0, duration: 200, onComplete: () => b.destroy() });
      if (slice) {
        v.sc.tweens.killTweensOf(slice);
        v.sc.tweens.add({ targets: slice, y: top, scale: 0, duration: 200, ease: 'Quad.In', onComplete: () => slice.destroy() });
      }
    }
    v.sc.tweens.add({ targets: glow, alpha: 0, duration: 250, onComplete: () => glow.destroy() });
  },
  beamBroken: ({ b, x, y }, v) => {
    v.quip(b.p.x, b.p.surfaceY - 230, 'BEAM BROKEN!', '#7dff9a', 38);
    v.sfx('sfx_ufotoe_beambreak');
    v.fx.impact(x, y, true);
  },
  abduct: (_e, v) => v.sfx('sfx_ufotoe_abduct'),
  twin: (_e, v) => v.sfx('sfx_ufotoe_twin'),
});

// ——— Stage 6 boss: COSMIC CROC ———

/** Re-read the mouse's world point (the camera moved under a still mouse) and hand it to the scene's pointer. */
function refreshPointer(v: Arena): void {
  const ptr = v.sc.input.activePointer;
  if (!ptr || ptr.wasTouch || !ptr.moveTime) return;
  ptr.updateWorldPoint(v.sc.cameras.main);
  (v.sc as unknown as { movePointer?: (p: Phaser.Input.Pointer) => void }).movePointer?.(ptr);
}

/** While the camera is turned, keep every world text readable. Centred texts (quips, hit counts) turn
 * against the camera as it rotates. Texts hung from an edge (the pizza names and perks) fade out while
 * it turns, then come back upside down in the world, which reads the right way up on screen, in the
 * same place. Returns the function that stops it (texts go back once the camera is upright again). */
function uprightTexts(v: Arena): () => void {
  interface Was {
    rot: number;
    ox: number;
    oy: number;
    alpha: number;
    /** The rotation we last set: anything else means the text was reused (a pooled quip) or reset. */
    set: number;
    flipped: boolean;
    faded: boolean;
  }
  const was = new Map<Phaser.GameObjects.Text, Was>();
  let stopping = false;
  const cam = v.sc.cameras.main as unknown as { rotation: number };
  const restore = (t: Phaser.GameObjects.Text, w: Was) => {
    if (!t.active) return;
    if (Math.abs(t.rotation - w.set) < 1e-4) t.setRotation(w.rot);
    if (w.flipped) t.setOrigin(w.ox, w.oy);
    if (w.faded && t.alpha === 0) t.setAlpha(w.alpha);
  };
  const fix = (t: Phaser.GameObjects.Text, th: number) => {
    let w = was.get(t);
    if (w && Math.abs(t.rotation - w.set) > 1e-4) {
      // reused or reset by its owner: start again from how it is now
      if (w.flipped) t.setOrigin(1 - t.originX, 1 - t.originY);
      w = undefined;
    }
    if (!w) {
      w = { rot: t.rotation, ox: t.originX, oy: t.originY, alpha: t.alpha, set: t.rotation, flipped: false, faded: false };
      was.set(t, w);
    }
    const centred = Math.abs(w.ox - 0.5) < 0.01 && Math.abs(w.oy - 0.5) < 0.01;
    if (centred) {
      t.setRotation(w.rot - th);
    } else if (Math.abs(th - Math.PI) < 0.02) {
      // fully over: flip in place (swapping the origin keeps it covering the same spot)
      if (!w.flipped) {
        w.flipped = true;
        t.setOrigin(1 - w.ox, 1 - w.oy);
      }
      if (w.faded && t.alpha === 0) t.setAlpha(w.alpha);
      w.faded = false;
      t.setRotation(w.rot + Math.PI);
    } else if (th > 0.02) {
      // mid-turn: hidden rather than spinning about its edge
      if (!w.faded) {
        w.faded = true;
        w.alpha = t.alpha;
      }
      if (w.flipped) {
        w.flipped = false;
        t.setOrigin(w.ox, w.oy);
      }
      t.setAlpha(0);
      t.setRotation(w.rot);
    }
    w.set = t.rotation;
  };
  const walk = (list: Phaser.GameObjects.GameObject[], th: number) => {
    for (const o of list) {
      if (o instanceof Phaser.GameObjects.Text) fix(o, th);
      else if (o instanceof Phaser.GameObjects.Container || o instanceof Phaser.GameObjects.Layer) walk(o.list as Phaser.GameObjects.GameObject[], th);
    }
  };
  const done = () => {
    v.sc.events.off('postupdate', tick);
    v.sc.events.off('shutdown', done);
    for (const [t, w] of was) restore(t, w);
    was.clear();
  };
  const tick = () => {
    const th = Phaser.Math.Angle.Wrap(cam.rotation);
    const turn = Math.abs(th);
    if (stopping && turn < 0.001) {
      done();
      return;
    }
    walk(v.sc.children.list, turn);
    for (const t of was.keys()) if (!t.active) was.delete(t);
  };
  v.sc.events.on('postupdate', tick);
  v.sc.events.once('shutdown', done);
  return () => {
    stopping = true;
  };
}

let stopUpright: (() => void) | null = null;

choreo<CosmicCrocBeat<Foot, Pizza>>('cosmiccroc', {
  flip: ({ on }, v) => {
    const cam = v.sc.cameras.main;
    v.sc.tweens.killTweensOf(cam);
    // words in the world stay readable while it's upside down
    if (on && !stopUpright) stopUpright = uprightTexts(v);
    if (!on) {
      stopUpright?.();
      stopUpright = null;
    }
    // smacks land where the peel is drawn: keep the pointer's world point fresh while the camera turns
    clockOf(v.sc).tween({ targets: cam, rotation: on ? Math.PI : 0, duration: 1200, ease: 'Sine.InOut', onUpdate: () => refreshPointer(v), onComplete: () => refreshPointer(v) });
    v.sfx('sfx_cosmiccroc_flip');
    if (on) v.rumble(0.5, 500);
  },
  gravity: (_e, v) => v.quip(960, 520, 'GRAVITY FLIP!', '#c9a0ff', 60),
  hole: ({ p, y }, v) => {
    v.sfx('sfx_cosmiccroc_blackhole');
    v.quip(p.x, y + 150, 'BLACK HOLE!', '#c9a0ff', 44);
  },
  holeSpin: ({ prop }) => {
    const img = propImage(prop as PropState);
    if (img) img.angle += 4;
  },
  holeHit: ({ p, y }, v) => v.fx.ring(p.x, y, 0xffffff, 0.8, 0.6),
  holeFail: (_e, v) => v.sfx('sfx_cosmiccroc_holeclose', { volume: 0.6 }),
  pull: ({ p, y }, v) => v.fx.ring(p.x, y, 0xb06bff, 0.5, 0.6),
  pulled: ({ o }) => o.setPhaseAura(0xb06bff),
  unpulled: ({ o }) => o.setPhaseAura(null),
});
