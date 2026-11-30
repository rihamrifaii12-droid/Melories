import { Instrument, noiseBuffer, oscillator, scheduleVoice } from './instrument';

export const nay = {
  id: 'nay',
  name: 'Nay',
  color: 'var(--apricot-light)',
  description: 'Un souffle de roseau, léger comme le bord d’une lettre.',
  play(context, destination, frequency, duration, when) {
    const envelope = context.createGain();
    envelope.connect(destination);
    const tone = oscillator(context, 'sine', frequency, envelope);

    const depth = context.createGain();
    depth.gain.value = 10;
    depth.connect(tone.detune);
    const vibrato = oscillator(context, 'sine', 4.7, depth);

    const breath = context.createBufferSource();
    breath.buffer = noiseBuffer(context, Math.ceil(context.sampleRate * 0.15));
    breath.loop = true;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = Math.min(3000, Math.max(600, frequency * 2));
    band.Q.value = 1.1;
    const breathLevel = context.createGain();
    breathLevel.gain.value = 0.38;
    breath.connect(band).connect(breathLevel).connect(envelope);

    const end = when + duration + 0.12;
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(0.15, when + Math.min(0.065, duration / 2));
    envelope.gain.setValueAtTime(0.13, when + duration);
    envelope.gain.linearRampToValueAtTime(0, end);
    return scheduleVoice(when, end, [tone, vibrato, breath], [depth, band, breathLevel, envelope]);
  },
} satisfies Instrument;
