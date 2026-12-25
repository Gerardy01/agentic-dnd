import { useMemo, useState } from 'react';

// hooks
import useStaticModal from '@/hooks/global/useStaticModal';
import { useTranslation } from 'react-i18next';

// utils
import { parsePoiMapData } from '@/utils/workshopMap';

// interfaces
import type { POIAsciiMapData } from '@/models/worldInterfaces';
import type { WorkshopPoi } from '@/models/workshopInterfaces';

interface UseTilemapSectionReturn {
  layoutPrompt: string;
  setLayoutPrompt: (value: string) => void;
  mapData: POIAsciiMapData | null;
  highlightSymbol: string | null;
  setHighlightSymbol: (symbol: string | null) => void;
  handleGenerate: () => void;
}

export default function useTilemapSection(
  poi: WorkshopPoi,
  onDraw: (poiId: number, layoutPrompt: string) => Promise<void>
): UseTilemapSectionReturn {
  const [layoutPrompt, setLayoutPrompt] = useState<string>('');
  const [highlightSymbol, setHighlightSymbol] = useState<string | null>(null);
  const { confirmationModal } = useStaticModal();
  const { t } = useTranslation();

  const mapData = useMemo(() => parsePoiMapData(poi.map), [poi.map]);

  const handleGenerate = (): void => {
    if (!poi.map) {
      onDraw(poi.id, layoutPrompt);
      return;
    }
    // Not awaited, so the dialog closes and the progress bar takes over
    confirmationModal(t('workshop.map.redrawTitle'), t('workshop.map.redrawContent'), () => {
      onDraw(poi.id, layoutPrompt);
    });
  };

  return { layoutPrompt, setLayoutPrompt, mapData, highlightSymbol, setHighlightSymbol, handleGenerate };
}
