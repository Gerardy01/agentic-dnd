import { Form, Input, InputNumber, Select, Switch } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useItemForm from '@/hooks/workshop/item/useItemForm';
import useOptions from '@/hooks/workshop/useOptions';

// components
import DiceField from '@/components/workshop/fields/DiceField';
import StatBonusField from '@/components/workshop/fields/StatBonusField';
import WeaponPropertiesField from '@/components/workshop/item/WeaponPropertiesField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { GEAR_EQUIP_SLOTS, ITEM_RARITIES, ITEM_TYPES, PROSE_MAX_LENGTH } from '@/constants/workshopRules';

export default function ItemForm(): React.JSX.Element {
  const { isWeapon, isArmor, isGear, categories, handleTypeChange } = useItemForm();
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
      <Form.Item name="appearance" label={t('workshop.fields.appearance')}>
        <Input.TextArea maxLength={PROSE_MAX_LENGTH} showCount autoSize={{ minRows: 2, maxRows: 8 }} />
      </Form.Item>

      <div style={formStyles.grid}>
        <Form.Item name="type" label={t('workshop.fields.type')}>
          <Select options={toOptions(ITEM_TYPES)} onChange={handleTypeChange} />
        </Form.Item>
        <Form.Item name="category" label={t('workshop.fields.category')} rules={[{ required: true }]}>
          <Select showSearch={{ optionFilterProp: 'label' }} options={toOptions(categories)} />
        </Form.Item>
        <Form.Item name="rarity" label={t('workshop.fields.rarity')}>
          <Select options={toOptions(ITEM_RARITIES)} />
        </Form.Item>
        <Form.Item name="cost" label={t('workshop.fields.itemCost')} rules={[{ required: true }]}>
          <InputNumber min={0} style={styles.full} />
        </Form.Item>
        <Form.Item name="weight" label={t('workshop.fields.weight')} rules={[{ required: true }]}>
          <InputNumber min={0} style={styles.full} />
        </Form.Item>
        {isGear && (
          <Form.Item name="equipSlot" label={t('workshop.fields.equipSlot')}>
            <Select allowClear options={toOptions(GEAR_EQUIP_SLOTS)} />
          </Form.Item>
        )}
      </div>

      {isWeapon && (
        <div style={formStyles.block}>
          <Form.Item
            name={['weaponProperties', 'damage']}
            label={t('workshop.fields.damage')}
            rules={[{ required: true, message: t('global.fieldRequired') }]}
          >
            <DiceField />
          </Form.Item>
          <Form.Item name={['weaponProperties', 'properties']} label={t('workshop.fields.weaponProperties')}>
            <WeaponPropertiesField />
          </Form.Item>
        </div>
      )}

      {isArmor && (
        <div style={formStyles.block}>
          <div style={formStyles.grid}>
            <Form.Item name={['armorProperties', 'ac']} label={t('workshop.fields.ac')} rules={[{ required: true }]}>
              <InputNumber min={0} precision={0} style={styles.full} />
            </Form.Item>
            <Form.Item name={['armorProperties', 'strRequirements']} label={t('workshop.fields.strRequirement')}>
              <InputNumber min={0} precision={0} style={styles.full} />
            </Form.Item>
            <Form.Item
              name={['armorProperties', 'stealthDisadvantage']}
              label={t('workshop.fields.stealthDisadvantage')}
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </div>
        </div>
      )}

      <Form.Item name="flatBonus" label={t('workshop.fields.flatBonus')}>
        <StatBonusField />
      </Form.Item>
      <Form.Item name="overrideBonus" label={t('workshop.fields.overrideBonus')}>
        <StatBonusField />
      </Form.Item>
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  full: { width: '100%' },
};
