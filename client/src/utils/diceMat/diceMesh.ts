import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three';

// utils
import { flattenFace, getDieShape, type DieShape, type DieSides } from '@/utils/diceMat/diceShapes';

const CELL = 256;
const COLUMNS = 5;
const DIE_COLOR = '#7d2230';
const EDGE_COLOR = '#b4584f';
const NUMBER_COLOR = '#f6d98c';
// Not the app's own font: its old-style numerals make a 1 look like an I
const DICE_FONT = '"Helvetica Neue", Arial, sans-serif';

// Height of the number compared with the distance from the face's middle to its furthest corner
const NUMBER_SIZE: Record<DieSides, number> = { 4: 0.42, 6: 1, 8: 0.76, 10: 0.66, 12: 0.86, 20: 0.7 };

/** Each face has a square of the texture; this is how many pixels one unit of the die takes there */
const faceScale = (shape: DieShape): number =>
  (CELL * 0.48) / Math.max(...shape.faces.flatMap((face) => flattenFace(shape, face).map((point) => point.length())));

export class DieMesh extends Mesh<BufferGeometry, MeshStandardMaterial> {
  readonly shape: DieShape;
  private readonly canvas: HTMLCanvasElement;

  constructor(sides: DieSides, anisotropy: number) {
    const shape = getDieShape(sides);
    const canvas = document.createElement('canvas');
    canvas.width = CELL * COLUMNS;
    canvas.height = CELL * Math.ceil(shape.faces.length / COLUMNS);

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = anisotropy;

    super(buildGeometry(shape, canvas), new MeshStandardMaterial({ map: texture, roughness: 0.38, metalness: 0.08 }));
    this.shape = shape;
    this.canvas = canvas;
    this.castShadow = true;
  }

  /** One number per slot of the shape */
  setNumbers(numbers: number[]): void {
    const context = this.canvas.getContext('2d');
    if (!context) return;

    const { shape } = this;
    const scale = faceScale(shape);
    context.fillStyle = DIE_COLOR;
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.lineJoin = 'round';

    shape.faces.forEach((face, index) => {
      const points = flattenFace(shape, face);
      const reach = Math.max(...points.map((point) => point.length())) * scale;
      const fontSize = reach * NUMBER_SIZE[shape.sides];

      context.save();
      context.translate((index % COLUMNS) * CELL + CELL / 2, Math.floor(index / COLUMNS) * CELL + CELL / 2);

      context.strokeStyle = EDGE_COLOR;
      context.lineWidth = 7;
      context.beginPath();
      points.forEach((point) => context.lineTo(point.x * scale, -point.y * scale));
      context.closePath();
      context.stroke();

      context.fillStyle = NUMBER_COLOR;
      context.font = `700 ${fontSize}px ${DICE_FONT}`;
      if (shape.sides === 4) {
        // A d4 lands on a side, so each side shows the numbers of its three corners
        points.forEach((point, corner) => {
          context.save();
          context.rotate(Math.atan2(point.x, point.y));
          drawNumber(context, numbers[face.corners[corner]], fontSize, -reach * 0.46, false);
          context.restore();
        });
      } else {
        drawNumber(context, numbers[index], fontSize, 0, shape.sides > 8);
      }
      context.restore();
    });

    if (this.material.map) this.material.map.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.map?.dispose();
    this.material.dispose();
  }
}

function drawNumber(context: CanvasRenderingContext2D, value: number, fontSize: number, y: number, isUnderlined: boolean): void {
  const text = String(value);
  const box = context.measureText(text);
  const baseline = y + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  context.fillText(text, 0, baseline);

  // Tells a 6 from a 9
  if (isUnderlined && (value === 6 || value === 9)) {
    context.fillRect(-box.width / 2, baseline + fontSize * 0.09, box.width, fontSize * 0.07);
  }
}

function buildGeometry(shape: DieShape, canvas: HTMLCanvasElement): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const scale = faceScale(shape);

  shape.faces.forEach((face, index) => {
    const points = flattenFace(shape, face);
    const middleX = (index % COLUMNS) * CELL + CELL / 2;
    const middleY = Math.floor(index / COLUMNS) * CELL + CELL / 2;

    for (let corner = 1; corner < face.corners.length - 1; corner++) {
      [0, corner, corner + 1].forEach((point) => {
        positions.push(...shape.vertices[face.corners[point]].toArray());
        normals.push(...face.normal.toArray());
        uvs.push(
          (middleX + points[point].x * scale) / canvas.width,
          1 - (middleY - points[point].y * scale) / canvas.height
        );
      });
    }
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));

  return geometry;
}
