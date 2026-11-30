import { vi } from 'vitest';
import { noteToFrequency } from '../pitch';
import { Instrument } from './instrument';
import { nearestSample, SampleInstrument, samplePlaybackRate } from './sample-instrument';

function createSampleContext() {
  const output = {
    connect: vi.fn((node: unknown) => node),
    disconnect: vi.fn(),
  };
  const decodeAudioData = vi.fn(async () => ({
    duration: 1.5, sampleRate: 1000, numberOfChannels: 1, length: 1500,
    getChannelData: () => new Float32Array(1500).fill(0.2),
  }));
  const source = {
    ...output, buffer: undefined, loop: false, loopStart: 0, loopEnd: 0,
    playbackRate: { setValueAtTime: vi.fn() }, start: vi.fn(), stop: vi.fn(),
  };
  const envelope = { ...output, gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() } };
  const context = {
    decodeAudioData, createBufferSource: vi.fn(() => source), createGain: vi.fn(() => envelope),
  } as unknown as BaseAudioContext;
  return { context, decodeAudioData, source, envelope, output: output as unknown as AudioNode };
}

describe('SampleInstrument', () => {
  afterEach(() => vi.unstubAllGlobals());

  function synth(): Instrument {
    return {
      id: 'violon', name: 'Violon', color: '', description: '',
      play: vi.fn(() => ({ endsAt: 2, stop: vi.fn() })),
    };
  }

  it('choisit à distance musicale et transpose en demi-tons', () => {
    const samples = ['C4', 'G4'].map((pitch) => ({ pitch, frequency: noteToFrequency(pitch) }));
    expect(nearestSample(noteToFrequency('E4'), samples)?.pitch).toBe('G4');
    expect(nearestSample(noteToFrequency('D4'), samples)?.pitch).toBe('C4');
    expect(nearestSample(440, [])).toBeUndefined();
    expect(samplePlaybackRate(12)).toBe(2);
    expect(samplePlaybackRate(-12)).toBe(0.5);
    expect(samplePlaybackRate(3)).toBeCloseTo(1.189207);
  });

  it('décode une seule fois, encode le dièse dans l’URL et réutilise le buffer dans un autre contexte', async () => {
    const fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) }));
    vi.stubGlobal('fetch', fetch);
    const fallback = synth();
    const instrument = new SampleInstrument(fallback, ['D#4'], true);
    const decoded = createSampleContext();
    const output = createSampleContext();
    await Promise.all([instrument.preload(decoded.context), instrument.preload(output.context)]);

    const url = fetch.mock.calls[0] as unknown as [URL];
    expect(url[0].pathname).toContain('samples/violon/D%234.mp3');
    expect(fetch).toHaveBeenCalledOnce();
    expect(decoded.decodeAudioData).toHaveBeenCalledOnce();
    expect(output.decodeAudioData).not.toHaveBeenCalled();
    instrument.play(output.context, output.output, noteToFrequency('C4'), 2, 0.5);
    expect(fallback.play).not.toHaveBeenCalled();
    expect(output.source.buffer).toBeDefined();
    expect(output.source.loop).toBe(true);
    expect(output.source.loopEnd).toBeGreaterThan(output.source.loopStart);
    expect(output.source.playbackRate.setValueAtTime.mock.calls[0][0]).toBeCloseTo(samplePlaybackRate(-3));
    expect(output.envelope.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 2.58);
  });

  it('conserve la synthèse si le fichier ou son décodage échoue', async () => {
    const { context, output, decodeAudioData } = createSampleContext();
    decodeAudioData.mockRejectedValueOnce(new Error('MP3 illisible'));
    vi.stubGlobal('fetch', vi.fn()
      .mockRejectedValueOnce(new Error('réseau indisponible'))
      .mockResolvedValueOnce({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    const fallback = synth();
    const instrument = new SampleInstrument(fallback, ['C4', 'C5']);
    await instrument.preload(context);

    const frequency = noteToFrequency('C4');
    instrument.play(context, output, frequency, 0.5, 1);
    expect(fallback.play).toHaveBeenCalledWith(context, output, frequency, 0.5, 1);
  });
});
