import test from 'node:test';
import assert from 'node:assert/strict';
import {
    fleetAgentSchema,
    fleetClusterStatusSchema,
} from '../../lib/schemas/fleet.ts';

test('fleetAgentSchema parses agent view without token', () => {
    const parsed = fleetAgentSchema.parse({
        id: 3,
        name: 'node-a',
        baseUrl: 'https://node-a.example.com',
        enabled: true,
        hasToken: true,
        lastStatus: 'online',
        lastError: '',
        lastSeen: '2026-12-16T10:00:00Z',
        createdAt: '2026-12-15T10:00:00Z',
        updatedAt: '2026-12-16T10:00:00Z',
    });
    assert.equal(parsed.id, 3);
    assert.equal(parsed.hasToken, true);
    assert.equal(parsed.lastSeen, '2026-12-16T10:00:00Z');
});

test('fleetClusterStatusSchema parses agent status', () => {
    const parsed = fleetClusterStatusSchema.parse({
        version: '1.0.0',
        clusterName: 'Cluster_1',
        levels: [
            { uuid: 'Master', name: 'Master', isMaster: true, running: true },
            { uuid: 'Caves', name: 'Caves', isMaster: false, running: false, error: 'stopped' },
        ],
        time: '2026-12-16T10:00:00Z',
    });
    assert.equal(parsed.levels.length, 2);
    assert.equal(parsed.levels[0].running, true);
    assert.equal(parsed.levels[1].error, 'stopped');
});

test('fleet schema defaults missing optional fields', () => {
    const parsed = fleetClusterStatusSchema.parse({});
    assert.deepEqual(parsed.levels, []);
    assert.equal(parsed.version, '');
});
