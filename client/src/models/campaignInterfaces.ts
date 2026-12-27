import type { GenerationType } from '@/utils/enums';

export interface CreateCampaignDTO {
  name: string;
  themePrompt: string;
  language?: string;
}

export type CampaignSuccessParameter = {
  world: boolean;
  factions: boolean;
  areas: boolean;
  pois: boolean;
  classes: boolean;
  races: boolean;
  npcs: boolean;
  items: boolean;
  spells: boolean;
};

export type CampaignDataReturn = {
  id: number;
  accountId: string;
  name: string;
  themePrompt: string | null;
  language: string;
  createdAt: string;
  successParameter?: CampaignSuccessParameter;
};

export type CampaignListReturn = {
  id: number;
  accountId: string;
  name: string;
  themePrompt: string | null;
  language: string;
  worldDescription: string | null;
  isActive: boolean;
  createdAt: string;
  successParameter?: CampaignSuccessParameter;
  /** Only on a single campaign: its adventure has not started, so its content may be changed */
  isEditable?: boolean;
};

export type Campaign = {
  id: number;
  accountId: string;
  name: string;
  themePrompt: string | null;
  language: string;
  createdAt: string;
  status?: string;
};

export type CampaignCountsReturn = {
  areas: number;
  pois: number;
  factions: number;
  classes: number;
  races: number;
  npcs: number;
  items: number;
  spells: number;
};

export type InitiateCampaignReturn = {
  processId: string;
};

export type ActiveGenerationReturn = {
  processId: string;
  type: GenerationType;
  /** Null while a create generation has not committed its campaign yet */
  campaignId: number | null;
  startedAt: string;
};

export interface CampaignSSESubProgress {
  message: string;
  current: number;
  total: number;
}

export interface CampaignSSEStepEvent {
  type: 'step';
  /** Step that sent this event; several steps may run at the same time */
  step: string;
  message: string;
  /** Number of the step being worked on next: finished steps + 1 */
  current: number;
  total: number;
  /** Overall completion of every step together, 0-100 */
  percent: number;
  /** What the running step is doing right now (e.g. which class of the roster is being generated) */
  sub?: CampaignSSESubProgress;
}

export interface CampaignSSECompleteEvent {
  type: 'complete';
  message: string;
  data: CampaignDataReturn;
}

export interface CampaignSSEErrorEvent {
  type: 'error';
  message: string;
}

export type CampaignSSEEvent =
  | CampaignSSEStepEvent
  | CampaignSSECompleteEvent
  | CampaignSSEErrorEvent;

