// Experiment (roadmap item 5): the canvas patterns the profile found dear, timed alone on one backend. `benchCanvas`
// is self-contained (its source also runs on a Chrome page): it takes a canvas factory and returns ms per case. Each
// case ends on a 1-pixel read, so a backend that records and draws later is timed with its drawing done.
//
//   node scripts/prebuild-node/microbench.mjs napi|skia|chrome   (chrome: CI's CPU canvas, as PREBUILD_SWGL=1 starts it)
export function benchCanvas(make, reps = 3) {
  const now = () => performance.now();
  const W = 700;
  const H = 700;
  const mask = make(W, H);
  {
    const x = mask.getContext('2d');
    x.fillStyle = '#000';
    x.beginPath();
    x.ellipse(350, 360, 250, 300, 0.3, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.ellipse(300, 200, 120, 90, 0, 0, Math.PI * 2);
    x.fill();
  }
  const sync = (c) => c.getContext('2d').getImageData(0, 0, 1, 1);
  const cases = {
    // finish(): the outline grown by stamping the mask 48 times at sub-pixel offsets
    'stamp 48× subpx': () => {
      const c = make(W, H);
      const x = c.getContext('2d');
      for (const rr of [4.3, 2.4]) for (let i = 0; i < 24; i++) x.drawImage(mask, Math.cos((i / 24) * Math.PI * 2) * rr, Math.sin((i / 24) * Math.PI * 2) * rr);
      sync(c);
    },
    'stamp 48× whole px': () => {
      const c = make(W, H);
      const x = c.getContext('2d');
      for (const rr of [4.3, 2.4]) for (let i = 0; i < 24; i++) x.drawImage(mask, Math.round(Math.cos((i / 24) * Math.PI * 2) * rr), Math.round(Math.sin((i / 24) * Math.PI * 2) * rr));
      sync(c);
    },
    // edge(): a blurred shadow of a full-size canvas, then masked
    'edge (shadowBlur 14 + destination-in)': () => {
      const c = make(W, H);
      const x = c.getContext('2d');
      x.shadowColor = 'rgba(40,30,60,0.55)';
      x.shadowBlur = 14;
      x.shadowOffsetX = 5;
      x.shadowOffsetY = 7;
      x.drawImage(mask, 0, 0);
      x.shadowColor = 'transparent';
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(mask, 0, 0);
      sync(c);
    },
    'filter blur(6px) drawImage': () => {
      const c = make(W, H);
      const x = c.getContext('2d');
      x.filter = 'blur(6px)';
      x.drawImage(mask, 0, 0);
      sync(c);
    },
    '300 bezier fills': () => {
      const c = make(W, H);
      const x = c.getContext('2d');
      for (let i = 0; i < 300; i++) {
        x.fillStyle = `hsl(${i},60%,50%)`;
        x.beginPath();
        x.moveTo(100 + i, 100);
        x.bezierCurveTo(300, 50 + i, 500, 600 - i, 120 + i, 640);
        x.quadraticCurveTo(50, 400, 100 + i, 100);
        x.fill();
      }
      sync(c);
    },
    'getImageData 700² + scan': () => {
      const d = mask.getContext('2d').getImageData(0, 0, W, H).data;
      let n = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) n++;
      return n;
    },
    'drawImage 4 small sprites ×2000': () => {
      const c = make(W, H);
      const x = c.getContext('2d');
      for (let i = 0; i < 2000; i++) x.drawImage(mask, (i * 37) % 600, (i * 53) % 600, 64, 64, (i * 13) % 600, (i * 7) % 600, 64, 64);
      sync(c);
    },
  };
  const out = {};
  for (const [k, f] of Object.entries(cases)) {
    f();
    const ts = [];
    for (let r = 0; r < reps; r++) {
      const t = now();
      f();
      ts.push(now() - t);
    }
    out[k] = +Math.min(...ts).toFixed(2);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { createRequire } = await import('node:module');
  const require = createRequire(new URL('../../package.json', import.meta.url).pathname);
  const which = process.argv[2] ?? 'napi';
  let make;
  if (which === 'chrome') {
    process.env.PREBUILD_SWGL = '1';
    const { startChrome } = await import('../prebuild/harness.mjs');
    const browser = await startChrome();
    try {
      const tab = await browser.open();
      await tab.go('about:blank');
      await new Promise((r) => setTimeout(r, 500));
      const r = await tab.eval(`return (${benchCanvas.toString()})((w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }))`);
      console.log(JSON.stringify({ chrome: r }));
    } finally {
      await browser.close();
    }
    process.exit(0);
  }
  if (which === 'napi') {
    const n = require('@napi-rs/canvas');
    make = (w, h) => n.createCanvas(w, h);
  } else {
    const s = require('skia-canvas');
    make = (w, h) => {
      const c = new s.Canvas(w, h);
      c.gpu = false;
      return c;
    };
  }
  console.log(JSON.stringify({ [which]: benchCanvas(make) }));
}
