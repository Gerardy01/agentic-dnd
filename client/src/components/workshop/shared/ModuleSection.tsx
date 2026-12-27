// hooks
import { useTranslation } from 'react-i18next';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';
import type { UseModuleTabReturn } from '@/hooks/workshop/useModuleTab';

// components
import ModuleDrawer from '@/components/workshop/shared/ModuleDrawer';
import ModuleList, { type ModuleCard } from '@/components/workshop/shared/ModuleList';

// interfaces
import type { ModuleKey, ModuleRows } from '@/models/workshopInterfaces';

interface Props<K extends ModuleKey, V> {
  module: K;
  tab: UseModuleTabReturn<K, V>;
  guard: UnsavedGuard;
  describe: (row: ModuleRows[K]) => ModuleCard;
  /** The module's fields, shown in the drawer */
  children: React.ReactNode;
}

/** The list of one module with its add and edit drawer */
export default function ModuleSection<K extends ModuleKey, V extends object>({
  module,
  tab,
  guard,
  describe,
  children,
}: Props<K, V>): React.JSX.Element {
  const { t } = useTranslation();
  const addLabel = t(`workshop.modules.${module as ModuleKey}.add`);

  return (
    <>
      <ModuleList
        title={t(`workshop.modules.${module as ModuleKey}.title`)}
        addLabel={addLabel}
        rows={tab.rows}
        loading={tab.loading}
        describe={describe}
        onAdd={tab.handleAdd}
        onEdit={tab.handleEdit}
        onDuplicate={tab.handleDuplicate}
        onDelete={tab.handleDelete}
      />
      {tab.editing && (
        <ModuleDrawer
          key={tab.editing.key}
          title={tab.editing.rowId === null ? addLabel : t(`workshop.modules.${module as ModuleKey}.edit`)}
          initialValues={tab.editing.initialValues}
          guard={guard}
          onSave={tab.handleSave}
          onClose={tab.handleClose}
        >
          {children}
        </ModuleDrawer>
      )}
    </>
  );
}
