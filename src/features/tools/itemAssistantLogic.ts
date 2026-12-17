import type { WorkbenchPrefab } from '../../entities/workbench/schemas.ts';

export const ITEM_PAGE_SIZE = 60;
export const MAX_GIVE_ITEMS = 10;
export const MAX_ITEM_AMOUNT = 100;
export const MAX_CHARACTER_SUPPLY_COUNT = 40;
export const ASSISTANT_PREFS_KEY = 'dst-item-assistant-prefs';
export const MAX_RECENT_ITEMS = 200;
export const MAX_FAVORITE_ITEMS = 200;

export const ITEM_CATEGORIES = ['all', 'item', 'food', 'equipment', 'other'] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ITEM_SORTS = ['smart', 'recent', 'name'] as const;
export type ItemSort = (typeof ITEM_SORTS)[number];

const PREFAB_RE = /^[a-z0-9_]{1,64}$/;
const GIVE_TYPES = new Set(['item', 'food', 'equipment', 'other']);

export interface AssistantPrefs {
    favorites: string[];
    recent: string[];
}

export interface ItemCatalogQuery {
    query: string;
    category: ItemCategory;
    sort: ItemSort;
    favorites: readonly string[];
    recent: readonly string[];
}

export interface CartEntry {
    prefab: string;
    amount: number;
}

export const CHARACTER_SUPPLY_ORDER = [
    'wilson', 'willow', 'wolfgang', 'wendy', 'wx78', 'wickerbottom', 'woodie', 'wes',
    'waxwell', 'wathgrithr', 'webber', 'winona', 'warly', 'wortox', 'wormwood', 'wurt', 'walter', 'wanda',
] as const;

export const CHARACTER_SUPPLIES: Record<string, readonly string[]> = {
    wilson: ['beardhair'],
    willow: ['willow_ember', 'lighter', 'bernie_inactive'],
    wolfgang: ['dumbbell'],
    wendy: ['abigail_flower'],
    wx78: ['gears'],
    wickerbottom: ['papyrus'],
    woodie: ['monstermeat', 'log'],
    wes: ['balloon', 'balloonspeed', 'balloonparty'],
    waxwell: ['nightmarefuel'],
    wathgrithr: ['wathgrithrhat', 'spear_wathgrithr'],
    webber: ['silk', 'spidereggsack', 'monstermeat'],
    winona: ['winona_catapult_item', 'winona_spotlight_item', 'winona_battery_high_item', 'bluegem', 'sewing_tape', 'purebrilliance', 'horrorfuel'],
    warly: ['portablecookpot_item', 'voltgoatjelly', 'glowberrymousse', 'spice_sugar', 'spice_salt', 'spice_chili', 'spice_garlic'],
    wortox: ['wortox_soul', 'bee', 'panflute', 'wortox_souljar', 'killerbee', 'wortox_nabbag'],
    wormwood: ['livinglog'],
    wurt: ['merm', 'mermguard', 'mermking'],
    walter: ['slingshot', 'slingshotammo_rock'],
    wanda: ['nightmarefuel', 'pocketwatch_heal'],
};

export function isValidPrefab(value: string): boolean {
    return PREFAB_RE.test(value);
}

export function isValidPrefabAmount(value: number): boolean {
    return Number.isInteger(value) && value >= 1 && value <= MAX_ITEM_AMOUNT;
}

export function isValidCharacterSupplyCount(value: number): boolean {
    return Number.isInteger(value) && value >= 1 && value <= MAX_CHARACTER_SUPPLY_COUNT;
}

export function isGiveableType(type: string): boolean {
    return GIVE_TYPES.has(type);
}

export function itemCategory(item: Pick<WorkbenchPrefab, 'type'>): Exclude<ItemCategory, 'all'> {
    const type = item.type.trim().toLowerCase();
    if (type === 'item' || type === 'food' || type === 'equipment') return type;
    return 'other';
}

export function itemDisplayName(item: Pick<WorkbenchPrefab, 'id' | 'nameZhCN' | 'nameEn'>): string {
    return item.nameZhCN.trim() || item.nameEn.trim() || item.id;
}

export function itemSearchText(item: Pick<WorkbenchPrefab, 'id' | 'nameZhCN' | 'nameEn'>): string {
    return `${item.id} ${item.nameZhCN} ${item.nameEn}`.toLowerCase();
}

export function itemCategoryCounts(items: readonly WorkbenchPrefab[]): Record<ItemCategory, number> {
    const counts: Record<ItemCategory, number> = { all: 0, item: 0, food: 0, equipment: 0, other: 0 };
    for (const item of items) {
        if (!isGiveableType(item.type)) continue;
        counts.all++;
        counts[itemCategory(item)]++;
    }
    return counts;
}

function matchScore(item: WorkbenchPrefab, term: string): number {
    if (!term) return 0;
    const id = item.id.toLowerCase();
    const zh = item.nameZhCN.toLowerCase();
    const en = item.nameEn.toLowerCase();
    if (id === term || zh === term || en === term) return 0;
    if (id.startsWith(term) || zh.startsWith(term) || en.startsWith(term)) return 1;
    if (id.includes(term) || zh.includes(term) || en.includes(term)) return 2;
    return -1;
}

function compareNames(a: WorkbenchPrefab, b: WorkbenchPrefab): number {
    return itemDisplayName(a).localeCompare(itemDisplayName(b)) || a.id.localeCompare(b.id);
}

export function queryItemCatalog(
    items: readonly WorkbenchPrefab[],
    options: ItemCatalogQuery,
): WorkbenchPrefab[] {
    const term = options.query.trim().toLowerCase();
    const favoriteOrder = new Map(options.favorites.map((id, index) => [id, index]));
    const recentOrder = new Map(options.recent.map((id, index) => [id, index]));
    const filtered: Array<{ item: WorkbenchPrefab; score: number }> = [];
    for (const item of items) {
        if (!isGiveableType(item.type)) continue;
        if (options.category !== 'all' && itemCategory(item) !== options.category) continue;
        const score = matchScore(item, term);
        if (term && score < 0) continue;
        filtered.push({ item, score });
    }
    const sort = options.sort;
    filtered.sort((a, b) => {
        if (sort === 'name') return compareNames(a.item, b.item);
        if (sort === 'recent') {
            const ar = recentOrder.get(a.item.id);
            const br = recentOrder.get(b.item.id);
            if (ar !== undefined && br !== undefined) return ar - br;
            if (ar !== undefined) return -1;
            if (br !== undefined) return 1;
            return compareNames(a.item, b.item);
        }
        if (term && a.score !== b.score) return a.score - b.score;
        const af = favoriteOrder.get(a.item.id);
        const bf = favoriteOrder.get(b.item.id);
        if (af !== undefined && bf === undefined) return -1;
        if (bf !== undefined && af === undefined) return 1;
        const ar = recentOrder.get(a.item.id);
        const br = recentOrder.get(b.item.id);
        if (ar !== undefined && br !== undefined && ar !== br) return ar - br;
        if (ar !== undefined && br === undefined) return -1;
        if (br !== undefined && ar === undefined) return 1;
        if (a.score !== b.score) return a.score - b.score;
        return compareNames(a.item, b.item);
    });
    return filtered.map((entry) => entry.item);
}

export function paginateItems<T>(items: readonly T[], page: number, pageSize = ITEM_PAGE_SIZE): {
    items: T[];
    page: number;
    pageCount: number;
    total: number;
} {
    const total = items.length;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
    const start = (current - 1) * pageSize;
    return {
        items: items.slice(start, start + pageSize),
        page: current,
        pageCount,
        total,
    };
}

function cleanIds(value: unknown, limit: number): string[] {
    if (!Array.isArray(value)) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const raw of value) {
        if (typeof raw !== 'string') continue;
        const id = raw.trim();
        if (!id || !isValidPrefab(id) || seen.has(id)) continue;
        seen.add(id);
        out.push(id);
        if (out.length >= limit) break;
    }
    return out;
}

export function readAssistantPrefs(
    storage?: Pick<Storage, 'getItem'>,
): AssistantPrefs {
    const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!target) return { favorites: [], recent: [] };
    try {
        const raw = target.getItem(ASSISTANT_PREFS_KEY);
        if (!raw) return { favorites: [], recent: [] };
        const parsed = JSON.parse(raw) as Partial<AssistantPrefs>;
        return {
            favorites: cleanIds(parsed.favorites, MAX_FAVORITE_ITEMS),
            recent: cleanIds(parsed.recent, MAX_RECENT_ITEMS),
        };
    } catch {
        return { favorites: [], recent: [] };
    }
}

export function writeAssistantPrefs(
    prefs: AssistantPrefs,
    storage?: Pick<Storage, 'setItem'>,
): void {
    const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!target) return;
    try {
        target.setItem(ASSISTANT_PREFS_KEY, JSON.stringify({
            favorites: cleanIds(prefs.favorites, MAX_FAVORITE_ITEMS),
            recent: cleanIds(prefs.recent, MAX_RECENT_ITEMS),
        }));
    } catch {
        // Private mode or disabled storage is non-fatal for favorites/history.
    }
}

export function toggleFavoriteId(prefs: AssistantPrefs, prefab: string): AssistantPrefs {
    if (!isValidPrefab(prefab)) return prefs;
    const exists = prefs.favorites.includes(prefab);
    return {
        favorites: exists
            ? prefs.favorites.filter((id) => id !== prefab)
            : [prefab, ...prefs.favorites].slice(0, MAX_FAVORITE_ITEMS),
        recent: prefs.recent,
    };
}

export function rememberRecentId(prefs: AssistantPrefs, prefab: string): AssistantPrefs {
    if (!isValidPrefab(prefab)) return prefs;
    return {
        favorites: prefs.favorites,
        recent: [prefab, ...prefs.recent.filter((id) => id !== prefab)].slice(0, MAX_RECENT_ITEMS),
    };
}

export function suppliesForCharacter(character?: string | null): readonly string[] {
    const key = (character ?? '').trim().toLowerCase();
    if (!key) return [];
    if (CHARACTER_SUPPLIES[key]) return CHARACTER_SUPPLIES[key];
    // Wigfrid is exposed as wathgrithr by the game; accept the common alias defensively.
    if (key === 'wigfrid') return CHARACTER_SUPPLIES.wathgrithr;
    return [];
}

export function isCharacterSupplyAllowed(character: string, prefab: string): boolean {
    return suppliesForCharacter(character).includes(prefab);
}

export function buildGiveItemParams(prefab: string, amount: number): { prefab: string; amount: number } | null {
    if (!isValidPrefab(prefab) || !isValidPrefabAmount(amount)) return null;
    return { prefab, amount };
}

export function buildGiveItemsParams(cart: readonly CartEntry[]): { items: CartEntry[] } | null {
    if (cart.length === 0 || cart.length > MAX_GIVE_ITEMS) return null;
    const seen = new Set<string>();
    const items: CartEntry[] = [];
    for (const entry of cart) {
        if (!isValidPrefab(entry.prefab) || !isValidPrefabAmount(entry.amount) || seen.has(entry.prefab)) return null;
        seen.add(entry.prefab);
        items.push({ prefab: entry.prefab, amount: entry.amount });
    }
    return { items };
}

export function buildCharacterSupplyParams(character: string, prefab: string, count: number): {
    character: string;
    prefab: string;
    count: number;
} | null {
    if (!isCharacterSupplyAllowed(character, prefab) || !isValidCharacterSupplyCount(count)) return null;
    return { character, prefab, count };
}

export function addCartEntry(cart: readonly CartEntry[], prefab: string, amount: number): CartEntry[] | null {
    if (!isValidPrefab(prefab) || !isValidPrefabAmount(amount)) return null;
    const existing = cart.find((entry) => entry.prefab === prefab);
    if (existing) {
        const nextAmount = existing.amount + amount;
        if (!isValidPrefabAmount(nextAmount)) return null;
        return cart.map((entry) => entry.prefab === prefab ? { ...entry, amount: nextAmount } : entry);
    }
    if (cart.length >= MAX_GIVE_ITEMS) return null;
    return [...cart, { prefab, amount }];
}

export function updateCartAmount(cart: readonly CartEntry[], prefab: string, amount: number): CartEntry[] {
    if (!isValidPrefabAmount(amount)) return [...cart];
    return cart.map((entry) => entry.prefab === prefab ? { ...entry, amount } : entry);
}

export function removeCartEntry(cart: readonly CartEntry[], prefab: string): CartEntry[] {
    return cart.filter((entry) => entry.prefab !== prefab);
}
