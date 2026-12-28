import { createBar } from './bar.js';
import { playChime } from './chime.js';
import { addMinute, freshCountdown, isFresh, isRunning, resetCountdown, toggleCountdown } from './countdown.js';
import { loadPlace, loadSettings, onPlaceChange, onSettingsChange, savePlace } from './settings.js';

const MARGIN = '16px';
const HOST_STYLE = 'position: fixed; margin: 0; padding: 0; border: 0; background: none; overflow: visible;';
const POINTER_EVENTS = ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'contextmenu'];

const isDeck = () => location.host === 'docs.google.com' && location.pathname.startsWith('/presentation/');

// Outside Google Slides the timer is only on a page where it was asked for.
const isPresenting = () =>
  !isDeck() ||
  location.pathname.endsWith('/present') ||
  document.fullscreenElement !== null ||
  document.querySelector('.punch-full-screen-element, .punch-present-iframe') !== null;

export const slideFromAddress = (search, hash) =>
  new URLSearchParams(hash.slice(1)).get('slide') ?? new URLSearchParams(search).get('slide');

const slideInAddress = () => slideFromAddress(location.search, location.hash);

function moveToCorner(host, corner) {
  const [vertical, horizontal] = corner.split('-');
  host.style.inset = 'auto';
  host.style.translate = 'none';
  host.style[vertical] = MARGIN;
  host.style[horizontal] = MARGIN;
}

// A share of the free space, so the timer stays on screen when the window changes size.
function moveToPlace(host, { x, y }) {
  host.style.inset = `${y * 100}% auto auto ${x * 100}%`;
  host.style.translate = `${-x * 100}% ${-y * 100}%`;
}

const clamp = (value) => Math.max(0, Math.min(1, value));

export const dragFraction = (position, freeSpace) => (freeSpace <= 0 ? 0 : clamp(position / freeSpace));

// Google Slides goes to the next slide on any click that reaches the page.
function keepClicksFromSlides(host) {
  for (const type of POINTER_EVENTS) host.addEventListener(type, (event) => event.stopPropagation());
  host.addEventListener('mousedown', (event) => event.preventDefault());
}

function makeDraggable(host, bar) {
  bar.style.cursor = 'grab';
  bar.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const box = host.getBoundingClientRect();
    let place = null;
    const drag = ({ clientX, clientY }) => {
      place = {
        x: dragFraction(box.left + clientX - event.clientX, innerWidth - box.width),
        y: dragFraction(box.top + clientY - event.clientY, innerHeight - box.height),
      };
      moveToPlace(host, place);
    };
    const drop = () => {
      bar.removeEventListener('pointermove', drag);
      if (place) savePlace(place);
    };
    bar.setPointerCapture(event.pointerId);
    bar.addEventListener('pointermove', drag);
    bar.addEventListener('lostpointercapture', drop, { once: true });
  });
}

// Chrome draws nothing above a full screen element except what it contains.
function followSlideshow(host, isHidden) {
  const stage = document.fullscreenElement ?? document.documentElement;
  if (host.parentElement !== stage) stage.append(host);
  const isOpen = host.matches(':popover-open');
  const shouldOpen = isPresenting() && !isHidden;
  if (shouldOpen && !isOpen) host.showPopover();
  if (!shouldOpen && isOpen) host.hidePopover();
}

export async function mountTimer() {
  let settings = await loadSettings();
  let place = await loadPlace();
  let countdown = freshCountdown();
  let phase = 'calm';
  let isHidden = false;
  let wasPresenting = false;
  let slide = slideInAddress();

  const host = document.createElement('slides-speaker-timer');
  host.popover = 'manual';
  host.style.cssText = HOST_STYLE;
  const view = createBar(host);

  const show = () => {
    const reading = view.show(countdown, settings, Date.now());
    const isTimeUp = reading.phase === 'over' && phase !== 'over' && isRunning(countdown);
    phase = reading.phase;
    if (isTimeUp && settings.sound && isPresenting()) playChime();
  };
  const move = () => (place ? moveToPlace(host, place) : moveToCorner(host, settings.corner));
  const applySettings = (next) => {
    settings = next;
    view.paint(settings);
    move();
    show();
  };
  const change = (next) => {
    if (settings.mode === 'clock') return;
    countdown = next(countdown, Date.now());
    show();
  };
  const follow = () => {
    const presenting = isPresenting();
    if (!presenting && wasPresenting && settings.autostart) {
      countdown = freshCountdown();
      show();
    }
    if (presenting && !wasPresenting && settings.autostart && isFresh(countdown)) change(toggleCountdown);
    wasPresenting = presenting;
    const nextSlide = slideInAddress();
    if (slide !== nextSlide) {
      slide = nextSlide;
      if (presenting && settings.eachSlide) {
        change(resetCountdown);
        if (settings.autostart && !isRunning(countdown)) change(toggleCountdown);
      }
    }
    followSlideshow(host, isHidden);
  };
  const actions = {
    toggle: () => change(toggleCountdown),
    reset: () => change(resetCountdown),
    'add-minute': () => change(addMinute),
    hide: () => {
      isHidden = !isHidden;
      follow();
    },
  };

  applySettings(settings);
  onSettingsChange(applySettings);
  onPlaceChange((next) => {
    place = next;
    move();
  });
  keepClicksFromSlides(host);
  makeDraggable(host, view.bar);

  view.toggle.addEventListener('click', actions.toggle);
  view.reset.addEventListener('click', actions.reset);
  view.addMinute.addEventListener('click', actions['add-minute']);
  view.hide.addEventListener('click', actions.hide);
  chrome.runtime.onMessage.addListener((command, _sender, answer) => {
    if (isPresenting()) actions[command]();
    answer(isPresenting());
  });
  follow();
  document.addEventListener('fullscreenchange', follow);
  setInterval(() => {
    follow();
    show();
  }, 250);
}
