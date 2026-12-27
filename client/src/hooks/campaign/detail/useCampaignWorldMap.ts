import { useMemo, useState } from 'react';

// hooks
import useWorldMapFrames, {
  WorldMapViewEnum,
  type WorldMapFrame,
  type WorldMapView,
} from '@/hooks/world/useWorldMapFrames';

// interfaces
import type { SelectedMapNode } from '@/hooks/campaign/useCampaignDetail';
import type { AreaWithDetailsReturn, POIDataReturn, WorldChart, WorldMapFocus } from '@/models/worldInterfaces';

interface UseCampaignWorldMapReturn {
  frame: WorldMapFrame;
  view: WorldMapView;
  drawOrder: WorldChart['areas'];
  focusAreaIds: Set<number>;
  focusPoiId: number | null;
  handleChangeView: (view: WorldMapView) => void;
  handleSelectArea: (areaId: number) => void;
  handleSelectPoi: (poiId: number) => void;
}

/** A view the reader picked, for the selection it was picked with */
type ChosenView = { view: WorldMapView; focusKey: string };

const NO_FOCUS: WorldMapFocus = { poiId: null, areaIds: [] };

/**
 * The world map of the campaign page, centred on what is selected in the area tree.
 * A new selection shows its surroundings (Nearby); with nothing selected, the whole world.
 */
export default function useCampaignWorldMap(
  chart: WorldChart,
  areas: AreaWithDetailsReturn[],
  selectedNode: SelectedMapNode | null,
  onSelectArea: (area: AreaWithDetailsReturn) => void,
  onSelectPOI: (poi: POIDataReturn, parentAreaName: string) => void
): UseCampaignWorldMapReturn {
  const [chosenView, setChosenView] = useState<ChosenView | null>(null);

  const areaById = useMemo(() => new Map(areas.map((area) => [area.id, area])), [areas]);

  const focus = useMemo<WorldMapFocus>(() => {
    if (!selectedNode) return NO_FOCUS;

    const isPoi = selectedNode.type === 'poi';
    const areaIds: number[] = [];
    for (
      let area = areaById.get(isPoi ? selectedNode.data.areaId : selectedNode.data.id);
      area;
      area = areaById.get(area.parentAreaId ?? -1)
    ) {
      areaIds.unshift(area.id);
    }

    return { poiId: isPoi ? selectedNode.data.id : null, areaIds };
  }, [selectedNode, areaById]);

  const { frames, drawOrder, focusAreaIds } = useWorldMapFrames(chart, focus);

  // The picked view lasts until the selection changes
  const focusKey = `${focus.poiId ?? ''}|${focus.areaIds.join(',')}`;
  const autoView = focus.areaIds.length > 0 ? WorldMapViewEnum.NEARBY : WorldMapViewEnum.WORLD;
  const view = chosenView?.focusKey === focusKey ? chosenView.view : autoView;

  const handleChangeView = (nextView: WorldMapView): void => {
    setChosenView({ view: nextView, focusKey });
  };

  const handleSelectArea = (areaId: number): void => {
    const area = areaById.get(areaId);
    if (area) onSelectArea(area);
  };

  const handleSelectPoi = (poiId: number): void => {
    const area = areas.find((candidate) => candidate.pois.some((poi) => poi.id === poiId));
    const poi = area?.pois.find((candidate) => candidate.id === poiId);
    if (area && poi) onSelectPOI(poi, area.name);
  };

  return {
    frame: frames[view],
    view,
    drawOrder,
    focusAreaIds,
    focusPoiId: focus.poiId,
    handleChangeView,
    handleSelectArea,
    handleSelectPoi,
  };
}
