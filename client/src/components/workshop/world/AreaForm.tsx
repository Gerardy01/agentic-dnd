import { Form, Input, Select } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import LoreField from '@/components/workshop/fields/LoreField';
import TextFields from '@/components/workshop/world/TextFields';
import { formStyles } from '@/components/workshop/shared/formStyles';

// interfaces
import type { FactionDataReturn } from '@/models/factionInterfaces';
import type { WorkshopArea } from '@/models/workshopInterfaces';

interface Props {
  parentChoices: WorkshopArea[];
  factions: FactionDataReturn[];
}

export default function AreaForm({ parentChoices, factions }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      <div style={formStyles.grid}>
        <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item
          name="levelType"
          label={t('workshop.fields.levelType')}
          rules={[{ required: true, whitespace: true }]}
        >
          <Input maxLength={50} placeholder={t('workshop.fields.levelTypeHint')} />
        </Form.Item>
        <Form.Item name="parentAreaId" label={t('workshop.fields.parentArea')}>
          <Select
            allowClear
            placeholder={t('workshop.fields.topLevel')}
            options={parentChoices.map((area) => ({ value: area.id, label: area.name }))}
          />
        </Form.Item>
        <Form.Item name="factionIds" label={t('workshop.fields.factions')}>
          <Select mode="multiple" options={factions.map((faction) => ({ value: faction.id, label: faction.name }))} />
        </Form.Item>
      </div>
      <TextFields locationMax={800} />
      <LoreField />
    </>
  );
}
