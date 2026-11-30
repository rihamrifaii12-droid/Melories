import { inject, Injectable, OnDestroy } from '@angular/core';
import { CompositionNote } from '../models/composition.model';
import { AudioEngineService } from './audio-engine.service';
import { Voice } from './instruments/instrument';
import { notesInWindow, stepDuration } from './sequence-timing';

const intervalMs = 25;
const lookahead = 0.1;
const startLead = 0.035;

interface SequenceOptions {
  loop?: boolean;
  stepCount?: number;
}

interface Sequence {
  notes: CompositionNote[];
  secondsPerStep: number;
  stepCount: number;
  loop: boolean;
  end: number;
  longestNote: number;
}

@Injectable({ providedIn: 'root' })
export class SequencerService implements OnDestroy {
  private readonly audio = inject(AudioEngineService);
  readonly isPlaying = this.audio.isPlaying;
  readonly currentStep = this.audio.currentStep;

  private sequence?: Sequence;
  private context?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  private voices: Voice[] = [];
  private generation = 0;
  private starting = false;
  private origin = 0;
  private position = 0;
  private scheduledUntil = 0;

  async play(notes?: readonly CompositionNote[], tempo = 96, options: SequenceOptions = {}): Promise<void> {
    if (notes) {
      const secondsPerStep = stepDuration(tempo);
      const stepCount = options.stepCount ?? 64;
      if (!Number.isInteger(stepCount) || stepCount < 1 ||
        notes.some(({ step }) => !Number.isInteger(step) || step < 0 || step >= stepCount)) {
        throw new RangeError('Chaque note doit être placée dans la séquence.');
      }

      this.stop();
      this.sequence = {
        notes: notes.map((note) => ({ ...note })),
        secondsPerStep,
        stepCount,
        loop: options.loop ?? false,
        end: Math.max(stepCount, ...notes.map((note) => note.step + note.duration)) * secondsPerStep,
        longestNote: Math.max(0, ...notes.map((note) => note.duration)) * secondsPerStep,
      };
    }

    const sequence = this.sequence;
    if (!sequence || this.starting || this.isPlaying()) return;
    const generation = ++this.generation;
    this.starting = true;

    try {
      const context = await this.audio.unlock();
      if (generation !== this.generation) return;

      await this.audio.preloadInstruments(sequence.notes.map((note) => note.instrument), context);
      if (generation !== this.generation) return;

      this.context = context;
      this.origin = context.currentTime + startLead - this.position;
      this.scheduledUntil = this.position;
      this.audio.setTransport(true, this.stepAt(this.position, sequence));

      // A note cut by pause can finish its remaining duration on resume.
      for (const { note, start, duration } of notesInWindow(
        sequence.notes, sequence.secondsPerStep, sequence.stepCount,
        Math.max(0, this.position - sequence.longestNote), this.position, sequence.loop,
      )) {
        const remaining = start + duration - this.position;
        if (remaining > 0) {
          this.voices.push(this.audio.playNote(note.instrument, note.pitch, remaining, this.origin + this.position));
        }
      }

      this.tick(context, sequence);
      if (this.isPlaying()) this.timer = setInterval(() => this.tick(context, sequence), intervalMs);
    } catch (error) {
      if (generation !== this.generation) return;
      this.stop();
      throw error;
    } finally {
      if (generation === this.generation) this.starting = false;
    }
  }

  pause(): void {
    if (this.isPlaying() && this.context && this.sequence) {
      this.position = Math.max(this.position, this.context.currentTime - this.origin);
      this.audio.setTransport(false, this.stepAt(this.position, this.sequence));
    }
    this.cancelPlayback();
  }

  restart(): Promise<void> {
    this.stop();
    return this.play();
  }

  stop(): void {
    this.cancelPlayback();
    this.position = 0;
    this.audio.setTransport(false, 0);
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private tick(context: AudioContext, sequence: Sequence): void {
    const elapsed = context.currentTime - this.origin;
    this.voices = this.voices.filter((voice) => voice.endsAt > context.currentTime);
    if (!sequence.loop && elapsed >= sequence.end) {
      this.clearTimer();
      this.position = 0;
      this.audio.setTransport(false, 0);
      return;
    }

    const from = Math.max(this.scheduledUntil, elapsed);
    const to = sequence.loop ? elapsed + lookahead : Math.min(sequence.end, elapsed + lookahead);
    if (to > from) {
      for (const { note, start, duration } of notesInWindow(
        sequence.notes, sequence.secondsPerStep, sequence.stepCount, from, to, sequence.loop,
      )) {
        this.voices.push(this.audio.playNote(note.instrument, note.pitch, duration, this.origin + start));
      }
      this.scheduledUntil = to;
    }
    this.audio.setTransport(true, this.stepAt(Math.max(this.position, elapsed), sequence));
  }

  private stepAt(elapsed: number, sequence: Sequence): number {
    const step = Math.floor(elapsed / sequence.secondsPerStep);
    return sequence.loop ? step % sequence.stepCount : Math.min(step, sequence.stepCount - 1);
  }

  private cancelPlayback(): void {
    this.generation++;
    this.starting = false;
    this.clearTimer();
    for (const voice of this.voices) voice.stop();
    this.voices = [];
  }

  private clearTimer(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
