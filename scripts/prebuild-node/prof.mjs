// Experiment (roadmap item 5): per-call timing of the 2D canvas, the same in Node (the shim's backend) and in Chrome
// (its source is evaluated on the prebuild page). Every method of the context and Path2D prototypes is wrapped and
// timed; a drawing call is keyed by the state that makes it dear: s (a shadow: shadowBlur > 0 or an offset, with a
// colour that shows), f (a filter other than none), c (a compositing mode other than source-over), and for
// drawImage whether its source is a canvas (cv) or an image/bitmap (im). Pixel counts are the destination's area.
// Chrome's CPU canvas records and draws later, so its times land on the calls that flush (getImageData, drawImage of
// a canvas, toBlob); Node's backends draw as they are called. `ablate` turns a feature off, for timing only (a
// profile run's paints are thrown away): 'shadow' (shadowBlur kept 0 and offsets 0), 'filter' (kept 'none').
// `eager`: a one-pixel read after every drawing call, so each call's raster is timed on itself (on both backends).
// `detail`: a blurred call's key also names its blur, its canvas's size and the transform's scale.
//
//   import { installCanvasProf } from './prof.mjs';  const prof = installCanvasProf([CtxProto, Path2DProto], { ablate });
//   …paint…  prof.report()  →  [{ key, ms, n, px }] sorted by ms

export function installCanvasProf(protos, opts = {}) {
  const now = () => performance.now();
  const acc = new Map();
  const ablate = new Set(String(opts.ablate ?? '').split(',').filter(Boolean));
  const add = (k, ms, px) => {
    let a = acc.get(k);
    if (!a) acc.set(k, (a = { key: k, ms: 0, n: 0, px: 0 }));
    a.ms += ms;
    a.n++;
    a.px += px;
  };
  const DRAW = new Set(['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage', 'clearRect', 'putImageData']);
  const visible = (c) => typeof c === 'string' && !/^(transparent|rgba\([^)]*,\s*0(\.0+)?\)|#[0-9a-f]{6}00|#[0-9a-f]{3}0)$/i.test(c.trim());
  const isCanvas = (s) => s && typeof s.getContext === 'function';
  for (const P of protos) {
    if (!P) continue;
    const label = 'drawImage' in P ? '' : 'Path.';
    const gid = P.getImageData;
    for (const name of Object.getOwnPropertyNames(P)) {
      if (name === 'constructor') continue;
      const d = Object.getOwnPropertyDescriptor(P, name);
      if (ablate.has('shadow') && ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY'].includes(name) && d.set) {
        Object.defineProperty(P, name, { ...d, set(v) { d.set.call(this, 0); void v; } });
        continue;
      }
      if (ablate.has('filter') && name === 'filter' && d.set) {
        Object.defineProperty(P, name, { ...d, set(v) { d.set.call(this, 'none'); void v; } });
        continue;
      }
      if (typeof d.value !== 'function') continue;
      const fn = d.value;
      const draw = !label && DRAW.has(name);
      P[name] = function (...a) {
        let k = label + name;
        let px = 0;
        if (draw) {
          let fl = '';
          if (name !== 'clearRect' && name !== 'putImageData') {
            if ((this.shadowBlur > 0 || this.shadowOffsetX || this.shadowOffsetY) && visible(this.shadowColor)) fl += 's';
            const f = this.filter;
            if (f && f !== 'none') fl += 'f';
            if (this.globalCompositeOperation !== 'source-over') fl += 'c';
          }
          if (name === 'drawImage') {
            fl += isCanvas(a[0]) ? ' cv' : ' im';
            const [w, h] = a.length >= 9 ? [a[7], a[8]] : a.length >= 5 ? [a[3], a[4]] : [a[0].width, a[0].height];
            px = Math.abs(w * h) || 0;
          } else if (name === 'fillRect' || name === 'strokeRect' || name === 'clearRect') px = Math.abs(a[2] * a[3]) || 0;
          if (fl) k += `[${fl.trim()}]`;
          // (detail: a shadow's or filter's blur, the target's size and the transform's scale)
          if (opts.detail && name === 'drawImage' && !/[sf]/.test(fl)) {
            // (a blit: whole-pixel copy, a sub-pixel move, or scaled; and the source's size)
            const m = this.getTransform();
            const [sw, sh] = a.length >= 9 ? [a[3], a[4]] : [a[0].width, a[0].height];
            const [dx, dy, dw, dh] = a.length >= 9 ? [a[5], a[6], a[7], a[8]] : a.length >= 5 ? [a[1], a[2], a[3], a[4]] : [a[1], a[2], sw, sh];
            const sx = (m.a * dw) / sw;
            const sy = (m.d * dh) / sh;
            const rot = m.b || m.c;
            const X = m.a * dx + m.c * dy + m.e;
            const Y = m.b * dx + m.d * dy + m.f;
            const kind = rot ? 'rotated' : Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6 ? (sx < 1 ? 'down' : 'up') : Math.abs(X - Math.round(X)) > 1e-6 || Math.abs(Y - Math.round(Y)) > 1e-6 ? 'subpx' : 'whole';
            k += ` ${kind}${this.imageSmoothingEnabled ? '' : ' nosmooth'} src ${a[0].width * a[0].height > 250000 ? 'big' : a[0].width * a[0].height > 16384 ? 'mid' : 'small'}`;
          }
          if (opts.detail && /[sf]/.test(fl)) {
            const m = this.getTransform();
            k += ` ${fl.includes('s') ? `blur ${this.shadowBlur}` : this.filter} on ${this.canvas.width}×${this.canvas.height} ×${Math.hypot(m.a, m.b).toFixed(2)}`;
          }
        } else if (name === 'getImageData') px = Math.abs(a[2] * a[3]) || 0;
        const t = now();
        try {
          return fn.apply(this, a);
        } finally {
          // (eager: the draw rastered at once, a one-pixel read after it, so its time is its own on either backend)
          if (opts.eager && draw && gid) gid.call(this, 0, 0, 1, 1);
          add(k, now() - t, px);
        }
      };
    }
  }
  return {
    /** Time a call outside the prototypes (an encode, a canvas made) under a key of its own. */
    time(k, ms, px = 0) {
      add(k, ms, px);
    },
    report() {
      return [...acc.values()].map((a) => ({ ...a, ms: +a.ms.toFixed(2) })).sort((x, y) => y.ms - x.ms);
    },
  };
}
