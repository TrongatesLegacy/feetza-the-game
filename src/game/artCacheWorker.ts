// The art cache's encoder (src/game/artCache.ts): canvases handed over as snapshots (ImageBitmaps) are read back and
// encoded as PNG here, off the main thread. Reading a canvas the GPU draws back blocks until the GPU catches up: on the
// main thread each read was 20-70 ms, and a foot's two or three in one idle moment were the long task just after the
// shop's deal (Epic run 10). The pixels go the same way as on the main thread: read as getImageData reads them, then
// encoded from a copy put back with putImageData, so the PNG decodes to exactly the pixels drawn.

interface Job {
  id: number;
  bitmaps: ImageBitmap[];
}

function encode(b: ImageBitmap): Promise<Blob | null> {
  try {
    const c = new OffscreenCanvas(b.width, b.height);
    const x = c.getContext('2d')!;
    x.globalCompositeOperation = 'copy';
    try {
      x.drawImage(b, 0, 0);
    } finally {
      b.close();
    }
    const copy = new OffscreenCanvas(c.width, c.height);
    copy.getContext('2d')!.putImageData(x.getImageData(0, 0, c.width, c.height), 0, 0);
    return copy.convertToBlob({ type: 'image/png' }).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

self.onmessage = async (e: MessageEvent<Job>) => {
  const blobs: (Blob | null)[] = [];
  // one at a time: the worker's memory holds one canvas's pixels, not a foot's every canvas
  for (const b of e.data.bitmaps) blobs.push(await encode(b));
  self.postMessage({ id: e.data.id, blobs });
};
