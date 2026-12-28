import {
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';

// utils
import { DieMesh } from '@/utils/diceMat/diceMesh';
import { numbersWith, type DieShape, type DieSides } from '@/utils/diceMat/diceShapes';
import { planThrow, STEP_SECONDS, type DiePose } from '@/utils/diceMat/diceThrow';

export interface DieResult {
  value: number;
  /** Rolled, but does not count, e.g. the lower die with advantage */
  isDropped: boolean;
}

const MAT_DEPTH = 6;
const MAX_MAT_WIDTH = 20;
// Keeps the walls inside the picture, since a die near one also has height
const WALL_INSET = 1;
const DIE_SPACING = 3.1;
// Dice waiting to be thrown lie towards the player, which leaves the top of the mat to the Roll button
const WAITING_DEPTH = 0.8;
const FELT_COLOR = '#1f4a37';
const GLOW_COLOR = 0xc8862a;
const UP = new Vector3(0, 1, 0);
const REVEAL_SECONDS = 0.45;
// The numbers change to the result's layout once the dice are a blur
const RELABEL_SECONDS = 0.12;

const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

/** The dice mat: dice at rest, shaken while the server rolls, then thrown so that they show its numbers. */
export class DiceMatScene {
  private readonly container: HTMLElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 100);
  private readonly floor: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private readonly light = new DirectionalLight(0xfff1d6, 2.6);
  private readonly resizeObserver: ResizeObserver;
  private dice: DieMesh[] = [];
  private restPoses: DiePose[] = [];
  private matWidth = 12;
  private frameId = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    // Throws when the device has no WebGL
    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.addEventListener('webglcontextrestored', this.render);
    container.appendChild(this.renderer.domElement);

    this.floor = new Mesh(new PlaneGeometry(60, 60), new MeshStandardMaterial({ map: buildFelt(), roughness: 1 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;

    this.light.position.set(-5, 14, 5);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.radius = 4;
    this.light.shadow.bias = -0.0005;
    this.scene.add(this.floor, this.light, new HemisphereLight(0xfff6e6, 0x24382e, 1.7));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  /** Lays out the dice, waiting to be rolled, or already showing a result */
  setDice(sides: DieSides[], results: DieResult[] | null): void {
    this.stop();
    this.removeDice();

    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.dice = sides.map((count) => new DieMesh(count, anisotropy));
    this.restPoses = this.dice.map((die, index) => {
      const value = results?.[index]?.value ?? die.shape.sides;
      die.setNumbers(numbersWith(die.shape, 0, value));

      return {
        position: new Vector3((index - (sides.length - 1) / 2) * DIE_SPACING, 0, results ? 0 : WAITING_DEPTH),
        rotation: uprightRotation(die.shape, 0, new Quaternion()),
      };
    });
    this.dice.forEach((die, index) => {
      const pose = this.restPoses[index];
      pose.position.y = restHeight(die.shape, pose.rotation);
      applyPose(die, pose);
      this.scene.add(die);
    });

    if (results) this.markResults(results, 1);
    this.render();
  }

  /** The dice tremble until the throw */
  shake(): void {
    this.animate((seconds) => {
      this.dice.forEach((die, index) => {
        const { position, rotation } = this.restPoses[index];
        const phase = seconds * 38 + index * 2;
        die.position.set(position.x + Math.sin(phase) * 0.07, position.y + Math.abs(Math.sin(phase * 0.7)) * 0.12, position.z);
        die.quaternion.setFromAxisAngle(UP, Math.sin(phase * 0.9) * 0.09).multiply(rotation);
      });
      return true;
    });
  }

  hold(): void {
    this.stop();
    this.dice.forEach((die, index) => applyPose(die, this.restPoses[index]));
    this.render();
  }

  throwDice(results: DieResult[], onSettled: () => void): void {
    const shapes = this.dice.map((die) => die.shape);
    const plan = planThrow(shapes, this.restPoses, this.matWidth - WALL_INSET, MAT_DEPTH - WALL_INSET);
    const lastFrame = plan.frames.length - 1;
    const landed = plan.frames[lastFrame];
    // Once still, each die turns its number towards the player
    const shown = landed.map(({ position, rotation }, index): DiePose => {
      const turned = uprightRotation(shapes[index], plan.slots[index], rotation);
      return { position: new Vector3(position.x, restHeight(shapes[index], turned), position.z), rotation: turned };
    });
    let isRelabelled = false;

    this.animate((seconds) => {
      if (!isRelabelled && seconds >= RELABEL_SECONDS) {
        isRelabelled = true;
        this.dice.forEach((die, index) => die.setNumbers(numbersWith(die.shape, plan.slots[index], results[index].value)));
      }

      const step = seconds / STEP_SECONDS;
      if (step < lastFrame) {
        const before = plan.frames[Math.floor(step)];
        const after = plan.frames[Math.floor(step) + 1];
        this.dice.forEach((die, index) => {
          die.position.lerpVectors(before[index].position, after[index].position, step % 1);
          die.quaternion.slerpQuaternions(before[index].rotation, after[index].rotation, step % 1);
        });
        return true;
      }

      const progress = Math.min(1, (seconds - lastFrame * STEP_SECONDS) / REVEAL_SECONDS);
      this.dice.forEach((die, index) => {
        die.position.lerpVectors(landed[index].position, shown[index].position, easeOut(progress));
        die.quaternion.slerpQuaternions(landed[index].rotation, shown[index].rotation, easeOut(progress));
      });
      this.markResults(results, progress);
      if (progress < 1) return true;

      onSettled();
      return false;
    });
  }

  dispose(): void {
    this.stop();
    this.resizeObserver.disconnect();
    this.removeDice();
    this.floor.geometry.dispose();
    this.floor.material.map?.dispose();
    this.floor.material.dispose();
    this.light.dispose();
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.render);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private readonly render = (): void => {
    this.renderer.render(this.scene, this.camera);
  };

  /** Draws only while `update` returns true, so a mat at rest costs nothing */
  private animate(update: (seconds: number) => boolean): void {
    this.stop();
    let startedAt: number | null = null;
    const tick = (now: number): void => {
      startedAt ??= now;
      const isRunning = update((now - startedAt) / 1000);
      this.render();
      if (isRunning) this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private stop(): void {
    cancelAnimationFrame(this.frameId);
  }

  private removeDice(): void {
    this.dice.forEach((die) => {
      this.scene.remove(die);
      die.dispose();
    });
    this.dice = [];
  }

  /** The dice that count glow, the others fade */
  private markResults(results: DieResult[], progress: number): void {
    this.dice.forEach((die, index) => {
      const { material } = die;
      if (results[index].isDropped) {
        if (!material.transparent) {
          material.transparent = true;
          material.needsUpdate = true;
        }
        material.opacity = 1 - progress * 0.6;
      } else {
        material.emissive.setHex(GLOW_COLOR);
        material.emissiveIntensity = progress * 0.06;
      }
    });
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.container;
    if (clientWidth === 0 || clientHeight === 0) return;

    this.renderer.setSize(clientWidth, clientHeight);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    this.matWidth = Math.min(MAX_MAT_WIDTH, MAT_DEPTH * this.camera.aspect);

    // Back off until the mat's corners are in view, which is where the invisible walls stand
    const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => new Vector3((x * this.matWidth) / 2, 0, (z * MAT_DEPTH) / 2)));
    for (let distance = 8; distance < 40; distance += 0.25) {
      this.camera.position.set(0, distance, distance * 0.3);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateMatrixWorld();
      const isInView = corners.every((corner) => {
        const { x, y } = corner.clone().project(this.camera);
        return Math.abs(x) <= 1.02 && Math.abs(y) <= 1.02;
      });
      if (isInView) break;
    }

    const reach = this.matWidth / 2 + 2;
    Object.assign(this.light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 });
    this.light.shadow.camera.updateProjectionMatrix();
    this.render();
  }
}

function applyPose(die: DieMesh, { position, rotation }: DiePose): void {
  die.position.copy(position);
  die.quaternion.copy(rotation);
}

const restHeight = (shape: DieShape, rotation: Quaternion): number =>
  -Math.min(...shape.vertices.map((vertex) => vertex.clone().applyQuaternion(rotation).y));

/** Lays the slot exactly on top and turns the die until its number reads the right way up. */
function uprightRotation(shape: DieShape, slot: number, from: Quaternion): Quaternion {
  const direction = shape.slots[slot].clone().applyQuaternion(from);
  const flat = new Quaternion().setFromUnitVectors(direction, UP).multiply(from);

  let angle: number;
  if (shape.sides === 4) {
    // The side that already faces the player most turns fully towards them
    const outward = shape.faces
      .map((face) => face.normal.clone().applyQuaternion(flat))
      .filter((normal) => normal.y > -0.5)
      .sort((a, b) => b.z - a.z)[0];
    angle = -Math.atan2(outward.x, outward.z);
  } else {
    const up = shape.faces[slot].up.clone().applyQuaternion(flat);
    angle = Math.atan2(up.x, -up.z);
  }

  return new Quaternion().setFromAxisAngle(UP, angle).multiply(flat);
}

function buildFelt(): CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = FELT_COLOR;
    context.fillRect(0, 0, size, size);
    for (let index = 0; index < 9000; index++) {
      context.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
      context.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 1);
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(10, 10);

  return texture;
}
