import { vi } from 'vitest';
import { WavExportService } from './wav-export.service';

describe('Export WAV échantillonné', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('attend les décodages avant de programmer et de lancer le rendu', async () => {
    const trace: string[] = [];
    const source = {
      buffer: null, connect: (node: unknown) => node, disconnect: vi.fn(),
      playbackRate: { setValueAtTime: vi.fn() }, start: vi.fn(() => trace.push('note')), stop: vi.fn(),
    };
    const buffer = {
      duration: 1, sampleRate: 44100, numberOfChannels: 2, length: 4,
      getChannelData: () => new Float32Array([0.1, -0.1, 0.2, -0.2]),
    };
    const node = () => ({
      connect: (target: unknown) => target, disconnect: vi.fn(),
      gain: { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
    });
    const decode = vi.fn(async () => {
      await Promise.resolve();
      trace.push('decode');
      return buffer;
    });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })));
    const contextArguments = vi.fn();
    vi.stubGlobal('OfflineAudioContext', class {
      constructor(channels: number, frames: number, rate: number) {
        contextArguments(channels, frames, rate);
      }
      sampleRate = 44100;
      destination = node();
      createBuffer = () => buffer;
      createGain = node;
      createAnalyser = node;
      createConvolver = node;
      createBufferSource = vi.fn(() => source);
      decodeAudioData = decode;
      startRendering = vi.fn(async () => {
        trace.push('render');
        return buffer;
      });
    });

    const file = await new WavExportService().render([
      { instrument: 'piano', pitch: 'D#4', step: 0, duration: 2 },
    ], 96, 0.65, 0.18, 'Souvenir', vi.fn());

    expect(contextArguments).toHaveBeenCalledWith(2, expect.any(Number), 44100);
    expect(contextArguments.mock.calls[0][1]).toBeGreaterThanOrEqual(44100);
    expect(decode).toHaveBeenCalledTimes(8);
    expect(trace).toEqual([...Array(8).fill('decode'), 'note', 'render']);
    expect(source.buffer).toBe(buffer);
    expect(source.playbackRate.setValueAtTime).toHaveBeenCalledWith(1, 0);
    expect(file.type).toBe('audio/wav');
    expect(file.size).toBe(60);
  });
});
