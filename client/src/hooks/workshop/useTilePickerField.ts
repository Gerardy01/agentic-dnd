import { useMemo, useState } from 'react';

// constants
import { WALKABLE_TILE_KINDS } from '@/constants/workshopRules';

// utils
import type { PoiMark } from '@/utils/poiTileRenderer';
import { parsePoiMapData } from '@/utils/workshopMap';

// interfaces
import type { POIAsciiMapData, PoiTileDisplay } from '@/models/worldInterfaces';
import type { Position } from '@/models/workshopInterfaces';

interface UseTilePickerFieldReturn {
  mapData: POIAsciiMapData | null;
  marks: PoiMark[];
  highlightSymbol: string | null;
  setHighlightSymbol: (symbol: string | null) => void;
  isTileClickable: (x: number, y: number) => boolean;
  handleClickTile: (x: number, y: number) => void;
}

export default function useTilePickerField(
  rawMap: string,
  tileDisplay: PoiTileDisplay,
  value: Position | null | undefined,
  onChange: ((value: Position | null) => void) | undefined
): UseTilePickerFieldReturn {
  const mapData = useMemo(() => parsePoiMapData(rawMap), [rawMap]);
  const [highlightSymbol, setHighlightSymbol] = useState<string | null>(null);

  const isTileClickable = (x: number, y: number): boolean => {
    const symbol = mapData?.map[y]?.[x];
    const kind = symbol ? tileDisplay[symbol]?.kind : undefined;
    return !!kind && WALKABLE_TILE_KINDS.includes(kind);
  };

  return {
    mapData,
    marks: value ? [{ x: value.x, y: value.y, kind: 'range' }] : [],
    highlightSymbol,
    setHighlightSymbol,
    isTileClickable,
    handleClickTile: (x, y) => onChange?.({ x, y }),
  };
}
