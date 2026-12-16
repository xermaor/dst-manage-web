import { Suspense, lazy, useState, type ReactNode } from 'react';
import {
    Navigate,
    useLocation,
    useRoutes,
    type Location,
    type RouteObject,
} from 'react-router-dom';
import { Skeleton } from 'antd';
import AppShell from '../layouts/AppShell';
import { resolveLegacyRedirect } from './legacyRedirects';
import { useWorkspace } from './providers/useWorkspace';
import styles from '../routes.module.css';

const LoginPage = lazy(() => import('../features/auth/LoginPage.tsx'));
const InitPage = lazy(() => import('../features/auth/InitPage.tsx'));
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage.tsx'));
const NotFoundPage = lazy(() => import('../features/errors/NotFoundPage.tsx'));
const RoomPage = lazy(() => import('../features/rooms/RoomPage.tsx'));
const WorkspaceDialog = lazy(() => import('../layouts/WorkspaceDialog'));
const ConfigTab = lazy(() => import('../features/rooms/ConfigTab'));
const AccessTab = lazy(() => import('../features/rooms/AccessTab'));
const HealthTab = lazy(() => import('../features/rooms/HealthTab'));
const JoinTab = lazy(() => import('../features/rooms/JoinTab'));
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

function LegacyRedirect({ fallback }: { fallback: ReactNode }) {
    const location = useLocation();
    const { worlds, loading, currentWorld } = useWorkspace();
    if (loading && ['/panel', '/levels/genMap', '/world/players'].includes(location.pathname)) {
        return <RouteFallback />;
    }
    const target = resolveLegacyRedirect(location.pathname, location.search, {
        worlds: worlds.map((world) => world.uuid),
        currentWorld: currentWorld?.uuid,
    });
    return target ? <Navigate to={target} replace /> : fallback;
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

const pages: RouteObject[] = [
    { path: 'room', element: lazyElement(<RoomPage />) },
    { path: 'dashboard', element: lazyElement(<DashboardPage />) },
    { path: 'players', element: lazyElement(<PlayersPage />) },
    { path: 'players/logs', element: lazyElement(<PlayerLogsPage />) },
    { path: 'monitor', element: lazyElement(<MonitorPage />) },
    { path: 'monitor/players', element: lazyElement(<MonitorPlayersPage />) },
    { path: 'mods', element: lazyElement(<ModsPage />) },
    { path: 'mods/add/:modId', element: lazyElement(<ModDetailPage />) },
    { path: 'backups', element: lazyElement(<BackupsPage />) },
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
    { path: '*', element: <Navigate to="/404" replace /> },
];

const dialogs: RouteObject[] = [
    { path: 'room/access', element: <AccessTab /> },
    { path: 'worlds', element: <WorldsPage /> },
    { path: 'worlds/:uuid/:tab?', element: <WorldDetailPage /> },
    { path: 'world/map', element: <WorldMapPage /> },
    { path: 'players/inventory', element: <InventoryPage /> },
    { path: 'tools/preinstall', element: <PreinstallPage /> },
    { path: 'tools/toomanyitems', element: <TooManyItemsPage /> },
    { path: 'tools/lobby', element: <LobbyPage /> },
    { path: 'tools/custom-commands', element: <CustomCommandsPage /> },
    { path: 'tools/custom-commands/edit', element: <CustomCommandsPage /> },
    { path: 'tools/mod-selector', element: <ModSelectorPage /> },
    { path: 'system/luajit', element: <LuaJitPage /> },
];

function roomDialog(location: Location) {
    if (location.pathname !== '/room') return null;
    switch (new URLSearchParams(location.search).get('tab')) {
        case 'config': return <ConfigTab />;
        case 'health': return <HealthTab />;
        case 'join': return <JoinTab />;
        case 'access': return <AccessTab />;
        default: return null;
    }
}

function WorkspaceRoutes() {
    const location = useLocation();
    const dialog = useRoutes(dialogs) ?? roomDialog(location);
    // Keep the launching screen mounted, including its filters and scroll position.
    // Opening a bookmarked dialog directly uses the room as its background.
    const [origin, setOrigin] = useState<Location | null>(null);
    if (!dialog && origin?.key !== location.key) setOrigin(location);
    const background = dialog ? origin : location;
    const page = useRoutes(pages, background ?? '/room');
    const pageKey = background?.pathname ?? '/room';
    return <>
        <div className="route-transition" key={pageKey}>{page}</div>
        {dialog && <Suspense fallback={null}>
            <WorkspaceDialog origin={origin}>
                <Suspense fallback={<RouteFallback />}>{dialog}</Suspense>
            </WorkspaceDialog>
        </Suspense>}
    </>;
}

const appRoutes: RouteObject[] = [
    { path: '/login', element: lazyElement(<LoginPage />) },
    { path: '/init', element: lazyElement(<InitPage />) },
    { path: '/404', element: lazyElement(<NotFoundPage />) },
    {
        path: '/',
        element: <AppShell />,
        children: [
            { index: true, element: <Navigate to="/room" replace /> },
            { path: '*', element: <WorkspaceRoutes /> },
            legacyAlias('panel', '/room?tab=runtime'),
            legacyAlias('world/overview', '/monitor'),
            legacyAlias('world/cluster', '/room'),
            legacyAlias('world/players', '/room/access'),
            legacyAlias('world/levels', '/worlds'),
            legacyAlias('world/mod-selector', '/tools/mod-selector'),
            legacyAlias('world/preinstall', '/tools/preinstall'),

            legacyAlias('system', '/system/config'),
            legacyAlias('fleet', '/system/fleet'),
            legacyAlias('fl-patch', '/system/fl-patch'),
            legacyAlias('lobby', '/tools/lobby'),
            legacyAlias('links', '/system/links'),
            legacyAlias('help', '/system/help'),
            legacyAlias('github', '/system/about'),
            legacyAlias('userProfile', '/system/profile'),
            legacyAlias('toomanyitemsplus', '/tools/toomanyitems'),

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
];

export default function AppRouter() {
    return useRoutes(appRoutes);
}
