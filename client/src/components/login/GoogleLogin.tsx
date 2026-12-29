import { Alert, Divider, Spin } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useGoogleLogin from '@/hooks/login/useGoogleLogin';

// utils
import { GOOGLE_CLIENT_ID } from '@/utils/googleIdentity';

function GoogleLoginButton(): React.JSX.Element {
  const { buttonRef, loading, errorMsg } = useGoogleLogin();
  const { t } = useTranslation();

  return (
    <div>
      <Divider plain>{t('auth.google.or')}</Divider>
      {errorMsg && <Alert title={errorMsg} type="error" showIcon style={styles.alert} />}
      <Spin spinning={loading}>
        <div ref={buttonRef} style={styles.button} />
      </Spin>
    </div>
  );
}

/** Google's own button, for both logging in and registering. Not shown until a client ID is configured. */
export default function GoogleLogin(): React.JSX.Element | null {
  return GOOGLE_CLIENT_ID ? <GoogleLoginButton /> : null;
}

const styles: { [key: string]: React.CSSProperties } = {
  alert: { marginBottom: '16px' },
  // The height of Google's button, so the card does not jump. The colour scheme keeps its frame see-through in dark mode
  button: { display: 'flex', justifyContent: 'center', minHeight: '44px', colorScheme: 'light' },
};
