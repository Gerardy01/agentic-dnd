import { Button, Spin } from 'antd';
import { AimOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import usePOIMapCanvas, { type POIMapOverlay } from '@/hooks/campaign/detail/usePOIMapCanvas';

// utils
import { tileRef } from '@/utils/gridRef';

// interfaces
import type { POIAsciiLegendItem, PoiTileDisplay } from '@/models/worldInterfaces';

interface Props extends POIMapOverlay {
  grid: string[][];
  tileDisplay: PoiTileDisplay;
  legend: POIAsciiLegendItem[];
  highlightSymbol: string | null;
  onHoverSymbol: (symbol: string | null) => void;
  onPreviewsReady: (previews: Record<string, string>) => void;
  /** Extra tooltip content for what stands on the hovered tile */
  renderHoverDetail?: (x: number, y: number) => React.ReactNode;
}

export default function POIMapCanvas({
  grid,
  tileDisplay,
  legend,
  highlightSymbol,
  onHoverSymbol,
  onPreviewsReady,
  tokens,
  renderHoverDetail,
  isTileClickable,
  onClickTile,
  showGrid = false,
}: Props): React.JSX.Element {
  const {
    containerRef,
    canvasRef,
    isReady,
    preferredHeight,
    hoverInfo,
    isDragging,
    isMoved,
    isOverClickable,
    pointerHandlers,
    resetView,
  } = usePOIMapCanvas(grid, tileDisplay, legend, highlightSymbol, onHoverSymbol, onPreviewsReady, {
    tokens,
    isTileClickable,
    onClickTile,
    showGrid,
  });

  const { t } = useTranslation();

  const restingCursor = isOverClickable ? 'pointer' : 'grab';

  return (
    <div style={styles.frame}>
      <div ref={containerRef} style={{ ...styles.viewport, height: `clamp(360px, ${preferredHeight}px, 70vh)` }}>
        {!isReady && (
          <div style={styles.loading}>
            <Spin size="small" />
            <span>{t('campaignDetail.map.painting')}</span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          style={{ ...styles.canvas, cursor: isDragging ? 'grabbing' : restingCursor }}
          tabIndex={0}
          role="img"
          aria-label={`${t('campaignDetail.map.illustratedTitle')}. ${t('campaignDetail.map.controls')}`}
          {...pointerHandlers}
        />
      </div>

      {/* Fixed to the viewport, so a tall tooltip is not clipped by the map */}
      {hoverInfo && (
        <div
          style={{
            ...styles.tooltip,
            left: hoverInfo.left,
            top: hoverInfo.top,
            transform: `translate(${hoverInfo.isFlippedX ? 'calc(-100% - 14px)' : '14px'}, ${hoverInfo.isFlippedY ? 'calc(-100% - 14px)' : '14px'})`,
          }}
        >
          <div style={styles.tooltipTile}>
            <span style={styles.tooltipSymbol}>{hoverInfo.symbol}</span>
            {hoverInfo.name}
            {showGrid && <span style={styles.tooltipRef}>{tileRef(hoverInfo.x, hoverInfo.y)}</span>}
          </div>
          {renderHoverDetail?.(hoverInfo.x, hoverInfo.y)}
        </div>
      )}

      {isMoved && (
        <Button size="small" icon={<AimOutlined />} onClick={resetView} style={styles.fitButton}>
          {t('campaignDetail.map.fit')}
        </Button>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  frame: {
    position: 'relative',
  },
  viewport: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: '8px',
    // The map stays dark in both themes
    background: '#0b0a08',
    boxShadow: 'inset 0 3px 12px rgba(var(--color-shadow-rgb), 0.32)',
  },
  // Taken out of the flow so that its own size never stretches the viewport
  canvas: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    // Drags and pinches on the map belong to the map, not to the page
    touchAction: 'none',
    userSelect: 'none',
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    padding: '48px 16px',
    color: '#d8cfb8',
    fontSize: '13px',
  },
  tooltip: {
    position: 'fixed',
    pointerEvents: 'none',
    zIndex: 1100,
    width: 'max-content',
    maxWidth: 'min(280px, 45vw)',
    padding: '5px 10px',
    borderRadius: '6px',
    background: 'rgba(20, 17, 13, 0.92)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    color: '#efe6d2',
    fontSize: '13px',
  },
  tooltipTile: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  tooltipSymbol: {
    fontFamily: "'Courier New', Courier, monospace",
    color: 'var(--color-bronze)',
    fontWeight: 700,
  },
  tooltipRef: {
    marginLeft: 'auto',
    paddingLeft: '6px',
    color: 'var(--color-bronze)',
    fontWeight: 700,
  },
  fitButton: {
    position: 'absolute',
    right: '10px',
    bottom: '10px',
  },
};
