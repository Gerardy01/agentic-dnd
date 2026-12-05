import { Op, Transaction } from 'sequelize';

// models
import { ItemGrant } from '@/models';

// interfaces
import { CreateItemGrantRecord } from '@/interfaces/IPlay';

export interface IItemGrantRepository {
  create(record: CreateItemGrantRecord, transaction?: Transaction): Promise<ItemGrant>;
  findOneById(grantId: number, campaignId: number): Promise<ItemGrant | null>;
  findAllByStatus(campaignId: number, status: string): Promise<ItemGrant[]>;
  findAllByTurnNumbers(campaignId: number, turnNumbers: number[]): Promise<ItemGrant[]>;
  resolveIfPending(grantId: number, status: string, resolvedAt: Date, transaction?: Transaction): Promise<boolean>;
}

export class ItemGrantRepository implements IItemGrantRepository {
  async create(record: CreateItemGrantRecord, transaction?: Transaction): Promise<ItemGrant> {
    return await ItemGrant.create(record, { transaction: transaction ?? undefined });
  }

  async findOneById(grantId: number, campaignId: number): Promise<ItemGrant | null> {
    return await ItemGrant.findOne({ where: { id: grantId, campaign_id: campaignId } });
  }

  async findAllByStatus(campaignId: number, status: string): Promise<ItemGrant[]> {
    return await ItemGrant.findAll({ where: { campaign_id: campaignId, status }, order: [['id', 'ASC']] });
  }

  async findAllByTurnNumbers(campaignId: number, turnNumbers: number[]): Promise<ItemGrant[]> {
    return await ItemGrant.findAll({
      where: { campaign_id: campaignId, turn_number: { [Op.in]: turnNumbers } },
    });
  }

  async resolveIfPending(grantId: number, status: string, resolvedAt: Date, transaction?: Transaction): Promise<boolean> {
    const [updatedCount] = await ItemGrant.update(
      { status, resolved_at: resolvedAt },
      { where: { id: grantId, status: 'pending' }, transaction: transaction ?? undefined }
    );
    return updatedCount > 0;
  }
}
