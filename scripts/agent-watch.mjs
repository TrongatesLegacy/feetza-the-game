#!/usr/bin/env node
// The agent watchdog: watches an agent's worktree and prints a line only when something is wrong, one line an event,
// for a Monitor to wake on.
//
//   node scripts/agent-watch.mjs <worktree> [--quiet-min 15] [--every 60] [--once]
//
// Every --every seconds (60) it looks at:
// - the worktree's newest file change (node_modules and .git left out, but for the worktree's HEAD and index: a commit
//   or a git add is activity). No change for --quiet-min minutes (15) prints a "quiet" line, again at every further
//   --quiet-min while it stays quiet.
// - the node, Vite and Chrome processes whose working folder or command line is in the worktree, with how long each
//   has run. A sim (scripts/sim/run.mjs, bench.mjs, scripts/peel-ranks/run.mjs) running a minute past its --budget (2
//   min by default; --budget 0 none), or sim:repeat or sim:parity past 5 minutes, prints an "over budget" line, once a
//   process.
// --once looks once and prints everything it sees (the newest change and every process), problems or not.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { isAbsolute, join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const wt = argv[0] && !argv[0].startsWith('--') ? resolve(argv[0]) : null;
if (!wt || !existsSync(wt)) {
  console.error('node scripts/agent-watch.mjs <worktree> [--quiet-min 15] [--every 60] [--once]');
  process.exit(1);
}
const QUIET_MIN = Number(arg('--quiet-min', 15));
const EVERY_S = Number(arg('--every', 60));
const once = argv.includes('--once');
const name = wt.split('/').pop();
const stamp = () => new Date().toTimeString().slice(0, 5);
const say = (s) => console.log(`[${stamp()}] ${name}: ${s}`);

/** The worktree's git folder (a worktree's .git is a file naming it). */
function gitDir() {
  const g = join(wt, '.git');
  if (!existsSync(g)) return null;
  if (statSync(g).isDirectory()) return g;
  const m = /^gitdir:\s*(.+)$/m.exec(readFileSync(g, 'utf8'));
  return m ? (isAbsolute(m[1].trim()) ? m[1].trim() : resolve(wt, m[1].trim())) : null;
}

/** The newest file change: { at (ms), file }. */
function newest() {
  let best = { at: 0, file: '' };
  const see = (f) => {
    try {
      const t = statSync(f).mtimeMs;
      if (t > best.at) best = { at: t, file: f };
    } catch {
      /* gone */
    }
  };
  const walk = (d) => {
    let ents;
    try {
      ents = readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of ents) {
      if (e.name === 'node_modules' || e.name === '.git' || e.isSymbolicLink()) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) see(p);
    }
  };
  walk(wt);
  const g = gitDir();
  if (g) for (const f of ['HEAD', 'index']) see(join(g, f));
  return best;
}

/** "[[dd-]hh:]mm:ss" in seconds. */
const etime = (s) => {
  const [d, rest] = s.includes('-') ? s.split('-') : ['0', s];
  return rest.split(':').map(Number).reduce((n, x) => n * 60 + x, 0) + Number(d) * 86400;
};

/** The node, Vite and Chrome processes in the worktree: { pid, secs, args }. */
function processes() {
  const ps = spawnSync('ps', ['-axo', 'pid=,etime=,args='], { encoding: 'utf8' }).stdout ?? '';
  const all = ps
    .split('\n')
    .map((l) => /^\s*(\d+)\s+(\S+)\s+(.*)$/.exec(l))
    .filter(Boolean)
    .map(([, pid, et, args]) => ({ pid: Number(pid), secs: etime(et), args }))
    .filter((p) => p.pid !== process.pid && (/(^|\/)(node|npm|vite)$/.test(p.args.split(' ')[0]) || /^\/Applications\/[^/]*Chrom|^\S*chrom(e|ium)\b/i.test(p.args)));
  if (!all.length) return [];
  // each one's working folder
  const lsof = spawnSync('lsof', ['-a', '-d', 'cwd', '-Fpn', '-p', all.map((p) => p.pid).join(',')], { encoding: 'utf8' }).stdout ?? '';
  const cwd = new Map();
  let pid = 0;
  for (const l of lsof.split('\n')) {
    if (l.startsWith('p')) pid = Number(l.slice(1));
    else if (l.startsWith('n')) cwd.set(pid, l.slice(1));
  }
  const inWt = (s) => s === wt || s?.startsWith(`${wt}/`);
  return all.filter((p) => inWt(cwd.get(p.pid)) || p.args.includes(wt));
}

/** A sim's budget in seconds (with a minute's grace), or null for a process that isn't a sim or has none. */
function budgetOf(args) {
  if (/scripts\/sim\/(repeat|parity)\.mjs/.test(args)) return 5 * 60;
  if (!/scripts\/sim\/(run|bench)\.mjs|scripts\/peel-ranks\/run\.mjs/.test(args)) return null;
  // (a sim's children: run.mjs's Node workers are threads; bench's run.mjs gets --budget 0, the bench holds the budget)
  if (/scripts\/sim\/run\.mjs/.test(args) && /--budget 0\b/.test(args) && /--quiet/.test(args)) return null;
  const m = /--budget\s+(\S+)/.exec(args);
  const min = m ? (m[1] === 'off' || m[1] === 'none' ? 0 : Number(m[1])) : 2;
  return min ? min * 60 + 60 : null;
}

const fmt = (s) => (s < 120 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);
const short = (args) => args.replace(wt, '<wt>').slice(0, 140);
const reported = new Set();
let quietSaid = 0;

function look() {
  if (!existsSync(wt)) {
    say('the worktree is gone; stopping.');
    process.exit(0);
  }
  const n = newest();
  const quietMin = (Date.now() - n.at) / 60_000;
  const procs = processes();
  if (once) {
    say(`newest change ${Math.round(quietMin)} min ago (${relative(wt, n.file) || n.file})`);
    for (const p of procs) {
      const b = budgetOf(p.args);
      say(`pid ${p.pid} running ${fmt(p.secs)}${b ? ` (budget ${fmt(b - 60)})` : ''}: ${short(p.args)}`);
    }
    if (!procs.length) say('no node, Vite or Chrome process in it');
  }
  // quiet: once, then again at each further --quiet-min
  if (quietMin >= QUIET_MIN) {
    const k = Math.floor(quietMin / QUIET_MIN);
    if (k > quietSaid) {
      quietSaid = k;
      say(`quiet: no file change for ${Math.round(quietMin)} min (last: ${relative(wt, n.file) || n.file}); ${procs.length ? `${procs.length} process(es): ${procs.map((p) => `${p.pid} ${fmt(p.secs)}`).join(', ')}` : 'no process running'}`);
    }
  } else quietSaid = 0;
  // over budget: once a process
  for (const p of procs) {
    const b = budgetOf(p.args);
    if (b && p.secs > b && !reported.has(p.pid)) {
      reported.add(p.pid);
      say(`over budget: pid ${p.pid} has run ${fmt(p.secs)} (budget ${fmt(b - 60)}): ${short(p.args)}`);
    }
  }
}

look();
if (!once) setInterval(look, EVERY_S * 1000);
