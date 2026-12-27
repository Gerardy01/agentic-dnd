import { Transaction } from 'sequelize';

// models
import type { Combat } from '@/models';

// repositories
import { ICombatRepository } from '@/repositories/combat.repository';

// interfaces
import { Combatant, CombatEffect, CombatLogEntry, CombatReturn, CombatTurnState, UpdateCombatRecord } from '@/interfaces/ICombat';

// utils
import {
  CombatantStatusEnum,
  CombatOutcomeEnum,
  CombatSideEnum,
  CombatStarterEnum,
  CombatStatusEnum,
} from '@/utils/enums';
import { Conflict, DataNotFound } from '@/utils/exceptions';

const LOG_LIMIT = 200;

export interface ICombatService {
  create(
    campaignId: number,
    poiId: number,
    startedBy: CombatStarterEnum,
    combatants: Combatant[],
    transaction?: Transaction
  ): Promise<CombatReturn>;
  getById(combatId: number, campaignId: number, transaction?: Transaction): Promise<CombatReturn>;
  /** The fight that is running or still waits for the DM's aftermath; null when there is none */
  getUnresolved(campaignId: number, transaction?: Transaction): Promise<CombatReturn | null>;
  /** Like getUnresolved, but it must still be running */
  requireActive(campaignId: number, transaction?: Transaction): Promise<CombatReturn>;
  save(combat: CombatReturn, transaction?: Transaction): Promise<void>;
  markResolved(combatId: number, turnNumber: number, transaction?: Transaction): Promise<void>;
  /** Whose turn it is; null once the fight is over */
  activeCombatant(combat: CombatReturn): Combatant | null;
  /** Moves to the next combatant still standing, starting a new round after the last one. */
  advanceTurn(combat: CombatReturn, speedFeetOf: (combatant: Combatant) => number): void;
  /** Ends the fight when a side has nobody left standing; returns true when it ended. */
  settleOutcome(combat: CombatReturn): boolean;
  endWith(combat: CombatReturn, outcome: CombatOutcomeEnum): void;
  addLog(combat: CombatReturn, actorKey: string, text: string, effects?: CombatEffect[]): void;
}

export class CombatService implements ICombatService {
  constructor(private combatRepository: ICombatRepository) {}

  async create(
    campaignId: number,
    poiId: number,
    startedBy: CombatStarterEnum,
    combatants: Combatant[],
    transaction?: Transaction
  ): Promise<CombatReturn> {
    const row = await this.combatRepository.create(
      {
        campaign_id: campaignId,
        poi_id: poiId,
        status: CombatStatusEnum.ACTIVE,
        started_by: startedBy,
        round: 1,
        turn_index: 0,
        combatants,
        turn: { actionUsed: false, bonusActionUsed: false, movementLeftFeet: 0 },
        log: [],
      },
      transaction
    );

    return this.toReturn(row);
  }

  async getById(combatId: number, campaignId: number, transaction?: Transaction): Promise<CombatReturn> {
    const row = await this.combatRepository.findOneById(combatId, campaignId, transaction);
    if (!row) throw new DataNotFound('Combat not found');

    return this.toReturn(row);
  }

  async getUnresolved(campaignId: number, transaction?: Transaction): Promise<CombatReturn | null> {
    const row = await this.combatRepository.findLatestUnresolved(campaignId, transaction);
    return row ? this.toReturn(row) : null;
  }

  async requireActive(campaignId: number, transaction?: Transaction): Promise<CombatReturn> {
    const combat = await this.getUnresolved(campaignId, transaction);
    if (!combat || combat.status !== CombatStatusEnum.ACTIVE) throw new Conflict('There is no fight going on');

    return combat;
  }

  async save(combat: CombatReturn, transaction?: Transaction): Promise<void> {
    const record: UpdateCombatRecord = {
      status: combat.status,
      outcome: combat.outcome,
      round: combat.round,
      turn_index: combat.turnIndex,
      combatants: combat.combatants,
      turn: combat.turn,
      log: combat.log.slice(-LOG_LIMIT),
    };
    await this.combatRepository.updateById(combat.id, record, transaction);
  }

  async markResolved(combatId: number, turnNumber: number, transaction?: Transaction): Promise<void> {
    await this.combatRepository.updateById(combatId, { resolved_turn_number: turnNumber }, transaction);
  }

  activeCombatant(combat: CombatReturn): Combatant | null {
    if (combat.status !== CombatStatusEnum.ACTIVE) return null;
    return combat.combatants[combat.turnIndex] ?? null;
  }

  advanceTurn(combat: CombatReturn, speedFeetOf: (combatant: Combatant) => number): void {
    const count = combat.combatants.length;

    for (let step = 1; step <= count; step++) {
      const index = (combat.turnIndex + step) % count;
      if (index === 0) combat.round += 1;

      const next = combat.combatants[index];
      if (next.status !== CombatantStatusEnum.ACTIVE) continue;

      combat.turnIndex = index;
      // Dodging and disengaging last until the creature's own next turn
      next.isDodging = false;
      next.isDisengaged = false;
      combat.turn = this.freshTurn(speedFeetOf(next));
      return;
    }
  }

  settleOutcome(combat: CombatReturn): boolean {
    const standing = (side: CombatSideEnum): boolean =>
      combat.combatants.some((combatant) => combatant.side === side && combatant.status === CombatantStatusEnum.ACTIVE);

    if (!standing(CombatSideEnum.PLAYER)) {
      this.endWith(combat, CombatOutcomeEnum.DEFEAT);
      return true;
    }
    if (!standing(CombatSideEnum.ENEMY)) {
      this.endWith(combat, CombatOutcomeEnum.VICTORY);
      return true;
    }

    return false;
  }

  endWith(combat: CombatReturn, outcome: CombatOutcomeEnum): void {
    combat.status = CombatStatusEnum.ENDED;
    combat.outcome = outcome;
  }

  addLog(combat: CombatReturn, actorKey: string, text: string, effects?: CombatEffect[]): void {
    const entry: CombatLogEntry = { round: combat.round, actorKey, text, ...(effects?.length ? { effects } : {}) };
    combat.log.push(entry);
  }

  private freshTurn(speedFeet: number): CombatTurnState {
    return { actionUsed: false, bonusActionUsed: false, movementLeftFeet: speedFeet };
  }

  private toReturn(row: Combat): CombatReturn {
    return {
      id: row.id,
      campaignId: row.campaign_id,
      poiId: row.poi_id,
      status: row.status as CombatStatusEnum,
      outcome: row.outcome as CombatOutcomeEnum | null,
      startedBy: row.started_by as CombatStarterEnum,
      round: row.round,
      turnIndex: row.turn_index,
      combatants: row.combatants,
      turn: row.turn,
      log: row.log,
      resolvedTurnNumber: row.resolved_turn_number,
    };
  }
}
