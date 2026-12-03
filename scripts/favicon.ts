// Regenerate with `bun run favicon`; tests fail if public/favicon.svg drifts from this output.
import { ORB_INK, orbDot } from "../src/orb";

const GRID = 32;
const CENTRE = (GRID - 1) / 2;
const RADIUS = 14.5;

export function orbSvg(): string {
  const rects: string[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (orbDot(x, y, x - CENTRE, y - CENTRE, RADIUS, 0)) {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
      }
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges">` +
    `<g fill="${ORB_INK}">${rects.join("")}</g></svg>\n`
  );
}

if (import.meta.main) {
  await Bun.write(new URL("../public/favicon.svg", import.meta.url), orbSvg());
}
