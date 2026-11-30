import { Component, computed, input, output } from '@angular/core';
import { INSTRUMENTS } from '../../audio/instruments/registry';
import { Composition, CompositionInstrument } from '../../models/composition.model';
import { MelButtonComponent } from '../button/button';
import { FrDatePipe } from '../fr-date.pipe';

@Component({
  selector: 'mel-record-sleeve',
  imports: [MelButtonComponent, FrDatePipe],
  templateUrl: './record-sleeve.html',
  styleUrl: './record-sleeve.scss',
})
export class RecordSleeveComponent {
  readonly composition = input.required<Composition>();
  readonly playing = input(false);
  readonly starting = input(false);
  readonly editing = input(false);
  readonly detailed = input(false);
  readonly listen = output<void>();
  readonly playbackLabel = computed(() => {
    if (!this.playing() && !this.starting()) return 'Écouter';
    return this.detailed() ? 'Pause' : 'Arrêter l’écoute';
  });

  readonly instruments = computed(() => {
    const composition = this.composition();
    const notes = composition.notes?.map((note) => note.instrument) ?? [];
    const names = notes.length ? notes : composition.scenes?.flatMap((scene) => scene.instruments ?? []) ?? [];
    return [...new Map(names.map((name) => {
      const key = name.toLowerCase();
      const instrument = Object.hasOwn(INSTRUMENTS, key) ? INSTRUMENTS[key as CompositionInstrument] : undefined;
      return [key, { name: instrument?.name ?? name, color: instrument?.color ?? 'var(--olive)' }];
    })).values()];
  });
}
