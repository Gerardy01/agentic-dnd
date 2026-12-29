import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// config
import { BASE_URL } from '@/config/axiosConfig';

interface UseGoogleLoginReturn {
  /** The server takes it from here: the browser leaves the app and comes back on another page */
  loginUrl: string;
  errorMsg: string;
}

export default function useGoogleLogin(): UseGoogleLoginReturn {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();

  // Set by the server when it sends the player back without signing them in
  const reason = searchParams.get('google');
  let errorMsg = '';
  if (reason === 'rejected') errorMsg = t('auth.google.rejected');
  else if (reason === 'unavailable') errorMsg = t('auth.google.unavailable');
  else if (reason === 'busy') errorMsg = t('settings.tooManyRequests');

  return { loginUrl: `${BASE_URL}/login/google`, errorMsg };
}
