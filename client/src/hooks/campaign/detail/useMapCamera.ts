import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';

// utils
import {
  FITTED_CAMERA,
  fittedHeight,
  panBy,
  tileAtPoint,
  viewOf,
  zoomAt,
  type MapCamera,
  type MapFrame,
  type MapPoint,
  type MapView,
} from '@/utils/mapCamera';

/** A press that moves less than this is a click, not a drag */
const DRAG_THRESHOLD = 4;
const WHEEL_ZOOM_RATE = 0.0015;
/** Trackpad pinches arrive as wheel events with much smaller steps */
const PINCH_ZOOM_RATE = 0.01;
const LINE_HEIGHT = 16;
const KEY_ZOOM_STEP = 1.25;
const KEY_PAN_STEP = 48;

const PointerKind = { MOUSE: 'mouse', TOUCH: 'touch' } as const;

export interface MapHover {
  tile: MapPoint;
  /** Pointer position in the browser window */
  left: number;
  top: number;
}

export interface MapPointerHandlers {
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLCanvasElement>) => void;
  onPointerLeave: (event: PointerEvent<HTMLCanvasElement>) => void;
  onClick: (event: MouseEvent<HTMLCanvasElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLCanvasElement>) => void;
}

interface PointerPosition {
  /** Within the canvas */
  point: MapPoint;
  left: number;
  top: number;
}

interface UseMapCameraReturn {
  containerRef: RefObject<HTMLDivElement | null>;
  frame: MapFrame;
  view: MapView;
  /** Height the viewport should have to show the whole map */
  preferredHeight: number;
  hover: MapHover | null;
  isDragging: boolean;
  isMoved: boolean;
  pointerHandlers: MapPointerHandlers;
  resetView: () => void;
}

function positionOf(event: MouseEvent<HTMLCanvasElement>): PointerPosition {
  const rect = event.currentTarget.getBoundingClientRect();

  return {
    point: { x: event.clientX - rect.left, y: event.clientY - rect.top },
    left: event.clientX,
    top: event.clientY,
  };
}

const distance = (a: MapPoint, b: MapPoint): number => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: MapPoint, b: MapPoint): MapPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Drag to move, wheel or pinch to zoom.
 * `onTap` gets the tile of a click that was not a drag, and returns true when it acted on it.
 */
export default function useMapCamera(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  columns: number,
  rows: number,
  insetLeft: number,
  insetTop: number,
  onTap: (tile: MapPoint) => boolean,
  maxFitTileSize?: number
): UseMapCameraReturn {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pressedRef = useRef<Map<number, MapPoint>>(new Map());
  const pressStartRef = useRef<MapPoint>({ x: 0, y: 0 });
  const hasDraggedRef = useRef<boolean>(false);

  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [camera, setCamera] = useState<MapCamera>(FITTED_CAMERA);
  const [pointer, setPointer] = useState<PointerPosition | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const frame = useMemo<MapFrame>(
    () => ({ ...size, columns, rows, insetLeft, insetTop, maxFitTileSize }),
    [size, columns, rows, insetLeft, insetTop, maxFitTileSize]
  );
  const view = useMemo(() => viewOf(camera, frame), [camera, frame]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Registered by hand: React's wheel listener is passive, so it cannot stop the page from scrolling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (event: WheelEvent): void => {
      event.preventDefault();

      const rect = canvas.getBoundingClientRect();
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE_HEIGHT : event.deltaY;
      const factor = Math.exp(-delta * (event.ctrlKey ? PINCH_ZOOM_RATE : WHEEL_ZOOM_RATE));

      setCamera((previous) => zoomAt(previous, frame, factor, point));
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [canvasRef, frame]);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (event.pointerType === PointerKind.MOUSE && event.button !== 0) return;

    const { point } = positionOf(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    pressedRef.current.set(event.pointerId, point);

    // A second finger means a pinch, which is never a click
    hasDraggedRef.current = pressedRef.current.size > 1;
    pressStartRef.current = point;
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>): void => {
    const position = positionOf(event);
    const pressed = pressedRef.current;
    const previous = pressed.get(event.pointerId);

    if (!previous) {
      if (event.pointerType === PointerKind.MOUSE) setPointer(position);
      return;
    }

    const current = position.point;
    const isStillClick = !hasDraggedRef.current && distance(pressStartRef.current, current) < DRAG_THRESHOLD;
    if (isStillClick) return;

    // The first step of a drag covers what was moved while it still looked like a click
    const from = hasDraggedRef.current ? previous : pressStartRef.current;
    hasDraggedRef.current = true;
    pressed.set(event.pointerId, current);
    setIsDragging(true);
    setPointer(null);

    const other = [...pressed].find(([id]) => id !== event.pointerId)?.[1];
    if (!other) {
      setCamera((value) => panBy(value, frame, current.x - from.x, current.y - from.y));
      return;
    }

    const oldMiddle = midpoint(previous, other);
    const newMiddle = midpoint(current, other);
    const oldSpread = distance(previous, other);
    const factor = oldSpread > 0 ? distance(current, other) / oldSpread : 1;

    setCamera((value) =>
      zoomAt(panBy(value, frame, newMiddle.x - oldMiddle.x, newMiddle.y - oldMiddle.y), frame, factor, newMiddle)
    );
  };

  const release = (pointerId: number): boolean => {
    if (!pressedRef.current.delete(pointerId)) return false;
    if (pressedRef.current.size === 0) setIsDragging(false);
    return true;
  };

  const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (!release(event.pointerId)) return;

    if (hasDraggedRef.current && event.pointerType === PointerKind.MOUSE) setPointer(positionOf(event));
  };

  // Taps are handled on click, not on release: whatever a release opens would receive the click
  // that a touch screen sends afterwards, and a dialog's backdrop would close it again
  const handleClick = (event: MouseEvent<HTMLCanvasElement>): void => {
    if (hasDraggedRef.current) return;

    const position = positionOf(event);
    const tile = tileAtPoint(position.point, view, frame);
    // Whatever a click opens would sit under the tooltip. A tap on anything else shows the tooltip.
    setPointer(tile && onTap(tile) ? null : position);
  };

  const handlePointerCancel = (event: PointerEvent<HTMLCanvasElement>): void => {
    release(event.pointerId);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLCanvasElement>): void => {
    // A finger "leaves" as soon as it is lifted; its tooltip stays until the next touch
    if (event.pointerType !== PointerKind.TOUCH) setPointer(null);
  };

  const resetView = (): void => setCamera(FITTED_CAMERA);

  const handleKeyDown = (event: KeyboardEvent<HTMLCanvasElement>): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const centre = { x: frame.width / 2, y: frame.height / 2 };
    const zoom = (factor: number) => (): void => setCamera((value) => zoomAt(value, frame, factor, centre));
    const pan = (dx: number, dy: number) => (): void => setCamera((value) => panBy(value, frame, dx, dy));

    const actions: Record<string, () => void> = {
      '+': zoom(KEY_ZOOM_STEP),
      '=': zoom(KEY_ZOOM_STEP),
      '-': zoom(1 / KEY_ZOOM_STEP),
      '0': resetView,
      ArrowLeft: pan(KEY_PAN_STEP, 0),
      ArrowRight: pan(-KEY_PAN_STEP, 0),
      ArrowUp: pan(0, KEY_PAN_STEP),
      ArrowDown: pan(0, -KEY_PAN_STEP),
    };

    const action = actions[event.key];
    if (!action) return;

    event.preventDefault();
    setPointer(null);
    action();
  };

  const hoverTile = pointer ? tileAtPoint(pointer.point, view, frame) : null;

  return {
    containerRef,
    frame,
    view,
    preferredHeight: fittedHeight(frame),
    hover: pointer && hoverTile ? { tile: hoverTile, left: pointer.left, top: pointer.top } : null,
    isDragging,
    isMoved: camera.zoom !== 1 || camera.panX !== 0 || camera.panY !== 0,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onPointerLeave: handlePointerLeave,
      onClick: handleClick,
      onKeyDown: handleKeyDown,
    },
    resetView,
  };
}
