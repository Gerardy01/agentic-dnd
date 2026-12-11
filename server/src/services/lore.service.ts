// providers
import { IAIProvider } from '@/provider/aiProvider';

// repositories
import { ILoreRepository } from '@/repositories/lore.repository';

// services
import { LoggerService } from '@/services/loggerService';

// interfaces
import { LoreDataReturn } from '@/interfaces/IWorld';

// models
import type { Lore } from '@/models';

export interface ILoreService {
  /**
   * Lore closest in meaning to the query. Lore that has no embedding yet (new, or made before
   * Phase 4) is embedded first. Falls back to matching words when embeddings are unavailable.
   */
  searchRelated(campaignId: number, query: string, limit: number): Promise<LoreDataReturn[]>;
}

export class LoreService implements ILoreService {
  private logger = new LoggerService('LoreService');

  constructor(
    private loreRepository: ILoreRepository,
    private aiProvider: IAIProvider
  ) {}

  async searchRelated(campaignId: number, query: string, limit: number): Promise<LoreDataReturn[]> {
    try {
      await this.embedMissing(campaignId);
      const [embedding] = await this.aiProvider.embed([query]);
      const closest = await this.loreRepository.findClosest(campaignId, embedding, limit);
      if (closest.length > 0) return closest.map((entry) => this.toReturn(entry));
    } catch (error) {
      this.logger.error(`Lore search by meaning failed for campaign ${campaignId}; searching by words:`, error);
    }

    return await this.searchByWords(campaignId, query, limit);
  }

  private async embedMissing(campaignId: number): Promise<void> {
    const missing = await this.loreRepository.findAllWithoutEmbedding(campaignId);
    if (missing.length === 0) return;

    const vectors = await this.aiProvider.embed(missing.map((entry) => `${entry.title}\n${entry.content ?? ''}`));
    for (const [index, entry] of missing.entries()) {
      await this.loreRepository.updateEmbedding(entry.id, vectors[index]);
    }
  }

  private async searchByWords(campaignId: number, query: string, limit: number): Promise<LoreDataReturn[]> {
    const words = query
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => word.length >= 3);
    const lore = await this.loreRepository.findAllByCampaignId(campaignId);

    return lore
      .map((entry) => {
        const text = `${entry.title} ${entry.content ?? ''}`.toLowerCase();
        return { entry, score: words.filter((word) => text.includes(word)).length };
      })
      .filter(({ score }) => score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, limit)
      .map(({ entry }) => this.toReturn(entry));
  }

  private toReturn(entry: Lore): LoreDataReturn {
    return {
      id: entry.id,
      campaignId: entry.campaign_id,
      sourceId: entry.source_id,
      sourceType: entry.source_type,
      title: entry.title,
      content: entry.content,
      createdAt: entry.created_at,
    };
  }
}
