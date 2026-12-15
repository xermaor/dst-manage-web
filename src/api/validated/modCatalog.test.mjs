import test from 'node:test';
import assert from 'node:assert/strict';
import {
    modCatalogInstallResultSchema,
    modCatalogResultSchema,
} from '../../lib/schemas/modCatalog.ts';

test('modCatalogResultSchema parses catalog entries and defaults', () => {
    const parsed = modCatalogResultSchema.parse({
        entries: [
            {
                modId: '378160973',
                name: 'Global Positions',
                category: 'cooperation',
                tags: ['map'],
                installed: true,
                updateAvailable: false,
                source: 'builtin',
            },
            {
                modId: '2071037011',
                name: 'Remote Mod',
            },
        ],
        warnings: ['remote refresh failed'],
        generatedAt: '2026-12-16T10:00:00Z',
    });
    assert.equal(parsed.entries.length, 2);
    assert.equal(parsed.entries[1].source, '');
    assert.deepEqual(parsed.entries[1].tags, []);
    assert.equal(parsed.warnings[0], 'remote refresh failed');
});

test('modCatalogInstallResultSchema parses install response', () => {
    const parsed = modCatalogInstallResultSchema.parse({
        modId: 'local-catalog-mod',
        name: 'Local Catalog Mod',
        installed: true,
    });
    assert.equal(parsed.modId, 'local-catalog-mod');
    assert.equal(parsed.installed, true);
});
