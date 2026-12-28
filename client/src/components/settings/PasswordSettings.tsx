import { Button, Form, Input } from 'antd';
import { LockOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import usePasswordSettings from '@/hooks/settings/usePasswordSettings';

// components
import SettingsSection from '@/components/settings/SettingsSection';

export default function PasswordSettings(): React.JSX.Element {
  const { form, loading, errorMsg, submitPassword } = usePasswordSettings();
  const { t } = useTranslation();

  return (
    <SettingsSection
      icon={<LockOutlined />}
      title={t('settings.password.title')}
      description={t('settings.password.description')}
      errorMsg={errorMsg}
    >
      <Form
        form={form}
        name="settingsPassword"
        layout="vertical"
        requiredMark={false}
        onFinish={submitPassword}
      >
        <Form.Item
          name="currentPassword"
          label={t('settings.password.currentLabel')}
          rules={[{ required: true, message: t('global.fieldRequired') }]}
        >
          <Input.Password size="large" autoComplete="current-password" />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label={t('settings.password.newLabel')}
          extra={t('settings.password.hint')}
          dependencies={['currentPassword']}
          validateFirst
          rules={[
            { required: true, message: t('global.fieldRequired') },
            { min: 8, message: t('global.passwordMin') },
            // The same rule as the server's validatePassword
            { pattern: /^(?=.*[A-Za-z])(?=.*\d)/, message: t('settings.password.format') },
            ({ getFieldValue }) => ({
              validator: (_, value?: string) =>
                value && value === getFieldValue('currentPassword')
                  ? Promise.reject(new Error(t('settings.password.same')))
                  : Promise.resolve(),
            }),
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label={t('settings.password.confirmLabel')}
          dependencies={['newPassword']}
          rules={[
            { required: true, message: t('global.fieldRequired') },
            ({ getFieldValue }) => ({
              validator: (_, value?: string) =>
                !value || value === getFieldValue('newPassword')
                  ? Promise.resolve()
                  : Promise.reject(new Error(t('auth.passwordMismatch'))),
            }),
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" loading={loading}>
          {t('settings.password.submit')}
        </Button>
      </Form>
    </SettingsSection>
  );
}
