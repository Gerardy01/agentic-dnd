import { useEffect, useRef, useState, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// stores
import useThemeStore from '@/stores/useThemeStore';

// api
import { authApi } from '@/api';

// utils
import { loadGoogleIdentity, onGoogleCredential } from '@/utils/googleIdentity';

/** Google draws its button at most this wide, in pixels */
const MAX_BUTTON_WIDTH = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_TOO_MANY_REQUESTS = 429;

interface UseGoogleLoginReturn {
  buttonRef: RefObject<HTMLDivElement | null>;
  loading: boolean;
  errorMsg: string;
}

export default function useGoogleLogin(): UseGoogleLoginReturn {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const mode = useThemeStore((state) => state.mode);

  const buttonRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(
    () =>
      onGoogleCredential(async (credential) => {
        setLoading(true);
        setErrorMsg('');

        const [error, data] = await authApi.loginWithGoogle({ credential });
        setLoading(false);

        if (error) {
          if (error.status === HTTP_UNAUTHORIZED) setErrorMsg(t('auth.google.rejected'));
          else if (error.status === HTTP_TOO_MANY_REQUESTS) setErrorMsg(t('settings.tooManyRequests'));
          else setErrorMsg(t('auth.google.unavailable'));
          return;
        }

        navigate(
          `/verification?token=${encodeURIComponent(data.verificationToken)}&email=${encodeURIComponent(data.email)}`
        );
      }),
    [navigate, t]
  );

  useEffect(() => {
    let isCurrent = true;

    loadGoogleIdentity(i18n.language)
      .then((identity) => {
        const holder = buttonRef.current;
        if (!isCurrent || !holder) return;

        holder.replaceChildren();
        identity.renderButton(holder, {
          type: 'standard',
          theme: mode === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          logo_alignment: 'center',
          width: Math.min(MAX_BUTTON_WIDTH, holder.clientWidth),
        });
      })
      .catch(() => {
        if (isCurrent) setErrorMsg(t('auth.google.unavailable'));
      });

    return () => {
      isCurrent = false;
    };
  }, [mode, i18n.language, t]);

  return { buttonRef, loading, errorMsg };
}
