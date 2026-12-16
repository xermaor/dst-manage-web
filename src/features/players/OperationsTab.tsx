import { tr } from "../../shared/i18n/tr.ts";
import { useMemo, useState, type MouseEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Alert, Button, Collapse, Input, Select, Space, Tag, Typography, type TableColumnsType, } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import DataTable from '../../shared/ui/DataTable';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { actionLabel, formatDateTime, formatDuration, formatJson, operationStatusColor, operationStatusLabel, operationStatusTone, type OperationHistoryFilter, } from '../../entities/player/helpers';
import type { ActionMeta, OperationHistoryItem } from '../../entities/player/schemas';
import { fetchPlayerOperations, playerKeys } from './api';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
const STATUS_OPTIONS = [
    { value: '', label: tr("\u5168\u90E8\u72B6\u6001") },
    { value: 'queued', label: tr("\u6392\u961F\u4E2D") },
    { value: 'submitted', label: tr("\u5DF2\u63D0\u4EA4") },
    { value: 'confirmed', label: tr("\u5DF2\u786E\u8BA4") },
    { value: 'failed', label: tr("\u5931\u8D25") },
    { value: 'unconfirmed', label: tr("\u5F85\u6838\u5B9E") },
];
function hasText(value: string | null | undefined): boolean {
    return typeof value === 'string' && value.trim() !== '' && value.trim() !== 'null';
}
function JsonSection({ title, value }: {
    title: string;
    value: string;
}) {
    if (!hasText(value))
        return null;
    return (<div className={styles.jsonSection}>
            <Typography.Text strong>{title}</Typography.Text>
            <pre className={styles.jsonBlock}>{formatJson(value)}</pre>
        </div>);
}
function OperationDetails({ record }: {
    record: OperationHistoryItem;
}) {
    const hasAny = hasText(record.params) ||
        hasText(record.reason) ||
        hasText(record.before) ||
        hasText(record.after);
    if (!hasAny) {
        return <Typography.Text type="secondary">{tr("\u8BE5\u64CD\u4F5C\u6CA1\u6709\u989D\u5916\u53C2\u6570\u6216\u5FEB\u7167\u8BB0\u5F55\u3002")}</Typography.Text>;
    }
    return (<div className={styles.operationDetails}>
            <JsonSection title={tr("\u53C2\u6570\uFF08JSON\uFF09")} value={record.params}/>
            {hasText(record.reason) ? (<div className={styles.jsonSection}>
                    <Typography.Text strong>{tr("\u539F\u56E0")}</Typography.Text>
                    <Typography.Text>{record.reason}</Typography.Text>
                </div>) : null}
            <JsonSection title={tr("\u6267\u884C\u524D\uFF08JSON\uFF09")} value={record.before}/>
            <JsonSection title={tr("\u6267\u884C\u540E\uFF08JSON\uFF09")} value={record.after}/>
            {record.listStatus || record.kickStatus ? (<Space size={4} wrap>
                    {record.listStatus ? <Tag>{tr("\u540D\u5355\uFF1A")}{record.listStatus}</Tag> : null}
                    {record.kickStatus ? <Tag>{tr("\u8E22\u51FA\uFF1A")}{record.kickStatus}</Tag> : null}
                </Space>) : null}
        </div>);
}
export interface OperationsTabProps {
    active: boolean;
    actions: readonly ActionMeta[];
    worldFilter: string;
}
export default function OperationsTab({ active, actions, worldFilter }: OperationsTabProps) {
    const { connectionState } = useRealtime();
    const pollInterval = connectionState === 'connected' ? false : 5000;
    const [action, setAction] = useState('');
    const [operatorInput, setOperatorInput] = useState('');
    const [operator, setOperator] = useState('');
    const [kuIdInput, setKuIdInput] = useState('');
    const [kuId, setKuId] = useState('');
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const filter: OperationHistoryFilter = {
        world: worldFilter,
        page,
        pageSize,
        action,
        operator,
        kuId,
        status,
    };
    const query = useQuery({
        queryKey: playerKeys.operations(filter),
        queryFn: ({ signal }) => fetchPlayerOperations(filter, signal),
        enabled: active,
        staleTime: 2000,
        placeholderData: keepPreviousData,
        refetchInterval: active ? pollInterval : false,
        refetchIntervalInBackground: false,
    });
    const data = query.data;
    const items = data?.items ?? [];
    const errorInfo = query.error
        ? describePlayerError(query.error, tr("\u8BFB\u53D6\u64CD\u4F5C\u5386\u53F2\u5931\u8D25"))
        : null;
    const actionOptions = useMemo(() => actions.map((meta) => ({
        value: meta.id,
        label: `${actionLabel(meta)}（${meta.id}）`,
    })), [actions]);
    const columns: TableColumnsType<OperationHistoryItem> = [
        {
            title: tr("\u65F6\u95F4"),
            dataIndex: 'createdAt',
            key: 'createdAt',
            width: 170,
            render: (value: string) => formatDateTime(value),
        },
        {
            title: tr("\u64CD\u4F5C\u4EBA"),
            dataIndex: 'operator',
            key: 'operator',
            width: 110,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u52A8\u4F5C"),
            dataIndex: 'action',
            key: 'action',
            width: 180,
            render: (value: string) => (<Space orientation="vertical" size={0}>
                    <Typography.Text strong>{actionLabel(value)}</Typography.Text>
                    <Typography.Text type="secondary" code>{value}</Typography.Text>
                </Space>),
        },
        {
            title: tr("\u73A9\u5BB6"),
            key: 'player',
            width: 210,
            render: (_: unknown, record) => (<Space orientation="vertical" size={0}>
                    <Typography.Text>{record.name || '—'}</Typography.Text>
                    {record.kuId ? (<Typography.Text code copyable={{ text: record.kuId }}>
                            {record.kuId}
                        </Typography.Text>) : null}
                </Space>),
        },
        {
            title: tr("\u72B6\u6001"),
            dataIndex: 'status',
            key: 'status',
            width: 110,
            render: (value: string) => (<StatusPill status={operationStatusTone(value)}>
                    {operationStatusLabel(value)}
                </StatusPill>),
        },
        {
            title: tr("\u9519\u8BEF\u7801"),
            dataIndex: 'errorCode',
            key: 'errorCode',
            width: 170,
            render: (value: string) => (value ? <Typography.Text type="danger" code>{value}</Typography.Text> : '—'),
        },
        {
            title: tr("\u6D88\u606F"),
            dataIndex: 'message',
            key: 'message',
            width: 220,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u8017\u65F6"),
            dataIndex: 'durationMs',
            key: 'durationMs',
            width: 100,
            render: (value: number) => formatDuration(value),
        },
        {
            title: tr("\u53C2\u6570 / \u539F\u56E0"),
            key: 'params',
            width: 180,
            render: (_: unknown, record) => (<Space size={4} wrap>
                    {hasText(record.params) ? <Tag color={operationStatusColor(record.status)}>{tr("\u542B\u53C2\u6570")}</Tag> : null}
                    {hasText(record.reason) ? (<Typography.Text ellipsis={{ tooltip: record.reason }} style={{ maxWidth: 140 }}>
                            {record.reason}
                        </Typography.Text>) : !hasText(record.params) ? (<Typography.Text type="secondary">—</Typography.Text>) : null}
                </Space>),
        },
    ];
    const handleRowEvent = (event: MouseEvent<HTMLElement>) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input, .ant-typography-copy, .ant-select, .ant-table-row-expand-icon'))
            return;
    };
    const resetFilters = () => {
        setAction('');
        setOperator('');
        setOperatorInput('');
        setKuId('');
        setKuIdInput('');
        setStatus('');
        setPage(1);
    };
    const hasFilters = Boolean(action || operator || kuId || status);
    return (<div className={styles.tabStack}>
            <div className={styles.filterBar}>
                <Select allowClear showSearch optionFilterProp="label" value={action || undefined} placeholder={tr("\u52A8\u4F5C\uFF08\u5168\u90E8\uFF09")} aria-label={tr("\u52A8\u4F5C\u7B5B\u9009")} className={styles.filterSelect} options={actionOptions} onChange={(value) => {
            setAction(value ?? '');
            setPage(1);
        }}/>
                <Input.Search allowClear value={operatorInput} placeholder={tr("\u64CD\u4F5C\u4EBA\uFF08\u56DE\u8F66\u641C\u7D22\uFF09")} aria-label={tr("\u64CD\u4F5C\u4EBA\u7B5B\u9009")} className={styles.filterSelectSmall} onChange={(event) => {
            setOperatorInput(event.target.value);
            if (event.target.value === '' && operator !== '') {
                setOperator('');
                setPage(1);
            }
        }} onSearch={(value) => {
            setOperatorInput(value);
            setOperator(value.trim());
            setPage(1);
        }}/>
                <Input.Search allowClear value={kuIdInput} placeholder={tr("\u73A9\u5BB6 KuId\uFF08\u56DE\u8F66\u641C\u7D22\uFF09")} aria-label={tr("\u73A9\u5BB6 KuId \u7B5B\u9009")} className={styles.filterSelect} onChange={(event) => {
            setKuIdInput(event.target.value);
            if (event.target.value === '' && kuId !== '') {
                setKuId('');
                setPage(1);
            }
        }} onSearch={(value) => {
            setKuIdInput(value);
            setKuId(value.trim());
            setPage(1);
        }}/>
                <Select value={status} aria-label={tr("\u64CD\u4F5C\u72B6\u6001\u7B5B\u9009")} className={styles.filterSelectSmall} options={STATUS_OPTIONS} onChange={(value) => {
            setStatus(value);
            setPage(1);
        }}/>
                {hasFilters ? <Button onClick={resetFilters}>{tr("\u6E05\u9664\u7B5B\u9009")}</Button> : null}
                <Button icon={<ReloadOutlined />} loading={query.isFetching && !query.isLoading} onClick={() => void query.refetch()}>{tr("\u5237\u65B0")}</Button>
            </div>

            {query.isError && data ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u64CD\u4F5C\u5386\u53F2\u5931\u8D25")} description={errorInfo?.message}/>) : null}

            {query.isLoading && !data ? (<StateView status="loading" rows={6} compact/>) : query.isError && !data ? (<StateView status="error" title={tr("\u8BFB\u53D6\u64CD\u4F5C\u5386\u53F2\u5931\u8D25")} description={errorInfo?.message} requestId={errorInfo?.requestId} onRetry={() => void query.refetch()}/>) : (<DataTable<OperationHistoryItem> rowKey={(record) => `${record.id}-${record.requestId || record.createdAt}`} columns={columns} dataSource={items} loading={query.isFetching && !query.isLoading} emptyTitle={tr("\u6682\u65E0\u64CD\u4F5C\u5386\u53F2")} emptyDescription={hasFilters ? tr("\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6CA1\u6709\u5339\u914D\u7684\u64CD\u4F5C\u8BB0\u5F55\u3002") : tr("\u5C1A\u672A\u6267\u884C\u8FC7\u73A9\u5BB6\u7BA1\u7406\u64CD\u4F5C\u3002")} pagination={{
                current: data?.page ?? page,
                pageSize: data?.pageSize ?? pageSize,
                total: data?.total ?? 0,
                showSizeChanger: true,
                onChange: (nextPage, nextPageSize) => {
                    setPage(nextPage);
                    if (nextPageSize !== pageSize)
                        setPageSize(nextPageSize);
                },
            }} expandable={{
                expandedRowRender: (record) => <OperationDetails record={record}/>,
            }} onRow={() => ({ onClick: handleRowEvent })} renderMobileCard={(record) => (<div className={styles.mobileCardBody}>
                            <Space size={6} wrap>
                                <StatusPill status={operationStatusTone(record.status)}>
                                    {operationStatusLabel(record.status)}
                                </StatusPill>
                                <Typography.Text type="secondary">
                                    {formatDateTime(record.createdAt)}
                                </Typography.Text>
                            </Space>
                            <Space size={6} wrap>
                                <Typography.Text strong>{actionLabel(record.action)}</Typography.Text>
                                <Typography.Text type="secondary">{tr("\u64CD\u4F5C\u4EBA\uFF1A")}{record.operator || '—'}</Typography.Text>
                                <Typography.Text type="secondary">{tr("\u8017\u65F6\uFF1A")}{formatDuration(record.durationMs)}
                                </Typography.Text>
                            </Space>
                            <Typography.Text>
                                {record.name || '—'}
                                {record.kuId ? ` · ${record.kuId}` : ''}
                            </Typography.Text>
                            {record.message ? <Typography.Text>{record.message}</Typography.Text> : null}
                            {record.errorCode ? (<Typography.Text type="danger">{tr("\u9519\u8BEF\u7801\uFF1A")}{record.errorCode}</Typography.Text>) : null}
                            <Collapse size="small" items={[
                    {
                        key: 'details',
                        label: tr("\u53C2\u6570 / \u539F\u56E0 / \u5FEB\u7167"),
                        children: <OperationDetails record={record}/>,
                    },
                ]}/>
                        </div>)}/>)}
            <Typography.Text type="secondary">{tr("\u5171")}{data?.total ?? 0}{tr("\u6761\u64CD\u4F5C\u8BB0\u5F55\uFF1B\u5217\u8868\u5728\u770B\u677F\u5B9E\u65F6\u8FDE\u63A5\u53EF\u7528\u65F6\u901A\u8FC7\u4E8B\u4EF6\u5237\u65B0\uFF0C\u5426\u5219\u6BCF 5 \u79D2\u8F6E\u8BE2\u3002")}</Typography.Text>
        </div>);
}
