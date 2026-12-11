// ==========================================
// Sub-types
// ==========================================

/** IDs of the entities a chapter references, stored as JSONB arrays. */
export type ChapterRelatedIds = number[];

/** What the chapter touched, collected from the events of its turns */
export type ChapterRelated = {
  npcIds: number[];
  poiIds: number[];
  questIds: number[];
  itemIds: number[];
};

// ==========================================
// Records (repository input)
// ==========================================

export type CreateChapterRecord = {
  campaign_id: number;
  chapter_number: number;
  title: string;
  narrative_summary: string | null;
  start_turn_number: number;
  prev_chapter_id?: number | null;
};

export type CloseChapterRecord = {
  narrative_summary: string;
  recap: string | null;
  player_decisions: string[];
  end_turn_number: number;
  closed_at: Date;
  related_npc: ChapterRelatedIds;
  related_pois: ChapterRelatedIds;
  related_quests: ChapterRelatedIds;
  related_items: ChapterRelatedIds;
};

// ==========================================
// Service data
// ==========================================

/** Written by the model when a chapter closes */
export type ChapterClosing = {
  /** The DM's memory of the chapter: facts, secrets, open threads */
  summary: string;
  /** For the player, without secrets */
  recap: string;
  playerDecisions: string[];
  /** The DM's notes to begin the next chapter with */
  carryOver: string;
};

// ==========================================
// Returns
// ==========================================

export type ChapterReturn = {
  id: number;
  number: number;
  title: string | null;
  /** DM only */
  summary: string | null;
  recap: string | null;
  playerDecisions: string[];
  startTurnNumber: number;
  endTurnNumber: number | null;
  closedAt: Date | null;
};

/** One entry of the player's chapter journal */
export type ChapterJournalEntryReturn = {
  number: number;
  title: string | null;
  recap: string | null;
  playerDecisions: string[];
  startTurnNumber: number;
  endTurnNumber: number | null;
  isCurrent: boolean;
  /** The current chapter only: its running notes so far (campaign game state) */
  notes: string | null;
};

/** A past chapter found by meaning, for recall_past_events */
export type ChapterMemoryReturn = {
  number: number;
  title: string | null;
  summary: string | null;
  playerDecisions: string[];
};
