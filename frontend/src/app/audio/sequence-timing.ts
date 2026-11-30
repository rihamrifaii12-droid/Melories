import { CompositionNote } from '../models/composition.model';

export function stepDuration(tempo: number): number {
  if (!Number.isFinite(tempo) || tempo <= 0) throw new RangeError('Le tempo doit être positif.');
  return 60 / tempo / 4;
}

export interface NoteEvent {
  readonly note: CompositionNote;
  readonly start: number;
  readonly duration: number;
}

/** Select onsets in the half-open interval [from, to), measured from the start of playback. */
export function notesInWindow(
  notes: readonly CompositionNote[], secondsPerStep: number, stepCount: number,
  from: number, to: number, loop: boolean,
): NoteEvent[] {
  if (!Number.isFinite(secondsPerStep) || secondsPerStep <= 0 || !Number.isInteger(stepCount) || stepCount <= 0) {
    throw new RangeError('La grille temporelle est invalide.');
  }
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to <= 0) return [];

  const cycleLength = stepCount * secondsPerStep;
  const firstCycle = loop ? Math.max(0, Math.floor(from / cycleLength)) : 0;
  const lastCycle = loop ? Math.floor(to / cycleLength) : 0;
  const events: NoteEvent[] = [];

  for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
    for (const note of notes) {
      const start = (cycle * stepCount + note.step) * secondsPerStep;
      if (start >= from && start < to) {
        events.push({ note, start, duration: note.duration * secondsPerStep });
      }
    }
  }
  return events.sort((left, right) => left.start - right.start);
}
