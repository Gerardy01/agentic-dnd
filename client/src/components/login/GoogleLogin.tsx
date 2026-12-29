import { Alert, Button, Divider } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useGoogleLogin from '@/hooks/login/useGoogleLogin';

// components
import GoogleIcon from '@/components/global/GoogleIcon';

/** For both logging in and registering. */
export default function GoogleLogin(): React.JSX.Element {
  const { loginUrl, errorMsg } = useGoogleLogin();
  const { t } = useTranslation();

  return (
    <div>
      <Divider plain>{t('auth.google.or')}</Divider>
      {errorMsg && <Alert title={errorMsg} type="error" showIcon style={styles.alert} />}
      <Button href={loginUrl} icon={<GoogleIcon />} size="large" block style={styles.button}>
        {t('auth.google.continue')}
      </Button>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  alert: { marginBottom: '16px' },
  button: { height: '46px', borderRadius: '8px', fontFamily: 'var(--font-body)' },
};
