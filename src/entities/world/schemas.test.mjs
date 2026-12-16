import test from 'node:test';
import assert from 'node:assert/strict';
import { worldSchema } from './schemas.ts';

test('world schema preserves per-world runtime mode fields', () => {
    const parsed = worldSchema.parse({
        uuid: 'Master',
        runtimeMode: 'luajit',
        lastRuntimeMode: 'game',
        actualMode: 'luajit',
    });
    assert.equal(parsed.runtimeMode, 'luajit');
    assert.equal(parsed.lastRuntimeMode, 'game');
    assert.equal(parsed.actualMode, 'luajit');

    const missing = worldSchema.parse({ uuid: 'Caves' });
    assert.equal(missing.runtimeMode, 'game');
    assert.equal(missing.lastRuntimeMode, '');
    assert.equal(missing.actualMode, null);
});
