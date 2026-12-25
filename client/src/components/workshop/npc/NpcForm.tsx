import { Form, Input, InputNumber, Select, Switch } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useNpcForm from '@/hooks/workshop/npc/useNpcForm';

// components
import AbilityScoresField from '@/components/workshop/fields/AbilityScoresField';
import CreatureActionsField from '@/components/workshop/fields/CreatureActionsField';
import TilePickerField from '@/components/workshop/fields/TilePickerField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { ALIGNMENTS } from '@/constants/dndRules';

// interfaces
import type { RaceDataReturn } from '@/models/raceInterfaces';
import type { WorkshopPoi } from '@/models/workshopInterfaces';

interface Props {
  races: RaceDataReturn[];
  pois: WorkshopPoi[];
}

const TEXT_FIELDS = [
  { name: 'appearance', max: 500 },
  { name: 'personality', max: 500 },
  { name: 'backstory', max: 500 },
  { name: 'mannerism', max: 600 },
] as const;

export default function NpcForm({ races, pois }: Props): React.JSX.Element {
  const { canFight, mappedPoi, isUnmapped, handlePoiChange, handleFightToggle } = useNpcForm(pois);
  const { t } = useTranslation();

  return (
    <>
      <div style={formStyles.grid}>
        <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="raceId" label={t('workshop.fields.race')} rules={[{ required: true }]}>
          <Select
            options={races.map((race) => ({ value: race.id, label: race.name }))}
            notFoundContent={t('workshop.fields.noRaces')}
          />
        </Form.Item>
        <Form.Item name="alignment" label={t('workshop.fields.alignment')}>
          <Select
            options={ALIGNMENTS.map(({ key, value }) => ({ value, label: t(`createCharacter.alignments.${key}`) }))}
          />
        </Form.Item>
      </div>
      {TEXT_FIELDS.map(({ name, max }) => (
        <Form.Item key={name} name={name} label={t(`workshop.fields.${name}`)}>
          <Input.TextArea maxLength={max} showCount autoSize={{ minRows: 2, maxRows: 8 }} />
        </Form.Item>
      ))}

      <Form.Item name={['location', 'poiId']} label={t('workshop.fields.place')}>
        <Select
          allowClear
          showSearch={{ optionFilterProp: 'label' }}
          options={pois.map((poi) => ({ value: poi.id, label: poi.name }))}
          onChange={handlePoiChange}
        />
      </Form.Item>
      {isUnmapped && <p style={formStyles.hint}>{t('workshop.fields.placeWithoutMap')}</p>}
      {mappedPoi && (
        <Form.Item name={['location', 'position']}>
          <TilePickerField key={mappedPoi.id} map={mappedPoi.map} tileDisplay={mappedPoi.tileDisplay} />
        </Form.Item>
      )}

      <Form.Item name="canFight" label={t('workshop.fields.canFight')} valuePropName="checked">
        <Switch onChange={handleFightToggle} />
      </Form.Item>
      {canFight && (
        <>
          <div style={formStyles.grid}>
            {(
              [
                { name: 'ac', label: 'ac', min: 1, max: 30 },
                { name: 'maxHp', label: 'maxHp', min: 1, max: 9999 },
                { name: 'speed', label: 'speed', min: 0, max: 999 },
                { name: 'crEquivalent', label: 'cr', min: 0, max: 30 },
              ] as const
            ).map(({ name, label, min, max }) => (
              <Form.Item
                key={name}
                name={['combatProfile', name]}
                label={t(`workshop.fields.${label}`)}
                rules={[{ required: true }]}
              >
                <InputNumber min={min} max={max} style={styles.full} />
              </Form.Item>
            ))}
          </div>
          <AbilityScoresField name={['combatProfile', 'stat']} />
          <CreatureActionsField name={['combatProfile', 'actions']} requireAttack />
        </>
      )}
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  full: { width: '100%' },
};
