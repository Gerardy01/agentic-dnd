import { AgentTool } from '@/orchestration/agent/agentTool';
import { AgentToolDependencies } from '@/orchestration/agent/tools/shared';
import { createChapterTools } from '@/orchestration/agent/tools/chapterTools';
import { createCharacterTools } from '@/orchestration/agent/tools/characterTools';
import { createCheckTools } from '@/orchestration/agent/tools/checkTools';
import { createCombatTools } from '@/orchestration/agent/tools/combatTools';
import { createItemTools } from '@/orchestration/agent/tools/itemTools';
import { createMonsterTools } from '@/orchestration/agent/tools/monsterTools';
import { createNpcTools } from '@/orchestration/agent/tools/npcTools';
import { createPlaceTools } from '@/orchestration/agent/tools/placeTools';
import { createStoryTools } from '@/orchestration/agent/tools/storyTools';
import { createWorldTools } from '@/orchestration/agent/tools/worldTools';

/**
 * Offered in full at the start of every turn: what the DM uses in most replies (judged from real turn logs
 * and DM_TURN.md). Every other tool is listed by name and loaded with tool_search when needed.
 */
const ALWAYS_LOADED = new Set([
  'request_check',
  'move_player',
  'set_player_position',
  'place_npc',
  'get_npc_detail',
  'update_npc_relationship',
  'update_npc_memory',
  'set_time_and_weather',
  'offer_items',
  'change_hp',
  'add_condition',
  'use_spell_slot',
]);

/** Words a tool should be found by that its name and description do not contain */
const SEARCH_HINTS: Record<string, string> = {
  change_hp: 'damage heal hurt wound hit points injury',
  adjust_balance: 'money coins gold pay fine reward currency',
  take_items: 'consume use up lose stolen sell remove item',
  offer_items: 'loot buy purchase shop reward gift give item',
  give_starting_items: 'starting gear equipment',
  update_npc_status: 'dies dead killed missing npc death',
  update_monster_instance: 'monster dies killed flees wounded combat',
  spawn_monster: 'enemy creature appear ambush encounter',
  create_monster: 'enemy creature stat block new monster type',
  add_stat_modifier: 'buff debuff bonus penalty blessing curse',
  remove_stat_modifier: 'buff ends bonus ends',
  add_effect_modifier: 'resistance immunity vulnerability',
  add_condition: 'poisoned frightened stunned prone charmed restrained',
  restore_spell_slots: 'long rest rest recover spells',
  restore_resource: 'rest recover ki rage',
  spend_resource: 'ki rage class ability use',
  set_time_and_weather: 'time passes night day rain',
  recall_past_events: 'remember memory earlier chapter past history',
  get_related_lore: 'history secret legend background lore',
  end_chapter: 'arc ends chapter over',
  create_poi: 'new place location building cave camp dungeon',
  create_area: 'new region district land',
  update_poi: 'place changes destroyed broken',
  offer_quest: 'mission job task request help',
  update_quest: 'quest complete finish fail done',
  request_check: 'roll dice skill check saving throw',
  start_combat: 'fight battle attack ambush combat initiative violence',
};

export function createAgentTools(dependencies: AgentToolDependencies): AgentTool[] {
  const tools = [
    ...createWorldTools(dependencies),
    ...createPlaceTools(dependencies),
    ...createNpcTools(dependencies),
    ...createMonsterTools(dependencies),
    ...createItemTools(dependencies),
    ...createCharacterTools(dependencies),
    ...createStoryTools(dependencies),
    ...createCheckTools(),
    ...createCombatTools(dependencies),
    ...createChapterTools(dependencies),
  ];

  return tools.map((tool) => ({
    ...tool,
    alwaysLoad: ALWAYS_LOADED.has(tool.name),
    searchHint: SEARCH_HINTS[tool.name],
  }));
}
