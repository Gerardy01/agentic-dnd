/** The Workshop editor tab a readiness issue belongs to */
export enum WorkshopModuleEnum {
  WORLD = 'world',
  FACTIONS = 'factions',
  RACES = 'races',
  CLASSES = 'classes',
  ITEMS = 'items',
  NPCS = 'npcs',
}

export enum ReadinessCodeEnum {
  WORLD_MISSING = 'WORLD_MISSING',
  AREA_MISSING = 'AREA_MISSING',
  POI_WITH_MAP_MISSING = 'POI_WITH_MAP_MISSING',
  RACE_MISSING = 'RACE_MISSING',
  CLASS_MISSING = 'CLASS_MISSING',
  FACTIONS_EMPTY = 'FACTIONS_EMPTY',
  NPCS_EMPTY = 'NPCS_EMPTY',
  ITEMS_EMPTY = 'ITEMS_EMPTY',
  POI_WITHOUT_MAP = 'POI_WITHOUT_MAP',
  NOT_ON_WORLD_MAP = 'NOT_ON_WORLD_MAP',
  CASTER_WITHOUT_SPELLS = 'CASTER_WITHOUT_SPELLS',
}

export enum MapDrawStepEnum {
  LAYOUT = 'layout',
  TILES = 'tiles',
}

/** What an emailed code may be used for */
export enum OtpPurposeEnum {
  LOGIN = 'login',
  EMAIL_CHANGE = 'email_change',
}

export enum EventTypeEnum {
  OTP_GENERATED = 'otpGenerated',
}

export enum CampaignModeEnum {
  NARRATIVE = 'narrative',
  COMBAT = 'combat',
}

export enum GenerationTypeEnum {
  CREATE = 'create',
  CONTINUE = 'continue',
}

export enum CharacterSourceEnum {
  RACE = 'race',
  CLASS = 'class',
}

export enum SpellPreparationTypeEnum {
  PREPARED = 'prepared',
  KNOWN = 'known',
  PACT_MAGIC = 'pact_magic',
}

export enum PoiTileKindEnum {
  FLOOR = 'floor',
  WALL = 'wall',
  LIQUID = 'liquid',
  VEGETATION = 'vegetation',
  OBJECT = 'object',
  DOOR = 'door',
}

export enum PoiFloorPatternEnum {
  PLAIN = 'plain',
  FLAGSTONE = 'flagstone',
  PLANK = 'plank',
  COBBLE = 'cobble',
  PLATE = 'plate',
  GRATE = 'grate',
  DIRT = 'dirt',
  SAND = 'sand',
}

export enum PoiWallPatternEnum {
  STONE = 'stone',
  BRICK = 'brick',
  ROCK = 'rock',
  WOOD = 'wood',
  RIVET = 'rivet',
  PLAIN = 'plain',
}

// ==========================================
// Play (agentic game loop)
// ==========================================

/** What a campaign waits for from its player, shown on the home page */
export enum DashboardWaitingEnum {
  CHECK = 'check',
  COMBAT = 'combat',
}

export enum GameStatusEnum {
  NOT_STARTED = 'not_started',
  STARTING = 'starting',
  ACTIVE = 'active',
  START_FAILED = 'start_failed',
}

export enum AgentScopeEnum {
  OPENING = 'opening',
  TURN = 'turn',
}

export enum ConversationRoleEnum {
  USER = 'user',
  ASSISTANT = 'assistant',
}

export enum StatKeyEnum {
  STR = 'str',
  DEX = 'dex',
  CON = 'con',
  INT = 'int',
  WIS = 'wis',
  CHA = 'cha',
  AC = 'ac',
  MAX_HP = 'max_hp',
  SPEED = 'speed',
}

export enum StatModifierTypeEnum {
  FLAT = 'flat',
  OVERRIDE = 'override',
}

export enum ModifierSourceEnum {
  EQUIPMENT = 'equipment',
  EFFECT = 'effect',
}

export enum EffectModifierTypeEnum {
  IMMUNITIES = 'immunities',
  RESISTANCES = 'resistances',
  VULNERABILITIES = 'vulnerabilities',
  CONDITION_IMMUNITIES = 'condition_immunities',
}

export enum ConditionEnum {
  BLINDED = 'blinded',
  CHARMED = 'charmed',
  DEAFENED = 'deafened',
  EXHAUSTION = 'exhaustion',
  FRIGHTENED = 'frightened',
  GRAPPLED = 'grappled',
  INCAPACITATED = 'incapacitated',
  INVISIBLE = 'invisible',
  PARALYZED = 'paralyzed',
  PETRIFIED = 'petrified',
  POISONED = 'poisoned',
  PRONE = 'prone',
  RESTRAINED = 'restrained',
  STUNNED = 'stunned',
  UNCONSCIOUS = 'unconscious',
  CUSTOM = 'custom',
}

export enum ItemSourceEnum {
  STARTING = 'starting',
  LOOT = 'loot',
  PURCHASE = 'purchase',
  QUEST_REWARD = 'quest_reward',
  CRAFTED = 'crafted',
  GIFT = 'gift',
}

export enum ItemGrantStatusEnum {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
}

export enum QuestStatusEnum {
  OPEN = 'open',
  OFFERED = 'offered',
  IN_PROGRESS = 'in_progress',
  COMPLETE = 'complete',
  FAILED = 'failed',
  DECLINED = 'declined',
}

export enum PlayerActionTypeEnum {
  ACCEPT_ITEMS = 'accept_items',
  DECLINE_ITEMS = 'decline_items',
  ACCEPT_QUEST = 'accept_quest',
  DECLINE_QUEST = 'decline_quest',
  EQUIP_ITEM = 'equip_item',
  UNEQUIP_ITEM = 'unequip_item',
  PREPARE_SPELL = 'prepare_spell',
  UNPREPARE_SPELL = 'unprepare_spell',
  SHORT_REST = 'short_rest',
  LONG_REST = 'long_rest',
}

/** What using something costs on a combat turn */
export enum ActionCostEnum {
  ACTION = 'action',
  BONUS_ACTION = 'bonus_action',
  REACTION = 'reaction',
  FREE = 'free',
}

/** A spell's casting time; `longer` cannot be cast in combat */
export enum CastingTimeEnum {
  ACTION = 'action',
  BONUS_ACTION = 'bonus_action',
  REACTION = 'reaction',
  LONGER = 'longer',
}

export enum SpellTargetEnum {
  SELF = 'self',
  CREATURE = 'creature',
  AREA = 'area',
}

/** When a class feature is used; passive features never show as actions */
export enum FeatureActivationEnum {
  PASSIVE = 'passive',
  ACTION = 'action',
  BONUS_ACTION = 'bonus_action',
  REACTION = 'reaction',
  FREE = 'free',
}

/** How a creature action resolves */
export enum CreatureActionKindEnum {
  ATTACK = 'attack',
  SAVE = 'save',
  HEAL = 'heal',
  MULTIATTACK = 'multiattack',
  EFFECT = 'effect',
}

/** A creature action's cost; passive traits are listed but never taken */
export enum CreatureActionCostEnum {
  ACTION = 'action',
  BONUS_ACTION = 'bonus_action',
  REACTION = 'reaction',
  PASSIVE = 'passive',
}

export enum CombatStatusEnum {
  ACTIVE = 'active',
  ENDED = 'ended',
}

export enum CombatOutcomeEnum {
  VICTORY = 'victory',
  DEFEAT = 'defeat',
  FLED = 'fled',
}

export enum CombatStarterEnum {
  PLAYER = 'player',
  DM = 'dm',
}

export enum CombatantKindEnum {
  PLAYER = 'player',
  NPC = 'npc',
  MONSTER = 'monster',
}

export enum CombatSideEnum {
  PLAYER = 'player',
  ENEMY = 'enemy',
}

export enum CombatantStatusEnum {
  ACTIVE = 'active',
  DOWN = 'down',
  FLED = 'fled',
}

export enum CombatActionSourceEnum {
  WEAPON = 'weapon',
  SPELL = 'spell',
  FEATURE = 'feature',
  STANDARD = 'standard',
}

/** How a combat action is settled */
export enum CombatResolutionEnum {
  ATTACK = 'attack',
  SAVE = 'save',
  HEAL = 'heal',
  EFFECT = 'effect',
  DASH = 'dash',
  DODGE = 'dodge',
  DISENGAGE = 'disengage',
}

/** What a combat log line did to a creature, shown above its token */
export enum CombatEffectKindEnum {
  DAMAGE = 'damage',
  CRITICAL = 'critical',
  MISS = 'miss',
  HEAL = 'heal',
  SAVED = 'saved',
  RESISTED = 'resisted',
  DOWN = 'down',
  DODGE = 'dodge',
  DASH = 'dash',
  DISENGAGE = 'disengage',
  FLED = 'fled',
  SURPRISED = 'surprised',
  EFFECT = 'effect',
}

export enum RestTypeEnum {
  SHORT = 'short',
  LONG = 'long',
}

/** `item.equip_slot`: where an item can go, as the item generator writes it */
export enum ItemEquipSlotEnum {
  ARMOR = 'armor',
  HAND = 'hand',
  LEFT_HAND = 'left_hand',
  RIGHT_HAND = 'right_hand',
  TWO_HANDED = 'two_handed',
  HEAD = 'head',
  NECK = 'neck',
  BACK = 'back',
  LEGS = 'legs',
  BELT = 'belt',
  RING = 'ring',
  FEET = 'feet',
  GLOVES = 'gloves',
  AMMUNITION = 'ammunition',
}

/** `inventory.equipped_slot`: where an equipped item is worn. The item slots, with `hand` resolved to a side */
export enum EquipmentSlotEnum {
  ARMOR = 'armor',
  RIGHT_HAND = 'right_hand',
  LEFT_HAND = 'left_hand',
  TWO_HANDED = 'two_handed',
  HEAD = 'head',
  NECK = 'neck',
  BACK = 'back',
  LEGS = 'legs',
  BELT = 'belt',
  RING = 'ring',
  FEET = 'feet',
  GLOVES = 'gloves',
  AMMUNITION = 'ammunition',
}

export enum NpcStatusEnum {
  ALIVE = 'alive',
  UNCONSCIOUS = 'unconscious',
  DEAD = 'dead',
  MISSING = 'missing',
}

export enum MonsterStatusEnum {
  ALIVE = 'alive',
  UNCONSCIOUS = 'unconscious',
  DEAD = 'dead',
  FLED = 'fled',
}

export enum SceneTokenTypeEnum {
  PLAYER = 'player',
  NPC = 'npc',
  MONSTER = 'monster',
  ITEM = 'item',
}

export enum TurnEventTypeEnum {
  MOVED = 'moved',
  NPC_MET = 'npc_met',
  ITEM_GRANT = 'item_grant',
  ITEMS_RECEIVED = 'items_received',
  ITEMS_REMOVED = 'items_removed',
  BALANCE_CHANGED = 'balance_changed',
  QUEST_OFFER = 'quest_offer',
  QUEST_UPDATED = 'quest_updated',
  MODIFIER_ADDED = 'modifier_added',
  MODIFIER_REMOVED = 'modifier_removed',
  CONDITION_ADDED = 'condition_added',
  CONDITION_REMOVED = 'condition_removed',
  HP_CHANGED = 'hp_changed',
  RESOURCE_CHANGED = 'resource_changed',
  SPELL_SLOT_USED = 'spell_slot_used',
  SPELL_SLOTS_RESTORED = 'spell_slots_restored',
  TIME_CHANGED = 'time_changed',
  CHECK_REQUESTED = 'check_requested',
  COMBAT_STARTED = 'combat_started',
  CHAPTER_ENDED = 'chapter_ended',
  PLACE_ADDED = 'place_added',
}

export enum CheckKindEnum {
  SKILL = 'skill',
  ABILITY = 'ability',
  SAVE = 'save',
}

export enum RollModeEnum {
  NORMAL = 'normal',
  ADVANTAGE = 'advantage',
  DISADVANTAGE = 'disadvantage',
}

/** Why a roll has advantage or disadvantage */
export enum RollSourceEnum {
  DM = 'dm',
  POISONED = 'poisoned',
  FRIGHTENED = 'frightened',
  EXHAUSTION = 'exhaustion',
  ARMOR = 'armor',
  RESTRAINED = 'restrained',
}

export enum CheckOutcomeEnum {
  CRITICAL_SUCCESS = 'critical_success',
  GREAT_SUCCESS = 'great_success',
  SUCCESS = 'success',
  NEAR_MISS = 'near_miss',
  FAILURE = 'failure',
  CRITICAL_FAILURE = 'critical_failure',
}

export enum NpcRelationshipLevelEnum {
  HOSTILE = 'hostile',
  UNFRIENDLY = 'unfriendly',
  NEUTRAL = 'neutral',
  FRIENDLY = 'friendly',
  ALLIED = 'allied',
}

export enum FactionReputationEnum {
  EVIL = 'evil',
  VERY_BAD = 'very bad',
  BAD = 'bad',
  LESS_BAD = 'less bad',
  NEUTRAL = 'neutral',
  TOWARDS_GOOD = 'towards good',
  GOOD = 'good',
  VERY_GOOD = 'very good',
  ANGEL = 'angel',
}

export enum LoreSourceTypeEnum {
  AREA = 'area',
  POI = 'poi',
}

export enum QuestDifficultyEnum {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard',
}
