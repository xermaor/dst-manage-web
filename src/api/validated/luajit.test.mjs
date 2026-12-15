import test from 'node:test';
import assert from 'node:assert/strict';
import {
    luaJitReleaseListSchema,
    luaJitReleaseSchema,
    luaJitStatusSchema,
} from '../../lib/schemas/luajit.ts';

test('luaJitStatusSchema parses the luajit.Status response shape', () => {
    const parsed = luaJitStatusSchema.parse({
        supported: true,
        reason: '',
        installed: true,
        version: '2.1.0',
        directory: '/opt/dst/bin64',
        files: [
            'dontstarve_dedicated_server_nullrenderer_x64_luajit',
            'libluajit-5.1.so.2',
        ],
        installedAt: '2026-12-16T02:00:00Z',
        bin: 100,
        mode: 'luajit',
        unexpected: 'kept by loose schema',
    });

    assert.equal(parsed.supported, true);
    assert.equal(parsed.installed, true);
    assert.equal(parsed.version, '2.1.0');
    assert.equal(parsed.directory, '/opt/dst/bin64');
    assert.deepEqual(parsed.files, [
        'dontstarve_dedicated_server_nullrenderer_x64_luajit',
        'libluajit-5.1.so.2',
    ]);
    assert.equal(parsed.installedAt, '2026-12-16T02:00:00Z');
    assert.equal(parsed.bin, 100);
    assert.equal(parsed.mode, 'luajit');
    assert.equal(parsed.unexpected, 'kept by loose schema');
});

test('luaJitStatusSchema applies defaults for omitted optional fields', () => {
    const parsed = luaJitStatusSchema.parse({});

    assert.deepEqual(parsed, {
        supported: false,
        reason: '',
        installed: false,
        version: '',
        directory: '',
        files: [],
        installedAt: null,
        bin: 0,
        mode: '',
    });
});

test('luaJitReleaseSchema parses release manifest fields', () => {
    const sha256 = 'a'.repeat(64);
    const parsed = luaJitReleaseSchema.parse({
        id: 'linux-x64-2.1.0',
        version: '2.1.0',
        channel: 'stable',
        url: 'https://example.com/luajit-2.1.0.zip',
        sha256,
        size: 123456,
        cached: true,
        source: 'cache',
    });

    assert.deepEqual(parsed, {
        id: 'linux-x64-2.1.0',
        version: '2.1.0',
        channel: 'stable',
        url: 'https://example.com/luajit-2.1.0.zip',
        sha256,
        size: 123456,
        cached: true,
        source: 'cache',
    });
});

test('luaJitReleaseSchema applies defaults for omitted optional manifest fields', () => {
    const parsed = luaJitReleaseSchema.parse({
        id: 'local-1',
        sha256: 'b'.repeat(64),
    });

    assert.equal(parsed.id, 'local-1');
    assert.equal(parsed.version, '');
    assert.equal(parsed.channel, '');
    assert.equal(parsed.url, undefined);
    assert.equal(parsed.sha256, 'b'.repeat(64));
    assert.equal(parsed.size, 0);
    assert.equal(parsed.cached, false);
    assert.equal(parsed.source, undefined);
});

test('luaJitReleaseListSchema parses a releases array from the manifest envelope', () => {
    const sha = 'c'.repeat(64);
    const parsed = luaJitReleaseListSchema.parse([
        {
            id: 'one',
            version: '1.0.0',
            channel: 'upstream',
            url: 'https://example.com/one.zip',
            sha256: sha,
            size: 10,
            cached: false,
            source: 'upstream',
        },
        {
            id: 'cache-' + sha.slice(0, 12),
            version: '1.0.0',
            channel: 'local',
            sha256: sha,
            cached: true,
            source: 'local',
        },
    ]);

    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].url, 'https://example.com/one.zip');
    assert.equal(parsed[1].channel, 'local');
    assert.equal(parsed[1].cached, true);
});
