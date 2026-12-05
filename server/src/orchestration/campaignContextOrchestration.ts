// services
import { ICampaignService } from '@/services/campaignService';
import { ICharacterService } from '@/services/character.service';
import { ICharacterStateService } from '@/services/characterState.service';
import { IClassService } from '@/services/classService';
import { IRaceService } from '@/services/raceService';
import { ISpellbookService } from '@/services/spellbook.service';
import { IWorldService } from '@/services/worldService';

// agent
import { CampaignContext } from '@/orchestration/agent/contextBuilder';

// utils
import { NotValid } from '@/utils/exceptions';

export type PlayableCampaign = {
  campaignId: number;
  characterId: number;
};

/**
 * The checks and the loading every play use case starts with.
 */
export interface ICampaignContextOrchestration {
  requirePlayable(campaignId: number, accountId: string): Promise<PlayableCampaign>;
  load(campaignId: number, accountId: string): Promise<CampaignContext>;
}

export class CampaignContextOrchestration implements ICampaignContextOrchestration {
  constructor(
    private campaignService: ICampaignService,
    private characterService: ICharacterService,
    private characterStateService: ICharacterStateService,
    private classService: IClassService,
    private raceService: IRaceService,
    private worldService: IWorldService,
    private spellbookService: ISpellbookService
  ) {}

  /** The campaign belongs to this account and has a character. */
  async requirePlayable(campaignId: number, accountId: string): Promise<PlayableCampaign> {
    await this.campaignService.getById(campaignId, accountId);

    // Solo play: the campaign holds a single player character
    const [character] = await this.characterService.getByCampaignId(campaignId);
    if (!character) {
      throw new NotValid('Create a character before playing this campaign');
    }

    return { campaignId, characterId: character.id };
  }

  async load(campaignId: number, accountId: string): Promise<CampaignContext> {
    const { characterId } = await this.requirePlayable(campaignId, accountId);
    const [campaign, world, character, classes, races, spellbook] = await Promise.all([
      this.campaignService.getById(campaignId, accountId),
      this.worldService.getWorldByCampaignId(campaignId),
      this.characterStateService.getSheet(characterId),
      this.classService.getByCampaignId(campaignId),
      this.raceService.getByCampaignId(campaignId),
      this.spellbookService.get(characterId),
    ]);

    return {
      name: campaign.name,
      themePrompt: campaign.themePrompt ?? '',
      language: campaign.language,
      world,
      character,
      raceName: races.find((race) => race.id === character.raceId)?.name ?? null,
      className: classes.find((entry) => entry.id === character.classId)?.name ?? null,
      spellbook,
    };
  }
}
