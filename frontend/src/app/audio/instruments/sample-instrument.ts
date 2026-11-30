import { noteToFrequency } from '../pitch';
import { Instrument, scheduleVoice, Voice } from './instrument';

interface Sample {
  frequency: number;
  buffer: AudioBuffer;
  level: number;
  loop?: { start: number; end: number };
}

export function samplePlaybackRate(semitones: number): number {
  return 2 ** (semitones / 12);
}

export function nearestSample<T extends { frequency: number }>(frequency: number, samples: readonly T[]): T | undefined {
  let nearest: T | undefined;
  let distance = Infinity;
  for (const sample of samples) {
    const difference = Math.abs(Math.log2(frequency / sample.frequency));
    if (difference < distance) {
      nearest = sample;
      distance = difference;
    }
  }
  return nearest;
}

function sampleLevel(buffer: AudioBuffer): number {
  const size = Math.max(1, Math.round(buffer.sampleRate * 0.045));
  let rms = 0;
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let start = 0; start < Math.min(samples.length, buffer.sampleRate * 0.65); start += size) {
      const end = Math.min(start + size, samples.length);
      let energy = 0;
      for (let frame = start; frame < end; frame++) {
        const sample = samples[frame];
        energy += sample * sample;
        peak = Math.max(peak, Math.abs(sample));
      }
      rms = Math.max(rms, Math.sqrt(energy / (end - start)));
    }
  }
  return rms > 0 ? Math.min(3, 0.105 / rms, 0.58 / peak) : 1;
}

// Align the loop to the fundamental, then choose the best matching waveform near its end.
function sustainLoop(buffer: AudioBuffer, frequency: number): Sample['loop'] {
  const samples = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  const start = Math.round(rate * 0.2);
  const period = rate / frequency;
  const target = Math.min(buffer.length - 2 * period, rate * 0.74);
  const nominal = Math.round(start + Math.floor((target - start) / period) * period);
  if (nominal - start < rate * 0.18) return undefined;

  let end = nominal;
  let best = Infinity;
  const radius = Math.max(1, Math.round(period / 4));
  const window = Math.max(8, Math.round(period / 2));
  for (let offset = -radius; offset <= radius; offset++) {
    let mismatch = 0;
    for (let frame = 0; frame < window; frame++) {
      const delta = samples[start + frame] - samples[nominal + offset + frame];
      mismatch += delta * delta;
    }
    if (mismatch < best) {
      best = mismatch;
      end = nominal + offset;
    }
  }
  return { start: start / rate, end: end / rate };
}

export class SampleInstrument implements Instrument {
  readonly id;
  readonly name;
  readonly color;
  readonly description;
  private samples: Sample[] = [];
  private loading?: Promise<void>;

  constructor(
    private readonly fallback: Instrument,
    private readonly notes: readonly string[],
    private readonly sustained = false,
  ) {
    this.id = fallback.id;
    this.name = fallback.name;
    this.color = fallback.color;
    this.description = fallback.description;
  }

  preload(context: BaseAudioContext): Promise<void> {
    this.loading ??= Promise.allSettled(this.notes.map(async (note): Promise<Sample> => {
      const url = new URL(`samples/${this.id}/${encodeURIComponent(note)}.mp3`, document.baseURI);
      const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error(`Échantillon indisponible : ${note}`);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      const frequency = noteToFrequency(note);
      return {
        frequency, buffer, level: sampleLevel(buffer),
        loop: this.sustained ? sustainLoop(buffer, frequency) : undefined,
      };
    })).then((results) => {
      this.samples = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
    });
    return this.loading;
  }

  play(context: BaseAudioContext, destination: AudioNode, frequency: number, duration: number, when: number): Voice {
    const sample = nearestSample(frequency, this.samples);
    if (!sample) return this.fallback.play(context, destination, frequency, duration, when);

    const source = context.createBufferSource();
    const envelope = context.createGain();
    const rate = samplePlaybackRate(12 * Math.log2(frequency / sample.frequency));
    const naturalDuration = sample.buffer.duration / rate;
    source.buffer = sample.buffer;
    source.playbackRate.setValueAtTime(rate, when);
    if (sample.loop && duration + 0.08 > sample.loop.end / rate) {
      source.loop = true;
      source.loopStart = sample.loop.start;
      source.loopEnd = sample.loop.end;
    }
    source.connect(envelope).connect(destination);

    const length = Math.min(duration + 0.08, source.loop ? Infinity : naturalDuration);
    const end = when + length;
    const fade = Math.min(0.08, length / 2);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(sample.level, when + Math.min(0.006, length / 4));
    envelope.gain.setValueAtTime(sample.level, end - fade);
    envelope.gain.linearRampToValueAtTime(0, end);
    return scheduleVoice(when, end, [source], [envelope]);
  }
}
