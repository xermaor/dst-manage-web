import test from 'node:test';
import assert from 'node:assert/strict';
import { levelStatusListSchema, processStatSchema } from './game.ts';

test('processStatSchema coerces string process stats to numbers', () => {
    const parsed = processStatSchema.parse({
        RSS: '5120',
        VSZ: '102400',
        memUage: '1.5',
        cpuUage: '0.8',
    });

    assert.deepEqual(parsed, {
        RSS: 5120,
        VSZ: 102400,
        memUage: 1.5,
        cpuUage: 0.8,
    });
});

test('processStatSchema accepts numeric stats and blank values from stopped worlds', () => {
    assert.deepEqual(processStatSchema.parse({ RSS: 1024, cpuUage: 2 }), {
        RSS: 1024,
        cpuUage: 2,
    });

    assert.deepEqual(
        processStatSchema.parse({ RSS: '', VSZ: '', memUage: '', cpuUage: '' }),
        { RSS: 0, VSZ: 0, memUage: 0, cpuUage: 0 },
    );
});

test('processStatSchema rejects non-numeric process stats', () => {
    assert.throws(() => processStatSchema.parse({ RSS: 'not-a-number' }));
});

test('levelStatusListSchema parses the /api/game/8level/status response shape', () => {
    const payload = [
        {
            uuid: 'Master',
            levelName: 'Master',
            status: true,
            isMaster: true,
            runVersion: 123,
            leveldataoverride: '',
            modoverrides: '',
            Ps: {
                RSS: '4096',
                VSZ: '8192',
                memUage: '3.2',
                cpuUage: '1.4',
            },
            serverIni: { server_port: 10999 },
        },
        {
            uuid: 'Caves',
            levelName: 'Caves',
            status: false,
            isMaster: false,
            runVersion: 0,
            leveldataoverride: '',
            modoverrides: '',
            Ps: {
                RSS: '',
                VSZ: '',
                memUage: '',
                cpuUage: '',
            },
            serverIni: { server_port: 11000 },
        },
    ];

    const parsed = levelStatusListSchema.parse(payload);

    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].Ps?.RSS, 4096);
    assert.equal(parsed[0].Ps?.cpuUage, 1.4);
    assert.equal(parsed[1].status, false);
    assert.equal(parsed[1].Ps?.RSS, 0);
});
