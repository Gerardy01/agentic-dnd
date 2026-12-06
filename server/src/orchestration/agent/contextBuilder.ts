// services
import { PlayGameStateReturn } from '@/services/gameState.service';
import { PlayPoiReturn, SceneLayout } from '@/services/scene.service';

// agent
import { describeBond, shorten, toAsciiMap } from '@/orchestration/agent/tools/shared';

// interfaces
import { CharacterSheetReturn, ItemGrantReturn, NearbyPlace, PlayerActionReturn, Point, SpellbookDataReturn } from '@/interfaces/IPlay';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { QuestDataReturn } from '@/interfaces/IQuest';
import { WorldDataReturn } from '@/interfaces/IWorld';

// utils
import { breakDownCheck } from '@/utils/checkRules';
import { PlayerActionTypeEnum, RollModeEnum } from '@/utils/enums';
import { gridRef } from '@/utils/poiMap';

// ==========================================
// Turns the current state into the text the model reads.
// The agent has no memory of earlier runs, so this is all it knows.
// ==========================================

export type CampaignContext = {
  name: string;
  themePrompt: string;
  language: string;
  world: WorldDataReturn | null;
  character: CharacterSheetReturn;
  raceName: string | null;
  className: string | null;
  spellbook: SpellbookDataReturn | null;
};

export type TurnContext = CampaignContext & {
  state: PlayGameStateReturn;
  scene: {
    poi: PlayPoiReturn;
    layout: SceneLayout;
    nearbyPois: NearbyPlace[];
    npcProfiles: NpcWithDetailsReturn[];
  } | null;
  quests: QuestDataReturn[];
  pendingGrants: ItemGrantReturn[];
  actions: PlayerActionReturn[];
};

const at = (position: Point | null): string =>
  position ? `(${position.x},${position.y}) = ${gridRef(position)}` : '(unplaced)';

const section = (title: string, lines: (string | null | false)[]): string =>
  [`## ${title}`, ...lines.filter((line): line is string => Boolean(line))].join('\n');

/** Enough of a nearby place's description to say which way it lies */
const LOCATION_LENGTH = 160;

function describeCampaign(context: CampaignContext): string {
  return section('Campaign', [
    `Campaign language: ${context.language}`,
    `Name: ${context.name}`,
    `Theme: ${context.themePrompt}`,
    context.world && `World: ${context.world.name}. ${context.world.description ?? ''}`,
    context.world && `Currency: ${context.world.currencyName}`,
  ]);
}

function describeSpells(spellbook: SpellbookDataReturn | null): (string | false)[] {
  if (!spellbook) return [];

  const ready = spellbook.spells.filter((spell) => spell.isPrepared);
  const slots = spellbook.slots.map((slot) => `level ${slot.level}: ${slot.available - slot.used}/${slot.available}`);

  return [
    `Spells ready to cast: ${ready.map((spell) => `${spell.name} (${spell.level === 0 ? 'cantrip' : `level ${spell.level}`})`).join(', ') || 'none'}`,
    slots.length > 0 && `Spell slots left: ${slots.join(', ')}`,
  ];
}

function describeCharacter({ character, raceName, className, spellbook }: CampaignContext): string {
  const stats = Object.entries(character.stats)
    .map(([key, value]) => `${key} ${value}`)
    .join(', ');

  return section('Player character', [
    `${character.name}, level ${character.level} ${raceName ?? ''} ${className ?? ''}, ${character.alignment ?? ''}`,
    `HP ${character.hp}/${character.maxHp}, AC ${character.ac}, speed ${character.speed}, money ${character.balance}`,
    `Stats: ${stats}`,
    `Proficient skills: ${character.proficientSkills.join(', ') || 'none'}`,
    `Passive Perception: ${10 + breakDownCheck({ skill: 'Perception', ability: 'wis', mode: RollModeEnum.NORMAL }, character).modifier}`,
    `Features: ${character.features.map((feature) => feature.name).join(', ') || 'none'}`,
    character.resources.length > 0 &&
      `Resources: ${character.resources.map((entry) => `${entry.name} ${entry.current}/${entry.max}`).join(', ')}`,
    character.conditions.length > 0 &&
      `Conditions: ${character.conditions.map((entry) => entry.label ?? entry.condition).join(', ')}`,
    character.statModifiers.length > 0 &&
      `Stat modifiers: ${character.statModifiers
        .map((entry) => `${entry.label ?? entry.source} (${entry.type} ${entry.modifier} ${entry.value})`)
        .join(', ')}`,
    character.effectModifiers.length > 0 &&
      `Effects: ${character.effectModifiers.map((entry) => `${entry.label ?? ''} ${entry.type}: ${entry.effect}`).join(', ')}`,
    `Inventory: ${
      character.inventory
        .map(
          (entry) =>
            `${entry.name} x${entry.count} [item ${entry.itemId}]${entry.equippedSlot ? ` (equipped: ${entry.equippedSlot})` : ''}`
        )
        .join(', ') || 'empty'
    }`,
    ...describeSpells(spellbook),
    character.appearance && `Appearance: ${character.appearance}`,
    character.personality && `Personality: ${character.personality}`,
    character.backstory && `Backstory: ${character.backstory}`,
    character.mannerism && `Mannerism: ${character.mannerism}`,
  ]);
}

function describeScene({ scene, state, character }: TurnContext): string {
  if (!scene) return section('Current scene', ['The player is not in any place. Use move_player.']);

  const { poi, layout, nearbyPois, npcProfiles } = scene;

  return section('Current scene', [
    `POI ${poi.id}: ${poi.name} (${poi.areaPath.join(' > ')})`,
    poi.description,
    `Time: ${state.inGameTime ?? 'unknown'}. Weather: ${state.inGameWeather ?? 'unknown'}.`,
    'Map (x is the column, y is the row, from 0). The player sees columns lettered from A and rows numbered from 1, so C4 is x=2, y=3:',
    ...toAsciiMap(poi),
    `Legend: ${poi.map.legend.map((entry) => `${entry.symbol} = ${entry.name}`).join('; ')}`,
    `Player at ${at(layout.player)}`,
    ...layout.npcs.map((npc) => {
      const profile = npcProfiles.find((entry) => entry.id === npc.npcId);
      const bond = profile ? ` ${describeBond(profile, character.id)}` : '';

      return `NPC ${npc.npcId}: ${npc.name} at ${at(npc.position)}, ${npc.status}.${bond}`;
    }),
    ...layout.monsters.map(
      (monster) =>
        `Monster instance ${monster.instanceId}: ${monster.name} at ${at(monster.position)}, HP ${monster.hp}/${monster.maxHp}, AC ${monster.ac}, ${monster.status}`
    ),
    ...layout.items.map(
      (item) =>
        `Item ${item.itemId}: ${item.name} x${item.count} at ${at(item.position)}${item.isHidden ? ', HIDDEN' : ''}${
          item.container ? `, in ${item.container}` : ''
        }`
    ),
    nearbyPois.length > 0 && 'Nearby places (north is the top of every map):',
    ...nearbyPois.map(
      (entry) => `- ${entry.name} [POI ${entry.id}]${entry.location ? `: ${shorten(entry.location, LOCATION_LENGTH)}` : ''}`
    ),
  ]);
}

function describeActions(actions: PlayerActionReturn[]): string | null {
  const lines: string[] = [];

  actions.forEach(({ type, payload }) => {
    switch (type) {
      case PlayerActionTypeEnum.ACCEPT_ITEMS:
        lines.push(`- accepted: ${payload.subject}`);
        return;
      case PlayerActionTypeEnum.DECLINE_ITEMS:
        lines.push(`- declined: ${payload.subject}`);
        return;
      case PlayerActionTypeEnum.ACCEPT_QUEST:
        lines.push(`- accepted the quest "${payload.subject}"`);
        return;
      case PlayerActionTypeEnum.DECLINE_QUEST:
        lines.push(`- declined the quest "${payload.subject}"`);
        return;
      case PlayerActionTypeEnum.EQUIP_ITEM: {
        const replaced = payload.replaced?.length ? `, taking off ${payload.replaced.join(', ')}` : '';
        lines.push(`- equipped ${payload.subject} (${payload.slot})${replaced}`);
        return;
      }
      case PlayerActionTypeEnum.UNEQUIP_ITEM:
        lines.push(`- unequipped ${payload.subject}`);
        return;
      case PlayerActionTypeEnum.PREPARE_SPELL:
        lines.push(`- prepared the spell ${payload.subject}`);
        return;
      case PlayerActionTypeEnum.UNPREPARE_SPELL:
        lines.push(`- stopped preparing the spell ${payload.subject}`);
        return;
    }
  });

  return lines.length > 0 ? section('Since your last message the player', lines) : null;
}

export function buildOpeningContext(context: CampaignContext, isRetry: boolean): string {
  return [
    describeCampaign(context),
    describeCharacter(context),
    isRetry
      ? section('Note', [
          'An earlier attempt to prepare this opening stopped halfway. Things may already be placed or created. Check before adding more.',
        ])
      : null,
    'Prepare the opening now.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function buildTurnContext(context: TurnContext): string {
  const activeQuests = context.quests.map(
    (quest) => `Quest ${quest.id}: ${quest.name} [${quest.status}] ${quest.gmInstruction ?? ''}`
  );

  return [
    describeCampaign(context),
    section('Party', [`Party level: ${context.state.partyLevel}`]),
    describeCharacter(context),
    section('Chapter notes so far', [context.state.chapterSummary ?? 'Nothing yet.']),
    describeScene(context),
    activeQuests.length > 0 ? section('Quests', activeQuests) : null,
    context.pendingGrants.length > 0
      ? section(
          'Offers still waiting for the player',
          context.pendingGrants.map(
            (grant) =>
              `Offer ${grant.id}: ${grant.items.map((item) => `item ${item.itemId} x${item.count}`).join(', ')}, price ${grant.cost}`
          )
        )
      : null,
    describeActions(context.actions),
  ]
    .filter(Boolean)
    .join('\n\n');
}
