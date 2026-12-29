#!/usr/bin/env node
// One screenshot command: a page of the game at desktop and phone size, with the layout and contrast audits.
//
//   npm run shot -- "/?dev&show=welcome" --name welcome
//   npm run shot -- "/?dev" --name shop --js "await F.boot(); F.startGame({ wave: 12, coins: 500, intros: false, seed: 1 }); await new Promise((r) => setTimeout(r, 2500))"
//   npm run shot -- "/?dev" --name menu --keep        (leave Vite and Chrome up for the next shot: it reuses them)
//   npm run shot -- --stop                            (shut down the ones a --keep left up)
//
// It saves <name>-desk.png (1600×900) and <name>-phone.png (390×844 CSS px at 2× pixels, a mobile viewport with touch) in --out
// (.cache/shots/ by default, git-ignored; --phone 844x390 for the phone held sideways, as the game asks; --desk 1600x1300 for
// a taller desktop page, a sheet of cards at their real size; --only desk or --only phone for one of them; --dpr 2 for the desktop shot at 2× pixels, to check fine edges) and prints F.layout() and F.contrast() for each. Screenshots shown to Tron
// get a new name every time (the thread caches images by name).
//
// The page loads once a size (the game lays out for the viewport it starts in); --js runs in it first (async; F.* is
// there with ?dev), then --wait ms (700) before the shot. Without --js it waits --settle ms (2500) for the page.
//
// It starts its own Vite (a port in 5600-5700, its own dependency cache in .cache/shot/vite, so it never shares one
// with another checkout's) and one headless Chrome (muted, a throwaway profile, a CDP port in 9400-9800, never 9444),
// or reuses the pair a --keep left up (.cache/shot/state.json), and shuts both down at the end unless --keep. Built on
// scripts/dom-shots.mjs's approach (a CDP page, Emulation.setDeviceMetricsOverride, Page.captureScreenshot).

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as netServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const STATE = join(ROOT, '.cache/shot/state.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The Vite and Chrome this shot started (for SIGINT). */
let pair = null;


/** A port range from the environment (FEETZA_VITE_PORTS=5800-5899, FEETZA_CDP_PORTS=9850-9950: two checkouts at once
 * keep apart), else the machine's default. */
const envRange = (k, lo, hi) => {
  const v = process.env[k];
  if (!v) return [lo, hi];
  const m = /^(\d+)-(\d+)$/.exec(v);
  if (m && Number(m[1]) <= Number(m[2])) return [Number(m[1]), Number(m[2])];
  console.warn(`${k}=${v} isn't a range lo-hi: using ${lo}-${hi}`);
  return [lo, hi];
};
/** A free port in [lo, hi], never one in `skip`. */
async function freePort(lo, hi, skip = []) {
  const tryPort = (port) =>
    new Promise((res) => {
      const s = netServer();
      s.once('error', () => res(null));
      s.listen(port, '127.0.0.1', () => s.close(() => res(port)));
    });
  const n = hi - lo + 1;
  const from = Math.floor(Math.random() * n);
  for (let i = 0; i < n; i++) {
    const p = lo + ((from + i) % n);
    if (!skip.includes(p) && (await tryPort(p))) return p;
  }
  throw new Error(`no free port in ${lo}-${hi}`);
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const up = async (u) => {
  try {
    return (await fetch(u, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
};

/** The pair a --keep left up, if both still answer. */
async function kept() {
  if (!existsSync(STATE)) return null;
  const s = JSON.parse(readFileSync(STATE, 'utf8'));
  if (alive(s.vitePid) && alive(s.chromePid) && (await up(s.url)) && (await up(`http://127.0.0.1:${s.cdpPort}/json/version`))) return s;
  stop(s);
  return null;
}

/** Shut a pair down (and forget it). */
function stop(s) {
  // (never pid 0: that would be this process's whole group)
  for (const pid of [s.vitePid, s.chromePid].filter((x) => x > 0))
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      /* gone */
    }
  if (s.profileDir) setTimeout(() => rmSync(s.profileDir, { recursive: true, force: true }), 500);
  rmSync(STATE, { force: true });
}

/** Start Vite and Chrome, detached (so a --keep outlives this process). */
async function start() {
  mkdirSync(join(ROOT, '.cache/shot'), { recursive: true });
  const port = await freePort(...envRange('FEETZA_VITE_PORTS', 5600, 5700));
  const vite = spawn(process.execPath, [join(ROOT, 'scripts/shot.mjs'), '--serve', String(port)], { cwd: ROOT, detached: true, stdio: 'ignore' });
  vite.unref();
  const cdpPort = await freePort(...envRange('FEETZA_CDP_PORTS', 9400, 9800), [9444]);
  const profileDir = mkdtempSync(join(tmpdir(), 'feetza-shot-'));
  const chromeBin = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const chrome = spawn(chromeBin, ['--headless=new', '--mute-audio', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { detached: true, stdio: 'ignore' });
  chrome.unref();
  const s = { vitePid: vite.pid, chromePid: chrome.pid, url: `http://127.0.0.1:${port}/`, cdpPort, profileDir };
  pair = s;
  // (Chrome missing: stop the Vite already up)
  const noChrome = new Promise((r) => chrome.once('error', (e) => r(e)));
  noChrome.then((e) => {
    stop({ ...s, chromePid: 0 });
    console.error(`Chrome didn't start (${e.message}): set CHROME to its binary.`);
    process.exit(1);
  });
  for (let i = 0; i < 300 && !((await up(s.url)) && (await up(`http://127.0.0.1:${cdpPort}/json/version`))); i++) await sleep(100);
  if (!(await up(s.url))) {
    stop(s);
    throw new Error('Vite did not start');
  }
  return s;
}

/** A CDP page: send(method, params), evaluate(js) (async code; its value), close(). */
async function page(cdpPort) {
  const tab = await (await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    }
  };
  await new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) =>
    new Promise((r) => {
      const i = ++id;
      pending.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (js, timeout = 120_000) => {
    const r = await send('Runtime.evaluate', { expression: `(async()=>{${js}})()`, awaitPromise: true, returnByValue: true, timeout });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  const close = async () => {
    ws.close();
    await fetch(`http://127.0.0.1:${cdpPort}/json/close/${tab.id}`).catch(() => {});
  };
  return { send, evaluate, close };
}

async function shoot() {
  if (argv.includes('--stop')) {
    const s = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : null;
    if (s) stop(s);
    console.log(s ? 'Stopped the kept Vite and Chrome.' : 'Nothing kept up.');
    return;
  }
  const path = argv[0] && !argv[0].startsWith('--') ? argv[0] : null;
  const name = arg('--name');
  if (!path || !name) {
    console.error('npm run shot -- "<path and query, e.g. /?dev>" --name x [--js "<code>"] [--wait ms] [--settle ms] [--phone WxH] [--desk WxH] [--only desk|phone] [--out dir] [--keep] | --stop');
    process.exit(1);
  }
  const js = arg('--js', '');
  const wait = Number(arg('--wait', 700));
  const settle = Number(arg('--settle', 2500));
  const outDir = resolve(arg('--out', join(ROOT, '.cache/shots')));
  const keep = argv.includes('--keep');
  mkdirSync(outDir, { recursive: true });
  const t0 = Date.now();
  let s = await kept();
  const reused = !!s;
  // (stopped part way: shut them down too, unless --keep; `pair` is set as soon as they're spawned)
  process.on('SIGINT', () => {
    if (pair && !keep) stop(pair);
    setTimeout(() => process.exit(130), 600);
  });
  s ??= await start();
  console.log(`${reused ? 'Reusing' : 'Started'} Vite ${s.url} and Chrome (CDP ${s.cdpPort})`);
  let failed = false;
  try {
    const [pw, ph] = String(arg('--phone', '390x844')).split('x').map(Number);
    const [dw, dh] = String(arg('--desk', '1600x900')).split('x').map(Number);
    const only = arg('--only');
    if (only && only !== 'desk' && only !== 'phone') throw new Error(`--only takes desk or phone, not ${only}`);
    for (const [size, width, height, mobile] of [['desk', dw, dh, false], ['phone', pw, ph, true]]) {
      if (only && only !== size) continue;
      const p = await page(s.cdpPort);
      try {
        await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : Number(arg('--dpr', 1)), mobile });
        await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 0 });
        await p.send('Page.enable');
        await p.send('Page.navigate', { url: new URL(path.replace(/^\//, ''), s.url).href });
        // the page's F (with ?dev), up to a minute (Vite's first load optimises the dependencies)
        let hasF = false;
        for (let i = 0; i < 400 && !hasF; i++) {
          await sleep(150);
          hasF = await p.evaluate('return !!window.F', 5000).catch(() => false);
        }
        if (js) {
          const v = await p.evaluate(js).catch((e) => {
            failed = true;
            return `ERROR ${String(e.message ?? e).split('\n')[0]}`;
          });
          if (v !== undefined) console.log(`${size}: --js returned ${JSON.stringify(v).slice(0, 300)}`);
          await sleep(wait);
        } else await sleep(settle);
        const file = join(outDir, `${name}-${size}.png`);
        const shot = await p.send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
        console.log(`${size} (${width}×${height}${mobile ? ', mobile' : ''}): ${file}`);
        if (!hasF) {
          console.log('  no F on the page (add ?dev for the audits)');
          continue;
        }
        const layout = await p.evaluate('return F.layout().map((i) => `${i.where} · ${i.text.slice(0, 50)} · ${i.issue}`)').catch((e) => [`ERROR ${e.message}`]);
        const contrast = await p.evaluate('return (await F.contrast()).map((i) => `${i.text.slice(0, 40)} · ${i.fg} · ${i.ratio} (needs ${i.need})${i.note ? ` · ${i.note}` : ""}`)').catch((e) => [`ERROR ${e.message}`]);
        console.log(`  F.layout(): ${layout.length ? `${layout.length} issue(s)` : 'no issues'}`);
        for (const l of layout.slice(0, 15)) console.log(`    ${l}`);
        if (layout.length > 15) console.log(`    … and ${layout.length - 15} more`);
        console.log(`  F.contrast(): ${contrast.length ? `${contrast.length} below the bar` : 'all text passes'}`);
        for (const l of contrast.slice(0, 15)) console.log(`    ${l}`);
        if (contrast.length > 15) console.log(`    … and ${contrast.length - 15} more`);
      } finally {
        await p.close();
      }
    }
  } finally {
    if (keep) {
      writeFileSync(STATE, JSON.stringify(s));
      console.log(`Kept Vite and Chrome up (npm run shot -- --stop shuts them). ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
    } else {
      stop(s);
      console.log(`Shut Vite and Chrome down. ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
    }
  }
  if (failed) process.exitCode = 1;
}

// ——— the Vite server, when run as one (spawned by a shot, detached) ———
if (argv[0] === '--serve') {
  const { createServer } = await import(join(ROOT, 'node_modules/vite/dist/node/index.js'));
  const vite = await createServer({ root: ROOT, logLevel: 'error', cacheDir: join(ROOT, '.cache/shot/vite'), server: { port: Number(argv[1]), strictPort: true, host: '127.0.0.1' } });
  await vite.listen();
  process.on('SIGTERM', async () => {
    await vite.close().catch(() => {});
    process.exit(0);
  });
} else await shoot();
