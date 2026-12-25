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
import { ISkillCheckService } from '@/services/skillCheck.service';
import { ICombatService } from '@/services/combat.service';
import { ISpellbookService } from '@/services/spellbook.service';

// orchestration
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';

// interfaces
import { ClassDataReturn } from '@/interfaces/IClass';
import {
  CharacterPanelChangeReturn,
  CharacterPanelReturn,
  CharacterProgressionReturn,
  CharacterResourcesReturn,
  RestReturn,
  CharacterSheetReturn,
  CharacterSpellbookReturn,
  CreatePlayerActionDTO,
  PlayerActionReturn,
} from '@/interfaces/IPlay';
import { RaceDataReturn } from '@/interfaces/IRace';

// utils
import { abilityModifier, proficiencyBonusAt } from '@/utils/checkRules';
import { EquipmentSlotEnum, GameStatusEnum, PlayerActionTypeEnum, RestTypeEnum, SpellPreparationTypeEnum } from '@/utils/enums';
import { hitDiceRecoveredOnLongRest } from '@/utils/restRules';
import { Conflict, NotValid } from '@/utils/exceptions';


/**
 * The character menu of the play page: sheet, inventory, progression and spellbook,
 * and the changes the player makes there without asking the DM.
 */
export interface ICharacterPanelOrchestration {
  getPanel(campaignId: number, accountId: string): Promise<CharacterPanelReturn>;
  equip(campaignId: number, accountId: string, inventoryId: number, slot?: EquipmentSlotEnum): Promise<CharacterPanelChangeReturn>;
  unequip(campaignId: number, accountId: string, inventoryId: number): Promise<CharacterPanelChangeReturn>;
  prepareSpell(campaignId: number, accountId: string, spellId: number, isPrepared: boolean): Promise<CharacterPanelChangeReturn>;
  /** A rest the player takes: everything it gives back is applied at once, and the DM hears about it next turn. */
  rest(campaignId: number, accountId: string, type: RestTypeEnum, hitDiceToSpend: number): Promise<CharacterPanelChangeReturn>;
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
    private playerActionService: IPlayerActionService,
    private skillCheckService: ISkillCheckService,
    private combatService: ICombatService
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

  async rest(
    campaignId: number,
    accountId: string,
    type: RestTypeEnum,
    hitDiceToSpend: number
  ): Promise<CharacterPanelChangeReturn> {
    if (type === RestTypeEnum.LONG && hitDiceToSpend > 0) {
      throw new NotValid('Hit dice are spent on a short rest');
    }
    if (await this.skillCheckService.getOpen(campaignId)) {
      throw new Conflict('Settle the roll the Dungeon Master is waiting for before resting');
    }
    if (await this.combatService.getUnresolved(campaignId)) {
      throw new Conflict('You cannot rest in the middle of a fight');
    }

    let rest: RestReturn | undefined;
    const change = await this.change(campaignId, accountId, async (characterId, transaction) => {
      rest = await this.applyRest(campaignId, characterId, type, hitDiceToSpend, transaction);

      return {
        type: type === RestTypeEnum.LONG ? PlayerActionTypeEnum.LONG_REST : PlayerActionTypeEnum.SHORT_REST,
        payload: { recovered: this.describeRest(rest) },
      };
    });

    return { ...change, rest };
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

  private async applyRest(
    campaignId: number,
    characterId: number,
    type: RestTypeEnum,
    hitDiceToSpend: number,
    transaction: Transaction
  ): Promise<RestReturn> {
    const isLong = type === RestTypeEnum.LONG;
    const before = await this.characterStateService.getSheet(characterId, transaction);
    const characterClass = before.classId ? await this.classService.getById(before.classId, campaignId, transaction) : null;

    let spent = { rolls: [] as number[], healed: 0 };
    if (!isLong && hitDiceToSpend > 0) {
      if (!characterClass) throw new NotValid('Without a class there are no hit dice to spend');
      spent = await this.characterStateService.spendHitDice(characterId, hitDiceToSpend, characterClass.hitDie, transaction);
    }
    if (isLong) {
      await this.characterStateService.changeHp(characterId, before.maxHp - before.hp, transaction);
    }
    const hitDiceRecovered = isLong ? await this.characterStateService.recoverHitDice(characterId, transaction) : 0;

    const resources = await this.characterStateService.recoverResources(
      characterId,
      type,
      (characterClass?.resources ?? []).map((resource) => ({ name: resource.name, recovery: resource.resourceRecovery })),
      transaction
    );
    const exhaustion = isLong ? await this.characterStateService.reduceExhaustion(characterId, transaction) : null;

    const spellSlotsRestored = await this.restoreSlots(characterId, characterClass, isLong, transaction);

    const after = await this.characterStateService.getSheet(characterId, transaction);
    return {
      type,
      hp: { before: before.hp, after: after.hp, max: after.maxHp },
      hitDice: {
        spent: spent.rolls.length,
        rolls: spent.rolls,
        healed: spent.healed,
        recovered: hitDiceRecovered,
        remaining: after.level - after.hitDiceUsed,
        total: after.level,
      },
      spellSlotsRestored,
      resources,
      exhaustion,
    };
  }

  /** A long rest returns every slot; a short rest only the slots of pact magic. True when something came back. */
  private async restoreSlots(
    characterId: number,
    characterClass: ClassDataReturn | null,
    isLong: boolean,
    transaction: Transaction
  ): Promise<boolean> {
    const isPactMagic = characterClass?.spellcastingProperties?.spellcastingType === 'pact_magic';
    if (!isLong && !isPactMagic) return false;

    const spellbook = await this.spellbookService.get(characterId, transaction);
    if (!spellbook || !spellbook.slots.some((slot) => slot.used > 0)) return false;

    await this.spellbookService.restoreSlots(characterId, undefined, undefined, transaction);
    return true;
  }

  /** What the rest gave back, as one line for the DM and the chat. */
  private describeRest(rest: RestReturn): string {
    const parts: string[] = [];

    if (rest.hp.after !== rest.hp.before) parts.push(`HP ${rest.hp.before} to ${rest.hp.after}/${rest.hp.max}`);
    if (rest.hitDice.spent > 0) parts.push(`spent ${rest.hitDice.spent} hit dice (rolled ${rest.hitDice.rolls.join(', ')})`);
    if (rest.hitDice.recovered > 0) parts.push(`${rest.hitDice.recovered} hit dice back`);
    if (rest.spellSlotsRestored) parts.push('spell slots');
    parts.push(...rest.resources.map((resource) => `${resource.name} ${resource.after}/${resource.max}`));
    if (rest.exhaustion) parts.push(`exhaustion ${rest.exhaustion.from} to ${rest.exhaustion.to}`);

    return parts.length > 0 ? parts.join(', ') : 'nothing needed restoring';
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
      resources: this.buildResources(sheet, characterClass, spellbook),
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
      spellcasting: spellcasting && {
        ability: spellcasting.spellcastingAbility,
        preparationType: spellcasting.preparationType,
        spellcastingType: spellcasting.spellcastingType,
        cantripsKnown: spellcasting.maxCantripKnown,
        spellsKnown: spellcasting.maxSpellKnown,
      },
    };
  }

  private buildResources(
    sheet: CharacterSheetReturn,
    characterClass: ClassDataReturn | null,
    spellbook: Awaited<ReturnType<ISpellbookService['get']>>
  ): CharacterResourcesReturn {
    return {
      hitDie: characterClass?.hitDie ?? null,
      hitDiceTotal: sheet.level,
      hitDiceRemaining: sheet.level - sheet.hitDiceUsed,
      hasSpellSlots: Boolean(spellbook && spellbook.slots.length > 0),
      slotsReturnOnShortRest: characterClass?.spellcastingProperties?.spellcastingType === 'pact_magic',
      // Only what the character has; a resource a later level unlocks is not shown yet
      entries: (characterClass?.resources ?? []).flatMap((resource) => {
        const owned = sheet.resources.find((entry) => entry.name.toLowerCase() === resource.name.toLowerCase());
        if (!owned) return [];

        return [
          {
            name: resource.name,
            description: resource.description,
            current: owned.current,
            max: owned.max,
            recovery: resource.resourceRecovery,
          },
        ];
      }),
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
