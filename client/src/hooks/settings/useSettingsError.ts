import { useTranslation } from 'react-i18next';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';

const HTTP_TOO_MANY_REQUESTS = 429;

/** Picks the text for a failed settings request. `messages` holds the ones a form expects, by status. */
export default function useSettingsError() {
  const { t } = useTranslation();

  return (error: ErrorResponse, messages: Record<number, string>): string => {
    if (error.status === HTTP_TOO_MANY_REQUESTS) return t('settings.tooManyRequests');

    return messages[error.status] ?? t('global.serverError');
  };
}
