// The choreography of the Stages 10–12 fights (src/core/bosses/act2b.ts): Milkshake Max, the Queen of the Rink, the
// Lumberjack, the Yeti Ski Boot, the Zombie Loafer and the Phantom King, played from their beats. Looks only: nothing
// here changes the state, apart from one hand-over the fight reads back as it always did (the straw's drop, a Phaser
// tween of its state). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { clockOf } from '../../../core/clock';
import { type Act2bBeat, BOWL, type Bite, type Bowl, type Cough, type Fall, GROANS, type LoaferBeat, type LumberjackBeat, type MilkshakeBeat, type PhantomKingBeat, type RinkQueenBeat, type SpreadMark, type Stir, type Straw, WARM_HOLD, type YetiBeat, ZOMBIE_GLOW, ZOMBIE_TINT, type Zombie, echoMove } from '../../../core/bosses/act2b';
import { STRAW } from '../../../content/props/act2b';
import { FOOT_BY_ID } from '../../../data/feet';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { ZombieLook, prepareZombie, stepZombieBuilds } from '../../zombieArt';
import { cpick, crand } from '../../../systems/cosmeticRandom';
import { choreo } from './index';
import { markImage, propImage } from './kit';

// ——— the act's shared moment: a lane fall's warning ———

interface FallPic {
  col: Phaser.GameObjects.Graphics;
  shadow: Phaser.GameObjects.Graphics;
}
const falls = new WeakMap<Fall<Pizza>, FallPic>();

/** The lane column (chevrons scrolling down towards the pizza) and the prop's shadow on the pizza, at `cx`, with the
 *  prop at `y`, `k` of the way down. */
function drawLane(v: Arena, fl: Fall<Pizza>, pic: FallPic, cx: number, y: number, k: number): void {
  const { o, p, top } = fl;
  const { col, shadow } = pic;
  const y0 = top - o.halfH - 24;
  const y1 = p.surfaceY - 40 + 34;
  const pulse = 0.75 + Math.sin(v.now() * 10) * 0.25;
  col.clear();
  col.fillStyle(o.color, 0.16 * pulse).fillRoundedRect(cx - 74, y0, 148, y1 - y0, 36);
  col.lineStyle(9, 0x2a1810, 0.35).strokeRoundedRect(cx - 74, y0, 148, y1 - y0, 36);
  col.lineStyle(5, o.color, 0.6 + 0.35 * pulse).strokeRoundedRect(cx - 74, y0, 148, y1 - y0, 36);
  // chevrons between the prop and the pizza, sliding down towards it
  const from = y + o.halfH + 30;
  const step = 70;
  const off = (v.now() * 140) % step;
  for (let cy = from + off; cy < y1 - 50; cy += step) {
    const fade = Math.min(1, (cy - from) / 60) * Math.min(1, (y1 - 50 - cy) / 60);
    if (fade <= 0) continue;
    const pts = [new Phaser.Math.Vector2(cx - 26, cy - 12), new Phaser.Math.Vector2(cx, cy + 10), new Phaser.Math.Vector2(cx + 26, cy - 12)];
    col.lineStyle(13, 0x2a1810, 0.5 * fade).strokePoints(pts, false);
    col.lineStyle(7, o.color, 0.95 * fade).strokePoints(pts, false);
  }
  // its shadow on the pizza: small and faint up top, wide and dark just before it lands
  shadow.clear();
  shadow.fillStyle(0x000000, 0.12 + 0.33 * k).fillEllipse(cx, p.surfaceY - 6, o.halfW * (0.9 + 0.9 * k), o.halfW * (0.3 + 0.32 * k));
}

choreo<Act2bBeat<Pizza>>('act2b', {
  fall: ({ fl }, v) => {
    const col = v.sc.add.graphics().setAlpha(0);
    const shadow = v.sc.add.graphics();
    v.fxLayer.add([shadow, col]);
    v.sc.tweens.add({ targets: col, alpha: 1, duration: 180 });
    v.sfx('sfx_warning', { volume: 0.35, rate: 1.3, throttle: 200 });
    falls.set(fl, { col, shadow });
  },
  fallAt: ({ fl, first }, v) => {
    const pic = falls.get(fl);
    if (!pic) return;
    if (first) {
      drawLane(v, fl, pic, fl.p.x, fl.top, 0);
      return;
    }
    const img = fl.prop && propImage(fl.prop);
    if (!img) return;
    const s = fl.st.t * fl.total;
    const { o } = fl;
    drawLane(v, fl, pic, fl.p.x, img.y, s < o.warn ? 0 : (s - o.warn) / o.fall);
    if (s < o.warn) img.angle = Math.sin(s * 18) * 12;
    else if (o.spin) img.angle += o.spin;
  },
  fallEnd: ({ fl }, v) => {
    const pic = falls.get(fl);
    if (pic) {
      const { col, shadow } = pic;
      v.sc.tweens.killTweensOf(col);
      // the lane warning fades out rather than vanishing
      v.sc.tweens.add({
        targets: [col, shadow],
        alpha: 0,
        duration: 220,
        onComplete: () => {
          col.destroy();
          shadow.destroy();
        },
      });
    }
    const ret = markImage(fl.ret);
    if (ret?.active) v.sc.tweens.add({ targets: ret, alpha: 0, duration: 160, onComplete: () => ret.destroy() });
  },
  fallLanded: ({ x, y }, v) => {
    v.fx.explosion(x, y, 100);
    v.shake(200, 0.006);
  },
});

// ——— 19. MILKSHAKE MAX ———

interface BowlPic {
  bowl: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  ring: Phaser.GameObjects.Graphics;
  glow: Phaser.GameObjects.Image;
  steamT: number;
}
const bowls = new WeakMap<Bowl<Pizza>, BowlPic>();

interface StrawPic {
  wobble: Phaser.Tweens.Tween | null;
  fill: Phaser.GameObjects.Image | null;
}
const straws = new WeakMap<Straw<Pizza>, StrawPic>();

choreo<MilkshakeBeat<Foot, Pizza>>('milkshake', {
  bowl: ({ b }, v) => {
    // the bowl sits at the back of the fx layer: over the feet (a foot in the end lane can't hide it),
    // under every projectile, splat and quip
    const halo = v.sc.add.image(BOWL.x, BOWL.y - 10, 'glow').setTint(0xff9a3a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(1.7, 1.4);
    const bowl = v.sc.add.image(BOWL.x, BOWL.y, 'p_hotbowl').setScale(0);
    const label = v.sc.add.text(BOWL.x, BOWL.y + 104, 'HOT WATER', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '30px', color: '#ffd9a0', stroke: '#2a1810', strokeThickness: 8 }).setOrigin(0.5).setAlpha(0);
    v.fxLayer.addAt([halo, bowl, label], 0);
    v.sc.tweens.add({ targets: bowl, scale: 0.85, duration: 320, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: [halo, label], alpha: { from: 0, to: 1 }, duration: 320 });
    const ring = v.sc.add.graphics();
    v.fxLayer.add(ring);
    const glow = v.sc.add.image(0, 0, 'glow').setTint(0xffa040).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(0.9);
    v.fxLayer.add(glow);
    v.quip(BOWL.x - 60, BOWL.y - 150, 'HOT WATER!', '#ffb24a', 40);
    bowls.set(b, { bowl, halo, label, ring, glow, steamT: 0 });
  },
  bowlGone: ({ b }, v) => {
    const pic = bowls.get(b);
    if (!pic) return;
    bowls.delete(b);
    for (const o of [pic.bowl, pic.halo, pic.label]) v.sc.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: () => o.destroy() });
    pic.ring.destroy();
    pic.glow.destroy();
  },
  bowlTick: ({ b, dt }, v) => {
    const pic = bowls.get(b);
    const pp = v.peelPoint();
    const now = v.now();
    if (pic) {
      const { ring } = pic;
      ring.clear();
      if (b.hold > 0) {
        const end = -Math.PI / 2 + Math.PI * 2 * (b.hold / WARM_HOLD);
        ring.lineStyle(16, 0x2a1810, 0.6).beginPath().arc(BOWL.x, BOWL.y - 10, 112, -Math.PI / 2, end).strokePath();
        ring.lineStyle(10, 0xffb24a, 1).beginPath().arc(BOWL.x, BOWL.y - 10, 112, -Math.PI / 2, end).strokePath();
      }
      // the bowl glows softly; during a brain-freeze wind-up it blazes and pulses so it's easy to find
      pic.halo.setAlpha(b.freezing ? 0.75 + Math.sin(now * 12) * 0.25 : 0.3 + Math.sin(now * 3) * 0.08);
      pic.glow.setPosition(pp.x, pp.y).setAlpha(b.warm > 0 ? 0.45 + Math.sin(now * 6) * 0.15 : 0);
    }
    // the milkshake climbs the straw as it slurps
    const w = b.sucking;
    if (w) {
      const img = w.prop && propImage(w.prop);
      const fill = straws.get(w)?.fill;
      if (img && fill) {
        const k = Phaser.Math.Clamp((w.t - 0.95) / (w.sec - 0.95), 0, 1);
        const cy = STRAW.mouth * (1 - k);
        fill.setPosition(img.x, img.y).setScale(img.scaleX, img.scaleY).setAngle(img.angle).setCrop(0, cy, STRAW.cw, STRAW.ch - cy);
      }
    }
    if (!pic) return;
    pic.steamT -= dt;
    if (pic.steamT <= 0) {
      pic.steamT = 0.5;
      v.fx.puff(BOWL.x + (crand() - 0.5) * 60, BOWL.y - 70, 1);
    }
  },
  warmed: ({ slowed }, v) => {
    v.quip(BOWL.x - 40, BOWL.y - 140, slowed ? 'MELTED!' : 'WARMED UP!', '#ffb24a', 40);
    v.sfx('sfx_heal', { volume: 0.6 });
    v.fx.ring(BOWL.x, BOWL.y - 20, 0xffa040, 1, 0.5);
  },
  freeze: ({ f, b, sec }, v) => {
    v.quip(f.x, Math.max(280, f.cy - 160), 'BRAIN FREEZE…', '#a8dcff', 44);
    v.quip(BOWL.x - 60, BOWL.y - 160, 'WARM UP!', '#ffb24a', 40);
    v.sfx('sfx_milkshake_freeze');
    f.tint(0xa8dcff);
    const bowl = bowls.get(b)?.bowl;
    if (bowl) v.sc.tweens.add({ targets: bowl, scale: 0.85, duration: 220, yoyo: true, repeat: Math.max(1, Math.round((sec * 1000) / 440) - 1) });
  },
  freezeEnd: ({ f }) => f.tint(null),
  tooWarm: (_e, v) => {
    const at = v.peelPoint();
    v.quip(at.x, at.y - 80, 'TOO WARM TO FREEZE!', '#7dff9a', 36);
    v.sfx('sfx_shield', { volume: 0.5 });
  },
  frozen: (_e, v) => {
    const at = v.peelPoint();
    v.quip(at.x, at.y - 70, 'BRAIN FREEZE!', '#a8dcff', 36);
    v.sfx('sfx_milkshake_frozen');
  },
  bottomsUp: ({ w }, v) => {
    const p = w.p;
    v.quip(p.x + (p.x > 960 ? -240 : 240), 420, 'BOTTOMS UP!', '#ff9ad8', 48);
    v.sfx('sfx_whoosh', { volume: 0.6, rate: 0.8 });
    // the straw drops in from above the boss (its state follows this tween, as it always did)
    v.sc.tweens.add({ targets: w.st, k: 1, duration: 450, ease: 'Bounce.Out', delay: 500 });
    v.sc.time.delayedCall(950, () => w.on && v.sfx('sfx_milkshake_straw'));
  },
  straw: ({ w }, v) => {
    const img = w.prop && propImage(w.prop);
    const wobble = v.sc.tweens.add({ targets: w.p.root, scaleX: 0.93, scaleY: 0.88, duration: 230, yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: 900 });
    // the milkshake level inside the straw (above the straw, under its hit badge)
    const fill = v.sc.add.image(w.p.x, -400, 'p_strawfill').setScale(w.scale).setAlpha(0.88).setCrop(0, STRAW.ch, STRAW.cw, 0);
    v.fxLayer.addAt(fill, img ? v.fxLayer.getIndex(img) + 1 : v.fxLayer.length);
    straws.set(w, { wobble, fill });
  },
  slurp: ({ w }, v) => {
    // blobs of pizza-shake get pulled in at the mouth and shoot up the straw
    const p = w.p;
    const x = p.x + (crand() - 0.5) * 150;
    const d = v.sc.add.image(x, p.surfaceY + 10, 'p_slurp').setScale(0.9).setAngle(180);
    v.fxLayer.add(d);
    v.sc.tweens.add({ targets: d, x: p.x + (crand() - 0.5) * 40, y: p.surfaceY - 30, scale: 0.6, duration: 220, ease: 'Quad.In' });
    v.sc.tweens.add({ targets: d, y: p.surfaceY - 470, alpha: 0, scale: 0.45, duration: 520, delay: 220, ease: 'Quad.In', onComplete: () => d.destroy() });
    v.sfx('sfx_milkshake_slurp', { throttle: 450 });
  },
  snapped: (_e, v) => {
    v.sfx('sfx_crit');
    v.sfx('sfx_milkshake_snap');
  },
  strawEnd: ({ w }, v) => {
    const pic = straws.get(w);
    if (!pic) return;
    pic.wobble?.remove();
    const fill = pic.fill;
    if (fill) v.sc.tweens.add({ targets: fill, alpha: 0, duration: 220, onComplete: () => fill.destroy() });
    if (w.p.root.active) v.sc.tweens.add({ targets: w.p.root, scaleX: 1, scaleY: 1, duration: 200 });
  },
});

// ——— 20. QUEEN OF THE RINK ———

choreo<RinkQueenBeat<Pizza>>('rinkqueen', {
  puck: (_e, v) => {
    v.sfx('sfx_whistle', { rate: 1.6, volume: 0.5 });
    v.sfx('sfx_rinkqueen_puck');
  },
  whistle: ({ ps }, v) => {
    v.sfx('sfx_whistle');
    v.quip(960, 300, 'SHUFFLE!', '#4cf0e0', 56);
    for (const p of ps) {
      for (let i = 0; i < 3; i++) v.fx.puff(p.x + (i - 1) * 80, p.y + 30, 2);
    }
  },
  rolled: ({ ps }, v) => {
    for (const p of ps) p.rollTo(p.x);
    v.sfx('sfx_rinkqueen_roll');
  },
  dashMark: (_e, v) => v.sfx('sfx_whistle', { rate: 1.3 }),
  // the dash itself: neon speed lines whip across the marked pizzas, left to right, then fade
  dash: ({ line }, v) => {
    v.sfx('sfx_rinkqueen_dash');
    if (!line.length) return;
    const x0 = line[0].x - 220;
    const x1 = line[line.length - 1].x + 220;
    const y = line[0].surfaceY - 40;
    const g = v.sc.add.graphics();
    v.fxLayer.add(g);
    const st = { k: 0 };
    v.sc.tweens.add({
      targets: st,
      k: 1,
      duration: Math.max(260, line.length * 140),
      ease: 'Quad.Out',
      onUpdate: () => {
        const head = x0 + (x1 - x0) * st.k;
        g.clear();
        for (const [dy, w, c] of [
          [-34, 8, 0x4cf0e0],
          [0, 14, 0xff4fd8],
          [34, 8, 0xffd23f],
        ] as const) {
          const tail = Math.max(x0, head - 420);
          g.lineStyle(w + 8, 0x2a1810, 0.5).lineBetween(tail, y + dy, head, y + dy);
          g.lineStyle(w, c, 1).lineBetween(tail, y + dy, head, y + dy);
        }
      },
      onComplete: () => v.sc.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() }),
    });
  },
});

// ——— 21. THE LUMBERJACK ———

choreo<LumberjackBeat<Pizza>>('lumberjack', {
  timber: (_e, v) => {
    v.quip(960, 300, 'TIMBER!', '#e0a868', 56);
    v.sfx('sfx_lumberjack_timber');
  },
  saw: (_e, v) => v.sfx('sfx_lumberjack_chainsaw'),
  sawBite: (_e, v) => v.sfx('sfx_lumberjack_sawbite'),
  doubleChop: (_e, v) => v.quip(960, 300, 'DOUBLE CHOP!', '#e0a868', 56),
  chop: ({ p }, v) => {
    v.quip(p.x, 300, 'CHOP CHOP!', '#e0a868', 36);
    v.sfx('sfx_lumberjack_thunk', { volume: 0.6 });
  },
  axe: (_e, v) => v.sfx('sfx_lumberjack_axe'),
  thunk: (_e, v) => v.sfx('sfx_lumberjack_thunk'),
});

// ——— 22. THE YETI SKI BOOT ———

choreo<YetiBeat<Pizza>>('yeti', {
  icicle: (_e, v) => v.sfx('sfx_yeti_icicle'),
  iced: ({ p }, v) => {
    v.quip(p.x, p.surfaceY - 170, 'ICED!', '#a8dcff', 44);
    v.sfx('sfx_yeti_iciclehit');
  },
  snowball: ({ soft }, v) => v.sfx('sfx_yeti_snowball', soft ? { volume: 0.7 } : undefined),
  shattered: (_e, v) => v.quip(v.peelPoint().x, v.peelPoint().y - 60, 'SHATTERED!', '#a8dcff', 32),
  avalanche: (_e, v) => {
    v.quip(960, 300, 'AVALANCHE!', '#cfe0ff', 60);
    v.rumble(0.5, 900);
    v.shake(900, 0.004);
    v.sfx('sfx_yeti_avalanche');
  },
  buried: (_e, v) => v.sfx('sfx_yeti_bigball', { throttle: 150 }),
});

// ——— 23. THE ZOMBIE LOAFER ———

/** A zombie foot's art and how it moves (src/game/zombieArt.ts). */
const looks = new WeakMap<Zombie<Foot, Pizza>, ZombieLook>();
const spreadMarks = new WeakMap<SpreadMark<Foot>, Phaser.GameObjects.Image>();
const biteMarks = new WeakMap<Bite<Foot>, Phaser.GameObjects.Image>();
const coughs = new WeakMap<Cough<Foot, Pizza>, Phaser.GameObjects.Image>();
/** The sick pizza's glow (made as it falls sick, then the sickness's). */
const sickGlows = new WeakMap<Pizza, Phaser.GameObjects.Image>();

/** The private sprite inside a pizza, for tints its own redraws would otherwise wipe. */
const imgOf = (p: Pizza) => p.v.img;

choreo<LoaferBeat<Foot, Pizza>>('poltergeist', {
  markGone: ({ m }) => {
    spreadMarks.get(m)?.destroy();
  },
  allCured: (_e, v) => v.sfx('sfx_heal', { volume: 0.7 }),
  // the bitten foot turns: its own art rots (a green infection spreads out of the bite), it convulses, a green puff
  // and the flies arrive, and it groans
  zombified: ({ fi, z }, v) => {
    const o = z.o;
    const look = new ZombieLook(o, z.side, (k, op) => v.sfx(k, op));
    looks.set(z, look);
    look.bite();
    const [wx, wy] = look.woundWorld();
    v.fx.ring(wx, wy, ZOMBIE_GLOW, 0.7, 0.8);
    v.sfx('sfx_poltergeist_infect', { volume: 0.85 });
    v.sc.time.delayedCall(600, () => {
      if (!o.alive || !fi.zombies.has(o)) return;
      look.puff();
      v.fx.ring(o.cx, o.cy, ZOMBIE_GLOW, 1.3, 0.55);
    });
    v.sc.time.delayedCall(780, () => {
      if (!o.alive || !fi.zombies.has(o)) return;
      // (off to the far side of the foot, clear of the bite's own callouts; its tilt from the cosmetic generator)
      v.fx.quip(o.x - z.side * 150, Math.max(300, o.cy - 40), 'URRRGH…', '#9be36a', 44, (crand() - 0.5) * 16);
      v.sfx('sfx_poltergeist_turn', { volume: 0.9, rate: 0.94 + crand() * 0.12 });
    });
  },
  // the foot comes round: its art wipes back from the middle out, with a heal burst
  zombieCured: ({ z }, v) => {
    const look = looks.get(z);
    if (!look) return;
    const [x, y] = look.cure();
    v.fx.healBurst(x, y);
    v.fx.ring(x, y, 0x7dff9a, 1.2, 0.6);
  },
  zombieReleased: ({ z }) => looks.get(z)?.release(),
  spread: ({ m, z, dir }, v) => {
    const t = m.t;
    const mk = v.sc.add.image(t.cx, t.cy, 'p_reticle').setScale(0.6).setTint(ZOMBIE_GLOW);
    v.fxLayer.add(mk);
    v.sc.tweens.add({ targets: mk, scale: 0.75, angle: 45, duration: 200, yoyo: true, repeat: -1 });
    spreadMarks.set(m, mk);
    looks.get(z)?.windup(dir);
    v.quip(t.x, Math.max(300, t.cy - 140), 'INFECTION!', '#9be36a', 32);
    v.sfx('sfx_poltergeist_turn', { volume: 0.55, rate: 1.25, throttle: 300 });
  },
  shaken: ({ t }, v) => v.quip(t.x, Math.max(300, t.cy - 140), 'SHAKEN OFF!', '#7dff9a', 34),
  lunge: ({ z, dir }) => looks.get(z)?.lunge(dir),
  infected: ({ t }, v) => {
    v.fx.impact(t.cx, t.cy, false);
    v.quip(t.x, Math.max(300, t.cy - 150), 'INFECTED!', '#9be36a', 38);
    v.sfx('sfx_poltergeist_bite', { volume: 0.7 });
  },
  turning: ({ z }, v) => {
    const o = z.o;
    v.quip(o.x, Math.max(300, o.cy - 170), 'IT’S TURNING…', '#9be36a', 40);
    v.sfx('sfx_poltergeist_groan', { rate: 0.8 });
    v.flash(260, 150, 255, 110);
    v.shake(600, 0.01);
    v.rumble(0.7, 500);
    looks.get(z)?.swell();
    v.sc.tweens.add({ targets: o.root, scaleX: o.root.scaleX * 1.45, scaleY: o.root.scaleY * 1.3, duration: 420, ease: 'Back.In' });
  },
  morphed: ({ z }) => looks.get(z)?.release(),
  vanish: ({ o }, v) => {
    clockOf(v.sc).tween({ targets: o.root, alpha: 0, duration: 120 });
  },
  burst: ({ o, L }, v) => {
    const sx = L.root.scaleX;
    const sy = L.root.scaleY;
    L.root.setScale(sx * 0.55, sy * 0.45).setAlpha(0);
    v.sc.tweens.add({ targets: L.root, scaleX: sx, scaleY: sy, alpha: 1, duration: 480, ease: 'Back.Out' });
    v.fx.ring(o.cx, o.cy, ZOMBIE_GLOW, 2.4, 0.7);
    v.fx.ring(o.cx, o.cy, 0xffffff, 1.6, 0.5);
    v.flash(320, 160, 255, 120);
    v.shake(800, 0.016);
    v.rumble(1, 600);
  },
  roar: ({ L }, v) => {
    v.sfx('sfx_poltergeist_roar');
    v.quip(L.x, Math.max(300, L.cy - 200), 'ANOTHER LOAFER!', '#9be36a', 58);
  },
  stink: ({ p }, v) => v.fx.stinkPuff(p.x, p.surfaceY - 60),
  biteAt: ({ b }) => {
    biteMarks.get(b)?.setPosition(b.o.cx, b.o.cy);
  },
  zombiesStep: ({ fi }) => {
    for (const [m, t] of fi.marks) if (t.alive) spreadMarks.get(m)?.setPosition(t.cx, t.cy);
    // the zombie art being built for a marked foot, a little each frame
    stepZombieBuilds();
  },
  zombieStink: ({ o }, v) => {
    if (crand() < 0.5) v.fx.stinkPuff(o.cx, o.cy);
  },
  biteMark: ({ f, b }, v) => {
    const o = b.o;
    const reticle = v.sc.add.image(o.cx, o.cy, 'p_reticle').setScale(0.75);
    v.fxLayer.add(reticle);
    v.sc.tweens.add({ targets: reticle, scale: 0.9, angle: 45, duration: 260, yoyo: true, repeat: -1 });
    biteMarks.set(b, reticle);
    // its zombie art starts building now, in the background, for the bite
    prepareZombie(o);
    v.quip(o.x, Math.max(300, o.cy - 140), 'BITE INCOMING!', '#9be36a', 36);
    v.quip(f.x, Math.max(280, f.cy - 170), 'BRAAAINS…', '#9be36a', 40);
    v.sfx('sfx_poltergeist_groan');
  },
  biteMarkGone: ({ b }) => {
    biteMarks.get(b)?.destroy();
  },
  noSnack: ({ f }, v) => v.quip(f.x, Math.max(280, f.cy - 160), 'NO SNACK!', '#7dff9a', 38),
  chomp: ({ o, morph }, v) => {
    v.fx.impact(o.cx, o.cy, true);
    v.quip(o.x, Math.max(300, o.cy - 150), morph ? 'CHOMP! IT’S TURNING!' : 'CHOMP! ZOMBIE!', '#9be36a', 42);
    v.sfx('sfx_poltergeist_bite');
  },
  healed: ({ f, heal }, v) => {
    v.fx.number(f.cx, f.cy - 120, heal, 'heal');
    v.fx.healBurst(f.cx, f.cy);
  },
  coughMark: ({ f, m }, v) => {
    markImage(m)?.setTint(ZOMBIE_GLOW);
    v.quip(f.x, Math.max(280, f.cy - 170), 'COUGH… COUGH…', '#9be36a', 42);
    f.tint(ZOMBIE_TINT);
  },
  coughEnd: ({ f }) => f.tint(null),
  cough: ({ c }, v) => {
    const { f, p } = c;
    v.sfx('sfx_poltergeist_cough');
    const puff = v.sc.add.image(f.x, f.cy, 'p_cough').setScale(0.3).setAlpha(0.9);
    v.fxLayer.add(puff);
    clockOf(v.sc).tween({ targets: puff, x: p.x, y: p.surfaceY - 60, scale: 0.9, duration: 500, ease: 'Quad.Out' });
    coughs.set(c, puff);
  },
  coughLanded: ({ c }, v) => {
    const puff = coughs.get(c);
    if (puff) v.sc.tweens.add({ targets: puff, alpha: 0, scale: 1.2, duration: 300, onComplete: () => puff.destroy() });
  },
  sickGlow: ({ p }, v) => {
    const glow = v.sc.add.image(p.x, p.surfaceY - 10, 'glow').setTint(ZOMBIE_GLOW).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2, 0.9).setAlpha(0.3);
    v.fxLayer.add(glow);
    v.sc.tweens.add({ targets: glow, alpha: 0.12, duration: 600, yoyo: true, repeat: -1 });
    sickGlows.set(p, glow);
  },
  sick: ({ s, groan }, v) => {
    const p = s.p;
    v.sfx('sfx_poltergeist_sick');
    v.quip(p.x, p.surfaceY - 190, groan, '#9be36a', 46);
    propImage(s.prop.p)?.setAlpha(0.8);
  },
  sickTick: ({ s }) => {
    // a sickly green pizza (its own redraws clear tints, so keep it on)
    imgOf(s.p).setTint(ZOMBIE_TINT);
    sickGlows.get(s.p)?.setPosition(s.p.x, s.p.surfaceY - 10);
  },
  coughHit: ({ p }, v) => v.fx.healBurst(p.x, p.surfaceY - 20),
  munch: ({ s }, v) => {
    v.sfx('sfx_poltergeist_munch', { throttle: 200 });
    if (crand() < 0.5) v.quip(s.p.x + 90, s.p.surfaceY - 120, cpick(GROANS), '#9be36a', 30);
  },
  cured: ({ s, quiet }, v) => {
    const p = s.p;
    sickGlows.get(p)?.destroy();
    sickGlows.delete(p);
    if (p.root.active) p.redraw();
    if (!quiet && !p.dead) {
      v.quip(p.x, p.surfaceY - 170, 'CURED!', '#7dff9a', 46);
      v.sfx('sfx_heal', { volume: 0.7 });
      v.fx.healBurst(p.x, p.surfaceY - 30);
    }
  },
});

// ——— 24. PHANTOM KING ———

const ECHO_TINT = 0x9ad8ff;

/** Turn a summoned boss into a spectral echo: its colours washed into ghostly blue (so a purple clown or
 * a green croc still reads as "not the real thing"), see-through and flickering, with a cold glow. */
function ghostify(v: Arena, e: Foot): void {
  const parts = e.v;
  const objs = [parts.img, parts.leg, parts.cuff].filter((o): o is Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite => !!o);
  for (const o of objs) {
    const cm = o.preFX?.addColorMatrix();
    // luminance into a pale blue ramp (offsets keep the darks from going black)
    cm?.set([0.17, 0.33, 0.06, 0, 30, 0.24, 0.47, 0.09, 0, 50, 0.3, 0.59, 0.11, 0, 80, 0, 0, 0, 1, 0]);
  }
  e.setPhaseAura(ECHO_TINT);
  e.setVisualAlpha(0.6);
  v.sc.tweens.add({ targets: objs, alpha: { from: 0.62, to: 0.4 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
}

const stirs = new WeakMap<Stir<Pizza>, Phaser.GameObjects.Image>();

choreo<PhantomKingBeat<Foot, Pizza>>('phantomking', {
  fade: (_e, v) => v.sfx('sfx_phantomking_fade', { throttle: 500 }),
  echo: ({ e, id }, v) => {
    // smaller and see-through (its size keeps the hit area and lane width in step with the art)
    e.drawSize(0);
    ghostify(v, e);
    v.sfx('sfx_phantomking_echo');
    v.quip(Phaser.Math.Clamp(e.x, 300, 1620), 300, `ECHO OF ${FOOT_BY_ID[id].name}: ${echoMove(id)}`, '#9ad8ff', 32);
  },
  echoWindup: ({ e, label, sec }, v) => {
    v.quip(e.x, Math.max(300, e.cy - 140), label, '#9ad8ff', 34);
    v.sc.tweens.add({ targets: e.root, scaleY: e.root.scaleY * 0.88, duration: sec * 500, yoyo: true });
  },
  echoInterrupted: ({ e }, v) => v.quip(e.x, Math.max(300, e.cy - 140), 'INTERRUPTED!', '#7dff9a', 36),
  echoThrow: (_e, v) => v.sfx('sfx_whoosh', { rate: 1.1, volume: 0.6 }),
  banished: ({ e }, v) => v.fx.puff(e.cx, e.cy, 10),
  possess: (_e, v) => v.sfx('sfx_possess'),
  stir: ({ s }, v) => {
    const next = s.p;
    const glow = v.sc.add.image(next.x, next.surfaceY + 10, 'glow').setTint(0xa070ff).setBlendMode(Phaser.BlendModes.ADD).setScale(1.6, 0.8).setAlpha(0);
    v.fxLayer.add(glow);
    // it swells in, flickering, then flares as the curse jumps
    v.sc.tweens.add({ targets: glow, alpha: 0.7, scaleX: 2.3, scaleY: 1.1, duration: 700, ease: 'Sine.Out' });
    v.sc.tweens.add({ targets: glow, alpha: { from: 0.7, to: 0.35 }, duration: 110, yoyo: true, repeat: 3, delay: 420 });
    v.quip(next.x, next.surfaceY - 200, 'THE CURSE STIRS…', '#c9a8ff', 34);
    v.sfx('sfx_phantomking_stir');
    stirs.set(s, glow);
  },
  stirEnd: ({ s }, v) => {
    const glow = stirs.get(s);
    if (!glow) return;
    v.sc.tweens.killTweensOf(glow);
    v.sc.tweens.add({ targets: glow, alpha: 0, scaleX: 3, scaleY: 1.5, duration: 350, onComplete: () => glow.destroy() });
  },
  curse: (_e, v) => v.sfx('sfx_phantomking_curse'),
  exorcised: (_e, v) => {
    v.banner('EXORCISED!', 'The curse is broken', 'clear');
    v.sfx('sfx_phantomking_exorcise');
  },
});

