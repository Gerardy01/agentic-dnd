import { Transaction } from 'sequelize';

// models
import type { Conversation } from '@/models';

// repositories
import { IConversationRepository } from '@/repositories/conversation.repository';

// interfaces
import { CheckCardReturn } from '@/interfaces/ICheck';
import { CombatReportReturn, ConversationReturn, TurnEvent } from '@/interfaces/IPlay';

// utils
import { ConversationRoleEnum } from '@/utils/enums';

export interface IConversationService {
  getRecent(campaignId: number, limit: number): Promise<ConversationReturn[]>;
  getPage(campaignId: number, limit: number, beforeTurn?: number): Promise<{ messages: ConversationReturn[]; hasMore: boolean }>;
  getNextTurnNumber(campaignId: number): Promise<number>;
  /** Oldest first, both ends included */
  getTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<ConversationReturn[]>;
  saveExchange(
    campaignId: number,
    turnNumber: number,
    playerMessage: string | null,
    narration: string,
    events: TurnEvent[],
    transaction?: Transaction,
    check?: CheckCardReturn,
    combat?: CombatReportReturn
  ): Promise<void>;
}

export class ConversationService implements IConversationService {
  constructor(private conversationRepository: IConversationRepository) {}

  /** The latest messages, oldest first. */
  async getRecent(campaignId: number, limit: number): Promise<ConversationReturn[]> {
    const rows = await this.conversationRepository.findLatest(campaignId, limit);
    return rows.reverse().map((row) => this.toReturn(row));
  }

  /** A page of history that never cuts a turn in half. */
  async getPage(
    campaignId: number,
    limit: number,
    beforeTurn?: number
  ): Promise<{ messages: ConversationReturn[]; hasMore: boolean }> {
    const rows = await this.conversationRepository.findLatest(campaignId, limit + 1, beforeTurn);
    const hasMore = rows.length > limit;
    let page = rows.slice(0, limit);

    if (hasMore) {
      const splitTurn = rows[limit].turn_number;
      page = page.filter((row) => row.turn_number !== splitTurn);
    }

    return { messages: page.reverse().map((row) => this.toReturn(row)), hasMore };
  }

  /** The opening narration is turn 0; the player's first message is turn 1. */
  async getNextTurnNumber(campaignId: number): Promise<number> {
    const latest = await this.conversationRepository.findMaxTurnNumber(campaignId);
    return (latest ?? 0) + 1;
  }

  async getTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<ConversationReturn[]> {
    const rows = await this.conversationRepository.findByTurnRange(campaignId, fromTurn, toTurn);
    return rows.map((row) => this.toReturn(row));
  }

  async saveExchange(
    campaignId: number,
    turnNumber: number,
    playerMessage: string | null,
    narration: string,
    events: TurnEvent[],
    transaction?: Transaction,
    check?: CheckCardReturn,
    combat?: CombatReportReturn
  ): Promise<void> {
    const userRecords = playerMessage
      ? [
          {
            campaign_id: campaignId,
            role: ConversationRoleEnum.USER,
            content: playerMessage,
            turn_number: turnNumber,
            metadata: check || combat ? { events: [], ...(check ? { check } : {}), ...(combat ? { combat } : {}) } : null,
          },
        ]
      : [];

    await this.conversationRepository.bulkCreate(
      [
        ...userRecords,
        {
          campaign_id: campaignId,
          role: ConversationRoleEnum.ASSISTANT,
          content: narration,
          turn_number: turnNumber,
          metadata: { events },
        },
      ],
      transaction
    );
  }

  private toReturn(row: Conversation): ConversationReturn {
    return {
      id: row.id,
      role: row.role as ConversationRoleEnum,
      content: row.content,
      turnNumber: row.turn_number,
      events: row.metadata?.events ?? [],
      check: row.metadata?.check ?? null,
      combat: row.metadata?.combat ?? null,
      createdAt: row.get('createdAt') as Date,
    };
  }
}
