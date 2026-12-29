import { Button, Input, Form, Alert, Typography, Card } from 'antd';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MailOutlined, LockOutlined } from '@ant-design/icons';
import useRegister from '@/hooks/register/useRegister';
import GoogleLogin from '@/components/login/GoogleLogin';
import D20Icon from '@/components/global/D20Icon';

const { Title, Text } = Typography;

export default function Register() {
  const { registerForm, loading, errorMsg, submitRegisterData } = useRegister();
  const { t } = useTranslation();

  return (
    <div style={styles.page}>
      <div style={styles.backgroundGlow} />

      <Card style={styles.card} bordered={false}>
        <div style={styles.header}>
          <div style={styles.logoBadge}>
            <D20Icon style={styles.logoIcon} />
          </div>
          <Title level={2} style={styles.title}>
            {t('auth.registerTitle')}
          </Title>
          <Text style={styles.subtitle}>{t('auth.registerSubtitle')}</Text>
        </div>

        {errorMsg && (
          <Alert
            message={errorMsg}
            type="error"
            showIcon
            style={styles.alert}
          />
        )}

        <Form
          form={registerForm}
          layout="vertical"
          onFinish={submitRegisterData}
          requiredMark={false}
          style={styles.form}
        >
          <Form.Item
            name="email"
            label={<span style={styles.label}>{t('auth.emailLabel')}</span>}
            rules={[
              { required: true, message: t('global.fieldRequired') },
              { type: 'email', message: t('global.invalidEmail') },
            ]}
          >
            <Input
              prefix={<MailOutlined style={styles.inputIcon} />}
              placeholder={t('auth.emailPlaceholder')}
              size="large"
              style={styles.input}
            />
          </Form.Item>

          <Form.Item
            name="password"
            label={<span style={styles.label}>{t('auth.passwordLabel')}</span>}
            rules={[
              { required: true, message: t('global.fieldRequired') },
              { min: 8, message: t('global.passwordMin') },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={styles.inputIcon} />}
              placeholder={t('auth.passwordPlaceholder')}
              size="large"
              style={styles.input}
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label={<span style={styles.label}>{t('auth.confirmPasswordLabel')}</span>}
            dependencies={['password']}
            rules={[
              { required: true, message: t('global.fieldRequired') },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error(t('auth.passwordMismatch')));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={styles.inputIcon} />}
              placeholder={t('auth.confirmPasswordPlaceholder')}
              size="large"
              style={styles.input}
            />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            loading={loading}
            size="large"
            block
            style={styles.submitButton}
          >
            {t('auth.inscribeMe')}
          </Button>
        </Form>

        <GoogleLogin />

        <div style={styles.footer}>
          <Text style={styles.footerText}>
            {t('auth.alreadyHaveAccount')}{' '}
            <Link to="/login" style={styles.footerLink}>
              {t('auth.loginHere')}
            </Link>
          </Text>
        </div>
      </Card>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  page: {
    width: '100%',
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'var(--color-page)',
    padding: '24px',
    position: 'relative',
    overflow: 'hidden',
  },
  backgroundGlow: {
    position: 'absolute',
    width: '600px',
    height: '600px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(var(--color-crimson-rgb), 0.12) 0%, rgba(var(--color-page-rgb), 0) 70%)',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
  },
  card: {
    width: '100%',
    maxWidth: '460px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border-strong)',
    borderRadius: '16px',
    boxShadow: '0 12px 40px rgba(var(--color-shadow-rgb), 0.27), 0 0 1px 1px rgba(var(--color-crimson-rgb), 0.2)',
    padding: '12px 8px',
  },
  header: {
    textAlign: 'center',
    marginBottom: '28px',
  },
  logoBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '54px',
    height: '54px',
    borderRadius: '12px',
    background: 'var(--color-crimson)',
    marginBottom: '16px',
    boxShadow: '0 6px 16px rgba(var(--color-crimson-rgb), 0.3)',
  },
  logoIcon: {
    fontSize: '26px',
    color: '#F4EBD3',
  },
  title: {
    margin: '0 0 8px',
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-display)',
    fontSize: '38px',
  },
  subtitle: {
    color: 'var(--color-ink-muted)',
    fontSize: '14px',
  },
  alert: {
    marginBottom: '20px',
    borderRadius: '8px',
    background: 'rgba(var(--color-error-rgb), 0.15)',
    border: '1px solid var(--color-error)',
  },
  form: {
    marginTop: '8px',
  },
  label: {
    color: 'var(--color-ink-soft)',
    fontSize: '14px',
    fontFamily: 'var(--font-body)',
    letterSpacing: '0.5px',
  },
  input: {
    borderRadius: '8px',
    background: 'var(--color-surface-alt)',
    borderColor: 'var(--color-border-strong)',
  },
  inputIcon: {
    color: 'var(--color-bronze)',
    marginRight: '6px',
  },
  submitButton: {
    marginTop: '12px',
    height: '46px',
    fontSize: '15px',
    letterSpacing: '1px',
    fontFamily: 'var(--font-body)',
    boxShadow: '0 4px 16px rgba(var(--color-crimson-rgb), 0.4)',
  },
  footer: {
    textAlign: 'center',
    marginTop: '24px',
    paddingTop: '16px',
    borderTop: '1px solid var(--color-border)',
  },
  footerText: {
    color: 'var(--color-ink-subtle)',
    fontSize: '14px',
  },
  footerLink: {
    color: 'var(--color-crimson)',
    fontWeight: 600,
    marginLeft: '4px',
  },
};
