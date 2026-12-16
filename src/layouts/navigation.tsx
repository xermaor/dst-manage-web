import type { ReactNode } from 'react';
import {
    ApartmentOutlined,
    AppstoreOutlined,
    CodeOutlined,
    ContainerOutlined,
    DashboardOutlined,
    DatabaseOutlined,
    EyeOutlined,
    FileTextOutlined,
    FolderOutlined,
    GiftOutlined,
    GlobalOutlined,
    HomeOutlined,
    InfoCircleOutlined,
    LineChartOutlined,
    LinkOutlined,
    QuestionCircleOutlined,
    RobotOutlined,
    ScheduleOutlined,
    SearchOutlined,
    SettingOutlined,
    SlidersOutlined,
    TeamOutlined,
    ThunderboltOutlined,
    ToolOutlined,
    CloudServerOutlined,
    InboxOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { workspaceLinks } from '../shared/workspace/links';

export interface NavLeaf extends NavEntry {
    path: string;
}

export interface NavEntry {
    key: string;
    labelKey: string;
    path?: string;
    icon: ReactNode;
    matches?: string[];
    children?: NavEntry[];
    forWorld?: (uuid: string) => string;
}

export interface NavGroup {
    key: string;
    labelKey: string;
    items: NavEntry[];
}

export const NAV_GROUPS: NavGroup[] = [
    {
        key: 'room',
        labelKey: 'nav.roomContext',
        items: [
            { key: 'room', labelKey: 'nav.room', path: '/room', icon: <HomeOutlined />, matches: ['/room', '/worlds', '/tools/lobby', '/tools/preinstall'] },
            { key: 'overview', labelKey: 'nav.overview', path: '/dashboard', icon: <DashboardOutlined /> },
            { key: 'monitor', labelKey: 'nav.monitor', path: '/monitor', icon: <LineChartOutlined /> },
            { key: 'backups', labelKey: 'nav.backups', path: '/backups', icon: <FolderOutlined /> },
        ],
    },
    {
        key: 'world',
        labelKey: 'nav.world',
        items: [
            { key: 'players', labelKey: 'nav.playerCenter', path: '/players', icon: <TeamOutlined />, forWorld: workspaceLinks.players },
            { key: 'mods', labelKey: 'nav.mods', path: '/mods', icon: <AppstoreOutlined />, forWorld: workspaceLinks.mods },
            { key: 'console', labelKey: 'nav.console', path: '/worlds', icon: <CodeOutlined />, matches: [], forWorld: (uuid) => workspaceLinks.world(uuid, 'console') },
        ],
    },
    {
        key: 'system',
        labelKey: 'nav.group.system',
        items: [
            {
                key: 'operations',
                labelKey: 'nav.group.operations',
                path: '/system/diagnostics',
                icon: <SettingOutlined />,
                children: [
                    {
                        key: 'diagnostics',
                        labelKey: 'nav.diagnostics',
                        path: '/system/diagnostics',
                        icon: <SettingOutlined />,
                        matches: ['/system/diagnostics', '/setting', '/system'],
                    },
                    {
                        key: 'config',
                        labelKey: 'nav.config',
                        path: '/system/config',
                        icon: <SlidersOutlined />,
                        matches: ['/system/config'],
                    },
                    {
                        key: 'automation',
                        labelKey: 'nav.automation',
                        path: '/system/automation',
                        icon: <RobotOutlined />,
                        matches: ['/system/automation', '/system/tasks'],
                    },
                    {
                        key: 'container',
                        labelKey: 'nav.container',
                        path: '/system/container',
                        icon: <ContainerOutlined />,
                        matches: ['/system/container'],
                    },
                    {
                        key: 'flPatch',
                        labelKey: 'nav.flPatch',
                        path: '/system/fl-patch',
                        icon: <ThunderboltOutlined />,
                        matches: ['/system/fl-patch', '/fl-patch'],
                    },
                    {
                        key: 'fleet',
                        labelKey: 'nav.fleet',
                        path: '/system/fleet',
                        icon: <CloudServerOutlined />,
                        matches: ['/system/fleet', '/fleet'],
                    },
                    {
                        key: 'jobs',
                        labelKey: 'nav.jobs',
                        path: '/system/jobs',
                        icon: <ScheduleOutlined />,
                        matches: ['/system/jobs'],
                    },
                ],
            },
            {
                key: 'integrations',
                labelKey: 'nav.group.integrations',
                path: '/system/links',
                icon: <LinkOutlined />,
                children: [
                    {
                        key: 'links',
                        labelKey: 'nav.links',
                        path: '/system/links',
                        icon: <LinkOutlined />,
                        matches: ['/system/links', '/links', '/link'],
                    },
                    {
                        key: 'kv',
                        labelKey: 'nav.kv',
                        path: '/system/kv',
                        icon: <DatabaseOutlined />,
                        matches: ['/system/kv'],
                    },
                    {
                        key: 'aiTools',
                        labelKey: 'nav.aiTools',
                        path: '/system/ai-tools',
                        icon: <RobotOutlined />,
                        matches: ['/system/ai-tools'],
                    },
                ],
            },
            {
                key: 'accountHelp',
                labelKey: 'nav.group.accountHelp',
                path: '/system/profile',
                icon: <UserOutlined />,
                children: [
                    {
                        key: 'profile',
                        labelKey: 'nav.profile',
                        path: '/system/profile',
                        icon: <UserOutlined />,
                        matches: ['/system/profile', '/userProfile'],
                    },
                    {
                        key: 'help',
                        labelKey: 'nav.help',
                        path: '/system/help',
                        icon: <QuestionCircleOutlined />,
                        matches: ['/system/help', '/help'],
                    },
                    {
                        key: 'about',
                        labelKey: 'nav.about',
                        path: '/system/about',
                        icon: <InfoCircleOutlined />,
                        matches: ['/system/about', '/github'],
                    },
                ],
            },
        ],
    },
];

function collectLeaves(entries: NavEntry[]): NavLeaf[] {
    const leaves: NavLeaf[] = [];
    for (const entry of entries) {
        if (entry.children && entry.children.length > 0) {
            leaves.push(...collectLeaves(entry.children));
        } else if (entry.path) {
            leaves.push({ ...entry, path: entry.path });
        }
    }
    return leaves;
}

const sidebarEntries = NAV_GROUPS.flatMap((group) => collectLeaves(group.items));

// Secondary actions live beside their workflows, but remain searchable with Ctrl+K.
export const NAV_ENTRIES: NavLeaf[] = [
    ...sidebarEntries,
    { key: 'worlds', labelKey: 'nav.worlds', path: '/worlds', icon: <GlobalOutlined /> },
    { key: 'access', labelKey: 'nav.world.players', path: '/room/access', icon: <TeamOutlined /> },
    { key: 'playerLogs', labelKey: 'nav.playerLogs', path: '/players/logs', icon: <FileTextOutlined /> },
    { key: 'inventory', labelKey: 'nav.inventory', path: '/players/inventory', icon: <InboxOutlined />, forWorld: workspaceLinks.inventory },
    { key: 'monitorPlayers', labelKey: 'nav.monitorPlayers', path: '/monitor/players', icon: <EyeOutlined />, forWorld: (uuid) => `/monitor/players?world=${encodeURIComponent(uuid)}` },
    { key: 'preinstall', labelKey: 'nav.preinstall', path: '/tools/preinstall', icon: <ToolOutlined /> },
    { key: 'toomanyitems', labelKey: 'nav.toomanyitems', path: '/tools/toomanyitems', icon: <GiftOutlined />, forWorld: workspaceLinks.tooManyItems },
    { key: 'customCommands', labelKey: 'nav.customCommands', path: '/tools/custom-commands', icon: <CodeOutlined /> },
    { key: 'modSelector', labelKey: 'nav.modSelector', path: '/tools/mod-selector', icon: <ApartmentOutlined />, forWorld: workspaceLinks.modSelector },
    { key: 'lobby', labelKey: 'nav.lobby', path: '/tools/lobby', icon: <SearchOutlined /> },
    { key: 'luajit', labelKey: 'nav.luajit', path: '/system/luajit', icon: <ThunderboltOutlined />, forWorld: workspaceLinks.luajit },
    { key: 'map', labelKey: 'menu.levels.genMap', path: '/world/map', icon: <GlobalOutlined />, forWorld: (uuid) => workspaceLinks.world(uuid, 'map') },
];

export function navTarget(entry: NavEntry, uuid?: string): string | undefined {
    return uuid && entry.forWorld ? entry.forWorld(uuid) : entry.path;
}

function matchesPath(pathname: string, match: string): boolean {
    return pathname === match || (match !== '/' && pathname.startsWith(`${match}/`));
}

export function resolveActiveNavKey(pathname: string): string | undefined {
    let bestKey: string | undefined;
    let bestLength = -1;
    if (/^\/worlds\/[^/]+\/console$/.test(pathname)) return 'console';
    for (const entry of sidebarEntries) {
        for (const match of entry.matches ?? [entry.path]) {
            if (matchesPath(pathname, match) && match.length > bestLength) {
                bestKey = entry.key;
                bestLength = match.length;
            }
        }
    }
    return bestKey;
}

export function entryContainsKey(entry: NavEntry, key: string | undefined): boolean {
    if (!key)
        return false;
    if (entry.key === key)
        return true;
    return Boolean(entry.children?.some((child) => entryContainsKey(child, key)));
}
