export const THEMES = {
  Night: {
    background: '#1d1d1f',
    text: '#f5f4f0',
    warning: '#f6c453',
    overBackground: '#c62a1f',
    overText: '#ffffff',
  },
  Paper: {
    background: '#f7f5ef',
    text: '#1d1d1f',
    warning: '#a14a00',
    overBackground: '#b3261e',
    overText: '#ffffff',
  },
  Ocean: {
    background: '#0b3c5d',
    text: '#eaf4fb',
    warning: '#ffd166',
    overBackground: '#ffd166',
    overText: '#0b3c5d',
  },
  Forest: {
    background: '#1f3d2b',
    text: '#f1f7ee',
    warning: '#ffcf56',
    overBackground: '#a62b1f',
    overText: '#ffffff',
  },
  Contrast: {
    background: '#000000',
    text: '#ffffff',
    warning: '#ffff00',
    overBackground: '#ffff00',
    overText: '#000000',
  },
};

export const CORNERS = ['top-right', 'top-left', 'bottom-right', 'bottom-left'];

export const MODES = ['countdown', 'stopwatch', 'clock'];

export const DEFAULTS = {
  mode: 'countdown',
  minutes: 5,
  warningSeconds: 60,
  autostart: false,
  eachSlide: false,
  sound: false,
  flash: false,
  progress: false,
  corner: 'top-right',
  size: 40,
  radius: 12,
  opacity: 100,
  font: 'Arial Narrow',
  ...THEMES.Night,
};

const within = (min, max) => (value) => typeof value === 'number' && value >= min && value <= max;
const matching = (pattern) => (value) => typeof value === 'string' && pattern.test(value);
const colour = matching(/^#[0-9a-f]{6}$/i);

const isBoolean = (value) => typeof value === 'boolean';

const RULES = {
  mode: (value) => MODES.includes(value),
  minutes: within(0.5, 180),
  warningSeconds: within(0, 3600),
  autostart: isBoolean,
  eachSlide: isBoolean,
  sound: isBoolean,
  flash: isBoolean,
  progress: isBoolean,
  corner: (value) => CORNERS.includes(value),
  size: within(20, 120),
  radius: within(0, 60),
  opacity: within(40, 100),
  font: matching(/^[\p{L}\p{N} -]{1,60}$/u),
  background: colour,
  text: colour,
  warning: colour,
  overBackground: colour,
  overText: colour,
};

export const isValid = (name, value) => RULES[name](value);

export const withDefaults = (stored) =>
  Object.fromEntries(
    Object.entries(DEFAULTS).map(([name, fallback]) => [name, isValid(name, stored[name]) ? stored[name] : fallback]),
  );

export const loadSettings = async () => withDefaults(await chrome.storage.sync.get());

export const onSettingsChange = (listener) =>
  chrome.storage.sync.onChanged.addListener(async () => listener(await loadSettings()));

const isFraction = within(0, 1);

export async function loadPlace() {
  const { place } = await chrome.storage.local.get('place');
  return isFraction(place?.x) && isFraction(place?.y) ? place : null;
}

export const savePlace = (place) => chrome.storage.local.set({ place });

export const forgetPlace = () => chrome.storage.local.remove('place');

export const onPlaceChange = (listener) =>
  chrome.storage.local.onChanged.addListener(async () => listener(await loadPlace()));
