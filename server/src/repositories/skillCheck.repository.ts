import { Transaction } from 'sequelize';

// models
import { SkillCheck } from '@/models';

// interfaces
import { CheckResult, CreateSkillCheckRecord } from '@/interfaces/ICheck';

export interface ISkillCheckRepository {
  create(record: CreateSkillCheckRecord, transaction?: Transaction): Promise<SkillCheck>;
  findOneById(checkId: number, campaignId: number): Promise<SkillCheck | null>;
  /** The one the campaign is still waiting on */
  findOneOpen(campaignId: number): Promise<SkillCheck | null>;
  /** False when it already had a result */
  saveResultIfEmpty(checkId: number, result: CheckResult, transaction?: Transaction): Promise<boolean>;
  markResolved(checkId: number, turnNumber: number, transaction?: Transaction): Promise<void>;
}

export class SkillCheckRepository implements ISkillCheckRepository {
  async create(record: CreateSkillCheckRecord, transaction?: Transaction): Promise<SkillCheck> {
    return await SkillCheck.create(record, { transaction: transaction ?? undefined });
  }

  async findOneById(checkId: number, campaignId: number): Promise<SkillCheck | null> {
    return await SkillCheck.findOne({ where: { id: checkId, campaign_id: campaignId } });
  }

  async findOneOpen(campaignId: number): Promise<SkillCheck | null> {
    return await SkillCheck.findOne({ where: { campaign_id: campaignId, resolved_turn_number: null } });
  }

  async saveResultIfEmpty(checkId: number, result: CheckResult, transaction?: Transaction): Promise<boolean> {
    const [updatedCount] = await SkillCheck.update(
      { result },
      { where: { id: checkId, result: null }, transaction: transaction ?? undefined }
    );
    return updatedCount > 0;
  }

  async markResolved(checkId: number, turnNumber: number, transaction?: Transaction): Promise<void> {
    await SkillCheck.update(
      { resolved_turn_number: turnNumber },
      { where: { id: checkId }, transaction: transaction ?? undefined }
    );
  }
}
