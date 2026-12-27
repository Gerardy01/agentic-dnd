import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Form, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';

// hooks
import useSubmitForm from '@/hooks/workshop/useSubmitForm';
import useReadinessPanel from '@/hooks/workshop/blueprint/useReadinessPanel';
import useNotification from '@/hooks/global/useNotification';

// api
import { workshopApi } from '@/api';

// utils
import { errorMessageOf } from '@/utils/formErrors';
import { text } from '@/utils/workshopMappers';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';

interface BlueprintCampaignValues {
  blueprintId: number;
  name: string;
}

interface UseBlueprintCampaignFormReturn {
  form: FormInstance<BlueprintCampaignValues>;
  options: { value: number; label: string; disabled: boolean }[];
  loading: boolean;
  saving: boolean;
  handleFinish: () => Promise<void>;
  handleOpenWorkshop: () => void;
}

export default function useBlueprintCampaignForm(): UseBlueprintCampaignFormReturn {
  const [form] = Form.useForm<BlueprintCampaignValues>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { messageOf } = useReadinessPanel();
  const { errorNotification } = useNotification();
  const { t } = useTranslation();

  const [options, setOptions] = useState<UseBlueprintCampaignFormReturn['options']>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const requestedId = Number(searchParams.get('blueprint'));

  useEffect(() => {
    const load = async (): Promise<void> => {
      const [error, blueprints] = await workshopApi.getBlueprints();
      if (error) {
        errorNotification(errorMessageOf(error, t('global.serverError')));
        setLoading(false);
        return;
      }

      // The list only says whether one is ready; the reasons are in its details
      const choices = await Promise.all(
        blueprints.map(async (blueprint) => {
          if (blueprint.isReady) return { value: blueprint.id, label: blueprint.name, disabled: false };

          const [detailError, detail] = await workshopApi.getBlueprint(blueprint.id);
          const reason = detailError
            ? t('workshop.notReady')
            : detail.readiness.blockers.map(messageOf).join(', ');
          return { value: blueprint.id, label: `${blueprint.name} — ${reason}`, disabled: true };
        })
      );

      setOptions(choices);
      if (choices.some((choice) => choice.value === requestedId && !choice.disabled)) {
        form.setFieldValue('blueprintId', requestedId);
      }
      setLoading(false);
    };

    load();
    // Runs once per requested blueprint; the helpers are recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedId]);

  const create = async (values: BlueprintCampaignValues): Promise<ErrorResponse | null> => {
    const [error, campaign] = await workshopApi.createCampaignFromBlueprint(values.blueprintId, text(values.name));
    if (error) return error;

    navigate(`/campaigns/${campaign.id}`);
    return null;
  };

  const { saving, handleFinish } = useSubmitForm<BlueprintCampaignValues>(form, create);

  return { form, options, loading, saving, handleFinish, handleOpenWorkshop: () => navigate('/workshop') };
}
