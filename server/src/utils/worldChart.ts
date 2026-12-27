// ==========================================
// The world map: one plane for the whole world, x grows east, y grows south (north is up), 0 to WORLD_SIZE.
// The cartographer model proposes positions; these pure functions make them consistent
// (children inside their parent) and turn two positions into a bearing for the DM.
// ==========================================

import { WorldChartReturn } from '@/interfaces/IWorld';

export const WORLD_SIZE = 1000;

const MIN_TOP_RADIUS = 40;
const MAX_TOP_RADIUS = 400;
const MIN_CHILD_RADIUS = 4;
/** A child area never takes more than this share of its parent's radius */
const MAX_CHILD_SHARE = 0.7;
/** How deep inside its area a place sits at most, so its dot stays inside the drawn circle */
const POI_INSET = 0.85;
const MIN_WIDTH_KM = 5;
const MAX_WIDTH_KM = 20000;

export type ChartArea = { id: number; parentId: number | null; depth: number };
export type ChartPoi = { id: number; areaId: number };
export type AreaPosition = { x: number; y: number; radius: number };
export type Point2D = { x: number; y: number };
export type ProposedChart = {
  widthKm: number;
  areas: { id: number; x: number; y: number; radius: number }[];
  pois: { id: number; x: number; y: number }[];
};
export type SettledChart = {
  widthKm: number;
  areas: Map<number, AreaPosition>;
  pois: Map<number, Point2D>;
};

type ChartedAreaRow = {
  id: number;
  parent_area_id: number | null;
  depth: number;
  name: string;
  world_x: number | null;
  world_y: number | null;
  world_radius: number | null;
  pois?: { id: number; name: string; world_x: number | null; world_y: number | null }[];
};

/** The drawn world map: whatever has a position */
export function toWorldChart(widthKm: number, areas: ChartedAreaRow[]): WorldChartReturn {
  return {
    widthKm,
    areas: areas.flatMap((area) =>
      area.world_x !== null && area.world_y !== null && area.world_radius !== null
        ? [
            {
              id: area.id,
              parentId: area.parent_area_id,
              depth: area.depth,
              name: area.name,
              x: area.world_x,
              y: area.world_y,
              radius: area.world_radius,
            },
          ]
        : []
    ),
    pois: areas.flatMap((area) =>
      (area.pois ?? []).flatMap((poi) =>
        poi.world_x !== null && poi.world_y !== null
          ? [{ id: poi.id, areaId: area.id, name: poi.name, x: poi.world_x, y: poi.world_y }]
          : []
      )
    ),
  };
}

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Moves a point inside a circle when it lies outside it */
function keepInside(point: Point2D, centre: Point2D, maxDistance: number): Point2D {
  const dx = point.x - centre.x;
  const dy = point.y - centre.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= maxDistance) return point;
  if (distance === 0) return centre;

  const scale = Math.max(maxDistance, 0) / distance;
  return { x: centre.x + dx * scale, y: centre.y + dy * scale };
}

/** A spot for something the model left out: spread around the parent by its position among siblings */
function fallbackPoint(centre: Point2D, spread: number, index: number, count: number): Point2D {
  const angle = (2 * Math.PI * index) / Math.max(count, 1) - Math.PI / 2;
  return { x: centre.x + Math.cos(angle) * spread, y: centre.y + Math.sin(angle) * spread };
}

/** Places one area inside its parent (or on the plane for a top-level area), from a proposal or a fallback */
export function settleArea(
  proposal: { x?: number; y?: number; radius?: number } | undefined,
  parent: AreaPosition | null,
  siblingIndex: number,
  siblingCount: number
): AreaPosition {
  const hasProposal = proposal && isNumber(proposal.x) && isNumber(proposal.y);

  if (!parent) {
    const radius = clamp(isNumber(proposal?.radius) ? proposal.radius : WORLD_SIZE / 8, MIN_TOP_RADIUS, MAX_TOP_RADIUS);
    const centre = hasProposal
      ? { x: proposal.x as number, y: proposal.y as number }
      : fallbackPoint({ x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 }, WORLD_SIZE / 4, siblingIndex, siblingCount);
    return { x: clamp(centre.x, 0, WORLD_SIZE), y: clamp(centre.y, 0, WORLD_SIZE), radius };
  }

  const maxRadius = Math.max(parent.radius * MAX_CHILD_SHARE, MIN_CHILD_RADIUS);
  const radius = clamp(isNumber(proposal?.radius) ? proposal.radius : parent.radius / 3, MIN_CHILD_RADIUS, maxRadius);
  const centre = hasProposal
    ? { x: proposal.x as number, y: proposal.y as number }
    : fallbackPoint(parent, parent.radius / 2, siblingIndex, siblingCount);

  return { ...keepInside(centre, parent, parent.radius - radius), radius };
}

/** Places one POI inside its area */
export function settlePoi(
  proposal: { x?: number; y?: number } | undefined,
  area: AreaPosition,
  siblingIndex: number,
  siblingCount: number
): Point2D {
  const point =
    proposal && isNumber(proposal.x) && isNumber(proposal.y)
      ? { x: proposal.x, y: proposal.y }
      : fallbackPoint(area, area.radius / 2, siblingIndex, siblingCount);

  return keepInside(point, area, area.radius * POI_INSET);
}

/**
 * Turns the model's proposal into a consistent chart: every area and POI gets a position, children lie inside
 * their parent, everything stays on the plane. Areas are settled parents first.
 */
export function settleChart(areas: ChartArea[], pois: ChartPoi[], proposal: ProposedChart): SettledChart {
  const proposedAreas = new Map(proposal.areas.map((entry) => [entry.id, entry]));
  const proposedPois = new Map(proposal.pois.map((entry) => [entry.id, entry]));
  const settledAreas = new Map<number, AreaPosition>();

  [...areas]
    .sort((left, right) => left.depth - right.depth || left.id - right.id)
    .forEach((area) => {
      const siblings = areas.filter((other) => other.parentId === area.parentId);
      const parent = area.parentId !== null ? (settledAreas.get(area.parentId) ?? null) : null;
      settledAreas.set(
        area.id,
        settleArea(proposedAreas.get(area.id), parent, siblings.findIndex((other) => other.id === area.id), siblings.length)
      );
    });

  const settledPois = new Map<number, Point2D>();
  pois.forEach((poi) => {
    const area = settledAreas.get(poi.areaId);
    if (!area) return;
    const siblings = pois.filter((other) => other.areaId === poi.areaId);
    settledPois.set(
      poi.id,
      settlePoi(proposedPois.get(poi.id), area, siblings.findIndex((other) => other.id === poi.id), siblings.length)
    );
  });

  return {
    widthKm: Math.round(clamp(isNumber(proposal.widthKm) ? proposal.widthKm : 1000, MIN_WIDTH_KM, MAX_WIDTH_KM)),
    areas: settledAreas,
    pois: settledPois,
  };
}

// ------------------------------------------
// Bearings
// ------------------------------------------

const COMPASS_POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Kilometres between two points of a world that is `widthKm` wide */
export const distanceKm = (from: Point2D, to: Point2D, widthKm: number): number =>
  (Math.hypot(to.x - from.x, to.y - from.y) / WORLD_SIZE) * widthKm;

function describeDistance(kilometres: number): string {
  if (kilometres < 1) return 'less than a kilometre';
  if (kilometres < 10) return `about ${Math.round(kilometres)} km`;
  if (kilometres < 100) return `about ${Math.round(kilometres / 5) * 5} km`;
  return `about ${Math.round(kilometres / 10) * 10} km`;
}

/** "north-east, about 3 km" from one point to another; "right here" when they nearly touch */
export function describeBearing(from: Point2D, to: Point2D, widthKm: number): string {
  const kilometres = distanceKm(from, to, widthKm);
  if (kilometres < 0.2) return 'right here';

  // y grows south, so north is negative y; 0 degrees = north, clockwise
  const degrees = (Math.atan2(to.x - from.x, -(to.y - from.y)) * 180) / Math.PI;
  const point = COMPASS_POINTS[Math.round(((degrees + 360) % 360) / 45) % COMPASS_POINTS.length];

  return `${point}, ${describeDistance(kilometres)}`;
}
