import { useLayoutEffect, useMemo } from 'react';
import type { ThemeConfig } from 'antd';
import type { Locale } from 'antd/es/locale';
import enUS from 'antd/locale/en_US';
import idID from 'antd/locale/id_ID';
import jaJP from 'antd/locale/ja_JP';
import koKR from 'antd/locale/ko_KR';
import zhCN from 'antd/locale/zh_CN';
import { applyLanguage, type LanguageCode } from '@/i18n';
import { applyColorMode, getTheme } from '@/constants/theme';
import useIsMobile from '@/hooks/global/useIsMobile';
import useLanguageStore from '@/stores/useLanguageStore';
import useThemeStore from '@/stores/useThemeStore';

interface UseAppReturn {
  antdTheme: ThemeConfig;
  /** The texts built into antd components */
  antdLocale: Locale;
}

const ANTD_LOCALES: Record<LanguageCode, Locale> = { en: enUS, id: idID, ja: jaJP, ko: koKR, zh: zhCN };

export default function useApp(): UseAppReturn {
  const mode = useThemeStore((state) => state.mode);

  useLayoutEffect(() => {
    applyColorMode(mode);
  }, [mode]);

  const language = useLanguageStore((state) => state.language);

  useLayoutEffect(() => {
    applyLanguage(language);
    document.documentElement.lang = language;
  }, [language]);

  const isMobile = useIsMobile();

  // The phone rules in index.css hang on this
  useLayoutEffect(() => {
    document.documentElement.dataset.viewport = isMobile ? 'mobile' : 'desktop';
  }, [isMobile]);

  const antdTheme = useMemo(() => getTheme(mode), [mode]);

  return { antdTheme, antdLocale: ANTD_LOCALES[language] };
}
