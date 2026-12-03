import "./analytics";
import { mountDither } from "./dither";
import { mountTrace } from "./trace";

const figure = document.querySelector<HTMLElement>(".figure");
if (figure) {
  mountDither(figure);
  mountTrace(figure, { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches });
}
