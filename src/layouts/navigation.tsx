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
}

export interface NavGroup {
    key: string;
    labelKey: string;
    items: NavEntry[];
}

export const NAV_GROUPS: NavGroup[] = [
    {
        key: 'runtime',
        labelKey: 'nav.group.runtime',
        items: [
            {
                key: 'overview',
                labelKey: 'nav.overview',
                path: '/dashboard',
                icon: <DashboardOutlined />,
                matches: ['/dashboard'],
            },
            {
                key: 'room',
                labelKey: 'nav.room',
                path: '/room',
                icon: <HomeOutlined />,
                matches: ['/room', '/world/cluster', '/home', '/home/clusterIni'],
            },
            {
                key: 'worlds',
                labelKey: 'nav.worlds',
                path: '/worlds',
                icon: <GlobalOutlined />,
                matches: ['/worlds', '/world/levels', '/world/map', '/level2', '/levels'],
            },
            {
                key: 'players',
                labelKey: 'nav.players',
                path: '/players',
                icon: <TeamOutlined />,
                children: [
                    {
                        key: 'playerCenter',
                        labelKey: 'nav.playerCenter',
                        path: '/players',
                        icon: <TeamOutlined />,
                        matches: [
                            '/players',
                            '/world/players',
                            '/home/adminlist',
                            '/home/whitelist',
                            '/home/blacklist',
                        ],
                    },
                    {
                        key: 'playerLogs',
                        labelKey: 'nav.playerLogs',
                        path: '/players/logs',
                        icon: <FileTextOutlined />,
                        matches: ['/players/logs', '/playerLog'],
                    },
                    {
                        key: 'inventory',
                        labelKey: 'nav.inventory',
                        path: '/players/inventory',
                        icon: <InboxOutlined />,
                        matches: ['/players/inventory'],
                    },
                ],
            },
            {
                key: 'monitor',
                labelKey: 'nav.monitor',
                path: '/monitor',
                icon: <LineChartOutlined />,
                children: [
                    {
                        key: 'monitorOverview',
                        labelKey: 'nav.monitorOverview',
                        path: '/monitor',
                        icon: <LineChartOutlined />,
                        matches: ['/monitor', '/world/overview'],
                    },
                    {
                        key: 'monitorPlayers',
                        labelKey: 'nav.monitorPlayers',
                        path: '/monitor/players',
                        icon: <EyeOutlined />,
                        matches: ['/monitor/players'],
                    },
                ],
            },
        ],
    },
    {
        key: 'resources',
        labelKey: 'nav.group.resources',
        items: [
            {
                key: 'mods',
                labelKey: 'nav.mods',
                path: '/mods',
                icon: <AppstoreOutlined />,
                matches: ['/mods', '/mod'],
            },
            {
                key: 'backups',
                labelKey: 'nav.backups',
                path: '/backups',
                icon: <FolderOutlined />,
                matches: ['/backups', '/backup'],
            },
        ],
    },
    {
        key: 'tools',
        labelKey: 'nav.group.tools',
        items: [
            {
                key: 'tools',
                labelKey: 'nav.toolsMenu',
                path: '/tools/preinstall',
                icon: <ToolOutlined />,
                children: [
                    {
                        key: 'preinstall',
                        labelKey: 'nav.preinstall',
                        path: '/tools/preinstall',
                        icon: <ToolOutlined />,
                        matches: ['/tools/preinstall', '/world/preinstall', '/levels/preinstall'],
                    },
                    {
                        key: 'toomanyitems',
                        labelKey: 'nav.toomanyitems',
                        path: '/tools/toomanyitems',
                        icon: <GiftOutlined />,
                        matches: ['/tools/toomanyitems', '/toomanyitemsplus'],
                    },
                    {
                        key: 'customCommands',
                        labelKey: 'nav.customCommands',
                        path: '/tools/custom-commands',
                        icon: <CodeOutlined />,
                        matches: ['/tools/custom-commands'],
                    },
                    {
                        key: 'modSelector',
                        labelKey: 'nav.modSelector',
                        path: '/tools/mod-selector',
                        icon: <ApartmentOutlined />,
                        matches: ['/tools/mod-selector', '/world/mod-selector', '/levels/selectorMod'],
                    },
                    {
                        key: 'lobby',
                        labelKey: 'nav.lobby',
                        path: '/tools/lobby',
                        icon: <SearchOutlined />,
                        matches: ['/tools/lobby', '/lobby'],
                    },
                ],
            },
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
                        key: 'luajit',
                        labelKey: 'nav.luajit',
                        path: '/system/luajit',
                        icon: <ThunderboltOutlined />,
                        matches: ['/system/luajit'],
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

export const NAV_ENTRIES: NavLeaf[] = NAV_GROUPS.flatMap((group) => collectLeaves(group.items));

function matchesPath(pathname: string, match: string): boolean {
    return pathname === match || (match !== '/' && pathname.startsWith(`${match}/`));
}

export function resolveActiveNavKey(pathname: string): string | undefined {
    let bestKey: string | undefined;
    let bestLength = -1;
    for (const entry of NAV_ENTRIES) {
        for (const match of entry.matches ?? []) {
            if (matchesPath(pathname, match) && match.length > bestLength) {
                bestKey = entry.key;
                bestLength = match.length;
            }
        }
    }
    return bestKey;
}

export function findActiveBranchKeys(activeKey: string | undefined): Set<string> {
    const result = new Set<string>();
    if (!activeKey)
        return result;
    const visit = (entries: NavEntry[], trail: string[]): boolean => {
        for (const entry of entries) {
            if (entry.key === activeKey && !entry.children?.length) {
                for (const ancestor of trail)
                    result.add(ancestor);
                return true;
            }
            if (entry.children && visit(entry.children, [...trail, entry.key]))
                return true;
        }
        return false;
    };
    for (const group of NAV_GROUPS) {
        if (visit(group.items, []))
            break;
    }
    return result;
}

export function entryContainsKey(entry: NavEntry, key: string | undefined): boolean {
    if (!key)
        return false;
    if (entry.key === key)
        return true;
    return Boolean(entry.children?.some((child) => entryContainsKey(child, key)));
}
