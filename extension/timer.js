import { createBar } from './bar.js';
import { freshCountdown, resetCountdown, toggleCountdown } from './countdown.js';
import { loadSettings, onSettingsChange } from './settings.js';

const MARGIN = '16px';
const HOST_STYLE = 'position: fixed; margin: 0; padding: 0; border: 0; background: none; overflow: visible;';
const POINTER_EVENTS = ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'contextmenu'];

const isPresenting = () =>
  location.pathname.endsWith('/present') ||
  document.fullscreenElement !== null ||
  document.querySelector('.punch-full-screen-element, .punch-present-iframe') !== null;

function moveToCorner(host, corner) {
  const [vertical, horizontal] = corner.split('-');
  host.style.inset = 'auto';
  host.style[vertical] = MARGIN;
  host.style[horizontal] = MARGIN;
}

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
    const drag = ({ clientX, clientY }) => {
      const left = Math.max(0, Math.min(innerWidth - box.width, box.left + clientX - event.clientX));
      const top = Math.max(0, Math.min(innerHeight - box.height, box.top + clientY - event.clientY));
      host.style.inset = `${top}px auto auto ${left}px`;
    };
    bar.setPointerCapture(event.pointerId);
    bar.addEventListener('pointermove', drag);
    bar.addEventListener('lostpointercapture', () => bar.removeEventListener('pointermove', drag), { once: true });
  });
}

// Chrome draws nothing above a full screen element except what it contains.
function followSlideshow(host) {
  const stage = document.fullscreenElement ?? document.documentElement;
  if (host.parentElement !== stage) stage.append(host);
  const isOpen = host.matches(':popover-open');
  if (isPresenting() && !isOpen) host.showPopover();
  if (!isPresenting() && isOpen) host.hidePopover();
}

export async function mountTimer() {
  let settings = await loadSettings();
  let countdown = freshCountdown();

  const host = document.createElement('slides-speaker-timer');
  host.popover = 'manual';
  host.style.cssText = HOST_STYLE;
  const view = createBar(host);

  const show = () => view.show(countdown, settings, Date.now());
  const applySettings = (next) => {
    if (next.corner !== settings.corner) moveToCorner(host, next.corner);
    settings = next;
    view.paint(settings);
    show();
  };

  moveToCorner(host, settings.corner);
  applySettings(settings);
  onSettingsChange(applySettings);
  keepClicksFromSlides(host);
  makeDraggable(host, view.bar);

  view.toggle.addEventListener('click', () => {
    countdown = toggleCountdown(countdown, Date.now());
    show();
  });
  view.reset.addEventListener('click', () => {
    countdown = resetCountdown(countdown, Date.now());
    show();
  });
  followSlideshow(host);
  document.addEventListener('fullscreenchange', () => followSlideshow(host));
  setInterval(() => {
    followSlideshow(host);
    show();
  }, 250);
}
