import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState, type MouseEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Alert, Input, Select, Space, Tag, Typography, type TableColumnsType, } from 'antd';
import DataTable from '../../shared/ui/DataTable';
import StateView from '../../shared/ui/StateView';
import PrefabTag from '../../shared/ui/PrefabTag';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { formatDateTime, formatRelativeTime, isValidKuId, roleLabel, type PlayerListFilter, } from '../../entities/player/helpers';
import type { Identity } from '../../entities/player/schemas';
import { fetchPlayerList, playerKeys } from './api';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
const STATUS_OPTIONS = [
    { value: '', label: tr("\u5168\u90E8\u72B6\u6001") },
    { value: 'online', label: tr("\u5728\u7EBF") },
    { value: 'offline', label: tr("\u79BB\u7EBF") },
    { value: 'admin', label: tr("\u7BA1\u7406\u5458") },
    { value: 'whitelisted', label: tr("\u767D\u540D\u5355") },
    { value: 'banned', label: tr("\u5C01\u7981") },
];
const ROLE_OPTIONS = [
    { value: 'admin', label: tr("admin\uFF08\u7BA1\u7406\u5458\uFF09") },
    { value: 'whitelisted', label: tr("whitelisted\uFF08\u767D\u540D\u5355\uFF09") },
    { value: 'banned', label: tr("banned\uFF08\u5C01\u7981\uFF09") },
];
export interface AllPlayersTabProps {
    active: boolean;
    worldFilter: string;
    worldNames: Record<string, string>;
    onOpenPlayer: (kuId: string, world?: string) => void;
}
function stopRowClick(event: MouseEvent<HTMLElement>) {
    event.stopPropagation();
}
export default function AllPlayersTab({ active, worldFilter, worldNames, onOpenPlayer, }: AllPlayersTabProps) {
    const { connectionState } = useRealtime();
    const pollInterval = connectionState === 'connected' ? false : 5000;
    const [qInput, setQInput] = useState('');
    const [q, setQ] = useState('');
    const [status, setStatus] = useState('');
    const [roleInput, setRoleInput] = useState('');
    const [role, setRole] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const filter: PlayerListFilter = {
        page,
        pageSize,
        q,
        status,
        role,
        world: worldFilter,
    };
    const query = useQuery({
        queryKey: playerKeys.list(filter),
        queryFn: ({ signal }) => fetchPlayerList(filter, signal),
        enabled: active,
        staleTime: 3000,
        placeholderData: keepPreviousData,
        refetchInterval: active ? pollInterval : false,
        refetchIntervalInBackground: false,
    });
    const data = query.data;
    const items = useMemo(() => data?.items ?? [], [data]);
    const hasAnyIp = useMemo(() => items.some((item) => item.ip.trim() !== ''), [items]);
    const errorInfo = query.error
        ? describePlayerError(query.error, tr("\u8BFB\u53D6\u73A9\u5BB6\u5217\u8868\u5931\u8D25"))
        : null;
    const applyRole = (value: string) => {
        const next = value.trim();
        setRoleInput(value);
        if (next !== role) {
            setRole(next);
            setPage(1);
        }
    };
    const applySearch = (value: string) => {
        const next = value.trim();
        setQInput(value);
        setQ(next);
        setPage(1);
    };
    const columns: TableColumnsType<Identity> = [
        {
            title: tr("\u73A9\u5BB6"),
            key: 'player',
            width: 240,
            render: (_: unknown, record) => (<Space orientation="vertical" size={2}>
                    <Typography.Text strong>{record.name || tr("\u672A\u547D\u540D\u73A9\u5BB6")}</Typography.Text>
                    {isValidKuId(record.kuId) ? (<span onClick={stopRowClick}>
                            <Typography.Text code copyable={{ text: record.kuId.trim() }}>
                                {record.kuId.trim()}
                            </Typography.Text>
                        </span>) : (<Typography.Text type="secondary">{tr("\u65E0 KuId")}</Typography.Text>)}
                </Space>),
        },
        {
            title: 'SteamID',
            dataIndex: 'steamId',
            key: 'steamId',
            width: 170,
            render: (value: string) => (value ? (<span onClick={stopRowClick}>
                        <Typography.Text code copyable={{ text: value }}>{value}</Typography.Text>
                    </span>) : '—'),
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'online',
            width: 90,
            render: (_: unknown, record) => (<Tag color={record.online ? 'green' : 'default'}>{record.online ? tr("\u5728\u7EBF") : tr("\u79BB\u7EBF")}</Tag>),
        },
        {
            title: tr("\u89D2\u8272 / \u8EAB\u4EFD"),
            key: 'roles',
            width: 220,
            render: (_: unknown, record) => (<Space size={4} wrap>
                    {record.prefab ? <PrefabTag prefab={record.prefab} color="geekblue"/> : null}
                    {record.roles.length > 0 ? (record.roles.map((item) => (<Tag key={item} color={item === 'banned' ? 'red' : item === 'admin' ? 'blue' : 'cyan'}>
                                {roleLabel(item)}
                            </Tag>))) : !record.prefab ? (<Typography.Text type="secondary">—</Typography.Text>) : null}
                </Space>),
        },
        {
            title: tr("\u6700\u8FD1\u5728\u7EBF"),
            dataIndex: 'lastOnlineAt',
            key: 'lastOnlineAt',
            width: 210,
            render: (value: string | null | undefined) => (value ? (<Space orientation="vertical" size={0}>
                        <span>{formatDateTime(value)}</span>
                        <Typography.Text type="secondary">{formatRelativeTime(value)}</Typography.Text>
                    </Space>) : '—'),
        },
        {
            title: tr("\u6700\u8FD1\u4E16\u754C"),
            key: 'lastWorld',
            width: 150,
            render: (_: unknown, record) => {
                const world = record.lastWorld || record.worldUuid;
                return world ? worldNames[world] || world : '—';
            },
        },
        ...(hasAnyIp
            ? [
                {
                    title: 'IP',
                    dataIndex: 'ip',
                    key: 'ip',
                    width: 140,
                    render: (value: string) => value || '—',
                } as TableColumnsType<Identity>[number],
            ]
            : []),
    ];
    const openPlayer = (record: Identity) => {
        if (!isValidKuId(record.kuId))
            return;
        onOpenPlayer(record.kuId.trim(), record.online ? record.worldUuid || undefined : undefined);
    };
    const handleRowEvent = (record: Identity, event: MouseEvent<HTMLElement>) => {
        if (!isValidKuId(record.kuId))
            return;
        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input, .ant-typography-copy, .ant-select'))
            return;
        openPlayer(record);
    };
    return (<div className={styles.tabStack}>
            <div className={styles.filterBar}>
                <Input.Search allowClear value={qInput} placeholder={tr("\u641C\u7D22\u540D\u79F0\u3001KuId \u6216 SteamID")} aria-label={tr("\u641C\u7D22\u73A9\u5BB6")} className={styles.filterSearch} onChange={(event) => {
            const value = event.target.value;
            setQInput(value);
            if (value === '' && q !== '') {
                setQ('');
                setPage(1);
            }
        }} onSearch={applySearch}/>
                <Select value={status} aria-label={tr("\u73A9\u5BB6\u72B6\u6001\u7B5B\u9009")} className={styles.filterSelectSmall} options={STATUS_OPTIONS} onChange={(value) => {
            setStatus(value);
            setPage(1);
        }}/>
                <Input allowClear value={roleInput} placeholder={tr("\u89D2\u8272/\u8EAB\u4EFD\uFF08\u56DE\u8F66\u5E94\u7528\uFF0C\u5982 wilson\u3001admin\uFF09")} aria-label={tr("\u89D2\u8272\u6216\u8EAB\u4EFD\u7B5B\u9009")} list="player-role-options" className={styles.filterSelect} onChange={(event) => {
            const value = event.target.value;
            setRoleInput(value);
            if (value === '' && role !== '') {
                setRole('');
                setPage(1);
            }
        }} onPressEnter={() => applyRole(roleInput)} onBlur={() => applyRole(roleInput)}/>
                <datalist id="player-role-options">
                    {ROLE_OPTIONS.map((option) => (<option key={option.value} value={option.value} label={option.label}/>))}
                </datalist>
                <Typography.Text type="secondary">{tr("\u5171")}{data?.total ?? 0}{tr("\u540D\u5DF2\u77E5\u73A9\u5BB6")}</Typography.Text>
            </div>

            {query.isError && data ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u73A9\u5BB6\u5217\u8868\u5931\u8D25")} description={errorInfo?.message}/>) : null}

            {query.isLoading && !data ? (<StateView status="loading" rows={6} compact/>) : query.isError && !data ? (<StateView status="error" title={tr("\u8BFB\u53D6\u73A9\u5BB6\u5217\u8868\u5931\u8D25")} description={errorInfo?.message} requestId={errorInfo?.requestId} onRetry={() => void query.refetch()}/>) : (<DataTable<Identity> rowKey={(record) => record.kuId || record.steamId || record.name} columns={columns} dataSource={items} loading={query.isFetching && !query.isLoading} emptyTitle={tr("\u6CA1\u6709\u627E\u5230\u73A9\u5BB6")} emptyDescription={tr("\u8BF7\u8C03\u6574\u641C\u7D22\u5173\u952E\u5B57\u3001\u72B6\u6001\u6216\u4E16\u754C\u7B5B\u9009\u540E\u91CD\u8BD5\u3002")} pagination={{
                current: data?.page ?? page,
                pageSize: data?.pageSize ?? pageSize,
                total: data?.total ?? 0,
                showSizeChanger: true,
                onChange: (nextPage, nextPageSize) => {
                    setPage(nextPage);
                    if (nextPageSize !== pageSize)
                        setPageSize(nextPageSize);
                },
            }} onRow={(record) => {
                const clickable = isValidKuId(record.kuId);
                return {
                    onClick: clickable ? (event) => handleRowEvent(record, event) : undefined,
                    style: { cursor: clickable ? 'pointer' : 'default' },
                };
            }} renderMobileCard={(record) => {
                const clickable = isValidKuId(record.kuId);
                return (<div className={styles.mobilePlayerCard} style={{ cursor: clickable ? 'pointer' : 'default' }} onClick={clickable ? (event) => handleRowEvent(record, event) : undefined}>
                            <div className={styles.mobilePlayerHead}>
                                <Space size={6} wrap>
                                    <Typography.Text strong>{record.name || tr("\u672A\u547D\u540D\u73A9\u5BB6")}</Typography.Text>
                                    <Tag color={record.online ? 'green' : 'default'}>
                                        {record.online ? tr("\u5728\u7EBF") : tr("\u79BB\u7EBF")}
                                    </Tag>
                                    {record.prefab ? <PrefabTag prefab={record.prefab} color="geekblue"/> : null}
                                </Space>
                                {record.online ? null : (<Typography.Text type="secondary">
                                        {formatRelativeTime(record.lastOnlineAt)}
                                    </Typography.Text>)}
                            </div>
                            {isValidKuId(record.kuId) ? (<span onClick={stopRowClick}>
                                    <Typography.Text code copyable={{ text: record.kuId.trim() }}>
                                        {record.kuId.trim()}
                                    </Typography.Text>
                                </span>) : (<Typography.Text type="secondary">{tr("\u65E0 KuId")}</Typography.Text>)}
                            <Typography.Text type="secondary">
                                {[
                    record.steamId ? `SteamID: ${record.steamId}` : '',
                    record.lastWorld || record.worldUuid
                        ? trTpl("\u6700\u8FD1\u4E16\u754C\uFF1A{0}", worldNames[record.lastWorld || record.worldUuid] || record.lastWorld || record.worldUuid) : '',
                    record.ip ? `IP: ${record.ip}` : '',
                ].filter(Boolean).join(' · ') || '—'}
                            </Typography.Text>
                            {record.roles.length > 0 ? (<Space size={4} wrap>
                                    {record.roles.map((item) => (<Tag key={item} color={item === 'banned' ? 'red' : item === 'admin' ? 'blue' : 'cyan'}>
                                            {roleLabel(item)}
                                        </Tag>))}
                                </Space>) : null}
                        </div>);
            }}/>)}
        </div>);
}
