import { DataNotFound } from '@/utils/exceptions';
import { z } from 'zod';
import { Transaction } from 'sequelize';
import { Item } from '@/models';
import { IItemRepository } from '@/repositories/item.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { alignBatchDetails, splitIntoBatches } from '@/utils/batchDetailAlignment';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import {
  CreateItemDTO,
  GenerateItemsDTO,
  ItemDataReturn,
  CreateItemRecord,
} from '@/interfaces/IItem';
import { slugify, uniqueSlug } from '@/utils/slugify';

// ==========================================
// Zod schemas for AI response validation
// ==========================================

const ItemBriefItemAISchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(['gear', 'weapon', 'armor']),
  category: z.string().min(1).max(50),
  rarity: z.enum(['common', 'uncommon', 'rare', 'very_rare', 'legendary', 'artifact']),
  briefDescription: z.string().min(1).max(1000),
});

const ItemBriefListAISchema = z.object({
  items: z.array(ItemBriefItemAISchema).min(1),
});

const StatBonusSchema = z.object({
  modifier: z.string().min(1),
  value: z.number(),
});

const ItemDetailAISchema = z.object({
  index: z.number().int().min(0),
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(2500),
  appearance: z.string().min(1).max(2500),
  type: z.enum(['gear', 'weapon', 'armor']),
  category: z.string().min(1).max(50),
  rarity: z.enum(['common', 'uncommon', 'rare', 'very_rare', 'legendary', 'artifact']),
  equipSlot: z.string().nullable(),
  cost: z.number().min(0),
  weight: z.number().min(0),
  weaponProperties: z.object({
    damage: z.string().min(1),
    properties: z.array(z.string()),
  }).nullable().optional().default(null),
  armorProperties: z.object({
    strRequirements: z.number().int().min(0),
    ac: z.number().int().min(0),
    stealthDisadvantage: z.boolean(),
  }).nullable().optional().default(null),
  flatBonus: z.array(StatBonusSchema).nullable().optional().default(null),
  overrideBonus: z.array(StatBonusSchema).nullable().optional().default(null),
});

// ==========================================
// Helper: generate a URL-safe slug from item name
// ==========================================

// How many items one detail call expands
const ITEM_DETAIL_BATCH_SIZE = 4;

const ItemDetailBatchAISchema = z.object({
  items: z.array(ItemDetailAISchema).min(1).max(ITEM_DETAIL_BATCH_SIZE),
});

type ItemStubAI = z.infer<typeof ItemBriefItemAISchema>;
type ItemDetailAI = z.infer<typeof ItemDetailAISchema>;

// ==========================================
// Interface
// ==========================================

export interface IItemService {
  getLanguageInstruction(): string;
  getItemBriefPrompt(): string;
  getItemDetailPrompt(): string;
  generateItems(
    data: GenerateItemsDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<ItemDataReturn[]>;
  create(data: CreateItemDTO, campaignId: number, transaction?: Transaction): Promise<ItemDataReturn>;
  createBulk(data: CreateItemDTO[], campaignId: number, transaction?: Transaction): Promise<ItemDataReturn[]>;
  getByCampaignId(campaignId: number): Promise<ItemDataReturn[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  /** Overwrites the whole row. @throws DataNotFound */
  replace(itemId: number, campaignId: number, data: CreateItemDTO, transaction?: Transaction): Promise<ItemDataReturn>;
  delete(itemId: number, campaignId: number, transaction?: Transaction): Promise<void>;
}

// ==========================================
// Implementation
// ==========================================

export class ItemService implements IItemService {
  private logger = new LoggerService('ItemService');

  constructor(
    private itemRepository: IItemRepository,
    private aiProvider: IAIProvider
  ) {}

  // ------------------------------------------
  // Prompt methods
  // ------------------------------------------

  getLanguageInstruction(): string {
    return loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md');
  }

  getItemBriefPrompt(): string {
    return loadPrompt('GENERATE_ITEM_BRIEF.md');
  }

  getItemDetailPrompt(): string {
    return loadPrompt('GENERATE_ITEM_DETAILED.md');
  }

  // ------------------------------------------
  // AI-powered generation methods
  // ------------------------------------------

  /**
   * Generates items in two phases:
   * 1. Calls AI with world context to generate brief item stubs (name, type, category, rarity).
   * 2. Expands the stubs ITEM_DETAIL_BATCH_SIZE per AI call, with every batch call running concurrently,
   *    to generate full details (description, appearance, properties, bonuses).
   * 3. Persists all detailed items to the DB in bulk.
   */
  async generateItems(
    data: GenerateItemsDTO,
    campaignId: number,
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<ItemDataReturn[]> {
    const briefSystemPrompt = this.getItemBriefPrompt();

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

    onProgress?.({ message: 'Drafting the item roster...', current: 0, total: 1 });
    this.logger.info('Requesting brief item roster from AI...');
    const briefParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: briefSystemPrompt },
        { role: 'user', content: briefUserMessage },
      ],
      { validate: (raw) => ItemBriefListAISchema.parse(raw) }
    );
    this.logger.info(
      `Generated ${briefParsed.items.length} brief items: ${briefParsed.items.map((i) => `"${i.name}"`).join(', ')}`
    );

    // Detail pass: one AI call per batch of stubs. The batches are independent, so they all run concurrently;
    // Promise.all keeps input order, so items are saved in the order the brief listed them.
    const batches = splitIntoBatches(briefParsed.items, ITEM_DETAIL_BATCH_SIZE);
    let completedItems = 0;
    onProgress?.({ message: `Detailing ${briefParsed.items.length} items...`, current: 0, total: briefParsed.items.length });
    this.logger.info(`Generating ${briefParsed.items.length} item(s) in ${batches.length} batch call(s)...`);

    const itemsPerBatch = await Promise.all(
      batches.map(async (batchStubs) => {
        const batchItems = await this.generateItemDetailBatch(data, worldContext, batchStubs, briefParsed.items);
        completedItems += batchItems.length;
        onProgress?.({
          message: `Detailed items ${batchItems.map((item) => `"${item.name}"`).join(', ')}`,
          current: completedItems,
          total: briefParsed.items.length,
        });
        return batchItems;
      })
    );

    const results = await this.createBulk(itemsPerBatch.flat(), campaignId, transaction);
    this.logger.success(`Successfully saved ${results.length} items in bulk`);

    return results;
  }

  /**
   * Expands up to ITEM_DETAIL_BATCH_SIZE stubs into fully detailed items with a single AI call.
   * Each target is sent with its batch position and the AI must echo it back.
   */
  private async generateItemDetailBatch(
    data: GenerateItemsDTO,
    worldContext: string,
    batchStubs: ItemStubAI[],
    allStubs: ItemStubAI[]
  ): Promise<CreateItemDTO[]> {
    const otherItemsBrief = JSON.stringify(
      allStubs.filter((other) => !batchStubs.includes(other)),
      null,
      2
    );

    const targetItemsBrief = JSON.stringify(
      batchStubs.map((stub, index) => ({ index, ...stub })),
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
      'Other items brief (for context and variety):',
      otherItemsBrief,
      '',
      'Target item briefs (you MUST expand every one of these):',
      targetItemsBrief,
    ].join('\n');

    // A response with missing or duplicated items fails validation, so it is retried like malformed JSON
    const details = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getItemDetailPrompt() },
        { role: 'user', content: detailUserMessage },
      ],
      { validate: (raw) => alignBatchDetails(ItemDetailBatchAISchema.parse(raw).items, batchStubs, 'item') }
    );

    return details.map((detail, index) => this.toCreateItemDTO(detail, batchStubs[index]));
  }

  private toCreateItemDTO(detail: ItemDetailAI, stub: ItemStubAI): CreateItemDTO {
    // Enforce equip_slot rules based on type
    let resolvedEquipSlot = detail.equipSlot;
    if (detail.type === 'weapon') {
      resolvedEquipSlot = 'hand';
    } else if (detail.type === 'armor') {
      resolvedEquipSlot = 'armor';
    }

    return {
      name: detail.name || stub.name,
      slug: slugify(detail.name || stub.name),
      description: detail.description,
      appearance: detail.appearance,
      type: detail.type,
      category: detail.category,
      rarity: detail.rarity,
      equipSlot: resolvedEquipSlot,
      cost: detail.cost,
      weight: detail.weight,
      weaponProperties: detail.type === 'weapon' ? detail.weaponProperties : null,
      armorProperties: detail.type === 'armor' ? detail.armorProperties : null,
      flatBonus: detail.flatBonus,
      overrideBonus: detail.overrideBonus,
    };
  }

  // ------------------------------------------
  // Direct DB persistence methods
  // ------------------------------------------

  async create(data: CreateItemDTO, campaignId: number, transaction?: Transaction): Promise<ItemDataReturn> {
    const [unique] = await this.withUniqueSlugs([data], campaignId, transaction);
    const item = await this.itemRepository.create(this.toRecord(unique, campaignId), transaction);

    return this.toReturn(item);
  }

  async createBulk(data: CreateItemDTO[], campaignId: number, transaction?: Transaction): Promise<ItemDataReturn[]> {
    if (data.length === 0) return [];

    const items = await this.itemRepository.bulkCreate(
      (await this.withUniqueSlugs(data, campaignId, transaction)).map((itemData) => this.toRecord(itemData, campaignId)),
      transaction
    );

    return items.map((item) => this.toReturn(item));
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await this.itemRepository.countByCampaignId(campaignId);
  }

  async getByCampaignId(campaignId: number): Promise<ItemDataReturn[]> {
    const items = await this.itemRepository.findAllByCampaignId(campaignId);

    return items.map((item) => this.toReturn(item));
  }

  private toRecord(data: CreateItemDTO, campaignId: number): CreateItemRecord {
    return {
      campaign_id: campaignId,
      name: data.name,
      slug: data.slug,
      description: data.description ?? null,
      appearance: data.appearance ?? null,
      type: data.type,
      category: data.category ?? null,
      rarity: data.rarity ?? null,
      equip_slot: data.equipSlot ?? null,
      cost: data.cost ?? 0,
      weight: data.weight ?? 0,
      weapon_properties: data.weaponProperties ?? null,
      armor_properties: data.armorProperties ?? null,
      flat_bonus: data.flatBonus ?? null,
      override_bonus: data.overrideBonus ?? null,
    };
  }

  private toReturn(item: Item): ItemDataReturn {
    return {
      id: item.id,
      campaignId: item.campaign_id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      appearance: item.appearance,
      type: item.type,
      category: item.category,
      rarity: item.rarity,
      equipSlot: item.equip_slot,
      cost: Number(item.cost),
      weight: Number(item.weight),
      weaponProperties: item.weapon_properties,
      armorProperties: item.armor_properties,
      flatBonus: item.flat_bonus,
      overrideBonus: item.override_bonus,
      createdAt: item.created_at,
    };
  }

  async replace(itemId: number, campaignId: number, data: CreateItemDTO, transaction?: Transaction): Promise<ItemDataReturn> {
    const row = await this.requireItem(itemId, campaignId);
    const slug = uniqueSlug(slugify(data.name), await this.takenSlugs(campaignId, itemId, transaction), 'item');
    await this.itemRepository.updateById(itemId, this.toRecord({ ...data, slug }, campaignId), transaction);
    await row.reload({ transaction });

    return this.toReturn(row);
  }

  async delete(itemId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await this.requireItem(itemId, campaignId);
    await this.itemRepository.deleteById(itemId, transaction);
  }

  private async requireItem(itemId: number, campaignId: number): Promise<Item> {
    const row = await this.itemRepository.findOneById(itemId, campaignId);
    if (!row) {
      throw new DataNotFound('Item not found');
    }

    return row;
  }

  private async takenSlugs(campaignId: number, exceptItemId?: number, transaction?: Transaction): Promise<Set<string>> {
    const items = await this.itemRepository.findSlugsByCampaignId(campaignId, transaction);

    return new Set(items.filter((item) => item.id !== exceptItemId).map((item) => item.slug));
  }

  /** (campaign_id, slug) is unique: a repeated or empty slug gets a fallback or a numbered suffix. */
  private async withUniqueSlugs(
    data: CreateItemDTO[],
    campaignId: number,
    transaction?: Transaction
  ): Promise<CreateItemDTO[]> {
    const taken = await this.takenSlugs(campaignId, undefined, transaction);

    return data.map((item) => {
      const slug = uniqueSlug(item.slug || slugify(item.name), taken, 'item');
      taken.add(slug);
      return { ...item, slug };
    });
  }
}
