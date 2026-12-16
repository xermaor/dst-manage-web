import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveLegacyRedirect } from './legacyRedirects.ts';

const ctx = { worlds: ['Master', 'Caves'], currentWorld: 'Master' };
const single = { worlds: ['Master'], currentWorld: 'Master' };

test('root and dashboard', () => {
    assert.equal(resolveLegacyRedirect('/', '', ctx), '/room');
    assert.equal(resolveLegacyRedirect('/dashboard', '', ctx), null);
});

test('auth and error paths are kept', () => {
    for (const path of ['/login', '/init', '/404']) {
        assert.equal(resolveLegacyRedirect(path, '', ctx), null);
    }
});

test('user profile', () => {
    assert.equal(resolveLegacyRedirect('/userProfile', '', ctx), '/system/profile');
});

test('panel tabs and world selection', () => {
    assert.equal(resolveLegacyRedirect('/panel', '', ctx), '/room?tab=runtime');
    assert.equal(resolveLegacyRedirect('/panel', '?tab=panel', ctx), '/room?tab=runtime');
    assert.equal(resolveLegacyRedirect('/panel', '?tab=unknown', ctx), '/room?tab=runtime');
    assert.equal(resolveLegacyRedirect('/panel', '?tab=tmi', ctx), '/tools/toomanyitems');
    assert.equal(resolveLegacyRedirect('/panel', '?tab=commands', ctx), '/tools/custom-commands');
    assert.equal(resolveLegacyRedirect('/panel', '?tab=commandsEdit', ctx), '/tools/custom-commands/edit');
    assert.equal(resolveLegacyRedirect('/panel', '?tab=operations', ctx), '/system/jobs');

    assert.equal(
        resolveLegacyRedirect('/panel', '?tab=remote&world=Master', ctx),
        '/worlds/Master/console',
    );
    assert.equal(
        resolveLegacyRedirect('/panel', '?tab=remote', { worlds: ['Master', 'Caves'], currentWorld: 'Caves' }),
        '/worlds/Caves/console',
    );
    assert.equal(
        resolveLegacyRedirect('/panel', '?tab=remote', { worlds: ['Master'] }),
        '/worlds/Master/console',
    );
    assert.equal(
        resolveLegacyRedirect('/panel', '?tab=remote', { worlds: ['Master', 'Caves'], currentWorld: 'Deleted' }),
        '/worlds?tab=console',
    );
    assert.equal(
        resolveLegacyRedirect('/panel', '?tab=remote&world=Deleted', ctx),
        '/worlds?tab=console',
    );
    assert.equal(resolveLegacyRedirect('/panel', '?tab=remote', { worlds: [] }), '/worlds?tab=console');
});

test('toomanyitemsplus and panel tmi', () => {
    assert.equal(resolveLegacyRedirect('/toomanyitemsplus', '', ctx), '/tools/toomanyitems');
});

test('room routes', () => {
    for (const path of ['/world', '/world/cluster', '/home', '/home/clusterIni']) {
        assert.equal(resolveLegacyRedirect(path, '', ctx), '/room');
    }
});

test('access list tabs', () => {
    assert.equal(resolveLegacyRedirect('/world/players', '', ctx), '/room/access?tab=admin');
    assert.equal(resolveLegacyRedirect('/world/players', '?tab=admin', ctx), '/room/access?tab=admin');
    assert.equal(resolveLegacyRedirect('/world/players', '?tab=unknown', ctx), '/room/access?tab=admin');
    assert.equal(resolveLegacyRedirect('/world/players', '?tab=whitelist', ctx), '/room/access?tab=whitelist');
    assert.equal(resolveLegacyRedirect('/world/players', '?tab=blacklist', ctx), '/room/access?tab=blacklist');
    assert.equal(resolveLegacyRedirect('/home/adminlist', '', ctx), '/room/access?tab=admin');
    assert.equal(resolveLegacyRedirect('/home/whitelist', '', ctx), '/room/access?tab=whitelist');
    assert.equal(resolveLegacyRedirect('/home/blacklist', '', ctx), '/room/access?tab=blacklist');
});

test('inventory preserves valid filters and drops invalid/unknown params', () => {
    assert.equal(
        resolveLegacyRedirect(
            '/world/players',
            '?tab=inventory&world=Master&player=KU_1&unknown=1',
            ctx,
        ),
        '/players/inventory?world=Master&player=KU_1',
    );
    assert.equal(
        resolveLegacyRedirect('/world/players', '?tab=inventory&world=Deleted&player=KU_1', ctx),
        '/players/inventory?player=KU_1',
    );
    assert.equal(resolveLegacyRedirect('/world/players', '?tab=inventory', ctx), '/players/inventory');
});

test('world list, mod selector, preinstall, map, overview', () => {
    for (const path of ['/world/levels', '/level2', '/levels', '/levels/levels']) {
        assert.equal(resolveLegacyRedirect(path, '', ctx), '/worlds');
    }
    assert.equal(resolveLegacyRedirect('/world/mod-selector', '', ctx), '/tools/mod-selector');
    assert.equal(resolveLegacyRedirect('/levels/selectorMod', '', ctx), '/tools/mod-selector');
    assert.equal(resolveLegacyRedirect('/levels/selectorMod', '?world=Deleted&level=Master', ctx), '/tools/mod-selector?world=Deleted');
    assert.equal(resolveLegacyRedirect('/world/mod-selector', '?level=Caves+2&other=1', ctx), '/tools/mod-selector?level=Caves%202');
    assert.equal(resolveLegacyRedirect('/world/preinstall', '', ctx), '/tools/preinstall');
    assert.equal(resolveLegacyRedirect('/levels/preinstall', '', ctx), '/tools/preinstall');
    assert.equal(resolveLegacyRedirect('/world/overview', '', ctx), '/monitor');

    assert.equal(resolveLegacyRedirect('/world/map', '', ctx), '/worlds/Master/map');
    assert.equal(resolveLegacyRedirect('/levels/genMap', '?world=Caves', ctx), '/worlds/Caves/map');
    assert.equal(resolveLegacyRedirect('/world/map', '?world=Deleted', ctx), '/world/map');
    assert.equal(resolveLegacyRedirect('/levels/genMap', '', { worlds: ['A', 'B'] }), '/world/map');
    assert.equal(resolveLegacyRedirect('/world/map', '', { worlds: ['Only'] }), '/worlds/Only/map');
});

test('mods and backups and player logs', () => {
    assert.equal(resolveLegacyRedirect('/mods', '', ctx), null);
    assert.equal(resolveLegacyRedirect('/mod', '', ctx), '/mods');
    assert.equal(resolveLegacyRedirect('/mod2', '', ctx), '/mods');
    assert.equal(resolveLegacyRedirect('/mod2', '?level=Caves', ctx), '/mods?level=Caves');
    assert.equal(resolveLegacyRedirect('/mods/add/12345', '?foo=1', ctx), null);
    assert.equal(resolveLegacyRedirect('/mods/add', '', ctx), null);
    assert.equal(resolveLegacyRedirect('/backups', '', ctx), null);
    assert.equal(resolveLegacyRedirect('/backup', '', ctx), '/backups');
    assert.equal(resolveLegacyRedirect('/players/logs', '', ctx), null);
    assert.equal(resolveLegacyRedirect('/playerLog', '', ctx), '/players/logs');
});

test('system tabs and related legacy routes', () => {
    assert.equal(resolveLegacyRedirect('/system', '', ctx), '/system/config');
    assert.equal(resolveLegacyRedirect('/setting', '', ctx), '/system/config');
    assert.equal(resolveLegacyRedirect('/system', '?tab=config', ctx), '/system/config');
    assert.equal(resolveLegacyRedirect('/system', '?tab=unknown', ctx), '/system/config');
    assert.equal(resolveLegacyRedirect('/system', '?tab=tasks', ctx), '/system/automation');
    for (const tab of ['luajit', 'diagnostics', 'container', 'theme']) {
        assert.equal(resolveLegacyRedirect('/system', `?tab=${tab}`, ctx), `/system/${tab}`);
    }
    for (const tab of ['autoUpdate', 'autoRestart', 'autoMod']) {
        assert.equal(
            resolveLegacyRedirect('/system', `?tab=${tab}`, ctx),
            `/system/automation?tab=${tab}`,
        );
    }
    assert.equal(resolveLegacyRedirect('/system', '?tab=autoUpdate&extra=1', ctx), '/system/automation?tab=autoUpdate');
    assert.equal(resolveLegacyRedirect('/setting', '?tab=tasks', ctx), '/system/automation');

    assert.equal(resolveLegacyRedirect('/fleet', '', ctx), '/system/fleet');
    assert.equal(resolveLegacyRedirect('/fl-patch', '', ctx), '/system/fl-patch');
    assert.equal(resolveLegacyRedirect('/lobby', '', ctx), '/tools/lobby');
    assert.equal(resolveLegacyRedirect('/links', '', ctx), '/system/links');
    assert.equal(resolveLegacyRedirect('/link', '', ctx), '/system/links');
    assert.equal(resolveLegacyRedirect('/help', '', ctx), '/system/help');
    assert.equal(resolveLegacyRedirect('/github', '', ctx), '/system/about');
});

test('already-new paths and unknown paths do not redirect', () => {
    for (const path of [
        '/room',
        '/room/access',
        '/worlds',
        '/worlds/Master/map',
        '/worlds/Master/console',
        '/players',
        '/players/inventory',
        '/monitor',
        '/monitor/players',
        '/tools/toomanyitems',
        '/tools/lobby',
        '/system/config',
        '/system/automation',
        '/system/profile',
        '/system/jobs',
        '/nope',
        '/unknown/deep/path',
    ]) {
        assert.equal(resolveLegacyRedirect(path, '', ctx), null, path);
    }
});

test('trailing slashes normalize and unknown search params are dropped', () => {
    assert.equal(resolveLegacyRedirect('/panel/', '?tab=tmi&x=1', ctx), '/tools/toomanyitems');
    assert.equal(resolveLegacyRedirect('/world/players/', '?tab=whitelist&x=1', ctx), '/room/access?tab=whitelist');
    assert.equal(resolveLegacyRedirect('/', '?x=1', ctx), '/room');
});
