// The prebuild's painter in Node, no browser (scripts/prebuild/run.mjs --painter node, or PREBUILD_PAINTER=node): what
// the Chrome painter's pages do, each in a Node process of its own (scripts/prebuild-node/run.mjs), on @napi-rs/canvas
// behind the shim (shim.mjs):
// - the plan and the check: the page's own modes (src/devPrebuild.ts runPrebuild, ?prebuild=plan / ?prebuild=check),
//   their state handed back as the page's window.__prebuild;
// - a unit: painted as the unit page paints it (src/game/prebuildUnit.ts paintUnit), its deps from node:inspector's
//   coverage through the prebuild's own deps.mjs (stage B: Chrome's, file for file), its atlases as PNGs the runner
//   takes as it takes the page's posts.
// Vite's virtual modules are what the dev server would serve: vite.config.ts's own plugins (the audio list and packs,
// the art and peel versions), and the pack versions of the packs being built (--out; the dev server reads
// public/packs). On Linux the faces are Chrome's (fontmap-linux.json, what font-probe.mjs --chrome read on the ubuntu
// runner; PREBUILD_NODE_FONTMAP gives another).

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { currentVersions } from '../prebuild/deps.mjs';

const HERE = import.meta.dirname;
const CHILD = join(HERE, 'run.mjs');

/** Vite's virtual modules as the dev server serves them (id → module code). */
async function virtuals(root, out) {
  const { loadConfigFromFile } = await import('vite');
  const got = await loadConfigFromFile({ command: 'serve', mode: 'development' }, join(root, 'vite.config.ts'), root, 'silent');
  const plugins = (got?.config.plugins ?? []).flat(Infinity).filter(Boolean);
  const code = {};
  for (const id of ['virtual:audio-manifest', 'virtual:audio-packs', 'virtual:art-version', 'virtual:peel-version']) {
    for (const p of plugins) {
      const r = typeof p.resolveId === 'function' ? await p.resolveId.call({}, id) : null;
      if (!r) continue;
      code[id] = await p.load.call({}, r);
      break;
    }
    if (typeof code[id] !== 'string') throw new Error(`vite.config.ts serves no ${id}: scripts/prebuild-node/painter.mjs must follow it`);
  }
  code['virtual:pack-versions'] = `export default ${JSON.stringify(currentVersions(root, join(out, 'build.json'), false))};`;
  return code;
}

/**
 * The Node painter. `root`: the checkout; `out`: the packs being built (their versions, and what the check reads);
 * `onLog(type, text)`: the processes' log, as the Chrome runner's tab hands on the page's.
 */
export async function nodePainter({ root, out, onLog }) {
  // (a folder of this run's own: another run in the checkout, a --current or --dry beside a build, keeps its own)
  const dir = join(root, '.prebuild', 'node', String(process.pid));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'units'), { recursive: true });
  const vfile = join(dir, 'virtual.json');
  writeFileSync(vfile, JSON.stringify(await virtuals(root, out)));
  const fontmap = process.env.PREBUILD_NODE_FONTMAP ?? (process.platform === 'linux' ? join(HERE, 'fontmap-linux.json') : undefined);
  const env = { ...process.env, PREBUILD_NODE_VIRTUAL: vfile, PREBUILD_NODE_PACKS: out, ...(fontmap ? { PREBUILD_NODE_FONTMAP: fontmap } : {}) };
  const children = new Set();

  /** A stream's lines to `each` as they end (the last on its close). */
  const lines = (stream, each) => {
    let part = '';
    stream.setEncoding('utf8');
    stream.on('data', (b) => {
      const ls = (part + b).split('\n');
      part = ls.pop();
      for (const l of ls) if (l.trim()) each(l);
    });
    stream.on('end', () => part.trim() && each(part));
  };
  /**
   * One process, to its end; the page's console handed on as the Chrome tab's is (run.mjs tagConsole: stdout its log,
   * stderr's `(warning) ` lines its warnings, the rest its errors). Fails on a non-zero exit or after `ms`.
   */
  const runChild = (args, what, ms) =>
    new Promise((res, rej) => {
      const p = spawn(process.execPath, [CHILD, ...args], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
      children.add(p);
      let outText = '';
      let errText = '';
      lines(p.stdout, (l) => {
        outText += `${l}\n`;
        onLog('log', l);
      });
      lines(p.stderr, (l) => {
        errText += `${l}\n`;
        if (l.startsWith('(warning) ')) onLog('warning', l.slice(10));
        else onLog('error', l);
      });
      const timer = setTimeout(() => {
        p.kill('SIGKILL');
        rej(new Error(`${what}: no result after ${Math.round(ms / 60_000)} min`));
      }, ms);
      p.on('error', (e) => rej(e));
      p.on('close', (c, sig) => {
        clearTimeout(timer);
        children.delete(p);
        if (c === 0) res(outText);
        else rej(new Error(`${what}: its process exited ${c ?? sig}: ${(errText || outText).trim().split('\n').slice(-12).join('\n')}`));
      });
    });

  /** The page's other modes: its window.__prebuild once done (an error in it is thrown). */
  async function page(search) {
    const file = join(dir, `page-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
    await runChild(['--page', search, '--state', file], `the ${new URLSearchParams(search).get('prebuild')} page`, 30 * 60_000);
    const st = JSON.parse(readFileSync(file, 'utf8'));
    rmSync(file, { force: true });
    if (st.state === 'error') throw new Error(st.error);
    if (st.state !== 'done') throw new Error(`the page stopped at ${st.state} (${st.step})`);
    return st;
  }

  let n = 0;
  return {
    name: 'node',
    async plan() {
      const st = await page('?dev&noArtCache&prebuild=plan');
      return { units: st.units, registrants: st.registrants };
    },
    async check(search) {
      // (its [prebuild] lines came on its log)
      const st = await page(`?dev&noArtCache&prebuild=check${search}`);
      return st.results;
    },
    /**
     * Paint one unit in a process of its own: its result as the page's (atlases, entries, keys, random, regs, data,
     * ms), its deps, and its atlases' PNG files (`adopt(name, file)` takes each, as the endpoint takes a post, and
     * gives its ref).
     */
    async unit(u, adopt) {
      const ud = join(dir, 'units', String(++n));
      await runChild(['--child', JSON.stringify(u), '--out', ud], u.id, 30 * 60_000);
      const sub = join(ud, u.id.replace(/[^a-z0-9]+/gi, '-'));
      const r = JSON.parse(readFileSync(join(sub, 'result.json'), 'utf8'));
      for (const f of r.failed ?? []) onLog('log', `[prebuild] ${f}`);
      const atlases = r.atlases.map((a) => {
        const file = join(sub, `${a.ref}.png`);
        if (!existsSync(file)) throw new Error(`${u.id}: atlas ${a.ref} never arrived`);
        return { ...a, ref: adopt(a.ref.replace(/~\d+$/, ''), file) };
      });
      const deps = r.deps;
      const why = r.depsWhy;
      for (const k of ['deps', 'depsWhy', 'skipped', 'failed']) delete r[k];
      rmSync(ud, { recursive: true, force: true });
      return { r: { ...r, atlases }, deps, why };
    },
    async close() {
      for (const p of children) p.kill('SIGKILL');
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
