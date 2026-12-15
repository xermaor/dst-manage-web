import { useEffect, useState } from 'react';
import { Button, Form, Select, Typography } from 'antd';
import { message } from '../../lib/feedback';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Welcome from './component/Welcome.tsx';
import Register from './component/Register.tsx';
import { initFirst, login } from '../../api/validated/auth';
import { getErrorText } from '../../lib/http';
import { LANGUAGES } from '../../layout/Language.tsx';
import '../Login/index.css';

interface InitFormValues {
    username: string;
    password: string;
    displayName?: string;
    photoURL?: string;
}

export default function Begin() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [form] = Form.useForm<InitFormValues>();
    const [current, setCurrent] = useState(0);
    const [submitting, setSubmitting] = useState(false);

    const changeLanguage = (lng: string) => {
        localStorage.setItem('language', lng);
        void i18n.changeLanguage(lng);
    };

    const next = async () => {
        try {
            await form.validateFields();
        } catch (err) {
            const firstError = (err as { errorFields?: Array<{ errors: string[] }> }).errorFields?.[0]?.errors?.[0];
            if (firstError) message.error(firstError);
            return;
        }
        if (current === 0) {
            setCurrent(1);
            return;
        }
        const values = form.getFieldsValue();
        setSubmitting(true);
        try {
            await initFirst({
                username: values.username,
                password: values.password,
                displayName: values.displayName,
                photoURL: values.photoURL,
            });
            const data = await login({ username: values.username, password: values.password });
            localStorage.setItem('token', data.username);
            localStorage.setItem('user', JSON.stringify(data));
            navigate('/dashboard', { replace: true });
        } catch (error) {
            message.error(getErrorText(error, t('begin.init.error')));
        } finally {
            setSubmitting(false);
        }
    };

    useEffect(() => {
        document.title = t('web.title');
    }, [t]);

    return (
        <div className="auth-page">
            <div className="auth-card motion-fade-in" style={{ width: 'min(460px, 100%)' }}>
                <div className="auth-brand">
                    <Typography.Title level={3} style={{ margin: 0 }}>
                        {t('begin.welcome.title')}
                    </Typography.Title>
                </div>
                {current < 1 ? <Welcome /> : <Register form={form} />}
                <div
                    style={{
                        marginTop: 24,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                    }}
                >
                    <div>
                        {current > 0 && (
                            <Button onClick={() => setCurrent(current - 1)} disabled={submitting}>
                                {t('init.previous')}
                            </Button>
                        )}
                        {current === 0 && (
                            <Select
                                value={i18n.resolvedLanguage}
                                onChange={changeLanguage}
                                options={LANGUAGES}
                                fieldNames={{ value: 'key', label: 'label' }}
                                style={{ width: 120 }}
                                aria-label="language"
                            />
                        )}
                    </div>
                    <Button type="primary" onClick={() => void next()} loading={submitting}>
                        {current === 1 ? t('init.go') : t('init.next')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
