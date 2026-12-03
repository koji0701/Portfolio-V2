export const ORB_INK = "#58637e";

export const BAYER8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
] as const;

// The shading constants were tuned on the 32px favicon (radius 14.5); larger or
// smaller orbs scale them so the light falls in the same place.
const REFERENCE_RADIUS = 14.5;

function shade(dx: number, dy: number, radius: number): number {
  const s = radius / REFERENCE_RADIUS;
  const toward = (dx + dy) / (34 * s);
  // The light sits up and to the left, so density climbs toward the lower right.
  const fromLight = Math.hypot(dx + 5 * s, dy + 5 * s) / (40 * s);
  return Math.min(1, Math.max(0.08, 0.15 + toward + fromLight));
}

// rimFade is the fraction of the radius over which the orb thins out; 0 keeps a solid edge.
export function orbDot(x: number, y: number, dx: number, dy: number, radius: number, rimFade: number): boolean {
  const d = Math.hypot(dx, dy);
  if (d > radius) return false;
  let density = shade(dx, dy, radius);
  if (rimFade > 0) density *= 0.35 + 0.65 * Math.min(1, (radius - d) / (radius * rimFade));
  return density > (BAYER8[y % 8]![x % 8]! + 0.5) / 64;
}
