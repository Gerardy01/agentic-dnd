import { Button, Input, Progress } from 'antd';
import { HighlightOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useTilemapSection from '@/hooks/workshop/world/useTilemapSection';
import type { TilemapProgress } from '@/hooks/workshop/world/useTilemapDraw';

// components
import POIMapCanvas from '@/components/campaign/detail/POIMapCanvas';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { LAYOUT_PROMPT_MAX_LENGTH } from '@/constants/workshopRules';

// interfaces
import type { WorkshopPoi } from '@/models/workshopInterfaces';

interface Props {
  poi: WorkshopPoi;
  progress: TilemapProgress | undefined;
  onDraw: (poiId: number, layoutPrompt: string) => Promise<void>;
}

const ignorePreviews = (): void => undefined;

export default function TilemapSection({ poi, progress, onDraw }: Props): React.JSX.Element {
  const { layoutPrompt, setLayoutPrompt, mapData, highlightSymbol, setHighlightSymbol, handleGenerate } =
    useTilemapSection(poi, onDraw);
  const { t } = useTranslation();

  return (
    <div style={formStyles.block}>
      <h4 style={formStyles.heading}>{t('workshop.map.tilemap')}</h4>
      <Input.TextArea
        value={layoutPrompt}
        maxLength={LAYOUT_PROMPT_MAX_LENGTH}
        autoSize={{ minRows: 2, maxRows: 6 }}
        placeholder={t('workshop.map.layoutPlaceholder')}
        aria-label={t('workshop.map.layoutPlaceholder')}
        onChange={(event) => setLayoutPrompt(event.target.value)}
      />
      <div style={styles.action}>
        <Button icon={<HighlightOutlined />} loading={!!progress} onClick={handleGenerate}>
          {t(poi.map ? 'workshop.map.redraw' : 'workshop.map.generate')}
        </Button>
      </div>
      {progress && (
        <div style={styles.progress}>
          <span style={formStyles.hint}>{t(`workshop.map.steps.${progress.step}`)}</span>
          <Progress percent={Math.round(progress.percent)} />
        </div>
      )}
      {mapData && poi.tileDisplay && (
        <div style={styles.canvas}>
          <POIMapCanvas
            grid={mapData.map}
            tileDisplay={poi.tileDisplay}
            legend={mapData.legend}
            highlightSymbol={highlightSymbol}
            onHoverSymbol={setHighlightSymbol}
            onPreviewsReady={ignorePreviews}
            title={poi.name}
          />
        </div>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  action: { margin: '12px 0' },
  progress: { marginBottom: '12px' },
  canvas: { marginBottom: '14px' },
};
