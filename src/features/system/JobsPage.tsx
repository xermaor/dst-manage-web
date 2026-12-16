import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Descriptions, Drawer, Input, Progress, Select, Space, Typography, type TableColumnsType, } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import DataTable from '../../shared/ui/DataTable';
import ConnectionIndicator from '../../shared/ui/ConnectionIndicator';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { message } from '../../lib/feedback';
import { clampProgress, formatBytes, jobStatusTone, } from '../../entities/jobs/helpers';
import type { Job } from '../../entities/jobs/schemas';
import { buildJobsQuery } from '../../entities/automation/helpers';
import { describeSystemError, formatDateTime } from '../../entities/system/helpers';
import { cancelJob, fetchJob, fetchJobsPage, systemKeys, } from '../../entities/system/api';
import styles from './system.module.css';
const JOB_STATUS_OPTIONS = [
    { value: '', label: tr("\u5168\u90E8\u72B6\u6001") },
    { value: 'pending', label: tr("\u7B49\u5F85\u4E2D") },
    { value: 'running', label: tr("\u8FD0\u884C\u4E2D") },
    { value: 'cancelling', label: tr("\u53D6\u6D88\u4E2D") },
    { value: 'succeeded', label: tr("\u6210\u529F") },
    { value: 'failed', label: tr("\u5931\u8D25") },
    { value: 'cancelled', label: tr("\u5DF2\u53D6\u6D88") },
    { value: 'interrupted', label: tr("\u5DF2\u4E2D\u65AD") },
];
const JOB_STATUS_LABELS: Record<string, string> = {
    pending: tr("\u7B49\u5F85\u4E2D"),
    running: tr("\u8FD0\u884C\u4E2D"),
    cancelling: tr("\u53D6\u6D88\u4E2D"),
    succeeded: tr("\u6210\u529F"),
    failed: tr("\u5931\u8D25"),
    cancelled: tr("\u5DF2\u53D6\u6D88"),
    interrupted: tr("\u5DF2\u4E2D\u65AD"),
};
function formatJson(value: unknown): string {
    if (value === null || value === undefined || value === '')
        return '—';
    if (typeof value === 'string')
        return value;
    try {
        return JSON.stringify(value, null, 2) ?? '—';
    }
    catch {
        return String(value);
    }
}
export default function JobsPage() {
    const queryClient = useQueryClient();
    const { subscribe } = useRealtime();
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [statusFilter, setStatusFilter] = useState('');
    const [kindInput, setKindInput] = useState('');
    const [kindFilter, setKindFilter] = useState('');
    const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
    const [cancelTarget, setCancelTarget] = useState<{
        id: number;
        kind: string;
        status: string;
    } | null>(null);
    const filters = buildJobsQuery({
        page,
        pageSize,
        status: statusFilter,
        kind: kindFilter,
    });
    const jobsQuery = useQuery({
        queryKey: ['v2', 'jobs', 'list', filters],
        queryFn: () => fetchJobsPage(filters),
        staleTime: 0,
        retry: false,
        refetchInterval: 3000,
    });
    const data = jobsQuery.data;
    const jobs = data?.items ?? [];
    const errorInfo = describeSystemError(jobsQuery.error, tr("\u52A0\u8F7D\u4EFB\u52A1\u5217\u8868\u5931\u8D25"));
    const detailQuery = useQuery({
        queryKey: ['v2', 'jobs', 'detail', selectedJobId],
        queryFn: () => fetchJob(selectedJobId as number),
        enabled: selectedJobId !== null,
        staleTime: 0,
        retry: false,
        refetchInterval: selectedJobId !== null ? 3000 : false,
    });
    const detailJob = detailQuery.data ?? null;
    const detailError = describeSystemError(detailQuery.error, tr("\u52A0\u8F7D\u4EFB\u52A1\u8BE6\u60C5\u5931\u8D25"));
    useEffect(() => {
        return subscribe('job', () => {
            void queryClient.invalidateQueries({ queryKey: systemKeys.jobs });
        });
    }, [subscribe, queryClient]);
    const refresh = () => {
        void queryClient.invalidateQueries({ queryKey: systemKeys.jobs });
    };
    const confirmCancel = async () => {
        if (!cancelTarget)
            return;
        try {
            await cancelJob(cancelTarget.id);
            message.success(trTpl("\u4EFB\u52A1 #{0} \u5DF2\u63D0\u4EA4\u53D6\u6D88", cancelTarget.id));
            await queryClient.invalidateQueries({ queryKey: systemKeys.jobs });
        }
        catch (error) {
            throw describeSystemError(error, tr("\u53D6\u6D88\u4EFB\u52A1\u5931\u8D25")).message;
        }
    };
    const columns: TableColumnsType<Job> = [
        {
            title: 'ID',
            dataIndex: 'id',
            key: 'id',
            width: 80,
        },
        {
            title: tr("\u7C7B\u578B"),
            dataIndex: 'kind',
            key: 'kind',
            render: (kind: string) => <span className={styles.mono}>{kind || '—'}</span>,
        },
        {
            title: tr("\u72B6\u6001"),
            dataIndex: 'status',
            key: 'status',
            width: 110,
            render: (status: string) => (<StatusPill status={jobStatusTone(status)}>
                    {JOB_STATUS_LABELS[status] ?? status}
                </StatusPill>),
        },
        {
            title: tr("\u8FDB\u5EA6"),
            dataIndex: 'progress',
            key: 'progress',
            width: 170,
            render: (progress: number, job) => (<Space orientation="vertical" size={2} style={{ width: '100%' }}>
                    <Progress percent={clampProgress(progress)} size="small" status={job.status === 'failed' ? 'exception' : job.status === 'running' ? 'active' : undefined}/>
                    {job.message ? <span className={styles.muted}>{job.message}</span> : null}
                </Space>),
        },
        {
            title: tr("\u76EE\u6807"),
            key: 'target',
            render: (_value, job) => (<div className={styles.listMeta}>
                    <span>{job.target || job.clusterName || '—'}</span>
                    {job.targetId ? <span className={styles.mono}>{job.targetId}</span> : null}
                </div>),
        },
        {
            title: tr("\u64CD\u4F5C\u5458"),
            dataIndex: 'operator',
            key: 'operator',
            render: (operator: string | null | undefined) => operator || '—',
        },
        {
            title: tr("\u521B\u5EFA\u65F6\u95F4"),
            dataIndex: 'createdAt',
            key: 'createdAt',
            width: 170,
            render: (value: string | null | undefined) => formatDateTime(value),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 150,
            render: (_value, job) => (<Space wrap size={4}>
                    <Button size="small" onClick={() => setSelectedJobId(job.id)}>{tr("\u8BE6\u60C5")}</Button>
                    {job.cancelable ? (<Button size="small" danger onClick={() => setCancelTarget({ id: job.id, kind: job.kind, status: job.status })}>{tr("\u53D6\u6D88")}</Button>) : null}
                </Space>),
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u4EFB\u52A1\u5386\u53F2")} description={tr("\u67E5\u770B\u540E\u53F0\u4EFB\u52A1\uFF08\u66F4\u65B0\u3001\u5907\u4EFD\u3001LuaJIT \u5B89\u88C5\u7B49\uFF09\u7684\u6267\u884C\u8FDB\u5EA6\u4E0E\u7ED3\u679C\uFF0C\u5E76\u53D6\u6D88\u4ECD\u5728\u8FDB\u884C\u4E14\u652F\u6301\u53D6\u6D88\u7684\u4EFB\u52A1\u3002")} actions={<Space wrap size={8}>
                        <ConnectionIndicator />
                        <Button icon={<ReloadOutlined />} loading={jobsQuery.isFetching} onClick={refresh}>{tr("\u5237\u65B0")}</Button>
                    </Space>}/>

            <Card size="small">
                <div className={styles.toolbar}>
                    <Space wrap size={8}>
                        <Select value={statusFilter} options={JOB_STATUS_OPTIONS} onChange={(value: string) => {
            setStatusFilter(value);
            setPage(1);
        }} style={{ width: 150 }} aria-label={tr("\u6309\u72B6\u6001\u7B5B\u9009")}/>
                        <Input.Search value={kindInput} allowClear placeholder={tr("\u6309\u4EFB\u52A1\u7C7B\u578B\u7B5B\u9009\uFF08kind\uFF09")} style={{ width: 240 }} onChange={(event) => {
            const value = event.target.value;
            setKindInput(value);
            if (value === '' && kindFilter !== '') {
                setKindFilter('');
                setPage(1);
            }
        }} onSearch={(value) => {
            setKindFilter(value.trim());
            setPage(1);
        }}/>
                    </Space>
                    <Typography.Text type="secondary">{tr("\u6BCF 3 \u79D2\u81EA\u52A8\u5237\u65B0 \u00B7 \u5B9E\u65F6\u4E8B\u4EF6\u63A8\u9001")}{data ? trTpl("\u00B7 \u5171 {0} \u6761", data.total) : ''}
                    </Typography.Text>
                </div>
            </Card>

            {jobsQuery.isError && data ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u4EFB\u52A1\u5217\u8868\u5931\u8D25\uFF0C\u5F53\u524D\u663E\u793A\u7684\u662F\u4E0A\u6B21\u6210\u529F\u83B7\u53D6\u7684\u6570\u636E")} description={errorInfo.message}/>) : null}

            {jobsQuery.isLoading && !data ? (<StateView status="loading" rows={6}/>) : jobsQuery.isError && !data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u4EFB\u52A1\u5217\u8868\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void jobsQuery.refetch()}/>) : (<Card styles={{ body: { padding: 0 } }}>
                    <DataTable<Job> rowKey={(job) => job.id} columns={columns} dataSource={jobs} loading={jobsQuery.isFetching && !jobsQuery.isLoading} pagination={{
                current: data?.page ?? page,
                pageSize: data?.pageSize ?? pageSize,
                total: data?.total ?? 0,
                showSizeChanger: true,
                pageSizeOptions: [10, 20, 50, 100],
                showTotal: (total) => trTpl("\u5171 {0} \u6761", total),
                onChange: (nextPage, nextSize) => {
                    if (nextSize !== pageSize) {
                        setPageSize(nextSize);
                        setPage(1);
                    }
                    else {
                        setPage(nextPage);
                    }
                },
            }} scroll={{ x: 1000 }} emptyTitle={statusFilter || kindFilter ? tr("\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u4EFB\u52A1") : tr("\u6682\u65E0\u4EFB\u52A1")} emptyDescription={statusFilter || kindFilter
                ? tr("\u53EF\u4EE5\u8C03\u6574\u72B6\u6001\u6216\u7C7B\u578B\u7B5B\u9009\u6761\u4EF6\u540E\u91CD\u8BD5\u3002") : tr("\u5F53\u9762\u677F\u6267\u884C\u4E16\u754C\u542F\u505C\u3001\u5907\u4EFD\u3001\u66F4\u65B0\u6216 LuaJIT \u7B49\u64CD\u4F5C\u65F6\uFF0C\u4F1A\u5728\u8FD9\u91CC\u751F\u6210\u4EFB\u52A1\u8BB0\u5F55\u3002")} renderMobileCard={(job) => (<div className={styles.stack}>
                                <div className={styles.cardTitle}>
                                    <Typography.Text strong>#{job.id} · <span className={styles.mono}>{job.kind || '—'}</span></Typography.Text>
                                    <StatusPill status={jobStatusTone(job.status)}>
                                        {JOB_STATUS_LABELS[job.status] ?? job.status}
                                    </StatusPill>
                                </div>
                                <Progress percent={clampProgress(job.progress)} size="small"/>
                                {job.message ? <span className={styles.muted}>{job.message}</span> : null}
                                <div className={styles.metaRow}>
                                    <span>{tr("\u76EE\u6807\uFF1A")}{job.target || job.clusterName || '—'}</span>
                                    <span>{tr("\u64CD\u4F5C\u5458\uFF1A")}{job.operator || '—'}</span>
                                    <span>{tr("\u521B\u5EFA\uFF1A")}{formatDateTime(job.createdAt)}</span>
                                </div>
                                <Space wrap size={4}>
                                    <Button size="small" onClick={() => setSelectedJobId(job.id)}>{tr("\u8BE6\u60C5")}</Button>
                                    {job.cancelable ? (<Button size="small" danger onClick={() => setCancelTarget({ id: job.id, kind: job.kind, status: job.status })}>{tr("\u53D6\u6D88")}</Button>) : null}
                                </Space>
                            </div>)}/>
                </Card>)}

            <ConfirmAction open={Boolean(cancelTarget)} risk="medium" title={tr("\u53D6\u6D88\u4EFB\u52A1")} description={cancelTarget
            ? trTpl("\u5373\u5C06\u53D6\u6D88\u4EFB\u52A1 #{0}\uFF08{1}\uFF0C\u5F53\u524D\u72B6\u6001\uFF1A{2}\uFF09\u3002", cancelTarget.id, cancelTarget.kind || tr("\u672A\u77E5\u7C7B\u578B"), JOB_STATUS_LABELS[cancelTarget.status] ?? cancelTarget.status) : undefined} impact={tr("\u53D6\u6D88\u540E\u4EFB\u52A1\u4F1A\u505C\u6B62\u6267\u884C\uFF0C\u5DF2\u4EA7\u751F\u7684\u90E8\u5206\u7ED3\u679C\u53EF\u80FD\u4FDD\u7559\uFF0C\u4E14\u65E0\u6CD5\u6062\u590D\u3002")} okText={tr("\u786E\u8BA4\u53D6\u6D88")} onCancel={() => setCancelTarget(null)} onConfirm={confirmCancel} onSuccess={() => setCancelTarget(null)}/>

            <Drawer title={selectedJobId !== null ? trTpl("\u4EFB\u52A1\u8BE6\u60C5 #{0}", selectedJobId) : tr("\u4EFB\u52A1\u8BE6\u60C5")} open={selectedJobId !== null} onClose={() => setSelectedJobId(null)} width="min(760px, 100vw)" extra={<Space size={8}>
                        <Button icon={<ReloadOutlined />} loading={detailQuery.isFetching} onClick={() => void detailQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                    </Space>}>
                {detailQuery.isLoading && !detailJob ? (<StateView status="loading" rows={8}/>) : detailQuery.isError && !detailJob ? (<StateView status="error" title={tr("\u52A0\u8F7D\u4EFB\u52A1\u8BE6\u60C5\u5931\u8D25")} description={detailError.message} requestId={detailError.requestId} onRetry={() => void detailQuery.refetch()}/>) : detailJob ? (<div className={styles.stack}>
                        {detailQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u4EFB\u52A1\u8BE6\u60C5\u5931\u8D25")} description={detailError.message}/>) : null}
                        <Space wrap size={8}>
                            <StatusPill status={jobStatusTone(detailJob.status)}>
                                {JOB_STATUS_LABELS[detailJob.status] ?? detailJob.status}
                            </StatusPill>
                            {detailJob.cancelable ? (<Button size="small" danger onClick={() => setCancelTarget({
                    id: detailJob.id,
                    kind: detailJob.kind,
                    status: detailJob.status,
                })}>{tr("\u53D6\u6D88\u4EFB\u52A1")}</Button>) : null}
                        </Space>
                        <Progress percent={clampProgress(detailJob.progress)} status={detailJob.status === 'failed' ? 'exception' : detailJob.status === 'running' ? 'active' : undefined}/>
                        <Descriptions bordered size="small" column={1} items={[
                { key: 'id', label: tr("\u4EFB\u52A1 ID"), children: detailJob.id },
                { key: 'kind', label: tr("\u4EFB\u52A1\u7C7B\u578B"), children: <span className={styles.mono}>{detailJob.kind || '—'}</span> },
                { key: 'status', label: tr("\u72B6\u6001"), children: JOB_STATUS_LABELS[detailJob.status] ?? detailJob.status },
                { key: 'cluster', label: tr("\u96C6\u7FA4"), children: detailJob.clusterName || '—' },
                { key: 'target', label: tr("\u76EE\u6807"), children: detailJob.target || '—' },
                { key: 'targetId', label: tr("\u76EE\u6807 ID"), children: detailJob.targetId || '—' },
                { key: 'installationId', label: tr("\u5B89\u88C5 ID"), children: detailJob.installationId || '—' },
                { key: 'operator', label: tr("\u64CD\u4F5C\u5458"), children: detailJob.operator || '—' },
                { key: 'stage', label: tr("\u9636\u6BB5"), children: detailJob.stage || '—' },
                { key: 'message', label: tr("\u6D88\u606F"), children: detailJob.message || '—' },
                { key: 'error', label: tr("\u9519\u8BEF"), children: detailJob.error ? <Typography.Text type="danger">{detailJob.error}</Typography.Text> : '—' },
                { key: 'errorCode', label: tr("\u9519\u8BEF\u7801"), children: detailJob.errorCode || '—' },
                { key: 'bytes', label: tr("\u5B57\u8282\u8FDB\u5EA6"), children: `${formatBytes(detailJob.currentBytes)} / ${formatBytes(detailJob.totalBytes)}` },
                { key: 'cancelable', label: tr("\u53EF\u53D6\u6D88"), children: detailJob.cancelable ? tr("\u662F") : tr("\u5426") },
                { key: 'createdAt', label: tr("\u521B\u5EFA\u65F6\u95F4"), children: formatDateTime(detailJob.createdAt) },
                { key: 'startedAt', label: tr("\u5F00\u59CB\u65F6\u95F4"), children: formatDateTime(detailJob.startedAt) },
                { key: 'finishedAt', label: tr("\u7ED3\u675F\u65F6\u95F4"), children: formatDateTime(detailJob.finishedAt) },
            ]}/>
                        <Collapse items={[
                {
                    key: 'detail',
                    label: tr("\u4EFB\u52A1 detail \u539F\u59CB\u6570\u636E"),
                    children: <pre className={styles.pre}>{formatJson(detailJob.detail)}</pre>,
                },
                {
                    key: 'result',
                    label: tr("\u4EFB\u52A1 result \u539F\u59CB\u6570\u636E"),
                    children: <pre className={styles.pre}>{formatJson(detailJob.result)}</pre>,
                },
            ]}/>
                    </div>) : (<StateView status="empty" title={tr("\u4EFB\u52A1\u4E0D\u5B58\u5728")} description={tr("\u4EFB\u52A1\u53EF\u80FD\u5DF2\u88AB\u6E05\u7406\u6216\u4E0D\u5B58\u5728\u3002")}/>)}
            </Drawer>
        </div>);
}
