import { Transaction } from 'sequelize';

// models
import type { PlayerAction } from '@/models';

// repositories
import { IPlayerActionRepository } from '@/repositories/playerAction.repository';

// interfaces
import { CreatePlayerActionDTO, PlayerActionReturn } from '@/interfaces/IPlay';

// utils
import { PlayerActionTypeEnum } from '@/utils/enums';

export interface IPlayerActionService {
  record(data: CreatePlayerActionDTO, transaction?: Transaction): Promise<PlayerActionReturn>;
  getPending(campaignId: number): Promise<PlayerActionReturn[]>;
  /** The latest actions, seen by the DM or not, oldest first */
  getRecent(campaignId: number, limit: number): Promise<PlayerActionReturn[]>;
  getByTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<PlayerActionReturn[]>;
  markSeen(actionIds: number[], turnNumber: number, transaction?: Transaction): Promise<void>;
}

export class PlayerActionService implements IPlayerActionService {
  constructor(private playerActionRepository: IPlayerActionRepository) {}

  async record(data: CreatePlayerActionDTO, transaction?: Transaction): Promise<PlayerActionReturn> {
    const action = await this.playerActionRepository.create(
      { campaign_id: data.campaignId, character_id: data.characterId, type: data.type, payload: data.payload },
      transaction
    );

    return this.toReturn(action);
  }

  async getRecent(campaignId: number, limit: number): Promise<PlayerActionReturn[]> {
    const actions = await this.playerActionRepository.findLatest(campaignId, limit);
    return actions.reverse().map((action) => this.toReturn(action));
  }

  /** Actions the DM has not been told about yet. */
  async getPending(campaignId: number): Promise<PlayerActionReturn[]> {
    const actions = await this.playerActionRepository.findAllPending(campaignId);
    return actions.map((action) => this.toReturn(action));
  }

  async getByTurnRange(campaignId: number, fromTurn: number, toTurn: number): Promise<PlayerActionReturn[]> {
    const actions = await this.playerActionRepository.findAllByTurnRange(campaignId, fromTurn, toTurn);
    return actions.map((action) => this.toReturn(action));
  }

  async markSeen(actionIds: number[], turnNumber: number, transaction?: Transaction): Promise<void> {
    await this.playerActionRepository.assignTurnNumber(actionIds, turnNumber, transaction);
  }

  private toReturn(action: PlayerAction): PlayerActionReturn {
    return {
      id: action.id,
      type: action.type as PlayerActionTypeEnum,
      payload: action.payload,
      turnNumber: action.turn_number,
      createdAt: action.get('createdAt') as Date,
    };
  }
}
