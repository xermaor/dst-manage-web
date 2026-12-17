import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, Select, Segmented, Space, Tabs, Tag, Typography, } from 'antd';
import { CaretRightOutlined, PauseOutlined, ReloadOutlined, } from '@ant-design/icons';
import { ApiError } from '../../shared/api/http';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill, { type StatusPillTone } from '../../shared/ui/StatusPill';
import ConnectionIndicator from '../../shared/ui/ConnectionIndicator';
import AreaTabs from '../../shared/ui/AreaTabs';
import { workspaceLinks } from '../../shared/workspace/links';
import { alertKey, emptyMonitorSnapshot, eventDedupeKey, extractSparklinePoints, filterSparklineWindow, formatBytes, formatDateTime, formatDuration, formatPercent, hasWorldHistory, sortAlertsNewestFirst, sortEventsNewestFirst, type SparklineMetric, } from '../../entities/monitor/helpers';
import type { Alert, EventDTO, MonitorSnapshot, WorldState, } from '../../entities/monitor/schemas';
import { formatWorldTemperature, hasWorldEnvironmentInfo, moonSummary, phaseSummary, ratioPercent, seasonSummary, worldWeatherLabels } from '../../entities/world/environment';
import { useMonitorRealtimeIntegration, useMonitorSnapshot } from './hooks';
import Sparkline from './Sparkline';
import styles from './MonitorPage.module.css';
const TAB_KEYS = ['worlds', 'events', 'alerts'] as const;
type MonitorTabKey = (typeof TAB_KEYS)[number];
const EMPTY_SNAPSHOT = emptyMonitorSnapshot();
const HISTORY_WINDOWS = [
    { label: tr("5 \u5206\u949F"), value: 300 },
    { label: tr("15 \u5206\u949F"), value: 900 },
    { label: tr("1 \u5C0F\u65F6"), value: 3600 },
];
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
const EVENT_TYPE_COLORS: Record<string, string> = {
    join: 'green',
    leave: 'default',
    death: 'red',
    respawn: 'cyan',
    chat: 'blue',
    connect: 'purple',
    spawn: 'gold',
    console: 'geekblue',
};
const EVENT_FILTER_OPTIONS = [
    { label: tr("\u5168\u90E8\u7C7B\u578B"), value: 'all' },
    ...Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => ({ label, value })),
];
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
const ALERT_RULE_LABELS: Record<string, string> = {
    low_health: tr("\u751F\u547D\u503C\u8FC7\u4F4E"),
    low_hunger: tr("\u9965\u997F\u503C\u8FC7\u4F4E"),
    low_sanity: tr("\u7406\u667A\u503C\u8FC7\u4F4E"),
    player_death: tr("\u73A9\u5BB6\u6B7B\u4EA1"),
    player_offline: tr("\u73A9\u5BB6\u79BB\u7EBF"),
    world_offline: tr("\u4E16\u754C\u79BB\u7EBF"),
    world_start_error: tr("\u4E16\u754C\u542F\u52A8\u5931\u8D25"),
};
function resolveTab(raw: string | null): MonitorTabKey {
    if (raw && (TAB_KEYS as readonly string[]).includes(raw))
        return raw as MonitorTabKey;
    return 'worlds';
}
function errorMessageOf(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
}
function worldStatus(world: WorldState): {
    tone: StatusPillTone;
    label: string;
} {
    if (world.error)
        return { tone: 'error', label: tr("\u5F02\u5E38") };
    if (world.running)
        return { tone: 'running', label: tr("\u8FD0\u884C\u4E2D") };
    return { tone: 'stopped', label: tr("\u5DF2\u505C\u6B62") };
}
function Metric({ label, value }: {
    label: string;
    value: string | number;
}) {
    return (<div className={styles.metricItem}>
            <span className={styles.metricLabel}>{label}</span>
            <span className={styles.metricValue}>{value}</span>
        </div>);
}
function WorldMonitorTab({ snapshot }: {
    snapshot: MonitorSnapshot;
}) {
    const navigate = useNavigate();
    const [historyWindow, setHistoryWindow] = useState<number>(300);
    const worlds = snapshot.worlds;
    const historyAvailable = hasWorldHistory(snapshot);
    const pointCache = useMemo(() => {
        const map = new Map<string, number[]>();
        for (const world of worlds) {
            const metric: SparklineMetric = 'cpu';
            const rawPoints = extractSparklinePoints(snapshot, world.uuid, metric);
            const windowed = historyAvailable
                ? filterSparklineWindow(rawPoints, historyWindow)
                : rawPoints;
            map.set(world.uuid, windowed.map((point) => point.value));
        }
        return map;
    }, [snapshot, worlds, historyAvailable, historyWindow]);
    const maxCpu = useMemo(() => Math.max(1, ...worlds.map((world) => world.cpuPercent)), [worlds]);
    const maxRss = useMemo(() => Math.max(1, ...worlds.map((world) => world.rssBytes)), [worlds]);
    if (worlds.length === 0) {
        return (<StateView status="empty" title={tr("\u6682\u65E0\u4E16\u754C\u76D1\u63A7\u6570\u636E")} description={tr("\u76D1\u63A7\u91C7\u6837\u5B8C\u6210\u540E\uFF0C\u4E16\u754C\u72B6\u6001\u4F1A\u81EA\u52A8\u51FA\u73B0\u5728\u8FD9\u91CC\u3002")}/>);
    }
    const openWorld = (uuid: string) => {
        navigate(`/worlds/${encodeURIComponent(uuid)}`);
    };
    const onCardKeyDown = (event: KeyboardEvent<HTMLElement>, uuid: string) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openWorld(uuid);
        }
    };
    const activeWindowLabel = HISTORY_WINDOWS.find((item) => item.value === historyWindow)?.label ?? tr("5 \u5206\u949F");
    return (<div className={styles.tabStack}>
            {historyAvailable ? (<div className={styles.historyToolbar}>
                    <Typography.Text type="secondary">{tr("\u5386\u53F2\u7A97\u53E3")}</Typography.Text>
                    <Segmented value={historyWindow} onChange={(value) => setHistoryWindow(Number(value))} options={HISTORY_WINDOWS}/>
                    <Typography.Text type="secondary">{tr("\u8D8B\u52BF\u56FE\u4E0E\u8D44\u6E90\u5BF9\u6BD4\u57FA\u4E8E\u6700\u8FD1")}{activeWindowLabel}{tr("\u7684\u91C7\u6837\u6570\u636E")}</Typography.Text>
                </div>) : null}

            <div className={styles.worldGrid}>
                {worlds.map((world) => {
            const status = worldStatus(world);
            const sparklinePoints = pointCache.get(world.uuid) ?? [];
            const season = world.season ? seasonSummary(world) : '';
            const phase = world.phase ? phaseSummary(world) : '';
            const moon = world.moonPhase ? moonSummary(world) : '';
            const envInfo = hasWorldEnvironmentInfo(world);
            const weather = envInfo ? worldWeatherLabels(world).join(' / ') : '';
            return (<Card key={world.uuid} hoverable className={styles.worldCard} role="button" tabIndex={0} onClick={() => openWorld(world.uuid)} onKeyDown={(event) => onCardKeyDown(event, world.uuid)}>
                            <div className={styles.worldHeader}>
                                <div className={styles.worldTitle}>
                                    <Typography.Text strong className={styles.worldName}>
                                        {world.name || world.uuid}
                                    </Typography.Text>
                                    <span className={styles.worldUuid}>{world.uuid}</span>
                                </div>
                                <Space size={6} wrap>
                                    {world.isMaster ? <Tag color="blue">{tr("\u4E3B\u4E16\u754C")}</Tag> : null}
                                    {world.isCave ? <Tag color="purple">{tr("\u6D1E\u7A74")}</Tag> : null}
                                    <StatusPill status={status.tone}>{status.label}</StatusPill>
                                </Space>
                            </div>

                            <div className={styles.metricsGrid}>
                                <Metric label="CPU" value={formatPercent(world.cpuPercent)}/>
                                <Metric label={tr("\u5185\u5B58 RSS")} value={formatBytes(world.rssBytes)}/>
                                <Metric label={tr("\u865A\u62DF\u5185\u5B58 VSZ")} value={formatBytes(world.vszBytes)}/>
                                <Metric label={tr("\u5728\u7EBF\u4EBA\u6570")} value={world.playersOnline}/>
                                <Metric label={tr("\u8FD0\u884C\u65F6\u957F")} value={formatDuration(world.uptimeSec)}/>
                                {world.day > 0 ? (<Metric label={tr("\u6E38\u620F\u5929\u6570")} value={trTpl("\u7B2C {0} \u5929", Math.floor(world.day))}/>) : null}
                                {season ? <Metric label={tr("\u5B63\u8282")} value={season}/> : null}
                                {phase ? <Metric label={tr("\u663C\u591C\u9636\u6BB5")} value={phase}/> : null}
                                {moon ? <Metric label={tr("\u6708\u76F8")} value={moon}/> : null}
                                {envInfo ? <Metric label={tr("\u73AF\u5883\u6E29\u5EA6")} value={formatWorldTemperature(world.temperature)}/> : null}
                                {weather ? <Metric label={tr("\u5929\u6C14")} value={weather}/> : null}
                                {envInfo ? <Metric label={tr("\u6F6E\u6E7F\u5EA6")} value={`${ratioPercent(world.wetness)}%`}/> : null}
                                {envInfo ? <Metric label={tr("\u5F53\u65E5\u8FDB\u5EA6")} value={`${ratioPercent(world.dayProgress)}%`}/> : null}
                            </div>

                            {world.error ? (<div className={styles.worldError}>{tr("\u9519\u8BEF\uFF1A")}{world.error}</div>) : null}

                            <div className={styles.sparklineBlock}>
                                <Sparkline points={sparklinePoints} className={styles.sparkline} label={trTpl("{0} CPU \u8D8B\u52BF", world.name || world.uuid)}/>
                                <div className={styles.sparklineCaption}>{tr("CPU \u8D8B\u52BF")}{historyAvailable
                    ? trTpl(" \u00B7 \u6700\u8FD1 {0}", activeWindowLabel) : tr(" \u00B7 \u6682\u65E0\u5386\u53F2\u91C7\u6837")}
                                </div>
                            </div>
                        </Card>);
        })}
            </div>

            <Card size="small" className={styles.compareCard} title={tr("\u4E16\u754C\u8D44\u6E90\u5BF9\u6BD4")} extra={<Typography.Text type="secondary">
                        {historyAvailable ? trTpl("\u5386\u53F2\u7A97\u53E3\uFF1A{0}", activeWindowLabel) : tr("\u5386\u53F2\u7A97\u53E3\uFF1A\u6682\u65E0\u5386\u53F2\u91C7\u6837")}
                    </Typography.Text>}>
                <div className={styles.compareList}>
                    {worlds.map((world) => (<div key={world.uuid} className={styles.compareRow}>
                            <div className={styles.compareName}>
                                {world.name || world.uuid}
                                {world.isMaster ? <Tag color="blue">{tr("\u4E3B")}</Tag> : null}
                            </div>
                            <div className={styles.compareBars}>
                                <div className={styles.compareLine}>
                                    <span className={styles.compareLabel}>CPU</span>
                                    <div className={styles.compareTrack}>
                                        <div className={styles.compareFill} data-metric="cpu" style={{
                width: `${Math.min(100, (world.cpuPercent / maxCpu) * 100)}%`,
            }}/>
                                    </div>
                                    <span className={styles.compareValue}>
                                        {formatPercent(world.cpuPercent)}
                                    </span>
                                </div>
                                <div className={styles.compareLine}>
                                    <span className={styles.compareLabel}>RSS</span>
                                    <div className={styles.compareTrack}>
                                        <div className={styles.compareFill} data-metric="rss" style={{
                width: `${Math.min(100, (world.rssBytes / maxRss) * 100)}%`,
            }}/>
                                    </div>
                                    <span className={styles.compareValue}>
                                        {formatBytes(world.rssBytes)}
                                    </span>
                                </div>
                            </div>
                        </div>))}
                </div>
            </Card>
        </div>);
}
function EventTimelineTab({ events, worldNames, }: {
    events: EventDTO[];
    worldNames: Map<string, string>;
}) {
    const [typeFilter, setTypeFilter] = useState('all');
    const [paused, setPaused] = useState(false);
    const [frozenEvents, setFrozenEvents] = useState<EventDTO[] | null>(null);
    const listRef = useRef<HTMLDivElement | null>(null);
    const source = paused && frozenEvents ? frozenEvents : events;
    const filtered = useMemo(() => (typeFilter === 'all' ? source : source.filter((event) => event.type === typeFilter)), [source, typeFilter]);
    const newestKey = events.length > 0 ? `${eventDedupeKey(events[0])}|${events.length}` : '';
    useEffect(() => {
        if (paused)
            return;
        const node = listRef.current;
        if (node)
            node.scrollTop = 0;
    }, [newestKey, typeFilter, paused]);
    const togglePause = () => {
        if (paused) {
            setPaused(false);
            setFrozenEvents(null);
        }
        else {
            setPaused(true);
            setFrozenEvents(events);
        }
    };
    return (<div className={styles.tabStack}>
            <div className={styles.tabToolbar}>
                <Space wrap size={10}>
                    <Typography.Text type="secondary">{tr("\u4E8B\u4EF6\u7C7B\u578B")}</Typography.Text>
                    <Select value={typeFilter} onChange={setTypeFilter} options={EVENT_FILTER_OPTIONS} style={{ width: 150 }} aria-label={tr("\u4E8B\u4EF6\u7C7B\u578B\u7B5B\u9009")}/>
                    <Typography.Text type="secondary">{tr("\u5171")}{filtered.length}{tr("\u6761\uFF08\u6700\u591A\u4FDD\u7559 500 \u6761\uFF09")}</Typography.Text>
                </Space>
                <Button icon={paused ? <CaretRightOutlined /> : <PauseOutlined />} onClick={togglePause}>
                    {paused ? tr("\u7EE7\u7EED\u63A5\u6536") : tr("\u6682\u505C")}
                </Button>
            </div>

            {events.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u4E8B\u4EF6")} description={tr("\u73A9\u5BB6\u52A0\u5165\u3001\u6B7B\u4EA1\u3001\u804A\u5929\u7B49\u4E8B\u4EF6\u4F1A\u5B9E\u65F6\u51FA\u73B0\u5728\u8FD9\u91CC\u3002")}/>) : filtered.length === 0 ? (<StateView status="empty" compact title={tr("\u6CA1\u6709\u7B26\u5408\u7B5B\u9009\u6761\u4EF6\u7684\u4E8B\u4EF6")}/>) : (<div className={styles.eventList} ref={listRef}>
                    {filtered.map((event, index) => {
                const worldLabel = event.worldUuid
                    ? worldNames.get(event.worldUuid) ?? event.worldUuid
                    : '—';
                const typeLabel = EVENT_TYPE_LABELS[event.type] ?? event.type ?? tr("\u4E8B\u4EF6");
                return (<div key={`${event.time}-${event.type}-${event.kuId}-${event.name}-${index}`} className={styles.eventItem}>
                                <Tag color={EVENT_TYPE_COLORS[event.type] ?? 'default'}>
                                    {typeLabel}
                                </Tag>
                                <div className={styles.eventMain}>
                                    <div className={styles.eventActor}>
                                        <Typography.Text strong>
                                            {event.name || event.kuId || tr("\u672A\u77E5\u73A9\u5BB6")}
                                        </Typography.Text>
                                        {event.role ? (<span className={styles.eventRole}>{event.role}</span>) : null}
                                    </div>
                                    {event.detail ? (<div className={styles.eventDetail}>{event.detail}</div>) : null}
                                </div>
                                <div className={styles.eventMeta}>
                                    <span>{formatDateTime(event.time)}</span>
                                    <span>{worldLabel}</span>
                                </div>
                            </div>);
            })}
                </div>)}
        </div>);
}
function AlertsTab({ alerts, worldNames, }: {
    alerts: Alert[];
    worldNames: Map<string, string>;
}) {
    const [severityFilter, setSeverityFilter] = useState('all');
    const filtered = useMemo(() => (severityFilter === 'all'
        ? alerts
        : alerts.filter((alert) => alert.severity === severityFilter)), [alerts, severityFilter]);
    return (<div className={styles.tabStack}>
            <div className={styles.tabToolbar}>
                <Space wrap size={10}>
                    <Typography.Text type="secondary">{tr("\u4E25\u91CD\u7EA7\u522B")}</Typography.Text>
                    <Select value={severityFilter} onChange={setSeverityFilter} style={{ width: 150 }} aria-label={tr("\u544A\u8B66\u7EA7\u522B\u7B5B\u9009")} options={[
            { label: tr("\u5168\u90E8\u7EA7\u522B"), value: 'all' },
            { label: tr("\u9519\u8BEF"), value: 'error' },
            { label: tr("\u8B66\u544A"), value: 'warning' },
            { label: tr("\u4FE1\u606F"), value: 'info' },
        ]}/>
                    <Typography.Text type="secondary">{tr("\u5171")}{filtered.length}{tr("\u6761\uFF08\u6700\u591A\u4FDD\u7559 100 \u6761\uFF09")}</Typography.Text>
                </Space>
            </div>

            {alerts.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u544A\u8B66")} description={tr("\u4F4E\u751F\u547D\u503C\u3001\u4E16\u754C\u79BB\u7EBF\u7B49\u76D1\u63A7\u89C4\u5219\u89E6\u53D1\u540E\u4F1A\u663E\u793A\u5728\u8FD9\u91CC\u3002")}/>) : filtered.length === 0 ? (<StateView status="empty" compact title={tr("\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u544A\u8B66")}/>) : (<div className={styles.alertList}>
                    {filtered.map((alert, index) => {
                const key = `${alertKey(alert)}-${index}`;
                const severityLabel = SEVERITY_LABELS[alert.severity] ?? alert.severity ?? tr("\u4FE1\u606F");
                const ruleLabel = ALERT_RULE_LABELS[alert.rule];
                const targetParts: string[] = [];
                if (alert.target.worldUuid) {
                    targetParts.push(worldNames.get(alert.target.worldUuid) ?? alert.target.worldUuid);
                }
                if (alert.target.kuId)
                    targetParts.push(alert.target.kuId);
                return (<div key={key} className={styles.alertItem} data-severity={alert.severity}>
                                <div className={styles.alertHeader}>
                                    <Space size={8} wrap>
                                        <Tag color={SEVERITY_COLORS[alert.severity] ?? 'default'}>
                                            {severityLabel}
                                        </Tag>
                                        <Typography.Text strong>
                                            {ruleLabel ? `${ruleLabel} (${alert.rule})` : alert.rule || tr("\u672A\u77E5\u89C4\u5219")}
                                        </Typography.Text>
                                    </Space>
                                    <span className={styles.alertTime}>{formatDateTime(alert.ts)}</span>
                                </div>
                                <div className={styles.alertMessage}>{alert.message || '—'}</div>
                                <div className={styles.alertTarget}>{tr("\u76EE\u6807\uFF1A")}{targetParts.length > 0 ? targetParts.join(' · ') : '—'}
                                </div>
                            </div>);
            })}
                </div>)}
        </div>);
}
export default function MonitorPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const snapshotQuery = useMonitorSnapshot();
    useMonitorRealtimeIntegration();
    const tab = resolveTab(searchParams.get('tab'));
    const snapshot = snapshotQuery.data ?? EMPTY_SNAPSHOT;
    const [viewedAlertIds, setViewedAlertIds] = useState<Set<string>>(() => new Set());
    const alerts = useMemo(() => sortAlertsNewestFirst(snapshot.alerts), [snapshot.alerts]);
    const events = useMemo(() => sortEventsNewestFirst(snapshot.events), [snapshot.events]);
    const worldNames = useMemo(() => {
        const map = new Map<string, string>();
        for (const world of snapshot.worlds) {
            map.set(world.uuid, world.name || world.uuid);
        }
        return map;
    }, [snapshot.worlds]);
    const unreadCount = tab === 'alerts'
        ? 0
        : alerts.filter((alert) => !viewedAlertIds.has(alertKey(alert))).length;
    const handleTabChange = (key: string) => {
        const next = resolveTab(key);
        if (next === 'alerts' || tab === 'alerts') {
            setViewedAlertIds(new Set(alerts.map(alertKey)));
        }
        const params = new URLSearchParams(searchParams);
        params.set('tab', next);
        setSearchParams(params, { replace: true });
    };
    const queryError = snapshotQuery.error;
    const requestId = queryError instanceof ApiError ? queryError.requestId : undefined;
    let body;
    if (snapshotQuery.isLoading && !snapshotQuery.data) {
        body = <StateView status="loading" rows={8}/>;
    }
    else if (snapshotQuery.isError && !snapshotQuery.data) {
        body = (<StateView status="error" title={tr("\u76D1\u63A7\u5FEB\u7167\u52A0\u8F7D\u5931\u8D25")} description={errorMessageOf(queryError, tr("\u65E0\u6CD5\u83B7\u53D6\u76D1\u63A7\u5FEB\u7167"))} requestId={requestId} onRetry={() => void snapshotQuery.refetch()}/>);
    }
    else {
        body = (<Tabs activeKey={tab} onChange={handleTabChange} items={[
                {
                    key: 'worlds',
                    label: tr("\u4E16\u754C\u76D1\u63A7"),
                    children: <WorldMonitorTab snapshot={snapshot}/>,
                },
                {
                    key: 'events',
                    label: trTpl("\u4E8B\u4EF6\u65F6\u95F4\u7EBF{0}", events.length > 0 ? ` (${events.length})` : ''),
                    children: <EventTimelineTab events={events} worldNames={worldNames}/>,
                },
                {
                    key: 'alerts',
                    label: (<Badge count={unreadCount} size="small" offset={[8, -2]}>
                                <span>{tr("\u544A\u8B66\u4E2D\u5FC3")}</span>
                            </Badge>),
                    children: <AlertsTab alerts={alerts} worldNames={worldNames}/>,
                },
            ]}/>);
    }
    return (<>
            <PageHeader title={tr("\u76D1\u63A7")} description={trTpl("\u5B9E\u65F6\u76D1\u63A7\u4E16\u754C\u8D44\u6E90\u3001\u4E8B\u4EF6\u65F6\u95F4\u7EBF\u4E0E\u544A\u8B66{0}", snapshot.ts ? ` · 更新于 ${formatDateTime(snapshot.ts)}` : '')} actions={<Space wrap>
                        <ConnectionIndicator />
                        <Button icon={<ReloadOutlined />} loading={snapshotQuery.isFetching} onClick={() => void snapshotQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                    </Space>}/>
            <AreaTabs activeKey="monitor" items={[
                { key: 'monitor', label: tr("\u4E16\u754C\u76D1\u63A7"), to: workspaceLinks.monitor() },
                { key: 'live', label: tr("\u5B9E\u65F6\u73A9\u5BB6"), to: workspaceLinks.monitorPlayers() },
            ]}/>
            {body}
        </>);
}
