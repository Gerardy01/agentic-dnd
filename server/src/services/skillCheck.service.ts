import { Transaction } from 'sequelize';

// models
import type { SkillCheck } from '@/models';

// repositories
import { ISkillCheckRepository } from '@/repositories/skillCheck.repository';

// interfaces
import { CheckCardReturn, RequestedCheck, SkillCheckReturn } from '@/interfaces/ICheck';
import { CharacterSheetReturn } from '@/interfaces/IPlay';

// constants
import { AbilityKey } from '@/constants/dndRules';

// utils
import { breakDownCheck, rollCheck } from '@/utils/checkRules';
import { CheckKindEnum, RollModeEnum } from '@/utils/enums';
import { Conflict, DataNotFound } from '@/utils/exceptions';

export interface ISkillCheckService {
  request(
    campaignId: number,
    characterId: number,
    turnNumber: number,
    check: RequestedCheck,
    transaction?: Transaction
  ): Promise<void>;
  /** The check the campaign is waiting on, or null */
  getOpen(campaignId: number): Promise<SkillCheckReturn | null>;
  getById(checkId: number, campaignId: number): Promise<SkillCheckReturn>;
  /** Rolls the dice once; asking again returns the same result */
  roll(checkId: number, campaignId: number, sheet: CharacterSheetReturn): Promise<SkillCheckReturn>;
  /** The check as the player sees it: its result once rolled, otherwise their current bonus */
  describe(check: SkillCheckReturn, sheet: CharacterSheetReturn): CheckCardReturn;
  resolve(checkId: number, turnNumber: number, transaction?: Transaction): Promise<void>;
}

export class SkillCheckService implements ISkillCheckService {
  constructor(private skillCheckRepository: ISkillCheckRepository) {}

  async request(
    campaignId: number,
    characterId: number,
    turnNumber: number,
    check: RequestedCheck,
    transaction?: Transaction
  ): Promise<void> {
    await this.skillCheckRepository.create(
      { campaign_id: campaignId, character_id: characterId, turn_number: turnNumber, ...check },
      transaction
    );
  }

  async getOpen(campaignId: number): Promise<SkillCheckReturn | null> {
    const row = await this.skillCheckRepository.findOneOpen(campaignId);
    return row ? this.toReturn(row) : null;
  }

  async getById(checkId: number, campaignId: number): Promise<SkillCheckReturn> {
    const row = await this.skillCheckRepository.findOneById(checkId, campaignId);
    if (!row) throw new DataNotFound(`Check ${checkId} not found`);

    return this.toReturn(row);
  }

  async roll(checkId: number, campaignId: number, sheet: CharacterSheetReturn): Promise<SkillCheckReturn> {
    const check = await this.getById(checkId, campaignId);
    if (check.resolvedTurnNumber !== null) throw new Conflict('That check is already over');
    if (check.result) return check;

    const breakdown = breakDownCheck(check, sheet);
    await this.skillCheckRepository.saveResultIfEmpty(checkId, { ...breakdown, ...rollCheck(breakdown, check.dc) });

    // Read back: if two requests rolled at once, only the first result counts
    return await this.getById(checkId, campaignId);
  }

  describe(check: SkillCheckReturn, sheet: CharacterSheetReturn): CheckCardReturn {
    const subject = {
      id: check.id,
      kind: check.kind,
      skill: check.skill,
      ability: check.ability,
      reason: check.reason,
    };
    if (!check.result) return { ...subject, ...breakDownCheck(check, sheet), roll: null };

    const { dice, kept, total, outcome, ...breakdown } = check.result;
    return { ...subject, ...breakdown, roll: { dice, kept, total, outcome, dc: check.dc } };
  }

  async resolve(checkId: number, turnNumber: number, transaction?: Transaction): Promise<void> {
    await this.skillCheckRepository.markResolved(checkId, turnNumber, transaction);
  }

  private toReturn(row: SkillCheck): SkillCheckReturn {
    return {
      id: row.id,
      kind: row.kind as CheckKindEnum,
      skill: row.skill,
      ability: row.ability as AbilityKey,
      dc: row.dc,
      mode: row.mode as RollModeEnum,
      reason: row.reason,
      result: row.result,
      resolvedTurnNumber: row.resolved_turn_number,
    };
  }
}
