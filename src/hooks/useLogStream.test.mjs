import test from 'node:test';
import assert from 'node:assert/strict';
import { logStreamUrl } from './useLogStream.ts';

test('logStreamUrl skips connection when cluster or level is missing', () => {
    assert.equal(logStreamUrl('', 'Master'), null);
    assert.equal(logStreamUrl('Cluster_1', ''), null);
    assert.equal(logStreamUrl('', ''), null);
});

test('logStreamUrl encodes query parameters', () => {
    assert.equal(
        logStreamUrl('Cluster 1', 'Master/World'),
        '/api/game/log/stream?clusterName=Cluster%201&levelName=Master%2FWorld',
    );
});
