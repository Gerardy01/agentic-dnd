import { z } from 'zod';

// config
import sequelize from '@/config/database';

// agent
import { AgentTool, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import { AgentToolDependencies, idParam, textParam } from '@/orchestration/agent/tools/shared';

// services
import { WorldPlaceKindEnum } from '@/services/worldService';

// utils
import { LoreSourceTypeEnum, TurnEventTypeEnum } from '@/utils/enums';
import { DataNotFound, NotValid } from '@/utils/exceptions';
import { TurnActivityKindEnum, turnActivity } from '@/utils/turnActivity';

const loreParam = z
  .object({
    title: textParam('Lore title').max(150),
    content: textParam('History or a secret of the place, only you know it until it is revealed').max(2000),
  })
  .optional()
  .describe('Optional history or secret of the new place');

const sameName = (left: string, right: string): boolean => left.trim().toLowerCase() === right.trim().toLowerCase();

/** New places in the middle of play, for when the story needs somewhere that does not exist yet */
export function createPlaceTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { sceneService, worldService } = dependencies;

  return [
    defineTool({
      name: 'create_area',
      description:
        'Add a new region, district or other area to the world map, only when the story leads somewhere no existing area covers (check get_area_list first). An area is only a container: add a place to it with create_poi before the player can go there. At most one per reply.',
      scopes: TURN_ONLY,
      parameters: z.object({
        parentAreaId: idParam('The area it lies within. Leave out only for a new top-level land').optional(),
        levelType: textParam('What kind of area, like its siblings: "region", "district", "forest"...').max(50),
        name: textParam('Name, in the campaign language').max(255),
        description: textParam('What the area is like, 2 to 4 sentences'),
        location: textParam(
          'Where it lies, with compass directions relative to its parent and neighbouring areas ("north of the river delta, two days upstream")'
        ),
        overview: z.string().optional().describe('Longer overview: landscape, people, dangers'),
        lore: loreParam,
      }),
      execute: async ({ parentAreaId, levelType, name, description, location, overview, lore }, context) => {
        const areas = await sceneService.getAreas(context.campaignId);
        const parent = parentAreaId ? areas.find((area) => area.id === parentAreaId) : null;
        if (parentAreaId && !parent) throw new DataNotFound(`Area ${parentAreaId} not found`);

        const existing = areas.find((area) => sameName(area.name, name));
        if (existing) throw new NotValid(`An area named "${existing.name}" already exists (area ${existing.id}). Use it.`);

        const world = await worldService.getWorldByCampaignId(context.campaignId);
        const map = world ? await worldService.getMapByWorldId(world.id) : null;
        if (!map) throw new NotValid('This campaign has no world map');

        context.countCreation('area');
        const parentDetail = parentAreaId
          ? (await worldService.getAreasByMapId(map.id)).find((area) => area.id === parentAreaId)
          : null;

        const created = await sequelize.transaction(async (transaction) => {
          const area = await worldService.createArea(
            {
              parentAreaId: parentAreaId ?? null,
              depth: parentDetail ? parentDetail.depth + 1 : 0,
              path: parentDetail?.path ? `${parentDetail.path}/${name}` : name,
              levelType,
              name,
              description,
              descriptiveOverview: overview ?? null,
              descriptiveLocation: location,
              factions: [],
            },
            map.id,
            transaction
          );
          if (lore) {
            await worldService.createLore(
              {
                campaign_id: context.campaignId,
                source_id: area.id,
                source_type: LoreSourceTypeEnum.AREA,
                title: lore.title,
                content: lore.content,
              },
              transaction
            );
          }
          return area;
        });

        // On the world map too, when this campaign has one
        await worldService.placeOnWorldMap(map.id, WorldPlaceKindEnum.AREA, created.id);
        context.addEvent(TurnEventTypeEnum.PLACE_ADDED, { kind: 'area', name: created.name });
        context.markSceneChanged();

        return { areaId: created.id, name: created.name, next: 'Add a place to it with create_poi.' };
      },
    }),

    defineTool({
      name: 'create_poi',
      description:
        'Add a new place (POI) the player can enter, with its own map: a hideout, a camp, a shrine, a shop. Only when the story truly needs a place that does not exist (check get_poi_list first; prefer existing places). Drawing its map takes a minute. At most one per reply. Afterwards, use move_player to take the player there when they travel.',
      scopes: TURN_ONLY,
      parameters: z.object({
        areaId: idParam('The area it lies in'),
        name: textParam('Name, in the campaign language').max(255),
        type: textParam('What kind of place, a few words: "smugglers\' cave", "roadside shrine"').max(80),
        description: textParam('What it looks like and what is there, 2 to 4 sentences. The map is drawn from this.'),
        location: textParam(
          'Where it lies within the area, with compass directions relative to other places ("a short walk east of the ferryhouse, along the reeds")'
        ),
        overview: z
          .string()
          .optional()
          .describe('Layout in more detail: rooms, entrances, notable features. Helps the map match the story.'),
        lore: loreParam,
      }),
      execute: async ({ areaId, name, type, description, location, overview, lore }, context) => {
        const areas = await sceneService.getAreas(context.campaignId);
        const area = areas.find((candidate) => candidate.id === areaId);
        if (!area) throw new DataNotFound(`Area ${areaId} not found`);

        const existing = areas.flatMap((candidate) => candidate.pois).find((poi) => sameName(poi.name, name));
        if (existing) throw new NotValid(`A place named "${existing.name}" already exists (POI ${existing.id}). Use it.`);

        const world = await worldService.getWorldByCampaignId(context.campaignId);
        if (!world || !context.setting) throw new NotValid('This campaign has no world');

        context.countCreation('poi');
        turnActivity.set(context.campaignId, { kind: TurnActivityKindEnum.DRAWING_PLACE, name });

        try {
          const drawn = await worldService.drawPOIMap({
            themePrompt: context.setting.themePrompt,
            language: context.setting.language,
            world: { name: world.name, description: world.description, currencyName: world.currencyName },
            name,
            type,
            description,
            descriptiveOverview: overview ?? description,
          });

          const created = await sequelize.transaction(async (transaction) => {
            const poi = await worldService.createPOI(
              {
                areaId,
                name,
                type,
                description,
                descriptiveOverview: overview ?? null,
                descriptiveLocation: location,
                map: drawn.map,
                tileDisplay: drawn.tileDisplay,
              },
              transaction
            );
            if (lore) {
              await worldService.createLore(
                {
                  campaign_id: context.campaignId,
                  source_id: poi.id,
                  source_type: LoreSourceTypeEnum.POI,
                  title: lore.title,
                  content: lore.content,
                },
                transaction
              );
            }
            return poi;
          });

          const map = await worldService.getMapByWorldId(world.id);
          if (map) await worldService.placeOnWorldMap(map.id, WorldPlaceKindEnum.POI, created.id);

          context.addEvent(TurnEventTypeEnum.PLACE_ADDED, {
            kind: 'poi',
            poiId: created.id,
            name: created.name,
            areaName: area.name,
          });
          context.markSceneChanged();

          return {
            poiId: created.id,
            name: created.name,
            next: 'It exists now. Call get_poi_detail to see its map before placing anyone there, and move_player when the player travels to it.',
          };
        } finally {
          turnActivity.clear(context.campaignId);
        }
      },
    }),
  ];
}
