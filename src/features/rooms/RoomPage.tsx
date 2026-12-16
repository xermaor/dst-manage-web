import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Tag } from 'antd';
import {
    AppstoreOutlined, CodeOutlined, DatabaseOutlined, FileTextOutlined, GlobalOutlined,
    PlusOutlined, RightOutlined, SettingOutlined, TeamOutlined,
} from '@ant-design/icons';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { formatBytes, worldStatusTone } from '../../entities/room/helpers';
import type { World } from '../../entities/world/schemas';
import { tr, trTpl } from '../../shared/i18n/tr';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { workspaceLinks as links } from '../../shared/workspace/links';
import WorldControls from '../worlds/WorldControls';
import RuntimeTab from './RuntimeTab';
import InitGuide from './InitGuide';
import { useRoomConfigQuery } from './hooks';
import styles from './RoomPage.module.css';

const WorldCreateModal = lazy(() => import('../worlds/WorldCreateModal'));

function WorldWorkspace({ world }: { world: World }) {
    const { overview } = useWorkspace();
    const { uuid } = world;
    const stats = overview?.worlds.find((item) => item.uuid === uuid);
    const steps = [
        {
            title: tr('配置与模组'), icon: <SettingOutlined />,
            actions: [
                [tr('世界配置'), links.world(uuid, 'config')],
                [tr('模组配置'), links.modSelector(uuid)],
                [tr('模组库'), links.mods(uuid)],
                [tr('LuaJIT 启动器'), links.luajit(uuid)],
            ],
        },
        {
            title: tr('运行与排查'), icon: <CodeOutlined />,
            actions: [
                [tr('控制台'), links.world(uuid, 'console')],
                [tr('日志'), links.world(uuid, 'logs')],
                [tr('自定义命令'), links.customCommands()],
                [tr('监控中心'), links.monitor()],
            ],
        },
        {
            title: tr('玩家管理'), icon: <TeamOutlined />,
            actions: [
                [tr('在线玩家'), links.players(uuid)],
                [tr('背包快照'), links.inventory(uuid)],
                [tr('物品助手'), links.tooManyItems(uuid)],
                [tr('玩家日志'), links.playerLogs()],
            ],
        },
        {
            title: tr('地图与存档'), icon: <DatabaseOutlined />,
            actions: [
                [tr('世界地图'), links.world(uuid, 'map')],
                [tr('存档概览'), links.world(uuid, 'backups')],
                [tr('房间备份'), links.backups()],
            ],
        },
    ];
    return <section className={styles.workspace} aria-label={tr('世界工作台')}>
        <div className={styles.heading}>
            <div className={styles.identity}>
                <h2>{world.name || uuid}</h2>
                <StatusPill status={worldStatusTone(world)} />
                {!world.exists && <Tag color="error">{tr('文件缺失')}</Tag>}
                <Link to={links.world(uuid)} className={styles.details}>{tr('详情')} <RightOutlined /></Link>
            </div>
            <WorldControls world={world} />
        </div>
        <dl className={styles.metrics}>
            <div><dt>{tr('端口')}</dt><dd>{world.port || '—'}</dd></div>
            <div><dt>{tr('在线玩家')}</dt><dd>{stats?.playersOnline ?? world.playersOnline}</dd></div>
            <div><dt>{tr('已启用模组')}</dt><dd>{world.modsEnabled}</dd></div>
            <div><dt>{tr('运行模式')}</dt><dd>{world.actualMode || world.runtimeMode || '—'}</dd></div>
            <div><dt>CPU</dt><dd>{stats?.cpuPercent != null ? `${stats.cpuPercent.toFixed(1)}%` : '—'}</dd></div>
            <div><dt>{tr('内存')}</dt><dd>{stats?.rssBytes != null ? formatBytes(stats.rssBytes) : '—'}</dd></div>
        </dl>
        {steps.map(({ title, icon, actions }) => (
            <section className={styles.step} key={title}>
                <h3>{icon}{title}</h3>
                <div className={styles.actions}>
                    {actions.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}
                </div>
            </section>
        ))}
    </section>;
}

export function RoomPage() {
    const navigate = useNavigate();
    const { overview, worlds, currentWorld, loading, invalidWorld, worldsError, refresh } = useWorkspace();
    const configQuery = useRoomConfigQuery(false);
    const [createOpen, setCreateOpen] = useState(false);
    const [job, setJob] = useState<{ id: number; name: string } | null>(null);
    const showGuide = overview && ((!loading && !worldsError && !worlds.length) || configQuery.isError);
    return <div className={styles.page}>
        <RuntimeTab config={configQuery.data?.config} />
        {job && <Alert type="info" showIcon closable onClose={() => setJob(null)}
            title={trTpl('已提交{0}任务{1}{2}', tr('创建'), job.id ? ` #${job.id}` : '', `（${job.name}）`)}
            action={<Link to={links.jobs()}>{tr('任务历史')}</Link>} />}
        {worldsError && worlds.length > 0 && <Alert type="error" showIcon title={tr('加载世界列表失败')} description={worldsError.message}
            action={<Button onClick={refresh}>{tr('重试')}</Button>} />}
        <div className={styles.masterDetail}>
            <section className={styles.worlds} aria-label={tr('世界列表')}>
                <div className={styles.heading}>
                    <h2>{tr('世界列表')} <span className={styles.count}>{worlds.length}</span></h2>
                    <Button type="text" icon={<PlusOutlined />} disabled={loading || !!worldsError} onClick={() => setCreateOpen(true)}>{tr('创建世界')}</Button>
                </div>
                <div className={styles.worldList}>
                    {worlds.map((world) => <button type="button" key={world.uuid} className={styles.world}
                        aria-pressed={currentWorld?.uuid === world.uuid}
                        onClick={() => navigate(links.room('runtime', world.uuid), { replace: true })}>
                        <GlobalOutlined className={styles.globe} />
                        <span className={styles.worldInfo}>
                            <strong>{world.name || world.uuid}</strong>
                            <span>{world.isMaster ? tr('主世界') : tr('附属世界')} · {world.port || '—'}</span>
                        </span>
                        <span className="status-dot" data-status={worldStatusTone(world)} title={world.running ? tr('运行中') : tr('已停止')} />
                    </button>)}
                </div>
                <div className={styles.listFooter}>
                    <Link to={links.worlds()}><AppstoreOutlined />{tr('世界管理')}</Link>
                    <Link to={links.preinstall()}><FileTextOutlined />{tr('世界模板')}</Link>
                </div>
            </section>
            {currentWorld ? <WorldWorkspace key={currentWorld.uuid} world={currentWorld} /> : (
                <div className={styles.emptyWorld}>
                    {loading ? <StateView status="loading" rows={5} /> : worldsError ? (
                        <StateView status="error" title={tr('加载世界列表失败')} description={worldsError.message} onRetry={refresh} />
                    ) : invalidWorld ? (
                        <StateView status="empty" title={tr('未找到世界')} description={trTpl('找不到 UUID 为 {0} 的世界。', invalidWorld)}
                            action={<Link to={links.room()}>{tr('返回房间')}</Link>} />
                    ) : <StateView status="empty" title={tr('尚未创建世界')} description={tr('至少创建一个主世界后才能启动房间。')}
                        action={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>{tr('创建世界')}</Button>} />}
                </div>
            )}
        </div>
        {showGuide && <InitGuide overview={overview} configReady={!!configQuery.data && !configQuery.isError}
            configLoading={configQuery.isLoading} onOpenConfig={() => navigate(links.room('config'))} />}
        {createOpen && <Suspense fallback={null}>
            <WorldCreateModal open onCancel={() => setCreateOpen(false)} onCreated={(id, name) => {
                setJob({ id, name });
                setCreateOpen(false);
                refresh();
            }} />
        </Suspense>}
    </div>;
}

export default RoomPage;
