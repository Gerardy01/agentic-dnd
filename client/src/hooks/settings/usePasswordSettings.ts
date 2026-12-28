import { useState } from 'react';
import { Form, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';
import useSettingsError from '@/hooks/settings/useSettingsError';

// api
import { accountApi } from '@/api';

interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface UsePasswordSettingsReturn {
  form: FormInstance<PasswordFormValues>;
  loading: boolean;
  errorMsg: string;
  submitPassword: (values: PasswordFormValues) => Promise<void>;
}

export default function usePasswordSettings(): UsePasswordSettingsReturn {
  const { t } = useTranslation();
  const { successNotification } = useNotification();
  const settingsErrorOf = useSettingsError();

  const [form] = Form.useForm<PasswordFormValues>();
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const submitPassword = async ({ currentPassword, newPassword }: PasswordFormValues): Promise<void> => {
    setLoading(true);
    setErrorMsg('');

    const [error] = await accountApi.updatePassword({ currentPassword, newPassword });
    setLoading(false);

    if (error) {
      setErrorMsg(
        settingsErrorOf(error, {
          400: t('settings.password.wrongCurrent'),
          422: t('settings.password.format'),
        })
      );
      return;
    }

    form.resetFields();
    successNotification(t('settings.password.success'), t('settings.password.successDetail'));
  };

  return { form, loading, errorMsg, submitPassword };
}
