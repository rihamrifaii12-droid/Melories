import { Component, computed, input, output } from '@angular/core';
import { INSTRUMENTS } from '../../audio/instruments/registry';
import { CompositionInstrument, CompositionNote } from '../../models/composition.model';
import { GRID_STEPS } from './studio-state.service';

const scale = [
  { note: 'C', label: 'Do' }, { note: 'D', label: 'Ré' }, { note: 'E', label: 'Mi' },
  { note: 'F', label: 'Fa' }, { note: 'G', label: 'Sol' }, { note: 'A', label: 'La' }, { note: 'B', label: 'Si' },
];

export const GRID_PITCHES = [
  ...[4, 5].flatMap((octave) => scale.map(({ note, label }) => ({ pitch: note + octave, label }))),
  { pitch: 'C6', label: 'Do' },
].reverse();

@Component({
  selector: 'mel-studio-grid',
  template: `
    <div class="roll" role="group" aria-label="Grille de composition">
      <div class="roll-row ruler" aria-hidden="true">
        <span>Note</span>
        @for (step of steps; track step) {
          <span [class.beat]="step % 4 === 0">{{ step % 4 === 0 ? step + offset() + 1 : '' }}</span>
        }
      </div>
      @for (item of pitches; track item.pitch; let row = $index) {
        <div class="roll-row">
          <span class="pitch">{{ item.pitch }} <small>{{ item.label }}</small></span>
          @for (step of steps; track step) {
            @let position = step + offset();
            @let layers = cells().get(item.pitch + ':' + position) ?? [];
            <button type="button" class="cell" [class.beat]="step % 4 === 0"
              [class.head]="playing() && position === currentStep()"
              [attr.data-row]="row" [attr.data-step]="step"
              [attr.tabindex]="row === focusRow && step === focusStep ? 0 : -1"
              [attr.aria-label]="cellLabel(item, position, layers)"
              (focus)="focusRow = row; focusStep = step"
              (keydown)="navigate($event, row, step)"
              (click)="cellToggle.emit({ pitch: item.pitch, step: position })">
              @for (note of layers; track note) {
                <span class="segment" [class.begin]="position === note.step" [class.end]="position === note.step + note.duration - 1"
                      [class.sounding]="playing() && position === currentStep()"
                      [style.--note-color]="instruments[note.instrument].color"></span>
              }
            </button>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './studio-grid.scss',
})
export class StudioGridComponent {
  readonly notes = input.required<readonly CompositionNote[]>();
  readonly offset = input(0);
  readonly playing = input(false);
  readonly currentStep = input(0);
  readonly cellToggle = output<{ pitch: string; step: number }>();
  readonly instruments = INSTRUMENTS;
  readonly steps = Array.from({ length: GRID_STEPS }, (_, step) => step);
  readonly pitches = GRID_PITCHES;
  focusRow = 14;
  focusStep = 0;

  readonly cells = computed(() => {
    const cells = new Map<string, CompositionNote[]>();
    for (const note of this.notes()) {
      for (let step = note.step; step < note.step + note.duration; step++) {
        const key = note.pitch + ':' + step;
        const layers = cells.get(key) ?? [];
        layers.push(note);
        cells.set(key, layers);
      }
    }
    return cells;
  });

  cellLabel(item: { pitch: string; label: string }, step: number, layers: CompositionNote[]): string {
    const names = [...new Set(layers.map((note) => this.instrumentName(note.instrument)))];
    return `${item.label} ${item.pitch}, pas ${step + 1}, ${names.length ? names.join(', ') : 'vide'}`;
  }

  navigate(event: KeyboardEvent, row: number, step: number): void {
    const movement: Record<string, [number, number]> = {
      ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0],
    };
    const delta = movement[event.key];
    if (!delta) return;
    event.preventDefault();
    const nextRow = Math.max(0, Math.min(this.pitches.length - 1, row + delta[0]));
    const nextStep = Math.max(0, Math.min(GRID_STEPS - 1, step + delta[1]));
    const button = event.currentTarget as HTMLElement;
    button.closest('.roll')?.querySelector<HTMLButtonElement>(
      `[data-row="${nextRow}"][data-step="${nextStep}"]`,
    )?.focus();
  }

  private instrumentName(id: CompositionInstrument): string {
    return this.instruments[id].name;
  }
}
