import { Suspense, lazy, useEffect, useState } from 'react';
import { Drawer, Skeleton } from 'antd';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import WorkspaceBar from './WorkspaceBar';
import { WorkspaceProvider } from '../app/providers/WorkspaceProvider';
const CommandPalette = lazy(() => import('./CommandPalette'));
import { useUserStore } from '../store/useUserStore';
import styles from './AppShell.module.css';

type Viewport = 'mobile' | 'tablet' | 'desktop';

function getViewport(): Viewport {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 768) return 'mobile';
    if (window.innerWidth < 1200) return 'tablet';
    return 'desktop';
}

const COLLAPSE_KEY = 'sidebar-collapsed';

function readCollapsedPreference(): boolean {
    try {
        return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
        return false;
    }
}

const FLUID_PREFIXES = [
    '/panel',
    '/room',
    '/worlds',
    '/world/overview',
    '/world/map',
    '/players/logs',
    '/system',
    '/toomanyitemsplus',
    '/lobby',
];

function isFluidPath(pathname: string): boolean {
    return FLUID_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
}

export default function AppShell() {
    const location = useLocation();
    const user = useUserStore((state) => state.user);
    const loading = useUserStore((state) => state.loading);
    const initialized = useUserStore((state) => state.initialized);
    const fetchUser = useUserStore((state) => state.fetchUser);

    const [viewport, setViewport] = useState<Viewport>(() => getViewport());
    const [collapsedPref, setCollapsedPref] = useState<boolean>(() => readCollapsedPreference());
    const [mobileOpen, setMobileOpen] = useState(false);
    const [paletteOpen, setPaletteOpen] = useState(false);

    useEffect(() => {
        void fetchUser();
    }, [fetchUser]);

    useEffect(() => {
        const onResize = () => setViewport(getViewport());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setPaletteOpen((open) => !open);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    if (initialized && !user) {
        const target = `${location.pathname}${location.search}`;
        return <Navigate to="/login" state={{ from: target }} replace />;
    }

    const isMobile = viewport === 'mobile';
    const collapsed = viewport === 'tablet' ? true : collapsedPref;

    const toggleCollapse = () => {
        setCollapsedPref((value) => {
            const next = !value;
            try {
                localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
            } catch {
                // Storage can be unavailable in hardened browser contexts.
            }
            return next;
        });
    };

    const showSkeleton = loading && !initialized;
    const fluid = isFluidPath(location.pathname);

    return (
        <WorkspaceProvider>
        <div className={styles.shell}>
            {!isMobile ? (
                <Sidebar
                    collapsed={collapsed}
                    onToggleCollapse={viewport === 'desktop' ? toggleCollapse : undefined}
                />
            ) : null}
            <div className={styles.main}>
                <Topbar
                    onOpenMobileNav={() => setMobileOpen(true)}
                    onOpenCommandPalette={() => setPaletteOpen(true)}
                />
                <WorkspaceBar />
                <main className={`${styles.content} ${fluid ? styles.contentFluid : ''}`}>
                    {showSkeleton ? (
                        <div className={styles.fallback}>
                            <Skeleton active paragraph={{ rows: 8 }} />
                        </div>
                    ) : (
                        <div key={location.pathname + location.search} className="route-transition">
                            <Outlet />
                        </div>
                    )}
                </main>
            </div>

            <Drawer
                open={mobileOpen}
                onClose={() => setMobileOpen(false)}
                placement="left"
                width={272}
                closable={false}
                styles={{ body: { padding: 0, display: 'flex' } }}
                title={null}
            >
                <Sidebar onNavigate={() => setMobileOpen(false)} />
            </Drawer>

            {paletteOpen ? (
                <Suspense fallback={null}>
                    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
                </Suspense>
            ) : null}
        </div>
        </WorkspaceProvider>
    );
}
