// The choreography of the Stages 1–3 fights (src/core/bosses/act1a.ts): the Head Waiter and his delivery waiters,
// Bigfoot, the Chimney Sweep, the Iron Heel, Sandcastle Sam and King Honk, played from their beats. Looks only:
// nothing here changes the state (a picture's own numbers excepted: a boss's size for the squashes, in its brain's
// data, as the director's). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { clockOf } from '../../../core/clock';
import { auraFor } from '../../../core/bosses/brain';
import type { Act1aBeat, BigfootBeat, BigStep, Blast, Chimney, ClownKingBeat, Delivery, HeadWaiterBeat, IronHeelBeat, Pie, Piston, Pour, SandcastleBeat, Splat, SweepBeat, Trap, Vent } from '../../../core/bosses/act1a';
import { W } from '../../../config';
import { CX } from '../../../art/feetCommon';
import { styledCanvas } from '../../../art/feetArt';
import { REST } from '../../../art/style/kit';
import { DEL_TRAY_BOX, DEL_TRAY_K, DEL_TRAY_ORIGIN } from '../../../content/props/act1a';
import { DEL_TRAY } from '../../../content/style/delivery';
import { HW_TRAY } from '../../../content/style/bosses-3';
import { ui } from '../../../ui/ui';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { crand } from '../../../systems/cosmeticRandom';
import { baseScale, setBaseScale } from './director';
import { choreo } from './index';

// ——— the act's shared moments ———

choreo<Act1aBeat<Foot>>('act1a', {
  // (it runs after the feet have drawn, so the shake shows)
  hold: ({ f, shake: s }) => {
    f.root.setPosition(f.x + (crand() - 0.5) * s * 2, f.y + (crand() - 0.5) * s);
  },
  unhold: ({ f }) => {
    f.root.setPosition(f.x, f.y);
  },
});

// ——— 1. The Head Waiter ———

interface DeliveryPic {
  /** The tray he carries at his side (a picture on him). */
  img: Phaser.GameObjects.Image;
  /** His dotted path to the Head Waiter. */
  path: Phaser.GameObjects.Graphics;
}
const deliveries = new WeakMap<Delivery<Foot>, DeliveryPic>();

/** Where a delivery waiter hands the tray over: beside the Head Waiter, on his own side (as the fight works it out). */
const spot = (f: Foot, w: Foot) => {
  const side = Math.sign(w.x - f.x) || 1;
  return { side, x: f.x + side * (f.meta.halfWidth * f.scale * 0.72 + w.meta.halfWidth * w.scale * 0.55) };
};

/** The dotted line from the delivery waiter to the Head Waiter, its dots marching towards him. */
function drawPath(v: Arena, f: Foot, d: Delivery<Foot>, g: Phaser.GameObjects.Graphics): void {
  g.clear();
  const w = d.w;
  const to = spot(f, w);
  const y = w.y - w.meta.footHeight * w.scale * 0.5;
  const x0 = Phaser.Math.Clamp(w.x - to.side * w.meta.halfWidth * w.scale * 0.9, 20, W - 20);
  const x1 = to.x + to.side * 10;
  const len = Math.abs(x1 - x0);
  if (len < 30) return;
  const dir = Math.sign(x1 - x0);
  const step = 34;
  const off = (v.now() * 90) % step;
  const pulse = 0.65 + 0.35 * Math.sin(v.now() * 8);
  for (let s = off; s < len - 10; s += step) {
    const x = x0 + dir * s;
    g.fillStyle(0x2a1810, 0.7 * pulse).fillCircle(x, y, 7.5);
    g.fillStyle(0xffd23f, pulse).fillCircle(x, y, 5);
  }
  // an arrowhead at the Head Waiter's end
  const ax = x1;
  g.fillStyle(0x2a1810, 0.8 * pulse).fillTriangle(ax + dir * 14, y, ax - dir * 6, y - 14, ax - dir * 6, y + 14);
  g.fillStyle(0xffd23f, pulse).fillTriangle(ax + dir * 9, y, ax - dir * 3, y - 9, ax - dir * 3, y + 9);
}

function syncHwBar(v: Arena, f: Foot): void {
  ui.hud.setBoss(f.type.name, f.hp / f.maxHp, f.type.mini ? Math.max(1, v.bossPhases() - 1) : v.bossPhases(), f.phase);
}

choreo<HeadWaiterBeat<Foot, Pizza>>('headwaiter', {
  delivery: ({ d }, v) => {
    const w = d.w;
    // the tray he carries at his side: a picture of its own, so it can be dropped or handed over
    const ts = w.type.scale;
    const img = v.sc.add
      .image((DEL_TRAY.x - CX) * ts, (DEL_TRAY.y - w.meta.footHeight) * ts, 'p_dw_tray')
      .setOrigin(DEL_TRAY_ORIGIN.x / DEL_TRAY_BOX.w, DEL_TRAY_ORIGIN.y / DEL_TRAY_BOX.h)
      .setScale(ts / DEL_TRAY_K);
    w.root.add(img);
    // he walks in front of every foot (the Head Waiter too), so his tray and the hand-over read
    v.overFeetLayer.add(w.root);
    const path = v.sc.add.graphics();
    v.fxLayer.add(path);
    deliveries.set(d, { img, path });
  },
  bare: ({ d }, v) => {
    // with animation off his still art has the tray painted on: show the body without it (the picture is the tray)
    const w = d.w;
    if (w.liveHost || w.shiny || w.elite) return;
    const key = 'dw_body_bare';
    if (!v.sc.textures.exists(key)) v.sc.textures.addCanvas(key, styledCanvas(w.type, REST, { live: false, noShield: true }));
    w.setArtTexture(key);
  },
  seen: ({ d, words }, v) => {
    const w = d.w;
    v.quip(w.x, Math.max(190, w.y - w.meta.footHeight * w.scale - 30), words, '#ffffff', 34);
    v.sfx('sfx_headwaiter_service', { volume: 0.45, rate: 1.2 });
  },
  walk: ({ f, d }, v) => {
    d.w.root.rotation = Math.sin(v.now() * 9) * 0.05;
    const pic = deliveries.get(d);
    if (pic) drawPath(v, f, d, pic.path);
  },
  handOver: (e) => {
    const { f, d } = e;
    const w = d.w;
    const pic = deliveries.get(d);
    if (!pic) return;
    const m = pic.img.getWorldTransformMatrix();
    // (the salver starts its swing at the size it was carried: his tray against the Head Waiter's shield)
    e.from = { x: m.tx, y: m.ty, k: Phaser.Math.Clamp((DEL_TRAY.rx * w.scale) / (HW_TRAY.r * f.scale), 0.2, 1) };
    pic.img.destroy();
    pic.path.destroy();
  },
  served: ({ f, w, heal, at }, v) => {
    if (at) v.fx.puff(at.x, at.y - 30, 10);
    v.fx.ring(f.x, f.cy, 0x7dff9a, 1.5, 0.5);
    v.quip(f.x, Math.max(200, f.cy - 190), `MMM! +${heal} HP`, '#7dff9a', 44);
    v.sc.time.delayedCall(450, () => v.quip(w.x + (w.x < f.x ? -60 : 60), Math.max(190, w.y - w.meta.footHeight * w.scale - 10), 'BON APPÉTIT!', '#ffffff', 28));
    v.sfx('sfx_gulp', { volume: 0.9 });
    v.sfx('sfx_heal', { volume: 0.6 });
    syncHwBar(v, f);
  },
  dropped: ({ d }, v) => {
    const pic = deliveries.get(d);
    if (!pic) return;
    pic.path.destroy();
    const m = pic.img.getWorldTransformMatrix();
    const x = m.tx;
    const y = m.ty;
    const s = Math.hypot(m.a, m.b);
    pic.img.destroy();
    const img = v.sc.add.image(x, y, 'p_dw_tray').setOrigin(DEL_TRAY_ORIGIN.x / DEL_TRAY_BOX.w, DEL_TRAY_ORIGIN.y / DEL_TRAY_BOX.h).setScale(s);
    v.fxLayer.add(img);
    const p = v.alivePizzas().reduce<Pizza | null>((b, q) => (!b || Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b), null);
    const ty = p ? p.surfaceY - 24 : 860;
    const dir = x < W / 2 ? 1 : -1;
    v.quip(x, Math.max(200, y - 70), 'ORDER DROPPED!', '#7dff9a', 38);
    v.sfx('sfx_whoosh', { volume: 0.5, rate: 0.8 });
    v.sc.tweens.add({
      targets: img,
      y: ty,
      x: x + dir * 40,
      angle: dir * 160,
      duration: 480,
      ease: 'Quad.In',
      onComplete: () => {
        v.sfx('sfx_trayclatter');
        v.sfx('sfx_hitsplat', { volume: 0.7 });
        v.fx.impact(img.x, ty, false);
        v.shake(90, 0.003);
        // the dish splats where it landed (only a mess: it hurts nothing)
        const splat = v.sc.add.image(img.x, ty + 10, 'p_dw_splat').setScale(0.1).setAlpha(0.95);
        v.fxLayer.add(splat);
        v.fxLayer.moveDown(splat);
        v.sc.tweens.add({ targets: splat, scale: 0.55, duration: 160, ease: 'Back.Out' });
        v.sc.tweens.add({ targets: splat, alpha: 0, delay: 1600, duration: 500, onComplete: () => splat.destroy() });
        // the tray bounces off and spins away
        v.sc.tweens.add({ targets: img, x: img.x + dir * 160, y: ty - 120, angle: img.angle + dir * 260, duration: 420, ease: 'Quad.Out' });
        v.sc.tweens.add({ targets: img, alpha: 0, delay: 240, duration: 260, onComplete: () => img.destroy() });
      },
    });
  },
  recalled: ({ d }) => {
    deliveries.get(d)?.path.destroy();
  },
  leave: ({ w, delay }, v) => {
    w.shadow.setVisible(false);
    clockOf(v.sc).tween({ targets: w.root, y: -500, duration: 700, delay, ease: 'Back.In' });
  },
  service: ({ f }, v) => {
    v.quip(f.x, f.cy - 150, 'SERVICE!', '#ffffff', 46);
    v.sfx('sfx_headwaiter_service');
  },
  bow: ({ w }, v) => {
    v.sc.time.delayedCall(1200, () => {
      if (!w.alive) return;
      v.quip(w.x, Math.max(190, w.y - 40), 'BON APPÉTIT!', '#ffffff', 30);
      v.sfx('sfx_headwaiter_service', { volume: 0.5 });
    });
  },
  shortStaffed: ({ f }, v) => {
    v.quip(f.x, f.cy - 150, 'SHORT-STAFFED!', '#7dff9a', 42);
  },
  moreStaff: ({ f }, v) => {
    v.quip(f.x, f.cy - 160, 'MORE STAFF!', '#ff4d3d', 50);
  },
  over: (_e, v) => {
    // (the delivery waiters' still body without the tray, made for Animated feet off: once they've all gone)
    clockOf(v.sc).after(1500, () => {
      if (v.sc.textures.exists('dw_body_bare') && !v.allFeet().some((o) => o.type.id === 'deliverywaiter' && o.state !== 'gone')) v.sc.textures.remove('dw_body_bare');
    });
  },
});

// ——— 2. Bigfoot ———

interface StepPic {
  base: Phaser.GameObjects.Graphics;
  target: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  tally: Phaser.GameObjects.Text;
}
const steps = new WeakMap<BigStep<Foot, Pizza>, StepPic>();
const traps = new WeakMap<Trap, Phaser.GameObjects.Image>();

/** Where an answer's word goes: beside the target. */
const beside = (q: BigStep<Foot, Pizza>) => {
  const p = q.at();
  return { x: p.x + (p.x < W / 2 ? 1 : -1) * q.R * 2.2, y: p.y, at: p };
};

choreo<BigfootBeat<Foot, Pizza>>('bigfoot', {
  step: ({ f, q }, v) => {
    v.quip(f.x, 380, 'BIG STEP!', '#ffd23f', 50);
    v.sfx('sfx_warning', { volume: 0.4 });
    const base = v.sc.add.graphics();
    const target = v.sc.add.image(0, 0, 'p_qte_target').setScale(0);
    const ring = v.sc.add.graphics();
    const tally = v.sc.add.text(0, 0, 'CLICK ON GREEN!', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '38px', color: '#7dff9a', stroke: '#2a1810', strokeThickness: 9 }).setOrigin(0.5);
    v.fxLayer.add([base, target, ring, tally]);
    base.setAlpha(0);
    tally.setAlpha(0);
    v.sc.tweens.add({ targets: target, scale: 1, duration: 260, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: [base, tally], alpha: 1, duration: 260 });
    steps.set(q, { base, target, ring, tally });
  },
  stepTick: ({ q }) => {
    const pic = steps.get(q);
    if (!pic) return;
    const { base, target, tally } = pic;
    const { R, win, need, got } = q;
    const p = q.at();
    target.setPosition(p.x, p.y);
    tally.setPosition(p.x, p.y - R * (1 + win) - 34);
    // the stage: a dark backing for contrast, the green window to close the ring on, and a pip per answer
    base.clear();
    base.fillStyle(0x2a1810, 0.5).fillCircle(p.x, p.y, R * (1 + win) + 14);
    base.fillStyle(0x3ddc6a, 0.9).fillCircle(p.x, p.y, R * (1 + win));
    base.fillStyle(0x1a3a22, 0.85).fillCircle(p.x, p.y, R * (1 - win));
    base.lineStyle(6, 0x2a1810, 1).strokeCircle(p.x, p.y, R * (1 + win)).strokeCircle(p.x, p.y, R * (1 - win));
    base.lineStyle(3, 0xc8ffd4, 0.9).strokeCircle(p.x, p.y, R * (1 + win) - 5);
    const pipY = p.y + R * (1 + win) + 36;
    for (let i = 0; i < need; i++) {
      const px = p.x + (i - (need - 1) / 2) * 44;
      base.fillStyle(i < got ? 0x7dff9a : 0x2a1810, i < got ? 1 : 0.75).fillCircle(px, pipY, 14);
      base.lineStyle(5, i < got ? 0x2a1810 : 0xfff6e2, 1).strokeCircle(px, pipY, 14);
    }
  },
  ringTick: ({ q, pause }) => {
    const pic = steps.get(q);
    if (!pic) return;
    const { ring, target } = pic;
    ring.clear();
    if (pause) {
      target.setTint(0xffffff);
      return;
    }
    const p = q.at();
    const { R, win } = q;
    const r = q.radius();
    const late = r < R * (1 - win);
    const green = q.green();
    const col = green ? 0x7dff9a : late ? 0xff4d3d : 0xffffff;
    // a glow while it's in the window: now!
    if (green) ring.lineStyle(34, 0x7dff9a, 0.35).strokeCircle(p.x, p.y, r);
    ring.lineStyle(20, 0x2a1810, 1).strokeCircle(p.x, p.y, r);
    ring.lineStyle(11, col, 1).strokeCircle(p.x, p.y, r);
    target.setTint(green ? 0x9dffb0 : 0xffffff);
    target.setScale(green ? 1.12 : 1);
  },
  ring: (_e, v) => {
    v.sfx('sfx_bigfoot_ring');
  },
  ringOk: ({ q }, v) => {
    const b = beside(q);
    v.fx.ring(b.at.x, b.at.y, 0x7dff9a, 1, 1);
    v.quip(b.x, b.y, 'NICE!', '#7dff9a', 50);
    v.sfx('sfx_bigfoot_ringok');
  },
  ringMiss: ({ q }, v) => {
    const b = beside(q);
    v.quip(b.x, b.y, 'MISS!', '#ff8a6a', 50);
    v.sfx('sfx_bigfoot_bigstep', { volume: 0.45, rate: 1.4 });
    v.shake(160, 0.004);
  },
  stepEnd: ({ q }, v) => {
    const pic = steps.get(q);
    if (!pic) return;
    const { base, target, ring, tally } = pic;
    ring.destroy();
    const parts = [base, target, tally];
    v.sc.tweens.add({ targets: parts, alpha: 0, duration: 220, onComplete: () => [...parts, ring].forEach((o) => o.destroy()) });
    v.sc.tweens.add({ targets: target, scale: 0.4, duration: 220 });
  },
  stumbled: ({ f }, v) => {
    v.quip(f.x, f.y - 60, 'STUMBLED!', '#7dff9a', 48);
  },
  crushed: (_e, v) => {
    v.shake(400, 0.014);
    v.sfx('sfx_bigfoot_bigstep');
  },
  pound: ({ f }, v) => {
    v.quip(f.x, 380, 'GROUND POUND!', '#ffd23f', 48);
    v.sfx('sfx_warning', { volume: 0.45, rate: 0.8 });
  },
  trapHit: ({ x, y }, v) => {
    v.fx.glint(x, y, 2);
  },
  trapSet: ({ trap }, v) => {
    const img = v.sc.add.image(trap.x, trap.y, 'p_trap3').setScale(0.95);
    v.fx.ring(trap.x, trap.y, 0x7dff9a, 1.2, 1);
    v.fxLayer.add(img);
    traps.set(trap, img);
  },
  trapSnap: ({ f, trap }, v) => {
    traps.get(trap)?.setTexture('p_trap_shut');
    v.shake(500, 0.016);
    v.rumble(0.9, 400);
    v.sfx('sfx_crit');
    v.sfx('sfx_bigfoot_trapsnap');
    v.quip(f.x, f.y - 160, 'OUCH!', '#ff4d3d', 72);
  },
  trapGone: ({ trap, fade }, v) => {
    const im = traps.get(trap);
    if (!im) return;
    if (fade) v.sc.tweens.add({ targets: im, alpha: 0, delay: 400, duration: 400, onComplete: () => im.destroy() });
    else im.destroy();
  },
  pounded: ({ p }, v) => {
    v.shake(600, 0.02);
    v.rumble(1, 450);
    v.sfx('sfx_bigfoot_pound');
    v.fx.explosion(p.x, p.surfaceY, 170);
  },
  rampage: (_e, v) => {
    v.sfx('sfx_bigfoot_rampage');
  },
  blocked: ({ t }, v) => {
    v.quip(t.x, t.cy - 110, 'BLOCKED', '#c7ccd4', 32);
    v.sfx('sfx_kit_shieldblock', { throttle: 150 });
  },
});

// ——— 3. Chimney Sweep ———

const chimneys = new WeakMap<Chimney<Pizza>, Phaser.GameObjects.Image>();

choreo<SweepBeat<Foot, Pizza>>('sweep', {
  chimney: ({ c }, v) => {
    const img = v.sc.add.image(c.at.x, c.at.y, 'p_chimney').setOrigin(0.5, 0).setScale(c.p.radius / 154);
    v.underLayer.add(img);
    chimneys.set(c, img);
  },
  knocked: ({ c }, v) => {
    const img = chimneys.get(c);
    if (!img) return;
    v.fx.puff(img.x, img.y + 40, 6);
    v.sfx('sfx_slap_1', { volume: 0.7 });
    v.quip(img.x, img.y + 20, 'KNOCKED DOWN!', '#7dff9a', 30);
  },
  chimneysAt: ({ list }) => {
    for (const c of list) chimneys.get(c)?.setPosition(c.at.x, c.at.y);
  },
  chimneyGone: ({ c }) => {
    chimneys.get(c)?.destroy();
  },
  sootTell: ({ f, p }, v) => {
    v.quip(f.x, f.cy - 150, 'SOOT CLOUD!', '#cfcfcf', 42);
    v.sfx('sfx_sweep_brush');
    for (let i = 0; i < 4; i++) v.sc.time.delayedCall(i * 150, () => v.fx.puff(p.x + (crand() - 0.5) * 120, 140 + i * 60, 10));
  },
  soot: (_e, v) => {
    v.sfx('sfx_sweep_soot');
  },
  // the hop's tell: soot puffs up out of the chimney over that pizza, where he'll pop out
  hopTell: ({ p, sec }, v) => {
    v.fx.ring(p.x, 300, 0x9a9a9a, 1.2, 0.35);
    v.quip(p.x, 270, 'PUFF!', '#e6e6e6', 36);
    const n = Math.max(3, Math.round(sec / 0.16));
    for (let i = 0; i < n; i++) v.sc.time.delayedCall((i * sec * 1000) / n, () => v.fx.puff(p.x + (crand() - 0.5) * 70, 320 - i * 14, 6));
    v.sfx('sfx_sweep_soot', { volume: 0.45 });
  },
  // Mild and Regular: he stops to brush the soot off his boot (open to smacks)
  brushOff: ({ f, sec }, v) => {
    v.quip(f.x, Math.max(f.cy - 110, 220), 'BRUSHING OFF…', '#e6e6e6', 36);
    const n = Math.max(2, Math.round(sec / 0.5));
    for (let i = 0; i < n; i++) v.sc.time.delayedCall(i * 500 + 250, () => f.alive && v.fx.puff(f.x + (crand() - 0.5) * 60, f.y - 20, 4));
    v.sfx('sfx_sweep_brush', { volume: 0.6 });
  },
  hop: ({ f, from }, v) => {
    v.fx.puff(from.x, from.cy, 10);
    v.fx.puff(f.x, f.cy, 10);
    v.quip(f.x, f.cy - 150, 'POP!', '#cfcfcf', 36);
    v.sfx('sfx_sweep_hop');
  },
  brick: (_e, v) => {
    v.sfx('sfx_sweep_brick', { throttle: 120 });
  },
});

// ——— 4. The Iron Heel ———

interface BlastPic {
  col: Phaser.GameObjects.Graphics;
  rail: Phaser.GameObjects.Graphics;
  pips: Phaser.GameObjects.Graphics;
  orb: Phaser.GameObjects.Image;
  lnc: Phaser.GameObjects.Image;
}
const blasts = new WeakMap<Blast<Pizza>, BlastPic>();
const vents = new WeakMap<Vent, { ring: Phaser.GameObjects.Image; wisps: Phaser.Time.TimerEvent }>();
const pistons = new WeakMap<Piston<Pizza>, { col: Phaser.GameObjects.Image; valve: Phaser.GameObjects.Image }>();

choreo<IronHeelBeat<Foot, Pizza>>('ironheel', {
  blast: ({ f, b }, v) => {
    const { p, lo, hi, ly, half, top, railY } = b;
    v.quip(f.x, 360, 'POWER BLAST!', '#9ad8ff', 50);
    v.sfx('sfx_warning', { volume: 0.45, rate: 0.7 });
    // his lane glows, with arrows down to the launcher's rail, so you know where it has to be
    const col = v.sc.add.graphics();
    col.fillStyle(0x6ad0ff, 0.16).fillRoundedRect(p.x - half, top, half * 2, railY - top + 20, 30);
    col.lineStyle(10, 0x0a2a40, 0.5).strokeRoundedRect(p.x - half, top, half * 2, railY - top + 20, 30);
    col.lineStyle(5, 0x9ae8ff, 0.95).strokeRoundedRect(p.x - half, top, half * 2, railY - top + 20, 30);
    for (let y = top + 70; y < ly - 120; y += 90) {
      col.fillStyle(0x0a2a40, 0.5).fillTriangle(p.x - 44, y - 4, p.x + 44, y - 4, p.x, y + 44);
      col.fillStyle(0x9ae8ff, 0.85).fillTriangle(p.x - 34, y, p.x + 34, y, p.x, y + 34);
    }
    // the rail it rides on, with the firing zone under his lane lit up
    const rail = v.sc.add.graphics();
    rail.lineStyle(18, 0x2a1810, 1).lineBetween(lo - 130, railY, hi + 130, railY);
    rail.lineStyle(9, 0x9aa2ae, 1).lineBetween(lo - 130, railY, hi + 130, railY);
    rail.lineStyle(3, 0xffffff, 0.6).lineBetween(lo - 130, railY - 2, hi + 130, railY - 2);
    rail.fillStyle(0x2a1810, 1).fillRoundedRect(p.x - half - 6, railY - 15, half * 2 + 12, 30, 12);
    rail.fillStyle(0x6ad0ff, 1).fillRoundedRect(p.x - half, railY - 9, half * 2, 18, 8);
    for (const x of [lo - 130, hi + 130]) rail.fillStyle(0x2a1810, 1).fillCircle(x, railY, 16).fillStyle(0x9aa2ae, 1).fillCircle(x, railY, 10);
    const pips = v.sc.add.graphics();
    v.fxLayer.add([col, rail, pips]);
    col.setAlpha(0);
    rail.setAlpha(0);
    v.sc.tweens.add({ targets: rail, alpha: 1, duration: 250 });
    v.sc.tweens.add({ targets: col, alpha: { from: 0.55, to: 1 }, duration: 320, yoyo: true, repeat: -1 });
    const orb = v.sc.add.image(f.x, f.y + 40, 'p_blastorb').setScale(0.2).setBlendMode(Phaser.BlendModes.ADD);
    const lnc = v.sc.add.image(b.lx, ly, 'p_launcher').setScale(0);
    v.fxLayer.add([orb, lnc]);
    v.sc.tweens.add({ targets: lnc, scale: 0.85, duration: 260, ease: 'Back.Out' });
    v.sfx('sfx_ironheel_charge');
    v.sfx('sfx_ironheel_launcher');
    blasts.set(b, { col, rail, pips, orb, lnc });
  },
  blastTick: ({ f, b, dt }, v) => {
    const pic = blasts.get(b);
    if (!pic) return;
    const { pips, orb, lnc } = pic;
    const { p, need, passes, inLane, railY, half } = b;
    lnc.setPosition(b.lx, b.ly);
    // (a launcher fired into another lane stays greyed while it reloads)
    if (b.reload <= 0) lnc.setTint(inLane ? 0x9dffb0 : 0xffffff);
    // the charge: a growing glow, harder shaking and sparks drawn in
    const k = Math.min(1, (passes + (inLane ? 0.5 : 0)) / need);
    // the charge, on the firing zone: a light per pass, and the blast comes when all four are lit
    pips.clear();
    for (let i = 0; i < need; i++) {
      const px = p.x + (i - (need - 1) / 2) * Math.min(40, (half * 2) / need);
      pips.fillStyle(0x2a1810, 1).fillCircle(px, railY, 11);
      pips.fillStyle(i < passes ? 0xffa53d : 0x0a2a40, 1).fillCircle(px, railY, 7);
    }
    orb.setPosition(f.x, f.y + 40).setScale(0.3 + k * 1.1 + Math.sin(v.now() * 20) * 0.05);
    if (crand() < dt * 14) {
      const ang = crand() * Math.PI * 2;
      const s = v.sc.add.circle(f.x + Math.cos(ang) * 220, f.y + 40 + Math.sin(ang) * 160, 7, 0x9ae8ff).setBlendMode(Phaser.BlendModes.ADD);
      v.fxLayer.add(s);
      v.sc.tweens.add({ targets: s, x: f.x, y: f.y + 40, scale: 0.3, duration: 380, ease: 'Quad.In', onComplete: () => s.destroy() });
    }
  },
  launcherHit: ({ b }, v) => {
    const lnc = blasts.get(b)?.lnc;
    if (lnc) v.fx.impact(lnc.x, lnc.y, true);
  },
  wrongLane: ({ b, x }, v) => {
    blasts.get(b)?.lnc.setTint(0x8a909a);
    v.quip(x, b.ly - 120, 'WRONG LANE!', '#ffd23f', 32);
  },
  rocket: ({ x, y0, y }, v) => {
    const r = v.sc.add.image(x, y0, 'p_rocket');
    v.fxLayer.add(r);
    v.sfx('sfx_ironheel_rocket');
    clockOf(v.sc).tween({ targets: r, y, duration: 380, ease: 'Quad.In', onComplete: () => r.destroy() });
  },
  laneCleared: ({ x }, v) => {
    v.fx.explosion(x, 240, 90);
  },
  backfire: ({ f }, v) => {
    v.fx.explosion(f.x, f.y, 160);
    v.sfx('sfx_ironheel_blast', { volume: 0.7, rate: 1.2 });
    v.sfx('sfx_crit');
    v.quip(f.x, f.y - 40, 'BACKFIRE!', '#7dff9a', 54);
  },
  beam: ({ f, p }, v) => {
    // the texture is a horizontal gradient: stretch it down the lane
    const beam = v.sc.add.image(p.x, f.y + 30, 'p_blastbeam').setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD);
    beam.setDisplaySize(190, p.surfaceY - f.y - 30);
    v.fxLayer.add(beam);
    v.sc.tweens.add({ targets: beam, alpha: 0, duration: 650, delay: 200, onComplete: () => beam.destroy() });
    v.flash(200, 160, 230, 255);
    v.shake(500, 0.016);
    v.sfx('sfx_ironheel_blast');
    v.fx.explosion(p.x, p.surfaceY, 170);
  },
  blastEnd: ({ b }, v) => {
    const pic = blasts.get(b);
    if (!pic) return;
    const all = [pic.orb, pic.lnc, pic.col, pic.rail, pic.pips];
    v.sc.tweens.killTweensOf(pic.col);
    v.sc.tweens.add({ targets: all, alpha: 0, duration: 250, onComplete: () => all.forEach((o) => o.destroy()) });
  },
  vent: ({ v: vt }, v) => {
    const { x, y, R } = vt;
    const ring = v.sc.add.image(x, y, 'p_ventwarn').setScale(0).setAlpha(0.9);
    v.fxLayer.add(ring);
    v.sc.tweens.add({ targets: ring, scale: (R * 2) / 360, duration: 220, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: ring, alpha: { from: 0.55, to: 1 }, duration: 160, yoyo: true, repeat: -1 });
    v.quip(x, y - R - 30, 'HISS…', '#ffe8c0', 34);
    v.sfx('sfx_ironheel_hiss');
    const wisps = v.sc.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => {
        const s = v.sc.add.image(x + (crand() - 0.5) * 60, y, 'p_steam').setScale(0.25).setAlpha(0.7);
        v.fxLayer.add(s);
        v.sc.tweens.add({ targets: s, y: y - 70, alpha: 0, duration: 500, onComplete: () => s.destroy() });
      },
    });
    vents.set(vt, { ring, wisps });
  },
  ventEnd: ({ v: vt }, v) => {
    const pic = vents.get(vt);
    if (!pic) return;
    pic.wisps.remove();
    v.sc.tweens.killTweensOf(pic.ring);
    pic.ring.destroy();
  },
  steam: ({ v: vt }, v) => {
    const { x, y, R } = vt;
    v.sfx('sfx_ironheel_steam');
    for (let i = 0; i < 7; i++) {
      const s = v.sc.add.image(x + (crand() - 0.5) * R, y + (crand() - 0.5) * 60, 'p_steam').setScale(0.6).setAlpha(0.95);
      v.fxLayer.add(s);
      v.sc.tweens.add({ targets: s, y: s.y - 220 - crand() * 80, scale: 1.4, alpha: 0, duration: 800, onComplete: () => s.destroy() });
    }
  },
  overheat: ({ f }, v) => {
    f.tint(0xff8060);
    v.quip(f.x, f.cy - 150, 'OVERHEATED: ARMOUR 0', '#ffd23f', 38);
    v.sfx('sfx_ironheel_vent');
  },
  cooled: ({ f }) => {
    f.tint(null);
  },
  piston: ({ s }, v) => {
    const { p } = s;
    const col = v.sc.add.image(p.x, p.baseY + 220, 'p_piston').setScale(1, 1).setOrigin(0.5, 0);
    v.underLayer.add(col);
    const valve = v.sc.add.image(s.at.x, s.at.y, 'p_valve');
    v.fxLayer.add(valve);
    pistons.set(s, { col, valve });
  },
  pistonsAt: ({ list }) => {
    for (const s of list) {
      const pic = pistons.get(s);
      if (!pic) continue;
      if (s.lockT <= 0) pic.valve.clearTint();
      pic.col.setPosition(s.p.x, s.p.y + 30);
      pic.valve.setPosition(s.at.x, s.at.y);
    }
  },
  valve: ({ s, deep }, v) => {
    const valve = pistons.get(s)?.valve;
    if (!valve) return;
    valve.setTint(0x8a909a);
    v.quip(valve.x, valve.y - 60, deep && s.lift > 0 ? 'ONE STEP DOWN!' : 'LOCKED!', '#7dff9a', 36);
    v.sfx('sfx_ironheel_valve', { throttle: 120 });
  },
  press: ({ s }, v) => {
    // hiss + steam one second before it moves
    const puff = v.sc.add.image(s.p.x, s.p.y + 40, 'p_steam').setAlpha(0.8).setScale(0.6);
    v.fxLayer.add(puff);
    v.sc.tweens.add({ targets: puff, y: puff.y - 120, alpha: 0, scale: 1, duration: 1000, onComplete: () => puff.destroy() });
    v.sfx('sfx_ironheel_press');
  },
  pressed: ({ s }, v) => {
    v.quip(s.p.x, s.p.y - 120, s.lift > 0 ? 'RAISED!' : 'LOWERED', s.lift > 0 ? '#ff8a6a' : '#9ad8ff', 34);
  },
  rockets: (_e, v) => {
    v.sfx('sfx_ironheel_rocket', { volume: 0.6 });
  },
  rocketHit: ({ p }, v) => {
    v.fx.explosion(p.x, p.surfaceY, 160);
    v.sfx('sfx_explosion', { volume: 0.7 });
  },
  pistonGone: ({ s }) => {
    const pic = pistons.get(s);
    pic?.col.destroy();
    pic?.valve.destroy();
  },
});

// ——— 5. Sandcastle Sam ———

const pours = new WeakMap<Pour<Pizza>, Phaser.GameObjects.Image>();

choreo<SandcastleBeat<Foot, Pizza>>('sandcastle', {
  walls: ({ f }, v) => {
    v.quip(f.x, f.cy - 150, 'SAND WALLS!', '#f8dca0', 44);
    v.sfx('sfx_sandcastle_shovel');
    f.tint(0xffe0a0);
    const { sy } = baseScale(f);
    v.sc.tweens.add({ targets: f.root, scaleY: { from: sy, to: sy * 0.9 }, duration: 220, yoyo: true, repeat: 1, onComplete: () => f.root.setScale(f.root.scaleX, sy) });
  },
  wallsDone: ({ f }) => {
    f.tint(null);
  },
  wallsUp: (_e, v) => {
    v.sfx('sfx_sandcastle_walls');
  },
  pour: ({ s }, v) => {
    const { p } = s;
    const img = v.sc.add.image(s.x, s.y, 'p_dough').setTint(0xf0d090).setScale(0.3);
    v.fxLayer.add(img);
    v.sfx('sfx_sandcastle_pour');
    clockOf(v.sc).tween({ targets: img, x: p.x, y: p.surfaceY - 20, scale: 0.75, duration: 380, ease: 'Quad.In' });
    pours.set(s, img);
  },
  sandLand: ({ s }, v) => {
    const { p } = s;
    v.fx.puff(p.x, p.surfaceY - 20, 14);
    v.sfx('sfx_sandcastle_sandland');
    const img = pours.get(s);
    if (img) v.sc.tweens.add({ targets: img, alpha: 0, delay: 500, duration: 500, onComplete: () => img.destroy() });
  },
});

// ——— 6. King Honk ———

const splats = new WeakMap<Splat, Phaser.GameObjects.Image>();
const pies = new WeakMap<Pie, Phaser.GameObjects.Image>();

/** The King's picture's own size, for the squashes (after a size change). */
const noteSize = (f: Foot) => setBaseScale(f, f.root.scaleX, f.root.scaleY);

choreo<ClownKingBeat<Foot>>('clownking', {
  splat: ({ s }, v) => {
    const img = v.sc.add.image(s.x, s.y, 'p_creamsplat').setScale(0.3).setAlpha(0.97).setAngle((crand() - 0.5) * 30);
    v.fxLayer.add(img);
    // it lands with a squash, then the cream slowly slides down the screen
    v.sc.tweens.add({ targets: img, scaleX: 1.08, scaleY: 1.0, duration: 260, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: img, y: s.y + 60, duration: 9000, ease: 'Sine.In' });
    splats.set(s, img);
  },
  wipe: ({ s }, v) => {
    const img = splats.get(s);
    v.fx.puff(s.x + (crand() - 0.5) * 220, s.y + (crand() - 0.5) * 160, 8);
    v.sfx('sfx_squish', { volume: 0.6, rate: 1.2 });
    if (!img) return;
    if (s.left <= 0) {
      v.quip(s.x, s.y - 80, 'WIPED!', '#7dff9a', 44);
      v.sc.tweens.killTweensOf(img);
      v.sc.tweens.add({ targets: img, alpha: 0, scaleX: img.scaleX * 1.2, scaleY: 0.1, y: img.y + 120, duration: 260, ease: 'Quad.In', onComplete: () => img.destroy() });
    } else {
      // a wipe smears it thinner and paler
      v.sc.tweens.add({ targets: img, scaleX: img.scaleX * 0.85, scaleY: img.scaleY * 0.78, alpha: 0.8, duration: 140, ease: 'Quad.Out' });
    }
  },
  splatGone: ({ s }, v) => {
    const img = splats.get(s);
    if (img) v.sc.tweens.add({ targets: img, alpha: 0, duration: 600, onComplete: () => img.destroy() });
  },
  poof: ({ o }, v) => {
    v.fx.puff(o.cx, o.cy, 10);
  },
  leap: ({ f }, v) => {
    v.quip(f.x, f.cy - 160, 'WHICH ONE IS REAL?', '#b06bff', 42);
    v.sfx('sfx_clownking_leap');
  },
  decoy: ({ d, f }) => {
    d.setPhaseAura(auraFor(f.phase));
  },
  sized: ({ o, ms }) => {
    o.drawSize(ms);
  },
  shuffled: ({ f }) => {
    noteSize(f);
  },
  drop: ({ k }, v) => {
    v.sfx('sfx_clownking_decoydrop', { rate: 0.9 + k * 0.1 });
  },
  found: ({ f }, v) => {
    v.quip(f.x, f.cy - 160, 'FOUND ME!', '#b06bff', 42);
  },
  solved: ({ f }, v) => {
    clockOf(v.sc).after(300, () => noteSize(f));
  },
  honkWind: (_e, v) => {
    v.sfx('sfx_clownking_honkwind');
  },
  honk: ({ f }, v) => {
    v.sfx('sfx_clownking_honk');
    v.fx.ring(f.x, f.cy, 0xff3d7f, 1.4, 1);
  },
  pie: ({ f, pie }, v) => {
    const img = v.sc.add.image(pie.at.x, pie.at.y, 'p_pie2').setScale(0.45);
    v.fxLayer.add(img);
    v.sfx('sfx_clownking_pie');
    v.quip(f.x, f.cy - 160, 'PIE!', '#ffffff', 44);
    // a slow lob that grows as it comes at the screen (its picture follows the pie's flight)
    clockOf(v.sc).tween({ targets: img, angle: 360, scale: 1.05, duration: 1150, ease: 'Quad.In', onUpdate: () => img.setPosition(pie.at.x, pie.at.y) });
    pies.set(pie, img);
  },
  pieGone: ({ pie }) => {
    pies.get(pie)?.destroy();
  },
  pieSplat: (_e, v) => {
    v.sfx('sfx_clownking_piesplat');
    v.shake(200, 0.006);
  },
  pieBlocked: ({ pie }, v) => {
    const img = pies.get(pie);
    if (!img) return;
    v.fx.impact(img.x, img.y, true);
    v.quip(img.x, img.y - 60, 'BLOCKED!', '#7dff9a', 36);
    v.sfx('sfx_clownking_piesplat', { volume: 0.6, rate: 1.3 });
    v.sc.tweens.add({ targets: img, alpha: 0, y: img.y - 300, duration: 300, onComplete: () => img.destroy() });
  },
});
