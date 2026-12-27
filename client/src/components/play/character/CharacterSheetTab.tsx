import { Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import CharacterRestSection from '@/components/play/character/CharacterRestSection';
import CharacterSection from '@/components/play/character/CharacterSection';

// constants
import { ABILITY_KEYS, SKILL_ABILITIES, type SkillName } from '@/constants/dndRules';
import { palette } from '@/constants/theme';

// utils
import { abilityModifier, formatModifier } from '@/utils/characterRules';

// interfaces
import type { RestType } from '@/utils/enums';
import type { CharacterResources, CharacterSheetData, RestResult } from '@/models/playInterfaces';

interface Props {
  sheet: CharacterSheetData;
  resources: CharacterResources;
  currencyName: string;
  /** The Dungeon Master is answering: nothing may change */
  isLocked: boolean;
  onRest: (type: RestType, hitDice: number) => Promise<RestResult | null>;
}

const PERSONA_FIELDS = ['appearance', 'personality', 'backstory', 'mannerism'] as const;

export default function CharacterSheetTab({ sheet, resources, currencyName, isLocked, onRest }: Props): React.JSX.Element {
  const { t } = useTranslation();

  const statName = (key: string): string => t(`campaignPlay.character.statKeys.${key}`, { defaultValue: key.toUpperCase() });

  return (
    <div>
      <div style={styles.identity}>
        <div style={styles.name}>{sheet.name}</div>
        <div style={styles.subtitle}>
          {[
            t('campaignPlay.character.sheet.level', { level: sheet.level }),
            sheet.raceName,
            sheet.className,
            sheet.alignment,
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>

      <div style={styles.vitals}>
        {[
          [t('campaignPlay.character.statKeys.max_hp'), `${sheet.hp}/${sheet.maxHp}`],
          [t('campaignPlay.character.statKeys.ac'), sheet.ac],
          [t('campaignPlay.character.statKeys.speed'), sheet.speed],
          [t('campaignPlay.character.sheet.proficiency'), formatModifier(sheet.proficiencyBonus)],
          [t('campaignPlay.character.sheet.money'), `${sheet.balance} ${currencyName}`],
        ].map(([label, value]) => (
          <div key={String(label)} style={styles.vital}>
            <div style={styles.label}>{label}</div>
            <div style={styles.vitalValue}>{value}</div>
          </div>
        ))}
      </div>

      <CharacterRestSection resources={resources} level={sheet.level} isLocked={isLocked} onRest={onRest} />

      <CharacterSection title={t('campaignPlay.character.sheet.abilities')}>
        <div style={styles.abilities}>
          {ABILITY_KEYS.map((key) => (
            <div key={key} style={styles.ability}>
              <div style={styles.label}>{t(`createCharacter.abilitiesShort.${key}`)}</div>
              <div style={styles.abilityValue}>{sheet.stats[key]}</div>
              <div style={styles.abilityModifier}>{formatModifier(abilityModifier(sheet.stats[key]))}</div>
              {sheet.stats[key] !== sheet.baseStats[key] && (
                <div style={styles.subtle}>{t('campaignPlay.character.sheet.base', { value: sheet.baseStats[key] })}</div>
              )}
            </div>
          ))}
        </div>
      </CharacterSection>

      <CharacterSection title={t('campaignPlay.character.sheet.skills')}>
        <div style={styles.skills}>
          {sheet.skills.map((skill) => {
            const ability = SKILL_ABILITIES[skill.name as SkillName];
            const bonus = (ability ? abilityModifier(sheet.stats[ability]) : 0) + (skill.proficient ? sheet.proficiencyBonus : 0);

            return (
              <div key={skill.name} style={{ ...styles.skill, ...(skill.proficient ? styles.proficient : {}) }}>
                <span>
                  {t(`createCharacter.skills.${skill.name as SkillName}`, { defaultValue: skill.name })}
                  {ability && <span style={styles.subtle}> · {t(`createCharacter.abilitiesShort.${ability}`)}</span>}
                </span>
                <span>{formatModifier(bonus)}</span>
              </div>
            );
          })}
        </div>
      </CharacterSection>

      <CharacterSection title={t('campaignPlay.character.sheet.savingThrows')}>
        <div style={styles.skills}>
          {ABILITY_KEYS.map((key) => {
            const isProficient = sheet.savingThrowProficiencies.includes(key);
            const bonus = abilityModifier(sheet.stats[key]) + (isProficient ? sheet.proficiencyBonus : 0);

            return (
              <div key={key} style={{ ...styles.skill, ...(isProficient ? styles.proficient : {}) }}>
                <span>{t(`createCharacter.abilities.${key}`)}</span>
                <span>{formatModifier(bonus)}</span>
              </div>
            );
          })}
        </div>
      </CharacterSection>

      <CharacterSection title={t('campaignPlay.character.sheet.languages')}>
        <div style={styles.text}>{sheet.languages.join(', ') || t('campaignPlay.character.none')}</div>
      </CharacterSection>

      <CharacterSection title={t('campaignPlay.character.sheet.status')}>
        {sheet.conditions.length + sheet.statModifiers.length + sheet.effectModifiers.length === 0 ? (
          <div style={styles.subtle}>{t('campaignPlay.character.none')}</div>
        ) : (
          <div style={styles.tags}>
            {sheet.conditions.map((condition) => (
              <Tag key={`c${condition.id}`} color="red">
                {condition.label ?? t(`campaignPlay.conditions.${condition.condition as 'poisoned'}`)}
                {condition.ttl !== null && ` · ${t('campaignPlay.character.turnsLeft', { count: condition.ttl })}`}
              </Tag>
            ))}
            {sheet.statModifiers.map((modifier) => (
              <Tag key={`s${modifier.id}`} color={modifier.source === 'equipment' ? 'gold' : 'blue'}>
                {modifier.label ? `${modifier.label}: ` : ''}
                {statName(modifier.modifier)}{' '}
                {modifier.type === 'override' ? `= ${modifier.value}` : formatModifier(modifier.value)}
                {modifier.ttl !== null && ` · ${t('campaignPlay.character.turnsLeft', { count: modifier.ttl })}`}
              </Tag>
            ))}
            {sheet.effectModifiers.map((modifier) => (
              <Tag key={`e${modifier.id}`} color="purple">
                {modifier.label ? `${modifier.label}: ` : ''}
                {t(`campaignPlay.effects.${modifier.type as 'immunities'}`, { effect: modifier.effect })}
              </Tag>
            ))}
          </div>
        )}
      </CharacterSection>

      <CharacterSection title={t('campaignPlay.character.sheet.persona')}>
        {PERSONA_FIELDS.filter((field) => sheet[field]?.trim()).map((field) => (
          <div key={field} style={styles.persona}>
            <div style={styles.label}>{t(`createCharacter.persona.${field}Label`)}</div>
            <p style={styles.text}>{sheet[field]}</p>
          </div>
        ))}
      </CharacterSection>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  identity: {
    marginBottom: '14px',
  },
  name: {
    fontFamily: 'var(--font-display)',
    fontSize: '26px',
    color: palette.ink,
  },
  subtitle: {
    color: palette.inkMuted,
  },
  vitals: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
    gap: '8px',
    marginBottom: '20px',
  },
  vital: {
    background: palette.surfaceInset,
    borderRadius: '10px',
    padding: '8px 10px',
  },
  vitalValue: {
    fontWeight: 700,
    color: palette.ink,
  },
  label: {
    fontSize: '11.5px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  abilities: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(70px, 1fr))',
    gap: '8px',
  },
  ability: {
    textAlign: 'center',
    background: palette.surfaceInset,
    borderRadius: '10px',
    padding: '8px 4px',
  },
  abilityValue: {
    fontSize: '20px',
    fontWeight: 700,
    color: palette.ink,
  },
  abilityModifier: {
    fontSize: '13px',
    color: palette.bronze,
  },
  skills: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '2px 16px',
  },
  skill: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '3px 0',
    color: palette.inkMuted,
    borderBottom: `1px dashed ${palette.border}`,
  },
  proficient: {
    color: palette.ink,
    fontWeight: 600,
  },
  tags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  persona: {
    marginBottom: '10px',
  },
  text: {
    margin: '2px 0 0',
    color: palette.ink,
    whiteSpace: 'pre-wrap',
  },
  subtle: {
    color: palette.inkSubtle,
    fontWeight: 400,
    fontSize: '12.5px',
  },
};
