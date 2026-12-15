import { useState } from 'react';
import { Alert, Button, Card, Drawer, Space, Table, Tag, Typography, type TableColumnsType } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import {
    containerAction,
    getContainerLogs,
    getContainerStatus,
} from '../../api/validated/container';
import type { ContainerAction, ContainerInfo } from '../../lib/schemas';
import { getErrorText } from '../../lib/http';
import { message } from '../../lib/feedback';
import { useQuery } from '../../lib/query';
import styles from './ContainerRuntime.module.css';

interface ContainerRuntimeProps {
    active?: boolean;
}

export default function ContainerRuntime({ active = true }: ContainerRuntimeProps) {
    const { t } = useTranslation();
    const [busy, setBusy] = useState<string | null>(null);
    const [logTarget, setLogTarget] = useState<ContainerInfo | null>(null);
    const [logs, setLogs] = useState('');
    const [logsLoading, setLogsLoading] = useState(false);
    const query = useQuery({
        queryKey: ['system', 'container'],
        queryFn: getContainerStatus,
        enabled: active,
        staleTime: 0,
    });

    const runAction = async (container: ContainerInfo, action: ContainerAction) => {
        setBusy(`${container.name}-${action}`);
        try {
            await containerAction(action, container.level || container.name);
            message.success(t('container.action.success'));
            await query.refetch();
        } catch (error) {
            message.error(getErrorText(error, t('container.action.error')));
        } finally {
            setBusy(null);
        }
    };

    const openLogs = async (container: ContainerInfo) => {
        setLogTarget(container);
        setLogs('');
        setLogsLoading(true);
        try {
            setLogs(await getContainerLogs(container.level || container.name, 200));
        } catch (error) {
            message.error(getErrorText(error, t('container.logs.error')));
        } finally {
            setLogsLoading(false);
        }
    };

    const columns: TableColumnsType<ContainerInfo> = [
        { title: t('container.column.name'), dataIndex: 'name', key: 'name' },
        { title: t('container.column.image'), dataIndex: 'image', key: 'image', ellipsis: true },
        {
            title: t('container.column.state'),
            dataIndex: 'state',
            key: 'state',
            width: 110,
            render: (state: string) => (
                <Tag color={state === 'running' ? 'success' : 'default'}>{state || '—'}</Tag>
            ),
        },
        { title: t('container.column.level'), dataIndex: 'level', key: 'level', width: 110 },
        {
            title: t('container.column.actions'),
            key: 'actions',
            width: 320,
            render: (_value, container) => (
                <Space wrap size={4}>
                    <Button size="small" loading={busy === `${container.name}-start`} onClick={() => void runAction(container, 'start')}>
                        {t('container.action.start')}
                    </Button>
                    <Button size="small" loading={busy === `${container.name}-stop`} onClick={() => void runAction(container, 'stop')}>
                        {t('container.action.stop')}
                    </Button>
                    <Button size="small" loading={busy === `${container.name}-restart`} onClick={() => void runAction(container, 'restart')}>
                        {t('container.action.restart')}
                    </Button>
                    <Button size="small" onClick={() => void openLogs(container)}>
                        {t('container.action.logs')}
                    </Button>
                </Space>
            ),
        },
    ];

    return (
        <Space orientation="vertical" size="middle" className={styles.stack}>
            <Space className={styles.header}>
                <Typography.Title level={4} className={styles.title}>
                    {t('container.title')}
                </Typography.Title>
                <Button icon={<ReloadOutlined />} loading={query.loading} onClick={() => void query.refetch()}>
                    {t('panel.refresh')}
                </Button>
            </Space>
            {query.error ? (
                <Alert
                    type="error"
                    showIcon
                    title={t('container.fetchError')}
                    description={getErrorText(query.error)}
                    action={<Button size="small" onClick={() => void query.refetch()}>{t('panel.refresh')}</Button>}
                />
            ) : null}
            {query.data && !query.data.available ? (
                <Alert type="warning" showIcon title={t('container.unavailable')} description={query.data.reason || 'docker unavailable'} />
            ) : null}
            {query.data ? (
                <>
                    <Space wrap>
                        <Tag color={query.data.available ? 'success' : 'default'}>
                            {query.data.available ? t('container.available') : t('container.unavailableTag')}
                        </Tag>
                        {query.data.engineVersion ? (
                            <Typography.Text type="secondary">
                                {t('container.engineVersion')}: {query.data.engineVersion}
                            </Typography.Text>
                        ) : null}
                    </Space>
                    <Card styles={{ body: { padding: 0 } }}>
                        <Table<ContainerInfo>
                            rowKey={(row) => row.name}
                            columns={columns}
                            dataSource={query.data.containers}
                            loading={query.loading}
                            pagination={{ pageSize: 10, showSizeChanger: false }}
                            locale={{ emptyText: t('container.empty') }}
                            scroll={{ x: 900 }}
                        />
                    </Card>
                </>
            ) : null}
            <Drawer
                title={logTarget ? `${t('container.logs.title')}: ${logTarget.name}` : t('container.logs.title')}
                open={Boolean(logTarget)}
                onClose={() => setLogTarget(null)}
                size={760}
            >
                <pre className={styles.logPre}>
                    {logsLoading ? t('panel.loading') : (logs || t('container.logs.empty'))}
                </pre>
            </Drawer>
        </Space>
    );
}
