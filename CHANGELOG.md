# Changelog

## 0.3.0 (2026-12-28)

- Bundle the content script and settings script with esbuild into `dist/extension`, removing `web_accessible_resources` and `<all_urls>` from the manifest.
- Add a deterministic `npm run pack` script that builds and verifies `dist/slides-speaker-timer.zip`.
- Add `+1m` and hover/focus hide (`×`) buttons directly on the timer bar.
- Add an opacity slider (40% to 100%) and an optional flash animation when time is up (respects `prefers-reduced-motion`).
- Show inline validation errors for out-of-range durations and warnings, and clear the transient "Saved" message after 2 seconds.
- Detect `#slide=` hash navigation in Google Slides alongside `?slide=` query parameters.
- Guard drag placement against zero or negative free space on narrow windows and large fonts.
- Reset the timer when leaving presentation mode with autostart enabled, and start paused timers on slide change when both autostart and each-slide reset are enabled.

## 0.2.0 (2026-12-27)

- On any web page, from the popup or with a shortcut. Google Slides stays automatic.
- Keyboard shortcuts: start or pause, reset, one more minute, show or hide.
- Time spent or the time of day instead of the time left.
- Optional: start as soon as the timer shows, start again at each slide, sound at the end, progress bar.
- The place the timer is dragged to is kept, and stays on screen when the window changes size.
- English and French.
- Help and support on tools.azcode.tech.

## 0.1.0 (2026-12-27)

First release.

- Countdown over a Google Slides slideshow, full screen included: start, pause, reset, drag.
- Warning colour before the end, then the time over in red.
- Settings in the toolbar popup: duration, five themes, own colours, font, size, corners and position, applied to open slideshows at once.
- Works right after the install in decks that were already open.
