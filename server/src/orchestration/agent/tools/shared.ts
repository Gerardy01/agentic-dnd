import { z } from 'zod';

// services
import { IChapterService } from '@/services/chapter.service';
import { ICharacterStateService } from '@/services/characterState.service';
import { IClassService } from '@/services/classService';
import { IFactionService } from '@/services/factionService';
import { IGameStateService, PlayGameStateReturn } from '@/services/gameState.service';
import { IItemGrantService } from '@/services/itemGrant.service';
import { IItemService } from '@/services/itemService';
import { ILoreService } from '@/services/lore.service';
import { IMonsterService } from '@/services/monster.service';
import { INpcService } from '@/services/npcService';
import { IPlayerActionService } from '@/services/playerAction.service';
import { IQuestService } from '@/services/questService';
import { IRaceService } from '@/services/raceService';
import { ISceneService, PlayPoiReturn, SceneLayout } from '@/services/scene.service';
import { ISpellbookService } from '@/services/spellbook.service';
import { ISpellService } from '@/services/spellService';
import { IWorldService } from '@/services/worldService';

// interfaces
import { Point } from '@/interfaces/IPlay';

// interfaces
import { PlayerRelationshipItem } from '@/interfaces/INpc';

// utils
import { NotValid } from '@/utils/exceptions';
import { findFreeTile, isWalkable, pointKey, tileKindAt } from '@/utils/poiMap';
import { PoiTileKindEnum } from '@/utils/enums';

export type AgentToolDependencies = {
  chapterService: IChapterService;
  characterStateService: ICharacterStateService;
  classService: IClassService;
  factionService: IFactionService;
  gameStateService: IGameStateService;
  itemGrantService: IItemGrantService;
  itemService: IItemService;
  loreService: ILoreService;
  monsterService: IMonsterService;
  npcService: INpcService;
  playerActionService: IPlayerActionService;
  questService: IQuestService;
  raceService: IRaceService;
  sceneService: ISceneService;
  spellService: ISpellService;
  spellbookService: ISpellbookService;
  worldService: IWorldService;
};

// ------------------------------------------
// Parameter building blocks
// ------------------------------------------

export const idParam = (description: string): z.ZodNumber => z.coerce.number().int().positive().describe(description);

export const textParam = (description: string): z.ZodString => z.string().trim().min(1).describe(description);

export const positionParams = {
  x: z.coerce.number().int().min(0).optional().describe('Column on the map. Leave out to pick a free tile.'),
  y: z.coerce.number().int().min(0).optional().describe('Row on the map. Leave out to pick a free tile.'),
};

export const durationParam = z.coerce
  .number()
  .int()
  .positive()
  .optional()
  .describe('How many turns it lasts. Leave out if it lasts until removed.');

// ------------------------------------------
// Placement
// ------------------------------------------

export type Stage = {
  poi: PlayPoiReturn;
  layout: SceneLayout;
  state: PlayGameStateReturn;
};

/** A POI with everyone in it, as the player would find it now. */
export async function loadStage(
  dependencies: AgentToolDependencies,
  campaignId: number,
  poiId: number
): Promise<Stage> {
  const [poi, state] = await Promise.all([
    dependencies.sceneService.getPoi(campaignId, poiId),
    dependencies.gameStateService.get(campaignId),
  ]);
  const playerPosition = state.currentPoiId === poiId ? state.playerPosition : null;
  const layout = await dependencies.sceneService.getLayout(poi, playerPosition);

  return { poi, layout, state };
}

export type PickedTile = {
  position: Point;
  /** True when the requested tile could not be used and another one was chosen */
  adjusted: boolean;
};

/** A tile for a creature: the requested one when it is free, otherwise the nearest free one. */
export function pickCreatureTile(
  stage: Stage,
  request: { x?: number; y?: number },
  occupied: Set<string> = stage.layout.occupied
): PickedTile {
  const requested = request.x !== undefined && request.y !== undefined ? { x: request.x, y: request.y } : null;

  if (requested && isWalkable(stage.poi.map, requested) && !occupied.has(pointKey(requested))) {
    return { position: requested, adjusted: false };
  }

  const position = findFreeTile(stage.poi.map, requested ?? stage.layout.player, occupied);
  if (!position) {
    throw new NotValid(`There is no free tile left in ${stage.poi.name}`);
  }

  return { position, adjusted: requested !== null };
}

/** Items may also lie on furniture, only walls and water are out. */
export function pickItemTile(stage: Stage, request: { x?: number; y?: number }): PickedTile {
  if (request.x !== undefined && request.y !== undefined) {
    const requested = { x: request.x, y: request.y };
    const kind = tileKindAt(stage.poi.map, requested);

    if (kind !== null && kind !== PoiTileKindEnum.WALL && kind !== PoiTileKindEnum.LIQUID) {
      return { position: requested, adjusted: false };
    }
  }

  return pickCreatureTile(stage, request, new Set());
}

/** Text of the map the way the model sees it: one line per row. */
export const toAsciiMap = (poi: PlayPoiReturn): string[] => poi.map.grid.map((row) => row.join(''));

export const matchesSearch = (search: string | undefined, ...values: (string | null)[]): boolean =>
  !search || values.some((value) => value?.toLowerCase().includes(search.toLowerCase()));

export const shorten = (text: string | null, length = 200): string | null =>
  text && text.length > length ? `${text.slice(0, length)}…` : text;

const RECENT_MEMORY_COUNT = 3;

/** What an NPC knows and thinks of the player, so nobody greets an old friend as a stranger. */
export function describeBond(
  npc: { memory: string[]; playerRelationship: PlayerRelationshipItem[] },
  characterId: number
): string {
  const relationship = npc.playerRelationship.find((entry) => entry.characterId === characterId);
  const memories = npc.memory.slice(-RECENT_MEMORY_COUNT).map((memory) => shorten(memory));

  return [
    relationship
      ? `Has met the player; attitude: ${relationship.relationshipLevel}.`
      : 'Has not met the player before.',
    relationship?.tags.length ? `Tags: ${relationship.tags.join(', ')}.` : null,
    memories.length > 0 ? `Latest memories: ${memories.join(' | ')}` : null,
  ]
    .filter(Boolean)
    .join(' ');
}
