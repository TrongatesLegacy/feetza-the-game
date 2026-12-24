// The effects' shared pieces: the particle atlas (one texture, so every emitter batches), smooth 1D noise and a
// damped spring. Used by the feet's live kit (liveKit.ts, which re-exports them) and the backdrops' animation kit
// (sceneAnim.ts) and the peel gems. Kept apart from liveKit: every art unit loads the title room's backdrop, whose
// frame sheets use these, and importing them from liveKit made every packed unit depend on the feet's live kit
// (scripts/prebuild/test-deps.mjs).

import type Phaser from 'phaser';
import { makeCanvas } from '../art/util';

/** Effect particle textures: one atlas so every emitter batches. */
const FX_KEY = 'livekit_fx';
export const FX_R = 32;
export type FxFrame = 'puff' | 'soft' | 'spark' | 'ember' | 'drop' | 'bubble' | 'mote' | 'flake';

export const FX_FRAMES: FxFrame[] = ['puff', 'soft', 'spark', 'ember', 'drop', 'bubble', 'mote', 'flake'];
let fxCanvas: HTMLCanvasElement | null = null;

/** The effect particles' frames side by side (FX_R × 2 square each, white, to be tinted), drawn once. */
export function fxAtlasCanvas(): HTMLCanvasElement {
  if (fxCanvas) return fxCanvas;
  const names = FX_FRAMES;
  const S = FX_R * 2;
  const [c, x] = makeCanvas(S * names.length, S);
  names.forEach((n, i) => {
    x.save();
    x.translate(i * S + FX_R, FX_R);
    const rg = (stops: [number, string][], r = FX_R) => {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [o, col] of stops) g.addColorStop(o, col);
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, r, 0, Math.PI * 2);
      x.fill();
    };
    switch (n) {
      case 'puff':
        // a soft puff with a faint lighter rim, so dark smoke still reads against a dark backdrop
        rg([[0, 'rgba(255,255,255,.95)'], [0.55, 'rgba(255,255,255,.6)'], [0.8, 'rgba(255,255,255,.28)'], [1, 'rgba(255,255,255,0)']]);
        break;
      case 'soft':
        rg([[0, 'rgba(255,255,255,.8)'], [0.4, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]);
        break;
      case 'spark': {
        x.fillStyle = '#ffffff';
        x.beginPath();
        x.ellipse(0, 0, FX_R * 0.95, FX_R * 0.12, 0, 0, Math.PI * 2);
        x.fill();
        rg([[0, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']], FX_R * 0.45);
        break;
      }
      case 'ember':
        rg([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.95)'], [0.4, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']]);
        break;
      case 'drop':
        x.fillStyle = '#ffffff';
        x.beginPath();
        x.moveTo(0, -FX_R * 0.8);
        x.quadraticCurveTo(FX_R * 0.55, FX_R * 0.1, 0, FX_R * 0.6);
        x.quadraticCurveTo(-FX_R * 0.55, FX_R * 0.1, 0, -FX_R * 0.8);
        x.fill();
        break;
      case 'bubble':
        x.strokeStyle = 'rgba(255,255,255,.9)';
        x.lineWidth = 3;
        x.beginPath();
        x.arc(0, 0, FX_R * 0.8, 0, Math.PI * 2);
        x.stroke();
        x.fillStyle = 'rgba(255,255,255,.18)';
        x.fill();
        x.fillStyle = 'rgba(255,255,255,.95)';
        x.beginPath();
        x.ellipse(-FX_R * 0.3, -FX_R * 0.35, FX_R * 0.18, FX_R * 0.1, -0.6, 0, Math.PI * 2);
        x.fill();
        break;
      case 'mote':
        rg([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']], FX_R * 0.35);
        break;
      case 'flake':
        x.fillStyle = '#ffffff';
        x.beginPath();
        x.moveTo(-FX_R * 0.5, -FX_R * 0.2);
        x.lineTo(FX_R * 0.4, -FX_R * 0.35);
        x.lineTo(FX_R * 0.55, FX_R * 0.25);
        x.lineTo(-FX_R * 0.3, FX_R * 0.4);
        x.closePath();
        x.fill();
        break;
    }
    x.restore();
  });
  fxCanvas = c;
  return c;
}

/** The effect particles' atlas as a texture (one, so every emitter batches). */
export function fxAtlas(sc: Phaser.Scene): string {
  if (sc.textures.exists(FX_KEY)) return FX_KEY;
  const S = FX_R * 2;
  // (a copy: a texture's canvas belongs to its game)
  const src = fxAtlasCanvas();
  const [c, x] = makeCanvas(src.width, src.height);
  x.drawImage(src, 0, 0);
  const tex = sc.textures.addCanvas(FX_KEY, c)!;
  FX_FRAMES.forEach((n, i) => tex.add(n, 0, i * S, 0, S, S));
  return FX_KEY;
}

/** 1D value noise in −1…1 (smooth). */
export function noise1(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => {
    let v = (n << 13) ^ n;
    v = (v * (v * v * 15731 + 789221) + 1376312589) & 0x7fffffff;
    return 1 - v / 1073741824;
  };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

/** A damped spring towards a target. */
export class Spring {
  v = 0;
  constructor(public x: number, private k: number, private c: number) {}
  step(target: number, dt: number): number {
    // semi-implicit Euler, sub-stepped so stiff springs stay stable on slow frames
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-(this.x - target) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
