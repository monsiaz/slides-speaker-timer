import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { EXTENSION, serveDecks } from './browser.js';

test('works right after the install in a deck that was already open', async (t) => {
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
  });
  t.after(() => browser.close());
  await serveDecks(browser);
  const deck = await browser.newPage();
  await deck.goto('https://docs.google.com/presentation/d/test/present');
  assert.equal(await deck.locator('slides-speaker-timer').count(), 0);

  const debugging = await browser.browser().newBrowserCDPSession();
  await debugging.send('Extensions.loadUnpacked', { path: EXTENSION });

  await deck.locator('slides-speaker-timer').waitFor({ timeout: 5000 });
});
