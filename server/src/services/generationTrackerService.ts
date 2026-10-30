import { ActiveGenerationReturn, StartGenerationRecord } from '@/interfaces/ICampaign';
import { GenerationInProgress } from '@/utils/exceptions';

// Safety net so a hung generation cannot lock an account forever
const MAX_GENERATION_RUNTIME_MS = 60 * 60 * 1000;

export interface IGenerationTrackerService {
  start(accountId: string, generation: StartGenerationRecord): void;
  attachCampaignId(accountId: string, processId: string, campaignId: number): void;
  finish(accountId: string, processId: string): void;
  getActive(accountId: string): ActiveGenerationReturn | null;
}

/**
 * Tracks the single running campaign generation of each account in memory.
 * A generation lives in the same Node process as this tracker, so a restart ends both together.
 */
export class GenerationTrackerService implements IGenerationTrackerService {
  private activeByAccountId = new Map<string, ActiveGenerationReturn>();

  /**
   * Check-and-register is synchronous on purpose: concurrent requests cannot both pass.
   * @throws GenerationInProgress when the account already has a running generation
   */
  start(accountId: string, generation: StartGenerationRecord): void {
    const active = this.getActive(accountId);
    if (active) {
      throw new GenerationInProgress('A campaign generation is already in progress', active);
    }

    this.activeByAccountId.set(accountId, { ...generation, startedAt: new Date() });
  }

  attachCampaignId(accountId: string, processId: string, campaignId: number): void {
    const active = this.activeByAccountId.get(accountId);
    if (!active || active.processId !== processId) return;

    active.campaignId = campaignId;
  }

  /**
   * Idempotent, and ignores a processId that no longer owns the account's slot.
   */
  finish(accountId: string, processId: string): void {
    const active = this.activeByAccountId.get(accountId);
    if (!active || active.processId !== processId) return;

    this.activeByAccountId.delete(accountId);
  }

  getActive(accountId: string): ActiveGenerationReturn | null {
    const active = this.activeByAccountId.get(accountId);
    if (!active) return null;

    if (Date.now() - active.startedAt.getTime() > MAX_GENERATION_RUNTIME_MS) {
      this.activeByAccountId.delete(accountId);
      return null;
    }

    return active;
  }
}
