// The Kratos Peel's two feet, drawn (their rules are src/core/acts/gods.ts): the elephant's trumpet, trunk slam and
// bronze plates, the Spartan's thrown shield and rage, from the 'gods' beats. Looks only. Cosmetic randomness is crand.

import Phaser from 'phaser';
import type { GodsBeat } from '../../../core/acts/gods';
import { crand } from '../../../systems/cosmeticRandom';
import type { Arena } from '../../arena';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from '../bosses/index';

const plates = new WeakMap<Foot, Phaser.GameObjects.Image>();
/** The plates are up over the foot (snapped up, not yet folded). */
const up = new WeakSet<Foot>();

/** Its armour's texture: rows of overlapping bronze lamellar plates, gold-rimmed and riveted, in a rounded shield
 * shape that covers the front of the foot (drawn once, front-on, lit from the top left). */
const PLATE_KEY = 'fx_elephant_plates';
const PW = 340;
const PH = 320;
function plateTexture(v: Arena): string {
  if (v.sc.textures.exists(PLATE_KEY)) return PLATE_KEY;
  const cv = document.createElement('canvas');
  cv.width = PW;
  cv.height = PH;
  const g = cv.getContext('2d')!;
  // the outline: a broad rounded shield, flat-ish on top, full at the toes
  const outline = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(34, 26);
    c.quadraticCurveTo(PW / 2, 6, PW - 34, 26);
    c.bezierCurveTo(PW - 6, 120, PW - 10, 230, PW - 46, 282);
    c.quadraticCurveTo(PW / 2, 330, 46, 282);
    c.bezierCurveTo(10, 230, 6, 120, 34, 26);
    c.closePath();
  };
  g.save();
  outline(g);
  g.clip();
  // the backing: dark bronze in shade
  g.fillStyle = '#3a2410';
  g.fillRect(0, 0, PW, PH);
  // rows of plates on one shared spacing (offset every other row)
  const pw = 76;
  const ph = 104;
  // (bottom row first: each row hangs over the one below, so every scale's rounded foot shows, as on scale armour)
  for (let row = 3; row >= 0; row--) {
    const y = 10 + row * 74;
    const off = row % 2 ? pw / 2 : 0;
    for (let x = -pw + off; x < PW + pw; x += pw) {
      const plate = () => {
        g.beginPath();
        g.moveTo(x + 3, y);
        g.lineTo(x + pw - 3, y);
        g.lineTo(x + pw - 3, y + ph - pw / 2);
        g.arc(x + pw / 2, y + ph - pw / 2, pw / 2 - 3, 0, Math.PI);
        g.closePath();
      };
      // its drop shadow on the row beneath
      g.save();
      g.translate(0, 6);
      plate();
      g.fillStyle = 'rgba(20,10,0,0.45)';
      g.fill();
      g.restore();
      plate();
      const gr = g.createLinearGradient(x, y, x + pw, y + ph);
      gr.addColorStop(0, '#d6984a');
      gr.addColorStop(0.4, '#a2662a');
      gr.addColorStop(1, '#4e2c0e');
      g.fillStyle = gr;
      g.fill();
      // the gold rim and a bright edge on the lit side
      // a soft dome of light on each scale (lit from the top left), then the gold rim
      const dome = g.createRadialGradient(x + pw * 0.38, y + ph * 0.42, 2, x + pw * 0.45, y + ph * 0.5, pw * 0.62);
      dome.addColorStop(0, 'rgba(255,226,150,0.55)');
      dome.addColorStop(1, 'rgba(255,226,150,0)');
      g.fillStyle = dome;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#d9a33a';
      g.stroke();
      g.lineWidth = 1.5;
      g.strokeStyle = 'rgba(58,34,8,0.8)';
      g.stroke();
      // the rivet that holds it
      g.beginPath();
      g.arc(x + pw / 2, y + 14, 5.5, 0, Math.PI * 2);
      g.fillStyle = '#f4d27a';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#5a3a10';
      g.stroke();
    }
  }
  // the light falls from the top left: a soft sheen there, shade to the bottom right
  const sh = g.createLinearGradient(0, 0, PW, PH);
  sh.addColorStop(0, 'rgba(255,240,200,0.28)');
  sh.addColorStop(0.5, 'rgba(255,240,200,0)');
  sh.addColorStop(1, 'rgba(30,15,0,0.35)');
  g.fillStyle = sh;
  g.fillRect(0, 0, PW, PH);
  g.restore();
  // the heavy gold border and its ink line
  outline(g);
  g.lineWidth = 10;
  g.strokeStyle = '#e8b43a';
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = '#3a2208';
  g.stroke();
  v.sc.textures.addCanvas(PLATE_KEY, cv);
  return PLATE_KEY;
}

/** The plates' full size over the foot. */
function fullOf(f: Foot): { w: number; h: number; foot: number } {
  const h = f.meta.footHeight * f.type.scale;
  return { w: f.meta.legWidth * f.type.scale * 1.3, h: h * 0.86, foot: h };
}

choreo<GodsBeat<Foot, Pizza>>('gods', {
  trumpet: (_e, v) => v.sfx('sfx_trumpet', { volume: 0.55, throttle: 400 }),
  trunk: ({ q }, v) => {
    v.fx.puff(q.x, q.surfaceY, 10);
    v.shake(160, 0.006);
  },
  armourUp: (_e, v) => v.sfx('sfx_bronzeshield', { volume: 0.5, throttle: 200 }),
  plates: ({ f }, v) => {
    let g = plates.get(f);
    const full = fullOf(f);
    if (!g) {
      g = v.sc.add.image(0, 0, plateTexture(v)).setOrigin(0.5, 0);
      f.root.add(g);
      plates.set(f, g);
    }
    if (!g.visible || !up.has(f)) {
      // they snap up from the ankle over the foot, with a flash and a ring of light
      up.add(f);
      const img = g;
      v.sc.tweens.killTweensOf(img);
      img.setVisible(true).setAlpha(1).setPosition(0, -full.foot * 0.88).setDisplaySize(full.w, full.h * 0.25);
      img.setTintFill(0xfff2c0);
      v.sc.tweens.add({ targets: img, displayHeight: full.h, duration: 130, ease: 'Back.Out' });
      v.sc.time.delayedCall(70, () => img.active && img.clearTint());
      v.fx.ring(f.cx, f.cy, 0xe8b43a, 0.7, 0.8);
    }
  },
  platesDown: ({ f }, v) => {
    up.delete(f);
    const img = plates.get(f);
    if (!img) return;
    // they fold back down to the ankle
    v.sc.tweens.killTweensOf(img);
    v.sc.tweens.add({ targets: img, displayHeight: fullOf(f).h * 0.15, alpha: 0, duration: 160, ease: 'Quad.In', onComplete: () => img.setVisible(false) });
  },
  shieldThrown: (_e, v) => v.sfx('sfx_whoosh', { volume: 0.9, rate: 0.75 }),
  shieldBash: (_e, v) => {
    v.sfx('sfx_shield', { volume: 1, rate: 0.7 });
    v.sfx('sfx_bronzeshield', { volume: 0.7, rate: 0.8 });
    v.shake(160, 0.006);
  },
  deflected: (_e, v) => {
    v.sfx('sfx_bronzeshield', { volume: 0.9, rate: 1.15 });
    const p = v.peelPoint();
    v.quip(p.x, p.y - 120, 'DEFLECTED!', '#ffd23f', 40);
  },
  rage: ({ f }, v) => {
    f.flash(0xff2a1a, 260);
    v.sc.time.delayedCall(280, () => f.alive && f.tint(0xff7a6a));
    v.quip(f.x, f.cy - 150, 'RAAAGH!', '#ff4d3d', 46);
    v.sfx('sfx_spartanroar', { volume: 0.8, throttle: 300 });
    v.fx.puff(f.cx, f.cy - 60, 8);
    v.shake(140, 0.005);
  },
  raging: ({ f, dt }, v) => {
    if (crand() < dt * 6) v.fx.burn(f.cx + (crand() - 0.5) * 60, f.cy - 40);
  },
});
