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

  test("homepage top box holds the figure, not the cube", async () => {
    const html = await readDist("index.html");
    expect(await attrs(html, "figure.figure", "class")).toEqual(["figure"]);
    expect(await attrs(html, "#cube", "id")).toEqual([]);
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

  test("figgie keeps every section heading", async () => {
    expect(await text(await readDist("figgie-benchmark.html"), "h1, h2, h3")).toEqual([
      "Figgie-Bench",
      "What is Figgie?",
      "Benchmark Design",
      "How They Ranked",
      "Interesting Findings",
      "Finding 01: GPT scored 728 while holding zero goal-suit cards",
      "Finding 02: Zero deception across all 10 trials",
      "Why Figgie Tests the Right Things",
      "Token Usage",
      "Training Signal Value",
    ]);
  });

  test("figgie keeps the results table", async () => {
    let rows = 0;
    await new HTMLRewriter()
      .on("tr", { element: () => void rows++ })
      .transform(new Response(await readDist("figgie-benchmark.html")))
      .text();
    expect(rows).toBe(7);
  });

  test("figgie drops the old fonts", async () => {
    const html = await readDist("figgie-benchmark.html");
    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("<style");
  });

  test("figgie links home", async () => {
    expect(await attrs(await readDist("figgie-benchmark.html"), "a", "href")).toContain("/");
  });

  test("bio links each org with a stitched underline", async () => {
    const html = await readDist("index.html");
    expect(await attrs(html, "a.org", "href")).toEqual([
      "https://washu.edu",
      "https://sig.com",
      "https://www.onemedical.com",
      "https://www.capitalone.com",
      "https://www.codefour.us",
      "https://washu.edu",
      "https://access.nyc.gov",
    ]);
  });

  test("homepage has no placeholder copy left", async () => {
    expect(await readDist("index.html")).not.toContain("placeholder");
  });

  test("analytics is built in production mode", async () => {
    const scripts = readdirSync(dist).filter((f) => f.endsWith(".js"));
    expect(scripts.length).toBeGreaterThan(0);
    for (const file of scripts) {
      expect(await readDist(file)).not.toContain('return"development"');
    }
  });

  test("asset urls are root-absolute so nested 404s stay styled", async () => {
    for (const page of ["index.html", "figgie-benchmark.html", "404.html"]) {
      const html = await readDist(page);
      const urls = [...(await attrs(html, "link[href]", "href")), ...(await attrs(html, "script[src]", "src"))];
      expect(urls.length).toBeGreaterThan(0);
      for (const url of urls) expect(url.startsWith("/")).toBe(true);
    }
  });

  test("figgie page has a link preview", async () => {
    const html = await readDist("figgie-benchmark.html");
    expect(await attrs(html, 'meta[property="og:image"]', "content")).toEqual(["/thumbnail.png"]);
    expect(await attrs(html, 'meta[property="og:title"]', "content")).toHaveLength(1);
    expect(await attrs(html, 'meta[property="twitter:card"]', "content")).toEqual(["summary_large_image"]);
  });

  test("each org link carries a small decorative logo that ships with the site", async () => {
    const html = await readDist("index.html");
    const srcs = await attrs(html, "a.org img.logo", "src");
    expect(srcs).toHaveLength(7);
    for (const src of srcs) expect(existsSync(join(dist, src))).toBe(true);
    // HTMLRewriter reports an empty attribute value as null, so check presence and emptiness directly.
    let decorative = 0;
    await new HTMLRewriter()
      .on("a.org img.logo", { element: (el) => void (el.hasAttribute("alt") && !el.getAttribute("alt") && decorative++) })
      .transform(new Response(html))
      .text();
    expect(decorative).toBe(7);
  });

  test("paper is the softened warm white that complements the blues", async () => {
    const css = await Promise.all(readdirSync(dist).filter((f) => f.endsWith(".css")).map((f) => readDist(f)));
    expect(css.some((c) => c.includes("--paper:#f7f6f1"))).toBe(true);
  });

  test("experience is a short list pairing each place with what I did there", async () => {
    const items = await text(await readDist("index.html"), "ul.experience li");
    expect(items).toEqual([
      "Amazon One Medical: patient care systems",
      "Capital One: external miles transfer",
      "Code Four (YC X25): redactions product",
      "WashU: sim2real research",
      "access.nyc.gov: benefits access",
      "A couple startups",
    ]);
  });

  test("the experience list closes the bio, after the interests paragraph", async () => {
    const html = await readDist("index.html");
    expect(html.indexOf('class="experience"')).toBeGreaterThan(html.indexOf("unrelated things are interesting"));
    expect(html.indexOf('class="lead"')).toBeGreaterThan(html.indexOf("unrelated things are interesting"));
  });

  test("org link underlines stop before the colon", async () => {
    const names = await text(await readDist("index.html"), "a.org");
    for (const name of names) expect(name.endsWith(":")).toBe(false);
  });
});
