import { useSyncExternalStore } from 'react';

/** Phones and upright tablets: too narrow for a list of places next to the details */
const compactMedia = window.matchMedia('(max-width: 1023px)');

const subscribe = (onChange: () => void): (() => void) => {
  compactMedia.addEventListener('change', onChange);
  return () => compactMedia.removeEventListener('change', onChange);
};

/** Whether side lists should open in a sheet over the page. Also true whenever useIsMobile is. */
export default function useIsCompact(): boolean {
  return useSyncExternalStore(subscribe, () => compactMedia.matches);
}
