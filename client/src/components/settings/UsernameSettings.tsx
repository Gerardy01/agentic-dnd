import { Button, Form, Input } from 'antd';
import { UserOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useUsernameSettings from '@/hooks/settings/useUsernameSettings';

// components
import SettingsSection from '@/components/settings/SettingsSection';

export default function UsernameSettings(): React.JSX.Element {
  const { form, username, loading, isUnchanged, errorMsg, submitUsername } = useUsernameSettings();
  const { t } = useTranslation();

  return (
    <SettingsSection
      icon={<UserOutlined />}
      title={t('settings.username.title')}
      description={t('settings.username.description')}
      errorMsg={errorMsg}
    >
      <Form
        form={form}
        name="settingsUsername"
        layout="vertical"
        requiredMark={false}
        initialValues={{ username }}
        onFinish={submitUsername}
      >
        <Form.Item
          name="username"
          label={t('auth.usernameLabel')}
          rules={[
            { required: true, whitespace: true, message: t('initModal.nameRequired') },
            { min: 3, transform: (value?: string) => value?.trim(), message: t('initModal.nameMin') },
            { max: 50, message: t('initModal.nameMax') },
          ]}
        >
          <Input size="large" maxLength={50} autoComplete="username" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" loading={loading} disabled={isUnchanged}>
          {t('settings.save')}
        </Button>
      </Form>
    </SettingsSection>
  );
}
