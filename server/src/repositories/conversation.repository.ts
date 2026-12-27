import { Op, Transaction } from 'sequelize';

// models
import { Conversation } from '@/models';

// interfaces
import { CreateConversationRecord } from '@/interfaces/IPlay';

export interface IConversationRepository {
  bulkCreate(records: CreateConversationRecord[], transaction?: Transaction): Promise<void>;
  findLatest(campaignId: number, limit: number, beforeTurn?: number): Promise<Conversation[]>;
  findMaxTurnNumber(campaignId: number): Promise<number | null>;
  /** Oldest first, both ends included */
  findByTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<Conversation[]>;
}

export class ConversationRepository implements IConversationRepository {
  async bulkCreate(records: CreateConversationRecord[], transaction?: Transaction): Promise<void> {
    await Conversation.bulkCreate(records, { transaction: transaction ?? undefined });
  }

  /** Newest first. */
  async findLatest(campaignId: number, limit: number, beforeTurn?: number): Promise<Conversation[]> {
    return await Conversation.findAll({
      where: {
        campaign_id: campaignId,
        ...(beforeTurn !== undefined ? { turn_number: { [Op.lt]: beforeTurn } } : {}),
      },
      order: [
        ['turn_number', 'DESC'],
        ['id', 'DESC'],
      ],
      limit,
    });
  }

  async findMaxTurnNumber(campaignId: number): Promise<number | null> {
    return await Conversation.max<number | null, Conversation>('turn_number', { where: { campaign_id: campaignId } });
  }

  async findByTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<Conversation[]> {
    return await Conversation.findAll({
      where: { campaign_id: campaignId, turn_number: { [Op.between]: [fromTurn, toTurn] } },
      order: [
        ['turn_number', 'ASC'],
        ['id', 'ASC'],
      ],
    });
  }
}
