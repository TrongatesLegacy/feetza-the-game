// The Node painter's blurs, bounded. @napi-rs/canvas draws a shape with a `filter: blur()`, or with a
// shadow and a pattern fill, or an image with a shadow, through a layer the size of the whole canvas and blurs all of
// it: about 40 ms a call on a 1920×1080 backdrop however small the shape (Chrome about 10, skia-canvas a fraction of
// one). The backdrops make hundreds of such calls (rooftop: 142 blurred fills and 300-odd shadowed pattern fills).
// Here each such call is clipped to what it can touch: the shape's (or image's) device box grown by the blur's reach
// and the shadow's offset, on whole pixels, so Skia's layer is only that big. Nothing outside the box could change
// (a Gaussian's reach is finite, and the compositing modes taken leave the canvas as it is where the source is
// clear), so the pixels are the same; the check is compare.mjs between a run with and without (PREBUILD_NODE_BOUND=0).
//
// The current path's box is kept in JS as it is built (in user space, mapped to the device when the transform
// changes and at the draw), so it costs a native call only at a blurred draw.

/** Modes where a clear source leaves the canvas as it is: clipping such a draw to where its source is drawn is exact. */
const SAFE = new Set(['source-over', 'source-atop', 'destination-over', 'destination-out', 'lighter', 'xor', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity']);
const DEBUG = process.env.PREBUILD_NODE_BOUND_DEBUG === '1';
const BLUR_ONLY = /^\s*(blur\(\s*[\d.]+(px)?\s*\)\s*)+$/;

/** Installs the bounds on the context prototype `P`; returns `reset(ctx)`, for when a context's state goes back to a
 *  fresh one's outside its own calls (its canvas resized: the shim's width and height setters). */
export function installBoundedBlur(P, Path2D, stats) {
  const nat = {};
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    if (typeof d.value === 'function') nat[k] = d.value;
  }
  const G = Object.fromEntries(['shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY', 'filter', 'globalCompositeOperation', 'lineWidth', 'lineCap', 'miterLimit', 'canvas'].map((k) => [k, Object.getOwnPropertyDescriptor(P, k).get]));
  // per context: [ux0, uy0, ux1, uy1] user-space box of the path since the last transform change, [dx0…] device box
  // of the parts before it; NaN-free Infinity boxes when empty; `bad` when a piece's box isn't known (arcTo)
  const S = Symbol('pathBox');
  // (and the path's own calls, by transform: segs [{ m, ops }] before the last change, ops since; for the mask's clamp)
  const st = (c) => (c[S] ??= { u: [Infinity, Infinity, -Infinity, -Infinity], d: [Infinity, Infinity, -Infinity, -Infinity], bad: false, ops: [], segs: [] });
  const pt = (c, x, y) => {
    const u = st(c).u;
    if (x < u[0]) u[0] = x;
    if (y < u[1]) u[1] = y;
    if (x > u[2]) u[2] = x;
    if (y > u[3]) u[3] = y;
  };
  const mapBox = (m, b, into) => {
    if (b[0] > b[2]) return;
    for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) {
      const X = m.a * x + m.c * y + m.e;
      const Y = m.b * x + m.d * y + m.f;
      if (X < into[0]) into[0] = X;
      if (Y < into[1]) into[1] = Y;
      if (X > into[2]) into[2] = X;
      if (Y > into[3]) into[3] = Y;
    }
  };
  /** Before the transform changes: the path so far, to the device. */
  const settle = (c) => {
    const s = c[S];
    if (!s || (s.u[0] > s.u[2] && !s.ops.length)) return;
    const m = nat.getTransform.call(c);
    mapBox(m, s.u, s.d);
    s.u = [Infinity, Infinity, -Infinity, -Infinity];
    if (s.ops.length) s.segs.push({ m, ops: s.ops });
    s.ops = [];
  };
  const wrap = (k, f) => {
    if (nat[k]) P[k] = f;
  };
  // the clip's device box, kept with save and restore (a draw can't touch outside it either)
  const C = Symbol('clipBox');
  const K = Symbol('clipStack');
  wrap('save', function () {
    (this[K] ??= []).push(this[C]);
    return nat.save.call(this);
  });
  for (const k of ['restore', 'reset'])
    wrap(k, function () {
      settle(this);
      if (k === 'reset') {
        this[K] = [];
        this[C] = undefined;
      } else if (this[K]?.length) this[C] = this[K].pop();
      return nat[k].call(this);
    });
  wrap('clip', function (...a) {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const m = nat.getTransform.call(this);
    let known = true;
    if (a[0] instanceof Path2D) mapBox(m, a[0].getBounds(), box);
    else {
      const s = this[S];
      if (!s || s.bad) known = false;
      else {
        box.splice(0, 4, ...s.d);
        mapBox(m, s.u, box);
      }
    }
    if (known) {
      const c = this[C];
      this[C] = c ? [Math.max(c[0], box[0]), Math.max(c[1], box[1]), Math.min(c[2], box[2]), Math.min(c[3], box[3])] : box;
    }
    return nat.clip.apply(this, a);
  });
  for (const k of ['setTransform', 'transform', 'translate', 'scale', 'rotate', 'resetTransform'])
    wrap(k, function (...a) {
      settle(this);
      return nat[k].apply(this, a);
    });
  wrap('beginPath', function () {
    this[S] = undefined;
    return nat.beginPath.call(this);
  });
  wrap('moveTo', function (x, y) {
    pt(this, x, y);
    this[S].ops.push(['moveTo', [x, y]]);
    return nat.moveTo.call(this, x, y);
  });
  wrap('lineTo', function (x, y) {
    pt(this, x, y);
    this[S].ops.push(['lineTo', [x, y]]);
    return nat.lineTo.call(this, x, y);
  });
  wrap('quadraticCurveTo', function (a, b, x, y) {
    pt(this, a, b);
    this[S].ops.push(['quadraticCurveTo', [a, b, x, y]]);
    pt(this, x, y);
    return nat.quadraticCurveTo.call(this, a, b, x, y);
  });
  wrap('bezierCurveTo', function (a, b, c, d, x, y) {
    pt(this, a, b);
    this[S].ops.push(['bezierCurveTo', [a, b, c, d, x, y]]);
    pt(this, c, d);
    pt(this, x, y);
    return nat.bezierCurveTo.call(this, a, b, c, d, x, y);
  });
  wrap('arc', function (x, y, r, ...a) {
    pt(this, x - r, y - r);
    this[S].ops.push(['arc', [x, y, r, ...a]]);
    pt(this, x + r, y + r);
    return nat.arc.call(this, x, y, r, ...a);
  });
  wrap('ellipse', function (x, y, rx, ry, ...a) {
    const r = Math.max(Math.abs(rx), Math.abs(ry));
    pt(this, x - r, y - r);
    this[S].ops.push(['ellipse', [x, y, rx, ry, ...a]]);
    pt(this, x + r, y + r);
    return nat.ellipse.call(this, x, y, rx, ry, ...a);
  });
  for (const k of ['rect', 'roundRect'])
    wrap(k, function (x, y, w, h, ...a) {
      pt(this, x, y);
      this[S].ops.push([k, [x, y, w, h, ...a]]);
      pt(this, x + w, y + h);
      return nat[k].call(this, x, y, w, h, ...a);
    });
  wrap('closePath', function () {
    this[S]?.ops.push(['closePath', []]);
    return nat.closePath.call(this);
  });
  wrap('arcTo', function (...a) {
    st(this).bad = true;
    return nat.arcTo.apply(this, a);
  });

  /** The device box a blurred draw can touch, on whole pixels inside the canvas; null to draw it as it is. */
  const reach = (c, box, m, grow) => {
    const no = (why) => ((stats[why] = (stats[why] ?? 0) + 1), null);
    const comp = G.globalCompositeOperation.call(c);
    if (!SAFE.has(comp)) return no(`skip: ${comp}`);
    const f = G.filter.call(c);
    const filtered = !!f && f !== 'none';
    if (filtered && !BLUR_ONLY.test(f)) return no(`skip: filter ${f}`);
    const blur = G.shadowBlur.call(c);
    const ox = G.shadowOffsetX.call(c);
    const oy = G.shadowOffsetY.call(c);
    const shadow = (blur > 0 || ox || oy) && !/^(transparent|rgba\([^)]*,\s*0(\.0+)?\))$/.test(G.shadowColor.call(c));
    if (!shadow && !filtered) return no('skip: clear shadow');
    if (!box || box[0] > box[2]) return no('skip: no box');
    const sc = Math.max(1, Math.hypot(m.a, m.b), Math.hypot(m.c, m.d));
    let [x0, y0, x1, y1] = [box[0] - grow * sc, box[1] - grow * sc, box[2] + grow * sc, box[3] + grow * sc];
    // a filter's blur (in user units, maybe scaled by the transform): 4σ each
    if (filtered) {
      const r = [...f.matchAll(/blur\(\s*([\d.]+)/g)].reduce((s, q) => s + Number(q[1]), 0) * 4 * sc + 2;
      [x0, y0, x1, y1] = [x0 - r, y0 - r, x1 + r, y1 + r];
    }
    // the shadow: the shape moved by its offset (device units), blurred by σ = blur / 2 (4σ = 2 × blur)
    if (shadow) {
      const r = 2 * blur + 2;
      x0 = Math.min(x0, x0 + ox - r);
      y0 = Math.min(y0, y0 + oy - r);
      x1 = Math.max(x1, x1 + ox + r);
      y1 = Math.max(y1, y1 + oy + r);
    }
    const cl = c[C];
    if (cl) [x0, y0, x1, y1] = [Math.max(x0, cl[0]), Math.max(y0, cl[1]), Math.min(x1, cl[2]), Math.min(y1, cl[3])];
    const cv = G.canvas.call(c);
    const W = cv.width;
    const H = cv.height;
    x0 = Math.max(0, Math.floor(x0) - 1);
    y0 = Math.max(0, Math.floor(y0) - 1);
    x1 = Math.min(W, Math.ceil(x1) + 1);
    y1 = Math.min(H, Math.ceil(y1) + 1);
    if (x1 <= x0 || y1 <= y0) return no('skip: off the canvas');
    // (no gain when it's most of the canvas)
    if ((x1 - x0) * (y1 - y0) > 0.6 * W * H) return no('skip: most of the canvas');
    // (how far outside the box the mask still counts: the shadow's offset and reach, the filter's reach)
    const pad = Math.ceil((shadow ? Math.abs(ox) + Math.abs(oy) + 2 * blur : 0) + (filtered ? [...f.matchAll(/blur\(\s*([\d.]+)/g)].reduce((s, q) => s + Number(q[1]), 0) * 4 * sc : 0) + 8);
    return Object.assign([x0, y0, x1 - x0, y1 - y0], { pad });
  };
  const bounded = (c, r, m, draw) => {
    if (!r) return draw();
    stats.bounded = (stats.bounded ?? 0) + 1;
    nat.save.call(c);
    try {
      nat.setTransform.call(c, 1, 0, 0, 1, 0, 0);
      const p = new Path2D();
      p.rect(r[0], r[1], r[2], r[3]);
      nat.clip.call(c, p);
      nat.setTransform.call(c, m);
      return draw();
    } finally {
      nat.restore.call(c);
    }
  };
  /**
   * The inner-shadow idiom (src/art/scene/light.ts lobe, kit.ts innerEdge): clip to a shape, then fill the shape with
   * a rect thousands of units round it, even-odd, with a shadow. napi blurs the mask of the whole path (6000 units
   * square: 200 ms a call), not just where the clip lets it show. A rect of the path that holds all of the drawn box
   * grown by the mask's reach is cut down to that (whole pixels, same direction): inside it the mask is the same, so
   * is every pixel the draw can change. The painter's own path is put back after.
   */
  const clamped = (c, s, m, r, draw) => {
    const need = [r[0] - r.pad, r[1] - r.pad, r[0] + r[2] + r.pad, r[1] + r[3] + r.pad];
    const segs = [...s.segs, { m, ops: s.ops }];
    let hit = false;
    const out = segs.map((g) => ({
      m: g.m,
      ops: g.ops.map((op) => {
        if (op[0] !== 'rect' || g.m.b || g.m.c) return op;
        const [x, y, w, h] = op[1];
        const X0 = g.m.a * x + g.m.e;
        const Y0 = g.m.d * y + g.m.f;
        const X1 = g.m.a * (x + w) + g.m.e;
        const Y1 = g.m.d * (y + h) + g.m.f;
        if (!(Math.min(X0, X1) < need[0] && Math.max(X0, X1) > need[2] && Math.min(Y0, Y1) < need[1] && Math.max(Y0, Y1) > need[3])) return op;
        hit = true;
        const cx = (v) => Math.min(need[2], Math.max(need[0], v));
        const cy = (v) => Math.min(need[3], Math.max(need[1], v));
        const [a0, b0, a1, b1] = [(cx(X0) - g.m.e) / g.m.a, (cy(Y0) - g.m.f) / g.m.d, (cx(X1) - g.m.e) / g.m.a, (cy(Y1) - g.m.f) / g.m.d];
        return ['rect', [a0, b0, a1 - a0, b1 - b0]];
      }),
    }));
    if (!hit) return draw;
    const replay = (list) => {
      nat.beginPath.call(c);
      for (const g of list) {
        nat.setTransform.call(c, g.m);
        for (const [k, a] of g.ops) nat[k].apply(c, a);
      }
      nat.setTransform.call(c, m);
    };
    return () => {
      stats.clamped = (stats.clamped ?? 0) + 1;
      replay(out);
      try {
        return draw();
      } finally {
        // (the painter's path, as it was; the clip and transform come back with bounded's restore)
        replay(segs);
      }
    };
  };
  const pathDraw = (k, stroke) =>
    wrap(k, function (...a) {
      const s = this[S];
      // (cheap test first: only blurred draws pay for the box)
      const f = G.filter.call(this);
      if ((!f || f === 'none') && !(G.shadowBlur.call(this) > 0 || G.shadowOffsetX.call(this) || G.shadowOffsetY.call(this))) return nat[k].apply(this, a);
      const m = nat.getTransform.call(this);
      let box;
      if (a[0] instanceof Path2D) {
        box = [Infinity, Infinity, -Infinity, -Infinity];
        const b = a[0].getBounds();
        mapBox(m, b, box);
      } else {
        if (!s || s.bad) return (stats['skip: path box unknown'] = (stats['skip: path box unknown'] ?? 0) + 1), nat[k].apply(this, a);
        box = [...s.d];
        mapBox(m, s.u, box);
      }
      // (a stroke's reach past its path: half its width out at a side, as far as the miter limit at a corner, and
      // half its width both ways at a square cap's corner, √2 × half on a diagonal end)
      const grow = stroke ? (G.lineWidth.call(this) / 2) * Math.max(1, G.miterLimit.call(this), G.lineCap.call(this) === 'square' ? Math.SQRT2 : 1) + 1 : 1;
      const r = reach(this, box, m, grow);
      const draw = r && !(a[0] instanceof Path2D) ? clamped(this, s, m, r, () => nat[k].apply(this, a)) : () => nat[k].apply(this, a);
      if (!DEBUG) return bounded(this, r, m, draw);
      const t = performance.now();
      const out = bounded(this, r, m, draw);
      this.getImageData(0, 0, 1, 1);
      const ms = performance.now() - t;
      if (ms > 20) console.log(`[bound] ${k} ${ms.toFixed(0)} ms box ${box.map((v) => Math.round(v))} reach ${r} clip ${this[C]?.map((v) => Math.round(v))} blur ${G.shadowBlur.call(this)} off ${G.shadowOffsetX.call(this)},${G.shadowOffsetY.call(this)} fill ${String(this.fillStyle).slice(0, 30)} comp ${G.globalCompositeOperation.call(this)} filter ${G.filter.call(this)} arg ${a[0] instanceof Path2D ? 'Path2D' : a[0]}`);
      return out;
    });
  pathDraw('fill', false);
  pathDraw('stroke', true);
  wrap('drawImage', function (...a) {
    const f = G.filter.call(this);
    if ((!f || f === 'none') && !(G.shadowBlur.call(this) > 0 || G.shadowOffsetX.call(this) || G.shadowOffsetY.call(this))) return nat.drawImage.apply(this, a);
    const im = a[0];
    const [x, y, w, h] = a.length >= 9 ? [a[5], a[6], a[7], a[8]] : a.length >= 5 ? [a[1], a[2], a[3], a[4]] : [a[1], a[2], im.width, im.height];
    const m = nat.getTransform.call(this);
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    mapBox(m, [Math.min(x, x + w), Math.min(y, y + h), Math.max(x, x + w), Math.max(y, y + h)], box);
    return bounded(this, reach(this, box, m, 1), m, () => nat.drawImage.apply(this, a));
  });
  // (a resized canvas's context is a fresh one: no clip, no saved states, no path, as napi's own state is then)
  return (c) => {
    c[S] = undefined;
    c[C] = undefined;
    c[K] = [];
  };
}
