import { createBar } from './bar.js';
import { freshCountdown } from './countdown.js';
import { showOrHide } from './page.js';
import { DEFAULTS, THEMES, forgetPlace, isValid, loadSettings, withDefaults } from './settings.js';

const PREVIEW_SIZE = 24;
const SHORTCUTS_PAGE = 'chrome://extensions/shortcuts';

const message = chrome.i18n.getMessage;

document.documentElement.lang = chrome.i18n.getUILanguage();
for (const element of document.querySelectorAll('[data-text]')) element.textContent = message(element.dataset.text);
document.querySelector('#help').href = message('helpUrl');
document.querySelector('#support').href = message('supportUrl');

const form = document.querySelector('form');
const themes = document.querySelector('#themes');
const durations = document.querySelector('#durations');
const status = document.querySelector('[role=status]');
const onThisPage = document.querySelector('#on-this-page');
const previews = [...document.querySelectorAll('.preview')].map((host) => ({
  view: createBar(host, { preview: true }),
  phase: host.dataset.phase,
}));

const spentBy = {
  calm: () => 0,
  warning: ({ minutes, warningSeconds }) => minutes * 60 - Math.min(warningSeconds, minutes * 60),
  over: ({ minutes }) => minutes * 60 + 15,
};

function readField(field) {
  if (field.type === 'checkbox') return field.checked;
  return ['number', 'range'].includes(field.type) ? field.valueAsNumber : field.value.trim();
}

function writeField(field, value) {
  if (field.type === 'checkbox') field.checked = value;
  else field.value = value;
}

const themeOf = (settings) =>
  Object.keys(THEMES).find((name) =>
    Object.entries(THEMES[name]).every(([colour, value]) => settings[colour] === value),
  );

function showPreviews(settings) {
  for (const { view, phase } of previews) {
    view.paint({ ...settings, size: PREVIEW_SIZE });
    view.show({ ...freshCountdown(), elapsed: spentBy[phase](settings) * 1000 }, settings, Date.now());
  }
  const current = themeOf(settings);
  for (const button of themes.children) button.setAttribute('aria-pressed', String(button.value === current));
  for (const button of durations.children)
    button.setAttribute('aria-pressed', String(Number(button.value) === settings.minutes));
  for (const output of form.querySelectorAll('output'))
    output.value = `${settings[output.previousElementSibling.name]}${output.dataset.unit ?? ' px'}`;
}

const VALIDATED_FIELDS = [
  ['minutes', message('invalidMinutes')],
  ['warningSeconds', message('invalidWarningSeconds')],
];

function validateFields() {
  for (const [name, errorText] of VALIDATED_FIELDS) {
    const field = form.elements[name];
    const error = document.querySelector(`#${name}-error`);
    const valid = isValid(name, readField(field));
    error.hidden = valid;
    error.textContent = valid ? '' : errorText;
    field.setAttribute('aria-invalid', String(!valid));
    if (valid) field.removeAttribute('aria-describedby');
    else field.setAttribute('aria-describedby', error.id);
  }
}

function fillForm(settings) {
  for (const [name, value] of Object.entries(settings)) writeField(form.elements[name], value);
  validateFields();
  showPreviews(settings);
}

let statusTimer;

function setStatus(text, { isError = false, transient = false } = {}) {
  clearTimeout(statusTimer);
  status.textContent = text;
  status.classList.toggle('error', isError);
  if (transient) {
    statusTimer = setTimeout(() => {
      status.textContent = '';
    }, 2000);
  }
}

async function save(changes) {
  try {
    await chrome.storage.sync.set(changes);
    setStatus(message('saved'), { transient: true });
  } catch (error) {
    setStatus(message('notSaved', error.message), { isError: true });
  }
}

function readForm() {
  const entered = Object.keys(DEFAULTS).map((name) => [name, readField(form.elements[name])]);
  return Object.fromEntries(entered.filter(([name, value]) => isValid(name, value)));
}

function showForm() {
  validateFields();
  showPreviews(withDefaults(readForm()));
}

function saveForm(event) {
  showForm();
  const target = event?.target;
  if (target?.name && target.name in DEFAULTS && !isValid(target.name, readField(target))) return;
  return save(readForm());
}

for (const [name, colours] of Object.entries(THEMES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = name;
  button.textContent = message(`theme${name}`);
  button.style.background = colours.background;
  button.style.color = colours.text;
  button.addEventListener('click', () => {
    for (const [colour, value] of Object.entries(colours)) form.elements[colour].value = value;
    saveForm();
  });
  themes.append(button);
}

durations.addEventListener('click', ({ target }) => {
  if (!target.value) return;
  form.elements.minutes.value = target.value;
  saveForm();
});

// The popup has no tab of its own; the options page does, and there is no other page to act on.
async function offerThisPage() {
  if (await chrome.tabs.getCurrent()) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  onThisPage.hidden = false;
  document.querySelector('#intro').hidden = true;
  onThisPage.addEventListener('click', async () => {
    try {
      await showOrHide(tab);
      window.close();
    } catch {
      setStatus(message('notOnThisPage'), { isError: true });
    }
  });
}

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', saveForm);
form.addEventListener('input', showForm);
form.elements.corner.addEventListener('change', forgetPlace);
document.querySelector('#restore').addEventListener('click', () => {
  fillForm(DEFAULTS);
  save(DEFAULTS);
  forgetPlace();
});

for (const { description, shortcut } of await chrome.commands.getAll()) {
  if (!description) continue;
  const name = document.createElement('dt');
  name.textContent = description;
  const keys = document.createElement('dd');
  keys.textContent = shortcut || message('noShortcut');
  document.querySelector('#shortcuts').append(name, keys);
}
document
  .querySelector('#change-shortcuts')
  .addEventListener('click', () => chrome.tabs.create({ url: SHORTCUTS_PAGE }));

fillForm(await loadSettings());
offerThisPage();
