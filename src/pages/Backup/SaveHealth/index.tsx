import { useTranslation } from 'react-i18next';
import { Alert, Button, Card, Descriptions, Space, Table, Tag, Typography, type TableColumnsType } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { getSaveHealth } from '../../../api/validated/saveHealth';
import { getErrorText } from '../../../lib/http';
import { useQuery } from '../../../lib/query';
import type { LevelReport } from '../../../lib/schemas';
import styles from './index.module.css';

interface SaveHealthProps {
    active?: boolean;
}

export default function SaveHealth({ active = true }: SaveHealthProps) {
    const { t } = useTranslation();
    const query = useQuery({
        queryKey: ['backup', 'saveHealth'],
        queryFn: getSaveHealth,
        enabled: active,
        staleTime: 0,
    });
    const report = query.data;

    const yesNo = (value: boolean) => (
        value
            ? <Tag color="success">{t('backup.health.yes')}</Tag>
            : <Tag color="error">{t('backup.health.no')}</Tag>
    );

    const columns: TableColumnsType<LevelReport> = [
        { title: t('backup.health.uuid'), dataIndex: 'uuid', key: 'uuid' },
        { title: t('backup.health.name'), dataIndex: 'name', key: 'name' },
        { title: t('backup.health.dirExists'), dataIndex: 'dirExists', key: 'dirExists', render: yesNo },
        { title: t('backup.health.serverIni'), dataIndex: 'serverIni', key: 'serverIni', render: yesNo },
        { title: t('backup.health.modoverrides'), dataIndex: 'modoverrides', key: 'modoverrides', render: yesNo },
        { title: t('backup.health.leveldataoverride'), dataIndex: 'leveldataoverride', key: 'leveldataoverride', render: yesNo },
        { title: t('backup.health.sessionDir'), dataIndex: 'sessionDir', key: 'sessionDir', render: yesNo },
    ];

    return (
        <Space orientation="vertical" size="middle" className={styles.stack}>
            <Space className={styles.header}>
                <Typography.Title level={4} className={styles.title}>
                    {t('backup.health.title')}
                </Typography.Title>
                <Button icon={<ReloadOutlined />} loading={query.loading} onClick={() => void query.refetch()}>
                    {t('panel.refresh')}
                </Button>
            </Space>
            {query.error ? (
                <Alert
                    type="error"
                    showIcon
                    title={t('backup.health.fetchError')}
                    description={getErrorText(query.error)}
                    action={<Button size="small" onClick={() => void query.refetch()}>{t('panel.refresh')}</Button>}
                />
            ) : null}
            {report ? (
                <>
                    <Alert
                        type={report.healthy ? 'success' : 'error'}
                        showIcon
                        title={report.healthy ? t('backup.health.healthy') : t('backup.health.unhealthy')}
                        description={(
                            <Space orientation="vertical" size={2}>
                                {report.issues.map((issue) => <span key={issue}>• {issue}</span>)}
                                {report.warnings.map((warning) => <span key={warning}>• {warning}</span>)}
                            </Space>
                        )}
                    />
                    <Card>
                        <Descriptions bordered size="small" column={2}>
                            <Descriptions.Item label={t('backup.health.cluster')}>
                                {report.clusterName || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('backup.health.clusterDir')}>
                                {report.clusterDir || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('backup.health.checkedAt')}>
                                {report.checkedAt || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('backup.health.hasClusterIni')}>
                                {yesNo(report.hasClusterIni)}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('backup.health.hasToken')}>
                                {yesNo(report.hasToken)}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('backup.health.hasLevelJSON')}>
                                {yesNo(report.hasLevelJSON)}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('backup.health.hasModSetup')}>
                                {yesNo(report.hasModSetup)}
                            </Descriptions.Item>
                        </Descriptions>
                    </Card>
                    <Table<LevelReport>
                        rowKey={(row) => `${row.uuid}-${row.name}`}
                        columns={columns}
                        dataSource={report.levels}
                        pagination={false}
                        loading={query.loading}
                        locale={{ emptyText: t('backup.health.noLevels') }}
                        scroll={{ x: 760 }}
                    />
                </>
            ) : null}
        </Space>
    );
}
