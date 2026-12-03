import "./analytics";
import { mountCube } from "./cube/scene";
import { mountDither } from "./dither";

const figure = document.querySelector<HTMLElement>(".cube-figure");
if (figure) mountDither(figure);

const cube = document.getElementById("cube");
if (cube) {
  mountCube(cube, { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches });
}
