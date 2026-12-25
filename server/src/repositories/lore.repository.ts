import { Op, QueryTypes, Transaction } from 'sequelize';

// config
import sequelize from '@/config/database';

// models
import { Lore } from '@/models';

// interfaces
import { CreateLoreRecord } from '@/interfaces/IWorld';

// repositories
import { toVectorLiteral } from '@/repositories/chapter.repository';

export interface ILoreRepository {
  create(record: CreateLoreRecord, transaction?: Transaction): Promise<Lore>;
  bulkCreate(records: CreateLoreRecord[], transaction?: Transaction): Promise<void>;
  findAllByCampaignIdAndSource(campaignId: number, sourceType: string, sourceIds: number[]): Promise<Lore[]>;
  findAllByCampaignId(campaignId: number): Promise<Lore[]>;
  /** The embedding column is not on the model; it is filled the first time lore is searched */
  findAllWithoutEmbedding(campaignId: number): Promise<Lore[]>;
  updateEmbedding(loreId: number, embedding: number[]): Promise<void>;
  /** Closest in meaning first */
  findClosest(campaignId: number, embedding: number[], limit: number): Promise<Lore[]>;
  deleteBySources(campaignId: number, sourceType: string, sourceIds: number[], transaction?: Transaction): Promise<void>;
}

export class LoreRepository implements ILoreRepository {
  async create(record: CreateLoreRecord, transaction?: Transaction): Promise<Lore> {
    return await Lore.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateLoreRecord[], transaction?: Transaction): Promise<void> {
    await Lore.bulkCreate(records, { transaction: transaction ?? undefined });
  }

  async findAllByCampaignIdAndSource(campaignId: number, sourceType: string, sourceIds: number[]): Promise<Lore[]> {
    return await Lore.findAll({
      where: {
        campaign_id: campaignId,
        source_type: sourceType,
        source_id: {
          [Op.in]: sourceIds,
        },
      },
    });
  }

  async findAllByCampaignId(campaignId: number): Promise<Lore[]> {
    return await Lore.findAll({ where: { campaign_id: campaignId }, order: [['id', 'ASC']] });
  }

  async findAllWithoutEmbedding(campaignId: number): Promise<Lore[]> {
    return await sequelize.query(
      'SELECT id, campaign_id, source_id, source_type, title, content, created_at, updated_at FROM lore WHERE campaign_id = :campaignId AND embedding IS NULL ORDER BY id',
      { replacements: { campaignId }, model: Lore, mapToModel: true }
    );
  }

  async updateEmbedding(loreId: number, embedding: number[]): Promise<void> {
    await sequelize.query('UPDATE lore SET embedding = :embedding::vector WHERE id = :loreId', {
      replacements: { embedding: toVectorLiteral(embedding), loreId },
      type: QueryTypes.UPDATE,
    });
  }

  async findClosest(campaignId: number, embedding: number[], limit: number): Promise<Lore[]> {
    return await sequelize.query(
      `SELECT id, campaign_id, source_id, source_type, title, content, created_at, updated_at
         FROM lore
        WHERE campaign_id = :campaignId AND embedding IS NOT NULL
        ORDER BY embedding <=> :embedding::vector
        LIMIT :limit`,
      { replacements: { campaignId, embedding: toVectorLiteral(embedding), limit }, model: Lore, mapToModel: true }
    );
  }

  async deleteBySources(
    campaignId: number,
    sourceType: string,
    sourceIds: number[],
    transaction?: Transaction
  ): Promise<void> {
    await Lore.destroy({
      where: { campaign_id: campaignId, source_type: sourceType, source_id: { [Op.in]: sourceIds } },
      transaction: transaction ?? undefined,
    });
  }
}
