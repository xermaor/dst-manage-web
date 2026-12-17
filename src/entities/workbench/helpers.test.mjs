import test from 'node:test';
import assert from 'node:assert/strict';
import {
    extractQuotedPrefabIds,
    filterPrefabs,
    matchesPrefab,
    prefabDisplayName,
    prefabSearchText,
    prefabTypeLabel,
} from './helpers.ts';

const items = [
    { id: 'twigs', nameZhCN: '树枝', nameEn: 'Twigs', type: 'item', imageUrl: '' },
    { id: 'axe', nameZhCN: '斧头', nameEn: 'Axe', type: 'equipment', imageUrl: '' },
    { id: 'meatballs', nameZhCN: '肉丸', nameEn: 'Meatballs', type: 'food', imageUrl: '' },
    { id: 'spider', nameZhCN: '蜘蛛', nameEn: 'Spider', type: 'creature', imageUrl: '' },
    { id: 'log', nameZhCN: '木头', nameEn: 'Log', type: 'item', imageUrl: '' },
];

test('prefabSearchText and matchesPrefab search id, Chinese and English names', () => {
    assert.match(prefabSearchText(items[0]), /twigs/);
    assert.match(prefabSearchText(items[0]), /树枝/);
    assert.equal(matchesPrefab(items[0], 'tw'), true);
    assert.equal(matchesPrefab(items[0], '树'), true);
    assert.equal(matchesPrefab(items[0], 'spider'), false);
    assert.equal(matchesPrefab(items[0], '  '), true);
});

test('filterPrefabs ranks exact and prefix matches before contains matches', () => {
    const byChinese = filterPrefabs(items, '肉丸');
    assert.equal(byChinese[0].id, 'meatballs');
    const byIdPrefix = filterPrefabs(items, 'ax');
    assert.deepEqual(byIdPrefix.map((item) => item.id), ['axe']);
    const contains = filterPrefabs(items, 'og');
    assert.equal(contains[0].id, 'log');
    const none = filterPrefabs(items, 'no-such-prefab');
    assert.deepEqual(none, []);
});

test('filterPrefabs can restrict entity types for item pickers', () => {
    const giveable = filterPrefabs(items, '', ['item', 'equipment', 'food', 'other']);
    assert.deepEqual(giveable.map((item) => item.id), ['twigs', 'axe', 'meatballs', 'log']);
    assert.equal(giveable.some((item) => item.id === 'spider'), false);
});

test('extractQuotedPrefabIds finds quoted Lua prefab arguments without duplicates', () => {
    const text = `c_give("twigs", 2); c_spawn('spider'); c_give("twigs")`;
    assert.deepEqual(extractQuotedPrefabIds(text), ['twigs', 'spider']);
    assert.deepEqual(extractQuotedPrefabIds('c_save()'), []);
});

test('prefabDisplayName and prefabTypeLabel provide readable labels', () => {
    assert.equal(prefabDisplayName(items[0]), '树枝 (Twigs)');
    assert.equal(prefabDisplayName({ id: 'custom', nameZhCN: '', nameEn: '' }), 'custom');
    assert.equal(prefabTypeLabel('equipment'), '装备');
    assert.equal(prefabTypeLabel('unknown'), 'unknown');
    assert.equal(prefabTypeLabel(''), '');
});
