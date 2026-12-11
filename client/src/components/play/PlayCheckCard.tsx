import { Button, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import type { SkillName } from '@/constants/dndRules';
import { palette } from '@/constants/theme';

// utils
import { formatModifier } from '@/utils/characterRules';
import { CheckKindEnum, CheckOutcomeEnum, RollModeEnum, type CheckOutcomeType } from '@/utils/enums';

// interfaces
import type { CheckCard } from '@/models/playInterfaces';

const OUTCOME_COLORS: Record<CheckOutcomeType, string> = {
  [CheckOutcomeEnum.CRITICAL_SUCCESS]: 'gold',
  [CheckOutcomeEnum.GREAT_SUCCESS]: 'green',
  [CheckOutcomeEnum.SUCCESS]: 'green',
  [CheckOutcomeEnum.NEAR_MISS]: 'orange',
  [CheckOutcomeEnum.FAILURE]: 'red',
  [CheckOutcomeEnum.CRITICAL_FAILURE]: 'volcano',
};

interface Props {
  check: CheckCard;
  /** Set on the card that is waiting for the player: rolls, or continues after a roll */
  onAct?: () => void;
  isRolling?: boolean;
  isBusy?: boolean;
}

export default function PlayCheckCard({ check, onAct, isRolling = false, isBusy = false }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { roll } = check;

  const name = check.skill
    ? t(`createCharacter.skills.${check.skill as SkillName}`, { defaultValue: check.skill })
    : t(`createCharacter.abilities.${check.ability}`);
  const title =
    check.kind === CheckKindEnum.SAVE ? t('campaignPlay.check.saveTitle', { name }) : t('campaignPlay.check.title', { name });
  const sources = [...check.advantageSources, ...check.disadvantageSources]
    .map((source) => t(`campaignPlay.check.sources.${source}`))
    .join(', ');
  const hasBoth = check.advantageSources.length > 0 && check.disadvantageSources.length > 0;
  // Only the die that counts is bright; with two equal dice either may be the one
  const keptIndex = roll ? roll.dice.indexOf(roll.kept) : -1;

  return (
    <section style={styles.card} aria-label={title}>
      <div style={styles.header}>
        <span style={styles.title}>{title}</span>
        {check.mode !== RollModeEnum.NORMAL && (
          <Tag color={check.mode === RollModeEnum.ADVANTAGE ? 'green' : 'red'}>
            {t(`campaignPlay.check.modes.${check.mode}`)} · {sources}
          </Tag>
        )}
        {hasBoth && <Tag>{t('campaignPlay.check.cancelled', { sources })}</Tag>}
      </div>
      <div style={styles.reason}>{check.reason}</div>

      <div style={styles.bonus}>
        {t('campaignPlay.check.bonus', {
          ability: t(`createCharacter.abilities.${check.ability}`),
          value: formatModifier(check.abilityModifier),
        })}
        {check.proficiencyBonus > 0 &&
          ` · ${t('campaignPlay.check.proficiency', { value: formatModifier(check.proficiencyBonus) })}`}
      </div>

      {roll ? (
        <div style={styles.result} role="status">
          <div style={styles.dice}>
            {roll.dice.map((value, index) => (
              <span
                key={index}
                className={onAct ? 'play-die play-die-fresh' : 'play-die'}
                style={index === keptIndex ? undefined : styles.dropped}
              >
                {value}
              </span>
            ))}
          </div>
          <span style={styles.total}>
            {formatModifier(check.modifier)} = <strong>{roll.total}</strong>
          </span>
          <span style={styles.dc}>{t('campaignPlay.check.dc', { dc: roll.dc })}</span>
          <Tag color={OUTCOME_COLORS[roll.outcome]}>{t(`campaignPlay.check.outcomes.${roll.outcome}`)}</Tag>
        </div>
      ) : (
        <div style={styles.total}>{t('campaignPlay.check.total', { value: formatModifier(check.modifier) })}</div>
      )}

      {onAct && !(roll && isBusy) && (
        <Button type="primary" style={styles.action} loading={isRolling} disabled={isBusy} onClick={onAct}>
          {roll
            ? t('campaignPlay.check.continue')
            : t(check.mode === RollModeEnum.NORMAL ? 'campaignPlay.check.roll' : 'campaignPlay.check.rollTwo')}
        </Button>
      )}
    </section>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: {
    flexShrink: 0,
    padding: '12px 16px',
    borderRadius: '14px',
    background: palette.surfaceInset,
    border: `1px solid ${palette.bronze}`,
    color: palette.ink,
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '18px',
    color: palette.bronze,
  },
  reason: {
    marginTop: '2px',
  },
  bonus: {
    fontSize: '13px',
    color: palette.inkMuted,
    marginBottom: '8px',
  },
  result: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '12px',
  },
  dice: {
    display: 'flex',
    gap: '6px',
  },
  dropped: {
    opacity: 0.4,
    textDecoration: 'line-through',
  },
  total: {
    fontSize: '15px',
  },
  dc: {
    color: palette.inkMuted,
    fontSize: '13px',
  },
  action: {
    marginTop: '10px',
  },
};
