import { z } from 'zod';
import { Transaction } from 'sequelize';
import { Race } from '@/models';
import { IRaceRepository } from '@/repositories/race.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { alignBatchDetails, splitIntoBatches } from '@/utils/batchDetailAlignment';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import { DataNotFound } from '@/utils/exceptions';
import {
  CreateRaceDTO,
  GenerateRacesDTO,
  RaceDataReturn,
  CreateRaceRecord,
} from '@/interfaces/IRace';

// ==========================================
// Zod schemas for AI response validation
// ==========================================

const RaceStubAISchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(1000),
});

const RaceBriefListAISchema = z.object({
  races: z.array(RaceStubAISchema).min(1),
});

const RaceTraitItemAISchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(2500),
  type: z.enum(['passive', 'active']),
});

const RaceDetailAISchema = z.object({
  index: z.number().int().min(0),
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(3000),
  speed: z.number().int().positive(),
  languages: z.array(z.string().min(1)).default(['Common']),
  traits: z.array(RaceTraitItemAISchema).default([]),
});

// How many races one detail call expands
const RACE_DETAIL_BATCH_SIZE = 4;

const RaceDetailBatchAISchema = z.object({
  races: z.array(RaceDetailAISchema).min(1).max(RACE_DETAIL_BATCH_SIZE),
});

type RaceStubAI = z.infer<typeof RaceStubAISchema>;

// ==========================================
// Interface
// ==========================================

export interface IRaceService {
  getLanguageInstruction(): string;
  getRaceBriefPrompt(): string;
  getRaceDetailPrompt(): string;
  generateRaces(data: GenerateRacesDTO, campaignId: number, onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<RaceDataReturn[]>;
  create(data: CreateRaceDTO, campaignId: number, transaction?: Transaction): Promise<RaceDataReturn>;
  createBulk(data: CreateRaceDTO[], campaignId: number, transaction?: Transaction): Promise<RaceDataReturn[]>;
  getByCampaignId(campaignId: number): Promise<RaceDataReturn[]>;
  getById(raceId: number, campaignId: number, transaction?: Transaction): Promise<RaceDataReturn>;
  countByCampaignId(campaignId: number): Promise<number>;
  /** Overwrites the whole row. @throws DataNotFound */
  replace(raceId: number, campaignId: number, data: CreateRaceDTO, transaction?: Transaction): Promise<RaceDataReturn>;
  delete(raceId: number, campaignId: number, transaction?: Transaction): Promise<void>;
}

// ==========================================
// Implementation
// ==========================================

export class RaceService implements IRaceService {
  private logger = new LoggerService('RaceService');

  constructor(
    private raceRepository: IRaceRepository,
    private aiProvider: IAIProvider
  ) {}

  // ------------------------------------------
  // Prompt methods
  // ------------------------------------------

  getLanguageInstruction(): string {
    return loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md');
  }

  getRaceBriefPrompt(): string {
    return loadPrompt('GENERATE_RACE_BRIEF.md');
  }

  getRaceDetailPrompt(): string {
    return loadPrompt('GENERATE_RACE_DETAILED.md');
  }

  // ------------------------------------------
  // AI-powered generation methods
  // ------------------------------------------

  /**
   * Generates races in three phases:
   * 1. One brief call returns the race stubs (name + description).
   * 2. The stubs are expanded RACE_DETAIL_BATCH_SIZE per AI call, with every batch call running concurrently.
   * 3. All races are persisted in bulk.
   */
  async generateRaces(
    data: GenerateRacesDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<RaceDataReturn[]> {
    const briefSystemPrompt = this.getRaceBriefPrompt();

    const worldContext = JSON.stringify(
      {
        name: data.world.name,
        description: data.world.description,
        currencyName: data.world.currencyName,
      },
      null,
      2
    );

    const briefUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign language: ${data.language}`,
      '',
      'World context:',
      worldContext,
    ].join('\n');

    onProgress?.({ message: 'Drafting the race roster...', current: 0, total: 1 });
    this.logger.info('Requesting brief race list from AI...');
    const briefParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: briefSystemPrompt },
        { role: 'user', content: briefUserMessage },
      ],
      { validate: (raw) => RaceBriefListAISchema.parse(raw) }
    );
    this.logger.info(
      `Generated ${briefParsed.races.length} brief races: ${briefParsed.races.map((r) => `"${r.name}"`).join(', ')}`
    );

    // Detail pass: one AI call per batch of stubs. The batches are independent, so they all run concurrently;
    // Promise.all keeps input order, so races are saved in the order the brief listed them.
    const batches = splitIntoBatches(briefParsed.races, RACE_DETAIL_BATCH_SIZE);
    let completedRaces = 0;
    onProgress?.({ message: `Detailing ${briefParsed.races.length} races...`, current: 0, total: briefParsed.races.length });
    this.logger.info(`Generating ${briefParsed.races.length} race(s) in ${batches.length} batch call(s)...`);

    const racesPerBatch = await Promise.all(
      batches.map(async (batchStubs) => {
        const batchRaces = await this.generateRaceDetailBatch(data, worldContext, batchStubs, briefParsed.races);
        completedRaces += batchRaces.length;
        onProgress?.({
          message: `Detailed races ${batchRaces.map((race) => `"${race.name}"`).join(', ')}`,
          current: completedRaces,
          total: briefParsed.races.length,
        });
        return batchRaces;
      })
    );

    const results = await this.createBulk(racesPerBatch.flat(), campaignId, transaction);
    this.logger.success(`Successfully saved ${results.length} races in bulk`);

    return results;
  }

  private async generateRaceDetailBatch(
    data: GenerateRacesDTO,
    worldContext: string,
    batchStubs: RaceStubAI[],
    allStubs: RaceStubAI[]
  ): Promise<CreateRaceDTO[]> {
    const otherRacesBrief = JSON.stringify(
      allStubs.filter((other) => !batchStubs.includes(other)),
      null,
      2
    );

    const targetRacesBrief = JSON.stringify(
      batchStubs.map((stub, index) => ({ index, name: stub.name, description: stub.description })),
      null,
      2
    );

    const detailUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign language: ${data.language}`,
      '',
      'World context:',
      worldContext,
      '',
      'Other races brief (for context and variety):',
      otherRacesBrief,
      '',
      'Target race briefs (you MUST expand every one of these):',
      targetRacesBrief,
    ].join('\n');

    // A response with missing or duplicated races fails validation, so it is retried like malformed JSON
    const details = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getRaceDetailPrompt() },
        { role: 'user', content: detailUserMessage },
      ],
      { validate: (raw) => alignBatchDetails(RaceDetailBatchAISchema.parse(raw).races, batchStubs, 'race') }
    );

    return details.map((detail, index) => ({
      name: detail.name || batchStubs[index].name,
      description: detail.description,
      speed: detail.speed,
      languages: detail.languages,
      traits: detail.traits,
    }));
  }

  // ------------------------------------------
  // Direct DB persistence methods
  // ------------------------------------------

  async create(data: CreateRaceDTO, campaignId: number, transaction?: Transaction): Promise<RaceDataReturn> {
    const race = await this.raceRepository.create(this.toRecord(data, campaignId), transaction);

    return this.toReturn(race);
  }

  async createBulk(data: CreateRaceDTO[], campaignId: number, transaction?: Transaction): Promise<RaceDataReturn[]> {
    if (data.length === 0) return [];

    const races = await this.raceRepository.bulkCreate(
      data.map((raceData) => this.toRecord(raceData, campaignId)),
      transaction
    );

    return races.map(r => this.toReturn(r));
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await this.raceRepository.countByCampaignId(campaignId);
  }

  async getByCampaignId(campaignId: number): Promise<RaceDataReturn[]> {
    const races = await this.raceRepository.findAllByCampaignId(campaignId);

    return races.map((race) => this.toReturn(race));
  }

  async getById(raceId: number, campaignId: number, transaction?: Transaction): Promise<RaceDataReturn> {
    const race = await this.raceRepository.findOneById(raceId, campaignId, transaction);

    if (!race) {
      throw new DataNotFound('Race not found');
    }

    return this.toReturn(race);
  }

  private toRecord(data: CreateRaceDTO, campaignId: number): CreateRaceRecord {
    return {
      campaign_id: campaignId,
      name: data.name,
      description: data.description ?? null,
      speed: data.speed ?? 30,
      languages: data.languages ?? [],
      traits: data.traits ?? [],
    };
  }

  private toReturn(race: Race): RaceDataReturn {
    return {
      id: race.id,
      campaignId: race.campaign_id,
      name: race.name,
      description: race.description,
      speed: race.speed,
      languages: race.languages,
      traits: race.traits,
      createdAt: race.createdAt,
    };
  }

  async replace(raceId: number, campaignId: number, data: CreateRaceDTO, transaction?: Transaction): Promise<RaceDataReturn> {
    const row = await this.requireRace(raceId, campaignId);
    await this.raceRepository.updateById(raceId, this.toRecord(data, campaignId), transaction);
    await row.reload({ transaction });

    return this.toReturn(row);
  }

  async delete(raceId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await this.requireRace(raceId, campaignId);
    await this.raceRepository.deleteById(raceId, transaction);
  }

  private async requireRace(raceId: number, campaignId: number): Promise<Race> {
    const row = await this.raceRepository.findOneById(raceId, campaignId);
    if (!row) {
      throw new DataNotFound('Race not found');
    }

    return row;
  }
}
