import { useLayoutEffect, useMemo } from 'react';
import type { ThemeConfig } from 'antd';
import { applyColorMode, getTheme } from '@/constants/theme';
import useThemeStore from '@/stores/useThemeStore';

interface UseAppReturn {
  antdTheme: ThemeConfig;
}

export default function useApp(): UseAppReturn {
  const mode = useThemeStore((state) => state.mode);

  useLayoutEffect(() => {
    applyColorMode(mode);
  }, [mode]);

  const antdTheme = useMemo(() => getTheme(mode), [mode]);

  return { antdTheme };
}
