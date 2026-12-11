import { Modal, Segmented } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import usePlayWorldMap from '@/hooks/play/usePlayWorldMap';
import { WorldMapViewEnum, type WorldMapView } from '@/hooks/world/useWorldMapFrames';

// components
import WorldMapSvg from '@/components/world/WorldMapSvg';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { SceneWorldChart } from '@/models/playInterfaces';

interface Props {
  chart: SceneWorldChart;
}

/** The world around the player, in "Where you are"; click to enlarge */
export default function PlayWorldMap({ chart }: Props): React.JSX.Element {
  const {
    smallFrame,
    largeFrame,
    isEnlarged,
    largeView,
    drawOrder,
    focusAreaIds,
    handleOpen,
    handleClose,
    handleChangeView,
  } = usePlayWorldMap(chart);

  const { t } = useTranslation();

  return (
    <div style={styles.wrapper}>
      <button type="button" style={styles.mapButton} onClick={handleOpen} aria-label={t('campaignPlay.worldMap.enlarge')}>
        <WorldMapSvg
          chart={chart}
          frame={smallFrame}
          drawOrder={drawOrder}
          focusAreaIds={focusAreaIds}
          focusPoiId={chart.currentPoiId}
          ariaLabel={t('campaignPlay.worldMap.label')}
          style={styles.smallSvg}
        />
      </button>
      <div style={styles.caption}>{t('campaignPlay.worldMap.caption')}</div>

      <Modal
        open={isEnlarged}
        onCancel={handleClose}
        footer={null}
        title={t('campaignPlay.worldMap.title')}
        width="min(900px, 96vw)"
        destroyOnHidden
      >
        <Segmented<WorldMapView>
          value={largeView}
          onChange={handleChangeView}
          options={[
            { label: t('campaignPlay.worldMap.nearby'), value: WorldMapViewEnum.NEARBY },
            { label: t('campaignPlay.worldMap.region'), value: WorldMapViewEnum.REGION },
            { label: t('campaignPlay.worldMap.world'), value: WorldMapViewEnum.WORLD },
          ]}
          style={styles.toggle}
        />
        <WorldMapSvg
          chart={chart}
          frame={largeFrame}
          drawOrder={drawOrder}
          focusAreaIds={focusAreaIds}
          focusPoiId={chart.currentPoiId}
          ariaLabel={t('campaignPlay.worldMap.label')}
          style={styles.largeSvg}
        />
        <div style={styles.caption}>{t('campaignPlay.worldMap.caption')}</div>
      </Modal>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  wrapper: {
    marginBottom: '12px',
  },
  mapButton: {
    display: 'block',
    width: '100%',
    padding: 0,
    border: `1px solid ${palette.border}`,
    borderRadius: '10px',
    overflow: 'hidden',
    background: 'none',
    cursor: 'zoom-in',
  },
  smallSvg: {
    width: '100%',
    aspectRatio: '1 / 1',
  },
  largeSvg: {
    width: '100%',
    maxHeight: '75vh',
    aspectRatio: '1 / 1',
    border: `1px solid ${palette.border}`,
    borderRadius: '10px',
  },
  caption: {
    marginTop: '4px',
    fontSize: '11.5px',
    color: palette.inkSubtle,
  },
  toggle: {
    marginBottom: '10px',
  },
};
