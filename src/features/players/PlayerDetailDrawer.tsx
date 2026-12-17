import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { Alert, Avatar, Button, Card, Descriptions, Drawer, Space, Tabs, Tag, Typography, } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import PrefabTag from '../../shared/ui/PrefabTag';
import { workspaceLinks } from '../../shared/workspace/links';
import { playerLink } from './usePlayerScope';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { actionLabel, formatDateTime, formatRelativeTime, historyTypeLabel, isValidKuId, roleLabel, } from '../../entities/player/helpers';
import type { ActionMeta, Event, PlayerDetail, PlayerSnapshot } from '../../entities/player/schemas';
import { fetchPlayerDetail, playerKeys } from './api';
import { describePlayerError, type PlayerActionErrorInfo } from './errors';
import PlayerActionsTab from './PlayerActionsTab';
import PlayerBadges from './PlayerBadges';
import PlayerHistoryTab from './PlayerHistoryTab';
import PlayerInventoryTab from './PlayerInventoryTab';
import PlayerVitals from './PlayerVitals';
import styles from './PlayersPage.module.css';
export interface PlayerDetailTarget {
    kuId: string;
    world?: string;
    actionId?: string;
}
export interface PlayerDetailDrawerProps {
    target: PlayerDetailTarget | null;
    worldNames: Record<string, string>;
    actions: readonly ActionMeta[];
    actionsLoading: boolean;
    actionsError?: PlayerActionErrorInfo | null;
    onRetryActions: () => void;
    onClose: () => void;
    onOpenJobs?: () => void;
}
type DetailTab = 'overview' | 'inventory' | 'actions' | 'history' | 'permissions';
function worldDisplay(worldUuid: string | undefined, worldNames: Record<string, string>): string {
    if (!worldUuid)
        return '—';
    return worldNames[worldUuid] || worldUuid;
}
function uniqueRoles(snapshot: PlayerSnapshot | null, detail: PlayerDetail): string[] {
    const seen = new Set<string>();
    const roles: string[] = [];
    for (const role of [...detail.identity.roles, ...(snapshot?.roles ?? [])]) {
        const key = role.trim();
        if (!key)
            continue;
        const lower = key.toLowerCase();
        if (seen.has(lower))
            continue;
        seen.add(lower);
        roles.push(key);
    }
    return roles;
}
function RecentEvents({ events }: {
    events: readonly Event[];
}) {
    if (events.length === 0) {
        return <Typography.Text type="secondary">{tr("\u6682\u65E0\u8FD1\u671F\u4E8B\u4EF6\u3002")}</Typography.Text>;
    }
    return (<div className={styles.eventList}>
            {events.map((event, index) => (<div key={`${event.time}-${event.type}-${index}`} className={styles.eventRow}>
                    <Space size={6} wrap>
                        <Tag>{historyTypeLabel(event.type)}</Tag>
                        <Typography.Text type="secondary">{formatDateTime(event.time)}</Typography.Text>
                        {event.source ? <Typography.Text type="secondary">{tr("\u6765\u6E90\uFF1A")}{event.source}</Typography.Text> : null}
                    </Space>
                    <Typography.Text>{event.detail || '—'}</Typography.Text>
                    {event.role || event.worldUuid ? (<Typography.Text type="secondary">
                            {[event.role, event.worldUuid].filter(Boolean).join(' · ')}
                        </Typography.Text>) : null}
                </div>))}
        </div>);
}
function OverviewTab({ detail, worldNames, }: {
    detail: PlayerDetail;
    worldNames: Record<string, string>;
}) {
    const snapshot = detail.snapshot ?? null;
    const identity = detail.identity;
    const online = Boolean(detail.online && snapshot);
    const roles = uniqueRoles(snapshot, detail);
    const lastWorld = identity.lastWorld || identity.worldUuid || snapshot?.worldUuid || '';
    const descriptionItems = [
        { key: 'name', label: tr("\u540D\u79F0"), children: identity.name || snapshot?.name || '—' },
        {
            key: 'kuId',
            label: 'KuId',
            children: identity.kuId ? (<Typography.Text code copyable={{ text: identity.kuId }}>{identity.kuId}</Typography.Text>) : '—',
        },
        {
            key: 'steamId',
            label: 'SteamID',
            children: identity.steamId ? (<Typography.Text code copyable={{ text: identity.steamId }}>{identity.steamId}</Typography.Text>) : '—',
        },
        {
            key: 'prefab',
            label: tr("\u89D2\u8272"),
            children: identity.prefab || snapshot?.prefab
                ? <PrefabTag prefab={identity.prefab || snapshot?.prefab} color="geekblue"/>
                : '—',
        },
        {
            key: 'roles',
            label: tr("\u8EAB\u4EFD"),
            children: roles.length > 0 ? (<Space size={4} wrap>
                    {roles.map((role) => (<Tag key={role} color={role === 'banned' ? 'red' : role === 'admin' ? 'blue' : 'cyan'}>
                            {roleLabel(role)}
                        </Tag>))}
                </Space>) : '—',
        },
        {
            key: 'lastOnline',
            label: tr("\u6700\u8FD1\u5728\u7EBF"),
            children: identity.lastOnlineAt
                ? `${formatDateTime(identity.lastOnlineAt)}（${formatRelativeTime(identity.lastOnlineAt)}）`
                : '—',
        },
        { key: 'lastWorld', label: tr("\u6700\u8FD1\u4E16\u754C"), children: worldDisplay(lastWorld, worldNames) },
        { key: 'ip', label: 'IP', children: identity.ip || '—' },
        ...(snapshot
            ? [
                {
                    key: 'position',
                    label: tr("\u5F53\u524D\u4F4D\u7F6E"),
                    children: `X ${snapshot.position.x.toFixed(1)} / Z ${snapshot.position.z.toFixed(1)}`,
                },
                {
                    key: 'session',
                    label: tr("\u672C\u6B21\u4F1A\u8BDD\u5F00\u59CB"),
                    children: snapshot.sessionStartedAt ? formatDateTime(snapshot.sessionStartedAt) : '—',
                },
            ]
            : []),
    ];
    return (<div className={styles.tabStack}>
            {online && snapshot ? (<Card size="small" title={tr("\u5B9E\u65F6\u72B6\u6001")} extra={<PlayerBadges snapshot={snapshot} identityRoles={identity.roles} online/>}>
                    <div className={styles.tabStack}>
                        <PlayerVitals snapshot={snapshot}/>
                        <Space size={6} wrap>
                            <Tag>{tr("\u5929\u6570\uFF1A")}{Math.floor(snapshot.day)}</Tag>
                            {snapshot.gameplayState && snapshot.gameplayState !== 'unknown' ? (<Tag color="cyan">{tr("\u72B6\u6001\uFF1A")}{snapshot.gameplayState}</Tag>) : null}
                            <Tag>{tr("\u7269\u54C1\u680F\uFF1A")}{snapshot.inventorySummary.items}</Tag>
                            <Tag>{tr("\u80CC\u5305\uFF1A")}{snapshot.inventorySummary.backpackItems}</Tag>
                            {snapshot.sessionStartedAt ? (<Tag color="blue">{tr("\u4F1A\u8BDD\u5F00\u59CB\uFF1A")}{formatDateTime(snapshot.sessionStartedAt)}</Tag>) : null}
                        </Space>
                    </div>
                </Card>) : (<Alert type="info" showIcon title={tr("\u73A9\u5BB6\u5F53\u524D\u4E0D\u5728\u7EBF")} description={identity.lastOnlineAt
                ? trTpl("\u6700\u8FD1\u5728\u7EBF\uFF1A{0}\uFF08{1}\uFF09", formatDateTime(identity.lastOnlineAt), formatRelativeTime(identity.lastOnlineAt)) : tr("\u6682\u65E0\u6700\u8FD1\u5728\u7EBF\u8BB0\u5F55\u3002")}/>)}

            <Card size="small" title={tr("\u8EAB\u4EFD\u4FE1\u606F")}>
                <Descriptions size="small" column={{ xs: 1, sm: 2 }} items={descriptionItems}/>
            </Card>

            <Card size="small" title={tr("\u8FD1\u671F\u4E8B\u4EF6")}>
                <RecentEvents events={detail.recentEvents}/>
            </Card>
        </div>);
}
function PermissionsTab({ roles, actions, onPickAction, }: {
    roles: readonly string[];
    actions: readonly ActionMeta[];
    onPickAction: (actionId: string) => void;
}) {
    const moderationIds = [
        'admin_add',
        'admin_remove',
        'whitelist_add',
        'whitelist_remove',
        'ban',
        'unban',
    ];
    const moderationActions = moderationIds
        .map((id) => actions.find((meta) => meta.id === id))
        .filter((meta): meta is ActionMeta => Boolean(meta));
    return (<div className={styles.tabStack}>
            <Card size="small" title={tr("\u5F53\u524D\u8EAB\u4EFD")}>
                {roles.length > 0 ? (<Space size={6} wrap>
                        {roles.map((role) => (<Tag key={role} color={role === 'banned' ? 'red' : role === 'admin' ? 'blue' : 'cyan'}>
                                {roleLabel(role)}
                            </Tag>))}
                    </Space>) : (<Typography.Text type="secondary">{tr("\u8BE5\u73A9\u5BB6\u5F53\u524D\u6CA1\u6709\u7BA1\u7406\u5458\u3001\u767D\u540D\u5355\u6216\u5C01\u7981\u8EAB\u4EFD\u3002")}</Typography.Text>)}
            </Card>

            <Card size="small" title={tr("\u7BA1\u7406\u64CD\u4F5C")}>
                {moderationActions.length === 0 ? (<Typography.Text type="secondary">{tr("\u52A8\u4F5C\u76EE\u5F55\u5C1A\u672A\u52A0\u8F7D\u6216\u6CA1\u6709\u53EF\u7528\u7684\u7BA1\u7406\u64CD\u4F5C\u3002")}</Typography.Text>) : (<Space wrap>
                        {moderationActions.map((meta) => (<Button key={meta.id} size="small" disabled={!meta.enabled} title={!meta.enabled ? meta.verificationNote || tr("\u8BE5\u52A8\u4F5C\u5C1A\u672A\u5F00\u653E") : undefined} onClick={() => onPickAction(meta.id)}>
                                {actionLabel(meta)}
                            </Button>))}
                    </Space>)}
            </Card>

            <Card size="small" title={tr("\u6743\u9650\u540D\u5355\u7BA1\u7406")}>
                <div className={styles.tabStack}>
                    <Typography.Text type="secondary">{tr("\u540D\u5355\u5217\u8868\u590D\u7528\u623F\u95F4\u8BBF\u95EE\u63A7\u5236\u9875\u9762\uFF0C\u53EF\u524D\u5F80\u5BF9\u5E94\u7684\u7BA1\u7406\u5458\u3001\u767D\u540D\u5355\u6216\u9ED1\u540D\u5355\u9875\u7B7E\u8FDB\u884C\u7F16\u8F91\u3002")}</Typography.Text>
                    <Space wrap>
                        <Link to={workspaceLinks.roomAccess('admins')}>
                            <Button>{tr("\u7BA1\u7406\u5458\u540D\u5355")}</Button>
                        </Link>
                        <Link to={workspaceLinks.roomAccess('whitelist')}>
                            <Button>{tr("\u767D\u540D\u5355")}</Button>
                        </Link>
                        <Link to={workspaceLinks.roomAccess('blacklist')}>
                            <Button>{tr("\u9ED1\u540D\u5355")}</Button>
                        </Link>
                    </Space>
                </div>
            </Card>
        </div>);
}
interface DrawerBodyProps {
    target: PlayerDetailTarget;
    detailQuery: UseQueryResult<PlayerDetail, Error>;
    worldNames: Record<string, string>;
    actions: readonly ActionMeta[];
    actionsLoading: boolean;
    actionsError?: PlayerActionErrorInfo | null;
    onRetryActions: () => void;
    onOpenJobs?: () => void;
}
function DrawerBody({ target, detailQuery, worldNames, actions, actionsLoading, actionsError, onRetryActions, onOpenJobs, }: DrawerBodyProps) {
    const [activeTab, setActiveTab] = useState<DetailTab>(target.actionId ? 'actions' : 'overview');
    const [selectedActionId, setSelectedActionId] = useState<string | null>(target.actionId ?? null);
    const detail = detailQuery.data;
    const errorInfo = detailQuery.error
        ? describePlayerError(detailQuery.error, tr("\u8BFB\u53D6\u73A9\u5BB6\u8BE6\u60C5\u5931\u8D25"))
        : null;
    if (detailQuery.isLoading && !detail) {
        return <StateView status="loading" rows={8} title={tr("\u6B63\u5728\u8BFB\u53D6\u73A9\u5BB6\u8BE6\u60C5")}/>;
    }
    if (detailQuery.isError && !detail) {
        return (<StateView status="error" title={tr("\u8BFB\u53D6\u73A9\u5BB6\u8BE6\u60C5\u5931\u8D25")} description={errorInfo?.message} requestId={errorInfo?.requestId} onRetry={() => void detailQuery.refetch()}/>);
    }
    if (!detail) {
        return <StateView status="empty" title={tr("\u672A\u627E\u5230\u73A9\u5BB6\u8BE6\u60C5")}/>;
    }
    const snapshot = detail.snapshot ?? null;
    const identity = detail.identity;
    const kuId = identity.kuId || target.kuId;
    const name = identity.name || snapshot?.name || tr("\u672A\u547D\u540D\u73A9\u5BB6");
    const prefab = snapshot?.prefab || identity.prefab || '';
    const online = Boolean(detail.online && snapshot);
    const worldUuid = target.world || snapshot?.worldUuid || '';
    const inventoryWorld = worldUuid || (identity.lastWorld && worldNames[identity.lastWorld] ? identity.lastWorld : undefined);
    const roles = uniqueRoles(snapshot, detail);
    const pickModerationAction = (actionId: string) => {
        setSelectedActionId(actionId);
        setActiveTab('actions');
    };
    const tabItems = [
        {
            key: 'overview',
            label: tr("\u6982\u89C8"),
            children: activeTab === 'overview' ? (<OverviewTab detail={detail} worldNames={worldNames}/>) : null,
        },
        {
            key: 'inventory',
            label: tr("\u88C5\u5907\u4E0E\u80CC\u5305"),
            children: activeTab === 'inventory' ? (<PlayerInventoryTab kuId={kuId} world={inventoryWorld} snapshot={snapshot}/>) : null,
        },
        {
            key: 'actions',
            label: tr("\u64CD\u4F5C"),
            children: activeTab === 'actions' ? (<PlayerActionsTab kuId={kuId} name={name} worldUuid={worldUuid} online={online} actions={actions} actionsLoading={actionsLoading} actionsError={actionsError} onRetryActions={onRetryActions} selectedActionId={selectedActionId} onSelectAction={setSelectedActionId} onOpenJobs={onOpenJobs}/>) : null,
        },
        {
            key: 'history',
            label: tr("\u5386\u53F2"),
            children: activeTab === 'history' ? <PlayerHistoryTab kuId={kuId}/> : null,
        },
        {
            key: 'permissions',
            label: tr("\u6743\u9650"),
            children: activeTab === 'permissions' ? (<PermissionsTab roles={roles} actions={actions} onPickAction={pickModerationAction}/>) : null,
        },
    ];
    return (<div className={styles.detailBody}>
            {detailQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u73A9\u5BB6\u8BE6\u60C5\u5931\u8D25")} description={errorInfo?.message}/>) : null}

            <div className={styles.detailHeader}>
                <Avatar size={56} className={styles.detailAvatar}>
                    {(prefab || name).slice(0, 2).toUpperCase() || '?'}
                </Avatar>
                <div className={styles.detailIdentity}>
                    <Space size={8} wrap align="center">
                        <Typography.Title level={4} className={styles.detailName}>
                            {name}
                        </Typography.Title>
                        <PlayerBadges snapshot={snapshot} identityRoles={identity.roles} online={online}/>
                    </Space>
                    <Space orientation="vertical" size={2}>
                        {identity.kuId ? (<span className={styles.detailMetaLine}>
                                KuId：
                                <Typography.Text code copyable={{ text: identity.kuId }}>
                                    {identity.kuId}
                                </Typography.Text>
                            </span>) : null}
                        {identity.steamId ? (<span className={styles.detailMetaLine}>
                                SteamID：
                                <Typography.Text code copyable={{ text: identity.steamId }}>
                                    {identity.steamId}
                                </Typography.Text>
                            </span>) : null}
                    </Space>
                    <Space size={6} wrap>
                        {prefab ? <PrefabTag prefab={prefab} prefix={tr("\u89D2\u8272\uFF1A")} color="geekblue"/> : null}
                        <Tag color="blue">{tr("\u4E16\u754C\uFF1A")}{worldDisplay(worldUuid, worldNames)}</Tag>
                        <Tag>{tr("\u5929\u6570\uFF1A")}{snapshot ? Math.floor(snapshot.day) : '—'}</Tag>
                        {identity.ip ? <Tag>IP：{identity.ip}</Tag> : null}
                    </Space>
                </div>
            </div>

            <Space wrap>
                <Link to={playerLink(workspaceLinks.inventory(undefined, kuId), inventoryWorld || 'all')}><Button>{tr('背包快照')}</Button></Link>
                {online && worldUuid ? <Link to={workspaceLinks.tooManyItems(worldUuid, kuId)}><Button type="primary">{tr('物品助手')}</Button></Link> : null}
            </Space>
            <Tabs activeKey={activeTab} onChange={(key) => setActiveTab(key as DetailTab)} items={tabItems} destroyOnHidden={false}/>
        </div>);
}
export default function PlayerDetailDrawer({ target, worldNames, actions, actionsLoading, actionsError, onRetryActions, onClose, onOpenJobs, }: PlayerDetailDrawerProps) {
    const kuId = target && isValidKuId(target.kuId) ? target.kuId.trim() : '';
    const open = Boolean(target) && kuId !== '';
    const world = target?.world ?? '';
    const { connectionState } = useRealtime();
    const pollInterval = open && connectionState !== 'connected' ? 5000 : false;
    const detailQuery = useQuery({
        queryKey: playerKeys.detail(kuId, world),
        queryFn: ({ signal }) => fetchPlayerDetail(kuId, world || undefined, signal),
        enabled: open,
        staleTime: 3000,
        refetchInterval: pollInterval,
        refetchIntervalInBackground: false,
    });
    return (<Drawer open={open} onClose={onClose} title={tr("\u73A9\u5BB6\u8BE6\u60C5")} width="min(960px, 100vw)" rootClassName={styles.detailDrawer} extra={(<Button size="small" icon={<ReloadOutlined />} loading={detailQuery.isFetching && !detailQuery.isLoading} disabled={!open} onClick={() => void detailQuery.refetch()}>{tr("\u5237\u65B0")}</Button>)}>
            {open && target ? (<DrawerBody key={`${kuId}:${target.world ?? ''}:${target.actionId ?? ''}`} target={{ ...target, kuId }} detailQuery={detailQuery} worldNames={worldNames} actions={actions} actionsLoading={actionsLoading} actionsError={actionsError} onRetryActions={onRetryActions} onOpenJobs={onOpenJobs}/>) : null}
        </Drawer>);
}
