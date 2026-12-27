import { useCallback, useEffect, useMemo, useRef } from 'react';
import { App } from 'antd';
import { useBlocker, type BlockerFunction } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export interface UnsavedGuard {
  markDirty: () => void;
  markClean: () => void;
  /** Runs the action at once, or after the user agrees to drop their changes */
  confirmDiscard: (action: () => void) => void;
}

/**
 * Asks before unsaved changes are lost: on route changes, on tab close and, through
 * confirmDiscard, on switches inside the page. Use it once per page.
 */
export default function useUnsavedGuard(): UnsavedGuard {
  const { modal } = App.useApp();
  const { t } = useTranslation();
  // A ref, so a save followed at once by a navigation is not blocked
  const isDirtyRef = useRef(false);

  const askDiscard = useCallback(
    (onDiscard: () => void, onKeep?: () => void): void => {
      modal.confirm({
        title: t('workshop.unsaved.title'),
        content: t('workshop.unsaved.content'),
        okText: t('workshop.unsaved.discard'),
        cancelText: t('workshop.unsaved.keep'),
        okButtonProps: { danger: true },
        onOk: () => {
          isDirtyRef.current = false;
          onDiscard();
        },
        onCancel: onKeep,
      });
    },
    [modal, t]
  );

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      isDirtyRef.current &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
    []
  );
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    if (blocker.state === 'blocked') askDiscard(blocker.proceed, blocker.reset);
  }, [blocker, askDiscard]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (isDirtyRef.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  return useMemo(
    () => ({
      markDirty: () => {
        isDirtyRef.current = true;
      },
      markClean: () => {
        isDirtyRef.current = false;
      },
      confirmDiscard: (action: () => void) => {
        if (isDirtyRef.current) askDiscard(action);
        else action();
      },
    }),
    [askDiscard]
  );
}
