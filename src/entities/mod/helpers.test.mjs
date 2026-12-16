import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildCatalogQuery,
    buildModSearchQuery,
    buildSubscribedModsQuery,
    formatModTime,
    isIdempotencyKeyError,
    modStatus,
    modStatusMeta,
    normalizeCatalogModId,
} from './helpers.ts';

test('modStatus maps installed, updatable and missing mods', () => {
    assert.equal(modStatus({ modId: '12345', update: false }), 'installed');
    assert.equal(modStatus({ modId: '12345', update: true }), 'update-available');
    assert.equal(modStatus({ modId: '', update: true }), 'missing');
    assert.equal(modStatus(null), 'missing');
    assert.equal(modStatus(undefined), 'missing');
});

test('modStatusMeta returns Chinese labels and tones', () => {
    assert.deepEqual(modStatusMeta({ modId: '1', update: false }), {
        status: 'installed',
        label: '已安装',
        tone: 'success',
    });
    assert.deepEqual(modStatusMeta({ modId: '1', update: true }), {
        status: 'update-available',
        label: '有可用更新',
        tone: 'warning',
    });
    assert.equal(modStatusMeta({ modId: ' ', update: false }).status, 'missing');
});

test('buildSubscribedModsQuery uses local filter param and updatable flag', () => {
    assert.deepEqual(
        buildSubscribedModsQuery({ page: 2, pageSize: 10, filter: '  status ', updatable: true }),
        { page: 2, pageSize: 10, filter: 'status', updatable: 'true' },
    );
    assert.deepEqual(
        buildSubscribedModsQuery({ page: 0, pageSize: 0, filter: '   ', updatable: false }),
        { page: 1, pageSize: 20 },
    );
});

test('buildModSearchQuery trims query and fills defaults', () => {
    assert.deepEqual(
        buildModSearchQuery({ q: '  base ', page: 1, pageSize: 12 }),
        { page: 1, pageSize: 12, sort: 'hot', lang: 'zh', q: 'base' },
    );
    assert.deepEqual(
        buildModSearchQuery({ q: '  ', page: 0, pageSize: -1, sort: 'new', lang: 'en' }),
        { page: 1, pageSize: 20, sort: 'new', lang: 'en' },
    );
});

test('buildCatalogQuery maps optional filters', () => {
    assert.deepEqual(
        buildCatalogQuery({ q: ' farm ', category: 'gameplay', installed: false, updateAvailable: true }),
        { q: 'farm', category: 'gameplay', installed: false, updateAvailable: true },
    );
    assert.deepEqual(buildCatalogQuery({ q: '  ' }), {});
});

test('normalizeCatalogModId strips workshop prefix', () => {
    assert.equal(normalizeCatalogModId('workshop-12345'), '12345');
    assert.equal(normalizeCatalogModId(' 12345 '), '12345');
    assert.equal(normalizeCatalogModId(''), '');
});

test('isIdempotencyKeyError detects missing key server error', () => {
    assert.equal(
        isIdempotencyKeyError({
            status: 400,
            errorCode: 'ERR_INVALID_REQUEST',
            message: '缺少或无效的 Idempotency-Key 请求头',
        }),
        true,
    );
    assert.equal(isIdempotencyKeyError({ status: 400, message: 'modId 不能为空' }), false);
    assert.equal(isIdempotencyKeyError({ status: 500, message: 'Idempotency-Key' }), false);
    assert.equal(isIdempotencyKeyError('Idempotency-Key'), false);
});

test('formatModTime converts unix seconds, milliseconds and invalid values', () => {
    const seconds = Math.floor(new Date(2025, 10, 12, 13, 14, 15).getTime() / 1000);
    assert.equal(formatModTime(seconds), '2025-11-12 13:14:15');
    assert.equal(formatModTime(new Date(2025, 10, 12, 13, 14, 15).getTime()), '2025-11-12 13:14:15');
    assert.equal(formatModTime(0), '—');
    assert.equal(formatModTime(null), '—');
    assert.equal(formatModTime(''), '—');
});
