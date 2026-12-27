import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';

// constants
import { ABILITY_KEYS, STARTING_CHARACTER_LEVEL } from '@/constants/dndRules';
import { palette } from '@/constants/theme';

// utils
import { abilityModifier, formatModifier } from '@/utils/characterRules';

// interfaces
import type { AbilityScores } from '@/models/characterInterfaces';
import type { ClassDataReturn, ClassFeature } from '@/models/classInterfaces';
import type { RaceDataReturn, RaceTrait } from '@/models/raceInterfaces';
import type { StartingResource } from '@/hooks/character/useCreateCharacter';

interface Props {
  name: string;
  selectedRace: RaceDataReturn | null;
  selectedClass: ClassDataReturn | null;
  finalStats: AbilityScores;
  maxHp: number | null;
  armorClass: number;
  raceTraits: RaceTrait[];
  classFeatures: ClassFeature[];
  startingResources: StartingResource[];
}

export default function CharacterSummaryPanel({
  name,
  selectedRace,
  selectedClass,
  finalStats,
  maxHp,
  armorClass,
  raceTraits,
  classFeatures,
  startingResources,
}: Props): React.JSX.Element {
  const { t } = useTranslation();

  const placeholder = t('createCharacter.summary.notChosen');

  return (
    <aside style={styles.panel}>
      <div style={styles.eyebrow}>{t('createCharacter.summary.title')}</div>
      <h2 style={styles.name}>{name.trim() || t('createCharacter.summary.unnamed')}</h2>
      <div style={styles.subline}>
        {t('createCharacter.summary.subline', {
          level: STARTING_CHARACTER_LEVEL,
          race: selectedRace?.name ?? placeholder,
          className: selectedClass?.name ?? placeholder,
        })}
      </div>

      <div style={styles.vitals}>
        <div style={styles.vital}>
          <div style={styles.vitalValue}>{maxHp ?? '—'}</div>
          <div style={styles.vitalLabel}>{t('createCharacter.summary.hp')}</div>
        </div>
        <div style={styles.vital}>
          <div style={styles.vitalValue}>{armorClass}</div>
          <div style={styles.vitalLabel}>{t('createCharacter.summary.ac')}</div>
        </div>
        <div style={styles.vital}>
          <div style={styles.vitalValue}>{selectedRace?.speed ?? '—'}</div>
          <div style={styles.vitalLabel}>{t('createCharacter.summary.speed')}</div>
        </div>
      </div>

      <div style={styles.stats}>
        {ABILITY_KEYS.map((key) => (
          <div key={key} style={styles.stat}>
            <div style={styles.statLabel}>{t(`createCharacter.abilitiesShort.${key}`)}</div>
            <div style={styles.statValue}>{finalStats[key]}</div>
            <div style={styles.statModifier}>{formatModifier(abilityModifier(finalStats[key]))}</div>
          </div>
        ))}
      </div>

      {selectedRace && selectedRace.languages.length > 0 && (
        <section style={styles.section}>
          <div style={styles.sectionTitle}>{t('createCharacter.summary.languages')}</div>
          <div style={styles.tags}>
            {selectedRace.languages.map((language) => (
              <Tag key={language}>{language}</Tag>
            ))}
          </div>
        </section>
      )}

      {(raceTraits.length > 0 || classFeatures.length > 0) && (
        <section style={styles.section}>
          <div style={styles.sectionTitle}>{t('createCharacter.summary.featTraits')}</div>
          {raceTraits.map((trait) => (
            <div key={`race-${trait.name}`} style={styles.entry}>
              <span style={styles.entryName}>{trait.name}</span>
              <Tag color="gold">{selectedRace?.name}</Tag>
            </div>
          ))}
          {classFeatures.map((feature) => (
            <div key={`class-${feature.name}`} style={styles.entry}>
              <span style={styles.entryName}>{feature.name}</span>
              <Tag color="red">{selectedClass?.name}</Tag>
            </div>
          ))}
        </section>
      )}

      {startingResources.length > 0 && (
        <section style={styles.section}>
          <div style={styles.sectionTitle}>{t('createCharacter.summary.resources')}</div>
          {startingResources.map((resource) => (
            <div key={resource.name} style={styles.entry}>
              <span style={styles.entryName}>{resource.name}</span>
              <span style={styles.resourceValue}>{resource.max}</span>
            </div>
          ))}
        </section>
      )}

      <p style={styles.footnote}>{t('createCharacter.summary.balanceNote')}</p>
    </aside>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  panel: {
    position: 'sticky',
    top: '24px',
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '20px',
    padding: '24px',
  },
  eyebrow: {
    color: palette.bronze,
    fontSize: '12.5px',
    letterSpacing: '1.5px',
    textTransform: 'uppercase',
  },
  name: {
    fontFamily: 'var(--font-display)',
    fontSize: '30px',
    color: palette.ink,
    margin: '4px 0 2px',
    overflowWrap: 'anywhere',
  },
  subline: {
    color: palette.inkMuted,
    marginBottom: '18px',
  },
  vitals: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '8px',
    marginBottom: '14px',
  },
  vital: {
    background: palette.surfaceInset,
    borderRadius: '12px',
    padding: '10px 6px',
    textAlign: 'center',
  },
  vitalValue: {
    fontSize: '22px',
    fontWeight: 700,
    color: palette.crimson,
  },
  vitalLabel: {
    fontSize: '12px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
    gap: '4px',
    marginBottom: '6px',
  },
  stat: {
    textAlign: 'center',
    border: `1px solid ${palette.border}`,
    borderRadius: '10px',
    padding: '6px 2px',
  },
  statLabel: {
    fontSize: '11px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
  },
  statValue: {
    fontWeight: 700,
    color: palette.ink,
  },
  statModifier: {
    fontSize: '12px',
    color: palette.bronze,
  },
  section: {
    marginTop: '16px',
  },
  sectionTitle: {
    fontWeight: 700,
    color: palette.inkMuted,
    marginBottom: '6px',
  },
  tags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px',
  },
  entry: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    padding: '4px 0',
    borderBottom: `1px dashed ${palette.border}`,
  },
  entryName: {
    color: palette.ink,
    fontSize: '14px',
  },
  resourceValue: {
    fontWeight: 700,
    color: palette.crimson,
  },
  footnote: {
    marginTop: '16px',
    marginBottom: 0,
    fontSize: '12.5px',
    color: palette.inkSubtle,
  },
};
