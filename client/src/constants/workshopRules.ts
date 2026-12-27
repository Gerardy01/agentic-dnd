// Fixed values of the Workshop forms. They are stored exactly as written; labels come from en.json.
// Mirrors section 3 of WORKSHOP_FE.md.

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export const COMMON_SAVES = ['dex', 'con', 'wis'] as const;
export const STAT_MODIFIERS = [...ABILITIES, 'ac', 'max_hp', 'speed'] as const;

export const ITEM_TYPES = ['gear', 'weapon', 'armor'] as const;
export const ITEM_RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary', 'artifact'] as const;
export const ITEM_CATEGORIES = {
  weapon: ['simple_melee_weapons', 'martial_melee_weapons', 'simple_ranged_weapons', 'martial_ranged_weapons'],
  armor: ['light_armor', 'medium_armor', 'heavy_armor'],
  gear: [
    'ammunition', 'consumable', 'adventuring_gear', 'arcane_foci', 'artisan_tools', 'druidic_foci',
    'equipment_packs', 'gaming_sets', 'holy_symbols', 'shield', 'kits', 'mounts_and_vehicles',
    'musical_instruments', 'other_tools', 'potion', 'ring', 'rod', 'scroll', 'staff', 'standard_gear',
    'wand', 'wondrous_items', 'container', 'jewelry', 'food', 'clothing', 'accessory', 'map', 'miscellaneous',
  ],
} as const;
export const GEAR_EQUIP_SLOTS = [
  'hand', 'left_hand', 'right_hand', 'two_handed', 'head', 'neck', 'back', 'legs', 'belt', 'ring', 'feet',
  'gloves', 'ammunition',
] as const;

/** Combat matches weapon properties by how the text starts, so these are written exactly like this */
export const WEAPON_PROPERTIES = [
  'Ammunition', 'Finesse', 'Heavy', 'Light', 'Loading', 'Reach', 'Thrown', 'Two-Handed', 'Versatile',
] as const;
export const RANGED_PROPERTIES = ['Ammunition', 'Thrown'] as const;

export const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;
export const DAMAGE_TYPES = [
  'acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic',
  'radiant', 'slashing', 'thunder',
] as const;

export const SPELL_SCHOOLS = [
  'abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation',
] as const;
export const SPELL_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const CASTING_TIMES = ['action', 'bonus_action', 'reaction', 'longer'] as const;
export const SPELL_TARGETS = ['self', 'creature', 'area'] as const;

export const FACTION_REPUTATIONS = [
  'evil', 'very bad', 'bad', 'less bad', 'neutral', 'towards good', 'good', 'very good', 'angel',
] as const;

export const HIT_DICE = [6, 8, 10, 12] as const;
export const SPELLCASTING_TYPES = ['full', 'half', 'third', 'pact_magic'] as const;
export const PREPARATION_TYPES = ['prepared', 'known', 'pact_magic'] as const;
export const PREPARED_LEVEL_BONUSES = [0, 50, 100] as const;
export const TRAIT_TYPES = ['passive', 'active'] as const;
export const ACTIVE_ACTIVATIONS = ['action', 'bonus_action', 'reaction', 'free'] as const;
export const RECOVERY_TYPES = ['flat', 'percentage'] as const;
export const CLASS_LEVELS = Array.from({ length: 20 }, (_, index) => index + 1);
export const MIN_SPELLS_KNOWN_AT_LEVEL_ONE = 2;

export const ACTION_COSTS = ['action', 'bonus_action', 'reaction', 'passive'] as const;
export const ACTION_KINDS = ['attack', 'save', 'heal', 'multiattack', 'effect'] as const;
export const SAVE_SUCCESS_PERCENTS = [0, 50] as const;

export const POI_TYPES = [
  'tavern', 'inn', 'shop', 'market', 'temple', 'guild', 'dungeon', 'ruins', 'landmark', 'wilderness', 'cave',
  'keep', 'library', 'blacksmith', 'harbor', 'arena', 'prison', 'manor', 'other',
] as const;

export const CREATURE_SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'] as const;
export const SPEED_KINDS = ['walk', 'climb', 'swim', 'burrow', 'fly'] as const;

export const WALKABLE_TILE_KINDS: readonly string[] = ['floor', 'vegetation', 'door'];

/** Descriptions and other prose */
export const PROSE_MAX_LENGTH = 5000;

export const LAYOUT_PROMPT_MAX_LENGTH = 1000;

/** The "module" of a readiness issue, and the editor tab it opens */
export const EditorTabEnum = {
  OVERVIEW: 'overview',
  WORLD: 'world',
  FACTIONS: 'factions',
  RACES: 'races',
  SPELLS: 'spells',
  CLASSES: 'classes',
  ITEMS: 'items',
  NPCS: 'npcs',
  MONSTERS: 'monsters',
} as const;
export type EditorTab = (typeof EditorTabEnum)[keyof typeof EditorTabEnum];

export const BlueprintModuleEnum = {
  FACTION: 'faction',
  RACE: 'race',
  CLASS: 'class',
  SPELL: 'spell',
  ITEM: 'item',
  NPC: 'npc',
  MONSTER: 'monster',
} as const;
export type BlueprintModule = (typeof BlueprintModuleEnum)[keyof typeof BlueprintModuleEnum];
