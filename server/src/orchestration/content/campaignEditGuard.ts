// orchestration
import type { IContentGuard } from '@/orchestration/content/contentOrchestration';

// services
import { ICampaignService } from '@/services/campaignService';
import { IGameStateService } from '@/services/gameState.service';
import { IGenerationTrackerService } from '@/services/generationTrackerService';

// interfaces
import { BlueprintDataReturn } from '@/interfaces/IWorkshop';

// utils
import { GameStatusEnum } from '@/utils/enums';
import { Conflict } from '@/utils/exceptions';

/** A failed opening told no story yet, so the campaign counts as not started */
const EDITABLE_STATUSES = [GameStatusEnum.NOT_STARTED, GameStatusEnum.START_FAILED];

export interface ICampaignEditGuard extends IContentGuard {
  isEditable(campaignId: number, accountId: string): Promise<boolean>;
}

/** The content of a campaign can be edited until its adventure starts, and not while the AI is writing it. */
export class CampaignEditGuard implements ICampaignEditGuard {
  constructor(
    private campaignService: ICampaignService,
    private gameStateService: IGameStateService,
    private generationTrackerService: IGenerationTrackerService
  ) {}

  async get(campaignId: number, accountId: string): Promise<BlueprintDataReturn> {
    const campaign = await this.campaignService.getById(campaignId, accountId);
    if (this.isGenerating(campaignId, accountId)) {
      throw new Conflict('This campaign is still being generated. Wait until it is done.');
    }
    if (!(await this.isBeforeStart(campaignId))) {
      throw new Conflict('The adventure has already begun, so this campaign can no longer be edited');
    }

    return campaign;
  }

  async isEditable(campaignId: number, accountId: string): Promise<boolean> {
    return !this.isGenerating(campaignId, accountId) && (await this.isBeforeStart(campaignId));
  }

  private isGenerating(campaignId: number, accountId: string): boolean {
    return this.generationTrackerService.getActive(accountId)?.campaignId === campaignId;
  }

  private async isBeforeStart(campaignId: number): Promise<boolean> {
    return EDITABLE_STATUSES.includes((await this.gameStateService.get(campaignId)).status);
  }
}
