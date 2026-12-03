import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { attrs, buildOnce, dist, readDist } from "./html";

beforeAll(buildOnce);

describe("build", () => {
  test("build emits all three pages", () => {
    for (const page of ["index.html", "figgie-benchmark.html", "404.html"]) {
      expect(existsSync(join(dist, page))).toBe(true);
    }
  });

  test("build copies public files", () => {
    for (const file of ["favicon.svg", "robots.txt", "thumbnail.png"]) {
      expect(existsSync(join(dist, file))).toBe(true);
    }
  });

  test("figgie page assets resolve", async () => {
    const page = "figgie-benchmark.html";
    const srcs = await attrs(await readDist(page), "img", "src");
    expect(srcs).toHaveLength(6);
    for (const src of srcs) {
      expect(existsSync(join(dist, dirname(page), src))).toBe(true);
    }
  });
});
