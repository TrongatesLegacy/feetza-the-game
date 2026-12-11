// Pictures that cost a draw to make, in a long scrolling grid: a pizza's portrait is painted and encoded as a PNG (about
// 9 ms), and the Pizzeria's and the Pizzapedia's pizza grids hold every pizza (181), so making them all as the grid was
// built held the page for a second and a half. Here each picture is made as its image comes near the scroller's view,
// the ones on screen first, a few each frame (about 8 ms of drawing, then the frame is given back). A picture made
// already (`ready`: a cache hit) goes in at once. Until then the image holds a transparent pixel: its CSS gives it its
// size, so nothing moves when the pictures fill in.

/** A transparent pixel: an image's stand-in until its picture is made. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Drawing given to pictures in a frame (ms) before it's given back. */
const FRAME_MS = 8;

export interface LazyImgs {
  /** An image whose picture is `make()`, made once it comes near the view (at once when `ready`). */
  img(attrs: Record<string, string>, make: () => string, ready: boolean): HTMLImageElement;
  /** Forget the images asked for so far (the grid is being built again). */
  reset(): void;
}

/** Lazy pictures for the images in one scroller (`root`, the element that scrolls them). */
export function lazyImgs(root: HTMLElement): LazyImgs {
  const makes = new WeakMap<HTMLImageElement, () => string>();
  const queue: HTMLImageElement[] = [];
  let pumping = false;
  const onScreen = (img: HTMLImageElement): boolean => {
    const b = root.getBoundingClientRect();
    const r = img.getBoundingClientRect();
    return r.bottom > b.top && r.top < b.bottom;
  };
  const step = (): void => {
    const t0 = performance.now();
    try {
      while (queue.length && performance.now() - t0 < FRAME_MS) {
        // (a grid built again drops its old images)
        for (let i = queue.length - 1; i >= 0; i--) if (!queue[i].isConnected) queue.splice(i, 1);
        if (!queue.length) break;
        const img = queue.splice(Math.max(0, queue.findIndex(onScreen)), 1)[0];
        io.unobserve(img);
        img.src = makes.get(img)!();
      }
    } finally {
      // (one picture failing leaves its image blank, not the rest of the grid)
      if (queue.length) requestAnimationFrame(step);
      else pumping = false;
    }
  };
  // an image is queued while it's near the view and taken off again if it's scrolled away before its turn
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const img = e.target as HTMLImageElement;
        const at = queue.indexOf(img);
        if (e.isIntersecting && at < 0) queue.push(img);
        else if (!e.isIntersecting && at >= 0) queue.splice(at, 1);
      }
      if (queue.length && !pumping) {
        pumping = true;
        requestAnimationFrame(step);
      }
    },
    { root, rootMargin: '300px' },
  );
  return {
    img(attrs, make, ready) {
      const img = document.createElement('img');
      for (const [k, v] of Object.entries(attrs)) img.setAttribute(k, v);
      if (ready) img.src = make();
      else {
        img.src = BLANK;
        makes.set(img, make);
        io.observe(img);
      }
      return img;
    },
    reset() {
      io.disconnect();
      queue.length = 0;
    },
  };
}
