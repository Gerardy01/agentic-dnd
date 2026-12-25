import { Form } from 'antd';

// utils
import { newAction } from '@/utils/workshopMappers';

// interfaces
import type { WorkshopPoi } from '@/models/workshopInterfaces';

interface UseNpcFormReturn {
  canFight: boolean;
  /** The chosen place, when its map is drawn */
  mappedPoi: (WorkshopPoi & { map: string; tileDisplay: NonNullable<WorkshopPoi['tileDisplay']> }) | null;
  isUnmapped: boolean;
  handlePoiChange: () => void;
  handleFightToggle: (on: boolean) => void;
}

export default function useNpcForm(pois: WorkshopPoi[]): UseNpcFormReturn {
  const form = Form.useFormInstance();
  const canFight = Form.useWatch('canFight', { form, preserve: true }) ?? false;
  const poiId = Form.useWatch(['location', 'poiId'], { form, preserve: true });

  const poi = pois.find((candidate) => candidate.id === poiId);
  const mappedPoi = poi?.map && poi.tileDisplay ? { ...poi, map: poi.map, tileDisplay: poi.tileDisplay } : null;

  return {
    canFight,
    mappedPoi,
    isUnmapped: !!poi && !mappedPoi,
    // A tile of one place means nothing in another
    handlePoiChange: () => form.setFieldValue(['location', 'position'], null),
    handleFightToggle: (on) => {
      const actions = form.getFieldValue(['combatProfile', 'actions']) as unknown[] | undefined;
      if (on && !actions?.length) form.setFieldValue(['combatProfile', 'actions'], [newAction()]);
    },
  };
}
