import useThemeStore from '@/stores/useThemeStore';

interface UseThemeToggleReturn {
  isDark: boolean;
  toggleMode: () => void;
}

export default function useThemeToggle(): UseThemeToggleReturn {
  const mode = useThemeStore((state) => state.mode);
  const toggleMode = useThemeStore((state) => state.toggleMode);

  return { isDark: mode === 'dark', toggleMode };
}
