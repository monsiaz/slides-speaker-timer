import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const EXTENSION = fileURLToPath(new URL('../extension', import.meta.url));
const SLIDESHOW = readFileSync(new URL('fixtures/slideshow.html', import.meta.url), 'utf8');

test('works right after the install in a deck that was already open', async (t) => {
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
  });
  t.after(() => browser.close());
  await browser.route('https://docs.google.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: SLIDESHOW }),
  );
  const deck = await browser.newPage();
  await deck.goto('https://docs.google.com/presentation/d/test/present');
  assert.equal(await deck.locator('slides-speaker-timer').count(), 0);

  const debugging = await browser.browser().newBrowserCDPSession();
  await debugging.send('Extensions.loadUnpacked', { path: EXTENSION });

  await deck.locator('slides-speaker-timer').waitFor({ timeout: 5000 });
});
