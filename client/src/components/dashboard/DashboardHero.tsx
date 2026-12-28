import { Button } from 'antd';
import {
  ClockCircleOutlined,
  CloudOutlined,
  EnvironmentOutlined,
  FlagOutlined,
  PlayCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import D20Icon from '@/components/global/D20Icon';

// utils
import { DashboardWaitingEnum } from '@/utils/enums';
import { formatRelativeTime } from '@/utils/relativeTime';

// interfaces
import type { DashboardCampaign, DashboardResume } from '@/models/dashboardInterfaces';

interface Props {
  campaign: DashboardCampaign;
  resume: DashboardResume | null;
  onOpen: () => void;
  onView: () => void;
}

/** The adventure to go back to: where the player was, who they are and what they were doing. */
export default function DashboardHero({ campaign, resume, onOpen, onView }: Props): React.JSX.Element {
  const { t, i18n } = useTranslation();
  const { character, chapter, isStarted } = campaign;

  const story = resume?.lastWords ?? campaign.worldDescription;
  const scene = [
    { key: 'place', icon: <EnvironmentOutlined />, text: campaign.placeName },
    { key: 'time', icon: <ClockCircleOutlined />, text: campaign.inGameTime },
    { key: 'weather', icon: <CloudOutlined />, text: campaign.inGameWeather },
  ].filter((entry) => entry.text);
  const openLabel = isStarted ? 'continue' : character ? 'begin' : 'prepare';

  return (
    <section className="home-hero" aria-label={campaign.name}>
      <D20Icon className="home-hero-mark" aria-hidden />

      <div className="home-hero-story">
        <div className="home-eyebrow">
          {t(isStarted ? 'dashboard.hero.continueBadge' : 'dashboard.hero.readyBadge')}
          {campaign.lastPlayedAt && <span> · {formatRelativeTime(campaign.lastPlayedAt, i18n.language)}</span>}
        </div>
        <h2 className="home-hero-title">{campaign.name}</h2>
        {chapter && (
          <div className="home-hero-chapter">
            {t('campaignPlay.chat.chapter', { number: chapter.number })}
            {chapter.title && ` · ${chapter.title}`}
          </div>
        )}
        {scene.length > 0 && (
          <div className="home-hero-scene">
            {scene.map((entry) => (
              <span key={entry.key}>
                {entry.icon} {entry.text}
              </span>
            ))}
          </div>
        )}

        {story && (
          <div className="home-hero-quote">
            {resume?.lastWords && <div className="home-hero-label">{t('dashboard.hero.leftOff')}</div>}
            {/* The end is what matters of the last words, so only a world description is cut short */}
            <p className={resume?.lastWords ? undefined : 'is-clamped'}>{story}</p>
          </div>
        )}

        {campaign.waitingFor && (
          <div className="home-hero-alert">
            {campaign.waitingFor === DashboardWaitingEnum.COMBAT ? <ThunderboltOutlined /> : <D20Icon />}
            {t(`dashboard.waiting.${campaign.waitingFor}`)}
          </div>
        )}

        <div className="home-hero-actions">
          <Button type="primary" size="large" icon={<PlayCircleOutlined />} onClick={onOpen}>
            {t(`dashboard.hero.${openLabel}`)}
          </Button>
          {isStarted && (
            <Button type="text" size="large" className="home-hero-link" onClick={onView}>
              {t('dashboard.hero.view')}
            </Button>
          )}
        </div>
      </div>

      {character && (
        <aside className="home-hero-side">
          <div>
            <div className="home-hero-label">{t('dashboard.hero.character')}</div>
            <div className="home-hero-name">{character.name}</div>
            <div className="home-hero-detail">
              {[t('dashboard.level', { level: character.level }), character.raceName, character.className]
                .filter(Boolean)
                .join(' · ')}
            </div>
            <div className="home-hp">
              <div className="home-hp-bar" aria-hidden>
                <span style={{ width: `${Math.min(100, (character.hp / Math.max(1, character.maxHp)) * 100)}%` }} />
              </div>
              {t('campaignPlay.header.hp', { hp: character.hp, maxHp: character.maxHp })}
            </div>
          </div>

          {isStarted && (
            <div>
              <div className="home-hero-label">{t('dashboard.hero.quests')}</div>
              {resume && resume.quests.length > 0 ? (
                <ul className="home-hero-quests">
                  {resume.quests.map((quest) => (
                    <li key={quest.id}>
                      <FlagOutlined /> {quest.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="home-hero-detail">{t('dashboard.hero.noQuests')}</div>
              )}
            </div>
          )}
        </aside>
      )}
    </section>
  );
}
