import { describe, expect, test } from "bun:test";
import { frameAt, planPair, type Node } from "../src/trace";

function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SIZES = [
  [53, 15],
  [29, 15],
  [27, 16],
] as const;

function eachPair(fn: (pair: ReturnType<typeof planPair>, nx: number, ny: number) => void) {
  for (const [nx, ny] of SIZES) {
    const rng = mulberry32(nx * 100 + ny);
    for (let i = 0; i < 200; i++) fn(planPair(nx, ny, rng), nx, ny);
  }
}

const key = (n: Node) => `${n.x},${n.y}`;

describe("trace", () => {
  test("lines start on opposite edges near the top", () => {
    eachPair(({ left, right }, nx, ny) => {
      expect(left[0]!.x).toBe(0);
      expect(right[0]!.x).toBe(nx - 1);
      expect(left[0]!.y).toBeLessThan(ny / 3);
      expect(right[0]!.y).toBeLessThan(ny / 3);
    });
  });

  test("both lines end at the same dot somewhere near the middle", () => {
    eachPair(({ left, right, meet }, nx, ny) => {
      expect(Math.abs(meet.x - (nx - 1) / 2)).toBeLessThanOrEqual(nx / 6);
      expect(Math.abs(meet.y - (ny - 1) / 2)).toBeLessThanOrEqual(ny / 4);
      expect(left.at(-1)).toEqual(meet);
      expect(right.at(-1)).toEqual(meet);
    });
  });

  test("the meeting dot moves around between cycles", () => {
    const rng = mulberry32(9);
    const meets = new Set(Array.from({ length: 50 }, () => planPair(53, 15, rng).meet).map(key));
    expect(meets.size).toBeGreaterThan(5);
  });

  test("every step joins neighbouring grid dots", () => {
    eachPair(({ left, right }) => {
      for (const path of [left, right]) {
        for (let i = 1; i < path.length; i++) {
          const d = Math.abs(path[i]!.x - path[i - 1]!.x) + Math.abs(path[i]!.y - path[i - 1]!.y);
          expect(d).toBe(1);
        }
      }
    });
  });

  test("lines never cross themselves or each other before meeting", () => {
    eachPair(({ left, right, meet }) => {
      expect(new Set(left.map(key)).size).toBe(left.length);
      expect(new Set(right.map(key)).size).toBe(right.length);
      const shared = left.filter((n) => right.some((m) => key(m) === key(n)));
      expect(shared).toEqual([meet]);
    });
  });

  test("each line arrives at the meeting dot from its own side", () => {
    eachPair(({ left, right, meet }) => {
      expect(left.at(-2)).toEqual({ x: meet.x - 1, y: meet.y });
      expect(right.at(-2)).toEqual({ x: meet.x + 1, y: meet.y });
    });
  });

  test("a cycle draws, holds the finished picture, fades, then ends", () => {
    expect(frameAt(0)).toEqual({ draw: 0, alpha: 1, done: false });
    expect(frameAt(1.2).draw).toBeCloseTo(0.5);
    expect(frameAt(3)).toEqual({ draw: 1, alpha: 1, done: false });
    const fading = frameAt(5.3);
    expect(fading.draw).toBe(1);
    expect(fading.alpha).toBeGreaterThan(0);
    expect(fading.alpha).toBeLessThan(1);
    expect(frameAt(6)).toEqual({ draw: 1, alpha: 0, done: true });
  });

  test("a frame stamped just before the cycle start draws nothing instead of breaking", () => {
    expect(frameAt(-0.004)).toEqual({ draw: 0, alpha: 1, done: false });
  });
});
