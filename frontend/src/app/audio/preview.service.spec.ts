import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AudioEngineService } from './audio-engine.service';
import { PreviewService } from './preview.service';

describe('PreviewService', () => {
  it('charge le timbre et joue quatre notes, puis arrête les voix au second clic', async () => {
    const stop = vi.fn();
    const unlock = vi.fn(async () => ({ currentTime: 0 }));
    const preloadInstruments = vi.fn(async () => undefined);
    const playNote = vi.fn(() => ({ endsAt: 1.1, stop }));
    TestBed.configureTestingModule({ providers: [
      PreviewService,
      { provide: AudioEngineService, useValue: { unlock, preloadInstruments, playNote } },
    ] });
    const preview = TestBed.inject(PreviewService);
    await preview.phrase('oud');
    expect(preloadInstruments).toHaveBeenCalledBefore(playNote);
    expect(playNote).toHaveBeenNthCalledWith(1, 'oud', 'C4', 0.25, 0.035);
    expect(playNote).toHaveBeenNthCalledWith(4, 'oud', 'C5', 0.25, 0.785);
    expect(preview.playing()).toBe('oud');
    await preview.phrase('oud');
    expect(stop).toHaveBeenCalledTimes(4);
    expect(preview.playing()).toBeNull();
  });
});
