import { Transaction } from 'sequelize';
import { z } from 'zod';

// models
import type { Chapter } from '@/models';

// providers
import { IAIProvider } from '@/provider/aiProvider';

// repositories
import { IChapterRepository } from '@/repositories/chapter.repository';

// services
import { LoggerService } from '@/services/loggerService';

// interfaces
import {
  ChapterClosing,
  ChapterJournalEntryReturn,
  ChapterMemoryReturn,
  ChapterRelated,
  ChapterReturn,
} from '@/interfaces/IChapter';
import { ConversationReturn, TurnEvent } from '@/interfaces/IPlay';

// utils
import { ConversationRoleEnum, TurnEventTypeEnum } from '@/utils/enums';
import { loadPrompt } from '@/utils/promptLoader';

// The closing call reads the whole chapter; past this the oldest turns are left to the running notes
const MAX_TRANSCRIPT_CHARACTERS = 60000;
const MIN_TEXT_SEARCH_WORD_LENGTH = 3;
const MAX_TEXT_SEARCH_WORDS = 4;

const ClosingSchema = z.object({
  summary: z.string().trim().min(1).max(12000),
  recap: z.string().trim().min(1).max(3000),
  playerDecisions: z.array(z.string().trim().min(1).max(300)).max(12).default([]),
  carryOver: z.string().trim().min(1).max(6000),
});

export type ChapterClosingInput = {
  language: string;
  chapterNumber: number;
  chapterTitle: string | null;
  nextChapterTitle: string;
  reason: string;
  /** The running notes kept during the chapter */
  notes: string | null;
  /** Every message of the chapter, oldest first, including the turn that ends it */
  transcript: Pick<ConversationReturn, 'role' | 'content'>[];
};

export interface IChapterService {
  createFirst(campaignId: number, title: string, transaction?: Transaction): Promise<ChapterReturn>;
  findById(chapterId: number, transaction?: Transaction): Promise<ChapterReturn | null>;
  /** Oldest first */
  getByCampaignId(campaignId: number): Promise<ChapterReturn[]>;
  /** `currentNotes` are shown on the current chapter until it ends */
  getJournal(
    campaignId: number,
    currentChapterId: number | null,
    currentNotes: string | null
  ): Promise<ChapterJournalEntryReturn[]>;
  /** Asks the model to sum the chapter up. Never throws: falls back to the running notes. */
  writeClosing(input: ChapterClosingInput): Promise<ChapterClosing>;
  /** Null when the embedding service fails; the chapter is then found by text search only */
  embed(text: string): Promise<number[] | null>;
  /** The ids a chapter touched, read from the events of its turns */
  collectRelated(events: TurnEvent[]): ChapterRelated;
  /** Closes the chapter and opens the next one. Returns the new chapter. */
  closeAndOpenNext(
    chapter: ChapterReturn,
    campaignId: number,
    data: {
      closing: ChapterClosing;
      related: ChapterRelated;
      embedding: number[] | null;
      endTurnNumber: number;
      nextTitle: string;
    },
    transaction: Transaction
  ): Promise<ChapterReturn>;
  /** Closed chapters by meaning, or by words when there are no embeddings */
  searchPast(campaignId: number, query: string, limit: number): Promise<ChapterMemoryReturn[]>;
}

export class ChapterService implements IChapterService {
  private logger = new LoggerService('ChapterService');

  constructor(
    private chapterRepository: IChapterRepository,
    private aiProvider: IAIProvider
  ) {}

  async createFirst(campaignId: number, title: string, transaction?: Transaction): Promise<ChapterReturn> {
    const chapter = await this.chapterRepository.create(
      { campaign_id: campaignId, chapter_number: 1, title, narrative_summary: null, start_turn_number: 0 },
      transaction
    );

    return this.toReturn(chapter);
  }

  async findById(chapterId: number, transaction?: Transaction): Promise<ChapterReturn | null> {
    const chapter = await this.chapterRepository.findOneById(chapterId, transaction);
    return chapter ? this.toReturn(chapter) : null;
  }

  async getByCampaignId(campaignId: number): Promise<ChapterReturn[]> {
    const chapters = await this.chapterRepository.findAllByCampaignId(campaignId);
    return chapters.map((chapter) => this.toReturn(chapter));
  }

  async getJournal(
    campaignId: number,
    currentChapterId: number | null,
    currentNotes: string | null
  ): Promise<ChapterJournalEntryReturn[]> {
    const chapters = await this.chapterRepository.findAllByCampaignId(campaignId);

    // A closed chapter's summary stays out: it holds the DM's secrets. The player reads its recap instead.
    return chapters.map((chapter) => ({
      number: chapter.chapter_number,
      title: chapter.title,
      recap: chapter.recap,
      playerDecisions: chapter.player_decisions ?? [],
      startTurnNumber: chapter.start_turn_number,
      endTurnNumber: chapter.end_turn_number,
      isCurrent: chapter.id === currentChapterId,
      notes: chapter.id === currentChapterId && chapter.closed_at === null ? currentNotes : null,
    }));
  }

  async writeClosing(input: ChapterClosingInput): Promise<ChapterClosing> {
    try {
      return await this.aiProvider.chatJSON<ChapterClosing>(
        [
          { role: 'system', content: loadPrompt('CLOSE_CHAPTER.md') },
          { role: 'user', content: this.describeChapter(input) },
        ],
        { validate: (value) => ClosingSchema.parse(value) }
      );
    } catch (error) {
      this.logger.error(`Could not write the closing of chapter ${input.chapterNumber}:`, error);

      // The running notes are the best memory there is; the player simply gets no recap
      const notes = input.notes?.trim() || input.reason;
      return { summary: notes, recap: '', playerDecisions: [], carryOver: notes };
    }
  }

  async embed(text: string): Promise<number[] | null> {
    try {
      const [vector] = await this.aiProvider.embed([text]);
      return vector ?? null;
    } catch (error) {
      this.logger.error('Could not embed a chapter summary:', error);
      return null;
    }
  }

  collectRelated(events: TurnEvent[]): ChapterRelated {
    const npcIds = new Set<number>();
    const poiIds = new Set<number>();
    const questIds = new Set<number>();
    const itemIds = new Set<number>();
    const addId = (target: Set<number>, value: unknown): void => {
      if (typeof value === 'number' && Number.isInteger(value)) target.add(value);
    };

    events.forEach((event) => {
      switch (event.type) {
        case TurnEventTypeEnum.MOVED:
          addId(poiIds, event.poiId);
          return;
        case TurnEventTypeEnum.NPC_MET:
          addId(npcIds, event.npcId);
          return;
        case TurnEventTypeEnum.QUEST_OFFER:
        case TurnEventTypeEnum.QUEST_UPDATED:
          addId(questIds, event.questId);
          return;
        case TurnEventTypeEnum.ITEM_GRANT:
        case TurnEventTypeEnum.ITEMS_RECEIVED:
          if (Array.isArray(event.items)) {
            event.items.forEach((item: { itemId?: unknown }) => addId(itemIds, item.itemId));
          }
          return;
      }
    });

    return { npcIds: [...npcIds], poiIds: [...poiIds], questIds: [...questIds], itemIds: [...itemIds] };
  }

  async closeAndOpenNext(
    chapter: ChapterReturn,
    campaignId: number,
    data: {
      closing: ChapterClosing;
      related: ChapterRelated;
      embedding: number[] | null;
      endTurnNumber: number;
      nextTitle: string;
    },
    transaction: Transaction
  ): Promise<ChapterReturn> {
    const { closing, related, embedding, endTurnNumber, nextTitle } = data;

    await this.chapterRepository.close(
      chapter.id,
      {
        narrative_summary: closing.summary,
        recap: closing.recap || null,
        player_decisions: closing.playerDecisions,
        end_turn_number: endTurnNumber,
        closed_at: new Date(),
        related_npc: related.npcIds,
        related_pois: related.poiIds,
        related_quests: related.questIds,
        related_items: related.itemIds,
      },
      transaction
    );
    if (embedding) await this.chapterRepository.updateEmbedding(chapter.id, embedding, transaction);

    const next = await this.chapterRepository.create(
      {
        campaign_id: campaignId,
        chapter_number: chapter.number + 1,
        title: nextTitle,
        narrative_summary: null,
        start_turn_number: endTurnNumber + 1,
        prev_chapter_id: chapter.id,
      },
      transaction
    );
    await this.chapterRepository.linkNext(chapter.id, next.id, transaction);

    return this.toReturn(next);
  }

  async searchPast(campaignId: number, query: string, limit: number): Promise<ChapterMemoryReturn[]> {
    const toMemory = (chapter: Chapter): ChapterMemoryReturn => ({
      number: chapter.chapter_number,
      title: chapter.title,
      summary: chapter.narrative_summary,
      playerDecisions: chapter.player_decisions ?? [],
    });

    const embedding = await this.embed(query);
    if (embedding) {
      const closest = await this.chapterRepository.findClosestClosed(campaignId, embedding, limit);
      if (closest.length > 0) return closest.map(toMemory);
    }

    const words = query
      .split(/\s+/)
      .map((word) => word.replace(/[^\p{L}\p{N}'-]/gu, ''))
      .filter((word) => word.length >= MIN_TEXT_SEARCH_WORD_LENGTH)
      .slice(0, MAX_TEXT_SEARCH_WORDS);
    // Any one word is enough, so a loose question still finds something
    for (const word of words) {
      const found = await this.chapterRepository.findClosedByText(campaignId, [word], limit);
      if (found.length > 0) return found.map(toMemory);
    }

    return [];
  }

  private describeChapter(input: ChapterClosingInput): string {
    const lines = input.transcript.map(
      (entry) => `${entry.role === ConversationRoleEnum.USER ? 'Player' : 'Dungeon Master'}: ${entry.content}`
    );

    // Keep the newest turns when the chapter is too long; the notes cover the start
    let transcript = lines.join('\n\n');
    if (transcript.length > MAX_TRANSCRIPT_CHARACTERS) {
      transcript = `(The start of the chapter is left out; the notes cover it.)\n\n${transcript.slice(-MAX_TRANSCRIPT_CHARACTERS)}`;
    }

    return [
      `Campaign language: ${input.language}`,
      `Chapter ${input.chapterNumber}: ${input.chapterTitle ?? 'untitled'}`,
      `Why it ends: ${input.reason}`,
      `Title of the next chapter: ${input.nextChapterTitle}`,
      `Running notes of this chapter:\n${input.notes ?? 'None'}`,
      `What was said in this chapter:\n${transcript}`,
    ].join('\n\n');
  }

  private toReturn(chapter: Chapter): ChapterReturn {
    return {
      id: chapter.id,
      number: chapter.chapter_number,
      title: chapter.title,
      summary: chapter.narrative_summary,
      recap: chapter.recap,
      playerDecisions: chapter.player_decisions ?? [],
      startTurnNumber: chapter.start_turn_number,
      endTurnNumber: chapter.end_turn_number,
      closedAt: chapter.closed_at,
    };
  }
}
