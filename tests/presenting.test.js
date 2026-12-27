import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { button, launchWithExtension, openDeck, time } from './browser.js';

let extension;
let deck;

before(async () => {
  extension = await launchWithExtension();
});

after(() => extension.browser.close());

beforeEach(async () => {
  deck = await extension.openCleanDeck();
});

const timer = (page) => page.locator('slides-speaker-timer');

const press = (command) => extension.worker.evaluate((name) => chrome.commands.onCommand.dispatch(name), command);

async function setOptions(options) {
  await extension.worker.evaluate((changes) => chrome.storage.sync.set(changes), options);
  await deck.waitForTimeout(300);
}

test('shortcuts start, pause, add a minute, reset and hide', async () => {
  await press('toggle');
  await button(deck, 'Pause').waitFor();
  await press('toggle');
  await button(deck, 'Start').waitFor();
  await press('reset');
  await press('add-minute');
  await deck.waitForTimeout(100);
  assert.equal(await time(deck), '6:00');
  await press('reset');
  await deck.waitForTimeout(100);
  assert.equal(await time(deck), '5:00');
  await press('hide');
  await timer(deck).waitFor({ state: 'hidden' });
  await deck.waitForTimeout(600);
  assert.equal(await timer(deck).isVisible(), false);
  await press('hide');
  await timer(deck).waitFor();
});

test('shortcuts do nothing in a deck that is not presenting', async () => {
  const editor = await openDeck(extension.browser, '/edit');
  await press('toggle');
  await editor.waitForTimeout(400);
  assert.equal(await editor.locator('slides-speaker-timer button').first().getAttribute('aria-label'), 'Start');
});

test('starts by itself when asked', async () => {
  await setOptions({ autostart: true });
  const next = await openDeck(extension.browser);
  await button(next, 'Pause').waitFor();
});

test('counts up, with the same warning and end', async () => {
  await setOptions({ mode: 'stopwatch', minutes: 0.5, warningSeconds: 29 });
  assert.equal(await time(deck), '0:00');
  await button(deck, 'Start').click();
  await timer(deck).locator('.time', { hasText: '0:02' }).waitFor();
  assert.equal(await timer(deck).locator('.bar').getAttribute('data-phase'), 'warning');
});

test('shows the time of day without the buttons', async () => {
  await setOptions({ mode: 'clock' });
  assert.match(await time(deck), /^\d{1,2}:\d{2}/);
  assert.equal(await button(deck, 'Start').count(), 0);
  await press('toggle');
  await setOptions({ mode: 'countdown' });
  assert.equal(await time(deck), '5:00');
});

test('fills the progress bar', async () => {
  await setOptions({ progress: true, minutes: 0.5 });
  await button(deck, 'Start').click();
  await deck.waitForTimeout(3200);
  const [bar, filled] = await timer(deck)
    .locator('.bar')
    .evaluate((element) => [element.clientWidth, element.querySelector('.progress').getBoundingClientRect().width]);
  assert.ok(filled / bar > 0.08 && filled / bar < 0.2, `${filled} of ${bar}`);
});

test('keeps the place it was dragged to, and gives it up for a new corner', async () => {
  const start = await timer(deck).boundingBox();
  await deck.mouse.move(start.x + 20, start.y + 20);
  await deck.mouse.down();
  await deck.mouse.move(420, 320, { steps: 5 });
  await deck.mouse.up();
  await deck.waitForTimeout(200);
  await deck.reload();
  await timer(deck).waitFor();
  assert.equal(Math.round((await timer(deck).boundingBox()).x), 400);

  await deck.setViewportSize({ width: 500, height: 300 });
  const small = await timer(deck).boundingBox();
  assert.ok(small.x >= 0 && small.x + small.width <= 500 && small.y + small.height <= 300, JSON.stringify(small));
  await deck.setViewportSize({ width: 1280, height: 720 });

  const settings = await extension.openSettings();
  await settings.getByLabel('Position').selectOption('bottom-left');
  await settings.waitForTimeout(300);
  assert.equal(Math.round((await timer(deck).boundingBox()).x), 16);
});

test('every option of the settings page is saved', async () => {
  const settings = await extension.openSettings();
  await settings.getByText('While presenting').click();
  await settings.getByRole('combobox', { name: 'Show' }).selectOption('stopwatch');
  for (const option of ['Start as soon as it shows', 'Sound when the time is up', 'Progress bar'])
    await settings.getByLabel(option).check();
  await settings.waitForTimeout(300);
  const { mode, autostart, sound, progress } = await settings.evaluate(() => chrome.storage.sync.get());
  assert.deepEqual(
    { mode, autostart, sound, progress },
    { mode: 'stopwatch', autostart: true, sound: true, progress: true },
  );
  await settings.reload();
  await settings.getByText('While presenting').click();
  assert.equal(await settings.getByLabel('Progress bar').isChecked(), true);
});

test('lists the four shortcuts and links to the help page', async () => {
  const settings = await extension.openSettings();
  await settings.getByText('While presenting').click();
  assert.equal(await settings.locator('#shortcuts dt').count(), 4);
  assert.match(
    await settings.getByRole('link', { name: 'Help' }).getAttribute('href'),
    /^https:\/\/tools\.azcode\.tech\/en\//,
  );
});

test('starts again at each slide when asked', async () => {
  await button(deck, 'Start').click();
  await deck.waitForTimeout(2300);
  await deck.evaluate(() => history.replaceState(null, '', '?slide=id.p2'));
  await deck.waitForTimeout(400);
  assert.match(await time(deck), /^4:5[5-8]$/);
  await setOptions({ eachSlide: true });
  await deck.evaluate(() => history.replaceState(null, '', '?slide=id.p3'));
  await deck.waitForTimeout(400);
  assert.match(await time(deck), /^(5:00|4:59)$/);
});

test('shows on another web page when asked, and leaves again', async () => {
  const page = await extension.browser.newPage();
  await page.route('https://example.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      headers: { 'content-security-policy': "default-src 'none'" },
      body: '<title>Any page</title>',
    }),
  );
  await page.goto('https://example.test/');
  const showOrHide = () =>
    extension.worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: 'https://example.test/*' });
      chrome.commands.onCommand.dispatch('hide', tab);
    });
  await page.waitForTimeout(300);
  assert.equal(await timer(page).count(), 0);
  await deck.close();
  await showOrHide();
  await button(page, 'Start').click();
  await button(page, 'Pause').waitFor();
  await showOrHide();
  await timer(page).waitFor({ state: 'hidden' });
  await showOrHide();
  await timer(page).waitFor();
  assert.equal(await timer(page).count(), 1);
});
