export interface LegacyRedirectContext {
    worlds: string[];
    currentWorld?: string;
}

const PANEL_TABS = new Set(['panel', 'remote', 'tmi', 'commands', 'commandsEdit', 'operations']);
const SYSTEM_DIRECT_TABS: Record<string, true> = { luajit: true, diagnostics: true, container: true, theme: true };
const SYSTEM_AUTOMATION_TABS = new Set(['autoUpdate', 'autoRestart', 'autoMod']);

function normalizePath(path: string): string {
    if (!path) return '/';
    if (path.length > 1 && path.endsWith('/')) return path.replace(/\/+$/, '') || '/';
    return path;
}

function parseSearch(search: string): URLSearchParams {
    const raw = search.startsWith('?') ? search.slice(1) : search;
    return new URLSearchParams(raw);
}

function withQuery(path: string, params: Array<[string, string | undefined | null]>): string {
    const parts: string[] = [];
    for (const [key, value] of params) {
        if (value === undefined || value === null || value === '') continue;
        parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
    return parts.length > 0 ? `${path}?${parts.join('&')}` : path;
}

function encodeWorld(world: string): string {
    return encodeURIComponent(world);
}

function isAlreadyNewPath(path: string): boolean {
    return (
        path === '/room' ||
        path.startsWith('/room/') ||
        path === '/worlds' ||
        path.startsWith('/worlds/') ||
        path === '/players' ||
        path.startsWith('/players/') ||
        path === '/monitor' ||
        path.startsWith('/monitor/') ||
        path === '/tools' ||
        path.startsWith('/tools/') ||
        path.startsWith('/system/')
    );
}

/**
 * Resolve a legacy route to its new target (Appendix A).
 * Returns null when the path is unknown, already a new target, or maps to itself.
 */
export function resolveLegacyRedirect(
    rawPath: string,
    rawSearch: string,
    ctx: LegacyRedirectContext,
): string | null {
    const path = normalizePath(rawPath);
    const params = parseSearch(rawSearch);
    const worlds = Array.isArray(ctx.worlds) ? ctx.worlds : [];

    const pickWorld = (): string | null => {
        const explicit = params.get('world');
        if (explicit !== null && explicit.trim() !== '') {
            const candidate = explicit.trim();
            return worlds.includes(candidate) ? candidate : null;
        }
        if (ctx.currentWorld && worlds.includes(ctx.currentWorld)) {
            return ctx.currentWorld;
        }
        if (worlds.length === 1) {
            return worlds[0];
        }
        return null;
    };

    // Already-new paths and same-target pages are rendered directly.
    if (isAlreadyNewPath(path)) return null;

    switch (path) {
        case '/':
            return '/room';

        case '/dashboard':
        case '/login':
        case '/init':
        case '/404':
            return null;

        case '/userProfile':
            return '/system/profile';

        case '/panel': {
            const tab = params.get('tab');
            if (tab === null || tab === '' || tab === 'panel' || !PANEL_TABS.has(tab)) {
                return '/room?tab=runtime';
            }
            if (tab === 'remote') {
                const world = pickWorld();
                if (world) return `/worlds/${encodeWorld(world)}/console`;
                return '/worlds?tab=console';
            }
            if (tab === 'tmi') return '/tools/toomanyitems';
            if (tab === 'commands') return '/tools/custom-commands';
            if (tab === 'commandsEdit') return '/tools/custom-commands/edit';
            if (tab === 'operations') return '/system/jobs';
            return '/room?tab=runtime';
        }

        case '/toomanyitemsplus':
            return '/tools/toomanyitems';

        case '/world':
        case '/world/cluster':
        case '/home':
        case '/home/clusterIni':
            return '/room';

        case '/world/players': {
            const tab = params.get('tab');
            if (tab === 'whitelist') return '/room/access?tab=whitelist';
            if (tab === 'blacklist') return '/room/access?tab=blacklist';
            if (tab === 'inventory') {
                const player = params.get('player') ?? params.get('kuId') ?? undefined;
                let world = params.get('world') ?? undefined;
                if (world && worlds.length > 0 && !worlds.includes(world)) {
                    world = undefined;
                }
                return withQuery('/players/inventory', [
                    ['world', world],
                    ['player', player],
                ]);
            }
            return '/room/access?tab=admin';
        }

        case '/home/adminlist':
            return '/room/access?tab=admin';
        case '/home/whitelist':
            return '/room/access?tab=whitelist';
        case '/home/blacklist':
            return '/room/access?tab=blacklist';

        case '/world/levels':
        case '/level2':
        case '/levels':
        case '/levels/levels':
            return '/worlds';

        case '/world/mod-selector':
        case '/levels/selectorMod':
        case '/mod':
        case '/mod2': {
            const target = path === '/mod' || path === '/mod2' ? '/mods' : '/tools/mod-selector';
            const world = params.get('world')?.trim();
            return withQuery(target, [world ? ['world', world] : ['level', params.get('level')?.trim()]]);
        }

        case '/world/preinstall':
        case '/levels/preinstall':
            return '/tools/preinstall';

        case '/world/map':
        case '/levels/genMap': {
            const world = pickWorld();
            if (world) return `/worlds/${encodeWorld(world)}/map`;
            return '/world/map';
        }

        case '/world/overview':
            return '/monitor';

        case '/mods':
        case '/mods/add':
            return null;

        case '/backups':
            return null;
        case '/backup':
            return '/backups';

        case '/players/logs':
            return null;
        case '/playerLog':
            return '/players/logs';

        case '/system':
        case '/setting': {
            const tab = params.get('tab');
            if (tab === 'tasks') return '/system/automation';
            if (tab && Object.prototype.hasOwnProperty.call(SYSTEM_DIRECT_TABS, tab)) {
                return `/system/${tab}`;
            }
            if (tab && SYSTEM_AUTOMATION_TABS.has(tab)) {
                return `/system/automation?tab=${encodeURIComponent(tab)}`;
            }
            return '/system/config';
        }

        case '/fleet':
            return '/system/fleet';
        case '/fl-patch':
            return '/system/fl-patch';
        case '/lobby':
            return '/tools/lobby';
        case '/links':
        case '/link':
            return '/system/links';
        case '/help':
            return '/system/help';
        case '/github':
            return '/system/about';

        default:
            return null;
    }
}
