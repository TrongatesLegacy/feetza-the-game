#!/bin/sh
# Keeps the main checkout's packs (public/packs) current, so a new worktree's prebuild starts from them (run.mjs seeds
# a worktree that has none from the main checkout's) and paints only what its branch changed.
#
# Run by the main checkout's post-merge hook after each merge to main (install it once with
# `sh scripts/prebuild/refresh-main.sh --install`), in the background: one at a time (a lock), at low priority, two
# pages at once, on ports apart from the agents' (Vite 5950-5999, CDP 9960-9999). If main moved on while it ran, it runs
# again. The log is .prebuild/refresh.log. Only in the main checkout, on main; nothing on CI.
set -u
top=$(git rev-parse --show-toplevel) || exit 0
main=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
cd "$top" || exit 0

if [ "${1:-}" = "--install" ]; then
  hook="$main/.git/hooks/post-merge"
  printf '#!/bin/sh\n# (scripts/prebuild/refresh-main.sh --install)\n[ "$(git rev-parse --show-toplevel)" = "%s" ] && nohup sh scripts/prebuild/refresh-main.sh >/dev/null 2>&1 &\nexit 0\n' "$main" > "$hook"
  chmod +x "$hook"
  echo "installed $hook"
  exit 0
fi

[ -n "${CI:-}" ] && exit 0
[ "$top" = "$main" ] || exit 0
[ "$(git rev-parse --abbrev-ref HEAD)" = main ] || exit 0
mkdir -p .prebuild
lock=.prebuild/refresh.lock
mkdir "$lock" 2>/dev/null || exit 0
trap 'rmdir "$lock"' EXIT INT TERM
while :; do
  head=$(git rev-parse HEAD)
  echo "[refresh] $(date '+%F %T') packs for $head" >> .prebuild/refresh.log
  FEETZA_VITE_PORTS=5950-5999 FEETZA_CDP_PORTS=9960-9999 nice -n 15 node scripts/prebuild/run.mjs --jobs 2 >> .prebuild/refresh.log 2>&1
  echo "[refresh] $(date '+%F %T') done ($?)" >> .prebuild/refresh.log
  [ "$(git rev-parse HEAD)" = "$head" ] && break
done
