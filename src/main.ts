import "./analytics";
import { mountDither } from "./dither";

const figure = document.querySelector<HTMLElement>(".figure");
if (figure) mountDither(figure);
