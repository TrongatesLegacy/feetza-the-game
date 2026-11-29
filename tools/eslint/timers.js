// effects/no-gameplay-in-timers (docs/core-split-plan.md, stage 2): no gameplay on a scene timer or a real-time clock.
// Phaser's scene timers (`time.delayedCall`, `time.addEvent`) and the page's (`setTimeout`, `setInterval`) run in real
// time: not slowed by the world's hit-stop, slow-mo or Speed Force, and the game core (which runs without Phaser) has
// none of them. Gameplay that happens later runs on the game clock: `clockOf(scene).after(ms, fn)` or
// `clockOf(scene).timer({ delay, loop, repeat, callback })` (src/core/clock.ts: the same config as addEvent's).
//
// What's checked:
// - the callback of a scene timer (X.time.delayedCall(ms, fn), X.time.addEvent({ callback })) or a page timer
//   (setTimeout, setInterval, window.setTimeout…): everything inside it, as effects/no-gameplay-in-tweens checks a
//   tween's callbacks (the same gameplay calls, random draws and state writes: tools/eslint/tweens.js). A callback
//   passed by name (`delayedCall(ms, fn)`, `delayedCall(ms, onLand)`) can't be seen into, so it's reported too: put it
//   on the game clock, or list it as a look.
// - a read of a real-time clock: Phaser's scene time (`X.time.now`), the game loop's (`X.loop.delta`, `.time`,
//   `.now`, `.rawDelta`), the page's (`performance.now()`, `Date.now()`) and the game scene's own real seconds
//   (`this.nowT`, in GameScene.ts). Gameplay reads the game clock's `now` (an arena's `now()`, `clock.now`); a
//   picture's pulse, the smack log and the art's time budgets read real time on purpose, each listed.
//
// Allowed by listing: a timer callback that is visual-only although it uses one of these names, or is passed by name,
// says so in a comment right before it: `// visual-only: <why>`. A real-time read says why in a comment on the line
// before it or at the end of its own line: `// real-time: <why>`. The rule's tests cover each case.

import { chain, gameplayChecker, name } from './tweens.js';

const PAGE_TIMERS = new Set(['setTimeout', 'setInterval']);
const LOOP_FIELDS = new Set(['delta', 'time', 'now', 'rawDelta']);

/** A timer's callback: X.time.delayedCall(ms, fn) → fn; X.time.addEvent({ callback }) → callback's value;
 *  setTimeout(fn, ms) → fn. null if `call` isn't a timer. */
function timerCallback(call) {
  const c = chain(call.callee);
  const last = c[c.length - 1];
  if (c.length >= 2 && c[c.length - 2] === 'time' && last === 'delayedCall') return call.arguments[1] ?? null;
  if (c.length >= 2 && c[c.length - 2] === 'time' && last === 'addEvent') {
    const o = call.arguments[0];
    // (a config made elsewhere can't be seen into: it's reported as passed by name)
    if (o && o.type !== 'ObjectExpression') return o;
    if (!o) return null;
    const p = o.properties.find((x) => x.type === 'Property' && name(x.key) === 'callback');
    return p ? p.value : null;
  }
  if (PAGE_TIMERS.has(last) && (c.length === 1 || (c.length === 2 && (c[0] === 'window' || c[0] === 'globalThis')))) return call.arguments[0] ?? null;
  return null;
}

const listed = (sourceCode, node, re) => sourceCode.getCommentsBefore(node).find((c) => re.test(c.value));

const noGameplayInTimers = {
  meta: {
    type: 'problem',
    docs: { description: 'No gameplay on a scene timer or a real-time clock: put it on the game clock (clockOf(scene).after, src/core/clock.ts).' },
    messages: {
      call: "Gameplay ({{what}}) in a timer's callback: it lands in real time, not the world's. Run it on the game clock (clockOf(scene).after(ms, fn)), or, if it's only a look, say so: // visual-only: <why>.",
      random: "A gameplay random draw ({{what}}) in a timer's callback: looks draw from crand() / cpick(); a gameplay roll belongs on the game clock (clockOf(scene).after(ms, fn)).",
      write: "A gameplay state change ({{what}}) in a timer's callback: it lands in real time. Run it on the game clock (clockOf(scene).after(ms, fn)).",
      named: "A timer runs {{what}}, passed by name: what it does can't be checked. Run it on the game clock (clockOf(scene).after(ms, fn)), or, if it's only a look, say so: // visual-only: <why>.",
      now: 'A read of a real-time clock ({{what}}): gameplay keeps the game clock\'s time (an arena\'s now(), clock.now). If it\'s only a look or a budget, say so: // real-time: <why>.',
      reason: 'A listing says why: // visual-only: <why> (a timer), // real-time: <why> (a clock read).',
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode;
    const check = gameplayChecker(context);
    const inScene = /(^|[\\/])GameScene\.ts$/.test(context.filename ?? '');
    /** Is this real-time read listed (`// real-time: <why>` on the line before it or at the end of its line)? */
    const realTimeListed = (node) => {
      const line = node.loc.start.line;
      for (const c of sourceCode.getAllComments()) {
        if (!/^\s*real-time\b/.test(c.value)) continue;
        const at = c.loc.start.line === line || (c.loc.end.line === line - 1 && sourceCode.lines[line - 2].trim().startsWith('//'));
        if (!at) continue;
        if (!/^\s*real-time:\s*\S/.test(c.value)) context.report({ node, messageId: 'reason' });
        return true;
      }
      return false;
    };
    const clockRead = (node, what) => {
      if (!realTimeListed(node)) context.report({ node, messageId: 'now', data: { what } });
    };
    return {
      CallExpression(node) {
        const c = chain(node.callee);
        if ((c[0] === 'performance' || c[0] === 'Date') && c[1] === 'now' && c.length === 2) clockRead(node, `${c[0]}.now()`);
        const fn = timerCallback(node);
        if (!fn) return;
        // (the listing sits before the callback, or before its `callback:` key)
        const marked = listed(sourceCode, fn, /^\s*visual-only\b/) ?? (fn.parent?.type === 'Property' ? listed(sourceCode, fn.parent, /^\s*visual-only\b/) : undefined);
        if (marked) {
          if (!/^\s*visual-only:\s*\S/.test(marked.value)) context.report({ node: fn, messageId: 'reason' });
          return;
        }
        if (fn.type === 'ArrowFunctionExpression' || fn.type === 'FunctionExpression') check(fn);
        else if (fn.type === 'Identifier' || fn.type === 'MemberExpression') context.report({ node: fn, messageId: 'named', data: { what: chain(fn).join('.') } });
      },
      MemberExpression(node) {
        if (node.computed) return;
        const p = name(node.property);
        const owner = node.object.type === 'MemberExpression' && !node.object.computed ? name(node.object.property) : node.object.type === 'Identifier' ? node.object.name : null;
        // (the callee of a call is a call's business: time.now() isn't Phaser's)
        if (node.parent?.type === 'CallExpression' && node.parent.callee === node) return;
        // (a write is its owner's: only reads are the clock's)
        if (node.parent?.type === 'AssignmentExpression' && node.parent.left === node) return;
        if (owner === 'time' && p === 'now') clockRead(node, `${chain(node).join('.')}`);
        else if (owner === 'loop' && LOOP_FIELDS.has(p)) clockRead(node, `${chain(node).join('.')}`);
        else if (inScene && p === 'nowT' && node.object.type === 'ThisExpression') clockRead(node, 'this.nowT');
      },
    };
  },
};

export default noGameplayInTimers;
