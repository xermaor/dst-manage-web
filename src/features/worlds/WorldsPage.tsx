import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Segmented, Space, Tag, Typography, type TableColumnsType, } from 'antd';
import { DeleteOutlined, PauseCircleOutlined, PlusOutlined, PlayCircleOutlined, ReloadOutlined, SyncOutlined, } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import DataTable from '../../shared/ui/DataTable';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { message } from '../../lib/feedback';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { worldStatusTone } from '../../entities/world/helpers';
import { deleteWorld, fetchWorlds, submitWorldAction, worldKeys, type WorldAction, } from '../../entities/world/queries';
import type { World } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import { WorldTypeTag, statusLabel } from './WorldOverviewTab';
import WorldCreateModal from './WorldCreateModal';
import { useWorldJobInvalidation } from './useWorldJobInvalidation';
import styles from './worlds.module.css';
const ACTION_LABELS: Record<WorldAction | 'create' | 'delete', string> = {
    start: tr("\u542F\u52A8"),
    stop: tr("\u505C\u6B62"),
    restart: tr("\u91CD\u542F"),
    clean: tr("\u6E05\u7406\u5B58\u6863"),
    create: tr("\u521B\u5EFA"),
    delete: tr("\u5220\u9664"),
};
interface Notice {
    label: string;
    jobId: number;
    name?: string;
}
interface BusyState {
    uuid: string;
    action: WorldAction | 'delete';
}
export default function WorldsPage() {
    const queryClient = useQueryClient();
    const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
    const [createOpen, setCreateOpen] = useState(false);
    const [restartTarget, setRestartTarget] = useState<World | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<World | null>(null);
    const [busy, setBusy] = useState<BusyState | null>(null);
    const [notice, setNotice] = useState<Notice | null>(null);
    useWorldJobInvalidation();
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        refetchInterval: 5000,
        refetchOnWindowFocus: true,
        staleTime: 2000,
    });
    const worlds = worldsQuery.data ?? [];
    const invalidateWorldData = () => {
        void queryClient.invalidateQueries({ queryKey: worldKeys.all });
        void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
    };
    const runWorldAction = async (world: World, action: WorldAction) => {
        setBusy({ uuid: world.uuid, action });
        try {
            const response = await submitWorldAction(world.uuid, action);
            const label = ACTION_LABELS[action];
            message.success(trTpl("\u5DF2\u63D0\u4EA4{0}\u4EFB\u52A1{1}", label, response.jobId ? ` #${response.jobId}` : ''));
            setNotice({ label, jobId: response.jobId, name: world.name });
            invalidateWorldData();
            return response;
        }
        finally {
            setBusy(null);
        }
    };
    const handleDirectAction = async (world: World, action: 'start' | 'stop') => {
        try {
            await runWorldAction(world, action);
        }
        catch (error) {
            message.error(errorText(error, trTpl("{0}\u4E16\u754C\u5931\u8D25", ACTION_LABELS[action])));
        }
    };
    const handleConfirmRestart = async () => {
        if (!restartTarget)
            return;
        try {
            await runWorldAction(restartTarget, 'restart');
        }
        catch (error) {
            message.error(errorText(error, tr("\u91CD\u542F\u4E16\u754C\u5931\u8D25")));
            throw error;
        }
    };
    const handleConfirmDelete = async () => {
        if (!deleteTarget)
            return;
        const target = deleteTarget;
        setBusy({ uuid: target.uuid, action: 'delete' });
        try {
            const response = await deleteWorld(target.uuid, target.name || target.uuid);
            message.success(tr("\u5DF2\u63D0\u4EA4\u5220\u9664\u4EFB\u52A1"));
            setNotice({ label: ACTION_LABELS.delete, jobId: response.jobId, name: target.name });
            invalidateWorldData();
        }
        catch (error) {
            message.error(errorText(error, tr("\u5220\u9664\u4E16\u754C\u5931\u8D25")));
            throw error;
        }
        finally {
            setBusy(null);
        }
    };
    const actionsDisabled = busy !== null;
    const busyFor = (world: World, action: WorldAction | 'delete') => busy !== null && busy.uuid === world.uuid && busy.action === action;
    const renderActions = (world: World) => (<Space size={6} wrap>
            <Button size="small" type="primary" icon={<PlayCircleOutlined />} disabled={world.running || actionsDisabled} loading={busyFor(world, 'start')} onClick={() => void handleDirectAction(world, 'start')}>{tr("\u542F\u52A8")}</Button>
            <Button size="small" icon={<PauseCircleOutlined />} disabled={!world.running || actionsDisabled} loading={busyFor(world, 'stop')} onClick={() => void handleDirectAction(world, 'stop')}>{tr("\u505C\u6B62")}</Button>
            <Button size="small" icon={<SyncOutlined />} disabled={actionsDisabled} loading={busyFor(world, 'restart')} onClick={() => setRestartTarget(world)}>{tr("\u91CD\u542F")}</Button>
            <Button size="small" danger icon={<DeleteOutlined />} disabled={actionsDisabled} loading={busyFor(world, 'delete')} onClick={() => setDeleteTarget(world)}>{tr("\u5220\u9664")}</Button>
        </Space>);
    const renderCard = (world: World) => (<Card key={world.uuid} className={styles.worldCard} size="small">
            <div className={styles.cardHeader}>
                <div className={styles.cardTitle}>
                    <h3 className={styles.cardName}>
                        <Link to={`/worlds/${encodeURIComponent(world.uuid)}`}>{world.name || world.uuid}</Link>
                    </h3>
                    <span className={styles.cardUuid}>{world.uuid}</span>
                </div>
                <WorldTypeTag world={world}/>
            </div>
            <div className={styles.cardMeta}>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u72B6\u6001")}</span>
                    <span className={styles.metaValue}>
                        <StatusPill status={worldStatusTone(world)}>{statusLabel(world)}</StatusPill>
                    </span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u7AEF\u53E3")}</span>
                    <span className={styles.metaValue}>{world.port || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u5728\u7EBF\u73A9\u5BB6")}</span>
                    <span className={styles.metaValue}>{world.playersOnline}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u5DF2\u542F\u7528\u6A21\u7EC4")}</span>
                    <span className={styles.metaValue}>{world.modsEnabled}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u8FD0\u884C\u6A21\u5F0F")}</span>
                    <span className={styles.metaValue}>{world.runtimeMode || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u6587\u4EF6")}</span>
                    <span className={styles.metaValue}>
                        {world.exists ? tr("\u5DF2\u5C31\u7EEA") : <Tag color="red">{tr("\u7F3A\u5931")}</Tag>}
                    </span>
                </div>
            </div>
            <div className={styles.cardActions}>{renderActions(world)}</div>
        </Card>);
    const columns: TableColumnsType<World> = [
        {
            title: tr("\u540D\u79F0"),
            key: 'name',
            render: (_value, world) => (<div className={styles.nameCell}>
                    <Link className={styles.nameLink} to={`/worlds/${encodeURIComponent(world.uuid)}`}>
                        {world.name || world.uuid}
                    </Link>
                    <span className={styles.cellMuted}>{world.uuid}</span>
                </div>),
        },
        {
            title: tr("\u7C7B\u578B"),
            key: 'type',
            width: 100,
            render: (_value, world) => <WorldTypeTag world={world}/>,
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'status',
            width: 120,
            render: (_value, world) => (<StatusPill status={worldStatusTone(world)}>{statusLabel(world)}</StatusPill>),
        },
        {
            title: tr("\u7AEF\u53E3"),
            dataIndex: 'port',
            key: 'port',
            width: 90,
            render: (port: number) => port || '—',
        },
        {
            title: tr("\u5728\u7EBF\u73A9\u5BB6"),
            dataIndex: 'playersOnline',
            key: 'playersOnline',
            width: 100,
        },
        {
            title: tr("\u6A21\u7EC4"),
            dataIndex: 'modsEnabled',
            key: 'modsEnabled',
            width: 80,
        },
        {
            title: tr("\u8FD0\u884C\u6A21\u5F0F"),
            dataIndex: 'runtimeMode',
            key: 'runtimeMode',
            width: 110,
            render: (mode: string) => mode || '—',
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 300,
            render: (_value, world) => renderActions(world),
        },
    ];
    const headerActions = (<Space wrap>
            <Button icon={<ReloadOutlined />} onClick={() => void worldsQuery.refetch()} loading={worldsQuery.isFetching && !worldsQuery.isLoading}>{tr("\u5237\u65B0")}</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>{tr("\u521B\u5EFA\u4E16\u754C")}</Button>
        </Space>);
    return (<>
            <PageHeader title={tr("\u4E16\u754C\u7BA1\u7406")} description={tr("\u67E5\u770B\u5E76\u7BA1\u7406\u4E16\u754C\u8FD0\u884C\u72B6\u6001\u3001\u914D\u7F6E\u3001\u65E5\u5FD7\u4E0E\u63A7\u5236\u53F0\u3002")} actions={headerActions}/>

            {notice ? (<Alert className={styles.notice} type="info" showIcon closable onClose={() => setNotice(null)} title={trTpl("\u5DF2\u63D0\u4EA4{0}\u4EFB\u52A1{1}{2}", notice.label, notice.jobId ? ` #${notice.jobId}` : '', notice.name ? `（${notice.name}）` : '')} description={<Space size={8} wrap>
                            <span>{tr("\u4EFB\u52A1\u5728\u540E\u53F0\u6267\u884C\uFF0C\u4E16\u754C\u5217\u8868\u4F1A\u81EA\u52A8\u5237\u65B0\u3002")}</span>
                            <Link to="/system/jobs">{tr("\u524D\u5F80\u4EFB\u52A1\u4E2D\u5FC3")}</Link>
                        </Space>}/>) : null}

            {worldsQuery.isError && worlds.length > 0 ? (<Alert className={styles.notice} type="warning" showIcon title={tr("\u5237\u65B0\u4E16\u754C\u5217\u8868\u5931\u8D25")} description={errorText(worldsQuery.error, tr("\u5237\u65B0\u4E16\u754C\u5217\u8868\u5931\u8D25"))}/>) : null}

            {worldsQuery.isLoading ? (<StateView status="loading" rows={6}/>) : worldsQuery.isError && worlds.length === 0 ? (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u5217\u8868\u5931\u8D25")} description={errorText(worldsQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u5217\u8868\u5931\u8D25"))} requestId={errorRequestId(worldsQuery.error)} onRetry={() => void worldsQuery.refetch()}/>) : worlds.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u4E16\u754C")} description={tr("\u521B\u5EFA\u7B2C\u4E00\u4E2A\u4E16\u754C\u540E\uFF0C\u5373\u53EF\u5728\u8FD9\u91CC\u542F\u52A8\u3001\u914D\u7F6E\u548C\u67E5\u770B\u65E5\u5FD7\u3002")} action={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>{tr("\u521B\u5EFA\u4E16\u754C")}</Button>}/>) : (<>
                    <div className={styles.toolbar}>
                        <Typography.Text type="secondary">{tr("\u5171")}{worlds.length}{tr("\u4E2A\u4E16\u754C")}</Typography.Text>
                        <Segmented className={styles.segmented} value={viewMode} onChange={(value) => setViewMode(value as 'table' | 'cards')} options={[
                { label: tr("\u8868\u683C"), value: 'table' },
                { label: tr("\u5361\u7247"), value: 'cards' },
            ]}/>
                    </div>

                    {viewMode === 'cards' ? (<div className={styles.cardsGrid}>{worlds.map(renderCard)}</div>) : (<DataTable<World> rowKey="uuid" columns={columns} dataSource={worlds} pagination={false} loading={worldsQuery.isFetching && !worldsQuery.isLoading} emptyTitle={tr("\u6682\u65E0\u4E16\u754C")} emptyDescription={tr("\u521B\u5EFA\u7B2C\u4E00\u4E2A\u4E16\u754C\u540E\uFF0C\u5373\u53EF\u5728\u8FD9\u91CC\u542F\u52A8\u3001\u914D\u7F6E\u548C\u67E5\u770B\u65E5\u5FD7\u3002")} emptyAction={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>{tr("\u521B\u5EFA\u4E16\u754C")}</Button>} renderMobileCard={renderCard}/>)}
                </>)}

            <WorldCreateModal open={createOpen} onCancel={() => setCreateOpen(false)} onCreated={(jobId, name) => {
            setCreateOpen(false);
            setNotice({ label: ACTION_LABELS.create, jobId, name });
            invalidateWorldData();
        }}/>

            <ConfirmAction open={restartTarget !== null} risk="medium" title={trTpl("\u91CD\u542F\u4E16\u754C\u300C{0}\u300D", restartTarget?.name || restartTarget?.uuid || '')} description={tr("\u91CD\u542F\u4F1A\u5148\u505C\u6B62\u8BE5\u4E16\u754C\u518D\u91CD\u65B0\u542F\u52A8\uFF0C\u671F\u95F4\u5728\u7EBF\u73A9\u5BB6\u5C06\u65AD\u5F00\u8FDE\u63A5\u3002")} okText={tr("\u786E\u8BA4\u91CD\u542F")} onCancel={() => {
            if (!actionsDisabled)
                setRestartTarget(null);
        }} onConfirm={handleConfirmRestart} onSuccess={() => setRestartTarget(null)}/>

            <ConfirmAction open={deleteTarget !== null} risk="high" confirmText={deleteTarget ? deleteTarget.name || deleteTarget.uuid : ''} title={trTpl("\u5220\u9664\u4E16\u754C\u300C{0}\u300D", deleteTarget?.name || deleteTarget?.uuid || '')} description={tr("\u5220\u9664\u524D\u4F1A\u81EA\u52A8\u5907\u4EFD\u4E16\u754C\u76EE\u5F55\uFF0C\u4F46\u4E16\u754C\u914D\u7F6E\u4E0E\u5B58\u6863\u5C06\u4ECE\u5F53\u524D\u623F\u95F4\u79FB\u9664\uFF1B\u8FD0\u884C\u4E2D\u7684\u4E16\u754C\u65E0\u6CD5\u5220\u9664\u3002")} impact={tr("\u8BE5\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500\uFF0C\u8BF7\u8F93\u5165\u4E16\u754C\u540D\u79F0\u4EE5\u786E\u8BA4\u3002")} okText={tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => {
            if (!actionsDisabled)
                setDeleteTarget(null);
        }} onConfirm={handleConfirmDelete} onSuccess={() => setDeleteTarget(null)}/>
        </>);
}
