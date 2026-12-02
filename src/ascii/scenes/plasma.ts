import type { Scene } from '../types';

/**
 * Dependency-free flowing field (layered sines). Cheap and smooth.
 * Pointer adds a soft ripple. Swap the math to change the mood.
 */
export const plasma: Scene = {
  name: 'plasma',
  update({ cols, rows, field }, { t, pointer }) {
    // Cells are ~2x taller than wide; scale y so shapes aren't squashed.
    const aspect = 2;
    for (let y = 0; y < rows; y++) {
      const ny = (y * aspect) / cols;
      for (let x = 0; x < cols; x++) {
        const nx = x / cols;
        let v =
          Math.sin(nx * 8 + t * 0.6) +
          Math.sin((nx + ny) * 6 - t * 0.4) +
          Math.sin(Math.hypot(nx - 0.5, ny - 0.5) * 12 - t * 0.8);
        if (pointer) {
          const d = Math.hypot(x - pointer.x, (y - pointer.y) * aspect);
          v += Math.max(0, 1 - d / 18) * Math.sin(d * 0.6 - t * 4) * 1.5;
        }
        // map roughly [-3, 3] → [0, 1], then bias toward dark so text stays readable
        const n = (v + 3) / 6;
        field[y * cols + x] = n * n * 0.85;
      }
    }
  },
};
