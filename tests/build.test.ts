import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { attrs, buildOnce, dist, readDist, text } from "./html";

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

  test("homepage has the four contact links", async () => {
    const hrefs = await attrs(await readDist("index.html"), "a", "href");
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "mailto:k.r.wong@wustl.edu",
        "https://github.com/koji0701",
        "https://linkedin.com/in/koji-wong-452285225/",
        "https://x.com/kojirwong",
      ]),
    );
  });

  test("homepage does not link the figgie write-up", async () => {
    const hrefs = await attrs(await readDist("index.html"), "a", "href");
    expect(hrefs.filter((h) => h.includes("figgie"))).toEqual([]);
  });

  test("homepage has the cube mount and caption", async () => {
    const html = await readDist("index.html");
    expect(await attrs(html, "#cube", "id")).toEqual(["cube"]);
    expect(await text(html, "figcaption")).toEqual(["fig. 1 — cube"]);
  });

  test("font is bundled", async () => {
    const files = readdirSync(dist);
    const css = await Promise.all(files.filter((f) => f.endsWith(".css")).map((f) => readDist(f)));
    const emitted = files.some((f) => f.endsWith(".woff2")) || css.some((c) => c.includes("font/woff2"));
    expect(emitted).toBe(true);
  });

  test("404 links home", async () => {
    expect(await attrs(await readDist("404.html"), "a", "href")).toContain("/");
  });
});
