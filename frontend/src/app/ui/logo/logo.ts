import { Component, input } from '@angular/core';

@Component({
  selector: 'mel-logo',
  templateUrl: './logo.html',
  styleUrl: './logo.scss',
})
export class LogoComponent {
  readonly size = input<'sm' | 'lg'>('sm');
}
