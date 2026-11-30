import { Component, input } from '@angular/core';
import { CompositionInstrument } from '../../models/composition.model';

@Component({
  selector: 'mel-instrument-engraving',
  template: `
    <svg viewBox="0 0 100 74" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      @switch (instrument()) {
        @case ('piano') {
          <path d="M12 46V18h28c6 0 10 5 17 7 11 3 28 1 31 11l-2 10H12Zm0 0v9h74v-9M19 55v11m60-11v11M12 40h74M18 45v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10" />
          <path d="M23 45v5m9-5v5m18-5v5m9-5v5m9-5v5M16 25h23m-23 4h15m-15 4h12" />
        }
        @case ('guitare') {
          <path d="M44 38c-12-9-24-5-23 6 1 6-10 5-10 15 0 8 9 12 16 11 12-1 16-11 21-10 10 1 14-9 5-17L76 23l8-5-5-6-7 6-28 20Z" />
          <circle cx="40" cy="50" r="5" /><circle cx="40" cy="50" r="8" />
          <path d="m23 59 7 6m-5-5 53-44m-51 45 53-43M18 62l6 4m-10-9 5 3" />
        }
        @case ('oud') {
          <path d="M57 30c-9-2-31 6-38 17-11 17 8 29 22 20 12-7 19-25 16-37l19-17 1-7-6 2-4 9-14 15" />
          <ellipse cx="38" cy="52" rx="8" ry="7" transform="rotate(-35 38 52)" />
          <path d="m34 52 6-4m-5 7 7-5m-17 9 6 6M28 61l43-50M30 62l43-51M20 53q12-17 28-19m-27 4 4 1" />
        }
        @case ('violon') {
          <path d="M54 29c-4-10-15-6-18 1-2 4 2 6 0 9-3 5-7 1-12 5-7 6-6 16 1 20s16 1 19-6c2-5-1-8 3-10 3-2 6 1 9-1 7-4 6-13-1-16l17-18 4-2 1-5-5-1-4 5-14 19Z" />
          <path d="m30 56 41-47m-38 48 41-47M29 52l9 8m2-18-5 5m13 1-4 5M11 68 90 18m-72 49 73-47" />
        }
        @case ('trompette') {
          <path d="M9 34h15l4 4h38c10 0 17-5 23-10v28c-6-5-13-10-23-10H29c-8 0-5 10 2 10h25c5 0 7-3 7-7m-54-15v5h13m67-11c5-3 6 28 0 28M34 38V24m10 14V22m10 16V24m-23 0h6m4-2h6m4 2h6M34 46v10m10-10v10m10-10v10" />
        }
        @case ('nay') {
          <path d="m12 60 65-48 6 8-65 48-6-8Zm64-47 4 5M15 61l4 5m4-11 4 5m34-34 4 5m6-13 4 5" />
          <path d="M31 53h.1m7-5h.1m7-5h.1m7-5h.1m7-5h.1" stroke-width="3" />
          <path d="M84 9q5-4 10-1m-8 5q6-3 10 1" />
        }
      }
      <path d="m9 69 7-3m67-1 10-4m-8 8 6-2" opacity=".45" />
    </svg>
  `,
  styles: ['svg { display: block; width: 100%; height: var(--engraving-height, 3.2rem); }'],
})
export class InstrumentEngravingComponent {
  readonly instrument = input.required<CompositionInstrument>();
}
