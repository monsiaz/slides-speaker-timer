import { addTimer, openDecks, showOrHide, tellTimer } from './page.js';

// Chrome does not run content scripts in tabs that were open before the install.
async function startInOpenDecks() {
  for (const tab of await openDecks())
    addTimer(tab).catch((error) => console.warn(`Reload this deck to see the timer: ${error.message}`));
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason !== 'install') return;
  startInOpenDecks();
  chrome.runtime.openOptionsPage();
});

// The page in front comes first, then the slideshow, which may be in another window.
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (tab && (await tellTimer(tab, command))) return;
  const answers = await Promise.all((await openDecks()).map((deck) => tellTimer(deck, command)));
  if (command === 'hide' && tab && !answers.includes(true))
    showOrHide(tab).catch((error) => console.warn(`No timer on this page: ${error.message}`));
});
