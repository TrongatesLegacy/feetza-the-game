// Experiment (Node prebuild, stage B): an inert DOM, just enough for the modules the prebuild page loads besides the
// painters to load in Node: src/main.ts's own imports (src/ui/ui.ts builds the HUD's elements as it loads) and
// src/scenes/GameScene.ts. Chrome's page loads them, so what their top levels do (a hook registered, a table built,
// functions of the painters' modules run) is part of the state the painters run in, and part of the coverage the
// prebuild's deps are worked out from (scripts/prebuild/deps.mjs: a function run at load makes an import of it
// count). Nothing here is laid out or drawn: elements keep their attributes, children and listeners, and measure as
// the page's 1920 × 1080 window (or nothing).

const noop = () => {};

class ClassList {
  constructor(el) {
    this.el = el;
  }
  get set() {
    return new Set(String(this.el.className || '').split(/\s+/).filter(Boolean));
  }
  add(...c) {
    const s = this.set;
    for (const x of c) s.add(x);
    this.el.className = [...s].join(' ');
  }
  remove(...c) {
    const s = this.set;
    for (const x of c) s.delete(x);
    this.el.className = [...s].join(' ');
  }
  toggle(c, force) {
    const on = force ?? !this.set.has(c);
    if (on) this.add(c);
    else this.remove(c);
    return on;
  }
  contains(c) {
    return this.set.has(c);
  }
  replace(a, b) {
    if (!this.contains(a)) return false;
    this.remove(a);
    this.add(b);
    return true;
  }
}

/** A style declaration: any property, plus setProperty / getPropertyValue / removeProperty and cssText. */
function style() {
  const m = new Map();
  const api = {
    setProperty: (k, v) => m.set(k, String(v)),
    getPropertyValue: (k) => m.get(k) ?? '',
    removeProperty: (k) => (m.delete(k), ''),
  };
  return new Proxy(api, {
    get: (t, k) => (k in t ? t[k] : k === 'cssText' ? [...m].map(([a, b]) => `${a}: ${b}`).join('; ') : typeof k === 'string' ? (m.get(k) ?? '') : undefined),
    set: (_t, k, v) => (k === 'cssText' ? m.clear() : m.set(k, String(v)), true),
  });
}

export class Node_ {
  constructor() {
    this.childNodes = [];
    this.parentNode = null;
    this.listeners = new Map();
  }
  get children() {
    return this.childNodes.filter((c) => c instanceof Element_);
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get lastChild() {
    return this.childNodes.at(-1) ?? null;
  }
  get firstElementChild() {
    return this.children[0] ?? null;
  }
  get lastElementChild() {
    return this.children.at(-1) ?? null;
  }
  get childElementCount() {
    return this.children.length;
  }
  get parentElement() {
    return this.parentNode instanceof Element_ ? this.parentNode : null;
  }
  get isConnected() {
    return false;
  }
  get nextSibling() {
    const p = this.parentNode?.childNodes;
    return p ? (p[p.indexOf(this) + 1] ?? null) : null;
  }
  get previousSibling() {
    const p = this.parentNode?.childNodes;
    return p ? (p[p.indexOf(this) - 1] ?? null) : null;
  }
  get nextElementSibling() {
    let n = this.nextSibling;
    while (n && !(n instanceof Element_)) n = n.nextSibling;
    return n;
  }
  get previousElementSibling() {
    let n = this.previousSibling;
    while (n && !(n instanceof Element_)) n = n.previousSibling;
    return n;
  }
  get textContent() {
    return this.childNodes.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.replaceChildren(String(v ?? ''));
  }
  static wrap(c) {
    return c instanceof Node_ ? c : new Text_(String(c));
  }
  insertBefore(c, ref) {
    const n = Node_.wrap(c);
    if (n instanceof Fragment_) {
      for (const x of [...n.childNodes]) this.insertBefore(x, ref);
      return n;
    }
    n.parentNode?.removeChild(n);
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    if (i < 0) this.childNodes.push(n);
    else this.childNodes.splice(i, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(c) {
    return this.insertBefore(c, null);
  }
  append(...cs) {
    for (const c of cs) this.appendChild(c);
  }
  prepend(...cs) {
    const first = this.firstChild;
    for (const c of cs) this.insertBefore(c, first);
  }
  removeChild(c) {
    const i = this.childNodes.indexOf(c);
    if (i >= 0) this.childNodes.splice(i, 1);
    c.parentNode = null;
    return c;
  }
  replaceChild(n, old) {
    this.insertBefore(n, old);
    return this.removeChild(old);
  }
  replaceChildren(...cs) {
    for (const c of [...this.childNodes]) this.removeChild(c);
    this.append(...cs);
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  before(...cs) {
    for (const c of cs) this.parentNode?.insertBefore(c, this);
  }
  after(...cs) {
    const p = this.parentNode;
    if (!p) return;
    let ref = this.nextSibling;
    for (const c of cs) p.insertBefore(c, ref), (ref = Node_.wrap(c).nextSibling);
  }
  replaceWith(...cs) {
    this.before(...cs);
    this.remove();
  }
  contains(n) {
    for (let x = n; x; x = x.parentNode) if (x === this) return true;
    return false;
  }
  cloneNode(deep = false) {
    const c = Object.create(Object.getPrototypeOf(this));
    Object.assign(c, this, { childNodes: [], parentNode: null, listeners: new Map() });
    if (this instanceof Element_) {
      c.attrs = new Map(this.attrs);
      c.style = style();
      c.dataset = { ...this.dataset };
      c.classList = new ClassList(c);
    }
    if (deep) for (const x of this.childNodes) c.appendChild(x.cloneNode(true));
    return c;
  }
  addEventListener(t, fn) {
    if (!this.listeners.has(t)) this.listeners.set(t, new Set());
    this.listeners.get(t).add(fn);
  }
  removeEventListener(t, fn) {
    this.listeners.get(t)?.delete(fn);
  }
  dispatchEvent() {
    return true;
  }
}

class Text_ extends Node_ {
  constructor(s) {
    super();
    this.data = s;
    this.nodeType = 3;
  }
  get textContent() {
    return this.data;
  }
  set textContent(v) {
    this.data = String(v);
  }
  get nodeValue() {
    return this.data;
  }
}

class Fragment_ extends Node_ {
  constructor() {
    super();
    this.nodeType = 11;
  }
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
}

const rect = () => ({ left: 0, top: 0, x: 0, y: 0, width: 0, height: 0, right: 0, bottom: 0 });

export class Element_ extends Node_ {
  constructor(tag) {
    super();
    this.tagName = String(tag).toUpperCase();
    this.nodeName = this.tagName;
    this.localName = String(tag).toLowerCase();
    this.nodeType = 1;
    this.attrs = new Map();
    this.style = style();
    this.dataset = {};
    this.classList = new ClassList(this);
    this.className = '';
    this.id = '';
    this.hidden = false;
    this.disabled = false;
    this.value = '';
    this.checked = false;
    this.tabIndex = -1;
    this.title = '';
    this.scrollTop = 0;
    this.scrollLeft = 0;
  }
  setAttribute(k, v) {
    if (k === 'class') this.className = String(v);
    else if (k === 'id') this.id = String(v);
    else this.attrs.set(k, String(v));
  }
  getAttribute(k) {
    return k === 'class' ? this.className || null : k === 'id' ? this.id || null : (this.attrs.get(k) ?? null);
  }
  hasAttribute(k) {
    return this.getAttribute(k) !== null;
  }
  removeAttribute(k) {
    if (k === 'class') this.className = '';
    else this.attrs.delete(k);
  }
  toggleAttribute(k, force) {
    const on = force ?? !this.hasAttribute(k);
    if (on) this.setAttribute(k, '');
    else this.removeAttribute(k);
    return on;
  }
  get innerHTML() {
    return this.textContent;
  }
  set innerHTML(v) {
    // (not parsed: what the page's UI writes as HTML is only read by the page)
    this.replaceChildren();
    this.markup = String(v);
  }
  get innerText() {
    return this.textContent;
  }
  set innerText(v) {
    this.textContent = v;
  }
  get outerHTML() {
    return `<${this.localName}>${this.innerHTML}</${this.localName}>`;
  }
  insertAdjacentHTML() {}
  insertAdjacentElement(_where, el) {
    this.appendChild(el);
    return el;
  }
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
  getElementsByTagName() {
    return [];
  }
  getElementsByClassName() {
    return [];
  }
  closest() {
    return null;
  }
  matches() {
    return false;
  }
  getBoundingClientRect() {
    return rect();
  }
  getClientRects() {
    return [];
  }
  get clientWidth() {
    return 0;
  }
  get clientHeight() {
    return 0;
  }
  get offsetWidth() {
    return 0;
  }
  get offsetHeight() {
    return 0;
  }
  get scrollWidth() {
    return 0;
  }
  get scrollHeight() {
    return 0;
  }
  focus() {}
  blur() {}
  click() {}
  scrollIntoView() {}
  scrollTo() {}
  animate() {
    return { finished: Promise.resolve(), cancel: noop, finish: noop, play: noop, pause: noop, addEventListener: noop, onfinish: null };
  }
  getAnimations() {
    return [];
  }
  attachShadow() {
    return new Fragment_();
  }
  setPointerCapture() {}
  releasePointerCapture() {}
  requestFullscreen() {
    return Promise.resolve();
  }
  showModal() {}
  close() {}
  play() {
    return Promise.resolve();
  }
  pause() {}
  load() {}
}

/** The document's element methods and nodes, over the shim's own document (which keeps its canvas element). */
export function installDom(g, doc) {
  const html = new Element_('html');
  const head = new Element_('head');
  const body = new Element_('body');
  html.append(head, body);
  const make = doc.createElement;
  Object.assign(doc, {
    createElement: (tag) => (String(tag).toLowerCase() === 'canvas' ? make(tag) : new Element_(tag)),
    createElementNS: (_ns, tag) => doc.createElement(tag),
    createTextNode: (s) => new Text_(String(s)),
    createDocumentFragment: () => new Fragment_(),
    createComment: () => new Text_(''),
    documentElement: html,
    head,
    body,
    activeElement: body,
    fullscreenElement: null,
    pointerLockElement: null,
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementsByTagName: () => [],
    getElementsByClassName: () => [],
    elementFromPoint: () => null,
    hasFocus: () => true,
    exitFullscreen: () => Promise.resolve(),
  });
  g.Node = Node_;
  g.Element = Element_;
  g.HTMLElement = Element_;
  g.Text = Text_;
  g.DocumentFragment = Fragment_;
  for (const n of ['HTMLDivElement', 'HTMLSpanElement', 'HTMLButtonElement', 'HTMLInputElement', 'HTMLImageElement', 'HTMLAnchorElement', 'HTMLSelectElement', 'HTMLDialogElement', 'HTMLVideoElement', 'HTMLAudioElement', 'SVGElement'])
    g[n] ??= class extends Element_ {};
  g.getComputedStyle ??= () => style();
  g.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  g.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
  g.MutationObserver ??= class {
    observe() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
}
