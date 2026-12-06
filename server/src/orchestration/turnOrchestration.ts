import { z } from 'zod';

// config
import sequelize from '@/config/database';

// providers
import { AIAgentMessage, IAIProvider } from '@/provider/aiProvider';

// services
import { ICharacterStateService } from '@/services/characterState.service';
import { IConversationService } from '@/services/conversation.service';
import { IGameStateService, PlayGameStateReturn } from '@/services/gameState.service';
import { IItemGrantService } from '@/services/itemGrant.service';
import { INpcService } from '@/services/npcService';
import { IPlayerActionService } from '@/services/playerAction.service';
import { IQuestService } from '@/services/questService';
import { ISceneService } from '@/services/scene.service';
import { ISkillCheckService } from '@/services/skillCheck.service';
import { LoggerService } from '@/services/loggerService';

// agent
import { IAgentEngine } from '@/orchestration/agent/agentEngine';
import { AgentTool, AgentToolContext } from '@/orchestration/agent/agentTool';
import { buildTurnContext, TurnContext } from '@/orchestration/agent/contextBuilder';
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';

// interfaces
import { CheckCardReturn } from '@/interfaces/ICheck';
import { PlayerActionReturn, TurnDTO, TurnResultReturn } from '@/interfaces/IPlay';

// utils
import { writeAgentLog } from '@/utils/agentLog';
import { describeCheckResult } from '@/utils/checkRules';
import { AgentScopeEnum, GameStatusEnum, QuestStatusEnum, TurnEventTypeEnum } from '@/utils/enums';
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
    private skillCheckService: ISkillCheckService
  ) {}

  /** One player message, one Dungeon Master answer. Only one turn runs per campaign at a time. */
  async takeTurn(campaignId: number, accountId: string, data: TurnDTO): Promise<TurnResultReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);

    return await this.withTurnLock(campaignId, async () => {
      if (await this.skillCheckService.getOpen(campaignId)) {
        throw new Conflict('Roll the check before doing anything else');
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
      await this.gameStateService.unlockTurn(campaignId);
    }
  }

  private async playTurn(
    campaignId: number,
    characterId: number,
    accountId: string,
    message: string,
    rolled?: CheckCardReturn
  ): Promise<TurnResultReturn> {
    const startedAt = new Date();
    const [turnNumber, history, actions] = await Promise.all([
      this.conversationService.getNextTurnNumber(campaignId),
      this.conversationService.getRecent(campaignId, RECENT_MESSAGE_COUNT),
      this.playerActionService.getPending(campaignId),
    ]);
    const context = await this.buildContext(campaignId, accountId, actions);
    const toolContext = new AgentToolContext(campaignId, characterId, turnNumber, AgentScopeEnum.TURN);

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

    await sequelize.transaction(async (transaction) => {
      await this.conversationService.saveExchange(
        campaignId,
        turnNumber,
        message,
        narration,
        toolContext.events,
        transaction,
        rolled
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
    });

    await this.updateChapterSummary(campaignId, context, message, narration);

    return {
      turnNumber,
      narration,
      events: toolContext.events,
      sceneChanged: toolContext.hasSceneChanged,
    };
  }

  private async narrate(messages: AIAgentMessage[], toolContext: AgentToolContext, language: string): Promise<string> {
    let answer: string | null = null;

    try {
      answer = await this.agentEngine.runUntilAnswer({
        messages,
        tools: this.agentTools,
        context: toolContext,
        maxRounds: TURN_MAX_ROUNDS,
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
    actions: PlayerActionReturn[]
  ): Promise<TurnContext> {
    const [campaign, state, quests, pendingGrants] = await Promise.all([
      this.campaignContext.load(campaignId, accountId),
      this.gameStateService.get(campaignId),
      this.questService.getByCampaignId(campaignId, [
        QuestStatusEnum.OPEN,
        QuestStatusEnum.OFFERED,
        QuestStatusEnum.IN_PROGRESS,
      ]),
      this.itemGrantService.getPending(campaignId),
    ]);

    return { ...campaign, state, quests, pendingGrants, actions, scene: await this.loadScene(campaignId, state) };
  }

  private async loadScene(campaignId: number, state: PlayGameStateReturn): Promise<TurnContext['scene']> {
    if (!state.currentPoiId) return null;

    const poi = await this.sceneService.getPoi(campaignId, state.currentPoiId);
    const [layout, nearbyPois, npcProfiles] = await Promise.all([
      this.sceneService.getLayout(poi, state.playerPosition),
      this.sceneService.getNearbyPois(campaignId, poi.id),
      this.npcService.getByCampaignId(campaignId),
    ]);

    return { poi, layout, nearbyPois, npcProfiles };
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
