// The choreography of Kronos the Titan King's fight (src/core/bosses/titanking.ts), played from its beats: the
// hourglass, the head's rise (its own picture is ./titanDevour.ts), the chains he hauls on and their weak links, the
// crumbling walls and the rocks, the ripped chain, his forcefield and the chain blades, his words and his fall. Looks
// only: nothing here changes the state, apart from what a picture still decides and the view hands over on the beat,
// as it always did (the pull chains are laid where his sky chains hang, with a cosmetic shake: each weak link's place
// and the chain's curve; a rock's x jitter; when his next boast is due; the fight's art being ready). Cosmetic
// randomness is crand.

import Phaser from 'phaser';
import { clockOf } from '../../../core/clock';
import { SAFE_TOP } from '../../../core/bosses/nzkit';
import { type Curve, type Pull, type Swing, type Titan, type TitanBeat, type Pt, PULL_ANCHOR, WEAK_X, along, curve, curveLength, domeDy, domeR, swingMid, swingPos } from '../../../core/bosses/titanking';
import { TF, titanFightArt } from '../../../content/art/titanFight';
import { buildHeadTextures } from '../../../content/art/titanHead';
import { LINK_LEN, SKY_LINK_K, TITAN_SKY_RING } from '../../../content/style/acts-f-3';
import { FOOT_BY_ID } from '../../../data/feet';
import { W } from '../../../config';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import { addCanvas } from '../../assets';
import type { Foot } from '../../Foot';
import { warmLive } from '../../liveKit';
import type { Pizza } from '../../Pizza';
import { skyChainsOf } from '../../skyChains';
import { choreo } from './index';
import { propImage } from './kit';
import { shatter, timerRing } from './nzkit';

type Img = Phaser.GameObjects.Image;

const pm = () => crand() * 2 - 1;
const TAU = Math.PI * 2;

/** The fight's textures, drawn the first time they're needed (one per step from the fight's start, or all at once). */
function ensureArt(v: Arena, one = false): boolean {
  for (const [k, draw] of Object.entries(titanFightArt()))
    if (!v.sc.textures.exists(k)) {
      addCanvas(v.sc, k, draw());
      if (one) return false;
    }
  return true;
}

/** A sand burst: golden grains fly up and fall. */
function sandBurst(v: Arena, x: number, y: number, n = 22): void {
  for (let i = 0; i < n; i++) {
    const d = v.sc.add.image(x, y, 'soft').setTint([0xffd27a, 0xf0c860, 0xffe8a8][Math.floor(crand() * 3)]).setScale(0.05 + crand() * 0.06).setBlendMode(Phaser.BlendModes.ADD);
    v.fxLayer.add(d);
    const vx = pm() * 350;
    const vy = -200 - crand() * 500;
    const st = { t: 0 };
    v.sc.tweens.add({
      targets: st,
      t: 1,
      duration: 900 + crand() * 400,
      onUpdate: () => d.setPosition(x + vx * st.t, y + vy * st.t + 900 * st.t * st.t).setAlpha(1 - st.t),
      onComplete: () => d.destroy(),
    });
  }
}

/** Bits fly off and tumble (stone chips, iron, shards of the shield). */
export function debris(v: Arena, x: number, y: number, key: string, n: number, o: { tints?: number[]; scale?: number; spread?: number; up?: number; layer?: Phaser.GameObjects.Container } = {}): void {
  for (let i = 0; i < n; i++) {
    const img = v.sc.add.image(x, y, key).setScale((o.scale ?? 0.5) * (0.6 + crand() * 0.7)).setAngle(crand() * 360);
    if (o.tints) img.setTint(o.tints[i % o.tints.length]);
    (o.layer ?? v.fxLayer).add(img);
    const vx = pm() * (o.spread ?? 650);
    const vy = -(o.up ?? 320) - crand() * 600;
    const spin = pm() * 600;
    const st = { t: 0 };
    v.sc.tweens.add({
      targets: st,
      t: 1.4,
      duration: 1400,
      onUpdate: () => {
        img.setPosition(x + vx * st.t, y + vy * st.t + 1000 * st.t * st.t);
        img.angle += spin * 0.016;
        img.setAlpha(Math.min(1, (1.4 - st.t) * 2));
      },
      onComplete: () => img.destroy(),
    });
  }
}

export interface Counter {
  set(v: number): void;
  destroy(): void;
}

/** A hit counter (the kit's badge style): a dark disc with the number and a pulsing ring, kept clear of the HUD. */
export function counter(v: Arena, at: () => Pt | null, n: number, color = 0xffd23f): Counter {
  const badge = v.sc.add.container(0, 0);
  const pulse = v.sc.add.circle(0, 0, 36, color, 0).setStrokeStyle(5, color, 0.9);
  const disc = v.sc.add.circle(0, 0, 36, 0x2a1810, 0.94).setStrokeStyle(5, 0xfff6e2);
  const txt = v.sc.add.text(0, 1, String(n), { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '44px', color: '#fff6e2' }).setOrigin(0.5);
  badge.add([pulse, disc, txt]);
  v.sc.tweens.add({ targets: pulse, scale: { from: 1, to: 1.6 }, alpha: { from: 0.9, to: 0 }, duration: 900, repeat: -1 });
  v.fxLayer.add(badge);
  const place = () => {
    const p = at();
    if (!p) return;
    const bx = Phaser.Math.Clamp(p[0], 50, W - 50);
    badge.setPosition(bx, Math.max(p[1], bx > 470 && bx < 1450 ? 250 : 165));
  };
  place();
  const ev = clockOf(v.sc).timer({ delay: 16, loop: true, callback: place });
  return {
    set(n2: number) {
      txt.setText(String(Math.max(0, n2)));
      v.sc.tweens.add({ targets: badge, scale: { from: 1.35, to: 1 }, duration: 160 });
    },
    destroy() {
      ev.remove();
      badge.destroy();
    },
  };
}

/** A chain the fight draws itself (the same links as his sky chains, so it doesn't need his live art): links laid
 * along a curve, face-on and edge-on in turn. */
class LinkRun {
  readonly box: Phaser.GameObjects.Container;
  private faces: Phaser.GameObjects.Container;
  private edges: Phaser.GameObjects.Container;
  private links: Img[] = [];
  cv: Curve = { pts: [[0, 0], [0, 0]], cum: [0, 0] };
  private readonly v: Arena;
  /** World px per design unit (the foot's size). */
  private readonly k: number;
  constructor(v: Arena, k: number, layer: Phaser.GameObjects.Container, front = true) {
    this.v = v;
    this.k = k;
    this.box = v.sc.add.container(0, 0);
    this.faces = v.sc.add.container(0, 0);
    this.edges = v.sc.add.container(0, 0);
    this.box.add([this.faces, this.edges]);
    if (front) layer.add(this.box);
    else layer.addAt(this.box, 0);
  }
  get pitch(): number {
    return LINK_LEN * SKY_LINK_K * 0.78 * this.k;
  }
  get length(): number {
    return curveLength(this.cv);
  }
  /** Lay it from p0 to p1, sagging by `sag` px (perpendicular, down) and shaken by `shake` px. */
  lay(p0: Pt, p1: Pt, sag = 0, shake = 0): void {
    const mx = (p0[0] + p1[0]) / 2;
    const my = (p0[1] + p1[1]) / 2;
    this.cv = curve(p0, [mx + (shake ? pm() * shake : 0), my + sag + (shake ? pm() * shake : 0)], p1);
    const total = this.length;
    const count = Math.max(1, Math.floor(total / this.pitch));
    const step = total / count;
    while (this.links.length < count) {
      const face = this.links.length % 2 === 0;
      const img = this.v.sc.add.image(0, 0, face ? 'tk_linkF' : 'tk_linkE');
      (face ? this.faces : this.edges).add(img);
      this.links.push(img);
    }
    const sc = (this.k / 2) * (step / this.pitch);
    for (let j = 0; j < this.links.length; j++) {
      const img = this.links[j];
      if (j >= count) {
        img.setVisible(false);
        continue;
      }
      const p = along(this.cv, (j + 0.5) * step);
      img.setVisible(true).setPosition(p.x, p.y).setRotation(p.ang).setScale(sc);
    }
  }
  /** The point at arc fraction t (0 at p0) of the last lay. */
  at(t: number): { x: number; y: number; ang: number } {
    return along(this.cv, t * this.length);
  }
  /** The fraction along it closest to x. */
  tAtX(x: number): number {
    const { pts, cum } = this.cv;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const d = Math.abs(pts[i][0] - x);
      if (d < bd) {
        bd = d;
        best = cum[i];
      }
    }
    return best / (this.length || 1);
  }
  destroy(): void {
    this.box.destroy();
  }
}

const linkK = (f: Foot) => f.type.scale * Math.max(0.2, f.root.scaleX);
const ringAt = (f: Foot, s: number): Pt => {
  const [dx, dy] = TITAN_SKY_RING(s);
  return f.styleWorld(dx, dy);
};
const bigQuip = (v: Arena, f: Foot, msg: string, color = '#ffd27a', size = 40) => v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 190), msg, color, size);
const scene = (v: Arena) => v as unknown as { backdrop?: { quake?(px: number, kick?: number): void } };
export const quake = (v: Arena, px: number, kick = 0) => scene(v).backdrop?.quake?.(px, kick);

// ——— the pictures, kept by the state they draw ———

interface PullPic {
  run: LinkRun;
  weak: Img;
  glow: Img;
  /** An additive copy of the link: it burns molten, pulsing. */
  hot: Img;
  ring: Phaser.GameObjects.Graphics;
  badge: Counter | null;
  /** The broken stub hanging from his shackle: a pendulum. */
  stub: { run: LinkRun; th: number; w: number } | null;
  /** Dropping away with him as he dies (it destroys itself). */
  fading?: boolean;
}
const pullPics = new WeakMap<Pull, PullPic>();

interface Crumble {
  stop(fade: boolean): void;
}

/** The fight's own screens: the pull's and the shield's countdowns, the crumbling walls, and whether his sky chains
 *  are hidden (kept by the fight, as its closure kept them). */
interface Ui {
  timer: Countdown | null;
  shield: Countdown | null;
  crumble: Crumble | null;
  hidSky: boolean;
}
const uis = new WeakMap<Titan, Ui>();
const uiOf = (tk: Titan): Ui => {
  let u = uis.get(tk);
  if (!u) uis.set(tk, (u = { timer: null, shield: null, crumble: null, hidSky: false }));
  return u;
};

const glassPics = new WeakMap<object, { ticks: Phaser.Time.TimerEvent; ring: () => void }>();
const rockPics = new WeakMap<object, { img: Img; rim: Img; rimEv: Phaser.Time.TimerEvent; sh: Phaser.GameObjects.Ellipse }>();
const ripPics = new WeakMap<object, { chunk: Img; ev: { remove(): void } }>();
const swingPics = new WeakMap<Swing, { run: LinkRun; bl: Img; badge: Counter | null; ring: (() => void) | null }>();
const domePics = new WeakMap<object, { img: Img; sheen: Img; ring: Phaser.GameObjects.Graphics; destroy: () => void }>();
const downRings = new WeakMap<object, () => void>();

interface Countdown {
  update(left: number, total: number): void;
  destroy(): void;
}

/** The pull's countdown: a stone tablet under the boss bar, a draining bar and big seconds, red near the end. */
function pullTimer(v: Arena, title: string): Countdown {
  const c = v.sc.add.container(W / 2, 300);
  const w = 420;
  const plate = v.sc.add.graphics();
  const bar = v.sc.add.graphics();
  const label = v.sc.add.text(-w / 2 + 22, -2, title, { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '28px', color: '#ffe8c0', stroke: '#2a1810', strokeThickness: 6 }).setOrigin(0, 0.5);
  const num = v.sc.add.text(w / 2 - 22, -2, '30', { fontFamily: 'Lilita One, Fredoka, sans-serif', fontSize: '54px', color: '#ffd27a', stroke: '#2a1810', strokeThickness: 8 }).setOrigin(1, 0.5);
  plate.fillStyle(0x1a1210, 0.9).fillRoundedRect(-w / 2, -38, w, 76, 18).lineStyle(4, 0xc9873a, 1).strokeRoundedRect(-w / 2, -38, w, 76, 18);
  c.add([plate, bar, label, num]);
  v.fxLayer.add(c);
  c.setScale(0.4).setAlpha(0);
  v.sc.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 300, ease: 'Back.Out' });
  let lastWhole = -1;
  return {
    update(left: number, total: number) {
      const k = Phaser.Math.Clamp(left / total, 0, 1);
      const hot = left <= 10;
      bar.clear();
      bar.fillStyle(0x3a2418, 1).fillRoundedRect(-w / 2 + 16, 24, w - 32, 8, 4);
      bar.fillStyle(hot ? 0xff4a2a : 0xffc04a, 1).fillRoundedRect(-w / 2 + 16, 24, Math.max(8, (w - 32) * k), 8, 4);
      const whole = Math.ceil(left);
      if (whole !== lastWhole) {
        lastWhole = whole;
        num.setText(String(whole)).setColor(hot ? '#ff6a4a' : '#ffd27a');
        if (hot) {
          v.sc.tweens.add({ targets: num, scale: { from: 1.35, to: 1 }, duration: 220, ease: 'Quad.Out' });
          v.sfx('sfx_titanking_tick', { volume: left <= 5 ? 1.1 : 0.8, rate: left <= 5 ? 1.25 : 1 });
        }
      }
    },
    destroy() {
      v.sc.tweens.add({ targets: c, alpha: 0, scale: 0.6, duration: 260, onComplete: () => c.destroy() });
    },
  };
}

/** The walls crumble while he hauls: cracks branch across the stone, dust sifts down, pebbles fall, the pit rumbles. */
function startCrumble(v: Arena, tk: Titan): Crumble {
  const u = uiOf(tk);
  const g = v.sc.add.graphics();
  v.underLayer.addAt(g, 0);
  const motes = v.sc.add.container(0, 0);
  v.underLayer.addAt(motes, 1);
  // cracks: they start at a few places on the walls and branch out as he pulls
  type Crack = { x: number; y: number; ang: number; w: number; n: number };
  const cracks: Crack[] = [];
  const seedCrack = () => {
    const s = crand() < 0.5 ? -1 : 1;
    cracks.push({ x: W / 2 + s * (240 + crand() * 680), y: 60 + crand() * 440, ang: crand() * TAU, w: 9, n: 0 });
  };
  for (let i = 0; i < 6; i++) seedCrack();
  let crackT = 0;
  let moteT = 0;
  let pebT = 0;
  let rumbleT = 0;
  const tick = (_t: number, delta: number) => {
    const dt = Math.min(0.05, delta / 1000);
    crackT -= dt;
    if (crackT <= 0 && tk.p3?.part === 'A') {
      crackT = 0.12;
      if (crand() < 0.08 && cracks.length < 18) seedCrack();
      const c = cracks[Math.floor(crand() * cracks.length)];
      if (c && c.n < 16) {
        const len = 14 + crand() * 22;
        c.ang += pm() * 0.7;
        const x1 = c.x + Math.cos(c.ang) * len;
        const y1 = Phaser.Math.Clamp(c.y + Math.sin(c.ang) * len, 20, 540);
        // a dark groove split into the stone, a lit lip on its top edge, the glow deep inside
        g.lineStyle(c.w + 6, 0x050203, 0.95).lineBetween(c.x, c.y, x1, y1);
        g.lineStyle(2, 0x8a7a6a, 0.45).lineBetween(c.x - 1, c.y - (c.w + 4) / 2, x1 - 1, y1 - (c.w + 4) / 2);
        g.lineStyle(Math.max(1.2, c.w * 0.35), 0xff7a1a, 0.9).lineBetween(c.x, c.y, x1, y1);
        if (c.n % 5 === 0) {
          g.fillStyle(0xffb050, 0.6).fillCircle(x1, y1, c.w * 0.4);
          v.fx.puff(x1, y1, 1);
        }
        c.x = x1;
        c.y = y1;
        c.n++;
        c.w = Math.max(2, c.w - 0.2);
        if (crand() < 0.15) cracks.push({ x: x1, y: y1, ang: c.ang + pm() * 1.6, w: c.w * 0.7, n: c.n });
      }
    }
    // dust sifting down everywhere, pebbles now and then
    moteT -= dt;
    while (moteT <= 0) {
      moteT += 0.045;
      const m = v.sc.add.image(crand() * W, -10, 'soft').setTint(crand() < 0.5 ? 0xb8a890 : 0x8a7a68).setScale(0.03 + crand() * 0.05).setAlpha(0.5 + crand() * 0.4);
      motes.add(m);
      v.sc.tweens.add({ targets: m, y: 600 + crand() * 300, x: m.x + pm() * 60, alpha: 0, duration: 2400 + crand() * 1600, onComplete: () => m.destroy() });
    }
    pebT -= dt;
    if (pebT <= 0) {
      pebT = 0.25 + crand() * 0.4;
      const x = crand() * W;
      const pb = v.sc.add.image(x, -10, 'shard').setTint(0x4a4448).setScale(0.3 + crand() * 0.4).setAngle(crand() * 360);
      motes.add(pb);
      v.sc.tweens.add({ targets: pb, y: 700 + crand() * 80, angle: pb.angle + pm() * 400, duration: 900 + crand() * 400, ease: 'Quad.In', onComplete: () => pb.destroy() });
    }
    rumbleT -= dt;
    if (rumbleT <= 0 && tk.p3?.part === 'A') {
      rumbleT = 3.6 + crand() * 1.4;
      v.sfx('sfx_titanking_crumble', { volume: 0.85, throttle: 800 });
      quake(v, 2.5, 7);
    }
  };
  v.sc.events.on('update', tick);
  const stop = (fade: boolean) => {
    v.sc.events.off('update', tick);
    v.sc.events.off('shutdown', halt);
    quake(v, 0);
    if (u.crumble === c) u.crumble = null;
    const done = () => {
      g.destroy();
      motes.destroy();
    };
    if (fade) v.sc.tweens.add({ targets: [g, motes], alpha: 0, duration: 1600, onComplete: done });
    else done();
  };
  const c: Crumble = { stop };
  // (a scene shutting down mid-pull: don't leave the tick on the reused scene)
  const halt = () => c.stop(false);
  v.sc.events.once('shutdown', halt);
  return c;
}

choreo<TitanBeat<Foot, Pizza>>('titanking', {
  art: ({ tk }, v) => {
    tk.artReady = buildHeadTextures() && ensureArt(v, true);
  },
  landedDust: ({ f }, v) => {
    sandBurst(v, f.x, f.y - 40, 26);
    debris(v, f.x, f.y - 120, 'shard', 8, { scale: 0.7, tints: [0x8a7e6e] });
  },
  warm: (_e, v) => {
    warmLive(v.sc, ['hoplite'], FOOT_BY_ID);
  },

  // ——— TIME EATER ———
  glass: ({ gl }, v) => {
    v.sfx('sfx_titanking_flip');
    // (the arena's great dial glints: it hears this beat)
    v.quip(gl.x, gl.y - 150, 'TICK… TOCK…', '#ffd27a', 42);
  },
  glassUp: ({ gl }, v) => {
    // it flips over as it arrives, then ticks; a ring of sand counts the time down
    const img = gl.prop && propImage(gl.prop);
    if (img) {
      img.setAngle(180);
      v.sc.tweens.add({ targets: img, angle: 0, duration: 520, ease: 'Back.Out' });
    }
    const ticks = v.sc.time.addEvent({ delay: 500, loop: true, callback: () => v.sfx('sfx_titanking_tick', { volume: 0.8, throttle: 100 }) });
    const ring = timerRing(v, () => (gl.done ? null : { x: gl.x, y: gl.y }), 140, 0xffd27a, () => 1 - (v.now() - gl.t0) / gl.sec);
    glassPics.set(gl, { ticks, ring });
  },
  glassEnd: ({ gl }) => {
    const pic = glassPics.get(gl);
    if (!pic) return;
    pic.ticks.remove();
    pic.ring();
  },
  glassSmashed: ({ gl }, v) => {
    sandBurst(v, gl.x, gl.y, 30);
    debris(v, gl.x, gl.y, 'shard', 8, { scale: 0.7, tints: [0xdff0ff, 0xffd27a] });
  },
  timeEaten: ({ gl }, v) => {
    v.sfx('sfx_titanking_slow');
    v.flash(320, 240, 200, 120);
    sandBurst(v, gl.x, gl.y, 18);
    const pp = v.peelPoint();
    v.quip(pp.x, pp.y - 90, 'TIME EATEN!', '#ffd27a', 46);
  },
  shieldHolds: ({ f }, v) => {
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 140), 'THE SHIELD HOLDS!', '#9ad8ff', 34);
  },
  myTime: ({ f }, v) => {
    bigQuip(v, f, 'MY TIME!', '#ff8a6a');
  },
  ptoo: ({ f }, v) => {
    bigQuip(v, f, 'HKKK… PTOO!');
  },
  roar: (_e, v) => {
    v.sfx('sfx_titanking_roar');
  },

  // ——— DEVOUR ———
  // (the arena's lava surges where the head comes up, and the trailer frames it: they hear this beat)
  devour: () => {},
  fled: ({ o }, v) => {
    v.fx.puff(o.x, o.cy, 6);
  },

  // ——— TITAN UNCHAINED ———
  unchaining: (_e, v) => {
    ensureArt(v);
  },
  theyFlee: (_e, v) => {
    v.quip(W / 2, SAFE_TOP + 90, 'THEY FLEE THE TITAN!', '#ffd27a', 40);
  },
  unchained: ({ f }, v) => {
    v.sfx('sfx_titanking_chain');
    bigQuip(v, f, 'I WILL TEAR TARTARUS DOWN!', '#ffd27a', 42);
  },
  chain: ({ f, p }, v) => {
    const s = p.s;
    const run = new LinkRun(v, linkK(f), v.fxLayer, false);
    const r0 = ringAt(f, s);
    // they start where his sky chains hang (straight up out of the screen) and are hauled out to the sides
    p.anchor = [r0[0] + s * 220, -320];
    const weak = v.sc.add.image(0, 0, 'tk_weak0').setScale(TF.weak.px / TF.RES).setAlpha(0);
    const glow = v.sc.add.image(0, 0, 'glow').setTint(0xff5a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(1.3).setAlpha(0);
    const hot = v.sc.add.image(0, 0, 'tk_weak0').setScale(TF.weak.px / TF.RES).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff8a3a).setAlpha(0);
    const ring = v.sc.add.graphics();
    v.fxLayer.add([glow, weak, hot, ring]);
    pullPics.set(p, { run, weak, glow, hot, ring, badge: null, stub: null });
  },
  chainsUp: ({ f, tk }) => {
    const sky = skyChainsOf(f);
    if (sky) {
      sky.setHidden(0, true);
      sky.setHidden(1, true);
      sky.setTension(1);
      uiOf(tk).hidSky = true;
    }
  },
  chainsGone: ({ tk }) => {
    for (const p of tk.pulls) {
      const pic = pullPics.get(p);
      if (!pic) continue;
      if (!pic.fading) pic.run.destroy();
      pic.weak.destroy();
      pic.glow.destroy();
      pic.hot.destroy();
      pic.ring.destroy();
      pic.badge?.destroy();
      if (!pic.fading) pic.stub?.run.destroy();
    }
  },

  // ——— the chain pull ———
  pullBegin: ({ tk }, v) => {
    v.sfx('sfx_titanking_strain');
    v.shake(400, 0.008);
    // the weak links light up, with their counters
    for (const p of tk.pulls) {
      if (p.broken) continue;
      const pic = pullPics.get(p);
      if (!pic) continue;
      v.sc.tweens.add({ targets: [pic.weak, pic.glow], alpha: 1, duration: 300 });
      pic.hot.setAlpha(0);
      pic.badge = counter(v, () => (p.broken ? null : [p.wx, p.wy + 128]), p.hp, 0xff8a3a);
      v.quip(p.wx, p.wy - 80, 'SMASH THE LINK!', '#ffb070', 34);
    }
  },
  pullTimer: ({ tk, title }, v) => {
    uiOf(tk).timer = pullTimer(v, title);
  },
  pullTimerGone: ({ tk }) => {
    const u = uiOf(tk);
    u.timer?.destroy();
    u.timer = null;
  },
  pullTick: ({ tk, left, total }) => {
    uiOf(tk).timer?.update(left, total);
  },
  // (the arena's sand pours thick and stones rain out of the dark: it hears this beat)
  pullOn: (_e, v) => {
    quake(v, 2.5, 6);
  },
  crumble: ({ tk }, v) => {
    const u = uiOf(tk);
    u.crumble = startCrumble(v, tk);
  },
  crumbleStop: ({ tk, fade }) => {
    uiOf(tk).crumble?.stop(fade);
  },
  chainsTick: ({ f, tk, dt }, v) => {
    // lay the pull chains (and the broken stubs) every step; each weak link's place goes back to the fight
    const k = linkK(f);
    for (const p of tk.pulls) {
      const pic = pullPics.get(p);
      if (!pic) continue;
      const r0 = ringAt(f, p.s);
      if (!p.broken) {
        if (tk.p3?.part === 'A' && tk.p3.failing) continue;
        const sag = tk.p3?.part === 'enter' ? 60 : 14;
        pic.run.lay(r0, p.anchor, sag, p.shake * 7 + 1.2);
        p.cv = pic.run.cv;
        const t = pic.run.tAtX(WEAK_X(p.s));
        const w = pic.run.at(t);
        p.wx = w.x;
        p.wy = w.y;
        pic.weak.setPosition(w.x, w.y).setRotation(w.ang + Math.PI / 2);
        pic.hot.setPosition(w.x, w.y).setRotation(w.ang + Math.PI / 2).setScale(pic.weak.scale).setAlpha(pic.weak.alpha * (0.45 + 0.3 * Math.sin(v.now() * 7 + p.s)));
        pic.glow.setPosition(w.x, w.y).setAlpha(pic.weak.alpha * (0.55 + 0.25 * Math.sin(v.now() * 6 + p.s) + (1 - p.hp / p.max) * 0.2));
        // the link's health: an arc round it
        pic.ring.clear();
        if (tk.p3?.part === 'A') {
          const kk = p.hp / p.max;
          pic.ring.lineStyle(16, 0x2a1810, 0.85).strokeCircle(w.x, w.y, 88);
          pic.ring.lineStyle(10, kk < 0.3 ? 0xff5a3c : 0xffb040, 1).beginPath().arc(w.x, w.y, 88, -Math.PI / 2, -Math.PI / 2 + TAU * kk).strokePath();
        }
      } else if (pic.stub) {
        // a pendulum: it swings down and settles, dangling from his shackle
        const st = pic.stub;
        st.w += (-9 * Math.sin(st.th) - st.w * 1.6) * dt;
        st.th += st.w * dt;
        const L = 6 * LINK_LEN * SKY_LINK_K * 0.78 * k;
        st.run.lay(r0, [r0[0] + Math.sin(st.th) * L, r0[1] + Math.cos(st.th) * L], 0, 0);
      }
    }
  },
  hurryUp: (_e, v) => {
    v.quip(W / 2, SAFE_TOP + 110, 'HURRY! BREAK THE CHAINS!', '#ff8a6a', 42);
  },
  heave: ({ p }, v) => {
    v.sfx('sfx_titanking_strain', { volume: 0.9, throttle: 600 });
    quake(v, 2.5, 5);
    v.fx.puff(p.s < 0 ? 30 : W - 30, PULL_ANCHOR(p.s)[1] + 40, 4);
  },
  weakHit: ({ p }, v) => {
    const pic = pullPics.get(p);
    if (!pic) return;
    pic.badge?.set(p.hp);
    const k = p.hp / p.max;
    pic.weak.setTexture(k > 0.75 ? 'tk_weak0' : k > 0.5 ? 'tk_weak1' : k > 0.25 ? 'tk_weak2' : 'tk_weak3');
    pic.hot.setTexture(pic.weak.texture.key);
    pic.weak.setTintFill(0xffffff);
    v.sc.time.delayedCall(60, () => pic.weak.active && pic.weak.clearTint());
    v.sc.tweens.add({ targets: pic.weak, scale: { from: (TF.weak.px / TF.RES) * 1.25, to: TF.weak.px / TF.RES }, duration: 160, ease: 'Quad.Out' });
    v.fx.impact(p.wx, p.wy, p.hp <= 0);
    debris(v, p.wx, p.wy, 'soft', 5, { tints: [0xffb040, 0xff6a1a], scale: 0.12, spread: 500, up: 200 });
    if (p.hp > 0) v.sfx('sfx_titanking_weakhit', { throttle: 50 });
  },
  snapped: ({ f, p, all }, v) => {
    const pic = pullPics.get(p);
    if (!pic) return;
    pic.badge?.destroy();
    pic.ring.clear();
    v.sfx('sfx_titanking_weakbreak');
    v.flash(160, 255, 200, 140);
    v.shake(420, 0.014);
    v.rumble(0.9, 300);
    v.fx.explosion(p.wx, p.wy, 110);
    debris(v, p.wx, p.wy, 'tk_linkE', 6, { scale: 0.6, spread: 900 });
    v.quip(p.wx, p.wy - 90, 'SNAPPED!', '#7dff9a', 50);
    pic.weak.destroy();
    pic.glow.destroy();
    pic.hot.destroy();
    // the far end whips away into the wall; the near end swings down and dangles from his shackle
    const k = linkK(f);
    const whip = new LinkRun(v, k, v.fxLayer, false);
    const from: Pt = [p.wx, p.wy];
    const anc = p.anchor;
    const st = { t: 0 };
    v.sc.tweens.add({
      targets: st,
      t: 1,
      duration: 520,
      ease: 'Quad.In',
      onUpdate: () => {
        const e: Pt = [from[0] + (anc[0] - from[0]) * st.t, from[1] + (anc[1] - from[1]) * st.t - Math.sin(st.t * Math.PI) * 160];
        whip.lay(e, anc, 30 * (1 - st.t), 6);
      },
      onComplete: () => whip.destroy(),
    });
    const r0 = ringAt(f, p.s);
    const th0 = Math.atan2(p.wx - r0[0], p.wy - r0[1]);
    pic.run.destroy();
    pic.stub = { run: new LinkRun(v, k, v.fxLayer, false), th: th0, w: 0 };
    bigQuip(v, f, all ? 'NO! NOOO!' : 'GRRRAAH!', '#ff8a6a', 44);
  },
  clank: ({ p, say }, v) => {
    v.sfx('sfx_titanking_chainhit', { volume: 0.6, throttle: 100 });
    if (say) v.quip(p.wx, p.wy - 90, 'HIT THE GLOWING LINK!', '#ffb070', 30);
  },

  // ——— the rocks ———
  rockAim: ({ r }) => {
    r.x = r.p.x + pm() * 40;
  },
  rock: ({ r }, v) => {
    const RS = TF.rock.px / TF.RES;
    const { x, top, at } = r;
    const img = v.sc.add.image(x, top - 90, 'tk_rock0').setScale(RS * 0.5).setAngle(pm() * 30).setAlpha(0);
    const rim = v.sc.add.image(x, top - 90, 'glow').setTint(0xff7a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9).setAlpha(0);
    v.fxLayer.add([rim, img]);
    v.sc.tweens.add({ targets: img, alpha: 1, scale: RS, duration: 260, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: rim, alpha: 0.75, duration: 260 });
    const rimEv = v.sc.time.addEvent({ delay: 16, loop: true, callback: () => rim.setPosition(img.x, img.y) });
    // its shadow on the pizza grows and darkens as it comes
    const sh = v.sc.add.ellipse(x, r.p.surfaceY + 6, 200, 70, 0x0a0406, 0.25).setScale(0.35).setStrokeStyle(5, 0xff6a3a, 0.95);
    v.fxLayer.addAt(sh, 0);
    v.sc.tweens.add({ targets: sh, scale: 1, fillAlpha: 0.65, duration: (r.warn + r.fall) * 1000, ease: 'Quad.In' });
    v.sfx('sfx_titanking_rockcrack', { throttle: 150 });
    debris(v, x, top - 90, 'shard', 4, { tints: [0x4a4448], scale: 0.4, spread: 200, up: 50 });
    rockPics.set(r, { img, rim, rimEv, sh });
    // it breaks loose, wobbling down out of the roof
    // (on Phaser's time still, a tween of its state, as it always has: the plan doc's debt)
    v.sc.tweens.add({ targets: at, y: top, duration: r.warn * 1000, ease: 'Back.Out', onUpdate: () => (img.y = at.y) });
    v.sc.tweens.add({ targets: img, angle: img.angle + 8, duration: 90, yoyo: true, repeat: 2 });
  },
  rockFall: ({ r }, v) => {
    const pic = rockPics.get(r);
    if (!pic) return;
    v.sfx('sfx_titanking_rockfall', { throttle: 150 });
    v.sc.tweens.add({ targets: pic.img, angle: pic.img.angle + pm() * 160, duration: r.fall * 1000 });
  },
  rockAt: ({ r }) => {
    const pic = rockPics.get(r);
    if (pic) pic.img.y = r.at.y;
  },
  rockHit: ({ r, held }, v) => {
    const pic = rockPics.get(r);
    if (!pic) return;
    const { img } = pic;
    v.fx.impact(img.x, img.y, r.left <= 0);
    debris(v, img.x, img.y, 'shard', 3, { tints: [0x5a5258], scale: 0.4, spread: 400 });
    if (r.left <= 0) return;
    img.setTexture(r.left >= 2 ? 'tk_rock1' : 'tk_rock2');
    v.sfx('sfx_titanking_jawhit', { throttle: 50 });
    const RS = TF.rock.px / TF.RES;
    if (held) v.sc.tweens.add({ targets: img, scale: { from: RS * 1.12, to: RS }, duration: 180 });
  },
  rockEnd: ({ r, drop }, v) => {
    const pic = rockPics.get(r);
    if (!pic) return;
    pic.rimEv.remove();
    pic.rim.destroy();
    // (its own tweens, and the one that broke it loose)
    v.sc.tweens.killTweensOf(pic.img);
    v.sc.tweens.killTweensOf(r.at);
    v.sc.tweens.killTweensOf(pic.sh);
    const sh = pic.sh;
    v.sc.tweens.add({ targets: sh, alpha: 0, duration: 200, onComplete: () => sh.destroy() });
    if (drop) pic.img.destroy();
  },
  rockSmashed: ({ r }, v) => {
    const pic = rockPics.get(r);
    if (!pic) return;
    const { img } = pic;
    const RS = TF.rock.px / TF.RES;
    v.sfx('sfx_titanking_rocksmash');
    v.quip(img.x, img.y - 70, 'SMASHED!', '#7dff9a', 36);
    debris(v, img.x, img.y, 'tk_rock2', 5, { scale: RS * 0.35, spread: 800 });
    debris(v, img.x, img.y, 'shard', 8, { tints: [0x5a5258, 0x3a3438, 0xff7a1a], scale: 0.5, spread: 900 });
    v.fx.puff(img.x, img.y, 8);
    img.destroy();
  },
  rockLanded: ({ r, tk }, v) => {
    v.sfx('sfx_titanking_rockland');
    v.fx.explosion(r.x, r.ty + 20, 110);
    debris(v, r.x, r.ty, 'shard', 8, { tints: [0x5a5258, 0x3a3438], scale: 0.6 });
    v.shake(260, 0.01);
    quake(v, tk.p3?.part === 'A' ? 2.5 : 0, 8);
  },
  rockGone: ({ r }) => {
    const pic = rockPics.get(r);
    if (!pic) return;
    pic.rimEv.remove();
    pic.rim.destroy();
    pic.img.destroy();
    pic.sh.destroy();
  },

  // ——— the pull runs out ———
  rip: ({ f, rp, tk }, v) => {
    const p = rp.p;
    v.banner('TIME’S UP!', 'The Titan rips his chain from the wall', 'boss');
    v.sfx('sfx_titanking_rip');
    v.flash(140, 255, 70, 40);
    v.shake(900, 0.018);
    v.rumble(1, 700);
    quake(v, 4, 14);
    bigQuip(v, f, 'ALL TIME IS MINE!', '#ff6a4a', 52);
    // every target goes: there's nothing left to hit
    for (const q of tk.pulls) {
      const qp = pullPics.get(q);
      if (!qp) continue;
      qp.badge?.destroy();
      qp.badge = null;
      qp.ring.clear();
      qp.weak.setVisible(false);
      qp.glow.setVisible(false);
      qp.hot.setVisible(false);
    }
    const pic = pullPics.get(p);
    // the ripped chain runs behind him (it leaves from his side, not across his foot)
    if (pic) v.underLayer.add(pic.run.box);
    // the anchor tears out of the wall in a burst of rock
    const anc: Pt = [...p.anchor];
    debris(v, Phaser.Math.Clamp(anc[0], 20, W - 20), anc[1] + 40, 'tk_rock1', 6, { scale: (TF.rock.px / TF.RES) * 0.6, spread: 700 });
    // the ripped end (a chunk of the wall still on it)
    const chunk = v.sc.add.image(anc[0], anc[1], 'tk_rock2').setScale((TF.rock.px / TF.RES) * 2.1);
    v.fxLayer.add(chunk);
    const e = rp.e;
    const tick = () => {
      if (!chunk.active) return;
      chunk.setPosition(e.x, e.y);
      const r0 = ringAt(f, p.s);
      if (pic) {
        pic.run.lay(r0, [e.x, e.y], Math.max(0, 260 - Math.abs(e.y - r0[1]) * 0.2), 4);
        p.cv = pic.run.cv;
      }
    };
    // (the view's own timer on the clock: the chain follows its torn end each step)
    const ev = clockOf(v.sc).timer({ delay: 16, loop: true, callback: tick });
    ripPics.set(rp, { chunk, ev });
  },
  ripDrag: (_e, v) => {
    v.sfx('sfx_titanking_scrape');
    v.shake(1800, 0.012);
  },
  ripAt: ({ rp, spark }, v) => {
    const pic = ripPics.get(rp);
    if (pic?.chunk.active) pic.chunk.angle += (rp.p.s < 0 ? 1 : -1) * 9;
    if (spark) {
      v.fx.ring(rp.e.x, rp.y0 + 30, 0xffb040, 0.5, 0.3);
      debris(v, rp.e.x, rp.y0 + 20, 'soft', 3, { tints: [0xffd27a, 0xff7a1a], scale: 0.08, spread: 500, up: 250 });
    }
  },
  crushed: ({ p }, v) => {
    v.fx.explosion(p.x, p.surfaceY, 150);
    v.shake(300, 0.016);
  },
  ripEnd: ({ rp }) => {
    const pic = ripPics.get(rp);
    if (!pic) return;
    pic.ev.remove();
    pic.chunk.destroy();
  },
  again: ({ rp, tk }, v) => {
    const p = rp.p;
    v.quip(W / 2, SAFE_TOP + 120, 'AGAIN!', '#ffd27a', 50);
    const pic = pullPics.get(p);
    if (pic) v.fxLayer.addAt(pic.run.box, 0);
    for (const q of tk.pulls) {
      if (q.broken) continue;
      const qp = pullPics.get(q);
      if (!qp) continue;
      qp.weak.setVisible(true);
      qp.glow.setVisible(true);
      qp.hot.setVisible(true);
      if (q !== p) qp.badge = counter(v, () => (q.broken ? null : [q.wx, q.wy + 128]), q.hp, 0xff8a3a);
    }
    if (pic) pic.badge = counter(v, () => (p.broken ? null : [p.wx, p.wy + 128]), p.hp, 0xff8a3a);
  },

  // ——— part B: the shield ———
  // (the arena's lake flares: it hears this beat)
  shieldRoar: () => {},
  unchainedRoar: ({ f }, v) => {
    v.sfx('sfx_titanking_unchained');
    v.flash(300, 255, 220, 140);
    v.shake(1200, 0.02);
    v.rumble(1, 900);
    quake(v, 0, 16);
    v.fx.ring(f.cx, f.cy, 0xffd27a, 3, 0.6);
    sandBurst(v, f.cx, f.cy, 40);
    bigQuip(v, f, 'I AM UNCHAINED!', '#ffd27a', 56);
  },
  shieldTimer: ({ tk }, v) => {
    uiOf(tk).shield = pullTimer(v, 'PIERCE THE SHIELD');
  },
  shieldTimerGone: ({ tk }) => {
    const u = uiOf(tk);
    u.shield?.destroy();
    u.shield = null;
  },
  shieldTick: ({ tk, left, total }) => {
    uiOf(tk).shield?.update(left, total);
  },
  shieldUp: ({ f, d, made }, v) => {
    v.sfx('sfx_titanking_shieldup');
    const R = domeR(f);
    const DY = domeDy(f);
    const DS = R / 140 / 1.8;
    if (made) {
      const img = v.sc.add.image(f.x, f.cy, 'tk_dome').setBlendMode(Phaser.BlendModes.ADD).setScale(DS * 0.4).setAlpha(0);
      const sheen = v.sc.add.image(f.x, f.cy, 'tk_dome').setBlendMode(Phaser.BlendModes.ADD).setScale(DS).setAlpha(0).setAngle(30);
      const ring = v.sc.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
      v.fxLayer.addAt(ring, 0);
      v.fxLayer.addAt(sheen, 0);
      v.fxLayer.addAt(img, 0);
      let t = 0;
      const follow = v.sc.time.addEvent({
        delay: 16,
        loop: true,
        callback: () => {
          t += 0.016;
          img.setPosition(f.x, f.cy - DY);
          sheen.setPosition(f.x, f.cy - DY).setAngle(30 + t * 14);
          ring.clear();
          if (!d.up) return;
          // a band of light sweeping up the shell
          const yy = ((t * 0.5) % 1) * 2 - 1;
          const half = Math.sqrt(Math.max(0, 1 - yy * yy)) * R;
          ring.lineStyle(4, 0xffe8b0, 0.3 * (1 - Math.abs(yy))).lineBetween(f.x - half, f.cy - DY - yy * R, f.x + half, f.cy - DY - yy * R);
        },
      });
      domePics.set(d, {
        img,
        sheen,
        ring,
        destroy: () => {
          follow.remove();
          img.destroy();
          sheen.destroy();
          ring.destroy();
        },
      });
    }
    const pic = domePics.get(d);
    if (!pic) return;
    v.sc.tweens.killTweensOf([pic.img, pic.sheen]);
    pic.img.setScale(DS * 0.4).setAlpha(0);
    v.sc.tweens.add({ targets: pic.img, scale: DS, alpha: 0.5, duration: 520, ease: 'Back.Out' });
    v.sc.tweens.add({ targets: pic.sheen, alpha: 0.1, duration: 520 });
    v.sc.tweens.add({ targets: pic.img, alpha: { from: 0.5, to: 0.34 }, scaleX: DS * 1.02, scaleY: DS * 0.985, duration: 900, delay: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  },
  shieldBanner: ({ f, tk, info }, v) => {
    v.sc.time.delayedCall(1100, () => f.alive && tk.p3?.part === 'B' && v.banner('UNCHAINED!', 'He raises his shield', 'phase', info));
  },
  domeGone: ({ d }) => {
    domePics.get(d)?.destroy();
  },
  shieldDown: ({ f, tk, d, at, ring }, v) => {
    const pic = domePics.get(d);
    if (pic) v.sc.tweens.killTweensOf([pic.img, pic.sheen]);
    v.sfx('sfx_titanking_shielddown');
    // it shatters out from where the blade went in
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * TAU;
      const x = f.x + Math.cos(ang) * domeR(f);
      const y = f.cy - domeDy(f) + Math.sin(ang) * domeR(f);
      const sh = v.sc.add.image(x, y, 'tk_domeshard').setBlendMode(Phaser.BlendModes.ADD).setScale(0.8 + crand() * 0.8).setAngle(crand() * 360);
      v.fxLayer.add(sh);
      v.sc.tweens.add({ targets: sh, x: x + Math.cos(ang) * (120 + crand() * 160) + (x - at[0]) * 0.2, y: y + Math.sin(ang) * 120 + 260, angle: sh.angle + pm() * 300, alpha: 0, duration: 900 + crand() * 400, ease: 'Quad.Out', onComplete: () => sh.destroy() });
    }
    if (pic) {
      v.sc.tweens.add({ targets: pic.img, alpha: 0, scale: pic.img.scale * 1.15, duration: 260 });
      v.sc.tweens.add({ targets: pic.sheen, alpha: 0, duration: 260 });
    }
    // the window: a ring round him counts it down
    const off = timerRing(v, () => (tk.p3?.part === 'B' && !tk.p3.shield && f.alive ? { x: f.x, y: f.cy } : null), 300, 0x7dff9a, () => 1 - (v.now() - ring.t0) / 6);
    downRings.set(ring, off);
    v.sc.time.delayedCall(550, () => f.alive && tk.p3?.part === 'B' && !tk.p3.shield && v.quip(f.x, f.cy + 40, 'HIT HIM NOW!', '#7dff9a', 46));
  },
  downRingGone: ({ ring }) => {
    downRings.get(ring)?.();
    downRings.delete(ring);
  },
  backSpartan: ({ f }, v) => {
    bigQuip(v, f, 'BACK, SPARTAN!');
  },
  slam: ({ f }, v) => {
    bigQuip(v, f, 'KNEEL!', '#ff8a6a');
    v.sfx('sfx_titanking_roar');
    v.shake(600, 0.02);
    v.rumble(1, 400);
    v.flash(260, 255, 150, 90);
    quake(v, 4, 10);
  },
  slamHit: ({ p }, v) => {
    v.fx.explosion(p.x, p.surfaceY, 90);
  },

  // ——— the chain blades ———
  swing: ({ f, w }, v) => {
    const run = new LinkRun(v, linkK(f), v.fxLayer, false);
    const BS = TF.blade.px / TF.RES;
    const bl = v.sc.add.image(0, 0, 'tk_blade').setOrigin(0.5, 14 / TF.blade.h).setScale(BS);
    v.fxLayer.add(bl);
    swingPics.set(w, { run, bl, badge: null, ring: null });
    drawSwing(v, w);
    v.sfx('sfx_titanking_swing');
    v.quip(W / 2 + w.s * 560, SAFE_TOP + 80, 'A BROKEN CHAIN!', '#ffb070', 36);
  },
  swingAt: ({ w }, v) => {
    drawSwing(v, w);
  },
  swingHold: ({ w }, v) => {
    const pic = swingPics.get(w);
    if (!pic) return;
    v.sfx('sfx_titanking_chainhit', { volume: 0.7 });
    pic.badge = counter(v, () => (w.phase === 'hold' ? [swingMid(w)[0], swingMid(w)[1] - 150] : null), w.left, 0xffb070);
    pic.ring = timerRing(v, () => (w.phase === 'hold' ? { x: swingMid(w)[0], y: swingMid(w)[1] } : null), 110, 0xffb070, () => 1 - (v.now() - w.t0) / w.win);
  },
  bladeHit: ({ w }, v) => {
    const pic = swingPics.get(w);
    pic?.badge?.set(w.left);
    const [mx, my] = swingMid(w);
    v.fx.impact(mx, my, w.left <= 0);
    debris(v, mx, my, 'soft', 4, { tints: [0xffffff, 0xffd27a], scale: 0.1, spread: 500, up: 150 });
    if (w.left > 0) v.sfx('sfx_titanking_bladehit', { throttle: 50 });
    else v.sfx('sfx_titanking_bladehit');
  },
  tooSlow: ({ w }, v) => {
    v.quip(swingMid(w)[0], swingMid(w)[1] - 100, 'TOO SLOW!', '#ffb0a0', 34);
  },
  pierceStart: ({ w }) => {
    const pic = swingPics.get(w);
    pic?.badge?.destroy();
    pic?.ring?.();
  },
  pierced: ({ f, at }, v) => {
    v.sfx('sfx_titanking_pierce');
    v.flash(200, 255, 236, 180);
    v.shake(500, 0.016);
    v.rumble(1, 300);
    v.fx.explosion(at[0], at[1], 140);
    v.quip(at[0], at[1] - 120, 'PIERCED!', '#7dff9a', 54);
    if (f.alive) f.flash(0xff6a4a, 160);
  },
  swingOut: ({ w }, v) => {
    const pic = swingPics.get(w);
    pic?.badge?.destroy();
    pic?.ring?.();
    v.sfx('sfx_titanking_swing', { volume: 0.6, rate: 1.15 });
  },
  swingGone: ({ w }) => {
    const pic = swingPics.get(w);
    if (!pic) return;
    pic.badge?.destroy();
    pic.ring?.();
    pic.run.destroy();
    pic.bl.destroy();
    swingPics.delete(w);
  },

  // ——— his words, his blocks ———
  blocked: ({ f, msg, d }, v) => {
    if (msg) v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 150), msg, '#ffd27a', 34);
    const pic = d && domePics.get(d);
    if (pic) {
      v.sfx('sfx_kit_shieldblock', { throttle: 150 });
      v.sc.tweens.add({ targets: pic.sheen, alpha: { from: 0.6, to: 0.16 }, duration: 220 });
    }
  },
  hitTheHead: ({ f }, v) => {
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 150), 'HIT THE HEAD!', '#ffd27a', 32);
  },
  taunt: (e, v) => {
    e.next = 11 + crand() * 6;
    bigQuip(v, e.f, ['TIME IS MY FOOD.', 'SPARTAN. HOW SMALL YOU ARE.', 'EVERY AGE ENDS IN MY MOUTH.'][Math.floor(crand() * 3)], '#ffd27a', 34);
  },

  // ——— his fall ———
  dying: ({ tk }, v) => {
    // his broken chains drop away with him
    for (const p of tk.pulls) {
      const pic = pullPics.get(p);
      if (!pic) continue;
      const box = pic.stub?.run.box ?? (p.broken ? null : pic.run.box);
      if (box?.active) {
        pic.fading = true;
        v.sc.tweens.add({ targets: box, y: 700, alpha: 0, duration: 900, ease: 'Quad.In', onComplete: () => box.destroy() });
      }
    }
  },
  skyEased: ({ f, tk }) => {
    const u = uiOf(tk);
    if (u.hidSky) skyChainsOf(f)?.setTension(0);
  },
  died: ({ f }, v) => {
    // the Titan king crumbles: stone shards, a flood of golden sand and his chains falling away
    shatter(v, f, { burst: 0xffd27a, tint: 0xe8dcc8, sfx: 'sfx_titanking_death', n: 12 });
    sandBurst(v, f.cx, f.cy, 40);
    for (let i = 0; i < 4; i++) clockOf(v.sc).after(i * 160, () => sandBurst(v, f.cx + pm() * 150, f.cy + pm() * 100, 14));
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 170), 'MY… TIME… IS… UP…', '#ffd27a', 40);
  },
});

/** A chain blade where it hangs. */
function drawSwing(v: Arena, w: Swing): void {
  const pic = swingPics.get(w);
  if (!pic) return;
  const { run, bl } = pic;
  const e = swingPos(w, w.st.th);
  run.lay(w.anc, e, 0, w.phase === 'hold' ? 1.5 : 0);
  bl.setPosition(e[0], e[1]).setRotation(-w.st.th);
  // over a hero's shield wall raised after it (King Leonidas's Hold the Line hid the blade)
  const fx = v.fxLayer;
  let top = -1;
  fx.list.forEach((o, i) => {
    if (o instanceof Phaser.GameObjects.Image && o.texture.key === 'p_lx_shield') top = i;
  });
  if (top > fx.getIndex(bl)) {
    if (run.box.parentContainer === fx) fx.moveTo(run.box, top);
    fx.moveTo(bl, top);
  }
}
