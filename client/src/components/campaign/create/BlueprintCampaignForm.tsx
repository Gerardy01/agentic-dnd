import { Button, Form, Input, Select } from 'antd';
import { FireOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useBlueprintCampaignForm from '@/hooks/campaign/useBlueprintCampaignForm';

export default function BlueprintCampaignForm(): React.JSX.Element {
  const { form, options, loading, saving, handleFinish, handleOpenWorkshop } = useBlueprintCampaignForm();
  const { t } = useTranslation();

  return (
    <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark={false}>
      <Form.Item
        name="blueprintId"
        label={t('workshop.fromBlueprint.pick')}
        rules={[{ required: true }]}
        extra={
          <Button type="link" style={styles.link} onClick={handleOpenWorkshop}>
            {t('workshop.fromBlueprint.openWorkshop')}
          </Button>
        }
      >
        <Select loading={loading} options={options} notFoundContent={t('workshop.noBlueprints')} />
      </Form.Item>
      <Form.Item
        name="name"
        label={t('campaigns.nameLabel')}
        rules={[{ required: true, whitespace: true, message: t('campaigns.nameRequired') }]}
      >
        <Input maxLength={255} placeholder={t('campaigns.namePlaceholder')} />
      </Form.Item>
      <Button type="primary" size="large" block htmlType="submit" loading={saving} icon={<FireOutlined />}>
        {t('workshop.createCampaignSubmit')}
      </Button>
    </Form>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  link: { padding: 0 },
};
