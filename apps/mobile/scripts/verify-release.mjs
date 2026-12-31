import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = p => readFileSync(resolve(root, p), 'utf8');
const pkg = JSON.parse(read('package.json'));
const { expo } = JSON.parse(read('app.json'));
const version = pkg.version;
function requireCheck(condition, message) { if (!condition) throw new Error(message); }
requireCheck(/^\d+\.\d+\.\d+$/.test(version), 'Invalid version');
requireCheck(expo.version === version, 'Expo version mismatch');
requireCheck(read('src/config/app.ts').includes(`version: '${version}'`), 'App config version mismatch');
requireCheck(expo.android.package && expo.ios.bundleIdentifier, 'Missing application identifiers');
requireCheck(existsSync(resolve(root, `docs/releases/v${version}.md`)), 'Missing release notes');
requireCheck(read('CHANGELOG.md').includes(`## [${version}]`), 'Missing changelog entry');
console.log(`Release metadata verified: ${version}`);
