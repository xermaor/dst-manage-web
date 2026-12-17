import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { Suspense, lazy, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Space, Tag, Typography } from 'antd';
import { PauseCircleOutlined, PlayCircleOutlined, ReloadOutlined, SyncOutlined, } from '@ant-design/icons';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { ApiError, api, generateIdempotencyKey } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill, { type StatusPillTone } from '../../shared/ui/StatusPill';
import ConnectionIndicator from '../../shared/ui/ConnectionIndicator';
import GameGlyph, { type GameGlyphName } from '../../shared/ui/GameGlyph';
import GameIcon from '../../shared/ui/GameIcon';
import PrefabTag from '../../shared/ui/PrefabTag';
import WorldSurvivalStrip from './WorldSurvivalStrip';
const ConfirmAction = lazy(() => import('../../shared/ui/ConfirmAction'));
import { message } from '../../lib/feedback';
import { roomOverviewSchema, type RoomOverview } from '../../entities/room/schemas';
import { parseJobList } from '../../entities/jobs/helpers';
import type { Job } from '../../entities/jobs/schemas';
import { systemVersionSchema, type SystemVersion } from '../../entities/system/schemas';
import { flattenSnapshotPlayers, formatBytes, formatDateTime, formatDuration, formatPercent, parseLuaJitSummary, sortAlertsNewestFirst, sortEventsNewestFirst, type MonitorPlayer, } from '../../entities/monitor/helpers';
import {
    formatWorldTemperature,
    hasWorldEnvironmentInfo,
    moonSummary,
    phaseSummary,
    seasonSummary,
    worldEnvironmentLine,
    worldWeatherLabels,
} from '../../entities/world/environment';
import { moonGlyph, phaseGlyph, seasonGlyph, weatherGlyphs, worldClockPhase } from '../../entities/world/gameIcons';
import type { WorldState } from '../../entities/monitor/schemas';
import { useMonitorRealtimeIntegration, useMonitorSnapshot, monitorSnapshotQueryKey } from '../monitor/hooks';
import { workspaceLinks } from '../../shared/workspace/links';
import styles from './DashboardPage.module.css';
type WorldActionName = 'start' | 'stop' | 'restart';
const ACTION_LABELS: Record<WorldActionName, string> = {
    start: tr("\u542F\u52A8"),
    stop: tr("\u505C\u6B62"),
    restart: tr("\u91CD\u542F"),
};
const SEVERITY_LABELS: Record<string, string> = {
    error: tr("\u9519\u8BEF"),
    warning: tr("\u8B66\u544A"),
    info: tr("\u4FE1\u606F"),
};
const SEVERITY_COLORS: Record<string, string> = {
    error: 'red',
    warning: 'orange',
    info: 'blue',
};
const EVENT_TYPE_LABELS: Record<string, string> = {
    join: tr("\u52A0\u5165"),
    leave: tr("\u79BB\u5F00"),
    death: tr("\u6B7B\u4EA1"),
    respawn: tr("\u590D\u6D3B"),
    chat: tr("\u804A\u5929"),
    connect: tr("\u8FDE\u63A5"),
    spawn: tr("\u751F\u6210"),
    console: tr("\u63A7\u5236\u53F0"),
};
interface DashboardWorld {
    uuid: string;
    name: string;
    isMaster: boolean;
    running: boolean;
    tone: StatusPillTone;
    statusLabel: string;
    cpuPercent: number;
    rssBytes: number;
    playersOnline: number;
    uptimeSec: number;
    environment?: WorldState;
    environmentLine?: string;
    error?: string;
    players: DashboardPlayer[];
}
interface DashboardPlayer {
    kuId: string;
    name: string;
    prefab: string;
}
interface WorldActionVariables {
    uuid: string;
    action: WorldActionName;
}
function errorMessageOf(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
}
function KpiCard({ title, value, hint, loading, glyph, artwork, }: {
    title: string;
    value: string | number;
    hint?: string;
    loading?: boolean;
    glyph?: GameGlyphName;
    artwork?: string;
}) {
    return (<Card size="small" className={styles.kpiCard}>
            <div className={styles.kpiTitle}>
                {glyph ? <span className={styles.kpiGlyph}><GameIcon glyph={glyph} artwork={artwork} size={16}/></span> : null}
                <span>{title}</span>
            </div>
            {loading ? (<div className={styles.kpiLoading}>
                    <StateView status="loading" compact rows={1}/>
                </div>) : (<>
                    <div className={styles.kpiValue}>{value}</div>
                    {hint ? <div className={styles.kpiHint}>{hint}</div> : null}
                </>)}
        </Card>);
}
function buildWorldPlayers(players: MonitorPlayer[]): Map<string, DashboardPlayer[]> {
    const map = new Map<string, DashboardPlayer[]>();
    for (const player of players) {
        const key = player.worldUuid || '';
        const list = map.get(key) ?? [];
        list.push({
            kuId: player.kuId || '',
            name: player.name || player.kuId || tr("\u672A\u77E5\u73A9\u5BB6"),
            prefab: player.prefab || '',
        });
        map.set(key, list);
    }
    return map;
}
export default function DashboardPage() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { connectionState } = useRealtime();
    const snapshotQuery = useMonitorSnapshot();
    useMonitorRealtimeIntegration();
    const overviewQuery = useQuery<RoomOverview>({
        queryKey: ['v2', 'room', 'overview'],
        queryFn: async ({ signal }) => {
            const raw = await api.get<unknown>('/api/v2/room/overview', { signal });
            return roomOverviewSchema.parse(raw);
        },
        staleTime: 10000,
        refetchInterval: connectionState === 'connected' ? false : 5000,
        refetchIntervalInBackground: false,
    });
    const failedJobsQuery = useQuery<Job[]>({
        queryKey: ['v2', 'jobs', 'failed', 5],
        queryFn: async ({ signal }) => {
            const raw = await api.get<unknown>('/api/v2/jobs', {
                query: { status: 'failed', page: 1, pageSize: 5 },
                signal,
            });
            const record = isRecord(raw) ? raw : {};
            return parseJobList(record.items).slice(0, 5);
        },
        staleTime: 10000,
        refetchInterval: connectionState === 'connected' ? false : 15000,
        refetchIntervalInBackground: false,
    });
    const snapshot = snapshotQuery.data;
    const snapshotLuaJit = useMemo(() => parseLuaJitSummary(snapshot?.luajit), [snapshot?.luajit]);
    const luajitQuery = useQuery({
        queryKey: ['v2', 'luajit', 'status'],
        queryFn: async ({ signal }) => {
            const raw = await api.get<unknown>('/api/v2/luajit/status', { signal });
            return parseLuaJitSummary(raw);
        },
        enabled: !snapshotLuaJit,
        staleTime: 30000,
    });
    const versionQuery = useQuery<SystemVersion>({
        queryKey: ['system', 'version'],
        queryFn: async () => {
            const raw = await api.get<unknown>('/api/v2/system/version');
            return systemVersionSchema.parse(raw);
        },
    });
    const [confirmWorldAction, setConfirmWorldAction] = useState<{
        uuid: string;
        name: string;
        action: 'stop' | 'restart';
    } | null>(null);
    const [confirmStartAll, setConfirmStartAll] = useState(false);
    const invalidateDashboard = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['v2', 'room', 'overview'] }),
            queryClient.invalidateQueries({ queryKey: monitorSnapshotQueryKey }),
            queryClient.invalidateQueries({ queryKey: ['v2', 'jobs'] }),
        ]);
    };
    const worldActionMutation = useMutation({
        mutationFn: async ({ uuid, action }: WorldActionVariables) => {
            await api.post<unknown>(`/api/v2/worlds/${encodeURIComponent(uuid)}/actions`, { action }, { idempotencyKey: generateIdempotencyKey() });
        },
        onSuccess: async (_data, variables) => {
            message.success(trTpl("\u5DF2\u63D0\u4EA4{0}\u4E16\u754C\u64CD\u4F5C", ACTION_LABELS[variables.action]));
            await invalidateDashboard();
        },
        onError: (error) => {
            message.error(errorMessageOf(error, tr("\u4E16\u754C\u64CD\u4F5C\u63D0\u4EA4\u5931\u8D25")));
        },
    });
    const roomActionMutation = useMutation({
        mutationFn: async () => {
            await api.post<unknown>('/api/v2/room/actions', { action: 'start' }, { idempotencyKey: generateIdempotencyKey() });
        },
        onSuccess: async () => {
            message.success(tr("\u5DF2\u63D0\u4EA4\u542F\u52A8\u5168\u90E8\u4E16\u754C\u64CD\u4F5C"));
            await invalidateDashboard();
        },
        onError: (error) => {
            message.error(errorMessageOf(error, tr("\u623F\u95F4\u64CD\u4F5C\u63D0\u4EA4\u5931\u8D25")));
        },
    });
    const overview = overviewQuery.data;
    const snapshotPlayers = useMemo(() => flattenSnapshotPlayers(snapshot), [snapshot]);
    const worldPlayers = useMemo(() => buildWorldPlayers(snapshotPlayers), [snapshotPlayers]);
    const worlds = useMemo<DashboardWorld[]>(() => {
        if (snapshot && snapshot.worlds.length > 0) {
            return snapshot.worlds.map((world) => {
                const tone: StatusPillTone = world.error ? 'error' : world.running ? 'running' : 'stopped';
                const statusLabel = world.error ? tr("\u5F02\u5E38") : world.running ? tr("\u8FD0\u884C\u4E2D") : tr("\u5DF2\u505C\u6B62");
                return {
                    uuid: world.uuid,
                    name: world.name || world.uuid,
                    isMaster: world.isMaster,
                    running: world.running,
                    tone,
                    statusLabel,
                    cpuPercent: world.cpuPercent,
                    rssBytes: world.rssBytes,
                    playersOnline: world.playersOnline,
                    uptimeSec: world.uptimeSec,
                    environment: world,
                    environmentLine: worldEnvironmentLine(world),
                    error: world.error || undefined,
                    players: worldPlayers.get(world.uuid) ?? [],
                };
            });
        }
        if (overview) {
            return overview.worlds.map((world) => {
                const tone: StatusPillTone = world.status === 'running' || world.running
                    ? 'running'
                    : world.status === 'error'
                        ? 'error'
                        : 'stopped';
                const statusLabel = tone === 'running' ? tr("\u8FD0\u884C\u4E2D") : tone === 'error' ? tr("\u5F02\u5E38") : tr("\u5DF2\u505C\u6B62");
                return {
                    uuid: world.uuid,
                    name: world.name || world.uuid,
                    isMaster: world.isMaster,
                    running: world.running,
                    tone,
                    statusLabel,
                    cpuPercent: world.cpuPercent ?? 0,
                    rssBytes: world.rssBytes ?? 0,
                    playersOnline: world.playersOnline ?? 0,
                    uptimeSec: 0,
                    players: [],
                };
            });
        }
        return [];
    }, [snapshot, overview, worldPlayers]);
    const alerts = useMemo(() => sortAlertsNewestFirst(snapshot?.alerts ?? []), [snapshot?.alerts]);
    const events = useMemo(() => sortEventsNewestFirst(snapshot?.events ?? []), [snapshot?.events]);
    const failedJobs = failedJobsQuery.data ?? [];
    const onlineCount = snapshotPlayers.length > 0
        ? snapshotPlayers.length
        : worlds.reduce((sum, world) => sum + (world.playersOnline || 0), 0);
    const runningWorldCount = overview
        ? overview.runningWorlds
        : worlds.filter((world) => world.running).length;
    const totalWorldCount = overview ? overview.totalWorlds : worlds.length;
    const luajitInfo = snapshotLuaJit ?? luajitQuery.data ?? null;
    const luajitValue = luajitInfo
        ? luajitInfo.installed
            ? luajitInfo.version
                ? `v${luajitInfo.version}`
                : tr("\u5DF2\u5B89\u88C5")
            : tr("\u672A\u5B89\u88C5")
        : '—';
    const luajitHint = luajitInfo?.supported === false
        ? luajitInfo.reason || tr("\u5F53\u524D\u5E73\u53F0\u4E0D\u652F\u6301 LuaJIT")
        : luajitInfo?.needsRepair
            ? tr("\u9700\u8981\u4FEE\u590D\u5B89\u88C5") : luajitInfo
            ? tr("LuaJIT \u8FD0\u884C\u6A21\u5F0F") : luajitQuery.isLoading
            ? tr("\u52A0\u8F7D\u4E2D...") : tr("\u72B6\u6001\u4E0D\u53EF\u7528");
    const worldsLoading = worlds.length === 0
        && ((snapshotQuery.isLoading && !snapshot) || (overviewQuery.isLoading && !overview));
    const overviewError = overviewQuery.isError && !overview ? overviewQuery.error : null;
    const overviewRequestId = overviewError instanceof ApiError ? overviewError.requestId : undefined;
    const latestAlert = alerts[0];
    const pendingWorld = worldActionMutation.isPending ? worldActionMutation.variables : undefined;
    const refreshAll = () => {
        void snapshotQuery.refetch();
        void overviewQuery.refetch();
        void failedJobsQuery.refetch();
        if (!snapshotLuaJit)
            void luajitQuery.refetch();
    };
    const { currentWorld } = useWorkspace();
    const currentWorldState = useMemo<WorldState | null>(() => {
        const list = snapshot?.worlds ?? [];
        if (list.length === 0)
            return null;
        if (currentWorld?.uuid) {
            const matched = list.find((world) => world.uuid === currentWorld.uuid);
            if (matched)
                return matched;
        }
        return list.find((world) => world.running && world.isMaster)
            ?? list.find((world) => world.running)
            ?? list[0];
    }, [snapshot?.worlds, currentWorld?.uuid]);
    const currentWorldName = currentWorldState
        ? worlds.find((world) => world.uuid === currentWorldState.uuid)?.name || currentWorldState.name || currentWorldState.uuid
        : currentWorld?.name;
    const currentWorldPlayers = useMemo(() => currentWorldState
        ? snapshotPlayers.filter((player) => !player.worldUuid || player.worldUuid === currentWorldState.uuid)
        : [], [snapshotPlayers, currentWorldState]);
    const refreshing = snapshotQuery.isFetching
        || overviewQuery.isFetching
        || failedJobsQuery.isFetching;
    return (<>
            <PageHeader title={tr('房间总览')} description={tr('一屏掌握房间、世界、玩家与告警状态')} actions={<Space wrap>
                        <Button onClick={() => navigate(workspaceLinks.room('runtime', currentWorld?.uuid))}>{tr('房间工作台')}</Button>
                        <ConnectionIndicator />
                        <Button icon={<ReloadOutlined />} loading={refreshing} onClick={refreshAll}>{tr("\u5237\u65B0")}</Button>
                    </Space>}/>

            <WorldSurvivalStrip
                world={currentWorldState}
                worldName={currentWorldName}
                players={currentWorldPlayers}
                loading={snapshotQuery.isLoading && !snapshot}
                onOpenWorld={currentWorldState ? () => navigate(workspaceLinks.world(currentWorldState.uuid, 'overview')) : undefined}
            />

            <div className={styles.kpiGrid}>
                <KpiCard title={tr("\u623F\u95F4\u72B6\u6001")} glyph="world" artwork="compass" value={overview ? overview.clusterName || tr("\u672A\u547D\u540D\u623F\u95F4") : '—'} hint={overview
            ? trTpl("\u8FD0\u884C {0}/{1} \u4E2A\u4E16\u754C", overview.runningWorlds, overview.totalWorlds) : overviewQuery.isLoading
            ? tr("\u52A0\u8F7D\u4E2D...") : overviewQuery.isError
            ? tr("\u623F\u95F4\u6982\u89C8\u4E0D\u53EF\u7528") : tr("\u6682\u65E0\u6570\u636E")} loading={overviewQuery.isLoading && !overview}/>
                <KpiCard title={tr("\u8FD0\u884C\u4E16\u754C\u6570")} glyph="forest" artwork="turf_forest" value={`${runningWorldCount}/${totalWorldCount}`} hint={totalWorldCount > 0 ? tr("\u8FD0\u884C\u4E2D / \u603B\u4E16\u754C\u6570") : tr("\u6682\u65E0\u4E16\u754C")} loading={worldsLoading && !overview}/>
                <KpiCard title={tr("\u5728\u7EBF\u73A9\u5BB6\u6570")} glyph="survivors" value={onlineCount} hint={snapshot ? tr("\u6765\u81EA\u76D1\u63A7\u5FEB\u7167") : tr("\u7B49\u5F85\u76D1\u63A7\u6570\u636E")} loading={snapshotQuery.isLoading && !snapshot && !overview}/>
                <KpiCard title={tr("\u5F53\u524D\u544A\u8B66\u6570")} glyph="heart" artwork="icon_health" value={alerts.length} hint={latestAlert ? latestAlert.message : tr("\u6682\u65E0\u544A\u8B66")} loading={snapshotQuery.isLoading && !snapshot}/>
                <KpiCard title={tr("LuaJIT \u6A21\u5F0F/\u7248\u672C")} glyph="moon" artwork="icon_fuel_magic" value={luajitValue} hint={luajitHint} loading={!snapshotLuaJit && luajitQuery.isLoading}/>
            </div>

            {overviewError ? (<StateView status="error" compact title={tr("\u623F\u95F4\u6982\u89C8\u4E0D\u53EF\u7528")} description={errorMessageOf(overviewError, tr("\u65E0\u6CD5\u83B7\u53D6\u623F\u95F4\u6982\u89C8\uFF0C\u90E8\u5206\u4FE1\u606F\u53EF\u80FD\u4E0D\u5B8C\u6574"))} requestId={overviewRequestId} onRetry={() => void overviewQuery.refetch()} className={styles.overviewError}/>) : null}

            <Card size="small" className={styles.sectionCard} title={tr('世界状态')} extra={<Space wrap>
                <Button size="small" icon={<PlayCircleOutlined />} disabled={!totalWorldCount || runningWorldCount === totalWorldCount} loading={roomActionMutation.isPending} onClick={() => setConfirmStartAll(true)}>{tr('启动全部')}</Button>
                <Button type="link" size="small" onClick={() => navigate(workspaceLinks.worlds())}>{tr('世界管理')}</Button>
            </Space>}>
                {worldsLoading ? (<StateView status="loading" compact rows={3}/>) : worlds.length === 0 ? (<StateView status="empty" compact title={tr("\u6682\u65E0\u4E16\u754C\u6570\u636E")} description={tr("\u4E16\u754C\u5217\u8868\u4E0E\u8FD0\u884C\u72B6\u6001\u4F1A\u5728\u76D1\u63A7\u6570\u636E\u5C31\u7EEA\u540E\u663E\u793A\u3002")}/>) : (<div className={styles.worldGrid}>
                        {worlds.map((world) => {
                const isPending = pendingWorld?.uuid === world.uuid;
                return (<div key={world.uuid} className={styles.worldCard}>
                                    <div className={styles.worldHeader}>
                                        <div className={styles.worldTitle}>
                                            <Typography.Text strong>
                                                <GameGlyph name={world.environment?.isCave ? 'cave' : 'forest'} size={16} className={styles.worldTitleGlyph}/>
                                                {world.name}
                                            </Typography.Text>
                                            <span className={styles.worldUuid}>{world.uuid}</span>
                                        </div>
                                        <Space size={4} wrap>
                                            {world.isMaster ? <Tag color="blue">{tr("\u4E3B\u4E16\u754C")}</Tag> : null}
                                            <StatusPill status={world.tone}>
                                                {world.statusLabel}
                                            </StatusPill>
                                        </Space>
                                    </div>

                                    <div className={styles.worldMetrics}>
                                        <div className={styles.worldMetric}>
                                            <span>CPU</span>
                                            <strong>{formatPercent(world.cpuPercent)}</strong>
                                        </div>
                                        <div className={styles.worldMetric}>
                                            <span>{tr("\u5185\u5B58")}</span>
                                            <strong>{formatBytes(world.rssBytes)}</strong>
                                        </div>
                                        <div className={styles.worldMetric}>
                                            <span>{tr("\u5728\u7EBF")}</span>
                                            <strong>{world.playersOnline}</strong>
                                        </div>
                                        <div className={styles.worldMetric}>
                                            <span>{tr("\u8FD0\u884C\u65F6\u957F")}</span>
                                            <strong>{formatDuration(world.uptimeSec)}</strong>
                                        </div>
                                    </div>

                                    {world.environment && world.running && hasWorldEnvironmentInfo(world.environment) ? (<div className={styles.worldClock} data-phase={worldClockPhase(world.environment)}>
                                            <span className={styles.worldClockItem}>
                                                <GameGlyph name={phaseGlyph(world.environment.phase)} size={14}/>
                                                {phaseSummary(world.environment)}
                                            </span>
                                            <span className={styles.worldClockItem}>
                                                <GameGlyph name={seasonGlyph(world.environment.season)} size={14}/>
                                                {seasonSummary(world.environment)}
                                            </span>
                                            <span className={styles.worldClockItem}>
                                                <GameGlyph name={moonGlyph(world.environment.moonPhase)} size={14}/>
                                                {moonSummary(world.environment)}
                                            </span>
                                            <span className={styles.worldClockItem}>
                                                <GameGlyph name={weatherGlyphs(world.environment)[0] ?? 'weather-clear'} size={14}/>
                                                {worldWeatherLabels(world.environment).join('/')}
                                            </span>
                                            <span className={styles.worldClockItem}>
                                                <GameGlyph name="temperature" size={14}/>
                                                {formatWorldTemperature(world.environment.temperature)}
                                            </span>
                                        </div>)
                        : world.environmentLine ? (<div className={styles.worldEnvironment}>{world.environmentLine}</div>) : null}

                                    {world.error ? (<div className={styles.worldError}>{tr("\u9519\u8BEF\uFF1A")}{world.error}</div>) : null}

                                    <div className={styles.worldPlayers}>
                                        {world.players.length > 0
                        ? world.players.slice(0, 6).map((player, index) => (<PrefabTag key={`${player.kuId}-${player.name}-${index}`} prefab={player.prefab} label={player.name}/>))
                        : world.playersOnline > 0
                            ? <Typography.Text type="secondary">{tr("\u5728\u7EBF")}{world.playersOnline}{tr("\u4EBA")}</Typography.Text>
                            : <Typography.Text type="secondary">{tr("\u6682\u65E0\u5728\u7EBF\u73A9\u5BB6")}</Typography.Text>}
                                    </div>

                                    <div className={styles.worldActions}>
                                        <Button size="small" type="primary" icon={<PlayCircleOutlined />} disabled={world.running} loading={isPending && pendingWorld?.action === 'start'} onClick={() => worldActionMutation.mutate({
                        uuid: world.uuid,
                        action: 'start',
                    })}>{tr("\u542F\u52A8")}</Button>
                                        <Button size="small" icon={<PauseCircleOutlined />} disabled={!world.running} loading={isPending && pendingWorld?.action === 'stop'} onClick={() => setConfirmWorldAction({
                        uuid: world.uuid,
                        name: world.name,
                        action: 'stop',
                    })}>{tr("\u505C\u6B62")}</Button>
                                        <Button size="small" icon={<SyncOutlined />} loading={isPending && pendingWorld?.action === 'restart'} onClick={() => setConfirmWorldAction({
                        uuid: world.uuid,
                        name: world.name,
                        action: 'restart',
                    })}>{tr("\u91CD\u542F")}</Button>
                                        <Button size="small" type="link" onClick={() => navigate(workspaceLinks.room('runtime', world.uuid))}>{tr('世界工作台')}</Button>
                                        <Button size="small" type="link" onClick={() => navigate(workspaceLinks.world(world.uuid, 'console'))}>{tr('控制台')}</Button>
                                    </div>
                                </div>);
            })}
                    </div>)}
            </Card>

            <div className={styles.twoColumn}>
                <Card size="small" className={styles.sectionCard} title={<Space size={8}>
                            <span>{tr("\u544A\u8B66")}</span>
                            <Tag color={alerts.length > 0 ? 'red' : 'default'}>{alerts.length}</Tag>
                        </Space>} extra={<Button type="link" size="small" onClick={() => navigate('/monitor?tab=alerts')}>{tr("\u544A\u8B66\u4E2D\u5FC3")}</Button>}>
                    {alerts.length === 0 ? (<StateView status="empty" compact title={tr("\u6682\u65E0\u544A\u8B66")}/>) : (<div className={styles.list}>
                            {alerts.slice(0, 5).map((alert, index) => (<div key={`${alert.id || alert.rule}-${index}`} className={styles.alertRow}>
                                    <div className={styles.listHeader}>
                                        <Space size={6} wrap>
                                            <Tag color={SEVERITY_COLORS[alert.severity] ?? 'default'}>
                                                {SEVERITY_LABELS[alert.severity] ?? alert.severity}
                                            </Tag>
                                            <Typography.Text strong>{alert.rule}</Typography.Text>
                                        </Space>
                                        <span className={styles.timeText}>{formatDateTime(alert.ts)}</span>
                                    </div>
                                    <div className={styles.listMessage}>{alert.message || '—'}</div>
                                    {alert.target.worldUuid || alert.target.kuId ? (<div className={styles.targetText}>{tr("\u76EE\u6807\uFF1A")}{[alert.target.worldUuid, alert.target.kuId]
                        .filter(Boolean)
                        .join(' · ')}
                                        </div>) : null}
                                </div>))}
                        </div>)}
                </Card>

                <Card size="small" className={styles.sectionCard} title={<Space size={8}>
                            <span>{tr("\u5931\u8D25\u4EFB\u52A1")}</span>
                            <Tag color={failedJobs.length > 0 ? 'red' : 'default'}>
                                {failedJobs.length}
                            </Tag>
                        </Space>}>
                    {failedJobsQuery.isLoading && !failedJobsQuery.data ? (<StateView status="loading" compact rows={2}/>) : failedJobsQuery.isError && !failedJobsQuery.data ? (<StateView status="error" compact title={tr("\u5931\u8D25\u4EFB\u52A1\u52A0\u8F7D\u5931\u8D25")} description={errorMessageOf(failedJobsQuery.error, tr("\u65E0\u6CD5\u83B7\u53D6\u5931\u8D25\u4EFB\u52A1"))} onRetry={() => void failedJobsQuery.refetch()}/>) : failedJobs.length === 0 ? (<StateView status="empty" compact title={tr("\u6682\u65E0\u5931\u8D25\u4EFB\u52A1")}/>) : (<div className={styles.list}>
                            {failedJobs.map((job) => (<div key={job.id} className={styles.jobRow}>
                                    <div className={styles.listHeader}>
                                        <Space size={6} wrap>
                                            <Tag color="red">{tr("\u5931\u8D25")}</Tag>
                                            <Typography.Text strong>{job.kind || tr("\u672A\u77E5\u4EFB\u52A1")}</Typography.Text>
                                        </Space>
                                        <span className={styles.timeText}>
                                            {formatDateTime(job.finishedAt ?? job.createdAt)}
                                        </span>
                                    </div>
                                    <div className={styles.listMessage}>
                                        {job.error || job.message || tr("\u4EFB\u52A1\u6267\u884C\u5931\u8D25")}
                                    </div>
                                    <div className={styles.targetText}>{tr("\u76EE\u6807\uFF1A")}{job.target || job.targetId || job.clusterName || '—'}
                                    </div>
                                </div>))}
                        </div>)}
                </Card>
            </div>

            <div className={styles.events}>
                <Card size="small" className={styles.sectionCard} title={tr('最近事件')} extra={<Button type="link" size="small" onClick={() => navigate(workspaceLinks.monitor('events'))}>{tr('事件时间线')}</Button>}>
                    {events.length === 0 ? (<StateView status="empty" compact title={tr("\u6682\u65E0\u4E8B\u4EF6")}/>) : (<div className={styles.list}>
                            {events.slice(0, 8).map((event, index) => (<div key={`${event.time}-${event.type}-${event.name}-${index}`} className={styles.eventRow}>
                                    <Tag>{EVENT_TYPE_LABELS[event.type] ?? event.type ?? tr("\u4E8B\u4EF6")}</Tag>
                                    <div className={styles.eventMain}>
                                        <Typography.Text strong>
                                            {event.name || event.kuId || tr("\u672A\u77E5\u73A9\u5BB6")}
                                        </Typography.Text>
                                        {event.detail ? (<span className={styles.eventDetail}>{event.detail}</span>) : null}
                                    </div>
                                    <div className={styles.eventMeta}>
                                        <span>{formatDateTime(event.time)}</span>
                                        <span>{event.worldUuid || '—'}</span>
                                    </div>
                                </div>))}
                        </div>)}
                </Card>

            </div>

            <footer className={styles.footer}>
                <Typography.Text type="secondary">{tr("\u540E\u7AEF\u7248\u672C\uFF1A")}{versionQuery.data ? `v${versionQuery.data.version}` : versionQuery.isError ? tr("\u672A\u77E5") : tr("\u52A0\u8F7D\u4E2D...")}
                </Typography.Text>
            </footer>

            {confirmWorldAction ? (<Suspense fallback={null}>
                    <ConfirmAction open risk="medium" title={trTpl("\u786E\u8BA4{0}\u4E16\u754C\u300C{1}\u300D\uFF1F", ACTION_LABELS[confirmWorldAction.action], confirmWorldAction.name)} description={confirmWorldAction.action === 'stop'
                ? tr("\u505C\u6B62\u4E16\u754C\u4F1A\u4E2D\u65AD\u5F53\u524D\u6E38\u620F\u8FDB\u7A0B\uFF0C\u5728\u7EBF\u73A9\u5BB6\u5C06\u88AB\u65AD\u5F00\u3002") : tr("\u91CD\u542F\u4E16\u754C\u4F1A\u5148\u505C\u6B62\u6E38\u620F\u8FDB\u7A0B\uFF0C\u518D\u91CD\u65B0\u542F\u52A8\u3002")} okText={ACTION_LABELS[confirmWorldAction.action]} onCancel={() => setConfirmWorldAction(null)} onConfirm={async () => {
                await worldActionMutation.mutateAsync({
                    uuid: confirmWorldAction.uuid,
                    action: confirmWorldAction.action,
                });
            }} onSuccess={() => setConfirmWorldAction(null)}/>
                </Suspense>) : null}

            {confirmStartAll ? (<Suspense fallback={null}>
                    <ConfirmAction open risk="medium" title={tr("\u786E\u8BA4\u542F\u52A8\u5168\u90E8\u4E16\u754C\uFF1F")} description={tr("\u5C06\u6309\u623F\u95F4\u4E2D\u7684\u4E16\u754C\u5217\u8868\u4F9D\u6B21\u542F\u52A8\u6240\u6709\u4E16\u754C\u3002")} okText={tr("\u542F\u52A8\u5168\u90E8")} onCancel={() => setConfirmStartAll(false)} onConfirm={() => roomActionMutation.mutateAsync()} onSuccess={() => setConfirmStartAll(false)}/>
                </Suspense>) : null}
        </>);
}
