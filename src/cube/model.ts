import { Matrix4, Quaternion, Vector3 } from "three";

export type Axis = "x" | "y" | "z";
export type Layer = -2 | -1 | 0 | 1 | 2;
export type Move = { axis: Axis; layer: Layer; dir: 1 | -1 };
export type Cubie = { id: number; position: Vector3; quaternion: Quaternion };
export type Pose = { position: Vector3; quaternion: Quaternion };
export type Phase = { kind: "pause"; elapsed: number } | { kind: "turn"; move: Move; elapsed: number };
export type CubeState = { cubies: Cubie[]; phase: Phase; lastAxis: Axis | null };

export const TURN_SECONDS = 1.2;
export const PAUSE_SECONDS = 2;
export const MAX_DT = 0.1;

const AXES: Axis[] = ["x", "y", "z"];
const LAYERS: Layer[] = [-2, -1, 0, 1, 2];
const UNIT: Record<Axis, Vector3> = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
};

export function createCube(): CubeState {
  const cubies: Cubie[] = [];
  for (const x of LAYERS) {
    for (const y of LAYERS) {
      for (const z of LAYERS) {
        cubies.push({ id: cubies.length, position: new Vector3(x, y, z), quaternion: new Quaternion() });
      }
    }
  }
  return { cubies, phase: { kind: "pause", elapsed: 0 }, lastAxis: null };
}

function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)]!;
}

export function pickMove(lastAxis: Axis | null, rng: () => number): Move {
  return {
    axis: pick(AXES.filter((a) => a !== lastAxis), rng),
    layer: pick(LAYERS, rng),
    dir: rng() < 0.5 ? 1 : -1,
  };
}

function inLayer(cubie: Cubie, move: Move): boolean {
  return Math.round(cubie.position[move.axis]) === move.layer;
}

// Quarter turns only ever produce rotation matrices with entries in {-1, 0, 1};
// rounding to that keeps float error from accumulating over hours of turning.
function snapQuaternion(q: Quaternion): Quaternion {
  const m = new Matrix4().makeRotationFromQuaternion(q);
  m.elements.forEach((v, i) => (m.elements[i] = Math.round(v)));
  return new Quaternion().setFromRotationMatrix(m);
}

export function applyMove(cubies: Cubie[], move: Move): Cubie[] {
  return cubies.map((cubie) => {
    if (!inLayer(cubie, move)) return cubie;
    const pose = poseDuringTurn(cubie, move, 1);
    return {
      id: cubie.id,
      position: pose.position.round(),
      quaternion: snapQuaternion(pose.quaternion),
    };
  });
}

export function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

export function poseDuringTurn(cubie: Cubie, move: Move, t: number): Pose {
  if (!inLayer(cubie, move)) {
    return { position: cubie.position.clone(), quaternion: cubie.quaternion.clone() };
  }
  const turn = new Quaternion().setFromAxisAngle(UNIT[move.axis], (move.dir * t * Math.PI) / 2);
  return {
    position: cubie.position.clone().applyQuaternion(turn),
    quaternion: turn.multiply(cubie.quaternion),
  };
}

// dt is clamped because a backgrounded tab resumes with one huge frame delta,
// which would otherwise skip straight through a turn.
export function step(state: CubeState, dt: number, rng: () => number): CubeState {
  const elapsed = state.phase.elapsed + Math.min(dt, MAX_DT);
  const { phase } = state;

  if (phase.kind === "pause") {
    if (elapsed < PAUSE_SECONDS) return { ...state, phase: { kind: "pause", elapsed } };
    const move = pickMove(state.lastAxis, rng);
    return { ...state, phase: { kind: "turn", move, elapsed: elapsed - PAUSE_SECONDS } };
  }

  if (elapsed < TURN_SECONDS) return { ...state, phase: { ...phase, elapsed } };
  return {
    cubies: applyMove(state.cubies, phase.move),
    phase: { kind: "pause", elapsed: elapsed - TURN_SECONDS },
    lastAxis: phase.move.axis,
  };
}

export function scramble(state: CubeState, moves: number, rng: () => number): CubeState {
  let { cubies, lastAxis } = state;
  for (let i = 0; i < moves; i++) {
    const move = pickMove(lastAxis, rng);
    cubies = applyMove(cubies, move);
    lastAxis = move.axis;
  }
  return { cubies, phase: { kind: "pause", elapsed: 0 }, lastAxis };
}
