import { Component, input } from '@angular/core';

@Component({
  selector: 'button[mel-button], a[mel-button]',
  template: '<span><ng-content /></span>',
  styleUrl: './button.scss',
  host: { '[attr.data-variant]': 'variant()' },
})
export class MelButtonComponent {
  readonly variant = input<'primary' | 'secondary' | 'ghost'>('primary');
}
