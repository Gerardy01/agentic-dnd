import { z } from 'zod';

// config
import sequelize from '@/config/database';

// providers
import { AIAgentMessage, IAIProvider } from '@/provider/aiProvider';

// services
import { IChapterService } from '@/services/chapter.service';
import { ICharacterStateService } from '@/services/characterState.service';
import { IConversationService } from '@/services/conversation.service';
import { IGameStateService, PlayGameStateReturn } from '@/services/gameState.service';
import { IItemGrantService } from '@/services/itemGrant.service';
import { INpcService } from '@/services/npcService';
import { IPlayerActionService } from '@/services/playerAction.service';
import { IQuestService } from '@/services/questService';
import { ISceneService } from '@/services/scene.service';
import { ISkillCheckService } from '@/services/skillCheck.service';
import { ICombatService } from '@/services/combat.service';
import { LoggerService } from '@/services/loggerService';

// agent
import { IAgentEngine } from '@/orchestration/agent/agentEngine';
import { AgentTool, AgentToolContext } from '@/orchestration/agent/agentTool';
import { buildTurnContext, TurnContext } from '@/orchestration/agent/contextBuilder';
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';
import { ICombatOrchestration } from '@/orchestration/combat/combatOrchestration';

// interfaces
import { ChapterClosing, ChapterRelated, ChapterReturn } from '@/interfaces/IChapter';
import { CheckCardReturn } from '@/interfaces/ICheck';
import { CombatReportReturn, PlayerActionReturn, TurnDTO, TurnResultReturn } from '@/interfaces/IPlay';
import { CombatReturn } from '@/interfaces/ICombat';

// utils
import { writeAgentLog } from '@/utils/agentLog';
import { turnActivity } from '@/utils/turnActivity';
import { describeCheckResult } from '@/utils/checkRules';
import {
  AgentScopeEnum,
  CombatantKindEnum,
  CombatantStatusEnum,
  CombatOutcomeEnum,
  CombatStatusEnum,
  ConversationRoleEnum,
  GameStatusEnum,
  QuestStatusEnum,
  TurnEventTypeEnum,
} from '@/utils/enums';
import { Conflict, NotValid, UpstreamFailure } from '@/utils/exceptions';
import { loadPrompt } from '@/utils/promptLoader';

const TURN_MAX_ROUNDS = 10;
const RECENT_MESSAGE_COUNT = 12;

// Used when the model fails after it already changed the world
const FALLBACK_NARRATIONS: Record<string, string> = {
  en: 'The moment blurs before you can take it all in, but what happened has happened. What do you do next?',
  id: 'Kejadian itu berlalu begitu cepat, tetapi apa yang terjadi sudah terjadi. Apa yang kamu lakukan selanjutnya?',
};

const ChapterSummarySchema = z.object({ summary: z.string().trim().min(1).max(12000) });

export interface ITurnOrchestration {
  takeTurn(campaignId: number, accountId: string, data: TurnDTO): Promise<TurnResultReturn>;
  /** The turn in which the DM tells what a rolled check led to */
  resolveCheck(campaignId: number, accountId: string, checkId: number): Promise<TurnResultReturn>;
  /** After a fight: the DM tells what happened next, like after a rolled check */
  resolveCombat(campaignId: number, accountId: string): Promise<TurnResultReturn>;
}

export class TurnOrchestration implements ITurnOrchestration {
  private logger = new LoggerService('TurnOrchestration');

  constructor(
    private campaignContext: ICampaignContextOrchestration,
    private gameStateService: IGameStateService,
    private sceneService: ISceneService,
    private npcService: INpcService,
    private conversationService: IConversationService,
    private playerActionService: IPlayerActionService,
    private itemGrantService: IItemGrantService,
    private questService: IQuestService,
    private characterStateService: ICharacterStateService,
    private agentEngine: IAgentEngine,
    private agentTools: AgentTool[],
    private aiProvider: IAIProvider,
    private skillCheckService: ISkillCheckService,
    private chapterService: IChapterService,
    private combatService: ICombatService,
    private combatOrchestration: ICombatOrchestration
  ) {}

  /** One player message, one Dungeon Master answer. Only one turn runs per campaign at a time. */
  async takeTurn(campaignId: number, accountId: string, data: TurnDTO): Promise<TurnResultReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);

    return await this.withTurnLock(campaignId, async () => {
      if (await this.skillCheckService.getOpen(campaignId)) {
        throw new Conflict('Roll the check before doing anything else');
      }
      const combat = await this.combatService.getUnresolved(campaignId);
      if (combat) {
        throw new Conflict(
          combat.status === CombatStatusEnum.ACTIVE ? 'Finish the fight first' : 'The Dungeon Master is still telling how the fight ended'
        );
      }

      return await this.playTurn(campaignId, characterId, accountId, data.message);
    });
  }

  async resolveCheck(campaignId: number, accountId: string, checkId: number): Promise<TurnResultReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);

    return await this.withTurnLock(campaignId, async () => {
      const check = await this.skillCheckService.getById(checkId, campaignId);
      if (check.resolvedTurnNumber !== null) throw new Conflict('That check is already over');
      if (!check.result) throw new NotValid('Roll the dice first');

      const sheet = await this.characterStateService.getSheet(characterId);
      const card = this.skillCheckService.describe(check, sheet);

      return await this.playTurn(campaignId, characterId, accountId, describeCheckResult(card), card);
    });
  }

  async resolveCombat(campaignId: number, accountId: string): Promise<TurnResultReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);

    return await this.withTurnLock(campaignId, async () => {
      const combat = await this.combatService.getUnresolved(campaignId);
      if (!combat) throw new Conflict('There is no fight to tell about');
      if (combat.status !== CombatStatusEnum.ENDED) throw new Conflict('The fight is still going on');

      const report: CombatReportReturn = {
        combatId: combat.id,
        outcome: combat.outcome ?? CombatOutcomeEnum.FLED,
        rounds: combat.round,
        lines: combat.log.map((entry) => entry.text),
      };
      const result = await this.playTurn(campaignId, characterId, accountId, this.describeCombat(combat), undefined, report);
      await this.combatService.markResolved(combat.id, result.turnNumber);

      return result;
    });
  }

  /** The finished fight as the DM is told about it */
  private describeCombat(combat: CombatReturn): string {
    const outcome: Record<CombatOutcomeEnum, string> = {
      [CombatOutcomeEnum.VICTORY]: 'the player won: every enemy is down or fled',
      [CombatOutcomeEnum.DEFEAT]: 'the player was knocked out at 0 HP and lies unconscious',
      [CombatOutcomeEnum.FLED]: 'the player ran from the fight',
    };
    const standing = combat.combatants
      .filter((combatant) => combatant.kind !== CombatantKindEnum.PLAYER)
      .map((combatant) => {
        const state =
          combatant.status === CombatantStatusEnum.DOWN
            ? combatant.kind === CombatantKindEnum.MONSTER
              ? 'dead'
              : 'unconscious'
            : combatant.status;
        return `${combatant.name} (${combatant.kind} ${combatant.refId}): ${state}`;
      });

    return [
      `[Combat over] After ${combat.round} round(s), ${outcome[combat.outcome ?? CombatOutcomeEnum.FLED]}.`,
      `Enemies: ${standing.join('; ')}.`,
      'What happened:',
      ...combat.log.slice(-30).map((entry) => `- ${entry.text}`),
      'The game already applied every hit, heal and status. Do not change HP or statuses again. Narrate the aftermath briefly and what happens next.',
    ].join('\n');
  }

  private async withTurnLock<T>(campaignId: number, run: () => Promise<T>): Promise<T> {
    const state = await this.gameStateService.get(campaignId);

    if (state.status !== GameStatusEnum.ACTIVE) {
      throw new Conflict('The adventure has not begun yet');
    }
    if (!(await this.gameStateService.lockTurn(campaignId))) {
      throw new Conflict('The Dungeon Master is still answering');
    }

    try {
      return await run();
    } finally {
      turnActivity.clear(campaignId);
      await this.gameStateService.unlockTurn(campaignId);
    }
  }

  private async playTurn(
    campaignId: number,
    characterId: number,
    accountId: string,
    message: string,
    rolled?: CheckCardReturn,
    combatReport?: CombatReportReturn
  ): Promise<TurnResultReturn> {
    const startedAt = new Date();
    const [turnNumber, history, actions] = await Promise.all([
      this.conversationService.getNextTurnNumber(campaignId),
      this.conversationService.getRecent(campaignId, RECENT_MESSAGE_COUNT),
      this.playerActionService.getPending(campaignId),
    ]);
    const context = await this.buildContext(campaignId, accountId, actions, turnNumber);
    const toolContext = new AgentToolContext(campaignId, characterId, turnNumber, AgentScopeEnum.TURN);
    toolContext.setting = { themePrompt: context.themePrompt, language: context.language };

    const messages: AIAgentMessage[] = [
      { role: 'system', content: loadPrompt('DM_TURN.md') },
      { role: 'system', content: loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md') },
      { role: 'system', content: buildTurnContext(context) },
      ...history.map((entry) => ({ role: entry.role, content: entry.content })),
      { role: 'user', content: message },
    ];

    const narration = await this.narrate(messages, toolContext, context.language);
    // Before saving, so effects that ran out are stored with the turn's events
    await this.expireEffects(characterId, startedAt, toolContext);
    // Written before saving too, so the chapter_ended event is stored with the turn that ended it
    const chapterClose = await this.prepareChapterClose(context, toolContext, message, narration);

    await sequelize.transaction(async (transaction) => {
      await this.conversationService.saveExchange(
        campaignId,
        turnNumber,
        message,
        narration,
        toolContext.events,
        transaction,
        rolled,
        combatReport
      );
      // Closed before a new one opens: only one may wait at a time
      if (rolled) await this.skillCheckService.resolve(rolled.id, turnNumber, transaction);
      if (toolContext.requestedCheck) {
        await this.skillCheckService.request(
          campaignId,
          characterId,
          turnNumber,
          toolContext.requestedCheck,
          transaction
        );
      }
      await this.playerActionService.markSeen(
        actions.map((action) => action.id),
        turnNumber,
        transaction
      );

      if (chapterClose) {
        const next = await this.chapterService.closeAndOpenNext(
          chapterClose.chapter,
          campaignId,
          {
            closing: chapterClose.closing,
            related: chapterClose.related,
            embedding: chapterClose.embedding,
            endTurnNumber: turnNumber,
            nextTitle: chapterClose.nextTitle,
          },
          transaction
        );
        // The new chapter's notes start from where this one left off
        await this.gameStateService.update(
          campaignId,
          { currentChapterId: next.id, chapterSummary: chapterClose.closing.carryOver },
          transaction
        );
      }
    });

    // A closed chapter already has its final notes
    if (!chapterClose) await this.updateChapterSummary(campaignId, context, message, narration);

    // The fight begins once the DM's reply is saved; the reply ends where the first blow would fall
    if (toolContext.requestedCombat) {
      try {
        await this.combatOrchestration.startByDm(
          campaignId,
          characterId,
          { themePrompt: context.themePrompt, language: context.language },
          toolContext.requestedCombat
        );
      } catch (error) {
        this.logger.error(`The fight the DM started could not begin: ${(error as Error).message}`);
      }
    }

    return {
      turnNumber,
      narration,
      events: toolContext.events,
      sceneChanged: toolContext.hasSceneChanged || Boolean(chapterClose),
    };
  }

  /** Sums the chapter up when the DM ended it this turn. The writes happen in the turn's transaction. */
  private async prepareChapterClose(
    context: TurnContext,
    toolContext: AgentToolContext,
    message: string,
    narration: string
  ): Promise<{
    chapter: ChapterReturn;
    closing: ChapterClosing;
    related: ChapterRelated;
    embedding: number[] | null;
    nextTitle: string;
  } | null> {
    const request = toolContext.chapterEnd;
    const chapter = context.chapters.find((entry) => entry.id === context.state.currentChapterId);
    if (!request || !chapter) return null;

    const earlier = await this.conversationService.getTurnRange(
      toolContext.campaignId,
      chapter.startTurnNumber,
      toolContext.turnNumber - 1
    );
    const closing = await this.chapterService.writeClosing({
      language: context.language,
      chapterNumber: chapter.number,
      chapterTitle: chapter.title,
      nextChapterTitle: request.nextChapterTitle,
      reason: request.reason,
      notes: context.state.chapterSummary,
      transcript: [
        ...earlier,
        { role: ConversationRoleEnum.USER, content: message },
        { role: ConversationRoleEnum.ASSISTANT, content: narration },
      ],
    });
    const embedding = await this.chapterService.embed(`${chapter.title ?? ''}\n${closing.summary}`);
    const related = this.chapterService.collectRelated([
      ...earlier.flatMap((entry) => entry.events),
      ...toolContext.events,
    ]);

    toolContext.addEvent(TurnEventTypeEnum.CHAPTER_ENDED, {
      chapterNumber: chapter.number,
      title: chapter.title,
      recap: closing.recap || null,
      nextChapterNumber: chapter.number + 1,
      nextTitle: request.nextChapterTitle,
    });

    return { chapter, closing, related, embedding, nextTitle: request.nextChapterTitle };
  }

  private async narrate(messages: AIAgentMessage[], toolContext: AgentToolContext, language: string): Promise<string> {
    let answer: string | null = null;

    try {
      answer = await this.agentEngine.runUntilAnswer({
        messages,
        tools: this.agentTools,
        context: toolContext,
        maxRounds: TURN_MAX_ROUNDS,
        deferTools: true,
      });
      return answer;
    } catch (error) {
      this.logger.error(`Turn of campaign ${toolContext.campaignId} failed:`, error);

      // Nothing changed: the player can simply send the message again
      if (toolContext.events.length === 0 && !toolContext.hasSceneChanged) {
        throw new UpstreamFailure('The Dungeon Master did not answer. Please try again.');
      }

      return FALLBACK_NARRATIONS[language] ?? FALLBACK_NARRATIONS.en;
    } finally {
      // The engine appended the tool calls and results to `messages` as it went
      await writeAgentLog(
        `campaign-${toolContext.campaignId}-turn-${toolContext.turnNumber}`,
        messages,
        this.agentEngine.describeTools(this.agentTools, toolContext),
        answer
      );
    }
  }

  private async buildContext(
    campaignId: number,
    accountId: string,
    actions: PlayerActionReturn[],
    turnNumber: number
  ): Promise<TurnContext> {
    const [campaign, state, quests, pendingGrants, chapters] = await Promise.all([
      this.campaignContext.load(campaignId, accountId),
      this.gameStateService.get(campaignId),
      this.questService.getByCampaignId(campaignId, [
        QuestStatusEnum.OPEN,
        QuestStatusEnum.OFFERED,
        QuestStatusEnum.IN_PROGRESS,
      ]),
      this.itemGrantService.getPending(campaignId),
      this.chapterService.getByCampaignId(campaignId),
    ]);

    return {
      ...campaign,
      state,
      quests,
      pendingGrants,
      actions,
      chapters,
      turnNumber,
      scene: await this.loadScene(campaignId, state),
    };
  }

  private async loadScene(campaignId: number, state: PlayGameStateReturn): Promise<TurnContext['scene']> {
    if (!state.currentPoiId) return null;

    const poi = await this.sceneService.getPoi(campaignId, state.currentPoiId);
    const [layout, nearbyPois, npcProfiles, surroundings] = await Promise.all([
      this.sceneService.getLayout(poi, state.playerPosition),
      this.sceneService.getNearbyPois(campaignId, poi.id),
      this.npcService.getByCampaignId(campaignId),
      this.sceneService.getSurroundings(campaignId, poi.id),
    ]);
    const neighbourAreas = surroundings.areas
      .filter((area) => !area.isCurrent)
      .map((area) => ({ id: area.id, name: area.name, direction: area.direction }));

    return { poi, layout, nearbyPois, npcProfiles, neighbourAreas };
  }

  /** Counts down temporary effects; the ones that end are reported with this turn. */
  private async expireEffects(characterId: number, startedAt: Date, toolContext: AgentToolContext): Promise<void> {
    try {
      const expired = await sequelize.transaction(async (transaction) =>
        this.characterStateService.tickDurations(characterId, startedAt, transaction)
      );

      for (const modifier of [...expired.statModifiers, ...expired.effectModifiers]) {
        toolContext.addEvent(TurnEventTypeEnum.MODIFIER_REMOVED, { label: modifier.label });
      }
      for (const condition of expired.conditions) {
        toolContext.addEvent(TurnEventTypeEnum.CONDITION_REMOVED, {
          condition: condition.condition,
          label: condition.label,
        });
      }
    } catch (error) {
      this.logger.error(`Could not expire effects after turn ${toolContext.turnNumber}:`, error);
    }
  }

  /** The agent's memory of the chapter. A failure only costs this turn's notes, never the turn. */
  private async updateChapterSummary(
    campaignId: number,
    context: TurnContext,
    message: string,
    narration: string
  ): Promise<void> {
    try {
      const { summary } = await this.aiProvider.chatJSON<z.infer<typeof ChapterSummarySchema>>(
        [
          { role: 'system', content: loadPrompt('UPDATE_CHAPTER_SUMMARY.md') },
          {
            role: 'user',
            content: [
              `Campaign language: ${context.language}`,
              `Notes so far:\n${context.state.chapterSummary ?? 'None'}`,
              `Place: ${context.scene?.poi.name ?? 'unknown'}`,
              `Player: ${message}`,
              `Dungeon Master: ${narration}`,
            ].join('\n\n'),
          },
        ],
        { validate: (value) => ChapterSummarySchema.parse(value) }
      );

      await this.gameStateService.update(campaignId, { chapterSummary: summary });
    } catch (error) {
      this.logger.error(`Could not update the chapter summary of campaign ${campaignId}:`, error);
    }
  }
}
