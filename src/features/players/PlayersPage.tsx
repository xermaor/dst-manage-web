import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useCallback, useEffect, useMemo, useState, type Key } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Alert, Button, Select, Space, Tabs, Tag, Typography } from 'antd';
import { ReloadOutlined, ScheduleOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import ConnectionIndicator from '../../shared/ui/ConnectionIndicator';
import JobProgressDrawer from '../../shared/ui/JobProgressDrawer';
import AreaTabs from '../../shared/ui/AreaTabs';
import StateView from '../../shared/ui/StateView';
import { playerAreaItems, playerLink, usePlayerScope, type PlayerScope } from './usePlayerScope';
import { workspaceLinks } from '../../shared/workspace/links';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { message } from '../../lib/feedback';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { actionLabel, distinctWorlds, flattenOnlinePlayers, formatDateTime, getBatchableActions, isValidKuId, playerRowKey, type OnlinePlayer, } from '../../entities/player/helpers';
import type { ActionMeta, OnlineResult, OperationResponse } from '../../entities/player/schemas';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import AccessTab from '../rooms/AccessTab';
import AllPlayersTab from './AllPlayersTab';
import BatchActionModal from './BatchActionModal';
import OnlineTab from './OnlineTab';
import OperationsTab from './OperationsTab';
import PlayerDetailDrawer, { type PlayerDetailTarget } from './PlayerDetailDrawer';
import { fetchOnlinePlayers, fetchPlayerActions, fetchPlayerStats, playerKeys, } from './api';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
const PLAYER_TABS = ['online', 'all', 'operations', 'access'] as const;
type PlayerTab = (typeof PLAYER_TABS)[number];
interface BatchRequest {
    action: ActionMeta;
    players: OnlinePlayer[];
}
const EMPTY_ONLINE: OnlineResult = { worlds: [], errors: [], requestedAt: '' };
function parsePlayerTab(value: string | null): PlayerTab {
    if (value && (PLAYER_TABS as readonly string[]).includes(value)) {
        return value as PlayerTab;
    }
    // Room AccessTab uses ?tab=admins|whitelist|blacklist while hosted on this page.
    if (value === 'admins' || value === 'admin' || value === 'whitelist' || value === 'blacklist') {
        return 'access';
    }
    return 'online';
}
export default function PlayersPage() {
    const scope = usePlayerScope();
    if (scope.pending)
        return <StateView status="loading" rows={6}/>;
    return <PlayerCenter key={scope.worldFilter} scope={scope}/>;
}
function PlayerCenter({ scope }: { scope: PlayerScope }) {
    const queryClient = useQueryClient();
    const { connectionState, subscribe } = useRealtime();
    const [searchParams, setSearchParams] = useSearchParams();
    const { state } = useLocation();
    const activeTab = parsePlayerTab(searchParams.get('tab'));
    const { worldFilter, kuId, setTarget } = scope;
    const [selectedKeys, setSelectedKeys] = useState<Key[]>([]);
    const detailTarget: PlayerDetailTarget | null = isValidKuId(kuId) ? {
        kuId,
        world: worldFilter === 'all' ? undefined : worldFilter,
        actionId: searchParams.get('playerAction') || undefined,
    } : null;
    const [batchRequest, setBatchRequest] = useState<BatchRequest | null>(null);
    const [jobDrawerOpen, setJobDrawerOpen] = useState(false);
    const connected = connectionState === 'connected';
    const pollInterval = connected ? false : 5000;
    const updateSearch = useCallback((mutate: (next: URLSearchParams) => void, fromAllWorlds = false) => {
        const next = new URLSearchParams(searchParams);
        mutate(next);
        setSearchParams(next, { replace: true, state: fromAllWorlds ? { fromAllWorlds } : null });
    }, [searchParams, setSearchParams]);
    const handleTabChange = (key: string) => {
        const nextTab = parsePlayerTab(key);
        updateSearch((next) => {
            next.set('tab', nextTab);
        });
    };
    const onlineQuery = useQuery({
        queryKey: playerKeys.online(worldFilter),
        queryFn: ({ signal }) => fetchOnlinePlayers(worldFilter, signal),
        staleTime: 2000,
        refetchInterval: pollInterval,
        refetchIntervalInBackground: false,
    });
    const statsQuery = useQuery({
        queryKey: playerKeys.stats,
        queryFn: ({ signal }) => fetchPlayerStats(signal),
        staleTime: 10000,
        refetchInterval: pollInterval,
        refetchIntervalInBackground: false,
    });
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 15000,
        refetchInterval: pollInterval,
        refetchIntervalInBackground: false,
    });
    const actionsQuery = useQuery({
        queryKey: playerKeys.actions,
        queryFn: ({ signal }) => fetchPlayerActions(signal),
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    useEffect(() => {
        const invalidateAllPlayerData = () => {
            void queryClient.invalidateQueries({
                queryKey: playerKeys.all,
                predicate: (query) => query.queryKey[2] !== 'actions',
            });
        };
        const offPlayers = subscribe('players', () => {
            void queryClient.invalidateQueries({ queryKey: playerKeys.onlineAll });
            void queryClient.invalidateQueries({ queryKey: playerKeys.lists });
            void queryClient.invalidateQueries({ queryKey: playerKeys.stats });
        });
        const offPlayer = subscribe('player', () => {
            invalidateAllPlayerData();
        });
        const offJob = subscribe('job', () => {
            invalidateAllPlayerData();
            void queryClient.invalidateQueries({ queryKey: playerKeys.operationsAll });
            void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
            void queryClient.invalidateQueries({ queryKey: worldKeys.all });
        });
        return () => {
            offPlayers();
            offPlayer();
            offJob();
        };
    }, [queryClient, subscribe]);
    const onlineResult = onlineQuery.data ?? EMPTY_ONLINE;
    const onlinePlayers = useMemo(() => flattenOnlinePlayers(onlineResult), [onlineResult]);
    const selectedPlayers = useMemo(() => {
        const wanted = new Set(selectedKeys.map((key) => String(key)));
        return onlinePlayers.filter((player) => wanted.has(playerRowKey(player)));
    }, [onlinePlayers, selectedKeys]);
    const batchActions = useMemo(() => getBatchableActions(actionsQuery.data ?? [], distinctWorlds(selectedPlayers).length <= 1), [actionsQuery.data, selectedPlayers]);
    const worldNames = useMemo(() => {
        const names: Record<string, string> = {};
        for (const world of worldsQuery.data ?? [])
            names[world.uuid] = world.name || world.uuid;
        for (const snapshot of onlineResult.worlds) {
            if (snapshot.worldUuid && !names[snapshot.worldUuid])
                names[snapshot.worldUuid] = snapshot.worldUuid;
        }
        for (const error of onlineResult.errors) {
            if (error.worldUuid && !names[error.worldUuid])
                names[error.worldUuid] = error.worldUuid;
        }
        return names;
    }, [worldsQuery.data, onlineResult]);
    const worldOptions = useMemo(() => {
        const values: Array<{
            value: string;
            label: string;
        }> = [{ value: 'all', label: tr("\u5168\u90E8\u4E16\u754C") }];
        const seen = new Set<string>();
        for (const world of worldsQuery.data ?? []) {
            if (!world.uuid || seen.has(world.uuid))
                continue;
            seen.add(world.uuid);
            const suffix = world.name && world.name !== world.uuid ? `${world.name}（${world.uuid}）` : world.uuid;
            values.push({ value: world.uuid, label: world.running ? trTpl("{0} \u00B7 \u8FD0\u884C\u4E2D", suffix) : suffix });
        }
        for (const uuid of Object.keys(worldNames)) {
            if (seen.has(uuid))
                continue;
            seen.add(uuid);
            values.push({ value: uuid, label: worldNames[uuid] || uuid });
        }
        return values;
    }, [worldNames, worldsQuery.data]);
    const actions = actionsQuery.data ?? [];
    const actionsError = actionsQuery.error
        ? describePlayerError(actionsQuery.error, tr("\u52A0\u8F7D\u73A9\u5BB6\u52A8\u4F5C\u76EE\u5F55\u5931\u8D25"))
        : null;
    const onlineError = onlineQuery.error
        ? describePlayerError(onlineQuery.error, tr("\u8BFB\u53D6\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25"))
        : null;
    const onlineCount = onlinePlayers.length;
    const onlineErrorCount = onlineResult.errors.length;
    const worldLabel = worldFilter === 'all' ? tr("\u5168\u90E8\u4E16\u754C") : worldNames[worldFilter] || worldFilter;
    const handleOpenPlayer = (id: string, world?: string, actionId?: string) => {
        if (!isValidKuId(id))
            return;
        updateSearch((next) => {
            next.set('kuId', id.trim());
            next.delete('player');
            if (worldFilter !== 'all')
                next.set('world', worldFilter);
            else if (world) {
                next.set('world', world);
                next.delete('scope');
            }
            if (actionId)
                next.set('playerAction', actionId);
            else
                next.delete('playerAction');
        }, worldFilter === 'all');
    };
    const handleBatchSuccess = (response: OperationResponse) => {
        const hasSuccess = response.jobId !== null || response.results.some((item) => item.ok);
        if (hasSuccess) {
            setSelectedKeys([]);
            message.success(response.jobId !== null ? trTpl("\u6279\u91CF\u64CD\u4F5C\u5DF2\u63D0\u4EA4\u4EFB\u52A1 #{0}", response.jobId) : tr("\u6279\u91CF\u64CD\u4F5C\u5DF2\u63D0\u4EA4"));
        }
    };
    const handleOpenJobsFromBatch = () => {
        setBatchRequest(null);
        setJobDrawerOpen(true);
    };
    const refreshAll = () => {
        void queryClient.invalidateQueries({
            queryKey: playerKeys.all,
            predicate: (query) => query.queryKey[2] !== 'actions',
        });
        void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
        void queryClient.invalidateQueries({ queryKey: worldKeys.all });
    };
    const tabItems = [
        {
            key: 'online',
            label: tr("\u5728\u7EBF\u73A9\u5BB6"),
            children: (<OnlineTab onlineQuery={onlineQuery} worldFilter={worldFilter} worldNames={worldNames} actions={actions} selectedKeys={selectedKeys} onSelectedKeysChange={setSelectedKeys} onOpenPlayer={handleOpenPlayer} onOpenAction={handleOpenPlayer}/>),
        },
        {
            key: 'all',
            label: tr("\u5168\u90E8\u73A9\u5BB6"),
            children: (<AllPlayersTab active={activeTab === 'all'} worldFilter={worldFilter} worldNames={worldNames} onOpenPlayer={handleOpenPlayer}/>),
        },
        {
            key: 'operations',
            label: tr("\u64CD\u4F5C\u5386\u53F2"),
            children: (<OperationsTab active={activeTab === 'operations'} actions={actions} worldFilter={worldFilter}/>),
        },
        {
            key: 'access',
            label: tr("\u6743\u9650\u540D\u5355"),
            children: <AccessTab />,
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u73A9\u5BB6\u4E2D\u5FC3")} description={tr("\u67E5\u770B\u5728\u7EBF\u73A9\u5BB6\u5B9E\u65F6\u72B6\u6001\u3001\u68C0\u7D22\u5DF2\u77E5\u73A9\u5BB6\u3001\u6267\u884C\u53D7\u63A7\u7BA1\u7406\u52A8\u4F5C\u5E76\u8FFD\u8E2A\u64CD\u4F5C\u5386\u53F2\u3002")} breadcrumb={[{ title: tr("\u73A9\u5BB6\u4E2D\u5FC3") }]} actions={(<Space wrap>
                        <ConnectionIndicator />
                        <Button icon={<ReloadOutlined />} onClick={refreshAll}>{tr("\u5237\u65B0")}</Button>
                        <Button icon={<ScheduleOutlined />} onClick={() => setJobDrawerOpen(true)}>{tr("\u4EFB\u52A1\u8FDB\u5EA6")}</Button>
                    </Space>)}/>

            <AreaTabs activeKey="center" items={playerAreaItems(worldFilter)}/>

            <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                    <span className={styles.statLabel}>{tr("\u5728\u7EBF\u73A9\u5BB6")}</span>
                    <span className={styles.statValue}>
                        {onlineQuery.isLoading && !onlineQuery.data ? '—' : onlineCount}
                    </span>
                    <span className={styles.statHint}>
                        {onlineErrorCount > 0
            ? trTpl("{0} \u4E2A\u4E16\u754C\u5FEB\u7167\u8BFB\u53D6\u5931\u8D25", onlineErrorCount) : onlineResult.requestedAt
            ? trTpl("\u91C7\u96C6\u4E8E {0}", formatDateTime(onlineResult.requestedAt)) : tr("\u6765\u81EA\u5B9E\u65F6\u5FEB\u7167")}
                    </span>
                </div>
                <div className={styles.statCard}>
                    <span className={styles.statLabel}>{tr("\u5DF2\u77E5\u73A9\u5BB6\u603B\u6570")}</span>
                    <span className={styles.statValue}>
                        {statsQuery.data ? statsQuery.data.knownTotal : statsQuery.isError ? '—' : '…'}
                    </span>
                    <span className={styles.statHint}>{tr("\u6765\u81EA\u8FDE\u63A5\u3001\u65E5\u5FD7\u4E0E\u64CD\u4F5C\u8BB0\u5F55")}</span>
                </div>
                <div className={styles.statCard}>
                    <span className={styles.statLabel}>{tr("\u5C01\u7981\u73A9\u5BB6")}</span>
                    <span className={styles.statValue}>
                        {statsQuery.data ? statsQuery.data.bannedTotal : statsQuery.isError ? '—' : '…'}
                    </span>
                    <span className={styles.statHint}>{tr("\u5F53\u524D\u9ED1\u540D\u5355\u4E2D\u7684\u73A9\u5BB6\u6570\u91CF")}</span>
                </div>
            </div>

            {activeTab !== 'access' ? (<div className={styles.toolbar}>
                    <Space wrap size={8}>
                        <Typography.Text strong>{tr("\u4E16\u754C\u7B5B\u9009")}</Typography.Text>
                        <Select value={worldFilter} aria-label={tr("\u4E16\u754C\u7B5B\u9009")} className={styles.worldSelect} options={worldOptions} loading={worldsQuery.isLoading} onChange={(value) => setTarget(value)}/>
                        <Tag>{worldLabel}</Tag>
                        {activeTab !== 'operations' ? <Link to={playerLink(workspaceLinks.inventory(), worldFilter)}><Button>{tr('背包快照')}</Button></Link> : null}
                        {activeTab === 'online' ? <Link to={playerLink(workspaceLinks.tooManyItems(), worldFilter)}><Button>{tr('物品助手')}</Button></Link> : null}
                    </Space>
                    <Typography.Text type="secondary">
                        {connected ? tr("\u5B9E\u65F6\u8FDE\u63A5\u5DF2\u5EFA\u7ACB\uFF0C\u6570\u636E\u901A\u8FC7\u4E8B\u4EF6\u81EA\u52A8\u5237\u65B0\u3002") : tr("\u5B9E\u65F6\u8FDE\u63A5\u4E0D\u53EF\u7528\uFF0C\u6B63\u5728\u4F7F\u7528 5 \u79D2\u8F6E\u8BE2\u5237\u65B0\u53EF\u89C1\u6570\u636E\u3002")}
                    </Typography.Text>
                </div>) : null}

            {activeTab === 'online' && onlineError && onlineQuery.data ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25")} description={onlineError.message}/>) : null}

            {worldsQuery.isError && activeTab !== 'access' ? (<Alert type="info" showIcon title={tr("\u8BFB\u53D6\u4E16\u754C\u5217\u8868\u5931\u8D25")} description={tr("\u4E16\u754C\u7B5B\u9009\u5DF2\u56DE\u9000\u4E3A\u5728\u7EBF\u5FEB\u7167\u4E2D\u51FA\u73B0\u8FC7\u7684\u4E16\u754C\u6807\u8BC6\u3002")}/>) : null}

            <div className={styles.tabsCard}>
                <Tabs activeKey={activeTab} onChange={handleTabChange} items={tabItems} destroyOnHidden={false}/>
            </div>

            {activeTab === 'online' && selectedPlayers.length > 0 ? (<div className={styles.batchBar} role="region" aria-label={tr("\u6279\u91CF\u64CD\u4F5C")}>
                    <Space wrap size={8}>
                        <Typography.Text strong>{tr("\u5DF2\u9009\u62E9")}{selectedPlayers.length}{tr("\u540D\u73A9\u5BB6")}</Typography.Text>
                        {selectedPlayers.length > 100 ? (<Tag color="red">{tr("\u4E00\u6B21\u6700\u591A\u64CD\u4F5C 100 \u540D\u73A9\u5BB6")}</Tag>) : null}
                        <Button size="small" onClick={() => setSelectedKeys([])}>{tr("\u53D6\u6D88\u9009\u62E9")}</Button>
                    </Space>
                    <Space wrap size={6}>
                        {batchActions.length === 0 ? (<Typography.Text type="secondary">{tr("\u5F53\u524D\u9009\u62E9\u6CA1\u6709\u53EF\u7528\u7684\u6279\u91CF\u52A8\u4F5C")}</Typography.Text>) : (batchActions.map((meta) => (<Button key={meta.id} size="small" danger={meta.risk === 'high'} onClick={() => setBatchRequest({ action: meta, players: selectedPlayers })}>
                                    {actionLabel(meta)}
                                </Button>)))}
                    </Space>
                </div>) : null}

            <PlayerDetailDrawer target={detailTarget} worldNames={worldNames} actions={actions} actionsLoading={actionsQuery.isLoading} actionsError={actionsError} onRetryActions={() => void actionsQuery.refetch()} onClose={() => {
                updateSearch((next) => {
                    next.delete('kuId');
                    next.delete('player');
                    next.delete('playerAction');
                    if (state?.fromAllWorlds) {
                        next.delete('world');
                        next.set('scope', 'all');
                    }
                });
            }} onOpenJobs={() => setJobDrawerOpen(true)}/>

            <BatchActionModal open={Boolean(batchRequest)} action={batchRequest?.action ?? null} players={batchRequest?.players ?? []} worldNames={worldNames} onCancel={() => setBatchRequest(null)} onOpenJobs={handleOpenJobsFromBatch} onSuccess={handleBatchSuccess}/>

            <JobProgressDrawer open={jobDrawerOpen} onClose={() => setJobDrawerOpen(false)}/>
        </div>);
}
