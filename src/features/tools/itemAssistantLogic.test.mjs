import test from 'node:test';
import assert from 'node:assert/strict';
import {
    addCartEntry,
    buildCharacterSupplyParams,
    buildGiveItemParams,
    buildGiveItemsParams,
    itemCategoryCounts,
    paginateItems,
    queryItemCatalog,
    readAssistantPrefs,
    rememberRecentId,
    removeCartEntry,
    suppliesForCharacter,
    toggleFavoriteId,
    writeAssistantPrefs,
} from './itemAssistantLogic.ts';

const items = [
    { id: 'twigs', nameZhCN: '树枝', nameEn: 'Twigs', type: 'item', imageUrl: '' },
    { id: 'log', nameZhCN: '木头', nameEn: 'Log', type: 'item', imageUrl: '' },
    { id: 'berries', nameZhCN: '浆果', nameEn: 'Berries', type: 'food', imageUrl: '' },
    { id: 'spear', nameZhCN: '长矛', nameEn: 'Spear', type: 'equipment', imageUrl: '' },
    { id: 'butterfly', nameZhCN: '蝴蝶', nameEn: 'Butterfly', type: 'creature', imageUrl: '' },
    { id: 'placeholder', nameZhCN: '', nameEn: '', type: 'other', imageUrl: '' },
];

test('item catalog only exposes giveable types with category counts', () => {
    assert.deepEqual(itemCategoryCounts(items), { all: 5, item: 2, food: 1, equipment: 1, other: 1 });
});

test('queryItemCatalog searches Chinese, English and prefab, filtering by category', () => {
    assert.deepEqual(queryItemCatalog(items, { query: '树枝', category: 'all', sort: 'smart', favorites: [], recent: [] }).map((i) => i.id), ['twigs']);
    assert.deepEqual(queryItemCatalog(items, { query: 'Twigs', category: 'all', sort: 'smart', favorites: [], recent: [] }).map((i) => i.id), ['twigs']);
    assert.deepEqual(queryItemCatalog(items, { query: 'tw', category: 'all', sort: 'smart', favorites: [], recent: [] }).map((i) => i.id), ['twigs']);
    assert.deepEqual(queryItemCatalog(items, { query: '', category: 'food', sort: 'smart', favorites: [], recent: [] }).map((i) => i.id), ['berries']);
    assert.deepEqual(queryItemCatalog(items, { query: '', category: 'all', sort: 'smart', favorites: [], recent: [] }).some((i) => i.id === 'butterfly'), false);
});

test('queryItemCatalog sorts by favorites/recent/name and prioritizes exact match while searching', () => {
    const options = { query: '', category: 'all', sort: 'smart', favorites: ['spear'], recent: ['log'] };
    assert.equal(queryItemCatalog(items, options)[0].id, 'spear');
    assert.equal(queryItemCatalog(items, options)[1].id, 'log');
    assert.equal(queryItemCatalog(items, { ...options, query: 'log', favorites: ['twigs'] })[0].id, 'log');
    assert.equal(queryItemCatalog(items, { ...options, sort: 'recent' })[0].id, 'log');
    const names = queryItemCatalog(items, { ...options, sort: 'name' }).map((i) => i.id);
    assert.equal(names.length, 5);
    assert.equal(names.includes('placeholder'), true);
});

test('paginateItems clamps pages and slices 60 entries per page', () => {
    const list = Array.from({ length: 125 }, (_, index) => index);
    assert.deepEqual(paginateItems(list, 1).items.length, 60);
    assert.deepEqual(paginateItems(list, 2).items.length, 60);
    assert.deepEqual(paginateItems(list, 99).page, 3);
    assert.deepEqual(paginateItems(list, 3).items.length, 5);
    assert.deepEqual(paginateItems([], 1), { items: [], page: 1, pageCount: 1, total: 0 });
});

test('preferences persist favorites and recent items with sanitization', () => {
    const memory = new Map();
    const storage = {
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, value) => memory.set(key, value),
    };
    let prefs = readAssistantPrefs(storage);
    prefs = toggleFavoriteId(prefs, 'twigs');
    prefs = toggleFavoriteId(prefs, 'not valid');
    prefs = rememberRecentId(prefs, 'log');
    prefs = rememberRecentId(prefs, 'twigs');
    writeAssistantPrefs(prefs, storage);
    const loaded = readAssistantPrefs(storage);
    assert.deepEqual(loaded.favorites, ['twigs']);
    assert.deepEqual(loaded.recent, ['twigs', 'log']);
    assert.deepEqual(toggleFavoriteId(loaded, 'twigs').favorites, []);
});

test('character supplies and request builders follow server allowlists', () => {
    assert.deepEqual(suppliesForCharacter('willow'), ['willow_ember', 'lighter', 'bernie_inactive']);
    assert.deepEqual(suppliesForCharacter('wigfrid'), ['wathgrithrhat', 'spear_wathgrithr']);
    assert.deepEqual(suppliesForCharacter('unknown'), []);
    assert.deepEqual(buildGiveItemParams('twigs', 10), { prefab: 'twigs', amount: 10 });
    assert.equal(buildGiveItemParams('twigs', 0), null);
    assert.equal(buildGiveItemParams('Bad-Prefab', 1), null);
    assert.deepEqual(buildCharacterSupplyParams('willow', 'lighter', 2), { character: 'willow', prefab: 'lighter', count: 2 });
    assert.equal(buildCharacterSupplyParams('willow', 'gears', 2), null);
    assert.equal(buildCharacterSupplyParams('wilson', 'beardhair', 41), null);
});

test('cart operations enforce 10 distinct items and amount limits', () => {
    let cart = addCartEntry([], 'twigs', 20);
    assert.deepEqual(cart, [{ prefab: 'twigs', amount: 20 }]);
    cart = addCartEntry(cart, 'twigs', 30);
    assert.deepEqual(cart, [{ prefab: 'twigs', amount: 50 }]);
    assert.equal(addCartEntry(cart, 'twigs', 60), null);
    cart = addCartEntry(cart, 'log', 1);
    assert.deepEqual(buildGiveItemsParams(cart), { items: [{ prefab: 'twigs', amount: 50 }, { prefab: 'log', amount: 1 }] });
    assert.deepEqual(removeCartEntry(cart, 'twigs'), [{ prefab: 'log', amount: 1 }]);
    assert.equal(buildGiveItemsParams([]), null);
    assert.equal(buildGiveItemsParams(Array.from({ length: 11 }, (_, i) => ({ prefab: `item_${i}`, amount: 1 }))), null);
});
