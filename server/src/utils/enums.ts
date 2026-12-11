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
