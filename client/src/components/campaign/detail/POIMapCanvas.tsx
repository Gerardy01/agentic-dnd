import { Button, Spin, Tooltip } from 'antd';
import { AimOutlined, FullscreenExitOutlined, FullscreenOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import usePOIMapCanvas, { type POIMapOverlay } from '@/hooks/campaign/detail/usePOIMapCanvas';

// constants
import { palette } from '@/constants/theme';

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
  /** Name of the place, shown above the map */
  title?: string;
  subtitle?: string;
  /** Shown beside the map while it fills the screen */
  fullscreenAside?: React.ReactNode;
}

export default function POIMapCanvas({
  grid,
  tileDisplay,
  legend,
  highlightSymbol,
  onHoverSymbol,
  onPreviewsReady,
  tokens,
  marks,
  floaters,
  renderHoverDetail,
  isTileClickable,
  onClickTile,
  showGrid = false,
  title,
  subtitle,
  fullscreenAside,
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
    isFullscreen,
    pointerHandlers,
    resetView,
    toggleFullscreen,
  } = usePOIMapCanvas(grid, tileDisplay, legend, highlightSymbol, onHoverSymbol, onPreviewsReady, {
    tokens,
    marks,
    floaters,
    isTileClickable,
    onClickTile,
    showGrid,
  });

  const { t } = useTranslation();

  const restingCursor = isOverClickable ? 'pointer' : 'grab';

  const fullscreenLabel = isFullscreen ? t('campaignDetail.map.exitFullscreen') : t('campaignDetail.map.fullscreen');

  return (
    <div className={isFullscreen ? 'poi-map is-fullscreen' : 'poi-map'}>
      <div style={styles.header}>
        <div style={styles.heading}>
          {title && <div style={styles.title}>{title}</div>}
          {subtitle && <div style={styles.subtitle}>{subtitle}</div>}
        </div>
        <Tooltip title={fullscreenLabel}>
          <Button
            size="small"
            icon={isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
            aria-label={fullscreenLabel}
            onClick={toggleFullscreen}
          />
        </Tooltip>
      </div>

      <div className="poi-map-body">
        <div
          ref={containerRef}
          className="poi-map-viewport"
          style={
            isFullscreen ? styles.viewport : { ...styles.viewport, height: `clamp(360px, ${preferredHeight}px, 70vh)` }
          }
        >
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
          {isMoved && (
            <Button size="small" icon={<AimOutlined />} onClick={resetView} style={styles.fitButton}>
              {t('campaignDetail.map.fit')}
            </Button>
          )}
        </div>
        {isFullscreen && fullscreenAside && <div className="poi-map-aside">{fullscreenAside}</div>}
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
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '10px',
    marginBottom: '8px',
  },
  heading: {
    minWidth: 0,
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '18px',
    lineHeight: 1.2,
    color: palette.ink,
    overflowWrap: 'anywhere',
  },
  subtitle: {
    fontSize: '12.5px',
    color: palette.inkMuted,
    overflowWrap: 'anywhere',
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
