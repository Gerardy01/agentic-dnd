import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Form, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';

// hooks
import useSubmitForm from '@/hooks/workshop/useSubmitForm';
import useUnsavedGuard from '@/hooks/global/useUnsavedGuard';
import useNotification from '@/hooks/global/useNotification';

// api
import { blueprintContentPath, campaignContentPath, workshopApi } from '@/api';

// utils
import { classBody, classValues, type ClassFormValues } from '@/utils/workshopMappers';
import { errorMessageOf } from '@/utils/formErrors';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { WorkshopSpell } from '@/models/workshopInterfaces';

export const ClassSectionEnum = {
  BASICS: 'basics',
  SPELLCASTING: 'spellcasting',
  FEATURES: 'features',
  RESOURCES: 'resources',
  SPELLS: 'spells',
} as const;

const SECTION_OF_FIELD: Record<string, string> = {
  canCast: ClassSectionEnum.SPELLCASTING,
  spellcastingProperties: ClassSectionEnum.SPELLCASTING,
  features: ClassSectionEnum.FEATURES,
  resources: ClassSectionEnum.RESOURCES,
  spellIds: ClassSectionEnum.SPELLS,
};

interface UseBlueprintClassFormReturn {
  form: FormInstance;
  initialValues: ClassFormValues | null;
  spells: WorkshopSpell[];
  isNew: boolean;
  section: string;
  saving: boolean;
  setSection: (section: string) => void;
  handleFinish: () => Promise<void>;
  handleFinishFailed: (info: { errorFields: { name: (string | number)[] }[] }) => void;
  handleValuesChange: () => void;
  handleBack: () => void;
}

/** The class form of a blueprint, or of a campaign that has not started */
export default function useBlueprintClassForm(isCampaign: boolean): UseBlueprintClassFormReturn {
  const { id, classId } = useParams<{ id: string; classId: string }>();
  const ownerId = Number(id);
  const contentPath = isCampaign ? campaignContentPath(ownerId) : blueprintContentPath(ownerId);
  const rowId = classId ? Number(classId) : null;

  const navigate = useNavigate();
  const [form] = Form.useForm();
  const guard = useUnsavedGuard();
  const { errorNotification } = useNotification();
  const { t } = useTranslation();

  const [initialValues, setInitialValues] = useState<ClassFormValues | null>(null);
  const [spells, setSpells] = useState<WorkshopSpell[]>([]);
  const [section, setSection] = useState<string>(ClassSectionEnum.BASICS);

  const backPath = isCampaign ? `/campaigns/${ownerId}?edit=1&tab=classes` : `/workshop/${ownerId}?tab=classes`;

  const load = useCallback(async (): Promise<void> => {
    const [[classError, classes], [spellError, spellRows]] = await Promise.all([
      workshopApi.getRows(contentPath, 'class'),
      workshopApi.getRows(contentPath, 'spell'),
    ]);
    const failure = classError ?? spellError;
    const row = classes?.find((candidate) => candidate.id === rowId);

    if (failure || (rowId !== null && !row)) {
      if (failure) errorNotification(errorMessageOf(failure, t('global.serverError')));
      navigate(backPath, { replace: true });
      return;
    }
    setSpells(spellRows ?? []);
    setInitialValues(classValues(row));
    // errorNotification is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentPath, rowId, backPath, navigate, t]);

  useEffect(() => {
    load();
  }, [load]);

  const goToErrorSection = (field: string | number | undefined): void => {
    setSection(SECTION_OF_FIELD[String(field)] ?? ClassSectionEnum.BASICS);
  };

  const save = async (values: ClassFormValues): Promise<ErrorResponse | null> => {
    const body = classBody(values);
    const [error] =
      rowId === null
        ? await workshopApi.createRow(contentPath, 'class', body)
        : await workshopApi.updateRow(contentPath, 'class', rowId, body);
    if (error) {
      goToErrorSection(error.response?.data?.schemaErrors?.[0]?.field.split('.')[0]);
      return error;
    }

    guard.markClean();
    navigate(backPath);
    return null;
  };

  const { saving, handleFinish } = useSubmitForm<ClassFormValues>(form, save);

  return {
    form,
    initialValues,
    spells,
    isNew: rowId === null,
    section,
    saving,
    setSection,
    handleFinish,
    handleFinishFailed: ({ errorFields }) => goToErrorSection(errorFields[0]?.name[0]),
    handleValuesChange: guard.markDirty,
    handleBack: () => navigate(backPath),
  };
}
