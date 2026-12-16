export const workspaceLinks = {
    dashboard: () => '/dashboard',
    room: (tab?: 'runtime' | 'config' | 'access' | 'health' | 'join', worldUuid?: string) => {
        const query = new URLSearchParams();
        if (tab && tab !== 'runtime' && tab !== 'access') query.set('tab', tab);
        if (worldUuid) query.set('world', worldUuid);
        const path = tab === 'access' ? '/room/access' : '/room';
        return query.size ? `${path}?${query}` : path;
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
    mods: (worldUuid?: string) =>
        worldUuid ? `/mods?world=${encodeURIComponent(worldUuid)}` : '/mods',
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
