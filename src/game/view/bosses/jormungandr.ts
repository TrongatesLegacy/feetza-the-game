// The choreography of Jörmungandr's fight (src/core/bosses/jormungandr.ts), played from its beats: his body on the
// view's rig (./jormRig.ts: the head on its neck rising out of the sea, built a few textures a step), the sea's tell,
// the frost and the rime it leaves, the coil, the venom, his recoil and his fall; and the serpent's art for the phase
// cards. Looks only: nothing here changes the state, apart from what the rig hands back as it always did (it's built:
// `sp.ready`; the head's hit shape as drawn: `sp.dist`). Cosmetic randomness is crand.

import Phaser from 'phaser';
import { EDGE_Y, FROST_BLAST, type JormBeat, type Serpent } from '../../../core/bosses/jormungandr';
import { KELP, NECK_AT_HEAD, SK, SOCKET, WRAP, drawNeckAlong, paintHeadStill, paintKelpAt, paintWrap } from '../../../content/art/jormungandr';
import { props as act8Props } from '../../../content/props/act8';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from './index';
import { SerpentRig } from './jormRig';
import { markImage } from './kit';

const pizzaImg = (p: Pizza) => p.v.img;

/** Pieces fly off and tumble (plates of his stone hide). */
function shatter(v: Arena, x: number, y: number, key: string, n: number, look: { scale?: number; tint?: number; spread?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const img = v.sc.add.image(x, y, key).setScale((look.scale ?? 0.45) * (0.5 + crand() * 0.7)).setAngle(crand() * 360);
    if (look.tint !== undefined) img.setTint(look.tint);
    v.fxLayer.add(img);
    const vx = (crand() - 0.5) * (look.spread ?? 1300);
    const vy = -300 - crand() * 700;
    const spin = (crand() - 0.5) * 900;
    const st = { t: 0 };
    v.sc.tweens.add({
      targets: st,
      t: 1.5,
      duration: 1500,
      onUpdate: () => {
        img.setPosition(x + vx * st.t, y + vy * st.t + 900 * st.t * st.t);
        img.angle += spin * 0.016;
        img.setAlpha(Math.min(1, (1.5 - st.t) * 2));
      },
      onComplete: () => img.destroy(),
    });
  }
}

/** The serpent's art for the phase cards (the fight's own textures are built in the fight: ./jormRig.ts). */
export function jormCardArt(): Record<string, () => HTMLCanvasElement> {
  const card = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!);
    return c;
  };
  return {
    // the head poised on its neck, aimed down, jaws parted (the card shows through between them)
    p_serpenthead: card(440, 400, (g) => {
      const k = 0.46;
      const rot = -0.38;
      const sx = 330;
      const sy = 168;
      const reach = 110 * k;
      drawNeckAlong(g, [sx, sy, sx + Math.cos(rot) * reach, sy + Math.sin(rot) * reach, 420, 300, 410, 430], k, k * NECK_AT_HEAD, k * 1.05);
      const [c, hg] = (() => {
        const cv = document.createElement('canvas');
        cv.width = SK.w;
        cv.height = SK.h + 200;
        return [cv, cv.getContext('2d')!];
      })();
      paintHeadStill(hg, { open: 0.55, kelp: false });
      g.save();
      g.translate(sx, sy);
      g.rotate(rot);
      g.scale(k, k);
      g.translate(-SOCKET.x, -SOCKET.y);
      g.drawImage(c, 0, 0);
      g.restore();
      // the kelp hangs straight down from where it's caught
      KELP.forEach((kl, i) => {
        const dx = (kl.x - SOCKET.x) * k;
        const dy = (kl.y - SOCKET.y) * k;
        g.save();
        g.translate(sx + dx * Math.cos(rot) - dy * Math.sin(rot), sy + dx * Math.sin(rot) + dy * Math.cos(rot));
        g.scale(k, k);
        g.translate(-kl.x, -kl.y);
        paintKelpAt(g, i, 0.3);
        g.restore();
      });
    }),
    // a pizza after the frost breath: rimed over, icicles off its crust (a plain pizza under it)
    p_frozenpizza: card(440, 260, (g) => {
      const ring = (rx: number, ry: number, fill: string) => {
        g.beginPath();
        g.ellipse(220, 124, rx, ry, 0, 0, Math.PI * 2);
        g.fillStyle = fill;
        g.fill();
      };
      ring(206, 108, '#8a4e22');
      ring(200, 100, '#d08a40');
      ring(184, 90, '#c8402a');
      ring(168, 82, '#f2cf6a');
      for (const [dx, dy] of [[-90, -10], [-30, -26], [40, -6], [100, -20], [-20, 18], [70, 22], [-120, 14]]) {
        g.beginPath();
        g.ellipse(220 + dx, 124 + dy, 15, 9, 0, 0, Math.PI * 2);
        g.fillStyle = '#b3261e';
        g.fill();
      }
      g.drawImage(act8Props.p_frostcrust(), 0, 12);
    }),
    // the wrap round a pizza (a plain one, so the coil is what reads)
    p_constrict: card(WRAP.w, WRAP.h, (g) => {
      const ring = (rx: number, ry: number, fill: string) => {
        g.beginPath();
        g.ellipse(WRAP.cx, WRAP.cy + 8, rx, ry, 0, 0, Math.PI * 2);
        g.fillStyle = fill;
        g.fill();
      };
      ring(WRAP.A + 4, WRAP.B * 0.62, '#8a4e22');
      ring(WRAP.A, WRAP.B * 0.58, '#d08a40');
      ring(WRAP.A - 18, WRAP.B * 0.5, '#c8402a');
      ring(WRAP.A - 34, WRAP.B * 0.42, '#f2cf6a');
      for (const [dx, dy] of [[-90, -10], [-30, -26], [40, -6], [100, -20], [-20, 18], [70, 22], [-120, 14]]) {
        g.beginPath();
        g.ellipse(WRAP.cx + dx, WRAP.cy + 8 + dy, 15, 9, 0, 0, Math.PI * 2);
        g.fillStyle = '#b3261e';
        g.fill();
      }
      g.drawImage(paintWrap(), 0, 0);
    }),
  };
}

// ——— the pictures, kept by the state they draw ———

const rigs = new WeakMap<Serpent<Pizza>, SerpentRig>();
const rimes = new WeakMap<Pizza, Phaser.GameObjects.Image>();
const coils = new WeakMap<object, { img: Phaser.GameObjects.Image; tw: Phaser.Tweens.Tween }>();

choreo<JormBeat<Foot, Pizza>>('jormungandr', {
  rise: ({ f, sp }, v) => {
    f.setVisualAlpha(0);
    const r = new SerpentRig(v, EDGE_Y);
    rigs.set(sp, r);
    // the foot's hit area is the head as drawn (its skull, or its jaw as far as it's dropped)
    sp.dist = (px, py) => r.headDistance(px, py);
    v.sfx('sfx_jormungandr_enter');
    v.shake(900, 0.008);
    v.rumble(0.6, 600);
    v.quip(960, 330, 'THE WORLD SERPENT RISES!', '#7dffb0', 44);
  },
  rigGone: ({ sp }) => {
    rigs.get(sp)?.die();
    rigs.delete(sp);
  },
  build: ({ sp }) => {
    const r = rigs.get(sp);
    // (its art is painted over the fight's first steps: the fight waits for it)
    if (r) sp.ready = r.build();
  },
  place: ({ sp, dt }) => {
    const r = rigs.get(sp);
    if (!r) return;
    const { H, cycle } = sp;
    const shown = H.up || cycle.stage === 'tell' || cycle.stage === 'rise' || cycle.stage === 'dive' || cycle.stage === 'bite' || cycle.stage === 'dazed';
    const masked = cycle.stage === 'tell' || cycle.stage === 'rise' || (cycle.stage === 'dive' && H.plunged) || cycle.stage === 'wait';
    r.setFront(cycle.stage === 'bite');
    r.update(dt, { x: H.x, y: H.y, gap: H.gap, face: H.face, shown, masked, jaw: H.jaw, inhale: H.inhale, daze: H.daze, scale: H.scale, tilt: H.tilt, boil: H.boil, frost: H.frost });
  },
  hiss: ({ gap }, v) => {
    for (let i = 0; i < 5; i++) v.sc.time.delayedCall(i * 150, () => v.fx.puff(gap + (crand() - 0.5) * 90, EDGE_Y - 10, 3));
    v.quip(gap, EDGE_Y - 160, 'HISSS…', '#7dffb0', 36);
    v.sfx('sfx_jormungandr_hiss');
  },
  surface: ({ sp }, v) => {
    v.sfx('sfx_jormungandr_surface');
    v.fx.puff(sp.H.gap, EDGE_Y, 10);
    rigs.get(sp)?.surface(sp.H.gap);
    v.shake(300, 0.006);
  },
  plunge: ({ sp }, v) => {
    rigs.get(sp)?.plunge(sp.H.gap);
    v.fx.puff(sp.H.gap, EDGE_Y, 8);
  },
  dive: ({ volume }, v) => {
    if (volume === 1) v.sfx('sfx_jormungandr_dive');
    else v.sfx('sfx_jormungandr_dive', { volume });
  },
  frostMark: ({ m, p }, v) => {
    markImage(m)?.setTint(0x9ae8ff);
    v.fx.ring(p.x, p.surfaceY, 0x9ae8ff, 1.6, 0.6);
    v.quip(p.x, p.surfaceY - 200, 'FROST BREATH!', '#bfe8ff', 42);
  },
  biteMark: ({ m }) => {
    markImage(m)?.setTint(0x7dffb0);
  },
  frostWindup: (_e, v) => {
    v.sfx('sfx_jormungandr_frostwindup');
  },
  breath: ({ sp, p }, v) => {
    rigs.get(sp)?.breathe(p.x, p.surfaceY - 10, FROST_BLAST);
    v.sfx('sfx_jormungandr_frostbreath');
  },
  bite: (_e, v) => {
    v.sfx('sfx_jormungandr_bite');
  },
  bitten: (_e, v) => {
    v.shake(260, 0.008);
  },
  frosted: ({ p }, v) => {
    v.shake(320, 0.009);
    v.fx.frost(p.x, p.surfaceY - 20);
  },
  rime: ({ p }, v) => {
    // the rime on the pizza itself (under its face and label), sized to its crust
    const img = pizzaImg(p);
    const rime = v.sc.add.image(0, img.y + 2, 'p_frostcrust').setScale((p.radius * 2.04) / 400).setAlpha(0);
    p.root.addAt(rime, p.root.getIndex(img) + 1);
    v.sc.tweens.add({ targets: rime, alpha: 0.8, duration: 260 });
    rimes.set(p, rime);
    v.sfx('sfx_jormungandr_freeze');
  },
  rimeAt: ({ p, gone }, v) => {
    const rime = rimes.get(p);
    if (!rime?.active) return;
    if (gone) {
      rimes.delete(p);
      v.sc.tweens.add({ targets: rime, alpha: 0, duration: 300, onComplete: () => rime.destroy() });
    } else rime.setY(pizzaImg(p).y + 2).setScale((p.radius * 2.04) / 400);
  },
  thaw: ({ p }, v) => {
    const rime = rimes.get(p);
    rimes.delete(p);
    if (rime) v.sc.tweens.add({ targets: rime, alpha: 0, duration: 400, onComplete: () => rime.destroy() });
  },
  venom: (_e, v) => {
    v.sfx('sfx_jormungandr_venom');
  },
  venomed: (_e, v) => {
    v.quip(v.peelPoint().x, v.peelPoint().y - 70, 'VENOM!', '#7dffb0', 36);
  },
  headHit: ({ sp }) => {
    rigs.get(sp)?.flash();
  },
  recoil: ({ sp }, v) => {
    v.quip(sp.H.x, Math.max(280, sp.H.y - 230), 'RECOILS!', '#7dff9a', 44);
    v.sfx('sfx_crit');
  },
  squeeze: ({ sq }, v) => {
    const p = sq.p;
    const img = v.sc.add.image(p.x, p.surfaceY - 22, 'jsr_wrap').setOrigin(0.5, WRAP.cy / WRAP.h).setScale(p.radius / WRAP.A).setAlpha(0);
    v.fxLayer.add(img);
    v.sc.tweens.add({ targets: img, alpha: 1, duration: 300 });
    v.sc.tweens.add({ targets: img, scaleY: img.scaleY * 0.94, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const tw = v.sc.tweens.add({ targets: p.root, scaleX: 0.92, scaleY: 0.9, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    coils.set(sq, { img, tw });
    v.quip(p.x, p.surfaceY - 200, 'CONSTRICT!', '#7dffb0', 44);
    v.sfx('sfx_jormungandr_constrict');
  },
  squeezeAt: ({ sq }) => {
    coils.get(sq)?.img.setPosition(sq.p.x, sq.p.surfaceY - 22);
  },
  squeezed: (_e, v) => {
    v.sfx('sfx_jormungandr_constrict', { throttle: 300 });
  },
  released: ({ sq, quiet }, v) => {
    const pic = coils.get(sq);
    if (!pic) return;
    coils.delete(sq);
    const p = sq.p;
    pic.tw.remove();
    if (p.root.active) v.sc.tweens.add({ targets: p.root, scaleX: 1, scaleY: 1, duration: 200 });
    const img = pic.img;
    v.sc.tweens.add({ targets: img, alpha: 0, y: img.y + 60, duration: 400, onComplete: () => img.destroy() });
    if (!quiet && !p.dead) v.quip(p.x, p.surfaceY - 180, 'RELEASED!', '#7dff9a', 40);
  },
  died: ({ sp }, v) => {
    v.sfx('sfx_jormungandr_death');
    v.shake(900, 0.012);
    for (let i = 0; i < 12; i++) v.fx.puff(100 + crand() * 1720, EDGE_Y - crand() * 30, 6);
    // plates of stone hide fly off the head (it crashes back into the sea: SerpentRig.die)
    if (rigs.get(sp) && sp.H.up) shatter(v, sp.H.x, sp.H.y, 'jsr_chip', 9, { scale: 1, spread: 1000 });
  },
});
