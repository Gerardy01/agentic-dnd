import { useEffect, useState } from 'react';

// api
import { playApi } from '@/api';

// stores
import useTokenStore from '@/stores/useTokenStore';

// utils
import { GameStatusEnum, OpeningStepEnum, type GameStatusType, type OpeningStepType } from '@/utils/enums';

// interfaces
import type { OpeningSSEEvent } from '@/models/playInterfaces';

const HTTP_CONFLICT = 409;

interface UsePlayOpeningProgressReturn {
  currentStep: OpeningStepType;
  percent: number;
  hasFailed: boolean;
  errorMessage: string | null;
  handleRetry: () => void;
}

export default function usePlayOpeningProgress(
  campaignId: number,
  status: GameStatusType,
  onReady: () => Promise<void>
): UsePlayOpeningProgressReturn {
  const [currentStep, setCurrentStep] = useState<OpeningStepType>(OpeningStepEnum.SCOUTING);
  const [percent, setPercent] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // A failed opening waits for the player; a new one starts by itself
  const [attempt, setAttempt] = useState<number>(status === GameStatusEnum.START_FAILED ? 0 : 1);
  const [hasFailed, setHasFailed] = useState<boolean>(status === GameStatusEnum.START_FAILED);

  useEffect(() => {
    if (attempt === 0) return;

    let isCancelled = false;
    let source: EventSource | null = null;

    const fail = (message: string | null): void => {
      source?.close();
      setErrorMessage(message);
      setHasFailed(true);
    };

    const follow = async (): Promise<void> => {
      // Starting an opening that is already running returns its id
      const [error, data] = await playApi.start(campaignId);
      if (isCancelled) return;

      if (error) {
        if (error.status === HTTP_CONFLICT) {
          await onReady();
          return;
        }

        const message = error.response?.data?.userMessage;
        fail(message && message !== '500' ? message : null);
        return;
      }

      const accessToken = useTokenStore.getState().accessToken;
      const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      source = new EventSource(
        `${apiBase}/play/campaign/${campaignId}/start/progress/${data.processId}?token=${encodeURIComponent(accessToken)}`
      );

      source.onmessage = (event) => {
        const payload: OpeningSSEEvent = JSON.parse(event.data);

        if (payload.type === 'step') {
          setCurrentStep(payload.step as OpeningStepType);
          setPercent(payload.percent ?? 0);
          return;
        }

        if (payload.type === 'error') {
          fail(null);
          return;
        }

        source?.close();
        setPercent(100);
        onReady();
      };

      // The browser reconnects by itself unless the server refused the stream
      source.onerror = () => {
        if (source?.readyState === EventSource.CLOSED) fail(null);
      };
    };

    follow();

    return () => {
      isCancelled = true;
      source?.close();
    };
  }, [campaignId, attempt, onReady]);

  const handleRetry = (): void => {
    setHasFailed(false);
    setErrorMessage(null);
    setCurrentStep(OpeningStepEnum.SCOUTING);
    setPercent(0);
    setAttempt((previous) => previous + 1);
  };

  return { currentStep, percent, hasFailed, errorMessage, handleRetry };
}
