import { Form, type FormInstance } from 'antd';
import { useNavigate } from 'react-router-dom';

// hooks
import useSubmitForm from '@/hooks/workshop/useSubmitForm';
import useUnsavedGuard from '@/hooks/global/useUnsavedGuard';

// api
import { workshopApi } from '@/api';

// utils
import { text } from '@/utils/workshopMappers';
import { CampaignLanguageEnum } from '@/utils/enums';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { BlueprintBody } from '@/models/workshopInterfaces';

interface UseCreateBlueprintReturn {
  form: FormInstance<BlueprintBody>;
  initialValues: Partial<BlueprintBody>;
  saving: boolean;
  handleFinish: () => Promise<void>;
  handleValuesChange: () => void;
  handleBack: () => void;
}

export default function useCreateBlueprint(): UseCreateBlueprintReturn {
  const navigate = useNavigate();
  const [form] = Form.useForm<BlueprintBody>();
  const guard = useUnsavedGuard();

  const create = async (values: BlueprintBody): Promise<ErrorResponse | null> => {
    const [error, blueprint] = await workshopApi.createBlueprint({
      name: text(values.name),
      language: values.language,
      themePrompt: text(values.themePrompt),
    });
    if (error) return error;

    guard.markClean();
    navigate(`/workshop/${blueprint.id}`, { replace: true });
    return null;
  };

  const { saving, handleFinish } = useSubmitForm<BlueprintBody>(form, create);

  return {
    form,
    initialValues: { language: CampaignLanguageEnum.EN },
    saving,
    handleFinish,
    handleValuesChange: guard.markDirty,
    handleBack: () => navigate('/workshop'),
  };
}
