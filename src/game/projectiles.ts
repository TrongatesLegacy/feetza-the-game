// Thrown props' looks: the pictures of the core's throws (src/core/throws.ts, where the flights and hits are rules).
// Each prop spins or tumbles, leaves a short trail in its colour, squashes on impact with a burst, and fades when it's
// done; the peel flicks as a throw leaves it, and a lassoed pair has a rope between them.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import type { ThrowProp } from '../effects/props';
import type { Foot } from './Foot';
import type { Fx } from './Fx';
import { cpick, crand } from '../systems/cosmeticRandom';
import type { Shot as ShotState, Tether, ThrowsLook } from '../core/throws';

export interface ThrowViewHost {
  /** The cursor peel (for the flick). */
  peel: () => Phaser.GameObjects.Image;
  peelPos: () => { x: number; y: number };
}

interface Look {
  /** Display size in px (longest side). */
  size: number;
  color: number;
  /** Spin speed (degrees a second); tumble squashes it as it turns, like a flat thing flipping. */
  spin: number;
  tumble?: boolean;
  /** Points along its flight (arrows, bolts, rockets: drawn nose to the right). */
  point?: boolean;
  launch: string;
  impact: string;
}

// Sound families: soft splats, light hard ticks, spinning discs, heavy lumps, ropes.
const SOFT = { launch: 'sfx_tosssoft', impact: 'sfx_hitsplat' };
const TINK = { launch: 'sfx_tossflick', impact: 'sfx_hittink' };
const DISC = { launch: 'sfx_tossspin', impact: 'sfx_hitclang' };
const BONK = { launch: 'sfx_tossspin', impact: 'sfx_hitbonk' };
const HEAVY = { launch: 'sfx_tossheavy', impact: 'sfx_hitthud' };
const ROPE = { launch: 'sfx_tossrope', impact: 'sfx_hitrope' };

const LOOK: Record<ThrowProp, Look> = {
  tomato: { size: 66, color: 0xe5402a, spin: 540, ...SOFT },
  toenail: { size: 50, color: 0xf3e6c0, spin: 1400, ...TINK },
  polish: { size: 58, color: 0xff4fa8, spin: 300, ...SOFT },
  coin: { size: 58, color: 0xffd23f, spin: 900, tumble: true, ...TINK, impact: 'sfx_hitcoin' },
  crust: { size: 74, color: 0xd99a4a, spin: 480, ...HEAVY },
  plate: { size: 96, color: 0xf4f6fa, spin: 1100, ...DISC },
  duck: { size: 78, color: 0xffd23f, spin: 420, ...BONK, launch: 'sfx_tosssoft', impact: 'sfx_hitsqueak' },
  ring: { size: 96, color: 0xff5a3c, spin: 260, ...ROPE },
  pineapple: { size: 80, color: 0xffd23f, spin: 0, ...HEAVY, impact: 'sfx_hitbonk' },
  spinach: { size: 78, color: 0x4caf50, spin: 520, ...HEAVY, impact: 'sfx_hitclang' },
  grenade: { size: 72, color: 0x6aa84f, spin: 380, ...HEAVY, impact: 'sfx_hitboom' },
  square: { size: 66, color: 0xffc23d, spin: 1300, ...TINK },
  dumbbell: { size: 112, color: 0x8a929e, spin: 360, ...HEAVY },
  dough: { size: 68, color: 0xf6e6c4, spin: 260, ...SOFT },
  rattle: { size: 82, color: 0xff7ad9, spin: 820, ...BONK, launch: 'sfx_tossflick', impact: 'sfx_hitrattle' },
  football: { size: 78, color: 0xffffff, spin: 700, ...BONK },
  bowling: { size: 88, color: 0x4c7dff, spin: 0, ...HEAVY },
  cannon: { size: 82, color: 0x3a3a44, spin: 200, ...HEAVY, impact: 'sfx_hitboom' },
  flatbread: { size: 104, color: 0xe08a3a, spin: 1000, ...DISC, impact: 'sfx_hitbonk' },
  pie: { size: 96, color: 0xfff4e0, spin: 160, ...SOFT },
  olive: { size: 46, color: 0x4a7a2a, spin: 900, ...TINK, impact: 'sfx_hitsplat' },
  clutter: { size: 76, color: 0xff9f1c, spin: 900, ...TINK, impact: 'sfx_hitclang' },
  coconut: { size: 80, color: 0x8a5a32, spin: 420, ...HEAVY },
  lasso: { size: 104, color: 0xc8904a, spin: 600, ...ROPE },
  skateboard: { size: 124, color: 0xff9f1c, spin: 720, tumble: true, ...DISC },
  anchovy: { size: 84, color: 0xa8c4dc, spin: 200, ...SOFT },
  meatball: { size: 64, color: 0xb0603a, spin: 520, ...HEAVY, impact: 'sfx_hitsplat' },
  pizzacutter: { size: 96, color: 0xc7ccd4, spin: 1300, ...DISC },
  calzone: { size: 100, color: 0xe8a040, spin: 320, ...HEAVY, impact: 'sfx_hitboom' },
  napkin: { size: 76, color: 0xfff4e0, spin: 600, tumble: true, ...SOFT },
  cloche: { size: 92, color: 0xe8edf2, spin: 260, ...DISC },
  wheelcutter: { size: 100, color: 0xc7ccd4, spin: 0, ...DISC },
  // hero props (src/content/props/heroes.ts)
  wingrang: { size: 104, color: 0xffd23f, spin: 1300, ...DISC, launch: 'sfx_tossspin', impact: 'sfx_hitclang' },
  shield: { size: 110, color: 0x3a6ad8, spin: 900, ...DISC },
  arrow: { point: true, size: 96, color: 0x7a4a9a, spin: 0, ...TINK },
  card: { size: 70, color: 0xff3d6e, spin: 1500, tumble: true, ...TINK },
  bolt: { point: true, size: 72, color: 0xff7a2a, spin: 0, ...TINK, impact: 'sfx_hittink' },
  rocket: { point: true, size: 92, color: 0x8a929e, spin: 0, ...HEAVY, impact: 'sfx_hitboom' },
  crescent: { size: 70, color: 0xe8edf2, spin: 1200, ...TINK },
  // god props (src/content/props/gods.ts)
  hammer: { size: 100, color: 0x9fd8ff, spin: 900, ...HEAVY, impact: 'sfx_hitclang' },
  // King Leonidas (src/content/props/leonidas.ts)
  spear: { point: true, size: 132, color: 0xc9873a, spin: 0, ...TINK, impact: 'sfx_hitclang' },
};

// sizes above are the drawing's units (src/content/props/throws.ts); on screen they show a quarter bigger,
// so they read next to the feet
for (const l of Object.values(LOOK)) l.size = Math.round(l.size * 1.25);

const CLUTTER = ['t_clutter_mug', 't_clutter_spoon', 't_clutter_clock'];

type Shot = ShotState<Foot>;

/** A prop's picture: its image, its base scale, its spin and its trail's timer. */
interface Pic {
  look: Look;
  img: Phaser.GameObjects.Image;
  base: number;
  spin: number;
  trailT: number;
}

export class Projectiles implements ThrowsLook<Foot> {
  private pics = new Map<Shot, Pic>();
  private rope: Phaser.GameObjects.Graphics;

  constructor(
    private scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private fx: Fx,
    private host: ThrowViewHost,
  ) {
    this.rope = scene.add.graphics();
    layer.add(this.rope);
  }

  private pic(s: Shot): Pic {
    return this.pics.get(s)!;
  }

  flick(): void {
    const peel = this.host.peel();
    if (!peel.visible) return;
    this.scene.tweens.chain({
      targets: peel,
      tweens: [
        { angle: -46, duration: 70, ease: 'Quad.Out' },
        { angle: -4, duration: 60, ease: 'Quad.In' },
        { angle: -28, duration: 170, ease: 'Back.Out' },
      ],
    });
  }

  private texFor(prop: ThrowProp): string {
    const key = prop === 'clutter' ? cpick(CLUTTER) : `t_${prop}`;
    return this.scene.textures.exists(key) ? key : 'soft';
  }

  made(s: Shot): void {
    const look = LOOK[s.e.prop];
    const key = this.texFor(s.e.prop);
    const img = this.scene.add.image(s.x, s.y, key);
    if (key === 'soft') img.setTint(look.color);
    const src = this.scene.textures.get(key).getSourceImage();
    const base = (look.size * (s.child ? 0.62 : 1)) / Math.max(src.width, src.height);
    img.setScale(base * 0.4).setAngle(crand() * 360);
    this.layer.add(img);
    this.pics.set(s, { look, img, base, spin: look.spin * (crand() < 0.5 ? -1 : 1) * s.wild, trailT: 0 });
  }

  launched(s: Shot): void {
    audio.sfx(this.pic(s).look.launch, { throttle: 60, volume: 0.9 });
  }

  flew(s: Shot, px: number, py: number, dx: number, dt: number): void {
    const p = this.pic(s);
    const moved = Math.hypot(px - s.x, py - s.y);
    if (p.look.point && moved > 0.5) p.img.rotation = Math.atan2(py - s.y, px - s.x);
    // pop out of the peel, then spin (or roll, or tumble) on the way
    const pop = Math.min(1, s.age / 0.12);
    const sc = p.base * (0.4 + 0.6 * Phaser.Math.Easing.Back.Out(pop));
    if (s.rolling) p.img.angle += ((moved / (p.look.size / 2)) * 180) / Math.PI * Math.sign(dx || 1);
    else if (!p.look.point) p.img.angle += p.spin * dt;
    p.img.setPosition(px, py).setScale(sc, p.look.tumble ? sc * (0.45 + 0.55 * Math.abs(Math.cos(s.age * 9))) : sc);
    p.trailT -= dt;
    if (p.trailT <= 0) {
      p.trailT = 0.018;
      this.fx.propTrail(px, py, p.look.color, p.look.size / 150);
    }
  }

  stuckOn(s: Shot, f: Foot): void {
    const st = s.stuck!;
    this.pic(s).img.setPosition(f.x + st.ox, f.cy + st.oy + Math.sin(s.age * 5) * 3);
  }

  struck(s: Shot, f: Foot): void {
    const p = this.pic(s);
    this.fx.propBurst(f.cx, f.cy, p.look.color, s.child ? 0.6 : 1);
    audio.sfx(p.look.impact, { throttle: 50, volume: s.child ? 0.6 : 0.9 });
  }

  squash(s: Shot): void {
    const p = this.pic(s);
    const sc = p.base;
    p.img.setScale(sc * 1.4, sc * 0.62);
    this.scene.tweens.add({ targets: p.img, scaleX: sc, scaleY: sc, duration: 140, ease: 'Back.Out' });
  }

  banked(s: Shot, wx: number, wy: number): void {
    const p = this.pic(s);
    this.fx.propBurst(wx, wy, p.look.color, 0.5);
    audio.sfx(p.look.impact, { throttle: 50, volume: 0.5, rate: 1.3 });
    this.squash(s);
    p.spin = -p.spin;
  }

  caught(): void {
    const p = this.host.peelPos();
    this.fx.glint(p.x, p.y - 20, 3);
  }

  rolled(s: Shot, x: number, y: number): void {
    this.squash(s);
    this.fx.puff(x, y + this.pic(s).look.size * 0.4, 6);
    audio.sfx('sfx_rollrumble', { throttle: 80, volume: 0.9 });
  }

  exploded(s: Shot, x: number, y: number, r: number): void {
    this.fx.explosion(x, y, r);
    this.fx.propBurst(x, y, this.pic(s).look.color, 1.6);
    if (s.e.prop === 'grenade') {
      // pepper: everything in the blast sneezes
      this.fx.propBurst(x, y, 0x2a2a2a, 1.2);
      let n = 0;
      for (const o of s.hit) if (n++ < 3 && o.alive) this.fx.quip(o.x, o.cy - 120, 'ACHOO!', '#fff6c0', 34);
    }
  }

  splitting(s: Shot): void {
    const p = this.pic(s);
    this.fx.propBurst(s.x, s.y, p.look.color, 0.8);
    audio.sfx(p.look.launch, { rate: 1.4, throttle: 40 });
  }

  gone(s: Shot): void {
    this.pic(s).img.destroy();
    this.pics.delete(s);
  }

  stuckTo(s: Shot): void {
    const p = this.pic(s);
    p.img.setAngle(Phaser.Math.Clamp(p.img.angle % 360, -20, 20));
    const sc = p.base;
    // splat flat onto it, then wobble back
    if (s.e.prop === 'pie' && this.scene.textures.exists('t_pie_splat')) p.img.setTexture('t_pie_splat');
    p.img.setScale(sc * 1.5, sc * 0.55);
    this.scene.tweens.add({ targets: p.img, scaleX: sc * 1.08, scaleY: sc * 0.92, duration: 260, ease: 'Elastic.Out' });
  }

  looped(loop: Shot, from: Shot): void {
    const f = loop.stuck!.f;
    const p = this.pic(from);
    const key = this.scene.textures.exists('t_lasso_loop') ? 't_lasso_loop' : p.img.texture.key;
    const img = this.scene.add.image(f.cx, f.cy, key);
    const src = this.scene.textures.get(key).getSourceImage();
    img.setScale(90 / Math.max(src.width, src.height));
    this.layer.add(img);
    this.pics.set(loop, { ...p, img, base: img.scale });
  }

  cracked(s: Shot): void {
    const p = this.pic(s);
    for (const side of [-1, 1]) {
      const key = this.scene.textures.exists('t_coconut_half') ? 't_coconut_half' : p.img.texture.key;
      const h = this.scene.add.image(s.x, s.y, key).setScale(p.base).setFlipX(side > 0);
      this.layer.add(h);
      this.scene.tweens.add({ targets: h, x: s.x + side * 90, angle: side * 140, duration: 520, ease: 'Quad.Out' });
      this.scene.tweens.add({ targets: h, y: s.y + 160, duration: 520, ease: 'Back.In' });
      this.scene.tweens.add({ targets: h, alpha: 0, delay: 320, duration: 200, onComplete: () => h.destroy() });
    }
    p.img.setVisible(false);
  }

  finished(s: Shot, soft: boolean): void {
    const p = this.pic(s);
    this.pics.delete(s);
    const img = p.img;
    if (!img.visible) {
      img.destroy();
      return;
    }
    this.scene.tweens.add({
      targets: img,
      alpha: 0,
      y: img.y + (soft ? 40 : 26),
      scaleX: img.scaleX * 0.7,
      scaleY: img.scaleY * 0.7,
      angle: img.angle + (p.spin > 0 ? 40 : -40),
      delay: soft ? 0 : 90,
      duration: 220,
      ease: 'Quad.In',
      onComplete: () => img.destroy(),
    });
  }

  missed(s: Shot): void {
    const img = this.pic(s).img;
    this.pics.delete(s);
    this.scene.tweens.add({ targets: img, x: img.x + (crand() - 0.5) * 80, y: img.y + 70, alpha: 0, duration: 320, ease: 'Quad.In', onComplete: () => img.destroy() });
  }

  beam(p: { x: number; y: number }, ux: number, uy: number, far: number, color: number): void {
    const g = this.scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.layer.add(g);
    for (const [w, c, a] of [[34, color, 0.3], [16, color, 0.75], [6, 0xffffff, 1]] as const) {
      g.lineStyle(w, c, a);
      g.lineBetween(p.x, p.y, p.x + ux * far, p.y + uy * far);
    }
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 260, ease: 'Quad.In', onComplete: () => g.destroy() });
    audio.sfx('sfx_beam', { throttle: 60 });
  }

  beamHit(f: Foot, color: number): void {
    this.fx.propBurst(f.cx, f.cy, color, 0.8);
  }

  blindMissed(f: Foot): void {
    this.fx.quip(f.x, f.cy - 120, 'MISSED!', '#fff4e0', 38);
    this.fx.puff(f.x, f.y, 10);
    audio.sfx('sfx_hitsplat', { rate: 0.8, volume: 0.7 });
  }

  ropes(tethers: readonly Tether<Foot>[], clock: number): void {
    this.rope.clear();
    for (const t of tethers) {
      const a = Math.min(1, t.t * 3);
      const mx = (t.a.cx + t.b.cx) / 2;
      const my = (t.a.cy + t.b.cy) / 2 + 40 + Math.sin(clock * 6) * 6;
      for (const [w, c] of [[10, 0x2a1810], [5, 0xc8904a]] as const) {
        this.rope.lineStyle(w, c, a);
        const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(t.a.cx, t.a.cy), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(t.b.cx, t.b.cy));
        curve.draw(this.rope, 20);
      }
    }
  }

  cleared(fade: boolean): void {
    this.rope.clear();
    for (const { img } of this.pics.values()) {
      if (!fade || !img.scene) {
        img.destroy();
        continue;
      }
      this.scene.tweens.add({ targets: img, alpha: 0, scale: img.scale * 0.6, duration: 200, onComplete: () => img.destroy() });
    }
    this.pics.clear();
  }
}

