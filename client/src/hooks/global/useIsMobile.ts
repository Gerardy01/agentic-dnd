import { useSyncExternalStore } from 'react';

/** Phones: narrow screens, and phones held sideways, which are wide but too short for the sidebar */
const MOBILE_QUERY = '(max-width: 767px), (max-width: 950px) and (max-height: 480px)';

const mobileMedia = window.matchMedia(MOBILE_QUERY);

const subscribe = (onChange: () => void): (() => void) => {
  mobileMedia.addEventListener('change', onChange);
  return () => mobileMedia.removeEventListener('change', onChange);
};

/**
 * Whether to show the phone view. Anything larger, tablets included, gets the desktop view.
 * CSS reads the same answer from `data-viewport` on the root element, set in useApp.
 */
export default function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, () => mobileMedia.matches);
}
