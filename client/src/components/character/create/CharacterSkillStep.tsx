import { useTranslation } from 'react-i18next';

// constants
import {
  SKILL_ABILITIES,
  SKILL_NAMES,
  STARTING_PROFICIENCY_BONUS,
  STARTING_SKILL_PROFICIENCY_COUNT,
} from '@/constants/dndRules';
import { palette } from '@/constants/theme';

// utils
import { abilityModifier, formatModifier } from '@/utils/characterRules';

// interfaces
import type { AbilityScores } from '@/models/characterInterfaces';

interface Props {
  finalStats: AbilityScores;
  skillProficiencies: string[];
  onToggleSkill: (skillName: string) => void;
}

export default function CharacterSkillStep({ finalStats, skillProficiencies, onToggleSkill }: Props): React.JSX.Element {
  const { t } = useTranslation();

  const isFull = skillProficiencies.length >= STARTING_SKILL_PROFICIENCY_COUNT;

  return (
    <div>
      <div style={styles.budget}>
        <span>
          {t('createCharacter.skillsStep.hint', {
            count: STARTING_SKILL_PROFICIENCY_COUNT,
            bonus: STARTING_PROFICIENCY_BONUS,
          })}
        </span>
        <span style={styles.budgetValue}>
          {t('createCharacter.skillsStep.chosen', {
            chosen: skillProficiencies.length,
            count: STARTING_SKILL_PROFICIENCY_COUNT,
          })}
        </span>
      </div>

      <div className="choice-grid">
        {SKILL_NAMES.map((skillName) => {
          const ability = SKILL_ABILITIES[skillName];
          const isProficient = skillProficiencies.includes(skillName);
          const bonus = abilityModifier(finalStats[ability]) + (isProficient ? STARTING_PROFICIENCY_BONUS : 0);

          return (
            <button
              key={skillName}
              type="button"
              className={`choice-card${isProficient ? ' is-selected' : ''}`}
              disabled={!isProficient && isFull}
              onClick={() => onToggleSkill(skillName)}
              style={styles.skillCard}
            >
              <span>
                <span style={styles.skillName}>{t(`createCharacter.skills.${skillName}`)}</span>
                <span style={styles.skillAbility}>{t(`createCharacter.abilitiesShort.${ability}`)}</span>
              </span>
              <span style={styles.skillBonus}>{formatModifier(bonus)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  budget: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '8px',
    padding: '14px 18px',
    borderRadius: '14px',
    background: palette.surfaceInset,
    border: `1px solid ${palette.border}`,
    color: palette.inkMuted,
    marginBottom: '18px',
  },
  budgetValue: {
    fontWeight: 700,
    color: palette.crimson,
  },
  skillCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
  },
  skillName: {
    fontWeight: 600,
    marginRight: '8px',
  },
  skillAbility: {
    color: palette.inkSubtle,
    fontSize: '12.5px',
    textTransform: 'uppercase',
  },
  skillBonus: {
    fontWeight: 700,
    color: palette.bronze,
  },
};
