// Kronos the Titan King's DEVOUR, drawn (its timeline is src/core/bosses/titanDevour.ts): his ONE enormous stone Titan
// head (src/content/art/titanHead.ts) rises out of the lava pit behind the table, lava draining off it, opens its mouth
// at the table's back edge and INHALES. The chosen pizza, plate and all, slides back along the table into its mouth,
// shrinking with the perspective, wobbling and scared, its toppings and crumbs peeling off and streaming in on the
// rushing air.
//
// How it's drawn: the head is painted live into one canvas texture each step (clipped at the pit's edge, so its lower
// half is hidden behind the ledge and the table), with the lava drops, drips and bubbles that fall back into the pit.
// It sits in the arena's overFeetLayer: in front of every other foot (the neighbouring lanes' feet pass behind it)
// and under the scene light. The pizza it pulls, Kronos's own foot, and the rushing air, steam, embers, toppings and
// crumbs go over it in the same layer. While it's up, the lane is marked obscured (src/game/laneShade.ts) so King
// Leonidas's shield wall fades out of the way. Looks only: nothing here changes the state. Cosmetic randomness is
// crand.

import Phaser from 'phaser';
import { W } from '../../../config';
import { type DevourBeat, type DevourState, HEAD_HALF, LAND_AT, SPIT_AT, backOut, ridgeAt, suckAmt } from '../../../core/bosses/titanDevour';
import { HEAD_S, buildHeadTextures, clamp, crPath, drawHead, lerp, ramp, rampColor, sat, STREAMS, streamFront, type HeadState, type Mouth } from '../../../content/art/titanHead';
import { makeCanvas, type Ctx } from '../../../art/util';
import { audio } from '../../../systems/audio';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import { clearLane, obscureLane } from '../../laneShade';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { type Counter, counter, debris, quake } from './titanking';

type P2 = [number, number];
type D = DevourState<Foot, Pizza>;

const S = HEAD_S;
/** The head's canvas: this many canvas px per world px, covering CW world px across (centred on the head) × CH down. */
const RES_K = 1;
const CW = 1460;
const CH = 730;
/** The target ring: centre (relative to the head's centre) and radius. */
const RING_DY = -49;
const RING_R = 340;
/** The pizza's size when it reaches the mouth (× its own), and at the table's back edge. */
const S_MOUTH = 0.44;
const S_EDGE = 0.7;
/** The head's canvas texture (one, reused). */
const KEY = 'tk_devour_head';

/** The topping bits that peel off a pizza (four kinds, three of each), drawn once. */
function topSprites(sc: Phaser.Scene): string[] {
  const keys: string[] = [];
  let seed = 3;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (const kind of ['mozz', 'basil', 'tomato', 'crust'])
    for (let i = 0; i < 3; i++) {
      const key = `tk_top_${kind}${i}`;
      keys.push(key);
      if (sc.textures.exists(key)) continue;
      const [c, x] = makeCanvas(64, 64);
      x.translate(32, 32);
      x.lineJoin = 'round';
      if (kind === 'mozz') {
        const pts: P2[] = [];
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * 6.283;
          pts.push([Math.cos(a) * (14 + r() * 7), Math.sin(a) * (11 + r() * 6)]);
        }
        x.beginPath();
        crPath(x, pts, true);
        const g = x.createRadialGradient(-5, -6, 2, 0, 0, 22);
        g.addColorStop(0, '#fffdf2');
        g.addColorStop(0.7, '#f4ead0');
        g.addColorStop(1, '#d8c69a');
        x.fillStyle = g;
        x.fill();
        x.lineWidth = 2.5;
        x.strokeStyle = '#8a6a3a';
        x.stroke();
      } else if (kind === 'basil') {
        x.rotate(r() * 6);
        x.beginPath();
        x.moveTo(-18, 0);
        x.quadraticCurveTo(0, -14, 18, 0);
        x.quadraticCurveTo(0, 14, -18, 0);
        const g = x.createLinearGradient(0, -12, 0, 12);
        g.addColorStop(0, '#6ac24a');
        g.addColorStop(1, '#2a7a2a');
        x.fillStyle = g;
        x.fill();
        x.lineWidth = 2.5;
        x.strokeStyle = '#1a3a14';
        x.stroke();
        x.beginPath();
        x.moveTo(-14, 0);
        x.lineTo(14, 0);
        x.strokeStyle = 'rgba(200,255,160,0.6)';
        x.lineWidth = 1.5;
        x.stroke();
      } else if (kind === 'tomato') {
        x.beginPath();
        x.arc(0, 0, 12 + r() * 4, 0, 7);
        const g = x.createRadialGradient(-4, -4, 1, 0, 0, 16);
        g.addColorStop(0, '#ff6a5a');
        g.addColorStop(1, '#b8201a');
        x.fillStyle = g;
        x.fill();
        x.lineWidth = 2.5;
        x.strokeStyle = '#5a0a06';
        x.stroke();
      } else {
        const pts: P2[] = [];
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * 6.283;
          pts.push([Math.cos(a) * (9 + r() * 6), Math.sin(a) * (8 + r() * 5)]);
        }
        x.beginPath();
        crPath(x, pts, true);
        const g = x.createLinearGradient(0, -12, 0, 12);
        g.addColorStop(0, '#f0c070');
        g.addColorStop(1, '#b07028');
        x.fillStyle = g;
        x.fill();
        x.lineWidth = 2.5;
        x.strokeStyle = '#5a3010';
        x.stroke();
      }
      sc.textures.addCanvas(key, c);
    }
  return keys;
}

/** Paint a container's images (not its text or bars) into a 2D context, in its parent's space. */
function paintGO(c: Ctx, o: Phaser.GameObjects.GameObject): void {
  const t = o as unknown as Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.AlphaSingle;
  if (!t.visible) return;
  if (o instanceof Phaser.GameObjects.Container) {
    c.save();
    c.translate(t.x, t.y);
    c.rotate(t.rotation);
    c.scale(t.scaleX, t.scaleY);
    c.globalAlpha *= t.alpha;
    for (const ch of o.list) paintGO(c, ch);
    c.restore();
  } else if (o instanceof Phaser.GameObjects.Image) {
    const fr = o.frame;
    const src = fr.source.image as CanvasImageSource;
    c.save();
    c.translate(o.x, o.y);
    c.rotate(o.rotation);
    c.scale(o.scaleX * (o.flipX ? -1 : 1), o.scaleY * (o.flipY ? -1 : 1));
    c.globalAlpha *= o.alpha;
    c.drawImage(src, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, -o.displayOriginX, -o.displayOriginY, fr.cutWidth, fr.cutHeight);
    c.restore();
  }
}

interface Bit {
  kind: 'streak' | 'top' | 'crumb' | 'steam' | 'dust' | 'ember' | 'sauce' | 'drop' | 'drip' | 'spark' | 'bubble';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  s: number;
  g?: number;
  rot?: number;
  vr?: number;
  /** Pulled into the mouth. */
  sucked?: boolean;
  /** Width and alpha (streaks), warm tint. */
  w?: number;
  a?: number;
  warm?: boolean;
  ph?: number;
  /** Its sprite (toppings, crumbs, steam, dust). */
  img?: Phaser.GameObjects.Image;
  /** Scale it had when it left the pizza, and its first distance from the mouth (it shrinks into the distance). */
  s0?: number;
  d0?: number;
  depth?: number;
}

const eIn = (x: number) => x * x;
const pm = () => crand() * 2 - 1;

/** A devour's picture: its pieces, the pizza carried along, the particles, the sound, and what it last drew. */
interface Pic {
  sc: Phaser.Scene;
  x0: number;
  L: Phaser.GameObjects.Container;
  tex: Phaser.Textures.CanvasTexture;
  ctx: CanvasRenderingContext2D;
  head: Phaser.GameObjects.Image;
  surge: Phaser.GameObjects.Image;
  haze: Phaser.GameObjects.Image;
  front: Phaser.GameObjects.Container;
  gNorm: Phaser.GameObjects.Graphics;
  gAdd: Phaser.GameObjects.Graphics;
  ringG: Phaser.GameObjects.Graphics;
  badge: Counter | null;
  tops: string[];
  bossHome: Phaser.GameObjects.Container | null;
  root: Phaser.GameObjects.Container;
  rootHome: Phaser.GameObjects.Container | null;
  rootIdx: number;
  extras: { o: Phaser.GameObjects.Components.AlphaSingle; a: number }[];
  inhale: ReturnType<typeof audio.loopSfx>;
  inhaleVol: number;
  onPause: () => void;
  onResume: () => void;
  onShutdown: () => void;
  bits: Bit[];
  flash: number;
  emerged: boolean;
  sunk: boolean;
  chewT: number;
  splashed: boolean;
  painted: boolean;
  bitten: number[];
  /** The pizza's place on its path this step, and its landing squash. */
  pz: { x: number; y: number; s: number };
  land0: number;
  gone: boolean;
}
const pics = new WeakMap<D, Pic>();

function puffAmt(d: D, t: number): number {
  const { T, st } = d;
  let pf = Math.sin(ramp(t, T.prep - 0.05, T.suck + 0.05) * Math.PI) * 0.9;
  if (st.eaten && t > T.win + 0.72 && t < T.sinkA + 0.3) pf += 0.5 * Math.max(0, Math.sin((t - T.win - 0.72) * 10));
  return pf;
}

function glowAmt(d: D, t: number): number {
  const { T, st } = d;
  let g = 0;
  if (t > T.ignite) g = 0.55 + 0.6 * Math.exp(-(t - T.ignite) * 3.5);
  g += 0.45 * suckAmt(d, t);
  if (st.freedAt > 0 && t > st.freedAt && !st.quiet) {
    const k = t - st.freedAt;
    g *= 0.35 + (k < 0.6 ? 0.25 * Math.abs(Math.sin(k * 30)) : 0.25);
  }
  if (t > T.sinkB - 0.3) g *= 1 - ramp(t, T.sinkB - 0.3, T.sinkB + 0.2);
  return g;
}

/** The pizza's path: along the table to its back edge (shrinking with the perspective), then into the mouth. */
function pathAt(d: D, u: number): { x: number; y: number; s: number } {
  const p = d.p;
  const uEdge = 0.6;
  const P1: P2 = [lerp(p.x, d.hx, 0.12), 772];
  if (u <= uEdge) {
    const f = u / uEdge;
    return { x: lerp(p.x, P1[0], f), y: lerp(p.y, P1[1], f), s: lerp(1, S_EDGE, f) };
  }
  const f = (u - uEdge) / (1 - uEdge);
  return { x: lerp(P1[0], d.mouth[0], f), y: lerp(P1[1], d.mouth[1], f), s: lerp(S_EDGE, S_MOUTH, f) };
}

function add(pic: Pic, b: Partial<Bit> & Pick<Bit, 'kind' | 'x' | 'y'>): Bit {
  const bit: Bit = { vx: 0, vy: 0, age: 0, life: 1, s: 1, ...b };
  if (bit.kind === 'top' || bit.kind === 'crumb' || bit.kind === 'steam' || bit.kind === 'dust') {
    const key = bit.kind === 'steam' || bit.kind === 'dust' ? 'soft' : bit.kind === 'crumb' ? (crand() < 0.5 ? 'crumb' : 'crumb2') : pic.tops[Math.floor(crand() * pic.tops.length)];
    bit.img = pic.sc.add.image(bit.x, bit.y, key);
    if (bit.kind === 'steam') bit.img.setTint(0xe8ddd4);
    if (bit.kind === 'dust') bit.img.setTint(0x7a6a5a);
    pic.front.add(bit.img);
  }
  pic.bits.push(bit);
  return bit;
}

/** The pizza taken into the head's layer (over the head) while it's away from its spot. */
function takePizza(pic: Pic): void {
  const root = pic.root;
  if (pic.rootHome || !root.active) return;
  pic.rootHome = root.parentContainer;
  if (!pic.rootHome) return;
  pic.rootIdx = pic.rootHome.getIndex(root);
  pic.sc.tweens.killTweensOf(root);
  // its name, perk line and freshness bar stay behind (they fade while it's away)
  pic.extras = root.list.filter((c) => c instanceof Phaser.GameObjects.Text || c instanceof Phaser.GameObjects.Graphics).map((c) => ({ o: c as unknown as Phaser.GameObjects.Components.AlphaSingle, a: (c as unknown as Phaser.GameObjects.Components.AlphaSingle).alpha }));
  pic.L.addAt(root, pic.L.getIndex(pic.front));
}

function homePizza(d: D, pic: Pic): void {
  if (!pic.rootHome) return;
  const root = pic.root;
  const p = d.p;
  if (root.active) {
    pic.rootHome.addAt(root, Math.min(pic.rootIdx, pic.rootHome.length));
    root.setPosition(p.x, p.y).setScale(1).setRotation(0).setVisible(true);
    for (const e of pic.extras) e.o.setAlpha(e.a);
    // (and its own look again: a stale or dead pizza's caption, the slices it really has)
    p.redraw();
  }
  pic.rootHome = null;
}

/** It's over (or the scene is going): let go of everything. */
function release(d: D, pic: Pic): void {
  if (pic.gone) return;
  pic.gone = true;
  const sc = pic.sc;
  sc.events.off('pause', pic.onPause);
  sc.events.off('resume', pic.onResume);
  sc.events.off('shutdown', pic.onShutdown);
  pic.inhale?.stop();
  pic.inhale?.destroy();
  pic.inhale = null;
  pic.badge?.destroy();
  for (const b of pic.bits) b.img?.destroy();
  pic.bits.length = 0;
  homePizza(d, pic);
  if (!d.st.landed && d.st.eaten && pic.bitten.length && pic.root.active) d.p.redraw();
  const boss = d.boss;
  if (boss && pic.bossHome && boss.root.active && boss.root.parentContainer === pic.L) pic.bossHome.add(boss.root);
  clearLane(sc, d);
  for (const g of [pic.surge, pic.head, pic.haze, pic.front, pic.gNorm, pic.gAdd, pic.ringG]) g.destroy();
}

choreo<DevourBeat<Foot, Pizza>>('titanDevour', {
  devourStart: ({ d }, v) => {
    const sc = v.sc;
    const p = d.p;
    buildHeadTextures();
    const hx = d.hx;
    const x0 = hx - CW / 2;
    const ridge = d.ridge;
    const L = v.overFeetLayer;
    let tex = sc.textures.exists(KEY) ? (sc.textures.get(KEY) as Phaser.Textures.CanvasTexture) : null;
    if (!tex || !(tex instanceof Phaser.Textures.CanvasTexture)) {
      if (tex) sc.textures.remove(KEY);
      tex = sc.textures.createCanvas(KEY, Math.round(CW * RES_K), Math.round(CH * RES_K))!;
    }
    const ctx = tex.getContext();
    const head = sc.add.image(x0, 0, KEY).setOrigin(0, 0).setScale(1 / RES_K);
    // the pit's glow surges in his lane before he comes (behind him) and a heat haze where he meets the lava (over him)
    const surge = sc.add.image(hx, ridge, 'soft').setCrop(0, 0, 64, 32).setDisplaySize(1120, 520).setTint(0xff9632).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    const haze = sc.add.image(hx, ridge + 2, 'soft').setCrop(0, 0, 64, 32).setDisplaySize(1800, 250).setTint(0xff7828).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    const front = sc.add.container(0, 0);
    const gNorm = sc.add.graphics();
    const gAdd = sc.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    L.add([surge, head, haze, front, gNorm, gAdd]);
    // the target ring, under the fight's other markers
    const ringG = sc.add.graphics();
    v.fxLayer.addAt(ringG, 0);
    const tops = topSprites(sc);
    // Kronos stands in front of his own head
    const boss = d.boss;
    const bossHome = boss?.root.parentContainer ?? null;
    if (boss && bossHome) L.add(boss.root);
    const pic: Pic = {
      sc,
      x0,
      L,
      tex,
      ctx,
      head,
      surge,
      haze,
      front,
      gNorm,
      gAdd,
      ringG,
      badge: null,
      tops,
      bossHome,
      root: p.root,
      rootHome: null,
      rootIdx: 0,
      extras: [],
      inhale: null,
      inhaleVol: 0,
      onPause: () => pic.inhale?.pause(),
      onResume: () => pic.inhale?.resume(),
      onShutdown: () => release(d, pic),
      bits: [],
      flash: 0,
      emerged: false,
      sunk: false,
      chewT: 0,
      splashed: false,
      painted: true,
      bitten: [],
      pz: { x: p.x, y: p.y, s: 1 },
      land0: 0,
      gone: false,
    };
    pics.set(d, pic);
    // ——— sound ———
    sc.events.on('pause', pic.onPause);
    sc.events.on('resume', pic.onResume);
    v.sfx('sfx_titanking_rise');
    v.shake(300, 0.005);
    quake(v, 0, 6);
    // (the scene going mid-devour: its picture and its sound go with it)
    sc.events.once('shutdown', pic.onShutdown);
  },
  take: ({ d }) => {
    const pic = pics.get(d);
    if (pic) takePizza(pic);
  },
  headHit: ({ d, x, y, crit }, v) => {
    const pic = pics.get(d);
    if (!pic) return;
    pic.badge?.set(d.st.left);
    pic.flash = 1;
    v.fx.impact(x, y, crit);
    debris(v, x, y, 'shard', 4, { scale: 0.55, tints: [0x8e8a84, 0x5c5852], layer: v.fxLayer });
    for (let k = 0; k < 3; k++) add(pic, { kind: 'dust', x: x + pm() * 20, y: y + pm() * 20, vx: pm() * 40, vy: -40 - crand() * 60, life: 0.7, s: 0.5 + crand() * 0.5 });
    v.shake(120, crit ? 0.012 : 0.004);
    if (!crit) v.sfx('sfx_titanking_jawhit', { throttle: 60 });
    else v.sfx('sfx_titanking_choke');
  },
  released: ({ d }) => {
    const pic = pics.get(d);
    if (!pic) return;
    pic.badge?.destroy();
    pic.badge = null;
    for (const b of pic.bits)
      if (b.kind === 'top' || b.kind === 'crumb') {
        b.sucked = false;
        b.g = 1600;
        b.vx *= -0.3;
        b.vy = -200 - crand() * 200;
      }
  },
  choked: ({ d }, v) => {
    const p = d.p;
    v.quip(d.hx, Math.max(300, d.hy - 40 * S), 'CHOKED!', '#7dff9a', 54);
    v.sc.time.delayedCall(300, () => {
      v.quip(p.x, 760, 'SAVED!', '#7dff9a', 44);
      v.sfx('sfx_titanking_freed', { volume: 0.8 });
    });
    v.rumble(0.8, 260);
  },
  chomp: ({ d }, v) => {
    const pic = pics.get(d);
    if (!pic) return;
    const p = d.p;
    // the bite shows on the leftover as it's spat back (the brain takes the slices for real when it lands)
    const alive = p.alive.map((on, i) => (on ? i : -1)).filter((i) => i >= 0);
    pic.bitten = alive.slice(0, Math.min(d.st.take, alive.length - 1));
    // (drawn only: its real slices are untouched until the leftover lands)
    if (pic.bitten.length) {
      const real = p.alive;
      p.alive = real.map((on, i) => on && !pic.bitten.includes(i));
      p.redraw();
      p.alive = real;
    }
    pic.root.setVisible(false);
    pic.badge?.destroy();
    pic.badge = null;
    v.sfx('sfx_titanking_chomp');
    v.sc.time.delayedCall(150, () => v.sfx('sfx_titanking_gulp'));
    v.shake(360, 0.012);
    quake(v, 3, 6);
    v.quip(d.hx, Math.max(300, d.hy - 60 * S), 'CHOMP!', '#ff8a6a', 60);
    const [mx, my] = d.mouth;
    for (let k = 0; k < 26; k++) {
      const an = -Math.PI / 2 + pm() * 1.4;
      const sp = 250 + crand() * 650;
      add(pic, { kind: 'crumb', x: mx + pm() * 30, y: my, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, g: 2000, life: 1.2, s: (0.5 + crand() * 0.6) * S * 0.7, rot: crand() * 6, vr: pm() * 10 });
    }
    for (let k = 0; k < 12; k++) {
      const an = -Math.PI / 2 + pm() * 1.2;
      const sp = 200 + crand() * 500;
      add(pic, { kind: 'sauce', x: mx + pm() * 25, y: my, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, g: 2000, life: 0.9, s: 4 + crand() * 6 });
    }
  },
  spit: ({ d }, v) => {
    d.p.hurt();
    v.sfx('sfx_titanking_chomp', { volume: 0.55, rate: 1.45 });
  },
  landing: ({ d }) => {
    const pic = pics.get(d);
    if (pic) homePizza(d, pic);
  },
  landed: ({ d, gulped }, v) => {
    const pic = pics.get(d);
    const p = d.p;
    const take = d.st.take;
    if (gulped && take > 0) v.quip(p.x + 120, 840, `−${take} SLICE${take > 1 ? 'S' : ''}`, '#ffd23f', 34);
    v.shake(220, 0.007);
    if (pic) for (let q = 0; q < 10; q++) add(pic, { kind: 'dust', x: p.x + pm() * 110, y: p.y + 30, vx: pm() * 150, vy: -60 - crand() * 120, life: 0.8, s: 0.6 + crand() * 0.6 });
  },
  devourStep: ({ d, dt }, v) => {
    const pic = pics.get(d);
    if (!pic || pic.gone) return;
    stepLook(v, d, pic, dt);
  },
  devourDraw: ({ d, dt }, v) => {
    const pic = pics.get(d);
    if (!pic || pic.gone) return;
    drawLook(v, d, pic, dt);
  },
  devourEnd: ({ d }) => {
    const pic = pics.get(d);
    if (pic) release(d, pic);
  },
});

/** Each step's first half: the lane, the sound, the particles, and where the pizza is on its path. */
function stepLook(v: Arena, d: D, pic: Pic, dt: number): void {
  const { T, st, hx, ridge, p } = d;
  const t = st.t;
  const suck = d.suck;
  const hy = d.hy;
  const rot = d.rot;
  pic.flash = Math.max(0, pic.flash - dt * 6);
  const headTop = hy - 440 * S;
  // the lane steps back for it (Hold the Line's shields fade)
  obscureLane(pic.sc, d, Math.min(p.x - 230, hx - HEAD_HALF), Math.max(p.x + 230, hx + HEAD_HALF), ramp(t, T.rumble, T.riseA) * (1 - ramp(t, T.sinkB, T.sinkB + 0.4)));

  // ——— sound ———
  if (suck > 0.01 && !pic.inhale && st.freedAt < 0 && !st.eaten) {
    pic.inhale = audio.loopSfx('sfx_titanking_inhale', 0);
    pic.inhaleVol = 0;
  }
  if (pic.inhale) {
    const want = st.freedAt < 0 && !st.eaten ? suck * (0.75 + 0.35 * st.u) : 0;
    pic.inhaleVol += (want - pic.inhaleVol) * Math.min(1, dt * (want > pic.inhaleVol ? 4 : 14));
    pic.inhale.volume = pic.inhaleVol * audio.sfxGain('sfx_titanking_inhale');
    if (want === 0 && pic.inhaleVol < 0.01) {
      pic.inhale.stop();
      pic.inhale.destroy();
      pic.inhale = null;
    }
  }
  if (st.eaten && t > T.win + 0.72 && t < T.sinkA) {
    pic.chewT -= dt;
    if (pic.chewT <= 0) {
      pic.chewT = 0.63;
      v.sfx('sfx_titanking_headchew', { throttle: 200 });
    }
  }

  // ——— spawners ———
  // the pit stirs before he comes
  if (t < T.riseA + 0.5 && crand() < dt * 30) add(pic, { kind: 'bubble', x: hx + pm() * 380, y: ridge - 2, life: 0.35 + crand() * 0.3, s: 6 + crand() * 16 });
  // the crown breaks the surface: a burst of lava and steam
  if (!pic.emerged && headTop < ridge) {
    pic.emerged = true;
    v.sfx('sfx_titanking_lavaburst');
    v.shake(420, 0.008);
    v.rumble(0.7, 300);
    for (let k = 0; k < 60; k++) {
      const x = hx + pm() * 300 * S;
      add(pic, { kind: 'drop', x, y: ridge - 4, vx: (x - hx) * (0.5 + crand() * 0.8) + pm() * 100, vy: -(500 + crand() * 900), g: 2300, life: 1.6, s: 2 + crand() * 3.5 });
    }
    for (let k = 0; k < 18; k++) add(pic, { kind: 'steam', x: hx + pm() * 350 * S, y: ridge - 10, vx: pm() * 30, vy: -80 - crand() * 120, life: 2 + crand(), s: 1.2 + crand() * 1.6 });
  }
  // lava drips off him while it drains
  const te = t - T.riseA - 0.12;
  if (te > 0 && te < 3.2 && t < T.sinkA)
    for (const s of STREAMS) {
      const front0 = streamFront(s, te);
      if (front0 === null || crand() > dt / 0.14) continue;
      const lx = s.x0 + Math.sin(front0 * 0.022 + s.ph) * 14;
      const edge = Math.abs(lx) > 240;
      if (front0 > 300 || edge || crand() < 0.25) {
        const ly = edge ? front0 : Math.max(front0, -40);
        const cs = Math.cos(rot);
        const sn = Math.sin(rot);
        add(pic, { kind: 'drip', x: hx + (lx * cs - ly * sn) * S + (edge ? Math.sign(lx) * 14 * S : 0), y: hy + (lx * sn + ly * cs) * S, vx: edge ? Math.sign(lx) * (60 + crand() * 120) : pm() * 15, vy: 120 + crand() * 160, g: 2100, life: 1.5, s: (4 + crand() * 6) * S * 0.8 });
      }
    }
  // steam off the cooling stone
  if (te > 0 && t < T.sinkB && crand() < dt * (te < 2.5 ? 9 : 3)) add(pic, { kind: 'steam', x: hx + pm() * 280 * S, y: hy + (-300 + crand() * 380) * S, vx: pm() * 20, vy: -60 - crand() * 70, life: 1.6 + crand() * 1.2, s: (0.8 + crand() * 1.1) * S * 0.7 });
  // embers drifting up off the pit along his lane
  const upK = ramp(t, T.rumble, T.riseA) * (1 - ramp(t, T.sinkB, T.end));
  if (upK > 0 && crand() < dt * 14) add(pic, { kind: 'ember', x: hx + pm() * 700, y: 700 + crand() * 120, vx: pm() * 15, vy: -60 - crand() * 90, life: 3 + crand() * 2, s: 1.5 + crand() * 2.5, ph: crand() * 6 });
  // the pizza's place this step
  let pz = pathAt(d, st.u);
  let land0 = 0;
  if (st.freedAt > 0) {
    const k = t - st.freedAt;
    const f = sat(k / 0.6);
    const u = lerp(st.fromU, 0, f < 1 ? backOut(f, 2.2) : 1);
    pz = pathAt(d, Math.max(0, u));
    if (u < 0) pz.y += -u * 60;
    land0 = k > 0.45 ? sat(1 - (k - 0.45) / 0.35) : 0;
    if (k > 0.8 && pic.rootHome) homePizza(d, pic);
  }
  pic.pz = pz;
  pic.land0 = land0;
  const rs = p.scale * pz.s;
  const mouth = d.mouth;
  // the inhale: streaks of air and heat rush in; toppings and crumbs peel off the pizza
  if (suck > 0.05) {
    const nS = dt * 110 * suck;
    const n = Math.floor(nS) + (crand() < nS - Math.floor(nS) ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const an = (crand() < 0.75 ? 0.15 + crand() * 0.7 : -0.15 + crand() * 1.3) * Math.PI;
      const dd = 260 + crand() * 820 * 0.88;
      add(pic, { kind: 'streak', x: mouth[0] + Math.cos(an) * dd * 1.3, y: mouth[1] + Math.sin(an) * dd * 0.75, life: 1.4, w: 1.5 + crand() * 3.5, a: 0.18 + crand() * 0.32, warm: crand() < 0.35, sucked: true });
    }
    if (st.freedAt < 0 && !st.eaten && t > T.slide - 0.1 && !p.dead) {
      const rate = 26 * suck * (0.5 + st.u);
      const R = p.radius * pz.s;
      const topY = pz.y + (p.surfaceY - p.y) * pz.s;
      if (crand() < dt * rate) {
        const an = crand() * 6.28;
        const rr = Math.sqrt(crand());
        add(pic, { kind: 'top', x: pz.x + Math.cos(an) * rr * R * 0.95, y: topY + Math.sin(an) * rr * R * 0.45, vx: pm() * 30, vy: -80 - crand() * 120, life: 4, s: (0.55 + crand() * 0.45) * rs * 1.3, s0: rs, rot: crand() * 6, vr: pm() * 8, sucked: true });
      }
      if (crand() < dt * rate * 0.9) add(pic, { kind: 'crumb', x: pz.x + pm() * R, y: topY + pm() * 0.3 * R, vy: -60, life: 4, s: (0.6 + crand() * 0.6) * rs * 1.4, s0: rs, rot: crand() * 6, vr: pm() * 10, sucked: true });
      if (crand() < dt * 14 * suck) add(pic, { kind: 'dust', x: pz.x + pm() * R * 1.4, y: pz.y + 30 * pz.s, vy: -20, life: 1.4, s: 0.5 + crand() * 0.7, sucked: true });
    }
  }
  // sinking: the lava closes over him
  if (t > T.sinkA && t < T.sinkB + 0.2 && crand() < dt * 26) add(pic, { kind: 'bubble', x: hx + pm() * 330, y: ridge - 2, life: 0.3 + crand() * 0.3, s: 8 + crand() * 18 });
  if (!pic.sunk && t > T.sinkA) {
    pic.sunk = true;
    v.sfx('sfx_titanking_sink');
  }
  if (pic.sunk && headTop > ridge - 60 && !pic.splashed) {
    pic.splashed = true;
    v.shake(300, 0.006);
    v.sfx('sfx_titanking_lavaburst', { volume: 0.7, rate: 0.9 });
    for (let k = 0; k < 60; k++) add(pic, { kind: 'drop', x: hx + pm() * 260 * S, y: ridge - 4, vx: pm() * 250, vy: -(400 + crand() * 800), g: 2300, life: 1.4, s: 2 + crand() * 3.5 });
    for (let k = 0; k < 14; k++) add(pic, { kind: 'steam', x: hx + pm() * 250 * S, y: ridge - 12, vx: pm() * 30, vy: -90 - crand() * 110, life: 2 + crand(), s: 1.3 + crand() * 1.5 });
  }

  // ——— integrate ———
  const [mx, my] = mouth;
  const bits = pic.bits;
  for (const b of bits) {
    b.age += dt;
    if (b.sucked && suck > 0.01) {
      const dx = mx - b.x;
      const dy = my - b.y;
      const dd = Math.hypot(dx, dy) + 1;
      const pull = (b.kind === 'streak' ? 5200 : 2600) * suck * (0.35 + 260 / dd);
      b.vx += ((dx / dd) * pull + (-dy / dd) * pull * 0.22) * dt;
      b.vy += ((dy / dd) * pull + (dx / dd) * pull * 0.22) * dt;
      const drag = b.kind === 'streak' ? 2.2 : 1.6;
      b.vx -= b.vx * drag * dt;
      b.vy -= b.vy * drag * dt;
      if (dd < (b.kind === 'streak' ? 30 : 22 + 30 * S * 0.5)) b.age = b.life + 1;
      if (b.s0) {
        if (!b.d0) b.d0 = dd;
        b.depth = sat(1 - dd / b.d0);
      }
    } else if (b.sucked && b.kind === 'streak') {
      b.vx *= 1 - 3 * dt;
      b.vy *= 1 - 3 * dt;
      b.age += dt * 2;
    }
    if (b.g) b.vy += b.g * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.vr) b.rot = (b.rot ?? 0) + b.vr * dt;
    if ((b.kind === 'drop' || b.kind === 'drip') && b.vy > 0 && b.y > ridgeAt(b.x) - 2) {
      b.age = b.life + 1;
      if (crand() < 0.5) for (let k = 0; k < 2; k++) add(pic, { kind: 'spark', x: b.x, y: ridgeAt(b.x) - 4, vx: pm() * 80, vy: -120 - crand() * 200, g: 1400, life: 0.4, s: 2 + crand() * 2 });
    }
    if ((b.kind === 'top' || b.kind === 'crumb') && !b.sucked && b.g && b.y > p.y + 40) b.age = b.life + 1;
    if (b.kind === 'steam' && suck > 0.1 && b.age > 0.2) b.sucked = true;
    if (b.kind === 'ember' && suck > 0.1 && Math.hypot(b.x - mx, b.y - my) < 700) b.sucked = true;
  }
  for (let i = bits.length - 1; i >= 0; i--)
    if (bits[i].age > bits[i].life) {
      bits[i].img?.destroy();
      bits.splice(i, 1);
    }
}

/** Each step's second half: the pizza where it is, the head painted, what flies in front, the ring and its counter. */
function drawLook(v: Arena, d: D, pic: Pic, _dt: number): void {
  const { T, st, hx, ridge, p } = d;
  const t = st.t;
  const suck = d.suck;
  const hy = d.hy;
  const rot = d.rot;
  const op = d.op;
  const [mx, my] = d.mouth;
  const root = pic.root;
  const x0 = pic.x0;
  const pz = pic.pz;
  const te = t - T.riseA - 0.12;
  const surgeK = ramp(t, T.rumble, T.riseA) * (1 - ramp(t, T.riseB, T.riseB + 1)) + ramp(t, T.sinkA, T.sinkB) * (1 - ramp(t, T.sinkB, T.sinkB + 0.8)) * 0.8;
  const upK = ramp(t, T.rumble, T.riseA) * (1 - ramp(t, T.sinkB, T.end));

  // ——— the pizza ———
  const threat = sat((t - T.riseA) / 0.8) * (st.freedAt > 0 ? 1 - sat((t - st.freedAt - 0.5) / 0.5) : 1);
  let inMouth: ((c: Ctx, m: Mouth) => void) | undefined;
  if (pic.rootHome && root.active) {
    let x = pz.x;
    let y = pz.y;
    let s = pz.s;
    let rr = 0;
    let sx = 1;
    let sy = 1;
    let show = true;
    if (st.eaten) {
      const k = t - T.win;
      show = k >= SPIT_AT;
      const f = sat((k - SPIT_AT) / (LAND_AT - SPIT_AT));
      x = lerp(mx, p.x, f);
      y = lerp(my, p.y, f) - Math.sin(f * Math.PI) * 300;
      s = lerp(S_MOUTH, 1, eIn(f) * 0.5 + f * 0.5);
      rr = (1 - f) * 4.5;
    } else {
      const wob = suck * (st.freedAt > 0 ? 0 : 1);
      rr = Math.sin(t * 17) * 0.06 * wob + Math.sin(t * 6.1) * 0.05 * wob * st.u;
      y += -Math.abs(Math.sin(t * 13)) * 6 * wob * s;
      // stretched toward the mouth
      const str = wob * (0.06 + 0.22 * st.u);
      sx = 1 - str * 0.5;
      sy = 1 + str * 0.3;
      if (pic.land0) {
        sx = 1 + 0.18 * pic.land0 * Math.sin(pic.land0 * 10);
        sy = 1 - 0.18 * pic.land0 * Math.sin(pic.land0 * 10);
      }
      // the last stretch: it's inside the mouth, behind the teeth
      if (st.u > 0.9 && st.freedAt < 0) {
        show = false;
        const f = sat((st.u - 0.9) / 0.1);
        const ix = x;
        const iy = y;
        const is = s;
        inMouth = (c) => {
          c.save();
          c.setTransform(RES_K, 0, 0, RES_K, -x0 * RES_K, 0);
          c.translate(ix, iy);
          c.rotate(Math.sin(t * 20) * 0.12);
          c.scale(is * (1 - 0.3 * f) * (1 - 0.25 * f), is * (1 - 0.3 * f) * (1 + 0.3 * f));
          for (const ch of root.list) paintGO(c, ch);
          c.restore();
        };
      }
    }
    if (pic.rootHome) {
      root.setPosition(x, y).setRotation(rr).setScale(s * sx, s * sy).setVisible(show && !(st.eaten && st.landed));
      // (its caption stays behind, hidden, until it's home)
      const away = st.eaten ? 1 : sat(1 - s) * 3;
      for (const e of pic.extras) e.o.setAlpha(e.a * sat(1 - away));
    }
  }
  if (!p.dead && root.active && (pic.rootHome || st.freedAt < 0)) p.update(0, hx, st.eaten ? 0.4 : threat);

  // ——— draw the head ———
  const { tex, ctx, head } = pic;
  const vis = hy - 460 * S < ridge + 10;
  head.setVisible(vis);
  // (the canvas is only repainted and re-uploaded while there's something on it, and once more to clear it)
  const paint = vis || pic.bits.some((b) => b.kind === 'drop' || b.kind === 'drip' || b.kind === 'bubble' || b.kind === 'spark');
  if (paint || pic.painted) {
    pic.painted = paint;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, tex.width, tex.height);
    ctx.save();
    ctx.setTransform(RES_K, 0, 0, RES_K, -x0 * RES_K, 0);
    // (everything here is behind the pit's edge)
    ctx.beginPath();
    ctx.moveTo(x0 - 10, -10);
    ctx.lineTo(x0 + CW + 10, -10);
    for (let x = Math.ceil((x0 + CW) / 40) * 40; x >= Math.floor(x0 / 40) * 40; x -= 40) ctx.lineTo(x, ridgeAt(x) - 3);
    ctx.closePath();
    ctx.clip();
    if (vis) {
      const HS: HeadState = {
        x: hx,
        y: hy,
        S,
        rot,
        open: op,
        suck,
        puff: puffAmt(d, t),
        glow: glowAmt(d, t),
        snarl: ramp(t, T.ignite, T.ignite + 0.3) * (1 - suck) * 0.6 + (st.freedAt > 0 && !st.quiet ? 0.5 : 0),
        crack: sat(0.35 + 0.25 * Math.sin(t * 4) + 0.55 * suck * (0.7 + 0.3 * Math.sin(t * 11)) + pic.flash * 0.6 + (t > T.ignite ? 0.15 : 0)) * (t > T.ignite - 0.2 ? 1 : 0.5),
        flash: pic.flash,
        daze: st.freedAt > 0 && !st.quiet ? sat((t - st.freedAt) / 0.2) * (0.6 + 0.4 * Math.sin((t - st.freedAt) * 12)) : 0,
        ridgeY: ridge,
        t,
        under: 0.6 + 0.4 * sat(1 - (ridge - hy) / (500 * S)) + 0.3 * surgeK,
        lavaT: te,
        inMouth,
      };
      drawHead(ctx, HS);
    }
    // what falls back into the pit
    for (const b of pic.bits) {
      const k = b.age / b.life;
      if (b.kind === 'drop' || b.kind === 'drip') {
        const sp = Math.hypot(b.vx, b.vy) + 1;
        const ln = Math.min(3.2, 1 + sp / 500);
        const heat = 1 - k * 0.7;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = 'rgba(60,10,4,0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 0, b.s * ln + 1.2, b.s + 1.2, 0, 0, 7);
        ctx.fill();
        ctx.fillStyle = rampColor([[0, '#c8300a'], [0.6, '#ff8a1a'], [1, '#ffe08a']], heat);
        ctx.beginPath();
        ctx.ellipse(0, 0, b.s * ln, b.s, 0, 0, 7);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,140,40,${0.22 * heat})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.s * ln * 1.8, b.s * 2, 0, 0, 7);
        ctx.fill();
        ctx.restore();
      } else if (b.kind === 'bubble') {
        const r0 = b.s * (0.4 + k);
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, r0, Math.PI, 0);
        ctx.fillStyle = rampColor([[0, '#ffb040'], [1, '#c8400a']], k);
        ctx.globalAlpha = 1 - k * 0.6;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(60,10,4,0.8)';
        ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,140,40,${0.35 * (1 - k)})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r0 * 2.2, 0, 7);
        ctx.fill();
        ctx.restore();
      } else if (b.kind === 'spark') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,200,90,${1 - k})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.s, 0, 7);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    tex.refresh();
  }
  pic.surge.setAlpha(0.55 * surgeK);
  pic.haze.setAlpha((0.32 + 0.2 * surgeK) * upK * (vis ? 1 : 0.4));

  // ——— what flies in front ———
  const { gNorm, gAdd } = pic;
  gNorm.clear();
  gAdd.clear();
  // the pull: a faint cone of heat down the lane, rippling (the heat shimmer)
  if (suck > 0.02 && st.freedAt < 0 && !st.eaten) {
    gAdd.fillStyle(0xffaa5a, 0.05 * suck);
    gAdd.fillPoints([new Phaser.Math.Vector2(mx - 24, my), new Phaser.Math.Vector2(p.x - 260, p.y + 60), new Phaser.Math.Vector2(p.x + 260, p.y + 60), new Phaser.Math.Vector2(mx + 24, my)], true);
    for (let i = 0; i < 9; i++) {
      const f = ((i / 9 + t * 0.9) % 1) ** 1.3;
      const yy = lerp(p.y + 20, my + 6, f);
      const half = lerp(240, 30, f);
      const cx = lerp(p.x, mx, f);
      gAdd.lineStyle(2 + 3 * (1 - f), 0xffd0a0, 0.12 * suck * Math.sin(f * Math.PI));
      gAdd.beginPath();
      for (let k = 0; k <= 12; k++) {
        const xx = cx - half + (k / 12) * half * 2;
        const yv = yy + Math.sin(k * 1.3 + t * 16 + i) * 3;
        if (k) gAdd.lineTo(xx, yv);
        else gAdd.moveTo(xx, yv);
      }
      gAdd.strokePath();
    }
  }
  for (const b of pic.bits) {
    const k = b.age / b.life;
    switch (b.kind) {
      case 'streak': {
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < 20) break;
        const ln = Math.min(260, sp * 0.06);
        const al = (b.a ?? 0.3) * Math.min(1, b.age / 0.15) * (1 - k);
        const ux = b.vx / sp;
        const uy = b.vy / sp;
        const col = b.warm ? 0xffbe78 : 0xfff8eb;
        gAdd.lineStyle(b.w ?? 2, col, al);
        gAdd.lineBetween(b.x, b.y, b.x - ux * ln * 0.5, b.y - uy * ln * 0.5);
        gAdd.lineStyle((b.w ?? 2) * 0.8, col, al * 0.45);
        gAdd.lineBetween(b.x - ux * ln * 0.5, b.y - uy * ln * 0.5, b.x - ux * ln, b.y - uy * ln);
        break;
      }
      case 'ember': {
        const al = Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.sin(t * 12 + (b.ph ?? 0)));
        gAdd.fillStyle(0xffaa3c, 0.9 * al);
        gAdd.fillCircle(b.x, b.y, b.s);
        gAdd.fillStyle(0xff781e, 0.25 * al);
        gAdd.fillCircle(b.x, b.y, b.s * 3.2);
        break;
      }
      case 'sauce':
        gNorm.fillStyle(0xbe2818, 1 - k);
        gNorm.fillCircle(b.x, b.y, b.s);
        break;
      case 'top':
      case 'crumb': {
        const img = b.img!;
        const dsc = b.s0 ? lerp(1, (S_MOUTH / Math.max(0.3, b.s0 / p.scale)) * 0.8 * (b.s0 / p.scale), b.depth ?? 0) : 1;
        const sp = Math.hypot(b.vx, b.vy);
        const stretch = sp > 300 ? Math.min(0.6, sp / 3000) : 0;
        img.setPosition(b.x, b.y).setRotation(b.rot ?? 0).setScale(b.s * dsc * (1 + stretch) * (b.kind === 'crumb' ? 1 : 0.85), b.s * dsc * (1 - stretch * 0.4) * (b.kind === 'crumb' ? 1 : 0.85)).setAlpha(b.sucked ? 1 : 1 - ramp(k, 0.6, 1));
        break;
      }
      case 'steam':
        b.img!.setPosition(b.x, b.y).setDisplaySize(b.s * (1 + k * 1.6) * 120, b.s * (1 + k * 1.6) * 120).setAlpha(sat(0.11 * Math.sin(Math.PI * Math.min(1, k * 1.2))) * 1.6);
        break;
      case 'dust':
        b.img!.setPosition(b.x, b.y).setDisplaySize(b.s * (1 + k * 1.5) * 90, b.s * (1 + k * 1.5) * 90).setAlpha(0.28 * (1 - k));
        break;
      default:
        break;
    }
  }

  // ——— the ring and its counter ———
  const ringG = pic.ringG;
  ringG.clear();
  const ringOn = t > T.prep + 0.1 && st.freedAt < 0 && !st.eaten;
  if (ringOn) {
    const k = sat(1 - (t - T.suck) / (T.win - T.suck));
    const pop = sat((t - T.prep - 0.1) / 0.25);
    const rcx = hx;
    const rcy = hy + RING_DY;
    const R = RING_R * backOut(pop);
    ringG.lineStyle(12, 0x2a1810, 0.85).strokeCircle(rcx, rcy, R);
    ringG.lineStyle(7, k < 0.3 ? 0xff5a3c : 0xff8a6a, 1).beginPath().arc(rcx, rcy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).strokePath();
    // (its hit counter rides the ring on the side towards the screen's edge, a little below its middle: clear of
    // the boss bar and his shield's timer over the top of the ring, and of Kronos in the middle)
    const side = hx < W / 2 ? -1 : 1;
    if (!pic.badge) pic.badge = counter(v, () => (d.live && st.freedAt < 0 && !st.eaten ? [clamp(hx + side * RING_R * 0.94, 150, W - 60), d.hy + RING_DY + RING_R * 0.34] : null), st.left);
  }
}
