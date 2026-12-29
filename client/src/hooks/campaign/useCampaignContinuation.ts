import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { campaignApi } from '@/api';
import useNotification from '@/hooks/global/useNotification';
import useStaticModal from '@/hooks/global/useStaticModal';
import useTokenStore from '@/stores/useTokenStore';
import { calculateCampaignProgressPercent, calculateCampaignSubProgressPercent, getActiveGenerationFromConflict } from '@/utils/utility';
import type { ActiveGenerationReturn, CampaignDataReturn, CampaignSSEEvent, CampaignSuccessParameter } from '@/models/campaignInterfaces';

export const CAMPAIGN_MODULE_KEYS = [
  'world',
  'factions',
  'areas',
  'pois',
  'classes',
  'races',
  'npcs',
  'items',
  'spells',
] as const;

export type CampaignModuleKey = (typeof CAMPAIGN_MODULE_KEYS)[number];

export default function useCampaignContinuation(
  campaignId: number,
  initialSuccessParameter: CampaignSuccessParameter,
  onSuccess?: (campaign: CampaignDataReturn) => void
) {
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successParameter, setSuccessParameter] = useState<CampaignSuccessParameter>(initialSuccessParameter);
  // Another generation of the account that blocks this campaign from being continued
  const [blockingGeneration, setBlockingGeneration] = useState<ActiveGenerationReturn | null>(null);

  // SSE Progress state
  const [progressStep, setProgressStep] = useState<string>('');
  const [progressSubStep, setProgressSubStep] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressSubPercent, setProgressSubPercent] = useState<number>(0);
  const [progressCurrent, setProgressCurrent] = useState<number>(0);
  const [progressTotal, setProgressTotal] = useState<number>(12);

  const eventSourceRef = useRef<EventSource | null>(null);

  const navigate = useNavigate();
  const { t } = useTranslation();
  const { successNotification } = useNotification();
  const { serverErrorModal, errorModal } = useStaticModal();

  // Close EventSource on unmount
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, []);

  // Update successParameter when prop changes
  useEffect(() => {
    setSuccessParameter(initialSuccessParameter);
  }, [initialSuccessParameter]);

  const subscribeToSSE = useCallback((processId: string) => {
    const accessToken = useTokenStore.getState().accessToken;
    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const sseUrl = `${apiBase}/campaign/progress/${processId}?token=${encodeURIComponent(accessToken)}`;

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource(sseUrl);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const payload: CampaignSSEEvent = JSON.parse(event.data);

        if (payload.type === 'step') {
          setProgressStep(payload.message);
          setProgressSubStep(payload.sub?.message ?? '');
          setProgressCurrent(payload.current);
          setProgressTotal(payload.total);
          setProgressPercent(calculateCampaignProgressPercent(payload));
          setProgressSubPercent(calculateCampaignSubProgressPercent(payload));
        } else if (payload.type === 'complete') {
          es.close();
          eventSourceRef.current = null;
          setProgressPercent(100);
          setProgressSubPercent(100);
          setLoading(false);

          // Update success parameter
          if (payload.data.successParameter) {
            setSuccessParameter(payload.data.successParameter);
          }

          const allDone = payload.data.successParameter
            ? CAMPAIGN_MODULE_KEYS.every((mod) => payload.data.successParameter?.[mod] === true)
            : true;

          if (allDone) {
            successNotification(
              t('campaigns.continueSuccessTitle'),
              t('campaigns.continueSuccessMessage')
            );
          }

          onSuccess?.(payload.data);
        } else if (payload.type === 'error') {
          es.close();
          eventSourceRef.current = null;
          setLoading(false);
          setErrorMsg(payload.message || t('campaigns.errors.continuationFailed'));
        }
      } catch (parseError) {
        console.error('Failed to parse SSE event payload:', parseError);
      }
    };

    es.onerror = (err) => {
      console.warn('SSE connection notice / retry:', err);
      if (es.readyState === EventSource.CLOSED && eventSourceRef.current === es) {
        es.close();
        eventSourceRef.current = null;
        setLoading(false);
        setErrorMsg(t('global.serverError'));
      }
    };
  }, [t, successNotification, onSuccess]);

  const startProgressDisplay = useCallback(() => {
    setLoading(true);
    setErrorMsg('');
    setProgressStep(t('campaigns.progressInitial'));
    setProgressSubStep('');
    setProgressPercent(3);
    setProgressSubPercent(0);
    setProgressCurrent(0);
  }, [t]);

  /**
   * Only one generation may run per account. When it belongs to this campaign, follow its progress;
   * otherwise block continuing here and point to the one that is running.
   */
  const followActiveGeneration = useCallback((active: ActiveGenerationReturn) => {
    if (active.campaignId === campaignId) {
      startProgressDisplay();
      subscribeToSSE(active.processId);
      return;
    }

    setBlockingGeneration(active);
  }, [campaignId, startProgressDisplay, subscribeToSSE]);

  // Picks a running generation back up after the page was closed or refreshed
  useEffect(() => {
    const resumeActiveGeneration = async () => {
      const [err, active] = await campaignApi.getActiveProcess();
      if (err || !active) return;

      followActiveGeneration(active);
    };

    resumeActiveGeneration();
    // Runs once on mount; followActiveGeneration changes with every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoToBlockingGeneration = useCallback(() => {
    if (!blockingGeneration) return;

    navigate(blockingGeneration.campaignId !== null ? `/campaigns/${blockingGeneration.campaignId}` : '/campaigns/new');
  }, [blockingGeneration, navigate]);

  const continueCampaign = useCallback(async () => {
    startProgressDisplay();

    try {
      const [err, data] = await campaignApi.continueCampaign(campaignId);

      if (err) {
        setLoading(false);
        setProgressStep('');
        setProgressSubStep('');
        setProgressPercent(0);

        const activeGeneration = getActiveGenerationFromConflict(err);
        if (activeGeneration) {
          followActiveGeneration(activeGeneration);
          return;
        }

        if (err.status === 400 || err.status === 422) {
          setErrorMsg(err.response?.data?.message || t('campaigns.errors.continuationInvalid'));
          return;
        }

        if (err.status === 404) {
          setErrorMsg(err.response?.data?.userMessage || t('campaigns.errors.notFound'));
          return;
        }

        serverErrorModal();
        return;
      }

      if (data?.processId) {
        subscribeToSSE(data.processId);
      }
    } catch {
      setLoading(false);
      setProgressStep('');
      setProgressSubStep('');
      setProgressPercent(0);
      errorModal(t('campaigns.errors.continuationTitle'), t('global.serverError'));
    }
  }, [campaignId, t, startProgressDisplay, followActiveGeneration, subscribeToSSE, serverErrorModal, errorModal]);

  const isAllSuccess = CAMPAIGN_MODULE_KEYS.every((mod) => successParameter[mod] === true);
  const firstFailedModule = CAMPAIGN_MODULE_KEYS.find((mod) => !successParameter[mod]);

  return {
    loading,
    errorMsg,
    progressStep,
    progressSubStep,
    progressPercent,
    progressSubPercent,
    progressCurrent,
    progressTotal,
    successParameter,
    isAllSuccess,
    firstFailedModule,
    blockingGeneration,
    continueCampaign,
    handleGoToBlockingGeneration,
  };
}
