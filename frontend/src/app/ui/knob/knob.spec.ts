import { TestBed } from '@angular/core/testing';
import { boundKnob, KnobComponent } from './knob';

describe('KnobComponent', () => {
  it('borne la valeur et l’aligne sur le pas', () => {
    expect(boundKnob(22, 40, 200, 1)).toBe(40);
    expect(boundKnob(240, 40, 200, 1)).toBe(200);
    expect(boundKnob(54, 40, 200, 5)).toBe(55);
  });

  it('présente un curseur clavier natif et publie le changement dans model()', () => {
    const fixture = TestBed.createComponent(KnobComponent);
    fixture.componentRef.setInput('label', 'Tempo');
    fixture.componentRef.setInput('min', 40);
    fixture.componentRef.setInput('max', 200);
    fixture.componentRef.setInput('unit', 'BPM');
    fixture.componentRef.setInput('value', 96);
    fixture.detectChanges();
    const slider = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(slider.type).toBe('range');
    expect(slider.getAttribute('aria-valuetext')).toBe('96 BPM');
    slider.value = '105';
    slider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toBe(105);
    expect(slider.getAttribute('aria-valuetext')).toBe('105 BPM');
  });
});
