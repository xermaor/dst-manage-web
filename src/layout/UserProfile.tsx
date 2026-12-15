import { useEffect, useState } from 'react';
import { Button, Card, Form, Input, Skeleton } from 'antd';
import { message } from '../lib/feedback';
import { useTranslation } from 'react-i18next';
import PageShell from '../components/ui/PageShell';
import PageHeader from '../components/ui/PageHeader';
import { getCurrentUser } from '../api/validated/auth';
import { apiAction, getErrorText } from '../lib/http';
import { profileFormSchema } from '../lib/schemas';
import { useUserStore } from '../store/useUserStore';
import styles from './UserProfile.module.css';

interface ProfileFormValues {
    username: string;
    displayName: string;
    password?: string;
    photoURL?: string;
}

export default function UserProfile() {
    const { t } = useTranslation();
    const [form] = Form.useForm<ProfileFormValues>();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const fetchUser = useUserStore((state) => state.fetchUser);

    useEffect(() => {
        let active = true;
        void getCurrentUser()
            .then((user) => {
                if (!active) return;
                form.setFieldsValue({
                    username: user.username,
                    displayName: user.displayName ?? '',
                    photoURL: user.photoURL ?? '',
                    password: '',
                });
            })
            .catch((error) => {
                if (active) message.error(getErrorText(error));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [form]);

    const submit = async () => {
        try {
            const values = await form.validateFields();
            const parsed = profileFormSchema.safeParse(values);
            if (!parsed.success) {
                message.error(parsed.error.issues[0]?.message || t('userProfile.save.error'));
                return;
            }
            setSaving(true);
            await apiAction({
                method: 'POST',
                url: '/api/user',
                data: {
                    username: parsed.data.username,
                    displayName: parsed.data.displayName,
                    password: parsed.data.password,
                    photoURL: parsed.data.photoURL ?? '',
                },
            });
            message.success(t('userProfile.save.ok'));
            await fetchUser();
        } catch (error) {
            if (error && typeof error === 'object' && 'errorFields' in error) return;
            message.error(getErrorText(error, t('userProfile.save.error')));
        } finally {
            setSaving(false);
        }
    };

    return (
        <PageShell maxWidth="narrow">
            <PageHeader title={t('userProfile.title')} />
            <Card>
                <Skeleton loading={loading} active>
                    <Form form={form} layout="vertical" className={styles.form}>
                        <Form.Item label={t('init.photoURL')} name="photoURL">
                            <Input placeholder="https://..." />
                        </Form.Item>
                        <Form.Item
                            label={t('init.username')}
                            name="username"
                            rules={[{ required: true, message: t('userProfile.username.required') }]}
                        >
                            <Input autoComplete="username" />
                        </Form.Item>
                        <Form.Item
                            label={t('init.displayName')}
                            name="displayName"
                            rules={[{ required: true, message: t('userProfile.displayName.required') }]}
                        >
                            <Input />
                        </Form.Item>
                        <Form.Item
                            label={t('init.password')}
                            name="password"
                            rules={[{ required: true, message: t('userProfile.password.required') }]}
                        >
                            <Input.Password autoComplete="new-password" />
                        </Form.Item>
                        <Button type="primary" loading={saving} onClick={() => void submit()}>
                            {t('cluster.save')}
                        </Button>
                    </Form>
                </Skeleton>
            </Card>
        </PageShell>
    );
}
