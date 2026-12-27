import { z } from 'zod';

// constants
import { ABILITY_KEYS, AbilityKey, ALIGNMENTS } from '@/constants/dndRules';
import {
  GEAR_EQUIP_SLOTS,
  HIT_DICE,
  ITEM_CATEGORIES,
  ITEM_RARITIES,
  ITEM_TYPES,
  MAX_ARMOR_CLASS,
  MAX_CHALLENGE_RATING,
  MAX_CLASS_LEVEL,
  MAX_ITEM_COST,
  MAX_ITEM_WEIGHT,
  MAX_LAYOUT_PROMPT_LENGTH,
  MAX_PROSE_LENGTH,
  MIN_STARTING_SPELLS_KNOWN,
  POI_TYPES,
  PREPARED_LEVEL_BONUSES,
  SAVE_SUCCESS_PERCENTS,
  SPELL_SCHOOL_VALUES,
} from '@/constants/workshopRules';

// utils
import { parseDice } from '@/utils/dice';
import {
  CastingTimeEnum,
  CreatureActionCostEnum,
  CreatureActionKindEnum,
  FactionReputationEnum,
  FeatureActivationEnum,
  SpellPreparationTypeEnum,
  SpellTargetEnum,
  StatKeyEnum,
} from '@/utils/enums';

// ==========================================
// Shared fields
// ==========================================

const requiredText = (max: number) => z.string().trim().min(1, 'Required').max(max, `At most ${max} characters`);

/** Blank and missing both become null */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `At most ${max} characters`)
    .nullish()
    .transform((value) => value || null);

/** A hidden or unused field: whatever was sent, it is checked later or dropped */
const optionalNumber = z.number().int().min(0).nullish().transform((value) => value ?? null);

const dice = z
  .string()
  .trim()
  .max(60)
  .refine((value) => parseDice(value) !== null, 'Not a dice expression, e.g. "2d6+3 fire"');

const optionalDice = dice.nullish().transform((value) => value ?? null);

const id = z.number().int().positive();

const uniqueIds = z
  .array(id)
  .default([])
  .transform((ids) => [...new Set(ids)]);

const ability = z.enum(ABILITY_KEYS as [AbilityKey, ...AbilityKey[]]);

const abilityScore = z.number().int().min(1).max(30);

const abilityScores = z.object({
  str: abilityScore,
  dex: abilityScore,
  con: abilityScore,
  int: abilityScore,
  wis: abilityScore,
  cha: abilityScore,
});

const issue = (ctx: z.RefinementCtx, path: (string | number)[], message: string): void => {
  ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
};

/** Exactly one value for each level 1 to 20, returned in level order */
const levelProgression = z
  .array(z.object({ level: z.number().int().min(1).max(MAX_CLASS_LEVEL), value: z.number().int().min(0).max(1000) }))
  .length(MAX_CLASS_LEVEL, `Needs a value for every level 1-${MAX_CLASS_LEVEL}`)
  .refine((rows) => new Set(rows.map((row) => row.level)).size === rows.length, 'Each level may appear only once')
  .transform((rows) => [...rows].sort((a, b) => a.level - b.level));

// ==========================================
// Blueprint, world, areas, POIs
// ==========================================

export const BlueprintSchema = z.object({
  name: requiredText(255),
  language: requiredText(50),
  themePrompt: requiredText(5000),
});

export const WorldSchema = z.object({
  name: requiredText(255),
  description: requiredText(MAX_PROSE_LENGTH),
  currencyName: requiredText(50),
  descriptiveOverview: optionalText(MAX_PROSE_LENGTH),
});

const lore = z
  .object({ title: requiredText(150), content: requiredText(MAX_PROSE_LENGTH) })
  .nullish()
  .transform((value) => value ?? null);

export const AreaSchema = z.object({
  parentAreaId: id.nullish().transform((value) => value ?? null),
  levelType: requiredText(50),
  name: requiredText(255),
  description: requiredText(MAX_PROSE_LENGTH),
  descriptiveOverview: optionalText(MAX_PROSE_LENGTH),
  descriptiveLocation: optionalText(MAX_PROSE_LENGTH),
  factionIds: uniqueIds,
  lore,
});

export const PoiSchema = z.object({
  areaId: id,
  name: requiredText(255),
  type: z.enum(POI_TYPES),
  description: requiredText(MAX_PROSE_LENGTH),
  descriptiveOverview: optionalText(MAX_PROSE_LENGTH),
  descriptiveLocation: optionalText(MAX_PROSE_LENGTH),
  lore,
});

/** A campaign does not record what kind of place it is */
export const CampaignPoiSchema = PoiSchema.extend({ type: PoiSchema.shape.type.default('other') });

export const DrawMapSchema = z.object({ layoutPrompt: optionalText(MAX_LAYOUT_PROMPT_LENGTH) }).default({});

// ==========================================
// Modules
// ==========================================

export const FactionSchema = z.object({
  name: requiredText(100),
  description: requiredText(MAX_PROSE_LENGTH),
  reputation: z.nativeEnum(FactionReputationEnum),
  influence: z.number().int().min(0).max(100),
});

export const RaceSchema = z.object({
  name: requiredText(100),
  description: requiredText(MAX_PROSE_LENGTH),
  speed: z.number().int().positive().max(1000),
  languages: z.array(requiredText(50)).default([]),
  traits: z
    .array(z.object({ name: requiredText(100), description: requiredText(MAX_PROSE_LENGTH), type: z.enum(['passive', 'active']) }))
    .default([]),
});

const statBonuses = z
  .array(z.object({ modifier: z.nativeEnum(StatKeyEnum), value: z.number().int().min(-1000).max(1000) }))
  .nullish()
  .transform((rows) => (rows && rows.length > 0 ? rows : null));

export const ItemSchema = z
  .object({
    name: requiredText(100),
    description: requiredText(MAX_PROSE_LENGTH),
    appearance: optionalText(MAX_PROSE_LENGTH),
    type: z.enum(ITEM_TYPES),
    category: requiredText(50),
    rarity: z.enum(ITEM_RARITIES),
    equipSlot: z.string().nullish(),
    cost: z.number().min(0).max(MAX_ITEM_COST),
    weight: z.number().min(0).max(MAX_ITEM_WEIGHT),
    weaponProperties: z
      .object({ damage: dice, properties: z.array(requiredText(100)).default([]) })
      .nullish(),
    armorProperties: z
      .object({
        strRequirements: z.number().int().min(0).max(30),
        ac: z.number().int().min(0).max(MAX_ARMOR_CLASS),
        stealthDisadvantage: z.boolean(),
      })
      .nullish(),
    flatBonus: statBonuses,
    overrideBonus: statBonuses,
  })
  .superRefine((item, ctx) => {
    if (!ITEM_CATEGORIES[item.type].includes(item.category)) {
      issue(ctx, ['category'], `Not a ${item.type} category`);
    }
    if (item.type === 'weapon' && !item.weaponProperties) issue(ctx, ['weaponProperties'], 'Required for a weapon');
    if (item.type === 'armor' && !item.armorProperties) issue(ctx, ['armorProperties'], 'Required for armor');
    const slots: readonly string[] = GEAR_EQUIP_SLOTS;
    if (item.type === 'gear' && item.equipSlot && !slots.includes(item.equipSlot)) {
      issue(ctx, ['equipSlot'], 'Unknown equip slot');
    }
  })
  .transform((item) => ({
    ...item,
    equipSlot: { weapon: 'hand', armor: 'armor', gear: item.equipSlot || null }[item.type],
    weaponProperties: item.type === 'weapon' ? (item.weaponProperties ?? null) : null,
    armorProperties: item.type === 'armor' ? (item.armorProperties ?? null) : null,
  }));

export const SpellSchema = z
  .object({
    name: requiredText(100),
    description: requiredText(MAX_PROSE_LENGTH),
    level: z.number().int().min(0).max(9),
    range: requiredText(50),
    school: z.enum(SPELL_SCHOOL_VALUES),
    attackProperties: z
      .object({ requiresRangedAttackRoll: z.boolean(), damages: z.array(dice).default([]) })
      .nullish()
      .transform((value) => value ?? null),
    spellSaveProperties: z
      .object({
        savingThrowStat: ability,
        onSuccessDamagePercentage: z.number().min(0).max(100),
        onFailDamagePercentage: z.number().min(0).max(100),
        damages: z.array(dice).default([]),
      })
      .nullish()
      .transform((value) => value ?? null),
    combat: z.object({
      castingTime: z.nativeEnum(CastingTimeEnum),
      target: z.nativeEnum(SpellTargetEnum),
      healing: optionalDice,
      reactionTrigger: optionalText(200),
    }),
  })
  .transform((spell) => ({
    ...spell,
    combat: {
      ...spell.combat,
      reactionTrigger: spell.combat.castingTime === CastingTimeEnum.REACTION ? spell.combat.reactionTrigger : null,
    },
  }));

const spellcasting = z
  .object({
    spellcastingAbility: ability,
    spellcastingType: z.enum(['full', 'half', 'third', 'pact_magic']),
    preparationType: z.nativeEnum(SpellPreparationTypeEnum),
    maxCantripKnown: levelProgression,
    maxSpellKnown: levelProgression.nullish(),
    preparedLevelBonus: z.number().nullish(),
  })
  .superRefine((value, ctx) => {
    if (value.preparationType === SpellPreparationTypeEnum.PREPARED) {
      const bonuses: readonly number[] = PREPARED_LEVEL_BONUSES;
      if (!bonuses.includes(value.preparedLevelBonus ?? -1)) {
        issue(ctx, ['preparedLevelBonus'], `Must be one of ${bonuses.join(', ')}`);
      }
      return;
    }
    if (!value.maxSpellKnown) {
      issue(ctx, ['maxSpellKnown'], 'Required for this preparation type');
    } else if (value.maxSpellKnown[0].value < MIN_STARTING_SPELLS_KNOWN) {
      issue(ctx, ['maxSpellKnown'], `At least ${MIN_STARTING_SPELLS_KNOWN} at level 1`);
    }
  });

const classFeature = z
  .object({
    name: requiredText(100),
    description: requiredText(MAX_PROSE_LENGTH),
    level: z.number().int().min(1).max(MAX_CLASS_LEVEL),
    type: z.enum(['passive', 'active']),
    activation: z.nativeEnum(FeatureActivationEnum).nullish(),
    trigger: optionalText(200),
  })
  .superRefine((feature, ctx) => {
    if (feature.type === 'active' && (!feature.activation || feature.activation === FeatureActivationEnum.PASSIVE)) {
      issue(ctx, ['activation'], 'Pick how an active feature is used');
    }
  })
  .transform((feature) => {
    const activation =
      feature.type === 'passive' ? FeatureActivationEnum.PASSIVE : (feature.activation as FeatureActivationEnum);
    return { ...feature, activation, trigger: activation === FeatureActivationEnum.REACTION ? feature.trigger : null };
  });

const recovery = z
  .object({ value: z.number().min(0).max(1000), type: z.enum(['percentage', 'flat']) })
  .superRefine((value, ctx) => {
    if (value.type === 'percentage' && value.value > 100) issue(ctx, ['value'], 'At most 100 percent');
  });

const classResource = z.object({
  name: requiredText(100),
  description: optionalText(MAX_PROSE_LENGTH),
  maxPerLevel: levelProgression,
  resourceRecovery: z.object({ short: recovery, long: recovery }),
  usage: z.object({ usedBy: z.array(z.string().trim().min(1)).default([]), costPerUse: z.number().int().min(1) }),
});

export const ClassSchema = z
  .object({
    name: requiredText(100),
    description: requiredText(MAX_PROSE_LENGTH),
    hitDie: z.number().refine((value) => (HIT_DICE as readonly number[]).includes(value), 'Must be 6, 8, 10 or 12'),
    savingThrows: z
      .array(ability)
      .length(2, 'Pick two saving throws')
      .refine(([first, second]) => first !== second, 'The two saving throws must be different abilities'),
    spellcastingProperties: spellcasting.nullish(),
    features: z.array(classFeature),
    resources: z.array(classResource).default([]),
    spellIds: uniqueIds,
  })
  .superRefine((cls, ctx) => {
    if (!cls.features.some((feature) => feature.level === 1)) issue(ctx, ['features'], 'Needs a feature at level 1');
    const featureNames = new Set(cls.features.map((feature) => feature.name));
    cls.resources.forEach((resource, index) => {
      const unknown = resource.usage.usedBy.filter((name) => !featureNames.has(name));
      if (unknown.length > 0) {
        issue(ctx, ['resources', index, 'usage', 'usedBy'], `Not a feature of this class: ${unknown.join(', ')}`);
      }
    });
  })
  .transform((cls) => {
    const casting = cls.spellcastingProperties;
    if (!casting) return { ...cls, spellcastingProperties: null, spellIds: [] };

    const shared = {
      spellcastingAbility: casting.spellcastingAbility,
      spellcastingType: casting.spellcastingType,
      maxCantripKnown: casting.maxCantripKnown,
    };
    return {
      ...cls,
      spellcastingProperties:
        casting.preparationType === SpellPreparationTypeEnum.PREPARED
          ? {
              ...shared,
              preparationType: 'prepared' as const,
              maxSpellKnown: null,
              preparedLevelBonus: casting.preparedLevelBonus as 0 | 50 | 100,
            }
          : {
              ...shared,
              preparationType: casting.preparationType as 'known' | 'pact_magic',
              maxSpellKnown: casting.maxSpellKnown ?? [],
              preparedLevelBonus: null,
            },
    };
  });

const creatureAction = z
  .object({
    name: requiredText(100),
    description: requiredText(MAX_PROSE_LENGTH),
    cost: z.nativeEnum(CreatureActionCostEnum),
    kind: z.nativeEnum(CreatureActionKindEnum),
    attackBonus: z.number().int().min(-10).max(30).nullish(),
    damage: optionalDice,
    reachFeet: optionalNumber,
    rangeFeet: optionalNumber,
    saveAbility: ability.nullish(),
    saveDc: optionalNumber,
    saveSuccessPercent: z.number().nullish(),
    healing: optionalDice,
    attacks: z.array(z.string().trim().min(1)).nullish(),
  })
  .superRefine((action, ctx) => {
    const need = (field: string, value: unknown): void => {
      if (value === null || value === undefined) issue(ctx, [field], 'Required for this kind of action');
    };
    const needReachOrRange = (): void => need('reachFeet', action.reachFeet ?? action.rangeFeet);

    switch (action.kind) {
      case CreatureActionKindEnum.ATTACK:
        need('attackBonus', action.attackBonus);
        need('damage', action.damage);
        needReachOrRange();
        break;
      case CreatureActionKindEnum.SAVE: {
        need('saveAbility', action.saveAbility);
        need('saveDc', action.saveDc);
        need('damage', action.damage);
        const percents: readonly number[] = SAVE_SUCCESS_PERCENTS;
        if (!percents.includes(action.saveSuccessPercent ?? -1)) issue(ctx, ['saveSuccessPercent'], 'Must be 0 or 50');
        needReachOrRange();
        break;
      }
      case CreatureActionKindEnum.HEAL:
        need('healing', action.healing);
        need('rangeFeet', action.rangeFeet);
        break;
      case CreatureActionKindEnum.MULTIATTACK:
        if (!action.attacks?.length) issue(ctx, ['attacks'], 'Pick the attacks it makes');
        break;
    }
  })
  .transform((action) => {
    const isAttack = action.kind === CreatureActionKindEnum.ATTACK;
    const isSave = action.kind === CreatureActionKindEnum.SAVE;
    const isHeal = action.kind === CreatureActionKindEnum.HEAL;

    return {
      name: action.name,
      description: action.description,
      cost: action.cost,
      kind: action.kind,
      attackBonus: isAttack ? (action.attackBonus ?? null) : null,
      damage: isAttack || isSave ? action.damage : null,
      reachFeet: isAttack || isSave ? action.reachFeet : null,
      rangeFeet: isAttack || isSave || isHeal ? action.rangeFeet : null,
      saveAbility: isSave ? (action.saveAbility ?? null) : null,
      saveDc: isSave ? action.saveDc : null,
      saveSuccessPercent: isSave ? (action.saveSuccessPercent ?? null) : null,
      healing: isHeal ? action.healing : null,
      attacks: action.kind === CreatureActionKindEnum.MULTIATTACK ? (action.attacks ?? null) : null,
    };
  });

/** A multiattack may only name attacks of the same creature */
const creatureActions = z.array(creatureAction).superRefine((actions, ctx) => {
  const attackNames = new Set(
    actions.filter((action) => action.kind === CreatureActionKindEnum.ATTACK).map((action) => action.name)
  );
  actions.forEach((action, index) => {
    if (action.attacks?.some((name) => !attackNames.has(name))) {
      issue(ctx, [index, 'attacks'], 'Only its own attacks can be picked');
    }
  });
});

export const NpcSchema = z.object({
  name: requiredText(100),
  raceId: id,
  alignment: z.enum(ALIGNMENTS),
  appearance: optionalText(MAX_PROSE_LENGTH),
  personality: optionalText(MAX_PROSE_LENGTH),
  backstory: optionalText(MAX_PROSE_LENGTH),
  mannerism: optionalText(MAX_PROSE_LENGTH),
  location: z
    .object({
      poiId: id,
      position: z
        .object({ x: z.number().int().min(0), y: z.number().int().min(0) })
        .nullish()
        .transform((value) => value ?? null),
    })
    .nullish()
    .transform((value) => value ?? null),
  combatProfile: z
    .object({
      ac: z.number().int().min(1).max(MAX_ARMOR_CLASS),
      maxHp: z.number().int().min(1).max(10_000),
      speed: z.number().int().min(0).max(1000),
      stat: abilityScores,
      crEquivalent: z.number().min(0).max(MAX_CHALLENGE_RATING),
      actions: creatureActions.refine(
        (actions) => actions.some((action) => action.kind === CreatureActionKindEnum.ATTACK),
        'Someone who can fight needs at least one attack'
      ),
    })
    .nullish()
    .transform((value) => value ?? null),
});

/** The AI writes alignments its own way, also in the language of the campaign */
export const CampaignNpcSchema = NpcSchema.extend({ alignment: requiredText(50) });

const movement = z.number().int().min(0).max(1000);

export const MonsterSchema = z
  .object({
    name: requiredText(100),
    description: requiredText(MAX_PROSE_LENGTH),
    appearance: optionalText(MAX_PROSE_LENGTH),
    alignment: z.enum(ALIGNMENTS).nullish().transform((value) => value ?? null),
    size: requiredText(20),
    type: requiredText(50),
    minHp: z.number().int().min(1).max(10_000),
    maxHp: z.number().int().min(1).max(10_000),
    ac: z.number().int().min(1).max(MAX_ARMOR_CLASS),
    cr: z.number().min(0).max(MAX_CHALLENGE_RATING),
    stat: abilityScores,
    speed: z.object({ walk: movement, climb: movement, swim: movement, burrow: movement, fly: movement }),
    actions: creatureActions,
  })
  .superRefine((monster, ctx) => {
    if (monster.minHp > monster.maxHp) issue(ctx, ['maxHp'], 'Must be at least the minimum hit points');
  });

export const CreateFromBlueprintSchema = z.object({
  blueprintId: id,
  name: requiredText(255),
});
