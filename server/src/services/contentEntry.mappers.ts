import type { Model } from 'sequelize';

// models
import type {
  Faction,
  Item,
  Monster,
  NPC,
  NPCCombatProfile,
  POI,
  POINPC,
  Race,
  Spell,
  BlueprintFaction,
  BlueprintItem,
  BlueprintMonster,
  BlueprintNpc,
  BlueprintPoi,
  BlueprintRace,
  BlueprintSpell,
} from '@/models';

// services
import type { ContentEntryMapper } from '@/services/contentEntry.service';

// interfaces
import { FactionDataReturn } from '@/interfaces/IFaction';
import { ItemDataReturn } from '@/interfaces/IItem';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { RaceDataReturn } from '@/interfaces/IRace';
import { SpellDataReturn } from '@/interfaces/ISpell';
import {
  BlueprintFactionRecord,
  BlueprintItemRecord,
  BlueprintMonsterRecord,
  BlueprintMonsterReturn,
  BlueprintNpcData,
  BlueprintNpcRecord,
  BlueprintRaceRecord,
  BlueprintSpellRecord,
  CampaignItemRecord,
  CampaignNpcRecord,
  FactionDTO,
  ItemDTO,
  MonsterDTO,
  RaceDTO,
  SpellDTO,
} from '@/interfaces/IWorkshop';

// utils
import { NpcStatusEnum } from '@/utils/enums';
import { slugify } from '@/utils/slugify';

/** The attribute is `createdAt` on every table, although the campaign models declare it as `created_at` */
export const createdAtOf = (row: Model): Date => row.get('createdAt') as Date;

export const factionMapper: ContentEntryMapper<FactionDTO, Faction | BlueprintFaction, BlueprintFactionRecord, FactionDataReturn> = {
  label: 'Faction',
  toRecord: (data) => ({
    name: data.name,
    description: data.description,
    reputation: data.reputation,
    influence: data.influence,
  }),
  toReturn: (row, ownerId) => ({
    id: row.id,
    campaignId: ownerId,
    name: row.name,
    description: row.description,
    reputation: row.reputation,
    influence: row.influence,
    createdAt: createdAtOf(row),
  }),
};

export const raceMapper: ContentEntryMapper<RaceDTO, Race | BlueprintRace, BlueprintRaceRecord, RaceDataReturn> = {
  label: 'Race',
  toRecord: (data) => ({
    name: data.name,
    description: data.description,
    speed: data.speed,
    languages: data.languages,
    traits: data.traits,
  }),
  toReturn: (row, ownerId) => ({
    id: row.id,
    campaignId: ownerId,
    name: row.name,
    description: row.description,
    speed: row.speed,
    languages: row.languages,
    traits: row.traits,
    createdAt: createdAtOf(row),
  }),
};

export const spellMapper: ContentEntryMapper<SpellDTO, Spell | BlueprintSpell, BlueprintSpellRecord, SpellDataReturn> = {
  label: 'Spell',
  toRecord: (data) => ({
    name: data.name,
    description: data.description,
    level: data.level,
    range: data.range,
    school: data.school,
    attack_properties: data.attackProperties,
    spell_save_properties: data.spellSaveProperties,
    combat: data.combat,
  }),
  toReturn: (row, ownerId) => ({
    id: row.id,
    campaignId: ownerId,
    name: row.name,
    description: row.description,
    level: row.level,
    range: row.range,
    school: row.school,
    attackProperties: row.attack_properties,
    spellSaveProperties: row.spell_save_properties,
    combat: row.combat,
    createdAt: createdAtOf(row),
  }),
};

export const toItemColumns = (data: ItemDTO): BlueprintItemRecord => ({
  name: data.name,
  description: data.description,
  appearance: data.appearance,
  type: data.type,
  category: data.category,
  rarity: data.rarity,
  equip_slot: data.equipSlot,
  cost: data.cost,
  weight: data.weight,
  weapon_properties: data.weaponProperties,
  armor_properties: data.armorProperties,
  flat_bonus: data.flatBonus,
  override_bonus: data.overrideBonus,
});

const toItemReturn = (row: Item | BlueprintItem, ownerId: number, slug: string): ItemDataReturn => ({
  id: row.id,
  campaignId: ownerId,
  slug,
  name: row.name,
  description: row.description,
  appearance: row.appearance,
  type: row.type,
  category: row.category,
  rarity: row.rarity,
  equipSlot: row.equip_slot,
  cost: Number(row.cost),
  weight: Number(row.weight),
  weaponProperties: row.weapon_properties,
  armorProperties: row.armor_properties,
  flatBonus: row.flat_bonus,
  overrideBonus: row.override_bonus,
  createdAt: createdAtOf(row),
});

export const itemMapper: ContentEntryMapper<ItemDTO, BlueprintItem, BlueprintItemRecord, ItemDataReturn> = {
  label: 'Item',
  toRecord: toItemColumns,
  // A blueprint keeps no slug: the campaign makes its items' slugs unique when they are copied
  toReturn: (row, ownerId) => toItemReturn(row, ownerId, slugify(row.name) || 'item'),
};

/** The service replaces the slug by one that is free in the campaign */
export const campaignItemMapper: ContentEntryMapper<ItemDTO, Item, CampaignItemRecord, ItemDataReturn> = {
  label: 'Item',
  toRecord: (data) => ({ ...toItemColumns(data), slug: slugify(data.name) }),
  toReturn: (row, ownerId) => toItemReturn(row, ownerId, row.slug),
};

export const monsterMapper: ContentEntryMapper<MonsterDTO, Monster | BlueprintMonster, BlueprintMonsterRecord, BlueprintMonsterReturn> = {
  label: 'Monster',
  toRecord: (data) => ({
    name: data.name,
    description: data.description,
    appearance: data.appearance,
    alignment: data.alignment,
    size: data.size,
    type: data.type,
    min_hp: data.minHp,
    max_hp: data.maxHp,
    ac: data.ac,
    cr: data.cr,
    stat: data.stat,
    speed: data.speed,
    actions: data.actions,
  }),
  toReturn: (row, ownerId) => ({
    id: row.id,
    campaignId: ownerId,
    name: row.name,
    description: row.description,
    appearance: row.appearance,
    alignment: row.alignment,
    size: row.size,
    type: row.type,
    minHp: row.min_hp,
    maxHp: row.max_hp,
    ac: row.ac,
    cr: Number(row.cr),
    stat: row.stat,
    speed: row.speed,
    actions: row.actions,
  }),
};

/** The NPC row is read with its race and its place */
type BlueprintNpcRow = BlueprintNpc & { race?: BlueprintRace | null; poi?: BlueprintPoi | null };

export const npcMapper: ContentEntryMapper<BlueprintNpcData, BlueprintNpcRow, BlueprintNpcRecord, NpcWithDetailsReturn> = {
  label: 'NPC',
  toRecord: (data) => ({
    race_id: data.raceId,
    name: data.name,
    alignment: data.alignment,
    appearance: data.appearance,
    personality: data.personality,
    backstory: data.backstory,
    mannerism: data.mannerism,
    poi_id: data.poiId,
    position: data.position,
    combat_profile: data.combatProfile,
  }),
  toReturn: (row, ownerId) => ({
    id: row.id,
    campaignId: ownerId,
    raceId: row.race_id,
    name: row.name,
    alignment: row.alignment,
    appearance: row.appearance,
    personality: row.personality,
    backstory: row.backstory,
    mannerism: row.mannerism,
    // Nothing has happened to anyone yet
    memory: [],
    npcRelationship: [],
    playerRelationship: [],
    isCompanion: false,
    status: NpcStatusEnum.ALIVE,
    createdAt: createdAtOf(row),
    race: row.race ? { id: row.race.id, name: row.race.name } : null,
    combatProfile: row.combat_profile
      ? { ...row.combat_profile, id: row.id, npcId: row.id, hp: row.combat_profile.maxHp, createdAt: createdAtOf(row) }
      : null,
    location: row.poi ? { poiId: row.poi.id, poiName: row.poi.name, position: row.position } : null,
  }),
};

type CampaignNpcRow = NPC & {
  race?: Race | null;
  combatProfile?: NPCCombatProfile | null;
  poiNpcs?: (POINPC & { poi?: POI | null })[];
};

/** Its combat profile and its place are rows of their own, written by the service */
export const campaignNpcMapper: ContentEntryMapper<BlueprintNpcData, CampaignNpcRow, CampaignNpcRecord, NpcWithDetailsReturn> = {
  label: 'NPC',
  toRecord: (data) => ({
    race_id: data.raceId,
    name: data.name,
    alignment: data.alignment,
    appearance: data.appearance,
    personality: data.personality,
    backstory: data.backstory,
    mannerism: data.mannerism,
  }),
  toReturn: (row, ownerId) => {
    const profile = row.combatProfile;
    const place = row.poiNpcs?.[0];

    return {
      id: row.id,
      campaignId: ownerId,
      raceId: row.race_id,
      name: row.name,
      alignment: row.alignment,
      appearance: row.appearance,
      personality: row.personality,
      backstory: row.backstory,
      mannerism: row.mannerism,
      memory: row.memory,
      npcRelationship: row.npc_relationship,
      playerRelationship: row.player_relationship,
      isCompanion: row.is_companion,
      status: row.status,
      createdAt: createdAtOf(row),
      race: row.race ? { id: row.race.id, name: row.race.name } : null,
      combatProfile: profile
        ? {
            id: profile.id,
            npcId: row.id,
            ac: profile.ac,
            maxHp: profile.max_hp,
            hp: profile.hp,
            stat: profile.stat,
            speed: profile.speed,
            actions: profile.actions,
            crEquivalent: profile.cr_equivalent === null ? null : Number(profile.cr_equivalent),
            createdAt: createdAtOf(profile),
          }
        : null,
      location: place?.poi ? { poiId: place.poi.id, poiName: place.poi.name, position: place.position } : null,
    };
  },
};
