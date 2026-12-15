import { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, Typography } from 'antd';
import { message } from '../../lib/feedback';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ToggleTheme from '../../layout/ToggleTheme';
import { ToggleLanguage } from '../../layout/Language';
import { isFirstInit, login } from '../../api/validated/auth';
import { getErrorText } from '../../lib/http';
import { loginFormSchema, type LoginFormValues } from '../../lib/schemas';
import './index.css';
import styles from './index.module.css';

interface RememberedCredentials {
    username: string;
    password: string;
}

function encodeCredentials(credentials: RememberedCredentials): string {
    return btoa(JSON.stringify(credentials));
}

function decodeCredentials(encoded: string): RememberedCredentials | null {
    try {
        const parsed = JSON.parse(atob(encoded)) as RememberedCredentials;
        return parsed && typeof parsed.username === 'string' ? parsed : null;
    } catch {
        return null;
    }
}

export default function Login() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [form] = Form.useForm<LoginFormValues>();
    const [checkingInit, setCheckingInit] = useState(true);
    const [isFirstTime, setIsFirstTime] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorText, setErrorText] = useState('');

    useEffect(() => {
        let active = true;
        void isFirstInit()
            .then((first) => {
                if (active) setIsFirstTime(first);
            })
            .catch(() => {
                if (active) setIsFirstTime(false);
            })
            .finally(() => {
                if (active) setCheckingInit(false);
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const remembered = localStorage.getItem('remembered-credentials');
        if (!remembered) return;
        const credentials = decodeCredentials(remembered);
        if (credentials) {
            form.setFieldsValue({ ...credentials, remember: true });
        } else {
            localStorage.removeItem('remembered-credentials');
        }
    }, [form]);

    const onFinish = async (values: LoginFormValues) => {
        const parsed = loginFormSchema.safeParse(values);
        if (!parsed.success) {
            message.error(parsed.error.issues[0]?.message || t('login.failed'));
            return;
        }
        setSubmitting(true);
        setErrorText('');
        try {
            const data = await login(parsed.data);
            if (values.remember) {
                localStorage.setItem(
                    'remembered-credentials',
                    encodeCredentials({ username: values.username, password: values.password }),
                );
            } else {
                localStorage.removeItem('remembered-credentials');
            }
            localStorage.setItem('token', data.username);
            localStorage.setItem('user', JSON.stringify(data));
            const returnTo = searchParams.get('returnTo');
            navigate(returnTo && returnTo.startsWith('/') ? returnTo : '/dashboard', { replace: true });
        } catch (error) {
            const text = getErrorText(error, t('login.failed'));
            setErrorText(text);
            message.error(text);
        } finally {
            setSubmitting(false);
        }
    };

    if (checkingInit) return null;
    if (isFirstTime) return <Navigate to="/init" replace />;

    return (
        <div className="auth-page">
            <div className="auth-toolbar">
                <ToggleLanguage />
                <ToggleTheme />
            </div>
            <div className="auth-card motion-fade-in">
                <div className="auth-brand">
                    <div className="auth-logo">D</div>
                    <Typography.Title level={2} className={styles.title}>
                        {t('loginTitle')}
                    </Typography.Title>
                    <Typography.Text type="secondary">{t('web.title')}</Typography.Text>
                </div>
                {errorText ? (
                    <Alert type="error" showIcon title={errorText} className={styles.errorAlert} />
                ) : null}
                <Form
                    form={form}
                    layout="vertical"
                    requiredMark={false}
                    onFinish={(values) => void onFinish(values)}
                    size="large"
                >
                    <Form.Item
                        name="username"
                        label={t('init.username')}
                        rules={[{ required: true, message: t('init.username.required') }]}
                    >
                        <Input
                            autoComplete="username"
                            prefix={<UserOutlined />}
                            placeholder={t('init.username.placeholder')}
                        />
                    </Form.Item>
                    <Form.Item
                        name="password"
                        label={t('init.password')}
                        rules={[{ required: true, message: t('init.password.required') }]}
                    >
                        <Input.Password
                            autoComplete="current-password"
                            prefix={<LockOutlined />}
                            placeholder={t('init.password.placeholder')}
                        />
                    </Form.Item>
                    <Form.Item name="remember" valuePropName="checked" className={styles.rememberItem}>
                        <Checkbox>
                            <span title={t('login.remember.tooltip')}>{t('login.remember.me')}</span>
                        </Checkbox>
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block loading={submitting}>
                        {t('web.login')}
                    </Button>
                </Form>
                <Typography.Paragraph type="secondary" className={styles.forgotPassword}>
                    <span title={t('login.forgotPassword.tooltip')}>{t('login.forgotPassword.button')}</span>
                </Typography.Paragraph>
            </div>
        </div>
    );
}
