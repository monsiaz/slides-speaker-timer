const DECKS = 'https://docs.google.com/presentation/*';

// Chrome does not run content scripts in tabs that were open before the install.
async function startInOpenDecks() {
  for (const tab of await chrome.tabs.query({ url: DECKS })) {
    chrome.scripting
      .executeScript({ target: { tabId: tab.id }, files: ['content.js'] })
      .catch((error) => console.warn(`Reload this deck to see the timer: ${error.message}`));
  }
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason !== 'install') return;
  startInOpenDecks();
  chrome.runtime.openOptionsPage();
});
