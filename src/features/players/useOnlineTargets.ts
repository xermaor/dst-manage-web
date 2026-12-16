import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { flattenOnlinePlayers, isValidKuId, playerRowKey } from '../../entities/player/helpers';
import { tr } from '../../shared/i18n/tr';
import { fetchOnlinePlayers, playerKeys } from './api';

/** A player may appear in two snapshots while changing worlds. Only a unique match is actionable. */
export function useOnlineTargets(worldFilter: string, kuId: string) {
    const onlineQuery = useQuery({
        queryKey: playerKeys.online(worldFilter),
        queryFn: ({ signal }) => fetchOnlinePlayers(worldFilter, signal),
        staleTime: 2000,
        retry: false,
    });
    const playerOptions = useMemo(() => {
        if (!onlineQuery.data)
            return [];
        return flattenOnlinePlayers(onlineQuery.data)
            .filter((player) => isValidKuId(player.kuId) && player.worldUuid && (worldFilter === 'all' || player.worldUuid === worldFilter))
            .map((player) => ({
                value: playerRowKey(player),
                label: `${player.name || tr('未知玩家')} (${player.kuId}) · ${player.worldUuid}`,
                player,
            }));
    }, [onlineQuery.data, worldFilter]);
    const matches = kuId ? playerOptions.filter((option) => option.player.kuId === kuId) : [];
    return { onlineQuery, playerOptions, target: matches.length === 1 ? matches[0] : undefined };
}
