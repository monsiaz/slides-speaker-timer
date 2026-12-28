import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { join, relative } from 'node:path';
import { OUT, ROOT, buildExtension } from './build.mjs';

const ZIP = join(ROOT, 'dist/slides-speaker-timer.zip');
const FIXED_TIME = new Date('2026-01-01T00:00:00Z');
const EXPECTED_PERMISSIONS = ['activeTab', 'scripting', 'storage'];
const EXPECTED_HOSTS = ['https://docs.google.com/presentation/*'];

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

function listFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort(byName)) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(full));
    else files.push(full);
  }
  return files;
}

function verifyBuild() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const rawManifest = readFileSync(join(OUT, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(rawManifest);

  assert.equal(manifest.version, pkg.version, `manifest version ${manifest.version} !== package.json ${pkg.version}`);
  assert.equal(manifest.web_accessible_resources, undefined, 'web_accessible_resources must be absent');
  assert.ok(!rawManifest.includes('<all_urls>'), 'manifest must not reference <all_urls>');
  assert.deepEqual([...manifest.permissions].sort(), EXPECTED_PERMISSIONS, 'unexpected permissions');
  assert.deepEqual([...manifest.host_permissions].sort(), EXPECTED_HOSTS, 'unexpected host_permissions');

  const en = Object.keys(JSON.parse(readFileSync(join(OUT, '_locales/en/messages.json'), 'utf8'))).sort();
  const fr = Object.keys(JSON.parse(readFileSync(join(OUT, '_locales/fr/messages.json'), 'utf8'))).sort();
  assert.deepEqual(fr, en, '_locales/fr keys do not match _locales/en');
}

await buildExtension();
verifyBuild();

const files = listFiles(OUT);
for (const file of files) utimesSync(file, FIXED_TIME, FIXED_TIME);
const relativeFiles = files.map((file) => relative(OUT, file).split('\\').join('/'));

rmSync(ZIP, { force: true });
execFileSync('zip', ['-X', '-q', ZIP, ...relativeFiles], { cwd: OUT });
console.log(`Packed ${relativeFiles.length} files into ${relative(ROOT, ZIP)}`);
