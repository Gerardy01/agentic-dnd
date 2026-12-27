import type { CampaignCountsReturn } from '@/models/campaignInterfaces';
import type { ClassDataReturn, ClassFeature, ClassResourceDataReturn, LevelValueProgression } from '@/models/classInterfaces';
import type { FactionDataReturn } from '@/models/factionInterfaces';
import type { ItemDataReturn } from '@/models/itemInterfaces';
import type { NpcWithDetailsReturn } from '@/models/npcInterfaces';
import type { RaceDataReturn, RaceTrait } from '@/models/raceInterfaces';
import type { SpellDataReturn } from '@/models/spellInterfaces';
import type { AreaWithDetailsReturn, POIDataReturn, PoiTileDisplay } from '@/models/worldInterfaces';
import type { BlueprintModule } from '@/constants/workshopRules';

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type AbilityScores = Record<Ability, number>;
export type LevelValue = LevelValueProgression;

// ------------------------------------------
// Blueprint
// ------------------------------------------

export interface BlueprintBody {
  name: string;
  language: string;
  themePrompt: string;
}

export interface World {
  name: string;
  description: string;
  currencyName: string;
  descriptiveOverview: string;
}

export interface ReadinessIssue {
  code: string;
  module: string;
  params: Record<string, string | number> | null;
}

export type BlueprintCounts = CampaignCountsReturn & { monsters: number };

export interface BlueprintSummary {
  id: number;
  name: string;
  language: string;
  themePrompt: string | null;
  worldDescription: string | null;
  counts: BlueprintCounts;
  isReady: boolean;
  createdAt: string;
}

export type BlueprintDetail = BlueprintSummary & {
  world: World | null;
  readiness: { blockers: ReadinessIssue[]; warnings: ReadinessIssue[] };
};

// ------------------------------------------
// Areas and places
// ------------------------------------------

export interface LoreBody {
  title: string;
  content: string;
}

export type WorkshopPoi = POIDataReturn & {
  type: string | null;
  lore: { title: string; content: string | null } | null;
};

export type WorkshopArea = Omit<AreaWithDetailsReturn, 'pois'> & { pois: WorkshopPoi[] };

export interface AreaBody {
  parentAreaId: number | null;
  levelType: string;
  name: string;
  description: string;
  descriptiveOverview: string;
  descriptiveLocation: string;
  factionIds: number[];
  lore: LoreBody | null;
}

export interface PoiBody {
  areaId: number;
  name: string;
  /** Not sent for a place of a campaign */
  type?: string;
  description: string;
  descriptiveOverview: string;
  descriptiveLocation: string;
  lore: LoreBody | null;
}

export interface TilemapStepEvent {
  type: 'step';
  step: 'layout' | 'tiles';
  current: number;
  total: number;
  percent: number;
}

export type TilemapEvent =
  | TilemapStepEvent
  | { type: 'complete'; data: { poiId: number; map: string; tileDisplay: PoiTileDisplay; movedNpcIds: number[] } }
  | { type: 'error'; message: string };

// ------------------------------------------
// Modules: request bodies
// ------------------------------------------

export interface FactionBody {
  name: string;
  description: string;
  reputation: string;
  influence: number;
}

export interface RaceBody {
  name: string;
  description: string;
  speed: number;
  languages: string[];
  traits: RaceTrait[];
}

export interface StatBonusBody {
  modifier: string;
  value: number;
}

export interface ItemBody {
  name: string;
  description: string;
  appearance: string;
  type: 'gear' | 'weapon' | 'armor';
  category: string;
  rarity: string;
  equipSlot: string | null;
  cost: number;
  weight: number;
  weaponProperties: { damage: string; properties: string[] } | null;
  armorProperties: { strRequirements: number; ac: number; stealthDisadvantage: boolean } | null;
  flatBonus: StatBonusBody[] | null;
  overrideBonus: StatBonusBody[] | null;
}

export interface SpellBody {
  name: string;
  description: string;
  level: number;
  range: string;
  school: string;
  attackProperties: { requiresRangedAttackRoll: boolean; damages: string[] } | null;
  spellSaveProperties: {
    savingThrowStat: Ability;
    onSuccessDamagePercentage: number;
    onFailDamagePercentage: number;
    damages: string[];
  } | null;
  combat: {
    castingTime: 'action' | 'bonus_action' | 'reaction' | 'longer';
    target: 'self' | 'creature' | 'area';
    healing: string | null;
    reactionTrigger: string | null;
  };
}

export type Activation = 'passive' | 'action' | 'bonus_action' | 'reaction' | 'free';

export type ClassFeatureBody = ClassFeature & { activation: Activation; trigger: string | null };

export interface Recovery {
  value: number;
  type: 'percentage' | 'flat';
}

export interface ClassResourceBody {
  name: string;
  description: string;
  maxPerLevel: LevelValue[];
  resourceRecovery: { short: Recovery; long: Recovery };
  usage: { usedBy: string[]; costPerUse: number };
}

export interface SpellcastingBody {
  spellcastingAbility: Ability;
  spellcastingType: 'full' | 'half' | 'third' | 'pact_magic';
  preparationType: 'prepared' | 'known' | 'pact_magic';
  maxCantripKnown: LevelValue[];
  maxSpellKnown: LevelValue[] | null;
  preparedLevelBonus: 0 | 50 | 100 | null;
}

export interface ClassBody {
  name: string;
  description: string;
  hitDie: 6 | 8 | 10 | 12;
  savingThrows: Ability[];
  spellcastingProperties: SpellcastingBody | null;
  features: ClassFeatureBody[];
  resources: ClassResourceBody[];
  spellIds: number[];
}

export interface CreatureActionBody {
  name: string;
  description: string;
  cost: 'action' | 'bonus_action' | 'reaction' | 'passive';
  kind: 'attack' | 'save' | 'heal' | 'multiattack' | 'effect';
  attackBonus: number | null;
  damage: string | null;
  reachFeet: number | null;
  rangeFeet: number | null;
  saveAbility: Ability | null;
  saveDc: number | null;
  saveSuccessPercent: 0 | 50 | null;
  healing: string | null;
  attacks: string[] | null;
}

export interface Position {
  x: number;
  y: number;
}

export interface CombatProfileBody {
  ac: number;
  maxHp: number;
  speed: number;
  stat: AbilityScores;
  crEquivalent: number;
  actions: CreatureActionBody[];
}

export interface NpcBody {
  name: string;
  raceId: number;
  alignment: string;
  appearance: string;
  personality: string;
  backstory: string;
  mannerism: string;
  location: { poiId: number; position: Position | null } | null;
  combatProfile: CombatProfileBody | null;
}

export interface MonsterBody {
  name: string;
  description: string;
  appearance: string;
  alignment: string | null;
  size: string;
  type: string;
  minHp: number;
  maxHp: number;
  ac: number;
  cr: number;
  stat: AbilityScores;
  speed: { walk: number; climb: number; swim: number; burrow: number; fly: number };
  actions: CreatureActionBody[];
}

// ------------------------------------------
// Modules: rows the server returns
// ------------------------------------------

export type WorkshopClass = Omit<ClassDataReturn, 'resources' | 'features' | 'spells'> & {
  features: (ClassFeature & { activation?: Activation; trigger?: string | null })[];
  resources: (ClassResourceDataReturn & { usage?: { usedBy: string[]; costPerUse: number } | null })[];
  spellIds: number[];
};

export type WorkshopSpell = SpellDataReturn & {
  combat?: SpellBody['combat'] | null;
  spellSaveProperties: (SpellDataReturn['spellSaveProperties'] & { damages?: string[] }) | null;
};

export type WorkshopMonster = MonsterBody & { id: number };

export interface ModuleRows {
  faction: FactionDataReturn;
  race: RaceDataReturn;
  class: WorkshopClass;
  spell: WorkshopSpell;
  item: ItemDataReturn;
  npc: NpcWithDetailsReturn;
  monster: WorkshopMonster;
}

export interface ModuleBodies {
  faction: FactionBody;
  race: RaceBody;
  class: ClassBody;
  spell: SpellBody;
  item: ItemBody;
  npc: NpcBody;
  monster: MonsterBody;
}

export type ModuleKey = BlueprintModule;
