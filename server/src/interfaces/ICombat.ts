import { Point } from '@/interfaces/IPlay';
import {
  ActionCostEnum,
  CombatActionSourceEnum,
  CombatEffectKindEnum,
  CombatantKindEnum,
  CombatantStatusEnum,
  CombatOutcomeEnum,
  CombatResolutionEnum,
  CombatSideEnum,
  CombatStarterEnum,
  CombatStatusEnum,
} from '@/utils/enums';

// ==========================================
// Stored state (JSONB on combats)
// ==========================================

export interface Combatant {
  /** "player:3", "npc:12", "monster:40" */
  key: string;
  kind: CombatantKindEnum;
  /** Character id, NPC id or monster instance id */
  refId: number;
  name: string;
  side: CombatSideEnum;
  initiative: number;
  dexScore: number;
  status: CombatantStatusEnum;
  /** Skips its first turn */
  isSurprised: boolean;
  /** Took the Dodge action: attacks against it have disadvantage until its next turn */
  isDodging: boolean;
  isDisengaged: boolean;
}

/** What the combatant whose turn it is has spent */
export interface CombatTurnState {
  actionUsed: boolean;
  bonusActionUsed: boolean;
  movementLeftFeet: number;
}

/** One thing that happened to one creature, for the floating text above its token */
export interface CombatEffect {
  targetKey: string;
  kind: CombatEffectKindEnum;
  /** Damage dealt or HP healed */
  amount?: number;
  /** The action's name, for an effect */
  label?: string;
}

export interface CombatLogEntry {
  round: number;
  actorKey: string;
  text: string;
  effects?: CombatEffect[];
}

// ==========================================
// DTOs
// ==========================================

export interface CombatEnemyRef {
  kind: CombatantKindEnum.NPC | CombatantKindEnum.MONSTER;
  refId: number;
}

export interface StartCombatDTO {
  startedBy: CombatStarterEnum;
  enemies: CombatEnemyRef[];
  /** The side caught unaware loses its first turn */
  surprised?: CombatSideEnum | null;
}

export interface CombatActDTO {
  actionId: string;
  targetKey?: string;
}

export interface CombatMoveDTO {
  x: number;
  y: number;
}

export interface PlayerStartCombatDTO {
  targetKind: CombatantKindEnum.NPC | CombatantKindEnum.MONSTER;
  targetId: number;
}

// ==========================================
// Records
// ==========================================

export type CreateCombatRecord = {
  campaign_id: number;
  poi_id: number;
  status: CombatStatusEnum;
  started_by: CombatStarterEnum;
  round: number;
  turn_index: number;
  combatants: Combatant[];
  turn: CombatTurnState;
  log: CombatLogEntry[];
};

export type UpdateCombatRecord = Partial<{
  status: CombatStatusEnum;
  outcome: CombatOutcomeEnum | null;
  round: number;
  turn_index: number;
  combatants: Combatant[];
  turn: CombatTurnState;
  log: CombatLogEntry[];
  resolved_turn_number: number | null;
}>;

// ==========================================
// Returns
// ==========================================

export type CombatReturn = {
  id: number;
  campaignId: number;
  poiId: number;
  status: CombatStatusEnum;
  outcome: CombatOutcomeEnum | null;
  startedBy: CombatStarterEnum;
  round: number;
  turnIndex: number;
  combatants: Combatant[];
  turn: CombatTurnState;
  log: CombatLogEntry[];
  resolvedTurnNumber: number | null;
};

/** One thing the player can do on their turn, whatever it comes from */
export type CombatActionReturn = {
  /** "weapon:12", "offhand:12", "spell:7", "feature:Inscribed Promise", "standard:dash" */
  id: string;
  name: string;
  source: CombatActionSourceEnum;
  cost: ActionCostEnum;
  resolution: CombatResolutionEnum;
  /** Who it can be aimed at */
  target: 'self' | 'enemy' | 'ally' | 'none';
  rangeFeet: number;
  /** e.g. "+5 to hit, 1d8+3 slashing" or "DC 13 Dex save, 3d6 fire" */
  detail: string;
  /** e.g. "Level 1 slot", "1 Ki Points" */
  consumes: string | null;
  description: string | null;
  isAvailable: boolean;
  unavailableReason: string | null;
};

export type CombatantViewReturn = {
  key: string;
  kind: CombatantKindEnum;
  refId: number;
  name: string;
  side: CombatSideEnum;
  status: CombatantStatusEnum;
  initiative: number;
  hp: number;
  maxHp: number;
  ac: number | null;
  position: Point | null;
  isDodging: boolean;
};

export type CombatViewReturn = {
  id: number;
  poiId: number;
  status: CombatStatusEnum;
  outcome: CombatOutcomeEnum | null;
  round: number;
  activeKey: string | null;
  isPlayerTurn: boolean;
  /** The DM still has to tell what happened after the fight */
  needsAftermath: boolean;
  combatants: CombatantViewReturn[];
  turn: CombatTurnState;
  actions: CombatActionReturn[];
  /** Tiles the player can still move to this turn */
  reachable: Point[];
  log: CombatLogEntry[];
};
