import { useLayoutEffect, useMemo } from 'react';
import type { ThemeConfig } from 'antd';
import { applyColorMode, getTheme } from '@/constants/theme';
import useIsMobile from '@/hooks/global/useIsMobile';
import useThemeStore from '@/stores/useThemeStore';

interface UseAppReturn {
  antdTheme: ThemeConfig;
}

export default function useApp(): UseAppReturn {
  const mode = useThemeStore((state) => state.mode);

  useLayoutEffect(() => {
    applyColorMode(mode);
  }, [mode]);

  const isMobile = useIsMobile();

  // The phone rules in index.css hang on this
  useLayoutEffect(() => {
    document.documentElement.dataset.viewport = isMobile ? 'mobile' : 'desktop';
  }, [isMobile]);

  const antdTheme = useMemo(() => getTheme(mode), [mode]);

  return { antdTheme };
}
