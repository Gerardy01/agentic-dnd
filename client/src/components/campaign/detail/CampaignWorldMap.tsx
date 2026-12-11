import { Card, Segmented, Typography } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useCampaignWorldMap from '@/hooks/campaign/detail/useCampaignWorldMap';
import { WorldMapViewEnum, type WorldMapView } from '@/hooks/world/useWorldMapFrames';

// components
import WorldMapSvg from '@/components/world/WorldMapSvg';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { SelectedMapNode } from '@/hooks/campaign/useCampaignDetail';
import type { AreaWithDetailsReturn, POIDataReturn, WorldChart } from '@/models/worldInterfaces';

const { Title } = Typography;

interface Props {
  chart: WorldChart;
  areas: AreaWithDetailsReturn[];
  selectedNode: SelectedMapNode | null;
  onSelectArea: (area: AreaWithDetailsReturn) => void;
  onSelectPOI: (poi: POIDataReturn, parentAreaName: string) => void;
}

/** The campaign's world map in the Map tab; follows the tree selection, and a click selects in the tree */
export default function CampaignWorldMap({ chart, areas, selectedNode, onSelectArea, onSelectPOI }: Props): React.JSX.Element {
  const { frame, view, drawOrder, focusAreaIds, focusPoiId, handleChangeView, handleSelectArea, handleSelectPoi } =
    useCampaignWorldMap(chart, areas, selectedNode, onSelectArea, onSelectPOI);

  const { t } = useTranslation();

  return (
    <Card style={styles.card}>
      <div style={styles.header}>
        <div style={styles.titleBlock}>
          <GlobalOutlined style={styles.icon} />
          <Title level={4} style={styles.title}>
            {t('campaignDetail.map.worldMapTitle')}
          </Title>
        </div>
        <Segmented<WorldMapView>
          size="small"
          value={view}
          onChange={handleChangeView}
          options={[
            { label: t('campaignPlay.worldMap.nearby'), value: WorldMapViewEnum.NEARBY },
            { label: t('campaignPlay.worldMap.region'), value: WorldMapViewEnum.REGION },
            { label: t('campaignPlay.worldMap.world'), value: WorldMapViewEnum.WORLD },
          ]}
        />
      </div>

      <WorldMapSvg
        chart={chart}
        frame={frame}
        drawOrder={drawOrder}
        focusAreaIds={focusAreaIds}
        focusPoiId={focusPoiId}
        ariaLabel={t('campaignDetail.map.worldMapTitle')}
        style={styles.svg}
        onSelectArea={handleSelectArea}
        onSelectPoi={handleSelectPoi}
      />
      <div style={styles.caption}>
        {t('campaignPlay.worldMap.caption')} {t('campaignDetail.map.worldMapHint')}
      </div>
    </Card>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: {
    marginTop: '20px',
    border: `1px solid ${palette.border}`,
    borderRadius: '12px',
    background: palette.surface,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '10px',
    marginBottom: '12px',
  },
  titleBlock: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  icon: {
    color: palette.crimson,
    fontSize: '16px',
  },
  title: {
    margin: 0,
    color: palette.ink,
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '20px',
  },
  svg: {
    width: '100%',
    maxWidth: '460px',
    aspectRatio: '1 / 1',
    margin: '0 auto',
    border: `1px solid ${palette.border}`,
    borderRadius: '10px',
  },
  caption: {
    marginTop: '8px',
    textAlign: 'center',
    fontSize: '12px',
    color: palette.inkSubtle,
  },
};
