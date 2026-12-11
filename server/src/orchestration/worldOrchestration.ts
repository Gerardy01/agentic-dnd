import { AreaWithDetailsReturn, WorldChartReturn } from '@/interfaces/IWorld';
import { IWorldService } from '@/services/worldService';
import { ICampaignService } from '@/services/campaignService';

export interface IWorldOrchestration {
  getAreas(campaignId: number, accountId: string): Promise<AreaWithDetailsReturn[]>;
  /** Null for campaigns whose world map was never charted */
  getChart(campaignId: number, accountId: string): Promise<WorldChartReturn | null>;
}

export class WorldOrchestration implements IWorldOrchestration {
  constructor(
    private worldService: IWorldService,
    private campaignService: ICampaignService
  ) {}

  async getAreas(campaignId: number, accountId: string): Promise<AreaWithDetailsReturn[]> {
    // Validate campaign exists and belongs to the authenticated user
    await this.campaignService.getById(campaignId, accountId);
    return this.worldService.getAreasByCampaignId(campaignId);
  }

  async getChart(campaignId: number, accountId: string): Promise<WorldChartReturn | null> {
    await this.campaignService.getById(campaignId, accountId);
    return this.worldService.getChart(campaignId);
  }
}
