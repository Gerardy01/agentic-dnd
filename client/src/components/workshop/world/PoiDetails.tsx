// hooks
import { useTranslation } from 'react-i18next';
import useOptions from '@/hooks/workshop/useOptions';

// components
import DetailList from '@/components/workshop/shared/DetailList';
import LoreDetails from '@/components/workshop/world/LoreDetails';

// interfaces
import type { WorkshopPoi } from '@/models/workshopInterfaces';

interface Props {
  poi: WorkshopPoi;
  areaName: string | undefined;
  hasType: boolean;
}

export default function PoiDetails({ poi, areaName, hasType }: Props): React.JSX.Element {
  const { labelOf } = useOptions();
  const { t } = useTranslation();

  return (
    <>
      <DetailList
        items={[
          ...(hasType ? [{ label: t('workshop.fields.type'), value: poi.type && labelOf(poi.type) }] : []),
          { label: t('workshop.fields.area'), value: areaName },
          { label: t('workshop.fields.description'), value: poi.description },
          { label: t('workshop.fields.descriptiveOverview'), value: poi.descriptiveOverview },
          { label: t('workshop.fields.descriptiveLocation'), value: poi.descriptiveLocation },
        ]}
      />
      <LoreDetails lore={poi.lore} />
    </>
  );
}
