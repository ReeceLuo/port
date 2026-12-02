/** Minimal types for the parts of the untyped ascii-magic-art package this site uses. */
declare module 'ascii-magic-art/runtime/player.js' {
  export function play(
    pre: HTMLElement,
    mod: { meta: Record<string, unknown>; default: () => (t: number) => unknown },
    opts?: {
      speed?: number;
      still?: boolean;
      look?: { look?: string; size?: number; density?: number; steps?: number; gamma?: number; mono?: boolean };
    },
  ): () => void;
}
declare module 'ascii-magic-art/runtime/canvas.js' {
  export const CELL_W: number;
}
declare module 'ascii-magic-art/lib/kit.js' {
  export const KEYS: string;
  export function clamp(v: number, a?: number, b?: number): number;
}
