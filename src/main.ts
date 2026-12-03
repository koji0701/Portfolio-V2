import "./analytics";
import { mountCube } from "./cube/scene";

const cube = document.getElementById("cube");
if (cube) {
  mountCube(cube, { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches });
}
