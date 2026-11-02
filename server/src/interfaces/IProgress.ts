/**
 * Fine-grained progress of the step that is currently running (e.g. "class 3 of 10").
 * `current` may be fractional when the total is not known upfront; `current / total` is the step completion ratio.
 */
export type GenerationProgress = {
  message: string;
  current: number;
  total: number;
};

export type GenerationProgressCallback = (progress: GenerationProgress) => void;

/**
 * One campaign generation progress update. Several main steps may run at the same time, so `percent`
 * is the overall completion of every step together, while `step`/`message`/`sub` describe the step that just reported.
 */
export type CampaignProgressUpdate = {
  step: string;
  message: string;
  /** Number of the step being worked on next: finished steps + 1 */
  current: number;
  total: number;
  percent: number;
  sub?: GenerationProgress;
};

export type CampaignProgressCallback = (update: CampaignProgressUpdate) => void;
