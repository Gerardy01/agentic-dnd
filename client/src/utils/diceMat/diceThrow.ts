import { Body, ConvexPolyhedron, Material, Plane, Vec3, World } from 'cannon-es';
import { Quaternion, Vector3 } from 'three';

// utils
import type { DieShape } from '@/utils/diceMat/diceShapes';

export const STEP_SECONDS = 1 / 120;

const MAX_STEPS = 480;
const MAX_ATTEMPTS = 12;
const STILL_STEPS = 8;
const LINEAR_DAMPING = 0.12;
const ANGULAR_DAMPING = 0.16;
const STILL_SPEED = 0.12;
const GRAVITY = 38;
// Movement too small to see, in units and radians
const UNSEEN_DISTANCE = 0.05;
const UNSEEN_ANGLE = 0.05;
// Below these a die only creeps over the felt, which then holds it
const CREEP_SPEED = 1.6;
const CREEP_SPIN = 2.2;
const CREEP_DAMPING = 0.97;
const UP = new Vector3(0, 1, 0);

export interface DiePose {
  position: Vector3;
  rotation: Quaternion;
}

export interface DiceThrow {
  /** Poses of every die, one entry per step */
  frames: DiePose[][];
  /** Which slot of each die ended up on top */
  slots: number[];
}

const between = (min: number, max: number): number => min + Math.random() * (max - min);
const eitherWay = (min: number, max: number): number => between(min, max) * (Math.random() < 0.5 ? -1 : 1);

export function topSlot(shape: DieShape, rotation: Quaternion): { slot: number; tilt: number } {
  const heights = shape.slots.map((direction) => direction.clone().applyQuaternion(rotation).dot(UP));
  const highest = Math.max(...heights);

  return { slot: heights.indexOf(highest), tilt: 1 - highest };
}

const toBodyShape = (shape: DieShape): ConvexPolyhedron =>
  new ConvexPolyhedron({
    vertices: shape.vertices.map(({ x, y, z }) => new Vec3(x, y, z)),
    faces: shape.faces.map((face) => [...face.corners]),
  });

function buildWorld(width: number, depth: number, felt: Material): World {
  const world = new World({ gravity: new Vec3(0, -GRAVITY, 0) });
  world.defaultContactMaterial.friction = 0.25;
  world.defaultContactMaterial.restitution = 0.5;

  // A plane faces +z until it is turned
  const planes: [position: Vec3, axis: Vec3, angle: number][] = [
    [new Vec3(0, 0, 0), new Vec3(1, 0, 0), -Math.PI / 2],
    [new Vec3(0, 0, -depth / 2), new Vec3(0, 1, 0), 0],
    [new Vec3(0, 0, depth / 2), new Vec3(0, 1, 0), Math.PI],
    [new Vec3(-width / 2, 0, 0), new Vec3(0, 1, 0), Math.PI / 2],
    [new Vec3(width / 2, 0, 0), new Vec3(0, 1, 0), -Math.PI / 2],
  ];
  planes.forEach(([position, axis, angle]) => {
    const plane = new Body({ mass: 0, material: felt, shape: new Plane(), position });
    plane.quaternion.setFromAxisAngle(axis, angle);
    world.addBody(plane);
  });

  return world;
}

function simulate(shapes: DieShape[], start: DiePose[], width: number, depth: number): DiceThrow & { isClean: boolean } {
  const world = buildWorld(width, depth, new Material('felt'));
  const bodies = shapes.map((shape, index) => {
    const { position, rotation } = start[index];
    const body = new Body({ mass: 1, shape: toBodyShape(shape) });
    body.position.set(position.x, position.y + 0.05, position.z);
    body.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    body.velocity.set(eitherWay(7, 15), between(15, 20), eitherWay(4, 10));
    body.angularVelocity.set(eitherWay(9, 20), eitherWay(4, 12), eitherWay(9, 20));
    world.addBody(body);
    return body;
  });

  const frames: DiePose[][] = [];
  let stillSteps = 0;
  while (frames.length < MAX_STEPS && stillSteps < STILL_STEPS) {
    bodies.forEach((body) => {
      const isCreeping = body.velocity.length() < CREEP_SPEED && body.angularVelocity.length() < CREEP_SPIN;
      body.linearDamping = isCreeping ? CREEP_DAMPING : LINEAR_DAMPING;
      body.angularDamping = isCreeping ? CREEP_DAMPING : ANGULAR_DAMPING;
    });
    world.step(STEP_SECONDS);
    frames.push(
      bodies.map(({ position, quaternion }) => ({
        position: new Vector3(position.x, position.y, position.z),
        rotation: new Quaternion(quaternion.x, quaternion.y, quaternion.z, quaternion.w),
      }))
    );
    const isStill = bodies.every((body) => body.velocity.length() < STILL_SPEED && body.angularVelocity.length() < STILL_SPEED);
    stillSteps = isStill ? stillSteps + 1 : 0;
  }

  const last = frames[frames.length - 1];
  const tops = shapes.map((shape, index) => topSlot(shape, last[index].rotation));
  const isInside = last.every(
    ({ position }) => Math.abs(position.x) < width / 2 && Math.abs(position.z) < depth / 2 && position.y > 0 && position.y < 2
  );

  return {
    frames,
    slots: tops.map((top) => top.slot),
    // Not leaning on a wall or on another die
    isClean: stillSteps >= STILL_STEPS && isInside && tops.every((top) => top.tilt < 0.002),
  };
}

/** Physics takes a while to call dice still; the player should not have to wait for that. */
function withoutStandstill(frames: DiePose[][]): DiePose[][] {
  const last = frames[frames.length - 1];
  const lastMoving = frames.findLastIndex((frame) =>
    frame.some(
      ({ position, rotation }, index) =>
        position.distanceTo(last[index].position) > UNSEEN_DISTANCE || rotation.angleTo(last[index].rotation) > UNSEEN_ANGLE
    )
  );

  return frames.slice(0, Math.max(lastMoving + 2, 2));
}

/**
 * Works out a whole throw before it is shown. The scene then puts the server's number on the side
 * that ends up on top, so the dice roll freely and still show the right result.
 */
export function planThrow(shapes: DieShape[], start: DiePose[], width: number, depth: number): DiceThrow {
  let plan = simulate(shapes, start, width, depth);
  for (let attempt = 1; attempt < MAX_ATTEMPTS && !plan.isClean; attempt++) {
    plan = simulate(shapes, start, width, depth);
  }

  return { frames: withoutStandstill(plan.frames), slots: plan.slots };
}
