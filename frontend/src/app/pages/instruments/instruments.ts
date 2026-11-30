import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { INSTRUMENTS } from '../../audio/instruments/registry';
import { AuthService } from '../../auth/auth.service';
import { PreviewService } from '../../audio/preview.service';
import { InstrumentCardComponent } from '../../ui/instrument-card/instrument-card';
import { MelButtonComponent } from '../../ui/button/button';
import { SectionLabelComponent } from '../../ui/section-label/section-label';

@Component({
  selector: 'app-instruments',
  imports: [RouterLink, InstrumentCardComponent, MelButtonComponent, SectionLabelComponent],
  providers: [PreviewService],
  template: `
    <main>
      <mel-section-label>Les timbres</mel-section-label>
      <h1>Instruments</h1>
      <p>Jouez quelques notes, puis emportez votre timbre préféré au studio.</p>
      @if (preview.error()) { <p role="alert">{{ preview.error() }}</p> }
      <div class="collection">
        @for (instrument of instruments; track instrument.id) {
          <mel-instrument-card [instrument]="instrument" [playing]="preview.playing() === instrument.id"
                               (listen)="preview.phrase(instrument.id)">
            <div class="keyboard" role="group" [attr.aria-label]="'Clavier : ' + instrument.name">
              @for (key of keys; track key.pitch) {
                <button type="button" [attr.aria-pressed]="preview.playing() === instrument.id + ':' + key.pitch"
                        (click)="preview.note(instrument.id, key.pitch)">{{ key.label }}</button>
              }
            </div>
            <a mel-button variant="secondary" routerLink="/studio" [queryParams]="{ instrument: instrument.id }">
              {{ loggedIn() ? 'Composer avec cet instrument' : 'Se connecter pour composer' }}
            </a>
          </mel-instrument-card>
        }
      </div>
    </main>
  `,
  styles: [`
    main { width: min(91%, 67rem); margin: var(--space-7) auto; }
    h1 { margin: 0; color: var(--burgundy); font: 500 clamp(3.2rem, 8vw, 6rem)/1 var(--font-display); }
    .collection { display: grid; gap: var(--space-5); margin-top: var(--space-6); }
    .keyboard { display: flex; margin-block: .6rem 1rem; }
    .keyboard button { display: grid; align-items: end; justify-items: center; min-width: 0; flex: 1;
      max-width: 3.2rem; height: 3.6rem; padding: 0 .1rem .35rem; background: var(--ivory);
      border: var(--border-fine); border-radius: 0 0 4px 4px; color: var(--chocolate); cursor: pointer; }
    .keyboard button:is(:hover, [aria-pressed="true"]) { background: var(--apricot-light); }
  `],
})
export class InstrumentsPage {
  readonly loggedIn = inject(AuthService).isAuthenticated;
  readonly preview = inject(PreviewService);
  readonly instruments = Object.values(INSTRUMENTS);
  readonly keys = [
    { pitch: 'C4', label: 'Do' }, { pitch: 'D4', label: 'Ré' }, { pitch: 'E4', label: 'Mi' },
    { pitch: 'F4', label: 'Fa' }, { pitch: 'G4', label: 'Sol' },
  ];
}
