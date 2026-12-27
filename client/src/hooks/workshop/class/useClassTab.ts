import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// hooks
import useModuleRows from '@/hooks/workshop/useModuleRows';

// components
import type { ModuleCard } from '@/components/workshop/shared/ModuleList';

// utils
import { classBody, classValues } from '@/utils/workshopMappers';

// interfaces
import type { ClassDataReturn } from '@/models/classInterfaces';
import type { WorkshopClass } from '@/models/workshopInterfaces';

interface UseClassTabReturn {
  rows: WorkshopClass[];
  loading: boolean;
  viewed: ClassDataReturn | null;
  describe: (row: WorkshopClass) => ModuleCard;
  handleAdd: () => void;
  handleEdit: (row: WorkshopClass) => void;
  handleView: (row: WorkshopClass) => void;
  handleCloseView: () => void;
  handleDuplicate: (row: WorkshopClass) => Promise<void>;
  handleDelete: (row: WorkshopClass) => void;
}

export default function useClassTab(
  contentPath: string,
  classFormPath: string,
  onChanged: () => void
): UseClassTabReturn {
  const { rows, loading, duplicateRow, deleteRow } = useModuleRows(contentPath, 'class', onChanged);
  const { rows: spells } = useModuleRows(contentPath, 'spell');
  const [viewed, setViewed] = useState<ClassDataReturn | null>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();

  const describe = (row: WorkshopClass): ModuleCard => ({
    title: row.name,
    description: row.description,
    tags: [
      { label: `d${row.hitDie}` },
      ...(row.spellcastingProperties ? [{ label: t('workshop.cards.spellcaster') }] : []),
      { label: t('workshop.cards.features', { value: row.features.length }) },
    ],
  });

  return {
    rows,
    loading,
    viewed,
    describe,
    handleAdd: () => navigate(`${classFormPath}/new`),
    handleEdit: (row) => navigate(`${classFormPath}/${row.id}`),
    // A class row only carries its spell ids; the detail view wants the spells
    handleView: (row) => setViewed({ ...row, spells: spells.filter((spell) => row.spellIds.includes(spell.id)) }),
    handleCloseView: () => setViewed(null),
    handleDuplicate: (row) => duplicateRow(classBody(classValues(row))),
    handleDelete: (row) => deleteRow(row.id, row.name),
  };
}
