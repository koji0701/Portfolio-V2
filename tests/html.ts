import { join } from "node:path";

export const root = join(import.meta.dir, "..");
export const dist = join(root, "dist");

let build: Promise<void> | undefined;

// Several suites need dist/; building once per process keeps the suite fast.
export function buildOnce(): Promise<void> {
  build ??= (async () => {
    const proc = Bun.spawn(["bun", "run", "build"], { cwd: root, stdout: "pipe", stderr: "pipe" });
    if ((await proc.exited) !== 0) {
      throw new Error(`build failed:\n${await new Response(proc.stderr).text()}`);
    }
  })();
  return build;
}

export function readDist(path: string): Promise<string> {
  return Bun.file(join(dist, path)).text();
}

export async function attrs(html: string, selector: string, attr: string): Promise<string[]> {
  const found: string[] = [];
  await new HTMLRewriter()
    .on(selector, {
      element(el) {
        const value = el.getAttribute(attr);
        if (value !== null) found.push(value);
      },
    })
    .transform(new Response(html))
    .text();
  return found;
}

export async function text(html: string, selector: string): Promise<string[]> {
  const found: string[] = [];
  await new HTMLRewriter()
    .on(selector, {
      element() {
        found.push("");
      },
      text(chunk) {
        found[found.length - 1] += chunk.text;
      },
    })
    .transform(new Response(html))
    .text();
  return found.map((s) => s.replace(/\s+/g, " ").trim());
}
