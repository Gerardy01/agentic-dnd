// utils
import { columnLabel, rowLabel } from '@/utils/gridRef';
import type { MapFrame, MapPoint, MapView } from '@/utils/mapCamera';

// interfaces
import type { PoiTileDisplay, PoiTileDisplayEntry } from '@/models/worldInterfaces';

// enums
import { PoiTileKindEnum, SceneTokenTypeEnum, type SceneTokenType } from '@/utils/enums';

// ==========================================
// Canvas renderer for POI tile maps
// Terrain (floor, wall, liquid, vegetation) is painted by code; objects and doors use their SVG.
// ==========================================

/** Resolution of the pre-rendered terrain, per tile */
export const POI_TERRAIN_TILE_SIZE = 48;

const LIQUID_LIGHT_INTENSITY = 0.35;
const FALLBACK_COLOR = '#8a7a62';

export type PoiTileImages = Record<string, HTMLImageElement>;

interface PoiLightSource {
  x: number;
  y: number;
  /** "r,g,b" */
  rgb: string;
  radius: number;
  intensity: number;
}

interface PoiLiquidTile {
  x: number;
  y: number;
  /** "r,g,b" */
  rippleRgb: string;
}

export interface PoiTerrain {
  canvas: HTMLCanvasElement;
  columns: number;
  rows: number;
  liquids: PoiLiquidTile[];
  lights: PoiLightSource[];
}

export interface PoiFrameOptions {
  tileSize: number;
  time: number;
  highlightSymbol: string | null;
  hoverTile: { x: number; y: number } | null;
  showGrid?: boolean;
}

interface PaintScope {
  g: CanvasRenderingContext2D;
  grid: string[][];
  display: PoiTileDisplay;
}

// ------------------------------------------
// Helpers
// ------------------------------------------

/** Deterministic per-tile noise, so a map looks the same on every render */
function noise(x: number, y: number, salt = 0): number {
  let hash = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 982451653)) | 0;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : parseInt(FALLBACK_COLOR.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/** Lightens (amount > 0) or darkens (amount < 0) a hex colour */
function shade(hex: string, amount: number): string {
  const mix = (channel: number): number =>
    Math.round(amount >= 0 ? channel + (255 - channel) * amount : channel * (1 + amount));
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}

function shadeRgb(hex: string, amount: number): string {
  return shade(hex, amount).slice(4, -1);
}

const entryAt = (scope: PaintScope, x: number, y: number): PoiTileDisplayEntry | null =>
  scope.display[scope.grid[y]?.[x] ?? ''] ?? null;

const isWall = (scope: PaintScope, x: number, y: number): boolean =>
  entryAt(scope, x, y)?.kind === PoiTileKindEnum.WALL;

const isPlaced = (entry: PoiTileDisplayEntry): boolean =>
  entry.kind === PoiTileKindEnum.OBJECT || entry.kind === PoiTileKindEnum.DOOR;

/** Linear gradient running inward from one edge of a tile */
function edgeGradient(
  g: CanvasRenderingContext2D,
  px: number,
  py: number,
  dx: number,
  dy: number,
  depth: number
): CanvasGradient {
  const T = POI_TERRAIN_TILE_SIZE;
  const x0 = dx === 1 ? px + T : px;
  const y0 = dy === 1 ? py + T : py;
  return dx !== 0 ? g.createLinearGradient(x0, 0, x0 - dx * depth, 0) : g.createLinearGradient(0, y0, 0, y0 - dy * depth);
}

const SIDES: [number, number][] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

// ------------------------------------------
// Terrain painters
// ------------------------------------------

function paintSpeckles(g: CanvasRenderingContext2D, x: number, y: number, color: string, count: number, size: number): void {
  const T = POI_TERRAIN_TILE_SIZE;
  g.fillStyle = color;
  for (let i = 0; i < count; i++) {
    g.fillRect(x * T + noise(x, y, 10 + i) * T, y * T + noise(x, y, 40 + i) * T, size, size);
  }
}

function paintFloor(scope: PaintScope, x: number, y: number, entry: PoiTileDisplayEntry): void {
  const { g } = scope;
  const T = POI_TERRAIN_TILE_SIZE;
  const px = x * T;
  const py = y * T;

  g.fillStyle = shade(entry.color, (noise(x, y, 1) - 0.5) * 0.08);
  g.fillRect(px, py, T, T);

  switch (entry.pattern) {
    case 'flagstone': {
      const topSplit = T * (0.3 + noise(x, y, 2) * 0.4);
      const bottomSplit = T * (0.25 + noise(x, y, 3) * 0.5);
      g.strokeStyle = shade(entry.color, -0.32);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(px, py + T / 2);
      g.lineTo(px + T, py + T / 2);
      g.moveTo(px + topSplit, py);
      g.lineTo(px + topSplit, py + T / 2);
      g.moveTo(px + bottomSplit, py + T / 2);
      g.lineTo(px + bottomSplit, py + T);
      g.stroke();
      paintSpeckles(g, x, y, 'rgba(0,0,0,0.12)', 4, 2);
      break;
    }
    case 'plank': {
      const boardHeight = T / 4;
      g.strokeStyle = shade(entry.color, -0.35);
      g.lineWidth = 1.5;
      g.beginPath();
      for (let board = 0; board < 4; board++) {
        const boardY = py + board * boardHeight;
        g.moveTo(px, boardY);
        g.lineTo(px + T, boardY);
        // Seams sit at a different place on every board, like a real floor
        const seam = px + noise(x, y + board, 5) * T;
        g.moveTo(seam, boardY);
        g.lineTo(seam, boardY + boardHeight);
      }
      g.stroke();
      paintSpeckles(g, x, y, shade(entry.color, -0.2), 3, 1.5);
      break;
    }
    case 'cobble': {
      g.fillStyle = shade(entry.color, -0.35);
      g.fillRect(px, py, T, T);
      for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 3; column++) {
          g.fillStyle = shade(entry.color, (noise(x * 3 + column, y * 3 + row, 4) - 0.5) * 0.25);
          g.beginPath();
          g.ellipse(
            px + (column + 0.5 + (row % 2) * 0.3) * (T / 3),
            py + (row + 0.5) * (T / 3),
            T / 7.5,
            T / 8.5,
            0,
            0,
            Math.PI * 2
          );
          g.fill();
        }
      }
      break;
    }
    case 'plate': {
      g.strokeStyle = shade(entry.color, -0.35);
      g.lineWidth = 2;
      g.strokeRect(px + 1, py + 1, T - 2, T - 2);
      g.fillStyle = shade(entry.color, 0.3);
      for (const [cornerX, cornerY] of [
        [5, 5],
        [T - 5, 5],
        [5, T - 5],
        [T - 5, T - 5],
      ]) {
        g.beginPath();
        g.arc(px + cornerX, py + cornerY, 1.8, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'grate': {
      g.fillStyle = shade(entry.color, -0.5);
      g.fillRect(px, py, T, T);
      g.strokeStyle = shade(entry.color, 0.25);
      g.lineWidth = 2.5;
      g.beginPath();
      for (let offset = 4; offset < T; offset += 8) {
        g.moveTo(px + offset, py);
        g.lineTo(px + offset, py + T);
      }
      g.moveTo(px, py + 2);
      g.lineTo(px + T, py + 2);
      g.moveTo(px, py + T - 2);
      g.lineTo(px + T, py + T - 2);
      g.stroke();
      break;
    }
    case 'dirt': {
      paintSpeckles(g, x, y, shade(entry.color, -0.22), 10, 2.5);
      paintSpeckles(g, x + 97, y, shade(entry.color, 0.15), 6, 2);
      break;
    }
    case 'sand': {
      paintSpeckles(g, x, y, shade(entry.color, 0.2), 10, 1.5);
      g.strokeStyle = shade(entry.color, -0.12);
      g.lineWidth = 1.2;
      g.beginPath();
      const waveY = py + T * (0.3 + noise(x, y, 6) * 0.4);
      g.moveTo(px, waveY);
      g.quadraticCurveTo(px + T / 2, waveY - T * 0.1, px + T, waveY);
      g.stroke();
      break;
    }
    default:
      paintSpeckles(g, x, y, 'rgba(0,0,0,0.08)', 4, 2);
  }
}

function paintVegetation(scope: PaintScope, x: number, y: number, entry: PoiTileDisplayEntry): void {
  const { g } = scope;
  const T = POI_TERRAIN_TILE_SIZE;
  const px = x * T;
  const py = y * T;

  g.fillStyle = shade(entry.color, (noise(x, y, 1) - 0.5) * 0.05);
  g.fillRect(px, py, T, T);

  // Soft patches that cross tile borders hide the grid
  for (let i = 0; i < 2; i++) {
    const centerX = px + noise(x, y, 80 + i) * T;
    const centerY = py + noise(x, y, 90 + i) * T;
    const patch = g.createRadialGradient(centerX, centerY, 0, centerX, centerY, T * 0.7);
    const tone = noise(x, y, 100 + i) > 0.5 ? '255,255,200' : '0,30,0';
    patch.addColorStop(0, `rgba(${tone},0.07)`);
    patch.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = patch;
    g.fillRect(px - T * 0.2, py - T * 0.2, T * 1.4, T * 1.4);
  }

  g.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const bladeX = px + noise(x, y, 30 + i) * T;
    const bladeY = py + noise(x, y, 50 + i) * T;
    g.strokeStyle = shade(entry.color, noise(x, y, 70 + i) > 0.5 ? 0.18 : -0.25);
    g.beginPath();
    g.moveTo(bladeX, bladeY);
    g.lineTo(bladeX + (noise(x, y, 110 + i) - 0.5) * 5, bladeY - 5);
    g.stroke();
  }
}

function paintLiquid(scope: PaintScope, x: number, y: number, entry: PoiTileDisplayEntry): void {
  const { g } = scope;
  const T = POI_TERRAIN_TILE_SIZE;
  const px = x * T;
  const py = y * T;

  g.fillStyle = shade(entry.color, (noise(x, y, 1) - 0.5) * 0.08);
  g.fillRect(px, py, T, T);

  // Shallows along every edge that touches land
  for (const [dx, dy] of SIDES) {
    if (entryAt(scope, x + dx, y + dy)?.kind === PoiTileKindEnum.LIQUID) continue;
    const gradient = edgeGradient(g, px, py, dx, dy, T * 0.32);
    gradient.addColorStop(0, shade(entry.color, 0.4));
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(px, py, T, T);
  }
}

function paintWallCap(scope: PaintScope, x: number, y: number, entry: PoiTileDisplayEntry): void {
  const { g } = scope;
  const T = POI_TERRAIN_TILE_SIZE;
  const px = x * T;
  const py = y * T;
  const line = shade(entry.color, -0.3);

  g.strokeStyle = line;
  g.lineWidth = 2;

  switch (entry.pattern) {
    case 'stone': {
      const offset = y % 2 ? T * 0.5 : 0;
      const top = px + ((offset + T * 0.25) % T);
      const bottom = px + ((offset + T * 0.75) % T);
      g.beginPath();
      g.moveTo(px, py + T / 2);
      g.lineTo(px + T, py + T / 2);
      g.moveTo(top, py);
      g.lineTo(top, py + T / 2);
      g.moveTo(bottom, py + T / 2);
      g.lineTo(bottom, py + T);
      g.stroke();
      break;
    }
    case 'brick': {
      const course = T / 4;
      g.lineWidth = 1.5;
      g.beginPath();
      for (let row = 0; row < 4; row++) {
        const rowY = py + row * course;
        g.moveTo(px, rowY);
        g.lineTo(px + T, rowY);
        const joint = px + (row % 2 ? T / 4 : (T * 3) / 4);
        g.moveTo(joint, rowY);
        g.lineTo(joint, rowY + course);
      }
      g.stroke();
      break;
    }
    case 'rock': {
      g.lineWidth = 1.5;
      g.beginPath();
      const startX = px + noise(x, y, 7) * T;
      g.moveTo(startX, py);
      g.lineTo(px + noise(x, y, 8) * T, py + T * 0.5);
      g.lineTo(px + noise(x, y, 9) * T, py + T);
      g.stroke();
      paintSpeckles(g, x, y, shade(entry.color, -0.25), 5, 3);
      paintSpeckles(g, x + 53, y, shade(entry.color, 0.15), 4, 2);
      break;
    }
    case 'wood': {
      g.lineWidth = 1.5;
      g.beginPath();
      for (let plank = 1; plank < 4; plank++) {
        g.moveTo(px + (plank * T) / 4, py);
        g.lineTo(px + (plank * T) / 4, py + T);
      }
      g.stroke();
      break;
    }
    case 'rivet': {
      g.strokeRect(px + 3, py + 3, T - 6, T - 6);
      g.fillStyle = shade(entry.color, 0.35);
      for (let offset = 8; offset < T; offset += 11) {
        for (const rivetY of [py + 7, py + T - 7]) {
          g.beginPath();
          g.arc(px + offset, rivetY, 1.6, 0, Math.PI * 2);
          g.fill();
        }
      }
      break;
    }
    default:
      break;
  }
}

function paintWall(scope: PaintScope, x: number, y: number, entry: PoiTileDisplayEntry): void {
  const { g } = scope;
  const T = POI_TERRAIN_TILE_SIZE;
  const px = x * T;
  const py = y * T;

  g.fillStyle = shade(entry.color, 0.06 + (noise(x, y, 1) - 0.5) * 0.08);
  g.fillRect(px, py, T, T);
  paintWallCap(scope, x, y, entry);

  // A visible face where the wall meets open ground to the south gives it height
  if (!isWall(scope, x, y + 1)) {
    const faceHeight = T * 0.38;
    const face = g.createLinearGradient(0, py + T - faceHeight, 0, py + T);
    face.addColorStop(0, shade(entry.color, -0.3));
    face.addColorStop(1, shade(entry.color, -0.55));
    g.fillStyle = face;
    g.fillRect(px, py + T - faceHeight, T, faceHeight);
  }

  // Outline only the sides facing open ground, so walls read as one continuous mass
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 2.5;
  g.beginPath();
  if (!isWall(scope, x, y - 1)) {
    g.moveTo(px, py + 1);
    g.lineTo(px + T, py + 1);
  }
  if (!isWall(scope, x, y + 1)) {
    g.moveTo(px, py + T - 1);
    g.lineTo(px + T, py + T - 1);
  }
  if (!isWall(scope, x - 1, y)) {
    g.moveTo(px + 1, py);
    g.lineTo(px + 1, py + T);
  }
  if (!isWall(scope, x + 1, y)) {
    g.moveTo(px + T - 1, py);
    g.lineTo(px + T - 1, py + T);
  }
  g.stroke();
}

/** Soft contact shadow on open ground next to a wall; the north wall casts the longest one */
function paintWallShadow(scope: PaintScope, x: number, y: number): void {
  const { g } = scope;
  const T = POI_TERRAIN_TILE_SIZE;
  const shadows = [
    { dx: 0, dy: -1, depth: 0.55, alpha: 0.5 },
    { dx: -1, dy: 0, depth: 0.3, alpha: 0.35 },
    { dx: 1, dy: 0, depth: 0.3, alpha: 0.35 },
    { dx: 0, dy: 1, depth: 0.18, alpha: 0.25 },
  ];

  for (const shadow of shadows) {
    if (!isWall(scope, x + shadow.dx, y + shadow.dy)) continue;
    const gradient = edgeGradient(g, x * T, y * T, shadow.dx, shadow.dy, T * shadow.depth);
    gradient.addColorStop(0, `rgba(0,0,0,${shadow.alpha})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(x * T, y * T, T, T);
  }
}

function paintGround(scope: PaintScope, x: number, y: number, entry: PoiTileDisplayEntry): void {
  if (entry.kind === PoiTileKindEnum.FLOOR) paintFloor(scope, x, y, entry);
  else if (entry.kind === PoiTileKindEnum.VEGETATION) paintVegetation(scope, x, y, entry);
  else if (entry.kind === PoiTileKindEnum.LIQUID) paintLiquid(scope, x, y, entry);
}

function paintPlaced(scope: PaintScope, x: number, y: number, entry: PoiTileDisplayEntry, image: HTMLImageElement | undefined): void {
  const { g } = scope;
  const T = POI_TERRAIN_TILE_SIZE;

  g.save();
  g.translate(x * T + T / 2, y * T + T / 2);
  // Doors are drawn horizontally; turn the ones set in a north-south wall
  if (entry.kind === PoiTileKindEnum.DOOR && isWall(scope, x, y - 1) && isWall(scope, x, y + 1)) {
    g.rotate(Math.PI / 2);
  }
  g.shadowColor = 'rgba(0,0,0,0.5)';
  g.shadowBlur = T * 0.12;
  g.shadowOffsetY = T * 0.07;

  if (image) {
    g.drawImage(image, -T / 2, -T / 2, T, T);
  } else {
    // No usable SVG: a plain marker in the object's colour
    const size = T * 0.56;
    g.fillStyle = entry.color;
    g.strokeStyle = shade(entry.color, -0.45);
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(-size / 2, -size / 2, size, size, T * 0.12);
    g.fill();
    g.stroke();
  }
  g.restore();
}

// ------------------------------------------
// Public API
// ------------------------------------------

/** Rasterises every object and door SVG once. Images that fail to load are skipped. */
export async function loadPoiTileImages(display: PoiTileDisplay): Promise<PoiTileImages> {
  const loaded = await Promise.all(
    Object.entries(display).map(
      ([symbol, entry]) =>
        new Promise<[string, HTMLImageElement] | null>((resolve) => {
          if (!entry.svg || !isPlaced(entry)) {
            resolve(null);
            return;
          }
          const image = new Image();
          image.onload = () => resolve([symbol, image]);
          image.onerror = () => resolve(null);
          // Loaded as an image, so nothing inside the SVG can run
          image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(entry.svg)}`;
        })
    )
  );

  return Object.fromEntries(loaded.filter((item): item is [string, HTMLImageElement] => item !== null));
}

/** Paints the static map once: ground, wall shadows, walls, then objects. */
export function buildPoiTerrain(grid: string[][], display: PoiTileDisplay, images: PoiTileImages): PoiTerrain {
  const T = POI_TERRAIN_TILE_SIZE;
  const rows = grid.length;
  const columns = grid[0]?.length ?? 0;
  const canvas = document.createElement('canvas');
  canvas.width = columns * T;
  canvas.height = rows * T;

  const g = canvas.getContext('2d');
  const terrain: PoiTerrain = { canvas, columns, rows, liquids: [], lights: [] };
  if (!g) return terrain;

  const scope: PaintScope = { g, grid, display };
  const forEachTile = (paint: (x: number, y: number, entry: PoiTileDisplayEntry, symbol: string) => void): void => {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const symbol = grid[y][x];
        const entry = display[symbol];
        if (entry) paint(x, y, entry, symbol);
      }
    }
  };

  forEachTile((x, y, entry) => {
    if (entry.kind === PoiTileKindEnum.WALL) return;
    const groundEntry = isPlaced(entry) && entry.under ? display[entry.under] : entry;
    if (groundEntry) paintGround(scope, x, y, groundEntry);
  });
  forEachTile((x, y, entry) => {
    if (entry.kind !== PoiTileKindEnum.WALL) paintWallShadow(scope, x, y);
  });
  forEachTile((x, y, entry) => {
    if (entry.kind === PoiTileKindEnum.WALL) paintWall(scope, x, y, entry);
  });
  forEachTile((x, y, entry, symbol) => {
    if (isPlaced(entry)) paintPlaced(scope, x, y, entry, images[symbol]);
  });

  forEachTile((x, y, entry) => {
    if (entry.kind === PoiTileKindEnum.LIQUID) {
      terrain.liquids.push({ x, y, rippleRgb: shadeRgb(entry.color, 0.6) });
    }
    if (entry.light) {
      terrain.lights.push({
        x,
        y,
        rgb: hexToRgb(entry.light.color).join(','),
        radius: entry.light.radius,
        intensity: entry.kind === PoiTileKindEnum.LIQUID ? LIQUID_LIGHT_INTENSITY : 1,
      });
    }
  });

  return terrain;
}

/** A dark line with a pale one beside it, so the grid reads on both light and dark ground */
function drawPoiGrid(ctx: CanvasRenderingContext2D, columns: number, rows: number, ts: number): void {
  const width = columns * ts;
  const height = rows * ts;
  const lines: [string, number][] = [
    ['rgba(0,0,0,0.6)', 0],
    ['rgba(255,244,214,0.22)', 1],
  ];

  ctx.save();
  ctx.lineWidth = 1;
  for (const [color, offset] of lines) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let x = 0; x <= columns; x++) {
      // The last line is pulled inside the canvas
      const lineX = Math.min(Math.round(x * ts) + offset, Math.floor(width) - 1) + 0.5;
      ctx.moveTo(lineX, 0);
      ctx.lineTo(lineX, height);
    }
    for (let y = 0; y <= rows; y++) {
      const lineY = Math.min(Math.round(y * ts) + offset, Math.floor(height) - 1) + 0.5;
      ctx.moveTo(0, lineY);
      ctx.lineTo(width, lineY);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws one animation frame: terrain, water ripples, glowing lights, grid and highlights. */
export function drawPoiFrame(
  ctx: CanvasRenderingContext2D,
  terrain: PoiTerrain,
  grid: string[][],
  options: PoiFrameOptions
): void {
  const { tileSize: ts, time, highlightSymbol, hoverTile, showGrid } = options;
  const width = terrain.columns * ts;
  const height = terrain.rows * ts;

  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(terrain.canvas, 0, 0, width, height);

  // Ripples drifting across liquid tiles
  ctx.lineWidth = Math.max(1, ts * 0.05);
  for (const liquid of terrain.liquids) {
    const sx = liquid.x * ts;
    const sy = liquid.y * ts;
    const alpha = 0.15 + 0.2 * (0.5 + 0.5 * Math.sin(time * 1.6 + noise(liquid.x, liquid.y, 9) * 6.28));
    ctx.strokeStyle = `rgba(${liquid.rippleRgb},${alpha})`;
    ctx.beginPath();
    for (const band of [0.34, 0.7]) {
      const drift = Math.sin(time * 1.2 + liquid.x * 0.8 + band * 6) * ts * 0.12;
      const bandY = sy + ts * band + Math.sin(time * 2 + liquid.y + band * 4) * ts * 0.04;
      ctx.moveTo(sx + ts * 0.15 + drift, bandY);
      ctx.quadraticCurveTo(sx + ts * 0.45 + drift, bandY - ts * 0.09, sx + ts * 0.75 + drift, bandY);
    }
    ctx.stroke();
  }

  // Glow from lamps, lava, magic water...
  ctx.globalCompositeOperation = 'lighter';
  for (const light of terrain.lights) {
    const flicker = 0.85 + 0.15 * Math.sin(time * 7 + noise(light.x, light.y, 5) * 20) * Math.sin(time * 3.1 + light.x);
    const lightX = (light.x + 0.5) * ts;
    const lightY = (light.y + 0.5) * ts;
    const radius = light.radius * ts;
    const glow = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, radius);
    glow.addColorStop(0, `rgba(${light.rgb},${0.3 * light.intensity * flicker})`);
    glow.addColorStop(1, `rgba(${light.rgb},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(lightX - radius, lightY - radius, radius * 2, radius * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  // Dim everything except the symbol hovered in the legend
  if (highlightSymbol) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    for (let y = 0; y < terrain.rows; y++) {
      for (let x = 0; x < terrain.columns; x++) {
        if (grid[y][x] !== highlightSymbol) ctx.fillRect(x * ts, y * ts, ts, ts);
      }
    }
  }

  if (showGrid) drawPoiGrid(ctx, terrain.columns, terrain.rows, ts);

  if (hoverTile) {
    ctx.strokeStyle = 'rgba(255,240,200,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(hoverTile.x * ts + 1, hoverTile.y * ts + 1, ts - 2, ts - 2);
  }
}

const RULER_BACKGROUND = '#0b0a08';
const RULER_TEXT = '#d8cfb8';
const RULER_ACTIVE = '#c8934f';
/** Below this tile size only every other label fits */
const MIN_LABELLED_TILE_SIZE = 16;

/**
 * Column letters and row numbers, in viewport coordinates. They sit against the map and stay at the
 * edge of the viewport when the map is dragged past it.
 */
export function drawPoiRulers(
  ctx: CanvasRenderingContext2D,
  view: MapView,
  frame: MapFrame,
  activeTile: MapPoint | null
): void {
  const { tileSize: ts, offsetX, offsetY } = view;
  const { insetLeft, insetTop, columns, rows, width, height } = frame;
  const stripX = Math.max(0, offsetX - insetLeft);
  const stripY = Math.max(0, offsetY - insetTop);

  // The part of the map that is in view next to the rulers
  const left = Math.max(offsetX, stripX + insetLeft);
  const right = Math.min(offsetX + columns * ts, width);
  const top = Math.max(offsetY, stripY + insetTop);
  const bottom = Math.min(offsetY + rows * ts, height);
  const step = ts < MIN_LABELLED_TILE_SIZE ? 2 : 1;

  ctx.save();
  ctx.font = `600 ${Math.round(Math.min(12, Math.max(9, ts * 0.45)))}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const drawStrip = (x: number, y: number, w: number, h: number, labels: () => void): void => {
    ctx.save();
    ctx.fillStyle = RULER_BACKGROUND;
    ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    labels();
    ctx.restore();
  };

  const drawLabel = (text: string, isActive: boolean, cell: [number, number, number, number]): void => {
    const [x, y, w, h] = cell;
    if (isActive) {
      ctx.fillStyle = RULER_ACTIVE;
      ctx.fillRect(x, y, w, h);
    }
    ctx.fillStyle = isActive ? RULER_BACKGROUND : RULER_TEXT;
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  };

  drawStrip(left, stripY, right - left, insetTop, () => {
    for (let x = 0; x < columns; x++) {
      const isActive = activeTile?.x === x;
      if (x % step === 0 || isActive) drawLabel(columnLabel(x), isActive, [offsetX + x * ts, stripY, ts, insetTop]);
    }
  });
  drawStrip(stripX, top, insetLeft, bottom - top, () => {
    for (let y = 0; y < rows; y++) {
      const isActive = activeTile?.y === y;
      if (y % step === 0 || isActive) drawLabel(rowLabel(y), isActive, [stripX, offsetY + y * ts, insetLeft, ts]);
    }
  });

  ctx.fillStyle = RULER_BACKGROUND;
  ctx.fillRect(stripX, stripY, left - stripX, insetTop);
  ctx.fillRect(stripX, stripY, insetLeft, top - stripY);
  ctx.restore();
}

/** A single tile from the painted terrain, for legend thumbnails */
export function cropPoiTile(terrain: PoiTerrain, x: number, y: number): string {
  const T = POI_TERRAIN_TILE_SIZE;
  const preview = document.createElement('canvas');
  preview.width = T;
  preview.height = T;
  preview.getContext('2d')?.drawImage(terrain.canvas, x * T, y * T, T, T, 0, 0, T, T);
  return preview.toDataURL();
}

// ------------------------------------------
// Play tokens, drawn on top of a frame
// ------------------------------------------

export interface PoiToken {
  type: SceneTokenType;
  x: number;
  y: number;
  /** One or two letters shown inside the token */
  label: string;
  /** Combat: whose turn it is, a creature that can be aimed at, or one out of the fight */
  ring?: 'active' | 'target' | 'down';
}

/** A tile tinted on top of the map, e.g. where the player can still move in a fight */
export interface PoiMark {
  x: number;
  y: number;
  kind: 'move' | 'range';
}

/** Text that rises from a token and fades, e.g. "-3" when it is hit */
export interface PoiFloater {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  /** performance.now() time it appears; it waits until then */
  startsAt: number;
  isBig?: boolean;
}

export const FLOATER_DURATION_MS = 1600;

export function drawPoiFloaters(ctx: CanvasRenderingContext2D, floaters: PoiFloater[], tileSize: number, now: number): void {
  for (const floater of floaters) {
    const progress = (now - floater.startsAt) / FLOATER_DURATION_MS;
    if (progress < 0 || progress > 1) continue;

    // Pops in, rises about a tile, fades over the last part
    const scale = progress < 0.12 ? 0.6 + (progress / 0.12) * 0.5 : 1.1 - Math.min(0.1, (progress - 0.12) * 0.4);
    const size = tileSize * (floater.isBig ? 0.78 : 0.6) * scale;
    const x = (floater.x + 0.5) * tileSize;
    const y = (floater.y + 0.1) * tileSize - progress * tileSize * 0.9;

    ctx.save();
    ctx.globalAlpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
    ctx.font = `800 ${Math.round(size)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, size * 0.16);
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.9)';
    ctx.strokeText(floater.text, x, y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, x, y);
    ctx.restore();
  }
}

export function drawPoiMarks(ctx: CanvasRenderingContext2D, marks: PoiMark[], tileSize: number): void {
  ctx.save();
  ctx.lineWidth = Math.max(1, tileSize * 0.04);
  for (const mark of marks) {
    const isMove = mark.kind === 'move';
    ctx.fillStyle = isMove ? 'rgba(120, 190, 255, 0.28)' : 'rgba(176, 72, 66, 0.25)';
    ctx.strokeStyle = isMove ? 'rgba(160, 210, 255, 0.75)' : 'rgba(220, 110, 100, 0.8)';
    const inset = tileSize * 0.08;
    ctx.fillRect(mark.x * tileSize + inset, mark.y * tileSize + inset, tileSize - inset * 2, tileSize - inset * 2);
    ctx.strokeRect(mark.x * tileSize + inset, mark.y * tileSize + inset, tileSize - inset * 2, tileSize - inset * 2);
  }
  ctx.restore();
}

const TOKEN_COLORS: Record<SceneTokenType, string> = {
  player: '#b04842',
  npc: '#3e6a8a',
  monster: '#5b2a63',
  item: '#c8934f',
};

// Later types are drawn over earlier ones
const TOKEN_DRAW_ORDER: SceneTokenType[] = [
  SceneTokenTypeEnum.ITEM,
  SceneTokenTypeEnum.MONSTER,
  SceneTokenTypeEnum.NPC,
  SceneTokenTypeEnum.PLAYER,
];

export function drawPoiTokens(
  ctx: CanvasRenderingContext2D,
  tokens: PoiToken[],
  tileSize: number,
  time: number
): void {
  const sorted = [...tokens].sort((a, b) => TOKEN_DRAW_ORDER.indexOf(a.type) - TOKEN_DRAW_ORDER.indexOf(b.type));

  for (const token of sorted) {
    const centerX = (token.x + 0.5) * tileSize;
    const centerY = (token.y + 0.5) * tileSize;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = tileSize * 0.15;
    ctx.fillStyle = TOKEN_COLORS[token.type];
    ctx.beginPath();

    if (token.type === SceneTokenTypeEnum.ITEM) {
      // A small diamond in the corner, so it stays visible under a creature
      const size = tileSize * 0.18;
      const x = centerX + tileSize * 0.24;
      const y = centerY + tileSize * 0.24;
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      continue;
    }

    const radius = tileSize * 0.38;
    if (token.ring === 'down') ctx.globalAlpha = 0.4;
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (token.ring === 'active' || token.ring === 'target') {
      ctx.save();
      ctx.lineWidth = Math.max(2, tileSize * 0.08);
      ctx.strokeStyle = token.ring === 'active' ? '#f2d27a' : '#ff6b5e';
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 4);
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + tileSize * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const isPlayer = token.type === SceneTokenTypeEnum.PLAYER;
    ctx.lineWidth = Math.max(1.5, tileSize * 0.07);
    ctx.strokeStyle = isPlayer ? '#f2d27a' : '#efe6d2';
    ctx.stroke();

    if (isPlayer) {
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 3);
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + tileSize * 0.09, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(tileSize * 0.4)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(token.label, centerX, centerY + tileSize * 0.02);
    ctx.restore();
  }
}
