import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';

// hooks
import useMapCamera, { type MapPointerHandlers } from '@/hooks/campaign/detail/useMapCamera';

// utils
import type { MapPoint } from '@/utils/mapCamera';
import {
  buildPoiTerrain,
  cropPoiTile,
  drawPoiFrame,
  drawPoiRulers,
  drawPoiFloaters,
  drawPoiMarks,
  drawPoiTokens,
  loadPoiTileImages,
  type PoiTerrain,
  type PoiFloater,
  type PoiMark,
  type PoiToken,
} from '@/utils/poiTileRenderer';

// interfaces
import type { POIAsciiLegendItem, PoiTileDisplay } from '@/models/worldInterfaces';

/** Room taken by the row numbers and column letters around a gridded map */
const GRID_RULER_WIDTH = 22;
const GRID_RULER_HEIGHT = 18;
/** A full-screen map may start with larger tiles than one beside the story */
const FULLSCREEN_FIT_TILE_SIZE = 72;
/** While a side panel or dialog is open, Escape closes that and not the full-screen map */
const ESCAPE_OWNERS = '.ant-drawer-open, .ant-modal-wrap:not([style*="display: none"])';

export interface POIMapOverlay {
  tokens?: PoiToken[];
  /** Tinted tiles drawn under the tokens */
  marks?: PoiMark[];
  /** Rising text over the tokens */
  floaters?: PoiFloater[];
  /** Tiles that react to a click; the others keep the plain cursor */
  isTileClickable?: (x: number, y: number) => boolean;
  onClickTile?: (x: number, y: number) => void;
  /** Grid lines with column letters and row numbers */
  showGrid?: boolean;
}

export interface POIMapHoverInfo {
  symbol: string;
  name: string;
  /** Hovered tile */
  x: number;
  y: number;
  /** Cursor position in the viewport */
  left: number;
  top: number;
  /** Open towards the side with more room */
  isFlippedX: boolean;
  isFlippedY: boolean;
}

interface UsePOIMapCanvasReturn {
  containerRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  isReady: boolean;
  preferredHeight: number;
  hoverInfo: POIMapHoverInfo | null;
  isDragging: boolean;
  isMoved: boolean;
  isOverClickable: boolean;
  isFullscreen: boolean;
  pointerHandlers: MapPointerHandlers;
  resetView: () => void;
  toggleFullscreen: () => void;
}

export default function usePOIMapCanvas(
  grid: string[][],
  tileDisplay: PoiTileDisplay,
  legend: POIAsciiLegendItem[],
  highlightSymbol: string | null,
  onHoverSymbol: (symbol: string | null) => void,
  onPreviewsReady: (previews: Record<string, string>) => void,
  overlay: POIMapOverlay = {}
): UsePOIMapCanvasReturn {
  const { tokens, marks, floaters, isTileClickable, onClickTile, showGrid = false } = overlay;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [terrain, setTerrain] = useState<PoiTerrain | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const legendNames = useMemo(() => new Map(legend.map((entry) => [entry.symbol, entry.name])), [legend]);

  const handleTapTile = ({ x, y }: MapPoint): boolean => {
    if (!isTileClickable?.(x, y)) return false;

    onClickTile?.(x, y);
    return true;
  };

  const { containerRef, frame, view, preferredHeight, hover, isDragging, isMoved, pointerHandlers, resetView } =
    useMapCamera(
      canvasRef,
      grid[0]?.length ?? 0,
      grid.length,
      showGrid ? GRID_RULER_WIDTH : 0,
      showGrid ? GRID_RULER_HEIGHT : 0,
      handleTapTile,
      isFullscreen ? FULLSCREEN_FIT_TILE_SIZE : undefined
    );

  // The page behind a full-screen map must not scroll, and Escape leaves it
  useEffect(() => {
    if (!isFullscreen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      // Checked before the panel's own handler has closed it
      if (document.querySelector(ESCAPE_OWNERS)) return;
      setIsFullscreen(false);
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = (): void => setIsFullscreen((value) => !value);

  const hoverX = hover?.tile.x;
  const hoverY = hover?.tile.y;
  const hoverTile = useMemo(
    () => (hoverX === undefined || hoverY === undefined ? null : { x: hoverX, y: hoverY }),
    [hoverX, hoverY]
  );
  const hoverSymbol = hoverTile ? grid[hoverTile.y][hoverTile.x] : null;

  useEffect(() => {
    onHoverSymbol(hoverSymbol);
  }, [hoverSymbol, onHoverSymbol]);

  // Rasterise the SVGs and paint the static terrain once per map
  useEffect(() => {
    let cancelled = false;

    const paintTerrain = async (): Promise<void> => {
      const images = await loadPoiTileImages(tileDisplay);
      if (cancelled) return;

      const painted = buildPoiTerrain(grid, tileDisplay, images);
      setTerrain(painted);

      const previews: Record<string, string> = {};
      for (const entry of legend) {
        const row = grid.findIndex((cells) => cells.includes(entry.symbol));
        if (row === -1) continue;
        previews[entry.symbol] = cropPoiTile(painted, grid[row].indexOf(entry.symbol), row);
      }
      onPreviewsReady(previews);
    };

    paintTerrain();
    return () => {
      cancelled = true;
    };
  }, [grid, tileDisplay, legend, onPreviewsReady]);

  // Draw the part of the map in view, animating water and lights (a still frame when motion is reduced)
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !terrain || frame.width <= 0 || frame.height <= 0) return;

    const pixelRatio = window.devicePixelRatio || 1;
    const width = Math.round(frame.width * pixelRatio);
    const height = Math.round(frame.height * pixelRatio);
    // Assigning a size clears the canvas, so only do it when the size changed
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const { tileSize, offsetX, offsetY } = view;

    const drawFrame = (time: number): void => {
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, frame.width, frame.height);

      ctx.save();
      ctx.translate(offsetX, offsetY);
      // Lamp glow must not spill past the edges of the map
      ctx.beginPath();
      ctx.rect(0, 0, terrain.columns * tileSize, terrain.rows * tileSize);
      ctx.clip();
      drawPoiFrame(ctx, terrain, grid, { tileSize, time: time / 1000, highlightSymbol, hoverTile, showGrid });
      if (marks) drawPoiMarks(ctx, marks, tileSize);
      if (tokens) drawPoiTokens(ctx, tokens, tileSize, time / 1000);
      if (floaters?.length) drawPoiFloaters(ctx, floaters, tileSize, time);
      ctx.restore();

      if (showGrid) drawPoiRulers(ctx, view, frame, hoverTile);
    };

    // Drawn at once, so dragging does not lag a frame behind
    drawFrame(performance.now());
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frameId = 0;
    const animate = (time: number): void => {
      drawFrame(time);
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [terrain, grid, frame, view, highlightSymbol, hoverTile, tokens, marks, floaters, showGrid]);

  const hoverInfo: POIMapHoverInfo | null =
    hover && hoverSymbol !== null
      ? {
          symbol: hoverSymbol,
          name: legendNames.get(hoverSymbol) ?? hoverSymbol,
          x: hover.tile.x,
          y: hover.tile.y,
          left: hover.left,
          top: hover.top,
          isFlippedX: hover.left > window.innerWidth / 2,
          isFlippedY: hover.top > window.innerHeight / 2,
        }
      : null;

  return {
    containerRef,
    canvasRef,
    isReady: terrain !== null,
    preferredHeight,
    hoverInfo,
    isDragging,
    isMoved,
    isOverClickable: hoverTile !== null && (isTileClickable?.(hoverTile.x, hoverTile.y) ?? false),
    isFullscreen,
    pointerHandlers,
    resetView,
    toggleFullscreen,
  };
}
