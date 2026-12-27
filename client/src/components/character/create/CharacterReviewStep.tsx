import { Button, Tag } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

// constants
import { ABILITY_KEYS, SKILL_ABILITIES, type AlignmentKey, type SkillName } from '@/constants/dndRules';
import { palette } from '@/constants/theme';
import { CreateCharacterStepEnum } from '@/hooks/character/useCreateCharacter';

// utils
import { abilityModifier, formatModifier } from '@/utils/characterRules';

// interfaces
import type { AbilityKey, AbilityScores } from '@/models/characterInterfaces';
import type { ClassDataReturn } from '@/models/classInterfaces';
import type { RaceDataReturn } from '@/models/raceInterfaces';
import type { SpellDataReturn } from '@/models/spellInterfaces';
import type {
  CreateCharacterStepType,
  PersonaField,
  PersonaValues,
} from '@/hooks/character/useCreateCharacter';

const PERSONA_FIELDS: PersonaField[] = ['appearance', 'personality', 'backstory', 'mannerism'];

interface Props {
  name: string;
  alignmentKey: AlignmentKey | null;
  selectedRace: RaceDataReturn | null;
  selectedClass: ClassDataReturn | null;
  baseStats: AbilityScores;
  finalStats: AbilityScores;
  bonusMajor: AbilityKey | null;
  bonusMinor: AbilityKey | null;
  skillProficiencies: string[];
  hasSpellcasting: boolean;
  chosenSpells: SpellDataReturn[];
  persona: PersonaValues;
  onEditStep: (step: CreateCharacterStepType) => void;
}

interface SectionProps {
  title: string;
  step: CreateCharacterStepType;
  onEditStep: (step: CreateCharacterStepType) => void;
  children: React.ReactNode;
}

function ReviewSection({ title, step, onEditStep, children }: SectionProps): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <section style={styles.section}>
      <div style={styles.sectionHeader}>
        <h3 style={styles.sectionTitle}>{title}</h3>
        <Button type="link" size="small" icon={<EditOutlined />} onClick={() => onEditStep(step)}>
          {t('createCharacter.review.edit')}
        </Button>
      </div>
      {children}
    </section>
  );
}

export default function CharacterReviewStep({
  name,
  alignmentKey,
  selectedRace,
  selectedClass,
  baseStats,
  finalStats,
  bonusMajor,
  bonusMinor,
  skillProficiencies,
  hasSpellcasting,
  chosenSpells,
  persona,
  onEditStep,
}: Props): React.JSX.Element {
  const { t } = useTranslation();

  const placeholder = t('createCharacter.summary.notChosen');

  return (
    <div>
      <ReviewSection
        title={t('createCharacter.steps.origin')}
        step={CreateCharacterStepEnum.ORIGIN}
        onEditStep={onEditStep}
      >
        <div style={styles.fields}>
          <div>
            <div style={styles.fieldLabel}>{t('createCharacter.origin.nameLabel')}</div>
            <div style={styles.fieldValue}>{name.trim() || placeholder}</div>
          </div>
          <div>
            <div style={styles.fieldLabel}>{t('createCharacter.origin.alignmentLabel')}</div>
            <div style={styles.fieldValue}>
              {alignmentKey ? t(`createCharacter.alignments.${alignmentKey}`) : placeholder}
            </div>
          </div>
          <div>
            <div style={styles.fieldLabel}>{t('createCharacter.origin.raceTitle')}</div>
            <div style={styles.fieldValue}>{selectedRace?.name ?? placeholder}</div>
          </div>
          <div>
            <div style={styles.fieldLabel}>{t('createCharacter.origin.classTitle')}</div>
            <div style={styles.fieldValue}>{selectedClass?.name ?? placeholder}</div>
          </div>
        </div>
      </ReviewSection>

      <ReviewSection
        title={t('createCharacter.steps.abilities')}
        step={CreateCharacterStepEnum.ABILITIES}
        onEditStep={onEditStep}
      >
        <div style={styles.abilities}>
          {ABILITY_KEYS.map((key) => {
            const bonus = finalStats[key] - baseStats[key];

            return (
              <div key={key} style={styles.ability}>
                <div style={styles.fieldLabel}>{t(`createCharacter.abilitiesShort.${key}`)}</div>
                <div style={styles.abilityValue}>{finalStats[key]}</div>
                <div style={styles.abilityModifier}>{formatModifier(abilityModifier(finalStats[key]))}</div>
                <div style={styles.abilityBreakdown}>
                  {bonus > 0
                    ? t('createCharacter.review.scoreWithBonus', { base: baseStats[key], bonus })
                    : t('createCharacter.review.scoreBase', { base: baseStats[key] })}
                </div>
              </div>
            );
          })}
        </div>
        <div style={styles.note}>
          {t('createCharacter.review.bonuses', {
            major: bonusMajor ? t(`createCharacter.abilities.${bonusMajor}`) : placeholder,
            minor: bonusMinor ? t(`createCharacter.abilities.${bonusMinor}`) : placeholder,
          })}
        </div>
      </ReviewSection>

      <ReviewSection
        title={t('createCharacter.steps.skills')}
        step={CreateCharacterStepEnum.SKILLS}
        onEditStep={onEditStep}
      >
        <div style={styles.tags}>
          {skillProficiencies.map((skillName) => (
            <Tag key={skillName} color="gold">
              {t(`createCharacter.skills.${skillName as SkillName}`)} ·{' '}
              {t(`createCharacter.abilitiesShort.${SKILL_ABILITIES[skillName as SkillName]}`)}
            </Tag>
          ))}
        </div>
      </ReviewSection>

      {hasSpellcasting && (
        <ReviewSection
          title={t('createCharacter.steps.spells')}
          step={CreateCharacterStepEnum.SPELLS}
          onEditStep={onEditStep}
        >
          {chosenSpells.length === 0 ? (
            <div style={styles.empty}>{t('createCharacter.review.noSpells')}</div>
          ) : (
            <div style={styles.tags}>
              {chosenSpells.map((spell) => (
                <Tag key={spell.id} color={spell.level === 0 ? 'blue' : 'purple'}>
                  {spell.name} ·{' '}
                  {spell.level === 0
                    ? t('createCharacter.review.cantrip')
                    : t('createCharacter.review.spellLevel', { level: spell.level })}
                </Tag>
              ))}
            </div>
          )}
        </ReviewSection>
      )}

      <ReviewSection
        title={t('createCharacter.steps.persona')}
        step={CreateCharacterStepEnum.PERSONA}
        onEditStep={onEditStep}
      >
        {PERSONA_FIELDS.map((field) => (
          <div key={field} style={styles.personaField}>
            <div style={styles.fieldLabel}>{t(`createCharacter.persona.${field}Label`)}</div>
            {persona[field].trim() ? (
              <p style={styles.personaText}>{persona[field].trim()}</p>
            ) : (
              <div style={styles.empty}>{t('createCharacter.review.notWritten')}</div>
            )}
          </div>
        ))}
      </ReviewSection>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  section: {
    padding: '18px 20px',
    borderRadius: '16px',
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    marginBottom: '16px',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '12px',
  },
  sectionTitle: {
    fontFamily: 'var(--font-display)',
    fontSize: '20px',
    color: palette.ink,
    margin: 0,
  },
  fields: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: '14px',
  },
  fieldLabel: {
    fontSize: '12px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  fieldValue: {
    fontWeight: 600,
    color: palette.ink,
    overflowWrap: 'anywhere',
  },
  abilities: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
    gap: '8px',
  },
  ability: {
    textAlign: 'center',
    background: palette.surfaceInset,
    borderRadius: '12px',
    padding: '10px 6px',
  },
  abilityValue: {
    fontSize: '22px',
    fontWeight: 700,
    color: palette.ink,
  },
  abilityModifier: {
    fontSize: '13px',
    color: palette.bronze,
  },
  abilityBreakdown: {
    fontSize: '11.5px',
    color: palette.inkSubtle,
    marginTop: '2px',
  },
  note: {
    marginTop: '10px',
    fontSize: '13.5px',
    color: palette.inkMuted,
  },
  tags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  personaField: {
    marginBottom: '12px',
  },
  personaText: {
    margin: '2px 0 0',
    color: palette.ink,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  empty: {
    color: palette.inkSubtle,
    fontStyle: 'italic',
  },
};
