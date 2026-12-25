import { z } from 'zod';

// config
import sequelize from '@/config/database';

// agent
import { AgentTool, OPENING_AND_TURN, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import { AgentToolDependencies, durationParam, idParam, matchesSearch, shorten, textParam } from '@/orchestration/agent/tools/shared';
import { describePlayerAction } from '@/orchestration/agent/contextBuilder';

// utils
import { CastingTimeEnum, ConditionEnum, EffectModifierTypeEnum, SpellTargetEnum, StatKeyEnum, StatModifierTypeEnum, TurnEventTypeEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';

const RECENT_ACTION_COUNT = 10;

export function createCharacterTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { characterStateService, classService, playerActionService, raceService, spellService, spellbookService } =
    dependencies;

  return [
    defineTool({
      name: 'get_character_sheet',
      description:
        'The player character with current stats, features, modifiers, conditions and resources, and what they recently did in the interface (equipping, preparing spells, accepting or declining offers).',
      scopes: OPENING_AND_TURN,
      parameters: z.object({}),
      execute: async (_args, context) => {
        const [sheet, actions] = await Promise.all([
          characterStateService.getSheet(context.characterId),
          playerActionService.getRecent(context.campaignId, RECENT_ACTION_COUNT),
        ]);
        return {
          ...sheet,
          features: sheet.features.map((feature) => ({ ...feature, description: shorten(feature.description) })),
          recentPlayerActions: actions.map((action) => ({
            action: describePlayerAction(action).replace(/^- /, ''),
            // null: done since your last reply, so it is also in the context
            turn: action.turnNumber,
          })),
        };
      },
    }),

    defineTool({
      name: 'get_class_list',
      description: 'The classes of this world.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({}),
      execute: async (_args, context) => {
        const classes = await classService.getByCampaignId(context.campaignId);
        return classes.map((entry) => ({ id: entry.id, name: entry.name, description: shorten(entry.description) }));
      },
    }),

    defineTool({
      name: 'get_race_list',
      description: 'The races of this world.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({}),
      execute: async (_args, context) => {
        const races = await raceService.getByCampaignId(context.campaignId);
        return races.map((entry) => ({ id: entry.id, name: entry.name, description: shorten(entry.description) }));
      },
    }),

    defineTool({
      name: 'add_stat_modifier',
      description:
        'Temporarily or lastingly change a number of the character (blessing, curse, injury, drink). Never edits the base value.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        modifier: z.nativeEnum(StatKeyEnum),
        value: z.coerce.number().int().min(-100).max(300),
        type: z.nativeEnum(StatModifierTypeEnum).describe('flat adds the value, override replaces the number'),
        label: textParam('Short name the player sees, e.g. "Hangover"'),
        durationTurns: durationParam,
      }),
      execute: async ({ durationTurns, ...modifier }, context) => {
        await characterStateService.addStatModifier(context.characterId, { ...modifier, ttl: durationTurns });
        context.addEvent(TurnEventTypeEnum.MODIFIER_ADDED, {
          label: modifier.label,
          modifier: modifier.modifier,
          value: modifier.value,
          modifierType: modifier.type,
        });

        return { added: true };
      },
    }),

    defineTool({
      name: 'add_effect_modifier',
      description: 'Give an immunity, resistance, vulnerability, or immunity to a condition.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        type: z.nativeEnum(EffectModifierTypeEnum),
        effect: textParam('A damage type such as "fire", or a condition name'),
        label: textParam('Short name the player sees'),
        durationTurns: durationParam,
      }),
      execute: async ({ durationTurns, ...modifier }, context) => {
        await characterStateService.addEffectModifier(context.characterId, { ...modifier, ttl: durationTurns });
        context.addEvent(TurnEventTypeEnum.MODIFIER_ADDED, {
          label: modifier.label,
          modifierType: modifier.type,
          effect: modifier.effect,
        });

        return { added: true };
      },
    }),

    defineTool({
      name: 'add_condition',
      description: 'Put a D&D condition (poisoned, prone, exhaustion...) or a custom state on the character.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        condition: z.nativeEnum(ConditionEnum),
        label: z.string().optional().describe('Required for "custom"'),
        description: z.string().optional(),
        level: z.coerce.number().int().min(1).max(6).optional().describe('Exhaustion only'),
        durationTurns: durationParam,
      }),
      execute: async ({ durationTurns, ...condition }, context) => {
        await sequelize.transaction(async (transaction) => {
          await characterStateService.addCondition(context.characterId, { ...condition, ttl: durationTurns }, transaction);
        });
        context.addEvent(TurnEventTypeEnum.CONDITION_ADDED, {
          condition: condition.condition,
          label: condition.label ?? null,
        });

        return { added: true };
      },
    }),

    defineTool({
      name: 'remove_stat_modifier',
      description: 'Remove stat modifiers by their label.',
      scopes: TURN_ONLY,
      parameters: z.object({ label: textParam('Label of the modifier') }),
      execute: async ({ label }, context) => {
        const removed = await characterStateService.removeStatModifiers(context.characterId, label);
        if (removed.length === 0) throw new DataNotFound(`No stat modifier called "${label}"`);
        context.addEvent(TurnEventTypeEnum.MODIFIER_REMOVED, { label });

        return { removed: removed.length };
      },
    }),

    defineTool({
      name: 'remove_effect_modifier',
      description: 'Remove immunities, resistances or vulnerabilities by their label.',
      scopes: TURN_ONLY,
      parameters: z.object({ label: textParam('Label of the modifier') }),
      execute: async ({ label }, context) => {
        const removed = await characterStateService.removeEffectModifiers(context.characterId, label);
        if (removed.length === 0) throw new DataNotFound(`No effect modifier called "${label}"`);
        context.addEvent(TurnEventTypeEnum.MODIFIER_REMOVED, { label });

        return { removed: removed.length };
      },
    }),

    defineTool({
      name: 'remove_condition',
      description: 'End a condition the character suffers.',
      scopes: TURN_ONLY,
      parameters: z.object({ condition: textParam('Condition name, or the label of a custom one') }),
      execute: async ({ condition }, context) => {
        const removed = await characterStateService.removeConditions(context.characterId, condition);
        if (removed.length === 0) throw new DataNotFound(`The character does not suffer "${condition}"`);
        for (const entry of removed) {
          context.addEvent(TurnEventTypeEnum.CONDITION_REMOVED, { condition: entry.condition, label: entry.label });
        }

        return { removed: removed.length };
      },
    }),

    defineTool({
      name: 'change_hp',
      description: 'Damage (negative) or heal (positive) the character.',
      scopes: TURN_ONLY,
      parameters: z.object({ amount: z.coerce.number().int(), reason: textParam('Why, in a few words') }),
      execute: async ({ amount, reason }, context) => {
        const result = await sequelize.transaction(async (transaction) =>
          characterStateService.changeHp(context.characterId, amount, transaction)
        );
        context.addEvent(TurnEventTypeEnum.HP_CHANGED, { amount, reason, ...result });

        return result;
      },
    }),

    defineTool({
      name: 'spend_resource',
      description: 'Use up a class or race resource of the character.',
      scopes: TURN_ONLY,
      parameters: z.object({ name: textParam('Resource name'), amount: z.coerce.number().int().min(1) }),
      execute: async ({ name, amount }, context) => {
        const result = await characterStateService.changeResource(context.characterId, name, -amount);
        context.addEvent(TurnEventTypeEnum.RESOURCE_CHANGED, result);

        return result;
      },
    }),

    defineTool({
      name: 'restore_resource',
      description: 'Give back uses of a resource through a story event, e.g. a potion or a blessing. Never for resting: the player rests with the Rest button.',
      scopes: TURN_ONLY,
      parameters: z.object({ name: textParam('Resource name'), amount: z.coerce.number().int().min(1) }),
      execute: async ({ name, amount }, context) => {
        const result = await characterStateService.changeResource(context.characterId, name, amount);
        context.addEvent(TurnEventTypeEnum.RESOURCE_CHANGED, result);

        return result;
      },
    }),

    defineTool({
      name: 'use_spell_slot',
      description:
        'Spend one spell slot when the player casts a spell of level 1 or higher (cantrips need none). Pass the spell to check it is ready; a higher slot level casts it stronger.',
      scopes: TURN_ONLY,
      parameters: z.object({
        level: z.coerce.number().int().min(1).max(9).describe('Level of the slot spent'),
        spellId: idParam('Spell id from get_spell_list or the character sheet').optional(),
      }),
      execute: async ({ level, spellId }, context) => {
        const result = await sequelize.transaction(async (transaction) =>
          spellbookService.spendSlot(context.characterId, level, spellId, transaction)
        );
        context.addEvent(TurnEventTypeEnum.SPELL_SLOT_USED, result);

        return result;
      },
    }),

    defineTool({
      name: 'restore_spell_slots',
      description:
        'Give spell slots back through a story event or class feature, e.g. an artifact. Without a level, all slots return. With a level, that many slots of that level return. Never for resting: the player rests with the Rest button.',
      scopes: TURN_ONLY,
      parameters: z.object({
        level: z.coerce.number().int().min(1).max(9).optional(),
        amount: z.coerce.number().int().min(1).optional().describe('Only with a level; default all of that level'),
      }),
      execute: async ({ level, amount }, context) => {
        const slots = await sequelize.transaction(async (transaction) =>
          spellbookService.restoreSlots(context.characterId, level, level === undefined ? undefined : amount, transaction)
        );
        const summary = slots.map((slot) => ({ level: slot.level, remaining: slot.available - slot.used, available: slot.available }));
        context.addEvent(TurnEventTypeEnum.SPELL_SLOTS_RESTORED, { level: level ?? null, slots: summary });

        return { slots: summary };
      },
    }),

    defineTool({
      name: 'get_spell_list',
      description: 'The spells that exist in this world.',
      scopes: TURN_ONLY,
      parameters: z.object({
        search: z.string().optional(),
        level: z.coerce.number().int().min(0).max(9).optional(),
      }),
      execute: async ({ search, level }, context) => {
        const spells = await spellService.getByCampaignId(context.campaignId);
        return spells
          .filter((spell) => (level === undefined || spell.level === level) && matchesSearch(search, spell.name))
          .slice(0, 40)
          .map((spell) => ({
            id: spell.id,
            name: spell.name,
            level: spell.level,
            school: spell.school,
            description: shorten(spell.description),
          }));
      },
    }),

    defineTool({
      name: 'create_spell',
      description: 'Add a new spell to the world, e.g. one found in a tome. It is not learned automatically.',
      scopes: TURN_ONLY,
      parameters: z.object({
        name: textParam('Name'),
        description: textParam('What it does'),
        level: z.coerce.number().int().min(0).max(9),
        range: z.string().optional(),
        school: z
          .enum([
            'abjuration',
            'conjuration',
            'divination',
            'enchantment',
            'evocation',
            'illusion',
            'necromancy',
            'transmutation',
          ])
          .optional(),
        castingTime: z.nativeEnum(CastingTimeEnum).describe('What casting it costs in combat'),
        target: z.nativeEnum(SpellTargetEnum),
        damage: z.string().optional().describe('e.g. "2d6 fire"; for an attack or a save spell'),
        attackRoll: z.enum(['melee', 'ranged']).optional().describe('Set for a spell attack'),
        saveAbility: z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']).optional().describe('Set for a save spell'),
        halfOnSave: z.boolean().optional().describe('Save spell: half damage on a success'),
        healing: z.string().optional().describe('Healing dice, e.g. "1d8"'),
        reactionTrigger: z.string().optional().describe('For a reaction: what sets it off'),
      }),
      execute: async (
        { castingTime, target, damage, attackRoll, saveAbility, halfOnSave, healing, reactionTrigger, ...spell },
        context
      ) => {
        context.countCreation('spell');
        const created = await spellService.create(
          {
            ...spell,
            attackProperties: attackRoll
              ? { requiresRangedAttackRoll: attackRoll === 'ranged', damages: damage ? [damage] : [] }
              : null,
            spellSaveProperties: saveAbility
              ? {
                  savingThrowStat: saveAbility,
                  onFailDamagePercentage: 100,
                  onSuccessDamagePercentage: halfOnSave ? 50 : 0,
                  damages: damage ? [damage] : [],
                }
              : null,
            combat: { castingTime, target, healing: healing ?? null, reactionTrigger: reactionTrigger ?? null },
          },
          context.campaignId
        );

        return { spellId: created.id, name: created.name };
      },
    }),
  ];
}
