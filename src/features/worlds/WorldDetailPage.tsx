import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Modal, Space, Tabs, Tooltip, Typography } from 'antd';
import { ArrowLeftOutlined, ClearOutlined, DeleteOutlined, PauseCircleOutlined, PlayCircleOutlined, ReloadOutlined, SyncOutlined, } from '@ant-design/icons';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { message } from '../../lib/feedback';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { worldStatusTone } from '../../entities/world/helpers';
import { deleteWorld, fetchPreflight, fetchSaveSummary, fetchWorld, submitWorldAction, worldKeys, type WorldAction, } from '../../entities/world/queries';
import type { Preflight } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import { WorldTypeTag, statusLabel, type WorldJobNotice } from './WorldOverviewTab';
import WorldOverviewTab from './WorldOverviewTab';
import WorldConfigTab from './WorldConfigTab';
import WorldTemplatesTab from './WorldTemplatesTab';
import WorldMapTab from './WorldMapTab';
import WorldLogsTab from './WorldLogsTab';
import WorldConsoleTab from './WorldConsoleTab';
import WorldBackupsTab from './WorldBackupsTab';
import { useWorldJobInvalidation } from './useWorldJobInvalidation';
import styles from './worlds.module.css';
const TAB_KEYS = ['overview', 'config', 'generation', 'map', 'logs', 'console', 'backups'] as const;
type TabKey = (typeof TAB_KEYS)[number];
const TAB_LABELS: Record<TabKey, string> = {
    overview: tr("\u6982\u89C8"),
    config: tr("\u914D\u7F6E"),
    generation: tr("\u4E16\u754C\u751F\u6210"),
    map: tr("\u5730\u56FE"),
    logs: tr("\u65E5\u5FD7"),
    console: tr("\u63A7\u5236\u53F0"),
    backups: tr("\u5907\u4EFD"),
};
const ACTION_LABELS: Record<WorldAction | 'delete', string> = {
    start: tr("\u542F\u52A8"),
    stop: tr("\u505C\u6B62"),
    restart: tr("\u91CD\u542F"),
    clean: tr("\u6E05\u7406\u5B58\u6863"),
    delete: tr("\u5220\u9664"),
};
const BLOCK_TITLES: Record<'restart' | 'clean' | 'delete', string> = {
    restart: tr("\u65E0\u6CD5\u91CD\u542F\u4E16\u754C"),
    clean: tr("\u65E0\u6CD5\u6E05\u7406\u5B58\u6863"),
    delete: tr("\u65E0\u6CD5\u5220\u9664\u4E16\u754C"),
};
function isTabKey(value: string | undefined): value is TabKey {
    return Boolean(value) && (TAB_KEYS as readonly string[]).includes(value as string);
}
function blockerText(preflight: Preflight | undefined): string | undefined {
    if (!preflight || preflight.blockers.length === 0)
        return undefined;
    return preflight.blockers.map((issue) => issue.message || issue.code).join('；');
}
interface BlockedInfo {
    action: 'restart' | 'clean' | 'delete';
    preflight: Preflight;
}
export default function WorldDetailPage() {
    const { uuid = '', tab } = useParams<{
        uuid: string;
        tab?: string;
    }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const activeTab: TabKey = isTabKey(tab) ? tab : 'overview';
    const [busyAction, setBusyAction] = useState<WorldAction | 'delete' | null>(null);
    const [preflightChecking, setPreflightChecking] = useState<'restart' | 'clean' | 'delete' | null>(null);
    const [confirmAction, setConfirmAction] = useState<'restart' | 'clean' | 'delete' | null>(null);
    const [blockedInfo, setBlockedInfo] = useState<BlockedInfo | null>(null);
    const [lastJob, setLastJob] = useState<WorldJobNotice | null>(null);
    useWorldJobInvalidation();
    const worldQuery = useQuery({
        queryKey: worldKeys.detail(uuid),
        queryFn: () => fetchWorld(uuid),
        enabled: Boolean(uuid),
        refetchInterval: 5000,
        refetchOnWindowFocus: true,
        staleTime: 2000,
    });
    const saveSummaryQuery = useQuery({
        queryKey: worldKeys.saveSummary(uuid),
        queryFn: () => fetchSaveSummary(uuid),
        enabled: Boolean(uuid),
        staleTime: 10000,
    });
    const cleanPreflightQuery = useQuery({
        queryKey: worldKeys.preflight(uuid, 'clean'),
        queryFn: () => fetchPreflight(uuid, 'clean'),
        enabled: Boolean(uuid),
        staleTime: 3000,
        refetchInterval: 15000,
    });
    const deletePreflightQuery = useQuery({
        queryKey: worldKeys.preflight(uuid, 'delete'),
        queryFn: () => fetchPreflight(uuid, 'delete'),
        enabled: Boolean(uuid),
        staleTime: 3000,
        refetchInterval: 15000,
    });
    const invalidateWorldData = () => {
        void queryClient.invalidateQueries({
            queryKey: worldKeys.all,
            predicate: (query) => {
                const kind = query.queryKey[2];
                return kind !== 'logs' && kind !== 'config';
            },
        });
        void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
    };
    const world = worldQuery.data;
    const runAction = async (action: WorldAction) => {
        setBusyAction(action);
        try {
            const response = await submitWorldAction(uuid, action);
            const label = ACTION_LABELS[action];
            message.success(trTpl("\u5DF2\u63D0\u4EA4{0}\u4EFB\u52A1{1}", label, response.jobId ? ` #${response.jobId}` : ''));
            setLastJob({ label, jobId: response.jobId });
            invalidateWorldData();
            return response;
        }
        finally {
            setBusyAction(null);
        }
    };
    const handleDirectAction = async (action: 'start' | 'stop') => {
        try {
            await runAction(action);
        }
        catch (error) {
            message.error(errorText(error, trTpl("{0}\u4E16\u754C\u5931\u8D25", ACTION_LABELS[action])));
        }
    };
    const openActionConfirm = async (action: 'restart' | 'clean' | 'delete') => {
        if (preflightChecking || busyAction)
            return;
        setPreflightChecking(action);
        try {
            const preflight = await fetchPreflight(uuid, action);
            if (!preflight.canProceed) {
                setBlockedInfo({ action, preflight });
                return;
            }
            setConfirmAction(action);
        }
        catch (error) {
            message.error(errorText(error, tr("\u64CD\u4F5C\u524D\u68C0\u67E5\u5931\u8D25")));
        }
        finally {
            setPreflightChecking(null);
        }
    };
    const handleConfirmAction = async () => {
        if (!confirmAction || confirmAction === 'delete')
            return;
        const action = confirmAction;
        try {
            await runAction(action);
        }
        catch (error) {
            message.error(errorText(error, trTpl("{0}\u4E16\u754C\u5931\u8D25", ACTION_LABELS[action])));
            throw error;
        }
    };
    const handleConfirmDelete = async () => {
        if (!world)
            return;
        setBusyAction('delete');
        try {
            const response = await deleteWorld(uuid, world.name || uuid);
            message.success(tr("\u5DF2\u63D0\u4EA4\u5220\u9664\u4EFB\u52A1"));
            setLastJob({ label: ACTION_LABELS.delete, jobId: response.jobId });
            invalidateWorldData();
            void queryClient.removeQueries({ queryKey: worldKeys.detail(uuid) });
        }
        catch (error) {
            message.error(errorText(error, tr("\u5220\u9664\u4E16\u754C\u5931\u8D25")));
            throw error;
        }
        finally {
            setBusyAction(null);
        }
    };
    if (!uuid) {
        return (<>
                <PageHeader title={tr("\u4E16\u754C\u8BE6\u60C5")}/>
                <StateView status="error" title={tr("\u7F3A\u5C11\u4E16\u754C\u6807\u8BC6")} description={tr("URL \u4E2D\u672A\u63D0\u4F9B\u4E16\u754C UUID\u3002")}/>
            </>);
    }
    if (worldQuery.isLoading && !world) {
        return (<>
                <PageHeader title={tr("\u4E16\u754C\u8BE6\u60C5")} breadcrumb={[{ title: <Link to="/worlds">{tr("\u4E16\u754C\u7BA1\u7406")}</Link> }, { title: tr("\u52A0\u8F7D\u4E2D\u2026") }]}/>
                <StateView status="loading" rows={8}/>
            </>);
    }
    if (worldQuery.isError && !world) {
        return (<>
                <PageHeader title={tr("\u4E16\u754C\u8BE6\u60C5")} breadcrumb={[{ title: <Link to="/worlds">{tr("\u4E16\u754C\u7BA1\u7406")}</Link> }, { title: uuid }]}/>
                <StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u4FE1\u606F\u5931\u8D25")} description={errorText(worldQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u4FE1\u606F\u5931\u8D25"))} requestId={errorRequestId(worldQuery.error)} onRetry={() => void worldQuery.refetch()}/>
            </>);
    }
    if (!world) {
        return (<>
                <PageHeader title={tr("\u4E16\u754C\u8BE6\u60C5")}/>
                <StateView status="empty" title={tr("\u672A\u627E\u5230\u4E16\u754C")} description={trTpl("\u627E\u4E0D\u5230 UUID \u4E3A {0} \u7684\u4E16\u754C\u3002", uuid)}/>
            </>);
    }
    const running = world.running;
    const cleanBlockedByServer = cleanPreflightQuery.data?.canProceed === false;
    const deleteBlockedByServer = deletePreflightQuery.data?.canProceed === false;
    const cleanBlocked = running || cleanBlockedByServer;
    const deleteBlocked = running || deleteBlockedByServer;
    const cleanBlockedReason = running
        ? tr("\u4E16\u754C\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u5148\u505C\u6B62\u540E\u518D\u6E05\u7406\u5B58\u6863") : blockerText(cleanPreflightQuery.data);
    const deleteBlockedReason = running
        ? tr("\u4E16\u754C\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u5148\u505C\u6B62\u540E\u518D\u5220\u9664\u4E16\u754C") : blockerText(deletePreflightQuery.data);
    const actionsBusy = busyAction !== null || preflightChecking !== null;
    const headerActions = (<Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/worlds')}>{tr("\u8FD4\u56DE\u5217\u8868")}</Button>
            <Button icon={<ReloadOutlined />} onClick={() => {
            void worldQuery.refetch();
            void saveSummaryQuery.refetch();
        }} loading={worldQuery.isFetching && !worldQuery.isLoading}>{tr("\u5237\u65B0")}</Button>
            <Button type="primary" icon={<PlayCircleOutlined />} disabled={running || busyAction !== null} loading={busyAction === 'start'} onClick={() => void handleDirectAction('start')}>{tr("\u542F\u52A8")}</Button>
            <Button icon={<PauseCircleOutlined />} disabled={!running || busyAction !== null} loading={busyAction === 'stop'} onClick={() => void handleDirectAction('stop')}>{tr("\u505C\u6B62")}</Button>
            <Button icon={<SyncOutlined />} disabled={busyAction !== null || preflightChecking !== null} loading={preflightChecking === 'restart' || busyAction === 'restart'} onClick={() => void openActionConfirm('restart')}>{tr("\u91CD\u542F")}</Button>
            <Tooltip title={cleanBlockedReason}>
                <span>
                    <Button danger icon={<ClearOutlined />} disabled={cleanBlocked || actionsBusy} loading={preflightChecking === 'clean' || busyAction === 'clean'} onClick={() => void openActionConfirm('clean')}>{tr("\u6E05\u7406\u5B58\u6863")}</Button>
                </span>
            </Tooltip>
            <Tooltip title={deleteBlockedReason}>
                <span>
                    <Button danger type="primary" icon={<DeleteOutlined />} disabled={deleteBlocked || actionsBusy} loading={preflightChecking === 'delete' || busyAction === 'delete'} onClick={() => void openActionConfirm('delete')}>{tr("\u5220\u9664\u4E16\u754C")}</Button>
                </span>
            </Tooltip>
        </Space>);
    const confirmName = world.name || world.uuid;
    const tabItems = [
        {
            key: 'overview',
            label: TAB_LABELS.overview,
            children: (<WorldOverviewTab world={world} saveSummary={saveSummaryQuery.data} saveSummaryLoading={saveSummaryQuery.isFetching} saveSummaryError={saveSummaryQuery.error} onRetrySaveSummary={() => void saveSummaryQuery.refetch()} cleanPreflight={cleanPreflightQuery.data} deletePreflight={deletePreflightQuery.data} lastJob={lastJob}/>),
        },
        {
            key: 'config',
            label: TAB_LABELS.config,
            children: <WorldConfigTab key={uuid} uuid={uuid} active={activeTab === 'config'}/>,
        },
        {
            key: 'generation',
            label: TAB_LABELS.generation,
            children: <WorldTemplatesTab active={activeTab === 'generation'}/>,
        },
        {
            key: 'map',
            label: TAB_LABELS.map,
            children: <WorldMapTab key={uuid} uuid={uuid} active={activeTab === 'map'}/>,
        },
        {
            key: 'logs',
            label: TAB_LABELS.logs,
            children: (<WorldLogsTab key={uuid} uuid={uuid} active={activeTab === 'logs'}/>),
        },
        {
            key: 'console',
            label: TAB_LABELS.console,
            children: <WorldConsoleTab key={uuid} uuid={uuid} world={world}/>,
        },
        {
            key: 'backups',
            label: TAB_LABELS.backups,
            children: (<WorldBackupsTab uuid={uuid} active={activeTab === 'backups'} saveSummary={saveSummaryQuery.data} loading={saveSummaryQuery.isFetching} error={saveSummaryQuery.error} onRetry={() => void saveSummaryQuery.refetch()}/>),
        },
    ];
    return (<>
            <PageHeader title={<Space size={8} wrap>
                        <span>{world.name || world.uuid}</span>
                        <StatusPill status={worldStatusTone(world)}>{statusLabel(world)}</StatusPill>
                        <WorldTypeTag world={world}/>
                    </Space>} description={trTpl("UUID\uFF1A{0} \u00B7 \u7AEF\u53E3\uFF1A{1} \u00B7 \u8FD0\u884C\u6A21\u5F0F\uFF1A{2}", world.uuid, world.port || '—', world.runtimeMode || '—')} breadcrumb={[
            { title: <Link to="/room">{tr("\u623F\u95F4\u7BA1\u7406")}</Link> },
            { title: <Link to="/worlds">{tr("\u4E16\u754C\u7BA1\u7406")}</Link> },
            { title: world.name || world.uuid },
        ]} actions={headerActions}/>

            {worldQuery.isError ? (<Alert className={styles.notice} type="warning" showIcon title={tr("\u5237\u65B0\u4E16\u754C\u72B6\u6001\u5931\u8D25")} description={errorText(worldQuery.error, tr("\u5237\u65B0\u4E16\u754C\u72B6\u6001\u5931\u8D25"))}/>) : null}

            <Tabs activeKey={activeTab} onChange={(key) => {
            if (isTabKey(key)) {
                navigate(`/worlds/${encodeURIComponent(uuid)}/${key}`);
            }
        }} items={tabItems} destroyOnHidden={false}/>

            <Modal open={blockedInfo !== null} title={blockedInfo ? BLOCK_TITLES[blockedInfo.action] : tr("\u64CD\u4F5C\u9884\u68C0\u672A\u901A\u8FC7")} onCancel={() => setBlockedInfo(null)} footer={<Button type="primary" onClick={() => setBlockedInfo(null)}>{tr("\u6211\u77E5\u9053\u4E86")}</Button>} destroyOnHidden>
                {blockedInfo ? (<Space orientation="vertical" size={12} style={{ width: '100%' }}>
                        <Alert type="error" showIcon title={tr("\u5B58\u5728\u963B\u6B62\u64CD\u4F5C\u7684\u95EE\u9898")} description={<ul className={styles.alertList}>
                                    {blockedInfo.preflight.blockers.map((issue, index) => (<li key={`${issue.code}-${index}`}>
                                            {issue.message || issue.code}
                                        </li>))}
                                </ul>}/>
                        {blockedInfo.preflight.warnings.length > 0 ? (<Alert type="warning" showIcon title={tr("\u8B66\u544A")} description={<ul className={styles.alertList}>
                                        {blockedInfo.preflight.warnings.map((issue, index) => (<li key={`${issue.code}-${index}`}>
                                                {issue.message || issue.code}
                                            </li>))}
                                    </ul>}/>) : null}
                        {blockedInfo.preflight.backupRecommended ? (<Typography.Text type="secondary">{tr("\u5EFA\u8BAE\u5728\u64CD\u4F5C\u524D\u5148\u5907\u4EFD\u4E16\u754C\u5B58\u6863\u3002")}</Typography.Text>) : null}
                    </Space>) : null}
            </Modal>

            <ConfirmAction open={confirmAction === 'restart' || confirmAction === 'clean'} risk={confirmAction === 'clean' ? 'high' : 'medium'} confirmText={confirmAction === 'clean' ? confirmName : undefined} title={confirmAction === 'clean'
            ? trTpl("\u6E05\u7406\u4E16\u754C\u5B58\u6863\u300C{0}\u300D", confirmName) : trTpl("\u91CD\u542F\u4E16\u754C\u300C{0}\u300D", confirmName)} description={confirmAction === 'clean'
            ? tr("\u6E05\u7406\u64CD\u4F5C\u4F1A\u5148\u5907\u4EFD\u5F53\u524D\u4E16\u754C\u76EE\u5F55\uFF0C\u7136\u540E\u79FB\u9664\u4E16\u754C\u5B58\u6863\u6570\u636E\u3002\u8BF7\u786E\u8BA4\u5DF2\u4E86\u89E3\u64CD\u4F5C\u5F71\u54CD\u3002") : tr("\u91CD\u542F\u4F1A\u5148\u505C\u6B62\u8BE5\u4E16\u754C\u518D\u91CD\u65B0\u542F\u52A8\uFF0C\u671F\u95F4\u5728\u7EBF\u73A9\u5BB6\u5C06\u65AD\u5F00\u8FDE\u63A5\u3002")} impact={confirmAction === 'clean'
            ? tr("\u8BE5\u64CD\u4F5C\u4F1A\u5BFC\u81F4\u4E16\u754C\u5B58\u6863\u88AB\u6E05\u7A7A\uFF0C\u4EC5\u5728\u786E\u8BA4\u5907\u4EFD\u53EF\u7528\u540E\u6267\u884C\u3002") : undefined} okText={confirmAction === 'clean' ? tr("\u786E\u8BA4\u6E05\u7406") : tr("\u786E\u8BA4\u91CD\u542F")} onCancel={() => {
            if (busyAction === null)
                setConfirmAction(null);
        }} onConfirm={handleConfirmAction} onSuccess={() => setConfirmAction(null)}/>

            <ConfirmAction open={confirmAction === 'delete'} risk="high" confirmText={confirmName} title={trTpl("\u5220\u9664\u4E16\u754C\u300C{0}\u300D", confirmName)} description={tr("\u5220\u9664\u524D\u4F1A\u81EA\u52A8\u5907\u4EFD\u4E16\u754C\u76EE\u5F55\uFF0C\u5B8C\u6210\u540E\u8BE5\u4E16\u754C\u5C06\u4ECE\u623F\u95F4\u4E2D\u79FB\u9664\u3002\u8FD0\u884C\u4E2D\u7684\u4E16\u754C\u65E0\u6CD5\u5220\u9664\u3002")} impact={tr("\u8BE5\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500\uFF0C\u8BF7\u8F93\u5165\u4E16\u754C\u540D\u79F0\u4EE5\u786E\u8BA4\u3002")} okText={tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => {
            if (busyAction === null)
                setConfirmAction(null);
        }} onConfirm={handleConfirmDelete} onSuccess={() => {
            setConfirmAction(null);
            navigate('/worlds');
        }}/>
        </>);
}
