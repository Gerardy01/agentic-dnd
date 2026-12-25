// hooks
import { useTranslation } from 'react-i18next';
import useOverviewTab from '@/hooks/workshop/blueprint/useOverviewTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import CampaignStatsStrip from '@/components/campaign/detail/CampaignStatsStrip';
import BlueprintFields from '@/components/workshop/blueprint/BlueprintFields';
import DetailHeader from '@/components/workshop/shared/DetailHeader';
import DetailList from '@/components/workshop/shared/DetailList';
import ModuleDrawer from '@/components/workshop/shared/ModuleDrawer';

// interfaces
import type { BlueprintDetail } from '@/models/workshopInterfaces';

interface Props {
  blueprint: BlueprintDetail;
  guard: UnsavedGuard;
  onChanged: () => void;
}

export default function OverviewTab({ blueprint, guard, onChanged }: Props): React.JSX.Element {
  const { stats, details, editing, handleEdit, handleClose, handleSave } = useOverviewTab(
    blueprint,
    guard,
    onChanged
  );
  const { t } = useTranslation();

  return (
    <div style={styles.container}>
      <CampaignStatsStrip stats={stats} />
      <DetailHeader title={t('workshop.overview.title')} onEdit={handleEdit} />
      <DetailList items={details} />

      {editing && (
        <ModuleDrawer
          title={t('workshop.overview.edit')}
          initialValues={editing}
          guard={guard}
          onSave={handleSave}
          onClose={handleClose}
        >
          <BlueprintFields />
        </ModuleDrawer>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: { padding: '8px 16px 16px' },
};
