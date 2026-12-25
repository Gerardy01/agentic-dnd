import { DataNotFound } from '@/utils/exceptions';
import { z } from 'zod';
import { Transaction } from 'sequelize';
import { Faction } from '@/models';
import { IFactionRepository } from '@/repositories/faction.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import {
  CreateFactionDTO,
  GenerateFactionDTO,
  FactionDataReturn,
  CreateFactionRecord,
} from '@/interfaces/IFaction';

// ==========================================
// Zod schemas for AI response validation
// ==========================================

const FactionAISchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  reputation: z.string().default('neutral'),
  influence: z.number().min(0).max(100).default(50),
});

const FactionListAISchema = z.object({
  factions: z.array(FactionAISchema).min(1),
});

// ==========================================
// Interface
// ==========================================

export interface IFactionService {
  getLanguageInstruction(): string;
  getFactionPrompt(): string;
  generateFactions(data: GenerateFactionDTO, campaignId: number, onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<FactionDataReturn[]>;
  create(data: CreateFactionDTO, campaignId: number, transaction?: Transaction): Promise<FactionDataReturn>;
  createBulk(data: CreateFactionDTO[], campaignId: number, transaction?: Transaction): Promise<FactionDataReturn[]>;
  getByCampaignId(campaignId: number): Promise<FactionDataReturn[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  update(
    factionId: number,
    campaignId: number,
    changes: { reputation?: string; influence?: number },
    transaction?: Transaction
  ): Promise<void>;
  /** Overwrites the whole row. @throws DataNotFound */
  replace(factionId: number, campaignId: number, data: CreateFactionDTO, transaction?: Transaction): Promise<FactionDataReturn>;
  delete(factionId: number, campaignId: number, transaction?: Transaction): Promise<void>;
}

// ==========================================
// Implementation
// ==========================================

export class FactionService implements IFactionService {
  private logger = new LoggerService('FactionService');

  constructor(
    private factionRepository: IFactionRepository,
    private aiProvider: IAIProvider
  ) { }

  // ------------------------------------------
  // Prompt methods
  // ------------------------------------------

  getLanguageInstruction(): string {
    return loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md');
  }

  getFactionPrompt(): string {
    return loadPrompt('GENERATE_FACTIONS.md');
  }

  // ------------------------------------------
  // AI-powered generation methods
  // ------------------------------------------

  /**
   * Generates the whole faction roster with one AI call: the factions are small (4 fields) and calibrate their
   * reputation, influence and rivalries against each other, so they are written together rather than one by one.
   * Then persists them in bulk.
   */
  async generateFactions(
    data: GenerateFactionDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<FactionDataReturn[]> {
    const worldContext = JSON.stringify(
      {
        name: data.world.name,
        description: data.world.description,
        currencyName: data.world.currencyName,
      },
      null,
      2
    );

    const mapContext = JSON.stringify(
      {
        descriptiveOverview: data.map.descriptiveOverview,
      },
      null,
      2
    );

    const userMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign language: ${data.language}`,
      '',
      'World context:',
      worldContext,
      '',
      'Map context:',
      mapContext,
    ].join('\n');

    onProgress?.({ message: 'Shaping the factions of the world...', current: 0, total: 1 });
    this.logger.info('Requesting faction roster from AI...');
    const factionList = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getFactionPrompt() },
        { role: 'user', content: userMessage },
      ],
      { validate: (raw) => FactionListAISchema.parse(raw) }
    );
    this.logger.info(
      `Generated ${factionList.factions.length} factions: ${factionList.factions.map((f) => `"${f.name}"`).join(', ')}`
    );
    onProgress?.({ message: 'Factions shaped', current: 1, total: 1 });

    const results = await this.createBulk(
      factionList.factions.map((faction) => ({
        name: faction.name,
        description: faction.description,
        reputation: faction.reputation,
        influence: faction.influence,
      })),
      campaignId,
      transaction
    );
    this.logger.success(`Successfully saved ${results.length} factions in bulk`);

    return results;
  }

  async create(data: CreateFactionDTO, campaignId: number, transaction?: Transaction): Promise<FactionDataReturn> {
    const faction = await this.factionRepository.create(this.toRecord(data, campaignId), transaction);

    return this.toReturn(faction);
  }

  async createBulk(data: CreateFactionDTO[], campaignId: number, transaction?: Transaction): Promise<FactionDataReturn[]> {
    if (data.length === 0) return [];

    const factions = await this.factionRepository.bulkCreate(
      data.map((factionData) => this.toRecord(factionData, campaignId)),
      transaction
    );

    return factions.map(f => this.toReturn(f));
  }

  async update(
    factionId: number,
    campaignId: number,
    changes: { reputation?: string; influence?: number },
    transaction?: Transaction
  ): Promise<void> {
    const faction = await this.factionRepository.findOneById(factionId, campaignId);
    if (!faction) {
      throw new DataNotFound(`Faction ${factionId} not found`);
    }

    await this.factionRepository.updateById(factionId, changes, transaction);
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await this.factionRepository.countByCampaignId(campaignId);
  }

  async getByCampaignId(campaignId: number): Promise<FactionDataReturn[]> {
    const factions = await this.factionRepository.findAllByCampaignId(campaignId);

    return factions.map((faction) => this.toReturn(faction));
  }

  private toRecord(data: CreateFactionDTO, campaignId: number): CreateFactionRecord {
    return {
      campaign_id: campaignId,
      name: data.name,
      description: data.description ?? null,
      reputation: data.reputation ?? 'neutral',
      influence: data.influence ?? 50,
    };
  }

  private toReturn(faction: Faction): FactionDataReturn {
    return {
      id: faction.id,
      campaignId: faction.campaign_id,
      name: faction.name,
      description: faction.description,
      reputation: faction.reputation,
      influence: faction.influence,
      createdAt: faction.created_at,
    };
  }

  async replace(factionId: number, campaignId: number, data: CreateFactionDTO, transaction?: Transaction): Promise<FactionDataReturn> {
    const row = await this.requireFaction(factionId, campaignId);
    await this.factionRepository.updateById(factionId, this.toRecord(data, campaignId), transaction);
    await row.reload({ transaction });

    return this.toReturn(row);
  }

  async delete(factionId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await this.requireFaction(factionId, campaignId);
    await this.factionRepository.deleteById(factionId, transaction);
  }

  private async requireFaction(factionId: number, campaignId: number): Promise<Faction> {
    const row = await this.factionRepository.findOneById(factionId, campaignId);
    if (!row) {
      throw new DataNotFound('Faction not found');
    }

    return row;
  }
}
