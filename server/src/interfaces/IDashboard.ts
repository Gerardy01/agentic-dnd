import { DashboardWaitingEnum } from '@/utils/enums';

export type DashboardCharacterReturn = {
  name: string;
  level: number;
  raceName: string | null;
  className: string | null;
  hp: number;
  maxHp: number;
};

export type DashboardCampaignReturn = {
  id: number;
  name: string;
  worldDescription: string | null;
  /** The adventure has begun, so there is something to continue */
  isStarted: boolean;
  character: DashboardCharacterReturn | null;
  chapter: { number: number; title: string | null } | null;
  placeName: string | null;
  inGameTime: string | null;
  inGameWeather: string | null;
  /** What the game waits for from the player, besides their next message */
  waitingFor: DashboardWaitingEnum | null;
  lastPlayedAt: Date | null;
  createdAt: Date;
};

export type DashboardTotalsReturn = {
  turns: number;
  chapters: number;
  questsCompleted: number;
  battlesWon: number;
  naturalTwenties: number;
};

export type DashboardReturn = {
  /** Last played first, then the ones never played, newest first */
  campaigns: DashboardCampaignReturn[];
  /** Extra detail on the first campaign, when it has been played */
  resume: { lastWords: string | null; quests: { id: number; name: string }[] } | null;
  totals: DashboardTotalsReturn;
};

export type CampaignActivity = { campaignId: number; lastPlayedAt: Date; turns: number };
