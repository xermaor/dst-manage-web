import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Progress, Space, Table, Tag, Typography, type TableColumnsType } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { getOperationJobs } from '../../../api/validated/operations';
import type { OperationJob } from '../../../lib/schemas';
import { getErrorText } from '../../../lib/http';
import styles from './index.module.css';

interface OperationJobsProps {
    active?: boolean;
}

function formatDate(value?: string | null) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function OperationJobs({ active = true }: OperationJobsProps) {
    const { t } = useTranslation();
    const [jobs, setJobs] = useState<OperationJob[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (showLoading = false) => {
        if (showLoading) setLoading(true);
        try {
            const data = await getOperationJobs(50);
            setJobs(data);
            setError(null);
        } catch (err) {
            setError(getErrorText(err, t('operations.fetchError')));
        } finally {
            if (showLoading) setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        if (!active) return undefined;
        let cancelled = false;
        void Promise.resolve().then(() => {
            if (!cancelled) void load(true);
        });
        const timer = window.setInterval(() => {
            void load(false);
        }, 3000);
        return () => {
            cancelled = true;
            window.clearInterval(timer);
        };
    }, [active, load]);

    const statusTag = (status: string) => {
        switch (status) {
            case 'pending':
                return <Tag>{t('operations.status.pending')}</Tag>;
            case 'running':
                return <Tag color="processing">{t('operations.status.running')}</Tag>;
            case 'succeeded':
                return <Tag color="success">{t('operations.status.succeeded')}</Tag>;
            case 'failed':
                return <Tag color="error">{t('operations.status.failed')}</Tag>;
            default:
                return <Tag>{status}</Tag>;
        }
    };

    const columns: TableColumnsType<OperationJob> = [
        {
            title: t('operations.id'),
            dataIndex: 'id',
            key: 'id',
            width: 72,
        },
        {
            title: t('operations.kind'),
            dataIndex: 'kind',
            key: 'kind',
            width: 150,
        },
        {
            title: t('operations.target'),
            dataIndex: 'target',
            key: 'target',
            width: 120,
            render: (_value, record) => record.target || record.clusterName || '—',
        },
        {
            title: t('operations.status'),
            dataIndex: 'status',
            key: 'status',
            width: 110,
            render: (status: string) => statusTag(status),
        },
        {
            title: t('operations.progress'),
            dataIndex: 'progress',
            key: 'progress',
            width: 160,
            render: (value: number) => <Progress percent={Math.min(Math.max(value ?? 0, 0), 100)} size="small" />,
        },
        {
            title: t('operations.message'),
            dataIndex: 'message',
            key: 'message',
            ellipsis: true,
        },
        {
            title: t('operations.error'),
            dataIndex: 'error',
            key: 'error',
            width: 180,
            render: (value: string) => (value ? <Typography.Text type="danger">{value}</Typography.Text> : '—'),
        },
        {
            title: t('operations.createdAt'),
            dataIndex: 'createdAt',
            key: 'createdAt',
            width: 170,
            render: (value?: string | null) => formatDate(value),
        },
        {
            title: t('operations.finishedAt'),
            dataIndex: 'finishedAt',
            key: 'finishedAt',
            width: 170,
            render: (value?: string | null) => formatDate(value),
        },
    ];

    return (
        <Space orientation="vertical" size="middle" className={styles.stack}>
            <Space className={styles.header}>
                <Typography.Title level={4} className={styles.title}>
                    {t('operations.title')}
                </Typography.Title>
                <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(true)}>
                    {t('operations.refresh')}
                </Button>
            </Space>
            {error ? <Alert type="error" showIcon title={error} /> : null}
            <Card styles={{ body: { padding: 0 } }}>
                <Table<OperationJob>
                    rowKey={(record) => record.id || `${record.kind}-${record.createdAt ?? ''}`}
                    columns={columns}
                    dataSource={jobs}
                    loading={loading}
                    pagination={{ pageSize: 10, showSizeChanger: false }}
                    locale={{ emptyText: t('operations.empty') }}
                    scroll={{ x: 1100 }}
                />
            </Card>
        </Space>
    );
}
