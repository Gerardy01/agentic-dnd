import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';
import useSettingsError from '@/hooks/settings/useSettingsError';

// stores
import useAccountStore from '@/stores/useAccountStore';
import useTokenStore from '@/stores/useTokenStore';

// api
import { accountApi } from '@/api';

interface DeleteAccountFormValues {
  password: string;
}

interface UseDeleteAccountReturn {
  form: FormInstance<DeleteAccountFormValues>;
  isOpen: boolean;
  loading: boolean;
  errorMsg: string;
  openConfirm: () => void;
  closeConfirm: () => void;
  submitDelete: (values: DeleteAccountFormValues) => Promise<void>;
}

export default function useDeleteAccount(): UseDeleteAccountReturn {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { successNotification } = useNotification();
  const settingsErrorOf = useSettingsError();
  const removeAccount = useAccountStore((state) => state.removeAccount);
  const removeAccessToken = useTokenStore((state) => state.removeAccessToken);

  const [form] = Form.useForm<DeleteAccountFormValues>();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const closeConfirm = (): void => {
    if (loading) return;
    setIsOpen(false);
    setErrorMsg('');
    form.resetFields();
  };

  const submitDelete = async ({ password }: DeleteAccountFormValues): Promise<void> => {
    setLoading(true);
    setErrorMsg('');

    const [error] = await accountApi.deleteAccount({ password });
    setLoading(false);

    if (error) {
      setErrorMsg(settingsErrorOf(error, { 400: t('settings.password.wrongCurrent') }));
      return;
    }

    removeAccessToken();
    removeAccount();
    navigate('/login');
    successNotification(t('settings.delete.success'), t('settings.delete.successDetail'));
  };

  return { form, isOpen, loading, errorMsg, openConfirm: () => setIsOpen(true), closeConfirm, submitDelete };
}
