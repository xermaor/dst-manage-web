import { useTranslation } from 'react-i18next';
import { Button, Card, Descriptions, Space, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { getSystemDiagnostics } from '../../api/validated/diagnostics';
import { getErrorText } from '../../lib/http';
import { useQuery } from '../../lib/query';
import styles from './SystemDiagnostics.module.css';

interface SystemDiagnosticsProps {
    active?: boolean;
}

export default function SystemDiagnostics({ active = true }: SystemDiagnosticsProps) {
    const { t } = useTranslation();
    const query = useQuery({
        queryKey: ['system', 'diagnostics'],
        queryFn: getSystemDiagnostics,
        enabled: active,
        staleTime: 0,
    });
    const data = query.data;
    const runningTag = (running: boolean) => (
        <Tag color={running ? 'success' : 'default'}>
            {running ? t('diagnostics.running') : t('diagnostics.stopped')}
        </Tag>
    );

    return (
        <Space orientation="vertical" size="middle" className={styles.stack}>
            <Space className={styles.header}>
                <Typography.Title level={4} className={styles.title}>
                    {t('diagnostics.title')}
                </Typography.Title>
                <Button icon={<ReloadOutlined />} loading={query.loading} onClick={() => void query.refetch()}>
                    {t('panel.refresh')}
                </Button>
            </Space>
            {query.error ? (
                <Card>
                    <Space orientation="vertical">
                        <Typography.Text type="danger">{t('diagnostics.fetchError')}: {getErrorText(query.error)}</Typography.Text>
                        <Button size="small" onClick={() => void query.refetch()}>{t('panel.refresh')}</Button>
                    </Space>
                </Card>
            ) : null}
            {data ? (
                <>
                    <Card>
                        <Descriptions bordered size="small" column={2}>
                            <Descriptions.Item label={t('diagnostics.version')}>{data.version || '—'}</Descriptions.Item>
                            <Descriptions.Item label={t('diagnostics.goVersion')}>{data.goVersion || '—'}</Descriptions.Item>
                            <Descriptions.Item label={t('diagnostics.goroutines')}>{data.goroutines}</Descriptions.Item>
                            <Descriptions.Item label={t('diagnostics.checkedAt')}>{data.checkedAt || '—'}</Descriptions.Item>
                            <Descriptions.Item label={t('diagnostics.dataDir')}>{data.dataDir || '—'}</Descriptions.Item>
                            <Descriptions.Item label={t('diagnostics.port')}>{data.port ?? '—'}</Descriptions.Item>
                            <Descriptions.Item label={t('diagnostics.collector')}>
                                {runningTag(data.collectorRunning)}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('diagnostics.schedule')}>
                                {runningTag(data.scheduleRunning)}
                            </Descriptions.Item>
                        </Descriptions>
                    </Card>
                    {data.db ? (
                        <Card title={t('diagnostics.db')}>
                            <Descriptions bordered size="small" column={3}>
                                <Descriptions.Item label={t('diagnostics.db.open')}>{data.db.open}</Descriptions.Item>
                                <Descriptions.Item label={t('diagnostics.db.inUse')}>{data.db.inUse}</Descriptions.Item>
                                <Descriptions.Item label={t('diagnostics.db.idle')}>{data.db.idle}</Descriptions.Item>
                                <Descriptions.Item label={t('diagnostics.db.waitCount')}>{data.db.waitCount}</Descriptions.Item>
                                <Descriptions.Item label={t('diagnostics.db.maxOpen')}>{data.db.maxOpen}</Descriptions.Item>
                            </Descriptions>
                        </Card>
                    ) : null}
                    <Card title={t('diagnostics.leases')}>
                        {data.activeLeases && Object.keys(data.activeLeases).length > 0 ? (
                            <Descriptions bordered size="small" column={1}>
                                {Object.entries(data.activeLeases).map(([key, value]) => (
                                    <Descriptions.Item key={key} label={key}>
                                        <Typography.Text code>{value}</Typography.Text>
                                    </Descriptions.Item>
                                ))}
                            </Descriptions>
                        ) : (
                            <Typography.Text type="secondary">{t('diagnostics.empty')}</Typography.Text>
                        )}
                    </Card>
                </>
            ) : null}
        </Space>
    );
}
