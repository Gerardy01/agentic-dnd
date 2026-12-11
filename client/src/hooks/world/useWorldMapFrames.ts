import { useMemo } from 'react';

// interfaces
import type { WorldChart, WorldMapFocus } from '@/models/worldInterfaces';

export const WorldMapViewEnum = {
  NEARBY: 'nearby',
  REGION: 'region',
  WORLD: 'world',
} as const;

export type WorldMapView = (typeof WorldMapViewEnum)[keyof typeof WorldMapViewEnum];

export type Box = { x: number; y: number; width: number; height: number };

export interface WorldMapFrame {
  viewBox: string;
  /** The same as viewBox, as numbers */
  box: Box;
  /** Text and marks scale with the view, so they look the same size at any zoom */
  unit: number;
  scaleBar: { length: number; label: string };
  /** Which areas get their name written */
  labelledAreaIds: Set<number>;
  /** Which places get their name written */
  labelledPoiIds: Set<number>;
}

interface UseWorldMapFramesReturn {
  frames: Record<WorldMapView, WorldMapFrame>;
  /** Areas in drawing order: larger (outer) first, so inner areas sit on top */
  drawOrder: WorldChart['areas'];
  focusAreaIds: Set<number>;
}

const WORLD_UNITS = 1000;
const PADDING_SHARE = 0.08;
const NICE_STEPS = [1, 2, 5];

const pad = (box: Box): Box => {
  const side = Math.max(box.width, box.height);
  const padding = side * PADDING_SHARE;
  // Square, so the map keeps its shape in a square frame
  return {
    x: box.x + box.width / 2 - side / 2 - padding,
    y: box.y + box.height / 2 - side / 2 - padding,
    width: side + padding * 2,
    height: side + padding * 2,
  };
};

const boundsOf = (circles: { x: number; y: number; radius: number }[]): Box => {
  if (circles.length === 0) return { x: 0, y: 0, width: WORLD_UNITS, height: WORLD_UNITS };

  const minX = Math.min(...circles.map((circle) => circle.x - circle.radius));
  const minY = Math.min(...circles.map((circle) => circle.y - circle.radius));
  const maxX = Math.max(...circles.map((circle) => circle.x + circle.radius));
  const maxY = Math.max(...circles.map((circle) => circle.y + circle.radius));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
};

/** A round length (1, 2, 5, 10, 20… km) about a quarter of the view wide */
function scaleBarFor(viewWidth: number, widthKm: number): WorldMapFrame['scaleBar'] {
  const kmPerUnit = widthKm / WORLD_UNITS;
  const target = (viewWidth / 4) * kmPerUnit;
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(target, 0.001)));
  const kilometres = NICE_STEPS.map((step) => step * magnitude).reduce((best, candidate) =>
    Math.abs(candidate - target) < Math.abs(best - target) ? candidate : best
  );

  return { length: kilometres / kmPerUnit, label: `${kilometres} km` };
}

/**
 * The three views of a world map around a focus (the player's place, or what is selected):
 * Nearby (the focus area and the areas beside it), Region (the largest area it is in), World.
 * Without a focus, Nearby and Region show the whole world.
 */
export default function useWorldMapFrames(chart: WorldChart, focus: WorldMapFocus): UseWorldMapFramesReturn {
  const focusAreaIds = useMemo(() => new Set(focus.areaIds), [focus.areaIds]);
  const drawOrder = useMemo(
    () => [...chart.areas].sort((left, right) => left.depth - right.depth || right.radius - left.radius),
    [chart.areas]
  );

  const frames = useMemo(() => {
    const areaById = new Map(chart.areas.map((area) => [area.id, area]));
    const region = areaById.get(focus.areaIds[0]);
    const home = areaById.get(focus.areaIds[focus.areaIds.length - 1]);
    // The area that holds the focus area and its neighbours (the focus area itself when it is top level)
    const surrounding = home?.parentId !== null && home?.parentId !== undefined ? areaById.get(home.parentId) : home;
    const focusPoiIds = focus.poiId !== null ? [focus.poiId] : [];
    const topLevelIds = chart.areas.filter((area) => area.parentId === null).map((area) => area.id);

    const buildFrame = (box: Box, labelledAreaIds: number[], labelledPoiIds: number[]): WorldMapFrame => {
      const framed = pad(box);
      return {
        viewBox: `${framed.x} ${framed.y} ${framed.width} ${framed.height}`,
        box: framed,
        unit: framed.width / 100,
        scaleBar: scaleBarFor(framed.width, chart.widthKm),
        labelledAreaIds: new Set(labelledAreaIds),
        labelledPoiIds: new Set(labelledPoiIds),
      };
    };
    const childrenOf = (areaId: number | undefined): number[] =>
      chart.areas.filter((area) => area.parentId === areaId).map((area) => area.id);
    const worldBox = boundsOf(chart.areas.filter((area) => area.parentId === null));

    // Nearby: the focus area, the areas beside it and every place in them
    const nearbyAreaIds = surrounding && surrounding.id !== home?.id ? childrenOf(surrounding.id) : home ? [home.id] : [];
    const nearbyFrame = surrounding
      ? buildFrame(
          boundsOf([surrounding]),
          [...nearbyAreaIds, ...childrenOf(home?.id)],
          chart.pois.filter((poi) => nearbyAreaIds.includes(poi.areaId)).map((poi) => poi.id)
        )
      : buildFrame(worldBox, topLevelIds, focusPoiIds);

    // Region: the largest area of the focus, with the areas one level inside it
    const regionFrame = region
      ? buildFrame(boundsOf([region]), [...childrenOf(region.id), ...focus.areaIds.slice(1)], focusPoiIds)
      : buildFrame(worldBox, topLevelIds, focusPoiIds);

    // World: every largest area by name
    const worldFrame = buildFrame(worldBox, topLevelIds, focusPoiIds);

    return {
      [WorldMapViewEnum.NEARBY]: nearbyFrame,
      [WorldMapViewEnum.REGION]: regionFrame,
      [WorldMapViewEnum.WORLD]: worldFrame,
    };
  }, [chart, focus.areaIds, focus.poiId]);

  return { frames, drawOrder, focusAreaIds };
}
