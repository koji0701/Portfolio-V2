import { ORB_INK, orbDot } from "./orb";

export const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

export const CELL_PX = 3;
// Breathing room so no dot lands on a rail or the divider below.
export const GUTTER_PX = 4;
const ALPHA = 0.38;
const MAX_DENSITY = 0.19;
// Never dropping below the lowest Bayer level keeps one cell per 4×4 block lit,
// which is what turns the dither's sparse end into an even dot grid.
const FLOOR = 1 / 16;
const CLEAR_RADIUS = 0.5;
const FADE = 0.6;

function density(x: number, y: number, cols: number, rows: number): number {
  const dx = (x - cols / 2) / (cols * 0.55);
  const dy = (y - rows / 2) / (rows * 0.75);
  const ramp = Math.min(1, Math.max(0, (Math.hypot(dx, dy) - CLEAR_RADIUS) / FADE));
  return Math.max(FLOOR, ramp * MAX_DENSITY);
}

export type Layout = { cols: number; rows: number; left: number; top: number };

// Row and column 0 always carry grid dots; snapping the count to 4k + 1 makes the
// last row and column carry them too, so the pattern closes evenly on every side.
function snapToGrid(cells: number): number {
  return cells < 1 ? 0 : Math.floor((cells - 1) / 4) * 4 + 1;
}

export function layout(width: number, height: number): Layout {
  const cols = snapToGrid(Math.floor((width - 2 * GUTTER_PX) / CELL_PX));
  const rows = snapToGrid(Math.floor((height - 2 * GUTTER_PX) / CELL_PX));
  return {
    cols,
    rows,
    left: Math.round((width - cols * CELL_PX) / 2),
    top: Math.round((height - rows * CELL_PX) / 2),
  };
}

export function isLit(x: number, y: number, cols: number, rows: number): boolean {
  return density(x, y, cols, rows) > (BAYER4[y % 4]![x % 4]! + 0.5) / 16;
}

const ORB_MAX_RADIUS = 16;
// Keeps the orb inside a short phone-sized box with a little air above and below.
const ORB_HEIGHT_SHARE = 0.36;
const ORB_RIM_FADE = 0.3;

export function orbAt(x: number, y: number, cols: number, rows: number): boolean {
  const radius = Math.min(ORB_MAX_RADIUS, rows * ORB_HEIGHT_SHARE);
  return orbDot(x, y, x - (cols - 1) / 2, y - (rows - 1) / 2, radius, ORB_RIM_FADE);
}

function paint(el: HTMLElement, canvas: HTMLCanvasElement): void {
  const { width, height } = el.getBoundingClientRect();
  const { cols, rows, left, top } = layout(width, height);
  canvas.width = cols;
  canvas.height = rows;
  canvas.style.left = `${left}px`;
  canvas.style.top = `${top}px`;
  // One canvas pixel per cell, scaled up crisply, keeps every dot exactly CELL_PX square.
  canvas.style.width = `${cols * CELL_PX}px`;
  canvas.style.height = `${rows * CELL_PX}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const stitch = getComputedStyle(el).getPropertyValue("--stitch").trim() || "#7f9bd6";
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (orbAt(x, y, cols, rows)) {
        ctx.fillStyle = ORB_INK;
        ctx.globalAlpha = 1;
      } else if (isLit(x, y, cols, rows)) {
        ctx.fillStyle = stitch;
        ctx.globalAlpha = ALPHA;
      } else continue;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function mountDither(el: HTMLElement): void {
  const canvas = document.createElement("canvas");
  canvas.className = "dither";
  canvas.setAttribute("aria-hidden", "true");
  el.prepend(canvas);
  paint(el, canvas);
  new ResizeObserver(() => paint(el, canvas)).observe(el);
}
