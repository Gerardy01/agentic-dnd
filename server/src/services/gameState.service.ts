import { Transaction } from 'sequelize';

// repositories
import { ICampaignGameStateRepository } from '@/repositories/campaignGameState.repository';

// interfaces
import { GameStatePositionItem, UpdateCampaignGameStateRecord } from '@/interfaces/ICampaign';
import { Point } from '@/interfaces/IPlay';

// utils
import { CampaignModeEnum, GameStatusEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';

// A turn never takes this long; an older lock was left behind by a crashed server
const TURN_LOCK_TIMEOUT_MS = 5 * 60 * 1000;

const PLAYER_OBJECT = 'player';

export type PlayGameStateReturn = {
  campaignId: number;
  status: GameStatusEnum;
  mode: string;
  partyLevel: number;
  inGameTime: string | null;
  inGameWeather: string | null;
  currentPoiId: number | null;
  chapterSummary: string | null;
  currentChapterId: number | null;
  startProcessId: string | null;
  playerPosition: Point | null;
  isTurnLocked: boolean;
};

export type UpdateGameStateDTO = {
  inGameTime?: string;
  inGameWeather?: string;
  chapterSummary?: string;
  currentChapterId?: number;
  status?: GameStatusEnum;
  mode?: CampaignModeEnum;
};

export interface IGameStateService {
  get(campaignId: number, transaction?: Transaction): Promise<PlayGameStateReturn>;
  update(campaignId: number, data: UpdateGameStateDTO, transaction?: Transaction): Promise<void>;
  setPlayerLocation(campaignId: number, characterId: number, poiId: number, position: Point, transaction?: Transaction): Promise<void>;
  beginOpening(campaignId: number, processId: string, canRestart: boolean): Promise<boolean>;
  lockTurn(campaignId: number): Promise<boolean>;
  unlockTurn(campaignId: number): Promise<void>;
}

export class GameStateService implements IGameStateService {
  constructor(private campaignGameStateRepository: ICampaignGameStateRepository) {}

  async get(campaignId: number, transaction?: Transaction): Promise<PlayGameStateReturn> {
    const gameState = await this.campaignGameStateRepository.findOneByCampaignId(campaignId, transaction);
    if (!gameState) {
      throw new DataNotFound('Campaign game state not found');
    }

    const playerEntry = gameState.position?.find((entry) => entry.object === PLAYER_OBJECT);

    return {
      campaignId: gameState.campaign_id,
      status: gameState.status as GameStatusEnum,
      mode: gameState.mode,
      partyLevel: gameState.party_level,
      inGameTime: gameState.in_game_time,
      inGameWeather: gameState.in_game_weather,
      currentPoiId: gameState.current_poi_id,
      chapterSummary: gameState.chapter_summary,
      currentChapterId: gameState.current_chapter_id,
      startProcessId: gameState.start_process_id,
      playerPosition: playerEntry?.position ?? null,
      isTurnLocked: this.isLockActive(gameState.turn_started_at),
    };
  }

  async update(campaignId: number, data: UpdateGameStateDTO, transaction?: Transaction): Promise<void> {
    const record: UpdateCampaignGameStateRecord = {};
    if (data.inGameTime !== undefined) record.in_game_time = data.inGameTime;
    if (data.inGameWeather !== undefined) record.in_game_weather = data.inGameWeather;
    if (data.chapterSummary !== undefined) record.chapter_summary = data.chapterSummary;
    if (data.currentChapterId !== undefined) record.current_chapter_id = data.currentChapterId;
    if (data.status !== undefined) record.status = data.status;
    if (data.mode !== undefined) record.mode = data.mode;

    await this.campaignGameStateRepository.updateByCampaignId(campaignId, record, transaction);
  }

  async setPlayerLocation(
    campaignId: number,
    characterId: number,
    poiId: number,
    position: Point,
    transaction?: Transaction
  ): Promise<void> {
    const gameState = await this.campaignGameStateRepository.findOneByCampaignId(campaignId, transaction);
    const others: GameStatePositionItem[] = (gameState?.position ?? []).filter((entry) => entry.object !== PLAYER_OBJECT);

    await this.campaignGameStateRepository.updateByCampaignId(
      campaignId,
      {
        current_poi_id: poiId,
        position: [{ object: PLAYER_OBJECT, object_id: characterId, position }, ...others],
      },
      transaction
    );
  }

  /**
   * Marks the opening as running. `canRestart` also takes over an opening that no longer runs
   * (the server restarted in the middle of it).
   */
  async beginOpening(campaignId: number, processId: string, canRestart: boolean): Promise<boolean> {
    const expected = [GameStatusEnum.NOT_STARTED, GameStatusEnum.START_FAILED];
    if (canRestart) expected.push(GameStatusEnum.STARTING);

    return this.campaignGameStateRepository.updateStatusIfCurrent(campaignId, expected, {
      status: GameStatusEnum.STARTING,
      start_process_id: processId,
    });
  }

  async lockTurn(campaignId: number): Promise<boolean> {
    const now = new Date();
    return this.campaignGameStateRepository.lockTurn(campaignId, now, new Date(now.getTime() - TURN_LOCK_TIMEOUT_MS));
  }

  async unlockTurn(campaignId: number): Promise<void> {
    await this.campaignGameStateRepository.updateByCampaignId(campaignId, { turn_started_at: null });
  }

  private isLockActive(lockedAt: Date | null): boolean {
    return lockedAt !== null && Date.now() - new Date(lockedAt).getTime() < TURN_LOCK_TIMEOUT_MS;
  }
}
