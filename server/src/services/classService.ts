import { z } from 'zod';
import { Transaction } from 'sequelize';
import { Class } from '@/models';
import { IClassRepository } from '@/repositories/class.repository';
import { IClassResourceRepository } from '@/repositories/classResource.repository';
import { IClassSpellRepository } from '@/repositories/classSpell.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import { SpellcasterClassContext } from '@/interfaces/ISpell';
import { DataNotFound } from '@/utils/exceptions';
import { FeatureActivationEnum } from '@/utils/enums';
import { ABILITY_KEYS, AbilityKey } from '@/constants/dndRules';
import {
  CreateClassDTO,
  GenerateClassesDTO,
  ClassDataReturn,
  ClassResourceDataReturn,
  ResourceMaxPerLevel,
  ResourceRecovery,
  ClassResourceUsage,
  CreateClassResourceRecord,
  ClassSpellLinkDTO,
  CreateClassSpellRecord,
  CreateClassRecord,
} from '@/interfaces/IClass';

// ==========================================
// Zod schemas for AI response validation
// ==========================================

const ClassStubAISchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(500),
});

const ClassBriefListAISchema = z.object({
  classes: z.array(ClassStubAISchema).min(1),
});

const LevelValueProgressionSchema = z.object({
  level: z.number().int().min(1).max(20),
  value: z.number().int().min(0),
});

const PreparedSpellcastingSchema = z.object({
  spellcastingAbility: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']),
  preparationType: z.literal('prepared'),
  spellcastingType: z.enum(['full', 'half', 'third', 'pact_magic']),
  maxCantripKnown: z.array(LevelValueProgressionSchema),
  maxSpellKnown: z.null(),
  preparedLevelBonus: z.union([z.literal(0), z.literal(50), z.literal(100)]),
});

const KnownSpellcastingSchema = z.object({
  spellcastingAbility: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']),
  preparationType: z.enum(['known', 'pact_magic']),
  spellcastingType: z.enum(['full', 'half', 'third', 'pact_magic']),
  maxCantripKnown: z.array(LevelValueProgressionSchema),
  maxSpellKnown: z.array(LevelValueProgressionSchema),
  preparedLevelBonus: z.null(),
});

const SpellcastingPropertiesAISchema = z.discriminatedUnion('preparationType', [
  PreparedSpellcastingSchema,
  KnownSpellcastingSchema.extend({ preparationType: z.literal('known') }),
  KnownSpellcastingSchema.extend({ preparationType: z.literal('pact_magic') }),
]);

const ClassFeatureItemAISchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(1250),
  level: z.number().int().min(1).max(20),
  type: z.enum(['passive', 'active']),
  activation: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
    z.nativeEnum(FeatureActivationEnum)
  ),
  trigger: z.string().min(1).max(200).nullable().default(null),
});

// Two different abilities, as in "dex" and "int"
const SavingThrowsAISchema = z
  .array(z.preprocess((value) => (typeof value === 'string' ? value.trim().toLowerCase() : value), z.enum(ABILITY_KEYS as [AbilityKey, ...AbilityKey[]])))
  .length(2)
  .refine(([first, second]) => first !== second, 'The two saving throws must be different abilities');

const ClassDetailAISchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(1500),
  hitDie: z.number().int().positive(),
  savingThrows: SavingThrowsAISchema,
  spellcastingProperties: SpellcastingPropertiesAISchema.nullable().default(null),
  features: z.array(ClassFeatureItemAISchema).default([]),
});

const ResourceRecoveryDetailAISchema = z.object({
  value: z.number().min(0),
  type: z.enum(['percentage', 'flat']),
});

const ResourceRecoveryAISchema = z.object({
  short: ResourceRecoveryDetailAISchema,
  long: ResourceRecoveryDetailAISchema,
});

const ResourceMaxPerLevelAISchema = z.object({
  level: z.number().int().min(1).max(20),
  value: z.number().int().min(0),
});

const ClassResourceItemAISchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(500).nullable().optional(),
  maxPerLevel: z.array(ResourceMaxPerLevelAISchema).default([]),
  resourceRecovery: ResourceRecoveryAISchema.nullable().optional(),
  usage: z.object({
    usedBy: z.array(z.string().min(1)).min(1),
    costPerUse: z.number().int().min(1).default(1),
  }),
});

const ClassResourcesAISchema = z.object({
  resources: z.array(ClassResourceItemAISchema).default([]),
});

// Each class needs 2 sequential prompts: core detail with features, then resources
const CLASS_PROMPTS_PER_CLASS = 2;

// How many classes run their prompt chain concurrently
const CLASS_DETAIL_BATCH_SIZE = 5;

type ClassStubAI = z.infer<typeof ClassStubAISchema>;

// Mutable so every concurrently running class reports against the same counter
type ClassGenerationProgress = {
  completedPrompts: number;
  totalPrompts: number;
  onProgress?: GenerationProgressCallback;
};

// ==========================================
// Interface
// ==========================================

export interface IClassService {
  getLanguageInstruction(): string;
  getClassBriefPrompt(): string;
  getClassDetailPrompt(): string;
  getClassResourcesPrompt(): string;
  generateClasses(data: GenerateClassesDTO, campaignId: number, onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<ClassDataReturn[]>;
  create(data: CreateClassDTO, campaignId: number, transaction?: Transaction): Promise<ClassDataReturn>;
  createBulk(data: CreateClassDTO[], campaignId: number, transaction?: Transaction): Promise<ClassDataReturn[]>;
  createResourcesBulk(data: CreateClassDTO[], createdClasses: ClassDataReturn[], transaction?: Transaction): Promise<void>;
  linkSpellToClass(classId: number, spellId: number, transaction?: Transaction): Promise<void>;
  linkSpellsToClasses(links: ClassSpellLinkDTO[], transaction?: Transaction): Promise<void>;
  getSpellLinksByClassIds(classIds: number[]): Promise<ClassSpellLinkDTO[]>;
  getByCampaignId(campaignId: number): Promise<ClassDataReturn[]>;
  getById(classId: number, campaignId: number, transaction?: Transaction): Promise<ClassDataReturn>;
  countByCampaignId(campaignId: number): Promise<number>;
  getSpellcasterClasses(classes: ClassDataReturn[]): SpellcasterClassContext[];
  /** Overwrites the class and its resources. Run it in a transaction. @throws DataNotFound */
  replace(classId: number, campaignId: number, data: CreateClassDTO, transaction?: Transaction): Promise<ClassDataReturn>;
  delete(classId: number, campaignId: number, transaction?: Transaction): Promise<void>;
  /** Makes the class's spell list exactly `spellIds`. Run it in a transaction. */
  setSpellLinks(classId: number, spellIds: number[], transaction?: Transaction): Promise<void>;
}

// ==========================================
// Implementation
// ==========================================

export class ClassService implements IClassService {
  private logger = new LoggerService('ClassService');

  constructor(
    private classRepository: IClassRepository,
    private classResourceRepository: IClassResourceRepository,
    private classSpellRepository: IClassSpellRepository,
    private aiProvider: IAIProvider
  ) { }

  // ------------------------------------------
  // Prompt methods
  // ------------------------------------------

  getLanguageInstruction(): string {
    return loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md');
  }

  getClassBriefPrompt(): string {
    return loadPrompt('GENERATE_CLASS_BRIEF.md');
  }

  getClassDetailPrompt(): string {
    return loadPrompt('GENERATE_CLASS_DETAILED.md');
  }

  getClassResourcesPrompt(): string {
    return loadPrompt('GENERATE_CLASS_RESOURCES.md');
  }

  // ------------------------------------------
  // AI-powered generation methods
  // ------------------------------------------

  /**
   * Generates classes in a multi-step pipeline:
   * 1. Brief pass — AI returns 6-12 class stubs based on theme prompt and world context.
   * 2. Detail pass — class stubs are processed in batches of CLASS_DETAIL_BATCH_SIZE, with the classes of a batch
   *    running concurrently. For each class stub (see generateClassFromStub), sequentially:
   *    a. 1st prompt: generates detail (name, description max 1500, hitDie, spellcastingProperties or null)
   *       together with the class features up to level 20.
   *    b. 2nd prompt: generates class resources using the generated class data with features.
   * 3. Persists all classes and their resources to the DB within the transaction.
   */
  async generateClasses(
    data: GenerateClassesDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<ClassDataReturn[]> {
    const briefSystemPrompt = this.getClassBriefPrompt();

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

    onProgress?.({ message: 'Drafting the class roster...', current: 0, total: 1 });
    this.logger.info('Requesting brief class list from AI...');
    const briefParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: briefSystemPrompt },
        { role: 'user', content: briefUserMessage },
      ],
      { validate: (raw) => ClassBriefListAISchema.parse(raw) }
    );
    this.logger.info(
      `Generated ${briefParsed.classes.length} brief classes: ${briefParsed.classes.map((c) => `"${c.name}"`).join(', ')}`
    );

    const classesToCreate: CreateClassDTO[] = [];
    const progress: ClassGenerationProgress = {
      completedPrompts: 0,
      totalPrompts: briefParsed.classes.length * CLASS_PROMPTS_PER_CLASS,
      onProgress,
    };

    // Each class runs its own detail (with features) → resources chain; classes in a batch run concurrently.
    // Promise.all keeps input order, which createResourcesBulk relies on to pair classes with their resources.
    for (let batchStart = 0; batchStart < briefParsed.classes.length; batchStart += CLASS_DETAIL_BATCH_SIZE) {
      const batchStubs = briefParsed.classes.slice(batchStart, batchStart + CLASS_DETAIL_BATCH_SIZE);
      this.logger.info(
        `[${batchStart + 1}-${batchStart + batchStubs.length}/${briefParsed.classes.length}] Generating ${batchStubs.length} class(es) concurrently...`
      );

      const batchClasses = await Promise.all(
        batchStubs.map((stub, offset) =>
          this.generateClassFromStub(data, worldContext, stub, briefParsed.classes, batchStart + offset, progress)
        )
      );
      classesToCreate.push(...batchClasses);
    }

    const createdClasses = await this.createBulk(classesToCreate, campaignId, transaction);
    this.logger.success(`Successfully saved ${createdClasses.length} classes in bulk`);

    await this.createResourcesBulk(classesToCreate, createdClasses, transaction);
    this.logger.success(`Successfully saved resources for classes in bulk`);

    // Fetch full structures to return
    const classIds = createdClasses.map(c => c.id);
    const fullClasses = await this.classRepository.findAllByIdsWithResources(classIds, transaction);

    return fullClasses.map(c => this.toReturn(c));
  }

  /**
   * Runs the detail (with features) → resources prompt chain for one class stub.
   * The resources prompt reads the generated features, so the two prompts stay sequential;
   * concurrency happens between classes.
   */
  private async generateClassFromStub(
    data: GenerateClassesDTO,
    worldContext: string,
    stub: ClassStubAI,
    allStubs: ClassStubAI[],
    stubIndex: number,
    progress: ClassGenerationProgress
  ): Promise<CreateClassDTO> {
    const classProgressLabel = `class ${stubIndex + 1}/${allStubs.length} "${stub.name}"`;
    this.reportClassProgress(progress, `Forging ${classProgressLabel}: core profile and level 1-20 features`);
    this.logger.info(`[${stubIndex + 1}/${allStubs.length}] Generating class "${stub.name}"...`);

    // 1. Class Detail Prompt (name, description, hitDie, spellcastingProperties, features up to level 20)
    const detailSystemPrompt = this.getClassDetailPrompt();
    const otherClassesBrief = JSON.stringify(
      allStubs.filter((c) => c.name !== stub.name),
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
      'Other classes brief (for context and variety):',
      otherClassesBrief,
      '',
      'Target class brief (you MUST expand this one):',
      JSON.stringify({ name: stub.name, description: stub.description }, null, 2),
    ].join('\n');

    const detailParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: detailSystemPrompt },
        { role: 'user', content: detailUserMessage },
      ],
      { validate: (raw) => ClassDetailAISchema.parse(raw) }
    );
    progress.completedPrompts++;

    // 2. Class Resources Prompt (custom resources with progression & recovery)
    this.reportClassProgress(progress, `Forging ${classProgressLabel}: class resources`);
    this.logger.info(`[${stubIndex + 1}/${allStubs.length}] Generating resources for "${detailParsed.name}"...`);
    const resourcesSystemPrompt = this.getClassResourcesPrompt();
    const classWithFeaturesContext = JSON.stringify(
      {
        name: detailParsed.name,
        description: detailParsed.description,
        hitDie: detailParsed.hitDie,
        savingThrows: detailParsed.savingThrows,
        spellcastingProperties: detailParsed.spellcastingProperties,
        features: detailParsed.features,
      },
      null,
      2
    );

    const resourcesUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Campaign language: ${data.language}`,
      '',
      'Target class data (with features):',
      classWithFeaturesContext,
    ].join('\n');

    const resourcesParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: resourcesSystemPrompt },
        { role: 'user', content: resourcesUserMessage },
      ],
      { validate: (raw) => ClassResourcesAISchema.parse(raw) }
    );
    progress.completedPrompts++;

    return {
      name: detailParsed.name,
      description: detailParsed.description,
      hitDie: detailParsed.hitDie,
      features: detailParsed.features,
      spellcastingProperties: detailParsed.spellcastingProperties,
      savingThrows: detailParsed.savingThrows,
      resources: resourcesParsed.resources.map((r) => ({
        name: r.name,
        description: r.description ?? null,
        maxPerLevel: r.maxPerLevel,
        resourceRecovery: r.resourceRecovery ?? null,
        usage: r.usage,
      })),
    };
  }

  /** Reports how many class prompts have finished so far, shared by all concurrently running classes. */
  private reportClassProgress(progress: ClassGenerationProgress, message: string): void {
    progress.onProgress?.({
      message,
      current: progress.completedPrompts,
      total: progress.totalPrompts,
    });
  }

  // ------------------------------------------
  // Direct DB persistence methods
  // ------------------------------------------

  async create(data: CreateClassDTO, campaignId: number, transaction?: Transaction): Promise<ClassDataReturn> {
    const cls = await this.classRepository.create(this.toRecord(data, campaignId), transaction);

    const resources: ClassResourceDataReturn[] = [];
    if (data.resources && data.resources.length > 0) {
      for (const resourceData of data.resources) {
        const resource = await this.classResourceRepository.create(
          {
            class_id: cls.id,
            name: resourceData.name,
            description: resourceData.description ?? null,
            max_per_level: resourceData.maxPerLevel,
            resource_recovery: resourceData.resourceRecovery ?? null,
            usage: resourceData.usage ?? null,
          },
          transaction
        );

        resources.push({
          id: resource.id,
          classId: resource.class_id,
          name: resource.name,
          description: resource.description,
          maxPerLevel: resource.max_per_level,
          resourceRecovery: resource.resource_recovery,
          usage: resource.usage,
          createdAt: resource.created_at,
        });
      }
    }

    return {
      id: cls.id,
      campaignId: cls.campaign_id,
      name: cls.name,
      description: cls.description,
      hitDie: cls.hit_die,
      features: cls.features,
      spellcastingProperties: cls.spellcasting_properties,
      savingThrows: cls.saving_throws ?? [],
      resources,
      createdAt: cls.created_at,
    };
  }

  async createBulk(data: CreateClassDTO[], campaignId: number, transaction?: Transaction): Promise<ClassDataReturn[]> {
    if (data.length === 0) return [];

    const createdClasses = await this.classRepository.bulkCreate(
      data.map((classData) => this.toRecord(classData, campaignId)),
      transaction
    );

    return createdClasses.map(c => this.toReturn(c));
  }

  async createResourcesBulk(data: CreateClassDTO[], createdClasses: ClassDataReturn[], transaction?: Transaction): Promise<void> {
    const allResourcesToCreate: CreateClassResourceRecord[] = [];

    // Map resources to their newly generated class IDs
    data.forEach((classData, index) => {
      const cls = createdClasses[index];
      if (!classData.resources || classData.resources.length <= 0) return;
      for (const resourceData of classData.resources) {
        allResourcesToCreate.push({
          class_id: cls.id,
          name: resourceData.name,
          description: resourceData.description ?? null,
          max_per_level: resourceData.maxPerLevel,
          resource_recovery: resourceData.resourceRecovery ?? null,
          usage: resourceData.usage ?? null,
        });
      }
    });

    if (allResourcesToCreate.length > 0) {
      await this.classResourceRepository.bulkCreate(allResourcesToCreate, transaction);
    }
  }

  async linkSpellToClass(classId: number, spellId: number, transaction?: Transaction): Promise<void> {
    await this.classSpellRepository.create(
      {
        class_id: classId,
        spell_id: spellId,
      },
      transaction
    );
  }

  async linkSpellsToClasses(links: ClassSpellLinkDTO[], transaction?: Transaction): Promise<void> {
    if (links.length === 0) return;

    const records: CreateClassSpellRecord[] = links.map((link) => ({
      class_id: link.classId,
      spell_id: link.spellId,
    }));

    await this.classSpellRepository.bulkCreateIgnoringDuplicates(records, transaction);
  }

  async getSpellLinksByClassIds(classIds: number[]): Promise<ClassSpellLinkDTO[]> {
    if (classIds.length === 0) return [];

    const classSpells = await this.classSpellRepository.findAllByClassIds(classIds);

    return classSpells.map((classSpell) => ({
      classId: classSpell.class_id,
      spellId: classSpell.spell_id,
    }));
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await this.classRepository.countByCampaignId(campaignId);
  }

  async getByCampaignId(campaignId: number): Promise<ClassDataReturn[]> {
    const classes = await this.classRepository.findAllByCampaignIdWithResources(campaignId);

    return classes.map((cls) => this.toReturn(cls));
  }

  async getById(classId: number, campaignId: number, transaction?: Transaction): Promise<ClassDataReturn> {
    const cls = await this.classRepository.findOneByIdWithResources(classId, campaignId, transaction);

    if (!cls) {
      throw new DataNotFound('Class not found');
    }

    return this.toReturn(cls);
  }

  /**
   * Only classes with spellcasting properties can learn spells.
   */
  getSpellcasterClasses(classes: ClassDataReturn[]): SpellcasterClassContext[] {
    return classes.flatMap((cls) =>
      cls.spellcastingProperties
        ? [
            {
              id: cls.id,
              name: cls.name,
              description: cls.description,
              spellcastingProperties: cls.spellcastingProperties,
            },
          ]
        : []
    );
  }

  private toRecord(data: CreateClassDTO, campaignId: number): CreateClassRecord {
    return {
      campaign_id: campaignId,
      name: data.name,
      description: data.description ?? null,
      hit_die: data.hitDie,
      features: data.features ?? [],
      spellcasting_properties: data.spellcastingProperties ?? null,
      saving_throws: data.savingThrows ?? null,
    };
  }

  private toReturn(cls: Class): ClassDataReturn {
    const plain = cls.get({ plain: true }) as {
      id: number;
      campaign_id: number;
      name: string;
      description: string | null;
      hit_die: number;
      features: ClassDataReturn['features'];
      spellcasting_properties: ClassDataReturn['spellcastingProperties'];
      saving_throws: AbilityKey[] | null;
      resources?: Array<{
        id: number;
        class_id: number;
        name: string;
        description: string | null;
        max_per_level: ResourceMaxPerLevel[];
        resource_recovery: ResourceRecovery | null;
        usage: ClassResourceUsage | null;
        created_at: Date;
      }>;
      created_at: Date;
    };

    const resources: ClassResourceDataReturn[] = (plain.resources || []).map((r) => ({
      id: r.id,
      classId: r.class_id,
      name: r.name,
      description: r.description,
      maxPerLevel: r.max_per_level,
      resourceRecovery: r.resource_recovery,
      usage: r.usage,
      createdAt: r.created_at,
    }));

    return {
      id: plain.id,
      campaignId: plain.campaign_id,
      name: plain.name,
      description: plain.description,
      hitDie: plain.hit_die,
      features: plain.features || [],
      spellcastingProperties: plain.spellcasting_properties ?? null,
      savingThrows: plain.saving_throws ?? [],
      resources,
      createdAt: plain.created_at,
    };
  }

  async replace(classId: number, campaignId: number, data: CreateClassDTO, transaction?: Transaction): Promise<ClassDataReturn> {
    await this.getById(classId, campaignId, transaction);
    await this.classRepository.updateById(classId, this.toRecord(data, campaignId), transaction);
    await this.classResourceRepository.deleteByClassId(classId, transaction);
    await this.classResourceRepository.bulkCreate(
      (data.resources ?? []).map((resource) => ({
        class_id: classId,
        name: resource.name,
        description: resource.description ?? null,
        max_per_level: resource.maxPerLevel,
        resource_recovery: resource.resourceRecovery ?? null,
        usage: resource.usage ?? null,
      })),
      transaction
    );

    return await this.getById(classId, campaignId, transaction);
  }

  async delete(classId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await this.getById(classId, campaignId, transaction);
    await this.classRepository.deleteById(classId, transaction);
  }

  async setSpellLinks(classId: number, spellIds: number[], transaction?: Transaction): Promise<void> {
    await this.classSpellRepository.deleteByClassId(classId, transaction);
    await this.linkSpellsToClasses(spellIds.map((spellId) => ({ classId, spellId })), transaction);
  }
}
