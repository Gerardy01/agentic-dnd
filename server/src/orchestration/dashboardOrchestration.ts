// services
import { ICampaignService } from '@/services/campaignService';
import { IDashboardService } from '@/services/dashboard.service';
import { IWorldService } from '@/services/worldService';

// interfaces
import { DashboardReturn } from '@/interfaces/IDashboard';

export interface IDashboardOrchestration {
  getDashboard(accountId: string): Promise<DashboardReturn>;
}

export class DashboardOrchestration implements IDashboardOrchestration {
  constructor(
    private campaignService: ICampaignService,
    private worldService: IWorldService,
    private dashboardService: IDashboardService
  ) {}

  async getDashboard(accountId: string): Promise<DashboardReturn> {
    const campaigns = await this.campaignService.getCampaigns(accountId);
    const worlds = await this.worldService.getWorldsByCampaignIds(campaigns.map((campaign) => campaign.id));

    return await this.dashboardService.getOverview(
      campaigns,
      new Map(worlds.map((world) => [world.campaignId, world.description]))
    );
  }
}
