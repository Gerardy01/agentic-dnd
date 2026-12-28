import { Vector2, Vector3 } from 'three';

export const DIE_SIDES = [4, 6, 8, 10, 12, 20] as const;
export type DieSides = (typeof DIE_SIDES)[number];

export interface DieFace {
  /** Indexes into the vertices, counter-clockwise seen from outside */
  corners: number[];
  center: Vector3;
  normal: Vector3;
  /** Which way is up for the number on this face */
  up: Vector3;
}

export interface DieShape {
  sides: DieSides;
  vertices: Vector3[];
  faces: DieFace[];
  /** One direction per number: the number that points up is the result. Faces, or for a d4 its corners. */
  slots: Vector3[];
}

// Distance from the middle to a corner, so that the dice look alike in size next to each other
const RADIUS: Record<DieSides, number> = { 4: 1.35, 6: 1.3, 8: 1.3, 10: 1.25, 12: 1.2, 20: 1.3 };
const PLANE_TOLERANCE = 1e-3;

function rawVertices(sides: DieSides): number[][] {
  const golden = (1 + Math.sqrt(5)) / 2;
  const signs = [-1, 1];

  switch (sides) {
    case 4:
      return [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];
    case 6:
      return signs.flatMap((x) => signs.flatMap((y) => signs.map((z) => [x, y, z])));
    case 8:
      return signs.flatMap((s) => [[s, 0, 0], [0, s, 0], [0, 0, s]]);
    case 10: {
      // The zigzag height at which each kite-shaped side is flat
      const zigzag = (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5));
      const belt = Array.from({ length: 10 }, (_, index) => {
        const angle = (index * Math.PI) / 5;
        return [Math.cos(angle), index % 2 ? zigzag : -zigzag, Math.sin(angle)];
      });
      return [...belt, [0, 1, 0], [0, -1, 0]];
    }
    case 12:
      return [
        ...signs.flatMap((x) => signs.flatMap((y) => signs.map((z) => [x, y, z]))),
        ...signs.flatMap((a) =>
          signs.flatMap((b) => [
            [0, a / golden, b * golden],
            [a / golden, b * golden, 0],
            [a * golden, 0, b / golden],
          ])
        ),
      ];
    case 20:
      return signs.flatMap((a) =>
        signs.flatMap((b) => [
          [0, a, b * golden],
          [a, b * golden, 0],
          [a * golden, 0, b],
        ])
      );
  }
}

/** The flat sides around a convex set of corners */
function findFaces(vertices: Vector3[], sides: DieSides): DieFace[] {
  const faces: DieFace[] = [];

  for (let a = 0; a < vertices.length; a++) {
    for (let b = a + 1; b < vertices.length; b++) {
      for (let c = b + 1; c < vertices.length; c++) {
        const normal = new Vector3()
          .subVectors(vertices[b], vertices[a])
          .cross(new Vector3().subVectors(vertices[c], vertices[a]))
          .normalize();
        if (normal.dot(vertices[a]) < 0) normal.negate();

        const distance = normal.dot(vertices[a]);
        if (vertices.some((vertex) => normal.dot(vertex) > distance + PLANE_TOLERANCE)) continue;
        if (faces.some((face) => face.normal.dot(normal) > 1 - PLANE_TOLERANCE)) continue;

        const onFace = vertices.map((_, index) => index).filter((index) => normal.dot(vertices[index]) > distance - PLANE_TOLERANCE);
        const center = onFace.reduce((sum, index) => sum.add(vertices[index]), new Vector3()).divideScalar(onFace.length);
        const axis = new Vector3().subVectors(vertices[onFace[0]], center).normalize();
        const side = new Vector3().crossVectors(normal, axis);
        const angleOf = (index: number): number => {
          const offset = new Vector3().subVectors(vertices[index], center);
          return Math.atan2(offset.dot(side), offset.dot(axis));
        };
        const corners = onFace.sort((first, second) => angleOf(first) - angleOf(second));

        // Towards a corner; on a d6 towards an edge, on a d10 towards its pole
        const top = sides === 10 ? corners.find((index) => index >= 10) ?? corners[0] : corners[0];
        const up = new Vector3().subVectors(vertices[top], center);
        if (sides === 6) up.add(vertices[corners[1]]).sub(center);

        faces.push({ corners, center, normal, up: up.normalize() });
      }
    }
  }

  return faces;
}

const shapes = new Map<DieSides, DieShape>();

export function getDieShape(sides: DieSides): DieShape {
  const known = shapes.get(sides);
  if (known) return known;

  const vertices = rawVertices(sides).map(([x, y, z]) => new Vector3(x, y, z).setLength(RADIUS[sides]));
  // A d10's belt and poles are equally far out only before the zigzag, so it is scaled as a whole
  if (sides === 10) rawVertices(10).forEach(([x, y, z], index) => vertices[index].set(x, y, z).multiplyScalar(RADIUS[10]));

  const faces = findFaces(vertices, sides);
  const slots = sides === 4 ? vertices.map((vertex) => vertex.clone().normalize()) : faces.map((face) => face.normal);
  const shape = { sides, vertices, faces, slots };
  shapes.set(sides, shape);

  return shape;
}

const oppositeOf = (shape: DieShape, slot: number): number =>
  shape.slots.findIndex((direction) => direction.dot(shape.slots[slot]) < -1 + PLANE_TOLERANCE);

/** Opposite sides add up to the number of sides plus one, as on real dice. */
function defaultNumbers(shape: DieShape): number[] {
  const { sides } = shape;
  if (sides === 4) return [1, 2, 3, 4];

  const numbers = new Array<number>(sides).fill(0);
  const pairs = sides / 2;
  let pair = 0;
  shape.slots.forEach((_, slot) => {
    if (numbers[slot]) return;
    // A stride and swapped halves spread the high numbers around the die
    const low = ((pair * (pairs === 10 ? 7 : pairs === 3 ? 1 : pairs - 1)) % pairs) + 1;
    numbers[slot] = pair % 2 ? sides + 1 - low : low;
    numbers[oppositeOf(shape, slot)] = sides + 1 - numbers[slot];
    pair += 1;
  });

  return numbers;
}

/** The number on each side, laid out so that `value` is on the given slot. */
export function numbersWith(shape: DieShape, slot: number, value: number): number[] {
  const numbers = defaultNumbers(shape);
  const from = numbers.indexOf(value);
  if (from === -1 || from === slot) return numbers;

  const swap = (a: number, b: number): void => {
    [numbers[a], numbers[b]] = [numbers[b], numbers[a]];
  };
  const opposite = oppositeOf(shape, slot);
  swap(from, slot);
  // The opposite sides move along, which keeps their sum
  if (opposite !== -1 && opposite !== from) swap(oppositeOf(shape, from), opposite);

  return numbers;
}

/** A face's corners on its own plane, with the face's middle at 0,0 and its up direction along +y */
export function flattenFace(shape: DieShape, face: DieFace): Vector2[] {
  const right = new Vector3().crossVectors(face.up, face.normal);

  return face.corners.map((corner) => {
    const offset = new Vector3().subVectors(shape.vertices[corner], face.center);
    return new Vector2(offset.dot(right), offset.dot(face.up));
  });
}
