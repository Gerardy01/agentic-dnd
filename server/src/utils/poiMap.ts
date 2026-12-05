import { DEFAULT_TILE_COLORS, FALLBACK_TILE_KINDS } from '@/constants/poiTiles';
import { ParsedPoiMap, Point, PoiLegendItem } from '@/interfaces/IPlay';
import { PoiTileDisplay, PoiTileDisplayEntry } from '@/interfaces/IWorld';
import { PoiFloorPatternEnum, PoiTileKindEnum, PoiWallPatternEnum } from '@/utils/enums';

// ==========================================
// Rules of a POI tile grid: what can be stood on.
// Shared by the agent tools and the scene, so they never disagree.
// x is the column, y is the row.
// ==========================================

export const WALKABLE_TILE_KINDS: PoiTileKindEnum[] = [
  PoiTileKindEnum.FLOOR,
  PoiTileKindEnum.VEGETATION,
  PoiTileKindEnum.DOOR,
];

const FALLBACK_ROOM_WIDTH = 12;
const FALLBACK_ROOM_HEIGHT = 8;

export const pointKey = (point: Point): string => `${point.x},${point.y}`;

const columnLabel = (x: number): string => {
  const letter = String.fromCharCode(65 + (x % 26));
  return x < 26 ? letter : `${columnLabel(Math.floor(x / 26) - 1)}${letter}`;
};

/** The tile name the player reads on the map: columns are lettered, rows numbered from 1 */
export const gridRef = ({ x, y }: Point): string => `${columnLabel(x)}${y + 1}`;

/** Positions are stored as a JSON string such as {"x":3,"y":4}. */
export function parsePosition(raw: string | null | undefined): Point | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    return Number.isInteger(parsed?.x) && Number.isInteger(parsed?.y) ? { x: parsed.x, y: parsed.y } : null;
  } catch {
    return null;
  }
}

/** A plain walled room, for a POI that has no usable map. */
function buildFallbackRoom(): { grid: string[][]; legend: PoiLegendItem[] } {
  const grid = Array.from({ length: FALLBACK_ROOM_HEIGHT }, (_row, y) =>
    Array.from({ length: FALLBACK_ROOM_WIDTH }, (_cell, x) => {
      const isEdge = x === 0 || y === 0 || x === FALLBACK_ROOM_WIDTH - 1 || y === FALLBACK_ROOM_HEIGHT - 1;
      return isEdge ? '#' : '.';
    })
  );

  return {
    grid,
    legend: [
      { symbol: '#', name: 'Wall' },
      { symbol: '.', name: 'Ground' },
    ],
  };
}

function readRawMap(rawMap: string | null): { grid: string[][]; legend: PoiLegendItem[] } {
  if (!rawMap) return buildFallbackRoom();

  try {
    const parsed = JSON.parse(rawMap);
    if (!Array.isArray(parsed?.map) || parsed.map.length === 0) return buildFallbackRoom();

    const grid: string[][] = parsed.map.map((row: string | string[]) =>
      typeof row === 'string' ? row.split('') : row
    );
    return { grid, legend: Array.isArray(parsed.legend) ? parsed.legend : [] };
  } catch {
    return buildFallbackRoom();
  }
}

function buildFallbackEntry(symbol: string): PoiTileDisplayEntry {
  const kind = FALLBACK_TILE_KINDS[symbol] ?? PoiTileKindEnum.OBJECT;
  let pattern: PoiTileDisplayEntry['pattern'] = null;
  if (kind === PoiTileKindEnum.FLOOR) pattern = PoiFloorPatternEnum.PLAIN;
  if (kind === PoiTileKindEnum.WALL) pattern = PoiWallPatternEnum.STONE;

  const isPlacedOnGround = kind === PoiTileKindEnum.OBJECT || kind === PoiTileKindEnum.DOOR;

  return {
    kind,
    color: DEFAULT_TILE_COLORS[kind],
    pattern,
    under: isPlacedOnGround ? '.' : null,
    svg: null,
    light: null,
  };
}

export function parsePoiMap(rawMap: string | null, storedDisplay: PoiTileDisplay | null): ParsedPoiMap {
  const { grid, legend } = readRawMap(rawMap);

  // POIs generated before tile display existed get default drawings
  const tileDisplay: PoiTileDisplay = {};
  for (const symbol of new Set(grid.flat())) {
    tileDisplay[symbol] = storedDisplay?.[symbol] ?? buildFallbackEntry(symbol);
  }

  return { grid, legend, tileDisplay };
}

export function tileKindAt(map: ParsedPoiMap, point: Point): PoiTileKindEnum | null {
  const symbol = map.grid[point.y]?.[point.x];
  if (symbol === undefined) return null;

  return map.tileDisplay[symbol]?.kind ?? null;
}

export function isWalkable(map: ParsedPoiMap, point: Point): boolean {
  const kind = tileKindAt(map, point);
  return kind !== null && WALKABLE_TILE_KINDS.includes(kind);
}

function listPoints(map: ParsedPoiMap): Point[] {
  return map.grid.flatMap((row, y) => row.map((_symbol, x) => ({ x, y })));
}

/** Where someone arriving would stand: by a door, otherwise the middle of the map. */
function entrancePoint(map: ParsedPoiMap): Point {
  const door = listPoints(map).find((point) => tileKindAt(map, point) === PoiTileKindEnum.DOOR);
  if (door) return door;

  return { x: Math.floor((map.grid[0]?.length ?? 0) / 2), y: Math.floor(map.grid.length / 2) };
}

/** The free walkable tile closest to `near` (or to the entrance). Null when the map is full. */
export function findFreeTile(map: ParsedPoiMap, near: Point | null, occupied: Set<string>): Point | null {
  const target = near ?? entrancePoint(map);
  const distance = (point: Point): number => Math.hypot(point.x - target.x, point.y - target.y);

  let best: Point | null = null;
  for (const point of listPoints(map)) {
    if (!isWalkable(map, point) || occupied.has(pointKey(point))) continue;
    if (!best || distance(point) < distance(best)) best = point;
  }

  return best;
}
