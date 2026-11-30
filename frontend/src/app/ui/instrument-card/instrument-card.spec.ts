import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { INSTRUMENTS } from '../../audio/instruments/registry';
import { InstrumentCardComponent } from './instrument-card';

describe('InstrumentCardComponent', () => {
  it('affiche le timbre et émet listen au clic', () => {
    const fixture = TestBed.createComponent(InstrumentCardComponent);
    fixture.componentRef.setInput('instrument', INSTRUMENTS.oud);
    const listen = vi.fn();
    fixture.componentInstance.listen.subscribe(listen);
    fixture.detectChanges();

    const view: HTMLElement = fixture.nativeElement;
    expect(view.querySelector('h3')?.textContent).toBe('Oud');
    expect(view.querySelector('svg')).not.toBeNull();
    view.querySelector('button')!.click();
    expect(listen).toHaveBeenCalledOnce();
  });
});
