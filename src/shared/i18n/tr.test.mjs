import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dictDir = join(srcDir, 'shared', 'i18n', 'dict');

function collectSourceFiles(dir) {
    const files = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
            if (entry.name === 'locales' || entry.name === 'dist') continue;
            files.push(...collectSourceFiles(full));
        } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
            files.push(full);
        }
    }
    return files;
}

function collectTrKeys() {
    const keys = new Set();
    for (const file of collectSourceFiles(srcDir)) {
        const text = readFileSync(file, 'utf8');
        if (!text.includes('tr(')) continue;
        const sf = ts.createSourceFile(
            file,
            text,
            ts.ScriptTarget.Latest,
            true,
            file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
        );
        const visit = (node) => {
            if (
                ts.isCallExpression(node) &&
                ts.isIdentifier(node.expression) &&
                (node.expression.text === 'tr' || node.expression.text === 'trTpl') &&
                node.arguments.length >= 1 &&
                ts.isStringLiteralLike(node.arguments[0])
            ) {
                keys.add(node.arguments[0].text);
            }
            ts.forEachChild(node, visit);
        };
        visit(sf);
    }
    return keys;
}

test('all tr()/trTpl() UI strings have en/jp/kr/es dictionary entries', () => {
    const keys = collectTrKeys();
    assert.ok(keys.size > 1000, `expected a meaningful extracted key set, got ${keys.size}`);
    for (const lang of ['en', 'jp', 'kr', 'es']) {
        const dict = JSON.parse(readFileSync(join(dictDir, `${lang}.json`), 'utf8'));
        const missing = [...keys].filter((key) => !dict[key] || !String(dict[key]).trim());
        assert.deepEqual(missing.slice(0, 10), [], `${lang} missing ${missing.length} keys`);
    }
});
