import { Instrument, oscillator, scheduleVoice } from './instrument';

export const piano = {
  id: 'piano',
  name: 'Piano',
  color: 'var(--burgundy)',
  description: 'Des touches feutrées, comme des mots laissés dans la marge.',
  play(context, destination, frequency, duration, when) {
    const envelope = context.createGain();
    envelope.connect(destination);
    const emphasis = context.createGain();
    emphasis.gain.value = 0.32;
    emphasis.connect(envelope);
    const triangle = oscillator(context, 'triangle', frequency, envelope);
    const sine = oscillator(context, 'sine', frequency, emphasis);
    sine.detune.value = 5;

    const release = 0.12;
    const attack = Math.min(0.006, duration / 2);
    const end = when + duration + release;
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.linearRampToValueAtTime(0.21, when + attack);
    envelope.gain.exponentialRampToValueAtTime(0.035, when + duration);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    return scheduleVoice(when, end, [triangle, sine], [envelope, emphasis]);
  },
} satisfies Instrument;
