import { AccountRepository } from '@/repositories/account.repository';
import { OtpAuthRepository } from '@/repositories/otpAuth.repository';
import { RefreshTokenRepository } from '@/repositories/refreshToken.repository';
import { CampaignRepository } from '@/repositories/campaign.repository';
import { CampaignGameStateRepository } from '@/repositories/campaignGameState.repository';
import { WorldRepository } from '@/repositories/world.repository';
import { MapRepository } from '@/repositories/map.repository';
import { AreaRepository } from '@/repositories/area.repository';
import { POIRepository } from '@/repositories/poi.repository';
import { LoreRepository } from '@/repositories/lore.repository';
import { POINPCRepository } from '@/repositories/poiNpc.repository';
import { FactionRepository } from '@/repositories/faction.repository';
import { ClassRepository } from '@/repositories/class.repository';
import { ClassResourceRepository } from '@/repositories/classResource.repository';
import { ClassSpellRepository } from '@/repositories/classSpell.repository';
import { RaceRepository } from '@/repositories/race.repository';
import { NpcRepository } from '@/repositories/npc.repository';
import { NpcCombatProfileRepository } from '@/repositories/npcCombatProfile.repository';
import { ItemRepository } from '@/repositories/item.repository';
import { SpellRepository } from '@/repositories/spell.repository';
import { QuestRepository } from '@/repositories/quest.repository';
import { CharacterRepository } from '@/repositories/character.repository';
import { CharacterFeatTraitRepository } from '@/repositories/characterFeatTrait.repository';
import { CharacterResourceRepository } from '@/repositories/characterResource.repository';
import { CharacterSpellcastingRepository } from '@/repositories/characterSpellcasting.repository';
import { CharacterSpellRepository } from '@/repositories/characterSpell.repository';
import { MonsterRepository } from '@/repositories/monster.repository';
import { MonsterInstanceRepository } from '@/repositories/monsterInstance.repository';
import { POIMonsterInstanceRepository } from '@/repositories/poiMonsterInstance.repository';
import { POIItemRepository } from '@/repositories/poiItem.repository';
import { InventoryRepository } from '@/repositories/inventory.repository';
import { CharacterStatModifierRepository } from '@/repositories/characterStatModifier.repository';
import { CharacterEffectModifierRepository } from '@/repositories/characterEffectModifier.repository';
import { CharacterConditionRepository } from '@/repositories/characterCondition.repository';
import { ConversationRepository } from '@/repositories/conversation.repository';
import { ChapterRepository } from '@/repositories/chapter.repository';
import { ItemGrantRepository } from '@/repositories/itemGrant.repository';
import { PlayerActionRepository } from '@/repositories/playerAction.repository';
import { SkillCheckRepository } from '@/repositories/skillCheck.repository';
import { DashboardRepository } from '@/repositories/dashboard.repository';
import { CombatRepository } from '@/repositories/combat.repository';
import { BlueprintRepository } from '@/repositories/blueprint.repository';
import { BlueprintPoiRepository } from '@/repositories/blueprintPoi.repository';
import { ContentRowRepository } from '@/repositories/contentRow.repository';
import { ContentChildRepository } from '@/repositories/contentChild.repository';
import {
  Area,
  Class as ClassModel,
  ClassResource,
  ClassSpell,
  Faction,
  Item,
  Map as CampaignMap,
  Monster,
  NPC,
  NPCCombatProfile,
  POI,
  POINPC,
  Race,
  Spell,
  World,
  BlueprintArea,
  BlueprintAreaFaction,
  BlueprintClass,
  BlueprintClassResource,
  BlueprintClassSpell,
  BlueprintFaction,
  BlueprintItem,
  BlueprintMonster,
  BlueprintNpc,
  BlueprintPoi,
  BlueprintRace,
  BlueprintSpell,
  BlueprintWorld,
} from '@/models';
import type {
  BlueprintAreaFactionRecord,
  BlueprintAreaRecord,
  BlueprintClassRecord,
  BlueprintClassResourceRecord,
  BlueprintClassSpellRecord,
  BlueprintFactionRecord,
  BlueprintItemRecord,
  BlueprintMonsterRecord,
  BlueprintNpcRecord,
  BlueprintRaceRecord,
  BlueprintSpellRecord,
  BlueprintWorldRecord,
  CampaignAreaRecord,
  CampaignItemRecord,
  CampaignMapRecord,
  CampaignNpcPlaceRecord,
  CampaignNpcProfileRecord,
  CampaignNpcRecord,
  CampaignPoiRecord,
  CampaignWorldRecord,
} from '@/interfaces/IWorkshop';

export const accountRepository = new AccountRepository();
export const otpAuthRepository = new OtpAuthRepository();
export const refreshTokenRepository = new RefreshTokenRepository();
export const campaignRepository = new CampaignRepository();
export const campaignGameStateRepository = new CampaignGameStateRepository();
export const worldRepository = new WorldRepository();
export const mapRepository = new MapRepository();
export const areaRepository = new AreaRepository();
export const poiRepository = new POIRepository();
export const loreRepository = new LoreRepository();
export const poiNpcRepository = new POINPCRepository();
export const factionRepository = new FactionRepository();
export const classRepository = new ClassRepository();
export const classResourceRepository = new ClassResourceRepository();
export const classSpellRepository = new ClassSpellRepository();
export const raceRepository = new RaceRepository();
export const npcRepository = new NpcRepository();
export const npcCombatProfileRepository = new NpcCombatProfileRepository();
export const itemRepository = new ItemRepository();
export const spellRepository = new SpellRepository();
export const questRepository = new QuestRepository();
export const characterRepository = new CharacterRepository();
export const characterFeatTraitRepository = new CharacterFeatTraitRepository();
export const characterResourceRepository = new CharacterResourceRepository();
export const characterSpellcastingRepository = new CharacterSpellcastingRepository();
export const characterSpellRepository = new CharacterSpellRepository();
export const monsterRepository = new MonsterRepository();
export const monsterInstanceRepository = new MonsterInstanceRepository();
export const poiMonsterInstanceRepository = new POIMonsterInstanceRepository();
export const poiItemRepository = new POIItemRepository();
export const inventoryRepository = new InventoryRepository();
export const characterStatModifierRepository = new CharacterStatModifierRepository();
export const characterEffectModifierRepository = new CharacterEffectModifierRepository();
export const characterConditionRepository = new CharacterConditionRepository();
export const conversationRepository = new ConversationRepository();
export const chapterRepository = new ChapterRepository();
export const itemGrantRepository = new ItemGrantRepository();
export const playerActionRepository = new PlayerActionRepository();
export const skillCheckRepository = new SkillCheckRepository();
export const combatRepository = new CombatRepository();
export const dashboardRepository = new DashboardRepository();

// Workshop blueprints
export const blueprintRepository = new BlueprintRepository();
export const blueprintPoiRepository = new BlueprintPoiRepository();
export const blueprintWorldRepository = new ContentRowRepository<BlueprintWorld, BlueprintWorldRecord>(BlueprintWorld, 'blueprint_id');
export const blueprintFactionRepository = new ContentRowRepository<BlueprintFaction, BlueprintFactionRecord>(BlueprintFaction, 'blueprint_id');
export const blueprintRaceRepository = new ContentRowRepository<BlueprintRace, BlueprintRaceRecord>(BlueprintRace, 'blueprint_id');
export const blueprintSpellRepository = new ContentRowRepository<BlueprintSpell, BlueprintSpellRecord>(BlueprintSpell, 'blueprint_id');
export const blueprintItemRepository = new ContentRowRepository<BlueprintItem, BlueprintItemRecord>(BlueprintItem, 'blueprint_id');
export const blueprintMonsterRepository = new ContentRowRepository<BlueprintMonster, BlueprintMonsterRecord>(BlueprintMonster, 'blueprint_id');
export const blueprintNpcRepository = new ContentRowRepository<BlueprintNpc, BlueprintNpcRecord>(BlueprintNpc, 'blueprint_id', {
  include: [
    { model: BlueprintRace, as: 'race', attributes: ['id', 'name'] },
    { model: BlueprintPoi, as: 'poi', attributes: ['id', 'name'] },
  ],
});
export const blueprintClassRepository = new ContentRowRepository<BlueprintClass, BlueprintClassRecord>(BlueprintClass, 'blueprint_id', {
  include: [{ model: BlueprintClassResource, as: 'resources' }],
  order: [['id', 'ASC'], [{ model: BlueprintClassResource, as: 'resources' }, 'id', 'ASC']],
});
export const blueprintAreaRepository = new ContentRowRepository<BlueprintArea, BlueprintAreaRecord>(BlueprintArea, 'blueprint_id', {
  include: [
    { model: BlueprintPoi, as: 'pois' },
    { model: BlueprintAreaFaction, as: 'factionLinks', include: [{ model: BlueprintFaction, as: 'faction' }] },
  ],
  order: [
    ['depth', 'ASC'],
    ['id', 'ASC'],
    [{ model: BlueprintPoi, as: 'pois' }, 'id', 'ASC'],
    [{ model: BlueprintAreaFaction, as: 'factionLinks' }, 'id', 'ASC'],
  ],
});
export const blueprintClassResourceRepository = new ContentChildRepository<BlueprintClassResource, BlueprintClassResourceRecord>(
  BlueprintClassResource,
  'class_id'
);
export const blueprintClassSpellRepository = new ContentChildRepository<BlueprintClassSpell, BlueprintClassSpellRecord>(
  BlueprintClassSpell,
  'class_id'
);
export const blueprintAreaFactionRepository = new ContentChildRepository<BlueprintAreaFaction, BlueprintAreaFactionRecord>(
  BlueprintAreaFaction,
  'area_id'
);

// Campaign content, edited with the same rules until the adventure starts
export const campaignWorldRows = new ContentRowRepository<World, CampaignWorldRecord>(World, 'campaign_id');
export const campaignMapRows = new ContentRowRepository<CampaignMap, CampaignMapRecord>(CampaignMap, 'world_id');
export const campaignAreaRows = new ContentRowRepository<Area, CampaignAreaRecord>(Area, 'map_id', {
  include: [{ model: POI, as: 'pois' }],
  order: [
    ['depth', 'ASC'],
    ['id', 'ASC'],
    [{ model: POI, as: 'pois' }, 'id', 'ASC'],
  ],
});
export const campaignPoiRows = new ContentRowRepository<POI, CampaignPoiRecord>(POI, 'area_id');
export const campaignFactionRows = new ContentRowRepository<Faction, BlueprintFactionRecord>(Faction, 'campaign_id');
export const campaignRaceRows = new ContentRowRepository<Race, BlueprintRaceRecord>(Race, 'campaign_id');
export const campaignSpellRows = new ContentRowRepository<Spell, BlueprintSpellRecord>(Spell, 'campaign_id');
export const campaignItemRows = new ContentRowRepository<Item, CampaignItemRecord>(Item, 'campaign_id');
export const campaignMonsterRows = new ContentRowRepository<Monster, BlueprintMonsterRecord>(Monster, 'campaign_id');
export const campaignNpcRows = new ContentRowRepository<NPC, CampaignNpcRecord>(NPC, 'campaign_id', {
  include: [
    { model: Race, as: 'race', attributes: ['id', 'name'] },
    { model: NPCCombatProfile, as: 'combatProfile' },
    { model: POINPC, as: 'poiNpcs', include: [{ model: POI, as: 'poi', attributes: ['id', 'name'] }] },
  ],
});
export const campaignNpcProfileRows = new ContentRowRepository<NPCCombatProfile, CampaignNpcProfileRecord>(NPCCombatProfile, 'npc_id');
export const campaignNpcPlaceRows = new ContentRowRepository<POINPC, CampaignNpcPlaceRecord>(POINPC, 'npc_id');
export const campaignClassRows = new ContentRowRepository<ClassModel, BlueprintClassRecord>(ClassModel, 'campaign_id', {
  include: [{ model: ClassResource, as: 'resources' }],
  order: [['id', 'ASC'], [{ model: ClassResource, as: 'resources' }, 'id', 'ASC']],
});
export const campaignClassResourceRows = new ContentChildRepository<ClassResource, BlueprintClassResourceRecord>(ClassResource, 'class_id');
export const campaignClassSpellRows = new ContentChildRepository<ClassSpell, BlueprintClassSpellRecord>(ClassSpell, 'class_id');
