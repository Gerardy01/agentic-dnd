// ==========================================
// Pan and zoom maths for a tile map drawn inside a fixed viewport. All sizes are CSS pixels.
// ==========================================

/** Largest tile size the map starts with, and the largest it can be zoomed to */
const MAX_FIT_TILE_SIZE = 40;
const MAX_TILE_SIZE = 120;
/** How much of the map always stays in view, so it cannot be dragged out of reach */
const KEEP_VISIBLE = 80;

export interface MapCamera {
  /** 1 shows the whole map */
  zoom: number;
  /** Distance dragged away from the centre */
  panX: number;
  panY: number;
}

export interface MapFrame {
  width: number;
  height: number;
  columns: number;
  rows: number;
  /** Space kept for the row numbers and column letters */
  insetLeft: number;
  insetTop: number;
  /** Largest tile size when fitted, if not the default */
  maxFitTileSize?: number;
}

export interface MapView {
  tileSize: number;
  /** Where the map's top left corner is in the viewport */
  offsetX: number;
  offsetY: number;
}

export interface MapPoint {
  x: number;
  y: number;
}

export const FITTED_CAMERA: MapCamera = { zoom: 1, panX: 0, panY: 0 };

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function fitTileSize({ width, height, columns, rows, insetLeft, insetTop, maxFitTileSize }: MapFrame): number {
  if (columns === 0 || rows === 0) return 0;
  const limit = maxFitTileSize ?? MAX_FIT_TILE_SIZE;
  return Math.max(1, Math.min((width - insetLeft) / columns, (height - insetTop) / rows, limit));
}

/** Height that shows the whole map when it is fitted to this width */
export function fittedHeight(frame: Omit<MapFrame, 'height'>): number {
  const tileSize = fitTileSize({ ...frame, height: Number.POSITIVE_INFINITY });
  return Math.ceil(tileSize * frame.rows + frame.insetTop);
}

/** Offset of the map when it is centred */
const centredOffset = (frame: MapFrame, tileSize: number): MapPoint => ({
  x: frame.insetLeft + (frame.width - frame.insetLeft - frame.columns * tileSize) / 2,
  y: frame.insetTop + (frame.height - frame.insetTop - frame.rows * tileSize) / 2,
});

function clampPan(pan: number, centred: number, mapLength: number, start: number, end: number): number {
  const keep = Math.min(KEEP_VISIBLE, mapLength);
  return clamp(pan, start + keep - mapLength - centred, end - keep - centred);
}

export function clampCamera(camera: MapCamera, frame: MapFrame): MapCamera {
  const fit = fitTileSize(frame);
  if (fit === 0) return FITTED_CAMERA;

  const zoom = clamp(camera.zoom, 1, Math.max(1, MAX_TILE_SIZE / fit));
  const tileSize = fit * zoom;
  const centred = centredOffset(frame, tileSize);

  return {
    zoom,
    panX: clampPan(camera.panX, centred.x, frame.columns * tileSize, frame.insetLeft, frame.width),
    panY: clampPan(camera.panY, centred.y, frame.rows * tileSize, frame.insetTop, frame.height),
  };
}

export function viewOf(camera: MapCamera, frame: MapFrame): MapView {
  const { zoom, panX, panY } = clampCamera(camera, frame);
  const tileSize = fitTileSize(frame) * zoom;
  const centred = centredOffset(frame, tileSize);

  // Whole pixels keep the grid lines and labels sharp
  return { tileSize, offsetX: Math.round(centred.x + panX), offsetY: Math.round(centred.y + panY) };
}

export const panBy = (camera: MapCamera, frame: MapFrame, dx: number, dy: number): MapCamera =>
  clampCamera({ ...camera, panX: camera.panX + dx, panY: camera.panY + dy }, frame);

/** Zooms while the part of the map under `point` stays where it is */
export function zoomAt(camera: MapCamera, frame: MapFrame, factor: number, point: MapPoint): MapCamera {
  const current = clampCamera(camera, frame);
  const { zoom } = clampCamera({ ...current, zoom: current.zoom * factor }, frame);

  // Zooming all the way out also brings a dragged map back to the centre
  if (factor < 1 && zoom === 1) return FITTED_CAMERA;

  const fit = fitTileSize(frame);
  const ratio = zoom / current.zoom;
  const before = centredOffset(frame, fit * current.zoom);
  const after = centredOffset(frame, fit * zoom);

  return clampCamera(
    {
      zoom,
      panX: point.x - (point.x - before.x - current.panX) * ratio - after.x,
      panY: point.y - (point.y - before.y - current.panY) * ratio - after.y,
    },
    frame
  );
}

/** The tile under a point of the viewport, or null over a ruler or outside the map */
export function tileAtPoint(point: MapPoint, view: MapView, frame: MapFrame): MapPoint | null {
  if (view.tileSize <= 0 || point.x < frame.insetLeft || point.y < frame.insetTop) return null;

  const x = Math.floor((point.x - view.offsetX) / view.tileSize);
  const y = Math.floor((point.y - view.offsetY) / view.tileSize);

  return x >= 0 && y >= 0 && x < frame.columns && y < frame.rows ? { x, y } : null;
}
