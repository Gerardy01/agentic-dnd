import { Button, Segmented, Tag } from 'antd';
import { ArrowLeftOutlined, BookOutlined, FlagOutlined, HeartOutlined, SafetyOutlined, UserOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { PlayState } from '@/models/playInterfaces';

const STORY_VIEW = 'story';
const MAP_VIEW = 'map';

interface Props {
  state: PlayState;
  isMapOpen: boolean;
  onToggleMap: () => void;
  onBack: () => void;
  onOpenCharacter: () => void;
  onOpenJournal: () => void;
  onOpenQuests: () => void;
}

/** The phone view's header: small, since the story needs the screen. It also switches between story and map. */
export default function PlayMobileHeader({
  state,
  isMapOpen,
  onToggleMap,
  onBack,
  onOpenCharacter,
  onOpenJournal,
  onOpenQuests,
}: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { character, location } = state;

  return (
    <header style={styles.header}>
      <div style={styles.row}>
        <Button type="text" icon={<ArrowLeftOutlined />} aria-label={t('campaignPlay.backToCampaign')} onClick={onBack} />
        <div style={styles.place}>
          <h1 style={styles.title}>{location?.poiName ?? character.name}</h1>
          <div style={styles.subtitle}>{[state.inGameTime, state.inGameWeather].filter(Boolean).join(' · ')}</div>
        </div>
        <Button icon={<UserOutlined />} aria-label={t('campaignPlay.character.open')} onClick={onOpenCharacter} />
        <Button icon={<FlagOutlined />} aria-label={t('campaignPlay.quests.open')} onClick={onOpenQuests} />
        <Button icon={<BookOutlined />} aria-label={t('campaignPlay.chapters.open')} onClick={onOpenJournal} />
      </div>

      <div style={styles.vitals}>
        <span style={styles.vital}>
          <HeartOutlined />
          {t('campaignPlay.header.hp', { hp: character.hp, maxHp: character.maxHp })}
        </span>
        <span style={styles.vital}>
          <SafetyOutlined />
          {t('campaignPlay.header.ac', { ac: character.ac })}
        </span>
        <span>
          {character.balance} {state.currencyName}
        </span>
        {character.conditions.map((condition) => (
          <Tag key={condition.id} color="red" style={styles.condition}>
            {condition.label ?? t(`campaignPlay.conditions.${condition.condition as 'poisoned'}`)}
          </Tag>
        ))}
      </div>

      <Segmented
        block
        value={isMapOpen ? MAP_VIEW : STORY_VIEW}
        onChange={onToggleMap}
        options={[
          { value: STORY_VIEW, label: t('campaignPlay.map.storyView') },
          { value: MAP_VIEW, label: t('campaignPlay.map.mapView') },
        ]}
      />
    </header>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  header: { display: 'flex', flexDirection: 'column', gap: '8px' },
  row: { display: 'flex', alignItems: 'center', gap: '6px' },
  place: { flex: 1, minWidth: 0 },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '20px',
    lineHeight: 1.2,
    color: palette.ink,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  subtitle: {
    fontSize: '12.5px',
    lineHeight: 1.4,
    color: palette.inkMuted,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  vitals: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px 14px',
    fontSize: '14px',
    fontWeight: 600,
    color: palette.ink,
  },
  vital: { display: 'inline-flex', alignItems: 'center', gap: '5px' },
  condition: { marginInlineEnd: 0 },
};
