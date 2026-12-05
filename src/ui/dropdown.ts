// A dropdown in the game's style (the Peel Locker's filters): a button that opens a list of choices over the window,
// so it looks the same on every device and its list can be seen open (a native <select>'s list is the system's).
//
// Mouse and touch: press the button, then a choice; a press anywhere else closes it. Keyboard: Enter, Space or the
// arrow keys open it on the current choice; the arrows, Home and End move; a letter jumps to the next choice starting
// with it; Enter or Space picks; Escape or Tab closes. A controller moves between the choices like any other buttons
// (they're focusable while the list is open) and A picks. Its list is a listbox, its choices options (aria-selected).

import { audio } from '../systems/audio';
import { h } from './ui';
import './dropdown.css';

export interface DropChoice {
  value: string;
  /** Its words in the list (and on the button when it's picked). */
  label: string;
  /** A small figure after it in the list (how many peels it would show). */
  count?: string;
  /** Drawn before the words (a badge, a role's mark). */
  icon?: () => HTMLElement;
  /** A line above it in the list, starting a group of its own. */
  divider?: boolean;
  /** It would show nothing as things are: shown quieter (still pickable). */
  none?: boolean;
}

export interface Dropdown {
  el: HTMLElement;
  /** Its choices and the current one (re-rendered in place; an open list stays open). */
  set(choices: DropChoice[], value: string): void;
  close(focusButton?: boolean): void;
}

let seq = 0;
/** The open dropdown, if any (one at a time). */
let openOne: Dropdown | null = null;

/** A dropdown captioned `caption` (shown small above its value; its accessible name), calling `onPick` with a new
 *  choice. `fk` names it for focus keeping. */
export function dropdown(caption: string, fk: string, onPick: (value: string) => void): Dropdown {
  const id = `dd${++seq}`;
  let choices: DropChoice[] = [];
  let value = '';
  const val = h('span', { class: 'dd-val' });
  const btnEl = h(
    'button',
    { class: 'dd-btn', type: 'button', id: `${id}-btn`, 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': `${id}-list`, 'data-fk': fk },
    h('span', { class: 'dd-cap', id: `${id}-cap` }, caption),
    val,
    h('i', { class: 'dd-caret', 'aria-hidden': 'true' }),
  );
  btnEl.setAttribute('aria-labelledby', `${id}-cap ${id}-btn`);
  const list = h('div', { class: 'dd-list', id: `${id}-list`, role: 'listbox', 'aria-labelledby': `${id}-cap`, tabindex: '-1' });
  const el = h('div', { class: 'dd' }, btnEl, list);
  const opts = () => [...list.querySelectorAll<HTMLElement>('[role="option"]')];
  const isOpen = () => el.classList.contains('open');

  const render = () => {
    const cur = choices.find((c) => c.value === value) ?? choices[0];
    val.replaceChildren(...(cur?.icon ? [cur.icon()] : []), h('span', {}, cur?.label ?? ''));
    list.replaceChildren(
      ...choices.map((c, i) => {
        const o = h(
          'div',
          { class: `dd-opt${c.divider ? ' div' : ''}${c.none ? ' none' : ''}`, role: 'option', id: `${id}-o${i}`, 'aria-selected': c.value === value ? 'true' : 'false', tabindex: isOpen() ? '0' : '-1', 'data-fk': `${fk}:${c.value}`, 'data-v': c.value },
          ...(c.icon ? [c.icon()] : []),
          h('span', { class: 'dd-l' }, c.label),
          c.count !== undefined ? h('small', {}, c.count) : null,
        );
        o.addEventListener('click', (e) => {
          e.stopPropagation();
          pick(c.value);
        });
        return o;
      }),
    );
  };
  const pick = (v: string) => {
    close(true);
    audio.sfx('sfx_click');
    if (v === value) return;
    value = v;
    render();
    onPick(v);
  };
  // a press outside closes the list and does nothing else (as a native list's does): its click is swallowed
  const swallow = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  const onOutside = (e: Event) => {
    if (el.contains(e.target as Node)) return;
    close(false);
    document.addEventListener('click', swallow, { capture: true, once: true });
    // (a press that never became a click, a drag, mustn't eat the next one)
    setTimeout(() => document.removeEventListener('click', swallow, true), 600);
  };
  const open = (at: 'current' | 'first' | 'last' = 'current') => {
    if (isOpen()) return;
    openOne?.close(false);
    openOne = me;
    el.classList.add('open');
    btnEl.setAttribute('aria-expanded', 'true');
    for (const o of opts()) o.tabIndex = 0;
    audio.sfx('sfx_click');
    const all = opts();
    const target = at === 'first' ? all[0] : at === 'last' ? all[all.length - 1] : (all.find((o) => o.getAttribute('aria-selected') === 'true') ?? all[0]);
    target?.focus({ preventScroll: true });
    // (the list scrolls itself to the choice, not the window behind it)
    if (target) list.scrollTop = target.offsetTop - (list.clientHeight - target.offsetHeight) / 2;
    // (after this press: the press that opened it mustn't close it; nor if it closed again meanwhile)
    setTimeout(() => {
      if (isOpen()) document.addEventListener('pointerdown', onOutside, true);
    }, 0);
  };
  const close = (focusButton = false) => {
    if (!isOpen()) return;
    el.classList.remove('open');
    btnEl.setAttribute('aria-expanded', 'false');
    for (const o of opts()) o.tabIndex = -1;
    document.removeEventListener('pointerdown', onOutside, true);
    if (openOne === me) openOne = null;
    if (focusButton) btnEl.focus({ preventScroll: true });
  };

  btnEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen()) close(true);
    else open();
  });
  btnEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open(e.key === 'ArrowUp' && !choices.some((c) => c.value === value) ? 'last' : 'current');
    }
  });
  let typed = '';
  let typedAt = 0;
  list.addEventListener('keydown', (e) => {
    const all = opts();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => all[Math.max(0, Math.min(all.length - 1, n))]?.focus();
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home' || e.key === 'PageUp') go(0);
    else if (e.key === 'End' || e.key === 'PageDown') go(all.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') {
      const v = all[i]?.dataset.v;
      if (v !== undefined) pick(v);
    } else if (e.key === 'Escape') close(true);
    else if (e.key === 'Tab') {
      close(false);
      return;
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      // type to jump: the next choice starting with what's been typed (a pause starts over)
      const now = performance.now();
      typed = now - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
      typedAt = now;
      const from = typed.length > 1 ? i : i + 1;
      const n = all.length;
      for (let k = 0; k < n; k++) {
        const o = all[(from + k + n) % n];
        if (o.querySelector('.dd-l')?.textContent?.toLowerCase().startsWith(typed)) {
          o.focus();
          break;
        }
      }
    } else return;
    // (handled here: not the window's keys, not the page's scroll)
    e.preventDefault();
    e.stopPropagation();
  });
  // focus leaving it (a controller moving off, a click elsewhere) closes it
  el.addEventListener('focusout', (e) => {
    const to = (e as FocusEvent).relatedTarget as Node | null;
    if (to && !el.contains(to)) close(false);
  });

  const me: Dropdown = {
    el,
    set(c, v) {
      choices = c;
      value = v;
      const keep = isOpen() ? (document.activeElement as HTMLElement | null)?.dataset.v : undefined;
      render();
      if (keep !== undefined) opts().find((o) => o.dataset.v === keep)?.focus({ preventScroll: true });
    },
    close,
  };
  return me;
}
