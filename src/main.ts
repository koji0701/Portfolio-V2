import { inject } from "@vercel/analytics";
import { mountCube } from "./cube/scene";

inject();

const cube = document.getElementById("cube");
if (cube) {
  mountCube(cube, { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches });
}
