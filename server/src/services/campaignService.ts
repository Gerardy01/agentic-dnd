import { Transaction } from 'sequelize';
import { ICampaignRepository } from '@/repositories/campaign.repository';
import { ICampaignGameStateRepository } from '@/repositories/campaignGameState.repository';
import { DataNotFound } from '@/utils/exceptions';
import { CampaignModeEnum } from '@/utils/enums';
import { ICryptProvider } from '@/provider/cryptProvider';
import {
  CreateCampaignDTO,
  CreateCampaignGameStateDTO,
  CampaignDataReturn,
  CampaignGameStateDataReturn,
} from '@/interfaces/ICampaign';

export interface ICampaignService {
  create(data: CreateCampaignDTO, accountId: string, transaction?: Transaction): Promise<CampaignDataReturn>;
  createGameState(data: CreateCampaignGameStateDTO, transaction?: Transaction): Promise<CampaignGameStateDataReturn>;
  getById(campaignId: number, accountId: string): Promise<CampaignDataReturn>;
  getCampaigns(accountId: string): Promise<CampaignDataReturn[]>;
  getActiveCampaignIds(campaignIds: number[]): Promise<Set<number>>;
  deleteCampaign(campaignId: number, accountId: string): Promise<void>;
  generateProcessId(): string;
}

export class CampaignService implements ICampaignService {
  constructor(
    private campaignRepository: ICampaignRepository,
    private campaignGameStateRepository: ICampaignGameStateRepository,
    private cryptProvider: ICryptProvider
  ) {}

  generateProcessId(): string {
    return this.cryptProvider.randomUUID();
  }

  async create(data: CreateCampaignDTO, accountId: string, transaction?: Transaction): Promise<CampaignDataReturn> {
    const campaign = await this.campaignRepository.create(
      {
        account_id: accountId,
        name: data.name,
        theme_prompt: data.themePrompt,
        language: data.language ?? 'en',
        source_blueprint_id: data.sourceBlueprintId ?? null,
      },
      transaction
    );

    return {
      id: campaign.id,
      accountId: campaign.account_id,
      name: campaign.name,
      themePrompt: campaign.theme_prompt,
      language: campaign.language,
      sourceBlueprintId: campaign.source_blueprint_id,
      createdAt: campaign.created_at,
    };
  }

  async createGameState(data: CreateCampaignGameStateDTO, transaction?: Transaction): Promise<CampaignGameStateDataReturn> {
    const gameState = await this.campaignGameStateRepository.create(
      {
        campaign_id: data.campaignId,
        mode: data.mode ?? CampaignModeEnum.NARRATIVE,
        party_level: data.partyLevel ?? 1,
        short_rest_count: data.shortRestCount ?? 2,
        in_game_time: data.inGameTime ?? null,
        in_game_weather: data.inGameWeather ?? null,
        current_poi_id: data.currentPoiId ?? null,
        chapter_summary: data.chapterSummary ?? null,
        position: data.position ?? null,
      },
      transaction
    );

    return {
      id: gameState.id,
      campaignId: gameState.campaign_id,
      mode: gameState.mode,
      partyLevel: gameState.party_level,
      shortRestCount: gameState.short_rest_count,
      inGameTime: gameState.in_game_time,
      inGameWeather: gameState.in_game_weather,
      currentPoiId: gameState.current_poi_id,
      chapterSummary: gameState.chapter_summary,
      position: gameState.position,
      updatedAt: gameState.updated_at,
    };
  }

  async getById(campaignId: number, accountId: string): Promise<CampaignDataReturn> {
    const campaign = await this.campaignRepository.findOneById(campaignId, accountId);

    if (!campaign) {
      throw new DataNotFound('Campaign not found');
    }

    return {
      id: campaign.id,
      accountId: campaign.account_id,
      name: campaign.name,
      themePrompt: campaign.theme_prompt,
      language: campaign.language,
      sourceBlueprintId: campaign.source_blueprint_id,
      createdAt: campaign.created_at,
    };
  }

  async getCampaigns(accountId: string): Promise<CampaignDataReturn[]> {
    const campaigns = await this.campaignRepository.findAllByAccountId(accountId);

    return campaigns.map((campaign) => ({
      id: campaign.id,
      accountId: campaign.account_id,
      name: campaign.name,
      themePrompt: campaign.theme_prompt,
      language: campaign.language,
      sourceBlueprintId: campaign.source_blueprint_id,
      createdAt: campaign.created_at,
    }));
  }

  /**
   * A campaign counts as active once any play-state field has been set, i.e. the adventure has started.
   */
  async getActiveCampaignIds(campaignIds: number[]): Promise<Set<number>> {
    if (campaignIds.length === 0) {
      return new Set();
    }

    const gameStates = await this.campaignGameStateRepository.findAllByCampaignIds(campaignIds);

    return new Set(
      gameStates
        .filter(
          (gameState) =>
            gameState.in_game_time !== null ||
            gameState.in_game_weather !== null ||
            gameState.current_poi_id !== null ||
            gameState.chapter_summary !== null ||
            gameState.position !== null
        )
        .map((gameState) => gameState.campaign_id)
    );
  }

  async deleteCampaign(campaignId: number, accountId: string): Promise<void> {
    const campaign = await this.campaignRepository.findOneById(campaignId, accountId);

    if (!campaign) {
      throw new DataNotFound('Campaign not found');
    }

    await this.campaignRepository.delete(campaign);
  }
}


