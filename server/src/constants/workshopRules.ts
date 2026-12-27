// ==========================================
// Fixed values and limits of the Workshop forms.
// Values are stored exactly as written and never translated.
// ==========================================

export const ITEM_TYPES = ['gear', 'weapon', 'armor'] as const;

export const ITEM_RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary', 'artifact'] as const;

export const ITEM_CATEGORIES: Record<(typeof ITEM_TYPES)[number], readonly string[]> = {
  weapon: ['simple_melee_weapons', 'martial_melee_weapons', 'simple_ranged_weapons', 'martial_ranged_weapons'],
  armor: ['light_armor', 'medium_armor', 'heavy_armor'],
  gear: [
    'ammunition', 'consumable', 'adventuring_gear', 'arcane_foci', 'artisan_tools', 'druidic_foci', 'equipment_packs',
    'gaming_sets', 'holy_symbols', 'shield', 'kits', 'mounts_and_vehicles', 'musical_instruments', 'other_tools',
    'potion', 'ring', 'rod', 'scroll', 'staff', 'standard_gear', 'wand', 'wondrous_items', 'container', 'jewelry',
    'food', 'clothing', 'accessory', 'map', 'miscellaneous',
  ],
};

export const GEAR_EQUIP_SLOTS = [
  'hand', 'left_hand', 'right_hand', 'two_handed', 'head', 'neck', 'back', 'legs', 'belt', 'ring', 'feet', 'gloves',
  'ammunition',
] as const;

export const SPELL_SCHOOL_VALUES = [
  'abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation',
] as const;

export const POI_TYPES = [
  'tavern', 'inn', 'shop', 'market', 'temple', 'guild', 'dungeon', 'ruins', 'landmark', 'wilderness', 'cave', 'keep',
  'library', 'blacksmith', 'harbor', 'arena', 'prison', 'manor', 'other',
] as const;

export const HIT_DICE = [6, 8, 10, 12] as const;

export const PREPARED_LEVEL_BONUSES = [0, 50, 100] as const;

export const SAVE_SUCCESS_PERCENTS = [0, 50] as const;

export const MAX_CLASS_LEVEL = 20;

/** A known or pact magic caster needs at least this many spells at level 1 */
export const MIN_STARTING_SPELLS_KNOWN = 2;

export const MAX_CHALLENGE_RATING = 30;

export const MAX_ARMOR_CLASS = 30;

/** Descriptions and other prose. At least what the AI may write, so generated content can be saved again. */
export const MAX_PROSE_LENGTH = 5000;

export const MAX_LAYOUT_PROMPT_LENGTH = 1000;

/** Column limits: items.cost is DECIMAL(10,2), items.weight DECIMAL(6,2) */
export const MAX_ITEM_COST = 99_999_999;
export const MAX_ITEM_WEIGHT = 9999;

/** areas.path is VARCHAR(500) */
export const MAX_AREA_PATH_LENGTH = 500;
