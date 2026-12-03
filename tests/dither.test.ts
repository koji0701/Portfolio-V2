import { describe, expect, test } from "bun:test";
import { BAYER4, isLit } from "../src/dither";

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
});
