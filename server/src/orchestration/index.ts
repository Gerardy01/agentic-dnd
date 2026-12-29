import { AuthOrchestration } from '@/orchestration/authOrchestration';
import { AccountOrchestration } from '@/orchestration/accountOrchestration';
import { CampaignOrchestration } from '@/orchestration/campaignOrchestration';
import { DashboardOrchestration } from '@/orchestration/dashboardOrchestration';
import { FactionOrchestration } from '@/orchestration/factionOrchestration';
import { WorldOrchestration } from '@/orchestration/worldOrchestration';
import { ClassOrchestration } from '@/orchestration/classOrchestration';
import { RaceOrchestration } from '@/orchestration/raceOrchestration';
import { NpcOrchestration } from '@/orchestration/npcOrchestration';
import { ItemOrchestration } from '@/orchestration/itemOrchestration';
import { SpellOrchestration } from '@/orchestration/spellOrchestration';
import { CharacterOrchestration } from '@/orchestration/characterOrchestration';
import { CampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';
import { OpeningOrchestration } from '@/orchestration/openingOrchestration';
import { TurnOrchestration } from '@/orchestration/turnOrchestration';
import { PlayOrchestration } from '@/orchestration/playOrchestration';
import { QuestOrchestration } from '@/orchestration/questOrchestration';
import { CharacterPanelOrchestration } from '@/orchestration/characterPanelOrchestration';
import { CombatOrchestration } from '@/orchestration/combat/combatOrchestration';
import { BlueprintOrchestration } from '@/orchestration/workshop/blueprintOrchestration';
import { CampaignEditGuard } from '@/orchestration/content/campaignEditGuard';
import { ContentEntryServices, ContentOrchestration } from '@/orchestration/content/contentOrchestration';
import { ContentMapOrchestration } from '@/orchestration/content/contentMapOrchestration';
import { BlueprintCopyOrchestration } from '@/orchestration/workshop/blueprintCopyOrchestration';
import { AgentEngine } from '@/orchestration/agent/agentEngine';
import { createAgentTools } from '@/orchestration/agent/tools';
import { accountService, authService } from '@/services';
import {
  campaignService,
  dashboardService,
  factionService,
  worldService,
  classService,
  raceService,
  npcService,
  itemService,
  spellService,
  generationTrackerService,
  characterService,
  characterStateService,
  chapterService,
  loreService,
  conversationService,
  gameStateService,
  itemGrantService,
  monsterService,
  playerActionService,
  skillCheckService,
  combatService,
  questService,
  sceneService,
  equipmentService,
  spellbookService,
  mapDrawTrackerService,
  blueprintService,
  blueprintPlaceService,
  blueprintClassService,
  blueprintFactionService,
  blueprintRaceService,
  blueprintSpellService,
  blueprintItemService,
  blueprintMonsterService,
  blueprintNpcService,
  campaignWorldContentService,
  campaignPlaceContentService,
  campaignClassContentService,
  campaignFactionContentService,
  campaignRaceContentService,
  campaignSpellContentService,
  campaignItemContentService,
  campaignMonsterContentService,
  campaignNpcContentService,
  characterUsageService,
  campaignMapDrawTrackerService,
} from '@/services';
import { aiProvider, bcryptHashProvider, googleAuthProvider, cryptProvider } from '@/provider';

export const authOrchestration = new AuthOrchestration(
  accountService,
  authService,
  bcryptHashProvider,
  googleAuthProvider,
  cryptProvider
);

export const accountOrchestration = new AccountOrchestration(
  accountService,
  authService
);

const campaignEditGuard = new CampaignEditGuard(campaignService, gameStateService, generationTrackerService);

export const campaignOrchestration = new CampaignOrchestration(
  campaignService,
  factionService,
  worldService,
  classService,
  raceService,
  npcService,
  itemService,
  spellService,
  generationTrackerService,
  campaignEditGuard
);

export const dashboardOrchestration = new DashboardOrchestration(campaignService, worldService, dashboardService);

export const factionOrchestration = new FactionOrchestration(
  factionService,
  campaignService
);

export const worldOrchestration = new WorldOrchestration(
  worldService,
  campaignService
);

export const classOrchestration = new ClassOrchestration(
  classService,
  spellService,
  campaignService
);

export const raceOrchestration = new RaceOrchestration(
  raceService,
  campaignService
);

export const npcOrchestration = new NpcOrchestration(
  npcService,
  campaignService
);

export const itemOrchestration = new ItemOrchestration(
  itemService,
  campaignService
);

export const spellOrchestration = new SpellOrchestration(
  spellService,
  campaignService
);

export const characterOrchestration = new CharacterOrchestration(
  characterService,
  campaignService,
  classService,
  raceService,
  spellService,
  worldService
);

// ==========================================
// Play (agentic game loop)
// ==========================================

const agentEngine = new AgentEngine(aiProvider);
const agentTools = createAgentTools({
  chapterService,
  characterStateService,
  classService,
  factionService,
  gameStateService,
  itemGrantService,
  itemService,
  loreService,
  monsterService,
  npcService,
  playerActionService,
  questService,
  raceService,
  sceneService,
  spellService,
  spellbookService,
  worldService,
});

export const campaignContextOrchestration = new CampaignContextOrchestration(
  campaignService,
  characterService,
  characterStateService,
  classService,
  raceService,
  worldService,
  spellbookService
);

export const openingOrchestration = new OpeningOrchestration(
  campaignContextOrchestration,
  campaignService,
  gameStateService,
  sceneService,
  chapterService,
  conversationService,
  agentEngine,
  agentTools
);

export const combatOrchestration = new CombatOrchestration(
  campaignContextOrchestration,
  campaignService,
  combatService,
  gameStateService,
  sceneService,
  characterStateService,
  equipmentService,
  spellbookService,
  classService,
  npcService,
  monsterService,
  skillCheckService,
  aiProvider
);

export const turnOrchestration = new TurnOrchestration(
  campaignContextOrchestration,
  gameStateService,
  sceneService,
  npcService,
  conversationService,
  playerActionService,
  itemGrantService,
  questService,
  characterStateService,
  agentEngine,
  agentTools,
  aiProvider,
  skillCheckService,
  chapterService,
  combatService,
  combatOrchestration
);

export const playOrchestration = new PlayOrchestration(
  campaignContextOrchestration,
  openingOrchestration,
  gameStateService,
  sceneService,
  chapterService,
  conversationService,
  playerActionService,
  itemGrantService,
  itemService,
  npcService,
  worldService,
  characterStateService,
  raceService,
  classService,
  monsterService,
  skillCheckService
);

export const questOrchestration = new QuestOrchestration(
  campaignContextOrchestration,
  questService,
  playerActionService,
  npcService,
  sceneService
);

export const characterPanelOrchestration = new CharacterPanelOrchestration(
  campaignContextOrchestration,
  gameStateService,
  characterStateService,
  equipmentService,
  spellbookService,
  classService,
  raceService,
  playerActionService,
  skillCheckService,
  combatService
);

// ==========================================
// Workshop
// ==========================================

const blueprintEntryServices: ContentEntryServices = {
  factions: blueprintFactionService,
  races: blueprintRaceService,
  spells: blueprintSpellService,
  items: blueprintItemService,
  monsters: blueprintMonsterService,
  npcs: blueprintNpcService,
};

export const blueprintOrchestration = new BlueprintOrchestration(
  blueprintService,
  blueprintPlaceService,
  blueprintClassService,
  blueprintEntryServices,
  classService
);

export const blueprintContentOrchestration = new ContentOrchestration(
  blueprintService,
  blueprintService,
  blueprintPlaceService,
  blueprintClassService,
  blueprintEntryServices
);

export const blueprintMapOrchestration = new ContentMapOrchestration(
  blueprintService,
  blueprintService,
  blueprintPlaceService,
  blueprintEntryServices,
  worldService,
  campaignService,
  mapDrawTrackerService
);

export const blueprintCopyOrchestration = new BlueprintCopyOrchestration(
  blueprintOrchestration,
  blueprintPlaceService,
  blueprintClassService,
  blueprintEntryServices,
  campaignService,
  worldService,
  factionService,
  raceService,
  classService,
  spellService,
  itemService,
  npcService,
  monsterService
);

// ==========================================
// Editing a campaign before its adventure starts
// ==========================================

const campaignEntryServices: ContentEntryServices = {
  factions: campaignFactionContentService,
  races: campaignRaceContentService,
  spells: campaignSpellContentService,
  items: campaignItemContentService,
  monsters: campaignMonsterContentService,
  npcs: campaignNpcContentService,
};

export const campaignContentOrchestration = new ContentOrchestration(
  campaignEditGuard,
  campaignWorldContentService,
  campaignPlaceContentService,
  campaignClassContentService,
  campaignEntryServices,
  characterUsageService
);

export const campaignContentMapOrchestration = new ContentMapOrchestration(
  campaignEditGuard,
  campaignWorldContentService,
  campaignPlaceContentService,
  campaignEntryServices,
  worldService,
  campaignService,
  campaignMapDrawTrackerService
);
