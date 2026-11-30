import { computed, Injectable, signal } from '@angular/core';
import {
  Composition, CompositionInstrument, CompositionMood, CompositionNote, CreateComposition,
} from '../../models/composition.model';
import { buildStudioPayload, DEFAULT_TITLE } from './studio-payload';

export { DEFAULT_TITLE } from './studio-payload';

export const GRID_STEPS = 32;

export const MOODS: CompositionMood[] = ['nostalgie', 'joie', 'mélancolie', 'espoir', 'sérénité'];
export const DURATIONS = [
  { value: 1, label: 'Double croche' }, { value: 2, label: 'Croche' },
  { value: 4, label: 'Noire' }, { value: 8, label: 'Blanche' },
] as const;

@Injectable()
export class StudioStateService {
  private readonly noteState = signal<CompositionNote[]>([]);
  private readonly history = signal<CompositionNote[][]>([]);
  private readonly saved = signal('');
  private readonly description = signal('');

  readonly notes = this.noteState.asReadonly();
  readonly title = signal(DEFAULT_TITLE);
  readonly activeInstrument = signal<CompositionInstrument>('piano');
  readonly duration = signal<CompositionNote['duration']>(1);
  readonly tempo = signal(96);
  readonly mood = signal<CompositionMood | undefined>(undefined);
  readonly coverColor = signal('#702D3D');
  readonly canUndo = computed(() => this.history().length > 0);
  readonly instrumentsUsed = computed(() => [...new Set(this.notes().map((note) => note.instrument))]);
  readonly hasSecondGrid = computed(() => this.notes().some((note) => note.step >= GRID_STEPS));
  readonly stepCount = computed(() => this.hasSecondGrid() ? 64 : GRID_STEPS);
  readonly isDirty = computed(() => JSON.stringify(this.payload()) !== this.saved());

  constructor() {
    this.markSaved(this.payload());
  }

  load(composition?: Composition): void {
    this.title.set(composition?.title ?? DEFAULT_TITLE);
    this.description.set(composition?.description ?? '');
    this.tempo.set(composition?.tempo ?? 96);
    this.mood.set(composition?.mood);
    this.coverColor.set(composition?.coverColor?.toUpperCase() ?? '#702D3D');
    this.noteState.set(composition?.notes?.map((note) => ({ ...note })) ?? []);
    this.history.set([]);
    this.markSaved(this.payload());
  }

  payload(): CreateComposition {
    return buildStudioPayload({
      title: this.title(),
      description: this.description(),
      mood: this.mood(),
      tempo: this.tempo(),
      coverColor: this.coverColor(),
      notes: this.notes(),
    });
  }

  markSaved(payload: CreateComposition): void {
    this.saved.set(JSON.stringify(payload));
  }

  toggleNote(pitch: string, step: number): CompositionNote | string | undefined {
    if (!Number.isInteger(step) || step < 0 || step > 63) return 'Choisissez un pas entre 1 et 64.';
    const notes = this.notes();
    const instrument = this.activeInstrument();
    const occupying = notes.filter((note) =>
      note.pitch === pitch && note.step <= step && step < note.step + note.duration);
    const existing = occupying.find((note) => note.instrument === instrument) ?? occupying[0];
    if (existing) {
      this.change(notes.filter((note) => note !== existing));
      return undefined;
    }

    const duration = this.duration();
    if (step + duration > Math.ceil((step + 1) / GRID_STEPS) * GRID_STEPS) {
      return 'Cette note dépasse la grille. Choisissez une durée plus courte.';
    }
    if (notes.length >= 512) return 'La mélodie peut contenir jusqu’à 512 notes.';
    if (notes.some((note) => note.pitch === pitch && note.instrument === instrument &&
      note.step > step && note.step < step + duration)) {
      return 'Une note de cet instrument occupe déjà les pas suivants.';
    }

    const note = { instrument, pitch, step, duration };
    this.change([...notes, note]);
    return note;
  }

  clear(): void {
    if (this.notes().length) this.change([]);
  }

  undo(): void {
    const history = this.history();
    const previous = history.at(-1);
    if (!previous) return;
    this.noteState.set(previous);
    this.history.set(history.slice(0, -1));
  }

  private change(notes: CompositionNote[]): void {
    this.history.update((history) => [...history.slice(-99), this.notes()]);
    this.noteState.set(notes);
  }
}
