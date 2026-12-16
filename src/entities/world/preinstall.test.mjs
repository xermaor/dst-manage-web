import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApplyTemplatePayload } from './preinstall.ts';

test('buildApplyTemplatePayload trims template names without altering inner characters', () => {
    assert.deepEqual(buildApplyTemplatePayload('  Survival_1  '), { name: 'Survival_1' });
    assert.deepEqual(buildApplyTemplatePayload('中文模板'), { name: '中文模板' });
    assert.deepEqual(buildApplyTemplatePayload('   '), { name: '' });
    assert.deepEqual(buildApplyTemplatePayload(''), { name: '' });
});
