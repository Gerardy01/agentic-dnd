import { z } from 'zod';

// config
import sequelize from '@/config/database';

// agent
import { AgentTool, OPENING_AND_TURN, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import {
  AgentToolDependencies,
  idParam,
  loadStage,
  pickCreatureTile,
  positionParams,
  shorten,
  textParam,
  toAsciiMap,
  describeBond,
} from '@/orchestration/agent/tools/shared';

// utils
import { TurnEventTypeEnum } from '@/utils/enums';
import { NotValid } from '@/utils/exceptions';
import { pointKey, WALKABLE_TILE_KINDS } from '@/utils/poiMap';

export function createWorldTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { sceneService, gameStateService, npcService } = dependencies;

  return [
    defineTool({
      name: 'get_area_list',
      description: 'List the areas of the world map with their ids.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({}),
      execute: async (_args, context) => {
        const areas = await sceneService.getAreas(context.campaignId);
        return areas.map((area) => ({
          id: area.id,
          parentAreaId: area.parentAreaId,
          name: area.name,
          type: area.levelType,
          description: shorten(area.description),
          poiCount: area.pois.length,
        }));
      },
    }),

    defineTool({
      name: 'get_poi_list',
      description: 'List places of interest (POI) with their ids. Give areaId to list one area only.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ areaId: idParam('Area id').optional() }),
      execute: async ({ areaId }, context) => {
        const areas = await sceneService.getAreas(context.campaignId);
        return areas
          .filter((area) => !areaId || area.id === areaId)
          .flatMap((area) =>
            area.pois.map((poi) => ({
              id: poi.id,
              name: poi.name,
              areaId: area.id,
              areaName: area.name,
              description: shorten(poi.description, 140),
            }))
          );
      },
    }),

    defineTool({
      name: 'get_poi_detail',
      description:
        'Everything about one POI: its ASCII map, legend, and who and what is there (including hidden items). Read it before placing anything.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ poiId: idParam('POI id') }),
      execute: async ({ poiId }, context) => {
        const { poi, layout } = await loadStage(dependencies, context.campaignId, poiId);

        return {
          id: poi.id,
          name: poi.name,
          areaPath: poi.areaPath,
          description: poi.description,
          overview: shorten(poi.descriptiveOverview, 600),
          map: toAsciiMap(poi),
          legend: poi.map.legend.map((entry) => ({
            ...entry,
            walkable: WALKABLE_TILE_KINDS.includes(poi.map.tileDisplay[entry.symbol]?.kind),
          })),
          coordinates: 'x is the column and y is the row, both starting at 0',
          player: layout.player,
          npcs: layout.npcs,
          monsters: layout.monsters,
          items: layout.items,
        };
      },
    }),

    defineTool({
      name: 'move_player',
      description:
        'Put the player in a POI, e.g. when the story takes them somewhere else, or to set where the adventure begins.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ poiId: idParam('Destination POI id'), ...positionParams }),
      execute: async ({ poiId, x, y }, context) => {
        const stage = await loadStage(dependencies, context.campaignId, poiId);
        const occupied = new Set(stage.layout.occupied);
        if (stage.layout.player) occupied.delete(pointKey(stage.layout.player));

        const { position, adjusted } = pickCreatureTile(stage, { x, y }, occupied);

        await sequelize.transaction(async (transaction) => {
          await gameStateService.setPlayerLocation(context.campaignId, context.characterId, poiId, position, transaction);
        });

        context.markSceneChanged();
        if (stage.state.currentPoiId !== poiId) {
          context.addEvent(TurnEventTypeEnum.MOVED, { poiId, poiName: stage.poi.name });
        }

        const profiles = await npcService.getByCampaignId(context.campaignId);
        const people = stage.layout.npcs.map((occupant) => {
          const profile = profiles.find((entry) => entry.id === occupant.npcId);
          return {
            npcId: occupant.npcId,
            name: occupant.name,
            bond: profile ? describeBond(profile, context.characterId) : null,
          };
        });

        return { poiName: stage.poi.name, position, adjusted, people };
      },
    }),

    defineTool({
      name: 'set_player_position',
      description: 'Move the player to another tile of the place they are already in. Call it whenever they walk or approach something.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        x: z.coerce.number().int().min(0).describe('Column'),
        y: z.coerce.number().int().min(0).describe('Row'),
      }),
      execute: async ({ x, y }, context) => {
        const state = await gameStateService.get(context.campaignId);
        const poiId = state.currentPoiId;
        if (!poiId) throw new NotValid('The player is not in any place yet; use move_player');

        const stage = await loadStage(dependencies, context.campaignId, poiId);
        const occupied = new Set(stage.layout.occupied);
        if (stage.layout.player) occupied.delete(pointKey(stage.layout.player));

        const { position, adjusted } = pickCreatureTile(stage, { x, y }, occupied);
        await gameStateService.setPlayerLocation(context.campaignId, context.characterId, poiId, position);
        context.markSceneChanged();

        return { position, adjusted };
      },
    }),

    defineTool({
      name: 'update_poi',
      description: 'Rewrite the description of a place after something permanently changed it (burned, looted, repaired).',
      scopes: TURN_ONLY,
      parameters: z.object({ poiId: idParam('POI id'), description: textParam('The new description') }),
      execute: async ({ poiId, description }, context) => {
        await sceneService.getPoi(context.campaignId, poiId);
        await sceneService.updatePoiDescription(poiId, description);
        context.markSceneChanged();

        return { updated: true };
      },
    }),
  ];
}
