import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const EXTENSION = fileURLToPath(new URL('../extension', import.meta.url));
const SLIDESHOW = readFileSync(new URL('fixtures/slideshow.html', import.meta.url), 'utf8');
const DECK = 'https://docs.google.com/presentation/d/test';

let browser;
let extensionId;
let deck;

async function waitForInstall() {
  const worker = browser.serviceWorkers()[0] ?? (await browser.waitForEvent('serviceworker'));
  const settingsUrl = new URL('settings.html', worker.url()).href;
  while (!browser.pages().some((page) => page.url() === settingsUrl)) await setTimeout(50);
  return new URL(worker.url()).host;
}

async function openDeck(path = '/present') {
  const page = await browser.newPage();
  await page.goto(DECK + path);
  await page.locator('slides-speaker-timer').waitFor({ state: 'attached' });
  return page;
}

async function openSettings() {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${extensionId}/settings.html`);
  await page.locator('#themes button').first().waitFor();
  return page;
}

const slide = (page) => page.locator('#slide').textContent();
const time = (page) => page.locator('slides-speaker-timer .time').textContent();
const button = (page, name) => page.locator('slides-speaker-timer').getByRole('button', { name });
const barStyle = (page, property) =>
  page.locator('slides-speaker-timer .bar').evaluate((bar, name) => getComputedStyle(bar)[name], property);
const saved = (page) => page.getByRole('status').filter({ hasText: 'Saved' }).waitFor();

before(async () => {
  browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    viewport: { width: 1280, height: 720 },
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  browser.setDefaultTimeout(4000);
  await browser.route('https://docs.google.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: SLIDESHOW }),
  );
  extensionId = await waitForInstall();
});

after(() => browser.close());

beforeEach(async () => {
  const settings = await openSettings();
  await settings.evaluate(() => chrome.storage.sync.clear());
  for (const page of browser.pages()) if (page !== settings) await page.close();
  deck = await openDeck();
  await deck.locator('slides-speaker-timer').waitFor();
  await settings.close();
});

test('shows a stopped 5:00 in the top right corner of the slideshow', async () => {
  assert.equal(await time(deck), '5:00');
  const box = await deck.locator('slides-speaker-timer').boundingBox();
  assert.equal(Math.round(box.y), 16);
  assert.equal(Math.round(box.x + box.width), 1264);
});

test('stays hidden in the editor', async () => {
  const editor = await openDeck('/edit');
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
  const settings = await openSettings();
  await settings.getByRole('button', { name: 'Ocean' }).click();
  await saved(settings);
  await deck.waitForTimeout(300);
  assert.equal(await barStyle(deck, 'backgroundColor'), 'rgb(11, 60, 93)');
  await settings.getByText('Your own colours').click();
  await settings.getByLabel('Background', { exact: true }).fill('#7a1fa2');
  await settings.waitForTimeout(300);
  assert.equal(await barStyle(deck, 'backgroundColor'), 'rgb(122, 31, 162)');
  assert.equal(await settings.getByRole('button', { name: 'Ocean' }).getAttribute('aria-pressed'), 'false');
});

test('duration, font, size and corner are applied and kept after a reload', async () => {
  const settings = await openSettings();
  await settings.getByRole('button', { name: '3 min' }).click();
  await settings.getByText('Your own colours').click();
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
  const settings = await openSettings();
  await settings.getByRole('button', { name: 'Paper' }).click();
  await settings.waitForTimeout(1500);
  assert.match(await time(deck), /^4:5\d$/);
  await button(deck, 'Pause').waitFor();
});

test('an invalid value is not saved', async () => {
  const settings = await openSettings();
  await settings.getByLabel('Other, in minutes').fill('0');
  await settings.getByText('Your own colours').click();
  await settings.getByLabel('Font').fill('x"; color: red');
  await settings.getByLabel('Position').selectOption('top-left');
  await saved(settings);
  const stored = await settings.evaluate(() => chrome.storage.sync.get());
  assert.equal(stored.corner, 'top-left');
  assert.notEqual(stored.minutes, 0);
  assert.notEqual(stored.font, 'x"; color: red');
});

test('restores the defaults', async () => {
  const settings = await openSettings();
  await settings.getByRole('button', { name: 'Contrast' }).click();
  await settings.getByLabel('Other, in minutes').fill('12');
  await settings.getByRole('button', { name: 'Restore defaults' }).click();
  await settings.waitForTimeout(300);
  assert.equal(await settings.getByLabel('Other, in minutes').inputValue(), '5');
  assert.equal(await time(deck), '5:00');
  assert.equal(await barStyle(deck, 'backgroundColor'), 'rgb(29, 29, 31)');
});

test('the settings fit a popup: no sideways scroll, footer in reach', async () => {
  const popup = await openSettings();
  await popup.setViewportSize({ width: 400, height: 600 });
  const page = await popup.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  assert.ok(page[0] <= 400, `width ${page[0]}`);
  assert.ok(page[1] <= 600, `height ${page[1]}`);
});
