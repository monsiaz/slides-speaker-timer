import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freshCountdown, readCountdown, resetCountdown, toggleCountdown } from '../extension/countdown.js';

const FIVE_MINUTES = { minutes: 5, warningSeconds: 60 };
const at = (seconds) => seconds * 1000;
const started = toggleCountdown(freshCountdown(), 0);
const read = (countdown, seconds, settings = FIVE_MINUTES) => readCountdown(countdown, settings, at(seconds));

test('waits at the full time until started', () => {
  assert.deepEqual(read(freshCountdown(), 90), { text: '5:00', phase: 'calm' });
});

test('warns before the end, then counts the time over', () => {
  assert.deepEqual(read(started, 239), { text: '1:01', phase: 'calm' });
  assert.deepEqual(read(started, 240), { text: '1:00', phase: 'warning' });
  assert.deepEqual(read(started, 300), { text: '0:00', phase: 'over' });
  assert.deepEqual(read(started, 342), { text: '+0:42', phase: 'over' });
});

test('follows the chosen duration and warning', () => {
  const settings = { minutes: 1.5, warningSeconds: 0 };
  assert.deepEqual(read(started, 0, settings), { text: '1:30', phase: 'calm' });
  assert.deepEqual(read(started, 89, settings), { text: '0:01', phase: 'calm' });
  assert.equal(read(started, 0, { minutes: 90, warningSeconds: 60 }).text, '90:00');
});

test('keeps the time left across a pause', () => {
  const paused = toggleCountdown(started, at(100));
  assert.equal(read(paused, 900).text, '3:20');
  assert.equal(read(toggleCountdown(paused, at(900)), 910).text, '3:10');
});

test('reset keeps a running countdown running and a paused one paused', () => {
  assert.equal(read(resetCountdown(started, at(100)), 110).text, '4:50');
  const paused = toggleCountdown(started, at(100));
  assert.equal(read(resetCountdown(paused, at(100)), 110).text, '5:00');
});
