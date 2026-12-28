<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
  <img src="assets/header-light.svg" alt="slides-speaker-timer" width="880">
</picture>

# slides-speaker-timer

`slides-speaker-timer` is a Chrome extension that shows a countdown over Google Slides while you present, or over any web page you ask it to. It is drawn in the page itself, so the people you share your screen with see it too.

Page: https://tools.azcode.tech/en/google-slides-timer/

Five minutes per speaker by default. It turns yellow in the last minute, then red, and counts the time over. The duration, colours, font, size and position are yours to change.

<img src="assets/slideshow.png" alt="A Google Slides slideshow in full screen with the countdown at 4:53 in the top right corner" width="880">

## Install

1. Download [slides-speaker-timer.zip](https://github.com/monsiaz/slides-speaker-timer/releases/latest/download/slides-speaker-timer.zip) and unzip it. Keep the folder: Chrome reads the extension from there.
2. Open `chrome://extensions` and turn on **Developer mode**, top right.
3. Click **Load unpacked** and choose the `slides-speaker-timer` folder.

The settings open by themselves, in English or in French. Start a slideshow in Google Slides: the timer is there, stopped at 5:00.

To keep the settings one click away, open the puzzle icon in the Chrome toolbar and pin Slides Speaker Timer.

The extension is not on the Chrome Web Store yet, which is why Chrome asks for developer mode.

## Use

| To | Do |
|---|---|
| Start or pause | Click the first button |
| Go back to the full time | Click the second button. A running countdown starts again at once, for the next speaker |
| Add one minute | Click **+1m** next to reset |
| Hide the timer | Hover or focus the timer and click **×** |
| Move the timer | Drag it by the time |
| Change the duration or the look | Click the extension icon. Open slideshows follow at once |
| Use it on another web page | Click the extension icon, then **Show or hide on this page** |

| Shortcut | Windows, Linux, ChromeOS | Mac |
|---|---|---|
| Start or pause | Alt+Shift+S | ⌥⇧S |
| Back to the full time | Alt+Shift+R | ⌥⇧R |
| Add one minute | Alt+Shift+M | ⌥⇧M |
| Show or hide, on any page | Alt+Shift+H | ⌥⇧H |

Chrome lets you change them in `chrome://extensions/shortcuts`.

Under **While presenting**, the settings also offer: time spent or the time of day instead of the time left, a start as soon as the timer shows, a fresh start at each slide, a sound at the end, a subtle flash when time is up (respecting `prefers-reduced-motion`) and a progress bar. All are off by default.

Clicks on the timer never change slide. The countdown goes on when you change slide or leave the slideshow (unless autostart is on, which resets for the next presentation), and starts afresh when the tab is reloaded. The place you drag the timer to is kept.

## Make it yours

### From the settings

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/settings-dark.png">
  <img src="assets/settings-light.png" alt="The settings: time per speaker, theme, position, size, own colours and font" width="400">
</picture>

Five themes: Night, Paper, Ocean, Forest and Contrast. Under **Your own colours and font**, each colour of the three states can be set, along with any font installed on the computer, corner radius and opacity (40% to 100%). The previews show the three states as you change them.

<img src="assets/own-look.png" alt="The same slide with an orange, rounded timer in Georgia, bottom right" width="600">

### In your own copy

To hand your team a version in your colours, fork the repository, edit [`extension/settings.js`](extension/settings.js) and run `npm run build` (or `npm run pack` for a zip).

`DEFAULTS` is what a new user gets:

```js
export const DEFAULTS = {
  minutes: 5,
  warningSeconds: 60,
  corner: 'top-right',
  size: 40,
  radius: 12,
  opacity: 100,
  flash: false,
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

`npm run test:unit` checks that every theme keeps a contrast of 4.5:1 or more in its three states. The name and the icon are in [`extension/manifest.json`](extension/manifest.json) and `extension/icons`. After an edit, run `npm run build`, load `dist/extension` in `chrome://extensions`, then reload the deck.

## Stack and requirements

- Chrome 116 or later. Manifest V3, plain JavaScript modules in `extension/`, bundled with esbuild into `dist/extension/` so the manifest needs no `web_accessible_resources` or `<all_urls>`.
- Node 20 or later for building, packing and running the tests, with Playwright and its Chromium.

| File | Role |
|---|---|
| `extension/countdown.js` | The countdown: start, pause, reset, what to show |
| `extension/settings.js` | Defaults, themes, validation, storage |
| `extension/bar.js` | The timer as it is drawn, in the slideshow and in the previews |
| `extension/timer.js` | Its place over the page, clicks, drag, shortcuts |
| `extension/page.js` | Which tab gets the timer |
| `extension/chime.js` | The sound at the end |
| `extension/_locales` | Every text, in English and French |
| `extension/settings.html` | The popup, also the options page |

### Permissions

- `docs.google.com/presentation`: to draw the timer over the slideshow.
- `activeTab`: to draw it on another page, only when you click the icon or press the shortcut there.
- `scripting`: to start in the decks already open at install time, and on the page you asked for.
- `storage`: to keep your settings. Chrome syncs them between your computers if you turned sync on.

No `web_accessible_resources`, no `<all_urls>`, no remote code. The extension does not read the content of your slides, makes no request and has no analytics.

## Run

```sh
git clone https://github.com/monsiaz/slides-speaker-timer && cd slides-speaker-timer
npm ci
npx playwright install chromium
npm run build
npm test
npm run pack
```

## Result

50 tests on 28 December 2026: 19 unit tests on the countdown, settings, URL/drag helpers and texts, and 31 browser tests in Chromium against the built `dist/extension`. The browser tests cover the buttons (`Start`, `Pause`, `Reset`, `+1m`, `×`), shortcuts, drag (including narrow windows with 120px font), full screen, each setting (including opacity, flash and inline validation), `#slide=` hash navigation, autostart reset, sound, another web page, and an install while a deck is open.

They run on a page that stands in for Google Slides. The same day the timer was also checked by script on a real Google Slides deck, on macOS: start, pause, reset, one more minute, hide, time spent, and a fresh start at each slide. The popup button was checked on a GitHub page.

## Limits

- In a browser that runs Chrome extensions, on a computer. It cannot be drawn over Keynote, the PowerPoint app or Chrome's own pages.
- Outside Google Slides, a video or a frame put in full screen can cover it.
- Google can change the slideshow at any time. If the timer stops showing, [open an issue](https://github.com/monsiaz/slides-speaker-timer/issues/new/choose).
- One duration for the whole deck, not one per slide.
- In presenter view the timer is in the slideshow window, not in the presenter window. The shortcuts work from both.

## Licence

MIT, see `LICENSE`.

Google Slides is a trademark of Google LLC. This project is not affiliated with Google.
