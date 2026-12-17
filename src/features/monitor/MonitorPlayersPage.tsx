import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { memo, useCallback, useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, Checkbox, Select, Space, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { ApiError, api } from '../../shared/api/http';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import ConnectionIndicator from '../../shared/ui/ConnectionIndicator';
import PrefabTag from '../../shared/ui/PrefabTag';
import AreaTabs from '../../shared/ui/AreaTabs';
import { workspaceLinks } from '../../shared/workspace/links';
import { playerAreaItems, playerLink, usePlayerScope } from '../players/usePlayerScope';
import { filterMonitorPlayers, flattenSnapshotPlayers, formatDateTime, formatDuration, healthTone, hungerTone, isAlertingPlayer, normalizeOnlinePlayers, playerOnlineDurationSec, sanityTone, sortMonitorPlayers, vitalPercent, type MonitorPlayer, type MonitorPlayerSort, } from '../../entities/monitor/helpers';
import { useMonitorRealtimeIntegration, useMonitorSnapshot } from './hooks';
import styles from './MonitorPlayersPage.module.css';
const SORT_OPTIONS: {
    label: string;
    value: MonitorPlayerSort;
}[] = [
    { label: tr("\u751F\u547D\u503C\u6700\u4F4E"), value: 'health' },
    { label: tr("\u9965\u997F\u503C\u6700\u4F4E"), value: 'hunger' },
    { label: tr("\u7406\u667A\u503C\u6700\u4F4E"), value: 'sanity' },
    { label: tr("\u6309\u540D\u79F0"), value: 'name' },
];
interface PlayerCardProps {
    player: MonitorPlayer;
    worldName: string;
    snapshotTs?: string;
    onOpen: (kuId: string, worldUuid: string) => void;
}
const PlayerCard = memo(function PlayerCard({ player, worldName, snapshotTs, onOpen, }: PlayerCardProps) {
    const alerting = isAlertingPlayer(player);
    const duration = playerOnlineDurationSec(player, player.updatedAt ?? snapshotTs);
    const vitals = [
        {
            key: 'health',
            label: tr("\u751F\u547D"),
            vital: player.health,
            tone: healthTone(vitalPercent(player.health)),
        },
        {
            key: 'hunger',
            label: tr("\u9965\u997F"),
            vital: player.hunger,
            tone: hungerTone(vitalPercent(player.hunger)),
        },
        {
            key: 'sanity',
            label: tr("\u7406\u667A"),
            vital: player.sanity,
            tone: sanityTone(vitalPercent(player.sanity)),
        },
    ];
    const handleOpen = () => onOpen(player.kuId, player.worldUuid);
    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleOpen();
        }
    };
    return (<Card hoverable className={styles.playerCard} data-alert={alerting ? 'true' : 'false'} role="button" tabIndex={0} onClick={handleOpen} onKeyDown={handleKeyDown}>
            <div className={styles.cardHeader}>
                <div className={styles.identity}>
                    <Typography.Text strong className={styles.playerName}>
                        {player.name || player.kuId || tr("\u672A\u77E5\u73A9\u5BB6")}
                    </Typography.Text>
                    <span className={styles.playerWorld}>{tr("\u4E16\u754C\uFF1A")}{worldName}</span>
                </div>
                <Space size={4} wrap>
                    {alerting ? <Tag color="red">{tr("\u544A\u8B66")}</Tag> : null}
                    {player.isGhost ? <Tag>{tr("\u5E7D\u7075")}</Tag> : null}
                    {player.isInvincible ? <Tag color="gold">{tr("\u65E0\u654C")}</Tag> : null}
                </Space>
            </div>

            <div className={styles.roleRow}>
                {player.prefab ? <PrefabTag prefab={player.prefab} prefix={tr("\u89D2\u8272\uFF1A")} color="blue"/> : null}
                {player.roles.map((role) => (<Tag key={role}>{role}</Tag>))}
            </div>

            <div className={styles.vitals}>
                {vitals.map((item) => {
            const percent = vitalPercent(item.vital);
            return (<div key={item.key} className={styles.vitalRow}>
                            <span className={styles.vitalLabel}>{item.label}</span>
                            <div className={styles.vitalTrack} role="progressbar" aria-label={`${item.label} ${Math.round(percent)}%`} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
                                <div className={styles.vitalFill} data-tone={item.tone} style={{ width: `${percent}%` }}/>
                            </div>
                            <span className={styles.vitalValue} data-tone={item.tone}>
                                {Math.round(percent)}%
                            </span>
                            <span className={styles.vitalRaw}>
                                {typeof item.vital.current === 'number' && typeof item.vital.max === 'number'
                                    ? `${Math.round(item.vital.current)}/${Math.round(item.vital.max)}`
                                    : '—'}
                            </span>
                        </div>);
        })}
            </div>

            <div className={styles.metaGrid}>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u4F53\u6E29")}</span>
                    <span className={styles.metaValue}>{typeof player.temperature === 'number' ? `${player.temperature.toFixed(1)}°C` : '—'}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u6F6E\u6E7F")}</span>
                    <span className={styles.metaValue}>{typeof player.moisture === 'number' ? `${player.moisture.toFixed(1)}%` : '—'}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u5728\u7EBF\u65F6\u957F")}</span>
                    <span className={styles.metaValue}>
                        {duration === null ? '—' : formatDuration(duration)}
                    </span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u6E38\u620F\u5929\u6570")}</span>
                    <span className={styles.metaValue}>
                        {player.day > 0 ? trTpl("\u7B2C {0} \u5929", Math.floor(player.day)) : '—'}
                    </span>
                </div>
            </div>

            <div className={styles.cardFooter}>{tr("\u6700\u8FD1\u66F4\u65B0\uFF1A")}{formatDateTime(player.updatedAt)}
            </div>
        </Card>);
});
export default function MonitorPlayersPage() {
    const navigate = useNavigate();
    const { worldFilter, worlds, pending, setTarget } = usePlayerScope();
    const { connectionState } = useRealtime();
    const snapshotQuery = useMonitorSnapshot();
    useMonitorRealtimeIntegration();
    const snapshot = snapshotQuery.data;
    const snapshotPlayers = useMemo(() => {
        const players = flattenSnapshotPlayers(snapshot);
        return worldFilter === 'all' ? players : players.filter((player) => player.worldUuid === worldFilter);
    }, [snapshot, worldFilter]);
    const snapshotSettled = !pending && (snapshotQuery.isSuccess || snapshotQuery.isError);
    const needFallback = snapshotSettled && snapshotPlayers.length === 0;
    const fallbackQuery = useQuery({
        queryKey: ['v2', 'monitor', 'players', 'online-fallback', worldFilter],
        queryFn: async ({ signal }) => {
            const raw = await api.get<unknown>('/api/v2/players/online', {
                query: { world: worldFilter },
                signal,
            });
            const players = normalizeOnlinePlayers(raw);
            return worldFilter === 'all' ? players : players.filter((player) => player.worldUuid === worldFilter);
        },
        enabled: needFallback,
        staleTime: 5000,
        refetchInterval: connectionState === 'connected' ? false : 5000,
        refetchIntervalInBackground: false,
    });
    const players = useMemo(() => (snapshotPlayers.length > 0 ? snapshotPlayers : fallbackQuery.data ?? []), [snapshotPlayers, fallbackQuery.data]);
    const [sort, setSort] = useState<MonitorPlayerSort>('health');
    const [onlyAlert, setOnlyAlert] = useState(false);
    const visiblePlayers = useMemo(() => sortMonitorPlayers(filterMonitorPlayers(players, { onlyAlert }), sort), [players, onlyAlert, sort]);
    const worldNames = useMemo(() => {
        const map = new Map<string, string>();
        for (const world of snapshot?.worlds ?? []) {
            map.set(world.uuid, world.name || world.uuid);
        }
        for (const world of worlds)
            map.set(world.uuid, world.name || world.uuid);
        return map;
    }, [snapshot?.worlds, worlds]);
    const worldNameFor = (uuid: string) => {
        if (!uuid)
            return tr("\u672A\u77E5\u4E16\u754C");
        return worldNames.get(uuid) ?? uuid;
    };
    const openPlayer = useCallback((kuId: string, worldUuid: string) => {
        navigate(playerLink(workspaceLinks.players(undefined, kuId), worldUuid || worldFilter));
    }, [navigate, worldFilter]);
    const primaryError = snapshotQuery.isError && !snapshot ? snapshotQuery.error : null;
    const fallbackError = needFallback && fallbackQuery.isError && !fallbackQuery.data
        ? fallbackQuery.error
        : null;
    const activeError = players.length === 0 ? fallbackError ?? primaryError : null;
    const errorRequestId = activeError instanceof ApiError ? activeError.requestId : undefined;
    const errorDescription = activeError instanceof Error
        ? activeError.message
        : tr("\u65E0\u6CD5\u83B7\u53D6\u5728\u7EBF\u73A9\u5BB6\u6570\u636E");
    const loading = !snapshotSettled
        || (needFallback && fallbackQuery.isLoading && !fallbackQuery.data);
    const refresh = () => {
        void snapshotQuery.refetch();
        if (needFallback)
            void fallbackQuery.refetch();
    };
    let body;
    if (loading) {
        body = <StateView status="loading" rows={8}/>;
    }
    else if (activeError) {
        body = (<StateView status="error" title={tr("\u73A9\u5BB6\u76D1\u63A7\u6570\u636E\u52A0\u8F7D\u5931\u8D25")} description={errorDescription} requestId={errorRequestId} onRetry={refresh}/>);
    }
    else {
        body = (<>
                <div className={styles.toolbar}>
                    <Space wrap size={12}>
                        <Typography.Text type="secondary">{tr("\u6392\u5E8F")}</Typography.Text>
                        <Select value={sort} onChange={setSort} options={SORT_OPTIONS} style={{ width: 160 }} aria-label={tr("\u73A9\u5BB6\u6392\u5E8F\u65B9\u5F0F")}/>
                        <Checkbox checked={onlyAlert} onChange={(event) => setOnlyAlert(event.target.checked)}>{tr("\u4EC5\u544A\u8B66\u73A9\u5BB6")}</Checkbox>
                        <Typography.Text type="secondary">{tr("\u5171")}{visiblePlayers.length}{tr("\u540D\u73A9\u5BB6")}</Typography.Text>
                    </Space>
                    <Typography.Text type="secondary" className={styles.thresholdNote}>{tr("\u544A\u8B66\u9608\u503C\uFF1A\u751F\u547D &lt; 25%\uFF0C\u9965\u997F &lt; 15%\uFF0C\u7406\u667A &lt; 15%\uFF08\u5E7D\u7075\u72B6\u6001\u4E0D\u89E6\u53D1\uFF09")}</Typography.Text>
                </div>

                {players.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u5728\u7EBF\u73A9\u5BB6")} description={tr("\u5F53\u73A9\u5BB6\u8FDB\u5165\u4E16\u754C\u540E\uFF0C\u5176\u751F\u547D\u4F53\u5F81\u4E0E\u72B6\u6001\u4F1A\u663E\u793A\u5728\u8FD9\u91CC\u3002")}/>) : visiblePlayers.length === 0 ? (<StateView status="empty" compact title={tr("\u6CA1\u6709\u7B26\u5408\u7B5B\u9009\u6761\u4EF6\u7684\u73A9\u5BB6")}/>) : (<div className={styles.playerGrid}>
                        {visiblePlayers.map((player) => (<PlayerCard key={`${player.worldUuid}::${player.kuId || player.steamId || player.name}`} player={player} worldName={worldNameFor(player.worldUuid)} snapshotTs={snapshot?.ts} onOpen={openPlayer}/>))}
                    </div>)}
            </>);
    }
    return (<>
            <PageHeader title={tr("\u73A9\u5BB6\u76D1\u63A7")} description={tr("\u5B9E\u65F6\u67E5\u770B\u5728\u7EBF\u73A9\u5BB6\u7684\u751F\u547D\u3001\u9965\u997F\u3001\u7406\u667A\u7B49\u72B6\u6001\u4E0E\u544A\u8B66\u9608\u503C")} actions={<Space wrap>
                        <Select value={worldFilter} loading={pending} style={{ minWidth: 160 }} aria-label={tr('世界筛选')} onChange={(value) => setTarget(value)} options={[
                            { value: 'all', label: tr('全部世界') },
                            ...Array.from(worldNames, ([value, label]) => ({ value, label })),
                        ]}/>
                        <ConnectionIndicator />
                        <Button icon={<ReloadOutlined />} loading={snapshotQuery.isFetching || fallbackQuery.isFetching} onClick={refresh}>{tr("\u5237\u65B0")}</Button>
                    </Space>}/>
            <AreaTabs activeKey="live" items={[
                ...playerAreaItems(worldFilter),
                { key: 'monitor', label: tr('世界监控'), to: playerLink(workspaceLinks.monitor(), worldFilter) },
            ]}/>
            {body}
        </>);
}
