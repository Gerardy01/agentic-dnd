import { Button, Select } from 'antd';
import { MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

// constants
import {
  ABILITY_BONUS_MAJOR,
  ABILITY_BONUS_MINOR,
  ABILITY_KEYS,
  POINT_BUY_BUDGET,
  POINT_BUY_COSTS,
} from '@/constants/dndRules';
import { palette } from '@/constants/theme';

// utils
import { abilityModifier, formatModifier } from '@/utils/characterRules';

// interfaces
import type { AbilityKey, AbilityScores } from '@/models/characterInterfaces';

interface Props {
  baseStats: AbilityScores;
  finalStats: AbilityScores;
  pointsRemaining: number;
  bonusMajor: AbilityKey | null;
  bonusMinor: AbilityKey | null;
  canIncreaseStat: (key: AbilityKey) => boolean;
  canDecreaseStat: (key: AbilityKey) => boolean;
  onIncreaseStat: (key: AbilityKey) => void;
  onDecreaseStat: (key: AbilityKey) => void;
  onChangeBonusMajor: (key: AbilityKey) => void;
  onChangeBonusMinor: (key: AbilityKey) => void;
}

export default function CharacterAbilityStep({
  baseStats,
  finalStats,
  pointsRemaining,
  bonusMajor,
  bonusMinor,
  canIncreaseStat,
  canDecreaseStat,
  onIncreaseStat,
  onDecreaseStat,
  onChangeBonusMajor,
  onChangeBonusMinor,
}: Props): React.JSX.Element {
  const { t } = useTranslation();

  const abilityOptions = ABILITY_KEYS.map((key) => ({ value: key, label: t(`createCharacter.abilities.${key}`) }));

  return (
    <div>
      <div style={styles.budget}>
        <span>{t('createCharacter.abilitiesStep.pointBuyHint', { budget: POINT_BUY_BUDGET })}</span>
        <span style={styles.budgetValue}>
          {t('createCharacter.abilitiesStep.pointsRemaining', { points: pointsRemaining })}
        </span>
      </div>

      <div className="ability-grid">
        {ABILITY_KEYS.map((key) => (
          <div key={key} style={styles.abilityCard}>
            <div style={styles.abilityName}>{t(`createCharacter.abilities.${key}`)}</div>
            <div style={styles.abilityControls}>
              <Button
                shape="circle"
                size="small"
                icon={<MinusOutlined />}
                disabled={!canDecreaseStat(key)}
                onClick={() => onDecreaseStat(key)}
                aria-label={t('createCharacter.abilitiesStep.decrease')}
              />
              <span style={styles.baseScore}>{baseStats[key]}</span>
              <Button
                shape="circle"
                size="small"
                icon={<PlusOutlined />}
                disabled={!canIncreaseStat(key)}
                onClick={() => onIncreaseStat(key)}
                aria-label={t('createCharacter.abilitiesStep.increase')}
              />
            </div>
            <div style={styles.abilityMeta}>
              {t('createCharacter.abilitiesStep.cost', { cost: POINT_BUY_COSTS[baseStats[key]] })}
            </div>
            <div style={styles.finalScore}>
              {t('createCharacter.abilitiesStep.final', {
                score: finalStats[key],
                modifier: formatModifier(abilityModifier(finalStats[key])),
              })}
            </div>
          </div>
        ))}
      </div>

      <h3 style={styles.sectionTitle}>{t('createCharacter.abilitiesStep.bonusTitle')}</h3>
      <p style={styles.hint}>{t('createCharacter.abilitiesStep.bonusHint')}</p>
      <div className="forge-name-row">
        <div>
          <div style={styles.label}>
            {t('createCharacter.abilitiesStep.bonusMajor', { value: ABILITY_BONUS_MAJOR })}
          </div>
          <Select
            style={styles.select}
            value={bonusMajor}
            placeholder={t('createCharacter.abilitiesStep.bonusPlaceholder')}
            options={abilityOptions}
            onChange={onChangeBonusMajor}
          />
        </div>
        <div>
          <div style={styles.label}>
            {t('createCharacter.abilitiesStep.bonusMinor', { value: ABILITY_BONUS_MINOR })}
          </div>
          <Select
            style={styles.select}
            value={bonusMinor}
            placeholder={t('createCharacter.abilitiesStep.bonusPlaceholder')}
            options={abilityOptions}
            onChange={onChangeBonusMinor}
          />
        </div>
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
  abilityCard: {
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '14px',
    padding: '14px',
    textAlign: 'center',
  },
  abilityName: {
    fontFamily: 'var(--font-heading)',
    fontSize: '17px',
    fontWeight: 700,
    color: palette.ink,
    marginBottom: '8px',
  },
  abilityControls: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '14px',
  },
  baseScore: {
    fontSize: '28px',
    fontWeight: 700,
    minWidth: '36px',
    color: palette.ink,
  },
  abilityMeta: {
    color: palette.inkSubtle,
    fontSize: '12.5px',
    marginTop: '6px',
  },
  finalScore: {
    color: palette.bronze,
    fontWeight: 600,
    marginTop: '4px',
  },
  sectionTitle: {
    fontFamily: 'var(--font-heading)',
    fontSize: '22px',
    color: palette.ink,
    margin: '28px 0 4px',
  },
  hint: {
    color: palette.inkMuted,
    fontSize: '14px',
    marginBottom: '14px',
  },
  label: {
    color: palette.inkMuted,
    fontWeight: 600,
    marginBottom: '6px',
  },
  select: {
    width: '100%',
  },
};
