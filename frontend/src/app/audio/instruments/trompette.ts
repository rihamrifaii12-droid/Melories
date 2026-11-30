import { Instrument, oscillator, scheduleVoice } from './instrument';

export const trompette = {
  id: 'trompette',
  name: 'Trompette',
  color: 'var(--olive)',
  description: 'Une lumière franche qui traverse le silence.',
  play(context, destination, frequency, duration, when) {
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = Math.min(2600, Math.max(850, frequency * 2.5));
    filter.Q.value = 0.8;
    const envelope = context.createGain();
    filter.connect(envelope).connect(destination);
    const edge = context.createGain();
    edge.gain.value = 0.27;
    edge.connect(filter);
    const saw = oscillator(context, 'sawtooth', frequency, filter);
    const square = oscillator(context, 'square', frequency, edge);

    const end = when + duration + 0.075;
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(0.24, when + Math.min(0.035, duration * 0.35));
    envelope.gain.linearRampToValueAtTime(0.17, when + Math.min(0.08, duration * 0.7));
    envelope.gain.setValueAtTime(0.15, when + duration);
    envelope.gain.linearRampToValueAtTime(0, end);
    return scheduleVoice(when, end, [saw, square], [filter, edge, envelope]);
  },
} satisfies Instrument;
