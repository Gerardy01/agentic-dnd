import { CampaignProgressCallback, GenerationProgress, GenerationProgressCallback } from '@/interfaces/IProgress';

/** The main steps of a campaign generation, in their numbering shown to the player. */
export enum CampaignStepEnum {
  CAMPAIGN = 1,
  GAME_STATE = 2,
  WORLD = 3,
  FACTIONS = 4,
  AREAS = 5,
  SUB_AREAS = 6,
  POIS = 7,
  CLASSES = 8,
  RACES = 9,
  NPCS = 10,
  ITEMS = 11,
  SPELLS = 12,
}

export const TOTAL_CAMPAIGN_STEPS = 12;

/**
 * Combines the progress of campaign steps that run at the same time into one overall progress.
 * Every step weighs the same; a running step counts for the share its sub-progress reports as done.
 */
export class CampaignProgressTracker {
  private readonly shareByStep = new Map<CampaignStepEnum, number>();
  private readonly completedSteps = new Set<CampaignStepEnum>();

  constructor(private readonly onProgress?: CampaignProgressCallback) { }

  /**
   * Announces the start of a step and returns the callback its generator reports
   * what it is doing right now with (e.g. "class 3/10").
   */
  startStep(step: CampaignStepEnum, message: string): GenerationProgressCallback {
    this.emit(step, message);

    return (sub) => {
      this.shareByStep.set(step, sub.total > 0 ? Math.min(1, Math.max(0, sub.current / sub.total)) : 0);
      this.emit(step, message, sub);
    };
  }

  /** Reports a message for a step without changing its share (e.g. a final linking pass). */
  reportStep(step: CampaignStepEnum, message: string): void {
    this.emit(step, message);
  }

  /** Marks a step as fully done, whether it was generated now or already existed. */
  completeStep(step: CampaignStepEnum): void {
    this.shareByStep.set(step, 1);
    this.completedSteps.add(step);
  }

  private emit(step: CampaignStepEnum, message: string, sub?: GenerationProgress): void {
    const finishedShare = [...this.shareByStep.values()].reduce((sum, share) => sum + share, 0);

    this.onProgress?.({
      step: `${step}/${TOTAL_CAMPAIGN_STEPS}`,
      message,
      current: Math.min(TOTAL_CAMPAIGN_STEPS, this.completedSteps.size + 1),
      total: TOTAL_CAMPAIGN_STEPS,
      percent: Math.round((finishedShare / TOTAL_CAMPAIGN_STEPS) * 100),
      sub,
    });
  }
}
