import { z } from 'zod';

// agent
import { AgentTool, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import { AgentToolDependencies, shorten, textParam } from '@/orchestration/agent/tools/shared';

// utils
import { DataNotFound, NotValid } from '@/utils/exceptions';

/** A chapter needs some story before it can close, so the DM cannot end one by mistake right after it began */
export const MIN_CHAPTER_TURNS = 5;
const RECALL_LIMIT = 3;
const LORE_LIMIT = 5;

export function createChapterTools(dependencies: AgentToolDependencies): AgentTool[] {
  const { chapterService, gameStateService, loreService } = dependencies;

  return [
    defineTool({
      name: 'end_chapter',
      description:
        'Close the current chapter when a story arc has truly ended: a quest is finished or failed, a major threat is dealt with, the player leaves for a new region, or a long rest or time skip follows a climax. Never in the middle of a scene, a fight, a conversation or an unresolved danger. The chapter is summed up after your reply and the next one begins. Your reply should land the ending and hint at what comes next.',
      scopes: TURN_ONLY,
      parameters: z.object({
        nextChapterTitle: textParam('Title of the next chapter, in the campaign language, without "Chapter N"').max(120),
        reason: textParam('Why the chapter ends here, one sentence').max(300),
      }),
      execute: async ({ nextChapterTitle, reason }, context) => {
        if (context.requestedCheck) throw new NotValid('A roll is pending. End the chapter after it is resolved.');
        if (context.requestedCombat) throw new NotValid('A fight is starting. End the chapter after it.');
        if (context.chapterEnd) throw new NotValid('You already ended the chapter in this reply.');

        const state = await gameStateService.get(context.campaignId);
        const chapter = state.currentChapterId ? await chapterService.findById(state.currentChapterId) : null;
        if (!chapter) throw new DataNotFound('There is no chapter to end');

        const turnsPlayed = context.turnNumber - chapter.startTurnNumber + 1;
        if (turnsPlayed < MIN_CHAPTER_TURNS) {
          throw new NotValid(`This chapter only began ${turnsPlayed} turn(s) ago. Keep playing it.`);
        }

        context.chapterEnd = { nextChapterTitle, reason };
        return {
          ending: chapter.number,
          next: `Chapter ${chapter.number + 1}: ${nextChapterTitle}`,
          instruction: 'Write the closing moment of this chapter now and end on what lies ahead.',
        };
      },
    }),

    defineTool({
      name: 'recall_past_events',
      description:
        'Search the summaries of earlier chapters when the player refers to something from before, an old face returns, or you need to know what happened in the past. The context only holds the latest chapters in full.',
      scopes: TURN_ONLY,
      parameters: z.object({
        query: textParam('What you want to remember, e.g. "the deal with the smuggler at the docks"').max(300),
      }),
      execute: async ({ query }, context) => {
        const found = await chapterService.searchPast(context.campaignId, query, RECALL_LIMIT);
        if (found.length === 0) return { found: [], note: 'Nothing in earlier chapters matches. It may not have happened.' };

        return {
          found: found.map((chapter) => ({
            chapter: chapter.number,
            title: chapter.title,
            summary: shorten(chapter.summary, 3000),
            playerDecisions: chapter.playerDecisions,
          })),
        };
      },
    }),

    defineTool({
      name: 'get_related_lore',
      description:
        'Find the history and secrets of this world that relate to a subject (a place, a person, an object, an event), by meaning rather than exact words. Use it before you reveal or invent background.',
      scopes: TURN_ONLY,
      parameters: z.object({
        query: textParam('The subject, e.g. "why the lighthouse went dark"').max(300),
      }),
      execute: async ({ query }, context) => {
        const lore = await loreService.searchRelated(context.campaignId, query, LORE_LIMIT);

        return lore.map((entry) => ({
          title: entry.title,
          about: `${entry.sourceType} ${entry.sourceId}`,
          content: shorten(entry.content, 800),
        }));
      },
    }),
  ];
}
