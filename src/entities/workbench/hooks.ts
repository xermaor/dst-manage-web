import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchWorkbenchCatalog, workbenchKeys } from './api';
import type { WorkbenchPrefab } from './schemas';

const EMPTY_ITEMS: readonly WorkbenchPrefab[] = [];
const indexes = new WeakMap<readonly WorkbenchPrefab[], Map<string, WorkbenchPrefab>>();

export function prefabIndex(items: readonly WorkbenchPrefab[]): Map<string, WorkbenchPrefab> {
    let index = indexes.get(items);
    if (!index) {
        index = new Map(items.map((item) => [item.id, item]));
        indexes.set(items, index);
    }
    return index;
}

export function useWorkbenchCatalogQuery() {
    return useQuery({
        queryKey: workbenchKeys.catalog,
        queryFn: ({ signal }) => fetchWorkbenchCatalog(signal),
        staleTime: 60_000,
        retry: 1,
        refetchInterval: (query) => {
            const data = query.state.data;
            return data && data.items.length > 0 ? false : 15_000;
        },
    });
}

export function useWorkbenchItems(): readonly WorkbenchPrefab[] {
    const query = useWorkbenchCatalogQuery();
    return query.data?.items ?? EMPTY_ITEMS;
}

export function usePrefabIndex(): Map<string, WorkbenchPrefab> {
    const items = useWorkbenchItems();
    return useMemo(() => prefabIndex(items), [items]);
}

export function usePrefabEntry(prefab?: string): WorkbenchPrefab | undefined {
    const index = usePrefabIndex();
    return prefab ? index.get(prefab) : undefined;
}
