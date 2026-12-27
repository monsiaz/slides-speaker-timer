import { isRunning, readCountdown } from './countdown.js';

const STYLE = `
  .bar { all: initial; position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: .1em; padding: .15em .2em .15em .4em; border-radius: var(--radius); background: var(--background); color: var(--text); box-shadow: 0 4px 20px #0006; font: 700 var(--size)/1 var(--font), 'Arial Narrow', sans-serif; user-select: none; }
  .time { min-width: 2.1em; font-variant-numeric: tabular-nums; }
  [data-phase='warning'] .time { color: var(--warning); }
  [data-phase='over'] { background: var(--over-background); color: var(--over-text); }
  button { all: unset; display: grid; place-items: center; width: .9em; height: .9em; border-radius: .2em; cursor: pointer; }
  button:hover { background: color-mix(in srgb, currentColor 20%, transparent); }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
  .progress { position: absolute; inset: auto 0 0; height: .09em; background: currentColor; opacity: .75; transform-origin: left; }
  [data-phase='warning'] .progress { background: var(--warning); }
  [hidden] { display: none; }
  svg { width: .5em; height: .5em; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
  svg .solid { fill: currentColor; stroke-width: 1; }
`;

const SVG = 'http://www.w3.org/2000/svg';

const ICONS = {
  start: { shape: 'M7 4v16l13-8z', solid: true },
  pause: { shape: 'M6 4h4v16H6zM14 4h4v16h-4z', solid: true },
  reset: { shape: 'M4 4v6h6M4.5 10a8 8 0 1 1-.5 4', solid: false },
};

function drawIcon({ shape, solid }) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', shape);
  path.classList.toggle('solid', solid);
  svg.append(path);
  return svg;
}

function setIcon(button, icon, label) {
  if (button.dataset.icon === icon) return;
  button.dataset.icon = icon;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.replaceChildren(drawIcon(ICONS[icon]));
}

export function createBar(host) {
  const root = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  root.adoptedStyleSheets = [sheet];

  const bar = document.createElement('div');
  bar.className = 'bar';
  const time = document.createElement('span');
  time.className = 'time';
  const toggle = document.createElement('button');
  const reset = document.createElement('button');
  setIcon(reset, 'reset', chrome.i18n.getMessage('reset'));
  const progress = document.createElement('span');
  progress.className = 'progress';
  bar.append(time, toggle, reset, progress);
  root.append(bar);

  return {
    bar,
    toggle,
    reset,
    paint(settings) {
      const variables = {
        '--size': `${settings.size}px`,
        '--radius': `${settings.radius}px`,
        '--font': `'${settings.font}'`,
        '--background': settings.background,
        '--text': settings.text,
        '--warning': settings.warning,
        '--over-background': settings.overBackground,
        '--over-text': settings.overText,
      };
      for (const [name, value] of Object.entries(variables)) bar.style.setProperty(name, value);
    },
    show(countdown, settings, now) {
      const reading = readCountdown(countdown, settings, now);
      time.textContent = reading.text;
      bar.dataset.phase = reading.phase;
      progress.style.scale = `${reading.progress} 1`;
      progress.hidden = !settings.progress || settings.mode === 'clock';
      toggle.hidden = reset.hidden = settings.mode === 'clock';
      if (isRunning(countdown)) setIcon(toggle, 'pause', chrome.i18n.getMessage('pause'));
      else setIcon(toggle, 'start', chrome.i18n.getMessage('start'));
      return reading;
    },
  };
}
