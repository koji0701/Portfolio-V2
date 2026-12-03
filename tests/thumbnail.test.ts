import { expect, test } from "bun:test";
import { join } from "node:path";
import { root } from "./html";

// PNG stores width and height as big-endian uint32s right after the IHDR chunk tag.
async function pngSize(path: string): Promise<{ width: number; height: number }> {
  const view = new DataView(await Bun.file(path).arrayBuffer());
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

test("link preview thumbnail uses the 1.91:1 share-card frame at 2x", async () => {
  expect(await pngSize(join(root, "public/thumbnail.png"))).toEqual({ width: 2400, height: 1260 });
});
