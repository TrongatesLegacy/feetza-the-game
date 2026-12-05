// The browser's Array.prototype.sort, comparison for comparison, for the Node sim (scripts/sim/node.mjs installs it).
//
// No comparator in the game draws from the gameplay stream any more (a random tie-break is drawn for each element
// before the sort: src/core/lanes.ts), so a sort gives the same order whichever engine runs it, and this only keeps the
// comparator's calls in Chrome's order too. It can't be exact: Chrome's own sort changes once its caller is hot (the
// JIT's sort scans for runs first, as Node's does), so a comparator that drew would draw a different number of times
// from one run to the next in the same Chrome. Node's
// V8 and Chrome's sort differently: Node's is V8's TimSort (a run found, short runs boosted by binary insertion, merged
// as runs pile up); Chrome's (158) sorts 15 elements or fewer by binary insertion alone, and merges runs by powersort's
// policy with CPython 3.14's minimum runs (the list split into 2^e nearly equal pieces). This is Chrome's, matched call
// for call (every pair compared, in order, and the result) on 1,200 arrays of 1 to 1,500 elements, with random,
// consistent, tied and part-sorted comparators: npm run sim:parity checks it against the Chrome it runs
// (scripts/sim/parity.mjs), so a Chrome that sorts differently is caught.
//
//   import { chromeSort } from './v8sort.mjs';  Array.prototype.sort = chromeSort;

/** Elements at or under this many are sorted by binary insertion alone. */
const SMALL = 15;
/** Galloping starts after this many wins in a row (V8's and CPython's kMinGallop). */
const MIN_GALLOP = 7;

/** Array.prototype.sort as Chrome's: the receiver sorted in place (undefined last, uncompared; holes after them). */
export function chromeSort(cmpArg) {
  const arr = this;
  if (cmpArg !== undefined && typeof cmpArg !== 'function') throw new TypeError('The comparison function must be either a function or undefined');
  const cmp =
    cmpArg ??
    ((x, y) => {
      const a = String(x);
      const b = String(y);
      return a < b ? -1 : a > b ? 1 : 0;
    });
  const a = [];
  let undef = 0;
  const len = arr.length >>> 0;
  for (let i = 0; i < len; i++) {
    if (!(i in arr)) continue;
    const v = arr[i];
    if (v === undefined) undef++;
    else a.push(v);
  }
  const n = a.length;
  const C = (x, y) => {
    const v = +cmp(x, y);
    return v !== v ? 0 : v;
  };
  if (n >= 2) {
    if (n <= SMALL) binaryInsertion(a, C, 0, 1, n);
    else sortRuns(a, C, n);
  }
  let k = 0;
  for (; k < n; k++) arr[k] = a[k];
  for (let u = 0; u < undef; u++) arr[k++] = undefined;
  for (; k < len; k++) delete arr[k];
  return arr;
}

function binaryInsertion(a, C, low, startArg, high) {
  let start = low === startArg ? startArg + 1 : startArg;
  for (; start < high; ++start) {
    let left = low;
    let right = start;
    const pivot = a[start];
    while (left < right) {
      const mid = left + ((right - left) >> 1);
      if (C(pivot, a[mid]) < 0) right = mid;
      else left = mid + 1;
    }
    for (let p = start; p > left; --p) a[p] = a[p - 1];
    a[left] = pivot;
  }
}

function countAndMakeRun(a, C, lowArg, high) {
  const low = lowArg + 1;
  if (low === high) return 1;
  let runLength = 2;
  const order0 = C(a[low], a[low - 1]);
  const desc = order0 < 0;
  let prev = a[low];
  for (let idx = low + 1; idx < high; ++idx) {
    const cur = a[idx];
    const order = C(cur, prev);
    if (desc) {
      if (order >= 0) break;
    } else if (order < 0) break;
    prev = cur;
    ++runLength;
  }
  if (desc) {
    let lo = lowArg;
    let hi = lowArg + runLength - 1;
    while (lo < hi) {
      const t = a[lo];
      a[lo++] = a[hi];
      a[hi--] = t;
    }
  }
  return runLength;
}

function gallopLeft(arr, C, key, base, length, hint) {
  let lastOfs = 0;
  let offset = 1;
  if (C(arr[base + hint], key) < 0) {
    const maxOfs = length - hint;
    while (offset < maxOfs) {
      if (C(arr[base + hint + offset], key) >= 0) break;
      lastOfs = offset;
      offset = (offset << 1) + 1;
      if (offset <= 0) offset = maxOfs;
    }
    if (offset > maxOfs) offset = maxOfs;
    lastOfs += hint;
    offset += hint;
  } else {
    const maxOfs = hint + 1;
    while (offset < maxOfs) {
      if (C(arr[base + hint - offset], key) < 0) break;
      lastOfs = offset;
      offset = (offset << 1) + 1;
      if (offset <= 0) offset = maxOfs;
    }
    if (offset > maxOfs) offset = maxOfs;
    const tmp = lastOfs;
    lastOfs = hint - offset;
    offset = hint - tmp;
  }
  lastOfs++;
  while (lastOfs < offset) {
    const m = lastOfs + ((offset - lastOfs) >> 1);
    if (C(arr[base + m], key) < 0) lastOfs = m + 1;
    else offset = m;
  }
  return offset;
}

function gallopRight(arr, C, key, base, length, hint) {
  let lastOfs = 0;
  let offset = 1;
  if (C(key, arr[base + hint]) < 0) {
    const maxOfs = hint + 1;
    while (offset < maxOfs) {
      if (C(key, arr[base + hint - offset]) >= 0) break;
      lastOfs = offset;
      offset = (offset << 1) + 1;
      if (offset <= 0) offset = maxOfs;
    }
    if (offset > maxOfs) offset = maxOfs;
    const tmp = lastOfs;
    lastOfs = hint - offset;
    offset = hint - tmp;
  } else {
    const maxOfs = length - hint;
    while (offset < maxOfs) {
      if (C(key, arr[base + hint + offset]) < 0) break;
      lastOfs = offset;
      offset = (offset << 1) + 1;
      if (offset <= 0) offset = maxOfs;
    }
    if (offset > maxOfs) offset = maxOfs;
    lastOfs += hint;
    offset += hint;
  }
  lastOfs++;
  while (lastOfs < offset) {
    const m = lastOfs + ((offset - lastOfs) >> 1);
    if (C(key, arr[base + m]) < 0) offset = m;
    else lastOfs = m + 1;
  }
  return offset;
}

/** TimSort's runs, merged by powersort's policy (CPython 3.14 listsort: found_new_run, minrun_next). */
function sortRuns(a, C, n) {
  const st = { minGallop: MIN_GALLOP };
  const runs = [];
  let low = 0;
  let remaining = n;
  // (the minimum runs: n split into 2^e nearly equal pieces)
  const e = n < 64 ? 0 : Math.floor(Math.log2(n)) + 1 - 6;
  const mask = (1 << e) - 1;
  let mrCur = 0;
  while (remaining !== 0) {
    let cur = countAndMakeRun(a, C, low, low + remaining);
    mrCur += n;
    const minRun = mrCur >> e;
    mrCur &= mask;
    if (cur < minRun) {
      const forced = Math.min(minRun, remaining);
      binaryInsertion(a, C, low, low + cur, low + forced);
      cur = forced;
    }
    if (runs.length) {
      const top = runs[runs.length - 1];
      const power = powerloop(top.base, top.len, cur, n);
      while (runs.length > 1 && runs[runs.length - 2].power > power) mergeAt(a, C, runs, runs.length - 2, st);
      runs[runs.length - 1].power = power;
    }
    runs.push({ base: low, len: cur, power: 0 });
    low += cur;
    remaining -= cur;
  }
  while (runs.length > 1) {
    let k = runs.length - 2;
    if (k > 0 && runs[k - 1].len < runs[k + 1].len) --k;
    mergeAt(a, C, runs, k, st);
  }
}

function powerloop(s1, n1, n2, n) {
  let result = 0;
  let a = 2 * s1 + n1;
  let b = a + n1 + n2;
  for (;;) {
    ++result;
    if (a >= n) {
      a -= n;
      b -= n;
    } else if (b >= n) break;
    a *= 2;
    b *= 2;
  }
  return result;
}

function mergeAt(a, C, runs, i, st) {
  let baseA = runs[i].base;
  let lengthA = runs[i].len;
  const baseB = runs[i + 1].base;
  let lengthB = runs[i + 1].len;
  runs[i].len = lengthA + lengthB;
  runs.splice(i + 1, 1);
  const k = gallopRight(a, C, a[baseB], baseA, lengthA, 0);
  baseA += k;
  lengthA -= k;
  if (lengthA === 0) return;
  lengthB = gallopLeft(a, C, a[baseA + lengthA - 1], baseB, lengthB, lengthB - 1);
  if (lengthB === 0) return;
  if (lengthA <= lengthB) mergeLow(a, C, baseA, lengthA, baseB, lengthB, st);
  else mergeHigh(a, C, baseA, lengthA, baseB, lengthB, st);
}

const MIN_GALLOP_WINS = 7;

function mergeLow(a, C, baseA, lengthAArg, baseB, lengthBArg, st) {
  let lengthA = lengthAArg;
  let lengthB = lengthBArg;
  const temp = a.slice(baseA, baseA + lengthA);
  let dest = baseA;
  let cursorTemp = 0;
  let cursorB = baseB;
  a[dest++] = a[cursorB++];
  const succeed = () => {
    for (let i = 0; i < lengthA; i++) a[dest + i] = temp[cursorTemp + i];
  };
  const copyB = () => {
    for (let i = 0; i < lengthB; i++) a[dest + i] = a[cursorB + i];
    a[dest + lengthB] = temp[cursorTemp];
  };
  if (--lengthB === 0) return succeed();
  if (lengthA === 1) return copyB();
  let minGallop = st.minGallop;
  for (;;) {
    let winsA = 0;
    let winsB = 0;
    for (;;) {
      if (C(a[cursorB], temp[cursorTemp]) < 0) {
        a[dest++] = a[cursorB++];
        ++winsB;
        --lengthB;
        winsA = 0;
        if (lengthB === 0) return succeed();
        if (winsB >= minGallop) break;
      } else {
        a[dest++] = temp[cursorTemp++];
        ++winsA;
        --lengthA;
        winsB = 0;
        if (lengthA === 1) return copyB();
        if (winsA >= minGallop) break;
      }
    }
    ++minGallop;
    let first = true;
    while (winsA >= MIN_GALLOP_WINS || winsB >= MIN_GALLOP_WINS || first) {
      first = false;
      minGallop = Math.max(1, minGallop - 1);
      st.minGallop = minGallop;
      winsA = gallopRight(temp, C, a[cursorB], cursorTemp, lengthA, 0);
      if (winsA > 0) {
        for (let i = 0; i < winsA; i++) a[dest + i] = temp[cursorTemp + i];
        dest += winsA;
        cursorTemp += winsA;
        lengthA -= winsA;
        if (lengthA === 1) return copyB();
        if (lengthA === 0) return succeed();
      }
      a[dest++] = a[cursorB++];
      if (--lengthB === 0) return succeed();
      winsB = gallopLeft(a, C, temp[cursorTemp], cursorB, lengthB, 0);
      if (winsB > 0) {
        for (let i = 0; i < winsB; i++) a[dest + i] = a[cursorB + i];
        dest += winsB;
        cursorB += winsB;
        lengthB -= winsB;
        if (lengthB === 0) return succeed();
      }
      a[dest++] = temp[cursorTemp++];
      if (--lengthA === 1) return copyB();
    }
    ++minGallop;
    st.minGallop = minGallop;
  }
}

function mergeHigh(a, C, baseA, lengthAArg, baseB, lengthBArg, st) {
  let lengthA = lengthAArg;
  let lengthB = lengthBArg;
  const temp = a.slice(baseB, baseB + lengthB);
  let dest = baseB + lengthB - 1;
  let cursorTemp = lengthB - 1;
  let cursorA = baseA + lengthA - 1;
  a[dest--] = a[cursorA--];
  const succeed = () => {
    for (let i = 0; i < lengthB; i++) a[dest - (lengthB - 1) + i] = temp[i];
  };
  const copyA = () => {
    dest -= lengthA;
    cursorA -= lengthA;
    for (let i = lengthA; i >= 1; i--) a[dest + i] = a[cursorA + i];
    a[dest] = temp[cursorTemp];
  };
  if (--lengthA === 0) return succeed();
  if (lengthB === 1) return copyA();
  let minGallop = st.minGallop;
  for (;;) {
    let winsA = 0;
    let winsB = 0;
    for (;;) {
      if (C(temp[cursorTemp], a[cursorA]) < 0) {
        a[dest--] = a[cursorA--];
        ++winsA;
        --lengthA;
        winsB = 0;
        if (lengthA === 0) return succeed();
        if (winsA >= minGallop) break;
      } else {
        a[dest--] = temp[cursorTemp--];
        ++winsB;
        --lengthB;
        winsA = 0;
        if (lengthB === 1) return copyA();
        if (winsB >= minGallop) break;
      }
    }
    ++minGallop;
    let first = true;
    while (winsA >= MIN_GALLOP_WINS || winsB >= MIN_GALLOP_WINS || first) {
      first = false;
      minGallop = Math.max(1, minGallop - 1);
      st.minGallop = minGallop;
      let k = gallopRight(a, C, temp[cursorTemp], baseA, lengthA, lengthA - 1);
      winsA = lengthA - k;
      if (winsA > 0) {
        dest -= winsA;
        cursorA -= winsA;
        for (let i = winsA; i >= 1; i--) a[dest + i] = a[cursorA + i];
        lengthA -= winsA;
        if (lengthA === 0) return succeed();
      }
      a[dest--] = temp[cursorTemp--];
      if (--lengthB === 1) return copyA();
      k = gallopLeft(temp, C, a[cursorA], 0, lengthB, lengthB - 1);
      winsB = lengthB - k;
      if (winsB > 0) {
        dest -= winsB;
        cursorTemp -= winsB;
        for (let i = winsB; i >= 1; i--) a[dest + i] = temp[cursorTemp + i];
        lengthB -= winsB;
        if (lengthB === 1) return copyA();
        if (lengthB === 0) return succeed();
      }
      a[dest--] = a[cursorA--];
      if (--lengthA === 0) return succeed();
    }
    ++minGallop;
    st.minGallop = minGallop;
  }
}
