import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Card, Form, InputNumber, Skeleton, Switch } from 'antd';
import { message } from '../../../lib/feedback';
import { SaveOutlined } from '@ant-design/icons';
import {
    getBackupSnapshotSetting,
    saveBackupSnapshotSetting,
} from '../../../api/validated/backup';
import { getErrorText } from '../../../lib/http';
import type { BackupSnapshotSetting } from '../../../lib/schemas';
import styles from './index.module.css';

interface SnapshotFormValues {
    enable?: boolean;
    isCSave?: boolean;
    interval?: number;
    maxSnapshots?: number;
}

export default function SnapshotBackup() {
    const { t } = useTranslation();
    const [form] = Form.useForm<SnapshotFormValues>();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        void getBackupSnapshotSetting()
            .then((setting) => {
                if (!active) return;
                form.setFieldsValue({
                    enable: Boolean(setting.enable),
                    isCSave: Boolean(setting.isCSave),
                    interval: setting.interval || 36,
                    maxSnapshots: setting.maxSnapshots || 6,
                });
            })
            .catch((err) => {
                if (active) setError(getErrorText(err, t('backup.snapshotBackup.fetch.error')));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [form, t]);

    const save = async () => {
        try {
            const values = await form.validateFields();
            setSaving(true);
            await saveBackupSnapshotSetting(values as BackupSnapshotSetting);
            message.success(t('backup.save.ok'));
        } catch (err) {
            if (err && typeof err === 'object' && 'errorFields' in err) return;
            message.error(getErrorText(err, t('backup.save.error')));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <Alert title={t('backup.tips2')} type="warning" showIcon className={styles.alertSpacingSm} />
            <Alert title={t('backup.tips3')} type="info" showIcon className={styles.alertSpacingMd} />
            {error ? <Alert type="error" showIcon title={error} className={styles.alertSpacingMd} /> : null}
            <Card>
                <Skeleton loading={loading} active>
                    <Form
                        form={form}
                        layout="vertical"
                        className={styles.form}
                        initialValues={{ interval: 36, maxSnapshots: 6 }}
                    >
                        <Form.Item label={t('backup.snapshotBackup.enable')} name="enable" valuePropName="checked">
                            <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')} />
                        </Form.Item>
                        <Form.Item
                            label={t('backup.snapshotBackup.c_save()')}
                            name="isCSave"
                            valuePropName="checked"
                            tooltip={t('backup.snapshotBackup.c_save.tooltip')}
                        >
                            <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')} />
                        </Form.Item>
                        <Form.Item label={t('backup.snapshotBackup.interval')} name="interval">
                            <InputNumber
                                className={styles.fullWidth}
                                min={1}
                                suffix={t('backup.snapshotBackup.interval.minute')}
                                placeholder={t('setting.detectionInterval.placeholder')}
                            />
                        </Form.Item>
                        <Form.Item label={t('backup.snapshotBackup.maxSnapshots')} name="maxSnapshots">
                            <InputNumber
                                className={styles.fullWidth}
                                min={1}
                                placeholder={t('backup.snapshotBackup.maxSnapshots.placeholder')}
                            />
                        </Form.Item>
                        <Form.Item label={t('backup.snapshotBackup.action')}>
                            <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void save()}>
                                {t('backup.save')}
                            </Button>
                        </Form.Item>
                    </Form>
                </Skeleton>
            </Card>
        </div>
    );
}
