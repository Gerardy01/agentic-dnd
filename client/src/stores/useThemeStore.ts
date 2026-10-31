import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ColorMode } from '@/constants/theme';

interface ThemeState {
  mode: ColorMode;
  toggleMode: () => void;
}

const getInitialMode = (): ColorMode =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: getInitialMode(),
      toggleMode: () => set((state) => ({ mode: state.mode === 'dark' ? 'light' : 'dark' })),
    }),
    {
      name: 'agentic-dnd-theme',
      partialize: (state) => ({ mode: state.mode }),
    },
  ),
);

export default useThemeStore;
