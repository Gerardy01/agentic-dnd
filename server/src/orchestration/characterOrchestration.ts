import sequelize from '@/config/database';

// services
import { ICharacterService } from '@/services/character.service';
import { ICampaignService } from '@/services/campaignService';
import { IClassService } from '@/services/classService';
import { IRaceService } from '@/services/raceService';
import { ISpellService } from '@/services/spellService';
import { IWorldService } from '@/services/worldService';

// interfaces
import { CharacterDataReturn, CreateCharacterDTO } from '@/interfaces/ICharacter';
import { SpellDataReturn } from '@/interfaces/ISpell';

export interface ICharacterOrchestration {
  getCharacters(campaignId: number, accountId: string): Promise<CharacterDataReturn[]>;
  createCharacter(campaignId: number, accountId: string, data: CreateCharacterDTO): Promise<CharacterDataReturn>;
  /** `description`: the player's own idea of the character, used as the reference when given */
  generateRandomCharacter(campaignId: number, accountId: string, description?: string): Promise<CreateCharacterDTO>;
}

export class CharacterOrchestration implements ICharacterOrchestration {
  constructor(
    private characterService: ICharacterService,
    private campaignService: ICampaignService,
    private classService: IClassService,
    private raceService: IRaceService,
    private spellService: ISpellService,
    private worldService: IWorldService
  ) {}

  async getCharacters(campaignId: number, accountId: string): Promise<CharacterDataReturn[]> {
    // Validate campaign exists and belongs to the authenticated user
    await this.campaignService.getById(campaignId, accountId);

    return this.characterService.getByCampaignId(campaignId);
  }

  /**
   * Creates the character with its traits, resources and spellcasting in one transaction.
   */
  async createCharacter(campaignId: number, accountId: string, data: CreateCharacterDTO): Promise<CharacterDataReturn> {
    await this.campaignService.getById(campaignId, accountId);

    const race = await this.raceService.getById(data.raceId, campaignId);
    const characterClass = await this.classService.getById(data.classId, campaignId);

    const spellLinks = await this.classService.getSpellLinksByClassIds([characterClass.id]);
    const classSpells = await this.spellService.getByIds(spellLinks.map((link) => link.spellId));

    const transaction = await sequelize.transaction();

    try {
      await this.characterService.ensureCampaignHasNoCharacter(campaignId, transaction);

      const character = await this.characterService.create(
        data,
        { campaignId, race, characterClass, classSpells },
        transaction
      );

      await transaction.commit();
      return character;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Drafts a random character for the creation form. Nothing is saved.
   */
  async generateRandomCharacter(
    campaignId: number,
    accountId: string,
    description?: string
  ): Promise<CreateCharacterDTO> {
    const campaign = await this.campaignService.getById(campaignId, accountId);
    await this.characterService.ensureCampaignHasNoCharacter(campaignId);

    const [world, races, classes] = await Promise.all([
      this.worldService.getWorldByCampaignId(campaignId),
      this.raceService.getByCampaignId(campaignId),
      this.classService.getByCampaignId(campaignId),
    ]);

    // Spells are only needed for the spellcasting classes the AI may pick
    const spellcasterIds = classes.filter((cls) => cls.spellcastingProperties).map((cls) => cls.id);
    const spellLinks = await this.classService.getSpellLinksByClassIds(spellcasterIds);
    const spells = await this.spellService.getByIds([...new Set(spellLinks.map((link) => link.spellId))]);
    const spellById = new Map(spells.map((spell) => [spell.id, spell]));

    const spellsByClassId = new Map<number, SpellDataReturn[]>();
    for (const link of spellLinks) {
      const spell = spellById.get(link.spellId);
      if (!spell) continue;

      spellsByClassId.set(link.classId, [...(spellsByClassId.get(link.classId) ?? []), spell]);
    }

    return this.characterService.generateRandom({
      language: campaign.language,
      themePrompt: campaign.themePrompt,
      world,
      races,
      classes,
      spellsByClassId,
      playerDescription: description ?? null,
    });
  }
}
