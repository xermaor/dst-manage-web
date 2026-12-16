import type { ReactNode } from 'react';
import {
    AppstoreOutlined,
    DashboardOutlined,
    FolderOutlined,
    GlobalOutlined,
    HomeOutlined,
    LineChartOutlined,
    SettingOutlined,
    TeamOutlined,
    ToolOutlined,
} from '@ant-design/icons';

export interface NavEntry {
    key: string;
    labelKey: string;
    path: string;
    icon: ReactNode;
    matches: string[];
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
                matches: [
                    '/players',
                    '/world/players',
                    '/home/adminlist',
                    '/home/whitelist',
                    '/home/blacklist',
                ],
            },
            {
                key: 'monitor',
                labelKey: 'nav.monitor',
                path: '/monitor',
                icon: <LineChartOutlined />,
                matches: ['/monitor', '/world/overview'],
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
        key: 'system',
        labelKey: 'nav.group.system',
        items: [
            {
                key: 'system',
                labelKey: 'nav.system',
                path: '/system/diagnostics',
                icon: <SettingOutlined />,
                matches: [
                    '/system',
                    '/setting',
                    '/fleet',
                    '/fl-patch',
                    '/links',
                    '/link',
                    '/help',
                    '/github',
                    '/userProfile',
                ],
            },
            {
                key: 'tools',
                labelKey: 'nav.tools',
                path: '/tools/preinstall',
                icon: <ToolOutlined />,
                matches: [
                    '/tools',
                    '/toomanyitemsplus',
                    '/lobby',
                    '/world/mod-selector',
                    '/world/preinstall',
                    '/levels/selectorMod',
                    '/levels/preinstall',
                ],
            },
        ],
    },
];

export const NAV_ENTRIES: NavEntry[] = NAV_GROUPS.flatMap((group) => group.items);

export function resolveActiveNavKey(pathname: string): string | undefined {
    let bestKey: string | undefined;
    let bestLength = -1;
    for (const entry of NAV_ENTRIES) {
        for (const match of entry.matches) {
            const isMatch =
                pathname === match ||
                (match !== '/' && pathname.startsWith(`${match}/`));
            if (isMatch && match.length > bestLength) {
                bestKey = entry.key;
                bestLength = match.length;
            }
        }
    }
    return bestKey;
}
