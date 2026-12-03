// The choreography of Act 9's fights (src/core/bosses/act9.ts): the Minotaur, Medusa, Cerberus and Hades and the
// Titans, played from their beats. Looks only: nothing here changes the state. Cosmetic randomness is crand.
//
// The arenas of Cerberus and Hades (src/content/art/scene-cerberus.ts, scene-hades.ts) listen to these beats too
// (`BossViews.on`): the pack's howl and a paw's temper, a Titan rising and being sent back.

import Phaser from 'phaser';
import { PIZZA_R } from '../../../art/pizzaArt';
import { W } from '../../../config';
import { type Act9Beat, type Burn, type CerberusBeat, type Charge, type HadesBeat, MEDUSA_EYES, type MedusaBeat, type Mirror, type MinotaurBeat, type Rift, type Shadow, type Shatter, type Stare, type Statue, type Temper, type Ticks, type Tilt, type Titan, type Wall, WALL_Y } from '../../../core/bosses/act9';
import { SAFE_TOP } from '../../../core/bosses/nzkit';
import { clockOf } from '../../../core/clock';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import { addCanvas } from '../../assets';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { propImage } from './kit';

const WALL_TOP = WALL_Y - 205;

/** A glowing column down a pizza's lane (a charge path, a stare), redrawn each step until removed. */
function laneGlow(v: Arena, at: () => number, color: number, top: number, bottom: number, w = 150): { set(k: number): void; end(): void } {
  const g = v.sc.add.graphics().setAlpha(0);
  v.fxLayer.addAt(g, 0);
  v.sc.tweens.add({ targets: g, alpha: 1, duration: 160 });
  let k = 0;
  const draw = () => {
    const x = at();
    const pulse = 0.75 + Math.sin(v.now() * 12) * 0.25;
    g.clear();
    g.fillStyle(color, (0.1 + 0.16 * k) * pulse).fillRoundedRect(x - w / 2, top, w, bottom - top, 36);
    g.lineStyle(9, 0x2a1810, 0.35).strokeRoundedRect(x - w / 2, top, w, bottom - top, 36);
    g.lineStyle(5, color, 0.55 + 0.4 * pulse).strokeRoundedRect(x - w / 2, top, w, bottom - top, 36);
    // chevrons running down the lane, faster as it gets closer
    const step = 70;
    const off = (v.now() * (140 + 260 * k)) % step;
    for (let cy = top + 40 + off; cy < bottom - 40; cy += step) {
      const pts = [new Phaser.Math.Vector2(x - 26, cy - 12), new Phaser.Math.Vector2(x, cy + 10), new Phaser.Math.Vector2(x + 26, cy - 12)];
      g.lineStyle(13, 0x2a1810, 0.45).strokePoints(pts, false);
      g.lineStyle(7, color, 0.95).strokePoints(pts, false);
    }
  };
  // (on the game clock, where the fight always kept it: a look's timer)
  const ev = clockOf(v.sc).timer({ delay: 16, loop: true, callback: draw });
  draw();
  let ended = false;
  return {
    set: (n) => (k = n),
    end: () => {
      if (ended) return;
      ended = true;
      ev.remove();
      v.sc.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.destroy() });
    },
  };
}

const shardKeys = new Map<string, string[]>();

/** Break a foot's art into pieces (canvas cut-outs, made once per foot type). */
function shardsOf(v: Arena, f: Foot, n: number): string[] {
  const have = shardKeys.get(f.type.id);
  if (have) return have;
  const src = v.sc.textures.get(f.meta.footKey).getSourceImage() as HTMLCanvasElement;
  const keys: string[] = [];
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const cw = src.width / cols;
  const ch = src.height / rows;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(cw);
      c.height = Math.ceil(ch);
      const ctx = c.getContext('2d')!;
      // a jagged cut, so the pieces read as broken rather than tiled
      ctx.beginPath();
      const pts = 7;
      for (let k = 0; k < pts; k++) {
        const ang = (k / pts) * Math.PI * 2;
        const rr = 0.42 + crand() * 0.16;
        const px = cw / 2 + Math.cos(ang) * cw * rr;
        const py = ch / 2 + Math.sin(ang) * ch * rr;
        if (k) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(src, i * cw, j * ch, cw, ch, 0, 0, cw, ch);
      const key = `shard9_${f.type.id}_${keys.length}`;
      addCanvas(v.sc, key, c);
      keys.push(key);
    }
  shardKeys.set(f.type.id, keys);
  return keys;
}

/** A death that lands: a flash, and the boss bursting into pieces of itself (its slow-mo beat is the core's:
 *  `g.dramatic`). */
function shatter(v: Arena, f: Foot, o: Shatter = {}): void {
  const keys = shardsOf(v, f, o.n ?? 9);
  const s = f.root.scaleX / f.meta.textures.res;
  const src = v.sc.textures.get(f.meta.footKey).getSourceImage() as HTMLCanvasElement;
  const cols = Math.ceil(Math.sqrt(keys.length));
  const rows = Math.ceil(keys.length / cols);
  const x0 = f.x - (src.width * s) / 2;
  const y0 = f.y - src.height * s * f.meta.originY;
  if (o.sfx) v.sfx(o.sfx);
  v.shake(600, 0.014);
  v.rumble(1, 400);
  keys.forEach((k, i) => {
    const cx = x0 + ((i % cols) + 0.5) * (src.width / cols) * s;
    const cy = y0 + (Math.floor(i / cols) + 0.5) * (src.height / rows) * s;
    const img = v.sc.add.image(cx, cy, k).setScale(s);
    if (o.tint !== undefined) img.setTint(o.tint);
    v.fxLayer.add(img);
    const dx = (cx - f.x) * 2.2 + (crand() - 0.5) * 300;
    v.sc.tweens.add({ targets: img, x: cx + dx, duration: 1300, ease: 'Quad.Out' });
    v.sc.tweens.add({ targets: img, y: cy - 260 - crand() * 200, duration: 450, ease: 'Quad.Out', yoyo: true, hold: 60, onComplete: () => v.sc.tweens.add({ targets: img, y: 1200, duration: 700, ease: 'Quad.In', onComplete: () => img.destroy() }) });
    v.sc.tweens.add({ targets: img, angle: (crand() - 0.5) * 720, alpha: { from: 1, to: 0.85 }, duration: 1800 });
  });
  v.fx.party(f.cx, f.cy, 70);
  if (o.burst !== undefined) {
    const g = v.sc.add.image(f.cx, f.cy, 'glow').setTint(o.burst).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5).setAlpha(0.9);
    v.fxLayer.add(g);
    v.sc.tweens.add({ targets: g, scale: 6, alpha: 0, duration: 900, ease: 'Quad.Out', onComplete: () => g.destroy() });
  }
}

choreo<Act9Beat<Foot>>('act9', {
  landed: ({ f, look: o }, v) => {
    v.sfx(o.sfx);
    v.shake(520, 0.012);
    v.rumble(0.9, 320);
    v.flash(220, ...o.flash);
    v.fx.ring(f.x, f.y, 0xffffff, 1.8, 0.4);
    for (let i = 0; i < 8; i++) v.fx.puff(f.x + (crand() - 0.5) * 220, f.y + (crand() - 0.5) * 60, 2);
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 170), o.quip, o.color, 52);
    const sx = f.root.scaleX;
    const sy = f.root.scaleY;
    v.sc.tweens.add({ targets: f.root, scaleY: sy * 0.82, scaleX: sx * 1.12, duration: 110, yoyo: true, ease: 'Quad.Out', onComplete: () => f.root.setScale(sx, sy) });
  },
  shatter: ({ f, o }, v) => shatter(v, f, o),
});

// ——— 25. THE MINOTAUR ———

const wallImgs = new WeakMap<Wall<Pizza>, Phaser.GameObjects.Image>();

interface Pawing {
  glow: ReturnType<typeof laneGlow>;
  paw: Phaser.Tweens.Tween;
  steam: Phaser.Time.TimerEvent;
  tick: Phaser.Time.TimerEvent;
}
const pawings = new WeakMap<Charge<Pizza>, Pawing>();

choreo<MinotaurBeat<Foot, Pizza>>('minotaur', {
  raised: ({ w, delay }, v) => {
    const p = w.p;
    const img = v.sc.add.image(p.x, WALL_Y + 230, 'p9_wall').setOrigin(0.5, 210 / 220).setScale(1.05, 1);
    v.underLayer.add(img);
    v.sc.tweens.add({ targets: img, y: WALL_Y, duration: 520, delay, ease: 'Back.Out', onStart: () => v.fx.puff(p.x, WALL_Y - 20, 6) });
    wallImgs.set(w, img);
  },
  sunk: ({ w }, v) => {
    const img = wallImgs.get(w);
    if (img) v.sc.tweens.add({ targets: img, y: WALL_Y + 240, duration: 420, ease: 'Back.In', onComplete: () => img.destroy() });
  },
  wallAt: ({ w }) => {
    const img = wallImgs.get(w);
    if (img) img.x = w.p.x;
  },
  shifted: (_e, v) => {
    v.sfx('sfx_minotaur_walls');
    v.shake(500, 0.004);
  },
  paw: ({ f, c, quick }, v) => {
    const { p: target, sec } = c;
    const glow = laneGlow(v, () => target.x, 0xff4d3d, SAFE_TOP, target.surfaceY + 20);
    v.quip(target.x, Math.max(SAFE_TOP + 60, f.cy - 160), quick ? 'AGAIN!' : 'SNORT…', '#ff8a6a', 44);
    v.sfx('sfx_minotaur_snort');
    // pawing: it rocks and steam puffs from its nostrils
    const paw = v.sc.tweens.add({ targets: f.root, angle: { from: -4, to: 4 }, duration: 120, yoyo: true, repeat: Math.max(1, Math.round((sec * 1000) / 240) - 1) });
    const steam = v.sc.time.addEvent({ delay: 220, repeat: Math.ceil(sec / 0.22), callback: () => v.fx.puff(f.x + (crand() - 0.5) * 80, f.y - 20, 2) });
    let t = 0;
    const tick = v.sc.time.addEvent({ delay: 16, loop: true, callback: () => glow.set(Math.min(1, (t += 0.016) / sec)) });
    pawings.set(c, { glow, paw, steam, tick });
  },
  pawEnd: ({ f, c }) => {
    const pw = pawings.get(c);
    if (pw) {
      pw.paw.remove();
      pw.steam.remove();
      pw.tick.remove();
    }
    f.root.angle = 0;
  },
  glowEnd: ({ c }) => pawings.get(c)?.glow.end(),
  rush: (_e, v) => {
    v.sfx('sfx_minotaur_charge');
    v.shake(300, 0.006);
  },
  gored: ({ p }, v) => {
    v.sfx('sfx_minotaur_gore');
    v.shake(380, 0.012);
    v.rumble(0.9, 260);
    for (let i = 0; i < 6; i++) v.fx.puff(p.x + (crand() - 0.5) * 200, p.surfaceY, 2);
  },
  blind: ({ f }, v) => {
    v.quip(f.x, Math.max(SAFE_TOP + 60, f.cy - 160), 'CHARGING BLIND!', '#7dff9a', 44);
    v.sfx('sfx_minotaur_charge', { rate: 1.15 });
  },
  crashed: ({ tx, w }, v) => {
    v.sfx('sfx_minotaur_crash');
    v.shake(600, 0.016);
    v.rumble(1, 380);
    v.flash(160, 255, 230, 180);
    v.fx.ring(tx, WALL_TOP + 20, 0xffe0a0, 1.6, 0.5);
    for (let i = 0; i < 10; i++) v.fx.puff(tx + (crand() - 0.5) * 220, WALL_TOP + crand() * 120, 2);
    const img = w && wallImgs.get(w);
    if (w && img) {
      v.sc.tweens.add({ targets: img, angle: { from: -5, to: 5 }, duration: 60, yoyo: true, repeat: 3, onComplete: () => img.setAngle(0) });
      img.setTint(w.crack >= 2 ? 0xb8a890 : 0xd8ccb8);
    }
    v.quip(tx, WALL_TOP - 40, 'WHAM! HIT IT NOW!', '#ffe14d', 46);
  },
  snortLeft: ({ f, left }, v) => v.quip(f.x + 60, f.cy - 120, `${left}!`, '#7dff9a', 40),
  bellow: (_e, v) => v.sfx('sfx_minotaur_bellow'),
});

// ——— 26. MEDUSA ———

/** The private sprite inside a pizza (for tints). */
const imgOf = (p: Pizza) => p.v.img;

const eyeGlows = new WeakMap<Foot, Phaser.GameObjects.Image[]>();
const stones = new WeakMap<Statue<Pizza>, { stone: Phaser.GameObjects.Image; crack: Phaser.GameObjects.Image }>();
const mirrors = new WeakMap<Mirror<Foot>, { img: Phaser.GameObjects.Image; refl: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image }>();
const cones = new WeakMap<Stare<Foot, Pizza>, { cone: Phaser.GameObjects.Graphics; draw: Phaser.Time.TimerEvent }>();

const setEyes = (v: Arena, f: Foot, on: number) => {
  for (const g of eyeGlows.get(f) ?? []) v.sc.tweens.add({ targets: g, alpha: on, duration: 220 });
};

choreo<MedusaBeat<Foot, Pizza>>('medusa', {
  eyes: ({ f }, v) => {
    const hgt = f.meta.footHeight * f.type.scale;
    const hw = f.meta.halfWidth * f.type.scale;
    const list: Phaser.GameObjects.Image[] = [];
    for (const e of MEDUSA_EYES) {
      const g = v.sc.add.image(e.x * hw, -hgt * e.y, 'glow').setTint(0x9dff6a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.35).setAlpha(0.15);
      f.root.add(g);
      list.push(g);
    }
    eyeGlows.set(f, list);
  },
  eyesOn: ({ f, on }, v) => setEyes(v, f, on),
  stoneUp: ({ s }, v) => {
    const p = s.p;
    // the stone sits on the pizza itself (under its face and label), sized to its crust
    const img = imgOf(p);
    const k = (PIZZA_R * p.scale * 2.06) / 280;
    const stone = v.sc.add.image(0, img.y, 'p9_stone').setScale(k).setAlpha(0);
    const crack = v.sc.add.image(0, img.y, 'p9_crack1').setScale(k).setAlpha(0);
    p.root.addAt([stone, crack], p.root.getIndex(img) + 1);
    v.sc.tweens.add({ targets: stone, alpha: 0.9, duration: 500 });
    imgOf(p).setTint(0xa9a69c);
    stones.set(s, { stone, crack });
  },
  petrified: ({ p }, v) => {
    v.fx.ring(p.x, p.surfaceY - 10, 0xc8c8b8, 1.6, 0.4);
    v.quip(p.x, p.surfaceY - 170, 'TURNED TO STONE!', '#d8d8c8', 40);
    v.sfx('sfx_medusa_petrify');
  },
  stoneDown: ({ s }, v) => {
    const pic = stones.get(s);
    if (pic) {
      const objs = [pic.stone, pic.crack];
      v.sc.tweens.add({ targets: objs, alpha: 0, duration: 350, onComplete: () => objs.forEach((o) => o.destroy()) });
    }
    if (s.p.root.active) imgOf(s.p).clearTint();
  },
  cured: ({ p }, v) => {
    v.quip(p.x, p.surfaceY - 170, 'CURSE BROKEN!', '#7dff9a', 44);
    v.fx.healBurst(p.x, p.surfaceY - 20);
    v.sfx('sfx_medusa_cure');
  },
  stoneDust: ({ p }, v) => v.fx.puff(p.x + (crand() - 0.5) * 100, p.surfaceY - 10, 5),
  crumbled: (_e, v) => {
    v.sfx('sfx_medusa_crumble');
    v.shake(300, 0.008);
  },
  cracked: ({ s, stage }, v) => {
    const p = s.p;
    v.sfx('sfx_medusa_crack');
    stones.get(s)?.crack.setTexture(`p9_crack${stage}`).setAlpha(1);
    v.quip(p.x, p.surfaceY - 150, `CRACK! ${s.need - s.cracks} LEFT`, '#d8d8c8', 38);
    v.sc.tweens.add({ targets: p.root, x: p.root.x + 6, duration: 50, yoyo: true, repeat: 2 });
  },
  mirror: ({ m }, v) => {
    const { f, x, y } = m;
    const img = v.sc.add.image(x, y, 'p9_mirror').setScale(0);
    // her reflection in the polished bronze, flipped and tinted warm
    const refl = v.sc.add.image(x, y + 10, f.meta.footKey).setScale(0).setFlipX(true).setTint(0xffd9a0).setAlpha(0.75);
    const halo = v.sc.add.image(x, y, 'glow').setTint(0xffe9a0).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4).setAlpha(0);
    v.fxLayer.add([halo, img, refl]);
    const rs = 170 / Math.max(1, (v.sc.textures.get(f.meta.footKey).getSourceImage() as HTMLCanvasElement).height);
    v.sc.tweens.add({ targets: img, scale: 1, duration: 320, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: refl, scale: rs, duration: 320, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: halo, alpha: { from: 0, to: 0.5 }, duration: 400, yoyo: true, repeat: -1 });
    v.quip(x, y - 170, 'HIT HER REFLECTION!', '#ffe9a0', 38);
    v.sfx('sfx_medusa_mirror');
    mirrors.set(m, { img, refl, halo });
  },
  mirrorHit: ({ m }, v) => {
    v.sfx('sfx_medusa_reflect');
    v.fx.impact(m.x + (crand() - 0.5) * 60, m.y + (crand() - 0.5) * 60, true);
    const pic = mirrors.get(m);
    if (pic) v.sc.tweens.add({ targets: [pic.img, pic.refl], angle: { from: -6, to: 6 }, duration: 60, yoyo: true });
  },
  mirrorFlash: ({ m }, v) => {
    m.f.flash(0xffe9a0, 90);
    if (m.hits < 3) v.quip(m.x, m.y - 150, `${m.hits}/3`, '#ffe9a0', 36);
  },
  mirrorGone: ({ m }, v) => {
    const pic = mirrors.get(m);
    if (!pic) return;
    const objs = [pic.img, pic.refl, pic.halo];
    v.sc.tweens.killTweensOf(objs);
    v.sc.tweens.add({ targets: objs, alpha: 0, scale: 0.2, duration: 260, onComplete: () => objs.forEach((o) => o.destroy()) });
  },
  blinded: ({ m }, v) => v.quip(m.x, m.y - 150, 'BLINDED BY HER OWN STARE!', '#7dff9a', 34),
  stare: ({ f }, v) => {
    setEyes(v, f, 1);
    v.sfx('sfx_medusa_glow');
    v.quip(f.x, Math.max(SAFE_TOP + 50, f.cy - 170), f.phase >= 2 ? 'LOOK AWAY…' : 'LOOK AT ME…', '#9dff6a', 44);
  },
  cone: ({ c }, v) => {
    const { f, targets, sec } = c;
    const cone = v.sc.add.graphics();
    v.fxLayer.addAt(cone, 0);
    let t = 0;
    const eye = () => ({ x: f.x, y: f.y - f.meta.footHeight * f.scale * MEDUSA_EYES[0].y });
    const draw = v.sc.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        t += 0.016;
        const k = Math.min(1, t / sec);
        const e = eye();
        cone.clear();
        for (const p of targets) {
          if (p.dead) continue;
          const tx = p.x;
          const ty = p.surfaceY;
          const ang = Math.atan2(ty - e.y, tx - e.x) + Math.PI / 2;
          const w0 = 40;
          const w1 = 40 + 130 * k;
          const pts = [
            new Phaser.Math.Vector2(e.x + Math.cos(ang) * w0, e.y + Math.sin(ang) * w0),
            new Phaser.Math.Vector2(e.x - Math.cos(ang) * w0, e.y - Math.sin(ang) * w0),
            new Phaser.Math.Vector2(tx - Math.cos(ang) * w1, ty - Math.sin(ang) * w1),
            new Phaser.Math.Vector2(tx + Math.cos(ang) * w1, ty + Math.sin(ang) * w1),
          ];
          const pulse = 0.7 + Math.sin(v.now() * 14) * 0.3;
          cone.fillStyle(0x9dff6a, (0.08 + 0.2 * k) * pulse).fillPoints(pts, true);
          cone.lineStyle(5, 0x9dff6a, 0.4 + 0.5 * k).strokePoints(pts, true);
        }
        for (const g of eyeGlows.get(f) ?? []) g.setScale(0.35 + 0.2 * k + Math.sin(v.now() * 20) * 0.04);
      },
    });
    cones.set(c, { cone, draw });
  },
  coneStop: ({ c }) => cones.get(c)?.draw.remove(),
  coneGone: ({ c }) => cones.get(c)?.cone.destroy(),
  gazed: (_e, v) => v.sfx('sfx_medusa_gaze'),
  hiss: (_e, v) => v.sfx('sfx_medusa_hiss'),
  onlyReflection: ({ f }, v) => {
    v.quip(f.x, f.cy - 140, 'ONLY HER REFLECTION!', '#ffe9a0', 34);
    v.sfx('sfx_kit_shieldblock', { throttle: 150 });
  },
  stoned: ({ f }) => f.tint(0xa9a69c),
});

// ——— 27. CERBERUS ———

const TEMPER: Record<Temper, { color: number; css: string; word: string }> = {
  fire: { color: 0xff5a2a, css: '#ff8a5a', word: 'FIRE!' },
  ice: { color: 0x5fc8ff, css: '#9ad8ff', word: 'ICE!' },
  poison: { color: 0x7be04a, css: '#a8f07a', word: 'POISON!' },
};

const barGfx = new WeakMap<Foot, Phaser.GameObjects.Graphics>();

choreo<CerberusBeat<Foot>>('cerberus', {
  hidden: ({ f }) => f.root.setVisible(false),
  shadowOff: ({ f }) => f.shadow.setVisible(false),
  head: ({ t, temper }, v) => {
    t.setPhaseAura(TEMPER[temper].color);
    // (the paw's live art reads its temper off this badge: src/content/styleLive/acts-e-2b.ts)
    const badge = v.sc.add.image(0, -t.meta.footHeight * t.type.scale - 70, `p9_temper_${temper}`).setScale(0.8);
    t.root.add(badge);
  },
  barked: ({ t, temper }, v) => {
    v.sfx('sfx_cerberus_bark', { rate: temper === 'fire' ? 0.95 : temper === 'ice' ? 1.05 : 1.15 });
    v.shake(300, 0.008);
    v.fx.ring(t.x, t.y, TEMPER[temper].color, 1.4, 0.4);
    v.quip(t.x, Math.max(SAFE_TOP + 40, t.cy - 160), TEMPER[temper].word, TEMPER[temper].css, 40);
  },
  bars: ({ f, heads, full }, v) => {
    let bars = barGfx.get(f);
    if (!bars) {
      bars = v.sc.add.graphics();
      v.fxLayer.add(bars);
      barGfx.set(f, bars);
    }
    bars.clear();
    for (const hd of heads) {
      const t = hd.t;
      if (!t.alive) continue;
      const w = 120;
      const x = t.x - w / 2;
      const y = Math.max(SAFE_TOP - 20, t.y - t.meta.footHeight * t.scale - 30);
      const k = Phaser.Math.Clamp(hd.share / full, 0, 1);
      bars.fillStyle(0x2a1810, 0.85).fillRoundedRect(x - 4, y - 4, w + 8, 20, 10);
      bars.fillStyle(TEMPER[hd.temper].color, 1).fillRoundedRect(x, y, Math.max(8, w * k), 12, 6);
    }
  },
  barsGone: ({ f }) => {
    barGfx.get(f)?.destroy();
    barGfx.delete(f);
  },
  growl: ({ t, temper }, v) => {
    const c = TEMPER[temper];
    t.flash(c.color, 260);
    v.sfx('sfx_cerberus_growl', { throttle: 200 });
    v.quip(t.x, Math.max(SAFE_TOP + 40, t.cy - 150), c.word, c.css, 36);
  },
  // (the arena's tripod of this temper roars: scene-cerberus.ts listens)
  temper: () => {},
  threw: ({ temper }, v) => v.sfx(temper === 'fire' ? 'sfx_cerberus_fire' : temper === 'ice' ? 'sfx_cerberus_ice' : 'sfx_cerberus_poison'),
  frozenPeel: ({ x, y }, v) => {
    v.quip(x, y - 70, 'FROZEN PEEL!', '#9ad8ff', 36);
    v.sfx('sfx_freeze');
  },
  pawDown: ({ t, temper }, v) => {
    v.quip(t.x, Math.max(SAFE_TOP + 40, t.cy - 160), `${temper.toUpperCase()} PAW DOWN!`, '#7dff9a', 44);
    v.sfx('sfx_cerberus_howl');
    v.fx.ring(t.x, t.cy, TEMPER[temper].color, 1.8, 0.6);
  },
  wild: ({ t }, v) => v.quip(t.x, Math.max(SAFE_TOP + 40, t.cy - 160), 'GONE WILD!', '#ff4d3d', 40),
  // (the arena answers: its fires flare, the doors shudder; scene-cerberus.ts listens)
  howl: (_e, v) => {
    v.sfx('sfx_cerberus_howl');
    v.quip(W / 2, SAFE_TOP + 60, 'THE PACK HOWLS!', '#ff8a5a', 48);
  },
  phaseHowl: (_e, v) => v.sfx('sfx_cerberus_howl'),
  lastHowl: (_e, v) => v.sfx('sfx_cerberus_howl', { rate: 0.8 }),
});

// ——— 28. HADES AND THE TITANS ———

const TITAN_AURA: Record<Titan, number> = { kronos: 0xd9c27a, atlas: 0x5fa8ff, hyperion: 0xffb040 };

const rifts = new WeakMap<Rift, { img: Phaser.GameObjects.Image; chains: Phaser.GameObjects.Image[] }>();
const ticking = new WeakMap<Ticks, Phaser.Time.TimerEvent>();
const leans = new WeakMap<Tilt, Phaser.Tweens.Tween>();
const flames = new WeakMap<Burn<Pizza>, Phaser.Time.TimerEvent>();
const shades = new WeakMap<Shadow<Pizza>, { pool: Phaser.GameObjects.Ellipse; slice: Phaser.GameObjects.Image | null }>();

choreo<HadesBeat<Foot, Pizza>>('hades', {
  dark: (_e, v) => v.flash(500, 30, 50, 120),
  // (the arena answers: the chasm behind the throne flares, its chains strain; scene-hades.ts listens)
  titanRise: ({ rift }, v) => {
    const x = rift.x;
    // the floor cracks open and the chains holding the Titan snap
    const img = v.sc.add.image(x, 772, 'p9_rift').setScale(0, 1).setAlpha(0.95);
    v.underLayer.add(img);
    v.sc.tweens.add({ targets: img, scaleX: 1, duration: 500, ease: 'Back.Out' });
    const chains = [-90, 90].map((dx) => {
      const c = v.sc.add.image(x + dx, -40, 'p9_chain').setOrigin(0.5, 0);
      v.fxLayer.add(c);
      return c;
    });
    v.sfx('sfx_hades_rise');
    v.sfx('sfx_hades_chains');
    rifts.set(rift, { img, chains });
  },
  riseShake: (_e, v) => {
    v.shake(900, 0.01);
    v.rumble(1, 600);
  },
  chainsOff: ({ rift }, v) => {
    for (const c of rifts.get(rift)?.chains ?? []) {
      v.sc.tweens.add({ targets: c, y: -420, angle: (crand() - 0.5) * 60, alpha: 0, duration: 500, ease: 'Quad.In', onComplete: () => c.destroy() });
    }
  },
  riftGone: ({ rift }) => rifts.get(rift)?.img.destroy(),
  riftClose: ({ rift }, v) => {
    const img = rifts.get(rift)?.img;
    if (img) v.sc.tweens.add({ targets: img, scaleX: 0, duration: 500, ease: 'Back.In', onComplete: () => img.destroy() });
  },
  titanFree: ({ t, kind, x }, v) => {
    t.setPhaseAura(TITAN_AURA[kind]);
    v.quip(x, SAFE_TOP + 80, `${kind.toUpperCase()} IS FREE!`, '#ffd23f', 50);
  },
  // (the arena's chasm dims and its soul-fires gutter: scene-hades.ts listens)
  banished: ({ t }, v) => {
    v.sfx('sfx_hades_banish');
    v.flash(200, 255, 220, 140);
    v.quip(t.x, Math.max(SAFE_TOP + 60, t.cy - 160), 'SENT BACK TO TARTARUS!', '#7dff9a', 44);
  },
  hitHades: ({ f }, v) => v.quip(f.x, Math.max(SAFE_TOP + 60, f.cy - 170), 'HIT HADES!', '#ffe14d', 46),
  hadesOut: ({ f }, v) => v.quip(f.x, Math.max(SAFE_TOP + 50, f.cy - 170), 'EVERY SLICE ENDS UP WITH ME.', '#8fd8ff', 40),
  ticks: ({ k, tk }, v) => {
    ticking.set(tk, v.sc.time.addEvent({ delay: 420, repeat: Math.floor(tk.sec / 0.42), callback: () => v.sfx('sfx_hades_tick', { throttle: 100 }) }));
    v.quip(k.x, Math.max(SAFE_TOP + 40, k.cy - 160), 'TICK… TOCK…', '#d9c27a', 40);
  },
  ticksOff: ({ tk }) => ticking.get(tk)?.remove(),
  glassFlip: ({ prop }, v) => {
    const img = propImage(prop);
    if (img) v.sc.tweens.add({ targets: img, angle: 180, duration: 400, ease: 'Back.Out' });
  },
  timeSlows: ({ x, y }, v) => {
    v.flash(300, 217, 194, 122);
    v.sfx('sfx_hades_slow');
    v.quip(x, y - 80, 'TIME SLOWS!', '#d9c27a', 44);
  },
  tilt: ({ tl }, v) => {
    v.sfx('sfx_hades_tilt');
    v.quip(W / 2, SAFE_TOP + 70, 'THE TABLE TILTS!', '#9ad8ff', 46);
    leans.set(tl, v.sc.tweens.add({ targets: v.sc.cameras.main, rotation: tl.side * 0.022, duration: tl.sec * 1000, ease: 'Sine.In' }));
  },
  leanStop: ({ tl }) => leans.get(tl)?.remove(),
  slide: (_e, v) => v.sfx('sfx_hades_slide'),
  roll: ({ p, ms }) => p.rollTo(p.x, ms),
  stomped: (_e, v) => {
    v.shake(500, 0.014);
    v.sfx('sfx_bigfoot_pound', { volume: 0.8 });
  },
  level: (_e, v) => {
    v.sc.tweens.add({ targets: v.sc.cameras.main, rotation: 0, duration: 400, ease: 'Back.Out' });
  },
  flare: ({ k }, v) => {
    k.flash(0xfff2a8, 400);
    v.sfx('sfx_hades_flare');
  },
  flareAt: ({ p }, v) => v.quip(p.x, p.surfaceY - 180, 'SOLAR FLARE!', '#ffb040', 40),
  ablaze: ({ b }, v) => {
    const p = b.p;
    v.fx.explosion(p.x, p.surfaceY - 30, 90);
    flames.set(b, v.sc.time.addEvent({ delay: 140, loop: true, callback: () => v.fx.burn(p.x + (crand() - 0.5) * 150, p.surfaceY - 10) }));
  },
  flamesOff: ({ b }) => flames.get(b)?.remove(),
  burnTick: ({ p }, v) => {
    for (let i = 0; i < 5; i++) v.fx.burn(p.x + (crand() - 0.5) * 120, p.surfaceY);
  },
  shadow: ({ s }, v) => {
    const p = s.p;
    const pool = v.sc.add.ellipse(p.x, p.surfaceY - 6, 40, 14, 0x0a0618, 0.75);
    v.underLayer.add(pool);
    v.sc.tweens.add({ targets: pool, width: 300, height: 90, duration: 600, ease: 'Sine.Out' });
    v.sfx('sfx_hades_shadow');
    shades.set(s, { pool, slice: null });
  },
  grab: (_e, v) => v.sfx('sfx_hades_grab'),
  sliceUp: ({ s }, v) => {
    const pic = shades.get(s);
    if (!pic) return;
    pic.slice = v.sc.add.image(s.from.x, s.from.y + 20, 'p9_slice').setScale(0.7);
    v.fxLayer.add(pic.slice);
  },
  sliceAt: ({ s }) => shades.get(s)?.slice?.setPosition(s.at.x, s.at.y + 30),
  shadowEnd: ({ s }, v) => {
    const pic = shades.get(s);
    if (!pic) return;
    pic.slice?.destroy();
    const pool = pic.pool;
    v.sc.tweens.add({ targets: pool, alpha: 0, duration: 300, onComplete: () => pool.destroy() });
  },
  sliceBack: ({ p }, v) => {
    v.fx.healBurst(p.x, p.surfaceY - 20);
    v.quip(p.x, p.surfaceY - 160, 'SLICE BACK!', '#7dff9a', 40);
    v.sfx('sfx_heal', { volume: 0.7 });
  },
  feeds: ({ f }, v) => {
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 150), 'HE FEEDS!', '#b8a8ff', 40);
    v.fx.healBurst(f.cx, f.cy);
  },
  died: ({ f }, v) => {
    for (let i = 0; i < 14; i++) v.sc.time.delayedCall(i * 40, () => v.fx.burn(f.cx + (crand() - 0.5) * 260, f.cy + (crand() - 0.5) * 200));
    shatter(v, f, { burst: 0x4fb8ff, tint: 0xbfd8ff, sfx: 'sfx_hades_banish' });
    // the souls he held drift free
    for (let i = 0; i < 10; i++) {
      const g = v.sc.add.image(f.cx + (crand() - 0.5) * 400, f.cy + crand() * 200, 'glow').setTint(0x9fe8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3).setAlpha(0);
      v.fxLayer.add(g);
      v.sc.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, y: g.y - 500 - crand() * 200, x: g.x + (crand() - 0.5) * 200, duration: 1800 + crand() * 800, delay: i * 90, onComplete: () => g.destroy() });
    }
  },
});
