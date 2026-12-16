import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AccessListName, RoomAction } from '../../entities/room/schemas';
import {
    fetchAccessList,
    fetchRoomConfig,
    fetchRoomHealth,
    fetchRoomOverview,
    runRoomAction,
    updateAccessList,
    updateRoomConfig,
    type UpdateAccessListVariables,
    type UpdateRoomConfigVariables,
} from './api';

export const roomKeys = {
    all: ['v2', 'room'] as const,
    overview: ['v2', 'room', 'overview'] as const,
    config: (revealToken = false) => ['v2', 'room', 'config', revealToken] as const,
    configAll: ['v2', 'room', 'config'] as const,
    accessList: (list: AccessListName) => ['v2', 'room', 'access', list] as const,
    health: ['v2', 'room', 'health'] as const,
};

export const worldsQueryKey = ['v2', 'worlds'] as const;

export function useRoomOverviewQuery() {
    return useQuery({
        queryKey: roomKeys.overview,
        queryFn: ({ signal }) => fetchRoomOverview(signal),
        refetchInterval: 15_000,
    });
}

export function useRoomConfigQuery(revealToken = false, enabled = true) {
    return useQuery({
        queryKey: roomKeys.config(revealToken),
        queryFn: ({ signal }) => fetchRoomConfig(revealToken, signal),
        enabled,
        retry: false,
    });
}

export function useRoomHealthQuery() {
    return useQuery({
        queryKey: roomKeys.health,
        queryFn: ({ signal }) => fetchRoomHealth(signal),
    });
}

export function useAccessListQuery(list: AccessListName) {
    return useQuery({
        queryKey: roomKeys.accessList(list),
        queryFn: ({ signal }) => fetchAccessList(list, signal),
        retry: false,
    });
}

export function useRoomActionMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (action: RoomAction) => runRoomAction(action),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: roomKeys.overview }),
                queryClient.invalidateQueries({ queryKey: worldsQueryKey }),
            ]);
        },
    });
}

export function useUpdateRoomConfigMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (variables: UpdateRoomConfigVariables) => updateRoomConfig(variables),
        onSuccess: async (result) => {
            queryClient.setQueryData(roomKeys.config(false), {
                config: result.config,
                etag: result.etag,
            });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: roomKeys.configAll }),
                queryClient.invalidateQueries({ queryKey: roomKeys.overview }),
            ]);
        },
    });
}

export function useUpdateAccessListMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (variables: UpdateAccessListVariables) => updateAccessList(variables),
        onSuccess: async (result, variables) => {
            queryClient.setQueryData(roomKeys.accessList(variables.list), result);
            await queryClient.invalidateQueries({
                queryKey: roomKeys.accessList(variables.list),
            });
        },
    });
}
