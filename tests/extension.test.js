import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { barStyle, button, launchWithExtension, openDeck, saved, slide, time } from './browser.js';

let extension;
let deck;

before(async () => {
  extension = await launchWithExtension();
});

after(() => extension.browser.close());

beforeEach(async () => {
  deck = await extension.openCleanDeck();
});

test('shows a stopped 5:00 in the top right corner of the slideshow', async () => {
  assert.equal(await time(deck), '5:00');
  const box = await deck.locator('slides-speaker-timer').boundingBox();
  assert.equal(Math.round(box.y), 16);
  assert.equal(Math.round(box.x + box.width), 1264);
});

test('stays hidden in the editor', async () => {
  const editor = await openDeck(extension.browser, '/edit');
  await editor.waitForTimeout(600);
  assert.equal(await editor.locator('slides-speaker-timer').isVisible(), false);
});

test('starts, pauses and resets without changing slide', async () => {
  await button(deck, 'Start').click();
  await deck.locator('slides-speaker-timer .time', { hasText: '4:58' }).waitFor();
  await button(deck, 'Pause').click();
  const paused = await time(deck);
  await deck.waitForTimeout(1300);
  assert.equal(await time(deck), paused);
  await button(deck, 'Reset').click();
  assert.equal(await time(deck), '5:00');
  await deck.locator('slides-speaker-timer .bar').click({ button: 'right', position: { x: 20, y: 20 } });
  assert.equal(await slide(deck), '1');
  await deck.mouse.click(300, 500);
  assert.equal(await slide(deck), '2');
});

test('can be dragged, and never leaves the screen', async () => {
  const timer = deck.locator('slides-speaker-timer');
  const start = await timer.boundingBox();
  await deck.mouse.move(start.x + 20, start.y + 20);
  await deck.mouse.down();
  await deck.mouse.move(420, 320, { steps: 5 });
  assert.equal(Math.round((await timer.boundingBox()).x), 400);
  await deck.mouse.move(-500, 5000, { steps: 5 });
  await deck.mouse.up();
  const end = await timer.boundingBox();
  assert.equal(Math.round(end.x), 0);
  assert.equal(Math.round(end.y + end.height), 720);
  assert.equal(await slide(deck), '1');
});

test('is drawn above an element in full screen', async () => {
  await deck.evaluate(() => {
    const stage = document.querySelector('#stage');
    document.addEventListener('keydown', () => stage.requestFullscreen(), { once: true });
  });
  await deck.keyboard.press('a');
  await deck.waitForFunction(() => document.fullscreenElement !== null);
  await deck.waitForTimeout(400);
  await button(deck, 'Start').click();
  await button(deck, 'Pause').waitFor();
  assert.equal(await slide(deck), '1');
});

test('a theme and a colour chosen in the settings reach an open deck', async () => {
  const settings = await extension.openSettings();
  await settings.getByRole('button', { name: 'Ocean' }).click();
  await saved(settings);
  await deck.waitForTimeout(300);
  assert.equal(await barStyle(deck, 'backgroundColor'), 'rgb(11, 60, 93)');
  await settings.getByText('Your own colours and font').click();
  await settings.getByLabel('Background', { exact: true }).fill('#7a1fa2');
  await settings.waitForTimeout(300);
  assert.equal(await barStyle(deck, 'backgroundColor'), 'rgb(122, 31, 162)');
  assert.equal(await settings.getByRole('button', { name: 'Ocean' }).getAttribute('aria-pressed'), 'false');
});

test('duration, font, size and corner are applied and kept after a reload', async () => {
  const settings = await extension.openSettings();
  await settings.getByRole('button', { name: '3 min' }).click();
  await settings.getByText('Your own colours and font').click();
  await settings.getByLabel('Font').fill('Georgia');
  await settings.getByLabel('Size').fill('60');
  await settings.getByLabel('Position').selectOption('bottom-left');
  await settings.waitForTimeout(300);
  await deck.reload();
  await deck.locator('slides-speaker-timer .time').waitFor();
  assert.equal(await time(deck), '3:00');
  assert.match(await barStyle(deck, 'fontFamily'), /^"?Georgia/);
  assert.equal(await barStyle(deck, 'fontSize'), '60px');
  const box = await deck.locator('slides-speaker-timer').boundingBox();
  assert.equal(Math.round(box.x), 16);
  assert.equal(Math.round(box.y + box.height), 704);
});

test('changing the look does not stop a running countdown', async () => {
  await button(deck, 'Start').click();
  const settings = await extension.openSettings();
  await settings.getByRole('button', { name: 'Paper' }).click();
  await settings.waitForTimeout(1500);
  assert.match(await time(deck), /^4:5\d$/);
  await button(deck, 'Pause').waitFor();
});

test('an invalid value is not saved and shows an inline error', async () => {
  const settings = await extension.openSettings();
  await settings.getByLabel('Other, in minutes').fill('0');
  await settings.locator('#minutes-error').waitFor();
  assert.match(await settings.locator('#minutes-error').textContent(), /0\.5.*180/);
  await settings.getByLabel('Warning, seconds before the end').fill('4000');
  await settings.locator('#warningSeconds-error').waitFor();
  assert.match(await settings.locator('#warningSeconds-error').textContent(), /0.*3600/);
  await settings.getByText('Your own colours and font').click();
  await settings.getByLabel('Font').fill('x"; color: red');
  await settings.getByLabel('Position').selectOption('top-left');
  await saved(settings);
  const stored = await settings.evaluate(() => chrome.storage.sync.get());
  assert.equal(stored.corner, 'top-left');
  assert.notEqual(stored.minutes, 0);
  assert.notEqual(stored.warningSeconds, 4000);
  assert.notEqual(stored.font, 'x"; color: red');
  await settings.waitForTimeout(2200);
  assert.equal(await settings.locator('footer [role="status"]').textContent(), '');
});

test('dragging on a narrow window with large text never produces NaN', async () => {
  const settings = await extension.openSettings();
  await settings.getByLabel('Position').selectOption('top-left');
  await settings.getByLabel('Size').fill('120');
  await saved(settings);
  await deck.setViewportSize({ width: 320, height: 140 });
  const timeBox = await deck.locator('slides-speaker-timer .time').boundingBox();
  const grabX = timeBox.x + 20;
  const grabY = timeBox.y + 20;
  await deck.mouse.move(grabX, grabY);
  await deck.mouse.down();
  await deck.mouse.move(grabX + 30, grabY + 20, { steps: 3 });
  await deck.mouse.up();
  await deck.waitForTimeout(150);
  const { place } = await settings.evaluate(() => chrome.storage.local.get('place'));
  assert.equal(Number.isFinite(place.x), true);
  assert.equal(Number.isFinite(place.y), true);
  assert.equal(await deck.locator('slides-speaker-timer').isVisible(), true);
});

test('restores the defaults', async () => {
  const settings = await extension.openSettings();
  await settings.getByRole('button', { name: 'Contrast' }).click();
  await settings.getByLabel('Other, in minutes').fill('12');
  await settings.getByRole('button', { name: 'Restore defaults' }).click();
  await settings.waitForTimeout(300);
  assert.equal(await settings.getByLabel('Other, in minutes').inputValue(), '5');
  assert.equal(await time(deck), '5:00');
  assert.equal(await barStyle(deck, 'backgroundColor'), 'rgb(29, 29, 31)');
});

test('the settings fit a popup: no sideways scroll, footer in reach', async () => {
  const popup = await extension.openSettings();
  await popup.setViewportSize({ width: 400, height: 600 });
  const page = await popup.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  assert.ok(page[0] <= 400, `width ${page[0]}`);
  assert.ok(page[1] <= 600, `height ${page[1]}`);
});
