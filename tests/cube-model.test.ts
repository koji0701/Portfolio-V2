import { describe, expect, test } from "bun:test";
import {
  MAX_DT,
  PAUSE_SECONDS,
  TURN_SECONDS,
  applyMove,
  createCube,
  pickMove,
  poseDuringTurn,
  scramble,
  step,
  type Axis,
  type CubeState,
  type Cubie,
  type Move,
} from "../src/cube/model";

// Seeded so a failing sequence can be replayed exactly.
function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (c: Cubie) => `${c.position.x},${c.position.y},${c.position.z}`;

function expectOnGridAndUnique(cubies: Cubie[]) {
  expect(cubies).toHaveLength(125);
  for (const c of cubies) {
    for (const v of [c.position.x, c.position.y, c.position.z]) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(-2);
      expect(v).toBeLessThanOrEqual(2);
    }
  }
  expect(new Set(cubies.map(key)).size).toBe(125);
}

function phaseTransitions(before: CubeState, after: CubeState): number {
  if (before.phase.kind !== after.phase.kind) return 1;
  return after.phase.elapsed < before.phase.elapsed ? 2 : 0;
}

describe("cube model", () => {
  test("createCube has 125 unique on-grid cubies", () => {
    const state = createCube();
    expectOnGridAndUnique(state.cubies);
    expect(state.phase).toEqual({ kind: "pause", elapsed: 0 });
    expect(state.lastAxis).toBeNull();
  });

  test("pickMove never repeats the previous axis", () => {
    const rng = mulberry32(1);
    for (const last of ["x", "y", "z"] as Axis[]) {
      for (let i = 0; i < 1000; i++) {
        expect(pickMove(last, rng).axis).not.toBe(last);
      }
    }
  });

  test("applyMove keeps cubies on grid and unique", () => {
    const rng = mulberry32(2);
    let cubies = createCube().cubies;
    let last: Axis | null = null;
    for (let i = 0; i < 200; i++) {
      const move = pickMove(last, rng);
      cubies = applyMove(cubies, move);
      last = move.axis;
      expectOnGridAndUnique(cubies);
    }
  });

  test("applyMove moves only the chosen layer", () => {
    const before = createCube().cubies;
    const after = applyMove(before, { axis: "y", layer: 1, dir: 1 });
    const unchanged = after.filter((c, i) => key(c) === key(before[i]!) && c.quaternion.equals(before[i]!.quaternion));
    expect(unchanged).toHaveLength(100);
    expect(before.filter((c) => c.position.y === 1)).toHaveLength(25);
  });

  test("four identical moves return to the start", () => {
    const start = createCube().cubies;
    const move: Move = { axis: "z", layer: -2, dir: -1 };
    let cubies = start;
    for (let i = 0; i < 4; i++) cubies = applyMove(cubies, move);
    cubies.forEach((c, i) => {
      expect(key(c)).toBe(key(start[i]!));
      expect(c.quaternion.angleTo(start[i]!.quaternion)).toBeLessThan(1e-6);
    });
  });

  test("poseDuringTurn at t=1 matches applyMove", () => {
    const rng = mulberry32(3);
    const cubies = scramble(createCube(), 10, rng).cubies;
    const move: Move = { axis: "x", layer: 0, dir: 1 };
    const committed = applyMove(cubies, move);
    cubies.forEach((c, i) => {
      const pose = poseDuringTurn(c, move, 1);
      expect(pose.position.distanceTo(committed[i]!.position)).toBeLessThan(1e-6);
      expect(pose.quaternion.angleTo(committed[i]!.quaternion)).toBeLessThan(1e-6);
    });
  });

  test("step starts a turn after PAUSE_SECONDS", () => {
    const rng = mulberry32(4);
    let state = createCube();
    let t = 0;
    while (state.phase.kind === "pause") {
      state = step(state, 0.05, rng);
      t += 0.05;
      expect(t).toBeLessThan(PAUSE_SECONDS + 0.2);
    }
    expect(t).toBeGreaterThanOrEqual(PAUSE_SECONDS - 1e-9);
  });

  test("step commits after TURN_SECONDS and records axis", () => {
    const rng = mulberry32(5);
    let state = createCube();
    while (state.phase.kind === "pause") state = step(state, 0.05, rng);
    const move = (state.phase as { move: Move }).move;
    const expected = applyMove(state.cubies, move);
    let t = 0;
    while (state.phase.kind === "turn") {
      state = step(state, 0.05, rng);
      t += 0.05;
    }
    expect(t).toBeGreaterThanOrEqual(TURN_SECONDS - 0.05 - 1e-9);
    expect(t).toBeLessThan(TURN_SECONDS + 0.1);
    expect(state.lastAxis).toBe(move.axis);
    expect(state.cubies.map(key)).toEqual(expected.map(key));
  });

  test("step clamps large dt to a single turn", () => {
    const rng = mulberry32(6);
    const pausing: CubeState = { ...createCube(), phase: { kind: "pause", elapsed: PAUSE_SECONDS - 0.01 } };
    const started = step(pausing, 600, rng);
    expect(started.phase.kind).toBe("turn");
    expect(started.phase.elapsed).toBeLessThanOrEqual(MAX_DT);
    expect(phaseTransitions(pausing, started)).toBe(1);

    const turning: CubeState = { ...started, phase: { ...started.phase, elapsed: TURN_SECONDS - 0.01 } };
    const committed = step(turning, 600, rng);
    expect(committed.phase.kind).toBe("pause");
    expect(committed.phase.elapsed).toBeLessThanOrEqual(MAX_DT);
    expectOnGridAndUnique(committed.cubies);
  });

  test("scramble returns an on-grid, non-solved cube", () => {
    const solved = createCube();
    const scrambled = scramble(solved, 20, mulberry32(7));
    expectOnGridAndUnique(scrambled.cubies);
    const moved = scrambled.cubies.filter((c, i) => key(c) !== key(solved.cubies[i]!));
    expect(moved.length).toBeGreaterThan(0);
  });
});
