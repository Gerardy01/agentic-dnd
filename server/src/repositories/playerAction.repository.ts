import { Op, Transaction } from 'sequelize';

// models
import { PlayerAction } from '@/models';

// interfaces
import { CreatePlayerActionRecord } from '@/interfaces/IPlay';

export interface IPlayerActionRepository {
  create(record: CreatePlayerActionRecord, transaction?: Transaction): Promise<PlayerAction>;
  findAllPending(campaignId: number): Promise<PlayerAction[]>;
  /** Newest first */
  findLatest(campaignId: number, limit: number): Promise<PlayerAction[]>;
  findAllByTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<PlayerAction[]>;
  assignTurnNumber(ids: number[], turnNumber: number, transaction?: Transaction): Promise<void>;
}

export class PlayerActionRepository implements IPlayerActionRepository {
  async create(record: CreatePlayerActionRecord, transaction?: Transaction): Promise<PlayerAction> {
    return await PlayerAction.create(record, { transaction: transaction ?? undefined });
  }

  async findLatest(campaignId: number, limit: number): Promise<PlayerAction[]> {
    return await PlayerAction.findAll({ where: { campaign_id: campaignId }, order: [['id', 'DESC']], limit });
  }

  async findAllPending(campaignId: number): Promise<PlayerAction[]> {
    return await PlayerAction.findAll({ where: { campaign_id: campaignId, turn_number: null }, order: [['id', 'ASC']] });
  }

  async findAllByTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<PlayerAction[]> {
    return await PlayerAction.findAll({
      where: { campaign_id: campaignId, turn_number: { [Op.between]: [fromTurn, toTurn] } },
      order: [['id', 'ASC']],
    });
  }

  async assignTurnNumber(ids: number[], turnNumber: number, transaction?: Transaction): Promise<void> {
    if (ids.length === 0) return;
    await PlayerAction.update({ turn_number: turnNumber }, { where: { id: ids }, transaction: transaction ?? undefined });
  }
}
