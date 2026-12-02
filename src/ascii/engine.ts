import type { EngineOptions, FrameInfo, Grid, Scene } from './types';
import { RAMPS } from './ramps';

const DEFAULTS: Required<Omit<EngineOptions, 'color'>> = {
  ramp: RAMPS.classic,
  fontSize: 14,
  lineHeight: 1.0,
  fps: 24,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
};

/**
 * Renders a Scene to a <canvas> as ASCII.
 * Perf notes: one fillText per *row* (not per cell), fixed fps cap,
 * pauses when the tab is hidden or the canvas is offscreen, and renders a single
 * static frame when the user prefers reduced motion.
 */
export class AsciiEngine {
  private ctx: CanvasRenderingContext2D;
  private opts: Required<Omit<EngineOptions, 'color'>> & { color?: string };
  private grid: Grid = { cols: 0, rows: 0, field: new Float32Array(0) };
  private cellW = 0;
  private cellH = 0;
  private raf = 0;
  private running = false;
  private visible = true;
  private start = performance.now();
  private last = 0;
  private pointer: FrameInfo['pointer'] = null;
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private cleanup: Array<() => void> = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private scene: Scene,
    options: EngineOptions = {},
  ) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('2D canvas not supported');
    this.ctx = ctx;
    this.opts = { ...DEFAULTS, ...options };
  }

  async mount() {
    await this.resize();
    this.listen();
    if (this.reducedMotion.matches) this.renderOnce();
    else this.play();
  }

  destroy() {
    this.pause();
    this.cleanup.forEach((fn) => fn());
    this.cleanup = [];
  }

  async setScene(scene: Scene) {
    this.scene = scene;
    await this.scene.init?.(this.grid);
    if (!this.running) this.renderOnce();
  }

  play() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  // ---------------------------------------------------------------- internals

  private tick = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const interval = 1000 / this.opts.fps;
    const elapsed = now - this.last;
    if (elapsed < interval || !this.visible) return;
    this.last = now - (elapsed % interval);
    this.frame(now, elapsed / 1000);
  };

  private renderOnce() {
    this.frame(performance.now(), 0);
  }

  private frame(now: number, dt: number) {
    this.scene.update(this.grid, { t: (now - this.start) / 1000, dt, pointer: this.pointer });
    this.draw();
  }

  private draw() {
    const { ctx, grid, cellH } = this;
    const { cols, rows, field } = grid;
    const ramp = this.opts.ramp;
    const max = ramp.length - 1;
    const dpr = window.devicePixelRatio || 1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = this.opts.color ?? this.cssVar('--ascii-fg', '#888');

    let line = '';
    for (let y = 0; y < rows; y++) {
      line = '';
      const o = y * cols;
      for (let x = 0; x < cols; x++) {
        const v = field[o + x];
        line += ramp[Math.max(0, Math.min(max, (v * max + 0.5) | 0))];
      }
      ctx.fillText(line, 0, y * cellH);
    }
  }

  private async resize() {
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    const { fontSize, lineHeight, fontFamily } = this.opts;
    this.ctx.font = `${fontSize}px ${fontFamily}`;
    this.ctx.textBaseline = 'top';
    this.cellW = this.ctx.measureText('M').width;
    this.cellH = fontSize * lineHeight;

    const cols = Math.ceil(width / this.cellW);
    const rows = Math.ceil(height / this.cellH);
    this.grid = { cols, rows, field: new Float32Array(cols * rows) };
    await this.scene.init?.(this.grid);
  }

  private listen() {
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(async () => {
        await this.resize();
        if (!this.running) this.renderOnce();
      }, 150);
    });
    ro.observe(this.canvas);

    const io = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
    io.observe(this.canvas);

    const onVisibility = () => (document.hidden ? this.pause() : !this.reducedMotion.matches && this.play());
    document.addEventListener('visibilitychange', onVisibility);

    const onMotion = () => (this.reducedMotion.matches ? (this.pause(), this.renderOnce()) : this.play());
    this.reducedMotion.addEventListener('change', onMotion);

    const onPointer = (e: PointerEvent) =>
      (this.pointer = { x: e.clientX / this.cellW, y: e.clientY / this.cellH });
    const onLeave = () => (this.pointer = null);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    this.cleanup.push(
      () => ro.disconnect(),
      () => io.disconnect(),
      () => clearTimeout(resizeTimer),
      () => document.removeEventListener('visibilitychange', onVisibility),
      () => this.reducedMotion.removeEventListener('change', onMotion),
      () => window.removeEventListener('pointermove', onPointer),
      () => document.removeEventListener('pointerleave', onLeave),
    );
  }

  private cssVar(name: string, fallback: string) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }
}
