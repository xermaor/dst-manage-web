import { tr } from '../../shared/i18n/tr.ts';
import type { WorkbenchPrefab } from './schemas.ts';

export const GIVE_ITEM_TYPES = ['item', 'equipment', 'food', 'other'] as const;

const TYPE_LABELS: Record<string, string> = {
    item: tr('物品'),
    equipment: tr('装备'),
    food: tr('食物'),
    creature: tr('生物'),
    boss: tr('Boss'),
    structure: tr('建筑'),
    nature: tr('自然'),
    other: tr('其他'),
};

export function prefabTypeLabel(type: string): string {
    if (!type) return '';
    return TYPE_LABELS[type] ?? type;
}

export function prefabDisplayName(item: Pick<WorkbenchPrefab, 'id' | 'nameZhCN' | 'nameEn'>): string {
    const zh = item.nameZhCN.trim();
    const en = item.nameEn.trim();
    if (zh && en && zh.toLowerCase() !== en.toLowerCase()) return `${zh} (${en})`;
    return zh || en || item.id;
}

export function prefabSearchText(item: Pick<WorkbenchPrefab, 'id' | 'nameZhCN' | 'nameEn'>): string {
    return `${item.id} ${item.nameZhCN} ${item.nameEn}`.toLowerCase();
}

export function matchesPrefab(item: Pick<WorkbenchPrefab, 'id' | 'nameZhCN' | 'nameEn'>, query: string): boolean {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return prefabSearchText(item).includes(term);
}

const QUOTED_PREFAB_RE = /["']([a-z0-9_]{1,64})["']/g;

export function extractQuotedPrefabIds(text: string): string[] {
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const match of text.matchAll(QUOTED_PREFAB_RE)) {
        const id = match[1];
        if (seen.has(id)) continue;
        seen.add(id);
        ids.push(id);
    }
    return ids;
}

export function filterPrefabs(
    items: readonly WorkbenchPrefab[],
    query: string,
    types?: readonly string[],
): WorkbenchPrefab[] {
    const allowed = types && types.length > 0 ? new Set(types) : null;
    const candidates = allowed ? items.filter((item) => allowed.has(item.type)) : items;
    const term = query.trim().toLowerCase();
    if (!term) return [...candidates];
    const scored: Array<{ item: WorkbenchPrefab; score: number }> = [];
    for (const item of candidates) {
        const id = item.id.toLowerCase();
        const zh = item.nameZhCN.toLowerCase();
        const en = item.nameEn.toLowerCase();
        let score = -1;
        if (id === term || zh === term || en === term) score = 0;
        else if (id.startsWith(term)) score = 1;
        else if (zh.startsWith(term) || en.startsWith(term)) score = 2;
        else if (id.includes(term)) score = 3;
        else if (zh.includes(term) || en.includes(term)) score = 4;
        if (score >= 0) scored.push({ item, score });
    }
    scored.sort((a, b) => a.score - b.score || a.item.id.localeCompare(b.item.id));
    return scored.map((entry) => entry.item);
}
