import { Button, Tag } from 'antd';
import { ArrowLeftOutlined, BookOutlined, FireOutlined, FlagOutlined, HeartOutlined, SafetyOutlined, UserOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { PlayState } from '@/models/playInterfaces';

interface Props {
  campaignName: string;
  state: PlayState;
  onBack: () => void;
  onOpenCharacter: () => void;
  onOpenJournal: () => void;
  onOpenQuests: () => void;
}

export default function PlayHeaderBar({
  campaignName,
  state,
  onBack,
  onOpenCharacter,
  onOpenJournal,
  onOpenQuests,
}: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { character, location } = state;

  return (
    <header style={styles.header}>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={onBack} style={styles.backBtn}>
        {t('campaignPlay.backToCampaign')}
      </Button>

      <div style={styles.eyebrow}>
        <FireOutlined />
        <span>{campaignName}</span>
      </div>

      {location && <h1 style={styles.title}>{location.poiName}</h1>}
      <div style={styles.subtitle}>
        {[location?.areaPath.join(' › '), state.inGameTime, state.inGameWeather].filter(Boolean).join(' · ')}
      </div>

      <div style={styles.vitals}>
        <span style={styles.name}>{character.name}</span>
        <span style={styles.vital}>
          <HeartOutlined />
          {t('campaignPlay.header.hp', { hp: character.hp, maxHp: character.maxHp })}
        </span>
        <span style={styles.vital}>
          <SafetyOutlined />
          {t('campaignPlay.header.ac', { ac: character.ac })}
        </span>
        <span style={styles.vital}>
          {character.balance} {state.currencyName}
        </span>
        {character.conditions.map((condition) => (
          <Tag key={condition.id} color="red">
            {condition.label ?? t(`campaignPlay.conditions.${condition.condition as 'poisoned'}`)}
          </Tag>
        ))}
        <Button size="small" icon={<UserOutlined />} onClick={onOpenCharacter}>
          {t('campaignPlay.character.open')}
        </Button>
        <Button size="small" icon={<FlagOutlined />} onClick={onOpenQuests}>
          {t('campaignPlay.quests.open')}
        </Button>
        <Button size="small" icon={<BookOutlined />} onClick={onOpenJournal}>
          {t('campaignPlay.chapters.open')}
        </Button>
      </div>
    </header>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  header: {
    marginBottom: '20px',
  },
  backBtn: {
    color: palette.inkMuted,
    padding: '0 8px',
    marginLeft: '-8px',
    marginBottom: '8px',
  },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: palette.bronze,
    fontSize: '12px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 'clamp(28px, 4vw, 38px)',
    lineHeight: 1.15,
    color: palette.ink,
    margin: '2px 0',
  },
  subtitle: {
    color: palette.inkMuted,
    fontSize: '14px',
    marginBottom: '10px',
  },
  vitals: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '16px',
    fontSize: '14px',
    color: palette.ink,
  },
  name: {
    fontWeight: 700,
  },
  vital: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
  },
};
