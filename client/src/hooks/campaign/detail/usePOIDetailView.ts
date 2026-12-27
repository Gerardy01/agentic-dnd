import { useMemo, useState } from 'react';
import { message } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// interfaces
import type { POIAsciiMapData, POIDataReturn } from '@/models/worldInterfaces';

export const POIMapViewEnum = {
  ILLUSTRATED: 'illustrated',
  ASCII: 'ascii',
} as const;

export type POIMapViewType = (typeof POIMapViewEnum)[keyof typeof POIMapViewEnum];

const COPIED_RESET_MS = 2500;

interface UsePOIDetailViewReturn {
  parsedMapData: POIAsciiMapData | null;
  mapWidth: number;
  mapHeight: number;
  symbolCounts: Map<string, number>;
  symbolNames: Map<string, string>;
  hoveredSymbol: string | null;
  copiedAscii: boolean;
  copiedJson: boolean;
  hasIllustration: boolean;
  mapView: POIMapViewType;
  tilePreviews: Record<string, string>;
  setHoveredSymbol: (symbol: string | null) => void;
  setTilePreviews: (previews: Record<string, string>) => void;
  handleChangeMapView: (view: POIMapViewType) => void;
  handleCopyAscii: () => Promise<void>;
  handleCopyJson: () => Promise<void>;
}

const parseMapData = (rawMap: string | null): POIAsciiMapData | null => {
  if (!rawMap) return null;

  try {
    const parsed = JSON.parse(rawMap);
    const isMapData =
      typeof parsed === 'object' && parsed !== null && Array.isArray(parsed.map) && Array.isArray(parsed.legend);
    return isMapData ? (parsed as POIAsciiMapData) : null;
  } catch {
    return null;
  }
};

// The view is keyed by POI id, so switching POIs starts with fresh state (illustrated view, no thumbnails)
export default function usePOIDetailView(poi: POIDataReturn): UsePOIDetailViewReturn {
  const { t } = useTranslation();

  const [copiedAscii, setCopiedAscii] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);
  const [tilePreviews, setTilePreviews] = useState<Record<string, string>>({});
  const [mapView, setMapView] = useState<POIMapViewType>(POIMapViewEnum.ILLUSTRATED);

  const parsedMapData = useMemo(() => parseMapData(poi.map), [poi.map]);

  // POIs generated before tile display existed only have the ASCII view
  const hasIllustration = parsedMapData !== null && poi.tileDisplay !== null;

  const mapHeight = parsedMapData?.map.length ?? 0;
  const mapWidth = parsedMapData?.map[0]?.length ?? 0;

  const symbolNames = useMemo(
    () => new Map((parsedMapData?.legend ?? []).map((item) => [item.symbol, item.name])),
    [parsedMapData]
  );

  const symbolCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of parsedMapData?.map ?? []) {
      for (const symbol of row) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
    }
    return counts;
  }, [parsedMapData]);

  const plainAsciiText = useMemo(
    () => (parsedMapData ? parsedMapData.map.map((row) => row.join('')).join('\n') : (poi.map ?? '')),
    [parsedMapData, poi.map]
  );

  const copyText = async (text: string, successMessage: string, setCopied: (value: boolean) => void): Promise<void> => {
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      message.success(successMessage);
      setTimeout(() => setCopied(false), COPIED_RESET_MS);
    } catch {
      // Clipboard access can be denied; the button simply stays unchanged
    }
  };

  const handleCopyAscii = (): Promise<void> => copyText(plainAsciiText, t('campaignDetail.map.copied'), setCopiedAscii);

  const handleCopyJson = (): Promise<void> => copyText(poi.map ?? '', t('campaignDetail.map.copiedJson'), setCopiedJson);

  const handleChangeMapView = (view: POIMapViewType): void => {
    setMapView(view);
    setHoveredSymbol(null);
  };

  return {
    parsedMapData,
    mapWidth,
    mapHeight,
    symbolCounts,
    symbolNames,
    hoveredSymbol,
    copiedAscii,
    copiedJson,
    hasIllustration,
    mapView: hasIllustration ? mapView : POIMapViewEnum.ASCII,
    tilePreviews,
    setHoveredSymbol,
    setTilePreviews,
    handleChangeMapView,
    handleCopyAscii,
    handleCopyJson,
  };
}
