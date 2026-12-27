import assert from 'node:assert/strict';
import { test } from 'node:test';
import { button, launchWithExtension, openDeck } from './browser.js';

async function countSounds(t, settings) {
  const { browser, worker } = await launchWithExtension();
  t.after(() => browser.close());
  await worker.evaluate((changes) => chrome.storage.sync.set(changes), { minutes: 0.5, ...settings });
  const deck = await openDeck(browser);
  const client = await browser.newCDPSession(deck);
  let sounds = 0;
  client.on('WebAudio.contextCreated', () => sounds++);
  await client.send('WebAudio.enable');
  await button(deck, 'Start').click();
  await deck.waitForTimeout(29_000);
  assert.equal(sounds, 0);
  await deck.waitForTimeout(3000);
  return sounds;
}

test('the end of the time', { concurrency: true }, async (t) => {
  await Promise.all([
    t.test('sounds once when asked', async (t) => assert.equal(await countSounds(t, { sound: true }), 1)),
    t.test('is silent by default', async (t) => assert.equal(await countSounds(t, {}), 0)),
  ]);
});
