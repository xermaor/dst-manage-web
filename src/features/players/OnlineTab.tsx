import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, type Key, type MouseEvent } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Alert, Button, Checkbox, Space, Tag, Tooltip, Typography, type TableColumnsType, } from 'antd';
import { Link } from 'react-router-dom';
import { workspaceLinks } from '../../shared/workspace/links';
import DataTable from '../../shared/ui/DataTable';
import StateView from '../../shared/ui/StateView';
import PrefabTag from '../../shared/ui/PrefabTag';
import { actionLabel, flattenOnlinePlayers, getQuickActions, isValidKuId, playerRowKey, vitalPercent, vitalTone, type OnlinePlayer, } from '../../entities/player/helpers';
import type { ActionMeta, OnlineResult, PlayerSnapshot } from '../../entities/player/schemas';
import PlayerBadges from './PlayerBadges';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
const QUICK_LABELS: Record<string, string> = {
    restore_vitals: tr("\u6062\u590D\u72B6\u6001"),
    set_godmode: tr("\u65E0\u654C"),
    kick: tr("\u8E22\u51FA"),
    respawn: tr("\u590D\u6D3B"),
};
const VITAL_KEYS = ['health', 'hunger', 'sanity'] as const;
function resolvePlayerKey(keys: readonly Key[], players: readonly OnlinePlayer[]): string[] {
    const wanted = new Set(keys.map((key) => String(key)));
    const result: string[] = [];
    for (const player of players) {
        const key = playerRowKey(player);
        if (wanted.has(key))
            result.push(key);
    }
    return result;
}
function CompactVitals({ snapshot }: {
    snapshot: PlayerSnapshot;
}) {
    return (<div className={styles.compactVitals}>
            {VITAL_KEYS.map((key) => {
            const label = key === 'health' ? tr("\u751F\u547D") : key === 'hunger' ? tr("\u9965\u997F") : tr("\u7406\u667A");
            const percent = vitalPercent(snapshot[key]);
            const tone = vitalTone(percent);
            return (<div key={key} className={styles.miniVital} title={`${label} ${Math.round(percent)}%`}>
                        <span className={styles.miniVitalLabel}>{label}</span>
                        <div className={styles.miniVitalTrack}>
                            <div className={styles.miniVitalFill} data-tone={tone} style={{ width: `${percent}%` }}/>
                        </div>
                        <span className={styles.miniVitalPercent} data-tone={tone}>
                            {Math.round(percent)}%
                        </span>
                    </div>);
        })}
        </div>);
}
function PlayerTools({ player }: { player: OnlinePlayer }) {
    if (!player.worldUuid || !isValidKuId(player.kuId))
        return null;
    return (<Space size={8}>
        <Link to={workspaceLinks.inventory(player.worldUuid, player.kuId)}>{tr('背包快照')}</Link>
        <Link to={workspaceLinks.tooManyItems(player.worldUuid, player.kuId)}>{tr('物品助手')}</Link>
    </Space>);
}
function stopRowClick(event: MouseEvent<HTMLElement>) {
    event.stopPropagation();
}
export interface OnlineTabProps {
    onlineQuery: UseQueryResult<OnlineResult, Error>;
    worldFilter: string;
    worldNames: Record<string, string>;
    actions: readonly ActionMeta[];
    selectedKeys: readonly Key[];
    onSelectedKeysChange: (keys: Key[]) => void;
    onOpenPlayer: (kuId: string, world?: string) => void;
    onOpenAction: (kuId: string, world: string, actionId: string) => void;
}
export default function OnlineTab({ onlineQuery, worldFilter, worldNames, actions, selectedKeys, onSelectedKeysChange, onOpenPlayer, onOpenAction, }: OnlineTabProps) {
    const result = onlineQuery.data;
    const players = useMemo(() => flattenOnlinePlayers(result ?? { worlds: [], errors: [], requestedAt: '' }), [result]);
    const quickActions = useMemo(() => getQuickActions(actions), [actions]);
    const errors = useMemo(() => {
        const list = result?.errors ?? [];
        if (!worldFilter || worldFilter === 'all')
            return list;
        return list.filter((item) => item.worldUuid === worldFilter);
    }, [result, worldFilter]);
    const selectedSet = useMemo(() => new Set(selectedKeys.map((key) => String(key))), [selectedKeys]);
    const visibleSelectedKeys = useMemo(() => resolvePlayerKey(selectedKeys, players), [selectedKeys, players]);
    const togglePlayer = (player: OnlinePlayer, checked: boolean) => {
        if (!isValidKuId(player.kuId))
            return;
        const key = playerRowKey(player);
        const next = new Set(visibleSelectedKeys);
        if (checked)
            next.add(key);
        else
            next.delete(key);
        onSelectedKeysChange(Array.from(next));
    };
    const errorInfo = onlineQuery.error
        ? describePlayerError(onlineQuery.error, tr("\u8BFB\u53D6\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25"))
        : null;
    if (onlineQuery.isLoading && !result) {
        return <StateView status="loading" rows={6} title={tr("\u6B63\u5728\u8BFB\u53D6\u5728\u7EBF\u73A9\u5BB6\u5FEB\u7167")}/>;
    }
    if (onlineQuery.isError && !result) {
        return (<StateView status="error" title={tr("\u8BFB\u53D6\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25")} description={errorInfo?.message} requestId={errorInfo?.requestId} onRetry={() => void onlineQuery.refetch()}/>);
    }
    const handleRowEvent = (player: OnlinePlayer, event: MouseEvent<HTMLElement>) => {
        const kuId = isValidKuId(player.kuId) ? player.kuId.trim() : '';
        if (!kuId)
            return;
        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input, .ant-checkbox-wrapper, .ant-typography-copy, .ant-select, .ant-dropdown-trigger')) {
            return;
        }
        onOpenPlayer(kuId, player.worldUuid);
    };
    const columns: TableColumnsType<OnlinePlayer> = [
        {
            title: tr("\u89D2\u8272"),
            key: 'prefab',
            width: 140,
            render: (_: unknown, record) => (<Space orientation="vertical" size={2}>
                    {record.prefab ? <PrefabTag prefab={record.prefab} color="geekblue"/> : <Tag color="geekblue">{tr("\u672A\u77E5\u89D2\u8272")}</Tag>}
                    <Typography.Text type="secondary">{tr("\u7B2C")}{Math.floor(record.day)}{tr("\u5929")}</Typography.Text>
                </Space>),
        },
        {
            title: tr("\u73A9\u5BB6"),
            key: 'player',
            width: 230,
            render: (_: unknown, record) => {
                const kuId = isValidKuId(record.kuId) ? record.kuId.trim() : '';
                return (<Space orientation="vertical" size={2} className={styles.playerCell}>
                    <Typography.Text strong>{record.name || tr("\u672A\u547D\u540D\u73A9\u5BB6")}</Typography.Text>
                    {kuId ? (<span onClick={stopRowClick}>
                            <Typography.Text code copyable={{ text: kuId }}>
                                {kuId}
                            </Typography.Text>
                        </span>) : (<Typography.Text type="secondary">{tr("\u65E0 KuId")}</Typography.Text>)}
                    {record.steamId ? (<Typography.Text type="secondary" className={styles.monoSmall}>
                            SteamID: {record.steamId}
                        </Typography.Text>) : null}
                </Space>);
            },
        },
        {
            title: tr("\u4E16\u754C"),
            dataIndex: 'worldUuid',
            key: 'world',
            width: 140,
            render: (value: string) => worldNames[value] || value || '—',
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'status',
            render: (_: unknown, record) => <PlayerBadges snapshot={record} online/>,
        },
        {
            title: tr("\u751F\u547D / \u9965\u997F / \u7406\u667A"),
            key: 'vitals',
            width: 250,
            render: (_: unknown, record) => <CompactVitals snapshot={record}/>,
        },
        {
            title: tr("\u5FEB\u6377\u64CD\u4F5C"),
            key: 'actions',
            width: 260,
            render: (_: unknown, record) => {
                const kuId = isValidKuId(record.kuId) ? record.kuId.trim() : '';
                return (<Space size={4} wrap>
                    {quickActions.length === 0 ? (<Typography.Text type="secondary">—</Typography.Text>) : (quickActions.map((meta) => (<Tooltip key={meta.id} title={actionLabel(meta)}>
                                <Button size="small" disabled={!kuId} onClick={(event) => {
                        event.stopPropagation();
                        if (kuId)
                            onOpenAction(kuId, record.worldUuid, meta.id);
                    }}>
                                    {QUICK_LABELS[meta.id] ?? actionLabel(meta)}
                                </Button>
                            </Tooltip>)))}
                    <Button size="small" type="link" disabled={!kuId} onClick={(event) => {
                    event.stopPropagation();
                    if (kuId)
                        onOpenPlayer(kuId, record.worldUuid);
                }}>{tr("\u8BE6\u60C5")}</Button>
                    <PlayerTools player={record}/>
                </Space>);
            },
        },
    ];
    return (<div className={styles.tabStack}>
            {onlineQuery.isError && result ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25")} description={errorInfo?.message}/>) : null}

            {errors.length > 0 ? (<div className={styles.errorList}>
                    {errors.map((item, index) => (<Alert key={`${item.worldUuid}-${item.errorCode}-${index}`} type="warning" showIcon title={trTpl("\u4E16\u754C {0} \u5FEB\u7167\u8BFB\u53D6\u5931\u8D25", worldNames[item.worldUuid] || item.worldUuid || tr("\u672A\u77E5"))} description={<Space orientation="vertical" size={2}>
                                    <span>{item.message || tr("\u65E0\u6CD5\u83B7\u53D6\u8BE5\u4E16\u754C\u7684\u5728\u7EBF\u73A9\u5BB6\u5FEB\u7167")}</span>
                                    {item.errorCode ? <Typography.Text code>{item.errorCode}</Typography.Text> : null}
                                </Space>}/>))}
                </div>) : null}

            <DataTable<OnlinePlayer> rowKey={playerRowKey} columns={columns} dataSource={players} loading={onlineQuery.isFetching && !onlineQuery.isLoading} pagination={{ pageSize: 20, showSizeChanger: true }} rowSelection={{
            selectedRowKeys: visibleSelectedKeys,
            onChange: (keys) => onSelectedKeysChange(keys),
            getCheckboxProps: (record) => ({ disabled: !isValidKuId(record.kuId) }),
        }} onRow={(record) => {
            const clickable = isValidKuId(record.kuId);
            return {
                onClick: clickable ? (event) => handleRowEvent(record, event) : undefined,
                style: { cursor: clickable ? 'pointer' : 'default' },
            };
        }} emptyTitle={tr("\u5F53\u524D\u6CA1\u6709\u5728\u7EBF\u73A9\u5BB6")} emptyDescription={errors.length > 0
            ? tr("\u90E8\u5206\u4E16\u754C\u5FEB\u7167\u8BFB\u53D6\u5931\u8D25\uFF0C\u65E0\u6CD5\u786E\u5B9A\u662F\u5426\u8FD8\u6709\u5728\u7EBF\u73A9\u5BB6\u3002") : tr("\u672A\u53D1\u73B0\u5728\u7EBF\u73A9\u5BB6\uFF1B\u53EF\u5207\u6362\u4E16\u754C\u7B5B\u9009\u6216\u7A0D\u540E\u5237\u65B0\u3002")} renderMobileCard={(record) => {
            const key = playerRowKey(record);
            const kuId = isValidKuId(record.kuId) ? record.kuId.trim() : '';
            const clickable = Boolean(kuId);
            return (<div className={styles.mobilePlayerCard} style={{ cursor: clickable ? 'pointer' : 'default' }} onClick={clickable ? (event) => handleRowEvent(record, event) : undefined}>
                            <div className={styles.mobilePlayerHead}>
                                <span onClick={stopRowClick}>
                                    <Checkbox checked={selectedSet.has(key)} disabled={!kuId} onChange={(event) => togglePlayer(record, event.target.checked)}/>
                                </span>
                                <Space size={6} wrap>
                                    <Typography.Text strong>{record.name || tr("\u672A\u547D\u540D\u73A9\u5BB6")}</Typography.Text>
                                    {record.prefab ? <PrefabTag prefab={record.prefab} color="geekblue"/> : <Tag color="geekblue">{tr("\u672A\u77E5\u89D2\u8272")}</Tag>}
                                </Space>
                                <Typography.Text type="secondary">
                                    {worldNames[record.worldUuid] || record.worldUuid}{tr("\u00B7 \u7B2C")}{Math.floor(record.day)}{tr("\u5929")}</Typography.Text>
                            </div>
                            {kuId ? (<span onClick={stopRowClick}>
                                    <Typography.Text code copyable={{ text: kuId }}>
                                        {kuId}
                                    </Typography.Text>
                                </span>) : (<Typography.Text type="secondary">{tr("\u65E0 KuId")}</Typography.Text>)}
                            <PlayerBadges snapshot={record} online/>
                            <CompactVitals snapshot={record}/>
                            <Space size={4} wrap>
                                {quickActions.map((meta) => (<Button key={meta.id} size="small" disabled={!kuId} onClick={(event) => {
                        event.stopPropagation();
                        if (kuId)
                            onOpenAction(kuId, record.worldUuid, meta.id);
                    }}>
                                        {QUICK_LABELS[meta.id] ?? actionLabel(meta)}
                                    </Button>))}
                                <PlayerTools player={record}/>
                            </Space>
                        </div>);
        }}/>
        </div>);
}
