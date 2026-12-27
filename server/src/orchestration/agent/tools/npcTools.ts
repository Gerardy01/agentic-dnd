import { z } from 'zod';

// config
import sequelize from '@/config/database';

// agent
import { AgentTool, OPENING_AND_TURN, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import {
  AgentToolDependencies,
  idParam,
  loadStage,
  matchesSearch,
  pickCreatureTile,
  positionParams,
  shorten,
  textParam,
} from '@/orchestration/agent/tools/shared';

// utils
import { NpcRelationshipLevelEnum, NpcStatusEnum, TurnEventTypeEnum } from '@/utils/enums';
import { NotValid } from '@/utils/exceptions';
import { pointKey } from '@/utils/poiMap';

export function createNpcTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { npcService, raceService, sceneService, gameStateService } = dependencies;

  return [
    defineTool({
      name: 'get_npc_list',
      description: 'List the NPCs of this campaign and where they are. Check here before creating a new one.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ search: z.string().optional().describe('Part of a name or personality') }),
      execute: async ({ search }, context) => {
        const npcs = await npcService.getByCampaignId(context.campaignId);
        return npcs
          .filter((npc) => matchesSearch(search, npc.name, npc.personality))
          .map((npc) => ({
            id: npc.id,
            name: npc.name,
            alignment: npc.alignment,
            status: npc.status,
            personality: shorten(npc.personality, 120),
            poiId: npc.location?.poiId ?? null,
            poiName: npc.location?.poiName ?? null,
            hasMetPlayer: npc.playerRelationship.some((entry) => entry.characterId === context.characterId),
          }));
      },
    }),

    defineTool({
      name: 'get_npc_detail',
      description: 'Personality, backstory, mannerism, memories and attitude of one NPC. Read it before voicing them.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ npcId: idParam('NPC id') }),
      execute: async ({ npcId }, context) => {
        const npc = await npcService.getById(npcId, context.campaignId);
        const relationship = npc.playerRelationship.find((entry) => entry.characterId === context.characterId);

        return {
          id: npc.id,
          name: npc.name,
          status: npc.status,
          alignment: npc.alignment,
          appearance: npc.appearance,
          personality: npc.personality,
          backstory: npc.backstory,
          mannerism: npc.mannerism,
          memories: npc.memory,
          relationshipWithPlayer: relationship ?? 'They have not met the player yet',
          poiId: await sceneService.getNpcPoiId(npc.id),
        };
      },
    }),

    defineTool({
      name: 'place_npc',
      description:
        'Move an existing NPC, or put one on the map: to another tile of the same place, or to another POI. Call it whenever they walk, approach, follow or leave. They are no longer where they were before.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ npcId: idParam('NPC id'), poiId: idParam('POI id'), ...positionParams }),
      execute: async ({ npcId, poiId, x, y }, context) => {
        const npc = await npcService.getById(npcId, context.campaignId);
        const stage = await loadStage(dependencies, context.campaignId, poiId);

        const occupied = new Set(stage.layout.occupied);
        const current = stage.layout.npcs.find((entry) => entry.npcId === npcId)?.position;
        if (current) occupied.delete(pointKey(current));

        const { position, adjusted } = pickCreatureTile(stage, { x, y }, occupied);
        await sequelize.transaction(async (transaction) => {
          await sceneService.placeNpc(npcId, poiId, position, transaction);
        });
        context.markSceneChanged();

        return { name: npc.name, poiName: stage.poi.name, position, adjusted };
      },
    }),

    defineTool({
      name: 'create_npc',
      description: 'Invent a new NPC and put them in a place. Only when no existing NPC fits the role.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        name: textParam('Full name'),
        raceId: idParam('Race id from get_race_list').optional(),
        alignment: z.string().optional(),
        appearance: textParam('What they look like'),
        personality: textParam('How they behave'),
        backstory: z.string().optional(),
        mannerism: z.string().optional().describe('A habit or way of speaking'),
        poiId: idParam('POI where they are'),
        ...positionParams,
      }),
      execute: async ({ poiId, x, y, raceId, ...details }, context) => {
        context.countCreation('npc');
        if (raceId) await raceService.getById(raceId, context.campaignId);

        const stage = await loadStage(dependencies, context.campaignId, poiId);
        const { position } = pickCreatureTile(stage, { x, y });

        const npc = await sequelize.transaction(async (transaction) => {
          const created = await npcService.create({ ...details, raceId: raceId ?? null }, context.campaignId, transaction);
          await sceneService.placeNpc(created.id, poiId, position, transaction);
          return created;
        });
        context.markSceneChanged();

        return { npcId: npc.id, name: npc.name, position };
      },
    }),

    defineTool({
      name: 'update_npc_memory',
      description: 'Record something this NPC should remember about what happened with the player.',
      scopes: TURN_ONLY,
      parameters: z.object({ npcId: idParam('NPC id'), memory: textParam('One short sentence') }),
      execute: async ({ npcId, memory }, context) => {
        await npcService.addMemory(npcId, context.campaignId, memory);
        return { remembered: true };
      },
    }),

    defineTool({
      name: 'update_npc_relationship',
      description:
        'Set how an NPC feels about the player. Call it the first time they meet, and when the attitude changes.',
      scopes: TURN_ONLY,
      parameters: z.object({
        npcId: idParam('NPC id'),
        relationshipLevel: z.nativeEnum(NpcRelationshipLevelEnum),
        tags: z.array(z.string()).optional().describe('e.g. "owes favor", "was stolen from"'),
      }),
      execute: async ({ npcId, relationshipLevel, tags }, context) => {
        const npc = await npcService.getById(npcId, context.campaignId);
        const state = await gameStateService.get(context.campaignId);
        const existing = npc.playerRelationship.find((entry) => entry.characterId === context.characterId);

        const { isFirstMeeting } = await npcService.setPlayerRelationship(npcId, context.campaignId, {
          characterId: context.characterId,
          relationshipLevel,
          tags: tags ?? existing?.tags ?? [],
          firstMetChapterId: state.currentChapterId,
        });
        if (isFirstMeeting) context.addEvent(TurnEventTypeEnum.NPC_MET, { npcId, name: npc.name });
        context.markSceneChanged();

        return { name: npc.name, relationshipLevel, isFirstMeeting };
      },
    }),

    defineTool({
      name: 'update_npc_status',
      description:
        'Change an NPC after a fight or a blow: their hit points (only NPCs with a combat profile have them; the scene shows "HP x/y") and/or their status (dead, unconscious, missing, or alive again). At 0 HP decide whether they are unconscious or dead and set the status too.',
      scopes: TURN_ONLY,
      parameters: z.object({
        npcId: idParam('NPC id'),
        status: z.nativeEnum(NpcStatusEnum).optional(),
        hpChange: z.coerce.number().int().optional().describe('Negative for damage, positive for healing'),
        hp: z.coerce.number().int().min(0).optional().describe('Set the hit points to this value instead'),
      }),
      execute: async ({ npcId, status, hpChange, hp }, context) => {
        if (!status && hpChange === undefined && hp === undefined) throw new NotValid('Give a status, hpChange or hp');
        if (hpChange !== undefined && hp !== undefined) throw new NotValid('Give hpChange or hp, not both');

        const result = await sequelize.transaction(async (transaction) => {
          const hitPoints =
            hpChange !== undefined || hp !== undefined
              ? await npcService.changeCombatHp(npcId, context.campaignId, { hp, amount: hpChange }, transaction)
              : null;
          if (status) await npcService.setStatus(npcId, context.campaignId, status, transaction);
          return hitPoints;
        });
        context.markSceneChanged();

        return {
          ...(status ? { status } : {}),
          ...(result ?? {}),
          ...(result?.hp === 0 && !status ? { next: 'They are at 0 HP: set their status to unconscious or dead.' } : {}),
        };
      },
    }),
  ];
}
