import { inject, Injectable, OnDestroy, signal } from '@angular/core';
import { CompositionInstrument, CompositionNote } from '../models/composition.model';
import { AudioEngineService } from './audio-engine.service';
import { Voice } from './instruments/instrument';
import { stepDuration } from './sequence-timing';

@Injectable()
export class PreviewService implements OnDestroy {
  private readonly audio = inject(AudioEngineService);
  private readonly active = signal<string | null>(null);
  private readonly failure = signal('');
  private generation = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private voices: Voice[] = [];

  readonly playing = this.active.asReadonly();
  readonly error = this.failure.asReadonly();

  phrase(instrument: CompositionInstrument): Promise<void> {
    return this.play(instrument, ['C4', 'E4', 'G4', 'C5'].map((pitch, index) =>
      ({ instrument, pitch, step: index * 2, duration: 2 })), 120);
  }

  note(instrument: CompositionInstrument, pitch: string): Promise<void> {
    return this.play(instrument + ':' + pitch, [{ instrument, pitch, step: 0, duration: 2 }], 104, false);
  }

  async play(key: string, notes: readonly CompositionNote[], tempo: number, toggle = true): Promise<void> {
    const stopOnly = toggle && this.playing() === key;
    this.stop();
    this.failure.set('');
    if (stopOnly || !notes.length) return;
    this.active.set(key);
    const generation = this.generation;
    try {
      const context = await this.audio.unlock();
      if (generation !== this.generation) return;
      await this.audio.preloadInstruments(notes.map((note) => note.instrument), context);
      if (generation !== this.generation) return;

      const step = stepDuration(tempo);
      const start = context.currentTime + 0.035;
      for (const note of notes) {
        this.voices.push(this.audio.playNote(note.instrument, note.pitch, note.duration * step, start + note.step * step));
      }
      const end = Math.max(...this.voices.map((voice) => voice.endsAt));
      this.timer = setTimeout(() => this.stop(), (end - context.currentTime) * 1000 + 25);
    } catch {
      if (generation === this.generation) {
        this.stop();
        this.failure.set('Impossible de lancer l’écoute. Réessayez.');
      }
    }
  }

  stop(): void {
    this.generation++;
    clearTimeout(this.timer);
    for (const voice of this.voices) voice.stop();
    this.voices = [];
    this.active.set(null);
  }

  ngOnDestroy(): void {
    this.stop();
  }
}
