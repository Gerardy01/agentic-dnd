import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';
import useStaticModal from '@/hooks/global/useStaticModal';

// api
import { workshopApi } from '@/api';

// utils
import { errorMessageOf } from '@/utils/formErrors';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { ModuleBodies, ModuleKey, ModuleRows } from '@/models/workshopInterfaces';

const NAME_MAX_LENGTH = 100;

export interface UseModuleRowsReturn<K extends ModuleKey> {
  rows: ModuleRows[K][];
  loading: boolean;
  /** Creates (rowId null) or replaces a row; returns the error when the server refuses it */
  saveRow: (rowId: number | null, body: ModuleBodies[K]) => Promise<ErrorResponse | null>;
  duplicateRow: (body: ModuleBodies[K]) => Promise<void>;
  deleteRow: (rowId: number, name: string) => void;
}

export default function useModuleRows<K extends ModuleKey>(
  blueprintId: number,
  module: K,
  onChanged?: () => void
): UseModuleRowsReturn<K> {
  const { t } = useTranslation();
  const { errorNotification, successNotification } = useNotification();
  const { confirmationModal } = useStaticModal();

  const [rows, setRows] = useState<ModuleRows[K][]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchRows = useCallback(async (): Promise<void> => {
    try {
      const [error, data] = await workshopApi.getRows(blueprintId, module);
      if (error) {
        errorNotification(errorMessageOf(error, t('global.serverError')));
        return;
      }
      setRows(data);
    } finally {
      setLoading(false);
    }
    // errorNotification is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprintId, module, t]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const refresh = async (): Promise<void> => {
    await fetchRows();
    onChanged?.();
  };

  const saveRow = async (rowId: number | null, body: ModuleBodies[K]): Promise<ErrorResponse | null> => {
    const [error] =
      rowId === null
        ? await workshopApi.createRow(blueprintId, module, body)
        : await workshopApi.updateRow(blueprintId, module, rowId, body);
    if (error) return error;

    successNotification(t('workshop.saved'));
    await refresh();
    return null;
  };

  const duplicateRow = async (body: ModuleBodies[K]): Promise<void> => {
    const suffix = t('workshop.copySuffix');
    const name = `${body.name.slice(0, NAME_MAX_LENGTH - suffix.length)}${suffix}`;
    const [error] = await workshopApi.createRow(blueprintId, module, { ...body, name });
    if (error) {
      errorNotification(errorMessageOf(error, t('global.serverError')));
      return;
    }
    await refresh();
  };

  const deleteRow = (rowId: number, name: string): void => {
    confirmationModal(t('workshop.delete.title', { name }), t('workshop.delete.content'), async () => {
      const [error] = await workshopApi.deleteRow(blueprintId, module, rowId);
      if (error) {
        errorNotification(errorMessageOf(error, t('global.serverError')));
        return;
      }
      await refresh();
    });
  };

  return { rows, loading, saveRow, duplicateRow, deleteRow };
}
