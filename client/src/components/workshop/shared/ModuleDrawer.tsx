import { Button, Drawer, Form, Space } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useModuleDrawer from '@/hooks/workshop/useModuleDrawer';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';

interface Props<V> {
  title: string;
  initialValues: V;
  guard: UnsavedGuard;
  onSave: (values: V) => Promise<ErrorResponse | null>;
  onClose: () => void;
  children: React.ReactNode;
}

export default function ModuleDrawer<V extends object>({
  title,
  initialValues,
  guard,
  onSave,
  onClose,
  children,
}: Props<V>): React.JSX.Element {
  const { form, saving, handleFinish, handleValuesChange, handleRequestClose } = useModuleDrawer(
    guard,
    onSave,
    onClose
  );

  const { t } = useTranslation();

  return (
    <Drawer
      open
      size="min(760px, 100vw)"
      title={title}
      onClose={handleRequestClose}
      footer={
        <Space style={styles.footer}>
          <Button onClick={handleRequestClose}>{t('global.cancel')}</Button>
          <Button type="primary" loading={saving} onClick={form.submit}>
            {t('workshop.save')}
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={handleFinish}
        onValuesChange={handleValuesChange}
        scrollToFirstError
      >
        {children}
      </Form>
    </Drawer>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  footer: {
    width: '100%',
    justifyContent: 'flex-end',
  },
};
