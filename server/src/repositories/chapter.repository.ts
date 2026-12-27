import { Op, QueryTypes, Transaction } from 'sequelize';

// config
import sequelize from '@/config/database';

// models
import { Chapter } from '@/models';

// interfaces
import { CloseChapterRecord, CreateChapterRecord } from '@/interfaces/IChapter';

// The embedding column is a pgvector type: written and searched with SQL, never read into a model
const WITHOUT_EMBEDDING = { exclude: ['narrative_summary_embedding'] };

export interface IChapterRepository {
  create(record: CreateChapterRecord, transaction?: Transaction): Promise<Chapter>;
  findOneById(chapterId: number, transaction?: Transaction): Promise<Chapter | null>;
  /** Oldest first */
  findAllByCampaignId(campaignId: number): Promise<Chapter[]>;
  close(chapterId: number, record: CloseChapterRecord, transaction?: Transaction): Promise<void>;
  linkNext(chapterId: number, nextChapterId: number, transaction?: Transaction): Promise<void>;
  updateEmbedding(chapterId: number, embedding: number[], transaction?: Transaction): Promise<void>;
  /** Closed chapters, closest in meaning first */
  findClosestClosed(campaignId: number, embedding: number[], limit: number): Promise<Chapter[]>;
  /** Closed chapters whose title or summary contains every word, newest first */
  findClosedByText(campaignId: number, words: string[], limit: number): Promise<Chapter[]>;
}

export const toVectorLiteral = (embedding: number[]): string => `[${embedding.join(',')}]`;

export class ChapterRepository implements IChapterRepository {
  async create(record: CreateChapterRecord, transaction?: Transaction): Promise<Chapter> {
    return await Chapter.create(record, { transaction: transaction ?? undefined });
  }

  async findOneById(chapterId: number, transaction?: Transaction): Promise<Chapter | null> {
    return await Chapter.findByPk(chapterId, { attributes: WITHOUT_EMBEDDING, transaction: transaction ?? undefined });
  }

  async findAllByCampaignId(campaignId: number): Promise<Chapter[]> {
    return await Chapter.findAll({
      where: { campaign_id: campaignId },
      attributes: WITHOUT_EMBEDDING,
      order: [['chapter_number', 'ASC']],
    });
  }

  async close(chapterId: number, record: CloseChapterRecord, transaction?: Transaction): Promise<void> {
    await Chapter.update(record, { where: { id: chapterId }, transaction: transaction ?? undefined });
  }

  async linkNext(chapterId: number, nextChapterId: number, transaction?: Transaction): Promise<void> {
    await Chapter.update(
      { next_chapter_id: nextChapterId },
      { where: { id: chapterId }, transaction: transaction ?? undefined }
    );
  }

  async updateEmbedding(chapterId: number, embedding: number[], transaction?: Transaction): Promise<void> {
    await sequelize.query('UPDATE chapters SET narrative_summary_embedding = :embedding::vector WHERE id = :chapterId', {
      replacements: { embedding: toVectorLiteral(embedding), chapterId },
      type: QueryTypes.UPDATE,
      transaction: transaction ?? undefined,
    });
  }

  async findClosestClosed(campaignId: number, embedding: number[], limit: number): Promise<Chapter[]> {
    return await sequelize.query(
      `SELECT id, campaign_id, chapter_number, title, narrative_summary, recap, player_decisions,
              start_turn_number, end_turn_number, closed_at
         FROM chapters
        WHERE campaign_id = :campaignId
          AND closed_at IS NOT NULL
          AND narrative_summary_embedding IS NOT NULL
        ORDER BY narrative_summary_embedding <=> :embedding::vector
        LIMIT :limit`,
      {
        replacements: { campaignId, embedding: toVectorLiteral(embedding), limit },
        model: Chapter,
        mapToModel: true,
      }
    );
  }

  async findClosedByText(campaignId: number, words: string[], limit: number): Promise<Chapter[]> {
    return await Chapter.findAll({
      where: {
        campaign_id: campaignId,
        closed_at: { [Op.ne]: null },
        [Op.and]: words.map((word) => ({
          [Op.or]: [
            { title: { [Op.iLike]: `%${word}%` } },
            { narrative_summary: { [Op.iLike]: `%${word}%` } },
          ],
        })),
      },
      attributes: WITHOUT_EMBEDDING,
      order: [['chapter_number', 'DESC']],
      limit,
    });
  }
}
