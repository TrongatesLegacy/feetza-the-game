// The Persian army, drawn (its rules are src/core/acts/persians.ts): the Immortals' smoke and return, the archers'
// bows and arrows, the cavalry's rear and dust, the chariot's wheel, line and hub mark, and the Satrap's crests and
// gold lines, from the 'persians' beats. Looks only, apart from one hand-off the rules read as they always did: where
// the chariot's hub is drawn (`chariotHub`: the redrawn wheel rides the foot's rig). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { W } from '../../../config';
import { type Arrow, AURA_R, chariotHub, footH, type PersiansBeat, wheelSpot } from '../../../core/acts/persians';
import { CHARIOT_HUB } from '../../../content/style/chariot-wheel';
import { styleFor } from '../../../art/style/registry';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import { bruteLive, immortalLive } from '../../footLive';
import { footPic } from '../pictures';
import { choreo } from '../bosses/index';

const tex = (v: Arena, key: string) => (v.sc.textures.exists(key) ? key : 'soft');

/** The hub in the world, where it's drawn now (redrawn, it rides the foot's rig: its swing and squash). */
function hubWorld(f: Foot): { x: number; y: number; r: number } {
  const w = wheelSpot(f);
  const s = f.root.scaleX || 1;
  if (styleFor(f.type.id)) {
    const [x, y] = f.styleWorld(...CHARIOT_HUB);
    return { x, y, r: w.r * s };
  }
  return { x: f.x + w.x * s, y: f.y + w.y * s, r: w.r * s };
}
chariotHub.at = (f) => hubWorld(footPic(f));

const bows = new WeakMap<Foot, Phaser.GameObjects.Image>();
const arrows = new WeakMap<Arrow, Phaser.GameObjects.Image>();
const wheels = new WeakMap<Foot, Phaser.GameObjects.Image>();
const line = new WeakMap<Foot, Phaser.GameObjects.Graphics>();
/** The hub's target ring and the direction chevrons, over everything while it revs and rolls. */
const hubMark = new WeakMap<Foot, Phaser.GameObjects.Graphics>();
const pips = new WeakMap<Foot, Phaser.GameObjects.Image>();
const links = new WeakMap<Foot, Phaser.GameObjects.Graphics>();

function drawHubMark(v: Arena, f: Foot, t: number, revving: boolean): void {
  let g = hubMark.get(f);
  if (!g) {
    g = v.sc.add.graphics();
    v.fxLayer.add(g);
    hubMark.set(f, g);
  }
  const w = hubWorld(f);
  const r = Math.max(56, w.r * 0.6);
  const pulse = 0.5 + 0.5 * Math.sin(t * (revving ? 16 : 10));
  g.clear();
  // the target: the hit circle itself, pulsing, with an outer ring that breathes
  g.lineStyle(10, 0x2a1810, 0.6).strokeCircle(w.x, w.y, r);
  g.lineStyle(6, 0xffd23f, 0.75 + 0.25 * pulse).strokeCircle(w.x, w.y, r);
  g.lineStyle(4, 0xff4d3d, 0.5 * (1 - pulse)).strokeCircle(w.x, w.y, r + 14 + pulse * 18);
  if (!revving) return;
  // chevrons along the row, the way it's about to roll
  const dir = Math.sign(Number(f.brain.toX) - Number(f.brain.fromX)) || 1;
  for (let i = 0; i < 3; i++) {
    const cx = w.x + dir * (r + 40 + i * 46 + pulse * 10);
    const cy = w.y;
    g.lineStyle(8, 0xff4d3d, 0.9 - i * 0.25).beginPath();
    g.moveTo(cx - dir * 14, cy - 20);
    g.lineTo(cx + dir * 6, cy);
    g.lineTo(cx - dir * 14, cy + 20);
    g.strokePath();
  }
}

function drawLine(v: Arena, f: Foot, y: number, left: number): void {
  let g = line.get(f);
  if (!g) {
    g = v.sc.add.graphics();
    v.underLayer.add(g);
    line.set(f, g);
  }
  const x0 = Number(f.brain.fromX);
  const x1 = Number(f.brain.toX);
  g.clear();
  const pulse = 0.35 + 0.25 * Math.abs(Math.sin(left * 9));
  g.fillStyle(0xff4d3d, pulse * 0.5).fillRoundedRect(Math.min(x0, x1) - 40, y - 30, Math.abs(x1 - x0) + 80, 40, 20);
  g.lineStyle(4, 0xff4d3d, pulse + 0.2).strokeRoundedRect(Math.min(x0, x1) - 40, y - 30, Math.abs(x1 - x0) + 80, 40, 20);
}

/** Where an arrow is at k of its flight (its picture's rotation looks a little ahead). */
const arrowPos = (ar: Arrow<Foot>, k: number) => ({ x: ar.from.x + (ar.to.x - ar.from.x) * k, y: ar.from.y + (ar.to.y - ar.from.y) * k - Math.sin(k * Math.PI) * 70 });

choreo<PersiansBeat<Foot>>('persians', {
  immortal: ({ f, dt }, v) => {
    immortalLive(f, dt);
    // light catches the chrome mask now and then
    if (f.state === 'hover' && crand() < dt * 0.8) v.fx.glint(f.cx + (crand() - 0.5) * 60, f.cy - footH(f) * 0.3);
  },
  noReturn: ({ f }, v) => v.quip(f.x, Math.max(220, f.cy - 140), 'NO RETURN!', '#ff9a4a', 32),
  flamesTake: ({ f }, v) => {
    v.quip(f.x, Math.max(240, f.cy - 150), 'THE FLAMES TAKE IT!', '#ff9a4a', 36);
    v.sfx('sfx_immortalfall', { volume: 0.8, throttle: 200 });
    v.fx.burn(f.cx, f.cy);
  },
  immortalsReturn: ({ n }, v) => {
    /** Seconds the replacement takes to step out of the smoke. */
    const RETURN_FADE = 0.45;
    n.setVisualAlpha(0);
    v.sc.tweens.addCounter({ from: 0, to: 1, duration: RETURN_FADE * 1000, onUpdate: (tw) => n.alive && n.setVisualAlpha(tw.getValue() ?? 1) });
    // it steps out of a cloud of its own black smoke (footLive.ts boils it up on its first frame)
    v.fx.ring(n.x, n.cy, 0x2a2630, 1.1, 0.7);
    v.quip(n.x, Math.max(240, n.cy - 160), 'THE IMMORTALS RETURN!', '#d8dce4', 38);
    v.sfx('sfx_immortalreturn', { volume: 0.85, throttle: 200 });
  },
  brute: ({ f, dt }) => bruteLive(f, dt),
  bow: ({ f }, v) => {
    let bow = bows.get(f);
    if (!bow) {
      bow = v.sc.add.image(0, 0, tex(v, 'pa_bow'));
      f.root.add(bow);
      bows.set(f, bow);
    }
    const H = footH(f);
    bow.setDisplaySize(H * 0.24, H * 0.6);
    const draw = Number(f.brain.drawK ?? 0);
    bow.setPosition(f.meta.legWidth * f.type.scale * 0.62 + draw * 10, -H * 0.4).setAngle(-12 - draw * 16);
  },
  bowDraw: (_e, v) => v.sfx('sfx_bowdraw', { volume: 0.6, throttle: 150 }),
  bowTell: ({ f, dt }, v) => {
    if (crand() < dt * 8) v.fx.glint(f.x + f.meta.legWidth * f.type.scale * 0.7, f.cy - footH(f) * 0.2);
  },
  loosed: ({ ar }, v) => {
    const img = v.sc.add.image(ar.from.x, ar.from.y, tex(v, 'pa_arrow')).setDisplaySize(120, 37);
    v.fxLayer.add(img);
    arrows.set(ar, img);
    v.sfx('sfx_arrowloose', { volume: 0.7, throttle: 80 });
  },
  arrowAt: ({ ar }) => {
    const img = arrows.get(ar);
    if (!img) return;
    const p = arrowPos(ar, ar.k);
    const q = arrowPos(ar, Math.min(1, ar.k + 0.02));
    img.setPosition(p.x, p.y).setRotation(Math.atan2(q.y - p.y, q.x - p.x));
  },
  arrowLanded: ({ ar, pinned }, v) => {
    const img = arrows.get(ar);
    if (pinned) {
      v.sfx('sfx_arrowthunk', { volume: 0.8, throttle: 100 });
      v.fx.impact(img?.x ?? ar.at.x, img?.y ?? ar.at.y, false);
    } else v.sfx('sfx_arrowthunk', { volume: 0.4, rate: 1.2, throttle: 100 });
    // it sticks a moment where it struck, then fades
    if (img) v.sc.tweens.add({ targets: img, alpha: 0, delay: 250, duration: 300, onComplete: () => img.destroy() });
  },
  arrowBatted: ({ ar }, v) => {
    const img = arrows.get(ar);
    const x = img?.x ?? ar.at.x;
    const y = img?.y ?? ar.at.y;
    v.fx.impact(x, y, true);
    v.sfx('sfx_slap_2', { volume: 0.8 });
    v.quip(x, y - 60, 'BATTED BACK!', '#7dff9a', 34);
    if (img) v.sc.tweens.add({ targets: img, alpha: 0, scale: img.scale * 0.6, angle: img.angle + 180, duration: 160, onComplete: () => img.destroy() });
  },
  chargeLanded: ({ f }, v) => {
    v.shake(140, 0.005);
    v.fx.puff(f.x, f.y, 10);
  },
  rear: ({ f }, v) => {
    v.sc.tweens.add({ targets: f.root, scaleY: f.root.scaleY * 0.84, duration: 150, yoyo: true, ease: 'Sine.InOut' });
    v.sfx('sfx_neigh', { volume: 0.7, throttle: 300 });
    if (crand() < 0.4 && f.x > 0 && f.x < W) v.quip(f.x, Math.max(200, f.cy - 140), cpick(f.type.quips ?? ['CHARGE!']), '#ffd23f', 32);
  },
  unhorsed: ({ f }, v) => {
    v.quip(f.x, Math.max(220, f.cy - 140), 'UNHORSED!', '#7dff9a', 36);
    v.sfx('sfx_neigh', { volume: 0.6, rate: 1.3, throttle: 200 });
    v.fx.puff(f.x, f.y, 12);
  },
  gallop: (_e, v) => v.sfx('sfx_gallop', { volume: 0.75, throttle: 300 }),
  galloping: ({ f, dx, dt }, v) => {
    if (crand() < dt * 14) v.fx.puff(f.x - Math.sign(dx) * 40, f.y, 2);
  },
  wheel: ({ f, moved, dt, rolling }, v) => {
    const ws = wheelSpot(f);
    const s = f.root.scaleX || 1;
    // the old art's wheel is a prop spun here; the redrawn one is live art that spins itself (src/content/styleLive)
    let img = wheels.get(f);
    if (!img && !styleFor(f.type.id)) {
      img = v.sc.add.image(ws.x, ws.y, tex(v, 'pa_wheel'));
      f.root.add(img);
      wheels.set(f, img);
    }
    if (!img) return;
    img.setDisplaySize(ws.size, ws.size).setPosition(ws.x, ws.y);
    // the wheel turns with the ground it covers (and idles slowly in the air)
    img.rotation += moved / Math.max(1, ws.r * s) + (rolling ? 0 : dt * 0.6);
  },
  held: ({ f }, v) => {
    v.quip(f.x, Math.max(220, f.cy - 140), 'HELD!', '#ffd890', 38);
    v.fx.ring(f.x, f.y - 30, 0xc9873a, 0.9, 0.6);
  },
  hitTheHub: ({ f }, v) => v.quip(f.x, Math.max(220, f.cy - 170), 'HIT THE HUB!', '#ffd23f', 40),
  rev: ({ f, dt, dir }, v) => {
    const img = wheels.get(f);
    if (img) img.rotation += dt * 18 * dir;
    if (crand() < dt * 16) v.fx.puff(f.x - dir * 60, f.y, 2);
  },
  line: ({ f, y, left }, v) => drawLine(v, f, y, left),
  hubMark: ({ f, t, revving }, v) => drawHubMark(v, f, t, revving),
  rolling: ({ f }, v) => {
    line.get(f)?.clear();
    v.sfx('sfx_chariotroll', { volume: 0.8, throttle: 300 });
  },
  rollDust: ({ f, dir, dt }, v) => {
    if (crand() < dt * 20) v.fx.puff(f.x - dir * 50, f.y, 2);
  },
  chipped: (_e, v) => {
    v.sfx('sfx_chariotchip', { volume: 0.8, throttle: 80 });
    v.shake(90, 0.004);
  },
  rollStart: ({ f }, v) => {
    v.sfx('sfx_chariotrev', { volume: 0.8, throttle: 300 });
    v.quip(f.x, Math.max(220, f.cy - 150), cpick(f.type.quips ?? ['ROLL OUT!']), '#ffb070', 34);
  },
  rollEnd: ({ f }) => {
    line.get(f)?.clear();
    hubMark.get(f)?.clear();
  },
  chariotGone: ({ f }) => {
    line.get(f)?.clear();
    hubMark.get(f)?.destroy();
    hubMark.delete(f);
  },
  hubBroken: ({ at: w }, v) => {
    v.fx.impact(w.x, w.y, true);
    v.fx.ring(w.x, w.y, 0xf0c040, 1, 0.8);
    v.shake(160, 0.006);
    v.sfx('sfx_hubbreak', { volume: 0.9, throttle: 100 });
    v.quip(w.x, Math.max(220, w.y - 140), 'WHEEL BROKEN!', '#7dff9a', 42);
    // splinters and bronze fly off the hub
    v.fx.propBurst(w.x, w.y, 0xb07a44, 1.3);
    v.fx.propBurst(w.x, w.y, 0xf0c040, 0.8);
    v.fx.puff(w.x, w.y, 10);
  },
  crest: ({ f, on }, v) => {
    let pip = pips.get(f);
    if (!on) {
      pip?.setVisible(false);
      return;
    }
    if (!pip) {
      pip = v.sc.add.image(0, 0, tex(v, 'pa_crest'));
      f.root.add(pip);
      pips.set(f, pip);
    }
    const H = footH(f);
    pip.setDisplaySize(50, 57).setPosition(-f.meta.legWidth * f.type.scale * 0.62, -H * 0.3).setVisible(true).setScale(pip.scaleX * 0.2, pip.scaleY * 0.2);
    v.sc.tweens.add({ targets: pip, scaleX: pip.scaleX * 5, scaleY: pip.scaleY * 5, duration: 260, ease: 'Back.Out' });
    v.fx.glint(f.cx, f.cy - H * 0.3, 3);
    v.sfx('sfx_satrapbuff', { volume: 0.45, throttle: 400 });
  },
  links: ({ f, now }, v) => {
    let g = links.get(f);
    if (!g) {
      g = v.sc.add.graphics();
      v.fxLayer.add(g);
      links.set(f, g);
    }
    g.clear();
    if (f.y < 0) return;
    const t = now / 1000;
    for (const o of v.allFeet()) {
      if (o === f || !o.alive || !o.brain.satrap || Math.hypot(o.x - f.x, o.cy - f.cy) >= AURA_R) continue;
      g.lineStyle(8, 0x2a1810, 0.35).lineBetween(f.cx, f.cy, o.cx, o.cy);
      g.lineStyle(4, 0xf0c040, 0.6 + 0.25 * Math.sin(t * 6)).lineBetween(f.cx, f.cy, o.cx, o.cy);
    }
    if (crand() < 0.05) v.fx.glint(f.cx + (crand() - 0.5) * 80, f.cy + (crand() - 0.5) * 80);
  },
  linksGone: ({ f }) => {
    links.get(f)?.destroy();
    links.delete(f);
  },
  satrapFalls: ({ f }, v) => v.quip(f.x, Math.max(220, f.cy - 150), 'THE SATRAP FALLS!', '#f0c040', 38),
});
