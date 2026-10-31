import { z } from 'zod';
import { Transaction } from 'sequelize';
import { Race } from '@/models';
import { IRaceRepository } from '@/repositories/race.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import { DataNotFound } from '@/utils/exceptions';
import {
  CreateRaceDTO,
  GenerateRacesDTO,
  RaceDataReturn,
  RaceBriefListAIResponse,
  RaceDetailAIResponse,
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
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(3000),
  speed: z.number().int().positive(),
  languages: z.array(z.string().min(1)).default(['Common']),
  traits: z.array(RaceTraitItemAISchema).default([]),
});

// How many races are detailed concurrently
const RACE_DETAIL_BATCH_SIZE = 5;

type RaceStubAI = z.infer<typeof RaceStubAISchema>;

// Mutable so every concurrently running race reports against the same counter
type RaceGenerationProgress = {
  completedRaces: number;
  totalRaces: number;
  onProgress?: GenerationProgressCallback;
};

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
    const briefRaw = await this.aiProvider.chatJSON<RaceBriefListAIResponse>([
      { role: 'system', content: briefSystemPrompt },
      { role: 'user', content: briefUserMessage },
    ]);

    const briefParsed = RaceBriefListAISchema.parse(briefRaw);
    this.logger.info(
      `Generated ${briefParsed.races.length} brief races: ${briefParsed.races.map((r) => `"${r.name}"`).join(', ')}`
    );

    const racesToCreate: CreateRaceDTO[] = [];
    const progress: RaceGenerationProgress = {
      completedRaces: 0,
      totalRaces: briefParsed.races.length,
      onProgress,
    };

    // Each race is an independent AI call; races in a batch run concurrently.
    // Promise.all keeps input order, so races are saved in the order the brief listed them.
    for (let batchStart = 0; batchStart < briefParsed.races.length; batchStart += RACE_DETAIL_BATCH_SIZE) {
      const batchStubs = briefParsed.races.slice(batchStart, batchStart + RACE_DETAIL_BATCH_SIZE);
      this.logger.info(
        `[${batchStart + 1}-${batchStart + batchStubs.length}/${briefParsed.races.length}] Generating ${batchStubs.length} race(s) concurrently...`
      );

      const batchRaces = await Promise.all(
        batchStubs.map((stub, offset) =>
          this.generateRaceFromStub(data, worldContext, stub, briefParsed.races, batchStart + offset, progress)
        )
      );
      racesToCreate.push(...batchRaces);
    }

    const results = await this.createBulk(racesToCreate, campaignId, transaction);
    this.logger.success(`Successfully saved ${results.length} races in bulk`);

    return results;
  }

  /**
   * Expands one race stub into a full race (name, description, speed, languages, traits) with a single AI call.
   */
  private async generateRaceFromStub(
    data: GenerateRacesDTO,
    worldContext: string,
    stub: RaceStubAI,
    allStubs: RaceStubAI[],
    stubIndex: number,
    progress: RaceGenerationProgress
  ): Promise<CreateRaceDTO> {
    progress.onProgress?.({
      message: `Detailing race ${stubIndex + 1}/${allStubs.length}: "${stub.name}"`,
      current: progress.completedRaces,
      total: progress.totalRaces,
    });
    this.logger.info(`[${stubIndex + 1}/${allStubs.length}] Generating race "${stub.name}"...`);

    // Race Detail Prompt (name, description, speed, languages, traits)
    const detailSystemPrompt = this.getRaceDetailPrompt();
    const otherRacesBrief = JSON.stringify(
      allStubs.filter((r) => r.name !== stub.name),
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
      'Target race brief (you MUST expand this one):',
      JSON.stringify({ name: stub.name, description: stub.description }, null, 2),
    ].join('\n');

    const detailRaw = await this.aiProvider.chatJSON<RaceDetailAIResponse>([
      { role: 'system', content: detailSystemPrompt },
      { role: 'user', content: detailUserMessage },
    ]);

    const detailParsed = RaceDetailAISchema.parse(detailRaw);
    progress.completedRaces++;

    return {
      name: detailParsed.name,
      description: detailParsed.description,
      speed: detailParsed.speed,
      languages: detailParsed.languages,
      traits: detailParsed.traits,
    };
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
}
