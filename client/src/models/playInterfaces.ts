import type {
  CheckOutcomeType,
  ConversationRoleType,
  GameStatusType,
  PlayerActionType,
  RestType,
  CheckKindType,
  RollModeType,
  SceneTokenType,
  TurnEventType,
} from '@/utils/enums';
import type { POIAsciiLegendItem, PoiTileDisplay, WorldChart } from '@/models/worldInterfaces';
import type { CombatReport } from '@/models/combatInterfaces';
import type { AbilityKey, AbilityScores } from '@/models/characterInterfaces';
import type { ClassFeature, LevelValueProgression, ResourceRecovery } from '@/models/classInterfaces';
import type { ArmorProperties, ItemEquipSlot, StatBonus, WeaponProperties } from '@/models/itemInterfaces';
import type { RaceTrait } from '@/models/raceInterfaces';
import type { SpellAttackProperties, SpellSaveProperties, SpellSchool } from '@/models/spellInterfaces';

export interface Point {
  x: number;
  y: number;
}

export interface TurnEventItem {
  name: string;
  count: number;
}

/** Which fields are set depends on `type` */
export interface TurnEvent {
  type: TurnEventType;
  poiName?: string;
  name?: string;
  grantId?: number;
  questId?: number;
  items?: TurnEventItem[];
  cost?: number;
  status?: string;
  amount?: number;
  balance?: number;
  reason?: string;
  label?: string | null;
  condition?: string;
  modifier?: string;
  value?: number;
  modifierType?: string;
  effect?: string;
  hp?: number;
  maxHp?: number;
  current?: number;
  max?: number;
  time?: string | null;
  level?: number | null;
  remaining?: number;
  available?: number;
  spellName?: string | null;
  weather?: string | null;
  /** chapter_ended */
  chapterNumber?: number;
  title?: string | null;
  recap?: string | null;
  nextChapterNumber?: number;
  nextTitle?: string;
  /** place_added: 'area' or 'poi' */
  kind?: string;
  areaName?: string;
}

/** One chapter in the player's journal. The DM's own summary is never sent. */
export interface ChapterJournalEntry {
  number: number;
  title: string | null;
  recap: string | null;
  playerDecisions: string[];
  startTurnNumber: number;
  endTurnNumber: number | null;
  isCurrent: boolean;
  /** The current chapter only: its running notes so far */
  notes: string | null;
}

export interface PlayCharacter {
  id: number;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  ac: number;
  balance: number;
  conditions: { id: number; condition: string; label: string | null }[];
}

export interface PlayState {
  status: GameStatusType;
  mode: string;
  partyLevel: number;
  inGameTime: string | null;
  inGameWeather: string | null;
  chapter: { number: number; title: string | null } | null;
  location: { poiId: number; poiName: string; areaPath: string[] } | null;
  activeStartProcessId: string | null;
  turnInProgress: boolean;
  /** What a long turn is busy with, e.g. drawing a new place */
  turnActivity: { kind: string; name: string } | null;
  currencyName: string;
  character: PlayCharacter;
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
  type: SceneTokenType;
  id: number;
  name: string;
  x: number;
  y: number;
  /** Relationship for an NPC, health for a monster, count for an item */
  detail: string | null;
  appearance: string | null;
  /** Race and class, size and creature type, or rarity and item type */
  traits: string[];
  /** What an item lies in */
  container: string | null;
  isUnconscious: boolean;
  /** NPC only */
  npc: { mannerism: string | null; tags: string[] } | null;
  /** Item only */
  item: SceneItemDetail | null;
}

export interface PlayScene {
  poiId: number;
  poiName: string;
  description: string | null;
  areaPath: string[];
  grid: string[][];
  legend: POIAsciiLegendItem[];
  tileDisplay: PoiTileDisplay;
  tokens: SceneToken[];
  surroundings: SceneSurroundings;
}

export interface SurroundingPlace {
  id: number;
  name: string;
  /** Where it lies, in words (e.g. "the north end of the docks") */
  location: string | null;
  isCurrent: boolean;
  /** From the player's place, e.g. "north-east, about 3 km"; null without world positions */
  direction: string | null;
}

/** The world map around the player */
export interface SceneWorldChart extends WorldChart {
  currentPoiId: number;
  /** The player's area and every area above it, outermost first */
  pathAreaIds: number[];
}

/** The areas above the player's place, then its own area and the areas beside it */
export interface SceneSurroundings {
  trail: { id: number; name: string; levelType: string }[];
  areas: (SurroundingPlace & { levelType: string; pois: SurroundingPlace[] })[];
  /** Null for campaigns made before world positions */
  chart: SceneWorldChart | null;
}

export interface PlayMessageData {
  id: number;
  role: ConversationRoleType;
  content: string;
  turnNumber: number;
  events: TurnEvent[];
  /** Set on the player's side of a turn that reports a roll */
  check?: CheckCard | null;
  /** Set on the player's side of the turn that reports a finished fight */
  combat?: CombatReport | null;
}

/** An ability check, skill check or saving throw, before and after the dice */
export interface CheckCard {
  id: number;
  kind: CheckKindType;
  skill: string | null;
  ability: keyof AbilityScores;
  reason: string;
  abilityModifier: number;
  proficiencyBonus: number;
  modifier: number;
  mode: RollModeType;
  advantageSources: RollSource[];
  disadvantageSources: RollSource[];
  /** The target number is only known once rolled */
  roll: { dice: number[]; kept: number; total: number; dc: number; outcome: CheckOutcomeType } | null;
}

export type RollSource = 'dm' | 'poisoned' | 'frightened' | 'exhaustion' | 'armor' | 'restrained';

export interface PlayerAction {
  id: number;
  type: PlayerActionType;
  payload: {
    subject?: string;
    slot?: string;
    replaced?: string[];
    recovered?: string;
  };
  turnNumber: number | null;
}

export interface ConversationPage {
  messages: PlayMessageData[];
  actions: PlayerAction[];
  hasMore: boolean;
}

export interface TurnResult {
  turnNumber: number;
  narration: string;
  events: TurnEvent[];
  sceneChanged: boolean;
}

export interface ItemGrant {
  id: number;
  source: string;
  cost: number;
  currencyName: string;
  items: { itemId: number; count: number; name: string; rarity: string | null; type: string }[];
}

export interface PlayerQuest {
  id: number;
  name: string;
  description: string | null;
  difficulty: string | null;
  status: string;
  /** Who asked for it */
  giverName: string | null;
  /** Where it leads */
  locationName: string | null;
  locationAreaName: string | null;
}

export interface OpeningSSEEvent {
  type: 'step' | 'complete' | 'error';
  step?: string;
  percent?: number;
  message: string;
}

// ------------------------------------------
// Character menu
// ------------------------------------------

export interface CharacterSheetData {
  id: number;
  name: string;
  level: number;
  alignment: string | null;
  raceName: string | null;
  className: string | null;
  proficiencyBonus: number;
  baseStats: AbilityScores;
  stats: AbilityScores;
  hp: number;
  maxHp: number;
  ac: number;
  speed: number;
  balance: number;
  skills: { name: string; proficient: boolean }[];
  /** From the class; empty for classes made before saving throws existed */
  savingThrowProficiencies: AbilityKey[];
  languages: string[];
  statModifiers: { id: number; modifier: string; value: number; type: string; source: string; label: string | null; ttl: number | null }[];
  effectModifiers: { id: number; type: string; effect: string; label: string | null; ttl: number | null }[];
  conditions: { id: number; condition: string; label: string | null; description: string | null; ttl: number | null }[];
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
}

export interface EquipmentItem {
  inventoryId: number;
  itemId: number;
  name: string;
  description: string | null;
  appearance: string | null;
  type: string;
  category: string | null;
  rarity: string | null;
  /** Where it can go; null when it cannot be equipped */
  equipSlot: ItemEquipSlot | null;
  equippedSlot: string | null;
  count: number;
  weight: number;
  cost: number;
  source: string | null;
  weaponProperties: WeaponProperties | null;
  armorProperties: ArmorProperties | null;
  flatBonus: StatBonus[] | null;
  overrideBonus: StatBonus[] | null;
}

export interface CharacterProgression {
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
}

/** A class resource the character has now */
export interface CharacterResourceEntry {
  name: string;
  description: string | null;
  current: number;
  max: number;
  recovery: ResourceRecovery | null;
}

/** Class resources and everything else a rest gives back */
export interface CharacterResources {
  hitDie: number | null;
  hitDiceTotal: number;
  hitDiceRemaining: number;
  hasSpellSlots: boolean;
  slotsReturnOnShortRest: boolean;
  entries: CharacterResourceEntry[];
}

export interface RestResult {
  type: RestType;
  hp: { before: number; after: number; max: number };
  hitDice: { spent: number; rolls: number[]; healed: number; recovered: number; remaining: number; total: number };
  spellSlotsRestored: boolean;
  resources: { name: string; before: number; after: number; max: number }[];
  exhaustion: { from: number; to: number } | null;
}

export interface SpellbookSpell {
  spellId: number;
  name: string;
  description: string | null;
  level: number;
  school: SpellSchool | null;
  range: string | null;
  isPrepared: boolean;
  attackProperties: SpellAttackProperties | null;
  saveProperties: SpellSaveProperties | null;
}

export interface CharacterSpellbook {
  ability: string;
  preparationType: string;
  canPrepare: boolean;
  saveDc: number;
  attackBonus: number;
  maxCantrip: number;
  maxSpell: number;
  slots: { level: number; available: number; used: number }[];
  spells: SpellbookSpell[];
}

export interface CharacterPanel {
  sheet: CharacterSheetData;
  items: EquipmentItem[];
  progression: CharacterProgression;
  resources: CharacterResources;
  spellbook: CharacterSpellbook | null;
}

export interface CharacterPanelChange {
  panel: CharacterPanel;
  action: PlayerAction;
  rest?: RestResult;
}
