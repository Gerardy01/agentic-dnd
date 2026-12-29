import { Alert, Button, Form, Input, Modal } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useDeleteAccount from '@/hooks/settings/useDeleteAccount';

// components
import SettingsSection from '@/components/settings/SettingsSection';

export default function DeleteAccountSettings(): React.JSX.Element {
  const { form, isOpen, loading, errorMsg, openConfirm, closeConfirm, submitDelete } = useDeleteAccount();
  const { t } = useTranslation();

  return (
    <SettingsSection
      icon={<DeleteOutlined />}
      title={t('settings.delete.title')}
      description={t('settings.delete.description')}
    >
      <Button danger size="large" onClick={openConfirm}>
        {t('settings.delete.open')}
      </Button>

      <Modal
        open={isOpen}
        title={t('settings.delete.confirmTitle')}
        okText={t('settings.delete.confirm')}
        cancelText={t('settings.delete.cancel')}
        okButtonProps={{ danger: true, loading }}
        cancelButtonProps={{ disabled: loading }}
        onOk={() => form.submit()}
        onCancel={closeConfirm}
      >
        <Alert type="warning" showIcon title={t('settings.delete.warning')} style={styles.alert} />
        {errorMsg && <Alert type="error" showIcon title={errorMsg} style={styles.alert} />}
        <Form form={form} name="settingsDelete" layout="vertical" requiredMark={false} onFinish={submitDelete}>
          <Form.Item
            name="password"
            label={t('settings.delete.passwordLabel')}
            rules={[{ required: true, message: t('global.fieldRequired') }]}
          >
            <Input.Password size="large" autoComplete="current-password" />
          </Form.Item>
        </Form>
      </Modal>
    </SettingsSection>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  alert: { marginBottom: '16px' },
};
