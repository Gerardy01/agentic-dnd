import { z } from 'zod';

// agent
import { AgentTool, OPENING_AND_TURN, OPENING_ONLY, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import {
  AgentToolDependencies,
  idParam,
  matchesSearch,
  shorten,
  textParam,
} from '@/orchestration/agent/tools/shared';

// utils
import {
  FactionReputationEnum,
  LoreSourceTypeEnum,
  QuestDifficultyEnum,
  QuestStatusEnum,
  TurnEventTypeEnum,
} from '@/utils/enums';
import { DataNotFound, NotValid } from '@/utils/exceptions';

const influenceParam = z.coerce.number().int().min(0).max(100).optional();

export function createStoryTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { questService, npcService, sceneService, worldService, factionService, gameStateService } = dependencies;

  return [
    defineTool({
      name: 'get_quest_list',
      description: 'The quests of this campaign, including notes only you see.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ status: z.nativeEnum(QuestStatusEnum).optional() }),
      execute: async ({ status }, context) => {
        const quests = await questService.getByCampaignId(context.campaignId, status ? [status] : undefined);
        return quests.map((quest) => ({
          id: quest.id,
          name: quest.name,
          status: quest.status,
          description: shorten(quest.description),
          gmInstruction: shorten(quest.gmInstruction, 400),
          questGiverNpcId: quest.questGiver,
          questLocationPoiId: quest.questLocation,
        }));
      },
    }),

    defineTool({
      name: 'create_quest',
      description:
        'Prepare a quest. The player does not see it until you call offer_quest during play, when someone asks for help.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        name: textParam('Quest name'),
        description: textParam('What the player is asked to do'),
        gmInstruction: textParam('Secrets, twists and how it can be completed. The player never sees this.'),
        questGiverNpcId: idParam('NPC id').optional(),
        questLocationPoiId: idParam('POI id').optional(),
        difficulty: z.nativeEnum(QuestDifficultyEnum).optional(),
      }),
      execute: async ({ questGiverNpcId, questLocationPoiId, difficulty, ...details }, context) => {
        context.countCreation('quest');
        if (questGiverNpcId) await npcService.getById(questGiverNpcId, context.campaignId);
        if (questLocationPoiId) await sceneService.getPoi(context.campaignId, questLocationPoiId);

        const quest = await questService.create(
          {
            ...details,
            questGiver: questGiverNpcId,
            questLocation: questLocationPoiId,
            questDifficulty: difficulty,
            status: QuestStatusEnum.OPEN,
          },
          context.campaignId
        );

        return { questId: quest.id, name: quest.name };
      },
    }),

    defineTool({
      name: 'offer_quest',
      description: 'Show the player a quest to accept or decline.',
      scopes: TURN_ONLY,
      parameters: z.object({ questId: idParam('Quest id') }),
      execute: async ({ questId }, context) => {
        const quest = await questService.getById(questId, context.campaignId);
        const isOfferable = quest.status === QuestStatusEnum.OPEN || quest.status === QuestStatusEnum.DECLINED;
        if (!isOfferable) throw new NotValid(`The quest is already ${quest.status}`);

        await questService.update(questId, context.campaignId, { status: QuestStatusEnum.OFFERED });
        context.addEvent(TurnEventTypeEnum.QUEST_OFFER, { questId, name: quest.name });

        return { name: quest.name, status: 'waiting for the player to accept' };
      },
    }),

    defineTool({
      name: 'update_quest',
      description: 'Finish or fail a quest in progress, or revise its text. Accepting is decided by the player only.',
      scopes: TURN_ONLY,
      parameters: z.object({
        questId: idParam('Quest id'),
        status: z.enum([QuestStatusEnum.COMPLETE, QuestStatusEnum.FAILED]).optional(),
        description: z.string().optional(),
        gmInstruction: z.string().optional(),
      }),
      execute: async ({ questId, ...changes }, context) => {
        const quest = await questService.getById(questId, context.campaignId);
        if (changes.status && quest.status !== QuestStatusEnum.IN_PROGRESS) {
          throw new NotValid(`Only a quest in progress can be finished; this one is ${quest.status}`);
        }

        const updated = await questService.update(questId, context.campaignId, changes);
        if (changes.status) {
          context.addEvent(TurnEventTypeEnum.QUEST_UPDATED, { questId, name: updated.name, status: updated.status });
        }

        return { name: updated.name, status: updated.status };
      },
    }),

    defineTool({
      name: 'get_lore_list',
      description: 'Known history and secrets about areas and places.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({ search: z.string().optional() }),
      execute: async ({ search }, context) => {
        const lore = await worldService.getLore(context.campaignId);
        return lore
          .filter((entry) => matchesSearch(search, entry.title, entry.content))
          .slice(0, 15)
          .map((entry) => ({
            title: entry.title,
            about: `${entry.sourceType} ${entry.sourceId}`,
            content: shorten(entry.content, 500),
          }));
      },
    }),

    defineTool({
      name: 'create_lore',
      description: 'Write down a new piece of history or a secret about an area or a place, once revealed.',
      scopes: TURN_ONLY,
      parameters: z.object({
        sourceType: z.nativeEnum(LoreSourceTypeEnum),
        sourceId: idParam('Area id or POI id'),
        title: textParam('Title'),
        content: textParam('The lore'),
      }),
      execute: async ({ sourceType, sourceId, title, content }, context) => {
        context.countCreation('lore');

        if (sourceType === LoreSourceTypeEnum.POI) {
          await sceneService.getPoi(context.campaignId, sourceId);
        } else {
          const areas = await sceneService.getAreas(context.campaignId);
          if (!areas.some((area) => area.id === sourceId)) throw new DataNotFound(`Area ${sourceId} not found`);
        }

        await worldService.createLore({
          campaign_id: context.campaignId,
          source_id: sourceId,
          source_type: sourceType,
          title,
          content,
        });

        return { created: true };
      },
    }),

    defineTool({
      name: 'get_faction_list',
      description: 'The factions of this world.',
      scopes: TURN_ONLY,
      parameters: z.object({}),
      execute: async (_args, context) => {
        const factions = await factionService.getByCampaignId(context.campaignId);
        return factions.map((faction) => ({
          id: faction.id,
          name: faction.name,
          reputation: faction.reputation,
          influence: faction.influence,
          description: shorten(faction.description),
        }));
      },
    }),

    defineTool({
      name: 'update_faction',
      description: 'Change a faction after events shift its standing or its power.',
      scopes: TURN_ONLY,
      parameters: z.object({
        factionId: idParam('Faction id'),
        reputation: z.nativeEnum(FactionReputationEnum).optional(),
        influence: influenceParam,
      }),
      execute: async ({ factionId, ...changes }, context) => {
        await factionService.update(factionId, context.campaignId, changes);
        return { updated: true };
      },
    }),

    defineTool({
      name: 'create_faction',
      description: 'Add a new faction when the story needs one that does not exist.',
      scopes: TURN_ONLY,
      parameters: z.object({
        name: textParam('Name'),
        description: textParam('Who they are and what they want'),
        reputation: z.nativeEnum(FactionReputationEnum).optional(),
        influence: influenceParam,
      }),
      execute: async (faction, context) => {
        context.countCreation('faction');
        const created = await factionService.create(faction, context.campaignId);

        return { factionId: created.id, name: created.name };
      },
    }),

    defineTool({
      name: 'set_time_and_weather',
      description: 'Set the in-game time and weather. Call it when time passes or the sky changes.',
      scopes: OPENING_AND_TURN,
      parameters: z.object({
        time: z.string().optional().describe('e.g. "Day 1, dusk"'),
        weather: z.string().optional().describe('e.g. "light rain"'),
      }),
      execute: async ({ time, weather }, context) => {
        await gameStateService.update(context.campaignId, { inGameTime: time, inGameWeather: weather });
        context.addEvent(TurnEventTypeEnum.TIME_CHANGED, { time: time ?? null, weather: weather ?? null });

        return { updated: true };
      },
    }),

    defineTool({
      name: 'finish_opening',
      description:
        'Call last, after the player is placed and the time and weather are set. Ends the preparation and delivers the opening scene.',
      scopes: OPENING_ONLY,
      parameters: z.object({
        chapterTitle: textParam('Title of chapter 1'),
        openingNarration: textParam(
          'The scene the player reads first, in second person, plain text, 2 to 4 paragraphs, ending with something to react to'
        ),
        chapterSummary: textParam('Notes for yourself: the situation, the hook, who matters and why'),
      }),
      execute: async (result, context) => {
        const state = await gameStateService.get(context.campaignId);
        const missing = [
          state.currentPoiId && state.playerPosition ? null : 'the player position (move_player)',
          state.inGameTime ? null : 'the time (set_time_and_weather)',
          state.inGameWeather ? null : 'the weather (set_time_and_weather)',
        ].filter(Boolean);

        if (missing.length > 0) throw new NotValid(`Not ready yet. Still missing: ${missing.join(', ')}`);

        context.openingResult = result;
        return { done: true };
      },
    }),
  ];
}
