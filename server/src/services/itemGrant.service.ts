import { Transaction } from 'sequelize';

// models
import type { ItemGrant } from '@/models';

// repositories
import { IItemGrantRepository } from '@/repositories/itemGrant.repository';

// interfaces
import { CreateItemGrantDTO, ItemGrantReturn } from '@/interfaces/IPlay';

// utils
import { ItemGrantStatusEnum, ItemSourceEnum } from '@/utils/enums';
import { Conflict, DataNotFound } from '@/utils/exceptions';

export interface IItemGrantService {
  create(data: CreateItemGrantDTO, transaction?: Transaction): Promise<ItemGrantReturn>;
  getById(grantId: number, campaignId: number): Promise<ItemGrantReturn>;
  getPending(campaignId: number): Promise<ItemGrantReturn[]>;
  getByTurnNumbers(campaignId: number, turnNumbers: number[]): Promise<ItemGrantReturn[]>;
  resolve(grantId: number, status: ItemGrantStatusEnum, transaction?: Transaction): Promise<void>;
}

export class ItemGrantService implements IItemGrantService {
  constructor(private itemGrantRepository: IItemGrantRepository) {}

  async create(data: CreateItemGrantDTO, transaction?: Transaction): Promise<ItemGrantReturn> {
    const grant = await this.itemGrantRepository.create(
      {
        campaign_id: data.campaignId,
        character_id: data.characterId,
        poi_id: data.poiId,
        turn_number: data.turnNumber,
        source: data.source,
        items: data.items,
        cost: data.cost,
      },
      transaction
    );

    return this.toReturn(grant);
  }

  async getById(grantId: number, campaignId: number): Promise<ItemGrantReturn> {
    const grant = await this.itemGrantRepository.findOneById(grantId, campaignId);
    if (!grant) {
      throw new DataNotFound('Item offer not found');
    }

    return this.toReturn(grant);
  }

  async getPending(campaignId: number): Promise<ItemGrantReturn[]> {
    const grants = await this.itemGrantRepository.findAllByStatus(campaignId, ItemGrantStatusEnum.PENDING);
    return grants.map((grant) => this.toReturn(grant));
  }

  async getByTurnNumbers(campaignId: number, turnNumbers: number[]): Promise<ItemGrantReturn[]> {
    const grants = await this.itemGrantRepository.findAllByTurnNumbers(campaignId, turnNumbers);
    return grants.map((grant) => this.toReturn(grant));
  }

  /** Only a pending offer can be answered, and only once. */
  async resolve(grantId: number, status: ItemGrantStatusEnum, transaction?: Transaction): Promise<void> {
    const resolved = await this.itemGrantRepository.resolveIfPending(grantId, status, new Date(), transaction);
    if (!resolved) {
      throw new Conflict('This offer was already answered');
    }
  }

  private toReturn(grant: ItemGrant): ItemGrantReturn {
    return {
      id: grant.id,
      poiId: grant.poi_id,
      turnNumber: grant.turn_number,
      source: grant.source as ItemSourceEnum,
      items: grant.items,
      cost: Number(grant.cost),
      status: grant.status as ItemGrantStatusEnum,
    };
  }
}
