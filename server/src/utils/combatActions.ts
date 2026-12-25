// interfaces
import { AbilityKey } from '@/constants/dndRules';
import { CombatActionReturn, CombatTurnState } from '@/interfaces/ICombat';
import { ClassFeature, ClassResourceDataReturn } from '@/interfaces/IClass';
import { CharacterSheetReturn, EquipmentItemReturn, SpellbookSpellReturn } from '@/interfaces/IPlay';
import { SpellSlot } from '@/interfaces/ICharacter';

// utils
import {
  ActionCostEnum,
  CastingTimeEnum,
  CombatActionSourceEnum,
  CombatResolutionEnum,
  EquipmentSlotEnum,
  FeatureActivationEnum,
  SpellTargetEnum,
} from '@/utils/enums';
import { abilityModifierOf, MELEE_REACH_FEET, rangeFeetOf, weaponRangeFeet } from '@/utils/combatRules';
import { DiceExpression, describeDice, parseDice } from '@/utils/dice';

/** An action with everything needed to settle it; the client only sees the CombatActionReturn part. */
export type PlayerActionPlan = CombatActionReturn & {
  attackBonus?: number;
  damage?: DiceExpression[];
  /** Added once to the damage, e.g. the ability modifier */
  damageBonus?: number;
  saveAbility?: AbilityKey;
  saveDc?: number;
  saveSuccessPercent?: number;
  healing?: DiceExpression;
  healingBonus?: number;
  spellSlotLevel?: number;
  spellId?: number;
  resourceName?: string;
  resourceCost?: number;
};

export type PlayerCombatKit = {
  sheet: CharacterSheetReturn & { proficiencyBonus: number };
  items: EquipmentItemReturn[];
  spellcasting: {
    ability: AbilityKey;
    saveDc: number;
    attackBonus: number;
    spells: SpellbookSpellReturn[];
    slots: SpellSlot[];
  } | null;
  /** Unlocked class features */
  features: ClassFeature[];
  classResources: ClassResourceDataReturn[];
};

const COST_BY_ACTIVATION: Record<string, ActionCostEnum> = {
  [FeatureActivationEnum.ACTION]: ActionCostEnum.ACTION,
  [FeatureActivationEnum.BONUS_ACTION]: ActionCostEnum.BONUS_ACTION,
  [FeatureActivationEnum.REACTION]: ActionCostEnum.REACTION,
  [FeatureActivationEnum.FREE]: ActionCostEnum.FREE,
};

const COST_BY_CASTING_TIME: Record<string, ActionCostEnum> = {
  [CastingTimeEnum.ACTION]: ActionCostEnum.ACTION,
  [CastingTimeEnum.BONUS_ACTION]: ActionCostEnum.BONUS_ACTION,
  [CastingTimeEnum.REACTION]: ActionCostEnum.REACTION,
};

const formatBonus = (value: number): string => (value >= 0 ? `+${value}` : `${value}`);

/** Every action the player could take, with the reason when one cannot be taken right now. */
export function buildPlayerActions(kit: PlayerCombatKit, turn: CombatTurnState): PlayerActionPlan[] {
  const plans = [...weaponActions(kit), ...spellActions(kit), ...featureActions(kit), ...standardActions()];
  return plans.map((plan) => withTurnAvailability(plan, turn));
}

function withTurnAvailability(plan: PlayerActionPlan, turn: CombatTurnState): PlayerActionPlan {
  if (!plan.isAvailable) return plan;

  if (plan.cost === ActionCostEnum.ACTION && turn.actionUsed) {
    return { ...plan, isAvailable: false, unavailableReason: 'Action already used this turn' };
  }
  if (plan.cost === ActionCostEnum.BONUS_ACTION && turn.bonusActionUsed) {
    return { ...plan, isAvailable: false, unavailableReason: 'Bonus action already used this turn' };
  }
  if (plan.cost === ActionCostEnum.REACTION) {
    // First pass: reactions are listed, not yet offered when their trigger happens
    return { ...plan, isAvailable: false, unavailableReason: 'Reactions are used when their trigger happens (coming later)' };
  }

  return plan;
}

// ------------------------------------------
// Weapons
// ------------------------------------------

function weaponActions({ sheet, items }: PlayerCombatKit): PlayerActionPlan[] {
  const held = (slot: EquipmentSlotEnum): EquipmentItemReturn | undefined =>
    items.find((item) => item.equippedSlot === slot && item.weaponProperties);
  const main = held(EquipmentSlotEnum.TWO_HANDED) ?? held(EquipmentSlotEnum.RIGHT_HAND);
  const offHand = held(EquipmentSlotEnum.LEFT_HAND);

  const plans: PlayerActionPlan[] = [];
  if (main) plans.push(weaponPlan(sheet, main, false));
  if (offHand) plans.push(weaponPlan(sheet, offHand, !main ? false : true));
  if (!main && !offHand) plans.push(unarmedPlan(sheet));

  return plans;
}

function weaponPlan(sheet: PlayerCombatKit['sheet'], item: EquipmentItemReturn, isOffHand: boolean): PlayerActionPlan {
  const properties = (item.weaponProperties?.properties ?? []).map((property) => property.toLowerCase());
  const { isRanged, feet } = weaponRangeFeet(properties);
  const isFinesse = properties.some((property) => property.startsWith('finesse'));

  const strength = abilityModifierOf(sheet.stats.str);
  const dexterity = abilityModifierOf(sheet.stats.dex);
  const modifier = isRanged ? dexterity : isFinesse ? Math.max(strength, dexterity) : strength;
  const attackBonus = modifier + sheet.proficiencyBonus;
  const damage = parseDice(item.weaponProperties?.damage) ?? { count: 1, sides: 4, bonus: 0, damageType: null };
  // The off-hand attack adds no positive ability modifier to its damage
  const damageBonus = isOffHand ? Math.min(0, modifier) : modifier;

  const isLight = properties.some((property) => property.startsWith('light'));
  const offHandBlocked = isOffHand && !isLight;

  return {
    id: `${isOffHand ? 'offhand' : 'weapon'}:${item.inventoryId}`,
    name: isOffHand ? `${item.name} (off hand)` : item.name,
    source: CombatActionSourceEnum.WEAPON,
    cost: isOffHand ? ActionCostEnum.BONUS_ACTION : ActionCostEnum.ACTION,
    resolution: CombatResolutionEnum.ATTACK,
    target: 'enemy',
    rangeFeet: feet,
    detail: `${formatBonus(attackBonus)} to hit, ${describeDice(damage, damageBonus)}`,
    consumes: null,
    description: item.description,
    isAvailable: !offHandBlocked,
    unavailableReason: offHandBlocked ? 'Only a light weapon can attack from the off hand' : null,
    attackBonus,
    damage: [damage],
    damageBonus,
  };
}

function unarmedPlan(sheet: PlayerCombatKit['sheet']): PlayerActionPlan {
  const strength = abilityModifierOf(sheet.stats.str);
  const attackBonus = strength + sheet.proficiencyBonus;
  const damage: DiceExpression = { count: 0, sides: 0, bonus: 1, damageType: 'bludgeoning' };

  return {
    id: 'weapon:unarmed',
    name: 'Unarmed strike',
    source: CombatActionSourceEnum.WEAPON,
    cost: ActionCostEnum.ACTION,
    resolution: CombatResolutionEnum.ATTACK,
    target: 'enemy',
    rangeFeet: MELEE_REACH_FEET,
    detail: `${formatBonus(attackBonus)} to hit, ${describeDice(damage, strength)}`,
    consumes: null,
    description: null,
    isAvailable: true,
    unavailableReason: null,
    attackBonus,
    damage: [damage],
    damageBonus: strength,
  };
}

// ------------------------------------------
// Spells
// ------------------------------------------

function spellActions({ sheet, spellcasting }: PlayerCombatKit): PlayerActionPlan[] {
  if (!spellcasting) return [];

  const modifier = abilityModifierOf(sheet.stats[spellcasting.ability]);
  // Cantrips grow at levels 5, 11 and 17
  const cantripDice = 1 + [5, 11, 17].filter((level) => sheet.level >= level).length;

  return spellcasting.spells
    .filter((spell) => spell.combat && spell.combat.castingTime !== CastingTimeEnum.LONGER)
    .filter((spell) => spell.level === 0 || spell.isPrepared)
    .map((spell) => {
      const combat = spell.combat!;
      const slotLevel = spell.level === 0 ? null : lowestFreeSlot(spellcasting.slots, spell.level);
      const scale = (dice: DiceExpression): DiceExpression =>
        spell.level === 0 ? { ...dice, count: dice.count * cantripDice } : dice;

      const base = {
        id: `spell:${spell.spellId}`,
        name: spell.name,
        source: CombatActionSourceEnum.SPELL,
        cost: COST_BY_CASTING_TIME[combat.castingTime],
        rangeFeet: rangeFeetOf(spell.range),
        consumes: spell.level === 0 ? null : `Level ${slotLevel ?? spell.level} slot`,
        description: spell.description,
        spellId: spell.spellId,
        spellSlotLevel: slotLevel ?? undefined,
        isAvailable: true,
        unavailableReason: null as string | null,
      };

      const plan = spellPlan(spell, base, spellcasting, modifier, scale);
      if (combat.target === SpellTargetEnum.AREA) {
        return { ...plan, isAvailable: false, unavailableReason: 'Area spells come in a later update' };
      }
      if (spell.level > 0 && slotLevel === null) {
        return { ...plan, isAvailable: false, unavailableReason: `No spell slot of level ${spell.level} or higher left` };
      }

      return plan;
    });
}

function spellPlan(
  spell: SpellbookSpellReturn,
  base: Omit<PlayerActionPlan, 'resolution' | 'target' | 'detail'>,
  spellcasting: NonNullable<PlayerCombatKit['spellcasting']>,
  modifier: number,
  scale: (dice: DiceExpression) => DiceExpression
): PlayerActionPlan {
  const combat = spell.combat!;
  const damages = (list: string[] | undefined): DiceExpression[] =>
    (list ?? []).map((text) => parseDice(text)).filter((dice): dice is DiceExpression => dice !== null).map(scale);
  const describeAll = (dice: DiceExpression[]): string => dice.map((entry) => describeDice(entry)).join(' + ');

  if (spell.attackProperties) {
    const damage = damages(spell.attackProperties.damages);
    return {
      ...base,
      resolution: CombatResolutionEnum.ATTACK,
      target: 'enemy',
      detail: `${formatBonus(spellcasting.attackBonus)} to hit${damage.length ? `, ${describeAll(damage)}` : ''}`,
      attackBonus: spellcasting.attackBonus,
      damage,
      damageBonus: 0,
    };
  }

  if (spell.saveProperties) {
    const damage = damages(spell.saveProperties.damages);
    const ability = spell.saveProperties.savingThrowStat as AbilityKey;
    return {
      ...base,
      resolution: CombatResolutionEnum.SAVE,
      target: 'enemy',
      detail: `DC ${spellcasting.saveDc} ${ability.toUpperCase()} save${damage.length ? `, ${describeAll(damage)}` : ''}`,
      saveAbility: ability,
      saveDc: spellcasting.saveDc,
      saveSuccessPercent: spell.saveProperties.onSuccessDamagePercentage,
      damage,
      damageBonus: 0,
    };
  }

  const healing = parseDice(combat.healing);
  if (healing) {
    return {
      ...base,
      resolution: CombatResolutionEnum.HEAL,
      target: combat.target === SpellTargetEnum.SELF ? 'self' : 'ally',
      detail: `Heals ${describeDice(healing, modifier)}`,
      healing,
      healingBonus: modifier,
    };
  }

  return {
    ...base,
    resolution: CombatResolutionEnum.EFFECT,
    target: combat.target === SpellTargetEnum.SELF ? 'self' : 'enemy',
    detail: combat.reactionTrigger ? `Reaction: ${combat.reactionTrigger}` : 'Effect described by the spell',
  };
}

function lowestFreeSlot(slots: SpellSlot[], minimumLevel: number): number | null {
  const free = slots
    .filter((slot) => slot.level >= minimumLevel && slot.used < slot.available)
    .sort((first, second) => first.level - second.level);

  return free[0]?.level ?? null;
}

// ------------------------------------------
// Class features
// ------------------------------------------

function featureActions({ sheet, features, classResources }: PlayerCombatKit): PlayerActionPlan[] {
  return features
    .filter((feature) => feature.activation && feature.activation !== FeatureActivationEnum.PASSIVE)
    .map((feature) => {
      const resource = classResources.find((entry) =>
        entry.usage?.usedBy.some((name) => name.trim().toLowerCase() === feature.name.trim().toLowerCase())
      );
      const owned = resource ? sheet.resources.find((entry) => entry.name.toLowerCase() === resource.name.toLowerCase()) : null;
      const resourceCost = resource?.usage?.costPerUse ?? 0;
      const hasEnough = !resource || (owned !== undefined && owned !== null && owned.current >= resourceCost);

      return {
        id: `feature:${feature.name}`,
        name: feature.name,
        source: CombatActionSourceEnum.FEATURE,
        cost: COST_BY_ACTIVATION[feature.activation!],
        resolution: CombatResolutionEnum.EFFECT,
        target: 'none' as const,
        rangeFeet: 0,
        detail: feature.trigger ? `Reaction: ${feature.trigger}` : 'Effect described by the feature',
        consumes: resource ? `${resourceCost} ${resource.name}` : null,
        description: feature.description,
        isAvailable: hasEnough,
        unavailableReason: hasEnough ? null : `Not enough ${resource?.name}`,
        resourceName: resource?.name,
        resourceCost: resource ? resourceCost : undefined,
      };
    });
}

// ------------------------------------------
// Standard actions
// ------------------------------------------

function standardActions(): PlayerActionPlan[] {
  const standard = (
    key: 'dash' | 'dodge' | 'disengage',
    name: string,
    resolution: CombatResolutionEnum,
    detail: string
  ): PlayerActionPlan => ({
    id: `standard:${key}`,
    name,
    source: CombatActionSourceEnum.STANDARD,
    cost: ActionCostEnum.ACTION,
    resolution,
    target: 'self',
    rangeFeet: 0,
    detail,
    consumes: null,
    description: null,
    isAvailable: true,
    unavailableReason: null,
  });

  return [
    standard('dash', 'Dash', CombatResolutionEnum.DASH, 'Double your movement this turn'),
    standard('dodge', 'Dodge', CombatResolutionEnum.DODGE, 'Attacks against you have disadvantage until your next turn'),
    standard('disengage', 'Disengage', CombatResolutionEnum.DISENGAGE, 'Move away without provoking'),
  ];
}
