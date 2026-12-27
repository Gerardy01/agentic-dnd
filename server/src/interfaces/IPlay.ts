import { AbilityKey } from '@/constants/dndRules';
import { CheckCardReturn } from '@/interfaces/ICheck';
import { ClassFeature, LevelValueProgression, ResourceRecovery } from '@/interfaces/IClass';
import { RaceTrait } from '@/interfaces/IRace';
import { ArmorProperties, StatBonus, WeaponProperties } from '@/interfaces/IItem';
import { SpellSlot } from '@/interfaces/ICharacter';
import { SpellAttackProperties, SpellCombatProperties, SpellSaveProperties, SpellSchool } from '@/interfaces/ISpell';
import { TurnActivity } from '@/utils/turnActivity';
import {
  ConditionEnum,
  ConversationRoleEnum,
  EffectModifierTypeEnum,
  EquipmentSlotEnum,
  GameStatusEnum,
  ItemEquipSlotEnum,
  ItemGrantStatusEnum,
  ItemSourceEnum,
  PlayerActionTypeEnum,
  RestTypeEnum,
  SceneTokenTypeEnum,
  StatKeyEnum,
  StatModifierTypeEnum,
  TurnEventTypeEnum,
} from '@/utils/enums';
import { AbilityScores } from '@/interfaces/ICommon';
import { PoiTileDisplay } from '@/interfaces/IWorld';

// ==========================================
// Sub-types
// ==========================================

export interface Point {
  x: number;
  y: number;
}

export interface PoiLegendItem {
  symbol: string;
  name: string;
}

export interface GrantItemEntry {
  itemId: number;
  count: number;
}

export interface PlayerActionPayload {
  grantId?: number;
  questId?: number;
  /** Human readable subject: item names, the quest or spell name */
  subject?: string;
  inventoryId?: number;
  spellId?: number;
  slot?: string;
  /** What a rest gave back, as the DM is told: "HP 12 to 30, Ki Points 2/2" */
  recovered?: string;
  /** Items taken off to make room */
  replaced?: string[];
}

/**
 * Something that changed during a turn. The client renders these as chips under the narration.
 */
export type TurnEvent = { type: TurnEventTypeEnum } & Record<string, unknown>;

export interface ConversationMetadata {
  events: TurnEvent[];
  /** Set on the player's side of a turn that reports a roll */
  check?: CheckCardReturn;
  /** Set on the player's side of the turn that reports a finished fight */
  combat?: CombatReportReturn;
}

/** A finished fight, as the chat shows it */
export type CombatReportReturn = {
  combatId: number;
  outcome: string;
  rounds: number;
  lines: string[];
};

export interface SceneNpcDetail {
  mannerism: string | null;
  tags: string[];
}

export interface SceneItemDetail {
  description: string | null;
  category: string | null;
  equipSlot: string | null;
  weight: number;
  cost: number;
  weaponProperties: WeaponProperties | null;
  armorProperties: ArmorProperties | null;
  flatBonus: StatBonus[] | null;
  overrideBonus: StatBonus[] | null;
}

export interface SceneToken {
  type: SceneTokenTypeEnum;
  id: number;
  name: string;
  x: number;
  y: number;
  /** e.g. relationship for an NPC, health state for a monster, count for an item */
  detail: string | null;
  /** What the player can see of it. No hidden lore or exact monster numbers: this reaches the client */
  appearance: string | null;
  /** e.g. race and class, size and creature type, rarity and item type */
  traits: string[];
  /** What an item lies in */
  container: string | null;
  isUnconscious: boolean;
  /** Set for an NPC / an item only, for its detail panel */
  npc: SceneNpcDetail | null;
  item: SceneItemDetail | null;
}

// ==========================================
// DTOs
// ==========================================

export interface CreateStatModifierDTO {
  modifier: StatKeyEnum;
  value: number;
  type: StatModifierTypeEnum;
  label: string;
  ttl?: number | null;
}

export interface CreateEffectModifierDTO {
  type: EffectModifierTypeEnum;
  effect: string;
  label: string;
  ttl?: number | null;
}

export interface CreateConditionDTO {
  condition: ConditionEnum;
  label?: string | null;
  description?: string | null;
  level?: number | null;
  ttl?: number | null;
}

export interface CreateItemGrantDTO {
  campaignId: number;
  characterId: number;
  poiId: number | null;
  turnNumber: number;
  source: ItemSourceEnum;
  items: GrantItemEntry[];
  cost: number;
}

export interface CreatePlayerActionDTO {
  campaignId: number;
  characterId: number;
  type: PlayerActionTypeEnum;
  payload: PlayerActionPayload;
}

export interface EquipDTO {
  slot?: EquipmentSlotEnum;
}

export interface PrepareSpellDTO {
  isPrepared: boolean;
}

export interface RestDTO {
  type: RestTypeEnum;
  /** Hit dice spent to heal; short rests only */
  hitDice?: number;
}

export interface TurnDTO {
  message: string;
}

// ==========================================
// Return Types
// ==========================================

export type StatModifierReturn = {
  id: number;
  modifier: string;
  value: number;
  type: string;
  source: string;
  label: string | null;
  ttl: number | null;
};

export type EffectModifierReturn = {
  id: number;
  type: string;
  effect: string;
  label: string | null;
  ttl: number | null;
};

export type ConditionReturn = {
  id: number;
  condition: string;
  label: string | null;
  description: string | null;
  level: number | null;
  ttl: number | null;
};

export type InventoryEntryReturn = {
  id: number;
  itemId: number;
  name: string;
  type: string;
  rarity: string | null;
  count: number;
  source: string | null;
  equipped: boolean;
  equippedSlot: string | null;
};

export type ResourceReturn = {
  id: number;
  name: string;
  max: number;
  current: number;
};

export type CharacterSheetReturn = {
  id: number;
  name: string;
  level: number;
  alignment: string | null;
  baseStats: AbilityScores;
  stats: AbilityScores;
  hp: number;
  maxHp: number;
  ac: number;
  speed: number;
  balance: number;
  proficientSkills: string[];
  skills: { name: string; proficient: boolean }[];
  /** The worn armor hampers Stealth checks */
  hasStealthDisadvantage: boolean;
  /** From the class; empty for classes made before saving throws existed */
  savingThrowProficiencies: AbilityKey[];
  languages: string[];
  features: { name: string; description: string | null; source: string; sourceName: string | null; level: number | null }[];
  statModifiers: StatModifierReturn[];
  effectModifiers: EffectModifierReturn[];
  conditions: ConditionReturn[];
  resources: ResourceReturn[];
  hitDiceUsed: number;
  inventory: InventoryEntryReturn[];
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
  raceId: number | null;
  classId: number | null;
};

export type EquipmentItemReturn = {
  inventoryId: number;
  itemId: number;
  name: string;
  description: string | null;
  appearance: string | null;
  type: string;
  category: string | null;
  rarity: string | null;
  /** Where it can go; null when it cannot be equipped */
  equipSlot: ItemEquipSlotEnum | null;
  equippedSlot: string | null;
  count: number;
  weight: number;
  cost: number;
  source: string | null;
  weaponProperties: WeaponProperties | null;
  armorProperties: ArmorProperties | null;
  flatBonus: StatBonus[] | null;
  overrideBonus: StatBonus[] | null;
};

export type EquipResultReturn = {
  name: string;
  slot: EquipmentSlotEnum;
  /** Items taken off to make room */
  replaced: string[];
};

export type SpellbookSpellReturn = {
  spellId: number;
  name: string;
  description: string | null;
  level: number;
  school: SpellSchool | null;
  range: string | null;
  isPrepared: boolean;
  attackProperties: SpellAttackProperties | null;
  saveProperties: SpellSaveProperties | null;
  combat: SpellCombatProperties | null;
};

export type SpellbookDataReturn = {
  maxCantrip: number;
  maxSpell: number;
  slots: SpellSlot[];
  spells: SpellbookSpellReturn[];
};

export type CharacterProgressionReturn = {
  level: number;
  proficiencyBonus: number;
  className: string | null;
  classDescription: string | null;
  hitDie: number | null;
  classFeatures: (ClassFeature & { isUnlocked: boolean })[];
  raceName: string | null;
  raceTraits: RaceTrait[];
  spellcasting: {
    ability: string;
    preparationType: string;
    spellcastingType: string;
    cantripsKnown: LevelValueProgression[];
    spellsKnown: LevelValueProgression[] | null;
  } | null;
};

/** A class resource the character has now */
export type CharacterResourceEntryReturn = {
  name: string;
  description: string | null;
  current: number;
  max: number;
  recovery: ResourceRecovery | null;
};

/** Class resources and everything else a rest gives back */
export type CharacterResourcesReturn = {
  hitDie: number | null;
  hitDiceTotal: number;
  hitDiceRemaining: number;
  /** The character has spell slots; pact magic slots also return on a short rest */
  hasSpellSlots: boolean;
  slotsReturnOnShortRest: boolean;
  entries: CharacterResourceEntryReturn[];
};

export type RestReturn = {
  type: RestTypeEnum;
  hp: { before: number; after: number; max: number };
  hitDice: { spent: number; rolls: number[]; healed: number; recovered: number; remaining: number; total: number };
  spellSlotsRestored: boolean;
  resources: { name: string; before: number; after: number; max: number }[];
  exhaustion: { from: number; to: number } | null;
};

export type CharacterSpellbookReturn = SpellbookDataReturn & {
  ability: string;
  preparationType: string;
  /** Prepared casters choose their spells; known casters cannot change them */
  canPrepare: boolean;
  saveDc: number;
  attackBonus: number;
};

export type CharacterPanelReturn = {
  sheet: CharacterSheetReturn & { raceName: string | null; className: string | null; proficiencyBonus: number };
  items: EquipmentItemReturn[];
  progression: CharacterProgressionReturn;
  resources: CharacterResourcesReturn;
  spellbook: CharacterSpellbookReturn | null;
};

export type CharacterPanelChangeReturn = {
  panel: CharacterPanelReturn;
  action: PlayerActionReturn;
  /** Set when the change was a rest */
  rest?: RestReturn;
};

export type ConversationReturn = {
  id: number;
  role: ConversationRoleEnum;
  content: string;
  turnNumber: number;
  events: TurnEvent[];
  check: CheckCardReturn | null;
  combat: CombatReportReturn | null;
  createdAt: Date;
};

export type PlayerActionReturn = {
  id: number;
  type: PlayerActionTypeEnum;
  payload: PlayerActionPayload;
  turnNumber: number | null;
  createdAt: Date;
};

export type ItemGrantReturn = {
  id: number;
  poiId: number | null;
  turnNumber: number;
  source: ItemSourceEnum;
  items: GrantItemEntry[];
  cost: number;
  status: ItemGrantStatusEnum;
};

export type ItemGrantDetailReturn = Omit<ItemGrantReturn, 'items'> & {
  items: (GrantItemEntry & { name: string; rarity: string | null; type: string })[];
  currencyName: string;
};

export type ParsedPoiMap = {
  grid: string[][];
  legend: PoiLegendItem[];
  tileDisplay: PoiTileDisplay;
};

export type SceneReturn = {
  poiId: number;
  poiName: string;
  description: string | null;
  areaPath: string[];
  grid: string[][];
  legend: PoiLegendItem[];
  tileDisplay: PoiTileDisplay;
  tokens: SceneToken[];
  nearbyPois: NearbyPlace[];
  surroundings: SceneSurroundings;
};

export type NearbyPlace = {
  id: number;
  name: string;
  location: string | null;
  /** From the current place, e.g. "north-east, about 3 km"; null when the world map has no positions */
  direction: string | null;
};

/** The drawn world map of the play page. North is up; one plane of WORLD_SIZE units, widthKm wide. */
export type WorldChartView = {
  widthKm: number;
  areas: { id: number; parentId: number | null; depth: number; name: string; x: number; y: number; radius: number }[];
  pois: { id: number; areaId: number; name: string; x: number; y: number }[];
  currentPoiId: number;
  /** The player's area and every area above it */
  pathAreaIds: number[];
};

/** Where the player is: the areas above, then their own area and its neighbours */
export type SceneSurroundings = {
  trail: { id: number; name: string; levelType: string }[];
  areas: {
    id: number;
    name: string;
    levelType: string;
    location: string | null;
    isCurrent: boolean;
    /** From the current place to the area's centre; null when the world map has no positions */
    direction: string | null;
    pois: { id: number; name: string; location: string | null; isCurrent: boolean; direction: string | null }[];
  }[];
  /** Null for campaigns made before world positions */
  chart: WorldChartView | null;
};

export type PlayStateReturn = {
  status: GameStatusEnum;
  mode: string;
  partyLevel: number;
  inGameTime: string | null;
  inGameWeather: string | null;
  chapter: { number: number; title: string | null } | null;
  location: { poiId: number; poiName: string; areaPath: string[] } | null;
  activeStartProcessId: string | null;
  turnInProgress: boolean;
  /** What a long turn is busy with, e.g. drawing a new place */
  turnActivity: TurnActivity | null;
  currencyName: string;
  character: CharacterSheetReturn;
};

export type ConversationPageReturn = {
  messages: ConversationReturn[];
  actions: PlayerActionReturn[];
  hasMore: boolean;
};

export type TurnResultReturn = {
  turnNumber: number;
  narration: string;
  events: TurnEvent[];
  sceneChanged: boolean;
};

// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateConversationRecord = {
  campaign_id: number;
  role: ConversationRoleEnum;
  content: string;
  turn_number: number;
  metadata: ConversationMetadata | null;
};

export type CreateStatModifierRecord = {
  character_id: number;
  modifier: string;
  value: number;
  type: string;
  source: string;
  source_slug?: string | null;
  label: string | null;
  ttl: number | null;
};

export type CreateEffectModifierRecord = {
  character_id: number;
  type: string;
  effect: string;
  source: string | null;
  label: string | null;
  ttl: number | null;
};

export type CreateConditionRecord = {
  character_id: number;
  condition: string;
  label: string | null;
  description: string | null;
  level: number | null;
  source: string | null;
  ttl: number | null;
};

export type CreateInventoryRecord = {
  character_id: number;
  item_id: number;
  count: number;
  source: string | null;
  equipped?: boolean;
  equipped_slot?: string | null;
};

export type CreateItemGrantRecord = {
  campaign_id: number;
  character_id: number;
  poi_id: number | null;
  turn_number: number;
  source: string;
  items: GrantItemEntry[];
  cost: number;
};

export type CreatePlayerActionRecord = {
  campaign_id: number;
  character_id: number;
  type: string;
  payload: PlayerActionPayload;
};
