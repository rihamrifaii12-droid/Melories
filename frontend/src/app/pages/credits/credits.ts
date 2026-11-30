import { Component } from '@angular/core';
import { SectionLabelComponent } from '../../ui/section-label/section-label';

@Component({
  selector: 'app-credits',
  imports: [SectionLabelComponent],
  template: `
    <main>
      <mel-section-label>Melories</mel-section-label>
      <h1>Crédits sonores</h1>
      <section>
        <h2>Banque FluidR3_GM</h2>
        <p>Échantillons de Frank Wen et contributeurs, convertis en MP3 par Benjamin Gleitzman pour MIDI.js Soundfonts.</p>
        <p>Piano acoustique, guitare nylon, violon, trompette et shakuhachi pour le timbre du nay.</p>
        <p>Melories sélectionne huit échantillons par timbre, les transpose et ajuste leur niveau à la lecture.</p>
        <ul>
          <li><a href="https://github.com/gleitz/midi-js-soundfonts#soundfonts-available">Source FluidR3_GM sur GitHub</a></li>
          <li><a href="https://creativecommons.org/licenses/by/3.0/">Licence CC BY 3.0 de la distribution MIDI.js</a></li>
          <li><a href="samples/FLUIDR3-LICENSE.txt">Licence MIT de la banque d’origine</a></li>
        </ul>
      </section>
      <section>
        <h2>Oud</h2>
        <p>Trois enregistrements de hammondman, repris des aperçus MP3 de Freesound et transposés à la lecture.</p>
        <ul>
          <li><a href="https://freesound.org/people/hammondman/sounds/172682/">Échantillon Sol2</a></li>
          <li><a href="https://freesound.org/people/hammondman/sounds/172683/">Échantillon La2</a></li>
          <li><a href="https://freesound.org/people/hammondman/sounds/172684/">Échantillon Do3</a></li>
          <li><a href="https://creativecommons.org/publicdomain/zero/1.0/">Licence CC0 1.0</a></li>
        </ul>
      </section>
    </main>
  `,
  styles: [`
    main { width: min(91%, 44rem); margin: var(--space-7) auto; }
    h1, h2 { color: var(--burgundy); font-family: var(--font-display); }
    h1 { margin: 0 0 1.4rem; font-size: clamp(3rem, 8vw, 5rem); line-height: 1; font-weight: 500; }
    h2 { margin: 0; font-size: 2rem; }
    section { border-top: var(--border-fine); padding-block: var(--space-4); line-height: 1.6; }
    ul { padding-inline-start: 1.2rem; }
    a { color: var(--burgundy); text-underline-offset: .15em; }
  `],
})
export class CreditsPage {}
