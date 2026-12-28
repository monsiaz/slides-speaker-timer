import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Chrome takes the language of the computer: a copy with English alone reads the same everywhere.
function copyInEnglish() {
  const copy = mkdtempSync(join(tmpdir(), 'slides-speaker-timer-'));
  cpSync(fileURLToPath(new URL('../dist/extension', import.meta.url)), copy, { recursive: true });
  rmSync(join(copy, '_locales/fr'), { recursive: true });
  // Stands for the access Chrome gives to the page in front when the icon is clicked.
  const manifest = JSON.parse(readFileSync(join(copy, 'manifest.json'), 'utf8'));
  manifest.host_permissions.push('https://example.test/*');
  writeFileSync(join(copy, 'manifest.json'), JSON.stringify(manifest));
  process.on('exit', () => rmSync(copy, { recursive: true }));
  return copy;
}

export const EXTENSION = copyInEnglish();
const SLIDESHOW = readFileSync(new URL('fixtures/slideshow.html', import.meta.url), 'utf8');
const DECK = 'https://docs.google.com/presentation/d/test';

export const serveDecks = (browser) =>
  browser.route('https://docs.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: SLIDESHOW }));

export async function openDeck(browser, path = '/present') {
  const page = await browser.newPage();
  await page.goto(DECK + path);
  await page.locator('slides-speaker-timer').waitFor({ state: 'attached' });
  return page;
}

export async function launchWithExtension() {
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    viewport: { width: 1280, height: 720 },

    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  browser.setDefaultTimeout(4000);
  await serveDecks(browser);
  const worker = browser.serviceWorkers()[0] ?? (await browser.waitForEvent('serviceworker'));
  const settingsUrl = new URL('settings.html', worker.url()).href;
  while (!browser.pages().some((page) => page.url() === settingsUrl)) await setTimeout(50);

  const openSettings = async () => {
    const page = await browser.newPage();
    await page.goto(settingsUrl);
    await page.locator('#themes button').first().waitFor();
    return page;
  };
  const openCleanDeck = async () => {
    const settings = await openSettings();
    await settings.evaluate(() => Promise.all([chrome.storage.sync.clear(), chrome.storage.local.clear()]));
    for (const page of browser.pages()) if (page !== settings) await page.close();
    const deck = await openDeck(browser);
    await deck.locator('slides-speaker-timer').waitFor();
    await settings.close();
    return deck;
  };
  return { browser, worker, openSettings, openCleanDeck };
}

export const slide = (page) => page.locator('#slide').textContent();
export const time = (page) => page.locator('slides-speaker-timer .time').textContent();
export const button = (page, name) => page.locator('slides-speaker-timer').getByRole('button', { name });
export const barStyle = (page, property) =>
  page.locator('slides-speaker-timer .bar').evaluate((bar, name) => getComputedStyle(bar)[name], property);
export const saved = (page) => page.getByRole('status').filter({ hasText: 'Saved' }).waitFor();
