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
import { CombatRepository } from '@/repositories/combat.repository';
import { BlueprintRepository } from '@/repositories/blueprint.repository';
import { BlueprintPoiRepository } from '@/repositories/blueprintPoi.repository';
import { BlueprintRowRepository } from '@/repositories/blueprintRow.repository';
import { BlueprintChildRepository } from '@/repositories/blueprintChild.repository';
import {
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

// Workshop blueprints
export const blueprintRepository = new BlueprintRepository();
export const blueprintPoiRepository = new BlueprintPoiRepository();
export const blueprintWorldRepository = new BlueprintRowRepository<BlueprintWorld, BlueprintWorldRecord>(BlueprintWorld);
export const blueprintFactionRepository = new BlueprintRowRepository<BlueprintFaction, BlueprintFactionRecord>(BlueprintFaction);
export const blueprintRaceRepository = new BlueprintRowRepository<BlueprintRace, BlueprintRaceRecord>(BlueprintRace);
export const blueprintSpellRepository = new BlueprintRowRepository<BlueprintSpell, BlueprintSpellRecord>(BlueprintSpell);
export const blueprintItemRepository = new BlueprintRowRepository<BlueprintItem, BlueprintItemRecord>(BlueprintItem);
export const blueprintMonsterRepository = new BlueprintRowRepository<BlueprintMonster, BlueprintMonsterRecord>(BlueprintMonster);
export const blueprintNpcRepository = new BlueprintRowRepository<BlueprintNpc, BlueprintNpcRecord>(BlueprintNpc, {
  include: [
    { model: BlueprintRace, as: 'race', attributes: ['id', 'name'] },
    { model: BlueprintPoi, as: 'poi', attributes: ['id', 'name'] },
  ],
});
export const blueprintClassRepository = new BlueprintRowRepository<BlueprintClass, BlueprintClassRecord>(BlueprintClass, {
  include: [{ model: BlueprintClassResource, as: 'resources' }],
  order: [['id', 'ASC'], [{ model: BlueprintClassResource, as: 'resources' }, 'id', 'ASC']],
});
export const blueprintAreaRepository = new BlueprintRowRepository<BlueprintArea, BlueprintAreaRecord>(BlueprintArea, {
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
export const blueprintClassResourceRepository = new BlueprintChildRepository<BlueprintClassResource, BlueprintClassResourceRecord>(
  BlueprintClassResource,
  'class_id'
);
export const blueprintClassSpellRepository = new BlueprintChildRepository<BlueprintClassSpell, BlueprintClassSpellRecord>(
  BlueprintClassSpell,
  'class_id'
);
export const blueprintAreaFactionRepository = new BlueprintChildRepository<BlueprintAreaFaction, BlueprintAreaFactionRecord>(
  BlueprintAreaFaction,
  'area_id'
);
