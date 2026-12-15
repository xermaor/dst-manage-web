import { Suspense, lazy, type ReactNode } from 'react';
import { Navigate, useRoutes } from 'react-router-dom';
import { Skeleton } from 'antd';
import Layout from './layout';
import styles from './routes.module.css';

const Login = lazy(() => import('./pages/Login/index.tsx'));
const Begin = lazy(() => import('./pages/Begin/index.tsx'));
const Dashboard = lazy(() => import('./pages/Dashboard/index.tsx'));
const Panel = lazy(() => import('./pages/Panel/index.tsx'));
const ClusterIni = lazy(() => import('./pages/Home/ClusterIni/index.tsx'));
const WorldPlayers = lazy(() => import('./pages/WorldPlayers/index.tsx'));
const WorldOverview = lazy(() => import('./pages/WorldOverview/index.tsx'));
const Fleet = lazy(() => import('./pages/Fleet/index.tsx'));
const Level2 = lazy(() => import('./pages/Level2/index.tsx'));
const Assembly = lazy(() => import('./pages/Tool/Assembly/index.tsx'));
const Preinstall = lazy(() => import('./pages/Tool/Preinstall/index.tsx'));
const DstMapData = lazy(() => import('./pages/DstData/DstMapData.tsx'));
const Mod = lazy(() => import('./pages/Mod/index.tsx'));
const AddMod = lazy(() => import('./pages/Mod/AddMod/index.tsx'));
const Backup = lazy(() => import('./pages/Backup/index.tsx'));
const PlayerLog = lazy(() => import('./pages/PlayerLog/index.tsx'));
const System = lazy(() => import('./pages/System/index.tsx'));
const FlPatch = lazy(() => import('./pages/FlPatch/index.tsx'));
const DstServerList = lazy(() => import('./pages/DstServerList/index.tsx'));
const WebLink = lazy(() => import('./pages/WebLink/index.tsx'));
const Help = lazy(() => import('./pages/Help/index.tsx'));
const Github = lazy(() => import('./pages/Github/index.tsx'));
const TooManyItemsPlus = lazy(() => import('./pages/TooManyItemsPlus/index.tsx'));
const UserProfile = lazy(() => import('./layout/UserProfile.tsx'));
const Page404 = lazy(() => import('./pages/Page404/index.tsx'));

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

export default function Routes() {
    return useRoutes([
        {
            path: '/',
            element: <Layout />,
            children: [
                { element: <Navigate to="/dashboard" replace />, index: true },
                { path: 'dashboard', element: lazyElement(<Dashboard />) },
                { path: 'panel', element: lazyElement(<Panel />) },

                { path: 'world', element: <Navigate to="/world/cluster" replace /> },
                { path: 'world/overview', element: lazyElement(<WorldOverview />) },
                { path: 'world/cluster', element: lazyElement(<ClusterIni />) },
                { path: 'world/players', element: lazyElement(<WorldPlayers />) },
                { path: 'world/levels', element: lazyElement(<Level2 />) },
                { path: 'world/mod-selector', element: lazyElement(<Assembly />) },
                { path: 'world/preinstall', element: lazyElement(<Preinstall />) },
                { path: 'world/map', element: lazyElement(<DstMapData />) },

                { path: 'mods', element: lazyElement(<Mod />) },
                { path: 'mods/add/:modId', element: lazyElement(<AddMod />) },

                { path: 'backups', element: lazyElement(<Backup />) },
                { path: 'players/logs', element: lazyElement(<PlayerLog />) },

                { path: 'system', element: lazyElement(<System />) },
                { path: 'fleet', element: lazyElement(<Fleet />) },
                { path: 'fl-patch', element: lazyElement(<FlPatch />) },
                { path: 'lobby', element: lazyElement(<DstServerList />) },
                { path: 'links', element: lazyElement(<WebLink />) },
                { path: 'help', element: lazyElement(<Help />) },
                { path: 'github', element: lazyElement(<Github />) },
                { path: 'userProfile', element: lazyElement(<UserProfile />) },
                { path: 'toomanyitemsplus', element: lazyElement(<TooManyItemsPlus />) },
                { path: '404', element: lazyElement(<Page404 />) },

                // 兼容旧地址
                { path: 'home', element: <Navigate to="/world/cluster" replace /> },
                { path: 'home/clusterIni', element: <Navigate to="/world/cluster" replace /> },
                { path: 'home/adminlist', element: <Navigate to="/world/players?tab=admin" replace /> },
                { path: 'home/whitelist', element: <Navigate to="/world/players?tab=whitelist" replace /> },
                { path: 'home/blacklist', element: <Navigate to="/world/players?tab=blacklist" replace /> },
                { path: 'levels', element: <Navigate to="/world/levels" replace /> },
                { path: 'levels/levels', element: <Navigate to="/world/levels" replace /> },
                { path: 'levels/selectorMod', element: <Navigate to="/world/mod-selector" replace /> },
                { path: 'levels/preinstall', element: <Navigate to="/world/preinstall" replace /> },
                { path: 'levels/genMap', element: <Navigate to="/world/map" replace /> },
                { path: 'level2', element: <Navigate to="/world/levels" replace /> },
                { path: 'mod', element: <Navigate to="/mods" replace /> },
                { path: 'mod2', element: <Navigate to="/mods" replace /> },
                { path: 'backup', element: <Navigate to="/backups" replace /> },
                { path: 'playerLog', element: <Navigate to="/players/logs" replace /> },
                { path: 'setting', element: <Navigate to="/system" replace /> },
                { path: 'link', element: <Navigate to="/links" replace /> },
            ],
        },
        { path: 'login', element: lazyElement(<Login />) },
        { path: 'init', element: lazyElement(<Begin />) },
        { path: '*', element: <Navigate to="/404" replace /> },
    ]);
}
