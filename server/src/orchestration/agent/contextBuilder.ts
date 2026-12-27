// services
import { PlayGameStateReturn } from '@/services/gameState.service';
import { PlayPoiReturn, SceneLayout } from '@/services/scene.service';

// agent
import { describeBond, shorten, toAsciiMap } from '@/orchestration/agent/tools/shared';

// interfaces
import { ChapterReturn } from '@/interfaces/IChapter';
import { CharacterSheetReturn, ItemGrantReturn, NearbyPlace, PlayerActionReturn, Point, SpellbookDataReturn } from '@/interfaces/IPlay';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { QuestDataReturn } from '@/interfaces/IQuest';
import { WorldDataReturn } from '@/interfaces/IWorld';

// utils
import { breakDownCheck } from '@/utils/checkRules';
import { CheckKindEnum, PlayerActionTypeEnum, RollModeEnum } from '@/utils/enums';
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
    /** Areas next to the player's area, with a bearing when the world map has positions */
    neighbourAreas: { id: number; name: string; direction: string | null }[];
    npcProfiles: NpcWithDetailsReturn[];
  } | null;
  quests: QuestDataReturn[];
  pendingGrants: ItemGrantReturn[];
  actions: PlayerActionReturn[];
  /** Every chapter, oldest first; the last one is the current chapter */
  chapters: ChapterReturn[];
  /** The number of the turn being played */
  turnNumber: number;
};

const at = (position: Point | null): string =>
  position ? `(${position.x},${position.y}) = ${gridRef(position)}` : '(unplaced)';

const section = (title: string, lines: (string | null | false)[]): string =>
  [`## ${title}`, ...lines.filter((line): line is string => Boolean(line))].join('\n');

/** Closed chapters given in full; older ones only by title and recap */
const FULL_SUMMARY_CHAPTERS = 2;
const FULL_SUMMARY_LENGTH = 3000;
const OLD_CHAPTER_LENGTH = 240;
/** From here on the DM is reminded that it may close the chapter, never told to */
export const LONG_CHAPTER_TURNS = 40;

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
    `Passive Perception: ${10 + breakDownCheck({ kind: CheckKindEnum.SKILL, skill: 'Perception', ability: 'wis', mode: RollModeEnum.NORMAL }, character).modifier}`,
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

  const { poi, layout, nearbyPois, npcProfiles, neighbourAreas } = scene;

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
      const combat = profile?.combatProfile;
      const hitPoints = combat ? `, HP ${combat.hp}/${combat.maxHp}, AC ${combat.ac}` : '';

      return `NPC ${npc.npcId}: ${npc.name} at ${at(npc.position)}, ${npc.status}${hitPoints}.${bond}`;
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
    nearbyPois.length > 0 &&
      'Nearby places (north is the top of every map; the direction and distance are from here, as the crow flies):',
    ...nearbyPois.map(
      (entry) =>
        `- ${entry.name} [POI ${entry.id}]${entry.direction ? ` (${entry.direction})` : ''}${
          entry.location ? `: ${shorten(entry.location, LOCATION_LENGTH)}` : ''
        }`
    ),
    neighbourAreas.length > 0 && 'Neighbouring areas:',
    ...neighbourAreas.map(
      (entry) => `- ${entry.name} [area ${entry.id}]${entry.direction ? ` (${entry.direction}, to its middle)` : ''}`
    ),
  ]);
}

function describeStorySoFar(chapters: ChapterReturn[]): string | null {
  const closed = chapters.filter((chapter) => chapter.closedAt !== null);
  if (closed.length === 0) return null;

  const fullFrom = closed.length - FULL_SUMMARY_CHAPTERS;
  const lines = closed.map((chapter, index) => {
    const heading = `Chapter ${chapter.number}: ${chapter.title ?? 'untitled'}`;
    if (index >= fullFrom) return `${heading}\n${shorten(chapter.summary, FULL_SUMMARY_LENGTH) ?? ''}`;

    return `${heading}: ${shorten(chapter.recap ?? chapter.summary, OLD_CHAPTER_LENGTH) ?? ''}`;
  });

  return section('Story so far (earlier chapters)', [
    ...lines,
    closed.length > FULL_SUMMARY_CHAPTERS ? 'Use recall_past_events for the details of older chapters.' : null,
  ]);
}

function describeCurrentChapter({ chapters, state, turnNumber }: TurnContext): string {
  const chapter = chapters.find((entry) => entry.id === state.currentChapterId);
  if (!chapter) return section('Current chapter', ['Unknown']);

  const turnsPlayed = turnNumber - chapter.startTurnNumber + 1;

  return section('Current chapter', [
    `Chapter ${chapter.number}: ${chapter.title ?? 'untitled'}. This is turn ${turnsPlayed} of the chapter.`,
    turnsPlayed >= LONG_CHAPTER_TURNS &&
      'This chapter has run long. Do not cut anything short: if the current scene, conversation or danger is still going, keep playing it. When the story reaches a natural pause (an arc resolved, a rest, a journey to a new region), consider calling end_chapter.',
    `Notes so far:\n${state.chapterSummary ?? 'Nothing yet.'}`,
  ]);
}

/** One thing the player did through the interface, as a line for the DM ("- equipped Chain Mail (armor)") */
export function describePlayerAction({ type, payload }: PlayerActionReturn): string {
  switch (type) {
    case PlayerActionTypeEnum.ACCEPT_ITEMS:
      return `- accepted: ${payload.subject}`;
    case PlayerActionTypeEnum.DECLINE_ITEMS:
      return `- declined: ${payload.subject}`;
    case PlayerActionTypeEnum.ACCEPT_QUEST:
      return `- accepted the quest "${payload.subject}"`;
    case PlayerActionTypeEnum.DECLINE_QUEST:
      return `- declined the quest "${payload.subject}"`;
    case PlayerActionTypeEnum.EQUIP_ITEM: {
      const replaced = payload.replaced?.length ? `, taking off ${payload.replaced.join(', ')}` : '';
      return `- equipped ${payload.subject} (${payload.slot})${replaced}`;
    }
    case PlayerActionTypeEnum.UNEQUIP_ITEM:
      return `- unequipped ${payload.subject}`;
    case PlayerActionTypeEnum.PREPARE_SPELL:
      return `- prepared the spell ${payload.subject}`;
    case PlayerActionTypeEnum.UNPREPARE_SPELL:
      return `- stopped preparing the spell ${payload.subject}`;
    case PlayerActionTypeEnum.SHORT_REST:
      return `- took a short rest (about an hour) and recovered: ${payload.recovered}. The game already applied it.`;
    case PlayerActionTypeEnum.LONG_REST:
      return `- took a long rest (about eight hours) and recovered: ${payload.recovered}. The game already applied it.`;
  }
}

function describeActions(actions: PlayerActionReturn[]): string | null {
  return actions.length > 0 ? section('Since your last message the player', actions.map(describePlayerAction)) : null;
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
    describeStorySoFar(context.chapters),
    describeCurrentChapter(context),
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
