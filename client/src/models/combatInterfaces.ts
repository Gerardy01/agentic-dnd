import type {
  ActionCostType,
  CombatEffectKindType,
  CombatantKindType,
  CombatOutcomeType,
  CombatSideType,
  CombatStatusType,
} from '@/utils/enums';
import type { Point } from '@/models/playInterfaces';

export interface CombatTurnState {
  actionUsed: boolean;
  bonusActionUsed: boolean;
  movementLeftFeet: number;
}

/** One thing that happened to one creature, for the floating text above its token */
export interface CombatEffect {
  targetKey: string;
  kind: CombatEffectKindType;
  amount?: number;
  label?: string;
}

export interface CombatLogEntry {
  round: number;
  actorKey: string;
  text: string;
  effects?: CombatEffect[];
}

/** One thing the player can do on their turn, whatever it comes from */
export interface CombatAction {
  id: string;
  name: string;
  source: 'weapon' | 'spell' | 'feature' | 'standard';
  cost: ActionCostType;
  resolution: string;
  target: 'self' | 'enemy' | 'ally' | 'none';
  rangeFeet: number;
  detail: string;
  consumes: string | null;
  description: string | null;
  isAvailable: boolean;
  unavailableReason: string | null;
}

export interface Combatant {
  key: string;
  kind: CombatantKindType;
  refId: number;
  name: string;
  side: CombatSideType;
  status: 'active' | 'down' | 'fled';
  initiative: number;
  hp: number;
  maxHp: number;
  ac: number | null;
  position: Point | null;
  isDodging: boolean;
}

export interface CombatView {
  id: number;
  poiId: number;
  status: CombatStatusType;
  outcome: CombatOutcomeType | null;
  round: number;
  activeKey: string | null;
  isPlayerTurn: boolean;
  needsAftermath: boolean;
  combatants: Combatant[];
  turn: CombatTurnState;
  actions: CombatAction[];
  reachable: Point[];
  log: CombatLogEntry[];
}

/** A finished fight, as the chat shows it */
export interface CombatReport {
  combatId: number;
  outcome: CombatOutcomeType;
  rounds: number;
  lines: string[];
}
