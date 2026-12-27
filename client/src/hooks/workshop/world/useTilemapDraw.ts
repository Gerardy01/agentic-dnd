import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';

// api
import { workshopApi } from '@/api';

// stores
import useTokenStore from '@/stores/useTokenStore';

// utils
import { errorMessageOf } from '@/utils/formErrors';

// interfaces
import type { TilemapEvent } from '@/models/workshopInterfaces';

export interface TilemapProgress {
  step: 'layout' | 'tiles';
  percent: number;
}

interface UseTilemapDrawReturn {
  /** The maps being drawn, by place id */
  draws: Record<number, TilemapProgress>;
  startDraw: (poiId: number, layoutPrompt: string) => Promise<void>;
}

/** Draws place maps and follows their progress. Kept by the tab, so it survives moving around the tree. */
export default function useTilemapDraw(contentPath: string, onDrawn: () => void): UseTilemapDrawReturn {
  const [draws, setDraws] = useState<Record<number, TilemapProgress>>({});
  const sourcesRef = useRef<Map<number, EventSource>>(new Map());
  const { errorNotification, successNotification, infoNotification } = useNotification();
  const { t } = useTranslation();

  // The server keeps drawing and saves the map; only the listening stops
  useEffect(() => {
    const sources = sourcesRef.current;
    return () => {
      sources.forEach((source) => source.close());
      sources.clear();
    };
  }, []);

  const finish = useCallback((poiId: number): void => {
    sourcesRef.current.get(poiId)?.close();
    sourcesRef.current.delete(poiId);
    setDraws((current) => Object.fromEntries(Object.entries(current).filter(([key]) => Number(key) !== poiId)));
  }, []);

  const follow = (poiId: number, processId: string): void => {
    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const token = encodeURIComponent(useTokenStore.getState().accessToken);
    const source = new EventSource(`${apiBase}/workshop/progress/${processId}?token=${token}`);
    sourcesRef.current.set(poiId, source);

    source.onmessage = (event: MessageEvent<string>) => {
      let payload: TilemapEvent;
      try {
        payload = JSON.parse(event.data) as TilemapEvent;
      } catch {
        return;
      }

      if (payload.type === 'step') {
        setDraws((current) => ({ ...current, [poiId]: { step: payload.step, percent: payload.percent } }));
        return;
      }

      finish(poiId);
      if (payload.type === 'error') {
        errorNotification(t('workshop.map.failed'), payload.message);
        return;
      }

      successNotification(t('workshop.map.drawn'));
      if (payload.data.movedNpcIds.length > 0) {
        infoNotification(t('workshop.map.movedNpcs', { count: payload.data.movedNpcIds.length }));
      }
      onDrawn();
    };

    source.onerror = () => {
      if (source.readyState !== EventSource.CLOSED) return;
      finish(poiId);
      errorNotification(t('workshop.map.lost'));
      onDrawn();
    };
  };

  const startDraw = async (poiId: number, layoutPrompt: string): Promise<void> => {
    setDraws((current) => ({ ...current, [poiId]: { step: 'layout', percent: 0 } }));
    const [error, data] = await workshopApi.drawPoiMap(contentPath, poiId, layoutPrompt.trim() || undefined);
    if (error) {
      finish(poiId);
      errorNotification(errorMessageOf(error, t('global.serverError')));
      return;
    }
    follow(poiId, data.processId);
  };

  return { draws, startDraw };
}
