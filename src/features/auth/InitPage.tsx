import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Skeleton, Typography } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ToggleTheme from '../../layout/ToggleTheme';
import { ToggleLanguage } from '../../layout/Language';
import { ApiError, api } from '../../shared/api/http';
import type { InitStatus } from '../../entities/auth/schemas';
import { message } from '../../lib/feedback';
import styles from './auth.module.css';

interface InitFormValues {
    username: string;
    password: string;
    displayName: string;
    photoURL?: string;
}

interface LoginResponse {
    username: string;
    displayName?: string | null;
    photoURL?: string | null;
}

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

export default function InitPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [form] = Form.useForm<InitFormValues>();
    const [checking, setChecking] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [errorText, setErrorText] = useState('');

    useEffect(() => {
        let active = true;
        void (async () => {
            try {
                const status = await api.get<InitStatus>('/api/v2/init');
                if (!active) return;
                if (status?.initialized) {
                    navigate('/login', { replace: true });
                    return;
                }
                setChecking(false);
            } catch {
                if (!active) return;
                // Unknown failure: still allow the operator to see the form.
                setChecking(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [navigate]);

    const onFinish = async (values: InitFormValues) => {
        setSubmitting(true);
        setErrorText('');
        try {
            const username = values.username.trim();
            await api.post('/api/v2/init', {
                username,
                password: values.password,
                displayName: values.displayName.trim(),
                photoURL: values.photoURL?.trim() || undefined,
            });
            const data = await api.post<LoginResponse>('/api/v2/auth/login', {
                username,
                password: values.password,
            });
            localStorage.setItem('token', data.username);
            localStorage.setItem('user', JSON.stringify(data));
            message.success(t('begin.end.title'));
            navigate('/dashboard', { replace: true });
        } catch (error) {
            if (
                error instanceof ApiError &&
                (error.status === 409 || error.errorCode === 'ERR_ALREADY_INITIALIZED')
            ) {
                const text = describeError(error, t('begin.init.error'));
                message.warning(text);
                navigate('/login', { replace: true });
                return;
            }
            const text = describeError(error, t('begin.init.error'));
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
                    <Skeleton active paragraph={{ rows: 6 }} />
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
            <div className={`${styles.card} ${styles.cardWide} motion-fade-in`}>
                <div className={styles.brand}>
                    <div className={styles.logo}>D</div>
                    <Typography.Title level={3} className={styles.title}>
                        {t('begin.welcome.title')}
                    </Typography.Title>
                    <Typography.Text type="secondary">{t('begin.register.title')}</Typography.Text>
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
                            autoComplete="new-password"
                            prefix={<LockOutlined />}
                            placeholder={t('init.password.placeholder')}
                            maxLength={20}
                        />
                    </Form.Item>
                    <Form.Item
                        name="displayName"
                        label={t('init.displayName')}
                        rules={[{ required: true, whitespace: true, message: t('init.displayName.required') }]}
                    >
                        <Input placeholder={t('init.displayName.placeholder')} />
                    </Form.Item>
                    <Form.Item
                        name="photoURL"
                        label={t('init.photoURL')}
                    >
                        <Input placeholder={t('init.photoURL.placeholder')} />
                    </Form.Item>
                    <div className={styles.actionsRow}>
                        <Button onClick={() => navigate('/login')} disabled={submitting}>
                            {t('web.login')}
                        </Button>
                        <Button type="primary" htmlType="submit" loading={submitting}>
                            {t('init.go')}
                        </Button>
                    </div>
                </Form>
            </div>
        </div>
    );
}
