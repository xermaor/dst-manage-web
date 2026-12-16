import test from 'node:test';
import assert from 'node:assert/strict';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED } from '../shared/i18n/language.ts';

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

test('literal i18n keys used in source have translations in every supported locale', () => {
    const files = collectSourceFiles(srcDir);
    const usedKeys = collectTranslationKeys(files);
    assert.ok(usedKeys.size > 0, 'expected to discover translation keys in source files');

    for (const locale of SUPPORTED) {
        const translations = JSON.parse(readFileSync(join(localeDir, `${locale}.json`), 'utf8'));
        const missing = [...usedKeys].filter((key) => !(key in translations)).sort();
        assert.deepEqual(missing, [], `missing ${locale} translations: ${missing.join(', ')}`);
    }
});

test('source key scan covers known shell keys', () => {
    const keys = collectTranslationKeys(collectSourceFiles(srcDir));
    assert.ok(keys.has('begin.welcome.title'));
    assert.ok(keys.has('init.username'));
});
