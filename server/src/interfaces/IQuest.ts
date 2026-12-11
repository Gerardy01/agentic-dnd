// ==========================================
// Sub-types
// ==========================================

export interface QuestPrerequisites {
  levelReq: number;
  questReq: number[];
}

// ==========================================
// DTOs
// ==========================================

export interface CreateQuestDTO {
  name: string;
  description?: string | null;
  gmInstruction?: string | null;
  questGiver?: number | null;
  questLocation?: number | null;
  questDifficulty?: string | null;
  questTag?: string | null;
  questPrerequisites?: QuestPrerequisites | null;
  status?: string;
}

// ==========================================
// Return Types
// ==========================================

export type QuestDataReturn = {
  id: number;
  campaignId: number;
  name: string;
  description: string | null;
  gmInstruction: string | null;
  questGiver: number | null;
  questLocation: number | null;
  questDifficulty: string | null;
  questTag: string | null;
  questPrerequisites: QuestPrerequisites | null;
  status: string;
  createdAt: Date;
};

/** What the player may see of a quest */
export type PlayerQuestReturn = {
  id: number;
  name: string;
  description: string | null;
  difficulty: string | null;
  status: string;
  /** Who asked for it */
  giverName: string | null;
  /** Where it leads */
  locationName: string | null;
  locationAreaName: string | null;
};

// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateQuestRecord = {
  campaign_id: number;
  name: string;
  description: string | null;
  gm_instruction: string | null;
  quest_giver: number | null;
  quest_location: number | null;
  quest_difficulty: string | null;
  quest_tag: string | null;
  quest_prerequisites: QuestPrerequisites | null;
  status: string;
};
