import { AccountService } from '@/services/accountService';
import { AuthService } from '@/services/authService';
import { NotificationService } from '@/services/notificationService';
import { CampaignService } from '@/services/campaignService';
import { FactionService } from '@/services/factionService';
import { WorldService } from '@/services/worldService';
import { ClassService } from '@/services/classService';
import { RaceService } from '@/services/raceService';
import { NpcService } from '@/services/npcService';
import { ItemService } from '@/services/itemService';
import { SpellService } from '@/services/spellService';
import { QuestService } from '@/services/questService';
import { GenerationTrackerService } from '@/services/generationTrackerService';
import { CharacterService } from '@/services/character.service';
import { GameStateService } from '@/services/gameState.service';
import { SceneService } from '@/services/scene.service';
import { MonsterService } from '@/services/monster.service';
import { EquipmentService } from '@/services/equipment.service';
import { SpellbookService } from '@/services/spellbook.service';
import { CharacterStateService } from '@/services/characterState.service';
import { ConversationService } from '@/services/conversation.service';
import { ChapterService } from '@/services/chapter.service';
import { LoreService } from '@/services/lore.service';
import { ItemGrantService } from '@/services/itemGrant.service';
import { PlayerActionService } from '@/services/playerAction.service';
import { SkillCheckService } from '@/services/skillCheck.service';
import { CombatService } from '@/services/combat.service';
import { MapDrawTrackerService } from '@/services/mapDrawTracker.service';
import { BlueprintService } from '@/services/blueprint.service';
import { BlueprintClassService } from '@/services/blueprintClass.service';
import { BlueprintEntryService } from '@/services/blueprintEntry.service';
import {
  factionMapper,
  itemMapper,
  monsterMapper,
  npcMapper,
  raceMapper,
  spellMapper,
} from '@/services/blueprintEntry.mappers';
import { BlueprintPlaceService } from '@/services/blueprintPlace.service';

import {
  bcryptHashProvider,
  jwtProvider,
  validatorProvider,
  eventPublisherProvider,
  emailProvider,
  aiProvider,
  cryptProvider,
} from '@/provider';

import {
  accountRepository,
  otpAuthRepository,
  refreshTokenRepository,
  campaignRepository,
  campaignGameStateRepository,
  worldRepository,
  mapRepository,
  areaRepository,
  poiRepository,
  loreRepository,
  poiNpcRepository,
  factionRepository,
  classRepository,
  classResourceRepository,
  classSpellRepository,
  raceRepository,
  npcRepository,
  npcCombatProfileRepository,
  itemRepository,
  spellRepository,
  questRepository,
  characterRepository,
  characterFeatTraitRepository,
  characterResourceRepository,
  characterSpellcastingRepository,
  characterSpellRepository,
  monsterRepository,
  monsterInstanceRepository,
  poiMonsterInstanceRepository,
  poiItemRepository,
  inventoryRepository,
  characterStatModifierRepository,
  characterEffectModifierRepository,
  characterConditionRepository,
  conversationRepository,
  chapterRepository,
  itemGrantRepository,
  playerActionRepository,
  skillCheckRepository,
  combatRepository,
  blueprintRepository,
  blueprintWorldRepository,
  blueprintAreaRepository,
  blueprintAreaFactionRepository,
  blueprintPoiRepository,
  blueprintClassRepository,
  blueprintClassResourceRepository,
  blueprintClassSpellRepository,
  blueprintFactionRepository,
  blueprintRaceRepository,
  blueprintSpellRepository,
  blueprintItemRepository,
  blueprintMonsterRepository,
  blueprintNpcRepository,
} from '@/repositories';

export const accountService = new AccountService(accountRepository, bcryptHashProvider, validatorProvider);
export const authService = new AuthService(otpAuthRepository, refreshTokenRepository, jwtProvider, eventPublisherProvider);
export const notificationService = new NotificationService(emailProvider, eventPublisherProvider);

export const campaignService = new CampaignService(campaignRepository, campaignGameStateRepository, cryptProvider);
export const factionService = new FactionService(factionRepository, aiProvider);
export const worldService = new WorldService(
  worldRepository,
  mapRepository,
  areaRepository,
  poiRepository,
  loreRepository,
  poiNpcRepository,
  aiProvider
);
export const classService = new ClassService(classRepository, classResourceRepository, classSpellRepository, aiProvider);
export const raceService = new RaceService(raceRepository, aiProvider);
export const npcService = new NpcService(npcRepository, npcCombatProfileRepository, aiProvider);
export const itemService = new ItemService(itemRepository, aiProvider);
export const spellService = new SpellService(spellRepository, aiProvider);
export const questService = new QuestService(questRepository);
export const generationTrackerService = new GenerationTrackerService();
export const characterService = new CharacterService(
  characterRepository,
  characterFeatTraitRepository,
  characterResourceRepository,
  characterSpellcastingRepository,
  characterSpellRepository,
  aiProvider
);

export const gameStateService = new GameStateService(campaignGameStateRepository);
export const sceneService = new SceneService(
  worldRepository,
  mapRepository,
  areaRepository,
  poiRepository,
  poiNpcRepository,
  poiItemRepository,
  poiMonsterInstanceRepository
);
export const monsterService = new MonsterService(monsterRepository, monsterInstanceRepository);
export const characterStateService = new CharacterStateService(
  characterRepository,
  characterFeatTraitRepository,
  characterResourceRepository,
  characterStatModifierRepository,
  characterEffectModifierRepository,
  characterConditionRepository,
  inventoryRepository,
  classRepository
);
export const equipmentService = new EquipmentService(inventoryRepository, characterStatModifierRepository);
export const spellbookService = new SpellbookService(characterSpellcastingRepository, characterSpellRepository);
export const conversationService = new ConversationService(conversationRepository);
export const chapterService = new ChapterService(chapterRepository, aiProvider);
export const loreService = new LoreService(loreRepository, aiProvider);
export const itemGrantService = new ItemGrantService(itemGrantRepository);
export const playerActionService = new PlayerActionService(playerActionRepository);
export const skillCheckService = new SkillCheckService(skillCheckRepository);
export const combatService = new CombatService(combatRepository);

export const mapDrawTrackerService = new MapDrawTrackerService();

// Workshop blueprints
export const blueprintService = new BlueprintService(blueprintRepository, blueprintWorldRepository);
export const blueprintPlaceService = new BlueprintPlaceService(
  blueprintAreaRepository,
  blueprintAreaFactionRepository,
  blueprintPoiRepository
);
export const blueprintClassService = new BlueprintClassService(
  blueprintClassRepository,
  blueprintClassResourceRepository,
  blueprintClassSpellRepository
);
export const blueprintFactionService = new BlueprintEntryService(blueprintFactionRepository, factionMapper);
export const blueprintRaceService = new BlueprintEntryService(blueprintRaceRepository, raceMapper);
export const blueprintSpellService = new BlueprintEntryService(blueprintSpellRepository, spellMapper);
export const blueprintItemService = new BlueprintEntryService(blueprintItemRepository, itemMapper);
export const blueprintMonsterService = new BlueprintEntryService(blueprintMonsterRepository, monsterMapper);
export const blueprintNpcService = new BlueprintEntryService(blueprintNpcRepository, npcMapper);

export { LoggerService, ILoggerService } from '@/services/loggerService';

