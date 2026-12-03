import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { orbSvg } from "../scripts/favicon";
import { root } from "./html";

function cells(svg: string): [number, number][] {
  return [...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="1" height="1"\/>/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

describe("favicon", () => {
  test("is a crisp 32-cell pixel grid in the cube's dusty blue", () => {
    const svg = orbSvg();
    expect(svg).toContain('viewBox="0 0 32 32"');
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain('fill="#58637e"');
  });

  test("every dot sits inside the orb", () => {
    const dots = cells(orbSvg());
    expect(dots.length).toBeGreaterThan(100);
    for (const [x, y] of dots) expect(Math.hypot(x - 15.5, y - 15.5)).toBeLessThanOrEqual(14.5);
  });

  test("shading is lit from the upper left, dense toward the lower right", () => {
    const dots = cells(orbSvg());
    const upperLeft = dots.filter(([x, y]) => x < 16 && y < 16).length;
    const lowerRight = dots.filter(([x, y]) => x >= 16 && y >= 16).length;
    expect(lowerRight).toBeGreaterThan(upperLeft * 2);
  });

  test("the shipped favicon is the generator's current output", async () => {
    expect(await Bun.file(join(root, "public/favicon.svg")).text()).toBe(orbSvg());
  });
});
