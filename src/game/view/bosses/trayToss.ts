// A flung silver tray, drawn (src/core/bosses/trayToss.ts): its tumbling picture and its shadow on the pizza, from the
// 'tray' beats. Looks only. Cosmetic randomness uses crand(). The room hears the clangs: the Trattoria's backdrop
// listens to 'landed' and 'batted' (src/content/art/scene-trattoria.ts).

import Phaser from 'phaser';
import type { Choreo } from '../../../core/bosses/beats';
import type { GuardSnap } from '../../../core/foot';
import type { TrayBeat, TrayState } from '../../../core/bosses/trayToss';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { crand } from '../../../systems/cosmeticRandom';
import { choreo } from './index';

type Tray = TrayState<Foot, Pizza>;

interface TrayPic {
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
}
const pics = new WeakMap<Tray, TrayPic>();

/** A tray with nowhere to go (no pizza, the wave over): it spins up and away whole, tumbling, and drops off. */
export function drawSpinAway(v: Arena, snap: GuardSnap, dir: number): void {
  const sc = v.sc;
  const sk = snap.scale / snap.px;
  const img = sc.add.image(snap.x, snap.y, snap.key).setScale(sk).setRotation(snap.rot);
  v.fxLayer.add(img);
  const vx = dir * (240 + crand() * 160);
  const vy = -620 - crand() * 160;
  const life = 1.3;
  sc.tweens.addCounter({
    from: 0,
    to: life,
    duration: life * 1000,
    onUpdate: (tw) => {
      const t = tw.getValue() ?? 0;
      const c = Math.cos(t * 14);
      img.setPosition(snap.x + vx * t, snap.y + vy * t + 0.5 * 1700 * t * t);
      img.setTexture(c >= 0 ? snap.key : snap.back);
      img.setScale(sk, sk * (0.12 + 0.88 * Math.abs(c)));
      img.setRotation(snap.rot + dir * t * 5);
      img.setAlpha(Math.min(1, ((life - t) / life) * 3));
    },
    onComplete: () => img.destroy(),
  });
}

const trayChoreo: Choreo<TrayBeat<Foot, Pizza>, Arena> = {
  toss: ({ tr }, v) => {
    const { snap, p } = tr;
    // (the picture's scale: the core's, in its texture's pixels)
    const img = v.sc.add.image(snap.x, snap.y, snap.key).setScale(snap.scale / snap.px).setRotation(snap.rot);
    v.fxLayer.add(img);
    const shadow = v.sc.add.ellipse(p.x, p.surfaceY - 10, p.radius * 1.4, p.radius * 0.42, 0x1a0e08, 0).setScale(0.35);
    v.fxLayer.add(shadow);
    // shadow and reticle sit under the tray
    v.fxLayer.moveDown(shadow);
    pics.set(tr, { img, shadow });
  },
  tell: ({ tr }) => {
    const pic = pics.get(tr);
    if (!pic) return;
    pic.img.setPosition(tr.at.x, tr.at.y);
    pic.img.rotation = tr.snap.rot + Math.sin(tr.t * 22) * (0.04 + 0.1 * tr.k);
    tr.f.leanExtra = 0;
    pic.shadow.setAlpha(0.08 + 0.12 * tr.k).setScale(0.35);
  },
  thrown: ({ tr }, v) => {
    tr.f.leanExtra = 0;
    v.sfx(tr.o.sfx?.toss ?? 'sfx_whoosh', { volume: 0.7, rate: 1.1 });
    if (tr.o.shout) v.quip(tr.at.x, Math.max(200, tr.at.y - 90), tr.o.shout, '#ffffff', 40);
  },
  fly: ({ tr }) => {
    const pic = pics.get(tr);
    if (!pic) return;
    const { img, shadow } = pic;
    const c = Math.cos(tr.spin);
    const s = tr.at.sx / tr.snap.px;
    img.setScale(s, s * (0.14 + 0.66 * Math.abs(c)));
    img.setTexture(tr.at.face);
    img.rotation = Math.sin(tr.spin * 0.5) * 0.22;
    img.setPosition(tr.at.x, tr.at.y);
    shadow.setPosition(tr.p.x, tr.p.surfaceY - 10).setScale(0.35 + 0.65 * tr.k).setAlpha(0.1 + 0.35 * tr.k);
  },
  back: ({ tr }) => {
    const pic = pics.get(tr);
    if (!pic) return;
    const { img } = pic;
    img.scaleY = img.scaleX * (0.16 + 0.6 * Math.abs(Math.cos(tr.spin)));
    img.setTexture(tr.at.face);
    img.rotation += tr.dt * 6;
    // (he's gone: it sails on off the top, its x where it was)
    if (tr.f.alive) img.setPosition(tr.at.x, tr.at.y);
    else img.y = tr.at.y;
  },
  batted: ({ tr }, v) => {
    const pic = pics.get(tr);
    if (!pic) return;
    const { img, shadow } = pic;
    v.sc.tweens.add({ targets: shadow, alpha: 0, duration: 200 });
    // a green flash: it's yours now
    img.setTintFill(0x9dffb0);
    v.sc.time.delayedCall(90, () => img.active && img.clearTint());
    v.fx.impact(tr.at.x, tr.at.y, true);
    v.sfx(tr.o.sfx?.bat ?? 'sfx_hitclang');
    v.quip(tr.at.x, tr.at.y - 70, 'BATTED!', '#7dff9a', 38);
  },
  struck: ({ tr }, v) => {
    v.fx.impact(tr.at.x, tr.at.y, true);
    v.sfx('sfx_crit');
    v.shake(120, 0.005);
  },
  landed: ({ tr }, v) => {
    v.fx.impact(tr.at.x, tr.at.y, false);
    v.sfx(tr.o.sfx?.land ?? 'sfx_trayclatter');
  },
  over: ({ tr }, v) => {
    const pic = pics.get(tr);
    tr.f.leanExtra = 0;
    if (!pic) return;
    const { shadow } = pic;
    v.sc.tweens.add({ targets: shadow, alpha: 0, duration: 200, onComplete: () => shadow.destroy() });
  },
  /** It clatters off what it hit, spinning away, and fades. */
  clatter: ({ tr }, v) => {
    const img = pics.get(tr)?.img;
    if (!img) return;
    const dir = crand() < 0.5 ? -1 : 1;
    v.sc.tweens.add({ targets: img, x: img.x + dir * 200, y: img.y - 150, angle: img.angle + dir * 300, duration: 420, ease: 'Quad.Out' });
    v.sc.tweens.add({ targets: img, scaleY: img.scaleX * 0.2, duration: 120, yoyo: true, repeat: 1 });
    v.sc.tweens.add({ targets: img, alpha: 0, delay: 220, duration: 260, onComplete: () => img.destroy() });
  },
  fade: ({ tr }, v) => {
    const img = pics.get(tr)?.img;
    if (!img) return;
    v.sc.tweens.add({ targets: img, alpha: 0, scale: img.scaleX * 0.6, duration: 220, onComplete: () => img.destroy() });
  },
  gone: ({ tr }) => {
    pics.get(tr)?.img.destroy();
  },
  spinAway: ({ snap, dir }, v) => drawSpinAway(v, snap, dir),
};

choreo('tray', trayChoreo);
