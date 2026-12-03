// The nemesis fights' shared helpers, drawn (docs/core-split-plan.md, stage 6): the arena swap, an entrance's crash and
// a pizza hanging on, played from src/core/bosses/nzkit.ts's beats; and the looks the nemesis fights share (a death
// that breaks the boss into pieces of itself, bits that fly off, a countdown ring). Looks only: nothing here changes
// the state. Cosmetic randomness is crand.

import Phaser from 'phaser';
import { BACKDROPS, type BackdropId } from '../../../art/backdrops';
import { type NzBeat, SAFE_TOP } from '../../../core/bosses/nzkit';
import { audio } from '../../../systems/audio';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import { addCanvas } from '../../assets';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { LOCATION_MUSIC, bossMusic } from '../../Run';
import { choreo } from './index';

/** Scene internals the arena swap reaches for (the Arena has no call for them). */
interface SceneBits {
  backdrop?: { show(id: BackdropId, fadeMs?: number): void };
  tintGrade(hex: string, ms: number): void;
}
const bits = (v: Arena) => v as unknown as SceneBits;

choreo<NzBeat<Foot, Pizza>>('nzkit', {
  arena: ({ id, changed }, v) => {
    const sc = bits(v);
    if (!sc.backdrop || !BACKDROPS[id]) return;
    if (changed) {
      sc.backdrop.show(id, 1400);
      sc.tintGrade(BACKDROPS[id].light, 1400);
    }
    void audio.music(v.sc, bossMusic(id), 1200);
  },
  arenaLeft: ({ loc }, v) => {
    const sc = bits(v);
    if (!sc.backdrop) return;
    sc.backdrop.show(loc, 1800);
    sc.tintGrade(BACKDROPS[loc].light, 1800);
    void audio.music(v.sc, LOCATION_MUSIC[loc], 1800);
  },
  landed: ({ f, look: o }, v) => {
    v.sfx(o.sfx);
    v.shake(620, 0.014);
    v.rumble(1, 380);
    v.flash(240, ...o.flash);
    v.fx.ring(f.x, f.y, o.ring ?? 0xffffff, 2, 0.4);
    for (let i = 0; i < 10; i++) v.fx.puff(f.x + (crand() - 0.5) * 260, f.y + (crand() - 0.5) * 60, 2);
    v.quip(f.x, Math.max(SAFE_TOP + 40, f.cy - 170), o.quip, o.color, 50);
    const sx = f.root.scaleX;
    const sy = f.root.scaleY;
    v.sc.tweens.add({ targets: f.root, scaleY: sy * 0.8, scaleX: sx * 1.14, duration: 120, yoyo: true, ease: 'Quad.Out', onComplete: () => f.root.setScale(sx, sy) });
  },
  hanging: ({ p }, v) => {
    v.quip(p.x, p.surfaceY - 150, 'HANGING ON!', '#ffd23f', 34);
  },
});

const shardKeys = new Map<string, string[]>();

/** Break a foot's art into jagged pieces (canvas cut-outs, made once per foot type). */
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
      ctx.beginPath();
      for (let k = 0; k < 7; k++) {
        const ang = (k / 7) * Math.PI * 2;
        const rr = 0.42 + crand() * 0.16;
        const px = cw / 2 + Math.cos(ang) * cw * rr;
        const py = ch / 2 + Math.sin(ang) * ch * rr;
        if (k) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(src, i * cw, j * ch, cw, ch, 0, 0, cw, ch);
      const key = `shardnz_${f.type.id}_${keys.length}`;
      addCanvas(v.sc, key, c);
      keys.push(key);
    }
  shardKeys.set(f.type.id, keys);
  return keys;
}

/** A death that lands: a flash, and the boss bursting into pieces of itself (its slow-mo beat is the core's:
 *  `g.dramatic`). */
export function shatter(v: Arena, f: Foot, o: { tint?: number; burst?: number; n?: number; sfx?: string } = {}): void {
  const keys = shardsOf(v, f, o.n ?? 9);
  const s = f.root.scaleX / f.meta.textures.res;
  const src = v.sc.textures.get(f.meta.footKey).getSourceImage() as HTMLCanvasElement;
  const cols = Math.ceil(Math.sqrt(keys.length));
  const rows = Math.ceil(keys.length / cols);
  const x0 = f.x - (src.width * s) / 2;
  const y0 = f.y - src.height * s * f.meta.originY;
  if (o.sfx) v.sfx(o.sfx);
  v.shake(700, 0.016);
  v.rumble(1, 480);
  keys.forEach((k, i) => {
    const cx = x0 + ((i % cols) + 0.5) * (src.width / cols) * s;
    const cy = y0 + (Math.floor(i / cols) + 0.5) * (src.height / rows) * s;
    const img = v.sc.add.image(cx, cy, k).setScale(s);
    if (o.tint !== undefined) img.setTint(o.tint);
    v.fxLayer.add(img);
    const dx = (cx - f.x) * 2.2 + (crand() - 0.5) * 300;
    v.sc.tweens.add({ targets: img, x: cx + dx, duration: 1300, ease: 'Quad.Out' });
    v.sc.tweens.add({ targets: img, y: cy - 260 - crand() * 200, duration: 450, ease: 'Quad.Out', yoyo: true, hold: 60, onComplete: () => v.sc.tweens.add({ targets: img, y: 1200, duration: 700, ease: 'Quad.In', onComplete: () => img.destroy() }) });
    v.sc.tweens.add({ targets: img, angle: (crand() - 0.5) * 720, duration: 1800 });
  });
  v.fx.party(f.cx, f.cy, 70);
  if (o.burst !== undefined) {
    const gl = v.sc.add.image(f.cx, f.cy, 'glow').setTint(o.burst).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5).setAlpha(0.9);
    v.fxLayer.add(gl);
    v.sc.tweens.add({ targets: gl, scale: 6, alpha: 0, duration: 900, ease: 'Quad.Out', onComplete: () => gl.destroy() });
  }
}

/** A countdown ring round a prop: it drains as `left()` falls from 1 to 0 (redrawn each frame, removed with `end`). */
export function timerRing(v: Arena, at: () => { x: number; y: number } | null, r: number, color: number, left: () => number): () => void {
  const g = v.sc.add.graphics();
  // under everything else in the layer: a prop's hit counter must never sit behind its own ring
  v.fxLayer.addAt(g, 0);
  const ev = v.sc.time.addEvent({
    delay: 16,
    loop: true,
    callback: () => {
      const p = at();
      g.clear();
      if (!p) return;
      const k = Phaser.Math.Clamp(left(), 0, 1);
      g.lineStyle(12, 0x2a1810, 0.85);
      g.strokeCircle(p.x, p.y, r);
      g.lineStyle(7, k < 0.3 ? 0xff5a3c : color, 1);
      g.beginPath();
      g.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      g.strokePath();
    },
  });
  return () => {
    ev.remove();
    g.destroy();
  };
}

/** Bits fly off and tumble (sand, links, shards). */
export function scatter(v: Arena, x: number, y: number, key: string, n: number, look: { scale?: number; tints?: number[]; spread?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const img = v.sc.add.image(x, y, key).setScale((look.scale ?? 0.5) * (0.6 + crand() * 0.7)).setAngle(crand() * 360);
    if (look.tints) img.setTint(look.tints[i % look.tints.length]);
    v.fxLayer.add(img);
    const vx = (crand() - 0.5) * (look.spread ?? 1300);
    const vy = -320 - crand() * 700;
    const spin = (crand() - 0.5) * 900;
    const st = { t: 0 };
    v.sc.tweens.add({
      targets: st,
      t: 1.6,
      duration: 1600,
      onUpdate: () => {
        img.setPosition(x + vx * st.t, y + vy * st.t + 900 * st.t * st.t);
        img.angle += spin * 0.016;
        img.setAlpha(Math.min(1, (1.6 - st.t) * 2));
      },
      onComplete: () => img.destroy(),
    });
  }
}

/** A medallion or banner flies in from the side, holds and flies off (an Olympian answering the call). */
export function cameo(v: Arena, key: string, from: 1 | -1, y: number, text: string, color: string, sfx?: string): void {
  const img = v.sc.add.image(from > 0 ? 2160 : -240, y, key).setScale(0.9);
  v.fxLayer.add(img);
  if (sfx) v.sfx(sfx);
  v.sc.tweens.add({
    targets: img,
    x: 960 + from * 300,
    angle: from * -360,
    duration: 520,
    ease: 'Back.Out',
    onComplete: () => {
      v.quip(img.x, y + 130, text, color, 40);
      v.fx.ring(img.x, img.y, 0xffd23f, 1.2, 0.4);
      v.sc.tweens.add({ targets: img, scale: 1.05, duration: 160, yoyo: true, repeat: 2 });
      v.sc.tweens.add({ targets: img, x: from > 0 ? 2200 : -280, alpha: 0.4, delay: 1300, duration: 420, ease: 'Quad.In', onComplete: () => img.destroy() });
    },
  });
}
