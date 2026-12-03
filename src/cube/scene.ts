import {
  AmbientLight,
  DirectionalLight,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { MAX_DT, TURN_SECONDS, createCube, easeInOutQuad, poseDuringTurn, scramble, step, type CubeState } from "./model";

const SIZE_PX = 120;
const CUBIE = 0.45;
const SPACING = 0.46;
const DRIFT = new Vector3(0.1, 0.15, 0.05);

function createRenderer(): WebGLRenderer | null {
  try {
    return new WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
}

export function mountCube(el: HTMLElement, opts: { reducedMotion?: boolean } = {}): boolean {
  const renderer = createRenderer();
  if (!renderer) return false;

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(SIZE_PX, SIZE_PX);
  renderer.setClearColor(0x000000, 0);
  el.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 5.4);
  camera.lookAt(0, 0, 0);

  // Three lights at different strengths so each visible face lands on its own
  // gray; a single light leaves a near-black cube reading as a flat silhouette.
  scene.add(new AmbientLight(0xffffff, 1.4));
  const key = new DirectionalLight(0xffffff, 2.6);
  key.position.set(3, 5, 4);
  const fill = new DirectionalLight(0xffffff, 0.9);
  fill.position.set(-5, 0, 2);
  scene.add(key, fill);

  let state: CubeState = createCube();
  const mesh = new InstancedMesh(
    new RoundedBoxGeometry(CUBIE, CUBIE, CUBIE, 4, 0.04),
    new MeshStandardMaterial({ color: 0x58637e, metalness: 0.1, roughness: 0.55 }),
    state.cubies.length,
  );
  const group = new Group();
  group.add(mesh);
  scene.add(group);

  const matrix = new Matrix4();
  const unit = new Vector3(1, 1, 1);

  const writePoses = () => {
    const { phase } = state;
    const t = phase.kind === "turn" ? easeInOutQuad(phase.elapsed / TURN_SECONDS) : 0;
    for (const cubie of state.cubies) {
      const pose =
        phase.kind === "turn"
          ? poseDuringTurn(cubie, phase.move, t)
          : { position: cubie.position, quaternion: cubie.quaternion };
      matrix.compose(pose.position.clone().multiplyScalar(SPACING), pose.quaternion, unit);
      mesh.setMatrixAt(cubie.id, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  if (opts.reducedMotion) {
    state = scramble(state, 20, Math.random);
    group.rotation.set(0.55, -0.75, 0);
    writePoses();
    renderer.render(scene, camera);
    return true;
  }

  group.rotation.set(0.4, -0.6, 0);
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, MAX_DT);
    last = now;
    state = step(state, dt, Math.random);
    group.rotation.x += dt * DRIFT.x;
    group.rotation.y += dt * DRIFT.y;
    group.rotation.z += dt * DRIFT.z;
    writePoses();
    renderer.render(scene, camera);
  });
  return true;
}
