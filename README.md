<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
  <img src="assets/header-light.svg" alt="slides-speaker-timer" width="880">
</picture>

# slides-speaker-timer

`slides-speaker-timer` is a Chrome extension that shows a countdown over Google Slides while you present, with start, pause and reset buttons. It is drawn in the slideshow itself, so the people you share your screen with see it too.

Five minutes per speaker by default. It turns yellow in the last minute, then red, and counts the time over. The duration, colours, font, size and position are yours to change.

<img src="assets/slideshow.png" alt="A Google Slides slideshow in full screen with the countdown at 4:53 in the top right corner" width="880">

## Install

1. Download [slides-speaker-timer.zip](https://github.com/monsiaz/slides-speaker-timer/releases/latest/download/slides-speaker-timer.zip) and unzip it. Keep the folder: Chrome reads the extension from there.
2. Open `chrome://extensions` and turn on **Developer mode**, top right.
3. Click **Load unpacked** and choose the `slides-speaker-timer` folder.

The settings open by themselves. Start a slideshow in Google Slides: the timer is there, stopped at 5:00.

To keep the settings one click away, open the puzzle icon in the Chrome toolbar and pin Slides Speaker Timer.

The extension is not on the Chrome Web Store yet, which is why Chrome asks for developer mode.

## Use

| To | Do |
|---|---|
| Start or pause | Click the first button |
| Go back to the full time | Click the second button. A running countdown starts again at once, for the next speaker |
| Move the timer | Drag it by the time |
| Change the duration or the look | Click the extension icon. Open slideshows follow at once |

Clicks on the timer never change slide. The countdown goes on when you change slide or leave the slideshow, and starts afresh when the tab is reloaded.

## Make it yours

### From the settings

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/settings-dark.png">
  <img src="assets/settings-light.png" alt="The settings: time per speaker, theme, position, size, own colours and font" width="400">
</picture>

Five themes: Night, Paper, Ocean, Forest and Contrast. Under **Your own colours and font**, each colour of the three states can be set, with any font installed on the computer. The previews show the three states as you change them.

<img src="assets/own-look.png" alt="The same slide with an orange, rounded timer in Georgia, bottom right" width="600">

### In your own copy

To hand your team a version in your colours, fork the repository and edit [`extension/settings.js`](extension/settings.js). Nothing to build.

`DEFAULTS` is what a new user gets:

```js
export const DEFAULTS = {
  minutes: 5,
  warningSeconds: 60,
  corner: 'top-right',
  size: 40,
  radius: 12,
  font: 'Arial Narrow',
  ...THEMES.Night,
};
```

An entry added to `THEMES` becomes a button in the settings:

```js
Brand: {
  background: '#2b1a4f',
  text: '#ffffff',
  warning: '#ffd166',
  overBackground: '#ffd166',
  overText: '#2b1a4f',
},
```

`npm run test:unit` checks that every theme keeps a contrast of 4.5:1 or more in its three states. The name and the icon are in [`extension/manifest.json`](extension/manifest.json) and `extension/icons`. After an edit, click the reload arrow of the extension in `chrome://extensions`, then reload the deck.

## Stack and requirements

- Chrome 116 or later. Manifest V3, plain JavaScript modules, no dependency and no build step.
- Node 20 or later for the tests, with Playwright and its Chromium.

| File | Role |
|---|---|
| `extension/countdown.js` | The countdown: start, pause, reset, what to show |
| `extension/settings.js` | Defaults, themes, validation, storage |
| `extension/bar.js` | The timer as it is drawn, in the slideshow and in the previews |
| `extension/timer.js` | Its place over the slideshow, clicks and drag |
| `extension/settings.html` | The popup, also the options page |

### Permissions

- `docs.google.com/presentation`: to draw the timer over the slideshow.
- `scripting`: to start in the decks already open at install time.
- `storage`: to keep your settings. Chrome syncs them between your computers if you turned sync on.

The extension does not read the content of your slides, makes no request and has no analytics.

## Run

```sh
git clone https://github.com/monsiaz/slides-speaker-timer && cd slides-speaker-timer
npm ci
npx playwright install chromium
npm test
```

## Result

22 tests on 27 December 2026: 10 on the countdown and the settings, 12 in Chromium with the extension loaded. The browser tests cover the buttons, the drag, full screen, each setting, and an install while a deck is open.

They run on a page that stands in for Google Slides. The same day the timer was also checked by script on a real Google Slides deck in full screen, on macOS: start, pause, reset, drag, change of slide, change of look and exit.

## Limits

- Google Slides only, in a browser that runs Chrome extensions.
- Google can change the slideshow at any time. If the timer stops showing, [open an issue](https://github.com/monsiaz/slides-speaker-timer/issues/new/choose).
- One countdown for the whole deck, not one per slide.
- No sound at the end.
- Presenter view has not been tested.

## Licence

MIT, see `LICENSE`.

Google Slides is a trademark of Google LLC. This project is not affiliated with Google.
