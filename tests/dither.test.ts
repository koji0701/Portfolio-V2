import { describe, expect, test } from "bun:test";
import { BAYER4, GUTTER_PX, CELL_PX, isLit, layout } from "../src/dither";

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
});
