import { Button, Empty } from 'antd';
import { ArrowLeftOutlined, FireOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useCampaignPlay from '@/hooks/play/useCampaignPlay';

// components
import PageLoading from '@/components/global/PageLoading';

// constants
import { ABILITY_KEYS } from '@/constants/dndRules';
import { palette } from '@/constants/theme';

// utils
import { abilityModifier, formatModifier } from '@/utils/characterRules';

export default function CampaignPlay(): React.JSX.Element {
  const { pageLoad, campaign, character, handleBackToCampaign } = useCampaignPlay();

  const { t } = useTranslation();

  if (pageLoad || !campaign || !character) return <PageLoading />;

  return (
    <div>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={handleBackToCampaign} style={styles.backBtn}>
        {t('campaignPlay.backToCampaign')}
      </Button>

      <div style={styles.eyebrow}>
        <FireOutlined />
        <span>{campaign.name}</span>
      </div>
      <h1 style={styles.title}>{character.name}</h1>
      <p style={styles.subtitle}>
        {t('campaignPlay.characterLine', {
          level: character.level,
          hp: character.hp,
          maxHp: character.maxHp,
          ac: character.ac,
          speed: character.speed,
        })}
      </p>

      <div style={styles.stats}>
        {ABILITY_KEYS.map((key) => (
          <div key={key} style={styles.stat}>
            <div style={styles.statLabel}>{t(`createCharacter.abilitiesShort.${key}`)}</div>
            <div style={styles.statValue}>{character.stat[key]}</div>
            <div style={styles.statModifier}>{formatModifier(abilityModifier(character.stat[key]))}</div>
          </div>
        ))}
      </div>

      <div style={styles.narrative}>
        <Empty description={t('campaignPlay.narrativeComingSoon')} />
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  backBtn: {
    color: palette.inkMuted,
    padding: '0 8px',
    marginLeft: '-8px',
    marginBottom: '20px',
  },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: palette.bronze,
    fontSize: '13px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    marginBottom: '6px',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 'clamp(36px, 5vw, 52px)',
    fontWeight: 700,
    lineHeight: 1.1,
    color: palette.ink,
    margin: '0 0 8px',
  },
  subtitle: {
    color: palette.inkMuted,
    fontSize: '17px',
    marginBottom: '20px',
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))',
    gap: '8px',
    maxWidth: '640px',
    marginBottom: '28px',
  },
  stat: {
    textAlign: 'center',
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '12px',
    padding: '8px 4px',
  },
  statLabel: {
    fontSize: '12px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: '20px',
    fontWeight: 700,
    color: palette.ink,
  },
  statModifier: {
    fontSize: '13px',
    color: palette.bronze,
  },
  narrative: {
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: '24px',
    padding: '48px 24px',
  },
};
