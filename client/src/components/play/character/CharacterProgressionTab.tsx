import { Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import CharacterSection from '@/components/play/character/CharacterSection';

// constants
import { palette } from '@/constants/theme';

// utils
import { formatModifier } from '@/utils/characterRules';

// interfaces
import type { CharacterProgression } from '@/models/playInterfaces';

interface Props {
  progression: CharacterProgression;
}

export default function CharacterProgressionTab({ progression }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { spellcasting } = progression;

  return (
    <div>
      <div style={styles.summary}>
        <div style={styles.className}>{progression.className ?? t('campaignPlay.character.none')}</div>
        <div style={styles.subtle}>
          {[
            t('campaignPlay.character.sheet.level', { level: progression.level }),
            progression.hitDie && t('campaignPlay.character.progression.hitDie', { die: progression.hitDie }),
            t('campaignPlay.character.progression.proficiency', { bonus: formatModifier(progression.proficiencyBonus) }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
        {progression.classDescription && <p style={styles.text}>{progression.classDescription}</p>}
      </div>

      <CharacterSection title={t('campaignPlay.character.progression.classFeatures')}>
        {progression.classFeatures.length === 0 && <div style={styles.subtle}>{t('campaignPlay.character.none')}</div>}
        {progression.classFeatures.map((feature) => (
          <div key={`${feature.level}-${feature.name}`} style={{ ...styles.feature, ...(feature.isUnlocked ? {} : styles.locked) }}>
            <div style={styles.featureHeader}>
              <span style={styles.featureName}>{feature.name}</span>
              <Tag color={feature.isUnlocked ? 'gold' : undefined}>
                {feature.isUnlocked
                  ? t('campaignPlay.character.progression.unlocked', { level: feature.level })
                  : t('campaignPlay.character.progression.upcoming', { level: feature.level })}
              </Tag>
            </div>
            <div style={styles.text}>{feature.description}</div>
          </div>
        ))}
      </CharacterSection>

      {progression.resources.length > 0 && (
        <CharacterSection title={t('campaignPlay.character.progression.resources')}>
          {progression.resources.map((resource) => (
            <div key={resource.name} style={styles.feature}>
              <div style={styles.featureHeader}>
                <span style={styles.featureName}>{resource.name}</span>
                {resource.current !== null && (
                  <span style={styles.subtle}>
                    {t('campaignPlay.character.progression.resourceNow', { current: resource.current, max: resource.max })}
                  </span>
                )}
              </div>
              {resource.description && <div style={styles.text}>{resource.description}</div>}
              <div style={styles.levels}>
                {resource.maxPerLevel.map((entry) => (
                  <Tag key={entry.level} color={entry.level <= progression.level ? 'gold' : undefined}>
                    {t('campaignPlay.character.progression.atLevel', { level: entry.level, value: entry.value })}
                  </Tag>
                ))}
              </div>
            </div>
          ))}
        </CharacterSection>
      )}

      {spellcasting && (
        <CharacterSection title={t('campaignPlay.character.progression.spellcasting')}>
          <div style={styles.subtle}>
            {t('campaignPlay.character.progression.spellcastingSummary', {
              ability: t(`createCharacter.abilitiesShort.${spellcasting.ability as 'int'}`),
              type: t(`campaignPlay.character.preparationTypes.${spellcasting.preparationType as 'prepared'}`),
            })}
          </div>
          <div style={styles.label}>{t('campaignPlay.character.progression.cantripsKnown')}</div>
          <div style={styles.levels}>
            {spellcasting.cantripsKnown.map((entry) => (
              <Tag key={entry.level} color={entry.level <= progression.level ? 'gold' : undefined}>
                {t('campaignPlay.character.progression.atLevel', { level: entry.level, value: entry.value })}
              </Tag>
            ))}
          </div>
          {spellcasting.spellsKnown && (
            <>
              <div style={styles.label}>{t('campaignPlay.character.progression.spellsKnown')}</div>
              <div style={styles.levels}>
                {spellcasting.spellsKnown.map((entry) => (
                  <Tag key={entry.level} color={entry.level <= progression.level ? 'gold' : undefined}>
                    {t('campaignPlay.character.progression.atLevel', { level: entry.level, value: entry.value })}
                  </Tag>
                ))}
              </div>
            </>
          )}
        </CharacterSection>
      )}

      {progression.raceTraits.length > 0 && (
        <CharacterSection title={t('campaignPlay.character.progression.raceTraits', { race: progression.raceName ?? '' })}>
          {progression.raceTraits.map((trait) => (
            <div key={trait.name} style={styles.feature}>
              <span style={styles.featureName}>{trait.name}</span>
              <div style={styles.text}>{trait.description}</div>
            </div>
          ))}
        </CharacterSection>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  summary: {
    marginBottom: '18px',
  },
  className: {
    fontFamily: 'var(--font-display)',
    fontSize: '24px',
    color: palette.ink,
  },
  feature: {
    padding: '8px 0',
    borderBottom: `1px solid ${palette.border}`,
  },
  locked: {
    opacity: 0.6,
  },
  featureHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
  },
  featureName: {
    fontWeight: 600,
    color: palette.ink,
  },
  levels: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px',
    margin: '6px 0',
  },
  label: {
    marginTop: '8px',
    fontSize: '11.5px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  text: {
    margin: '2px 0 0',
    fontSize: '13.5px',
    color: palette.inkMuted,
    whiteSpace: 'pre-wrap',
  },
  subtle: {
    color: palette.inkSubtle,
    fontSize: '13px',
  },
};
