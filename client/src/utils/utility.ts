import type { ErrorResponse } from '@/models/globalInterfaces';
import type { ActiveGenerationReturn, CampaignSSEStepEvent } from '@/models/campaignInterfaces';

export const catchFetchError = <T>(
  promise: Promise<T>
): Promise<[undefined, T] | [ErrorResponse]> => {
  return promise
    .then((data) => {
      return [undefined, data] as [undefined, T];
    })
    .catch((err) => {
      const errorResponse: ErrorResponse = {
        status: err?.response?.status || 500,
        response: {
          data: err?.response?.data || {
            status: 'failed',
            message: err?.message || 'Network error',
            userMessage: '500',
          },
        },
      };
      return [errorResponse];
    });
};

const HTTP_CONFLICT = 409;

/**
 * A 409 from starting a generation carries the generation that is already running.
 */
export const getActiveGenerationFromConflict = (error: ErrorResponse): ActiveGenerationReturn | null => {
  if (error.status !== HTTP_CONFLICT) return null;

  const data = error.response?.data?.data;
  if (typeof data !== 'object' || data === null || !('processId' in data)) return null;

  return data as ActiveGenerationReturn;
};

const MIN_PROGRESS_PERCENT = 3;

/**
 * Overall campaign generation progress: main steps finished before the current one,
 * plus the share of the current step that its sub-progress reports as done.
 */
export const calculateCampaignSubProgressPercent = (event: CampaignSSEStepEvent): number => {
  if (!event.sub || event.sub.total <= 0) return 0;

  return Math.min(100, Math.max(0, Math.round((event.sub.current / event.sub.total) * 100)));
};

export const calculateCampaignProgressPercent = (event: CampaignSSEStepEvent): number => {
  const finishedSteps = Math.max(0, event.current - 1);
  const currentStepShare = event.sub && event.sub.total > 0 ? Math.min(1, event.sub.current / event.sub.total) : 0;
  const percent = Math.round(((finishedSteps + currentStepShare) / event.total) * 100);

  return Math.min(100, Math.max(MIN_PROGRESS_PERCENT, percent));
};
