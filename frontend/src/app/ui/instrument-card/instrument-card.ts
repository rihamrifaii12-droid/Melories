import { Component, input, output } from '@angular/core';
import { Instrument } from '../../audio/instruments/instrument';
import { InstrumentEngravingComponent } from '../instrument-engraving/instrument-engraving';
import { MelButtonComponent } from '../button/button';

@Component({
  selector: 'mel-instrument-card',
  imports: [InstrumentEngravingComponent, MelButtonComponent],
  template: `
    <article [style.--timbre]="instrument().color">
      <div class="engraving"><mel-instrument-engraving [instrument]="instrument().id" /></div>
      <div class="copy">
        <h3>{{ instrument().name }}</h3>
        <p>{{ instrument().description }}</p>
        <button mel-button variant="ghost" type="button" [attr.aria-pressed]="playing()" (click)="listen.emit()">
          {{ playing() ? 'Arrêter l’écoute' : 'Écouter' }}
        </button>
        <ng-content />
      </div>
    </article>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    article { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1fr);
      min-height: 100%; border: var(--border-fine); background: var(--ivory); }
    .engraving { display: grid; align-items: center; padding: 1rem; color: var(--chocolate);
      background: color-mix(in srgb, var(--timbre) 32%, var(--ivory));
      border-inline-end: var(--border-fine); }
    mel-instrument-engraving { --engraving-height: clamp(5rem, 11vw, 10rem); }
    .copy { padding: clamp(1rem, 2.5vw, 1.8rem); }
    h3 { margin: 0; color: var(--burgundy); font: 600 clamp(2rem, 4vw, 3.2rem)/1 var(--font-display); }
    p { margin: .55rem 0; line-height: 1.5; }
    button { margin-inline-start: -.75rem; }
    @media (max-width: 440px) {
      article { grid-template-columns: 1fr; }
      .engraving { border-inline-end: 0; border-bottom: var(--border-fine); }
    }
  `],
})
export class InstrumentCardComponent {
  readonly instrument = input.required<Instrument>();
  readonly playing = input(false);
  readonly listen = output<void>();
}
