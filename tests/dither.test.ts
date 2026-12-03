import { describe, expect, test } from "bun:test";
import { BAYER4, GUTTER_PX, CELL_PX, isLit, layout, orbAt } from "../src/dither";

const COLS = 210;
const ROWS = 60;

function litIn(x0: number, y0: number, x1: number, y1: number): number {
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (isLit(x, y, COLS, ROWS)) n++;
  return n;
}

describe("dither", () => {
  test("a dot grid runs through the whole box", () => {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (BAYER4[y % 4]![x % 4] === 0) expect(isLit(x, y, COLS, ROWS)).toBe(true);
      }
    }
  });

  test("around the cube only the grid shows", () => {
    const cx = COLS / 2;
    const cy = ROWS / 2;
    for (let y = cy - 12; y < cy + 12; y++) {
      for (let x = cx - 20; x < cx + 20; x++) {
        expect(isLit(x, y, COLS, ROWS)).toBe(BAYER4[y % 4]![x % 4] === 0);
      }
    }
  });

  test("corners dither denser than the center", () => {
    const corner = litIn(0, 0, 16, 16);
    const center = litIn(COLS / 2 - 8, ROWS / 2 - 8, COLS / 2 + 8, ROWS / 2 + 8);
    expect(corner).toBeGreaterThan(center);
  });

  test("density stays light even at the edges", () => {
    expect(litIn(0, 0, 16, 16) / 256).toBeLessThan(0.25);
  });

  test("pattern keeps a gutter from every edge of the box", () => {
    for (const [w, h] of [[640, 184], [390, 184], [351, 190], [1000, 200]] as const) {
      const { cols, rows, left, top } = layout(w, h);
      const right = w - left - cols * CELL_PX;
      const bottom = h - top - rows * CELL_PX;
      for (const margin of [left, top, right, bottom]) expect(margin).toBeGreaterThanOrEqual(GUTTER_PX);
      expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
      expect(Math.abs(top - bottom)).toBeLessThanOrEqual(1);
    }
  });

  test("pattern ends on a grid line at every edge so all four margins match", () => {
    for (const [w, h] of [[640, 184], [390, 184], [351, 190], [1000, 200]] as const) {
      const { cols, rows } = layout(w, h);
      expect((cols - 1) % 4).toBe(0);
      expect((rows - 1) % 4).toBe(0);
      expect(isLit(cols - 1, rows - 1, cols, rows)).toBe(true);
    }
  });

  test("an orb sits in the middle of the box", () => {
    let count = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!orbAt(x, y, COLS, ROWS)) continue;
        count++;
        expect(Math.hypot(x - (COLS - 1) / 2, y - (ROWS - 1) / 2)).toBeLessThanOrEqual(16);
      }
    }
    expect(count).toBeGreaterThan(150);
  });

  test("the orb shrinks to fit a short phone-sized box", () => {
    const cols = 117;
    const rows = 33;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (orbAt(x, y, cols, rows)) expect(Math.abs(y - (rows - 1) / 2)).toBeLessThanOrEqual(rows * 0.36);
      }
    }
  });

  test("the orb's rim dissolves instead of ending in a hard edge", () => {
    const cx = (COLS - 1) / 2;
    const cy = (ROWS - 1) / 2;
    const ring = { lit: 0, all: 0 };
    const core = { lit: 0, all: 0 };
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const d = Math.hypot(x - cx, y - cy);
        // Lower-right half only, where the shading is dense enough for the rim to matter.
        if (x < cx || y < cy) continue;
        const bucket = d <= 8 ? core : d <= 16 && d > 12 ? ring : null;
        if (!bucket) continue;
        bucket.all++;
        if (orbAt(x, y, COLS, ROWS)) bucket.lit++;
      }
    }
    expect(ring.lit / ring.all).toBeLessThan(core.lit / core.all);
  });
});
