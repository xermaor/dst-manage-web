import { tr } from "../shared/i18n/tr.ts";
import type { ReactNode } from 'react';
import { Button, Dropdown, Select, Space, Tag, Tooltip, Typography } from 'antd';
import {
    AppstoreOutlined,
    CodeOutlined,
    DatabaseOutlined,
    DownOutlined,
    FolderOutlined,
    GlobalOutlined,
    HomeOutlined,
    LineChartOutlined,
    PlayCircleOutlined,
    ScheduleOutlined,
    SettingOutlined,
    TeamOutlined,
    ThunderboltOutlined,
    ToolOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../app/providers/WorkspaceProvider';
import { workspaceLinks } from '../shared/workspace/links';
import styles from './WorkspaceBar.module.css';

function pathActive(pathname: string, target: string): boolean {
    const [path] = target.split('?');
    if (path === '/')
        return pathname === path;
    return pathname === path || pathname.startsWith(`${path}/`);
}

export default function WorkspaceBar() {
    const navigate = useNavigate();
    const location = useLocation();
    const { clusterName, worlds, loading, currentWorld, selectWorld, totalWorlds, runningWorlds } = useWorkspace();
    const world = currentWorld;
    const go = (target: string) => {
        if (target)
            navigate(target);
    };
    const moreItems = [
        {
            key: 'room',
            label: tr("房间工作台"),
            children: [
                { key: 'room-config', icon: <SettingOutlined />, label: tr("房间配置"), onClick: () => go(workspaceLinks.room('config')) },
                { key: 'room-access', icon: <TeamOutlined />, label: tr("访问名单"), onClick: () => go(workspaceLinks.roomAccess()) },
                { key: 'room-health', icon: <LineChartOutlined />, label: tr("房间健康"), onClick: () => go(workspaceLinks.room('health')) },
                { key: 'room-join', icon: <GlobalOutlined />, label: tr("加入信息"), onClick: () => go(workspaceLinks.room('join')) },
            ],
        },
        {
            key: 'world',
            label: tr("世界工作台"),
            children: [
                { key: 'world-console', icon: <CodeOutlined />, label: tr("控制台"), disabled: !world, onClick: () => world && go(workspaceLinks.world(world.uuid, 'console')) },
                { key: 'world-logs', icon: <ScheduleOutlined />, label: tr("日志"), disabled: !world, onClick: () => world && go(workspaceLinks.world(world.uuid, 'logs')) },
                { key: 'world-map', icon: <GlobalOutlined />, label: tr("地图"), disabled: !world, onClick: () => world && go(workspaceLinks.world(world.uuid, 'map')) },
                { key: 'world-backups', icon: <FolderOutlined />, label: tr("备份"), disabled: !world, onClick: () => world && go(workspaceLinks.world(world.uuid, 'backups')) },
                { key: 'mod-selector', icon: <AppstoreOutlined />, label: tr("模组选择器"), disabled: !world, onClick: () => world && go(workspaceLinks.modSelector(world.uuid)) },
            ],
        },
        {
            key: 'players',
            label: tr("玩家工作台"),
            children: [
                { key: 'player-logs', icon: <ScheduleOutlined />, label: tr("玩家日志"), onClick: () => go(workspaceLinks.playerLogs()) },
                { key: 'inventory', icon: <DatabaseOutlined />, label: tr("背包快照"), disabled: !world, onClick: () => world && go(workspaceLinks.inventory(world.uuid)) },
                { key: 'monitor-players', icon: <TeamOutlined />, label: tr("实时玩家"), onClick: () => go(workspaceLinks.monitorPlayers()) },
                { key: 'tool-items', icon: <ToolOutlined />, label: tr("物品助手"), disabled: !world, onClick: () => world && go(workspaceLinks.tooManyItems(world.uuid)) },
            ],
        },
        {
            key: 'operations',
            label: tr("运维"),
            children: [
                { key: 'luajit', icon: <ThunderboltOutlined />, label: tr("LuaJIT 启动器"), disabled: !world, onClick: () => world && go(workspaceLinks.luajit(world.uuid)) },
                { key: 'preinstall', icon: <ToolOutlined />, label: tr("世界模板"), onClick: () => go(workspaceLinks.preinstall()) },
                { key: 'jobs', icon: <ScheduleOutlined />, label: tr("任务历史"), onClick: () => go(workspaceLinks.jobs()) },
                { key: 'diagnostics', icon: <SettingOutlined />, label: tr("系统诊断"), onClick: () => go(workspaceLinks.diagnostics()) },
            ],
        },
    ];
    const quickLinks: Array<{
        key: string;
        label: string;
        icon: ReactNode;
        target: string;
        disabled?: boolean;
    }> = [
        { key: 'room', label: tr("房间"), icon: <HomeOutlined />, target: workspaceLinks.room() },
        { key: 'world', label: tr("世界"), icon: <GlobalOutlined />, target: world ? workspaceLinks.world(world.uuid) : workspaceLinks.worlds(), disabled: !world },
        { key: 'players', label: tr("玩家"), icon: <TeamOutlined />, target: workspaceLinks.players(world?.uuid) },
        { key: 'mods', label: tr("模组"), icon: <AppstoreOutlined />, target: workspaceLinks.mods(world?.uuid), disabled: !world },
        { key: 'monitor', label: tr("监控"), icon: <LineChartOutlined />, target: workspaceLinks.monitor() },
        { key: 'backups', label: tr("存档"), icon: <FolderOutlined />, target: world ? workspaceLinks.world(world.uuid, 'backups') : workspaceLinks.backups(), disabled: !world },
    ];
    return (<nav className={styles.bar} aria-label={tr("工作台上下文")}>
            <div className={styles.context}>
                <Tooltip title={tr("进入房间管理")}>
                    <button type="button" className={styles.roomButton} onClick={() => go(workspaceLinks.room())}>
                        <HomeOutlined />
                        <span className={styles.roomName}>{clusterName || tr("当前房间")}</span>
                    </button>
                </Tooltip>
                <span className={styles.separator} aria-hidden="true">/</span>
                <Select
                    className={styles.worldSelect}
                    value={world?.uuid}
                    placeholder={tr("选择世界")}
                    aria-label={tr("切换当前世界")}
                    loading={loading}
                    onChange={(uuid: string) => {
                        selectWorld(uuid);
                        const pathname = location.pathname;
                        if (pathname.startsWith('/worlds/')) {
                            const segments = pathname.split('/').filter(Boolean);
                            const tab = segments.length > 2 ? `/${segments.slice(2).join('/')}` : '';
                            go(workspaceLinks.world(uuid, tab ? tab.slice(1) : undefined));
                        }
                        else if (pathname.startsWith('/players/inventory')) {
                            go(workspaceLinks.inventory(uuid));
                        }
                        else if (pathname.startsWith('/players')) {
                            go(workspaceLinks.players(uuid));
                        }
                        else if (pathname.startsWith('/mods')) {
                            go(workspaceLinks.mods(uuid));
                        }
                        else if (pathname.startsWith('/system/luajit')) {
                            go(workspaceLinks.luajit(uuid));
                        }
                        else if (pathname.startsWith('/tools/mod-selector')) {
                            go(workspaceLinks.modSelector(uuid));
                        }
                        else if (pathname.startsWith('/tools/toomanyitems')) {
                            go(workspaceLinks.tooManyItems(uuid));
                        }
                    }}
                    options={worlds.map((item) => ({
                        value: item.uuid,
                        label: `${item.name || item.uuid}${item.isMaster ? tr("（主世界）") : ''}`,
                    }))}
                    notFoundContent={<Button type="link" size="small" onClick={() => go(workspaceLinks.worlds())}>{tr("创建世界")}</Button>}
                    popupRender={(menu) => (<>
                        {menu}
                        <div className={styles.selectFooter}>
                            <Button type="link" size="small" icon={<GlobalOutlined />} onClick={() => go(workspaceLinks.worlds())}>{tr("世界管理")}</Button>
                        </div>
                    </>)}
                />
                {world ? (<Space size={4} wrap>
                        <Tag color={world.running ? 'green' : 'default'}>{world.running ? tr("运行中") : tr("已停止")}</Tag>
                        {world.isMaster ? <Tag color="blue">{tr("主世界")}</Tag> : null}
                    </Space>) : (<Button type="link" size="small" onClick={() => go(workspaceLinks.worlds())}>{tr("创建/管理世界")}</Button>)}
                <Typography.Text type="secondary" className={styles.summary}>
                    {tr("运行")}{runningWorlds}/{totalWorlds}
                </Typography.Text>
            </div>
            <div className={styles.quick}>
                {quickLinks.map((item) => (<Button
                        key={item.key}
                        type="text"
                        size="small"
                        icon={item.icon}
                        disabled={item.disabled}
                        className={pathActive(location.pathname, item.target) ? styles.quickActive : undefined}
                        onClick={() => go(item.target)}
                    >
                        {item.label}
                    </Button>))}
                <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                    <Button type="text" size="small" icon={<PlayCircleOutlined />}>
                        {tr("工作台")}<DownOutlined className={styles.dropdownArrow}/>
                    </Button>
                </Dropdown>
            </div>
        </nav>);
}

