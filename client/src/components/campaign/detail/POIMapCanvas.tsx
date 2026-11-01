import { Button, Spin } from 'antd';
import { ZoomInOutlined, ZoomOutOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import usePOIMapCanvas from '@/hooks/campaign/detail/usePOIMapCanvas';

// interfaces
import type { POIAsciiLegendItem, PoiTileDisplay } from '@/models/worldInterfaces';

interface Props {
  grid: string[][];
  tileDisplay: PoiTileDisplay;
  legend: POIAsciiLegendItem[];
  highlightSymbol: string | null;
  onHoverSymbol: (symbol: string | null) => void;
  onPreviewsReady: (previews: Record<string, string>) => void;
}

export default function POIMapCanvas({
  grid,
  tileDisplay,
  legend,
  highlightSymbol,
  onHoverSymbol,
  onPreviewsReady,
}: Props): React.JSX.Element {
  const {
    containerRef,
    canvasRef,
    isReady,
    canZoomIn,
    canZoomOut,
    hoverInfo,
    handleMouseMove,
    handleMouseLeave,
    handleZoomIn,
    handleZoomOut,
  } = usePOIMapCanvas(grid, tileDisplay, legend, highlightSymbol, onHoverSymbol, onPreviewsReady);

  const { t } = useTranslation();

  return (
    <div style={styles.frame}>
      <div ref={containerRef} style={styles.scroller}>
        {!isReady && (
          <div style={styles.loading}>
            <Spin size="small" />
            <span>{t('campaignDetail.map.painting')}</span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          style={styles.canvas}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          role="img"
          aria-label={t('campaignDetail.map.illustratedTitle')}
        />
        {hoverInfo && (
          <div style={{ ...styles.tooltip, left: hoverInfo.left, top: hoverInfo.top }}>
            <span style={styles.tooltipSymbol}>{hoverInfo.symbol}</span>
            {hoverInfo.name}
          </div>
        )}
      </div>

      <div style={styles.zoomControls}>
        <Button
          size="small"
          icon={<ZoomInOutlined />}
          disabled={!canZoomIn}
          onClick={handleZoomIn}
          aria-label={t('campaignDetail.map.zoomIn')}
        />
        <Button
          size="small"
          icon={<ZoomOutOutlined />}
          disabled={!canZoomOut}
          onClick={handleZoomOut}
          aria-label={t('campaignDetail.map.zoomOut')}
        />
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  frame: {
    position: 'relative',
  },
  scroller: {
    position: 'relative',
    overflow: 'auto',
    maxHeight: '70vh',
    borderRadius: '8px',
    background: '#0b0a08',
    boxShadow: 'inset 0 3px 12px rgba(var(--color-shadow-rgb), 0.32)',
  },
  canvas: {
    display: 'block',
    cursor: 'crosshair',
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
    position: 'absolute',
    pointerEvents: 'none',
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '5px 10px',
    borderRadius: '6px',
    background: 'rgba(20, 17, 13, 0.92)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    color: '#efe6d2',
    fontSize: '13px',
    whiteSpace: 'nowrap',
  },
  tooltipSymbol: {
    fontFamily: "'Courier New', Courier, monospace",
    color: 'var(--color-bronze)',
    fontWeight: 700,
  },
  zoomControls: {
    position: 'absolute',
    right: '10px',
    bottom: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
};
