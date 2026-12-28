import { useLayoutEffect } from 'react';

const HEIGHT_PROPERTY = '--visible-height';

/**
 * Holds the document still, for a screen that fills the phone and scrolls only inside itself.
 * Sets data-locked on the root and keeps --visible-height at the height left by the browser's bars and the keyboard.
 */
export default function useScreenLock(isLocked: boolean): void {
  useLayoutEffect(() => {
    if (!isLocked) return undefined;

    const root = document.documentElement;
    const viewport = window.visualViewport;

    const fit = (): void => {
      // Pinch zoom shrinks the visual viewport too; the screen keeps its size then
      if (!viewport || viewport.scale > 1) return;
      root.style.setProperty(HEIGHT_PROPERTY, `${viewport.height}px`);
      // iOS pushes the page up to show a focused field, even one that is already in view
      window.scrollTo(0, 0);
    };

    root.dataset.locked = 'true';
    window.scrollTo(0, 0);
    fit();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);

    return () => {
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      root.style.removeProperty(HEIGHT_PROPERTY);
      delete root.dataset.locked;
    };
  }, [isLocked]);
}
