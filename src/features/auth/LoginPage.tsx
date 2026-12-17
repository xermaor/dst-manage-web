import { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, Skeleton, Typography } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ToggleTheme from '../../layout/ToggleTheme';
import { ToggleLanguage } from '../../layout/Language';
import { ApiError, api } from '../../shared/api/http';
import type { InitStatus, UserInfo } from '../../entities/auth/schemas';
import { message } from '../../lib/feedback';
import DstEmblem from '../../shared/ui/DstEmblem';
import styles from './auth.module.css';

interface LoginFormValues {
    username: string;
    password: string;
    remember?: boolean;
}

interface LoginResponse {
    username: string;
    displayName?: string | null;
    photoURL?: string | null;
}

const REMEMBERED_USERNAME_KEY = 'remembered-username';
const LEGACY_REMEMBERED_KEY = 'remembered-credentials';

function describeError(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        if (error.errorCode && !error.errorCode.startsWith('ERR_HTTP_')) {
            return `${error.message} (${error.errorCode})`;
        }
        return error.message || fallback;
    }
    if (error instanceof Error && error.message) return error.message;
    return fallback;
}

function safeTarget(from: unknown, returnTo: string | null): string {
    if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) return from;
    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) return returnTo;
    return '/room';
}

export default function LoginPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const [form] = Form.useForm<LoginFormValues>();
    const [checking, setChecking] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [errorText, setErrorText] = useState('');

    const stateFrom = location.state &&
        typeof location.state === 'object' &&
        'from' in location.state &&
        typeof location.state.from === 'string'
        ? location.state.from
        : undefined;
    const returnTo = searchParams.get('returnTo');

    useEffect(() => {
        let active = true;

        void (async () => {
            try {
                const status = await api.get<InitStatus>('/api/v2/init');
                if (!active) return;
                if (status?.initialized === false) {
                    navigate('/init', { replace: true });
                    return;
                }
            } catch {
                // Unknown failure: allow the operator to sign in and surface the error there.
            }

            try {
                await api.get<UserInfo>('/api/v2/user');
                if (active) {
                    navigate(safeTarget(stateFrom, returnTo), { replace: true });
                    return;
                }
            } catch {
                // Not signed in yet; continue to render the form.
            }
            if (active) setChecking(false);
        })();

        return () => {
            active = false;
        };
    }, [navigate, returnTo, stateFrom]);

    useEffect(() => {
        localStorage.removeItem(LEGACY_REMEMBERED_KEY);
        const rememberedUsername = localStorage.getItem(REMEMBERED_USERNAME_KEY);
        if (rememberedUsername) {
            form.setFieldsValue({ username: rememberedUsername, remember: true });
        }
    }, [form]);

    const onFinish = async (values: LoginFormValues) => {
        setSubmitting(true);
        setErrorText('');
        try {
            const username = values.username.trim();
            const data = await api.post<LoginResponse>('/api/v2/auth/login', {
                username,
                password: values.password,
            });
            localStorage.removeItem(LEGACY_REMEMBERED_KEY);
            if (values.remember) {
                localStorage.setItem(REMEMBERED_USERNAME_KEY, username);
            } else {
                localStorage.removeItem(REMEMBERED_USERNAME_KEY);
            }
            localStorage.setItem('token', data.username);
            localStorage.setItem('user', JSON.stringify(data));
            navigate(safeTarget(stateFrom, returnTo), { replace: true });
        } catch (error) {
            const text = describeError(error, t('login.failed'));
            setErrorText(text);
            message.error(text);
        } finally {
            setSubmitting(false);
        }
    };

    if (checking) {
        return (
            <div className={styles.page}>
                <div className={styles.loading}>
                    <Skeleton active paragraph={{ rows: 5 }} />
                </div>
            </div>
        );
    }

    return (
        <div className={styles.page}>
            <div className={styles.toolbar}>
                <ToggleLanguage />
                <ToggleTheme />
            </div>
            <div className={`${styles.card} motion-fade-in`}>
                <div className={styles.brand}>
                    <div className={styles.logo}><DstEmblem size={30}/></div>
                    <Typography.Title level={2} className={styles.title}>
                        {t('loginTitle')}
                    </Typography.Title>
                    <Typography.Text type="secondary">{t('web.title')}</Typography.Text>
                </div>
                {errorText ? (
                    <Alert
                        type="error"
                        showIcon
                        title={errorText}
                        className={styles.errorAlert}
                    />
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
                        rules={[{ required: true, whitespace: true, message: t('init.username.required') }]}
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
                    <span title={t('login.forgotPassword.tooltip')}>
                        {t('login.forgotPassword.button')}
                    </span>
                </Typography.Paragraph>
            </div>
        </div>
    );
}
