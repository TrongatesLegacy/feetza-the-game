// Git for the tooling scripts (npm run check's scope, sim:bench's baseline): the checkout's root, main's merge-base,
// and the files changed since it.

import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '../..');

/** `git <args>` in the checkout: its stdout, trimmed, or null when it fails. */
export function git(...args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  return r.status === 0 ? r.stdout.trim() : null;
}

/** The commit HEAD branched from main (`git merge-base HEAD main`), or null with no main. */
export const mergeBase = () => git('merge-base', 'HEAD', 'main');

/** The current branch's name (null when detached). */
export const branch = () => git('symbolic-ref', '--quiet', '--short', 'HEAD');

/** The main checkout's root (a worktree's shared one: where .sim/baselines lives for every worktree). */
export function mainRoot() {
  const common = git('rev-parse', '--path-format=absolute', '--git-common-dir');
  return common ? dirname(common) : ROOT;
}

/** Every file changed since `base`, committed or not, deleted or new (untracked, not ignored): paths from the root. */
export function changedSince(base) {
  const lines = [git('diff', '--name-only', '--no-renames', base), git('ls-files', '--others', '--exclude-standard')];
  // (git failed: no list, and the check runs everything rather than skip on an empty one)
  if (lines.includes(null)) throw new Error(`git couldn't list the files changed since ${base}`);
  return [...new Set(lines.join('\n').split('\n').filter(Boolean))].sort();
}
