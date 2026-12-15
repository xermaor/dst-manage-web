import { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Button,
    Card,
    Divider,
    Input,
    Popconfirm,
    Select,
    Space,
    Table,
    Tag,
    Typography,
    Upload,
    type TableColumnsType,
    type UploadFile,
} from 'antd';
import { ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import styles from './LuaJitSetting.module.css';
import { useTranslation } from 'react-i18next';
import {
    getLuaJitReleases,
    getLuaJitStatus,
    installLuaJitFromCatalog,
    installLuaJitFromUrl,
    setLuaJitMode,
    uninstallLuaJit,
    uploadLuaJit,
} from '../../api/validated/luajit';
import type { LuaJitRelease, LuaJitStatus } from '../../lib/schemas';
import { getErrorText } from '../../lib/http';
import { message } from '../../lib/feedback';
import { ErrorState, LoadingState } from '../../components/ui/StateView';

export default function LuaJitSetting() {
    const { t } = useTranslation();
    const [status, setStatus] = useState<LuaJitStatus | null>(null);
    const [releases, setReleases] = useState<LuaJitRelease[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState(false);
    const [url, setUrl] = useState('');
    const [sha256, setSha256] = useState('');
    const [file, setFile] = useState<UploadFile | null>(null);

    const load = useCallback(async (refreshCatalog = false) => {
        setLoading(true);
        try {
            const [nextStatus, nextReleases] = await Promise.all([
                getLuaJitStatus(),
                getLuaJitReleases(refreshCatalog),
            ]);
            setStatus(nextStatus);
            setReleases(nextReleases);
            setError(null);
        } catch (err) {
            setError(getErrorText(err, t('luajit.load.error')));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        let cancelled = false;
        void Promise.resolve().then(() => {
            if (!cancelled) void load(false);
        });
        return () => {
            cancelled = true;
        };
    }, [load]);

    const runAction = async (action: () => Promise<LuaJitStatus>, successKey: string) => {
        setActionLoading(true);
        try {
            const nextStatus = await action();
            setStatus(nextStatus);
            message.success(t(successKey));
            return true;
        } catch (err) {
            message.error(getErrorText(err, t('luajit.action.error')));
            return false;
        } finally {
            setActionLoading(false);
        }
    };

    const handleUrlInstall = async () => {
        if (!url.trim() || !sha256.trim()) {
            message.warning(t('luajit.url.required'));
            return;
        }
        const ok = await runAction(
            () => installLuaJitFromUrl(url.trim(), sha256.trim()),
            'luajit.action.success',
        );
        if (ok) {
            setUrl('');
            setSha256('');
            await load(false);
        }
    };

    const handleUploadInstall = async () => {
        const originFile = file?.originFileObj;
        if (!originFile) {
            message.warning(t('luajit.upload.required'));
            return;
        }
        const ok = await runAction(() => uploadLuaJit(originFile), 'luajit.action.success');
        if (ok) {
            setFile(null);
            await load(false);
        }
    };

    const handleCatalogInstall = async (id: string) => {
        const ok = await runAction(() => installLuaJitFromCatalog(id), 'luajit.action.success');
        if (ok) await load(false);
    };

    const handleModeChange = async (mode: 'game' | 'luajit') => {
        const ok = await runAction(() => setLuaJitMode(mode), 'luajit.mode.success');
        if (ok) await load(false);
    };

    const handleUninstall = async () => {
        const ok = await runAction(() => uninstallLuaJit(), 'luajit.action.success');
        if (ok) await load(false);
    };

    const releaseColumns: TableColumnsType<LuaJitRelease> = [
        {
            title: t('luajit.release.version'),
            dataIndex: 'version',
            key: 'version',
        },
        {
            title: t('luajit.release.channel'),
            dataIndex: 'channel',
            key: 'channel',
            render: (value: string) => value || '—',
        },
        {
            title: t('luajit.release.sha256'),
            dataIndex: 'sha256',
            key: 'sha256',
            ellipsis: true,
        },
        {
            title: t('luajit.release.cached'),
            dataIndex: 'cached',
            key: 'cached',
            width: 110,
            render: (value: boolean) => (value ? <Tag color="success">{t('luajit.release.cached')}</Tag> : '—'),
        },
        {
            title: t('luajit.release.install'),
            key: 'action',
            width: 110,
            render: (_value, record) => (
                <Button
                    size="small"
                    type="primary"
                    loading={actionLoading}
                    disabled={!status?.supported}
                    onClick={() => void handleCatalogInstall(record.id)}
                >
                    {t('luajit.release.install')}
                </Button>
            ),
        },
    ];

    if (loading && !status) {
        return <LoadingState rows={6} />;
    }
    if (error && !status) {
        return <ErrorState description={error} onRetry={() => void load(false)} retryText={t('luajit.refresh')} />;
    }

    return (
        <Space orientation="vertical" size="middle" className={styles.stack}>
            <Space className={styles.header}>
                <Typography.Title level={4} className={styles.title}>
                    {t('luajit.title')}
                </Typography.Title>
                <Space>
                    <Button
                        icon={<ReloadOutlined />}
                        loading={loading}
                        onClick={() => void load(true)}
                    >
                        {t('luajit.releases.refresh')}
                    </Button>
                    <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(false)}>
                        {t('luajit.refresh')}
                    </Button>
                </Space>
            </Space>
            {error ? <Alert type="error" showIcon title={error} /> : null}
            {status && !status.supported ? (
                <Alert type="warning" showIcon title={t('luajit.unsupported', { reason: status.reason || 'unsupported' })} />
            ) : null}
            <Card title={t('luajit.status')}>
                <Space wrap size="large" orientation="vertical">
                    <Space wrap>
                        <Typography.Text strong>{t('luajit.installed')}:</Typography.Text>
                        {status?.installed
                            ? <Tag color="success">{t('luajit.installed')}</Tag>
                            : <Tag>{t('luajit.notInstalled')}</Tag>}
                        <Typography.Text strong>{t('luajit.version')}:</Typography.Text>
                        <Typography.Text>{status?.version || '—'}</Typography.Text>
                        <Typography.Text strong>{t('luajit.mode')}:</Typography.Text>
                        <Tag color={status?.mode === 'luajit' ? 'blue' : 'default'}>{status?.mode || 'game'}</Tag>
                        {status?.bin ? <Tag>bin {status.bin}</Tag> : null}
                    </Space>
                    <Space wrap>
                        <Select
                            className={styles.modeSelect}
                            value={status?.mode === 'luajit' ? 'luajit' : 'game'}
                            disabled={!status?.supported || actionLoading}
                            options={[
                                { value: 'game', label: t('luajit.mode.game') },
                                { value: 'luajit', label: t('luajit.mode.luajit') },
                            ]}
                            onChange={(value: 'game' | 'luajit') => void handleModeChange(value)}
                        />
                        <Typography.Text type="secondary">{t('luajit.switchMode')}</Typography.Text>
                        {status?.installed ? (
                            <Popconfirm
                                title={t('luajit.uninstall.confirm')}
                                okText={t('panel.y')}
                                cancelText={t('panel.n')}
                                onConfirm={() => void handleUninstall()}
                            >
                                <Button danger loading={actionLoading}>{t('luajit.uninstall')}</Button>
                            </Popconfirm>
                        ) : null}
                    </Space>
                </Space>
            </Card>
            <Card title={t('luajit.installUrl')}>
                <Space wrap className={styles.urlRow}>
                    <Input
                        className={styles.urlInput}
                        value={url}
                        onChange={(event) => setUrl(event.target.value)}
                        placeholder={t('luajit.url')}
                        disabled={!status?.supported || actionLoading}
                    />
                    <Input
                        className={styles.shaInput}
                        value={sha256}
                        onChange={(event) => setSha256(event.target.value)}
                        placeholder={t('luajit.sha256')}
                        disabled={!status?.supported || actionLoading}
                    />
                    <Button
                        type="primary"
                        loading={actionLoading}
                        disabled={!status?.supported}
                        onClick={() => void handleUrlInstall()}
                    >
                        {t('luajit.installUrl.submit')}
                    </Button>
                </Space>
                <Divider />
                <Space wrap>
                    <Upload
                        accept=".zip"
                        maxCount={1}
                        fileList={file ? [file] : []}
                        beforeUpload={(nextFile) => {
                            setFile(nextFile);
                            return false;
                        }}
                        onRemove={() => setFile(null)}
                    >
                        <Button icon={<UploadOutlined />} disabled={!status?.supported || actionLoading}>
                            {t('luajit.upload')}
                        </Button>
                    </Upload>
                    <Button
                        type="primary"
                        loading={actionLoading}
                        disabled={!status?.supported || !file}
                        onClick={() => void handleUploadInstall()}
                    >
                        {t('luajit.upload.submit')}
                    </Button>
                </Space>
            </Card>
            <Card title={t('luajit.releases')}>
                <Table<LuaJitRelease>
                    rowKey={(record) => record.id || record.sha256}
                    columns={releaseColumns}
                    dataSource={releases}
                    loading={loading}
                    pagination={{ pageSize: 10, showSizeChanger: false }}
                    locale={{ emptyText: t('luajit.release.empty') }}
                    scroll={{ x: 800 }}
                />
            </Card>
        </Space>
    );
}
