import { useCallback, useEffect, useRef, useState } from 'react';

type QueryKey = readonly unknown[];

interface CacheEntry {
    data?: unknown;
    error?: unknown;
    updatedAt: number;
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();

function keyOf(key: QueryKey): string {
    return JSON.stringify(key);
}

export function invalidateQueries(prefix?: QueryKey): void {
    if (!prefix) {
        cache.clear();
        return;
    }
    const base = keyOf(prefix).replace(/\]$/, '');
    for (const key of cache.keys()) {
        if (key.startsWith(base)) cache.delete(key);
    }
}

interface UseQueryOptions<T> {
    queryKey: QueryKey;
    queryFn: () => Promise<T>;
    enabled?: boolean;
    staleTime?: number;
    initialData?: T;
    refetchInterval?: number;
    onSuccess?: (data: T) => void;
    onError?: (error: unknown) => void;
}

export function useQuery<T>(options: UseQueryOptions<T>) {
    const {
        queryKey,
        queryFn,
        enabled = true,
        staleTime = 30_000,
        initialData,
        refetchInterval,
        onSuccess,
        onError,
    } = options;
    const key = keyOf(queryKey);
    const queryFnRef = useRef(queryFn);
    const onSuccessRef = useRef(onSuccess);
    const onErrorRef = useRef(onError);
    const mountedRef = useRef(true);
    const requestSeq = useRef(0);

    const [data, setData] = useState<T | undefined>(initialData);
    const [error, setError] = useState<unknown>(undefined);
    const [loading, setLoading] = useState<boolean>(enabled);

    useEffect(() => {
        queryFnRef.current = queryFn;
        onSuccessRef.current = onSuccess;
        onErrorRef.current = onError;
    }, [queryFn, onSuccess, onError]);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const execute = useCallback(async (force: boolean): Promise<T | undefined> => {
        if (!enabled) {
            setLoading(false);
            return undefined;
        }
        const seq = ++requestSeq.current;
        const cached = cache.get(key);
        if (!force && cached && cached.data !== undefined && Date.now() - cached.updatedAt < staleTime) {
            setData(cached.data as T);
            setError(undefined);
            setLoading(false);
            return cached.data as T;
        }

        setLoading(true);
        const existing = inFlight.get(key) as Promise<T> | undefined;
        const request = existing ?? queryFnRef.current();
        if (!existing) inFlight.set(key, request);
        try {
            const result = await request;
            if (!existing || inFlight.get(key) === request) inFlight.delete(key);
            cache.set(key, { data: result, updatedAt: Date.now() });
            if (seq === requestSeq.current && mountedRef.current) {
                setData(result);
                setError(undefined);
                setLoading(false);
            }
            onSuccessRef.current?.(result);
            return result;
        } catch (err) {
            if (!existing || inFlight.get(key) === request) inFlight.delete(key);
            cache.delete(key);
            if (seq === requestSeq.current && mountedRef.current) {
                setError(err);
                setLoading(false);
            }
            onErrorRef.current?.(err);
            return undefined;
        }
    }, [enabled, key, staleTime]);

    useEffect(() => {
        let active = true;
        void Promise.resolve().then(() => {
            if (active) void execute(false);
        });
        return () => {
            active = false;
        };
    }, [execute]);

    useEffect(() => {
        if (!refetchInterval || refetchInterval <= 0 || !enabled) return undefined;
        const timer = window.setInterval(() => {
            void execute(true);
        }, refetchInterval);
        return () => window.clearInterval(timer);
    }, [enabled, execute, refetchInterval]);

    const refetch = useCallback(() => execute(true), [execute]);

    return { data, error, loading, refetch, setData };
}

interface UseMutationOptions<TArgs, TResult> {
    onSuccess?: (data: TResult, args: TArgs) => void;
    onError?: (error: unknown, args: TArgs) => void;
}

export function useMutation<TArgs, TResult>(
    mutationFn: (args: TArgs) => Promise<TResult>,
    options: UseMutationOptions<TArgs, TResult> = {},
) {
    const fnRef = useRef(mutationFn);
    const optionsRef = useRef(options);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<unknown>(undefined);

    useEffect(() => {
        fnRef.current = mutationFn;
        optionsRef.current = options;
    }, [mutationFn, options]);

    const mutate = useCallback(async (args: TArgs): Promise<TResult | undefined> => {
        setLoading(true);
        setError(undefined);
        try {
            const result = await fnRef.current(args);
            optionsRef.current.onSuccess?.(result, args);
            return result;
        } catch (err) {
            setError(err);
            optionsRef.current.onError?.(err, args);
            throw err;
        } finally {
            setLoading(false);
        }
    }, []);

    return { mutate, loading, error, setError };
}
