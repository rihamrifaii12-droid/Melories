import { Component } from '@angular/core';

@Component({
  selector: 'mel-section-label',
  template: '(<ng-content />)',
  styles: [`
    :host {
      display: inline-block;
      color: var(--burgundy);
      font: 700 .75rem/1.4 var(--font-ui);
      letter-spacing: .12em;
      text-transform: uppercase;
    }
  `],
})
export class SectionLabelComponent {}
