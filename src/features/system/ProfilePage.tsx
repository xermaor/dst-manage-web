import { tr } from "../../shared/i18n/tr.ts";
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Avatar, Button, Card, Form, Input, Space, Typography } from 'antd';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { describeSystemError } from '../../entities/system/helpers';
import { changePassword, fetchUserProfile, systemKeys, updateUserProfile, } from '../../entities/system/api';
import { useUserStore } from '../../store/useUserStore';
import styles from './system.module.css';
interface ProfileFormValues {
    username: string;
    displayName: string;
    photoURL?: string;
}
interface PasswordFormValues {
    newPassword: string;
    confirmPassword: string;
}
export default function ProfilePage() {
    const [profileForm] = Form.useForm<ProfileFormValues>();
    const [passwordForm] = Form.useForm<PasswordFormValues>();
    const [savingProfile, setSavingProfile] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    const [profileError, setProfileError] = useState<string | null>(null);
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const profileQuery = useQuery({
        queryKey: systemKeys.profile,
        queryFn: fetchUserProfile,
        staleTime: 0,
        retry: false,
        refetchOnWindowFocus: false,
    });
    const profile = profileQuery.data;
    const loadError = describeSystemError(profileQuery.error, tr("\u52A0\u8F7D\u8D26\u6237\u4FE1\u606F\u5931\u8D25"));
    useEffect(() => {
        if (!profile)
            return;
        profileForm.setFieldsValue({
            username: profile.username,
            displayName: profile.displayName,
            photoURL: profile.photoURL,
        });
    }, [profile, profileForm]);
    const photoDraft = Form.useWatch('photoURL', profileForm) ?? '';
    const nameDraft = Form.useWatch('displayName', profileForm) ?? '';
    const usernameDraft = Form.useWatch('username', profileForm) ?? '';
    const submitProfile = async () => {
        let values: ProfileFormValues;
        try {
            values = await profileForm.validateFields();
        }
        catch {
            return;
        }
        const username = values.username.trim();
        const displayName = values.displayName.trim();
        const photoURL = (values.photoURL ?? '').trim();
        if (!username) {
            profileForm.setFields([{ name: 'username', errors: [tr("\u8BF7\u8F93\u5165\u7528\u6237\u540D")] }]);
            return;
        }
        setSavingProfile(true);
        setProfileError(null);
        try {
            await updateUserProfile({ username, displayName, photoURL });
            message.success(tr("\u8D26\u6237\u4FE1\u606F\u5DF2\u4FDD\u5B58"));
            await profileQuery.refetch();
            void useUserStore.getState().fetchUser();
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u4FDD\u5B58\u8D26\u6237\u4FE1\u606F\u5931\u8D25")).message;
            setProfileError(text);
            message.error(text);
        }
        finally {
            setSavingProfile(false);
        }
    };
    const submitPassword = async () => {
        let values: PasswordFormValues;
        try {
            values = await passwordForm.validateFields();
        }
        catch {
            return;
        }
        setChangingPassword(true);
        setPasswordError(null);
        try {
            await changePassword(values.newPassword);
            message.success(tr("\u5BC6\u7801\u5DF2\u4FEE\u6539\uFF0C\u8BF7\u59A5\u5584\u4FDD\u5B58\u65B0\u5BC6\u7801"));
            passwordForm.resetFields();
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u4FEE\u6539\u5BC6\u7801\u5931\u8D25")).message;
            setPasswordError(text);
            message.error(text);
        }
        finally {
            setChangingPassword(false);
        }
    };
    return (<div className={styles.page}>
            <PageHeader title={tr("\u8D26\u6237\u8D44\u6599")} description={tr("\u4FEE\u6539\u767B\u5F55\u7528\u6237\u540D\u3001\u663E\u793A\u540D\u79F0\u3001\u5934\u50CF\u5730\u5740\u4EE5\u53CA\u767B\u5F55\u5BC6\u7801\u3002")}/>

            {profileQuery.isLoading && !profile ? (<StateView status="loading" rows={5}/>) : profileQuery.isError && !profile ? (<StateView status="error" title={tr("\u52A0\u8F7D\u8D26\u6237\u4FE1\u606F\u5931\u8D25")} description={loadError.message} requestId={loadError.requestId} onRetry={() => void profileQuery.refetch()}/>) : (<div className={styles.cardsGrid}>
                    <Card title={tr("\u57FA\u672C\u4FE1\u606F")} size="small" extra={<Button size="small" onClick={() => void profileQuery.refetch()} loading={profileQuery.isFetching}>{tr("\u5237\u65B0")}</Button>}>
                        <div className={styles.stack}>
                            <Space size={12} align="center">
                                <Avatar size={64} src={photoDraft || undefined}>
                                    {(nameDraft || usernameDraft || '?').slice(0, 1)}
                                </Avatar>
                                <div className={styles.listMeta}>
                                    <Typography.Text strong>{nameDraft || usernameDraft || tr("\u672A\u547D\u540D\u7528\u6237")}</Typography.Text>
                                    <span className={styles.muted}>{tr("\u5934\u50CF\u9884\u89C8")}</span>
                                </div>
                            </Space>

                            {profileError ? (<Alert type="error" showIcon closable title={tr("\u4FDD\u5B58\u5931\u8D25")} description={profileError} onClose={() => setProfileError(null)}/>) : null}

                            <Form form={profileForm} layout="vertical" requiredMark>
                                <Form.Item label={tr("\u7528\u6237\u540D")} name="username" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165\u7528\u6237\u540D") }]}>
                                    <Input autoComplete="username" placeholder={tr("\u767B\u5F55\u7528\u6237\u540D")}/>
                                </Form.Item>
                                <Form.Item label={tr("\u663E\u793A\u540D\u79F0")} name="displayName" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165\u663E\u793A\u540D\u79F0") }]}>
                                    <Input placeholder={tr("\u663E\u793A\u5728\u9762\u677F\u4E2D\u7684\u540D\u79F0")}/>
                                </Form.Item>
                                <Form.Item label={tr("\u5934\u50CF\u5730\u5740 (photoURL)")} name="photoURL" extra={tr("\u53EF\u586B\u5199\u56FE\u7247 URL\uFF0C\u7559\u7A7A\u5219\u4F7F\u7528\u540D\u79F0\u9996\u5B57\u4F5C\u4E3A\u5934\u50CF\u3002")}>
                                    <Input placeholder="https://..."/>
                                </Form.Item>
                                <Button type="primary" loading={savingProfile} onClick={() => void submitProfile()}>{tr("\u4FDD\u5B58\u57FA\u672C\u4FE1\u606F")}</Button>
                            </Form>
                        </div>
                    </Card>

                    <Card title={tr("\u4FEE\u6539\u5BC6\u7801")} size="small">
                        <div className={styles.stack}>
                            <Alert type="info" showIcon title={tr("\u4FEE\u6539\u540E\u8BF7\u4F7F\u7528\u65B0\u5BC6\u7801\u91CD\u65B0\u767B\u5F55")} description={tr("\u5F53\u524D\u63A5\u53E3\u672A\u8981\u6C42\u9A8C\u8BC1\u65E7\u5BC6\u7801\uFF0C\u4FEE\u6539\u6210\u529F\u540E\u7ACB\u5373\u751F\u6548\uFF0C\u8BF7\u59A5\u5584\u4FDD\u7BA1\u65B0\u5BC6\u7801\u3002")}/>
                            {passwordError ? (<Alert type="error" showIcon closable title={tr("\u4FEE\u6539\u5BC6\u7801\u5931\u8D25")} description={passwordError} onClose={() => setPasswordError(null)}/>) : null}
                            <Form form={passwordForm} layout="vertical" requiredMark>
                                <Form.Item label={tr("\u65B0\u5BC6\u7801")} name="newPassword" rules={[
                { required: true, message: tr("\u8BF7\u8F93\u5165\u65B0\u5BC6\u7801") },
                { min: 6, message: tr("\u65B0\u5BC6\u7801\u957F\u5EA6\u81F3\u5C11 6 \u4F4D") },
            ]}>
                                    <Input.Password autoComplete="new-password" placeholder={tr("\u8F93\u5165\u65B0\u5BC6\u7801")}/>
                                </Form.Item>
                                <Form.Item label={tr("\u786E\u8BA4\u65B0\u5BC6\u7801")} name="confirmPassword" dependencies={['newPassword']} rules={[
                { required: true, message: tr("\u8BF7\u518D\u6B21\u8F93\u5165\u65B0\u5BC6\u7801") },
                ({ getFieldValue }) => ({
                    validator(_rule, value: string | undefined) {
                        if (!value || getFieldValue('newPassword') === value) {
                            return Promise.resolve();
                        }
                        return Promise.reject(new Error(tr("\u4E24\u6B21\u8F93\u5165\u7684\u65B0\u5BC6\u7801\u4E0D\u4E00\u81F4")));
                    },
                }),
            ]}>
                                    <Input.Password autoComplete="new-password" placeholder={tr("\u518D\u6B21\u8F93\u5165\u65B0\u5BC6\u7801")}/>
                                </Form.Item>
                                <Button type="primary" danger loading={changingPassword} onClick={() => void submitPassword()}>{tr("\u4FEE\u6539\u5BC6\u7801")}</Button>
                            </Form>
                        </div>
                    </Card>
                </div>)}
        </div>);
}
