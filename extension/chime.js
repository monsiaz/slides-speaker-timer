const NOTES = [659, 784, 988];
const SPACING = 0.18;
const LENGTH = 0.9;

export function playChime() {
  const audio = new AudioContext();
  const end = audio.currentTime + SPACING * NOTES.length + LENGTH;
  NOTES.forEach((frequency, index) => {
    const start = audio.currentTime + index * SPACING;
    const tone = new OscillatorNode(audio, { frequency });
    const volume = new GainNode(audio, { gain: 0 });
    volume.gain.linearRampToValueAtTime(0.25, start + 0.02);
    volume.gain.setValueAtTime(0.25, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, start + LENGTH);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(end);
    if (index === NOTES.length - 1) tone.addEventListener('ended', () => audio.close());
  });
}
