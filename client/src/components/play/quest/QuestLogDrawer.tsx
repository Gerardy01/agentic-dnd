import { Button, Drawer, Empty, Spin, Tag } from 'antd';
import { EnvironmentOutlined, UserOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useQuestLog from '@/hooks/play/quest/useQuestLog';

// constants
import { palette } from '@/constants/theme';

// utils
import { QuestStatusEnum } from '@/utils/enums';

// interfaces
import type { PlayerQuest } from '@/models/playInterfaces';

interface Props {
  campaignId: number;
  isOpen: boolean;
  onClose: () => void;
  /** Opens the offer window of a quest still waiting for an answer */
  onReviewQuest: (questId: number) => void;
}

export default function QuestLogDrawer({ campaignId, isOpen, onClose, onReviewQuest }: Props): React.JSX.Element {
  const { groups, hasLoadFailed } = useQuestLog(campaignId, isOpen);

  const { t } = useTranslation();

  const renderPlace = (quest: PlayerQuest): string =>
    quest.locationAreaName
      ? t('campaignPlay.quests.leadsToInArea', { place: quest.locationName, area: quest.locationAreaName })
      : t('campaignPlay.quests.leadsTo', { place: quest.locationName });

  const renderBody = (): React.JSX.Element => {
    if (hasLoadFailed) return <Empty description={t('campaignPlay.quests.loadFailed')} />;
    if (!groups) {
      return (
        <div style={styles.loading}>
          <Spin />
        </div>
      );
    }
    if (groups.length === 0) return <Empty description={t('campaignPlay.quests.empty')} />;

    return (
      <div style={styles.groups}>
        {groups.map((group) => (
          <section key={group.status}>
            <h3 style={styles.groupTitle}>
              {t(`campaignPlay.quests.groups.${group.status}`)} · {group.quests.length}
            </h3>

            <ul style={styles.list}>
              {group.quests.map((quest) => (
                <li
                  key={quest.id}
                  style={quest.status === QuestStatusEnum.IN_PROGRESS ? styles.activeEntry : styles.entry}
                >
                  <div style={styles.nameRow}>
                    <span style={styles.name}>{quest.name}</span>
                    {quest.difficulty && (
                      <Tag color="gold">{t(`campaignPlay.difficulty.${quest.difficulty as 'easy'}`)}</Tag>
                    )}
                  </div>
                  {quest.description && <p style={styles.description}>{quest.description}</p>}

                  {quest.giverName && (
                    <div style={styles.meta}>
                      <UserOutlined /> {t('campaignPlay.quests.givenBy', { name: quest.giverName })}
                    </div>
                  )}
                  {quest.locationName && (
                    <div style={styles.meta}>
                      <EnvironmentOutlined /> {renderPlace(quest)}
                    </div>
                  )}

                  {quest.status === QuestStatusEnum.OFFERED && (
                    <Button size="small" type="primary" style={styles.review} onClick={() => onReviewQuest(quest.id)}>
                      {t('campaignPlay.quests.review')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  };

  return (
    <Drawer open={isOpen} onClose={onClose} title={t('campaignPlay.quests.title')} size="min(520px, 100vw)">
      {renderBody()}
    </Drawer>
  );
}

const entry: React.CSSProperties = {
  padding: '12px 14px',
  borderRadius: '10px',
  border: `1px solid ${palette.border}`,
  background: palette.surface,
};

const styles: { [key: string]: React.CSSProperties } = {
  loading: {
    display: 'flex',
    justifyContent: 'center',
    padding: '48px 0',
  },
  groups: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  groupTitle: {
    fontSize: '11px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    color: palette.bronze,
    margin: '0 0 8px',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  entry,
  activeEntry: {
    ...entry,
    borderColor: palette.bronze,
  },
  nameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexWrap: 'wrap',
  },
  name: {
    fontFamily: 'var(--font-display)',
    fontSize: '19px',
    color: palette.ink,
  },
  description: {
    margin: '6px 0 0',
    color: palette.ink,
    lineHeight: 1.6,
    whiteSpace: 'pre-wrap',
  },
  meta: {
    marginTop: '6px',
    fontSize: '13px',
    color: palette.inkMuted,
  },
  review: {
    marginTop: '10px',
  },
};
