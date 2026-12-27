import type { Response } from 'express';

// config
import sequelize from '@/config/database';

// services
import { ICampaignService } from '@/services/campaignService';
import { IChapterService } from '@/services/chapter.service';
import { IConversationService } from '@/services/conversation.service';
import { IGameStateService } from '@/services/gameState.service';
import { ISceneService } from '@/services/scene.service';
import { LoggerService } from '@/services/loggerService';

// providers
import { AIAgentMessage } from '@/provider/aiProvider';

// agent
import { IAgentEngine } from '@/orchestration/agent/agentEngine';
import { AgentTool, AgentToolContext, OpeningResult } from '@/orchestration/agent/agentTool';
import { buildOpeningContext } from '@/orchestration/agent/contextBuilder';
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';

// utils
import { writeAgentLog } from '@/utils/agentLog';
import { AgentScopeEnum, GameStatusEnum } from '@/utils/enums';
import { Conflict, DataNotFound, NotValid } from '@/utils/exceptions';
import { loadPrompt } from '@/utils/promptLoader';
import { sseManager } from '@/utils/sseManager';

const OPENING_MAX_ROUNDS = 25;

enum OpeningStepEnum {
  SCOUTING = 'scouting',
  PLACING = 'placing',
  POPULATING = 'populating',
  NARRATING = 'narrating',
}

const STEP_ORDER = Object.values(OpeningStepEnum);

const STEP_BY_TOOL: Record<string, OpeningStepEnum> = {
  move_player: OpeningStepEnum.PLACING,
  set_player_position: OpeningStepEnum.PLACING,
  create_npc: OpeningStepEnum.POPULATING,
  set_time_and_weather: OpeningStepEnum.PLACING,
  place_npc: OpeningStepEnum.POPULATING,
  create_monster: OpeningStepEnum.POPULATING,
  spawn_monster: OpeningStepEnum.POPULATING,
  create_item: OpeningStepEnum.POPULATING,
  place_item: OpeningStepEnum.POPULATING,
  give_starting_items: OpeningStepEnum.POPULATING,
  create_quest: OpeningStepEnum.POPULATING,
  add_stat_modifier: OpeningStepEnum.POPULATING,
  add_effect_modifier: OpeningStepEnum.POPULATING,
  add_condition: OpeningStepEnum.POPULATING,
  finish_opening: OpeningStepEnum.NARRATING,
};

export interface IOpeningOrchestration {
  start(campaignId: number, accountId: string): Promise<{ processId: string }>;
  connectProgress(campaignId: number, accountId: string, processId: string, res: Response): Promise<boolean>;
  isRunning(campaignId: number): boolean;
}

export class OpeningOrchestration implements IOpeningOrchestration {
  private logger = new LoggerService('OpeningOrchestration');
  /** Openings this server process is working on: campaign id → process id */
  private readonly running = new Map<number, string>();

  constructor(
    private campaignContext: ICampaignContextOrchestration,
    private campaignService: ICampaignService,
    private gameStateService: IGameStateService,
    private sceneService: ISceneService,
    private chapterService: IChapterService,
    private conversationService: IConversationService,
    private agentEngine: IAgentEngine,
    private agentTools: AgentTool[]
  ) {}

  isRunning(campaignId: number): boolean {
    return this.running.has(campaignId);
  }

  /** Prepares the first scene in the background; progress arrives over SSE. */
  async start(campaignId: number, accountId: string): Promise<{ processId: string }> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const state = await this.gameStateService.get(campaignId);

    if (state.status === GameStatusEnum.ACTIVE) {
      throw new Conflict('The adventure has already begun');
    }
    const areas = await this.sceneService.getAreas(campaignId);
    if (!areas.some((area) => area.pois.length > 0)) {
      throw new NotValid('This campaign has no places to start in yet');
    }

    // Check and claim with no await in between, so two requests share one run
    const runningProcessId = this.running.get(campaignId);
    if (runningProcessId) return { processId: runningProcessId };

    const processId = this.campaignService.generateProcessId();
    this.running.set(campaignId, processId);
    sseManager.initChannel(processId, accountId);

    try {
      const hasBegun = await this.gameStateService.beginOpening(campaignId, processId, true);
      if (!hasBegun) throw new Conflict('The adventure has already begun');
    } catch (error) {
      this.running.delete(campaignId);
      sseManager.closeChannel(processId);
      throw error;
    }

    const isRetry = state.status !== GameStatusEnum.NOT_STARTED;
    void this.run(campaignId, characterId, accountId, processId, isRetry);

    return { processId };
  }

  async connectProgress(campaignId: number, accountId: string, processId: string, res: Response): Promise<boolean> {
    await this.campaignService.getById(campaignId, accountId);
    const state = await this.gameStateService.get(campaignId);

    if (this.running.get(campaignId) !== processId && state.startProcessId !== processId) {
      throw new DataNotFound('No opening is running under this id');
    }

    return sseManager.connect(processId, accountId, res);
  }

  private async run(
    campaignId: number,
    characterId: number,
    accountId: string,
    processId: string,
    isRetry: boolean
  ): Promise<void> {
    try {
      let currentStep = 0;
      this.emitStep(processId, OpeningStepEnum.SCOUTING);

      const context = await this.campaignContext.load(campaignId, accountId);
      const toolContext = new AgentToolContext(campaignId, characterId, 0, AgentScopeEnum.OPENING);

      const messages: AIAgentMessage[] = [
        { role: 'system', content: loadPrompt('DM_OPENING.md') },
        { role: 'system', content: loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md') },
        { role: 'user', content: buildOpeningContext(context, isRetry) },
      ];
      const run = this.agentEngine.runUntilDone(
        {
          messages,
          tools: this.agentTools,
          context: toolContext,
          maxRounds: OPENING_MAX_ROUNDS,
          onToolCall: (toolName) => {
            const step = STEP_BY_TOOL[toolName];
            // Progress only moves forward, whatever order the model works in
            if (!step || STEP_ORDER.indexOf(step) <= currentStep) return;

            currentStep = STEP_ORDER.indexOf(step);
            this.emitStep(processId, step);
          },
        },
        () => toolContext.openingResult !== null
      );
      // Logged whether the run succeeds or not
      await run.finally(() =>
        writeAgentLog(
          `campaign-${campaignId}-opening`,
          messages,
          this.agentEngine.describeTools(this.agentTools, toolContext),
          toolContext.openingResult?.openingNarration ?? null
        )
      );

      await this.saveOpening(toolContext, toolContext.openingResult as OpeningResult);
      this.running.delete(campaignId);
      sseManager.emitComplete(processId, { campaignId }, 'The adventure begins');
    } catch (error) {
      this.logger.error(`Opening of campaign ${campaignId} failed:`, error);
      this.running.delete(campaignId);
      await this.gameStateService
        .update(campaignId, { status: GameStatusEnum.START_FAILED })
        .catch((updateError) => this.logger.error('Could not mark the opening as failed:', updateError));
      sseManager.emitError(processId, 'The Dungeon Master could not prepare the opening scene');
    }
  }

  private async saveOpening(toolContext: AgentToolContext, result: OpeningResult): Promise<void> {
    const { campaignId, events } = toolContext;

    await sequelize.transaction(async (transaction) => {
      const chapter = await this.chapterService.createFirst(campaignId, result.chapterTitle, transaction);
      await this.conversationService.saveExchange(campaignId, 0, null, result.openingNarration, events, transaction);
      await this.gameStateService.update(
        campaignId,
        { status: GameStatusEnum.ACTIVE, currentChapterId: chapter.id, chapterSummary: result.chapterSummary },
        transaction
      );
    });
  }

  private emitStep(processId: string, step: OpeningStepEnum): void {
    const current = STEP_ORDER.indexOf(step) + 1;

    sseManager.emitStep(processId, {
      step,
      message: step,
      current,
      total: STEP_ORDER.length,
      percent: Math.round(((current - 1) / STEP_ORDER.length) * 100),
    });
  }
}
