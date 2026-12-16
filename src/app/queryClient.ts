import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../shared/api/http';

export function createAppQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 30_000,
                refetchOnWindowFocus: false,
                retry: (failureCount, error) => {
                    // Never retry auth failures or other deterministic 4xx responses.
                    if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
                        return false;
                    }
                    return failureCount < 1;
                },
            },
            mutations: {
                retry: false,
            },
        },
    });
}

export const queryClient = createAppQueryClient();
