import { Instrument, oscillator, scheduleVoice } from './instrument';

export const violon = {
  id: 'violon',
  name: 'Violon',
  color: 'var(--pink)',
  description: 'Un archet qui s’attarde sur les syllabes d’un souvenir.',
  play(context, destination, frequency, duration, when) {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2200;
    const envelope = context.createGain();
    filter.connect(envelope).connect(destination);
    const bow = oscillator(context, 'sawtooth', frequency, filter);

    const depth = context.createGain();
    depth.gain.value = 19;
    depth.connect(bow.detune);
    const vibrato = oscillator(context, 'sine', 5.5, depth);

    const end = when + duration + 0.14;
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(0.16, when + Math.min(0.12, duration * 0.65));
    envelope.gain.setValueAtTime(0.14, when + duration);
    envelope.gain.linearRampToValueAtTime(0, end);
    return scheduleVoice(when, end, [bow, vibrato], [depth, filter, envelope]);
  },
} satisfies Instrument;
