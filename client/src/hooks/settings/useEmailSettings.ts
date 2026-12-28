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

// utils
import { EmailChangeStepEnum, type EmailChangeStepType } from '@/utils/enums';

interface EmailFormValues {
  newEmail: string;
}

interface CodeFormValues {
  code: string;
}

interface UseEmailSettingsReturn {
  emailForm: FormInstance<EmailFormValues>;
  codeForm: FormInstance<CodeFormValues>;
  email: string;
  step: EmailChangeStepType;
  codeSentTo: string;
  loading: boolean;
  resending: boolean;
  errorMsg: string;
  submitNewEmail: (values: EmailFormValues) => Promise<void>;
  submitCode: (values: CodeFormValues) => Promise<void>;
  handleResend: () => Promise<void>;
  handleCancel: () => void;
}

export default function useEmailSettings(): UseEmailSettingsReturn {
  const { t } = useTranslation();
  const { successNotification } = useNotification();
  const settingsErrorOf = useSettingsError();

  const email = useAccountStore((state) => state.email);
  const setEmail = useAccountStore((state) => state.setEmail);
  const setAccessToken = useTokenStore((state) => state.setAccessToken);

  const [emailForm] = Form.useForm<EmailFormValues>();
  const [codeForm] = Form.useForm<CodeFormValues>();
  const [step, setStep] = useState<EmailChangeStepType>(EmailChangeStepEnum.REQUEST);
  const [newEmail, setNewEmail] = useState<string>('');
  const [emailChangeToken, setEmailChangeToken] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [resending, setResending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const codeErrors = {
    400: t('settings.email.expired'),
    409: t('settings.email.taken'),
    422: t('auth.invalidOtp'),
  };

  const reset = (): void => {
    setStep(EmailChangeStepEnum.REQUEST);
    setNewEmail('');
    setEmailChangeToken('');
    setErrorMsg('');
    emailForm.resetFields();
    codeForm.resetFields();
  };

  const submitNewEmail = async (values: EmailFormValues): Promise<void> => {
    const address = values.newEmail.trim().toLowerCase();
    setLoading(true);
    setErrorMsg('');

    const [error, data] = await accountApi.requestEmailChange({ newEmail: address });
    setLoading(false);

    if (error) {
      setErrorMsg(
        settingsErrorOf(error, {
          400: t('global.invalidEmail'),
          409: t('settings.email.taken'),
          422: t('settings.email.same'),
        })
      );
      return;
    }

    setNewEmail(address);
    setEmailChangeToken(data.emailChangeToken);
    setStep(EmailChangeStepEnum.CURRENT);
  };

  const verifyCurrentEmail = async (code: number): Promise<void> => {
    const [error, data] = await accountApi.verifyCurrentEmail({ code, emailChangeToken });
    if (error) {
      setErrorMsg(settingsErrorOf(error, codeErrors));
      return;
    }

    setEmailChangeToken(data.emailChangeToken);
    setStep(EmailChangeStepEnum.NEW);
    codeForm.resetFields();
  };

  const confirmEmailChange = async (code: number): Promise<void> => {
    const [error, data] = await accountApi.confirmEmailChange({ code, emailChangeToken });
    if (error) {
      setErrorMsg(settingsErrorOf(error, codeErrors));
      return;
    }

    setEmail(data.account.email);
    setAccessToken(data.accessToken);
    reset();
    successNotification(t('settings.email.success'), data.account.email);
  };

  const submitCode = async (values: CodeFormValues): Promise<void> => {
    const code = Number(values.code);
    setLoading(true);
    setErrorMsg('');

    if (step === EmailChangeStepEnum.CURRENT) await verifyCurrentEmail(code);
    else await confirmEmailChange(code);
    setLoading(false);
  };

  const handleResend = async (): Promise<void> => {
    setResending(true);
    setErrorMsg('');

    const [error] = await accountApi.resendEmailChangeCode({ emailChangeToken });
    setResending(false);

    if (error) {
      setErrorMsg(settingsErrorOf(error, codeErrors));
      return;
    }

    codeForm.resetFields();
    successNotification(t('settings.email.resent'));
  };

  return {
    emailForm,
    codeForm,
    email,
    step,
    codeSentTo: step === EmailChangeStepEnum.NEW ? newEmail : email,
    loading,
    resending,
    errorMsg,
    submitNewEmail,
    submitCode,
    handleResend,
    handleCancel: reset,
  };
}
