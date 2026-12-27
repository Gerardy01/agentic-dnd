// hooks
import { useTranslation } from 'react-i18next';

// components
import DetailList from '@/components/workshop/shared/DetailList';

// interfaces
import type { World } from '@/models/workshopInterfaces';

export default function WorldDetails({ world }: { world: World }): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <DetailList
      items={[
        { label: t('workshop.fields.name'), value: world.name },
        { label: t('workshop.fields.currencyName'), value: world.currencyName },
        { label: t('workshop.fields.description'), value: world.description },
        { label: t('workshop.fields.descriptiveOverview'), value: world.descriptiveOverview },
      ]}
    />
  );
}
