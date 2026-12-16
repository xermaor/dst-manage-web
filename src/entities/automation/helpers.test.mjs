import test from 'node:test';
import assert from 'node:assert/strict';
import {
    autoCheckLabel,
    buildAutoCheckQuery,
    buildJobsQuery,
    describeCron,
    normalizeAutoCheckEnable,
    normalizeCron,
    taskCategoryLabel,
    validateCron,
} from './helpers.ts';

test('normalizeCron trims, collapses whitespace and strips TZ prefixes', () => {
    assert.equal(normalizeCron('  0 4 * * *  '), '0 4 * * *');
    assert.equal(normalizeCron('TZ=Asia/Shanghai 0 4 * * *'), '0 4 * * *');
    assert.equal(normalizeCron('CRON_TZ=UTC 30  2 * * 1'), '30 2 * * 1');
    assert.equal(normalizeCron('   '), '');
});

test('validateCron accepts valid five-field expressions and rejects invalid ones', () => {
    assert.equal(validateCron('* * * * *'), null);
    assert.equal(validateCron('0 4 * * *'), null);
    assert.equal(validateCron('*/5 * * * *'), null);
    assert.equal(validateCron('15 3-5 1,15 1-12 0-6'), null);
    assert.equal(validateCron('TZ=Asia/Shanghai 30 2 * * 1'), null);

    assert.match(validateCron('') ?? '', /不能为空/);
    assert.match(validateCron('* * * *') ?? '', /5 个字段/);
    assert.match(validateCron('60 * * * *') ?? '', /分钟/);
    assert.match(validateCron('0 24 * * *') ?? '', /小时/);
    assert.match(validateCron('0 0 0 * *') ?? '', /日/);
    assert.match(validateCron('0 0 * 13 *') ?? '', /月/);
    assert.match(validateCron('0 0 * * 7') ?? '', /星期/);
    assert.match(validateCron('*/0 * * * *') ?? '', /分钟/);
    assert.match(validateCron('a * * * *') ?? '', /分钟/);
    assert.match(validateCron('5-1 * * * *') ?? '', /分钟/);
    assert.equal(validateCron('bad * * * *') !== null, true);
});

test('describeCron renders Chinese descriptions for common schedules', () => {
    assert.equal(describeCron('* * * * *'), '每分钟执行一次');
    assert.equal(describeCron('*/5 * * * *'), '每 5 分钟执行一次');
    assert.equal(describeCron('0 4 * * *'), '每天 04:00 执行');
    assert.equal(describeCron('30 23 * * *'), '每天 23:30 执行');
    assert.equal(describeCron('15 * * * *'), '每小时第 15 分执行');
    assert.equal(describeCron('30 */2 * * *'), '每 2 小时的第 30 分执行');
    assert.equal(describeCron('0 3 * * 1'), '每周一 03:00 执行');
    assert.equal(describeCron('0 0 * * 0'), '每周日 00:00 执行');
    assert.equal(describeCron('0 6 15 * *'), '每月 15 日 06:00 执行');
    assert.match(describeCron('1,2 3 * * *'), /自定义计划/);
    assert.equal(describeCron('bad'), '无效的 Cron 表达式');
});

test('task category labels prefer instruct metadata with Chinese fallback', () => {
    assert.equal(taskCategoryLabel('backup'), '备份');
    assert.equal(taskCategoryLabel('startGame'), '启动全部世界');
    assert.equal(taskCategoryLabel('custom', [{ key: 'custom', label: '自定义操作' }]), '自定义操作');
    assert.equal(taskCategoryLabel('update', [{ key: 'custom', label: '自定义操作' }]), '更新');
    assert.equal(taskCategoryLabel('unknown'), 'unknown');
    assert.equal(taskCategoryLabel(''), '未知操作');
});

test('autoCheckLabel maps check types', () => {
    assert.equal(autoCheckLabel('UPDATE_GAME'), '自动更新游戏');
    assert.equal(autoCheckLabel('LEVEL_DOWN'), '掉线自动重启');
    assert.equal(autoCheckLabel('LEVEL_MOD'), '自动更新模组');
    assert.equal(autoCheckLabel('OTHER'), 'OTHER');
});

test('normalizeAutoCheckEnable handles booleans, numbers and strings', () => {
    assert.equal(normalizeAutoCheckEnable(true), true);
    assert.equal(normalizeAutoCheckEnable(false), false);
    assert.equal(normalizeAutoCheckEnable(1), true);
    assert.equal(normalizeAutoCheckEnable(0), false);
    assert.equal(normalizeAutoCheckEnable('true'), true);
    assert.equal(normalizeAutoCheckEnable('1'), true);
    assert.equal(normalizeAutoCheckEnable('0'), false);
    assert.equal(normalizeAutoCheckEnable(null), false);
});

test('buildJobsQuery applies defaults, clamps pageSize and omits empty filters', () => {
    assert.deepEqual(buildJobsQuery({}), { page: 1, pageSize: 20 });
    assert.deepEqual(
        buildJobsQuery({ page: 2, pageSize: 50, status: 'running', kind: ' luajit. ' }),
        { page: 2, pageSize: 50, status: 'running', kind: 'luajit.' },
    );
    assert.deepEqual(buildJobsQuery({ page: 1, pageSize: 999 }), { page: 1, pageSize: 200 });
    assert.deepEqual(
        buildJobsQuery({ page: 0, pageSize: -5, status: '  ', kind: '' }),
        { page: 1, pageSize: 20 },
    );
    assert.deepEqual(buildJobsQuery({ page: 1.9, pageSize: 10.8 }), { page: 1, pageSize: 10 });
});

test('buildAutoCheckQuery trims check type', () => {
    assert.deepEqual(buildAutoCheckQuery(' UPDATE_GAME '), { checkType: 'UPDATE_GAME' });
    assert.deepEqual(buildAutoCheckQuery('LEVEL_DOWN'), { checkType: 'LEVEL_DOWN' });
});
