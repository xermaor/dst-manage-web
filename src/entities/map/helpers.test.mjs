import test from 'node:test';
import assert from 'node:assert/strict';
import {
    mapDimensionsText,
    pickMapWorld,
    worldMapImageUrl,
} from './helpers.ts';

test('pickMapWorld prefers valid request, then current world, then single world', () => {
    assert.equal(pickMapWorld(['Master', 'Caves'], 'Caves', 'Master'), 'Caves');
    assert.equal(pickMapWorld(['Master', 'Caves'], 'Deleted', 'Caves'), 'Caves');
    assert.equal(pickMapWorld(['Master', 'Caves'], undefined, 'Master'), 'Master');
    assert.equal(pickMapWorld(['Master', 'Caves'], null, null), '');
    assert.equal(pickMapWorld(['Master'], undefined, undefined), 'Master');
    assert.equal(pickMapWorld([], 'Master', 'Master'), '');
    assert.equal(pickMapWorld(['', '  '], undefined, undefined), '');
    assert.equal(pickMapWorld(['Master', 'Caves'], '  Caves  ', 'Master'), 'Caves');
});

test('worldMapImageUrl encodes uuid and cache-busting version', () => {
    assert.equal(
        worldMapImageUrl('Master', '123-456'),
        '/api/v2/worlds/Master/map/image?v=123-456',
    );
    assert.equal(worldMapImageUrl('Caves'), '/api/v2/worlds/Caves/map/image');
    assert.equal(
        worldMapImageUrl('a b/c', 'v 1'),
        '/api/v2/worlds/a%20b%2Fc/map/image?v=v%201',
    );
    assert.equal(worldMapImageUrl('', '1'), '');
    assert.equal(worldMapImageUrl('Master', '  '), '/api/v2/worlds/Master/map/image');
});

test('mapDimensionsText handles invalid and fractional values', () => {
    assert.equal(mapDimensionsText(2, 3), '2 × 3');
    assert.equal(mapDimensionsText(2.9, 3.1), '2 × 3');
    assert.equal(mapDimensionsText(0, 3), '—');
    assert.equal(mapDimensionsText(3, -1), '—');
    assert.equal(mapDimensionsText(Number.NaN, 3), '—');
});

