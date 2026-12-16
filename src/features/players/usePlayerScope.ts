import { useLocation, useSearchParams } from 'react-router-dom';
import { useWorkspace, type WorkspaceContextValue } from '../../app/providers/useWorkspace';
import { tr } from '../../shared/i18n/tr';
import { workspaceLinks } from '../../shared/workspace/links';

// An aggregate view is a filter, never a world UUID or a workspace preference.
export function playerLink(path: string, worldFilter: string) {
    const query = worldFilter === 'all' ? 'scope=all' : `world=${encodeURIComponent(worldFilter)}`;
    return `${path}${path.includes('?') ? '&' : '?'}${query}`;
}

export function playerAreaItems(worldFilter: string) {
    return [
        { key: 'center', label: tr('玩家中心'), to: playerLink(workspaceLinks.players(), worldFilter) },
        { key: 'live', label: tr('实时玩家'), to: playerLink(workspaceLinks.monitorPlayers(), worldFilter) },
        { key: 'logs', label: tr('玩家日志'), to: playerLink(workspaceLinks.playerLogs(), worldFilter) },
    ];
}

export interface PlayerScope extends Pick<WorkspaceContextValue, 'worlds' | 'loading'> {
    worldFilter: string;
    kuId: string;
    pending: boolean;
    setTarget: (world: string, player?: string, param?: 'kuId' | 'player') => void;
}

export function usePlayerScope(): PlayerScope {
    const { currentWorld, worlds, loading } = useWorkspace();
    const [params, setParams] = useSearchParams();
    const { state } = useLocation();
    const requested = params.get('world')?.trim() || (params.get('scope') === 'all' ? 'all' : '');
    const worldFilter = requested || currentWorld?.uuid || 'all';
    const pending = !requested && !currentWorld && loading;
    const kuId = (params.get('kuId') || params.get('player') || '').trim();

    function setTarget(world: string, player?: string, param: 'kuId' | 'player' = 'kuId') {
        const next = new URLSearchParams(params);
        next.delete('kuId');
        next.delete('player');
        next.delete('playerAction');
        if (player)
            next.set(param, player);
        if (world === 'all') {
            next.delete('world');
            next.set('scope', 'all');
        }
        else {
            next.delete('scope');
            next.set('world', world);
        }
        setParams(next, { replace: true, state });
    }

    return { worldFilter, kuId, pending, worlds, loading, setTarget };
}
