import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { CaretRightOutlined, PauseOutlined, ReloadOutlined, TeamOutlined, GlobalOutlined, } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import StatusPill from '../../shared/ui/StatusPill';
import StateView from '../../shared/ui/StateView';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { message } from '../../lib/feedback';
import { ROOM_ACTION_LABELS, type RoomAction } from '../../entities/room/schemas';
import { actionRisk, formatBytes, healthStatusTone, worldStatusTone, } from '../../entities/room/helpers';
import { useRoomActionMutation, useRoomOverviewQuery } from './hooks';
import { describeRoomError } from './errorUtils';
import { workspaceLinks } from '../../shared/workspace/links';
import styles from './RoomPage.module.css';
function formatTime(value: string | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return value;
    return date.toLocaleString();
}
export default function RuntimeTab() {
    const navigate = useNavigate();
    const overviewQuery = useRoomOverviewQuery();
    const actionMutation = useRoomActionMutation();
    const [pendingAction, setPendingAction] = useState<RoomAction | null>(null);
    const [actionFeedback, setActionFeedback] = useState<string | null>(null);
    const overview = overviewQuery.data;
    const errorInfo = overviewQuery.error
        ? describeRoomError(overviewQuery.error, tr("\u52A0\u8F7D\u623F\u95F4\u6982\u89C8\u5931\u8D25"))
        : null;
    if (overviewQuery.isLoading && !overview) {
        return <StateView status="loading" rows={6} title={tr("\u6B63\u5728\u52A0\u8F7D\u623F\u95F4\u6982\u89C8")}/>;
    }
    if (!overview && errorInfo) {
        return (<StateView status="error" title={tr("\u52A0\u8F7D\u623F\u95F4\u6982\u89C8\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void overviewQuery.refetch()} retryText={tr("\u91CD\u8BD5")}/>);
    }
    if (!overview) {
        return <StateView status="empty" title={tr("\u6682\u65E0\u623F\u95F4\u6982\u89C8\u6570\u636E")}/>;
    }
    const allRunning = overview.totalWorlds > 0 && overview.runningWorlds >= overview.totalWorlds;
    const noneRunning = overview.runningWorlds === 0;
    const noWorlds = overview.totalWorlds === 0;
    const stopConfirmText = overview.clusterName || 'STOP_ALL';
    const actionTitle: Record<RoomAction, string> = {
        start: tr("\u786E\u8BA4\u542F\u52A8\u5168\u90E8\u4E16\u754C\uFF1F"),
        stop: tr("\u786E\u8BA4\u505C\u6B62\u5168\u90E8\u4E16\u754C\uFF1F"),
        restart: tr("\u786E\u8BA4\u91CD\u542F\u5168\u90E8\u4E16\u754C\uFF1F"),
    };
    const actionImpact: Record<RoomAction, string> = {
        start: tr("\u5C06\u4F9D\u6B21\u542F\u52A8\u623F\u95F4\u5185\u6240\u6709\u5DF2\u914D\u7F6E\u7684\u4E16\u754C\uFF0C\u542F\u52A8\u671F\u95F4\u73A9\u5BB6\u53EF\u80FD\u65E0\u6CD5\u52A0\u5165\u3002"),
        stop: tr("\u6240\u6709\u5728\u7EBF\u73A9\u5BB6\u5C06\u88AB\u65AD\u5F00\u8FDE\u63A5\uFF0C\u672A\u4FDD\u5B58\u7684\u6E38\u620F\u8FDB\u5EA6\u53EF\u80FD\u4E22\u5931\u3002"),
        restart: tr("\u6240\u6709\u8FD0\u884C\u4E2D\u7684\u4E16\u754C\u5C06\u88AB\u505C\u6B62\u540E\u91CD\u65B0\u542F\u52A8\uFF0C\u5728\u7EBF\u73A9\u5BB6\u4F1A\u88AB\u65AD\u5F00\u8FDE\u63A5\u3002"),
    };
    const handleConfirm = async () => {
        if (!pendingAction)
            return;
        await actionMutation.mutateAsync(pendingAction);
    };
    const handleActionSuccess = () => {
        const action = pendingAction;
        setPendingAction(null);
        if (!action)
            return;
        const text = trTpl("{0}\u4EFB\u52A1\u5DF2\u63D0\u4EA4", ROOM_ACTION_LABELS[action]);
        setActionFeedback(text);
        message.success(text);
        void overviewQuery.refetch();
    };
    const disabledReason = (action: RoomAction): boolean => {
        if (actionMutation.isPending)
            return true;
        if (action === 'start')
            return noWorlds || allRunning;
        if (action === 'stop')
            return noneRunning;
        return noWorlds;
    };
    return (<div className={styles.stack}>
            <div className={styles.cardGrid}>
                <Card size="small" className={styles.statCard}>
                    <div className={styles.statLabel}>{tr("\u623F\u95F4\u540D\u79F0")}</div>
                    <div className={styles.statValue}>{overview.clusterName || tr("\u672A\u914D\u7F6E")}</div>
                    <div className={styles.statHint}>{tr("\u5F53\u524D\u7BA1\u7406\u96C6\u7FA4")}</div>
                </Card>
                <Card size="small" className={styles.statCard}>
                    <div className={styles.statLabel}>{tr("\u8FD0\u884C\u4E16\u754C")}</div>
                    <div className={styles.statValue}>
                        {overview.runningWorlds} / {overview.totalWorlds}
                    </div>
                    <div className={styles.statHint}>
                        {noWorlds ? tr("\u5C1A\u672A\u521B\u5EFA\u4E16\u754C") : allRunning ? tr("\u5168\u90E8\u8FD0\u884C\u4E2D") : noneRunning ? tr("\u5168\u90E8\u5DF2\u505C\u6B62") : tr("\u90E8\u5206\u8FD0\u884C\u4E2D")}
                    </div>
                </Card>
                <Card size="small" className={styles.statCard}>
                    <div className={styles.statLabel}>{tr("\u5B58\u6863\u5065\u5EB7")}</div>
                    <div className={styles.statValue}>
                        {overview.saveHealth ? (<StatusPill status={healthStatusTone(overview.saveHealth.status)}>
                                {overview.saveHealth.status}
                            </StatusPill>) : (<Typography.Text type="secondary">{tr("\u672A\u77E5")}</Typography.Text>)}
                    </div>
                    <div className={styles.statHint}>
                        {overview.saveHealth
            ? overview.saveHealth.issueCount > 0
                ? trTpl("{0} \u4E2A\u95EE\u9898", overview.saveHealth.issueCount) : tr("\u672A\u53D1\u73B0\u95EE\u9898")
            : tr("\u6682\u65E0\u5B58\u6863\u4F53\u68C0\u4FE1\u606F")}
                    </div>
                </Card>
                <Card size="small" className={styles.statCard}>
                    <div className={styles.statLabel}>LuaJIT</div>
                    <div className={styles.statValue}>
                        {overview.luaJit?.installed ? tr("\u5DF2\u5B89\u88C5") : tr("\u672A\u5B89\u88C5")}
                    </div>
                    <div className={styles.statHint}>
                        {overview.luaJit?.installed
            ? overview.luaJit.version || tr("\u7248\u672C\u672A\u77E5")
            : tr("\u53EF\u9009\u52A0\u901F\u7EC4\u4EF6")}
                    </div>
                </Card>
            </div>

            {overview.saveHealth && overview.saveHealth.issues && overview.saveHealth.issues.length > 0 ? (<Alert type="warning" showIcon title={tr("\u5B58\u6863\u5065\u5EB7\u63D0\u793A")} description={<ul className={styles.plainList}>
                            {overview.saveHealth.issues.map((issue, index) => (<li key={`${issue}-${index}`}>{issue}</li>))}
                        </ul>}/>) : null}

            <Card size="small" title={tr("\u542F\u52A8\u63A7\u5236")} className={styles.actionCard}>
                <Space wrap>
                    <Button type="primary" icon={<CaretRightOutlined />} disabled={disabledReason('start')} loading={actionMutation.isPending && pendingAction === 'start'} onClick={() => setPendingAction('start')}>{tr("\u542F\u52A8\u5168\u90E8")}</Button>
                    <Button danger icon={<PauseOutlined />} disabled={disabledReason('stop')} loading={actionMutation.isPending && pendingAction === 'stop'} onClick={() => setPendingAction('stop')}>{tr("\u505C\u6B62\u5168\u90E8")}</Button>
                    <Button icon={<ReloadOutlined />} disabled={disabledReason('restart')} loading={actionMutation.isPending && pendingAction === 'restart'} onClick={() => setPendingAction('restart')}>{tr("\u91CD\u542F\u5168\u90E8")}</Button>
                </Space>
                <div className={styles.actionMeta}>
                    <Typography.Text type="secondary">{tr("\u6700\u8FD1\u5237\u65B0\uFF1A")}{formatTime(overview.generatedAt)}
                    </Typography.Text>
                    {overviewQuery.isFetching ? (<Typography.Text type="secondary">{tr("\u6B63\u5728\u5237\u65B0\u2026")}</Typography.Text>) : null}
                </div>
                {actionFeedback ? (<Alert type="success" showIcon title={actionFeedback} closable onClose={() => setActionFeedback(null)}/>) : null}
            </Card>

            <Card size="small" title={tr("\u4E16\u754C\u5217\u8868")} extra={<Space wrap>
                        <Button size="small" icon={<GlobalOutlined />} onClick={() => navigate(workspaceLinks.worlds())}>{tr("\u4E16\u754C\u7BA1\u7406")}</Button>
                        <Button size="small" icon={<TeamOutlined />} onClick={() => navigate(workspaceLinks.players())}>{tr("\u73A9\u5BB6\u4E2D\u5FC3")}</Button>
                        <Button size="small" onClick={() => navigate(workspaceLinks.mods())}>{tr("\u6A21\u7EC4\u7BA1\u7406")}</Button>
                        <Button size="small" onClick={() => navigate(workspaceLinks.backups())}>{tr("\u5907\u4EFD\u7BA1\u7406")}</Button>
                    </Space>}>
                {overview.worlds.length === 0 ? (<StateView status="empty" compact title={tr("\u5C1A\u672A\u521B\u5EFA\u4E16\u754C")} description={tr("\u8BF7\u5148\u524D\u5F80\u4E16\u754C\u7BA1\u7406\u521B\u5EFA\u4E3B\u4E16\u754C\uFF08Master\uFF09\u540E\u518D\u542F\u52A8\u623F\u95F4\u3002")} action={<Button type="primary" onClick={() => navigate('/worlds')}>{tr("\u524D\u5F80\u4E16\u754C\u7BA1\u7406")}</Button>}/>) : (<div className={styles.worldList}>
                        {overview.worlds.map((world) => (<div key={world.uuid || world.name} className={styles.worldRow}>
                                <div className={styles.worldMain}>
                                    <div className={styles.worldTitle}>
                                        <Typography.Text strong>{world.name || world.uuid}</Typography.Text>
                                        {world.isMaster ? <Tag color="blue">{tr("\u4E3B\u4E16\u754C")}</Tag> : <Tag>{tr("\u6D1E\u7A74/\u4ECE\u5C5E")}</Tag>}
                                        <StatusPill status={worldStatusTone(world)}>
                                            {world.status || (world.running ? tr("\u8FD0\u884C\u4E2D") : tr("\u5DF2\u505C\u6B62"))}
                                        </StatusPill>
                                    </div>
                                    <div className={styles.worldMeta}>
                                        <span>UUID：{world.uuid}</span>
                                        <span>{tr("\u7AEF\u53E3\uFF1A")}{world.port || '—'}</span>
                                        <span>{tr("\u5728\u7EBF\u73A9\u5BB6\uFF1A")}{world.playersOnline ?? '—'}</span>
                                        {typeof world.cpuPercent === 'number' ? (<span>CPU：{world.cpuPercent.toFixed(1)}%</span>) : null}
                                        {typeof world.rssBytes === 'number' ? (<span>{tr("\u5185\u5B58\uFF1A")}{formatBytes(world.rssBytes)}</span>) : null}
                                    </div>
                                </div>
                                <div className={styles.worldActions}>
                                    <Button size="small" onClick={() => navigate(workspaceLinks.world(world.uuid))}>{tr("\u67E5\u770B\u4E16\u754C")}</Button>
                                    <Button size="small" onClick={() => navigate(workspaceLinks.players(world.uuid))}>{tr("\u5728\u7EBF\u73A9\u5BB6")}</Button>
                                    <Button size="small" onClick={() => navigate(workspaceLinks.mods(world.uuid))}>{tr("\u6A21\u7EC4")}</Button>
                                    <Button size="small" onClick={() => navigate(workspaceLinks.world(world.uuid, 'console'))}>{tr("\u63A7\u5236\u53F0")}</Button>
                                </div>
                            </div>))}
                    </div>)}
            </Card>

            {overviewQuery.error && overview ? (<Alert type="error" showIcon title={tr("\u5237\u65B0\u623F\u95F4\u6982\u89C8\u5931\u8D25")} description={describeRoomError(overviewQuery.error).message} action={<Button size="small" onClick={() => void overviewQuery.refetch()}>{tr("\u91CD\u8BD5")}</Button>}/>) : null}

            <ConfirmAction open={pendingAction !== null} risk={pendingAction ? actionRisk(pendingAction) : 'medium'} title={pendingAction ? actionTitle[pendingAction] : ''} description={pendingAction
            ? trTpl("\u623F\u95F4\uFF1A{0}\uFF0C\u4E16\u754C\u6570\u91CF\uFF1A{1}\u3002", overview.clusterName || tr("\u672A\u547D\u540D"), overview.totalWorlds) : undefined} impact={pendingAction ? actionImpact[pendingAction] : undefined} confirmText={pendingAction === 'stop' ? stopConfirmText : undefined} okText={pendingAction ? ROOM_ACTION_LABELS[pendingAction] : undefined} onCancel={() => {
            if (!actionMutation.isPending)
                setPendingAction(null);
        }} onConfirm={handleConfirm} onSuccess={handleActionSuccess}/>
        </div>);
}
