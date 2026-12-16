import type { World } from '../../entities/world/schemas.ts';

type LocationParts = { pathname: string; search: string };
const worldPath = /^\/worlds\/([^/]+)(?=\/|$)/;

function isModRoute(pathname: string) {
    return pathname.startsWith('/mods') || pathname.startsWith('/tools/mod-selector');
}

/** A world in the path always owns the request, even if a stale query is present. */
export function resolveWorld(worlds: World[], { pathname, search }: LocationParts, stored: string) {
    const params = new URLSearchParams(search);
    const match = worldPath.exec(pathname);
    let requested = params.get('world')?.trim();
    if (match) {
        try {
            requested = decodeURIComponent(match[1]);
        } catch {
            return { currentWorld: undefined, invalidWorld: match[1] };
        }
    }
    if (!requested && pathname === '/world/map') requested = params.get('uuid')?.trim();
    const legacyLevel = !requested && isModRoute(pathname) ? params.get('level')?.trim() : '';
    if (requested || legacyLevel) {
        const target = requested || legacyLevel || '';
        let world = worlds.find((item) => item.uuid === target);
        if (!world && legacyLevel) {
            // Display names are not unique; never pick the first match for a write.
            for (const candidate of worlds) {
                if (candidate.name !== target) continue;
                if (world) return { currentWorld: undefined, invalidWorld: target };
                world = candidate;
            }
        }
        return { currentWorld: world, invalidWorld: world ? '' : target };
    }
    const currentWorld = worlds.find((item) => item.uuid === stored)
        ?? worlds.find((item) => item.isMaster) ?? worlds[0];
    return { currentWorld, invalidWorld: '' };
}

/** Switch in place: keep the task and filters, never a different world's player. */
export function switchWorldTarget({ pathname, search }: LocationParts, uuid: string): string {
    const params = new URLSearchParams(search);
    const pathWorld = worldPath.test(pathname);
    if (pathWorld) {
        pathname = pathname.replace(worldPath, () => `/worlds/${encodeURIComponent(uuid)}`);
        params.delete('world');
    } else {
        params.set('world', uuid);
    }
    if (isModRoute(pathname)) params.delete('level');
    if (pathname === '/world/map') params.delete('uuid');
    if (pathname.startsWith('/players') || pathname === '/tools/toomanyitems' || pathname === '/monitor/players') {
        params.delete('scope');
        params.delete('player');
        params.delete('kuId');
        params.delete('playerAction');
    }
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
}
