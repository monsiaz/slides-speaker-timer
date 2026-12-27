const MINUTE = 60_000;

export const freshCountdown = () => ({ elapsed: 0, since: null, extra: 0 });

export const isRunning = (countdown) => countdown.since !== null;

export const isFresh = (countdown) => !isRunning(countdown) && countdown.elapsed === 0;

const elapsedAt = (countdown, now) => countdown.elapsed + (isRunning(countdown) ? now - countdown.since : 0);

export const toggleCountdown = (countdown, now) =>
  isRunning(countdown)
    ? { ...countdown, elapsed: elapsedAt(countdown, now), since: null }
    : { ...countdown, since: now };

export const resetCountdown = (countdown, now) => ({ ...freshCountdown(), since: isRunning(countdown) ? now : null });

export const addMinute = (countdown) => ({ ...countdown, extra: countdown.extra + MINUTE });

function formatClock(totalSeconds) {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function timeLeft(seconds) {
  return seconds < 0 ? `+${formatClock(-seconds)}` : formatClock(seconds);
}

export function readCountdown(countdown, { mode, minutes, warningSeconds }, now) {
  if (mode === 'clock') {
    const text = new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return { text, phase: 'calm', progress: 0 };
  }
  const total = minutes * MINUTE + countdown.extra;
  const elapsed = elapsedAt(countdown, now);
  const left = Math.ceil((total - elapsed) / 1000);
  const text = mode === 'stopwatch' ? formatClock(Math.floor(elapsed / 1000)) : timeLeft(left);
  const progress = Math.min(1, elapsed / total);
  if (left <= 0) return { text, phase: 'over', progress };
  return { text, phase: left <= warningSeconds ? 'warning' : 'calm', progress };
}
