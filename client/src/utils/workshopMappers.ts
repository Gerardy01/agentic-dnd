// Server row -> form values -> request body, per module. Fields a condition hides are sent as null.
import { ABILITIES, CLASS_LEVELS, SPEED_KINDS } from '@/constants/workshopRules';
import type { ItemDataReturn } from '@/models/itemInterfaces';
import type { FactionDataReturn } from '@/models/factionInterfaces';
import type { RaceDataReturn } from '@/models/raceInterfaces';
import type { NpcWithDetailsReturn } from '@/models/npcInterfaces';
import type {
  AbilityScores,
  Activation,
  ClassBody,
  CreatureActionBody,
  FactionBody,
  ItemBody,
  LevelValue,
  LoreBody,
  MonsterBody,
  NpcBody,
  Position,
  RaceBody,
  Recovery,
  SpellBody,
  SpellcastingBody,
  WorkshopClass,
  WorkshopMonster,
  WorkshopSpell,
} from '@/models/workshopInterfaces';

export const text = (value: string | null | undefined): string => value?.trim() ?? '';
const optionalText = (value: string | null | undefined): string | null => value?.trim() || null;

export const emptyProgression = (): LevelValue[] => CLASS_LEVELS.map((level) => ({ level, value: 0 }));

/** Always 20 entries in level order, keeping what is already there */
export const fullProgression = (entries: LevelValue[] | null | undefined): LevelValue[] => {
  const byLevel = new Map((entries ?? []).map((entry) => [entry.level, entry.value]));
  return CLASS_LEVELS.map((level) => ({ level, value: byLevel.get(level) ?? 0 }));
};

const defaultScores = (): AbilityScores =>
  Object.fromEntries(ABILITIES.map((ability) => [ability, 10])) as AbilityScores;

export const loreBody = (lore: Partial<LoreBody> | null | undefined): LoreBody | null => {
  const title = text(lore?.title);
  const content = text(lore?.content);
  return title || content ? { title, content } : null;
};

// ------------------------------------------
// Faction, race
// ------------------------------------------

export const factionValues = (row?: FactionDataReturn): FactionBody => ({
  name: row?.name ?? '',
  description: row?.description ?? '',
  reputation: row?.reputation ?? 'neutral',
  influence: row?.influence ?? 50,
});

export const factionBody = (values: FactionBody): FactionBody => ({
  name: text(values.name),
  description: text(values.description),
  reputation: values.reputation,
  influence: values.influence,
});

export const raceValues = (row?: RaceDataReturn): RaceBody => ({
  name: row?.name ?? '',
  description: row?.description ?? '',
  speed: row?.speed ?? 30,
  languages: row?.languages ?? [],
  traits: row?.traits ?? [],
});

export const raceBody = (values: RaceBody): RaceBody => ({
  name: text(values.name),
  description: text(values.description),
  speed: values.speed,
  languages: values.languages ?? [],
  traits: (values.traits ?? []).map((trait) => ({
    name: text(trait.name),
    description: text(trait.description),
    type: trait.type,
  })),
});

// ------------------------------------------
// Item
// ------------------------------------------

export type ItemFormValues = ItemBody;

export const itemValues = (row?: ItemDataReturn): ItemFormValues => ({
  name: row?.name ?? '',
  description: row?.description ?? '',
  appearance: row?.appearance ?? '',
  type: (row?.type as ItemBody['type']) ?? 'gear',
  category: row?.category ?? '',
  rarity: row?.rarity ?? 'common',
  equipSlot: row?.equipSlot ?? null,
  cost: row?.cost ?? 0,
  weight: row?.weight ?? 0,
  weaponProperties: row?.weaponProperties ?? null,
  armorProperties: row?.armorProperties ?? null,
  flatBonus: row?.flatBonus ?? [],
  overrideBonus: row?.overrideBonus ?? [],
});

export const itemBody = (values: ItemFormValues): ItemBody => {
  const isWeapon = values.type === 'weapon';
  const isArmor = values.type === 'armor';
  let equipSlot = values.equipSlot ?? null;
  if (isWeapon) equipSlot = 'hand';
  if (isArmor) equipSlot = 'armor';

  return {
    name: text(values.name),
    description: text(values.description),
    appearance: text(values.appearance),
    type: values.type,
    category: values.category,
    rarity: values.rarity,
    equipSlot,
    cost: values.cost,
    weight: values.weight,
    weaponProperties: isWeapon
      ? { damage: values.weaponProperties?.damage ?? '', properties: values.weaponProperties?.properties ?? [] }
      : null,
    armorProperties: isArmor
      ? {
          ac: values.armorProperties?.ac ?? 10,
          strRequirements: values.armorProperties?.strRequirements ?? 0,
          stealthDisadvantage: values.armorProperties?.stealthDisadvantage ?? false,
        }
      : null,
    flatBonus: values.flatBonus?.length ? values.flatBonus : null,
    overrideBonus: values.overrideBonus?.length ? values.overrideBonus : null,
  };
};

// ------------------------------------------
// Spell
// ------------------------------------------

export type SpellFormValues = SpellBody & { hasAttack: boolean; hasSave: boolean; heals: boolean };

export const spellValues = (row?: WorkshopSpell): SpellFormValues => ({
  name: row?.name ?? '',
  description: row?.description ?? '',
  level: row?.level ?? 0,
  range: row?.range ?? '',
  school: row?.school ?? 'evocation',
  attackProperties: row?.attackProperties ?? null,
  spellSaveProperties: row?.spellSaveProperties
    ? { ...row.spellSaveProperties, damages: row.spellSaveProperties.damages ?? [] }
    : null,
  combat: {
    castingTime: row?.combat?.castingTime ?? 'action',
    target: row?.combat?.target ?? 'creature',
    healing: row?.combat?.healing ?? null,
    reactionTrigger: row?.combat?.reactionTrigger ?? null,
  },
  hasAttack: !!row?.attackProperties,
  hasSave: !!row?.spellSaveProperties,
  heals: !!row?.combat?.healing,
});

export const spellBody = (values: SpellFormValues): SpellBody => ({
  name: text(values.name),
  description: text(values.description),
  level: values.level,
  range: text(values.range),
  school: values.school,
  attackProperties: values.hasAttack
    ? {
        requiresRangedAttackRoll: values.attackProperties?.requiresRangedAttackRoll ?? false,
        damages: values.attackProperties?.damages ?? [],
      }
    : null,
  spellSaveProperties: values.hasSave
    ? {
        savingThrowStat: values.spellSaveProperties?.savingThrowStat ?? 'dex',
        onSuccessDamagePercentage: values.spellSaveProperties?.onSuccessDamagePercentage ?? 50,
        onFailDamagePercentage: values.spellSaveProperties?.onFailDamagePercentage ?? 100,
        damages: values.spellSaveProperties?.damages ?? [],
      }
    : null,
  combat: {
    castingTime: values.combat.castingTime,
    target: values.combat.target,
    healing: values.heals ? values.combat.healing : null,
    reactionTrigger: values.combat.castingTime === 'reaction' ? optionalText(values.combat.reactionTrigger) : null,
  },
});

// ------------------------------------------
// Class
// ------------------------------------------

export interface FeatureValues {
  /** Form-only id, so a resource keeps pointing at a feature that is renamed */
  uid: string;
  name: string;
  description: string;
  level: number;
  type: 'passive' | 'active';
  activation: Activation;
  trigger: string | null;
}

export interface ResourceValues {
  name: string;
  description: string;
  maxPerLevel: LevelValue[];
  resourceRecovery: { short: Recovery; long: Recovery };
  usage: { usedBy: string[]; costPerUse: number };
}

export interface ClassFormValues {
  name: string;
  description: string;
  hitDie: ClassBody['hitDie'];
  savingThrows: ClassBody['savingThrows'];
  canCast: boolean;
  spellcastingProperties: Partial<SpellcastingBody>;
  features: FeatureValues[];
  resources: ResourceValues[];
  spellIds: number[];
}

let uidCounter = 0;
export const nextUid = (): string => `feature-${(uidCounter += 1)}`;

export const newResource = (): ResourceValues => ({
  name: '',
  description: '',
  maxPerLevel: emptyProgression(),
  resourceRecovery: { short: { value: 0, type: 'flat' }, long: { value: 100, type: 'percentage' } },
  usage: { usedBy: [], costPerUse: 1 },
});

export const classValues = (row?: WorkshopClass): ClassFormValues => {
  const features: FeatureValues[] = (row?.features ?? []).map((feature) => ({
    uid: nextUid(),
    name: feature.name,
    description: feature.description,
    level: feature.level,
    type: feature.type,
    activation: feature.activation ?? (feature.type === 'passive' ? 'passive' : 'action'),
    trigger: feature.trigger ?? null,
  }));
  const uidByName = new Map(features.map((feature) => [feature.name, feature.uid]));
  const casting = row?.spellcastingProperties;

  return {
    name: row?.name ?? '',
    description: row?.description ?? '',
    hitDie: (row?.hitDie as ClassBody['hitDie']) ?? 8,
    savingThrows: row?.savingThrows ?? [],
    canCast: !!casting,
    spellcastingProperties: {
      spellcastingAbility: casting?.spellcastingAbility ?? 'int',
      spellcastingType: casting?.spellcastingType ?? 'full',
      preparationType: casting?.preparationType ?? 'prepared',
      maxCantripKnown: fullProgression(casting?.maxCantripKnown),
      maxSpellKnown: fullProgression(casting?.maxSpellKnown),
      preparedLevelBonus: casting?.preparedLevelBonus ?? 100,
    },
    features,
    resources: (row?.resources ?? []).map((resource) => ({
      name: resource.name,
      description: resource.description ?? '',
      maxPerLevel: fullProgression(resource.maxPerLevel),
      resourceRecovery: resource.resourceRecovery ?? newResource().resourceRecovery,
      usage: {
        usedBy: (resource.usage?.usedBy ?? []).flatMap((name) => uidByName.get(name) ?? []),
        costPerUse: resource.usage?.costPerUse ?? 1,
      },
    })),
    spellIds: row?.spellIds ?? [],
  };
};

export const classBody = (values: ClassFormValues): ClassBody => {
  const casting = values.spellcastingProperties;
  const isPrepared = casting.preparationType === 'prepared';
  const nameByUid = new Map(values.features.map((feature) => [feature.uid, text(feature.name)]));

  return {
    name: text(values.name),
    description: text(values.description),
    hitDie: values.hitDie,
    savingThrows: values.savingThrows,
    spellcastingProperties: values.canCast
      ? {
          spellcastingAbility: casting.spellcastingAbility ?? 'int',
          spellcastingType: casting.spellcastingType ?? 'full',
          preparationType: casting.preparationType ?? 'prepared',
          maxCantripKnown: fullProgression(casting.maxCantripKnown),
          maxSpellKnown: isPrepared ? null : fullProgression(casting.maxSpellKnown),
          preparedLevelBonus: isPrepared ? (casting.preparedLevelBonus ?? 100) : null,
        }
      : null,
    features: values.features.map((feature) => ({
      name: text(feature.name),
      description: text(feature.description),
      level: feature.level,
      type: feature.type,
      activation: feature.type === 'passive' ? 'passive' : feature.activation,
      trigger: feature.type === 'active' && feature.activation === 'reaction' ? optionalText(feature.trigger) : null,
    })),
    resources: values.resources.map((resource) => ({
      name: text(resource.name),
      description: text(resource.description),
      maxPerLevel: fullProgression(resource.maxPerLevel),
      resourceRecovery: resource.resourceRecovery,
      usage: {
        usedBy: (resource.usage.usedBy ?? []).flatMap((uid) => nameByUid.get(uid) || []),
        costPerUse: resource.usage.costPerUse,
      },
    })),
    spellIds: values.canCast ? values.spellIds : [],
  };
};

// ------------------------------------------
// Creature actions, NPC, monster
// ------------------------------------------

export const newAction = (): CreatureActionBody => ({
  name: '',
  description: '',
  cost: 'action',
  kind: 'attack',
  attackBonus: 0,
  damage: null,
  reachFeet: 5,
  rangeFeet: null,
  saveAbility: null,
  saveDc: null,
  saveSuccessPercent: null,
  healing: null,
  attacks: null,
});

/** Older campaigns stored only a name and a description: that is an action without rules of its own */
const actionValues = (action: Partial<CreatureActionBody>): CreatureActionBody => ({
  ...newAction(),
  attackBonus: null,
  reachFeet: null,
  kind: 'effect',
  ...action,
});

const actionBody = (action: CreatureActionBody, attackNames: string[]): CreatureActionBody => {
  const { kind } = action;
  const isAttack = kind === 'attack';
  const isSave = kind === 'save';
  const isHeal = kind === 'heal';
  const isTargeted = isAttack || isSave;

  return {
    name: text(action.name),
    description: text(action.description),
    cost: action.cost,
    kind,
    attackBonus: isAttack ? (action.attackBonus ?? 0) : null,
    damage: isTargeted ? (action.damage ?? null) : null,
    reachFeet: isTargeted ? (action.reachFeet ?? null) : null,
    rangeFeet: isTargeted || isHeal ? (action.rangeFeet ?? null) : null,
    saveAbility: isSave ? (action.saveAbility ?? 'dex') : null,
    saveDc: isSave ? (action.saveDc ?? 10) : null,
    saveSuccessPercent: isSave ? (action.saveSuccessPercent ?? 50) : null,
    healing: isHeal ? (action.healing ?? null) : null,
    attacks:
      kind === 'multiattack'
        ? (action.attacks ?? []).filter((name) => attackNames.includes(name))
        : null,
  };
};

export const actionBodies = (actions: CreatureActionBody[] | undefined): CreatureActionBody[] => {
  const attackNames = (actions ?? []).filter((a) => a.kind === 'attack').map((a) => text(a.name));
  return (actions ?? []).map((action) =>
    actionBody({ ...action, attacks: action.attacks?.map(text) ?? null }, attackNames)
  );
};

export type NpcFormValues = Omit<NpcBody, 'location' | 'combatProfile' | 'raceId'> & {
  raceId: number | null;
  location: { poiId: number | null; position: Position | null };
  canFight: boolean;
  combatProfile: NonNullable<NpcBody['combatProfile']>;
};

const parsePosition = (raw: string | null | undefined): Position | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Position>;
    return Number.isInteger(parsed.x) && Number.isInteger(parsed.y) ? (parsed as Position) : null;
  } catch {
    return null;
  }
};

export const npcValues = (row?: NpcWithDetailsReturn): NpcFormValues => {
  const combat = row?.combatProfile;

  return {
    name: row?.name ?? '',
    raceId: row?.raceId ?? null,
    alignment: row?.alignment ?? 'True Neutral',
    appearance: row?.appearance ?? '',
    personality: row?.personality ?? '',
    backstory: row?.backstory ?? '',
    mannerism: row?.mannerism ?? '',
    location: { poiId: row?.location?.poiId ?? null, position: parsePosition(row?.location?.position) },
    canFight: !!combat,
    combatProfile: {
      ac: combat?.ac ?? 12,
      maxHp: combat?.maxHp ?? 10,
      speed: combat?.speed ?? 30,
      stat: combat?.stat ?? defaultScores(),
      crEquivalent: combat?.crEquivalent ?? 1,
      actions: combat?.actions?.map((action) => actionValues(action as Partial<CreatureActionBody>)) ?? [newAction()],
    },
  };
};

export const npcBody = (values: NpcFormValues): NpcBody => ({
  name: text(values.name),
  raceId: values.raceId as number,
  alignment: values.alignment,
  appearance: text(values.appearance),
  personality: text(values.personality),
  backstory: text(values.backstory),
  mannerism: text(values.mannerism),
  location: values.location?.poiId
    ? { poiId: values.location.poiId, position: values.location.position ?? null }
    : null,
  combatProfile: values.canFight
    ? { ...values.combatProfile, actions: actionBodies(values.combatProfile.actions) }
    : null,
});

export const monsterValues = (row?: WorkshopMonster): MonsterBody => ({
  name: row?.name ?? '',
  description: row?.description ?? '',
  appearance: row?.appearance ?? '',
  alignment: row?.alignment ?? null,
  size: row?.size ?? 'Medium',
  type: row?.type ?? '',
  minHp: row?.minHp ?? 5,
  maxHp: row?.maxHp ?? 10,
  ac: row?.ac ?? 12,
  cr: row?.cr ?? 1,
  stat: row?.stat ?? defaultScores(),
  speed: row?.speed ?? { walk: 30, climb: 0, swim: 0, burrow: 0, fly: 0 },
  actions: row?.actions?.map(actionValues) ?? [newAction()],
});

export const monsterBody = (values: MonsterBody): MonsterBody => ({
  name: text(values.name),
  description: text(values.description),
  appearance: text(values.appearance),
  alignment: values.alignment ?? null,
  size: values.size,
  type: text(values.type),
  minHp: values.minHp,
  maxHp: values.maxHp,
  ac: values.ac,
  cr: values.cr,
  stat: values.stat,
  speed: Object.fromEntries(SPEED_KINDS.map((kind) => [kind, values.speed?.[kind] ?? 0])) as MonsterBody['speed'],
  actions: actionBodies(values.actions),
});
