import { Form, Input, Select } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useOptions from '@/hooks/workshop/useOptions';

// components
import LoreField from '@/components/workshop/fields/LoreField';
import TextFields from '@/components/workshop/world/TextFields';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { POI_TYPES } from '@/constants/workshopRules';

// interfaces
import type { WorkshopArea } from '@/models/workshopInterfaces';

interface Props {
  areas: WorkshopArea[];
  hasType: boolean;
}

export default function PoiForm({ areas, hasType }: Props): React.JSX.Element {
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  return (
    <>
      <div style={formStyles.grid}>
        <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={255} />
        </Form.Item>
        {hasType && (
          <Form.Item name="type" label={t('workshop.fields.type')} rules={[{ required: true }]}>
            <Select showSearch={{ optionFilterProp: 'label' }} options={toOptions(POI_TYPES)} />
          </Form.Item>
        )}
        <Form.Item name="areaId" label={t('workshop.fields.area')}>
          <Select options={areas.map((area) => ({ value: area.id, label: area.name }))} />
        </Form.Item>
      </div>
      <TextFields />
      <LoreField />
    </>
  );
}
