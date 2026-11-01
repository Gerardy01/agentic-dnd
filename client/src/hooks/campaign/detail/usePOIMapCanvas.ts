import { useEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from 'react';

// utils
import { buildPoiTerrain, cropPoiTile, drawPoiFrame, loadPoiTileImages, type PoiTerrain } from '@/utils/poiTileRenderer';

// interfaces
import type { POIAsciiLegendItem, PoiTileDisplay } from '@/models/worldInterfaces';

const MIN_FIT_TILE_SIZE = 14;
const MAX_FIT_TILE_SIZE = 40;
const ZOOM_STEP = 1.25;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

interface HoverTile {
  x: number;
  y: number;
}

export interface POIMapHoverInfo {
  symbol: string;
  name: string;
  left: number;
  top: number;
}

interface UsePOIMapCanvasReturn {
  containerRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  isReady: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
  hoverInfo: POIMapHoverInfo | null;
  handleMouseMove: (event: MouseEvent<HTMLCanvasElement>) => void;
  handleMouseLeave: () => void;
  handleZoomIn: () => void;
  handleZoomOut: () => void;
}

export default function usePOIMapCanvas(
  grid: string[][],
  tileDisplay: PoiTileDisplay,
  legend: POIAsciiLegendItem[],
  highlightSymbol: string | null,
  onHoverSymbol: (symbol: string | null) => void,
  onPreviewsReady: (previews: Record<string, string>) => void
): UsePOIMapCanvasReturn {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [terrain, setTerrain] = useState<PoiTerrain | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(MIN_ZOOM);
  const [hoverTile, setHoverTile] = useState<HoverTile | null>(null);
  const [hoverInfo, setHoverInfo] = useState<POIMapHoverInfo | null>(null);

  const columns = grid[0]?.length ?? 0;
  const legendNames = useMemo(() => new Map(legend.map((entry) => [entry.symbol, entry.name])), [legend]);

  // Fit the whole map to the card width at zoom 1; zooming in makes the card scroll
  const fitTileSize = columns > 0 ? Math.min(MAX_FIT_TILE_SIZE, Math.max(MIN_FIT_TILE_SIZE, containerWidth / columns)) : 0;
  const tileSize = Math.floor(fitTileSize * zoom);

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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width));
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Size the canvas, then animate water and lights (a single still frame when motion is reduced)
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !terrain || tileSize <= 0) return;

    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(terrain.columns * tileSize * pixelRatio);
    canvas.height = Math.round(terrain.rows * tileSize * pixelRatio);
    canvas.style.width = `${terrain.columns * tileSize}px`;
    canvas.style.height = `${terrain.rows * tileSize}px`;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const drawFrame = (time: number): void =>
      drawPoiFrame(ctx, terrain, grid, { tileSize, time: time / 1000, highlightSymbol, hoverTile });

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawFrame(0);
      return;
    }

    let frameId = 0;
    const animate = (time: number): void => {
      drawFrame(time);
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [terrain, grid, tileSize, highlightSymbol, hoverTile]);

  const handleMouseMove = (event: MouseEvent<HTMLCanvasElement>): void => {
    const container = containerRef.current;
    if (!container || tileSize <= 0) return;

    const canvasRect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor((event.clientX - canvasRect.left) / tileSize);
    const y = Math.floor((event.clientY - canvasRect.top) / tileSize);
    const symbol = grid[y]?.[x];

    if (symbol === undefined) {
      handleMouseLeave();
      return;
    }

    if (hoverTile?.x !== x || hoverTile?.y !== y) {
      setHoverTile({ x, y });
      onHoverSymbol(symbol);
    }

    const containerRect = container.getBoundingClientRect();
    setHoverInfo({
      symbol,
      name: legendNames.get(symbol) ?? symbol,
      left: event.clientX - containerRect.left + container.scrollLeft + 14,
      top: event.clientY - containerRect.top + container.scrollTop + 14,
    });
  };

  const handleMouseLeave = (): void => {
    setHoverTile(null);
    setHoverInfo(null);
    onHoverSymbol(null);
  };

  const handleZoomIn = (): void => setZoom((previous) => Math.min(MAX_ZOOM, previous * ZOOM_STEP));
  const handleZoomOut = (): void => setZoom((previous) => Math.max(MIN_ZOOM, previous / ZOOM_STEP));

  return {
    containerRef,
    canvasRef,
    isReady: terrain !== null,
    canZoomIn: zoom < MAX_ZOOM,
    canZoomOut: zoom > MIN_ZOOM,
    hoverInfo,
    handleMouseMove,
    handleMouseLeave,
    handleZoomIn,
    handleZoomOut,
  };
}
