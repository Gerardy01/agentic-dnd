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
