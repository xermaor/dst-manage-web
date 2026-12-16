import { useLocation, useSearchParams } from 'react-router-dom';
import { useWorkspace, type WorkspaceContextValue } from '../../app/providers/useWorkspace';
import { workspaceLinks } from '../../shared/workspace/links';

const tabs = ['subscribed', 'catalog', 'search', 'updates', 'diagnostics', 'ugc'];

export interface ModWorkspace extends Pick<WorkspaceContextValue, 'currentWorld' | 'worlds' | 'loading'> {
    uuid: string;
    activeTab: string;
    listLink: (target?: string) => string;
    detailLink: (modId: string) => { pathname: string; search: string };
    changeTab: (key: string) => void;
}

export function useModWorkspace(): ModWorkspace {
    const { currentWorld, worlds, loading } = useWorkspace();
    const [params, setParams] = useSearchParams();
    const { state } = useLocation();
    const uuid = currentWorld?.uuid ?? '';
    const tab = params.get('tab');
    const activeTab = tab && tabs.includes(tab) ? tab : 'subscribed';
    const changeTab = (nextTab: string) => {
        const next = new URLSearchParams(params);
        if (uuid) {
            next.set('world', uuid);
            next.delete('level');
        }
        if (nextTab === 'subscribed')
            next.delete('tab');
        else
            next.set('tab', nextTab);
        setParams(next, { replace: true, state });
    };
    // Keep an unresolved deep link explicit instead of silently selecting a different world.
    const requestedUuid = uuid || params.get('world')?.trim();
    const legacyLevel = !requestedUuid && params.get('level')?.trim();
    const listLink = (target = activeTab) => {
        let path = workspaceLinks.mods(requestedUuid);
        if (legacyLevel)
            path += `?level=${encodeURIComponent(legacyLevel)}`;
        return target === 'subscribed' ? path : `${path}${path.includes('?') ? '&' : '?'}tab=${target}`;
    };
    const library = listLink();
    const search = library.includes('?') ? library.slice(library.indexOf('?')) : '';
    const detailLink = (modId: string) => ({ pathname: `/mods/add/${encodeURIComponent(modId)}`, search });
    return { currentWorld, worlds, loading, uuid, activeTab, listLink, detailLink, changeTab };
}
