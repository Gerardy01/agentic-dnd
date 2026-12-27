import { useState } from 'react';
import type { FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';

// utils
import { applySchemaErrors, errorMessageOf } from '@/utils/formErrors';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';

interface UseSubmitFormReturn {
  saving: boolean;
  /** Sends every value of the form and puts the server's field errors back on it */
  handleFinish: () => Promise<void>;
}

export default function useSubmitForm<V>(
  form: FormInstance,
  onSave: (values: V) => Promise<ErrorResponse | null>
): UseSubmitFormReturn {
  const { t } = useTranslation();
  const { errorNotification } = useNotification();
  const [saving, setSaving] = useState<boolean>(false);

  const handleFinish = async (): Promise<void> => {
    setSaving(true);
    try {
      // getFieldsValue(true) includes values that have no mounted field
      const error = await onSave(form.getFieldsValue(true) as V);
      if (!error) return;

      const unmatched = applySchemaErrors(form, error);
      const hasFieldErrors = (error.response?.data?.schemaErrors?.length ?? 0) > 0;
      if (!hasFieldErrors || unmatched.length > 0) {
        errorNotification(errorMessageOf(error, t('global.serverError')), unmatched.join('\n'));
      }
    } finally {
      setSaving(false);
    }
  };

  return { saving, handleFinish };
}
