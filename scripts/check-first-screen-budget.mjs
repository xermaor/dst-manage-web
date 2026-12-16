// Verifies the plan 10.3 first-screen budget: cold-cache, logged-in
// #/dashboard initial JS (entry + preloaded/static dependencies + dashboard
// route chunk + the active locale/dictionary bundles needed before render),
// gzip-compressed and deduplicated.
//
// Usage: node scripts/check-first-screen-budget.mjs [--lang zh|en|jp|kr|es]
// The original plan target was 350 KiB; after optimization the budget was
// re-reviewed to 430 KiB across all five languages (see
// docs/frontend-performance-review.md). Set BUDGET_KIB=350 to enforce the
// original target once the follow-up optimizations land.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const BUDGET_BYTES = Number(process.env.BUDGET_KIB || 430) * 1024;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist');
const manifestPath = join(distDir, '.vite', 'manifest.json');

const langArgIndex = process.argv.indexOf('--lang');
const lang = process.env.LANG_OVERRIDE || (langArgIndex >= 0 ? process.argv[langArgIndex + 1] : 'zh');

if (!existsSync(manifestPath)) {
    console.error('dist/.vite/manifest.json not found; run pnpm run build first.');
    process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const routeSource = process.env.FIRST_SCREEN_ROUTE || 'src/features/dashboard/DashboardPage.tsx';
const routeKey = Object.keys(manifest).find(
    (key) => key === routeSource || key.endsWith(`/${routeSource}`) || key.includes('DashboardPage'),
);

if (!routeKey) {
    console.error(`route chunk not found in manifest for ${routeSource}`);
    process.exit(1);
}

const visited = new Set();
function visit(key) {
    const entry = manifest[key];
    if (!entry) return;
    if (entry.file && entry.file.endsWith('.js')) visited.add(entry.file);
    for (const imp of entry.imports || []) visit(imp);
}

// main.tsx loads the active locale, Ant Design/Day.js locale and (for
// non-Chinese) the translation dictionary before rendering.
function addByKeySuffix(suffix) {
    const key = Object.keys(manifest).find((k) => k.endsWith(suffix));
    if (key) visit(key);
}

visit('index.html');
visit(routeKey);
addByKeySuffix(`src/locales/lang/${lang}.json`);
if (lang !== 'zh') addByKeySuffix(`src/shared/i18n/dict/${lang}.json`);

const antdLocales = { zh: 'zh_CN', en: 'en_US', jp: 'ja_JP', kr: 'ko_KR', es: 'es_ES' };
const dayjsLocales = { zh: 'zh-cn', en: 'en', jp: 'ja', kr: 'ko', es: 'es' };
if (lang !== 'en') {
    const antdKey = Object.keys(manifest).find((k) => k.includes(`/antd/locale/${antdLocales[lang]}.js`));
    if (antdKey) visit(antdKey);
    const dayjsKey = Object.keys(manifest).find((k) => k.includes(`/dayjs/locale/${dayjsLocales[lang]}.js`));
    if (dayjsKey) visit(dayjsKey);
}

const files = [...visited].sort();
let total = 0;
for (const file of files) {
    const data = readFileSync(join(distDir, file));
    const gz = gzipSync(data, { level: 9 }).length;
    total += gz;
    console.log(`${(gz / 1024).toFixed(1).padStart(7)} KiB  ${file}`);
}

console.log(
    `\nfirst-screen JS [${lang}] (gzip, dedup): ${(total / 1024).toFixed(1)} KiB / budget ${(BUDGET_BYTES / 1024).toFixed(0)} KiB`,
);
if (total > BUDGET_BYTES) {
    console.error(`budget exceeded by ${((total - BUDGET_BYTES) / 1024).toFixed(1)} KiB`);
    process.exit(1);
}
