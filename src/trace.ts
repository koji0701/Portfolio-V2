import { CELL_PX, layout } from "./dither";

export type Node = { x: number; y: number };
export type Pair = { left: Node[]; right: Node[]; meet: Node };
export type Frame = { draw: number; alpha: number; done: boolean };

const KEEP_DIRECTION = 0.6;
const DRAW_S = 2.4;
const HOLD_S = 2.5;
const FADE_S = 0.8;
// Grid dots sit on every fourth dither cell, so neighbours are 4 cells apart.
const NODE_STEP_PX = 4 * CELL_PX;

// Only ever stepping toward the target guarantees the walk ends and never revisits a dot;
// weighting by remaining distance spreads the turns out instead of front-loading them.
function walk(from: Node, to: Node, rng: () => number): Node[] {
  const path = [from];
  let { x, y } = from;
  let last: "x" | "y" | null = null;
  while (x !== to.x || y !== to.y) {
    const dx = Math.abs(to.x - x);
    const dy = Math.abs(to.y - y);
    let axis: "x" | "y";
    if (dx === 0) axis = "y";
    else if (dy === 0) axis = "x";
    else if (last && rng() < KEEP_DIRECTION) axis = last;
    else axis = rng() < dx / (dx + dy) ? "x" : "y";
    if (axis === "x") x += Math.sign(to.x - x);
    else y += Math.sign(to.y - y);
    last = axis;
    path.push({ x, y });
  }
  return path;
}

// Picks an integer within ±spread of centre, kept clear of the edges by `margin`.
function nearCentre(count: number, spread: number, margin: number, rng: () => number): number {
  const centre = (count - 1) / 2;
  const lo = Math.max(margin, Math.ceil(centre - spread));
  const hi = Math.min(count - 1 - margin, Math.floor(centre + spread));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function planPair(nodesX: number, nodesY: number, rng: () => number): Pair {
  // Margin 1 on x leaves room for each line's final horizontal step into the meeting dot.
  const meet = {
    x: nearCentre(nodesX, nodesX / 6, 1, rng),
    y: nearCentre(nodesY, nodesY / 4, 0, rng),
  };
  const topBand = Math.max(1, Math.floor((nodesY - 1) / 3));
  const startY = () => Math.floor(rng() * topBand);
  // Each line finishes with a horizontal step from its own side, so the two never share a dot early.
  const left = walk({ x: 0, y: startY() }, { x: meet.x - 1, y: meet.y }, rng);
  const right = walk({ x: nodesX - 1, y: startY() }, { x: meet.x + 1, y: meet.y }, rng);
  return { left: [...left, meet], right: [...right, meet], meet };
}

// rAF timestamps can land a few ms before the performance.now() that started the cycle.
export type Slot = { start: number; end: number };

export function runs(path: Node[]): Node[][] {
  const parts: Node[][] = [];
  let current = [path[0]!];
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1]!;
    const next = path[i]!;
    const head = current[0]!;
    const sameLine = current.length < 2 || (head.x === prev.x && prev.x === next.x) || (head.y === prev.y && prev.y === next.y);
    if (!sameLine) {
      parts.push(current);
      current = [prev];
    }
    current.push(next);
  }
  parts.push(current);
  return parts;
}

// Starts follow path order loosely; the random half lets later runs jump ahead,
// which is what makes the line read as drawing in several places at once.
export function schedule(lengths: number[], rng: () => number): Slot[] {
  const longest = Math.max(...lengths);
  return lengths.map((len, i) => {
    const duration = 0.15 + 0.45 * (len / longest);
    const room = 1 - duration;
    const order = lengths.length > 1 ? i / (lengths.length - 1) : 0;
    const start = room * (0.5 * order + 0.5 * rng());
    return { start, end: start + duration };
  });
}

export function frameAt(rawT: number): Frame {
  const t = Math.max(0, rawT);
  if (t < DRAW_S) return { draw: t / DRAW_S, alpha: 1, done: false };
  if (t < DRAW_S + HOLD_S) return { draw: 1, alpha: 1, done: false };
  const fade = (t - DRAW_S - HOLD_S) / FADE_S;
  return fade < 1 ? { draw: 1, alpha: 1 - fade, done: false } : { draw: 1, alpha: 0, done: true };
}

function strokePartial(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], draw: number) {
  const segments = (pts.length - 1) * draw;
  const whole = Math.floor(segments);
  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i <= whole; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
  const from = pts[whole]!;
  const to = pts[whole + 1];
  if (to) {
    const f = segments - whole;
    ctx.lineTo(from.x + (to.x - from.x) * f, from.y + (to.y - from.y) * f);
  }
  ctx.stroke();
}

function square(ctx: CanvasRenderingContext2D, p: { x: number; y: number }, size: number) {
  ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
}

export function mountTrace(el: HTMLElement, opts: { reducedMotion?: boolean } = {}): void {
  const canvas = document.createElement("canvas");
  canvas.className = "trace";
  canvas.setAttribute("aria-hidden", "true");
  el.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const color = getComputedStyle(el).getPropertyValue("--stitch").trim() || "#7f9bd6";
  let toPx: (n: Node) => { x: number; y: number } = (n) => n;
  let nodes = { x: 0, y: 0 };
  type Line = { parts: Node[][]; slots: Slot[] };
  let pair: Pair | null = null;
  let lines: Line[] = [];
  let started = 0;

  const plan = () => {
    pair = nodes.x >= 4 && nodes.y >= 2 ? planPair(nodes.x, nodes.y, Math.random) : null;
    lines = pair
      ? [pair.left, pair.right].map((path) => {
          const parts = runs(path);
          return { parts, slots: schedule(parts.map((run) => run.length - 1), Math.random) };
        })
      : [];
  };

  const resize = () => {
    const { width, height } = el.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const grid = layout(width, height);
    nodes = { x: (grid.cols - 1) / 4 + 1, y: (grid.rows - 1) / 4 + 1 };
    // Centre of the dot's cell; the half pixel keeps 1px lines crisp.
    toPx = (n) => ({
      x: grid.left + n.x * NODE_STEP_PX + CELL_PX / 2,
      y: grid.top + n.y * NODE_STEP_PX + CELL_PX / 2,
    });
    plan();
    started = performance.now();
  };

  const render = (frame: Frame) => {
    const { width, height } = el.getBoundingClientRect();
    ctx.clearRect(0, 0, width, height);
    if (!pair) return;
    ctx.globalAlpha = frame.alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1;
    for (const { parts, slots } of lines) {
      parts.forEach((run, i) => {
        const { start, end } = slots[i]!;
        const progress = Math.min(1, Math.max(0, (frame.draw - start) / (end - start)));
        if (progress > 0) strokePartial(ctx, run.map(toPx), progress);
      });
      square(ctx, toPx(parts[0]![0]!), 3);
    }
    if (frame.draw >= 1) square(ctx, toPx(pair.meet), 5);
  };

  resize();
  new ResizeObserver(() => {
    resize();
    if (opts.reducedMotion) render(frameAt(DRAW_S));
  }).observe(el);

  if (opts.reducedMotion) {
    render(frameAt(DRAW_S));
    return;
  }

  const tick = (now: number) => {
    const frame = frameAt((now - started) / 1000);
    if (frame.done) {
      plan();
      started = now;
    }
    render(frame);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
