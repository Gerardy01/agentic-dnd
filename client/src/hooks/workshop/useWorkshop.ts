import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';
import useStaticModal from '@/hooks/global/useStaticModal';

// api
import { workshopApi } from '@/api';

// utils
import { errorMessageOf } from '@/utils/formErrors';

// interfaces
import type { BlueprintSummary } from '@/models/workshopInterfaces';

interface UseWorkshopReturn {
  blueprints: BlueprintSummary[];
  loading: boolean;
  handleCreate: () => void;
  handleOpen: (blueprint: BlueprintSummary) => void;
  handleDelete: (blueprint: BlueprintSummary) => void;
}

export default function useWorkshop(): UseWorkshopReturn {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { errorNotification } = useNotification();
  const { confirmationModal } = useStaticModal();

  const [blueprints, setBlueprints] = useState<BlueprintSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchBlueprints = useCallback(async (): Promise<void> => {
    const [error, data] = await workshopApi.getBlueprints();
    if (error) errorNotification(errorMessageOf(error, t('global.serverError')));
    else setBlueprints(data);
    setLoading(false);
    // errorNotification is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  useEffect(() => {
    fetchBlueprints();
  }, [fetchBlueprints]);

  const handleDelete = (blueprint: BlueprintSummary): void => {
    confirmationModal(
      t('workshop.delete.title', { name: blueprint.name }),
      t('workshop.delete.blueprint'),
      async () => {
        const [error] = await workshopApi.deleteBlueprint(blueprint.id);
        if (error) {
          errorNotification(errorMessageOf(error, t('global.serverError')));
          return;
        }
        await fetchBlueprints();
      }
    );
  };

  return {
    blueprints,
    loading,
    handleCreate: () => navigate('/workshop/new'),
    handleOpen: (blueprint) => navigate(`/workshop/${blueprint.id}`),
    handleDelete,
  };
}
