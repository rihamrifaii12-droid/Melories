import { Injectable, signal } from '@angular/core';
import { CompositionInstrument } from '../models/composition.model';
import { Voice } from './instruments/instrument';
import { INSTRUMENTS, preloadInstrumentSamples } from './instruments/registry';
import { noteToFrequency } from './pitch';

function impulseResponse(context: BaseAudioContext): AudioBuffer {
  const frames = Math.ceil(context.sampleRate * 1.45);
  const buffer = context.createBuffer(2, frames, context.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let frame = 0; frame < frames; frame++) {
      samples[frame] = (Math.random() * 2 - 1) * (1 - frame / frames) ** 3;
    }
  }
  return buffer;
}

export function createAudioMix(context: BaseAudioContext, volume: number, reverbMix: number) {
  const master = context.createGain();
  const dry = context.createGain();
  const wet = context.createGain();
  const reverb = context.createConvolver();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  reverb.buffer = impulseResponse(context);

  master.gain.value = volume;
  dry.gain.value = 1 - reverbMix;
  wet.gain.value = reverbMix;
  master.connect(dry).connect(analyser);
  master.connect(reverb).connect(wet).connect(analyser);
  analyser.connect(context.destination);
  return { master, dry, wet, analyser };
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) throw new RangeError('Le niveau audio doit être un nombre.');
  return Math.max(0, Math.min(value, 1));
}

@Injectable({ providedIn: 'root' })
export class AudioEngineService {
  private context?: AudioContext;
  private sampleDecoder?: OfflineAudioContext;
  private mix?: ReturnType<typeof createAudioMix>;

  private readonly volumeState = signal(0.65);
  private readonly reverbState = signal(0.18);
  private readonly playingState = signal(false);
  private readonly stepState = signal(0);

  readonly volume = this.volumeState.asReadonly();
  readonly reverbMix = this.reverbState.asReadonly();
  readonly isPlaying = this.playingState.asReadonly();
  readonly currentStep = this.stepState.asReadonly();

  get analyser(): AnalyserNode | undefined {
    return this.mix?.analyser;
  }

  async unlock(): Promise<AudioContext> {
    const context = this.getOrCreateContext();
    if (context.state !== 'running') await context.resume();
    return context;
  }

  async preloadInstruments(ids: Iterable<CompositionInstrument>, context?: BaseAudioContext): Promise<void> {
    // Decode at studio entry without unlocking the real-time audio route.
    try {
      const decoder = context ?? (this.sampleDecoder ??= new OfflineAudioContext(1, 1, 44100));
      await preloadInstrumentSamples(decoder, ids);
    } catch {
      // If the decoder is unavailable, the instruments still have their synthetic voices.
    }
  }

  setVolume(value: number): void {
    const volume = clampUnit(value);
    this.volumeState.set(volume);
    if (this.mix && this.context) {
      this.mix.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.015);
    }
  }

  setReverbMix(value: number): void {
    const reverbMix = clampUnit(value);
    this.reverbState.set(reverbMix);
    if (this.mix && this.context) {
      this.mix.dry.gain.setTargetAtTime(1 - reverbMix, this.context.currentTime, 0.015);
      this.mix.wet.gain.setTargetAtTime(reverbMix, this.context.currentTime, 0.015);
    }
  }

  setTransport(playing: boolean, step: number): void {
    this.playingState.set(playing);
    this.stepState.set(step);
  }

  playNote(instrument: CompositionInstrument, pitch: string, durationSec: number, when?: number): Voice {
    const frequency = noteToFrequency(pitch);
    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      throw new RangeError('La durée de la note doit être positive.');
    }
    if (when !== undefined && (!Number.isFinite(when) || when < 0)) {
      throw new RangeError('L’instant de lecture doit être positif ou nul.');
    }

    const context = this.getOrCreateContext();
    if (context.state !== 'running') void this.unlock().catch(() => undefined);
    return INSTRUMENTS[instrument].play(
      context, this.mix!.master, frequency, durationSec, Math.max(when ?? context.currentTime, context.currentTime),
    );
  }

  private getOrCreateContext(): AudioContext {
    if (!this.context || this.context.state === 'closed') {
      const context = new AudioContext();
      this.mix = createAudioMix(context, this.volume(), this.reverbMix());
      this.context = context;
    }
    return this.context;
  }
}
