import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState, type Key } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import dayjs, { type Dayjs } from 'dayjs';
import { Alert, Button, Card, Checkbox, DatePicker, Input, InputNumber, Select, Space, Tabs, Tag, Typography, type TableColumnsType, } from 'antd';
import { ClearOutlined, DeleteOutlined, ReloadOutlined, SearchOutlined, } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import DataTable from '../../shared/ui/DataTable';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import AreaTabs from '../../shared/ui/AreaTabs';
import { useWorkspace } from '../../app/providers/WorkspaceProvider';
import { workspaceLinks } from '../../shared/workspace/links';
import { ApiError } from '../../shared/api/http';
import { message } from '../../lib/feedback';
import { EMPTY_LOG_FILTER, actionDisplayText, buildDeleteLogsPayload, clampPage, formatAxisBucket, formatLogTime, type PlayerLogFilter, type PlayerLogItem, type RegenerateItem, type RoleRateItem, type TopStatItem, } from '../../entities/playerlog/helpers';
import { deletePlayerLogs, fetchPlayerLogs, fetchStatistics, playerLogKeys, } from '../../entities/playerlog/queries';
import styles from './logs.module.css';
type LogsTab = 'logs' | 'stats';
interface DeleteTarget {
    kind: 'selected' | 'all';
    ids: number[];
}
interface TrendRow {
    key: string;
    bucket: string;
    active: number;
    joins: number;
}
function parseTab(value: string | null): LogsTab {
    return value === 'stats' ? 'stats' : 'logs';
}
function errorText(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        const base = error.message || fallback;
        if (error.errorCode && !error.errorCode.startsWith('ERR_HTTP_')) {
            return `${base} (${error.errorCode})`;
        }
        return base;
    }
    if (error instanceof Error && error.message)
        return error.message;
    return fallback;
}
function errorRequestId(error: unknown): string | undefined {
    return error instanceof ApiError ? error.requestId : undefined;
}
const FILTER_FIELDS: {
    key: keyof PlayerLogFilter;
    label: string;
    placeholder: string;
}[] = [
    { key: 'name', label: tr("\u73A9\u5BB6\u540D\u79F0"), placeholder: tr("\u4F8B\u5982 Wilson") },
    { key: 'kuId', label: 'KU ID', placeholder: tr("\u4F8B\u5982 KU_xxxx") },
    { key: 'steamId', label: 'Steam ID', placeholder: tr("\u4F8B\u5982 7656...") },
    { key: 'role', label: tr("\u89D2\u8272"), placeholder: tr("\u4F8B\u5982 wilson") },
    { key: 'action', label: tr("\u52A8\u4F5C"), placeholder: tr("\u4F8B\u5982 [JoinAnnouncement]") },
    { key: 'ip', label: tr("IP \u5730\u5740"), placeholder: tr("\u4F8B\u5982 1.2.3.4") },
];
export default function PlayerLogsPage() {
    const queryClient = useQueryClient();
    const { currentWorld } = useWorkspace();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = parseTab(searchParams.get('tab'));
    // Log list state
    const [draftFilter, setDraftFilter] = useState<PlayerLogFilter>({ ...EMPTY_LOG_FILTER });
    const [appliedFilter, setAppliedFilter] = useState<PlayerLogFilter>({ ...EMPTY_LOG_FILTER });
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    // Statistics state
    const [unit, setUnit] = useState<'DAY' | 'MONTH'>('DAY');
    const [limit, setLimit] = useState(10);
    const [range, setRange] = useState<[
        Dayjs,
        Dayjs
    ]>([
        dayjs().subtract(29, 'day').startOf('day'),
        dayjs().endOf('day'),
    ]);
    const setTab = (tab: LogsTab) => {
        const next = new URLSearchParams(searchParams);
        if (tab === 'logs')
            next.delete('tab');
        else
            next.set('tab', tab);
        setSearchParams(next, { replace: true });
    };
    const logsQuery = useQuery({
        queryKey: playerLogKeys.list(appliedFilter, page, pageSize),
        queryFn: ({ signal }) => fetchPlayerLogs(appliedFilter, page, pageSize, signal),
        enabled: activeTab === 'logs',
    });
    const startDate = range[0].toISOString();
    const endDate = range[1].toISOString();
    const statsQuery = useQuery({
        queryKey: playerLogKeys.statistics({ unit, N: limit, startDate, endDate }),
        queryFn: ({ signal }) => fetchStatistics({ unit, N: limit, startDate, endDate }, signal),
        enabled: activeTab === 'stats',
        staleTime: 30000,
    });
    const logs = logsQuery.data?.items ?? [];
    const stats = statsQuery.data;
    const activeSeries = stats?.activeUsers.y1 ?? [];
    const joinSeries = stats?.activeUsers.y2 ?? [];
    const maxActive = activeSeries.length > 0 ? Math.max(...activeSeries) : 0;
    const totalActive = activeSeries.reduce((sum, value) => sum + value, 0);
    const totalJoins = joinSeries.reduce((sum, value) => sum + value, 0);
    const trendRows = useMemo<TrendRow[]>(() => {
        const x = stats?.activeUsers.x ?? [];
        const y1 = stats?.activeUsers.y1 ?? [];
        const y2 = stats?.activeUsers.y2 ?? [];
        return x.map((stamp, index) => ({
            key: `${stamp}-${index}`,
            bucket: formatAxisBucket(stamp, unit),
            active: y1[index] ?? 0,
            joins: y2[index] ?? 0,
        }));
    }, [stats, unit]);
    const roleTotal = (stats?.roleRates ?? []).reduce((sum, item) => sum + item.count, 0);
    const resetSelection = () => setSelectedIds([]);
    const applyFilter = () => {
        const next: PlayerLogFilter = {};
        for (const field of FILTER_FIELDS) {
            const value = draftFilter[field.key]?.trim();
            if (value)
                next[field.key] = value;
        }
        setAppliedFilter(next);
        setPage(1);
        resetSelection();
    };
    const resetFilter = () => {
        setDraftFilter({ ...EMPTY_LOG_FILTER });
        setAppliedFilter({ ...EMPTY_LOG_FILTER });
        setPage(1);
        resetSelection();
    };
    const toggleSelect = (id: number, checked: boolean) => {
        setSelectedIds((prev) => {
            if (checked)
                return prev.includes(id) ? prev : [...prev, id];
            return prev.filter((value) => value !== id);
        });
    };
    const handleRowSelectionChange = (keys: Key[]) => {
        setSelectedIds(keys.map((key) => Number(key)).filter((value) => Number.isInteger(value)));
    };
    const handleDeleteConfirm = async () => {
        if (!deleteTarget)
            return;
        const all = deleteTarget.kind === 'all';
        const validation = buildDeleteLogsPayload(deleteTarget.ids, all);
        if (!validation.ok) {
            throw new Error(validation.message);
        }
        try {
            await deletePlayerLogs(validation.payload);
        }
        catch (error) {
            message.error(errorText(error, tr("\u5220\u9664\u73A9\u5BB6\u65E5\u5FD7\u5931\u8D25")));
            throw error;
        }
        message.success(all ? tr("\u5DF2\u6E05\u7A7A\u5168\u90E8\u73A9\u5BB6\u65E5\u5FD7") : trTpl("\u5DF2\u5220\u9664 {0} \u6761\u73A9\u5BB6\u65E5\u5FD7", deleteTarget.ids.length));
        resetSelection();
        if (all) {
            setPage(1);
        }
        else if (logs.length <= deleteTarget.ids.length && page > 1) {
            setPage(clampPage(page - 1, logsQuery.data?.total ?? 0, pageSize));
        }
        void queryClient.invalidateQueries({ queryKey: playerLogKeys.all });
    };
    const logColumns: TableColumnsType<PlayerLogItem> = [
        {
            title: tr("\u65F6\u95F4"),
            key: 'time',
            width: 170,
            render: (_, log) => formatLogTime(log.time || log.createdAt),
        },
        {
            title: tr("\u73A9\u5BB6"),
            key: 'player',
            width: 200,
            render: (_, log) => (<div className={styles.nameCell}>
                    <Typography.Text strong>{log.name || '—'}</Typography.Text>
                    <Typography.Text type="secondary" className={styles.mono}>
                        {log.kuId || '—'}
                    </Typography.Text>
                </div>),
        },
        {
            title: tr("\u89D2\u8272"),
            dataIndex: 'role',
            key: 'role',
            width: 110,
            render: (value: string) => (value ? <Tag>{value}</Tag> : '—'),
        },
        {
            title: tr("\u52A8\u4F5C"),
            key: 'action',
            width: 200,
            render: (_, log) => (<div className={styles.nameCell}>
                    <Typography.Text>{actionDisplayText(log.action, log.actionDesc)}</Typography.Text>
                    {log.action ? (<Typography.Text type="secondary" className={styles.mono}>
                            {log.action}
                        </Typography.Text>) : null}
                </div>),
        },
        {
            title: 'Steam ID',
            dataIndex: 'steamId',
            key: 'steamId',
            width: 150,
            render: (value: string) => <span className={styles.mono}>{value || '—'}</span>,
        },
        {
            title: 'IP',
            dataIndex: 'ip',
            key: 'ip',
            width: 130,
            render: (value: string) => <span className={styles.mono}>{value || '—'}</span>,
        },
        {
            title: tr("\u96C6\u7FA4"),
            dataIndex: 'clusterName',
            key: 'clusterName',
            width: 120,
            render: (value: string) => value || '—',
        },
    ];
    const topColumns: TableColumnsType<TopStatItem> = [
        {
            title: tr("\u73A9\u5BB6"),
            key: 'player',
            render: (_, item) => (<div className={styles.nameCell}>
                    <Typography.Text strong>{item.name || '—'}</Typography.Text>
                    <Typography.Text type="secondary" className={styles.mono}>
                        {item.kuId || item.steamId || '—'}
                    </Typography.Text>
                </div>),
        },
        {
            title: tr("\u6B21\u6570"),
            dataIndex: 'count',
            key: 'count',
            width: 80,
            align: 'right',
            render: (value: number) => value ?? 0,
        },
    ];
    const roleColumns: TableColumnsType<RoleRateItem> = [
        {
            title: tr("\u89D2\u8272"),
            dataIndex: 'role',
            key: 'role',
            render: (value: string) => (value ? <Tag>{value}</Tag> : '—'),
        },
        {
            title: tr("\u73A9\u5BB6\u6570"),
            dataIndex: 'count',
            key: 'count',
            width: 90,
            align: 'right',
        },
        {
            title: tr("\u5360\u6BD4"),
            key: 'ratio',
            width: 90,
            align: 'right',
            render: (_, item) => (roleTotal > 0 ? `${((item.count / roleTotal) * 100).toFixed(1)}%` : '—'),
        },
    ];
    const regenerateColumns: TableColumnsType<RegenerateItem> = [
        {
            title: tr("\u96C6\u7FA4"),
            dataIndex: 'clusterName',
            key: 'clusterName',
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u53D1\u751F\u65F6\u95F4"),
            key: 'createdAt',
            width: 180,
            render: (_, item) => formatLogTime(item.createdAt),
        },
        {
            title: tr("\u66F4\u65B0\u65F6\u95F4"),
            key: 'updatedAt',
            width: 180,
            render: (_, item) => formatLogTime(item.updatedAt),
        },
    ];
    const trendColumns: TableColumnsType<TrendRow> = [
        { title: unit === 'MONTH' ? tr("\u6708\u4EFD") : tr("\u65E5\u671F"), dataIndex: 'bucket', key: 'bucket' },
        { title: tr("\u6D3B\u8DC3\u73A9\u5BB6\u6570"), dataIndex: 'active', key: 'active', width: 120, align: 'right' },
        { title: tr("\u52A0\u5165\u516C\u544A\u6B21\u6570"), dataIndex: 'joins', key: 'joins', width: 130, align: 'right' },
    ];
    const logsTab = (<div className={styles.tabContent}>
            <Card size="small" title={tr("\u7B5B\u9009\u6761\u4EF6")}>
                <div className={styles.filterGrid}>
                    {FILTER_FIELDS.map((field) => (<div key={field.key} className={styles.filterField}>
                            <span className={styles.filterLabel}>{field.label}</span>
                            <Input allowClear value={draftFilter[field.key] ?? ''} placeholder={field.placeholder} onChange={(event) => setDraftFilter((prev) => ({
                ...prev,
                [field.key]: event.target.value,
            }))} onPressEnter={applyFilter}/>
                        </div>))}
                </div>
                <div className={styles.filterActions}>
                    <Button type="primary" icon={<SearchOutlined />} onClick={applyFilter}>{tr("\u67E5\u8BE2")}</Button>
                    <Button onClick={resetFilter}>{tr("\u91CD\u7F6E")}</Button>
                </div>
            </Card>

            <div className={styles.toolbar}>
                <Space wrap>
                    <Typography.Text type="secondary">{tr("\u5171")}{logsQuery.data?.total ?? 0}{tr("\u6761\u65E5\u5FD7")}{selectedIds.length > 0 ? trTpl("\uFF0C\u5DF2\u9009\u62E9 {0} \u6761", selectedIds.length) : ''}
                    </Typography.Text>
                </Space>
                <Space wrap>
                    <Button icon={<ReloadOutlined />} loading={logsQuery.isFetching && !logsQuery.isLoading} onClick={() => void logsQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                    <Button danger icon={<DeleteOutlined />} disabled={selectedIds.length === 0} onClick={() => setDeleteTarget({ kind: 'selected', ids: selectedIds })}>{tr("\u5220\u9664\u6240\u9009")}</Button>
                    <Button danger icon={<ClearOutlined />} disabled={(logsQuery.data?.total ?? 0) === 0} onClick={() => setDeleteTarget({ kind: 'all', ids: [] })}>{tr("\u6E05\u7A7A\u5168\u90E8")}</Button>
                </Space>
            </div>

            {logsQuery.isLoading ? (<StateView status="loading" rows={6}/>) : logsQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u73A9\u5BB6\u65E5\u5FD7\u5931\u8D25")} description={errorText(logsQuery.error, tr("\u83B7\u53D6\u73A9\u5BB6\u65E5\u5FD7\u5931\u8D25"))} requestId={errorRequestId(logsQuery.error)} onRetry={() => void logsQuery.refetch()}/>) : (<DataTable<PlayerLogItem> rowKey={(log) => log.id} columns={logColumns} dataSource={logs} loading={logsQuery.isFetching} rowSelection={{
                selectedRowKeys: selectedIds,
                onChange: handleRowSelectionChange,
            }} pagination={{
                current: logsQuery.data?.page ?? page,
                pageSize: logsQuery.data?.pageSize ?? pageSize,
                total: logsQuery.data?.total ?? 0,
                showSizeChanger: true,
                onChange: (nextPage, nextSize) => {
                    setPage(nextPage);
                    setPageSize(nextSize);
                    resetSelection();
                },
            }} emptyTitle={tr("\u6682\u65E0\u73A9\u5BB6\u65E5\u5FD7")} emptyDescription={tr("\u8C03\u6574\u7B5B\u9009\u6761\u4EF6\uFF0C\u6216\u7B49\u5F85\u670D\u52A1\u5668\u4EA7\u751F\u65B0\u7684\u73A9\u5BB6\u65E5\u5FD7")} renderMobileCard={(log) => (<div className={styles.mobileCard}>
                            <div className={styles.mobileHeader}>
                                <Checkbox checked={selectedIds.includes(log.id)} onChange={(event) => toggleSelect(log.id, event.target.checked)}>
                                    <Typography.Text strong>{log.name || '—'}</Typography.Text>
                                </Checkbox>
                                {log.role ? <Tag>{log.role}</Tag> : null}
                            </div>
                            <Typography.Text>{actionDisplayText(log.action, log.actionDesc)}</Typography.Text>
                            <Typography.Text type="secondary" className={styles.small}>
                                {formatLogTime(log.time || log.createdAt)}
                            </Typography.Text>
                            <Typography.Text type="secondary" className={styles.mono}>
                                KU：{log.kuId || '—'} · Steam：{log.steamId || '—'}
                            </Typography.Text>
                            <Typography.Text type="secondary" className={styles.mono}>
                                IP：{log.ip || '—'}{tr("\u00B7 \u96C6\u7FA4\uFF1A")}{log.clusterName || '—'}
                            </Typography.Text>
                        </div>)}/>)}
        </div>);
    const statsTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <Space size={12} wrap>
                    <Space size={6}>
                        <span className={styles.filterLabel}>{tr("\u65F6\u95F4\u8303\u56F4")}</span>
                        <DatePicker.RangePicker allowClear={false} value={range} onChange={(dates) => {
            if (dates?.[0] && dates?.[1]) {
                setRange([dates[0], dates[1]]);
            }
        }}/>
                    </Space>
                    <Space size={6}>
                        <span className={styles.filterLabel}>{tr("\u7C92\u5EA6")}</span>
                        <Select value={unit} onChange={(value) => setUnit(value)} options={[
            { value: 'DAY', label: tr("\u6309\u5929") },
            { value: 'MONTH', label: tr("\u6309\u6708") },
        ]} className={styles.unitSelect}/>
                    </Space>
                    <Space size={6}>
                        <span className={styles.filterLabel}>{tr("\u699C\u5355\u6570\u91CF")}</span>
                        <InputNumber min={1} max={100} value={limit} onChange={(value) => {
            if (typeof value === 'number' && value > 0)
                setLimit(value);
        }} className={styles.limitInput}/>
                    </Space>
                </Space>
                <Button icon={<ReloadOutlined />} loading={statsQuery.isFetching && !statsQuery.isLoading} onClick={() => void statsQuery.refetch()}>{tr("\u5237\u65B0\u7EDF\u8BA1")}</Button>
            </div>

            {statsQuery.isLoading ? (<StateView status="loading" rows={8}/>) : statsQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u7EDF\u8BA1\u6570\u636E\u5931\u8D25")} description={errorText(statsQuery.error, tr("\u83B7\u53D6\u7EDF\u8BA1\u6570\u636E\u5931\u8D25"))} requestId={errorRequestId(statsQuery.error)} onRetry={() => void statsQuery.refetch()}/>) : stats ? (<>
                    <div className={styles.summaryGrid}>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u6D3B\u8DC3\u73A9\u5BB6\u5CF0\u503C")}</div>
                            <div className={styles.statValue}>{maxActive}</div>
                            <div className={styles.statHint}>
                                {unit === 'MONTH' ? tr("\u6309\u6708\u7EDF\u8BA1\u7684\u6700\u9AD8\u6D3B\u8DC3\u4EBA\u6570") : tr("\u6309\u5929\u7EDF\u8BA1\u7684\u6700\u9AD8\u6D3B\u8DC3\u4EBA\u6570")}
                            </div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u7D2F\u8BA1\u6D3B\u8DC3\u4EBA\u6B21")}</div>
                            <div className={styles.statValue}>{totalActive}</div>
                            <div className={styles.statHint}>{tr("\u6240\u9009\u533A\u95F4\u5185\u5404\u5468\u671F\u6D3B\u8DC3\u73A9\u5BB6\u6570\u4E4B\u548C")}</div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u52A0\u5165\u516C\u544A\u6B21\u6570")}</div>
                            <div className={styles.statValue}>{totalJoins}</div>
                            <div className={styles.statHint}>{tr("\u6240\u9009\u533A\u95F4\u5185\u73A9\u5BB6\u52A0\u5165\u516C\u544A\u603B\u6570")}</div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u7EDF\u8BA1\u5468\u671F\u6570")}</div>
                            <div className={styles.statValue}>{trendRows.length}</div>
                            <div className={styles.statHint}>
                                {dayjs(startDate).format('YYYY-MM-DD')}{tr("\u81F3")}{dayjs(endDate).format('YYYY-MM-DD')}
                            </div>
                        </div>
                    </div>

                    <Card size="small" title={tr("\u6D3B\u8DC3\u73A9\u5BB6\u8D8B\u52BF")} className={styles.tableCard}>
                        <DataTable<TrendRow> rowKey={(row) => row.key} columns={trendColumns} dataSource={trendRows} pagination={{ pageSize: 10, showSizeChanger: false }} emptyTitle={tr("\u6240\u9009\u533A\u95F4\u6682\u65E0\u6D3B\u8DC3\u73A9\u5BB6\u6570\u636E")} renderMobileCard={(row) => (<div className={styles.mobileCard}>
                                    <Typography.Text strong>{row.bucket}</Typography.Text>
                                    <Typography.Text type="secondary" className={styles.small}>{tr("\u6D3B\u8DC3\u73A9\u5BB6\uFF1A")}{row.active}{tr("\u00B7 \u52A0\u5165\u516C\u544A\uFF1A")}{row.joins}
                                    </Typography.Text>
                                </div>)}/>
                    </Card>

                    <div className={styles.twoColumnGrid}>
                        <Card size="small" title={tr("\u6B7B\u4EA1\u6B21\u6570\u6392\u884C")} className={styles.tableCard}>
                            <DataTable<TopStatItem> rowKey={(item) => `${item.id}-${item.name}-${item.kuId}`} columns={topColumns} dataSource={stats.topDeaths} pagination={false} emptyTitle={tr("\u6682\u65E0\u6B7B\u4EA1\u8BB0\u5F55")} renderMobileCard={(item) => (<div className={styles.mobileRow}>
                                        <Typography.Text strong>{item.name || '—'}</Typography.Text>
                                        <Tag>{item.count}{tr("\u6B21")}</Tag>
                                    </div>)}/>
                        </Card>
                        <Card size="small" title={tr("\u767B\u5F55\u6B21\u6570\u6392\u884C")} className={styles.tableCard}>
                            <DataTable<TopStatItem> rowKey={(item) => `${item.id}-${item.name}-${item.kuId}`} columns={topColumns} dataSource={stats.topLogins} pagination={false} emptyTitle={tr("\u6682\u65E0\u767B\u5F55\u8BB0\u5F55")} renderMobileCard={(item) => (<div className={styles.mobileRow}>
                                        <Typography.Text strong>{item.name || '—'}</Typography.Text>
                                        <Tag>{item.count}{tr("\u6B21")}</Tag>
                                    </div>)}/>
                        </Card>
                        <Card size="small" title={tr("\u5728\u7EBF\u6D3B\u8DC3\u6392\u884C")} className={styles.tableCard}>
                            <DataTable<TopStatItem> rowKey={(item) => `${item.id}-${item.name}-${item.kuId}`} columns={topColumns} dataSource={stats.topActive} pagination={false} emptyTitle={tr("\u6682\u65E0\u6D3B\u8DC3\u8BB0\u5F55")} renderMobileCard={(item) => (<div className={styles.mobileRow}>
                                        <Typography.Text strong>{item.name || '—'}</Typography.Text>
                                        <Tag>{item.count}{tr("\u6B21")}</Tag>
                                    </div>)}/>
                        </Card>
                    </div>

                    <div className={styles.twoColumnGrid}>
                        <Card size="small" title={tr("\u89D2\u8272\u5206\u5E03")} className={styles.tableCard}>
                            <DataTable<RoleRateItem> rowKey={(item) => item.role || 'unknown'} columns={roleColumns} dataSource={stats.roleRates} pagination={false} emptyTitle={tr("\u6682\u65E0\u89D2\u8272\u6570\u636E")} renderMobileCard={(item) => (<div className={styles.mobileRow}>
                                        <Tag>{item.role || '—'}</Tag>
                                        <Typography.Text strong>{item.count}{tr("\u4EBA")}</Typography.Text>
                                    </div>)}/>
                        </Card>
                        <Card size="small" title={tr("\u6700\u8FD1\u91CD\u7F6E\u8BB0\u5F55")} className={styles.tableCard}>
                            <DataTable<RegenerateItem> rowKey={(item) => item.id} columns={regenerateColumns} dataSource={stats.regenerates} pagination={false} emptyTitle={tr("\u6682\u65E0\u91CD\u7F6E\u8BB0\u5F55")} renderMobileCard={(item) => (<div className={styles.mobileCard}>
                                        <Typography.Text strong>{item.clusterName || '—'}</Typography.Text>
                                        <Typography.Text type="secondary" className={styles.small}>
                                            {formatLogTime(item.createdAt)}
                                        </Typography.Text>
                                    </div>)}/>
                        </Card>
                    </div>
                </>) : null}
        </div>);
    const tabItems = [
        { key: 'logs', label: tr("\u73A9\u5BB6\u65E5\u5FD7"), children: logsTab },
        { key: 'stats', label: tr("\u6570\u636E\u7EDF\u8BA1"), children: statsTab },
    ];
    const deleteIsAll = deleteTarget?.kind === 'all';
    return (<div className={styles.page}>
            <PageHeader title={tr("\u73A9\u5BB6\u65E5\u5FD7\u4E0E\u7EDF\u8BA1")} description={tr("\u6309\u6761\u4EF6\u67E5\u8BE2\u73A9\u5BB6\u884C\u4E3A\u65E5\u5FD7\uFF0C\u6E05\u7406\u5386\u53F2\u65E5\u5FD7\u5E76\u67E5\u770B\u6D3B\u8DC3\u3001\u6B7B\u4EA1\u3001\u767B\u5F55\u4E0E\u89D2\u8272\u7EDF\u8BA1")}/>
            <AreaTabs activeKey="logs" items={[
                { key: 'center', label: tr("\u73A9\u5BB6\u4E2D\u5FC3"), to: workspaceLinks.players(currentWorld?.uuid) },
                { key: 'live', label: tr("\u5B9E\u65F6\u73A9\u5BB6"), to: workspaceLinks.monitorPlayers() },
                { key: 'logs', label: tr("\u73A9\u5BB6\u65E5\u5FD7"), to: workspaceLinks.playerLogs() },
                { key: 'inventory', label: tr("\u80CC\u5305\u5FEB\u7167"), to: workspaceLinks.inventory(currentWorld?.uuid) },
            ]}/>

            <Tabs activeKey={activeTab} onChange={(key) => setTab(key as LogsTab)} items={tabItems}/>

            {activeTab === 'logs' ? (<Alert type="info" showIcon title={tr("\u65E5\u5FD7\u5220\u9664\u4E0D\u53EF\u6062\u590D")} description={tr("\u5220\u9664\u6240\u9009\u65E5\u5FD7\u6216\u6E05\u7A7A\u5168\u90E8\u65E5\u5FD7\u524D\uFF0C\u9700\u8981\u8F93\u5165\u786E\u8BA4\u6587\u5B57\u8FDB\u884C\u4E8C\u6B21\u786E\u8BA4\u3002")}/>) : null}

            <ConfirmAction open={deleteTarget !== null} risk="high" title={deleteIsAll ? tr("\u6E05\u7A7A\u5168\u90E8\u73A9\u5BB6\u65E5\u5FD7") : tr("\u5220\u9664\u6240\u9009\u73A9\u5BB6\u65E5\u5FD7")} description={deleteIsAll
            ? tr("\u5C06\u6C38\u4E45\u5220\u9664\u5168\u90E8\u73A9\u5BB6\u65E5\u5FD7\u8BB0\u5F55\uFF0C\u6B64\u64CD\u4F5C\u4E0D\u53EF\u6062\u590D\u3002") : trTpl("\u5C06\u6C38\u4E45\u5220\u9664\u9009\u4E2D\u7684 {0} \u6761\u73A9\u5BB6\u65E5\u5FD7\u8BB0\u5F55\u3002", deleteTarget?.ids.length ?? 0)} impact={tr("\u5220\u9664\u540E\u5C06\u5F71\u54CD\u57FA\u4E8E\u73A9\u5BB6\u65E5\u5FD7\u7684\u7EDF\u8BA1\u6570\u636E\uFF0C\u8BF7\u8C28\u614E\u64CD\u4F5C\u3002")} confirmText={deleteIsAll ? tr("\u6E05\u7A7A\u5168\u90E8\u65E5\u5FD7") : tr("\u786E\u8BA4\u5220\u9664\u65E5\u5FD7")} okText={deleteIsAll ? tr("\u786E\u8BA4\u6E05\u7A7A") : tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => setDeleteTarget(null)} onConfirm={handleDeleteConfirm} onSuccess={() => setDeleteTarget(null)}/>
        </div>);
}
