import { z } from 'zod';
import { CreatureActionAISchema } from '@/schema/creatureActionSchema';
import { ceilingAt } from '@/utils/combatRules';
import { Transaction } from 'sequelize';
import { NPC, NPCCombatProfile, Race, POINPC, POI } from '@/models';
import { INpcRepository } from '@/repositories/npc.repository';
import { INpcCombatProfileRepository } from '@/repositories/npcCombatProfile.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import {
  CreateNpcDTO,
  GenerateNpcsDTO,
  GeneratedNpcWithPoiReturn,
  NpcPosition,
  NpcDataReturn,
  NpcWithDetailsReturn,
  CreateNpcCombatProfileDTO,
  NpcCombatProfileAIResponse,
  NpcCombatProfileDataReturn,
  CreateNpcRecord,
  CreateNpcCombatProfileRecord,
  PlayerRelationshipItem,
} from '@/interfaces/INpc';
import { DataNotFound, NotValid } from '@/utils/exceptions';

type NpcWithAssociations = NPC & {
  race?: Race | null;
  combatProfile?: NPCCombatProfile | null;
  poiNpcs?: (POINPC & { poi?: POI | null })[];
};

// ==========================================
// Zod schemas for AI response validation
// ==========================================

const NpcPositionAISchema = z.object({
  x: z.number().int(),
  y: z.number().int(),
});

const NpcBriefItemAISchema = z.object({
  name: z.string().min(1).max(100),
  raceId: z.number().int(),
  poiId: z.number().int(),
  alignment: z.string().min(1).max(50),
  personality: z.string().min(1).max(500),
  position: NpcPositionAISchema.default({ x: 0, y: 0 }),
  isCombatNpc: z.boolean().default(false),
});

const NpcBriefListAISchema = z.object({
  npcs: z.array(NpcBriefItemAISchema).min(1),
});

const NpcDetailAISchema = z.object({
  name: z.string().min(1).max(100),
  alignment: z.string().min(1).max(50),
  appearance: z.string().min(1).max(1500),
  personality: z.string().min(1).max(1500),
  backstory: z.string().min(1).max(1500),
  mannerism: z.string().min(1).max(1000),
});

const NpcStatAISchema = z.object({
  str: z.number().int(),
  dex: z.number().int(),
  con: z.number().int(),
  int: z.number().int(),
  wis: z.number().int(),
  cha: z.number().int(),
});

const NpcActionAISchema = CreatureActionAISchema;

const NpcCombatProfileAISchema = z.object({
  ac: z.number().int(),
  maxHp: z.number().int(),
  hp: z.number().int(),
  stat: NpcStatAISchema,
  speed: z.number().int(),
  actions: z.array(NpcActionAISchema),
  crEquivalent: z.number().nullable(),
});

// ==========================================
// Helper to format POI ASCII maps for prompt context
// ==========================================

type FormattedPoiContext = {
  id: number;
  name: string;
  description: string | null;
  asciiMap: unknown;
};

// How many NPCs run their prompt chain concurrently
const NPC_DETAIL_BATCH_SIZE = 5;

type NpcStubAI = z.infer<typeof NpcBriefItemAISchema>;

// Mutable so every concurrently running NPC reports against the same counter
type NpcGenerationProgress = {
  completedNpcs: number;
  totalNpcs: number;
  onProgress?: GenerationProgressCallback;
};

// Everything a single NPC's prompt chain needs from the surrounding generation run
type NpcGenerationContext = {
  data: GenerateNpcsDTO;
  worldContext: string;
  formattedPois: FormattedPoiContext[];
  validRaceIds: Set<number>;
  fallbackRaceId: number | null;
  validPoiIds: Set<number>;
  fallbackPoiId: number;
};

type GeneratedNpcDraft = {
  dto: CreateNpcDTO;
  poiId: number;
  position: NpcPosition;
  combatProfile: NpcCombatProfileAIResponse | null;
};

function formatPoisForContext(pois: GenerateNpcsDTO['pois']): FormattedPoiContext[] {
  return pois.map((poi) => {
    let asciiMap: unknown = poi.map ?? null;
    if (poi.map) {
      try {
        const parsed = JSON.parse(poi.map);
        if (Array.isArray(parsed.map)) {
          const gridWithCoordinates = parsed.map.map((row: string | string[], rowIndex: number) => {
            const rowStr = Array.isArray(row) ? row.join('') : row;
            return `y=${rowIndex.toString().padStart(2, ' ')}: ${rowStr}`;
          });
          asciiMap = {
            grid: gridWithCoordinates,
            legend: parsed.legend,
          };
        }
      } catch {
        asciiMap = poi.map;
      }
    }

    return {
      id: poi.id,
      name: poi.name,
      description: poi.description,
      asciiMap,
    };
  });
}

// ==========================================
// Interface
// ==========================================

export interface INpcService {
  getLanguageInstruction(): string;
  getNpcBriefPrompt(): string;
  getNpcDetailPrompt(): string;
  getNpcCombatProfilePrompt(): string;
  generateNpcs(
    data: GenerateNpcsDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<GeneratedNpcWithPoiReturn[]>;
  create(data: CreateNpcDTO, campaignId: number, transaction?: Transaction): Promise<NpcDataReturn>;
  createBulk(data: CreateNpcDTO[], campaignId: number, transaction?: Transaction): Promise<NpcDataReturn[]>;
  createCombatProfile(
    data: CreateNpcCombatProfileDTO,
    transaction?: Transaction
  ): Promise<NpcCombatProfileDataReturn>;
  createCombatProfileBulk(
    data: CreateNpcCombatProfileDTO[],
    transaction?: Transaction
  ): Promise<NpcCombatProfileDataReturn[]>;
  getByCampaignId(campaignId: number): Promise<NpcWithDetailsReturn[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  getById(npcId: number, campaignId: number): Promise<NpcDataReturn>;
  addMemory(npcId: number, campaignId: number, memory: string, transaction?: Transaction): Promise<void>;
  setPlayerRelationship(
    npcId: number,
    campaignId: number,
    relationship: PlayerRelationshipItem,
    transaction?: Transaction
  ): Promise<{ isFirstMeeting: boolean }>;
  /** Sets (`hp`) or shifts (`amount`, negative for damage) combat HP, kept within 0..max */
  changeCombatHp(
    npcId: number,
    campaignId: number,
    change: { hp?: number; amount?: number },
    transaction?: Transaction
  ): Promise<{ hp: number; maxHp: number }>;
  setStatus(npcId: number, campaignId: number, status: string, transaction?: Transaction): Promise<void>;
  getCombatProfile(npcId: number, transaction?: Transaction): Promise<NpcCombatProfileDataReturn | null>;
  /**
   * Gives an NPC that never had one a combat profile that fits its lore, at most `maxCr`.
   * HP, AC, attack bonuses and save DCs are clamped to that challenge.
   */
  generateCombatProfile(
    npc: NpcDataReturn,
    setting: { themePrompt: string; language: string },
    maxCr: number,
    transaction?: Transaction
  ): Promise<NpcCombatProfileDataReturn>;
  /** Overwrites what the Workshop edits; memory and relationships are kept. @throws DataNotFound */
  replace(npcId: number, campaignId: number, data: CreateNpcDTO, transaction?: Transaction): Promise<void>;
  delete(npcId: number, campaignId: number, transaction?: Transaction): Promise<void>;
  deleteCombatProfile(npcId: number, transaction?: Transaction): Promise<void>;
}

// ==========================================
// Implementation
// ==========================================

export class NpcService implements INpcService {
  private logger = new LoggerService('NpcService');

  constructor(
    private npcRepository: INpcRepository,
    private npcCombatProfileRepository: INpcCombatProfileRepository,
    private aiProvider: IAIProvider
  ) {}

  // ------------------------------------------
  // Prompt methods
  // ------------------------------------------

  getLanguageInstruction(): string {
    return loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md');
  }

  getNpcBriefPrompt(): string {
    return loadPrompt('GENERATE_NPC_BRIEF.md');
  }

  getNpcDetailPrompt(): string {
    return loadPrompt('GENERATE_NPC_DETAILED.md');
  }

  getNpcCombatProfilePrompt(): string {
    return loadPrompt('GENERATE_NPC_COMBAT_PROFILE.md');
  }

  // ------------------------------------------
  // AI-powered generation methods
  // ------------------------------------------

  async generateNpcs(
    data: GenerateNpcsDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<GeneratedNpcWithPoiReturn[]> {
    const briefSystemPrompt = this.getNpcBriefPrompt();

    const worldContext = JSON.stringify(
      {
        name: data.world.name,
        description: data.world.description,
        currencyName: data.world.currencyName,
      },
      null,
      2
    );

    const formattedPois = formatPoisForContext(data.pois);

    const briefUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign language: ${data.language}`,
      '',
      'World context:',
      worldContext,
      '',
      'Available Races:',
      JSON.stringify(data.races, null, 2),
      '',
      'Available Points of Interest (POIs) with ASCII Maps:',
      JSON.stringify(formattedPois, null, 2),
    ].join('\n');

    onProgress?.({ message: 'Drafting the NPC roster...', current: 0, total: 1 });
    this.logger.info('Requesting brief NPC roster from AI...');
    const briefParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: briefSystemPrompt },
        { role: 'user', content: briefUserMessage },
      ],
      { validate: (raw) => NpcBriefListAISchema.parse(raw) }
    );
    this.logger.info(
      `Generated ${briefParsed.npcs.length} brief NPCs: ${briefParsed.npcs.map((n) => `"${n.name}"`).join(', ')}`
    );

    const validRaceIds = new Set(data.races.map((r) => r.id));
    const fallbackRaceId = data.races[0]?.id ?? null;
    const validPoiIds = new Set(data.pois.map((p) => p.id));
    const fallbackPoiId = data.pois[0]?.id ?? 1;

    const progress: NpcGenerationProgress = {
      completedNpcs: 0,
      totalNpcs: briefParsed.npcs.length,
      onProgress,
    };
    const generationContext: NpcGenerationContext = {
      data,
      worldContext,
      formattedPois,
      validRaceIds,
      fallbackRaceId,
      validPoiIds,
      fallbackPoiId,
    };

    // Each NPC runs its own detail → combat profile chain; NPCs in a batch run concurrently.
    // Promise.all keeps input order, which the saved NPCs and their combat profiles rely on.
    const generatedNpcs: GeneratedNpcDraft[] = [];
    for (let batchStart = 0; batchStart < briefParsed.npcs.length; batchStart += NPC_DETAIL_BATCH_SIZE) {
      const batchStubs = briefParsed.npcs.slice(batchStart, batchStart + NPC_DETAIL_BATCH_SIZE);
      this.logger.info(
        `[${batchStart + 1}-${batchStart + batchStubs.length}/${briefParsed.npcs.length}] Generating ${batchStubs.length} NPC(s) concurrently...`
      );

      const batchNpcs = await Promise.all(
        batchStubs.map((stub, offset) =>
          this.generateNpcFromStub(generationContext, stub, briefParsed.npcs, batchStart + offset, progress)
        )
      );
      generatedNpcs.push(...batchNpcs);
    }

    const npcsToCreate = generatedNpcs.map(({ dto, poiId, position }) => ({ dto, poiId, position }));
    const combatProfilesToCreate = generatedNpcs.flatMap((npc, index) =>
      npc.combatProfile ? [{ dto: npc.combatProfile, index }] : []
    );

    const createdNpcs = await this.createBulk(
      npcsToCreate.map((item) => item.dto),
      campaignId,
      transaction
    );

    if (combatProfilesToCreate.length > 0) {
      this.logger.info(`Bulk creating ${combatProfilesToCreate.length} NPC combat profiles...`);
      const combatProfilesDto: CreateNpcCombatProfileDTO[] = combatProfilesToCreate.map((profile) => ({
        npcId: createdNpcs[profile.index].id,
        ac: profile.dto.ac,
        maxHp: profile.dto.maxHp,
        hp: profile.dto.hp,
        stat: profile.dto.stat,
        speed: profile.dto.speed,
        actions: profile.dto.actions,
        crEquivalent: profile.dto.crEquivalent,
      }));

      await this.createCombatProfileBulk(combatProfilesDto, transaction);
      this.logger.success(`Successfully saved ${combatProfilesDto.length} NPC combat profiles in bulk`);
    }

    const results: GeneratedNpcWithPoiReturn[] = createdNpcs.map((npc, idx) => ({
      npc,
      poiId: npcsToCreate[idx].poiId,
      position: npcsToCreate[idx].position,
    }));

    this.logger.success(`Successfully saved ${results.length} NPCs in bulk`);
    return results;
  }

  /**
   * Runs the detail → combat profile prompt chain for one NPC stub.
   * The combat profile reads the generated detail, so the two calls stay sequential;
   * concurrency happens between NPCs.
   */
  private async generateNpcFromStub(
    context: NpcGenerationContext,
    stub: NpcStubAI,
    allStubs: NpcStubAI[],
    stubIndex: number,
    progress: NpcGenerationProgress
  ): Promise<GeneratedNpcDraft> {
    const { data, worldContext, formattedPois } = context;
    const resolvedRaceId = context.validRaceIds.has(stub.raceId) ? stub.raceId : context.fallbackRaceId;
    const resolvedPoiId = context.validPoiIds.has(stub.poiId) ? stub.poiId : context.fallbackPoiId;

    progress.onProgress?.({
      message: `Detailing NPC ${stubIndex + 1}/${allStubs.length}: "${stub.name}"`,
      current: progress.completedNpcs,
      total: progress.totalNpcs,
    });
    this.logger.info(`[${stubIndex + 1}/${allStubs.length}] Generating details for NPC "${stub.name}"...`);

    const selectedRace = data.races.find((r) => r.id === resolvedRaceId);
    const selectedPoi = formattedPois.find((p) => p.id === resolvedPoiId);
    const otherNpcsBrief = JSON.stringify(
      allStubs.filter((n) => n.name !== stub.name),
      null,
      2
    );

    const detailSystemPrompt = this.getNpcDetailPrompt();
    const detailUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign language: ${data.language}`,
      '',
      'World context:',
      worldContext,
      '',
      'Selected Race:',
      JSON.stringify(selectedRace ?? { id: resolvedRaceId }, null, 2),
      '',
      'Selected Location (POI):',
      JSON.stringify(selectedPoi ?? { id: resolvedPoiId }, null, 2),
      '',
      'Other NPCs brief (for context and variety):',
      otherNpcsBrief,
      '',
      'Target NPC brief (you MUST expand this one):',
      JSON.stringify(
        {
          name: stub.name,
          alignment: stub.alignment,
          personality: stub.personality,
          raceId: resolvedRaceId,
          poiId: resolvedPoiId,
          position: stub.position,
        },
        null,
        2
      ),
    ].join('\n');

    const detailParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: detailSystemPrompt },
        { role: 'user', content: detailUserMessage },
      ],
      { validate: (raw) => NpcDetailAISchema.parse(raw) }
    );

    let combatProfile: NpcCombatProfileAIResponse | null = null;
    if (stub.isCombatNpc) {
      this.logger.info(`Generating combat profile for NPC "${stub.name}"...`);
      const combatSystemPrompt = this.getNpcCombatProfilePrompt();
      const combatUserMessage = [
        this.getLanguageInstruction(),
        '',
        `Theme: ${data.themePrompt}`,
        `Campaign language: ${data.language}`,
        '',
        'NPC Detail:',
        JSON.stringify(detailParsed, null, 2),
      ].join('\n');

      combatProfile = await this.aiProvider.chatJSON(
        [
          { role: 'system', content: combatSystemPrompt },
          { role: 'user', content: combatUserMessage },
        ],
        { validate: (raw) => NpcCombatProfileAISchema.parse(raw) }
      );
    }

    progress.completedNpcs++;

    return {
      dto: {
        name: detailParsed.name || stub.name,
        raceId: resolvedRaceId,
        alignment: detailParsed.alignment || stub.alignment,
        appearance: detailParsed.appearance,
        personality: detailParsed.personality || stub.personality,
        backstory: detailParsed.backstory,
        mannerism: detailParsed.mannerism,
        memory: [],
        npcRelationship: [],
        playerRelationship: [],
        isCompanion: false,
      },
      poiId: resolvedPoiId,
      position: stub.position,
      combatProfile,
    };
  }

  // ------------------------------------------
  // Direct DB persistence methods
  // ------------------------------------------

  async create(data: CreateNpcDTO, campaignId: number, transaction?: Transaction): Promise<NpcDataReturn> {
    const npc = await this.npcRepository.create(this.toRecord(data, campaignId), transaction);

    return this.toReturn(npc);
  }

  async createBulk(data: CreateNpcDTO[], campaignId: number, transaction?: Transaction): Promise<NpcDataReturn[]> {
    if (data.length === 0) return [];

    const npcs = await this.npcRepository.bulkCreate(
      data.map((npcData) => this.toRecord(npcData, campaignId)),
      transaction
    );

    return npcs.map((n) => this.toReturn(n));
  }

  async getCombatProfile(npcId: number, transaction?: Transaction): Promise<NpcCombatProfileDataReturn | null> {
    const profile = await this.npcCombatProfileRepository.findOneByNpcId(npcId, transaction);
    return profile ? this.toCombatProfileReturn(profile) : null;
  }

  async generateCombatProfile(
    npc: NpcDataReturn,
    setting: { themePrompt: string; language: string },
    maxCr: number,
    transaction?: Transaction
  ): Promise<NpcCombatProfileDataReturn> {
    const userMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${setting.themePrompt}`,
      `Campaign language: ${setting.language}`,
      `Maximum challenge rating: ${maxCr}`,
      '',
      'NPC Detail:',
      JSON.stringify(
        {
          name: npc.name,
          alignment: npc.alignment,
          appearance: npc.appearance,
          personality: npc.personality,
          backstory: npc.backstory,
          mannerism: npc.mannerism,
        },
        null,
        2
      ),
    ].join('\n');

    const generated = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getNpcCombatProfilePrompt() },
        { role: 'user', content: userMessage },
      ],
      { validate: (raw) => NpcCombatProfileAISchema.parse(raw) }
    );

    const cr = Math.min(maxCr, Math.max(0, generated.crEquivalent ?? maxCr));
    const ceiling = ceilingAt(cr);
    const maxHp = Math.max(1, Math.min(ceiling.maxHp, generated.maxHp));

    return await this.createCombatProfile(
      {
        npcId: npc.id,
        ac: Math.max(8, Math.min(ceiling.maxAc, generated.ac)),
        maxHp,
        hp: maxHp,
        stat: generated.stat,
        speed: Math.max(5, generated.speed),
        crEquivalent: cr,
        actions: generated.actions.map((action) => ({
          ...action,
          attackBonus: action.attackBonus === null ? null : Math.min(ceiling.maxAttackBonus, action.attackBonus),
          saveDc: action.saveDc === null ? null : Math.min(ceiling.maxSaveDc, action.saveDc),
        })),
      },
      transaction
    );
  }

  async createCombatProfile(
    data: CreateNpcCombatProfileDTO,
    transaction?: Transaction
  ): Promise<NpcCombatProfileDataReturn> {
    const profile = await this.npcCombatProfileRepository.create(this.toCombatProfileRecord(data), transaction);

    return this.toCombatProfileReturn(profile);
  }

  async createCombatProfileBulk(
    data: CreateNpcCombatProfileDTO[],
    transaction?: Transaction
  ): Promise<NpcCombatProfileDataReturn[]> {
    if (data.length === 0) return [];

    const profiles = await this.npcCombatProfileRepository.bulkCreate(
      data.map((profileData) => this.toCombatProfileRecord(profileData)),
      transaction
    );

    return profiles.map((p) => this.toCombatProfileReturn(p));
  }

  private toRecord(data: CreateNpcDTO, campaignId: number): CreateNpcRecord {
    return {
      campaign_id: campaignId,
      race_id: data.raceId ?? null,
      name: data.name,
      alignment: data.alignment ?? null,
      appearance: data.appearance ?? null,
      personality: data.personality ?? null,
      backstory: data.backstory ?? null,
      mannerism: data.mannerism ?? null,
      memory: data.memory ?? [],
      npc_relationship: data.npcRelationship ?? [],
      player_relationship: data.playerRelationship ?? [],
      is_companion: data.isCompanion ?? false,
    };
  }

  private toCombatProfileRecord(data: CreateNpcCombatProfileDTO): CreateNpcCombatProfileRecord {
    return {
      npc_id: data.npcId,
      ac: data.ac,
      max_hp: data.maxHp,
      hp: data.hp,
      stat: data.stat,
      speed: data.speed,
      actions: data.actions,
      cr_equivalent: data.crEquivalent,
    };
  }

  private toReturn(npc: NPC): NpcDataReturn {
    return {
      id: npc.id,
      campaignId: npc.campaign_id,
      raceId: npc.race_id,
      name: npc.name,
      alignment: npc.alignment,
      appearance: npc.appearance,
      personality: npc.personality,
      backstory: npc.backstory,
      mannerism: npc.mannerism,
      memory: npc.memory ?? [],
      npcRelationship: npc.npc_relationship ?? [],
      playerRelationship: npc.player_relationship ?? [],
      isCompanion: npc.is_companion,
      status: npc.status,
      createdAt: npc.created_at,
    };
  }

  private toCombatProfileReturn(profile: NPCCombatProfile): NpcCombatProfileDataReturn {
    return {
      id: profile.id,
      npcId: profile.npc_id,
      ac: profile.ac,
      maxHp: profile.max_hp,
      hp: profile.hp,
      stat: profile.stat,
      speed: profile.speed,
      actions: profile.actions,
      crEquivalent: profile.cr_equivalent !== null ? Number(profile.cr_equivalent) : null,
      createdAt: profile.created_at,
    };
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await this.npcRepository.countByCampaignId(campaignId);
  }

  async getById(npcId: number, campaignId: number): Promise<NpcDataReturn> {
    return this.toReturn(await this.requireNpc(npcId, campaignId));
  }

  async addMemory(npcId: number, campaignId: number, memory: string, transaction?: Transaction): Promise<void> {
    const npc = await this.requireNpc(npcId, campaignId, transaction);
    await this.npcRepository.updateById(npcId, { memory: [...(npc.memory ?? []), memory] }, transaction);
  }

  /** Replaces what the NPC thinks of one character; the chapter of the first meeting is kept. */
  async setPlayerRelationship(
    npcId: number,
    campaignId: number,
    relationship: PlayerRelationshipItem,
    transaction?: Transaction
  ): Promise<{ isFirstMeeting: boolean }> {
    const npc = await this.requireNpc(npcId, campaignId, transaction);
    const relationships = npc.player_relationship ?? [];
    const existing = relationships.find((entry) => entry.characterId === relationship.characterId);

    const updated: PlayerRelationshipItem = {
      ...relationship,
      firstMetChapterId: existing ? existing.firstMetChapterId : relationship.firstMetChapterId,
    };

    await this.npcRepository.updateById(
      npcId,
      { player_relationship: [...relationships.filter((entry) => entry !== existing), updated] },
      transaction
    );

    return { isFirstMeeting: !existing };
  }

  async changeCombatHp(
    npcId: number,
    campaignId: number,
    change: { hp?: number; amount?: number },
    transaction?: Transaction
  ): Promise<{ hp: number; maxHp: number }> {
    await this.requireNpc(npcId, campaignId, transaction);
    const profile = await this.npcCombatProfileRepository.findOneByNpcId(npcId, transaction);
    if (!profile) throw new NotValid(`NPC ${npcId} has no combat profile, so no hit points. Use the status alone.`);

    const target = change.hp ?? profile.hp + (change.amount ?? 0);
    const hp = Math.min(Math.max(target, 0), profile.max_hp);
    await this.npcCombatProfileRepository.updateHp(profile.id, hp, transaction);

    return { hp, maxHp: profile.max_hp };
  }

  async setStatus(npcId: number, campaignId: number, status: string, transaction?: Transaction): Promise<void> {
    await this.requireNpc(npcId, campaignId, transaction);
    await this.npcRepository.updateById(npcId, { status }, transaction);
  }

  private async requireNpc(npcId: number, campaignId: number, transaction?: Transaction): Promise<NPC> {
    const npc = await this.npcRepository.findOneById(npcId, campaignId, transaction);
    if (!npc) {
      throw new DataNotFound(`NPC ${npcId} not found`);
    }

    return npc;
  }

  async getByCampaignId(campaignId: number): Promise<NpcWithDetailsReturn[]> {
    const npcs = await this.npcRepository.findAllByCampaignIdWithDetails(campaignId);

    return (npcs as NpcWithAssociations[]).map((npc) => {
      const base = this.toReturn(npc);
      const poiEntry = npc.poiNpcs?.[0];
      return {
        ...base,
        race: npc.race ? { id: npc.race.id, name: npc.race.name } : null,
        combatProfile: npc.combatProfile ? this.toCombatProfileReturn(npc.combatProfile) : null,
        location: poiEntry?.poi
          ? {
              poiId: poiEntry.poi.id,
              poiName: poiEntry.poi.name,
              position: poiEntry.position,
            }
          : null,
      };
    });
  }

  async replace(npcId: number, campaignId: number, data: CreateNpcDTO, transaction?: Transaction): Promise<void> {
    await this.requireNpc(npcId, campaignId, transaction);
    await this.npcRepository.updateById(
      npcId,
      {
        race_id: data.raceId ?? null,
        name: data.name,
        alignment: data.alignment ?? null,
        appearance: data.appearance ?? null,
        personality: data.personality ?? null,
        backstory: data.backstory ?? null,
        mannerism: data.mannerism ?? null,
      },
      transaction
    );
  }

  async delete(npcId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await this.requireNpc(npcId, campaignId, transaction);
    await this.npcRepository.deleteById(npcId, transaction);
  }

  async deleteCombatProfile(npcId: number, transaction?: Transaction): Promise<void> {
    await this.npcCombatProfileRepository.deleteByNpcId(npcId, transaction);
  }
}
