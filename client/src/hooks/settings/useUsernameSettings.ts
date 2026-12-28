import { useState } from 'react';
import { Form, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';
import useSettingsError from '@/hooks/settings/useSettingsError';

// api
import { accountApi } from '@/api';

// stores
import useAccountStore from '@/stores/useAccountStore';
import useTokenStore from '@/stores/useTokenStore';

interface UsernameFormValues {
  username: string;
}

interface UseUsernameSettingsReturn {
  form: FormInstance<UsernameFormValues>;
  username: string;
  loading: boolean;
  isUnchanged: boolean;
  errorMsg: string;
  submitUsername: (values: UsernameFormValues) => Promise<void>;
}

export default function useUsernameSettings(): UseUsernameSettingsReturn {
  const { t } = useTranslation();
  const { successNotification } = useNotification();
  const settingsErrorOf = useSettingsError();

  const username = useAccountStore((state) => state.username);
  const setUsername = useAccountStore((state) => state.setUsername);
  const setAccessToken = useTokenStore((state) => state.setAccessToken);

  const [form] = Form.useForm<UsernameFormValues>();
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const typedUsername = Form.useWatch('username', form);
  const isUnchanged = (typedUsername ?? username).trim() === username;

  const submitUsername = async (values: UsernameFormValues): Promise<void> => {
    setLoading(true);
    setErrorMsg('');

    const [error, data] = await accountApi.updateUsername({ username: values.username.trim() });
    setLoading(false);

    if (error) {
      setErrorMsg(
        settingsErrorOf(error, {
          400: t('initModal.nameMin'),
          409: t('initModal.usernameTaken'),
          422: t('initModal.nameRequired'),
        })
      );
      return;
    }

    setUsername(data.account.username);
    setAccessToken(data.accessToken);
    form.setFieldsValue({ username: data.account.username });
    successNotification(t('settings.username.success'));
  };

  return { form, username, loading, isUnchanged, errorMsg, submitUsername };
}
