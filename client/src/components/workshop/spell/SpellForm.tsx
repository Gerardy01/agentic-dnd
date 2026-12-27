import { Form, Input, InputNumber, Select, Switch } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useSpellForm from '@/hooks/workshop/spell/useSpellForm';
import useOptions from '@/hooks/workshop/useOptions';

// components
import DamageListField from '@/components/workshop/fields/DamageListField';
import DiceField from '@/components/workshop/fields/DiceField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { ABILITIES, CASTING_TIMES, SPELL_LEVELS, SPELL_SCHOOLS, SPELL_TARGETS, PROSE_MAX_LENGTH } from '@/constants/workshopRules';

export default function SpellForm(): React.JSX.Element {
  const {
    hasAttack,
    hasSave,
    heals,
    isReaction,
    handleAttackToggle,
    handleSaveToggle,
    handleHealToggle,
    handleCastingTimeChange,
  } = useSpellForm();
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  return (
    <>
      <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={100} />
      </Form.Item>
      <Form.Item
        name="description"
        label={t('workshop.fields.description')}
        rules={[{ required: true, whitespace: true }]}
      >
        <Input.TextArea maxLength={PROSE_MAX_LENGTH} showCount autoSize={{ minRows: 3, maxRows: 8 }} />
      </Form.Item>

      <div style={formStyles.grid}>
        <Form.Item name="level" label={t('workshop.fields.level')}>
          <Select
            options={SPELL_LEVELS.map((level) => ({
              value: level,
              label: level === 0 ? t('workshop.fields.cantrip') : t('workshop.fields.levelN', { level }),
            }))}
          />
        </Form.Item>
        <Form.Item name="school" label={t('workshop.fields.school')}>
          <Select options={toOptions(SPELL_SCHOOLS)} />
        </Form.Item>
        <Form.Item name="range" label={t('workshop.fields.range')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={50} />
        </Form.Item>
        <Form.Item name={['combat', 'castingTime']} label={t('workshop.fields.castingTime')}>
          <Select options={toOptions(CASTING_TIMES)} onChange={handleCastingTimeChange} />
        </Form.Item>
        <Form.Item name={['combat', 'target']} label={t('workshop.fields.target')}>
          <Select options={toOptions(SPELL_TARGETS)} />
        </Form.Item>
      </div>

      {isReaction && (
        <Form.Item name={['combat', 'reactionTrigger']} label={t('workshop.fields.reactionTrigger')}>
          <Input maxLength={200} />
        </Form.Item>
      )}

      <Form.Item name="hasAttack" label={t('workshop.fields.hasAttack')} valuePropName="checked">
        <Switch onChange={handleAttackToggle} />
      </Form.Item>
      {hasAttack && (
        <div style={formStyles.block}>
          <Form.Item
            name={['attackProperties', 'requiresRangedAttackRoll']}
            label={t('workshop.fields.rangedAttackRoll')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item name={['attackProperties', 'damages']} label={t('workshop.fields.damage')}>
            <DamageListField />
          </Form.Item>
        </div>
      )}

      <Form.Item name="hasSave" label={t('workshop.fields.hasSave')} valuePropName="checked">
        <Switch onChange={handleSaveToggle} />
      </Form.Item>
      {hasSave && (
        <div style={formStyles.block}>
          <div style={formStyles.grid}>
            <Form.Item name={['spellSaveProperties', 'savingThrowStat']} label={t('workshop.fields.saveAbility')}>
              <Select options={toOptions(ABILITIES)} />
            </Form.Item>
            <Form.Item
              name={['spellSaveProperties', 'onSuccessDamagePercentage']}
              label={t('workshop.fields.onSuccessPercent')}
              rules={[{ required: true }]}
            >
              <InputNumber min={0} max={100} precision={0} suffix="%" style={styles.full} />
            </Form.Item>
            <Form.Item
              name={['spellSaveProperties', 'onFailDamagePercentage']}
              label={t('workshop.fields.onFailPercent')}
              rules={[{ required: true }]}
            >
              <InputNumber min={0} max={100} precision={0} suffix="%" style={styles.full} />
            </Form.Item>
          </div>
          <Form.Item name={['spellSaveProperties', 'damages']} label={t('workshop.fields.damage')}>
            <DamageListField />
          </Form.Item>
        </div>
      )}

      <Form.Item name="heals" label={t('workshop.fields.heals')} valuePropName="checked">
        <Switch onChange={handleHealToggle} />
      </Form.Item>
      {heals && (
        <Form.Item
          name={['combat', 'healing']}
          label={t('workshop.fields.healing')}
          rules={[{ required: true, message: t('global.fieldRequired') }]}
        >
          <DiceField withType={false} />
        </Form.Item>
      )}
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  full: { width: '100%' },
};
