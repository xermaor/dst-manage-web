export const workspaceLinks = {
    dashboard: () => '/dashboard',
    room: (tab?: 'runtime' | 'config' | 'access' | 'health' | 'join') => {
        if (!tab || tab === 'runtime')
            return '/room';
        return `/room?tab=${tab}`;
    },
    roomAccess: (list?: 'admins' | 'whitelist' | 'blacklist') =>
        list ? `/room/access?tab=${list}` : '/room/access',
    worlds: () => '/worlds',
    world: (uuid: string, tab?: string) => {
        const base = `/worlds/${encodeURIComponent(uuid)}`;
        return tab ? `${base}/${tab}` : base;
    },
    players: (worldUuid?: string, kuId?: string) => {
        const params = new URLSearchParams();
        if (worldUuid)
            params.set('world', worldUuid);
        if (kuId)
            params.set('kuId', kuId);
        const query = params.toString();
        return query ? `/players?${query}` : '/players';
    },
    playerLogs: () => '/players/logs',
    inventory: (worldUuid?: string, kuId?: string) => {
        const params = new URLSearchParams();
        if (worldUuid)
            params.set('world', worldUuid);
        if (kuId)
            params.set('player', kuId);
        const query = params.toString();
        return query ? `/players/inventory?${query}` : '/players/inventory';
    },
    monitor: (tab?: 'worlds' | 'events' | 'alerts') =>
        tab && tab !== 'worlds' ? `/monitor?tab=${tab}` : '/monitor',
    monitorPlayers: () => '/monitor/players',
    mods: (levelName?: string) =>
        levelName ? `/mods?level=${encodeURIComponent(levelName)}` : '/mods',
    modSelector: (worldUuid?: string) =>
        worldUuid ? `/tools/mod-selector?world=${encodeURIComponent(worldUuid)}` : '/tools/mod-selector',
    backups: () => '/backups',
    jobs: () => '/system/jobs',
    luajit: (worldUuid?: string) =>
        worldUuid ? `/system/luajit?world=${encodeURIComponent(worldUuid)}` : '/system/luajit',
    preinstall: () => '/tools/preinstall',
    tooManyItems: (worldUuid?: string, kuId?: string) => {
        const params = new URLSearchParams();
        if (worldUuid)
            params.set('world', worldUuid);
        if (kuId)
            params.set('kuId', kuId);
        const query = params.toString();
        return query ? `/tools/toomanyitems?${query}` : '/tools/toomanyitems';
    },
    customCommands: () => '/tools/custom-commands',
    lobby: () => '/tools/lobby',
    diagnostics: () => '/system/diagnostics',
} as const;
