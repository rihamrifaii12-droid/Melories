import { Component, computed, input, model } from '@angular/core';

export function boundKnob(value: number, min: number, max: number, step: number): number {
  const aligned = min + Math.round((value - min) / step) * step;
  return Math.min(max, Math.max(min, aligned));
}

@Component({
  selector: 'mel-knob',
  template: `
    <label class="knob">
      <span>{{ label() }}</span>
      <span class="dial" [style.--angle]="angle() + 'deg'">
        <input type="range" [min]="min()" [max]="max()" [step]="step()" [value]="bounded()"
               [attr.aria-valuetext]="readout()" (input)="change($any($event.target).valueAsNumber)"
               (pointerdown)="startDrag($event)" (pointermove)="moveDrag($event)"
               (pointerup)="endDrag()" (pointercancel)="endDrag()" (lostpointercapture)="endDrag()" />
      </span>
      <output>{{ readout() }}</output>
    </label>
  `,
  styles: [`
    .knob { display: grid; justify-items: center; gap: .35rem; font-size: .75rem; }
    .dial { position: relative; display: grid; place-items: center; width: 3rem; aspect-ratio: 1;
      border: 1px solid var(--chocolate); border-radius: 50%; background: var(--ivory);
      box-shadow: inset 0 0 0 3px var(--ivory-dark), var(--shadow-button); }
    .dial::before { content: ''; position: absolute; width: 2px; height: 1.05rem; top: .4rem;
      background: var(--burgundy); transform-origin: 50% 1.1rem; transform: rotate(var(--angle)); }
    .dial:focus-within { outline: 2px solid var(--burgundy); outline-offset: 3px; }
    input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0;
      cursor: ns-resize; touch-action: none; }
    output { font-variant-numeric: tabular-nums; color: var(--burgundy); }
  `],
})
export class KnobComponent {
  readonly label = input.required<string>();
  readonly min = input(0);
  readonly max = input(100);
  readonly step = input(1);
  readonly unit = input('');
  readonly value = model(0);
  readonly bounded = computed(() => boundKnob(this.value(), this.min(), this.max(), this.step()));
  readonly angle = computed(() => -135 + 270 * (this.bounded() - this.min()) / (this.max() - this.min()));
  readonly readout = computed(() => this.bounded() + (this.unit() ? ' ' + this.unit() : ''));

  private drag?: { pointer: number; x: number; y: number; value: number };

  change(value: number): void {
    if (Number.isFinite(value)) this.value.set(boundKnob(value, this.min(), this.max(), this.step()));
  }

  startDrag(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) return;
    const input = event.currentTarget as HTMLInputElement;
    event.preventDefault();
    input.focus();
    input.setPointerCapture(event.pointerId);
    this.drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, value: this.bounded() };
  }

  moveDrag(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    const movement = event.clientX - drag.x + drag.y - event.clientY;
    this.change(drag.value + movement * (this.max() - this.min()) / 140);
  }

  endDrag(): void {
    this.drag = undefined;
  }
}
