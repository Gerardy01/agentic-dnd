import { DataNotFound } from '@/utils/exceptions';
import { z } from 'zod';
import { Transaction } from 'sequelize';
import { Spell } from '@/models';
import { ISpellRepository } from '@/repositories/spell.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { CastingTimeEnum, SpellTargetEnum } from '@/utils/enums';
import { alignBatchDetails } from '@/utils/batchDetailAlignment';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import {
  CreateSpellDTO,
  CreateSpellRecord,
  GenerateSpellsDTO,
  GeneratedSpellDraft,
  GeneratedSpellReturn,
  SpellcasterClassContext,
  SpellDataReturn,
} from '@/interfaces/ISpell';

// ==========================================
// Zod schemas for AI response validation
// ==========================================

const SPELL_SCHOOLS = [
  'abjuration',
  'conjuration',
  'divination',
  'enchantment',
  'evocation',
  'illusion',
  'necromancy',
  'transmutation',
] as const;

const SAVING_THROW_STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;

const MAX_SPELL_LEVEL = 9;

// Only the starting spells are generated up front; the DM creates more (and higher level ones) during the campaign
const MAX_STARTING_SPELL_LEVEL = 2;
const MAX_STARTING_SPELLS = 40;
const SPELL_DETAIL_BATCH_SIZE = 5;

const toLowerCaseTrimmed = (value: unknown): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const SpellSchoolAISchema = z.preprocess(toLowerCaseTrimmed, z.enum(SPELL_SCHOOLS));

const SpellStubAISchema = z.object({
  name: z.string().min(1).max(100),
  level: z.number().int().min(0).max(MAX_SPELL_LEVEL),
  school: SpellSchoolAISchema,
  briefDescription: z.string().min(1).max(300),
  classIds: z.array(z.number().int()).min(1),
});

const SpellBriefListAISchema = z.object({
  spells: z.array(SpellStubAISchema).min(1),
});

const SpellAttackPropertiesAISchema = z.object({
  requiresRangedAttackRoll: z.boolean(),
  damages: z.array(z.string().min(1)),
});

const SpellSavePropertiesAISchema = z.object({
  savingThrowStat: z.preprocess(toLowerCaseTrimmed, z.enum(SAVING_THROW_STATS)),
  onSuccessDamagePercentage: z.number().min(0).max(100),
  onFailDamagePercentage: z.number().min(0).max(100),
  damages: z.array(z.string().min(1)).default([]),
});

const SpellCombatAISchema = z.object({
  castingTime: z.preprocess(toLowerCaseTrimmed, z.nativeEnum(CastingTimeEnum)),
  target: z.preprocess(toLowerCaseTrimmed, z.nativeEnum(SpellTargetEnum)),
  healing: z.string().min(1).max(30).nullable().default(null),
  reactionTrigger: z.string().min(1).max(200).nullable().default(null),
});

const SpellDetailAISchema = z.object({
  index: z.number().int().min(0),
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(1000),
  level: z.number().int().min(0).max(MAX_SPELL_LEVEL),
  range: z.string().min(1).max(50),
  school: SpellSchoolAISchema,
  attackProperties: SpellAttackPropertiesAISchema.nullable().optional().default(null),
  spellSaveProperties: SpellSavePropertiesAISchema.nullable().optional().default(null),
  combat: SpellCombatAISchema,
});

const SpellDetailBatchAISchema = z.object({
  spells: z.array(SpellDetailAISchema).min(1).max(SPELL_DETAIL_BATCH_SIZE),
});

type SpellStubAI = z.infer<typeof SpellStubAISchema>;

// ==========================================
// Interface
// ==========================================

export interface ISpellService {
  getLanguageInstruction(): string;
  getSpellBriefPrompt(): string;
  getSpellDetailPrompt(): string;
  generateSpells(data: GenerateSpellsDTO, campaignId: number, onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<GeneratedSpellReturn[]>;
  create(data: CreateSpellDTO, campaignId: number, transaction?: Transaction): Promise<SpellDataReturn>;
  createBulk(data: CreateSpellDTO[], campaignId: number, transaction?: Transaction): Promise<SpellDataReturn[]>;
  getByCampaignId(campaignId: number): Promise<SpellDataReturn[]>;
  getByIds(spellIds: number[]): Promise<SpellDataReturn[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  /** Overwrites the whole row. @throws DataNotFound */
  replace(spellId: number, campaignId: number, data: CreateSpellDTO, transaction?: Transaction): Promise<SpellDataReturn>;
  delete(spellId: number, campaignId: number, transaction?: Transaction): Promise<void>;
}

// ==========================================
// Implementation
// ==========================================

export class SpellService implements ISpellService {
  private logger = new LoggerService('SpellService');

  constructor(
    private spellRepository: ISpellRepository,
    private aiProvider: IAIProvider
  ) {}

  // ------------------------------------------
  // Prompt methods
  // ------------------------------------------

  getLanguageInstruction(): string {
    return loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md');
  }

  getSpellBriefPrompt(): string {
    return loadPrompt('GENERATE_SPELL_BRIEF.md');
  }

  getSpellDetailPrompt(): string {
    return loadPrompt('GENERATE_SPELL_DETAILED.md');
  }

  // ------------------------------------------
  // AI-powered generation methods
  // ------------------------------------------

  /**
   * Generates spells for the spellcasting classes in three phases:
   * 1. One brief call receives every spellcasting class and returns a de-duplicated roster of spell stubs,
   *    each tagged with the ids of ALL classes that can learn it (a spell can belong to several classes).
   * 2. Expands the stubs in batches of SPELL_DETAIL_BATCH_SIZE, one AI call per batch, to generate full details
   *    (description, range, attack/save properties).
   * 3. Persists all spells in bulk.
   *
   * Returns each saved spell with the class ids it belongs to, so the caller can create the class_spells records.
   */
  async generateSpells(
    data: GenerateSpellsDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<GeneratedSpellReturn[]> {
    const drafts = await this.generateSpellDrafts(data, onProgress);
    if (drafts.length === 0) return [];

    const spells = await this.createBulk(
      drafts.map((draft) => draft.spell),
      campaignId,
      transaction
    );
    this.logger.success(`Successfully saved ${spells.length} spells in bulk`);

    // createBulk preserves input order, so spells[index] belongs to drafts[index]
    return spells.map((spell, index) => ({ spell, classIds: drafts[index].classIds }));
  }

  private async generateSpellDrafts(
    data: GenerateSpellsDTO,
    onProgress?: GenerationProgressCallback
  ): Promise<GeneratedSpellDraft[]> {
    if (data.classes.length === 0) {
      return [];
    }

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
      '',
      'Spellcasting classes (each spell MUST reference these by `id` in `classIds`):',
      JSON.stringify(data.classes, null, 2),
    ].join('\n');

    onProgress?.({ message: 'Drafting the spell roster...', current: 0, total: 1 });
    this.logger.info(`Requesting brief spell roster for ${data.classes.length} spellcasting class(es) from AI...`);
    const briefParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getSpellBriefPrompt() },
        { role: 'user', content: briefUserMessage },
      ],
      { validate: (raw) => SpellBriefListAISchema.parse(raw) }
    );
    const stubs = this.limitToStartingSpells(this.mergeStubsByName(briefParsed.spells, data.classes), data.classes);

    if (stubs.length === 0) {
      throw new Error('AI returned no spells that could be assigned to a known spellcasting class');
    }

    this.logger.info(
      `Generated ${stubs.length} brief spells: ${stubs.map((stub) => `"${stub.name}"`).join(', ')}`
    );

    // Detail pass: expand the stubs into fully detailed spells, one AI call per batch
    const drafts: GeneratedSpellDraft[] = [];

    for (let batchStart = 0; batchStart < stubs.length; batchStart += SPELL_DETAIL_BATCH_SIZE) {
      const batchStubs = stubs.slice(batchStart, batchStart + SPELL_DETAIL_BATCH_SIZE);
      const batchLabel = `${batchStart + 1}-${batchStart + batchStubs.length}/${stubs.length}`;

      onProgress?.({
        message: `Detailing spells ${batchLabel}`,
        current: batchStart,
        total: stubs.length,
      });
      this.logger.info(`[${batchLabel}] Generating details for ${batchStubs.length} spell(s) in one batch...`);

      const batchDrafts = await this.generateSpellDetailBatch(data, worldContext, batchStubs, stubs);
      drafts.push(...batchDrafts);
    }

    return drafts;
  }

  /**
   * Expands up to SPELL_DETAIL_BATCH_SIZE stubs with a single AI call.
   * Each target is sent with its position in the batch and the AI must echo it back,
   * so a reordered or incomplete response can never attach one spell's details to another stub.
   */
  private async generateSpellDetailBatch(
    data: GenerateSpellsDTO,
    worldContext: string,
    batchStubs: SpellStubAI[],
    allStubs: SpellStubAI[]
  ): Promise<GeneratedSpellDraft[]> {
    const classesById = new Map(data.classes.map((cls) => [cls.id, cls]));
    const owningClassIds = new Set(batchStubs.flatMap((stub) => stub.classIds));
    const owningClasses = [...owningClassIds]
      .map((classId) => classesById.get(classId))
      .filter((cls): cls is SpellcasterClassContext => cls !== undefined);

    const otherSpellsBrief = JSON.stringify(
      allStubs
        .filter((other) => !batchStubs.includes(other))
        .map((other) => ({ name: other.name, level: other.level, school: other.school })),
      null,
      2
    );

    const targetSpellsBrief = JSON.stringify(
      batchStubs.map((stub, index) => ({
        index,
        name: stub.name,
        level: stub.level,
        school: stub.school,
        briefDescription: stub.briefDescription,
        classIds: stub.classIds,
      })),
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
      'Classes that learn these spells:',
      JSON.stringify(owningClasses, null, 2),
      '',
      'Other spells brief (for context and variety):',
      otherSpellsBrief,
      '',
      'Target spell briefs (you MUST expand every one of these):',
      targetSpellsBrief,
    ].join('\n');

    // A response with missing or duplicated spells fails validation, so it is retried like malformed JSON
    const details = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getSpellDetailPrompt() },
        { role: 'user', content: detailUserMessage },
      ],
      { validate: (raw) => alignBatchDetails(SpellDetailBatchAISchema.parse(raw).spells, batchStubs, 'spell') }
    );

    return batchStubs.map((stub, index) => {
      const detail = details[index];

      return {
        spell: {
          name: detail.name || stub.name,
          description: detail.description,
          // The brief decides the level, so the class assignment stays consistent with what each class can cast
          level: stub.level,
          range: detail.range,
          school: detail.school,
          attackProperties: detail.attackProperties,
          spellSaveProperties: detail.spellSaveProperties,
          combat: detail.combat,
        },
        classIds: stub.classIds,
      };
    });
  }

  /**
   * The brief prompt asks for at most MAX_STARTING_SPELLS spells of level 0-2, but the AI does not always obey,
   * so enforce it here. Spells above the starting level are dropped; when still over the cap, every class keeps
   * its first spell (so none ends up without spells) and the rest are filled lowest level first.
   */
  private limitToStartingSpells(stubs: SpellStubAI[], classes: SpellcasterClassContext[]): SpellStubAI[] {
    const startingStubs = stubs.filter((stub) => stub.level <= MAX_STARTING_SPELL_LEVEL);
    if (startingStubs.length < stubs.length) {
      this.logger.warn(
        `Dropped ${stubs.length - startingStubs.length} spell(s) above level ${MAX_STARTING_SPELL_LEVEL}`
      );
    }

    if (startingStubs.length <= MAX_STARTING_SPELLS) return startingStubs;

    const keptStubs = new Set<SpellStubAI>();
    for (const cls of classes) {
      const firstStubOfClass = startingStubs.find((stub) => stub.classIds.includes(cls.id));
      if (firstStubOfClass) keptStubs.add(firstStubOfClass);
    }

    // Array.prototype.sort is stable, so spells of the same level keep the order the AI listed them in
    for (const stub of [...startingStubs].sort((first, second) => first.level - second.level)) {
      if (keptStubs.size >= MAX_STARTING_SPELLS) break;
      keptStubs.add(stub);
    }

    this.logger.warn(
      `AI returned ${startingStubs.length} starting spells, capped to ${keptStubs.size} (max ${MAX_STARTING_SPELLS})`
    );

    return startingStubs.filter((stub) => keptStubs.has(stub));
  }

  /**
   * AI may repeat a spell once per class instead of listing every class on a single entry,
   * and may reference class ids that do not exist. Merge repeated names (union of class ids)
   * and drop unknown ids; stubs left without any valid class are discarded.
   */
  private mergeStubsByName(stubs: SpellStubAI[], classes: SpellcasterClassContext[]): SpellStubAI[] {
    const validClassIds = new Set(classes.map((cls) => cls.id));
    const stubsByName = new Map<string, SpellStubAI>();

    for (const stub of stubs) {
      const knownClassIds = stub.classIds.filter((classId) => validClassIds.has(classId));
      if (knownClassIds.length === 0) {
        this.logger.warn(`Discarding spell "${stub.name}": it references no known spellcasting class`);
        continue;
      }

      const key = stub.name.trim().toLowerCase();
      const existing = stubsByName.get(key);
      if (!existing) {
        stubsByName.set(key, { ...stub, classIds: [...new Set(knownClassIds)] });
        continue;
      }

      existing.classIds = [...new Set([...existing.classIds, ...knownClassIds])];
    }

    return [...stubsByName.values()];
  }

  // ------------------------------------------
  // Direct DB persistence methods
  // ------------------------------------------

  /**
   * Creates a single spell. Designed to be versatile — used both during campaign
   * generation and as an in-game AI tool call (create_spell).
   */
  async create(data: CreateSpellDTO, campaignId: number, transaction?: Transaction): Promise<SpellDataReturn> {
    const spell = await this.spellRepository.create(this.toRecord(data, campaignId), transaction);

    return this.toReturn(spell);
  }

  async createBulk(data: CreateSpellDTO[], campaignId: number, transaction?: Transaction): Promise<SpellDataReturn[]> {
    if (data.length === 0) return [];

    const spells = await this.spellRepository.bulkCreate(
      data.map((spellData) => this.toRecord(spellData, campaignId)),
      transaction
    );

    return spells.map((spell) => this.toReturn(spell));
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await this.spellRepository.countByCampaignId(campaignId);
  }

  async getByCampaignId(campaignId: number): Promise<SpellDataReturn[]> {
    const spells = await this.spellRepository.findAllByCampaignId(campaignId);

    return spells.map((spell) => this.toReturn(spell));
  }

  async getByIds(spellIds: number[]): Promise<SpellDataReturn[]> {
    if (spellIds.length === 0) return [];

    const spells = await this.spellRepository.findAllByIds(spellIds);

    return spells.map((spell) => this.toReturn(spell));
  }

  private toRecord(data: CreateSpellDTO, campaignId: number): CreateSpellRecord {
    return {
      campaign_id: campaignId,
      name: data.name,
      description: data.description ?? null,
      level: data.level,
      range: data.range ?? null,
      school: data.school ?? null,
      attack_properties: data.attackProperties ?? null,
      spell_save_properties: data.spellSaveProperties ?? null,
      combat: data.combat ?? null,
    };
  }

  private toReturn(spell: Spell): SpellDataReturn {
    return {
      id: spell.id,
      campaignId: spell.campaign_id,
      name: spell.name,
      description: spell.description,
      level: spell.level,
      range: spell.range,
      school: spell.school,
      attackProperties: spell.attack_properties,
      spellSaveProperties: spell.spell_save_properties,
      combat: spell.combat,
      createdAt: spell.created_at,
    };
  }

  async replace(spellId: number, campaignId: number, data: CreateSpellDTO, transaction?: Transaction): Promise<SpellDataReturn> {
    const row = await this.requireSpell(spellId, campaignId);
    await this.spellRepository.updateById(spellId, this.toRecord(data, campaignId), transaction);
    await row.reload({ transaction });

    return this.toReturn(row);
  }

  async delete(spellId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await this.requireSpell(spellId, campaignId);
    await this.spellRepository.deleteById(spellId, transaction);
  }

  private async requireSpell(spellId: number, campaignId: number): Promise<Spell> {
    const row = await this.spellRepository.findOneById(spellId, campaignId);
    if (!row) {
      throw new DataNotFound('Spell not found');
    }

    return row;
  }
}
