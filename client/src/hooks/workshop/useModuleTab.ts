import { useState } from 'react';

// hooks
import useModuleRows from '@/hooks/workshop/useModuleRows';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { ModuleBodies, ModuleKey, ModuleRows } from '@/models/workshopInterfaces';

/** How one module turns its rows into a form and its form into a request */
export interface ModuleAdapter<K extends ModuleKey, V> {
  values: (row?: ModuleRows[K]) => V;
  body: (values: V) => ModuleBodies[K];
}

interface Editing<V> {
  rowId: number | null;
  initialValues: V;
  key: number;
}

export interface UseModuleTabReturn<K extends ModuleKey, V> {
  rows: ModuleRows[K][];
  loading: boolean;
  editing: Editing<V> | null;
  handleAdd: () => void;
  handleEdit: (row: ModuleRows[K]) => void;
  handleDuplicate: (row: ModuleRows[K]) => Promise<void>;
  handleDelete: (row: ModuleRows[K]) => void;
  handleSave: (values: V) => Promise<ErrorResponse | null>;
  handleClose: () => void;
}

export default function useModuleTab<K extends ModuleKey, V>(
  contentPath: string,
  module: K,
  adapter: ModuleAdapter<K, V>,
  guard: UnsavedGuard,
  onChanged: () => void
): UseModuleTabReturn<K, V> {
  const { rows, loading, saveRow, duplicateRow, deleteRow } = useModuleRows(contentPath, module, onChanged);
  const [editing, setEditing] = useState<Editing<V> | null>(null);

  const open = (rowId: number | null, row?: ModuleRows[K]): void => {
    setEditing({ rowId, initialValues: adapter.values(row), key: Date.now() });
  };

  const handleClose = (): void => {
    guard.markClean();
    setEditing(null);
  };

  const handleSave = async (values: V): Promise<ErrorResponse | null> => {
    const error = await saveRow(editing?.rowId ?? null, adapter.body(values));
    if (!error) handleClose();
    return error;
  };

  return {
    rows,
    loading,
    editing,
    handleAdd: () => open(null),
    handleEdit: (row) => open(row.id, row),
    handleDuplicate: (row) => duplicateRow(adapter.body(adapter.values(row))),
    handleDelete: (row) => deleteRow(row.id, row.name),
    handleSave,
    handleClose,
  };
}
