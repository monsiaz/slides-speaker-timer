import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../extension/${path}`, import.meta.url), 'utf8');
const [en, fr] = ['en', 'fr'].map((lang) => JSON.parse(read(`_locales/${lang}/messages.json`)));

test('both languages have the same messages', () => {
  assert.deepEqual(Object.keys(fr), Object.keys(en));
});

test('every message the extension names exists', () => {
  const named = [
    ...read('manifest.json').matchAll(/__MSG_(\w+)__/g),
    ...read('settings.html').matchAll(/data-text="(\w+)"/g),
    ...['bar.js', 'settings-page.js'].flatMap((file) => [...read(file).matchAll(/(?:getMessage|message)\('(\w+)'/g)]),
  ];
  for (const [, name] of named) assert.ok(en[name], name);
});

test('the name and the description fit the Chrome Web Store', () => {
  for (const { name, description } of [en, fr]) {
    assert.ok(name.message.length <= 75, name.message);
    assert.ok(description.message.length <= 132, description.message);
  }
});
