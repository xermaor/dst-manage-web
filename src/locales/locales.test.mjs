import test from 'node:test';
import assert from 'node:assert/strict';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const localeDir = join(srcDir, 'locales', 'lang');

function collectSourceFiles(dir) {
    const files = [];
    for (const entry of readdirSync(dir)) {
        const filePath = join(dir, entry);
        const stats = lstatSync(filePath);
        if (stats.isDirectory()) {
            files.push(...collectSourceFiles(filePath));
        } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.ts$/.test(entry)) {
            files.push(filePath);
        }
    }
    return files;
}

function collectTranslationKeys(files) {
    const keys = new Set();
    const pattern = /\bt\(\s*['"]([^'"]+)['"]/g;
    for (const file of files) {
        const content = readFileSync(file, 'utf8');
        for (const match of content.matchAll(pattern)) {
            const key = match[1];
            if (!key.includes('${')) {
                keys.add(key);
            }
        }
    }
    return keys;
}

test('all literal i18n keys used in source exist in zh and en locales', () => {
    const files = collectSourceFiles(srcDir);
    const usedKeys = collectTranslationKeys(files);
    assert.ok(usedKeys.size > 0, 'expected to discover translation keys in source files');

    for (const locale of ['zh', 'en']) {
        const translations = JSON.parse(readFileSync(join(localeDir, `${locale}.json`), 'utf8'));
        const missing = [...usedKeys].filter((key) => !(key in translations)).sort();
        assert.deepEqual(missing, [], `missing ${locale} translations: ${missing.join(', ')}`);
    }
});

test('source key scan covers known panel keys', () => {
    const keys = collectTranslationKeys(collectSourceFiles(srcDir));
    assert.ok(keys.has('panel.status'));
    assert.ok(keys.has('panel.stopAll.confirm'));
});
