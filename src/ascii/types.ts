/** A grid of cells the engine hands to a scene each frame. */
export interface Grid {
  cols: number;
  rows: number;
  /** Row-major brightness buffer, length = cols * rows, values 0..1. */
  field: Float32Array;
}

export interface FrameInfo {
  /** Seconds since the engine started. */
  t: number;
  /** Seconds since last frame. */
  dt: number;
  /** Pointer position in grid cells, or null when outside the window. */
  pointer: { x: number; y: number } | null;
}

/**
 * A Scene is pure "what" — it writes brightness into grid.field.
 * The engine owns the "how": ramp mapping, drawing, timing, resize, pausing.
 */
export interface Scene {
  name: string;
  /** Called on start and on every resize. Allocate per-size state here. */
  init?(grid: Grid): void | Promise<void>;
  /** Fill grid.field for this frame. */
  update(grid: Grid, frame: FrameInfo): void;
}

export interface EngineOptions {
  /** Character ramp, darkest → brightest. */
  ramp?: string;
  /** Cell font size in CSS px. */
  fontSize?: number;
  /** Line height multiplier relative to fontSize. */
  lineHeight?: number;
  /** Frame cap — ASCII looks better (and is cheaper) at low fps. */
  fps?: number;
  /** CSS color for glyphs; read from --ascii-fg by default. */
  color?: string;
  fontFamily?: string;
}
