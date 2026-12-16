import { createContext, useContext, useEffect } from 'react';

type Draft = { dirty: boolean; saving: boolean };
export const DialogDrafts = createContext<Set<Draft> | null>(null);

/** A dialog can host multiple mounted editors, e.g. the three access lists. */
export function useDialogDraft(dirty: boolean, saving: boolean) {
    const drafts = useContext(DialogDrafts);
    useEffect(() => {
        if (!drafts || (!dirty && !saving)) return;
        const draft = { dirty, saving };
        drafts.add(draft);
        return () => { drafts.delete(draft); };
    }, [drafts, dirty, saving]);
}
