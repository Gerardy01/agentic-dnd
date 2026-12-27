import { z } from 'zod';

// config
import sequelize from '@/config/database';

// agent
import { AgentTool, OPENING_AND_TURN, OPENING_ONLY, TURN_ONLY, AgentToolContext, defineTool } from '@/orchestration/agent/agentTool';
import {
  AgentToolDependencies,
  idParam,
  loadStage,
  matchesSearch,
  pickItemTile,
  positionParams,
  textParam,
} from '@/orchestration/agent/tools/shared';

// interfaces
import { ItemDataReturn } from '@/interfaces/IItem';

// utils
import { ItemEquipSlotEnum, ItemSourceEnum, StatKeyEnum, TurnEventTypeEnum } from '@/utils/enums';
import { DataNotFound, NotValid } from '@/utils/exceptions';
import { slugify } from '@/utils/slugify';

const MAX_LISTED_ITEMS = 60;

const itemEntries = z
  .array(z.object({ itemId: idParam('Item id'), count: z.coerce.number().int().min(1).max(999) }))
  .min(1);

// Weapons and armor are always worn somewhere, as the item generator does it
const DEFAULT_EQUIP_SLOTS: Record<string, ItemEquipSlotEnum> = {
  weapon: ItemEquipSlotEnum.HAND,
  armor: ItemEquipSlotEnum.ARMOR,
};

export function createItemTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { itemService, itemGrantService, characterStateService, sceneService, gameStateService } = dependencies;

  /** Pairs requested ids with this campaign's items; unknown ids are refused. */
  const resolveItems = async (
    entries: { itemId: number; count: number }[],
    context: AgentToolContext
  ): Promise<{ item: ItemDataReturn; count: number }[]> => {
    const items = await itemService.getByCampaignId(context.campaignId);

    return entries.map((entry) => {
      const item = items.find((candidate) => candidate.id === entry.itemId);
      if (!item) throw new DataNotFound(`Item ${entry.itemId} not found`);

      return { item, count: entry.count };
    });
  };

  return [
    defineTool({
      name: 'get_item_list',
      description: 'List the items that exist in this campaign. Check here before creating a new one.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        type: z.enum(['gear', 'weapon', 'armor']).optional(),
        search: z.string().optional(),
      }),
      execute: async ({ type, search }, context) => {
        const items = await itemService.getByCampaignId(context.campaignId);
        return items
          .filter((item) => (!type || item.type === type) && matchesSearch(search, item.name, item.category))
          .slice(0, MAX_LISTED_ITEMS)
          .map((item) => ({ id: item.id, name: item.name, type: item.type, rarity: item.rarity, cost: item.cost }));
      },
    }),

    defineTool({
      name: 'create_item',
      description: 'Create a new item that does not exist yet. It belongs to nobody until placed or given.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        name: textParam('Name'),
        description: textParam('What it is and does'),
        type: z.enum(['gear', 'weapon', 'armor']),
        category: z.string().optional(),
        rarity: z.enum(['common', 'uncommon', 'rare', 'very_rare', 'legendary', 'artifact']).optional(),
        cost: z.coerce.number().min(0).optional(),
        weight: z.coerce.number().min(0).optional(),
        damage: z.string().optional().describe('Weapons only, e.g. "1d8 slashing"'),
        weaponProperties: z.array(z.string()).optional().describe('Weapons only, e.g. ["Finesse", "Two-handed"]'),
        armorClass: z.coerce.number().int().min(0).optional().describe('Armor only: its AC before the DEX modifier'),
        equipSlot: z
          .nativeEnum(ItemEquipSlotEnum)
          .optional()
          .describe('Where it is worn. Weapons default to hand and armor to armor; leave out for gear that is not worn'),
        bonuses: z
          .array(z.object({ modifier: z.nativeEnum(StatKeyEnum), value: z.coerce.number().int() }))
          .optional()
          .describe('Added to the wearer\'s stats while equipped, e.g. [{"modifier":"ac","value":1}]'),
      }),
      execute: async ({ damage, weaponProperties, armorClass, equipSlot, bonuses, ...details }, context) => {
        const items = await itemService.getByCampaignId(context.campaignId);
        const existing = items.find((item) => item.name.toLowerCase() === details.name.toLowerCase());
        if (existing) return { itemId: existing.id, name: existing.name, note: 'It already existed' };

        context.countCreation('item');
        const item = await itemService.create(
          {
            ...details,
            slug: slugify(details.name) || `item-${Date.now()}`,
            rarity: details.rarity ?? 'common',
            equipSlot: equipSlot ?? DEFAULT_EQUIP_SLOTS[details.type] ?? null,
            weaponProperties:
              details.type === 'weapon' && damage ? { damage, properties: weaponProperties ?? [] } : null,
            flatBonus: bonuses?.length ? bonuses : null,
            armorProperties:
              details.type === 'armor' && armorClass !== undefined
                ? { ac: armorClass, strRequirements: 0, stealthDisadvantage: false }
                : null,
          },
          context.campaignId
        );

        return { itemId: item.id, name: item.name };
      },
    }),

    defineTool({
      name: 'place_item',
      description: 'Leave an item lying in a place, possibly hidden or inside a container.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        itemId: idParam('Item id'),
        poiId: idParam('POI id'),
        count: z.coerce.number().int().min(1).max(999).optional(),
        hidden: z.boolean().optional().describe('True if the player has to search to find it'),
        container: z.string().optional().describe('e.g. "chest", "drawer"'),
        ...positionParams,
      }),
      execute: async ({ itemId, poiId, count, hidden, container, x, y }, context) => {
        const [{ item }] = await resolveItems([{ itemId, count: count ?? 1 }], context);
        const stage = await loadStage(dependencies, context.campaignId, poiId);
        const { position, adjusted } = pickItemTile(stage, { x, y });

        await sceneService.placeItem(poiId, {
          itemId,
          count: count ?? 1,
          isHidden: hidden ?? false,
          container: container ?? null,
          position,
        });
        context.markSceneChanged();

        return { name: item.name, poiName: stage.poi.name, position, adjusted };
      },
    }),

    defineTool({
      name: 'give_starting_items',
      description:
        'Put the equipment the character starts the adventure with straight into their inventory. Call it once, with everything.',
      scopes: OPENING_ONLY,
      parameters: z.object({ items: itemEntries }),
      execute: async ({ items }, context) => {
        const sheet = await characterStateService.getSheet(context.characterId);
        if (sheet.inventory.some((entry) => entry.source === ItemSourceEnum.STARTING)) {
          throw new NotValid('The character already has their starting equipment');
        }

        const resolved = await resolveItems(items, context);
        await sequelize.transaction(async (transaction) => {
          for (const { item, count } of resolved) {
            await characterStateService.addItem(context.characterId, item.id, count, ItemSourceEnum.STARTING, transaction);
          }
        });

        const summary = resolved.map(({ item, count }) => ({ itemId: item.id, name: item.name, count }));
        context.addEvent(TurnEventTypeEnum.ITEMS_RECEIVED, { items: summary });

        return { given: summary };
      },
    }),

    defineTool({
      name: 'offer_items',
      description:
        'The ONLY way the player gains items: it shows them a confirmation to accept or decline. Use it for looting, buying (set cost), rewards and gifts. Do not narrate the items as already owned.',
      scopes: TURN_ONLY,
      parameters: z.object({
        items: itemEntries,
        source: z.enum([
          ItemSourceEnum.LOOT,
          ItemSourceEnum.PURCHASE,
          ItemSourceEnum.QUEST_REWARD,
          ItemSourceEnum.CRAFTED,
          ItemSourceEnum.GIFT,
        ]),
        cost: z.coerce.number().min(0).optional().describe('Total price for a purchase; list price if left out'),
      }),
      execute: async ({ items, source, cost }, context) => {
        const resolved = await resolveItems(items, context);
        const state = await gameStateService.get(context.campaignId);

        if (source === ItemSourceEnum.LOOT) {
          if (!state.currentPoiId) throw new NotValid('There is nothing to loot here');

          const { layout } = await loadStage(dependencies, context.campaignId, state.currentPoiId);
          for (const { item, count } of resolved) {
            const available = layout.items
              .filter((entry) => entry.itemId === item.id)
              .reduce((total, entry) => total + entry.count, 0);

            if (available < count) {
              throw new NotValid(`Only ${available} of ${item.name} lie here. Use place_item first.`);
            }
          }
        }

        const listPrice = resolved.reduce((total, { item, count }) => total + Number(item.cost) * count, 0);
        const price = source === ItemSourceEnum.PURCHASE ? (cost ?? listPrice) : 0;

        const grant = await itemGrantService.create({
          campaignId: context.campaignId,
          characterId: context.characterId,
          poiId: state.currentPoiId,
          turnNumber: context.turnNumber,
          source,
          items: resolved.map(({ item, count }) => ({ itemId: item.id, count })),
          cost: price,
        });

        const summary = resolved.map(({ item, count }) => ({ itemId: item.id, name: item.name, count }));
        context.addEvent(TurnEventTypeEnum.ITEM_GRANT, { grantId: grant.id, source, cost: price, items: summary });

        return { grantId: grant.id, items: summary, cost: price, status: 'waiting for the player to accept' };
      },
    }),

    defineTool({
      name: 'take_items',
      description: 'Remove items from the inventory because they were used up, given away, stolen or lost.',
      scopes: TURN_ONLY,
      parameters: z.object({ itemId: idParam('Item id'), count: z.coerce.number().int().min(1) }),
      execute: async ({ itemId, count }, context) => {
        const removed = await sequelize.transaction(async (transaction) =>
          characterStateService.removeItem(context.characterId, itemId, count, transaction)
        );
        context.addEvent(TurnEventTypeEnum.ITEMS_REMOVED, { items: [{ name: removed.name, count }] });

        return { removed: { name: removed.name, count } };
      },
    }),

    defineTool({
      name: 'adjust_balance',
      description:
        'Add or remove money for tips, fees, fines or finds. Purchases made with offer_items are paid automatically.',
      scopes: TURN_ONLY,
      parameters: z.object({
        amount: z.coerce.number().describe('Negative to take money'),
        reason: textParam('Why, in a few words'),
      }),
      execute: async ({ amount, reason }, context) => {
        const balance = await sequelize.transaction(async (transaction) =>
          characterStateService.adjustBalance(context.characterId, amount, transaction)
        );
        context.addEvent(TurnEventTypeEnum.BALANCE_CHANGED, { amount, balance, reason });

        return { balance };
      },
    }),

    defineTool({
      name: 'get_character_inventory',
      description: 'What the character carries and how much money they have.',
      scopes: TURN_ONLY,
      parameters: z.object({}),
      execute: async (_args, context) => {
        const sheet = await characterStateService.getSheet(context.characterId);
        return { balance: sheet.balance, inventory: sheet.inventory };
      },
    }),
  ];
}
