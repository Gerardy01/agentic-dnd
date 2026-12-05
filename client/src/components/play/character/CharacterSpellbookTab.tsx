import { Button, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import CharacterSection from '@/components/play/character/CharacterSection';

// constants
import { palette } from '@/constants/theme';

// utils
import { formatModifier } from '@/utils/characterRules';

// interfaces
import type { CharacterSpellbook, SpellbookSpell } from '@/models/playInterfaces';

interface Props {
  spellbook: CharacterSpellbook | null;
  busyKey: string | null;
  isLocked: boolean;
  onTogglePrepared: (spellId: number, isPrepared: boolean) => void;
}

export default function CharacterSpellbookTab({ spellbook, busyKey, isLocked, onTogglePrepared }: Props): React.JSX.Element {
  const { t } = useTranslation();

  if (!spellbook) return <div style={styles.subtle}>{t('campaignPlay.character.spellbook.notCaster')}</div>;

  const cantrips = spellbook.spells.filter((spell) => spell.level === 0);
  const leveled = spellbook.spells.filter((spell) => spell.level > 0);
  const preparedCount = leveled.filter((spell) => spell.isPrepared).length;
  const levels = [...new Set(leveled.map((spell) => spell.level))];

  const renderSpell = (spell: SpellbookSpell): React.JSX.Element => {
    const key = `spell-${spell.spellId}`;
    const isCantrip = spell.level === 0;

    return (
      <div key={spell.spellId} style={{ ...styles.spell, ...(spell.isPrepared ? {} : styles.unprepared) }}>
        <div style={styles.spellBody}>
          <div style={styles.spellName}>
            {spell.name}
            {spell.isPrepared && (
              <Tag color="gold" style={styles.readyTag}>
                {t('campaignPlay.character.spellbook.ready')}
              </Tag>
            )}
          </div>
          <div style={styles.subtle}>
            {[
              spell.school,
              spell.range && t('campaignPlay.character.spellbook.range', { range: spell.range }),
              spell.saveProperties &&
                t('campaignPlay.character.spellbook.save', {
                  stat: t(`createCharacter.abilitiesShort.${spell.saveProperties.savingThrowStat}`),
                }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
          {spell.description && <div style={styles.description}>{spell.description}</div>}
        </div>
        {spellbook.canPrepare && !isCantrip && (
          <Button
            size="small"
            type={spell.isPrepared ? 'default' : 'primary'}
            ghost={!spell.isPrepared}
            loading={busyKey === key}
            disabled={isLocked || (busyKey !== null && busyKey !== key)}
            onClick={() => onTogglePrepared(spell.spellId, !spell.isPrepared)}
          >
            {spell.isPrepared
              ? t('campaignPlay.character.spellbook.unprepare')
              : t('campaignPlay.character.spellbook.prepare')}
          </Button>
        )}
      </div>
    );
  };

  return (
    <div>
      <div style={styles.stats}>
        {[
          [t('campaignPlay.character.spellbook.ability'), t(`createCharacter.abilitiesShort.${spellbook.ability as 'int'}`)],
          [t('campaignPlay.character.spellbook.saveDc'), spellbook.saveDc],
          [t('campaignPlay.character.spellbook.attack'), formatModifier(spellbook.attackBonus)],
        ].map(([label, value]) => (
          <div key={String(label)} style={styles.stat}>
            <div style={styles.label}>{label}</div>
            <div style={styles.statValue}>{value}</div>
          </div>
        ))}
      </div>

      <CharacterSection title={t('campaignPlay.character.spellbook.slots')}>
        {spellbook.slots.length === 0 && <div style={styles.subtle}>{t('campaignPlay.character.none')}</div>}
        {spellbook.slots.map((slot) => (
          <div key={slot.level} style={styles.slotRow}>
            <span>{t('campaignPlay.character.spellbook.slotLevel', { level: slot.level })}</span>
            <span style={styles.pips}>
              {Array.from({ length: slot.available }, (_value, index) => (
                <span key={index} style={{ ...styles.pip, ...(index < slot.available - slot.used ? styles.pipFull : {}) }} />
              ))}
            </span>
            <span style={styles.subtle}>
              {slot.available - slot.used}/{slot.available}
            </span>
          </div>
        ))}
      </CharacterSection>

      <div style={styles.notice}>
        {spellbook.canPrepare
          ? t('campaignPlay.character.spellbook.preparedCount', { count: preparedCount, max: spellbook.maxSpell })
          : t('campaignPlay.character.spellbook.knownNote')}
        {isLocked && ` ${t('campaignPlay.character.inventory.locked')}`}
      </div>

      <CharacterSection title={t('campaignPlay.character.spellbook.cantrips')}>
        {cantrips.length === 0 ? <div style={styles.subtle}>{t('campaignPlay.character.none')}</div> : cantrips.map(renderSpell)}
      </CharacterSection>

      {levels.map((level) => (
        <CharacterSection key={level} title={t('campaignPlay.character.spellbook.level', { level })}>
          {leveled.filter((spell) => spell.level === level).map(renderSpell)}
        </CharacterSection>
      ))}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    marginBottom: '20px',
  },
  stat: {
    background: palette.surfaceInset,
    borderRadius: '10px',
    padding: '8px 10px',
  },
  statValue: {
    fontWeight: 700,
    color: palette.ink,
  },
  label: {
    fontSize: '11.5px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  slotRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    color: palette.ink,
  },
  pips: {
    display: 'flex',
    gap: '4px',
  },
  pip: {
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    border: `1px solid ${palette.bronze}`,
  },
  pipFull: {
    background: palette.bronze,
  },
  notice: {
    padding: '8px 12px',
    borderRadius: '8px',
    background: palette.surfaceInset,
    color: palette.inkMuted,
    marginBottom: '14px',
    fontSize: '13px',
  },
  spell: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '8px 0',
    borderBottom: `1px solid ${palette.border}`,
  },
  unprepared: {
    opacity: 0.7,
  },
  spellBody: {
    flex: 1,
    minWidth: 0,
  },
  spellName: {
    fontWeight: 600,
    color: palette.ink,
  },
  readyTag: {
    marginLeft: '8px',
  },
  description: {
    fontSize: '12.5px',
    color: palette.inkMuted,
    marginTop: '2px',
  },
  subtle: {
    color: palette.inkSubtle,
    fontSize: '12.5px',
  },
};
