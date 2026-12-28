export const SidebarMenuEnum = {
  DASHBOARD: 'dashboard',
  CAMPAIGNS: 'campaigns',
  WORKSHOP: 'workshop',
  SETTINGS: 'settings',
} as const;

export type SidebarMenuType = (typeof SidebarMenuEnum)[keyof typeof SidebarMenuEnum];

export const CampaignTabEnum = {
  OVERVIEW: 'overview',
  MAP: 'map',
  FACTIONS: 'factions',
  CLASSES: 'classes',
  RACES: 'races',
  NPCS: 'npcs',
  ITEMS: 'items',
  SPELLS: 'spells',
} as const;

export type CampaignTabType = (typeof CampaignTabEnum)[keyof typeof CampaignTabEnum];

export const CampaignLanguageEnum = {
  EN: 'en',
  ID: 'id',
  JP: 'jp',
  KOR: 'kor',
  CHN: 'chn',
} as const;

export type CampaignLanguageType = (typeof CampaignLanguageEnum)[keyof typeof CampaignLanguageEnum];


export const GenerationTypeEnum = {
  CREATE: 'create',
  CONTINUE: 'continue',
} as const;

export type GenerationType = (typeof GenerationTypeEnum)[keyof typeof GenerationTypeEnum];

export const SpellAttackFilterEnum = {
  ALL: 'all',
  ATTACK: 'attack',
  NON_ATTACK: 'nonAttack',
} as const;

export type SpellAttackFilterType = (typeof SpellAttackFilterEnum)[keyof typeof SpellAttackFilterEnum];

export const PoiTileKindEnum = {
  FLOOR: 'floor',
  WALL: 'wall',
  LIQUID: 'liquid',
  VEGETATION: 'vegetation',
  OBJECT: 'object',
  DOOR: 'door',
} as const;

export type PoiTileKindType = (typeof PoiTileKindEnum)[keyof typeof PoiTileKindEnum];

export const GameStatusEnum = {
  NOT_STARTED: 'not_started',
  STARTING: 'starting',
  ACTIVE: 'active',
  START_FAILED: 'start_failed',
} as const;

export type GameStatusType = (typeof GameStatusEnum)[keyof typeof GameStatusEnum];

export const ConversationRoleEnum = {
  USER: 'user',
  ASSISTANT: 'assistant',
} as const;

export type ConversationRoleType = (typeof ConversationRoleEnum)[keyof typeof ConversationRoleEnum];

export const SceneTokenTypeEnum = {
  PLAYER: 'player',
  NPC: 'npc',
  MONSTER: 'monster',
  ITEM: 'item',
} as const;

export type SceneTokenType = (typeof SceneTokenTypeEnum)[keyof typeof SceneTokenTypeEnum];

export const PlayerActionTypeEnum = {
  ACCEPT_ITEMS: 'accept_items',
  DECLINE_ITEMS: 'decline_items',
  ACCEPT_QUEST: 'accept_quest',
  DECLINE_QUEST: 'decline_quest',
  EQUIP_ITEM: 'equip_item',
  UNEQUIP_ITEM: 'unequip_item',
  PREPARE_SPELL: 'prepare_spell',
  UNPREPARE_SPELL: 'unprepare_spell',
  SHORT_REST: 'short_rest',
  LONG_REST: 'long_rest',
} as const;

export const RestTypeEnum = {
  SHORT: 'short',
  LONG: 'long',
} as const;

export type RestType = (typeof RestTypeEnum)[keyof typeof RestTypeEnum];

/** Where an equipped item is worn (the item equip slots, `hand` resolved to a side), in display order */
export const EquipmentSlotEnum = {
  ARMOR: 'armor',
  HEAD: 'head',
  NECK: 'neck',
  BACK: 'back',
  RIGHT_HAND: 'right_hand',
  LEFT_HAND: 'left_hand',
  GLOVES: 'gloves',
  RING: 'ring',
  BELT: 'belt',
  LEGS: 'legs',
  FEET: 'feet',
  AMMUNITION: 'ammunition',
} as const;

export type EquipmentSlot = (typeof EquipmentSlotEnum)[keyof typeof EquipmentSlotEnum];

/** Holds both the right and the left hand */
export const TWO_HANDED_SLOT = 'two_handed';

export const SpellPreparationTypeEnum = {
  PREPARED: 'prepared',
  KNOWN: 'known',
  PACT_MAGIC: 'pact_magic',
} as const;

export type PlayerActionType = (typeof PlayerActionTypeEnum)[keyof typeof PlayerActionTypeEnum];

export const TurnEventTypeEnum = {
  MOVED: 'moved',
  NPC_MET: 'npc_met',
  ITEM_GRANT: 'item_grant',
  ITEMS_RECEIVED: 'items_received',
  ITEMS_REMOVED: 'items_removed',
  BALANCE_CHANGED: 'balance_changed',
  QUEST_OFFER: 'quest_offer',
  QUEST_UPDATED: 'quest_updated',
  MODIFIER_ADDED: 'modifier_added',
  MODIFIER_REMOVED: 'modifier_removed',
  CONDITION_ADDED: 'condition_added',
  CONDITION_REMOVED: 'condition_removed',
  HP_CHANGED: 'hp_changed',
  RESOURCE_CHANGED: 'resource_changed',
  SPELL_SLOT_USED: 'spell_slot_used',
  SPELL_SLOTS_RESTORED: 'spell_slots_restored',
  TIME_CHANGED: 'time_changed',
  CHECK_REQUESTED: 'check_requested',
  COMBAT_STARTED: 'combat_started',
  CHAPTER_ENDED: 'chapter_ended',
  PLACE_ADDED: 'place_added',
} as const;

export type TurnEventType = (typeof TurnEventTypeEnum)[keyof typeof TurnEventTypeEnum];

export const CheckKindEnum = {
  SKILL: 'skill',
  ABILITY: 'ability',
  SAVE: 'save',
} as const;

export type CheckKindType = (typeof CheckKindEnum)[keyof typeof CheckKindEnum];

export const RollModeEnum = {
  NORMAL: 'normal',
  ADVANTAGE: 'advantage',
  DISADVANTAGE: 'disadvantage',
} as const;

export type RollModeType = (typeof RollModeEnum)[keyof typeof RollModeEnum];

export const CheckOutcomeEnum = {
  CRITICAL_SUCCESS: 'critical_success',
  GREAT_SUCCESS: 'great_success',
  SUCCESS: 'success',
  NEAR_MISS: 'near_miss',
  FAILURE: 'failure',
  CRITICAL_FAILURE: 'critical_failure',
} as const;

export type CheckOutcomeType = (typeof CheckOutcomeEnum)[keyof typeof CheckOutcomeEnum];

export const OpeningStepEnum = {
  SCOUTING: 'scouting',
  PLACING: 'placing',
  POPULATING: 'populating',
  NARRATING: 'narrating',
} as const;

export type OpeningStepType = (typeof OpeningStepEnum)[keyof typeof OpeningStepEnum];

export const QuestStatusEnum = {
  OFFERED: 'offered',
  IN_PROGRESS: 'in_progress',
  COMPLETE: 'complete',
  FAILED: 'failed',
  DECLINED: 'declined',
} as const;

export type QuestStatus = (typeof QuestStatusEnum)[keyof typeof QuestStatusEnum];

export const TurnActivityKindEnum = {
  DRAWING_PLACE: 'drawing_place',
} as const;

// ------------------------------------------
// Combat (PLAN.md §11)
// ------------------------------------------

export const CombatStatusEnum = {
  ACTIVE: 'active',
  ENDED: 'ended',
} as const;
export type CombatStatusType = (typeof CombatStatusEnum)[keyof typeof CombatStatusEnum];

export const CombatOutcomeEnum = {
  VICTORY: 'victory',
  DEFEAT: 'defeat',
  FLED: 'fled',
} as const;
export type CombatOutcomeType = (typeof CombatOutcomeEnum)[keyof typeof CombatOutcomeEnum];

export const ActionCostEnum = {
  ACTION: 'action',
  BONUS_ACTION: 'bonus_action',
  REACTION: 'reaction',
  FREE: 'free',
} as const;
export type ActionCostType = (typeof ActionCostEnum)[keyof typeof ActionCostEnum];

export const CombatantKindEnum = {
  PLAYER: 'player',
  NPC: 'npc',
  MONSTER: 'monster',
} as const;
export type CombatantKindType = (typeof CombatantKindEnum)[keyof typeof CombatantKindEnum];

export const CombatSideEnum = {
  PLAYER: 'player',
  ENEMY: 'enemy',
} as const;
export type CombatSideType = (typeof CombatSideEnum)[keyof typeof CombatSideEnum];

export const CombatEffectKindEnum = {
  DAMAGE: 'damage',
  CRITICAL: 'critical',
  MISS: 'miss',
  HEAL: 'heal',
  SAVED: 'saved',
  RESISTED: 'resisted',
  DOWN: 'down',
  DODGE: 'dodge',
  DASH: 'dash',
  DISENGAGE: 'disengage',
  FLED: 'fled',
  SURPRISED: 'surprised',
  EFFECT: 'effect',
} as const;
export type CombatEffectKindType = (typeof CombatEffectKindEnum)[keyof typeof CombatEffectKindEnum];

/** Settings: where changing the email stands. A code is sent to the current address, then to the new one */
export const EmailChangeStepEnum = {
  REQUEST: 'request',
  CURRENT: 'current',
  NEW: 'new',
} as const;
export type EmailChangeStepType = (typeof EmailChangeStepEnum)[keyof typeof EmailChangeStepEnum];

/** What a campaign waits for from its player, shown on the home page */
export const DashboardWaitingEnum = {
  CHECK: 'check',
  COMBAT: 'combat',
} as const;

export type DashboardWaitingType = (typeof DashboardWaitingEnum)[keyof typeof DashboardWaitingEnum];
