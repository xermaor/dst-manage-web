import { useTranslation } from 'react-i18next';
import { Alert, Button, Card, Col, Descriptions, Row, Space, Table, Tabs, Tag, Typography, type TableColumnsType } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import { ErrorState, LoadingState } from '../../components/ui/StateView';
import { getErrorText } from '../../lib/http';
import { useQuery } from '../../lib/query';
import { getWorldOverview } from '../../api/validated/world';
import type { Connect, ConsoleRecord, LevelOverview, Spawn } from '../../lib/schemas';
import styles from './index.module.css';

function formatDate(value?: string | null) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function WorldOverview() {
    const { t } = useTranslation();
    const query = useQuery({
        queryKey: ['world', 'overview'],
        queryFn: getWorldOverview,
        refetchInterval: 5000,
        staleTime: 0,
    });

    if (query.loading && !query.data) {
        return <PageShell maxWidth="fluid"><LoadingState rows={8} /></PageShell>;
    }
    if (query.error && !query.data) {
        return (
            <PageShell maxWidth="fluid">
                <ErrorState
                    title={t('world.overview.loadError')}
                    description={getErrorText(query.error)}
                    onRetry={() => void query.refetch()}
                    retryText={t('panel.refresh')}
                />
            </PageShell>
        );
    }
    const overview = query.data;
    if (!overview) {
        return <PageShell maxWidth="fluid"><LoadingState rows={8} /></PageShell>;
    }

    const levelColumns: TableColumnsType<LevelOverview> = [
        {
            title: t('world.overview.level'),
            dataIndex: 'name',
            key: 'name',
            render: (name: string, record) => (
                <Space>
                    <Typography.Text strong>{name || record.uuid}</Typography.Text>
                    {record.isMaster ? <Tag color="blue">{t('world.overview.master')}</Tag> : null}
                </Space>
            ),
        },
        {
            title: t('world.overview.status'),
            dataIndex: 'running',
            key: 'running',
            width: 140,
            render: (running: boolean, record) => (
                <Space orientation="vertical" size={2}>
                    <StatusBadge status={running ? 'running' : 'stopped'}>
                        {running ? t('panel.running') : t('panel.stopped')}
                    </StatusBadge>
                    {record.error ? <Typography.Text type="danger">{record.error}</Typography.Text> : null}
                </Space>
            ),
        },
        {
            title: t('world.overview.cpu'),
            key: 'cpu',
            width: 110,
            render: (_v, record) => record.ps?.cpuUage || '—',
        },
        {
            title: t('world.overview.memory'),
            key: 'memory',
            width: 110,
            render: (_v, record) => record.ps?.memUage || '—',
        },
        {
            title: t('world.overview.rss'),
            key: 'rss',
            width: 120,
            render: (_v, record) => record.ps?.RSS || '—',
        },
        {
            title: t('world.overview.vsz'),
            key: 'vsz',
            width: 120,
            render: (_v, record) => record.ps?.VSZ || '—',
        },
    ];

    const consoleColumns: TableColumnsType<ConsoleRecord> = [
        {
            title: t('world.overview.time'),
            dataIndex: 'CreatedAt',
            key: 'CreatedAt',
            width: 180,
            render: (value: string) => formatDate(value),
        },
        { title: t('world.overview.level'), dataIndex: 'levelName', key: 'levelName', width: 120 },
        { title: t('world.overview.command'), dataIndex: 'command', key: 'command', ellipsis: true },
        { title: t('world.overview.operator'), dataIndex: 'operator', key: 'operator', width: 100 },
        {
            title: t('world.overview.success'),
            dataIndex: 'success',
            key: 'success',
            width: 90,
            render: (success: boolean) => (
                <Tag color={success ? 'success' : 'error'}>
                    {success ? t('backup.health.yes') : t('backup.health.no')}
                </Tag>
            ),
        },
        { title: t('world.overview.message'), dataIndex: 'message', key: 'message', ellipsis: true },
    ];

    const spawnColumns: TableColumnsType<Spawn> = [
        { title: t('world.overview.player'), dataIndex: 'Name', key: 'Name' },
        { title: t('world.overview.role'), dataIndex: 'Role', key: 'Role' },
        { title: t('world.overview.cluster'), dataIndex: 'ClusterName', key: 'ClusterName' },
        { title: t('world.overview.time'), dataIndex: 'Time', key: 'Time' },
        { title: t('world.overview.createdAt'), dataIndex: 'CreatedAt', key: 'CreatedAt', render: (value: string) => formatDate(value) },
    ];

    const connectColumns: TableColumnsType<Connect> = [
        { title: t('world.overview.player'), dataIndex: 'Name', key: 'Name' },
        { title: t('world.overview.kuId'), dataIndex: 'KuId', key: 'KuId', ellipsis: true },
        { title: t('world.overview.steamId'), dataIndex: 'SteamId', key: 'SteamId', ellipsis: true },
        { title: t('world.overview.ip'), dataIndex: 'Ip', key: 'Ip' },
        { title: t('world.overview.time'), dataIndex: 'Time', key: 'Time' },
        { title: t('world.overview.session'), dataIndex: 'SessionFile', key: 'SessionFile', ellipsis: true },
        { title: t('world.overview.createdAt'), dataIndex: 'CreatedAt', key: 'CreatedAt', render: (value: string) => formatDate(value) },
    ];

    return (
        <PageShell maxWidth="fluid">
            <PageHeader
                title={t('world.overview.title')}
                description={t('world.overview.desc')}
                extra={(
                    <Button icon={<ReloadOutlined />} loading={query.loading} onClick={() => void query.refetch()}>
                        {t('panel.refresh')}
                    </Button>
                )}
            />
            {query.error ? <Alert type="warning" showIcon title={getErrorText(query.error)} className={styles.errorAlert} /> : null}
            <Row gutter={[16, 16]}>
                <Col xs={24} xl={10}>
                    <Card title={t('world.overview.levels')}>
                        <Table<LevelOverview>
                            rowKey={(row) => row.uuid || row.name}
                            columns={levelColumns}
                            dataSource={overview.levels}
                            pagination={false}
                            size="small"
                            locale={{ emptyText: t('world.overview.empty') }}
                            scroll={{ x: 650 }}
                        />
                    </Card>
                </Col>
                <Col xs={24} xl={14}>
                    <Card title={t('world.overview.summary')}>
                        <Descriptions bordered size="small" column={2}>
                            <Descriptions.Item label={t('world.overview.cluster')}>
                                {overview.clusterName || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('world.overview.levels')}>
                                {overview.levels.length}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('world.overview.console')}>
                                {overview.recentConsole.length}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('world.overview.spawns')}>
                                {overview.recentSpawns.length}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('world.overview.connects')}>
                                {overview.recentConnects.length}
                            </Descriptions.Item>
                        </Descriptions>
                    </Card>
                </Col>
            </Row>
            <Card className={styles.bottomCard}>
                <Tabs
                    items={[
                        {
                            key: 'console',
                            label: t('world.overview.console'),
                            children: (
                                <Table<ConsoleRecord>
                                    rowKey={(row) => String(row.ID)}
                                    columns={consoleColumns}
                                    dataSource={overview.recentConsole}
                                    pagination={{ pageSize: 10, showSizeChanger: false }}
                                    locale={{ emptyText: t('world.overview.empty') }}
                                    scroll={{ x: 900 }}
                                />
                            ),
                        },
                        {
                            key: 'spawns',
                            label: t('world.overview.spawns'),
                            children: (
                                <Table<Spawn>
                                    rowKey={(row) => String(row.ID)}
                                    columns={spawnColumns}
                                    dataSource={overview.recentSpawns}
                                    pagination={{ pageSize: 10, showSizeChanger: false }}
                                    locale={{ emptyText: t('world.overview.empty') }}
                                    scroll={{ x: 700 }}
                                />
                            ),
                        },
                        {
                            key: 'connects',
                            label: t('world.overview.connects'),
                            children: (
                                <Table<Connect>
                                    rowKey={(row) => String(row.ID)}
                                    columns={connectColumns}
                                    dataSource={overview.recentConnects}
                                    pagination={{ pageSize: 10, showSizeChanger: false }}
                                    locale={{ emptyText: t('world.overview.empty') }}
                                    scroll={{ x: 1000 }}
                                />
                            ),
                        },
                    ]}
                />
            </Card>
        </PageShell>
    );
}
