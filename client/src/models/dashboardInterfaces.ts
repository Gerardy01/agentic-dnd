import type { DashboardWaitingType } from '@/utils/enums';

export interface DashboardCharacter {
  name: string;
  level: number;
  raceName: string | null;
  className: string | null;
  hp: number;
  maxHp: number;
}

export interface DashboardCampaign {
  id: number;
  name: string;
  worldDescription: string | null;
  /** The adventure has begun, so there is something to continue */
  isStarted: boolean;
  character: DashboardCharacter | null;
  chapter: { number: number; title: string | null } | null;
  placeName: string | null;
  inGameTime: string | null;
  inGameWeather: string | null;
  waitingFor: DashboardWaitingType | null;
  lastPlayedAt: string | null;
  createdAt: string;
}

export interface DashboardResume {
  /** The end of the DM's last narration */
  lastWords: string | null;
  quests: { id: number; name: string }[];
}

export interface DashboardTotals {
  turns: number;
  chapters: number;
  questsCompleted: number;
  battlesWon: number;
  naturalTwenties: number;
}

export interface DashboardData {
  /** Last played first, then the ones never played, newest first */
  campaigns: DashboardCampaign[];
  /** About the first campaign, when it has been played */
  resume: DashboardResume | null;
  totals: DashboardTotals;
}
