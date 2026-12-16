import { tr } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, DatePicker, Select, Space, Tag, Typography, type TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import { ReloadOutlined } from '@ant-design/icons';
import DataTable from '../../shared/ui/DataTable';
import StateView from '../../shared/ui/StateView';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { formatDateTime, historyTypeLabel, type PlayerHistoryFilter, } from '../../entities/player/helpers';
import type { Event } from '../../entities/player/schemas';
import { fetchPlayerHistory, playerKeys } from './api';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
const { RangePicker } = DatePicker;
const TYPE_OPTIONS = ['log', 'connect', 'operation', 'spawn', 'regenerate'].map((value) => ({
    value,
    label: historyTypeLabel(value),
}));
const TYPE_COLORS: Record<string, string> = {
    log: 'default',
    connect: 'green',
    operation: 'blue',
    spawn: 'purple',
    regenerate: 'orange',
};
export interface PlayerHistoryTabProps {
    kuId: string;
}
export default function PlayerHistoryTab({ kuId }: PlayerHistoryTabProps) {
    const { connectionState } = useRealtime();
    const pollInterval = connectionState === 'connected' ? false : 5000;
    const [types, setTypes] = useState<string[]>([]);
    const [range, setRange] = useState<[
        Dayjs | null,
        Dayjs | null
    ] | null>(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const from = range?.[0]?.toISOString();
    const to = range?.[1]?.toISOString();
    const filter: PlayerHistoryFilter = {
        page,
        pageSize,
        types,
        from,
        to,
    };
    const query = useQuery({
        queryKey: playerKeys.history(kuId, filter),
        queryFn: ({ signal }) => fetchPlayerHistory(kuId, filter, signal),
        staleTime: 3000,
        refetchInterval: pollInterval,
        refetchIntervalInBackground: false,
    });
    const data = query.data;
    const events = data?.items ?? [];
    const errorInfo = query.error ? describePlayerError(query.error, tr("\u8BFB\u53D6\u73A9\u5BB6\u5386\u53F2\u5931\u8D25")) : null;
    const hasFilters = types.length > 0 || Boolean(range?.[0] || range?.[1]);
    const columns: TableColumnsType<Event> = [
        {
            title: tr("\u65F6\u95F4"),
            dataIndex: 'time',
            key: 'time',
            width: 170,
            render: (value: string) => formatDateTime(value),
        },
        {
            title: tr("\u7C7B\u578B"),
            dataIndex: 'type',
            key: 'type',
            width: 110,
            render: (value: string) => (<Tag color={TYPE_COLORS[value] ?? 'default'}>{historyTypeLabel(value)}</Tag>),
        },
        {
            title: tr("\u8BE6\u60C5"),
            dataIndex: 'detail',
            key: 'detail',
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u89D2\u8272 / \u4E16\u754C"),
            key: 'context',
            render: (_: unknown, record: Event) => (<Space orientation="vertical" size={2}>
                    <span>{record.role || record.name || '—'}</span>
                    {record.worldUuid ? (<Typography.Text type="secondary">{record.worldUuid}</Typography.Text>) : null}
                </Space>),
        },
        {
            title: tr("\u6765\u6E90"),
            dataIndex: 'source',
            key: 'source',
            width: 140,
            render: (value: string) => value || '—',
        },
    ];
    const resetFilters = () => {
        setTypes([]);
        setRange(null);
        setPage(1);
    };
    return (<div className={styles.tabStack}>
            <div className={styles.filterBar}>
                <Select mode="multiple" allowClear placeholder={tr("\u4E8B\u4EF6\u7C7B\u578B\uFF08\u5168\u90E8\uFF09")} aria-label={tr("\u4E8B\u4EF6\u7C7B\u578B\u7B5B\u9009")} className={styles.filterSelect} value={types} options={TYPE_OPTIONS} onChange={(values) => {
            setTypes(values);
            setPage(1);
        }}/>
                <RangePicker showTime value={range} aria-label={tr("\u65F6\u95F4\u8303\u56F4\u7B5B\u9009")} onChange={(values) => {
            setRange(values ? [values[0] ?? null, values[1] ?? null] : null);
            setPage(1);
        }}/>
                {hasFilters ? (<Button onClick={resetFilters}>{tr("\u6E05\u9664\u7B5B\u9009")}</Button>) : null}
                <Button icon={<ReloadOutlined />} loading={query.isFetching && !query.isLoading} onClick={() => void query.refetch()}>{tr("\u5237\u65B0")}</Button>
            </div>

            {query.isError && data ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u5386\u53F2\u5931\u8D25")} description={errorInfo?.message}/>) : null}

            {query.isLoading && !data ? (<StateView status="loading" rows={6} compact/>) : query.isError && !data ? (<StateView status="error" title={tr("\u8BFB\u53D6\u73A9\u5BB6\u5386\u53F2\u5931\u8D25")} description={errorInfo?.message} requestId={errorInfo?.requestId} onRetry={() => void query.refetch()}/>) : (<DataTable<Event> rowKey={(record) => `${record.time}-${record.type}-${record.source}-${record.detail}`} columns={columns} dataSource={events} loading={query.isFetching && !query.isLoading} emptyTitle={tr("\u6682\u65E0\u5386\u53F2\u4E8B\u4EF6")} emptyDescription={hasFilters ? tr("\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6CA1\u6709\u5339\u914D\u8BB0\u5F55\u3002") : tr("\u8BE5\u73A9\u5BB6\u8FD8\u6CA1\u6709\u65E5\u5FD7\u3001\u8FDE\u63A5\u6216\u64CD\u4F5C\u8BB0\u5F55\u3002")} pagination={{
                current: data?.page ?? page,
                pageSize: data?.pageSize ?? pageSize,
                total: data?.total ?? 0,
                showSizeChanger: true,
                onChange: (nextPage, nextPageSize) => {
                    setPage(nextPage);
                    if (nextPageSize !== pageSize)
                        setPageSize(nextPageSize);
                },
            }} renderMobileCard={(record) => (<div className={styles.mobileCardBody}>
                            <Space size={6} wrap>
                                <Tag color={TYPE_COLORS[record.type] ?? 'default'}>
                                    {historyTypeLabel(record.type)}
                                </Tag>
                                <Typography.Text type="secondary">
                                    {formatDateTime(record.time)}
                                </Typography.Text>
                            </Space>
                            <Typography.Text>{record.detail || '—'}</Typography.Text>
                            <Typography.Text type="secondary">
                                {[record.role, record.worldUuid, record.source].filter(Boolean).join(' · ') || '—'}
                            </Typography.Text>
                        </div>)}/>)}
            <Typography.Text type="secondary">{tr("\u5171")}{data?.total ?? 0}{tr("\u6761\u4E8B\u4EF6\uFF1B\u5386\u53F2\u5408\u5E76\u4E86\u65E5\u5FD7\u3001\u8FDE\u63A5\u3001\u89D2\u8272\u3001\u64CD\u4F5C\u4E0E\u4E16\u754C\u91CD\u7F6E\u8BB0\u5F55\u3002")}</Typography.Text>
        </div>);
}
