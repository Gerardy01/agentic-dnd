// hooks
import { useTranslation } from 'react-i18next';
import useClassTab from '@/hooks/workshop/class/useClassTab';

// components
import ClassDetailModal from '@/components/campaign/detail/ClassDetailModal';
import ModuleList from '@/components/workshop/shared/ModuleList';

interface Props {
  blueprintId: number;
  onChanged: () => void;
}

export default function ClassTab({ blueprintId, onChanged }: Props): React.JSX.Element {
  const {
    rows,
    loading,
    viewed,
    describe,
    handleAdd,
    handleEdit,
    handleView,
    handleCloseView,
    handleDuplicate,
    handleDelete,
  } = useClassTab(blueprintId, onChanged);
  const { t } = useTranslation();

  return (
    <>
      <ModuleList
        title={t('workshop.modules.class.title')}
        addLabel={t('workshop.modules.class.add')}
        rows={rows}
        loading={loading}
        describe={describe}
        onAdd={handleAdd}
        onView={handleView}
        onEdit={handleEdit}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
      />
      <ClassDetailModal isOpen={!!viewed} classData={viewed} onClose={handleCloseView} />
    </>
  );
}
