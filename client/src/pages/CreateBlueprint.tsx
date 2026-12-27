import { Button, Form } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useCreateBlueprint from '@/hooks/workshop/useCreateBlueprint';

// components
import BlueprintFields from '@/components/workshop/blueprint/BlueprintFields';

// constants
import { palette } from '@/constants/theme';

export default function CreateBlueprint(): React.JSX.Element {
  const { form, initialValues, saving, handleFinish, handleValuesChange, handleBack } = useCreateBlueprint();
  const { t } = useTranslation();

  return (
    <div style={styles.page}>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={handleBack} style={styles.back}>
        {t('workshop.backToWorkshop')}
      </Button>
      <h1 style={styles.title}>{t('workshop.newBlueprint')}</h1>
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={handleFinish}
        onValuesChange={handleValuesChange}
      >
        <BlueprintFields />
        <Button type="primary" size="large" htmlType="submit" loading={saving}>
          {t('workshop.createBlueprint')}
        </Button>
      </Form>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  page: { maxWidth: '760px' },
  back: { color: palette.inkMuted, padding: '0 8px', marginLeft: '-8px', marginBottom: '16px' },
  title: { fontFamily: 'var(--font-display)', fontSize: '44px', color: palette.ink, marginBottom: '24px' },
};
