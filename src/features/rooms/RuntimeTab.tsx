import { lazy, Suspense, useState } from 'react';
import { Alert, Button, Modal, Space, Tooltip } from 'antd';
import {
    CaretRightOutlined, HeartOutlined, HomeOutlined, LinkOutlined, PauseOutlined,
    ReloadOutlined, SafetyOutlined, SearchOutlined, SettingOutlined, SyncOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { actionRisk, healthStatusTone } from '../../entities/room/helpers';
import { ROOM_ACTION_LABELS, type RoomAction, type RoomConfig } from '../../entities/room/schemas';
import { message } from '../../lib/feedback';
import { tr, trTpl } from '../../shared/i18n/tr';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { workspaceLinks as links } from '../../shared/workspace/links';
import { describeRoomError } from './errorUtils';
import { useRoomActionMutation } from './hooks';
import styles from './RoomPage.module.css';

const ConfirmAction = lazy(() => import('../../shared/ui/ConfirmAction'));

export default function RuntimeTab({ config }: { config?: RoomConfig }) {
    const { overview, overviewError, clusterName, refresh, runningWorlds, totalWorlds } = useWorkspace();
    const mutation = useRoomActionMutation();
    const [pending, setPending] = useState<RoomAction | null>(null);
    const [feedback, setFeedback] = useState('');
    const [showIssues, setShowIssues] = useState(false);
    if (!overview && !overviewError) return <StateView status="loading" rows={3} title={tr('正在加载房间概览')} />;
    const name = config?.clusterName || clusterName || tr('未命名房间');
    const health = overview?.saveHealth;
    const issues = health?.issues;
    const healthLabel = health && <>{tr('存档健康')}
        <StatusPill status={healthStatusTone(health.status)}>{health.issueCount ? trTpl('{0} 个问题', health.issueCount) : health.status}</StatusPill>
    </>;
    const allRunning = totalWorlds > 0 && totalWorlds === runningWorlds;
    const actionTitles = {
        start: tr('确认启动全部世界？'), stop: tr('确认停止全部世界？'), restart: tr('确认重启全部世界？'),
    };
    const impacts = {
        start: tr('将依次启动房间内所有已配置的世界，启动期间玩家可能无法加入。'),
        stop: tr('所有在线玩家将被断开连接，未保存的游戏进度可能丢失。'),
        restart: tr('所有运行中的世界将被停止后重新启动，在线玩家会被断开连接。'),
    };
    const lastRefresh = overview?.generatedAt && new Date(overview.generatedAt).toLocaleTimeString();
    return <>
        <section className={styles.room} aria-label={tr('房间工作台')}>
            <div className={styles.banner}>
                <div className={styles.identity}>
                    <span className={styles.roomIcon}><HomeOutlined /></span>
                    <div className={styles.roomInfo}>
                        <h1>{name}</h1>
                        <div className={styles.summary}>
                            <span>{trTpl('运行 {0}/{1} 个世界', runningWorlds, totalWorlds)}</span>
                            {config && <span>{tr('在线玩家')} {overview?.worlds.reduce((n, world) => n + (world.playersOnline ?? 0), 0) ?? '—'} / {config.maxPlayers}</span>}
                            {config?.gameMode && <span>{config.gameMode}</span>}
                        </div>
                    </div>
                </div>
                <Space wrap size={8}>
                    <Button type="primary" icon={<CaretRightOutlined />} disabled={!overview || !totalWorlds || allRunning} onClick={() => setPending('start')}>{tr('启动全部')}</Button>
                    <Button icon={<SyncOutlined />} disabled={!overview || !totalWorlds} onClick={() => setPending('restart')}>{tr('重启全部')}</Button>
                    <Button danger icon={<PauseOutlined />} disabled={!overview || !runningWorlds} onClick={() => setPending('stop')}>{tr('停止全部')}</Button>
                </Space>
            </div>
            <div className={styles.roomTools}>
                <Link to={links.room('config')}><SettingOutlined />{tr('房间配置')}</Link>
                <Link to={links.roomAccess()}><SafetyOutlined />{tr('访问名单')}</Link>
                <Link to={links.room('join')}><LinkOutlined />{tr('加入信息')}</Link>
                <Link to={links.lobby()}><SearchOutlined />{tr('大厅查询')}</Link>
                <Link to={links.room('health')}><HeartOutlined />{tr('房间健康')}</Link>
                <div className={styles.refresh}>
                    {issues?.length ? <button type="button" className={styles.healthTrigger} onClick={() => setShowIssues(true)}>
                        {healthLabel}
                    </button> : health && <Link to="/backups?tab=health">{healthLabel}</Link>}
                    <Tooltip title={lastRefresh ? `${tr('最近刷新：')}${lastRefresh}` : tr('刷新')}>
                        <Button type="text" icon={<ReloadOutlined />} aria-label={tr('刷新')} onClick={refresh} />
                    </Tooltip>
                </div>
            </div>
        </section>
        {overviewError && <Alert type="error" showIcon title={tr('加载房间概览失败')}
            description={describeRoomError(overviewError).message} action={<Button onClick={refresh}>{tr('重试')}</Button>} />}
        {showIssues && health && <Modal open title={`${name} · ${tr('存档健康提示')}`} onCancel={() => setShowIssues(false)}
            footer={<Link to="/backups?tab=health">{tr('前往备份中心')}</Link>}>
            {issues?.length ? <ul className={styles.plainList}>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
                : <StatusPill status={healthStatusTone(health.status)}>{health.status}</StatusPill>}
        </Modal>}
        {feedback && <Alert type="success" closable showIcon onClose={() => setFeedback('')} title={feedback}
            action={<Link to={links.jobs()}>{tr('任务历史')}</Link>} />}
        {pending && <Suspense fallback={null}><ConfirmAction open risk={actionRisk(pending)} title={actionTitles[pending]}
            description={trTpl('房间：{0}，世界数量：{1}。', name, totalWorlds)} impact={impacts[pending]}
            confirmText={pending === 'stop' ? name : undefined} okText={ROOM_ACTION_LABELS[pending]}
            onCancel={() => { if (!mutation.isPending) setPending(null); }} onConfirm={() => mutation.mutateAsync(pending)}
            onSuccess={() => {
                const text = trTpl('{0}任务已提交', ROOM_ACTION_LABELS[pending]);
                setFeedback(text);
                message.success(text);
                setPending(null);
            }} /></Suspense>}
    </>;
}
