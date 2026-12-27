import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMinute, freshCountdown, readCountdown, resetCountdown, toggleCountdown } from '../extension/countdown.js';

const FIVE_MINUTES = { mode: 'countdown', minutes: 5, warningSeconds: 60 };
const at = (seconds) => seconds * 1000;
const started = toggleCountdown(freshCountdown(), 0);
function read(countdown, seconds, settings = FIVE_MINUTES) {
  const { text, phase } = readCountdown(countdown, settings, at(seconds));
  return { text, phase };
}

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
  const settings = { ...FIVE_MINUTES, minutes: 1.5, warningSeconds: 0 };
  assert.deepEqual(read(started, 0, settings), { text: '1:30', phase: 'calm' });
  assert.deepEqual(read(started, 89, settings), { text: '0:01', phase: 'calm' });
  assert.equal(read(started, 0, { ...FIVE_MINUTES, minutes: 90 }).text, '90:00');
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

test('an added minute is given once, and a reset takes it back', () => {
  assert.equal(read(addMinute(started), 60).text, '5:00');
  assert.deepEqual(read(addMinute(started), 310), { text: '0:50', phase: 'warning' });
  assert.equal(read(resetCountdown(addMinute(started), at(100)), 100).text, '5:00');
});

test('counts up to the same warning and end', () => {
  const settings = { ...FIVE_MINUTES, mode: 'stopwatch' };
  assert.deepEqual(read(started, 0, settings), { text: '0:00', phase: 'calm' });
  assert.deepEqual(read(started, 240, settings), { text: '4:00', phase: 'warning' });
  assert.deepEqual(read(started, 342, settings), { text: '5:42', phase: 'over' });
});

test('progress goes from 0 to 1 and stays there', () => {
  const progress = (seconds) => readCountdown(started, FIVE_MINUTES, at(seconds)).progress;
  assert.deepEqual([0, 150, 300, 900].map(progress), [0, 0.5, 1, 1]);
});
