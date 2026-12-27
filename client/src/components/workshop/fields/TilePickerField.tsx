import { Button } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useTilePickerField from '@/hooks/workshop/useTilePickerField';

// components
import POIMapCanvas from '@/components/campaign/detail/POIMapCanvas';
import { formStyles } from '@/components/workshop/shared/formStyles';

// utils
import { tileRef } from '@/utils/gridRef';

// interfaces
import type { PoiTileDisplay } from '@/models/worldInterfaces';
import type { Position } from '@/models/workshopInterfaces';

interface Props {
  value?: Position | null;
  onChange?: (value: Position | null) => void;
  map: string;
  tileDisplay: PoiTileDisplay;
}

const ignorePreviews = (): void => undefined;

/** Where someone stands on a place's map; only walkable tiles can be picked */
export default function TilePickerField({ value, onChange, map, tileDisplay }: Props): React.JSX.Element | null {
  const { mapData, marks, highlightSymbol, setHighlightSymbol, isTileClickable, handleClickTile } =
    useTilePickerField(map, tileDisplay, value, onChange);
  const { t } = useTranslation();

  if (!mapData) return null;

  return (
    <div>
      <div style={formStyles.line}>
        <span style={formStyles.hint}>
          {value ? t('workshop.fields.tileChosen', { tile: tileRef(value.x, value.y) }) : t('workshop.fields.tileHint')}
        </span>
        {value && (
          <Button size="small" onClick={() => onChange?.(null)}>
            {t('workshop.fields.clearTile')}
          </Button>
        )}
      </div>
      <POIMapCanvas
        grid={mapData.map}
        tileDisplay={tileDisplay}
        legend={mapData.legend}
        highlightSymbol={highlightSymbol}
        onHoverSymbol={setHighlightSymbol}
        onPreviewsReady={ignorePreviews}
        marks={marks}
        isTileClickable={isTileClickable}
        onClickTile={handleClickTile}
        showGrid
      />
    </div>
  );
}
