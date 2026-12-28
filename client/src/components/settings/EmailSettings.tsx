import { Button, Form, Input } from 'antd';
import { MailOutlined, ReloadOutlined } from '@ant-design/icons';

// hooks
import { Trans, useTranslation } from 'react-i18next';
import useEmailSettings from '@/hooks/settings/useEmailSettings';

// components
import StepProgress from '@/components/global/StepProgress';
import SettingsSection from '@/components/settings/SettingsSection';

// constants
import { palette } from '@/constants/theme';

// utils
import { EmailChangeStepEnum, type EmailChangeStepType } from '@/utils/enums';

const STEPS: EmailChangeStepType[] = [EmailChangeStepEnum.REQUEST, EmailChangeStepEnum.CURRENT, EmailChangeStepEnum.NEW];

export default function EmailSettings(): React.JSX.Element {
  const {
    emailForm,
    codeForm,
    email,
    step,
    codeSentTo,
    loading,
    resending,
    errorMsg,
    submitNewEmail,
    submitCode,
    handleResend,
    handleCancel,
  } = useEmailSettings();
  const { t } = useTranslation();

  return (
    <SettingsSection
      icon={<MailOutlined />}
      title={t('settings.email.title')}
      description={t('settings.email.description')}
      errorMsg={errorMsg}
    >
      {step === EmailChangeStepEnum.REQUEST ? (
        <Form
          form={emailForm}
          name="settingsEmail"
          layout="vertical"
          requiredMark={false}
          onFinish={submitNewEmail}
        >
          <p style={styles.current}>
            {t('settings.email.current')}: <strong style={styles.address}>{email}</strong>
          </p>
          <Form.Item
            name="newEmail"
            label={t('settings.email.newLabel')}
            rules={[
              { required: true, message: t('global.fieldRequired') },
              { type: 'email', transform: (value?: string) => value?.trim(), message: t('global.invalidEmail') },
              {
                validator: (_, value?: string) =>
                  value?.trim().toLowerCase() === email
                    ? Promise.reject(new Error(t('settings.email.same')))
                    : Promise.resolve(),
              },
            ]}
          >
            <Input size="large" maxLength={255} autoComplete="email" placeholder={t('auth.emailPlaceholder')} />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" loading={loading}>
            {t('settings.email.sendCode')}
          </Button>
        </Form>
      ) : (
        <>
          <StepProgress
            current={STEPS.indexOf(step)}
            style={styles.steps}
            steps={[
              { key: EmailChangeStepEnum.REQUEST, title: t('settings.email.stepRequest') },
              { key: EmailChangeStepEnum.CURRENT, title: t('settings.email.stepCurrent') },
              { key: EmailChangeStepEnum.NEW, title: t('settings.email.stepNew') },
            ]}
          />
          <p style={styles.current}>
            <Trans
              i18nKey="settings.email.sentTo"
              values={{ email: codeSentTo }}
              // React escapes the address already
              tOptions={{ interpolation: { escapeValue: false } }}
              components={{ 1: <strong style={styles.address} /> }}
            />
          </p>
          <Form
            form={codeForm}
            name="settingsEmailCode"
            layout="vertical"
            requiredMark={false}
            onFinish={submitCode}
          >
            <Form.Item
              name="code"
              label={t('settings.email.codeLabel')}
              rules={[{ required: true, pattern: /^\d{6}$/, message: t('settings.email.codeFormat') }]}
            >
              <Input
                // A new field for each step, so it takes the focus again
                key={step}
                autoFocus
                size="large"
                maxLength={6}
                inputMode="numeric"
                autoComplete="one-time-code"
                style={styles.code}
              />
            </Form.Item>
            <div style={styles.actions}>
              <Button type="primary" htmlType="submit" size="large" loading={loading}>
                {t(step === EmailChangeStepEnum.CURRENT ? 'settings.email.verify' : 'settings.email.finish')}
              </Button>
              <Button size="large" onClick={handleCancel} disabled={loading}>
                {t('global.cancel')}
              </Button>
              <Button
                type="link"
                icon={<ReloadOutlined />}
                loading={resending}
                onClick={handleResend}
                style={styles.resend}
              >
                {t('settings.email.resend')}
              </Button>
            </div>
          </Form>
        </>
      )}
    </SettingsSection>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  current: { color: palette.inkMuted, marginBottom: '16px' },
  address: { color: palette.ink, overflowWrap: 'anywhere' },
  steps: { marginBottom: '20px' },
  code: { maxWidth: '220px', letterSpacing: '6px', fontWeight: 600 },
  resend: { color: palette.bronze },
  actions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' },
};
