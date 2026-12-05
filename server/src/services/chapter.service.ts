import { Transaction } from 'sequelize';

// repositories
import { IChapterRepository } from '@/repositories/chapter.repository';

export type ChapterReturn = { id: number; number: number; title: string | null };

export interface IChapterService {
  createFirst(campaignId: number, title: string, transaction?: Transaction): Promise<ChapterReturn>;
  findById(chapterId: number): Promise<ChapterReturn | null>;
}

export class ChapterService implements IChapterService {
  constructor(private chapterRepository: IChapterRepository) {}

  async createFirst(campaignId: number, title: string, transaction?: Transaction): Promise<ChapterReturn> {
    const chapter = await this.chapterRepository.create(
      { campaign_id: campaignId, chapter_number: 1, title, narrative_summary: null },
      transaction
    );

    return { id: chapter.id, number: chapter.chapter_number, title: chapter.title };
  }

  async findById(chapterId: number): Promise<ChapterReturn | null> {
    const chapter = await this.chapterRepository.findOneById(chapterId);
    return chapter ? { id: chapter.id, number: chapter.chapter_number, title: chapter.title } : null;
  }
}
