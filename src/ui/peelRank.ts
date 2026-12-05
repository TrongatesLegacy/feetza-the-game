// A peel's rank in the Peel Locker: its grade's badge (a thumbnail's corner, the detail view, the Rank filter) and its
// role's mark (the detail view, the Type filter). The grades and roles are src/game/peelRanks.ts's. The badges'
// materials and motion are in peelRank.css (.rk-*): EX holographic, slowly shifting, with a soft glow; S gold with a
// shimmer sweep every few seconds; A silver with a faint glint along its edge; B bronze, C steel and D plain, still.
// Only EX, S and A move, and none of them with reduced motion.

import { PEEL_ROLES, type PeelGrade, type PeelRole } from '../game/peelRanks';
import { h } from './ui';
import './peelRank.css';

const GRADE_WORDS: Record<PeelGrade, string> = {
  EX: 'EX rank: the very best of every peel',
  S: 'S rank',
  A: 'A rank',
  B: 'B rank',
  C: 'C rank',
  D: 'D rank',
};

/** A grade's badge. `where` sizes it: a thumbnail's corner, a filter's list or the detail view. */
export function rankBadge(g: PeelGrade, where: 'tile' | 'opt' | 'detail', role?: PeelRole): HTMLElement {
  const words = role && g !== 'EX' ? `${GRADE_WORDS[g]} among ${roleName(role)} peels` : GRADE_WORDS[g];
  return h(
    'span',
    { class: `rk rk-${g.toLowerCase()} rk-at-${where}`, role: 'img', 'aria-label': words, title: words },
    // (the sheen and the glint are their own layers, so the letters stay crisp over them)
    h('i', { class: 'rk-fx', 'aria-hidden': 'true' }),
    h('b', { 'aria-hidden': 'true' }, g),
  );
}

export const roleName = (r: PeelRole): string => PEEL_ROLES.find(([k]) => k === r)?.[1] ?? r;

/** Each role's mark, drawn on a 20-unit square in the ink colour: a fist's burst, a shield, a swirl, a coin. */
const ROLE_SVG: Record<PeelRole, string> = {
  attack: '<path d="M10 1.5l2.2 5 5.3-1.6-3 4.6 4 3.6-5.4.6.1 5.4-3.2-4.3-3.2 4.3.1-5.4L1.5 13l4-3.6-3-4.6 5.3 1.6z"/>',
  defence: '<path d="M10 1.8l7 2.6v5.2c0 4.6-3 7.6-7 8.8-4-1.2-7-4.2-7-8.8V4.4z"/><path d="M10 4.6v11.2c2.6-1 4.4-3.1 4.4-6.2V6.3z" fill="rgba(255,255,255,.45)"/>',
  control: '<path d="M10 2.2a7.8 7.8 0 1 0 7.8 7.8h-2.6A5.2 5.2 0 1 1 10 4.8a3.4 3.4 0 1 1-3.4 3.4h-2a5.4 5.4 0 1 0 5.4-5.4z"/>',
  economy: '<circle cx="10" cy="10" r="8"/><path d="M10.9 5h-1.8v1.2c-1.5.3-2.5 1.3-2.5 2.6 0 1.6 1.3 2.2 2.8 2.6 1 .3 1.4.5 1.4 1 0 .4-.4.7-1.2.7-.9 0-1.8-.3-2.5-.8l-.7 1.6c.7.5 1.6.8 2.7.9V16h1.8v-1.3c1.5-.3 2.5-1.3 2.5-2.7 0-1.6-1.2-2.3-2.8-2.7-1-.3-1.4-.5-1.4-.9 0-.4.4-.6 1-.6.8 0 1.5.2 2.1.6l.6-1.6c-.6-.4-1.3-.6-2-.7z" fill="#fff8e6"/>',
};

/** A role's mark (decorative: its name is always beside it). */
export function roleIcon(r: PeelRole): HTMLElement {
  const s = h('span', { class: `role-ico role-${r}`, 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor">${ROLE_SVG[r]}</svg>`;
  return s;
}

/** The detail view's chip: the grade's badge and the role ("S · Attack"). */
export function rankChip(g: PeelGrade, r: PeelRole): HTMLElement {
  const words = g === 'EX' ? `EX rank, ${roleName(r)}: among the very best of every peel` : `${g} rank among ${roleName(r)} peels`;
  return h('span', { class: `chip rank-chip role-${r}`, title: words, 'aria-label': words }, rankBadge(g, 'detail', r), roleIcon(r), h('span', { 'aria-hidden': 'true' }, roleName(r)));
}
