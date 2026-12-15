import {
    AppstoreOutlined,
    DashboardOutlined,
    DesktopOutlined,
    FolderOutlined,
    GithubOutlined,
    GlobalOutlined,
    LinkOutlined,
    SettingOutlined,
    TeamOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';

export interface NavItem {
    key: string;
    path?: string;
    labelKey: string;
    icon?: ReactNode;
    children?: NavItem[];
}

export const navigation: NavItem[] = [
    {
        key: '/dashboard',
        path: '/dashboard',
        labelKey: 'menu.dashboard',
        icon: <DashboardOutlined />,
    },
    {
        key: '/panel',
        path: '/panel',
        labelKey: 'menu.panel',
        icon: <DesktopOutlined />,
    },
    {
        key: '/world',
        labelKey: 'nav.world',
        icon: <GlobalOutlined />,
        children: [
            { key: '/world/overview', path: '/world/overview', labelKey: 'menu.world.overview' },
            { key: '/world/cluster', path: '/world/cluster', labelKey: 'menu.home.clusterIni' },
            { key: '/world/players', path: '/world/players', labelKey: 'nav.world.players' },
            { key: '/world/levels', path: '/world/levels', labelKey: 'menu.levels.levels' },
            { key: '/world/mod-selector', path: '/world/mod-selector', labelKey: 'menu.levels.selectorMod' },
            { key: '/world/preinstall', path: '/world/preinstall', labelKey: 'menu.levels.preinstall' },
            { key: '/world/map', path: '/world/map', labelKey: 'menu.levels.genMap' },
        ],
    },
    {
        key: '/mods',
        path: '/mods',
        labelKey: 'menu.mod',
        icon: <AppstoreOutlined />,
    },
    {
        key: '/backups',
        path: '/backups',
        labelKey: 'menu.backup',
        icon: <FolderOutlined />,
    },
    {
        key: '/players/logs',
        path: '/players/logs',
        labelKey: 'menu.log',
        icon: <TeamOutlined />,
    },
    {
        key: '/system-section',
        labelKey: 'nav.system',
        icon: <SettingOutlined />,
        children: [
            { key: '/system', path: '/system', labelKey: 'menu.setting' },
            { key: '/fleet', path: '/fleet', labelKey: 'menu.fleet' },
            { key: '/fl-patch', path: '/fl-patch', labelKey: 'menu.flPatch' },
            { key: '/lobby', path: '/lobby', labelKey: 'menu.lobby' },
            { key: '/links', path: '/links', labelKey: 'menu.link' },
            { key: '/help', path: '/help', labelKey: 'menu.help' },
            { key: '/github', path: '/github', labelKey: 'menu.github' },
        ],
    },
];

interface FlatNavItem {
    path: string;
    labelKey: string;
    sectionKey?: string;
    sectionLabelKey?: string;
}

const flatItems: FlatNavItem[] = [];
for (const item of navigation) {
    if (item.children) {
        for (const child of item.children) {
            if (child.path) {
                flatItems.push({
                    path: child.path,
                    labelKey: child.labelKey,
                    sectionKey: item.key,
                    sectionLabelKey: item.labelKey,
                });
            }
        }
    } else if (item.path) {
        flatItems.push({ path: item.path, labelKey: item.labelKey });
    }
}

export function resolveNavMeta(pathname: string): FlatNavItem | undefined {
    const exact = flatItems.find((item) => item.path === pathname);
    if (exact) return exact;
    return flatItems
        .filter((item) => item.path !== '/' && pathname.startsWith(`${item.path}/`))
        .sort((a, b) => b.path.length - a.path.length)[0];
}

export function resolveSelectedKey(pathname: string): string {
    if (pathname.startsWith('/mods')) return '/mods';
    const meta = resolveNavMeta(pathname);
    return meta?.path || pathname;
}

export function resolveOpenKey(pathname: string): string | undefined {
    return resolveNavMeta(pathname)?.sectionKey;
}

export const extraRouteMeta: Record<string, string> = {
    '/mods/add': 'menu.mod',
    '/userProfile': 'header.userProfile',
    '/toomanyitemsplus': 'panel.tooManyItemsPlus',
};

export function resolveExtraLabelKey(pathname: string): string | undefined {
    return Object.entries(extraRouteMeta)
        .sort((a, b) => b[0].length - a[0].length)
        .find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1];
}

export { LinkOutlined, GithubOutlined };
