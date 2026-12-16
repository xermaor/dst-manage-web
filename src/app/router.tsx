import { Suspense, lazy, useMemo, type ReactNode } from 'react';
import {
    Navigate,
    useLocation,
    useRoutes,
    type RouteObject,
} from 'react-router-dom';
import { Skeleton } from 'antd';
import AppShell from '../layouts/AppShell';
import { resolveLegacyRedirect } from './legacyRedirects';
import { useLevelsStore } from '../store/useLevelsStore';
import styles from '../routes.module.css';

const LoginPage = lazy(() => import('../features/auth/LoginPage.tsx'));
const InitPage = lazy(() => import('../features/auth/InitPage.tsx'));
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage.tsx'));
const NotFoundPage = lazy(() => import('../features/errors/NotFoundPage.tsx'));
const RoomPage = lazy(() => import('../features/rooms/RoomPage.tsx'));
const WorldsPage = lazy(() => import('../features/worlds/WorldsPage.tsx'));
const WorldDetailPage = lazy(() => import('../features/worlds/WorldDetailPage.tsx'));
const WorldMapPage = lazy(() => import('../features/worlds/WorldMapPage.tsx'));
const LuaJitPage = lazy(() => import('../features/luajit/LuaJitPage.tsx'));
const PlayersPage = lazy(() => import('../features/players/PlayersPage.tsx'));
const MonitorPage = lazy(() => import('../features/monitor/MonitorPage.tsx'));
const MonitorPlayersPage = lazy(() => import('../features/monitor/MonitorPlayersPage.tsx'));
const ModsPage = lazy(() => import('../features/mods/ModsPage.tsx'));
const ModDetailPage = lazy(() => import('../features/mods/ModDetailPage.tsx'));
const BackupsPage = lazy(() => import('../features/backups/BackupsPage.tsx'));
const PlayerLogsPage = lazy(() => import('../features/player-logs/PlayerLogsPage.tsx'));
const SystemDiagnosticsPage = lazy(() => import('../features/system/SystemDiagnosticsPage.tsx'));
const AiToolsPage = lazy(() => import('../features/system/AiToolsPage.tsx'));
const ContainerPage = lazy(() => import('../features/system/ContainerPage.tsx'));
const AutomationPage = lazy(() => import('../features/system/AutomationPage.tsx'));
const FlPatchPage = lazy(() => import('../features/system/FlPatchPage.tsx'));
const FleetPage = lazy(() => import('../features/system/FleetPage.tsx'));
const LinksPage = lazy(() => import('../features/system/LinksPage.tsx'));
const AboutPage = lazy(() => import('../features/system/AboutPage.tsx'));
const HelpPage = lazy(() => import('../features/system/HelpPage.tsx'));
const ProfilePage = lazy(() => import('../features/system/ProfilePage.tsx'));
const JobsPage = lazy(() => import('../features/system/JobsPage.tsx'));
const KvPage = lazy(() => import('../features/system/KvPage.tsx'));
const PreinstallPage = lazy(() => import('../features/tools/PreinstallPage.tsx'));
const SystemConfigPage = lazy(() => import('../features/system/SystemConfigPage.tsx'));
const InventoryPage = lazy(() => import('../features/players/InventoryPage.tsx'));
const TooManyItemsPage = lazy(() => import('../features/tools/TooManyItemsPage.tsx'));
const LobbyPage = lazy(() => import('../features/tools/LobbyPage.tsx'));
const CustomCommandsPage = lazy(() => import('../features/tools/CustomCommandsPage.tsx'));
const ModSelectorPage = lazy(() => import('../features/tools/ModSelectorPage.tsx'));

function RouteFallback() {
    return (
        <div className={styles.routeFallback}>
            <Skeleton active paragraph={{ rows: 6 }} />
        </div>
    );
}

function lazyElement(element: ReactNode) {
    return <Suspense fallback={<RouteFallback />}>{element}</Suspense>;
}

// New targets exist only for pages that have already been rebuilt in Phase 0/1.
// Legacy routes whose resolver target is not in this list keep rendering the old page.
const AVAILABLE_NEW_TARGETS: RegExp[] = [
    /^\/dashboard$/,
    /^\/room$/,
    /^\/room\/access$/,
    /^\/worlds$/,
    /^\/world\/map$/,
    /^\/worlds\/[^/]+(\/[^/]+)?$/,
    /^\/system\/(luajit|diagnostics|container|automation|fl-patch|fleet|links|about|help|profile|jobs|kv|tasks|theme|config|ai-tools)$/,
    /^\/players$/,
    /^\/players\/logs$/,
    /^\/players\/inventory$/,
    /^\/monitor$/,
    /^\/monitor\/players$/,
    /^\/mods$/,
    /^\/mods\/add\/[^/]+$/,
    /^\/backups$/,
    /^\/tools\/preinstall$/,
    /^\/tools\/toomanyitems$/,
    /^\/tools\/lobby$/,
    /^\/tools\/custom-commands(\/edit)?$/,
    /^\/tools\/mod-selector$/,
];

function isAvailableTarget(target: string): boolean {
    const pathname = target.split('?')[0];
    return AVAILABLE_NEW_TARGETS.some((pattern) => pattern.test(pathname));
}

function LegacyRedirect({ fallback }: { fallback: ReactNode }) {
    const location = useLocation();
    const levels = useLevelsStore((state) => state.levels);
    const worlds = useMemo(
        () => levels
            .map((level) => level.uuid || level.key || level.levelName)
            .filter((value): value is string => Boolean(value)),
        [levels],
    );

    let currentWorld: string | undefined;
    try {
        currentWorld = localStorage.getItem('currentWorld') ?? undefined;
    } catch {
        currentWorld = undefined;
    }

    const target = resolveLegacyRedirect(location.pathname, location.search, {
        worlds,
        currentWorld,
    });

    if (target && isAvailableTarget(target)) {
        const current = `${location.pathname}${location.search}`;
        if (target !== current) {
            return <Navigate to={target} replace />;
        }
    }

    return <>{fallback}</>;
}

function legacyAlias(path: string, to: string): RouteObject {
    return {
        path,
        element: (
            <LegacyRedirect
                fallback={<Navigate to={to} replace />}
            />
        ),
    };
}

const appRoutes: RouteObject[] = [
    { path: '/login', element: lazyElement(<LoginPage />) },
    { path: '/init', element: lazyElement(<InitPage />) },
    { path: '/404', element: lazyElement(<NotFoundPage />) },
    {
        path: '/',
        element: <AppShell />,
        children: [
            {
                index: true,
                element: (
                    <LegacyRedirect fallback={<Navigate to="/dashboard" replace />} />
                ),
            },
            { path: 'dashboard', element: lazyElement(<DashboardPage />) },
            { path: 'room', element: lazyElement(<RoomPage />) },
            { path: 'room/access', element: lazyElement(<RoomPage />) },
            { path: 'worlds', element: lazyElement(<WorldsPage />) },
            { path: 'worlds/:uuid', element: lazyElement(<WorldDetailPage />) },
            { path: 'worlds/:uuid/:tab', element: lazyElement(<WorldDetailPage />) },
            { path: 'system/luajit', element: lazyElement(<LuaJitPage />) },
            { path: 'players', element: lazyElement(<PlayersPage />) },
            { path: 'monitor', element: lazyElement(<MonitorPage />) },
            { path: 'monitor/players', element: lazyElement(<MonitorPlayersPage />) },
            { path: 'mods', element: lazyElement(<ModsPage />) },
            { path: 'mods/add/:modId', element: lazyElement(<ModDetailPage />) },
            { path: 'backups', element: lazyElement(<BackupsPage />) },
            { path: 'players/logs', element: lazyElement(<PlayerLogsPage />) },
            { path: 'system/diagnostics', element: lazyElement(<SystemDiagnosticsPage />) },
            { path: 'system/container', element: lazyElement(<ContainerPage />) },
            { path: 'system/automation', element: lazyElement(<AutomationPage />) },
            { path: 'system/fl-patch', element: lazyElement(<FlPatchPage />) },
            { path: 'system/fleet', element: lazyElement(<FleetPage />) },
            { path: 'system/links', element: lazyElement(<LinksPage />) },
            { path: 'system/about', element: lazyElement(<AboutPage />) },
            { path: 'system/help', element: lazyElement(<HelpPage />) },
            { path: 'system/profile', element: lazyElement(<ProfilePage />) },
            { path: 'system/jobs', element: lazyElement(<JobsPage />) },
            { path: 'system/tasks', element: <Navigate to="/system/automation" replace /> },
            { path: 'system/theme', element: <Navigate to="/system/profile" replace /> },
            { path: 'system/kv', element: lazyElement(<KvPage />) },
            { path: 'system/ai-tools', element: lazyElement(<AiToolsPage />) },
            { path: 'system/config', element: lazyElement(<SystemConfigPage />) },
            { path: 'players/inventory', element: lazyElement(<InventoryPage />) },
            { path: 'tools/preinstall', element: lazyElement(<PreinstallPage />) },
            { path: 'tools/toomanyitems', element: lazyElement(<TooManyItemsPage />) },
            { path: 'tools/lobby', element: lazyElement(<LobbyPage />) },
            { path: 'tools/custom-commands', element: lazyElement(<CustomCommandsPage />) },
            { path: 'tools/custom-commands/edit', element: lazyElement(<CustomCommandsPage />) },
            { path: 'tools/mod-selector', element: lazyElement(<ModSelectorPage />) },

            legacyAlias('panel', '/room?tab=runtime'),
            legacyAlias('world/overview', '/monitor'),
            legacyAlias('world/cluster', '/room'),
            legacyAlias('world/players', '/room/access'),
            legacyAlias('world/levels', '/worlds'),
            legacyAlias('world/mod-selector', '/tools/mod-selector'),
            legacyAlias('world/preinstall', '/tools/preinstall'),
            { path: 'world/map', element: lazyElement(<WorldMapPage />) },

            legacyAlias('system', '/system/config'),
            legacyAlias('fleet', '/system/fleet'),
            legacyAlias('fl-patch', '/system/fl-patch'),
            legacyAlias('lobby', '/tools/lobby'),
            legacyAlias('links', '/system/links'),
            legacyAlias('help', '/system/help'),
            legacyAlias('github', '/system/about'),
            legacyAlias('userProfile', '/system/profile'),
            legacyAlias('toomanyitemsplus', '/tools/toomanyitems'),

            // Legacy aliases remain on their legacy destinations until the new targets ship.
            legacyAlias('world', '/world/cluster'),
            legacyAlias('home', '/world/cluster'),
            legacyAlias('home/clusterIni', '/world/cluster'),
            legacyAlias('home/adminlist', '/world/players?tab=admin'),
            legacyAlias('home/whitelist', '/world/players?tab=whitelist'),
            legacyAlias('home/blacklist', '/world/players?tab=blacklist'),
            legacyAlias('levels', '/world/levels'),
            legacyAlias('levels/levels', '/world/levels'),
            legacyAlias('levels/selectorMod', '/world/mod-selector'),
            legacyAlias('levels/preinstall', '/world/preinstall'),
            legacyAlias('levels/genMap', '/world/map'),
            legacyAlias('level2', '/world/levels'),
            legacyAlias('mod', '/mods'),
            legacyAlias('mod2', '/mods'),
            legacyAlias('backup', '/backups'),
            legacyAlias('playerLog', '/players/logs'),
            legacyAlias('setting', '/system'),
            legacyAlias('link', '/links'),
        ],
    },
    { path: '*', element: <Navigate to="/404" replace /> },
];

export default function AppRouter() {
    return useRoutes(appRoutes);
}
