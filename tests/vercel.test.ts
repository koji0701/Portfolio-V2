import { expect, test } from "bun:test";
import config from "../vercel.json";

type Redirect = { source: string; destination: string; permanent: boolean };

test("old routes redirect home", () => {
  const redirects = (config as { redirects?: Redirect[] }).redirects ?? [];
  for (const source of ["/resume", "/projects", "/projects/:slug*", "/about", "/skills"]) {
    expect(redirects).toContainEqual({ source, destination: "/", permanent: true });
  }
  expect("rewrites" in config).toBe(false);
});
