import { Transaction } from 'sequelize';

// config
import sequelize from '@/config/database';

// services
import { ICharacterStateService } from '@/services/characterState.service';
import { IClassService } from '@/services/classService';
import { IEquipmentService } from '@/services/equipment.service';
import { IGameStateService } from '@/services/gameState.service';
import { IPlayerActionService } from '@/services/playerAction.service';
import { IRaceService } from '@/services/raceService';
import { ISpellbookService } from '@/services/spellbook.service';

// orchestration
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';

// interfaces
import { ClassDataReturn } from '@/interfaces/IClass';
import {
  CharacterPanelChangeReturn,
  CharacterPanelReturn,
  CharacterProgressionReturn,
  CharacterSheetReturn,
  CharacterSpellbookReturn,
  CreatePlayerActionDTO,
  PlayerActionReturn,
} from '@/interfaces/IPlay';
import { RaceDataReturn } from '@/interfaces/IRace';

// utils
import { EquipmentSlotEnum, GameStatusEnum, PlayerActionTypeEnum, SpellPreparationTypeEnum } from '@/utils/enums';
import { Conflict, NotValid } from '@/utils/exceptions';

const abilityModifier = (score: number): number => Math.floor((score - 10) / 2);
const proficiencyBonusAt = (level: number): number => 2 + Math.floor((Math.max(1, level) - 1) / 4);

/**
 * The character menu of the play page: sheet, inventory, progression and spellbook,
 * and the changes the player makes there without asking the DM.
 */
export interface ICharacterPanelOrchestration {
  getPanel(campaignId: number, accountId: string): Promise<CharacterPanelReturn>;
  equip(campaignId: number, accountId: string, inventoryId: number, slot?: EquipmentSlotEnum): Promise<CharacterPanelChangeReturn>;
  unequip(campaignId: number, accountId: string, inventoryId: number): Promise<CharacterPanelChangeReturn>;
  prepareSpell(campaignId: number, accountId: string, spellId: number, isPrepared: boolean): Promise<CharacterPanelChangeReturn>;
}

export class CharacterPanelOrchestration implements ICharacterPanelOrchestration {
  constructor(
    private campaignContext: ICampaignContextOrchestration,
    private gameStateService: IGameStateService,
    private characterStateService: ICharacterStateService,
    private equipmentService: IEquipmentService,
    private spellbookService: ISpellbookService,
    private classService: IClassService,
    private raceService: IRaceService,
    private playerActionService: IPlayerActionService
  ) {}

  async getPanel(campaignId: number, accountId: string): Promise<CharacterPanelReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    return this.buildPanel(campaignId, characterId);
  }

  async equip(
    campaignId: number,
    accountId: string,
    inventoryId: number,
    slot?: EquipmentSlotEnum
  ): Promise<CharacterPanelChangeReturn> {
    return this.change(campaignId, accountId, async (characterId, transaction) => {
      const result = await this.equipmentService.equip(characterId, inventoryId, slot, transaction);
      return {
        type: PlayerActionTypeEnum.EQUIP_ITEM,
        payload: { inventoryId, subject: result.name, slot: result.slot, replaced: result.replaced },
      };
    });
  }

  async unequip(campaignId: number, accountId: string, inventoryId: number): Promise<CharacterPanelChangeReturn> {
    return this.change(campaignId, accountId, async (characterId, transaction) => {
      const { name } = await this.equipmentService.unequip(characterId, inventoryId, transaction);
      return { type: PlayerActionTypeEnum.UNEQUIP_ITEM, payload: { inventoryId, subject: name } };
    });
  }

  async prepareSpell(
    campaignId: number,
    accountId: string,
    spellId: number,
    isPrepared: boolean
  ): Promise<CharacterPanelChangeReturn> {
    return this.change(campaignId, accountId, async (characterId, transaction) => {
      const sheet = await this.characterStateService.getSheet(characterId, transaction);
      const characterClass = sheet.classId ? await this.classService.getById(sheet.classId, campaignId, transaction) : null;

      if (characterClass?.spellcastingProperties?.preparationType !== SpellPreparationTypeEnum.PREPARED) {
        throw new NotValid('Your class learns its spells; it does not prepare them');
      }

      const { name } = await this.spellbookService.setPrepared(characterId, spellId, isPrepared, transaction);
      return {
        type: isPrepared ? PlayerActionTypeEnum.PREPARE_SPELL : PlayerActionTypeEnum.UNPREPARE_SPELL,
        payload: { spellId, subject: name },
      };
    });
  }

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  /**
   * Runs one change of the player's own, saved as a player action so the DM hears about it next turn.
   * Shares the turn lock: nothing changes while the DM is answering.
   */
  private async change(
    campaignId: number,
    accountId: string,
    apply: (characterId: number, transaction: Transaction) => Promise<Pick<CreatePlayerActionDTO, 'type' | 'payload'>>
  ): Promise<CharacterPanelChangeReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const state = await this.gameStateService.get(campaignId);

    if (state.status !== GameStatusEnum.ACTIVE) {
      throw new Conflict('The adventure has not begun yet');
    }
    if (!(await this.gameStateService.lockTurn(campaignId))) {
      throw new Conflict('Wait for the Dungeon Master to finish');
    }

    let action: PlayerActionReturn;
    try {
      action = await sequelize.transaction(async (transaction) => {
        const { type, payload } = await apply(characterId, transaction);
        return this.playerActionService.record({ campaignId, characterId, type, payload }, transaction);
      });
    } finally {
      await this.gameStateService.unlockTurn(campaignId);
    }

    return { panel: await this.buildPanel(campaignId, characterId), action };
  }

  private async buildPanel(campaignId: number, characterId: number): Promise<CharacterPanelReturn> {
    const sheet = await this.characterStateService.getSheet(characterId);
    const [items, spellbook, characterClass, race] = await Promise.all([
      this.equipmentService.getItems(characterId),
      this.spellbookService.get(characterId),
      sheet.classId ? this.classService.getById(sheet.classId, campaignId) : Promise.resolve(null),
      sheet.raceId ? this.raceService.getById(sheet.raceId, campaignId) : Promise.resolve(null),
    ]);
    const proficiencyBonus = proficiencyBonusAt(sheet.level);

    return {
      sheet: { ...sheet, raceName: race?.name ?? null, className: characterClass?.name ?? null, proficiencyBonus },
      items,
      progression: this.buildProgression(sheet, characterClass, race, proficiencyBonus),
      spellbook: this.buildSpellbook(sheet, characterClass, spellbook, proficiencyBonus),
    };
  }

  private buildProgression(
    sheet: CharacterSheetReturn,
    characterClass: ClassDataReturn | null,
    race: RaceDataReturn | null,
    proficiencyBonus: number
  ): CharacterProgressionReturn {
    const spellcasting = characterClass?.spellcastingProperties ?? null;

    return {
      level: sheet.level,
      proficiencyBonus,
      className: characterClass?.name ?? null,
      classDescription: characterClass?.description ?? null,
      hitDie: characterClass?.hitDie ?? null,
      classFeatures: [...(characterClass?.features ?? [])]
        .sort((first, second) => first.level - second.level)
        .map((feature) => ({ ...feature, isUnlocked: feature.level <= sheet.level })),
      raceName: race?.name ?? null,
      raceTraits: race?.traits ?? [],
      resources: (characterClass?.resources ?? []).map((resource) => {
        const owned = sheet.resources.find((entry) => entry.name.toLowerCase() === resource.name.toLowerCase());
        return {
          name: resource.name,
          description: resource.description,
          current: owned?.current ?? null,
          max: owned?.max ?? null,
          maxPerLevel: resource.maxPerLevel,
          recovery: resource.resourceRecovery,
        };
      }),
      spellcasting: spellcasting && {
        ability: spellcasting.spellcastingAbility,
        preparationType: spellcasting.preparationType,
        spellcastingType: spellcasting.spellcastingType,
        cantripsKnown: spellcasting.maxCantripKnown,
        spellsKnown: spellcasting.maxSpellKnown,
      },
    };
  }

  private buildSpellbook(
    sheet: CharacterSheetReturn,
    characterClass: ClassDataReturn | null,
    spellbook: Awaited<ReturnType<ISpellbookService['get']>>,
    proficiencyBonus: number
  ): CharacterSpellbookReturn | null {
    const spellcasting = characterClass?.spellcastingProperties;
    if (!spellbook || !spellcasting) return null;

    const modifier = abilityModifier(sheet.stats[spellcasting.spellcastingAbility]);

    return {
      ...spellbook,
      ability: spellcasting.spellcastingAbility,
      preparationType: spellcasting.preparationType,
      canPrepare: spellcasting.preparationType === SpellPreparationTypeEnum.PREPARED,
      saveDc: 8 + proficiencyBonus + modifier,
      attackBonus: proficiencyBonus + modifier,
    };
  }
}
