import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, buildQuery, generateIdempotencyKey, legacyRequest } from './http.ts';

test('buildQuery keeps primitives and skips undefined/null', () => {
    assert.equal(
        buildQuery({ a: 1, b: 'hello world', c: undefined, d: null, e: true, f: 0 }),
        'a=1&b=hello%20world&e=true&f=0',
    );
    assert.equal(buildQuery({}), '');
    assert.equal(buildQuery(undefined), '');
    assert.equal(buildQuery({ 'a b': 'x&y=z' }), 'a%20b=x%26y%3Dz');
});

test('generateIdempotencyKey returns unique non-empty keys', () => {
    const first = generateIdempotencyKey();
    const second = generateIdempotencyKey();
    assert.equal(typeof first, 'string');
    assert.ok(first.length > 0);
    assert.notEqual(first, second);
});

test('ApiError exposes v2 error fields', () => {
    const error = new ApiError('conflict', {
        status: 409,
        errorCode: 'ERR_GAME_RUNNING',
        details: { worlds: ['Master'] },
        requestId: 'req-1',
    });
    assert.ok(error instanceof Error);
    assert.equal(error.name, 'ApiError');
    assert.equal(error.status, 409);
    assert.equal(error.errorCode, 'ERR_GAME_RUNNING');
    assert.deepEqual(error.details, { worlds: ['Master'] });
    assert.equal(error.requestId, 'req-1');
    assert.equal(error.message, 'conflict');
});

test('legacyRequest returns envelope data on success', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
        new Response(JSON.stringify({ code: 200, msg: 'success', data: { username: 'admin' } }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    try {
        const user = await legacyRequest('/api/user');
        assert.deepEqual(user, { username: 'admin' });
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('legacyRequest maps non-200 envelope code to ApiError', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
        new Response(JSON.stringify({ code: 400, msg: 'is not first', data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    try {
        await assert.rejects(
            legacyRequest('/api/init'),
            (error) =>
                error instanceof ApiError &&
                error.status === 400 &&
                error.errorCode === 'ERR_HTTP_400' &&
                error.message === 'is not first',
        );
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('legacyRequest maps HTTP failure to ApiError with status text', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
        new Response('upstream failed', { status: 502, statusText: 'Bad Gateway' });
    try {
        await assert.rejects(
            legacyRequest('/api/user'),
            (error) =>
                error instanceof ApiError &&
                error.status === 502 &&
                error.errorCode === 'ERR_HTTP_502' &&
                error.message === 'Bad Gateway',
        );
    } finally {
        globalThis.fetch = originalFetch;
    }
});
