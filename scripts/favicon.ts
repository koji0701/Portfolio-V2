// Regenerate with `bun run favicon`; tests fail if public/favicon.svg drifts from this output.

const BAYER8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
] as const;

const GRID = 32;
const CENTRE = (GRID - 1) / 2;
const RADIUS = 14.5;
const INK = "#58637e";
// The light sits up and to the left, so density climbs toward the lower right.
const LIGHT_OFFSET = 5;

function shade(x: number, y: number): number {
  const dx = x - CENTRE;
  const dy = y - CENTRE;
  const toward = (dx + dy) / 34;
  const fromLight = Math.hypot(dx + LIGHT_OFFSET, dy + LIGHT_OFFSET) / 40;
  return Math.min(1, Math.max(0.08, 0.15 + toward + fromLight));
}

export function orbSvg(): string {
  const rects: string[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (Math.hypot(x - CENTRE, y - CENTRE) > RADIUS) continue;
      if (shade(x, y) > (BAYER8[y % 8]![x % 8]! + 0.5) / 64) {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
      }
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges">` +
    `<g fill="${INK}">${rects.join("")}</g></svg>\n`
  );
}

if (import.meta.main) {
  await Bun.write(new URL("../public/favicon.svg", import.meta.url), orbSvg());
}
