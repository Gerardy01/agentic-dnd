import { CampaignLanguageEnum } from '@/utils/enums';

export const CAMPAIGN_LANGUAGE_OPTIONS = [
  { value: CampaignLanguageEnum.EN, label: 'English (EN)' },
  { value: CampaignLanguageEnum.ID, label: 'Bahasa Indonesia (ID)' },
  { value: CampaignLanguageEnum.JP, label: '日本語 (JP)' },
  { value: CampaignLanguageEnum.KOR, label: '한국어 (KOR)' },
  { value: CampaignLanguageEnum.CHN, label: '中文 (CHN)' },
];

/** The standard code of each campaign language, to name it in the language of the app */
export const CAMPAIGN_LANGUAGE_LOCALES: Record<string, string> = {
  [CampaignLanguageEnum.EN]: 'en',
  [CampaignLanguageEnum.ID]: 'id',
  [CampaignLanguageEnum.JP]: 'ja',
  [CampaignLanguageEnum.KOR]: 'ko',
  [CampaignLanguageEnum.CHN]: 'zh',
};
