import { Transaction } from 'sequelize';

// models
import { Chapter } from '@/models';

// interfaces
import { CreateChapterRecord } from '@/interfaces/IPlay';

export interface IChapterRepository {
  create(record: CreateChapterRecord, transaction?: Transaction): Promise<Chapter>;
  findOneById(chapterId: number): Promise<Chapter | null>;
}

export class ChapterRepository implements IChapterRepository {
  async create(record: CreateChapterRecord, transaction?: Transaction): Promise<Chapter> {
    return await Chapter.create(record, { transaction: transaction ?? undefined });
  }

  async findOneById(chapterId: number): Promise<Chapter | null> {
    // The embedding column is a pgvector type and not needed here
    return await Chapter.findByPk(chapterId, { attributes: { exclude: ['narrative_summary_embedding'] } });
  }
}
