const DECKS = 'https://docs.google.com/presentation/*';

export const openDecks = () => chrome.tabs.query({ url: DECKS });

// Undefined when the page has no timer, false when it has one that is not on show.
export const tellTimer = (tab, command) => chrome.tabs.sendMessage(tab.id, command).catch(() => undefined);

export const addTimer = (tab) => chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });

export async function showOrHide(tab) {
  if ((await tellTimer(tab, 'hide')) === undefined) await addTimer(tab);
}
