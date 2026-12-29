import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/constants/locales/en.json';

export const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'zh', label: '简体中文' },
] as const satisfies { value: string; label: string }[];

export type LanguageCode = (typeof LANGUAGES)[number]['value'];

// Downloaded when first chosen. The return type fails the build when a text of the English file has no translation
const TRANSLATIONS: Record<Exclude<LanguageCode, 'en'>, () => Promise<{ default: typeof en }>> = {
  id: () => import('@/constants/locales/id.json'),
  ja: () => import('@/constants/locales/ja.json'),
  ko: () => import('@/constants/locales/ko.json'),
  zh: () => import('@/constants/locales/zh.json'),
};

i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: en,
    },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

let chosen: LanguageCode = 'en';

/** Switches the app's texts, fetching them first if needed. Without them the app stays as it is. */
export async function applyLanguage(language: LanguageCode): Promise<void> {
  chosen = language;

  if (language !== 'en' && !i18n.hasResourceBundle(language, 'translation')) {
    try {
      i18n.addResourceBundle(language, 'translation', (await TRANSLATIONS[language]()).default);
    } catch (error) {
      console.error(error);
      return;
    }
  }

  // A later choice may have been made while this one was downloading
  if (chosen === language) await i18n.changeLanguage(language);
}

export default i18n;
