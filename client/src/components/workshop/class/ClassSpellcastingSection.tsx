import { Form, Select, Switch } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useSpellcastingSection from '@/hooks/workshop/class/useSpellcastingSection';
import useOptions from '@/hooks/workshop/useOptions';

// components
import LevelProgressionField from '@/components/workshop/fields/LevelProgressionField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import {
  ABILITIES,
  PREPARATION_TYPES,
  PREPARED_LEVEL_BONUSES,
  SPELLCASTING_TYPES,
} from '@/constants/workshopRules';

export default function ClassSpellcastingSection(): React.JSX.Element {
  const { canCast, isPrepared, spellsKnownRules, handleCastToggle, handlePreparationChange } =
    useSpellcastingSection();
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  return (
    <>
      <Form.Item name="canCast" label={t('workshop.fields.canCast')} valuePropName="checked">
        <Switch onChange={handleCastToggle} />
      </Form.Item>
      {canCast && (
        <>
          <div style={formStyles.grid}>
            <Form.Item
              name={['spellcastingProperties', 'spellcastingAbility']}
              label={t('workshop.fields.spellcastingAbility')}
            >
              <Select options={toOptions(ABILITIES)} />
            </Form.Item>
            <Form.Item
              name={['spellcastingProperties', 'spellcastingType']}
              label={t('workshop.fields.spellcastingType')}
            >
              <Select options={toOptions(SPELLCASTING_TYPES)} />
            </Form.Item>
            <Form.Item name={['spellcastingProperties', 'preparationType']} label={t('workshop.fields.preparationType')}>
              <Select options={toOptions(PREPARATION_TYPES)} onChange={handlePreparationChange} />
            </Form.Item>
            {isPrepared && (
              <Form.Item
                name={['spellcastingProperties', 'preparedLevelBonus']}
                label={t('workshop.fields.preparedLevelBonus')}
              >
                <Select options={PREPARED_LEVEL_BONUSES.map((value) => ({ value, label: `${value}%` }))} />
              </Form.Item>
            )}
          </div>
          <Form.Item name={['spellcastingProperties', 'maxCantripKnown']} label={t('workshop.fields.maxCantripKnown')}>
            <LevelProgressionField />
          </Form.Item>
          {!isPrepared && (
            <Form.Item
              name={['spellcastingProperties', 'maxSpellKnown']}
              label={t('workshop.fields.maxSpellKnown')}
              rules={spellsKnownRules}
            >
              <LevelProgressionField />
            </Form.Item>
          )}
        </>
      )}
    </>
  );
}
