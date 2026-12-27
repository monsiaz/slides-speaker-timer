import { createBar } from './bar.js';
import { DEFAULTS, THEMES, isValid, loadSettings, withDefaults } from './settings.js';

const PREVIEW_SIZE = 24;

const form = document.querySelector('form');
const themes = document.querySelector('#themes');
const durations = document.querySelector('#durations');
const status = document.querySelector('[role=status]');
const previews = [...document.querySelectorAll('.preview')].map((host) => ({
  view: createBar(host),
  phase: host.dataset.phase,
}));

const spentBy = {
  calm: () => 0,
  warning: ({ minutes, warningSeconds }) => minutes * 60 - Math.min(warningSeconds, minutes * 60),
  over: ({ minutes }) => minutes * 60 + 15,
};

const readField = (field) => (['number', 'range'].includes(field.type) ? field.valueAsNumber : field.value.trim());

const themeOf = (settings) =>
  Object.keys(THEMES).find((name) =>
    Object.entries(THEMES[name]).every(([colour, value]) => settings[colour] === value),
  );

function showPreviews(settings) {
  for (const { view, phase } of previews) {
    view.paint({ ...settings, size: PREVIEW_SIZE });
    view.show({ elapsed: spentBy[phase](settings) * 1000, since: null }, settings, 0);
  }
  const current = themeOf(settings);
  for (const button of themes.children) button.setAttribute('aria-pressed', String(button.value === current));
  for (const button of durations.children)
    button.setAttribute('aria-pressed', String(Number(button.value) === settings.minutes));
  for (const output of form.querySelectorAll('output'))
    output.value = `${settings[output.previousElementSibling.name]} px`;
}

function fillForm(settings) {
  for (const [name, value] of Object.entries(settings)) form.elements[name].value = value;
  showPreviews(settings);
}

async function save(changes) {
  try {
    await chrome.storage.sync.set(changes);
    status.textContent = 'Saved';
  } catch (error) {
    status.textContent = `Not saved: ${error.message}`;
  }
}

function readForm() {
  const entered = Object.keys(DEFAULTS).map((name) => [name, readField(form.elements[name])]);
  return Object.fromEntries(entered.filter(([name, value]) => isValid(name, value)));
}

const showForm = () => showPreviews(withDefaults(readForm()));

function saveForm() {
  showForm();
  return save(readForm());
}

for (const [name, colours] of Object.entries(THEMES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = name;
  button.textContent = name;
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

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', saveForm);
form.addEventListener('input', showForm);
document.querySelector('#restore').addEventListener('click', () => {
  fillForm(DEFAULTS);
  save(DEFAULTS);
});

fillForm(await loadSettings());
