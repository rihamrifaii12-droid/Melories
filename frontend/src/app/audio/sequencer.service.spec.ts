import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CompositionNote } from '../models/composition.model';
import { AudioEngineService } from './audio-engine.service';
import { SequencerService } from './sequencer.service';

describe('SequencerService', () => {
  const notes: CompositionNote[] = [
    { instrument: 'piano', pitch: 'C4', step: 0, duration: 2 },
    { instrument: 'oud', pitch: 'E4', step: 1, duration: 1 },
  ];
  let clock: { currentTime: number };
  let audio: ReturnType<typeof mockAudio>;
  let sequencer: SequencerService;

  function mockAudio() {
    const isPlaying = signal(false);
    const currentStep = signal(0);
    return {
      isPlaying,
      currentStep,
      unlock: vi.fn(async () => clock as AudioContext),
      preloadInstruments: vi.fn(async () => undefined),
      setTransport(playing: boolean, step: number) {
        isPlaying.set(playing);
        currentStep.set(step);
      },
      playNote: vi.fn((_instrument: string, _pitch: string, duration: number, when: number) => ({
        endsAt: when + duration + 0.1,
        stop: vi.fn(),
      })),
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    clock = { currentTime: 10 };
    audio = mockAudio();
    TestBed.configureTestingModule({ providers: [{ provide: AudioEngineService, useValue: audio }] });
    sequencer = TestBed.inject(SequencerService);
  });

  afterEach(() => {
    sequencer.stop();
    vi.useRealTimers();
  });

  function tickAt(time: number): void {
    clock.currentTime = time;
    vi.advanceTimersByTime(25);
  }

  it('programme les notes en avance sans déplacer la tête de lecture', async () => {
    await sequencer.play(notes, 120, { stepCount: 2 });
    expect(audio.playNote).toHaveBeenCalledExactlyOnceWith('piano', 'C4', 0.25, 10.035);
    tickAt(10.07);
    expect(audio.playNote).toHaveBeenLastCalledWith('oud', 'E4', 0.125, 10.16);
    expect(sequencer.currentStep()).toBe(0);
    tickAt(10.18);
    expect(sequencer.currentStep()).toBe(1);
    expect(audio.playNote).toHaveBeenCalledTimes(2);
    tickAt(10.3);
    expect(sequencer.isPlaying()).toBe(false);
    expect(sequencer.currentStep()).toBe(0);
  });

  it('annule les voix programmées en pause et reprend la durée restante', async () => {
    await sequencer.play(notes, 120, { stepCount: 2 });
    tickAt(10.07);
    const voices = audio.playNote.mock.results.map(({ value }) => value);
    sequencer.pause();
    expect(sequencer.isPlaying()).toBe(false);
    for (const voice of voices) expect(voice.stop).toHaveBeenCalledOnce();

    clock.currentTime = 11;
    await sequencer.play();
    const [, pitch, remaining, when] = audio.playNote.mock.calls[2];
    expect(pitch).toBe('C4');
    expect(remaining).toBeCloseTo(0.215);
    expect(when).toBeCloseTo(11.035);
    await sequencer.restart();
    expect(audio.playNote.mock.calls.filter((call) => call[1] === 'C4').at(-1)?.[2]).toBe(0.25);

    const calls = audio.playNote.mock.calls.length;
    sequencer.stop();
    tickAt(11.5);
    expect(audio.playNote).toHaveBeenCalledTimes(calls);
    expect(sequencer.currentStep()).toBe(0);
  });

  it('programme le tour suivant et ramène la tête en début de boucle', async () => {
    await sequencer.play(notes, 120, { stepCount: 2, loop: true });
    tickAt(10.07);
    tickAt(10.20);
    expect(audio.playNote.mock.calls[2][1]).toBe('C4');
    expect(audio.playNote.mock.calls[2][3]).toBeCloseTo(10.285);
    expect(sequencer.currentStep()).toBe(1);
    tickAt(10.30);
    expect(sequencer.currentStep()).toBe(0);
    expect(sequencer.isPlaying()).toBe(true);
  });

  it('ne démarre pas si stop intervient pendant l’ouverture du contexte', async () => {
    const playing = sequencer.play(notes, 120);
    sequencer.stop();
    await playing;
    expect(audio.playNote).not.toHaveBeenCalled();
    expect(sequencer.isPlaying()).toBe(false);
  });
});
