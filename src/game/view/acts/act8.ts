// Act 8's Norse feet, drawn (their rules are src/core/acts/act8.ts): the frost giant's chill and breath, the draugr's
// grave-fire, the sun-gap's beam and the trolls' stone, the valkyries' swoop and feathers, and the feet's voices, from
// the 'act8feet' beats. Looks only. Cosmetic randomness is crand. (The Norse backdrops follow the wave of the stage
// through the scene's location look.)

import Phaser from 'phaser';
import { type Act8FeetBeat, SUN_HALF, type Sun } from '../../../core/acts/act8';
import { crand } from '../../../systems/cosmeticRandom';
import type { Foot } from '../../Foot';
import type { Pizza } from '../../Pizza';
import { choreo } from '../bosses/index';

const STONE_GREY = 0x9a9a94;

interface SunPic {
  g: Phaser.GameObjects.Graphics;
  hint: Phaser.GameObjects.Graphics;
  motes: Phaser.GameObjects.Particles.ParticleEmitter;
}
const suns = new WeakMap<Sun, SunPic>();

function drawBeam(g: Phaser.GameObjects.Graphics, x: number, alpha: number, now: number): void {
  g.clear();
  if (alpha <= 0.01) return;
  // a soft column, wider at the table, with a bright core and a pool of light on the table
  const top = 40;
  const bot = 900;
  for (let i = 0; i < 6; i++) {
    const k = i / 5;
    const wTop = 60 + 70 * k;
    const wBot = SUN_HALF * (0.45 + 0.75 * k);
    const a = alpha * (0.16 - k * 0.022) * (0.9 + Math.sin(now * 1.7 + i) * 0.1);
    g.fillStyle(0xfff0b8, a);
    g.beginPath();
    g.moveTo(x - wTop, top);
    g.lineTo(x + wTop, top);
    g.lineTo(x + wBot, bot);
    g.lineTo(x - wBot, bot);
    g.closePath();
    g.fillPath();
  }
  g.fillStyle(0xfff6d0, alpha * 0.22).fillEllipse(x, 892, SUN_HALF * 2.3, 120);
  g.fillStyle(0xffffff, alpha * 0.16).fillEllipse(x, 892, SUN_HALF * 1.3, 62);
}

choreo<Act8FeetBeat<Foot, Pizza>>('act8feet', {
  sfx: ({ key, o }, v) => v.sfx(key, o),
  chill: ({ p, fresh, dt }, v) => {
    if (fresh) {
      v.quip(p.x, p.surfaceY - 190, 'CHILLED!', '#bfe8ff', 34);
      v.sfx('sfx_frostchill', { throttle: 400 });
      v.fx.frost(p.x, p.surfaceY - 20);
    }
    // frost breath drifting from the toes onto the pizza
    if (crand() < dt * 2.5) v.fx.frost(p.x + (crand() - 0.5) * p.radius * 1.4, p.surfaceY - 10);
  },
  breath: ({ f, dt }, v) => {
    if (crand() < dt * 3) v.fx.frost(f.x + (crand() - 0.5) * 120 * f.scale, f.y - 30);
  },
  draugrBurned: ({ f }, v) => {
    v.quip(f.x, Math.max(260, f.cy - 140), 'BURNED: IT STAYS DOWN!', '#ffb24a', 32);
    for (let i = 0; i < 5; i++) v.fx.burn(f.cx + (crand() - 0.5) * 80, f.cy + (crand() - 0.5) * 80);
  },
  draugrRose: ({ f }, v) => {
    f.setPhaseAura(0x7fe8ff);
    v.quip(f.x, Math.max(260, f.cy - 170), 'THE DEAD RISE!', '#7fe8ff', 40);
    v.sfx('sfx_draugrrise');
    v.fx.puff(f.x, f.y, 12);
    v.fx.ring(f.cx, f.cy, 0x7fe8ff, 1.2, 0.6);
  },
  sunUp: ({ s }, v) => {
    const g = v.sc.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const hint = v.sc.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const motes = v.sc.add.particles(0, 0, 'soft', {
      x: { min: -SUN_HALF * 0.8, max: SUN_HALF * 0.8 }, y: { min: 120, max: 860 }, lifespan: 2600, frequency: 90,
      speedY: { min: -12, max: 14 }, speedX: { min: -8, max: 8 }, scale: { min: 0.04, max: 0.1 },
      alpha: { values: [0, 0.8, 0] }, tint: [0xfff2b0, 0xffffff], blendMode: 'ADD',
    });
    v.underLayer.addAt([g, hint, motes], 0);
    suns.set(s, { g, hint, motes });
    v.quip(s.x, 200, 'THE SUN BREAKS THROUGH!', '#fff2b0', 34);
    v.sfx('sfx_sungap');
  },
  sunNext: ({ s }, v) => {
    if (s.next === null) return;
    v.quip(s.next, 230, 'THE CLOUDS PART…', '#fff2b0', 30);
    v.sfx('sfx_sungap', { volume: 0.6 });
  },
  sunDraw: ({ s, now, warn }) => {
    const pic = suns.get(s);
    if (!pic || !pic.g.active) return;
    drawBeam(pic.g, s.x, s.alpha, now);
    pic.motes.setPosition(s.x, 0);
    pic.hint.clear();
    if (s.next !== null && s.t > 0) {
      const k = 1 - s.t / warn;
      drawBeam(pic.hint, s.next, 0.25 + 0.35 * k * (0.7 + Math.sin(now * 14) * 0.3), now);
    }
  },
  sunGone: ({ s }, v) => {
    const pic = suns.get(s);
    suns.delete(s);
    if (!pic || !pic.g.active) return;
    const all = [pic.g, pic.hint, pic.motes];
    v.sc.tweens.add({ targets: all, alpha: 0, duration: 900, onComplete: () => all.forEach((o) => o.destroy()) });
  },
  stone: ({ f }) => f.tint(STONE_GREY),
  unstone: ({ f }, v) => {
    f.tint(null);
    v.quip(f.x, Math.max(260, f.cy - 150), 'IT SHAKES OFF THE STONE!', '#c9b47a', 30);
    v.fx.puff(f.cx, f.cy, 8);
  },
  turned: ({ f, first }, v) => {
    f.tint(STONE_GREY);
    const qy = Math.max(290, f.cy - 160);
    v.quip(f.x, qy, 'TURNED TO STONE!', '#fff2b0', 40);
    if (first) v.quip(f.x, qy + 76, 'SMASH IT: STONE TAKES DOUBLE DAMAGE!', '#ffd9a0', 30);
    v.sfx('sfx_trollstone');
    v.fx.ring(f.cx, f.cy, 0xfff2b0, 1.3, 0.7);
    v.fx.puff(f.cx, f.cy, 10);
    v.shake(160, 0.004);
  },
  sniff: ({ f }, v) => v.quip(f.x, Math.max(250, f.cy - 140), 'SNIFF SNIFF…', '#c9e08a', 30),
  valkyries: ({ f, side }, v) => {
    v.sfx('sfx_valkyrieswoop');
    v.quip(Phaser.Math.Clamp(f.x - side * 260, 260, 1660), 380, 'VALKYRIES!', '#fff6e2', 38);
  },
  diving: ({ f, dt }, v) => {
    if ((f.state === 'enter' || f.state === 'descend') && f.y > 0 && crand() < dt * 8) v.fx.propTrail(f.cx + (crand() - 0.5) * 80, f.cy - 30, 0xfff6e2, 0.4);
  },
  puff: ({ f, n }, v) => v.fx.puff(f.cx, f.cy, n),
  rage: ({ f }, v) => {
    v.sfx('sfx_berserkerrage');
    v.fx.ring(f.cx, f.cy, 0xff3a1a, 1.1, 0.6);
    v.shake(120, 0.003);
  },
  killFx: ({ f, kind }, v) => {
    if (kind === 'raven') for (let i = 0; i < 6; i++) v.fx.propTrail(f.cx + (crand() - 0.5) * 120, f.cy + (crand() - 0.5) * 80, 0x1a1a26, 0.5);
    else if (kind === 'dwarf') v.fx.ring(f.cx, f.cy + 40, 0xffb04a, 0.8, 0.5);
    else {
      v.fx.ring(f.cx, f.cy + 40, 0xff6a1a, 1.1, 0.5);
      v.shake(120, 0.003);
    }
  },
});
