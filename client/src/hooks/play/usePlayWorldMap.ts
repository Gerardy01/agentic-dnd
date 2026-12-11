import { useMemo, useState } from 'react';

// hooks
import useWorldMapFrames, {
  WorldMapViewEnum,
  type WorldMapFrame,
  type WorldMapView,
} from '@/hooks/world/useWorldMapFrames';

// interfaces
import type { SceneWorldChart } from '@/models/playInterfaces';
import type { WorldChart, WorldMapFocus } from '@/models/worldInterfaces';

interface UsePlayWorldMapReturn {
  smallFrame: WorldMapFrame;
  largeFrame: WorldMapFrame;
  isEnlarged: boolean;
  largeView: WorldMapView;
  drawOrder: WorldChart['areas'];
  focusAreaIds: Set<number>;
  handleOpen: () => void;
  handleClose: () => void;
  handleChangeView: (view: WorldMapView) => void;
}

/** The map in "Where you are": a small Nearby view, and a larger one with all three views */
export default function usePlayWorldMap(chart: SceneWorldChart): UsePlayWorldMapReturn {
  const [isEnlarged, setIsEnlarged] = useState<boolean>(false);
  const [largeView, setLargeView] = useState<WorldMapView>(WorldMapViewEnum.NEARBY);

  const focus = useMemo<WorldMapFocus>(
    () => ({ poiId: chart.currentPoiId, areaIds: chart.pathAreaIds }),
    [chart.currentPoiId, chart.pathAreaIds]
  );
  const { frames, drawOrder, focusAreaIds } = useWorldMapFrames(chart, focus);

  const handleOpen = (): void => {
    setIsEnlarged(true);
  };

  const handleClose = (): void => {
    setIsEnlarged(false);
  };

  const handleChangeView = (view: WorldMapView): void => {
    setLargeView(view);
  };

  return {
    smallFrame: frames[WorldMapViewEnum.NEARBY],
    largeFrame: frames[largeView],
    isEnlarged,
    largeView,
    drawOrder,
    focusAreaIds,
    handleOpen,
    handleClose,
    handleChangeView,
  };
}
