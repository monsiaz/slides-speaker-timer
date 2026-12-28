import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const SOURCE = join(ROOT, 'extension');
export const OUT = join(ROOT, 'dist/extension');

const STATIC_FILES = ['background.js', 'page.js', 'settings.html', 'settings.css'];
const STATIC_DIRS = ['icons', '_locales'];

export async function buildExtension() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  await Promise.all([
    esbuild.build({
      entryPoints: [join(SOURCE, 'content.js')],
      bundle: true,
      format: 'iife',
      target: 'chrome116',
      outfile: join(OUT, 'content.js'),
    }),
    esbuild.build({
      entryPoints: [join(SOURCE, 'settings-page.js')],
      bundle: true,
      format: 'esm',
      target: 'chrome116',
      outfile: join(OUT, 'settings-page.js'),
    }),
  ]);

  const manifest = JSON.parse(readFileSync(join(SOURCE, 'manifest.json'), 'utf8'));
  manifest.web_accessible_resources = undefined;
  writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  for (const file of STATIC_FILES) cpSync(join(SOURCE, file), join(OUT, file));
  for (const dir of STATIC_DIRS) cpSync(join(SOURCE, dir), join(OUT, dir), { recursive: true });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await buildExtension();
}
