import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
// @ts-expect-error Le module CommonJS du backend n’a pas de déclaration TypeScript.
import backendFields from '../../../../backend/src/models/composition-fields.js';
import { AudioEngineService } from './audio-engine.service';
import { INSTRUMENTS } from './instruments/registry';

class MockParam {
  value = 0;
  setValueAtTime = vi.fn();
  setTargetAtTime = vi.fn();
  linearRampToValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}

class MockNode {
  readonly gain = new MockParam();
  readonly frequency = new MockParam();
  readonly detune = new MockParam();
  readonly delayTime = new MockParam();
  readonly Q = new MockParam();
  type?: string;
  buffer?: AudioBuffer;
  fftSize?: number;
  connect = vi.fn((target: MockNode | MockParam) => target);
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
  onended?: () => void;
}

class MockBaseContext {
  sampleRate = 44100;
  currentTime = 0.25;
  destination = new MockNode();
  createGain = vi.fn(() => new MockNode());
  createConvolver = vi.fn(() => new MockNode());
  createAnalyser = vi.fn(() => new MockNode());
  createDelay = vi.fn(() => new MockNode());
  createBiquadFilter = vi.fn(() => new MockNode());
  createOscillator = vi.fn(() => new MockNode());
  createBufferSource = vi.fn(() => new MockNode());
  createBuffer(channels: number, frames: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(frames));
    return { numberOfChannels: channels, getChannelData: (channel: number) => data[channel] };
  }
}

describe('Registre des instruments', () => {
  it('contient exactement les six identifiants de l’enum backend', () => {
    const keys = Object.keys(INSTRUMENTS);
    expect(keys).toHaveLength(6);
    expect([...keys].sort()).toEqual([...backendFields.instruments].sort());
    for (const [key, instrument] of Object.entries(INSTRUMENTS)) {
      expect(instrument.id).toBe(key);
      expect(instrument.name.length).toBeGreaterThan(0);
      expect(instrument.description.length).toBeGreaterThan(0);
    }
  });

  it('programme chaque instrument sans exiger un AudioContext temps réel', () => {
    for (const instrument of Object.values(INSTRUMENTS)) {
      const mock = new MockBaseContext();
      const context = mock as unknown as BaseAudioContext;
      const voice = instrument.play(context, context.destination, 261.63, 0.3, 0.5);
      const sources = [...mock.createOscillator.mock.results, ...mock.createBufferSource.mock.results];
      expect(sources.length).toBeGreaterThan(0);
      for (const { value } of sources) {
        expect(value.start).toHaveBeenCalledWith(0.5);
        expect(value.stop).toHaveBeenCalledWith(voice.endsAt);
      }
      voice.stop();
      for (const { value } of sources) expect(value.disconnect).toHaveBeenCalledOnce();
    }
  });

  it('évite le délai minimum d’une boucle Web Audio sur les notes aiguës', () => {
    const mock = new MockBaseContext();
    const context = mock as unknown as BaseAudioContext;
    INSTRUMENTS.oud.play(context, context.destination, 261.63, 0.2, 0.5);
    expect(mock.createDelay).toHaveBeenCalledOnce();
    const delay = mock.createDelay.mock.results[0].value;
    expect(delay.delayTime.linearRampToValueAtTime).toHaveBeenCalledOnce();

    INSTRUMENTS.oud.play(context, context.destination, 523.25, 0.2, 0.8);
    expect(mock.createDelay).toHaveBeenCalledOnce();
    const samples: Float32Array = mock.createBufferSource.mock.results[1].value.buffer!.getChannelData(0);
    expect(samples.slice(130, 160).some((sample) => sample !== 0)).toBe(true);
  });
});

describe('AudioEngineService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('crée le contexte à la demande et relie les voies sèche et réverbérée à l’analyseur', async () => {
    const context = Object.assign(new MockBaseContext(), {
      state: 'suspended',
      resume: vi.fn(async () => { context.state = 'running'; }),
    });
    const createContext = vi.fn(function () { return context; });
    vi.stubGlobal('AudioContext', createContext);

    const engine = TestBed.inject(AudioEngineService);
    engine.setVolume(1.4);
    engine.setReverbMix(0.25);
    expect(createContext).not.toHaveBeenCalled();
    expect(engine.analyser).toBeUndefined();

    await engine.unlock();
    await engine.unlock();
    expect(createContext).toHaveBeenCalledOnce();
    expect(context.resume).toHaveBeenCalledOnce();
    const [master, dry, wet] = context.createGain.mock.results.map(({ value }) => value);
    const reverb = context.createConvolver.mock.results[0].value;
    const analyser = context.createAnalyser.mock.results[0].value;

    expect(master.gain.value).toBe(1);
    expect(dry.gain.value).toBe(0.75);
    expect(wet.gain.value).toBe(0.25);
    expect(master.connect).toHaveBeenCalledWith(dry);
    expect(master.connect).toHaveBeenCalledWith(reverb);
    expect(reverb.connect).toHaveBeenCalledWith(wet);
    expect(dry.connect).toHaveBeenCalledWith(analyser);
    expect(wet.connect).toHaveBeenCalledWith(analyser);
    expect(analyser.connect).toHaveBeenCalledWith(context.destination);
    expect(reverb.buffer?.numberOfChannels).toBe(2);
    expect(engine.analyser).toBe(analyser);

    engine.setReverbMix(-0.2);
    expect(engine.reverbMix()).toBe(0);
    expect(wet.gain.setTargetAtTime).toHaveBeenCalledWith(0, 0.25, 0.015);
    engine.playNote('piano', 'A4', 0.2, 0.6);
    expect(context.createOscillator.mock.results[0].value.frequency.value).toBe(440);
    expect(context.createOscillator.mock.results[0].value.start).toHaveBeenCalledWith(0.6);
  });
});
