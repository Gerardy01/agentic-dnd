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

export { LoggerService, ILoggerService } from '@/services/loggerService';

