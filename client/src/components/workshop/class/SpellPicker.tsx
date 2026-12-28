import { Input, Select, Table } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useSpellPicker from '@/hooks/workshop/class/useSpellPicker';
import useOptions from '@/hooks/workshop/useOptions';

// components
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { SPELL_LEVELS, SPELL_SCHOOLS } from '@/constants/workshopRules';

// interfaces
import type { WorkshopSpell } from '@/models/workshopInterfaces';

interface Props {
  value?: number[];
  onChange?: (value: number[]) => void;
  spells: WorkshopSpell[];
}

export default function SpellPicker({ value = [], onChange, spells }: Props): React.JSX.Element {
  const { search, level, school, filtered, setSearch, setLevel, setSchool } = useSpellPicker(spells);
  const { toOptions, labelOf } = useOptions();
  const { t } = useTranslation();

  const levelLabel = (spellLevel: number): string =>
    spellLevel === 0 ? t('workshop.fields.cantrip') : t('workshop.fields.levelN', { level: spellLevel });

  return (
    <div style={formStyles.stack}>
      <div style={formStyles.line}>
        <Input.Search
          allowClear
          value={search}
          placeholder={t('workshop.fields.searchSpells')}
          onChange={(event) => setSearch(event.target.value)}
          style={styles.search}
        />
        <Select
          allowClear
          value={level}
          placeholder={t('workshop.fields.level')}
          style={styles.filter}
          options={SPELL_LEVELS.map((spellLevel) => ({ value: spellLevel, label: levelLabel(spellLevel) }))}
          onChange={(next) => setLevel(next ?? null)}
        />
        <Select
          allowClear
          value={school}
          placeholder={t('workshop.fields.school')}
          style={styles.filter}
          options={toOptions(SPELL_SCHOOLS)}
          onChange={(next) => setSchool(next ?? null)}
        />
      </div>
      <span style={formStyles.hint}>{t('workshop.fields.spellsChosen', { value: value.length })}</span>
      <Table<WorkshopSpell>
        size="small"
        rowKey="id"
        dataSource={filtered}
        pagination={{ pageSize: 12, hideOnSinglePage: true, showSizeChanger: false }}
        rowSelection={{
          selectedRowKeys: value,
          preserveSelectedRowKeys: true,
          onChange: (keys) => onChange?.(keys as number[]),
        }}
        columns={[
          { title: t('workshop.fields.name'), dataIndex: 'name' },
          { title: t('workshop.fields.level'), dataIndex: 'level', render: levelLabel },
          { title: t('workshop.fields.school'), dataIndex: 'school', render: (name: string) => labelOf(name) },
        ]}
      />
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  search: { flex: '1 1 260px', maxWidth: 400 },
  filter: { flex: '0 1 170px', minWidth: 130 },
};
