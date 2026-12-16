import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveWorld, switchWorldTarget } from './selection.ts';
import { workspaceLinks } from './links.ts';

const cave = { uuid: 'Caves 2', name: '地下', isMaster: false };
const surface = { uuid: 'Master', name: '地表', isMaster: true };
const worlds = [cave, surface];
const location = (path) => new URL(path, 'https://localhost/');

test('a world tool path owns its target; inactive and deleted links never fall through to the master', () => {
    const route = location(`${workspaceLinks.world(cave.uuid, 'console')}?world=Master`);
    assert.equal(resolveWorld(worlds, route, 'Master').currentWorld, cave);
    for (const path of ['/worlds/gone/config', '/mods?world=gone', '/mods?level=gone', '/tools/mod-selector?level=gone', '/world/map?uuid=gone']) {
        assert.deepEqual(resolveWorld(worlds, location(path), 'Master'), { currentWorld: undefined, invalidWorld: 'gone' });
    }
    assert.equal(resolveWorld(worlds, location('/worlds/%ZZ/config'), '').currentWorld, undefined);
    assert.equal(resolveWorld([], location('/room'), 'Master').currentWorld, undefined);
});

test('a workspace without a target recovers its last world or the master; old mod links accept names and UUIDs', () => {
    assert.equal(resolveWorld(worlds, location('/room'), cave.uuid).currentWorld, cave);
    assert.equal(resolveWorld(worlds, location('/room'), 'deleted').currentWorld, surface);
    assert.equal(resolveWorld([cave], location('/room'), '').currentWorld, cave);
    for (const path of ['/mods?level=地下', '/tools/mod-selector?level=地下', '/mods?level=Caves+2', workspaceLinks.mods(cave.uuid)]) {
        assert.equal(resolveWorld(worlds, location(path), 'Master').currentWorld, cave);
    }
});

test('an ambiguous legacy mod target must be resolved by UUID before editing', () => {
    const duplicates = [cave, { ...surface, name: cave.name }];
    assert.deepEqual(resolveWorld(duplicates, location('/tools/mod-selector?level=地下'), 'Master'),
        { currentWorld: undefined, invalidWorld: '地下' });
    assert.equal(resolveWorld(duplicates, location('/tools/mod-selector?level=地下&world=Caves+2'), 'Master').currentWorld, cave);
});

test('switching worlds keeps the operation and filters, not a player, aggregate scope or stale alias', () => {
    const switchToCaves = (path) => switchWorldTarget(location(path), cave.uuid);
    assert.equal(switchToCaves('/worlds/Master/logs?lines=200&world=Master'), '/worlds/Caves%202/logs?lines=200');
    assert.equal(switchToCaves('/mods/add/98?level=Master&tab=ugc'), '/mods/add/98?tab=ugc&world=Caves+2');
    assert.equal(switchToCaves('/tools/mod-selector?level=Master'), '/tools/mod-selector?world=Caves+2');
    assert.equal(switchToCaves('/players?tab=online&scope=all&kuId=KU_x&playerAction=kick'), '/players?tab=online&world=Caves+2');
    assert.equal(switchToCaves('/players/inventory?world=Master&player=KU_x'), '/players/inventory?world=Caves+2');
    assert.equal(switchToCaves('/tools/toomanyitems?kuId=KU_x'), '/tools/toomanyitems?world=Caves+2');
    assert.equal(switchToCaves('/room/access?tab=whitelist'), '/room/access?tab=whitelist&world=Caves+2');
});
