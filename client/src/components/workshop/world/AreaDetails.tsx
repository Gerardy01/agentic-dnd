import { Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import DetailList from '@/components/workshop/shared/DetailList';
import LoreDetails from '@/components/workshop/world/LoreDetails';

// interfaces
import type { WorkshopArea } from '@/models/workshopInterfaces';

interface Props {
  area: WorkshopArea;
  parentName: string | undefined;
}

export default function AreaDetails({ area, parentName }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      <DetailList
        items={[
          { label: t('workshop.fields.levelType'), value: area.levelType },
          { label: t('workshop.fields.parentArea'), value: parentName ?? t('workshop.fields.topLevel') },
          {
            label: t('workshop.fields.factions'),
            value: area.factions.length > 0 && area.factions.map((faction) => <Tag key={faction.id}>{faction.name}</Tag>),
          },
          { label: t('workshop.fields.description'), value: area.description },
          { label: t('workshop.fields.descriptiveOverview'), value: area.descriptiveOverview },
          { label: t('workshop.fields.descriptiveLocation'), value: area.descriptiveLocation },
        ]}
      />
      <LoreDetails lore={area.lore} />
    </>
  );
}
