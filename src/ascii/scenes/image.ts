import type { Grid, Scene } from '../types';

/**
 * Pixel-art / image → ASCII. Samples an image's luminance onto the grid,
 * then animates it with a gentle shimmer. Put sprites in /public/art/.
 */
export function imageScene(src: string, opts: { fit?: 'contain' | 'cover'; invert?: boolean } = {}): Scene {
  let lum: Float32Array | null = null;
  let img: HTMLImageElement | null = null;

  const load = () =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.decoding = 'async';
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = src;
    });

  const sample = (grid: Grid, image: HTMLImageElement) => {
    const { cols, rows } = grid;
    const c = document.createElement('canvas');
    c.width = cols;
    c.height = rows;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false; // keep pixel-art edges crisp

    // Cells are ~2:1, so compensate when fitting.
    const cellAspect = 2;
    const iw = image.width;
    const ih = image.height / cellAspect;
    const scale = (opts.fit === 'cover' ? Math.max : Math.min)(cols / iw, rows / ih);
    const w = iw * scale;
    const h = ih * scale;
    ctx.drawImage(image, (cols - w) / 2, (rows - h) / 2, w, h);

    const data = ctx.getImageData(0, 0, cols, rows).data;
    lum = new Float32Array(cols * rows);
    for (let i = 0; i < lum.length; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3] / 255;
      const l = ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * a;
      lum[i] = opts.invert ? 1 - l : l;
    }
  };

  return {
    name: `image:${src}`,
    async init(grid) {
      img ??= await load();
      sample(grid, img);
    },
    update({ cols, rows, field }, { t }) {
      if (!lum) return;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const shimmer = 0.08 * Math.sin(x * 0.3 + y * 0.2 + t * 2);
          field[i] = Math.max(0, Math.min(1, lum[i] + shimmer * lum[i]));
        }
      }
    },
  };
}
