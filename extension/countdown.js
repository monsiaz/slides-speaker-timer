export const freshCountdown = () => ({ elapsed: 0, since: null });

export const isRunning = (countdown) => countdown.since !== null;

const elapsedAt = (countdown, now) => countdown.elapsed + (isRunning(countdown) ? now - countdown.since : 0);

export const toggleCountdown = (countdown, now) =>
  isRunning(countdown) ? { elapsed: elapsedAt(countdown, now), since: null } : { ...countdown, since: now };

export const resetCountdown = (countdown, now) => ({ elapsed: 0, since: isRunning(countdown) ? now : null });

export function readCountdown(countdown, { minutes, warningSeconds }, now) {
  const left = Math.ceil((minutes * 60_000 - elapsedAt(countdown, now)) / 1000);
  const seconds = Math.abs(left);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if (left <= 0) return { text: left < 0 ? `+${clock}` : clock, phase: 'over' };
  return { text: clock, phase: left <= warningSeconds ? 'warning' : 'calm' };
}
