#!/usr/bin/env node
// The card loop: paint one topping card again on every save, in about a second (instead of a prebuild and a shot).
//
//   npm run cardloop -- dragon                 start it (leave it running: in the background, or its own terminal)
//   npm run cardloop -- --next                 wait for the pictures of the save you just made, print their paths
//   npm run cardloop -- --next --at 4.2        the same, with the live card at 4.2 s at full size too
//   npm run cardloop -- --next --span 1.8,2.6  the same, the strip's frames across 1.8-2.6 s of the loop (a moment up close)
//                                              (it may cross the loop point: 5.7,6.3 on a 6 s loop shows the wrap)
//   npm run cardloop -- --stop                 shut it down (as Ctrl-C does)
//   npm run cardloop -- dragon --once          paint once and exit (no watching)
//   npm run cardloop -- sheet:kit --only flyer the kit's test sheet (src/devKitSheet.ts), only the panels whose labels
//                                              start with these words (comma-separated)
//   npm run cardloop -- sheet:values --once --only a,b [--hero 'a=cx,cy,rx,ry;…|b=…']  window cards' values
//                                              (src/art/scene/values.ts) and their clean stills, shop windows and strips
//   npm run cardloop -- sheet:loops --once [--only a,b]  the loop audit: every moving card's frames either side of its
//                                              loop point, and a line a card flagging a jump there or a motion that
//                                              isn't the same a whole loop later (and a Rare's jump at its beat's
//                                              start or end), and its pause and snap checks (below); it exits 1 if
//                                              any card jumps, or pauses or snaps and isn't on the list. All the cards take a few
//                                              minutes: run it in the background (--timeout 900); --noPauses skips
//                                              the pause and snap checks
//
// The pause check (loops never pause, Tron's rule; the animation audit of 2026-12-22): each moving card's live code is
// stepped at 1/30 s through a loop (after a loop to warm up) and every frame compared with the one before on a copy
// 280 px wide (a pixel has changed if a channel moves more than 3). A frame with under 0.2 % of its pixels changed is
// near-still; the card's longest run of them (wrapping round the loop point) is its line's `longest near-still`. A run
// of 0.3 s or more is a pause. For now it's a warning list: the cards the audit found pausing are in
// src/art/scene/pauses.ts (PAUSE_ALLOWED) and only warn; a card that pauses and isn't on it fails (`← a pause`), here,
// in a card's own --once and --next, so no new card ships with a pause. A card on the list that no longer pauses is
// named, to take off it. (npm run check holds the part it can without measuring: a Rare with no ambient, rareLive's,
// pauses by design and must be on the list: cardArtProblems.)
//
// The snap check (the final animation review, 2026-12-23: Wood-Fired's lanterns all went dark in one frame 0.12 s
// before its loop point, where the loop point's check and a Rare's beat edges don't look): from the same walk, each
// frame's share of pixels going sharply darker (a channel by more than 24, as a jump) against all the sharp change in
// the frames either side. Over 1 % of the picture at 6× or more is a snap (a light cut out, a cloud gone, a reset),
// `← a snap`: it fails as a pause does, and src/art/scene/pauses.ts's SNAP_ALLOWED lists the ones main had. A beat a
// card declares (CardHooks.beats; a Rare's rareLive beat is declared) is left alone.
//
// It starts one Vite (a port in 5600-5700, its own dependency cache in .cache/cardloop/vite) and one headless Chrome
// (CDP in 9400-9800, never 9444), and they stay up for the session. The page (src/devCardLoop.ts) loads only the art
// (no Phaser, no packs, no art cache), paints the card fresh and sends back:
//
//   <out>/<id>-<n>-still.png    the still at full card size (the clear band dashed, the focus circled)
//   <out>/<id>-<n>-loop.png     the live card at frames across its loop, and the two either side of the loop point
//   <out>/<id>-<n>-crops.png    Your Toppings' strips and banner, the full-art rows (a phone's and a desktop's), a chip
//
// and prints the safe-band audit, the paint time (each piece), the memory against the budget and the loop check (how
// much a frame changes across the loop point against mid-loop, and the same moment a loop later; a Rare's beat's start and
// end, where it leaves the still and comes back). A jump at the loop point or a beat's edge, or a pause off the pause list, fails --once and --next. <out> is .cache/cardloop/ (git-ignored) or --out. On a
// save under src/ or public/art/ it reloads the page and writes the next numbered set. Options: --frames N (8 across the
// loop), --at <seconds> (one live frame at full size: <id>-<n>-at.png), --hero cx,cy,rx,ry[;…] (a Common's hero as
// ellipses in card units: the values line measures it, src/art/scene/values.ts; else the focus circle's middle), --only (a sheet's panels), --grid (sheet:stills: a 50-unit grid,
// the focus and the list row's box over each), --out dir. Ctrl-C, SIGTERM or --stop shut Vite and Chrome down and remove Chrome's profile.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer as netServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const STATE = join(ROOT, '.cache/cardloop/state.json');
/** What the page's lines say of a jump (devCardLoop.ts: loopFlags, a Rare's beat's edges). */
const JUMPED = '← a jump';
/** And of a pause off the pause list (devCardLoop.ts: pauseLine). */
const PAUSED = '← a pause';
/** And of a snap mid-loop (devCardLoop.ts: snapLine). */
const SNAPPED = '← a snap';
/** A line that fails --once and --next. */
const failed = (t) => t.includes(JUMPED) || t.includes(PAUSED) || t.includes(SNAPPED);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** A file's modified time (0 if it went between the listing and the look: an editor's temp file). */
const mtime = (f) => {
  try {
    return statSync(f).mtimeMs;
  } catch {
    return 0;
  }
};
/** Saves here repaint the card. */
const WATCHED = [join(ROOT, 'src'), join(ROOT, 'public/art')];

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
const readState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : null);

// ——— the client commands: --next, --stop ———

if (argv.includes('--stop')) {
  const s = readState();
  if (s && alive(s.pid)) {
    process.kill(s.pid, 'SIGTERM');
    console.log(`Stopped the card loop (pid ${s.pid}).`);
  } else console.log('No card loop running.');
  process.exit(0);
}
if (argv.includes('--next')) {
  const s = readState();
  if (!s || !alive(s.pid)) {
    console.error('No card loop running: npm run cardloop -- <card id>');
    process.exit(1);
  }
  // the newest save under the watched folders: the loop repaints unless its last set (or the one under way) is newer
  // (where file events don't reach its watcher, a sandbox's, this is what repaints)

  let newest = 0;
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = join(d, e.name);
      if (e.isDirectory()) walk(f);
      else newest = Math.max(newest, mtime(f));
    }
  };
  for (const d of WATCHED) if (existsSync(d)) walk(d);
  const r = await fetch(`${s.url}__cardloop/next?since=${Math.floor(newest)}${arg('--at') ? `&at=${arg('--at')}` : ''}${arg('--span') ? `&span=${arg('--span')}` : ''}`, { signal: AbortSignal.timeout(180_000) }).catch((e) => ({ ok: false, text: async () => String(e) }));
  const text = await r.text();
  console.log(text);
  // (a jump at the loop point or at a Rare's beat's edges fails it, as --once)
  process.exit(r.ok && !failed(text) ? 0 : 1);
}

// ——— the loop ———

const id = argv[0] && !argv[0].startsWith('--') ? argv[0] : null;
if (!id) {
  console.error('npm run cardloop -- <card id> [--once] [--frames N] [--out dir] | --next | --stop');
  process.exit(1);
}
const running = readState();
if (running && alive(running.pid)) {
  console.error(`A card loop is already running (pid ${running.pid}): npm run cardloop -- --stop`);
  process.exit(1);
}
const once = argv.includes('--once');
/** The id as a file name (sheet:kit → sheet-kit). */
const file = id.replace(/[^a-z0-9_-]/gi, '-');
const frames = Number(arg('--frames', 8));
const outDir = resolve(arg('--out', join(ROOT, '.cache/cardloop')));
mkdirSync(outDir, { recursive: true });
mkdirSync(join(ROOT, '.cache/cardloop'), { recursive: true });

let vite = null;
let chrome = null;
let profileDir = null;
let ws = null;
/** Sends a CDP command to the tab (set once the tab is open: a save before that waits for the first load). */
let send = null;
let closing = false;

/** Shut everything down (once), then exit. */
async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  try {
    ws?.close();
  } catch {
    /* gone */
  }
  if (chrome && chrome.exitCode === null) {
    chrome.kill('SIGTERM');
    await Promise.race([new Promise((r) => chrome.once('exit', r)), sleep(3000)]);
    if (chrome.exitCode === null && chrome.signalCode === null) chrome.kill('SIGKILL');
  }
  await Promise.race([vite?.close().catch(() => {}), sleep(3000)]);
  if (profileDir) rmSync(profileDir, { recursive: true, force: true });
  const s = readState();
  if (s?.pid === process.pid) rmSync(STATE, { force: true });
  process.exit(code);
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => void shutdown(0));
// (the last resort: a crash still takes Chrome with it)
process.on('exit', () => {
  if (chrome && chrome.exitCode === null) chrome.kill('SIGKILL');
  if (profileDir) rmSync(profileDir, { recursive: true, force: true });
  if (readState()?.pid === process.pid) rmSync(STATE, { force: true });
});
process.on('uncaughtException', (e) => {
  console.error(e);
  void shutdown(1);
});

// the sets: numbered from what's already in the folder, so a new session never overwrites one shown before
let n = 0;
{

  const re = new RegExp(`^${file}-(\\d+)-`);
  for (const f of readdirSync(outDir)) {
    const m = f.match(re);
    if (m) n = Math.max(n, Number(m[1]));
  }
}
/** When the save that the page is painting for was seen (ms), and who waits for its set. */
let changedAt = Date.now();
let pending = true;
let lastReport = '';
const waiters = [];
let timer = null;
/** Paint again as soon as the set under way lands (its page was asked for before a change). */
let again = false;
/** --at: the moment shown at full size (a --next can move it). */
let at = arg('--at') ?? '';
/** --span a,b: the strip's frames across that stretch of the loop (seconds) instead of all of it (a --next can move it). */
let span = arg('--span') ?? '';
/** Each page load's number: its set comes back with it, and a set from a load older than the latest is dropped. */
let seq = 0;
const pageUrl = () => `${url}__cardloop?id=${encodeURIComponent(id)}&seq=${++seq}&frames=${frames}${arg('--only') ? `&only=${encodeURIComponent(arg('--only'))}` : ''}${at ? `&at=${encodeURIComponent(at)}` : ''}${span ? `&span=${encodeURIComponent(span)}` : ''}${argv.includes('--grid') ? '&grid' : ''}${argv.includes('--noPauses') ? '&noPauses' : ''}${arg('--hero') ? `&hero=${encodeURIComponent(arg('--hero'))}` : ''}&noPacks&noArtCache`;
/** Files saved since this time are sent fresh on the next load. */
let scanned = Date.now();

/** Paint the card again (a burst of calls is one reload). Vite is told which files changed since the last paint (its
 *  watcher does that too where file events arrive; where they don't, this is the only way it hears). */
function repaint() {
  if (!pending) changedAt = Date.now();
  pending = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const since = scanned;
    scanned = Date.now();

    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const f = join(d, e.name);
        if (e.isDirectory()) walk(f);
        else if (mtime(f) >= since - 1000) for (const m of vite.moduleGraph.getModulesByFile(f) ?? []) vite.moduleGraph.invalidateModule(m);
      }
    };
    for (const d of WATCHED) if (existsSync(d)) walk(d);
    // (a save while Chrome is still starting: its first load, still to come, paints the saved code)
    if (send) send('Page.navigate', { url: pageUrl() });
  }, 60);
}

function report(body) {
  // (a page loaded before the latest save: its pictures are out of date)
  if (Number(body.seq) !== seq) return;
  const ms = Date.now() - changedAt;
  pending = false;
  if (body.error) {
    lastReport = `#${n} FAILED after ${ms} ms:\n${body.error}`;
  } else {
    n++;
    const files = [];
    for (const k of ['still', 'loop', 'crops', 'at']) {
      if (!body[k]) continue;
      const f = join(outDir, `${file}-${n}-${k}.png`);
      writeFileSync(f, Buffer.from(body[k].split(',')[1], 'base64'));
      files.push(f);
    }
    lastReport = [`#${n} ${id}: save → pictures in ${ms} ms`, ...body.lines.map((l) => `  ${l}`), ...files.map((f) => `  ${f}`)].join('\n');
  }
  console.log(lastReport);
  if (again) {
    again = false;
    return repaint();
  }
  for (const w of waiters.splice(0)) w(lastReport);
  // (a jump at the loop point or at a Rare's beat's edges, or a pause off the list, fails a --once run: the page's
  // lines flag it)
  if (once) void shutdown(body.error || failed(lastReport) ? 1 : 0);
}

const { createServer } = await import(join(ROOT, 'node_modules/vite/dist/node/index.js'));
const port = await freePort(...envRange('FEETZA_VITE_PORTS', 5600, 5700));
vite = await createServer({
  root: ROOT,
  logLevel: 'error',
  cacheDir: join(ROOT, '.cache/cardloop/vite'),
  // (the script reloads the page itself, once a save: no HMR client racing it)
  server: { port, strictPort: true, host: '127.0.0.1', hmr: false, ws: false },
  plugins: [
    {
      name: 'cardloop',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const u = new URL(req.url ?? '/', 'http://x');
          if (u.pathname === '/__cardloop') {
            const html = await server.transformIndexHtml(req.url, '<!doctype html><html><head><meta charset="utf-8"><title>card loop</title><style>body{margin:0;background:#120a06;display:flex;flex-wrap:wrap;gap:8px}</style></head><body><script type="module" src="/src/devCardLoop.ts"></script></body></html>');
            res.setHeader('Content-Type', 'text/html');
            return res.end(html);
          }
          if (u.pathname === '/__cardloop/out' && req.method === 'POST') {
            // (a bad post is reported, never the end of the loop)
            try {
              const chunks = [];
              for await (const c of req) chunks.push(c);
              res.end('ok');
              report(JSON.parse(Buffer.concat(chunks).toString('utf8')));
            } catch (e) {
              if (!res.writableEnded) res.end('bad');
              console.error(`  couldn't take the page's pictures: ${e.message}`);
            }
            return;
          }
          if (u.pathname === '/__cardloop/next') {
            // (painted, or being painted, from a save at least this new: wait for that; else paint again now)
            let since = Number(u.searchParams.get('since') ?? 0);
            // (a new --at: paint again for it)
            const nat = u.searchParams.get('at');
            const nspan = u.searchParams.get('span') ?? '';
            if ((nat !== null && nat !== at) || nspan !== span) {
              if (nat !== null) at = nat;
              span = nspan;
              since = Infinity;
              // (one under way paints the old moment: paint again after it)
              if (pending) again = true;
            }
            if (pending || changedAt < since) {
              waiters.push((t) => res.end(t));
              // (saved after the paint under way started: paint again now; its set, a load behind, is dropped)
              if (changedAt < since) {
                pending = false;
                repaint();
              }
              return;
            }
            return res.end(lastReport);
          }
          next();
        });
      },
    },
  ],
});
// (Vite's own SIGTERM and stdin-end handlers exit at once: this script's shutdown takes Chrome with it instead; and a
// loop run in the background has no stdin to end)
process.removeAllListeners('SIGTERM');
process.stdin.removeAllListeners('end');
process.on('SIGTERM', () => void shutdown(0));
await vite.listen();
const url = `http://127.0.0.1:${port}/`;
// (as soon as it answers: --next waits on it for the first set, which is under way until it lands)
writeFileSync(STATE, JSON.stringify({ pid: process.pid, url, id }));

const cdpPort = await freePort(...envRange('FEETZA_CDP_PORTS', 9400, 9800), [9444]);
profileDir = mkdtempSync(join(tmpdir(), 'feetza-cardloop-'));
const chromeBin = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
chrome = spawn(chromeBin, ['--headless=new', '--mute-audio', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profileDir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
chrome.once('error', (e) => {
  console.error(`Chrome didn't start (${e.message}): set CHROME to its binary.`);
  void shutdown(1);
});
chrome.once('exit', () => !closing && (console.error('Chrome exited.'), void shutdown(1)));
for (let i = 0; i < 100; i++) {
  if (await fetch(`http://127.0.0.1:${cdpPort}/json/version`).then((r) => r.ok).catch(() => false)) break;
  await sleep(100);
}

// one tab, kept: reloaded on each save
const tab = await (await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' })).json();
ws = new WebSocket(tab.webSocketDebuggerUrl);
let cid = 0;
send = (method, params = {}) => ws.send(JSON.stringify({ id: ++cid, method, params }));
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  // the page's own errors and warnings, as they happen
  if (d.method === 'Runtime.exceptionThrown' && !String(d.params.exceptionDetails.exception?.description).includes('[vite]')) console.log(`  page error: ${d.params.exceptionDetails.exception?.description?.split('\n').slice(0, 3).join(' | ') ?? d.params.exceptionDetails.text}`);
  // (but not Vite's client missing the HMR socket the loop turns off)
  const said = d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type) && d.params.args.map((a) => a.value ?? a.description).join(' ');
  if (said && !said.includes('[vite]')) console.log(`  page ${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)}`);
};
await new Promise((r) => (ws.onopen = r));
send('Runtime.enable');
send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 900, deviceScaleFactor: 2, mobile: false });
send('Page.navigate', { url: pageUrl() });
console.log(`Card loop for ${id}: Vite ${url} (cache .cache/cardloop/vite), Chrome CDP ${cdpPort}. Pictures in ${relative(ROOT, outDir) || '.'}/.${once ? '' : ' Save to repaint; npm run cardloop -- --next waits for a save\'s pictures; --stop or Ctrl-C ends it.'}`);

/** How long --once waits for its pictures (s): --timeout, else 2 minutes (sheet:loops over every card needs more). */
const giveUp = Number(arg('--timeout', 120));
if (once) setTimeout(() => (console.error(`No pictures after ${giveUp} s: giving up.`), void shutdown(1)), giveUp * 1000).unref();
if (!once) {
  // a save under src/ or the textures: reload the page
  vite.watcher.on('all', (_e, file) => {
    if (WATCHED.some((d) => file.startsWith(d))) repaint();
  });
}
