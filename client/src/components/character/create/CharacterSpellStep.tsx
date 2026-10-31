import { Alert, Empty, Tag } from 'antd';
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { SpellcastingSummary } from '@/hooks/character/useCreateCharacter';
import type { SpellDataReturn } from '@/models/spellInterfaces';

interface Props {
  spellcasting: SpellcastingSummary;
  spellIds: number[];
  onToggleSpell: (spell: SpellDataReturn) => void;
}

interface SpellGroupProps {
  title: string;
  spells: SpellDataReturn[];
  required: number;
  spellIds: number[];
  emptyText: string;
  onToggleSpell: (spell: SpellDataReturn) => void;
}

function SpellGroup({ title, spells, required, spellIds, emptyText, onToggleSpell }: SpellGroupProps): React.JSX.Element {
  const { t } = useTranslation();

  const chosenCount = spells.filter((spell) => spellIds.includes(spell.id)).length;

  return (
    <section style={styles.group}>
      <div style={styles.groupHeader}>
        <h3 style={styles.groupTitle}>{title}</h3>
        <span style={styles.groupCount}>
          {t('createCharacter.spellsStep.chosen', { chosen: chosenCount, count: required })}
        </span>
      </div>

      {spells.length === 0 || required === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
      ) : (
        <div className="choice-grid">
          {spells.map((spell) => {
            const isChosen = spellIds.includes(spell.id);

            return (
              <button
                key={spell.id}
                type="button"
                className={`choice-card${isChosen ? ' is-selected' : ''}`}
                disabled={!isChosen && chosenCount >= required}
                onClick={() => onToggleSpell(spell)}
              >
                <div style={styles.spellName}>{spell.name}</div>
                <div style={styles.spellTags}>
                  {spell.school && <Tag>{spell.school}</Tag>}
                  {spell.range && <Tag>{spell.range}</Tag>}
                </div>
                {spell.description && <p style={styles.spellDescription}>{spell.description}</p>}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function CharacterSpellStep({ spellcasting, spellIds, onToggleSpell }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div>
      <Alert
        type="info"
        showIcon
        style={styles.alert}
        message={t('createCharacter.spellsStep.summary', {
          ability: t(`createCharacter.abilities.${spellcasting.ability}`),
          slots: spellcasting.slotCount,
        })}
        description={
          spellcasting.isPrepared
            ? t('createCharacter.spellsStep.preparedHint')
            : t('createCharacter.spellsStep.knownHint')
        }
      />

      <SpellGroup
        title={t('createCharacter.spellsStep.cantrips')}
        spells={spellcasting.availableCantrips}
        required={spellcasting.requiredCantrips}
        spellIds={spellIds}
        emptyText={t('createCharacter.spellsStep.noCantrips')}
        onToggleSpell={onToggleSpell}
      />

      <SpellGroup
        title={
          spellcasting.isPrepared
            ? t('createCharacter.spellsStep.preparedSpells')
            : t('createCharacter.spellsStep.knownSpells')
        }
        spells={spellcasting.availableLeveledSpells}
        required={spellcasting.requiredLeveledSpells}
        spellIds={spellIds}
        emptyText={
          spellcasting.slotCount === 0
            ? t('createCharacter.spellsStep.noSlotsYet')
            : t('createCharacter.spellsStep.noLeveledSpells')
        }
        onToggleSpell={onToggleSpell}
      />
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  alert: {
    borderRadius: '12px',
    marginBottom: '20px',
  },
  group: {
    marginBottom: '24px',
  },
  groupHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: '12px',
  },
  groupTitle: {
    fontFamily: 'var(--font-heading)',
    fontSize: '22px',
    color: palette.ink,
    margin: 0,
  },
  groupCount: {
    fontWeight: 700,
    color: palette.crimson,
  },
  spellName: {
    fontFamily: 'var(--font-heading)',
    fontSize: '18px',
    fontWeight: 700,
    marginBottom: '4px',
  },
  spellTags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px',
    marginBottom: '6px',
  },
  spellDescription: {
    color: palette.inkMuted,
    fontSize: '14px',
    margin: 0,
    display: '-webkit-box',
    WebkitLineClamp: 3,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
};
