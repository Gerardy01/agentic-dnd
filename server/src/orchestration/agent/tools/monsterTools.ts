import { z } from 'zod';
import { CreatureActionAISchema } from '@/schema/creatureActionSchema';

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
  textParam,
} from '@/orchestration/agent/tools/shared';

// utils
import { MonsterStatusEnum } from '@/utils/enums';
import { pointKey } from '@/utils/poiMap';

const abilityScore = z.coerce.number().int().min(1).max(30);

export function createMonsterTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { monsterService, sceneService } = dependencies;

  return [
    defineTool({
      name: 'get_monster_list',
      description: 'List the monster templates of this campaign.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ search: z.string().optional() }),
      execute: async ({ search }, context) => {
        const monsters = await monsterService.getByCampaignId(context.campaignId);
        return monsters
          .filter((monster) => matchesSearch(search, monster.name, monster.type))
          .map((monster) => ({
            id: monster.id,
            name: monster.name,
            type: monster.type,
            cr: monster.cr,
            ac: monster.ac,
            hp: `${monster.minHp}-${monster.maxHp}`,
          }));
      },
    }),

    defineTool({
      name: 'create_monster',
      description:
        'Create a monster template (a stat block). It does not appear anywhere until you call spawn_monster. Match the challenge to a party of one.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        name: textParam('Name'),
        description: textParam('What it is and how it behaves'),
        appearance: textParam('What the player sees when looking at it, with nothing hidden'),
        size: z.string().optional().describe('Tiny, Small, Medium, Large, Huge or Gargantuan'),
        type: z.string().optional().describe('e.g. beast, humanoid, undead'),
        minHp: z.coerce.number().int().min(1),
        maxHp: z.coerce.number().int().min(1),
        ac: z.coerce.number().int().min(1).max(30),
        cr: z.coerce.number().min(0).max(30).describe('Challenge rating, e.g. 0.25'),
        str: abilityScore,
        dex: abilityScore,
        con: abilityScore,
        int: abilityScore,
        wis: abilityScore,
        cha: abilityScore,
        walkSpeed: z.coerce.number().int().min(0).optional().describe('Feet per round'),
        actions: z
          .array(CreatureActionAISchema)
          .describe('Its stat block actions, with the combat fields filled so the game can resolve them'),
      }),
      execute: async ({ str, dex, con, int, wis, cha, walkSpeed, ...details }, context) => {
        const monsters = await monsterService.getByCampaignId(context.campaignId);
        const existing = monsters.find((monster) => monster.name.toLowerCase() === details.name.toLowerCase());
        if (existing) return { monsterId: existing.id, name: existing.name, note: 'It already existed' };

        context.countCreation('monster');
        const monster = await monsterService.create(
          {
            ...details,
            stat: { str, dex, con, int, wis, cha },
            speed: { walk: walkSpeed ?? 30, climb: 0, swim: 0, burrow: 0, fly: 0 },
          },
          context.campaignId
        );

        return { monsterId: monster.id, name: monster.name };
      },
    }),

    defineTool({
      name: 'spawn_monster',
      description: 'Put creatures of a monster template in a place.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        monsterId: idParam('Monster template id'),
        poiId: idParam('POI id'),
        count: z.coerce.number().int().min(1).max(6).optional().describe('How many, 1 by default'),
        ...positionParams,
      }),
      execute: async ({ monsterId, poiId, count, x, y }, context) => {
        const monster = await monsterService.getById(monsterId, context.campaignId);
        const stage = await loadStage(dependencies, context.campaignId, poiId);
        const spawned: { instanceId: number; hp: number; position: { x: number; y: number } }[] = [];

        await sequelize.transaction(async (transaction) => {
          for (let index = 0; index < (count ?? 1); index++) {
            const { position } = pickCreatureTile(stage, { x, y });
            const instance = await monsterService.createInstance(monster, transaction);
            await sceneService.placeMonster(instance.id, poiId, position, transaction);

            stage.layout.occupied.add(pointKey(position));
            spawned.push({ instanceId: instance.id, hp: instance.hp, position });
          }
        });
        context.markSceneChanged();

        return { name: monster.name, poiName: stage.poi.name, spawned };
      },
    }),

    defineTool({
      name: 'update_monster_instance',
      description: 'Change the hit points or state of one creature, e.g. after it is hurt, killed, or flees.',
      scopes: TURN_ONLY,
      parameters: z.object({
        instanceId: idParam('Monster instance id from the scene'),
        hp: z.coerce.number().int().min(0).optional(),
        status: z.nativeEnum(MonsterStatusEnum).optional(),
      }),
      execute: async ({ instanceId, hp, status }, context) => {
        const instance = await monsterService.getInstance(instanceId, context.campaignId);
        const nextHp = hp === undefined ? instance.hp : Math.min(hp, instance.maxHp);
        const nextStatus = status ?? (nextHp === 0 ? MonsterStatusEnum.DEAD : instance.status);

        await monsterService.updateInstance(instanceId, { hp: nextHp, status: nextStatus });
        context.markSceneChanged();

        return { name: instance.name, hp: nextHp, status: nextStatus };
      },
    }),
  ];
}
